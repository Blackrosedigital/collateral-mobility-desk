// Token attributes panel logic — paste unchanged into src/cdm/extension/token-attribute-check.ts
// Checks one asset in two layers: the CDM eligibility schedule (what the asset is) and the
// tokenisation extension (how it is held and moved). CDM alone cannot tell a tokenised MMF
// unit from a traditional one; only the extension conditions can.
import { evaluateEligibility, type AssetFacts } from '../cdm-eligibility';

/** Token conditions in force: from an applied approved schedule, or the Desk's built-in extension. */
export interface TokenConditions {
  settlementNetwork: string;
  custodian: string;
  transferMode: string;
  /** clause reference and quote per condition, when the schedule came with citations */
  citations?: Partial<Record<'settlementNetwork' | 'custodian' | 'transferMode', { clauseRef: string; quote: string }>>;
  source: string; // e.g. "Approved schedule DEMO-CSA-0001" or "Built-in schedule"
}

/** What the asset's token record says (all optional: a traditional asset has none). */
export interface TokenProfile {
  settlementNetwork?: string; custodian?: string; transferMode?: string;
  custodyModel?: string; finalityPoint?: string; cashLegType?: string;
  operatingHours?: string; tokenIssuer?: string; underlyingIssuer?: string;
}

export type RowResult = 'MET' | 'NOT_MET' | 'NOT_STATED' | 'RECORDED';
export interface TokenRow {
  attribute: string; label: string; required: string | null; actual: string | null;
  result: RowResult; clauseRef: string | null; quote: string | null; reason: string;
}

export interface TokenAttributeCheck {
  cdm: { eligible: boolean; matchedIndex: number | null; haircut: number | null; concentrationCap: number | null; trace: string[] };
  tokenised: boolean;
  rows: TokenRow[];
  ledgerReady: boolean;
  usableOutOfHours: boolean;
  verdict: string;
}

const norm = (s?: string | null) => (s ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_');
/** Transfer modes may arrive as an enum or as clause prose ("Direct title transfer on-ledger …"). */
const normMode = (s?: string | null) => {
  const n = norm(s);
  if (/TITLE_TRANSFER/.test(n) && /ON_?LEDGER/.test(n)) return 'TITLE_TRANSFER_ON_LEDGER';
  if (/PLEDGE/.test(n)) return 'PLEDGE_ON_LEDGER';
  return n;
};

const CONDITIONS: { key: 'settlementNetwork' | 'custodian' | 'transferMode'; label: string; mode: 'text' | 'enum' }[] = [
  { key: 'settlementNetwork', label: 'Settlement network', mode: 'text' },
  { key: 'custodian', label: 'Custodian', mode: 'text' },
  { key: 'transferMode', label: 'Holding and transfer', mode: 'enum' },
];
const RECORDED: { key: keyof TokenProfile; label: string }[] = [
  { key: 'custodyModel', label: 'Custody model' },
  { key: 'finalityPoint', label: 'Finality point' },
  { key: 'cashLegType', label: 'Cash leg' },
  { key: 'operatingHours', label: 'Operating hours' },
  { key: 'tokenIssuer', label: 'Token issuer' },
  { key: 'underlyingIssuer', label: 'Underlying issuer' },
];

export function checkTokenAttributes(schedule: any, conditions: TokenConditions, asset: AssetFacts, token: TokenProfile = {}): TokenAttributeCheck {
  const e = evaluateEligibility(schedule, asset);
  const tokenised = Boolean(token.settlementNetwork && token.settlementNetwork.trim());

  const rows: TokenRow[] = CONDITIONS.map(c => {
    const required = conditions[c.key] || null;
    const actual = token[c.key]?.trim() || null;
    const cit = conditions.citations?.[c.key];
    const same = c.mode === 'enum' ? normMode(actual) === normMode(required) : (actual ?? '').toLowerCase() === (required ?? '').toLowerCase();
    let result: RowResult, reason: string;
    if (!required) { result = 'NOT_STATED'; reason = 'The schedule sets no requirement'; }
    else if (!actual) { result = 'NOT_STATED'; reason = tokenised ? `${c.label} not stated for this asset` : 'Not a tokenised asset: no token record'; }
    else if (same) { result = 'MET'; reason = 'Matches the schedule'; }
    else { result = 'NOT_MET'; reason = `${actual} is not ${required}`; }
    return { attribute: c.key, label: c.label, required, actual, result, clauseRef: cit?.clauseRef ?? null, quote: cit?.quote ?? null, reason };
  });
  for (const r of RECORDED) {
    const actual = token[r.key]?.trim() || null;
    rows.push({ attribute: r.key, label: r.label, required: null, actual, result: 'RECORDED', clauseRef: null, quote: null,
      reason: actual ? 'Recorded; not a condition in this schedule' : 'Not recorded' });
  }

  const conditionRows = rows.filter(r => r.result !== 'RECORDED');
  const ledgerReady = tokenised && conditionRows.every(r => r.result === 'MET' || (r.result === 'NOT_STATED' && r.required === null));
  const usableOutOfHours = e.eligible && ledgerReady;
  const failed = conditionRows.filter(r => r.result !== 'MET' && r.required !== null);
  const cdmText = e.eligible
    ? `Eligible under CDM criteria[${e.matchedIndex}] at a ${((e.haircut ?? 0) * 100).toFixed(1)}% haircut`
    : 'Not eligible under the CDM schedule';
  const tokText = !tokenised ? 'not tokenised, so it cannot move on the ledger'
    : ledgerReady ? 'all token conditions met'
    : `token conditions not met: ${failed.map(f => f.label.toLowerCase()).join(', ')}`;
  return {
    cdm: { eligible: e.eligible, matchedIndex: e.matchedIndex, haircut: e.haircut, concentrationCap: e.concentrationCap, trace: e.trace },
    tokenised, rows, ledgerReady, usableOutOfHours,
    verdict: `${cdmText}; ${tokText}. ${usableOutOfHours ? 'Usable for an out-of-hours call.' : 'Not usable for an out-of-hours call.'}`,
  };
}
