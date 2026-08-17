# Agent Note：详情面板卡片级入口

Status: implemented

[English](2026-08-16-details-panel-card-entry.md) | 中文

## Problem

详情面板（所选工具调用的参数与输出）没有任何用户入口：`ChatViewInjected.openDetails` 已实现（在共享聊天 store 中选中调用，再打开面板）但从未接线到任何组件，组装后的应用无法到达它——桌面的详情列与移动端的底部弹层都不可达（ui-conversation README 记录了该缺口）。

## Decision

**工具调用卡片就是入口。** `ToolCallTree` 的逐调用行（`.callRow`）在点击时打开详情：通过 `openDetails({ turnSeq, callId })` 选中被点击的调用，既有 inject 面揭示面板。点击处理器忽略嵌套调用行（`data-chat-call-id` closest 检查——子调用点击目标是子调用自身，其处理器会运行）与交互控件（按钮、链接、role=button——inspect 药丸保持其跳轨迹语义）。`turnSeq` 来自节点的 `location`（turn 或 step 分支）；未解析的 location 让卡片保持惰性，而不是捏造轮次。调用已贯穿 owner 链：`ChatNodeOwnerProps` 新增 `openDetails`，ChatView 从 inject 面解构它并经 ChatNodeSeat 传给 `conversation.chat.node` 渲染器。

面板本身不变：它读取共享选中态，`layout.openDetails` 在面板已打开时是 no-op，因此点击另一个调用会在原位切换选中。

## Alternatives considered

**让 inspect 药丸走详情。** 拒绝：`inspectCall` 刻意跳转轨迹视图；把详情并入它会耦合两种导航意图到同一个控件并移除轨迹路径。

**每张卡加专用详情按钮。** 拒绝：给每个工具卡增加 chrome 密度，而卡片主体已提供该入口；卡片级点击保持表面不变。

**逐个原子视图加 onClick。** 拒绝：卡片容器在递归树组件中一次性拥有入口，无需触碰每个已注册的工具视图。

**卡片级键盘激活（role=button/tabIndex）。** 推迟：inspect 药丸仍是调用检查的键盘路径（轨迹视图）；把整卡提升为按钮会搅动可访问性树，而该入口只是主路径上的便利。

## Consequences

桌面与移动端通过同一手势到达详情面板：点击工具调用卡片，查看其参数与输出（桌面列 / 移动底部弹层，来自布局模式工作）。详情面板保留关闭按钮与按调用键控的视图。接受的代价：键盘用户仍走 inspect 药丸（无卡片级 tab 停靠点）；未解析的节点 location 保持惰性而非猜测轮次；点击处理器的 closest 检查是卡片与嵌套卡语义之间的唯一守卫。

## Testing

`packages/client/ui-tool/tests/tool-call-tree.client.spec.tsx` 的三个组件测试钉住入口：卡片点击用节点轮次与调用 id 打开详情；嵌套调用点击以嵌套调用为目标（一次调用、正确 id）；未解析 location 保持惰性。全量 GUI 套件（3760 测试）与 details-session-lifecycle 浏览器场景原样通过。
