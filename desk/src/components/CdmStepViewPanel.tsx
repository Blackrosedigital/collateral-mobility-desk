import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Copy, Check, FileSpreadsheet, Hash } from 'lucide-react';

interface CdmStepViewPanelProps {
  cdmType: string;
  cdmObject: any;
  cdmHash?: string;
}

export const CdmStepViewPanel: React.FC<CdmStepViewPanelProps> = ({
  cdmType,
  cdmObject,
  cdmHash,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [isCopied, setIsCopied] = useState<boolean>(false);

  const formattedJson = JSON.stringify(cdmObject, null, 2);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(formattedJson);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  return (
    <div className="bg-slate-950/80 border border-slate-800 rounded-xl overflow-hidden transition">
      {/* Header bar: default collapsed, one click to expand */}
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="p-3 sm:p-3.5 flex items-center justify-between cursor-pointer hover:bg-slate-900/60 transition gap-2"
      >
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="p-1 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <FileSpreadsheet className="w-3.5 h-3.5" />
          </span>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-white tracking-tight">CDM View</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
              {cdmType}
            </span>
            <span className="text-[10px] text-slate-400 hidden sm:inline font-mono">
              FINOS CDM commit 9e03694
            </span>
          </div>
          {cdmHash && (
            <span className="text-[10px] font-mono text-slate-400 flex items-center gap-1 bg-slate-900 px-1.5 py-0.5 rounded border border-slate-800">
              <Hash className="w-2.5 h-2.5 text-cyan-400" />
              <span>{cdmHash.substring(0, 10)}...</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={handleCopy}
            className="flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[10px] font-mono transition border border-slate-700"
            title="Copy CDM JSON payload"
          >
            {isCopied ? (
              <>
                <Check className="w-3 h-3 text-emerald-400" />
                <span className="text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                <span>Copy</span>
              </>
            )}
          </button>
          <span className="text-slate-400 p-1">
            {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </div>
      </div>

      {/* Expanded Content */}
      {isOpen && (
        <div className="p-3 border-t border-slate-800 bg-slate-950 font-mono text-[11px] text-emerald-400 space-y-2 animate-fadeIn">
          <div className="flex items-center justify-between text-[10px] text-slate-400 pb-1 border-b border-slate-900">
            <span>Canonical CDM Object Payload</span>
            <span>{formattedJson.split('\n').length} lines</span>
          </div>
          {cdmType === 'MarginCallExposure' && (
            <div className="px-2.5 py-1 rounded bg-amber-500/10 border border-amber-500/20 text-[10px] text-amber-300 font-sans italic flex items-center gap-1.5">
              <span>tradePortfolio summarised — positions and lineage omitted</span>
            </div>
          )}
          <pre className="overflow-x-auto max-h-72 p-2 rounded bg-slate-900/60 border border-slate-800 text-slate-200 leading-relaxed scrollbar-thin">
            {formattedJson}
          </pre>
        </div>
      )}
    </div>
  );
};
