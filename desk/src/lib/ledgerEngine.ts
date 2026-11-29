import { LedgerEvent } from '../types';
import { computeSha256, computeCdmHash } from './crypto';

export const GENESIS_PREV_HASH =
  '0000000000000000000000000000000000000000000000000000000000000000';

export async function createLedgerEvent(
  prevEvent: LedgerEvent | null,
  type: string,
  party: string,
  asset: string,
  amount: number | string,
  metadata?: Record<string, any>,
  customTimestamp?: string,
  cdmType?: string,
  cdmObject?: any
): Promise<LedgerEvent> {
  const seq = prevEvent ? prevEvent.seq + 1 : 1;
  const prevHash = prevEvent ? prevEvent.hash : GENESIS_PREV_HASH;
  // Always use provided scenario timestamp or fallback to simulated Oct 2 2026 clock
  const ts = customTimestamp || '2026-10-02T16:30:00.000Z';

  // Compute cdmHash if cdmObject is provided
  let calculatedCdmHash: string | undefined = undefined;
  if (cdmObject) {
    calculatedCdmHash = await computeCdmHash(cdmObject);
  } else if (metadata?.cdmHash) {
    calculatedCdmHash = metadata.cdmHash;
  }

  const effectiveCdmType = cdmType || metadata?.cdmType;

  const payload = JSON.stringify({
    seq,
    prevHash,
    ts,
    type,
    party,
    asset,
    amount,
    metadata: metadata || {},
    cdmType: effectiveCdmType,
    cdmHash: calculatedCdmHash,
  });

  const hash = await computeSha256(payload);

  return {
    seq,
    ts,
    type,
    party,
    asset,
    amount,
    prevHash,
    hash,
    metadata,
    cdmType: effectiveCdmType,
    cdmHash: calculatedCdmHash,
    cdmObject,
  };
}

/**
 * Verify complete SHA-256 cryptographic chain, including recomputed cdmHash
 */
export async function verifyLedgerChain(
  events: LedgerEvent[]
): Promise<{ isValid: boolean; brokenAtSeq: number | null; totalVerified: number }> {
  if (events.length === 0) {
    return { isValid: true, brokenAtSeq: null, totalVerified: 0 };
  }

  for (let i = 0; i < events.length; i++) {
    const current = events[i];
    const expectedPrevHash = i === 0 ? GENESIS_PREV_HASH : events[i - 1].hash;

    if (current.prevHash !== expectedPrevHash) {
      return { isValid: false, brokenAtSeq: current.seq, totalVerified: i };
    }

    // Recompute and verify cdmHash if cdmObject is attached
    if (current.cdmObject && current.cdmHash) {
      const recomputedCdmHash = await computeCdmHash(current.cdmObject);
      if (recomputedCdmHash !== current.cdmHash) {
        return { isValid: false, brokenAtSeq: current.seq, totalVerified: i };
      }
    }

    const payload = JSON.stringify({
      seq: current.seq,
      prevHash: current.prevHash,
      ts: current.ts,
      type: current.type,
      party: current.party,
      asset: current.asset,
      amount: current.amount,
      metadata: current.metadata || {},
      cdmType: current.cdmType,
      cdmHash: current.cdmHash,
    });

    const calculatedHash = await computeSha256(payload);
    if (calculatedHash !== current.hash) {
      return { isValid: false, brokenAtSeq: current.seq, totalVerified: i };
    }
  }

  return { isValid: true, brokenAtSeq: null, totalVerified: events.length };
}

/**
 * Format ledger timestamp in Europe/London (UK time)
 * Oct 2, 2026 is British Summer Time (BST, UTC+1)
 */
export function formatEventTime(isoString: string): string {
  try {
    const d = new Date(isoString);
    return d.toLocaleTimeString('en-GB', {
      timeZone: 'Europe/London',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  } catch (e) {
    return isoString;
  }
}

export function formatEventDateTimeUk(isoString: string): string {
  try {
    const d = new Date(isoString);
    const timeStr = d.toLocaleTimeString('en-GB', {
      timeZone: 'Europe/London',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    return `Fri 2 Oct 2026 ${timeStr} BST`;
  } catch (e) {
    return isoString;
  }
}
