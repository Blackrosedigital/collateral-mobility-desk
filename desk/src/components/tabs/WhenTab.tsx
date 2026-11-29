import React, { useState } from 'react';
import { useScenario } from '../../context/ScenarioContext';
import { READINESS_CHECKLIST_DEFAULT } from '../../lib/constants';
import { ReadinessChecklistItem } from '../../types';
import { CdmExtensionGapCard } from '../CdmExtensionGapCard';
import {
  CalendarCheck,
  CheckCircle2,
  XCircle,
  AlertOctagon,
  HelpCircle,
  FileText,
  Layers,
  ShieldCheck,
  Building,
  Scale,
  Sparkles,
  Edit2,
  Plus,
} from 'lucide-react';

interface RoadmapCard {
  id: string;
  phase: 'now' | 'next' | 'later';
  swimlane: 'legal' | 'infra' | 'reg';
  title: string;
  points: string[];
  timelineBadge: string;
}

export const WhenTab: React.FC = () => {
  const { openExplain } = useScenario();
  const [checklist, setChecklist] = useState<ReadinessChecklistItem[]>(
    READINESS_CHECKLIST_DEFAULT
  );

  // Roadmap cards
  const [roadmapCards, setRoadmapCards] = useState<RoadmapCard[]>([
    // NOW
    {
      id: 'rm-now-legal',
      phase: 'now',
      swimlane: 'legal',
      title: 'Bilateral CSA Schedule Amendment',
      points: [
        'Bilateral amendment to Paragraph 11 of English Law VM CSA explicitly recognising digital MMF units.',
        'Formal English law counsel opinion on title transfer property validity under Financial Collateral Regulations 2003.',
      ],
      timelineBadge: 'Q4 2026 - Q1 2027',
    },
    {
      id: 'rm-now-infra',
      phase: 'now',
      swimlane: 'infra',
      title: 'Bilateral MMF Pilot Rail',
      points: [
        'Harbour Custody & Meridian Bank DLT node integration for out-of-hours transfer of tokenised MMF units.',
        'Manual treasury dual-signoff with automated smart-contract rule checks.',
      ],
      timelineBadge: 'In Sandbox Testing',
    },
    {
      id: 'rm-now-reg',
      phase: 'now',
      swimlane: 'reg',
      title: 'Digital Securities Sandbox (DSS)',
      points: [
        'Participation under UK Digital Securities Sandbox statutory framework with regulatory reporting.',
        'Pillar 1 capital treatment confirmed: 0% risk-weight differential vs traditional units.',
      ],
      timelineBadge: 'DSS Gate 2',
    },

    // NEXT
    {
      id: 'rm-next-legal',
      phase: 'next',
      swimlane: 'legal',
      title: 'Standardised ISDA Digital Asset Clause',
      points: [
        'Adoption of standardized ISDA digital collateral definitions & fallback protocols for node downtime.',
        'Multi-counterparty netting agreement extensions across tier-1 dealer panel.',
      ],
      timelineBadge: 'H2 2027',
    },
    {
      id: 'rm-next-infra',
      phase: 'next',
      swimlane: 'infra',
      title: 'Tokenised Gilts & Cash Leg DvP',
      points: [
        'Expansion to UK Sovereign Gilts across all tenors (<1Y to 30Y).',
        'Settlement via commercial bank tokenised deposits for simultaneous DvP and cash excess return.',
      ],
      timelineBadge: 'H2 2027',
    },
    {
      id: 'rm-next-reg',
      phase: 'next',
      swimlane: 'reg',
      title: 'Weekend VM Regulatory Endorsement',
      points: [
        'PRA / FCA regulatory clarification on weekend margin call sufficiency to avert Monday morning default declarations.',
      ],
      timelineBadge: 'Consultation Phase',
    },

    // LATER
    {
      id: 'rm-later-legal',
      phase: 'later',
      swimlane: 'legal',
      title: 'Cross-Border Netting & Multi-Jurisdiction',
      points: [
        'Cross-border recognition under New York Law and Luxembourg / Irish fund jurisdictions.',
        'Insolvency carve-outs for multi-jurisdiction DLT collateral pools.',
      ],
      timelineBadge: '2028+',
    },
    {
      id: 'rm-later-infra',
      phase: 'later',
      swimlane: 'infra',
      title: 'Central Bank Money Settlement & IM',
      points: [
        'Direct settlement via synchronised Central Bank wholesale digital currency (wCBDC / RTGS sync). (Verify current timeline).',
        'Extension from Variation Margin (VM) to Initial Margin (IM) with bankruptcy-remote tri-party segregated wallet control.',
      ],
      timelineBadge: 'Verify current timeline',
    },
    {
      id: 'rm-later-reg',
      phase: 'later',
      swimlane: 'reg',
      title: 'Global Basel Standards Integration',
      points: [
        'Basel Committee on Banking Supervision (BCBS) unified framework for tokenised traditional assets (Group 1b capital treatment).',
      ],
      timelineBadge: 'International Standard',
    },
  ]);

  const toggleCheck = (id: number) => {
    setChecklist(prev =>
      prev.map(item => (item.id === id ? { ...item, checked: !item.checked } : item))
    );
  };

  // Check critical condition: If any of items 1, 2, or 3 fail:
  const criticalItems = checklist.filter(c => c.isCoreRequirement);
  const criticalFail = criticalItems.some(c => !c.checked);
  const totalChecked = checklist.filter(c => c.checked).length;

  return (
    <div className="space-y-6 pb-12">
      {/* Tab 4 In One Line Banner */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 sm:p-5 relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <span className="text-[11px] font-mono uppercase tracking-wider text-amber-400 font-semibold flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              In One Line
            </span>
            <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
              Progression from bilateral sandbox pilots to market-wide multi-currency atomic
              collateral mobility.
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Adoption does not require rewriting derivatives law: it requires phased bilateral CSA
              schedule amendments, verified settlement finality, and synchronised custody wallets.
            </p>
          </div>

          <button
            onClick={() =>
              openExplain({
                title: 'Market Readiness & Institutional Roadmap',
                category: 'concept',
                summary:
                  'Why legal enforceability and settlement finality take precedence over technology stack choices.',
                details: {
                  checklistScore: `${totalChecked}/${checklist.length}`,
                  legalGateStatus: criticalFail ? 'Blocked (Legal Gap)' : 'Clear',
                },
              })
            }
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium self-start md:self-center transition shrink-0"
          >
            <HelpCircle className="w-4 h-4 text-amber-400" />
            <span>Explain Implementation Path</span>
          </button>
        </div>
      </div>

      {/* SECTION 1: READINESS CHECKLIST (8 ITEMS) */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm sm:text-base font-bold text-white">
                Institutional Readiness & Governance Checklist (8 Key Gates)
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Verify legal, infrastructural, and regulatory prerequisites before bilateral
              go-live.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-mono font-bold text-slate-300">
              Score: <span className="text-emerald-400">{totalChecked}</span> / {checklist.length}{' '}
              Verified
            </span>
          </div>
        </div>

        {/* CRITICAL GATE RED BANNER IF ANY OF ITEMS 1, 2, OR 3 FAIL */}
        {criticalFail && (
          <div className="p-4 rounded-xl bg-rose-950/80 border-2 border-rose-600 text-rose-200 text-xs shadow-lg animate-pulse flex items-start gap-3">
            <AlertOctagon className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-sm text-white font-mono uppercase tracking-wider">
                Not ready: legal or finality gap
              </div>
              <p className="mt-1 leading-relaxed text-rose-200 font-sans">
                Items 1, 2, or 3 (Legal Enforceability, CSA Schedule Amendment, or Settlement Asset
                Finality) are unverified. Under English law, proceeding without robust property title
                transfer and insolvency protection risks clawback by a liquidator under the
                Insolvency Act 1986.
              </p>
            </div>
          </div>
        )}

        {/* Checklist items list */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {checklist.map(item => {
            return (
              <div
                key={item.id}
                onClick={() => toggleCheck(item.id)}
                className={`cursor-pointer p-3 rounded-lg border text-xs transition flex items-start gap-3 ${
                  item.checked
                    ? 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                    : item.isCoreRequirement
                    ? 'bg-rose-950/30 border-rose-900/60 text-slate-300'
                    : 'bg-slate-950/30 border-slate-800/80 text-slate-400'
                }`}
              >
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={() => toggleCheck(item.id)}
                  onClick={e => e.stopPropagation()}
                  className="mt-0.5 accent-amber-500 rounded cursor-pointer"
                />

                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-200 text-xs">
                      #{item.id}. {item.title}
                    </span>
                    {item.isCoreRequirement && (
                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-rose-950 text-rose-400 border border-rose-800">
                        CORE GATE
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed font-sans">
                    {item.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* WHERE CDM NEEDS EXTENDING (Requirement 6) */}
      <CdmExtensionGapCard />

      {/* SECTION 2: ROADMAP WITH THREE SWIMLANES (NOW / NEXT / LATER) */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <CalendarCheck className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm sm:text-base font-bold text-white">
                Industry Roadmap: Now · Next · Later
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Three parallel tracks: Legal & Documentation, Market Infrastructure, and Regulation &
              Capital.
            </p>
          </div>
        </div>

        {/* 3 Swimlane Columns */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Track 1: NOW */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <h4 className="font-bold text-white text-sm">NOW: Bilateral Pilot</h4>
              </div>
              <span className="text-[11px] font-mono text-emerald-400 font-semibold">Q4 2026</span>
            </div>

            <div className="space-y-3">
              {roadmapCards
                .filter(c => c.phase === 'now')
                .map(card => (
                  <div
                    key={card.id}
                    className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
                      <span className="uppercase tracking-wider font-semibold text-amber-400">
                        {card.swimlane === 'legal'
                          ? 'Legal & Documentation'
                          : card.swimlane === 'infra'
                          ? 'Market Infrastructure'
                          : 'Regulation & Capital'}
                      </span>
                      <span>{card.timelineBadge}</span>
                    </div>

                    <div className="font-bold text-slate-200">{card.title}</div>

                    <ul className="list-disc list-inside space-y-1 text-[11px] text-slate-400 leading-relaxed font-sans">
                      {card.points.map((pt, idx) => (
                        <li key={idx}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                ))}
            </div>
          </div>

          {/* Track 2: NEXT */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                <h4 className="font-bold text-white text-sm">NEXT: Multi-Asset & Cash Leg</h4>
              </div>
              <span className="text-[11px] font-mono text-amber-400 font-semibold">2027</span>
            </div>

            <div className="space-y-3">
              {roadmapCards
                .filter(c => c.phase === 'next')
                .map(card => (
                  <div
                    key={card.id}
                    className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
                      <span className="uppercase tracking-wider font-semibold text-amber-400">
                        {card.swimlane === 'legal'
                          ? 'Legal & Documentation'
                          : card.swimlane === 'infra'
                          ? 'Market Infrastructure'
                          : 'Regulation & Capital'}
                      </span>
                      <span>{card.timelineBadge}</span>
                    </div>

                    <div className="font-bold text-slate-200">{card.title}</div>

                    <ul className="list-disc list-inside space-y-1 text-[11px] text-slate-400 leading-relaxed font-sans">
                      {card.points.map((pt, idx) => (
                        <li key={idx}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                ))}
            </div>
          </div>

          {/* Track 3: LATER */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-cyan-400" />
                <h4 className="font-bold text-white text-sm">LATER: Central Bank Money & IM</h4>
              </div>
              <span className="text-[11px] font-mono text-cyan-400 font-semibold">2028+</span>
            </div>

            <div className="space-y-3">
              {roadmapCards
                .filter(c => c.phase === 'later')
                .map(card => (
                  <div
                    key={card.id}
                    className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
                      <span className="uppercase tracking-wider font-semibold text-cyan-400">
                        {card.swimlane === 'legal'
                          ? 'Legal & Documentation'
                          : card.swimlane === 'infra'
                          ? 'Market Infrastructure'
                          : 'Regulation & Capital'}
                      </span>
                      <span className="text-amber-300 font-medium">{card.timelineBadge}</span>
                    </div>

                    <div className="font-bold text-slate-200">{card.title}</div>

                    <ul className="list-disc list-inside space-y-1 text-[11px] text-slate-400 leading-relaxed font-sans">
                      {card.points.map((pt, idx) => (
                        <li key={idx}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
