# Workflow: Flow Map

Produces the **Flow Map** (written into the repo's docs location, default filename `ui-flow-map.md`) — a structured catalog of every user-facing behavior worth testing. Four phases: P1/P2/P3 triangulate in parallel; P4 reconciles.

This is the entry workflow when no Flow Map exists, or when the app has changed and a Flow Map needs re-discovery.

## Shape

- **P1 / P2 / P3 triangulate.** They run as competing sources of signal in parallel sub-agents, each producing candidate Flows tagged with `provenance`. Different sources see different things — docs describe *intended* flows, codebase reveals what is *actually built*, browser exploration shows what is *actually reachable*. The disagreements are often where the value is.
- **P4 reconciles.** The main session surfaces conflicts, confirms weak-provenance Flows, asks for Flows no source can see, and confirms Priority. At the end of P4, the Flow Map is stable.

The pipeline can terminate cleanly at the end of P4 — for runs that only need the Flow Map.

## Phase activation

Each phase activates only when its inputs exist:

- **P1** runs when docs are pointed to (auto-discovered or user-provided).
- **P2** runs when a target app is reachable.
- **P3** runs when codebase access is granted (the default — cwd).
- **P4** always runs.

See **[../Inputs.md](../Inputs.md)** for discovery details.

**A blocked phase is never a silent skip** — see **[../Principles.md](../Principles.md)**. For P2 specifically, the remedy menu is concrete: if the target app doesn't respond, surface the failure and offer "start the app / point me to a different URL / skip P2 for this run." Don't proceed to P4 until the user has chosen.

**Each discovery phase produces three things**, not just Flows:

- Candidate **Flows** — atomic, intent-oriented units.
- Candidate **Branches** — named error / edge paths surfaced by the source, attached to a parent Flow's step.
- Candidate **Journeys** — named compositions of Flows the source reveals.

All three are tagged with provenance and `status: discovered`.

## P1 — Documentation extraction

Sub-agent (`general-purpose`) reads root markdown (`README.md`, `ARCHITECTURE.md`, `CONTRIBUTING.md`) and the repo's docs location if present. Extracts:

- Flows from prose describing user actions.
- Branches from prose describing error states, validation, or failure modes ("if the email is already taken…").
- Journeys from prose describing end-to-end paths ("getting started", "full onboarding").

Tags each with `provenance: extracted from <file>` and `status: discovered`. Returns the candidate list.

The doc input set is **open during the run** — the user can hand over additional docs conversationally up until P4 closes the Flow Map.

## P2 — Browser exploration

Sub-agent (`general-purpose`) uses the `agent-browser` skill to exercise the live app. Discovers:

- Flows by navigating the app's reachable surface.
- Branches by hitting validation messages, error states, and failure responses while exploring.
- Journeys only when a multi-step path is obviously linear in the UI (e.g. a wizard).

Tags each with `provenance: discovered via browser exploration` and `status: discovered`.

Scaling: P2's aggressiveness is bounded by **environment tolerance** (see **[../Inputs.md](../Inputs.md)**). `throwaway` permits mutations; `shared-dev` avoids irreversible actions; `production` is refused.

## P3 — Codebase analysis

Sub-agent (`Explore`) **characterizes the project first** — language, framework, conventions — by reading the code itself. Then extracts:

- Flows from whatever the project's conventions reveal (routes, views, route handlers, templates).
- Branches from explicit failure paths in handlers (error responses, validation, guarded redirects).
- Journeys from composed sequences (multi-step wizards, signup → confirm → setup chains).

Tags each with `provenance: implied by <route/file>` and `status: discovered`.

P3 imposes no assumptions about the target stack — any reasonably-conventional codebase is supported by virtue of the LLM reading it directly.

**Record the project characterization** (language, framework, test layout conventions, app URL, env tolerance) in the repo's docs location — the Tests workflow reads it from there.

## P4 — Reconciliation interview

**Main session, conversational.** Walk the user through:

1. **Conflicts** — Flows where sources disagree. Resolve each.
2. **Weak provenance** — Flows only one source claims. Confirm or drop each.
3. **Gaps (Flows)** — ask for Flows no source can see (the ones only the user knows about).
4. **Branches** — for each confirmed Flow, walk its candidate Branches and ask for failure modes no source surfaced. A Flow with no branches is fine; a Flow with branches needs each one's `condition` and `expected_outcome` confirmed.
5. **Journeys** — confirm each candidate Journey (its Flow references must all exist and be `confirmed`); ask the user for Journeys no source can see. Drop any Journey with fewer than two referenced Flows.
6. **Priority** — confirm the proposed Priority per Flow; correct as needed.

Pace decisions one at a time, inline. See **[../Principles.md](../Principles.md)**.

**Mark each Flow's `status` as you go**: candidates start at `discovered`; each Flow flips to `confirmed` once its name, priority, and branches are settled. This is what enables P4 to span sessions.

**P4 may span multiple sessions** for large apps. When the interview is running long (~20 turns), propose pausing at the next Flow boundary, journal what's done, resume next session. See **[../Sessions.md](../Sessions.md)**.

**P4 is "complete" when no Flows remain with `status: discovered`.** At that point the Flow Map is stable. Ask the user: stop here (Flow Map only) or move to the **[Tests workflow](Tests.md)**?

## Regeneration mode

Re-running this workflow against an evolved app is not a separate mode — it's resumption applied to a moved target. The workflow handles it from artifacts on disk:

1. **Detection.** Invoking with an existing Flow Map triggers a stateful opener: "I see an existing Flow Map. Run the test suite first to see what's failing, or jump to re-discovery?"
2. **Optional baseline.** If a test suite exists and scope hasn't changed, run it first — failing tests are concrete evidence of what changed.
3. **Fresh discovery.** P1/P2/P3 produce new candidate Flows without conditioning on the existing Map.
4. **Delta reconciliation.** P4 reconciles only what's changed — additions, removals, modifications. Untouched Flows are confirmed-by-omission, keeping P4 short.
5. **User decisions persist.** Priorities, scope exclusions carry across re-runs.

After regeneration, the **[Tests workflow](Tests.md)** detects changed Flows and updates tests in place. Re-runs scale with the size of the change, not the size of the app.

## Persistence (this workflow)

| Artifact | Where | Filled during |
|---|---|---|
| Flow Map | Repo's docs location, `ui-flow-map.md` | P1–P3 (candidate), P4 (finalized) |
| Project characterization + scope + env tolerance | Repo's docs location | P3, P4 |
| Session journal | Repo's docs location | End of session |

## On done (this workflow)

- Confirm the Flow Map reflects actual state, with per-Flow `status` accurate.
- Confirm cross-cutting decisions (scope, codebase characterization, skip rationale) are captured in the repo's docs.
- **Append a dated entry to the session journal** — see **[../Sessions.md](../Sessions.md)** for the format.
- Emit a one-line session summary to chat.

If all Flows are `confirmed`, the obvious next step is the **[Tests workflow](Tests.md)**. Surface that explicitly.

## Coverage target

**Happy paths + named Branches** for every Flow in the Map. Branches discovered during P1/P2/P3 and confirmed in P4 are first-class — they are part of the Flow Map, not deferred work.
