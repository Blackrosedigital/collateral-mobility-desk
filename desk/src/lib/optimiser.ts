import { Asset, CollateralAllocation, AgreementTerms } from '../types';

export interface OptimisationResult {
  allocations: CollateralAllocation[];
  totalNominalAllocated: number;
  totalPostHaircutAllocated: number;
  targetCallAmount: number;
  roundedCallTarget: number;
  shortfall: number;
  hasShortfall: boolean;
  isFullyCovered: boolean;
  mtaApplies: boolean;
  warnings: string[];
}

export function formatGbp(amount: number): string {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatPercent(val: number): string {
  return `${val.toFixed(1)}%`;
}

export function roundUpTo(value: number, roundUnit: number): number {
  if (roundUnit <= 0) return value;
  return Math.ceil(value / roundUnit) * roundUnit;
}

/**
 * Collateral Optimiser
 * Selects cheapest-to-deliver mix subject to haircuts, concentration limits, and preserving cash.
 */
export function optimiseCollateral(
  targetCallAmount: number,
  assets: Asset[],
  agreement: AgreementTerms
): OptimisationResult {
  const warnings: string[] = [];

  // Check MTA per 2016 ISDA English Law VM CSA Paragraph 2
  if (targetCallAmount < agreement.minimumTransferAmount) {
    return {
      allocations: [],
      totalNominalAllocated: 0,
      totalPostHaircutAllocated: 0,
      targetCallAmount,
      roundedCallTarget: 0,
      shortfall: 0,
      hasShortfall: false,
      isFullyCovered: true,
      mtaApplies: true,
      warnings: [
        `Call amount (${formatGbp(targetCallAmount)}) is below the Minimum Transfer Amount (${formatGbp(
          agreement.minimumTransferAmount
        )}). Under 2016 ISDA English Law VM CSA Paragraph 2, no transfer is required.`,
      ],
    };
  }

  // Round call up per CSA terms
  const roundedTarget = roundUpTo(targetCallAmount, agreement.rounding);

  // Filter only eligible assets
  const eligibleAssets = assets.filter(a => a.eligible && a.value > 0);

  if (eligibleAssets.length === 0) {
    return {
      allocations: [],
      totalNominalAllocated: 0,
      totalPostHaircutAllocated: 0,
      targetCallAmount,
      roundedCallTarget: roundedTarget,
      shortfall: roundedTarget,
      hasShortfall: true,
      isFullyCovered: false,
      mtaApplies: false,
      warnings: ['No assets are marked as CSA-eligible in the schedule!'],
    };
  }

  // Order assets by cheapest-to-deliver priority:
  // 1. Tokenised MMF units (highest utility to deploy yield-bearing tokenised cash substitute)
  // 2. Tokenised Gilts in ascending haircut order (0.5% -> 1.0% -> 2.0% -> 4.0%)
  // 3. Traditional Gilts (if made eligible)
  // 4. Cash as last resort (preserving cash buffer)
  const sortedAssets = [...eligibleAssets].sort((a, b) => {
    // Preserve cash for last
    if (a.category === 'cash' && b.category !== 'cash') return 1;
    if (b.category === 'cash' && a.category !== 'cash') return -1;

    // Prefer tokenised assets for out-of-hours efficiency
    if (a.form === 'tokenised' && b.form === 'traditional') return -1;
    if (b.form === 'tokenised' && a.form === 'traditional') return 1;

    // Next, prefer MMF to monetize yield-bearing cash equivalent
    if (a.category === 'mmf' && b.category !== 'mmf') return -1;
    if (b.category === 'mmf' && a.category !== 'mmf') return 1;

    // Next, lowest haircut first (cheapest to deliver)
    return a.haircut - b.haircut;
  });

  let remainingPostHaircutNeeded = roundedTarget;
  const allocations: CollateralAllocation[] = [];

  for (const asset of sortedAssets) {
    if (remainingPostHaircutNeeded <= 0) break;

    // Calculate maximum post-haircut value this asset can supply given concentration cap
    // Cap is applied to total call requirement (e.g. 50% cap means max 50% of call from this asset)
    const maxAllowedFromCap =
      asset.concentrationCap < 100
        ? (roundedTarget * asset.concentrationCap) / 100
        : roundedTarget;

    const haircutMultiplier = 1 - asset.haircut / 100;
    const maxPostHaircutAvailable = asset.value * haircutMultiplier;

    // The maximum post-haircut value we can take from this asset
    const usablePostHaircut = Math.min(
      remainingPostHaircutNeeded,
      maxAllowedFromCap,
      maxPostHaircutAvailable
    );

    if (usablePostHaircut > 0) {
      // Calculate nominal needed to achieve usablePostHaircut
      let nominalNeeded = usablePostHaircut / haircutMultiplier;
      // Round nominal up to nearest £10,000 for realistic institutional transfer lots
      nominalNeeded = Math.min(asset.value, Math.ceil(nominalNeeded / 10_000) * 10_000);
      const postHaircutDelivered = nominalNeeded * haircutMultiplier;

      allocations.push({
        assetId: asset.id,
        assetName: asset.name,
        form: asset.form,
        nominalAllocated: nominalNeeded,
        haircutPercent: asset.haircut,
        postHaircutValue: postHaircutDelivered,
        shareOfCallPercent: (postHaircutDelivered / roundedTarget) * 100,
      });

      remainingPostHaircutNeeded = Math.max(0, remainingPostHaircutNeeded - postHaircutDelivered);

      if (usablePostHaircut === maxAllowedFromCap && asset.concentrationCap < 100) {
        warnings.push(
          `${asset.name} reached its ${asset.concentrationCap}% concentration cap (${formatGbp(
            maxAllowedFromCap
          )}). Diverting remaining balance to next asset class.`
        );
      }
    }
  }

  const totalNominalAllocated = allocations.reduce((sum, a) => sum + a.nominalAllocated, 0);
  const totalPostHaircutAllocated = allocations.reduce((sum, a) => sum + a.postHaircutValue, 0);
  const shortfall = Math.max(0, roundedTarget - totalPostHaircutAllocated);
  const hasShortfall = shortfall > 100; // allow for trivial rounding
  const isFullyCovered = !hasShortfall;

  if (hasShortfall) {
    warnings.push(
      `Insufficient eligible collateral! Shortfall of ${formatGbp(
        shortfall
      )}. Increase asset eligibility or adjust concentration caps in Tab 2 (WHAT).`
    );
  }

  return {
    allocations,
    totalNominalAllocated,
    totalPostHaircutAllocated,
    targetCallAmount,
    roundedCallTarget: roundedTarget,
    shortfall,
    hasShortfall,
    isFullyCovered,
    mtaApplies: false,
    warnings,
  };
}
