import React, { useState, useRef } from 'react';
import {
  FileSpreadsheet,
  Upload,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  X,
  FileCode,
  Info,
  ArrowRight,
  Database,
  Building,
} from 'lucide-react';
import {
  mapRecords,
  parseCsv,
  validateCollateralPortfolio,
  type FieldMap,
  type RecordsMapping,
} from '../mapper/index';
import {
  KNOWN_FIELD_MAPS,
  SAMPLES,
  convertRecordMappingToDeskAssets,
} from '../mapper/mapperHelper';
import { formatGbp } from '../lib/optimiser';
import { Asset } from '../types';

interface HoldingsImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyHoldings: (assets: Asset[], auditInfo: {
    fileName: string;
    fieldMapName: string;
    totalRecords: number;
    mappedCount: number;
    rejectedCount: number;
    totalValue: number;
  }) => void;
}

export const HoldingsImportModal: React.FC<HoldingsImportModalProps> = ({
  isOpen,
  onClose,
  onApplyHoldings,
}) => {
  const [selectedFieldMapKey, setSelectedFieldMapKey] = useState<string>('demo-csa-0001-holdings');
  const [customFieldMap, setCustomFieldMap] = useState<FieldMap | null>(null);
  const [fileName, setFileName] = useState<string>('demo-csa-0001-holdings.csv');
  const [fileContent, setFileContent] = useState<string>(SAMPLES.holdings['demo-csa-0001-holdings.csv'].raw);
  const [asOfDate, setAsOfDate] = useState<string>('2026-10-09');
  
  const [mappingResult, setMappingResult] = useState<RecordsMapping | null>(() => {
    try {
      const map = KNOWN_FIELD_MAPS['demo-csa-0001-holdings'];
      return mapRecords(SAMPLES.holdings['demo-csa-0001-holdings.csv'].raw, map, {
        file: 'demo-csa-0001-holdings.csv',
        asOf: '2026-10-09',
      });
    } catch {
      return null;
    }
  });

  const [rawRows, setRawRows] = useState<any[]>(() => {
    try {
      return parseCsv(SAMPLES.holdings['demo-csa-0001-holdings.csv'].raw);
    } catch {
      return [];
    }
  });

  const [parseError, setParseError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const fieldMapInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const activeFieldMap = selectedFieldMapKey === 'custom' && customFieldMap
    ? customFieldMap
    : KNOWN_FIELD_MAPS[selectedFieldMapKey] || KNOWN_FIELD_MAPS['demo-csa-0001-holdings'];

  const executeMapping = (content: string, nameOfFile: string, map: FieldMap, dateStr: string) => {
    setParseError(null);
    try {
      let parsedRows: any[] = [];
      if (map.format === 'csv') {
        parsedRows = parseCsv(content);
      } else {
        const json = JSON.parse(content);
        parsedRows = map.recordsPath ? map.recordsPath.split('.').reduce((o: any, k: string) => o?.[k], json) : json;
        if (!Array.isArray(parsedRows)) parsedRows = [];
      }
      setRawRows(parsedRows);

      const res = mapRecords(content, map, {
        file: nameOfFile,
        asOf: dateStr,
      });

      // Also run CDM CollateralPortfolio schema validation
      const cdmValidation = validateCollateralPortfolio(res.cdm);
      for (const issue of cdmValidation.issues) {
        if (!res.log.issues.some(i => i.path === issue.path && i.rule === issue.rule)) {
          if (issue.severity === 'error') res.log.error(issue.path, issue.rule, issue.message);
          else res.log.warn(issue.path, issue.rule, issue.message);
        }
      }

      setMappingResult(res);
    } catch (err: any) {
      setParseError(err.message || 'Failed to parse file');
      setMappingResult(null);
      setRawRows([]);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = evt => {
      const text = (evt.target?.result as string) || '';
      setFileName(file.name);
      setFileContent(text);
      executeMapping(text, file.name, activeFieldMap, asOfDate);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleFieldMapUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = evt => {
      try {
        const json = JSON.parse((evt.target?.result as string) || '{}');
        setCustomFieldMap(json);
        setSelectedFieldMapKey('custom');
        executeMapping(fileContent, fileName, json, asOfDate);
      } catch (err: any) {
        setParseError(`Invalid field map JSON: ${err.message}`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const loadSample = (sampleKey: keyof typeof SAMPLES.holdings) => {
    const s = SAMPLES.holdings[sampleKey];
    setFileName(sampleKey);
    setFileContent(s.raw);
    setSelectedFieldMapKey(s.fieldMapKey);
    const map = KNOWN_FIELD_MAPS[s.fieldMapKey];
    executeMapping(s.raw, sampleKey, map, asOfDate);
  };

  const handleFieldMapChange = (key: string) => {
    setSelectedFieldMapKey(key);
    const map = key === 'custom' && customFieldMap ? customFieldMap : KNOWN_FIELD_MAPS[key];
    if (map) {
      executeMapping(fileContent, fileName, map, asOfDate);
    }
  };

  const handleAsOfDateChange = (date: string) => {
    setAsOfDate(date);
    executeMapping(fileContent, fileName, activeFieldMap, date);
  };

  const totalRecordsRead = rawRows.length;
  const mappedCount = mappingResult?.assets.length ?? 0;
  const rejectedCount = Math.max(0, totalRecordsRead - mappedCount);
  const totalValueGbp = mappingResult?.assets.reduce((sum, a) => sum + (a.marketValue ?? a.quantity ?? 0), 0) ?? 0;

  const errorIssues = mappingResult?.log.issues.filter(i => i.severity === 'error') || [];
  const warningIssues = mappingResult?.log.issues.filter(i => i.severity === 'warning') || [];
  const infoIssues = mappingResult?.log.issues.filter(i => i.severity === 'info') || [];

  const handleApply = () => {
    if (!mappingResult || mappingResult.assets.length === 0) return;
    const deskAssets = convertRecordMappingToDeskAssets(mappingResult, rawRows);
    onApplyHoldings(deskAssets, {
      fileName,
      fieldMapName: activeFieldMap.name,
      totalRecords: totalRecordsRead,
      mappedCount,
      rejectedCount,
      totalValue: totalValueGbp,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-xs animate-fadeIn">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-5xl w-full p-5 sm:p-6 shadow-2xl text-slate-100 space-y-4 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between pb-3 border-b border-slate-800 shrink-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Database className="w-5 h-5 text-amber-400" />
              <h3 className="font-bold text-base sm:text-lg text-white">
                Import Holdings (CSV / JSON) · via cdm-collateral-mapper
              </h3>
              <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">
                cdm-collateral-mapper v0.2
              </span>
            </div>
            <p className="text-xs text-slate-400 font-mono">
              Map custodian holdings or asset registry into CDM CollateralPortfolio and update the Desk portfolio.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Configuration Bar */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-slate-950 p-3 rounded-xl border border-slate-800 text-xs shrink-0">
          {/* File input & Samples */}
          <div className="space-y-1.5">
            <label className="text-slate-400 font-mono block text-[11px]">Source File:</label>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.json"
                className="hidden"
                onChange={handleFileUpload}
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-mono text-[11px] transition shrink-0"
              >
                <Upload className="w-3.5 h-3.5 text-amber-400" />
                <span>Choose File</span>
              </button>
              <span className="text-[11px] font-mono text-slate-300 truncate" title={fileName}>
                {fileName}
              </span>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <span className="text-[10px] text-slate-500 font-mono">Load sample:</span>
              <button
                onClick={() => loadSample('demo-csa-0001-holdings.csv')}
                className="text-[10px] font-mono text-amber-400 hover:text-amber-300 underline underline-offset-2"
              >
                DEMO-CSA-0001 (3 assets)
              </button>
              <span className="text-slate-600">·</span>
              <button
                onClick={() => loadSample('harbour-custody-holdings.csv')}
                className="text-[10px] font-mono text-cyan-400 hover:text-cyan-300 underline underline-offset-2"
              >
                Harbour Custody (9 assets)
              </button>
            </div>
          </div>

          {/* Field Map Selection */}
          <div className="space-y-1.5">
            <label className="text-slate-400 font-mono block text-[11px]">Field Map:</label>
            <div className="flex items-center gap-2">
              <select
                value={selectedFieldMapKey}
                onChange={e => handleFieldMapChange(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200 font-mono text-xs w-full focus:outline-none focus:border-amber-400"
              >
                <option value="demo-csa-0001-holdings">demo-csa-0001-holdings.fieldmap.json (CSV)</option>
                <option value="harbour-custody-holdings">harbour-custody-holdings.json (CSV)</option>
                <option value="collateral-desk-asset-registry">collateral-desk-asset-registry.json (JSON)</option>
                {customFieldMap && <option value="custom">Custom Field Map ({customFieldMap.name})</option>}
              </select>
              <input
                ref={fieldMapInputRef}
                type="file"
                accept=".json"
                className="hidden"
                onChange={handleFieldMapUpload}
              />
              <button
                onClick={() => fieldMapInputRef.current?.click()}
                title="Upload custom field-map JSON"
                className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 shrink-0"
              >
                <FileCode className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <div className="text-[10px] text-slate-400 font-mono truncate">
              Format: {activeFieldMap.format.toUpperCase()} · Mapped fields: {Object.keys(activeFieldMap.fields).length}
            </div>
          </div>

          {/* As of Date */}
          <div className="space-y-1.5">
            <label className="text-slate-400 font-mono block text-[11px]">Maturity Calculation As-Of Date:</label>
            <input
              type="date"
              value={asOfDate}
              onChange={e => handleAsOfDateChange(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200 font-mono text-xs w-full focus:outline-none focus:border-amber-400"
            />
            <div className="text-[10px] text-slate-400 font-mono">
              Bonds are evaluated relative to this date
            </div>
          </div>
        </div>

        {/* Parse or File Error */}
        {parseError && (
          <div className="p-3 rounded-lg bg-rose-950/80 border border-rose-600/80 text-rose-200 font-mono text-xs flex items-center gap-2">
            <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{parseError}</span>
          </div>
        )}

        {/* Content Tabs / Scrollable Area */}
        <div className="space-y-4 overflow-y-auto pr-1 flex-1">
          {/* Mapping Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
              <span className="text-slate-500 block text-[11px]">Records Read:</span>
              <span className="text-lg font-bold text-white">{totalRecordsRead}</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
              <span className="text-slate-500 block text-[11px]">Positions Mapped:</span>
              <span className="text-lg font-bold text-emerald-400">{mappedCount}</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
              <span className="text-slate-500 block text-[11px]">Rejected Rows:</span>
              <span className={`text-lg font-bold ${rejectedCount > 0 ? 'text-rose-400' : 'text-slate-400'}`}>
                {rejectedCount}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
              <span className="text-slate-500 block text-[11px]">Total Market Value:</span>
              <span className="text-lg font-bold text-cyan-400">{formatGbp(totalValueGbp)}</span>
            </div>
          </div>

          {/* Validation Issues Accordion / Panel */}
          {mappingResult && mappingResult.log.issues.length > 0 && (
            <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950">
              <div className="p-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-xs font-mono">
                <div className="flex items-center gap-2 font-bold text-slate-200">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  <span>Mapping & Validation Issues ({mappingResult.log.issues.length})</span>
                </div>
                <div className="flex items-center gap-2 text-[11px]">
                  {errorIssues.length > 0 && (
                    <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40">
                      {errorIssues.length} errors (row rejected)
                    </span>
                  )}
                  {warningIssues.length > 0 && (
                    <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
                      {warningIssues.length} warnings
                    </span>
                  )}
                  {infoIssues.length > 0 && (
                    <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/40">
                      {infoIssues.length} info
                    </span>
                  )}
                </div>
              </div>
              <div className="max-h-48 overflow-y-auto divide-y divide-slate-800/80 text-[11px] font-mono">
                {mappingResult.log.issues.map((iss, idx) => (
                  <div
                    key={idx}
                    className={`p-2.5 flex items-start gap-2.5 ${
                      iss.severity === 'error'
                        ? 'bg-rose-950/30 text-rose-200'
                        : iss.severity === 'warning'
                        ? 'bg-amber-950/20 text-amber-200'
                        : 'text-slate-300'
                    }`}
                  >
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${
                        iss.severity === 'error'
                          ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                          : iss.severity === 'warning'
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                          : 'bg-blue-500/20 text-blue-400 border border-blue-500/40'
                      }`}
                    >
                      {iss.severity}
                    </span>
                    <span className="text-slate-400 font-bold shrink-0">{iss.path}:</span>
                    <span className="text-slate-200">{iss.message}</span>
                    <span className="text-slate-500 ml-auto shrink-0 font-normal">[{iss.rule}]</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Mapped Holdings Preview Table */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono text-slate-400">
              <span className="font-bold text-slate-200">
                Mapped Positions Preview ({mappedCount} valid positions ready to load)
              </span>
              <span>Rule: Never emits half-mapped or error-burdened positions</span>
            </div>

            <div className="border border-slate-800 rounded-xl overflow-x-auto bg-slate-950">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px] uppercase tracking-wider bg-slate-900/50">
                    <th className="py-2 px-3 font-semibold">Row Ref</th>
                    <th className="py-2 px-3 font-semibold">Identifier</th>
                    <th className="py-2 px-3 font-semibold">Kind / Type</th>
                    <th className="py-2 px-3 font-semibold">Currency</th>
                    <th className="py-2 px-3 font-semibold text-right">Units</th>
                    <th className="py-2 px-3 font-semibold text-right">Market Value</th>
                    <th className="py-2 px-3 font-semibold">Maturity</th>
                    <th className="py-2 px-3 font-semibold">Settlement Network</th>
                    <th className="py-2 px-3 font-semibold">Transfer Mode</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono text-[11px]">
                  {mappingResult?.assets.map((asset, i) => {
                    const extRec = mappingResult.extension.assets.find(
                      x =>
                        x.assetIdentifier.identifier.value === asset.identifier.identifier.value &&
                        x.assetIdentifier.identifierType === asset.identifier.identifierType
                    );
                    return (
                      <tr key={i} className="hover:bg-slate-900/40 transition">
                        <td className="py-2 px-3 text-amber-400 font-semibold">{asset.ref}</td>
                        <td className="py-2 px-3 text-white font-bold">
                          {asset.identifier.identifierType}:{asset.identifier.identifier.value}
                        </td>
                        <td className="py-2 px-3 text-slate-300">
                          {asset.assetType} {asset.securityType ? `(${asset.securityType})` : ''}
                        </td>
                        <td className="py-2 px-3 text-slate-300">{asset.currency}</td>
                        <td className="py-2 px-3 text-right text-slate-300">
                          {asset.quantity !== undefined ? asset.quantity.toLocaleString() : '—'}
                        </td>
                        <td className="py-2 px-3 text-right text-emerald-400 font-bold">
                          {asset.marketValue !== undefined ? formatGbp(asset.marketValue) : '—'}
                        </td>
                        <td className="py-2 px-3 text-slate-300">
                          {asset.maturityYears !== undefined ? `${asset.maturityYears.toFixed(2)}Y` : '—'}
                        </td>
                        <td className="py-2 px-3">
                          {extRec?.settlementNetwork ? (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 text-[10px]">
                              {extRec.settlementNetwork}
                            </span>
                          ) : (
                            <span className="text-slate-500 text-[10px]">—</span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-slate-400 text-[10px]">
                          {extRec?.transferMode || extRec?.custodyModel || '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-3 border-t border-slate-800 flex items-center justify-between shrink-0">
          <div className="text-[11px] text-slate-400 font-mono">
            {mappedCount > 0 ? (
              <span>Applying will update Desk asset registry and re-calculate eligibility.</span>
            ) : (
              <span className="text-rose-400">No valid positions mapped to apply.</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition"
            >
              Cancel
            </button>

            <button
              onClick={handleApply}
              disabled={mappedCount === 0}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition shadow flex items-center gap-1.5 ${
                mappedCount > 0
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Apply to Asset Registry ({mappedCount} holdings)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
