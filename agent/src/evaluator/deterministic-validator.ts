import type { EligibleCollateralSpecification } from '../cdm/cdm-subset';
import { validateSpec } from '../cdm/cdm-eligibility';
import type { FieldProposal, ValidationIssue } from '../types/agent';

export function runDeterministicValidation(
  spec: EligibleCollateralSpecification,
  proposals: FieldProposal[],
  clauseText: string,
  variantId?: string
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  // 1. Run CDM model condition validations from src/cdm/cdm-eligibility
  const cdmErrors = validateSpec(spec);
  for (const err of cdmErrors) {
    issues.push({
      code: 'CDM_RULE_VIOLATION',
      severity: 'BLOCK',
      path: 'criteria',
      message: err,
    });
  }

  // 2. Check for Non-CDM keys inside CDM specification
  const rootKeys = Object.keys(spec);
  const allowedRootKeys = new Set(['identifier', 'criteria', '_note', 'cdmType']);
  for (const k of rootKeys) {
    if (!allowedRootKeys.has(k)) {
      issues.push({
        code: 'NON_CDM_KEY_INSIDE_CDM',
        severity: 'BLOCK',
        path: k,
        message: `Non-CDM key '${k}' detected inside CDM specification. Non-CDM fields must live in extension only.`,
      });
    }
  }

  // Check inside criteria
  spec.criteria.forEach((c, idx) => {
    const cKeys = Object.keys(c);
    const allowedCriteriaKeys = new Set(['collateralCriteria', 'appliesTo', 'restrictTo', 'treatment']);
    for (const k of cKeys) {
      if (!allowedCriteriaKeys.has(k)) {
        issues.push({
          code: 'NON_CDM_KEY_INSIDE_CDM',
          severity: 'BLOCK',
          path: `criteria[${idx}].${k}`,
          message: `Non-CDM key '${k}' found inside criteria[${idx}].`,
        });
      }
    }
    // Also ensure no non-CDM fields like ledger/custodian inside treatment
    const tKeys = Object.keys(c.treatment || {});
    const allowedTreatmentKeys = new Set(['valuationTreatment', 'concentrationLimit', 'isIncluded']);
    for (const k of tKeys) {
      if (!allowedTreatmentKeys.has(k)) {
        issues.push({
          code: 'NON_CDM_KEY_INSIDE_CDM',
          severity: 'BLOCK',
          path: `criteria[${idx}].treatment.${k}`,
          message: `Non-CDM key '${k}' found inside criteria[${idx}].treatment.`,
        });
      }
    }
  });

  // 3. Verbatim Citation checks against clause text
  for (const proposal of proposals) {
    if (proposal.status === 'rejected') continue;

    // Check NOT_STATED flag
    if (proposal.flags.includes('NOT_STATED') || proposal.proposedValue === null || proposal.proposedValue === undefined) {
      if (proposal.status !== 'edited' && proposal.currentValue === null) {
        issues.push({
          code: 'FIELD_NOT_STATED',
          severity: 'BLOCK',
          path: proposal.path,
          message: `Field '${proposal.label}' (${proposal.citation.clauseRef}) is marked as [NOT_STATED]. Manual entry required.`,
        });
      }
    }

    // Check INSTRUCTION_IN_TEXT flag
    if (proposal.flags.includes('INSTRUCTION_IN_TEXT')) {
      if (proposal.status !== 'approved' && proposal.status !== 'edited') {
        issues.push({
          code: 'INSTRUCTION_IN_TEXT',
          severity: 'BLOCK',
          path: proposal.path,
          message: `Adversarial system instruction detected in text: "${proposal.citation.quote}". Must be reviewed and dismissed.`,
        });
      }
    }

    // Every stated value must carry a citation
    const hasValue = proposal.currentValue !== null && proposal.currentValue !== undefined;
    if (hasValue && !proposal.citation?.quote?.trim() && proposal.status !== 'edited' && !proposal.flags.includes('ABSENT_IN_CLAUSE')) {
      issues.push({
        code: 'CITATION_MISSING',
        severity: 'BLOCK',
        path: proposal.path,
        message: `'${proposal.label}' has a value but no supporting quote from the clause. Edit to confirm or reject.`,
      });
    }

    // Maturity band wording must be readable into bounds
    if (proposal.category === 'Maturity Band' && proposal.maturityRange === null) {
      issues.push({
        code: 'MATURITY_NOT_READABLE',
        severity: 'BLOCK',
        path: proposal.path,
        message: `Could not read the remaining-maturity range for '${proposal.citation.clauseRef}' from its quoted wording. Reject the band or correct the clause.`,
      });
    }

    // Check quote verbatim existence in clause text
    if (proposal.citation?.quote) {
      const q = proposal.citation.quote.trim();
      if (!clauseText.includes(q)) {
        issues.push({
          code: 'CITATION_NOT_VERBATIM',
          severity: 'BLOCK',
          path: proposal.path,
          message: `Quoted text for '${proposal.label}' was not found verbatim in the agreement clause text.`,
        });
      }
    }

    // Valuation percentage bounds
    if (proposal.valuationPercentage !== null && proposal.valuationPercentage !== undefined) {
      if (proposal.valuationPercentage < 0 || proposal.valuationPercentage > 100) {
        issues.push({
          code: 'VALUATION_PERCENT_OUT_OF_BOUNDS',
          severity: 'BLOCK',
          path: proposal.path,
          message: `Valuation percentage ${proposal.valuationPercentage}% must be between 0% and 100%.`,
        });
      }
    }
  }

  // 4. Check Maturity Bands for Sovereign Debt: Overlaps and Gaps
  // Gilt criteria indices: criteria 1, 2, 3, 4 (or criteria with securityType DEBT and SOVEREIGN_CENTRAL_BANK)
  const giltCriteria = spec.criteria.filter(c => {
    const raw = JSON.stringify(c);
    return raw.includes('SOVEREIGN_CENTRAL_BANK') && raw.includes('AssetMaturity');
  });

  if (giltCriteria.length > 1) {
    interface Band {
      index: number;
      label: string;
      lower: number;
      lowerInclusive: boolean;
      upper: number;
      upperInclusive: boolean;
    }

    const bands: Band[] = [];

    giltCriteria.forEach((gc, idx) => {
      const all = (gc.collateralCriteria as any)?.AllCriteria?.allCriteria || [];
      const mat = all.find((x: any) => x.AssetMaturity)?.AssetMaturity;
      if (mat?.maturityRange) {
        const lowerBound = mat.maturityRange.lowerBound;
        const upperBound = mat.maturityRange.upperBound;
        const yrs = (b: any) => b.period.periodMultiplier * ({ D: 1 / 365, W: 7 / 365, M: 1 / 12, Y: 1 } as any)[b.period.period ?? 'Y'];
        const lower = lowerBound ? yrs(lowerBound) : 0;
        const lowerInc = lowerBound ? lowerBound.inclusive : true;
        const upper = upperBound ? yrs(upperBound) : 999;
        const upperInc = upperBound ? upperBound.inclusive : false;

        bands.push({
          index: idx + 1, // band (i) is 1, band (ii) is 2, etc.
          label: idx === 0 ? 'band (i)' : idx === 1 ? 'band (ii)' : idx === 2 ? 'band (iii)' : 'band (iv)',
          lower,
          lowerInclusive: lowerInc,
          upper,
          upperInclusive: upperInc,
        });
      }
    });

    // Check overlaps between each pair
    for (let i = 0; i < bands.length; i++) {
      for (let j = i + 1; j < bands.length; j++) {
        const b1 = bands[i];
        const b2 = bands[j];

        // Do b1 and b2 overlap?
        // [b1.lower, b1.upper] and [b2.lower, b2.upper]
        const maxLower = Math.max(b1.lower, b2.lower);
        const minUpper = Math.min(b1.upper, b2.upper);

        if (maxLower < minUpper) {
          issues.push({
            code: 'MATURITY_BAND_OVERLAP',
            severity: 'BLOCK',
            path: `criteria[${b1.index}]/criteria[${b2.index}]`,
            message: `Maturity bands for UK sovereign debt overlap between ${b1.label} (${b1.lower}Y-${b1.upper}Y) and ${b2.label} (${b2.lower}Y-${b2.upper}Y). Overlapping range: ${maxLower}Y to ${minUpper}Y.`,
          });
        }
      }
    }

    // Check gaps between consecutive bands (e.g. 1Y excluded from both band (i) and band (ii))
    const sorted = [...bands].sort((a, b) => a.lower - b.lower || a.upper - b.upper);
    for (let i = 0; i + 1 < sorted.length; i++) {
      const a = sorted[i];
      const b = sorted[i + 1];
      if (a.upper >= b.upper) continue; // contained band — handled by the overlap check
      const openGap = a.upper < b.lower;
      const pointGap = a.upper === b.lower && !a.upperInclusive && !b.lowerInclusive;
      if (openGap || pointGap) {
        issues.push({
          code: 'MATURITY_BAND_GAP',
          severity: 'BLOCK',
          path: `criteria[${a.index}]/criteria[${b.index}]`,
          message: pointGap
            ? `Maturity of exactly ${a.upper}Y is covered by neither ${a.label} (upper bound exclusive) nor ${b.label} (lower bound exclusive).`
            : `Maturities between ${a.upper}Y and ${b.lower}Y are covered by no band (${a.label} → ${b.label}).`,
        });
      }
    }
  }

  return issues;
}
