import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  mapScheduleCsv, mapRecords, validateEligibleCollateralSpecification as vSpec, validateCollateralPortfolio as vPort,
  checkEligibility, divergences, isValidIsin, parseCsv, CDM_ENUMS, type FieldMap,
} from '../index.js';

const root = new URL('../', import.meta.url);
const read = (p: string) => readFileSync(new URL(p, root), 'utf8');
const ASOF = '2026-10-16';
const schedule = () => mapScheduleCsv(read('samples/northbank-meridian-eligibility-schedule.csv'), { scheduleId: 'NB-MER', issuer: 'Northbank' });
const custodian = () => mapRecords(read('samples/harbour-custody-holdings.csv'), JSON.parse(read('field-maps/harbour-custody-holdings.json')) as FieldMap, { asOf: ASOF, file: 'holdings.csv' });
const registry = () => mapRecords(read('samples/collateral-desk-asset-registry.json'), JSON.parse(read('field-maps/collateral-desk-asset-registry.json')) as FieldMap, { asOf: ASOF });
const errors = <T extends { severity: string }>(issues: T[]) => issues.filter(i => i.severity === 'error');
const rules = (issues: { rule: string; severity: string }[]) => errors(issues).map(i => i.rule);

// ---- generated CDM vocabulary ------------------------------------------------

test('enum values use the spelling found in FINOS CDM JSON samples', () => {
  for (const [e, v] of [['CollateralEntityTypeEnum', 'SOVEREIGN_CENTRAL_BANK'], ['CounterpartyRoleEnum', 'PARTY_1'], ['FundProductTypeEnum', 'MONEY_MARKET_FUND'],
    ['AssetIdTypeEnum', 'CURRENCY_CODE'], ['AssetIdTypeEnum', 'ISIN'], ['MaturityTypeEnum', 'REMAINING_MATURITY'], ['CurrencyCodeEnum', 'GBP'], ['ISOCountryCodeEnum', 'GB']] as const)
    assert.ok((CDM_ENUMS[e] as readonly string[]).includes(v), `${e} should contain ${v}`);
});

// ---- schedule adapter --------------------------------------------------------

test('schedule CSV maps to a valid EligibleCollateralSpecification', () => {
  const { cdm, log } = schedule();
  assert.equal(cdm.criteria.length, 8);
  assert.deepEqual(errors(log.issues), []);
  const v = vSpec(cdm);
  assert.ok(v.valid, JSON.stringify(errors(v.issues)));
  assert.equal(cdm.identifier?.[0].assignedIdentifier[0].identifier.value, 'NB-MER');
});

test('schedule: CDM 2..* rule respected — one currency is not wrapped in AnyCriteria, two are', () => {
  const { cdm } = schedule();
  const parts = (i: number) => (cdm.criteria[i].collateralCriteria as any).AllCriteria.allCriteria;
  assert.deepEqual(parts(0).find((p: any) => 'CurrencyCodeEnum' in p), { CurrencyCodeEnum: 'GBP' });
  assert.deepEqual(parts(1).find((p: any) => 'AnyCriteria' in p), { AnyCriteria: { anyCriteria: [{ CurrencyCodeEnum: 'USD' }, { CurrencyCodeEnum: 'EUR' }] } });
});

test('schedule: values are normalised and every normalisation is reported', () => {
  const { cdm, log } = schedule();
  const t = cdm.criteria[6].treatment;
  assert.equal(t.valuationTreatment?.haircutPercentage, 0.02); // "2"
  assert.equal(t.concentrationLimit?.[0].percentageLimit?.upperBound?.number, 0.25); // "25"
  assert.equal(cdm.criteria[1].treatment.valuationTreatment?.fxHaircutPercentage, 0.08); // "8%"
  const mat = (cdm.criteria[2].collateralCriteria as any).AllCriteria.allCriteria.find((p: any) => p.AssetMaturity).AssetMaturity;
  assert.deepEqual(mat.maturityRange.upperBound, { period: { periodMultiplier: 6, period: 'M' }, inclusive: true }); // 0.5 years
  assert.equal(log.issues.filter(i => i.rule === 'normalised-value').length, 3); // UK->GB, 2, 25
  assert.equal(cdm.criteria[7].treatment.isIncluded, false);
});

test('schedule: bad rows are rejected with the cell they came from', () => {
  const csv = 'rule_id,include,asset_type,currencies,haircut\n1,yes,crypto,GBP,1%\n2,yes,cash,ZZZ,0%\n3,yes,,,\n4,yes,gilt,GBP,\n';
  const { cdm, log } = mapScheduleCsv(csv, { file: 's.csv' });
  const byRow = (r: number) => errors(log.issues).filter(i => i.path.startsWith(`s.csv:row ${r}`)).map(i => i.rule);
  assert.deepEqual(byRow(2), ['unmapped-value']); // crypto
  assert.deepEqual(byRow(3), ['unmapped-value']); // ZZZ
  assert.deepEqual(byRow(4), ['empty-rule']); // would match everything
  assert.deepEqual(byRow(5), ['missing-value']); // included rule without haircut
  assert.equal(cdm.criteria.length, 0); // no half-mapped rule is emitted
  assert.ok(vSpec(cdm).valid === false); // and an empty specification is not valid CDM (criteria 1..*)
});

// ---- validator ---------------------------------------------------------------

test('validator enforces the named CDM conditions', () => {
  const base = { collateralCriteria: { AssetType: { assetType: 'CASH' } }, treatment: { isIncluded: true, valuationTreatment: { haircutPercentage: 0 } } };
  const spec = (patch: object) => ({ criteria: [{ ...base, ...patch }] });
  assert.deepEqual(rules(vSpec(spec({ treatment: { isIncluded: true, valuationTreatment: { haircutPercentage: 2 } } })).issues), ['HaircutPercentage']);
  assert.deepEqual(rules(vSpec(spec({ treatment: { isIncluded: true, valuationTreatment: { haircutPercentage: 0.02, marginPercentage: 1.02 } } })).issues), ['HaircutPercentageOrMarginPercentage']);
  assert.deepEqual(rules(vSpec(spec({ collateralCriteria: { AnyCriteria: { anyCriteria: [{ CurrencyCodeEnum: 'GBP' }] } } })).issues), ['cardinality']);
  assert.deepEqual(rules(vSpec(spec({ collateralCriteria: { CurrencyCodeEnum: 'GBP', AssetType: { assetType: 'CASH' } } })).issues), ['choice']);
  assert.deepEqual(rules(vSpec(spec({ collateralCriteria: { AssetType: { assetType: 'SECURITY', securityType: 'DEBT', fundType: 'MONEY_MARKET_FUND' } } })).issues), ['FundSubType']);
  assert.deepEqual(rules(vSpec(spec({ collateralCriteria: { AssetType: { assetType: 'BITCOIN' } } })).issues), ['enum']);
  assert.deepEqual(rules(vSpec(spec({ treatment: { isIncluded: true, valuationTreatment: { haircutPercentage: 0 }, concentrationLimit: [{ percentageLimit: { upperBound: { number: 0.2, inclusive: true } }, valueLimit: { upperBound: { inclusive: true, money: { value: 1, unit: { currency: { value: 'GBP' } } } } } }] } })).issues), ['ConcentrationLimitValueChoice']);
  assert.deepEqual(rules(vSpec({ criteria: [] }).issues), ['cardinality']);
  assert.deepEqual(rules(vSpec(spec({ collateralCriteria: { CollateralIssuerType: { issuerType: 'CORPORATE', supraNationalType: 'INTERNATIONAL_ORGANISATION' } } })).issues), ['SupraNationalSubType']);
  assert.deepEqual(rules(vSpec(spec({ treatment: { isIncluded: true, valuationTreatment: { haircutPercentage: 0 }, concentrationLimit: [{ concentrationLimitCriteria: { concentrationLimitType: 'MARKET_CAPITALISATION' }, percentageLimit: { upperBound: { number: 0.1, inclusive: true } } }] } })).issues), ['ConcentrationLimitTypeMarketCapEquityOnly']);
  assert.deepEqual(rules(vSpec({ identifier: [{ assignedIdentifier: [{ identifier: { value: 'X' } }] }], criteria: [base] }).issues), ['IssuerChoice']);
});

test('validator enforces position and asset conditions', () => {
  const pos = (patch: object) => ({ collateralPosition: [{ priceQuantity: [{ quantity: { value: 1, unit: { currency: { value: 'GBP' } } } }], asset: { Cash: { identifier: [{ identifier: { value: 'GBP' }, identifierType: 'CURRENCY_CODE' }], assetType: 'CASH' } }, ...patch }] });
  assert.ok(vPort(pos({})).valid);
  assert.deepEqual(rules(vPort(pos({ collateralPositionStatus: 'FULL_AMOUNT' })).issues), ['CollateralPositionStatusSettledOrInTransitOnly']);
  assert.deepEqual(rules(vPort(pos({ asset: { Cash: { identifier: [{ identifier: { value: 'GBP' }, identifierType: 'ISIN' }], assetType: 'CASH' } } })).issues), ['CurrencyExists']);
  assert.deepEqual(rules(vPort(pos({ asset: undefined })).issues), ['ProductOrAsset']);
  assert.deepEqual(rules(vPort(pos({ priceQuantity: [{ quantity: { value: -5, unit: { currency: { value: 'GBP' } } } }] })).issues), ['NonNegativeQuantitySchedule']);
});

// The FINOS samples are the ground truth for "valid CDM". Point CDM_REPO at a checkout to run this.
const repo = process.env.CDM_REPO ?? '/root/cdm';
const sampleDir = join(repo, 'examples/samples/legal-agreements/eligible-collateral-schedules');
test('every FINOS eligible collateral schedule sample validates with no errors', { skip: !existsSync(sampleDir) && 'set CDM_REPO to a common-domain-model checkout' }, () => {
  const files = readdirSync(sampleDir).flatMap(d => statSync(join(sampleDir, d)).isDirectory() ? readdirSync(join(sampleDir, d)).filter(f => f.endsWith('.json')).map(f => join(sampleDir, d, f)) : []);
  assert.ok(files.length >= 4);
  for (const f of files) assert.deepEqual(errors(vSpec(JSON.parse(readFileSync(f, 'utf8'))).issues), [], f);
});

// ---- records adapter ---------------------------------------------------------

test('custodian CSV maps to a valid CollateralPortfolio; the mistyped ISIN is rejected', () => {
  const r = custodian();
  assert.equal(r.cdm.collateralPosition?.length, 8);
  assert.deepEqual(rules(r.log.issues), ['isin-check-digit']);
  assert.match(errors(r.log.issues)[0].path, /row 10:ISIN$/);
  assert.ok(vPort(r.cdm).valid);
});

test('tokenisation attributes go to the extension only; CDM objects are untouched', () => {
  const r = custodian();
  assert.equal(r.extension.assets.length, 3);
  assert.equal(r.extension.isCdm, false);
  const cdmText = JSON.stringify(r.cdm);
  for (const f of ['settlementNetwork', 'Ledger A', 'custodyModel', 'tokenIssuer']) assert.ok(!cdmText.includes(f), `${f} leaked into CDM`);
});

// The asset-registry sample data was not in the Desk export; the test runs once samples/collateral-desk-asset-registry.json is added.
const registrySample = new URL('samples/collateral-desk-asset-registry.json', root);
test('two different source formats produce the same CDM for the same asset', { skip: !existsSync(registrySample) && 'add samples/collateral-desk-asset-registry.json' }, () => {
  const a = custodian(), b = registry();
  assert.deepEqual(errors(b.log.issues), []);
  const find = (r: ReturnType<typeof custodian>, isin: string) => r.cdm.collateralPosition!.find(p => JSON.stringify(p.asset).includes(isin));
  for (const isin of ['GB00GLT20291', 'IE00TMMF0010', 'GB00GLT20549']) {
    assert.deepEqual(find(b, isin)?.asset, find(a, isin)?.asset, isin);
    assert.deepEqual(find(b, isin)?.priceQuantity, find(a, isin)?.priceQuantity, isin);
  }
});

// ---- eligibility -------------------------------------------------------------

test('eligibility applies the schedule as written', () => {
  const res = checkEligibility(schedule().cdm, custodian().assets);
  const by = Object.fromEntries(res.map(x => [x.asset.split(':')[1], x]));
  assert.deepEqual([by.GBP.eligible, by.GBP.haircut], [true, 0]);
  assert.deepEqual([by.GB00GLT20275.matchedCriteria, by.GB00GLT20275.haircut], [[3], 0.02]); // 0.76y: (6M, 5Y]
  assert.deepEqual([by.GB00GLT20333.matchedCriteria, by.GB00GLT20333.haircut], [[4], 0.04]);
  assert.deepEqual([by.GB00GLT20549.matchedCriteria, by.GB00GLT20549.haircut], [[5], 0.07]);
  assert.deepEqual([by.IE00TMMF0010.eligible, by.IE00TETF0013.eligible], [true, false]); // the MMF rule does not admit an ETF
  assert.deepEqual([by.GB00EQTY0018.eligible, by.GB00EQTY0018.excludedBy], [false, [7]]);
  assert.equal(by.GB00GLT20291.valueAfterHaircut, 57_300_000 * 0.98);
});

test("CDM's reference function diverges where its Rune logic differs from the schedule's meaning", () => {
  const d = divergences(schedule().cdm, custodian().assets);
  const by = Object.fromEntries(d.map(x => [x.asset.split(':')[1], x]));
  assert.equal(d.length, 5);
  assert.deepEqual([by.GB00GLT20549.intended, by.GB00GLT20549.cdmReference], [true, false]); // exclusive lower bound evaluated in reverse
  assert.deepEqual([by.IE00TETF0013.intended, by.IE00TETF0013.cdmReference], [false, true]); // fundType not compared
  assert.deepEqual(by.GB00GLT20275.cdmRules, [2, 3, 4, 5]); // 6M bound read as 6 years
});

test('a CDM document survives a JSON round trip unchanged in meaning', () => {
  const { cdm } = schedule();
  const back = JSON.parse(JSON.stringify(cdm));
  assert.ok(vSpec(back).valid);
  assert.deepEqual(checkEligibility(back, custodian().assets), checkEligibility(cdm, custodian().assets));
});

// ---- helpers -----------------------------------------------------------------

test('ISIN check digit and CSV quoting', () => {
  assert.ok(isValidIsin('US0378331005'));
  assert.ok(!isValidIsin('US0378331006'));
  assert.deepEqual(parseCsv('a,b\n"x, y","say ""hi"""\r\n'), [{ a: 'x, y', b: 'say "hi"' }]);
});
