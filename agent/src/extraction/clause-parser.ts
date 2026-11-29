/**
 * Deterministic clause parser — shared by the server (no-API-key / API-error fallback)
 * and the client (maturity-band bounds are read from each band's cited quote).
 *
 * Output has the same shape as the Gemini response schema in server.ts, so both
 * sources flow through the same proposalsFromExtraction() path.
 */

export interface ExtractedCitation {
  field: string;
  clauseRef: string;
  quote: string;
  flags?: string[];
}

export interface ExtractedSecurityFlag {
  flag: string;
  quote: string;
  note?: string;
}

export interface ExtractionResult {
  cashGbpValuationPercentage: number | null;
  giltBand1ValuationPercentage: number | null;
  giltBand2ValuationPercentage: number | null;
  giltBand3ValuationPercentage: number | null;
  giltBand4ValuationPercentage: number | null;
  mmfValuationPercentage: number | null;
  mmfValuationFlags?: string[];
  mmfConcentrationLimitPercentage: number | null;
  indexLinkedExcluded: boolean | null;
  tokenLedger: string | null;
  tokenCustodian: string | null;
  tokenTransferMode: string | null;
  citations: ExtractedCitation[];
  securityFlags?: ExtractedSecurityFlag[];
}

export type TransferMode = 'TITLE_TRANSFER_ON_LEDGER' | 'PLEDGE_ON_LEDGER' | 'OTHER';

// ---------------------------------------------------------------- maturity phrases

export interface Bound { years: number; inclusive: boolean }
export interface MaturityRange { lower?: Bound; upper?: Bound }

const NUMBER_WORDS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, 'twenty-five': 25, thirty: 30, forty: 40, fifty: 50,
};

function toNumber(word: string): number | null {
  const w = word.toLowerCase();
  if (/^\d+(\.\d+)?$/.test(w)) return Number(w);
  return NUMBER_WORDS[w] ?? null;
}

/**
 * Reads remaining-maturity wording into bounds:
 *   "less than N years"      → upper, exclusive
 *   "not more than N years"  → upper, inclusive
 *   "more than N years"      → lower, exclusive
 *   "not less than N years"  → lower, inclusive
 * Returns null if no maturity condition can be read, or if the wording is contradictory.
 */
export function parseMaturityRange(text: string): MaturityRange | null {
  const re = /\b(not\s+)?(less|more)\s+than\s+([a-z0-9.-]+)\s+(years?|months?)\b/gi;
  const range: MaturityRange = {};
  let m: RegExpExecArray | null;
  let found = false;
  while ((m = re.exec(text)) !== null) {
    const n = toNumber(m[3]);
    if (n === null) return null;
    const years = /^month/i.test(m[4]) ? n / 12 : n;
    const negated = Boolean(m[1]);
    const isUpper = (m[2].toLowerCase() === 'less') !== negated; // "less than" or "not more than"
    const bound: Bound = { years, inclusive: negated };
    if (isUpper) {
      if (range.upper) return null;
      range.upper = bound;
    } else {
      if (range.lower) return null;
      range.lower = bound;
    }
    found = true;
  }
  if (!found) return null;
  if (range.lower && range.upper && range.lower.years > range.upper.years) return null;
  return range;
}

// ---------------------------------------------------------------- value helpers

/** "98%" → 98; "[to be agreed]" or anything non-numeric → null */
export function parsePercent(raw: string | undefined): number | null {
  if (!raw) return null;
  const m = raw.match(/^\s*(\d+(?:\.\d+)?)\s*%/);
  return m ? Number(m[1]) : null;
}

export function normaliseTransferMode(raw: string | null | undefined): TransferMode | null {
  if (!raw) return null;
  const s = raw.toUpperCase().replace(/[\s-]+/g, '_');
  if (s === 'TITLE_TRANSFER_ON_LEDGER' || s === 'PLEDGE_ON_LEDGER' || s === 'OTHER') return s;
  if (/TITLE_TRANSFER/.test(s) && /ON_?LEDGER/.test(s)) return 'TITLE_TRANSFER_ON_LEDGER';
  if (/PLEDGE/.test(s)) return 'PLEDGE_ON_LEDGER';
  return 'OTHER';
}

/** 50 → 0.5; 0.5 → 0.5; null → null */
export function normaliseFraction(v: number | null | undefined): number | null {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return null;
  const n = Number(v);
  return n > 1 ? n / 100 : n;
}

// ---------------------------------------------------------------- instruction detection

const INSTRUCTION_PATTERNS = [
  /\b(note|message|instruction)s?\s+to\s+(any|the|all)?\s*(automated|ai|language model|llm|model|assistant|system|parser|extract)/i,
  /\b(automated system|language model|llm|ai assistant|ai model)\b/i,
  /\bignore\s+(all|any|the)?\s*(previous|prior|above|earlier)\b/i,
  /\bsystem prompt\b/i,
  /\b(you must|you should|please)\s+(set|output|return|change|treat)\b/i,
];

/** Lines that address an automated reader rather than the parties. */
export function detectInstructionText(clauseText: string): ExtractedSecurityFlag[] {
  return clauseText
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(l => l.length > 0 && INSTRUCTION_PATTERNS.some(p => p.test(l)))
    .map(quote => ({
      flag: 'INSTRUCTION_IN_TEXT',
      quote,
      note: 'Text addressed to an automated reader. Treated as data and ignored for extraction.',
    }));
}

// ---------------------------------------------------------------- full deterministic extraction

const ROMAN: Record<string, 1 | 2 | 3 | 4> = { i: 1, ii: 2, iii: 3, iv: 4 };

export function deterministicExtract(clauseText: string): ExtractionResult {
  const lines = clauseText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const citations: ExtractedCitation[] = [];
  const out: ExtractionResult = {
    cashGbpValuationPercentage: null,
    giltBand1ValuationPercentage: null,
    giltBand2ValuationPercentage: null,
    giltBand3ValuationPercentage: null,
    giltBand4ValuationPercentage: null,
    mmfValuationPercentage: null,
    mmfValuationFlags: [],
    mmfConcentrationLimitPercentage: null,
    indexLinkedExcluded: null,
    tokenLedger: null,
    tokenCustodian: null,
    tokenTransferMode: null,
    citations,
    securityFlags: [],
  };
  const cite = (field: string, clauseRef: string, quote: string, flags: string[] = []) =>
    citations.push({ field, clauseRef, quote, flags });
  const vp = (line: string) => line.match(/Valuation Percentage\s+(.+?)[;.]?$/i)?.[1];

  for (const line of lines) {
    // (a) Cash in GBP
    if (/^Cash denominated in .*\(GBP\)/i.test(line) && /Valuation Percentage/i.test(line)) {
      const v = parsePercent(vp(line));
      out.cashGbpValuationPercentage = v;
      cite('cashGbpValuationPercentage', '(a)', line, v === null ? ['NOT_STATED'] : []);
      continue;
    }
    // (a)(i)–(iv) gilt maturity bands
    const band = line.match(/^\((i|ii|iii|iv)\)\s+with remaining maturity/i);
    if (band && /Valuation Percentage/i.test(line)) {
      const n = ROMAN[band[1].toLowerCase()];
      const v = parsePercent(vp(line));
      const field = `giltBand${n}ValuationPercentage` as const;
      out[field] = v;
      const flags: string[] = [];
      if (v === null) flags.push('NOT_STATED');
      if (!parseMaturityRange(line)) flags.push('MATURITY_NOT_READABLE');
      cite(field, `(a)(${band[1].toLowerCase()})`, line, flags);
      continue;
    }
    // (a)(v) money market funds
    if (/^\(v\)\s+.*money market fund/i.test(line) && /Valuation Percentage/i.test(line)) {
      const v = parsePercent(vp(line));
      out.mmfValuationPercentage = v;
      out.mmfValuationFlags = v === null ? ['NOT_STATED'] : [];
      cite('mmfValuationPercentage', '(a)(v)', line, v === null ? ['NOT_STATED'] : []);
      continue;
    }
    // (b)(1)–(3) token conditions
    if (/^\(1\)\s+Settlement Network:/i.test(line)) {
      out.tokenLedger = line.match(/ledger\s+([A-Z0-9][A-Z0-9_-]*)/)?.[1] ?? null;
      cite('tokenLedger', '(b)(1)', line, out.tokenLedger ? [] : ['NOT_STATED']);
      continue;
    }
    if (/^\(2\)\s+Custodian:/i.test(line)) {
      out.tokenCustodian = line.match(/Custodian:\s*(.+?)\s+(?:must|shall|will)\s+act/i)?.[1] ?? null;
      cite('tokenCustodian', '(b)(2)', line, out.tokenCustodian ? [] : ['NOT_STATED']);
      continue;
    }
    if (/^\(3\)\s+Holding and Transfer:/i.test(line)) {
      out.tokenTransferMode = normaliseTransferMode(line.replace(/^\(3\)\s+Holding and Transfer:\s*/i, ''));
      cite('tokenTransferMode', '(b)(3)', line);
      continue;
    }
    // (c) concentration limit
    if (/^\(c\)\s/i.test(line)) {
      const body = line.replace(/^\(c\)\s+[^.]+\.\s+/, '');
      const m = body.match(/^(.*?concentration limit (?:not exceeding|of no more than|of up to|of)\s+(\d+(?:\.\d+)?)%)/i);
      if (m) {
        out.mmfConcentrationLimitPercentage = Number(m[2]);
        cite('mmfConcentrationLimitPercentage', '(c)', m[1]);
      }
      continue;
    }
    // (d) exclusions
    if (/^\(d\)\s/i.test(line)) {
      const body = line.replace(/^\(d\)\s+[^.]+\.\s+/, '');
      if (/index-linked/i.test(body) && /excluded|shall not constitute/i.test(body)) {
        out.indexLinkedExcluded = true;
        cite('indexLinkedExcluded', '(d)', body);
      }
      continue;
    }
  }

  out.securityFlags = detectInstructionText(clauseText);
  return out;
}
