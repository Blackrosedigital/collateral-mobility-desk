import React from 'react';
import { useAgent } from '../context/AgentContext';
import { Stage1Extract } from './how/Stage1Extract';
import { Stage2Validate } from './how/Stage2Validate';
import { Stage3Review } from './how/Stage3Review';
import { Stage4Apply } from './how/Stage4Apply';
import { Stage5Export } from './how/Stage5Export';
import { Check, Sparkles, ShieldCheck, Eye, Layers, Download } from 'lucide-react';

export const HowTab: React.FC = () => {
  const { currentStage, setCurrentStage, isScheduleApproved, validationIssues } = useAgent();

  const stages = [
    {
      index: 1,
      title: '1. Extract',
      desc: 'AI or Replay Run',
      icon: <Sparkles className="w-3.5 h-3.5" />,
    },
    {
      index: 2,
      title: '2. Validate',
      desc: 'Deterministic Rules',
      icon: <ShieldCheck className="w-3.5 h-3.5" />,
    },
    {
      index: 3,
      title: '3. Review',
      desc: 'Human-in-the-Loop',
      icon: <Eye className="w-3.5 h-3.5" />,
    },
    {
      index: 4,
      title: '4. Apply',
      desc: 'Postings P1 to P4',
      icon: <Layers className="w-3.5 h-3.5" />,
    },
    {
      index: 5,
      title: '5. Record & Export',
      desc: 'Audit & JSON Output',
      icon: <Download className="w-3.5 h-3.5" />,
    },
  ];

  const hasBlocks = validationIssues.some((i) => i.severity === 'BLOCK');

  return (
    <div className="space-y-6 py-4">
      {/* 5-Stage Stepper Bar */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-2 sm:p-3 shadow-sm">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {stages.map((stg) => {
            const isActive = currentStage === stg.index;
            const isCompleted = currentStage > stg.index || (stg.index === 3 && isScheduleApproved);

            return (
              <button
                key={stg.index}
                onClick={() => setCurrentStage(stg.index)}
                className={`p-2.5 sm:p-3 rounded-lg text-left transition-all cursor-pointer flex items-center space-x-2.5 ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                    : isCompleted
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50'
                    : 'bg-slate-50 dark:bg-slate-900/40 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700/50 border border-slate-200 dark:border-slate-700'
                }`}
              >
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold ${
                    isActive
                      ? 'bg-white text-indigo-600'
                      : isCompleted
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {isCompleted && !isActive ? <Check className="w-3.5 h-3.5" /> : stg.index}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{stg.title}</div>
                  <div
                    className={`text-[10px] truncate ${
                      isActive ? 'text-indigo-100' : 'text-slate-400'
                    }`}
                  >
                    {stg.desc}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Stage Component Render */}
      <div className="transition-all duration-200">
        {currentStage === 1 && <Stage1Extract />}
        {currentStage === 2 && <Stage2Validate />}
        {currentStage === 3 && <Stage3Review />}
        {currentStage === 4 && <Stage4Apply />}
        {currentStage === 5 && <Stage5Export />}
      </div>
    </div>
  );
};
