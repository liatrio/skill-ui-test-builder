# Data Model

The Flow Map carries the entire data model. All persisted structure lives in the Flow Map document. There is no separate database, schema file, or selector cache.

## User Flow

Atomic, intent-oriented unit describing a single user goal. **Always described in user-intent terms, never in UI/selector terms** — so the Flow survives UI changes.

Fields:

- `name` — verb phrase (e.g. "Sign up with email").
- `preconditions` — required app state. May reference a Capability by name (e.g. "authenticated as standard-user").
- `steps` — ordered, intent-level actions (e.g. "enter email", "submit form"). Not "click `#submit-btn`".
- `expected_outcome` — observable success state for the happy path.
- `branches[]` — named error / edge paths (see Branch below).
- `capabilities[]` — names of shared prerequisites this Flow depends on. Tagged during P1/P2/P3 against the [Capabilities catalog](Capabilities.md), reconciled in P4, resolved as strategies in P5. The catalog is a reference list of common capabilities; the field accepts any name (catalog or novel).
- `priority` — `high` | `medium` | `low`.
- `provenance` — sources that contributed this Flow (see Provenance below).
- `status` — `discovered` | `confirmed` | `tested` | `skipped`. Supports resumption mid-phase across sessions. See [Sessions.md](Sessions.md).

**A Flow ends when its named intent is achieved or definitively blocked.** If you can't write a one-sentence success assertion for a candidate Flow, it is too big or too vague — split it or sharpen it before adding it to the Map.

## Branch

A named error / edge path attached to a parent Flow at a specific step. Each Branch has its own condition and outcome.

- In the **Flow Map**, Branches are co-located with their parent — one thing to read.
- In **generated tests**, each Branch becomes its own `test()` block — failures point at a specific branch and tests stay independent.

Fields per Branch:

- `name`
- `attached_to_step` — which step of the parent Flow this branches from
- `condition` — what triggers the branch
- `expected_outcome` — observable state when the branch fires

**Where Branches come from.** P1/P2/P3 each propose candidate Branches alongside their candidate Flows when the source reveals them — docs that describe error states, codebase route handlers with explicit failure paths, browser exploration that surfaces validation messages. P4 reconciles and asks the user for Branches no source could see (the failure modes only the user knows about).

## Journey

A named composition of User Flows representing a higher-level user goal. Example: "full onboarding" = `Sign Up` → `Verify Email` → `Create First Project`.

- Journeys live in the Flow Map.
- Journeys **reference Flows by name**. They have no steps of their own.
- Journeys are **not Flows** — they do not appear in the test generation list.

**Where Journeys come from.** P1 surfaces Journey candidates when docs describe end-to-end paths ("getting started", "complete onboarding"); P3 surfaces them when the codebase reveals composed sequences (multi-step wizards, signup → confirm → setup chains). P4 confirms each Journey explicitly and asks the user for Journeys no source can see. A Journey with fewer than two referenced Flows is not a Journey — drop it or promote the single Flow.

## Capability

A shared prerequisite that unblocks test generation for one or more Flows. Common examples: authentication, data cleanup, test-data seeding, feature-flag toggles, viewport variations. **The set is open, not enumerated** — projects have unique capabilities the catalog does not name.

The **[Capabilities catalog](Capabilities.md)** lists common capabilities with signals discovery phases can match against and default resolution strategies P5 uses as starting points. Treat the catalog as a reference, not a constraint: discovery phases still flag novel capabilities they encounter.

Implementation rules:

- Capabilities are tagged onto Flows during discovery (`capabilities[]` on a Flow).
- Capabilities are implemented as **code** (helpers / fixtures) in the repo's test directory, following the Playwright convention for the project's language.
- **Never** as a separate documentation artifact.
- The data model carries **no Capability type enum** — adapt to whatever shape the project demands.

### What qualifies as a Capability

A candidate qualifies as a Capability only if **both** hold:

1. **It is implemented as code** — a helper, fixture, or shared setup module. If the only artifact is documentation or prose, it is not a Capability.
2. **It is shared** — used by 2+ Flows, OR it encodes a project-wide convention (selector strategy, auth provider, env setup) even if currently used once.

Single-use setup that only ever applies to one test is **not a Capability** — it belongs in the test file itself. If a tag fails this bar, drop the tag and fold the setup into the test. P4 (during reconciliation) and P5 (before generating helper code) both apply this check.

P5 reads the catalog entry for each Capability the batch references, then proposes a strategy informed by the entry's defaults and the project's existing patterns. The user confirms or redirects.

## Selectors

**Selectors live exclusively in generated test code** — no persisted selector document, no selector cache. A doc that does not exist cannot drift.

A project's selector convention (a `data-testid` scheme, a design-system component library with stable roles, a custom test-attribute pattern) is **just another Capability** — typically novel (not in the [catalog](Capabilities.md)) since it varies per project. It is surfaced like any other Capability — discovered during P1/P2/P3 (docs that describe the convention, codebase that uses `data-testid` attributes, browser exploration that reveals stable roles), confirmed in P4, and its strategy resolved in P5 alongside auth, fixtures, etc. P6 reads the chosen strategy from the repo's docs the same way it reads any other capability decision. Projects with no selector convention default to Playwright's role-and-text selectors and need no Capability.

## Priority

Coarse rank: `high` | `medium` | `low`.

- Discovery (P1/P2/P3) proposes an initial Priority per candidate Flow.
- P4 confirms or corrects.
- P6 processes `high` before `medium` before `low` — high-value coverage lands first regardless of how many Flows the Map contains.

## Provenance

The set of sources that contributed a Flow. Examples:

- "extracted from README"
- "discovered via browser exploration"
- "implied by codebase route"
- "stated by user in interview"

In **P4**:

- Conflicting provenance is flagged for **resolution** ("docs claim a forgot-password flow, but no route exists for it").
- Single-source provenance is flagged for **confirmation** ("only the codebase suggests this — real flow?").

After P4, provenance is retained for traceability but does not drive behavior downstream.
