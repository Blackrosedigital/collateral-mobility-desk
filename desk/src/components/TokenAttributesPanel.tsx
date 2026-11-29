import React, { useState, useMemo, useEffect } from 'react';
import { useScenario } from '../context/ScenarioContext';
import { Asset } from '../types';
import { checkTokenAttributes, TokenProfile, RowResult } from '../cdm/extension/token-attribute-check';
import { getActiveTokenConditions, buildTokenProfile } from '../cdm/extension/tokenProfileHelper';
import { assetToAssetFacts } from '../lib/cdmService';
import {
  Layers,
  CheckCircle2,
  XCircle,
  HelpCircle,
  RotateCcw,
  Sparkles,
  ChevronDown,
  ChevronRight,
  ShieldAlert,
  ShieldCheck,
  Quote,
} from 'lucide-react';

interface TokenAttributesPanelProps {
  selectedAssetId?: string;
  onSelectAssetId?: (id: string) => void;
}

export const TokenAttributesPanel: React.FC<TokenAttributesPanelProps> = ({
  selectedAssetId: controlledAssetId,
  onSelectAssetId: setControlledAssetId,
}) => {
  const {
    assets,
    cdmSchedule,
    appliedTokenExtension,
    importedPackage,
    scheduleCitations,
  } = useScenario();

  // Active conditions in force
  const conditions = useMemo(() => {
    return getActiveTokenConditions(appliedTokenExtension, importedPackage, scheduleCitations);
  }, [appliedTokenExtension, importedPackage, scheduleCitations]);

  // Default asset: tokenised MMF (e.g. IE00DEMOMMF7 or DEMO-MMF-SLF-TOK)
  const defaultAsset = useMemo(() => {
    return (
      assets.find(
        a =>
          a.form === 'tokenised' &&
          (a.category === 'mmf' || a.isin === 'IE00DEMOMMF7' || a.id.includes('mmf'))
      ) ||
      assets.find(a => a.form === 'tokenised') ||
      assets[0]
    );
  }, [assets]);

  // Local or controlled selected asset ID
  const [internalAssetId, setInternalAssetId] = useState<string>(() => defaultAsset?.id || '');

  const activeAssetId = controlledAssetId ?? internalAssetId;
  const selectedAsset = useMemo(() => {
    return assets.find(a => a.id === activeAssetId || a.isin === activeAssetId) || defaultAsset;
  }, [assets, activeAssetId, defaultAsset]);

  // Synchronize when assets change
  useEffect(() => {
    if (controlledAssetId && !assets.some(a => a.id === controlledAssetId || a.isin === controlledAssetId)) {
      if (defaultAsset) setControlledAssetId?.(defaultAsset.id);
    } else if (!controlledAssetId && !assets.some(a => a.id === internalAssetId || a.isin === internalAssetId)) {
      if (defaultAsset) setInternalAssetId(defaultAsset.id);
    }
  }, [assets, controlledAssetId, internalAssetId, defaultAsset, setControlledAssetId]);

  const handleSelectAsset = (id: string) => {
    if (setControlledAssetId) setControlledAssetId(id);
    else setInternalAssetId(id);
    // Reset what-if on asset change
    setWhatIfNetwork(null);
    setWhatIfMode(null);
  };

  // UI state
  const [compareTraditional, setCompareTraditional] = useState<boolean>(false);
  const [whatIfNetwork, setWhatIfNetwork] = useState<string | null>(null);
  const [whatIfMode, setWhatIfMode] = useState<string | null>(null);
  const [expandedQuotes, setExpandedQuotes] = useState<Record<string, boolean>>({});

  const toggleQuote = (attr: string) => {
    setExpandedQuotes(prev => ({ ...prev, [attr]: !prev[attr] }));
  };

  // Base profile for the asset
  const baseProfile = useMemo(() => {
    if (!selectedAsset) return {};
    return buildTokenProfile(selectedAsset);
  }, [selectedAsset]);

  // Effective profile passed to check (subject to What-if overrides)
  const effectiveProfile: TokenProfile = useMemo(() => {
    const p = { ...baseProfile };
    if (whatIfNetwork !== null) {
      p.settlementNetwork = whatIfNetwork === 'None' ? undefined : whatIfNetwork;
    }
    if (whatIfMode !== null) {
      p.transferMode = whatIfMode;
    }
    return p;
  }, [baseProfile, whatIfNetwork, whatIfMode]);

  const isWhatIfActive = whatIfNetwork !== null || whatIfMode !== null;
  const resetWhatIf = () => {
    setWhatIfNetwork(null);
    setWhatIfMode(null);
  };

  // Run checkTokenAttributes for selected asset
  const checkResult = useMemo(() => {
    if (!selectedAsset) return null;
    const facts = assetToAssetFacts(selectedAsset);
    return checkTokenAttributes(cdmSchedule, conditions, facts, effectiveProfile);
  }, [cdmSchedule, conditions, selectedAsset, effectiveProfile]);

  // Run checkTokenAttributes for same asset held traditionally
  const traditionalCheckResult = useMemo(() => {
    if (!selectedAsset || !compareTraditional) return null;
    const facts = assetToAssetFacts(selectedAsset);
    return checkTokenAttributes(cdmSchedule, conditions, facts, {});
  }, [cdmSchedule, conditions, selectedAsset, compareTraditional]);

  // Citations for Card 1 matching criterion
  const matchedCriterionCitations = useMemo(() => {
    if (!checkResult || checkResult.cdm.matchedIndex === null || !scheduleCitations) return [];
    return scheduleCitations.filter((c: any) =>
      c.path?.startsWith(`criteria[${checkResult.cdm.matchedIndex}]`)
    );
  }, [checkResult, scheduleCitations]);

  if (!selectedAsset || !checkResult) return null;

  return (
    <div
      id="token-attributes-panel"
      className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-5 scroll-mt-20 shadow-xl"
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-amber-400" />
            <h3 className="text-base sm:text-lg font-bold text-white">
              Token attributes vs the eligibility schedule
            </h3>
          </div>
          <p className="text-xs text-slate-400 font-mono mt-1">
            Conditions from: <span className="text-slate-300 font-semibold">{conditions.source}</span>
          </p>
        </div>

        {/* Asset Selector Dropdown */}
        <div className="flex items-center gap-2">
          <label htmlFor="token-asset-select" className="text-xs text-slate-400 font-mono shrink-0">
            Select Asset:
          </label>
          <select
            id="token-asset-select"
            value={selectedAsset.id}
            onChange={e => handleSelectAsset(e.target.value)}
            className="text-xs font-mono bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-100 focus:outline-none focus:border-amber-500 max-w-xs sm:max-w-md truncate"
          >
            {assets.map(a => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.form}) - {a.isin || a.ticker}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-slate-950/80 border border-slate-800/80 text-xs">
        {/* Compare Toggle */}
        <label className="flex items-center gap-2 cursor-pointer text-slate-300 hover:text-white select-none">
          <input
            type="checkbox"
            checked={compareTraditional}
            onChange={e => setCompareTraditional(e.target.checked)}
            className="rounded border-slate-700 bg-slate-900 text-amber-500 focus:ring-0 focus:ring-offset-0 w-4 h-4 cursor-pointer"
          />
          <span className="font-medium">Compare with traditional units</span>
        </label>

        {/* What-If Controls */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-slate-400">
          <span className="font-mono text-amber-400/90 font-semibold flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>What-if — not saved:</span>
          </span>

          {/* Settlement Network Dropdown */}
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[11px]">Network:</span>
            <select
              value={whatIfNetwork ?? 'OWN'}
              onChange={e => {
                const val = e.target.value;
                setWhatIfNetwork(val === 'OWN' ? null : val);
              }}
              className="text-xs font-mono bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-200 focus:outline-none focus:border-amber-500"
            >
              <option value="OWN">
                Asset's own ({baseProfile.settlementNetwork || 'None'})
              </option>
              {conditions.settlementNetwork && conditions.settlementNetwork !== baseProfile.settlementNetwork && (
                <option value={conditions.settlementNetwork}>
                  In force ({conditions.settlementNetwork})
                </option>
              )}
              <option value="DEMO-LEDGER-2">DEMO-LEDGER-2</option>
              <option value="None">None</option>
            </select>
          </div>

          {/* Transfer Mode Dropdown */}
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[11px]">Transfer mode:</span>
            <select
              value={whatIfMode ?? 'OWN'}
              onChange={e => {
                const val = e.target.value;
                setWhatIfMode(val === 'OWN' ? null : val);
              }}
              className="text-xs font-mono bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-200 focus:outline-none focus:border-amber-500"
            >
              <option value="OWN">
                Asset's own ({baseProfile.transferMode || 'None'})
              </option>
              <option value="TITLE_TRANSFER_ON_LEDGER">TITLE_TRANSFER_ON_LEDGER</option>
              <option value="PLEDGE_ON_LEDGER">PLEDGE_ON_LEDGER</option>
            </select>
          </div>

          {/* Reset What-If */}
          {isWhatIfActive && (
            <button
              onClick={resetWhatIf}
              className="text-xs font-mono text-amber-400 hover:text-amber-300 underline underline-offset-2 flex items-center gap-1 transition"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset what-if</span>
            </button>
          )}
        </div>
      </div>

      {/* Two Cards Side-by-Side (stacked under 768px wide) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Card 1: CDM Eligibility Schedule */}
        <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-2.5">
              <div>
                <h4 className="text-sm font-bold text-white">1 · CDM eligibility schedule</h4>
                <p className="text-[11px] text-slate-400 font-sans">What the asset is</p>
              </div>
              <span className="px-2 py-0.5 rounded text-xs font-mono font-semibold bg-purple-900/40 text-purple-300 border border-purple-700/60">
                CDM
              </span>
            </div>

            {/* Match Information & Citation */}
            <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-purple-300 font-bold">
                  {checkResult.cdm.matchedIndex !== null
                    ? `Matched: criteria[${checkResult.cdm.matchedIndex}]`
                    : 'Matched: None'}
                </span>
                <span
                  className={`font-semibold ${
                    checkResult.cdm.eligible ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {checkResult.cdm.eligible ? 'Eligible ✓' : 'Ineligible ✗'}
                </span>
              </div>

              {/* Citations from applied schedule if available */}
              {matchedCriterionCitations.length > 0 && (
                <div className="space-y-1.5 pt-1.5 border-t border-slate-800/80">
                  {matchedCriterionCitations.map((cit: any, idx: number) => (
                    <div key={idx} className="space-y-0.5 text-xs">
                      <div className="text-[11px] font-mono text-amber-400 font-semibold">
                        Clause {cit.clauseRef}
                      </div>
                      <blockquote className="p-2 rounded bg-slate-950/80 border-l-2 border-amber-400 text-slate-300 italic font-sans text-xs">
                        "{cit.quote}"
                      </blockquote>
                    </div>
                  ))}
                </div>
              )}

              {/* Haircut & Concentration Limit */}
              <div className="grid grid-cols-2 gap-2 pt-1.5 text-xs font-mono">
                <div className="bg-slate-950 p-2 rounded border border-slate-800/70">
                  <div className="text-[10px] text-slate-400 uppercase">Haircut</div>
                  <div className="text-slate-100 font-bold">
                    {checkResult.cdm.haircut !== null
                      ? `${((checkResult.cdm.haircut ?? 0) * 100).toFixed(1)}%`
                      : 'N/A'}
                  </div>
                </div>
                <div className="bg-slate-950 p-2 rounded border border-slate-800/70">
                  <div className="text-[10px] text-slate-400 uppercase">Concentration Limit</div>
                  <div className="text-slate-100 font-bold">
                    {checkResult.cdm.concentrationCap !== null
                      ? `${((checkResult.cdm.concentrationCap ?? 0) * 100).toFixed(0)}%`
                      : 'None'}
                  </div>
                </div>
              </div>
            </div>

            {/* Trace List */}
            <div className="space-y-1">
              <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 font-semibold block">
                CDM Evaluation Trace:
              </span>
              <div className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800/80 max-h-56 overflow-y-auto space-y-1 font-mono text-xs">
                {checkResult.cdm.trace.map((line, i) => {
                  const isPass = line.includes('✓');
                  const isFail = line.includes('✗');
                  return (
                    <div
                      key={i}
                      className={`whitespace-pre-wrap ${
                        isPass
                          ? 'text-emerald-300'
                          : isFail
                          ? 'text-rose-300'
                          : 'text-slate-400'
                      }`}
                    >
                      {line}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Card 2: Tokenisation Extension */}
        <div className="bg-slate-950/90 border border-dashed border-slate-700 rounded-xl p-4 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-2.5">
              <div>
                <h4 className="text-sm font-bold text-white">2 · Tokenisation extension</h4>
                <p className="text-[11px] text-slate-400 font-sans">How it is held and moved</p>
              </div>
              <span className="px-2 py-0.5 rounded text-xs font-mono font-semibold bg-slate-800 text-slate-300 border border-slate-600">
                Not CDM
              </span>
            </div>

            {/* Token Conditions Table */}
            <div className="overflow-x-auto rounded-lg border border-slate-800 max-w-full">
              <table className="w-full text-left text-xs font-mono">
                <thead>
                  <tr className="bg-slate-900 border-b border-slate-800 text-slate-400 text-[11px]">
                    <th className="py-2 px-2.5 font-semibold">Attribute</th>
                    <th className="py-2 px-2.5 font-semibold">Schedule requires</th>
                    <th className="py-2 px-2.5 font-semibold">This asset</th>
                    <th className="py-2 px-2.5 font-semibold">Result</th>
                    <th className="py-2 px-2.5 font-semibold">Clause</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {/* First: Condition rows */}
                  {checkResult.rows
                    .filter(r => r.result !== 'RECORDED')
                    .map((row, idx) => {
                      const isExpanded = Boolean(expandedQuotes[row.attribute]);
                      return (
                        <React.Fragment key={`cond-${idx}`}>
                          <tr className="hover:bg-slate-900/40 transition">
                            <td className="py-2 px-2.5 font-medium text-slate-200">
                              {row.label}
                            </td>
                            <td className="py-2 px-2.5 text-slate-300">
                              {row.required ?? <span className="text-slate-500">–</span>}
                            </td>
                            <td className="py-2 px-2.5 text-slate-300">
                              {row.actual ?? <span className="text-slate-500">–</span>}
                            </td>
                            <td className="py-2 px-2.5 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${
                                  row.result === 'MET'
                                    ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-700/60'
                                    : row.result === 'NOT_MET'
                                    ? 'bg-rose-950/80 text-rose-300 border border-rose-700/60'
                                    : 'bg-slate-900 text-slate-400 border border-slate-700'
                                }`}
                              >
                                {row.result === 'MET' && '✓ Met'}
                                {row.result === 'NOT_MET' && '✗ Not met'}
                                {row.result === 'NOT_STATED' && '– Not stated'}
                              </span>
                              {(row.result === 'NOT_MET' || row.result === 'NOT_STATED') && (
                                <div className="text-[10px] text-slate-400 font-sans mt-0.5 max-w-[180px] leading-tight">
                                  {row.reason}
                                </div>
                              )}
                            </td>
                            <td className="py-2 px-2.5 whitespace-nowrap">
                              {row.clauseRef ? (
                                <button
                                  onClick={() => toggleQuote(row.attribute)}
                                  className="text-amber-400 hover:text-amber-300 underline font-semibold flex items-center gap-0.5"
                                  title="Click to view clause quote"
                                >
                                  <span>{row.clauseRef}</span>
                                  {isExpanded ? (
                                    <ChevronDown className="w-3 h-3" />
                                  ) : (
                                    <ChevronRight className="w-3 h-3" />
                                  )}
                                </button>
                              ) : (
                                <span className="text-slate-600">–</span>
                              )}
                            </td>
                          </tr>
                          {isExpanded && row.quote && (
                            <tr className="bg-slate-900/80 border-b border-slate-800/80">
                              <td colSpan={5} className="py-2 px-3 text-xs italic text-amber-200/90 font-sans border-l-2 border-amber-400">
                                <span className="font-mono not-italic font-bold text-amber-400 mr-2">
                                  Clause {row.clauseRef}:
                                </span>
                                "{row.quote}"
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}

                  {/* Divider before RECORDED rows */}
                  <tr className="bg-slate-950 border-y border-slate-800 text-[10px] font-mono text-slate-500 uppercase tracking-wider">
                    <td colSpan={5} className="py-1.5 px-2.5">
                      Recorded for information; not conditions in this schedule
                    </td>
                  </tr>

                  {/* Recorded rows */}
                  {checkResult.rows
                    .filter(r => r.result === 'RECORDED')
                    .map((row, idx) => (
                      <tr key={`rec-${idx}`} className="hover:bg-slate-900/30 transition text-slate-400">
                        <td className="py-1.5 px-2.5 text-slate-300">{row.label}</td>
                        <td className="py-1.5 px-2.5 text-slate-600">–</td>
                        <td className="py-1.5 px-2.5 text-slate-300 font-sans">
                          {row.actual ?? <span className="text-slate-600 font-mono">Not recorded</span>}
                        </td>
                        <td className="py-1.5 px-2.5 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-slate-900 text-slate-400 border border-slate-800">
                            Recorded
                          </span>
                        </td>
                        <td className="py-1.5 px-2.5 text-slate-600">–</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Primary Verdict Bar Across Bottom */}
      <div
        className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-mono transition shadow-lg ${
          checkResult.usableOutOfHours
            ? 'bg-emerald-950/80 border-emerald-600/70 text-emerald-100'
            : 'bg-slate-950 border-slate-800 text-slate-200'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          {/* Chip 1: CDM Eligible */}
          <span
            className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1 border ${
              checkResult.cdm.eligible
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
            }`}
          >
            {checkResult.cdm.eligible ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>CDM eligible ✓</span>
              </>
            ) : (
              <>
                <XCircle className="w-3.5 h-3.5 text-rose-400" />
                <span>CDM eligible ✗</span>
              </>
            )}
          </span>

          {/* Chip 2: Ledger-ready */}
          <span
            className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1 border ${
              checkResult.ledgerReady
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                : 'bg-slate-800 text-slate-300 border-slate-700'
            }`}
          >
            {checkResult.ledgerReady ? (
              <>
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Ledger-ready ✓</span>
              </>
            ) : (
              <>
                <XCircle className="w-3.5 h-3.5 text-rose-400" />
                <span>Ledger-ready ✗</span>
              </>
            )}
          </span>

          {/* Verdict Text */}
          <span className="font-sans text-xs text-slate-100 font-medium ml-1">
            {checkResult.verdict}
          </span>
        </div>
      </div>

      {/* Secondary Verdict Bar (Traditional Units Comparison) */}
      {compareTraditional && traditionalCheckResult && (
        <div className="p-4 rounded-xl border border-slate-800 bg-slate-950 text-slate-300 space-y-2 text-xs font-mono animate-fadeIn">
          <div className="flex items-center gap-2 font-bold text-slate-400 text-xs">
            <Layers className="w-3.5 h-3.5 text-slate-400" />
            <span>Same asset, held traditionally</span>
            <span className="text-[11px] font-normal text-slate-500">
              (CDM gives an identical answer; lacks token extension)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Chip 1: CDM Eligible (matches) */}
            <span
              className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1 border ${
                traditionalCheckResult.cdm.eligible
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
              }`}
            >
              {traditionalCheckResult.cdm.eligible ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>CDM eligible ✓</span>
                </>
              ) : (
                <>
                  <XCircle className="w-3.5 h-3.5 text-rose-400" />
                  <span>CDM eligible ✗</span>
                </>
              )}
            </span>

            {/* Chip 2: Ledger-ready (always ✗ for traditional) */}
            <span className="px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1 border bg-slate-800 text-slate-300 border-slate-700">
              <XCircle className="w-3.5 h-3.5 text-rose-400" />
              <span>Ledger-ready ✗</span>
            </span>

            {/* Verdict text */}
            <span className="font-sans text-xs text-slate-300 font-medium ml-1">
              {traditionalCheckResult.verdict}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
