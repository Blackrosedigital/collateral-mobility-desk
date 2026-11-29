# Collateral Mobility Desk

> **Topics:** `tokenization` `collateral-management` `variation-margin` `otc-derivatives` `isda-cdm` `finos` `dlt` `fintech` `react` `typescript` `prototype`

A 24/7 tokenised variation margin (VM) settlement simulator for bilateral OTC derivatives, executed under the **ISDA Master Agreement** and **English-law VM Credit Support Annex (Title Transfer)**.

The simulator demonstrates how distributed ledger technology (DLT), tokenised sovereign debt (UK Gilts), tokenised money market funds (MMFs), and the **FINOS / ISDA Common Domain Model (CDM)** solve the multi-billion-pound liquidity gap caused by out-of-hours margin calls.

---

## Important Notices

- **Model Classification:** This application is **CDM-aligned**, not "CDM-compliant". It implements CDM data representations and domain structures for derivatives and collateral workflows.
- **Affiliation Disclaimer:** This project is an independent reference architecture and prototype. It is **not affiliated with, endorsed by, sponsored by, or certified by** the International Swaps and Derivatives Association, Inc. (ISDA®) or the Fintech Open Source Foundation (FINOS).
- **Trademarks:** ISDA® is a registered trademark of the International Swaps and Derivatives Association, Inc. FINOS is a trademark of Fintech Open Source Foundation.
- **Simulation Disclaimer:** All market rates, bond coupons, portfolios, and legal entities depicted are illustrative simulations designed for workflow validation and educational stress-testing.

---

## 1. The Problem: The Out-of-Hours Liquidity Cliff

In the bilateral OTC derivatives market, interest rate shocks frequently occur late in the trading day or on Friday afternoons. Under standard English-law Title Transfer Variation Margin CSAs, when mark-to-market exposure swings significantly, the receiving counterparty (the Dealer) issues a formal Variation Margin call.

### The Today Reality
When a £180M margin call arrives at **16:30 on a Friday**:
1. **RTGS & Clearing Rails Closed:** Traditional sterling clearing (CHAPS) closes at 18:00; international payment systems face cut-offs.
2. **Securities Settlement Suspended:** CREST and traditional central securities depositories (CSDs) do not settle bilateral OTC deliveries over weekends.
3. **MMF Redemption Lag:** Traditional Money Market Funds (MMFs) enforce daily dealing cut-offs (typically 13:00 GMT) with T+1 cash redemption, making same-day cash generation impossible.
4. **Liquidity Friction & Forced Selling:** The pension scheme (Buy-Side) must either hoard excessive buffer cash (creating a severe yield drag of 50–100bps annually) or face emergency repo fails and technical default by 09:00 Monday morning.
5. **Dealer Counterparty Risk:** The Dealer remains uncollateralised across the entire weekend, absorbing multi-billion pound gap risk against volatile macro markets.

### Today vs. Tokenised Comparison

| Dimension | Today (Legacy Market Rails) | Tokenised (Collateral Mobility Desk) |
| :--- | :--- | :--- |
| **Operating Hours** | Banking hours only (Mon–Fri 08:00–18:00 GMT). Closed weekends. | **24/7/365 continuous operation** on authorised DLT market rails. |
| **Settlement Latency** | T+1 to T+2 for securities; end-of-day for RTGS cash. | **Sub-minute atomic Delivery-versus-Payment (DvP) / Delivery-versus-Pledge (DvP)**. |
| **Eligible Out-of-Hours Assets** | Pre-funded unencumbered cash only (costly liquidity drag). | **Tokenised UK Gilts and Tokenised MMF Units** eligible on approved ledgers. |
| **Cash Conversion** | T+1 fund redemption cut-off; weekend repo unavailable. | **Direct transfer of tokenised MMF units** as eligible margin without redemption. |
| **Dispute Handling** | Bilateral phone/email disputes stall settlement of the entire basket. | **Bilateral CDM agreement on undisputed sum** (£158.4M settled; £21.6M logged for Monday). |
| **Reconciliation & Auditing** | Disconnected internal ledgers; manual Monday morning reconciliations. | **Shared cryptographic state**, real-time hash consensus (`SHA-256`), zero variance. |
| **Collateral Substitution** | Multi-day operational cycle to return Gilts and deposit cash. | **Instantaneous atomic swap** on-ledger maintaining exact post-haircut value. |

---

## 2. Scenario & Contractual Terms

The simulator models a systemic macro event based on the following structural parameters:

### Counterparties & Infrastructure Roles
- **Buy-Side (`Northbank Pension Scheme`):** UK Defined Benefit pension scheme (£18bn AUM) running a Liability-Driven Investment (LDI) hedging programme. Holds tokenised UK Gilts and tokenised MMF units at Harbour Custody.
- **Dealer (`Meridian Bank Plc`):** Tier-1 G-SIB investment bank, fixed income swap dealer, and Valuation Agent under the ISDA Master Agreement.
- **Custodian (`Harbour Custody & Trust`):** Regulated tri-party custodian managing segregated omnibus wallets, token minting/burning agents, and atomic DvP smart contracts.
- **Ledger Operator (`Ledger Operator Systems Ltd`):** Authorised DLT market operator running under the UK Digital Securities Sandbox (DSS), providing node consensus and auditability.
- **Settlement Provider (`Sterling Digital Settlement Corp`):** Provider of regulated commercial bank deposit tokens for DvP cash legs.
- **Supervisor (`Observer Node`):** Read-only supervisory portal viewing real-time systemic exposure, collateral flows, and dispute telemetry.

### Portfolio & Margin Agreement Terms
- **Derivative Contract:** Bilateral GBP Fixed-for-Floating Interest Rate Swaps (Receive Fixed / Pay Floating SONIA).
- **Notional:** £3,000,000,000 (£3.0bn).
- **Curve Sensitivity (DV01):** £4,500,000 per 1 basis point shift along the 15Y–30Y gilt curve.
- **Market Shock:** 40bp sudden upward shift in gilt yields late Friday afternoon.
- **Gross Margin Call:** **£180,000,000** (£180m).
- **Agreement Framework:** 2002 ISDA Master Agreement with 2016 English-law VM CSA (Title Transfer).
- **Threshold:** £0 (Zero threshold for bilateral uncleared derivatives under UK EMIR).
- **Minimum Transfer Amount (MTA):** £500,000.
- **Rounding Increment:** £10,000.
- **Valuation Dispute:** Buy-side model yields 12% discrepancy (£21.6m disputed, £158.4m undisputed). Under Paragraph 5 of the VM CSA, the **undisputed amount of £158.4m must be delivered immediately**, while the remaining £21.6m is logged to the dispute resolution workflow.

### Eligible Collateral Schedule & Haircuts

| Asset Description | Identifier (ISIN) | Form | Haircut | Concentration Cap | Settlement Mechanism |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **UK Gilt 1.25% Jul 2027** | `DEMO-GILT-2027-TOK` | Tokenised | 0.5% | 100% | 24/7 DLT Atomic Ledger (T+0) |
| **UK Gilt 1.50% Jul 2029** | `DEMO-GILT-2029-TOK` | Tokenised | 1.0% | 100% | 24/7 DLT Atomic Ledger (T+0) |
| **UK Gilt 3.75% Oct 2033** | `DEMO-GILT-2033-TOK` | Tokenised | 2.0% | 100% | 24/7 DLT Atomic Ledger (T+0) |
| **UK Gilt 3.75% Jul 2054** | `DEMO-GILT-2054-TOK` | Tokenised | 3.5% | 100% | 24/7 DLT Atomic Ledger (T+0) |
| **Sterling Liquidity Fund (MMF)** | `DEMO-MMF-SLF-TOK` | Tokenised | 2.0% | 50% | 24/7 DLT Atomic Ledger (T+0) |
| *Traditional Gilts & Cash* | *Various* | Traditional | 0.5%–2% | — | *Ineligible out-of-hours (Rails closed)* |

---

## 3. Features & ISDA CDM Architecture

### CDM Alignment
The simulator models end-to-end margin operations using domain schemas aligned with the **FINOS / ISDA Common Domain Model (CDM)**:
- **`MarginCallExposure`:** Encapsulates the mark-to-market valuation, DV01 risk factor, aggregate exposure calculation, and contractual metadata (`instructionType`, `callAgreementType`, `regMarginType`). The trade portfolio is summarised with lineage and individual positions appropriately omitted.
- **`MarginCallIssuance`:** Emits the formal collateral demand specifying call amounts, currency, and settlement cut-off deadlines.
- **`MarginCallResponse`:** Models both full agreement (`AGREE_IN_FULL`) and partial agreement with dispute (`PARTIALLY_AGREE`), establishing legal consensus on the undisputed transfer amount.
- **`MarginCallResponseAction`:** Formulates specific asset-level allocations (`assetIdentifier`, nominal amount, haircut percentage, collateral value).
- **`CollateralPosition`:** Real-time state machine tracking positions transitioning from `IN_TRANSIT_AMOUNT` to `SETTLED_AMOUNT`, using asset DEMO ISIN identifiers linked to tokenisation profiles.
- **`CollateralPortfolio`:** Represents the post-settlement and post-substitution holistic collateral holdings with status `SETTLED_AMOUNT`.

### The Tokenised Collateral Extension
While the ISDA CDM models **what an asset is** (security taxonomy, issuer, currency, maturity), it does not natively describe **how an asset is tokenised, custody-segregated, or settled on a distributed ledger**.

To address this, this repository implements a dedicated, non-intrusive extension schema located at:
`src/cdm/extension/tokenised-collateral-extension.json`

The extension introduces six critical attributes linked via asset identifiers without altering canonical CDM definitions:
1. **`settlementNetwork`:** Identifies the approved DLT infrastructure (e.g., `DEMO-DLT-FMI-SANDBOX`).
2. **`tokenStandard` & `tokenIssuer`:** Differentiates the token wrapper from the underlying sovereign issuer (HM Treasury).
3. **`custodyModel`:** Verifies legal segregation (`SEGREGATED` omnibus/individual wallet) and transfer mode (`TITLE_TRANSFER_ON_LEDGER`).
4. **`settlementFinalityPoint`:** Establishes statutory finality (`LEDGER_CONFIRMATION_PLUS_SFR_DESIGNATION` under the UK Settlement Finality Regulations).
5. **`cashLegType`:** Specifies the tokenised commercial bank deposit or central bank digital currency (CBDC) leg.
6. **`operatingHours`:** Attests 24/7 real-time operational readiness for out-of-hours eligibility.

---

## 4. End-to-End Data Flow

The following Mermaid diagram outlines the automated end-to-end workflow executed by the simulator:

```mermaid
sequenceDiagram
    autonumber
    actor Dealer as Meridian Bank (Dealer)
    actor BuySide as Northbank Pension (Buy-Side)
    actor Custodian as Harbour Custody (Tri-party)
    actor DLT as DLT Ledger Operator
    actor Supervisor as Supervisor (Observer Node)

    Note over Dealer, BuySide: 16:30 Friday — 40bp Gilt Market Shock
    Dealer->>DLT: 1. Post MTM Valuation & Exposure (MarginCallExposure CDM)
    Dealer->>BuySide: 2. Issue £180M Margin Call (MarginCallIssuance CDM)
    
    alt Valuation Agreement or Partial Dispute
        BuySide->>Dealer: 3. Partial Dispute: Agree £158.4M, Dispute £21.6M (MarginCallResponse CDM)
        Dealer-->>BuySide: 4. Acknowledge Partial Dispute under Paragraph 5 VM CSA
    end

    Note over BuySide: Optimisation Engine computes Cheapest-to-Deliver (Gilts vs MMF)
    BuySide->>Custodian: 5. Submit Collateral Allocation (MarginCallResponseAction CDM)
    
    Note over Custodian, DLT: Atomic Settlement Preparation
    Custodian->>DLT: 6. Verify Asset Eligibility & Tokenization Profile
    Custodian->>DLT: 7. Execute Atomic DvP Title Transfer (IN_TRANSIT -> SETTLED)
    
    DLT-->>Dealer: 8. Credit Perfected Collateral to Dealer Custody Wallet
    DLT-->>BuySide: 9. Emit Cryptographic Transfer Event & SHA-256 Hash
    DLT-->>Supervisor: 10. Real-time Telemetry (CollateralPortfolio CDM)

    Note over Dealer, BuySide: Consensus Verified — Records Match £158.4M exactly

    opt Dynamic Collateral Substitution
        BuySide->>Custodian: 11. Request Substitution: Return Gilt 2029, Deliver Tokenised MMF
        Custodian->>DLT: 12. Execute Atomic Substitution Swap (£158.4M Value Preserved)
        DLT-->>Supervisor: 13. Rebalanced CollateralPortfolio Emitted
    end
```

---

## 5. Project Structure

```
├── package.json              # Package manifest (collateral-mobility-desk)
├── vite.config.ts            # Vite 6 / React build configuration
├── tsconfig.json             # TypeScript project compiler options
├── server.ts                 # Full-stack Node/Express dev & production server
├── metadata.json             # Applet metadata & AI Studio server-side permissions
├── .gitignore                # Git exclusion rules (strictly ignores .env)
├── .env.example              # Environment variables template
├── index.html                # HTML entry point with typography & meta tags
├── src/
│   ├── main.tsx              # React application bootstrapping
│   ├── index.css             # Tailwind CSS global styles
│   ├── App.tsx               # Root application shell & navigation
│   ├── types/
│   │   └── index.ts          # TypeScript type definitions for trades, CDM, and ledger
│   ├── cdm/
│   │   ├── extension/
│   │   │   └── tokenised-collateral-extension.json  # DLT tokenisation profiles & gap map
│   │   └── scenario/
│   │       ├── margin-call-exposure.cdm.json        # Baseline exposure payload
│   │       ├── margin-call-issuance.cdm.json        # Baseline issuance payload
│   │       ├── margin-call-response.cdm.json        # Baseline response payload
│   │       └── collateral-portfolio-*.cdm.json     # Settlement & substitution portfolios
│   ├── lib/
│   │   ├── cdmService.ts     # CDM object builders, JSON-LD envelopes & validation
│   │   ├── crypto.ts         # Deterministic canonical JSON & SHA-256 hash generator
│   │   ├── demoSteps.ts      # Guided walkthrough steps and automated script engine
│   │   ├── optimiser.ts      # Collateral basket optimiser (cheapest-to-deliver vs yield)
│   │   ├── ledgerEngine.ts   # Immutable append-only audit ledger state machine
│   │   └── constants.ts      # Scenario entities, rates, assets, and role definitions
│   └── components/
│       ├── Header.tsx                 # Navigation bar, role switcher & scenario stats
│       ├── RoleSummaryPanel.tsx       # Multi-role perspective view (BuySide/Dealer/Custodian/Ledger)
│       ├── GuidedDemoBar.tsx          # Step-by-step interactive demo controller
│       ├── LandingSeatSelector.tsx    # Interactive entry screen for selecting stakeholder seats
│       ├── CdmStepViewPanel.tsx       # Live CDM payload inspector with canonical JSON formatting
│       ├── CdmExtensionGapCard.tsx    # Visual inspector for the DLT tokenisation extension
│       ├── CdmWhyEligibleModal.tsx    # Eligibility rule breakdown modal for individual assets
│       ├── StressComparisonModal.tsx  # Today vs Tokenised market impact comparison
│       ├── ExplainDrawer.tsx          # AI/Expert OTC derivative workflow explanation drawer
│       ├── LegalBanner.tsx            # Contractual framework and regulatory status bar
│       ├── ToastContainer.tsx         # Notification toasts for ledger events
│       └── tabs/
│           ├── HowTab.tsx             # Interactive walkthrough & scenario progression
│           ├── RolesTab.tsx           # Deep dive into stakeholder seats and consensus badges
│           ├── CdmTab.tsx             # Dedicated CDM specification and JSON payload explorer
│           ├── AuditTab.tsx           # Cryptographic ledger audit log & hash verification
│           └── ArchitectureTab.tsx    # System components and regulatory gap analysis
```

---

## 6. How to Run It

### Prerequisites
- **Node.js:** v18.0.0 or higher
- **npm:** v9.0.0 or higher

### Installation
1. Clone the repository and install dependencies:
   ```bash
   npm install
   ```

2. Configure environment variables (optional for AI explanation features):
   ```bash
   cp .env.example .env
   ```
   Add your `GEMINI_API_KEY` to `.env` if you wish to enable the interactive OTC derivatives explanation drawer. If omitted, the application runs seamlessly in **Offline Expert Mode**.

3. Run the development server:
   ```bash
   npm run dev
   ```
   The application will be live at `http://localhost:3000`.

4. Build for production:
   ```bash
   npm run build
   ```

5. Run the production server:
   ```bash
   npm start
   ```

---

## 7. Tested Results & Verification

The workflow in this repository has been rigorously validated across the following automated criteria:
- **Mathematical Accuracy:**
  - Initial 40bp shock generates an exact **£180,000,000** margin call.
  - 12% partial dispute accurately partitions into **£158,400,000** undisputed and **£21,600,000** disputed.
  - Post-haircut allocated collateral precisely matches **£158,400,000** across both initial allocation and dynamic substitution.
- **Cross-Role Consensus:**
  - The Buy-Side Delivered amount, Dealer Received balance, Custodian Perfected value, and Ledger Operator balance resolve to exact parity (£0 variance).
  - The **Consensus Verification Badge** validates green (`Consensus Verified — Records Match`) across all role views.
- **CDM Data Envelope Integrity:**
  - Canonical `SHA-256` hash generation verified via RFC-8785 canonical JSON formatting.
  - Individual CDM objects conform strictly to standard domain types (`MarginCallExposure`, `MarginCallIssuance`, `MarginCallResponse`, `MarginCallResponseAction`, `CollateralPortfolio`), with `cdmType` retained solely at the envelope and event level.

---

## 8. Limitations & Scope

- **Prototype Status:** This application is a technical prototype and simulation model created to evaluate digital securities mobility and CDM data interchange.
- **Ledger Emulation:** On-chain atomic transfers, cryptographic state transitions, and smart contract execution are executed in-memory and verified via deterministic SHA-256 hashes rather than on a public blockchain mainnet.
- **No Legal or Investment Advice:** This simulator does not constitute legal, financial, or regulatory advice. Capital treatment and legal title transfer perfection under specific national insolvency laws (e.g. UK Financial Collateral Regulations) should be evaluated independently with qualified legal counsel.

---

## 9. Before You Publish Checklist

Before publishing this repository to public or third-party environments:
- [x] **Package Renamed:** Verified package name is `collateral-mobility-desk` in `package.json`.
- [x] **Environment Secrets Excluded:** Verified `.gitignore` excludes `.env`, `.env.local`, and all variations so private API keys are never committed.
- [x] **Private Repository:** Maintain repository as private until bilateral contract checks in your commercialisation plan are finalized.
- [x] **Copyright & Licence:** Formal copyright attribution and all rights reserved notice applied below.

---

## 10. Licence and Attribution

Copyright © 2026 Black Rose Digital. All rights reserved.

This software, source code, data models, and documentation are proprietary and confidential. Unauthorized copying, modification, distribution, or commercial deployment of this software, via any medium, is strictly prohibited without prior written permission from Black Rose Digital.

### Attribution
- **ISDA®** is a registered trademark of the International Swaps and Derivatives Association, Inc.
- **FINOS** is a trademark of the Fintech Open Source Foundation.
- This project is **CDM-aligned** and is not affiliated with, sponsored by, or endorsed by ISDA or FINOS.
