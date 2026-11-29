import React, { useState } from 'react';
import { useAgent } from '../../context/AgentContext';
import { buildSpecFromProposals } from '../../scenario/scenario-data';
import { extensionFromProposals } from '../../extraction/proposals-from-extraction';
import { Download, CheckCircle2, ShieldCheck, FileJson, AlertTriangle, Archive, FileArchive } from 'lucide-react';

export const Stage5Export: React.FC = () => {
  const {
    proposals,
    variantId,
    activeRun,
    auditEvents,
    postingsResults,
  } = useAgent();

  const [downloadSuccess1, setDownloadSuccess1] = useState(false);
  const [downloadSuccess2, setDownloadSuccess2] = useState(false);

  const approvedSpec = buildSpecFromProposals(proposals, variantId);

  // Download 1: Approved Schedule CDM JSON (loadable by Collateral Mobility Desk)
  const downloadApprovedSchedule = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(approvedSpec, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', 'approved-schedule-DEMO-CSA-0001.json');
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();

    setDownloadSuccess1(true);
    setTimeout(() => setDownloadSuccess1(false), 3000);
  };

  // Download 2: Full Run JSON (includes citations, reviewer decisions, hash chain)
  const downloadFullRun = () => {
    const fullRunPayload = {
      _note: 'DEMO-CSA-0001 Full Extraction & Audit Run. Illustrative — not market data, not ISDA wording.',
      agreementId: 'DEMO-CSA-0001',
      runId: activeRun?.runId || `RUN-${Date.now()}`,
      model: activeRun?.model || 'models/gemini-3.8-flash',
      mode: activeRun?.mode || 'live',
      capturedAt: activeRun?.capturedAt || new Date().toISOString(),
      proposals,
      approvedCdmSpecification: approvedSpec,
      tokenisationExtension: extensionFromProposals(proposals),
      extractionSource: activeRun?.source,
      postingsEnforcementResults: postingsResults,
      auditHashChain: auditEvents,
    };

    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(fullRunPayload, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', 'full-run-DEMO-CSA-0001.json');
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();

    setDownloadSuccess2(true);
    setTimeout(() => setDownloadSuccess2(false), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Intro */}
      <div className="bg-slate-50 dark:bg-slate-800/60 p-5 rounded-xl border border-slate-200 dark:border-slate-700">
        <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-emerald-500" />
          <span>Stage 5: Cryptographic Record & Export</span>
        </h3>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
          Export the human-approved CDM schedule ready for production ingestion by the Collateral Mobility Desk,
          and download the full audited run packet verified by SHA-256 hash chaining.
        </p>
      </div>

      {/* Download Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Download 1 */}
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6 flex flex-col justify-between shadow-sm">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <FileJson className="w-5 h-5 text-indigo-500" />
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                1. Approved Schedule (CDM JSON)
              </h4>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mb-4">
              Pure FINOS Common Domain Model <code>EligibleCollateralSpecification</code> containing the
              exact criteria, valuation percentages, haircuts and concentration limits approved in Stage 3.
            </p>
            <div className="p-3 rounded bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-[11px] font-mono text-slate-600 dark:text-slate-400 mb-4 space-y-1">
              <div>Filename: <strong>approved-schedule-DEMO-CSA-0001.json</strong></div>
              <div>Type: CDM Specification</div>
              <div>Target: Collateral Mobility Desk</div>
            </div>
          </div>

          <button
            onClick={downloadApprovedSchedule}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition-all cursor-pointer"
          >
            {downloadSuccess1 ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                <span>Downloaded Successfully!</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Download CDM JSON</span>
              </>
            )}
          </button>
        </div>

        {/* Download 2 */}
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6 flex flex-col justify-between shadow-sm">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <ShieldCheck className="w-5 h-5 text-emerald-500" />
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                2. Full Run Packet & Hash Chain
              </h4>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mb-4">
              Comprehensive compliance packet containing clause citations, reviewer decisions,
              tokenisation extension rules, test postings outcomes, and the complete SHA-256 audit trail.
            </p>
            <div className="p-3 rounded bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-[11px] font-mono text-slate-600 dark:text-slate-400 mb-4 space-y-1">
              <div>Filename: <strong>full-run-DEMO-CSA-0001.json</strong></div>
              <div>Events: <strong>{auditEvents.length} chained blocks</strong></div>
              <div>Integrity: SHA-256 canonical hash</div>
            </div>
          </div>

          <button
            onClick={downloadFullRun}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-all cursor-pointer"
          >
            {downloadSuccess2 ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-white" />
                <span>Downloaded Successfully!</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Download Full Run JSON</span>
              </>
            )}
          </button>
        </div>

        {/* Download 3: Complete Project Archive Bundle */}
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6 flex flex-col justify-between shadow-sm">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Archive className="w-5 h-5 text-amber-500" />
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                3. Current Version Codebase (v0)
              </h4>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mb-4">
              Complete offline source code, scenario clauses, golden schedules, deterministic validator,
              evaluator bridge, and test suite bundled into a ready-to-run package.
            </p>
            <div className="p-3 rounded bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-[11px] font-mono text-slate-600 dark:text-slate-400 mb-4 space-y-1">
              <div>Archive: <strong>clause-to-cdm-agent-v0.zip</strong></div>
              <div>Size: <strong>~95 KB</strong> (clean source archive)</div>
              <div>Alternative: <a href="/api/download/tar" className="text-indigo-600 dark:text-cyan-400 underline">tar.gz format</a></div>
            </div>
          </div>

          <a
            href="/api/download/zip"
            download="clause-to-cdm-agent-v0.zip"
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-sm transition-all cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download Version Archive (.ZIP)</span>
          </a>
        </div>
      </div>
    </div>
  );
};
