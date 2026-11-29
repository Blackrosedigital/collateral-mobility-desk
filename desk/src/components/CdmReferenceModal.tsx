import React from 'react';
import { X, CheckCircle2, XCircle, AlertCircle, Scale, ExternalLink } from 'lucide-react';
import { Asset } from '../types';

interface CdmReferenceModalProps {
  isOpen: boolean;
  onClose: () => void;
  divergences: Array<{
    asset: string;
    intended: boolean;
    cdmReference: boolean;
    intendedRules: number[];
    cdmRules: number[];
  }>;
  assets: Asset[];
}

export const CdmReferenceModal: React.FC<CdmReferenceModalProps> = ({
  isOpen,
  onClose,
  divergences,
  assets,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-xs animate-fadeIn">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-4xl w-full p-5 sm:p-6 shadow-2xl text-slate-100 space-y-4 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between pb-3 border-b border-slate-800 shrink-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Scale className="w-5 h-5 text-purple-400" />
              <h3 className="font-bold text-base sm:text-lg text-white">
                CDM Reference Check · Rosetta Model Comparison
              </h3>
              <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-purple-500/10 text-purple-300 border border-purple-500/30">
                {divergences.length} Divergence{divergences.length === 1 ? '' : 's'} Identified
              </span>
            </div>
            <p className="text-xs text-slate-400 font-mono">
              Compares the Desk / Mapper intended contract evaluation against FINOS CDM's reference function (product-collateral-func.rosetta).
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Informational Callout */}
        <div className="p-3.5 rounded-xl bg-purple-950/40 border border-purple-700/60 text-purple-200 text-xs font-mono space-y-2 shrink-0">
          <div className="flex items-center gap-2 font-bold text-purple-300">
            <AlertCircle className="w-4 h-4 text-purple-400 shrink-0" />
            <span>Why do divergences occur between Rosetta reference and intended contract law?</span>
          </div>
          <p className="text-[11px] text-purple-200/90 leading-relaxed font-sans">
            CDM's generated reference function <code className="text-purple-300 font-mono">CheckEligibilityByDetails</code> in Rosetta has known implementation nuances:
            it drops negative/exclusion criteria before evaluating, does not convert period units (e.g. days/months to years in maturity bands), and uses strict inequalities on bounds.
            The Collateral Mobility Desk and <code className="text-purple-300 font-mono">cdm-collateral-mapper</code> apply the schedule as intended under English law.
          </p>
        </div>

        {/* Divergence Table */}
        <div className="overflow-y-auto flex-1 border border-slate-800 rounded-xl bg-slate-950">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px] uppercase tracking-wider bg-slate-900/60 sticky top-0">
                <th className="py-2.5 px-3 font-semibold">Asset / Identifier</th>
                <th className="py-2.5 px-3 font-semibold text-center">Intended (Desk / Mapper)</th>
                <th className="py-2.5 px-3 font-semibold text-center">CDM Rosetta Reference</th>
                <th className="py-2.5 px-3 font-semibold">Matched Rules Comparison</th>
                <th className="py-2.5 px-3 font-semibold">Divergence Nature</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono text-[11px]">
              {divergences.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-400">
                    Zero divergences found between intended and reference functions for current assets.
                  </td>
                </tr>
              ) : (
                divergences.map((div, i) => {
                  const assetObj = assets.find(
                    a => (a.isin && div.asset.includes(a.isin)) || div.asset.includes(a.id)
                  );
                  const isVerdictDiff = div.intended !== div.cdmReference;
                  
                  return (
                    <tr key={i} className="hover:bg-slate-900/40 transition">
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-white">{assetObj?.name || div.asset}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{div.asset}</div>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {div.intended ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                            <span>ELIGIBLE</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                            <XCircle className="w-3 h-3 text-rose-400" />
                            <span>EXCLUDED</span>
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {div.cdmReference ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                            <span>ELIGIBLE</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-950/60 text-rose-300 border border-rose-800">
                            <span>INELIGIBLE</span>
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-300 text-[11px]">
                        <div>Intended: <span className="text-emerald-400 font-bold">[{div.intendedRules.join(', ')}]</span></div>
                        <div>Rosetta: <span className="text-amber-400 font-bold">[{div.cdmRules.join(', ')}]</span></div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-400 text-[10px]">
                        {isVerdictDiff ? (
                          <span className="text-rose-300 font-semibold">
                            Verdict Disagreement: Bound inequality or missing period scaling
                          </span>
                        ) : (
                          <span className="text-amber-300">
                            Multiple overlapping rules matched in Rosetta reference function
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-800 flex items-center justify-between shrink-0">
          <div className="text-[11px] text-slate-400 font-mono">
            Rosetta CheckEligibilityByDetails verification complete.
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
