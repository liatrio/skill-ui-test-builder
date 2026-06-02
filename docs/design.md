# UI Test Builder — Design

This document refines `problem-statement.md` into a concrete design. It defines the artifacts the system produces, the pipeline shape that produces them, and the operating constraints. It is the next step in the creation process — a working design that subsequent iterations will sharpen.

## What the system produces

The universal output is the **Flow Map** — a structured catalog of every user-facing behavior worth testing in the target app. It lives at `docs/flow-map.md` in the target project. From the Flow Map, the system optionally generates a Playwright test suite in `tests/`.

The Flow Map is both a human-readable document (the only deliverable some users need) and the structured input to test generation.

**The Flow Map is the coverage definition.** Every Flow in the Map gets a test. Nothing outside the Map gets a test. There is no separate "what to test" decision elsewhere in the system.

## The data model

### User Flow

An atomic, intent-oriented unit describing a single user goal. Described in user-intent terms — never in UI or selector terms — so it survives UI changes.

Fields:
- `name` — verb phrase ("Sign up with email")
- `preconditions` — required app state; may reference a Capability by name ("authenticated as standard-user")
- `steps` — ordered, intent-level actions ("enter email", "submit form")
- `expected_outcome` — observable success state for the happy path
- `branches[]` — named error / edge paths, each attached to a specific step, with its own condition and outcome
- `priority` — `high` | `medium` | `low`
- `provenance` — sources that contributed this Flow

A Flow ends when its named intent is achieved or definitively blocked. If a one-sentence success assertion can't be written for a candidate Flow, it is too big or too vague and must be split or sharpened.

### Branch

A named error / edge path attached to a parent Flow at a specific step. In the Flow Map, Branches are co-located with their parent (one thing to read). At test generation time, each Branch becomes its own `test()` block — failures point at a specific branch and tests stay independent.

### Journey

A named composition of User Flows representing a higher-level user goal — e.g. "full onboarding" = `Sign Up` → `Verify Email` → `Create First Project`. Journeys live in the Flow Map but are not Flows themselves; they have no steps of their own and reference Flows by name.

### Capability

A shared prerequisite that unblocks test generation for one or more Flows. Common examples include auth strategies, test-data fixtures, feature-flag toggles, and env configuration — but the set is open, not enumerated. Whatever a Flow declares in `preconditions` and another Flow can reuse becomes a Capability.

Capabilities are implemented as **code** (helpers / fixtures), never as a separate documentation artifact. Flows reference Capabilities by name in their preconditions. P5 proposes strategies for each Capability informed by common patterns the agent knows about, but the data model carries no Capability type enum — the agent adapts to whatever shape the project demands.

### Selectors

Selectors live exclusively in the generated test code. There is no persisted selector document and no persisted selector cache. Playwright's role- and text-based selectors are intent-y enough to read directly, and keeping selectors in test code only avoids a sync burden — they cannot drift from a doc that doesn't exist.

## The pipeline

### Phases

- **P1. Documentation extraction** — pulls candidate Flows from existing docs (READMEs, PRDs, etc.)
- **P2. Browser exploration** — discovers candidate Flows by exercising the live app via the `agent-browser` skill
- **P3. Codebase analysis** — characterizes the project (language, framework, conventions) by reading the code, then extracts candidate Flows from whatever the project's conventions reveal (routes, views, route handlers, templates, etc.)
- **P4. Reconciliation interview** — surfaces conflicts and gaps from P1–P3 to the user, captures intent the agent can't infer, finalizes the Flow Map
- **P5. Capability resolution** — extracts the Capability Inventory from the Flow Map, agrees each Capability's strategy with the user, generates the helper / fixture code
- **P6. Test generation** — produces Playwright tests in Priority order, with the user reviewing and redirecting between iterations

### Shape

The pipeline is **not** strictly sequential.

**P1 / P2 / P3 triangulate.** They run as competing sources of signal, each producing candidate Flows tagged with `provenance`. Different sources see different things — docs describe *intended* flows, codebase reveals what is *actually built*, browser exploration shows what is *actually reachable*. The disagreements are often where the value is ("docs claim a 'forgot password' flow, but no route exists for it — planned but not built").

**P4 reconciles.** The agent surfaces conflicts (sources disagree), confirms weak-provenance Flows (only one source claims this), and asks for Flows no source can see (the ones only the user knows about). Priority is also confirmed here. At the end of P4, the Flow Map is stable.

**P5 then P6 iterate as a loop.** Each iteration: pick the next batch of high-priority Flows, resolve any new Capabilities they introduce, generate their tests, let the user review and adjust, repeat. The loop is necessary because Capabilities accumulate, and the first few generated tests cement patterns that later tests reuse — patterns must be reviewable before they multiply across hundreds of tests.

The pipeline can terminate cleanly at the end of P4 — for runs that only need the Flow Map.

### Phases by input

Each phase activates only when its inputs exist. P1 runs when docs are pointed to. P2 runs when a target app is reachable. P3 runs when codebase access is granted. P4 always runs. P5 and P6 run when the user wants tests. This is how the system serves a range of starting states — from "I have a running app and no docs" to "I have only a PRD and no app yet" — without enumerating cases.

### Priority

Discovery proposes an initial Priority for each Flow; the interview (P4) corrects it. Test generation (P6) processes `high` before `medium` before `low`. This ensures high-value coverage lands first regardless of how many Flows the Flow Map ultimately contains — a sane property when even a simple UI yields a large Flow inventory.

### Provenance

Each Flow records which sources contributed to it. In P4, conflicting provenance is flagged for resolution and single-source provenance is flagged for confirmation. After P4, provenance is retained for traceability but does not drive behavior downstream.

## Inputs

The pipeline draws on four inputs: codebase, docs, app URL, and credentials. A single pattern governs all of them: **discover first → confirm if uncertain → ask if missing**. The confirmation gate is keyed to *risk of being wrong* — costlier mistakes get a confirmation step.

| Input | How it's discovered | Confirmation gate |
|---|---|---|
| Codebase | cwd | none |
| Docs | scan cwd for conventional markdown | none |
| App URL | infer from repo config, then probe | none (loud failure) |
| Credentials | scan `.env*` for likely test creds | always confirm before use |

### Codebase

Defaults to the cwd the agent was invoked in. No flag, no override. Monorepo or split-layout users provide additional scope conversationally. Read-only by default.

### Docs

Auto-discovered within the cwd: root markdown files (`README.md`, `ARCHITECTURE.md`, `CONTRIBUTING.md`, etc.) and the `docs/` directory if present. No autonomous fetching of external systems (Notion, Confluence, Google Docs).

The doc input set is **open during the run** — the user can hand over additional docs conversationally up until P4 closes the Flow Map. Auto-discovery doesn't need to be exhaustive; it needs to be good enough for P4's interview to surface what was missed.

### App URL

Discovered by reading the repo's dev configuration (`package.json` scripts, framework config like `next.config.js` / `vite.config.ts`) to infer the expected URL, then probing it. If the probe succeeds, the URL is used silently. If not, the agent asks conversationally just before P2 runs.

If no URL is offered, P2 is skipped — the Flow Map is built from docs + codebase only. The agent does not blind-probe common ports (e.g. `:3000`, `:5173`) — that risks picking up an unrelated app the user has running.

### Credentials

Scanned from `.env`, `.env.local`, `.env.test`, `.env.development` at session start, looking for variables whose names suggest test credentials (`TEST_*`, `E2E_*`, `DEV_*`, `PLAYWRIGHT_*`). The scan is announced ("checking `.env.local` for test creds") rather than silent.

Cred use is **always confirmed**, regardless of environment tolerance. When P2 first hits a login wall, the agent surfaces the discovered candidates: "I found these in `.env.local` — use them?" If multiple plausible sets exist, they're listed; the user picks. If none were found, the agent asks then.

This is the only input with an always-confirm gate. Wrong creds fail quietly and risk acting as an unintended identity; the other inputs fail loudly enough to self-correct.

### Timing

All discovery runs in parallel at session start, read-only, with no user-facing prompts. User confirmation is **lazy and contextual** — each input is confirmed (or asked for) at the moment the phase that needs it is about to run, with the surrounding context to make the decision well-grounded. A user with no running app never gets asked for creds or env tolerance.

### Scope

The user may narrow the pipeline's scope to a subset of the target app at any phase entry — "let's build tests for the user settings page," "only the checkout flow," "everything under `/admin`." Scope is a conversational input, not a flag. The agent interprets the request (with confirmation) into a concrete filter that threads through every phase:

- P1 ingests only docs relevant to the scoped section.
- P2 explores only the scoped section's URL surface.
- P3 analyzes only the scoped section's code.
- P4–P6 operate only on in-scope Flows.

**Capabilities are not filtered by scope.** If an in-scope Flow needs auth, the auth Capability is resolved regardless of whether the login Flow itself is in scope. Scope filters Flows; Capabilities follow Flows.

Scope is recorded in `docs/testing-strategy.md` as a session note, so future sessions know which parts of the app are deliberately uncovered. A subsequent session may declare a different scope; the agent surfaces the prior scope and asks how to proceed.

## Execution

### Form

The pipeline runs as an **agentic session in a terminal**, hosted in an agentic coding tool (e.g. Claude Code). Not a CLI with flags, not a web UI — the system is fundamentally conversational, and that shape is foreclosed by the conversational moments built into every phase (interview, confirmation, review-and-redirect).

A single entry-point skill kicks off the pipeline. Partial-run cases (e.g. regenerating tests against an existing Flow Map) get their own entry-points added as needed. Phases are not user-invocable individually — phase boundaries are internal mechanics, not user concepts.

### Internal structure

Each phase runs in the context most suited to it:

- **P1, P2, P3 — parallel sub-agents.** The triangulating discovery phases run with isolated contexts. Each produces candidate Flows with provenance, summarized back to the main session for reconciliation. This enforces the independence the design relies on: P1/P2/P3 cannot accidentally influence each other's outputs because they don't share context.
- **P4 — main session.** Reconciliation interview. Inherently conversational.
- **P5 — main session.** Capability strategy resolution. Conversational per Capability.
- **P6 — sub-agent per batch.** Each test-generation batch runs in an isolated sub-agent: takes the next batch of Flows plus the patterns established by previous batches, generates the tests, returns the new files plus a short summary of assumptions made. The main session sees `batch N done` plus the diff, not the generation transcript.

  **Batch shape.** Flows are grouped by shared Capability; priority orders the groups. A batch that *introduces* a new Capability is limited to a single Flow — that one Flow proves the Capability end-to-end before more Flows depend on it. Once a Capability is proven, subsequent batches that reuse it grow with review confidence (roughly 1 → 5–10 → 10–20), gated on the previous batch needing no structural correction. Growth follows Capability stability, not elapsed turns.

This keeps the main session's context proportional to interview turns plus batch summaries, not to app size.

**Sub-agents are off-the-shelf, never custom.** The system uses the host's stock agent types (e.g. `Explore` for codebase analysis, `general-purpose` for everything else) with detailed instructions in the entry-point skill's prompts. No custom agent definitions, no promotion path. The tool runs across many projects and has no portable home for custom agent definitions — keeping behavior in skill prompts keeps the system self-contained and shareable.

### Interaction

All conversational moments — input confirmation, P4 reconciliation, P5 strategy resolution, P6 batch review — happen on a single surface: the agentic chat. Style stays consistent across phases; only the content varies.

The pattern is **recommend-then-ask**: the agent does the analysis, presents a conclusion, and the user confirms or redirects. The user's effort scales with disagreement, not with the number of decisions.

**Every assumption and decision is surfaced to the user as it is made — even when the agent decides autonomously.** Silent decisions are not allowed; narrating the call gives the user a chance to correct. This shapes three behaviors:

- **Decide visibly** when the answer is clearly low-stakes and inferable. Agent announces, proceeds. User may interrupt.
- **Confirm** when the agent has a strong default but the user should have a chance to redirect.
- **Ask** when there's a real trade-off, or when the answer requires domain knowledge the agent lacks.

Decisions are paced **one at a time, inline at the moment of need.** No batched "I have 10 questions" moments. Filesystem checkpoints handle interruption; pacing doesn't have to.

Rationale is captured only for significant decisions — skipping a section, an unusual Capability strategy, a priority downgrade. The agent gently probes: "Worth noting why in `testing-strategy.md`?"

### Persistence and resumption

Every decision is written to a canonical artifact eagerly — not batched, not held in memory. There is no separate session-state file; **the project's documentation and test code are the source of truth for where things stand**.

| Artifact | Path | Filled during |
|---|---|---|
| Flow Map (Flows, Journeys, per-item rationale) | `docs/flow-map.md` | P1–P3 (candidate), P4 (finalized), P5/P6 (rationale fills in) |
| Cross-cutting coverage decisions | `docs/testing-strategy.md` | P4–P6 |
| Architectural decisions (rare) | `docs/adr/NNNN-*.md` | When the ADR bar is met |
| Capability code | `tests/fixtures/` (or Playwright convention) | P5 |
| Generated tests | `tests/` (or `e2e/`) | P6 |

The Flow Map is a single markdown file with structured sections. For projects with many Flows where a single file becomes unwieldy, the agent may split it.

**Resumption protocol.** A new session in a cwd that already contains these artifacts re-orients from disk:

1. Reads `docs/flow-map.md` and `docs/testing-strategy.md` to know what's been decided.
2. Scans `tests/` and `tests/fixtures/` to know what's been generated.
3. Diffs the on-disk state against expected state and surfaces hand-edits ("two new Flows in the Flow Map; should those go into the next batch?").
4. Confirms resumption with the user before continuing.

Hand-edits between sessions are treated as the new truth, not as state to be reconciled against bookkeeping. The agent never silently overrides them.

### Regeneration

Re-running the pipeline against an evolved app is not a separate mode — it's the resumption protocol applied to a moved target. The same entry point handles it; the agent detects the situation from the artifacts on disk.

1. **Detection.** Invoking the skill in a directory with `docs/flow-map.md` triggers re-discovery mode after user confirmation: "I see an existing Flow Map. Re-run discovery to find changes, or pick up from where we left off?"
2. **Optional baseline.** If a test suite already exists and scope hasn't changed, the agent runs it first. Failing tests are concrete evidence of what changed — a cheap signal that focuses the discovery work.
3. **Fresh discovery.** P1/P2/P3 produce new candidate Flows without conditioning on the existing Map.
4. **Delta reconciliation.** P4 reconciles only what's changed — additions, removals, modifications. Untouched Flows are confirmed-by-omission, keeping P4 short.
5. **User decisions persist.** Priorities, scope exclusions, Capability strategies carry across re-runs. The agent doesn't silently re-rank or re-include things; tension surfaces as a question.
6. **Tests update in place.** For a changed Flow, the agent updates the existing test rather than rewriting it — preserving any user hand-edits unrelated to the change. For an unchanged Flow, the test is untouched. For a removed Flow, the agent surfaces the removal and, on confirmation, deletes the test.

Re-runs scale with the size of the change, not the size of the app.

### Stack

The pipeline imposes no assumptions about the target project's stack. P3 **characterizes the project** before extracting candidate Flows — identifying language, framework conventions, and codebase patterns from the code itself — rather than applying a hardcoded pattern library. Any reasonably-conventional codebase is supported by virtue of the LLM reading it directly.

Target languages for generated test code include JavaScript, TypeScript, Python, C#, and Go. Playwright has official bindings for the first four; Go uses the established community binding.

**Playwright setup follows the project.** When P5/P6 begins:

1. Check whether the appropriate Playwright binding is already installed (`@playwright/test` in `package.json`, `pytest-playwright` in `requirements.txt` / `pyproject.toml`, `Microsoft.Playwright` in `.csproj`, etc.). If present, use it.
2. If not, offer to install the language-appropriate binding. User confirms before install runs.
3. If the user declines installing Playwright into their project, fall back to running tests via the language-appropriate **Playwright official container** (e.g. `mcr.microsoft.com/playwright` for JS/TS, `mcr.microsoft.com/playwright/python` for Python). Tests still live in the project under conventional paths; the container is just the runner.

Generated test files match the language's conventions: `*.spec.ts` / `*.spec.js`, `test_*.py`, `*Tests.cs`, etc.

## Coverage

The target is **happy paths + named Branches** for every Flow in the Map. The iterative MVP target is happy-paths only; Branches land in a subsequent iteration. The data model already supports Branches, so the upgrade is additive — no rework.

## Definition of done

Two scales, with distinct shapes.

### Per-Flow done

A Flow's test is done when all three hold:

- The test file exists in the right place for the project's language.
- The test is **useful** — it asserts the Flow's expected outcome, not just that the page loads.
- The test **passes** when run.

A test that fails on first run is a draft, not done. The agent investigates and fixes (selector mismatch, Capability misconfiguration, missed precondition) before moving to the next batch. If the failure is genuinely an app bug, the agent surfaces it and asks the user how to handle (skip, mark expected-fail, pause).

### Per-run done

The pipeline run is done **when the user decides**. There is no system-level "complete" — every legitimate stopping point is the user's call:

- After P4 (Flow Map only, no tests).
- After any P6 batch.
- After any priority tier.
- After full coverage of the Flow Map.

The agent prompts at natural thresholds (end of P4, end of each priority tier) so the user has a clear moment to call done. The user can also stop at any batch boundary, or invoke explicitly ("we're good here").

### On done

The agent does a brief consistency sweep:

- Confirms `docs/flow-map.md` reflects the Flow Map's actual state.
- Confirms `docs/testing-strategy.md` captures any cross-cutting decisions made this session.
- Emits a one-line session summary to chat: coverage by priority tier, untested Flow count.

No persistent "session-complete" marker on disk — the artifacts already tell the story.

## Operating constraints

### Environment tolerance

At session start (or just before P2 runs, if P2 is going to run), the user declares the target environment's tolerance:

- `throwaway` — agent may mutate freely
- `shared-dev` — agent avoids irreversible actions; destructive actions are classified and confirmed before execution
- `production` — refused. No override flag.

This declaration scales how aggressively P2 probes the app.
