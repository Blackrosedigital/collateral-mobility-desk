import type { EligibleCollateralSpecification } from '../cdm/cdm-subset';
import { evaluateEligibility, type AssetFacts } from '../cdm/cdm-eligibility';
import type { PostingResult, AssetPostingDecision, ExtensionData } from '../types/agent';

export interface TestPostingInput {
  postingId: string;
  name: string;
  description: string;
  assets: {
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
  }[];
}

export const TEST_POSTINGS: TestPostingInput[] = [
  {
    postingId: 'P1',
    name: 'P1: Cash & Tokenised MMF on DEMO-LEDGER-1',
    description: 'Cash 60,800,000 + 40,000,000 MMF units on DEMO-LEDGER-1 via Harbour Custody, direct title transfer',
    assets: [
      {
        id: 'DEMO-CASH-GBP',
        name: 'Pounds Sterling Cash (GBP)',
        assetType: 'CASH',
        currency: 'GBP',
        marketValue: 60800000,
      },
      {
        id: 'DEMO-MMF-SLF-TOK',
        name: 'Sterling Liquidity Fund Token (DEMO-MMF-SLF-TOK)',
        assetType: 'SECURITY',
        securityType: 'FUND',
        fundType: 'MONEY_MARKET_FUND',
        currency: 'GBP',
        ledger: 'DEMO-LEDGER-1',
        custodian: 'Harbour Custody',
        transferMode: 'TITLE_TRANSFER_ON_LEDGER',
        marketValue: 40000000,
      },
    ],
  },
  {
    postingId: 'P2',
    name: 'P2: Same with MMF on Ineligible DEMO-LEDGER-2',
    description: 'Cash 60,800,000 + 40,000,000 MMF units on unauthorised ledger DEMO-LEDGER-2',
    assets: [
      {
        id: 'DEMO-CASH-GBP',
        name: 'Pounds Sterling Cash (GBP)',
        assetType: 'CASH',
        currency: 'GBP',
        marketValue: 60800000,
      },
      {
        id: 'DEMO-MMF-SLF-TOK',
        name: 'Sterling Liquidity Fund Token (DEMO-MMF-SLF-TOK)',
        assetType: 'SECURITY',
        securityType: 'FUND',
        fundType: 'MONEY_MARKET_FUND',
        currency: 'GBP',
        ledger: 'DEMO-LEDGER-2',
        custodian: 'Harbour Custody',
        transferMode: 'TITLE_TRANSFER_ON_LEDGER',
        marketValue: 40000000,
      },
    ],
  },
  {
    postingId: 'P3',
    name: 'P3: High MMF Concentration (Cap Enforced)',
    description: 'Cash 40,000,000 + 60,000,000 MMF units on eligible ledger (50% concentration cap)',
    assets: [
      {
        id: 'DEMO-CASH-GBP',
        name: 'Pounds Sterling Cash (GBP)',
        assetType: 'CASH',
        currency: 'GBP',
        marketValue: 40000000,
      },
      {
        id: 'DEMO-MMF-SLF-TOK',
        name: 'Sterling Liquidity Fund Token (DEMO-MMF-SLF-TOK)',
        assetType: 'SECURITY',
        securityType: 'FUND',
        fundType: 'MONEY_MARKET_FUND',
        currency: 'GBP',
        ledger: 'DEMO-LEDGER-1',
        custodian: 'Harbour Custody',
        transferMode: 'TITLE_TRANSFER_ON_LEDGER',
        marketValue: 60000000,
      },
    ],
  },
  {
    postingId: 'P4',
    name: 'P4: Conventional Gilt vs Excluded Index-Linked Gilt',
    description: 'DEMO-GILT-2033 (24,000,000) + DEMO-ILG-2030 (10,000,000 index-linked excluded under (d))',
    assets: [
      {
        id: 'DEMO-GILT-2033',
        name: 'UK Sovereign Gilt 2033 (DEMO-GILT-2033)',
        assetType: 'SECURITY',
        securityType: 'DEBT',
        issuerType: 'SOVEREIGN_CENTRAL_BANK',
        issuerCountry: 'GB',
        currency: 'GBP',
        remainingMaturityYears: 6.98, // Oct 2026 to ~2033 = ~7 years -> 5Y to 10Y band (a)(iii)
        isIndexLinked: false,
        marketValue: 24000000,
      },
      {
        id: 'DEMO-ILG-2030',
        name: 'UK Index-Linked Gilt 2030 (DEMO-ILG-2030)',
        assetType: 'SECURITY',
        securityType: 'DEBT',
        issuerType: 'SOVEREIGN_CENTRAL_BANK',
        issuerCountry: 'GB',
        currency: 'GBP',
        remainingMaturityYears: 4.0,
        isIndexLinked: true,
        marketValue: 10000000,
      },
    ],
  },
];

const fmt = (n: number) => n.toLocaleString('en-GB', { maximumFractionDigits: 2 });

export function runPostingEvaluation(
  spec: EligibleCollateralSpecification,
  extension: ExtensionData,
  posting: TestPostingInput,
  opts: { indexLinkedExcluded?: boolean } = {}
): PostingResult {
  const indexLinkedExcluded = opts.indexLinkedExcluded ?? true;
  const assetDecisions: AssetPostingDecision[] = [];
  const capByAsset = new Map<string, { cap: number; criterion: number }>();

  for (const asset of posting.assets) {
    // 1. Check exclusions (e.g. index-linked under clause (d))
    if (asset.isIndexLinked && indexLinkedExcluded) {
      assetDecisions.push({
        assetId: asset.id,
        assetName: asset.name,
        marketValue: asset.marketValue,
        eligible: false,
        rejectionReason: 'Index-linked gilt excluded from Eligible Collateral',
        clauseCitation: '(d)',
        matchedBandOrClause: 'Clause (d) Exclusions',
        haircutPercentage: 0,
        valuationPercentage: 0,
        postHaircutValue: 0,
        acceptedValue: 0,
        excessRejectedValue: asset.marketValue,
        trace: ['✗ Excluded under clause (d): Index-linked gilts are not eligible'],
      });
      continue;
    }

    // 2. Check token extension conditions (e.g. ledger under clause (b)(1))
    if (asset.ledger && asset.ledger !== extension.settlementNetwork) {
      assetDecisions.push({
        assetId: asset.id,
        assetName: asset.name,
        marketValue: asset.marketValue,
        eligible: false,
        rejectionReason: `Token settlement ledger '${asset.ledger}' does not match required network '${extension.settlementNetwork}'`,
        clauseCitation: '(b)(1)',
        matchedBandOrClause: 'Clause (b)(1) Settlement Network',
        haircutPercentage: 0,
        valuationPercentage: 0,
        postHaircutValue: 0,
        acceptedValue: 0,
        excessRejectedValue: asset.marketValue,
        trace: [`✗ Rejected under clause (b)(1): Ledger ${asset.ledger} != ${extension.settlementNetwork}`],
      });
      continue;
    }

    // 2b. Token custodian (clause (b)(2)) and holding/transfer mode (clause (b)(3)) — tokenised units only
    if (asset.ledger) {
      const tokenFailures: [string, string, string][] = [];
      if (asset.custodian !== extension.custodian) {
        tokenFailures.push(['(b)(2)', 'Clause (b)(2) Custodian', `Custodian '${asset.custodian ?? 'none'}' is not the appointed custodian '${extension.custodian}'`]);
      }
      if (asset.transferMode !== extension.custodyModel.transferMode) {
        tokenFailures.push(['(b)(3)', 'Clause (b)(3) Holding and Transfer', `Transfer mode '${asset.transferMode ?? 'none'}' does not match required '${extension.custodyModel.transferMode}'`]);
      }
      if (tokenFailures.length > 0) {
        assetDecisions.push({
          assetId: asset.id,
          assetName: asset.name,
          marketValue: asset.marketValue,
          eligible: false,
          rejectionReason: tokenFailures.map(f => f[2]).join('; '),
          clauseCitation: tokenFailures.map(f => f[0]).join(', '),
          matchedBandOrClause: tokenFailures.map(f => f[1]).join('; '),
          haircutPercentage: 0,
          valuationPercentage: 0,
          postHaircutValue: 0,
          acceptedValue: 0,
          excessRejectedValue: asset.marketValue,
          trace: tokenFailures.map(f => `✗ Rejected under clause ${f[0]}: ${f[2]}`),
        });
        continue;
      }
    }

    // 3. Evaluate CDM Criteria using the real cdm-eligibility evaluator!
    const facts: AssetFacts = {
      id: asset.id,
      assetType: asset.assetType,
      securityType: asset.securityType,
      fundType: asset.fundType,
      issuerType: asset.issuerType,
      issuerCountry: asset.issuerCountry,
      currency: asset.currency,
      remainingMaturityYears: asset.remainingMaturityYears,
    };

    const res = evaluateEligibility(spec, facts);
    if (res.eligible && res.concentrationCap !== null && res.matchedIndex !== null) {
      capByAsset.set(asset.id, { cap: res.concentrationCap, criterion: res.matchedIndex });
    }

    if (!res.eligible) {
      assetDecisions.push({
        assetId: asset.id,
        assetName: asset.name,
        marketValue: asset.marketValue,
        eligible: false,
        rejectionReason: 'Did not match any eligible collateral criteria in schedule',
        clauseCitation: 'Schedule',
        matchedBandOrClause: 'Ineligible asset',
        haircutPercentage: 0,
        valuationPercentage: 0,
        postHaircutValue: 0,
        acceptedValue: 0,
        excessRejectedValue: asset.marketValue,
        trace: res.trace,
      });
      continue;
    }

    // Matched criterion in CDM specification
    const matchedIdx = res.matchedIndex ?? 0;
    const haircut = res.haircut ?? 0;
    const valuation = 1 - haircut;
    const postHaircut = asset.marketValue * valuation;

    const hcLabel = `(${(haircut * 100).toFixed(1)}% haircut / ${(valuation * 100).toFixed(1)}% valuation)`;
    let clauseCitation = '(a)';
    let matchedBand = 'Clause (a) Cash in GBP';
    if (matchedIdx === 0) {
      clauseCitation = '(a)';
      matchedBand = `Clause (a) Cash in GBP ${hcLabel}`;
    } else if (matchedIdx === 1) {
      clauseCitation = '(a)(i)';
      matchedBand = `Clause (a)(i) Gilts < 1Y ${hcLabel}`;
    } else if (matchedIdx === 2) {
      clauseCitation = '(a)(ii)';
      matchedBand = `Clause (a)(ii) Gilts 1Y-5Y ${hcLabel}`;
    } else if (matchedIdx === 3) {
      clauseCitation = '(a)(iii)';
      matchedBand = `Clause (a)(iii) Gilts 5Y-10Y ${hcLabel}`;
    } else if (matchedIdx === 4) {
      clauseCitation = '(a)(iv)';
      matchedBand = `Clause (a)(iv) Gilts > 10Y ${hcLabel}`;
    } else if (matchedIdx === 5) {
      clauseCitation = '(a)(v)';
      matchedBand = `Clause (a)(v) MMF Units ${hcLabel}`;
    }

    assetDecisions.push({
      assetId: asset.id,
      assetName: asset.name,
      marketValue: asset.marketValue,
      eligible: true,
      clauseCitation,
      matchedBandOrClause: matchedBand,
      haircutPercentage: haircut,
      valuationPercentage: valuation,
      postHaircutValue: postHaircut,
      acceptedValue: postHaircut, // tentative, cap applied below
      excessRejectedValue: 0,
      trace: res.trace,
    });
  }

  // 4. Apply concentration limits from the schedule (clause (c)).
  // A percentage limit L on criterion k means: accepted value of assets matching k
  // must not exceed L × aggregate accepted eligible collateral. Solving
  //   capped ≤ L × (capped + others)  ⇒  capped ≤ L / (1 − L) × others
  const capGroups = new Map<number, { cap: number; decisions: AssetPostingDecision[] }>();
  for (const d of assetDecisions) {
    const c = capByAsset.get(d.assetId);
    if (!d.eligible || !c) continue;
    if (!capGroups.has(c.criterion)) capGroups.set(c.criterion, { cap: c.cap, decisions: [] });
    capGroups.get(c.criterion)!.decisions.push(d);
  }
  for (const [, g] of capGroups) {
    const groupValue = g.decisions.reduce((s, d) => s + d.postHaircutValue, 0);
    const othersValue = assetDecisions
      .filter(d => d.eligible && !g.decisions.includes(d))
      .reduce((s, d) => s + d.acceptedValue, 0);
    const maxAllowed = g.cap >= 1 ? Infinity : (g.cap / (1 - g.cap)) * othersValue;
    if (groupValue > maxAllowed + 0.005) {
      const ratio = maxAllowed / groupValue;
      for (const d of g.decisions) {
        const accepted = Math.round(d.postHaircutValue * ratio * 100) / 100;
        const excess = d.postHaircutValue - accepted;
        d.acceptedValue = accepted;
        d.excessRejectedValue = excess;
        d.rejectionReason = `Exceeds ${(g.cap * 100).toFixed(0)}% concentration limit (accepted £${fmt(accepted)}; £${fmt(excess)} excess rejected)`;
        d.clauseCitation = '(c)';
        d.trace.push(`! Concentration cap enforced under clause (c): ${(g.cap * 100).toFixed(0)}% of aggregate → £${fmt(excess)} rejected`);
      }
    }
  }

  const basketPreHaircutTotal = assetDecisions.reduce((sum, a) => sum + a.marketValue, 0);
  const basketPostHaircutTotal = assetDecisions.filter(a => a.eligible).reduce((sum, a) => sum + a.postHaircutValue, 0);
  const basketAcceptedTotal = assetDecisions.filter(a => a.eligible).reduce((sum, a) => sum + a.acceptedValue, 0);

  const allPassed = assetDecisions.every(a => a.eligible && a.excessRejectedValue === 0);
  const nonePassed = assetDecisions.every(a => !a.eligible);

  let status: 'ALL_ACCEPTED' | 'PARTIAL_ACCEPTED' | 'REJECTED' = 'PARTIAL_ACCEPTED';
  if (allPassed) status = 'ALL_ACCEPTED';
  else if (nonePassed) status = 'REJECTED';

  const explanation = assetDecisions
    .map(d => {
      if (!d.eligible) return `${d.assetId} rejected citing ${d.clauseCitation}: ${d.rejectionReason}.`;
      if (d.excessRejectedValue > 0) return `${d.assetId} £${fmt(d.postHaircutValue)} post-haircut, capped at £${fmt(d.acceptedValue)}; £${fmt(d.excessRejectedValue)} excess rejected citing (c).`;
      return `${d.assetId} accepted under ${d.clauseCitation} at £${fmt(d.acceptedValue)}${d.haircutPercentage > 0 ? ` (${(d.haircutPercentage * 100).toFixed(1)}% haircut)` : ''}.`;
    })
    .join(' ') + ` Total accepted £${fmt(basketAcceptedTotal)}.`;

  return {
    postingId: posting.postingId,
    name: posting.name,
    description: posting.description,
    assets: assetDecisions,
    basketPreHaircutTotal,
    basketPostHaircutTotal,
    basketAcceptedTotal,
    status,
    explanation,
  };
}
