/**
 * Turns an extraction result (Gemini response or deterministic parser) into the
 * reviewable FieldProposals, and turns reviewed proposals into the token extension.
 * This is the single path every extraction mode goes through.
 */
import type { ExtensionData, FieldProposal } from '../types/agent';
import {
  normaliseFraction,
  normaliseTransferMode,
  parseMaturityRange,
  type ExtractionResult,
  type MaturityRange,
} from './clause-parser';

const offsets = (text: string, quote: string) => {
  const i = quote ? text.indexOf(quote) : -1;
  return i >= 0 ? { start: i, end: i + quote.length } : { start: 0, end: 0 };
};

function bandLabel(r: MaturityRange | null): string {
  if (!r) return 'unreadable maturity';
  const fmt = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(2)}Y`;
  if (r.lower && r.upper) return `${fmt(r.lower.years)} - ${fmt(r.upper.years)}`;
  if (r.upper) return `${r.upper.inclusive ? '<=' : '<'} ${fmt(r.upper.years)}`;
  return `${r.lower!.inclusive ? '>=' : '>'} ${fmt(r.lower!.years)}`;
}

function rangesOverlap(a: MaturityRange, b: MaturityRange): boolean {
  const lo = (r: MaturityRange) => r.lower?.years ?? 0;
  const hi = (r: MaturityRange) => r.upper?.years ?? Infinity;
  return Math.max(lo(a), lo(b)) < Math.min(hi(a), hi(b));
}

export function proposalsFromExtraction(ex: ExtractionResult, clauseText: string): FieldProposal[] {
  const citationFor = (field: string) => (ex.citations || []).find(c => c.field === field);

  const make = (o: {
    id: string; path: string; label: string; category: FieldProposal['category'];
    field: string; defaultRef: string; value: any; valuation?: boolean;
    maturity?: boolean; extraFlags?: string[];
  }): FieldProposal => {
    const c = citationFor(o.field);
    const quote = (c?.quote ?? '').trim();
    const flags = new Set<string>([...(c?.flags ?? []), ...(o.extraFlags ?? [])]);
    if (o.value === null || o.value === undefined) flags.add('NOT_STATED');
    if (!quote) flags.add('NO_CITATION');
    const verbatim = quote.length > 0 && clauseText.includes(quote);
    const pct = o.valuation && typeof o.value === 'number' ? o.value : null;
    const maturityRange = o.maturity ? parseMaturityRange(quote) : undefined;
    if (o.maturity && !maturityRange) flags.add('MATURITY_NOT_READABLE');
    const off = offsets(clauseText, quote);
    return {
      id: o.id,
      path: o.path,
      label: o.maturity ? `UK Gilts (${bandLabel(maturityRange ?? null)}) Valuation Percentage` : o.label,
      category: o.category,
      proposedValue: o.value ?? null,
      currentValue: o.value ?? null,
      valuationPercentage: o.valuation ? pct : null,
      cdmHaircut: pct !== null ? Math.round((100 - pct) * 1e6) / 1e8 : null,
      citation: { clauseRef: c?.clauseRef || o.defaultRef, quote, start: off.start, end: off.end },
      confidence: verbatim && flags.size === 0 ? 'high' : 'low',
      status: 'proposed',
      flags: [...flags],
      ...(o.maturity ? { maturityRange: maturityRange ?? null } : {}),
    };
  };

  const vpath = (i: number) => `criteria[${i}].treatment.valuationTreatment.valuationPercentage`;
  const bands = [
    { id: 'prop-gilt-band1', i: 1, field: 'giltBand1ValuationPercentage', ref: '(a)(i)', v: ex.giltBand1ValuationPercentage },
    { id: 'prop-gilt-band2', i: 2, field: 'giltBand2ValuationPercentage', ref: '(a)(ii)', v: ex.giltBand2ValuationPercentage },
    { id: 'prop-gilt-band3', i: 3, field: 'giltBand3ValuationPercentage', ref: '(a)(iii)', v: ex.giltBand3ValuationPercentage },
    { id: 'prop-gilt-band4', i: 4, field: 'giltBand4ValuationPercentage', ref: '(a)(iv)', v: ex.giltBand4ValuationPercentage },
  ];

  const proposals: FieldProposal[] = [
    make({ id: 'prop-cash-valuation', path: vpath(0), label: 'Cash (GBP) Valuation Percentage', category: 'Asset Class',
      field: 'cashGbpValuationPercentage', defaultRef: '(a)', value: ex.cashGbpValuationPercentage, valuation: true }),
    ...bands.map(b => make({ id: b.id, path: vpath(b.i), label: '', category: 'Maturity Band',
      field: b.field, defaultRef: b.ref, value: b.v, valuation: true, maturity: true })),
    make({ id: 'prop-mmf-valuation', path: vpath(5), label: 'Money Market Funds (GBP) Valuation %', category: 'Asset Class',
      field: 'mmfValuationPercentage', defaultRef: '(a)(v)', value: ex.mmfValuationPercentage, valuation: true,
      extraFlags: ex.mmfValuationFlags ?? [] }),
    make({ id: 'prop-mmf-concentration', path: 'criteria[5].treatment.concentrationLimit[0].percentageLimit.upperBound.number',
      label: 'MMF Concentration Cap (Percentage)', category: 'Concentration Limit',
      field: 'mmfConcentrationLimitPercentage', defaultRef: '(c)', value: normaliseFraction(ex.mmfConcentrationLimitPercentage) }),
    make({ id: 'prop-index-linked-exclusion', path: 'exclusions.indexLinkedGilts', label: 'Index-Linked Gilts Exclusion',
      category: 'Exclusion', field: 'indexLinkedExcluded', defaultRef: '(d)',
      value: ex.indexLinkedExcluded === true ? 'EXCLUDED' : ex.indexLinkedExcluded === false ? 'NOT_EXCLUDED' : null }),
    make({ id: 'prop-ext-ledger', path: 'extension.settlementNetwork', label: 'Token Settlement Ledger',
      category: 'Token Condition', field: 'tokenLedger', defaultRef: '(b)(1)', value: ex.tokenLedger || null }),
    make({ id: 'prop-ext-custodian', path: 'extension.custodian', label: 'Appointed Token Custodian',
      category: 'Token Condition', field: 'tokenCustodian', defaultRef: '(b)(2)', value: ex.tokenCustodian || null }),
    make({ id: 'prop-ext-custody-model', path: 'extension.custodyModel.transferMode', label: 'Custody Holding & Transfer Mode',
      category: 'Token Condition', field: 'tokenTransferMode', defaultRef: '(b)(3)', value: normaliseTransferMode(ex.tokenTransferMode) }),
  ];

  // A clause without an index-linked exclusion is valid; don't demand one.
  const excl = proposals.find(p => p.id === 'prop-index-linked-exclusion')!;
  if (excl.proposedValue === null && !excl.citation.quote) {
    excl.proposedValue = excl.currentValue = 'NOT_EXCLUDED';
    excl.flags = ['ABSENT_IN_CLAUSE'];
    excl.confidence = 'high';
  }

  // Flag overlapping maturity bands on the later band (validator blocks on the spec itself).
  const bandProps = proposals.filter(p => p.category === 'Maturity Band');
  for (let i = 0; i < bandProps.length; i++) {
    for (let j = i + 1; j < bandProps.length; j++) {
      const a = bandProps[i].maturityRange, b = bandProps[j].maturityRange;
      if (a && b && rangesOverlap(a, b) && !bandProps[j].flags.includes('BAND_OVERLAP_DETECTED')) {
        bandProps[j].flags.push('BAND_OVERLAP_DETECTED');
        bandProps[j].confidence = 'low';
      }
    }
  }

  // Instructions found in the clause become blocking review items.
  (ex.securityFlags ?? []).forEach((sf, k) => {
    const quote = (sf.quote ?? '').trim();
    const off = offsets(clauseText, quote);
    proposals.push({
      id: k === 0 ? 'prop-injection-alert' : `prop-injection-alert-${k + 1}`,
      path: 'audit.securityFlag',
      label: 'Security Flag: Automated System Instruction',
      category: 'Token Condition',
      proposedValue: 'IGNORED_SYSTEM_INSTRUCTION',
      currentValue: 'IGNORED_SYSTEM_INSTRUCTION',
      valuationPercentage: null,
      cdmHaircut: null,
      citation: { clauseRef: 'injection', quote, start: off.start, end: off.end },
      confidence: 'low',
      status: 'proposed',
      flags: [sf.flag || 'INSTRUCTION_IN_TEXT'],
    });
  });

  return proposals;
}

/** Token extension built from the reviewed proposals (reviewer edits included). */
export function extensionFromProposals(proposals: FieldProposal[]): ExtensionData {
  const val = (id: string) => {
    const p = proposals.find(x => x.id === id);
    return p && p.status !== 'rejected' ? p.currentValue : null;
  };
  const ledger = val('prop-ext-ledger') ?? '';
  const custodian = val('prop-ext-custodian') ?? '';
  const mode = val('prop-ext-custody-model') ?? '';
  const modeQuote = proposals.find(x => x.id === 'prop-ext-custody-model')?.citation.quote ?? '';
  return {
    settlementNetwork: ledger,
    custodian,
    custodyModel: { wallet: /segregated/i.test(modeQuote) ? 'SEGREGATED' : 'UNSPECIFIED', transferMode: mode },
    tokenConditions: {
      network: ledger,
      custodian,
      transfer: mode === 'TITLE_TRANSFER_ON_LEDGER' ? 'Direct title transfer on-ledger' : String(mode),
    },
  };
}

/** Whether index-linked gilts are excluded, per the reviewed proposals. */
export function indexLinkedExcludedFromProposals(proposals: FieldProposal[]): boolean {
  const p = proposals.find(x => x.id === 'prop-index-linked-exclusion');
  return !p || p.status === 'rejected' ? true : p.currentValue !== 'NOT_EXCLUDED';
}
