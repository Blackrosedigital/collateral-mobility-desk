import React from 'react';
import { useAgent } from '../../context/AgentContext';
import { Layers, CheckCircle2, XCircle, AlertCircle, ArrowRight } from 'lucide-react';

export const Stage4Apply: React.FC = () => {
  const { postingsResults, setCurrentStage } = useAgent();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-slate-50 dark:bg-slate-800/60 p-5 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-indigo-500" />
            <span>Stage 4: Enforce Approved Schedule Against Live Postings (P1 to P4)</span>
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
            Every posting asset is evaluated by the real <code>src/cdm/cdm-eligibility.ts</code> evaluator and token extension layer.
          </p>
        </div>

        <button
          onClick={() => setCurrentStage(5)}
          className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <span>Record & Export Schedule (Stage 5)</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Postings Grid */}
      <div className="grid grid-cols-1 gap-6">
        {postingsResults.map((posting) => {
          const isFullyAccepted = posting.status === 'ALL_ACCEPTED';

          return (
            <div
              key={posting.postingId}
              className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm"
            >
              {/* Posting Title Header */}
              <div className="p-4 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                      {posting.postingId}
                    </span>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      {posting.name}
                    </h4>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {posting.description}
                  </p>
                </div>

                <div className="text-right flex sm:flex-col items-center sm:items-end justify-between sm:justify-center">
                  <span className="text-[10px] uppercase font-bold text-slate-400">Enforced Basket Total</span>
                  <span className="text-base font-extrabold font-mono text-slate-900 dark:text-white">
                    £{posting.basketAcceptedTotal.toLocaleString('en-GB')}
                  </span>
                </div>
              </div>

              {/* Per-Asset Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100/50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-100 dark:border-slate-700">
                    <tr>
                      <th className="py-2.5 px-4">Collateral Asset</th>
                      <th className="py-2.5 px-3">Market Value</th>
                      <th className="py-2.5 px-3">Valuation / Haircut</th>
                      <th className="py-2.5 px-3">Evaluator Decision</th>
                      <th className="py-2.5 px-3">Clause Citation</th>
                      <th className="py-2.5 px-4 text-right">Accepted Collateral Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                    {posting.assets.map((asset) => (
                      <tr key={asset.assetId} className="hover:bg-slate-50/50 dark:hover:bg-slate-700/30">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {asset.assetName}
                          </div>
                          <div className="font-mono text-[10px] text-slate-400">
                            {asset.assetId}
                          </div>
                        </td>

                        <td className="py-3 px-3 font-mono text-slate-700 dark:text-slate-300">
                          £{asset.marketValue.toLocaleString('en-GB')}
                        </td>

                        <td className="py-3 px-3 font-mono">
                          {asset.eligible ? (
                            <span className="text-slate-800 dark:text-slate-200">
                              {(asset.valuationPercentage * 100).toFixed(1)}% valuation ({(asset.haircutPercentage * 100).toFixed(1)}% haircut)
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>

                        <td className="py-3 px-3">
                          {asset.eligible && asset.excessRejectedValue === 0 ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Accepted ({asset.matchedBandOrClause})</span>
                            </span>
                          ) : asset.eligible && asset.excessRejectedValue > 0 ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                              <AlertCircle className="w-3.5 h-3.5" />
                              <span>Capped at £{asset.acceptedValue.toLocaleString('en-GB')}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 dark:text-rose-400">
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Rejected: {asset.rejectionReason}</span>
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3 font-mono font-bold text-indigo-600 dark:text-cyan-400">
                          {asset.clauseCitation}
                        </td>

                        <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 dark:text-white">
                          £{asset.acceptedValue.toLocaleString('en-GB')}
                          {asset.excessRejectedValue > 0 && (
                            <span className="block text-[10px] font-normal text-rose-500">
                              (£{asset.excessRejectedValue.toLocaleString('en-GB')} excess rejected)
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Explanation note */}
              <div className="p-3 bg-slate-50 dark:bg-slate-900/60 border-t border-slate-100 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
                <strong>Enforcement Audit:</strong> {posting.explanation}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
