# Agent Note: Coarse-pointer reachability for hover-only controls

Status: implemented

English | [中文](2026-08-16-coarse-pointer-reachability.zh.md)

## Problem

Ten-plus hover-only reveals across feature packages left their controls unreachable on touch screens: workspace row actions (display none until hover), tool/skill inspect pills (opacity 0 until hover), the trajectory request-boundary label, and the agent-preset icon tooltips. HoverCard had no touch opening path at all. The styling standard (web-styling.md "Responsive and touch", recorded in the mobile foundation change) requires every hover-only reveal to keep the control visible on coarse pointers and a focus fallback. A blanket theme-layer override was considered first but is technically impossible: CSS Modules hash local class names, so a global sheet cannot address the per-package rules; element-level blanket rules (button { opacity: 1 }) cannot undo display switches and would flatten deliberate dimmed states.

## Decision

**Per-package guard migration, MessageIconActions as the template.** Each interactive hover-only rule moves under `@media (hover: hover) and (pointer: fine)`, with the visible state as the default (coarse pointers see it, and any engine without the media query sees it) and `focus-visible` kept outside the guard as the keyboard fallback:

- ui-workspace `Rows.module.css`: row action buttons default visible; fine pointers hide them and surface on row hover; the row time hides on hover only under fine pointers; an open row menu pins both regardless.
- ui-tool `ToolRow.module.css` and ui-skill `SkillRow.module.css`: the trajectory inspect pill defaults visible; fine pointers reveal it on hover.
- ui-trajectory `TrajectoryTable.module.css`: the request-boundary control label defaults visible; fine pointers reveal it on hover.
- ui-agent-preset `AgentPresetSection.module.css`: the icon-button tooltip label defaults visible; fine pointers reveal it on hover.

**HoverCard opens on touch taps.** The wrapper records the pointer type of each press; a click after a touch press opens the card (no dwell), while mouse clicks keep their anchor semantics (row select, menu trigger). A touch press on an open card still dismisses it via the existing capture handler, and a `pressClosedRef` mark makes the paired click consume the dismissal instead of re-opening — React flushes discrete events between pointerdown and click, so the click closure already sees the closed state and would otherwise immediately re-open.

**Decorative hover swaps are exempt, by name**: workspace chevron/folder swap, skill and disclosure chevron swaps, sidebar rail logo swap, and message compaction icon swap. Each keeps a usable default state (or a focus-visible path) on coarse pointers; they carry no action the user cannot otherwise reach.

**Measured fact correcting the earlier research**: Playwright contexts with `hasTouch: true` (and `devices['iPhone 13']`) flip the CSS media queries — `(pointer: coarse)` and `(hover: none)` both match. The earlier note that the browser lane cannot exercise the coarse-pointer CSS branch was wrong; the tier-3 mobile scenario can assert these rules directly.

## Alternatives considered

**A ui-theme global override under `(hover: none), (pointer: coarse)`.** Rejected: CSS Modules hash the local class names, so no global selector can name the per-package rules; a blanket element rule (`button { opacity: 1 }`) cannot undo display switches and would flatten deliberate dimmed states (disabled, unavailable).

**HoverCard-only behavior change, leaving the CSS reveals untouched.** Rejected: the per-package reveals are the majority of the unreachable controls; the guard migration is mechanical and lands the recorded contract across the surface in one theme.

**Keep the hover reveals and rely on the future mobile e2e to catch them.** Rejected: the contract is recorded and the per-package changes are the implementation of it; a lint against hover-only CSS without a guard would be a new mechanical gate not justified by the current surface size.

## Consequences

Coarse pointers reach every interactive control the surface ships: row actions, inspect pills, request-boundary labels, and preset tooltips are visible by default, and HoverCard opens with a tap. Fine-pointer desktop output is byte-identical (verified by the browser lane at desktop viewports). Accepted costs: coarse pointers keep the row time visible beside the actions (fine pointers hide it on hover), which crowds narrow rows slightly; a touch-opened HoverCard has no tap-outside dismissal (tap the anchor again to close); and the exempt decorative swaps stay hover-only by design.

## Testing

HoverCard's touch path is pinned by three component tests (touch tap opens without dwell; tap on an open card dismisses and the paired click does not re-open; mouse click keeps anchor semantics) in `packages/client/ui-primitives/tests/hover-card.client.spec.tsx`. The CSS guard migrations carry no jsdom-assertable behavior (jsdom implements no matchMedia), so they are verified by the desktop browser lane (`DSH_SNAPSHOT=replay` — conversation-column-overflow, lifecycle-chrome, message-actions, 16/16) and will be asserted at coarse pointer by the mobile-viewport scenario using `hasTouch` (measured to flip the media queries).
