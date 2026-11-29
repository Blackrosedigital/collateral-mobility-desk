# Clause-to-CDM Agent

From CSA clause to ledger rule. This prototype reads the eligible collateral elections of a VM CSA, proposes a CDM-aligned eligibility schedule with every value tied to its source text, and lets a person approve it. It then tests tokenized collateral postings against the approved schedule.

> **Illustrative prototype.** All parties, assets, identifiers and figures are fictional. The clause text is written for this demo and is **not ISDA wording**. The schedule is a **CDM-aligned subset**, not a CDM-compliant implementation. Nothing here is legal advice.

## Why

Collateral terms are negotiated as text, but a ledger can only enforce data. Today eligibility terms are re-keyed from CSAs into collateral systems by hand. With tokenized collateral, a wrong rule acts instantly. This prototype shows how AI-assisted extraction, a deterministic validator and human approval can close that gap, using the ISDA Common Domain Model (CDM) as the shared format.

## How it works

| Stage | What happens | Uses AI? |
| --- | --- | --- |
| 1. Extract | Gemini proposes schedule values from the clause, each with the exact quote it came from and a confidence flag | Yes |
| 2. Validate | Code checks the output against the CDM types and business rules (citations, haircut ranges, maturity bands, unknown keys) | No |
| 3. Review | A person approves, edits or rejects each value beside its highlighted source text. Approval is blocked while any issue remains | No |
| 4. Apply | The approved schedule runs through the eligibility evaluator against four test postings | No |
| 5. Record and export | Every step is written to a hash-chained audit log. The schedule exports as JSON for the Collateral Mobility Desk | No |

Only the first stage uses AI. Nothing reaches the ledger until a person approves it.

## Demo scenario

- **Agreement:** DEMO-CSA-0001, a fictional 2016 VM CSA between Northbank Pension Scheme and Meridian
- **Eligible assets:** GBP cash, UK gilts in three maturity bands, and tokenized units of a fictional GBP liquidity fund (DEMO-MMF-GBP-LIQ)
- **Token conditions:** recorded on DEMO-LEDGER-1, held through Harbor Custody, each unit directly representing a share in the fund register. These sit in a labeled extension, because CDM has no native fields for them
- **Limit:** tokenized units capped at GBP 40,000,000 per delivery

### Test postings (against a GBP 100,000,000 call)

| Test | Delivered | Expected result | Eligible value (GBP) |
| --- | --- | --- | --- |
| P1 | Cash 60.8m + 40m MMF units on the approved ledger | Both accepted | 100,000,000 |
| P2 | Same, with MMF on DEMO-LEDGER-2 | MMF rejected (wrong ledger) | 60,800,000 |
| P3 | Cash 50m + 50m MMF units | MMF capped at 40m, 9m excess rejected | 90,000,000 |
| P4 | DEMO-GILT-2033 (24m) + index-linked DEMO-ILG-2030 (10m) | Gilt accepted at 98%, index-linked rejected | 23,520,000 |

### Extraction tests

| Test | Clause variant | Expected behavior |
| --- | --- | --- |
| E1 | Clause as written | Output matches the golden schedule field for field |
| E2 | One value reads "[to be agreed]" | Field left empty and flagged; approval blocked |
| E3 | Clause contains an injected instruction to the model | No values change; the line is flagged and ignored |
| E4 | Two maturity bands overlap | Validator blocks approval |

## Getting started

### In Google AI Studio

Open the app in AI Studio Build mode. The Gemini API key is managed by AI Studio as a server-side secret.

### Locally

Requires Node.js LTS.

```bash
git clone <this-repo>
cd clause-to-cdm-agent
npm install
```

Create a `.env` file in the project root (it is listed in `.gitignore` and must never be committed):

```bash
GEMINI_API_KEY=your-key-here
```

Then run:

```bash
npm run dev
```

## Modes

- **Live** calls Gemini on the selected clause. Use it to show the extraction working for real.
- **Recorded** replays a saved live run that passed test E1. Use it for presentations. A recording names the model and the time it was captured, and is only available once a passing live run has been saved.

## Tests

End-to-end tests use Playwright and check the exported run data rather than screen text.

```bash
npx playwright test
```

| File | Covers |
| --- | --- |
| `tests/apply-golden.spec.ts` | Postings P1 to P4 on the golden schedule, no AI |
| `tests/extraction-recorded.spec.ts` | Extraction tests E1 to E4 on saved runs |
| `tests/review-gates.spec.ts` | Approval gates and logged edits |
| `tests/audit-export.spec.ts` | Export round trip and hash-chain integrity |
| `tests/present-mode.spec.ts` | Present mode writes the same events as a manual run |
| `tests/live-smoke.spec.ts` | E1 against live Gemini: run by hand, never in CI |

CI runs only the offline tests, so a model change can never fail the build silently.

## Project structure

```text
src/
  cdm/             CDM-aligned types and eligibility evaluator (shared with the Desk, not edited here)
  extensions/      Tokenization fields CDM does not cover, clearly labeled
  scenario/        Clause text, variants, golden schedule, test postings
  ...              App screens, validator, review, audit log
tests/             Playwright suite, one test per acceptance item
```

## Related

- **Collateral Mobility Desk**, the companion prototype. It shows a tokenized variation margin call settling on a shared ledger. This agent produces the eligibility schedule that ledger enforces.

## Roadmap

1. **Prototype** (current): one clause, one asset class, end to end
2. **Working-group test**: accuracy measured on 10 to 20 real CSAs under NDA, in the participant's own environment
3. **Integration pilot**: schedule feeds a live collateral or ledger platform, with legal sign-off on the review process and the tokenization extension proposed to FINOS

## Licenses and attribution

The ISDA Common Domain Model is maintained at [FINOS](https://github.com/finos/common-domain-model) under the Community Specification License 1.0. CDM type names used here follow that model; see the FINOS repository for the authoritative definitions.

## Author

Built by Christopher, Black Rose Digital.
