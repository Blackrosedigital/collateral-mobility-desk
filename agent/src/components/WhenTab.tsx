import React from 'react';
import { Milestone, CheckCircle2, ArrowRight, ShieldCheck, FileCheck, Layers, GitPullRequest } from 'lucide-react';

export const WhenTab: React.FC = () => {
  const phases = [
    {
      phase: 'Phase 1',
      title: 'Working Prototype Simulator',
      timeline: 'Q4 2026 (Completed v0)',
      status: 'CURRENT PHASE',
      statusColor: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700',
      description: 'Proof of concept demonstrating traceable clause extraction, deterministic schema enforcement, and interactive human verification.',
      deliverables: [
        'Deterministic validation engine preventing unverified AI outputs',
        'Verification of P1-P4 test postings using src/cdm eligibility rules',
        'SHA-256 hash-chained cryptographic audit trail on every action',
        'Offline Recorded mode replay for reproducible interview demos',
      ],
      gate: 'Gate 1 Criteria: 100% pass on acceptance criteria E1-E4 and P1-P4; zero silent AI hallucination acceptance.',
    },
    {
      phase: 'Phase 2',
      title: 'Working-Group Industry Trial',
      timeline: 'Q1-Q2 2027',
      status: 'PLANNED',
      statusColor: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border-blue-300 dark:border-blue-700',
      description: 'Pilot test on 10 to 20 real-world bilateral CSAs executed under NDA with buy-side asset managers and sell-side broker-dealers.',
      deliverables: [
        'Corpus of 20 anonymised English Law & New York Law CSAs',
        'Double-blind benchmark: LLM extraction vs independent senior derivatives counsel',
        'Measurement of human review time compression (target: 4 hours reduced to < 8 minutes)',
        'Expanded dictionary of bespoke collateral amendments and side letters',
      ],
      gate: 'Gate 2 Criteria: 99.8% precision on legal clause citation bounds; 0 unverified critical fields; bilateral legal counsel sign-off.',
    },
    {
      phase: 'Phase 3',
      title: 'Integration Pilot & FINOS Standard Proposal',
      timeline: 'Q3-Q4 2027',
      status: 'STRATEGIC TARGET',
      statusColor: 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 border-purple-300 dark:border-purple-700',
      description: 'End-to-end integration into live tokenised collateral mobility desks and formal standardisation within FINOS and ISDA working groups.',
      deliverables: [
        'Direct API bridge to Digital Securities Sandbox ledgers (e.g. Harbour Custody / DEMO-LEDGER-1)',
        'CDM Extension Contribution Proposal to FINOS for tokenisation criteria (SettlementNetwork, TokenStandard, CustodyModel)',
        'Integration into Acadia / MarginManager workflows for automated margin calls',
        'Production HSM audit log signing for regulatory compliance (PRA / FCA / CFTC)',
      ],
      gate: 'Gate 3 Criteria: Formal ISDA Legal Opinions on smart-contract enforceable schedules; FINOS Collateral Working Group RFC acceptance.',
    },
  ];

  return (
    <div className="space-y-8 py-4">
      {/* Intro */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-indigo-900/60 rounded-2xl p-6 sm:p-8 text-white">
        <span className="text-xs font-semibold tracking-wider uppercase text-cyan-400">
          Strategic Delivery Roadmap
        </span>
        <h2 className="text-2xl sm:text-3xl font-extrabold mt-2 mb-3">
          Phased Rollout with Rigorous Gates
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 max-w-3xl leading-relaxed">
          Transitioning from textual OTC legal agreements to automated on-ledger collateral schedules requires
          a stepwise approach that prioritises legal certainty and institutional consensus before production execution.
        </p>
      </div>

      {/* Roadmap Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {phases.map((ph, idx) => (
          <div
            key={idx}
            className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6 flex flex-col justify-between shadow-sm relative overflow-hidden"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-indigo-600 dark:text-cyan-400">
                  {ph.phase} · {ph.timeline}
                </span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${ph.statusColor}`}>
                  {ph.status}
                </span>
              </div>

              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {ph.title}
              </h3>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {ph.description}
              </p>

              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Key Deliverables
                </h4>
                <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5">
                  {ph.deliverables.map((item, itemIdx) => (
                    <li key={itemIdx} className="flex items-start gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-indigo-500 mt-0.5 flex-shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Gate Section */}
            <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-700/60">
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 text-[11px] text-amber-900 dark:text-amber-200">
                <strong>{ph.gate}</strong>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* FINOS CDM Extension Proposal Highlight */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <GitPullRequest className="w-6 h-6 text-indigo-500 flex-shrink-0 mt-0.5" />
          <div className="space-y-2">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              The Proposed FINOS CDM Extension: Tokenisation Attributes
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              ISDA CDM today models <em>what an asset is</em> (e.g. Debt, Fund, Sovereign, Currency). It does not yet model <em>how it is tokenised or settled</em>.
              Our proposal to FINOS introduces a companion criterion: <code>SettlementNetwork</code> and tokenisation attributes (<code>tokenStandard</code>, <code>settlementFinalityPoint</code>, <code>custodyModel</code>)
              allowing automated schedules to enforce on-ledger eligibility without breaking backward CDM compatibility.
            </p>
            <div className="pt-2">
              <span className="text-[11px] font-mono text-indigo-600 dark:text-cyan-400">
                Source: src/extensions/tokenisation-extension.json (Gap map & attribute definitions ready for RFC)
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
