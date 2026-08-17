# Agent Note: Details panel card-level entry

Status: implemented

English | [中文](2026-08-16-details-panel-card-entry.zh.md)

## Problem

The details panel (selected Tool call args and output) had no user entry: `ChatViewInjected.openDetails` was implemented (select the call in the shared chat store, then open the panel) but never wired to any component, so the assembled application could not reach it — on desktop the details column, and on mobile the bottom sheet, both stayed unreachable (ui-conversation README recorded the gap).

## Decision

**The Tool call card is the entry point.** `ToolCallTree`'s per-call row (`.callRow`) opens details on click: it selects the clicked call via `openDetails({ turnSeq, callId })` and the existing inject face reveals the panel. The click handler ignores nested call rows (`data-chat-call-id` closest check — a sub-call click targets the sub-call, whose own handler runs) and interactive controls (buttons, links, role=button — the inspect pill keeps its own trajectory-jump semantics). The `turnSeq` comes from the node's `location` (turn or step branch); an unresolved location leaves the card inert rather than fabricating a turn. The call was already threaded through the owner chain: `ChatNodeOwnerProps` gains `openDetails`, ChatView destructures it from the injected face and passes it through ChatNodeSeat to the `conversation.chat.node` renderers.

The panel itself is unchanged: it reads the shared selection, and `layout.openDetails` is a no-op when the panel is already open, so clicking another call switches the selection in place.

## Alternatives considered

**Route the inspect pill through details.** Rejected: `inspectCall` deliberately jumps to the trajectory view; folding details into it would couple two navigation intents into one control and remove the trajectory path.

**A dedicated details button on each card.** Rejected: adds chrome density to every tool card for an entry the card body already affords; the card-level click keeps the surface unchanged.

**Per-atomic-view onClick.** Rejected: the card container owns the entry once, in the recursive tree component, instead of touching every registered tool view.

**Card-level keyboard activation (role=button/tabIndex).** Deferred: the inspect pill remains the keyboard path into call inspection (trajectory view); promoting the whole card to a button would churn the accessibility tree for an entry that is a convenience on the primary path.

## Consequences

Desktop and mobile reach the details panel through the same gesture: click a Tool call card, see its args and output (desktop column / mobile bottom sheet from the layout mode work). The details panel keeps its close button and per-call keyed views. Accepted costs: keyboard users still route through the inspect pill (no card-level tab stop); an unresolved node location stays inert rather than guessing a turn; the click handler's closest checks are the only guard between card and nested-card semantics.

## Testing

Three component tests in `packages/client/ui-tool/tests/tool-call-tree.client.spec.tsx` pin the entry: card click opens details with the node's turn and call id; a nested-call click targets the nested call (one call, correct id); an unresolved location stays inert. The full GUI suite (3760 tests) and the details-session-lifecycle browser scenario pass unchanged.
