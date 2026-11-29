import React, { useState } from 'react';
import { useScenario } from '../../context/ScenarioContext';
import { Asset, SettlementAssetType } from '../../types';
import { formatGbp, formatPercent } from '../../lib/optimiser';
import {
  CANDIDATE_ASSET_RANKINGS,
  SETTLEMENT_ASSET_OPTIONS,
} from '../../lib/constants';
import {
  FileSpreadsheet,
  CheckCircle,
  XCircle,
  HelpCircle,
  Sliders,
  ShieldCheck,
  Star,
  Info,
  RotateCcw,
  Check,
  Building,
  Coins,
  Landmark,
  Eye,
  AlertTriangle,
  Upload,
  Database,
  FileCode,
} from 'lucide-react';
import { CdmWhyEligibleModal } from '../CdmWhyEligibleModal';
import { CdmCrossChecksSection } from '../CdmCrossChecksSection';
import { TokenAttributesPanel } from '../TokenAttributesPanel';
import { SAMPLES, KNOWN_FIELD_MAPS, convertRecordMappingToDeskAssets } from '../../mapper/mapperHelper';
import { mapRecords, parseCsv } from '../../mapper/index';

export const WhatTab: React.FC = () => {
  const {
    assets,
    updateAsset,
    resetAssets,
    resetCdmSchedule,
    cdmSchedule,
    updateCdmScheduleHaircut,
    updateCdmScheduleMmfInclusion,
    updateCdmScheduleMmfCap,
    cdmViolations,
    inspectingAsset,
    setInspectingAsset,
    settlementAsset,
    setSettlementAsset,
    optimisationResult,
    openExplain,
    currentRole,
    loadApprovedScheduleFile,
    loadSampleSchedule,
    verificationErrors,
    dismissVerificationErrors,
    holdingsSource,
    openHoldingsModal,
    loadSpreadsheetScheduleCsv,
    applyImportedHoldings,
  } = useScenario();

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const scheduleCsvInputRef = React.useRef<HTMLInputElement | null>(null);
  const canLoadSchedule = currentRole === 'buy_side' || currentRole === 'custodian';

  const [activeFilter, setActiveFilter] = useState<'all' | 'tokenised' | 'traditional'>('all');
  const [tokenPanelSelectedAssetId, setTokenPanelSelectedAssetId] = useState<string | undefined>(undefined);

  const filteredAssets = assets.filter(a => {
    if (activeFilter === 'tokenised') return a.form === 'tokenised';
    if (activeFilter === 'traditional') return a.form === 'traditional';
    return true;
  });

  const totalPortfolioValue = assets.reduce((sum, a) => sum + a.value, 0);
  const totalEligibleValue = assets
    .filter(a => a.eligible)
    .reduce((sum, a) => sum + a.value * (1 - a.haircut / 100), 0);

  const selectedSettlementOption =
    SETTLEMENT_ASSET_OPTIONS.find(o => o.id === settlementAsset) ||
    SETTLEMENT_ASSET_OPTIONS[0];

  return (
    <div className="space-y-6 pb-12">
      {/* In One Line Summary Banner */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 sm:p-5 relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <span className="text-[11px] font-mono uppercase tracking-wider text-amber-400 font-semibold flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              In One Line
            </span>
            <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
              High-quality liquid assets exist on balance sheets, but cannot settle out of hours
              without tokenised representations.
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              We upgrade existing CSA Paragraph 11 eligible instruments—starting with yield-bearing
              MMFs and UK Gilts—onto 24/7 atomic settlement rails, preserving sovereign credit
              quality and legal certainty.
            </p>
          </div>

          <button
            onClick={() =>
              openExplain({
                title: 'Collateral Eligibility Schedule & Tokenisation Boundary',
                category: 'asset',
                summary:
                  'Why institutional adoption begins with MMF units and sovereign debt rather than crypto or equities.',
                details: {
                  eligibleCapacity: formatGbp(totalEligibleValue),
                  portfolioTotal: formatGbp(totalPortfolioValue),
                },
              })
            }
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium self-start md:self-center transition shrink-0"
          >
            <HelpCircle className="w-4 h-4 text-amber-400" />
            <span>Explain Asset Rationale</span>
          </button>
        </div>

        {/* Schedule capacity badge */}
        <div className="mt-4 pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-4">
            <div>
              <span className="text-slate-400">Total Liquid Holdings: </span>
              <span className="font-mono font-bold text-white">{formatGbp(totalPortfolioValue)}</span>
            </div>
            <div className="border-l border-slate-800 pl-4">
              <span className="text-slate-400">Eligible Capacity (Post-Haircut): </span>
              <span className="font-mono font-bold text-emerald-400">
                {formatGbp(totalEligibleValue)}
              </span>
            </div>
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            All haircuts and caps are illustrative defaults and fully editable
          </span>
        </div>
      </div>

      {/* SECTION 1: Asset Registry & Eligibility Schedule Editor */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm sm:text-base font-bold text-white">
                Asset Registry & CSA Paragraph 11 Eligibility Schedule
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Toggle eligibility, adjust haircuts, and inspect out-of-hours settlement windows.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* CDM checks: 0 violations badge */}
            {cdmViolations.length === 0 ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-mono font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                <span>CDM checks: 0 violations</span>
              </span>
            ) : (
              <div className="relative group">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-mono font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/40 cursor-help">
                  <XCircle className="w-3.5 h-3.5 text-rose-400" />
                  <span>CDM checks: {cdmViolations.length} violations</span>
                </span>
                <div className="absolute right-0 top-full mt-1 z-30 hidden group-hover:block w-72 p-2.5 rounded-lg bg-slate-950 border border-rose-800 text-rose-300 text-[11px] font-mono shadow-xl">
                  <div className="font-bold text-rose-400 mb-1">CDM Validation Violations:</div>
                  <ul className="list-disc list-inside space-y-1">
                    {cdmViolations.map((v, i) => (
                      <li key={i}>{v}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* Filter buttons */}
            <div className="inline-flex rounded-md p-0.5 bg-slate-950 border border-slate-800 text-xs">
              <button
                onClick={() => setActiveFilter('all')}
                className={`px-2.5 py-1 rounded transition ${
                  activeFilter === 'all'
                    ? 'bg-slate-800 text-white font-medium'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                All ({assets.length})
              </button>
              <button
                onClick={() => setActiveFilter('tokenised')}
                className={`px-2.5 py-1 rounded transition ${
                  activeFilter === 'tokenised'
                    ? 'bg-emerald-950 text-emerald-300 border border-emerald-800 font-medium'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Tokenised
              </button>
              <button
                onClick={() => setActiveFilter('traditional')}
                className={`px-2.5 py-1 rounded transition ${
                  activeFilter === 'traditional'
                    ? 'bg-slate-800 text-white font-medium'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Traditional
              </button>
            </div>

            {/* Hidden file pickers */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={e => {
                if (e.target.files?.[0]) {
                  loadApprovedScheduleFile(e.target.files[0]);
                }
                e.target.value = '';
              }}
            />
            <input
              ref={scheduleCsvInputRef}
              type="file"
              accept=".csv"
              className="hidden"
              onChange={e => {
                const file = e.target.files?.[0];
                if (file) {
                  file.text().then(text => loadSpreadsheetScheduleCsv(text, file.name));
                }
                e.target.value = '';
              }}
            />

            {/* Load Approved Schedule Button & Sample Link */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={!canLoadSchedule}
                title={canLoadSchedule ? "Load an approved schedule package (.json) from Clause-to-CDM Agent" : "Loaded by collateral operations"}
                className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded border font-medium transition ${
                  canLoadSchedule
                    ? 'bg-emerald-950/70 hover:bg-emerald-900 text-emerald-300 border-emerald-700/80 cursor-pointer shadow-sm'
                    : 'bg-slate-900 text-slate-500 border-slate-800 cursor-not-allowed opacity-60'
                }`}
              >
                <Upload className="w-3 h-3 text-emerald-400" />
                <span>Load approved schedule</span>
              </button>

              <button
                onClick={canLoadSchedule ? loadSampleSchedule : undefined}
                disabled={!canLoadSchedule}
                title={canLoadSchedule ? "Load DEMO-CSA-0001 sample approved schedule" : "Loaded by collateral operations"}
                className={`text-[11px] font-mono underline underline-offset-2 transition px-1 ${
                  canLoadSchedule
                    ? 'text-amber-400 hover:text-amber-300 cursor-pointer'
                    : 'text-slate-600 cursor-not-allowed no-underline'
                }`}
              >
                Load sample
              </button>
            </div>

            {/* Import Schedule (CSV) Button & Sample Links */}
            <div className="flex items-center gap-1.5 border-l border-slate-800 pl-2">
              <button
                onClick={() => scheduleCsvInputRef.current?.click()}
                disabled={!canLoadSchedule}
                title={canLoadSchedule ? "Import schedule rules from spreadsheet (.csv)" : "Loaded by collateral operations"}
                className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded border font-medium transition ${
                  canLoadSchedule
                    ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700 cursor-pointer shadow-sm'
                    : 'bg-slate-900 text-slate-500 border-slate-800 cursor-not-allowed opacity-60'
                }`}
              >
                <FileSpreadsheet className="w-3 h-3 text-amber-400" />
                <span>Import schedule (CSV)</span>
              </button>

              <button
                onClick={() => {
                  if (canLoadSchedule) {
                    loadSpreadsheetScheduleCsv(
                      SAMPLES.schedules['demo-csa-0001-schedule.csv'].raw,
                      'demo-csa-0001-schedule.csv'
                    );
                  }
                }}
                disabled={!canLoadSchedule}
                title="Load DEMO-CSA-0001 CSV schedule"
                className={`text-[11px] font-mono underline underline-offset-2 transition px-1 ${
                  canLoadSchedule
                    ? 'text-amber-400 hover:text-amber-300 cursor-pointer'
                    : 'text-slate-600 cursor-not-allowed no-underline'
                }`}
              >
                DEMO CSV
              </button>
              <span className="text-slate-600">·</span>
              <button
                onClick={() => {
                  if (canLoadSchedule) {
                    loadSpreadsheetScheduleCsv(
                      SAMPLES.schedules['northbank-meridian-eligibility-schedule.csv'].raw,
                      'northbank-meridian-eligibility-schedule.csv'
                    );
                  }
                }}
                disabled={!canLoadSchedule}
                title="Load Northbank-Meridian CSV schedule"
                className={`text-[11px] font-mono underline underline-offset-2 transition px-1 ${
                  canLoadSchedule
                    ? 'text-slate-400 hover:text-slate-200 cursor-pointer'
                    : 'text-slate-600 cursor-not-allowed no-underline'
                }`}
              >
                Northbank CSV
              </button>
            </div>

            {/* Import Holdings Button & Quick Load Samples */}
            <div className="flex items-center gap-1.5 border-l border-slate-800 pl-2">
              <button
                onClick={openHoldingsModal}
                title="Map custodian or asset registry holdings into the Desk"
                className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded border font-medium bg-cyan-950/70 hover:bg-cyan-900 text-cyan-300 border-cyan-700/80 cursor-pointer shadow-sm transition"
              >
                <Database className="w-3 h-3 text-cyan-400" />
                <span>Import holdings</span>
              </button>

              <button
                onClick={() => {
                  const s = SAMPLES.holdings['demo-csa-0001-holdings.csv'];
                  const map = KNOWN_FIELD_MAPS[s.fieldMapKey];
                  const res = mapRecords(s.raw, map, { file: 'demo-csa-0001-holdings.csv', asOf: '2026-10-09' });
                  const rows = parseCsv(s.raw);
                  const deskAssets = convertRecordMappingToDeskAssets(res, rows);
                  const totalVal = res.assets.reduce((sum, a) => sum + (a.marketValue ?? a.quantity ?? 0), 0);
                  applyImportedHoldings(deskAssets, {
                    fileName: 'demo-csa-0001-holdings.csv',
                    fieldMapName: map.name,
                    totalRecords: rows.length,
                    mappedCount: res.assets.length,
                    rejectedCount: Math.max(0, rows.length - res.assets.length),
                    totalValue: totalVal,
                  });
                }}
                title="Load DEMO-CSA-0001 holdings sample"
                className="text-[11px] font-mono underline underline-offset-2 text-cyan-400 hover:text-cyan-300 transition px-1 cursor-pointer"
              >
                DEMO (CSV)
              </button>
              <span className="text-slate-600">·</span>
              <button
                onClick={() => {
                  const s = SAMPLES.holdings['harbour-custody-holdings.csv'];
                  const map = KNOWN_FIELD_MAPS[s.fieldMapKey];
                  const res = mapRecords(s.raw, map, { file: 'harbour-custody-holdings.csv', asOf: '2026-10-09' });
                  const rows = parseCsv(s.raw);
                  const deskAssets = convertRecordMappingToDeskAssets(res, rows);
                  const totalVal = res.assets.reduce((sum, a) => sum + (a.marketValue ?? a.quantity ?? 0), 0);
                  applyImportedHoldings(deskAssets, {
                    fileName: 'harbour-custody-holdings.csv',
                    fieldMapName: map.name,
                    totalRecords: rows.length,
                    mappedCount: res.assets.length,
                    rejectedCount: Math.max(0, rows.length - res.assets.length),
                    totalValue: totalVal,
                  });
                }}
                title="Load Harbour Custody holdings sample"
                className="text-[11px] font-mono underline underline-offset-2 text-slate-400 hover:text-slate-200 transition px-1 cursor-pointer"
              >
                Harbour (CSV)
              </button>
            </div>

            <button
              onClick={resetCdmSchedule}
              title="Reset schedule file and reload defaults"
              className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 px-2.5 py-1 rounded bg-slate-800 border border-slate-700 transition"
            >
              <RotateCcw className="w-3 h-3" />
              <span className="hidden sm:inline">Reset Defaults</span>
            </button>
          </div>
        </div>

        {/* Holdings Source Provenance Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-950/70 border border-slate-800/80 text-xs font-mono">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500">Holdings:</span>
              {holdingsSource.type === 'builtin' ? (
                <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300 font-bold">
                  Built-in Portfolio (11 assets)
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded bg-emerald-950/80 border border-emerald-600/60 text-emerald-300 font-bold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span>
                    {holdingsSource.fileName} ({holdingsSource.mappedCount} positions · {formatGbp(holdingsSource.totalValue || 0)})
                  </span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-slate-500">Field Map:</span>
              <span className="text-slate-300 font-semibold">{holdingsSource.name || 'built-in default'}</span>
            </div>
          </div>

          <button
            onClick={openHoldingsModal}
            className="text-[11px] text-cyan-400 hover:text-cyan-300 font-bold underline underline-offset-2 flex items-center gap-1"
          >
            <span>Custom Field Map & Mapping Report</span>
          </button>
        </div>

        {/* Verification Failure Panel (Red Panel: lists all problems, changes nothing) */}
        {verificationErrors && verificationErrors.length > 0 && (
          <div className="p-3.5 rounded-lg bg-rose-950/80 border border-rose-600/80 text-rose-200 space-y-2 font-mono text-xs shadow-lg animate-fadeIn">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-rose-300 text-xs sm:text-sm">
                <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>Verification failed: Schedule rejected (no changes applied)</span>
              </div>
              <button
                onClick={dismissVerificationErrors}
                className="text-rose-400 hover:text-rose-100 text-[11px] px-2 py-0.5 rounded bg-rose-900/60 hover:bg-rose-900 border border-rose-700/60 transition cursor-pointer"
              >
                Dismiss
              </button>
            </div>
            <ul className="list-disc list-inside space-y-1 pl-1 text-[11px] text-rose-300/90 font-mono">
              {verificationErrors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px] uppercase tracking-wider bg-slate-950/40">
                <th className="py-2.5 px-3 font-semibold">Asset Name & ISIN</th>
                <th className="py-2.5 px-3 font-semibold">Form</th>
                <th className="py-2.5 px-3 font-semibold text-right">Holdings</th>
                <th className="py-2.5 px-3 font-semibold text-center">CDM Eligible</th>
                <th className="py-2.5 px-3 font-semibold text-center">Ledger-ready (extension)</th>
                <th className="py-2.5 px-3 font-semibold text-center">Haircut %</th>
                <th className="py-2.5 px-3 font-semibold text-center">Concentration Cap</th>
                <th className="py-2.5 px-3 font-semibold text-center">Analysis</th>
                <th className="py-2.5 px-3 font-semibold">Settlement Window</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-sans">
              {filteredAssets.map(asset => {
                const isMmf = asset.id === 'asset-mmf-tok' || asset.id === 'asset-mmf-trad';
                return (
                  <tr
                    key={asset.id}
                    className={`hover:bg-slate-800/40 transition ${
                      asset.eligible ? 'bg-slate-900/30' : 'bg-slate-950/40 opacity-75'
                    }`}
                  >
                    {/* Name & Ticker */}
                    <td className="py-3 px-3">
                      <div
                        onClick={() => setInspectingAsset(asset)}
                        className="font-semibold text-slate-200 hover:text-amber-400 cursor-pointer flex items-center gap-1.5 transition"
                        title="Click to inspect CDM eligibility trace"
                      >
                        <span>{asset.name}</span>
                        <HelpCircle className="w-3 h-3 text-slate-500 hover:text-amber-400" />
                      </div>
                      <div className="font-mono text-[10px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                        <span>{asset.isin}</span>
                        <span className="text-slate-600">·</span>
                        <span className="text-slate-400">{asset.issuerType}</span>
                        {asset.yieldOrCoupon && (
                          <>
                            <span className="text-slate-600">·</span>
                            <span className="text-amber-400/90">{asset.yieldOrCoupon}</span>
                          </>
                        )}
                        {asset.sourceRef && (
                          <>
                            <span className="text-slate-600">·</span>
                            <span className="text-cyan-400 font-semibold" title={asset.sourceRef}>
                              From {asset.sourceRef}
                            </span>
                          </>
                        )}
                      </div>
                    </td>

                    {/* Form badge */}
                    <td className="py-3 px-3 whitespace-nowrap">
                      {asset.form === 'tokenised' ? (
                        <span className="px-2 py-0.5 rounded text-[11px] font-medium font-mono bg-emerald-950/70 text-emerald-300 border border-emerald-800/60 inline-flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                          Tokenised
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[11px] font-medium font-mono bg-slate-800 text-slate-400 border border-slate-700/60">
                          Traditional
                        </span>
                      )}
                    </td>

                    {/* Holdings */}
                    <td className="py-3 px-3 text-right font-mono font-semibold text-white whitespace-nowrap">
                      {formatGbp(asset.value)}
                    </td>

                    {/* Column 1: CDM Eligible */}
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      {isMmf ? (
                        <button
                          onClick={() => {
                            const current = cdmSchedule.criteria[5]?.treatment?.isIncluded ?? true;
                            updateCdmScheduleMmfInclusion(!current);
                          }}
                          title="Toggle MMF criteria[5].treatment.isIncluded in CDM schedule"
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold transition ${
                            asset.cdmEligible
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30'
                              : 'bg-rose-500/10 text-rose-400 border border-rose-500/30 hover:bg-rose-500/20'
                          }`}
                        >
                          {asset.cdmEligible ? (
                            <>
                              <Check className="w-3 h-3" />
                              <span>YES</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-3 h-3" />
                              <span>NO</span>
                            </>
                          )}
                        </button>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-mono font-semibold ${
                            asset.cdmEligible
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                              : 'bg-rose-500/10 text-rose-400 border border-rose-500/30'
                          }`}
                        >
                          {asset.cdmEligible ? 'YES' : 'NO'}
                        </span>
                      )}
                    </td>

                    {/* Column 2: Ledger-ready (extension) */}
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-mono font-semibold ${
                          asset.ledgerReady
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}
                        title={
                          asset.ledgerReady
                            ? 'Satisfies tokenised collateral extension criterion'
                            : 'Fails extension: traditional asset not supported on 24/7 DLT settlement network'
                        }
                      >
                        {asset.ledgerReady ? (
                          <>
                            <ShieldCheck className="w-3 h-3 text-emerald-400" />
                            <span>YES</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3 h-3 text-slate-500" />
                            <span>NO</span>
                          </>
                        )}
                      </span>
                    </td>

                    {/* Haircut Input */}
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <div className="inline-flex items-center justify-center">
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max="100"
                          value={asset.haircut}
                          onChange={e =>
                            updateAsset(asset.id, { haircut: Number(e.target.value) })
                          }
                          className="w-14 text-center font-mono text-xs bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-amber-300 focus:outline-none focus:border-amber-500"
                        />
                        <span className="ml-1 text-slate-400 font-mono">%</span>
                      </div>
                    </td>

                    {/* Concentration Cap */}
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <div className="inline-flex items-center justify-center">
                        <input
                          type="number"
                          step="10"
                          min="10"
                          max="100"
                          value={asset.concentrationCap}
                          onChange={e =>
                            updateAsset(asset.id, {
                              concentrationCap: Number(e.target.value),
                            })
                          }
                          className="w-14 text-center font-mono text-xs bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-slate-200 focus:outline-none focus:border-amber-500"
                        />
                        <span className="ml-1 text-slate-400 font-mono">%</span>
                      </div>
                    </td>

                    {/* Why Eligible? trigger button */}
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <button
                        onClick={() => setInspectingAsset(asset)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[11px] font-mono border border-slate-700 transition"
                      >
                        <Eye className="w-3 h-3 text-amber-400" />
                        <span>Why eligible?</span>
                      </button>
                    </td>

                    {/* Settlement Window */}
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`text-[11px] font-mono px-2 py-0.5 rounded ${
                          asset.form === 'tokenised'
                            ? 'bg-slate-950 text-emerald-400 border border-emerald-950'
                            : 'bg-slate-950 text-rose-400 border border-rose-950'
                        }`}
                      >
                        {asset.settlementWindow}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION: Token Attributes vs Eligibility Schedule */}
      <TokenAttributesPanel
        selectedAssetId={tokenPanelSelectedAssetId}
        onSelectAssetId={setTokenPanelSelectedAssetId}
      />

      {/* SECTION 2: "Why Start Here" - Asset Ranking & Scope Matrix */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <Star className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm sm:text-base font-bold text-white">
                "Why Start Here": Candidate Asset Scoring & Scope Boundary
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Assessing candidate collateral on 5 institutional criteria (1–5 scale).
            </p>
          </div>
          <span className="text-[11px] text-slate-400 font-mono bg-slate-950 px-2 py-1 rounded border border-slate-800">
            Prioritised for Bilateral VM Pilot
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Priority In-Scope Assets */}
          <div className="space-y-3">
            <h4 className="text-xs font-mono uppercase tracking-wider text-emerald-400 font-semibold flex items-center gap-1.5">
              <CheckCircle className="w-3.5 h-3.5" />
              In-Scope for v0 Pilot
            </h4>

            {CANDIDATE_ASSET_RANKINGS.filter(c => c.inScope).map(item => (
              <div
                key={item.name}
                className="bg-slate-950/80 border border-emerald-900/40 rounded-xl p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 font-mono text-xs font-bold flex items-center justify-center">
                      {item.rank}
                    </span>
                    <span className="font-bold text-white text-sm">{item.name}</span>
                  </div>
                  <span className="font-mono text-xs text-emerald-400 font-bold bg-emerald-950 px-2 py-0.5 rounded border border-emerald-900">
                    Score: {item.totalScore}/25
                  </span>
                </div>

                {/* Score bars */}
                <div className="grid grid-cols-5 gap-1.5 text-[10px] font-mono text-slate-400">
                  <div className="bg-slate-900 p-1 rounded text-center">
                    <div>Credit</div>
                    <div className="text-white font-bold">{item.creditQuality}/5</div>
                  </div>
                  <div className="bg-slate-900 p-1 rounded text-center">
                    <div>Stability</div>
                    <div className="text-white font-bold">{item.priceStability}/5</div>
                  </div>
                  <div className="bg-slate-900 p-1 rounded text-center">
                    <div>CSA Ready</div>
                    <div className="text-white font-bold">{item.existingCsaEligibility}/5</div>
                  </div>
                  <div className="bg-slate-900 p-1 rounded text-center">
                    <div>Legal</div>
                    <div className="text-white font-bold">{item.legalCertainty}/5</div>
                  </div>
                  <div className="bg-slate-900 p-1 rounded text-center">
                    <div>Supply</div>
                    <div className="text-white font-bold">{item.tokenisedSupply}/5</div>
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed font-sans">
                  {item.rationale}
                </p>
              </div>
            ))}
          </div>

          {/* Out-of-Scope Assets */}
          <div className="space-y-3">
            <h4 className="text-xs font-mono uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1.5">
              <XCircle className="w-3.5 h-3.5" />
              Out-of-Scope for v0 (Greyed Out with Reason)
            </h4>

            {CANDIDATE_ASSET_RANKINGS.filter(c => !c.inScope).map(item => (
              <div
                key={item.name}
                className="bg-slate-950/40 border border-slate-800/80 rounded-xl p-3.5 space-y-2 opacity-65"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-slate-800 text-slate-400 font-mono text-xs font-bold flex items-center justify-center">
                      {item.rank}
                    </span>
                    <span className="font-semibold text-slate-300 text-sm line-through decoration-slate-600">
                      {item.name}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-slate-400 bg-slate-900 px-2 py-0.5 rounded">
                    Score: {item.totalScore}/25
                  </span>
                </div>

                <div className="p-2 rounded bg-slate-900/60 border border-slate-800/60 text-xs text-rose-300/90 font-mono">
                  <strong className="text-rose-400">Exclusion rationale: </strong>
                  {item.outOfScopeReason}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* SECTION 3: Settlement-Asset Switch */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <Coins className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm sm:text-base font-bold text-white">
                Settlement-Asset Switch: Cash Leg Rail Options
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Select the settlement asset model used for delivery-versus-payment (DvP) and cash
              returns.
            </p>
          </div>
          <button
            onClick={() =>
              openExplain({
                title: 'Settlement Asset Models in DLT Collateral Mobility',
                category: 'concept',
                summary:
                  'Trade-offs between commercial bank money, qualifying stablecoins, and wholesale central bank money.',
                details: {
                  activeAsset: selectedSettlementOption.name,
                  finality: selectedSettlementOption.finality,
                },
              })
            }
            className="flex items-center gap-1 text-xs text-slate-400 hover:text-amber-300 transition"
          >
            <HelpCircle className="w-3.5 h-3.5 text-amber-400" />
            <span>Explain Cash Leg</span>
          </button>
        </div>

        {/* 3 Radio Options */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {SETTLEMENT_ASSET_OPTIONS.map(opt => {
            const isSelected = settlementAsset === opt.id;
            return (
              <div
                key={opt.id}
                onClick={() => setSettlementAsset(opt.id)}
                className={`cursor-pointer rounded-xl p-4 border transition flex flex-col justify-between ${
                  isSelected
                    ? 'bg-amber-500/10 border-amber-500/50 shadow-md ring-1 ring-amber-500/30'
                    : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-sm text-white">{opt.shortLabel}</span>
                    <input
                      type="radio"
                      name="settlementAsset"
                      checked={isSelected}
                      onChange={() => setSettlementAsset(opt.id)}
                      className="accent-amber-500"
                    />
                  </div>
                  {opt.recommended && (
                    <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/80 px-1.5 py-0.5 rounded border border-emerald-900 inline-block mb-2">
                      Recommended for v0
                    </span>
                  )}
                  <p className="text-xs text-slate-400 leading-relaxed font-sans">{opt.name}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/80 text-[11px] font-mono text-slate-400 space-y-1">
                  <div>
                    <span className="text-slate-400">Finality: </span>
                    <span className="text-slate-300 font-sans">{opt.finality}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Option Trade-Off Card */}
        <div className="bg-slate-950 p-4 rounded-xl border border-slate-800/80 space-y-3">
          <div className="flex items-center justify-between text-xs font-mono text-amber-400 font-semibold">
            <span>Trade-Off Analysis: {selectedSettlementOption.name}</span>
            <span className="text-slate-400 font-normal">Active Scenario Rail</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="bg-slate-900 p-2.5 rounded border border-slate-800">
              <span className="text-slate-400 font-mono text-[10px] uppercase block mb-1">
                Legal Finality
              </span>
              <p className="text-slate-200 leading-relaxed">
                {selectedSettlementOption.finality}
              </p>
            </div>
            <div className="bg-slate-900 p-2.5 rounded border border-slate-800">
              <span className="text-slate-400 font-mono text-[10px] uppercase block mb-1">
                Counterparty Credit Risk
              </span>
              <p className="text-slate-200 leading-relaxed">
                {selectedSettlementOption.creditRisk}
              </p>
            </div>
            <div className="bg-slate-900 p-2.5 rounded border border-slate-800">
              <span className="text-slate-400 font-mono text-[10px] uppercase block mb-1">
                Weekend 24/7 Availability
              </span>
              <p className="text-slate-200 leading-relaxed">
                {selectedSettlementOption.weekendAvailability}
              </p>
            </div>
            <div className="bg-slate-900 p-2.5 rounded border border-slate-800">
              <span className="text-slate-400 font-mono text-[10px] uppercase block mb-1">
                Institutional Access
              </span>
              <p className="text-slate-200 leading-relaxed">
                {selectedSettlementOption.institutionalAccess}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* CDM Cross-Checks & Engine Verifications */}
      <CdmCrossChecksSection schedule={cdmSchedule} assets={assets} />

      {/* Why Eligible CDM Modal */}
      {inspectingAsset && (
        <CdmWhyEligibleModal
          asset={inspectingAsset}
          schedule={cdmSchedule}
          onClose={() => setInspectingAsset(null)}
          onCheckTokenAttributes={assetId => {
            setTokenPanelSelectedAssetId(assetId);
          }}
        />
      )}
    </div>
  );
};
