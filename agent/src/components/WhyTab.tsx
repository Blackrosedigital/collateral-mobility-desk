import React from 'react';
import { AlertTriangle, Zap, ExternalLink, BookOpen, Layers, GitBranch } from 'lucide-react';

export const WhyTab: React.FC = () => {
  return (
    <div className="space-y-8 py-4">
      {/* Thesis Header */}
      <div className="bg-gradient-to-r from-blue-900/20 via-indigo-900/20 to-purple-900/20 border border-blue-200 dark:border-blue-800/60 rounded-2xl p-6 sm:p-8 text-center sm:text-left">
        <span className="text-xs font-semibold tracking-wider uppercase text-blue-600 dark:text-cyan-400">
          The Fundamental Problem
        </span>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-2 mb-3">
          "Collateral terms are negotiated as text; a ledger can only enforce data."
        </h2>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-3xl leading-relaxed">
          OTC bilateral credit support annexes (CSAs) govern trillions of pounds in margin obligations.
          Yet their elections sit trapped in unstructured PDFs and bilateral side letters. While tokenisation
          promises instant 24/7 margin settlement, an automated smart-contract ledger cannot parse ambiguous legal prose.
        </p>
      </div>

      {/* Three Core Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Card 1 */}
        <div className="bg-white dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700/80 p-6 flex flex-col justify-between shadow-sm hover:border-slate-300 dark:hover:border-slate-600 transition-all">
          <div>
            <div className="w-10 h-10 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-4">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">
              1. Manual Re-keying Today
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
              Today, collateral operations re-key bespoke Paragraph 13 eligibility schedules, haircut tables, and concentration limits by hand into disparate margin management tools (e.g. Sionic, Acadia, internal risk engines).
            </p>
            <ul className="text-xs text-slate-500 dark:text-slate-400 space-y-1.5 list-disc list-inside">
              <li>High operational transcription error rates</li>
              <li>T+1 to T+2 delay negotiating margin disputes</li>
              <li>Unverified interpretations between counterparties</li>
            </ul>
          </div>
          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-700/60 text-[11px] text-slate-400">
            Frictional cost: £120m+ annually in operational overhead and dispute resolution delays across tier-1 dealers.
          </div>
        </div>

        {/* Card 2 */}
        <div className="bg-white dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700/80 p-6 flex flex-col justify-between shadow-sm hover:border-slate-300 dark:hover:border-slate-600 transition-all">
          <div>
            <div className="w-10 h-10 rounded-lg bg-cyan-100 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 flex items-center justify-center mb-4">
              <Zap className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">
              2. Why Tokenised Collateral Raises the Stakes
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
              Tokenised cash and tokenised money market funds (MMFs) execute in seconds across distributed financial market infrastructures (e.g. UK Digital Securities Sandbox, Canton, Partior).
            </p>
            <ul className="text-xs text-slate-500 dark:text-slate-400 space-y-1.5 list-disc list-inside">
              <li>Atomic settlement means post-settlement reversal is impossible</li>
              <li>A bad eligibility decision triggers immediate contract breach</li>
              <li>Custody, segregation and ledger identity must be encoded natively</li>
            </ul>
          </div>
          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-700/60 text-[11px] text-slate-400">
            Speed demands deterministic machine verification: code must enforce legal terms directly at the point of delivery.
          </div>
        </div>

        {/* Card 3 */}
        <div className="bg-white dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700/80 p-6 flex flex-col justify-between shadow-sm hover:border-slate-300 dark:hover:border-slate-600 transition-all">
          <div>
            <div className="w-10 h-10 rounded-lg bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-4">
              <BookOpen className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">
              3. What ISDA Has Said
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
              ISDA and FINOS have championed machine-readable standards through the Common Domain Model (CDM) and Digital Regulatory Reporting (DRR).
            </p>
            <div className="space-y-2.5">
              <a
                href="https://www.isda.org/2021/10/25/isda-cdm-for-collateral/"
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between text-xs font-medium text-indigo-600 dark:text-cyan-400 hover:underline group"
              >
                <span>ISDA CDM for Collateral Representation</span>
                <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-cyan-400" />
              </a>
              <a
                href="https://finos.org/common-domain-model"
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between text-xs font-medium text-indigo-600 dark:text-cyan-400 hover:underline group"
              >
                <span>FINOS CDM Repository (EligibleCollateralSpecification)</span>
                <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-cyan-400" />
              </a>
              <a
                href="https://www.isda.org/a/v3TgE/Tokenized-Collateral-in-Derivatives-Markets.pdf"
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between text-xs font-medium text-indigo-600 dark:text-cyan-400 hover:underline group"
              >
                <span>ISDA Paper: Tokenised Collateral in Derivatives Markets</span>
                <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-cyan-400" />
              </a>
            </div>
          </div>
          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-700/60 text-[11px] text-slate-400">
            ISDA quote: "Standardising legal terms into machine-readable domain models is the linchpin for cross-industry automation."
          </div>
        </div>
      </div>

      {/* The Core Agent Principle */}
      <div className="bg-slate-100 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 rounded-xl p-5 sm:p-6">
        <div className="flex items-start space-x-3">
          <Layers className="w-5 h-5 text-indigo-500 mt-0.5 flex-shrink-0" />
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              The Agent's Operating Thesis: Verifiable Human-in-the-Loop
            </h4>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
              The application never treats the LLM as infallible. Instead, AI serves as an accelerator:
              extracting candidates with pinpoint verbatim citations and confidence metrics. Every single field must pass
              deterministic CDM schema validation and be approved or edited by an authorised collateral manager before
              any schedule is loaded onto a tokenised settlement ledger.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
