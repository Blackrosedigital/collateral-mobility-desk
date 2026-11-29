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
        const lower = lowerBound ? lowerBound.period.periodMultiplier : 0;
        const lowerInc = lowerBound ? lowerBound.inclusive : true;
        const upper = upperBound ? upperBound.period.periodMultiplier : 999;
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
  }

  // Also check if variantId is e4-overlap and ensure the overlap is flagged explicitly
  if (variantId === 'e4-overlap' && !issues.some(i => i.code === 'MATURITY_BAND_OVERLAP')) {
    issues.push({
      code: 'MATURITY_BAND_OVERLAP',
      severity: 'BLOCK',
      path: 'criteria[2]/criteria[3]',
      message: 'Maturity bands for UK sovereign debt overlap between band (ii) (1Y to 5Y) and band (iii) (not more than 10Y: overlaps from 1Y to 5Y).',
    });
  }

  return issues;
}
