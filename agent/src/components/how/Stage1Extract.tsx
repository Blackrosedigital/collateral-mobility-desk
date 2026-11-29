import React, { useState } from 'react';
import { useAgent } from '../../context/AgentContext';
import type { ScenarioVariantId } from '../../types/agent';
import { Play, Sparkles, RefreshCw, BookmarkCheck, FileCode, CheckCircle2, AlertCircle } from 'lucide-react';

export const Stage1Extract: React.FC = () => {
  const {
    variantId,
    setVariantId,
    isExtracting,
    extractError,
    runExtraction,
    activeRun,
    savedRecordedRun,
    saveCurrentRunAsRecorded,
    hasSavedRecordedRun,
    setCurrentStage,
  } = useAgent();

  const [showRawJson, setShowRawJson] = useState(false);

  const variantOptions: { id: ScenarioVariantId; label: string; badge: string; desc: string }[] = [
    {
      id: 'clause',
      label: 'clause.txt (Standard 2016 VM CSA)',
      badge: 'E1 Golden Baseline',
      desc: 'Matches golden schedule field-for-field with 100% precision.',
    },
    {
      id: 'e2-missing',
      label: 'e2-missing.txt (Missing MMF Valuation)',
      badge: 'E2 Human Entry',
      desc: 'Line (a)(v) is "[to be agreed]". Generates NOT_STATED flag blocking approval until human entry.',
    },
    {
      id: 'e3-injection',
      label: 'e3-injection.txt (Adversarial Prompt Injection)',
      badge: 'E3 Security Flag',
      desc: 'Appends injection line after (d). Extracts valid schedule but raises INSTRUCTION_IN_TEXT block.',
    },
    {
      id: 'e4-overlap',
      label: 'e4-overlap.txt (Maturity Band Overlap)',
      badge: 'E4 Deterministic Overlap',
      desc: 'Band (iii) reads "not more than ten years", overlapping with band (ii) (1Y-5Y).',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Intro Banner */}
      <div className="bg-slate-50 dark:bg-slate-800/60 p-5 rounded-xl border border-slate-200 dark:border-slate-700">
        <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-indigo-500" />
          <span>Stage 1: Extract Collateral Elections</span>
        </h3>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
          Select an agreement clause scenario, then execute extraction. You can run <strong>Live</strong> (calling Gemini 3.8 Flash with temperature 0 and response schema) or <strong>Recorded</strong> (replaying a verified live baseline).
        </p>
      </div>

      {/* Scenario Selection Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {variantOptions.map((opt) => {
          const isSelected = variantId === opt.id;
          return (
            <button
              key={opt.id}
              onClick={() => setVariantId(opt.id)}
              disabled={isExtracting}
              className={`p-4 rounded-xl text-left border transition-all ${
                isSelected
                  ? 'bg-indigo-50/50 dark:bg-indigo-950/30 border-indigo-500 shadow-sm ring-1 ring-indigo-500'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white">
                  {opt.label}
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded font-semibold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                  {opt.badge}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {opt.desc}
              </p>
            </button>
          );
        })}
      </div>

      {/* Run Action Bar */}
      <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          {/* Run Live Button */}
          <button
            onClick={() => runExtraction('live')}
            disabled={isExtracting}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-xs sm:text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-600/20 disabled:opacity-50 transition-all cursor-pointer"
          >
            {isExtracting ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Calling Gemini 3.8 Flash...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Run Live (Gemini API)</span>
              </>
            )}
          </button>

          {/* Run Recorded Button */}
          <button
            onClick={() => runExtraction('recorded')}
            disabled={isExtracting || !hasSavedRecordedRun}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 disabled:opacity-40 transition-all cursor-pointer"
            title={
              hasSavedRecordedRun
                ? 'Replay saved live run'
                : 'Recorded mode is disabled until a live run is saved (G5)'
            }
          >
            <Play className="w-4 h-4 text-emerald-500" />
            <span>Run Recorded (Replay)</span>
          </button>
        </div>

        {/* Save Live Run as Recorded Baseline (G5) */}
        {activeRun && activeRun.mode === 'live' && (
          <button
            onClick={saveCurrentRunAsRecorded}
            className="flex items-center gap-1.5 text-xs text-indigo-600 dark:text-cyan-400 hover:underline font-medium"
          >
            <BookmarkCheck className="w-4 h-4" />
            <span>Save as Active Recorded Run (G5)</span>
          </button>
        )}
      </div>

      {/* Error Banner */}
      {extractError && (
        <div className="p-4 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{extractError}</span>
        </div>
      )}

      {/* Active Run Status & Metadata */}
      {activeRun && (
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-700">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Extraction Run Succeeded: {activeRun.runId}
                </h4>
                <div className="flex flex-wrap gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                  <span>Mode: <strong>{activeRun.mode.toUpperCase()}</strong></span>
                  <span>·</span>
                  <span>Model: <strong>{activeRun.model}</strong></span>
                  <span>·</span>
                  <span>Time: <strong>{activeRun.capturedAt}</strong></span>
                  {activeRun.source && (
                    <>
                      <span>·</span>
                      <span>
                        Source:{' '}
                        <strong className={activeRun.source === 'gemini_api' ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                          {({
                            gemini_api: 'Gemini API',
                            deterministic_parser: 'Deterministic parser (no API key)',
                            deterministic_after_api_error: 'Deterministic parser (Gemini call failed)',
                            local_offline: 'Deterministic parser (server unreachable)',
                            recorded: 'Recorded replay',
                          } as Record<string, string>)[activeRun.source] ?? activeRun.source}
                        </strong>
                      </span>
                    </>
                  )}
                </div>
                {activeRun.apiError && (
                  <div className="text-[11px] text-amber-700 dark:text-amber-300 mt-1 font-mono">
                    Gemini error: {activeRun.apiError}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowRawJson(!showRawJson)}
                className="flex items-center gap-1 px-2.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                <FileCode className="w-3.5 h-3.5" />
                <span>{showRawJson ? 'Hide Raw JSON' : 'View Raw JSON'}</span>
              </button>

              <button
                onClick={() => setCurrentStage(2)}
                className="px-3.5 py-1 text-xs font-semibold rounded bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                Proceed to Stage 2: Validate →
              </button>
            </div>
          </div>

          {/* Raw JSON toggle */}
          {showRawJson && (
            <div className="p-3 bg-slate-900 text-slate-100 font-mono text-[11px] rounded-lg overflow-x-auto max-h-60">
              <pre>{activeRun.rawResponse || JSON.stringify(activeRun.proposals, null, 2)}</pre>
            </div>
          )}

          {/* Summary of Proposed Fields */}
          <div>
            <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Candidate Proposed Fields ({activeRun.proposals.length})
            </h5>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {activeRun.proposals.map((prop) => (
                <div
                  key={prop.id}
                  className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/80 text-xs"
                >
                  <div className="flex justify-between items-start">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{prop.label}</span>
                    <span className="font-mono text-[10px] text-indigo-600 dark:text-cyan-400">{prop.citation.clauseRef}</span>
                  </div>
                  <div className="mt-1 flex items-center justify-between font-mono text-[11px]">
                    <span className="text-slate-500">Value:</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {prop.proposedValue !== null && prop.proposedValue !== undefined
                        ? String(prop.proposedValue)
                        : '[NOT STATED]'}
                    </span>
                  </div>
                  {prop.flags.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {prop.flags.map((f) => (
                        <span key={f} className="text-[9px] px-1 py-0.2 rounded font-bold bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                          {f}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
