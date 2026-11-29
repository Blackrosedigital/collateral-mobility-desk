import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
} from 'react';
import {
  Asset,
  MarginCallStep,
  LedgerEvent,
  SmartContractCheck,
  SettlementAssetType,
  TransferMode,
  AgreementTerms,
  PortfolioPosition,
  ViewAsParty,
  UserRole,
  GuidedDemoStep,
  ScenarioExportData,
  CollateralAllocation,
  HoldingsSource,
} from '../types';
import {
  PARTIES,
  DEFAULT_AGREEMENT,
  DEFAULT_PORTFOLIO,
  INITIAL_ASSETS,
  SETTLEMENT_ASSET_OPTIONS,
} from '../lib/constants';
import { GUIDED_DEMO_STEPS } from '../lib/demoSteps';
import { optimiseCollateral, OptimisationResult, formatGbp } from '../lib/optimiser';
import {
  createLedgerEvent,
  verifyLedgerChain,
  formatEventTime,
  formatEventDateTimeUk,
} from '../lib/ledgerEngine';
import {
  INITIAL_CDM_SCHEDULE,
  CSA_CDM_DATA,
  TOKENISED_EXTENSION,
  cloneCdmSchedule,
  evaluateAssetEligibility,
  buildCdmMarginCallExposure,
  buildCdmMarginCallIssuance,
  buildCdmMarginCallResponse,
  buildCdmMarginCallResponseAction,
  buildCdmCollateralPortfolio,
  buildCdmSubstitutionEvent,
} from '../lib/cdmService';
import { validateSpec } from '../cdm/cdm-eligibility';
import { EligibleCollateralSpecification } from '../cdm/cdm-subset';
import { computeCdmHash } from '../lib/crypto';
import { verifyApprovedSchedule, sha256Hex } from '../cdm/import/verify-approved-schedule';
import { ApprovedSchedulePackage } from '../components/ScheduleReviewModal';
import { mapScheduleCsv, validateEligibleCollateralSpecification } from '../mapper/index';

export type ScheduleProvenanceType = 'builtin' | 'approved' | 'modified';

export interface ExplainContextData {
  title: string;
  category: 'step' | 'asset' | 'check' | 'kpi' | 'concept' | 'general';
  summary?: string;
  details?: Record<string, any>;
}

export interface ToastMessage {
  id: string;
  message: string;
  type: 'info' | 'warning' | 'error' | 'success';
}

export interface SubstitutionDetail {
  outboundAsset: string;
  outboundNominal: number;
  outboundPostHaircut: number;
  inboundAsset: string;
  inboundNominal: number;
  inboundPostHaircut: number;
  beforeBasket: CollateralAllocation[];
  afterBasket: CollateralAllocation[];
  coverageMaintained: boolean;
  totalPostHaircutAfter: number;
}

interface ScenarioContextType {
  // Navigation
  activeTab: 'why' | 'what' | 'how' | 'when';
  setActiveTab: (tab: 'why' | 'what' | 'how' | 'when') => void;

  // Scenario settings
  shockBp: number;
  setShockBp: (bp: number) => void;
  isShockLocked: boolean;
  callAmount: number;
  agreement: AgreementTerms;
  setTransferMode: (mode: TransferMode) => void;
  settlementAsset: SettlementAssetType;
  setSettlementAsset: (type: SettlementAssetType) => void;
  portfolio: PortfolioPosition;

  // Assets
  assets: Asset[];
  updateAsset: (id: string, updates: Partial<Asset>) => void;
  resetAssets: () => void;

  // Optimiser
  optimisationResult: OptimisationResult;

  // State Machine
  currentStepIndex: number;
  currentStep: MarginCallStep;
  isAutoPlaying: boolean;
  toggleAutoPlay: () => void;
  runNextStep: () => Promise<void>;
  goToStep: (index: number) => void;
  resetScenario: () => Promise<void>;

  // Actions
  isDisputed: boolean;
  disputedSharePct: number;
  setDisputedSharePct: (pct: number) => void;
  disputedAmount: number;
  undisputedAmount: number;
  raiseDispute: () => Promise<void>;
  canRaiseDispute: boolean;

  isSubstituted: boolean;
  substitutionDetail: SubstitutionDetail | null;
  executeSubstitution: () => Promise<void>;

  operatorPaused: boolean;
  toggleOperatorPause: () => Promise<void>;

  // Smart Contract Checks
  smartChecks: SmartContractCheck[];

  // Hash-chained Ledger
  ledger: LedgerEvent[];
  isVerifyingLedger: boolean;
  ledgerIntegrity: { isValid: boolean; brokenAtSeq: number | null; totalVerified: number } | null;
  verifyLedger: () => Promise<void>;

  // Dealer / Role View
  viewAs: ViewAsParty;
  setViewAs: (party: ViewAsParty) => void;
  currentRole: UserRole;
  setCurrentRole: (role: UserRole) => void;
  showLandingScreen: boolean;
  setShowLandingScreen: (show: boolean) => void;

  // Guided Demo Mode
  isDemoActive: boolean;
  demoStepIndex: number;
  currentDemoStep: GuidedDemoStep;
  showSpeakerNotes: boolean;
  showExitPrompt: boolean;
  setShowExitPrompt: (show: boolean) => void;
  startDemo: () => void;
  exitDemo: (reset?: boolean) => void;
  nextDemoStep: () => void;
  prevDemoStep: () => void;
  toggleSpeakerNotes: () => void;

  // Export / Import Run
  exportRun: () => void;
  importRun: (file: File) => Promise<boolean>;
  exportCdmBundle: () => void;

  // Weekend Call Time
  callTime: 'friday' | 'saturday';
  setCallTime: (time: 'friday' | 'saturday') => void;

  // CDM Integration & Schedule
  cdmSchedule: EligibleCollateralSpecification;
  updateCdmScheduleHaircut: (criteriaIndex: number, haircutPercent: number) => void;
  updateCdmScheduleMmfInclusion: (isIncluded: boolean) => void;
  updateCdmScheduleMmfCap: (capPercent: number) => void;
  resetCdmSchedule: () => void;
  cdmViolations: string[];
  inspectingAsset: Asset | null;
  setInspectingAsset: (asset: Asset | null) => void;
  currentStepCdmObject: { cdmType: string; value: any; cdmHash?: string } | null;

  // Approved Schedule Import & Provenance
  scheduleProvenance: ScheduleProvenanceType;
  importedPackage: ApprovedSchedulePackage | null;
  appliedTokenExtension: any | null;
  appliedExclusions: { indexLinkedGilts?: boolean } | null;
  scheduleCitations: any[];
  isReviewModalOpen: boolean;
  reviewPackage: ApprovedSchedulePackage | null;
  reviewModalMode: 'pre-apply' | 'view-only';
  verificationErrors: string[] | null;
  dismissVerificationErrors: () => void;
  loadApprovedScheduleFile: (file: File) => Promise<boolean>;
  loadSampleSchedule: () => Promise<boolean>;
  applyApprovedSchedule: (pkg: ApprovedSchedulePackage) => Promise<void>;
  openScheduleReviewModal: () => void;
  closeScheduleReviewModal: () => void;
  loadSpreadsheetScheduleCsv: (csvText: string, fileName?: string) => Promise<boolean>;

  // Holdings Source & Import
  holdingsSource: HoldingsSource;
  applyImportedHoldings: (
    assets: Asset[],
    auditInfo: {
      fileName: string;
      fieldMapName: string;
      totalRecords: number;
      mappedCount: number;
      rejectedCount: number;
      totalValue: number;
    }
  ) => Promise<void>;
  isHoldingsModalOpen: boolean;
  openHoldingsModal: () => void;
  closeHoldingsModal: () => void;

  // Explain Drawer (Gemini)
  explainDrawerOpen: boolean;
  explainContext: ExplainContextData | null;
  explanationText: string;
  isExplaining: boolean;
  panelQuestion: string;
  openExplain: (context: ExplainContextData) => void;
  closeExplain: () => void;
  requestPanelQuestion: () => void;

  // Inline Toast System
  toasts: ToastMessage[];
  showToast: (message: string, type?: 'info' | 'warning' | 'error' | 'success') => void;
  dismissToast: (id: string) => void;
}

// Sequence of state machine steps
const STEPS_SEQUENCE: MarginCallStep[] = [
  'EXPOSURE_CALCULATED',
  'CALL_ISSUED',
  'CALL_AGREED',
  'COLLATERAL_SELECTED',
  'INSTRUCTION_SIGNED',
  'SETTLED_ATOMIC',
  'RECONCILED',
];

// Simulated scenario clock: Fri 2 Oct 2026 vs Sat 3 Oct 2026 Europe/London (BST = UTC+1)
export function getScenarioTimestamps(callTime: 'friday' | 'saturday' = 'friday') {
  if (callTime === 'saturday') {
    return {
      genesis: '2026-10-03T08:58:00.000Z', // Sat 09:58:00 UK
      exposureCalculated: '2026-10-03T09:00:15.000Z', // Sat 10:00:15 UK
      callIssued: '2026-10-03T09:02:00.000Z', // Sat 10:02:00 UK
      disputed: '2026-10-03T09:04:10.000Z', // Sat 10:04:10 UK
      callAgreed: '2026-10-03T09:05:00.000Z', // Sat 10:05:00 UK
      collateralSelected: '2026-10-03T09:06:12.000Z', // Sat 10:06:12 UK
      instructionSigned: '2026-10-03T09:07:45.000Z', // Sat 10:07:45 UK
      settledAtomic: '2026-10-03T09:08:00.000Z', // Sat 10:08:00 UK
      reconciled: '2026-10-03T09:08:15.000Z', // Sat 10:08:15 UK
      substitution: '2026-10-03T09:12:00.000Z', // Sat 10:12:00 UK
      operatorHalt: '2026-10-03T09:15:00.000Z', // Sat 10:15:00 UK
      operatorResume: '2026-10-03T09:18:00.000Z', // Sat 10:18:00 UK
    };
  }
  return {
    genesis: '2026-10-02T16:28:00.000Z', // Fri 17:28:00 UK
    exposureCalculated: '2026-10-02T16:30:15.000Z', // Fri 17:30:15 UK
    callIssued: '2026-10-02T16:32:00.000Z', // Fri 17:32:00 UK
    disputed: '2026-10-02T16:34:10.000Z', // Fri 17:34:10 UK
    callAgreed: '2026-10-02T16:35:00.000Z', // Fri 17:35:00 UK
    collateralSelected: '2026-10-02T16:36:12.000Z', // Fri 17:36:12 UK
    instructionSigned: '2026-10-02T16:37:45.000Z', // Fri 17:37:45 UK
    settledAtomic: '2026-10-02T16:38:00.000Z', // Fri 17:38:00 UK
    reconciled: '2026-10-02T16:38:15.000Z', // Fri 17:38:15 UK
    substitution: '2026-10-02T16:42:00.000Z', // 17:42:00 UK
    operatorHalt: '2026-10-02T16:45:00.000Z', // Fri 17:45:00 UK
    operatorResume: '2026-10-02T16:48:00.000Z', // Fri 17:48:00 UK
  };
}

export const SCENARIO_TIMESTAMPS = getScenarioTimestamps('friday');

const ScenarioContext = createContext<ScenarioContextType | undefined>(undefined);

export const ScenarioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeTab, setActiveTab] = useState<'why' | 'what' | 'how' | 'when'>('how');
  const [shockBp, setShockBpState] = useState<number>(40);
  const [callTime, setCallTimeState] = useState<'friday' | 'saturday'>('friday');
  const [portfolio] = useState<PortfolioPosition>(DEFAULT_PORTFOLIO);
  const [agreement, setAgreement] = useState<AgreementTerms>(DEFAULT_AGREEMENT);
  const [settlementAsset, setSettlementAsset] = useState<SettlementAssetType>('tokenised_deposit');

  // CDM Schedule state: drives eligibility, haircuts, caps
  const [cdmSchedule, setCdmSchedule] = useState<EligibleCollateralSpecification>(() =>
    cloneCdmSchedule(INITIAL_CDM_SCHEDULE)
  );
  const [inspectingAsset, setInspectingAsset] = useState<Asset | null>(null);

  // Approved schedule import & provenance
  const [scheduleProvenance, setScheduleProvenance] = useState<ScheduleProvenanceType>('builtin');
  const [importedPackage, setImportedPackage] = useState<ApprovedSchedulePackage | null>(null);
  const [appliedTokenExtension, setAppliedTokenExtension] = useState<any | null>(null);
  const [appliedExclusions, setAppliedExclusions] = useState<{ indexLinkedGilts?: boolean } | null>(null);
  const [scheduleCitations, setScheduleCitations] = useState<any[]>([]);

  // Review modal state
  const [isReviewModalOpen, setIsReviewModalOpen] = useState<boolean>(false);
  const [reviewPackage, setReviewPackage] = useState<ApprovedSchedulePackage | null>(null);
  const [reviewModalMode, setReviewModalMode] = useState<'pre-apply' | 'view-only'>('pre-apply');

  // Verification errors (red panel in What tab)
  const [verificationErrors, setVerificationErrors] = useState<string[] | null>(null);

  // Holdings state (driven by cdm-collateral-mapper)
  const [holdingsSource, setHoldingsSource] = useState<HoldingsSource>({ type: 'builtin' });
  const [isHoldingsModalOpen, setIsHoldingsModalOpen] = useState<boolean>(false);
  const openHoldingsModal = useCallback(() => setIsHoldingsModalOpen(true), []);
  const closeHoldingsModal = useCallback(() => setIsHoldingsModalOpen(false), []);

  // Saved state ref for Present mode protection (restores both schedule & holdings on demo exit)
  const savedStateForDemoRef = useRef<{
    schedule: EligibleCollateralSpecification;
    importedPackage: ApprovedSchedulePackage | null;
    provenance: ScheduleProvenanceType;
    tokenExtension: any | null;
    exclusions: { indexLinkedGilts?: boolean } | null;
    citations: any[];
    rawAssets: Asset[];
    holdingsSource: HoldingsSource;
  } | null>(null);

  // Validate CDM schedule with validateSpec
  const cdmViolations = useMemo(() => {
    return validateSpec(cdmSchedule);
  }, [cdmSchedule]);

  // Assets dynamically enriched from CDM schedule, tokenExtension, and exclusions
  const [rawAssets, setRawAssets] = useState<Asset[]>(INITIAL_ASSETS);
  const assets: Asset[] = useMemo(() => {
    return rawAssets.map(a =>
      evaluateAssetEligibility(a, cdmSchedule, appliedTokenExtension, appliedExclusions, scheduleCitations)
    );
  }, [rawAssets, cdmSchedule, appliedTokenExtension, appliedExclusions, scheduleCitations]);

  // Computed call amount: shockBp * DV01 (£4.5m)
  const callAmount = useMemo(() => shockBp * portfolio.dv01, [shockBp, portfolio.dv01]);

  // Dispute state
  const [isDisputed, setIsDisputed] = useState<boolean>(false);
  const [disputedSharePct, setDisputedSharePct] = useState<number>(12); // Default 12% disputed

  // Substituted allocations state (Requirement 2)
  const [isSubstituted, setIsSubstituted] = useState<boolean>(false);
  const [substitutedAllocations, setSubstitutedAllocations] = useState<CollateralAllocation[] | null>(
    null
  );
  const [substitutionDetail, setSubstitutionDetail] = useState<SubstitutionDetail | null>(null);

  // If disputed, target calculation is based on undisputed amount
  const targetForOptimisation = useMemo(() => {
    if (!isDisputed) return callAmount;
    const undisputed = Math.round(callAmount * (1 - disputedSharePct / 100));
    return undisputed;
  }, [callAmount, isDisputed, disputedSharePct]);

  const undisputedAmount = useMemo(() => {
    return Math.round(callAmount * (1 - disputedSharePct / 100));
  }, [callAmount, disputedSharePct]);

  const disputedAmount = useMemo(() => {
    return callAmount - undisputedAmount;
  }, [callAmount, undisputedAmount]);

  // Base Collateral optimisation
  const baseOptimisationResult = useMemo(
    () => optimiseCollateral(targetForOptimisation, assets, agreement),
    [targetForOptimisation, assets, agreement]
  );

  // Effective optimisation result: changes basket when substituted (Requirement 2)
  const optimisationResult = useMemo(() => {
    if (isSubstituted && substitutedAllocations) {
      const totalNom = substitutedAllocations.reduce((sum, a) => sum + a.nominalAllocated, 0);
      const totalPost = substitutedAllocations.reduce((sum, a) => sum + a.postHaircutValue, 0);
      const shortfall = Math.max(0, baseOptimisationResult.roundedCallTarget - totalPost);
      return {
        ...baseOptimisationResult,
        allocations: substitutedAllocations,
        totalNominalAllocated: totalNom,
        totalPostHaircutAllocated: totalPost,
        shortfall,
        hasShortfall: shortfall > 100,
        isFullyCovered: shortfall <= 100,
      };
    }
    return baseOptimisationResult;
  }, [isSubstituted, substitutedAllocations, baseOptimisationResult]);

  // State machine
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState<boolean>(false);
  const [operatorPaused, setOperatorPaused] = useState<boolean>(false);

  // Shock slider lock rule: locked at or after CALL_ISSUED (step >= 1)
  const isShockLocked = currentStepIndex >= 1;

  // Dispute button rule: only allowed at CALL_ISSUED (step 1)
  const canRaiseDispute = currentStepIndex === 1 && !isDisputed && !operatorPaused;

  // Ledger state & synchronization ref to avoid stale closure chaining
  const [ledger, setLedger] = useState<LedgerEvent[]>([]);
  const ledgerRef = useRef<LedgerEvent[]>([]);
  ledgerRef.current = ledger;

  // Serialized append queue ref
  const appendQueueRef = useRef<Promise<any>>(Promise.resolve());

  // Integrity verification state
  const [ledgerIntegrity, setLedgerIntegrity] = useState<{
    isValid: boolean;
    brokenAtSeq: number | null;
    totalVerified: number;
  } | null>(null);
  const [isVerifyingLedger, setIsVerifyingLedger] = useState<boolean>(false);

  // Toast System
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const showToast = useCallback(
    (message: string, type: 'info' | 'warning' | 'error' | 'success' = 'info') => {
      const id = `${Date.now()}-${Math.random()}`;
      setToasts(prev => [...prev, { id, message, type }]);
      setTimeout(() => {
        setToasts(prev => prev.filter(t => t.id !== id));
      }, 4500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  // Explain drawer state
  const [explainDrawerOpen, setExplainDrawerOpen] = useState<boolean>(false);
  const [explainContext, setExplainContext] = useState<ExplainContextData | null>(null);
  const [explanationText, setExplanationText] = useState<string>('');
  const [isExplaining, setIsExplaining] = useState<boolean>(false);
  const [panelQuestion, setPanelQuestion] = useState<string>('');

  // Role Views state (Requirement 1 & 2)
  const [currentRole, setCurrentRoleState] = useState<UserRole>('buy_side');
  const [showLandingScreen, setShowLandingScreen] = useState<boolean>(true);
  const tourTimeoutsRef = useRef<NodeJS.Timeout[]>([]);

  const setCurrentRole = useCallback((role: UserRole) => {
    setCurrentRoleState(role);
  }, []);

  const setViewAs = useCallback((party: ViewAsParty) => {
    if (party === 'northbank') {
      setCurrentRoleState('buy_side');
    } else if (party === 'meridian') {
      setCurrentRoleState('dealer');
    } else {
      setCurrentRoleState(party as UserRole);
    }
  }, []);

  const viewAs: ViewAsParty = currentRole;

  // Guided Demo Mode
  const [isDemoActive, setIsDemoActive] = useState<boolean>(false);
  const [demoStepIndex, setDemoStepIndex] = useState<number>(0);
  const [showSpeakerNotes, setShowSpeakerNotes] = useState<boolean>(false);
  const [showExitPrompt, setShowExitPrompt] = useState<boolean>(false);

  const currentDemoStep = GUIDED_DEMO_STEPS[demoStepIndex] || GUIDED_DEMO_STEPS[0];

  /**
   * Queued ledger append function
   * Chains strictly from ledgerRef.current[last] to guarantee unbroken cryptographic hashes
   */
  const queueAppendLedgerEvent = useCallback(
    async (
      createEventFn: (lastEvent: LedgerEvent | null) => Promise<LedgerEvent>
    ): Promise<LedgerEvent> => {
      return new Promise<LedgerEvent>((resolve, reject) => {
        appendQueueRef.current = appendQueueRef.current
          .then(async () => {
            try {
              const currentList = ledgerRef.current;
              const last = currentList.length > 0 ? currentList[currentList.length - 1] : null;
              const newEvent = await createEventFn(last);
              const updated = [...currentList, newEvent];
              ledgerRef.current = updated;
              setLedger(updated);
              resolve(newEvent);
            } catch (err) {
              reject(err);
            }
          })
          .catch(err => {
            console.error('Queue append error:', err);
            reject(err);
          });
      });
    },
    []
  );

  /**
   * Initial seed / reset helper
   * Sets up Genesis + ExposureCalculated with precise scenario shock
   */
  const seedInitialLedger = useCallback(
    async (currentShock: number, timeMode: 'friday' | 'saturday' = callTime) => {
      const timestamps = getScenarioTimestamps(timeMode);
      const calculatedCall = currentShock * portfolio.dv01;
      const exposureCdm = buildCdmMarginCallExposure(calculatedCall, timestamps.exposureCalculated);

      const e1 = await createLedgerEvent(
        null,
        'GenesisLedgerInitialised',
        PARTIES.ledger.name,
        'DLT Consensus Node',
        '0',
        { csa: DEFAULT_AGREEMENT.csaType, network: 'Institutional DLT FMI Sandbox' },
        timestamps.genesis
      );
      const e2 = await createLedgerEvent(
        e1,
        'ExposureCalculated',
        PARTIES.meridian.name,
        'GBP Fixed IRS Portfolio',
        formatGbp(calculatedCall),
        {
          shockBp: currentShock,
          dv01: portfolio.dv01,
          valuationTime: timeMode === 'saturday' ? 'Sat 10:00 UK (BST)' : 'Fri 17:30 UK (BST)',
          curveShock: `+${currentShock}bp Long Gilt Yields`,
        },
        timestamps.exposureCalculated,
        'MarginCallExposure',
        exposureCdm
      );
      ledgerRef.current = [e1, e2];
      setLedger([e1, e2]);
    },
    [portfolio.dv01, callTime]
  );

  // Mount seed
  useEffect(() => {
    seedInitialLedger(40);
  }, [seedInitialLedger]);

  /**
   * Shock slider updater
   * Before CALL_ISSUED: rewrites ExposureCalculated event with updated shock & amount
   * After CALL_ISSUED: locked
   */
  const setShockBp = useCallback(
    async (newBp: number) => {
      if (isShockLocked) {
        showToast('Call issued — reset scenario to change shock parameter.', 'warning');
        return;
      }
      setShockBpState(newBp);

      // Rewrite ExposureCalculated event on chain from genesis
      if (ledgerRef.current.length >= 2) {
        const genesis = ledgerRef.current[0];
        const newCall = newBp * portfolio.dv01;
        const timestamps = getScenarioTimestamps(callTime);
        const exposureCdm = buildCdmMarginCallExposure(newCall, timestamps.exposureCalculated);
        const updatedExposure = await createLedgerEvent(
          genesis,
          'ExposureCalculated',
          PARTIES.meridian.name,
          'GBP Fixed IRS Portfolio',
          formatGbp(newCall),
          {
            shockBp: newBp,
            dv01: portfolio.dv01,
            valuationTime: callTime === 'saturday' ? 'Sat 10:00 UK (BST)' : 'Fri 17:30 UK (BST)',
            curveShock: `+${newBp}bp Long Gilt Yields`,
          },
          timestamps.exposureCalculated,
          'MarginCallExposure',
          exposureCdm
        );
        const updated = [genesis, updatedExposure];
        ledgerRef.current = updated;
        setLedger(updated);
      }
    },
    [isShockLocked, portfolio.dv01, callTime, showToast]
  );

  // Call Time Toggle (Requirement 7)
  const setCallTime = useCallback(
    async (time: 'friday' | 'saturday') => {
      if (isShockLocked) {
        showToast('Call issued — reset scenario to change call time.', 'warning');
        return;
      }
      setCallTimeState(time);
      showToast(
        time === 'saturday'
          ? 'Call time shifted to Saturday 10:00 BST. Traditional rails closed until Monday.'
          : 'Call time set to Friday 17:30 BST (Default scenario).',
        'info'
      );
      await seedInitialLedger(shockBp, time);
    },
    [isShockLocked, shockBp, showToast, seedInitialLedger]
  );

  const setTransferMode = (mode: TransferMode) => {
    setAgreement(prev => ({ ...prev, transferMode: mode }));
  };

  // CDM Schedule mutators (Requirement 3)
  const updateCdmScheduleHaircut = useCallback(
    (criteriaIndex: number, haircutPercent: number) => {
      setCdmSchedule(prev => {
        const next = cloneCdmSchedule(prev);
        if (next.criteria[criteriaIndex]?.treatment?.valuationTreatment) {
          next.criteria[criteriaIndex].treatment.valuationTreatment.haircutPercentage =
            haircutPercent / 100;
        }
        return next;
      });
      setScheduleProvenance(prev => (prev === 'approved' ? 'modified' : prev));
    },
    []
  );

  const updateCdmScheduleMmfInclusion = useCallback((isIncluded: boolean) => {
    setCdmSchedule(prev => {
      const next = cloneCdmSchedule(prev);
      if (next.criteria[5]?.treatment) {
        next.criteria[5].treatment.isIncluded = isIncluded;
      }
      return next;
    });
    setScheduleProvenance(prev => (prev === 'approved' ? 'modified' : prev));
  }, []);

  const updateCdmScheduleMmfCap = useCallback((capPercent: number) => {
    setCdmSchedule(prev => {
      const next = cloneCdmSchedule(prev);
      const cap = next.criteria[5]?.treatment?.concentrationLimit?.[0]?.percentageLimit;
      if (cap?.upperBound) {
        cap.upperBound.number = capPercent / 100;
      }
      return next;
    });
    setScheduleProvenance(prev => (prev === 'approved' ? 'modified' : prev));
  }, []);

  const resetCdmSchedule = useCallback(() => {
    setCdmSchedule(cloneCdmSchedule(INITIAL_CDM_SCHEDULE));
    setAppliedTokenExtension(null);
    setAppliedExclusions(null);
    setScheduleCitations([]);
    setImportedPackage(null);
    setScheduleProvenance('builtin');
    setVerificationErrors(null);
    setRawAssets(INITIAL_ASSETS);
    setHoldingsSource({ type: 'builtin' });
    showToast('Reloaded defaults: built-in schedule & portfolio', 'info');
  }, [showToast]);

  const updateAsset = (id: string, updates: Partial<Asset>) => {
    // Route edits directly to CDM schedule
    if (id === 'asset-mmf-tok' || id === 'asset-mmf-trad') {
      if (updates.eligible !== undefined) updateCdmScheduleMmfInclusion(updates.eligible);
      if (updates.haircut !== undefined) updateCdmScheduleHaircut(5, updates.haircut);
      if (updates.concentrationCap !== undefined) updateCdmScheduleMmfCap(updates.concentrationCap);
    } else if (id.includes('gilt-sub1')) {
      if (updates.haircut !== undefined) updateCdmScheduleHaircut(1, updates.haircut);
    } else if (id.includes('gilt-1to5')) {
      if (updates.haircut !== undefined) updateCdmScheduleHaircut(2, updates.haircut);
    } else if (id.includes('gilt-5to10')) {
      if (updates.haircut !== undefined) updateCdmScheduleHaircut(3, updates.haircut);
    } else if (id.includes('gilt-10plus')) {
      if (updates.haircut !== undefined) updateCdmScheduleHaircut(4, updates.haircut);
    } else if (id.includes('cash')) {
      if (updates.haircut !== undefined) updateCdmScheduleHaircut(0, updates.haircut);
    }

    setScheduleProvenance(prev => (prev === 'approved' ? 'modified' : prev));
    setRawAssets(prev => prev.map(a => (a.id === id ? { ...a, ...updates } : a)));
  };

  const resetAssets = () => {
    resetCdmSchedule();
  };

  const dismissVerificationErrors = useCallback(() => {
    setVerificationErrors(null);
  }, []);

  const applyImportedHoldings = useCallback(
    async (
      importedAssets: Asset[],
      auditInfo: {
        fileName: string;
        fieldMapName: string;
        totalRecords: number;
        mappedCount: number;
        rejectedCount: number;
        totalValue: number;
      }
    ) => {
      setRawAssets(importedAssets);
      setHoldingsSource({
        type: 'imported',
        name: auditInfo.fieldMapName,
        fileName: auditInfo.fileName,
        totalRecords: auditInfo.totalRecords,
        mappedCount: auditInfo.mappedCount,
        rejectedCount: auditInfo.rejectedCount,
        totalValue: auditInfo.totalValue,
      });

      const reviewer =
        currentRole === 'custodian'
          ? 'Harbour Custody'
          : 'Christopher Mensah (Collateral Operations)';

      await queueAppendLedgerEvent(async lastEvent => {
        return createLedgerEvent(
          lastEvent,
          'HOLDINGS_IMPORTED',
          reviewer,
          auditInfo.fileName,
          'SETTLED',
          {
            file: auditInfo.fileName,
            fieldMap: auditInfo.fieldMapName,
            recordsCount: auditInfo.totalRecords,
            mappedCount: auditInfo.mappedCount,
            rejectedCount: auditInfo.rejectedCount,
            totalValue: auditInfo.totalValue,
          },
          new Date().toISOString()
        );
      });

      showToast(
        `Imported ${importedAssets.length} holdings from ${auditInfo.fileName} (${formatGbp(
          auditInfo.totalValue
        )})`,
        'success'
      );
    },
    [currentRole, queueAppendLedgerEvent, showToast]
  );

  const loadSpreadsheetScheduleCsv = useCallback(
    async (csvText: string, fileName: string = 'schedule.csv'): Promise<boolean> => {
      try {
        const res = mapScheduleCsv(csvText, { file: fileName, scheduleId: 'DEMO-CSA-0001' });
        const cdmIssues = validateSpec(res.cdm as any);
        const schemaValidation = validateEligibleCollateralSpecification(res.cdm);

        const errors = [
          ...res.log.issues
            .filter(i => i.severity === 'error')
            .map(i => `${i.path}: ${i.message}`),
          ...schemaValidation.issues
            .filter(i => i.severity === 'error')
            .map(i => `${i.path}: ${i.message}`),
          ...cdmIssues.map(i => `CDM rule: ${i}`),
        ];

        if (errors.length > 0) {
          setVerificationErrors(errors);
          showToast(`Spreadsheet mapping rejected: ${errors.length} issue(s)`, 'error');
          return false;
        }

        const criteriaHash = await sha256Hex(res.cdm.criteria);

        let criteriaMatchesApproved = false;
        let approvedReviewerName = 'Christopher Mensah (Collateral Operations)';
        try {
          const sampleMod = await import('../cdm/scenario/approved-schedule-DEMO-CSA-0001.sample.json');
          const sampleData = sampleMod.default || sampleMod;
          const approvedCritHash = await sha256Hex(sampleData.eligibleCollateralSchedule.criteria);
          criteriaMatchesApproved = criteriaHash === approvedCritHash;
          if (sampleData.approval?.reviewer) approvedReviewerName = sampleData.approval.reviewer;
        } catch {
          // Fallback
        }

        const activeNetwork = appliedTokenExtension?.settlementNetwork || 'DEMO-LEDGER-1';
        const activeCustodian = appliedTokenExtension?.custodian || 'Harbour Custody';
        const activeMode =
          appliedTokenExtension?.custodyModel?.transferMode || 'TITLE_TRANSFER_ON_LEDGER';

        const reviewer =
          currentRole === 'custodian'
            ? 'Harbour Custody'
            : 'Christopher Mensah (Collateral Operations)';

        const pkg: ApprovedSchedulePackage = {
          format: 'cdm-collateral-mapper.schedule-csv',
          formatVersion: 1,
          agreementId: 'DEMO-CSA-0001',
          approval: {
            status: 'PROPOSED',
            reviewer,
            approvedAt: new Date().toISOString(),
          },
          provenance: {
            runId: 'MAPPER-CSV-IMPORT',
            extractionSource: 'spreadsheet via cdm-collateral-mapper',
            model: 'N/A',
          },
          eligibleCollateralSchedule: res.cdm as any,
          tokenisationExtension: appliedTokenExtension || {
            settlementNetwork: activeNetwork,
            custodian: activeCustodian,
            custodyModel: {
              wallet: 'SEGREGATED',
              transferMode: activeMode,
            },
          },
          exclusions: { indexLinkedGilts: Boolean(appliedExclusions?.indexLinkedGilts) },
          integrity: {
            algorithm: 'SHA-256',
            canonicalisation: 'criteria JSON',
            scheduleSha256: criteriaHash,
            packageSha256: criteriaHash,
          },
          isFromSpreadsheet: true,
          criteriaMatchesApproved,
          approvedReviewerName,
          criteriaSha256: criteriaHash,
        };

        setReviewPackage(pkg);
        setReviewModalMode('pre-apply');
        setIsReviewModalOpen(true);
        setVerificationErrors(null);
        return true;
      } catch (err: any) {
        setVerificationErrors([`Spreadsheet mapping error: ${err.message}`]);
        showToast('Error processing schedule spreadsheet', 'error');
        return false;
      }
    },
    [appliedTokenExtension, appliedExclusions, currentRole, showToast]
  );

  const verifyAndStageSchedule = useCallback(
    async (pkg: any): Promise<boolean> => {
      const problems = await verifyApprovedSchedule(pkg);
      if (problems.length > 0) {
        setVerificationErrors(problems);
        showToast(`Verification failed: ${problems.length} problem(s) detected`, 'error');
        return false;
      }
      setVerificationErrors(null);
      setReviewPackage(pkg as ApprovedSchedulePackage);
      setReviewModalMode('pre-apply');
      setIsReviewModalOpen(true);
      return true;
    },
    [showToast]
  );

  const loadApprovedScheduleFile = useCallback(
    async (file: File): Promise<boolean> => {
      try {
        const text = await file.text();
        let json: any;
        try {
          json = JSON.parse(text);
        } catch {
          setVerificationErrors(['File is not valid JSON']);
          return false;
        }
        return await verifyAndStageSchedule(json);
      } catch (err: any) {
        setVerificationErrors([`File read error: ${err.message}`]);
        return false;
      }
    },
    [verifyAndStageSchedule]
  );

  const loadSampleSchedule = useCallback(async (): Promise<boolean> => {
    try {
      const sampleMod = await import('../cdm/scenario/approved-schedule-DEMO-CSA-0001.sample.json');
      const sampleData = sampleMod.default || sampleMod;
      return await verifyAndStageSchedule(sampleData);
    } catch (err: any) {
      setVerificationErrors([`Sample load error: ${err.message}`]);
      return false;
    }
  }, [verifyAndStageSchedule]);

  const applyApprovedSchedule = useCallback(
    async (pkg: ApprovedSchedulePackage) => {
      setCdmSchedule(cloneCdmSchedule(pkg.eligibleCollateralSchedule));
      setAppliedTokenExtension(pkg.tokenisationExtension || null);
      setAppliedExclusions(pkg.exclusions || null);
      setScheduleCitations(pkg.citations || []);

      const reviewer = pkg.isFromSpreadsheet
        ? currentRole === 'custodian'
          ? 'Harbour Custody'
          : 'Christopher Mensah (Collateral Operations)'
        : pkg.approval?.reviewer || 'Christopher Mensah (Collateral Operations)';

      const storedPkg: ApprovedSchedulePackage = {
        ...pkg,
        approval: {
          ...pkg.approval,
          status: 'APPROVED',
          reviewer,
          approvedAt: pkg.isFromSpreadsheet ? new Date().toISOString() : pkg.approval?.approvedAt,
        },
      };

      setImportedPackage(storedPkg);
      setScheduleProvenance('approved');
      setIsReviewModalOpen(false);
      setVerificationErrors(null);

      // Append SCHEDULE_IMPORTED event to ledger
      await queueAppendLedgerEvent(async lastEvent => {
        return createLedgerEvent(
          lastEvent,
          'SCHEDULE_IMPORTED',
          reviewer,
          pkg.agreementId || 'DEMO-CSA-0001',
          'APPROVED',
          {
            agreementId: pkg.agreementId,
            source: pkg.isFromSpreadsheet ? 'spreadsheet' : pkg.provenance?.extractionSource,
            reviewer,
            approvedAt: storedPkg.approval.approvedAt,
            runId: pkg.provenance?.runId,
            extractionSource: pkg.provenance?.extractionSource,
            criteriaSha256: pkg.criteriaSha256,
            scheduleSha256: pkg.integrity?.scheduleSha256,
            packageSha256: pkg.integrity?.packageSha256,
          },
          new Date().toISOString()
        );
      });

      showToast(
        pkg.isFromSpreadsheet
          ? `Spreadsheet schedule ${pkg.agreementId} approved by ${reviewer} and applied.`
          : `Schedule ${pkg.agreementId} approved by ${reviewer} applied.`,
        'success'
      );
    },
    [currentRole, queueAppendLedgerEvent, showToast]
  );

  const openScheduleReviewModal = useCallback(() => {
    if (importedPackage) {
      setReviewPackage(importedPackage);
      setReviewModalMode('view-only');
      setIsReviewModalOpen(true);
    }
  }, [importedPackage]);

  const closeScheduleReviewModal = useCallback(() => {
    setIsReviewModalOpen(false);
  }, []);

  // Smart Contract checks evaluation
  const smartChecks: SmartContractCheck[] = useMemo(() => {
    const allAllocatedEligible = optimisationResult.allocations.every(alloc => {
      const found = assets.find(a => a.id === alloc.assetId);
      return found?.eligible;
    });

    const mtaRoundingPassed =
      optimisationResult.roundedCallTarget >= agreement.minimumTransferAmount &&
      optimisationResult.roundedCallTarget % agreement.rounding === 0;

    const concentrationPassed = optimisationResult.allocations.every(alloc => {
      const asset = assets.find(a => a.id === alloc.assetId);
      if (!asset || asset.concentrationCap >= 100) return true;
      return alloc.shareOfCallPercent <= asset.concentrationCap + 0.1;
    });

    return [
      {
        id: 'check-csa-eligibility',
        label: 'CSA Asset Eligibility',
        description: 'Selected collateral matches eligible categories in Paragraph 11 schedule.',
        status: allAllocatedEligible ? 'pass' : 'fail',
        valueReported: allAllocatedEligible ? '100% Eligible' : 'Ineligible asset in basket',
        thresholdExpected: 'Eligible per schedule',
      },
      {
        id: 'check-haircuts-applied',
        label: 'Haircut Valuation Applied',
        description: 'Standard supervisory and bilateral haircuts deducted from nominal value.',
        status: 'pass',
        valueReported: `£${(
          (optimisationResult.totalNominalAllocated - optimisationResult.totalPostHaircutAllocated) /
          1_000_000
        ).toFixed(2)}m discount applied`,
        thresholdExpected: 'CSA Matrix Schedule',
      },
      {
        id: 'check-concentration-caps',
        label: 'Concentration Limits Respected',
        description: 'Tokenised MMF units restricted to <= 50% of aggregate call requirement.',
        status: concentrationPassed ? 'pass' : 'fail',
        valueReported: concentrationPassed ? 'Cap respected (<=50%)' : 'Exceeds cap',
        thresholdExpected: '<= 50% for MMF units',
      },
      {
        id: 'check-mta-rounding',
        label: 'MTA & Rounding Thresholds',
        description: `Call satisfies Paragraph 2 MTA (${formatGbp(
          agreement.minimumTransferAmount
        )}) and is rounded to ${formatGbp(agreement.rounding)}.`,
        status: mtaRoundingPassed ? 'pass' : 'fail',
        valueReported: formatGbp(optimisationResult.roundedCallTarget),
        thresholdExpected: `>= £500k & rounded £10k`,
      },
      {
        id: 'check-signatures',
        label: 'Bilateral Cryptographic Signatures',
        description: 'Dual ECDSA signatures from Northbank & Meridian verified by smart contract.',
        status: currentStepIndex >= 4 ? 'pass' : 'pending',
        valueReported: currentStepIndex >= 4 ? '2/2 Signatures Valid' : 'Pending Meridian & Northbank',
        thresholdExpected: 'Bilateral sign-off',
      },
      {
        id: 'check-unencumbered',
        label: 'Asset Unencumbered Status',
        description: 'Harbour Custody omnibus registry confirms zero prior pledge or lien.',
        status: currentStepIndex >= 3 ? 'pass' : 'pending',
        valueReported: 'Clear of prior pledge',
        thresholdExpected: 'Free & clear of liens',
      },
      {
        id: 'check-settlement-window',
        label: 'Settlement Window Open',
        description: 'Out-of-hours DLT rails operational; participant settlement nodes online.',
        status: operatorPaused ? 'fail' : 'pass',
        valueReported: operatorPaused ? 'Operator Halt Active' : '24/7 DLT Continuous Window',
        thresholdExpected: 'Active node consensus',
      },
    ];
  }, [currentStepIndex, optimisationResult, assets, agreement, operatorPaused]);

  /**
   * Run next step in the state machine
   * Chains through queued append function with fresh settlementAsset & agreement deps
   */
  const runNextStep = useCallback(async () => {
    if (operatorPaused) {
      showToast('Settlement is currently halted by Ledger Operator Kill Switch.', 'error');
      return;
    }

    if (cdmViolations.length > 0) {
      showToast(
        `Cannot proceed: CDM Schedule has ${cdmViolations.length} validation violation(s). Fix haircut/caps.`,
        'error'
      );
      setIsAutoPlaying(false);
      return;
    }

    if (currentStepIndex >= STEPS_SEQUENCE.length - 1) {
      setIsAutoPlaying(false);
      return;
    }

    const nextIndex = currentStepIndex + 1;
    const nextStep = STEPS_SEQUENCE[nextIndex];
    setCurrentStepIndex(nextIndex);

    const activeSettlementOpt =
      SETTLEMENT_ASSET_OPTIONS.find(o => o.id === settlementAsset) || SETTLEMENT_ASSET_OPTIONS[0];
    const timestamps = getScenarioTimestamps(callTime);

    await queueAppendLedgerEvent(async lastEvent => {
      if (nextStep === 'CALL_ISSUED') {
        const cdmObj = buildCdmMarginCallIssuance(optimisationResult.roundedCallTarget, agreement);
        return createLedgerEvent(
          lastEvent,
          'MarginCallIssued',
          PARTIES.meridian.name,
          '2016 ISDA Credit Support Annex for Variation Margin (VM)',
          formatGbp(optimisationResult.roundedCallTarget),
          {
            payer: PARTIES.northbank.name,
            receiver: PARTIES.meridian.name,
            noticeTime: callTime === 'saturday' ? 'Sat 10:02:00 UK (BST)' : 'Fri 17:32:00 UK (BST)',
            dueTime: callTime === 'saturday' ? 'Sat 10:30:00 UK (BST)' : 'Fri 18:00:00 UK (BST)',
            csaRef: 'Paragraph 2 Credit Support Obligations',
          },
          timestamps.callIssued,
          'MarginCallIssuance',
          cdmObj
        );
      } else if (nextStep === 'CALL_AGREED') {
        const respType = isDisputed ? 'PARTIALLY_AGREE' : 'AGREEIN_FULL';
        const agreedAmt = isDisputed ? undisputedAmount : optimisationResult.roundedCallTarget;
        const cdmObj = buildCdmMarginCallResponse(
          respType,
          agreedAmt,
          optimisationResult.allocations,
          agreement
        );
        return createLedgerEvent(
          lastEvent,
          'MarginCallAgreed',
          PARTIES.northbank.name,
          'MTM Calculation Agreed',
          formatGbp(agreedAmt),
          {
            status: isDisputed ? 'Agreed Undisputed Amount' : 'Undisputed Full Call',
            disputedCarried: isDisputed ? formatGbp(disputedAmount) : '£0',
            validationMethod: 'Internal Dual-Curve Model Match',
          },
          timestamps.callAgreed,
          'MarginCallResponse',
          cdmObj
        );
      } else if (nextStep === 'COLLATERAL_SELECTED') {
        const summaryAllocations = optimisationResult.allocations
          .map(a => `${a.assetName}: ${formatGbp(a.postHaircutValue)}`)
          .join('; ');
        const cdmObj = buildCdmMarginCallResponseAction(
          'DELIVERY',
          optimisationResult.allocations,
          'IN_TRANSIT_AMOUNT'
        );
        return createLedgerEvent(
          lastEvent,
          'CollateralBasketOptimised',
          PARTIES.northbank.name,
          'Cheapest-to-Deliver Selection',
          formatGbp(optimisationResult.totalPostHaircutAllocated),
          {
            allocations: summaryAllocations,
            preservedCashBuffer: formatGbp(50_000_000),
            shortfallCarried: optimisationResult.hasShortfall
              ? formatGbp(optimisationResult.shortfall)
              : '£0',
          },
          timestamps.collateralSelected,
          'MarginCallResponseAction',
          cdmObj
        );
      } else if (nextStep === 'INSTRUCTION_SIGNED') {
        const cdmObj = buildCdmMarginCallResponseAction(
          'DELIVERY',
          optimisationResult.allocations,
          'IN_TRANSIT_AMOUNT'
        );
        return createLedgerEvent(
          lastEvent,
          'CollateralTransferInstructed',
          `${PARTIES.northbank.shortName} & ${PARTIES.meridian.shortName}`,
          'Dual Cryptographic Authorization',
          formatGbp(optimisationResult.totalPostHaircutAllocated),
          {
            northbankSig: '0x8f2d...391a',
            meridianSig: '0x4c1e...b872',
            smartContractRules: 'All 7 Checks Passed',
          },
          timestamps.instructionSigned,
          'MarginCallResponseAction',
          cdmObj
        );
      } else if (nextStep === 'SETTLED_ATOMIC') {
        const isDisputedSettlement = isDisputed;
        const cdmObj = buildCdmCollateralPortfolio(
          optimisationResult.allocations,
          optimisationResult.totalPostHaircutAllocated
        );
        return createLedgerEvent(
          lastEvent,
          isDisputedSettlement ? 'UndisputedMarginSettled' : 'TransferSettled',
          PARTIES.harbour.name,
          `DLT Token Transfer & Custody Lock (${activeSettlementOpt.shortLabel})`,
          formatGbp(optimisationResult.totalPostHaircutAllocated),
          {
            settlementType: 'Atomic Delivery-versus-Pledge/Transfer (DvP)',
            settlementAssetId: settlementAsset,
            settlementAssetName: activeSettlementOpt.name,
            settlementAssetFinality: activeSettlementOpt.finality,
            transferMode: agreement.transferMode,
            durationSeconds: 14,
            finalityStatus: 'Irrevocable Property Transfer under English Law',
            disputedPendingItem: isDisputedSettlement ? formatGbp(disputedAmount) : 'None',
          },
          timestamps.settledAtomic,
          'CollateralPortfolio',
          cdmObj
        );
      } else if (nextStep === 'RECONCILED') {
        const cdmObj = buildCdmCollateralPortfolio(
          optimisationResult.allocations,
          optimisationResult.totalPostHaircutAllocated
        );
        return createLedgerEvent(
          lastEvent,
          'ReconciliationCompleted',
          PARTIES.ledger.name,
          'Three-Way Shared Ledger Consensus',
          '0 Breaks',
          {
            northbankBooks: 'Matched',
            meridianBooks: 'Matched',
            custodianLedger: 'Matched',
            reconciliationBreaks: 0,
            openDisputeTickets: isDisputed ? 1 : 0,
          },
          timestamps.reconciled,
          'CollateralPortfolio',
          cdmObj
        );
      }
      return lastEvent!;
    });
  }, [
    operatorPaused,
    cdmViolations.length,
    currentStepIndex,
    settlementAsset,
    agreement,
    optimisationResult,
    isDisputed,
    disputedAmount,
    undisputedAmount,
    callTime,
    queueAppendLedgerEvent,
    showToast,
  ]);

  // Auto-play timer
  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;
    if (isAutoPlaying && !operatorPaused) {
      if (currentStepIndex < STEPS_SEQUENCE.length - 1) {
        timer = setTimeout(() => {
          runNextStep();
        }, 1500);
      } else {
        setIsAutoPlaying(false);
      }
    }
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [isAutoPlaying, currentStepIndex, operatorPaused, runNextStep]);

  const toggleAutoPlay = () => {
    setIsAutoPlaying(prev => !prev);
  };

  const goToStep = (index: number) => {
    if (index >= 0 && index < STEPS_SEQUENCE.length) {
      setCurrentStepIndex(index);
    }
  };

  /**
   * Dispute flow: only allowed at CALL_ISSUED (step 1)
   * Moves to DISPUTED state and logs MarginCallDisputed under Paragraph 4
   */
  const raiseDispute = useCallback(async () => {
    if (!canRaiseDispute) {
      showToast('Dispute can only be raised at the CALL_ISSUED step.', 'warning');
      return;
    }

    setIsDisputed(true);
    showToast(
      `Dispute raised on ${formatGbp(
        disputedAmount
      )} (${disputedSharePct}%). Undisputed ${formatGbp(
        undisputedAmount
      )} will proceed to settlement per Paragraph 4.`,
      'info'
    );

    await queueAppendLedgerEvent(async lastEvent => {
      return createLedgerEvent(
        lastEvent,
        'MarginCallDisputed',
        PARTIES.northbank.name,
        'Discount Curve Differential (4bp spread)',
        formatGbp(disputedAmount),
        {
          totalCalled: formatGbp(callAmount),
          undisputedAgreed: formatGbp(undisputedAmount),
          disputedAmount: formatGbp(disputedAmount),
          disputedPct: `${disputedSharePct}%`,
          csaProtocol:
            '2016 ISDA English Law VM CSA Paragraph 4 Dispute Resolution: Settle undisputed amount immediately, resolve remainder',
        },
        SCENARIO_TIMESTAMPS.disputed
      );
    });
  }, [
    canRaiseDispute,
    callAmount,
    undisputedAmount,
    disputedAmount,
    disputedSharePct,
    queueAppendLedgerEvent,
    showToast,
  ]);

  /**
   * Collateral Substitution
   * Recalls £50m MMF units for pension benefit payments and substitutes eligible Gilts
   * Uses unencumbered holdings check (holding minus amount already allocated)
   * If Oct 2033 gilt does not have enough free, substitutes what's available and picks next eligible gilt
   */
  const executeSubstitution = useCallback(async () => {
    if (isSubstituted) {
      showToast('Substitution has already been executed for this run.', 'info');
      return;
    }
    if (currentStepIndex < 5) {
      showToast('Substitution is only available after initial settlement (Step 6).', 'warning');
      return;
    }

    const beforeBasket = [...optimisationResult.allocations];
    const mmfAlloc = beforeBasket.find(a => a.assetId === 'asset-mmf-tok');
    if (!mmfAlloc || mmfAlloc.nominalAllocated <= 0) {
      showToast('No allocated tokenised MMF units available to recall.', 'warning');
      return;
    }

    // Outbound: £50m nominal MMF units (haircut 2% -> £49m post-haircut)
    const outboundNominal = Math.min(50_000_000, mmfAlloc.nominalAllocated);
    const outboundHaircut = mmfAlloc.haircutPercent; // 2.0%
    const outboundPostHaircut = outboundNominal * (1 - outboundHaircut / 100); // £49.0m

    // Availability check uses UNENCUMBERED holdings (holding minus amount already allocated in beforeBasket)
    const oct2033Asset = assets.find(a => a.id === 'asset-gilt-5to10-tok');
    const dec2054Asset = assets.find(a => a.id === 'asset-gilt-10plus-tok');

    if (!oct2033Asset || !oct2033Asset.eligible) {
      showToast('Substitute gilt (UK Gilt Oct 2033) is not eligible.', 'error');
      return;
    }

    const oct2033AllocBefore =
      beforeBasket.find(a => a.assetId === oct2033Asset.id)?.nominalAllocated || 0;
    const oct2033Free = Math.max(0, oct2033Asset.value - oct2033AllocBefore); // e.g. £42,210,000 free

    let remainingPostHaircutNeeded = outboundPostHaircut;
    let inbound2033Nominal = 0;
    let inbound2033PostHaircut = 0;
    let inbound2054Nominal = 0;
    let inbound2054PostHaircut = 0;

    // 1. Substitute what's free from Oct 2033 gilt
    if (oct2033Free > 0) {
      const neededNominal =
        Math.ceil(
          remainingPostHaircutNeeded / (1 - oct2033Asset.haircut / 100) / 10_000
        ) * 10_000;
      inbound2033Nominal = Math.min(oct2033Free, neededNominal);
      inbound2033PostHaircut = inbound2033Nominal * (1 - oct2033Asset.haircut / 100);
      remainingPostHaircutNeeded = Math.max(
        0,
        remainingPostHaircutNeeded - inbound2033PostHaircut
      );
    }

    // 2. If Oct 2033 didn't have enough (£42.2m free vs £50m needed), pick next eligible tokenised gilt (Dec 2054)
    if (remainingPostHaircutNeeded > 0 && dec2054Asset && dec2054Asset.eligible) {
      const dec2054AllocBefore =
        beforeBasket.find(a => a.assetId === dec2054Asset.id)?.nominalAllocated || 0;
      const dec2054Free = Math.max(0, dec2054Asset.value - dec2054AllocBefore);
      const neededNominal2054 =
        Math.ceil(
          remainingPostHaircutNeeded / (1 - dec2054Asset.haircut / 100) / 10_000
        ) * 10_000;
      inbound2054Nominal = Math.min(dec2054Free, neededNominal2054);
      inbound2054PostHaircut = inbound2054Nominal * (1 - dec2054Asset.haircut / 100);
      remainingPostHaircutNeeded = Math.max(
        0,
        remainingPostHaircutNeeded - inbound2054PostHaircut
      );
    }

    if (remainingPostHaircutNeeded > 100) {
      showToast('Insufficient unencumbered eligible gilts to maintain full coverage!', 'error');
      return;
    }

    // Build the updated afterBasket with actual modified allocations
    const afterBasket: CollateralAllocation[] = beforeBasket.map(alloc => {
      if (alloc.assetId === 'asset-mmf-tok') {
        const remainingNominal = Math.max(0, alloc.nominalAllocated - outboundNominal);
        const remainingPost = remainingNominal * (1 - alloc.haircutPercent / 100);
        return {
          ...alloc,
          nominalAllocated: remainingNominal,
          postHaircutValue: remainingPost,
          shareOfCallPercent:
            (remainingPost / optimisationResult.roundedCallTarget) * 100,
        };
      }
      if (alloc.assetId === oct2033Asset.id) {
        const newNominal = alloc.nominalAllocated + inbound2033Nominal;
        const newPost = newNominal * (1 - alloc.haircutPercent / 100);
        return {
          ...alloc,
          nominalAllocated: newNominal,
          postHaircutValue: newPost,
          shareOfCallPercent: (newPost / optimisationResult.roundedCallTarget) * 100,
        };
      }
      return alloc;
    });

    // Add or increment Dec 2054 in afterBasket if used
    if (inbound2054Nominal > 0 && dec2054Asset) {
      const existing2054 = afterBasket.find(a => a.assetId === dec2054Asset.id);
      if (existing2054) {
        existing2054.nominalAllocated += inbound2054Nominal;
        existing2054.postHaircutValue += inbound2054PostHaircut;
        existing2054.shareOfCallPercent =
          (existing2054.postHaircutValue / optimisationResult.roundedCallTarget) * 100;
      } else {
        afterBasket.push({
          assetId: dec2054Asset.id,
          assetName: dec2054Asset.name,
          form: dec2054Asset.form,
          nominalAllocated: inbound2054Nominal,
          haircutPercent: dec2054Asset.haircut,
          postHaircutValue: inbound2054PostHaircut,
          shareOfCallPercent:
            (inbound2054PostHaircut / optimisationResult.roundedCallTarget) * 100,
        });
      }
    }

    const totalPostHaircutAfter = afterBasket.reduce(
      (sum, a) => sum + a.postHaircutValue,
      0
    );
    const coverageMaintained =
      totalPostHaircutAfter >= optimisationResult.roundedCallTarget - 100;

    if (!coverageMaintained) {
      showToast('Substitution rejected: Post-haircut cover would drop below required call!', 'error');
      return;
    }

    // Set updated allocations in state so tables and exports immediately reflect the new basket
    setSubstitutedAllocations(afterBasket);
    setIsSubstituted(true);

    const inboundLabel =
      inbound2054Nominal > 0
        ? `UK Gilt 2033 (£${(inbound2033Nominal / 1_000_000).toFixed(
            2
          )}m free) + UK Gilt 2054 (£${(inbound2054Nominal / 1_000_000).toFixed(2)}m)`
        : `UK Gilt 2033 (£${(inbound2033Nominal / 1_000_000).toFixed(2)}m)`;

    setSubstitutionDetail({
      outboundAsset: 'Sterling Liquidity Fund (Tokenised Units)',
      outboundNominal,
      outboundPostHaircut,
      inboundAsset: inboundLabel,
      inboundNominal: inbound2033Nominal + inbound2054Nominal,
      inboundPostHaircut: inbound2033PostHaircut + inbound2054PostHaircut,
      beforeBasket,
      afterBasket,
      coverageMaintained: true,
      totalPostHaircutAfter,
    });

    const returnAllocs: CollateralAllocation[] = [
      {
        assetId: 'asset-mmf-tok',
        assetName: 'Sterling Liquidity Fund (Tokenised Units)',
        form: 'tokenised',
        nominalAllocated: outboundNominal,
        haircutPercent: outboundHaircut,
        postHaircutValue: outboundPostHaircut,
        shareOfCallPercent: (outboundPostHaircut / optimisationResult.roundedCallTarget) * 100,
      },
    ];
    const deliveryAllocs: CollateralAllocation[] = [
      {
        assetId: oct2033Asset.id,
        assetName: oct2033Asset.name,
        form: oct2033Asset.form,
        nominalAllocated: inbound2033Nominal,
        haircutPercent: oct2033Asset.haircut,
        postHaircutValue: inbound2033PostHaircut,
        shareOfCallPercent: (inbound2033PostHaircut / optimisationResult.roundedCallTarget) * 100,
      },
      ...(inbound2054Nominal > 0 && dec2054Asset
        ? [
            {
              assetId: dec2054Asset.id,
              assetName: dec2054Asset.name,
              form: dec2054Asset.form,
              nominalAllocated: inbound2054Nominal,
              haircutPercent: dec2054Asset.haircut,
              postHaircutValue: inbound2054PostHaircut,
              shareOfCallPercent:
                (inbound2054PostHaircut / optimisationResult.roundedCallTarget) * 100,
            },
          ]
        : []),
    ];
    const cdmObj = buildCdmSubstitutionEvent(returnAllocs, deliveryAllocs);
    const timestamps = getScenarioTimestamps(callTime);

    await queueAppendLedgerEvent(async lastEvent => {
      return createLedgerEvent(
        lastEvent,
        'CollateralSubstituted',
        PARTIES.northbank.name,
        'Atomic Asset Substitution (Gilts for MMF Units)',
        formatGbp(inbound2033Nominal + inbound2054Nominal),
        {
          inboundCollateral: inboundLabel,
          inboundPostHaircut: formatGbp(inbound2033PostHaircut + inbound2054PostHaircut),
          outboundCollateral: 'Sterling Liquidity Fund MMF (Tokenised Units)',
          outboundPostHaircut: formatGbp(outboundPostHaircut),
          gapInCoverage: '0 milliseconds (Simultaneous atomic swap in smart contract)',
          coverageBefore: formatGbp(optimisationResult.totalPostHaircutAllocated),
          coverageAfter: formatGbp(totalPostHaircutAfter),
          unencumberedAvailabilityChecked: true,
          commercialRationale:
            'Recall yield-bearing MMF units for pension benefit payments on Monday',
        },
        timestamps.substitution,
        'MarginCallResponseAction[] (atomic RETURN + DELIVERY)',
        cdmObj
      );
    });

    const portfolioCdm = buildCdmCollateralPortfolio(
      afterBasket,
      totalPostHaircutAfter
    );

    await queueAppendLedgerEvent(async lastEvent => {
      return createLedgerEvent(
        lastEvent,
        'CollateralPortfolioUpdated',
        PARTIES.ledger.name,
        'Substituted Collateral Portfolio Re-balanced',
        formatGbp(totalPostHaircutAfter),
        {
          portfolioIdentifier: 'PF-NB-MER-VM-001',
          substitutionApplied: true,
          totalPostHaircut: formatGbp(totalPostHaircutAfter),
          positionCount: afterBasket.length,
          settlementStatus: 'SETTLED_AMOUNT',
        },
        timestamps.substitution,
        'CollateralPortfolio',
        portfolioCdm
      );
    });

    showToast(
      `Substituted £${(inbound2033Nominal / 1_000_000).toFixed(2)}m Gilt 2033 + £${(
        inbound2054Nominal / 1_000_000
      ).toFixed(2)}m Gilt 2054 to recall £${(outboundNominal / 1_000_000).toFixed(
        1
      )}m MMF units. Zero coverage gap.`,
      'success'
    );
  }, [
    isSubstituted,
    currentStepIndex,
    assets,
    optimisationResult,
    queueAppendLedgerEvent,
    showToast,
  ]);

  /**
   * Operator Kill Switch / Supervisory Pause
   */
  const toggleOperatorPause = useCallback(async () => {
    const nextState = !operatorPaused;
    setOperatorPaused(nextState);
    setIsAutoPlaying(false);

    await queueAppendLedgerEvent(async lastEvent => {
      return createLedgerEvent(
        lastEvent,
        nextState ? 'OperatorHaltTriggered' : 'OperatorHaltLifted',
        PARTIES.ledger.name,
        'DLT Consensus Engine',
        nextState ? 'HALTED' : 'ACTIVE',
        {
          reason: nextState
            ? 'Emergency supervisory pause invoked under Sandbox operating rule 14.2'
            : 'Consensus engine resumed after market integrity review',
          operatorId: 'DEMO-SEC-OP-901',
          authority: 'Digital Securities Sandbox (DSS) Supervisor',
        },
        nextState ? SCENARIO_TIMESTAMPS.operatorHalt : SCENARIO_TIMESTAMPS.operatorResume
      );
    });

    showToast(
      nextState
        ? 'Ledger Operator Kill Switch triggered. Settlement halted.'
        : 'Ledger Operator Halt lifted. Settlement window resumed.',
      nextState ? 'error' : 'info'
    );
  }, [operatorPaused, queueAppendLedgerEvent, showToast]);

  /**
   * Reset scenario to clean state
   */
  const resetScenario = useCallback(async () => {
    setIsAutoPlaying(false);
    setShockBpState(40);
    setCurrentStepIndex(0);
    setIsDisputed(false);
    setIsSubstituted(false);
    setSubstitutedAllocations(null);
    setSubstitutionDetail(null);
    setOperatorPaused(false);
    setRawAssets(INITIAL_ASSETS);
    setCdmSchedule(cloneCdmSchedule(INITIAL_CDM_SCHEDULE));
    setAppliedTokenExtension(null);
    setAppliedExclusions(null);
    setScheduleCitations([]);
    setImportedPackage(null);
    setScheduleProvenance('builtin');
    setVerificationErrors(null);
    setAgreement(DEFAULT_AGREEMENT);
    setLedgerIntegrity(null);
    await seedInitialLedger(40);
    showToast('Scenario reset to initial Fri 17:30 state (+40bp shock).', 'info');
  }, [seedInitialLedger, showToast]);

  // Verify ledger integrity
  const verifyLedger = async () => {
    setIsVerifyingLedger(true);
    const result = await verifyLedgerChain(ledgerRef.current);
    setLedgerIntegrity(result);
    setIsVerifyingLedger(false);
  };

  /**
   * Guided Demo: Step Applier
   * Calls the real functions (runNextStep, raiseDispute, toggleOperatorPause)
   * so ledger fills with real hash-chained events during the demo!
   */
  const applyDemoStep = useCallback(
    async (stepIdx: number) => {
      setDemoStepIndex(stepIdx);

      if (stepIdx === 0) {
        // Step 1 (WHY): clean state at 40bp
        setActiveTab('why');
        setShockBpState(40);
        setCurrentStepIndex(0);
        setIsDisputed(false);
        setIsSubstituted(false);
        setSubstitutedAllocations(null);
        setOperatorPaused(false);
        setRawAssets(INITIAL_ASSETS);
        setCdmSchedule(cloneCdmSchedule(INITIAL_CDM_SCHEDULE));
        await seedInitialLedger(40);
      } else if (stepIdx === 1) {
        // Step 2 (WHAT): switch MMF to ineligible to show optimiser reallocation via CDM schedule
        setActiveTab('what');
        updateCdmScheduleMmfInclusion(false);
      } else if (stepIdx === 2) {
        // Step 3 (HOW): clean full-settlement run with strictly increasing timestamps
        setActiveTab('how');
        setRawAssets(INITIAL_ASSETS);
        setCdmSchedule(cloneCdmSchedule(INITIAL_CDM_SCHEDULE));
        setIsDisputed(false);
        setIsSubstituted(false);
        setSubstitutedAllocations(null);
        setOperatorPaused(false);

        // Reset to clean seed first
        await seedInitialLedger(40);

        const callTarget = 40 * DEFAULT_PORTFOLIO.dv01; // £180m
        const opt = optimiseCollateral(callTarget, INITIAL_ASSETS, DEFAULT_AGREEMENT);

        // Step 1: CALL_ISSUED (Fri 17:32:00)
        setCurrentStepIndex(1);
        const issuanceCdm = buildCdmMarginCallIssuance(opt.roundedCallTarget, DEFAULT_AGREEMENT);
        await queueAppendLedgerEvent(async last => {
          return createLedgerEvent(
            last,
            'MarginCallIssued',
            PARTIES.meridian.name,
            '2016 ISDA Credit Support Annex for Variation Margin (VM)',
            formatGbp(opt.roundedCallTarget),
            {
              payer: PARTIES.northbank.name,
              receiver: PARTIES.meridian.name,
              noticeTime: 'Fri 17:32:00 UK (BST)',
              dueTime: 'Fri 18:00:00 UK (BST)',
              csaRef: 'Paragraph 2 Credit Support Obligations',
            },
            '2026-10-02T16:32:00.000Z',
            'MarginCallIssuance',
            issuanceCdm
          );
        });

        // Step 2: CALL_AGREED (Fri 17:35:00)
        setCurrentStepIndex(2);
        const responseCdm = buildCdmMarginCallResponse(
          'AGREEIN_FULL',
          opt.roundedCallTarget,
          opt.allocations,
          DEFAULT_AGREEMENT
        );
        await queueAppendLedgerEvent(async last => {
          return createLedgerEvent(
            last,
            'MarginCallAgreed',
            PARTIES.northbank.name,
            'MTM Calculation Agreed',
            formatGbp(opt.roundedCallTarget),
            {
              status: 'Undisputed Full Call',
              disputedCarried: '£0',
              validationMethod: 'Internal Dual-Curve Model Match',
            },
            '2026-10-02T16:35:00.000Z',
            'MarginCallResponse',
            responseCdm
          );
        });

        // Step 3: COLLATERAL_SELECTED (Fri 17:36:12)
        setCurrentStepIndex(3);
        const summaryAllocations = opt.allocations
          .map(a => `${a.assetName}: ${formatGbp(a.postHaircutValue)}`)
          .join('; ');
        const actionCdm1 = buildCdmMarginCallResponseAction(
          'DELIVERY',
          opt.allocations,
          'IN_TRANSIT_AMOUNT'
        );
        await queueAppendLedgerEvent(async last => {
          return createLedgerEvent(
            last,
            'CollateralBasketOptimised',
            PARTIES.northbank.name,
            'Cheapest-to-Deliver Selection',
            formatGbp(opt.totalPostHaircutAllocated),
            {
              allocations: summaryAllocations,
              preservedCashBuffer: formatGbp(50_000_000),
              shortfallCarried: opt.hasShortfall ? formatGbp(opt.shortfall) : '£0',
            },
            '2026-10-02T16:36:12.000Z',
            'MarginCallResponseAction',
            actionCdm1
          );
        });

        // Step 4: INSTRUCTION_SIGNED (Fri 17:37:45)
        setCurrentStepIndex(4);
        const actionCdm2 = buildCdmMarginCallResponseAction(
          'DELIVERY',
          opt.allocations,
          'IN_TRANSIT_AMOUNT'
        );
        await queueAppendLedgerEvent(async last => {
          return createLedgerEvent(
            last,
            'CollateralTransferInstructed',
            `${PARTIES.northbank.shortName} & ${PARTIES.meridian.shortName}`,
            'Dual Cryptographic Authorization',
            formatGbp(opt.totalPostHaircutAllocated),
            {
              northbankSig: '0x8f2d...391a',
              meridianSig: '0x4c1e...b872',
              smartContractRules: 'All 7 Checks Passed',
            },
            '2026-10-02T16:37:45.000Z',
            'MarginCallResponseAction',
            actionCdm2
          );
        });

        // Step 5: SETTLED_ATOMIC (Fri 17:38:00)
        setCurrentStepIndex(5);
        const portfolioCdm1 = buildCdmCollateralPortfolio(
          opt.allocations,
          opt.totalPostHaircutAllocated
        );
        await queueAppendLedgerEvent(async last => {
          return createLedgerEvent(
            last,
            'TransferSettled',
            PARTIES.harbour.name,
            'DLT Token Transfer & Custody Lock (Tokenised Deposit)',
            formatGbp(opt.totalPostHaircutAllocated),
            {
              settlementType: 'Atomic DvP',
              settlementAssetId: 'tokenised_deposit',
              settlementAssetName: 'Sterling Tokenised Deposit (Harbour Custody / Commercial Bank Money)',
              settlementAssetFinality: 'Immediate (T+0, < 15 seconds)',
              transferMode: DEFAULT_AGREEMENT.transferMode,
              durationSeconds: 14,
              finalityStatus: 'Irrevocable Property Transfer under English Law',
              disputedPendingItem: 'None',
            },
            '2026-10-02T16:38:00.000Z',
            'CollateralPortfolio',
            portfolioCdm1
          );
        });

        // Step 6: RECONCILED (Fri 17:38:15)
        setCurrentStepIndex(6);
        const portfolioCdm2 = buildCdmCollateralPortfolio(
          opt.allocations,
          opt.totalPostHaircutAllocated
        );
        await queueAppendLedgerEvent(async last => {
          return createLedgerEvent(
            last,
            'ReconciliationCompleted',
            PARTIES.ledger.name,
            'Three-Way Shared Ledger Consensus',
            '0 Breaks',
            {
              northbankBooks: 'Matched',
              meridianBooks: 'Matched',
              custodianLedger: 'Matched',
              reconciliationBreaks: 0,
              openDisputeTickets: 0,
            },
            '2026-10-02T16:38:15.000Z',
            'CollateralPortfolio',
            portfolioCdm2
          );
        });
      } else if (stepIdx === 3) {
        // Step 4 (NEW beat): "Same event, five seats" (Requirement 5)
        // After settlement at Step 3, switch through all five roles automatically,
        // about 4-5 seconds each, ending on the Supervisor view, without changing the ledger.
        setActiveTab('how');
        setCurrentRoleState('buy_side');

        // Clear existing tour timers
        tourTimeoutsRef.current.forEach(t => clearTimeout(t));
        tourTimeoutsRef.current = [];

        // Schedule transitions without altering the ledger:
        const t1 = setTimeout(() => setCurrentRoleState('dealer'), 4000);
        const t2 = setTimeout(() => setCurrentRoleState('custodian'), 8000);
        const t3 = setTimeout(() => setCurrentRoleState('ledger_operator'), 12000);
        const t4 = setTimeout(() => setCurrentRoleState('supervisor'), 16000);
        tourTimeoutsRef.current.push(t1, t2, t3, t4);
      } else if (stepIdx === 4) {
        // Step 5 (HOW): dispute and operator pause (Requirement 1 & 5)
        // After the beat, return to the Buy-side view!
        tourTimeoutsRef.current.forEach(t => clearTimeout(t));
        tourTimeoutsRef.current = [];
        setCurrentRoleState('buy_side');

        setActiveTab('how');
        setIsDisputed(true);
        setOperatorPaused(true);
        setCurrentStepIndex(5);
        setIsSubstituted(false);
        setSubstitutedAllocations(null);

        const callTarget = 40 * DEFAULT_PORTFOLIO.dv01; // £180m
        const undispt = Math.round(callTarget * 0.88); // £158.4m
        const dispt = callTarget - undispt; // £21.6m

        const optUndisputed = optimiseCollateral(undispt, INITIAL_ASSETS, DEFAULT_AGREEMENT);

        // Reset to clean seed first
        const exposureCdm = buildCdmMarginCallExposure(callTarget, '2026-10-02T16:30:15.000Z');
        const e1 = await createLedgerEvent(
          null,
          'GenesisLedgerInitialised',
          PARTIES.ledger.name,
          'DLT Consensus Node',
          '0',
          { csa: DEFAULT_AGREEMENT.csaType, network: 'Institutional DLT FMI Sandbox' },
          '2026-10-02T16:28:00.000Z' // 17:28:00 UK
        );
        const e2 = await createLedgerEvent(
          e1,
          'ExposureCalculated',
          PARTIES.meridian.name,
          'GBP Fixed IRS Portfolio',
          formatGbp(callTarget),
          {
            shockBp: 40,
            dv01: DEFAULT_PORTFOLIO.dv01,
            valuationTime: 'Fri 17:30 UK (BST)',
            curveShock: '+40bp Long Gilt Yields',
          },
          '2026-10-02T16:30:15.000Z', // 17:30:15 UK
          'MarginCallExposure',
          exposureCdm
        );

        ledgerRef.current = [e1, e2];
        setLedger([e1, e2]);

        // 1. MarginCallIssued (Fri 17:32:00)
        const issuanceCdm = buildCdmMarginCallIssuance(callTarget, DEFAULT_AGREEMENT);
        await queueAppendLedgerEvent(async last => {
          return createLedgerEvent(
            last,
            'MarginCallIssued',
            PARTIES.meridian.name,
            '2016 ISDA Credit Support Annex for Variation Margin (VM)',
            formatGbp(callTarget),
            {
              payer: PARTIES.northbank.name,
              receiver: PARTIES.meridian.name,
              noticeTime: 'Fri 17:32:00 UK (BST)',
              dueTime: 'Fri 18:00:00 UK (BST)',
              csaRef: 'Paragraph 2 Credit Support Obligations',
            },
            '2026-10-02T16:32:00.000Z',
            'MarginCallIssuance',
            issuanceCdm
          );
        });

        // 2. MarginCallDisputed (Fri 17:34:00 - Disputed £21.6m / 12%)
        await queueAppendLedgerEvent(async last => {
          return createLedgerEvent(
            last,
            'MarginCallDisputed',
            PARTIES.northbank.name,
            'Discount Curve Differential (4bp spread)',
            formatGbp(dispt),
            {
              totalCalled: formatGbp(callTarget),
              undisputedAgreed: formatGbp(undispt),
              disputedAmount: formatGbp(dispt),
              disputedPct: '12%',
              csaProtocol:
                '2016 ISDA English Law VM CSA Paragraph 4 Dispute Resolution: Settle undisputed amount immediately, resolve remainder',
            },
            '2026-10-02T16:34:00.000Z'
          );
        });

        // 3. MarginCallAgreed (Fri 17:35:00 - Undisputed £158.4m)
        const responseCdm = buildCdmMarginCallResponse(
          'PARTIALLY_AGREE',
          undispt,
          optUndisputed.allocations,
          DEFAULT_AGREEMENT
        );
        await queueAppendLedgerEvent(async last => {
          return createLedgerEvent(
            last,
            'MarginCallAgreed',
            PARTIES.northbank.name,
            'MTM Calculation Agreed (Undisputed Portion)',
            formatGbp(undispt),
            {
              status: 'Agreed Undisputed Amount',
              disputedCarried: formatGbp(dispt),
              validationMethod: 'Internal Dual-Curve Model Match',
            },
            '2026-10-02T16:35:00.000Z',
            'MarginCallResponse',
            responseCdm
          );
        });

        // 4. CollateralBasketOptimised (Fri 17:36:12 - Basket for £158.4m)
        const actionCdm1 = buildCdmMarginCallResponseAction(
          'DELIVERY',
          optUndisputed.allocations,
          'IN_TRANSIT_AMOUNT'
        );
        const summaryAllocations = optUndisputed.allocations
          .map(a => `${a.assetName}: ${formatGbp(a.postHaircutValue)}`)
          .join('; ');
        await queueAppendLedgerEvent(async last => {
          return createLedgerEvent(
            last,
            'CollateralBasketOptimised',
            PARTIES.northbank.name,
            'Cheapest-to-Deliver Selection (Undisputed Call)',
            formatGbp(optUndisputed.totalPostHaircutAllocated),
            {
              allocations: summaryAllocations,
              preservedCashBuffer: formatGbp(50_000_000),
              openDisputedRemainder: formatGbp(dispt),
            },
            '2026-10-02T16:36:12.000Z',
            'MarginCallResponseAction',
            actionCdm1
          );
        });

        // 5. CollateralTransferInstructed (Fri 17:37:45)
        const actionCdm2 = buildCdmMarginCallResponseAction(
          'DELIVERY',
          optUndisputed.allocations,
          'IN_TRANSIT_AMOUNT'
        );
        await queueAppendLedgerEvent(async last => {
          return createLedgerEvent(
            last,
            'CollateralTransferInstructed',
            `${PARTIES.northbank.shortName} & ${PARTIES.meridian.shortName}`,
            'Dual Cryptographic Authorization',
            formatGbp(optUndisputed.totalPostHaircutAllocated),
            {
              northbankSig: '0x8f2d...391a',
              meridianSig: '0x4c1e...b872',
              smartContractRules: 'All 7 Checks Passed',
              undisputedInstruction: true,
            },
            '2026-10-02T16:37:45.000Z',
            'MarginCallResponseAction',
            actionCdm2
          );
        });

        // 6. UndisputedMarginSettled (Fri 17:38:00 - The ONLY settlement event!)
        const portfolioCdm1 = buildCdmCollateralPortfolio(
          optUndisputed.allocations,
          optUndisputed.totalPostHaircutAllocated
        );
        await queueAppendLedgerEvent(async last => {
          return createLedgerEvent(
            last,
            'UndisputedMarginSettled',
            PARTIES.harbour.name,
            'DLT Token Transfer & Custody Lock (Tokenised Deposit)',
            formatGbp(optUndisputed.totalPostHaircutAllocated),
            {
              settlementType: 'Atomic DvP',
              finalityStatus: 'Irrevocable Property Transfer under English Law',
              disputedOpenItem: formatGbp(dispt),
              csaRef: 'Paragraph 4 Dispute Resolution Protocol',
            },
            '2026-10-02T16:38:00.000Z',
            'CollateralPortfolio',
            portfolioCdm1
          );
        });

        // 7. ReconciliationCompleted (Fri 17:38:15)
        const portfolioCdm2 = buildCdmCollateralPortfolio(
          optUndisputed.allocations,
          optUndisputed.totalPostHaircutAllocated
        );
        await queueAppendLedgerEvent(async last => {
          return createLedgerEvent(
            last,
            'ReconciliationCompleted',
            PARTIES.ledger.name,
            'Three-Way Shared Ledger Consensus',
            '0 Breaks',
            {
              reconciliationBreaks: 0,
              openDisputeTickets: 1,
              disputedAmountCarried: formatGbp(dispt),
            },
            '2026-10-02T16:38:15.000Z',
            'CollateralPortfolio',
            portfolioCdm2
          );
        });

        // 8. OperatorHaltTriggered (Fri 17:45:00)
        await queueAppendLedgerEvent(async last => {
          return createLedgerEvent(
            last,
            'OperatorHaltTriggered',
            PARTIES.ledger.name,
            'DLT Consensus Engine',
            'HALTED',
            {
              reason: 'Emergency supervisory pause invoked under Sandbox operating rule 14.2',
              operatorId: 'DEMO-SEC-OP-901',
              authority: 'Digital Securities Sandbox (DSS) Supervisor',
            },
            '2026-10-02T16:45:00.000Z'
          );
        });
      } else if (stepIdx === 5) {
        // Step 6 (WHEN): readiness checklist
        tourTimeoutsRef.current.forEach(t => clearTimeout(t));
        tourTimeoutsRef.current = [];
        setActiveTab('when');
        setOperatorPaused(false);
      } else if (stepIdx === 6) {
        // Step 7: closing summary card
        tourTimeoutsRef.current.forEach(t => clearTimeout(t));
        tourTimeoutsRef.current = [];
        setActiveTab('how');
      }
    },
    [seedInitialLedger, queueAppendLedgerEvent]
  );

  const startDemo = useCallback(() => {
    tourTimeoutsRef.current.forEach(t => clearTimeout(t));
    tourTimeoutsRef.current = [];
    setShowLandingScreen(false);
    setIsDemoActive(true);
    setShowExitPrompt(false);

    // Present mode isolation: always starts from built-in schedule & holdings
    if (scheduleProvenance !== 'builtin' || holdingsSource.type !== 'builtin') {
      savedStateForDemoRef.current = {
        schedule: cloneCdmSchedule(cdmSchedule),
        importedPackage,
        provenance: scheduleProvenance,
        tokenExtension: appliedTokenExtension,
        exclusions: appliedExclusions,
        citations: scheduleCitations,
        rawAssets: [...rawAssets],
        holdingsSource: { ...holdingsSource },
      };
      setCdmSchedule(cloneCdmSchedule(INITIAL_CDM_SCHEDULE));
      setAppliedTokenExtension(null);
      setAppliedExclusions(null);
      setScheduleCitations([]);
      setScheduleProvenance('builtin');
      setRawAssets(INITIAL_ASSETS);
      setHoldingsSource({ type: 'builtin' });
      showToast('Present mode uses the built-in schedule & portfolio', 'info');
    }

    applyDemoStep(0);
  }, [
    applyDemoStep,
    scheduleProvenance,
    holdingsSource,
    cdmSchedule,
    importedPackage,
    appliedTokenExtension,
    appliedExclusions,
    scheduleCitations,
    rawAssets,
    showToast,
  ]);

  const exitDemo = useCallback(
    (shouldReset: boolean = false) => {
      tourTimeoutsRef.current.forEach(t => clearTimeout(t));
      tourTimeoutsRef.current = [];
      setCurrentRoleState('buy_side');
      setIsDemoActive(false);
      setShowExitPrompt(false);
      setOperatorPaused(false);

      // Restore imported schedule & holdings if was active before Present mode
      if (savedStateForDemoRef.current) {
        const saved = savedStateForDemoRef.current;
        setCdmSchedule(saved.schedule);
        setImportedPackage(saved.importedPackage);
        setScheduleProvenance(saved.provenance);
        setAppliedTokenExtension(saved.tokenExtension);
        setAppliedExclusions(saved.exclusions);
        setScheduleCitations(saved.citations);
        if (saved.rawAssets) setRawAssets(saved.rawAssets);
        if (saved.holdingsSource) setHoldingsSource(saved.holdingsSource);
        savedStateForDemoRef.current = null;
      }

      if (shouldReset) {
        resetScenario();
      }
    },
    [resetScenario]
  );

  const nextDemoStep = useCallback(() => {
    if (demoStepIndex < GUIDED_DEMO_STEPS.length - 1) {
      applyDemoStep(demoStepIndex + 1);
    } else {
      setShowExitPrompt(true);
    }
  }, [demoStepIndex, applyDemoStep]);

  const prevDemoStep = useCallback(() => {
    if (demoStepIndex > 0) {
      applyDemoStep(demoStepIndex - 1);
    }
  }, [demoStepIndex, applyDemoStep]);

  const toggleSpeakerNotes = useCallback(() => {
    setShowSpeakerNotes(prev => !prev);
  }, []);

  const currentStep = STEPS_SEQUENCE[currentStepIndex] || 'EXPOSURE_CALCULATED';

  // Export Run to JSON file
  const exportRun = useCallback(() => {
    const exportData: ScenarioExportData = {
      exportedAt: new Date().toISOString(),
      appVersion: 'v.01 (Core Engine) / v.02 (Role Views)',
      scenarioSettings: {
        shockBp,
        callAmount,
        settlementAsset,
        transferMode: agreement.transferMode,
        viewAs,
        currentRole,
        isDisputed,
        isSubstituted,
        operatorPaused,
      },
      portfolio,
      assets,
      finalAllocations: optimisationResult.allocations,
      checks: smartChecks,
      ledger: ledgerRef.current,
    };
    const jsonStr = JSON.stringify(exportData, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `collateral-mobility-run-${new Date()
      .toISOString()
      .slice(0, 19)
      .replace(/[:T]/g, '-')}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Scenario run exported successfully as JSON.', 'success');
  }, [
    shockBp,
    callAmount,
    settlementAsset,
    agreement.transferMode,
    viewAs,
    currentRole,
    isDisputed,
    isSubstituted,
    operatorPaused,
    portfolio,
    assets,
    optimisationResult.allocations,
    smartChecks,
    showToast,
  ]);

  // Export CDM Bundle (Requirement 8)
  const exportCdmBundle = useCallback(() => {
    const cdmEvents = ledgerRef.current
      .filter(e => e.cdmObject && e.cdmType)
      .map(e => ({
        seq: e.seq,
        timestamp: e.ts,
        eventType: e.type,
        cdmType: e.cdmType,
        cdmHash: e.cdmHash,
        cdmObject: e.cdmObject,
      }));

    const bundle = {
      csaIdentifier: {
        vintage: '2016',
        publisher: 'ISDA',
        documentIdentifier: 'CSA-2016-VM-ENG-NB-MER-001',
        marginType: 'VARIATION_MARGIN',
        governingLaw: 'GBEN',
        agreementType: 'CREDIT_SUPPORT_AGREEMENT',
      },
      eligibleCollateralSchedule: cdmSchedule,
      cdmObjects: cdmEvents,
      exportedAt: new Date().toISOString(),
      standard: 'FINOS CDM (commit 9e03694, Oct 2026)',
    };

    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cdm-bundle.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Downloaded cdm-bundle.json', 'success');
  }, [cdmSchedule, showToast]);

  // Current Step CDM Object Preview (Requirement 5)
  const currentStepCdmObject = useMemo(() => {
    const timestamps = getScenarioTimestamps(callTime);
    const step = STEPS_SEQUENCE[currentStepIndex];

    const stepEventTypeMap: Record<MarginCallStep, string[]> = {
      EXPOSURE_CALCULATED: ['ExposureCalculated'],
      CALL_ISSUED: ['MarginCallIssued'],
      CALL_AGREED: ['MarginCallAgreed', 'MarginCallDisputed'],
      DISPUTED: ['MarginCallDisputed'],
      COLLATERAL_SELECTED: ['CollateralBasketOptimised'],
      INSTRUCTION_SIGNED: ['CollateralTransferInstructed'],
      SETTLED_ATOMIC: ['TransferSettled', 'UndisputedMarginSettled'],
      RECONCILED: ['ReconciliationCompleted'],
      SUBSTITUTION: ['CollateralSubstituted'],
      OPERATOR_PAUSED: ['CircuitBreakerEngaged', 'CircuitBreakerResumed'],
    };

    const matchingTypes = stepEventTypeMap[step] || [];
    const foundEvent = [...ledger].reverse().find(e => matchingTypes.includes(e.type));
    if (foundEvent && foundEvent.cdmObject) {
      return {
        cdmType: foundEvent.cdmType || 'CDMObject',
        value: foundEvent.cdmObject,
        cdmHash: foundEvent.cdmHash,
      };
    }

    if (step === 'EXPOSURE_CALCULATED') {
      const obj = buildCdmMarginCallExposure(callAmount, timestamps.exposureCalculated);
      return { cdmType: 'MarginCallExposure', value: obj };
    } else if (step === 'CALL_ISSUED') {
      const obj = buildCdmMarginCallIssuance(optimisationResult.roundedCallTarget, agreement);
      return { cdmType: 'MarginCallIssuance', value: obj };
    } else if (step === 'CALL_AGREED') {
      const respType = isDisputed ? 'PARTIALLY_AGREE' : 'AGREEIN_FULL';
      const agreedAmt = isDisputed ? undisputedAmount : optimisationResult.roundedCallTarget;
      const obj = buildCdmMarginCallResponse(respType, agreedAmt, optimisationResult.allocations, agreement);
      return { cdmType: 'MarginCallResponse', value: obj };
    } else if (step === 'COLLATERAL_SELECTED' || step === 'INSTRUCTION_SIGNED') {
      const obj = buildCdmMarginCallResponseAction('DELIVERY', optimisationResult.allocations, 'IN_TRANSIT_AMOUNT');
      return { cdmType: 'MarginCallResponseAction', value: obj };
    } else if (step === 'SETTLED_ATOMIC' || step === 'RECONCILED') {
      const obj = buildCdmCollateralPortfolio(optimisationResult.allocations, optimisationResult.totalPostHaircutAllocated);
      return { cdmType: 'CollateralPortfolio', value: obj };
    }

    return null;
  }, [currentStepIndex, ledger, callTime, callAmount, optimisationResult, agreement, isDisputed, undisputedAmount]);

  // Import Run from JSON file
  const importRun = useCallback(
    async (file: File): Promise<boolean> => {
      try {
        const text = await file.text();
        const data: ScenarioExportData = JSON.parse(text);
        if (!data.scenarioSettings || !Array.isArray(data.ledger)) {
          showToast('Invalid run file format: missing scenarioSettings or ledger.', 'error');
          return false;
        }
        setShockBpState(data.scenarioSettings.shockBp);
        if (data.scenarioSettings.settlementAsset) {
          setSettlementAsset(data.scenarioSettings.settlementAsset);
        }
        if (data.scenarioSettings.transferMode) {
          setTransferMode(data.scenarioSettings.transferMode);
        }
        if (data.scenarioSettings.currentRole) {
          setCurrentRole(data.scenarioSettings.currentRole);
        } else if (data.scenarioSettings.viewAs) {
          setViewAs(data.scenarioSettings.viewAs);
        }
        setIsDisputed(!!data.scenarioSettings.isDisputed);
        setIsSubstituted(!!data.scenarioSettings.isSubstituted);
        setOperatorPaused(!!data.scenarioSettings.operatorPaused);
        if (data.assets && Array.isArray(data.assets)) {
          setRawAssets(data.assets);
        }
        ledgerRef.current = data.ledger;
        setLedger(data.ledger);
        setCurrentStepIndex(5);
        showToast('Scenario run imported successfully.', 'success');
        return true;
      } catch (err: any) {
        showToast(`Import failed: ${err.message}`, 'error');
        return false;
      }
    },
    [setCurrentRole, setViewAs, showToast]
  );

  // Explain drawer handlers
  const openExplain = useCallback((context: ExplainContextData) => {
    setExplainContext(context);
    setExplanationText('');
    setPanelQuestion('');
    setExplainDrawerOpen(true);
    setIsExplaining(true);

    fetch('/api/explain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context, type: 'summary' }),
    })
      .then(res => res.json())
      .then(data => {
        setExplanationText(
          data.text ||
            'Explanation unavailable. Verify counterparty bilateral legal opinion on digital asset custody.'
        );
      })
      .catch(err => {
        console.error('Failed to get explanation:', err);
        setExplanationText(
          'Detailed explanation could not be retrieved from the server. Please check your network connection.'
        );
      })
      .finally(() => {
        setIsExplaining(false);
      });
  }, []);

  const closeExplain = useCallback(() => {
    setExplainDrawerOpen(false);
  }, []);

  const requestPanelQuestion = useCallback(() => {
    if (!explainContext) return;
    setIsExplaining(true);

    fetch('/api/explain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context: explainContext, type: 'panel_question' }),
    })
      .then(res => res.json())
      .then(data => {
        setPanelQuestion(data.text || '');
      })
      .catch(err => {
        console.error('Failed to get panel question:', err);
      })
      .finally(() => {
        setIsExplaining(false);
      });
  }, [explainContext]);

  return (
    <ScenarioContext.Provider
      value={{
        activeTab,
        setActiveTab,
        shockBp,
        setShockBp,
        isShockLocked,
        callAmount,
        agreement,
        setTransferMode,
        settlementAsset,
        setSettlementAsset,
        portfolio,
        assets,
        updateAsset,
        resetAssets,
        optimisationResult,
        currentStepIndex,
        currentStep,
        isAutoPlaying,
        toggleAutoPlay,
        runNextStep,
        goToStep,
        resetScenario,
        isDisputed,
        disputedSharePct,
        setDisputedSharePct,
        disputedAmount,
        undisputedAmount,
        raiseDispute,
        canRaiseDispute,
        isSubstituted,
        substitutionDetail,
        executeSubstitution,
        operatorPaused,
        toggleOperatorPause,
        smartChecks,
        ledger,
        isVerifyingLedger,
        ledgerIntegrity,
        verifyLedger,
        viewAs,
        setViewAs,
        currentRole,
        setCurrentRole,
        showLandingScreen,
        setShowLandingScreen,
        isDemoActive,
        demoStepIndex,
        currentDemoStep,
        showSpeakerNotes,
        showExitPrompt,
        setShowExitPrompt,
        startDemo,
        exitDemo,
        nextDemoStep,
        prevDemoStep,
        toggleSpeakerNotes,
        exportRun,
        importRun,
        exportCdmBundle,
        callTime,
        setCallTime,
        cdmSchedule,
        updateCdmScheduleHaircut,
        updateCdmScheduleMmfInclusion,
        updateCdmScheduleMmfCap,
        resetCdmSchedule,
        cdmViolations,
        inspectingAsset,
        setInspectingAsset,
        currentStepCdmObject,
        scheduleProvenance,
        importedPackage,
        appliedTokenExtension,
        appliedExclusions,
        scheduleCitations,
        isReviewModalOpen,
        reviewPackage,
        reviewModalMode,
        verificationErrors,
        dismissVerificationErrors,
        loadApprovedScheduleFile,
        loadSampleSchedule,
        applyApprovedSchedule,
        openScheduleReviewModal,
        closeScheduleReviewModal,
        loadSpreadsheetScheduleCsv,
        holdingsSource,
        applyImportedHoldings,
        isHoldingsModalOpen,
        openHoldingsModal,
        closeHoldingsModal,
        explainDrawerOpen,
        explainContext,
        explanationText,
        isExplaining,
        panelQuestion,
        openExplain,
        closeExplain,
        requestPanelQuestion,
        toasts,
        showToast,
        dismissToast,
      }}
    >
      {children}
    </ScenarioContext.Provider>
  );
};

export const useScenario = (): ScenarioContextType => {
  const context = useContext(ScenarioContext);
  if (!context) {
    throw new Error('useScenario must be used within a ScenarioProvider');
  }
  return context;
};
