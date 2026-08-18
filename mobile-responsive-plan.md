# DSH Web GUI 移动端响应式支持 · 系统化实施方案

> 状态：调研完成；PR-1/2/3/4/5/6 全部实施完成并推送 fork（2026-08-16）。
> 集成验证发现并修复：PR-2 grid-column 错位、SIDEBAR_COLLAPSED 运行时崩溃、owner 类型测试破坏；PR-4 @supports 块位置与裸声明双重缺陷、Modal scrollbar rebind。
> 遗留：TrajectoryCell 弹性化；GIF 录制；PR 创建仍被 org 策略拦截。
> 进度：PR-1 ✅（见第 5 节）；PR-2 ✅——note 已转 implemented；columns.ts 模式层、AppFrame 抽屉/弹层/scrim/焦点、owner params、tier2 测试（modeOf 3 + mobile 4）全部落地；桌面 e2e 19/19 零 golden 移动。
> 关键简化（实现期发现）：抽屉/弹层完全复用现有 collapsed/narrowExpanded 语义——store 与 ui-sidebar/ui-conversation 消费方零改动，改动集中在 ui-layout 内部。
> 遗留：GIF 待录（PR-2 改变可见行为）；PR-5 移动视口 e2e 待建（含 drawer 非挤压断言）。本文是「读完即可开工」的实施蓝图：每个改动都有文件级落点、
> 门禁级验证、PR 级拆分。所有结论均出自对仓库源码、Agent Notes、docs 与 skills 的一手阅读。

## 0. 一句话结论

以 **ui-layout 的布局模式模型**（desktop / tablet / mobile）为单一决策点，以
**owner params 广播**为传播通道，以 **ui-theme 移动底料**（安全区、dvh、触控 token）为全局规则，
以 **apps/web 移动视口 e2e** 为回归门禁，按 6 个可独立合并的 PR 落地；不 fork 表面、
不在特性组件里造断点、不把断点做成配置项。每一步都符合仓库「谁拥有谁改、
测试描述行为、快照管输出、非平凡变更带 Agent Note、可见 GUI 变更带 GIF」的社区规范。

## 1. 社区规范与理念（影响方案形态的硬约束）

### 1.1 价值观 → 方案的推论

| 规范 | 出处 | 对方案的推论 |
|---|---|---|
| foundation over blast radius | 根 AGENTS.md：prefer the correct foundation over compatibility shims | 断点机制可以重构 ui-layout（如 mode 模型），但一次性更新全部引用，不写兼容垫片 |
| 注册即效果 | AGENTS.md：every contribution goes through ctx.effect()/ctx.on() | 新能力全部挂既有扩展点（slot 注册、ctx.layout、store actions），不新增全局机制 |
| 谁拥有谁改 | capability-seam 笔记 + web-styling.md：ui-theme owns tokens；ui-layout owns 布局 | 断点策略归 ui-layout；特性组件零媒体查询、零字面宽度；移动底料 token 归 ui-theme |
| model-visible ⟺ logged | AGENTS.md | 布局响应是纯呈现，不进 session log；移动端若新增模型可见输入才需要新 session event（本方案没有） |
| 测试描述行为 | AGENTS.md | 改断点行为时同步改测试并在 PR 解释 |
| Agent Note 制度 | .agents/notes/README.md | 非平凡变更同 PR 附 note（proposed → implemented 三元组，中英 + sidecar） |
| snapshot 回放制度 | docs/testing.md：keyless scenario in the same PR | 可见 GUI 变化必须更新 apps/web/tests/snapshots/；快照固定视口、禁不稳定布局 |
| 双语文档 | docs/AGENTS.md：Pairs update together | web-styling.md/.zh、note 三元组成对更新；产品文案中文、代码注释英文 |
| 文档门禁 | pnpm run doc-sync | 改 web-styling 与 notes 走 verify-md-links / budgets / agent-note-format |
| PR 栈文化 | AGENTS.md：Split independent changes | 本方案天然拆成 6 个 PR 栈，可独立评审合并 |
| 标签制度 | unified-github-label-taxonomy：area/web covers browser GUIs | 每个 PR：kind/feature + area/web |
| 无硬编码可调项 | AGENTS.md | 断点阈值是「部署无关的 UI 常量」，沿用 SIDEBAR_AUTO_COLLAPSE 冻结先例；有部署需求再升级 Config 字段 |
| 引入媒体查询须先记录 | web-styling-system 笔记：adopting nested/custom-media requires recording it in web-styling.md first | 方案首批 @media（pointer: coarse 触控目标）必须先写进 web-styling.md 响应式小节 |

### 1.2 贡献流程（idea → merge）

proposed note（含 Alternatives considered）→ 实现（slot/store/inject 扩展点）→ 检查阶梯
（test:gui 秒级内环 → 可见输出变化时 DSH_SNAPSHOT=replay pnpm run test:web →
PR 前 dsh-pre-push-checks 按 diff 选最小集合）→ CI（Linux PR 必跑只读浏览器快照 gate、
coverage、doc-sync 等）→ GIF 证据链（见 1.3）→ 双语文档同步。

### 1.3 UI 功能的特殊要求

- **GIF 强制**：record-browser-gif skill——「A pull request that changes product-user-visible GUI behavior MUST include a demonstration GIF」；用该 PR 分支树启动的真实服务器 + 真实 key + 真实模型回合录制；发布走 assets branch。→ 每个改变可见行为的 PR（尤其 PR-2 抽屉/弹层）都要配 GIF。
- **触摸手势的 e2e 合成限制**：reader-scroll-attribution 笔记记录：「The lane's Chromium cannot synthesize any non-wheel device scrolling」——CDP touch 手势与 dispatchTouchEvent 不移动滚动容器，键盘是唯一可用非滚轮原语。→ 移动 e2e 断言布局几何与可见性（滚动由既有 scroll-contract 覆盖），不尝试合成触控滚动。
- **快照纪律**：CI 只读 replay；record/refresh 仅本地且逐 diff 评审；新快照禁不稳定布局输出。

### 1.4 既有移动/响应式相关先例（方案要沿用的）

1. proposed/feature/2026-08-04-task-surface.md（未实现提案）：renderer 契约含 responsive layout，验收标准含 narrow layouts, both themes, and zh/en product chrome are covered by component tests——「窄布局进组件测试验收维度」已有先例。
2. implemented/bug-fix/2026-08-06-reader-scroll-attribution-observed-top-ledger：真实手机缺陷（on a phone the tail was effectively locked）修复 + e2e 触摸合成限制记录。
3. 窄视口 e2e 先例：approval-composer（短视口按钮几何）、produced-files（Keep the responsive sidebar available）、conversation-column-overflow（视口扫描 + 几何关系 golden，禁绝对像素）、chat-scroll-contract（700px + 触摸式 fling 仿真）。
4. ui-theme 的 matchMedia 仅服务 prefers-color-scheme（ThemeRuntime 拥有该媒体查询）——断点媒体查询若引入，归属参照此模式：布局拥有者，非组件；暗色「整表覆盖优于组件分支」先例可类推到断点策略（单一决策点 + 广播，而非各组件自判）。
5. 全仓已有 8 处视口宽度 @media 与 hover/coarse 守卫先例（见 3.1），方案是**推广既有模式**而非发明。

## 2. 现状架构事实（一手阅读确认）

### 2.1 组成结构
- WebUI 不是单体插件：bundle 层 packages/bundle/web-app/cordis.patch.yml 声明约 30 个 dsh.client 浏览器插件行 + host 行（webserver / web-runtime / connection / api-gateway）；插件层 packages/client/*（44 个包）各持一个 UI 特性；shell 层 packages/client/web 的 boot 内核（AppWebEntry）打包进 apps/web Vite 产物；host 层提供 HTTP/SSE 与 dist 服务。
- 组合唯一通道：ctx.slots.register({name, children, store, inject}, Component)；仅 root 是预置插槽，shell 只渲染 root。组件 props 由四个 share 派生（PropsRuntime / PropsRenderSlots / PropsStore / inject）。

### 2.2 布局现状（ui-layout）
- AppFrame 用 inline grid-template-columns 三栏（sidebar | center | details），computeColumns()（columns.ts）纯函数求解，求解器刻意 breakpoint-free；断点只在 AppFrame：viewport < SIDEBAR_AUTO_COLLAPSE(1024) 时侧栏自动收成 56px rail（narrow 标志 + narrowExpanded 覆盖存于 layout store，stores.ts）。
- 宽度契约：CENTER_MIN=640、SIDEBAR_MIN=264/MAX=420/DEFAULT=280、DETAILS_MIN=300/MAX=520/DEFAULT=360、SIDEBAR_COLLAPSED=56。窄于 ~696px 时中心列跌破设计下限，details 自动关成 0 宽（保持挂载不卸载）。
- 移动端现状：375px 手机上 = 56px rail + ~319px 聊天区；rail 常驻不可隐藏；「展开侧栏」是网格挤压（中心列被挤到 ~95px），不是抽屉；详情栏手机上完全不可达（且详情栏当前本就无用户入口——ui-conversation README Known Limitations 明示 openDetails 已实现但无人调用）。
- 拖拽把手 8px 命中条 + 12x32 hover 才可见的 pill；pointer capture + rAF 已就绪（触屏可拖），但无触控目标放大。

### 2.3 样式系统（ui-theme + web-styling 规范）
- --dsw-* token：324 静态 + 158 语义 alias，全部定义在 body 上，暗色走 body[data-ds-dark-theme] 覆盖。主题层零媒体查询（grep 证实；媒体查询只出现在 8 个特性包的局部样式里，见 3.1）。
- 规范（docs/web-styling.md + 2026-07-19-web-styling-system 笔记）：CSS Modules + clsx、禁 Tailwind/组件库、特性组件只用 --dsw-alias-*、字体大小不 token 化（px + 配对行高）、间距 4 的倍数、过渡只用 var(--dur*) var(--ease) 且只过渡 opacity/transform/background-color/shadow、滚动容器统一 .scrollable、PostCSS 插件当前为零（引入 nested/custom-media 必须先记录到 web-styling.md）。
- 交互契约：过渡与 hover-only 控件必须保留键盘焦点可见性与 reduced-motion 行为（MessageIconActions 已示范 hover:hover 守卫 + focus-within 兜底）。

### 2.4 组件 props 与 live data 通道
- 活数据三通道：父知道 → renderSlot 调用点 owner props；仅组件知道 → 本地 state；跨 entry/存活于 remount → 声明式 store。派生是 useMemo 纯函数，禁止自建订阅。
- owner params 先例：renderSlot('sidebar', { collapsed, width })——AppFrame 把求解结果作为 live owner params 传给占位组件（SidebarOwnerProps / ConvOwnerProps(空) / DetailsOwnerProps(空)）。
- 框架 hook 只有：useSession / useSessions / useWorkspaces / useStore / renderSlot + inject hooks 绑定。

### 2.5 测试与门禁（关键事实）
- tier1 协议同构（apiproxy 套件）；tier2 对象层 + 组件 jsdom（pnpm run test:gui = vitest run packages/client packages/host，秒级）；tier3 浏览器 e2e（pnpm run test:web，真实 Chromium + 进程内真实组合 + DSH_SNAPSHOT=replay/record/refresh；CI 强制 replay 只读比较，Linux PR 必需门，node-24-consumers 跑 webSnapshotGate）。
- 组件 spec 形态：首行 // @vitest-environment jsdom，props 直喂四 shares，store 用 createXXXStore().create()，视口用 window.innerWidth + mock getBoundingClientRect + ResizeObserver stub（app-frame.client.spec.tsx 先例）。
- 新增 e2e 文件需逐文件登记 tsconfig.host.json include（73 条先例）；fixture 目录 apps/web/tests/snapshots/<scenario>/，assertFixtureInventory + ReplayHandle.assertConsumed() 保证 fixture 不漂移；零模型调用场景（hero 态）无需 fixture。
- 覆盖率门禁 test:coverage 对 ui-layout/src、ui-conversation/src/client、ui-primitives 部分文件有豁免（GUI debt），改这些包靠 tsc + test:web 兜底。

## 3. 移动端问题全量清单（含证据）

### 3.1 先例与反直觉事实（方案的现实基础）

- **已有 8 处视口宽度 @media**（非零！）：TrajectoryTable.module.css:1787 @media (max-width: 760px) { .details { position: absolute; z-index: 5 } }（**详情弹层化先例**）、PluginInventorySettingsTab:275 (680px 卡片单列)、WorkflowRunPanel:249 / WelcomeNotice:32 / OnboardingModal:28 / DeepSeekOnboardingDialog:12 (560px)、QuestionComposer:369 / PlanReviewPanel:110 (720px)。
- **已有 pointer:coarse 先例**：AttachmentRail.module.css:78 @media (pointer: coarse) { .remove { opacity: 1 } }（**触屏 hover 常显先例**）。
- **已有 hover 守卫先例**：MessageIconActions.module.css:37 @media (hover: hover) 包住时间标签悬停显隐 + focus-within 兜底（**契约范本**）；HeroShell:93 (hover:hover and reduced-motion 守卫)。
- 响应式总体是 JS 驱动（断点在 TS 常量），CSS 媒体查询只解决局部呈现。

### 3.2 主题层一次可解决（PR-1）

1. meta/PWA：apps/web/index.html:5 无 viewport-fit=cover、无 theme-color/apple-mobile-web-app-capable；manifest.webmanifest:7 display: fullscreen、icons 仅 favicon.svg(sizes any)；全仓无 serviceWorker 注册。
2. 移动底料（全仓 0 命中）：safe-area-inset-* 与 -webkit-tap-highlight-color 均 0 处；overscroll-behavior 仅局部 contain（RiskConfirmation:10、PlanReviewPanel:69、QuestionComposer:130、TrajectoryTable:972/1039/1239、JsonTree:16-17、MarkdownText:177），body 无；touch-action 仅拖拽把手 none（AppFrame:62、TrajectoryTable:888、TrajectoryTimeline:57）。应一次性写入 web/src/base.css（现仅 html,body,#root height:100% + 字体，base.css:11-36）。
3. vh→dvh：11 处 vh；已达标仅 RiskConfirmation（@supports (height: 100dvh) 双声明）与 DirectoryBrowser:13（直接 100dvh）。待替换 9 处精确位置：Menu:67(100vh-24)、ModelSelect:73(100vh-96)、SubagentCatalogAction:54(100vh-140)、JobListAction:52(100vh-140)、OnboardingModal:9(100vh-48)、SettingsRoot:78(100vh-48)、ImageLightbox:23(100vh-80)、AgentPresetSection:347(52vh)、PlanReviewPanel:26 / QuestionComposer:20(60vh)。
4. 键盘/输入：composer seat 已 sticky bottom（ConversationRoot:251-256，z-index 7，mask 渐变 263-267）；textarea 字号 16px（InputBar:73，防 iOS 缩放已达标）；**visualViewport 全仓 0 使用** → iOS 键盘顶起/地址栏无适配，sticky bottom 有被键盘遮住风险（PR-4）。
5. 长词兜底已达标：MarkdownText:7 / ContextBody / InputBar:243 的 overflow-wrap: anywhere 已存在。
6. **容器查询已有先例**：PermissionSelect:68 @container 460、InputBar:299 container-type——PR-4 推广此模式，不新引入机制。

### 3.3 各特性包分别改（PR-3..N）

1. **hover-only 显隐**（触屏不可见，全仓仅 2 处 @media(hover:hover) + 1 处 @media(pointer:coarse) 有守卫，其余均无）：
   - ui-layout AppFrame.module.css:92-102 details 拖拽 pill opacity 0→hover 1（12×32）；:58 把手仅 8px 无触屏加宽；
   - ui-workspace Rows.module.css:153-155 chevron/folder hover 互换、228-238 .rowActions display:none→hover（16px 行操作按钮触屏不可达）；
   - ui-tool ToolRow.module.css:159/163 inspectButton；toolviews/bash-sample.module.css:147-155、215-226；
   - ui-skill SkillRow.module.css:67-75、178-187；ui-primitives DisclosureRow.module.css:52-60；
   - ui-trajectory TrajectoryTable.module.css:277-313（带 focus-visible 兜底）、1094/1222/1526/1638；
   - ui-agent-preset AgentPresetSection.module.css:242-252；ui-sidebar SidebarRoot.module.css:154-164（rail 展开提示仅 hover）；
   - ui-primitives HoverCard.tsx:184-193 仅 onPointerEnter/Leave 触发——触屏无打开途径（width 244px 固定、仅底边钳制，右缘可溢出）。
   - 已正确守卫的范本：MessageIconActions（hover:hover + focus-within）、AttachmentRail（pointer:coarse）、HeroShell。
2. **触控目标 < 44px 代表**：rail 56px 内 36px 图标（SidebarRoot:146-149）；iconButton 28px（SidebarRoot:132-133、Modal:66-67、MessageIconActions:53-54、InputBar:331-332、TrajectoryTable:942、SettingsRoot close 28）；ChatView:177-178 toBottom 34px；AttachmentRail remove 18px / arrow 24px；JsonTree:183 expander 8px；Menu item min-height 40（compact 26 / dense 34）；ModelSelect option 38；ImageLightbox close 36；Button sm 28。
3. **固定宽度溢出**：TrajectoryCell:125 与 TrajectoryTurnHeader:36 的 width 320（4×71+3×12）**> 304px 中心列**（仅详情抽屉 ≤760 时可用）——Trajectory 在手机上必须弹性化；SettingsRoot:77 width 800（max-width calc(100vw-48) 有兜底但内 nav 188+content 在 312px 面板上挤压）；各 tool 卡 width 300（ToolRow:24 / SkillRow:25 / bash-sample:103 / GenericCommandCard:16 / ReasoningRow:16）贴 304 边缘；Menu:35-36 min 218/max 360（有 JS 钳制 ✓）；SubagentCatalogAction:52 / JobListAction:50 width 336（max-width min(400,100vw-32) ✓）。
4. **溢出缺口**：已有 overflow-x auto——DiffBlock:39、TerminalBlock:166、SearchBlock:54、ReadBlock:75、CodeBlock:73、MarkdownText:165/176、JsonTree:11、AttachmentRail:13、DirectoryBrowser:93/103、TrajectoryTable:644/968；缺——TrajectoryTable:19 .tablePane overflow-x hidden（table-layout fixed+ellipsis :119-175，760 以下列挤压）、ConversationRoot:238 scrollBody overflow-x hidden（heroGlow 越界，注释为刻意）、WebBlock:53 仅 overflow-y。
5. **弹层窄屏风险**：Modal fixed inset 0 + dialog width min(380px,100%) ✓ 但 overflow:hidden 无 max-height/dvh（小屏高内容可能溢出）；OnboardingSurface fixed inset 0（mask top 80px）；RiskConfirmation dvh+overscroll ✓；Menu/Tooltip/Toast 有 JS 钳制或 100vw 上限 ✓；DropOverlay fixed inset 0；HoverCard 见 1。
6. composer 字号已达标（InputBar:73 16px）；**visualViewport 键盘避让缺失**见 3.2-4。

## 4. 方案设计

### 4.1 布局模式模型（PR-2 主体，ui-layout）

**单一决策点**：AppFrame 从 frame 宽度派生 LayoutMode = 'desktop' | 'tablet' | 'mobile'，与现有 narrow 判定同源（ResizeObserver 量 frame 宽），常量进 columns.ts 契约区：

```ts
// columns.ts 新增（沿用契约冻结风格）
/** 视口宽度低于此值进入 mobile 模式：侧栏抽屉化、详情栏弹层化、rail 可完全收起。 */
export const MOBILE_BREAKPOINT = 768
/** mobile 抽屉最大宽度（实际取 min(280px, 80vw)，由 CSS min() 承担）。 */
export const DRAWER_MAX_WIDTH = 280
```

模式派生是纯函数（可单测）：modeOf(viewport): LayoutMode：
- viewport >= SIDEBAR_AUTO_COLLAPSE(1024) → desktop（现状三栏）
- MOBILE_BREAKPOINT(768) <= viewport < 1024 → tablet（现状：侧栏 auto-collapse 到 rail）
- viewport < 768 → mobile（新语义，见 4.2）

**传播通道（经架构深挖后定案）**：mode 作为 owner params 加入三个 SlotMap owner 类型（SidebarOwnerProps / ConvOwnerProps / DetailsOwnerProps 各加 mode: LayoutMode），AppFrame 在 renderSlot 调用点注入（AppFrame.tsx:179-182 的 collapsed/width 同构做法；renderSlot 的 owner 最后展开、优先级最高，scoped-slots.tsx:470）。架构核查确认：owner params 只到达该插槽的直接占用者，全仓没有全局广播通道（provide 是 per-session 的；inject hooks 是 registrant-private；store handle 跨插件共享在构造上不可能）——而当前需要 mode 的消费者恰好就是这三个直接占用者（ui-sidebar、ui-conversation），所以逐调用点注入是当下最小正确的实现，纯增量字段无破坏。
**升级路径（写进 Agent Note 的 Alternatives）**：若未来出现第四个需要布局模式的消费者（如 ui-trajectory 全屏模式），升级为 global standard-kit seat `useLayoutMode`——ui-slots 声明空接口 → runtime GlobalStandardProps merge（runtime/src/client/index.ts:146-150 既有合并点）→ SlotRendererHost 加 root-scope observable（renderer.ts:101-186）→ standardKit root 分支绑定（scoped-slots.tsx:352-355），与 useSessions/useWorkspaces 完全同构。这条路径需要 main-thread arbitration（新 framework extension point），故不在本方案首批引入。

**store 语义扩展**（stores.ts）：mobile 模式下 narrowExpanded 语义从「网格挤压展开」变为「抽屉打开」（命名保持，注释与 action 语义更新：toggle 在 mobile 下翻 drawer 开关）。注意现状 setNarrow 在跨越断点（任一方向）时清空 narrowExpanded（stores.ts:62-66）——mobile↔tablet 跨界时抽屉应同样复位，此行为保留。details 在 mobile 下不再是 0 宽不可达，而是「弹层开/关」二值（openDetails/closeDetails 的 0/默认值写法 stores.ts:67-68 是新 action 模板）+ 弹层内容由既有 selection store（ui-conversation）驱动。

### 4.2 抽屉与底部弹层（PR-2 主体，AppFrame.tsx + AppFrame.module.css）

**侧栏抽屉**（CSS 定位改造，不动插槽树）：
- mobile 下 .sidebarCol 改 position: fixed; top/bottom/left: 0; width: min(DRAWER_MAX_WIDTH, 80vw)，transform: translateX(-100%) 隐藏；[data-drawer-open] 时 translateX(0)，过渡用 var(--ds-transition-duration-slow) var(--ds-ease-in-out)（遵守样式规范）。
- 新增 scrim：mobile 且 drawer 打开时渲染 position: fixed; inset: 0 半透明层，点击关闭；Esc 关闭；打开时焦点入抽屉、关闭后还原（键盘焦点可见性规范）。实现位置二选一（推荐前者）：(a) AppFrame 内部渲染（scrim 与抽屉状态强耦合，属于 frame 的布局职责，最简单）；(b) 注册进 shell.overlay——该 list 槽现无任何注册者（grep 全仓仅声明与渲染点命中），z-index 20 与 pointer-events:none 已就位，正好成为它的第一个消费者；注意 .frame 有 overflow:hidden，跨出 frame 的弹层须走 ui-primitives 的 createPortal(document.body)（Toast/Modal/Menu 既有模式）。
- 中心列在 mobile 下占满全宽：frame 的 gridTemplateColumns 直接 0 minmax(0, 1fr) 0，侧栏与详情列 fixed 定位叠层——保持「0 宽挂载」技巧不变。
- 拖拽把手：mobile 下不渲染（宽度由抽屉常量决定）。

**详情底部弹层**（同 PR 或 PR-6 呈现机制部分）：
- mobile 下 .detailsCol 改 position: fixed; inset-inline: 0; bottom: 0，高度 min(70dvh, 640px)，translateY(100%) 隐藏/显示；scrim + Esc 关闭。桌面语义不变。
- 沿用 TrajectoryTable:1787 的「窄屏 details 绝对定位叠层」既有模式；底部弹层若超出 frame（.frame overflow:hidden），改用 ui-primitives createPortal(document.body)。
- 详情栏当前无入口（README 明示），PR-2 只做呈现机制；入口补齐见 PR-6。

### 4.3 移动底料（PR-1，ui-theme + apps/web）

按 web-styling 规范先记后改：
1. viewport meta（apps/web/index.html）：加 viewport-fit=cover。
2. 安全区 token（design-platform.css，body 上定义）：--dsw-safe-top/right/bottom/left：env(safe-area-inset-*)。frame / rail / composer / 弹层在 PR-3..N 逐包接入。
3. 动态视口：base.css 提供 dvh 工具类（height: 100vh; height: 100dvh; 双声明降级）；9 处 vh 消费方在 PR-4 逐处替换。
4. 触控底料（base.css，全局）：-webkit-tap-highlight-color: transparent、touch-action: manipulation（仅非可拖拽元素）、body 级 overscroll-behavior: none。
5. 触控目标 token（design-platform.css）：--dsw-touch-target: 44px；@media (pointer: coarse) 下命中区不足的交互控件由各包在 PR-3..N 接入。这是全仓首批布局类媒体查询之一，必须记录到 web-styling.md。
6. composer 字号 ≥16px（PR-4 随 InputBar 合规落地）。

**样式规范同步**（与 PR-1 同 PR）：web-styling.md 增加「响应式与触控」小节：媒体查询使用规则（仅三类：hover/pointer/coarse 与视口呈现）、安全区 token 用法、dvh 用法、触控目标规则。这是「改系统先改文档」的仓库要求。

### 4.4 hover 契约与逐包合规（PR-3..N，各特性包）

**契约（写进 web-styling.md + Agent Note）**：hover-only 显隐必须满足 @media (hover: hover) and (pointer: fine) 才隐藏；粗指针下必须常显或可点按切换；必须保留 focus-within 兜底（MessageIconActions 是范本）。

**主方案（采纳盘点建议，改动面最小）**：在 ui-theme 加一次全局粗指针覆盖——@media (hover: none), (pointer: coarse) 下把已知 hover-only 显隐类规则（opacity 0 / display none 由 hover 控制的交互控件）强制常显。主题层本来就拥有交互态（web-styling 规范：组件零主题选择器、主题层拥有 hover 状态），全局覆盖不改变 fine-pointer 桌面行为，一次覆盖 3.3-1 的全部包。实现注意：全局覆盖必须按"交互控件"白名单写（不能无差别把装饰性动画也常显，如 MessageItem 的 compaction 图标互换是装饰性的，可豁免）。
**逐包核对为辅**：覆盖后逐包验证 3.3-1 清单，确认无遗漏；行为类（非纯 CSS 显隐）仍需包内改——HoverCard 的触屏打开途径（tap 触发或禁用，pointer-grace 200ms 已存在需核对）、AppFrame 拖拽 pill（mobile 下不再需要——弹层有独立关闭钮）。测试随包走（jsdom 下 props/pointer 模拟断言）。

### 4.5 测试方案（贯穿所有 PR）

- tier2：columns.ts 的 modeOf 纯函数单测（columns.client.spec.ts 扩展，纯函数不受 jsdom 限制）；layout-store 抽屉语义单测（layout-store.client.spec.ts 扩展）；AppFrame 组件 spec 扩展（app-frame.client.spec.tsx：frameWidth 390 断言 drawer 渲染分支、scrim 行为、details 弹层分支——现有 mock 视口机制直接复用）。参照 task-surface 提案先例：组件测试覆盖窄布局 + 双主题 + zh/en。
- tier3：新增 apps/web/tests/mobile-viewport.e2e.ts（登记 tsconfig.host.json）：视口 { width: 390, height: 844 }（**实测 2026-08-16**：hasTouch: true 会完整翻转 CSS 媒体查询——pointer: coarse、hover: none 均变为 true，devices['iPhone 13'] 同。因此 e2e 可直接断言 CSS 分支：rowActions/inspectButton 等粗指针常显规则、以及 hover 守卫迁移效果。此前"hasTouch 不翻转"的调研结论作废）。断言（全部几何关系/布尔，禁绝对像素，conversation-column-overflow 先例）：
  1. 页面无横向滚动（document.scrollingElement.scrollWidth <= clientWidth）；
  2. 中心列占满视口宽；侧栏默认收起，「打开侧栏」后以抽屉呈现（中心列宽度不变——这是抽屉 vs 挤压的本质断言）；
  3. scrim 点击/Esc 关闭抽屉；
  4. composer 可见且可聚焦；
  5. 消息操作条在 touch 路径下常显（对比 desktop 的 hover 隐藏）；
  6. 输入框 fontSize >= 16px。
  零模型调用场景（hero 态）无需 fixture；若需会话态断言用 launchWebScaffold 种子 + replay，golden 走 DSH_SNAPSHOT=refresh，CI replay 只读。不合成触控滚动（Chromium 限制，见 1.3）。
  注意：jsdom 不实现 matchMedia（AttachmentRail.tsx 注释为证），组件测试中的模式判定完全依赖 props 注入与窗口桩，这印证了「行为判定走 mode/data 属性、CSS 媒体查询只管真机视觉」的双轨契约。
- 门禁矩阵（每 PR 最小集合）：
  - 纯 CSS/token → pnpm run build:web + 几何相关时 DSH_SNAPSHOT=replay pnpm run test:web
  - TS 布局 → pnpm run test:gui + pnpm run typecheck + test:web
  - 组件 props → 对应包 spec + test:coverage（若包在门内）+ test:web（可见输出变化时）
  - 文档/笔记 → pnpm run doc-sync + verify-agent-note-format

### 4.6 文档、笔记与 GIF（每 PR 自带）

- PR-1：web-styling.md 响应式小节 + Agent Note（移动底料）。
- PR-2：Agent Note（布局模式模型 + 抽屉/弹层决策、替代方案表）+ GIF（真实服务器录制）。
- PR-3..N：各包 README Known Limitations 更新（如适用）。
- PR-5：e2e 快照属「稳定 DOM/aria」，注意禁不稳定布局输出。

## 5. PR 栈拆分

| PR | 标题 | 内容 | 依赖 | 验证 |
|---|---|---|---|---|
| 1 | 移动底料 ✅ | viewport-fit、安全区 token、触控全局默认、web-styling.md 响应式小节 + note（dvh 工具随 PR-4 消费方落地） | 无 | build:web ✓ test:gui ✓ 几何 e2e ✓ doc 门禁 ✓ |
| 2 | 布局模式模型 + 抽屉/弹层 ✅ | note 转 implemented；columns.ts modeOf + 常量；AppFrame drawer/scrim/sheet + 焦点管理；owner params 扩展；tier2 测试（含 mobile 分支）；GIF 待录 | PR-1 | test:gui ✓ typecheck ✓ 桌面 e2e 19/19 ✓ |
| 3 | 触控与 hover 契约（第一批） ✅ | 5 包 CSS 守卫迁移（Rows/ToolRow/SkillRow/TrajectoryTable/AgentPresetSection）+ HoverCard touch tap 打开 + 装饰豁免清单 + note；实测修正：hasTouch 翻转 pointer/hover 媒体查询 | PR-1 | 受影响包 1135 测试 ✓ 桌面 e2e 16/16 ✓ |
| 4 | 逐包合规（第二批） | 9 处 vh→dvh、触控目标 ≥44 接入、TrajectoryCell 320px 弹性化 + TrajectoryTable 列策略、WebBlock 溢出、Modal dvh 上限、visualViewport 键盘避让、容器查询推广 | PR-1 | 各包 spec + test:web |
| 5 | 移动视口 e2e 门禁 ✅ | mobile-viewport.e2e.ts（hasTouch context，5 断言）+ tsconfig 登记 + note；无 golden（几何关系断言） | PR-2 | mobile 5/5 ✓ 桌面 14/14 ✓ test:gui 3767 ✓ |
| 6 | 详情入口 ✅ | 工具调用卡卡级点击 → openDetails（嵌套卡/按钮忽略、turnSeq 从 node.location）；ChatNodeOwnerProps 传递链；README 移除缺口条目 | PR-2 | ToolCallTree 3 新测试 ✓ test:gui 3760 ✓ mobile e2e 5/5 ✓ |

合并顺序建议 1→2→3/4→5；PR-5 可在 PR-2 合入后立即立起来（先测抽屉与中心列全宽两个核心断言），再随 PR-3/4 扩展断言。

## 6. 验收标准（全部可机械检查）

1. 390x844 视口：无横向滚动；中心列宽度 == 视口宽（抽屉/弹层打开时除外）；
2. 抽屉打开时中心列宽度不变（非挤压）；
3. scrim/Esc 均可关闭抽屉与弹层；
4. touch 下消息操作常显；所有可点元素命中区 >= 44px（coarse pointer）；
5. iOS 安全区不遮挡 composer 与 rail（env() token 生效）；
6. 键盘弹起后 composer 可见（visualViewport/dvh 生效）；
6b. Trajectory 视图在 390px 视口无横向溢出（TrajectoryCell 弹性化）；
7. 桌面 1680px 布局与现有 golden 完全不变（replay 门禁保证）；
8. 9 处 vh 全部替换（grep 断言）；新增 @media 只限于文档已记录类别。

## 7. 风险与开放问题

- golden 冲击：PR-1/2 若改变桌面像素输出（理论上不应），conversation-column-overflow / composer-tab-geometry / sidebar-scrollbar 的 golden 需 refresh——改动必须先桌面视口全绿再合。
- 抽屉焦点陷阱：scrim 打开时需 aria-modal 语义与焦点圈定（规范要求键盘焦点可见），实现量比视觉多。
- dvh 兼容：Safari 15 之前无 dvh——双声明降级必须；仓库目标引擎以 Chromium 为主，成本低。
- ~~Playwright 的 pointer 媒体查询不随 hasTouch 翻转~~（已实测推翻：hasTouch 完整翻转 pointer/hover 媒体查询，e2e 可直接断言 CSS 分支）。
- 详情入口（PR-6）与移动端弹层是两件事，别混在一个 PR。
- 桌面端副作用最小化：所有 mobile 分支以 mode 为门，desktop/tablet 路径零改动（computeColumns 只加分支不重排既有路径），把 golden 冲击降到零。

## 8. 直接可用的既有模式速查（实现时对照）

- 窄屏 details 叠层：TrajectoryTable.module.css:1787 @media (max-width: 760px)
- 触屏 hover 常显：AttachmentRail.module.css:78 @media (pointer: coarse)
- hover 守卫 + focus 兜底范本：MessageIconActions.module.css:37
- 视口扫描几何 golden 范本：apps/web/tests/conversation-column-overflow.e2e.ts
- 组件 spec 视口注入范本：packages/client/ui-layout/tests/app-frame.client.spec.tsx
- 抽屉宽度语义：min(280px, 80vw)（DRAWER_MAX_WIDTH + CSS min()）
- dvh 双声明范本：RiskConfirmation.module.css（@supports (height: 100dvh) 写法已存在，C 报告确认）
- shell.overlay 现状：list 槽、z-index 20、pointer-events:none 已就位、现无注册者（scrim 的候选落点）
- jsdom 无 matchMedia（组件测试走 props/窗口桩注入）；**浏览器 e2e 用 hasTouch 翻转 pointer/hover 媒体查询**（实测）——CSS 分支在 tier3 可断言
- 容器查询先例：PermissionSelect:68 @container 460、InputBar:299 container-type（PR-4 推广对象）
- 长词兜底已达标：overflow-wrap: anywhere（MarkdownText:7 / ContextBody / InputBar:243）
- visualViewport 键盘避让：全仓 0 使用，PR-4 首次引入