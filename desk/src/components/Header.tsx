import React from 'react';
import { useScenario } from '../context/ScenarioContext';
import { ROLE_DEFINITIONS } from '../lib/constants';
import { UserRole } from '../types';
import { formatGbp } from '../lib/optimiser';
import {
  RotateCcw,
  Sliders,
  ShieldAlert,
  Zap,
  FileSpreadsheet,
  Workflow,
  CalendarCheck,
  Tv,
  Download,
  Upload,
  FileText,
  Building2,
  Landmark,
  ShieldCheck,
  Cpu,
  Eye,
  Lock,
  Radio,
} from 'lucide-react';

export const Header: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    shockBp,
    setShockBp,
    isShockLocked,
    callAmount,
    resetScenario,
    currentRole,
    setCurrentRole,
    setShowLandingScreen,
    startDemo,
    exportRun,
    importRun,
    exportCdmBundle,
    scheduleProvenance,
    importedPackage,
    openScheduleReviewModal,
  } = useScenario();

  const roleDef = ROLE_DEFINITIONS[currentRole as UserRole] || ROLE_DEFINITIONS.buy_side;

  return (
    <header className="border-b border-slate-800 bg-slate-950/95 sticky top-0 z-40 backdrop-blur-md">
      {/* Top Bar: Title, 5-Seat Role Switcher, Shock Slider, Presenter, Export, Reset */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Left Branding with Version Labels */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/30">
              <Zap className="w-4 h-4 text-amber-400" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <h1 className="font-bold text-sm sm:text-base tracking-tight text-white">
                  Collateral Mobility Desk
                </h1>
                <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                  Core Desk v.01
                </span>
                <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                  Role Views v.02
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-sans hidden sm:block">
                Solving the Out-of-Hours OTC Variation Margin Problem with Tokenisation
              </p>
            </div>
          </div>
        </div>

        {/* Center: 5-Role Switcher & Current Role Chip & Change Seat link */}
        <div className="flex items-center gap-2 bg-slate-900 p-1.5 rounded-lg border border-slate-800 text-xs">
          {/* Coloured Chip */}
          <span
            className={`font-mono text-[10px] uppercase px-2 py-0.5 rounded border font-semibold ${roleDef.badgeBg} ${roleDef.badgeText} ${roleDef.badgeBorder} hidden sm:inline-block`}
          >
            {roleDef.name}
          </span>

          {/* Desktop Segmented Control (>= 768px) */}
          <div className="hidden md:inline-flex rounded-md p-0.5 bg-slate-950 border border-slate-800/80">
            <button
              onClick={() => setCurrentRole('buy_side')}
              title="Buy-side — Northbank Pension Scheme"
              className={`flex items-center gap-1 px-2 py-1 rounded text-xs transition ${
                currentRole === 'buy_side'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Landmark className="w-3 h-3" />
              <span>Buy-side</span>
            </button>
            <button
              onClick={() => setCurrentRole('dealer')}
              title="Dealer — Meridian Bank"
              className={`flex items-center gap-1 px-2 py-1 rounded text-xs transition ${
                currentRole === 'dealer'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Building2 className="w-3 h-3" />
              <span>Dealer</span>
            </button>
            <button
              onClick={() => setCurrentRole('custodian')}
              title="Custodian — Harbour Custody"
              className={`flex items-center gap-1 px-2 py-1 rounded text-xs transition ${
                currentRole === 'custodian'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ShieldCheck className="w-3 h-3" />
              <span>Custodian</span>
            </button>
            <button
              onClick={() => setCurrentRole('ledger_operator')}
              title="Ledger operator — Ledger Operator Systems"
              className={`flex items-center gap-1 px-2 py-1 rounded text-xs transition ${
                currentRole === 'ledger_operator'
                  ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Cpu className="w-3 h-3" />
              <span>Operator</span>
            </button>
            <button
              onClick={() => setCurrentRole('supervisor')}
              title="Supervisor — Observer node (illustrative)"
              className={`flex items-center gap-1 px-2 py-1 rounded text-xs transition ${
                currentRole === 'supervisor'
                  ? 'bg-blue-500/20 text-blue-300 border border-blue-500/40 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Eye className="w-3 h-3" />
              <span>Supervisor</span>
            </button>
          </div>

          {/* Mobile Dropdown (< 768px) */}
          <div className="md:hidden">
            <select
              value={currentRole}
              onChange={e => setCurrentRole(e.target.value as UserRole)}
              className="bg-slate-950 text-slate-200 border border-slate-800 text-xs rounded px-2 py-1 focus:outline-none focus:border-amber-500 font-sans"
            >
              <option value="buy_side">Buy-side (Northbank)</option>
              <option value="dealer">Dealer (Meridian)</option>
              <option value="custodian">Custodian (Harbour)</option>
              <option value="ledger_operator">Ledger Operator</option>
              <option value="supervisor">Supervisor (Observer)</option>
            </select>
          </div>

          {/* Change Seat Link */}
          <button
            onClick={() => setShowLandingScreen(true)}
            className="text-amber-400 hover:text-amber-300 text-[11px] underline underline-offset-2 px-1 transition font-medium"
            title="Return to choose your seat screen without resetting scenario"
          >
            Change seat
          </button>
        </div>

        {/* Persistent Schedule Provenance Chip */}
        <div className="flex items-center">
          {scheduleProvenance === 'builtin' ? (
            <span
              className="font-mono text-xs px-2.5 py-1.5 rounded-lg border bg-slate-900 text-slate-400 border-slate-700/80 flex items-center gap-1.5 shrink-0"
              title="Schedule: built-in (FINOS CDM ECS-NB-MER-2026-001)"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
              <span>Schedule: built-in</span>
            </span>
          ) : scheduleProvenance === 'approved' ? (
            <button
              onClick={openScheduleReviewModal}
              className="font-mono text-xs px-2.5 py-1.5 rounded-lg border bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border-emerald-500/50 flex items-center gap-1.5 shrink-0 cursor-pointer transition shadow-sm"
              title="Click to view approved schedule verification & provenance"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>
                Schedule: {importedPackage?.agreementId || 'DEMO-CSA-0001'} · approved ·{' '}
                {importedPackage?.integrity?.packageSha256?.slice(0, 8)}
              </span>
            </button>
          ) : (
            <button
              onClick={openScheduleReviewModal}
              className="font-mono text-xs px-2.5 py-1.5 rounded-lg border bg-amber-950/80 hover:bg-amber-900 text-amber-300 border-amber-500/50 flex items-center gap-1.5 shrink-0 cursor-pointer transition shadow-sm"
              title="Click to inspect modified schedule"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              <span>
                Schedule: {importedPackage?.agreementId || 'DEMO-CSA-0001'} · modified after approval
              </span>
            </button>
          )}
        </div>

        {/* Controls Bar: Shock Slider (hidden for Supervisor), VM Call, Demo, Export, Reset */}
        <div className="flex flex-wrap items-center gap-2.5 bg-slate-950/70 p-2 rounded-lg border border-slate-800">
          {/* Supervisor Read-Only Chip or Shock Slider */}
          {currentRole === 'supervisor' ? (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-blue-950/80 text-blue-300 border border-blue-800 text-xs font-mono">
              <Radio className="w-3.5 h-3.5 text-blue-400 animate-pulse" />
              <span>Read-only observer</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 px-2">
              <Sliders className="w-3.5 h-3.5 text-slate-400" />
              <div className="flex flex-col">
                <div className="flex items-center justify-between gap-3 text-[11px]">
                  <span className="text-slate-400">Yield Shock:</span>
                  <span className="font-mono font-semibold text-amber-400">+{shockBp} bp</span>
                </div>
                {isShockLocked ? (
                  <div
                    className="flex items-center gap-1 text-[10px] text-amber-400 font-mono pt-0.5"
                    title="Call issued — reset to change shock"
                  >
                    <Lock className="w-3 h-3" />
                    <span>Call issued — reset to change shock</span>
                  </div>
                ) : (
                  <input
                    type="range"
                    min="10"
                    max="100"
                    step="5"
                    value={shockBp}
                    onChange={e => setShockBp(Number(e.target.value))}
                    className="w-24 sm:w-28 h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-amber-500"
                  />
                )}
              </div>
            </div>
          )}

          <div className="border-l border-slate-800 pl-2.5 pr-2 py-0.5 flex flex-col">
            <span className="text-[10px] text-slate-400 uppercase tracking-wider">VM Call Required</span>
            <span className="font-mono text-sm sm:text-base font-bold text-white">
              {formatGbp(callAmount)}
            </span>
          </div>

          {/* Guided Demo Button */}
          <button
            onClick={startDemo}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition shadow-sm"
            title="Start 7-step guided presentation walkthrough"
          >
            <Tv className="w-3.5 h-3.5" />
            <span>Present</span>
          </button>

          {/* Export Run */}
          <button
            onClick={exportRun}
            title="Download full scenario settings, allocations, checks, and hash-chained ledger as JSON"
            className="flex items-center gap-1 text-xs text-slate-300 hover:text-white px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Export</span>
          </button>

          {/* Export CDM */}
          <button
            onClick={exportCdmBundle}
            title="Download cdm-bundle.json containing CSA identifier, current eligibility schedule, and every CDM object produced in the run with cdmHash"
            className="flex items-center gap-1 text-xs text-amber-300 hover:text-white px-2.5 py-1.5 rounded bg-amber-950/40 hover:bg-amber-900/60 border border-amber-500/40 transition"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Export CDM</span>
          </button>

          {/* Download README.md */}
          <a
            href="/api/download-readme"
            download="README.md"
            title="Download README.md documentation"
            className="flex items-center gap-1 text-xs text-sky-300 hover:text-white px-2.5 py-1.5 rounded bg-sky-950/40 hover:bg-sky-900/60 border border-sky-500/40 transition"
          >
            <FileText className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden sm:inline">README.md</span>
          </a>

          {/* Download Source Code ZIP */}
          <a
            href="/api/download-zip"
            download="collateral-mobility-desk.zip"
            title="Download latest source code (collateral-mobility-desk.zip)"
            className="flex items-center gap-1 text-xs text-emerald-300 hover:text-white px-2.5 py-1.5 rounded bg-emerald-950/40 hover:bg-emerald-900/60 border border-emerald-500/40 transition"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline">Download ZIP</span>
          </a>

          {/* Import Run */}
          <label
            title="Import run from a saved JSON file"
            className="flex items-center gap-1 text-xs text-slate-300 hover:text-white px-2 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 cursor-pointer transition"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Import</span>
            <input
              type="file"
              accept=".json"
              className="hidden"
              onChange={e => {
                if (e.target.files?.[0]) importRun(e.target.files[0]);
                e.target.value = '';
              }}
            />
          </label>

          {/* Reset (Hidden for Supervisor) */}
          {currentRole !== 'supervisor' && (
            <button
              onClick={resetScenario}
              title="Reset scenario to default state"
              className="flex items-center gap-1.5 text-xs text-slate-300 hover:text-white px-2 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between border-t border-slate-800/80 pt-1 pb-1.5 overflow-x-auto">
        <nav className="flex space-x-1 sm:space-x-2">
          <button
            onClick={() => setActiveTab('why')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md font-medium text-xs sm:text-sm transition shrink-0 ${
              activeTab === 'why'
                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
            <span>WHY · The Liquidity Trap</span>
          </button>

          <button
            onClick={() => setActiveTab('what')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md font-medium text-xs sm:text-sm transition shrink-0 ${
              activeTab === 'what'
                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>WHAT · Eligible Collateral</span>
          </button>

          <button
            onClick={() => setActiveTab('how')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md font-medium text-xs sm:text-sm transition shrink-0 ${
              activeTab === 'how'
                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <Workflow className="w-4 h-4" />
            <span>HOW · Operating Model</span>
          </button>

          <button
            onClick={() => setActiveTab('when')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md font-medium text-xs sm:text-sm transition shrink-0 ${
              activeTab === 'when'
                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <CalendarCheck className="w-4 h-4" />
            <span>WHEN · Readiness & Roadmap</span>
          </button>
        </nav>
      </div>
    </header>
  );
};
