# Workflow: Tests

Generates and maintains a Playwright test suite from an existing Flow Map. Two phases iterating as a loop. **Reentrant** — invoked once per batch (or per priority tier).

This is the workflow when a Flow Map exists and the user wants tests generated, updated, or extended. If no Flow Map exists, redirect to the **[FlowMap workflow](FlowMap.md)** first.

## Shape

**P5 then P6 iterate as a loop.** Each iteration: pick the next batch of Flows (by priority and shared Capability), resolve any new Capability the batch introduces (P5), generate the tests (P6), let the user review. Capabilities accumulate; the first few generated tests cement patterns that later tests reuse — patterns must be reviewable before they multiply.

## P5 — Capability resolution

**Main session.** Extract the Capability needs from the next batch by reading the `capabilities[]` and `preconditions` of its Flows. Also include any cross-cutting Capabilities the project has declared (e.g. a selector convention).

- If all the batch's Capabilities are already proven (helper / fixture code exists in the repo's test directory and passed in prior batches), skip P5 and go to P6.
- For each new Capability, **read its entry in the [Capabilities catalog](../Capabilities.md)** (if it's a catalog-named capability). The entry's "Default resolution strategies" seed the proposal — adapt them to the project's existing patterns. For novel capabilities (not in the catalog), reason from the Flow's needs directly.
- Capability code lands in the repo's test directory, following the Playwright convention for the project's language.
- **Record the chosen strategy and rationale in the repo's docs location** (`ui-testing-strategy.md`). P6 reads these decisions from there — same source the human reads. There is no separate handoff channel.
- **The strategy doc is created in P5, not earlier.** Append one entry per capability as each is resolved. Do not pre-scaffold the doc upstream of P5 with placeholder rows tied to Flow IDs — P4 may renumber Flows during reconciliation, leaving stale rows that later edits can't match. If you need to surface "strategies are coming" before P5, do it in chat, not in a file.

### Qualification check

Before proposing a strategy, re-check the capability against the qualification rule in [../DataModel.md](../DataModel.md): code-shaped *and* shared across 2+ Flows (or a project-wide convention). If a capability tagged in P4 fails the bar — e.g. only one Flow ended up depending on it and it isn't a project-wide convention — drop the capability and fold the setup into that Flow's test. Note the drop and rationale in the repo's docs.

### Conversational design before implementation

Each new Capability is designed conversationally *before* any helper code is written. Per Capability, present:

- **What this capability does** — one line.
- **Which Flows depend on it** — count plus one or two exemplar Flow names.
- **Proposed strategy** — high-level approach (e.g. "API-based login, reuse `storageState` across tests"). No code, no file paths, no fixture signatures yet.

Then ask the user for redirects. Keep the discussion high-level — implementation details are for the code, not the chat. Only after the user confirms does P5 write the helper.

**One Capability per turn**, per the pacing rule in [../Principles.md](../Principles.md). Do not batch "here are four capabilities, sign off on all of them" — present one, get the confirmation, implement, move to the next.

**Data cleanup is a Capability like any other.** When the batch contains a Flow tagged `data cleanup`, P5 resolves a teardown strategy (UI-driven delete, API-driven delete, DB rollback, accept-leakage with rationale) before P6 generates the test. P6's generated test must satisfy that strategy — see "Per-Flow done" below.

**Capabilities are not filtered by scope.** If an in-scope Flow needs auth, the auth Capability is resolved regardless of whether the login Flow itself is in scope. Scope filters Flows; Capabilities follow Flows.

## P6 — Test generation

**Sub-agent per batch.** Each batch sub-agent (`general-purpose`) is pointed at:

- The Flows in the batch (with their full data: steps, expected_outcome, branches, `capabilities[]`).
- The repo's docs location — capability strategies, project characterization, and any selector/style conventions recorded during P1–P5 live there.
- The repo's existing test directory and prior test files — the patterns established by previous batches are read directly from the code, not re-described.

**The sub-agent must satisfy every capability tagged on each Flow.** For Flows tagged `data cleanup`, the generated test must include teardown matching the strategy P5 resolved (typically an `afterEach` / `afterAll` hook or a fixture wrapping create+delete). Tests that create data without cleanup are drafts, not done — see Per-Flow done below.

It returns: the new test files plus a short summary of assumptions made. The main session sees `batch N done` plus the diff, **not** the generation transcript. This keeps the main session's context proportional to capability-resolution turns + batch summaries, not to app size.

### Batch shape

- Flows are grouped by **shared Capability**.
- **Priority orders the groups** — `high` before `medium` before `low`.
- A batch that **introduces a new Capability is limited to a single Flow** — that one Flow proves the Capability end-to-end before more Flows depend on it.
- Once a Capability is proven, subsequent batches that reuse it grow with review confidence: roughly **1 → 5–10 → 10–20**, gated on the previous batch needing no structural correction.
- **Growth follows Capability stability, not elapsed turns.**

### Execution constraint

Per-Flow done (below) requires running the test in-session. **The skill never executes tests against production**, regardless of what is configured — `production` is refused upstream as an environment tolerance (see [../Inputs.md](../Inputs.md)), and P6's runner inherits that refusal. If the configured app URL resolves to a production environment mid-session, refuse and surface; do not run.

This is a constraint on the skill's own execution, not on the generated tests. The tests themselves are portable artifacts — the user may run them against any environment, including production, outside this skill (smoke checks, post-deploy verification, etc.).

### Suite baseline (session start)

On first entry to the Tests workflow in a session, if a test suite already exists, run it once to capture the **baseline** — the set of tests passing and failing *before* this session writes anything. Surface the result and recommend-then-ask:

> "5 tests already fail before this session starts. Recommend: leave them for now and only block on regressions this session introduces. Address them, ignore, or pause?"

Default to ignore — pre-existing failures are out of scope unless the user pulls them in. Record the baseline (test names + pass/fail) in the repo's docs alongside the capability strategies; later batches read it from there.

### Batch-close suite run

At the end of every batch (after P6 generates the batch's tests and per-Flow done is satisfied for each), **run the full test suite** — not just the new tests — and surface the runner output in chat as evidence. The gate is:

- **No regressions** (no previously-passing test now fails) → batch passes; Flows in the batch flip to `tested`.
- **Regressions present** → batch is a draft. Investigate and fix the regression before any Flow in the batch flips to `tested`. Common causes: shared state between tests, cleanup-order coupling, a new Capability's helper interfering with existing tests.
- **Pre-existing failures stay visible** in the report every batch, but do not block. The user can pull any in for focus.

The full-suite run is non-negotiable — running only the batch's tests masks cross-test interactions that are exactly what an integration suite is supposed to catch.

### Per-Flow done

A Flow's test is done when all four hold:

- The test file exists in the right place for the project's conventions.
- The test is **useful** — it asserts the Flow's `expected_outcome`, not just that the page loads.
- **Every Capability tagged on the Flow is codified and referenced.** Verified by *code inspection*, not test execution:
  - For each tagged Capability, a helper / fixture / shared module exists in the test directory that implements the strategy P5 resolved.
  - The Flow's test file actually invokes it — imports the helper, declares the fixture, calls the hook. A test that depends on a Capability but does not reference its code is a draft, not done.
  - **Exception: `accept-leakage` strategies.** When P5 resolved a Capability as "accept leakage" (e.g. data cleanup is impossible because the app has no delete path), there is no helper to reference. The rationale lives in the docs, and the gap is recorded in the app-testability suggestions doc — see [Persistence](#persistence-this-workflow). The test is still done; the *app* has a known limitation.
- The test **passes** when run.

A test that fails on first run is a **draft, not done** — investigate in-session (selector mismatch, Capability misconfiguration, missed precondition, teardown error) and fix before moving on. The Flow's `status` stays `confirmed` until the test passes, at which point it flips to `tested`. If the failure is genuinely an app bug, surface it and ask the user how to handle: `skipped` with rationale, leave `confirmed` pending app fix, or pause.

A batch that runs 3+ times in one session is a signal to propose a session break. See **[../Sessions.md](../Sessions.md)**.

## Project conventions

This skill is language- and framework-agnostic. The codebase characterization done in the FlowMap workflow (recorded in the repo's docs location) tells this workflow what conventions the project follows — language, test directory layout, file naming, Playwright binding, runner setup.

Test directory layout, file naming, and the runner invocation are project decisions. If a project lacks an established convention, propose one in P5 and record the decision in the repo's docs. P6 reads it from there.

## Playwright setup

Playwright setup is resolved **on first entry to this workflow**, before P5 generates any helper code. Run it once and record the outcome in the repo's docs location alongside the project characterization — subsequent sessions read it from there.

**Step 1 — detect.** Check the project's manifest for the language-appropriate binding:

| Language | Binding | Where to look |
|---|---|---|
| JS / TS | `@playwright/test` | `package.json` |
| Python | `pytest-playwright` | `requirements.txt`, `pyproject.toml` |
| C# | `Microsoft.Playwright` | `*.csproj` |
| Go | `playwright-community/playwright-go` | `go.mod` |

If the binding is present, use it. Record the decision and continue to P5.

**Step 2 — offer to install.** If no binding is present, propose installing the language-appropriate one (recommend-then-ask). The agent does not install without confirmation. On confirmation, run the language-appropriate install (`npm i -D @playwright/test && npx playwright install`, `pip install pytest-playwright && playwright install`, etc.), record the choice, continue.

**Step 3 — Docker fallback.** If the user declines installing Playwright into their project, fall back to the official Playwright container as the runner:

| Language | Image |
|---|---|
| JS / TS | `mcr.microsoft.com/playwright` |
| Python | `mcr.microsoft.com/playwright/python` |
| .NET | `mcr.microsoft.com/playwright/dotnet` |
| Java | `mcr.microsoft.com/playwright/java` |

Tests still live in the project under conventional paths; only the runner is containerized. Record the invocation (mount path, image tag, command) in the repo's docs location so P6's per-Flow "passes when run" check uses the same runner each session.

**No binding available for the project's language.** If none of the above fits (an unsupported language, or a Go project where the community binding isn't acceptable), surface the gap and ask the user how to proceed — propose a different language for the test code, propose the Docker fallback with a thin shell wrapper, or pause.

## Updates after Flow Map regeneration

When the Flow Map has been regenerated, this workflow detects changed Flows and acts accordingly:

- **Changed Flow** (status reset to `discovered` then re-confirmed) — update the existing test rather than rewriting it, preserving user hand-edits unrelated to the change.
- **Unchanged Flow** — test is untouched.
- **Removed Flow** — surface the removal and, on confirmation, delete the test.

Re-runs scale with the size of the change, not the size of the app.

## Persistence (this workflow)

| Artifact | Where | Filled during |
|---|---|---|
| Flow Map (`status` updates) | Repo's docs location | P5/P6 |
| Capability strategies + rationale | Repo's docs location, `ui-testing-strategy.md` | P5 (one entry per capability, as resolved) |
| App-testability suggestions | Repo's docs location, `app-testability-suggestions.md` | P5/P6 (on accept-leakage, brittle selectors, missing reset paths, etc.) |
| Session journal | Repo's docs location | End of session |
| Capability code | Repo's test directory | P5 |
| Generated tests | Repo's test directory | P6 |

### When to append an app-testability suggestion

Every time the skill works around an app-side limitation instead of through it, append an entry to `app-testability-suggestions.md`. Triggers include:

- P5 resolved a Capability as `accept-leakage` because the app has no delete / reset path.
- Selectors are brittle because the app lacks a `data-testid` (or equivalent) convention.
- A Flow can't be exercised because the app has no programmatic way to reach a precondition state.
- Anything else that would make the tests simpler, more reliable, or more honest if the app were changed.

Each entry: one-line description, the Flow(s) affected, and the concrete app change that would resolve it. The doc is read by the app team; the skill never modifies the app to "fix" what's in it.

## On done (this workflow)

This workflow is **reentrant**. "Done" is per session, not per "run" — there is no overall completion until every in-scope Flow has `status: tested` (or `skipped`).

Natural session-end thresholds:

- After any batch.
- After a priority tier (`high` complete; pause before `medium`).
- After full coverage of the in-scope Flow Map.

Brief consistency sweep on close:

- Confirm per-Flow `status` in the Flow Map is accurate.
- Confirm cross-cutting decisions made this session are captured in the repo's docs.
- **Append a dated entry to the session journal** — see **[../Sessions.md](../Sessions.md)** for the format.
- Emit a one-line session summary to chat: coverage by priority tier, untested Flow count.

## Coverage target

**Happy paths + named Branches** for every Flow in the Map. Each Branch generates its own `test()` block — failures point at a specific branch and tests stay independent.
