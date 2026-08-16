# Agent Note: Mobile touch and safe-area foundation

Status: implemented

English | [中文](2026-08-16-mobile-touch-and-safe-area-foundation.zh.md)

## Problem

The web GUI had no mobile base layer: safe-area insets were never consumed (0 hits for `env(safe-area-inset-*)`), the viewport meta lacked `viewport-fit=cover`, tap feedback flashed the UA highlight, double-tap zoom delayed every control activation, and the app shell still rubber-banded on overscroll. The theme sheet owned no touch-target constant, so the later per-feature hit-area work (44px on coarse pointers) would have to invent one per package. The styling standard also recorded no media-query policy, and the [styling-system note](../process/2026-07-19-web-styling-system.md) requires recording any new media-query category before adopting it.

## Decision

**The shell and theme own the mobile base layer; feature packages consume tokens.**

- `apps/web/index.html` adds `viewport-fit=cover` to the viewport meta (the browser then reports real insets to `env()`) and a `theme-color` meta so the mobile browser chrome matches the DeepSeek brand tone.
- `ui-theme`'s `design-platform.css` resolves the environment insets once in the `body` token block as `--dsw-safe-{top,right,bottom,left}` (each with a `0px` fallback, so non-notched devices and desktop read zero) and declares `--dsw-touch-target: 44px` as the coarse-pointer hit-area floor. Theme-independent by construction: the light and dark alias blocks inherit the same declaration.
- The shell's `web/src/base.css` adds the touch base layer: `-webkit-tap-highlight-color: transparent` and `overscroll-behavior: none` on `html`, plus `touch-action: manipulation` on interactive elements (buttons, links, inputs, labels). The selector list deliberately excludes scroll containers and the frame's drag handles, which keep their own `touch-action` values — `manipulation` is not inherited, but the scoped list keeps the intent explicit.
- `docs/web-styling.md` records the responsive-and-touch section: the three allowed media-query purposes (interaction capability, reduced motion, viewport presentation), the double-declaration `dvh` fallback pattern, the safe-area token consumption rule, and the coarse-pointer hit-area floor.

The shell base layer is the single home for touch defaults; feature packages do not repeat them. Safe-area tokens are consumed only where a surface must clear the notch or home indicator — the per-surface adoption lands with the feature packages (sidebar rail, composer, dialogs) in later changes.

## Alternatives considered

**Each feature package querying `env(safe-area-inset-*)` locally.** Rejected: the insets are shared environment facts; resolving them once in the theme token block gives one definition home and lets packages reference `--dsw-safe-*` like any semantic alias.

**A global `touch-action: manipulation` on `*`.** Rejected: a blanket rule would override the frame's drag-handle `touch-action: none` in spirit and surprise future gesture work; the interactive-element list states the intent.

**`overscroll-behavior: none` on `body` only.** Rejected: the scroll chain can originate at `html`; `none` on `html` covers the app shell. Inner scroll containers keep their local `contain` values, which the base layer does not touch.

**A media query for `pointer: coarse` in the shell base layer.** Rejected: the hit-area floor is a per-control concern the feature packages apply where their controls render; the base layer only supplies the token and the recorded policy.

## Consequences

iPhone notches and the home indicator no longer overlap surfaces that consume the tokens; taps activate without the double-tap delay or the UA highlight flash; the app shell no longer rubber-bands. Desktop output is unchanged — these declarations are no-ops or UA-default removals there, so no snapshot golden moves. The cost accepted: `theme-color` is a single static value that cannot follow the light/dark preference, and the safe-area tokens are inert until the per-surface adoption lands. The recorded media-query policy is the prerequisite the styling-system note requires before the `pointer: coarse` hit-area work in later changes.

## Testing

The base-layer declarations are global CSS with no component behavior; `pnpm run build:web` proves the sheets compile, and the web browser lane (`DSH_SNAPSHOT=replay pnpm run test:web`) proves no assembled golden moved at desktop viewports. The token consumption and coarse-pointer rules are pinned by the later feature-package changes and the mobile-viewport e2e scenario.
