import React from 'react';
import { useScenario } from '../context/ScenarioContext';
import { Shield, HelpCircle, Scale } from 'lucide-react';

export const LegalBanner: React.FC = () => {
  const { agreement, setTransferMode, openExplain } = useScenario();

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-lg p-3 sm:p-4 text-xs shadow-sm">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Guardrail Core Statement */}
        <div className="flex items-start gap-2.5">
          <div className="p-1.5 rounded bg-amber-400/10 text-amber-400 mt-0.5 shrink-0">
            <Scale className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-200">Legal Guardrail:</span>
              <span className="text-amber-400 font-medium">Off-Ledger Primacy</span>
            </div>
            <p className="text-slate-300 mt-0.5 leading-relaxed">
              <strong className="text-white">Legal record:</strong> ISDA Master + CSA (off-ledger).{' '}
              <strong className="text-white">Ledger:</strong> synchronised operational record. If
              they differ, the contract governs.
            </p>
          </div>
        </div>

        {/* Transfer Mode Toggle */}
        <div className="flex flex-wrap items-center gap-3 bg-slate-950 p-1.5 rounded-lg border border-slate-800/80">
          <span className="text-slate-400 font-medium text-[11px] px-1">CSA Structure:</span>

          <div className="inline-flex rounded-md p-0.5 bg-slate-900 border border-slate-800">
            <button
              onClick={() => setTransferMode('title_transfer')}
              className={`px-2.5 py-1 rounded text-[11px] font-medium transition ${
                agreement.transferMode === 'title_transfer'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Title Transfer (Default VM)
            </button>
            <button
              onClick={() => setTransferMode('security_interest')}
              className={`px-2.5 py-1 rounded text-[11px] font-medium transition ${
                agreement.transferMode === 'security_interest'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Security Interest (Pledge)
            </button>
          </div>

          <button
            onClick={() =>
              openExplain({
                title:
                  agreement.transferMode === 'title_transfer'
                    ? 'English Law Title Transfer CSA (VM)'
                    : 'Security Interest CSA with Pledge Control',
                category: 'concept',
                summary:
                  agreement.transferMode === 'title_transfer'
                    ? 'Full transfer of outright legal & beneficial ownership with obligation to redeliver equivalent assets.'
                    : 'Collateral remains property of pledgor, subject to a fixed charge/security interest held by pledgee.',
                details: {
                  governingLaw: agreement.governingLaw,
                  transferMode: agreement.transferMode,
                  insolvencyTreatment: 'Close-out netting under Financial Collateral Regulations 2003',
                },
              })
            }
            className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-amber-300 px-1.5 py-1 rounded hover:bg-slate-800 transition"
          >
            <HelpCircle className="w-3.5 h-3.5 text-amber-400/80" />
            <span>Explain</span>
          </button>
        </div>
      </div>

      {/* Mode one-liner description */}
      <div className="mt-2.5 pt-2 border-t border-slate-800/60 text-[11px] text-slate-400 flex items-center justify-between">
        <span>
          {agreement.transferMode === 'title_transfer' ? (
            <>
              <span className="text-slate-300 font-medium">Title Transfer:</span> Outright legal
              ownership passes to the dealer; recipient may reuse/rehypothecate assets freely with a
              contractual duty to return equivalent assets on close-out.
            </>
          ) : (
            <>
              <span className="text-slate-300 font-medium">Security Interest:</span> Northbank
              retains proprietary ownership while granting Meridian an encumbrance/security charge;
              requires separate rehypothecation election.
            </>
          )}
        </span>
        <span className="font-mono text-slate-500 text-[10px] hidden sm:inline">
          ISDA English Law CSA Para 11
        </span>
      </div>
    </div>
  );
};
