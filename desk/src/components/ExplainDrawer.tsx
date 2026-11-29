import React from 'react';
import { useScenario } from '../context/ScenarioContext';
import {
  X,
  Sparkles,
  HelpCircle,
  MessageSquareQuote,
  Loader2,
  Copy,
  Check,
  Building2,
} from 'lucide-react';

export const ExplainDrawer: React.FC = () => {
  const {
    explainDrawerOpen,
    explainContext,
    explanationText,
    isExplaining,
    panelQuestion,
    closeExplain,
    requestPanelQuestion,
  } = useScenario();

  const [copied, setCopied] = React.useState(false);

  if (!explainDrawerOpen || !explainContext) {
    return null;
  }

  const handleCopy = () => {
    const textToCopy = `${explainContext.title}\n\n${explanationText}${
      panelQuestion ? `\n\nPanel Question:\n${panelQuestion}` : ''
    }`;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs transition-opacity"
        onClick={closeExplain}
      />

      {/* Drawer content */}
      <div className="relative w-full max-w-lg bg-slate-900 border-l border-slate-800 text-slate-100 p-5 shadow-2xl flex flex-col h-full z-10">
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-slate-800">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="p-1 rounded bg-amber-500/10 text-amber-400">
                <Sparkles className="w-4 h-4" />
              </span>
              <span className="text-xs uppercase font-mono tracking-wider text-amber-400">
                Institutional Context · {explainContext.category}
              </span>
            </div>
            <h2 className="text-base font-bold text-white tracking-tight">
              {explainContext.title}
            </h2>
          </div>

          <button
            onClick={closeExplain}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body content */}
        <div className="flex-1 overflow-y-auto py-4 space-y-4 text-xs sm:text-sm">
          {/* Summary pill if provided */}
          {explainContext.summary && (
            <div className="p-3 rounded-lg bg-slate-950/70 border border-slate-800 text-slate-300 text-xs">
              <span className="font-semibold text-slate-200">Context Summary: </span>
              {explainContext.summary}
            </div>
          )}

          {/* Explanation block */}
          <div className="p-4 rounded-xl bg-slate-950/90 border border-slate-800/90 shadow-inner relative space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400 font-mono pb-2 border-b border-slate-800/60">
              <span className="flex items-center gap-1.5 text-amber-400 font-medium">
                <Building2 className="w-3.5 h-3.5" />
                Senior Industry Briefing
              </span>
              <span>Max 120 words</span>
            </div>

            {isExplaining && !explanationText ? (
              <div className="flex flex-col items-center justify-center py-8 text-slate-400 gap-2">
                <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
                <span className="text-xs">Consulting collateral domain model...</span>
              </div>
            ) : (
              <div className="text-slate-200 leading-relaxed text-xs sm:text-sm space-y-2 pt-1 font-sans">
                {explanationText.split('\n\n').map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>
            )}
          </div>

          {/* Optional context parameters */}
          {explainContext.details && (
            <div className="p-3 rounded-lg bg-slate-950/50 border border-slate-800 text-xs font-mono space-y-1">
              <div className="text-slate-400 font-medium text-[11px] uppercase tracking-wider mb-1">
                Active Parameters
              </div>
              {Object.entries(explainContext.details).map(([k, v]) => (
                <div key={k} className="flex justify-between text-slate-300">
                  <span className="text-slate-400">{k}:</span>
                  <span className="text-amber-300/90 font-semibold">{String(v)}</span>
                </div>
              ))}
            </div>
          )}

          {/* Panel Question Section */}
          <div className="pt-2">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <MessageSquareQuote className="w-4 h-4 text-cyan-400" />
                Executive Interview / Committee Question
              </span>
            </div>

            {!panelQuestion ? (
              <button
                onClick={requestPanelQuestion}
                disabled={isExplaining}
                className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-cyan-950/40 hover:bg-cyan-900/50 border border-cyan-800/50 text-cyan-300 text-xs font-medium transition disabled:opacity-50"
              >
                {isExplaining ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                )}
                <span>Generate Sharp Committee Question</span>
              </button>
            ) : (
              <div className="p-3.5 rounded-lg bg-cyan-950/30 border border-cyan-800/40 text-cyan-200 text-xs leading-relaxed relative">
                <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-400/80 mb-1">
                  Question for Trade Association or Risk Committee:
                </div>
                <p className="italic">"{panelQuestion}"</p>
              </div>
            )}
          </div>
        </div>

        {/* Footer actions */}
        <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
          <button
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-400" />
                <span>Copy briefing</span>
              </>
            )}
          </button>

          <span className="text-[11px] text-slate-400 font-mono">
            Prompt Rule: Factual · Zero Hallucination
          </span>
        </div>
      </div>
    </div>
  );
};
