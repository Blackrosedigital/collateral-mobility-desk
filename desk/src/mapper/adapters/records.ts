// Any tabular or JSON source of collateral holdings or assets -> CDM
// CollateralPortfolio, driven by a field map. Supporting a new source (a
// custodian file, a ledger export, the prototype's asset registry) means
// writing a field-map JSON file, not code.

import type { Asset, CollateralPortfolio, CollateralPosition, AssetIdentifier } from '../cdm/types.js';
import type { CdmEnum } from '../cdm/generated.js';
import {
  MappingLog, parseCsv, toAssetKind, toCountry, toCurrency, toEnum, toNumber, yearsBetween, round,
  ISSUER_TYPE_SYNONYMS, STATUS_SYNONYMS, type AssetKind,
} from '../core.js';
import { TOKENISATION_FIELDS, type TokenisedCollateralExtension, type TokenisationAttributes } from '../extension.js';

export const CANONICAL_FIELDS = [
  'id', 'isin', 'cusip', 'figi', 'name', 'kind', 'currency', 'issuerType', 'issuerCountry',
  'maturityDate', 'remainingMaturityYears', 'quantity', 'marketValue', 'status',
  ...TOKENISATION_FIELDS,
] as const;
export type CanonicalField = (typeof CANONICAL_FIELDS)[number];

export interface FieldMap {
  name: string;
  format: 'csv' | 'json';
  /** For JSON: dot path to the array of records ('' or absent = the root is the array). */
  recordsPath?: string;
  /** canonical field -> source column name (CSV) or dot path (JSON). */
  fields: Partial<Record<CanonicalField, string>>;
  /** Optional per-field translation of source codes, e.g. { "kind": { "UKT": "gilt" } }. */
  valueMaps?: Partial<Record<CanonicalField, Record<string, string>>>;
  defaults?: Partial<Record<CanonicalField, string>>;
}

/** The facts the eligibility engine needs, already in CDM vocabulary. */
export interface AssetFacts extends AssetKind {
  ref: string;
  identifier: AssetIdentifier;
  currency?: CdmEnum<'CurrencyCodeEnum'>;
  issuerType?: CdmEnum<'CollateralEntityTypeEnum'>;
  issuerCountry?: CdmEnum<'ISOCountryCodeEnum'>;
  maturityYears?: number;
  quantity?: number;
  marketValue?: number;
  tokenised: boolean;
}

export interface RecordsMapping {
  cdm: CollateralPortfolio;
  extension: TokenisedCollateralExtension;
  assets: AssetFacts[];
  log: MappingLog;
}

const dig = (obj: any, path: string) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);

export function mapRecords(text: string, map: FieldMap, opts: { file?: string; asOf: string; portfolioId?: string }): RecordsMapping {
  const file = opts.file ?? `${map.name}.${map.format}`;
  const log = new MappingLog();
  let records: any[];
  if (map.format === 'csv') records = parseCsv(text);
  else {
    const parsed = JSON.parse(text);
    records = map.recordsPath ? dig(parsed, map.recordsPath) : parsed;
    if (!Array.isArray(records)) throw new Error(`${file}: '${map.recordsPath ?? '(root)'}' is not an array of records`);
  }

  for (const f of Object.keys(map.fields)) if (!(CANONICAL_FIELDS as readonly string[]).includes(f)) log.warn(`field-map:${map.name}`, 'unknown-field', `'${f}' is not a canonical field and was ignored`);
  if (map.format === 'csv' && records.length) {
    const cols = new Set(Object.keys(records[0]));
    for (const [f, col] of Object.entries(map.fields)) if (col && !cols.has(col)) log.error(`${file}:header`, 'missing-column', `field '${f}' is mapped to column '${col}', which the file does not have`);
  }

  const positions: CollateralPosition[] = [];
  const assets: AssetFacts[] = [];
  const extension: TokenisedCollateralExtension = { extension: 'x-tokenised-collateral', version: '0.1', isCdm: false, assets: [] };

  records.forEach((rec, i) => {
    const rowRef = map.format === 'csv' ? `row ${i + 2}` : `record ${i}`;
    const loc = (f: CanonicalField) => `${file}:${rowRef}:${map.fields[f] ?? f}`;
    const get = (f: CanonicalField): string => {
      const srcKey = map.fields[f];
      let v = srcKey ? dig(rec, srcKey) : undefined;
      if (v === undefined || v === null || v === '') v = map.defaults?.[f];
      if (v === undefined || v === null) return '';
      const s = String(v).trim();
      return map.valueMaps?.[f]?.[s] ?? s;
    };
    const n = positions.length, base = `$.collateralPosition[${n}]`;
    const errorsBefore = log.issues.filter(x => x.severity === 'error').length;

    const kind = toAssetKind(get('kind'), log, loc('kind'));
    const currency = toCurrency(get('currency'), log, loc('currency'));
    if (!kind) return;
    if (!currency) { log.error(loc('currency'), 'missing-value', 'a currency is required'); return; }

    // identifier: the strongest available, in this order
    let identifier: AssetIdentifier;
    if (kind.assetType === 'CASH') identifier = { identifier: { value: currency }, identifierType: 'CURRENCY_CODE' };
    else {
      const pick = ([['isin', 'ISIN'], ['cusip', 'CUSIP'], ['figi', 'FIGI']] as const).find(([f]) => get(f));
      if (pick) {
        const v = get(pick[0]).toUpperCase();
        if (pick[0] === 'isin' && !isValidIsin(v)) log.error(loc('isin'), 'isin-check-digit', `'${v}' fails the ISIN format or check digit`);
        identifier = { identifier: { value: v }, identifierType: pick[1] };
      } else if (get('name')) {
        identifier = { identifier: { value: get('name') }, identifierType: 'NAME' };
        log.warn(loc('name'), 'weak-identifier', 'no ISIN, CUSIP or FIGI; identified by name only, which other firms cannot match reliably');
      } else { log.error(`${file}:${rowRef}`, 'missing-identifier', 'a security needs an ISIN, CUSIP, FIGI or at least a name'); return; }
    }

    const asset: Asset = kind.assetType === 'CASH'
      ? { Cash: { identifier: [identifier], assetType: 'CASH' } }
      : { Instrument: { Security: { identifier: [identifier], assetType: 'SECURITY', securityType: kind.securityType!, ...(kind.fundType && { fundType: kind.fundType }) } } };
    if (kind.assetType !== 'CASH' && !kind.securityType) { log.error(loc('kind'), 'unsupported-asset', `asset kind '${get('kind')}' maps to ${kind.assetType}, which this mapper does not build as a position`); return; }

    const quantity = toNumber(get('quantity'), log, loc('quantity'), true);
    const unit = kind.securityType === 'DEBT' || kind.assetType === 'CASH' ? { currency: { value: currency } } : { financialUnit: 'SHARE' as const };
    if (quantity !== undefined && quantity < 0) log.error(loc('quantity'), 'negative-quantity', 'collateral quantities must be non-negative; record a return as a separate event');

    const status = toEnum(get('status'), 'CollateralStatusEnum', STATUS_SYNONYMS, log, loc('status'));
    if (status === 'FULL_AMOUNT') log.error(loc('status'), 'CollateralPositionStatusSettledOrInTransitOnly', 'a position status must be settled or in transit');

    const issuerType = toEnum(get('issuerType'), 'CollateralEntityTypeEnum', ISSUER_TYPE_SYNONYMS, log, loc('issuerType'));
    const issuerCountry = toCountry(get('issuerCountry'), log, loc('issuerCountry'));
    let maturityYears = toNumber(get('remainingMaturityYears'), log, loc('remainingMaturityYears'));
    const md = get('maturityDate');
    if (maturityYears === undefined && md) {
      if (Number.isNaN(Date.parse(md))) log.error(loc('maturityDate'), 'not-a-date', `'${md}' is not an ISO date (YYYY-MM-DD)`);
      else {
        maturityYears = round(yearsBetween(opts.asOf, md), 4);
        if (maturityYears <= 0) log.error(loc('maturityDate'), 'matured', `matured on ${md}, before the as-of date ${opts.asOf}`);
      }
    }
    if (kind.securityType === 'DEBT' && maturityYears === undefined) log.warn(loc('maturityDate'), 'missing-value', 'a bond without a maturity cannot be checked against maturity bands');

    if (log.issues.filter(x => x.severity === 'error').length > errorsBefore) return; // do not emit a half-mapped position

    positions.push({
      priceQuantity: [{ quantity: { value: quantity!, unit } }],
      asset,
      ...(status && { collateralPositionStatus: status }),
    });
    const assetPath = kind.assetType === 'CASH' ? `${base}.asset.Cash` : `${base}.asset.Instrument.Security`;
    log.trace(loc('kind'), `${assetPath}.securityType`, kind.securityType ?? kind.assetType);
    log.trace(identifier.identifierType === 'CURRENCY_CODE' ? loc('currency') : loc(identifier.identifierType === 'NAME' ? 'name' : identifier.identifierType.toLowerCase() as CanonicalField), `${assetPath}.identifier[0]`, identifier);
    log.trace(loc('quantity'), `${base}.priceQuantity[0].quantity.value`, quantity);
    if (status) log.trace(loc('status'), `${base}.collateralPositionStatus`, status);

    // tokenisation attributes go to the extension, keyed by the same identifier; CDM objects are never modified
    // an asset counts as tokenised when it has a settlement network
    const tok: Partial<TokenisationAttributes> = {};
    const tokenised = get('settlementNetwork') !== '';
    if (tokenised) for (const f of TOKENISATION_FIELDS) { const v = get(f); if (v) tok[f] = v; }
    if (tokenised) {
      const missing = TOKENISATION_FIELDS.filter(f => !tok[f]);
      if (missing.length) log.warn(loc('settlementNetwork'), 'extension-incomplete', `tokenised asset is missing ${missing.join(', ')}`);
      extension.assets.push({ assetIdentifier: identifier, ...tok });
      log.trace(loc('settlementNetwork'), `extension.assets[${extension.assets.length - 1}]`, tok);
    }

    assets.push({
      ref: `${file}:${rowRef}`, identifier, ...kind, currency, issuerType, issuerCountry, maturityYears,
      quantity, marketValue: toNumber(get('marketValue'), log, loc('marketValue')), tokenised,
    });
  });

  const cdm: CollateralPortfolio = {
    ...(opts.portfolioId && { portfolioIdentifier: { issuer: { value: map.name }, assignedIdentifier: [{ identifier: { value: opts.portfolioId } }] } }),
    collateralPosition: positions,
  };
  return { cdm, extension, assets, log };
}

/** ISO 6166: 2 letters, 9 alphanumerics, 1 check digit (Luhn over letters expanded to numbers). */
export function isValidIsin(isin: string): boolean {
  if (!/^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(isin)) return false;
  const digits = isin.slice(0, 11).split('').map(ch => (/[A-Z]/.test(ch) ? String(ch.charCodeAt(0) - 55) : ch)).join('');
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 0) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return (10 - (sum % 10)) % 10 === Number(isin[11]);
}
