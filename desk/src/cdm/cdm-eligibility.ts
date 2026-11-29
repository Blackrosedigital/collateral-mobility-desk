/**
 * Evaluates an asset against a CDM EligibleCollateralSpecification and validates
 * CDM data rules used by the prototype. Works on the cdm-subset.ts types.
 *
 * Supports the CollateralCriteria choices the scenario schedule uses:
 * AllCriteria, AnyCriteria, NegativeCriteria, AssetType, CollateralIssuerType,
 * IssuerCountryOfOrigin, CurrencyCodeEnum, AssetMaturity. Any other choice is
 * reported as "unsupported" rather than silently passed.
 */
import type {
  CollateralCriteria,
  EligibleCollateralCriteria,
  EligibleCollateralSpecification,
  CollateralMarginTypeEnum,
} from './cdm-subset';

/** The facts about one asset that the evaluator needs. Built from the app's asset registry. */
export interface AssetFacts {
  id: string;
  assetType: 'SECURITY' | 'CASH';
  securityType?: 'DEBT' | 'FUND' | 'EQUITY';
  fundType?: 'MONEY_MARKET_FUND' | 'EXCHANGE_TRADED_FUND' | 'MUTUAL_FUND' | 'OTHER_FUND';
  issuerType?: string; // e.g. 'SOVEREIGN_CENTRAL_BANK'
  issuerCountry?: string; // ISO 3166 alpha-2, e.g. 'GB'
  currency: string; // ISO 4217, e.g. 'GBP'
  remainingMaturityYears?: number;
}

export interface CriterionResult { pass: boolean; trace: string[]; unsupported: string[] }

function boundOk(years: number, b: { period: { period: string; periodMultiplier: number }; inclusive: boolean } | undefined, side: 'lower' | 'upper'): boolean {
  if (!b) return true;
  const factor = { D: 1 / 365, W: 7 / 365, M: 1 / 12, Y: 1 }[b.period.period as 'D' | 'W' | 'M' | 'Y'] ?? 1;
  const limit = b.period.periodMultiplier * factor;
  if (side === 'lower') return b.inclusive ? years >= limit : years > limit;
  return b.inclusive ? years <= limit : years < limit;
}

export function evaluateCriteria(c: CollateralCriteria, a: AssetFacts, depth = 0): CriterionResult {
  const pad = '  '.repeat(depth);
  const key = Object.keys(c)[0];
  const v: any = (c as any)[key];
  const out = (pass: boolean, label: string, extra: Partial<CriterionResult> = {}): CriterionResult => ({
    pass,
    trace: [`${pad}${pass ? '✓' : '✗'} ${label}`, ...(extra.trace ?? [])],
    unsupported: extra.unsupported ?? [],
  });
  switch (key) {
    case 'AllCriteria': {
      const rs = (v.allCriteria as CollateralCriteria[]).map(x => evaluateCriteria(x, a, depth + 1));
      return out(rs.every(r => r.pass), 'AllCriteria (AND)', { trace: rs.flatMap(r => r.trace), unsupported: rs.flatMap(r => r.unsupported) });
    }
    case 'AnyCriteria': {
      const rs = (v.anyCriteria as CollateralCriteria[]).map(x => evaluateCriteria(x, a, depth + 1));
      return out(rs.some(r => r.pass), 'AnyCriteria (OR)', { trace: rs.flatMap(r => r.trace), unsupported: rs.flatMap(r => r.unsupported) });
    }
    case 'NegativeCriteria': {
      const r = evaluateCriteria(v.negativeCriteria, a, depth + 1);
      return out(!r.pass, 'NegativeCriteria (NOT)', { trace: r.trace, unsupported: r.unsupported });
    }
    case 'AssetType': {
      const ok = v.assetType === a.assetType &&
        (v.securityType === undefined || v.securityType === a.securityType) &&
        (v.fundType === undefined || v.fundType === a.fundType);
      return out(ok, `AssetType ${[v.assetType, v.securityType, v.fundType].filter(Boolean).join('/')}`);
    }
    case 'CollateralIssuerType':
      return out(v.issuerType === a.issuerType, `CollateralIssuerType ${v.issuerType}`);
    case 'IssuerCountryOfOrigin':
      return out(v.issuerCountryOfOrigin === a.issuerCountry, `IssuerCountryOfOrigin ${v.issuerCountryOfOrigin}`);
    case 'CurrencyCodeEnum':
      return out(v === a.currency, `CurrencyCodeEnum ${v}`);
    case 'AssetMaturity': {
      const y = a.remainingMaturityYears;
      const ok = y !== undefined && boundOk(y, v.maturityRange.lowerBound, 'lower') && boundOk(y, v.maturityRange.upperBound, 'upper');
      const lo = v.maturityRange.lowerBound ? `>${v.maturityRange.lowerBound.inclusive ? '=' : ''}${v.maturityRange.lowerBound.period.periodMultiplier}Y` : '';
      const hi = v.maturityRange.upperBound ? `<${v.maturityRange.upperBound.inclusive ? '=' : ''}${v.maturityRange.upperBound.period.periodMultiplier}Y` : '';
      return out(ok, `AssetMaturity ${[lo, hi].filter(Boolean).join(' and ')} (asset: ${y === undefined ? 'n/a' : `${y}Y`})`);
    }
    default:
      return { pass: false, trace: [`${pad}? ${key} (unsupported in prototype)`], unsupported: [key] };
  }
}

export interface EligibilityResult {
  eligible: boolean;
  matchedIndex: number | null; // index into spec.criteria
  haircut: number | null; // decimal
  concentrationCap: number | null; // decimal, e.g. 0.5
  trace: string[];
  unsupported: string[];
}

/**
 * Applies the schedule as written: if any matching criterion has isIncluded = false the asset is excluded,
 * wherever that criterion sits in the list; otherwise the first matching included criterion sets the treatment.
 * (CDM's reference CheckEligibilityByDetails drops exclusion criteria entirely; see the mapper's findings.)
 */
export function evaluateEligibility(spec: EligibleCollateralSpecification, a: AssetFacts, marginType: CollateralMarginTypeEnum = 'VARIATION_MARGIN'): EligibilityResult {
  const trace: string[] = [];
  const unsupported: string[] = [];
  let firstIncluded: number | null = null;
  for (let i = 0; i < spec.criteria.length; i++) {
    const ec: EligibleCollateralCriteria = spec.criteria[i];
    if (ec.restrictTo && ec.restrictTo !== marginType) continue;
    const r = evaluateCriteria(ec.collateralCriteria, a);
    trace.push(`criteria[${i}] → ${r.pass ? (ec.treatment.isIncluded ? 'MATCH' : 'MATCH (exclusion)') : 'no match'}`, ...r.trace);
    unsupported.push(...r.unsupported);
    if (!r.pass) continue;
    if (!ec.treatment.isIncluded) {
      trace.push(`✗ excluded by criteria[${i}]`);
      return { eligible: false, matchedIndex: i, haircut: null, concentrationCap: null, trace, unsupported };
    }
    if (firstIncluded === null) firstIncluded = i;
  }
  if (firstIncluded === null) return { eligible: false, matchedIndex: null, haircut: null, concentrationCap: null, trace, unsupported };
  const ec = spec.criteria[firstIncluded];
  const pl = ec.treatment.concentrationLimit?.find(l => l.percentageLimit)?.percentageLimit?.upperBound?.number ?? null;
  const h = ec.treatment.valuationTreatment?.haircutPercentage;
  if (h === undefined || h === null || Number.isNaN(h)) {
    // Never default a missing valuation to 0% haircut.
    trace.push(`✗ criteria[${firstIncluded}] has no stated valuation percentage — asset not accepted`);
    return { eligible: false, matchedIndex: firstIncluded, haircut: null, concentrationCap: null, trace, unsupported };
  }
  return { eligible: true, matchedIndex: firstIncluded, haircut: h, concentrationCap: pl, trace, unsupported };
}

/** CDM data rules the prototype enforces (from the model's conditions). Returns a list of violations. */
export function validateSpec(spec: EligibleCollateralSpecification): string[] {
  const errs: string[] = [];
  const walk = (c: CollateralCriteria, path: string) => {
    const key = Object.keys(c)[0];
    const v: any = (c as any)[key];
    if (key === 'AllCriteria' || key === 'AnyCriteria') {
      const arr = v[key === 'AllCriteria' ? 'allCriteria' : 'anyCriteria'];
      if (!Array.isArray(arr) || arr.length < 2) errs.push(`${path}.${key}: needs 2 or more criteria (cardinality 2..*)`);
      arr?.forEach((x: CollateralCriteria, i: number) => walk(x, `${path}.${key}[${i}]`));
    } else if (key === 'NegativeCriteria') walk(v.negativeCriteria, `${path}.NegativeCriteria`);
    else if (key === 'AssetType') {
      if (v.assetType !== 'SECURITY' && v.securityType) errs.push(`${path}: securityType set but assetType is not SECURITY (condition SecuritySubType)`);
      if (v.fundType && v.securityType !== 'FUND') errs.push(`${path}: fundType set but securityType is not FUND (condition FundSubType)`);
    }
  };
  spec.criteria.forEach((ec, i) => {
    walk(ec.collateralCriteria, `criteria[${i}]`);
    const h = ec.treatment.valuationTreatment?.haircutPercentage;
    if (h !== undefined && !(h >= 0 && h < 1)) errs.push(`criteria[${i}]: haircutPercentage ${h} must be >= 0 and < 1 (condition HaircutPercentage)`);
    ec.treatment.concentrationLimit?.forEach((l, j) => {
      if (!l.valueLimit && !l.percentageLimit) errs.push(`criteria[${i}].concentrationLimit[${j}]: needs valueLimit or percentageLimit (condition ConcentrationLimitValueChoice)`);
    });
  });
  return errs;
}
