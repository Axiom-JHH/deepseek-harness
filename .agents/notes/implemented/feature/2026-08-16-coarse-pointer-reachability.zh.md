# Agent Note：悬停专属控件的粗指针可达性

Status: implemented

[English](2026-08-16-coarse-pointer-reachability.md) | 中文

## Problem

各功能包里有十几处仅悬停可见的控件在触屏上不可达：工作区行操作（默认 display none，悬停才出现）、工具/技能 inspect 药丸（opacity 0 到悬停）、轨迹请求边界标签、agent 预设图标提示。HoverCard 完全没有触屏打开路径。样式标准（web-styling.md「响应式与触控」小节，在移动底料变更中记录）要求每个仅悬停显隐在粗指针下保持可见并保留键盘焦点兜底。先考虑过主题层一刀切覆盖，但技术上不可行：CSS Modules 会把局部类名哈希化，全局样式表无法定位各包规则；元素级一刀切规则（button { opacity: 1 }）无法撤销 display 切换，还会抹平刻意的降透明状态。

## Decision

**逐包守卫迁移，MessageIconActions 为范本。** 每处交互性的仅悬停规则移入 `@media (hover: hover) and (pointer: fine)`，可见态作为默认（粗指针可见，不支持该媒体查询的引擎也可见），`focus-visible` 保留在守卫之外作为键盘兜底：

- ui-workspace `Rows.module.css`：行操作按钮默认可见；fine 指针隐藏并在行悬停时出现；行时间仅在 fine 指针悬停时隐藏；行菜单打开时两者固定显示/隐藏，与指针无关。
- ui-tool `ToolRow.module.css` 与 ui-skill `SkillRow.module.css`：轨迹 inspect 药丸默认可见；fine 指针悬停时出现。
- ui-trajectory `TrajectoryTable.module.css`：请求边界控件标签默认可见；fine 指针悬停时出现。
- ui-agent-preset `AgentPresetSection.module.css`：图标按钮提示标签默认可见；fine 指针悬停时出现。

**HoverCard 支持触摸点按打开。** 包装元素记录每次按下的指针类型；触摸按下后的 click 打开卡片（无停留延时），鼠标 click 保持原有锚点语义（行选中、菜单触发）。触摸按下已打开的卡片仍由既有 capture 处理器关闭，`pressClosedRef` 标记让配对的 click 消费这次关闭而不是立即重开——React 会在 pointerdown 与 click 之间刷新离散事件，click 闭包看到的已是关闭态，不加标记就会马上重开。

**装饰性悬停互换按名豁免**：工作区 chevron/folder 互换、技能与披露行的 chevron 互换、侧栏 rail 图标互换、消息压缩图标互换。它们在粗指针下各自保有可用的默认状态（或 focus-visible 路径），不承载任何用户无法以其他方式触达的操作。

**实测修正此前调研结论**：Playwright 的 `hasTouch: true` context（以及 `devices['iPhone 13']`）会翻转 CSS 媒体查询——`(pointer: coarse)` 与 `(hover: none)` 都匹配。此前「浏览器通道无法覆盖粗指针 CSS 分支」的结论是错的；tier-3 移动场景可以直接断言这些规则。

## Alternatives considered

**ui-theme 在 `(hover: none), (pointer: coarse)` 下做全局覆盖。** 拒绝：CSS Modules 哈希化局部类名，任何全局选择器都无法命名各包规则；元素级一刀切规则（button { opacity: 1 }）无法撤销 display 切换，还会抹平刻意的降透明状态（disabled、unavailable）。

**只改 HoverCard 行为，不动各处 CSS 显隐。** 拒绝：各包显隐才是不可达控件的主体；守卫迁移是机械改动，一次把已记录的契约落实到整个表面。

**保留悬停显隐，靠未来的移动 e2e 兜底。** 拒绝：契约已记录，逐包改动就是它的实现；为「无守卫的悬停 CSS」建新的机械门禁对当前表面规模而言过度。

## Consequences

粗指针可以触达表面搭载的全部交互控件：行操作、inspect 药丸、请求边界标签、预设提示默认可见，HoverCard 可点按打开。fine 指针桌面输出逐字节不变（浏览器通道在桌面视口验证）。接受的代价：粗指针下行时间与操作按钮同时可见（fine 指针悬停才隐藏），窄行略显拥挤；触摸打开的 HoverCard 没有点按外部关闭（再点一次锚点关闭）；豁免的装饰性互换保持仅悬停。

## Testing

HoverCard 的触摸路径由三个组件测试钉住（触摸点按无停留打开；点按已开卡片会关闭且配对 click 不重开；鼠标 click 保持锚点语义），位于 `packages/client/ui-primitives/tests/hover-card.client.spec.tsx`。CSS 守卫迁移没有可断言 jsdom 行为（jsdom 不实现 matchMedia），由桌面浏览器通道验证（`DSH_SNAPSHOT=replay`——conversation-column-overflow、lifecycle-chrome、message-actions，16/16），并将在移动视口场景中用 `hasTouch`（实测会翻转媒体查询）在粗指针下断言。
