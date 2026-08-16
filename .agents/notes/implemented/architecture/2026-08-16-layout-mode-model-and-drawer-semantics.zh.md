# Agent Note：布局模式模型与移动端抽屉语义

Status: implemented

[English](2026-08-16-layout-mode-model-and-drawer-semantics.md) | 中文

## Problem

三栏框架只有一个断点（`SIDEBAR_AUTO_COLLAPSE = 1024`，columns.ts）和一条移动端退路：低于它时侧栏自动收成常驻 56px rail，中心列吸收挤压。390px 手机上 rail 浪费 15% 屏宽，手动展开侧栏把中心列挤到 ~95px（网格挤压，不是抽屉），详情列被推导为 0 宽且无任何到达途径。当前布局词汇无法表达手机形态的表面：没有移动模式、没有覆盖/抽屉语义、没有底部弹层呈现。

## Decision

**由 ui-layout 拥有布局模式模型，移动宽度下采用抽屉与底部弹层呈现。**

- **模式推导**：`modeOf(viewport): LayoutMode` 是 columns.ts 中的纯函数，`LayoutMode = 'desktop' | 'tablet' | 'mobile'`。阈值：>= 1024 desktop（三栏）、768–1023 tablet（折叠到 rail）、< 768 mobile（抽屉语义）。契约冻结常量 `MOBILE_BREAKPOINT = 768` 与 `DRAWER_MAX_WIDTH = 280`；求解器保持 breakpoint-free（由 AppFrame 决策）。
- **传播**：`mode` 加入三个 SlotMap owner share（`SidebarOwnerProps` / `ConvOwnerProps` / `DetailsOwnerProps`），在 renderSlot 调用点注入——与 `collapsed`/`width` 同一通道。三个直接占用者就是全部消费者；无需框架扩展。若出现第四个消费者，升级到 `useLayoutMode` standard-kit seat 的路径保持开放。
- **抽屉**：移动宽度下 AppFrame 渲染 `grid-template-columns: 0 minmax(0, 1fr) 0`，侧栏列 fixed 定位覆盖在中心列之上（`width: min(280px, 80vw)`，translateX 移出画布，过渡用 `--ds-ease-in-out`）。现有 `narrowExpanded` 覆盖在移动宽度下就是抽屉开关（toggleSidebar 翻转它；setNarrow 的跨界复位保留）。AppFrame 内部 scrim 在点按时关闭抽屉；Escape 同样关闭。打开时焦点进入抽屉、关闭时返回先前聚焦元素。移动宽度下不渲染拖拽把手。
- **底部弹层**：移动宽度下详情列 fixed 定位在底部（`height: min(70dvh, 640px)`，translateY 移出画布），带自己的 scrim；Escape 关闭。桌面行为不变。
- **测试**：`modeOf` 有纯函数单测，含边界值 767/768/1023/1024；AppFrame 的抽屉/弹层分支由 app-frame.client.spec.tsx 的既有视口 mock 机制覆盖（全宽中心列、抽屉非挤压、scrim 点按与 Escape 关闭、移动宽度无拖拽把手）。移动视口 e2e 场景（apps/web/tests）将在浏览器层钉住同样的关系。

## Alternatives considered

**`useLayoutMode` 全局 standard-kit seat**（ui-slots 接口 + runtime GlobalStandardProps merge + SlotRendererHost observable + standardKit 绑定，与 useSessions 同构）。暂不采用：三个直接占用者就是完整消费者集合，owner params 无需框架改动，而新框架扩展点需要 main-thread arbitration。保留为升级路径——本 note 的决策不排除它；出现第四个消费者时应更新本 note。

**特性组件里用 CSS 媒体查询断点。** 拒绝：jsdom 不实现 matchMedia，行为在 tier 2 不可测；断点是布局事实，属于框架拥有者，与主题对 prefers-color-scheme 的单一拥有者先例一致。

**独立移动 bundle/profile。** 拒绝：约 30 个客户端插件将双份维护；移动端是一个表面的呈现模式，不是第二个表面。

**移动宽度下保持详情列推导为 0。** 拒绝：手机上将无法查看工具调用详情；底部弹层复用"0 宽挂载"技巧。

**断点做成已验证 Config 字段。** 拒绝：没有部署差异化需求；沿用冻结常量先例（SIDEBAR_AUTO_COLLAPSE）。仅当某部署确实需要不同阈值时再考虑。

## Consequences

桌面与 tablet 路径逐字节不变：每个新分支都以 `data-mode='mobile'` 门控，因此已提交的桌面 golden（conversation-column-overflow、composer-tab-geometry、lifecycle-chrome）保持不变，已用 DSH_SNAPSHOT=replay 验证。移动端获得全宽中心列、打开时不挤压中心的抽屉侧栏、以及可达的详情底部弹层。接受的代价：抽屉焦点处理在开合时移动焦点，但尚未圈定 Tab（aria-modal 焦点圈定推迟）；详情弹层先于用户入口落地（openDetails 已实现但无人调用——入口将在方案 PR-6 中桌面与移动一起落地）；Trajectory 固定 320px 单元格在弹性化工作落地前仍溢出移动中心列，因此移动 e2e 在此之前不得断言 Trajectory 几何。`useLayoutMode` standard-kit seat 仍是出现第四个模式消费者时的文档化升级路径。