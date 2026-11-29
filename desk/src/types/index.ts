/**
 * Collateral Mobility Desk - Domain Data Model
 * Illustrative - not market data
 */

export type PartyRole =
  | 'buy_side'
  | 'dealer'
  | 'custodian'
  | 'ledger_operator'
  | 'settlement_asset_provider';

export interface Party {
  id: string;
  name: string;
  shortName: string;
  role: PartyRole;
  description: string;
  lei: string;
  jurisdiction: string;
}

export type TransferMode = 'title_transfer' | 'security_interest';

export interface HoldingsSource {
  type: 'builtin' | 'imported';
  name?: string;
  fileName?: string;
  totalRecords?: number;
  mappedCount?: number;
  rejectedCount?: number;
  totalValue?: number;
}

export interface AgreementTerms {
  agreementType: string; // "ISDA 2002 Master Agreement"
  csaType: string; // "1995 English Law Credit Support Annex (Transfer)"
  threshold: number; // £0
  minimumTransferAmount: number; // £500,000
  rounding: number; // £10,000
  valuationFrequency: string; // "Daily VM"
  governingLaw: string; // "English Law"
  baseCurrency: string; // "GBP"
  transferMode: TransferMode;
}

export type AssetForm = 'tokenised' | 'traditional';
export type AssetCategory = 'cash' | 'mmf' | 'gilt';

export interface Asset {
  id: string;
  name: string;
  ticker: string;
  form: AssetForm;
  isin: string;
  category: AssetCategory;
  issuerType: 'Sovereign' | 'Institutional Fund' | 'Commercial Bank' | 'Central Bank';
  value: number; // market value in GBP
  haircut: number; // percentage (e.g. 2 means 2%)
  eligible: boolean; // Combined out-of-hours eligibility (CDM eligible && Ledger-ready)
  concentrationCap: number; // max % of call this asset can satisfy (e.g. 50 or 100)
  settlementWindow: string; // "24/7 Instant (T+0)" vs "Cut-off 13:00 (T+1)"
  wrongWayRisk: boolean; // flag
  maturityYears?: number;
  yieldOrCoupon?: string;
  custodian: string;

  // CDM AssetFacts fields
  cdmAssetType: 'SECURITY' | 'CASH';
  cdmSecurityType?: 'DEBT' | 'FUND' | 'EQUITY';
  cdmFundType?: 'MONEY_MARKET_FUND' | 'EXCHANGE_TRADED_FUND' | 'MUTUAL_FUND' | 'OTHER_FUND';
  cdmIssuerType?: string; // e.g. 'SOVEREIGN_CENTRAL_BANK'
  cdmIssuerCountry?: string; // 'GB'
  currency: string; // 'GBP'
  remainingMaturityYears?: number;

  // CDM Eligibility results & trace
  cdmEligible?: boolean;
  ledgerReady?: boolean;
  cdmTrace?: string[];
  cdmMatchedIndex?: number | null;
  cdmUnsupported?: string[];
  isIndexLinked?: boolean;
  exclusionReason?: string;
  sourceRef?: string;
  tokenAttributes?: Record<string, string>;
}

export interface PortfolioPosition {
  id: string;
  description: string;
  type: string;
  direction: 'Receive Fixed / Pay Floating (SONIA)';
  notional: number; // e.g. £2,000,000,000
  baseMtm: number; // mark-to-market before shock ≈ 0
  dv01: number; // £4,500,000 per 1bp
  tenor: string;
}

export type MarginCallStep =
  | 'EXPOSURE_CALCULATED'
  | 'CALL_ISSUED'
  | 'CALL_AGREED'
  | 'DISPUTED'
  | 'COLLATERAL_SELECTED'
  | 'INSTRUCTION_SIGNED'
  | 'SETTLED_ATOMIC'
  | 'RECONCILED'
  | 'SUBSTITUTION'
  | 'OPERATOR_PAUSED';

export interface CollateralAllocation {
  assetId: string;
  assetName: string;
  form: AssetForm;
  nominalAllocated: number;
  haircutPercent: number;
  postHaircutValue: number;
  shareOfCallPercent: number;
}

export interface MarginCall {
  id: string;
  createdAt: string;
  effectiveTime: string;
  totalCallAmount: number;
  undisputedAmount: number;
  disputedAmount: number;
  status: MarginCallStep;
  statusHistory: { step: MarginCallStep; timestamp: string; note: string }[];
  selectedAllocations: CollateralAllocation[];
  totalCollateralDelivered: number;
  totalPostHaircutDelivered: number;
  isFullyCollateralised: boolean;
}

export interface LedgerEvent {
  seq: number;
  ts: string;
  type: string; // CDM-aligned subset — FINOS CDM (commit 9e03694, Oct 2026), e.g. "MarginCallIssued", "TransferSettled"
  party: string;
  asset: string;
  amount: number | string;
  prevHash: string;
  hash: string;
  metadata?: Record<string, any>;
  cdmType?: string;
  cdmHash?: string;
  cdmObject?: any;
}

export interface SmartContractCheck {
  id: string;
  label: string;
  description: string;
  status: 'pass' | 'fail' | 'pending';
  valueReported: string;
  thresholdExpected: string;
}

export type SettlementAssetType =
  | 'tokenised_deposit'
  | 'regulated_stablecoin'
  | 'central_bank_money';

export interface SettlementAssetOption {
  id: SettlementAssetType;
  name: string;
  shortLabel: string;
  finality: string;
  creditRisk: string;
  weekendAvailability: string;
  institutionalAccess: string;
  operationalComplexity: string;
  recommended: boolean;
}

export interface CandidateAssetRanking {
  name: string;
  form: string;
  rank: number;
  inScope: boolean;
  creditQuality: number; // 1-5
  priceStability: number; // 1-5
  existingCsaEligibility: number; // 1-5
  legalCertainty: number; // 1-5
  tokenisedSupply: number; // 1-5
  totalScore: number;
  rationale: string;
  outOfScopeReason?: string;
}

export interface ReadinessChecklistItem {
  id: number;
  category: 'Legal' | 'Market Infra' | 'Regulation';
  title: string;
  description: string;
  isCoreRequirement: boolean; // if 1, 2, or 3 fails, system is NOT ready
  checked: boolean;
}

export type UserRole =
  | 'buy_side'
  | 'dealer'
  | 'custodian'
  | 'ledger_operator'
  | 'supervisor';

export type ViewAsParty = UserRole | 'northbank' | 'meridian';

export interface GuidedDemoStep {
  stepNumber: number;
  title: string;
  tab: 'why' | 'what' | 'how' | 'when';
  caption: string;
  speakerNotes: string;
  actionSummary: string;
}

export interface ScenarioExportData {
  exportedAt: string;
  appVersion: string;
  scenarioSettings: {
    shockBp: number;
    callAmount: number;
    settlementAsset: SettlementAssetType;
    transferMode: TransferMode;
    viewAs: ViewAsParty;
    currentRole?: UserRole;
    isDisputed: boolean;
    isSubstituted: boolean;
    operatorPaused: boolean;
  };
  portfolio: PortfolioPosition;
  assets: Asset[];
  finalAllocations: CollateralAllocation[];
  checks: SmartContractCheck[];
  ledger: LedgerEvent[];
}

