// Shared pieces: CSV reading, mapping results with lineage, and the value
// normalisers that turn messy source values into CDM enum values.

import { CDM_ENUMS, type CdmEnum, type CdmEnumName } from './cdm/generated.js';
import type { Issue } from './cdm/validate.js';
import type { PeriodBound } from './cdm/types.js';

// ---- mapping results -------------------------------------------------------

/** Where a CDM value came from: source cell -> CDM path. */
export interface Lineage { source: string; cdmPath: string; value: unknown }

export class MappingLog {
  issues: Issue[] = [];
  lineage: Lineage[] = [];
  error(source: string, rule: string, message: string) { this.issues.push({ severity: 'error', path: source, rule, message }); }
  warn(source: string, rule: string, message: string) { this.issues.push({ severity: 'warning', path: source, rule, message }); }
  trace(source: string, cdmPath: string, value: unknown) { this.lineage.push({ source, cdmPath, value }); }
}

// ---- CSV -------------------------------------------------------------------

/** RFC 4180 CSV: quoted fields, embedded commas/quotes/newlines, CRLF. Returns records keyed by header. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [], field = '', quoted = false;
  const s = text.replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"' && s[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some(f => f.trim() !== '')) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some(f => f.trim() !== '')) rows.push(row);
  if (!rows.length) return [];
  const header = rows[0].map(h => h.trim());
  return rows.slice(1).map(r => Object.fromEntries(header.map((h, i) => [h, (r[i] ?? '').trim()])));
}

// ---- normalisers -----------------------------------------------------------

const key = (s: string) => s.trim().toLowerCase().replace(/[\s_\-./]+/g, ' ');

/** Accept an exact CDM enum value (any case, spaces or underscores) or a listed synonym. */
export function toEnum<N extends CdmEnumName>(
  raw: string, enumName: N, synonyms: Record<string, CdmEnum<N>>, log: MappingLog, source: string,
): CdmEnum<N> | undefined {
  if (!raw?.trim()) return undefined;
  const values = CDM_ENUMS[enumName] as readonly string[];
  const exact = raw.trim().toUpperCase().replace(/[\s\-]+/g, '_');
  if (values.includes(exact)) return exact as CdmEnum<N>;
  const syn = synonyms[key(raw)];
  if (syn) return syn;
  log.error(source, 'unmapped-value', `'${raw}' has no ${enumName} mapping; add it to the synonyms or fix the source`);
  return undefined;
}

export const ISSUER_TYPE_SYNONYMS: Record<string, CdmEnum<'CollateralEntityTypeEnum'>> = {
  'sovereign': 'SOVEREIGN_CENTRAL_BANK', 'government': 'SOVEREIGN_CENTRAL_BANK', 'govt': 'SOVEREIGN_CENTRAL_BANK',
  'central bank': 'SOVEREIGN_CENTRAL_BANK', 'treasury': 'SOVEREIGN_CENTRAL_BANK', 'dmo': 'SOVEREIGN_CENTRAL_BANK',
  'supranational': 'SUPRA_NATIONAL', 'supra': 'SUPRA_NATIONAL', 'agency': 'QUASI_GOVERNMENT', 'gse': 'QUASI_GOVERNMENT',
  'municipal': 'REGIONAL_GOVERNMENT', 'local authority': 'REGIONAL_GOVERNMENT', 'corp': 'CORPORATE', 'spv': 'SPECIAL_PURPOSE_VEHICLE',
};
export const STATUS_SYNONYMS: Record<string, CdmEnum<'CollateralStatusEnum'>> = {
  'settled': 'SETTLED_AMOUNT', 'held': 'SETTLED_AMOUNT', 'available': 'SETTLED_AMOUNT',
  'pending': 'IN_TRANSIT_AMOUNT', 'in transit': 'IN_TRANSIT_AMOUNT', 'unsettled': 'IN_TRANSIT_AMOUNT',
};
export const COUNTRY_SYNONYMS: Record<string, CdmEnum<'ISOCountryCodeEnum'>> = { 'uk': 'GB', 'united kingdom': 'GB', 'usa': 'US', 'united states': 'US' };

/** What kind of asset a source row describes, independent of source spelling. */
export interface AssetKind {
  assetType: CdmEnum<'AssetTypeEnum'>;
  securityType?: CdmEnum<'SecurityTypeEnum'>;
  fundType?: CdmEnum<'FundProductTypeEnum'>;
}
const KINDS: Record<string, AssetKind> = {
  'cash': { assetType: 'CASH' },
  'debt': { assetType: 'SECURITY', securityType: 'DEBT' }, 'bond': { assetType: 'SECURITY', securityType: 'DEBT' },
  'gilt': { assetType: 'SECURITY', securityType: 'DEBT' }, 'government bond': { assetType: 'SECURITY', securityType: 'DEBT' },
  'treasury': { assetType: 'SECURITY', securityType: 'DEBT' }, 'note': { assetType: 'SECURITY', securityType: 'DEBT' },
  'equity': { assetType: 'SECURITY', securityType: 'EQUITY' }, 'share': { assetType: 'SECURITY', securityType: 'EQUITY' },
  'fund': { assetType: 'SECURITY', securityType: 'FUND' },
  'mmf': { assetType: 'SECURITY', securityType: 'FUND', fundType: 'MONEY_MARKET_FUND' },
  'money market fund': { assetType: 'SECURITY', securityType: 'FUND', fundType: 'MONEY_MARKET_FUND' },
  'etf': { assetType: 'SECURITY', securityType: 'FUND', fundType: 'EXCHANGE_TRADED_FUND' },
  'mutual fund': { assetType: 'SECURITY', securityType: 'FUND', fundType: 'MUTUAL_FUND' },
};
export function toAssetKind(raw: string, log: MappingLog, source: string, required = true): AssetKind | undefined {
  const k = KINDS[key(raw ?? '').replace(/^tokeni[sz]ed /, '')];
  if (k) return k;
  const exact = (raw ?? '').trim().toUpperCase();
  if ((CDM_ENUMS.AssetTypeEnum as readonly string[]).includes(exact)) return { assetType: exact as AssetKind['assetType'] };
  if (raw?.trim()) log.error(source, 'unmapped-value', `'${raw}' is not a recognised asset kind (cash, gilt, bond, equity, mmf, fund, etf …)`);
  else if (required) log.error(source, 'missing-value', 'asset kind is required');
  return undefined;
}

export function toCurrency(raw: string, log: MappingLog, source: string): CdmEnum<'CurrencyCodeEnum'> | undefined {
  if (!raw?.trim()) return undefined;
  const c = raw.trim().toUpperCase();
  if ((CDM_ENUMS.CurrencyCodeEnum as readonly string[]).includes(c)) return c as CdmEnum<'CurrencyCodeEnum'>;
  log.error(source, 'unmapped-value', `'${raw}' is not an ISO 4217 code in CDM's CurrencyCodeEnum`);
}

export function toCountry(raw: string, log: MappingLog, source: string) {
  if (!raw?.trim()) return undefined;
  const syn = COUNTRY_SYNONYMS[key(raw)];
  if (syn) { log.warn(source, 'normalised-value', `'${raw}' read as ISO country code ${syn}`); return syn; }
  return toEnum(raw, 'ISOCountryCodeEnum', {}, log, source);
}

/** '2%', '0.02' and '2' all mean two per cent; a bare number >= 1 is read as a percent and flagged. */
export function toDecimalPercent(raw: string, log: MappingLog, source: string): number | undefined {
  if (!raw?.trim()) return undefined;
  const t = raw.trim().replace(/,/g, '');
  const n = Number(t.replace(/%$/, ''));
  if (!Number.isFinite(n)) { log.error(source, 'not-a-number', `'${raw}' is not a number`); return undefined; }
  if (t.endsWith('%')) return round(n / 100);
  if (n >= 1) { log.warn(source, 'normalised-value', `read ${raw} as ${n}% (${round(n / 100)}); write '${n}%' or a decimal to make it explicit`); return round(n / 100); }
  return n;
}

export function toNumber(raw: string, log: MappingLog, source: string, required = false): number | undefined {
  if (!raw?.trim()) { if (required) log.error(source, 'missing-value', 'a number is required'); return undefined; }
  const n = Number(raw.trim().replace(/[,_\s£$€]/g, ''));
  if (!Number.isFinite(n)) { log.error(source, 'not-a-number', `'${raw}' is not a number`); return undefined; }
  return n;
}

export function toBoolean(raw: string, log: MappingLog, source: string, fallback: boolean): boolean {
  if (!raw?.trim()) return fallback;
  const k = key(raw);
  if (['y', 'yes', 'true', '1', 'include', 'included', 'eligible'].includes(k)) return true;
  if (['n', 'no', 'false', '0', 'exclude', 'excluded', 'ineligible'].includes(k)) return false;
  log.error(source, 'unmapped-value', `'${raw}' is not yes/no`);
  return fallback;
}

/** A maturity in years as a CDM PeriodBound: whole years -> Y, else whole months -> M. */
export function yearsToBound(years: number, inclusive: boolean, log: MappingLog, source: string): PeriodBound | undefined {
  if (Number.isInteger(years)) return { period: { periodMultiplier: years, period: 'Y' }, inclusive };
  const months = years * 12;
  if (Math.abs(months - Math.round(months)) < 1e-9) return { period: { periodMultiplier: Math.round(months), period: 'M' }, inclusive };
  log.error(source, 'maturity-precision', `${years} years is not a whole number of months; CDM periods need a whole multiplier`);
}

/** Remaining maturity in years from an ISO date, Act/365. */
export function yearsBetween(asOf: string, maturity: string): number {
  return (Date.parse(maturity) - Date.parse(asOf)) / (365 * 864e5);
}

export const round = (n: number, dp = 10) => Math.round(n * 10 ** dp) / 10 ** dp;
