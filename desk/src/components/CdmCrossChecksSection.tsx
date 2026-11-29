import React, { useState, useMemo } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Scale,
  ArrowRight,
  Info,
  Check,
  FileCheck2,
} from 'lucide-react';
import { Asset } from '../types';
import type { EligibleCollateralSpecification } from '../cdm/cdm-subset';
import {
  runEligibilityEngineComparison,
  runCdmDivergencesCheck,
  type EngineComparisonResult,
} from '../mapper/mapperHelper';
import { CdmReferenceModal } from './CdmReferenceModal';

interface CdmCrossChecksSectionProps {
  schedule: EligibleCollateralSpecification;
  assets: Asset[];
}

export const CdmCrossChecksSection: React.FC<CdmCrossChecksSectionProps> = ({
  schedule,
  assets,
}) => {
  const [isDivergenceModalOpen, setIsDivergenceModalOpen] = useState(false);

  // Engine comparison (Desk vs Mapper 'intended')
  const engineResult: EngineComparisonResult = useMemo(() => {
    return runEligibilityEngineComparison(schedule, assets);
  }, [schedule, assets]);

  // Rosetta divergences
  const divergences = useMemo(() => {
    return runCdmDivergencesCheck(schedule, assets);
  }, [schedule, assets]);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm sm:text-base font-bold text-white">
              CDM Cross-Checks & Engine Verifications
            </h3>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
              Live Independent Verification
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Cross-verifies the Desk's eligibility decisions against the cdm-collateral-mapper engine and official Rosetta reference models.
          </p>
        </div>
      </div>

      {/* Verification Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Card 1: Engine Check (Desk vs Mapper Intended) */}
        <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase tracking-wider text-slate-400 font-bold flex items-center gap-1.5">
                <FileCheck2 className="w-3.5 h-3.5 text-amber-400" />
                Engine Agreement Check
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-mono font-bold ${
                  engineResult.allAgree
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                    : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                }`}
              >
                {engineResult.allAgree ? (
                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                ) : (
                  <AlertTriangle className="w-3 h-3 text-amber-400" />
                )}
                <span>
                  {engineResult.agreementPercentage}% ({engineResult.matchingCount}/{engineResult.totalAssets} assets)
                </span>
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Compares the Desk's native eligibility engine (<code className="text-amber-300 font-mono text-[11px]">evaluateEligibility</code>) against the independent{' '}
              <code className="text-amber-300 font-mono text-[11px]">cdm-collateral-mapper</code> engine (<code className="text-amber-300 font-mono text-[11px]">checkEligibility 'intended'</code>).
            </p>

            {engineResult.allAgree ? (
              <div className="p-2.5 rounded-lg bg-emerald-950/30 border border-emerald-800/40 text-emerald-300 text-xs font-mono flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Desk and Mapper engines agree identically on all eligibility verdicts, haircuts and limits.</span>
              </div>
            ) : (
              <div className="p-2.5 rounded-lg bg-amber-950/30 border border-amber-800/40 text-amber-300 text-xs font-mono">
                <span>Discrepancies identified on {engineResult.totalAssets - engineResult.matchingCount} assets.</span>
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-slate-900 text-[11px] font-mono text-slate-500 flex items-center justify-between">
            <span>Evaluated assets: {engineResult.totalAssets}</span>
            <span className="text-emerald-400 font-semibold">Dual-engine confirmed</span>
          </div>
        </div>

        {/* Card 2: CDM Rosetta Reference Check */}
        <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase tracking-wider text-slate-400 font-bold flex items-center gap-1.5">
                <Scale className="w-3.5 h-3.5 text-purple-400" />
                CDM Rosetta Reference Check
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-purple-500/10 text-purple-300 border border-purple-500/30">
                <span>{divergences.length} divergences</span>
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Tests against FINOS CDM's reference function (<code className="text-purple-300 font-mono text-[11px]">product-collateral-func.rosetta</code>), highlighting where strict reference implementations differ from English-law contract terms.
            </p>

            <div className="p-2.5 rounded-lg bg-purple-950/20 border border-purple-800/30 text-purple-200 text-xs font-mono flex items-center justify-between gap-2">
              <span className="truncate">
                {divergences.length > 0
                  ? `${divergences.length} assets have divergent interpretations in Rosetta reference`
                  : 'Zero divergences identified'}
              </span>
              <button
                onClick={() => setIsDivergenceModalOpen(true)}
                className="px-2.5 py-1 rounded bg-purple-900/60 hover:bg-purple-800 text-purple-200 border border-purple-700/60 text-xs font-bold transition shrink-0 cursor-pointer flex items-center gap-1"
              >
                <span>Compare</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-900 text-[11px] font-mono text-slate-500 flex items-center justify-between">
            <span>Reference: FINOS CDM Rosetta</span>
            <span className="text-purple-400 font-semibold">Inspect discrepancies</span>
          </div>
        </div>
      </div>

      {/* Divergence Modal */}
      <CdmReferenceModal
        isOpen={isDivergenceModalOpen}
        onClose={() => setIsDivergenceModalOpen(false)}
        divergences={divergences}
        assets={assets}
      />
    </div>
  );
};
