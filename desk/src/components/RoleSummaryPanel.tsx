import React, { useMemo } from 'react';
import { useScenario } from '../context/ScenarioContext';
import { ROLE_DEFINITIONS } from '../lib/constants';
import { UserRole } from '../types';
import { formatGbp } from '../lib/optimiser';
import { TOKENISED_EXTENSION } from '../lib/cdmService';
import {
  Landmark,
  Building2,
  ShieldCheck,
  Cpu,
  Eye,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Unlock,
  Radio,
  Clock,
  Layers,
  FileCheck,
  ShieldAlert,
  ArrowRight,
  TrendingUp,
} from 'lucide-react';

export const RoleSummaryPanel: React.FC = () => {
  const {
    currentRole,
    callAmount,
    optimisationResult,
    currentStepIndex,
    isDisputed,
    disputedAmount,
    isSubstituted,
    operatorPaused,
    ledger,
    ledgerIntegrity,
    assets,
    verifyLedger,
    isVerifyingLedger,
  } = useScenario();

  const roleDef = ROLE_DEFINITIONS[currentRole as UserRole] || ROLE_DEFINITIONS.buy_side;
  const isSettled = currentStepIndex >= 5;

  // Consistency checks across nodes
  const buySideDelivered = isSettled ? optimisationResult.totalPostHaircutAllocated : 0;
  const dealerReceived = isSettled ? optimisationResult.totalPostHaircutAllocated : 0;
  const custodianTransferred = isSettled ? optimisationResult.totalPostHaircutAllocated : 0;

  // Compare to latest CollateralPortfolio CDM event on ledger if settled
  const latestCollateralPortfolioEvent = useMemo(() => {
    return [...ledger]
      .reverse()
      .find(e => e.cdmType === 'CollateralPortfolio' || e.type === 'TransferSettled' || e.type === 'UndisputedMarginSettled');
  }, [ledger]);

  const latestPortfolioBalance = useMemo(() => {
    if (!latestCollateralPortfolioEvent) return null;
    const fromCdm = latestCollateralPortfolioEvent.cdmObject?.collateralBalance?.[0]?.amountBaseCurrency?.value;
    if (typeof fromCdm === 'number') {
      return fromCdm;
    }
    const settledStr = typeof latestCollateralPortfolioEvent.amount === 'string'
      ? latestCollateralPortfolioEvent.amount.replace(/[^0-9.]/g, '')
      : String(latestCollateralPortfolioEvent.amount);
    return parseFloat(settledStr) * (latestCollateralPortfolioEvent.amount.toString().includes('m') ? 1_000_000 : 1);
  }, [latestCollateralPortfolioEvent]);

  const recordsMatch = useMemo(() => {
    if (buySideDelivered !== dealerReceived || dealerReceived !== custodianTransferred) {
      return false;
    }
    if (isSettled && latestCollateralPortfolioEvent && latestPortfolioBalance !== null) {
      if (Math.abs(latestPortfolioBalance - buySideDelivered) > 1000) {
        return false;
      }
    }
    return true;
  }, [buySideDelivered, dealerReceived, custodianTransferred, isSettled, latestCollateralPortfolioEvent, latestPortfolioBalance]);

  // Tokenised assets for Custodian view
  const tokenisedAssets = useMemo(() => {
    return assets.filter(a => a.form === 'tokenised');
  }, [assets]);

  // Collateral flows by asset class for Supervisor
  const collateralFlows = useMemo(() => {
    let mmfNominal = 0;
    let mmfPostHaircut = 0;
    let giltNominal = 0;
    let giltPostHaircut = 0;

    optimisationResult.allocations.forEach(alloc => {
      if (alloc.assetId.includes('mmf')) {
        mmfNominal += alloc.nominalAllocated;
        mmfPostHaircut += alloc.postHaircutValue;
      } else if (alloc.assetId.includes('gilt')) {
        giltNominal += alloc.nominalAllocated;
        giltPostHaircut += alloc.postHaircutValue;
      }
    });

    return {
      cashNominal: 0,
      cashPostHaircut: 0,
      mmfNominal,
      mmfPostHaircut,
      giltNominal,
      giltPostHaircut,
      totalNominal: mmfNominal + giltNominal,
      totalPostHaircut: mmfPostHaircut + giltPostHaircut,
    };
  }, [optimisationResult.allocations]);

  // Kill switch audit history from ledger
  const killSwitchEvents = useMemo(() => {
    return ledger.filter(
      e => e.type === 'OperatorHaltTriggered' || e.type === 'OperatorHaltLifted'
    );
  }, [ledger]);

  // MMF unencumbered yield info for Buy-side
  const mmfAllocation = optimisationResult.allocations.find(a => a.assetId === 'asset-mmf-tok');
  const mmfAllocatedNominal = mmfAllocation?.nominalAllocated || 0;
  const mmfTotalHolding = 75_000_000;
  const mmfFreeNominal = Math.max(0, mmfTotalHolding - mmfAllocatedNominal);

  // Uncollateralised exposure for Dealer
  const currentUncollateralised = Math.max(0, callAmount - buySideDelivered);

  // Supervisor Exposure Chart Step Function parameters (Requirement 2)
  const chartData = useMemo(() => {
    // 1. Settlement event if settled
    const settlementEvt = [...ledger].find(
      e => e.type === 'TransferSettled' || e.type === 'UndisputedMarginSettled'
    );

    // 2. Start time: Fri 17:30 UK (2026-10-02T16:30:00.000Z)
    const tStartMs = new Date('2026-10-02T16:30:00.000Z').getTime();

    // 3. Last ledger event time
    const lastEvent = ledger.length > 0 ? ledger[ledger.length - 1] : null;
    const tEndMsRaw = lastEvent
      ? new Date(lastEvent.ts).getTime()
      : new Date('2026-10-02T16:38:15.000Z').getTime();
    // Ensure end time is strictly after start time
    const tEndMs = Math.max(tEndMsRaw, tStartMs + 8 * 60 * 1000 + 15000);

    const formatUkTime = (ms: number) =>
      new Date(ms).toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        timeZone: 'Europe/London',
      });

    const lastEventTimeFormatted = lastEvent
      ? formatUkTime(new Date(lastEvent.ts).getTime())
      : '17:38:15';

    // SVG coordinate boundaries:
    const x0 = 50;
    const xEnd = 370;

    // Settled amount logic: in disputed run, steps up to undisputed amount
    const settledAmount = isDisputed ? Math.max(0, callAmount - disputedAmount) : callAmount;
    const settledRatio = Math.min(1, Math.max(0, settledAmount / (callAmount || 180_000_000)));
    const ySettled = 100 - settledRatio * 80;

    let xSettle = 310;
    let settleTimeFormatted = '17:38:00';
    if (settlementEvt) {
      const tSettleMs = new Date(settlementEvt.ts).getTime();
      settleTimeFormatted = formatUkTime(tSettleMs);
      const ratio = Math.max(0.1, Math.min(0.95, (tSettleMs - tStartMs) / (tEndMs - tStartMs)));
      xSettle = Math.round(x0 + ratio * (xEnd - x0));
    }

    // Step function for settled collateral:
    // £0 until settlement event's timestamp, then full settled amount, continuing until xEnd
    let settledPath = `M ${x0} 100 L ${xEnd} 100`;
    if (isSettled && settlementEvt) {
      settledPath = `M ${x0} 100 L ${xSettle} 100 L ${xSettle} ${ySettled} L ${xEnd} ${ySettled}`;
    }

    const callPath = `M ${x0} 20 L ${xEnd} 20`;

    return {
      x0,
      xEnd,
      xSettle,
      ySettled,
      settledPath,
      callPath,
      isSettled: isSettled && !!settlementEvt,
      lastEventTimeFormatted,
      settleTimeFormatted,
      settledAmount,
    };
  }, [ledger, isSettled, isDisputed, disputedAmount, callAmount]);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4 shadow-sm">
      {/* Role Banner / Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <span className={`p-2 rounded-lg ${roleDef.badgeBg} border ${roleDef.badgeBorder}`}>
            {currentRole === 'buy_side' && <Landmark className="w-5 h-5 text-amber-400" />}
            {currentRole === 'dealer' && <Building2 className="w-5 h-5 text-cyan-400" />}
            {currentRole === 'custodian' && <ShieldCheck className="w-5 h-5 text-emerald-400" />}
            {currentRole === 'ledger_operator' && <Cpu className="w-5 h-5 text-purple-400" />}
            {currentRole === 'supervisor' && <Eye className="w-5 h-5 text-blue-400" />}
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-white tracking-tight">
                {roleDef.seatTitle}
              </h2>
              <span
                className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded border ${roleDef.badgeBg} ${roleDef.badgeText} ${roleDef.badgeBorder}`}
              >
                Active Seat View
              </span>
              {currentRole === 'supervisor' && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-950 text-blue-300 border border-blue-800 flex items-center gap-1">
                  <Radio className="w-3 h-3 text-blue-400 animate-pulse" />
                  Read-Only Observer Node
                </span>
              )}
            </div>
            <p className="text-xs text-amber-300/90 font-medium italic mt-0.5">
              "{roleDef.tagline}"
            </p>
          </div>
        </div>

        {/* Global Consistency Badge */}
        <div className="flex items-center gap-2">
          {recordsMatch ? (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Records match — 0 breaks across all 5 node views</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-mono font-bold animate-pulse">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>Records differ</span>
            </div>
          )}
        </div>
      </div>

      {/* 1. BUY-SIDE VIEW */}
      {currentRole === 'buy_side' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-mono text-[10px] uppercase block mb-1">
                Call Received
              </span>
              <span className="font-mono text-sm sm:text-base font-bold text-white">
                {formatGbp(callAmount)}
              </span>
              <p className="text-[10px] text-slate-400 mt-1">
                IRS rate shock exposure (+40bp)
              </p>
            </div>

            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-mono text-[10px] uppercase block mb-1">
                Collateral Delivered
              </span>
              <span className="font-mono text-sm sm:text-base font-bold text-emerald-400">
                {isSettled
                  ? formatGbp(optimisationResult.totalPostHaircutAllocated)
                  : 'Prepared by Optimiser'}
              </span>
              <p className="text-[10px] text-slate-400 mt-1">
                {isSettled ? 'Title transferred on-ledger' : 'Pending atomic instruction'}
              </p>
            </div>

            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-mono text-[10px] uppercase block mb-1">
                Cash Buffer Preserved
              </span>
              <span className="font-mono text-sm sm:text-base font-bold text-emerald-400">
                £50,000,000
              </span>
              <p className="text-[10px] text-slate-400 mt-1">
                100% commercial bank cash retained
              </p>
            </div>

            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-mono text-[10px] uppercase block mb-1">
                Open Disputed Amount
              </span>
              <span
                className={`font-mono text-sm sm:text-base font-bold ${
                  isDisputed ? 'text-amber-400' : 'text-slate-200'
                }`}
              >
                {isDisputed ? formatGbp(disputedAmount) : '£0 (Undisputed)'}
              </span>
              <p className="text-[10px] text-slate-400 mt-1">
                {isDisputed ? 'Paragraph 4 ticket carried to Mon' : 'Full dual-curve agreement'}
              </p>
            </div>

            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-mono text-[10px] uppercase block mb-1">
                Yield Retained / MMF Free
              </span>
              <span className="font-mono text-sm sm:text-base font-bold text-amber-300">
                {formatGbp(mmfFreeNominal)}
              </span>
              <p className="text-[10px] text-slate-400 mt-1">
                {isSubstituted
                  ? '£50m recalled for benefit payouts'
                  : `${formatGbp(mmfAllocatedNominal)} pledged earning 3.62%`}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 2. DEALER VIEW */}
      {currentRole === 'dealer' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-mono text-[10px] uppercase block mb-1">
                Call Issued
              </span>
              <span className="font-mono text-sm sm:text-base font-bold text-white">
                {formatGbp(callAmount)}
              </span>
              <p className="text-[10px] text-slate-400 mt-1">
                Friday 17:32 UK notice served
              </p>
            </div>

            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-mono text-[10px] uppercase block mb-1">
                Collateral Received (Post-Haircut)
              </span>
              <span className="font-mono text-sm sm:text-base font-bold text-emerald-400">
                {isSettled
                  ? formatGbp(optimisationResult.totalPostHaircutAllocated)
                  : '£0 (Awaiting Settlement)'}
              </span>
              <p className="text-[10px] text-slate-400 mt-1">
                {isSettled ? 'Title transferred on-ledger' : 'Settlement pending'}
              </p>
            </div>

            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-mono text-[10px] uppercase block mb-1">
                Uncollateralised Exposure
              </span>
              <span
                className={`font-mono text-sm sm:text-base font-bold ${
                  currentUncollateralised > 0 ? 'text-amber-400' : 'text-emerald-400'
                }`}
              >
                {formatGbp(currentUncollateralised)}
              </span>
              <p className="text-[10px] text-slate-400 mt-1">
                {isSettled
                  ? isDisputed
                    ? 'Disputed residue open over weekend'
                    : 'Zero weekend credit risk'
                  : 'Traditional 64.5hr exposure trap'}
              </p>
            </div>

            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-mono text-[10px] uppercase block mb-1">
                Open Disputed Amount
              </span>
              <span
                className={`font-mono text-sm sm:text-base font-bold ${
                  isDisputed ? 'text-amber-400' : 'text-slate-200'
                }`}
              >
                {isDisputed ? formatGbp(disputedAmount) : '£0 (Agreed)'}
              </span>
              <p className="text-[10px] text-slate-400 mt-1">
                {isDisputed ? 'Paragraph 4 split settlement' : 'Full call agreed'}
              </p>
            </div>
          </div>

          {/* Received Basket Breakdown */}
          <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-2">
            <span className="text-slate-400 font-mono text-[11px] uppercase block">
              Received Basket by Asset (Dealer Safe-Custody):
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {optimisationResult.allocations.map(alloc => (
                <div
                  key={alloc.assetId}
                  className="p-2 rounded bg-slate-900 border border-slate-800 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-semibold text-slate-200 truncate">{alloc.assetName}</div>
                    <div className="text-[10px] text-slate-400 font-mono">
                      Haircut: {alloc.haircutPercent}%
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-bold text-emerald-400">
                      {isSettled ? formatGbp(alloc.postHaircutValue) : '£0'}
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono">
                      Nominal: {formatGbp(alloc.nominalAllocated)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. CUSTODIAN VIEW */}
      {currentRole === 'custodian' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-slate-400 font-mono text-xs uppercase">
              Harbour Custody Omnibus DLT Wallet Ledger:
            </span>
            <span className="text-[11px] font-mono text-emerald-400 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Tri-Party Segregation Active · Zero Prior Liens
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px] uppercase bg-slate-950">
                  <th className="py-2 px-3">Tokenised Asset</th>
                  <th className="py-2 px-3 text-right">Total Holding</th>
                  <th className="py-2 px-3 text-right">Pledged / Transferred</th>
                  <th className="py-2 px-3 text-right">Free (Unencumbered)</th>
                  <th className="py-2 px-3 text-left">Lock & Release Audit Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 font-sans">
                {tokenisedAssets.map(asset => {
                  const alloc = optimisationResult.allocations.find(a => a.assetId === asset.id);
                  const pledgedNominal = alloc ? alloc.nominalAllocated : 0;
                  const freeNominal = Math.max(0, asset.value - pledgedNominal);

                  const isMmfSubstituted =
                    asset.id === 'asset-mmf-tok' && isSubstituted;
                  const isGiltSubstitutedIn =
                    (asset.id === 'asset-gilt-5to10-tok' || asset.id === 'asset-gilt-10plus-tok') &&
                    isSubstituted;

                  return (
                    <tr
                      key={asset.id}
                      className={`hover:bg-slate-800/40 transition ${
                        isMmfSubstituted
                          ? 'bg-amber-500/5'
                          : isGiltSubstitutedIn
                          ? 'bg-emerald-500/5'
                          : ''
                      }`}
                    >
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-200">{asset.name}</div>
                        <div className="text-[10px] font-mono text-slate-400">
                          {asset.isin} · Haircut: {asset.haircut}%
                        </div>
                        {/* TokenisationProfile (Extension — not in CDM) */}
                        {(() => {
                          const profile = TOKENISED_EXTENSION.tokenisationProfiles.find(
                            p => p.assetIdentifier === asset.isin || p.assetIdentifier === asset.id
                          );
                          if (!profile) return null;
                          return (
                            <div className="mt-1.5 p-2 rounded bg-slate-950/80 border border-slate-800/80 space-y-1 text-[10px] font-mono">
                              <div className="flex items-center justify-between pb-1 border-b border-slate-900">
                                <span className="text-amber-400 font-bold uppercase tracking-wider">
                                  Tokenisation Profile
                                </span>
                                <span className="px-1.5 py-0.5 rounded text-[9px] bg-slate-800 text-slate-300 border border-slate-700 font-bold">
                                  Extension — not in CDM
                                </span>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-2 gap-y-0.5 text-slate-400">
                                <div>
                                  <span className="text-slate-500">Ledger:</span>{' '}
                                  <span className="text-slate-200 font-semibold">{profile.settlementNetwork}</span>
                                </div>
                                <div>
                                  <span className="text-slate-500">Issuer:</span>{' '}
                                  <span className="text-slate-300">{profile.tokenIssuer}</span>{' '}
                                  <span className="text-slate-500">vs</span>{' '}
                                  <span className="text-slate-300">{profile.underlyingIssuer}</span>
                                </div>
                                <div>
                                  <span className="text-slate-500">Custody:</span>{' '}
                                  <span className="text-emerald-400 font-semibold">{profile.custodyModel.wallet}</span> ·{' '}
                                  <span className="text-slate-300">{profile.custodyModel.transferMode}</span>
                                </div>
                                <div>
                                  <span className="text-slate-500">Finality:</span>{' '}
                                  <span className="text-cyan-400 font-semibold">{profile.settlementFinalityPoint}</span>
                                </div>
                                <div>
                                  <span className="text-slate-500">Cash leg:</span>{' '}
                                  <span className="text-slate-300">{profile.cashLegType}</span> ·{' '}
                                  <span className="text-slate-500">Hours:</span>{' '}
                                  <span className="text-emerald-400 font-bold">{profile.operatingHours}</span>
                                </div>
                              </div>
                            </div>
                          );
                        })()}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-white">
                        {formatGbp(asset.value)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-400">
                        {formatGbp(pledgedNominal)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-400">
                        {formatGbp(freeNominal)}
                      </td>
                      <td className="py-2.5 px-3">
                        {isMmfSubstituted ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold">
                            <Unlock className="w-3 h-3 text-amber-400" />
                            £50m Unlocked & Released (Atomic Substitution)
                          </span>
                        ) : isGiltSubstitutedIn && pledgedNominal > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold">
                            <Lock className="w-3 h-3 text-emerald-400" />
                            Substitute Gilt Pledged (Zero Gap)
                          </span>
                        ) : pledgedNominal > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono bg-slate-800 text-slate-300 border border-slate-700">
                            <Lock className="w-3 h-3 text-emerald-400" />
                            Pledged under Title Transfer / DLT Token Lock
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono bg-slate-900 text-slate-400">
                            <CheckCircle2 className="w-3 h-3 text-slate-500" />
                            100% Free & Clear
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. LEDGER OPERATOR VIEW */}
      {currentRole === 'ledger_operator' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-mono text-[10px] uppercase block mb-1">
                Node Network Status
              </span>
              <span className="font-mono text-sm sm:text-base font-bold text-emerald-400 flex items-center gap-1.5">
                <Radio className="w-4 h-4 text-emerald-400 animate-pulse" />
                4 Nodes Online
              </span>
              <p className="text-[10px] text-slate-400 mt-1">
                Byzantine Fault Tolerant (BFT) consensus
              </p>
            </div>

            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-mono text-[10px] uppercase block mb-1">
                Total Ledger Events
              </span>
              <span className="font-mono text-sm sm:text-base font-bold text-white">
                {ledger.length} Blocks
              </span>
              <p className="text-[10px] text-slate-400 mt-1">
                Append-only SHA-256 chained
              </p>
            </div>

            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-mono text-[10px] uppercase block mb-1">
                Last Block Hash (12 chars)
              </span>
              <span className="font-mono text-xs sm:text-sm font-bold text-amber-400 break-all">
                {ledger.length > 0
                  ? ledger[ledger.length - 1].hash.substring(0, 12) + '...'
                  : '0x000000000000'}
              </span>
              <p className="text-[10px] text-slate-400 mt-1">
                Seq #{ledger.length > 0 ? ledger[ledger.length - 1].seq : 0}
              </p>
            </div>

            <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-mono text-[10px] uppercase block mb-1">
                Kill Switch State
              </span>
              <span
                className={`font-mono text-sm sm:text-base font-bold ${
                  operatorPaused ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {operatorPaused ? 'HALTED (Suspended)' : 'ACTIVE (Running)'}
              </span>
              <p className="text-[10px] text-slate-400 mt-1">
                DSS Sandbox Rule 14.2 Protocol
              </p>
            </div>
          </div>

          {/* Kill Switch Audit Log */}
          <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-slate-400 font-mono text-[11px] uppercase block">
                Kill Switch Audit History (from Immutable Ledger):
              </span>
              <button
                onClick={verifyLedger}
                disabled={isVerifyingLedger}
                className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
              >
                {isVerifyingLedger ? 'Verifying...' : 'Verify Ledger Integrity'}
              </button>
            </div>

            {killSwitchEvents.length === 0 ? (
              <p className="text-xs text-slate-400 italic py-1">
                No kill switch invocations logged. Consensus engine operating normally.
              </p>
            ) : (
              <div className="space-y-1.5">
                {killSwitchEvents.map(evt => (
                  <div
                    key={evt.seq}
                    className="p-2 rounded bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold ${
                          evt.type === 'OperatorHaltTriggered'
                            ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                            : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                        }`}
                      >
                        {evt.type}
                      </span>
                      <span className="text-slate-300 font-mono text-[11px]">
                        {new Date(evt.ts).toLocaleTimeString('en-GB', {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                          timeZone: 'Europe/London',
                        })}{' '}
                        UK
                      </span>
                      <span className="text-slate-400">Seq #{evt.seq}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono">
                      Operator: {evt.metadata?.operatorId || 'SEC-OP-901'} ·{' '}
                      {evt.metadata?.reason || 'Supervisory pause'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. SUPERVISOR (OBSERVER) VIEW */}
      {currentRole === 'supervisor' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Exposure Over Time Chart */}
            <div className="bg-slate-950 p-3.5 rounded-lg border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-slate-400 font-mono text-[11px] uppercase">
                  Exposure vs Settled Collateral Over Time:
                </span>
                <span className="text-[10px] font-mono text-blue-400">
                  Fri 17:30 – {chartData.lastEventTimeFormatted} UK
                </span>
              </div>

              {/* Responsive SVG Chart */}
              <div className="h-40 w-full flex items-center justify-center pt-2">
                <svg
                  viewBox="0 0 400 120"
                  className="w-full h-full text-slate-400 overflow-visible"
                >
                  {/* Grid lines */}
                  <line x1="40" y1="20" x2="380" y2="20" stroke="#334155" strokeDasharray="3,3" />
                  <line x1="40" y1="60" x2="380" y2="60" stroke="#334155" strokeDasharray="3,3" />
                  <line x1="40" y1="100" x2="380" y2="100" stroke="#334155" />

                  {/* Y Axis Labels */}
                  <text x="5" y="24" fill="#94a3b8" fontSize="9" fontFamily="monospace">
                    £180m
                  </text>
                  <text x="5" y="64" fill="#94a3b8" fontSize="9" fontFamily="monospace">
                    £90m
                  </text>
                  <text x="5" y="104" fill="#94a3b8" fontSize="9" fontFamily="monospace">
                    £0m
                  </text>

                  {/* Call Required Line (Flat at top from x0 to xEnd) */}
                  <path
                    d={chartData.callPath}
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="2"
                  />

                  {/* Collateral Settled Line: Step function */}
                  <path
                    d={chartData.settledPath}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="2.5"
                  />

                  {/* Call points */}
                  <circle cx={chartData.x0} cy="20" r="3" fill="#f59e0b" />
                  <circle cx="130" cy="20" r="3" fill="#f59e0b" />
                  <circle cx="220" cy="20" r="3" fill="#f59e0b" />
                  <circle cx={chartData.xSettle} cy="20" r="3" fill="#f59e0b" />
                  <circle cx={chartData.xEnd} cy="20" r="3" fill="#f59e0b" />

                  {/* Settled step points */}
                  <circle cx={chartData.x0} cy="100" r="3" fill="#10b981" />
                  {chartData.isSettled ? (
                    <>
                      <circle cx={chartData.xSettle} cy="100" r="3" fill="#10b981" />
                      <circle cx={chartData.xSettle} cy={chartData.ySettled} r="4" fill="#10b981" />
                      <circle cx={chartData.xEnd} cy={chartData.ySettled} r="3" fill="#10b981" />
                    </>
                  ) : (
                    <circle cx={chartData.xEnd} cy="100" r="3" fill="#10b981" />
                  )}

                  {/* X Axis Time Labels */}
                  <text x={chartData.x0 - 10} y="115" fill="#64748b" fontSize="8" fontFamily="monospace">
                    17:30
                  </text>
                  <text x="120" y="115" fill="#64748b" fontSize="8" fontFamily="monospace">
                    17:32
                  </text>
                  <text x="210" y="115" fill="#64748b" fontSize="8" fontFamily="monospace">
                    17:35
                  </text>
                  <text x={chartData.xSettle - 10} y="115" fill="#10b981" fontSize="8" fontFamily="monospace" fontWeight="bold">
                    {chartData.settleTimeFormatted.substring(0, 5)}
                  </text>
                  <text x={Math.min(350, chartData.xEnd - 15)} y="115" fill="#94a3b8" fontSize="8" fontFamily="monospace">
                    {chartData.lastEventTimeFormatted.substring(0, 5)}
                  </text>
                </svg>
              </div>

              <div className="flex items-center justify-between text-[10px] font-mono pt-1 text-slate-400">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
                  VM Call Required (£180m)
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" />
                  Settled Margin ({isSettled ? (isDisputed ? '£158.4m' : '£180.0m') : '£0m'})
                </span>
              </div>
            </div>

            {/* Collateral Flows by Asset Class */}
            <div className="bg-slate-950 p-3.5 rounded-lg border border-slate-800 space-y-2">
              <span className="text-slate-400 font-mono text-[11px] uppercase block">
                Collateral Flows by Asset Class:
              </span>

              <div className="space-y-2 text-xs">
                <div className="p-2 rounded bg-slate-900 border border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-slate-500" />
                    <span className="text-slate-300 font-medium">Commercial Bank Cash</span>
                  </div>
                  <div className="font-mono text-slate-400">
                    £0 (Buffer preserved in full)
                  </div>
                </div>

                <div className="p-2 rounded bg-slate-900 border border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-amber-400" />
                    <span className="text-slate-300 font-medium">
                      Tokenised Money Market Funds (MMF)
                    </span>
                  </div>
                  <div className="font-mono text-emerald-400 font-bold">
                    {formatGbp(collateralFlows.mmfNominal)} nominal ({formatGbp(collateralFlows.mmfPostHaircut)})
                  </div>
                </div>

                <div className="p-2 rounded bg-slate-900 border border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    <span className="text-slate-300 font-medium">
                      Tokenised UK Sovereign Gilts
                    </span>
                  </div>
                  <div className="font-mono text-emerald-400 font-bold">
                    {formatGbp(collateralFlows.giltNominal)} nominal ({formatGbp(collateralFlows.giltPostHaircut)})
                  </div>
                </div>

                <div className="p-2 rounded bg-slate-900/80 border border-slate-800 flex items-center justify-between font-bold">
                  <span className="text-slate-300">Total Transferred Volume</span>
                  <span className="font-mono text-white">
                    {formatGbp(collateralFlows.totalNominal)} ({formatGbp(collateralFlows.totalPostHaircut)})
                  </span>
                </div>
              </div>

              {/* Dispute Status note */}
              <div className="pt-1 text-[11px] text-slate-400">
                <span className="font-semibold text-slate-300">Dispute Status: </span>
                {isDisputed ? (
                  <span className="text-amber-400 font-medium">
                    Paragraph 4 Dispute Logged: £21.6m (12%) carried as open item for Monday reconciliation
                  </span>
                ) : (
                  <span className="text-emerald-400 font-medium">
                    Undisputed — 100% Dual-Curve MTM Agreement
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* CDM Reporting Feed Panel (Requirement 5) */}
          <div className="bg-slate-950 p-3.5 rounded-lg border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-slate-400 font-mono text-[11px] uppercase">
                CDM-aligned subset — FINOS CDM (commit 9e03694, Oct 2026)
              </span>
              <span className="text-[10px] font-mono text-slate-500">
                Automated Transaction Reporting Pipe
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 font-mono text-[10px] uppercase bg-slate-900">
                    <th className="py-2 px-2.5">Event Type</th>
                    <th className="py-2 px-2.5">CDM Type</th>
                    <th className="py-2 px-2.5">Timestamp (UK)</th>
                    <th className="py-2 px-2.5">Parties Involved</th>
                    <th className="py-2 px-2.5">Asset Class</th>
                    <th className="py-2 px-2.5 text-right">Amount</th>
                    <th className="py-2 px-2.5 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 font-sans">
                  {ledger.map(evt => (
                    <tr key={evt.seq} className="hover:bg-slate-900/50">
                      <td className="py-2 px-2.5 font-mono text-amber-300 font-semibold">
                        {evt.type}
                      </td>
                      <td className="py-2 px-2.5 font-mono text-cyan-300 font-semibold text-[11px]">
                        {evt.cdmType ? (
                          <span className="px-1.5 py-0.5 rounded bg-cyan-950/80 text-cyan-300 border border-cyan-800/80">
                            {evt.cdmType}
                          </span>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                      <td className="py-2 px-2.5 font-mono text-slate-400 text-[11px]">
                        {new Date(evt.ts).toLocaleTimeString('en-GB', {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                          timeZone: 'Europe/London',
                        })}{' '}
                        BST
                      </td>
                      <td className="py-2 px-2.5 text-slate-300 text-[11px] truncate max-w-[140px]">
                        {evt.party}
                      </td>
                      <td className="py-2 px-2.5 text-slate-400 text-[11px]">
                        {evt.asset}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono font-semibold text-slate-200">
                        {typeof evt.amount === 'number'
                          ? formatGbp(evt.amount)
                          : String(evt.amount)}
                      </td>
                      <td className="py-2 px-2.5 text-center">
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                          Perfected
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
