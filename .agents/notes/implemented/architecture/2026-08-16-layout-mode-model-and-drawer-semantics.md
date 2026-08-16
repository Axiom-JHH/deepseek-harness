# Agent Note: Layout mode model and mobile drawer semantics

Status: implemented

English | [中文](2026-08-16-layout-mode-model-and-drawer-semantics.zh.md)

## Problem

The three-column frame has a single breakpoint (`SIDEBAR_AUTO_COLLAPSE = 1024`, columns.ts) and one mobile fallback: below it the sidebar auto-collapses to a permanent 56px rail and the center column absorbs the squeeze. On a 390px phone the rail wastes 15% of the screen width, a manual sidebar re-expand squeezes the center column to ~95px (grid squeeze, not a drawer), and the details column is derived to zero width with no way to reach it. The current layout vocabulary cannot express a phone-shaped surface: there is no mobile mode, no overlay/drawer semantics, and no bottom-sheet presentation.

## Decision

**A layout mode model owned by ui-layout, with drawer and bottom-sheet presentation at mobile widths.**

- **Mode derivation**: `modeOf(viewport): LayoutMode` is a pure function in columns.ts with `LayoutMode = 'desktop' | 'tablet' | 'mobile'`. Thresholds: >= 1024 desktop (three columns), 768–1023 tablet (auto-collapse to rail), < 768 mobile (drawer semantics). Contract-frozen constants `MOBILE_BREAKPOINT = 768` and `DRAWER_MAX_WIDTH = 280`; the solver stays breakpoint-free (AppFrame decides).
- **Propagation**: `mode` joins the three SlotMap owner shares (`SidebarOwnerProps` / `ConvOwnerProps` / `DetailsOwnerProps`) and is injected at the renderSlot call sites — the same channel as `collapsed`/`width`. The three direct occupants are the only consumers; no framework extension is needed. The upgrade path to a `useLayoutMode` standard-kit seat stays open if a fourth consumer appears.
- **Drawer**: at mobile widths AppFrame renders `grid-template-columns: 0 minmax(0, 1fr) 0` and positions the sidebar column fixed over the center (`width: min(280px, 80vw)`, translateX off-canvas, transition on `--ds-ease-in-out`). The existing `narrowExpanded` override is the drawer open flag at mobile widths (toggleSidebar flips it; the crossing-reset in setNarrow is preserved). An AppFrame-internal scrim closes the drawer on tap; Escape closes it too. Focus moves into the drawer on open and returns to the previously focused element on close. Drag handles do not render at mobile widths.
- **Bottom sheet**: the details column at mobile widths renders fixed at the bottom (`height: min(70dvh, 640px)`, translateY off-canvas) with its own scrim; Escape closes it. Desktop behavior is untouched.
- **Testing**: `modeOf` has pure-function unit tests including boundary values 767/768/1023/1024; AppFrame's drawer/sheet branches are covered by app-frame.client.spec.tsx via the existing viewport-mock mechanism (full-width center, drawer-not-squeeze, scrim tap and Escape close, no drag handles at mobile widths). The mobile-viewport e2e scenario (apps/web/tests) will pin the same relations at the browser tier.

## Alternatives considered

**A `useLayoutMode` global standard-kit seat** (ui-slots interface + runtime GlobalStandardProps merge + SlotRendererHost observable + standardKit binding, isomorphic to useSessions). Rejected for now: the three direct occupants are the complete consumer set, owner params need no framework change, and a new framework extension point requires main-thread arbitration. Kept as the upgrade path — this note's decision does not foreclose it; the note should be updated if a fourth consumer appears.

**CSS media-query breakpoints in feature components.** Rejected: jsdom implements no matchMedia, so behavior would be untestable at tier 2; breakpoints are layout facts that belong to the frame owner, matching the theme's single-owner precedent for prefers-color-scheme.

**A separate mobile bundle/profile.** Rejected: the ~30 client plugins would be maintained twice; mobile is a presentation mode of the one surface, not a second surface.

**Keep the details column derived-to-zero at mobile widths.** Rejected: it makes tool-call details unreachable on phones; the bottom sheet reuses the mounted-at-zero-width technique.

**Breakpoints as validated Config fields.** Rejected: no deployment-varying need exists; the frozen-constant precedent (SIDEBAR_AUTO_COLLAPSE) applies. Reconsider only when a deployment demands different thresholds.

## Consequences

Desktop and tablet paths are byte-identical: every new branch is gated on `data-mode='mobile'`, so the committed desktop goldens (conversation-column-overflow, composer-tab-geometry, lifecycle-chrome) hold, verified by DSH_SNAPSHOT=replay. Mobile gains a full-width center column, a drawer sidebar whose open state does not squeeze the center, and a reachable details bottom sheet. Accepted costs: the drawer focus handling moves focus on open/close but does not yet trap Tab (aria-modal focus containment is deferred); the details sheet ships before a user entry point exists (openDetails is implemented but uncalled — the entry lands together for desktop and mobile in the plan's PR-6); Trajectory's fixed 320px cells still overflow the mobile center column until the elastic-cell work lands, so the mobile e2e must not assert Trajectory geometry before then. The `useLayoutMode` standard-kit seat remains the documented upgrade path if a fourth mode consumer appears.