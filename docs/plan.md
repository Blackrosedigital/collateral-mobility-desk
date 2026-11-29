# Plan: Collateral Mobility Desk — ready for design partners

- **Owner:** Christopher Mensah
- **Status:** Draft for review (Gate 3)
- **Date:** 2026-11-29
- **Reads:** [`spec.md`](spec.md) (signed off 2026-11-29)
- **Next stage:** code + tests, one task per session

Four weeks, 26 tasks. Each task is sized to one working session and names the spec section it implements and the test that proves it. A task is done only when its tests pass and `npm test` is green in `desk/` and `agent/`.

**Gate at the end of week 4:** the Desk is safe to show a design partner with anonymised real data. That means every suite in spec §10 passes, the partner-safety items in spec §8 are in place, and the review record is written.

## Order of work

```
Week 1  Correctness     tests and CI first, then fix what they expose
Week 2  The handoff     agent and spreadsheet produce one sealed file; the Desk checks it fully
Week 3  Partner-safe    AI off, routes locked, login, adapter, data note
Week 4  The case        business-case screen, demo script, review record, gate
```

Week 1 comes first because the four divergence fixes have no proof yet, and every later change to eligibility needs those tests in place.

## Week 1: correctness

| ID | Task | Spec | Done when |
| --- | --- | --- | --- |
| 1.1 | Add CI: a GitHub Actions workflow running `npm test` in `desk/` and `agent/` on every push | §10 | Workflow green on `main` |
| 1.2 | Add a synthetic `samples/collateral-desk-asset-registry.json` to the mapper, so the skipped two-formats test runs. Point `CDM_REPO` at a CDM checkout in CI so the FINOS-samples test runs too | §10 | Mapper suite: 15 pass, 0 skipped |
| 1.3 | Divergence suite in `desk/`: D1–D4, each recording the Desk engine, mapper `intended` and mapper `cdm-reference` answers | §4.2 | Desk = `intended` = expected for all four; `cdm-reference` answers recorded |
| 1.4 | Engine-parity suite: every eligibility case runs on the Desk engine and the mapper's `intended` mode; fail on any disagreement. Includes "the sample schedule never gives an asset two inclusion matches" | §4.1 | Parity 100%; any disagreement found is fixed in this task |
| 1.5 | Require `inclusive` on every maturity bound: the validator rejects a bound without it, and the spreadsheet format gets an inclusive column per bound (item A) | §4.2, §4.3 A | "≥ 1Y" test passes; a bound with no flag is rejected |
| 1.6 | Item C: the optimiser caps MMFs at 50% of the post-haircut value posted, not of the call | §4.3 C | 60%-MMF test passes; demo figures in Present mode unchanged (or the change is recorded and approved) |
| 1.7 | Item B: check whether a CDM debt-type criterion can identify index-linked gilts; write the finding to `docs/decisions/item-b.md`. Keep the flag route for this increment | §4.3 B | Decision file committed; index-linked test passes |

**Review before merge:** 1.5 and 1.6 change how schedules and amounts are applied, so they need your review.

## Week 2: the handoff

| ID | Task | Spec | Done when |
| --- | --- | --- | --- |
| 2.1 | Canonicalisation fixture shared by the agent and the Desk; both must produce byte-identical canonical JSON and hashes | §2.2 | Canonicalisation suite passes in both apps |
| 2.2 | Fix the sample package's citations to point at `haircutPercentage` in schedule units, then re-seal it | §2.3 | Sample still passes V1–V5, and passes V7 once 2.4 exists |
| 2.3 | Agent: replace the bare-schedule download with the full v1 package (approval and provenance from the run and audit chain, citations from reviewed proposals, both hashes). Keep the full-run download. | §2.6 | New agent test: an exported package passes the Desk's verifier (round trip) |
| 2.4 | Desk: add V6 (band gaps and overlaps, ported from the agent) and V7 (citations resolve and match) to the verifier | §3.1 | Format suite: one failing package per V1–V7 rejected |
| 2.5 | Tamper suite: change one value in the schedule, extension, exclusions, citations or approval; each rejected by V3 or V5 | §10 | 100% rejected |
| 2.6 | Spreadsheet path: build a sealed v1 package (one citation per cell, approval recorded by the person approving in the modal, both hashes), then run it through the same verifier | §2.6 | Round trip: a spreadsheet package passes the verifier; the old `PROPOSED` bypass is gone |
| 2.7 | Review modal: side-by-side comparison of current and incoming haircuts, bands, limits, exclusions and extension, with every difference highlighted | §3.2 | Manual check on the sample; a test that the diff lists every changed field |

**Review before merge:** 2.3 and 2.6 change how a CSA clause or a spreadsheet maps into the approved schedule.

## Week 3: partner-safe

| ID | Task | Spec | Done when |
| --- | --- | --- | --- |
| 3.1 | Explain off by default, even with an API key; a banner when it is on; a partner-approval flag required in partner mode | §8 | Test: with a key set and no setting, `/api/explain` refuses |
| 3.2 | Partner mode in the server: remove `/api/zip-base64` and the source and readme download routes; no `Access-Control-Allow-Origin: *` | §8 | Test: those routes return 404 in partner mode |
| 3.3 | Login in front of the app (shared password by default, see decision 1 below) | §8 | Test: every route except login returns 401 without a session |
| 3.4 | "Clear partner data" and "Reset"; check that nothing partner-related goes into browser storage | §8 | Determinism suite: two runs give identical events and hashes; Present-mode suite passes |
| 3.5 | Wrap `lib/ledgerEngine.ts` as `SimulatedLedgerAdapter` behind the `LedgerAdapter` interface in `desk/src/adapters/`; route all ledger calls through it | §7 | All existing behaviour unchanged (determinism and Present-mode suites still pass); a multi-leg `settle` on a non-atomic adapter is refused |
| 3.6 | Paper check: one page on how Hedera, Canton and a permissioned EVM network would each implement `LedgerAdapter` | §7 | `docs/adapters-paper-check.md` committed |
| 3.7 | Move the tokenisation extension to `extension/` with a `README.md` for each field; test the approved-network check | §6 | Test: an asset on an unapproved network is ineligible, with the reason |
| 3.8 | Write `docs/data-handling.md` | §8 | One page, reviewed by you |

**Review before merge:** 3.5 moves the code that records events and would later settle tokens.

## Week 4: the business case and the gate

| ID | Task | Spec | Done when |
| --- | --- | --- | --- |
| 4.1 | Business-case screen with the editable inputs and outputs in spec §9; defaults labelled illustrative | §9 | A test that the outputs recompute from the inputs; manual check of the screen |
| 4.2 | Demo script in `docs/demo-script.md`: the five-minute VM call story, plus importing a partner schedule and holdings | — | Run through once end to end without a hitch |
| 4.3 | Run every suite in spec §10 and the `finos-cdm` cross-check; record the results in `evals/increment-1.md` | §10 | All pass bars met |
| 4.4 | Review record in `docs/reviews/increment-1.md`: what changed, test results, items that had human review, open risks. Gate decision. | — | You sign the gate |

The one-pager, the proof-of-concept proposal template and IP terms from the brief's week 4 go in the private notes, not this public repo.

## Decisions needed before the tasks that use them

| # | Decision | Needed by | Default if not decided |
| --- | --- | --- | --- |
| 1 | Login: shared password for the demo, or OIDC from the start | 3.3 | Shared password, set by an environment variable |
| 2 | Business-case defaults: keep the illustrative figures or start empty | 4.1 | Keep them, labelled illustrative |
| 3 | If 1.6 changes the demo figures, accept the new figures or keep the old cap for Present mode only | 1.6 | Accept the new figures; Present mode must still show the same figures before and after a schedule import |
| 4 | Make the repo private before any partner material lands | Week 4 | Do it now: GitHub → Settings → Change visibility |

## Risks to the plan

| Risk | Effect | Mitigation |
| --- | --- | --- |
| 1.3 or 1.4 exposes more bugs in the Desk engine | Week 1 overruns | Fix only what the tests expose; anything beyond the spec goes into the next `intent.md` |
| 2.3 touches the agent's review and audit flow | The agent's 71 checks break | Run the agent suite after every change; the round-trip test is the target |
| The agent and the Desk keep separate copies of `cdm-eligibility.ts` and the canonicaliser | They drift apart again | 2.1 pins canonicalisation; merging the engines is out of scope but listed for the next increment |
| AI Studio is still used to edit the apps | Changes land outside the repo | From now on, edit in the repo only; re-import from AI Studio only by replacing a folder in one commit |

## Sign-off

- [ ] Christopher: this plan is right; start with task 1.1
