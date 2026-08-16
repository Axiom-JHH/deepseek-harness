# Agent Note: Dynamic-viewport sizing and dialog height caps

Status: implemented

English | [中文](2026-08-16-dynamic-viewport-sizing.zh.md)

## Problem

Ten surfaces still sized against `100vh`: menus, modals, pickers, and panels clamp against the large viewport, which overflows when mobile browser chrome (URL bar, tab strip) shrinks the visual viewport. The shared Modal had no height cap at all — a tall body overflowed the `overflow: hidden` dialog card and clipped. The web search block's scroll container clipped an unexpectedly wide marker instead of scrolling it. The styling standard records the `dvh` double-declaration fallback (Safari 15 and older lack `dvh`), but no consumer had migrated.

## Decision

**Dynamic-viewport fallback everywhere, one pattern.** Each `vh` sizing gains the `@supports (height: 100dvh)` override beside its `100vh` fallback (the RiskConfirmation template), applied to ten files: ModelSelect, Menu, ImageLightbox, SubagentCatalogAction, SettingsRoot, AgentPresetSection, OnboardingModal, JobListAction, QuestionComposer, PlanReviewPanel. Fractional `vh` values (`52vh`, `60vh`) migrate to `dvh` the same way.

**The shared Modal gains a height cap.** The dialog card clamps to `calc(100vh - 48px)` with the `dvh` override, and the content region scrolls (`overflow-y: auto` with `min-height: 0`) only when the cap forces it. Modal consumers inherit the fix; no consumer change is needed.

**The search block's scroll container scrolls instead of clipping.** `overflow-x: auto` joins the existing `overflow-y: auto`; the em-sized padding still covers the shipped marker widths, and the auto value is the defensive fallback for a wider marker.

## Alternatives considered

**Replace `100vh` with `100dvh` outright.** Rejected: Safari 15 and older drop the whole declaration, losing the clamp entirely; the double declaration keeps the fallback and upgrades where supported, exactly as the recorded styling rule prescribes.

**Clamp the Modal to a percentage of the viewport (`max-height: 85vh`).** Rejected: the fixed offset form matches the other overlays and keeps the card centered with the same 24px root padding.

**Leave WebBlock clipping and rely on the em padding.** Rejected: the padding covers shipped markers by contract, but a wider marker is a regression the padding cannot absorb; `auto` costs nothing when nothing overflows.

## Consequences

Surfaces follow the visual viewport on mobile: menus and pickers stay on-screen while the URL bar collapses, and tall modal bodies scroll within the cap instead of clipping. Desktop output is unchanged — `dvh` equals the layout viewport there, and the caps are above any desktop content height. Accepted cost: the double declarations add ~40 lines of CSS across ten files, and a modal body taller than the cap now scrolls internally instead of growing the card.

## Testing

The changes are CSS-only with no jsdom-assertable behavior; the desktop browser lane (`DSH_SNAPSHOT=replay`: approval-composer at a short viewport, conversation-column-overflow, settings-chrome — 15/15) verifies the caps do not move desktop geometry, and the modal content scroll is exercised by the existing short-viewport approval scenario. Visual-viewport behavior on devices is covered by the mobile-viewport scenario at the tier-3 lane.
