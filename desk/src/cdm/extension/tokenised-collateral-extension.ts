/**
 * Proposed Tokenised Collateral Extension (Not part of ISDA CDM).
 * Sitting alongside CDM objects, linked by asset identifier.
 */

export interface CustodyModel {
  wallet: string;
  transferMode: string;
}

export interface TokenisationProfile {
  assetIdentifier: string;
  settlementNetwork: string;
  tokenStandard: string;
  tokenIssuer: string;
  underlyingIssuer: string;
  custodyModel: CustodyModel;
  settlementFinalityPoint: string;
  cashLegType: string;
  operatingHours: string;
}

export interface GapMapItem {
  attribute: string;
  why: string;
  hurdle: string;
}

export interface ProposedCriterion {
  name: string;
  description: string;
  example: {
    SettlementNetwork: {
      approvedNetworks: string[];
    };
  };
}

export interface TokenisedCollateralExtension {
  _note?: string;
  proposedCriterion: ProposedCriterion;
  tokenisationProfiles: TokenisationProfile[];
  gapMap: GapMapItem[];
}

/**
 * Checks if an asset's tokenisation profile satisfies the proposed SettlementNetwork criterion.
 */
export function passesSettlementNetwork(
  profile?: TokenisationProfile | null,
  criterion?: { SettlementNetwork?: { approvedNetworks: string[] } } | any
): boolean {
  if (!profile || !criterion) return false;
  const approved = criterion?.SettlementNetwork?.approvedNetworks;
  if (!Array.isArray(approved)) return false;
  return approved.includes(profile.settlementNetwork);
}
