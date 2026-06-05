---
name: ui-test-builder
description: Bootstrap and maintain Playwright UI test coverage for a web app. Triangulates docs, codebase, and live-app exploration into a Flow Map (structured catalog of user behaviors worth testing), then generates Playwright tests from it batch by batch. Use when the user wants to add UI tests, map out their app's flows for testing, or update tests against an evolved app. Runs across many sessions over many days — eager persistence to the Flow Map, the repo's docs location, and the repo's test directory.
---

# UI Test Builder

Bootstraps and maintains UI test coverage by producing a **Flow Map** — a structured catalog of every user-facing behavior worth testing — and then generating a Playwright test suite from it.

## When to use

- The user wants to add UI test coverage to an app that lacks it.
- The user wants only a Flow Map (no tests yet).
- The user wants to regenerate tests against an app that has evolved.
- The user wants help understanding what flows their app even has.

## Choosing a workflow

This skill exposes two workflows. Detect the state of the repo and route:

| Repo state | User intent | Workflow |
|---|---|---|
| No Flow Map | Any | **[FlowMap](Workflows/FlowMap.md)** — discover + reconcile (P1–P4) |
| Flow Map exists, tests incomplete | Continue building tests | **[Tests](Workflows/Tests.md)** — capability resolution + test generation (P5–P6) |
| Flow Map exists, app has changed | Update | **[FlowMap](Workflows/FlowMap.md)** in regeneration mode, then **[Tests](Workflows/Tests.md)** |

The user invokes this skill once. The agent reads the repo state, opens with a stateful recap (see **[Sessions.md](Sessions.md)**), and routes to the right workflow. If state is ambiguous, ask — recommend-then-ask.

## Core principles

- **The Flow Map is the coverage definition.** Every Flow in the Map gets a test; nothing outside it does.
- **Triangulate, don't trust one source.** Docs, codebase, and browser exploration each see different things. Disagreements are often where the value is.
- **Conversational, not CLI.** No flags. Decisions are made inline.
- **Eager persistence.** Every decision lands in a canonical artifact as it's made — there is no session-state file.

For the interaction style (recommend-then-ask, surface every decision, pacing, rationale capture), see **[Principles.md](Principles.md)**.

## Terminology

- **User Flow** — atomic, intent-oriented unit (a single user goal). Described in intent terms, never UI/selector terms. _Avoid_: test case, scenario, user story, journey.
- **Branch** — named error/edge path attached to a step of a parent Flow. _Avoid_: variant, alternate path, error case.
- **Journey** — named composition of Flows for a higher-level goal. _Avoid_: workflow, sequence.
- **Capability** — shared prerequisite implemented as code (auth, data cleanup, fixtures, flags). Tagged on Flows during discovery against the [Capabilities catalog](Capabilities.md), resolved as a strategy in P5. _Avoid_: dependency, helper, prerequisite.
- **Priority** — `high` | `medium` | `low`.
- **Provenance** — sources that contributed a Flow.
- **Status** — per-Flow workflow marker: `discovered` → `confirmed` → `tested` | `skipped`.

See **[DataModel.md](DataModel.md)** for full field definitions.

## Persistence

The skill defines the **Flow Map's shape** but not the surrounding doc layout. The target repo's existing documentation conventions — where docs live (root markdown, `docs/`, `wiki/`, etc.), how they're styled, what filenames are conventional — are surfaced as a side-effect of P1 (which reads existing docs) and P2/P3 (which read the running app and codebase). Use what's discovered: write all decisions into the repo's docs location in whatever style the repo already uses.

The Flow Map is the one artifact whose name is canonical (default `ui-flow-map.md`); cross-cutting decisions, characterization, scope, and the session journal land alongside the repo's other docs as project-shaped prose. If a repo has no documentation convention yet, propose one and confirm with the user before writing.

| Artifact | Where |
|---|---|
| Flow Map | Repo's docs location, `ui-flow-map.md` |
| Cross-cutting decisions (scope, characterization, capability strategies, skip rationale) | Repo's docs location, conventional filename |
| Session journal | Repo's docs location, conventional filename |
| App-testability suggestions | Repo's docs location, `app-testability-suggestions.md` |
| Capability code | Repo's test directory (Playwright convention for the project's language) |
| Generated tests | Repo's test directory |

**The skill does not modify the app under test.** When the skill hits a wall that is an app-side problem (a resource that can't be deleted, missing `data-testid` conventions, no programmatic state reset, etc.), it captures the issue as an entry in `app-testability-suggestions.md` rather than working around it in test code. The suggestions doc is a punch list for the app team — not a deliverable this skill implements.

The project's docs and test code are the source of truth — no session-state file. Hand-edits between sessions are the new truth; the agent reads artifacts fresh at session start and adapts.

## Inputs

Discover first → confirm if uncertain → ask if missing. See **[Inputs.md](Inputs.md)** for the full discovery matrix, scope handling, and environment tolerance.

## Multi-session reality

A run of this pipeline spans many sessions across many days. Each workflow opens with a stateful recap from the session journal, marks Flow `status` as it goes, and journals a dated entry on close. See **[Sessions.md](Sessions.md)**.
