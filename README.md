# 峡谷操盘手 · RIFT EXEC

> **在线试玩（GitHub Pages）**：https://wenjvqaq.github.io/rift-exec/ ｜ 源码仓库：https://github.com/wenjvQAQ/rift-exec

一款纯前端、零构建、可直接离线游玩的 **LOL 电竞战队经理模拟器**。覆盖 **2013–2026** 年代演化、LPL 与次级联赛（LSPL / LDL）、真实历史名单与队标、国际赛（全球先锋赛 First Stand / MSI / 全球总决赛）、青训、转会、退役、俱乐部运营，以及逐分钟推进的**涌现式团战模拟引擎**与**音效 / 语音解说 / 自定义语音包**。

## 功能亮点

- **真实年代与名单**：2013–2026 俱乐部更名/退出/加入、历史队标切换、按年份首发名单；国际赛对手来自真实参赛名单，杜绝跨赛区错人。
- **真实 LPL 年度参赛规模**：联赛队数不再固定砍成 12 支，按各年真实俱乐部名录完整生成——2013–2014 为 8 队，2015 起扩军，2018 为 14 队，2019 为 16 队，**2020–2024 完整 17 队**（2024 含 IG、OMG、WE、RNG、LGD、EDG、JDG、BLG、LNG、TES、FPX、NIP、TT、WBG、AL、RA、UP 全部 17 队与对应真实首发），RA 于 2024 赛季结束后退出（2025 缩至 16 队），FPX 与 RNG 在 2026 不在 LPL（2026 为 14 队）。奇数队赛季自动采用带轮空的双循环赛程（如 17 队 34 周、每队 32 场 + 2 次轮空），周薪、转会窗、季后赛晋级线、界面文案与旧 12 队存档全部动态兼容。
- **赛季真实实力梯度与大小王校准**：`SEASON_TEAM_POWER` 按各赛季真实常规赛排名、季后赛、MSI 与全球总决赛成绩交叉设定 2013–2026 每支参赛队的五人首发平均实力，结合多核心位置权重与 OVR 整数收敛，使五人实际平均 OVR 精确等于该队赛季基准；董事会目标与当季实力排名挂钩（争冠/四强/季后赛分层），不再出现豪门弱季压过当季劲旅、大小王被中游队拉开档次的情况。例如 2023 年 JDG（89.6）与 BLG（89.4）作为大小王接近且断层领先第三名（85.6），二者交锋 BO5 胜率接近五五开。
- **LPL 本土为主的外援生态**：2013 无韩援、2015–2016 韩援潮、此后以本土为主；真实韩援候选池与跨赛季返韩、2 外援名额与本土选手身份规则（Doinb / Scout / SofM / Rookie）、越南外援 SofM 特例，真实历史名单同样满足首发外援 ≤2 人（如 2016–2017 IM 采用本土辅助首发、Road 等韩援轮换的合规阵容）。
- **涌现式比赛引擎（Rust WASM 原生内核）**：底层模拟使用 **Rust（`#![no_std]`）编写并编译为 WebAssembly**，胜负不在开局写死，而是由对线经济、遭遇战、小龙/龙魂/远古龙、巢虫/先锋、大龙逼团与高地防守逐分钟涌现；击杀、阵亡、助攻当场记到具体选手头上，K/D/A、比分、战报严格同源。直播中可下达「临场指挥」真实改写战局。
- **实战推演实验室（高速蒙特卡洛）**：在「训练与战术」页右上角或「赛前情报」弹窗中打开。原生批量内核可在数百毫秒内推演数万局比赛，横向对比 5 套战术风格针对指定对手的系列赛胜率、大比分分布、时长直方图与场均资源，并支持一键采用推荐战术。
- **音效与多语音解说**：
  - **WebAudio 合成音效**：纯代码生成，无需任何音频文件，零版权问题。
  - **TTS 语音解说**：调用浏览器本地 Web Speech API（`speechSynthesis`），可切换中文普通话、粤语、英语等声音并调节语速/音调/音量。
  - **自定义语音包**：为 8 种比赛场景上传自己的解说录音，优先于 TTS 播放。录音只存于浏览器本地 `IndexedDB`，不上传服务器。
- **真实选手生涯与荣誉档案库（`player-lore.js`）**：内置大量真实选手的别名归一、出生年份、国籍、出道年份、历年效力俱乐部时间线（含年中转会与 MSI/S 赛/MSC 出场标记）、真实联赛冠军、MSI、S 赛冠军与 FMVP 荣誉、按位置校验的招牌英雄池与生涯简介；开局及跨年生成选手时自动写入国籍、年龄与荣誉，且按当前赛季年份严格过滤，**不剧透未来冠军**。非冠军荣誉与游戏内新增荣誉（`inGame`）分开合并且不重复计数。
- **按年份还原的 MSI / S 赛赛制与可交互国际赛中心**：
  - **全球先锋赛（First Stand，2025 起）**：常规赛早期（现实 3 月窗口）自动挂起联赛。2025 还原首届 5 赛区代表队（LPL 第 1 名 + HLE/KC/TL/CFO 真实五人）BO3 单循环（第 5 淘汰）→ 1v4 / 2v3 交叉半决赛 BO5 → 决赛 BO5；2026 起还原 8 队（LPL 前 2 名 + GEN/BFX/G2/LYON/LOUD/TSW）两组 GSL 双败 BO5（每组前 2 出线）→ A1vB2 / B1vA2 交叉半决赛 BO5 → 决赛 BO5。
  - **名额演进**：MSI 2015–2022 由 LPL 春季积分头名出征（2020 特别还原为 LPL 前四 vs LCK 四强 **MSC 季中杯**），2023 起 LPL 前两名出征；S 赛 LPL 名额 2013 年 2 席、2014–2019 年 3 席、2020 年起 4 席。
  - **赛制演进**：MSI 2015–2016 六队单循环→四强 BO5；2017–2019 入围赛→六队小组→四强 BO5；2021–2022 小组→对抗赛（Rumble）→四强 BO5；2023–2026 入围赛→8 队**无重置双败 BO5（14 场）**。S 赛 2013 两组循环→八强；2014–2016 无入围赛 16 队四组循环→八强交叉；2017–2022 入围赛→四组循环→八强；2023–2026 入围赛→**16 队瑞士轮**（3 胜晋级 / 3 负淘汰，赛点轮 BO3，自动回避重复交手）→八强 BO5。
  - **国际赛中心（左侧「国际赛事」入口）**：常规赛 / 季后赛到点自动挂起联赛（不推进周次、不改 `phase`），支持逐场**直播下一场**（复用涌现式团战与临场指挥）、快模拟本场、点选任意就绪对阵快模拟、推进至下一战、模拟本阶段、整届模拟；提供阶段流水线跳转、对手胜率与战术预览、小组积分表、瑞士轮实时战绩榜与 3-0/3-1/3-2 分桶、双败/单败对阵树、赛事数据榜与 FMVP。
  - **历届史册回看**：完赛自动结算奖金、荣誉、FMVP 与新闻，写入 `intlArchive` 历届史册；「国际赛事」大厅、「荣誉室」与赛季总结均可打开完整战报复看各阶段积分、对阵与逐局回放。
  - **拳头特色「三大赛冠军定制削弱」蓝贴**：仅全球先锋赛（First Stand）、MSI 与 S 赛冠军夺冠后生成拳头风格平衡蓝贴（2020 MSC 等特殊赛不触发；版本号致敬真实年代如先锋赛后 25.6–25.8、S 赛 3.14/4.20/后续 .18–.21）。采用**双层削弱机制**：① 被削英雄本体全局削弱——点名冠军五人最招牌的 5 个英雄，任何队伍选手英雄池内含被削英雄都会按池内排位权重承受实战惩罚，BP 期望与实战选角同步下调；② 被削冠军专属针对——冠军队额外吃「冠军研究针对」与「夺冠战术体系针对」（切换非夺冠战术立即免体系部分），整体惩罚随联赛周数线性消退；S 赛补丁休赛期蓄力、新赛季第 1 周满威力生效，同一时间仅最新主补丁生效，旧蓝贴归档可随时回看。玩家若被削可通过换战术、调整英雄池/首发以及付费「版本适应特训」（250 万，压缩剩余影响至 45%）应对。
- **全场景选手资料卡与界面补全**：自家球员、他队选手、自由人、转会市场、赛前对手首发、国际赛对手甚至开局选队界面的历史首发，点击名字即可查看荣誉墙 + 生涯时间线 + 游戏内生涯 + 招牌英雄；非自家现役球员可直接发起转会洽谈。转会市场新增荣誉徽章与「生涯资料」按钮；俱乐部详情新增历史银龙杯冠军墙与可点击首发；荣誉室新增真实 LPL 历届冠军墙、本存档冠军榜与国际赛完整史册；修复外援裔别标签（欧援 / 北美援 / 越南等不再误标韩援）。
- **经理生涯深度**：训练与体能、青训梯队提拔（可改 ID）、真实履历转会市场、赞助/社媒/薪资帽/更衣室诉求、选手退役倾向与名人堂。

## v1.2 正式版

v1.2 在完全保留 1.1.x 存档（`rift_exec_saves_v1`）与已验证平衡的前提下，围绕「荣誉可追 / 经营有术 / 临场有魂」推出四大 P0 模块与防剧透史实层，纯静态零构建，双击 `index.html` 即可运行：

- **P0-1 赛制演进、赛区冒泡赛与荣誉陈列**：声明式 `PLAYOFF_FORMATS` 与 `formatForYear` 驱动 6/8 队种子与 BO 轮次（三轮浓缩推演，未核实年份标「赛制待考」）；总决赛后、Worlds 前完成赛区资格赛分配 3/4 号种子；一阵/二阵/最佳新秀/最佳教练与 FMVP 荣誉沉淀、银龙杯颁奖仪式、奖杯明细与总览态势速览卡。
- **P0-2 商务谈判、粉丝舆论与周边商品线**：3 品牌 × 2 轮报价 × 三策略（保底长约 / 成绩对赌 / 流量分成）+ 强度滑块与 AI 还价、生效合同 ≤2 及违约金解约；舆论口碑、粉丝动量、赛果/社媒/采访联动与近 20 条事件日志；3 条周边商品线（≤2 并运营，企划费按赛季仅首次扣除）。无合同无商品线时财务与 1.1.x 恒等。
- **P0-3 现场气势、BP/暂停/换人、赛后采访**：JS ctx 层同源注入气势、主场声浪与 0-2 背水一战（`phaseDelta`/`formAdjDelta` 硬夹逼 ±1.2，不改 Rust WASM）；每局开场 BP 对位面板与被削英雄高亮；每 BO5 限 1 次战术暂停（不占指挥点）；Bo5 局间换人同步 `_ctx` 与 `lineups`；赛后采访三选一与 1–2 周舆论回访；让二追三与满场山呼成就。
- **P0-4 LPL 历史档案馆与教练名录**：`history-lore.js` 双源核实 2013–2026 年真实赛制档案、30 条赛段决赛比分、22 条 FMVP、14 条冠军主教练与 13 条年度 MVP；按 `beforeYear` 严格过滤防剧透，冲突或单源字段一律显示「待考」，与游戏内三轮浓缩推演明确分离。
- **兼容与打磨**：存档版本 `version: 4` 合并式迁移，旧档导入与完赛不受影响；`audio.js` 扩充 `bp`/`crowd`/`pause` 音效与自定义语音槽位，旧语音包缺键自动回退 TTS；设置项提供「简化现场动效」。

## 本地运行

无任何构建步骤与第三方依赖：

1. 直接用最新版 Chrome 或 Edge 双击打开 `index.html`（支持 `file://` 运行）。
2. 或启动任意静态服务器（例如 `python -m http.server 8080`）后访问 `http://localhost:8080`。

## 部署到 GitHub Pages

本项目是纯静态站点，所有资源（CSS / JS / 队标）均使用**相对路径**，仓库已内置 `.nojekyll`（禁用 Jekyll，原样托管静态文件）。

### 方式一：分支直接部署（最简单，推荐）

1. 在 GitHub 新建一个空仓库（例如 `rift-exec`），不要勾选自动生成 README。
2. 在本项目根目录执行（把地址换成你的仓库地址）：

   ```bash
   git init
   git add .
   git commit -m "Initial release of RIFT EXEC"
   git branch -M main
   git remote add origin https://github.com/<你的用户名>/rift-exec.git
   git push -u origin main
   ```

3. 打开 GitHub 仓库页面 → **Settings** → **Pages** → 在 **Build and deployment** 中：
   - **Source** 选择 **Deploy from a branch**；
   - **Branch** 选择 `main`，目录选择 `/ (root)`，点击 **Save**。
4. 等待 1–2 分钟，页面顶部会出现访问地址：`https://<你的用户名>.github.io/rift-exec/`。

> 本地测试截图目录 `gui-refactor/` 与临时文件已在 `.gitignore` 中排除，不会被提交到线上。

### 方式二：GitHub Actions 部署

仓库已附带 `.github/workflows/pages.yml`。在 **Settings → Pages → Source** 选择 **GitHub Actions**，向 `main`（或 `master`）分支推送代码即可自动发布。

## 语音与存档说明

- **浏览器要求**：推荐使用桌面版 Chrome 或 Edge。首次发声前浏览器要求至少一次用户点击（自动播放策略），进入比赛或点击设置里的「试听」会自动解锁。
- **TTS 声音列表**：可用声音由操作系统和浏览器本地安装的语音决定（Windows Chrome/Edge 通常包含微软中文/英文声音；部分系统需安装中文语音包）。TTS 不请求外部接口，不产生费用。
- **自定义语音包**：通过 `IndexedDB` 存储在你的浏览器本地，不会上传到 GitHub Pages，也不会随 JSON 存档导出；更换浏览器或清除站点数据后需重新上传。
- **游戏存档**：保存在浏览器 `localStorage`（键名 `rift_exec_saves_v1`），支持多槽位与 JSON 导入/导出，旧版本存档自动兼容迁移。

## Rust WASM 原生内核说明与重编译

- **零运行时依赖**：`native/sim_core.rs` 使用 `#![no_std]`、纯固定数组、无堆分配编写，编译为 `wasm32-unknown-unknown` 模块（约 58 KB，imports = 0）。
- **内联分发（兼容 `file://` 与 GitHub Pages）**：`native/build-wasm.mjs` 会把编译出的 `.wasm` 二进制 base64 内联生成根目录 `sim-wasm.js`，在页面加载时通过 `new WebAssembly.Module` / `Instance` **同步实例化**。因此：
  - 不依赖 `fetch`，不受 `file://` 跨域限制，也不需要特殊 COOP/COEP 响应头；
  - 直接提交 `sim-wasm.js` 到仓库即可上线，GitHub Pages **无需任何服务端构建**。
- **职责分工与自动回退**：
  - Rust 内核负责逐分钟数值推进、团战 K/D/A 归属、资源与建筑结算，并输出结构化数值事件流与选手统计；`engine.js` 负责英雄 BP、三阶段/阵容数值预算、中文战报文案、`mapFrames` 战术地图帧与临场指挥。
  - `engine.js` 的 `simulateGame` 优先调用原生内核；若浏览器不支持 WebAssembly 或内核运行抛出异常，会自动无缝回退到内置的 `simulateGameJS`（JavaScript 原版实现），存档结构与数据 schema 完全一致。
- **修改 Rust 内核后如何重新生成 `sim-wasm.js`**：
  1. 已安装 Rust（仅需 `rustc`，脚本直接调用，无需 `cargo` / `wasm-pack`）。若 `wasm32-unknown-unknown` 标准库尚未安装，执行 `rustup target add wasm32-unknown-unknown`。
  2. 在项目根目录运行：
     ```bash
     node native/build-wasm.mjs
     ```
     脚本会自动定位 `rustc` sysroot 与自带的 `rust-lld`，开启 `opt-level=3` + `lto=fat` + `codegen-units=1` 编译，并强制校验 `imports === 0`。
  3. **国内镜像 404 或离线环境备选**：如果 `rustup target add` 因第三方镜像同步问题失败，可从官方 `https://static.rust-lang.org/dist/` 下载对应版本的 `rust-std-<版本>-wasm32-unknown-unknown.tar.xz` 解压，并把解压出的标准库 `lib` 目录（含 `libcore-*.rlib`）通过环境变量传给脚本：
     - Windows PowerShell：`$env:WASM_STD_LIB="C:/path/to/lib"; node native/build-wasm.mjs`
     - Linux/macOS：`WASM_STD_LIB=/path/to/lib node native/build-wasm.mjs`
  4. 重新生成后直接提交更新后的 `sim-wasm.js` 即可；`native/sim_core.wasm` 只是中间编译产物。

## 直播页 v2：交互式 BP 与官方峡谷地图

- **逐手 Ban / Pick（每局独立）**：玩家参与的 BO3/BO5 **每一局开赛前都会重新进入 BP 阶段**（6 手禁用 + 10 手按蓝红方蛇形选角），不再把上一局阵容沿用到下一局；AI 依据选手招牌英雄池、战术风格与版本削弱自动应对，并对本系列赛已登场英雄降权，舞台还会展示上局阵容参考条与「系列赛已用 N 英雄」；可随时「推荐选角」或「跳过 BP」。
- **BP 真正影响赛果**：`engine.js commitDraft` 用玩家锁定的 10 个英雄重算本局模拟并同步续算后续局，选角与 `players[].champ`、赛后数据、地图英雄头像完全同源；被拳头蓝贴削弱的英雄会标红「削」并按削弱系数降低阵容收益。
- **Riot 官方图标本地化**：全部 95 个游戏内中文英雄名（LPL 常用俗称）通过 `champion-assets.js` 映射到 Data Dragon 英文 ID，图标与召唤师峡谷底图已下载到 `assets/`，运行期零 CDN 请求、`file://` 与 GitHub Pages 均可直接使用。
- **实时战术地图 v2**：以 Data Dragon `map11` 官方底图（外缘透明化、2× 锐化）为基底，叠加高 DPI 防御塔、大龙/小龙、英雄头像单位、事件涟漪、指挥标记与可点击时间轴；保留 `RiftMap.mount / seek / auto / pulse / setCommand / destroy` 全部 API。
- **游戏化系统设置指挥台**：设置弹窗重构为双栏控制台（左侧「玩法与节奏 / 画面与动效 / 音频与解说 / 自定义语音包 / 存档维护」分类导航 + 快捷方案「均衡推荐 / 流畅省电 / 沉浸解说」，右侧分组卡片、游戏拨动开关 ON/OFF、实时读数滑块、音频状态卡与画面预览）；默认明亮浅色主题，可在顶部一键切换「明亮 / 深色」并持久化；`css/13-settings-console.css` 独立作用域，原有 14 项设置与自定义语音包全部保留。
- **演播室深色直播界面**：直播弹窗整体统一为深色转播台视觉（记分牌、气势条、官方地图、实时战报、临场指挥、赛后战报与采访条），1366×768 首屏完整呈现地图与战报；BP 面板移至战场之后并可折叠；`css/12-live-studio.css` 独立作用域，不污染其它弹窗。
- **离线资源管线（Python）**：`tools/build_champion_assets.py` 使用 Python 3 + Pillow 从官方 CDN 拉取并生成 `assets/champions/*.webp`、`assets/map/map11-clean.png` 与 `champion-assets.js`；仅开发期使用，游戏运行本身零构建、零外部依赖。

## 开局界面：LPL 真实照片史诗群像

- **真实照片拼贴**：`assets/start/lpl-epic-select.webp`（接手 LPL 俱乐部）与 `assets/start/lpl-epic-create.webp`（自建俱乐部）由 **225 张 LPL 官网公开选手定妆照**（覆盖 2015–2026 各赛季）离线合成：多层错位蒙太奇、蓝金电影调色、金色细框、斜向光束、暗角与金尘，2048×1152，合计约 313 KB。
- **深色指挥台视觉**：开局选择、年份轨道、双模式卡、详情弹窗与自建表单统一改为深色磨砂玻璃 + 金色描边 + 队色辉光，保留全部原有交互、快捷入口与键盘无障碍支持；慢速 Ken Burns 漂移与 `prefers-reduced-motion` 兼容。
- **战队殿堂选队台**：以「俱乐部档案舞台 + 徽章轨道」取代普通卡片网格——舞台展示当前俱乐部的队色光晕、巨型队徽水印、队名/英文名/座右铭、conic 战力环与联赛排名、目标/预算/核心/粉丝四格数据与俱乐部档案入口；下方徽章轨道可横向滚动、点击切换，支持左右箭头按钮与键盘 `←` / `→` 循环切换，选中项自动居中。
- **离线照片管线（Python）**：`tools/build_start_collage.py` 从 LPL 官方赛事站公开数据 `LOL_MATCH2_TEAM_MEMBER_PHOTO_LIST.js` 抓取照片，做感知哈希去重、肤色比例过滤与离线合成；仅开发期运行，游戏本体零外部图片请求。
- **照片来源与署名**：腾讯英雄联盟职业联赛官网 `lpl.qq.com` 公开选手定妆照（选手及其所属俱乐部保留原始署名）；本项目为非官方球迷向模拟作品，与 Riot Games / 腾讯无隶属关系。

## 目录结构

- `index.html`：入口页面（按顺序加载 `data.js` → `rosters.js` → `intl-logos.js` → `intl-rosters.js` → `player-lore.js` → `champion-assets.js` → `sim-wasm.js` → `engine.js` → 界面脚本）
- `sim-wasm.js`：**自动生成**的 Rust WASM 内联包与加载器（暴露全局 `RiftSimNative`）
- `native/sim_core.rs`：Rust 原生模拟内核源码（单场 `simulate_game` 与批量系列赛 `simulate_batch`）
- `native/build-wasm.mjs`：Rust → WASM 编译与 base64 内联打包脚本
- `css/01-base.css` … `css/09-v12.css` / `css/10-live-refactor.css` / `css/11-start-epic.css` / `css/12-live-studio.css` / `css/13-settings-console.css`：模块化样式
- `data.js` / `rosters.js` / `intl-rosters.js` / `player-lore.js` / `logos.js` / `intl-logos.js`：静态数据、生涯荣誉档案库与队标索引
- `engine.js`：生涯、经济、转会、退役、原生桥接（含 JS 回退）、涌现式团战与临场指挥引擎
- `audio.js`：WebAudio 音效、TTS 语音与 IndexedDB 自定义语音包
- `ui.js` / `views.js` / `modals.js` / `app.js` / `map.js`：界面渲染、交互控制与官方底图战术地图（v2）
- `champion-assets.js`、`assets/champions/*.webp`、`assets/map/map11-clean.png`：Riot Data Dragon 官方本地图标与地图资源
- `tools/build_champion_assets.py`：Python 离线英雄图标抓取与映射生成脚本
- `tools/build_start_collage.py`：Python 离线 LPL 真实照片群像拼贴生成脚本
- `assets/start/lpl-epic-select.webp`、`assets/start/lpl-epic-create.webp`：LPL 官方选手定妆照拼贴开局背景

> 非官方粉丝向模拟作品，与 Riot Games 无隶属关系。游戏内所有音效/语音合成都由本地浏览器实时生成。
