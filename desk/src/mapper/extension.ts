// Tokenisation extension. NOT part of CDM.
//
// CDM describes what an asset is, not how it is held or settled, so a
// tokenised MMF unit and a conventional one are the same CDM Security. The
// attributes below are what a collateral taker needs on top of that. They
// live in a separate document, joined to CDM objects by the CDM
// AssetIdentifier, so the CDM objects stay valid and unmodified.

import type { AssetIdentifier } from './cdm/types.js';

export const TOKENISATION_FIELDS = [
  'settlementNetwork', // the ledger or network the token lives on
  'tokenIssuer', // who issued the token (may differ from the asset issuer)
  'underlyingIssuer', // issuer of the underlying asset
  'custodyModel', // e.g. direct holding, custodian-held, omnibus
  'finalityPoint', // when transfer is legally final on that network
  'cashLegType', // e.g. tokenised deposit, stablecoin, central bank money
  'operatingHours', // e.g. 24x7, business days 07:00–19:00 UK
  'custodian', // the appointed custodian or tokenisation agent, by name
  'transferMode', // how the token is held and moved, e.g. TITLE_TRANSFER_ON_LEDGER, PLEDGE_ON_LEDGER
] as const;

export type TokenisationAttributes = Record<(typeof TOKENISATION_FIELDS)[number], string>;

export interface TokenisedCollateralExtension {
  extension: 'x-tokenised-collateral';
  version: '0.1';
  isCdm: false;
  assets: ({ assetIdentifier: AssetIdentifier } & Partial<TokenisationAttributes>)[];
}

/** Ledger-readiness: is the asset on a network the collateral taker has approved? */
export function onApprovedNetwork(ext: TokenisedCollateralExtension, id: AssetIdentifier, approved: string[]): boolean | undefined {
  const rec = ext.assets.find(a => a.assetIdentifier.identifierType === id.identifierType && a.assetIdentifier.identifier.value === id.identifier.value);
  if (!rec?.settlementNetwork) return undefined;
  return approved.map(s => s.toLowerCase()).includes(rec.settlementNetwork.toLowerCase());
}
