# Sessions

A real run of this pipeline **spans many sessions across many days**. A single session rarely takes the user from "fresh repo" to "full test suite." This file codifies how the agent behaves across that timespan.

The agent does **not** remember the user, the project, or prior decisions across sessions. All load-bearing state lives in the artifacts: the Flow Map (what to test, branches, per-Flow status), the repo's docs (cross-cutting decisions — scope, characterization, capability strategies, skip rationale), and the test code (capability code and generated tests). The chat memory at the end of session N is irretrievable in session N+1.

## Stateful recap at session start

Don't open with a binary "re-run discovery or resume?" question. Read the Flow Map and cross-cutting decisions doc first, then recap and propose — recommend-then-ask:

> "Last run finished reconcile for the `/admin` scope; 18 confirmed Flows are queued for testing. Next batch reuses the `apiLogin` Capability — 5 Flows. Continue?"

The recap is derived from artifact state, not from a stored summary. Fork into re-discovery mode only when:

- The user explicitly asks for it ("the app moved, rediscover").
- File mtimes on routes / dev config are newer than the Flow Map (signal that the app has likely evolved).

When in doubt, recap first and let the user redirect.

## Per-Flow status

The Flow Map's `status` field supports resumption mid-phase. Values:

- `discovered` — surfaced by docs/browser/code, not yet reconciled in reconcile.
- `confirmed` — reconcile has confirmed name and branches.
- `tested` — a passing test exists.
- `skipped` — user-confirmed exclusion (rationale captured in the repo's docs).

Phases update the field as they go. The agent uses status to know where to pick up — e.g. "find the next `confirmed` Flow without a `tested` state" identifies the next generate candidate without re-reading the entire Map.

Test-run failures are not a Flow status. A test that fails on first run is the test runner's concern — investigate and fix in-session before flipping `confirmed` → `tested`. If a failure is a genuine app bug, the Flow is `skipped` with rationale (or left `confirmed` pending user direction).

## Natural session boundaries

End sessions at semantically meaningful thresholds — not arbitrarily:

- End of reconcile (Flow Map stable, no tests yet).
- End of a generate batch (cursor lands on a clean next-batch boundary).
- End of resolve strategy resolution for a major Capability (e.g. auth resolved, fixture ready).

If a session crosses two of these without stopping, the agent has waited too long to propose a break.

## When to propose a break

Watch for these signals and **proactively propose ending** at the next threshold:

- **reconcile interview running long** — past ~20 conversational turns. Propose pausing at the next Flow boundary; remaining candidates stay at `discovered`.
- **generate has run 3+ batches in one session** — context is filling; later batches risk degraded test quality. Propose ending after the current batch.
- **Agent self-detects repetition** — repeating context, referring to earlier decisions instead of recalling them clearly. Propose ending immediately.
- **User shows fatigue** — short responses, "just decide", deferral language. Offer to break and resume.

The instruction is: **don't push through context fade.** Persist state to the Flow Map and stop.

## Session close

Emit a one-line summary to chat:

> "18 of 24 Flows tested; auth + owner-CRUD groups done; paused before checkout batch."

No file write. The Flow Map's `status` field already reflects what's done; git history preserves the trajectory. If a decision made this session needs to outlive the session, it lives in the Flow Map or the cross-cutting decisions doc — not in a session log.

## Hand-edits between sessions

Users and teammates edit artifacts outside of these sessions. The agent does not reconcile against a bookkeeping record — it reads the artifacts fresh at session start and treats whatever it finds as the truth. No special diff step, no mtime comparison beyond the regeneration trigger above.
