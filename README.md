# Steam Booster Pack Helper

[English](#english) | [中文](#中文)

---

## English

An end-to-end Tampermonkey userscript for Steam Booster Pack crafting and Steam Community Market listing. Set your custom Sack of Gems cost and target cost-to-net ratio (`挂刀比例`), scan eligible games in your library, and craft or list profitable booster packs with live pre-action price checks.

### Main Functions
- **Real-Time Profit Calculation (`挂刀比例`)**: Calculates exact Steam Market fees (5% Steam + 10% game fee) to compare your custom 1,000-gem cost against post-fee seller net income for both Lowest Ask and Highest Buy Order (Bid).
- **Watchlist & Isolated Full-Library Scan**: Maintain a dedicated Watchlist, or scan all eligible games in your account in a separate list (with Table View and 460×215 Grid View) without overwriting your Watchlist.
- **2-Stage Funnel Scan (Ask → Bid)**: Enabled by default during full-library scans to cut request volume and avoid Steam rate limits (`429`). Stage 1 fetches Lowest Ask prices; Stage 2 automatically skips Highest Bid lookups for games whose Ask ratio already exceeds `target × 1.05` (since `Bid ≤ Ask`, those games will not meet your target on Bid either, so their Bid shows as `—`). Uncheck the funnel option before scanning if you want all Bid prices fetched.
- **Single & One-Click Batch Crafting**: Craft individual packs or batch-craft cooldown-free Watchlist targets that meet your target ratio and gem budget, with live price verification and confirmation alerts.
- **Single & One-Click Batch Listing**: List inventory packs at Lowest Ask (with optional undercut), Quick Sell to Highest Bid, or Custom Price. One-Click Batch Listing strictly lists qualifying Watchlist items only and alerts you if All-Eligible scan mode is active.
- **Grouped & Collapsible Inventory View**: Reads Steam inventory (`753/6`), merges duplicate packs by game with counts (marketable / pending confirmation / locked), and tracks listings awaiting Steam Mobile App confirmation.
- **Top Page Navigation & Local Historical Income Dashboard**: Switch between **Main** (`#pack-helper`) and **Statistics** (`#pack-helper/stats`) from the top bar without interrupting active scans or confirmation polling. Automatically records confirmed listings locally (with gem cost snapshotted at listing time), and provides period filtering (`Today` / `7D` / `30D` / `This Month` / `All Time` / `Custom`), KPI summary cards (Expected Net, Gem Cost, Weighted Ratio & Profit), an inline SVG trend chart, per-game breakdown, inline price editing / manual entries, and JSON export/import backup.
- **Bilingual UI & Dictionary Import**: Instant English/Chinese toggle, automatic Steam wallet currency detection, and optional import of `market_hash_names.js` and `unmarketables.js` for higher lookup accuracy.

### Quick Start
1. Install [Tampermonkey](https://www.tampermonkey.net/).
2. **[Click here to install Steam Booster Pack Helper](https://raw.githubusercontent.com/J-Y-Yan/steam-booster-pack-helper/main/steam-booster-pack-helper.user.js)**.
3. Sign in to Steam in your browser and open `https://steamcommunity.com/tradingcards/faq/#pack-helper (suggested)` (or visit the Steam Trading Cards FAQ page and click the floating **Open Booster Pack Helper** button).

### Notes
- Runs 100% locally in your browser using your active Steam session—no external servers or credentials are collected.
- All market listings still follow Steam's official Mobile Authenticator confirmation rules.

---

## 中文

一款端到端的 Steam 补充包制作与社区市场挂单油猴脚本（Tampermonkey）。支持自定义「一袋宝石」成本与目标挂刀比例上限，一键扫描库存可制作游戏，并在实时核价提醒下完成制作与上架。

### 主要功能
- **精确挂刀比例计算**：按 Steam 市场实际 15% 手续费与取整规则反算税后实收，实时对比自定义宝石成本与最低在售（Ask）/ 最高求购（Bid）的挂刀比例。
- **自选目标与独立全库扫描**：支持维护专属自选目标，也可扫描账号内全部可制作游戏；全库扫描结果与自选列表完全隔离（不会覆盖自选），支持表格与 460×215 网格双视图。
- **二段漏斗提速（在售 → 求购）**：全库扫描默认开启，用于减少请求量并降低触发 Steam 限流（`429`）的风险。第一段先获取全部游戏的最低在售（Ask）；第二段自动跳过在售比例已高于 `目标 × 1.05` 的游戏（因市场中求购价通常不高于在售价，此类游戏的求购比例同样难以达标，因此求购栏显示为 `—`）。如需查看全库所有游戏的求购价，扫描前取消勾选漏斗选项即可。
- **单个制作与一键制作**：支持单个游戏制作或在「自选目标」顶部一键批量制作无冷却、达标且宝石充足的目标；制作前均实时核查价格并弹出确认提示。
- **多模式上架与一键上架**：支持挂最低在售（可设压价幅度）、秒卖求购或自定义售价。「一键上架」严格仅限自选目标中达标的库存补充包，若当前处于全库扫描模式会先弹窗提醒防止误操作。
- **库存补充包分组与折叠**：直接读取 Steam `753/6` 库存，按游戏自动合并同名补充包并显示数量（可上架 / 待确认 / 锁定），默认折叠且自动锁定等待手机确认的物品防重复提交。
- **顶部页面导航与本地历史收益面板**：顶部一键切换「主页」（`#pack-helper`）与「收益统计」（`#pack-helper/stats`），切换时不会中断扫描或手机确认轮询。自动在本地记录已确认上架的补充包（按当时宝石单价快照成本），支持时间段筛选（今天 / 近 7 天 / 近 30 天 / 本月 / 全部 / 自定义）、核心 KPI 汇总（预计实收、宝石成本、加权挂刀比例与净收益）、SVG 收益趋势图、按游戏汇总、手动记账 / 修改售价以及 JSON 导入导出备份。
- **中英文切换与字典导入**：顶部一键切换中文 / English，自动识别 Steam 钱包币种，支持导入 `market_hash_names.js` 与 `unmarketables.js` 提升市场名称匹配率。

### 快速使用
1. 安装 [Tampermonkey（篡改猴）](https://www.tampermonkey.net/) 浏览器扩展。
2. **[点击此处一键安装 Steam Booster Pack Helper](https://raw.githubusercontent.com/J-Y-Yan/steam-booster-pack-helper/main/steam-booster-pack-helper.user.js)**。
3. 在浏览器登录 Steam 后访问 `https://steamcommunity.com/tradingcards/faq/#pack-helper (建议方案)`（或打开 Steam 集换式卡牌 FAQ 页面，点击右下角悬浮按钮进入）。

### 说明
- 脚本完全在本地浏览器运行，直接复用当前 Steam 登录会话，不收集账号凭据、不经过第三方服务器。
- 市场挂单仍遵循 Steam 官方手机令牌（Mobile Authenticator）确认机制。

---

## License

[MIT](./LICENSE)
