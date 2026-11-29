// Validation of CDM JSON against the model's own rules: cardinality, enum
// membership, choice types (exactly one option), and the named data rules
// ("conditions") from the Rune source. Rule names match the CDM condition
// names so a failure can be traced straight back to the model.
//
// It accepts any CDM JSON, including attributes outside this mapper's subset
// (e.g. agency ratings); those are passed over and listed as `unchecked`.

import { CDM_CHOICES, CDM_ENUMS, type CdmEnumName } from './generated.js';

export type Severity = 'error' | 'warning' | 'info';
export interface Issue { severity: Severity; path: string; rule: string; message: string }
export interface ValidationResult { valid: boolean; issues: Issue[]; unchecked: string[] }

type Json = any;

class Ctx {
  issues: Issue[] = [];
  unchecked = new Set<string>();
  err(path: string, rule: string, message: string) { this.issues.push({ severity: 'error', path, rule, message }); }
  warn(path: string, rule: string, message: string) { this.issues.push({ severity: 'warning', path, rule, message }); }
  info(path: string, rule: string, message: string) { this.issues.push({ severity: 'info', path, rule, message }); }

  required(obj: Json, key: string, path: string) {
    if (obj?.[key] === undefined || obj?.[key] === null) { this.err(`${path}.${key}`, 'cardinality', `${key} is required (1..1)`); return false; }
    return true;
  }
  list(obj: Json, key: string, path: string, min: number, max = Infinity): Json[] {
    const v = obj?.[key];
    if (v === undefined) { if (min > 0) this.err(`${path}.${key}`, 'cardinality', `${key} is required (${min}..${max === Infinity ? '*' : max})`); return []; }
    if (!Array.isArray(v)) { this.err(`${path}.${key}`, 'cardinality', `${key} must be a list`); return []; }
    if (v.length < min || v.length > max) this.err(`${path}.${key}`, 'cardinality', `${key} has ${v.length} items; CDM allows ${min}..${max === Infinity ? '*' : max}`);
    return v;
  }
  enumValue(value: Json, enumName: CdmEnumName, path: string) {
    if (value === undefined) return;
    if (!(CDM_ENUMS[enumName] as readonly string[]).includes(value)) this.err(path, 'enum', `'${value}' is not a ${enumName} value`);
  }
  choice(obj: Json, choiceName: keyof typeof CDM_CHOICES, path: string): string | undefined {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) { this.err(path, 'choice', `${choiceName} must be an object with one option set`); return; }
    const keys = Object.keys(obj).filter(k => k !== 'meta');
    if (keys.length !== 1) { this.err(path, 'choice', `${choiceName} must have exactly one option set; found ${keys.length ? keys.join(', ') : 'none'}`); return; }
    if (!(CDM_CHOICES[choiceName] as readonly string[]).includes(keys[0])) { this.err(path, 'choice', `'${keys[0]}' is not an option of ${choiceName}`); return; }
    return keys[0];
  }
}

const isNum = (v: Json) => typeof v === 'number' && Number.isFinite(v);

// ---- EligibleCollateralSpecification --------------------------------------

export function validateEligibleCollateralSpecification(spec: Json): ValidationResult {
  const c = new Ctx();
  c.list(spec, 'identifier', '$', 0).forEach((id, i) => identifier(c, id, `$.identifier[${i}]`));
  c.list(spec, 'party', '$', 0, 2); c.list(spec, 'counterparty', '$', 0, 2);
  if (spec?.party || spec?.counterparty || spec?.partyRole) c.unchecked.add('EligibleCollateralSpecification.party/counterparty/partyRole');
  const criteria = c.list(spec, 'criteria', '$', 1);
  criteria.forEach((cr, i) => {
    const p = `$.criteria[${i}]`;
    securityTypeLimitRules(c, cr, p);
    if (c.required(cr, 'collateralCriteria', p)) criteriaNode(c, cr.collateralCriteria, `${p}.collateralCriteria`);
    c.list(cr, 'appliesTo', p, 0, 2).forEach((v, j) => c.enumValue(v, 'CounterpartyRoleEnum', `${p}.appliesTo[${j}]`));
    c.enumValue(cr.restrictTo, 'CollateralMarginTypeEnum', `${p}.restrictTo`);
    if (c.required(cr, 'treatment', p)) treatment(c, cr.treatment, `${p}.treatment`);
  });
  return done(c);
}

/** CDM's CriteriaMatchesSecurityType function. */
function criteriaMatchesSecurityType(node: Json, securityType: string): boolean {
  if (!node || typeof node !== 'object') return false;
  if (node.AssetType) return node.AssetType.securityType === securityType;
  if (node.AllCriteria) return (node.AllCriteria.allCriteria ?? []).every((x: Json) => criteriaMatchesSecurityType(x, securityType));
  if (node.AnyCriteria) return (node.AnyCriteria.anyCriteria ?? []).some((x: Json) => criteriaMatchesSecurityType(x, securityType));
  if (node.NegativeCriteria) return !criteriaMatchesSecurityType(node.NegativeCriteria.negativeCriteria, securityType);
  return false;
}

/** EligibleCollateralCriteria conditions tying some limit types to debt or equity. */
function securityTypeLimitRules(c: Ctx, cr: Json, p: string) {
  const limits: Json[] = Array.isArray(cr?.treatment?.concentrationLimit) ? cr.treatment.concentrationLimit : [];
  const types = limits.map(l => l?.concentrationLimitCriteria?.concentrationLimitType).filter(t => t !== undefined);
  const scoped = (secType: string) => criteriaMatchesSecurityType(cr.collateralCriteria, secType)
    || limits.every(l => criteriaMatchesSecurityType(l?.concentrationLimitCriteria?.collateralCriteria, secType));
  if (types.length === 1 && types[0] === 'ISSUE_OUTSTANDING_AMOUNT' && !scoped('DEBT')) c.err(p, 'ConcentrationLimitTypeIssueOSAmountDebtOnly', 'an issue-outstanding-amount limit may only apply to debt securities');
  if (types.length === 1 && types[0] === 'MARKET_CAPITALISATION' && !scoped('EQUITY')) c.err(p, 'ConcentrationLimitTypeMarketCapEquityOnly', 'a market capitalisation limit may only apply to equities');
  if (limits.some(l => l?.concentrationLimitCriteria?.averageTradingVolume !== undefined)) {
    c.unchecked.add('ConcentrationLimitCriteria.averageTradingVolume');
    if (!scoped('EQUITY')) c.err(p, 'AverageTradingVolumeEquityOnly', 'an average trading volume limit may only apply to equities');
  }
}

function identifier(c: Ctx, id: Json, p: string) {
  if ((id?.issuer === undefined) === (id?.issuerReference === undefined)) c.err(p, 'IssuerChoice', 'exactly one of issuer or issuerReference must be set');
  c.list(id, 'assignedIdentifier', p, 1).forEach((a, i) => { if (!a?.identifier?.value) c.err(`${p}.assignedIdentifier[${i}].identifier`, 'cardinality', 'identifier value is required'); });
}

function treatment(c: Ctx, t: Json, p: string) {
  if (typeof t.isIncluded !== 'boolean') c.err(`${p}.isIncluded`, 'cardinality', 'isIncluded is required (1..1) and must be true or false');
  if (t.valuationTreatment) valuation(c, t.valuationTreatment, `${p}.valuationTreatment`);
  c.list(t, 'concentrationLimit', p, 0).forEach((cl, i) => concentration(c, cl, `${p}.concentrationLimit[${i}]`));
}

function valuation(c: Ctx, v: Json, p: string) {
  const { haircutPercentage: h, marginPercentage: m, fxHaircutPercentage: fx, additionalHaircutPercentage: add } = v;
  if (h !== undefined && !(isNum(h) && h >= 0 && h < 1)) c.err(`${p}.haircutPercentage`, 'HaircutPercentage', `haircut must be a decimal >= 0 and < 1 (2% = 0.02); got ${h}`);
  if (m !== undefined && !(isNum(m) && m >= 1)) c.err(`${p}.marginPercentage`, 'MarginPercentage', `margin percentage must be >= 1 (104% = 1.04); got ${m}`);
  if (fx !== undefined && !(isNum(fx) && fx > 0 && fx < 1)) c.err(`${p}.fxHaircutPercentage`, 'FxHaircutPercentage', `FX haircut must be > 0 and < 1; got ${fx}`);
  if (add !== undefined && !(isNum(add) && add > 0 && add < 1)) c.err(`${p}.additionalHaircutPercentage`, 'AdditionalHaircutPercentage', `additional haircut must be > 0 and < 1; got ${add}`);
  if ((h === undefined) === (m === undefined)) c.err(p, 'HaircutPercentageOrMarginPercentage', 'exactly one of haircutPercentage or marginPercentage must be set');
}

function concentration(c: Ctx, cl: Json, p: string) {
  if ((cl.valueLimit === undefined) === (cl.percentageLimit === undefined)) c.err(p, 'ConcentrationLimitValueChoice', 'exactly one of valueLimit or percentageLimit must be set');
  const crit = cl.concentrationLimitCriteria;
  if (crit) {
    const cp = `${p}.concentrationLimitCriteria`;
    c.enumValue(crit.concentrationLimitType, 'ConcentrationLimitTypeEnum', `${cp}.concentrationLimitType`);
    const set = ['concentrationLimitType', 'averageTradingVolume', 'collateralCriteria'].filter(k => crit[k] !== undefined);
    if (set.length !== 1) c.err(cp, 'ConcentrationLimitTypeChoice', 'exactly one of concentrationLimitType, averageTradingVolume or collateralCriteria must be set');
    if (crit.collateralCriteria) criteriaNode(c, crit.collateralCriteria, `${cp}.collateralCriteria`);
    if (crit.concentrationLimitType === 'MARKET_CAPITALISATION' && !cl.percentageLimit) c.err(p, 'PercentageConcentrationLimit', 'a market capitalisation limit must be a percentage');
  }
  if (cl.percentageLimit) {
    numberRange(c, cl.percentageLimit, `${p}.percentageLimit`);
    for (const b of ['lowerBound', 'upperBound']) {
      const n = cl.percentageLimit[b]?.number;
      if (isNum(n) && n > 1) c.warn(`${p}.percentageLimit.${b}.number`, 'lint:percentage-as-decimal', `${n} looks like a whole-number percent; CDM expects a decimal (25% = 0.25)`);
    }
  }
  if (cl.valueLimit) moneyRange(c, cl.valueLimit, `${p}.valueLimit`);
}

function numberRange(c: Ctx, r: Json, p: string) {
  if (!r.lowerBound && !r.upperBound) c.err(p, 'AtLeastOneOf', 'a range needs a lower or an upper bound');
  for (const b of ['lowerBound', 'upperBound']) if (r[b]) {
    if (!isNum(r[b].number)) c.err(`${p}.${b}.number`, 'cardinality', 'number is required (1..1)');
    if (typeof r[b].inclusive !== 'boolean') c.err(`${p}.${b}.inclusive`, 'cardinality', 'inclusive is required (1..1)');
  }
}
function moneyRange(c: Ctx, r: Json, p: string) {
  if (!r.lowerBound && !r.upperBound) c.err(p, 'AtLeastOneOf', 'a range needs a lower or an upper bound');
  for (const b of ['lowerBound', 'upperBound']) if (r[b]) {
    money(c, r[b].money, `${p}.${b}.money`);
    if (typeof r[b].inclusive !== 'boolean') c.err(`${p}.${b}.inclusive`, 'cardinality', 'inclusive is required (1..1)');
  }
}
function money(c: Ctx, m: Json, p: string) {
  if (!m) { c.err(p, 'cardinality', 'money is required'); return; }
  if (!isNum(m.value)) c.err(`${p}.value`, 'cardinality', 'value is required');
  if (m.datedValue !== undefined) c.err(`${p}.datedValue`, 'DatedValueIsAbsent', 'Money must not carry dated values');
  const ccy = m.unit?.currency?.value;
  if (!ccy) c.err(`${p}.unit.currency`, 'CurrencyUnitExists', 'Money must carry a currency unit');
  else c.enumValue(ccy, 'CurrencyCodeEnum', `${p}.unit.currency`);
}

/** CDM `choice CollateralCriteria`, recursively. */
function criteriaNode(c: Ctx, node: Json, p: string) {
  const opt = c.choice(node, 'CollateralCriteria', p);
  if (!opt) return;
  const v = node[opt], q = `${p}.${opt}`;
  switch (opt) {
    case 'AllCriteria': c.list(v, 'allCriteria', q, 2).forEach((x, i) => criteriaNode(c, x, `${q}.allCriteria[${i}]`)); break;
    case 'AnyCriteria': c.list(v, 'anyCriteria', q, 2).forEach((x, i) => criteriaNode(c, x, `${q}.anyCriteria[${i}]`)); break;
    case 'NegativeCriteria': if (c.required(v, 'negativeCriteria', q)) criteriaNode(c, v.negativeCriteria, `${q}.negativeCriteria`); break;
    case 'AssetType': assetTypeCriterion(c, v, q); break;
    case 'CollateralIssuerType': {
      if (c.required(v, 'issuerType', q)) c.enumValue(v.issuerType, 'CollateralEntityTypeEnum', `${q}.issuerType`);
      for (const [field, type, rule] of [['supraNationalType', 'SUPRA_NATIONAL', 'SupraNationalSubType'], ['quasiGovernmentType', 'QUASI_GOVERNMENT', 'QuasiGovernmentSubType'],
        ['regionalGovernmentType', 'REGIONAL_GOVERNMENT', 'RegionalGovernmentSubType'], ['specialPurposeVehicleType', 'SPECIAL_PURPOSE_VEHICLE', 'SpecialPurposeVehicleSubType']] as const) {
        if (v[field] === undefined) continue;
        c.unchecked.add(`CollateralIssuerType.${field}`);
        if (v.issuerType !== type) c.err(q, rule, `${field} is only allowed when issuerType is ${type}`);
      }
      break;
    }
    case 'IssuerCountryOfOrigin': if (c.required(v, 'issuerCountryOfOrigin', q)) c.enumValue(v.issuerCountryOfOrigin, 'ISOCountryCodeEnum', `${q}.issuerCountryOfOrigin`); break;
    case 'AssetCountryOfOrigin': if (c.required(v, 'assetCountryOfOrigin', q)) c.enumValue(v.assetCountryOfOrigin, 'ISOCountryCodeEnum', `${q}.assetCountryOfOrigin`); break;
    case 'CurrencyCodeEnum': c.enumValue(v, 'CurrencyCodeEnum', q); break;
    case 'AssetMaturity': assetMaturity(c, v, q); break;
    default: c.unchecked.add(opt); // valid option, outside this mapper's subset
  }
}

function assetTypeCriterion(c: Ctx, v: Json, p: string) {
  if (!c.required(v, 'assetType', p)) return;
  c.enumValue(v.assetType, 'AssetTypeEnum', `${p}.assetType`);
  c.enumValue(v.securityType, 'SecurityTypeEnum', `${p}.securityType`);
  c.enumValue(v.fundType, 'FundProductTypeEnum', `${p}.fundType`);
  if (v.assetType !== 'SECURITY' && v.securityType !== undefined) c.err(p, 'SecuritySubType', 'securityType is only allowed when assetType is SECURITY');
  if (v.securityType !== 'DEBT' && v.debtType !== undefined) c.err(p, 'BondSubType', 'debtType is only allowed when securityType is DEBT');
  if (v.securityType !== 'EQUITY' && v.equityType !== undefined) c.err(p, 'EquitySubType', 'equityType is only allowed when securityType is EQUITY');
  if (v.securityType !== 'FUND' && v.fundType !== undefined) c.err(p, 'FundSubType', 'fundType is only allowed when securityType is FUND');
  if (v.assetType === 'OTHER' && !v.otherAssetType?.length) c.err(p, 'OtherAssetSubType', 'otherAssetType is required when assetType is OTHER');
  if (v.debtType) c.unchecked.add('AssetType.debtType');
  if (v.fundType) c.info(`${p}.fundType`, 'note:cdm-check-asset-type', "CDM's CheckAssetType function does not compare fundType, so CDM's own eligibility check treats any fund as matching here");
}

function assetMaturity(c: Ctx, v: Json, p: string) {
  if (c.required(v, 'maturityType', p)) c.enumValue(v.maturityType, 'MaturityTypeEnum', `${p}.maturityType`);
  if (!c.required(v, 'maturityRange', p)) return;
  const r = v.maturityRange, rp = `${p}.maturityRange`;
  if (!r.lowerBound && !r.upperBound) c.err(rp, 'AtLeastOneOf', 'a maturity range needs a lower or an upper bound');
  for (const b of ['lowerBound', 'upperBound']) if (r[b]) {
    const bp = `${rp}.${b}`;
    if (typeof r[b].inclusive !== 'boolean') c.err(`${bp}.inclusive`, 'cardinality', 'inclusive is required (1..1)');
    if (!c.required(r[b], 'period', bp)) continue;
    const per = r[b].period;
    if (!Number.isInteger(per.periodMultiplier)) c.err(`${bp}.period.periodMultiplier`, 'cardinality', 'periodMultiplier is required and must be a whole number');
    if (c.required(per, 'period', `${bp}.period`)) c.enumValue(per.period, 'PeriodEnum', `${bp}.period.period`);
    if (per.periodMultiplier === 0 && per.period !== 'D') c.err(`${bp}.period`, 'DayPeriod', 'a zero period multiplier requires period D');
    if (per.period && per.period !== 'Y') c.info(`${bp}.period`, 'note:cdm-check-maturity', `CDM's CheckMaturity function compares periodMultiplier with maturity in years without converting units, so a ${per.periodMultiplier}${per.period} bound is read as ${per.periodMultiplier} years there`);
    if (b === 'lowerBound' && r[b].inclusive === false) c.info(bp, 'note:cdm-check-maturity', "CDM's CheckMaturity function evaluates an exclusive lower bound as 'bound > maturity', the reverse of the stated rule; check results against the intended range");
  }
}

// ---- CollateralPortfolio ---------------------------------------------------

export function validateCollateralPortfolio(portfolio: Json): ValidationResult {
  const c = new Ctx();
  if (portfolio?.portfolioIdentifier) identifier(c, portfolio.portfolioIdentifier, '$.portfolioIdentifier');
  if (portfolio?.collateralBalance || portfolio?.legalAgreement) c.unchecked.add('CollateralPortfolio.collateralBalance/legalAgreement');
  c.list(portfolio, 'collateralPosition', '$', 0).forEach((pos, i) => {
    const p = `$.collateralPosition[${i}]`;
    c.list(pos, 'priceQuantity', p, 1).forEach((pq, j) => {
      const q = pq?.quantity, qp = `${p}.priceQuantity[${j}].quantity`;
      if (pq?.price || pq?.observable || pq?.effectiveDate) c.unchecked.add('PriceQuantity.price/observable/effectiveDate');
      if (!q) return;
      if (q.datedValue !== undefined || q.total !== undefined || q.frequency !== undefined) c.unchecked.add('QuantitySchedule.datedValue/total/frequency');
      if (!isNum(q.value) || q.value < 0) c.err(`${qp}.value`, 'NonNegativeQuantitySchedule', `quantity must be a non-negative number; got ${q.value}`);
      if (!q.unit) { c.err(`${qp}.unit`, 'cardinality', 'a quantity must have a unit (1..1)'); return; }
      const units = ['capacityUnit', 'weatherUnit', 'financialUnit', 'currency'].filter(k => q.unit[k] !== undefined);
      if (units.length !== 1) c.err(`${qp}.unit`, 'UnitType', 'exactly one unit must be set (one-of)');
      if (q.unit.currency) c.enumValue(q.unit.currency.value, 'CurrencyCodeEnum', `${qp}.unit.currency`);
      c.enumValue(q.unit.financialUnit, 'FinancialUnitEnum', `${qp}.unit.financialUnit`);
    });
    if ((pos.product === undefined) === (pos.asset === undefined)) c.err(p, 'ProductOrAsset', 'a position must refer to exactly one of product or asset');
    if (pos.asset) asset(c, pos.asset, `${p}.asset`);
    if (pos.treatment) treatment(c, pos.treatment, `${p}.treatment`);
    const st = pos.collateralPositionStatus;
    c.enumValue(st, 'CollateralStatusEnum', `${p}.collateralPositionStatus`);
    if (st !== undefined && st !== 'SETTLED_AMOUNT' && st !== 'IN_TRANSIT_AMOUNT') c.err(`${p}.collateralPositionStatus`, 'CollateralPositionStatusSettledOrInTransitOnly', 'a position status must be SETTLED_AMOUNT or IN_TRANSIT_AMOUNT');
  });
  return done(c);
}

function asset(c: Ctx, a: Json, p: string) {
  const opt = c.choice(a, 'Asset', p);
  if (opt === 'Cash') {
    const cash = a.Cash, q = `${p}.Cash`;
    identifiers(c, cash, q);
    if (cash.assetType !== 'CASH') c.err(`${q}.assetType`, 'AssetType', 'assetType must be CASH');
    const ccy = (cash.identifier ?? []).filter((x: Json) => x.identifierType === 'CURRENCY_CODE');
    if (ccy.length !== 1 || !(CDM_ENUMS.CurrencyCodeEnum as readonly string[]).includes(ccy[0].identifier?.value)) c.err(`${q}.identifier`, 'CurrencyExists', 'Cash needs exactly one CURRENCY_CODE identifier holding a valid currency code');
    if (cash.taxonomy !== undefined) c.err(q, 'NoTaxonomy', 'taxonomy is not applicable to Cash');
    if (cash.isExchangeListed !== undefined) c.err(q, 'NoExchange', 'Cash cannot be exchange listed');
  } else if (opt === 'Instrument') {
    const inst = c.choice(a.Instrument, 'Instrument', `${p}.Instrument`);
    if (inst !== 'Security') { if (inst) c.unchecked.add(`Instrument.${inst}`); return; }
    const s = a.Instrument.Security, q = `${p}.Instrument.Security`;
    identifiers(c, s, q);
    if (s.assetType !== 'SECURITY') c.err(`${q}.assetType`, 'AssetType', 'assetType must be SECURITY');
    if (c.required(s, 'securityType', q)) c.enumValue(s.securityType, 'SecurityTypeEnum', `${q}.securityType`);
    c.enumValue(s.fundType, 'FundProductTypeEnum', `${q}.fundType`);
    if (s.securityType !== 'FUND' && s.fundType !== undefined) c.err(q, 'FundSubType', 'fundType is only allowed when securityType is FUND');
    if (s.securityType !== 'DEBT' && s.debtType !== undefined) c.err(q, 'DebtSubType', 'debtType is only allowed when securityType is DEBT');
  } else if (opt) c.unchecked.add(`Asset.${opt}`);
}

function identifiers(c: Ctx, base: Json, p: string) {
  if (base?.partyRole !== undefined || base?.party !== undefined || base?.ancillaryPartyRole !== undefined) c.unchecked.add('AssetBase.party/partyRole (RoleIsExchange, IssuerRole, …)');
  c.list(base, 'identifier', p, 1).forEach((id, i) => {
    if (!id?.identifier?.value) c.err(`${p}.identifier[${i}].identifier`, 'cardinality', 'identifier value is required');
    if (c.required(id, 'identifierType', `${p}.identifier[${i}]`)) c.enumValue(id.identifierType, 'AssetIdTypeEnum', `${p}.identifier[${i}].identifierType`);
  });
}

function done(c: Ctx): ValidationResult {
  return { valid: !c.issues.some(i => i.severity === 'error'), issues: c.issues, unchecked: [...c.unchecked].sort() };
}
