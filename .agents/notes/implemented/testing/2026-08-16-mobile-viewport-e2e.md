# Agent Note: Mobile viewport browser e2e scenario

Status: implemented

English | [中文](2026-08-16-mobile-viewport-e2e.zh.md)

## Problem

The mobile work (layout mode, drawer, coarse-pointer reachability, dynamic viewport) shipped with unit and desktop browser coverage but no browser-level gate at a phone viewport: nothing exercised the mobile mode in a real engine, and the integration of the four branches surfaced three real defects the previous lanes could not see — the fixed-position sidebar leaving the grid flow (center column placed into the zero-width track), a missing `SIDEBAR_COLLAPSED` import that crashed the root slot at runtime, and the owner-type `mode` field breaking consumer test compilation. The mobile surface needed a tier-3 scenario before further changes could rely on regression protection.

## Decision

**`apps/web/tests/mobile-viewport.e2e.ts`: a keyless, zero-model scenario at a phone viewport with touch emulation.** The scaffold boots the real composition (`launchWebScaffold({})`, hero state, no fixture, no replay row); the page opens at 390x844 with `hasTouch: true` and `isMobile: true`. Measured fact: a `hasTouch` context flips the CSS media queries — `(pointer: coarse)` and `(hover: none)` both match — so the coarse-pointer styling branches run on the same page load the layout assertions measure.

Five assertions pin the contract:

1. The touch context reports the coarse media queries (environment sanity).
2. The frame renders `data-mode='mobile'` with the `56px minmax(0, 1fr) 0` template (rail track + center + no details track), no horizontal page scroll, and a conversation column that fills the center track (regression: the center collapsing to zero width).
3. The sidebar opens as a drawer: `data-drawer-open` flips, the grid tracks and center width do not move (drawer, not squeeze), and the test restores the closed state for the following scenario.
4. Escape and a scrim tap both close the drawer.
5. The composer is visible on screen and its textarea meets the 16px iOS-zoom floor.

Assertions are geometry relations and booleans, never absolute coordinates (the conversation-column-overflow precedent). The scenario carries no golden: the relations are the stable facts, and the drawer's accessibility tree does not change with its open state, so an aria snapshot would be vacuous.

## Alternatives considered

**A seeded-session scenario asserting coarse-pointer row actions.** Deferred: needs the session seeding path and a fixture; the hero-state scenario pins the layout contract that the seeded assertions would depend on. Add as a second scenario when row-action visibility needs its own gate.

**Committed aria goldens for the drawer states.** Rejected: the drawer is a visual transformation (fixed positioning), the accessibility tree is identical open and closed, and Playwright aria snapshots cannot express geometry.

**Asserting the exact center width.** Rejected: the conversation scroll container carries its own padding; the contract is that the center fills its track, not a pixel-exact inner width.

## Consequences

The mobile layout contract is a CI gate: the drawer-not-squeeze relation, the rail entry point, the coarse-pointer environment, and the composer floor all run keylessly in the required web lane. The integration run that wrote this scenario found and fixed three real PR-2 defects (grid-column pinning, the missing import, and the owner-type fallout in consumer tests) — evidence that the earlier per-branch verification could not see the assembled mobile mode. Accepted costs: the scenario drives one fixed phone viewport; other breakpoints and the seeded row-action assertions remain future scenarios.

## Testing

The scenario is the test: `DSH_SNAPSHOT=replay pnpm exec vitest run --config vitest.web.config.ts apps/web/tests/mobile-viewport.e2e.ts` (5/5) and the desktop regression lane (conversation-column-overflow, lifecycle-chrome, 12/12) proves the integrated branches did not move desktop output.
