import React from 'react';
import { Asset } from '../types';
import { EligibleCollateralSpecification } from '../cdm/cdm-subset';
import { TOKENISED_EXTENSION } from '../lib/cdmService';
import { useScenario } from '../context/ScenarioContext';
import {
  X,
  FileSpreadsheet,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  Cpu,
  Layers,
  Quote,
} from 'lucide-react';

interface CdmWhyEligibleModalProps {
  asset: Asset | null;
  schedule: EligibleCollateralSpecification;
  onClose: () => void;
  onCheckTokenAttributes?: (assetId: string) => void;
}

export const CdmWhyEligibleModal: React.FC<CdmWhyEligibleModalProps> = ({
  asset,
  schedule,
  onClose,
  onCheckTokenAttributes,
}) => {
  const { scheduleCitations, scheduleProvenance, importedPackage } = useScenario();

  if (!asset) return null;

  const isImportedActive =
    scheduleProvenance !== 'builtin' && scheduleCitations && scheduleCitations.length > 0;

  const criterionCitations =
    isImportedActive && asset.cdmMatchedIndex !== null && asset.cdmMatchedIndex !== undefined
      ? scheduleCitations.filter(c => c.path.startsWith(`criteria[${asset.cdmMatchedIndex}]`))
      : [];

  const extensionCitations = isImportedActive
    ? scheduleCitations.filter(c => c.path.startsWith('extension.'))
    : [];

  const exclusionCitations =
    isImportedActive && asset.exclusionReason
      ? scheduleCitations.filter(c => c.path.startsWith('exclusions.'))
      : [];

  const matchedCriterion =
    asset.cdmMatchedIndex !== null && asset.cdmMatchedIndex !== undefined
      ? schedule.criteria[asset.cdmMatchedIndex]
      : null;

  const profile = TOKENISED_EXTENSION.tokenisationProfiles.find(
    p => p.assetIdentifier === asset.isin || p.assetIdentifier === asset.id
  );

  const hasSettlementNetwork = Boolean(
    profile?.settlementNetwork ||
    asset.tokenAttributes?.settlementNetwork ||
    asset.form === 'tokenised'
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs animate-fadeIn">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl text-slate-100 space-y-4 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between pb-3 border-b border-slate-800 shrink-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-amber-400" />
              <h3 className="font-bold text-base sm:text-lg text-white">
                CDM Eligibility & Trace: {asset.name}
              </h3>
            </div>
            <p className="text-xs text-slate-400 font-mono">
              Asset ID: {asset.isin} · Form: {asset.form.toUpperCase()} · Currency: {asset.currency || 'GBP'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status Highlights */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs shrink-0">
          <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800">
            <span className="text-[10px] font-mono uppercase text-slate-400 block mb-0.5">
              CDM Status
            </span>
            <span
              className={`font-semibold font-mono flex items-center gap-1 ${
                asset.cdmEligible ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {asset.cdmEligible ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Eligible</span>
                </>
              ) : (
                <>
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Ineligible</span>
                </>
              )}
            </span>
          </div>

          <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800">
            <span className="text-[10px] font-mono uppercase text-slate-400 block mb-0.5">
              Ledger-Ready (Ext)
            </span>
            <span
              className={`font-semibold font-mono flex items-center gap-1 ${
                asset.ledgerReady ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {asset.ledgerReady ? (
                <>
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>YES (Approved)</span>
                </>
              ) : (
                <>
                  <XCircle className="w-3.5 h-3.5" />
                  <span>NO (Traditional)</span>
                </>
              )}
            </span>
          </div>

          <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800">
            <span className="text-[10px] font-mono uppercase text-slate-400 block mb-0.5">
              Matched Rule
            </span>
            <span className="font-semibold font-mono text-cyan-400">
              {asset.cdmMatchedIndex !== null && asset.cdmMatchedIndex !== undefined
                ? `criteria[${asset.cdmMatchedIndex}]`
                : 'None'}
            </span>
          </div>

          <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800">
            <span className="text-[10px] font-mono uppercase text-slate-400 block mb-0.5">
              CDM Haircut / Cap
            </span>
            <span className="font-semibold font-mono text-white">
              {asset.haircut}% / {asset.concentrationCap}%
            </span>
          </div>
        </div>

        {/* Scrollable Trace & Extension Section */}
        <div className="overflow-y-auto space-y-4 pr-1 text-xs">
          {/* CDM Evaluation Trace Tree */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-wider text-amber-400 font-bold flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5" />
                CDM Evaluation Trace (AllCriteria / AnyCriteria Tree)
              </span>
              <span className="text-[10px] font-mono text-slate-400">
                Rule engine: src/cdm/cdm-eligibility.ts
              </span>
            </div>

            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 font-mono text-[11px] leading-relaxed space-y-1">
              {asset.cdmTrace && asset.cdmTrace.length > 0 ? (
                asset.cdmTrace.map((line, idx) => {
                  const isMatchHeader = line.includes('→ MATCH');
                  const isPass = line.trim().startsWith('✓') || isMatchHeader;
                  const isFail = line.trim().startsWith('✗') || line.includes('→ no match');
                  return (
                    <div
                      key={idx}
                      className={`${
                        isMatchHeader
                          ? 'text-cyan-300 font-bold pt-1 pb-0.5 border-t border-slate-800/60 first:border-0 first:pt-0'
                          : isPass
                          ? 'text-emerald-400'
                          : isFail
                          ? 'text-slate-400/90'
                          : 'text-slate-300'
                      }`}
                    >
                      {line}
                    </div>
                  );
                })
              ) : (
                <div className="text-slate-400 italic">No trace generated.</div>
              )}
            </div>
          </div>

          {/* Tokenised Extension Profile */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-wider text-emerald-400 font-bold flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" />
                Tokenisation Profile (Proposed Extension — Not in CDM)
              </span>
              {hasSettlementNetwork && (
                <button
                  onClick={() => {
                    onClose();
                    onCheckTokenAttributes?.(asset.id);
                    setTimeout(() => {
                      document.getElementById('token-attributes-panel')?.scrollIntoView({ behavior: 'smooth' });
                    }, 100);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-amber-400 hover:text-amber-300 font-mono font-semibold underline underline-offset-2 transition"
                >
                  <Layers className="w-3 h-3 text-amber-400" />
                  <span>Check token attributes</span>
                </button>
              )}
            </div>

            {profile ? (
              <div className="p-3 rounded-lg bg-slate-950 border border-emerald-900/50 grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-300 font-mono text-[11px]">
                <div>
                  <span className="text-slate-400">Settlement Network: </span>
                  <span className="text-emerald-300 font-bold">{profile.settlementNetwork}</span>
                </div>
                <div>
                  <span className="text-slate-400">Token Standard: </span>
                  <span className="text-white">{profile.tokenStandard}</span>
                </div>
                <div>
                  <span className="text-slate-400">Token Issuer: </span>
                  <span className="text-white">{profile.tokenIssuer}</span>
                </div>
                <div>
                  <span className="text-slate-400">Underlying Issuer: </span>
                  <span className="text-white">{profile.underlyingIssuer}</span>
                </div>
                <div>
                  <span className="text-slate-400">Custody Model: </span>
                  <span className="text-white">
                    {profile.custodyModel.wallet} / {profile.custodyModel.transferMode}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Operating Hours: </span>
                  <span className="text-amber-400 font-bold">{profile.operatingHours}</span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-slate-400">Finality Point: </span>
                  <span className="text-slate-300">{profile.settlementFinalityPoint}</span>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-slate-400 text-xs italic">
                Traditional instrument — no tokenisation profile found. Fails out-of-hours SettlementNetwork check.
              </div>
            )}
          </div>

          {/* Clause Citations (Clause-to-CDM Agent Provenance) */}
          {isImportedActive &&
            (criterionCitations.length > 0 ||
              extensionCitations.length > 0 ||
              exclusionCitations.length > 0) && (
              <div className="space-y-2 p-3 rounded-lg bg-slate-950 border border-amber-600/40">
                <div className="flex flex-wrap items-center justify-between gap-1 pb-1 border-b border-slate-800">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-amber-400 font-bold flex items-center gap-1.5">
                    <Quote className="w-3.5 h-3.5 text-amber-400" />
                    <span>Approved Clause Citations (CSA Source Attribution)</span>
                  </span>
                  {importedPackage?.approval?.reviewer && (
                    <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950 px-1.5 py-0.5 rounded border border-emerald-800">
                      Approved by {importedPackage.approval.reviewer}
                    </span>
                  )}
                </div>

                {/* Criterion Citation */}
                {criterionCitations.map((c, i) => (
                  <div key={`crit-${i}`} className="space-y-1">
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span className="text-amber-300 font-bold">Clause {c.clauseRef}</span>
                      <span className="text-slate-500">{c.path}</span>
                    </div>
                    <blockquote className="p-2 rounded bg-slate-900 border-l-2 border-amber-400 text-slate-200 text-xs italic font-sans leading-relaxed">
                      "{c.quote}"
                    </blockquote>
                  </div>
                ))}

                {/* Extension Citations */}
                {extensionCitations.length > 0 && (
                  <div className="pt-2 border-t border-slate-800/80 space-y-2">
                    <span className="font-mono text-[10px] uppercase text-emerald-400 font-semibold block">
                      Tokenisation Extension Citations
                    </span>
                    {extensionCitations.map((c, i) => (
                      <div key={`ext-${i}`} className="space-y-1">
                        <div className="flex items-center justify-between font-mono text-[10px]">
                          <span className="text-emerald-300 font-bold">Clause {c.clauseRef}</span>
                          <span className="text-slate-500">{c.path}</span>
                        </div>
                        <blockquote className="p-2 rounded bg-slate-900 border-l-2 border-emerald-400 text-slate-200 text-xs italic font-sans leading-relaxed">
                          "{c.quote}"
                        </blockquote>
                      </div>
                    ))}
                  </div>
                )}

                {/* Exclusion Citations */}
                {exclusionCitations.length > 0 && (
                  <div className="pt-2 border-t border-slate-800/80 space-y-2">
                    <span className="font-mono text-[10px] uppercase text-rose-400 font-semibold block">
                      Exclusion Citation
                    </span>
                    {exclusionCitations.map((c, i) => (
                      <div key={`excl-${i}`} className="space-y-1">
                        <div className="flex items-center justify-between font-mono text-[10px]">
                          <span className="text-rose-400 font-bold">Clause {c.clauseRef}</span>
                          <span className="text-slate-500">{c.path}</span>
                        </div>
                        <blockquote className="p-2 rounded bg-slate-900 border-l-2 border-rose-500 text-rose-200 text-xs italic font-sans leading-relaxed">
                          "{c.quote}"
                        </blockquote>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-800 flex items-center justify-between shrink-0">
          <div>
            {hasSettlementNetwork && (
              <button
                onClick={() => {
                  onClose();
                  onCheckTokenAttributes?.(asset.id);
                  setTimeout(() => {
                    document.getElementById('token-attributes-panel')?.scrollIntoView({ behavior: 'smooth' });
                  }, 100);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-mono font-semibold transition"
              >
                <Layers className="w-3.5 h-3.5 text-amber-400" />
                <span>Check token attributes</span>
              </button>
            )}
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
