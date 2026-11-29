import { GuidedDemoStep } from '../types';

export const GUIDED_DEMO_STEPS: GuidedDemoStep[] = [
  {
    stepNumber: 1,
    title: 'The Out-of-Hours Problem (WHY)',
    tab: 'why',
    caption:
      "Same call, same assets. The difference is whether collateral can move when it's needed.",
    speakerNotes:
      "Notice the 64.5-hour delay in the traditional path. It is not caused by asset quality—gilts and MMF units are pristine sovereign/near-cash instruments. It is caused by operational plumbing: missed dealing cut-offs, closed CHAPS cash rails, and illiquid weekend repo desks. Tokenisation settles the same call on Friday at 17:48 UK time.",
    actionSummary: 'Race executed at +40bp shock (£180m call).',
  },
  {
    stepNumber: 2,
    title: 'Asset Prioritisation & Optimisation (WHAT)',
    tab: 'what',
    caption:
      'We start with tokenised MMF units and sovereign gilts because they already have credit quality and legal certainty. Watch the optimiser reallocate when MMFs are removed.',
    speakerNotes:
      'Institutional adoption does not require crypto-native tokens or volatile equities. Tokenising MMF units removes the redeem-to-cash delay while allowing the pension fund to preserve yield until recalled. Notice how toggling MMF units to ineligible automatically shifts 100% of delivery into tokenised gilts.',
    actionSummary: 'MMF units toggled to demonstrate dynamic re-allocation.',
  },
  {
    stepNumber: 3,
    title: 'State Machine & Atomic DvP Settlement (HOW)',
    tab: 'how',
    caption:
      'Deterministic smart contracts enforce eligibility, concentration caps, and dual signatures before atomic DvP settlement on the shared ledger.',
    speakerNotes:
      'Every state transition produces an append-only, SHA-256 hash-chained event. All seven pre-flight and settlement checks turn green. Both parties and the custodian share a synchronized state, removing the 3-way reconciliation breaks that plague bilateral operations.',
    actionSummary: 'State machine stepped through to SETTLED_ATOMIC and RECONCILED.',
  },
  {
    stepNumber: 4,
    title: 'Same event, five seats',
    tab: 'how',
    caption:
      'One record, five perspectives. Nobody reconciles against anybody else.',
    speakerNotes:
      'The supervisor sees the same event the same moment it settles — the reporting data is a by-product of the operation, not a separate process.',
    actionSummary:
      'Automated tour switching through all 5 seats (Buy-side, Dealer, Custodian, Operator, Supervisor) on identical ledger state.',
  },
  {
    stepNumber: 5,
    title: 'Dispute Handling & Operator Override (HOW)',
    tab: 'how',
    caption:
      'Disputes settle the undisputed portion per ISDA terms; the disputed £21.6m remains an open item. The operator kill switch provides emergency supervisory pause and rollback control.',
    speakerNotes:
      'When Northbank disputes a 4bp curve differential, the scenario resets and demonstrates the Paragraph 4 protocol on its own clean run: £158.4m undisputed settles immediately, preventing a technical default, while the disputed £21.6m remains an open item for Monday morning valuation reconciliation. The Operator pause button demonstrates regulatory supervision and circuit-breaker control in the FMI Sandbox.',
    actionSummary: 'Clean dispute run executed: £158.4m settled, £21.6m carried as open item, Operator halt triggered.',
  },
  {
    stepNumber: 6,
    title: 'Readiness Gates & Legal Enforceability (WHEN)',
    tab: 'when',
    caption:
      'The critical gating condition is legal enforceability under English law and Settlement Finality Directive protection. Without them, technology cannot deploy.',
    speakerNotes:
      'If bilateral legal opinions or CSA schedule amendments are missing, the system immediately displays "Not ready: legal or finality gap" in red. Regulatory and capital treatment must be confirmed before production go-live.',
    actionSummary: 'Core legal gate failure and recovery demonstrated.',
  },
  {
    stepNumber: 7,
    title: 'Closing Executive Summary',
    tab: 'how',
    caption:
      "Tokenisation doesn't change valuation. It changes selection, settlement and reconciliation — where the time and the liquidity cost sit.",
    speakerNotes:
      'To recap: Out-of-hours tokenised collateral transforms a systemic liquidity trap into a 20-minute deterministic procedure, protecting pension schemes from fire-sales during rates shocks while giving dealers immediate irrevocable collateral coverage.',
    actionSummary: 'Final synthesis and return to full interactive desk.',
  },
];
