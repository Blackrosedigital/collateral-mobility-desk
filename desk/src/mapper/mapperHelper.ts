import { Asset, AssetCategory, AssetForm } from '../types';
import {
  mapRecords,
  mapScheduleCsv,
  validateCollateralPortfolio,
  validateEligibleCollateralSpecification,
  checkEligibility,
  divergences,
  parseCsv,
  type FieldMap,
  type RecordsMapping,
  type AssetFacts,
  type AssetEligibility,
} from './index';
import { evaluateEligibility, validateSpec } from '../cdm/cdm-eligibility';
import { assetToAssetFacts } from '../lib/cdmService';
import type { EligibleCollateralSpecification } from '../cdm/cdm-subset';
import { sha256Hex } from '../cdm/import/verify-approved-schedule';

// Field maps
import harbourFieldMap from './field-maps/harbour-custody-holdings.json';
import demoFieldMap from './field-maps/demo-csa-0001-holdings.fieldmap.json';
import deskFieldMap from './field-maps/collateral-desk-asset-registry.json';

// Raw samples
import demoHoldingsCsv from './samples/demo-csa-0001-holdings.csv?raw';
import harbourHoldingsCsv from './samples/harbour-custody-holdings.csv?raw';
import demoScheduleCsv from './samples/demo-csa-0001-schedule.csv?raw';
import northbankScheduleCsv from './samples/northbank-meridian-eligibility-schedule.csv?raw';

export const KNOWN_FIELD_MAPS: Record<string, FieldMap> = {
  'harbour-custody-holdings': harbourFieldMap as FieldMap,
  'demo-csa-0001-holdings': demoFieldMap as FieldMap,
  'collateral-desk-asset-registry': deskFieldMap as FieldMap,
};

export const SAMPLES = {
  holdings: {
    'demo-csa-0001-holdings.csv': {
      label: 'DEMO-CSA-0001 Holdings (CSV)',
      fieldMapKey: 'demo-csa-0001-holdings',
      raw: demoHoldingsCsv,
      description: '3 holdings (£124.8m) matching DEMO-CSA-0001 scenario: Cash, Tokenised MMF, Gilt 2033',
    },
    'harbour-custody-holdings.csv': {
      label: 'Harbour Custody Holdings (CSV)',
      fieldMapKey: 'harbour-custody-holdings',
      raw: harbourHoldingsCsv,
      description: '9 custodian holdings with validation edge-cases (mistyped ISIN, pending status, equity)',
    },
  },
  schedules: {
    'demo-csa-0001-schedule.csv': {
      label: 'DEMO-CSA-0001 Schedule (CSV)',
      raw: demoScheduleCsv,
      description: 'Spreadsheet rules matching Clause-to-CDM Agent DEMO-CSA-0001 approved schedule (criteria SHA: 6e2f845be8aa)',
    },
    'northbank-meridian-eligibility-schedule.csv': {
      label: 'Northbank/Meridian Schedule (CSV)',
      raw: northbankScheduleCsv,
      description: 'Northbank/Meridian bilateral schedule with multi-currency cash, gilts and 25% MMF limit',
    },
  },
};

/** Convert a Desk Asset into mapper AssetFacts */
export function deskAssetToMapperAssetFacts(a: Asset): AssetFacts {
  return {
    ref: a.sourceRef || a.id,
    identifier: {
      identifier: { value: a.isin || a.ticker || a.id },
      identifierType: a.cdmAssetType === 'CASH' ? 'CURRENCY_CODE' : 'ISIN',
    },
    assetType: a.cdmAssetType || (a.category === 'cash' ? 'CASH' : 'SECURITY'),
    securityType: a.cdmSecurityType,
    fundType: a.cdmFundType,
    currency: (a.currency || 'GBP') as any,
    issuerType: a.cdmIssuerType as any,
    issuerCountry: (a.cdmIssuerCountry || (a.category === 'cash' || a.category === 'gilt' ? 'GB' : undefined)) as any,
    maturityYears: a.remainingMaturityYears ?? a.maturityYears,
    tokenised: a.form === 'tokenised',
    marketValue: a.value,
  };
}

/** Convert mapper RecordsMapping into Desk Asset[] */
export function convertRecordMappingToDeskAssets(
  mapping: RecordsMapping,
  rawSourceRows?: any[]
): Asset[] {
  return mapping.assets.map((fact, idx) => {
    const rawRow = rawSourceRows?.[idx] || {};
    const extAttr = mapping.extension.assets.find(
      x =>
        x.assetIdentifier.identifier.value === fact.identifier.identifier.value &&
        x.assetIdentifier.identifierType === fact.identifier.identifierType
    );

    const isin = fact.identifier.identifierType === 'ISIN' ? fact.identifier.identifier.value : '';
    const id = isin ? `asset-${isin}` : `asset-holding-${idx + 1}`;

    let category: AssetCategory = 'gilt';
    if (fact.assetType === 'CASH') category = 'cash';
    else if (fact.fundType === 'MONEY_MARKET_FUND') category = 'mmf';
    else if (fact.securityType === 'DEBT') category = 'gilt';

    let issuerType: Asset['issuerType'] = 'Sovereign';
    if (fact.issuerType === 'SOVEREIGN_CENTRAL_BANK') issuerType = 'Sovereign';
    else if (fact.fundType === 'MONEY_MARKET_FUND' || fact.securityType === 'FUND') issuerType = 'Institutional Fund';
    else if (fact.assetType === 'CASH') issuerType = 'Commercial Bank';

    const form: AssetForm = fact.tokenised ? 'tokenised' : 'traditional';
    const val = fact.marketValue ?? fact.quantity ?? 0;

    // Descriptive name from raw row description or facts
    let name =
      rawRow['Description'] ||
      rawRow['Security Description'] ||
      rawRow['description'] ||
      rawRow['label'] ||
      rawRow['name'];

    if (!name) {
      if (fact.identifier.identifierType === 'NAME') {
        name = fact.identifier.identifier.value;
      } else if (fact.assetType === 'CASH') {
        name = `${fact.currency || 'GBP'} Cash`;
      } else if (category === 'mmf') {
        name = extAttr?.underlyingIssuer || extAttr?.tokenIssuer || `Sterling Liquidity Fund (${form === 'tokenised' ? 'Tokenised' : 'Traditional'})`;
      } else {
        name = `UK Treasury ${fact.maturityYears ? `(~${Math.round(fact.maturityYears)}Y)` : ''} ${isin || ''}`.trim();
      }
    }

    const tokenAttrs: Record<string, string> = {};
    if (extAttr) {
      for (const [k, v] of Object.entries(extAttr)) {
        if (typeof v === 'string') tokenAttrs[k] = v;
      }
    }

    // Custodian display
    const custodian =
      tokenAttrs.custodian ||
      rawRow['Custodian'] ||
      (form === 'tokenised' ? 'Harbour Custody (Segregated DLT Wallet)' : 'Commercial Clearing Bank');

    return {
      id,
      name,
      ticker: isin || fact.identifier.identifier.value || `HOLD-${idx + 1}`,
      form,
      isin: isin || fact.identifier.identifier.value,
      category,
      issuerType,
      value: val,
      haircut: 0,
      eligible: false,
      concentrationCap: 100,
      settlementWindow:
        form === 'tokenised'
          ? '24/7 Atomic Ledger (T+0)'
          : fact.assetType === 'CASH'
          ? 'CHAPS Closed (Reopens Mon 06:00)'
          : 'Dealing Cut-off 13:00 (T+1)',
      wrongWayRisk: false,
      maturityYears: fact.maturityYears,
      remainingMaturityYears: fact.maturityYears,
      yieldOrCoupon: form === 'tokenised' ? '24/7 DvP Rails' : 'Traditional Rails',
      custodian,
      cdmAssetType: (fact.assetType === 'CASH' ? 'CASH' : 'SECURITY') as 'CASH' | 'SECURITY',
      cdmSecurityType: (fact.securityType === 'DEBT' || fact.securityType === 'FUND' || fact.securityType === 'EQUITY') ? fact.securityType : undefined,
      cdmFundType: (fact.fundType === 'MONEY_MARKET_FUND' || fact.fundType === 'EXCHANGE_TRADED_FUND' || fact.fundType === 'MUTUAL_FUND' || fact.fundType === 'OTHER_FUND') ? fact.fundType : undefined,
      cdmIssuerType: fact.issuerType,
      cdmIssuerCountry: fact.issuerCountry,
      currency: fact.currency || 'GBP',
      sourceRef: fact.ref,
      tokenAttributes: tokenAttrs,
    };
  });
}

export interface EngineComparisonResult {
  totalAssets: number;
  matchingCount: number;
  agreementPercentage: number;
  allAgree: boolean;
  comparisons: {
    assetRef: string;
    assetName: string;
    deskEligible: boolean;
    deskHaircut: number | null;
    mapperEligible: boolean;
    mapperHaircut?: number;
    agrees: boolean;
    notes: string[];
  }[];
}

/**
 * Cross-check Desk eligibility engine against Mapper intended eligibility engine
 */
export function runEligibilityEngineComparison(
  schedule: EligibleCollateralSpecification,
  assets: Asset[]
): EngineComparisonResult {
  const mapperAssets = assets.map(deskAssetToMapperAssetFacts);
  const mapperResults = checkEligibility(schedule as any, mapperAssets, 'intended');

  const comparisons = assets.map((a, i) => {
    const deskFacts = assetToAssetFacts(a);
    const deskRes = evaluateEligibility(schedule, deskFacts);
    const mapperRes = mapperResults[i];

    const eligibleMatch = deskRes.eligible === mapperRes.eligible;
    const haircutMatch =
      !deskRes.eligible
        ? true
        : deskRes.haircut === null
        ? mapperRes.haircut === undefined
        : Math.abs((deskRes.haircut ?? 0) - (mapperRes.haircut ?? 0)) < 0.0001;

    const agrees = eligibleMatch && haircutMatch;

    return {
      assetRef: a.sourceRef || a.isin || a.id,
      assetName: a.name,
      deskEligible: deskRes.eligible,
      deskHaircut: deskRes.haircut,
      mapperEligible: mapperRes.eligible,
      mapperHaircut: mapperRes.haircut,
      agrees,
      notes: mapperRes.notes,
    };
  });

  const matchingCount = comparisons.filter(c => c.agrees).length;
  const totalAssets = assets.length;
  const agreementPercentage = totalAssets > 0 ? Math.round((matchingCount / totalAssets) * 100) : 100;

  return {
    totalAssets,
    matchingCount,
    agreementPercentage,
    allAgree: matchingCount === totalAssets,
    comparisons,
  };
}

/**
 * Run divergences between intended reading and CDM Rosetta reference function
 */
export function runCdmDivergencesCheck(
  schedule: EligibleCollateralSpecification,
  assets: Asset[]
) {
  const mapperAssets = assets.map(deskAssetToMapperAssetFacts);
  return divergences(schedule as any, mapperAssets);
}
