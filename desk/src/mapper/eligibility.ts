// Checks mapped assets against a CDM EligibleCollateralSpecification.
//
// Two modes:
//  - 'intended' applies the schedule as written: exclusion rules exclude,
//    fund types and period units count, bounds mean what they say.
//  - 'cdm-reference' reproduces CDM's own CheckEligibilityByDetails function
//    (product-collateral-func.rosetta), including where it differs from the
//    intended reading. Running both and comparing shows where a firm relying
//    on CDM's reference function would get a different answer.

import type { AssetMaturity, CollateralCriteria, EligibleCollateralSpecification, PeriodBound } from './cdm/types.js';
import type { AssetFacts } from './adapters/records.js';

export type Mode = 'intended' | 'cdm-reference';

export interface AssetEligibility {
  ref: string;
  asset: string;
  eligible: boolean;
  matchedCriteria: number[];
  excludedBy: number[];
  haircut?: number;
  marketValue?: number;
  valueAfterHaircut?: number;
  notes: string[];
}

interface Eval { ok: boolean; notes: string[] }

const YEARS_PER: Record<string, number> = { D: 1 / 365, W: 7 / 365, M: 1 / 12, Y: 1 };

function boundYears(b: PeriodBound, mode: Mode) {
  return mode === 'cdm-reference' ? b.period.periodMultiplier : b.period.periodMultiplier * YEARS_PER[b.period.period];
}

function maturityOk(m: AssetMaturity, years: number | undefined, mode: Mode): Eval {
  if (years === undefined) return { ok: false, notes: ['no maturity known for the asset'] };
  const { lowerBound: lo, upperBound: up } = m.maturityRange;
  let ok = true;
  if (up) { const b = boundYears(up, mode); ok &&= up.inclusive !== false ? b >= years : b > years; }
  if (lo) {
    const b = boundYears(lo, mode);
    if (mode === 'cdm-reference') ok &&= lo.inclusive !== false ? b <= years : b > years; // as written in CDM's CheckMaturity
    else ok &&= lo.inclusive !== false ? years >= b : years > b;
  }
  return { ok, notes: [] };
}

function check(c: CollateralCriteria, a: AssetFacts, mode: Mode): Eval {
  const notes: string[] = [];
  const res = (ok: boolean): Eval => ({ ok, notes });
  // AND / OR short-circuit, so notes only come from criteria that decided the outcome
  if ('AllCriteria' in c) {
    for (const x of c.AllCriteria.allCriteria) { const r = check(x, a, mode); notes.push(...r.notes); if (!r.ok) return res(false); }
    return res(true);
  }
  if ('AnyCriteria' in c) {
    for (const x of c.AnyCriteria.anyCriteria) { const r = check(x, a, mode); if (r.ok) return res(true); notes.push(...r.notes); }
    return res(false);
  }
  if ('NegativeCriteria' in c) { const r = check(c.NegativeCriteria.negativeCriteria, a, mode); return { ok: !r.ok, notes: r.notes }; }
  if ('AssetType' in c) {
    const t = c.AssetType;
    let ok = t.assetType === a.assetType && (t.securityType === undefined || t.securityType === a.securityType);
    if (mode === 'intended') ok &&= t.fundType === undefined || t.fundType === a.fundType;
    return res(ok);
  }
  if ('CollateralIssuerType' in c) return res(c.CollateralIssuerType.issuerType === a.issuerType);
  if ('IssuerCountryOfOrigin' in c) return res(c.IssuerCountryOfOrigin.issuerCountryOfOrigin === a.issuerCountry);
  if ('CurrencyCodeEnum' in c) return res(c.CurrencyCodeEnum === a.currency);
  if ('AssetMaturity' in c) return maturityOk(c.AssetMaturity, a.maturityYears, mode);
  const opt = Object.keys(c)[0];
  return { ok: false, notes: [`criterion ${opt} is not evaluated by this engine; treated as not met`] };
}

export function checkEligibility(spec: EligibleCollateralSpecification, assets: AssetFacts[], mode: Mode = 'intended'): AssetEligibility[] {
  return assets.map(a => {
    const matched: number[] = [], excluded: number[] = [], notes = new Set<string>();
    spec.criteria.forEach((cr, i) => {
      const r = check(cr.collateralCriteria, a, mode);
      r.notes.forEach(n => notes.add(n));
      if (!r.ok) return;
      if (cr.treatment.isIncluded) matched.push(i);
      else if (mode === 'intended') excluded.push(i); // CDM's reference function drops exclusion criteria before checking
    });
    const eligible = matched.length > 0 && excluded.length === 0;
    const haircuts = [...new Set(matched.map(i => spec.criteria[i].treatment.valuationTreatment?.haircutPercentage).filter((h): h is number => h !== undefined))];
    if (haircuts.length > 1) notes.add(`matches ${matched.length} rules with different haircuts (${haircuts.join(', ')}); the highest is applied — the schedule probably has overlapping rules`);
    const haircut = eligible && haircuts.length ? Math.max(...haircuts) : undefined;
    return {
      ref: a.ref,
      asset: `${a.identifier.identifierType}:${a.identifier.identifier.value}`,
      eligible, matchedCriteria: matched, excludedBy: excluded, haircut,
      marketValue: a.marketValue,
      valueAfterHaircut: eligible && a.marketValue !== undefined && haircut !== undefined ? Math.round(a.marketValue * (1 - haircut) * 100) / 100 : undefined,
      notes: [...notes],
    };
  });
}

/** Where CDM's reference function and the intended reading disagree. */
export function divergences(spec: EligibleCollateralSpecification, assets: AssetFacts[]) {
  const intended = checkEligibility(spec, assets, 'intended');
  const reference = checkEligibility(spec, assets, 'cdm-reference');
  return intended
    .map((r, i) => ({ asset: r.asset, intended: r.eligible, cdmReference: reference[i].eligible, intendedRules: r.matchedCriteria, cdmRules: reference[i].matchedCriteria }))
    .filter(d => d.intended !== d.cdmReference || d.intendedRules.join() !== d.cdmRules.join());
}
