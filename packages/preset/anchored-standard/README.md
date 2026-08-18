# @deepseek-ai/dsh-anchored-standard

English | [中文](README.zh.md)

Two-phase anchored-standard preset: bootstrap a session on a narrow surface,
then **promote** to the full Standard catalog after the first durable
assistant message or tool call.

## What it does

The official `minimal` preset keeps a session on two tools forever; the
official `standard` preset opens with the full catalog. Community
measurements (dsh-anchored-standard, DeepSWE A/B runs) indicate V4 models
condition strongly on the API-visible first-request surface. Two variants
are shipped, each matching a measured model property:

| Variant | Bootstrap surface | Evidence |
| --- | --- | --- |
| `pro` (default) | `bash` + `str_replace_editor` (restricted), complete minimal persona, no runtime context | V4 Pro is tool-schema-sensitive: the two-tool RL pair anchors a `We need…` trajectory |
| `flash` | persona only (w7 weak-routing text); full catalog stays visible | V4 Flash is catalog-immune (dsh-routing-suite dual-model matrix); the w7 persona (classify + recall + anti-runaway + deep-then-produce) is its measured self-routing optimum |

| Phase | Surface | Trigger |
| --- | --- | --- |
| Bootstrap (request #1) | the variant's narrow surface | session start |
| Promoted (later requests) | full Standard catalog and persona | first durable `assistant/message` or `tool/call` |
| After compaction | bootstrap again | `compaction/start` |

The plugin narrows each agent's scope with disposer-returning registrations
(`tools.restrict()`, a `complete: true` persona section,
`suppressRuntimeContext()` — the `flash` variant uses only the persona
section) and releases them on promotion, so one standing preset mount serves
both phases. Phase state derives from durable session events, so resume and
reload preserve it. The `flash` persona text is adapted from
dsh-routing-suite's router-core (MIT).

## Usage

Two shipped presets use this plugin:
`anchored-standard` (`variant: pro`) and `anchored-flash`
(`variant: flash`), both under `apps/cli/config/agent-presets/`. The
composition carries the full Standard rows plus the plugin row:

```yaml
- id: anchored-standard
  name: '@deepseek-ai/dsh-anchored-standard'
  config:
    variant: flash   # or pro (default)
```

For `variant: pro`, `bash` and `str_replace_editor` must be registered
on an ancestor layer, because `tools.restrict()` validates its allow-list
against known inherited tools (the shipped preset composition does this).

## Known Limitations and Deferred Work

- Exploration package: measured behavior (DeepSWE-class A/B) is not yet
  reproduced inside this repository; the shipped tests prove the mechanism
  (mask, anchor, promote, compaction restart) on a real loop harness, for
  both variants. The `flash` variant's score claim (w7 persona lifts
  Flash) is probe-level evidence from dsh-routing-suite, not an in-repo
  measurement.
- Promotion restores whatever the standing composition mounts: it does not
  itself add or remove Standard rows.
- `promoteOn` (`tool-call` vs `assistant-message` vs `either`) is not
  yet configurable; the current trigger is `either`.
- The `flash` variant deliberately does not inject near-field routing
  guidance: dsh-routing-suite's P21 shows guidance is negative on related
  task chains, and pi-dsh-minimal's controlled A/B found no score lift.
