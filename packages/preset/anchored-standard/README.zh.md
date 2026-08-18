# dsh-anchored-standard

[English](README.md) | 中文

两阶段 anchored-standard preset：会话先以窄表面启动，在首个 durable assistant 消息或 tool call 之后 **promote** 到完整 Standard 目录。

## 作用

官方 `minimal` preset 让会话永远停在两个工具上；官方 `standard` preset 一上来就挂出完整目录。社区测量（dsh-anchored-standard、DeepSWE A/B 运行）表明 V4 模型对 API 可见的首次请求表面有强条件依赖。本包提供两个变体，各匹配一个实测模型性质：

| 变体 | Bootstrap 表面 | 依据 |
| --- | --- | --- |
| `pro`（默认） | `bash` + `str_replace_editor`（restrict）、完整 minimal persona、无运行时上下文 | V4 Pro 对工具 schema 敏感：双工具 RL 面对锚定 `We need…` 轨迹 |
| `flash` | 仅 persona（w7 weak 路由文本）；完整目录保持可见 | V4 Flash 对目录免疫（dsh-routing-suite 双模型矩阵）；w7 persona（分类 + 回忆 + 防跑题 + 深度-收敛）是其实测最优自路由文本 |

| 阶段 | 表面 | 触发 |
| --- | --- | --- |
| Bootstrap（请求 #1） | 变体对应的窄表面 | 会话启动 |
| Promoted（后续请求） | 完整 Standard 目录与 persona | 首个 durable `assistant/message` 或 `tool/call` |
| Compaction 之后 | 重新 bootstrap | `compaction/start` |

插件用返回 disposer 的注册收窄每个 agent 的 scope（`tools.restrict()`、`complete: true` persona 段、`suppressRuntimeContext()`——`flash` 变体只用 persona 段），并在 promote 时释放，因此一个 standing preset 挂载即可服务两个阶段。阶段状态由 durable 会话事件推导，resume 与 reload 保持一致。`flash` persona 文本改编自 dsh-routing-suite 的 router-core（MIT）。

## 使用

两个 shipped preset 使用本插件：`anchored-standard`（`variant: pro`）与 `anchored-flash`（`variant: flash`），都在 `apps/cli/config/agent-presets/` 下。组合携带完整 Standard 行加插件行：

```yaml
- id: anchored-standard
  name: '@deepseek-ai/dsh-anchored-standard'
  config:
    variant: flash   # or pro (default)
```

`variant: pro` 要求 `bash` 与 `str_replace_editor` 注册在祖先层，因为 `tools.restrict()` 会用 allow-list 校验已知继承工具（shipped preset 组合已满足）。

## 已知局限与待办

- 探索包：仓库内尚未复现 DeepSWE 级分数行为测量；随包测试在真实 loop harness 上证明机制（mask、锚定、promote、compaction 重启），两个变体均覆盖。`flash` 变体的分数主张（w7 persona 提升 Flash）是 dsh-routing-suite 的探针级证据，非仓库内测量。
- Promote 恢复的是 standing 组合挂载的内容：它本身不增删 Standard 行。
- `promoteOn`（`tool-call` vs `assistant-message` vs `either`）尚不可配置；当前触发为 `either`。
- `flash` 变体刻意不注入近场路由引导：dsh-routing-suite 的 P21 表明引导在相关任务链上为负，pi-dsh-minimal 的受控 A/B 也未发现分数提升。
