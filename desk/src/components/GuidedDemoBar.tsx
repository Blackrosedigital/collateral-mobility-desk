import React from 'react';
import { useScenario } from '../context/ScenarioContext';
import { GUIDED_DEMO_STEPS } from '../lib/demoSteps';
import {
  Play,
  ArrowRight,
  ArrowLeft,
  X,
  FileText,
  Sparkles,
  Award,
  CheckCircle2,
  Tv,
  RotateCcw,
  Check,
} from 'lucide-react';

export const GuidedDemoBar: React.FC = () => {
  const {
    isDemoActive,
    demoStepIndex,
    currentDemoStep,
    showSpeakerNotes,
    showExitPrompt,
    setShowExitPrompt,
    nextDemoStep,
    prevDemoStep,
    toggleSpeakerNotes,
    exitDemo,
  } = useScenario();

  if (!isDemoActive) return null;

  const totalSteps = GUIDED_DEMO_STEPS.length;
  const isClosingCard = demoStepIndex === totalSteps - 1;

  return (
    <>
      {/* Exit Prompt Dialog (Requirement 2: Exiting demo offers "Keep this state" or "Reset") */}
      {showExitPrompt && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 max-w-md w-full shadow-2xl text-slate-100 space-y-4 animate-fadeIn">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Tv className="w-4 h-4 text-amber-400" />
                <h4 className="font-bold text-sm text-white">Exit Guided Walkthrough</h4>
              </div>
              <button
                onClick={() => setShowExitPrompt(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              You are exiting the guided presentation. Would you like to keep the current simulated
              state (including ledger events, dispute and halt) or reset to the baseline scenario?
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => exitDemo(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition border border-slate-700"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset to Default</span>
              </button>
              <button
                onClick={() => exitDemo(false)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition shadow-sm"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Keep This State</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Persistent Presenter Bottom Bar */}
      <div className="fixed bottom-0 inset-x-0 z-50 p-3 sm:p-4 bg-slate-950/95 border-t border-amber-500/50 backdrop-blur-md shadow-2xl transition-all duration-300">
        <div className="max-w-7xl mx-auto space-y-3">
          {/* Step Progress & Controls Top Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/40">
                <Tv className="w-4 h-4 animate-pulse" />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-amber-400 font-bold uppercase tracking-wider">
                    Guided Demo Walkthrough · Step {demoStepIndex + 1} of {totalSteps}
                  </span>
                  <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 border border-slate-700">
                    Tab: {currentDemoStep.tab.toUpperCase()}
                  </span>
                </div>
                <h4 className="text-sm font-bold text-white tracking-tight">
                  {currentDemoStep.title}
                </h4>
              </div>
            </div>

            {/* Stepper Buttons */}
            <div className="flex items-center gap-2 self-end sm:self-center">
              <button
                onClick={toggleSpeakerNotes}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono transition border ${
                  showSpeakerNotes
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
                title="Toggle speaker notes (Press 'N' key)"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Notes</span>
                <kbd className="px-1 py-0.2 bg-slate-950 rounded text-[10px] text-slate-400 border border-slate-700">
                  N
                </kbd>
              </button>

              <button
                onClick={prevDemoStep}
                disabled={demoStepIndex === 0}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs font-medium transition disabled:opacity-40"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Back</span>
              </button>

              <button
                onClick={nextDemoStep}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition shadow-md"
              >
                <span>{isClosingCard ? 'Finish Walkthrough' : 'Next Step'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => setShowExitPrompt(true)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-900 border border-slate-800 transition"
                title="Exit Presenter Mode"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Step Progress Bar */}
          <div className="w-full grid grid-cols-6 gap-1.5">
            {GUIDED_DEMO_STEPS.map((s, idx) => (
              <div
                key={s.stepNumber}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  idx === demoStepIndex
                    ? 'bg-amber-400 shadow-sm shadow-amber-400/50'
                    : idx < demoStepIndex
                    ? 'bg-emerald-500/80'
                    : 'bg-slate-800'
                }`}
              />
            ))}
          </div>

          {/* Main Step Caption Callout */}
          <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 text-xs leading-relaxed text-slate-200 shadow-inner">
            <div className="flex items-start gap-2">
              <span className="text-amber-400 font-bold font-mono text-[11px] shrink-0 mt-0.5">
                Presenter Cue:
              </span>
              <p className="font-medium text-slate-100 italic font-serif text-sm">
                "{currentDemoStep.caption}"
              </p>
            </div>
          </div>

          {/* Expandable Speaker Notes (Hidden by default, toggled with 'N' key or button) */}
          {showSpeakerNotes && (
            <div className="p-3.5 rounded-xl bg-amber-950/20 border border-amber-500/40 text-xs text-amber-200 space-y-1.5 animate-fadeIn">
              <div className="flex items-center justify-between text-[11px] font-mono text-amber-400 font-bold">
                <span className="flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" />
                  Executive Speaker Notes (Confidential Presenter Guidance)
                </span>
                <span>Shortcut: 'N' key</span>
              </div>
              <p className="leading-relaxed text-slate-300 font-sans">
                {currentDemoStep.speakerNotes}
              </p>
            </div>
          )}

          {/* Step 6 Closing Summary Modal / Card */}
          {isClosingCard && (
            <div className="p-4 rounded-xl bg-slate-900 border-2 border-amber-500/60 shadow-2xl space-y-2 animate-fadeIn">
              <div className="flex items-center gap-2 text-amber-400 font-bold text-xs uppercase tracking-wider font-mono">
                <Award className="w-4 h-4 text-amber-400" />
                Core Takeaway for Trade Association & Risk Committee
              </div>
              <p className="text-sm font-bold text-white leading-relaxed">
                "Tokenisation doesn't change valuation. It changes selection, settlement and
                reconciliation — where the time and the liquidity cost sit."
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                By removing dealing cut-off frictions and connecting title transfer with atomic DLT
                consensus, buy-side institutions eliminate the £2.7m+ fire-sale discount and
                64.5-hour counterparty exposure gap during rates dislocation.
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
};
