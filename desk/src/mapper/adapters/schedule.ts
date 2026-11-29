// Eligibility schedule (one rule per row, the way operations teams keep it in
// a spreadsheet) -> CDM EligibleCollateralSpecification.
//
// Columns (header names are case-insensitive; blanks mean "no restriction"):
//   rule_id, include, asset_type, issuer_type, issuer_countries, currencies,
//   min_maturity_years, max_maturity_years, min_maturity_inclusive,
//   max_maturity_inclusive, maturity_type, haircut, fx_haircut,
//   concentration_limit, applies_to, margin_type
// Lists (countries, currencies) are separated by | or ;.
// Maturity bands default to the usual CSA wording: "more than <min> years and
// not more than <max> years", i.e. lower bound exclusive, upper inclusive.
// Override per row with min_maturity_inclusive / max_maturity_inclusive, e.g.
// "not less than one year" is min_maturity_years = 1, min_maturity_inclusive = yes.

import type { CollateralCriteria, EligibleCollateralCriteria, EligibleCollateralSpecification } from '../cdm/types.js';
import { MappingLog, parseCsv, toAssetKind, toBoolean, toCountry, toCurrency, toDecimalPercent, toEnum, toNumber, yearsToBound, ISSUER_TYPE_SYNONYMS } from '../core.js';

export interface ScheduleMapping { cdm: EligibleCollateralSpecification; log: MappingLog }

const ALIASES: Record<string, string[]> = {
  rule_id: ['rule_id', 'rule', 'id', 'line'],
  include: ['include', 'included', 'eligible'],
  asset_type: ['asset_type', 'asset', 'type', 'collateral_type'],
  issuer_type: ['issuer_type', 'issuer'],
  issuer_countries: ['issuer_countries', 'issuer_country', 'country', 'countries'],
  currencies: ['currencies', 'currency', 'ccy'],
  min_maturity_years: ['min_maturity_years', 'min_maturity', 'maturity_from'],
  max_maturity_years: ['max_maturity_years', 'max_maturity', 'maturity_to'],
  min_maturity_inclusive: ['min_maturity_inclusive', 'min_inclusive', 'lower_inclusive'],
  max_maturity_inclusive: ['max_maturity_inclusive', 'max_inclusive', 'upper_inclusive'],
  maturity_type: ['maturity_type'],
  haircut: ['haircut', 'haircut_pct', 'valuation_haircut'],
  fx_haircut: ['fx_haircut', 'fx_haircut_pct'],
  concentration_limit: ['concentration_limit', 'concentration_limit_pct', 'cap'],
  applies_to: ['applies_to', 'posting_party'],
  margin_type: ['margin_type', 'restrict_to'],
};

/** CDM's CreateAndCriteria / CreateOrCriteria, with CDM's 2..* rule respected: one item is returned as is. */
export const all = (xs: CollateralCriteria[]): CollateralCriteria | undefined =>
  xs.length === 0 ? undefined : xs.length === 1 ? xs[0] : { AllCriteria: { allCriteria: xs } };
export const any = (xs: CollateralCriteria[]): CollateralCriteria | undefined =>
  xs.length === 0 ? undefined : xs.length === 1 ? xs[0] : { AnyCriteria: { anyCriteria: xs } };

const list = (raw: string) => (raw ?? '').split(/[|;]/).map(s => s.trim()).filter(Boolean);

export function mapScheduleCsv(text: string, opts: { file?: string; scheduleId?: string; issuer?: string } = {}): ScheduleMapping {
  const file = opts.file ?? 'schedule.csv';
  const log = new MappingLog();
  const rows = parseCsv(text);
  const criteria: EligibleCollateralCriteria[] = [];

  if (rows.length) {
    const headers = Object.keys(rows[0]).map(h => h.toLowerCase());
    const known = new Set(Object.values(ALIASES).flat());
    for (const h of headers) if (!known.has(h)) log.warn(`${file}:header:${h}`, 'unknown-column', `column '${h}' is not mapped and was ignored`);
  }

  rows.forEach((raw, i) => {
    const row: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw)) row[k.toLowerCase()] = v;
    const get = (field: string) => ALIASES[field].map(a => row[a]).find(v => v !== undefined && v !== '') ?? '';
    const src = (field: string) => `${file}:row ${i + 2}:${field}`; // +2: header is row 1
    const n = criteria.length, base = `$.criteria[${n}]`;
    const parts: CollateralCriteria[] = [];

    const errorsBefore = log.issues.filter(x => x.severity === 'error').length;
    const kind = toAssetKind(get('asset_type'), log, src('asset_type'), false);
    if (kind) { parts.push({ AssetType: { ...kind } }); log.trace(src('asset_type'), `${base}.collateralCriteria…AssetType`, kind); }

    const issuerType = toEnum(get('issuer_type'), 'CollateralEntityTypeEnum', ISSUER_TYPE_SYNONYMS, log, src('issuer_type'));
    if (issuerType) { parts.push({ CollateralIssuerType: { issuerType } }); log.trace(src('issuer_type'), `${base}.collateralCriteria…CollateralIssuerType.issuerType`, issuerType); }

    const countries = list(get('issuer_countries')).map(c => toCountry(c, log, src('issuer_countries'))).filter(Boolean) as string[];
    const c1 = any(countries.map(c => ({ IssuerCountryOfOrigin: { issuerCountryOfOrigin: c } }) as CollateralCriteria));
    if (c1) { parts.push(c1); log.trace(src('issuer_countries'), `${base}.collateralCriteria…IssuerCountryOfOrigin`, countries); }

    const ccys = list(get('currencies')).map(c => toCurrency(c, log, src('currencies'))).filter(Boolean) as string[];
    const c2 = any(ccys.map(c => ({ CurrencyCodeEnum: c }) as CollateralCriteria));
    if (c2) { parts.push(c2); log.trace(src('currencies'), `${base}.collateralCriteria…CurrencyCodeEnum`, ccys); }

    const minY = toNumber(get('min_maturity_years'), log, src('min_maturity_years'));
    const maxY = toNumber(get('max_maturity_years'), log, src('max_maturity_years'));
    if (minY !== undefined || maxY !== undefined) {
      if (kind?.assetType === 'CASH') log.warn(src('max_maturity_years'), 'maturity-on-cash', 'a maturity band on cash has no effect');
      if (minY !== undefined && maxY !== undefined && minY >= maxY) log.error(src('min_maturity_years'), 'maturity-band', `min maturity ${minY} must be below max maturity ${maxY}`);
      const minIncl = toBoolean(get('min_maturity_inclusive'), log, src('min_maturity_inclusive'), false);
      const maxIncl = toBoolean(get('max_maturity_inclusive'), log, src('max_maturity_inclusive'), true);
      if (get('min_maturity_inclusive') && minY === undefined) log.warn(src('min_maturity_inclusive'), 'unused-value', 'min_maturity_inclusive is set but there is no min_maturity_years');
      if (get('max_maturity_inclusive') && maxY === undefined) log.warn(src('max_maturity_inclusive'), 'unused-value', 'max_maturity_inclusive is set but there is no max_maturity_years');
      // a minimum of 0 adds no bound (unchanged behaviour)
      const lowerBound = minY !== undefined && minY > 0 ? yearsToBound(minY, minIncl, log, src('min_maturity_years')) : undefined;
      const upperBound = maxY !== undefined ? yearsToBound(maxY, maxIncl, log, src('max_maturity_years')) : undefined;
      const maturityType = toEnum(get('maturity_type') || 'REMAINING_MATURITY', 'MaturityTypeEnum', { remaining: 'REMAINING_MATURITY', original: 'ORIGINAL_MATURITY' }, log, src('maturity_type'));
      if ((lowerBound || upperBound) && maturityType) {
        parts.push({ AssetMaturity: { maturityType, maturityRange: { ...(lowerBound && { lowerBound }), ...(upperBound && { upperBound }) } } });
        log.trace(src('max_maturity_years'), `${base}.collateralCriteria…AssetMaturity`, { minY, maxY });
      }
    }

    const collateralCriteria = all(parts);
    if (!collateralCriteria) { log.error(`${file}:row ${i + 2}`, 'empty-rule', 'the row sets no criteria, so it would match every asset; it was skipped'); return; }

    const isIncluded = toBoolean(get('include'), log, src('include'), true);
    const haircutPercentage = toDecimalPercent(get('haircut'), log, src('haircut'));
    const fxHaircutPercentage = toDecimalPercent(get('fx_haircut'), log, src('fx_haircut'));
    const cap = toDecimalPercent(get('concentration_limit'), log, src('concentration_limit'));
    if (isIncluded && haircutPercentage === undefined) log.error(src('haircut'), 'missing-value', 'an included rule needs a haircut (use 0% for none)');

    const crit: EligibleCollateralCriteria = {
      collateralCriteria,
      treatment: {
        isIncluded,
        ...(haircutPercentage !== undefined && { valuationTreatment: { haircutPercentage, ...(fxHaircutPercentage !== undefined && { fxHaircutPercentage }) } }),
        ...(cap !== undefined && { concentrationLimit: [{ percentageLimit: { upperBound: { number: cap, inclusive: true } } }] }),
      },
    };
    const appliesRaw = get('applies_to').toLowerCase().replace(/[\s_\-]+/g, '');
    if (appliesRaw) {
      const map: Record<string, ('PARTY_1' | 'PARTY_2')[]> = { party1: ['PARTY_1'], partya: ['PARTY_1'], party2: ['PARTY_2'], partyb: ['PARTY_2'], both: ['PARTY_1', 'PARTY_2'] };
      const v = map[appliesRaw];
      if (v) crit.appliesTo = v; else log.error(src('applies_to'), 'unmapped-value', `'${get('applies_to')}' must be party1, party2 or both`);
    }
    const mt = toEnum(get('margin_type'), 'CollateralMarginTypeEnum', { vm: 'VARIATION_MARGIN', im: 'INITIAL_MARGIN' }, log, src('margin_type'));
    if (mt) crit.restrictTo = mt;

    if (log.issues.filter(x => x.severity === 'error').length > errorsBefore) return; // never emit a half-mapped rule
    for (const [field, path, v] of [['haircut', 'treatment.valuationTreatment.haircutPercentage', haircutPercentage], ['concentration_limit', 'treatment.concentrationLimit[0].percentageLimit.upperBound.number', cap], ['include', 'treatment.isIncluded', isIncluded]] as const)
      if (v !== undefined) log.trace(src(field), `${base}.${path}`, v);
    criteria.push(crit);
  });

  const cdm: EligibleCollateralSpecification = {
    ...(opts.scheduleId && { identifier: [{ issuer: { value: opts.issuer ?? 'source' }, assignedIdentifier: [{ identifier: { value: opts.scheduleId } }] }] }),
    criteria,
  };
  return { cdm, log };
}
