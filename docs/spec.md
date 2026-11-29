# Spec: Collateral Mobility Desk — ready for design partners

- **Owner:** Christopher Mensah
- **Status:** Signed off by Christopher Mensah, 2026-11-29 (Gate 2 passed)
- **Date:** 2026-11-29
- **Reads:** [`intent.md`](intent.md) (signed off 2026-11-18)
- **Based on code:** `desk/` from the AI Studio export; `agent/` v0.2 (71 passing checks)
- **Next stage reads this:** `plan.md`

This spec covers the current increment: about 4 weeks to make the prototype safe to show a design partner with anonymised real data. It describes what the code does today and what must change. Where today's code is right, the spec writes it down so tests can hold it in place.

## 1. Where the code stands

| # | Capability | Today | Work in this increment |
| --- | --- | --- | --- |
| 1 | Approved-schedule file format | Defined by the Desk's verifier; sample file in `desk/src/cdm/scenario/` | Write it down (§2); fix the citation paths |
| 2 | Agent exports the sealed file | **No.** The agent downloads the bare CDM schedule, with no approval record, citations or hashes. The Desk rejects it. | Agent builds and exports the full package (§2.6) |
| 3 | Spreadsheet schedules through the mapper | Mapped in the Desk, then approved in the Desk's review modal; not sealed | Produce the same sealed package, approved by a named role (§2.6) |
| 4 | Desk verifies before it applies | Format, version, approval, both hashes, CDM rules | Add maturity-band and citation checks (§3) |
| 5 | Eligibility applied as written | Done in two engines: `desk/src/cdm/cdm-eligibility.ts` and the mapper's `intended` mode | Pin the rules down with tests; keep the two engines in step (§4) |
| 6 | CDM divergences recorded | The mapper's `cdm-reference` mode reproduces CDM's function | Turn D1–D4 into tests that record both answers (§4.2) |
| 7 | MMF limit (item C) | Capped at 50% of the call amount | Cap at 50% of the aggregate collateral posted (§4.3) |
| 8 | Holdings import | Mapper with field maps, in `HoldingsImportModal` | Tests for rejects (§5) |
| 9 | Tokenisation extension | `desk/src/cdm/extension/`, settlement network and custody | Document it; full attested record deferred (§6) |
| 10 | Ledger | Hash-chained simulated ledger in `lib/ledgerEngine.ts` | Wrap behind one adapter interface (§7) |
| 11 | AI features | `/api/explain` calls Gemini whenever an API key is set | Off by default (§8) |
| 12 | Hosting and data | Open server; `/api/zip-base64` serves a source zip with `Access-Control-Allow-Origin: *` | Login, remove the zip routes in partner mode, data note (§8) |
| 13 | Present mode | Isolated: runs on the built-in schedule and restores the imported one on exit | Test it (§10) |
| 14 | Business-case screen | Not built | Build it (§9) |
| 15 | Automated tests | Agent: 71 checks pass (`npm test`), covering CDM rules, validation scenarios, postings, extraction and audit hashes. Mapper: 15 tests in `desk/src/mapper/tests/` (13 pass, 2 skipped: the FINOS samples need a CDM checkout, and the asset-registry sample is missing). Rest of the Desk: **none** | Add Desk suites; un-skip the mapper's two; extend the agent's (§10) |

## 2. Approved-schedule file format (v1)

The format the Desk's verifier accepts today (`desk/src/cdm/import/verify-approved-schedule.ts`). This spec adopts it as the contract between the agent, the mapper and the Desk.

**File name:** `approved-schedule-<agreementId>.json`

```json
{
  "format": "clause-to-cdm.approved-schedule",
  "formatVersion": 1,
  "agreementId": "DEMO-CSA-0001",
  "approval": {
    "status": "APPROVED",
    "reviewer": "name or role of the approver",
    "approvedAt": "ISO 8601 UTC",
    "auditEventSeq": 3,
    "auditEventHash": "hex, the agent's audit-chain event recording the approval"
  },
  "provenance": {
    "runId": "string",
    "extractionSource": "live | recorded | spreadsheet via cdm-collateral-mapper",
    "model": "model name, or N/A",
    "clauseSha256": "hex of the source clause text",
    "auditHeadHash": "hex, head of the agent's audit chain"
  },
  "eligibleCollateralSchedule": { "identifier": "...", "criteria": [ "CDM EligibleCollateralCriteria, unmodified" ] },
  "tokenisationExtension": { "settlementNetwork": "...", "custodian": "...", "custodyModel": { "wallet": "...", "transferMode": "..." } },
  "exclusions": { "indexLinkedGilts": true },
  "citations": [ { "path": "...", "clauseRef": "(a)", "quote": "verbatim", "value": 100, "reviewStatus": "approved | edited" } ],
  "integrity": {
    "algorithm": "SHA-256",
    "canonicalisation": "JSON, object keys sorted recursively, no whitespace, undefined dropped",
    "scheduleSha256": "hex",
    "packageSha256": "hex"
  }
}
```

### 2.1 Field rules

- `eligibleCollateralSchedule` is a CDM `EligibleCollateralSpecification` exactly as generated, with nothing added.
- `tokenisationExtension` and `exclusions` hold everything CDM can't. They are labelled as extension, never written into the CDM object.
- `agreementId` and file names must not hold a counterparty name (rule 9).

### 2.2 Hashes (as built)

- `scheduleSha256` = SHA-256 of the canonical JSON of `eligibleCollateralSchedule` only.
- `packageSha256` = SHA-256 of the canonical JSON of the whole package, with `integrity.packageSha256` removed.

Canonical JSON means object keys are sorted recursively, there is no whitespace, `undefined` is dropped, and values are as `JSON.stringify` writes them. The agent's `canonicalJsonStringify` and the Desk's `canonicalJson` must produce identical output; a shared test fixture proves it.

`tokenisationExtension`, `exclusions` and `citations` are sealed by `packageSha256`, not `scheduleSha256`. That is deliberate: `scheduleSha256` identifies the CDM rules alone.

### 2.3 Citations

- There is one citation per value a person reviewed, and the `path` must resolve inside `eligibleCollateralSchedule`.
- **Fix needed:** the sample's citations point to `…valuationTreatment.valuationPercentage` with values such as 100, but the schedule holds `…valuationTreatment.haircutPercentage` as a decimal (0 for cash). Citations must use the field that is in the schedule, with the value in the schedule's units. The quoted clause can still say "Valuation Percentage 100%".

### 2.4 Approval

The package is approved only if `approval.status = "APPROVED"` and every citation has `reviewStatus` of `approved` or `edited`.

### 2.5 Versioning

A new `formatVersion` is needed for any change to the fields above or to canonicalisation. The Desk rejects versions it does not know.

### 2.6 Producers

| Producer | Change |
| --- | --- |
| Clause-to-CDM agent (`agent/src/components/how/Stage5Export.tsx`) | Replace the bare-schedule download with the full package. Take `approval` and `provenance` from the run and its audit chain, `citations` from the reviewed proposals, and compute both hashes. Keep the full-run JSON as a second download. |
| Spreadsheet via the mapper (`desk/src/context/ScenarioContext.tsx`) | Today it builds a `PROPOSED` package with the criteria hash in both hash fields, and approval happens in the Desk's review modal. Change it to produce a v1 package: one citation per cell, `extractionSource` stating the spreadsheet, approval recorded by the person who approves in the modal, and both hashes computed as in §2.2. It must then pass the same verifier as an agent file. |

## 3. Desk import: verify, review, apply

### 3.1 Checks, in order

Any failure stops the import and changes nothing (rule 5). Every problem found is listed, not only the first.

| # | Check | Today |
| --- | --- | --- |
| V1 | Valid JSON; `format` and `formatVersion` known | Built |
| V2 | `approval.status = "APPROVED"` | Built |
| V3 | `scheduleSha256` matches | Built |
| V4 | CDM rules: cardinality of AllCriteria and AnyCriteria, the SecuritySubType and FundSubType conditions, haircut ≥ 0 and < 1, concentration limit value choice | Built (`validateSpec`) |
| V5 | `packageSha256` matches | Built |
| V6 | Maturity bands for the same asset class leave no gap or overlap, given each bound's inclusive flag | **New.** Port the agent's band check from `agent/src/evaluator/deterministic-validator.ts`. |
| V7 | Every citation resolves to a value in the schedule, and every cited value equals the schedule's value | **New** |

### 3.2 Review, then apply

These steps are built today, and are written down here so tests can hold them in place.

1. The review modal shows the incoming schedule before anything changes.
2. On apply, the Desk sets the schedule, extension, exclusions and citations, and writes a `SCHEDULE_IMPORTED` event to the ledger.

**Change:** add a side-by-side comparison of the current and incoming haircuts, bands, limits, exclusions and extension, with every difference highlighted.

### 3.3 Present mode

Present mode always runs on the built-in schedule and holdings, and restores any imported ones on exit (built). A test holds this.

## 4. Eligibility: apply the schedule as written

The rules below describe `evaluateEligibility` in `desk/src/cdm/cdm-eligibility.ts`, which this spec adopts.

### 4.1 Decision rules

1. Skip criteria whose `restrictTo` is a different margin type.
2. If any matching criterion has `isIncluded = false`, the asset is **excluded**, wherever that criterion sits in the list.
3. Otherwise the **first** matching included criterion sets the treatment.
4. If that criterion has no haircut, the asset is **not accepted**. A missing value never defaults to 0%.
5. A criterion type the engine doesn't support fails and is reported as unsupported. It never passes silently.
6. The `exclusions` and `tokenisationExtension` conditions apply after the CDM decision. Failing one makes the asset ineligible, with the reason given.

The result returns `eligible`, `matchedIndex`, `haircut`, `concentrationCap`, a `trace` and an `unsupported` list.

**First match versus highest haircut.** The Desk takes the first match. Schedules from the agent are ordered as the clause lists them, so this follows the agreement. V6 rejects overlapping bands, so two inclusion rules should not match the same asset by maturity. A test confirms that the sample schedule never gives an asset two inclusion matches.

**Two engines.** The mapper's `intended` mode and the Desk's engine implement the same rules separately. Until they are merged, every eligibility test runs on both and fails if they disagree.

### 4.2 The four divergences

Each test runs the case through the Desk engine, the mapper's `intended` mode and the mapper's `cdm-reference` mode, and records all three answers.

| ID | CDM reference behaviour | Required behaviour (Desk and `intended`) | Minimum test |
| --- | --- | --- | --- |
| D1 | Exclusion criteria dropped | An exclusion wins wherever it sits | An asset matching both an inclusion and an exclusion is ineligible |
| D2 | Fund type not compared | Fund type must match when the rule states one | An equity ETF against a sterling MMF rule is ineligible |
| D3 | Period units not converted | D = 1/365, W = 7/365, M = 1/12 and Y = 1 years, before comparison | A 6-month upper bound rejects a 2-year asset; 6M and 0.5Y give the same answer |
| D4 | Exclusive lower bound appears reversed | Lower: inclusive ≥, exclusive >. Upper: inclusive ≤, exclusive <. | A 2054 gilt against an exclusive lower bound is eligible in `intended`; record what `cdm-reference` says before raising it with FINOS |

**Inclusive flag missing.** The mapper treats a missing `inclusive` as inclusive, while the Desk engine reads it as a boolean. Required behaviour: V4 rejects a bound with no `inclusive` flag, so neither engine ever guesses.

### 4.3 Open items

| ID | Decision | Test |
| --- | --- | --- |
| A | Every maturity bound carries `inclusive`. Add a column per bound to the spreadsheet format (`desk/src/mapper/samples/*-schedule.csv` and `adapters/schedule.ts`). "Not less than X" → lower bound X, inclusive. | A gilt with exactly 1 year left matches the "≥ 1Y" band, and V6 finds no gap |
| B | Keep the flag route already built (`exclusions.indexLinkedGilts`), labelled as extension. In week 1, check whether a CDM debt-type criterion can identify index-linked gilts; if so, plan the switch for the proof of concept. | An index-linked gilt is ineligible and a conventional gilt with the same maturity is eligible |
| C | Change `lib/optimiser.ts`: the 50% MMF cap applies to the total post-haircut value of collateral posted for the call, not to the call amount. | A call met with 60% MMFs is cut to 50% of what is posted, and the next cheapest eligible asset fills the gap |

## 5. Holdings import

This is built: a custodian CSV or the asset registry, mapped through a field map into CDM-shaped holdings, in `HoldingsImportModal`. Its required behaviour, held by tests:

- Rows with errors are rejected with file, row and column, and never half-mapped. Checks: ISIN check digit, currency, maturity date and settlement status.
- The verify → review → apply pattern matches §3.2. There are no hashes for holdings in this increment.

## 6. Tokenisation extension

This increment documents what exists and defers the full attested record to the proof of concept.

- Move `desk/src/cdm/extension/` to the top-level `extension/` folder, with a `README.md` covering each field: settlement network, custodian, custody model and the proposed `SettlementNetwork` criterion.
- The approved-network check in `token-attribute-check.ts` stays and is tested: an asset on an unapproved network is ineligible, with the reason.
- **Deferred:** per-fact source, as-of time and attestation, and the full list of token facts in the intent. These form the draft token eligibility profile for FINOS.

## 7. Ledger adapter interface

All ledger access goes through one interface in `desk/src/adapters/` (rule 8). The current `lib/ledgerEngine.ts` becomes `SimulatedLedgerAdapter`, with no change in behaviour.

```ts
interface LedgerAdapter {
  readonly network: string;                 // "simulated" today
  readonly capabilities: { atomicMultiLeg: boolean; privacy: 'public' | 'permissioned'; operatingHours: string };
  recordEvent(evt: DeskEvent): Promise<LedgerEvent>;      // wraps createLedgerEvent
  verifyChain(): Promise<{ ok: boolean; brokenAt?: number }>; // wraps verifyLedgerChain
  lock(req: TransferRequest): Promise<LockRef>;
  release(lock: LockRef, reason: string): Promise<TxReceipt>;
  settle(legs: TransferRequest[], lock?: LockRef): Promise<TxReceipt>; // all legs or none
}
```

- An adapter without `atomicMultiLeg` refuses a multi-leg `settle` rather than settling legs one at a time.
- Real-network adapters are out of scope. Check on paper that Hedera, Canton and a permissioned EVM network could each implement this interface.

## 8. Data handling

| Item | Requirement |
| --- | --- |
| Explain (Gemini) | Off by default, behind an explicit setting even when an API key is present. When on, a banner says data leaves the environment. Partner mode needs a separate partner-approval flag. |
| Server routes | In partner mode, remove or disable `/api/zip-base64` and the source and readme download routes. No route sets `Access-Control-Allow-Origin: *`. |
| Login | The self-hosted container sits behind a login: a shared password for the demo, or OIDC (open question). |
| Data at rest | Imported schedules and holdings live in memory or server-side only. A "Clear partner data" action removes them. |
| Data-handling note | `docs/data-handling.md`, one page: what data is needed, where it is stored, who can see it, what leaves the environment (nothing, by default), and how it is deleted. |
| Determinism | The same inputs give the same events and hashes. "Reset" returns to the built-in scenario. |

## 9. Business-case screen

A new screen comparing today's process with the Desk for one VM call, with assumptions the partner can edit.

| Input (editable) | Default (illustrative) |
| --- | --- |
| Call size | £180m (the prototype's scenario) |
| Calls per year | 50 |
| Manual steps per call today | 12 |
| Time from call to agreed amount today | 4 hours |
| Share of calls landing outside CHAPS hours | 10% |
| Cost of carry of cash held for VM | 0.5% a year |

**Outputs:** time to an agreed call, manual steps removed, calls met outside payment-rail hours, and the cash buffer that could be held as gilts or MMFs instead. Defaults are labelled illustrative. A partner's own week-0 figures replace them.

## 10. Tests

`npm test` works in both apps. The agent runs `tests/logic.test.ts` (71 checks passing). The Desk runs `node:test` suites under `tsx --test`, starting with the mapper's 15 tests (13 pass, 2 skipped). New Desk suites use `node:test`, and both apps run in CI on every push.

| Suite | Contents | Pass bar |
| --- | --- | --- |
| Divergences | D1–D4 and A–C (§4.2, §4.3), each recording the Desk, `intended` and `cdm-reference` answers | Desk = `intended` = expected, 100% |
| Engine parity | Every eligibility case gives the same result in the Desk engine and the mapper's `intended` mode | 100% |
| Format | The sample package passes; one failing package per check V1–V7 is rejected | 100% |
| Tamper | Change one value in the schedule, extension, exclusions, citations or approval; each is rejected by V3 or V5 | 100% |
| Canonicalisation | The agent and the Desk produce byte-identical canonical JSON and hashes for a shared fixture | Identical |
| Round trip | A package exported by the agent, and one built from a spreadsheet, both pass the Desk's verifier | Pass |
| FINOS samples | All five FINOS sample schedules pass `validateSpec` | 0 errors |
| Cross-check | Mapper output passes the `finos-cdm` Python package | 0 errors |
| Present mode | Demo figures are identical before and after importing a schedule | Identical |
| Determinism | Two runs of the scenario give identical ledger events and hashes | Identical |

## 11. Out of scope for this increment

- Real ledger adapters, a second ledger and a real cash leg
- The full attested token data record
- Merging the two eligibility engines into one
- Multiple CSAs, or concentration limits beyond item C
- Reporting at source (DRR)
- Single sign-on and role-based access beyond the login in §8

## 12. Open questions for Gate 2

1. **Mapper tests: resolved.** The 15 tests are in `desk/src/mapper/tests/`. Two are skipped: the FINOS-samples test needs `CDM_REPO` pointing at a CDM checkout, and the two-formats test needs `samples/collateral-desk-asset-registry.json`, which wasn't in the export.
2. **Agent export.** v0.2 still downloads the bare schedule, not the sealed package, so §2.6 stands. Was a sealed export built in another chat that isn't in this zip?
3. **Login:** a shared password for the demo, or OIDC from the start?
4. **Business-case defaults:** are these illustrative figures reasonable, or should the screen start empty?

## Sign-off

- [x] Christopher: this spec is right and fits the 4-week increment (2026-11-29)
