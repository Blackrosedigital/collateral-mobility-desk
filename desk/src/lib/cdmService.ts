/**
 * CDM Service: Integration of FINOS ISDA Common Domain Model (commit 9e03694, Oct 2026)
 * Source of truth for Agreement, Eligible Collateral Schedule, and Margin Call events.
 */

import initialScheduleJson from '../cdm/scenario/eligible-collateral-schedule.cdm.json';
import northbankCsaJson from '../cdm/scenario/northbank-meridian-2016-vm-csa.cdm.json';
import tokenisedExtensionJson from '../cdm/extension/tokenised-collateral-extension.json';

import {
  EligibleCollateralSpecification,
  EligibleCollateralCriteria,
} from '../cdm/cdm-subset';
import {
  evaluateEligibility,
  validateSpec,
  AssetFacts,
  EligibilityResult,
} from '../cdm/cdm-eligibility';
import {
  passesSettlementNetwork,
  TokenisationProfile,
  TokenisedCollateralExtension,
} from '../cdm/extension/tokenised-collateral-extension';
import { checkTokenAttributes } from '../cdm/extension/token-attribute-check';
import { getActiveTokenConditions, buildTokenProfile } from '../cdm/extension/tokenProfileHelper';
import { Asset, CollateralAllocation, AgreementTerms } from '../types';
import { INITIAL_ASSETS } from './constants';
import { canonicalJson, computeCdmHash } from './crypto';

// Strong types for imported data
export const INITIAL_CDM_SCHEDULE: EligibleCollateralSpecification =
  initialScheduleJson as unknown as EligibleCollateralSpecification;

export const CSA_CDM_DATA = northbankCsaJson;
export const TOKENISED_EXTENSION: TokenisedCollateralExtension =
  tokenisedExtensionJson as unknown as TokenisedCollateralExtension;

/**
 * Derives initial Agreement Terms from northbank-meridian-2016-vm-csa.cdm.json
 */
export function deriveAgreementFromCdm(): AgreementTerms {
  const elections =
    northbankCsaJson.agreementTerms.agreement.creditSupportAgreementElections
      .CreditSupportAgreementVariationMarginElections;
  const obligations = elections.creditSupportObligations;
  const legal = northbankCsaJson.legalAgreementIdentification;

  return {
    agreementType: '2002 ISDA Master Agreement',
    csaType: `${legal.vintage} ${legal.publisher} Credit Support Annex for Variation Margin (VM) — English law, title transfer`,
    threshold: 0,
    minimumTransferAmount:
      obligations.minimumTransferAmount.partyElection[0].fixedAmount.amount.value, // £500,000
    rounding: obligations.rounding.deliveryAmount, // £10,000
    valuationFrequency: 'Daily Variation Margin (Out-of-Hours Extended Window)',
    governingLaw: legal.governingLaw === 'GBEN' ? 'English Law' : legal.governingLaw,
    baseCurrency: elections.baseAndEligibleCurrency.baseCurrency, // GBP
    transferMode: 'title_transfer',
  };
}

/**
 * Convert Asset to AssetFacts for CDM evaluateEligibility
 */
export function assetToAssetFacts(asset: Asset): AssetFacts {
  return {
    id: asset.isin || asset.id,
    assetType: asset.cdmAssetType || (asset.category === 'cash' ? 'CASH' : 'SECURITY'),
    securityType: asset.cdmSecurityType,
    fundType: asset.cdmFundType,
    issuerType: asset.cdmIssuerType,
    issuerCountry: asset.cdmIssuerCountry || (asset.category === 'cash' || asset.category === 'gilt' ? 'GB' : undefined),
    currency: asset.currency || 'GBP',
    remainingMaturityYears: asset.remainingMaturityYears ?? asset.maturityYears,
  };
}

export function normalizeTokenString(s?: string): string {
  if (!s) return '';
  return s.trim().toUpperCase().replace(/[\s\-]+/g, '_');
}

/**
 * Enriches an Asset with CDM evaluateEligibility and tokenisation extension check
 */
export function evaluateAssetEligibility(
  asset: Asset,
  schedule: EligibleCollateralSpecification,
  tokenExtension?: {
    settlementNetwork?: string;
    custodian?: string;
    custodyModel?: { wallet?: string; transferMode?: string };
    transferMode?: string;
  } | null,
  exclusions?: { indexLinkedGilts?: boolean } | null,
  citations?: any[]
): Asset {
  const facts = assetToAssetFacts(asset);
  const conditions = getActiveTokenConditions(tokenExtension, null, citations);
  const profile = buildTokenProfile(asset);
  const check = checkTokenAttributes(schedule, conditions, facts, profile);

  // Haircut: check.cdm.haircut is decimal (e.g. 0.02 -> 2.0%)
  const haircutPct =
    check.cdm.haircut !== null
      ? Number((check.cdm.haircut * 100).toFixed(2))
      : asset.haircut;

  // Concentration cap: check.cdm.concentrationCap is decimal (e.g. 0.5 -> 50%)
  const concentrationCapPct =
    check.cdm.concentrationCap !== null
      ? Number((check.cdm.concentrationCap * 100).toFixed(2))
      : 100;

  // Index-linked gilts exclusion:
  const isIndexLinkedGilt =
    exclusions?.indexLinkedGilts === true &&
    Boolean(
      asset.isIndexLinked ||
      (asset as any).indexLinked ||
      asset.name.toLowerCase().includes('index-linked') ||
      asset.ticker.toLowerCase().includes('il')
    );

  let combinedEligible = check.usableOutOfHours;
  const trace = [...check.cdm.trace];

  if (isIndexLinkedGilt) {
    combinedEligible = false;
    trace.unshift('✗ Excluded under the approved schedule (index-linked gilt)');
  }

  return {
    ...asset,
    cdmEligible: isIndexLinkedGilt ? false : check.cdm.eligible,
    ledgerReady: check.ledgerReady,
    eligible: combinedEligible,
    haircut: haircutPct,
    concentrationCap: concentrationCapPct,
    cdmTrace: trace,
    cdmMatchedIndex: check.cdm.matchedIndex,
    cdmUnsupported: [],
    exclusionReason: isIndexLinkedGilt ? 'Excluded under the approved schedule' : undefined,
  };
}

/**
 * Deep-clone an EligibleCollateralSpecification
 */
export function cloneCdmSchedule(
  schedule: EligibleCollateralSpecification
): EligibleCollateralSpecification {
  return JSON.parse(JSON.stringify(schedule));
}

/**
 * Helper to get an asset's DEMO identifier (the isin field, e.g. DEMO-MMF-SLF-TOK)
 * so CDM positions link to the extension's tokenisationProfiles.
 */
function getAssetDemoIdentifier(assetIdOrIsin: string): string {
  if (assetIdOrIsin.startsWith('DEMO-')) return assetIdOrIsin;
  const found = INITIAL_ASSETS.find(a => a.id === assetIdOrIsin || a.isin === assetIdOrIsin);
  if (found && found.isin) return found.isin;
  const map: Record<string, string> = {
    'asset-mmf-tok': 'DEMO-MMF-SLF-TOK',
    'asset-mmf-trad': 'DEMO-MMF-SLF-TRAD',
    'asset-gilt-sub1-tok': 'DEMO-GILT-2027-TOK',
    'asset-gilt-sub1-trad': 'DEMO-GILT-2027-TRAD',
    'asset-gilt-1to5-tok': 'DEMO-GILT-2029-TOK',
    'asset-gilt-1to5-trad': 'DEMO-GILT-2029-TRAD',
    'asset-gilt-5to10-tok': 'DEMO-GILT-2033-TOK',
    'asset-gilt-5to10-trad': 'DEMO-GILT-2033-TRAD',
    'asset-gilt-10to30-tok': 'DEMO-GILT-2054-TOK',
    'asset-gilt-10to30-trad': 'DEMO-GILT-2054-TRAD',
    'asset-gilt-10plus-tok': 'DEMO-GILT-2054-TOK',
  };
  return map[assetIdOrIsin] || assetIdOrIsin;
}

/**
 * Builds a CDM CollateralPosition object from an allocation
 */
function buildCollateralPosition(
  alloc: CollateralAllocation,
  status: 'IN_TRANSIT_AMOUNT' | 'SETTLED_AMOUNT'
) {
  const isMmf = alloc.assetId.includes('mmf') || alloc.assetName.includes('Liquidity Fund');
  return {
    asset: {
      Instrument: {
        Security: {
          identifier: [
            {
              identifier: getAssetDemoIdentifier(alloc.assetId),
              identifierType: 'OTHER',
            },
          ],
          assetType: 'SECURITY',
          securityType: isMmf ? 'FUND' : 'DEBT',
          ...(isMmf ? { fundType: 'MONEY_MARKET_FUND' } : {}),
        },
      },
    },
    priceQuantity: [
      {
        quantity: {
          value: alloc.nominalAllocated,
          unit: {
            currency: 'GBP',
          },
        },
      },
    ],
    treatment: {
      isIncluded: true,
      valuationTreatment: {
        haircutPercentage: Number((alloc.haircutPercent / 100).toFixed(4)),
      },
    },
    collateralPositionStatus: status,
  };
}

/**
 * Builds CDM MarginCallExposure object for Step 1
 * Extends MarginCallBase: includes instructionType, callAgreementType, regMarginType.
 * aggregateValue, valuationDateTime, tradePortfolio placed inside overallExposure.
 */
export function buildCdmMarginCallExposure(
  callAmount: number,
  valuationDateTime: string
) {
  return {
    instructionType: {
      callType: 'MARGIN_CALL',
    },
    callAgreementType: {
      agreementType: 'CREDIT_SUPPORT_AGREEMENT',
      creditSupportAgreementType: {
        value: 'CREDIT_SUPPORT_ANNEX',
      },
      creditSupportAgreementMarginType: 'VARIATION_MARGIN',
    },
    regMarginType: 'VM',
    overallExposure: {
      aggregateValue: {
        value: callAmount,
        unit: {
          currency: {
            value: 'GBP',
          },
        },
      },
      valuationDateTime,
      tradePortfolio: {
        positions: [],
      },
    },
  };
}

/**
 * Builds CDM MarginCallIssuance object for Step 2
 */
export function buildCdmMarginCallIssuance(
  callAmount: number,
  agreement: AgreementTerms
) {
  return {
    instructionType: {
      callType: 'MARGIN_CALL',
    },
    party: [
      {
        name: {
          value: 'Northbank Pension Scheme',
        },
        partyId: [
          {
            identifier: {
              value: 'DEMO-LEI-NORTHBANK',
            },
            identifierType: 'LEI',
          },
        ],
      },
      {
        name: {
          value: 'Meridian Bank Plc',
        },
        partyId: [
          {
            identifier: {
              value: 'DEMO-LEI-MERIDIAN',
            },
            identifierType: 'LEI',
          },
        ],
      },
    ],
    callIdentifier: {
      assignedIdentifier: [
        {
          identifier: 'MC-20261002-001',
        },
      ],
    },
    callAgreementType: {
      agreementType: 'CREDIT_SUPPORT_AGREEMENT',
      creditSupportAgreementType: {
        value: 'CREDIT_SUPPORT_ANNEX',
      },
      creditSupportAgreementMarginType: 'VARIATION_MARGIN',
    },
    agreementMinimumTransferAmount: {
      unit: {
        currency: {
          value: agreement.baseCurrency,
        },
      },
      value: agreement.minimumTransferAmount,
    },
    agreementThreshold: {
      unit: {
        currency: {
          value: agreement.baseCurrency,
        },
      },
      value: agreement.threshold,
    },
    agreementRounding: {
      unit: {
        currency: {
          value: agreement.baseCurrency,
        },
      },
      value: agreement.rounding,
    },
    regMarginType: 'VM',
    callAmountInBaseCurrency: {
      unit: {
        currency: {
          value: agreement.baseCurrency,
        },
      },
      value: callAmount,
    },
  };
}

/**
 * Builds CDM MarginCallResponse object for Step 3 (Full Agreement or Partial Agreement after Dispute)
 * Collateral position status is always IN_TRANSIT_AMOUNT at CALL_AGREED
 */
export function buildCdmMarginCallResponse(
  responseType: 'AGREEIN_FULL' | 'PARTIALLY_AGREE',
  agreedAmount: number,
  allocations: CollateralAllocation[],
  agreement: AgreementTerms
) {
  return {
    instructionType: {
      callType: 'MARGIN_CALL',
    },
    party: [
      {
        name: {
          value: 'Northbank Pension Scheme',
        },
        partyId: [
          {
            identifier: {
              value: 'DEMO-LEI-NORTHBANK',
            },
            identifierType: 'LEI',
          },
        ],
      },
      {
        name: {
          value: 'Meridian Bank Plc',
        },
        partyId: [
          {
            identifier: {
              value: 'DEMO-LEI-MERIDIAN',
            },
            identifierType: 'LEI',
          },
        ],
      },
    ],
    callIdentifier: {
      assignedIdentifier: [
        {
          identifier: 'MC-20261002-001',
        },
      ],
    },
    callAgreementType: {
      agreementType: 'CREDIT_SUPPORT_AGREEMENT',
      creditSupportAgreementType: {
        value: 'CREDIT_SUPPORT_ANNEX',
      },
      creditSupportAgreementMarginType: 'VARIATION_MARGIN',
    },
    agreementMinimumTransferAmount: {
      unit: {
        currency: {
          value: agreement.baseCurrency,
        },
      },
      value: agreement.minimumTransferAmount,
    },
    agreementThreshold: {
      unit: {
        currency: {
          value: agreement.baseCurrency,
        },
      },
      value: agreement.threshold,
    },
    agreementRounding: {
      unit: {
        currency: {
          value: agreement.baseCurrency,
        },
      },
      value: agreement.rounding,
    },
    regMarginType: 'VM',
    marginResponseType: responseType,
    agreedAmountBaseCurrency: {
      unit: {
        currency: {
          value: agreement.baseCurrency,
        },
      },
      value: agreedAmount,
    },
    marginCallResponseAction: [
      {
        marginCallAction: 'DELIVERY',
        collateralPositionComponent: allocations.map(a =>
          buildCollateralPosition(a, 'IN_TRANSIT_AMOUNT')
        ),
      },
    ],
  };
}

/**
 * Builds CDM MarginCallResponseAction object for Steps 4 and 5
 */
export function buildCdmMarginCallResponseAction(
  action: 'DELIVERY' | 'RETURN',
  allocations: CollateralAllocation[],
  status: 'IN_TRANSIT_AMOUNT' | 'SETTLED_AMOUNT' = 'IN_TRANSIT_AMOUNT'
) {
  return {
    marginCallAction: action,
    collateralPositionComponent: allocations.map(a => buildCollateralPosition(a, status)),
  };
}

/**
 * Builds CDM CollateralPortfolio object for Step 6 (Settled)
 */
export function buildCdmCollateralPortfolio(
  allocations: CollateralAllocation[],
  totalPostHaircut: number
) {
  return {
    portfolioIdentifier: {
      assignedIdentifier: [
        {
          identifier: 'PF-NB-MER-VM-001',
        },
      ],
    },
    collateralPosition: allocations.map(a => buildCollateralPosition(a, 'SETTLED_AMOUNT')),
    collateralBalance: [
      {
        collateralBalanceStatus: 'SETTLED_AMOUNT',
        haircutIndicator: 'POST_HAIRCUT',
        amountBaseCurrency: {
          unit: {
            currency: {
              value: 'GBP',
            },
          },
          value: totalPostHaircut,
        },
        payerReceiver: {
          payerPartyReference: {
            name: {
              value: 'Northbank Pension Scheme',
            },
            partyId: [
              {
                identifier: {
                  value: 'DEMO-LEI-NORTHBANK',
                },
                identifierType: 'LEI',
              },
            ],
          },
          receiverPartyReference: {
            name: {
              value: 'Meridian Bank Plc',
            },
            partyId: [
              {
                identifier: {
                  value: 'DEMO-LEI-MERIDIAN',
                },
                identifierType: 'LEI',
              },
            ],
          },
        },
      },
    ],
  };
}

/**
 * Builds CDM atomic Substitution actions: array of RETURN (MMF units) and DELIVERY (gilts)
 * Ledger cdmType = "MarginCallResponseAction[] (atomic RETURN + DELIVERY)"
 */
export function buildCdmSubstitutionEvent(
  returnAllocations: CollateralAllocation[],
  deliveryAllocations: CollateralAllocation[]
) {
  return [
    {
      marginCallAction: 'RETURN',
      collateralPositionComponent: returnAllocations.map(a =>
        buildCollateralPosition(a, 'SETTLED_AMOUNT')
      ),
    },
    {
      marginCallAction: 'DELIVERY',
      collateralPositionComponent: deliveryAllocations.map(a =>
        buildCollateralPosition(a, 'SETTLED_AMOUNT')
      ),
    },
  ];
}
