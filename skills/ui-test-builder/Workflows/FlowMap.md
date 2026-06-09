# Workflow: Flow Map

Produces the **Flow Map** (written into the repo's docs location, default filename `ui-flow-map.md`) — a structured catalog of every user-facing behavior worth testing. Four phases: docs/browser/code triangulate in parallel; reconcile resolves disagreements.

This is the entry workflow when no Flow Map exists, or when the app has changed and a Flow Map needs re-discovery.

## Shape

- **docs / browser / code triangulate.** They run as competing sources of signal in parallel sub-agents, each producing candidate Flows tagged with `provenance`. Different sources see different things — docs describe *intended* flows, codebase reveals what is *actually built*, browser exploration shows what is *actually reachable*. The disagreements are often where the value is.
- **reconcile is the conversational pass.** The main session surfaces conflicts, confirms weak-provenance Flows, and asks for Flows no source can see. At the end of reconcile, the Flow Map is stable.

The pipeline can terminate cleanly at the end of reconcile — for runs that only need the Flow Map.

## Phase activation

Each phase activates only when its inputs exist:

- **docs** runs when docs are pointed to (auto-discovered or user-provided).
- **browser** runs when a target app is reachable.
- **code** runs when codebase access is granted (the default — cwd).
- **reconcile** always runs.

See **[../Inputs.md](../Inputs.md)** for discovery details.

**A blocked phase is never a silent skip** — see the interaction style in **[../SKILL.md](../SKILL.md)**. For browser specifically, the remedy menu is concrete: if the target app doesn't respond, surface the failure and offer "start the app / point me to a different URL / skip browser for this run." Don't proceed to reconcile until the user has chosen.

**Each discovery phase produces three things**, not just Flows:

- Candidate **Flows** — atomic, intent-oriented units.
- Candidate **Branches** — named error / edge paths surfaced by the source, attached to a parent Flow's step.
- Candidate **Journeys** — named compositions of Flows the source reveals.

All three are tagged with provenance and `status: discovered`.

**Each phase also tags `capabilities` on its candidate Flows.** Consult the **[Capabilities catalog](../Capabilities.md)** — each entry lists signals to match against (per phase). Add catalog-named capabilities to the Flow's `capabilities[]`. Add novel capabilities (not in the catalog) using descriptive names. The reconcile phase handles capability tagging like any other field.

## docs — Documentation extraction

Sub-agent (`general-purpose`) reads root markdown (`README.md`, `ARCHITECTURE.md`, `CONTRIBUTING.md`) and the repo's docs location if present. Extracts:

- Flows from prose describing user actions.
- Branches from prose describing error states, validation, or failure modes ("if the email is already taken…").
- Journeys from prose describing end-to-end paths ("getting started", "full onboarding").
- **Capabilities** per Flow, consulting the [Capabilities catalog](../Capabilities.md) for what counts (e.g. doc says "create a new pet" → tag `data cleanup`; "you'll need to log in" → tag `authentication`). Add novel capabilities the docs reveal that the catalog doesn't name.

Tags each with `provenance: extracted from <file>` and `status: discovered`. Returns the candidate list.

The doc input set is **open during the run** — the user can hand over additional docs conversationally up until reconcile closes the Flow Map.

## browser — Browser exploration

Sub-agent (`general-purpose`) uses the `agent-browser` skill to exercise the live app. Discovers:

- Flows by navigating the app's reachable surface.
- Branches by hitting validation messages, error states, and failure responses while exploring.
- Journeys only when a multi-step path is obviously linear in the UI (e.g. a wizard).
- **Capabilities** per Flow, consulting the [Capabilities catalog](../Capabilities.md) for what counts (e.g. login wall → `authentication`; form that creates a record visible after reload → `data cleanup`; mobile-specific UI at narrow widths → `viewport / responsive`). Add novel capabilities exploration reveals that the catalog doesn't name.

Tags each with `provenance: discovered via browser exploration` and `status: discovered`.

Scaling: the browser phase's aggressiveness is bounded by **environment tolerance** (see **[../Inputs.md](../Inputs.md)**). `throwaway` permits mutations; `shared-dev` avoids irreversible actions; `production` is refused.

### Cleanup during browser exploration

Exploration commonly creates persistent data (registering users, adding records, submitting forms). Leaked exploration data pollutes the target app and confuses later sessions. The browser phase cleans up best-effort, immediately, with a manifest:

- **Disposable prefix.** Anything created during exploration uses a recognizable prefix: `probe-<timestamp>` (e.g. `probe-1717420800`). This makes leaked records identifiable for manual cleanup.
- **Immediate cleanup.** After exercising a create-style Flow, the phase attempts to delete the record it just created via the app's own UI (or API if the agent observed one). Cleaning up immediately tests the delete flow as a side effect and keeps the app clean as exploration progresses.
- **Manifest.** Every intentional create-action is appended to a `browser-exploration-manifest.md` in the repo's docs location. Each entry records: identifier created, the Flow that created it, whether cleanup succeeded. Items that couldn't be cleaned up remain in the manifest with a note so the user can clean manually or wire them into a resolve cleanup strategy later.
- **Don't block on cleanup.** If the delete UI is broken or absent, log the leak to the manifest and continue exploration. Leaked records are surfaced in reconcile as part of capability tagging — the Flow that created them gets `data cleanup` tagged.

The phase cannot know with certainty what is "persistent" — backend visibility is opaque. The above is a best-effort, not a guarantee. Records that *might* be persistent are treated as if they were.

## code — Codebase analysis

Sub-agent (`Explore`) **characterizes the project first** — language, framework, conventions — by reading the code itself. Then extracts:

- Flows from whatever the project's conventions reveal (routes, views, route handlers, templates).
- Branches from explicit failure paths in handlers (error responses, validation, guarded redirects).
- Journeys from composed sequences (multi-step wizards, signup → confirm → setup chains).
- **Capabilities** per Flow, consulting the [Capabilities catalog](../Capabilities.md) for what counts (e.g. POST handler writing to DB → `data cleanup`; auth middleware → `authentication`; WebSocket handler → `real-time updates`; feature-flag library → `feature flags`). Add novel capabilities the code reveals that the catalog doesn't name.

Tags each with `provenance: implied by <route/file>` and `status: discovered`.

The code phase imposes no assumptions about the target stack — any reasonably-conventional codebase is supported by virtue of the LLM reading it directly.

**Record the project characterization** (language, framework, test layout conventions, app URL, env tolerance) in the repo's docs location — the Tests workflow reads it from there.

## reconcile — Reconciliation interview

**Main session, conversational.** The conversation drives changes against an artifact the user can read in real time.

### Flow Map entry shape (illustrative)

The Flow Map is markdown for humans first. Adapt to the project's docs style, but every Flow entry carries the full set of fields. Example fragment:

```markdown
### Sign up with email

- **Status:** `confirmed`
- **Provenance:** extracted from README; discovered via browser exploration
- **Preconditions:** none
- **Capabilities:** `data cleanup`, `email / notification verification`
- **Steps:**
  1. Navigate to `/signup`
  2. Enter email
  3. Enter password (twice)
  4. Submit form
- **Expected outcome:** redirected to `/welcome`; verification email sent.
- **Branches:**
  - **Email already taken** *(attached to step 4)* — submitting with an existing email — expected: form rejects with "email in use" error, stays on `/signup`.
  - **Password mismatch** *(attached to step 3)* — passwords don't match — expected: inline validation error, submit disabled.

### Journey: Full onboarding
Composes: `Sign up with email` → `Verify email` → `Create first project`.
```

Steps are intent-level ("Enter email"), never selector-level ("click `#email-input`"). Branches co-locate with the parent Flow in the Map but generate their own `test()` blocks downstream. Journeys reference Flows by name and have no steps of their own.

### Write the draft Flow Map first

Before any conversational turn, **merge docs/browser/code candidates into `ui-flow-map.md` as a draft**. Every candidate Flow lands in the file with full fields populated. This is the user's review surface — the chat is for decisions, not for re-presenting the data.

Mark each Flow's initial status based on confidence:

- `confirmed` — all three phases agreed *and* (in regeneration mode) a passing test already exists.
- `discovered` — everything else, including weak-provenance, conflicts, and brand-new findings.

Open the conversation with a **one-paragraph summary**, not tables:

> "Wrote 24 flows to `docs/ui-flow-map.md` — 18 already covered by passing tests, 4 are new since the last run, 2 have conflicts that need your call. Walking through new flows and conflicts below; the file has the full detail."

Do not paste flow tables into chat. The artifact is the table.

### Walk decisions in this order

**1. New flows first** — these are the primary value of the run.

For Flows that are new (no prior coverage, or no prior Flow Map entry in regeneration mode), batch them into a single proposal turn:

- Treat each as **in scope by default** — do not ask "is this relevant?". The user redirects with "drop that one" if they disagree.
- Present the new Flows as a compact list in chat — Flow name + one-line intent — and ask a single question: "any to drop, rename, or flag for special handling?"
- The user replies with adjustments referencing flows by name (e.g. "drop 'Audit log view'; rename 'Sign-up' to 'Register account'") or confirms as-is.
- Apply the edits, flip each in-scope new Flow's status to `confirmed`, and update `ui-flow-map.md` inline.

This batched proposal is the only step in reconcile that resolves multiple Flows in one turn. Other decisions (conflicts, branches, capability strategies) pace one at a time per the interaction style in [../SKILL.md](../SKILL.md) because each answer can shape the next question; scope decisions on new flows don't fork each other, so a single question is enough.

**2. Conflicts that affect test behavior.**

A conflict is "test-relevant" if resolving it changes what a Playwright test asserts on. Examples of test-relevant conflicts:

- "Submitting an empty required field — does the form reject (validation error visible) or accept (success state)?"
- "After delete — does the user see a confirmation step first, or is delete immediate?"
- "Past-date scheduling — accepted or rejected?"

Examples of **not** test-relevant (do not surface for discussion):

- GET vs POST routing for an endpoint
- Controller/handler file paths
- HTTP status codes when the user-visible UI is identical
- Internal redirect chains that resolve to the same destination

For each test-relevant conflict, frame the question around **expected user-visible behavior**, not "which phase is right":

> "When the user submits the visit form without selecting a vet, what should happen? (a) form rejects with a 'vet required' error, (b) form submits successfully. code+docs say (a); browser observed (b). Recommendation: (a)."

After the user decides, update the Flow in `ui-flow-map.md` and flip status to `confirmed`.

**3. Filtered conflicts — list-only.**

Mention any conflicts that were filtered out as not test-relevant so the user is aware and can pull any in for discussion:

> "Also filtered out (not test-relevant — say if you want any of these): GET vs POST on `/delete`, redirect status code on logout, controller path for the search endpoint."

Do not walk through these one by one. They are listed for transparency, not for decisions.

**4. Weak provenance** — Flows only one source claims.

Surface each, recommend confirm or drop based on plausibility. Update status as the user decides.

**5. Branches** — for each confirmed Flow with candidate Branches, walk them and ask for failure modes no source surfaced. A Flow with no branches is fine; a Flow with branches needs each one's `condition` and `expected_outcome` confirmed.

**6. Journeys** — confirm each candidate Journey (its Flow references must all exist and be `confirmed`); ask the user for Journeys no source can see. Drop any Journey with fewer than two referenced Flows.

**7. Gaps (Flows)** — final pass: ask for Flows no source could see (the ones only the user knows about).

**8. Capabilities review** — two parts: a catalog sweep, then the aggregate review.

**8a. Catalog sweep.** Walk every entry in the [Capabilities catalog](../Capabilities.md) and check whether it was tagged on any confirmed Flow. For each *untagged* entry, evaluate whether it plausibly applies — either project-wide (e.g. `selector conventions`, `accessibility scans`) or to specific Flows whose signals were missed during docs/browser/code. Surface findings as a list of proposals in a single turn:

> "Catalog entries not tagged but may apply: `selector conventions` (no `data-testid` attrs in the app — proposing project-wide), `time / clock control` (`view upcoming visits` shows relative dates). Pull any in, or skip?"

The user replies with which to adopt; apply tags and resolution scopes inline.

**8b. Aggregate review.** Surface the final `capabilities` set across all confirmed Flows as a structured summary. For each capability, show:

- **Name**
- **What it is** — one line
- **Flow count** — how many confirmed Flows are tagged with it (or "project-wide" when not Flow-scoped)

Ask the user to flag any that are misapplied or missing. Do not walk per-Flow — capabilities are reconciled in aggregate. This step runs before the Flow Map workflow closes and before the Tests workflow begins; a bare name list is not enough to evaluate against.

**Apply the qualification check.** Per [../Capabilities.md](../Capabilities.md), a Capability must be code-shaped *and* shared across 2+ Flows (or a project-wide convention). Any capability with a Flow count of 1 that isn't a project-wide convention is a candidate to drop — surface those explicitly and recommend folding the setup into the single Flow's test.

### Pacing

Pace decisions one at a time, inline. See the interaction style in **[../SKILL.md](../SKILL.md)**.

**Update `ui-flow-map.md` after every decision.** Eager persistence — the file always reflects the latest confirmed state, so the user can interrupt and resume without losing context.

**reconcile may span multiple sessions** for large apps. When the interview is running long (~20 turns), propose pausing at the next Flow boundary; the Flow Map's `status` field captures what's done. See **[../Sessions.md](../Sessions.md)**.

**reconcile is "complete" when no Flows remain with `status: discovered`.** At that point the Flow Map is stable. Ask the user: stop here (Flow Map only) or move to the **[Tests workflow](Tests.md)**?

## Regeneration mode

Re-running this workflow against an evolved app is not a separate mode — it's resumption applied to a moved target. The workflow handles it from artifacts on disk:

1. **Detection.** Invoking with an existing Flow Map triggers a stateful opener: "I see an existing Flow Map. Run the test suite first to see what's failing, or jump to re-discovery?"
2. **Optional baseline.** If a test suite exists and scope hasn't changed, run it first — failing tests are concrete evidence of what changed.
3. **Fresh discovery.** docs/browser/code produce new candidate Flows without conditioning on the existing Map.
4. **Delta reconciliation.** The reconcile pass handles only what's changed — additions, removals, modifications. Untouched Flows are confirmed-by-omission, keeping the pass short.
5. **User decisions persist.** Scope exclusions and skip rationale carry across re-runs.

**Newly discovered flows are the headline.** The reconcile opener leads with them: "Wrote N flows to the map — M are new, K changed, the rest are unchanged." The conversation walks the new flows first, then changes, then conflicts. Untouched flows with passing tests are not re-confirmed.

After regeneration, the **[Tests workflow](Tests.md)** detects changed Flows and updates tests in place. Re-runs scale with the size of the change, not the size of the app.

## Persistence (this workflow)

| Artifact | Where | Filled during |
|---|---|---|
| Flow Map | Repo's docs location, `ui-flow-map.md` | docs–code (draft merge before any reconcile turn), reconcile (decisions update inline) |
| Project characterization + scope + env tolerance | Repo's docs location | code, reconcile |
| Browser exploration manifest | Repo's docs location, `browser-exploration-manifest.md` | browser (per create-action), cleared when the browser phase next runs |
| App-testability suggestions | Repo's docs location, `app-testability-suggestions.md` | browser (when exploration reveals app-side gaps), reconcile (when reconciliation surfaces them) |

## On done (this workflow)

- Confirm the Flow Map reflects actual state, with per-Flow `status` accurate.
- Confirm cross-cutting decisions (scope, codebase characterization, skip rationale) are captured in the repo's docs.
- Emit a one-line session summary to chat — see **[../Sessions.md](../Sessions.md)**.

If all Flows are `confirmed`, the obvious next step is the **[Tests workflow](Tests.md)**. Surface that explicitly.

## Coverage target

**Happy paths + named Branches** for every Flow in the Map. Branches discovered during docs/browser/code and confirmed in reconcile are first-class — they are part of the Flow Map, not deferred work.
