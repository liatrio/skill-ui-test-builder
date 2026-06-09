# Inputs

The pipeline draws on four inputs: **codebase, docs, app URL, and credentials**, plus the optional inputs **scope** and **environment tolerance**.

Both workflows share this input model. The **FlowMap** workflow discovers and confirms all of these (writing scope, app URL, env tolerance into the repo's existing docs location); the **Tests** workflow inherits them from there and re-confirms credentials each session.

## The single pattern

**Discover first → confirm if uncertain → ask if missing.**

The confirmation gate is keyed to *risk of being wrong* — costlier mistakes get a confirmation step.

| Input | How it's discovered | Confirmation gate |
|---|---|---|
| Codebase | cwd | none |
| Docs | scan cwd for conventional markdown | none |
| App URL | infer from repo config, then probe | none (loud failure) |
| Credentials | scan `.env*` for likely test creds | **always confirm before use** |

## Timing

- **All discovery runs in parallel at session start**, read-only, with no user-facing prompts.
- **User confirmation is lazy and contextual** — each input is confirmed (or asked for) at the moment the phase that needs it is about to run, with the surrounding context to make the decision well-grounded.
- A user with no running app never gets asked for creds or env tolerance.

## Codebase

- Defaults to the **cwd the agent was invoked in**. No flag, no override.
- Monorepo or split-layout users provide additional scope **conversationally**.
- **Read-only by default.**

## Docs

- Auto-discovered within the cwd: root markdown files (`README.md`, `ARCHITECTURE.md`, `CONTRIBUTING.md`, etc.) and the `docs/` directory if present.
- **No autonomous fetching of external systems** (Notion, Confluence, Google Docs).
- The doc input set is **open during the run** — the user can hand over additional docs conversationally up until reconcile closes the Flow Map.
- Auto-discovery doesn't need to be exhaustive; it needs to be good enough for reconcile's interview to surface what was missed.

## App URL

- Discovered by reading the repo's dev configuration (`package.json` scripts, framework config like `next.config.js` / `vite.config.ts`) to infer the expected URL, then probing it.
- If the probe succeeds, the URL is used silently.
- If not, the agent asks conversationally just before browser runs.
- **If no URL is offered, browser is skipped** — the Flow Map is built from docs + codebase only.
- **Do not blind-probe common ports** (e.g. `:3000`, `:5173`) — that risks picking up an unrelated app the user has running.

## Credentials

- Scanned from `.env`, `.env.local`, `.env.test`, `.env.development` at session start, looking for variables whose names suggest test credentials (`TEST_*`, `E2E_*`, `DEV_*`, `PLAYWRIGHT_*`).
- **The scan is announced** ("checking `.env.local` for test creds") rather than silent.
- **Cred use is always confirmed**, regardless of environment tolerance. When browser first hits a login wall, surface the discovered candidates: "I found these in `.env.local` — use them?"
- If multiple plausible sets exist, list them; the user picks.
- If none were found, ask then.

Why the always-confirm gate: wrong creds fail quietly and risk acting as an unintended identity; the other inputs fail loudly enough to self-correct.

## Scope

The user may narrow the pipeline's scope to a subset of the target app **at any phase entry** — "let's build tests for the user settings page," "only the checkout flow," "everything under `/admin`." Scope is a **conversational input, not a flag**.

The agent interprets the request (with confirmation) into a concrete filter that threads through every phase:

- **docs** ingests only docs relevant to the scoped section.
- **browser** explores only the scoped section's URL surface.
- **code** analyzes only the scoped section's code.
- **reconcile–generate** operate only on in-scope Flows.

**Capabilities are not filtered by scope.** If an in-scope Flow needs auth, the auth Capability is resolved regardless of whether the login Flow itself is in scope. Scope filters Flows; Capabilities follow Flows.

Scope is recorded in the repo's docs location as a session note, so future sessions know which parts of the app are deliberately uncovered. A subsequent session may declare a different scope; surface the prior scope and ask how to proceed.

## Environment tolerance

At session start (or just before browser runs, if browser is going to run), have the user declare the target environment's tolerance:

- `throwaway` — agent may mutate freely.
- `shared-dev` — agent avoids irreversible actions; destructive actions are classified and confirmed before execution.
- `production` — **refused. No override flag.**

This declaration scales how aggressively browser probes the app.
