import React from 'react';
import { useScenario } from '../context/ScenarioContext';
import { ROLE_DEFINITIONS } from '../lib/constants';
import { UserRole } from '../types';
import {
  Landmark,
  Building2,
  ShieldCheck,
  Cpu,
  Eye,
  Zap,
  ArrowRight,
  Tv,
  CheckCircle2,
} from 'lucide-react';

const ROLE_ICONS: Record<UserRole, React.ReactNode> = {
  buy_side: <Landmark className="w-6 h-6 text-amber-400" />,
  dealer: <Building2 className="w-6 h-6 text-cyan-400" />,
  custodian: <ShieldCheck className="w-6 h-6 text-emerald-400" />,
  ledger_operator: <Cpu className="w-6 h-6 text-purple-400" />,
  supervisor: <Eye className="w-6 h-6 text-blue-400" />,
};

const ENTER_LABELS: Record<UserRole, string> = {
  buy_side: 'Enter as Buy-side',
  dealer: 'Enter as Dealer',
  custodian: 'Enter as Custodian',
  ledger_operator: 'Enter as Ledger operator',
  supervisor: 'Enter as Supervisor',
};

const CARD_BORDERS: Record<UserRole, string> = {
  buy_side: 'hover:border-amber-500/60 hover:shadow-amber-500/10',
  dealer: 'hover:border-cyan-500/60 hover:shadow-cyan-500/10',
  custodian: 'hover:border-emerald-500/60 hover:shadow-emerald-500/10',
  ledger_operator: 'hover:border-purple-500/60 hover:shadow-purple-500/10',
  supervisor: 'hover:border-blue-500/60 hover:shadow-blue-500/10',
};

const BUTTON_STYLES: Record<UserRole, string> = {
  buy_side: 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold',
  dealer: 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold',
  custodian: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold',
  ledger_operator: 'bg-purple-500 hover:bg-purple-400 text-white font-bold',
  supervisor: 'bg-blue-500 hover:bg-blue-400 text-white font-bold',
};

export const LandingSeatSelector: React.FC = () => {
  const { setCurrentRole, setShowLandingScreen, startDemo } = useScenario();

  const handleSelectRole = (role: UserRole) => {
    setCurrentRole(role);
    setShowLandingScreen(false);
  };

  const handleSkipToDesk = () => {
    setCurrentRole('buy_side');
    setShowLandingScreen(false);
  };

  const handleStartPresentMode = () => {
    setShowLandingScreen(false);
    startDemo();
  };

  const rolesList: UserRole[] = [
    'buy_side',
    'dealer',
    'custodian',
    'ledger_operator',
    'supervisor',
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between p-4 sm:p-6 lg:p-10 relative overflow-hidden">
      {/* Background glow effects */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* Top Header / Badges */}
      <div className="max-w-6xl mx-auto w-full flex items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div className="flex items-center gap-2.5">
          <span className="p-2 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/30">
            <Zap className="w-5 h-5 text-amber-400" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-base sm:text-lg tracking-tight text-white">
                Collateral Mobility Desk
              </span>
              <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                Core v.01
              </span>
              <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                Views v.02
              </span>
            </div>
            <p className="text-xs text-slate-400 font-mono hidden sm:block">
              Institutional Out-of-Hours Collateral Mobility & Settlement Engine
            </p>
          </div>
        </div>

        {/* Action links */}
        <div className="flex items-center gap-3 text-xs">
          <button
            onClick={handleStartPresentMode}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 transition font-medium"
            title="Launch 7-step guided presentation walkthrough"
          >
            <Tv className="w-3.5 h-3.5 text-amber-400" />
            <span>Present Mode</span>
          </button>
          <button
            onClick={handleSkipToDesk}
            className="text-slate-400 hover:text-white underline underline-offset-4 transition"
          >
            Skip to desk →
          </button>
        </div>
      </div>

      {/* Center Hero Section */}
      <div className="max-w-6xl mx-auto w-full my-auto py-8 sm:py-12">
        <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-12 space-y-3">
          <h2 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
            Collateral Mobility Desk — choose your seat
          </h2>
          <p className="text-sm sm:text-base text-slate-300">
            One margin call, one shared ledger, five perspectives. Illustrative — not market data.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-mono text-slate-400 pt-1">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
              Shared Ledger State
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
              2016 ISDA English Law VM CSA
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
              No Credentials Required
            </span>
          </div>
        </div>

        {/* Five Seat Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {rolesList.map(roleKey => {
            const roleDef = ROLE_DEFINITIONS[roleKey];
            return (
              <div
                key={roleKey}
                className={`bg-slate-900/90 border border-slate-800 rounded-xl p-5 flex flex-col justify-between transition-all duration-200 shadow-md ${CARD_BORDERS[roleKey]}`}
              >
                <div>
                  {/* Icon & Role Badge */}
                  <div className="flex items-center justify-between mb-3">
                    <span className={`p-2 rounded-lg ${roleDef.badgeBg} border ${roleDef.badgeBorder}`}>
                      {ROLE_ICONS[roleKey]}
                    </span>
                    <span
                      className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded border ${roleDef.badgeBg} ${roleDef.badgeText} ${roleDef.badgeBorder}`}
                    >
                      {roleDef.name}
                    </span>
                  </div>

                  {/* Seat Title & Party */}
                  <h3 className="font-bold text-sm text-white mb-1.5 leading-snug">
                    {roleDef.seatTitle}
                  </h3>

                  {/* One-Line Tagline from prompt */}
                  <p className="text-xs text-amber-300/90 font-medium italic mb-2.5">
                    "{roleDef.tagline}"
                  </p>

                  {/* Description */}
                  <p className="text-[11px] text-slate-400 leading-relaxed mb-4">
                    {roleDef.description}
                  </p>
                </div>

                {/* Enter Button */}
                <button
                  onClick={() => handleSelectRole(roleKey)}
                  className={`w-full py-2.5 px-3 rounded-lg text-xs flex items-center justify-center gap-1.5 transition ${BUTTON_STYLES[roleKey]}`}
                >
                  <span>{ENTER_LABELS[roleKey]}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer Info */}
      <div className="max-w-6xl mx-auto w-full pt-4 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
        <p className="text-center sm:text-left">
          All 5 seats observe the same deterministic state machine and cryptographic SHA-256 ledger.
        </p>
        <div className="flex items-center gap-4">
          <button
            onClick={handleSkipToDesk}
            className="text-amber-400 hover:text-amber-300 font-medium transition"
          >
            Enter as Buy-side →
          </button>
        </div>
      </div>
    </div>
  );
};
