import type { EligibleCollateralSpecification } from '../cdm/cdm-subset';

export interface Citation {
  clauseRef: string;
  quote: string;
  start: number;
  end: number;
}

export type ConfidenceLevel = 'high' | 'low';
export type ProposalStatus = 'proposed' | 'approved' | 'edited' | 'rejected';

export interface FieldProposal {
  id: string;
  path: string;
  label: string;
  category: 'Asset Class' | 'Maturity Band' | 'Concentration Limit' | 'Exclusion' | 'Token Condition';
  proposedValue: any;
  currentValue: any;
  valuationPercentage: number | null;
  cdmHaircut: number | null;
  citation: Citation;
  confidence: ConfidenceLevel;
  status: ProposalStatus;
  flags: string[];
  rejectionReason?: string;
  /** Maturity bands only: bounds read from the cited clause wording (null = unreadable). */
  maturityRange?: import('../extraction/clause-parser').MaturityRange | null;
}

export interface ExtensionData {
  settlementNetwork: string;
  custodian: string;
  custodyModel: {
    wallet: string;
    transferMode: string;
  };
  tokenConditions: {
    network: string;
    custodian: string;
    transfer: string;
  };
}

export interface ExtractionRun {
  runId: string;
  mode: 'live' | 'recorded';
  model: string;
  clauseId: string;
  clauseText: string;
  capturedAt: string;
  proposals: FieldProposal[];
  extension: ExtensionData;
  rawResponse?: string;
  spec: EligibleCollateralSpecification;
  /** Where the proposals came from: gemini_api, deterministic_parser, deterministic_after_api_error, recorded, local_offline */
  source?: string;
  apiError?: string;
}

export type IssueSeverity = 'BLOCK' | 'WARN';

export interface ValidationIssue {
  code: string;
  severity: IssueSeverity;
  path: string;
  message: string;
}

export interface ReviewDecision {
  path: string;
  action: 'APPROVE' | 'EDIT' | 'REJECT';
  reviewer: string;
  previous: any;
  next: any;
  at: string;
  notes?: string;
}

export interface TestPostingAsset {
  id: string;
  name: string;
  assetType: 'SECURITY' | 'CASH';
  securityType?: 'DEBT' | 'FUND' | 'EQUITY';
  fundType?: 'MONEY_MARKET_FUND' | 'EXCHANGE_TRADED_FUND' | 'MUTUAL_FUND' | 'OTHER_FUND';
  issuerType?: string;
  issuerCountry?: string;
  currency: string;
  remainingMaturityYears?: number;
  isIndexLinked?: boolean;
  ledger?: string;
  custodian?: string;
  transferMode?: string;
  marketValue: number;
}

export interface AssetPostingDecision {
  assetId: string;
  assetName: string;
  marketValue: number;
  eligible: boolean;
  rejectionReason?: string;
  clauseCitation: string;
  matchedBandOrClause: string;
  haircutPercentage: number;
  valuationPercentage: number;
  postHaircutValue: number;
  acceptedValue: number;
  excessRejectedValue: number;
  trace: string[];
}

export interface PostingResult {
  postingId: string;
  name: string;
  description: string;
  assets: AssetPostingDecision[];
  basketPreHaircutTotal: number;
  basketPostHaircutTotal: number;
  basketAcceptedTotal: number;
  status: 'ALL_ACCEPTED' | 'PARTIAL_ACCEPTED' | 'REJECTED';
  explanation: string;
}

export interface AuditEvent {
  seq: number;
  at: string;
  type: string;
  payload: Record<string, any>;
  prevHash: string;
  hash: string;
}

export type ScenarioVariantId = 'clause' | 'e2-missing' | 'e3-injection' | 'e4-overlap';
