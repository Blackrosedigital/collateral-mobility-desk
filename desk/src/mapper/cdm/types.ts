// CDM-aligned subset: the serialised JSON shape of the CDM types this mapper
// produces. Names, nesting and cardinality follow the FINOS CDM Rune source
// (see CDM_SOURCE in generated.ts). Only the attributes the mapper uses are
// declared; everything here is valid CDM, but not everything in CDM is here.

import type { CdmEnum } from './generated.js';

/** Fields carrying [metadata scheme] serialise as { value }. */
export interface FieldWithScheme<T = string> { value: T; meta?: { scheme?: string } }

export interface Period { periodMultiplier: number; period: CdmEnum<'PeriodEnum'> }
export interface PeriodBound { period: Period; inclusive: boolean }
export interface PeriodRange { lowerBound?: PeriodBound; upperBound?: PeriodBound }
export interface NumberBound { number: number; inclusive: boolean }
export interface NumberRange { lowerBound?: NumberBound; upperBound?: NumberBound }

export interface UnitType {
  currency?: FieldWithScheme;
  financialUnit?: CdmEnum<'FinancialUnitEnum'>;
}
export interface Money { value: number; unit: UnitType }
export interface MoneyBound { money: Money; inclusive: boolean }
export interface MoneyRange { lowerBound?: MoneyBound; upperBound?: MoneyBound }

// ---- product-collateral-type.rosetta ---------------------------------------

export interface AssetTypeCriterion {
  assetType: CdmEnum<'AssetTypeEnum'>;
  securityType?: CdmEnum<'SecurityTypeEnum'>;
  fundType?: CdmEnum<'FundProductTypeEnum'>;
  otherAssetType?: string[];
}
export interface CollateralIssuerType { issuerType: CdmEnum<'CollateralEntityTypeEnum'> }
export interface AssetMaturity { maturityType: CdmEnum<'MaturityTypeEnum'>; maturityRange: PeriodRange }

/** CDM `choice CollateralCriteria`: exactly one key is set. */
export type CollateralCriteria =
  | { AllCriteria: { allCriteria: CollateralCriteria[] } }
  | { AnyCriteria: { anyCriteria: CollateralCriteria[] } }
  | { NegativeCriteria: { negativeCriteria: CollateralCriteria } }
  | { AssetType: AssetTypeCriterion }
  | { CollateralIssuerType: CollateralIssuerType }
  | { IssuerCountryOfOrigin: { issuerCountryOfOrigin: CdmEnum<'ISOCountryCodeEnum'> } }
  | { AssetCountryOfOrigin: { assetCountryOfOrigin: CdmEnum<'ISOCountryCodeEnum'> } }
  | { CurrencyCodeEnum: CdmEnum<'CurrencyCodeEnum'> }
  | { AssetMaturity: AssetMaturity };

export interface CollateralValuationTreatment {
  haircutPercentage?: number;
  marginPercentage?: number;
  fxHaircutPercentage?: number;
  additionalHaircutPercentage?: number;
}
export interface ConcentrationLimitCriteria {
  concentrationLimitType?: CdmEnum<'ConcentrationLimitTypeEnum'>;
  collateralCriteria?: CollateralCriteria;
}
export interface ConcentrationLimit {
  concentrationLimitCriteria?: ConcentrationLimitCriteria;
  valueLimit?: MoneyRange;
  percentageLimit?: NumberRange;
}
export interface CollateralTreatment {
  valuationTreatment?: CollateralValuationTreatment;
  concentrationLimit?: ConcentrationLimit[];
  isIncluded: boolean;
}
export interface EligibleCollateralCriteria {
  collateralCriteria: CollateralCriteria;
  appliesTo?: CdmEnum<'CounterpartyRoleEnum'>[];
  restrictTo?: CdmEnum<'CollateralMarginTypeEnum'>;
  treatment: CollateralTreatment;
}
export interface Identifier {
  issuer?: FieldWithScheme;
  assignedIdentifier: { identifier: FieldWithScheme }[];
}
export interface EligibleCollateralSpecification {
  identifier?: Identifier[];
  criteria: EligibleCollateralCriteria[];
}

// ---- base-staticdata-asset / event-common ----------------------------------

export interface AssetIdentifier { identifier: FieldWithScheme; identifierType: CdmEnum<'AssetIdTypeEnum'> }
export interface AssetBase { identifier: AssetIdentifier[]; assetType: CdmEnum<'AssetTypeEnum'> }
export interface Cash extends AssetBase { assetType: 'CASH' }
export interface Security extends AssetBase {
  assetType: 'SECURITY';
  securityType: CdmEnum<'SecurityTypeEnum'>;
  fundType?: CdmEnum<'FundProductTypeEnum'>;
}
/** CDM `choice Asset` (and nested `choice Instrument`). */
export type Asset = { Cash: Cash } | { Instrument: { Security: Security } };

export interface NonNegativeQuantitySchedule { value: number; unit: UnitType }
export interface PriceQuantity { quantity?: NonNegativeQuantitySchedule }
export interface CollateralPosition {
  priceQuantity: PriceQuantity[];
  asset?: Asset;
  treatment?: CollateralTreatment;
  collateralPositionStatus?: CdmEnum<'CollateralStatusEnum'>;
}
export interface CollateralPortfolio {
  portfolioIdentifier?: Identifier;
  collateralPosition?: CollateralPosition[];
}
