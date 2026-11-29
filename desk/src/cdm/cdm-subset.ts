/**
 * ISDA CDM subset for the Collateral Mobility Desk prototype.
 *
 * Source: FINOS Common Domain Model, master branch, commit 9e036949 (1 Oct 2026).
 *   Model files: rosetta-source/src/main/rosetta/product-collateral-type.rosetta,
 *   event-common-type.rosetta, event-common-enum.rosetta,
 *   base-staticdata-asset-common-type.rosetta / -enum.rosetta,
 *   legaldocumentation-common-type.rosetta.
 * Licence: Community Specification License 1.0 — attribution: FINOS CDM contributors.
 *
 * Type names and field names match the model. Enum values are written in the
 * UPPER_SNAKE_CASE form used in FINOS JSON samples (e.g. SovereignCentralBank ->
 * "SOVEREIGN_CENTRAL_BANK"). Only the fields the prototype uses are included, and
 * some metadata wrappers are simplified. This is a CDM-aligned subset, not the full
 * generated CDM TypeScript distribution.
 */

// ---------- Basic types ----------
export interface Money {
  unit: { currency: { value: string } };
  value: number;
}
export interface NumberBound { number: number; inclusive: boolean }
export interface NumberRange { lowerBound?: NumberBound; upperBound?: NumberBound }
export interface MoneyBound { money: Money; inclusive: boolean }
export interface MoneyRange { lowerBound?: MoneyBound; upperBound?: MoneyBound }
export interface Period { period: 'D' | 'W' | 'M' | 'Y'; periodMultiplier: number }
export interface PeriodBound { period: Period; inclusive: boolean }
/** CDM JSON wraps metadata-bearing strings as { value }: e.g. "identifier": { "value": "ECS-001" } */
export interface AssignedIdentifier { identifier: { value: string }; version?: number }
export interface Identifier { issuer?: { value: string }; assignedIdentifier: AssignedIdentifier[] }
export interface Party {
  name?: { value: string };
  partyId?: { identifier: { value: string }; identifierType?: string }[];
}

// ---------- Enums (JSON form) ----------
export type AssetTypeEnum = 'SECURITY' | 'CASH' | 'COMMODITY' | 'LISTED_DERIVATIVE' | 'LOAN' | 'LETTER_OF_CREDIT' | 'OTHER';
export type SecurityTypeEnum = 'DEBT' | 'EQUITY' | 'FUND' | 'WARRANT' | 'CERTIFICATE';
export type FundProductTypeEnum = 'MONEY_MARKET_FUND' | 'EXCHANGE_TRADED_FUND' | 'MUTUAL_FUND' | 'OTHER_FUND';
export type CollateralMarginTypeEnum = 'VARIATION_MARGIN' | 'INITIAL_MARGIN';
export type CounterpartyRoleEnum = 'PARTY_1' | 'PARTY_2';
export type MarginCallResponseTypeEnum = 'AGREEIN_FULL' | 'PARTIALLY_AGREE' | 'DISPUTE';
export type CollateralStatusEnum = 'FULL_AMOUNT' | 'SETTLED_AMOUNT' | 'IN_TRANSIT_AMOUNT';
export type MarginCallActionEnum = 'DELIVERY' | 'RETURN';
export type RegMarginTypeEnum = 'VM' | 'REG_IM' | 'NON_REG_IM';
export type CallTypeEnum = 'MARGIN_CALL' | 'NOTIFICATION' | 'EXPECTED_CALL';
export type HaircutIndicatorEnum = 'PRE_HAIRCUT' | 'POST_HAIRCUT';

// ---------- Eligible collateral (product-collateral-type.rosetta) ----------
export interface AssetType {
  assetType: AssetTypeEnum;
  securityType?: SecurityTypeEnum; // condition SecuritySubType: only if assetType = SECURITY
  debtType?: unknown;
  equityType?: unknown;
  fundType?: FundProductTypeEnum; // condition FundSubType: only if securityType = FUND
  otherAssetType?: string[];
}
export interface AssetMaturity {
  maturityType: 'REMAINING_MATURITY' | 'ORIGINAL_MATURITY';
  maturityRange: { lowerBound?: PeriodBound; upperBound?: PeriodBound };
}
/** choice CollateralCriteria — exactly one key is set. Only the choices the prototype uses are typed. */
export type CollateralCriteria =
  | { AllCriteria: { allCriteria: CollateralCriteria[] } }
  | { AnyCriteria: { anyCriteria: CollateralCriteria[] } }
  | { NegativeCriteria: { negativeCriteria: CollateralCriteria } }
  | { AssetType: AssetType }
  | { CollateralIssuerType: { issuerType: string } }
  | { IssuerCountryOfOrigin: { issuerCountryOfOrigin: string } }
  | { AssetCountryOfOrigin: { assetCountryOfOrigin: string } }
  | { CurrencyCodeEnum: string }
  | { AssetMaturity: AssetMaturity }
  | { AssetIdentifier: unknown }
  | { [otherChoice: string]: unknown };

export interface CollateralValuationTreatment {
  haircutPercentage?: number; // decimal, 0 <= h < 1
  marginPercentage?: number;
  fxHaircutPercentage?: number;
  additionalHaircutPercentage?: number;
}
export interface ConcentrationLimit {
  concentrationLimitCriteria?: unknown;
  valueLimit?: MoneyRange;
  percentageLimit?: NumberRange; // decimal, e.g. upperBound 0.5 = 50%
}
export interface CollateralTreatment {
  valuationTreatment?: CollateralValuationTreatment;
  concentrationLimit?: ConcentrationLimit[];
  isIncluded: boolean;
}
export interface EligibleCollateralCriteria {
  collateralCriteria: CollateralCriteria;
  appliesTo?: CounterpartyRoleEnum[];
  restrictTo?: CollateralMarginTypeEnum;
  treatment: CollateralTreatment;
}
export interface EligibleCollateralSpecification {
  identifier?: Identifier[];
  criteria: EligibleCollateralCriteria[];
}

// ---------- Assets (base-staticdata-asset-common-type.rosetta) ----------
export interface AssetIdentifier { identifier: { value: string }; identifierType: 'ISIN' | 'CUSIP' | 'OTHER' | string }
export interface Security {
  identifier: AssetIdentifier[];
  assetType: 'SECURITY';
  securityType: SecurityTypeEnum;
  fundType?: FundProductTypeEnum;
}
export type Asset =
  | { Instrument: { Security: Security } }
  | { Cash: { identifier: AssetIdentifier[]; assetType: 'CASH' } };

// ---------- Margin call events (event-common-type.rosetta) ----------
export interface AgreementName {
  agreementType: 'CREDIT_SUPPORT_AGREEMENT' | string;
  creditSupportAgreementType?: { value: 'CREDIT_SUPPORT_ANNEX' | 'CREDIT_SUPPORT_DEED' | 'COLLATERAL_TRANSFER_AGREEMENT' };
  creditSupportAgreementMarginType?: CollateralMarginTypeEnum;
}
export interface CollateralPosition {
  asset: Asset;
  priceQuantity: { quantity: { value: number; unit: { currency: string } } }[]; // simplified PriceQuantity
  treatment?: CollateralTreatment;
  collateralPositionStatus?: CollateralStatusEnum; // SETTLED_AMOUNT or IN_TRANSIT_AMOUNT only
}
export interface CollateralBalance {
  collateralBalanceStatus?: CollateralStatusEnum;
  haircutIndicator?: HaircutIndicatorEnum;
  amountBaseCurrency: Money;
  payerReceiver: { payerPartyReference: Party; receiverPartyReference: Party };
}
export interface CollateralPortfolio {
  portfolioIdentifier?: Identifier;
  collateralPosition?: CollateralPosition[];
  collateralBalance?: CollateralBalance[];
}
export interface MarginCallBase {
  instructionType: { callType: CallTypeEnum; visibilityIndicator?: boolean };
  party?: Party[];
  callIdentifier?: Identifier;
  callAgreementType: AgreementName;
  agreementMinimumTransferAmount?: Money;
  agreementThreshold?: Money;
  agreementRounding?: Money;
  regMarginType: RegMarginTypeEnum;
  collateralPortfolio?: CollateralPortfolio;
}
export interface MarginCallIssuance extends MarginCallBase {
  callAmountInBaseCurrency: Money;
}
export interface MarginCallResponseAction {
  collateralPositionComponent: CollateralPosition[];
  marginCallAction: MarginCallActionEnum;
}
export interface MarginCallResponse extends MarginCallBase {
  marginCallResponseAction: MarginCallResponseAction[];
  marginResponseType: MarginCallResponseTypeEnum;
  agreedAmountBaseCurrency: Money;
}

/** Wrapper used by the prototype's sample files. */
export interface CdmEnvelope<T> { _note?: string; cdmType: string; value: T }
