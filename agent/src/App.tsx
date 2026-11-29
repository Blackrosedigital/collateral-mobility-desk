import React, { useState } from 'react';
import { AgentProvider, useAgent } from './context/AgentContext';
import { Header } from './components/Header';
import { TabsNav, type TabKey } from './components/TabsNav';
import { WhyTab } from './components/WhyTab';
import { WhatTab } from './components/WhatTab';
import { HowTab } from './components/HowTab';
import { WhenTab } from './components/WhenTab';
import { AuditDrawer } from './components/AuditDrawer';
import { PresentModeOverlay } from './components/PresentModeOverlay';

const AppContent: React.FC = () => {
  const { theme } = useAgent();
  const [activeTab, setActiveTab] = useState<TabKey>('HOW');

  return (
    <div className={`min-h-screen transition-colors duration-200 ${theme === 'dark' ? 'dark bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      {/* Header Bar */}
      <Header />

      {/* Primary Tab Navigation */}
      <TabsNav activeTab={activeTab} onTabChange={setActiveTab} />

      {/* Main Tab View Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24">
        {activeTab === 'WHY' && <WhyTab />}
        {activeTab === 'WHAT' && <WhatTab />}
        {activeTab === 'HOW' && <HowTab />}
        {activeTab === 'WHEN' && <WhenTab />}
      </main>

      {/* Slide-out Audit Drawer */}
      <AuditDrawer />

      {/* Present Mode Guided Overlay */}
      <PresentModeOverlay onSelectTab={setActiveTab} />

      {/* Footer Disclaimer */}
      <footer className="border-t border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-900/60 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
        <div className="max-w-7xl mx-auto px-4 space-y-1">
          <p>
            <strong>Clause-to-CDM Agent v0</strong> · Built for the ISDA Interview Demonstration · All data labelled: <em>Illustrative — not market data, not ISDA wording</em>.
          </p>
          <p className="text-[11px] text-slate-400">
            FINOS Common Domain Model (CDM) subset commit 9e036949 · Standard VM CSA 2016 English Law · Tokenised Settlement Sandbox Prototype
          </p>
        </div>
      </footer>
    </div>
  );
};

export default function App() {
  return (
    <AgentProvider>
      <AppContent />
    </AgentProvider>
  );
}
