import { Asset } from '../../types';
import { TOKENISED_EXTENSION } from '../../lib/cdmService';
import { TokenConditions, TokenProfile } from './token-attribute-check';

/**
 * Builds the active TokenConditions from whatever conditions are in force:
 * - Applied approved schedule: settlementNetwork, custodian, custodyModel.transferMode, citations, source "Approved schedule {agreementId}"
 * - Built-in extension: settlementNetwork from built-in proposed criterion, custodian '', transferMode '', no citations, source "Built-in schedule"
 */
export function getActiveTokenConditions(
  appliedTokenExtension: any | null,
  importedPackage: any | null,
  citations: any[] = []
): TokenConditions {
  if (appliedTokenExtension) {
    const citMap: TokenConditions['citations'] = {};
    const netCit = citations.find((c: any) => c.path === 'extension.settlementNetwork');
    if (netCit) citMap.settlementNetwork = { clauseRef: netCit.clauseRef, quote: netCit.quote };
    const custCit = citations.find((c: any) => c.path === 'extension.custodian');
    if (custCit) citMap.custodian = { clauseRef: custCit.clauseRef, quote: custCit.quote };
    const modeCit = citations.find((c: any) => c.path === 'extension.custodyModel.transferMode');
    if (modeCit) citMap.transferMode = { clauseRef: modeCit.clauseRef, quote: modeCit.quote };

    const agreementId = importedPackage?.agreementId || 'DEMO-CSA-0001';

    return {
      settlementNetwork: appliedTokenExtension.settlementNetwork || '',
      custodian: appliedTokenExtension.custodian || '',
      transferMode:
        appliedTokenExtension.custodyModel?.transferMode ||
        appliedTokenExtension.transferMode ||
        '',
      citations: Object.keys(citMap).length > 0 ? citMap : undefined,
      source: `Approved schedule ${agreementId}`,
    };
  }

  // Built-in extension conditions:
  // Settlement network the existing Ledger-ready check uses; custodian & transferMode ''; no citations; source "Built-in schedule"
  const approvedNetwork =
    TOKENISED_EXTENSION?.proposedCriterion?.example?.SettlementNetwork?.approvedNetworks?.[0] ||
    'DEMO-DLT-FMI-SANDBOX';

  return {
    settlementNetwork: approvedNetwork,
    custodian: '',
    transferMode: '',
    citations: undefined,
    source: 'Built-in schedule',
  };
}

/**
 * Build a TokenProfile for each registry asset from its existing token fields.
 * A traditional asset has an empty profile ({}).
 */
export function buildTokenProfile(asset: Asset): TokenProfile {
  if (asset.form !== 'tokenised') {
    return {};
  }

  const p = TOKENISED_EXTENSION?.tokenisationProfiles?.find(
    prof =>
      prof.assetIdentifier === asset.isin ||
      prof.assetIdentifier === asset.id ||
      prof.assetIdentifier === asset.ticker
  );
  const attrs = asset.tokenAttributes || {};

  const settlementNetwork = attrs.settlementNetwork || p?.settlementNetwork || '';
  if (!settlementNetwork) {
    return {};
  }

  // Strip parentheses notes like "(Segregated DLT Wallet)" if present in legacy custodian display string
  const custodian =
    attrs.custodian ||
    (asset.custodian ? asset.custodian.replace(/\s*\(.*?\)/, '').trim() : '') ||
    p?.tokenIssuer ||
    '';

  const transferMode =
    attrs.transferMode ||
    (typeof attrs.custodyModel === 'string' && /TITLE_TRANSFER|PLEDGE/.test(attrs.custodyModel)
      ? attrs.custodyModel
      : undefined) ||
    p?.custodyModel?.transferMode ||
    'TITLE_TRANSFER_ON_LEDGER';

  const custodyModel =
    attrs.custodyModel ||
    (p?.custodyModel?.wallet ? `${p.custodyModel.wallet} wallet` : undefined) ||
    'Segregated wallet';

  const finalityPoint =
    attrs.finalityPoint ||
    attrs.settlementFinalityPoint ||
    (p?.settlementFinalityPoint ? p.settlementFinalityPoint.replace(/_/g, ' ') : '') ||
    'On-ledger transfer';

  const cashLegType =
    attrs.cashLegType ||
    (p?.cashLegType ? p.cashLegType.replace(/_/g, ' ') : '') ||
    'Tokenised deposit';

  const operatingHours = attrs.operatingHours || p?.operatingHours || '24x7';

  const tokenIssuer =
    attrs.tokenIssuer ||
    p?.tokenIssuer ||
    custodian ||
    'Harbour Custody';

  const underlyingIssuer =
    attrs.underlyingIssuer ||
    p?.underlyingIssuer ||
    asset.name;

  return {
    settlementNetwork,
    custodian,
    transferMode,
    custodyModel,
    finalityPoint,
    cashLegType,
    operatingHours,
    tokenIssuer,
    underlyingIssuer,
  };
}
