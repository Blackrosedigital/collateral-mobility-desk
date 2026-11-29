import React from 'react';
import { useAgent } from '../../context/AgentContext';
import { ShieldCheck, ShieldAlert, AlertTriangle, CheckCircle, ArrowRight } from 'lucide-react';

export const Stage2Validate: React.FC = () => {
  const { validationIssues, setCurrentStage, variantId } = useAgent();

  const blockIssues = validationIssues.filter((i) => i.severity === 'BLOCK');
  const warnIssues = validationIssues.filter((i) => i.severity === 'WARN');
  const hasBlocks = blockIssues.length > 0;

  const checksList = [
    {
      title: 'CDM Condition Validation',
      desc: 'Enforces cardinalities, types and constraints from FINOS Common Domain Model',
      status: !validationIssues.some((i) => i.code === 'CDM_RULE_VIOLATION'),
    },
    {
      title: 'Non-CDM Key Isolation',
      desc: 'Verifies no non-CDM fields (ledger, custodian) are placed inside CDM objects',
      status: !validationIssues.some((i) => i.code === 'NON_CDM_KEY_INSIDE_CDM'),
    },
    {
      title: 'Verbatim Quote Verification',
      desc: 'Confirms every non-null proposal is found word-for-word in the clause text',
      status: !validationIssues.some((i) => i.code === 'CITATION_NOT_VERBATIM'),
    },
    {
      title: 'Valuation & Haircut Arithmetic',
      desc: 'Checks 0% ≤ Valuation ≤ 100% and haircut = 100 minus valuation percentage',
      status: !validationIssues.some((i) => i.code === 'VALUATION_PERCENT_OUT_OF_BOUNDS'),
    },
    {
      title: 'Maturity Bands Continuity & Overlap',
      desc: 'Ensures sovereign debt maturity bands do not overlap or leave unnegotiated gaps',
      status: !validationIssues.some((i) => i.code === 'MATURITY_BAND_OVERLAP'),
    },
    {
      title: 'Security Directives & Missing Data',
      desc: 'Blocks unstated fields (NOT_STATED) or prompt-injection text (INSTRUCTION_IN_TEXT)',
      status: !validationIssues.some(
        (i) => i.code === 'FIELD_NOT_STATED' || i.code === 'INSTRUCTION_IN_TEXT'
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Status Header */}
      <div
        className={`p-5 rounded-xl border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 ${
          hasBlocks
            ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/60'
            : 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60'
        }`}
      >
        <div className="flex items-start sm:items-center gap-3">
          {hasBlocks ? (
            <ShieldAlert className="w-8 h-8 text-rose-600 dark:text-rose-400 flex-shrink-0" />
          ) : (
            <ShieldCheck className="w-8 h-8 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
          )}
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {hasBlocks
                ? `Validation Blocked: ${blockIssues.length} BLOCK Issue${blockIssues.length > 1 ? 's' : ''}`
                : 'All Deterministic Checks Passed'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              {hasBlocks
                ? 'Deterministic rules prevent schedule approval until human intervention resolves every blocking issue in Stage 3.'
                : 'Zero blocking issues. Candidate schedule complies with FINOS CDM rules and verbatim clause citations.'}
            </p>
          </div>
        </div>

        <button
          onClick={() => setCurrentStage(3)}
          className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm cursor-pointer whitespace-nowrap"
        >
          <span>Open Review Table (Stage 3)</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Deterministic Rules Checklist */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
          Deterministic Automated Rules (No AI — 100% Deterministic)
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {checksList.map((chk, i) => (
            <div
              key={i}
              className={`p-3 rounded-lg border text-xs flex items-start gap-2.5 ${
                chk.status
                  ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40 text-slate-800 dark:text-slate-200'
                  : 'bg-rose-50/50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200'
              }`}
            >
              {chk.status ? (
                <CheckCircle className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-500 mt-0.5 flex-shrink-0" />
              )}
              <div>
                <span className="font-bold block">{chk.title}</span>
                <span className="text-[11px] opacity-80 mt-0.5 block">{chk.desc}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Issues Table if any */}
      {validationIssues.length > 0 && (
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
          <div className="px-5 py-3 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Identified Validation Issues ({validationIssues.length})
            </h4>
            <div className="flex gap-2 text-[11px] font-mono">
              <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 font-bold">
                {blockIssues.length} BLOCK
              </span>
              {warnIssues.length > 0 && (
                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 font-bold">
                  {warnIssues.length} WARN
                </span>
              )}
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-700/60">
            {validationIssues.map((issue, idx) => (
              <div key={idx} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                        issue.severity === 'BLOCK'
                          ? 'bg-rose-600 text-white'
                          : 'bg-amber-500 text-slate-950 font-bold'
                      }`}
                    >
                      {issue.severity}
                    </span>
                    <span className="font-mono text-slate-500 dark:text-slate-400">[{issue.code}]</span>
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                      Path: {issue.path}
                    </span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 font-medium">
                    {issue.message}
                  </p>
                </div>

                <button
                  onClick={() => setCurrentStage(3)}
                  className="self-start sm:self-center text-xs text-indigo-600 dark:text-cyan-400 font-semibold hover:underline whitespace-nowrap cursor-pointer"
                >
                  Resolve in Review →
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
