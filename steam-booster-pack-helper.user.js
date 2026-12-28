// ==UserScript==
// @name         Steam Booster Pack Helper (Stage 2)
// @namespace    local.steam.booster.helper
// @version      0.9.0
// @description  Watchlist compact/detailed view, filters/sort, batch craft & list, auto-refresh on mobile confirm, grouped inventory, separated All-Eligible scan list, 460x215 Grid view, top page navigation, local JSON Historical Income dashboard, and CN/EN toggle
// @match        https://steamcommunity.com/tradingcards/faq*
// @run-at       document-end
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  const STORAGE_KEY = 'steam_booster_helper_v1';
  const LEDGER_STORAGE_KEY = 'steam_booster_helper_ledger_v1';
  const LEDGER_SCHEMA_VERSION = 1;
  const BATCH_MAX_ITEMS = 60;
  const BATCH_MAX_URL_LEN = 6000;
  const BATCH_DELAY_MS = 2500;
  const MAX_EVICTIONS_PER_BATCH = 25;
  const MAX_TRANSIENT_RETRIES = 3;
  const ORANGE_EXCEED_RANGE = 0.03;

  const SEED_HASH_MAP = {
    '1451940': '1451940-NEEDY GIRL OVERDOSE Booster Pack',
    '2055220': '2055220-Desktop Girlfriend Booster Pack',
  };

  const CURRENCIES = {
    1:  { code: 'USD', zhName: '美元',         symbol: '$',    decimals: 2 },
    2:  { code: 'GBP', zhName: '英镑',         symbol: '£',    decimals: 2 },
    3:  { code: 'EUR', zhName: '欧元',         symbol: '€',    decimals: 2 },
    4:  { code: 'CHF', zhName: '瑞士法郎',     symbol: 'CHF ', decimals: 2 },
    5:  { code: 'RUB', zhName: '卢布',         symbol: 'руб.', decimals: 2 },
    6:  { code: 'PLN', zhName: '兹罗提',       symbol: 'zł',   decimals: 2 },
    7:  { code: 'BRL', zhName: '雷亚尔',       symbol: 'R$',   decimals: 2 },
    8:  { code: 'JPY', zhName: '日元',         symbol: '¥',    decimals: 0 },
    9:  { code: 'NOK', zhName: '挪威克朗',     symbol: 'kr',   decimals: 2 },
    10: { code: 'IDR', zhName: '印尼盾',       symbol: 'Rp',   decimals: 0 },
    11: { code: 'MYR', zhName: '林吉特',       symbol: 'RM',   decimals: 2 },
    12: { code: 'PHP', zhName: '比索',         symbol: 'P',    decimals: 2 },
    13: { code: 'SGD', zhName: '新元',         symbol: 'S$',   decimals: 2 },
    14: { code: 'THB', zhName: '泰铢',         symbol: '฿',    decimals: 2 },
    15: { code: 'VND', zhName: '越南盾',       symbol: '₫',    decimals: 0 },
    16: { code: 'KRW', zhName: '韩元',         symbol: '₩',    decimals: 0 },
    17: { code: 'TRY', zhName: '里拉',         symbol: 'TL',   decimals: 2 },
    18: { code: 'UAH', zhName: '格里夫纳',     symbol: '₴',    decimals: 0 },
    19: { code: 'MXN', zhName: '墨西哥比索',   symbol: 'Mex$', decimals: 2 },
    20: { code: 'CAD', zhName: '加元',         symbol: 'CDN$', decimals: 2 },
    21: { code: 'AUD', zhName: '澳元',         symbol: 'A$',   decimals: 2 },
    22: { code: 'NZD', zhName: '新西兰元',     symbol: 'NZ$',  decimals: 2 },
    23: { code: 'CNY', zhName: '人民币',       symbol: '¥',    decimals: 2 },
    24: { code: 'INR', zhName: '印度卢比',     symbol: '₹',    decimals: 0 },
    25: { code: 'CLP', zhName: '智利比索',     symbol: 'CLP$', decimals: 0 },
    26: { code: 'PEN', zhName: '秘鲁索尔',     symbol: 'S/.',  decimals: 2 },
    27: { code: 'COP', zhName: '哥伦比亚比索', symbol: 'COL$', decimals: 0 },
    28: { code: 'ZAR', zhName: '兰特',         symbol: 'R',    decimals: 2 },
    29: { code: 'HKD', zhName: '港元',         symbol: 'HK$',  decimals: 2 },
    30: { code: 'TWD', zhName: '新台币',       symbol: 'NT$',  decimals: 0 },
    37: { code: 'KZT', zhName: '坚戈',         symbol: '₸',    decimals: 0 },
  };

  // ---------- Pure Chinese / English Dictionary ----------
  const I18N = {
    zh: {
      pageTitle: 'Steam 补充包助手',
      jumpBtn: '打开补充包助手',
      appTitle: '补充包助手',
      stageBadge: '第二阶段 · v0.9.0',
      navMain: '主页',
      navStats: '收益统计',
      loading: '正在读取 Steam 会话与可制作游戏列表...',
      loadFailTitle: 'Steam 数据加载失败',
      retry: '重试',
      notLoggedIn: '未检测到有效的 Steam 登录状态，请通过 Steam 官方页面登录后自动返回此处。',
      signInBtn: '前往 Steam 登录',
      refreshBtn: '刷新全部数据',
      refreshInvBtn: '刷新库存',
      originalPageBtn: 'Steam 原页面',
      gemsRemaining: '剩余宝石',
      unavailable: '不可用',
      summaryMeta: '可制作：<b>{eligible}</b> · 不可上架已跳过：<b>{unmark}</b> · 库存补充包：<b>{owned}</b>（可上架 <b>{mkt}</b>）{tradable}',
      tradablePart: ' · 可交易：{t} / 不可交易：{u}',
      scanWatchBtn: '扫描自选（在售 + 求购）',
      scanAllBtn: '扫描全部可制作',
      stopBtn: '停止',
      funnelLabel: '全库扫描启用二段漏斗（在售比例高于目标 × 1.05 时跳过求购查询）',
      sackPriceLabel: '一袋宝石售价（每 1,000 宝石）',
      checkSackBtn: '查询市场一袋宝石',
      checking: '查询中...',
      marketSackRef: '市场参考价：{price}',
      useBtn: '填入',
      sackUnavailable: '暂无法获取参考价',
      targetRatioLabel: '目标挂刀比例上限（默认 0.80）',
      undercutLabel: '在售压价幅度（默认 0.00）',
      undercutHint: '设为 0.01 时，挂最低在售会自动比最低价低 0.01。',
      walletCurrLabel: '检测到钱包币种：<b>{curr}</b>',
      importSummary: '市场名称字典与不可上架名单导入（market_hash_names.js / unmarketables.js）',
      importDesc: '导入时会自动筛选仅保留当前 <b>{count}</b> 款可制作游戏及自选目标，避免占用过多本地存储。',
      mapStats: '<br>已加载映射：<b>{maps}</b> · 不可上架名单：<b>{unmark}</b> · 失效名称缓存：<b>{bad}</b>',
      importHashLabel: '导入 <code>market_hash_names.js</code>',
      importUnmarkLabel: '导入 <code>unmarketables.js</code>',
      pastePlaceholder: '……或直接在此粘贴文件内容',
      importHashBtn: '导入名称字典',
      importUnmarkBtn: '导入不可上架名单',
      clearBadBtn: '清空失效名称缓存',
      impHashOk: '已从总计 {total} 条记录中导入 {matched} 条匹配名称（占用 {kb} KB）。',
      impHashErr: '名称字典导入失败：{err}',
      impUnmarkOk: '已从总计 {total} 条记录中导入 {matched} 条不可上架游戏。',
      impUnmarkErr: '不可上架名单导入失败：{err}',
      impBadCleared: '已清空失效名称缓存。',
      impErrObj: '需要游戏编号到市场名称的映射对象。',
      impErrArr: '需要游戏编号数组。',
      impErrBlock: '未找到有效的 {open}...{close} 数据块。',
      watchManageSummary: '添加 / 移除自选目标（当前 {count} 款）',
      showCardManageLabel: '在自选卡片上显示「修改名称 / 移除 / 重置待确认」按钮',
      watchManageListLabel: '快速移除当前自选：',
      watchManageEmpty: '当前自选为空。',
      searchLabel: '添加目标游戏（输入游戏编号、中文名或英文名）',
      searchPlaceholder: '例如：1451940、主播女 或 Desktop',
      searchHint: '输入游戏编号或名称即可筛选可制作游戏。',
      searchEmpty: '未找到匹配的可制作游戏。',
      unmarkBadge: '不可上架',
      costMeta: '消耗：{gems} 宝石{cd}',
      cdActiveDot: ' · 冷却中',
      addedBtn: '已添加',
      addBtn: '添加',
      watchTitle: '自选目标（<span id="sbh-target-count">{count}</span>）',
      watchHint: '在售 = 最低挂单价 · 求购 = 最高求购价 · 制作与上架前均会实时核价',
      watchEmpty: '尚未添加自选目标，请展开上方「添加 / 移除自选目标」添加游戏。',
      watchViewToDetailed: '切换详细视图',
      watchViewToCompact: '切换紧凑视图',
      watchCollapseBtn: '折叠',
      watchExpandBtn: '展开',
      watchSummaryStats: '可制作 {craftable} · 达标 {ok} · 可上架 {mkt}{pendingPart}',
      watchSummaryPending: ' · 待确认 {pending}',
      watchFilterAll: '全部',
      watchFilterActionable: '可操作',
      watchFilterOk: '达标',
      watchFilterOwned: '有库存 / 待确认',
      watchFilterCraftable: '可制作',
      watchSearchPlaceholder: '筛选自选名称或编号...',
      watchSortDefault: '排序：默认',
      watchSortActionable: '排序：可操作优先',
      watchSortAsk: '排序：在售比例',
      watchSortBid: '排序：求购比例',
      watchFilterEmpty: '当前筛选条件下没有匹配的自选目标（共 {total} 款）。',
      watchFilterReset: '重置筛选',
      watchShowingCount: '显示 {shown} / {total}',
      compactPriceLine: '在售 <b>{ask}</b> → <b>{askNet}</b> · 求购 <b>{bid}</b> → <b>{bidNet}</b>',
      btnCraftShort: '制作',
      btnSellAskShort: '挂在售',
      btnSellAskUndercutShort: '压价挂',
      btnSellBidShort: '秒卖',
      btnSellCustomShort: '自定义',
      btnDetailsMore: '详情 ▾',
      btnDetailsLess: '收起 ▴',
      notEligibleRow: '游戏编号 #{id}（不在当前可制作列表中）',
      removeBtn: '移除',
      metaGemsCost: '#{id} · {gems} 宝石（成本约 {cost}）',
      ownedBadge: '拥有：{n}',
      ownedMktBadge: '可上架：{n}',
      ownedLockedBadge: '锁定：{n}',
      pendingConfirmBadge: '等待确认上架：{n}',
      badgeHashMissing: '市场名称未找到',
      badgeAskOk: '在售 {r}（达标）',
      badgeAskWarn: '在售 {r}（高于 {t}）',
      badgeNoAsk: '无在售挂单',
      badgeAskEmpty: '在售 —',
      badgeBidOk: '求购 {r}（达标）',
      badgeBidWarn: '求购 {r}',
      badgeNoBid: '无求购单',
      badgeBidEmpty: '求购 —',
      badgeCd: '冷却中',
      badgeCdAt: '冷却中：{time}',
      badgeFree: '可制作',
      priceLine: '最低在售：<b>{ask}</b>（到手：<b>{askNet}</b>）· 最高求购：<b>{bid}</b>（到手：<b>{bidNet}</b>）{ov}',
      ovLine: ' · 中位价：<b>{med}</b> · 24 小时成交：<b>{vol}</b>',
      ovErrLine: ' · 成交量查询失败：{err}',
      hashLine: '市场名称（<b>{src}</b>）：<code>{hash}</code>{nid}',
      nidPart: ' · 物品编号：<code>{nid}</code>',
      src_override: '手动指定',
      src_map: '导入字典',
      src_seed: '内置修正',
      src_inventory: '库存识别',
      'src_en-guess': '英文拼接',
      btnCheckOne: '核查价格',
      btnCraft: '制作补充包',
      btnBatchCraft: '一键制作',
      btnCrafting: '制作中...',
      btnSellAsk: '挂最低在售',
      btnSellAskUndercut: '压价挂在售',
      btnSellBid: '秒卖求购',
      btnSellCustom: '自定义售价',
      btnBatchSell: '一键上架',
      btnSelling: '上架中...',
      btnResetPending: '重置待确认',
      btnVol: '成交量与中位价',
      btnMarket: '市场页面',
      btnEditHash: '修改名称',
      promptHash: '请输入准确的市场名称，或直接粘贴完整的 Steam 市场链接（留空则自动识别）：',
      promptCustomSell: '请输入买家支付售价（例如 {sample}），系统会自动反算税后到手价与挂刀比例：',
      invalidPrice: '输入的售价无效，请填写大于 0 的数字。',
      unsupportedCurrencySell: '当前币种为整数单位，为防止 100 倍标价误差，暂禁用自动上架，请前往 Steam 市场手动挂单。',
      confirmCancel: '取消',
      confirmCraftAnyway: '仍要制作',
      confirmSellAnyway: '仍要上架',
      modalCustomSellTitle: '自定义售价：{name}',
      customPriceLabel: '买家支付售价（{symbol}）',
      customRatioLabel: '目标挂刀比例（成本 / 到手）',
      customRatioNoCost: '未知宝石成本',
      customQuickAsk: '最低在售 {p}',
      customQuickUndercut: '压 0.01（{p}）',
      customQuickBid: '最高求购 {p}',
      customQuickTarget: '目标比例 {t}',
      customPreviewNetRow: '实际买家支付 → 税后到手',
      customPreviewRatioRow: '实际挂刀比例 / 目标上限',
      customWarnInstantSell: '当前定价不高于最高求购价（{bid}），确认后将直接秒卖成交。',
      confirmCustomSell: '确认上架',
      modalCraftWarnTitle: '制作前提醒：{name}',
      modalSellWarnTitle: '上架前提醒：{name}',
      modalCostLabel: '补充包成本',
      modalGemsLabel: '宝石消耗',
      modalAskRow: '最低在售（到手 / 比例）',
      modalBidRow: '最高求购（到手 / 比例）',
      modalListPriceRow: '本次上架买家付 / 实收',
      modalRatioRow: '本次挂刀比例 / 目标上限',
      warnCd: '当前仍处于 24 小时制作冷却期内。',
      warnNoGems: '宝石不足：需要 {need}，当前仅有 {have}。',
      warnUntradableGems: '账号内存在 {n} 个不可交易宝石，请确认本次制作不会导致补充包被交易锁定（可先在 Steam 原页面核对选项）。',
      warnNoAsk: '未能核实到有效的最低在售挂单价。',
      warnNoBid: '当前无有效求购单。',
      warnAskBad: '在售挂刀比例为 {r}，高于目标上限 {t}。',
      warnSellBad: '上架挂刀比例为 {r}，高于目标上限 {t}。',
      warnRounding: '按 Steam 手续费取整规则，实际买家支付价为 {actual}（原设定为 {desired}）。',
      warnLowVol: '近 24 小时成交量偏低（仅 {vol} 件）。',
      warnPriceMissing: '无法获取当前市场价格，无法自动上架。',
      actCraftChecking: '正在核查制作前实时价格...',
      actCrafting: '正在向 Steam 提交制作请求...',
      actCraftOkSync: '制作成功，正在刷新库存以启用上架按钮...',
      actCraftOkReady: '制作成功，剩余 {gems} 宝石，已识别到新补充包，可直接上架。',
      actCraftOkWaitInv: '制作成功，剩余 {gems} 宝石（库存同步稍有延迟，请数秒后点击「刷新库存」）。',
      actCraftErr: '制作失败：{err}',
      actSellChecking: '正在核查上架前实时价格...',
      actSelling: '正在向 Steam 提交上架请求...',
      actSellWaitConfirm: '等待 Steam 手机令牌确认上架：{buyer}（到手 {net}，挂刀比例 {ratio}），请在 Steam App 确认（确认后自动刷新）。',
      actSellWaitConfirmBid: '等待 Steam 手机令牌确认秒卖：{buyer}（实收 {net}，挂刀比例 {ratio}），确认后将直接售出（确认后自动刷新）。',
      actSellWaitEmailConfirm: '等待邮箱确认（{domain}）：{buyer}（到手 {net}，挂刀比例 {ratio}），确认后自动刷新。',
      actSellLive: '上架成功：{buyer}（到手 {net}，挂刀比例 {ratio}），已直接挂入市场在售。',
      actSellSoldDirect: '秒卖成功（已售出）：{buyer}（实收 {net}，挂刀比例 {ratio}），已直接成交。',
      actSellConfirmedLive: '已确认上架：{buyer}（到手 {net}，挂刀比例 {ratio}），已挂入市场在售。',
      actSellConfirmedSold: '已确认并售出（秒卖求购）：{buyer}（实收 {net}，挂刀比例 {ratio}），已直接成交。',
      actSellConfirmedGeneric: '手机令牌已确认，库存已自动刷新。',
      actSellCanceled: '上架确认已取消或未生效（原定价 {buyer}，挂刀比例 {ratio}），补充包已恢复为可上架状态。',
      actSellCanceledGeneric: '检测到该补充包无待确认挂单（已取消或未提交），已恢复为可上架状态。',
      actSellStillPendingServer: 'Steam 市场显示该补充包仍有待确认挂单：{buyer}（到手 {net}，挂刀比例 {ratio}）。若已在手机端取消仍显示此状态，请前往 Steam 市场主页（steamcommunity.com/market）移除「待确认的上架物品」后再点刷新库存。',
      actSellStillPendingServerNoPrice: 'Steam 市场显示该补充包仍有待确认挂单。若已在手机端取消仍显示此状态，请前往 Steam 市场主页（steamcommunity.com/market）移除「待确认的上架物品」后再点刷新库存。',
      actSellPendingCheckErr: '库存已刷新，但无法向 Steam 市场核实待确认队列（{err}），请稍后重试。',
      actSellErr: '上架失败：{err}',
      actNoSellablePack: '当前没有可上架且未处于待确认状态的补充包。',
      actInvalidPackPrice: '无法计算有效到手价（市场价过低或缺失）。',
      actPendingCleared: '已清除待确认标记。',
      ownedCardTitle: '库存中的补充包（{count}）',
      ownedCardHint: '直接从库存 753/6 读取并按游戏合并计数；等待手机确认的物品会锁定防止重复提交。',
      ownedEmpty: '库存中暂无补充包。',
      ownedNotWatch: '未自选',
      ownedLocked: '不可上架 / 冷却锁定',
      ownedWaitConfirm: '等待确认上架',
      ownedGroupMeta: '共 {total} 个（可上架 {mkt} · 待确认 {pending} · 锁定 {locked}）· 成本约 {cost}',
      ownedCountBadge: '×{n}',
      invLoading: '正在读取 Steam 补充包库存...',
      invOk: '库存已同步：共 {total} 个补充包（可上架 {mkt} 个）。',
      invErr: '库存读取失败：{err}',
      scannerTitle: '已扫描的可制作游戏（<span id="sbh-scan-count">{count}</span>）',
      scopeWatch: '自选扫描（{count}）',
      scopeAll: '全库扫描（{count}）',
      batchSellHintWatch: '仅上架自选目标中满足挂刀比例上限的库存补充包',
      batchSellHintAll: '当前为全库扫描模式：点击一键上架会先提醒并仅限自选达标物品',
      batchCraftTitle: '一键制作确认（自选目标）',
      batchCraftNoneCd: '自选目标中当前没有可制作（无冷却）的游戏。',
      batchCraftNoneProfit: '核价完成：自选目标中暂无满足挂刀比例上限且宝石足够的游戏。',
      batchCraftWarnSummary: '即将依次制作 {n} 款达标自选游戏，预计消耗 {gems} 宝石。',
      batchCraftSkipInfo: '已自动跳过 {skip} 款（冷却中 / 高于目标比例 / 宝石不足）。',
      batchCraftConfirmBtn: '确认一键制作（{n}）',
      batchCraftChecking: '正在实时核查 {n} 款可制作自选目标价格...',
      batchCraftProgress: '正在一键制作 {i}/{n}：{name}...',
      batchCraftDone: '一键制作完成：成功 {ok} 款，失败 {fail} 款。',
      batchSellAllModeTitle: '注意：当前处于全库扫描模式',
      batchSellAllModeWarn1: '当前视图为独立「全库扫描列表」（共 {allCount} 款），数量远多于自选目标。',
      batchSellAllModeWarn2: '为防止误上架过多物品，「一键上架」仅处理【自选目标】中满足挂刀比例上限的库存补充包。',
      batchSellAllModeWarn3: '库存中另有 {nonWatch} 个非自选可上架补充包，本次将自动跳过。',
      batchSellContinueWatch: '确认，仅核查自选目标',
      batchSellNoneOwned: '自选目标中当前没有可上架的库存补充包。',
      batchSellChecking: '正在实时核查 {n} 款自选库存补充包价格...',
      batchSellNoneProfit: '核价完成：自选库存中暂无满足挂刀比例上限的补充包。',
      batchSellTitle: '一键上架确认（仅自选达标物品）',
      batchSellWarnSummary: '即将按最低在售（压价 {undercut}）依次上架 {n} 个自选达标补充包。',
      batchSellSkipInfo: '已自动跳过 {skip} 个未达标或缺少价格的自选补充包。',
      batchSellConfirmBtn: '确认一键上架（{n}）',
      batchSellProgress: '正在一键上架 {i}/{n}：{name}...',
      batchSellDone: '一键上架完成：直接上架 {live} 个，待手机确认 {confirm} 个，失败 {fail} 个。',
      batchRowTotalGems: '预计消耗 / 剩余宝石',
      batchRowTotalNet: '预计税后总到手',
      batchRowItems: '待处理清单',
      filterAll: '全部',
      filterAskOk: '在售 ≤ 目标',
      filterBidOk: '求购 ≤ 目标',
      filterCraftable: '可制作',
      viewToTable: '☰ 表格视图',
      viewToGrid: '▦ 网格视图',
      sortLabel: '排序：',
      sortAsk: '在售比例 ↑',
      sortBid: '求购比例 ↑',
      sortGems: '宝石消耗 ↑',
      sortName: '名称',
      tileMetricLabel: '格内比例：',
      metricAsk: '在售',
      metricBid: '求购',
      thGame: '游戏',
      thGemsCost: '宝石 / 成本',
      thAsk: '在售（到手 / 比例）',
      thBid: '求购（到手 / 比例）',
      thAction: '操作',
      watchingBtn: '已自选',
      watchAddBtn: '+ 自选',
      gridLegend:
        '<span class="sbh-legend-dot" style="background:#cbd5e1;"></span>空闲 · ' +
        '<span class="sbh-legend-dot" style="background:#f97316;"></span>冷却中 &nbsp;|&nbsp; ' +
        '<span class="sbh-legend-dot" style="background:#4ade80;"></span>≤ {t} · ' +
        '<span class="sbh-legend-dot" style="background:#fb923c;"></span>{t}–{hi} · ' +
        '<span class="sbh-legend-dot" style="background:#f87171;"></span>&gt; {hi} &nbsp;（{metric} · 点击方块查看详情）',
      cdPillFree: '空闲',
      cdPillCd: '冷却',
      cdPillFreeFull: '无冷却',
      cdPillCdFull: '冷却中',
      cdPillCdAt: '冷却至：{time}',
      modalAskLabel: '最低在售：<b>{text}</b>',
      modalBidLabel: '最高求购：<b>{text}</b>',
      modalOwnedLabel: '库存拥有：{n}（可上架 {m}）',
      modalRemoveWatch: '移出自选',
      modalClose: '关闭',
      tipFormat: '{name}（#{id}）\n宝石：{gems}（成本约 {cost}）\n冷却：{cd}\n库存：{owned}\n在售比例：{askR} | 求购比例：{bidR}',
      statusReady: '就绪',
      statusStopping: '将在当前步骤完成后停止...',
      statusStopped: '已由用户停止。',
      statusEmptyWatch: '自选列表为空。',
      statusScanAsk: '正在扫描在售批次 {i}/{n}...',
      statusScanBid: '正在扫描求购批次 {i}/{n}（共 {c} 款候选）...',
      statusDone: '完成：已扫在售 {a} 款，求购 {b} 款。',
      statusStoppedErr: '已中止：{err}',
      statusCheckOneAsk: '正在核查 #{id} 最低在售...',
      statusCheckOneBid: '正在核查 #{id} 最高求购...',
      statusOneMissing: '#{id} 未在市场找到对应补充包。',
      statusOneDone: '已更新 #{id}',
      statusVolLoading: '正在获取 #{id} 的 24 小时成交量...',
      statusVolOk: '已更新 #{id} 成交量',
      statusVolErr: '#{id} 成交量获取失败：{err}',
      statusNetRetry: '网络波动，正在第 {i}/{m} 次重试...',
      statusHttpRetry: '返回状态码 {code}，正在第 {i}/{m} 次重试...',
      statusEmptyRetry: '批次返回为空，正在第 {i}/{m} 次重试...',
      statusSkippedHash: '已跳过缺失名称：{hash}（重试剩余 {n} 款）',
      err429: '触发 Steam 限流（429），请等待 1–2 分钟后重试',
      errLoggedOut: 'Steam 登录已过期，请刷新页面重新登录',
      errHttp: '状态码 {code}',
      errNet: '网络错误：{msg}',
      errNoOverview: '暂无概览数据',
      errTooManyBad: '缺失名称过多或无法识别（最后一项：{hash}）',
      errEmptyParse: '未能从 Steam 批量页面解析到物品数据',
      errUnknownResult: 'Steam 未返回成功状态（代码：{code}）',
      errInvParse: '库存数据解析失败',
      // Statistics / Historical Income Dashboard
      statsTitle: '历史收益统计',
      statsBasisBadge: '基于已确认上架 · 预计实收',
      statsHint: '仅记录通过本助手已确认上架（或秒卖）的补充包，成本按当时宝石单价快照保存；可随时手动编辑售价或导出 JSON 备份。',
      statsAddBtn: '+ 手动记账',
      statsExportBtn: '导出 JSON',
      statsImportBtn: '导入 JSON',
      statsPeriodToday: '今天',
      statsPeriod7d: '近 7 天',
      statsPeriod30d: '近 30 天',
      statsPeriodMonth: '本月',
      statsPeriodAll: '全部',
      statsPeriodCustom: '自定义',
      statsDateFrom: '开始日期',
      statsDateTo: '结束日期',
      statsCurrencyLabel: '币种：',
      statsKpiNet: '预计税后实收',
      statsKpiNetSub: '买家总付 {buyer} · 手续费 {fee}',
      statsKpiCost: '宝石总成本',
      statsKpiCostSub: '共消耗 {gems} 宝石',
      statsKpiRatio: '加权挂刀比例 / 净收益',
      statsKpiProfitSub: '净收益 {profit}（{pct}）',
      statsKpiProfitNoCost: '暂无含成本记录',
      statsKpiCount: '已确认上架数',
      statsKpiCountSub: '均价 {avg} · {modes}',
      statsChartTitle: '收益趋势',
      statsChartLegendNet: '预计实收',
      statsChartLegendCost: '宝石成本',
      statsChartEmpty: '所选时间段内暂无已确认记录。',
      statsChartHoverHint: '悬停或点击柱状图查看单日/单期明细',
      statsChartBucketDetail: '{label}：共 {count} 个 · 实收 {net} · 成本 {cost} · 净收益 {profit} · 比例 {ratio}',
      statsGamesTitle: '按游戏汇总（{count} 款）',
      statsGamesSortProfit: '净收益 ↓',
      statsGamesSortNet: '实收 ↓',
      statsGamesSortCount: '数量 ↓',
      statsGamesSortRatio: '比例 ↑',
      statsThGame: '游戏',
      statsThCount: '数量',
      statsThGemsCost: '宝石 / 成本',
      statsThNet: '税后实收',
      statsThRatio: '加权比例',
      statsThProfit: '净收益',
      statsLedgerTitle: '历史明细记录（{shown} / {total}）',
      statsStatusConfirmed: '已确认',
      statsStatusVoid: '已作废',
      statsStatusAll: '全部状态',
      statsSearchPlaceholder: '搜索游戏名、编号或备注...',
      statsLedgerEmpty: '当前筛选条件下没有历史记录。',
      statsThDate: '时间',
      statsThMode: '方式',
      statsThPrice: '买家付 → 实收',
      statsThStatus: '状态',
      statsThActions: '操作',
      statsMode_ask: '挂在售',
      statsMode_bid: '秒卖',
      statsMode_custom: '自定义',
      statsMode_manual: '手动',
      statsEditBtn: '编辑',
      statsDeleteBtn: '删除',
      statsModalAddTitle: '手动添加收益记录',
      statsModalEditTitle: '编辑记录：{name}',
      statsFieldGamePick: '快速选择可制作游戏（自动填充宝石成本）',
      statsFieldGamePickNone: '— 手动填写下方游戏信息 —',
      statsFieldAppId: '游戏编号（AppID）',
      statsFieldGameName: '游戏名称',
      statsFieldDate: '记录时间',
      statsFieldGems: '宝石消耗（可选）',
      statsFieldCost: '成本金额（{symbol}，留空自动按宝石算）',
      statsFieldBuyer: '买家支付售价（{symbol}）',
      statsFieldRatio: '挂刀比例（成本 / 实收）',
      statsFieldStatus: '记录状态',
      statsFieldNote: '备注（可选）',
      statsFieldNotePlaceholder: '例如：在 Steam 手机端调价',
      statsPriceHistoryLabel: '价格变动记录',
      statsSaveBtn: '保存记录',
      statsDeleteConfirmTitle: '确认删除该记录？',
      statsDeleteConfirmWarn: '即将永久删除「{name}」（实收 {net}），此操作不可撤销。',
      statsDeleteConfirmBtn: '确认删除',
      statsImportOk: 'JSON 导入完成：新增 {added} 条，跳过重复 {skipped} 条。',
      statsImportErr: 'JSON 导入失败：{err}',
      statsImportInvalid: '文件格式无效：未找到有效的记录数组。',
      statsExportOk: '已导出 {count} 条记录为 JSON 文件。',
      statsRecordAdded: '已添加手动记录。',
      statsRecordUpdated: '已更新记录。',
      statsRecordDeleted: '已删除记录。',
      statsMissingGameOrPrice: '请填写有效的游戏名称（或编号）和售价。',
      statsReason_initial: '初始上架',
      statsReason_edit: '手动调价',
      statsReason_reprice: '一键改价',
    },
    en: {
      pageTitle: 'Steam Booster Pack Helper',
      jumpBtn: 'Open Booster Pack Helper',
      appTitle: 'Booster Pack Helper',
      stageBadge: 'Stage 2 · v0.9.0',
      navMain: 'Main',
      navStats: 'Statistics',
      loading: 'Loading Steam session and eligible games...',
      loadFailTitle: 'Failed to Load Steam Data',
      retry: 'Retry',
      notLoggedIn: 'No active Steam session found. Sign in via Steam\'s official login page to return here.',
      signInBtn: 'Sign in to Steam',
      refreshBtn: 'Refresh All',
      refreshInvBtn: 'Refresh Inventory',
      originalPageBtn: 'Original Steam Page',
      gemsRemaining: 'Remaining Gems',
      unavailable: 'Unavailable',
      summaryMeta: 'Eligible: <b>{eligible}</b> · Unmarketable skipped: <b>{unmark}</b> · Owned Packs: <b>{owned}</b> (Marketable <b>{mkt}</b>){tradable}',
      tradablePart: ' · Tradable: {t} / Untradable: {u}',
      scanWatchBtn: 'Scan Watchlist (Ask + Bid)',
      scanAllBtn: 'Scan All Eligible',
      stopBtn: 'Stop',
      funnelLabel: '2-stage funnel when scanning all (skip Bid check if Ask 挂刀比例 > target × 1.05)',
      sackPriceLabel: '一袋宝石 Price (per 1,000 gems)',
      checkSackBtn: 'Check Market Sack',
      checking: 'Checking...',
      marketSackRef: 'Market Sack: {price}',
      useBtn: 'Use',
      sackUnavailable: 'Sack price unavailable',
      targetRatioLabel: 'Max Target 挂刀比例 (default 0.80)',
      undercutLabel: 'Ask Undercut (default 0.00)',
      undercutHint: 'Set 0.01 to list at 0.01 below the current lowest Ask.',
      walletCurrLabel: 'Wallet currency detected: <b>{curr}</b>',
      importSummary: 'Hash Map & Unmarketables Import (market_hash_names.js / unmarketables.js)',
      importDesc: 'Filtered automatically to your <b>{count}</b> eligible games and watchlist so local storage stays small.',
      mapStats: '<br>Loaded overrides: <b>{maps}</b> · Unmarketables: <b>{unmark}</b> · Bad-hash cache: <b>{bad}</b>',
      importHashLabel: 'Import <code>market_hash_names.js</code>',
      importUnmarkLabel: 'Import <code>unmarketables.js</code>',
      pastePlaceholder: '...or paste file contents here',
      importHashBtn: 'Import Hash Map',
      importUnmarkBtn: 'Import Unmarketables',
      clearBadBtn: 'Clear Bad-Hash Cache',
      impHashOk: 'Imported {matched} matching hashes from {total} total ({kb} KB stored).',
      impHashErr: 'Hash import failed: {err}',
      impUnmarkOk: 'Imported {matched} matching unmarketables from {total} total.',
      impUnmarkErr: 'Unmarketables import failed: {err}',
      impBadCleared: 'Cleared bad-hash cache.',
      impErrObj: 'Expected an object mapping App ID to market hash name.',
      impErrArr: 'Expected an array of App IDs.',
      impErrBlock: 'Could not find valid {open}...{close} block.',
      watchManageSummary: 'Add / Remove Watchlist Targets ({count} saved)',
      showCardManageLabel: 'Show Edit Hash, Remove, and Reset Confirm buttons on Watchlist cards',
      watchManageListLabel: 'Quick-remove current targets:',
      watchManageEmpty: 'Watchlist is empty.',
      searchLabel: 'Add Target Game (App ID or Game Name)',
      searchPlaceholder: 'e.g. 1451940 or Desktop Girlfriend',
      searchHint: 'Type an App ID or game name to filter your eligible games.',
      searchEmpty: 'No eligible games matched.',
      unmarkBadge: 'Unmarketable',
      costMeta: 'Cost: {gems} gems{cd}',
      cdActiveDot: ' · Cooldown active',
      addedBtn: 'Added',
      addBtn: 'Add',
      watchTitle: 'Watchlist Targets (<span id="sbh-target-count">{count}</span>)',
      watchHint: 'Ask = lowest listing · Fast = highest buy order · Live prices checked before craft or sell',
      watchEmpty: 'No targets added yet. Expand "Add / Remove Watchlist Targets" above.',
      watchViewToDetailed: 'Detailed View',
      watchViewToCompact: 'Compact View',
      watchCollapseBtn: 'Collapse',
      watchExpandBtn: 'Expand',
      watchSummaryStats: 'Craftable {craftable} · Target OK {ok} · Marketable {mkt}{pendingPart}',
      watchSummaryPending: ' · Pending {pending}',
      watchFilterAll: 'All',
      watchFilterActionable: 'Actionable',
      watchFilterOk: 'Target OK',
      watchFilterOwned: 'Owned / Pending',
      watchFilterCraftable: 'Craftable',
      watchSearchPlaceholder: 'Filter watchlist by name or ID...',
      watchSortDefault: 'Sort: Default',
      watchSortActionable: 'Sort: Actionable First',
      watchSortAsk: 'Sort: Ask Ratio',
      watchSortBid: 'Sort: Bid Ratio',
      watchFilterEmpty: 'No watchlist targets match the current filter ({total} total).',
      watchFilterReset: 'Reset Filter',
      watchShowingCount: 'Showing {shown} / {total}',
      compactPriceLine: 'Ask <b>{ask}</b> → <b>{askNet}</b> · Bid <b>{bid}</b> → <b>{bidNet}</b>',
      btnCraftShort: 'Craft',
      btnSellAskShort: 'Ask',
      btnSellAskUndercutShort: 'Undercut',
      btnSellBidShort: 'Bid',
      btnSellCustomShort: 'Custom',
      btnDetailsMore: 'Details ▾',
      btnDetailsLess: 'Less ▴',
      notEligibleRow: 'App ID #{id} (not in eligible list)',
      removeBtn: 'Remove',
      metaGemsCost: '#{id} · {gems} gems (Cost ≈ {cost})',
      ownedBadge: 'Owned: {n}',
      ownedMktBadge: 'Marketable: {n}',
      ownedLockedBadge: 'Locked: {n}',
      pendingConfirmBadge: 'Waiting Confirm: {n}',
      badgeHashMissing: 'Hash Missing',
      badgeAskOk: 'Ask {r} (OK)',
      badgeAskWarn: 'Ask {r} (> {t})',
      badgeNoAsk: 'No Ask',
      badgeAskEmpty: 'Ask —',
      badgeBidOk: 'Fast {r} (OK)',
      badgeBidWarn: 'Fast {r}',
      badgeNoBid: 'No Bid',
      badgeBidEmpty: 'Fast —',
      badgeCd: 'Cooldown',
      badgeCdAt: 'Cooldown: {time}',
      badgeFree: 'Craftable',
      priceLine: 'Ask: <b>{ask}</b> (Net: <b>{askNet}</b>) · Bid: <b>{bid}</b> (Net: <b>{bidNet}</b>){ov}',
      ovLine: ' · Median: <b>{med}</b> · 24h Vol: <b>{vol}</b>',
      ovErrLine: ' · Vol error: {err}',
      hashLine: 'Hash [<b>{src}</b>]: <code>{hash}</code>{nid}',
      nidPart: ' · nameid: <code>{nid}</code>',
      src_override: 'override',
      src_map: 'map',
      src_seed: 'seed',
      src_inventory: 'inventory',
      'src_en-guess': 'en-guess',
      btnCheckOne: 'Check Prices',
      btnCraft: 'Craft Pack',
      btnBatchCraft: 'One-Click Craft',
      btnCrafting: 'Crafting...',
      btnSellAsk: 'Sell (Ask)',
      btnSellAskUndercut: 'Sell (Undercut)',
      btnSellBid: 'Quick Sell (Bid)',
      btnSellCustom: 'Custom Sell',
      btnBatchSell: 'One-Click List',
      btnSelling: 'Listing...',
      btnResetPending: 'Reset Pending',
      btnVol: 'Vol / Median',
      btnMarket: 'Market Page',
      btnEditHash: 'Edit Hash',
      promptHash: 'Paste exact market hash name OR full Steam Market listing URL (blank = auto):',
      promptCustomSell: 'Enter buyer-pays price (e.g. {sample}). Net received and 挂刀比例 will be calculated automatically:',
      invalidPrice: 'Invalid price entered. Please input a number greater than 0.',
      unsupportedCurrencySell: 'This currency uses whole units. Automatic listing is disabled to prevent 100x pricing errors; please list on Steam Market manually.',
      confirmCancel: 'Cancel',
      confirmCraftAnyway: 'Craft Anyway',
      confirmSellAnyway: 'List Anyway',
      modalCustomSellTitle: 'Custom Sell: {name}',
      customPriceLabel: 'Buyer Pays ({symbol})',
      customRatioLabel: 'Target 挂刀比例 (Cost / Net)',
      customRatioNoCost: 'Gem cost unknown',
      customQuickAsk: 'Ask {p}',
      customQuickUndercut: '-0.01 ({p})',
      customQuickBid: 'Bid {p}',
      customQuickTarget: 'Target {t}',
      customPreviewNetRow: 'Actual Buyer Pays → Seller Net',
      customPreviewRatioRow: 'Actual 挂刀比例 / Target',
      customWarnInstantSell: 'Price is at or below highest buy order ({bid}) — will instant-sell once confirmed.',
      confirmCustomSell: 'Confirm Listing',
      modalCraftWarnTitle: 'Pre-Craft Alert: {name}',
      modalSellWarnTitle: 'Pre-Sell Alert: {name}',
      modalCostLabel: 'Pack Cost',
      modalGemsLabel: 'Gem Cost',
      modalAskRow: 'Lowest Ask (Net / 挂刀比例)',
      modalBidRow: 'Highest Bid (Net / 挂刀比例)',
      modalListPriceRow: 'Buyer Pays / Seller Net',
      modalRatioRow: '挂刀比例 / Target',
      warnCd: '24-hour crafting cooldown is active.',
      warnNoGems: 'Insufficient gems: need {need}, have {have}.',
      warnUntradableGems: 'Account has {n} untradable gems. Verify on Steam\'s Booster Creator page that crafting will not lock the pack.',
      warnNoAsk: 'Could not verify an active lowest sell listing.',
      warnNoBid: 'No active buy order found.',
      warnAskBad: 'Ask 挂刀比例 is {r}, worse than target {t}.',
      warnSellBad: 'Listing 挂刀比例 is {r}, worse than target {t}.',
      warnRounding: 'Due to Steam fee rounding, actual buyer pays {actual} (requested {desired}).',
      warnLowVol: 'Low 24h volume ({vol} sold).',
      warnPriceMissing: 'No valid market price available for listing.',
      actCraftChecking: 'Checking live prices before crafting...',
      actCrafting: 'Submitting craft request to Steam...',
      actCraftOkSync: 'Craft succeeded. Refreshing inventory to enable selling...',
      actCraftOkReady: 'Crafted! {gems} gems left. New pack detected and ready to sell.',
      actCraftOkWaitInv: 'Crafted! {gems} gems left (inventory still syncing — click Refresh Inventory shortly).',
      actCraftErr: 'Craft failed: {err}',
      actSellChecking: 'Checking live prices before listing...',
      actSelling: 'Submitting market listing to Steam...',
      actSellWaitConfirm: 'Waiting for Steam Mobile confirmation to list: {buyer} (Net {net}, 挂刀比例 {ratio}) — auto-refreshing.',
      actSellWaitConfirmBid: 'Waiting for Steam Mobile confirmation for instant sell: {buyer} (Net {net}, 挂刀比例 {ratio}) — sells immediately once confirmed.',
      actSellWaitEmailConfirm: 'Waiting for email confirmation ({domain}): {buyer} (Net {net}, 挂刀比例 {ratio}) — auto-refreshing.',
      actSellLive: 'Listed live at {buyer} (Net {net}, 挂刀比例 {ratio}).',
      actSellSoldDirect: 'Sold immediately to buy order at {buyer} (Net {net}, 挂刀比例 {ratio}).',
      actSellConfirmedLive: 'Confirmed & listed on Market: {buyer} (Net {net}, 挂刀比例 {ratio}).',
      actSellConfirmedSold: 'Confirmed & SOLD (instant buy order): {buyer} (Net {net}, 挂刀比例 {ratio}).',
      actSellConfirmedGeneric: 'Mobile confirmation completed — inventory refreshed.',
      actSellCanceled: 'Listing confirmation canceled/declined (was {buyer}, 挂刀比例 {ratio}) — pack is unlocked and ready to list.',
      actSellCanceledGeneric: 'No pending market confirmation found (canceled or not submitted) — pack is unlocked and ready to list.',
      actSellStillPendingServer: 'Steam Market still holds an unconfirmed listing for this pack: {buyer} (Net {net}, 挂刀比例 {ratio}). If you already canceled in the Mobile App, remove the draft on Steam Market home (steamcommunity.com/market) under "My listings awaiting confirmation", then click Refresh Inventory.',
      actSellStillPendingServerNoPrice: 'Steam Market still holds an unconfirmed listing for this pack. If you already canceled in the Mobile App, remove the draft on Steam Market home (steamcommunity.com/market) under "My listings awaiting confirmation", then click Refresh Inventory.',
      actSellPendingCheckErr: 'Inventory synced, but failed to verify pending confirmations with Steam Market ({err}). Please retry shortly.',
      actSellErr: 'Listing failed: {err}',
      actNoSellablePack: 'No marketable pack available to sell (or all are awaiting confirmation).',
      actInvalidPackPrice: 'Cannot compute a valid net seller price (market price too low or missing).',
      actPendingCleared: 'Cleared pending confirmation flag.',
      ownedCardTitle: 'Owned Booster Packs in Inventory ({count})',
      ownedCardHint: 'Loaded from Steam inventory 753/6 and grouped by game. Packs awaiting mobile confirmation are locked.',
      ownedEmpty: 'No booster packs found in inventory.',
      ownedNotWatch: 'Not watched',
      ownedLocked: 'Locked / Unmarketable',
      ownedWaitConfirm: 'Waiting for Confirm',
      ownedGroupMeta: 'Total {total} (Marketable {mkt} · Pending {pending} · Locked {locked}) · Cost ≈ {cost}',
      ownedCountBadge: '×{n}',
      invLoading: 'Loading Steam booster pack inventory...',
      invOk: 'Inventory synced: {total} booster pack(s) ({mkt} marketable).',
      invErr: 'Inventory load failed: {err}',
      scannerTitle: 'Scanned Eligible Games (<span id="sbh-scan-count">{count}</span>)',
      scopeWatch: 'Watchlist Scan ({count})',
      scopeAll: 'All Eligible Scan ({count})',
      batchSellHintWatch: 'Lists only Watchlist inventory packs meeting your target ratio',
      batchSellHintAll: 'All-Eligible mode active: alerts before listing (Watchlist only)',
      batchCraftTitle: 'Batch Craft Confirmation (Watchlist)',
      batchCraftNoneCd: 'No craftable (cooldown-free) games in Watchlist.',
      batchCraftNoneProfit: 'Live check done: no Watchlist games meet target ratio and gem budget.',
      batchCraftWarnSummary: 'About to craft {n} qualifying Watchlist game(s), costing {gems} gems.',
      batchCraftSkipInfo: 'Skipped {skip} target(s) (cooldown / above target ratio / insufficient gems).',
      batchCraftConfirmBtn: 'Craft {n} Pack(s)',
      batchCraftChecking: 'Checking live prices for {n} craftable Watchlist target(s)...',
      batchCraftProgress: 'Batch crafting {i}/{n}: {name}...',
      batchCraftDone: 'Batch craft done: {ok} succeeded, {fail} failed.',
      batchSellAllModeTitle: 'Alert: Scan All Eligible Mode Active',
      batchSellAllModeWarn1: 'You are viewing the separate "All Eligible Scan" list ({allCount} games), which is much larger than your Watchlist.',
      batchSellAllModeWarn2: 'To avoid listing unintended items, One-Click List is restricted strictly to Watchlist packs meeting your target ratio.',
      batchSellAllModeWarn3: '{nonWatch} non-Watchlist marketable pack(s) in inventory will be ignored.',
      batchSellContinueWatch: 'Continue (Watchlist Only)',
      batchSellNoneOwned: 'No marketable inventory packs belong to your Watchlist.',
      batchSellChecking: 'Checking live prices for {n} owned Watchlist game(s)...',
      batchSellNoneProfit: 'Live check done: no owned Watchlist packs meet your target ratio.',
      batchSellTitle: 'Batch List Confirmation (Watchlist Only)',
      batchSellWarnSummary: 'About to list {n} qualifying Watchlist pack(s) at lowest Ask (undercut {undercut}).',
      batchSellSkipInfo: 'Skipped {skip} Watchlist pack(s) above target ratio or missing price.',
      batchSellConfirmBtn: 'List {n} Pack(s)',
      batchSellProgress: 'Batch listing {i}/{n}: {name}...',
      batchSellDone: 'Batch list done: {live} live, {confirm} awaiting confirm, {fail} failed.',
      batchRowTotalGems: 'Total Gems / Est. Left',
      batchRowTotalNet: 'Est. Total Seller Net',
      batchRowItems: 'Items',
      filterAll: 'All',
      filterAskOk: 'Ask ≤ Target',
      filterBidOk: 'Fast ≤ Target',
      filterCraftable: 'Craftable',
      viewToTable: '☰ Table View',
      viewToGrid: '▦ Grid View',
      sortLabel: 'Sort:',
      sortAsk: 'Ask Ratio ↑',
      sortBid: 'Fast Ratio ↑',
      sortGems: 'Gems ↑',
      sortName: 'Name',
      tileMetricLabel: 'Tile Ratio:',
      metricAsk: 'Ask',
      metricBid: 'Fast',
      thGame: 'Game',
      thGemsCost: 'Gems / Cost',
      thAsk: 'Ask (Net / Ratio)',
      thBid: 'Fast (Net / Ratio)',
      thAction: 'Action',
      watchingBtn: 'Watching',
      watchAddBtn: '+ Watch',
      gridLegend:
        '<span class="sbh-legend-dot" style="background:#cbd5e1;"></span>CD Free · ' +
        '<span class="sbh-legend-dot" style="background:#f97316;"></span>Under CD &nbsp;|&nbsp; ' +
        '<span class="sbh-legend-dot" style="background:#4ade80;"></span>≤ {t} · ' +
        '<span class="sbh-legend-dot" style="background:#fb923c;"></span>{t}–{hi} · ' +
        '<span class="sbh-legend-dot" style="background:#f87171;"></span>&gt; {hi} &nbsp;({metric} · click tile for details)',
      cdPillFree: 'FREE',
      cdPillCd: 'CD',
      cdPillFreeFull: 'CD Free',
      cdPillCdFull: 'Under CD',
      cdPillCdAt: 'CD: {time}',
      modalAskLabel: 'Ask: <b>{text}</b>',
      modalBidLabel: 'Fast: <b>{text}</b>',
      modalOwnedLabel: 'Inventory: {n} (Marketable {m})',
      modalRemoveWatch: 'Remove Watch',
      modalClose: 'Close',
      tipFormat: '{name} (#{id})\nGems: {gems} (Cost ≈ {cost})\nCD: {cd}\nOwned: {owned}\nAsk: {askR} | Fast: {bidR}',
      statusReady: 'Ready',
      statusStopping: 'Stopping after current step...',
      statusStopped: 'Stopped by user.',
      statusEmptyWatch: 'Watchlist is empty.',
      statusScanAsk: 'Scanning Ask batch {i}/{n}...',
      statusScanBid: 'Scanning Bid batch {i}/{n} ({c} candidates)...',
      statusDone: 'Done: Ask {a} games, Bid {b} candidates.',
      statusStoppedErr: 'Stopped: {err}',
      statusCheckOneAsk: 'Checking #{id} Ask...',
      statusCheckOneBid: 'Checking #{id} Bid...',
      statusOneMissing: '#{id} hash not found on Market',
      statusOneDone: 'Updated #{id}',
      statusVolLoading: 'Fetching 24h volume for #{id}...',
      statusVolOk: 'Volume updated #{id}',
      statusVolErr: 'Vol failed #{id}: {err}',
      statusNetRetry: 'Network hiccup, retry {i}/{m}...',
      statusHttpRetry: 'HTTP {code}, retry {i}/{m}...',
      statusEmptyRetry: 'Empty batch response, retry {i}/{m}...',
      statusSkippedHash: 'Skipped missing hash: {hash} (retrying {n})',
      err429: 'Rate limited (429) — wait 1–2 min',
      errLoggedOut: 'Steam session expired — reload to sign in',
      errHttp: 'HTTP {code}',
      errNet: 'Network error: {msg}',
      errNoOverview: 'No overview data',
      errTooManyBad: 'Too many/unresolved missing hashes (last: {hash})',
      errEmptyParse: 'No items parsed from Steam multibuy/multisell response',
      errUnknownResult: 'Steam did not return success (code: {code})',
      errInvParse: 'Failed to parse inventory response',
      // Statistics / Historical Income Dashboard
      statsTitle: 'Historical Income',
      statsBasisBadge: 'Confirmed Listings · Expected Income',
      statsHint: 'Tracks booster packs confirmed via this helper with gem cost snapshotted at listing time. Edit prices anytime or export/import JSON backups.',
      statsAddBtn: '+ Add Record',
      statsExportBtn: 'Export JSON',
      statsImportBtn: 'Import JSON',
      statsPeriodToday: 'Today',
      statsPeriod7d: '7D',
      statsPeriod30d: '30D',
      statsPeriodMonth: 'This Month',
      statsPeriodAll: 'All Time',
      statsPeriodCustom: 'Custom',
      statsDateFrom: 'From',
      statsDateTo: 'To',
      statsCurrencyLabel: 'Currency:',
      statsKpiNet: 'Expected Net Revenue',
      statsKpiNetSub: 'Buyer Paid {buyer} · Fees {fee}',
      statsKpiCost: 'Total Gem Cost',
      statsKpiCostSub: '{gems} gems total',
      statsKpiRatio: 'Weighted Ratio & Profit',
      statsKpiProfitSub: 'Profit {profit} ({pct})',
      statsKpiProfitNoCost: 'No cost data recorded',
      statsKpiCount: 'Confirmed Packs',
      statsKpiCountSub: 'Avg {avg} · {modes}',
      statsChartTitle: 'Income Trend',
      statsChartLegendNet: 'Expected Net',
      statsChartLegendCost: 'Gem Cost',
      statsChartEmpty: 'No confirmed records in the selected period.',
      statsChartHoverHint: 'Hover or click a bar to inspect period details',
      statsChartBucketDetail: '{label}: {count} pack(s) · Net {net} · Cost {cost} · Profit {profit} · Ratio {ratio}',
      statsGamesTitle: 'Breakdown by Game ({count})',
      statsGamesSortProfit: 'Profit ↓',
      statsGamesSortNet: 'Net ↓',
      statsGamesSortCount: 'Count ↓',
      statsGamesSortRatio: 'Ratio ↑',
      statsThGame: 'Game',
      statsThCount: 'Count',
      statsThGemsCost: 'Gems / Cost',
      statsThNet: 'Expected Net',
      statsThRatio: 'Weighted Ratio',
      statsThProfit: 'Profit',
      statsLedgerTitle: 'Ledger Records ({shown} / {total})',
      statsStatusConfirmed: 'Confirmed',
      statsStatusVoid: 'Void',
      statsStatusAll: 'All Statuses',
      statsSearchPlaceholder: 'Search game name, AppID, or note...',
      statsLedgerEmpty: 'No records match the current filters.',
      statsThDate: 'Date',
      statsThMode: 'Mode',
      statsThPrice: 'Buyer → Net',
      statsThStatus: 'Status',
      statsThActions: 'Actions',
      statsMode_ask: 'Ask',
      statsMode_bid: 'Bid',
      statsMode_custom: 'Custom',
      statsMode_manual: 'Manual',
      statsEditBtn: 'Edit',
      statsDeleteBtn: 'Delete',
      statsModalAddTitle: 'Add Manual Income Record',
      statsModalEditTitle: 'Edit Record: {name}',
      statsFieldGamePick: 'Quick Pick Eligible Game (auto-fills gem cost)',
      statsFieldGamePickNone: '— Enter game details manually below —',
      statsFieldAppId: 'App ID',
      statsFieldGameName: 'Game Name',
      statsFieldDate: 'Date & Time',
      statsFieldGems: 'Gem Cost (optional)',
      statsFieldCost: 'Cost Amount ({symbol}, blank = calc from gems)',
      statsFieldBuyer: 'Buyer Pays ({symbol})',
      statsFieldRatio: '挂刀比例 (Cost / Net)',
      statsFieldStatus: 'Status',
      statsFieldNote: 'Note (optional)',
      statsFieldNotePlaceholder: 'e.g. Adjusted price in Steam App',
      statsPriceHistoryLabel: 'Price History',
      statsSaveBtn: 'Save Record',
      statsDeleteConfirmTitle: 'Delete this record?',
      statsDeleteConfirmWarn: 'Permanently delete "{name}" (Net {net})? This cannot be undone.',
      statsDeleteConfirmBtn: 'Delete',
      statsImportOk: 'JSON import complete: added {added}, skipped {skipped} duplicate(s).',
      statsImportErr: 'JSON import failed: {err}',
      statsImportInvalid: 'Invalid JSON format: expected a records array.',
      statsExportOk: 'Exported {count} record(s) to JSON.',
      statsRecordAdded: 'Manual record added.',
      statsRecordUpdated: 'Record updated.',
      statsRecordDeleted: 'Record deleted.',
      statsMissingGameOrPrice: 'Please provide a valid game name (or AppID) and price.',
      statsReason_initial: 'Initial listing',
      statsReason_edit: 'Manual edit',
      statsReason_reprice: 'Auto-reprice',
    },
  };

  function detectInitialLang(steamLangHint) {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      if (saved.lang === 'zh' || saved.lang === 'en') return saved.lang;
    } catch {
      // Ignore
    }
    if (steamLangHint) {
      return /chinese/i.test(steamLangHint) ? 'zh' : 'en';
    }
    return /^zh/i.test(navigator.language || '') ? 'zh' : 'en';
  }

  function makeTranslator(lang) {
    const dict = I18N[lang === 'en' ? 'en' : 'zh'];
    return function t(key, params) {
      let str = dict[key] ?? I18N.en[key] ?? key;
      if (params) {
        for (const [k, v] of Object.entries(params)) {
          str = str.replaceAll(`{${k}}`, String(v ?? ''));
        }
      }
      return str;
    };
  }

  if (!window.location.hash.startsWith('#pack-helper')) {
    const jt = makeTranslator(detectInitialLang());
    const jump = document.createElement('a');
    jump.href = 'https://steamcommunity.com/tradingcards/faq/#pack-helper';
    jump.textContent = jt('jumpBtn');
    jump.style.cssText =
      'position:fixed;right:16px;bottom:16px;z-index:99999;background:#1a9fff;color:#fff;' +
      'padding:10px 16px;border-radius:999px;font:600 13px/1 system-ui,sans-serif;' +
      'text-decoration:none;box-shadow:0 6px 20px rgba(0,0,0,.4);';
    jump.addEventListener('click', () => setTimeout(() => location.reload(), 50));
    document.body.appendChild(jump);
    return;
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function getCurrencyCfg(currencyId) {
    return CURRENCIES[Number(currencyId)] || { code: `#${currencyId}`, zhName: `#${currencyId}`, symbol: '', decimals: 2 };
  }

  function formatCurrencyLabel(currencyId, lang) {
    const c = getCurrencyCfg(currencyId);
    return lang === 'zh' ? `${c.zhName} (${c.symbol})` : `${c.code} (${c.symbol})`;
  }

  function safeDecode(str) {
    try {
      return decodeURIComponent(str);
    } catch {
      return str;
    }
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getGridRatioClass(ratio, targetRatio) {
    if (ratio === null || ratio === undefined) return 'none';
    const eps = 1e-9;
    if (ratio <= targetRatio + eps) return 'green';
    if (ratio <= targetRatio + ORANGE_EXCEED_RANGE + eps) return 'orange';
    return 'red';
  }

  // ---------- Persistence ----------
  function loadState(detectedCurrency, steamLangHint) {
    const defaults = {
      lang: detectInitialLang(steamLangHint),
      sackPrice: 3.55,
      targetRatio: 0.80,
      askUndercutUnits: 0,
      currency: CURRENCIES[detectedCurrency] ? Number(detectedCurrency) : 23,
      targets: [],
      hashMap: {},
      unmarketables: [],
      badHashes: [],
      pendingConfirmAssetIds: [],
      pendingConfirmDrafts: {},
      funnelEnabled: true,
      viewMode: 'table',
      gridMetric: 'ask',
      watchViewMode: 'compact',
      watchCollapsed: false,
      watchSort: 'default',
    };
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return {
        ...defaults,
        ...saved,
        lang: saved.lang === 'zh' || saved.lang === 'en' ? saved.lang : defaults.lang,
        askUndercutUnits: Math.max(0, Math.round(Number(saved.askUndercutUnits) || 0)),
        targets: Array.isArray(saved.targets) ? saved.targets : [],
        hashMap: saved.hashMap && typeof saved.hashMap === 'object' ? saved.hashMap : {},
        unmarketables: Array.isArray(saved.unmarketables) ? saved.unmarketables.map(String) : [],
        badHashes: Array.isArray(saved.badHashes) ? saved.badHashes : [],
        pendingConfirmAssetIds: Array.isArray(saved.pendingConfirmAssetIds)
          ? saved.pendingConfirmAssetIds.map(String)
          : [],
        pendingConfirmDrafts:
          saved.pendingConfirmDrafts && typeof saved.pendingConfirmDrafts === 'object' && !Array.isArray(saved.pendingConfirmDrafts)
            ? saved.pendingConfirmDrafts
            : {},
        funnelEnabled: typeof saved.funnelEnabled === 'boolean' ? saved.funnelEnabled : true,
        viewMode: saved.viewMode === 'grid' ? 'grid' : 'table',
        gridMetric: saved.gridMetric === 'bid' ? 'bid' : 'ask',
        watchViewMode: saved.watchViewMode === 'detailed' ? 'detailed' : 'compact',
        watchCollapsed: typeof saved.watchCollapsed === 'boolean' ? saved.watchCollapsed : false,
        watchSort: ['default', 'actionable', 'ask_ratio', 'bid_ratio'].includes(saved.watchSort)
          ? saved.watchSort
          : 'default',
      };
    } catch {
      return defaults;
    }
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      alert(e.message || String(e));
      return false;
    }
  }

  // ---------- Ledger Persistence & Analytics Engine (Extensible JSON Store) ----------
  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function toLocalDateStr(ts) {
    const d = new Date(ts);
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function toLocalDateTimeInputValue(ts) {
    const d = new Date(ts);
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  function formatRecordDate(ts) {
    if (!ts) return '—';
    const d = new Date(ts);
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  function resolvePeriodRange(period, customFrom, customTo, nowMs = Date.now()) {
    const now = new Date(nowMs);
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).getTime();

    if (period === 'today') return { startMs: startOfToday, endMs: endOfToday };
    if (period === '7d') return { startMs: startOfToday - 6 * 86400000, endMs: endOfToday };
    if (period === '30d') return { startMs: startOfToday - 29 * 86400000, endMs: endOfToday };
    if (period === 'month') {
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0).getTime();
      return { startMs: startOfMonth, endMs: endOfToday };
    }
    if (period === 'custom') {
      let startMs = null;
      let endMs = null;
      if (customFrom && /^\d{4}-\d{2}-\d{2}$/.test(customFrom)) {
        const [y, m, d] = customFrom.split('-').map(Number);
        startMs = new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
      }
      if (customTo && /^\d{4}-\d{2}-\d{2}$/.test(customTo)) {
        const [y, m, d] = customTo.split('-').map(Number);
        endMs = new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
      }
      return { startMs, endMs };
    }
    return { startMs: null, endMs: null };
  }

  function createRecordId() {
    return `rec_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function normalizeLedgerRecord(raw, fallbackCurrency = 23) {
    if (!raw || typeof raw !== 'object') return null;
    const netUnits = Math.max(0, Math.round(Number(raw.netUnits) || 0));
    const buyerUnits = Math.max(0, Math.round(Number(raw.buyerUnits) || (netUnits > 0 ? buyerPaysForSellerReceives(netUnits) : 0)));
    if (netUnits <= 0 && buyerUnits <= 0) return null;

    const currencyId = CURRENCIES[Number(raw.currencyId)] ? Number(raw.currencyId) : Number(fallbackCurrency || 23);
    const gemCost = Math.max(0, Math.round(Number(raw.gemCost) || 0));
    const sackPrice = Math.max(0, Number(raw.sackPrice) || 0);
    const cfg = getCurrencyCfg(currencyId);
    const divisor = Math.pow(10, cfg.decimals);
    const rawCostUnits = raw.costUnits !== undefined && raw.costUnits !== null && raw.costUnits !== ''
      ? Math.max(0, Math.round(Number(raw.costUnits) || 0))
      : (gemCost > 0 && sackPrice > 0 ? Math.round(((gemCost / 1000) * sackPrice) * divisor) : 0);

    const recordedAt = Number(raw.recordedAt) > 0 ? Math.round(Number(raw.recordedAt)) : Date.now();
    const validModes = ['ask', 'bid', 'custom', 'manual'];
    const mode = validModes.includes(raw.mode) ? raw.mode : 'ask';
    const validStatuses = ['confirmed', 'void', 'listed', 'sold'];
    const status = validStatuses.includes(raw.status) ? raw.status : 'confirmed';

    const priceHistory = Array.isArray(raw.priceHistory) && raw.priceHistory.length
      ? raw.priceHistory
        .filter((h) => h && typeof h === 'object')
        .map((h) => ({
          buyerUnits: Math.max(0, Math.round(Number(h.buyerUnits) || 0)),
          netUnits: Math.max(0, Math.round(Number(h.netUnits) || 0)),
          at: Number(h.at) > 0 ? Math.round(Number(h.at)) : recordedAt,
          reason: String(h.reason || 'edit'),
        }))
      : [{ buyerUnits, netUnits, at: recordedAt, reason: 'initial' }];

    return {
      id: String(raw.id || createRecordId()),
      appid: String(raw.appid || ''),
      name: String(raw.name || raw.enName || (raw.appid ? `#${raw.appid}` : 'Unknown')),
      enName: String(raw.enName || raw.name || (raw.appid ? `#${raw.appid}` : 'Unknown')),
      marketHashName: String(raw.marketHashName || ''),
      assetid: String(raw.assetid || ''),
      listingId: raw.listingId ? String(raw.listingId) : null,
      currencyId,
      gemCost,
      sackPrice,
      costUnits: rawCostUnits,
      buyerUnits,
      netUnits,
      mode,
      status,
      recordedAt,
      note: String(raw.note || ''),
      priceHistory,
    };
  }

  function createLedgerStore(steamId, fallbackCurrency = 23) {
    const accountKey = String(steamId || 'default');
    const listeners = new Set();

    function readRoot() {
      try {
        const parsed = JSON.parse(localStorage.getItem(LEDGER_STORAGE_KEY) || '{}');
        if (parsed && typeof parsed === 'object' && parsed.accounts && typeof parsed.accounts === 'object') {
          return parsed;
        }
      } catch {
        // Fall through to clean root
      }
      return { schemaVersion: LEDGER_SCHEMA_VERSION, accounts: {} };
    }

    function writeRoot(rootObj) {
      try {
        localStorage.setItem(LEDGER_STORAGE_KEY, JSON.stringify(rootObj));
        return true;
      } catch (e) {
        alert(e.message || String(e));
        return false;
      }
    }

    function loadRecords() {
      const rootObj = readRoot();
      const rawList = rootObj.accounts?.[accountKey]?.records;
      if (!Array.isArray(rawList)) return [];
      const out = [];
      for (const item of rawList) {
        const norm = normalizeLedgerRecord(item, fallbackCurrency);
        if (norm) out.push(norm);
      }
      out.sort((a, b) => b.recordedAt - a.recordedAt);
      return out;
    }

    let records = loadRecords();

    function persist() {
      const rootObj = readRoot();
      rootObj.schemaVersion = LEDGER_SCHEMA_VERSION;
      if (!rootObj.accounts || typeof rootObj.accounts !== 'object') rootObj.accounts = {};
      rootObj.accounts[accountKey] = {
        updatedAt: Date.now(),
        records,
      };
      const ok = writeRoot(rootObj);
      if (ok) {
        listeners.forEach((fn) => {
          try { fn(records); } catch (err) { console.warn('[BoosterHelper] Ledger listener error:', err); }
        });
      }
      return ok;
    }

    function subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    }

    function getAll() {
      return records;
    }

    function getById(id) {
      return records.find((r) => r.id === String(id)) || null;
    }

    function addRecord(input, { dedupeByAssetId = true } = {}) {
      const norm = normalizeLedgerRecord(input, fallbackCurrency);
      if (!norm) return null;
      if (dedupeByAssetId && norm.assetid) {
        const existing = records.find((r) => r.assetid && r.assetid === norm.assetid && r.status !== 'void');
        if (existing) return existing;
      }
      records.unshift(norm);
      records.sort((a, b) => b.recordedAt - a.recordedAt);
      persist();
      return norm;
    }

    function updateRecord(id, patch, reason = 'edit') {
      const idx = records.findIndex((r) => r.id === String(id));
      if (idx === -1) return null;
      const prev = records[idx];
      const nextRaw = { ...prev, ...patch, id: prev.id };
      const next = normalizeLedgerRecord(nextRaw, prev.currencyId);
      if (!next) return null;
      next.priceHistory = Array.isArray(prev.priceHistory) ? [...prev.priceHistory] : [];
      if (next.buyerUnits !== prev.buyerUnits || next.netUnits !== prev.netUnits) {
        next.priceHistory.push({
          buyerUnits: next.buyerUnits,
          netUnits: next.netUnits,
          at: Date.now(),
          reason,
        });
      }
      records[idx] = next;
      records.sort((a, b) => b.recordedAt - a.recordedAt);
      persist();
      return next;
    }

    function deleteRecord(id) {
      const before = records.length;
      records = records.filter((r) => r.id !== String(id));
      if (records.length === before) return false;
      persist();
      return true;
    }

    function exportPayload() {
      return {
        app: 'steam-booster-pack-helper',
        schemaVersion: LEDGER_SCHEMA_VERSION,
        exportedAt: new Date().toISOString(),
        steamId: accountKey,
        recordCount: records.length,
        records,
      };
    }

    function importPayload(rawText) {
      const parsed = JSON.parse(rawText);
      const list = Array.isArray(parsed)
        ? parsed
        : (Array.isArray(parsed?.records)
          ? parsed.records
          : (parsed?.accounts && typeof parsed.accounts === 'object'
            ? Object.values(parsed.accounts).flatMap((acc) => (Array.isArray(acc?.records) ? acc.records : []))
            : null));
      if (!Array.isArray(list)) {
        return { ok: false, errKey: 'statsImportInvalid' };
      }

      const existingIds = new Set(records.map((r) => r.id));
      const existingAssets = new Set(records.filter((r) => r.assetid && r.status !== 'void').map((r) => r.assetid));
      let added = 0;
      let skipped = 0;

      for (const item of list) {
        const norm = normalizeLedgerRecord(item, fallbackCurrency);
        if (!norm) {
          skipped++;
          continue;
        }
        if (existingIds.has(norm.id) || (norm.assetid && norm.status !== 'void' && existingAssets.has(norm.assetid))) {
          skipped++;
          continue;
        }
        records.push(norm);
        existingIds.add(norm.id);
        if (norm.assetid && norm.status !== 'void') existingAssets.add(norm.assetid);
        added++;
      }

      if (added > 0) {
        records.sort((a, b) => b.recordedAt - a.recordedAt);
        persist();
      }
      return { ok: true, added, skipped };
    }

    function query({ period = '30d', customFrom = '', customTo = '', status = 'confirmed', currencyId = null, search = '' } = {}) {
      const { startMs, endMs } = resolvePeriodRange(period, customFrom, customTo);
      const q = String(search || '').trim().toLowerCase();
      return records.filter((r) => {
        if (status === 'confirmed' && r.status === 'void') return false;
        if (status === 'void' && r.status !== 'void') return false;
        if (currencyId !== null && currencyId !== undefined && Number(r.currencyId) !== Number(currencyId)) return false;
        if (startMs !== null && r.recordedAt < startMs) return false;
        if (endMs !== null && r.recordedAt > endMs) return false;
        if (q) {
          const hay = `${r.appid} ${r.name} ${r.enName} ${r.note} ${r.marketHashName}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
    }

    function computeKpis(list) {
      let count = 0;
      let totalBuyerUnits = 0;
      let totalNetUnits = 0;
      let totalCostUnits = 0;
      let totalGems = 0;
      let costedNetUnits = 0;
      let costedCostUnits = 0;
      const modeCounts = { ask: 0, bid: 0, custom: 0, manual: 0 };

      for (const r of list) {
        if (r.status === 'void') continue;
        count++;
        totalBuyerUnits += r.buyerUnits;
        totalNetUnits += r.netUnits;
        totalCostUnits += r.costUnits;
        totalGems += r.gemCost;
        if (r.costUnits > 0) {
          costedCostUnits += r.costUnits;
          costedNetUnits += r.netUnits;
        }
        modeCounts[r.mode] = (modeCounts[r.mode] || 0) + 1;
      }

      const totalFeeUnits = Math.max(0, totalBuyerUnits - totalNetUnits);
      const weightedRatio = costedNetUnits > 0 && costedCostUnits > 0 ? costedCostUnits / costedNetUnits : null;
      const profitUnits = costedCostUnits > 0 ? costedNetUnits - costedCostUnits : null;
      const profitPct = costedCostUnits > 0 ? ((costedNetUnits - costedCostUnits) / costedCostUnits) * 100 : null;
      const avgNetUnits = count > 0 ? Math.round(totalNetUnits / count) : null;

      return {
        count,
        totalBuyerUnits,
        totalNetUnits,
        totalFeeUnits,
        totalCostUnits,
        totalGems,
        costedCostUnits,
        costedNetUnits,
        weightedRatio,
        profitUnits,
        profitPct,
        avgNetUnits,
        modeCounts,
      };
    }

    function aggregateBuckets(list, period, customFrom, customTo) {
      const active = list.filter((r) => r.status !== 'void');
      if (!active.length) return [];

      const { startMs, endMs } = resolvePeriodRange(period, customFrom, customTo);
      const minTs = startMs ?? Math.min(...active.map((r) => r.recordedAt));
      const maxTs = endMs ?? Math.max(...active.map((r) => r.recordedAt));
      const spanDays = Math.max(1, Math.ceil((maxTs - minTs) / 86400000));

      let granularity = 'day';
      if (spanDays > 180) granularity = 'month';
      else if (spanDays > 45) granularity = 'week';

      const keyForTs = (ts) => {
        const d = new Date(ts);
        if (granularity === 'month') {
          return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
        }
        if (granularity === 'week') {
          const day = d.getDay() || 7;
          const mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() - day + 1);
          return `${mon.getFullYear()}-${pad2(mon.getMonth() + 1)}-${pad2(mon.getDate())}`;
        }
        return toLocalDateStr(ts);
      };

      const labelForKey = (key) => {
        if (granularity === 'month') return key;
        return key.slice(5); // MM-DD
      };

      const map = new Map();
      // Pre-fill contiguous days for short explicit windows (7d / 30d / month / today) so gaps are visually honest
      if (granularity === 'day' && spanDays <= 35 && startMs !== null && endMs !== null) {
        const cur = new Date(startMs);
        const endDate = new Date(endMs);
        let guard = 0;
        while (cur.getTime() <= endDate.getTime() && guard++ < 40) {
          const k = toLocalDateStr(cur.getTime());
          map.set(k, { key: k, label: labelForKey(k), count: 0, netUnits: 0, costUnits: 0, buyerUnits: 0 });
          cur.setDate(cur.getDate() + 1);
        }
      }

      for (const r of active) {
        const k = keyForTs(r.recordedAt);
        let b = map.get(k);
        if (!b) {
          b = { key: k, label: labelForKey(k), count: 0, netUnits: 0, costUnits: 0, buyerUnits: 0 };
          map.set(k, b);
        }
        b.count++;
        b.netUnits += r.netUnits;
        b.costUnits += r.costUnits;
        b.buyerUnits += r.buyerUnits;
      }

      return Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
    }

    function aggregateByGame(list) {
      const map = new Map();
      for (const r of list) {
        if (r.status === 'void') continue;
        const key = r.appid || r.name;
        let grp = map.get(key);
        if (!grp) {
          grp = {
            appid: r.appid,
            name: r.name,
            enName: r.enName,
            count: 0,
            totalGems: 0,
            totalCostUnits: 0,
            totalNetUnits: 0,
            totalBuyerUnits: 0,
            costedCostUnits: 0,
            costedNetUnits: 0,
            lastAt: r.recordedAt,
          };
          map.set(key, grp);
        }
        grp.count++;
        grp.totalGems += r.gemCost;
        grp.totalCostUnits += r.costUnits;
        grp.totalNetUnits += r.netUnits;
        grp.totalBuyerUnits += r.buyerUnits;
        if (r.costUnits > 0) {
          grp.costedCostUnits += r.costUnits;
          grp.costedNetUnits += r.netUnits;
        }
        if (r.recordedAt > grp.lastAt) grp.lastAt = r.recordedAt;
      }
      return Array.from(map.values()).map((grp) => ({
        ...grp,
        weightedRatio: grp.costedNetUnits > 0 && grp.costedCostUnits > 0 ? grp.costedCostUnits / grp.costedNetUnits : null,
        profitUnits: grp.costedCostUnits > 0 ? grp.costedNetUnits - grp.costedCostUnits : null,
      }));
    }

    return {
      subscribe,
      getAll,
      getById,
      addRecord,
      updateRecord,
      deleteRecord,
      exportPayload,
      importPayload,
      query,
      computeKpis,
      aggregateBuckets,
      aggregateByGame,
    };
  }

  // ---------- Listing Action Service (Extensible seam for future 1-click auto-reprice) ----------
  function createListingActionService({ getSessionId, getSteamId }) {
    return {
      async sellItem(assetid, sellerNetUnits) {
        return postSellMarketItem(assetid, sellerNetUnits, getSessionId(), getSteamId());
      },
      // Extension point for future versions:
      // async cancelListing(listingId) { ... }
      // async repriceListing(record, newBuyerUnits) { ... }
    };
  }

  function normalizeHashInput(raw) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) return '';
    const urlMatch = trimmed.match(/\/market\/listings\/753\/([^?#]+)/i);
    if (urlMatch && urlMatch[1]) {
      return safeDecode(urlMatch[1]).trim();
    }
    return trimmed.includes('%20') ? safeDecode(trimmed).trim() : trimmed;
  }

  function parseJsLiteral(rawText, openChar, closeChar, t) {
    const start = rawText.indexOf(openChar);
    const end = rawText.lastIndexOf(closeChar);
    if (start === -1 || end === -1 || end <= start) {
      throw new Error(t('impErrBlock', { open: openChar, close: closeChar }));
    }
    const slice = rawText.slice(start, end + 1);
    try {
      return JSON.parse(slice);
    } catch {
      const cleaned = slice.replace(/,\s*([}\]])\s*$/, '$1');
      return JSON.parse(cleaned);
    }
  }

  // ---------- Exact Steam Market Fee Math ----------
  function buyerPaysForSellerReceives(sellerUnits) {
    if (sellerUnits <= 0) return 0;
    const steamFee = Math.max(1, Math.floor(sellerUnits * 0.05));
    const pubFee = Math.max(1, Math.floor(sellerUnits * 0.10));
    return sellerUnits + steamFee + pubFee;
  }

  function sellerReceivesFromBuyerPays(buyerUnits) {
    if (!buyerUnits || buyerUnits < 3) return 0;
    let r = Math.max(1, Math.floor(buyerUnits / 1.15));
    while (buyerPaysForSellerReceives(r + 1) <= buyerUnits) r++;
    while (r > 0 && buyerPaysForSellerReceives(r) > buyerUnits) r--;
    return r;
  }

  function parsePriceToMinorUnits(priceStr, currencyId) {
    if (!priceStr) return null;
    const cfg = getCurrencyCfg(currencyId);
    let cleaned = String(priceStr)
      .replace(/\s+/g, '')
      .replace(/([.,])--$/, '$100')
      .replace(/[^\d.,]/g, '');
    if (!cleaned) return null;

    if (cfg.decimals === 0) {
      cleaned = cleaned.replace(/[.,]00$/, '');
      if (/[.,]\d{1,2}$/.test(cleaned)) {
        const decSep = cleaned.match(/[.,](?=\d{1,2}$)/)[0];
        const parts = cleaned.split(decSep);
        const norm = parts.slice(0, -1).join('').replace(/[.,]/g, '') + '.' + parts[parts.length - 1];
        const val = parseFloat(norm);
        return Number.isFinite(val) ? Math.round(val) : null;
      }
      const intVal = parseInt(cleaned.replace(/[.,]/g, ''), 10);
      return Number.isFinite(intVal) ? intVal : null;
    }

    let normalized = cleaned;
    const lastComma = cleaned.lastIndexOf(',');
    const lastDot = cleaned.lastIndexOf('.');
    if (lastComma !== -1 && lastDot !== -1) {
      if (lastComma > lastDot) {
        normalized = cleaned.replace(/\./g, '').replace(',', '.');
      } else {
        normalized = cleaned.replace(/,/g, '');
      }
    } else if (lastComma !== -1) {
      if (/,\d{1,2}$/.test(cleaned)) {
        normalized = cleaned.replace(',', '.');
      } else {
        normalized = cleaned.replace(/,/g, '');
      }
    }

    const num = parseFloat(normalized);
    return Number.isFinite(num) ? Math.round(num * Math.pow(10, cfg.decimals)) : null;
  }

  function formatUnits(units, currencyId) {
    const cfg = getCurrencyCfg(currencyId);
    if (units === null || units === undefined) return '—';
    const val = (units / Math.pow(10, cfg.decimals)).toFixed(cfg.decimals);
    return `${cfg.symbol}${val}`;
  }

  function formatSignedUnits(units, currencyId) {
    if (units === null || units === undefined) return '—';
    const sign = units < 0 ? '-' : '+';
    return `${sign}${formatUnits(Math.abs(units), currencyId)}`;
  }

  // ---------- Background Fetch of Steam Booster Data ----------
  function parseBoosterInit(html) {
    const initMatch = html.match(
      /CBoosterCreatorPage\.Init\(\s*(\[[\s\S]*?\])\s*,\s*parseFloat\(\s*["']?([^"')]+)["']?\s*\)\s*,\s*parseFloat\(\s*["']?([^"')]+)["']?\s*\)\s*,\s*parseFloat\(\s*["']?([^"')]+)["']?\s*\)/
    );
    if (!initMatch) return null;

    const map = {};
    const list = JSON.parse(initMatch[1]);
    list.forEach((item) => {
      map[String(item.appid)] = item;
    });

    return {
      map,
      gemInfo: {
        total: Math.floor(parseFloat(initMatch[2]) || 0),
        tradable: Math.floor(parseFloat(initMatch[3]) || 0),
        untradable: Math.floor(parseFloat(initMatch[4]) || 0),
      },
    };
  }

  async function fetchSteamBoosterData() {
    const [localRes, enRes] = await Promise.all([
      fetch('https://steamcommunity.com/tradingcards/boostercreator/', { credentials: 'include' }),
      fetch('https://steamcommunity.com/tradingcards/boostercreator/?l=english', { credentials: 'include' }).catch(() => null),
    ]);

    if (!localRes.ok) throw new Error(`HTTP ${localRes.status}`);
    const localHtml = await localRes.text();

    const steamIdMatch = localHtml.match(/g_steamID\s*=\s*"(\d+)"/);
    const sessionMatch = localHtml.match(/g_sessionID\s*=\s*"([^"]+)"/);
    const langMatch = localHtml.match(/g_strLanguage\s*=\s*"([^"]+)"/);
    const steamLang = langMatch ? langMatch[1] : '';

    if (!steamIdMatch || !sessionMatch || steamIdMatch[1] === '0') {
      return { loggedIn: false, steamLang };
    }

    let walletCurrency = 23;
    const walletMatch = localHtml.match(/"wallet_currency"\s*:\s*(\d+)/);
    if (walletMatch) walletCurrency = Number(walletMatch[1]);

    let countryCode = 'CN';
    const countryMatch = localHtml.match(/"country_code"\s*:\s*"([A-Z]{2})"/);
    if (countryMatch) countryCode = countryMatch[1];

    const localParsed = parseBoosterInit(localHtml);
    const eligibleMap = localParsed ? localParsed.map : {};
    const gemInfo = localParsed ? localParsed.gemInfo : { total: null, tradable: null, untradable: null };

    if (enRes && enRes.ok) {
      try {
        const enHtml = await enRes.text();
        const enParsed = parseBoosterInit(enHtml);
        if (enParsed) {
          Object.keys(eligibleMap).forEach((appid) => {
            if (enParsed.map[appid]?.name) {
              eligibleMap[appid].enName = enParsed.map[appid].name;
            }
            if (enParsed.map[appid]?.available_at_time) {
              eligibleMap[appid].enAvailableAtTime = enParsed.map[appid].available_at_time;
            }
          });
        }
      } catch (e) {
        console.warn('[BoosterHelper] English locale parse skipped:', e);
      }
    }

    return {
      loggedIn: true,
      steamLang,
      steamId: steamIdMatch[1],
      sessionId: sessionMatch[1],
      walletCurrency,
      countryCode,
      eligibleMap,
      gemInfo,
    };
  }

  // ---------- Stage 2: Inventory Lookup (753/6 Booster Packs) ----------
  async function fetchInventoryBoosterPacks(steamId) {
    const allPacks = [];
    const byAppId = {};
    const discoveredHashes = {};
    let lastAssetId = null;
    let countPerPage = 250;

    for (let page = 0; page < 12; page++) {
      const qs = new URLSearchParams({ l: 'english', count: String(countPerPage) });
      if (lastAssetId) qs.set('start_assetid', lastAssetId);

      let res;
      try {
        res = await fetch(
          `https://steamcommunity.com/inventory/${encodeURIComponent(steamId)}/753/6?${qs.toString()}`,
          { credentials: 'include', cache: 'no-store' }
        );
      } catch (err) {
        return { ok: false, errKey: 'errNet', errParams: { msg: err.message } };
      }

      if (res.status === 400 && page === 0 && countPerPage > 100) {
        countPerPage = 100;
        page--;
        continue;
      }
      if (res.status === 429) return { ok: false, rateLimited: true, errKey: 'err429' };
      if (res.status === 401 || res.status === 403) return { ok: false, loggedOut: true, errKey: 'errLoggedOut' };
      if (!res.ok) return { ok: false, errKey: 'errHttp', errParams: { code: res.status } };

      let data;
      try {
        data = await res.json();
      } catch {
        return { ok: false, errKey: 'errInvParse' };
      }
      if (!data || Number(data.success) !== 1) {
        return { ok: false, errKey: 'errInvParse', rawErr: data?.error || '' };
      }

      const descMap = {};
      for (const d of (data.descriptions || [])) {
        descMap[`${d.classid}_${d.instanceid}`] = d;
      }

      for (const asset of (data.assets || [])) {
        const desc = descMap[`${asset.classid}_${asset.instanceid}`];
        if (!desc) continue;
        const tags = Array.isArray(desc.tags) ? desc.tags : [];
        const isBooster =
          tags.some((tg) => tg.internal_name === 'item_class_5') ||
          /Booster Pack$/i.test(desc.market_hash_name || '');
        if (!isBooster) continue;

        let appid = null;
        for (const tg of tags) {
          const m = String(tg.internal_name || '').match(/^app_(\d+)$/);
          if (m) {
            appid = m[1];
            break;
          }
        }
        if (!appid && desc.market_hash_name) {
          const m = String(desc.market_hash_name).match(/^(\d+)-/);
          if (m) appid = m[1];
        }
        if (!appid) continue;

        const pack = {
          appid: String(appid),
          assetid: String(asset.assetid),
          classid: String(asset.classid),
          instanceid: String(asset.instanceid),
          amount: Number(asset.amount) || 1,
          marketHashName: desc.market_hash_name || '',
          name: desc.name || desc.market_hash_name || `#${appid}`,
          marketable: Number(desc.marketable) === 1,
          tradable: Number(desc.tradable) === 1,
        };
        allPacks.push(pack);
        if (!byAppId[pack.appid]) byAppId[pack.appid] = [];
        byAppId[pack.appid].push(pack);
        if (pack.marketHashName) discoveredHashes[pack.appid] = pack.marketHashName;
      }

      if (data.more_items && data.last_assetid) {
        lastAssetId = String(data.last_assetid);
        await sleep(600);
      } else {
        break;
      }
    }

    return { ok: true, allPacks, byAppId, discoveredHashes };
  }

  // ---------- Stage 2: Craft Booster Pack ----------
  async function postCreateBooster(appid, series, sessionId, tradabilityPref = 1) {
    const body = new URLSearchParams({
      sessionid: sessionId,
      appid: String(appid),
      series: String(series ?? 1),
      tradability_preference: String(tradabilityPref),
    });

    let res;
    try {
      res = await fetch('https://steamcommunity.com/tradingcards/ajaxcreatebooster/', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: body.toString(),
      });
    } catch (err) {
      return { ok: false, errKey: 'errNet', errParams: { msg: err.message } };
    }

    if (res.status === 429) return { ok: false, rateLimited: true, errKey: 'err429' };
    if (res.status === 401 || res.status === 403) return { ok: false, loggedOut: true, errKey: 'errLoggedOut' };
    if (!res.ok) return { ok: false, errKey: 'errHttp', errParams: { code: res.status } };

    let json;
    try {
      json = await res.json();
    } catch {
      return { ok: false, errKey: 'errUnknownResult', errParams: { code: `HTTP ${res.status}` } };
    }

    const prSuccess = json?.purchase_result?.success;
    const isOk =
      (prSuccess !== undefined && Number(prSuccess) === 1) ||
      (prSuccess === undefined && (json?.success === true || Number(json?.success) === 1));

    if (!isOk) {
      const msg = json?.message || json?.purchase_result?.message || '';
      if (msg) return { ok: false, rawErr: msg };
      return {
        ok: false,
        errKey: 'errUnknownResult',
        errParams: { code: prSuccess ?? json?.success ?? 'unknown' },
      };
    }

    return {
      ok: true,
      gooAmount: json.goo_amount !== undefined ? Math.floor(parseFloat(json.goo_amount)) : null,
      tradableGoo: json.tradable_goo_amount !== undefined ? Math.floor(parseFloat(json.tradable_goo_amount)) : null,
      untradableGoo: json.untradable_goo_amount !== undefined ? Math.floor(parseFloat(json.untradable_goo_amount)) : null,
    };
  }

  function getFreshSessionId(fallback) {
    const m = document.cookie.match(/(?:^|;\s*)sessionid=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : fallback;
  }

  // ---------- Stage 2: List Booster Pack on Steam Market ----------
  async function postSellMarketItem(assetid, sellerNetUnits, sessionId, steamId = '') {
    const activeSessionId = getFreshSessionId(sessionId);
    const invReferrer = steamId
      ? `https://steamcommunity.com/profiles/${encodeURIComponent(steamId)}/inventory/`
      : 'https://steamcommunity.com/my/inventory/';

    const body = new URLSearchParams({
      sessionid: activeSessionId,
      appid: '753',
      contextid: '6',
      assetid: String(assetid),
      amount: '1',
      price: String(sellerNetUnits),
    });

    let res;
    try {
      res = await fetch('https://steamcommunity.com/market/sellitem/', {
        method: 'POST',
        credentials: 'include',
        referrer: invReferrer,
        referrerPolicy: 'strict-origin-when-cross-origin',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: body.toString(),
      });
    } catch (err) {
      return { ok: false, errKey: 'errNet', errParams: { msg: err.message } };
    }

    if (res.status === 429) return { ok: false, rateLimited: true, errKey: 'err429' };
    if (res.status === 401 || res.status === 403) return { ok: false, loggedOut: true, errKey: 'errLoggedOut' };

    let json = null;
    try {
      json = await res.json();
    } catch {
      // Non-JSON response
    }

    if (!res.ok) {
      if (json?.message) return { ok: false, rawErr: `HTTP ${res.status}: ${json.message}` };
      return { ok: false, errKey: 'errHttp', errParams: { code: res.status } };
    }

    if (!json || !json.success) {
      if (json?.message) return { ok: false, rawErr: json.message };
      return { ok: false, errKey: 'errUnknownResult', errParams: { code: json?.success ?? 'false' } };
    }

    const needsEmailConfirm = Boolean(json.needs_email_confirmation);
    const needsMobileConfirm = Boolean(
      json.needs_mobile_confirmation ||
      ((Number(json.requires_confirmation) === 1 || json.requires_confirmation === true) && !needsEmailConfirm)
    );

    return {
      ok: true,
      requiresConfirmation: Boolean(needsMobileConfirm || needsEmailConfirm || Number(json.requires_confirmation) === 1),
      needsMobileConfirm,
      needsEmailConfirm,
      emailDomain: json.email_domain || '',
    };
  }

  function extractJsVarJson(html, varName) {
    const markerRe = new RegExp(`\\bvar\\s+${varName}\\s*=\\s*`);
    const m = markerRe.exec(html);
    if (!m) return null;
    let i = m.index + m[0].length;
    while (i < html.length && /\s/.test(html[i])) i++;
    const open = html[i];
    if (open !== '{' && open !== '[') return null;
    const close = open === '{' ? '}' : ']';
    let depth = 0;
    let inStr = false;
    let esc = false;
    for (let j = i; j < html.length; j++) {
      const ch = html[j];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === '"') inStr = false;
      } else if (ch === '"') {
        inStr = true;
      } else if (ch === open) {
        depth++;
      } else if (ch === close) {
        depth--;
        if (depth === 0) {
          try {
            return JSON.parse(html.slice(i, j + 1));
          } catch {
            return null;
          }
        }
      }
    }
    return null;
  }

  function parseValveSsrMarketHtml(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const scriptEl = doc.querySelector('script[id^="valve-ssr"]');
    if (!scriptEl || !scriptEl.textContent) return null;

    const rawText = scriptEl.textContent;
    let ssr;
    try {
      ssr = JSON.parse(rawText);
    } catch {
      return { ok: false, errKey: 'errUnknownResult', errParams: { code: 'ssr-json' } };
    }

    const tryParseJson = (val) => {
      if (typeof val !== 'string') return val;
      const trimmed = val.trim();
      if (!trimmed || (trimmed[0] !== '{' && trimmed[0] !== '[')) return val;
      try {
        return JSON.parse(trimmed);
      } catch {
        return val;
      }
    };

    const userCfg = tryParseJson(ssr.UserConfig);
    const hasNonZeroSteamId =
      (userCfg && userCfg.steamid && String(userCfg.steamid) !== '0' && userCfg.logged_in !== false) ||
      /\\?"steamid\\?"\s*:\s*\\?"[1-9]\d{4,}\\?"/.test(rawText);
    if (!hasNonZeroSteamId || userCfg?.logged_in === false) {
      return { ok: false, loggedOut: true, errKey: 'errLoggedOut' };
    }

    const pendingByAssetId = {};
    const possiblePendingByAssetId = {};
    const activeAssetIds = new Set();

    const SKIP_BRANCH_RE = /^(?:buy_?orders?|history|my_?history|recent|popular|search|game_?filters?|facets?|Config|UserConfig|WebConfig|clientAssets)$/i;
    const CONFIRM_KEY_RE = /confirm|pending|unconfirmed|await/i;
    const ACTIVE_KEY_RE = /^(?:listings|active_?listings|sell_?listings|my_?active_?listings)$/i;

    const recordListingPrice = (node) => {
      const netUnits = Number(node.converted_price ?? node.price ?? node.seller_price ?? node.original_price) || 0;
      const feeUnits = Number(node.converted_fee ?? node.fee ?? node.steam_fee) || 0;
      const buyerUnits = netUnits > 0
        ? (feeUnits > 0 ? netUnits + feeUnits : buyerPaysForSellerReceives(netUnits))
        : 0;
      return { listingid: String(node.listingid || node.listing_id || ''), netUnits, buyerUnits };
    };

    const visited = new Set();
    const walk = (rawNode, path, depth) => {
      if (depth > 28 || rawNode === null || rawNode === undefined) return;
      const node = typeof rawNode === 'string' ? tryParseJson(rawNode) : rawNode;
      if (!node || typeof node !== 'object') return;
      if (visited.has(node)) return;
      visited.add(node);

      if (Array.isArray(node)) {
        for (let i = 0; i < node.length; i++) {
          walk(node[i], path, depth + 1);
        }
        return;
      }

      // 1) Listing object with nested `asset`
      if (node.asset && typeof node.asset === 'object' && !Array.isArray(node.asset)) {
        const a = node.asset;
        if (String(a.appid) === '753' && String(a.contextid) === '6') {
          const aid = String(a.id || a.assetid || '');
          if (aid) {
            const pathHasConfirm = path.some((k) => CONFIRM_KEY_RE.test(k));
            const nodeHasConfirm = Boolean(
              node.needs_confirmation ||
              node.awaiting_confirmation ||
              node.requires_confirmation ||
              node.bNeedsConfirmation ||
              node.needs_mobile_confirmation ||
              node.needs_email_confirmation
            );
            const pathHasActive = path.some((k) => ACTIVE_KEY_RE.test(k)) && !pathHasConfirm;
            if (pathHasConfirm || nodeHasConfirm) {
              pendingByAssetId[aid] = recordListingPrice(node);
            } else if (pathHasActive || node.active === true || node.active === 1) {
              activeAssetIds.add(aid);
            } else {
              possiblePendingByAssetId[aid] = recordListingPrice(node);
            }
          }
        }
      }

      // 2) Direct 753/6 asset object
      if (String(node.appid) === '753' && String(node.contextid) === '6') {
        const aid = String(node.id || node.assetid || '');
        if (aid && !activeAssetIds.has(aid) && !pendingByAssetId[aid]) {
          const pathHasConfirm = path.some((k) => CONFIRM_KEY_RE.test(k));
          const pathHasActive = path.some((k) => ACTIVE_KEY_RE.test(k)) && !pathHasConfirm;
          if (pathHasConfirm) {
            pendingByAssetId[aid] = { listingid: '', netUnits: 0, buyerUnits: 0 };
          } else if (!pathHasActive && !possiblePendingByAssetId[aid]) {
            possiblePendingByAssetId[aid] = { listingid: '', netUnits: 0, buyerUnits: 0 };
          }
        }
      }

      for (const [k, v] of Object.entries(node)) {
        if (SKIP_BRANCH_RE.test(k)) continue;
        walk(v, [...path, k], depth + 1);
      }
    };

    if (ssr.loaderData) walk(ssr.loaderData, ['loaderData'], 0);
    if (ssr.renderContext) walk(ssr.renderContext, ['renderContext'], 0);

    for (const [aid, info] of Object.entries(possiblePendingByAssetId)) {
      if (!activeAssetIds.has(aid) && !pendingByAssetId[aid]) {
        pendingByAssetId[aid] = info;
      }
    }

    return { ok: true, pendingByAssetId, activeAssetIds, source: 'market-ssr' };
  }

  async function fetchPendingFromMarketPage() {
    let res;
    try {
      res = await fetch('https://steamcommunity.com/market/', {
        credentials: 'include',
        cache: 'no-store',
      });
    } catch (err) {
      return { ok: false, errKey: 'errNet', errParams: { msg: err.message } };
    }
    if (res.status === 429) return { ok: false, rateLimited: true, errKey: 'err429' };
    if ((res.redirected && res.url.includes('/login/')) || res.status === 401 || res.status === 403) {
      return { ok: false, loggedOut: true, errKey: 'errLoggedOut' };
    }
    if (!res.ok) return { ok: false, httpStatus: res.status, errKey: 'errHttp', errParams: { code: res.status } };

    let html;
    try {
      html = await res.text();
    } catch (err) {
      return { ok: false, errKey: 'errNet', errParams: { msg: err.message } };
    }

    // Modern Valve React SSR Steam Community Market page
    if (html.includes('valve-ssr')) {
      const ssrParsed = parseValveSsrMarketHtml(html);
      if (ssrParsed) return ssrParsed;
    }

    // Legacy PHP Steam Community Market page fallback
    if (/g_steamID\s*=\s*(?:false|"0"|'0')\b/.test(html)) {
      return { ok: false, loggedOut: true, errKey: 'errLoggedOut' };
    }
    if (!html.includes('g_steamID') && !html.includes('g_rgWalletInfo') && !html.includes('market_page')) {
      return { ok: false, errKey: 'errUnknownResult', errParams: { code: 'market-html' } };
    }

    const decoded = html.replace(/&quot;/g, '"').replace(/&#0?39;/g, "'");
    const pendingByAssetId = {};
    const activeAssetIds = new Set();

    const activeRe = /RemoveMarketListing\s*\(\s*['"][^'"]*['"]\s*,\s*['"]?\d+['"]?\s*,\s*['"]?(\d+)['"]?\s*,\s*['"]?(\d+)['"]?\s*,\s*['"]?(\d+)['"]?\s*\)/g;
    let am;
    while ((am = activeRe.exec(decoded)) !== null) {
      if (am[1] === '753' && am[2] === '6' && am[3]) activeAssetIds.add(am[3]);
    }

    if (!decoded.toLowerCase().includes('cancelmarketlistingconfirmation')) {
      return { ok: true, pendingByAssetId, activeAssetIds, source: 'market-html' };
    }

    const pendingRe = /CancelMarketListingConfirmation\s*\(\s*['"][^'"]*['"]\s*,\s*['"]?(\d+)['"]?\s*,\s*['"]?(\d+)['"]?\s*,\s*['"]?(\d+)['"]?\s*,\s*['"]?(\d+)['"]?\s*\)/g;
    let pm;
    while ((pm = pendingRe.exec(decoded)) !== null) {
      const [, listingid, appid, contextid, assetid] = pm;
      if (appid === '753' && contextid === '6' && assetid) {
        pendingByAssetId[assetid] = { listingid, netUnits: 0, buyerUnits: 0 };
      }
    }

    const rgAssets = extractJsVarJson(html, 'g_rgAssets');
    const ctx6 = rgAssets && typeof rgAssets === 'object' ? rgAssets['753']?.['6'] : null;
    if (ctx6 && typeof ctx6 === 'object') {
      for (const aid of Object.keys(ctx6)) {
        if (aid && !activeAssetIds.has(aid) && !pendingByAssetId[aid]) {
          pendingByAssetId[aid] = { listingid: '', netUnits: 0, buyerUnits: 0 };
        }
      }
    }

    return { ok: true, pendingByAssetId, activeAssetIds, source: 'market-html' };
  }

  async function fetchPendingMarketListings() {
    return fetchPendingFromMarketPage();
  }

  // ---------- Hash Resolution ----------
  function resolveHashInfo(appid, eligibleMap, state, discoveredHashes = {}) {
    const id = String(appid);
    const target = state.targets.find((x) => x.appid === id);
    if (target && target.customHashName && target.customHashName.trim()) {
      return { hashName: normalizeHashInput(target.customHashName), source: 'override' };
    }
    if (state.hashMap[id]) {
      return { hashName: state.hashMap[id], source: 'map' };
    }
    if (discoveredHashes[id]) {
      return { hashName: discoveredHashes[id], source: 'inventory' };
    }
    if (SEED_HASH_MAP[id]) {
      return { hashName: SEED_HASH_MAP[id], source: 'seed' };
    }
    const g = eligibleMap[id];
    const baseName = g ? (g.enName || g.name || '') : '';
    return { hashName: `${id}-${baseName} Booster Pack`, source: 'en-guess' };
  }

  // ---------- Batch /market/multibuy & /market/multisell Engine ----------
  function buildBatchUrl(hashes, isSell, extraQty = false) {
    const base = isSell
      ? 'https://steamcommunity.com/market/multisell?appid=753&contextid=6'
      : 'https://steamcommunity.com/market/multibuy?appid=753';
    const itemsQs = hashes.map((h) => `&items[]=${encodeURIComponent(h)}`).join('');
    const qtyQs = extraQty ? hashes.map(() => '&qty[]=1').join('') : '';
    return `${base}${itemsQs}${qtyQs}&l=en`;
  }

  function chunkBatchItems(items) {
    const batches = [];
    let current = [];
    let currentLen = 70;
    for (const item of items) {
      const addLen = `&items[]=${encodeURIComponent(item.hashName)}`.length;
      if (current.length > 0 && (current.length >= BATCH_MAX_ITEMS || currentLen + addLen > BATCH_MAX_URL_LEN)) {
        batches.push(current);
        current = [];
        currentLen = 70;
      }
      current.push(item);
      currentLen += addLen;
    }
    if (current.length) batches.push(current);
    return batches;
  }

  function parseMultiHtml(htmlText, fallbackCurrency) {
    const doc = new DOMParser().parseFromString(htmlText, 'text/html');

    let walletCurrency = fallbackCurrency;
    const walletMatch = htmlText.match(/g_rgWalletInfo\s*=\s*(\{[^;}]+\})/);
    if (walletMatch) {
      try {
        const parsed = JSON.parse(walletMatch[1]);
        if (parsed && parsed.wallet_currency) walletCurrency = Number(parsed.wallet_currency);
      } catch {
        // Keep fallback
      }
    }

    const msgH3 = doc.querySelector('#message h3')?.textContent?.trim() || '';
    const badItemMatch = msgH3.match(/The item "([^"]+)"/i);
    if (badItemMatch) {
      return { success: false, notExistHash: badItemMatch[1], walletCurrency };
    }

    const rows = doc.querySelectorAll('#BG_bottom table tbody tr');
    const items = {};
    for (const tr of rows) {
      const linkEl = tr.querySelector('a.market_listing_item_name_link');
      if (!linkEl) continue;
      const href = linkEl.getAttribute('href') || '';
      const pathMatch = href.match(/\/market\/listings\/\d+\/([^?#]+)/);
      if (!pathMatch) continue;
      const marketHashName = safeDecode(pathMatch[1]);
      const appMatch = marketHashName.match(/^(\d+)-/);
      if (!appMatch) continue;

      const appid = appMatch[1];
      const priceInput = tr.querySelector('input.market_multi_price:not([value=""])');
      const priceText = priceInput ? (priceInput.getAttribute('value') || priceInput.value || '').trim() : '';
      const priceUnits = priceText ? parsePriceToMinorUnits(priceText, walletCurrency) : null;
      const nameidEl = tr.querySelector('[data-nameid]');
      const nameid = nameidEl ? nameidEl.getAttribute('data-nameid') : null;

      items[appid] = { appid, marketHashName, priceText, priceUnits, nameid };
    }

    return { success: rows.length > 0, rowCount: rows.length, walletCurrency, items, msgH3 };
  }

  async function fetchBatchMulti(batchItems, isSell, fallbackCurrency, onLog, options = {}) {
    let remaining = [...batchItems];
    const badHashes = [];
    let evictions = 0;
    let transientRetries = 0;

    while (remaining.length > 0) {
      const url = buildBatchUrl(remaining.map((x) => x.hashName), isSell, Boolean(options.extraQty));
      let res;
      try {
        res = await fetch(url, { credentials: 'include' });
      } catch (err) {
        if (++transientRetries <= MAX_TRANSIENT_RETRIES) {
          onLog?.('statusNetRetry', { i: transientRetries, m: MAX_TRANSIENT_RETRIES });
          await sleep(3000);
          continue;
        }
        return { ok: false, errKey: 'errNet', errParams: { msg: err.message }, badHashes };
      }

      if (res.status === 429) return { ok: false, rateLimited: true, errKey: 'err429', badHashes };
      if (res.redirected && res.url.includes('/login/')) return { ok: false, loggedOut: true, errKey: 'errLoggedOut', badHashes };
      if (!res.ok) {
        if (++transientRetries <= MAX_TRANSIENT_RETRIES) {
          onLog?.('statusHttpRetry', { code: res.status, i: transientRetries, m: MAX_TRANSIENT_RETRIES });
          await sleep(3500);
          continue;
        }
        return { ok: false, errKey: 'errHttp', errParams: { code: res.status }, badHashes };
      }

      const htmlText = await res.text();
      if (/g_steamID\s*=\s*"0"/.test(htmlText) || /g_steamID\s*=\s*false/.test(htmlText)) {
        return { ok: false, loggedOut: true, errKey: 'errLoggedOut', badHashes };
      }

      const parsed = parseMultiHtml(htmlText, fallbackCurrency);
      if (parsed.success) {
        return { ok: true, walletCurrency: parsed.walletCurrency, items: parsed.items, badHashes };
      }

      if (parsed.notExistHash) {
        const badHash = parsed.notExistHash;
        badHashes.push(badHash);
        const beforeLen = remaining.length;
        remaining = remaining.filter((x) => x.hashName !== badHash);
        if (remaining.length === beforeLen) {
          const badAppId = badHash.match(/^(\d+)-/)?.[1];
          if (badAppId) {
            const removed = remaining.find((x) => x.appid === badAppId);
            if (removed && !badHashes.includes(removed.hashName)) badHashes.push(removed.hashName);
            remaining = remaining.filter((x) => x.appid !== badAppId);
          }
        }
        evictions++;
        if (remaining.length === beforeLen || evictions > MAX_EVICTIONS_PER_BATCH) {
          return { ok: false, errKey: 'errTooManyBad', errParams: { hash: badHash }, badHashes };
        }
        onLog?.('statusSkippedHash', { hash: badHash, n: remaining.length });
        await sleep(1200);
        continue;
      }

      if (++transientRetries <= MAX_TRANSIENT_RETRIES) {
        onLog?.('statusEmptyRetry', { i: transientRetries, m: MAX_TRANSIENT_RETRIES });
        await sleep(4000);
        continue;
      }
      return { ok: false, errKey: 'errEmptyParse', rawErr: parsed.msgH3, badHashes };
    }

    return { ok: true, walletCurrency: fallbackCurrency, items: {}, badHashes };
  }

  async function fetchPriceOverview(hashName, currencyId, countryCode) {
    const url =
      `https://steamcommunity.com/market/priceoverview/` +
      `?country=${encodeURIComponent(countryCode || 'CN')}` +
      `&currency=${encodeURIComponent(currencyId)}` +
      `&appid=753&market_hash_name=${encodeURIComponent(hashName)}`;
    const res = await fetch(url, { credentials: 'include' });
    if (res.status === 429) return { ok: false, errKey: 'err429' };
    if (!res.ok) return { ok: false, errKey: 'errHttp', errParams: { code: res.status } };
    const json = await res.json();
    if (!json || !json.success) return { ok: false, errKey: 'errNoOverview' };
    return {
      ok: true,
      lowestRaw: json.lowest_price || '—',
      medianRaw: json.median_price || '—',
      volume: json.volume || '0',
    };
  }

  function marketListingUrl(hashName) {
    return `https://steamcommunity.com/market/listings/753/${encodeURIComponent(hashName)}`;
  }

  // ---------- Ratio Evaluation ----------
  function evalPriceSide(gemCost, sackPrice, buyerUnits, currencyId) {
    const cfg = getCurrencyCfg(currencyId);
    const divisor = Math.pow(10, cfg.decimals);
    const packCost = (gemCost / 1000) * sackPrice;
    if (buyerUnits === null || buyerUnits === undefined || buyerUnits <= 0) {
      return { packCost, buyerUnits: null, netUnits: null, netVal: null, ratio: null };
    }
    const netUnits = sellerReceivesFromBuyerPays(buyerUnits);
    const netVal = netUnits > 0 ? netUnits / divisor : null;
    const ratio = netVal && netVal > 0 ? packCost / netVal : null;
    return { packCost, buyerUnits, netUnits, netVal, ratio };
  }

  // ---------- Steam Game Icon (460x215 header.jpg primary, uncropped) ----------
  function createGameIconEl(appid) {
    const wrap = document.createElement('div');
    wrap.className = 'sbh-tile-img-wrap';

    const sources = [
      `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${appid}/header.jpg`,
      `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/header.jpg`,
      `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${appid}/capsule_231x87.jpg`,
      `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/capsule_231x87.jpg`,
    ];

    const img = document.createElement('img');
    img.className = 'sbh-tile-img';
    img.loading = 'lazy';
    img.alt = `#${appid}`;
    img.dataset.stage = '0';
    img.src = sources[0];

    img.addEventListener('error', () => {
      const next = Number(img.dataset.stage || '0') + 1;
      if (next < sources.length) {
        img.dataset.stage = String(next);
        img.src = sources[next];
      } else {
        const placeholder = document.createElement('div');
        placeholder.className = 'sbh-tile-img-fallback';
        placeholder.textContent = `#${appid}`;
        img.replaceWith(placeholder);
      }
    });

    wrap.appendChild(img);
    return wrap;
  }

  // ---------- Clean Standalone Page Shell ----------
  function mountCleanPage() {
    if (!document.querySelector('meta[name="viewport"]')) {
      const meta = document.createElement('meta');
      meta.name = 'viewport';
      meta.content = 'width=device-width, initial-scale=1';
      document.head.appendChild(meta);
    }

    document.body.innerHTML = '<div id="sbh-root"></div>';
    document.body.style.cssText = 'margin:0;padding:0;background:#10161f;color:#e6edf5;';

    const style = document.createElement('style');
    style.textContent = `
      #sbh-root {
        min-height: 100vh; background: #10161f; color: #e6edf5;
        font: 14px/1.45 system-ui, -apple-system, sans-serif;
        padding: 16px; box-sizing: border-box;
      }
      .sbh-wrap { max-width: 980px; margin: 0 auto; padding-bottom: 56px; }
      .sbh-langbar {
        display: flex; justify-content: flex-end; align-items: center; gap: 6px;
        margin-bottom: 10px;
      }
      .sbh-lang-group {
        display: inline-flex; background: #16202f; border: 1px solid #2b3a50;
        border-radius: 999px; padding: 2px; gap: 2px;
      }
      .sbh-lang-btn {
        background: transparent; color: #9ab0c9; border: none; border-radius: 999px;
        padding: 4px 12px; font-size: 12px; font-weight: 600; cursor: pointer;
      }
      .sbh-lang-btn.active { background: #1a9fff; color: #fff; }
      .sbh-topbar {
        display: flex; justify-content: space-between; align-items: center; gap: 10px;
        flex-wrap: wrap; margin-bottom: 12px; padding-bottom: 10px;
        border-bottom: 1px solid #243347;
      }
      .sbh-nav-tabs {
        display: inline-flex; align-items: center; gap: 4px;
        background: #16202f; border: 1px solid #2b3a50; border-radius: 10px; padding: 3px;
      }
      .sbh-nav-tab {
        display: inline-flex; align-items: center; gap: 6px;
        background: transparent; color: #9ab0c9; border: none; border-radius: 8px;
        padding: 6px 14px; font-size: 13px; font-weight: 600; cursor: pointer;
        transition: background .15s ease, color .15s ease;
      }
      .sbh-nav-tab:hover { color: #e6edf5; background: rgba(255, 255, 255, 0.05); }
      .sbh-nav-tab.active { background: #1a9fff; color: #fff; }
      .sbh-nav-pill {
        background: rgba(15, 22, 33, 0.45); color: inherit; border-radius: 999px;
        padding: 1px 7px; font-size: 11px; font-weight: 700; font-variant-numeric: tabular-nums;
      }
      .sbh-kpi-grid {
        display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: 10px; margin-bottom: 12px;
      }
      .sbh-kpi-card {
        background: #192231; border: 1px solid #2b3a50; border-radius: 12px;
        padding: 13px 14px; display: flex; flex-direction: column; gap: 4px;
      }
      .sbh-kpi-val {
        font-size: 21px; font-weight: 700; font-variant-numeric: tabular-nums; line-height: 1.2;
      }
      .sbh-kpi-val.green { color: #4ade80; }
      .sbh-kpi-val.orange { color: #fb923c; }
      .sbh-kpi-val.red { color: #f87171; }
      .sbh-kpi-val.blue { color: #7cc4ff; }
      .sbh-chart-wrap {
        margin-top: 10px; background: #121a26; border: 1px solid #233247;
        border-radius: 10px; padding: 10px 12px;
      }
      .sbh-chart-svg { width: 100%; height: 190px; display: block; overflow: visible; }
      .sbh-chart-bar { cursor: pointer; transition: opacity .15s ease; }
      .sbh-chart-bar:hover { opacity: 0.82; }
      .sbh-chart-detail {
        margin-top: 8px; padding: 6px 10px; border-radius: 7px; font-size: 12px;
        background: #162233; border: 1px solid #263952; color: #c4d7eb; min-height: 18px;
      }
      .sbh-stats-date { width: auto; padding: 5px 8px; font-size: 12px; }
      .sbh-ledger-note {
        display: block; font-size: 11px; color: #8aa2bd; margin-top: 2px;
        max-width: 240px; white-space: normal; word-break: break-word;
      }
      .sbh-modal.wide { max-width: 520px; max-height: 90vh; overflow-y: auto; }
      .sbh-history-list {
        margin: 6px 0 0; padding: 0; list-style: none; font-size: 12px; color: #9ab0c9;
      }
      .sbh-history-list li {
        display: flex; justify-content: space-between; gap: 8px;
        padding: 3px 0; border-bottom: 1px solid #223045;
      }
      .sbh-history-list li:last-child { border-bottom: none; }
      .sbh-top { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 14px; flex-wrap: wrap; }
      .sbh-title { font-size: 18px; font-weight: 700; margin: 0; }
      .sbh-card {
        background: #192231; border: 1px solid #2b3a50; border-radius: 12px;
        padding: 14px; margin-bottom: 12px;
      }
      .sbh-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px; }
      .sbh-label { display: block; font-size: 12px; color: #9ab0c9; margin-bottom: 4px; }
      .sbh-input, .sbh-select, .sbh-textarea {
        width: 100%; box-sizing: border-box; background: #0f1621; color: #fff;
        border: 1px solid #324661; border-radius: 8px; padding: 8px 10px; font-size: 14px;
      }
      .sbh-textarea { min-height: 76px; font-family: ui-monospace, SFMono-Regular, monospace; font-size: 12px; resize: vertical; }
      .sbh-btn {
        background: #1a9fff; color: #fff; border: none; border-radius: 8px;
        padding: 8px 13px; font-weight: 600; cursor: pointer; font-size: 13px;
        text-decoration: none; display: inline-block;
      }
      .sbh-btn.small { padding: 5px 9px; font-size: 12px; }
      .sbh-btn.big { padding: 9px 18px; font-size: 14px; font-weight: 700; letter-spacing: .2px; }
      .sbh-btn.secondary { background: #2c3e55; }
      .sbh-btn.craft { background: #1e7f4e; }
      .sbh-btn.craft:hover:not(:disabled) { background: #23965c; }
      .sbh-btn.sell { background: #c06a1b; }
      .sbh-btn.sell:hover:not(:disabled) { background: #d67a24; }
      .sbh-btn.danger { background: #b83a3a; }
      .sbh-btn.active { background: #187a4a; }
      .sbh-btn:disabled { opacity: .45; cursor: not-allowed; }
      .sbh-view-toggle {
        background: #1e2f47; border: 1px solid #3e6796; color: #d8ecff;
        border-radius: 8px; padding: 5px 10px; font-size: 12px; font-weight: 600;
        cursor: pointer; white-space: nowrap;
      }
      .sbh-view-toggle:hover { background: #284163; }
      .sbh-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
      .sbh-summary-bar {
        display: inline-flex; justify-content: space-between; align-items: center;
        gap: 8px; width: calc(100% - 20px); vertical-align: middle; flex-wrap: wrap;
      }
      .sbh-badge {
        display: inline-block; padding: 2px 8px; border-radius: 999px;
        font-size: 12px; font-weight: 600;
      }
      .sbh-badge.ok { background: #144d2e; color: #6ef0a6; }
      .sbh-badge.warn { background: #5a2222; color: #ff8e8e; }
      .sbh-badge.amber { background: #573e12; color: #ffd27d; }
      .sbh-badge.info { background: #173a5e; color: #8ecbff; }
      .sbh-badge.muted { background: #2a374a; color: #b5c7dc; }
      .sbh-results {
        max-height: 220px; overflow-y: auto; margin-top: 8px;
        border-top: 1px solid #263549; padding-top: 6px;
      }
      .sbh-result-item {
        display: flex; justify-content: space-between; align-items: center;
        padding: 7px 4px; border-bottom: 1px solid #202d3f; gap: 8px;
      }
      .sbh-watch-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
      .sbh-chip {
        display: inline-flex; align-items: center; gap: 6px;
        background: #101824; border: 1px solid #2d3e56; border-radius: 999px;
        padding: 3px 6px 3px 10px; font-size: 12px;
      }
      .sbh-chip button {
        background: #5a2222; color: #ffb3b3; border: none; border-radius: 999px;
        padding: 1px 6px; font-size: 11px; cursor: pointer; font-weight: 700;
      }
      .sbh-item-card {
        background: #131c29; border: 1px solid #29384d; border-radius: 10px;
        padding: 12px; margin-top: 10px;
      }
      .sbh-item-card.compact { padding: 8px 11px; margin-top: 7px; }
      .sbh-item-card.compact .sbh-meta { margin-top: 0; }
      .sbh-watch-toggle {
        background: transparent; border: none; color: inherit; padding: 0;
        display: inline-flex; align-items: center; gap: 6px;
        font: inherit; cursor: pointer; user-select: none;
      }
      .sbh-watch-toggle:hover { color: #7cc4ff; }
      .sbh-caret { display: inline-block; width: 12px; color: #9ab0c9; font-size: 13px; text-align: center; }
      .sbh-watch-toolbar {
        display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center;
        gap: 8px; margin-top: 8px; padding-top: 8px; border-top: 1px solid #243347;
      }
      .sbh-watch-search { width: 185px; padding: 5px 9px; font-size: 12px; }
      .sbh-watch-sort { width: auto; padding: 5px 8px; font-size: 12px; cursor: pointer; }
      .sbh-targets-wrap {
        max-height: 580px; overflow-y: auto; margin-top: 6px; padding-right: 3px;
      }
      .sbh-compact-drawer {
        margin-top: 8px; padding-top: 8px; border-top: 1px solid #223045;
      }
      .sbh-action-msg {
        margin-top: 8px; padding: 6px 10px; border-radius: 7px; font-size: 12px;
        border: 1px solid transparent;
      }
      .sbh-action-msg.info { background: #14283f; border-color: #27507a; color: #a9d5ff; }
      .sbh-action-msg.ok { background: #103220; border-color: #1f6b41; color: #7cf0b0; }
      .sbh-action-msg.warn { background: #3b2a10; border-color: #7c5618; color: #ffd485; }
      .sbh-action-msg.err { background: #3a1919; border-color: #7e2d2d; color: #ff9c9c; }
      .sbh-meta { font-size: 12px; color: #9ab0c9; margin-top: 4px; }
      .sbh-progress { height: 6px; background: #0f1621; border-radius: 999px; overflow: hidden; margin-top: 8px; }
      .sbh-progress > div { height: 100%; background: #1a9fff; width: 0%; transition: width .25s ease; }

      .sbh-table-wrap { overflow-x: auto; margin-top: 10px; max-height: 460px; overflow-y: auto; }
      table.sbh-tbl { width: 100%; border-collapse: collapse; font-size: 13px; }
      table.sbh-tbl th, table.sbh-tbl td {
        padding: 7px 8px; border-bottom: 1px solid #233247; text-align: left; white-space: nowrap;
      }
      table.sbh-tbl th { position: sticky; top: 0; background: #16202f; color: #9ab0c9; font-size: 12px; z-index: 1; }
      table.sbh-tbl td.name { white-space: normal; min-width: 170px; }
      .sbh-ok-txt { color: #6ef0a6; font-weight: 600; }
      .sbh-bad-txt { color: #ff8e8e; }

      .sbh-scan-grid-wrap {
        margin-top: 10px; max-height: 580px; overflow-y: auto; padding-right: 2px;
      }
      .sbh-scan-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(156px, 1fr));
        gap: 10px;
      }
      .sbh-tile {
        background: #131c29; border: 1px solid #29384d; border-radius: 9px;
        overflow: hidden; cursor: pointer; transition: border-color .15s ease, transform .12s ease;
        display: flex; flex-direction: column;
      }
      .sbh-tile:hover { border-color: #4f79ab; transform: translateY(-1px); }
      .sbh-tile.watching { border-color: #1a9fff; }
      .sbh-tile-img-wrap {
        width: 100%; aspect-ratio: 460 / 215; background: #0d141e; overflow: hidden;
      }
      .sbh-tile-img { width: 100%; height: 100%; object-fit: contain; display: block; }
      .sbh-tile-img-fallback {
        width: 100%; height: 100%; display: flex; align-items: center; justify-content: center;
        color: #6b819b; font-size: 11px; font-weight: 600; background: #0f1722;
      }
      .sbh-tile-foot {
        display: flex; justify-content: space-between; align-items: center;
        gap: 6px; padding: 6px 8px;
      }
      .sbh-cd-pill {
        display: inline-flex; align-items: center; gap: 4px;
        padding: 2px 7px; border-radius: 999px; font-size: 10px; font-weight: 700;
        line-height: 1.25; white-space: nowrap;
      }
      .sbh-cd-pill .dot { width: 6px; height: 6px; border-radius: 50%; display: inline-block; }
      .sbh-cd-pill.free {
        background: rgba(203, 213, 225, 0.16); border: 1px solid #cbd5e1; color: #e2e8f0;
      }
      .sbh-cd-pill.free .dot { background: #cbd5e1; }
      .sbh-cd-pill.cd {
        background: rgba(249, 115, 22, 0.22); border: 1px solid #fb923c; color: #fdba74;
      }
      .sbh-cd-pill.cd .dot { background: #f97316; }

      .sbh-ratio-num {
        font-size: 13px; font-weight: 700; font-variant-numeric: tabular-nums;
      }
      .sbh-ratio-num.green { color: #4ade80; }
      .sbh-ratio-num.orange { color: #fb923c; }
      .sbh-ratio-num.red { color: #f87171; }
      .sbh-ratio-num.none { color: #64748b; }

      .sbh-modal-backdrop {
        position: fixed; inset: 0; background: rgba(6, 10, 16, 0.74); z-index: 100000;
        display: flex; align-items: center; justify-content: center; padding: 16px;
      }
      .sbh-modal {
        width: 100%; max-width: 460px; background: #192231; border: 1px solid #354a66;
        border-radius: 12px; padding: 16px; box-shadow: 0 18px 48px rgba(0, 0, 0, .55);
      }
      .sbh-warn-list {
        margin: 8px 0 0 18px; padding: 0; color: #ffd27d; font-size: 13px;
      }
      .sbh-warn-list li { margin-bottom: 4px; }

      code { background: #0f1621; padding: 1px 5px; border-radius: 4px; font-size: 12px; }
      details summary { cursor: pointer; font-weight: 600; user-select: none; }
      .sbh-legend-dot {
        display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 3px; vertical-align: middle;
      }
    `;
    document.head.appendChild(style);
    return document.getElementById('sbh-root');
  }

  function renderLangBarHtml(activeLang) {
    return `
      <div class="sbh-langbar">
        <div class="sbh-lang-group" role="group" aria-label="Language">
          <button class="sbh-lang-btn ${activeLang === 'zh' ? 'active' : ''}" data-lang="zh">中文</button>
          <button class="sbh-lang-btn ${activeLang === 'en' ? 'active' : ''}" data-lang="en">English</button>
        </div>
      </div>`;
  }

  function renderTopBarHtml(pages, activePageId, activeLang, t) {
    const tabsHtml = pages.map((p) => {
      const badge = p.getBadge ? p.getBadge() : '';
      const pillHtml = badge !== '' && badge !== null && badge !== undefined
        ? `<span class="sbh-nav-pill" data-nav-pill="${escapeHtml(p.id)}">${escapeHtml(badge)}</span>`
        : `<span class="sbh-nav-pill" data-nav-pill="${escapeHtml(p.id)}" style="display:none;"></span>`;
      return `<button type="button" class="sbh-nav-tab ${p.id === activePageId ? 'active' : ''}" data-page="${escapeHtml(p.id)}">${escapeHtml(t(p.labelKey))}${pillHtml}</button>`;
    }).join('');

    return `
      <div class="sbh-topbar">
        <nav class="sbh-nav-tabs" role="tablist" aria-label="Pages">
          ${tabsHtml}
        </nav>
        <div class="sbh-lang-group" role="group" aria-label="Language">
          <button class="sbh-lang-btn ${activeLang === 'zh' ? 'active' : ''}" data-lang="zh">中文</button>
          <button class="sbh-lang-btn ${activeLang === 'en' ? 'active' : ''}" data-lang="en">English</button>
        </div>
      </div>`;
  }

  // ---------- Main App ----------
  async function startApp() {
    window.__sbhCleanup?.();
    const root = mountCleanPage();
    let bootLang = detectInitialLang();
    let t = makeTranslator(bootLang);
    document.title = t('pageTitle');
    root.innerHTML = `<div class="sbh-wrap">${renderLangBarHtml(bootLang)}<div class="sbh-card">${escapeHtml(t('loading'))}</div></div>`;

    let steamData;
    try {
      steamData = await fetchSteamBoosterData();
    } catch (err) {
      const renderErr = () => {
        t = makeTranslator(bootLang);
        document.title = t('pageTitle');
        root.innerHTML = `
          <div class="sbh-wrap">
            ${renderLangBarHtml(bootLang)}
            <div class="sbh-card">
              <h2 style="margin-top:0;">${escapeHtml(t('loadFailTitle'))}</h2>
              <p class="sbh-meta">${escapeHtml(err.message || err)}</p>
              <button class="sbh-btn" id="sbh-retry">${escapeHtml(t('retry'))}</button>
            </div>
          </div>`;
        root.querySelectorAll('.sbh-lang-btn').forEach((b) => {
          b.addEventListener('click', () => {
            bootLang = b.dataset.lang;
            renderErr();
          });
        });
        root.querySelector('#sbh-retry').addEventListener('click', startApp);
      };
      renderErr();
      return;
    }

    const state = loadState(steamData.walletCurrency, steamData.steamLang);
    t = makeTranslator(state.lang);
    document.title = t('pageTitle');

    if (!steamData.loggedIn) {
      const loginUrl =
        'https://steamcommunity.com/login/home/?goto=' +
        encodeURIComponent('tradingcards/faq/#pack-helper');
      const renderLogin = () => {
        t = makeTranslator(state.lang);
        document.title = t('pageTitle');
        root.innerHTML = `
          <div class="sbh-wrap">
            ${renderLangBarHtml(state.lang)}
            <div class="sbh-top"><h1 class="sbh-title">${escapeHtml(t('pageTitle'))}</h1></div>
            <div class="sbh-card">
              <p style="margin-top:0;">${escapeHtml(t('notLoggedIn'))}</p>
              <a class="sbh-btn" href="${loginUrl}">${escapeHtml(t('signInBtn'))}</a>
            </div>
          </div>`;
        root.querySelectorAll('.sbh-lang-btn').forEach((b) => {
          b.addEventListener('click', () => {
            state.lang = b.dataset.lang === 'en' ? 'en' : 'zh';
            saveState(state);
            renderLogin();
          });
        });
      };
      renderLogin();
      return;
    }

    let activeCurrency = Number(steamData.walletCurrency || state.currency || 23);
    const eligibleMap = steamData.eligibleMap;
    const eligibleList = Object.values(eligibleMap);
    const gemInfo = steamData.gemInfo;

    // Extensible services: local JSON ledger store & listing action service
    const ledgerStore = createLedgerStore(steamData.steamId, activeCurrency);
    const listingService = createListingActionService({
      getSessionId: () => steamData.sessionId,
      getSteamId: () => steamData.steamId,
    });

    // Active top-level page state (supports #pack-helper and #pack-helper/stats)
    const parseHashPage = () => {
      const m = window.location.hash.match(/^#pack-helper\/([a-z0-9_-]+)/i);
      return m ? m[1].toLowerCase() : 'main';
    };
    let activePage = parseHashPage() === 'stats' ? 'stats' : 'main';

    // Statistics dashboard local UI filter state
    const statsState = {
      period: '30d', // 'today' | '7d' | '30d' | 'month' | 'all' | 'custom'
      customFrom: toLocalDateStr(Date.now() - 29 * 86400000),
      customTo: toLocalDateStr(Date.now()),
      statusFilter: 'confirmed', // 'confirmed' | 'all' | 'void'
      currencyFilter: null, // null = auto (activeCurrency if present)
      search: '',
      gameSort: 'profit', // 'profit' | 'net' | 'count' | 'ratio'
      gamesOpen: true,
      bannerMsg: null, // { cls, key, params }
      selectedBucketKey: null,
    };

    // Separated scan caches so "Scan All Eligible" never overwrites Watchlist data
    const watchPriceCache = {};
    const allScanCache = {};
    const actionMessages = {};
    const busyAppIds = new Set();
    const busyAssetIds = new Set();
    const pendingConfirmMeta = { ...(state.pendingConfirmDrafts || {}) }; // assetid -> draft snapshot (persisted across reloads)
    let pendingPollTimer = null;
    let pendingPollInFlight = false;
    let pendingPollAttempts = 0;
    const PENDING_POLL_MS = 6000;
    const PENDING_POLL_MAX = 60;

    let ownedPacksAll = [];
    let ownedPacksByAppId = {};
    let discoveredHashes = {};
    let invLoaded = false;
    let invStatusState = null;
    let liveSackUnits = null;
    let isScanning = false;
    let abortScan = false;
    let scanScope = 'watchlist'; // 'watchlist' | 'all'
    let scanFilter = 'all';
    let scanSort = 'ask_ratio';
    let watchFilter = 'all'; // 'all' | 'actionable' | 'ok' | 'owned' | 'craftable'
    let watchQuery = '';
    const expandedWatchIds = new Set();
    let searchQuery = '';
    let importDetailsOpen = false;
    let watchManageOpen = false;
    let ownedDetailsOpen = false; // Collapsible & hidden by default
    let showCardManage = false;
    let scannerForcedOpen = false;
    let progressDone = 0;
    let progressTotal = 0;
    let scanStatusState = { key: 'statusReady', params: null };
    let sackRefState = null;
    let importMsgState = null;

    let ui = {};

    const stopPendingPoll = () => {
      if (pendingPollTimer) {
        clearInterval(pendingPollTimer);
        pendingPollTimer = null;
      }
      pendingPollAttempts = 0;
    };

    const pollPendingOnce = async () => {
      if (!state.pendingConfirmAssetIds.length) {
        stopPendingPoll();
        return;
      }
      if (pendingPollInFlight || isScanning || busyAppIds.size > 0 || document.hidden) return;
      if (++pendingPollAttempts > PENDING_POLL_MAX) {
        stopPendingPoll();
        return;
      }
      pendingPollInFlight = true;
      try {
        await refreshInventory(true);
      } finally {
        pendingPollInFlight = false;
      }
    };

    const startPendingPoll = () => {
      if (!state.pendingConfirmAssetIds.length) return;
      pendingPollAttempts = 0;
      if (!pendingPollTimer) {
        pendingPollTimer = setInterval(pollPendingOnce, PENDING_POLL_MS);
      }
    };

    const onVisibilityChange = () => {
      if (!document.hidden && state.pendingConfirmAssetIds.length) {
        pendingPollAttempts = 0;
        startPendingPoll();
        pollPendingOnce();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.__sbhCleanup = () => {
      stopPendingPoll();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };

    const ensureCache = (cacheObj, appid) => {
      if (!cacheObj[appid]) cacheObj[appid] = {};
      return cacheObj[appid];
    };

    const getDisplayName = (g, fallbackName = '') => {
      if (!g) return fallbackName;
      return state.lang === 'en' ? (g.enName || g.name || fallbackName) : (g.name || g.enName || fallbackName);
    };

    const getCooldownStr = (g) => {
      if (!g) return '';
      return state.lang === 'en'
        ? (g.enAvailableAtTime || g.available_at_time || '')
        : (g.available_at_time || '');
    };

    const formatResError = (res) => {
      if (!res) return '';
      if (res.errKey) return t(res.errKey, res.errParams);
      return res.rawErr || '';
    };

    const setActionMsg = (keyId, cls, key, params, raw = '') => {
      actionMessages[keyId] = { cls, key, params: params || null, raw };
    };

    const isPendingConfirm = (assetid) => state.pendingConfirmAssetIds.includes(String(assetid));

    const buildListingDraft = ({ appid, g, pack, actualBuyerUnits, netUnits, mode, isInstantSell, ratio }) => {
      const id = String(appid);
      const cfg = getCurrencyCfg(activeCurrency);
      const divisor = Math.pow(10, cfg.decimals);
      const gemCost = g ? (Number(g.price) || 0) : 0;
      const sackPrice = Number(state.sackPrice) || 0;
      const costUnits = gemCost > 0 && sackPrice > 0 ? Math.round(((gemCost / 1000) * sackPrice) * divisor) : 0;
      const hashInfo = resolveHashInfo(id, eligibleMap, state, discoveredHashes);
      return {
        appid: id,
        name: g?.name || pack?.name || `#${id}`,
        enName: g?.enName || g?.name || pack?.name || `#${id}`,
        marketHashName: pack?.marketHashName || hashInfo.hashName || '',
        currencyId: activeCurrency,
        gemCost,
        sackPrice,
        costUnits,
        buyerUnits: actualBuyerUnits,
        netUnits,
        mode: mode || 'ask',
        isInstantSell: Boolean(isInstantSell),
        buyer: formatUnits(actualBuyerUnits, activeCurrency),
        net: formatUnits(netUnits, activeCurrency),
        ratio: ratio !== null && ratio !== undefined ? Number(ratio).toFixed(4) : '—',
      };
    };

    const recordConfirmedListing = (assetid, draft) => {
      if (!draft || !draft.netUnits || draft.netUnits <= 0) return null;
      return ledgerStore.addRecord({
        appid: draft.appid,
        name: draft.name,
        enName: draft.enName,
        marketHashName: draft.marketHashName,
        assetid: String(assetid || ''),
        currencyId: draft.currencyId || activeCurrency,
        gemCost: draft.gemCost || 0,
        sackPrice: draft.sackPrice || 0,
        costUnits: draft.costUnits || 0,
        buyerUnits: draft.buyerUnits || buyerPaysForSellerReceives(draft.netUnits),
        netUnits: draft.netUnits,
        mode: draft.mode || (draft.isInstantSell ? 'bid' : 'ask'),
        status: 'confirmed',
        recordedAt: Date.now(),
      });
    };

    const markPendingConfirm = (assetid, meta = null) => {
      const id = String(assetid);
      if (meta) pendingConfirmMeta[id] = { ...meta, createdAt: Date.now() };
      else if (!pendingConfirmMeta[id]) pendingConfirmMeta[id] = { createdAt: Date.now() };
      state.pendingConfirmDrafts = { ...(state.pendingConfirmDrafts || {}), [id]: pendingConfirmMeta[id] };
      if (!state.pendingConfirmAssetIds.includes(id)) {
        state.pendingConfirmAssetIds.push(id);
      }
      saveState(state);
      startPendingPoll();
    };

    const clearPendingForApp = (appid) => {
      const appAssets = new Set((ownedPacksByAppId[String(appid)] || []).map((p) => p.assetid));
      appAssets.forEach((aid) => {
        delete pendingConfirmMeta[aid];
        if (state.pendingConfirmDrafts) delete state.pendingConfirmDrafts[aid];
      });
      state.pendingConfirmAssetIds = state.pendingConfirmAssetIds.filter((aid) => !appAssets.has(aid));
      saveState(state);
      if (!state.pendingConfirmAssetIds.length) stopPendingPoll();
    };

    const getOwnedStats = (appid) => {
      const list = ownedPacksByAppId[String(appid)] || [];
      let total = 0;
      let marketable = 0;
      let locked = 0;
      let pending = 0;
      let firstSellable = null;
      for (const p of list) {
        total += p.amount;
        if (isPendingConfirm(p.assetid)) {
          pending += p.amount;
        } else if (p.marketable) {
          marketable += p.amount;
          if (!firstSellable) firstSellable = p;
        } else {
          locked += p.amount;
        }
      }
      return { total, marketable, locked, pending, firstSellable, list };
    };

    const addBadHashes = (hashes) => {
      let changed = false;
      const set = new Set(state.badHashes);
      hashes.forEach((h) => {
        if (h && !set.has(h)) {
          set.add(h);
          changed = true;
        }
      });
      if (changed) {
        state.badHashes = Array.from(set);
        saveState(state);
      }
    };

    const isUnmarketable = (appid) => state.unmarketables.includes(String(appid));

    function addToWatchlist(appid) {
      const id = String(appid);
      if (state.targets.some((x) => x.appid === id)) return;
      state.targets.push({ appid: id, customHashName: '' });
      if (allScanCache[id] && !watchPriceCache[id]) {
        watchPriceCache[id] = { ...allScanCache[id] };
      }
      saveState(state);
    }

    function setScanningUi(running) {
      isScanning = running;
      if (!ui.btnScanWatch) return;
      ui.btnScanWatch.disabled = running;
      ui.btnScanAll.disabled = running;
      if (ui.btnBatchCraft) ui.btnBatchCraft.disabled = running || !state.targets.length;
      if (ui.btnBatchSell) ui.btnBatchSell.disabled = running || !state.targets.length;
      ui.btnStopScan.style.display = running ? 'inline-block' : 'none';
    }

    function setProgress(done, total, statusKey, statusParams) {
      progressDone = done;
      progressTotal = total;
      if (statusKey !== undefined) {
        scanStatusState = { key: statusKey, params: statusParams || null };
      }
      if (!ui.progressBar) return;
      const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
      ui.progressBar.style.width = `${pct}%`;
      ui.scanStatusEl.textContent = t(scanStatusState.key, scanStatusState.params);
    }

    function updateGemDisplay() {
      if (!ui.gemTotalEl) return;
      ui.gemTotalEl.textContent = gemInfo.total !== null ? gemInfo.total.toLocaleString() : t('unavailable');
    }

    function updateMetaCounters() {
      if (!ui.summaryMeta) return;
      const unmarkCount = eligibleList.filter((g) => isUnmarketable(g.appid)).length;
      const ownedTotal = ownedPacksAll.reduce((acc, p) => acc + p.amount, 0);
      const ownedMkt = ownedPacksAll.reduce((acc, p) => acc + (p.marketable && !isPendingConfirm(p.assetid) ? p.amount : 0), 0);
      const tradablePart = gemInfo.tradable !== null
        ? t('tradablePart', { t: gemInfo.tradable.toLocaleString(), u: gemInfo.untradable.toLocaleString() })
        : '';
      ui.summaryMeta.innerHTML = t('summaryMeta', {
        eligible: eligibleList.length,
        unmark: unmarkCount,
        owned: invLoaded ? ownedTotal : '…',
        mkt: invLoaded ? ownedMkt : '…',
        tradable: tradablePart,
      });
      ui.mapStatsEl.innerHTML = t('mapStats', {
        maps: Object.keys(state.hashMap).length,
        unmark: state.unmarketables.length,
        bad: state.badHashes.length,
      });
      ui.currLabelEl.textContent = formatCurrencyLabel(activeCurrency, state.lang);
      updateGemDisplay();
    }

    function updateViewToggleUi() {
      if (!ui.viewToggleBtn) return;
      const isGrid = state.viewMode === 'grid';
      ui.viewToggleBtn.textContent = isGrid ? t('viewToTable') : t('viewToGrid');
      ui.tableContainer.style.display = isGrid ? 'none' : 'block';
      ui.gridContainer.style.display = isGrid ? 'block' : 'none';
      ui.gridControls.style.display = isGrid ? 'flex' : 'none';

      ui.gridControls.querySelectorAll('button').forEach((b) => {
        b.classList.toggle('active', b.dataset.metric === state.gridMetric);
      });

      const targetVal = state.targetRatio;
      const hiVal = targetVal + ORANGE_EXCEED_RANGE;
      ui.gridLegendEl.innerHTML = t('gridLegend', {
        t: targetVal.toFixed(2),
        hi: hiVal.toFixed(2),
        metric: state.gridMetric === 'bid' ? t('metricBid') : t('metricAsk'),
      });
    }

    function updateSackRefUi() {
      if (!ui.sackRefEl) return;
      ui.sackRefEl.textContent = sackRefState ? t(sackRefState.key, sackRefState.params) : '';
      ui.useSackBtn.style.display = liveSackUnits ? 'inline-block' : 'none';
    }

    // ---------- Reusable Warning/Confirm Modal ----------
    function openConfirmModal({ title, warnings, rows, confirmLabel, blockConfirm, confirmClass = 'danger' }) {
      return new Promise((resolve) => {
        document.querySelector('.sbh-modal-backdrop')?.remove();
        const backdrop = document.createElement('div');
        backdrop.className = 'sbh-modal-backdrop';

        const modal = document.createElement('div');
        modal.className = 'sbh-modal';
        const rowsHtml = (rows || [])
          .map(([label, val]) => `<div class="sbh-row" style="justify-content:space-between;margin-top:4px;align-items:flex-start;"><span class="sbh-meta" style="margin:0;">${escapeHtml(label)}</span><b style="font-size:13px;text-align:right;max-width:68%;word-break:break-word;">${escapeHtml(val)}</b></div>`)
          .join('');
        const warnHtml = (warnings || [])
          .map((w) => `<li>${escapeHtml(w)}</li>`)
          .join('');

        modal.innerHTML = `
          <div style="font-size:15px;font-weight:700;color:#ffd27d;">${escapeHtml(title)}</div>
          ${warnHtml ? `<ul class="sbh-warn-list">${warnHtml}</ul>` : ''}
          ${rowsHtml ? `<div class="sbh-item-card" style="margin-top:10px;">${rowsHtml}</div>` : ''}
          <div class="sbh-row" style="justify-content:flex-end;margin-top:14px;">
            <button class="sbh-btn small secondary" id="sbh-cm-cancel">${escapeHtml(t('confirmCancel'))}</button>
            ${blockConfirm ? '' : `<button class="sbh-btn small ${escapeHtml(confirmClass)}" id="sbh-cm-ok">${escapeHtml(confirmLabel)}</button>`}
          </div>`;

        const finish = (val) => {
          document.removeEventListener('keydown', onEsc);
          backdrop.remove();
          resolve(val);
        };
        const onEsc = (ev) => {
          if (ev.key === 'Escape') finish(false);
        };
        document.addEventListener('keydown', onEsc);

        backdrop.addEventListener('click', (ev) => {
          if (ev.target === backdrop) finish(false);
        });
        modal.querySelector('#sbh-cm-cancel').addEventListener('click', () => finish(false));
        modal.querySelector('#sbh-cm-ok')?.addEventListener('click', () => finish(true));

        backdrop.appendChild(modal);
        document.body.appendChild(backdrop);
      });
    }

    // ---------- Interactive Custom Sell Modal (Live Price <-> Ratio Sync) ----------
    function openCustomSellModal({ id, g, pack, cached, cfg }) {
      return new Promise((resolve) => {
        document.querySelector('.sbh-modal-backdrop')?.remove();
        const backdrop = document.createElement('div');
        backdrop.className = 'sbh-modal-backdrop';

        const divisor = Math.pow(10, cfg.decimals);
        const gemCost = g ? (Number(g.price) || 0) : 0;
        const packCost = gemCost ? (gemCost / 1000) * state.sackPrice : null;
        const hasCost = packCost !== null && packCost > 0;
        const displayName = getDisplayName(g, pack.name);

        const initialUnits = cached.askUnits && cached.askUnits >= 3
          ? cached.askUnits
          : (hasCost
            ? buyerPaysForSellerReceives(Math.max(1, Math.ceil((packCost / state.targetRatio) * divisor - 1e-9)))
            : 200);
        const initialPriceStr = (initialUnits / divisor).toFixed(cfg.decimals);

        const quickBtns = [];
        if (cached.askUnits && cached.askUnits >= 3) {
          quickBtns.push(`<button class="sbh-btn small secondary" type="button" data-q-units="${cached.askUnits}">${escapeHtml(t('customQuickAsk', { p: formatUnits(cached.askUnits, activeCurrency) }))}</button>`);
          if (cached.askUnits > 3) {
            const uc = Math.max(3, cached.askUnits - 1);
            quickBtns.push(`<button class="sbh-btn small secondary" type="button" data-q-units="${uc}">${escapeHtml(t('customQuickUndercut', { p: formatUnits(uc, activeCurrency) }))}</button>`);
          }
        }
        if (cached.bidUnits && cached.bidUnits >= 3) {
          quickBtns.push(`<button class="sbh-btn small secondary" type="button" data-q-units="${cached.bidUnits}">${escapeHtml(t('customQuickBid', { p: formatUnits(cached.bidUnits, activeCurrency) }))}</button>`);
        }
        if (hasCost) {
          quickBtns.push(`<button class="sbh-btn small secondary" type="button" data-q-ratio="${state.targetRatio}">${escapeHtml(t('customQuickTarget', { t: state.targetRatio.toFixed(2) }))}</button>`);
        }

        const modal = document.createElement('div');
        modal.className = 'sbh-modal';
        modal.innerHTML = `
          <div style="font-size:15px;font-weight:700;color:#e6edf5;">${escapeHtml(t('modalCustomSellTitle', { name: displayName }))}</div>
          <div class="sbh-meta" style="margin-top:4px;">
            ${hasCost ? escapeHtml(t('metaGemsCost', { id, gems: gemCost, cost: packCost.toFixed(2) })) : `#${escapeHtml(id)}`}
          </div>
          ${quickBtns.length ? `<div class="sbh-row" style="margin-top:10px;gap:6px;">${quickBtns.join('')}</div>` : ''}
          <div class="sbh-grid" style="margin-top:12px;">
            <div>
              <label class="sbh-label" for="sbh-cs-price">${escapeHtml(t('customPriceLabel', { symbol: cfg.symbol }))}</label>
              <input class="sbh-input" id="sbh-cs-price" type="number" step="0.01" min="0.03" value="${escapeHtml(initialPriceStr)}" />
            </div>
            <div>
              <label class="sbh-label" for="sbh-cs-ratio">${escapeHtml(t('customRatioLabel'))}</label>
              <input class="sbh-input" id="sbh-cs-ratio" type="number" step="0.005" min="0.01" ${hasCost ? '' : `disabled placeholder="${escapeHtml(t('customRatioNoCost'))}"`} />
            </div>
          </div>
          <div class="sbh-item-card" style="margin-top:12px;">
            <div class="sbh-row" style="justify-content:space-between;">
              <span class="sbh-meta" style="margin:0;">${escapeHtml(t('customPreviewNetRow'))}</span>
              <b id="sbh-cs-net" style="font-size:13px;">—</b>
            </div>
            <div class="sbh-row" style="justify-content:space-between;margin-top:6px;">
              <span class="sbh-meta" style="margin:0;">${escapeHtml(t('customPreviewRatioRow'))}</span>
              <b id="sbh-cs-actual-ratio" style="font-size:13px;">—</b>
            </div>
          </div>
          <ul class="sbh-warn-list" id="sbh-cs-warns" style="display:none;"></ul>
          <div class="sbh-row" style="justify-content:flex-end;margin-top:14px;">
            <button class="sbh-btn small secondary" type="button" id="sbh-cs-cancel">${escapeHtml(t('confirmCancel'))}</button>
            <button class="sbh-btn small sell" type="button" id="sbh-cs-ok">${escapeHtml(t('confirmCustomSell'))}</button>
          </div>`;

        const priceInput = modal.querySelector('#sbh-cs-price');
        const ratioInput = modal.querySelector('#sbh-cs-ratio');
        const netOutEl = modal.querySelector('#sbh-cs-net');
        const ratioOutEl = modal.querySelector('#sbh-cs-actual-ratio');
        const warnsEl = modal.querySelector('#sbh-cs-warns');
        const okBtn = modal.querySelector('#sbh-cs-ok');

        let selectedBuyerUnits = null;

        const renderPreview = (desiredBuyerUnits, netUnits) => {
          if (!desiredBuyerUnits || desiredBuyerUnits < 3 || !netUnits || netUnits <= 0) {
            selectedBuyerUnits = null;
            netOutEl.textContent = '—';
            ratioOutEl.textContent = '—';
            ratioOutEl.className = '';
            warnsEl.innerHTML = '';
            warnsEl.style.display = 'none';
            okBtn.disabled = true;
            return null;
          }

          const actualBuyerUnits = buyerPaysForSellerReceives(netUnits);
          selectedBuyerUnits = actualBuyerUnits;
          const netVal = netUnits / divisor;
          const actualRatio = hasCost && netVal > 0 ? packCost / netVal : null;

          netOutEl.textContent = `${formatUnits(actualBuyerUnits, activeCurrency)} → ${formatUnits(netUnits, activeCurrency)}`;
          if (actualRatio !== null) {
            ratioOutEl.textContent = `${actualRatio.toFixed(4)} / ${state.targetRatio.toFixed(2)}`;
            ratioOutEl.className = actualRatio <= state.targetRatio + 1e-9 ? 'sbh-ok-txt' : 'sbh-bad-txt';
          } else {
            ratioOutEl.textContent = `— / ${state.targetRatio.toFixed(2)}`;
            ratioOutEl.className = '';
          }

          const warns = [];
          if (actualRatio !== null && actualRatio > state.targetRatio + 1e-9) {
            warns.push(t('warnSellBad', { r: actualRatio.toFixed(4), t: state.targetRatio.toFixed(2) }));
          }
          if (actualBuyerUnits !== desiredBuyerUnits) {
            warns.push(t('warnRounding', {
              actual: formatUnits(actualBuyerUnits, activeCurrency),
              desired: formatUnits(desiredBuyerUnits, activeCurrency),
            }));
          }
          if (cached.bidUnits && actualBuyerUnits <= cached.bidUnits) {
            warns.push(t('customWarnInstantSell', { bid: formatUnits(cached.bidUnits, activeCurrency) }));
          }

          if (warns.length) {
            warnsEl.innerHTML = warns.map((w) => `<li>${escapeHtml(w)}</li>`).join('');
            warnsEl.style.display = 'block';
          } else {
            warnsEl.innerHTML = '';
            warnsEl.style.display = 'none';
          }
          okBtn.disabled = false;
          return { actualBuyerUnits, netUnits, actualRatio };
        };

        const syncFromPrice = () => {
          const desiredBuyerUnits = parsePriceToMinorUnits(priceInput.value, activeCurrency);
          if (!desiredBuyerUnits || desiredBuyerUnits < 3) {
            if (hasCost && document.activeElement !== ratioInput) ratioInput.value = '';
            renderPreview(null, null);
            return;
          }
          const netUnits = sellerReceivesFromBuyerPays(desiredBuyerUnits);
          const preview = renderPreview(desiredBuyerUnits, netUnits);
          if (hasCost && document.activeElement !== ratioInput) {
            ratioInput.value = preview && preview.actualRatio !== null ? preview.actualRatio.toFixed(4) : '';
          }
        };

        const syncFromRatio = () => {
          if (!hasCost) return;
          const r = parseFloat(ratioInput.value);
          if (!Number.isFinite(r) || r <= 0) {
            if (document.activeElement !== priceInput) priceInput.value = '';
            renderPreview(null, null);
            return;
          }
          const rawNetUnits = (packCost / r) * divisor;
          const netUnits = Math.max(1, Math.ceil(rawNetUnits - 1e-9));
          const actualBuyerUnits = buyerPaysForSellerReceives(netUnits);
          if (document.activeElement !== priceInput) {
            priceInput.value = (actualBuyerUnits / divisor).toFixed(cfg.decimals);
          }
          renderPreview(actualBuyerUnits, netUnits);
        };

        priceInput.addEventListener('input', syncFromPrice);
        ratioInput.addEventListener('input', syncFromRatio);

        modal.querySelectorAll('[data-q-units]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const units = Number(btn.dataset.qUnits);
            priceInput.value = (units / divisor).toFixed(cfg.decimals);
            syncFromPrice();
          });
        });
        modal.querySelectorAll('[data-q-ratio]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const r = Number(btn.dataset.qRatio);
            ratioInput.value = r.toFixed(2);
            syncFromRatio();
          });
        });

        const finish = (val) => {
          document.removeEventListener('keydown', onKey);
          backdrop.remove();
          resolve(val);
        };
        const onKey = (ev) => {
          if (ev.key === 'Escape') finish(null);
          else if (ev.key === 'Enter' && !okBtn.disabled && selectedBuyerUnits) {
            ev.preventDefault();
            finish(selectedBuyerUnits);
          }
        };
        document.addEventListener('keydown', onKey);

        backdrop.addEventListener('click', (ev) => {
          if (ev.target === backdrop) finish(null);
        });
        modal.querySelector('#sbh-cs-cancel').addEventListener('click', () => finish(null));
        okBtn.addEventListener('click', () => {
          if (!okBtn.disabled && selectedBuyerUnits) finish(selectedBuyerUnits);
        });

        backdrop.appendChild(modal);
        document.body.appendChild(backdrop);

        syncFromPrice();
        priceInput.focus();
        priceInput.select();
      });
    }

    // ---------- Inventory Refresh ----------
    async function refreshInventory(quiet = false) {
      if (!quiet) {
        invStatusState = { key: 'invLoading', params: null };
        renderOwnedInventory();
      }
      const res = await fetchInventoryBoosterPacks(steamData.steamId);
      if (!res.ok) {
        if (res.rateLimited || res.loggedOut) stopPendingPoll();
        invStatusState = { key: res.errKey || 'invErr', params: res.errParams || { err: formatResError(res) }, raw: res.rawErr };
        if (!quiet) setProgress(progressDone, progressTotal, 'invErr', { err: formatResError(res) });
        renderOwnedInventory();
        return false;
      }

      invLoaded = true;
      ownedPacksAll = res.allPacks;
      ownedPacksByAppId = res.byAppId;
      discoveredHashes = { ...discoveredHashes, ...res.discoveredHashes };

      // Detect assets that left inventory (= confirmed) OR disappeared from Steam's listings_to_confirm (= declined/canceled)
      const currentAssetIds = new Set(ownedPacksAll.map((p) => p.assetid));
      const packByAssetId = {};
      for (const p of ownedPacksAll) packByAssetId[p.assetid] = p;

      const confirmedIds = state.pendingConfirmAssetIds.filter((aid) => !currentAssetIds.has(aid));
      let remainingPending = state.pendingConfirmAssetIds.filter((aid) => currentAssetIds.has(aid));
      const canceledIds = [];
      let syncedAdded = false;
      let pendingRes = null;

      if (remainingPending.length > 0 || !quiet) {
        pendingRes = await fetchPendingMarketListings();
        if (pendingRes.ok) {
          const stillPending = [];
          const now = Date.now();
          for (const aid of remainingPending) {
            if (pendingRes.activeAssetIds?.has(aid)) {
              confirmedIds.push(aid);
            } else if (pendingRes.pendingByAssetId[aid]) {
              stillPending.push(aid);
            } else {
              const meta = pendingConfirmMeta[aid];
              if (quiet && meta?.createdAt && now - meta.createdAt < 4000) {
                stillPending.push(aid);
              } else {
                canceledIds.push(aid);
              }
            }
          }
          // Sync any 753/6 packs Steam reports as awaiting confirmation (e.g. from another tab or prior session)
          for (const aid of Object.keys(pendingRes.pendingByAssetId)) {
            if (currentAssetIds.has(aid) && !stillPending.includes(aid) && !confirmedIds.includes(aid)) {
              stillPending.push(aid);
              syncedAdded = true;
            }
          }
          remainingPending = stillPending;

          // Backfill price/net/ratio metadata from Steam Market response and surface clear message on manual refresh/load
          const cfg = getCurrencyCfg(activeCurrency);
          const divisor = Math.pow(10, cfg.decimals);
          for (const aid of remainingPending) {
            const pInfo = pendingRes.pendingByAssetId[aid];
            const pack = packByAssetId[aid];
            const appid = pendingConfirmMeta[aid]?.appid || pack?.appid;
            if (pInfo && pInfo.netUnits > 0 && (!pendingConfirmMeta[aid] || !pendingConfirmMeta[aid].buyer || !pendingConfirmMeta[aid].netUnits)) {
              const g = appid ? eligibleMap[appid] : null;
              const gemCost = g ? (Number(g.price) || 0) : 0;
              const packCost = gemCost ? (gemCost / 1000) * state.sackPrice : null;
              const netVal = pInfo.netUnits / divisor;
              const ratioNum = packCost !== null && netVal > 0 ? packCost / netVal : null;
              const backfilled = buildListingDraft({
                appid: appid || '',
                g,
                pack,
                actualBuyerUnits: pInfo.buyerUnits || buyerPaysForSellerReceives(pInfo.netUnits),
                netUnits: pInfo.netUnits,
                mode: pendingConfirmMeta[aid]?.mode || 'ask',
                isInstantSell: Boolean(pendingConfirmMeta[aid]?.isInstantSell),
                ratio: ratioNum,
              });
              pendingConfirmMeta[aid] = {
                ...(pendingConfirmMeta[aid] || {}),
                ...backfilled,
              };
              state.pendingConfirmDrafts = { ...(state.pendingConfirmDrafts || {}), [aid]: pendingConfirmMeta[aid] };
              syncedAdded = true;
            }
            if (!quiet && appid) {
              const meta = pendingConfirmMeta[aid];
              if (meta?.buyer) {
                setActionMsg(appid, 'warn', 'actSellStillPendingServer', {
                  buyer: meta.buyer,
                  net: meta.net,
                  ratio: meta.ratio || '—',
                });
              } else {
                setActionMsg(appid, 'warn', 'actSellStillPendingServerNoPrice');
              }
            }
          }
        } else if (!quiet && remainingPending.length > 0) {
          const errStr = formatResError(pendingRes);
          for (const aid of remainingPending) {
            const appid = pendingConfirmMeta[aid]?.appid || packByAssetId[aid]?.appid;
            if (appid) setActionMsg(appid, 'warn', 'actSellPendingCheckErr', { err: errStr });
          }
          setProgress(progressDone, progressTotal, 'actSellPendingCheckErr', { err: errStr });
        }
      }

      if (confirmedIds.length > 0 || canceledIds.length > 0 || syncedAdded) {
        state.pendingConfirmAssetIds = remainingPending;

        for (const aid of confirmedIds) {
          const meta = pendingConfirmMeta[aid] || state.pendingConfirmDrafts?.[aid];
          delete pendingConfirmMeta[aid];
          if (state.pendingConfirmDrafts) delete state.pendingConfirmDrafts[aid];
          if (meta && meta.netUnits > 0) {
            recordConfirmedListing(aid, meta);
          }
          if (meta && meta.buyer) {
            const appid = meta.appid || packByAssetId[aid]?.appid;
            const msgKey = meta.isInstantSell ? 'actSellConfirmedSold' : 'actSellConfirmedLive';
            const msgParams = { buyer: meta.buyer, net: meta.net, ratio: meta.ratio || '—' };
            if (appid) setActionMsg(appid, 'ok', msgKey, msgParams);
            setProgress(1, 1, msgKey, msgParams);
          } else {
            const appid = meta?.appid || packByAssetId[aid]?.appid;
            if (appid) setActionMsg(appid, 'ok', 'actSellConfirmedGeneric');
            setProgress(1, 1, 'actSellConfirmedGeneric');
          }
        }

        for (const aid of canceledIds) {
          const meta = pendingConfirmMeta[aid] || state.pendingConfirmDrafts?.[aid];
          delete pendingConfirmMeta[aid];
          if (state.pendingConfirmDrafts) delete state.pendingConfirmDrafts[aid];
          const appid = meta?.appid || packByAssetId[aid]?.appid;
          if (meta && meta.buyer) {
            const msgParams = { buyer: meta.buyer, net: meta.net, ratio: meta.ratio || '—' };
            if (appid) setActionMsg(appid, 'info', 'actSellCanceled', msgParams);
            setProgress(1, 1, 'actSellCanceled', msgParams);
          } else {
            if (appid) setActionMsg(appid, 'info', 'actSellCanceledGeneric');
            setProgress(1, 1, 'actSellCanceledGeneric');
          }
        }

        saveState(state);
      }

      if (state.pendingConfirmAssetIds.length > 0) startPendingPoll();
      else stopPendingPoll();

      const totalCount = ownedPacksAll.reduce((acc, p) => acc + p.amount, 0);
      const mktCount = ownedPacksAll.reduce((acc, p) => acc + (p.marketable && !isPendingConfirm(p.assetid) ? p.amount : 0), 0);
      invStatusState = { key: 'invOk', params: { total: totalCount, mkt: mktCount } };

      updateMetaCounters();
      renderTargets();
      renderOwnedInventory();
      renderScanner();
      return true;
    }

    // ---------- Quiet Single-Game Ask+Bid Lookup (Watchlist / Inventory actions) ----------
    async function fetchSinglePriceQuiet(appid) {
      const { hashName } = resolveHashInfo(appid, eligibleMap, state, discoveredHashes);
      const askRes = await fetchBatchMulti([{ appid: String(appid), hashName }], false, activeCurrency);
      applyBatchResult(askRes, false, watchPriceCache);
      if (askRes.rateLimited || askRes.loggedOut) {
        return { ok: false, res: askRes };
      }
      if (!state.badHashes.includes(hashName)) {
        await sleep(500);
        const bidRes = await fetchBatchMulti([{ appid: String(appid), hashName }], true, activeCurrency);
        applyBatchResult(bidRes, true, watchPriceCache);
        if (bidRes.rateLimited || bidRes.loggedOut) {
          return { ok: false, res: bidRes };
        }
      }
      return { ok: true };
    }

    // ---------- Stage 2 Action: Craft Single Booster Pack ----------
    async function handleCraftPack(appid) {
      const id = String(appid);
      if (busyAppIds.has(id) || isScanning) return;
      const g = eligibleMap[id];
      if (!g) return;

      busyAppIds.add(id);
      setActionMsg(id, 'info', 'actCraftChecking');
      renderTargets();

      try {
        const priceCheck = await fetchSinglePriceQuiet(id);
        if (!priceCheck.ok) {
          setActionMsg(id, 'err', 'actCraftErr', { err: formatResError(priceCheck.res) });
          return;
        }
        renderTargets();

        const entry = watchPriceCache[id] || {};
        const gemCost = Number(g.price) || 0;
        const askEv = evalPriceSide(gemCost, state.sackPrice, entry.askUnits, activeCurrency);
        const bidEv = evalPriceSide(gemCost, state.sackPrice, entry.bidUnits, activeCurrency);
        const warnings = [];
        let hardBlock = false;

        if (g.unavailable) {
          warnings.push(t('warnCd'));
          hardBlock = true;
        }
        if (gemInfo.total !== null && gemInfo.total < gemCost) {
          warnings.push(t('warnNoGems', { need: gemCost, have: gemInfo.total }));
          hardBlock = true;
        }
        if (gemInfo.untradable !== null && gemInfo.untradable > 0) {
          warnings.push(t('warnUntradableGems', { n: gemInfo.untradable.toLocaleString() }));
        }
        if (askEv.ratio === null) {
          warnings.push(t('warnNoAsk'));
        } else if (askEv.ratio > state.targetRatio + 1e-9) {
          warnings.push(t('warnAskBad', { r: askEv.ratio.toFixed(4), t: state.targetRatio.toFixed(2) }));
        }
        if (entry.overview?.ok) {
          const vol = parseInt(String(entry.overview.volume).replace(/,/g, ''), 10) || 0;
          if (vol < 5) warnings.push(t('warnLowVol', { vol }));
        }

        if (warnings.length > 0) {
          const rows = [
            [t('modalGemsLabel'), `${gemCost} (${formatUnits(Math.round(askEv.packCost * Math.pow(10, getCurrencyCfg(activeCurrency).decimals)), activeCurrency)})`],
            [t('modalAskRow'), askEv.ratio !== null ? `${formatUnits(askEv.buyerUnits, activeCurrency)} → ${formatUnits(askEv.netUnits, activeCurrency)} (${askEv.ratio.toFixed(4)})` : '—'],
            [t('modalBidRow'), bidEv.ratio !== null ? `${formatUnits(bidEv.buyerUnits, activeCurrency)} → ${formatUnits(bidEv.netUnits, activeCurrency)} (${bidEv.ratio.toFixed(4)})` : '—'],
            [t('modalRatioRow'), `${askEv.ratio !== null ? askEv.ratio.toFixed(4) : '—'} / ${state.targetRatio.toFixed(2)}`],
          ];
          const proceed = await openConfirmModal({
            title: t('modalCraftWarnTitle', { name: getDisplayName(g) }),
            warnings,
            rows,
            confirmLabel: t('confirmCraftAnyway'),
            blockConfirm: hardBlock,
          });
          if (!proceed) {
            delete actionMessages[id];
            return;
          }
        }

        const beforeOwned = getOwnedStats(id).total;
        setActionMsg(id, 'info', 'actCrafting');
        renderTargets();

        const craftRes = await postCreateBooster(id, g.series ?? 1, steamData.sessionId, 1);
        if (!craftRes.ok) {
          setActionMsg(id, 'err', 'actCraftErr', { err: formatResError(craftRes) });
          return;
        }

        if (craftRes.gooAmount !== null) gemInfo.total = craftRes.gooAmount;
        else if (gemInfo.total !== null) gemInfo.total = Math.max(0, gemInfo.total - gemCost);
        if (craftRes.tradableGoo !== null) gemInfo.tradable = craftRes.tradableGoo;
        if (craftRes.untradableGoo !== null) gemInfo.untradable = craftRes.untradableGoo;

        g.unavailable = true;
        updateMetaCounters();
        setActionMsg(id, 'info', 'actCraftOkSync');
        renderTargets();

        await sleep(1200);
        await refreshInventory(true);
        if (getOwnedStats(id).total <= beforeOwned) {
          await sleep(2200);
          await refreshInventory(true);
        }

        if (getOwnedStats(id).total > beforeOwned) {
          setActionMsg(id, 'ok', 'actCraftOkReady', { gems: (gemInfo.total ?? 0).toLocaleString() });
        } else {
          setActionMsg(id, 'warn', 'actCraftOkWaitInv', { gems: (gemInfo.total ?? 0).toLocaleString() });
        }
      } finally {
        busyAppIds.delete(id);
        renderTargets();
        renderOwnedInventory();
        renderScanner();
      }
    }

    // ---------- Feature 1: One-Click Batch Craft Watchlist ----------
    async function handleBatchCraftWatchlist() {
      if (isScanning || !state.targets.length) return;
      const candidates = state.targets
        .map((x) => String(x.appid))
        .filter((id) => eligibleMap[id] && !eligibleMap[id].unavailable && !isUnmarketable(id));

      if (!candidates.length) {
        await openConfirmModal({
          title: t('batchCraftTitle'),
          warnings: [t('batchCraftNoneCd')],
          blockConfirm: true,
        });
        return;
      }

      abortScan = false;
      setScanningUi(true);
      setProgress(0, candidates.length + 1, 'batchCraftChecking', { n: candidates.length });

      try {
        const batchItems = candidates.map((id) => ({
          appid: id,
          hashName: resolveHashInfo(id, eligibleMap, state, discoveredHashes).hashName,
        }));
        const askBatches = chunkBatchItems(batchItems);
        for (let i = 0; i < askBatches.length; i++) {
          if (abortScan) {
            setProgress(0, 1, 'statusStopped');
            return;
          }
          const res = await fetchBatchMulti(askBatches[i], false, activeCurrency, (k, p) => setProgress(0, 1, k, p));
          applyBatchResult(res, false, watchPriceCache);
          if (res.rateLimited || res.loggedOut) {
            setProgress(0, 1, 'statusStoppedErr', { err: formatResError(res) });
            return;
          }
          if (i < askBatches.length - 1) await sleep(BATCH_DELAY_MS);
        }
        renderTargets();
        renderScanner();

        const qualifying = [];
        for (const id of candidates) {
          const g = eligibleMap[id];
          const gemCost = Number(g.price) || 0;
          const { hashName } = resolveHashInfo(id, eligibleMap, state, discoveredHashes);
          if (state.badHashes.includes(hashName)) continue;
          const entry = watchPriceCache[id] || {};
          const askEv = evalPriceSide(gemCost, state.sackPrice, entry.askUnits, activeCurrency);
          if (askEv.ratio !== null && askEv.ratio <= state.targetRatio + 1e-9) {
            qualifying.push({ id, g, gemCost, ratio: askEv.ratio });
          }
        }
        qualifying.sort((a, b) => a.ratio - b.ratio);

        let budget = gemInfo.total !== null ? gemInfo.total : Infinity;
        const toCraft = [];
        let totalGems = 0;
        for (const item of qualifying) {
          if (item.gemCost <= budget) {
            toCraft.push(item);
            budget -= item.gemCost;
            totalGems += item.gemCost;
          }
        }

        if (!toCraft.length) {
          setProgress(1, 1, 'batchCraftNoneProfit');
          await openConfirmModal({
            title: t('batchCraftTitle'),
            warnings: [t('batchCraftNoneProfit')],
            blockConfirm: true,
          });
          return;
        }

        const skipCount = state.targets.length - toCraft.length;
        const warnings = [t('batchCraftWarnSummary', { n: toCraft.length, gems: totalGems.toLocaleString() })];
        if (skipCount > 0) warnings.push(t('batchCraftSkipInfo', { skip: skipCount }));
        if (gemInfo.untradable !== null && gemInfo.untradable > 0) {
          warnings.push(t('warnUntradableGems', { n: gemInfo.untradable.toLocaleString() }));
        }

        const previewNames = toCraft
          .slice(0, 8)
          .map((x) => `${getDisplayName(x.g)} (${x.ratio.toFixed(3)})`)
          .join('、') + (toCraft.length > 8 ? ` …(+${toCraft.length - 8})` : '');

        const proceed = await openConfirmModal({
          title: t('batchCraftTitle'),
          warnings,
          rows: [
            [t('batchRowTotalGems'), `${totalGems.toLocaleString()} / ${gemInfo.total !== null ? Math.max(0, gemInfo.total - totalGems).toLocaleString() : '—'}`],
            [t('batchRowItems'), previewNames],
          ],
          confirmLabel: t('batchCraftConfirmBtn', { n: toCraft.length }),
          confirmClass: 'craft',
        });
        if (!proceed) {
          setProgress(0, 1, 'statusReady');
          return;
        }

        let okCount = 0;
        let failCount = 0;
        for (let i = 0; i < toCraft.length; i++) {
          if (abortScan) {
            setProgress(i, toCraft.length, 'statusStopped');
            break;
          }
          const { id, g, gemCost } = toCraft[i];
          setProgress(i, toCraft.length, 'batchCraftProgress', { i: i + 1, n: toCraft.length, name: getDisplayName(g) });
          const craftRes = await postCreateBooster(id, g.series ?? 1, steamData.sessionId, 1);
          if (!craftRes.ok) {
            failCount++;
            setActionMsg(id, 'err', 'actCraftErr', { err: formatResError(craftRes) });
            if (craftRes.rateLimited || craftRes.loggedOut) {
              setProgress(i + 1, toCraft.length, 'statusStoppedErr', { err: formatResError(craftRes) });
              break;
            }
          } else {
            okCount++;
            if (craftRes.gooAmount !== null) gemInfo.total = craftRes.gooAmount;
            else if (gemInfo.total !== null) gemInfo.total = Math.max(0, gemInfo.total - gemCost);
            if (craftRes.tradableGoo !== null) gemInfo.tradable = craftRes.tradableGoo;
            if (craftRes.untradableGoo !== null) gemInfo.untradable = craftRes.untradableGoo;
            g.unavailable = true;
            setActionMsg(id, 'ok', 'actCraftOkReady', { gems: (gemInfo.total ?? 0).toLocaleString() });
          }
          updateMetaCounters();
          renderTargets();
          if (i < toCraft.length - 1 && !abortScan) await sleep(900);
        }

        if (okCount > 0) {
          await sleep(1200);
          await refreshInventory(true);
        }
        if (!abortScan) {
          setProgress(toCraft.length, toCraft.length, 'batchCraftDone', { ok: okCount, fail: failCount });
        }
      } finally {
        setScanningUi(false);
        renderTargets();
        renderOwnedInventory();
        renderScanner();
      }
    }

    // ---------- Stage 2 Action: Sell Single Booster Pack ----------
    async function handleSellPack(appid, mode, explicitAssetId = null) {
      const id = String(appid);
      if (busyAppIds.has(id) || isScanning) return;

      const cfg = getCurrencyCfg(activeCurrency);
      if (cfg.decimals !== 2) {
        await openConfirmModal({
          title: t('modalSellWarnTitle', { name: getDisplayName(eligibleMap[id], `#${id}`) }),
          warnings: [t('unsupportedCurrencySell')],
          rows: [],
          confirmLabel: t('confirmSellAnyway'),
          blockConfirm: true,
        });
        return;
      }

      const stats = getOwnedStats(id);
      const pack = explicitAssetId
        ? stats.list.find((p) => p.assetid === String(explicitAssetId) && p.marketable && !isPendingConfirm(p.assetid))
        : stats.firstSellable;

      if (!pack) {
        setActionMsg(id, 'warn', 'actNoSellablePack');
        renderTargets();
        renderOwnedInventory();
        return;
      }

      let customBuyerUnits = null;
      if (mode === 'custom') {
        const cached = watchPriceCache[id] || {};
        customBuyerUnits = await openCustomSellModal({
          id,
          g: eligibleMap[id],
          pack,
          cached,
          cfg,
        });
        if (!customBuyerUnits || customBuyerUnits < 3) return;
      }

      busyAppIds.add(id);
      busyAssetIds.add(pack.assetid);
      setActionMsg(id, 'info', 'actSellChecking');
      renderTargets();
      renderOwnedInventory();

      try {
        const priceCheck = await fetchSinglePriceQuiet(id);
        if (!priceCheck.ok && mode !== 'custom') {
          setActionMsg(id, 'err', 'actSellErr', { err: formatResError(priceCheck.res) });
          return;
        }

        const g = eligibleMap[id];
        const gemCost = g ? (Number(g.price) || 0) : 0;
        const entry = watchPriceCache[id] || {};
        const divisor = Math.pow(10, cfg.decimals);
        const packCost = gemCost ? (gemCost / 1000) * state.sackPrice : null;

        let desiredBuyerUnits = null;
        if (mode === 'custom') {
          desiredBuyerUnits = customBuyerUnits;
        } else if (mode === 'bid') {
          desiredBuyerUnits = entry.bidUnits || null;
        } else {
          desiredBuyerUnits = entry.askUnits ? Math.max(3, entry.askUnits - (state.askUndercutUnits || 0)) : null;
        }

        if (!desiredBuyerUnits || desiredBuyerUnits < 3) {
          setActionMsg(id, 'warn', mode === 'bid' ? 'warnNoBid' : 'warnPriceMissing');
          return;
        }

        const netUnits = sellerReceivesFromBuyerPays(desiredBuyerUnits);
        if (!netUnits || netUnits <= 0) {
          setActionMsg(id, 'warn', 'actInvalidPackPrice');
          return;
        }
        const actualBuyerUnits = buyerPaysForSellerReceives(netUnits);
        const netVal = netUnits / divisor;
        const ratio = packCost !== null && netVal > 0 ? packCost / netVal : null;

        const warnings = [];
        if (ratio !== null && ratio > state.targetRatio + 1e-9) {
          warnings.push(t('warnSellBad', { r: ratio.toFixed(4), t: state.targetRatio.toFixed(2) }));
        }
        if (actualBuyerUnits !== desiredBuyerUnits) {
          warnings.push(t('warnRounding', {
            actual: formatUnits(actualBuyerUnits, activeCurrency),
            desired: formatUnits(desiredBuyerUnits, activeCurrency),
          }));
        }

        if (warnings.length > 0 && mode !== 'custom') {
          const rows = [
            [t('modalListPriceRow'), `${formatUnits(actualBuyerUnits, activeCurrency)} → ${formatUnits(netUnits, activeCurrency)}`],
            ...(packCost !== null ? [[t('modalCostLabel'), `${gemCost} (${packCost.toFixed(2)})`]] : []),
            [t('modalRatioRow'), `${ratio !== null ? ratio.toFixed(4) : '—'} / ${state.targetRatio.toFixed(2)}`],
          ];
          const proceed = await openConfirmModal({
            title: t('modalSellWarnTitle', { name: getDisplayName(g, pack.name) }),
            warnings,
            rows,
            confirmLabel: t('confirmSellAnyway'),
            blockConfirm: false,
          });
          if (!proceed) {
            delete actionMessages[id];
            return;
          }
        }

        setActionMsg(id, 'info', 'actSelling');
        renderTargets();
        renderOwnedInventory();

        const sellRes = await listingService.sellItem(pack.assetid, netUnits);
        if (!sellRes.ok) {
          setActionMsg(id, 'err', 'actSellErr', { err: formatResError(sellRes) });
          return;
        }

        const isInstantSell = mode === 'bid' || (Boolean(entry.bidUnits) && actualBuyerUnits <= entry.bidUnits);
        const draft = buildListingDraft({
          appid: id,
          g,
          pack,
          actualBuyerUnits,
          netUnits,
          mode,
          isInstantSell,
          ratio,
        });

        if (sellRes.requiresConfirmation) {
          markPendingConfirm(pack.assetid, draft);
          const msgKey = sellRes.needsEmailConfirm
            ? 'actSellWaitEmailConfirm'
            : (isInstantSell ? 'actSellWaitConfirmBid' : 'actSellWaitConfirm');
          const msgParams = {
            buyer: draft.buyer,
            net: draft.net,
            ratio: draft.ratio,
            domain: sellRes.emailDomain || 'email',
          };
          setActionMsg(id, 'warn', msgKey, msgParams);
          setProgress(1, 1, msgKey, msgParams);
        } else {
          ownedPacksAll = ownedPacksAll.filter((p) => p.assetid !== pack.assetid);
          if (ownedPacksByAppId[id]) {
            ownedPacksByAppId[id] = ownedPacksByAppId[id].filter((p) => p.assetid !== pack.assetid);
          }
          recordConfirmedListing(pack.assetid, draft);
          const okKey = isInstantSell ? 'actSellSoldDirect' : 'actSellLive';
          setActionMsg(id, 'ok', okKey, {
            buyer: draft.buyer,
            net: draft.net,
            ratio: draft.ratio,
          });
        }
        updateMetaCounters();
      } finally {
        busyAppIds.delete(id);
        busyAssetIds.delete(pack.assetid);
        renderTargets();
        renderOwnedInventory();
        renderScanner();
      }
    }

    // ---------- Feature 3: One-Click Batch List (Watchlist Only + Scan-All Mode Alert) ----------
    async function handleBatchSellWatchlist() {
      if (isScanning) return;

      const cfg = getCurrencyCfg(activeCurrency);
      if (cfg.decimals !== 2) {
        await openConfirmModal({
          title: t('batchSellTitle'),
          warnings: [t('unsupportedCurrencySell')],
          blockConfirm: true,
        });
        return;
      }

      const watchIdSet = new Set(state.targets.map((x) => String(x.appid)));

      // Alert if user is currently on Scan All Eligible mode
      if (scanScope === 'all') {
        const allCount = Object.keys(allScanCache).filter((id) => eligibleMap[id] && allScanCache[id].askChecked).length;
        const nonWatchMkt = ownedPacksAll.reduce(
          (acc, p) => acc + (!watchIdSet.has(p.appid) && p.marketable && !isPendingConfirm(p.assetid) ? p.amount : 0),
          0
        );
        const modeWarnings = [
          t('batchSellAllModeWarn1', { allCount }),
          t('batchSellAllModeWarn2'),
        ];
        if (nonWatchMkt > 0) modeWarnings.push(t('batchSellAllModeWarn3', { nonWatch: nonWatchMkt }));

        const okContinue = await openConfirmModal({
          title: t('batchSellAllModeTitle'),
          warnings: modeWarnings,
          confirmLabel: t('batchSellContinueWatch'),
          confirmClass: 'sell',
        });
        if (!okContinue) return;
      }

      // Strictly watchlist marketable packs only
      const candidatePacks = ownedPacksAll.filter(
        (p) => watchIdSet.has(p.appid) && p.marketable && !isPendingConfirm(p.assetid)
      );

      if (!candidatePacks.length) {
        await openConfirmModal({
          title: t('batchSellTitle'),
          warnings: [t('batchSellNoneOwned')],
          blockConfirm: true,
        });
        return;
      }

      abortScan = false;
      setScanningUi(true);
      const uniqueIds = Array.from(new Set(candidatePacks.map((p) => p.appid)));
      setProgress(0, candidatePacks.length + 1, 'batchSellChecking', { n: uniqueIds.length });

      try {
        const batchItems = uniqueIds.map((id) => ({
          appid: id,
          hashName: resolveHashInfo(id, eligibleMap, state, discoveredHashes).hashName,
        }));
        const askBatches = chunkBatchItems(batchItems);
        for (let i = 0; i < askBatches.length; i++) {
          if (abortScan) {
            setProgress(0, 1, 'statusStopped');
            return;
          }
          const res = await fetchBatchMulti(askBatches[i], false, activeCurrency, (k, p) => setProgress(0, 1, k, p));
          applyBatchResult(res, false, watchPriceCache);
          if (res.rateLimited || res.loggedOut) {
            setProgress(0, 1, 'statusStoppedErr', { err: formatResError(res) });
            return;
          }
          if (i < askBatches.length - 1) await sleep(BATCH_DELAY_MS);
        }
        renderTargets();
        renderScanner();

        const divisor = Math.pow(10, cfg.decimals);
        const toSell = [];
        let skipped = 0;
        let totalNetUnits = 0;

        for (const pack of candidatePacks) {
          const g = eligibleMap[pack.appid];
          const gemCost = g ? (Number(g.price) || 0) : 0;
          const entry = watchPriceCache[pack.appid] || {};
          if (!g || !gemCost || !entry.askUnits) {
            skipped++;
            continue;
          }
          const desiredBuyerUnits = Math.max(3, entry.askUnits - (state.askUndercutUnits || 0));
          const netUnits = sellerReceivesFromBuyerPays(desiredBuyerUnits);
          if (!netUnits || netUnits <= 0) {
            skipped++;
            continue;
          }
          const actualBuyerUnits = buyerPaysForSellerReceives(netUnits);
          const packCost = (gemCost / 1000) * state.sackPrice;
          const ratio = packCost / (netUnits / divisor);
          if (ratio <= state.targetRatio + 1e-9) {
            toSell.push({ pack, g, netUnits, actualBuyerUnits, ratio });
            totalNetUnits += netUnits;
          } else {
            skipped++;
          }
        }

        if (!toSell.length) {
          setProgress(1, 1, 'batchSellNoneProfit');
          await openConfirmModal({
            title: t('batchSellTitle'),
            warnings: [t('batchSellNoneProfit')],
            blockConfirm: true,
          });
          return;
        }

        const undercutStr = formatUnits(state.askUndercutUnits || 0, activeCurrency);
        const warnings = [t('batchSellWarnSummary', { n: toSell.length, undercut: undercutStr })];
        if (skipped > 0) warnings.push(t('batchSellSkipInfo', { skip: skipped }));

        const countByApp = new Map();
        for (const x of toSell) {
          const prev = countByApp.get(x.pack.appid) || { name: getDisplayName(x.g, x.pack.name), n: 0, ratio: x.ratio };
          prev.n++;
          countByApp.set(x.pack.appid, prev);
        }
        const summaryArr = Array.from(countByApp.values());
        const previewNames = summaryArr
          .slice(0, 8)
          .map((x) => `${x.name} ×${x.n} (${x.ratio.toFixed(3)})`)
          .join('、') + (summaryArr.length > 8 ? ` …(+${summaryArr.length - 8})` : '');

        const proceed = await openConfirmModal({
          title: t('batchSellTitle'),
          warnings,
          rows: [
            [t('batchRowTotalNet'), formatUnits(totalNetUnits, activeCurrency)],
            [t('batchRowItems'), previewNames],
          ],
          confirmLabel: t('batchSellConfirmBtn', { n: toSell.length }),
          confirmClass: 'sell',
        });
        if (!proceed) {
          setProgress(0, 1, 'statusReady');
          return;
        }

        let liveCount = 0;
        let confirmCount = 0;
        let failCount = 0;

        for (let i = 0; i < toSell.length; i++) {
          if (abortScan) {
            setProgress(i, toSell.length, 'statusStopped');
            break;
          }
          const { pack, g, netUnits, actualBuyerUnits, ratio } = toSell[i];
          setProgress(i, toSell.length, 'batchSellProgress', {
            i: i + 1,
            n: toSell.length,
            name: getDisplayName(g, pack.name),
          });

          const entry = watchPriceCache[pack.appid] || {};
          const isInstantSell = Boolean(entry.bidUnits) && actualBuyerUnits <= entry.bidUnits;
          const draft = buildListingDraft({
            appid: pack.appid,
            g,
            pack,
            actualBuyerUnits,
            netUnits,
            mode: 'ask',
            isInstantSell,
            ratio,
          });

          const sellRes = await listingService.sellItem(pack.assetid, netUnits);
          if (!sellRes.ok) {
            failCount++;
            setActionMsg(pack.appid, 'err', 'actSellErr', { err: formatResError(sellRes) });
            if (sellRes.rateLimited || sellRes.loggedOut) {
              setProgress(i + 1, toSell.length, 'statusStoppedErr', { err: formatResError(sellRes) });
              break;
            }
          } else if (sellRes.requiresConfirmation) {
            confirmCount++;
            markPendingConfirm(pack.assetid, draft);
            const msgKey = sellRes.needsEmailConfirm
              ? 'actSellWaitEmailConfirm'
              : (isInstantSell ? 'actSellWaitConfirmBid' : 'actSellWaitConfirm');
            setActionMsg(pack.appid, 'warn', msgKey, {
              buyer: draft.buyer,
              net: draft.net,
              ratio: draft.ratio,
              domain: sellRes.emailDomain || 'email',
            });
          } else {
            liveCount++;
            ownedPacksAll = ownedPacksAll.filter((p) => p.assetid !== pack.assetid);
            if (ownedPacksByAppId[pack.appid]) {
              ownedPacksByAppId[pack.appid] = ownedPacksByAppId[pack.appid].filter((p) => p.assetid !== pack.assetid);
            }
            recordConfirmedListing(pack.assetid, draft);
            setActionMsg(pack.appid, 'ok', isInstantSell ? 'actSellSoldDirect' : 'actSellLive', {
              buyer: draft.buyer,
              net: draft.net,
              ratio: draft.ratio,
            });
          }
          updateMetaCounters();
          renderTargets();
          renderOwnedInventory();
          if (i < toSell.length - 1 && !abortScan) await sleep(900);
        }

        if (!abortScan) {
          setProgress(toSell.length, toSell.length, 'batchSellDone', {
            live: liveCount,
            confirm: confirmCount,
            fail: failCount,
          });
        }
      } finally {
        setScanningUi(false);
        renderTargets();
        renderOwnedInventory();
        renderScanner();
      }
    }

    // ---------- Importers ----------
    function handleHashImport(rawText) {
      try {
        const obj = parseJsLiteral(rawText, '{', '}', t);
        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error(t('impErrObj'));
        const neededIds = new Set([
          ...Object.keys(eligibleMap),
          ...state.targets.map((x) => String(x.appid)),
        ]);
        let matched = 0;
        const totalKeys = Object.keys(obj).length;
        const nextMap = { ...state.hashMap };
        const badSet = new Set(state.badHashes);

        for (const [k, v] of Object.entries(obj)) {
          const id = String(k).trim();
          if (neededIds.has(id) && typeof v === 'string' && v.trim()) {
            const oldHash = nextMap[id];
            if (oldHash) badSet.delete(oldHash);
            badSet.delete(v);
            nextMap[id] = v;
            matched++;
          }
        }
        state.hashMap = nextMap;
        state.badHashes = Array.from(badSet);
        saveState(state);
        const kb = (JSON.stringify(state.hashMap).length / 1024).toFixed(1);
        importMsgState = { key: 'impHashOk', params: { matched, total: totalKeys.toLocaleString(), kb } };
        ui.importMsgEl.textContent = t(importMsgState.key, importMsgState.params);
        updateMetaCounters();
        renderTargets();
        renderScanner();
      } catch (e) {
        importMsgState = { key: 'impHashErr', params: { err: e.message } };
        ui.importMsgEl.textContent = t(importMsgState.key, importMsgState.params);
      }
    }

    function handleUnmarkImport(rawText) {
      try {
        const arr = parseJsLiteral(rawText, '[', ']', t);
        if (!Array.isArray(arr)) throw new Error(t('impErrArr'));
        const validSet = new Set([
          ...Object.keys(eligibleMap),
          ...state.targets.map((x) => String(x.appid)),
        ]);
        const matched = arr.map(String).filter((id) => validSet.has(id));
        state.unmarketables = Array.from(new Set(matched));
        saveState(state);
        importMsgState = { key: 'impUnmarkOk', params: { matched: state.unmarketables.length, total: arr.length.toLocaleString() } };
        ui.importMsgEl.textContent = t(importMsgState.key, importMsgState.params);
        updateMetaCounters();
        renderSearch();
        renderTargets();
        renderScanner();
      } catch (e) {
        importMsgState = { key: 'impUnmarkErr', params: { err: e.message } };
        ui.importMsgEl.textContent = t(importMsgState.key, importMsgState.params);
      }
    }

    // ---------- Search & Quick-Remove Inside Collapsible Watchlist Manager ----------
    function renderWatchManagePanel() {
      if (ui.watchManageCountEl) {
        ui.watchManageCountEl.textContent = t('watchManageSummary', { count: state.targets.length });
      }
      if (!ui.watchChipsEl) return;
      if (!state.targets.length) {
        ui.watchChipsEl.innerHTML = `<span class="sbh-meta" style="margin:0;">${escapeHtml(t('watchManageEmpty'))}</span>`;
        return;
      }
      ui.watchChipsEl.innerHTML = '';
      state.targets.forEach((target, idx) => {
        const id = String(target.appid);
        const g = eligibleMap[id];
        const chip = document.createElement('span');
        chip.className = 'sbh-chip';
        chip.innerHTML = `<span>${escapeHtml(getDisplayName(g, `#${id}`))} <span class="sbh-meta" style="margin:0;">#${escapeHtml(id)}</span></span><button type="button" title="${escapeHtml(t('removeBtn'))}">×</button>`;
        chip.querySelector('button').addEventListener('click', () => {
          state.targets.splice(idx, 1);
          saveState(state);
          renderWatchManagePanel();
          renderSearch();
          renderTargets();
          renderScanner();
        });
        ui.watchChipsEl.appendChild(chip);
      });
    }

    function renderSearch() {
      if (!ui.searchResultsEl) return;
      const q = searchQuery.trim().toLowerCase();
      if (!q) {
        ui.searchResultsEl.innerHTML = `<div class="sbh-meta">${escapeHtml(t('searchHint'))}</div>`;
        return;
      }

      const matches = eligibleList
        .filter((g) =>
          String(g.appid).includes(q) ||
          String(g.name || '').toLowerCase().includes(q) ||
          String(g.enName || '').toLowerCase().includes(q)
        )
        .slice(0, 15);

      if (!matches.length) {
        ui.searchResultsEl.innerHTML = `<div class="sbh-meta">${escapeHtml(t('searchEmpty'))}</div>`;
        return;
      }

      ui.searchResultsEl.innerHTML = '';
      matches.forEach((g) => {
        const id = String(g.appid);
        const already = state.targets.some((x) => x.appid === id);
        const unmark = isUnmarketable(id);
        const row = document.createElement('div');
        row.className = 'sbh-result-item';
        const mainName = getDisplayName(g);
        const altName = state.lang === 'en' ? g.name : g.enName;
        const subTitle = altName && altName !== mainName ? ` · ${escapeHtml(altName)}` : '';
        row.innerHTML = `
          <div>
            <div>
              <b>${escapeHtml(mainName)}</b><span class="sbh-meta">${subTitle} #${id}</span>
              ${unmark ? `<span class="sbh-badge amber">${escapeHtml(t('unmarkBadge'))}</span>` : ''}
            </div>
            <div class="sbh-meta">${escapeHtml(t('costMeta', { gems: g.price, cd: g.unavailable ? t('cdActiveDot') : '' }))}</div>
          </div>
          <button class="sbh-btn small ${already ? 'secondary' : ''}" ${already ? 'disabled' : ''}>
            ${escapeHtml(already ? t('addedBtn') : t('addBtn'))}
          </button>`;
        row.querySelector('button').addEventListener('click', () => {
          addToWatchlist(id);
          renderWatchManagePanel();
          renderSearch();
          renderTargets();
          renderScanner();
        });
        ui.searchResultsEl.appendChild(row);
      });
    }

    // ---------- Batch Scanner (Isolated Target Cache) ----------
    function applyBatchResult(res, isSell, targetCache = watchPriceCache) {
      if (res.badHashes?.length) addBadHashes(res.badHashes);
      if (res.walletCurrency) activeCurrency = res.walletCurrency;
      if (!res.ok) return;

      for (const [appid, item] of Object.entries(res.items)) {
        const entry = ensureCache(targetCache, appid);
        entry.hashName = item.marketHashName;
        if (item.nameid) entry.nameid = item.nameid;
        if (isSell) {
          entry.bidUnits = item.priceUnits;
          entry.bidText = item.priceText;
          entry.bidChecked = true;
        } else {
          entry.askUnits = item.priceUnits;
          entry.askText = item.priceText;
          entry.askChecked = true;
        }
      }
      updateMetaCounters();
    }

    async function runBatchScan(itemsToScan, useFunnel, targetCache = watchPriceCache) {
      if (isScanning || !itemsToScan.length) return;
      abortScan = false;
      setScanningUi(true);

      const askBatches = chunkBatchItems(itemsToScan);
      let estTotal = askBatches.length + Math.ceil(itemsToScan.length / BATCH_MAX_ITEMS);
      let done = 0;

      for (let i = 0; i < askBatches.length; i++) {
        if (abortScan) break;
        setProgress(done, estTotal, 'statusScanAsk', { i: i + 1, n: askBatches.length });
        const res = await fetchBatchMulti(
          askBatches[i],
          false,
          activeCurrency,
          (key, params) => setProgress(done, estTotal, key, params)
        );
        applyBatchResult(res, false, targetCache);
        done++;
        if (targetCache === watchPriceCache) renderTargets();
        renderScanner();
        if (res.rateLimited || res.loggedOut) {
          setProgress(done, estTotal, 'statusStoppedErr', { err: formatResError(res) });
          setScanningUi(false);
          return;
        }
        if (i < askBatches.length - 1 && !abortScan) await sleep(BATCH_DELAY_MS);
      }

      if (abortScan) {
        setProgress(done, estTotal, 'statusStopped');
        setScanningUi(false);
        return;
      }

      const bidCandidates = itemsToScan.filter((it) => {
        if (state.badHashes.includes(it.hashName)) return false;
        if (!useFunnel) return true;
        const g = eligibleMap[it.appid];
        const cached = targetCache[it.appid];
        if (!g || !cached || !cached.askUnits) return false;
        const askEval = evalPriceSide(Number(g.price) || 0, state.sackPrice, cached.askUnits, activeCurrency);
        return askEval.ratio !== null && askEval.ratio <= state.targetRatio * 1.05;
      });

      const bidBatches = chunkBatchItems(bidCandidates);
      estTotal = done + bidBatches.length;

      for (let i = 0; i < bidBatches.length; i++) {
        if (abortScan) break;
        setProgress(done, estTotal, 'statusScanBid', { i: i + 1, n: bidBatches.length, c: bidCandidates.length });
        const res = await fetchBatchMulti(
          bidBatches[i],
          true,
          activeCurrency,
          (key, params) => setProgress(done, estTotal, key, params)
        );
        applyBatchResult(res, true, targetCache);
        done++;
        if (targetCache === watchPriceCache) renderTargets();
        renderScanner();
        if (res.rateLimited || res.loggedOut) {
          setProgress(done, estTotal, 'statusStoppedErr', { err: formatResError(res) });
          setScanningUi(false);
          return;
        }
        if (i < bidBatches.length - 1 && !abortScan) await sleep(BATCH_DELAY_MS);
      }

      if (abortScan) {
        setProgress(estTotal, estTotal, 'statusStopped');
      } else {
        setProgress(estTotal, estTotal, 'statusDone', { a: itemsToScan.length, b: bidCandidates.length });
      }
      setScanningUi(false);
    }

    async function checkSingleTarget(appid) {
      if (isScanning) return;
      const g = eligibleMap[appid];
      if (!g) return;
      const { hashName } = resolveHashInfo(appid, eligibleMap, state, discoveredHashes);
      setScanningUi(true);
      setProgress(0, 2, 'statusCheckOneAsk', { id: appid });

      const askRes = await fetchBatchMulti(
        [{ appid, hashName }],
        false,
        activeCurrency,
        (key, params) => setProgress(0, 2, key, params)
      );
      applyBatchResult(askRes, false, watchPriceCache);
      renderTargets();

      if (askRes.rateLimited || askRes.loggedOut) {
        setProgress(1, 2, 'statusStoppedErr', { err: formatResError(askRes) });
        setScanningUi(false);
        return;
      }

      if (!state.badHashes.includes(hashName)) {
        await sleep(800);
        setProgress(1, 2, 'statusCheckOneBid', { id: appid });
        const bidRes = await fetchBatchMulti(
          [{ appid, hashName }],
          true,
          activeCurrency,
          (key, params) => setProgress(1, 2, key, params)
        );
        applyBatchResult(bidRes, true, watchPriceCache);
      }

      if (state.badHashes.includes(hashName)) {
        setProgress(2, 2, 'statusOneMissing', { id: appid });
      } else {
        setProgress(2, 2, 'statusOneDone', { id: appid });
      }
      setScanningUi(false);
      renderTargets();
      renderScanner();
    }

    // ---------- Watchlist Header & Controls Sync ----------
    function updateWatchHeaderUi() {
      if (!ui.watchBodyEl) return;
      const collapsed = Boolean(state.watchCollapsed);
      ui.watchBodyEl.style.display = collapsed ? 'none' : '';
      if (ui.watchCaretEl) ui.watchCaretEl.textContent = collapsed ? '▸' : '▾';
      if (ui.watchToggleBtn) ui.watchToggleBtn.setAttribute('aria-expanded', String(!collapsed));
      if (ui.watchCollapseBtn) {
        ui.watchCollapseBtn.textContent = collapsed ? t('watchExpandBtn') : t('watchCollapseBtn');
      }
      if (ui.watchViewToggleBtn) {
        const isCompact = state.watchViewMode !== 'detailed';
        ui.watchViewToggleBtn.textContent = isCompact ? t('watchViewToDetailed') : t('watchViewToCompact');
      }
    }

    // ---------- Render Watchlist Cards ----------
    function renderTargets() {
      if (!ui.targetsEl) return;
      ui.targetCountEl.textContent = String(state.targets.length);
      if (ui.btnBatchCraft) ui.btnBatchCraft.disabled = isScanning || !state.targets.length;
      if (ui.btnBatchSell) ui.btnBatchSell.disabled = isScanning || !state.targets.length;
      updateWatchHeaderUi();
      renderWatchManagePanel();

      if (!state.targets.length) {
        if (ui.watchSummaryEl) ui.watchSummaryEl.textContent = '';
        if (ui.watchToolbarEl) ui.watchToolbarEl.style.display = 'none';
        if (ui.watchShowingEl) ui.watchShowingEl.textContent = '';
        ui.targetsEl.innerHTML = `<div class="sbh-meta" style="margin-top:8px;">${escapeHtml(t('watchEmpty'))}</div>`;
        return;
      }

      if (ui.watchToolbarEl) ui.watchToolbarEl.style.display = 'flex';

      let craftableCount = 0;
      let targetOkCount = 0;
      let marketableCount = 0;
      let pendingCount = 0;

      const enriched = state.targets.map((target, origIdx) => {
        const id = String(target.appid);
        const g = eligibleMap[id];
        if (!g) {
          return {
            target,
            origIdx,
            id,
            g: null,
            owned: { total: 0, marketable: 0, locked: 0, pending: 0, firstSellable: null, list: [] },
            askEval: { ratio: null, packCost: 0, buyerUnits: null, netUnits: null },
            bidEval: { ratio: null, packCost: 0, buyerUnits: null, netUnits: null },
            isCraftable: false,
            isTargetOk: false,
            isActionable: false,
            priority: 5,
          };
        }
        const gemCost = Number(g.price) || 0;
        const cached = watchPriceCache[id] || {};
        const askEval = evalPriceSide(gemCost, state.sackPrice, cached.askUnits, activeCurrency);
        const bidEval = evalPriceSide(gemCost, state.sackPrice, cached.bidUnits, activeCurrency);
        const owned = getOwnedStats(id);
        const isCraftable = !g.unavailable;
        const isAskOk = askEval.ratio !== null && askEval.ratio <= state.targetRatio + 1e-9;
        const isBidOk = bidEval.ratio !== null && bidEval.ratio <= state.targetRatio + 1e-9;
        const isTargetOk = isAskOk || isBidOk;
        const isActionable = isCraftable || owned.marketable > 0 || owned.pending > 0;

        if (isCraftable) craftableCount++;
        if (isTargetOk) targetOkCount++;
        marketableCount += owned.marketable;
        pendingCount += owned.pending;

        let priority = 4;
        if (owned.pending > 0 || owned.marketable > 0) priority = 0;
        else if (isCraftable && isTargetOk) priority = 1;
        else if (isCraftable) priority = 2;
        else if (owned.locked > 0) priority = 3;

        return {
          target,
          origIdx,
          id,
          g,
          gemCost,
          cached,
          askEval,
          bidEval,
          owned,
          isCraftable,
          isTargetOk,
          isActionable,
          priority,
        };
      });

      if (ui.watchSummaryEl) {
        const pendingPart = pendingCount > 0 ? t('watchSummaryPending', { pending: pendingCount }) : '';
        ui.watchSummaryEl.textContent = t('watchSummaryStats', {
          craftable: craftableCount,
          ok: targetOkCount,
          mkt: marketableCount,
          pendingPart,
        });
      }

      const q = watchQuery.trim().toLowerCase();
      let items = enriched.filter((it) => {
        if (watchFilter === 'actionable' && !it.isActionable) return false;
        if (watchFilter === 'ok' && !it.isTargetOk) return false;
        if (watchFilter === 'owned' && it.owned.total <= 0) return false;
        if (watchFilter === 'craftable' && !it.isCraftable) return false;
        if (q) {
          const hay = it.g
            ? `${it.id} ${it.g.name || ''} ${it.g.enName || ''}`.toLowerCase()
            : it.id;
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      if (state.watchSort === 'actionable') {
        items.sort((a, b) => {
          if (a.priority !== b.priority) return a.priority - b.priority;
          const ar = a.askEval.ratio ?? 999;
          const br = b.askEval.ratio ?? 999;
          if (ar !== br) return ar - br;
          return a.origIdx - b.origIdx;
        });
      } else if (state.watchSort === 'ask_ratio') {
        items.sort((a, b) => {
          const diff = (a.askEval.ratio ?? 999) - (b.askEval.ratio ?? 999);
          return diff !== 0 ? diff : a.origIdx - b.origIdx;
        });
      } else if (state.watchSort === 'bid_ratio') {
        items.sort((a, b) => {
          const diff = (a.bidEval.ratio ?? 999) - (b.bidEval.ratio ?? 999);
          return diff !== 0 ? diff : a.origIdx - b.origIdx;
        });
      }

      const isFiltered = watchFilter !== 'all' || Boolean(q);
      if (ui.watchShowingEl) {
        ui.watchShowingEl.textContent = isFiltered
          ? t('watchShowingCount', { shown: items.length, total: state.targets.length })
          : '';
      }

      ui.targetsEl.innerHTML = '';

      if (!items.length) {
        const emptyBox = document.createElement('div');
        emptyBox.className = 'sbh-row';
        emptyBox.style.cssText = 'margin-top:8px;justify-content:space-between;';
        emptyBox.innerHTML = `
          <span class="sbh-meta" style="margin:0;">${escapeHtml(t('watchFilterEmpty', { total: state.targets.length }))}</span>
          <button class="sbh-btn small secondary" type="button" id="sbh-watch-reset-filter">${escapeHtml(t('watchFilterReset'))}</button>`;
        emptyBox.querySelector('#sbh-watch-reset-filter').addEventListener('click', () => {
          watchFilter = 'all';
          watchQuery = '';
          if (ui.watchSearchInput) ui.watchSearchInput.value = '';
          if (ui.watchFiltersEl) {
            ui.watchFiltersEl.querySelectorAll('button').forEach((b) => {
              b.classList.toggle('active', b.dataset.wfilter === 'all');
            });
          }
          renderTargets();
        });
        ui.targetsEl.appendChild(emptyBox);
        return;
      }

      const isCompactMode = state.watchViewMode !== 'detailed';

      items.forEach((item) => {
        const { target, id, g, gemCost, cached, askEval, bidEval, owned } = item;
        const card = document.createElement('div');
        card.className = isCompactMode ? 'sbh-item-card compact' : 'sbh-item-card';

        if (!g) {
          card.innerHTML = `
            <div class="sbh-row" style="justify-content:space-between;">
              <span>${escapeHtml(t('notEligibleRow', { id }))}</span>
              ${showCardManage ? `<button class="sbh-btn small danger" data-remove="${id}">${escapeHtml(t('removeBtn'))}</button>` : ''}
            </div>`;
        } else {
          const displayName = getDisplayName(g);
          const { hashName, source } = resolveHashInfo(id, eligibleMap, state, discoveredHashes);
          const isBad = state.badHashes.includes(hashName);
          const isBusy = busyAppIds.has(id);

          const askBadge = isBad
            ? `<span class="sbh-badge warn">${escapeHtml(t('badgeHashMissing'))}</span>`
            : askEval.ratio !== null
              ? askEval.ratio <= state.targetRatio + 1e-9
                ? `<span class="sbh-badge ok">${escapeHtml(t('badgeAskOk', { r: askEval.ratio.toFixed(4) }))}</span>`
                : `<span class="sbh-badge warn">${escapeHtml(t('badgeAskWarn', { r: askEval.ratio.toFixed(4), t: state.targetRatio.toFixed(2) }))}</span>`
              : cached.askChecked
                ? `<span class="sbh-badge muted">${escapeHtml(t('badgeNoAsk'))}</span>`
                : `<span class="sbh-badge muted">${escapeHtml(t('badgeAskEmpty'))}</span>`;

          const bidBadge = bidEval.ratio !== null
            ? bidEval.ratio <= state.targetRatio + 1e-9
              ? `<span class="sbh-badge ok">${escapeHtml(t('badgeBidOk', { r: bidEval.ratio.toFixed(4) }))}</span>`
              : `<span class="sbh-badge amber">${escapeHtml(t('badgeBidWarn', { r: bidEval.ratio.toFixed(4) }))}</span>`
            : cached.bidChecked
              ? `<span class="sbh-badge muted">${escapeHtml(t('badgeNoBid'))}</span>`
              : `<span class="sbh-badge muted">${escapeHtml(t('badgeBidEmpty'))}</span>`;

          const cdStr = getCooldownStr(g);
          const cooldownBadge = g.unavailable
            ? `<span class="sbh-badge warn">${escapeHtml(cdStr ? t('badgeCdAt', { time: cdStr }) : t('badgeCd'))}</span>`
            : `<span class="sbh-badge ok">${escapeHtml(t('badgeFree'))}</span>`;

          const ownedBadges = [];
          if (owned.marketable > 0) ownedBadges.push(`<span class="sbh-badge info">${escapeHtml(t('ownedMktBadge', { n: owned.marketable }))}</span>`);
          if (owned.locked > 0) ownedBadges.push(`<span class="sbh-badge amber">${escapeHtml(t('ownedLockedBadge', { n: owned.locked }))}</span>`);
          if (owned.pending > 0) ownedBadges.push(`<span class="sbh-badge amber">${escapeHtml(t('pendingConfirmBadge', { n: owned.pending }))}</span>`);
          if (!ownedBadges.length && invLoaded) ownedBadges.push(`<span class="sbh-badge muted">${escapeHtml(t('ownedBadge', { n: 0 }))}</span>`);

          const overviewLine = cached.overview
            ? cached.overview.ok
              ? t('ovLine', { med: escapeHtml(cached.overview.medianRaw), vol: escapeHtml(cached.overview.volume) })
              : t('ovErrLine', { err: escapeHtml(formatResError(cached.overview)) })
            : '';
          const nidPart = cached.nameid ? t('nidPart', { nid: escapeHtml(cached.nameid) }) : '';

          const canSell = Boolean(owned.firstSellable) && !isBusy && !isScanning;
          const askBtnLabel = state.askUndercutUnits > 0 ? t('btnSellAskUndercut') : t('btnSellAsk');
          const askBtnShort = state.askUndercutUnits > 0 ? t('btnSellAskUndercutShort') : t('btnSellAskShort');

          const askStr = askEval.buyerUnits !== null ? escapeHtml(formatUnits(askEval.buyerUnits, activeCurrency)) : '—';
          const askNetStr = escapeHtml(formatUnits(askEval.netUnits, activeCurrency));
          const bidStr = bidEval.buyerUnits !== null ? escapeHtml(formatUnits(bidEval.buyerUnits, activeCurrency)) : '—';
          const bidNetStr = escapeHtml(formatUnits(bidEval.netUnits, activeCurrency));

          const msgObj = actionMessages[id];
          const msgHtml = msgObj
            ? `<div class="sbh-action-msg ${msgObj.cls}">${escapeHtml(msgObj.key ? t(msgObj.key, msgObj.params) : msgObj.raw)}</div>`
            : '';

          const manageBtnsHtml = showCardManage ? `
            <button class="sbh-btn small secondary" data-hash="${id}">${escapeHtml(t('btnEditHash'))}</button>
            ${owned.pending > 0 ? `<button class="sbh-btn small secondary" data-reset-pending="${id}">${escapeHtml(t('btnResetPending'))}</button>` : ''}
            <button class="sbh-btn small danger" data-remove="${id}">${escapeHtml(t('removeBtn'))}</button>
          ` : '';

          if (isCompactMode) {
            const isExpanded = expandedWatchIds.has(id);
            card.innerHTML = `
              <div class="sbh-row" style="justify-content:space-between;">
                <div class="sbh-row" style="gap:6px;">
                  <b>${escapeHtml(displayName)}</b>
                  <span class="sbh-meta">${escapeHtml(t('metaGemsCost', { id, gems: gemCost, cost: askEval.packCost.toFixed(2) }))}</span>
                  ${isUnmarketable(id) ? `<span class="sbh-badge amber">${escapeHtml(t('unmarkBadge'))}</span>` : ''}
                </div>
                <div class="sbh-row" style="gap:6px;">${ownedBadges.join(' ')} ${cooldownBadge} ${askBadge} ${bidBadge}</div>
              </div>
              <div class="sbh-row" style="justify-content:space-between;margin-top:6px;">
                <div class="sbh-meta">
                  ${t('compactPriceLine', { ask: askStr, askNet: askNetStr, bid: bidStr, bidNet: bidNetStr })}${overviewLine}
                </div>
                <div class="sbh-row" style="gap:6px;">
                  <button class="sbh-btn small craft" data-craft="${id}" ${isBusy || isScanning ? 'disabled' : ''}>${escapeHtml(isBusy ? t('btnCrafting') : t('btnCraftShort'))}</button>
                  <button class="sbh-btn small sell" data-sell-ask="${id}" ${canSell ? '' : 'disabled'}>${escapeHtml(askBtnShort)}</button>
                  <button class="sbh-btn small sell" data-sell-bid="${id}" ${canSell ? '' : 'disabled'}>${escapeHtml(t('btnSellBidShort'))}</button>
                  <button class="sbh-btn small secondary" data-sell-custom="${id}" ${canSell ? '' : 'disabled'}>${escapeHtml(t('btnSellCustomShort'))}</button>
                  <button class="sbh-btn small secondary" data-expand="${id}">${escapeHtml(isExpanded ? t('btnDetailsLess') : t('btnDetailsMore'))}</button>
                </div>
              </div>
              ${isExpanded ? `
                <div class="sbh-compact-drawer">
                  <div class="sbh-meta">
                    ${t('hashLine', { src: escapeHtml(t(`src_${source}`)), hash: escapeHtml(hashName), nid: nidPart })}
                  </div>
                  <div class="sbh-row" style="margin-top:8px;">
                    <button class="sbh-btn small secondary" data-check="${id}" ${isBusy || isScanning ? 'disabled' : ''}>${escapeHtml(t('btnCheckOne'))}</button>
                    <button class="sbh-btn small secondary" data-vol="${id}">${escapeHtml(t('btnVol'))}</button>
                    <a class="sbh-btn small secondary" href="${marketListingUrl(hashName)}" target="_blank">${escapeHtml(t('btnMarket'))}</a>
                    ${manageBtnsHtml}
                  </div>
                </div>
              ` : ''}
              ${msgHtml}`;
          } else {
            card.innerHTML = `
              <div class="sbh-row" style="justify-content:space-between;">
                <div>
                  <b>${escapeHtml(displayName)}</b>
                  <span class="sbh-meta">${escapeHtml(t('metaGemsCost', { id, gems: gemCost, cost: askEval.packCost.toFixed(2) }))}</span>
                  ${isUnmarketable(id) ? `<span class="sbh-badge amber">${escapeHtml(t('unmarkBadge'))}</span>` : ''}
                </div>
                <div class="sbh-row">${ownedBadges.join(' ')} ${cooldownBadge} ${askBadge} ${bidBadge}</div>
              </div>
              <div class="sbh-meta" style="margin-top:6px;">
                ${t('priceLine', {
                  ask: askStr,
                  askNet: askNetStr,
                  bid: bidStr,
                  bidNet: bidNetStr,
                  ov: overviewLine,
                })}
              </div>
              <div class="sbh-meta">
                ${t('hashLine', { src: escapeHtml(t(`src_${source}`)), hash: escapeHtml(hashName), nid: nidPart })}
              </div>
              <div class="sbh-row" style="margin-top:10px;">
                <button class="sbh-btn small craft" data-craft="${id}" ${isBusy || isScanning ? 'disabled' : ''}>${escapeHtml(isBusy ? t('btnCrafting') : t('btnCraft'))}</button>
                <button class="sbh-btn small sell" data-sell-ask="${id}" ${canSell ? '' : 'disabled'}>${escapeHtml(askBtnLabel)}</button>
                <button class="sbh-btn small sell" data-sell-bid="${id}" ${canSell ? '' : 'disabled'}>${escapeHtml(t('btnSellBid'))}</button>
                <button class="sbh-btn small secondary" data-sell-custom="${id}" ${canSell ? '' : 'disabled'}>${escapeHtml(t('btnSellCustom'))}</button>
                <button class="sbh-btn small secondary" data-check="${id}" ${isBusy || isScanning ? 'disabled' : ''}>${escapeHtml(t('btnCheckOne'))}</button>
                <button class="sbh-btn small secondary" data-vol="${id}">${escapeHtml(t('btnVol'))}</button>
                <a class="sbh-btn small secondary" href="${marketListingUrl(hashName)}" target="_blank">${escapeHtml(t('btnMarket'))}</a>
                ${manageBtnsHtml}
              </div>
              ${msgHtml}`;
          }
        }

        card.querySelector('[data-expand]')?.addEventListener('click', () => {
          if (expandedWatchIds.has(id)) expandedWatchIds.delete(id);
          else expandedWatchIds.add(id);
          renderTargets();
        });
        card.querySelector('[data-craft]')?.addEventListener('click', () => handleCraftPack(id));
        card.querySelector('[data-sell-ask]')?.addEventListener('click', () => handleSellPack(id, 'ask'));
        card.querySelector('[data-sell-bid]')?.addEventListener('click', () => handleSellPack(id, 'bid'));
        card.querySelector('[data-sell-custom]')?.addEventListener('click', () => handleSellPack(id, 'custom'));
        card.querySelector('[data-check]')?.addEventListener('click', () => checkSingleTarget(id));

        card.querySelector('[data-vol]')?.addEventListener('click', async () => {
          const { hashName } = resolveHashInfo(id, eligibleMap, state, discoveredHashes);
          setProgress(progressDone, progressTotal, 'statusVolLoading', { id });
          const entry = ensureCache(watchPriceCache, id);
          entry.overview = await fetchPriceOverview(hashName, activeCurrency, steamData.countryCode);
          if (entry.overview.ok) setProgress(progressDone, progressTotal, 'statusVolOk', { id });
          else setProgress(progressDone, progressTotal, 'statusVolErr', { id, err: formatResError(entry.overview) });
          renderTargets();
        });

        card.querySelector('[data-hash]')?.addEventListener('click', () => {
          const current = resolveHashInfo(id, eligibleMap, state, discoveredHashes).hashName;
          const next = prompt(t('promptHash'), current);
          if (next !== null) {
            const clean = normalizeHashInput(next);
            const oldHash = resolveHashInfo(id, eligibleMap, state, discoveredHashes).hashName;
            target.customHashName = clean;
            state.badHashes = state.badHashes.filter((h) => h !== oldHash && h !== clean);
            saveState(state);
            delete watchPriceCache[id];
            updateMetaCounters();
            renderTargets();
            if (clean) checkSingleTarget(id);
          }
        });

        card.querySelector('[data-reset-pending]')?.addEventListener('click', () => {
          clearPendingForApp(id);
          setActionMsg(id, 'info', 'actPendingCleared');
          updateMetaCounters();
          renderTargets();
          renderOwnedInventory();
        });

        card.querySelector('[data-remove]')?.addEventListener('click', () => {
          const rmIdx = state.targets.findIndex((x) => String(x.appid) === id);
          if (rmIdx !== -1) state.targets.splice(rmIdx, 1);
          expandedWatchIds.delete(id);
          saveState(state);
          renderWatchManagePanel();
          renderSearch();
          renderTargets();
          renderScanner();
        });

        ui.targetsEl.appendChild(card);
      });
    }

    // ---------- Feature 2: Grouped & Collapsible Owned Booster Packs (Inventory 753/6) ----------
    function renderOwnedInventory() {
      if (!ui.ownedCard || !ui.ownedListEl) return;
      const totalCount = ownedPacksAll.reduce((acc, p) => acc + p.amount, 0);
      ui.ownedTitleEl.textContent = t('ownedCardTitle', { count: totalCount });
      ui.invStatusEl.textContent = invStatusState
        ? (invStatusState.key ? t(invStatusState.key, invStatusState.params) : invStatusState.raw || '')
        : '';

      if (!ownedPacksAll.length) {
        ui.ownedListEl.innerHTML = `<div class="sbh-meta">${escapeHtml(invLoaded ? t('ownedEmpty') : t('invLoading'))}</div>`;
        return;
      }

      // Group duplicates by appid
      const groupsMap = new Map();
      for (const p of ownedPacksAll) {
        let grp = groupsMap.get(p.appid);
        if (!grp) {
          grp = {
            appid: p.appid,
            name: p.name,
            marketHashName: p.marketHashName,
            total: 0,
            marketable: 0,
            locked: 0,
            pending: 0,
            firstSellable: null,
          };
          groupsMap.set(p.appid, grp);
        }
        grp.total += p.amount;
        if (isPendingConfirm(p.assetid)) {
          grp.pending += p.amount;
        } else if (p.marketable) {
          grp.marketable += p.amount;
          if (!grp.firstSellable) grp.firstSellable = p;
        } else {
          grp.locked += p.amount;
        }
        if (!grp.marketHashName && p.marketHashName) grp.marketHashName = p.marketHashName;
      }

      ui.ownedListEl.innerHTML = '';
      for (const grp of groupsMap.values()) {
        const g = eligibleMap[grp.appid];
        const gemCost = g ? (Number(g.price) || 0) : 0;
        const costStr = gemCost ? ((gemCost / 1000) * state.sackPrice).toFixed(2) : '—';
        const inWatch = state.targets.some((x) => x.appid === grp.appid);
        const busy = busyAppIds.has(grp.appid) || (grp.firstSellable && busyAssetIds.has(grp.firstSellable.assetid));
        const canSell = Boolean(grp.firstSellable) && !busy && !isScanning;
        const askBtnLabel = state.askUndercutUnits > 0 ? t('btnSellAskUndercut') : t('btnSellAsk');

        const statusBadges = [];
        if (grp.marketable > 0) statusBadges.push(`<span class="sbh-badge ok">${escapeHtml(t('ownedMktBadge', { n: grp.marketable }))}</span>`);
        if (grp.pending > 0) statusBadges.push(`<span class="sbh-badge amber">${escapeHtml(t('pendingConfirmBadge', { n: grp.pending }))}</span>`);
        if (grp.locked > 0) statusBadges.push(`<span class="sbh-badge warn">${escapeHtml(t('ownedLockedBadge', { n: grp.locked }))}</span>`);

        const msgObj = actionMessages[grp.appid];
        const msgHtml = msgObj && !inWatch
          ? `<div class="sbh-action-msg ${msgObj.cls}">${escapeHtml(msgObj.key ? t(msgObj.key, msgObj.params) : msgObj.raw)}</div>`
          : '';

        const row = document.createElement('div');
        row.className = 'sbh-item-card';
        row.style.marginTop = '8px';
        row.innerHTML = `
          <div class="sbh-row" style="justify-content:space-between;">
            <div class="sbh-row">
              <b>${escapeHtml(getDisplayName(g, grp.name))}</b>
              <span class="sbh-badge info">${escapeHtml(t('ownedCountBadge', { n: grp.total }))}</span>
              <span class="sbh-meta" style="margin:0;">#${escapeHtml(grp.appid)}</span>
              ${!inWatch ? `<span class="sbh-badge muted">${escapeHtml(t('ownedNotWatch'))}</span>` : ''}
            </div>
            <div class="sbh-row">${statusBadges.join(' ')}</div>
          </div>
          <div class="sbh-meta">${escapeHtml(t('ownedGroupMeta', {
            total: grp.total,
            mkt: grp.marketable,
            pending: grp.pending,
            locked: grp.locked,
            cost: costStr,
          }))}</div>
          <div class="sbh-row" style="margin-top:8px;">
            <button class="sbh-btn small sell" data-inv-ask ${canSell ? '' : 'disabled'}>${escapeHtml(busy ? t('btnSelling') : askBtnLabel)}</button>
            <button class="sbh-btn small sell" data-inv-bid ${canSell ? '' : 'disabled'}>${escapeHtml(t('btnSellBid'))}</button>
            <button class="sbh-btn small secondary" data-inv-custom ${canSell ? '' : 'disabled'}>${escapeHtml(t('btnSellCustom'))}</button>
            ${grp.pending > 0 && showCardManage ? `<button class="sbh-btn small secondary" data-inv-reset>${escapeHtml(t('btnResetPending'))}</button>` : ''}
            ${grp.marketHashName ? `<a class="sbh-btn small secondary" href="${marketListingUrl(grp.marketHashName)}" target="_blank">${escapeHtml(t('btnMarket'))}</a>` : ''}
          </div>
          ${msgHtml}`;

        row.querySelector('[data-inv-ask]')?.addEventListener('click', () => handleSellPack(grp.appid, 'ask', grp.firstSellable?.assetid));
        row.querySelector('[data-inv-bid]')?.addEventListener('click', () => handleSellPack(grp.appid, 'bid', grp.firstSellable?.assetid));
        row.querySelector('[data-inv-custom]')?.addEventListener('click', () => handleSellPack(grp.appid, 'custom', grp.firstSellable?.assetid));
        row.querySelector('[data-inv-reset]')?.addEventListener('click', () => {
          clearPendingForApp(grp.appid);
          updateMetaCounters();
          renderTargets();
          renderOwnedInventory();
        });

        ui.ownedListEl.appendChild(row);
      }
    }

    // ---------- Quick Detail Modal for Grid Tiles ----------
    function openTileModal(r) {
      document.querySelector('.sbh-modal-backdrop')?.remove();

      const backdrop = document.createElement('div');
      backdrop.className = 'sbh-modal-backdrop';

      const { hashName } = resolveHashInfo(r.id, eligibleMap, state, discoveredHashes);
      const watchIdx = state.targets.findIndex((x) => x.appid === r.id);
      const inWatch = watchIdx !== -1;
      const owned = getOwnedStats(r.id);

      const askCls = getGridRatioClass(r.askEv.ratio, state.targetRatio);
      const bidCls = getGridRatioClass(r.bidEv.ratio, state.targetRatio);
      const cdStr = getCooldownStr(r.g);
      const cdHtml = r.g.unavailable
        ? `<span class="sbh-cd-pill cd"><span class="dot"></span>${escapeHtml(cdStr ? t('cdPillCdAt', { time: cdStr }) : t('cdPillCdFull'))}</span>`
        : `<span class="sbh-cd-pill free"><span class="dot"></span>${escapeHtml(t('cdPillFreeFull'))}</span>`;

      const askText = r.askEv.buyerUnits !== null
        ? `${formatUnits(r.askEv.buyerUnits, activeCurrency)} → ${formatUnits(r.askEv.netUnits, activeCurrency)}`
        : '—';
      const bidText = r.bidEv.buyerUnits !== null
        ? `${formatUnits(r.bidEv.buyerUnits, activeCurrency)} → ${formatUnits(r.bidEv.netUnits, activeCurrency)}`
        : '—';

      const modal = document.createElement('div');
      modal.className = 'sbh-modal';
      modal.innerHTML = `
        <div class="sbh-row" style="justify-content:space-between;align-items:flex-start;margin-bottom:10px;">
          <div>
            <div style="font-size:15px;font-weight:700;">${escapeHtml(getDisplayName(r.g))}</div>
            <div class="sbh-meta">${escapeHtml(t('metaGemsCost', { id: r.id, gems: r.gemCost, cost: r.askEv.packCost.toFixed(2) }))}</div>
            <div class="sbh-meta">${escapeHtml(t('modalOwnedLabel', { n: owned.total, m: owned.marketable }))}</div>
          </div>
          ${cdHtml}
        </div>
        <div class="sbh-item-card" style="margin-top:6px;">
          <div class="sbh-row" style="justify-content:space-between;">
            <span class="sbh-meta" style="margin:0;">${t('modalAskLabel', { text: escapeHtml(askText) })}</span>
            <span class="sbh-ratio-num ${askCls}">${r.askEv.ratio !== null ? r.askEv.ratio.toFixed(4) : '—'}</span>
          </div>
          <div class="sbh-row" style="justify-content:space-between;margin-top:6px;">
            <span class="sbh-meta" style="margin:0;">${t('modalBidLabel', { text: escapeHtml(bidText) })}</span>
            <span class="sbh-ratio-num ${bidCls}">${r.bidEv.ratio !== null ? r.bidEv.ratio.toFixed(4) : '—'}</span>
          </div>
        </div>
        <div class="sbh-row" style="justify-content:space-between;margin-top:12px;">
          <div class="sbh-row">
            <button class="sbh-btn small ${inWatch ? 'danger' : ''}" id="sbh-modal-watch">${escapeHtml(inWatch ? t('modalRemoveWatch') : t('watchAddBtn'))}</button>
            <a class="sbh-btn small secondary" href="${marketListingUrl(hashName)}" target="_blank">${escapeHtml(t('btnMarket'))}</a>
          </div>
          <button class="sbh-btn small secondary" id="sbh-modal-close">${escapeHtml(t('modalClose'))}</button>
        </div>`;

      const close = () => {
        document.removeEventListener('keydown', onEsc);
        backdrop.remove();
      };
      const onEsc = (ev) => {
        if (ev.key === 'Escape') close();
      };
      document.addEventListener('keydown', onEsc);

      backdrop.addEventListener('click', (ev) => {
        if (ev.target === backdrop) close();
      });
      modal.querySelector('#sbh-modal-close').addEventListener('click', close);
      modal.querySelector('#sbh-modal-watch').addEventListener('click', () => {
        if (inWatch) {
          state.targets.splice(watchIdx, 1);
          saveState(state);
        } else {
          addToWatchlist(r.id);
        }
        renderWatchManagePanel();
        renderSearch();
        renderTargets();
        renderScanner();
        close();
      });

      backdrop.appendChild(modal);
      document.body.appendChild(backdrop);
    }

    // ---------- Feature 4: Render Scanner with Separated Watchlist vs All-Eligible Lists ----------
    function renderScanner() {
      if (!ui.scannerCard) return;

      const watchScannedIds = state.targets
        .map((x) => String(x.appid))
        .filter((id) => eligibleMap[id] && watchPriceCache[id]?.askChecked);
      const allScannedIds = Object.keys(allScanCache).filter((id) => eligibleMap[id] && allScanCache[id].askChecked);

      if (ui.scopeWatchBtn) {
        ui.scopeWatchBtn.textContent = t('scopeWatch', { count: watchScannedIds.length });
        ui.scopeWatchBtn.classList.toggle('active', scanScope === 'watchlist');
      }
      if (ui.scopeAllBtn) {
        ui.scopeAllBtn.textContent = t('scopeAll', { count: allScannedIds.length });
        ui.scopeAllBtn.classList.toggle('active', scanScope === 'all');
      }
      if (ui.batchSellHintEl) {
        ui.batchSellHintEl.textContent = scanScope === 'all' ? t('batchSellHintAll') : t('batchSellHintWatch');
      }

      const showCard = scannerForcedOpen || watchScannedIds.length > 0 || allScannedIds.length > 0 || state.targets.length > 0;
      if (!showCard) {
        ui.scannerCard.style.display = 'none';
        return;
      }
      ui.scannerCard.style.display = 'block';
      updateViewToggleUi();

      const activeCache = scanScope === 'all' ? allScanCache : watchPriceCache;
      const scannedIds = scanScope === 'all' ? allScannedIds : watchScannedIds;

      if (!scannedIds.length) {
        ui.scanCountEl.textContent = '0';
        ui.scanTbody.innerHTML = '';
        ui.scanGridEl.innerHTML = '';
        return;
      }

      let rows = scannedIds.map((id) => {
        const g = eligibleMap[id];
        const gemCost = Number(g.price) || 0;
        const c = activeCache[id];
        const askEv = evalPriceSide(gemCost, state.sackPrice, c.askUnits, activeCurrency);
        const bidEv = evalPriceSide(gemCost, state.sackPrice, c.bidUnits, activeCurrency);
        return { id, g, gemCost, askEv, bidEv };
      });

      if (scanFilter === 'ask_ok') rows = rows.filter((r) => r.askEv.ratio !== null && r.askEv.ratio <= state.targetRatio + 1e-9);
      if (scanFilter === 'bid_ok') rows = rows.filter((r) => r.bidEv.ratio !== null && r.bidEv.ratio <= state.targetRatio + 1e-9);
      if (scanFilter === 'craftable') rows = rows.filter((r) => !r.g.unavailable);

      rows.sort((a, b) => {
        if (scanSort === 'ask_ratio') return (a.askEv.ratio ?? 999) - (b.askEv.ratio ?? 999);
        if (scanSort === 'bid_ratio') return (a.bidEv.ratio ?? 999) - (b.bidEv.ratio ?? 999);
        if (scanSort === 'gems') return a.gemCost - b.gemCost;
        return getDisplayName(a.g).localeCompare(getDisplayName(b.g));
      });

      ui.scanCountEl.textContent = String(rows.length);

      if (state.viewMode === 'grid') {
        ui.scanGridEl.innerHTML = '';
        const useBid = state.gridMetric === 'bid';

        rows.forEach((r) => {
          const inWatch = state.targets.some((x) => x.appid === r.id);
          const ev = useBid ? r.bidEv : r.askEv;
          const ratioCls = getGridRatioClass(ev.ratio, state.targetRatio);
          const ratioTxt = ev.ratio !== null ? ev.ratio.toFixed(4) : '—';
          const isCd = Boolean(r.g.unavailable);
          const cdStr = getCooldownStr(r.g);
          const owned = getOwnedStats(r.id);

          const tile = document.createElement('div');
          tile.className = `sbh-tile${inWatch ? ' watching' : ''}`;
          tile.title = t('tipFormat', {
            name: getDisplayName(r.g),
            id: r.id,
            gems: r.gemCost,
            cost: r.askEv.packCost.toFixed(2),
            cd: isCd ? (cdStr || t('cdPillCdFull')) : t('cdPillFreeFull'),
            owned: `${owned.total}`,
            askR: r.askEv.ratio !== null ? r.askEv.ratio.toFixed(4) : '—',
            bidR: r.bidEv.ratio !== null ? r.bidEv.ratio.toFixed(4) : '—',
          });

          tile.appendChild(createGameIconEl(r.id));

          const foot = document.createElement('div');
          foot.className = 'sbh-tile-foot';
          foot.innerHTML = `
            <span class="sbh-cd-pill ${isCd ? 'cd' : 'free'}">
              <span class="dot"></span>${escapeHtml(isCd ? t('cdPillCd') : t('cdPillFree'))}
            </span>
            <span class="sbh-ratio-num ${ratioCls}">${ratioTxt}</span>`;
          tile.appendChild(foot);
          tile.addEventListener('click', () => openTileModal(r));
          ui.scanGridEl.appendChild(tile);
        });
        return;
      }

      ui.scanTbody.innerHTML = '';
      rows.slice(0, 150).forEach((r) => {
        const inWatch = state.targets.some((x) => x.appid === r.id);
        const askCls = r.askEv.ratio !== null && r.askEv.ratio <= state.targetRatio + 1e-9 ? 'sbh-ok-txt' : 'sbh-bad-txt';
        const bidCls = r.bidEv.ratio !== null && r.bidEv.ratio <= state.targetRatio + 1e-9 ? 'sbh-ok-txt' : '';
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td class="name">
            <b>${escapeHtml(getDisplayName(r.g))}</b> <span class="sbh-meta">#${r.id}</span>
            ${r.g.unavailable ? ` <span class="sbh-badge amber">${escapeHtml(t('cdPillCd'))}</span>` : ''}
          </td>
          <td>${r.gemCost} / ${r.askEv.packCost.toFixed(2)}</td>
          <td>
            ${r.askEv.buyerUnits !== null ? `${escapeHtml(formatUnits(r.askEv.buyerUnits, activeCurrency))} → ${escapeHtml(formatUnits(r.askEv.netUnits, activeCurrency))}` : '—'}
            <br><span class="${askCls}">${r.askEv.ratio !== null ? r.askEv.ratio.toFixed(4) : '—'}</span>
          </td>
          <td>
            ${r.bidEv.buyerUnits !== null ? `${escapeHtml(formatUnits(r.bidEv.buyerUnits, activeCurrency))} → ${escapeHtml(formatUnits(r.bidEv.netUnits, activeCurrency))}` : '—'}
            <br><span class="${bidCls}">${r.bidEv.ratio !== null ? r.bidEv.ratio.toFixed(4) : '—'}</span>
          </td>
          <td>
            <button class="sbh-btn small ${inWatch ? 'secondary' : ''}" ${inWatch ? 'disabled' : ''}>
              ${escapeHtml(inWatch ? t('watchingBtn') : t('watchAddBtn'))}
            </button>
          </td>`;
        tr.querySelector('button').addEventListener('click', () => {
          addToWatchlist(r.id);
          renderWatchManagePanel();
          renderSearch();
          renderTargets();
          renderScanner();
        });
        ui.scanTbody.appendChild(tr);
      });
    }

    // ---------- Statistics Dashboard: Add / Edit Record Modal ----------
    function openRecordModal(existingRecord = null) {
      return new Promise((resolve) => {
        document.querySelector('.sbh-modal-backdrop')?.remove();
        const isEdit = Boolean(existingRecord);
        const recCurr = existingRecord?.currencyId || activeCurrency;
        const cfg = getCurrencyCfg(recCurr);
        const divisor = Math.pow(10, cfg.decimals);

        const initAppId = existingRecord?.appid || '';
        const initName = existingRecord
          ? (state.lang === 'en' ? (existingRecord.enName || existingRecord.name) : (existingRecord.name || existingRecord.enName))
          : '';
        const initGems = existingRecord ? existingRecord.gemCost : 0;
        const initCostStr = existingRecord && existingRecord.costUnits > 0
          ? (existingRecord.costUnits / divisor).toFixed(cfg.decimals)
          : '';
        const initBuyerStr = existingRecord && existingRecord.buyerUnits > 0
          ? (existingRecord.buyerUnits / divisor).toFixed(cfg.decimals)
          : '';
        const initDateStr = toLocalDateTimeInputValue(existingRecord?.recordedAt || Date.now());
        const initStatus = existingRecord?.status === 'void' ? 'void' : 'confirmed';
        const initNote = existingRecord?.note || '';

        const sortedEligible = !isEdit
          ? [...eligibleList].sort((a, b) => getDisplayName(a).localeCompare(getDisplayName(b)))
          : [];
        const gameOptionsHtml = sortedEligible
          .map((g) => `<option value="${escapeHtml(g.appid)}">${escapeHtml(getDisplayName(g))} (#${escapeHtml(g.appid)} · ${g.price})</option>`)
          .join('');

        const historyItemsHtml = isEdit && Array.isArray(existingRecord.priceHistory) && existingRecord.priceHistory.length > 1
          ? `<div style="margin-top:10px;">
               <div class="sbh-label">${escapeHtml(t('statsPriceHistoryLabel'))}</div>
               <ul class="sbh-history-list">
                 ${existingRecord.priceHistory.map((h) => `
                   <li>
                     <span>${escapeHtml(formatRecordDate(h.at))} · ${escapeHtml(t(`statsReason_${h.reason}`) || h.reason)}</span>
                     <b>${escapeHtml(formatUnits(h.buyerUnits, recCurr))} → ${escapeHtml(formatUnits(h.netUnits, recCurr))}</b>
                   </li>`).join('')}
               </ul>
             </div>`
          : '';

        const backdrop = document.createElement('div');
        backdrop.className = 'sbh-modal-backdrop';
        const modal = document.createElement('div');
        modal.className = 'sbh-modal wide';
        modal.innerHTML = `
          <div style="font-size:15px;font-weight:700;color:#e6edf5;">
            ${escapeHtml(isEdit ? t('statsModalEditTitle', { name: initName || `#${initAppId}` }) : t('statsModalAddTitle'))}
          </div>
          ${!isEdit ? `
            <div style="margin-top:10px;">
              <label class="sbh-label" for="sbh-rec-pick">${escapeHtml(t('statsFieldGamePick'))}</label>
              <select class="sbh-select" id="sbh-rec-pick">
                <option value="">${escapeHtml(t('statsFieldGamePickNone'))}</option>
                ${gameOptionsHtml}
              </select>
            </div>` : ''}
          <div class="sbh-grid" style="margin-top:10px;">
            <div>
              <label class="sbh-label" for="sbh-rec-appid">${escapeHtml(t('statsFieldAppId'))}</label>
              <input class="sbh-input" id="sbh-rec-appid" type="text" value="${escapeHtml(initAppId)}" placeholder="1451940" />
            </div>
            <div>
              <label class="sbh-label" for="sbh-rec-name">${escapeHtml(t('statsFieldGameName'))}</label>
              <input class="sbh-input" id="sbh-rec-name" type="text" value="${escapeHtml(initName)}" />
            </div>
          </div>
          <div class="sbh-grid" style="margin-top:10px;">
            <div>
              <label class="sbh-label" for="sbh-rec-date">${escapeHtml(t('statsFieldDate'))}</label>
              <input class="sbh-input" id="sbh-rec-date" type="datetime-local" value="${escapeHtml(initDateStr)}" />
            </div>
            <div>
              <label class="sbh-label" for="sbh-rec-status">${escapeHtml(t('statsFieldStatus'))}</label>
              <select class="sbh-select" id="sbh-rec-status">
                <option value="confirmed" ${initStatus === 'confirmed' ? 'selected' : ''}>${escapeHtml(t('statsStatusConfirmed'))}</option>
                <option value="void" ${initStatus === 'void' ? 'selected' : ''}>${escapeHtml(t('statsStatusVoid'))}</option>
              </select>
            </div>
          </div>
          <div class="sbh-grid" style="margin-top:10px;">
            <div>
              <label class="sbh-label" for="sbh-rec-gems">${escapeHtml(t('statsFieldGems'))}</label>
              <input class="sbh-input" id="sbh-rec-gems" type="number" step="1" min="0" value="${initGems || ''}" />
            </div>
            <div>
              <label class="sbh-label" for="sbh-rec-cost">${escapeHtml(t('statsFieldCost', { symbol: cfg.symbol }))}</label>
              <input class="sbh-input" id="sbh-rec-cost" type="number" step="0.01" min="0" value="${escapeHtml(initCostStr)}" />
            </div>
          </div>
          <div class="sbh-grid" style="margin-top:10px;">
            <div>
              <label class="sbh-label" for="sbh-rec-buyer">${escapeHtml(t('statsFieldBuyer', { symbol: cfg.symbol }))}</label>
              <input class="sbh-input" id="sbh-rec-buyer" type="number" step="0.01" min="0.03" value="${escapeHtml(initBuyerStr)}" />
            </div>
            <div>
              <label class="sbh-label" for="sbh-rec-ratio">${escapeHtml(t('statsFieldRatio'))}</label>
              <input class="sbh-input" id="sbh-rec-ratio" type="number" step="0.005" min="0.01" />
            </div>
          </div>
          <div class="sbh-item-card" style="margin-top:10px;">
            <div class="sbh-row" style="justify-content:space-between;">
              <span class="sbh-meta" style="margin:0;">${escapeHtml(t('customPreviewNetRow'))}</span>
              <b id="sbh-rec-preview-net" style="font-size:13px;">—</b>
            </div>
            <div class="sbh-row" style="justify-content:space-between;margin-top:5px;">
              <span class="sbh-meta" style="margin:0;">${escapeHtml(t('customPreviewRatioRow'))}</span>
              <b id="sbh-rec-preview-ratio" style="font-size:13px;">—</b>
            </div>
          </div>
          <div style="margin-top:10px;">
            <label class="sbh-label" for="sbh-rec-note">${escapeHtml(t('statsFieldNote'))}</label>
            <input class="sbh-input" id="sbh-rec-note" type="text" value="${escapeHtml(initNote)}" placeholder="${escapeHtml(t('statsFieldNotePlaceholder'))}" />
          </div>
          ${historyItemsHtml}
          <div class="sbh-action-msg err" id="sbh-rec-err" style="display:none;"></div>
          <div class="sbh-row" style="justify-content:flex-end;margin-top:14px;">
            <button class="sbh-btn small secondary" type="button" id="sbh-rec-cancel">${escapeHtml(t('confirmCancel'))}</button>
            <button class="sbh-btn small" type="button" id="sbh-rec-save">${escapeHtml(t('statsSaveBtn'))}</button>
          </div>`;

        const pickEl = modal.querySelector('#sbh-rec-pick');
        const appIdEl = modal.querySelector('#sbh-rec-appid');
        const nameEl = modal.querySelector('#sbh-rec-name');
        const dateEl = modal.querySelector('#sbh-rec-date');
        const statusEl = modal.querySelector('#sbh-rec-status');
        const gemsEl = modal.querySelector('#sbh-rec-gems');
        const costEl = modal.querySelector('#sbh-rec-cost');
        const buyerEl = modal.querySelector('#sbh-rec-buyer');
        const ratioEl = modal.querySelector('#sbh-rec-ratio');
        const previewNetEl = modal.querySelector('#sbh-rec-preview-net');
        const previewRatioEl = modal.querySelector('#sbh-rec-preview-ratio');
        const noteEl = modal.querySelector('#sbh-rec-note');
        const errEl = modal.querySelector('#sbh-rec-err');

        let resolvedBuyerUnits = existingRecord?.buyerUnits || 0;
        let resolvedNetUnits = existingRecord?.netUnits || 0;

        const getEffectiveCostUnits = () => {
          const explicit = parsePriceToMinorUnits(costEl.value, recCurr);
          if (explicit !== null && explicit >= 0 && costEl.value.trim() !== '') return explicit;
          const gems = Math.max(0, Math.round(Number(gemsEl.value) || 0));
          const sack = existingRecord?.sackPrice || state.sackPrice || 0;
          if (gems > 0 && sack > 0) return Math.round(((gems / 1000) * sack) * divisor);
          return 0;
        };

        const renderPreview = (buyerUnits, netUnits) => {
          resolvedBuyerUnits = buyerUnits || 0;
          resolvedNetUnits = netUnits || 0;
          if (!buyerUnits || !netUnits) {
            previewNetEl.textContent = '—';
            previewRatioEl.textContent = '—';
            previewRatioEl.className = '';
            return null;
          }
          const costUnits = getEffectiveCostUnits();
          const ratio = costUnits > 0 && netUnits > 0 ? costUnits / netUnits : null;
          previewNetEl.textContent = `${formatUnits(buyerUnits, recCurr)} → ${formatUnits(netUnits, recCurr)}`;
          if (ratio !== null) {
            previewRatioEl.textContent = `${ratio.toFixed(4)} / ${state.targetRatio.toFixed(2)}`;
            previewRatioEl.className = ratio <= state.targetRatio + 1e-9 ? 'sbh-ok-txt' : 'sbh-bad-txt';
          } else {
            previewRatioEl.textContent = `— / ${state.targetRatio.toFixed(2)}`;
            previewRatioEl.className = '';
          }
          return ratio;
        };

        const syncFromBuyer = () => {
          const desired = parsePriceToMinorUnits(buyerEl.value, recCurr);
          if (!desired || desired < 3) {
            if (document.activeElement !== ratioEl) ratioEl.value = '';
            renderPreview(0, 0);
            return;
          }
          const netUnits = sellerReceivesFromBuyerPays(desired);
          const actualBuyer = buyerPaysForSellerReceives(netUnits);
          const ratio = renderPreview(actualBuyer, netUnits);
          if (document.activeElement !== ratioEl) {
            ratioEl.value = ratio !== null ? ratio.toFixed(4) : '';
          }
        };

        const syncFromRatio = () => {
          const costUnits = getEffectiveCostUnits();
          const r = parseFloat(ratioEl.value);
          if (!costUnits || !Number.isFinite(r) || r <= 0) {
            renderPreview(0, 0);
            return;
          }
          const netUnits = Math.max(1, Math.ceil(costUnits / r - 1e-9));
          const actualBuyer = buyerPaysForSellerReceives(netUnits);
          if (document.activeElement !== buyerEl) {
            buyerEl.value = (actualBuyer / divisor).toFixed(cfg.decimals);
          }
          renderPreview(actualBuyer, netUnits);
        };

        pickEl?.addEventListener('change', () => {
          const g = eligibleMap[pickEl.value];
          if (!g) return;
          appIdEl.value = String(g.appid);
          nameEl.value = getDisplayName(g);
          gemsEl.value = String(Number(g.price) || 0);
          const estCost = ((Number(g.price) || 0) / 1000) * (state.sackPrice || 0);
          costEl.value = estCost > 0 ? estCost.toFixed(cfg.decimals) : '';
          syncFromBuyer();
        });

        gemsEl.addEventListener('input', () => {
          const gems = Math.max(0, Math.round(Number(gemsEl.value) || 0));
          const sack = existingRecord?.sackPrice || state.sackPrice || 0;
          if (gems > 0 && sack > 0) {
            costEl.value = (((gems / 1000) * sack)).toFixed(cfg.decimals);
          }
          syncFromBuyer();
        });
        costEl.addEventListener('input', syncFromBuyer);
        buyerEl.addEventListener('input', syncFromBuyer);
        ratioEl.addEventListener('input', syncFromRatio);

        const finish = (val) => {
          document.removeEventListener('keydown', onKey);
          backdrop.remove();
          resolve(val);
        };
        const onKey = (ev) => {
          if (ev.key === 'Escape') finish(null);
        };
        document.addEventListener('keydown', onKey);
        backdrop.addEventListener('click', (ev) => {
          if (ev.target === backdrop) finish(null);
        });
        modal.querySelector('#sbh-rec-cancel').addEventListener('click', () => finish(null));

        modal.querySelector('#sbh-rec-save').addEventListener('click', () => {
          const appid = appIdEl.value.trim();
          const g = appid ? eligibleMap[appid] : null;
          const rawName = nameEl.value.trim();
          if ((!appid && !rawName) || !resolvedNetUnits || resolvedNetUnits <= 0) {
            errEl.textContent = t('statsMissingGameOrPrice');
            errEl.style.display = 'block';
            return;
          }
          const parsedTs = dateEl.value ? new Date(dateEl.value).getTime() : Date.now();
          const recordedAt = Number.isFinite(parsedTs) && parsedTs > 0 ? parsedTs : Date.now();
          const gems = Math.max(0, Math.round(Number(gemsEl.value) || 0));
          const costUnits = getEffectiveCostUnits();
          const payload = {
            appid,
            name: g?.name || rawName || `#${appid}`,
            enName: g?.enName || rawName || `#${appid}`,
            marketHashName: existingRecord?.marketHashName || (appid ? resolveHashInfo(appid, eligibleMap, state, discoveredHashes).hashName : ''),
            currencyId: recCurr,
            gemCost: gems,
            sackPrice: existingRecord?.sackPrice || state.sackPrice || 0,
            costUnits,
            buyerUnits: resolvedBuyerUnits,
            netUnits: resolvedNetUnits,
            mode: existingRecord?.mode || 'manual',
            status: statusEl.value === 'void' ? 'void' : 'confirmed',
            recordedAt,
            note: noteEl.value.trim(),
          };
          finish(payload);
        });

        backdrop.appendChild(modal);
        document.body.appendChild(backdrop);
        syncFromBuyer();
        if (isEdit) buyerEl.focus();
      });
    }

    // ---------- Statistics Dashboard: Inline SVG Trend Chart ----------
    function renderStatsChartHtml(buckets, currencyId) {
      if (!buckets.length) {
        return `<div class="sbh-meta" style="margin-top:8px;">${escapeHtml(t('statsChartEmpty'))}</div>`;
      }

      const W = 860;
      const H = 185;
      const padL = 60;
      const padR = 14;
      const padT = 14;
      const padB = 26;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;

      const maxVal = Math.max(
        1,
        ...buckets.map((b) => Math.max(b.netUnits, b.costUnits))
      );

      const gridLines = [0, 0.5, 1].map((frac) => {
        const y = padT + plotH - frac * plotH;
        const valUnits = Math.round(maxVal * frac);
        return `
          <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#243347" stroke-dasharray="3 3" stroke-width="1" />
          <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" fill="#7f97b2" font-size="11" text-anchor="end">${escapeHtml(formatUnits(valUnits, currencyId))}</text>`;
      }).join('');

      const slotW = plotW / buckets.length;
      const barGroupW = Math.min(34, Math.max(6, slotW * 0.72));
      const singleBarW = Math.max(2.5, (barGroupW - 2) / 2);
      const labelStep = Math.max(1, Math.ceil(buckets.length / 10));

      const barsHtml = buckets.map((b, i) => {
        const cx = padL + i * slotW + slotW / 2;
        const netH = b.netUnits > 0 ? Math.max(2, (b.netUnits / maxVal) * plotH) : 0;
        const costH = b.costUnits > 0 ? Math.max(2, (b.costUnits / maxVal) * plotH) : 0;
        const costX = cx - barGroupW / 2;
        const netX = costX + singleBarW + 2;
        const costY = padT + plotH - costH;
        const netY = padT + plotH - netH;
        const profitUnits = b.costUnits > 0 ? b.netUnits - b.costUnits : null;
        const ratioStr = b.costUnits > 0 && b.netUnits > 0 ? (b.costUnits / b.netUnits).toFixed(4) : '—';
        const tip = t('statsChartBucketDetail', {
          label: b.key,
          count: b.count,
          net: formatUnits(b.netUnits, currencyId),
          cost: formatUnits(b.costUnits, currencyId),
          profit: profitUnits !== null ? formatSignedUnits(profitUnits, currencyId) : '—',
          ratio: ratioStr,
        });
        const isSelected = statsState.selectedBucketKey === b.key;
        const showLabel = i % labelStep === 0 || i === buckets.length - 1;
        return `
          <g class="sbh-chart-bar" data-bucket="${escapeHtml(b.key)}">
            <title>${escapeHtml(tip)}</title>
            <rect x="${(padL + i * slotW).toFixed(1)}" y="${padT}" width="${slotW.toFixed(1)}" height="${plotH}" fill="${isSelected ? 'rgba(26,159,255,0.10)' : 'transparent'}" rx="3" />
            ${costH > 0 ? `<rect x="${costX.toFixed(1)}" y="${costY.toFixed(1)}" width="${singleBarW.toFixed(1)}" height="${costH.toFixed(1)}" fill="#64748b" rx="2" />` : ''}
            ${netH > 0 ? `<rect x="${netX.toFixed(1)}" y="${netY.toFixed(1)}" width="${singleBarW.toFixed(1)}" height="${netH.toFixed(1)}" fill="${isSelected ? '#4ade80' : '#1a9fff'}" rx="2" />` : ''}
            ${showLabel ? `<text x="${cx.toFixed(1)}" y="${H - 7}" fill="#8da4be" font-size="10.5" text-anchor="middle">${escapeHtml(b.label)}</text>` : ''}
          </g>`;
      }).join('');

      return `
        <div class="sbh-chart-wrap">
          <svg class="sbh-chart-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${escapeHtml(t('statsChartTitle'))}">
            ${gridLines}
            ${barsHtml}
          </svg>
          <div class="sbh-chart-detail" id="sbh-stats-chart-detail">${escapeHtml(t('statsChartHoverHint'))}</div>
        </div>`;
    }

    // ---------- Statistics Dashboard Renderer (Preserves Search Input Focus) ----------
    function renderStatsDynamicBody() {
      const statsBody = ui.statsDynamicEl;
      if (!statsBody) return;

      const allRecords = ledgerStore.getAll();
      const currenciesPresent = Array.from(new Set(allRecords.map((r) => Number(r.currencyId)))).filter((c) => CURRENCIES[c]);
      const displayCurrency = statsState.currencyFilter !== null && currenciesPresent.includes(statsState.currencyFilter)
        ? statsState.currencyFilter
        : (currenciesPresent.includes(activeCurrency) ? activeCurrency : (currenciesPresent[0] || activeCurrency));

      if (ui.statsCurrWrap && ui.statsCurrSelect) {
        if (currenciesPresent.length > 1) {
          ui.statsCurrWrap.style.display = 'inline-flex';
          ui.statsCurrSelect.innerHTML = currenciesPresent
            .map((cid) => `<option value="${cid}" ${cid === displayCurrency ? 'selected' : ''}>${escapeHtml(formatCurrencyLabel(cid, state.lang))}</option>`)
            .join('');
        } else {
          ui.statsCurrWrap.style.display = 'none';
        }
      }

      if (ui.statsBannerEl) {
        if (statsState.bannerMsg) {
          ui.statsBannerEl.className = `sbh-action-msg ${statsState.bannerMsg.cls}`;
          ui.statsBannerEl.textContent = t(statsState.bannerMsg.key, statsState.bannerMsg.params);
          ui.statsBannerEl.style.display = 'block';
        } else {
          ui.statsBannerEl.style.display = 'none';
        }
      }

      // Period records for KPIs, Trend Chart, and Game Breakdown (strictly confirmed/non-void in chosen currency)
      const periodConfirmed = ledgerStore.query({
        period: statsState.period,
        customFrom: statsState.customFrom,
        customTo: statsState.customTo,
        status: 'confirmed',
        currencyId: currenciesPresent.length > 1 ? displayCurrency : null,
      });

      // Filtered records for the Ledger Table (respects status filter + search box)
      const ledgerFiltered = ledgerStore.query({
        period: statsState.period,
        customFrom: statsState.customFrom,
        customTo: statsState.customTo,
        status: statsState.statusFilter,
        currencyId: currenciesPresent.length > 1 ? displayCurrency : null,
        search: statsState.search,
      });

      const kpis = ledgerStore.computeKpis(periodConfirmed);
      const buckets = ledgerStore.aggregateBuckets(periodConfirmed, statsState.period, statsState.customFrom, statsState.customTo);
      const games = ledgerStore.aggregateByGame(periodConfirmed);

      games.sort((a, b) => {
        if (statsState.gameSort === 'net') return b.totalNetUnits - a.totalNetUnits;
        if (statsState.gameSort === 'count') return b.count - a.count || b.totalNetUnits - a.totalNetUnits;
        if (statsState.gameSort === 'ratio') return (a.weightedRatio ?? 999) - (b.weightedRatio ?? 999);
        return (b.profitUnits ?? -999999999) - (a.profitUnits ?? -999999999);
      });

      const ratioCls = getGridRatioClass(kpis.weightedRatio, state.targetRatio);
      const profitSubText = kpis.profitUnits !== null
        ? t('statsKpiProfitSub', {
          profit: formatSignedUnits(kpis.profitUnits, displayCurrency),
          pct: `${kpis.profitPct >= 0 ? '+' : ''}${kpis.profitPct.toFixed(1)}%`,
        })
        : t('statsKpiProfitNoCost');

      const modeParts = ['ask', 'bid', 'custom', 'manual']
        .filter((m) => (kpis.modeCounts[m] || 0) > 0)
        .map((m) => `${t(`statsMode_${m}`)} ${kpis.modeCounts[m]}`)
        .join(' · ') || '—';

      const gamesRowsHtml = games.map((g) => {
        const gObj = g.appid ? eligibleMap[g.appid] : null;
        const gName = gObj ? getDisplayName(gObj) : (state.lang === 'en' ? (g.enName || g.name) : (g.name || g.enName));
        const rCls = getGridRatioClass(g.weightedRatio, state.targetRatio);
        const profitHtml = g.profitUnits !== null
          ? `<span class="${g.profitUnits >= 0 ? 'sbh-ok-txt' : 'sbh-bad-txt'}">${escapeHtml(formatSignedUnits(g.profitUnits, displayCurrency))}</span>`
          : '—';
        return `
          <tr>
            <td class="name"><b>${escapeHtml(gName)}</b> ${g.appid ? `<span class="sbh-meta">#${escapeHtml(g.appid)}</span>` : ''}</td>
            <td>${g.count}</td>
            <td>${g.totalGems > 0 ? g.totalGems.toLocaleString() : '—'} / ${g.totalCostUnits > 0 ? escapeHtml(formatUnits(g.totalCostUnits, displayCurrency)) : '—'}</td>
            <td><b>${escapeHtml(formatUnits(g.totalNetUnits, displayCurrency))}</b></td>
            <td><span class="sbh-ratio-num ${rCls}">${g.weightedRatio !== null ? g.weightedRatio.toFixed(4) : '—'}</span></td>
            <td>${profitHtml}</td>
          </tr>`;
      }).join('');

      statsBody.innerHTML = `
        <div class="sbh-kpi-grid">
          <div class="sbh-kpi-card">
            <span class="sbh-label">${escapeHtml(t('statsKpiNet'))}</span>
            <span class="sbh-kpi-val blue">${escapeHtml(formatUnits(kpis.totalNetUnits, displayCurrency))}</span>
            <span class="sbh-meta" style="margin:0;">${escapeHtml(t('statsKpiNetSub', {
              buyer: formatUnits(kpis.totalBuyerUnits, displayCurrency),
              fee: formatUnits(kpis.totalFeeUnits, displayCurrency),
            }))}</span>
          </div>
          <div class="sbh-kpi-card">
            <span class="sbh-label">${escapeHtml(t('statsKpiCost'))}</span>
            <span class="sbh-kpi-val">${escapeHtml(formatUnits(kpis.totalCostUnits, displayCurrency))}</span>
            <span class="sbh-meta" style="margin:0;">${escapeHtml(t('statsKpiCostSub', { gems: kpis.totalGems.toLocaleString() }))}</span>
          </div>
          <div class="sbh-kpi-card">
            <span class="sbh-label">${escapeHtml(t('statsKpiRatio'))}</span>
            <span class="sbh-kpi-val ${ratioCls}">${kpis.weightedRatio !== null ? kpis.weightedRatio.toFixed(4) : '—'}</span>
            <span class="sbh-meta" style="margin:0;">${escapeHtml(profitSubText)}</span>
          </div>
          <div class="sbh-kpi-card">
            <span class="sbh-label">${escapeHtml(t('statsKpiCount'))}</span>
            <span class="sbh-kpi-val">${kpis.count}</span>
            <span class="sbh-meta" style="margin:0;">${escapeHtml(t('statsKpiCountSub', {
              avg: kpis.avgNetUnits !== null ? formatUnits(kpis.avgNetUnits, displayCurrency) : '—',
              modes: modeParts,
            }))}</span>
          </div>
        </div>

        <div class="sbh-card">
          <div class="sbh-row" style="justify-content:space-between;">
            <b>${escapeHtml(t('statsChartTitle'))}</b>
            <div class="sbh-meta" style="margin:0;">
              <span class="sbh-legend-dot" style="background:#1a9fff;"></span>${escapeHtml(t('statsChartLegendNet'))} &nbsp;
              <span class="sbh-legend-dot" style="background:#64748b;"></span>${escapeHtml(t('statsChartLegendCost'))}
            </div>
          </div>
          ${renderStatsChartHtml(buckets, displayCurrency)}
        </div>

        <div class="sbh-card">
          <details id="sbh-stats-games-details" ${statsState.gamesOpen ? 'open' : ''}>
            <summary>
              <span class="sbh-summary-bar">
                <span>${escapeHtml(t('statsGamesTitle', { count: games.length }))}</span>
              </span>
            </summary>
            ${games.length ? `
              <div class="sbh-row" style="margin-top:8px;" id="sbh-stats-game-sorts">
                <span class="sbh-meta" style="margin:0;">${escapeHtml(t('sortLabel'))}</span>
                <button class="sbh-btn small secondary ${statsState.gameSort === 'profit' ? 'active' : ''}" data-gsort="profit">${escapeHtml(t('statsGamesSortProfit'))}</button>
                <button class="sbh-btn small secondary ${statsState.gameSort === 'net' ? 'active' : ''}" data-gsort="net">${escapeHtml(t('statsGamesSortNet'))}</button>
                <button class="sbh-btn small secondary ${statsState.gameSort === 'count' ? 'active' : ''}" data-gsort="count">${escapeHtml(t('statsGamesSortCount'))}</button>
                <button class="sbh-btn small secondary ${statsState.gameSort === 'ratio' ? 'active' : ''}" data-gsort="ratio">${escapeHtml(t('statsGamesSortRatio'))}</button>
              </div>
              <div class="sbh-table-wrap">
                <table class="sbh-tbl">
                  <thead>
                    <tr>
                      <th>${escapeHtml(t('statsThGame'))}</th>
                      <th>${escapeHtml(t('statsThCount'))}</th>
                      <th>${escapeHtml(t('statsThGemsCost'))}</th>
                      <th>${escapeHtml(t('statsThNet'))}</th>
                      <th>${escapeHtml(t('statsThRatio'))}</th>
                      <th>${escapeHtml(t('statsThProfit'))}</th>
                    </tr>
                  </thead>
                  <tbody>${gamesRowsHtml}</tbody>
                </table>
              </div>` : `<div class="sbh-meta" style="margin-top:8px;">${escapeHtml(t('statsChartEmpty'))}</div>`}
          </details>
        </div>`;

      // Bind interactive chart hover/click detail
      const bucketByKey = new Map(buckets.map((b) => [b.key, b]));
      const detailEl = statsBody.querySelector('#sbh-stats-chart-detail');
      const showBucketDetail = (key) => {
        const b = bucketByKey.get(key);
        if (!b || !detailEl) return;
        const profitUnits = b.costUnits > 0 ? b.netUnits - b.costUnits : null;
        const ratioStr = b.costUnits > 0 && b.netUnits > 0 ? (b.costUnits / b.netUnits).toFixed(4) : '—';
        detailEl.textContent = t('statsChartBucketDetail', {
          label: b.key,
          count: b.count,
          net: formatUnits(b.netUnits, displayCurrency),
          cost: formatUnits(b.costUnits, displayCurrency),
          profit: profitUnits !== null ? formatSignedUnits(profitUnits, displayCurrency) : '—',
          ratio: ratioStr,
        });
      };
      if (statsState.selectedBucketKey && bucketByKey.has(statsState.selectedBucketKey)) {
        showBucketDetail(statsState.selectedBucketKey);
      }
      statsBody.querySelectorAll('.sbh-chart-bar').forEach((gEl) => {
        const key = gEl.dataset.bucket;
        gEl.addEventListener('mouseenter', () => showBucketDetail(key));
        gEl.addEventListener('click', () => {
          statsState.selectedBucketKey = statsState.selectedBucketKey === key ? null : key;
          renderStatsDynamicBody();
        });
      });

      const gamesDetails = statsBody.querySelector('#sbh-stats-games-details');
      gamesDetails?.addEventListener('toggle', () => {
        statsState.gamesOpen = gamesDetails.open;
      });
      statsBody.querySelectorAll('#sbh-stats-game-sorts button').forEach((btn) => {
        btn.addEventListener('click', () => {
          statsState.gameSort = btn.dataset.gsort || 'profit';
          renderStatsDynamicBody();
        });
      });

      // Render Ledger Table rows separately so the search input above never loses focus
      if (ui.statsLedgerTitleEl) {
        ui.statsLedgerTitleEl.textContent = t('statsLedgerTitle', { shown: ledgerFiltered.length, total: allRecords.length });
      }
      if (ui.statsLedgerTbody) {
        if (!ledgerFiltered.length) {
          ui.statsLedgerTbody.innerHTML = `<tr><td colspan="8" class="sbh-meta" style="text-align:center;padding:16px;">${escapeHtml(t('statsLedgerEmpty'))}</td></tr>`;
          return;
        }
        ui.statsLedgerTbody.innerHTML = '';
        ledgerFiltered.slice(0, 300).forEach((rec) => {
          const gObj = rec.appid ? eligibleMap[rec.appid] : null;
          const rName = gObj ? getDisplayName(gObj) : (state.lang === 'en' ? (rec.enName || rec.name) : (rec.name || rec.enName));
          const ratio = rec.costUnits > 0 && rec.netUnits > 0 ? rec.costUnits / rec.netUnits : null;
          const rCls = getGridRatioClass(ratio, state.targetRatio);
          const isVoid = rec.status === 'void';
          const statusBadge = isVoid
            ? `<span class="sbh-badge muted">${escapeHtml(t('statsStatusVoid'))}</span>`
            : `<span class="sbh-badge ok">${escapeHtml(t('statsStatusConfirmed'))}</span>`;
          const modeLabel = t(`statsMode_${rec.mode}`) || rec.mode;
          const editCountTag = Array.isArray(rec.priceHistory) && rec.priceHistory.length > 1
            ? ` <span class="sbh-badge amber">×${rec.priceHistory.length}</span>`
            : '';

          const tr = document.createElement('tr');
          if (isVoid) tr.style.opacity = '0.58';
          tr.innerHTML = `
            <td><span class="sbh-meta" style="margin:0;">${escapeHtml(formatRecordDate(rec.recordedAt))}</span></td>
            <td class="name">
              <b>${escapeHtml(rName)}</b> ${rec.appid ? `<span class="sbh-meta">#${escapeHtml(rec.appid)}</span>` : ''}
              ${rec.note ? `<span class="sbh-ledger-note">${escapeHtml(rec.note)}</span>` : ''}
            </td>
            <td><span class="sbh-badge info">${escapeHtml(modeLabel)}</span></td>
            <td>${rec.gemCost > 0 ? rec.gemCost.toLocaleString() : '—'} / ${rec.costUnits > 0 ? escapeHtml(formatUnits(rec.costUnits, rec.currencyId)) : '—'}</td>
            <td>${escapeHtml(formatUnits(rec.buyerUnits, rec.currencyId))} → <b>${escapeHtml(formatUnits(rec.netUnits, rec.currencyId))}</b>${editCountTag}</td>
            <td><span class="sbh-ratio-num ${rCls}">${ratio !== null ? ratio.toFixed(4) : '—'}</span></td>
            <td>${statusBadge}</td>
            <td>
              <div class="sbh-row" style="gap:4px;flex-wrap:nowrap;">
                <button class="sbh-btn small secondary" type="button" data-rec-edit="${escapeHtml(rec.id)}">${escapeHtml(t('statsEditBtn'))}</button>
                <button class="sbh-btn small danger" type="button" data-rec-del="${escapeHtml(rec.id)}">${escapeHtml(t('statsDeleteBtn'))}</button>
              </div>
            </td>`;

          tr.querySelector('[data-rec-edit]').addEventListener('click', async () => {
            const updated = await openRecordModal(rec);
            if (!updated) return;
            ledgerStore.updateRecord(rec.id, updated, 'edit');
            statsState.bannerMsg = { cls: 'ok', key: 'statsRecordUpdated', params: null };
            renderStatsDynamicBody();
          });

          tr.querySelector('[data-rec-del]').addEventListener('click', async () => {
            const ok = await openConfirmModal({
              title: t('statsDeleteConfirmTitle'),
              warnings: [t('statsDeleteConfirmWarn', { name: rName, net: formatUnits(rec.netUnits, rec.currencyId) })],
              confirmLabel: t('statsDeleteConfirmBtn'),
              confirmClass: 'danger',
            });
            if (!ok) return;
            ledgerStore.deleteRecord(rec.id);
            statsState.bannerMsg = { cls: 'info', key: 'statsRecordDeleted', params: null };
            renderStatsDynamicBody();
          });

          ui.statsLedgerTbody.appendChild(tr);
        });
      }
    }

    function renderStatsPage() {
      const container = ui.statsPageEl;
      if (!container) return;

      container.innerHTML = `
        <div class="sbh-card">
          <div class="sbh-row" style="justify-content:space-between;align-items:flex-start;">
            <div>
              <div class="sbh-row" style="gap:8px;">
                <h2 class="sbh-title" style="font-size:17px;">${escapeHtml(t('statsTitle'))}</h2>
                <span class="sbh-badge info">${escapeHtml(t('statsBasisBadge'))}</span>
              </div>
              <div class="sbh-meta">${escapeHtml(t('statsHint'))}</div>
            </div>
            <div class="sbh-row">
              <button class="sbh-btn small" type="button" id="sbh-stats-add">${escapeHtml(t('statsAddBtn'))}</button>
              <button class="sbh-btn small secondary" type="button" id="sbh-stats-export">${escapeHtml(t('statsExportBtn'))}</button>
              <button class="sbh-btn small secondary" type="button" id="sbh-stats-import-btn">${escapeHtml(t('statsImportBtn'))}</button>
              <input type="file" id="sbh-stats-import-file" accept=".json,application/json" style="display:none;" />
            </div>
          </div>

          <div class="sbh-watch-toolbar" style="margin-top:10px;">
            <div class="sbh-row" id="sbh-stats-periods">
              <button class="sbh-btn small secondary ${statsState.period === 'today' ? 'active' : ''}" data-period="today">${escapeHtml(t('statsPeriodToday'))}</button>
              <button class="sbh-btn small secondary ${statsState.period === '7d' ? 'active' : ''}" data-period="7d">${escapeHtml(t('statsPeriod7d'))}</button>
              <button class="sbh-btn small secondary ${statsState.period === '30d' ? 'active' : ''}" data-period="30d">${escapeHtml(t('statsPeriod30d'))}</button>
              <button class="sbh-btn small secondary ${statsState.period === 'month' ? 'active' : ''}" data-period="month">${escapeHtml(t('statsPeriodMonth'))}</button>
              <button class="sbh-btn small secondary ${statsState.period === 'all' ? 'active' : ''}" data-period="all">${escapeHtml(t('statsPeriodAll'))}</button>
              <button class="sbh-btn small secondary ${statsState.period === 'custom' ? 'active' : ''}" data-period="custom">${escapeHtml(t('statsPeriodCustom'))}</button>
            </div>
            <div class="sbh-row" id="sbh-stats-curr-wrap" style="display:none;">
              <span class="sbh-meta" style="margin:0;">${escapeHtml(t('statsCurrencyLabel'))}</span>
              <select class="sbh-select sbh-watch-sort" id="sbh-stats-curr-select"></select>
            </div>
          </div>

          <div class="sbh-row" id="sbh-stats-custom-dates" style="margin-top:8px;display:${statsState.period === 'custom' ? 'flex' : 'none'};">
            <label class="sbh-meta" style="margin:0;display:inline-flex;align-items:center;gap:6px;">
              ${escapeHtml(t('statsDateFrom'))}
              <input class="sbh-input sbh-stats-date" id="sbh-stats-from" type="date" value="${escapeHtml(statsState.customFrom)}" />
            </label>
            <label class="sbh-meta" style="margin:0;display:inline-flex;align-items:center;gap:6px;">
              ${escapeHtml(t('statsDateTo'))}
              <input class="sbh-input sbh-stats-date" id="sbh-stats-to" type="date" value="${escapeHtml(statsState.customTo)}" />
            </label>
          </div>
          <div id="sbh-stats-banner" style="display:none;"></div>
        </div>

        <div id="sbh-stats-dynamic"></div>

        <div class="sbh-card">
          <div class="sbh-row" style="justify-content:space-between;">
            <b id="sbh-stats-ledger-title"></b>
            <div class="sbh-row">
              <div class="sbh-row" id="sbh-stats-status-filters">
                <button class="sbh-btn small secondary ${statsState.statusFilter === 'confirmed' ? 'active' : ''}" data-sfilter="confirmed">${escapeHtml(t('statsStatusConfirmed'))}</button>
                <button class="sbh-btn small secondary ${statsState.statusFilter === 'all' ? 'active' : ''}" data-sfilter="all">${escapeHtml(t('statsStatusAll'))}</button>
                <button class="sbh-btn small secondary ${statsState.statusFilter === 'void' ? 'active' : ''}" data-sfilter="void">${escapeHtml(t('statsStatusVoid'))}</button>
              </div>
              <input class="sbh-input sbh-watch-search" id="sbh-stats-search" type="text" placeholder="${escapeHtml(t('statsSearchPlaceholder'))}" value="${escapeHtml(statsState.search)}" />
            </div>
          </div>
          <div class="sbh-table-wrap">
            <table class="sbh-tbl">
              <thead>
                <tr>
                  <th>${escapeHtml(t('statsThDate'))}</th>
                  <th>${escapeHtml(t('statsThGame'))}</th>
                  <th>${escapeHtml(t('statsThMode'))}</th>
                  <th>${escapeHtml(t('statsThGemsCost'))}</th>
                  <th>${escapeHtml(t('statsThPrice'))}</th>
                  <th>${escapeHtml(t('statsThRatio'))}</th>
                  <th>${escapeHtml(t('statsThStatus'))}</th>
                  <th>${escapeHtml(t('statsThActions'))}</th>
                </tr>
              </thead>
              <tbody id="sbh-stats-ledger-tbody"></tbody>
            </table>
          </div>
        </div>`;

      ui.statsDynamicEl = container.querySelector('#sbh-stats-dynamic');
      ui.statsBannerEl = container.querySelector('#sbh-stats-banner');
      ui.statsCurrWrap = container.querySelector('#sbh-stats-curr-wrap');
      ui.statsCurrSelect = container.querySelector('#sbh-stats-curr-select');
      ui.statsCustomDatesEl = container.querySelector('#sbh-stats-custom-dates');
      ui.statsLedgerTitleEl = container.querySelector('#sbh-stats-ledger-title');
      ui.statsLedgerTbody = container.querySelector('#sbh-stats-ledger-tbody');

      container.querySelector('#sbh-stats-add').addEventListener('click', async () => {
        const created = await openRecordModal(null);
        if (!created) return;
        ledgerStore.addRecord(created, { dedupeByAssetId: false });
        statsState.bannerMsg = { cls: 'ok', key: 'statsRecordAdded', params: null };
        renderStatsDynamicBody();
      });

      container.querySelector('#sbh-stats-export').addEventListener('click', () => {
        const payload = ledgerStore.exportPayload();
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `steam-booster-income-${toLocalDateStr(Date.now())}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        statsState.bannerMsg = { cls: 'ok', key: 'statsExportOk', params: { count: payload.recordCount } };
        renderStatsDynamicBody();
      });

      const importFileEl = container.querySelector('#sbh-stats-import-file');
      container.querySelector('#sbh-stats-import-btn').addEventListener('click', () => importFileEl.click());
      importFileEl.addEventListener('change', async (ev) => {
        const file = ev.target.files?.[0];
        if (!file) return;
        try {
          const text = await file.text();
          const res = ledgerStore.importPayload(text);
          if (res.ok) {
            statsState.bannerMsg = { cls: 'ok', key: 'statsImportOk', params: { added: res.added, skipped: res.skipped } };
          } else {
            statsState.bannerMsg = { cls: 'err', key: res.errKey || 'statsImportInvalid', params: null };
          }
        } catch (err) {
          statsState.bannerMsg = { cls: 'err', key: 'statsImportErr', params: { err: err.message || err } };
        }
        ev.target.value = '';
        renderStatsDynamicBody();
      });

      container.querySelectorAll('#sbh-stats-periods button').forEach((btn) => {
        btn.addEventListener('click', () => {
          container.querySelectorAll('#sbh-stats-periods button').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          statsState.period = btn.dataset.period || '30d';
          statsState.selectedBucketKey = null;
          if (ui.statsCustomDatesEl) {
            ui.statsCustomDatesEl.style.display = statsState.period === 'custom' ? 'flex' : 'none';
          }
          renderStatsDynamicBody();
        });
      });

      container.querySelector('#sbh-stats-from').addEventListener('change', (ev) => {
        statsState.customFrom = ev.target.value;
        statsState.selectedBucketKey = null;
        renderStatsDynamicBody();
      });
      container.querySelector('#sbh-stats-to').addEventListener('change', (ev) => {
        statsState.customTo = ev.target.value;
        statsState.selectedBucketKey = null;
        renderStatsDynamicBody();
      });

      ui.statsCurrSelect.addEventListener('change', () => {
        statsState.currencyFilter = Number(ui.statsCurrSelect.value) || null;
        renderStatsDynamicBody();
      });

      container.querySelectorAll('#sbh-stats-status-filters button').forEach((btn) => {
        btn.addEventListener('click', () => {
          container.querySelectorAll('#sbh-stats-status-filters button').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          statsState.statusFilter = btn.dataset.sfilter || 'confirmed';
          renderStatsDynamicBody();
        });
      });

      container.querySelector('#sbh-stats-search').addEventListener('input', (ev) => {
        statsState.search = ev.target.value;
        renderStatsDynamicBody();
      });

      renderStatsDynamicBody();
    }

    // ---------- Extensible Top-Level Page Registry ----------
    const PAGE_REGISTRY = [
      {
        id: 'main',
        labelKey: 'navMain',
        hash: '#pack-helper',
        containerId: 'sbh-page-main',
        getBadge: () => '',
        onEnter: () => {},
      },
      {
        id: 'stats',
        labelKey: 'navStats',
        hash: '#pack-helper/stats',
        containerId: 'sbh-page-stats',
        getBadge: () => {
          const n = ledgerStore.getAll().filter((r) => r.status !== 'void').length;
          return n > 0 ? String(n) : '';
        },
        onEnter: () => renderStatsDynamicBody(),
      },
    ];

    function updateNavBadges() {
      PAGE_REGISTRY.forEach((p) => {
        const pill = root.querySelector(`[data-nav-pill="${p.id}"]`);
        if (!pill) return;
        const val = p.getBadge ? p.getBadge() : '';
        if (val) {
          pill.textContent = val;
          pill.style.display = 'inline-block';
        } else {
          pill.textContent = '';
          pill.style.display = 'none';
        }
      });
    }

    function switchPage(pageId, updateHash = true) {
      const target = PAGE_REGISTRY.find((p) => p.id === pageId) || PAGE_REGISTRY[0];
      activePage = target.id;
      PAGE_REGISTRY.forEach((p) => {
        const el = root.querySelector(`#${p.containerId}`);
        if (el) el.style.display = p.id === activePage ? '' : 'none';
        const tab = root.querySelector(`.sbh-nav-tab[data-page="${p.id}"]`);
        if (tab) tab.classList.toggle('active', p.id === activePage);
      });
      if (updateHash && window.location.hash !== target.hash) {
        try {
          history.replaceState(null, '', target.hash);
        } catch {
          // Ignore
        }
      }
      target.onEnter?.();
    }

    ledgerStore.subscribe(() => {
      updateNavBadges();
      if (activePage === 'stats') renderStatsDynamicBody();
    });

    // ---------- Full Shell Renderer ----------
    function renderAppUi() {
      t = makeTranslator(state.lang);
      document.title = t('pageTitle');
      const cfg = getCurrencyCfg(activeCurrency);
      const undercutDisplay = (state.askUndercutUnits / Math.pow(10, cfg.decimals)).toFixed(cfg.decimals);

      root.innerHTML = `
        <div class="sbh-wrap">
          ${renderTopBarHtml(PAGE_REGISTRY, activePage, state.lang, t)}

          <div id="sbh-page-main" class="sbh-page" style="${activePage === 'main' ? '' : 'display:none;'}">
          <div class="sbh-top">
            <h1 class="sbh-title">${escapeHtml(t('appTitle'))} <span class="sbh-badge muted">${escapeHtml(t('stageBadge'))}</span></h1>
            <div class="sbh-row">
              <button class="sbh-btn secondary" id="sbh-refresh-inv">${escapeHtml(t('refreshInvBtn'))}</button>
              <button class="sbh-btn secondary" id="sbh-refresh">${escapeHtml(t('refreshBtn'))}</button>
              <a class="sbh-btn secondary" href="https://steamcommunity.com/tradingcards/boostercreator/" target="_blank">${escapeHtml(t('originalPageBtn'))}</a>
            </div>
          </div>

          <div class="sbh-card">
            <div class="sbh-row" style="justify-content:space-between;">
              <div>
                <div class="sbh-label">${escapeHtml(t('gemsRemaining'))}</div>
                <div style="font-size:22px;font-weight:700;" id="sbh-gem-total"></div>
                <div class="sbh-meta" id="sbh-summary-meta"></div>
              </div>
              <div class="sbh-row">
                <button class="sbh-btn" id="sbh-scan-watchlist">${escapeHtml(t('scanWatchBtn'))}</button>
                <button class="sbh-btn secondary" id="sbh-scan-all">${escapeHtml(t('scanAllBtn'))}</button>
                <button class="sbh-btn danger" id="sbh-stop-scan" style="display:none;">${escapeHtml(t('stopBtn'))}</button>
              </div>
            </div>
            <div class="sbh-row" style="margin-top:8px;justify-content:space-between;">
              <label class="sbh-meta" style="display:flex;align-items:center;gap:6px;cursor:pointer;margin:0;">
                <input type="checkbox" id="sbh-funnel" ${state.funnelEnabled ? 'checked' : ''} />
                ${escapeHtml(t('funnelLabel'))}
              </label>
              <span class="sbh-meta" id="sbh-scan-status"></span>
            </div>
            <div class="sbh-progress"><div id="sbh-progress-bar"></div></div>
          </div>

          <div class="sbh-card">
            <div class="sbh-grid">
              <div>
                <label class="sbh-label" for="sbh-sack">${escapeHtml(t('sackPriceLabel'))}</label>
                <input class="sbh-input" id="sbh-sack" type="number" step="0.01" min="0" value="${state.sackPrice}" />
                <div class="sbh-row" style="margin-top:6px;">
                  <button class="sbh-btn small secondary" id="sbh-check-sack">${escapeHtml(t('checkSackBtn'))}</button>
                  <span class="sbh-meta" id="sbh-sack-ref" style="margin:0;"></span>
                  <button class="sbh-btn small active" id="sbh-use-sack" style="display:none;">${escapeHtml(t('useBtn'))}</button>
                </div>
              </div>
              <div>
                <label class="sbh-label" for="sbh-ratio">${escapeHtml(t('targetRatioLabel'))}</label>
                <input class="sbh-input" id="sbh-ratio" type="number" step="0.01" min="0.01" value="${state.targetRatio}" />
                <div class="sbh-meta">${t('walletCurrLabel', { curr: '<b id="sbh-curr-label"></b>' })}</div>
              </div>
              <div>
                <label class="sbh-label" for="sbh-undercut">${escapeHtml(t('undercutLabel'))}</label>
                <input class="sbh-input" id="sbh-undercut" type="number" step="0.01" min="0" value="${undercutDisplay}" />
                <div class="sbh-meta">${escapeHtml(t('undercutHint'))}</div>
              </div>
            </div>
          </div>

          <div class="sbh-card">
            <details id="sbh-import-details" ${importDetailsOpen ? 'open' : ''}>
              <summary>${escapeHtml(t('importSummary'))}</summary>
              <div class="sbh-meta" style="margin-top:6px;">
                ${t('importDesc', { count: eligibleList.length })}
                <span id="sbh-map-stats"></span>
              </div>
              <div class="sbh-grid" style="margin-top:10px;">
                <div>
                  <label class="sbh-label">${t('importHashLabel')}</label>
                  <input type="file" id="sbh-file-hashes" accept=".js,.json,.txt" class="sbh-input" style="padding:5px;" />
                  <textarea class="sbh-textarea" id="sbh-paste-hashes" placeholder="${escapeHtml(t('pastePlaceholder'))}" style="margin-top:6px;"></textarea>
                  <button class="sbh-btn small secondary" id="sbh-apply-hashes" style="margin-top:6px;">${escapeHtml(t('importHashBtn'))}</button>
                </div>
                <div>
                  <label class="sbh-label">${t('importUnmarkLabel')}</label>
                  <input type="file" id="sbh-file-unmark" accept=".js,.json,.txt" class="sbh-input" style="padding:5px;" />
                  <textarea class="sbh-textarea" id="sbh-paste-unmark" placeholder="${escapeHtml(t('pastePlaceholder'))}" style="margin-top:6px;"></textarea>
                  <button class="sbh-btn small secondary" id="sbh-apply-unmark" style="margin-top:6px;">${escapeHtml(t('importUnmarkBtn'))}</button>
                </div>
              </div>
              <div class="sbh-row" style="margin-top:10px;">
                <button class="sbh-btn small secondary" id="sbh-clear-bad">${escapeHtml(t('clearBadBtn'))}</button>
                <span class="sbh-meta" id="sbh-import-msg" style="margin:0;"></span>
              </div>
            </details>
          </div>

          <div class="sbh-card">
            <details id="sbh-watch-manage-details" ${watchManageOpen ? 'open' : ''}>
              <summary id="sbh-watch-manage-summary">${escapeHtml(t('watchManageSummary', { count: state.targets.length }))}</summary>
              <div style="margin-top:10px;">
                <label class="sbh-label" for="sbh-search">${escapeHtml(t('searchLabel'))}</label>
                <input class="sbh-input" id="sbh-search" type="text" placeholder="${escapeHtml(t('searchPlaceholder'))}" value="${escapeHtml(searchQuery)}" />
                <div class="sbh-results" id="sbh-search-results"></div>
              </div>
              <div style="margin-top:10px;border-top:1px solid #263549;padding-top:8px;">
                <div class="sbh-label">${escapeHtml(t('watchManageListLabel'))}</div>
                <div class="sbh-watch-chips" id="sbh-watch-chips"></div>
                <label class="sbh-meta" style="display:flex;align-items:center;gap:6px;cursor:pointer;margin-top:10px;">
                  <input type="checkbox" id="sbh-show-card-manage" ${showCardManage ? 'checked' : ''} />
                  ${escapeHtml(t('showCardManageLabel'))}
                </label>
              </div>
            </details>
          </div>

          <div class="sbh-card" id="sbh-watch-card">
            <div class="sbh-row" style="justify-content:space-between;align-items:center;">
              <div class="sbh-row">
                <button class="sbh-watch-toggle" id="sbh-watch-toggle" type="button" aria-expanded="${!state.watchCollapsed}">
                  <span class="sbh-caret" id="sbh-watch-caret">${state.watchCollapsed ? '▸' : '▾'}</span>
                  <b>${t('watchTitle', { count: state.targets.length })}</b>
                </button>
                <button class="sbh-btn craft big" id="sbh-batch-craft">${escapeHtml(t('btnBatchCraft'))}</button>
                <span class="sbh-meta" id="sbh-watch-summary" style="margin:0;"></span>
              </div>
              <div class="sbh-row">
                <button class="sbh-view-toggle" id="sbh-watch-view-toggle" type="button"></button>
                <button class="sbh-btn small secondary" id="sbh-watch-collapse-btn" type="button"></button>
              </div>
            </div>
            <div id="sbh-watch-body" style="${state.watchCollapsed ? 'display:none;' : ''}">
              <div class="sbh-row" style="justify-content:space-between;margin-top:6px;">
                <span class="sbh-meta" style="margin:0;">${escapeHtml(t('watchHint'))}</span>
                <span class="sbh-meta" id="sbh-watch-showing" style="margin:0;"></span>
              </div>
              <div class="sbh-watch-toolbar" id="sbh-watch-toolbar">
                <div class="sbh-row" id="sbh-watch-filters">
                  <button class="sbh-btn small secondary ${watchFilter === 'all' ? 'active' : ''}" data-wfilter="all">${escapeHtml(t('watchFilterAll'))}</button>
                  <button class="sbh-btn small secondary ${watchFilter === 'actionable' ? 'active' : ''}" data-wfilter="actionable">${escapeHtml(t('watchFilterActionable'))}</button>
                  <button class="sbh-btn small secondary ${watchFilter === 'ok' ? 'active' : ''}" data-wfilter="ok">${escapeHtml(t('watchFilterOk'))}</button>
                  <button class="sbh-btn small secondary ${watchFilter === 'owned' ? 'active' : ''}" data-wfilter="owned">${escapeHtml(t('watchFilterOwned'))}</button>
                  <button class="sbh-btn small secondary ${watchFilter === 'craftable' ? 'active' : ''}" data-wfilter="craftable">${escapeHtml(t('watchFilterCraftable'))}</button>
                </div>
                <div class="sbh-row">
                  <input class="sbh-input sbh-watch-search" id="sbh-watch-search" type="text" placeholder="${escapeHtml(t('watchSearchPlaceholder'))}" value="${escapeHtml(watchQuery)}" />
                  <select class="sbh-select sbh-watch-sort" id="sbh-watch-sort">
                    <option value="default" ${state.watchSort === 'default' ? 'selected' : ''}>${escapeHtml(t('watchSortDefault'))}</option>
                    <option value="actionable" ${state.watchSort === 'actionable' ? 'selected' : ''}>${escapeHtml(t('watchSortActionable'))}</option>
                    <option value="ask_ratio" ${state.watchSort === 'ask_ratio' ? 'selected' : ''}>${escapeHtml(t('watchSortAsk'))}</option>
                    <option value="bid_ratio" ${state.watchSort === 'bid_ratio' ? 'selected' : ''}>${escapeHtml(t('watchSortBid'))}</option>
                  </select>
                </div>
              </div>
              <div class="sbh-targets-wrap" id="sbh-targets"></div>
            </div>
          </div>

          <div class="sbh-card" id="sbh-owned-card">
            <details id="sbh-owned-details" ${ownedDetailsOpen ? 'open' : ''}>
              <summary>
                <span class="sbh-summary-bar">
                  <span id="sbh-owned-title"></span>
                  <span class="sbh-meta" id="sbh-inv-status" style="margin:0;font-weight:400;"></span>
                </span>
              </summary>
              <div class="sbh-meta" style="margin-top:6px;">${escapeHtml(t('ownedCardHint'))}</div>
              <div id="sbh-owned-list" style="margin-top:6px;"></div>
            </details>
          </div>

          <div class="sbh-card" id="sbh-scanner-card" style="display:none;">
            <div class="sbh-row" style="justify-content:space-between;align-items:center;">
              <b>${t('scannerTitle', { count: 0 })}</b>
              <div class="sbh-row" style="justify-content:flex-end;">
                <div class="sbh-row" id="sbh-scan-filters">
                  <button class="sbh-btn small secondary ${scanFilter === 'all' ? 'active' : ''}" data-filter="all">${escapeHtml(t('filterAll'))}</button>
                  <button class="sbh-btn small secondary ${scanFilter === 'ask_ok' ? 'active' : ''}" data-filter="ask_ok">${escapeHtml(t('filterAskOk'))}</button>
                  <button class="sbh-btn small secondary ${scanFilter === 'bid_ok' ? 'active' : ''}" data-filter="bid_ok">${escapeHtml(t('filterBidOk'))}</button>
                  <button class="sbh-btn small secondary ${scanFilter === 'craftable' ? 'active' : ''}" data-filter="craftable">${escapeHtml(t('filterCraftable'))}</button>
                </div>
                <button class="sbh-view-toggle" id="sbh-view-toggle"></button>
              </div>
            </div>

            <div class="sbh-row" style="margin-top:10px;justify-content:space-between;align-items:center;">
              <div class="sbh-row">
                <button class="sbh-btn sell big" id="sbh-batch-sell">${escapeHtml(t('btnBatchSell'))}</button>
                <span class="sbh-meta" id="sbh-batch-sell-hint" style="margin:0;"></span>
              </div>
              <div class="sbh-row" id="sbh-scan-scope-tabs">
                <button class="sbh-btn small secondary" id="sbh-scope-watch" data-scope="watchlist"></button>
                <button class="sbh-btn small secondary" id="sbh-scope-all" data-scope="all"></button>
              </div>
            </div>

            <div class="sbh-row" style="margin-top:8px;justify-content:space-between;">
              <div class="sbh-row" id="sbh-scan-sorts">
                <span class="sbh-meta" style="margin:0;">${escapeHtml(t('sortLabel'))}</span>
                <button class="sbh-btn small secondary ${scanSort === 'ask_ratio' ? 'active' : ''}" data-sort="ask_ratio">${escapeHtml(t('sortAsk'))}</button>
                <button class="sbh-btn small secondary ${scanSort === 'bid_ratio' ? 'active' : ''}" data-sort="bid_ratio">${escapeHtml(t('sortBid'))}</button>
                <button class="sbh-btn small secondary ${scanSort === 'gems' ? 'active' : ''}" data-sort="gems">${escapeHtml(t('sortGems'))}</button>
                <button class="sbh-btn small secondary ${scanSort === 'name' ? 'active' : ''}" data-sort="name">${escapeHtml(t('sortName'))}</button>
              </div>
              <div class="sbh-row" id="sbh-grid-controls" style="display:none;">
                <span class="sbh-meta" style="margin:0;">${escapeHtml(t('tileMetricLabel'))}</span>
                <button class="sbh-btn small secondary" data-metric="ask">${escapeHtml(t('metricAsk'))}</button>
                <button class="sbh-btn small secondary" data-metric="bid">${escapeHtml(t('metricBid'))}</button>
              </div>
            </div>

            <div class="sbh-table-wrap" id="sbh-table-container">
              <table class="sbh-tbl">
                <thead>
                  <tr>
                    <th>${escapeHtml(t('thGame'))}</th>
                    <th>${escapeHtml(t('thGemsCost'))}</th>
                    <th>${escapeHtml(t('thAsk'))}</th>
                    <th>${escapeHtml(t('thBid'))}</th>
                    <th>${escapeHtml(t('thAction'))}</th>
                  </tr>
                </thead>
                <tbody id="sbh-scan-tbody"></tbody>
              </table>
            </div>

            <div id="sbh-grid-container" style="display:none;">
              <div class="sbh-meta" style="margin-top:8px;" id="sbh-grid-legend"></div>
              <div class="sbh-scan-grid-wrap">
                <div class="sbh-scan-grid" id="sbh-scan-grid"></div>
              </div>
            </div>
          </div>
          </div>

          <div id="sbh-page-stats" class="sbh-page" style="${activePage === 'stats' ? '' : 'display:none;'}"></div>
        </div>`;

      ui = {
        statsPageEl: root.querySelector('#sbh-page-stats'),
        gemTotalEl: root.querySelector('#sbh-gem-total'),
        summaryMeta: root.querySelector('#sbh-summary-meta'),
        scanStatusEl: root.querySelector('#sbh-scan-status'),
        progressBar: root.querySelector('#sbh-progress-bar'),
        btnScanWatch: root.querySelector('#sbh-scan-watchlist'),
        btnScanAll: root.querySelector('#sbh-scan-all'),
        btnStopScan: root.querySelector('#sbh-stop-scan'),
        btnBatchCraft: root.querySelector('#sbh-batch-craft'),
        btnBatchSell: root.querySelector('#sbh-batch-sell'),
        batchSellHintEl: root.querySelector('#sbh-batch-sell-hint'),
        scopeWatchBtn: root.querySelector('#sbh-scope-watch'),
        scopeAllBtn: root.querySelector('#sbh-scope-all'),
        funnelChk: root.querySelector('#sbh-funnel'),
        sackInput: root.querySelector('#sbh-sack'),
        sackRefEl: root.querySelector('#sbh-sack-ref'),
        useSackBtn: root.querySelector('#sbh-use-sack'),
        ratioInput: root.querySelector('#sbh-ratio'),
        undercutInput: root.querySelector('#sbh-undercut'),
        currLabelEl: root.querySelector('#sbh-curr-label'),
        importDetails: root.querySelector('#sbh-import-details'),
        mapStatsEl: root.querySelector('#sbh-map-stats'),
        importMsgEl: root.querySelector('#sbh-import-msg'),
        watchManageDetails: root.querySelector('#sbh-watch-manage-details'),
        watchManageCountEl: root.querySelector('#sbh-watch-manage-summary'),
        watchChipsEl: root.querySelector('#sbh-watch-chips'),
        showCardManageChk: root.querySelector('#sbh-show-card-manage'),
        searchInput: root.querySelector('#sbh-search'),
        searchResultsEl: root.querySelector('#sbh-search-results'),
        watchToggleBtn: root.querySelector('#sbh-watch-toggle'),
        watchCaretEl: root.querySelector('#sbh-watch-caret'),
        watchSummaryEl: root.querySelector('#sbh-watch-summary'),
        watchViewToggleBtn: root.querySelector('#sbh-watch-view-toggle'),
        watchCollapseBtn: root.querySelector('#sbh-watch-collapse-btn'),
        watchBodyEl: root.querySelector('#sbh-watch-body'),
        watchShowingEl: root.querySelector('#sbh-watch-showing'),
        watchToolbarEl: root.querySelector('#sbh-watch-toolbar'),
        watchFiltersEl: root.querySelector('#sbh-watch-filters'),
        watchSearchInput: root.querySelector('#sbh-watch-search'),
        watchSortSelect: root.querySelector('#sbh-watch-sort'),
        targetsEl: root.querySelector('#sbh-targets'),
        targetCountEl: root.querySelector('#sbh-target-count'),
        ownedCard: root.querySelector('#sbh-owned-card'),
        ownedDetails: root.querySelector('#sbh-owned-details'),
        ownedTitleEl: root.querySelector('#sbh-owned-title'),
        invStatusEl: root.querySelector('#sbh-inv-status'),
        ownedListEl: root.querySelector('#sbh-owned-list'),
        scannerCard: root.querySelector('#sbh-scanner-card'),
        scanCountEl: root.querySelector('#sbh-scan-count'),
        scanTbody: root.querySelector('#sbh-scan-tbody'),
        tableContainer: root.querySelector('#sbh-table-container'),
        gridContainer: root.querySelector('#sbh-grid-container'),
        scanGridEl: root.querySelector('#sbh-scan-grid'),
        gridControls: root.querySelector('#sbh-grid-controls'),
        gridLegendEl: root.querySelector('#sbh-grid-legend'),
        viewToggleBtn: root.querySelector('#sbh-view-toggle'),
      };

      // Top page navigation tabs
      root.querySelectorAll('.sbh-nav-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
          const nextPage = btn.dataset.page;
          if (!nextPage || nextPage === activePage) return;
          switchPage(nextPage, true);
        });
      });

      // Top language toggle
      root.querySelectorAll('.sbh-lang-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const next = btn.dataset.lang === 'en' ? 'en' : 'zh';
          if (next === state.lang) return;
          state.lang = next;
          saveState(state);
          renderAppUi();
        });
      });

      root.querySelector('#sbh-refresh').addEventListener('click', startApp);
      root.querySelector('#sbh-refresh-inv').addEventListener('click', () => refreshInventory(false));

      ui.importDetails.addEventListener('toggle', () => { importDetailsOpen = ui.importDetails.open; });
      ui.watchManageDetails.addEventListener('toggle', () => { watchManageOpen = ui.watchManageDetails.open; });
      ui.ownedDetails.addEventListener('toggle', () => { ownedDetailsOpen = ui.ownedDetails.open; });

      ui.showCardManageChk.addEventListener('change', () => {
        showCardManage = ui.showCardManageChk.checked;
        renderTargets();
        renderOwnedInventory();
      });

      ui.funnelChk.addEventListener('change', () => {
        state.funnelEnabled = ui.funnelChk.checked;
        saveState(state);
      });

      ui.sackInput.addEventListener('input', () => {
        state.sackPrice = parseFloat(ui.sackInput.value) || 0;
        saveState(state);
        renderTargets();
        renderOwnedInventory();
        renderScanner();
      });

      ui.ratioInput.addEventListener('input', () => {
        state.targetRatio = parseFloat(ui.ratioInput.value) || 0.8;
        saveState(state);
        renderTargets();
        renderScanner();
      });

      ui.undercutInput.addEventListener('input', () => {
        const c = getCurrencyCfg(activeCurrency);
        const val = Math.max(0, parseFloat(ui.undercutInput.value) || 0);
        state.askUndercutUnits = Math.round(val * Math.pow(10, c.decimals));
        saveState(state);
        renderTargets();
        renderOwnedInventory();
      });

      ui.searchInput.addEventListener('input', () => {
        searchQuery = ui.searchInput.value;
        renderSearch();
      });

      ui.btnStopScan.addEventListener('click', () => {
        abortScan = true;
        setProgress(progressDone, progressTotal, 'statusStopping');
      });

      ui.btnBatchCraft.addEventListener('click', handleBatchCraftWatchlist);
      ui.btnBatchSell.addEventListener('click', handleBatchSellWatchlist);

      const toggleWatchCollapse = () => {
        state.watchCollapsed = !state.watchCollapsed;
        saveState(state);
        updateWatchHeaderUi();
      };
      ui.watchToggleBtn.addEventListener('click', toggleWatchCollapse);
      ui.watchCollapseBtn.addEventListener('click', toggleWatchCollapse);

      ui.watchViewToggleBtn.addEventListener('click', () => {
        state.watchViewMode = state.watchViewMode === 'detailed' ? 'compact' : 'detailed';
        saveState(state);
        renderTargets();
      });

      ui.watchFiltersEl.querySelectorAll('button').forEach((btn) => {
        btn.addEventListener('click', () => {
          ui.watchFiltersEl.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          watchFilter = btn.dataset.wfilter || 'all';
          renderTargets();
        });
      });

      ui.watchSearchInput.addEventListener('input', () => {
        watchQuery = ui.watchSearchInput.value;
        renderTargets();
      });

      ui.watchSortSelect.addEventListener('change', () => {
        state.watchSort = ui.watchSortSelect.value || 'default';
        saveState(state);
        renderTargets();
      });

      ui.scopeWatchBtn.addEventListener('click', () => {
        scanScope = 'watchlist';
        renderScanner();
      });
      ui.scopeAllBtn.addEventListener('click', () => {
        scanScope = 'all';
        renderScanner();
      });

      ui.btnScanWatch.addEventListener('click', () => {
        const watchItems = state.targets
          .filter((x) => eligibleMap[x.appid])
          .map((x) => ({
            appid: String(x.appid),
            hashName: resolveHashInfo(x.appid, eligibleMap, state, discoveredHashes).hashName,
          }));
        if (!watchItems.length) {
          setProgress(progressDone, progressTotal, 'statusEmptyWatch');
          return;
        }
        scanScope = 'watchlist';
        scannerForcedOpen = true;
        renderScanner();
        runBatchScan(watchItems, false, watchPriceCache);
      });

      ui.btnScanAll.addEventListener('click', () => {
        const allItems = eligibleList
          .map((g) => {
            const id = String(g.appid);
            const { hashName } = resolveHashInfo(id, eligibleMap, state, discoveredHashes);
            return { appid: id, hashName };
          })
          .filter((it) => !isUnmarketable(it.appid) && !state.badHashes.includes(it.hashName));
        scanScope = 'all';
        scannerForcedOpen = true;
        renderScanner();
        runBatchScan(allItems, state.funnelEnabled, allScanCache);
      });

      root.querySelector('#sbh-check-sack').addEventListener('click', async () => {
        sackRefState = { key: 'checking', params: null };
        liveSackUnits = null;
        updateSackRefUi();
        const res = await fetchBatchMulti(
          [{ appid: '753', hashName: '753-Sack of Gems' }],
          false,
          activeCurrency,
          (key, params) => {
            sackRefState = { key, params };
            updateSackRefUi();
          },
          { extraQty: true }
        );
        if (res.ok && res.items['753']?.priceUnits) {
          activeCurrency = res.walletCurrency;
          liveSackUnits = res.items['753'].priceUnits;
          sackRefState = { key: 'marketSackRef', params: { price: formatUnits(liveSackUnits, activeCurrency) } };
          updateMetaCounters();
          updateSackRefUi();
          renderTargets();
          renderOwnedInventory();
          renderScanner();
        } else {
          sackRefState = res.errKey ? { key: res.errKey, params: res.errParams } : { key: 'sackUnavailable', params: null };
          updateSackRefUi();
        }
      });

      ui.useSackBtn.addEventListener('click', () => {
        if (!liveSackUnits) return;
        const c = getCurrencyCfg(activeCurrency);
        const val = (liveSackUnits / Math.pow(10, c.decimals)).toFixed(c.decimals);
        ui.sackInput.value = val;
        state.sackPrice = parseFloat(val);
        saveState(state);
        renderTargets();
        renderOwnedInventory();
        renderScanner();
      });

      root.querySelector('#sbh-file-hashes').addEventListener('change', async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        handleHashImport(await f.text());
        e.target.value = '';
      });
      root.querySelector('#sbh-apply-hashes').addEventListener('click', () => {
        const txt = root.querySelector('#sbh-paste-hashes').value;
        if (txt.trim()) handleHashImport(txt);
      });

      root.querySelector('#sbh-file-unmark').addEventListener('change', async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        handleUnmarkImport(await f.text());
        e.target.value = '';
      });
      root.querySelector('#sbh-apply-unmark').addEventListener('click', () => {
        const txt = root.querySelector('#sbh-paste-unmark').value;
        if (txt.trim()) handleUnmarkImport(txt);
      });

      root.querySelector('#sbh-clear-bad').addEventListener('click', () => {
        state.badHashes = [];
        saveState(state);
        importMsgState = { key: 'impBadCleared', params: null };
        ui.importMsgEl.textContent = t(importMsgState.key);
        updateMetaCounters();
        renderTargets();
      });

      ui.viewToggleBtn.addEventListener('click', () => {
        state.viewMode = state.viewMode === 'grid' ? 'table' : 'grid';
        saveState(state);
        renderScanner();
      });

      ui.gridControls.querySelectorAll('button').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.gridMetric = btn.dataset.metric === 'bid' ? 'bid' : 'ask';
          saveState(state);
          renderScanner();
        });
      });

      root.querySelectorAll('#sbh-scan-filters button').forEach((btn) => {
        btn.addEventListener('click', () => {
          root.querySelectorAll('#sbh-scan-filters button').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          scanFilter = btn.dataset.filter;
          renderScanner();
        });
      });

      root.querySelectorAll('#sbh-scan-sorts button').forEach((btn) => {
        btn.addEventListener('click', () => {
          root.querySelectorAll('#sbh-scan-sorts button').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          scanSort = btn.dataset.sort;
          renderScanner();
        });
      });

      if (importMsgState) {
        ui.importMsgEl.textContent = t(importMsgState.key, importMsgState.params);
      }

      updateMetaCounters();
      updateSackRefUi();
      setScanningUi(isScanning);
      setProgress(progressDone, progressTotal);
      renderWatchManagePanel();
      renderSearch();
      renderTargets();
      renderOwnedInventory();
      renderScanner();
      renderStatsPage();
      updateNavBadges();
      switchPage(activePage, false);
    }

    renderAppUi();
    refreshInventory(false);
  }

  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    startApp();
  } else {
    window.addEventListener('DOMContentLoaded', startApp);
  }
})();
