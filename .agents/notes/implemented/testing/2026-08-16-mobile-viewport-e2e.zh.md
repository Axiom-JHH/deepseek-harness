# Agent Note：移动视口浏览器 e2e 场景

Status: implemented

[English](2026-08-16-mobile-viewport-e2e.md) | 中文

## Problem

移动端工作（布局模式、抽屉、粗指针可达性、动态视口）有单测与桌面浏览器覆盖，但在手机视口下没有浏览器级门禁：没有真实引擎跑过移动模式。四个分支的集成暴露出此前通道看不到的三个真实缺陷——fixed 定位侧栏脱离 grid 流（中心列被放进 0 宽轨道）、缺 `SIDEBAR_COLLAPSED` import 导致 root 插槽运行时崩溃、owner 类型 `mode` 字段破坏消费方测试编译。移动表面在进一步改动获得回归保护之前需要 tier-3 场景。

## Decision

**`apps/web/tests/mobile-viewport.e2e.ts`：手机视口 + 触摸仿真的 keyless 零模型场景。** scaffold 启动真实组合（`launchWebScaffold({})`，hero 态，无 fixture、无 replay 行）；页面以 390x844 打开，带 `hasTouch: true` 与 `isMobile: true`。实测事实：`hasTouch` context 会翻转 CSS 媒体查询——`(pointer: coarse)` 与 `(hover: none)` 都匹配——所以粗指针样式分支与布局断言在同一页面加载上运行。

五个断言钉住契约：

1. 触摸 context 报告粗指针媒体查询（环境健全性）。
2. frame 渲染 `data-mode='mobile'` 且模板为 `56px minmax(0, 1fr) 0`（rail 轨道 + 中心列 + 无详情轨道），无横向页面滚动，会话列填满中心轨道（回归点：中心列塌缩为 0 宽）。
3. 侧栏以抽屉打开：`data-drawer-open` 翻转，grid 轨道与中心宽度不动（抽屉，非挤压），测试末尾恢复关闭态供后续场景使用。
4. Escape 与 scrim 点按都关闭抽屉。
5. composer 在屏内可见，textarea 达到 16px iOS 缩放下限。

断言是几何关系与布尔，绝不用绝对坐标（conversation-column-overflow 先例）。场景不带 golden：关系本身就是稳定事实，且抽屉的可访问性树不随开合变化，aria 快照会是空转。

## Alternatives considered

**种子会话场景断言粗指针行操作。** 推迟：需要会话种子路径与 fixture；hero 态场景钉住的是种子断言所依赖的布局契约。当行操作可见性需要自己的门禁时再作为第二个场景加入。

**为抽屉状态提交 aria golden。** 拒绝：抽屉是视觉变换（fixed 定位），开合时可访问性树完全相同，Playwright aria 快照无法表达几何。

**断言精确中心宽度。** 拒绝：会话滚动容器自带内边距；契约是中心列填满轨道，不是像素级内宽。

## Consequences

移动布局契约成为 CI 门禁：抽屉非挤压关系、rail 入口、粗指针环境、composer 下限全部在必需 web 通道中 keyless 运行。撰写本场景的集成运行发现并修复了三个真实 PR-2 缺陷（grid-column 钉位、缺失 import、消费方测试的 owner 类型连带）——证明此前逐分支验证看不到组装后的移动模式。接受的代价：场景只驱动一个固定手机视口；其他断点与种子行操作断言留待未来场景。

## Testing

场景本身就是测试：`DSH_SNAPSHOT=replay pnpm exec vitest run --config vitest.web.config.ts apps/web/tests/mobile-viewport.e2e.ts`（5/5），桌面回归通道（conversation-column-overflow、lifecycle-chrome，12/12）证明集成分支没有移动桌面输出。
