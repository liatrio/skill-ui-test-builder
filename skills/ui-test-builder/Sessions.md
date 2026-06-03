# Sessions

A real run of this pipeline **spans many sessions across many days**. A single session rarely takes the user from "fresh repo" to "full test suite." This file codifies how the agent behaves across that timespan.

## The session journal

A persisted, append-only log lives in the repo's docs location under a conventional filename (default `ui-test-builder-sessions.md`; adopt the project's existing convention if one exists). Each session appends one dated entry on close.

Format:

```markdown
### 2026-06-01

- **Phase reached**: P6, priority `high` (12 of 18 Flows tested).
- **Changed**: completed `auth` + `checkout` Flows; added `apiLogin` Capability.
- **Deferred**: dashboard Flows pending stakeholder input on which views matter.
- **Open questions**: should the `/admin` scope include the audit log page?
- **Next obvious step**: continue priority `high` with the `Settings` batch (5 Flows, reuses `apiLogin`).
```

When to append:

- The user calls done (any natural stopping point).
- The agent proposes a session break and the user accepts.
- An interruption is detected (context filling, user pausing) and a break is taken.

**Eager persistence applies.** The entry is the closing act of the session — never deferred.

**Read the journal first** at session start, before scanning Flow Map / fixtures / tests. The last entry tells the agent what to recap.

## Smarter resumption opener

When the cwd contains a Flow Map and a journal, **do not** open with the binary "re-run discovery or resume?" question. Instead, recap and propose, recommend-then-ask:

> "Last session you finished P4 for the `/admin` scope; 18 high-priority Flows are queued for testing. Next batch reuses the `apiLogin` Capability — 5 Flows. Continue?"

Fork into re-discovery mode only when:

- The user explicitly asks for it ("the app moved, rediscover").
- File mtimes on routes / dev config are newer than the last journal entry (signal that the app has likely evolved).

When in doubt, recap first and let the user redirect.

## Per-Flow status

The Flow Map carries a `status` field per Flow to support resumption mid-phase. Values:

- `discovered` — surfaced by P1/P2/P3, not yet reconciled in P4.
- `confirmed` — P4 has confirmed name, priority, branches.
- `tested` — a passing test exists.
- `skipped` — user-confirmed exclusion (rationale captured in the repo's docs).

Phases update the field as they go. The agent uses status to know where to pick up — e.g. "find the next `confirmed` Flow without a `tested` state" identifies the next P6 candidate without re-reading the entire Map.

Test-run failures are not a Flow status. A test that fails on first run is the test runner's concern, not the Flow Map's — investigate and fix in-session before flipping `confirmed` → `tested`. If a failure is a genuine app bug, the Flow is `skipped` with rationale (or left `confirmed` pending user direction).

## Natural session boundaries

End sessions at semantically meaningful thresholds — not arbitrarily:

- End of P4 (Flow Map stable, no tests yet).
- End of a priority tier (`high` done, `medium` not started).
- End of a P6 batch (cursor lands on a clean next-batch boundary).
- End of P5 strategy resolution for a major Capability (e.g. auth resolved, fixture ready).

If a session crosses two of these without stopping, the agent has waited too long to propose a break.

## When to propose a break

Watch for these signals during a session and **proactively propose ending** at the next threshold:

- **P4 interview running long** — past ~20 conversational turns. Propose pausing at the next Flow boundary; remaining candidates stay at `discovered` and the agent journals what's done.
- **P6 has run 3+ batches in one session** — context is filling; later batches risk degraded test quality. Propose ending after the current batch.
- **Agent self-detects repetition** — repeating context, referring to earlier decisions instead of recalling them clearly. Propose ending immediately, write the journal.
- **User shows fatigue** — short responses, "just decide", deferral language. Offer to break and resume.

The instruction is: **don't push through context fade.** Persist and stop.

## Cycle completion

The session journal is **working state, not permanent history.** It exists to support resumption across sessions; once a cycle is complete, it has no further value (load-bearing decisions live in the Flow Map, the cross-cutting decisions doc, and the test code — not the journal). Git history preserves it for anyone who ever wants to look.

A cycle is **eligible** for completion when:

- No Flow has `status: discovered`, and
- Every `confirmed` Flow is either `tested` or `skipped`.

When the agent observes that eligibility holds at session close, it surfaces this to the user and asks whether to mark the cycle complete. **The user determines cycle completion** — the agent never closes a cycle unilaterally.

If the user confirms cycle completion:

1. Warn explicitly: "Marking this cycle complete will delete the session journal at `<path>`. Git history preserves it. Confirm?"
2. On confirmation, delete the journal file.
3. Emit a one-line summary to chat noting the cycle closed.

If the user declines (or wants to keep the journal for any reason), leave it in place and continue normally.

## Hand-edits between sessions

Users and teammates edit artifacts outside of these sessions. The agent does not reconcile against a bookkeeping record — it reads the artifacts fresh at session start and treats whatever it finds as the truth. No special diff step, no mtime comparison.

## Cross-session memory

The agent does **not** remember the user, the project, or prior decisions across sessions. Memory of every load-bearing decision lives **only** in the artifacts:

- The Flow Map — what to test, priority, branches, per-Flow status.
- The repo's docs location — cross-cutting decisions (scope, characterization, capability strategies, skip rationale, session journal).
- The repo's test directory — Capability code and generated tests.

**If a decision matters across sessions, it lands in one of these. If it doesn't land in one of these, it didn't happen.** The agent's chat memory at the end of session N is irretrievable in session N+1.
