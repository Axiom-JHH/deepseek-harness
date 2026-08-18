# Agent Note: Anchored-standard two-phase preset (exploration result)

Status: proposed

English | [中文](2026-08-18-anchored-standard-two-phase-preset.zh.md)

## Problem

The `minimal` preset keeps a session on two tools forever; the `standard`
preset opens with the full catalog. Community measurements
(`dsh-anchored-standard`, DeepSWE A/B runs, pi-dsh-minimal) indicate V4
models condition strongly on the API-visible **first-request** surface: the
minimal pair anchors a `We need… / I need…` trajectory, while a rich
catalog opens with `Let me…`. We explored whether a two-phase preset —
minimal bootstrap surface, then promote to the full Standard catalog after
the first durable assistant message or tool call — can be built as a pure
preset package without changing harness source.

## Exploration result (measured)

Yes. A standalone plugin package
(`packages/preset/anchored-standard`) implements the full two-phase
behavior on existing extension points, verified by a real loop harness
(AgentRegistry + AgentLoop + scripted mock adapter):

- **Bootstrap surface** — `agent.ctx.tools.restrict({ allow: ['bash',
  'str_replace_editor'] })` masks inherited tools; a `complete: true`
  persona section anchors the official one-line persona; `suppressRuntimeContext()`
  suppresses AGENTS.md / skill-catalog injection. All three return disposers.
- **Promotion** — the plugin listens on `agent/session-start` (fires
  before the first prompt assembly) to install the bootstrap surface, and
  on the agent-scoped `session/event` feed for the first
  `assistant/message` or `tool/call`, then disposes all three narrowings.
  The standing Standard rows were always mounted; disposal is the whole
  promotion.
- **Compaction** — `compaction/start` restarts the bootstrap epoch.
- **Per-agent isolation** — phase state is a WeakMap keyed by Agent;
  restrictions and sections land in the agent's own scope layer, so
  sibling agents keep the full catalog.

4/4 tests pass on the real harness (mask + anchor, auto-promote on first
tool call, compaction restart, surface definition).

## Key mechanics discovered

- The agent's scope key is the **agent object itself**
  (`createScope(loopCtx, this)`), not `{ agent: id }`; lookup/assembly
  must pass the agent object.
- `tools.restrict()` validates its allow-list against inherited tools —
  the preset composition must register `bash` and `str_replace_editor`
  on an ancestor layer or the restriction throws at session start.
- `compaction/start` is a declaration-merged `SessionEventMap` member
  owned by `dsh-compaction`; a listener package needs a type-only import
  of that package's types.
- Session-start listeners must be registered on the plugin's context (not
  inside setup), so every agent composed under the mount is narrowed;
  per-agent `session/event` listeners install on the agent scope where
  scope-filtered dispatch delivers only that session's events.

## Flash variant (added 2026-08-18)

The exploration continued with a `flash` variant after reviewing
dsh-routing-suite's measurements (dual-model matrix, P8-Flash, P10, P21):

- V4 Flash is **catalog-immune** (B matrix: minimal-like under a full
  21-tool catalog), so the `flash` variant installs **no tool restriction
  and no runtime-context suppression** — the full Standard catalog stays
  visible from request #1.
- The `flash` persona is the measured **w7 weak-routing text** (classify +
  recall + anti-runaway + deep-then-produce) from dsh-routing-suite's
  router-core (MIT): Flash self-routes best from a weak persona
  (discrimination +4.0..+4.7 vs Pro's +2.3..+3.3), and the convergence
  sentence is what keeps single-task completion at 100% (P10/P23).
- **No near-field guidance injection**: P21 shows guidance is negative on
  related task chains (deep 46% < baseline 63%), and pi-dsh-minimal's
  controlled A/B (4/11 vs 5/10, p=1.0) found no score lift.
- Two shipped presets now consume the plugin: `anchored-standard`
  (variant: pro) and `anchored-flash` (variant: flash) under
  `apps/cli/config/agent-presets/`, registered in the cli resolver
  manifest.

Tests: 6/6 on the real loop harness (pro: mask+anchor, auto-promote,
compaction restart; flash: persona-only anchor keeps the catalog visible,
promote releases the persona anchor).

Open: the flash variant's score claim is probe-level (dsh-routing-suite),
not an in-repo measurement; a DeepSWE-class A/B comparing
`anchored-flash` vs `standard` vs `minimal` on Flash is the next step.

## Decision (proposed)

Keep this as a proposed exploration: the mechanism is proven, but the
**behavioral claim** (first-request tool schema anchors V4 trajectory) is
community-measured, not reproduced inside this repository. Before shipping
as an official preset or merging into `standard`:

1. Reproduce the DeepSWE-class A/B (or an in-repo score-level evaluation)
   comparing `anchored-standard` vs `minimal` vs `standard`.
2. Decide `promoteOn` configurability (currently `either`, hardcoded).
3. Decide whether promotion should restore the Standard persona's first
   sentence (pi-dsh-minimal keeps the official persona first) or fully
   return to the Standard persona.

## Alternatives considered

- **Copy the whole Standard composition into a new preset** — rejected:
  duplication; the plugin approach reuses the standing Standard mount.
- **Modify the agent loop for first-request narrowing** — rejected:
  unnecessary; the extension points cover the behavior with zero source
  changes. Wire-level `tool_choice: none` control (the Think-Execute
  variant) would need LLM-layer changes, but the core anchored-standard
  behavior does not.
