# Capabilities Catalog

Reference list of common test capabilities. Use it as anchored examples of what *counts* as a capability — a shared, code-shaped prerequisite that unblocks tests. Discovery phases (docs/browser/code) tag candidate Flows against it; resolve reads the resolution as a starting point.

**The catalog is not a closed set.** Projects have unique capabilities (payment sandboxes, custom auth providers, domain-specific fixtures). Discovery phases still flag novel capabilities — naming the common ones gives the LLM a calibration set for what shape qualifies.

Each entry: name, one-line definition, and the default ways it resolves to code. Every entry lands as a helper, fixture, or shared module.

## Qualification rule

A candidate qualifies as a Capability only if **both** hold:

1. **It is implemented as code** — a helper, fixture, or shared setup module. If the only artifact is documentation or prose, it is not a Capability.
2. **It is shared** — used by 2+ Flows, OR it encodes a project-wide convention (selector strategy, auth provider, env setup) even if currently used once.

Single-use setup that only ever applies to one test is **not a Capability** — it belongs in the test file itself. reconcile (during reconciliation) and resolve (before generating helper code) both apply this check; if a tag fails the bar, drop the tag and fold the setup into the test.

**Selectors are not a persisted artifact.** Selector strings live exclusively in generated test code — no selector document, no selector cache. A project's selector convention is just a capability (typically `selector conventions`, project-wide); the convention is documented, but selector strings themselves stay in tests.

---

## authentication
What it is: Flows that require an authenticated session, a specific role, or other identity state.
Default resolution: API-based login + Playwright `storageState`; UI login per test for fidelity; fixture user pool when role variety matters.

## data cleanup
What it is: Flows that create, update, or delete persistent records and therefore need teardown.
Default resolution: UI-driven cleanup (uses the app's own delete flow); API-driven cleanup (faster); database fixture teardown (rollback/truncate); accept-leakage with disposable identifiers (record rationale).

## test data seeding
What it is: Flows that require specific records to exist before the test starts.
Default resolution: API seed before each test; shared fixture loaded once per suite; database seed script; existing-record probe.

## selector conventions
What it is: The project's strategy for how tests target elements — `data-testid` attributes, semantic roles, form-bound IDs, or fallback CSS. Resolved once project-wide.
Scope: project-wide.
Default resolution: a recorded precedence ladder (e.g. `getByRole` / `getByLabel` → `data-testid` → framework-guaranteed IDs → scoped CSS). When testid coverage is sparse, log an entry in `app-testability-suggestions.md` rather than over-relying on brittle CSS.

## file upload / download
What it is: Flows involving file uploads or downloads.
Default resolution: Playwright `setInputFiles` with committed fixture files for uploads; `page.waitForEvent('download')` plus content assertions for downloads.

## email / notification verification
What it is: Flows that send out-of-band messages where the test needs to assert on contents.
Default resolution: catcher inbox (Mailtrap, Mailosaur, MailHog); intercept the outbound send at the API layer; read from a dev-only "sent messages" admin page.

## time / clock control
What it is: Flows whose behavior depends on the current date/time — expirations, scheduled events, "ago" labels.
Default resolution: Playwright `page.clock` to freeze/advance; mock the server clock via API; real time with generous tolerances (last resort).

## feature flags
What it is: Flows gated by a feature toggle, A/B test, or environment-specific flag.
Default resolution: override via the flag library's SDK in a fixture; override via cookie/header/query-param if supported; environment with all flags forced.

## external service interaction
What it is: Flows that call third-party APIs (payment, maps, OAuth, webhooks).
Default resolution: vendor sandbox/test mode (Stripe test keys, OAuth test app); Playwright `page.route` interception; recorded fixtures replayed on demand.

## multi-user / multi-tab
What it is: Flows requiring two or more concurrent sessions — collaboration, real-time messaging, admin-acts-on-user.
Default resolution: two Playwright `context`s; one browser two pages (same auth); fixture spinning up a paired user.

## viewport / responsive
What it is: Flows that behave differently at mobile, tablet, or specific breakpoints.
Default resolution: per-test `viewport` override; project-level `devices` matrix in Playwright config; separate tests for mobile-only behavior.

## browser permissions
What it is: Flows requiring camera, mic, geolocation, notifications, or clipboard.
Default resolution: `context.grantPermissions`; `context.setGeolocation`; clipboard via Chromium flags or direct API.

## real-time updates
What it is: Flows where the UI updates without a page reload — WebSocket feeds, SSE, polling.
Default resolution: wait on observable UI changes (preferred); intercept the channel and assert on messages; trigger updates via API in a parallel context.

## accessibility scans
What it is: Flows where automated a11y violations should be detected.
Default resolution: `@axe-core/playwright` per-page scan; targeted scans on specific Flows; severity thresholds.

