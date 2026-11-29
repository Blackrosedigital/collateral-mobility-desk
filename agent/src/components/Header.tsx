import React from 'react';
import { useAgent } from '../context/AgentContext';
import { formatSimulatedTime, getStageTimestamp } from '../utils/clock';
import { Clock, ShieldCheck, PlayCircle, RotateCcw, Sun, Moon, Database, Download } from 'lucide-react';

export const Header: React.FC = () => {
  const {
    theme,
    toggleTheme,
    currentStage,
    auditEvents,
    setIsAuditDrawerOpen,
    resetAll,
    startPresentMode,
    presentMode,
  } = useAgent();

  const currentTimeStr = formatSimulatedTime(getStageTimestamp(currentStage - 1));

  return (
    <header className="border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur sticky top-0 z-30 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          {/* Logo & Product Name */}
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-500 flex items-center justify-center text-white shadow-md shadow-indigo-500/20">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Clause-to-CDM Agent
                </h1>
                <span className="text-[11px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                  CDM-aligned subset
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                AI extraction & human-in-the-loop review enforcing ISDA collateral on tokenised ledgers
              </p>
            </div>
          </div>

          {/* Controls & Clock */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {/* Simulated Clock Badge */}
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-100 dark:bg-slate-800 text-xs font-mono text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
              <Clock className="w-3.5 h-3.5 text-cyan-500" />
              <span>{currentTimeStr}</span>
            </div>

            {/* Present Mode Button */}
            <button
              onClick={startPresentMode}
              disabled={presentMode.active}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                presentMode.active
                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                  : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm'
              }`}
              title="Start guided 5-minute presentation for ISDA interview panel"
            >
              <PlayCircle className="w-4 h-4" />
              <span>{presentMode.active ? 'Presenting...' : 'Present Mode'}</span>
            </button>

            {/* Audit Drawer Trigger */}
            <button
              onClick={() => setIsAuditDrawerOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 transition-colors"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span>Audit Trail ({auditEvents.length})</span>
            </button>

            {/* Download Version Archive Button */}
            <a
              href="/api/download/zip"
              download="clause-to-cdm-agent-v0.zip"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 transition-colors"
              title="Download complete version ZIP archive (code, scenarios, golden schedule)"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Download v0 (ZIP)</span>
            </a>

            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors"
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} theme`}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Reset Button */}
            <button
              onClick={resetAll}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 transition-colors"
              title="Reset simulator to initial state"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Mandatory Illustrative Disclaimer Banner */}
        <div className="mt-2 text-center sm:text-left">
          <span className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
            ⚠️ Illustrative — not market data, not ISDA wording. Every value is traceable to clause text; nothing is applied until a person approves it.
          </span>
        </div>
      </div>
    </header>
  );
};
