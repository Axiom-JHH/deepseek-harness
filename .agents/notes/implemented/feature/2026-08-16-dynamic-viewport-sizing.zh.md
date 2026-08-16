# Agent Note：动态视口尺寸与对话框高度上限

Status: implemented

[English](2026-08-16-dynamic-viewport-sizing.md) | 中文

## Problem

还有十个表面按 `100vh` 定尺寸：菜单、弹窗、选择器、面板都以大视口为基准做钳制，移动端浏览器 chrome（地址栏、标签栏）压缩可视视口时会溢出。共享 Modal 完全没有高度上限——内容过高时溢出 `overflow: hidden` 的对话框卡片被裁剪。web 搜索块的滚动容器在 marker 意外过宽时裁剪而不是滚动。样式标准记录了 `dvh` 双声明降级（Safari 15 及更早不支持 `dvh`），但还没有消费方迁移。

## Decision

**动态视口降级一处模式，处处套用。** 每处 `vh` 尺寸在 `100vh` 兜底旁获得 `@supports (height: 100dvh)` 覆盖（RiskConfirmation 范本），应用于十个文件：ModelSelect、Menu、ImageLightbox、SubagentCatalogAction、SettingsRoot、AgentPresetSection、OnboardingModal、JobListAction、QuestionComposer、PlanReviewPanel。分数 `vh`（`52vh`、`60vh`）同样迁移为 `dvh`。

**共享 Modal 获得高度上限。** 对话框卡片钳制到 `calc(100vh - 48px)` 并带 `dvh` 覆盖，内容区仅在上限触发时滚动（`overflow-y: auto` + `min-height: 0`）。Modal 消费方自动继承修复，无需逐个改动。

**搜索块的滚动容器改为滚动而非裁剪。** `overflow-x: auto` 加入既有 `overflow-y: auto`；em 内边距仍覆盖已交付的 marker 宽度，auto 值是对更宽 marker 的防御性兜底。

## Alternatives considered

**直接把 `100vh` 换成 `100dvh`。** 拒绝：Safari 15 及更早会丢弃整个声明，钳制完全失效；双声明保留兜底并在支持处升级，正是已记录样式规则的规定。

**Modal 用视口百分比钳制（`max-height: 85vh`）。** 拒绝：固定偏移形式与其他浮层一致，并保持卡片在 24px 根内边距下居中。

**保留 WebBlock 裁剪、依赖 em 内边距。** 拒绝：内边距按契约覆盖已交付 marker，但更宽的 marker 是内边距吸收不了的回归；无溢出时 `auto` 零成本。

## Consequences

移动端表面跟随可视视口：URL 栏收起时菜单与选择器保持屏内，过高的弹窗内容在上限内滚动而不是被裁剪。桌面输出不变——桌面 `dvh` 等于布局视口，上限高于任何桌面内容高度。接受的代价：双声明在十个文件里增加约 40 行 CSS；超过上限的弹窗内容改为内部滚动而不是撑大卡片。

## Testing

改动纯 CSS，无 jsdom 可断言行为；桌面浏览器通道（`DSH_SNAPSHOT=replay`：approval-composer 短视口、conversation-column-overflow、settings-chrome——15/15）验证上限不移动桌面几何，弹窗内容滚动由既有短视口审批场景覆盖。真机可视视口行为由 tier-3 移动视口场景覆盖。
