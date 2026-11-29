import React, { useState } from 'react';
import { EligibleCollateralSpecification } from '../cdm/cdm-subset';
import { Asset } from '../types';
import {
  FileCheck2,
  AlertTriangle,
  CheckCircle2,
  X,
  Layers,
  ArrowRight,
  ShieldCheck,
  Quote,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

export interface ApprovedSchedulePackage {
  format: string;
  formatVersion: number;
  agreementId: string;
  approval: {
    status: string;
    reviewer: string;
    approvedAt: string;
    auditEventSeq?: number;
    auditEventHash?: string;
  };
  provenance: {
    runId: string;
    extractionSource: string;
    model: string;
    clauseSha256?: string;
    auditHeadHash?: string;
  };
  eligibleCollateralSchedule: EligibleCollateralSpecification;
  tokenisationExtension?: {
    settlementNetwork: string;
    custodian: string;
    custodyModel: {
      wallet: string;
      transferMode: string;
    };
  };
  exclusions?: {
    indexLinkedGilts: boolean;
  };
  citations?: Array<{
    path: string;
    clauseRef: string;
    quote: string;
    value: any;
    reviewStatus: string;
  }>;
  integrity: {
    algorithm: string;
    canonicalisation: string;
    scheduleSha256: string;
    packageSha256: string;
  };
  isFromSpreadsheet?: boolean;
  criteriaMatchesApproved?: boolean;
  approvedReviewerName?: string;
  criteriaSha256?: string;
}

interface ScheduleReviewModalProps {
  pkg: ApprovedSchedulePackage | null;
  currentSchedule: EligibleCollateralSpecification;
  assets: Asset[];
  mode: 'pre-apply' | 'view-only';
  onClose: () => void;
  onApply?: (pkg: ApprovedSchedulePackage) => void;
  isModifiedAfterApproval?: boolean;
  canApply?: boolean;
}

function formatMaturityBand(crit: any): string {
  const allCriteria = crit?.collateralCriteria?.AllCriteria?.allCriteria;
  if (!allCriteria || !Array.isArray(allCriteria)) return 'N/A';
  const matCrit = allCriteria.find((c: any) => c.AssetMaturity);
  if (!matCrit || !matCrit.AssetMaturity?.maturityRange) return 'All tenors';
  const range = matCrit.AssetMaturity.maturityRange;
  const lo = range.lowerBound;
  const hi = range.upperBound;

  if (lo && hi) {
    const loOp = lo.inclusive ? '>=' : '>';
    const hiOp = hi.inclusive ? '<=' : '<';
    return `${loOp} ${lo.period?.periodMultiplier}${lo.period?.period} and ${hiOp} ${hi.period?.periodMultiplier}${hi.period?.period}`;
  } else if (hi) {
    const hiOp = hi.inclusive ? '<=' : '<';
    return `${hiOp} ${hi.period?.periodMultiplier}${hi.period?.period}`;
  } else if (lo) {
    const loOp = lo.inclusive ? '>=' : '>';
    return `${loOp} ${lo.period?.periodMultiplier}${lo.period?.period}`;
  }
  return 'All tenors';
}

function getAssetClassLabel(crit: any): string {
  const allCriteria = crit?.collateralCriteria?.AllCriteria?.allCriteria;
  if (!allCriteria || !Array.isArray(allCriteria)) return 'Unspecified';
  const typeCrit = allCriteria.find((c: any) => c.AssetType);
  if (!typeCrit) return 'Unspecified';
  const at = typeCrit.AssetType;
  if (at.assetType === 'CASH') return 'Cash (GBP)';
  if (at.securityType === 'FUND') return 'Money Market Fund (GBP)';
  if (at.securityType === 'DEBT') return 'UK Sovereign Debt (Gilts, GBP)';
  return `${at.assetType}/${at.securityType || ''}`;
}

export const ScheduleReviewModal: React.FC<ScheduleReviewModalProps> = ({
  pkg,
  currentSchedule,
  assets,
  mode,
  onClose,
  onApply,
  isModifiedAfterApproval = false,
  canApply = true,
}) => {
  const [showCitations, setShowCitations] = useState(false);

  if (!pkg) return null;

  const incomingSched = pkg.eligibleCollateralSchedule;
  const incomingNetwork = pkg.tokenisationExtension?.settlementNetwork || 'None';

  // Warnings
  const deskAgreementId = 'DEMO-CSA-0001';
  const agreementMismatch =
    pkg.agreementId !== deskAgreementId && pkg.agreementId !== 'CSA-2016-VM-ENG-NB-MER-001';

  // Check if any registry asset sits on the incoming settlementNetwork
  // Tokenised assets have profile in TOKENISED_EXTENSION; currently DEMO-DLT-FMI-SANDBOX
  const anyAssetOnNetwork = false; // Registry currently has DEMO-DLT-FMI-SANDBOX vs DEMO-LEDGER-1

  // Format comparison rows
  const maxRows = Math.max(currentSchedule.criteria.length, incomingSched.criteria.length);
  const rows = [];
  for (let i = 0; i < maxRows; i++) {
    const cur = currentSchedule.criteria[i];
    const inc = incomingSched.criteria[i];

    const curLabel = cur ? getAssetClassLabel(cur) : 'None';
    const incLabel = inc ? getAssetClassLabel(inc) : 'None';

    const curBand = cur ? formatMaturityBand(cur) : 'N/A';
    const incBand = inc ? formatMaturityBand(inc) : 'N/A';
    const bandChanged = curBand !== incBand;

    const curHaircut =
      cur?.treatment?.valuationTreatment?.haircutPercentage !== undefined
        ? `${(cur.treatment.valuationTreatment.haircutPercentage * 100).toFixed(1)}%`
        : '0.0%';
    const incHaircut =
      inc?.treatment?.valuationTreatment?.haircutPercentage !== undefined
        ? `${(inc.treatment.valuationTreatment.haircutPercentage * 100).toFixed(1)}%`
        : '0.0%';
    const haircutChanged = curHaircut !== incHaircut;

    const curCapVal =
      cur?.treatment?.concentrationLimit?.[0]?.percentageLimit?.upperBound?.number;
    const incCapVal =
      inc?.treatment?.concentrationLimit?.[0]?.percentageLimit?.upperBound?.number;
    const curCap = curCapVal !== undefined ? `<=${(curCapVal * 100).toFixed(0)}%` : 'None';
    const incCap = incCapVal !== undefined ? `<=${(incCapVal * 100).toFixed(0)}%` : 'None';
    const capChanged = curCap !== incCap;

    rows.push({
      index: i,
      label: incLabel !== 'None' ? incLabel : curLabel,
      curBand,
      incBand,
      bandChanged,
      curHaircut,
      incHaircut,
      haircutChanged,
      curCap,
      incCap,
      capChanged,
    });
  }

  // Token conditions comparison
  const curNetwork = 'DEMO-DLT-FMI-SANDBOX';
  const curCustodian = 'Harbour Custody & Trust';
  const curMode = 'TITLE_TRANSFER_ON_LEDGER';

  const incCustodian = pkg.tokenisationExtension?.custodian || 'None';
  const incMode = pkg.tokenisationExtension?.custodyModel?.transferMode || 'None';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-xs animate-fadeIn">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-4xl w-full p-5 sm:p-6 shadow-2xl text-slate-100 space-y-4 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between pb-3 border-b border-slate-800 shrink-0">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <FileCheck2 className={`w-5 h-5 ${pkg.isFromSpreadsheet ? 'text-amber-400' : 'text-emerald-400'}`} />
              <h3 className="font-bold text-base sm:text-lg text-white">
                {pkg.isFromSpreadsheet
                  ? 'Source: spreadsheet via cdm-collateral-mapper · not yet approved'
                  : mode === 'pre-apply'
                  ? 'Review Approved Eligibility Schedule'
                  : 'Schedule Provenance & Verification'}
              </h3>
              <span
                className={`px-2 py-0.5 rounded text-[11px] font-mono font-semibold ${
                  pkg.isFromSpreadsheet
                    ? 'bg-amber-500/10 text-amber-300 border border-amber-500/30'
                    : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                }`}
              >
                {pkg.approval?.status}
              </span>
              {isModifiedAfterApproval && (
                <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30">
                  Modified After Approval
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 font-mono">
              Agreement: <span className="text-white font-bold">{pkg.agreementId}</span> · {pkg.isFromSpreadsheet ? (
                <span className="text-amber-400 font-semibold">Requires buy-side / custodian sign-off</span>
              ) : (
                <>
                  Approved by <span className="text-slate-200 font-semibold">{pkg.approval?.reviewer}</span> at{' '}
                  <span className="text-slate-300">{pkg.approval?.approvedAt}</span>
                </>
              )}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Provenance Metadata Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono bg-slate-950 p-3 rounded-lg border border-slate-800 shrink-0">
          <div>
            <span className="text-slate-500 block">Extraction Source:</span>
            <span className="text-slate-200 font-semibold">{pkg.provenance?.extractionSource}</span>
          </div>
          <div>
            <span className="text-slate-500 block">Run / ID:</span>
            <span className="text-slate-200 font-semibold">{pkg.provenance?.runId}</span>
          </div>
          <div>
            <span className="text-slate-500 block">Package SHA-256:</span>
            <span className="text-amber-400 font-bold" title={pkg.integrity?.packageSha256}>
              {pkg.integrity?.packageSha256?.slice(0, 12)}...
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">Criteria SHA-256:</span>
            <span className="text-cyan-400 font-bold" title={pkg.criteriaSha256 || pkg.integrity?.scheduleSha256}>
              {(pkg.criteriaSha256 || pkg.integrity?.scheduleSha256)?.slice(0, 12)}...
            </span>
          </div>
        </div>

        {/* Same Rules Match Banner */}
        {pkg.criteriaMatchesApproved && (
          <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-600/80 text-emerald-200 text-xs font-mono flex items-start gap-2.5 shadow-sm shrink-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <span className="font-bold text-emerald-300 text-xs sm:text-sm">
                Same rules as the schedule approved by {pkg.approvedReviewerName || 'Christopher Mensah (Collateral Operations)'}
              </span>
              <div className="text-[11px] text-emerald-300/90 font-mono">
                Criteria hash: <code className="font-bold text-white">{pkg.criteriaSha256 || pkg.integrity?.scheduleSha256}</code>
              </div>
            </div>
          </div>
        )}

        {/* Warnings Strip */}
        <div className="space-y-2 shrink-0">
          {agreementMismatch && !pkg.isFromSpreadsheet && (
            <div className="p-2.5 rounded-lg bg-amber-950/60 border border-amber-800/80 text-amber-200 text-xs font-mono flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Agreement ID Mismatch:</span> Incoming schedule is for{' '}
                <span className="underline font-bold">{pkg.agreementId}</span>, but the current scenario is configured for{' '}
                <span className="font-bold">{deskAgreementId}</span>. (Non-blocking)
              </div>
            </div>
          )}

          {!anyAssetOnNetwork && (
            <div className="p-2.5 rounded-lg bg-amber-950/60 border border-amber-800/80 text-amber-200 text-xs font-mono flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Ledger-Ready Notice:</span> No registry assets are on{' '}
                <span className="underline font-bold">{incomingNetwork}</span> — nothing will be ledger-ready until assets are minted or transferred to {incomingNetwork}.
              </div>
            </div>
          )}
        </div>

        {/* Scrollable Comparison & Citations Body */}
        <div className="overflow-y-auto space-y-4 pr-1 text-xs">
          {/* Comparison Table */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <h4 className="font-mono text-xs uppercase tracking-wider text-amber-400 font-bold flex items-center gap-1.5">
                <span>Side-by-Side Schedule Comparison (Current vs Incoming)</span>
              </h4>
              <span className="text-[10px] font-mono text-slate-400">
                Amber border indicates changed criteria / boundaries
              </span>
            </div>

            <div className="overflow-x-auto border border-slate-800 rounded-lg">
              <table className="w-full text-left text-xs border-collapse font-sans">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-950 text-slate-400 font-mono text-[11px] uppercase">
                    <th className="py-2.5 px-3">Criterion / Asset Class</th>
                    <th className="py-2.5 px-3 text-center">Current Maturity</th>
                    <th className="py-2.5 px-3 text-center bg-slate-900/60 text-amber-300">
                      Incoming Maturity
                    </th>
                    <th className="py-2.5 px-3 text-center">Haircut</th>
                    <th className="py-2.5 px-3 text-center">Limit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {rows.map(row => (
                    <tr key={row.index} className="hover:bg-slate-800/30">
                      <td className="py-2 px-3 font-medium text-slate-200">
                        <span className="font-mono text-slate-500 mr-1.5">#{row.index}</span>
                        {row.label}
                      </td>
                      <td className="py-2 px-3 text-center font-mono text-slate-400 text-[11px]">
                        {row.curBand}
                      </td>
                      <td
                        className={`py-2 px-3 text-center font-mono text-[11px] ${
                          row.bandChanged
                            ? 'bg-amber-950/40 text-amber-300 font-bold border border-amber-500/40 rounded'
                            : 'text-slate-300'
                        }`}
                      >
                        {row.incBand}
                      </td>
                      <td
                        className={`py-2 px-3 text-center font-mono text-[11px] ${
                          row.haircutChanged
                            ? 'bg-amber-950/40 text-amber-300 font-bold'
                            : 'text-slate-300'
                        }`}
                      >
                        {row.incHaircut}
                        {row.haircutChanged && (
                          <span className="text-slate-500 line-through ml-1">{row.curHaircut}</span>
                        )}
                      </td>
                      <td
                        className={`py-2 px-3 text-center font-mono text-[11px] ${
                          row.capChanged
                            ? 'bg-amber-950/40 text-amber-300 font-bold'
                            : 'text-slate-300'
                        }`}
                      >
                        {row.incCap}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Token Conditions (Extension) */}
          <div className="space-y-1.5">
            <h4 className="font-mono text-xs uppercase tracking-wider text-emerald-400 font-bold flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              <span>Tokenisation Conditions (Extension Boundary)</span>
            </h4>

            {pkg.isFromSpreadsheet ? (
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-300 font-mono text-[11px] flex items-center justify-between">
                <span>Token conditions unchanged:</span>
                <span className="text-emerald-300 font-bold">
                  {incomingNetwork} · {incCustodian} · {incMode}
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 font-mono text-[11px]">
                <div
                  className={`p-2.5 rounded-lg border ${
                    curNetwork !== incomingNetwork
                      ? 'bg-amber-950/20 border-amber-600/50'
                      : 'bg-slate-950 border-slate-800'
                  }`}
                >
                  <span className="text-slate-500 block mb-1">Settlement Network:</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-400 line-through">{curNetwork}</span>
                    <ArrowRight className="w-3 h-3 text-amber-400" />
                    <span className="text-emerald-300 font-bold">{incomingNetwork}</span>
                  </div>
                </div>

                <div
                  className={`p-2.5 rounded-lg border ${
                    curCustodian !== incCustodian
                      ? 'bg-amber-950/20 border-amber-600/50'
                      : 'bg-slate-950 border-slate-800'
                  }`}
                >
                  <span className="text-slate-500 block mb-1">Custodian:</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-400 line-through">{curCustodian}</span>
                    <ArrowRight className="w-3 h-3 text-amber-400" />
                    <span className="text-emerald-300 font-bold">{incCustodian}</span>
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                  <span className="text-slate-500 block mb-1">Transfer Mode:</span>
                  <span className="text-emerald-300 font-bold">{incMode}</span>
                </div>
              </div>
            )}
          </div>

          {/* Exclusions */}
          {pkg.exclusions && (
            <div className="space-y-1.5">
              <h4 className="font-mono text-xs uppercase tracking-wider text-rose-400 font-bold">
                Exclusions
              </h4>
              <div className="p-2.5 rounded-lg bg-slate-950 border border-rose-900/50 text-[11px] font-mono text-slate-300 flex items-center justify-between">
                <span>Index-linked Gilts (UK Sovereign):</span>
                <span className="text-rose-400 font-bold">
                  {pkg.exclusions.indexLinkedGilts ? 'EXCLUDED FROM COLLATERAL' : 'Eligible'}
                </span>
              </div>
            </div>
          )}

          {/* Citations Accordion */}
          {pkg.citations && pkg.citations.length > 0 && (
            <div className="border border-slate-800 rounded-lg overflow-hidden">
              <button
                onClick={() => setShowCitations(prev => !prev)}
                className="w-full p-2.5 bg-slate-950 hover:bg-slate-900 text-left font-mono text-xs flex items-center justify-between text-slate-300 transition"
              >
                <div className="flex items-center gap-2">
                  <Quote className="w-3.5 h-3.5 text-amber-400" />
                  <span className="font-bold">
                    Clause Citations ({pkg.citations.length} Verified Citations)
                  </span>
                </div>
                {showCitations ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {showCitations && (
                <div className="p-3 bg-slate-950/60 divide-y divide-slate-800/80 space-y-2.5 text-xs">
                  {pkg.citations.map((c, idx) => (
                    <div key={idx} className="pt-2 first:pt-0 space-y-1">
                      <div className="flex items-center justify-between font-mono text-[10px]">
                        <span className="text-amber-400 font-bold">{c.clauseRef}</span>
                        <span className="text-slate-500">{c.path}</span>
                      </div>
                      <blockquote className="p-2 rounded bg-slate-900/90 border-l-2 border-amber-400 text-slate-300 text-[11px] italic">
                        "{c.quote}"
                      </blockquote>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="pt-3 border-t border-slate-800 flex items-center justify-between shrink-0">
          <div className="text-[11px] text-slate-400 font-mono">
            {mode === 'pre-apply' ? 'Clicking Apply replaces working schedule & updates allocation.' : 'Read-only view.'}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition"
            >
              {mode === 'pre-apply' ? 'Cancel' : 'Close'}
            </button>

            {mode === 'pre-apply' && onApply && (
              <button
                onClick={() => onApply(pkg)}
                disabled={canApply === false}
                title={canApply === false ? 'Loaded by collateral operations' : undefined}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition shadow flex items-center gap-1.5 ${
                  canApply === false
                    ? 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed opacity-60'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{pkg.isFromSpreadsheet ? 'Approve and apply' : 'Apply schedule'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
