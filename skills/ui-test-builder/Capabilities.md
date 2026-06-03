# Capabilities Catalog

A reference catalog of common test capabilities. P1/P2/P3 consult this during discovery to tag candidate Flows; P5 consults it to seed strategy proposals.

**The catalog is not a closed set.** Projects have unique capabilities (payment sandboxes, custom auth providers, domain-specific fixtures). Discovery phases still flag novel capabilities they encounter — naming the common ones just makes them harder to miss.

## How this catalog is used

- **P1/P2/P3** — when tagging a candidate Flow with `capabilities`, check the catalog first. If a catalog entry's signals match what the source revealed for that Flow, add the entry's name to `capabilities`. Then add any novel capabilities the source uncovered that the catalog doesn't name.
- **P4** — reconciles `capabilities` tagging alongside the rest of the Flow's fields. Conflicts (one source tagged it, another didn't) are surfaced.
- **P5** — for each Capability appearing in the batch's Flows, read the catalog entry to seed strategy proposals before asking the user.
- **P6** — generated tests must satisfy each tagged Capability per the strategy P5 resolved.

## Catalog format

Each entry follows this shape:

```
## <name>
What it is: <one-line>
Signals in P1 (docs/specs): <patterns to look for in documentation>
Signals in P2 (live app): <patterns to look for during browser exploration>
Signals in P3 (codebase): <patterns to look for in source>
Default resolution strategies (P5): <starting points; user redirects as needed>
Common gotchas: <pitfalls worth surfacing>
```

---

## authentication

What it is: Flows that require an authenticated session, a specific role, or other identity state before they can execute.

Signals in P1 (docs/specs): mentions of login, signup, "logged-in users", role names, protected sections.

Signals in P2 (live app): login walls, redirects to `/login`, "sign in" prompts, role-gated pages returning 403.

Signals in P3 (codebase): auth middleware, route guards, session/JWT handling, role-based access decorators.

Default resolution strategies (P5): API-based login + Playwright `storageState` (fastest, isolated); UI login per test (slowest, highest fidelity); fixture user pool (when role variety matters); shared signed-in browser context (when isolation is unnecessary).

Common gotchas: tests sharing one logged-in state can interfere; expired tokens between sessions; CSRF tokens that must be fetched before login.

---

## data cleanup

What it is: Flows that create, update, or delete persistent records and therefore need teardown to keep the test environment stable.

Signals in P1 (docs/specs): "create", "add", "register", "submit", "edit", "delete" verbs in user-facing copy; CRUD-style admin docs.

Signals in P2 (live app): forms that submit and persist (records visible after reload); list pages that grow after a create action; edit/update screens.

Signals in P3 (codebase): POST/PUT/DELETE handlers writing to a database; ORM `.save()` / `.create()` / `.update()` / `.delete()` calls; persistent-storage writes (filesystem, cloud blob, queue).

Default resolution strategies (P5): UI-driven cleanup (use the app's own delete flow); API-driven cleanup (faster, doesn't depend on UI); database fixture teardown (transactional rollback, truncate, or snapshot/restore); accept-leakage with disposable identifiers (record explicit rationale).

Common gotchas: not every "create" UI persists data — some are session-only; cascading deletes may not be exposed via UI; ordering matters (delete children before parents); some records can't be deleted at all (audit logs, immutable history).

---

## test data seeding

What it is: Flows that require specific records to exist *before* the test starts (existing user, populated cart, prior order, etc.).

Signals in P1 (docs/specs): "viewing an existing X", "editing your Y", flows whose first step assumes prior state.

Signals in P2 (live app): pages that 404 or redirect when their underlying record doesn't exist; lists that are empty in a fresh environment.

Signals in P3 (codebase): route handlers that load by ID from the URL; fixtures already present in the test directory; seed scripts.

Default resolution strategies (P5): API-based seed before each test; shared fixture file loaded once per suite; database seed script; existing-record probe (find one that already exists, use it).

Common gotchas: shared fixtures couple tests together; seeds drift from production schema; "the test data" can be deleted by another test's cleanup.

---

## API-based setup

What it is: Reaching a precondition state via direct API calls instead of clicking through the UI. A common implementation strategy for authentication and test data seeding.

Signals in P1 (docs/specs): API references, openapi/swagger docs, "you can also do this via the API".

Signals in P2 (live app): network tab reveals JSON endpoints that mirror UI actions.

Signals in P3 (codebase): API route handlers separate from view handlers; documented public API surface.

Default resolution strategies (P5): direct `fetch` / SDK calls inside a Playwright fixture; helper functions per resource type; storage state captured from API auth response.

Common gotchas: API behavior can drift from UI behavior — using API setup hides bugs that only appear in the UI path; API endpoints may require their own auth.

---

## file upload / download

What it is: Flows involving file uploads (form fields, drag-and-drop areas) or downloads (export buttons, generated reports).

Signals in P1 (docs/specs): "upload", "import", "export", "download", "attach".

Signals in P2 (live app): `<input type="file">`, drop zones, download-triggering buttons, PDF/CSV/image previews.

Signals in P3 (codebase): multipart form handlers, file storage writes, content-disposition response headers, blob/stream responses.

Default resolution strategies (P5): Playwright `setInputFiles` for uploads (use fixture files committed to the repo); `page.waitForEvent('download')` for downloads; assertion on file content for downloads when possible (not just that the download fired).

Common gotchas: drag-and-drop zones may need synthetic events; download paths vary by browser/OS; large files slow tests; downloaded files need cleanup too.

---

## email / notification verification

What it is: Flows that send out-of-band messages (email, SMS, push) where the test needs to assert on the message contents.

Signals in P1 (docs/specs): "we'll send you an email", "verification link", "password reset email", "notification preferences".

Signals in P2 (live app): "check your email" screens, password reset flows, signup confirmation steps.

Signals in P3 (codebase): mail/SMS service integration, queued notification jobs, transactional email templates.

Default resolution strategies (P5): a catcher inbox (Mailtrap, Mailosaur, MailHog); intercept at the API layer (mock the outbound send and assert on its arguments); read from a dev-only "sent messages" admin page if one exists.

Common gotchas: async delivery — tests need polling with sensible timeouts; rate limits on real services; staging environments that actually send mail.

---

## time / clock control

What it is: Flows whose behavior depends on the current date/time — expirations, scheduled events, "ago" labels, deadlines.

Signals in P1 (docs/specs): expirations, "valid for X days", scheduled events, time-sensitive eligibility.

Signals in P2 (live app): relative timestamps ("2 hours ago"), countdown timers, calendars rejecting past dates.

Signals in P3 (codebase): `Date.now()` / `new Date()` usage in business logic; cron schedules; time-based feature gates.

Default resolution strategies (P5): Playwright `page.clock` API to freeze/advance time; mock the server's clock via API; use real time with generous tolerances (last resort).

Common gotchas: server clock and client clock are separate — freezing one doesn't freeze the other; daylight savings; tests that pass at noon and fail at midnight.

---

## feature flags

What it is: Flows gated by a feature toggle, A/B test, or environment-specific flag.

Signals in P1 (docs/specs): mentions of feature flags, beta features, gradual rollouts.

Signals in P2 (live app): UI elements that appear/disappear based on user, cohort, or query parameter.

Signals in P3 (codebase): a flag library (LaunchDarkly, Statsig, Unleash, custom), `if (flags.foo)` patterns, env-var-gated branches.

Default resolution strategies (P5): override flags via the flag library's SDK in a test fixture; override via cookie/header/query-param if the app supports it; environment with all flags forced on/off.

Common gotchas: flags evaluated server-side require server-level override; A/B variants with random assignment are non-deterministic without override; flags interact with cohort/user context.

---

## external service interaction

What it is: Flows that call third-party APIs (payment processors, mapping services, OAuth providers, webhooks).

Signals in P1 (docs/specs): vendor names, "powered by X", payment/maps/social-login mentions.

Signals in P2 (live app): redirects to external domains, embedded widgets, third-party iframes.

Signals in P3 (codebase): SDK imports, outbound HTTP clients pointed at external hosts, webhook receivers.

Default resolution strategies (P5): vendor-provided sandbox/test mode (Stripe test keys, OAuth test app); request interception via Playwright `page.route` to mock responses; recorded fixtures replayed on demand.

Common gotchas: sandbox behavior drifts from production; rate limits on sandbox accounts; OAuth redirect flows that need real cookies/state; webhooks that need a tunnel (ngrok) to reach localhost.

---

## multi-user / multi-tab

What it is: Flows requiring two or more concurrent sessions — collaboration, real-time messaging, admin-acts-on-user, multi-tab same-user behavior.

Signals in P1 (docs/specs): "collaborate", "share", "invite", "admin can…", real-time features.

Signals in P2 (live app): presence indicators, live-updating lists, comment/message threads.

Signals in P3 (codebase): WebSocket handlers, broadcast/pubsub patterns, role pairs (admin/user).

Default resolution strategies (P5): two Playwright `context`s in one test; one browser, two pages (same context — same auth); fixture that spins up a paired user.

Common gotchas: timing — actions in one context must observably reach the other; resource cleanup spans both users; flake from race conditions in real-time sync.

---

## viewport / responsive

What it is: Flows that behave differently at mobile, tablet, or specific breakpoints — hamburger menus, touch targets, mobile-only navigation.

Signals in P1 (docs/specs): "mobile experience", responsive design mentions, mobile-specific screenshots.

Signals in P2 (live app): UI that changes at narrow widths; mobile-only buttons; hamburger/drawer patterns.

Signals in P3 (codebase): CSS media queries, viewport-dependent component branches, mobile-only routes.

Default resolution strategies (P5): per-test `viewport` override; project-level `devices` matrix in Playwright config (run the same test across devices); separate tests for mobile-only behavior.

Common gotchas: touch vs click events; orientation; iOS-specific quirks if the project ships an iOS app shell; emulated touch is not real touch.

---

## browser permissions

What it is: Flows requiring camera, microphone, geolocation, notifications, clipboard, or other browser permissions.

Signals in P1 (docs/specs): "allow camera/mic/location/notifications", permission prompts.

Signals in P2 (live app): browser permission prompts during exploration; features that degrade without permission.

Signals in P3 (codebase): `navigator.mediaDevices`, `navigator.geolocation`, `navigator.clipboard`, `Notification.requestPermission()`.

Default resolution strategies (P5): Playwright `context.grantPermissions` for permission-prompted features; `context.setGeolocation` for location; clipboard via `--enable-features=…` Chromium flags or direct API.

Common gotchas: permissions per origin; some features (camera/mic streams) need fake media files; clipboard semantics differ in headless mode.

---

## real-time updates

What it is: Flows where the UI updates without a page reload — WebSocket-driven feeds, server-sent events, polling-based liveness.

Signals in P1 (docs/specs): "live", "real-time", "instant", presence/typing indicators.

Signals in P2 (live app): content that updates while you're looking at it; presence/typing indicators; toast notifications from server events.

Signals in P3 (codebase): WebSocket endpoints, SSE handlers, polling intervals.

Default resolution strategies (P5): wait on observable UI changes (preferred — tests the user-visible behavior); intercept the WebSocket/SSE channel and assert on messages; trigger updates via API in a parallel context.

Common gotchas: flake from sync timing; reconnection logic that masks failures; messages arriving out of order.

---

## pagination / infinite scroll

What it is: Flows that span multiple pages of results — explicit page controls, "load more" buttons, infinite scroll.

Signals in P1 (docs/specs): "page through", "load more", search/list results docs.

Signals in P2 (live app): pagination controls, "showing X of Y", scroll-triggered loads, large result lists.

Signals in P3 (codebase): cursor or offset/limit query params, virtualization libraries, intersection-observer-driven loaders.

Default resolution strategies (P5): seed enough data to exercise pagination; assert on the *transition* (page 2 shows different items) not just that the control exists; use the API to skip ahead when the UI is too slow to scroll through.

Common gotchas: virtualized lists don't render off-screen items; "load more" buttons may need scrolling to appear; sort stability matters when asserting on which item is on which page.

---

## drag and drop

What it is: Flows where the user drags an element to reorder, categorize, or transfer it.

Signals in P1 (docs/specs): "drag", "reorder", "drop", kanban-style features.

Signals in P2 (live app): list reordering, kanban boards, file drop zones.

Signals in P3 (codebase): drag-and-drop libraries (react-dnd, dnd-kit, sortablejs), HTML5 drag event handlers.

Default resolution strategies (P5): Playwright `dragTo()` for simple cases; manual `mouse.down/move/up` sequence for libraries that need synthetic events; bypass the UI and call the underlying reorder API when drag itself isn't what's being tested.

Common gotchas: HTML5 drag events vs pointer-based drag-and-drop libraries — different test approaches; touch drag is yet a third pattern; animations may need to settle before the next action.

---

## accessibility scans

What it is: Flows where automated a11y violations should be detected — color contrast, missing labels, ARIA misuse, keyboard traps.

Signals in P1 (docs/specs): a11y commitments, WCAG mentions, accessibility statements.

Signals in P2 (live app): visible a11y issues during exploration (missing alt text, low contrast).

Signals in P3 (codebase): an existing a11y tool integrated (axe, pa11y), eslint a11y plugins.

Default resolution strategies (P5): `@axe-core/playwright` integration as a per-page scan; targeted scans on specific Flows; severity thresholds (fail only on critical).

Common gotchas: a11y scans are noisy on first integration — expect a triage pass; some violations are framework-level and can't be fixed per-test; scans slow tests significantly.

---

## visual regression

What it is: Flows where pixel-level UI consistency matters — design-system pages, marketing surfaces, chart rendering.

Signals in P1 (docs/specs): design-system docs, brand guidelines, marketing/landing-page emphasis.

Signals in P2 (live app): visually rich surfaces (charts, hero sections, complex layouts).

Signals in P3 (codebase): existing snapshot tests, design-token systems, image-heavy components.

Default resolution strategies (P5): Playwright's built-in `toHaveScreenshot()`; third-party services (Percy, Chromatic) for cross-browser baselines; targeted region snapshots rather than full-page.

Common gotchas: rendering differences across OSes break baselines; fonts must be loaded before snapshot; dynamic content (timestamps, ads) needs masking.
