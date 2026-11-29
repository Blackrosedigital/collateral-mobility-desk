import React, { useState } from 'react';
import { useScenario } from '../../context/ScenarioContext';
import { formatGbp, formatPercent } from '../../lib/optimiser';
import { LegalBanner } from '../LegalBanner';
import { RoleSummaryPanel } from '../RoleSummaryPanel';
import { PARTIES } from '../../lib/constants';
import { formatEventTime, formatEventDateTimeUk } from '../../lib/ledgerEngine';
import {
  Workflow,
  Play,
  Pause,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Scale,
  Shield,
  ShieldAlert,
  ArrowLeftRight,
  Database,
  Lock,
  Cpu,
  RefreshCw,
  Layers,
  Sparkles,
  FileCheck,
  Check,
  AlertTriangle,
  Building2,
  Landmark,
  Sliders,
  Radio,
} from 'lucide-react';
import { CdmStepViewPanel } from '../CdmStepViewPanel';

export const HowTab: React.FC = () => {
  const {
    currentStepIndex,
    currentStep,
    isAutoPlaying,
    toggleAutoPlay,
    runNextStep,
    goToStep,
    resetScenario,
    isDisputed,
    disputedSharePct,
    setDisputedSharePct,
    disputedAmount,
    undisputedAmount,
    raiseDispute,
    canRaiseDispute,
    isSubstituted,
    substitutionDetail,
    executeSubstitution,
    operatorPaused,
    toggleOperatorPause,
    smartChecks,
    optimisationResult,
    callAmount,
    ledger,
    isVerifyingLedger,
    ledgerIntegrity,
    verifyLedger,
    openExplain,
    viewAs,
    currentRole,
    currentStepCdmObject,
    cdmViolations,
  } = useScenario();

  // Step definitions with actor and detailed metadata per 2016 ISDA English Law VM CSA
  const stepsMetadata = [
    {
      key: 'EXPOSURE_CALCULATED',
      title: '1. Exposure Calculated',
      actor: PARTIES.meridian.name,
      actorRole: 'Calculation Agent under ISDA Master',
      dataNeeded: 'Bilateral Swap MTM, Gilt Curve Mark, DV01 (£4.5m/bp)',
      smartContractChecks: 'Oracle feed signature verification & curve bounds test',
      whatCanGoWrong: 'Disputed market data feed; unvalidated pricing oracle failure',
      ledgerEvent: 'ExposureCalculated',
    },
    {
      key: 'CALL_ISSUED',
      title: '2. Call Issued',
      actor: PARTIES.meridian.name,
      actorRole: 'Secured Party / Dealer',
      dataNeeded: 'ISDA Master Agreement ID, 2016 English Law VM CSA terms, Notice timestamp',
      smartContractChecks: 'Paragraph 2 MTA threshold (£500,000) and Rounding (£10,000) validation',
      whatCanGoWrong: 'Notice sent to inactive wallet or outside contractual cut-off',
      ledgerEvent: 'MarginCallIssued',
    },
    {
      key: 'CALL_AGREED',
      title: isDisputed ? '3. Undisputed Call Agreed' : '3. Call Agreed',
      actor: PARTIES.northbank.name,
      actorRole: 'Pledgor / Buy-Side LDI Scheme',
      dataNeeded: 'Independent shadow valuation model comparison',
      smartContractChecks: 'Dual-party agreement consensus or Paragraph 4 dispute fork',
      whatCanGoWrong: 'Valuation discrepancy exceeding tolerance leading to dispute',
      ledgerEvent: isDisputed ? 'MarginCallDisputed' : 'MarginCallAgreed',
    },
    {
      key: 'COLLATERAL_SELECTED',
      title: '4. Collateral Selected',
      actor: PARTIES.northbank.name,
      actorRole: 'Pledgor Treasury & Optimiser Engine',
      dataNeeded: 'Real-time wallet balances, CSA eligibility schedule, Haircuts',
      smartContractChecks: 'Paragraph 11 schedule match; 50% MMF concentration cap respected',
      whatCanGoWrong: 'Insufficient eligible collateral; breach of concentration limit',
      ledgerEvent: 'CollateralBasketOptimised',
    },
    {
      key: 'INSTRUCTION_SIGNED',
      title: '5. Instruction Signed',
      actor: `${PARTIES.northbank.shortName} & ${PARTIES.meridian.shortName}`,
      actorRole: 'Dual Signatories (Pledgor & Secured Party)',
      dataNeeded: 'Cryptographic ECDSA / Ed25519 dual-key authorization',
      smartContractChecks: 'Signature validity, nonce replay prevention, wallet balance lock',
      whatCanGoWrong: 'Key compromise; timeout on counterparty secondary signature',
      ledgerEvent: 'CollateralTransferInstructed',
    },
    {
      key: 'SETTLED_ATOMIC',
      title: isDisputed ? '6. Undisputed Settled Atomic' : '6. Settled Atomic',
      actor: PARTIES.harbour.name,
      actorRole: 'Custodian & DLT Consensus Engine',
      dataNeeded: 'Atomic transfer instruction & token burning/minting state',
      smartContractChecks: 'Simultaneous transfer-versus-pledge; zero partial execution',
      whatCanGoWrong: 'Ledger consensus fork; custodian omnibus ledger mismatch',
      ledgerEvent: isDisputed ? 'UndisputedMarginSettled' : 'TransferSettled',
    },
    {
      key: 'RECONCILED',
      title: '7. Reconciled',
      actor: PARTIES.ledger.name,
      actorRole: 'Shared DLT Financial Market Infrastructure',
      dataNeeded: 'Final block header hash & internal treasury event ingestion',
      smartContractChecks: 'Deterministic state consensus: 0 breaks across all 3 parties',
      whatCanGoWrong: 'Downstream internal legacy books & records ingestion delay',
      ledgerEvent: 'ReconciliationCompleted',
    },
  ];

  const activeStepMeta = stepsMetadata[currentStepIndex] || stepsMetadata[0];
  const allChecksPassed = smartChecks.every(c => c.status === 'pass' || c.status === 'pending');

  return (
    <div className="space-y-6 pb-12">
      {/* Tab 3 In One Line Banner */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 sm:p-5 relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <span className="text-[11px] font-mono uppercase tracking-wider text-amber-400 font-semibold flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              In One Line
            </span>
            <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
              A deterministic smart contract executes eligibility, valuation, dual-authorisation,
              and atomic settlement on an immutable shared ledger.
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Step through the Friday 17:30 margin call lifecycle end to end under the 2016 ISDA
              Credit Support Annex for Variation Margin (VM) — English law, title transfer.
            </p>
          </div>

          <button
            onClick={() =>
              openExplain({
                title: 'The Out-of-Hours DLT Operating Model',
                category: 'step',
                summary:
                  'How the deterministic state machine coordinates buy-side, dealer, custodian, and consensus nodes during weekend margin events.',
                details: {
                  currentState: currentStep,
                  checksPassed: `${smartChecks.filter(c => c.status === 'pass').length} of ${smartChecks.length}`,
                  settlementMode: 'Simultaneous DvP Atomic Settlement',
                },
              })
            }
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium self-start md:self-center transition shrink-0"
          >
            <HelpCircle className="w-4 h-4 text-amber-400" />
            <span>Explain Operating Architecture</span>
          </button>
        </div>
      </div>

      {/* Legal & Governance Banner */}
      <LegalBanner />

      {/* Role-Based Summary Panel (Requirement 3: Replacing two-party card with 5-seat panel) */}
      <RoleSummaryPanel />

      {/* STATE MACHINE STEPPER & CONTROLS */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        {/* Top Controls Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Workflow className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white">
                Margin Call State Machine Lifecycle
              </h3>
              <span className="text-[11px] text-slate-400 font-mono">
                Current State: <strong className="text-amber-400">{currentStep}</strong> (Step{' '}
                {currentStepIndex + 1} of 7)
              </span>
            </div>
          </div>

          {/* Action buttons (Requirement 4: Hidden for Supervisor with Read-only chip) */}
          <div className="flex flex-wrap items-center gap-2">
            {currentRole === 'supervisor' ? (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-950/80 text-blue-300 border border-blue-800 text-xs font-mono">
                <Radio className="w-3.5 h-3.5 text-blue-400 animate-pulse" />
                <span>Read-only observer — operational controls disabled</span>
              </div>
            ) : (
              <>
                <button
                  onClick={runNextStep}
                  disabled={currentStepIndex >= 6 || operatorPaused || cdmViolations.length > 0}
                  title={cdmViolations.length > 0 ? 'Fix CDM schedule violations first' : undefined}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <span>Run Next Step</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={toggleAutoPlay}
                  disabled={operatorPaused || cdmViolations.length > 0}
                  title={cdmViolations.length > 0 ? 'Fix CDM schedule violations first' : undefined}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed ${
                    isAutoPlaying
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 animate-pulse'
                      : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                  }`}
                >
                  {isAutoPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>Pause Auto</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>Auto-Play</span>
                    </>
                  )}
                </button>

                {/* Operator Pause / Kill Switch */}
                <button
                  onClick={toggleOperatorPause}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition ${
                    operatorPaused
                      ? 'bg-rose-950 text-rose-300 border-rose-600 animate-pulse'
                      : 'bg-slate-800 hover:bg-rose-950/40 text-slate-300 hover:text-rose-300 border-slate-700'
                  }`}
                  title="Manual emergency override kill switch"
                >
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                  <span>{operatorPaused ? 'Resume Settlement' : 'Operator Pause'}</span>
                </button>

                {/* Raise Dispute button (Requirement 6: only allow at CALL_ISSUED step 1) */}
                <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
                  <button
                    onClick={raiseDispute}
                    disabled={!canRaiseDispute}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-800 hover:bg-amber-950/50 text-slate-300 hover:text-amber-300 border border-slate-700 text-xs transition disabled:opacity-40"
                    title={
                      canRaiseDispute
                        ? 'Raise Paragraph 4 dispute on MTM valuation; settle undisputed portion immediately'
                        : 'Dispute only permissible at CALL_ISSUED step'
                    }
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                    <span>{isDisputed ? 'Disputed' : 'Raise Dispute'}</span>
                  </button>
                  {/* Disputed share input (default 12%) */}
                  <div className="flex items-center gap-1 px-1.5 text-[11px] font-mono text-slate-400">
                    <span>Dispute:</span>
                    <input
                      type="number"
                      min="5"
                      max="50"
                      step="1"
                      disabled={isDisputed || currentStepIndex > 1}
                      value={disputedSharePct}
                      onChange={e =>
                        setDisputedSharePct(Math.max(1, Math.min(50, Number(e.target.value))))
                      }
                      className="w-12 bg-slate-900 border border-slate-700 rounded px-1 py-0.5 text-center text-amber-400 font-bold"
                    />
                    <span>%</span>
                  </div>
                </div>

                {/* Substitution button (Requirement 8: available after settlement) */}
                <button
                  onClick={executeSubstitution}
                  disabled={currentStepIndex < 5 || isSubstituted}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-cyan-950/40 text-slate-300 hover:text-cyan-300 border border-slate-700 text-xs transition disabled:opacity-40"
                  title="Post-settlement: Substitute Gilts for MMF Units atomically with 0ms gap"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{isSubstituted ? 'Substituted' : 'Substitute (Gilt/MMF)'}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Stepper Horizontal Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5 pt-1">
          {stepsMetadata.map((step, idx) => {
            const isCompleted = currentStepIndex > idx;
            const isCurrent = currentStepIndex === idx;

            return (
              <div
                key={step.key}
                onClick={() => goToStep(idx)}
                className={`cursor-pointer p-2.5 rounded-lg border text-left transition flex flex-col justify-between ${
                  isCurrent
                    ? 'bg-amber-500/10 border-amber-500/60 ring-1 ring-amber-500/30 text-white'
                    : isCompleted
                    ? 'bg-emerald-950/20 border-emerald-900/50 text-slate-300'
                    : 'bg-slate-950/40 border-slate-800/80 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                  <span className="font-bold">Step {idx + 1}</span>
                  {isCompleted ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  ) : isCurrent ? (
                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                  ) : (
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-700" />
                  )}
                </div>
                <div className="text-xs font-semibold leading-tight line-clamp-2">
                  {step.title.replace(/^\d+\.\s*/, '')}
                </div>
              </div>
            );
          })}
        </div>

        {/* ACTIVE STEP DEEP-DIVE CARD */}
        <div className="bg-slate-950 p-4 rounded-xl border border-slate-800/90 space-y-3 mt-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono uppercase tracking-wider text-amber-400 font-bold">
                Step {currentStepIndex + 1} Specification:
              </span>
              <span className="text-white font-bold text-sm">{activeStepMeta.title}</span>
            </div>

            <button
              onClick={() =>
                openExplain({
                  title: activeStepMeta.title,
                  category: 'step',
                  summary: activeStepMeta.smartContractChecks,
                  details: {
                    actor: activeStepMeta.actor,
                    role: activeStepMeta.actorRole,
                    eventLogged: activeStepMeta.ledgerEvent,
                  },
                })
              }
              className="flex items-center gap-1 text-xs text-slate-400 hover:text-amber-300 transition"
            >
              <HelpCircle className="w-3.5 h-3.5 text-amber-400" />
              <span>Explain Step</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="bg-slate-900/80 p-2.5 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-mono text-[10px] uppercase block mb-1">
                Primary Actor & Protocol Role
              </span>
              <div className="font-semibold text-slate-200">{activeStepMeta.actor}</div>
              <p className="text-slate-400 text-[11px] mt-0.5">{activeStepMeta.actorRole}</p>
            </div>

            <div className="bg-slate-900/80 p-2.5 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-mono text-[10px] uppercase block mb-1">
                Inputs & Data Needed
              </span>
              <p className="text-slate-300 text-[11px] leading-relaxed">
                {activeStepMeta.dataNeeded}
              </p>
            </div>

            <div className="bg-slate-900/80 p-2.5 rounded-lg border border-slate-800">
              <span className="text-slate-400 font-mono text-[10px] uppercase block mb-1">
                Smart Contract Rules Enforced
              </span>
              <p className="text-emerald-400 text-[11px] font-mono leading-relaxed">
                {activeStepMeta.smartContractChecks}
              </p>
            </div>

            <div className="bg-slate-900/80 p-2.5 rounded-lg border border-rose-950/60">
              <span className="text-rose-400 font-mono text-[10px] uppercase block mb-1">
                Operational Risk / Failure Mode
              </span>
              <p className="text-rose-200/90 text-[11px] leading-relaxed">
                {activeStepMeta.whatCanGoWrong}
              </p>
            </div>
          </div>

          {/* CDM View Panel (Requirement 5) */}
          <div className="pt-2 border-t border-slate-800/80">
            <CdmStepViewPanel
              cdmType={currentStepCdmObject?.cdmType || 'MarginCallObject'}
              cdmObject={currentStepCdmObject?.value || {}}
              cdmHash={currentStepCdmObject?.cdmHash}
            />
          </div>
        </div>
      </div>

      {/* DISPUTE STATUS CARD (IF DISPUTED) */}
      {isDisputed && (
        <div className="bg-amber-950/40 border border-amber-500/50 rounded-xl p-4 space-y-2 animate-fadeIn">
          <div className="flex items-center justify-between text-xs font-mono text-amber-400 font-bold">
            <span className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              <span>ISDA VM CSA Paragraph 4 Dispute Protocol Active</span>
            </span>
            <span>Disputed: {formatGbp(disputedAmount)} ({disputedSharePct}%)</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Northbank has disputed a 4bp curve valuation spread on £3bn IRS notional. Under{' '}
            <strong className="text-white">2016 ISDA English Law VM CSA Paragraph 4</strong>, the
            undisputed amount of <strong className="text-emerald-400">{formatGbp(undisputedAmount)}</strong>{' '}
            settles immediately on-ledger, avoiding technical failure-to-pay default. The remaining{' '}
            <strong className="text-amber-300">{formatGbp(disputedAmount)}</strong> is logged as an open
            reconciliation item for Monday morning valuation agent resolution.
          </p>
        </div>
      )}

      {/* BEFORE / AFTER SUBSTITUTION BASKET CARD (Requirement 8) */}
      {isSubstituted && substitutionDetail && (
        <div className="bg-cyan-950/30 border border-cyan-500/50 rounded-xl p-4 sm:p-5 space-y-3 animate-fadeIn">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-cyan-800/50">
            <div className="flex items-center gap-2">
              <ArrowLeftRight className="w-4 h-4 text-cyan-400" />
              <h4 className="text-sm font-bold text-white">
                Atomic Collateral Substitution Verified (Before vs After)
              </h4>
            </div>
            <span className="text-xs font-mono text-emerald-400 bg-emerald-950 px-2 py-0.5 rounded border border-emerald-800">
              0ms Coverage Gap · 100% Margin Maintained
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {/* Before Basket */}
            <div className="bg-slate-950/80 p-3 rounded-lg border border-slate-800 space-y-2">
              <div className="font-mono text-slate-400 font-bold uppercase text-[11px] pb-1 border-b border-slate-800 flex justify-between">
                <span>Before Substitution</span>
                <span className="text-slate-300">{formatGbp(optimisationResult.roundedCallTarget)}</span>
              </div>
              <ul className="space-y-1 font-sans">
                {substitutionDetail.beforeBasket.map((b, i) => (
                  <li key={i} className="flex justify-between text-slate-300">
                    <span>{b.assetName}</span>
                    <span className="font-mono">{formatGbp(b.postHaircutValue)}</span>
                  </li>
                ))}
              </ul>
              <div className="pt-1 text-[10px] text-amber-400 font-mono">
                Held: £75.0m MMF Units (Yield-bearing cash proxy)
              </div>
            </div>

            {/* After Basket */}
            <div className="bg-slate-950/80 p-3 rounded-lg border border-cyan-900/60 space-y-2">
              <div className="font-mono text-cyan-300 font-bold uppercase text-[11px] pb-1 border-b border-cyan-800/40 flex justify-between">
                <span>After Atomic Substitution</span>
                <span className="text-emerald-400">{formatGbp(substitutionDetail.totalPostHaircutAfter)}</span>
              </div>
              <ul className="space-y-1 font-sans">
                {substitutionDetail.afterBasket.map((b, i) => (
                  <li key={i} className="flex justify-between text-slate-300">
                    <span>{b.assetName}</span>
                    <span className="font-mono text-emerald-400">{formatGbp(b.postHaircutValue)}</span>
                  </li>
                ))}
              </ul>
              <div className="pt-1 text-[10px] text-emerald-400 font-mono">
                Recalled: £50.0m MMF for pension payments · Pledged: £50.0m UK Gilt 2033 (2% haircut)
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: COLLATERAL OPTIMISER & CHECKS CHIPS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 7 Columns: Collateral Optimiser Basket */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm sm:text-base font-bold text-white">
                  Collateral Optimiser (Cheapest-to-Deliver Allocation)
                </h3>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Target: {formatGbp(optimisationResult.roundedCallTarget)} (rounded to £10k per CSA)
              </p>
            </div>

            <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-emerald-950 text-emerald-300 border border-emerald-800">
              Cash Preserved (£50m)
            </span>
          </div>

          {/* Allocation summary cards */}
          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
              <span className="text-slate-400 font-mono text-[10px] uppercase block">
                Total Target
              </span>
              <span className="text-sm font-mono font-bold text-white">
                {formatGbp(optimisationResult.roundedCallTarget)}
              </span>
            </div>
            <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
              <span className="text-slate-400 font-mono text-[10px] uppercase block">
                Nominal Delivered
              </span>
              <span className="text-sm font-mono font-bold text-slate-200">
                {formatGbp(optimisationResult.totalNominalAllocated)}
              </span>
            </div>
            <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
              <span className="text-slate-400 font-mono text-[10px] uppercase block">
                Post-Haircut Value
              </span>
              <span className="text-sm font-mono font-bold text-emerald-400">
                {formatGbp(optimisationResult.totalPostHaircutAllocated)}
              </span>
            </div>
          </div>

          {/* Allocation Breakdown Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px] uppercase bg-slate-950/40">
                  <th className="py-2 px-2.5 font-semibold">Allocated Asset</th>
                  <th className="py-2 px-2.5 font-semibold text-right">Nominal</th>
                  <th className="py-2 px-2.5 font-semibold text-center">Haircut</th>
                  <th className="py-2 px-2.5 font-semibold text-right">Post-Haircut Value</th>
                  <th className="py-2 px-2.5 font-semibold text-right">Share of Call</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-sans">
                {optimisationResult.allocations.map(alloc => (
                  <tr key={alloc.assetId} className="hover:bg-slate-800/30">
                    <td className="py-2.5 px-2.5">
                      <div className="font-semibold text-slate-200">{alloc.assetName}</div>
                      <div className="text-[10px] font-mono text-emerald-400">
                        {alloc.form === 'tokenised' ? 'On-Ledger DLT Units' : 'CREST Depository'}
                      </div>
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono text-slate-200">
                      {formatGbp(alloc.nominalAllocated)}
                    </td>
                    <td className="py-2.5 px-2.5 text-center font-mono text-amber-300">
                      {alloc.haircutPercent.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono font-semibold text-emerald-400">
                      {formatGbp(alloc.postHaircutValue)}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono text-slate-400">
                      {alloc.shareOfCallPercent.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Warnings & Notes */}
          {optimisationResult.warnings.length > 0 && (
            <div className="p-2.5 rounded bg-slate-950 border border-amber-900/40 text-xs text-amber-300/90 font-mono space-y-1">
              {optimisationResult.warnings.map((w, idx) => (
                <div key={idx} className="flex items-start gap-1.5">
                  <span className="text-amber-400">ℹ</span>
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right 5 Columns: Smart Contract Validation Checks */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <FileCheck className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm sm:text-base font-bold text-white">
                Deterministic Smart Contract Checks
              </h3>
            </div>
            <span
              className={`px-2 py-0.5 rounded text-[11px] font-mono font-semibold ${
                allChecksPassed
                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                  : 'bg-rose-950 text-rose-300 border border-rose-800'
              }`}
            >
              {allChecksPassed ? '7/7 Valid' : 'Check Failure'}
            </span>
          </div>

          <div className="space-y-2">
            {smartChecks.map(check => {
              return (
                <div
                  key={check.id}
                  onClick={() =>
                    openExplain({
                      title: check.label,
                      category: 'check',
                      summary: check.description,
                      details: {
                        reported: check.valueReported,
                        required: check.thresholdExpected,
                        status: check.status,
                      },
                    })
                  }
                  className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 hover:border-slate-700 cursor-pointer transition text-xs flex items-start justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-200">{check.label}</span>
                      <span className="text-[10px] text-slate-500 font-mono hidden sm:inline">
                        (Click to explain)
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-tight">
                      {check.description}
                    </p>
                    <div className="text-[10px] font-mono text-slate-400 pt-0.5">
                      Value: <span className="text-slate-300">{check.valueReported}</span>
                    </div>
                  </div>

                  {/* Status chip */}
                  <div className="shrink-0 pt-0.5">
                    {check.status === 'pass' && (
                      <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 text-[10px] font-mono font-bold flex items-center gap-1">
                        <Check className="w-3 h-3 text-emerald-400" />
                        PASS
                      </span>
                    )}
                    {check.status === 'fail' && (
                      <span className="px-2 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-800 text-[10px] font-mono font-bold flex items-center gap-1">
                        <AlertCircle className="w-3 h-3 text-rose-400" />
                        FAIL
                      </span>
                    )}
                    {check.status === 'pending' && (
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700 text-[10px] font-mono font-bold">
                        PENDING
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* SECTION 3: IMMUTABLE HASH-CHAINED LEDGER EVENT LOG */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm sm:text-base font-bold text-white">
                Simulated Append-Only Hash-Chained Shared Ledger
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-0.5 font-mono">
              SHA-256 Hash Chain · CDM-aligned subset — FINOS CDM (commit 9e03694, Oct 2026) · Simulated Clock (UK Time)
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={verifyLedger}
              disabled={isVerifyingLedger}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-950 hover:bg-emerald-900 text-emerald-300 border border-emerald-800 text-xs font-semibold font-mono transition"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isVerifyingLedger ? 'animate-spin' : ''}`}
              />
              <span>Verify chain</span>
            </button>
          </div>
        </div>

        {/* Verification banner if verified */}
        {ledgerIntegrity && (
          <div
            className={`p-3 rounded-lg border text-xs font-mono flex items-center justify-between ${
              ledgerIntegrity.isValid
                ? 'bg-emerald-950/70 border-emerald-800 text-emerald-300'
                : 'bg-rose-950/80 border-rose-800 text-rose-300'
            }`}
          >
            <div className="flex items-center gap-2">
              {ledgerIntegrity.isValid ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="font-bold">
                    Chain intact — verified {ledgerIntegrity.totalVerified} blocks with SHA-256
                    continuity.
                  </span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span className="font-bold">
                    Broken at sequence #{ledgerIntegrity.brokenAtSeq}
                  </span>
                </>
              )}
            </div>
            <span className="text-[11px] font-bold">
              {ledgerIntegrity.isValid ? 'Chain intact' : `Broken: #${ledgerIntegrity.brokenAtSeq}`}
            </span>
          </div>
        )}

        {/* Scrolling Ledger View */}
        <div className="max-h-72 overflow-y-auto space-y-2 font-mono text-xs pr-1">
          {ledger.map(evt => {
            return (
              <div
                key={evt.seq}
                className="bg-slate-950 p-3 rounded-lg border border-slate-800 hover:border-slate-700 transition space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-amber-400 font-bold">
                      #{evt.seq}
                    </span>
                    <span className="font-bold text-slate-200">{evt.type}</span>
                    <span className="text-slate-500">|</span>
                    <span className="text-slate-400">{evt.party}</span>
                  </div>

                  <div className="flex items-center gap-3 text-slate-400 text-[10px]">
                    <span title={formatEventDateTimeUk(evt.ts)}>
                      {formatEventTime(evt.ts)} BST
                    </span>
                    <span className="text-emerald-400 font-bold">{evt.amount}</span>
                  </div>
                </div>

                <div className="text-[11px] text-slate-300 font-sans">{evt.asset}</div>

                {/* Hashes & CDM Type */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-slate-900 text-[10px] text-slate-400">
                  <div className="truncate">
                    <span className="text-slate-400">PrevHash: </span>
                    <span className="text-slate-400">{evt.prevHash.slice(0, 16)}...</span>
                  </div>
                  <div className="truncate text-right">
                    <span className="text-slate-400">Hash: </span>
                    <span className="text-amber-400/90 font-semibold">
                      {evt.hash.slice(0, 16)}...
                    </span>
                  </div>
                </div>

                {evt.cdmType && (
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono pt-1 border-t border-slate-900/60">
                    <span className="text-slate-400">
                      CDM: <span className="text-amber-300 font-bold">{evt.cdmType}</span>
                    </span>
                    {evt.cdmHash && (
                      <span className="text-slate-400">
                        cdmHash: <span className="text-cyan-400 font-bold">{evt.cdmHash.slice(0, 16)}...</span>
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
