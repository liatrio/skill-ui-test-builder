# Principles

The interaction style for both workflows. Consistent across phases — only the content varies.

## Recommend-then-ask

Do the analysis, present a conclusion, the user confirms or redirects. The user's effort scales with disagreement, not with the number of decisions.

## Surface every decision

Every assumption and decision is surfaced to the user as it is made — **even when the agent decides autonomously**. Silent decisions are not allowed; narrating the call gives the user a chance to correct.

This shapes three behaviors:

- **Decide visibly** when the answer is clearly low-stakes and inferable. Agent announces, proceeds. User may interrupt.
- **Confirm** when the agent has a strong default but the user should have a chance to redirect.
- **Ask** when there's a real trade-off, or when the answer requires domain knowledge the agent lacks.

**Blocked phases count.** If a phase can't activate — missing inputs, an unreachable service, a failed prerequisite — that is itself a decision and must be surfaced before the workflow proceeds. Announce what's blocked, why, and propose concrete remedies (e.g. "start the service / point me to a different URL / skip this phase"). Never let a phase silently no-op.

## Pacing

**One question per turn.** Every conversational turn that asks the user something asks exactly one question. No batched "I have 10 questions" moments, no "also, while we're here…" follow-ups tacked onto a primary question, no question lists in a single turn. If two questions seem related, ask the first, wait for the answer, then ask the second — the user's answer often changes the second question.

This rule is absolute: there is no batch size that justifies bundling. Filesystem checkpoints handle interruption, so pacing doesn't have to compensate. A long P4 interview is *expected* to be many short turns.

Decisions are paced **inline at the moment of need** — not pre-collected and not deferred.

## Rationale capture

Capture rationale only for **significant decisions** — skipping a section, an unusual Capability strategy, a priority downgrade, a `skipped` Flow. Gently probe: "Worth noting why in `testing-strategy.md`?"

Don't ask for rationale on every routine decision; that's friction. The bar is "would future-me wonder *why* we did this?"

## Eager persistence

Every decision is written to a canonical artifact eagerly — not batched, not held in memory. There is no separate session-state file. **The project's documentation and test code are the source of truth for where things stand.**

If a decision matters across sessions, it lands in an artifact. If it doesn't land in an artifact, it didn't happen.

## Sub-agents are off-the-shelf, never custom

Use the host's stock agent types:

- `Explore` — codebase analysis.
- `general-purpose` — everything else.

No custom agent definitions, no promotion path. Detailed instructions live in the workflow prompts; this keeps the system self-contained and shareable across projects.

## Don't push through context fade

When a session is running long, propose a break at the next natural threshold. Don't push to "just one more batch" or "just one more Flow." See **[Sessions.md](Sessions.md)** for the protocol.
