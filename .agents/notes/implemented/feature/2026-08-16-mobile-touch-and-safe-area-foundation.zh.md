# Agent Note：移动端触控与安全区底料

Status: implemented

[English](2026-08-16-mobile-touch-and-safe-area-foundation.md) | 中文

## Problem

Web GUI 没有任何移动端基础层：安全区嵌入量从未被消费（`env(safe-area-inset-*)` 全仓 0 命中）、viewport meta 缺 `viewport-fit=cover`、点按反馈闪出 UA 高亮、双击缩放延迟每一次控件激活、应用壳层在 overscroll 时仍然回弹。主题表也没有触控目标常量，后续"粗指针命中区 44px"的逐特性改造就不得不在每个包里各自发明一个。样式规范同样没有记录媒体查询政策，而[样式系统笔记](../process/2026-07-19-web-styling-system.md)要求在采用任何新媒体查询类别前先记录。

## Decision

**shell 与主题拥有移动端基础层；功能包只消费 token。**

- `apps/web/index.html` 的 viewport meta 加 `viewport-fit=cover`（浏览器随后才向 `env()` 报告真实嵌入量），并加 `theme-color` meta 让移动浏览器 chrome 与 DeepSeek 品牌色调一致。
- `ui-theme` 的 `design-platform.css` 在 `body` token 块中一次性解析环境嵌入量为 `--dsw-safe-{top,right,bottom,left}`（各带 `0px` 回退，非刘海设备与桌面读到 0），并声明 `--dsw-touch-target: 44px` 作为粗指针命中区下限。按构造与主题无关：明暗两个 alias 块继承同一声明。
- shell 的 `web/src/base.css` 增加触控基础层：`html` 上 `-webkit-tap-highlight-color: transparent` 与 `overscroll-behavior: none`，交互元素（按钮、链接、输入、label）上加 `touch-action: manipulation`。选择器清单刻意排除滚动容器与框架拖拽把手——它们保留自己的 `touch-action` 值；`manipulation` 不继承，但限定清单让意图明确。
- `docs/web-styling.md` 记录"响应式与触控"小节：允许的三种媒体查询用途（交互能力、减少动态效果、视口呈现）、`dvh` 双声明降级写法、安全区 token 消费规则、粗指针命中区下限。

shell 基础层是触控默认值的唯一归宿；功能包不重复定义。安全区 token 只在表面必须避开刘海或手势条时消费——逐表面接入随功能包（侧栏 rail、composer、对话框）在后续变更中落地。

## Alternatives considered

**各功能包局部查询 `env(safe-area-inset-*)`。** 拒绝：嵌入量是共享环境事实；在主题 token 块中一次性解析只有一个定义归宿，包内引用 `--dsw-safe-*` 与语义别名无异。

**`*` 全局 `touch-action: manipulation`。** 拒绝：一刀切规则会在精神上覆盖框架拖拽把手的 `touch-action: none`，并干扰未来的手势工作；交互元素清单陈述了意图。

**只在 `body` 上 `overscroll-behavior: none`。** 拒绝：滚动链可能起源于 `html`；`html` 上的 `none` 覆盖应用壳层。内部滚动容器保留局部 `contain` 值，基础层不触碰。

**shell 基础层里加 `pointer: coarse` 媒体查询。** 拒绝：命中区下限是逐控件的关注点，由功能包在控件渲染处应用；基础层只提供 token 与已记录的规则。

## Consequences

iPhone 刘海与手势条不再遮挡消费 token 的表面；点按无双击延迟与 UA 高亮闪烁；应用壳层不再回弹。桌面输出不变——这些声明在桌面是无操作或移除 UA 默认，因此任何快照 golden 都不移动。接受的代价：`theme-color` 是单一静态值，无法跟随明暗偏好；安全区 token 在逐表面接入落地前保持惰性。已记录的媒体查询政策正是样式系统笔记在后续 `pointer: coarse` 命中区工作之前要求的先决条件。

## Testing

基础层声明是全局 CSS，无组件行为；`pnpm run build:web` 证明样式表可编译，web 浏览器通道（`DSH_SNAPSHOT=replay pnpm run test:web`）证明桌面视口下没有任何组装 golden 移动。token 消费与粗指针规则由后续功能包变更和移动视口 e2e 场景钉住。
