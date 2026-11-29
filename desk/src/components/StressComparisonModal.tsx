import React from 'react';
import { formatGbp } from '../lib/optimiser';
import { X, TrendingDown, AlertTriangle, ShieldCheck, Zap, Info } from 'lucide-react';

interface StressComparisonModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectShock: (bp: number) => void;
}

export const StressComparisonModal: React.FC<StressComparisonModalProps> = ({
  isOpen,
  onClose,
  onSelectShock,
}) => {
  if (!isOpen) return null;

  const dv01 = 4_500_000;
  const cashBuffer = 50_000_000; // £50m non-forced liquidity

  const shocks = [
    { bp: 20, name: 'Moderate (+20bp)' },
    { bp: 40, name: 'Default (+40bp)' },
    { bp: 80, name: 'Severe LDI (+80bp)' },
  ].map(s => {
    const call = s.bp * dv01;
    const shortfall = Math.max(0, call - cashBuffer);
    const todayLiqCost = shortfall * 0.02 + (call * 0.0525 * (3 / 365));
    const tokenisedLiqCost = 0;
    const todayExpHours = (call * 64.5) / 1_000_000_000;
    const tokenisedExpHours = (call * 0.3) / 1_000_000_000;

    return {
      bp: s.bp,
      name: s.name,
      call,
      shortfall,
      todayLiqCost,
      tokenisedLiqCost,
      todayExpHours,
      tokenisedExpHours,
      isCliffExceeded: call > cashBuffer,
    };
  });

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs" onClick={onClose} />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-2xl text-slate-100 space-y-5 z-10 animate-fadeIn">
        {/* Header */}
        <div className="flex items-start justify-between pb-3 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400">
                <Zap className="w-4 h-4" />
              </span>
              <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
                Stress Comparison: 20bp · 40bp · 80bp Shock Matrix
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Side-by-side comparison of margin calls, settlement duration, liquidity friction, and
              uncollateralised exposure.
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Non-Forced Sale Liquidity Cliff Alert */}
        <div className="p-3.5 rounded-xl bg-rose-950/40 border border-rose-800/60 text-xs space-y-1">
          <div className="flex items-center gap-2 text-rose-300 font-bold font-mono text-[11px] uppercase tracking-wider">
            <AlertTriangle className="w-4 h-4 text-rose-400" />
            Traditional Liquidity Cliff: £50m Cash Buffer
          </div>
          <p className="text-slate-300 leading-relaxed">
            Northbank holds <strong className="text-white font-mono">£50,000,000</strong> in cash.
            In the traditional path, <strong className="text-rose-300">any call exceeding £50m</strong>{' '}
            runs out of non-forced-sale liquidity, forcing Monday open gilt liquidation at a 2.0%
            discount. The tokenised path mobilises MMF units and gilts 24/7 without selling.
          </p>
        </div>

        {/* Comparative Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px] uppercase bg-slate-950">
                <th className="py-2.5 px-3">Yield Shock</th>
                <th className="py-2.5 px-3 text-right">VM Call Required</th>
                <th className="py-2.5 px-3 text-center">Settlement Latency</th>
                <th className="py-2.5 px-3 text-right">Liquidity Cost (Today vs Tokenised)</th>
                <th className="py-2.5 px-3 text-right">Uncollateralised Exposure</th>
                <th className="py-2.5 px-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 font-sans">
              {shocks.map(s => {
                return (
                  <tr key={s.bp} className="hover:bg-slate-800/40 transition">
                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-200">{s.name}</div>
                      <div className="text-[10px] font-mono text-slate-400">
                        {s.isCliffExceeded ? (
                          <span className="text-rose-400 font-semibold">
                            Exceeds £50m cash buffer (+{formatGbp(s.shortfall)} shortfall)
                          </span>
                        ) : (
                          <span className="text-emerald-400">Within £50m cash</span>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-3 text-right font-mono font-bold text-white text-sm">
                      {formatGbp(s.call)}
                    </td>

                    <td className="py-3 px-3 text-center font-mono">
                      <div className="text-rose-400 font-bold">Today: 64.5h</div>
                      <div className="text-emerald-400 font-bold">Tokenised: 18m</div>
                    </td>

                    <td className="py-3 px-3 text-right font-mono">
                      <div className="text-rose-400 font-bold">{formatGbp(s.todayLiqCost)}</div>
                      <div className="text-emerald-400 font-bold">£0 (Zero fire-sale)</div>
                    </td>

                    <td className="py-3 px-3 text-right font-mono">
                      <div className="text-rose-400">£{s.todayExpHours.toFixed(1)}bn-hrs</div>
                      <div className="text-emerald-400 font-bold">
                        £{(s.tokenisedExpHours * 1000).toFixed(0)}m-hrs
                      </div>
                    </td>

                    <td className="py-3 px-3 text-center">
                      <button
                        onClick={() => {
                          onSelectShock(s.bp);
                          onClose();
                        }}
                        className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] transition shadow"
                      >
                        Apply {s.bp}bp
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Footer Note */}
        <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[11px] font-mono text-slate-400">
          <span>Illustrative — not market data · DV01 £4.5m per 1bp</span>
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-sans transition"
          >
            Close Table
          </button>
        </div>
      </div>
    </div>
  );
};
