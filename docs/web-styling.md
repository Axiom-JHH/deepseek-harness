# Web UI style reference

English | [中文](web-styling.zh.md)

This reference defines styling ownership and component rules for browser client packages. The current token values live in [`packages/client/ui-theme/src/styles/`](../packages/client/ui-theme/src/styles/); this document does not duplicate that generated-by-source inventory.

## Ownership

[`ui-theme`](../packages/client/ui-theme/README.md) owns the `--dsw-*` static scale, semantic aliases, typography, motion, gradients, shadows, scrollbar styles, and light/dark preference. [`ui-layout`](../packages/client/ui-layout/README.md) applies the resolved theme snapshot to the document. Feature packages consume semantic aliases and do not define another global theme.

Global style sheets belong in `ui-theme/src/styles/`. Component styles live beside their component as CSS Modules. A component may define a local custom property when its value is part of that component's layout or presentation contract; shared colors, typography, elevation, and motion belong to the theme package.

## Component rules

- Use CSS Modules and `clsx`; do not add a component library or Tailwind.
- Use `--dsw-alias-*` semantic tokens in feature components. Do not copy static palette values or write literal colors there.
- Keep theme selectors out of feature component CSS. Light/dark overrides belong to the theme owner.
- Pair font sizes with line heights and use the theme typography variables when an existing role matches.
- Keep source text, terminal output, and diff lines unwrapped when their component contract requires column preservation; use the shared scrollbar styles rather than component-specific scrollbar selectors.
- Put presentation in CSS. Inline React styles may pass component-local custom-property values but must not encode theme branches.
- Preserve keyboard focus visibility and reduced-motion behavior when adding transitions or hover-only controls.

## Responsive and touch

The frame breakpoints are layout facts owned by [`ui-layout`](../packages/client/ui-layout/README.md) and travel to components as owner props — feature components do not re-derive breakpoints. CSS media queries are allowed only for the three purposes recorded here; adopting any other media-query category requires recording it in this section first ([styling-system note](../.agents/notes/implemented/process/2026-07-19-web-styling-system.md)).

- **Interaction capability** — `@media (hover: hover) and (pointer: fine)` guards hover-only reveals; on coarse pointers the control stays visible or opens by tap. `focus-within` keeps a keyboard-visible fallback on every hover-only reveal (MessageIconActions is the template). `@media (pointer: coarse)` also raises interactive hit areas to at least `var(--dsw-touch-target)` (44px).
- **Reduced motion** — `prefers-reduced-motion` only, unchanged.
- **Viewport presentation** — `@media (max-width: …)` for local presentation (card stacking, dialogs) is allowed; it never decides frame structure or panel modes, which belong to ui-layout's breakpoint constants.

Viewport sizing uses dynamic units with the double-declaration fallback (`height: 100vh` first, then `@supports (height: 100dvh) { height: 100dvh }`), because Safari 15 and older lack `dvh`. Safe-area insets resolve once in the theme sheet as `--dsw-safe-{top,right,bottom,left}` and are consumed only where a surface must clear the notch or home indicator. The shell base layer owns the touch defaults (tap highlight, overscroll, double-tap zoom); feature packages do not repeat them.

## Changing the system

Add or change a shared token in the owning `ui-theme` sheet, then consume its semantic alias from feature packages. Update the owning package reference when a public styling contract changes. Visual behavior follows the [testing policy](testing.md); the [styling-system Agent Note](../.agents/notes/implemented/process/2026-07-19-web-styling-system.md) records framework rationale.