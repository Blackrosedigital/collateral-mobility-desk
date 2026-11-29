import React, { useState } from 'react';
import { useScenario } from '../../context/ScenarioContext';
import { formatGbp } from '../../lib/optimiser';
import { StressComparisonModal } from '../StressComparisonModal';
import {
  Clock,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  Play,
  RotateCcw,
  HelpCircle,
  ArrowRight,
  ShieldCheck,
  Building,
  AlertOctagon,
  Flame,
  BarChart3,
  Layers,
  Info,
  Lock,
} from 'lucide-react';

interface TimelineEvent {
  timeStr: string;
  hourOffset: number; // 0 to 64.5
  todayAction: {
    title: string;
    description: string;
    isFriction: boolean;
    status: 'pending' | 'in_progress' | 'settled' | 'break';
  };
  tokenisedAction: {
    title: string;
    description: string;
    isComplete: boolean;
    status: 'pending' | 'settled';
  };
}

export const WhyTab: React.FC = () => {
  const {
    shockBp,
    setShockBp,
    callAmount,
    openExplain,
    optimisationResult,
    isShockLocked,
    callTime,
    setCallTime,
  } = useScenario();

  const [currentHour, setCurrentHour] = useState<number>(64.5);
  const [isPlayingTimeline, setIsPlayingTimeline] = useState<boolean>(false);
  const [isStressModalOpen, setIsStressModalOpen] = useState<boolean>(false);

  // CSA Toggle: "Today: cash-only VM" (default) vs "Today: cash + gilts VM" (Requirement 16)
  const [todayCsaMode, setTodayCsaMode] = useState<'cash_only' | 'cash_and_gilts'>('cash_only');

  const todaySettleHours = 64.5;
  const forcedSaleDiscountPct = 0.02; // 2% forced sale discount on Monday liquidation

  // Traditional path liquidity cost (under cash-only VM or weekend gap)
  const todayLiquidityCost =
    callAmount * forcedSaleDiscountPct + callAmount * 0.0525 * (3 / 365);
  const todayExposureHours = (callAmount * todaySettleHours) / 1_000_000_000; // in £bn-hours
  const todayRecBreaks = 3;
  const tokenisedRecBreaks = 0;

  // Use the EXACT same optimiser calculations as HOW tab (Requirement 3)
  const hasShortfall = optimisationResult.hasShortfall;
  const shortfallAmount = optimisationResult.shortfall;
  const coveredFriday = optimisationResult.totalPostHaircutAllocated;

  // Tokenised metrics driven honestly by optimiser:
  // If shortfall exists, the shortfall amount cannot settle out-of-hours and incurs weekend drag
  const tokenisedExposureHours = hasShortfall
    ? (shortfallAmount * todaySettleHours + coveredFriday * 0.3) / 1_000_000_000
    : (callAmount * 0.3) / 1_000_000_000;

  const tokenisedLiquidityCost = hasShortfall
    ? shortfallAmount * forcedSaleDiscountPct + shortfallAmount * 0.0525 * (3 / 365)
    : 0;

  const tokenisedSettleLabel = hasShortfall
    ? `Partial Friday (${formatGbp(coveredFriday)}) + Shortfall (${formatGbp(shortfallAmount)})`
    : '18 minutes (Fri 17:48)';

  // Build summary of dynamic allocations from the optimiser
  const allocationSummaryText = optimisationResult.allocations.length > 0
    ? optimisationResult.allocations
        .map(a => `${a.assetName} (${formatGbp(a.postHaircutValue)})`)
        .join(' + ')
    : 'No eligible assets allocated';

  const timelineEvents: TimelineEvent[] = [
    {
      timeStr: 'Fri 17:30',
      hourOffset: 0,
      todayAction: {
        title: `Yield Shock (+${shockBp}bp) & Margin Call Issued`,
        description:
          todayCsaMode === 'cash_only'
            ? `Long gilt yields jump ${shockBp}bp. Meridian issues ${formatGbp(
                callAmount
              )} cash-only VM call under bilateral CSA terms. Northbank treasury notified.`
            : `Long gilt yields jump ${shockBp}bp. Meridian issues ${formatGbp(
                callAmount
              )} VM call under cash + gilts CSA. Northbank treasury notified.`,
        isFriction: false,
        status: 'pending',
      },
      tokenisedAction: {
        title: 'Exposure Calculated & Call Issued on DLT',
        description: `Smart contract derives MTM from shared oracle; issues automated cryptographic notice for ${formatGbp(
          callAmount
        )}.`,
        isComplete: false,
        status: 'pending',
      },
    },
    {
      timeStr: 'Fri 17:40',
      hourOffset: 0.17,
      todayAction: {
        title:
          todayCsaMode === 'cash_only'
            ? 'Dealing Cut-off Missed for MMF Redemption to Raise Cash'
            : 'CREST OTC Settlement Window Closed for Gilts',
        description:
          todayCsaMode === 'cash_only'
            ? 'T+0/T+1 MMF redemption cut-off was 13:00. Scheme cannot redeem MMF units for cash until Monday morning.'
            : 'CREST OTC transfer deadline passed. Bilateral physical gilt delivery cannot settle until Monday morning.',
        isFriction: true,
        status: 'in_progress',
      },
      tokenisedAction: {
        title: 'Eligibility & Cheapest-to-Deliver Optimised',
        description: hasShortfall
          ? `Algorithm allocates ${formatGbp(
              coveredFriday
            )} across available eligible assets. An honest shortfall of ${formatGbp(
              shortfallAmount
            )} is flagged for morning settlement.`
          : `Algorithm selects cheapest-to-deliver basket: ${allocationSummaryText}.`,
        isComplete: true,
        status: 'pending',
      },
    },
    {
      timeStr: 'Fri 17:48',
      hourOffset: 0.3,
      todayAction: {
        title:
          todayCsaMode === 'cash_only'
            ? 'Gilt Repo Desks Closed; Cannot Raise Cash'
            : 'Custodian Settlement Desks Closed for Weekend',
        description:
          todayCsaMode === 'cash_only'
            ? 'Dealer repo desks closed for the weekend. Northbank cannot finance physical gilts for cash — 2022 LDI mechanism.'
            : 'Bilateral dealer custody engines shut down for weekend batch processing. Transfers queued.',
        isFriction: true,
        status: 'in_progress',
      },
      tokenisedAction: {
        title: hasShortfall
          ? `Atomic Partial Settlement (${formatGbp(coveredFriday)})`
          : 'Atomic Settlement & Ownership Transfer (DvP)',
        description: hasShortfall
          ? `Custody locks ${formatGbp(
              coveredFriday
            )} units on ledger; legal title transferred to Meridian. Shortfall of ${formatGbp(
              shortfallAmount
            )} carried.`
          : 'Custody locks units on ledger; legal title transferred to Meridian. Settled at 17:48 UK time.',
        isComplete: true,
        status: 'settled',
      },
    },
    {
      timeStr: 'Sat - Sun',
      hourOffset: 36,
      todayAction: {
        title: 'Cash & Custody Rails Closed (CHAPS Shut)',
        description: `Meridian carries ${formatGbp(
          callAmount
        )} uncollateralised credit risk across the entire 60-hour weekend gap.`,
        isFriction: true,
        status: 'in_progress',
      },
      tokenisedAction: {
        title: hasShortfall
          ? `Partially Collateralised (${formatGbp(coveredFriday)} Covered)`
          : 'Fully Collateralised Throughout Weekend',
        description: hasShortfall
          ? `Meridian holds ${formatGbp(
              coveredFriday
            )} in segregated custody. Residual uncollateralised gap limited to ${formatGbp(
              shortfallAmount
            )}.`
          : 'Northbank assets earn yield in Meridian custody wallet with zero bilateral credit gap.',
        isComplete: true,
        status: 'settled',
      },
    },
    {
      timeStr: 'Mon 08:30',
      hourOffset: 63,
      todayAction: {
        title:
          todayCsaMode === 'cash_only'
            ? 'Forced Gilt Sale at 2% Market Discount to Raise Cash'
            : 'Manual Custodian Matching at Market Open',
        description:
          todayCsaMode === 'cash_only'
            ? 'Northbank forced to dump physical gilts into illiquid Monday open to raise cash for CHAPS transfer.'
            : 'Operations teams manually resolve SWIFT MT540/MT542 instruction queues at dealer desks.',
        isFriction: true,
        status: 'in_progress',
      },
      tokenisedAction: {
        title: hasShortfall
          ? `Shortfall Liquidation (${formatGbp(shortfallAmount)}) Settle`
          : 'Optional Gilt Substitution with Zero Haircut Drag',
        description: hasShortfall
          ? `Northbank settles residual ${formatGbp(
              shortfallAmount
            )} shortfall via traditional banking rails as markets open.`
          : 'Northbank can recall MMF units by atomically swapping in gilts if desired.',
        isComplete: true,
        status: 'settled',
      },
    },
    {
      timeStr: 'Mon 10:00',
      hourOffset: 64.5,
      todayAction: {
        title: 'CHAPS Wire Received; 3 Reconciliation Breaks',
        description: 'Settles 64.5 hours late. Custodian, fund admin, and dealer books show breaks.',
        isFriction: true,
        status: 'break',
      },
      tokenisedAction: {
        title: 'Continuous Triple-Entry Consensus Verified',
        description: 'Zero reconciliation breaks; transaction logged in immutable SHA-256 event chain.',
        isComplete: true,
        status: 'settled',
      },
    },
  ];

  // Play animation
  React.useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isPlayingTimeline) {
      interval = setInterval(() => {
        setCurrentHour(prev => {
          if (prev >= 64.5) {
            setIsPlayingTimeline(false);
            return 64.5;
          }
          return prev + 1.5;
        });
      }, 80);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isPlayingTimeline]);

  return (
    <div className="space-y-6 pb-12">
      {/* Tab one-line statement */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 sm:p-5 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <span className="text-[11px] font-mono uppercase tracking-wider text-amber-400 font-semibold flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              In One Line
            </span>
            <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
              Collateral is trapped by time, place and form. In stress, that turns a margin call into
              a forced sale.
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              When interest rate swaps move against a pension fund on Friday afternoon, traditional
              settlement mechanics force costly asset liquidations because payment and custody rails
              are closed.
            </p>
          </div>

          <button
            onClick={() =>
              openExplain({
                title: 'The Liquidity Trap in OTC Derivatives Margin Calls',
                category: 'concept',
                summary:
                  'How operational cut-offs and multi-day settlement cycles transform liquidity shocks into solvency risks.',
                details: {
                  shock: `+${shockBp} bp`,
                  callSize: formatGbp(callAmount),
                  weekendGap: '64.5 hours uncollateralised',
                },
              })
            }
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium self-start md:self-center transition shrink-0"
          >
            <HelpCircle className="w-4 h-4 text-amber-400" />
            <span>Explain the Mechanism</span>
          </button>
        </div>

        {/* Factual Context Box: 2022 UK Gilt / LDI Stress */}
        <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-start gap-2.5 text-xs text-slate-400">
          <AlertOctagon className="w-4 h-4 text-amber-400/90 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong className="text-slate-200 font-medium">Historical Market Context:</strong> The
            September 2022 UK gilt / LDI stress demonstrated this vulnerability at systemic scale.
            Defined benefit schemes held abundant high-grade assets (gilts and MMF units), but were
            unable to mobilise them out of hours to meet cash VM demands. This forced fire-sales into
            an illiquid market, precipitating Bank of England market-maker of last resort intervention.
          </p>
        </div>
      </div>

      {/* CALL TIME TOGGLE (Requirement 7) */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-cyan-400" />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-white uppercase font-mono tracking-wider">
                  Call Time & Clock Simulation
                </span>
                {isShockLocked && (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-amber-500/20 text-amber-300 border border-amber-500/40 inline-flex items-center gap-1">
                    <Lock className="w-3 h-3 text-amber-400" />
                    Locked (Call Issued)
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400">
                {callTime === 'friday'
                  ? 'Friday 17:30 BST (Default scenario). CHAPS closed; traditional settlement delayed until Monday.'
                  : 'Saturday 10:00 BST (Weekend call). Traditional rails cannot start until Monday; tokenised path settles identically.'}
              </p>
            </div>
          </div>

          {/* Toggle buttons */}
          <div className="inline-flex rounded-lg p-0.5 bg-slate-950 border border-slate-800 self-start sm:self-center">
            {isShockLocked ? (
              <div className="px-3 py-1.5 text-xs font-mono text-amber-300 flex items-center gap-1.5 font-bold">
                <Lock className="w-3 h-3 text-amber-400" />
                <span>{callTime === 'friday' ? 'Friday 17:30 BST' : 'Saturday 10:00 BST'}</span>
              </div>
            ) : (
              <>
                <button
                  onClick={() => setCallTime('friday')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
                    callTime === 'friday'
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Friday 17:30 (Default)
                </button>
                <button
                  onClick={() => setCallTime('saturday')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
                    callTime === 'saturday'
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Saturday 10:00
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* CSA MODEL TOGGLE BAR (Requirement 16) */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-amber-400" />
            <div>
              <span className="text-xs font-bold text-white uppercase font-mono tracking-wider">
                Baseline CSA Legal Terms & Eligibility Mode
              </span>
              <p className="text-[11px] text-slate-400">
                Compare traditional cash-only variation margin against broadened tokenised eligible collateral.
              </p>
            </div>
          </div>

          {/* Toggle buttons */}
          <div className="inline-flex rounded-lg p-0.5 bg-slate-950 border border-slate-800 self-start sm:self-center">
            <button
              onClick={() => setTodayCsaMode('cash_only')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
                todayCsaMode === 'cash_only'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Today: Cash-Only VM (Default)
            </button>
            <button
              onClick={() => setTodayCsaMode('cash_and_gilts')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
                todayCsaMode === 'cash_and_gilts'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Today: Cash + Gilts VM
            </button>
          </div>
        </div>

        {/* Framing callout note */}
        <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800/80 text-xs text-slate-300 space-y-1.5">
          <div className="flex items-center gap-1.5 text-amber-400 font-semibold text-[11px] font-mono">
            <Info className="w-3.5 h-3.5" />
            <span>Active Industry & Policy Framing:</span>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-400">
            {todayCsaMode === 'cash_only' ? (
              <>
                <strong className="text-slate-200">Under cash-only VM:</strong> Northbank's CSA requires physical cash for variation margin. Because CHAPS closes on Friday afternoon and MMF redemption cut-offs have passed, Northbank is trapped: it must sell or repo gilts into an illiquid Monday open (the 2022 LDI crisis dynamic). The tokenised path broadens the eligibility schedule to include tokenised MMF units and gilts settling atomically.
              </>
            ) : (
              <>
                <strong className="text-slate-200">Under cash + gilts VM:</strong> While traditional gilts are eligible on paper, CREST and custodian OTC transfer rails shut for the weekend on Friday afternoon. Physical delivery remains pending until Monday morning, leaving Meridian carrying uncollateralised credit risk.
              </>
            )}
          </p>
          <p className="text-[10px] text-amber-400/90 font-mono italic">
            *Note: Broadening eligible collateral for variation margin (VM) to tokenised MMF units and sovereign debt is an active industry and regulatory policy discussion under ISDA, BoE Digital Securities Sandbox, and CPMI-IOSCO frameworks.
          </p>
        </div>
      </div>

      {/* KPI Cards: Today vs Tokenised */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold">
              Operational & Economic KPIs ({formatGbp(callAmount)} VM Call · +{shockBp}bp)
            </h3>
            <span className="text-[10px] text-slate-500 font-mono hidden md:inline">
              · Illustrative — not market data
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsStressModalOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-mono font-semibold transition shadow-sm"
              title="Compare 20bp, 40bp, and 80bp shocks side by side"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Run 3 shocks (20 / 40 / 80 bp)</span>
            </button>
            <span className="text-[11px] text-slate-500 font-mono hidden sm:inline">
              Dynamic at +{shockBp}bp
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {/* KPI 1: Settlement Time */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span className="font-medium">Time to Settle</span>
              <Clock className="w-4 h-4 text-slate-400" />
            </div>
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-slate-400">Traditional:</span>
                <span className="text-base font-bold text-rose-400 font-mono">
                  {todaySettleHours} hours
                </span>
              </div>
              <div className="flex items-baseline justify-between border-t border-slate-800 pt-1.5">
                <span className="text-xs text-slate-400">Tokenised:</span>
                <span
                  className={`text-sm sm:text-base font-bold font-mono ${
                    hasShortfall ? 'text-amber-400' : 'text-emerald-400'
                  }`}
                >
                  {hasShortfall ? 'Partial (Fri) + Mon' : '18 minutes'}
                </span>
              </div>
            </div>
            <div className="mt-3 text-[11px] text-slate-400 bg-slate-950/60 p-1.5 rounded border border-slate-800/80">
              {hasShortfall ? (
                <span className="text-amber-400 font-medium">
                  {formatGbp(coveredFriday)} settled Friday; {formatGbp(shortfallAmount)} Monday
                </span>
              ) : (
                <span className="text-emerald-400 font-medium">
                  99.5% reduction in settlement latency
                </span>
              )}
            </div>
          </div>

          {/* KPI 2: Liquidity Cost */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span className="font-medium">Liquidity Friction Cost</span>
              <TrendingDown className="w-4 h-4 text-slate-400" />
            </div>
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-slate-400">Traditional:</span>
                <span className="text-base font-bold text-rose-400 font-mono">
                  {formatGbp(todayLiquidityCost)}
                </span>
              </div>
              <div className="flex items-baseline justify-between border-t border-slate-800 pt-1.5">
                <span className="text-xs text-slate-400">Tokenised:</span>
                <span
                  className={`text-base font-bold font-mono ${
                    hasShortfall ? 'text-amber-400' : 'text-emerald-400'
                  }`}
                >
                  {formatGbp(tokenisedLiquidityCost)}
                </span>
              </div>
            </div>
            <div className="mt-3 text-[11px] text-slate-400 bg-slate-950/60 p-1.5 rounded border border-slate-800/80">
              {hasShortfall ? (
                <span className="text-amber-400 font-medium">
                  Shortfall incurs £{(tokenisedLiquidityCost / 1_000_000).toFixed(2)}m Monday cost
                </span>
              ) : (
                <span>Forced discount + weekend bridge eliminated</span>
              )}
            </div>
          </div>

          {/* KPI 3: Exposure-Hours */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span className="font-medium">Uncollateralised Exposure</span>
              <AlertTriangle className="w-4 h-4 text-slate-400" />
            </div>
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-slate-400">Traditional:</span>
                <span className="text-base font-bold text-rose-400 font-mono">
                  £{todayExposureHours.toFixed(1)}bn-hrs
                </span>
              </div>
              <div className="flex items-baseline justify-between border-t border-slate-800 pt-1.5">
                <span className="text-xs text-slate-400">Tokenised:</span>
                <span
                  className={`text-base font-bold font-mono ${
                    hasShortfall ? 'text-amber-400' : 'text-emerald-400'
                  }`}
                >
                  {hasShortfall
                    ? `£${tokenisedExposureHours.toFixed(2)}bn-hrs`
                    : `£${(tokenisedExposureHours * 1000).toFixed(0)}m-hrs`}
                </span>
              </div>
            </div>
            <div className="mt-3 text-[11px] text-slate-400 bg-slate-950/60 p-1.5 rounded border border-slate-800/80">
              {hasShortfall ? (
                <span className="text-amber-400 font-medium">
                  Residual {formatGbp(shortfallAmount)} uncollateralised gap
                </span>
              ) : (
                <span>Eliminates bilateral counterparty gap</span>
              )}
            </div>
          </div>

          {/* KPI 4: Reconciliation Breaks */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span className="font-medium">Reconciliation Breaks</span>
              <ShieldCheck className="w-4 h-4 text-slate-400" />
            </div>
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-slate-400">Traditional:</span>
                <span className="text-base font-bold text-rose-400 font-mono">
                  {todayRecBreaks} breaks (3-way)
                </span>
              </div>
              <div className="flex items-baseline justify-between border-t border-slate-800 pt-1.5">
                <span className="text-xs text-slate-400">Tokenised:</span>
                <span className="text-lg font-bold text-emerald-400 font-mono">
                  {tokenisedRecBreaks} breaks
                </span>
              </div>
            </div>
            <div className="mt-3 text-[11px] text-slate-400 bg-slate-950/60 p-1.5 rounded border border-slate-800/80">
              Deterministic single source of truth
            </div>
          </div>
        </div>
      </div>

      {/* Side-by-Side Race Timeline */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
              <span>Today vs Tokenised Race: The Out-of-Hours Timeline</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Simulating Friday 17:30 UK market shock through Monday 10:00 banking open ({todayCsaMode === 'cash_only' ? 'Cash-Only VM' : 'Cash + Gilts VM'})
            </p>
          </div>

          {/* Timeline Animation Controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (currentHour >= 64.5) setCurrentHour(0);
                setIsPlayingTimeline(prev => !prev);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-medium transition"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{isPlayingTimeline ? 'Pause' : 'Play Race'}</span>
            </button>
            <button
              onClick={() => {
                setIsPlayingTimeline(false);
                setCurrentHour(0);
              }}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
              title="Reset scrubber to Friday 17:30"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                setIsPlayingTimeline(false);
                setCurrentHour(64.5);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs transition"
            >
              Full Monday
            </button>
          </div>
        </div>

        {/* Interactive scrubber */}
        <div className="space-y-1 bg-slate-950 p-3 rounded-lg border border-slate-800">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-amber-400 font-semibold">
              Scrubber Position: +{currentHour.toFixed(1)} hours (
              {currentHour < 0.5
                ? 'Friday 17:30'
                : currentHour < 1
                ? 'Friday 18:00'
                : currentHour < 24
                ? 'Friday Night'
                : currentHour < 48
                ? 'Weekend Buffer'
                : currentHour < 63
                ? 'Monday 08:00'
                : 'Monday 10:00'}
              )
            </span>
            <span className="text-slate-400">Total window: 64.5 hours</span>
          </div>
          <input
            type="range"
            min="0"
            max="64.5"
            step="0.5"
            value={currentHour}
            onChange={e => {
              setIsPlayingTimeline(false);
              setCurrentHour(Number(e.target.value));
            }}
            className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
          />
          <div className="flex justify-between text-[10px] text-slate-400 font-mono pt-1">
            <span>Fri 17:30 (Shock)</span>
            <span>Fri 17:48 (Tokenised Settles)</span>
            <span>Sat / Sun (Rails Closed)</span>
            <span>Mon 08:30 (Forced Sale / Open)</span>
            <span>Mon 10:00 (Today Settles)</span>
          </div>
        </div>

        {/* Side-by-side comparison grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          {/* Left Column: TODAY PATH */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                <h4 className="font-bold text-slate-200 text-sm">
                  TODAY · Traditional Rail Friction
                </h4>
              </div>
              <span className="font-mono text-xs text-rose-400 font-semibold">
                {todayCsaMode === 'cash_only' ? 'Cash-Only VM' : 'Cash + Gilts VM'}
              </span>
            </div>

            <div className="space-y-3">
              {timelineEvents.map((evt, idx) => {
                const isReached = currentHour >= evt.hourOffset;

                return (
                  <div
                    key={idx}
                    className={`p-3 rounded-lg border text-xs transition ${
                      isReached
                        ? evt.todayAction.isFriction
                          ? 'bg-rose-950/20 border-rose-900/50 text-slate-300'
                          : 'bg-slate-900 border-slate-800 text-slate-300'
                        : 'bg-slate-950/40 border-slate-900 text-slate-400 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono text-[11px] mb-1">
                      <span className="text-rose-300 font-semibold">{evt.timeStr}</span>
                      {isReached && (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] uppercase ${
                            evt.todayAction.isFriction
                              ? 'bg-rose-900/40 text-rose-300 border border-rose-800/40'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {evt.todayAction.status}
                        </span>
                      )}
                    </div>
                    <div className="font-semibold text-slate-200">{evt.todayAction.title}</div>
                    <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                      {evt.todayAction.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: TOKENISED PATH */}
          <div className="bg-slate-950/70 border border-emerald-900/40 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-emerald-900/50">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <h4 className="font-bold text-emerald-300 text-sm">
                  TOKENISED · 24/7 DLT Rail Mobility
                </h4>
              </div>
              <span className="font-mono text-xs text-emerald-400 font-semibold">
                {hasShortfall ? 'Partial Fri + Mon Shortfall' : 'T+0 Atomic'}
              </span>
            </div>

            <div className="space-y-3">
              {timelineEvents.map((evt, idx) => {
                const isReached = currentHour >= evt.hourOffset;
                const isAlreadySettledOnDLT = evt.hourOffset >= 0.3; // settles at Fri 17:48

                return (
                  <div
                    key={idx}
                    className={`p-3 rounded-lg border text-xs transition ${
                      isReached
                        ? isAlreadySettledOnDLT
                          ? 'bg-emerald-950/20 border-emerald-800/40 text-slate-300'
                          : 'bg-slate-900 border-slate-800 text-slate-300'
                        : 'bg-slate-950/40 border-slate-900 text-slate-400 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono text-[11px] mb-1">
                      <span className="text-emerald-400 font-semibold">{evt.timeStr}</span>
                      {isReached && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] uppercase bg-emerald-900/40 text-emerald-300 border border-emerald-800/40 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                          {isAlreadySettledOnDLT
                            ? hasShortfall
                              ? 'Partial Settled'
                              : 'Settled & Reconciled'
                            : 'In Progress'}
                        </span>
                      )}
                    </div>
                    <div className="font-semibold text-slate-100">{evt.tokenisedAction.title}</div>
                    <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                      {evt.tokenisedAction.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Stress Comparison Modal */}
      <StressComparisonModal
        isOpen={isStressModalOpen}
        onClose={() => setIsStressModalOpen(false)}
        onSelectShock={bp => setShockBp(bp)}
      />
    </div>
  );
};
