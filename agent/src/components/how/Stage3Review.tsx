import React, { useState } from 'react';
import { useAgent } from '../../context/AgentContext';
import type { FieldProposal } from '../../types/agent';
import { Check, Edit3, X, AlertTriangle, ShieldAlert, CheckCircle2, Lock, ArrowRight } from 'lucide-react';

export const Stage3Review: React.FC = () => {
  const {
    proposals,
    reviewDecision,
    approveEntireSchedule,
    isScheduleApproved,
    validationIssues,
    setHighlightedQuote,
    highlightedQuote,
    setCurrentStage,
  } = useAgent();

  const [editingProp, setEditingProp] = useState<FieldProposal | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  const [editNotes, setEditNotes] = useState<string>('');

  const blockIssues = validationIssues.filter((i) => i.severity === 'BLOCK');
  const hasBlocks = blockIssues.length > 0;
  const hasUnresolvedNull = proposals.some(
    (p) => p.status !== 'rejected' && (p.currentValue === null || p.currentValue === undefined)
  );

  const canApproveSchedule = !hasBlocks && !hasUnresolvedNull;

  const handleStartEdit = (prop: FieldProposal, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingProp(prop);
    setEditValue(prop.currentValue !== null && prop.currentValue !== undefined ? String(prop.currentValue) : '');
    setEditNotes(prop.flags.includes('NOT_STATED') ? 'Agreed valuation percentage pursuant to bilateral communication' : '');
  };

  const handleSaveEdit = () => {
    if (!editingProp) return;
    let finalVal: any = editValue;
    if (editingProp.path.includes('valuationPercentage')) {
      const num = parseFloat(editValue);
      if (!isNaN(num)) finalVal = num;
    }
    reviewDecision(editingProp.id, 'EDIT', finalVal, editNotes);
    setEditingProp(null);
  };

  return (
    <div className="space-y-6">
      {/* Action Header */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span>Stage 3: Human Review & Decision Table</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Review every proposed valuation percentage, haircut and constraint. Click any row to highlight its verbatim quote in the agreement clause.
          </p>
        </div>

        {/* Global Schedule Approval Button */}
        <div className="flex flex-col sm:flex-row items-end sm:items-center gap-2">
          {!canApproveSchedule && (
            <span className="text-[11px] text-rose-600 dark:text-rose-400 font-medium flex items-center gap-1">
              <Lock className="w-3.5 h-3.5" />
              <span>
                {hasBlocks
                  ? `${blockIssues.length} BLOCK issue(s) prevent approval`
                  : 'Unreviewed null values remain'}
              </span>
            </span>
          )}

          <button
            onClick={approveEntireSchedule}
            disabled={!canApproveSchedule}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs sm:text-sm font-bold shadow-sm transition-all cursor-pointer ${
              canApproveSchedule
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20'
                : 'bg-slate-200 dark:bg-slate-700 text-slate-400 dark:text-slate-500 cursor-not-allowed opacity-60'
            }`}
            title={
              canApproveSchedule
                ? 'Approve all schedule fields and proceed to Stage 4 Apply'
                : 'Disabled while BLOCK issues or unstated values remain'
            }
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Approve Schedule →</span>
          </button>
        </div>
      </div>

      {/* Edit Modal / Dialog */}
      {editingProp && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-start">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Edit Field: {editingProp.label}
                </h4>
                <span className="text-[11px] font-mono text-slate-400">Path: {editingProp.path}</span>
              </div>
              <button
                onClick={() => setEditingProp(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Valuation Percentage (%)
                </label>
                <input
                  type="text"
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  placeholder="e.g. 98"
                  className="w-full text-xs font-mono px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Entering valuation % automatically calculates CDM haircut as (100 - value)%.
                </span>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Reviewer Audit Note (Mandatory for Compliance)
                </label>
                <textarea
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="e.g. Agreed 98% valuation percentage per legal side letter dated 2026-10-09"
                  className="w-full text-xs px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="p-2.5 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/40 text-[11px] text-amber-800 dark:text-amber-300">
                Audited action: Changes will be permanently appended to the SHA-256 hash-chained audit trail under reviewer <strong>Christopher Mensah</strong>.
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setEditingProp(null)}
                className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveEdit}
                className="px-4 py-1.5 text-xs font-bold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm"
              >
                Save & Resolve Field
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Review Table */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 uppercase tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-3 sm:px-4">Field / Path</th>
                <th className="py-3 px-2 sm:px-3">Proposed Value</th>
                <th className="py-3 px-2 sm:px-3">Valuation % / CDM Haircut</th>
                <th className="py-3 px-2 sm:px-3">Clause Ref</th>
                <th className="py-3 px-2 sm:px-3">Confidence & Flags</th>
                <th className="py-3 px-2 sm:px-3">Status</th>
                <th className="py-3 px-3 sm:px-4 text-right">Human Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
              {proposals.map((prop) => {
                const isSelected = highlightedQuote?.quote === prop.citation.quote;
                const isNull = prop.currentValue === null || prop.currentValue === undefined;
                const hasFlags = prop.flags.length > 0;

                return (
                  <tr
                    key={prop.id}
                    onClick={() =>
                      setHighlightedQuote({
                        quote: prop.citation.quote,
                        start: prop.citation.start,
                        end: prop.citation.end,
                        label: prop.label,
                      })
                    }
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-amber-50/80 dark:bg-amber-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-700/40'
                    }`}
                  >
                    {/* Field & Category */}
                    <td className="py-3 px-3 sm:px-4">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {prop.label}
                      </div>
                      <div className="font-mono text-[10px] text-slate-400 mt-0.5 truncate max-w-[200px]" title={prop.path}>
                        {prop.path}
                      </div>
                    </td>

                    {/* Proposed Value */}
                    <td className="py-3 px-2 sm:px-3 font-mono">
                      {isNull ? (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300">
                          [NOT STATED]
                        </span>
                      ) : (
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {String(prop.currentValue)}
                        </span>
                      )}
                    </td>

                    {/* Valuation % & CDM Haircut Side-by-Side */}
                    <td className="py-3 px-2 sm:px-3 font-mono">
                      {prop.valuationPercentage !== null ? (
                        <div className="flex items-center space-x-1.5">
                          <span className="text-slate-900 dark:text-slate-100 font-bold">
                            {prop.valuationPercentage}%
                          </span>
                          <span className="text-slate-400">/</span>
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                            {((prop.cdmHaircut ?? 0) * 100).toFixed(1)}% haircut
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400 text-[11px]">N/A (Constraint)</span>
                      )}
                    </td>

                    {/* Citation Ref */}
                    <td className="py-3 px-2 sm:px-3">
                      <span className="font-mono font-bold text-indigo-600 dark:text-cyan-400">
                        {prop.citation.clauseRef}
                      </span>
                    </td>

                    {/* Confidence & Flags */}
                    <td className="py-3 px-2 sm:px-3">
                      <div className="flex flex-col gap-1 items-start">
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.2 rounded ${
                            prop.confidence === 'high'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          }`}
                        >
                          {prop.confidence}
                        </span>

                        {hasFlags && (
                          <div className="flex flex-wrap gap-1">
                            {prop.flags.map((f) => (
                              <span
                                key={f}
                                className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 flex items-center gap-1"
                              >
                                <AlertTriangle className="w-2.5 h-2.5" />
                                <span>{f}</span>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Status */}
                    <td className="py-3 px-2 sm:px-3">
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                          prop.status === 'approved'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : prop.status === 'edited'
                            ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                            : prop.status === 'rejected'
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {prop.status}
                      </span>
                    </td>

                    {/* Action Buttons */}
                    <td className="py-3 px-3 sm:px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            reviewDecision(prop.id, 'APPROVE');
                          }}
                          disabled={isNull}
                          className="p-1.5 rounded hover:bg-emerald-100 dark:hover:bg-emerald-950 text-emerald-600 dark:text-emerald-400 disabled:opacity-30 transition-colors"
                          title="Approve value as extracted"
                        >
                          <Check className="w-4 h-4" />
                        </button>

                        <button
                          onClick={(e) => handleStartEdit(prop, e)}
                          className="p-1.5 rounded hover:bg-blue-100 dark:hover:bg-blue-950 text-blue-600 dark:text-blue-400 transition-colors"
                          title="Edit or supply missing value"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            reviewDecision(prop.id, 'REJECT', undefined, 'Rejected by reviewer');
                          }}
                          className="p-1.5 rounded hover:bg-rose-100 dark:hover:bg-rose-950 text-rose-600 dark:text-rose-400 transition-colors"
                          title="Reject proposal"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
