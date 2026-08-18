# Agent Note：anchored-standard 两阶段 preset（探索结论）

Status: proposed

[English](2026-08-18-anchored-standard-two-phase-preset.md) | 中文

## 问题

`minimal` preset 让会话永远停留在两个工具上；`standard` preset 一上来就挂出完整目录。社区测量（`dsh-anchored-standard`、DeepSWE A/B 运行、pi-dsh-minimal）表明 V4 模型对 API 可见的**首次请求**表面有强条件依赖：minimal 工具对锚定 `We need… / I need…` 轨迹，而富目录会以 `Let me…` 开场。我们探索了"两阶段 preset——minimal bootstrap 表面，首个 durable assistant 消息或 tool call 后 promote 到完整 Standard 目录"能否在不改 harness 源码的前提下，以纯 preset 包实现。

## 探索结果（已实测）

可以。独立插件包（`packages/preset/anchored-standard`）在既有扩展点上实现了完整两阶段行为，由真实 loop harness（AgentRegistry + AgentLoop + 脚本化 mock adapter）验证：

- **Bootstrap 表面**——`agent.ctx.tools.restrict({ allow: ['bash', 'str_replace_editor'] })` 遮蔽继承工具；`complete: true` persona 段锚定官方一行 persona；`suppressRuntimeContext()` 抑制 AGENTS.md / 技能目录注入。三者都返回 disposer。
- **Promote**——插件监听 `agent/session-start`（在首次 prompt assembly 之前触发）安装 bootstrap 表面，并在 agent 作用域的 `session/event` 流上等待首个 `assistant/message` 或 `tool/call`，随后释放全部三个 narrowing。standing Standard 行始终挂载；释放即整个 promote。
- **Compaction**——`compaction/start` 重启 bootstrap 周期。
- **逐 agent 隔离**——阶段状态是 Agent 键控的 WeakMap；restriction 与 section 落在 agent 自己的 scope 层，兄弟 agent 保持完整目录。

真实 harness 上 4/4 测试通过（mask + 锚定、首 tool call 自动 promote、compaction 重启、表面定义）。

## 关键机制发现

- agent 的 scope key 是 **agent 对象本身**（`createScope(loopCtx, this)`），不是 `{ agent: id }`；查询/装配必须传 agent 对象。
- `tools.restrict()` 会用 allow-list 校验已知工具——preset 组合必须在祖先层注册 `bash` 和 `str_replace_editor`，否则会话启动时 restriction 直接抛错。
- `compaction/start` 是 `dsh-compaction` 通过 declaration merging 扩展的 `SessionEventMap` 成员；监听包需要 type-only import 该包类型。
- session-start 监听器必须注册在插件的上下文上（而非 setup 内部），这样挂载下每个 agent 都被收窄；逐 agent 的 `session/event` 监听器装在 agent 作用域，scope-filtered dispatch 只投递该会话的事件。

## Flash 变体（2026-08-18 补充）

调研 dsh-routing-suite 的测量（双模型矩阵、P8-Flash、P10、P21）后，探索继续加入 `flash` 变体：

- V4 Flash **对目录免疫**（B 矩阵：完整 21 工具目录下仍 minimal-like），因此 `flash` 变体**不做工具 restrict、不做运行时上下文抑制**——完整 Standard 目录从请求 #1 就可见。
- `flash` persona 采用 dsh-routing-suite router-core（MIT）实测的 **w7 weak 路由文本**（分类 + 回忆 + 防跑题 + 深度-收敛）：Flash 在 weak persona 下自路由最强（判别 +4.0..+4.7，Pro 为 +2.3..+3.3），收敛句是单任务完成率保持 100% 的成分（P10/P23）。
- **不注入近场引导**：P21 表明引导在相关任务链上为负（deep 46% < baseline 63%），pi-dsh-minimal 的受控 A/B（4/11 vs 5/10，p=1.0）也未发现分数提升。
- 两个 shipped preset 现在消费本插件：`anchored-standard`（variant: pro）与 `anchored-flash`（variant: flash），位于 `apps/cli/config/agent-presets/`，已在 cli resolver manifest 登记。

测试：真实 loop harness 6/6（pro：mask+锚定、自动 promote、compaction 重启；flash：仅 persona 锚定保持目录可见、promote 释放 persona 锚定）。

待办：flash 变体的分数主张是探针级（dsh-routing-suite），非仓库内测量；下一步是 DeepSWE 级 A/B 对比 `anchored-flash` vs `standard` vs `minimal`（Flash 模型）。

## 决策（提议）

保持为 proposed 探索：机制已证明，但**行为主张**（首请求工具 schema 锚定 V4 轨迹）是社区测量的，未在本仓库内复现。在作为官方 preset 发布或并入 `standard` 之前：

1. 复现 DeepSWE 级 A/B（或仓库内分数级评估），对比 `anchored-standard` vs `minimal` vs `standard`。
2. 决定 `promoteOn` 可配置性（当前硬编码为 `either`）。
3. 决定 promote 后是保留 Standard persona 首句（pi-dsh-minimal 保留官方 persona 首句）还是完全回到 Standard persona。

## 备选方案

- **把整个 Standard 组合复制进新 preset**——否决：重复；插件方式复用 standing Standard 挂载。
- **改 agent loop 实现首请求收窄**——否决：无必要；扩展点零源码改动覆盖该行为。wire 级 `tool_choice: none` 控制（Think-Execute 变体）需要 LLM 层改动，但核心 anchored-standard 行为不需要。
