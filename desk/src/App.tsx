/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ScenarioProvider, useScenario } from './context/ScenarioContext';
import { Header } from './components/Header';
import { WhyTab } from './components/tabs/WhyTab';
import { WhatTab } from './components/tabs/WhatTab';
import { HowTab } from './components/tabs/HowTab';
import { WhenTab } from './components/tabs/WhenTab';
import { ExplainDrawer } from './components/ExplainDrawer';
import { GuidedDemoBar } from './components/GuidedDemoBar';
import { ToastContainer } from './components/ToastContainer';
import { LandingSeatSelector } from './components/LandingSeatSelector';
import { ScheduleReviewModal } from './components/ScheduleReviewModal';
import { HoldingsImportModal } from './components/HoldingsImportModal';

const AppContent: React.FC = () => {
  const {
    activeTab,
    showLandingScreen,
    isDemoActive,
    isReviewModalOpen,
    reviewPackage,
    reviewModalMode,
    closeScheduleReviewModal,
    applyApprovedSchedule,
    cdmSchedule,
    assets,
    scheduleProvenance,
    currentRole,
    isHoldingsModalOpen,
    closeHoldingsModal,
    applyImportedHoldings,
  } = useScenario();

  // "CHOOSE YOUR SEAT" Landing Screen shown on first load before desk; skipped in Present mode
  if (showLandingScreen && !isDemoActive) {
    return <LandingSeatSelector />;
  }

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-slate-950 text-slate-100 flex flex-col font-sans pb-16">
      {/* Inline Toast Notifications */}
      <ToastContainer />

      {/* Top Header & Navigation */}
      <Header />

      {/* Main Workspace Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-6 overflow-x-hidden">
        {activeTab === 'why' && <WhyTab />}
        {activeTab === 'what' && <WhatTab />}
        {activeTab === 'how' && <HowTab />}
        {activeTab === 'when' && <WhenTab />}
      </main>

      {/* Global Slide-Over Explain Drawer */}
      <ExplainDrawer />

      {/* Guided Walkthrough Presenter Bar */}
      <GuidedDemoBar />

      {/* Schedule Review Modal (pre-apply & read-only) */}
      {isReviewModalOpen && reviewPackage && (
        <ScheduleReviewModal
          pkg={reviewPackage}
          currentSchedule={cdmSchedule}
          assets={assets}
          mode={reviewModalMode}
          onClose={closeScheduleReviewModal}
          onApply={applyApprovedSchedule}
          isModifiedAfterApproval={scheduleProvenance === 'modified'}
          canApply={currentRole === 'buy_side' || currentRole === 'custodian'}
        />
      )}

      {/* Holdings Import Modal */}
      <HoldingsImportModal
        isOpen={isHoldingsModalOpen}
        onClose={closeHoldingsModal}
        onApplyHoldings={applyImportedHoldings}
      />

      {/* Institutional Legal & Disclaimers Footer */}
      <footer className="border-t border-slate-800/80 bg-slate-950 text-slate-400 text-xs py-6 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-300">Collateral Mobility Desk</span>
              <span className="text-slate-600">·</span>
              <span className="font-mono text-[11px] text-amber-400/90">
                Illustrative — not market data
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-400">
              This prototype is built for industry workshops, trade association evaluations, and
              regulatory sandbox engagements. All portfolios, yields, haircuts, and ledger records
              are simulated models based on published ISDA Master Agreement and English Law VM
              Credit Support Annex documentation.
            </p>
          </div>

          <div className="text-[11px] font-mono text-slate-400 shrink-0 space-y-1 sm:text-right">
            <div>ISDA 2002 Master Agreement</div>
            <div>2016 ISDA Credit Support Annex for Variation Margin (VM) — English law, title transfer</div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default function App() {
  return (
    <ScenarioProvider>
      <AppContent />
    </ScenarioProvider>
  );
}
