import React from 'react';
import { useAgent } from '../context/AgentContext';
import { ChevronRight, ChevronLeft, X, Play, Shield, CheckCircle2 } from 'lucide-react';

interface PresentModeOverlayProps {
  onSelectTab: (tab: 'WHY' | 'WHAT' | 'HOW' | 'WHEN') => void;
}

export const PresentModeOverlay: React.FC<PresentModeOverlayProps> = ({ onSelectTab }) => {
  const {
    presentMode,
    stopPresentMode,
    nextPresentStep,
    prevPresentStep,
    currentStage,
    setCurrentStage,
  } = useAgent();

  if (!presentMode.active) return null;

  const steps = [
    {
      num: 1,
      title: '1. Why — The Strategic Stakes',
      tab: 'WHY' as const,
      stage: 1,
      talkingPoint:
        'Collateral terms are negotiated in prose, but tokenised collateral ledgers can only enforce structured data. Today, manual re-keying causes delays and disputes. With atomic settlement on DLT, an incorrect eligibility decision cannot be rolled back.',
    },
    {
      num: 2,
      title: '2. Clause — The OTC Agreement Text',
      tab: 'WHAT' as const,
      stage: 1,
      talkingPoint:
        'Agreement DEMO-CSA-0001 governs variation margin between Northbank and Meridian. Scope covers 3 asset classes (Cash, UK Gilts in 4 maturity bands, GBP MMFs), 1 concentration cap (50%), 1 exclusion (Index-linked), and 3 token conditions.',
    },
    {
      num: 3,
      title: '3. Extract — AI Extraction in Recorded Mode',
      tab: 'HOW' as const,
      stage: 1,
      talkingPoint:
        'We trigger extraction in Recorded mode (replaying a live Gemini run with temperature 0). Every value extracted is tethered to a verbatim quote and clause reference. No values are defaulted or assumed.',
    },
    {
      num: 4,
      title: '4. Review — Verifiable Human-in-the-Loop',
      tab: 'HOW' as const,
      stage: 3,
      talkingPoint:
        'Our deterministic validator enforces FINOS CDM rules and citation bounds. In Stage 3, a collateral specialist reviews every valuation percentage alongside its CDM haircut. Clicking any row highlights its exact clause text.',
    },
    {
      num: 5,
      title: '5. Apply — Ledger Enforcement on Postings P1 to P4',
      tab: 'HOW' as const,
      stage: 4,
      talkingPoint:
        'Once approved, the schedule is executed by the real cdm-eligibility evaluator against test deliveries: P1 accepts cash and MMF on DEMO-LEDGER-1; P2 rejects MMF on DEMO-LEDGER-2; P3 caps MMF at 50% of the basket (£40m of £58.8m accepted); P4 excludes index-linked gilts.',
    },
    {
      num: 6,
      title: '6. When — Three-Phase Delivery & FINOS Standard',
      tab: 'WHEN' as const,
      stage: 5,
      talkingPoint:
        'From this prototype, we progress to an industry trial on 10-20 real CSAs under NDA, followed by live DSS pilot integration and an official contribution of tokenisation attributes to the FINOS CDM Working Group.',
    },
  ];

  const current = steps[presentMode.step - 1];

  const handleNext = () => {
    if (presentMode.step < 6) {
      const nextStepInfo = steps[presentMode.step];
      onSelectTab(nextStepInfo.tab);
      setCurrentStage(nextStepInfo.stage);
      nextPresentStep();
    } else {
      stopPresentMode();
    }
  };

  const handlePrev = () => {
    if (presentMode.step > 1) {
      const prevStepInfo = steps[presentMode.step - 2];
      onSelectTab(prevStepInfo.tab);
      setCurrentStage(prevStepInfo.stage);
      prevPresentStep();
    }
  };

  return (
    <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 sm:max-w-lg z-40 animate-in slide-in-from-bottom-4 duration-200">
      <div className="bg-slate-900/95 text-white border border-indigo-500/50 rounded-2xl p-5 shadow-2xl backdrop-blur-md">
        {/* Step Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping" />
            <span className="text-xs uppercase font-bold tracking-wider text-amber-400">
              ISDA Panel Presentation Tour · Step {presentMode.step} of 6
            </span>
          </div>

          <button
            onClick={stopPresentMode}
            className="text-slate-400 hover:text-white p-1 rounded transition-colors"
            title="Exit Present Mode"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Content */}
        <div className="py-3">
          <h4 className="text-sm font-bold text-white mb-1.5">{current.title}</h4>
          <p className="text-xs text-slate-300 leading-relaxed font-normal">
            {current.talkingPoint}
          </p>
        </div>

        {/* Progress & Navigation Controls */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-xs">
          <div className="flex gap-1">
            {steps.map((s) => (
              <span
                key={s.num}
                className={`w-5 h-1.5 rounded-full transition-all ${
                  s.num === presentMode.step
                    ? 'bg-amber-400 w-7'
                    : s.num < presentMode.step
                    ? 'bg-emerald-500'
                    : 'bg-slate-700'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={handlePrev}
              disabled={presentMode.step === 1}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <button
              onClick={handleNext}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors shadow-sm"
            >
              <span>{presentMode.step === 6 ? 'Finish Demo' : 'Next Step'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
