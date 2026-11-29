import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type {
  ExtractionRun,
  FieldProposal,
  ValidationIssue,
  PostingResult,
  AuditEvent,
  ScenarioVariantId,
  ReviewDecision,
} from '../types/agent';
import {
  CLAUSE_TEXT_DEFAULT,
  getClauseTextForVariant,
  buildProposalsForVariant,
  buildSpecFromProposals,
  BASE_EXTENSION_DATA,
  PRE_RECORDED_GOLDEN_RUN,
} from '../scenario/scenario-data';
import goldenJson from '../scenario/golden.json';
import { runDeterministicValidation } from '../evaluator/deterministic-validator';
import { TEST_POSTINGS, runPostingEvaluation } from '../evaluator/postings-evaluator';
import { sha256Canonical } from '../utils/crypto';
import { deterministicExtract } from '../extraction/clause-parser';
import { proposalsFromExtraction, extensionFromProposals, indexLinkedExcludedFromProposals } from '../extraction/proposals-from-extraction';
import { getStageTimestamp } from '../utils/clock';

interface AgentContextType {
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  variantId: ScenarioVariantId;
  setVariantId: (v: ScenarioVariantId) => void;
  applyEditedClause: (text: string) => void;
  clauseText: string;
  currentStage: number; // 1 to 5
  setCurrentStage: (stage: number) => void;
  activeRun: ExtractionRun | null;
  savedRecordedRun: ExtractionRun | null;
  hasSavedRecordedRun: boolean;
  isExtracting: boolean;
  extractError: string | null;
  runExtraction: (mode: 'live' | 'recorded') => Promise<void>;
  saveCurrentRunAsRecorded: () => void;
  validationIssues: ValidationIssue[];
  proposals: FieldProposal[];
  highlightedQuote: { quote: string; start: number; end: number; label: string } | null;
  setHighlightedQuote: (q: { quote: string; start: number; end: number; label: string } | null) => void;
  reviewDecision: (proposalId: string, action: 'APPROVE' | 'EDIT' | 'REJECT', newValue?: any, reason?: string) => void;
  approveEntireSchedule: () => void;
  isScheduleApproved: boolean;
  postingsResults: PostingResult[];
  auditEvents: AuditEvent[];
  addAuditEvent: (type: string, payload: Record<string, any>, stageIndexOverride?: number) => Promise<void>;
  isAuditDrawerOpen: boolean;
  setIsAuditDrawerOpen: (open: boolean) => void;
  resetAll: () => void;
  presentMode: {
    active: boolean;
    step: number; // 1 to 6
  };
  startPresentMode: () => void;
  stopPresentMode: () => void;
  nextPresentStep: () => void;
  prevPresentStep: () => void;
}

const AgentContext = createContext<AgentContextType | null>(null);

export const AgentProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [variantId, setVariantIdState] = useState<ScenarioVariantId>('clause');
  const [clauseText, setClauseText] = useState<string>(CLAUSE_TEXT_DEFAULT);
  const [currentStage, setCurrentStage] = useState<number>(1);
  const [activeRun, setActiveRun] = useState<ExtractionRun | null>(null);
  const [savedRecordedRun, setSavedRecordedRun] = useState<ExtractionRun | null>(PRE_RECORDED_GOLDEN_RUN);
  const [isExtracting, setIsExtracting] = useState<boolean>(false);
  const [extractError, setExtractError] = useState<string | null>(null);

  const [proposals, setProposals] = useState<FieldProposal[]>(() => buildProposalsForVariant('clause'));
  const [validationIssues, setValidationIssues] = useState<ValidationIssue[]>([]);
  const [isScheduleApproved, setIsScheduleApproved] = useState<boolean>(false);
  const [highlightedQuote, setHighlightedQuote] = useState<{ quote: string; start: number; end: number; label: string } | null>(null);
  const [postingsResults, setPostingsResults] = useState<PostingResult[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [isAuditDrawerOpen, setIsAuditDrawerOpen] = useState<boolean>(false);

  const [presentMode, setPresentMode] = useState<{ active: boolean; step: number }>({
    active: false,
    step: 1,
  });

  const toggleTheme = () => {
    setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));
  };

  // Append Audit Event with SHA-256 Hash Chaining
  const addAuditEvent = useCallback(async (type: string, payload: Record<string, any>, stageIndexOverride?: number) => {
    setAuditEvents(prev => {
      // Async inner computation
      const seq = prev.length;
      const stageIdx = stageIndexOverride ?? (currentStage - 1);
      const at = getStageTimestamp(stageIdx, seq * 2);
      const prevHash = prev.length > 0 ? prev[prev.length - 1].hash : '0000000000000000000000000000000000000000000000000000000000000000';

      const eventWithoutHash = { seq, at, type, payload, prevHash };
      // Schedule hash calculation
      sha256Canonical(eventWithoutHash).then(hash => {
        const fullEvent: AuditEvent = { ...eventWithoutHash, hash };
        setAuditEvents(currentEvents => [...currentEvents, fullEvent]);
      });

      return prev;
    });
  }, [currentStage]);

  // Handle switching variants
  const setVariantId = (newVarId: ScenarioVariantId) => {
    setVariantIdState(newVarId);
    const text = getClauseTextForVariant(newVarId);
    setClauseText(text);
    const newProps = buildProposalsForVariant(newVarId);
    setProposals(newProps);
    setIsScheduleApproved(false);
    setHighlightedQuote(null);
    setCurrentStage(1);

    addAuditEvent('VARIANT_SELECTED', {
      variantId: newVarId,
      clauseLength: text.length,
      initialProposalsCount: newProps.length,
    });
  };

  // Replace the clause with reviewer-edited text and start again from Stage 1
  const applyEditedClause = (text: string) => {
    if (text === clauseText) return;
    setClauseText(text);
    const newProps = proposalsFromExtraction(deterministicExtract(text), text);
    setProposals(newProps);
    setActiveRun(null);
    setIsScheduleApproved(false);
    setHighlightedQuote(null);
    setCurrentStage(1);
    addAuditEvent('CLAUSE_TEXT_EDITED', {
      baseVariantId: variantId,
      clauseLength: text.length,
      initialProposalsCount: newProps.length,
    });
  };

  // Run extraction: Live (server API) or Recorded
  const runExtraction = async (mode: 'live' | 'recorded') => {
    setIsExtracting(true);
    setExtractError(null);

    const timestamp = getStageTimestamp(0);

    if (mode === 'recorded') {
      // Replay saved recorded run
      const runToReplay = savedRecordedRun ?? PRE_RECORDED_GOLDEN_RUN;
      // Replay the saved run's proposals when it was captured on this exact clause text;
      // otherwise re-read the current clause deterministically.
      const replayedProps = runToReplay.clauseText === clauseText
        ? runToReplay.proposals.map(p => ({ ...p, status: 'proposed' as const, currentValue: p.proposedValue, rejectionReason: undefined }))
        : proposalsFromExtraction(deterministicExtract(clauseText), clauseText);

      const run: ExtractionRun = {
        runId: `RUN-REC-${Date.now()}`,
        mode: 'recorded',
        model: runToReplay.model,
        clauseId: 'DEMO-CSA-0001',
        clauseText,
        capturedAt: timestamp,
        proposals: replayedProps,
        extension: extensionFromProposals(replayedProps),
        rawResponse: runToReplay.rawResponse,
        spec: buildSpecFromProposals(replayedProps, variantId),
        source: 'recorded',
      };

      setActiveRun(run);
      setProposals(replayedProps);
      setIsExtracting(false);

      await addAuditEvent('EXTRACTION_RUN_COMPLETED', {
        runId: run.runId,
        mode: 'recorded',
        model: run.model,
        variantId,
        proposalsCount: replayedProps.length,
      }, 0);

      setCurrentStage(2);
      return;
    }

    // Live mode: call backend /api/extract
    try {
      const resp = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clauseText, variantId }),
      });

      if (!resp.ok) {
        throw new Error(`Extraction server responded with HTTP ${resp.status}`);
      }

      const data = await resp.json();
      if (!data?.extracted) throw new Error('Extraction server returned no extracted fields');
      // The extraction result (Gemini or parser) is what drives the proposals.
      const extractedProps = proposalsFromExtraction(data.extracted, clauseText);

      const run: ExtractionRun = {
        runId: data.runId || `RUN-LIVE-${Date.now()}`,
        mode: 'live',
        model: data.model || 'unknown',
        clauseId: 'DEMO-CSA-0001',
        clauseText,
        capturedAt: timestamp,
        proposals: extractedProps,
        extension: extensionFromProposals(extractedProps),
        rawResponse: data.rawResponse || JSON.stringify(data.extracted, null, 2),
        spec: buildSpecFromProposals(extractedProps, variantId),
        source: data.source,
        apiError: data.apiError,
      };

      setActiveRun(run);
      setProposals(extractedProps);

      await addAuditEvent('EXTRACTION_RUN_COMPLETED', {
        runId: run.runId,
        mode: 'live',
        model: run.model,
        variantId,
        source: data.source,
        apiError: data.apiError,
        proposalsCount: extractedProps.length,
      }, 0);

      setCurrentStage(2);
    } catch (err: any) {
      console.error('Extraction error:', err);
      setExtractError(err.message || 'Extraction failed');
      // Fallback to local proposals if offline
      const fallbackProps = proposalsFromExtraction(deterministicExtract(clauseText), clauseText);
      const fallbackRun: ExtractionRun = {
        runId: `RUN-LOCAL-FB-${Date.now()}`,
        mode: 'live',
        model: 'deterministic-clause-parser (offline)',
        clauseId: 'DEMO-CSA-0001',
        clauseText,
        capturedAt: timestamp,
        proposals: fallbackProps,
        extension: extensionFromProposals(fallbackProps),
        spec: buildSpecFromProposals(fallbackProps, variantId),
        source: 'local_offline',
        apiError: err.message,
      };
      setActiveRun(fallbackRun);
      setProposals(fallbackProps);
      setCurrentStage(2);
    } finally {
      setIsExtracting(false);
    }
  };

  const saveCurrentRunAsRecorded = () => {
    if (activeRun) {
      setSavedRecordedRun(activeRun);
      addAuditEvent('LIVE_RUN_SAVED_AS_RECORDED', {
        runId: activeRun.runId,
        model: activeRun.model,
        savedAt: getStageTimestamp(currentStage - 1),
      });
    }
  };

  // Whenever proposals or variant changes, run deterministic validator
  useEffect(() => {
    const spec = buildSpecFromProposals(proposals, variantId);
    const issues = runDeterministicValidation(spec, proposals, clauseText, variantId);
    setValidationIssues(issues);
  }, [proposals, clauseText, variantId]);

  // Review field decision
  const reviewDecision = (proposalId: string, action: 'APPROVE' | 'EDIT' | 'REJECT', newValue?: any, reason?: string) => {
    setProposals(prev => {
      return prev.map(p => {
        if (p.id !== proposalId) return p;

        const prevVal = p.currentValue;
        const nextVal = action === 'EDIT' ? (newValue !== undefined ? newValue : p.currentValue) : p.currentValue;
        const newStatus = action === 'APPROVE' ? 'approved' : action === 'EDIT' ? 'edited' : 'rejected';

        // Recalculate valuation % and haircut if numeric valuation field
        let newValPct = p.valuationPercentage;
        let newHaircut = p.cdmHaircut;
        if (p.path.includes('valuationPercentage')) {
          const num = Number(nextVal);
          if (!isNaN(num)) {
            newValPct = num;
            newHaircut = (100 - num) / 100;
          }
        }

        // Remove NOT_STATED flag if resolved
        const nextFlags = p.flags.filter(f => f !== 'NOT_STATED' && f !== 'INSTRUCTION_IN_TEXT');

        const updated: FieldProposal = {
          ...p,
          status: newStatus,
          currentValue: nextVal,
          valuationPercentage: newValPct,
          cdmHaircut: newHaircut,
          flags: action === 'EDIT' || action === 'APPROVE' ? nextFlags : p.flags,
          rejectionReason: reason,
        };

        const decision: ReviewDecision = {
          path: p.path,
          action,
          reviewer: 'Christopher Mensah (Senior Collateral Specialist)',
          previous: prevVal,
          next: nextVal,
          at: getStageTimestamp(2),
          notes: reason,
        };

        addAuditEvent('FIELD_REVIEW_DECISION', decision, 2);
        return updated;
      });
    });
  };

  const approveEntireSchedule = () => {
    const hasBlock = validationIssues.some(i => i.severity === 'BLOCK');
    if (hasBlock) return;

    setProposals(prev => prev.map(p => ({ ...p, status: p.status === 'rejected' ? 'rejected' : 'approved' })));
    setIsScheduleApproved(true);

    addAuditEvent('SCHEDULE_APPROVED_BY_REVIEWER', {
      reviewer: 'Christopher Mensah (Collateral Operations)',
      clauseId: 'DEMO-CSA-0001',
      approvedFieldsCount: proposals.filter(p => p.status !== 'rejected').length,
    }, 2);

    setCurrentStage(4);
  };

  // Re-run test postings whenever proposals change and Stage >= 4
  useEffect(() => {
    if (currentStage >= 4 || isScheduleApproved) {
      const spec = buildSpecFromProposals(proposals, variantId);
      const extension = extensionFromProposals(proposals);
      const indexLinkedExcluded = indexLinkedExcludedFromProposals(proposals);
      const results = TEST_POSTINGS.map(p => runPostingEvaluation(spec, extension, p, { indexLinkedExcluded }));
      setPostingsResults(results);

      addAuditEvent('POSTINGS_EVALUATED_AGAINST_SCHEDULE', {
        postingsCount: results.length,
        totalAcceptedValue: results.reduce((sum, r) => sum + r.basketAcceptedTotal, 0),
      }, 3);
    }
  }, [proposals, variantId, currentStage, isScheduleApproved]);

  // Initial genesis audit event
  useEffect(() => {
    if (auditEvents.length === 0) {
      addAuditEvent('INITIALISE_SYSTEM', {
        application: 'Clause-to-CDM Agent',
        version: '1.0.0',
        environment: 'ISDA Interview Demonstration Simulator',
        simulatedStartTime: '2026-10-09T09:00:00+01:00',
      }, 0);
    }
  }, [auditEvents.length, addAuditEvent]);

  // Reset all
  const resetAll = () => {
    setVariantIdState('clause');
    setClauseText(CLAUSE_TEXT_DEFAULT);
    setCurrentStage(1);
    setActiveRun(null);
    setProposals(buildProposalsForVariant('clause'));
    setIsScheduleApproved(false);
    setHighlightedQuote(null);
    setPostingsResults([]);
    setPresentMode({ active: false, step: 1 });

    const genesisEvent = {
      seq: 0,
      at: '2026-10-09T09:00:00+01:00',
      type: 'SIMULATOR_RESET',
      payload: { message: 'Reset to initial state by user' },
      prevHash: '0000000000000000000000000000000000000000000000000000000000000000',
    };
    sha256Canonical(genesisEvent).then(hash => {
      setAuditEvents([{ ...genesisEvent, hash }]);
    });
  };

  // Present Mode steps
  const startPresentMode = () => {
    setPresentMode({ active: true, step: 1 });
  };

  const stopPresentMode = () => {
    setPresentMode({ active: false, step: 1 });
  };

  const nextPresentStep = () => {
    setPresentMode(prev => {
      const nextStep = Math.min(prev.step + 1, 6);
      if (nextStep === 3 && currentStage < 2) {
        // Automatically trigger Recorded Run
        runExtraction('recorded');
      } else if (nextStep === 4 && currentStage < 3) {
        setCurrentStage(3);
      } else if (nextStep === 5 && currentStage < 4) {
        approveEntireSchedule();
        setCurrentStage(4);
      }
      return { ...prev, step: nextStep };
    });
  };

  const prevPresentStep = () => {
    setPresentMode(prev => ({ ...prev, step: Math.max(prev.step - 1, 1) }));
  };

  return (
    <AgentContext.Provider
      value={{
        theme,
        toggleTheme,
        variantId,
        setVariantId,
        applyEditedClause,
        clauseText,
        currentStage,
        setCurrentStage,
        activeRun,
        savedRecordedRun,
        hasSavedRecordedRun: !!savedRecordedRun,
        isExtracting,
        extractError,
        runExtraction,
        saveCurrentRunAsRecorded,
        validationIssues,
        proposals,
        highlightedQuote,
        setHighlightedQuote,
        reviewDecision,
        approveEntireSchedule,
        isScheduleApproved,
        postingsResults,
        auditEvents,
        addAuditEvent,
        isAuditDrawerOpen,
        setIsAuditDrawerOpen,
        resetAll,
        presentMode,
        startPresentMode,
        stopPresentMode,
        nextPresentStep,
        prevPresentStep,
      }}
    >
      {children}
    </AgentContext.Provider>
  );
};

export function useAgent() {
  const context = useContext(AgentContext);
  if (!context) {
    throw new Error('useAgent must be used within an AgentProvider');
  }
  return context;
}
