import React, { useState } from 'react';
import { TOKENISED_EXTENSION } from '../lib/cdmService';
import { Layers, ChevronDown, ChevronUp, Code2, AlertCircle } from 'lucide-react';

export const CdmExtensionGapCard: React.FC = () => {
  const [showJson, setShowJson] = useState<boolean>(true);
  const gapMap = TOKENISED_EXTENSION.gapMap;
  const proposedCriterionJson = JSON.stringify(
    TOKENISED_EXTENSION.proposedCriterion.example,
    null,
    2
  );

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
      {/* Header & One-line Summary */}
      <div className="space-y-1.5 pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <span className="p-1 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            <Layers className="w-4 h-4" />
          </span>
          <h3 className="text-sm sm:text-base font-bold text-white">
            Where CDM Needs Extending
          </h3>
          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-slate-300 border border-slate-700">
            Proposed Extension
          </span>
        </div>
        <p className="text-xs sm:text-sm font-semibold text-emerald-400 leading-relaxed">
          The CDM lifecycle runs unchanged on tokenised assets. These six attributes are the minimal extension.
        </p>
        <p className="text-xs text-slate-400">
          CDM master describes what an asset is, not how it is held or settled. Tokenisation attributes sit alongside CDM objects, linked by asset identifier; CDM objects are left unmodified.
        </p>
      </div>

      {/* Six Rows Gap Map Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px] uppercase bg-slate-950/60">
              <th className="py-2.5 px-3 font-semibold w-1/4">Extension Attribute</th>
              <th className="py-2.5 px-3 font-semibold w-1/2">Why the Prototype Needs It</th>
              <th className="py-2.5 px-3 font-semibold w-1/4">Industry Hurdle It Maps To</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80 font-sans">
            {gapMap.map((item, idx) => (
              <tr key={idx} className="hover:bg-slate-800/30 transition">
                <td className="py-2.5 px-3 font-mono font-bold text-cyan-300">
                  {item.attribute}
                </td>
                <td className="py-2.5 px-3 text-slate-300 leading-relaxed">
                  {item.why}
                </td>
                <td className="py-2.5 px-3">
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-amber-500/10 text-amber-300 border border-amber-500/30 whitespace-nowrap">
                    {item.hurdle}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Proposed SettlementNetwork Criterion JSON Card */}
      <div className="bg-slate-950 p-3.5 rounded-lg border border-slate-800 space-y-2">
        <div
          onClick={() => setShowJson(!showJson)}
          className="flex items-center justify-between cursor-pointer text-xs font-mono"
        >
          <div className="flex items-center gap-2">
            <Code2 className="w-3.5 h-3.5 text-emerald-400" />
            <span className="font-bold text-slate-200">
              Proposed Schedule Criterion: CollateralCriteria.SettlementNetwork
            </span>
          </div>
          <button className="text-slate-400 hover:text-slate-200 flex items-center gap-1 text-[11px]">
            <span>{showJson ? 'Hide Example' : 'Show Example'}</span>
            {showJson ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {showJson && (
          <div className="space-y-2 pt-1 animate-fadeIn">
            <p className="text-[11px] text-slate-400">
              Allows the <code>EligibleCollateralSpecification</code> to state: &ldquo;Tokenised MMF units eligible, but on approved DLT networks only&rdquo;.
            </p>
            <pre className="font-mono text-[11px] p-2.5 rounded bg-slate-900 border border-slate-800 text-emerald-400 overflow-x-auto">
              {proposedCriterionJson}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};
