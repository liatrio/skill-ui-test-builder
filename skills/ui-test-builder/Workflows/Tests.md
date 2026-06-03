# Workflow: Tests

Generates and maintains a Playwright test suite from an existing Flow Map. Two phases iterating as a loop. **Reentrant** — invoked once per batch (or per priority tier).

This is the workflow when a Flow Map exists and the user wants tests generated, updated, or extended. If no Flow Map exists, redirect to the **[FlowMap workflow](FlowMap.md)** first.

## Shape

**P5 then P6 iterate as a loop.** Each iteration: pick the next batch of Flows (by priority and shared Capability), resolve any new Capability the batch introduces (P5), generate the tests (P6), let the user review. Capabilities accumulate; the first few generated tests cement patterns that later tests reuse — patterns must be reviewable before they multiply.

## P5 — Capability resolution

**Main session.** Extract the Capability needs from the next batch by reading the `capabilities[]` and `preconditions` of its Flows. Also include any cross-cutting Capabilities the project has declared (e.g. a selector convention).

- If all the batch's Capabilities are already proven (helper / fixture code exists in the repo's test directory and passed in prior batches), skip P5 and go to P6.
- For each new Capability, **read its entry in the [Capabilities catalog](../Capabilities.md)** (if it's a catalog-named capability). The entry's "Default resolution strategies" seed the proposal — adapt them to the project's existing patterns. For novel capabilities (not in the catalog), reason from the Flow's needs directly.
- Propose a strategy per Capability; confirm with the user before generating helper code.
- Capability code lands in the repo's test directory, following the Playwright convention for the project's language.
- **Record the chosen strategy and rationale in the repo's docs location.** P6 reads these decisions from there — same source the human reads. There is no separate handoff channel.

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

### Per-Flow done

A Flow's test is done when all four hold:

- The test file exists in the right place for the project's conventions.
- The test is **useful** — it asserts the Flow's `expected_outcome`, not just that the page loads.
- The test **cleans up data it created** — if the Flow is tagged with `data cleanup` (or any equivalent capability), the test must run the teardown strategy P5 resolved. Verify by re-running the test against a clean baseline and confirming no record-count growth, or by inspection of the teardown code. A test that creates data and doesn't clean up is a draft, not done.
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
| Capability strategies + rationale | Repo's docs location | P5 |
| Session journal | Repo's docs location | End of session |
| Capability code | Repo's test directory | P5 |
| Generated tests | Repo's test directory | P6 |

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
