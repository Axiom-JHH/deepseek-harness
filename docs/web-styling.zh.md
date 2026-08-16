# Web UI 样式参考

[English](web-styling.md) | 中文

本文规定浏览器客户端包的样式职责归属与组件规则。当前 token 值位于 [`packages/client/ui-theme/src/styles/`](../packages/client/ui-theme/src/styles/)；本文不重复这份由源码生成的清单。

## 职责归属

[`ui-theme`](../packages/client/ui-theme/README.md) 负责 `--dsw-*` 静态色阶、语义别名、排版、动效、渐变、阴影、滚动条样式以及明暗主题偏好。[`ui-layout`](../packages/client/ui-layout/README.md) 将解析后的主题快照应用到文档。功能包使用语义别名，不得另行定义全局主题。

全局样式表归 `ui-theme/src/styles/` 所有。组件样式以 CSS Modules 形式放在组件旁。当某个值属于该组件的布局或呈现约定时，组件可以定义局部自定义属性；共享颜色、排版、层级和动效属于主题包。

## 组件规则

- 使用 CSS Modules 和 `clsx`；不得添加组件库或 Tailwind。
- 功能组件使用 `--dsw-alias-*` 语义 token。不得复制静态色板值或在其中写入颜色字面量。
- 功能组件 CSS 不得包含主题选择器。明暗主题覆盖属于主题所有方。
- 字体大小必须与行高配对；已有角色匹配时使用主题排版变量。
- 当组件约定要求保留列结构时，源码文本、终端输出和 diff 行不得换行；使用共享滚动条样式，不得定义组件专用滚动条选择器。
- 呈现规则写在 CSS 中。React 内联样式可以传递组件局部自定义属性值，但不得编码主题分支。
- 添加过渡动画或仅悬停可见的控件时，保留清晰可见的键盘焦点和减少动态效果行为。

## 响应式与触控

布局断点属于 [`ui-layout`](../packages/client/ui-layout/README.md) 的布局事实，通过 owner props 传给组件——功能组件不得自行推导断点。CSS 媒体查询仅允许本节记录的三种用途；采用任何其他媒体查询类别必须先记录到本节（[样式系统笔记](../.agents/notes/implemented/process/2026-07-19-web-styling-system.md)）。

- **交互能力**——`@media (hover: hover) and (pointer: fine)` 守卫仅悬停可见的控件；粗指针下控件保持常显或通过点按打开。每个仅悬停显隐都要保留 `focus-within` 键盘可见兜底（MessageIconActions 为范本）。`@media (pointer: coarse)` 同时把交互命中区提高到至少 `var(--dsw-touch-target)`（44px）。
- **减少动态效果**——仅 `prefers-reduced-motion`，保持不变。
- **视口呈现**——`@media (max-width: …)` 仅用于局部呈现（卡片堆叠、对话框）；它不得决定框架结构或面板模式，那些属于 ui-layout 的断点常量。

视口尺寸使用动态单位并带双声明降级（先 `height: 100vh`，再 `@supports (height: 100dvh) { height: 100dvh }`），因为 Safari 15 及更早版本不支持 `dvh`。安全区嵌入量在主题样式表中一次性解析为 `--dsw-safe-{top,right,bottom,left}`，只在必须避开刘海或手势条的表面上消费。shell 基础层拥有触控默认值（点按高亮、回弹滚动、双击缩放）；功能包不得重复定义。

## 变更系统

在所属 `ui-theme` 样式表中添加或修改共享 token，然后在功能包中使用其语义别名。公共样式约定发生变化时，更新所属包的参考文档。视觉行为遵循[测试策略](testing.md)；[样式系统 Agent Note](../.agents/notes/implemented/process/2026-07-19-web-styling-system.md) 记录框架依据。