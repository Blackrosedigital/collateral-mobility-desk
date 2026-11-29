import React from 'react';
import { HelpCircle, FileText, Cpu, Calendar } from 'lucide-react';

export type TabKey = 'WHY' | 'WHAT' | 'HOW' | 'WHEN';

interface TabsNavProps {
  activeTab: TabKey;
  onTabChange: (tab: TabKey) => void;
}

export const TabsNav: React.FC<TabsNavProps> = ({ activeTab, onTabChange }) => {
  const tabs: { key: TabKey; label: string; icon: React.ReactNode; desc: string }[] = [
    {
      key: 'WHY',
      label: 'WHY',
      icon: <HelpCircle className="w-4 h-4" />,
      desc: 'The Thesis & Strategic Stakes',
    },
    {
      key: 'WHAT',
      label: 'WHAT',
      icon: <FileText className="w-4 h-4" />,
      desc: 'Clause vs Golden Schedule Scope',
    },
    {
      key: 'HOW',
      label: 'HOW',
      icon: <Cpu className="w-4 h-4" />,
      desc: 'The Working Agent Simulator',
    },
    {
      key: 'WHEN',
      label: 'WHEN',
      icon: <Calendar className="w-4 h-4" />,
      desc: 'Three-Phase Roadmap & Gates',
    },
  ];

  return (
    <nav className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex space-x-1 sm:space-x-4 overflow-x-auto py-2">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => onTabChange(tab.key)}
                className={`flex items-center space-x-2 py-2.5 px-3 sm:px-4 rounded-lg font-medium text-xs sm:text-sm whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-cyan-400 shadow-sm border border-slate-200 dark:border-slate-700'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/50'
                }`}
              >
                <span className={isActive ? 'text-indigo-600 dark:text-cyan-400' : 'text-slate-400'}>
                  {tab.icon}
                </span>
                <span className="font-bold tracking-wide">{tab.label}</span>
                <span className="hidden md:inline text-xs opacity-75 font-normal">
                  — {tab.desc}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
};
