/* ==========================================================================
   RIFT EXEC · 峡谷操盘手 — 核心引擎（纯逻辑，可在浏览器 / Node 中运行）
   ========================================================================== */
(function (global) {
  'use strict';

  const RD = global.RD || (typeof require !== 'undefined' ? require('./data.js') : null);
  const {
    ROLES, ROLE_META, ROLE_WEIGHTS, TIER_BY_OVR, STYLES, TEMPOS, FOCUSES,
    TRAINING_PLANS, INTENSITIES, FACILITIES, TRAITS, TRAIT_POOL, CHAMPIONS,
    CN_PREFIX, CN_SUFFIX, EN_HANDLES, SEASON_WEEKS, PLAYOFF_TEAMS, MAX_ROSTER, MIN_ROSTER,
    WEEKLY_SALARY_DIVISOR, TRANSFER_WINDOWS, FINISH_LABELS, TARGET_FINISH_LABELS,
    LEAGUES, SECONDARY_TEAMS, CUSTOM_TEAM, GAME_MODES,
    ACADEMY_TIERS, ACADEMY_COACHES, ACADEMY_FOCUS, ACADEMY_BUDGETS, ACADEMY_SCOUTING, YOUTH, YOUTH_PROGRAMS, YOUTH_LDL, GROWTH_PACE, THIRD_TEAM,
    MAP_ZONES, LIVE_COMMANDS, LIVE_COMMAND_LIMIT,
    SPONSORS, SOCIAL_ACTIONS, SALARY_CAP_FACTOR, SALARY_CAP_WARN,
    PLAYOFF_FORMATS, PLAYOFF_FORMAT_FALLBACKS, SPONSOR_BRAND_TIERS, SPONSOR_CLAUSES,
    MERCH_LINES, SPONSOR_STRATEGIES, INTERVIEW_CHOICES, TACTICAL_PAUSE_OPTIONS, V12_ACHIEVEMENTS,
    YEAR_MIN, YEAR_MAX, LEAGUE_SIZE, DEFAULT_START_YEAR, handlesForYear, eraLabel,
    leaguePoolForYear, expansionClubsForYear, clubAtYear
  } = RD;

  // 当前激活的联赛战队表（LPL 按年份真实俱乐部名录动态组队 / 次级联赛 11 队 + 玩家自建队；次级联赛 2014-2017 为 LSPL，2018 起为 LDL）
  // 引擎内所有引用 TEAMS 的函数都会随 activateLeague 自动切换到对应联赛
  let TEAMS = RD.TEAMS.slice();
  // 当前年代：决定新生成选手使用哪一代 ID 名池，随年份与存档自动同步
  let ERA_YEAR = DEFAULT_START_YEAR;
  function setEra(year) { ERA_YEAR = clamp(Number(year) || DEFAULT_START_YEAR, YEAR_MIN, YEAR_MAX + 30); return ERA_YEAR; }
  function getEra() { return ERA_YEAR; }
  const TEAM_MAP = {};
  function rebuildTeamMap() {
    Object.keys(TEAM_MAP).forEach((k) => { delete TEAM_MAP[k]; });
    TEAMS.forEach((t) => { TEAM_MAP[t.id] = t; });
  }
  rebuildTeamMap();
  function activateLeague(state) {
    TEAMS = (state && state.teams && state.teams.length) ? state.teams.slice() : RD.TEAMS.slice();
    rebuildTeamMap();
    if (state && state.intlLive && Array.isArray(state.intlLive.teams)) {
      state.intlLive.teams.forEach((t) => { TEAM_MAP[t.id] = t; });
    }
    if (state && state.year) setEra(state.year);
    return TEAMS;
  }
  function getLeague(state) {
    if (state && state.leagueTier === 'secondary') return RD.leagueForYear('secondary', state.year);
    return LEAGUES[(state && state.leagueTier) || 'lpl'] || LEAGUES.lpl;
  }
  // 常规赛总周数：优先读取存档自身的 schedule.length（天然兼容旧版 22 周 12 队存档与新版按年份生成的赛程）
  function getSeasonWeeks(state) {
    if (state && Array.isArray(state.schedule) && state.schedule.length) return state.schedule.length;
    if (state && Array.isArray(state.teams) && state.teams.length >= 2) {
      const n = state.teams.length, m = n % 2 ? n + 1 : n;
      return 2 * (m - 1);
    }
    return SEASON_WEEKS;
  }
  // 转会窗随赛季轮次缩放：22 周赛季保持 1-4 周与 11-13 周不变，其余周数按比例安排季中窗口
  function getTransferWindows(state) {
    const weeks = getSeasonWeeks(state);
    if (weeks === SEASON_WEEKS) return TRANSFER_WINDOWS.map((w) => Object.assign({}, w));
    const firstTo = Math.min(4, Math.max(2, weeks - 2));
    const from = Math.max(firstTo + 1, Math.round(weeks * 0.5));
    const to = Math.min(Math.max(from, weeks - 3), from + 2);
    return [
      { from: 1, to: firstTo, name: '赛季初转会窗' },
      { from, to, name: '季中转会窗' }
    ];
  }
  function absoluteWeek(state) { return ((state.season || 1) - 1) * 100 + (state.week || 1); }

  /* ======================================================================
     1. 基础工具
     ====================================================================== */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const round1 = (v) => Math.round(v * 10) / 10;
  const round2 = (v) => Math.round(v * 100) / 100;
  const roundTo = (v, step) => Math.round(v / step) * step;
  const sum = (arr) => arr.reduce((a, b) => a + b, 0);
  const mean = (arr) => (arr.length ? sum(arr) / arr.length : 0);
  const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];
  const shuffle = (arr, rng) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const gauss = (rng) => {
    let u = 0, v = 0;
    while (u === 0) u = rng();
    while (v === 0) v = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  const logistic = (x) => 1 / (1 + Math.exp(-x));
  const erf = (x) => {
    const sign = x < 0 ? -1 : 1;
    x = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * x);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return sign * y;
  };
  const normCdf = (x) => 0.5 * (1 + erf(x / Math.SQRT2));
  // 团队默契越高，继续提升越困难（边际递减）
  function growChemistry(state, inc) {
    if (!inc || inc <= 0) return 0;
    const factor = clamp((100 - state.chemistry) / 42, 0.12, 1);
    const delta = inc * factor;
    state.chemistry = clamp(state.chemistry + delta, 0, 100);
    return delta;
  }
  const weightedPick = (items, weightFn, rng) => {
    const ws = items.map(weightFn);
    const total = sum(ws);
    if (total <= 0) return pick(items, rng);
    let r = rng() * total;
    for (let i = 0; i < items.length; i++) {
      r -= ws[i];
      if (r <= 0) return items[i];
    }
    return items[items.length - 1];
  };

  let pidCounter = 0;
  const newId = (rng) => `p${++pidCounter}_${Math.floor(rng() * 1679616).toString(36)}`;

  const getTeam = (id) => TEAM_MAP[id];
  const teamName = (id) => (TEAM_MAP[id] ? TEAM_MAP[id].name : '自由人');

  function addNews(state, type, text, weekOverride) {
    if (!state.news) state.news = [];
    const item = { season: state.season, week: weekOverride != null ? weekOverride : state.week, type, text };
    state.news.unshift(item);
    if (state.news.length > 80) state.news.length = 80;
    return item;
  }

  /* ======================================================================
     2. 选手能力、身价与薪资
     ====================================================================== */
  function calcRoleOvr(attrs, role) {
    const w = ROLE_WEIGHTS[role];
    return round2(attrs.mech * w.mech + attrs.lane * w.lane + attrs.fight * w.fight + attrs.macro * w.macro);
  }

  function calcOvr(attrs, role) {
    return Math.round(calcRoleOvr(attrs, role));
  }

  function refreshPlayer(p) {
    p.ovrExact = calcRoleOvr(p.attrs, p.role);
    p.ovr = Math.round(p.ovrExact);
    if (p.age != null) p.peakOvr = Math.max(p.peakOvr || 0, p.ovr);
    p.value = marketValue(p);
    return p;
  }

  // 统一记录每周能力变化（保留 1 位小数，让整数 OVR 未跳变时也能看到成长曲线）
  function recordDevLog(p, state, beforeExact, afterExact, opts) {
    const b = round2(beforeExact), a = round2(afterExact);
    if (Math.abs(a - b) < 0.005 && !(opts && opts.brk)) return false;
    p.devLog = (p.devLog || []).slice(-7);
    p.devLog.push(Object.assign({ season: (state && state.season) || 1, week: (state && state.week) || 1, before: b, after: a, brk: false }, opts || {}));
    return true;
  }

  function ageFactor(age) {
    if (age <= 20) return 1.22;
    if (age <= 22) return 1.14;
    if (age <= 25) return 1.05;
    if (age <= 27) return 0.95;
    if (age <= 29) return 0.82;
    if (age <= 31) return 0.62;
    return 0.42;
  }

  function marketValue(p) {
    const o = p.ovr || calcOvr(p.attrs, p.role);
    const base = 28 + Math.pow(Math.max(1, o - 48), 2.18) * 0.7;
    const age = p.age || 20;
    const potentialF = age <= 23 ? 1 + Math.max(0, (p.potential || o) - o) * 0.022 : 1;
    const raw = base * ageFactor(age) * potentialF;
    return raw >= 100 ? Math.round(raw / 10) * 10 : Math.round(raw / 5) * 5;
  }

  function expectedSalary(p) {
    const v = p.value || marketValue(p);
    const raw = v * 0.25 + 14;
    return Math.max(15, Math.round(raw / 5) * 5);
  }

  function tierOfOvr(ovr) {
    return TIER_BY_OVR.find((t) => ovr >= t.min) || TIER_BY_OVR[TIER_BY_OVR.length - 1];
  }

  function staminaPenalty(stamina) {
    return stamina >= 70 ? 0 : -(70 - stamina) * 0.14;
  }

  function offRolePenalty(p, assignedRole) {
    return p.role === assignedRole ? 0 : -7;
  }

  // 指定位置上的基础实战评分（不含阵容协同与战术契合）
  function baseEffAtRole(p, role) {
    const core = p.role === role ? p.ovr : calcRoleOvr(p.attrs, role);
    return (
      core +
      offRolePenalty(p, role) +
      (p.form - 50) * 0.09 +
      (p.morale - 50) * 0.04 +
      staminaPenalty(p.stamina) +
      (p.injuryWeeks > 0 ? -8 : 0)
    );
  }

  /* ======================================================================
     3. 选手生成
     ====================================================================== */
  const ROLE_ATTR_OFFSET = {
    TOP: { mech: 2, lane: 2, fight: 0, macro: -2, consistency: 0, leadership: 1 },
    JGL: { mech: -1, lane: -3, fight: 1, macro: 4, consistency: 0, leadership: 1 },
    MID: { mech: 2, lane: 2, fight: 0, macro: 0, consistency: 0, leadership: 0 },
    ADC: { mech: 3, lane: 1, fight: 1, macro: -3, consistency: 0, leadership: -1 },
    SUP: { mech: -4, lane: -2, fight: 1, macro: 2, consistency: 1, leadership: 0 }
  };

  function isNameTaken(used, name) {
    if (!name) return true;
    if (used.has(name)) return true;
    const lower = String(name).toLowerCase();
    for (const u of used) if (String(u).toLowerCase() === lower) return true;
    return false;
  }

  // 选手来源与 LPL 外援名额规则：
  // nat: 'CN' 中国大陆本土 / 'KR' 韩国 / 'VN' 越南 / 'TW' LMS 赛区注册（按 LPL 规则占外援名额）
  // localStatus: 已获批 LPL 本土选手身份（历史仅 Doinb / Scout / SofM / Rookie 四位获批），不再占用外援名额
  // foreign: 是否占用外援名额（上场首发最多同时 2 名）
  function applyOrigin(p, year) {
    if (!p) return p;
    const y = Number(year || ERA_YEAR || 2015);
    // 原创选手绝不按显示名查真实选手国籍 / 本土身份表
    if (p.real !== false) {
      if (!p.nat) p.nat = RD.originForName ? RD.originForName(p.name) : 'CN';
      const from = RD.LPL_LOCAL_STATUS_FROM ? RD.LPL_LOCAL_STATUS_FROM[String(p.name).toLowerCase()] : null;
      p.localStatus = !!(from && p.nat !== 'CN' && y >= from);
    } else {
      if (!p.nat) p.nat = 'CN';
      p.localStatus = false;
    }
    p.foreign = p.nat !== 'CN' && !p.localStatus;
    return p;
  }

  function applyOriginsToAll(state) {
    if (!state) return;
    const y = state.year || ERA_YEAR;
    Object.values(state.rosters || {}).forEach((r) => (r || []).forEach((p) => applyOrigin(p, y)));
    (state.freeAgents || []).forEach((p) => applyOrigin(p, y));
  }

  // 清除选手身上按真实姓名派生出的史实数据，仅保留本存档打出的游戏内荣誉
  function cleanFictionalData(p) {
    if (!p) return;
    delete p.realCareer;
    delete p.bio;
    p.honors = (p.honors || []).filter((h) => h && h.inGame);
    p.titles = p.honors.filter((h) => h.type === 'league' || h.type === 'worlds' || h.type === 'msi' || h.type === 'firststand').length;
    const pool = CHAMPIONS[p.role] || CHAMPIONS.MID || [];
    let h = 2166136261;
    const s = String(p.id || p.name);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    const arr = pool.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      h = (Math.imul(h ^ (h >>> 13), 1274126177) >>> 0);
      const j = h % (i + 1); const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    if (arr.length) p.champs = arr.slice(0, 4);
    p.realKey = null;
  }

  // 旧存档一次性身份归位：仅用权威真实名录判定旧存档中哪些 ID 属于真实历史选手，
  // 其余一律标记为原创选手；原创选手若顶着真实名宿 ID，则换成原创 ID 并清除按姓名派生的真实荣誉与履历。
  // 运行时一律读取 p.real / p.realKey，不再凭显示名字符串推断身份。
  function migratePlayerIdentities(state) {
    if (!state) return { classified: 0, renamed: 0 };
    const L = lore();
    const realSet = new Set();
    const addReal = (n) => { if (n) realSet.add(String(n).toLowerCase()); };
    const addHandles = (v) => {
      if (!v) return;
      if (typeof v === 'function') { const r = v(); if (r && r.forEach) r.forEach(addReal); }
      else if (v.forEach) v.forEach(addReal);
    };
    if (L && L.allKnownNames) L.allKnownNames().forEach(addReal);
    addHandles(global.RiftRosters && global.RiftRosters.allHandles);
    addHandles(global.RiftIntlRosters && global.RiftIntlRosters.allHandles);
    (RD.KR_LPL_NAMES || []).forEach(addReal);
    (RD.TW_LPL_NAMES || []).forEach(addReal);
    (RD.VN_LPL_NAMES || []).forEach(addReal);
    (RD.STAR_ALT_HANDLES || []).forEach(addReal);
    const blocked = RD.realIdBlocklist ? RD.realIdBlocklist() : realSet;

    // 按数据来源分层：历史联赛阵容来自真实 roster 表；青训 / LDL / 国际赛临时池与自由市场里的
    // 虚构选手在旧存档里可能顶着名宿 ID，绝不凭名字直接给它们升格为真实选手。
    const pools = [];
    Object.values(state.rosters || {}).forEach((r) => { if (Array.isArray(r)) pools.push({ arr: r, source: 'roster' }); });
    if (Array.isArray(state.freeAgents)) pools.push({ arr: state.freeAgents, source: 'free' });
    if (Array.isArray(state.youthSquad)) pools.push({ arr: state.youthSquad, source: 'youth' });
    if (state.youthIntake && Array.isArray(state.youthIntake.candidates)) pools.push({ arr: state.youthIntake.candidates, source: 'youth' });
    if (state.intlLive && state.intlLive.rosters) Object.values(state.intlLive.rosters).forEach((r) => { if (Array.isArray(r)) pools.push({ arr: r, source: 'intl' }); });
    if (state.academy && state.academy.ldl && Array.isArray(state.academy.ldl.lineup)) pools.push({ arr: state.academy.ldl.lineup, source: 'youth' });

    const all = [];
    const used = new Set();
    pools.forEach(({ arr, source }) => arr.forEach((p) => {
      if (!p || typeof p !== 'object' || !p.name) return;
      all.push({ p, source });
      used.add(String(p.name).toLowerCase());
    }));

    let seed = 2166136261;
    const seedStr = String(state.clubId || 'migrate');
    for (let i = 0; i < seedStr.length; i++) { seed ^= seedStr.charCodeAt(i); seed = Math.imul(seed, 16777619); }
    const rng = () => { seed = (Math.imul(seed ^ (seed >>> 13), 1274126177) >>> 0); return (seed % 100000) / 100000; };

    const cleanFictional = cleanFictionalData;

    let classified = 0, renamed = 0;
    all.forEach(({ p, source }) => {
      if (p.real == null) {
        const nameKey = String(p.name).toLowerCase();
        const isReal = realSet.has(nameKey) && (
          source === 'roster' ||
          (source === 'free' && p.nat && p.nat !== 'CN' && Array.isArray(p.realCareer) && p.realCareer.length > 0)
        );
        p.real = isReal;
        p.realKey = isReal ? p.name : null;
        classified++;
      } else if (p.real === true && !p.realKey) {
        p.realKey = p.name;
      }
      if (p.real === false) {
        const nameKey = String(p.name).toLowerCase();
        if (blocked.has(nameKey)) {
          used.delete(nameKey);
          const fresh = makeHandle(rng, used, { nat: p.nat === 'KR' || p.nat === 'VN' ? p.nat : 'CN' });
          used.add(fresh.toLowerCase());
          p.name = fresh;
          renamed++;
        }
        cleanFictional(p);
      } else if (p.real === true && L) {
        p.honors = (p.honors || []).filter((h) => h && h.inGame);
        delete p.realCareer;
        L.applyToPlayer(p, state.year || ERA_YEAR);
      }
    });
    return { classified, renamed };
  }

  // 虚构选手统一走原创 ID 合成器，不再从真实历史名单抽名
  function makeHandle(rng, used, opts) {
    if (RD.makeFictionalHandle) return RD.makeFictionalHandle(rng, used, opts);
    const blocked = RD.realIdBlocklist ? RD.realIdBlocklist() : new Set();
    let n = 1, out = `Rift${Math.floor(rng() * 9999)}`;
    while (isNameTaken(used, out) || blocked.has(out.toLowerCase())) { n++; out = `Rift${Math.floor(rng() * 9999)}${n}`; }
    used.add(out);
    return out;
  }

  function generatePlayer(rng, opts) {
    const role = opts.role;
    const target = opts.targetOvr;
    const age = opts.age;
    const off = ROLE_ATTR_OFFSET[role];
    const attrs = {
      mech: clamp(target + off.mech + gauss(rng) * 2.5, 35, 99),
      lane: clamp(target + off.lane + gauss(rng) * 2.5, 35, 99),
      fight: clamp(target + off.fight + gauss(rng) * 2.5, 35, 99),
      macro: clamp(target + off.macro + gauss(rng) * 2.5, 35, 99),
      consistency: clamp(target + 1 + gauss(rng) * 4, 35, 99),
      leadership: clamp(target + (age >= 24 ? 2 : -1) + gauss(rng) * 3.5, 30, 99)
    };
    // 校准核心属性，让 ovr 贴近目标
    for (let k = 0; k < 3; k++) {
      const diff = target - calcRoleOvr(attrs, role);
      if (Math.abs(diff) < 0.25) break;
      ['mech', 'lane', 'fight', 'macro'].forEach((a) => { attrs[a] = clamp(attrs[a] + diff * 0.9, 32, 99); });
    }
    ['mech', 'lane', 'fight', 'macro', 'consistency', 'leadership'].forEach((a) => { attrs[a] = round1(attrs[a]); });
    let ovr = calcOvr(attrs, role);

    let potential;
    if (age <= 19) potential = target + 7 + rng() * 9;
    else if (age <= 21) potential = target + 5 + rng() * 7;
    else if (age <= 23) potential = target + 2 + rng() * 6;
    else if (age <= 25) potential = target + 1 + rng() * 3;
    else potential = target + Math.round(rng() * 2);
    potential = clamp(Math.round(Math.max(ovr, potential)), ovr, 97);

    let trait = opts.trait;
    if (!trait) {
      if (opts.forceTrait && opts.forceTrait.length) trait = pick(opts.forceTrait, rng);
      else trait = rng() < 0.45 ? 'none' : pick(TRAIT_POOL, rng);
    }

    const pool = CHAMPIONS[role];
    const champs = shuffle(pool, rng).slice(0, 4);

    const p = {
      id: newId(rng),
      teamId: opts.teamId || null,
      name: (function () {
        const h = opts.forceName || makeHandle(rng, opts.used || new Set(), opts);
        if (opts.used) opts.used.add(h);
        return h;
      })(),
      // 真实身份由数据来源显式标记，绝不凭 ID 字符串推断；虚构选手永远不继承真实生涯/荣誉
      real: !!opts.real,
      realKey: opts.real ? (opts.realKey || opts.forceName || null) : null,
      role, age,
      attrs,
      ovr,
      potential,
      trait,
      champs,
      nat: opts.nat || (opts.real && opts.forceName && RD.originForName ? RD.originForName(opts.forceName) : 'CN'),
      localStatus: false,
      foreign: false,
      signedInLpl: false,
      form: round1(clamp((opts.isStarter ? 53 : 50) + rng() * 14, 40, 78)),
      morale: round1(clamp(58 + rng() * 16, 45, 85)),
      stamina: round1(88 + rng() * 12),
      injuryWeeks: 0,
      contractYears: opts.contractYears || 2,
      salary: 20,
      value: 0
    };
    p.value = marketValue(p);
    p.salary = Math.max(15, roundTo((expectedSalary(p) * (0.86 + rng() * 0.26)), 5));
    refreshPlayer(p);
    p.salary = Math.max(15, roundTo((expectedSalary(p) * (0.86 + rng() * 0.26)), 5));
    applyOrigin(p, opts.year || ERA_YEAR);
    return p;
  }

  function collectUsedNames(state) {
    const used = new Set();
    const add = (p) => { if (p && p.name) used.add(p.name); };
    Object.values(state.rosters || {}).forEach((roster) => (roster || []).forEach(add));
    (state.freeAgents || []).forEach(add);
    (state.youthSquad || []).forEach(add);
    if (state.youthIntake) (state.youthIntake.candidates || []).forEach(add);
    if (state.thirdTeam && Array.isArray(state.thirdTeam.squad)) state.thirdTeam.squad.forEach(add);
    if (state.thirdTeam && state.thirdTeam.intake) (state.thirdTeam.intake.candidates || []).forEach(add);
    if (state.intlLive && state.intlLive.rosters) Object.values(state.intlLive.rosters).forEach((r) => (r || []).forEach(add));
    if (state.academy && state.academy.ldl && Array.isArray(state.academy.ldl.lineup)) state.academy.ldl.lineup.forEach(add);
    return used;
  }

  // LPL 外援市场按年代目标规模：2013 无韩援；2014 韩援初潮；2015-2016 韩援潮顶峰；此后本土为主、适量韩援
  function krImportTargetForYear(year) {
    if (year <= 2013) return 0;
    if (year === 2014) return 5;
    if (year <= 2016) return 10;
    if (year <= 2021) return 6;
    return 5;
  }

  let _krLplSpanCache = null;
  function krLplSpan(name) {
    if (!_krLplSpanCache) {
      _krLplSpanCache = {};
      const rr = global.RiftRosters;
      if (rr && rr.rosters) {
        Object.keys(rr.rosters).forEach((y) => {
          const yr = Number(y);
          Object.values(rr.rosters[y]).forEach((r) => {
            Object.values(r).forEach((n) => {
              if (!n || !RD.originForName || RD.originForName(n) !== 'KR') return;
              const k = String(n).toLowerCase();
              if (!_krLplSpanCache[k]) _krLplSpanCache[k] = { minY: yr, maxY: yr };
              else {
                _krLplSpanCache[k].minY = Math.min(_krLplSpanCache[k].minY, yr);
                _krLplSpanCache[k].maxY = Math.max(_krLplSpanCache[k].maxY, yr);
              }
            });
          });
        });
      }
    }
    return _krLplSpanCache[String(name).toLowerCase()] || null;
  }

  function krPlausibleInYear(name, year) {
    const sp = krLplSpan(name);
    // 仅在该选手真实 LPL 生涯窗口前后 4 年内可作为「当年赴 LPL 的韩援候选」，杜绝跨年代乱入
    return sp ? (sp.minY <= year + 4 && sp.maxY >= year - 4) : false;
  }

  // 补充外部韩国引援候选到自由市场（均取自历史真实效力过 LPL 的韩国选手，未签约者赛季末返回韩国赛区）
  function ensureKoreanFreeAgents(state, rng, targetCount) {
    rng = rng || Math.random;
    state.freeAgents = state.freeAgents || [];
    applyOriginsToAll(state);
    const target = Math.max(0, targetCount == null ? krImportTargetForYear(state.year || ERA_YEAR) : targetCount);
    let guard = 0;
    while (guard++ < 30) {
      const krNow = state.freeAgents.filter((p) => p.nat === 'KR').length;
      if (krNow >= target) break;
      const used = collectUsedNames(state);
      const pool = (RD.KR_LPL_NAMES || []).filter((n) => !isNameTaken(used, n) && krPlausibleInYear(n, state.year || ERA_YEAR));
      if (!pool.length) break;
      const name = pick(pool, rng);
      const role = ROLES[state.freeAgents.length % ROLES.length];
      const eraBoost = (state.year >= 2014 && state.year <= 2016) ? 2 : 0;
      const targetOvr = clamp(65 + rng() * 19 + eraBoost, 62, 87);
      const age = 19 + Math.floor(rng() * 7);
      const p = generatePlayer(rng, {
        role, targetOvr, age, teamId: null, used, isStarter: false, forceName: name, real: true, nat: 'KR', contractYears: 1
      });
      if (global.RiftPlayerLore) global.RiftPlayerLore.applyToPlayer(p, state.year || ERA_YEAR);
      applyOrigin(p, state.year || ERA_YEAR);
      p.salary = Math.max(20, Math.round((expectedSalary(p) * 1.08) / 5) * 5);
      p.lckPool = true;
      p.signedInLpl = false;
      state.freeAgents.push(p);
    }
    return state.freeAgents;
  }

  /* ======================================================================
     4. 赛程与新建游戏
     ====================================================================== */
  function generateSchedule(teamIds) {
    const arr = teamIds.filter(Boolean).slice();
    if (arr.length < 2) return [];
    // 奇数队采用标准轮空圆阵：补一个 BYE 哨兵位凑成偶数，每周恰好一队轮空，杜绝自配对或越界配对
    const BYE = '__BYE__';
    if (arr.length % 2 === 1) arr.push(BYE);
    const n = arr.length;
    const firstHalf = [];
    for (let r = 0; r < n - 1; r++) {
      const pairs = [];
      for (let i = 0; i < n / 2; i++) {
        let a = arr[i], b = arr[n - 1 - i];
        if (r % 2 === 1) { const t = a; a = b; b = t; }
        if (a === BYE || b === BYE) continue;
        pairs.push({ homeId: a, awayId: b });
      }
      firstHalf.push(pairs);
      const fixed = arr[0];
      const rest = arr.slice(1);
      rest.unshift(rest.pop());
      arr.length = 0;
      arr.push(fixed, ...rest);
    }
    const secondHalf = firstHalf.map((pairs) => pairs.map((p) => ({ homeId: p.awayId, awayId: p.homeId })));
    const all = [...firstHalf, ...secondHalf];
    return all.map((pairs, idx) => ({
      week: idx + 1,
      matches: pairs.map((p, mi) => ({
        id: `w${idx + 1}_m${mi}`,
        week: idx + 1,
        homeId: p.homeId,
        awayId: p.awayId,
        played: false,
        homeScore: null,
        awayScore: null,
        winnerId: null,
        homeKills: 0,
        awayKills: 0
      }))
    }));
  }

  function buildRosterForTeam(team, rng, used) {
    const roster = [];
    const subPattern = team.subRoles || ['JGL', 'MID', 'SUP'];
    // 优先使用对应年份的真实历史首发 ID；无记录队伍（自建/虚构新军）走随机名池
    const hist = global.RiftRosters && global.RiftRosters.get(team.id, ERA_YEAR);
    // 多核心位置权重：team.baseOvr 直接定义“五人首发平均 OVR”（不再单明星 +6.3 造成全队虚高 2~3）
    const stars = (Array.isArray(team.starRoles) && team.starRoles.length ? team.starRoles : [team.starRole || 'MID'])
      .filter((r) => ROLES.indexOf(r) >= 0).filter((r, i, arr) => arr.indexOf(r) === i).slice(0, 4);
    if (!stars.length) stars.push('MID');
    const w = {};
    ROLES.forEach((r) => { w[r] = 1.35; });
    stars.forEach((r, i) => { w[r] = i === 0 ? 2.5 : 2.1; });
    const meanW = mean(ROLES.map((r) => w[r]));
    const rawNoise = ROLES.map(() => gauss(rng) * 0.5);
    const meanNoise = mean(rawNoise);
    const roleTarget = {};
    ROLES.forEach((r, i) => {
      roleTarget[r] = clamp(team.baseOvr + (w[r] - meanW) * 3.0 + (rawNoise[i] - meanNoise), Math.max(55, team.baseOvr - 10), Math.min(94, team.baseOvr + 7));
    });

    ROLES.forEach((role) => {
      const starIdx = stars.indexOf(role);
      const isStar = starIdx >= 0;
      const target = roleTarget[role];
      const age = isStar ? 21 + Math.floor(rng() * 5) : 20 + Math.floor(rng() * 7);
      const p = generatePlayer(rng, {
        role, targetOvr: clamp(target, 58, 93), age, teamId: team.id, used, isStarter: true,
        forceName: hist ? hist[role] : null,
        real: !!(hist && hist[role]),
        forceTrait: isStar ? ['bigheart', 'commander', 'clutch', 'steady'] : null,
        contractYears: isStar ? 2 + Math.floor(rng() * 3) : 1 + Math.floor(rng() * 4)
      });
      if (isStar) {
        p.attrs.consistency = clamp(round1(Math.max(p.attrs.consistency, p.ovr - 1 + rng() * 3)), 40, 99);
      }
      // 首发开局状态收敛在窄带，避免随机 form/morale 抹平球队之间校准好的实力差距
      p.form = round1(55 + rng() * 5);
      p.morale = round1(61 + rng() * 6);
      refreshPlayer(p);
      if (p.real === true && hist) {
        const rc = (global.RiftRosters && global.RiftRosters.careerFor ? global.RiftRosters.careerFor(p.realKey || p.name) : null) || [];
        const pre = rc.filter((c) => c.year < ERA_YEAR);
        if (pre.length) p.realCareer = pre;
      }
      // 真实生涯库：年龄、国籍、招牌英雄、历史荣誉与履历简介（OVR 仍由下方五人收敛闭环精确对齐）
      if (p.real === true && global.RiftPlayerLore) {
        const L = global.RiftPlayerLore;
        L.applyToPlayer(p, ERA_YEAR);
        const bias = L.peakBiasFor(p.realKey || p.name, ERA_YEAR) || 0;
        if (bias) {
          ['mech', 'lane', 'fight', 'macro'].forEach((a) => { p.attrs[a] = clamp(round1(p.attrs[a] + bias * 0.7), 30, 99); });
          refreshPlayer(p);
        }
        L.applyToPlayer(p, ERA_YEAR);
      }
      p.signedInLpl = true;
      applyOrigin(p, ERA_YEAR);
      roster.push(p);
    });

    // 替补：优先使用真实轮换选手（含真实 ID 与国籍），其余按本土替补生成
    const benchList = (global.RiftRosters && global.RiftRosters.getBench) ? global.RiftRosters.getBench(team.id, ERA_YEAR) : [];
    const benchByRole = {};
    benchList.forEach((b) => { if (!benchByRole[b.role]) benchByRole[b.role] = b.name; });
    subPattern.forEach((role) => {
      const target = team.baseOvr - 8.5 + gauss(rng) * 1.3 - (hist ? 0.8 : 0);
      const age = 18 + Math.floor(rng() * 6);
      const realBench = benchByRole[role] || null;
      delete benchByRole[role];
      const p = generatePlayer(rng, {
        role, targetOvr: clamp(target, 55, 86), age, teamId: team.id, used, isStarter: false,
        contractYears: 1 + Math.floor(rng() * 3), forceName: realBench || undefined, real: !!realBench, nat: realBench ? undefined : 'CN'
      });
      if (global.RiftPlayerLore) global.RiftPlayerLore.applyToPlayer(p, ERA_YEAR);
      p.signedInLpl = true;
      applyOrigin(p, ERA_YEAR);
      roster.push(p);
    });

    // 团队五人平均 OVR 精确收敛闭环：收敛到实际最优合规五人组（含外援 ≤2 规则），五人平均 OVR 精确等于 team.baseOvr
    const lineupIds = bestLineupFromPool(roster);
    const byId = {};
    roster.forEach((p) => { byId[p.id] = p; });
    const starters = ROLES.map((r) => byId[lineupIds[r]]).filter(Boolean);
    const bumpOvr = (p, dir, minAttrFloor) => {
      const weights = ROLE_WEIGHTS[p.role] || { mech: 0.25 };
      const order = Object.keys(weights).sort((a, b) => weights[b] - weights[a]);
      const before = p.ovr;
      for (let k = 0; k < order.length; k++) {
        const a = order[k];
        const wA = weights[a] || 0.2;
        const step = Math.max(1, Math.ceil(1 / wA));
        const oldVal = p.attrs[a];
        p.attrs[a] = clamp(round1(oldVal + dir * step), minAttrFloor || 30, 99);
        refreshPlayer(p);
        if (p.ovr !== before) return true;
        p.attrs[a] = oldVal;
      }
      return false;
    };
    for (let iter = 0; iter < 8; iter++) {
      const curMean = mean(starters.map((p) => p.ovr));
      const diff = team.baseOvr - curMean;
      if (Math.abs(diff) < 0.06) break;
      starters.forEach((p) => {
        ['mech', 'lane', 'fight', 'macro'].forEach((a) => { p.attrs[a] = clamp(round1(p.attrs[a] + diff * 0.96), 30, 99); });
        refreshPlayer(p);
      });
    }
    const targetOvrSum = Math.round(team.baseOvr * 5);
    for (let iter = 0; iter < 200; iter++) {
      const sum = starters.reduce((s, p) => s + p.ovr, 0);
      if (sum === targetOvrSum) break;
      const dir = sum < targetOvrSum ? 1 : -1;
      for (let k = 0; k < starters.length; k++) {
        if (bumpOvr(starters[(iter + k) % starters.length], dir)) break;
      }
    }
    // 未入选首发的其余选手压回替补档，保证 getBestLineup 稳定选中同一套五人
    const chosenIds = new Set(starters.map((p) => p.id));
    const subCapOvr = Math.max(55, Math.round(team.baseOvr - 8.5));
    roster.forEach((p) => {
      if (chosenIds.has(p.id)) return;
      for (let k = 0; k < 30 && p.ovr > subCapOvr; k++) { if (!bumpOvr(p, -1)) break; }
    });
    starters.forEach((p) => {
      p.isStarter = true;
      p.potential = Math.max(p.potential, p.ovr);
      p.value = marketValue(p);
      p.salary = Math.max(25, roundTo(expectedSalary(p) * (0.95 + rng() * 0.14), 5));
    });
    return roster;
  }

  function createObjectives(team, cash) {
    return {
      targetRank: team.targetRank,
      targetFinish: team.targetFinish,
      financeTarget: team.financeTarget,
      baseTargetRank: team.targetRank,
      baseTargetFinish: team.targetFinish,
      openingCash: cash
    };
  }

  /* ------------------------------ 自建队伍 ------------------------------ */
  function makeCustomTeam(cfg, rng) {
    cfg = cfg || {};
    const budgets = CUSTOM_TEAM.budgets;
    const budget = budgets.find((b) => b.id === cfg.budget) || budgets[1];
    const ci = clamp(Number(cfg.colorIndex) || 0, 0, CUSTOM_TEAM.colors.length - 1);
    const color = CUSTOM_TEAM.colors[ci];
    const name = String(cfg.name || '').trim().slice(0, 24) || CUSTOM_TEAM.defaultName;
    const code = String(cfg.code || 'NEW').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) || 'NEW';
    const glyph = String(cfg.glyph || '').trim().slice(0, 1) || name.slice(0, 1);
    const city = CUSTOM_TEAM.cities.includes(cfg.city) ? cfg.city : CUSTOM_TEAM.cities[0];
    const en = String(cfg.en || '').trim().toUpperCase().slice(0, 24) || CUSTOM_TEAM.defaultEn;
    const logo = (typeof cfg.logo === 'string' && cfg.logo.startsWith('data:image/')) ? cfg.logo : null;
    const starRole = ROLES.includes(cfg.starRole) ? cfg.starRole : 'MID';
    return {
      id: CUSTOM_TEAM.id, code, name, en, city, glyph, logo,
      colors: { primary: color.primary, secondary: color.secondary },
      tier: 'D', tierLabel: '自建新军', rep: budget.rep, baseOvr: budget.baseOvr, starRole,
      cash: budget.cash, fanbase: budget.fanbase, initialChem: 58,
      facilities: { training: 1, analysis: 1, medical: 1, academy: 1, business: 1 },
      targetRank: budget.targetRank, targetFinish: budget.targetFinish, financeTarget: budget.financeTarget,
      arena: `${city} · ${name} Arena`, motto: 'The name is ours to write',
      desc: `由 ${String(cfg.managerName || '新任经理')} 亲手创建的新军，从 ${RD.leagueForYear('secondary', cfg.year).fullName} 起步。没有历史包袱，也没有捷径——青训、引援与战术，都要一砖一瓦搭起来。`,
      tactics: { style: 'balanced', tempo: 'standard', focus: 'balanced' },
      subRoles: ['JGL', 'MID', 'SUP'], emoji: 'star',
      custom: true, budgetId: budget.id, initialBoard: budget.board,
      foundedYear: cfg.year || ERA_YEAR
    };
  }

  /* ------------------------------ 生涯履历归档 ------------------------------ */
  // 赛季结束（开启新赛季前）把本季 seasonStats 写入每名球员的 career 数组，保留最近 6 季
  function recordSeasonCareers(state) {
    const year = state.year || ERA_YEAR;
    const findP = (pid) => {
      let p = (state.rosters[state.clubId] || []).find((x) => x.id === pid);
      if (p) return p;
      for (const t of Object.keys(state.rosters || {})) {
        if (t === state.clubId) continue;
        p = (state.rosters[t] || []).find((x) => x.id === pid);
        if (p) return p;
      }
      return (state.freeAgents || []).find((x) => x.id === pid) || null;
    };
    Object.keys(state.seasonStats || {}).forEach((pid) => {
      const st = state.seasonStats[pid];
      if (!st || !st.games) return;
      const p = findP(pid);
      if (!p) return;
      p.career = (p.career || []).slice(-5);
      p.career.push({
        season: state.season || 1, year, teamId: p.teamId || null,
        games: st.games, wins: st.wins || 0, mvps: st.mvps || 0,
        avg: st.games ? round1(st.ratingSum / st.games) : 0
      });
    });
  }

  /* ======================================================================
     18. 国际赛事（季中冠军赛 MSI / 全球总决赛 Worlds）
     ====================================================================== */
  // 赛区强度年代曲线：LCK 早年统治 → 2018 后 LPL 崛起 → 2022+ 多元竞争
  const INTL_REGION_CURVES = {
    LCK: [[2013, 87], [2015, 90], [2017, 88.5], [2020, 87], [2022, 85], [2026, 86.5]],
    LEC: [[2013, 78.5], [2016, 80], [2019, 82], [2022, 80], [2026, 78.5]],
    LCS: [[2013, 80], [2016, 79.5], [2019, 79], [2022, 77], [2026, 75.5]],
    PCS: [[2013, 74], [2018, 75], [2024, 73], [2026, 72]],
    LTA: [[2025, 76], [2026, 75.2]],
    LCP: [[2025, 73.2], [2026, 72.5]],
    CBLOL: [[2013, 68], [2026, 66.5]]
  };
  const INTL_SLOT_REGIONS = ['LCK', 'LCK', 'LCK', 'LEC', 'LEC', 'LCS', 'PCS'];
  const INTL_ROUND_NAMES = ['1/4决赛', '半决赛', '总决赛'];
  // 赛区在不同年代的名称：2013-2014 韩国为 OGN，2019 前欧美为 EU LCS / NA LCS，2025 起亚太合并为 LCP
  function intlRegionLabel(region, year) {
    if (region === 'LCK' && year < 2015) return 'OGN';
    if (region === 'LEC' && year < 2019) return 'EU LCS';
    if (region === 'LCS' && year < 2019) return 'NA LCS';
    if (region === 'PCS') return year >= 2025 ? 'LCP' : (year >= 2022 ? 'PCS / VCS' : 'LMS / VCS');
    if (region === 'CBLOL' && year < 2022) return 'CBLOL / LLA';
    return region;
  }

  function intlPowerAt(region, year) {
    const curve = INTL_REGION_CURVES[region] || INTL_REGION_CURVES.PCS;
    if (year <= curve[0][0]) return curve[0][1];
    for (let i = 1; i < curve.length; i++) {
      if (year <= curve[i][0]) {
        const y0 = curve[i - 1][0], v0 = curve[i - 1][1];
        const y1 = curve[i][0], v1 = curve[i][1];
        return v0 + (v1 - v0) * (year - y0) / (y1 - y0);
      }
    }
    return curve[curve.length - 1][1];
  }

  // 荣誉室：仅记录玩家执教俱乐部的奖杯
  function addHonor(state, year, type, name, note) {
    state.honors = state.honors || [];
    if (state.honors.some((h) => h.type === type && h.year === year)) return;
    state.honors.push({ year, type, name, note: note || '' });
  }

  // ===================== 多阶段国际赛引擎（MSI / Worlds / 2020 MSC） =====================
  // 状态挂载于 state.intlLive（可完整 JSON 序列化），不修改 S.phase 枚举，也不污染 state.teams 积分榜。
  const INTL_HONOR_LABEL = { msi: '季中冠军赛', msc: '季中杯（MSC）', firststand: '全球先锋赛', worlds: '全球总决赛' };

  function lore() { return global.RiftPlayerLore || null; }

  function regionDefaultNat(region) {
    switch (region) {
      case 'LCK': return 'KR';
      case 'LEC': return 'EU';
      case 'LCS': case 'LTA': return 'NA';
      case 'LCP': return 'TW';
      case 'VCS': return 'VN';
      case 'PCS': return 'TW';
      case 'LJL': return 'JP';
      case 'CBLOL': case 'LLA': return 'BR';
      default: return 'EU';
    }
  }

  function playerNatByRegion(p, region) {
    const L = lore();
    if (p.real === true && L && L.natFor) p.nat = L.natFor(p.realKey || p.name);
    if (!p.nat || (p.nat === 'CN' && region !== 'LPL')) p.nat = regionDefaultNat(region);
    p.localStatus = false;
    p.foreign = p.nat !== 'CN';
    return p;
  }

  function convergeFiveOvr(starters, baseOvr) {
    const list = (starters || []).filter(Boolean);
    if (list.length !== 5) return;
    const bump = (p, dir) => {
      const weights = ROLE_WEIGHTS[p.role] || { mech: 0.25 };
      const order = Object.keys(weights).sort((a, b) => weights[b] - weights[a]);
      const before = p.ovr;
      for (let k = 0; k < order.length; k++) {
        const a = order[k], wA = weights[a] || 0.2;
        const step = Math.max(1, Math.ceil(1 / wA));
        const oldVal = p.attrs[a];
        p.attrs[a] = clamp(round1(oldVal + dir * step), 30, 99);
        refreshPlayer(p);
        if (p.ovr !== before) return true;
        p.attrs[a] = oldVal;
      }
      return false;
    };
    for (let iter = 0; iter < 8; iter++) {
      const diff = baseOvr - mean(list.map((p) => p.ovr));
      if (Math.abs(diff) < 0.08) break;
      list.forEach((p) => {
        ['mech', 'lane', 'fight', 'macro'].forEach((a) => { p.attrs[a] = clamp(round1(p.attrs[a] + diff * 0.96), 30, 99); });
        refreshPlayer(p);
      });
    }
    const targetSum = Math.round(baseOvr * 5);
    for (let iter = 0; iter < 240; iter++) {
      const s = list.reduce((acc, p) => acc + p.ovr, 0);
      if (s === targetSum) break;
      const dir = s < targetSum ? 1 : -1;
      for (let k = 0; k < list.length; k++) {
        if (bump(list[(iter + k) % list.length], dir)) break;
      }
    }
    list.forEach((p) => {
      p.isStarter = true;
      p.potential = Math.max(p.potential, p.ovr);
      p.value = marketValue(p);
      refreshPlayer(p);
    });
  }

  function applyLoreSafe(p, year) {
    if (p && p.real === false) return p;
    const L = lore();
    if (L && L.applyToPlayer) L.applyToPlayer(p, year);
    return p;
  }

  function buildFiveRealPlayers(rng, teamId, baseOvr, roleNames, year, region, isLplClub, usedGlobal) {
    const players = [];
    ROLES.forEach((role, i) => {
      const nm = roleNames[role] || ('Player' + i);
      const target = clamp(baseOvr + ((role === 'MID' || role === 'ADC') ? 1.4 : -0.35) + (rng() * 1.6 - 0.8), 55, 94);
      const p = generatePlayer(rng, {
        role, targetOvr: target, age: 21, teamId, used: (usedGlobal instanceof Set ? usedGlobal : null), isStarter: true,
        forceName: nm, real: true, contractYears: 2
      });
      applyLoreSafe(p, year);
      if (isLplClub) {
        p.signedInLpl = true;
        applyOrigin(p, year);
      } else {
        playerNatByRegion(p, region);
      }
      p.intl = true;
      p.form = round1(56 + rng() * 6);
      p.morale = round1(62 + rng() * 8);
      p.stamina = round1(92 + rng() * 8);
      refreshPlayer(p);
      players.push(p);
    });
    convergeFiveOvr(players, baseOvr);
    return players;
  }

  function intlRegionPriority(region) {
    if (region === 'LCK') return 0;
    if (region === 'LEC') return 1;
    if (region === 'LCS') return 2;
    if (region === 'PCS') return 3;
    return 4;
  }

  function buildExternalTeamFromEntry(entry, idx, year, rng, usedCodes, usedPlayers) {
    let code = entry.code || ('T' + idx);
    let id = 'I_' + code;
    const tier = Number(entry.tier || 2);
    const tierBonus = tier === 1 ? 1.2 : tier === 2 ? -0.5 : -3.5;
    const baseOvr = round1(clamp(intlPowerAt(entry.region, year) + tierBonus + (rng() * 1.4 - 0.7), 67, 92));
    const team = {
      id, code, name: entry.name, en: String(entry.name).toUpperCase(), region: entry.region,
      city: intlRegionLabel(entry.region, year), glyph: String(code).slice(0, 1), year,
      colors: (entry.colors || (RD.EXPANSION_COLORS && RD.EXPANSION_COLORS[(idx * 3 + year) % RD.EXPANSION_COLORS.length])) || { primary: '#475569', secondary: '#1e293b' },
      tier: 'B', tierLabel: intlRegionLabel(entry.region, year) + ' 参赛队', rep: 4, baseOvr,
      starRole: ['MID', 'ADC', 'JGL'][idx % 3], cash: 4000, fanbase: 60, initialChem: 62,
      facilities: { training: 2, analysis: 2, medical: 2, academy: 2, business: 2 },
      targetRank: 4, targetFinish: 3, financeTarget: 900,
      arena: `${intlRegionLabel(entry.region, year)} Arena`, motto: 'For the region',
      desc: `${entry.name} · ${year} 年 ${intlRegionLabel(entry.region, year)} 真实国际赛阵容。`,
      tactics: { style: pick(['early', 'macro', 'teamfight', 'scaling'], rng), tempo: pick(['standard', 'aggressive', 'flexible'], rng), focus: 'balanced' },
      subRoles: [], intl: true, foundedYear: year
    };
    const roster = buildFiveRealPlayers(rng, id, baseOvr, entry.roster || {}, year, entry.region, false, usedCodes._allNames || null);
    return { team, roster };
  }

  function buildProxyLplTeam(lplClub, year, rng, usedGlobal) {
    // lplClub: buildLeagueTeams 返回的真实俱乐部对象
    const hist = global.RiftRosters && global.RiftRosters.get ? global.RiftRosters.get(lplClub.id, year) : null;
    const baseOvr = lplClub.baseOvr || 82;
    const team = Object.assign({}, lplClub, {
      proxyLpl: true, intl: true, year,
      tactics: { style: lplClub.style || 'balanced', tempo: 'standard', focus: 'balanced' }
    });
    const roster = buildFiveRealPlayers(rng, team.id, baseOvr, hist || {}, year, 'LPL', true, usedGlobal);
    return { team, roster };
  }

  function teamByIdInEvent(state, ev, id) {
    if (!id) return null;
    const ext = (ev.teams || []).find((t) => t.id === id);
    if (ext) return ext;
    return (state.teams || []).find((t) => t.id === id) || TEAM_MAP[id] || null;
  }

  // 去重筛选非 LPL 真实参赛队伍：同一选手同一届只出现在一队，且不与玩家自家现役选手重名
  function makeIntlPoolSelector(rawPool, year, state, rng) {
    const L = lore();
    const canonOf = (n) => (L && L.canon ? L.canon(n) : n);
    const usedCodes = new Set();
    const usedPlayers = new Set();
    (state.rosters && state.rosters[state.clubId] || []).forEach((p) => { if (p && p.real !== false) usedPlayers.add(String(canonOf(p.name)).toLowerCase()); });
    // 同 tier 内按主要赛区优先，再用确定性种子打散顺序
    const prepared = rawPool.map((e, idx) => ({ e, k: rng(), idx })).sort((a, b) =>
      (Number(a.e.tier || 2) - Number(b.e.tier || 2)) || (intlRegionPriority(a.e.region) - intlRegionPriority(b.e.region)) || (a.k - b.k)
    ).map((x) => x.e);
    const takenEntries = [];
    function canTake(e) {
      if (!e || usedCodes.has(String(e.code).toUpperCase())) return false;
      const names = ROLES.map((r) => e.roster && e.roster[r]).filter(Boolean).map((n) => String(canonOf(n)).toLowerCase());
      if (new Set(names).size !== names.length) return false;
      return names.every((k) => !usedPlayers.has(k));
    }
    function markTake(e) {
      usedCodes.add(String(e.code).toUpperCase());
      takenEntries.push(e);
      ROLES.forEach((r) => { if (e.roster && e.roster[r]) usedPlayers.add(String(canonOf(e.roster[r])).toLowerCase()); });
    }
    function pickByRegionQuotas(quotas) {
      const picked = [];
      Object.keys(quotas).forEach((region) => {
        let need = quotas[region];
        for (let i = 0; i < prepared.length && need > 0; i++) {
          const e = prepared[i];
          if (e.region !== region || takenEntries.includes(e)) continue;
          if (canTake(e)) { markTake(e); picked.push(e); need--; }
        }
      });
      return picked;
    }
    function takeCount(n, excludeEntries) {
      const excl = excludeEntries || [];
      const out = [];
      for (let i = 0; i < prepared.length && out.length < n; i++) {
        const e = prepared[i];
        if (takenEntries.includes(e) || excl.includes(e)) continue;
        if (canTake(e)) { markTake(e); out.push(e); }
      }
      return out;
    }
    return { prepared, takenEntries, pickByRegionQuotas, takeCount, canTake };
  }

  function splitBalanced(ids, nGroups) {
    const groups = Array.from({ length: nGroups }, () => []);
    ids.forEach((id, i) => groups[i % nGroups].push(id));
    return groups.filter((g) => g.length > 0);
  }

  function makeRRStage(key, name, groups, groupNames, advancePerGroup, bestOf, desc) {
    return {
      key, name, kind: 'roundRobin', bestOf: bestOf || 1, desc: desc || '', status: 'pending',
      groups, groupNames: groupNames || groups.map((_, i) => (String.fromCharCode(65 + i) + '组')),
      advancePerGroup: Array.isArray(advancePerGroup) ? advancePerGroup : groups.map(() => advancePerGroup),
      matches: [], groupStandings: [], qualifierGroups: [], qualifiers: []
    };
  }

  function makeQualifyStage(key, name, rule, bestOf, desc) {
    return { key, name, kind: 'qualifyMatches', rule, bestOf: bestOf || 5, desc: desc || '', status: 'pending', directQualifiers: [], matches: [], qualifiers: [] };
  }

  function makeElimStage(key, name, roundLabels, bestOf, pairMode, desc) {
    return { key, name, kind: 'singleElim', roundLabels, bestOf: bestOf || 5, pairMode, desc: desc || '', status: 'pending', matches: [], qualifiers: [] };
  }

  function makeDoubleElimStage(key, name, seedIds, bestOf, desc) {
    return { key, name, kind: 'doubleElim', bestOf: bestOf || 5, seedIds, desc: desc || '', status: 'pending', matches: [], qualifiers: [] };
  }

  function makeSwissStage(key, name, seedIds, desc) {
    return { key, name, kind: 'swiss', bestOf: 1, seedIds, desc: desc || '', status: 'pending', currentRound: 1, maxRounds: 5, records: {}, pairedKeys: [], matches: [], qualifiers: [] };
  }

  // Berger 轮转型循环对阵
  function roundRobinSchedule(ids) {
    const list = ids.slice();
    if (list.length % 2) list.push(null);
    const n = list.length, out = [];
    for (let r = 0; r < n - 1; r++) {
      const pairs = [];
      for (let i = 0; i < n / 2; i++) {
        const a = list[i], b = list[n - 1 - i];
        if (a && b) pairs.push([a, b]);
      }
      out.push(pairs);
      list.splice(1, 0, list.pop());
    }
    return out;
  }

  function refreshGroupStandings(stage) {
    stage.groupStandings = stage.groups.map((gIds, gi) => {
      const rows = {};
      gIds.forEach((id, idx) => { rows[id] = { teamId: id, w: 0, l: 0, gf: 0, ga: 0, gd: 0, seedIdx: idx, place: 1, qualified: false }; });
      stage.matches.filter((m) => m.groupIdx === gi && m.played).forEach((m) => {
        if (rows[m.a] && rows[m.b]) {
          const A = rows[m.a], B = rows[m.b];
          A.gf += m.homeWins; A.ga += m.awayWins;
          B.gf += m.awayWins; B.ga += m.homeWins;
          if (m.winnerId === m.a) { A.w++; B.l++; } else { B.w++; A.l++; }
        }
      });
      const arr = Object.values(rows);
      arr.forEach((r) => { r.gd = r.gf - r.ga; });
      arr.sort((a, b) => {
        if (b.w !== a.w) return b.w - a.w;
        // 两队同分看相互战绩
        const tied = arr.filter((x) => x.w === a.w && x.l === a.l);
        if (tied.length === 2) {
          const hm = stage.matches.find((m) => m.played && m.groupIdx === gi && ((m.a === a.teamId && m.b === b.teamId) || (m.b === a.teamId && m.a === b.teamId)));
          if (hm) { if (hm.winnerId === a.teamId && hm.winnerId !== b.teamId) return -1; if (hm.winnerId === b.teamId) return 1; }
        }
        if (b.gd !== a.gd) return b.gd - a.gd;
        if (b.gf !== a.gf) return b.gf - a.gf;
        return a.seedIdx - b.seedIdx;
      });
      arr.forEach((r, i) => { r.place = i + 1; r.qualified = i < (stage.advancePerGroup[gi] || 0); });
      return arr;
    });
  }

  function newMatchObj(id, a, b, bestOf, extra) {
    return Object.assign({
      id, a: a || null, b: b || null, bestOf: bestOf || 1,
      played: false, homeWins: 0, awayWins: 0, winnerId: null, loserId: null, scoreText: '', mvp: null, eliminates: true
    }, extra || {});
  }

  function buildElimSlots(pairs, roundLabels, bestOf) {
    const slots = [];
    let curMatches = pairs.map((p) => [{ type: 'team', id: p[0] }, { type: 'team', id: p[1] }]);
    for (let r = 0; r < roundLabels.length; r++) {
      const roundStartSlot = slots.length;
      curMatches.forEach((pair, i) => {
        const isFinal = r === roundLabels.length - 1;
        const isSemi = r === roundLabels.length - 2 && roundLabels.length > 1;
        slots.push({
          slot: roundStartSlot + i, roundIdx: r, roundLabel: roundLabels[r],
          label: isFinal ? '总决赛' : (isSemi ? '半决赛' : roundLabels[r]),
          bestOf, srcA: pair[0], srcB: pair[1], eliminates: true, isChampionshipFinal: isFinal, isFinalMatch: isFinal
        });
      });
      const next = [];
      for (let i = 0; i < curMatches.length; i += 2) {
        next.push([{ type: 'slotWinner', slot: roundStartSlot + i }, { type: 'slotWinner', slot: roundStartSlot + i + 1 }]);
      }
      curMatches = next;
    }
    return slots;
  }

  function buildDoubleElimSlots(seedIds, bestOf) {
    const S = (i) => ({ type: 'seed', idx: i });
    const W = (slot) => ({ type: 'slotWinner', slot });
    const L = (slot) => ({ type: 'slotLoser', slot });
    const raw = [
      { roundLabel: '胜者组第一轮', label: '胜者组第一轮 · M1', srcA: S(0), srcB: S(7), eliminates: false },
      { roundLabel: '胜者组第一轮', label: '胜者组第一轮 · M2', srcA: S(3), srcB: S(4), eliminates: false },
      { roundLabel: '胜者组第一轮', label: '胜者组第一轮 · M3', srcA: S(1), srcB: S(6), eliminates: false },
      { roundLabel: '胜者组第一轮', label: '胜者组第一轮 · M4', srcA: S(2), srcB: S(5), eliminates: false },
      { roundLabel: '败者组第一轮', label: '败者组第一轮 · M1', srcA: L(0), srcB: L(3), eliminates: true },
      { roundLabel: '败者组第一轮', label: '败者组第一轮 · M2', srcA: L(1), srcB: L(2), eliminates: true },
      { roundLabel: '胜者组半决赛', label: '胜者组半决赛 · M1', srcA: W(0), srcB: W(1), eliminates: false },
      { roundLabel: '胜者组半决赛', label: '胜者组半决赛 · M2', srcA: W(2), srcB: W(3), eliminates: false },
      { roundLabel: '败者组第二轮', label: '败者组第二轮 · M1', srcA: W(4), srcB: L(7), eliminates: true },
      { roundLabel: '败者组第二轮', label: '败者组第二轮 · M2', srcA: W(5), srcB: L(6), eliminates: true },
      { roundLabel: '胜者组决赛', label: '胜者组决赛', srcA: W(6), srcB: W(7), eliminates: false },
      { roundLabel: '败者组半决赛', label: '败者组半决赛', srcA: W(8), srcB: W(9), eliminates: true },
      { roundLabel: '败者组决赛', label: '败者组决赛', srcA: W(11), srcB: L(10), eliminates: true },
      { roundLabel: '总决赛', label: '总决赛 · 冠军之争', srcA: W(10), srcB: W(12), eliminates: true, isChampionshipFinal: true, isFinalMatch: true }
    ];
    return raw.map((r, i) => Object.assign({ slot: i, roundIdx: i, bestOf }, r));
  }

  function resolveSrc(src, ev, stage, prevStage) {
    if (!src) return null;
    if (src.type === 'team') return src.id || null;
    if (src.type === 'seed') return stage.seedIds[src.idx] || null;
    if (src.type === 'slotWinner' || src.type === 'slotLoser') {
      const m = stage.matches.find((x) => x.slot === src.slot);
      if (!m || !m.played) return null;
      return src.type === 'slotWinner' ? m.winnerId : m.loserId;
    }
    return null;
  }

  function syncElimSlots(stage) {
    const bySlot = {};
    stage.matches.forEach((m) => { bySlot[m.slot] = m; });
    stage.matches.forEach((m) => {
      if (!m.a) m.a = resolveSrc(m.srcA, null, stage, null);
      if (!m.b) m.b = resolveSrc(m.srcB, null, stage, null);
      if (m.a && m.b) m.ready = true;
    });
  }

  function swissMatchBestOf(stage, a, b) {
    const ra = stage.records[a], rb = stage.records[b];
    if (!ra || !rb) return 1;
    return (ra.w === 2 || ra.l === 2 || rb.w === 2 || rb.l === 2) ? 3 : 1;
  }

  function pairSwissBucket(arr, pairedKeys) {
    const used = new Set();
    const pairs = [];
    let guard = 0;
    function dfs() {
      if (guard++ > 4000) return false;
      const a = arr.find((x) => !used.has(x));
      if (!a) return true;
      used.add(a);
      const cands = arr.filter((b) => b !== a && !used.has(b) && !pairedKeys.has([a, b].sort().join('|')));
      // 打乱候选顺序避免总是固定配对
      const ranked = cands.map((b) => ({ b, k: Math.sin(b.length * 13.7 + a.length * 7.3 + guard) })).sort((x, y) => x.k - y.k);
      for (const { b } of ranked) {
        used.add(b); pairs.push([a, b]);
        if (dfs()) return true;
        pairs.pop(); used.delete(b);
      }
      used.delete(a);
      return false;
    }
    if (dfs()) return pairs;
    // 放宽已交手限制兜底
    const rest = arr.slice();
    const out = [];
    while (rest.length >= 2) out.push([rest.shift(), rest.shift()]);
    return out;
  }

  function buildSwissRound(stage, roundNum) {
    const active = stage.seedIds.filter((id) => { const r = stage.records[id]; return r.w < 3 && r.l < 3; });
    const buckets = {};
    active.forEach((id) => {
      const r = stage.records[id], k = r.w + '-' + r.l;
      (buckets[k] = buckets[k] || []).push(id);
    });
    const keys = Object.keys(buckets).sort((x, y) => {
      const [xw, xl] = x.split('-').map(Number), [yw, yl] = y.split('-').map(Number);
      return yw !== xw ? yw - xw : xl - yl;
    });
    const pairs = [];
    let leftover = [];
    keys.forEach((k) => {
      let list = leftover.concat(buckets[k]);
      leftover = [];
      if (list.length % 2 === 1) leftover.push(list.pop());
      if (list.length) pairs.push(...pairSwissBucket(list, new Set(stage.pairedKeys)));
    });
    if (leftover.length >= 2) {
      while (leftover.length >= 2) pairs.push([leftover.shift(), leftover.shift()]);
    }
    // 按种子序排序同轮对阵，首轮 Pool 对阵固定更清晰
    pairs.forEach((p) => {
      const key = [p[0], p[1]].sort().join('|');
      if (!stage.pairedKeys.includes(key)) stage.pairedKeys.push(key);
    });
    return pairs.map((p, i) => {
      const bestOf = swissMatchBestOf(stage, p[0], p[1]);
      return newMatchObj(`${stage.key}_r${roundNum}_m${i}`, p[0], p[1], bestOf, {
        roundIdx: roundNum - 1, roundLabel: `瑞士轮 第${roundNum}轮`, label: `瑞士轮第${roundNum}轮 · 第${i + 1}场`,
        swissRound: roundNum, eliminates: false, recordBefore: (stage.records[p[0]].w + '-' + stage.records[p[0]].l) + ' vs ' + (stage.records[p[1]].w + '-' + stage.records[p[1]].l)
      });
    });
  }

  function initStage(state, ev, idx) {
    const stage = ev.stages[idx];
    ev.stageIdx = idx;
    stage.status = 'active';
    const prev = idx > 0 ? ev.stages[idx - 1] : null;
    if (stage.kind === 'roundRobin') {
      if (!stage.matches.length) {
        if (stage.mainGroupMerge) {
          const pool = prev ? (prev.qualifiers || []) : [];
          const teamsAll = stage.mainGroupMerge.directIds.slice();
          const infoOf = (id) => teamByIdInEvent(state, ev, id) || {};
          const regOf = (id) => infoOf(id).intl ? (infoOf(id).region || 'INTL') : 'LPL';
          const groups = [[], [], [], []];
          const seedOrder = [0, 1, 2, 3, 3, 2, 1, 0, 0, 1, 2, 3];
          teamsAll.slice(0, 12).forEach((id, i) => {
            let gi = seedOrder[i] || 0;
            if (groups[gi].some((x) => regOf(x) === regOf(id))) {
              const cand = [0, 1, 2, 3].find((g) => groups[g].length < 3 && !groups[g].some((x) => regOf(x) === regOf(id)));
              if (cand != null) gi = cand;
            }
            groups[gi].push(id);
          });
          teamsAll.slice(12).concat(pool).forEach((id) => {
            const cand = [0, 1, 2, 3].sort((a, b) => {
              const ca = groups[a].filter((x) => regOf(x) === regOf(id)).length, cb = groups[b].filter((x) => regOf(x) === regOf(id)).length;
              return ca !== cb ? ca - cb : groups[a].length - groups[b].length;
            });
            groups[cand[0]].push(id);
          });
          stage.groups = groups.filter((g) => g.length);
          stage.groupNames = stage.groups.map((_, i) => '小组赛 ' + String.fromCharCode(65 + i));
          stage.advancePerGroup = stage.groups.map(() => 2);
        } else if (stage.fromPrevMerge && prev) {
          const ids = (stage.fromPrevMerge.baseIds || []).concat((prev.qualifiers || []).slice(0, stage.fromPrevMerge.takeFromPrevQual || 3));
          stage.groups = [ids];
          stage.groupNames = ['MSI 正赛小组'];
          stage.advancePerGroup = [4];
        } else if (stage.fromRumble && prev) {
          const qg = prev.qualifierGroups || [];
          const ordered = [];
          const maxLen = Math.max(0, ...qg.map((g) => g.length));
          for (let r = 0; r < maxLen; r++) qg.forEach((g) => { if (g[r]) ordered.push(g[r]); });
          stage.groups = [ordered];
          stage.groupNames = ['对抗赛'];
          stage.advancePerGroup = [4];
        }

        let mIdx = 0;
        stage.groups.forEach((gIds, gi) => {
          const sched = roundRobinSchedule(gIds);
          sched.forEach((pairs, ri) => {
            pairs.forEach((p) => {
              stage.matches.push(newMatchObj(`${stage.key}_m${mIdx++}`, p[0], p[1], stage.bestOf, {
                groupIdx: gi, groupName: stage.groupNames[gi], roundIdx: ri,
                label: `${stage.groupNames[gi]} 第${ri + 1}轮`, eliminates: false
              }));
            });
          });
        });
      }
      refreshGroupStandings(stage);
    } else if (stage.kind === 'qualifyMatches') {
      if (!stage.matches.length) {
        const qg = (prev && prev.qualifierGroups) || [];
        if (stage.rule === 'msiRunnersDecider') {
          // 每组头名直通，两个小组第二交叉 BO3 争最后一席
          stage.directQualifiers = qg.map((g) => g[0]).filter(Boolean);
          const pairs = [[qg[0] && qg[0][1], qg[1] && qg[1][1]]].filter((p) => p[0] && p[1]);
          stage.matches = pairs.map((p, i) => newMatchObj(`${stage.key}_m${i}`, p[0], p[1], stage.bestOf, { label: '入围赛决胜局 · 争夺最后正赛席位', eliminates: false }));
        } else {
          // 两组前二交叉 BO5（A1 vs B2，B1 vs A2），胜者晋级
          const pairs = qg.length >= 2 ? [[qg[0][0], qg[1][1]], [qg[1][0], qg[0][1]]] : [];
          stage.matches = pairs.map((p, i) => newMatchObj(`${stage.key}_m${i}`, p[0], p[1], stage.bestOf, { label: '入围赛晋级赛 · ' + (i + 1), eliminates: false }));
        }
      }
    } else if (stage.kind === 'singleElim') {
      if (stage.isGslGroupStage) {
        // GSL 小组赛槽位在 createIntlTournament 中一次性构建（含 slotWinner/slotLoser 依赖），此处仅同步可解析槽位
        syncElimSlots(stage);
      } else if (!stage.matches.length) {
        let pairs = [];
        const q = prev ? prev.qualifiers.slice() : [];
        const qg = prev ? prev.qualifierGroups || [] : [];
        if (stage.pairMode === 'groupCross4' && qg.length >= 2) {
          // 先锋赛 2026+：各组第 1 对另组第 2（A1 vs B2、B1 vs A2）
          pairs = [[qg[0][0], qg[1][1]], [qg[1][0], qg[0][1]]].filter((p) => p[0] && p[1]);
        } else if (stage.pairMode === 'seeded4') {
          pairs = [[q[0], q[3]], [q[1], q[2]]].filter((p) => p[0] && p[1]);
        } else if (stage.pairMode === 'groupCross8' && qg.length >= 4) {
          pairs = [[qg[0][0], qg[1][1]], [qg[2][0], qg[3][1]], [qg[1][0], qg[0][1]], [qg[3][0], qg[2][1]]].filter((p) => p[0] && p[1]);
        } else if (stage.pairMode === 'fourWinners') {
          pairs = [[q[0], q[3]], [q[1], q[2]]].filter((p) => p[0] && p[1]);
        } else {
          // 通用按种子 1v8/4v5/2v7/3v6 或 1v4/2v3
          const order = q.length === 8 ? [[0, 7], [3, 4], [1, 6], [2, 5]] : [[0, 3], [1, 2]];
          pairs = order.map(([a, b]) => [q[a], q[b]]).filter((p) => p[0] && p[1]);
        }
        const slots = buildElimSlots(pairs, stage.roundLabels, stage.bestOf);
        stage.matches = slots.map((s, i) => newMatchObj(`${stage.key}_s${s.slot}`, null, null, s.bestOf, Object.assign({}, s, { slot: i })));
        syncElimSlots(stage);
      }
    } else if (stage.kind === 'doubleElim') {
      if (!stage.matches.length) {
        if (stage.seedMerge && (!stage.seedIds || !stage.seedIds.length)) {
          const base = stage.seedMerge.baseSeedIds.slice();
          const q = prev ? prev.qualifiers.slice() : [];
          const ordered = [base[0], base[2], base[1], base[3], q[0], q[2], q[1], q[3]].filter(Boolean);
          const rest = base.concat(q).filter((x) => ordered.indexOf(x) < 0);
          stage.seedIds = ordered.concat(rest).slice(0, 8);
          // 若入围赛缺席导致不足 8 队，用直通剩余补足
          let fillIdx = 0;
          while (stage.seedIds.length < 8 && base[fillIdx]) {
            const c = base[fillIdx++];
            if (!stage.seedIds.includes(c)) stage.seedIds.push(c);
          }
        }
        stage.matches = buildDoubleElimSlots(stage.seedIds, stage.bestOf).map((s, i) => newMatchObj(`${stage.key}_s${i}`, null, null, s.bestOf, Object.assign({}, s, { slot: i, label: s.label || s.roundLabel })));
        syncElimSlots(stage);
      }
    } else if (stage.kind === 'swiss') {
      if (!stage.seedIds.length && stage.swissMerge && prev) {
        const all = (stage.swissMerge.directIds || []).concat(prev.qualifiers || []);
        stage.seedIds = all.slice(0, 16);
      }
      if (!Object.keys(stage.records).length) {
        stage.seedIds.forEach((id, i) => { stage.records[id] = { w: 0, l: 0, seed: i, gf: 0, ga: 0 }; });
      }
      if (!stage.matches.length) stage.matches = buildSwissRound(stage, 1);
    }
  }

  function stageIsComplete(stage) {
    if (stage.kind === 'singleElim' || stage.kind === 'doubleElim') {
      return stage.matches.length > 0 && stage.matches.every((m) => m.played);
    }
    if (stage.kind === 'swiss') {
      const activeLeft = stage.seedIds.filter((id) => { const r = stage.records[id]; return r.w < 3 && r.l < 3; }).length;
      return activeLeft === 0 && stage.qualifiers.length === 8;
    }
    return stage.matches.length > 0 && stage.matches.every((m) => m.played);
  }

  function computeSwissQualifiers(stage) {
    stage.qualifiers = stage.seedIds.filter((id) => stage.records[id].w >= 3)
      .sort((a, b) => {
        const ra = stage.records[a], rb = stage.records[b];
        return ra.l !== rb.l ? ra.l - rb.l : ra.seed - rb.seed;
      });
    // 同组战绩下计算 Buchholz（对手总胜场）辅助种子排布
  }

  function finalizeStageProgression(state, ev, stage) {
    const idx = ev.stages.indexOf(stage);
    if (stage.kind === 'roundRobin') {
      refreshGroupStandings(stage);
      stage.qualifierGroups = stage.groupStandings.map((rows) => rows.filter((r) => r.qualified).map((r) => r.teamId));
      stage.qualifiers = stage.qualifierGroups.flat();
    } else if (stage.kind === 'qualifyMatches') {
      stage.qualifiers = (stage.directQualifiers || []).concat(stage.matches.filter((m) => m.played).map((m) => m.winnerId)).filter(Boolean);
    } else if (stage.kind === 'swiss') {
      computeSwissQualifiers(stage);
    } else if (stage.kind === 'singleElim' || stage.kind === 'doubleElim') {
      if (stage.isGslGroupStage) {
        const gnCount = (stage.groupNames || ['A 组', 'B 组']).length;
        stage.qualifierGroups = [];
        for (let gi = 0; gi < gnCount; gi++) {
          const gms = stage.matches.filter((m) => m.groupIdx === gi);
          const up = gms.find((m) => m.gslRole === 'upper');
          const dc = gms.find((m) => m.gslRole === 'decider');
          stage.qualifierGroups.push([up && up.winnerId, dc && dc.winnerId].filter(Boolean));
        }
        stage.qualifiers = stage.qualifierGroups.flat();
      } else {
        stage.qualifiers = stage.matches.map((m) => m.winnerId).filter(Boolean);
      }
    }
    stage.status = 'done';
    if (idx + 1 < ev.stages.length) initStage(state, ev, idx + 1);
    else {
      ev.finished = true;
      const lastStage = ev.stages[ev.stages.length - 1];
      if (lastStage.kind === 'singleElim') {
        const fin = lastStage.matches.find((m) => m.isChampionshipFinal) || lastStage.matches[lastStage.matches.length - 1];
        if (fin) { ev.championId = fin.winnerId; ev.runnerUpId = fin.loserId; const cw = fin.winnerId === fin.a ? fin.homeWins : fin.awayWins, rw = fin.winnerId === fin.a ? fin.awayWins : fin.homeWins; ev.finalsScore = cw + ':' + rw; }
      } else if (lastStage.kind === 'doubleElim') {
        const fin = lastStage.matches[lastStage.matches.length - 1];
        if (fin) { ev.championId = fin.winnerId; ev.runnerUpId = fin.loserId; const cw = fin.winnerId === fin.a ? fin.homeWins : fin.awayWins, rw = fin.winnerId === fin.a ? fin.awayWins : fin.homeWins; ev.finalsScore = cw + ':' + rw; }
      }
    }
  }

  function afterIntlMatchRecorded(state, ev, stage, series, isUser, rng) {
    if (stage.kind === 'roundRobin') refreshGroupStandings(stage);
    if (stage.kind === 'swiss') {
      // 瑞士轮战绩只在首次写入时累加（m.played 已在 applyIntlResult 入口拦截）
      const ra = stage.records[series.homeId], rb = stage.records[series.awayId];
      if (ra && rb) {
        if (series.winnerId === series.homeId) { ra.w++; rb.l++; } else { rb.w++; ra.l++; }
        ra.gf += series.homeWins; ra.ga += series.awayWins;
        rb.gf += series.awayWins; rb.ga += series.homeWins;
      }
      const roundMatches = stage.matches.filter((m) => m.swissRound === stage.currentRound);
      if (roundMatches.every((m) => m.played)) {
        // 本轮全部结束：判断是否产生完整 8 强
        const qualNow = stage.seedIds.filter((id) => stage.records[id].w >= 3);
        if (qualNow.length === 8) computeSwissQualifiers(stage);
        else if (stage.currentRound < stage.maxRounds) {
          stage.currentRound += 1;
          const nextMs = buildSwissRound(stage, stage.currentRound);
          stage.matches.push(...nextMs);
        }
      }
    }
    if (stage.kind === 'singleElim' || stage.kind === 'doubleElim') syncElimSlots(stage);
    if (stageIsComplete(stage)) finalizeStageProgression(state, ev, stage);
  }

  function findIntlMatch(ev, matchId) {
    if (!ev) return { match: null, stage: null };
    for (const st of ev.stages) {
      const m = st.matches.find((x) => x.id === matchId);
      if (m) return { match: m, stage: st };
    }
    return { match: null, stage: null };
  }

  function allEventTeams(state, ev) {
    const list = (ev.teams || []).slice();
    (ev.participatingLeagueIds || []).forEach((id) => {
      const t = (state.teams || []).find((x) => x.id === id);
      if (t) list.push(t);
    });
    return list;
  }

  // 累加国际赛内部数据榜（用于赛后面板与 FMVP 参考，不污染联赛 seasonStats）
  function accumulateIntlStats(ev, series) {
    ev.playerStats = ev.playerStats || {};
    series.games.forEach((g) => {
      ['A', 'B'].forEach((side) => {
        (g.players[side] || []).forEach((row) => {
          const key = row.playerId || (row.name + '_' + row.role);
          const st = ev.playerStats[key] || (ev.playerStats[key] = { playerId: key, name: row.name, role: row.role, games: 0, wins: 0, kills: 0, deaths: 0, assists: 0, ratingSum: 0, mvps: 0 });
          st.games++; st.kills += row.kills || 0; st.deaths += row.deaths || 0; st.assists += row.assists || 0; st.ratingSum += row.rating || 0;
          if (g.winnerId === (side === 'A' ? series.homeId : series.awayId)) st.wins++;
          if (g.mvp && g.mvp.playerId === row.playerId) st.mvps++;
        });
      });
    });
  }

  // 国际赛玩家赛后结算：更新状态/士气/体能/默契/董事会/粉丝，不重复污染联赛个人赛季数据
  function applyIntlUserPost(state, series, win, rng) {
    const isHome = series.homeId === state.clubId;
    const lineup = (series.lineups && (isHome ? series.lineups.home : series.lineups.away)) || state.lineup || {};
    const starterSet = new Set(Object.values(lineup));
    const roster = getUserRoster(state);
    const avgR = {};
    series.games.forEach((g) => g.players[isHome ? 'A' : 'B'].forEach((row) => {
      if (!avgR[row.playerId]) avgR[row.playerId] = { s: 0, n: 0 };
      avgR[row.playerId].s += row.rating; avgR[row.playerId].n++;
    }));
    roster.forEach((p) => {
      if (starterSet.has(p.id)) {
        const r = avgR[p.id] ? avgR[p.id].s / avgR[p.id].n : 6.8;
        p.form = clamp(p.form + (win ? 2.6 : -2.4) + (r >= 7.4 ? 1.4 : r < 6.3 ? -1.2 : 0), 0, 100);
        p.morale = clamp(p.morale + (win ? 2.6 : -1.6), 0, 100);
        p.stamina = clamp(p.stamina - 8 + (win ? 2 : 0) + gauss(rng) * 1.2, 25, 100);
      } else {
        p.stamina = clamp(p.stamina + 6, 0, 100);
      }
    });
    state.chemistry = clamp((state.chemistry || 60) + (win ? 1.3 : 0.3), 0, 100);
    state.lastLineup = Object.assign({}, lineup);
    const diff = series.pregame ? (series.homeId === state.clubId ? 1 : -1) * (series.pregame.homePower - series.pregame.awayPower) : 0;
    state.boardConfidence = clamp(state.boardConfidence + (win ? 1.1 + clamp(-diff * 0.08, -0.3, 0.8) : -(0.9 + clamp(diff * 0.08, -0.3, 0.8))), 3, 100);
    state.fanbase = clamp(state.fanbase + (win ? 1.0 : -0.25), 0, 100);
  }

  function applyIntlResult(state, m, stage, series, rng, isUser) {
    if (m.played) return { error: '该场比赛已经结束', match: m };
    m.played = true;
    m.homeWins = series.homeWins; m.awayWins = series.awayWins;
    m.winnerId = series.winnerId; m.loserId = series.loserId;
    m.scoreText = `${series.homeWins}:${series.awayWins}`;
    m.mvp = series.mvp ? { name: series.mvp.name, role: series.mvp.role, playerId: series.mvp.playerId } : null;
    m.reportId = m.id;
    accumulateIntlStats(state.intlLive || { playerStats: {} }, series);
    // 国际赛对手赛后状态轻量波动（存于 intlLive.rosters 的阵容）
    const ev = state.intlLive;
    if (ev) {
      [m.a, m.b].forEach((tid) => {
        if (tid === state.clubId) return;
        (ev.rosters[tid] || []).forEach((p) => {
          const won = series.winnerId === tid;
          p.form = clamp(p.form + (won ? 1.8 : -1.5) + gauss(rng) * 0.8, 0, 100);
          p.morale = clamp(p.morale + (won ? 1.5 : -1.2), 0, 100);
          p.stamina = clamp(p.stamina - 5, 30, 100);
        });
      });
    }
    // 用户参与的所有场次 + 总决赛都保留完整战报供直播回放
    if (isUser || m.isChampionshipFinal) state.matchReports[m.id] = series;
    if (isUser) {
      const won = series.winnerId === state.clubId;
      applyIntlUserPost(state, series, won, rng);
      const oppId = m.a === state.clubId ? m.b : m.a;
      ev.lastUserResult = { oppId, oppName: (teamByIdInEvent(state, ev, oppId) || {}).name || oppId, won, scoreText: (m.a === state.clubId ? `${series.homeWins}:${series.awayWins}` : `${series.awayWins}:${series.homeWins}`), matchId: m.id, stageName: stage.name, roundLabel: m.roundLabel || m.label, games: series.games };
      if (m.isChampionshipFinal || won && m.bestOf >= 3) { ev.userGamesPreview = series.games; ev.userOppId = oppId; }
      ev.userLastMatchId = m.id;
    }
    if (m.isChampionshipFinal) {
      const champRoster = getRoster(state, series.winnerId);
      ev.championId = series.winnerId; ev.runnerUpId = series.loserId;
      const cW = series.winnerId === series.homeId ? series.homeWins : series.awayWins, rW = series.winnerId === series.homeId ? series.awayWins : series.homeWins;
      ev.finalsScore = cW + ':' + rW;
      ev.fmvp = series.mvp || (champRoster.length ? { name: champRoster[0].name, role: champRoster[0].role, playerId: champRoster[0].id } : null);
    }
    afterIntlMatchRecorded(state, ev, stage, series, isUser, rng);
    if (ev.finished && !ev.championId) {
      const lastStage = ev.stages[ev.stages.length - 1];
      const lastM = lastStage.matches[lastStage.matches.length - 1];
      if (lastM) { ev.championId = lastM.winnerId; ev.runnerUpId = lastM.loserId; }
    }
    return { ok: true, match: m, finishedTournament: !!ev.finished };
  }

  function simulateOneIntlMatch(state, m, rng, isUserInvolvedFull) {
    if (!m || m.played || !m.a || !m.b) return null;
    const series = simulateSeries(state, m.a, m.b, m.bestOf, { rng: rng || Math.random, isPlayoff: true, quick: !isUserInvolvedFull });
    const ev = state.intlLive;
    const stage = ev.stages.find((st) => st.matches.includes(m));
    const userIn = m.a === state.clubId || m.b === state.clubId;
    return applyIntlResult(state, m, stage, series, rng || Math.random, userIn);
  }

  function intlUserEliminated(state) {
    const ev = state.intlLive, u = state.clubId;
    if (!ev || !ev.userParticipated) return true;
    // 若当前阶段还有玩家未进行的比赛，则一定未出局
    const st = ev.stages[ev.stageIdx];
    if (st && st.matches.some((m) => !m.played && (m.a === u || m.b === u))) return false;
    // 检查已打过的淘汰赛中是否输掉过生死战
    for (const s of ev.stages) {
      for (const m of s.matches) {
        if (m.played && m.eliminates !== false && m.loserId === u) return true;
      }
    }
    // 循环赛 / 瑞士轮：阶段结束后看是否晋级
    if (st && (st.kind === 'roundRobin' || st.kind === 'swiss' || st.kind === 'qualifyMatches') && st.status === 'done') {
      return !(st.qualifiers || []).includes(u);
    }
    return false;
  }

  function computeUserFinishSummary(state, ev) {
    const u = state.clubId;
    if (!ev.userParticipated) return { userStage: null, userFinishText: '未获参赛资格' };
    if (ev.championId === u) return { userStage: 1, userFinishText: '冠军' };
    if (ev.runnerUpId === u) return { userStage: 2, userFinishText: '亚军' };
    // 找到玩家最后一场有结果的比赛
    let last = null, lastStage = null, lastIdx = -1;
    ev.stages.forEach((s, si) => {
      s.matches.forEach((m) => { if (m.played && (m.a === u || m.b === u)) { last = m; lastStage = s; lastIdx = si; } });
    });
    if (!last) return { userStage: 5, userFinishText: '未能出战' };
    const stName = lastStage.name + ' ' + (last.roundLabel || last.label || '');
    if (/半决赛|胜者组半决赛|败者组半决赛/.test(stName)) return { userStage: 3, userFinishText: '四强（半决赛止步）' };
    if (lastStage.isGslGroupStage) {
      if (last.gslRole === 'decider') return { userStage: 4, userFinishText: '并列第 5（出线决胜战止步）' };
      if (last.gslRole === 'lower') return { userStage: 5, userFinishText: '小组赛止步（并列第 7）' };
      return { userStage: 5, userFinishText: '小组赛（GSL）止步' };
    }
    if (lastStage.kind === 'doubleElim' && /败者组第二轮|胜者组半决赛|败者组第一轮/.test(stName)) return { userStage: 4, userFinishText: '八强（双败淘汰止步）' };
    if (/八强|1\/4/.test(stName)) return { userStage: 4, userFinishText: '八强' };
    if (lastStage.kind === 'swiss') {
      const r = lastStage.records[u];
      return { userStage: 5, userFinishText: r ? `瑞士轮止步（${r.w}-${r.l}）` : '瑞士轮止步' };
    }
    if (lastStage.kind === 'roundRobin') {
      const gi = last.groupIdx || 0;
      const rows = lastStage.groupStandings[gi] || [];
      const row = rows.find((x) => x.teamId === u);
      const gName = lastStage.groupNames[gi] || '小组赛';
      const cleanG = gName;
      return { userStage: 5, userFinishText: row ? `${cleanG} 第 ${row.place} 名（未出线）` : `${lastStage.name}止步` };
    }
    return { userStage: 5, userFinishText: (lastStage.name || '比赛') + '止步' };
  }

  function createIntlTournament(state, type, opts) {
    opts = opts || {};
    const year = state.year || ERA_YEAR;
    if (type === 'msi' && year < 2015) return null;
    if (type === 'firststand' && year < 2025) return null;
    const rng = opts.rng || Math.random;
    const seedRng = seededRng(year * 7919 + (type === 'msi' ? 311 : (type === 'firststand' ? 547 : 977)) + (state.season || 1) * 17);
    const IR = global.RiftIntlRosters;
    if (!IR) return null;

    const selector = makeIntlPoolSelector([], year, state, seedRng);
    // 非 LPL 原始真实参赛名单（禁止跨赛事拼凑，保持史实准确）
    let poolType = type;
    if (type === 'msi' && year === 2020) poolType = 'msc';
    let rawPool = (IR.rawForYear(year, poolType) || []).slice();
    if (type === 'firststand' && !rawPool.length && year >= 2027) rawPool = (IR.rawForYear(2026, 'firststand') || []).slice();
    const sel = makeIntlPoolSelector(rawPool, year, state, seedRng);

    const ev = {
      version: 2, type, honorType: (type === 'msi' && year === 2020) ? 'msc' : type,
      year, label: '', fullName: '', formatText: '',
      teams: [], rosters: {}, lplSeeds: {}, participatingLeagueIds: [], lplTeamIds: [],
      userParticipated: false, stages: [], stageIdx: 0, finished: false,
      championId: null, runnerUpId: null, runnerUpName: '', finalsScore: '', fmvp: null, playerStats: {}
    };

    // 联赛内 LPL 排名 / 季后赛名次序列
    const standings = getStandings(state);
    const standingsOrder = standings.map((s) => s.teamId);
    const isLplLeague = state.leagueTier !== 'secondary';
    const inLeague = (id) => (state.teams || []).some((t) => t.id === id);

    const addLplEntrant = (clubId, seedLabel, seedNo) => {
      if (!clubId) return null;
      let t = inLeague(clubId) ? (state.teams || []).find((x) => x.id === clubId) : null;
      if (t) {
        if (!ev.participatingLeagueIds.includes(t.id)) ev.participatingLeagueIds.push(t.id);
      } else {
        // 次级联赛存档中，LPL 代表队以真实历史五人作为独立参赛队挂载在 ev 内
        const allLpl = buildLeagueTeams(year, seedRng).filter((x) => x.id === clubId);
        const base = allLpl[0] || { id: clubId, code: clubId, name: clubId, baseOvr: 82, colors: { primary: '#dc2626', secondary: '#111827' } };
        const built = buildProxyLplTeam(base, year, seedRng, new Set());
        t = built.team;
        ev.teams.push(t);
        ev.rosters[t.id] = built.roster;
      }
      ev.lplSeeds[clubId] = seedLabel || 'LPL 出征队';
      if (!ev.lplTeamIds.includes(clubId)) ev.lplTeamIds.push(clubId);
      if (clubId === state.clubId) ev.userParticipated = true;
      return t;
    };

    const makeExternalFromEntries = (entries) => entries.map((entry, i) => {
      const built = buildExternalTeamFromEntry(entry, i, year, seedRng, sel.takenEntries.map((x) => String(x.code).toUpperCase()), []);
      const t = built.team;
      // 若 id 与已存在队伍冲突则追加序号
      if (ev.teams.some((x) => x.id === t.id) || inLeague(t.id)) t.id = `${t.id}_${i}`;
      ev.teams.push(t);
      ev.rosters[t.id] = built.roster;
      ev.aiTeamMeta = ev.aiTeamMeta || {};
      return t;
    });

    const tNameByCode = (entry) => entry.code || entry.name;
    const pickByRegion = (quotas) => sel.pickByRegionQuotas(quotas);
    const takeRemaining = (n, exclude) => sel.takeCount(n, exclude || []);

    // 计算季后赛 / 常规赛综合 LPL 名次序列
    let lplFinishOrder = standingsOrder.slice();
    if (state.playoffs && state.playoffs.rounds && state.playoffs.rounds[2] && state.playoffs.rounds[2].series[0] && state.playoffs.rounds[2].series[0].winnerId) {
      const ps = state.playoffs, order = ps.regularOrder || standingsOrder;
      const rPos = {}; order.forEach((id, i) => { rPos[id] = i + 1; });
      const fin = ps.rounds[2].series[0], champ = fin.winnerId, runner = fin.homeId === champ ? fin.awayId : fin.homeId;
      const semiLosers = ps.rounds[1].series.map((s) => (s.homeId === s.winnerId ? s.awayId : s.homeId)).filter(Boolean).sort((a, b) => (rPos[a] || 99) - (rPos[b] || 99));
      const qfLosers = (ps.rounds[0] ? ps.rounds[0].series : []).map((s) => (s.homeId === s.winnerId ? s.awayId : s.homeId)).filter(Boolean).sort((a, b) => (rPos[a] || 99) - (rPos[b] || 99));
      const rest = order.filter((id) => [champ, runner].concat(semiLosers, qfLosers).indexOf(id) < 0);
      lplFinishOrder = [champ, runner].concat(semiLosers, qfLosers, rest).filter(Boolean).filter((v, i, a) => a.indexOf(v) === i);
      // 次级联赛时 lplFinishOrder 是次级队，不可用作 LPL 种子
      if (!isLplLeague) lplFinishOrder = [];
    }

    if (type === 'firststand') {
      // 全球先锋赛（First Stand）：2025 首届 5 队 BO3 单循环；2026 起 8 队两组 GSL 双败 BO5 + 交叉半决赛 BO5
      const seatsLpl = year >= 2026 ? 2 : 1;
      const proxyLplTop = !isLplLeague ? buildLeagueTeams(year, seedRng).map((x) => x.id) : [];
      const lplIds = [];
      for (let i = 0; i < seatsLpl; i++) {
        const id = isLplLeague ? standingsOrder[i] : proxyLplTop[i];
        const seedLabel = year >= 2026 ? (i === 0 ? 'LPL 第一赛段头名 · 1号种子' : 'LPL 第一赛段前二 · 2号种子') : 'LPL 第一赛段优胜 · 出征代表';
        const t = addLplEntrant(id, seedLabel, i + 1);
        if (t) lplIds.push(t.id);
      }
      const nonLplTarget = year >= 2026 ? 6 : 4;
      let extEntries = sel.takeCount(nonLplTarget);
      if (extEntries.length < nonLplTarget) {
        // 海外精确参赛池若因与玩家现役阵容重名而缺员，从同年 MSI 非 LPL 真实名单去重补足
        const L = lore();
        const canonLow = (n) => String(L && L.canon ? L.canon(n) : n).toLowerCase();
        const usedP = new Set();
        extEntries.forEach((e) => ROLES.forEach((r) => { if (e.roster && e.roster[r]) usedP.add(canonLow(e.roster[r])); }));
        const extra = (IR.poolForYear(year, 'msi') || []).filter((e) => {
          if (!e || extEntries.some((x) => x.code === e.code)) return false;
          const ns = ROLES.map((r) => e.roster && e.roster[r]).filter(Boolean).map(canonLow);
          if (ns.length !== 5 || new Set(ns).size !== 5 || ns.some((k) => usedP.has(k))) return false;
          ns.forEach((k) => usedP.add(k));
          return true;
        });
        extEntries = extEntries.concat(extra.slice(0, nonLplTarget - extEntries.length));
      }
      const extTeams = makeExternalFromEntries(extEntries);
      const allIds = lplIds.concat(extTeams.map((t) => t.id));
      ev.label = `${year} 全球先锋赛（FST）`;
      ev.fullName = `${year} 英雄联盟全球先锋赛（First Stand）`;
      if (year < 2026 || allIds.length < 8) {
        ev.formatText = `${allIds.length} 队 BO3 单循环（第 5 名淘汰）· 前四名交叉半决赛 BO5（1v4 / 2v3）· 总决赛 BO5 · 无畏征召`;
        ev.stages.push(makeRRStage('group', '循环赛阶段', [allIds], ['先锋赛循环赛'], Math.min(4, Math.max(1, allIds.length - 1)), 3, '五大赛区代表队 BO3 单循环，第 5 名淘汰，前四名晋级半决赛'));
        ev.stages.push(makeElimStage('knockout', '淘汰赛', ['半决赛', '总决赛'], 5, 'seeded4', '循环赛第 1 对第 4、第 2 对第 3 交叉半决赛（BO5）→ 总决赛（BO5）'));
      } else {
        const groupIds = [allIds.slice(0, 8)];
        const A = [allIds[0], allIds[3], allIds[4], allIds[7]];
        const B = [allIds[1], allIds[2], allIds[5], allIds[6]];
        groupIds[0] = A; groupIds.push(B);
        const st0 = {
          key: 'groups', name: '小组赛（GSL 双败）', kind: 'singleElim', bestOf: 5,
          roundLabels: ['首轮对阵', '胜部出线战 / 败部生死战', '出线决胜战'], pairMode: 'gslGroups', isGslGroupStage: true,
          groupNames: ['A 组', 'B 组'], desc: '8 队分两组 GSL 双败淘汰（全部 BO5），每组前两名出线进入半决赛',
          status: 'pending', matches: [], qualifiers: [], qualifierGroups: []
        };
        groupIds.forEach((g, gi) => {
          const base = gi * 5;
          const gn = st0.groupNames[gi];
          const T = (idx) => ({ type: 'team', id: g[idx] });
          const W = (sl) => ({ type: 'slotWinner', slot: sl });
          const Lo = (sl) => ({ type: 'slotLoser', slot: sl });
          const defs = [
            { role: 'open1', ri: 0, rl: '首轮对阵', srcA: T(0), srcB: T(3), elim: false, sub: '首轮 M1' },
            { role: 'open2', ri: 0, rl: '首轮对阵', srcA: T(1), srcB: T(2), elim: false, sub: '首轮 M2' },
            { role: 'upper', ri: 1, rl: '胜部出线战', srcA: W(base), srcB: W(base + 1), elim: false, sub: '胜部出线战' },
            { role: 'lower', ri: 1, rl: '败部生死战', srcA: Lo(base), srcB: Lo(base + 1), elim: true, sub: '败部生死战' },
            { role: 'decider', ri: 2, rl: '出线决胜战', srcA: Lo(base + 2), srcB: W(base + 3), elim: true, sub: '出线决胜战' }
          ];
          defs.forEach((d, i) => {
            const a0 = d.srcA.type === 'team' ? d.srcA.id : null;
            const b0 = d.srcB.type === 'team' ? d.srcB.id : null;
            st0.matches.push(newMatchObj(`${st0.key}_g${gi}_${i}`, a0, b0, 5, {
              slot: base + i, groupIdx: gi, groupName: gn, roundIdx: d.ri, roundLabel: d.rl,
              label: `${gn} · ${d.sub}`, srcA: d.srcA, srcB: d.srcB, eliminates: d.elim, gslRole: d.role
            }));
          });
        });
        ev.formatText = '8 队分两组 GSL 双败 BO5（每组前 2 出线）→ A1 对 B2、B1 对 A2 交叉半决赛 BO5 → 总决赛 BO5';
        ev.stages.push(st0);
        ev.stages.push(makeElimStage('knockout', '淘汰赛', ['半决赛', '总决赛'], 5, 'groupCross4', '各组第 1 交叉对另组第 2：A1 vs B2、B1 vs A2（BO5）→ 总决赛（BO5）'));
      }
      return ev;
    }

    if (type === 'msi' && year !== 2020) {
      if (year <= 2016) {
        // 2015–2016 MSI：6 队单循环 BO1 → 前四名半决赛 BO5（1v4/2v3）→ 决赛 BO5
        const lplId = isLplLeague ? standingsOrder[0] : null;
        addLplEntrant(lplId, 'LPL 春季积分头名 · 出征代表');
        const nonLpl = takeRemaining(5);
        const extTeams = makeExternalFromEntries(nonLpl);
        const allIds = [lplId].concat(extTeams.map((t) => t.id)).filter(Boolean);
        ev.label = `${year} 季中冠军赛（MSI）`;
        ev.fullName = `${year} 英雄联盟季中冠军赛`;
        ev.formatText = '6 队小组赛循环 BO1 · 前四名交叉半决赛 BO5 · 决赛 BO5';
        ev.stages.push(makeRRStage('group', '小组赛', [allIds], ['MSI 小组'], 4, 1, '6 支赛区代表队单循环 BO1，前四名晋级淘汰赛'));
        const finStage = makeElimStage('knockout', '淘汰赛', ['半决赛', '总决赛'], 5, 'seeded4', '小组第一对第四、第二对第三交叉半决赛（BO5）');
        ev.stages.push(finStage);
      } else if (year <= 2019) {
        // 2017–2019：入围赛决出 3 席 → 6 队小组循环 BO1 → 前四半决赛 BO5 → 决赛
        const lplId = isLplLeague ? standingsOrder[0] : null;
        addLplEntrant(lplId, 'LPL 春季积分头名 · 直通小组赛');
        const directNonLpl = pickByRegion({ LCK: 1, LEC: 1 });
        const remPool = sel.takeCount(20);
        const directEntries = directNonLpl.slice();
        // takeCount(20) 会把所有剩余塞进 takenEntries，取消它们其中未选用的标记：改为显式分配
        const allRemaining = remPool.filter((e) => !directEntries.includes(e));
        // 注意 takeCount(20) 已占用选手名，无需再额外分配其他队；直接使用 allRemaining 作为入围赛池
        const playinEntries = allRemaining.slice(0, 8);
        const msiDirectIds = [lplId].concat(directEntries.map((e) => makeExternalFromEntries([e])[0].id)).filter(Boolean);
        const piEntries = playinEntries.slice();
        // 若 pool 极小导致入围赛队伍不足，直接合并进小组（保底）
        let piTeamIds = [];
        if (piEntries.length >= 4) {
          piTeamIds = piEntries.map((e) => makeExternalFromEntries([e])[0].id);
        } else {
          piEntries.forEach((e) => { msiDirectIds.push(makeExternalFromEntries([e])[0].id); });
        }
        ev.label = `${year} 季中冠军赛（MSI）`;
        ev.fullName = `${year} 英雄联盟季中冠军赛`;
        ev.formatText = piTeamIds.length >= 6 ? '入围赛两组循环 BO1（头名直通 + 亚军交叉 BO3 决第 3 席）→ 6 队小组循环 BO1 → 四强半决赛/决赛 BO5' : (piTeamIds.length >= 4 ? '入围赛单组循环 BO1（前三出线）→ 6 队小组循环 BO1 → 四强半决赛/决赛 BO5' : '6 队小组赛循环 BO1 → 半决赛/决赛 BO5');
        if (piTeamIds.length >= 6) {
          const gA = piTeamIds.filter((_, i) => i % 2 === 0), gB = piTeamIds.filter((_, i) => i % 2 === 1);
          ev.stages.push(makeRRStage('playin_groups', '入围赛小组赛', [gA, gB], ['入围赛 A 组', '入围赛 B 组'], 2, 1, '两个小组循环 BO1，各组前两名进入出线席位争夺'));
          ev.stages.push(makeQualifyStage('playin_decider', '入围赛出线战', 'msiRunnersDecider', 3, '各组头名直通正赛，两个小组第二打 BO3 争夺第 3 个正赛席位'));
        } else if (piTeamIds.length >= 4) {
          ev.stages.push(makeRRStage('playin_groups', '入围赛小组赛', [piTeamIds], ['入围赛'], 3, 1, '入围赛单组循环 BO1，前三名直接晋级正赛小组赛'));
        }
        const directSeedIds = msiDirectIds.slice();
        // 在小组赛激活时按顺序插入入围赛晋级队：用占位标记 'PI:0/1/2' 于 initStage 解析，或在小组赛初始化时读取前一阶段
        ev.stages.push(makeRRStage('group', '小组赛', [directSeedIds, []], ['正赛小组'], [4, 0], 1, '小组单循环 BO1，前四名晋级半决赛'));
        // 改用带合并标记的单组循环（initStage 对 roundRobin 支持 fromPrev 合并）
        ev.stages[ev.stages.length - 1].fromPrevMerge = { baseIds: msiDirectIds, takeFromPrevQual: 3 };
        ev.stages.push(makeElimStage('knockout', '淘汰赛', ['半决赛', '总决赛'], 5, 'seeded4', '小组第一对第四、第二对第三（BO5）'));
      } else if (year <= 2022) {
        // 2021–2022 MSI：（LPL 1 + 全部真实非 LPL 参赛队，3 组循环）→ 前二进对抗赛 → 前四半决赛 BO5 → 决赛 BO5
        const lplId = isLplLeague ? standingsOrder[0] : null;
        addLplEntrant(lplId, 'LPL 春季积分头名 · 出征代表');
        const nonLpl = takeRemaining(12);
        const extTeams = makeExternalFromEntries(nonLpl);
        const allIds = [lplId].concat(extTeams.map((t) => t.id)).filter(Boolean);
        const nGroups = allIds.length >= 9 ? 3 : 2;
        const gSizes = splitBalanced(allIds, nGroups);
        ev.label = `${year} 季中冠军赛（MSI）`;
        ev.fullName = `${year} 英雄联盟季中冠军赛`;
        ev.formatText = `${allIds.length} 队分 ${gSizes.length} 组循环 BO1（每组前二出线）→ 对抗赛循环 BO1（前四出线）→ 半决赛/决赛 BO5`;
        ev.stages.push(makeRRStage('groups', '小组赛', gSizes, gSizes.map((_, i) => '小组 ' + String.fromCharCode(65 + i)), 2, 1, '各组循环 BO1，前两名晋级对抗赛'));
        // 对抗赛 6 队合并自前一阶段 qualifierGroups 按名次交叉排序（A1,B1,C1,A2,B2,C2）
        ev.stages.push(makeRRStage('rumble', '对抗赛（Rumble）', [], ['对抗赛'], 4, 1, '出线队伍混合单循环 BO1，前四名晋级半决赛'));
        ev.stages[ev.stages.length - 1].fromRumble = true;
        ev.stages.push(makeElimStage('knockout', '淘汰赛', ['半决赛', '总决赛'], 5, 'seeded4', '对抗赛第一对第四、第二对第三（BO5）'));
      } else {
        // 2023–2026 MSI：LPL 第 1 直通正赛、第 2 进入围赛；入围赛 2 组循环决出 4 席 → 8 队无重置双败 BO5
        const lpl1 = isLplLeague ? standingsOrder[0] : null;
        const lpl2 = isLplLeague ? standingsOrder[1] : null;
        addLplEntrant(lpl1, 'LPL 1号种子 · 直通正赛');
        addLplEntrant(lpl2, 'LPL 2号种子 · 入围赛出战');
        const directNonLpl = pickByRegion({ LCK: 1, LEC: 1, LCS: 1 });
        const directExtra = sel.takeCount(Math.max(0, 3 - directNonLpl.length));
        const directExtTeams = makeExternalFromEntries(directNonLpl.concat(directExtra));
        const baseSeedIds = [lpl1].concat(directExtTeams.map((t) => t.id)).filter(Boolean).slice(0, 4);
        // 补足直通 4 席（若某队缺失）
        while (baseSeedIds.length < 4) {
          const ex = sel.takeCount(1, []);
          if (!ex.length) break;
          baseSeedIds.push(makeExternalFromEntries(ex)[0].id);
        }
        const remNonLplEntries = sel.takeCount(12);
        const remNonLplIds = makeExternalFromEntries(remNonLplEntries).map((t) => t.id);
        const piAll = (lpl2 ? [lpl2] : []).concat(remNonLplIds);
        const piField = piAll.length >= 8 ? piAll.slice(0, 8) : piAll.slice(0, Math.min(6, piAll.length));
        ev.label = `${year} 季中冠军赛（MSI）`;
        ev.fullName = `${year} 英雄联盟季中冠军赛`;
        ev.formatText = 'LPL 1号种子直通 · LPL 2号种子与海外豪强打入围赛（2 组循环前二出线）→ 8 队无重置双败 BO5（14 场系列赛）';
        if (piField.length >= 4) {
          const piGroups = splitBalanced(piField, 2);
          ev.stages.push(makeRRStage('playin', '入围赛', piGroups, piGroups.map((_, i) => `入围赛 ${String.fromCharCode(65 + i)} 组`), 2, 1, '入围赛单循环 BO1（每组前两名晋级正赛双败）'));
        }
        const deStage = makeDoubleElimStage('doubleelim', '正赛双败淘汰赛', [], 5, '胜者组/败者组无重置双败 BO5：首败落入败者组，再败即淘汰，共 14 场 BO5 决出冠军');
        deStage.seedMerge = { baseSeedIds, fromPrevQualCount: 4 };
        ev.stages.push(deStage);
      }
    } else if (type === 'msi' && year === 2020) {
      // 2020 MSI 因特殊原因停办 → 季中杯 MSC 特别篇（LPL 4 vs LCK 4，真实 2020 MSC 阵容）
      ev.type = 'msi'; ev.honorType = 'msc';
      const lplTop4 = (isLplLeague ? standingsOrder : []).slice(0, 4);
      const lplTeams = lplTop4.map((id, i) => addLplEntrant(id, `LPL 积分前 ${i + 1} 代表队`)).filter(Boolean).map((t) => t.id);
      const lckEntries = (IR.rawForYear(2020, 'msc') || []).slice(0, 4);
      const lckIds = lckEntries.map((e) => makeExternalFromEntries([e])[0].id);
      // 若某 LPL 队因故不足则取剩余非 LPL 队补足 8 队
      const lckAll = lckIds.slice();
      ev.label = '2020 季中杯 MSC（特别篇）';
      ev.fullName = '2020 英雄联盟季中杯（MSC 特别篇 · 原 MSI 停办替代赛事）';
      ev.formatText = 'LPL 前四 vs LCK 四强 · 2 组 BO1 单循环前二出线 → 四强 BO5 → 决赛 BO5';
      const halfLpl = splitBalanced(lplTeams, 2), halfLck = splitBalanced(lckAll, 2);
      const gA = (halfLpl[0] || []).concat(halfLck[0] || []), gB = (halfLpl[1] || []).concat(halfLck[1] || []);
      ev.stages.push(makeRRStage('groups', 'MSC 小组赛', [gA, gB], ['A 组（中韩对抗）', 'B 组（中韩对抗）'], 2, 1, '每组 2 支 LPL 与 2 支 LCK 队伍，循环 BO1 前两名晋级'));
      ev.stages.push(makeElimStage('knockout', 'MSC 淘汰赛', ['半决赛', '总决赛'], 5, 'seeded4', '半决赛 BO5（小组第一对另一组第二）→ 总决赛 BO5'));
    } else {
      // ===================== 全球总决赛 Worlds =====================
      const slots = year === 2013 ? 2 : (year <= 2019 ? 3 : 4);
      const lplIds = [];
      for (let i = 0; i < slots; i++) {
        let clubId = isLplLeague ? (lplFinishOrder[i] || standingsOrder[i]) : null;
        if (!isLplLeague) {
          // 次级联赛：按当年 LPL 强度表选出真实 LPL 劲旅作为世界赛代表队
          const lplPool = buildLeagueTeams(year, seedRng).sort((a, b) => b.baseOvr - a.baseOvr);
          const pickC = lplPool[i];
          if (pickC) { clubId = pickC.id; addLplEntrant(pickC.id, `LPL ${i + 1}号种子（实力种子）`); lplIds.push(pickC.id); continue; }
        } else {
          const labels = ['LPL 1号种子（联赛冠军）', 'LPL 2号种子（亚军）', 'LPL 3号种子', 'LPL 4号种子'];
          addLplEntrant(clubId, labels[i] || `LPL ${i + 1}号种子`);
          lplIds.push(clubId);
        }
      }

      if (year === 2013) {
        const nonLpl = takeRemaining(12);
        const extIds = makeExternalFromEntries(nonLpl).map((t) => t.id);
        const all = lplIds.concat(extIds);
        const groups = splitBalanced(all, 2);
        ev.label = `${year} 全球总决赛（S3）`;
        ev.fullName = `${year} 英雄联盟全球总决赛`;
        ev.formatText = `S3 赛制：2 个小组（A/B 组循环 BO1）每组前四名晋级八强 → 八强/半决赛/决赛 BO5`;
        ev.stages.push(makeRRStage('groups', '全球总决赛小组赛', groups, ['A 组', 'B 组'], 4, 1, '两个小组单循环 BO1，每组前四名晋级八强（S3 历史赛制还原）'));
        ev.stages.push(makeElimStage('knockout', '淘汰赛', ['八强（1/4决赛）', '半决赛', '总决赛'], 5, 'default', '八强 BO5（跨组种子对阵），随后半决赛与决赛全程 BO5'));
      } else if (year <= 2022) {
        const directLpl = year >= 2020 ? lplIds.slice(0, 3) : lplIds.slice();
        const playinLpl = year >= 2020 ? (lplIds[3] || null) : null;
        const nonLplDirect = pickByRegion({ LCK: 3, LEC: 3, LCS: 3 });
        // 若因部分赛区池子少导致不足 9 支，用剩余池补足至 9 支
        const directExtra = takeRemaining(9 - nonLplDirect.length);
        const directNonLplEntries = nonLplDirect.concat(directExtra);
        const directNonLplIds = makeExternalFromEntries(directNonLplEntries).map((t) => t.id);
        let directIds = directLpl.concat(directNonLplIds);
        if (year <= 2016) {
          // S4–S6 无入围赛：16 支参赛队直接分 4 组循环 BO1，前二晋级八强
          const extraIds = makeExternalFromEntries(takeRemaining(13)).map((t) => t.id);
          const allDirect = directIds.concat(extraIds);
          ev.label = `${year} 全球总决赛（S${year - 2010}）`;
          ev.fullName = `${year} 英雄联盟全球总决赛`;
          ev.formatText = `S${year - 2010} 赛制（无入围赛）：${allDirect.length} 队分 4 组单循环 BO1（前二进八强）→ 八强/半决赛/决赛 BO5`;
          ev.stages.push(Object.assign(makeRRStage('groups', '全球总决赛小组赛', [], [], 2, 1, '4 组单循环 BO1，同赛区回避分桶，每组前两名晋级八强'), {
            mainGroupMerge: { directIds: allDirect, prevPlayinIdx: -1 }
          }));
          ev.stages.push(makeElimStage('knockout', '淘汰赛', ['八强（1/4决赛）', '半决赛', '总决赛'], 5, 'groupCross8', '小组第一对另一组第二交叉八强（BO5），随后半决赛与决赛全程 BO5'));
          return ev;
        }
        // 入围赛候选：剩余真实非 LPL 队 +（2020+ 的 LPL 4 号种子）
        const piNonLplPool = sel.takeCount(20);
        const piEntries = piNonLplPool.slice(0, 8);
        const piNonLplIds = makeExternalFromEntries(piEntries).map((t) => t.id);
        let piIds = playinLpl ? [playinLpl].concat(piNonLplIds) : piNonLplIds;
        // 控制入围赛规模为 6–8 队两组（每组前二共 4 席，主赛事凑满 16 队）或 4–5 队单组（前二共 2 席）
        let piGroups = [], advPer = [];
        if (piIds.length >= 6) {
          piIds = piIds.slice(0, 8);
          piGroups = splitBalanced(piIds, 2); advPer = [2, 2];
        } else if (piIds.length >= 4) {
          piIds = piIds.slice(0, 5);
          piGroups = [piIds]; advPer = [2];
        } else if (piIds.length) {
          // 不足 4 队不单独办入围赛，直接并入主赛事分组
          directIds = directIds.concat(piIds);
          piGroups = []; piIds = [];
        }
        const qCount = advPer.reduce((a, b) => a + b, 0);
        const mainCount = directIds.length + qCount;
        ev.label = `${year} 全球总决赛（S${year - 2010}）`;
        ev.fullName = `${year} 英雄联盟全球总决赛`;
        ev.formatText = piIds.length >= 4 ? `入围赛 ${piIds.length} 队决出 ${qCount} 席 → 主赛事 ${mainCount} 队分 4 组循环 BO1（前二进八强）→ 八强/半决赛/决赛 BO5` : `主赛事 ${mainCount} 队分 4 组循环 BO1（前二进八强）→ 八强/半决赛/决赛 BO5`;
        if (piIds.length >= 4) {
          ev.stages.push(makeRRStage('playin', '入围赛', piGroups, piGroups.map((_, i) => piGroups.length > 1 ? `入围赛 ${String.fromCharCode(65 + i)} 组` : '入围赛'), advPer, 1, `入围赛共 ${piIds.length} 队，决出 ${qCount} 支队伍晋级全球总决赛小组赛`));
        }
        // 主赛事分组：在 initStage 时从 directSeedIds + 入围赛晋级队混合（同赛区回避分桶）
        ev.stages.push(Object.assign(makeRRStage('groups', '全球总决赛小组赛', [], [], 2, 1, '16（或自适应 13–16）支战队分 4 组循环 BO1，同赛区回避分组，每组前两名晋级八强'), {
          mainGroupMerge: { directIds, prevPlayinIdx: ev.stages.length }
        }));
        ev.stages.push(makeElimStage('knockout', '淘汰赛', ['八强（1/4决赛）', '半决赛', '总决赛'], 5, 'groupCross8', '小组第一对另一组第二交叉八强（BO5），随后半决赛与决赛全程 BO5'));
      } else {
        // 2023–2026：入围赛决 2 席 → 16 队瑞士轮（3 胜晋级/3 负淘汰）→ 八强/半决赛/决赛 BO5
        const nonLplDirect = pickByRegion({ LCK: 4, LEC: 3, LCS: 3 });
        const topUp = takeRemaining(10 - nonLplDirect.length);
        const directNonLplIds = makeExternalFromEntries(nonLplDirect.concat(topUp)).map((t) => t.id);
        const directSwissIds = lplIds.concat(directNonLplIds); // 14 支直通
        const remEntries = takeRemaining(12);
        const remIds = makeExternalFromEntries(remEntries).map((t) => t.id);
        ev.label = `${year} 全球总决赛（S${year - 2010}）`;
        ev.fullName = `${year} 英雄联盟全球总决赛`;
        ev.formatText = '入围赛决出 2 席 → 瑞士轮 16 队（3 胜晋级/3 负淘汰，赛点轮 BO3 其余 BO1）→ 八强/半决赛/决赛 BO5';
        if (remIds.length >= 8) {
          const piG = splitBalanced(remIds.slice(0, 8), 2);
          ev.stages.push(makeRRStage('playin_groups', '入围赛小组赛', piG, ['入围赛 A 组', '入围赛 B 组'], 2, 3, '入围赛两组 BO3 循环，每组前两名进入交叉晋级赛'));
          ev.stages.push(makeQualifyStage('playin_qual', '入围赛晋级赛', 'crossSemiWinners', 5, 'A1 对 B2、B1 对 A2 交叉 BO5，胜者获得最后 2 个瑞士轮席位'));
        } else if (remIds.length >= 4) {
          // 剩余 4–7 队时打一个入围赛循环组，前两名晋级瑞士轮补足 16 队
          const piIdsSmall = remIds.slice(0, Math.min(7, remIds.length));
          ev.stages.push(makeRRStage('playin_groups', '入围赛', [piIdsSmall], ['入围赛循环组'], 2, 3, '入围赛单组循环 BO3，前两名晋级瑞士轮'));
        }
        ev.stages.push(Object.assign(makeSwissStage('swiss', '瑞士轮', [], '16 队瑞士轮：3 胜晋级八强（3-0 / 3-1 / 3-2 种子优先），3 负淘汰；涉及晋级/淘汰的赛点轮打 BO3，其余轮次 BO1'), {
          swissMerge: { directIds: directSwissIds, prevPlayinIdx: ev.stages.length }
        }));
        ev.stages.push(makeElimStage('knockout', '淘汰赛', ['八强（1/4决赛）', '半决赛', '总决赛'], 5, 'seeded8', '瑞士轮 3-0 种子优先对阵 3-2 种子，随后半决赛、决赛全程 BO5'));
      }
    }

    // 标记用户是否确实出现在任一场比赛中（后续 stages 初始化也会把 user 放进 directIds）
    ev.formatText = ev.formatText || '';
    return ev;
  }


  function startIntlTournament(state, type, opts) {
    opts = opts || {};
    if (state.intlLive && !state.intlLive.finished) return state.intlLive;
    const ev = createIntlTournament(state, type, opts);
    if (!ev) return null;
    state.intlLive = ev;
    state.aiTactics = state.aiTactics || {};
    state.aiChemistry = state.aiChemistry || {};
    ev.teams.forEach((t) => {
      const rawT = t.tactics || { style: 'balanced', tempo: 'standard', focus: 'balanced' };
      state.aiTactics[t.id] = {
        style: STYLES[rawT.style] ? rawT.style : (rawT.style === 'aggressive' ? 'early' : 'balanced'),
        tempo: TEMPOS[rawT.tempo] ? rawT.tempo : (rawT.tempo === 'fast' ? 'aggressive' : rawT.tempo === 'slow' ? 'flexible' : 'standard'),
        focus: FOCUSES[rawT.focus] ? rawT.focus : 'balanced'
      };
      state.aiChemistry[t.id] = t.initialChem || 62;
    });
    activateLeague(state);
    ev.userParticipated = (ev.lplTeamIds || []).includes(state.clubId) || ev.userParticipated;
    initStage(state, ev, 0);
    const lplDesc = (ev.lplTeamIds || []).map((id) => teamName(id)).join('、');
    addNews(state, 'intl', `【${ev.label}】${ev.formatText}。LPL 出征队伍：${lplDesc || '无'}。点击「国际赛」进入赛事中心，可直播逐场、快速模拟或整届推进。`);
    return ev;
  }

  function getActiveIntlStage(state) {
    const ev = state.intlLive;
    return ev ? (ev.stages[ev.stageIdx] || null) : null;
  }

  function getNextIntlUserMatch(state) {
    const ev = state.intlLive;
    if (!ev || ev.finished) return null;
    const st = getActiveIntlStage(state);
    if (!st) return null;
    const u = state.clubId;
    const cands = st.matches.filter((m) => !m.played && m.a && m.b && (m.a === u || m.b === u));
    if (!cands.length) return null;
    cands.sort((a, b) => {
      const ra = a.roundIdx != null ? a.roundIdx : (a.slot || 0);
      const rb = b.roundIdx != null ? b.roundIdx : (b.slot || 0);
      if (ra !== rb) return ra - rb;
      return (a.slot || 0) - (b.slot || 0);
    });
    return { match: cands[0], stage: st };
  }

  function getNextUserMatchAnywhere(state) {
    // 若当前阶段用户未出战（如直通队等待入围赛结束），向前查找用户即将登场的阶段供 UI 预告
    const ev = state.intlLive;
    if (!ev || ev.finished) return null;
    for (let i = ev.stageIdx + 1; i < ev.stages.length; i++) {
      const s = ev.stages[i];
      const ids = s.seedIds || (s.seedMerge ? s.seedMerge.baseSeedIds : null) || (s.mainGroupMerge ? s.mainGroupMerge.directIds : null) || (s.fromPrevMerge ? s.fromPrevMerge.baseIds : null);
      if (ids && ids.includes(state.clubId)) return { stage: s, stageIndex: i };
    }
    return null;
  }

  function prepareIntlUserMatch(state, matchId, rng) {
    const ev = state.intlLive;
    if (!ev || ev.finished) return { error: '当前没有进行中的国际赛' };
    let m = null, stage = null;
    if (matchId) { const f = findIntlMatch(ev, matchId); m = f.match; stage = f.stage; }
    else { const nx = getNextIntlUserMatch(state); if (nx) { m = nx.match; stage = nx.stage; } }
    if (!m || m.played) return { error: '该场比赛已结束或不存在' };
    if (!m.a || !m.b) return { error: '对手尚未确定，请先推进前置赛程' };
    if (m.a !== state.clubId && m.b !== state.clubId) return { error: '该场比赛不涉及玩家俱乐部' };
    const series = simulateSeries(state, m.a, m.b, m.bestOf, { rng: rng || Math.random, isPlayoff: true });
    return { ok: true, match: m, stage, series };
  }

  function recordIntlUserSeries(state, matchId, series, rng) {
    const ev = state.intlLive;
    if (!ev || !series) return { error: '国际赛数据不存在' };
    const f = findIntlMatch(ev, matchId);
    if (!f.match || f.match.played) return { ok: true, match: f.match, already: true, finishedTournament: !!ev.finished };
    const res = applyIntlResult(state, f.match, f.stage, series, rng || Math.random, true);
    return Object.assign({ stageIdx: ev.stageIdx }, res);
  }

  function quickSimIntlMatch(state, matchId, rng) {
    const ev = state.intlLive;
    if (!ev || ev.finished) return { error: '当前没有可模拟的国际赛' };
    let m = null;
    if (matchId) m = findIntlMatch(ev, matchId).match;
    else { const nx = getNextIntlUserMatch(state); if (nx) m = nx.match; }
    if (!m) return { error: '未找到待模拟的比赛' };
    if (m.played) return { ok: true, match: m, already: true, finishedTournament: !!ev.finished };
    if (!m.a || !m.b) return { error: '双方队伍尚未全部确定' };
    const r = rng || Math.random;
    const userInvolved = m.a === state.clubId || m.b === state.clubId;
    const series = simulateSeries(state, m.a, m.b, m.bestOf, { rng: r, isPlayoff: true, quick: !userInvolved });
    const f = findIntlMatch(ev, matchId || m.id);
    return applyIntlResult(state, f.match, f.stage, series, r, userInvolved);
  }

  function advanceIntlAI(state, rng, opts) {
    opts = opts || {};
    const ev = state.intlLive, r = rng || Math.random;
    if (!ev) return { noIntl: true };
    if (ev.finished) return { finishedTournament: true, waitingForUser: false };
    const startStageIdx = ev.stageIdx;
    let guard = 0;
    while (guard++ < 200) {
      if (ev.finished) break;
      const st = getActiveIntlStage(state);
      if (!st) break;
      // 若用户还有未打的可出战比赛，停下交给玩家
      if (!opts.includeUser) {
        const nx = getNextIntlUserMatch(state);
        if (nx) return { ok: true, waitingForUser: true, match: nx.match, stage: nx.stage, stageAdvanced: ev.stageIdx !== startStageIdx, finishedTournament: false };
      }
      const unplayed = st.matches.filter((m) => !m.played && m.a && m.b && (opts.includeUser || (m.a !== state.clubId && m.b !== state.clubId)));
      if (!unplayed.length) {
        // 若用户比赛已经全部打完但同轮还有依赖未生成或阶段未推进，稍候；若卡死兜底模拟玩家剩余比赛
        const leftUser = st.matches.filter((m) => !m.played && (m.a === state.clubId || m.b === state.clubId));
        if (leftUser.length && leftUser.some((m) => m.a && m.b) && guard > 2) {
          const readyU = leftUser.filter((m) => m.a && m.b)[0];
          simulateOneIntlMatch(state, readyU, r, true);
          continue;
        }
        break;
      }
      if (st.kind === 'roundRobin') {
        const minRound = Math.min(...unplayed.map((m) => m.roundIdx || 0));
        unplayed.filter((m) => (m.roundIdx || 0) === minRound).slice(0, 6).forEach((m) => simulateOneIntlMatch(state, m, r, false));
      } else if (st.kind === 'swiss') {
        const curR = st.currentRound;
        unplayed.filter((m) => m.swissRound === curR).slice(0, 4).forEach((m) => simulateOneIntlMatch(state, m, r, false));
      } else {
        unplayed.slice(0, 3).forEach((m) => simulateOneIntlMatch(state, m, r, false));
      }
    }
    const nx = !ev.finished ? getNextIntlUserMatch(state) : null;
    return { ok: true, finishedTournament: !!ev.finished, waitingForUser: !!nx, match: nx ? nx.match : null, stageAdvanced: ev.stageIdx !== startStageIdx };
  }

  function simIntlStage(state, rng) {
    const ev = state.intlLive, r = rng || Math.random;
    if (!ev || ev.finished) return { finishedTournament: !!(ev && ev.finished) };
    const st = getActiveIntlStage(state);
    const idx = ev.stageIdx;
    let guard = 0;
    while (!ev.finished && ev.stageIdx === idx && guard++ < 500) {
      const ready = st.matches.filter((m) => !m.played && m.a && m.b);
      if (!ready.length) {
        // 清理未就绪的依赖（正常不会走到）
        const left = st.matches.filter((m) => !m.played);
        if (!left.length) break;
        break;
      }
      simulateOneIntlMatch(state, ready[0], r, true);
    }
    return { ok: true, finishedStage: ev.stageIdx !== idx || ev.finished, finishedTournament: !!ev.finished, nextStageName: !ev.finished && ev.stages[ev.stageIdx] ? ev.stages[ev.stageIdx].name : null };
  }

  function simRestOfIntl(state, rng) {
    const ev = state.intlLive, r = rng || Math.random;
    if (!ev) return { ok: false };
    let guard = 0;
    while (!ev.finished && guard++ < 3000) {
      const st = getActiveIntlStage(state);
      if (!st) break;
      const ready = st.matches.filter((m) => !m.played && m.a && m.b);
      if (!ready.length) break;
      // 先打 AI，再打同批用户比赛（让小组排名在玩家赛果前更充分反映）
      const aiFirst = ready.filter((m) => m.a !== state.clubId && m.b !== state.clubId);
      const target = aiFirst.length ? aiFirst[0] : ready[0];
      simulateOneIntlMatch(state, target, r, target.a === state.clubId || target.b === state.clubId);
    }
    return { ok: !!ev.finished, finishedTournament: !!ev.finished, iterations: guard };
  }

  function serializeMatchSummary(m) {
    return {
      id: m.id, a: m.a, b: m.b, bestOf: m.bestOf, scoreText: m.scoreText, homeWins: m.homeWins, awayWins: m.awayWins,
      winnerId: m.winnerId, loserId: m.loserId, roundLabel: m.roundLabel || '', label: m.label || '', groupName: m.groupName || '',
      mvp: m.mvp, isChampionshipFinal: !!m.isChampionshipFinal
    };
  }

  /* ======================================================================
     冠军版本削弱（Riot 特色平衡蓝贴 · 游戏内趣味模拟机制）
     ====================================================================== */
  const PATCH_BOOTCAMP_COST = 250;

  function isBalancePatchActive(state, patch) {
    if (!state || !patch) return false;
    return (patch.weeksLeft || 0) > 0 && (state.year || 0) >= (patch.effectiveYear || patch.year || 0);
  }

  function getBalancePatchList(state) {
    if (!state) return [];
    const out = [];
    const seen = {};
    if (state.balancePatch && state.balancePatch.id) { out.push(state.balancePatch); seen[state.balancePatch.id] = true; }
    (state.balancePatchHistory || []).forEach((p) => {
      if (p && p.id && !seen[p.id]) { out.push(p); seen[p.id] = true; }
    });
    return out;
  }

  function getBalancePatchById(state, id) {
    const list = getBalancePatchList(state);
    if (!list.length) return null;
    if (id) {
      const hit = list.find((p) => p.id === id);
      if (hit) return hit;
    }
    return list[0];
  }

  function patchVersionNo(year, honorType, seedNum) {
    const h = Math.abs(Math.round(seedNum || 0)) % 97;
    if (honorType === 'worlds') {
      if (year === 2013) return '3.14';
      if (year === 2014) return '4.20';
      const major = year <= 2024 ? year - 2010 : year - 2000;
      return major + '.' + (18 + (h % 4));
    }
    const major = year <= 2024 ? year - 2010 : year - 2000;
    if (honorType === 'firststand') return major + '.' + (6 + (h % 3));
    if (year >= 2025 && honorType === 'msi') return major + '.' + (14 + (h % 4));
    return major + '.' + (7 + (h % 6));
  }

  const NERF_CHAMP_NOTES = [
    '他在职业赛场的禁用率高达 92%，对手不得不在第一轮就交出 Ban 位。',
    '与队内其他位置形成的联动收益超出了我们的预期边界。',
    '在熟练玩家手中，该英雄在关键资源团前的压制力过强。',
    '即使前期处于劣势，该英雄依然能稳定地提供超预期的功能性。',
    '我们认为优秀的阵容应该存在短板，而不是五路都没有弱点。'
  ];

  function nerfLinesFor(champName, role, rng) {
    const generic = [
      '基础生命值：降低 24 点',
      '基础护甲：降低 3 点',
      '基础生命回复：每 5 秒降低 0.8',
      '成长生命值：每级降低 12 点'
    ];
    const byRole = {
      TOP: [
        'Q 技能基础伤害：降低 15 / 20 / 25 / 30 / 35',
        'W 技能护盾值：降低 20%',
        'E 技能冷却时间：前期增加 2 秒',
        'R 技能冷却时间：增加 15 秒（13 级前）',
        '被动技能：对英雄额外伤害降低 25%'
      ],
      JGL: [
        '对野怪造成的伤害：降低 15%',
        'Q 技能对野怪的额外伤害加成移除',
        'E 技能基础伤害：降低 20 点',
        '惩戒对野怪的斩杀线协同判定下调',
        'R 技能基础伤害：降低 10%'
      ],
      MID: [
        'Q 技能基础伤害：降低 10 / 15 / 20 / 25 / 30',
        'W 技能冷却时间：全等级增加 2 秒',
        'E 技能法力消耗：增加 15 点',
        'R 技能法术加成：降低 10%',
        '被动技能：清线额外伤害降低 18%'
      ],
      ADC: [
        '基础攻击力：降低 4 点',
        '基础攻击速度成长：降低 2%',
        'Q 技能基础伤害：降低 12 / 16 / 20 / 24 / 28',
        'W 技能额外攻速持续时间：减少 1 秒',
        'R 技能暴击伤害加成：降低 12%'
      ],
      SUP: [
        '基础护甲：降低 4 点',
        'Q 技能冷却时间：前期增加 2 秒',
        'W 技能护盾 / 治疗效果：降低 25%',
        'E 技能法力消耗：增加 10 点',
        'R 技能控制持续时间：减少 0.25 秒'
      ]
    };
    const pool = (byRole[role] || byRole.MID).slice();
    const picked = [];
    while (picked.length < 2 && pool.length) {
      const i = Math.floor(rng() * pool.length);
      picked.push(pool.splice(i, 1)[0]);
    }
    const gi = Math.floor(rng() * generic.length);
    return [picked[0], generic[gi], picked[1]].filter(Boolean);
  }

  function createChampionNerfPatch(state, event, ev, rng) {
    rng = rng || Math.random;
    const hType = event.honorType || event.type || 'msi';
    const champId = event.championId;
    if (!champId) return null;

    const champsMeta = (event.teams || []).find((t) => t.id === champId) || {};
    const champsTeamObj = ((state.teams || []).find((t) => t.id === champId)) || champsMeta || {};
    const champCode = champsMeta.code || champsTeamObj.code || String(champId).replace(/^I_/, '');

    // 夺冠战术风格快照（AI 临时战术在清理前读取）
    let teamStyle = 'balanced';
    if (champId === state.clubId) teamStyle = (state.tactics && state.tactics.style) || 'balanced';
    else if (state.aiTactics && state.aiTactics[champId]) teamStyle = state.aiTactics[champId].style || 'balanced';
    if (!STYLES[teamStyle]) teamStyle = 'balanced';
    const styleLabel = (STYLES[teamStyle] && STYLES[teamStyle].name) || '均衡体系';

    // 冠军首发五人英雄池快照（海外阵容在国际赛关闭后释放，必须在此时冻结）
    const lineupIds = getBestLineup(state, champId) || {};
    let starters = getStarterPlayers(state, champId, lineupIds);
    const roster = getRoster(state, champId) || [];
    ROLES.forEach((r) => {
      if (!starters[r]) {
        const fallback = roster.filter((p) => p.role === r).sort((a, b) => (b.ovr || 0) - (a.ovr || 0))[0];
        if (fallback) starters[r] = fallback;
      }
    });

    const usedChamps = {};
    const nerfedChamps = [];
    ROLES.forEach((r) => {
      const p = starters[r];
      const pool = (p && Array.isArray(p.champs) && p.champs.length ? p.champs : (CHAMPIONS[r] || []));
      let chosen = pool.find((c) => !usedChamps[c]);
      if (!chosen) chosen = (CHAMPIONS[r] || ['阿狸']).find((c) => !usedChamps[c]) || (pool[0] || '阿狸');
      usedChamps[chosen] = true;
      nerfedChamps.push({
        name: chosen,
        role: r,
        playerName: p ? p.name : (event.fmvp && event.fmvp.role === r ? event.fmvp.name : '冠军成员'),
        note: NERF_CHAMP_NOTES[Math.floor(rng() * NERF_CHAMP_NOTES.length)],
        changes: nerfLinesFor(chosen, r, rng)
      });
    });

    const year = event.year || state.year || 2024;
    const isWorlds = hType === 'worlds';
    const weeksTotal = isWorlds ? 26 : (hType === 'firststand' ? 20 : 22);
    const seedNum = (year * 131) + String(champCode).split('').reduce((s, ch) => s + ch.charCodeAt(0), 0);
    const patchNo = patchVersionNo(year, hType, seedNum);
    const id = 'bp_' + year + '_' + hType + '_' + String(champId).replace(/[^a-zA-Z0-9_]/g, '') + '_' + Math.floor(rng() * 1e6).toString(36);
    const fmvpName = event.fmvp && event.fmvp.name ? event.fmvp.name : '';
    const targetIsUser = champId === state.clubId;

    const analysis = [
      '在刚刚落幕的' + event.name + '中，' + champNameOf(event, champCode) + ' 凭借「' + styleLabel + '」体系几乎统治了整个赛场。对手即便在前中期取得经济领先，也很难在中期团战中找到稳定的反制窗口。',
      fmvpName ? '尤其是 ' + fmvpName + (event.fmvp.role ? '（' + (ROLE_META[event.fmvp.role] ? ROLE_META[event.fmvp.role].name : event.fmvp.role) + '）' : '') + ' 在决赛中打出的压制级表现，让我们意识到部分英雄的极限上限需要被重新审视。' : '决赛中几位核心选手的英雄池深度，让对手在 BP 阶段就陷入了被动。',
      '本次更新，我们直接下调了这支冠军队伍五名代表选手最招牌英雄的自身基础数值——这些英雄对赛场上的每一支队伍一视同仁地变弱。同时，我们额外针对 ' + champNameOf(event, champCode) + ' 依赖的「' + styleLabel + '」夺冠打法与团队协同进行了定向调整。我们的目标不是让他们就此沉沦，而是让比赛重新变得有悬念。',
      '请相信，我们并不是针对 ' + champNameOf(event, champCode) + '——毕竟，谁夺冠我们就削谁，这对所有队伍都是公平的。（拳头式平衡哲学）'
    ];

    return {
      id,
      patchNo,
      year,
      honorType: hType,
      eventName: event.name,
      eventLabel: event.name,
      champId,
      champCode,
      champName: event.championName || champCode,
      runnerUpName: event.runnerUpName || '',
      finalsScore: event.finalsScore || '',
      fmvp: fmvpName ? { name: fmvpName, role: event.fmvp.role || '' } : null,
      targetIsUser,
      issuedYear: year,
      effectiveYear: isWorlds ? year + 1 : year,
      weeksTotal,
      weeksLeft: weeksTotal,
      teamStyle,
      styleLabel,
      nerfedChamps,
      analysis,
      bootcampUsed: false,
      baseNerf: isWorlds ? 1.8 : (hType === 'firststand' ? 1.4 : 1.6),
      styleNerf: 0.9,
      disclaimer: '游戏内趣味平衡机制（非官方历史补丁数值）'
    };
  }

  function champNameOf(event, code) {
    return event.championName || code || '冠军队伍';
  }

  function tickBalancePatch(state) {
    const patch = state && state.balancePatch;
    if (!patch) return null;
    if ((patch.weeksLeft || 0) <= 0) return patch;
    if ((state.year || 0) < (patch.effectiveYear || patch.year || 0)) return patch;
    patch.weeksLeft = Math.max(0, (patch.weeksLeft || 0) - 1);
    if (patch.weeksLeft === 0) {
      addNews(state, 'info', '【版本环境回暖】' + patch.patchNo + ' 对 ' + patch.champName + ' 的冠军削弱影响已基本消化完毕，冠军体系重回常规强度。');
    }
    return patch;
  }

  const CHAMP_POOL_INDEX_W = [1.5, 1.0, 0.65, 0.4];

  function nerfedChampMapOf(patch) {
    const m = {};
    ((patch && patch.nerfedChamps) || []).forEach((n) => { if (n && n.name) m[n.name] = true; });
    return m;
  }

  // 英雄池被削权重：越靠前的招牌英雄被点名，实战损失越大；深池冷门英雄受影响很小
  function champPoolNerfWeight(pool, nerfedMap) {
    let w = 0;
    (pool || []).forEach((c, idx) => {
      if (nerfedMap && nerfedMap[c]) w += (idx < CHAMP_POOL_INDEX_W.length ? CHAMP_POOL_INDEX_W[idx] : 0.25);
    });
    return w;
  }

  function computePatchPenalty(state, patch, info) {
    info = info || {};
    const teamId = info.teamId;
    const teamObj = info.team || (state.teams || []).find((t) => t.id === teamId) || (((state.intlLive || {}).teams) || []).find((t) => t.id === teamId) || null;
    const tCode = teamObj && teamObj.code;
    const isTarget = !!(patch && (teamId === patch.champId || (patch.champCode && tCode && tCode === patch.champCode)));
    const active = isBalancePatchActive(state, patch);
    const ratio = active ? clamp((patch.weeksLeft || 0) / (patch.weeksTotal || 1), 0, 1) : 0;

    const nerfedMap = nerfedChampMapOf(patch);
    const fullBase = (patch && patch.baseNerf != null) ? patch.baseNerf : (patch && patch.honorType === 'worlds' ? 1.8 : (patch && patch.honorType === 'firststand' ? 1.4 : 1.6));
    const fullStyle = (patch && patch.styleNerf != null) ? patch.styleNerf : 0.9;
    const baseDrop = isTarget ? fullBase * ratio : 0;
    const styleId = (info.tactics && info.tactics.style) || 'balanced';
    const styleDrop = (isTarget && patch && patch.teamStyle && patch.teamStyle !== 'balanced' && styleId === patch.teamStyle) ? fullStyle * ratio : 0;

    const roleDrops = {}, champDrops = {}, roleHits = {};
    let sumDrop = 0, sumChampDrop = 0, champHitCount = 0;
    ROLES.forEach((r) => {
      const p = info.players && info.players[r];
      const pool = (p && Array.isArray(p.champs)) ? p.champs : [];
      // 全局英雄削弱：只要选手英雄池里有被削英雄就会承受该位置惩罚（任何队伍一视同仁）
      const hits = pool.filter((c) => nerfedMap[c]);
      const cDrop = Math.min(3.6, 1.65 * champPoolNerfWeight(pool, nerfedMap)) * ratio;
      champDrops[r] = cDrop;
      roleHits[r] = hits;
      champHitCount += hits.length;
      sumChampDrop += cDrop;
      // 被削冠军专属额外惩罚：冠军研究针对（基础）+ 夺冠战术体系针对（换战术可免）
      const d = cDrop + (isTarget ? (baseDrop + styleDrop) : 0);
      roleDrops[r] = d;
      sumDrop += d;
    });

    return {
      active: active && (isTarget || sumDrop > 0),
      globalActive: active,
      isTarget,
      patchApplies: active,
      ratio,
      weeksLeft: (patch && patch.weeksLeft) || 0,
      weeksTotal: (patch && patch.weeksTotal) || 0,
      baseDrop: isTarget ? baseDrop : 0,
      styleDrop: isTarget ? styleDrop : 0,
      champDrops,
      champAvgDrop: sumChampDrop / ROLES.length,
      roleDrops,
      roleHits,
      avgDrop: sumDrop / ROLES.length,
      champHitCount
    };
  }

  function applyBalancePatchToContext(state, teamId, ctx) {
    const patch = state && state.balancePatch;
    if (!patch || !ctx || !ctx.phaseRole || !ctx.phases) return ctx;
    const active = isBalancePatchActive(state, patch);
    if (active) {
      // 挂到 ctx 上供 BP 期望与逐局 BP 计算被削英雄全局变弱（pickChampPair / compPhaseDelta / expectedCompPhaseDelta 共用）
      ctx.nerfedChampSet = nerfedChampMapOf(patch);
      ctx.nerfedChampRatio = clamp((patch.weeksLeft || 0) / (patch.weeksTotal || 1), 0, 1);
    }
    const pen = computePatchPenalty(state, patch, {
      teamId,
      team: ctx.team,
      players: ctx.players,
      tactics: ctx.tactics
    });
    if (!pen.globalActive || pen.avgDrop <= 0) {
      ctx.patchEffect = { active: false, isTarget: pen.isTarget, ratio: pen.ratio, totalDrop: 0, champAvgDrop: 0, weeksLeft: pen.weeksLeft, weeksTotal: pen.weeksTotal };
      return ctx;
    }
    ROLES.forEach((r) => {
      const d = pen.roleDrops[r] || 0;
      if (d <= 0) return;
      ['early', 'mid', 'late'].forEach((ph) => {
        if (ctx.phaseRole[ph] && ctx.phaseRole[ph][r] != null) ctx.phaseRole[ph][r] -= d;
      });
      if (ctx.eff && ctx.eff[r] != null) ctx.eff[r] -= d * 0.4;
    });
    // 依据 roleDrops 的扣减量同步修正团队三阶段分（线性加权，保留原有团队加成），保证预览 / WASM / JS 模拟一致
    ['early', 'mid', 'late'].forEach((ph) => {
      let dSum = 0;
      ROLES.forEach((r) => { dSum += (pen.roleDrops[r] || 0) * PHASE_WEIGHTS[ph][r]; });
      ctx.phases[ph] -= dSum;
    });
    ctx.patchEffect = {
      active: true,
      isTarget: pen.isTarget,
      patchNo: patch.patchNo,
      patchId: patch.id,
      ratio: pen.ratio,
      totalDrop: pen.avgDrop,
      champAvgDrop: pen.champAvgDrop,
      baseDrop: pen.baseDrop,
      styleDrop: pen.styleDrop,
      styleAvoided: !!(pen.isTarget && patch.teamStyle && patch.teamStyle !== 'balanced' && ctx.tactics && ctx.tactics.style !== patch.teamStyle),
      champDrops: pen.champDrops,
      roleDrops: pen.roleDrops,
      roleHits: pen.roleHits,
      weeksLeft: pen.weeksLeft,
      weeksTotal: pen.weeksTotal
    };
    return ctx;
  }

  function getPatchImpactForTeam(state, teamId) {
    const patch = state && state.balancePatch;
    if (!patch) return null;
    const ids = teamId === state.clubId ? null : getBestLineup(state, teamId);
    const players = getStarterPlayers(state, teamId, ids || undefined);
    const tactics = teamId === state.clubId ? state.tactics : (state.aiTactics && state.aiTactics[teamId]) || { style: 'balanced' };
    return computePatchPenalty(state, patch, { teamId, players, tactics });
  }

  function getActiveBalancePatchInfo(state) {
    const patch = state && state.balancePatch;
    if (!patch) return null;
    return {
      patch,
      active: isBalancePatchActive(state, patch),
      isTarget: !!(patch.champId === state.clubId || patch.targetIsUser),
      ratio: isBalancePatchActive(state, patch) ? clamp(patch.weeksLeft / patch.weeksTotal, 0, 1) : 0
    };
  }

  function applyPatchBootcamp(state, patchId) {
    if (!state) return { error: '当前没有进行中的游戏。' };
    const patch = getBalancePatchById(state, patchId || (state.balancePatch && state.balancePatch.id));
    if (!patch || patch !== state.balancePatch) return { error: '只能针对当前生效的最新冠军补丁进行特训。' };
    if (patch.champId !== state.clubId && !patch.targetIsUser) return { error: '我方并非本届被削弱的冠军队伍，无需进行冠军适应特训。' };
    if (patch.bootcampUsed) return { error: '本届版本适应特训已经完成过了，安心迎接比赛吧。' };
    if ((patch.weeksLeft || 0) <= 0) return { error: '版本影响已经自然消退，无需再进行特训。' };
    if ((state.cash || 0) < PATCH_BOOTCAMP_COST) return { error: '资金不足：版本适应特训需要 ' + PATCH_BOOTCAMP_COST + ' 万。' };
    state.cash = Math.round(state.cash - PATCH_BOOTCAMP_COST);
    const before = patch.weeksLeft;
    patch.weeksLeft = Math.max(0, Math.round(before * 0.45));
    patch.bootcampUsed = true;
    getUserRoster(state).forEach((p) => { p.morale = clamp((p.morale || 60) + 3, 0, 100); });
    addNews(state, 'club', '【版本适应特训】俱乐部投入 ' + PATCH_BOOTCAMP_COST + ' 万组织封闭训练，提前拆解 ' + patch.patchNo + ' 版本削弱套路，冠军削弱影响周期由剩余 ' + before + ' 周压缩至 ' + patch.weeksLeft + ' 周，全队士气 +3。');
    return { ok: true, message: '特训完成！削弱剩余影响周期已缩短至 ' + patch.weeksLeft + ' 周，全队士气 +3。', weeksLeft: patch.weeksLeft };
  }

  function finalizeIntlTournament(state, rng, opts) {
    opts = opts || {};
    rng = rng || Math.random;
    let ev = state.intlLive;
    if (!ev) return { event: state.lastIntlEvent || null, seasonSummary: state.seasonSummary || null };
    if (!ev.finished) simRestOfIntl(state, rng);
    ev = state.intlLive;

    const finishInfo = computeUserFinishSummary(state, ev);
    const u = state.clubId;
    const userStage = finishInfo.userStage;
    const userFinishText = finishInfo.userFinishText;
    ev.userStage = userStage; ev.userFinishText = userFinishText;

    const allTeams = allEventTeams(state, ev);
    const teamsMeta = allTeams.map((t) => ({
      id: t.id, code: t.code || '', name: t.name, en: t.en || String(t.name).toUpperCase(),
      colors: t.colors || { primary: '#475569', secondary: '#1e293b' }, glyph: t.glyph || String(t.code || t.name).charAt(0),
      region: t.region || 'LPL', intl: !!t.intl, year: ev.year
    }));
    const tById = {}; teamsMeta.forEach((t) => { tById[t.id] = t; });

    const stageSummaries = ev.stages.map((s) => ({
      key: s.key, name: s.name, kind: s.kind, desc: s.desc, bestOf: s.bestOf,
      groupNames: (s.groupNames || []).slice(),
      groupStandings: (s.groupStandings || []).map((rows) => rows.map((r) => ({ teamId: r.teamId, w: r.w, l: r.l, gf: r.gf, ga: r.ga, gd: r.gd, place: r.place, qualified: r.qualified }))),
      swissRecords: s.kind === 'swiss' ? Object.keys(s.records || {}).map((id) => ({ teamId: id, w: s.records[id].w, l: s.records[id].l, seed: s.records[id].seed, qualified: s.records[id].w >= 3 })).sort((a, b) => (b.w - a.w) || (a.l - b.l) || (a.seed - b.seed)) : null,
      qualifiers: (s.qualifiers || []).slice(),
      matches: s.matches.filter((m) => m.played).map(serializeMatchSummary)
    }));
    const rounds = stageSummaries.map((s) => ({
      key: s.key, name: s.name, kind: s.kind, matches: s.matches.map((m) => ({ a: m.a, b: m.b, scoreText: m.scoreText, winnerId: m.winnerId, bestOf: m.bestOf, roundLabel: m.roundLabel, label: m.label }))
    }));

    let gamesPreview = ev.userGamesPreview || [];
    let userOppId = ev.userOppId || (ev.lastUserResult ? ev.lastUserResult.oppId : null);
    if (!gamesPreview.length && userOppId) {
      // 找玩家最近一场有战报的系列赛回放
      for (let i = stageSummaries.length - 1; i >= 0 && !gamesPreview.length; i--) {
        for (let j = stageSummaries[i].matches.length - 1; j >= 0; j--) {
          const mm = stageSummaries[i].matches[j];
          if ((mm.a === u || mm.b === u) && state.matchReports[mm.id]) {
            gamesPreview = state.matchReports[mm.id].games || [];
            userOppId = mm.a === u ? mm.b : mm.a;
            break;
          }
        }
      }
    }

    const event = {
      version: 2,
      type: ev.type, honorType: ev.honorType || ev.type,
      year: ev.year, name: ev.label, fullName: ev.fullName || ev.label, formatText: ev.formatText,
      championId: ev.championId, championName: (tById[ev.championId] || {}).name || (ev.championId ? teamName(ev.championId) : '未知'),
      runnerUpId: ev.runnerUpId, runnerUpName: (tById[ev.runnerUpId] || {}).name || (ev.runnerUpId ? teamName(ev.runnerUpId) : ''),
      finalsScore: ev.finalsScore || '', fmvp: ev.fmvp || null,
      userStage, userFinishText, userParticipated: !!ev.userParticipated,
      userOppId: userOppId || null, userScore: ev.lastUserResult ? ev.lastUserResult.scoreText : '',
      lplTeams: (ev.lplTeamIds || []).map((id) => ({ id, name: (tById[id] || {}).name || teamName(id), seed: ev.lplSeeds[id] || '' })),
      rounds, stages: stageSummaries, teams: teamsMeta,
      games: gamesPreview, userStageLabel: userFinishText
    };

    // 奖励与荣誉沉淀
    const hType = ev.honorType || ev.type;
    if (ev.userParticipated) {
      const prizeTables = {
        worlds: { 1: 3200, 2: 1400, 3: 750, 4: 420, 5: 200 },
        msi: { 1: 1600, 2: 700, 3: 360, 4: 180, 5: 90 },
        firststand: { 1: 1200, 2: 900, 3: 690, 4: 450, 5: 300 },
        msc: { 1: 1000, 2: 500, 3: 280, 4: 160, 5: 80 }
      };
      const table = prizeTables[hType] || prizeTables.msi;
      const prize = table[userStage || 5] || table[5];
      state.cash = Math.round(state.cash + prize);
      event.prize = prize;
      if (userStage === 1) {
        addHonor(state, ev.year, hType, hType === 'worlds' ? '全球总决赛冠军' : (hType === 'msc' ? '季中杯（MSC）冠军' : (hType === 'firststand' ? '全球先锋赛冠军' : '季中冠军赛冠军')), `${ev.label} · FMVP ${ev.fmvp ? ev.fmvp.name : '—'}`);
        state.fanbase = clamp(state.fanbase + 12, 0, 100);
        state.boardConfidence = clamp(state.boardConfidence + 8, 3, 100);
      } else if (userStage === 2) {
        state.fanbase = clamp(state.fanbase + 7, 0, 100);
        state.boardConfidence = clamp(state.boardConfidence + 3.5, 3, 100);
      } else if (userStage === 3) {
        state.fanbase = clamp(state.fanbase + 3, 0, 100);
      }
      // 玩家参赛球员写入游戏内荣誉（标记 inGame，生涯库合并时保留）
      const userRoster = getUserRoster(state);
      const participatedIds = new Set();
      Object.values(ev.playerStats || {}).forEach((st) => { if (userRoster.some((p) => p.id === st.playerId)) participatedIds.add(st.playerId); });
      if (!participatedIds.size) Object.values(getStarterPlayers(state, u)).forEach((p) => participatedIds.add(p.id));
      userRoster.forEach((p) => {
        if (!participatedIds.has(p.id)) return;
        p.honors = p.honors || [];
        const titleStr = userStage === 1 ? `${ev.label} 冠军` : `${ev.label} 参赛`;
        if (!p.honors.some((h) => h.inGame && h.year === ev.year && h.title === titleStr)) {
          p.honors.push({ year: ev.year, type: userStage === 1 ? hType : 'award', title: titleStr, team: teamName(u), inGame: true });
        }
        if (userStage === 1) p.titles = (p.titles || 0) + 1;
        if (ev.fmvp && ev.fmvp.playerId === p.id) {
          p.honors.push({ year: ev.year, type: 'award', title: `${ev.label} FMVP`, team: teamName(u), inGame: true });
        }
      });
      // 全队体能恢复（国际赛落幕休整）
      userRoster.forEach((p) => { p.stamina = clamp(p.stamina + 20, 0, 100); p.form = clamp(p.form, 40, 85); });
    }

    // 若冠军为游戏内 LPL AI 俱乐部，其队员同样记入冠军荣誉
    if (ev.championId && ev.championId !== u && (state.rosters[ev.championId] || []).length) {
      state.rosters[ev.championId].forEach((p) => {
        if (ev.userParticipated || (ev.lplTeamIds || []).includes(ev.championId)) {
          p.titles = (p.titles || 0) + 1;
          p.honors = (p.honors || []).concat([{ year: ev.year, type: hType, title: `${ev.label} 冠军`, team: event.championName, inGame: true }]);
        }
      });
    }

    // 拳头特色：仅先锋赛、MSI、S 赛三大国际赛冠军夺冠后发布定制削弱蓝贴（MSC 季中杯不触发；同一时间仅最新一份主补丁生效）
    const patch = (hType === 'firststand' || hType === 'msi' || hType === 'worlds') ? createChampionNerfPatch(state, event, ev, rng) : null;
    if (patch) {
      if (state.balancePatch) {
        state.balancePatchHistory = state.balancePatchHistory || [];
        if (!state.balancePatchHistory.some((x) => x.id === state.balancePatch.id)) {
          state.balancePatchHistory.unshift(state.balancePatch);
        }
        if (state.balancePatchHistory.length > 30) state.balancePatchHistory = state.balancePatchHistory.slice(0, 30);
      }
      state.balancePatch = patch;
      event.patchId = patch.id;
      event.patchNo = patch.patchNo;
    }

    state.lastIntlEvent = event;
    state.intlHistory = state.intlHistory || [];
    state.intlHistory.push({ year: ev.year, type: hType, label: ev.label, championId: event.championId, championName: event.championName, runnerUpName: event.runnerUpName, fmvp: ev.fmvp ? ev.fmvp.name : null, userStage, userStageLabel: userFinishText });
    state.intlArchive = state.intlArchive || [];
    const archiveCopy = JSON.parse(JSON.stringify(Object.assign({}, event, { games: [] })));
    state.intlArchive.push(archiveCopy);
    if (state.intlArchive.length > 24) state.intlArchive = state.intlArchive.slice(-24);

    // 清理临时挂载
    ev.teams.forEach((t) => {
      if (!(state.teams || []).some((x) => x.id === t.id)) {
        delete state.aiTactics[t.id];
        delete state.aiChemistry[t.id];
      }
    });
    state.intlLive = null;
    activateLeague(state);

    addNews(state, 'intl', `【${ev.label}落幕】${event.championName} 击败 ${event.runnerUpName}（${event.finalsScore || '—'}）夺冠${ev.fmvp ? `，FMVP 由 ${ev.fmvp.name} 获得` : ''}。${ev.userParticipated ? `${teamName(u)} 最终成绩：${userFinishText}，赛事奖金 ${event.prize} 万。` : ''}`);
    if (patch) {
      addNews(state, 'info', `【拳头平衡蓝贴 ${patch.patchNo}】设计师发布《谁夺冠就削谁》版本公告：${patch.champName} 的 ${patch.nerfedChamps.length} 名招牌英雄与「${patch.styleLabel}」体系遭到针对${patch.effectiveYear > patch.issuedYear ? `（将于 ${patch.effectiveYear} 赛季正式生效）` : ''}。`);
    }
    checkAchievements(state);

    // 全球总决赛结束后正式进入赛季结算（offseason）
    let summary = null;
    if (ev.type === 'worlds' && state.phase === 'playoffs') {
      summary = endSeason(state, rng);
      if (summary && patch) { summary.patchId = patch.id; summary.patchNo = patch.patchNo; }
    }
    return { event, seasonSummary: summary, prize: event.prize || 0, patch: patch || null };
  }

  function finishSeasonQuickly(state, rng) {
    rng = rng || Math.random;
    if (state.intlLive) {
      simRestOfIntl(state, rng);
      const r = finalizeIntlTournament(state, rng);
      if (state.phase === 'offseason') return state.seasonSummary;
    }
    // 推进剩余季后赛 AI 场次直到决赛完成
    let guard = 0;
    while (state.phase === 'playoffs' && guard++ < 40) {
      if (state.intlLive) { simRestOfIntl(state, rng); finalizeIntlTournament(state, rng); break; }
      const res = advancePlayoffsAI(state, rng, { quickSim: true });
      if (res.seasonEnded) return state.seasonSummary;
      // 若用户季后赛还有未打比赛则快速模拟
      if (state.phase === 'playoffs') {
        const rIdx = state.playoffs.round;
        const rd = state.playoffs.rounds[rIdx];
        let playedAny = false;
        (rd ? rd.series : []).forEach((s) => {
          if (!s.played && s.homeId && s.awayId) { simulateAIPlayoffSeries(state, s, rng); playedAny = true; }
        });
        if (isRoundComplete(state, rIdx)) finalizePlayoffRoundIfComplete(state, rng);
        else if (!playedAny) break;
      }
    }
    if (state.phase !== 'offseason' && state.playoffs) endSeason(state, rng);
    return state.seasonSummary;
  }

  // 兼容旧脚本：立即同步跑完一届完整的多阶段国际赛并返回完整 event
  function runIntlTournament(state, type, rng) {
    rng = rng || Math.random;
    if (state.intlLive) {
      simRestOfIntl(state, rng);
      finalizeIntlTournament(state, rng);
    }
    const ev = startIntlTournament(state, type, { rng });
    if (!ev) return null;
    simRestOfIntl(state, rng);
    const res = finalizeIntlTournament(state, rng);
    return res.event;
  }

  // 成就检查：解锁后写入 state.achievements 并发新闻
  function checkAchievements(state) {
    const have = state.achievements = state.achievements || {};
    const unlocked = [];
    (RD.ACHIEVEMENTS || []).concat(RD.V12_ACHIEVEMENTS || []).forEach((a) => {
      if (have[a.id]) return;
      let ok = false;
      try { ok = !!a.check(state); } catch (e) { ok = false; }
      if (ok) {
        have[a.id] = state.season || 1;
        unlocked.push({ id: a.id, name: a.name, desc: a.desc });
        addNews(state, 'club', `【成就解锁】「${a.name}」——${a.desc}`);
      }
    });
    return unlocked;
  }

  /* ------------------------------ 青训状态 ------------------------------ */
  function makeAcademyState() {
    return {
      level: 0, coach: 'rookie', focus: 'fundamentals', budget: 'standard', scouting: 0,
      program: 'duel', scrimHistory: [], lastDevSummary: null, ldl: null,
      lastScoutAt: null, scoutCountSeason: 0, totalInvested: 0, weeklySpend: 0,
      promoted: 0, graduated: 0, signed: 0
    };
  }
  function makeThirdTeamState() {
    return {
      enabled: false, established: false, squad: [], intake: null, lastScoutAt: null,
      weeklySpend: 0, games: 0, wins: 0, promoted: 0, history: []
    };
  }
  function ensureThirdTeam(state) {
    state.thirdTeam = Object.assign(makeThirdTeamState(), state.thirdTeam || {});
    if (!Array.isArray(state.thirdTeam.squad)) state.thirdTeam.squad = [];
    if (!Array.isArray(state.thirdTeam.history)) state.thirdTeam.history = [];
    return state.thirdTeam;
  }
  /* ------------------------------ 1.1.1 / v1.2 俱乐部运营状态 ------------------------------ */
  function numOr(value, fallback) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }
  function makeOperationsState() {
    return {
      sponsorId: 'peripheral', sponsorSatisfaction: 72, sponsorYears: 1,
      socialLastWeek: 0, socialStreak: 0, socialLog: [],
      demand: null, demandCooldown: 0, demandHistory: [],
      // v1.2 商务合同 / 舆论 / 周边商品线 / 采访
      contracts: [], publicSentiment: 50, fanMomentum: 0, sentimentLog: [],
      merchLines: [], merchInvestedSeason: null, negotiationLog: [],
      pendingInterview: null, interviewCooldownWeeks: 0,
      resultStreak: 0, socialSeason: 0, negotiationKeys: {}, interviewFollowup: null
    };
  }
  function ensureOperations(state) {
    // 原位合并补默认：保持 state.operations 引用稳定，避免调用链中缓存的 op 失效
    const base = makeOperationsState();
    const raw = (state.operations && typeof state.operations === 'object') ? state.operations : null;
    const op = raw || base;
    Object.keys(base).forEach((k) => { if (op[k] === undefined) op[k] = base[k]; });
    // 数值净化：旧档字段可能为字符串、null、NaN 或越界值
    op.sponsorSatisfaction = clamp(round1(numOr(op.sponsorSatisfaction, 72)), 0, 100);
    op.sponsorYears = clamp(Math.round(numOr(op.sponsorYears, 1)), 1, 5);
    op.socialLastWeek = Math.round(numOr(op.socialLastWeek, 0));
    op.socialStreak = clamp(Math.round(numOr(op.socialStreak, 0)), 0, 30);
    op.demandCooldown = clamp(Math.round(numOr(op.demandCooldown, 0)), 0, 30);
    op.publicSentiment = clamp(round1(numOr(op.publicSentiment, 50)), -100, 100);
    op.fanMomentum = clamp(round1(numOr(op.fanMomentum, 0)), -100, 100);
    op.interviewCooldownWeeks = clamp(Math.round(numOr(op.interviewCooldownWeeks, 0)), 0, 12);
    op.resultStreak = clamp(Math.round(numOr(op.resultStreak, 0)), -30, 30);
    if (op.socialSeason == null) op.socialSeason = 0;
    const nk = (op.negotiationKeys && typeof op.negotiationKeys === 'object' && !Array.isArray(op.negotiationKeys)) ? op.negotiationKeys : {};
    const nkWk = (state.season || 1) + ':' + (state.week || 0);
    Object.keys(nk).forEach((k) => { if (k !== nkWk) delete nk[k]; });
    op.negotiationKeys = nk;
    op.interviewFollowup = (op.interviewFollowup && typeof op.interviewFollowup === 'object') ? op.interviewFollowup : null;
    op.merchInvestedSeason = op.merchInvestedSeason == null ? null : Math.round(numOr(op.merchInvestedSeason, state.season));
    // 数组净化与长度夹逼
    op.socialLog = Array.isArray(op.socialLog) ? op.socialLog.slice(-16) : [];
    op.demandHistory = Array.isArray(op.demandHistory) ? op.demandHistory.slice(-20) : [];
    op.contracts = Array.isArray(op.contracts) ? op.contracts.filter((c) => c && typeof c === 'object') : [];
    op.sentimentLog = Array.isArray(op.sentimentLog) ? op.sentimentLog.slice(-20) : [];
    op.negotiationLog = Array.isArray(op.negotiationLog) ? op.negotiationLog.slice(-12) : [];
    op.merchLines = Array.isArray(op.merchLines)
      ? op.merchLines.filter((l) => l && typeof l === 'object' && (l.season == null || l.season === state.season)).slice(0, 2)
      : [];
    op.pendingInterview = (op.pendingInterview && typeof op.pendingInterview === 'object') ? op.pendingInterview : null;
    state.operations = op;
    return op;
  }
  // 赛季切换时重置商品线投入标记，并清理过期合同（同一赛季内重复调用不清除已投商品线）
  function ensureSeasonBusinessState(state) {
    const op = ensureOperations(state);
    if (op.merchInvestedSeason != null && op.merchInvestedSeason !== state.season) {
      op.merchInvestedSeason = null;
      op.merchLines = [];
    }
    (op.contracts || []).forEach((c) => {
      if (c && c.status === 'active' && c.seasonEnd != null && c.seasonEnd < state.season) c.status = 'expired';
    });
    return op;
  }
  function getActiveContracts(state) {
    const op = state.operations || {};
    const season = state.season || 1;
    return (Array.isArray(op.contracts) ? op.contracts : []).filter((c) =>
      c && c.status === 'active'
      && (c.seasonStart == null || c.seasonStart <= season)
      && (c.seasonEnd == null || c.seasonEnd >= season)
    ).slice(0, 2);
  }
  // 赛制声明式查询：仅已双源核实的年份启用配置，其余统一回退 1.1.x 六强单败规则
  function formatForYear(year) {
    const cfg = PLAYOFF_FORMATS && PLAYOFF_FORMATS[Number(year)];
    if (cfg && cfg.verified === true) return cfg;
    return (PLAYOFF_FORMAT_FALLBACKS && PLAYOFF_FORMAT_FALLBACKS.legacy6) || null;
  }
  // 舆论系数：publicSentiment=50 时为 1.0015，硬夹逼 [0.88, 1.12]
  function getSentimentFactor(state) {
    const op = ensureOperations(state);
    return clamp(0.85 + op.publicSentiment / 330, 0.88, 1.12);
  }
  function getActiveMerchLines(state) {
    const op = ensureOperations(state);
    return (op.merchLines || []).filter((l) => l && (l.season == null || l.season === state.season)).slice(0, 2);
  }
  function getMerchWeekly(state) {
    const bonuses = getFacilityBonuses(state);
    const dif = (RD.DIFFICULTIES || []).find((d) => d.id === state.difficulty) || (RD.DIFFICULTIES || [{}])[1] || {};
    const bizFactor = (1 + bonuses.businessIncome) * (dif.income || 1);
    const lines = getActiveMerchLines(state);
    const weeklyBase = Math.min(14, sum(lines.map((l) => numOr(l.weeklyBase, 0))));
    const popularStarters = ROLES.filter((r) => {
      const p = (state.rosters[state.clubId] || []).find((x) => x.id === (state.lineup && state.lineup[r]));
      return p && p.trait === 'popular';
    }).length;
    const sentimentFactor = getSentimentFactor(state);
    const total = Math.round((state.fanbase * 0.45 + weeklyBase) * bizFactor * (1 + popularStarters * 0.04) * sentimentFactor);
    return { lines, weeklyBase, total, sentimentFactor, popularStarters };
  }
  function adjustSentiment(state, delta, reason, rng) {
    const op = ensureOperations(state);
    const d = clamp(round1(numOr(delta, 0)), -50, 50);
    const before = op.publicSentiment;
    op.publicSentiment = clamp(round1(before + d), -100, 100);
    const applied = round1(op.publicSentiment - before);
    op.sentimentLog = (op.sentimentLog || []).concat([{
      season: state.season, week: state.week, delta: applied, reason: reason || '舆情变动'
    }]).slice(-20);
    return op.publicSentiment;
  }
  // 粉丝动量：近 4 周社媒粉丝净变化滑动均值；舆论每周向 50 回归 1.5 点
  function updateFanMomentum(state) {
    const op = ensureOperations(state);
    const recent = (op.socialLog || []).filter((x) => x && Number.isFinite(Number(x.fan))).slice(-4);
    op.fanMomentum = recent.length ? clamp(round1(mean(recent.map((x) => Number(x.fan)))), -100, 100) : 0;
    return op.fanMomentum;
  }
  function decayWeeklySentiment(state) {
    const op = ensureOperations(state);
    if (op.publicSentiment > 50) op.publicSentiment = clamp(round1(Math.max(50, op.publicSentiment - 1.5)), -100, 100);
    else if (op.publicSentiment < 50) op.publicSentiment = clamp(round1(Math.min(50, op.publicSentiment + 1.5)), -100, 100);
    if (op.interviewCooldownWeeks > 0) op.interviewCooldownWeeks = Math.max(0, op.interviewCooldownWeeks - 1);
    if (op.interviewFollowup && op.interviewFollowup.season === state.season && (state.week || 0) >= (op.interviewFollowup.week || 0)) {
      const fu = op.interviewFollowup; op.interviewFollowup = null;
      adjustSentiment(state, fu.delta || 1, '赛后采访舆论回访', Math.random);
      addNews(state, 'club', `【舆论回访】赛后表态持续发酵，舆论口碑 ${fu.delta >= 0 ? '+' : ''}${fu.delta}。`);
    }
    updateFanMomentum(state);
    return op.publicSentiment;
  }
  function getSponsor(state, id) {
    const sid = id || (state.operations && state.operations.sponsorId) || 'peripheral';
    return SPONSORS.find((s) => s.id === sid) || SPONSORS[0];
  }
  function sponsorClauseActive(state, sponsor) {
    if (!sponsor || !sponsor.clause) return true;
    const c = sponsor.clause;
    if (c.type === 'wins') {
      const row = getStandings(state).find((s) => s.teamId === state.clubId);
      return !!row && row.wins >= c.value;
    }
    if (c.type === 'playoffs') return !!(state.seasonSummary && state.seasonSummary.userStage && state.seasonSummary.userStage <= 4);
    if (c.type === 'top4') return !!(state.seasonSummary && state.seasonSummary.userStage && state.seasonSummary.userStage <= 3);
    if (c.type === 'final') return !!(state.seasonSummary && state.seasonSummary.userStage && state.seasonSummary.userStage <= 2);
    if (c.type === 'champion') return !!(state.seasonSummary && state.seasonSummary.userStage === 1);
    if (c.type === 'fanbase') return (state.fanbase || 0) >= (c.value || 0);
    return true;
  }
  function getSponsorWeekly(state) {
    const op = ensureOperations(state);
    const active = getActiveContracts(state);
    const satFactor = clamp(numOr(op.sponsorSatisfaction, 70) / 70, 0.6, 1.15);
    // 兼容回退：无生效合同时，逐字段沿用 1.1.x 单一 sponsorId 公式
    if (!active.length) {
      const sponsor = getSponsor(state);
      if (!sponsor.weekly) return { base: 0, penalty: 0, weekly: 0, sponsor, clauseOk: true, dealList: [] };
      const clauseOk = sponsorClauseActive(state, sponsor);
      const penalty = clauseOk ? 0 : sponsor.weekly * (sponsor.clause.penalty || 0);
      return {
        base: Math.round(sponsor.weekly * satFactor),
        penalty: Math.round(penalty),
        weekly: Math.max(0, Math.round(sponsor.weekly * satFactor - penalty)),
        sponsor, clauseOk, dealList: []
      };
    }
    let base = 0, penalty = 0, weekly = 0;
    let clauseOk = true;
    const dealList = [];
    active.forEach((c) => {
      const brand = (SPONSOR_BRAND_TIERS || []).find((b) => b.id === c.brandId);
      const name = (brand && brand.name) || (SPONSORS.find((s) => s.id === c.brandId) || {}).name || c.brandId;
      const clauseSponsor = { id: c.brandId, name, weekly: c.weekly || 0, clause: c.clause || null };
      const ok = sponsorClauseActive(state, clauseSponsor);
      if (!ok) clauseOk = false;
      const b = Math.round((c.weekly || 0) * satFactor);
      const p = ok ? 0 : Math.round((c.weekly || 0) * ((c.clause && c.clause.penalty) || 0));
      let revenue = 0;
      if (c.strategy === 'revenue') {
        const strat = (SPONSOR_STRATEGIES || []).find((s) => s.id === 'revenue');
        if (strat) revenue = Math.min(strat.revCap || 20, Math.round((state.fanbase || 0) * 0.45 * (strat.revShare || 0.03)));
      }
      const w = Math.max(0, b - p) + revenue;
      base += b; penalty += p; weekly += w;
      dealList.push({ id: c.id, brandId: c.brandId, name, weekly: c.weekly || 0, base: b, penalty: p, revenue, total: w, clauseOk: ok, clause: c.clause || null, strategy: c.strategy || 'safe' });
    });
    const primary = active[0];
    const sponsor = SPONSORS.find((s) => s.id === primary.brandId) || { id: primary.brandId, name: dealList[0].name, weekly: base, clause: primary.clause || null };
    return { base, penalty, weekly, sponsor, clauseOk, dealList };
  }
  /* ------------------------------ v1.2 商务谈判 / 合同 / 周边商品线 ------------------------------ */
  function pushSentimentLog(state, delta, reason) {
    const op = ensureOperations(state);
    op.sentimentLog = (op.sentimentLog || []).concat([{
      season: state.season, week: state.week, delta: round2(delta || 0), reason: reason || '舆情变动'
    }]).slice(-20);
    return op.sentimentLog;
  }
  function getNegotiationBrands(state) {
    const op = ensureOperations(state);
    const team = getTeam(state.clubId) || {};
    const season = state.season || 1;
    const list = (SPONSOR_BRAND_TIERS || []).map((b) => Object.assign({}, b, {
      unlocked: (team.rep || 0) >= (b.reqRep || 0)
        && (state.fanbase || 0) >= (b.minFanbase || 0)
        && season >= (b.minSeason || 1)
    }));
    // 优先展示当年可用的最高 3 个品牌；不足 3 个时以未解锁品牌补齐，便于玩家看到成长目标
    const unlocked = list.filter((b) => b.unlocked).sort((a, b) => b.tier - a.tier).slice(0, 3);
    if (unlocked.length >= 3) return unlocked;
    const locked = list.filter((b) => !b.unlocked).sort((a, b) => a.tier - b.tier);
    return unlocked.concat(locked).slice(0, 3);
  }
  function clauseForBrand(brand, strategy, offerRatio) {
    const pool = SPONSOR_CLAUSES || [];
    if (!pool.length) return { type: 'wins', value: 8, penalty: 0.25, label: '赛季胜场 ≥ 8' };
    const tierIdx = clamp(Math.round(numOr(brand.tier, 1)) - 1, 0, pool.length - 1);
    const push = numOr(offerRatio, 1) >= 1.25 ? 1 : 0;
    const base = pool[clamp(tierIdx + push, 0, pool.length - 1)];
    const strat = (SPONSOR_STRATEGIES || []).find((s) => s.id === (strategy && strategy.id)) || SPONSOR_STRATEGIES[0] || { penaltyMul: 1 };
    const penalty = clamp(round2(numOr(base.penalty, 0.25) * numOr(strat.penaltyMul, 1) * clamp(numOr(offerRatio, 1), 0.85, 1.25)), 0.10, 0.60);
    return {
      type: base.type, value: base.value, penalty: penalty,
      label: base.label + (strategy && strategy.id === 'gamble' ? '（对赌加成）' : ''),
      desc: base.desc
    };
  }
  function makeContractOffer(state, brand, strategy, priceRatio, clause, round, rng) {
    const years = clamp(Math.round(numOr(strategy.years, 1)), 1, 3);
    const weekly = Math.max(1, Math.round(numOr(brand.baseWeekly, 18) * clamp(priceRatio, 0.7, 1.6)));
    const buyout = Math.round(weekly * clamp(numOr(strategy.buyoutMul, 1), 0.8, 2) * 6);
    return {
      id: 'deal_' + brand.id + '_S' + (state.season || 1) + '_' + Math.floor(numOr(rng, Math.random)() * 1e6).toString(36),
      brandId: brand.id, brandName: brand.name, weekly: weekly,
      years: years, seasonStart: state.season || 1, seasonEnd: (state.season || 1) + years - 1,
      clause: clause, buyout: buyout, strategy: strategy.id, status: 'active',
      signedSeason: state.season || 1, round: round, priceRatio: round2(priceRatio)
    };
  }
  /**
   * 两轮赞助谈判：3 个当年可用品牌 × 2 轮报价 × 三策略。
   * 兼容两种调用形态：negotiateSponsor(state, brandId, round, strategy, offerRatio, rng)
   * 与设计文档签名 negotiateSponsor(state, brandId, strategy, intensity, rng)。
   */
  function negotiateSponsor(state, brandId, round, strategy, offerRatio, rng) {
    if (typeof round === 'string' || (round && typeof round === 'object')) {
      rng = offerRatio; offerRatio = strategy; strategy = round; round = 1;
    }
    if (typeof offerRatio === 'function') { rng = offerRatio; offerRatio = null; }
    rng = rng || Math.random;
    const op = ensureOperations(state);
    const brand = getNegotiationBrands(state).find((b) => b.id === brandId)
      || (SPONSOR_BRAND_TIERS || []).find((b) => b.id === brandId);
    if (!brand) return { ok: false, status: 'reject', message: '该品牌本季未开放谈判。' };
    if (!brand.unlocked) {
      return { ok: false, status: 'reject', message: `品牌「${brand.name}」暂未开放：需声望 ${brand.reqRep}、粉丝 ${brand.minFanbase}、第 ${brand.minSeason} 赛季起。` };
    }
    const r = clamp(Math.round(numOr(round, 1)), 1, 2);
    const stratId = typeof strategy === 'object' && strategy ? strategy.id : strategy;
    const strat = (SPONSOR_STRATEGIES || []).find((s) => s.id === stratId) || SPONSOR_STRATEGIES[0];
    const ratio = clamp(numOr(offerRatio, 1), 0.7, 1.6);
    const nkWeek = (state.season || 1) + ':' + (state.week || 0);
    const usedRounds = (op.negotiationKeys && op.negotiationKeys[nkWeek]) || {};
    const dup = !!usedRounds[brand.id + ':' + r];
    if (dup) return { ok: false, status: 'duplicate', message: '本周该报价轮次已谈过，请更换轮次或下周再谈。' };

    const team = getTeam(state.clubId) || {};
    const rep = numOr(team.rep, 3.5);
    const fanbase = numOr(state.fanbase, 40);
    const opinion = numOr(op.publicSentiment, 50);
    const board = numOr(state.boardConfidence, 70);
    // PRD 定价公式，夹逼 [0.7, 1.6] × baseWeekly
    const marketMul = clamp(0.75 + rep * 0.045 + fanbase / 220 + opinion / 500, 0.7, 1.6);
    const rawRatio = clamp(marketMul * ratio * numOr(strat.weeklyMul, 1), 0.7, 1.6);
    const fairRatio = clamp(0.90 + rep * 0.012 + fanbase / 600 + opinion / 1200 + board / 2400 + (r - 1) * 0.08, 0.85, 1.45);
    const clause = clauseForBrand(brand, strat, ratio);
    const noise = (rng() - 0.5) * 0.05;
    let status = 'accept';
    let agreedRatio = rawRatio;
    let message = '';
    if (rawRatio > fairRatio + (r === 1 ? 0.10 : 0.24) + noise) {
      status = r === 1 ? 'counter' : 'reject';
      agreedRatio = clamp(fairRatio + (r === 1 ? 0.04 : 0.10), 0.7, 1.6);
      message = status === 'counter'
        ? `「${brand.name}」认为报价偏高，还价至 ${Math.round(numOr(brand.baseWeekly, 18) * agreedRatio)} 万/周（第 2 轮可再谈）。`
        : `「${brand.name}」预算差距过大，本轮谈判破裂。`;
    } else if (rawRatio < 0.78) {
      agreedRatio = clamp(Math.max(rawRatio, 0.78 + (r - 1) * 0.05), 0.7, 1.6);
      message = `「${brand.name}」对报价偏低提出微调，最终 ${Math.round(numOr(brand.baseWeekly, 18) * agreedRatio)} 万/周即可成交。`;
    } else {
      message = `「${brand.name}」接受「${strat.name}」方案：${Math.round(numOr(brand.baseWeekly, 18) * agreedRatio)} 万/周，签约 ${strat.years} 年。`;
    }
    const offer = makeContractOffer(state, brand, strat, agreedRatio, clause, r, rng);
    offer.status = 'proposed';
    offer.brandTone = brand.tone || '';
    offer.weeklyRange = [Math.round(numOr(brand.baseWeekly, 18) * 0.7), Math.round(numOr(brand.baseWeekly, 18) * 1.6)];
    offer.marketMul = round2(marketMul);
    offer.fairRatio = round2(fairRatio);
    offer.requestedRatio = round2(rawRatio);
    usedRounds[brand.id + ':' + r] = true;
    op.negotiationKeys = {}; op.negotiationKeys[nkWeek] = usedRounds;
    op.negotiationLog = (op.negotiationLog || []).concat([{
      season: state.season, week: state.week, round: r, brandId: brand.id,
      strategy: strat.id, ratio: round2(rawRatio), status: status
    }]).slice(-12);
    return { ok: status !== 'reject', status: status, offer: status === 'reject' ? null : offer, message: message };
  }
  function acceptContract(state, offer) {
    if (!offer || typeof offer !== 'object') return { ok: false, message: '没有可签署的报价。' };
    const op = ensureOperations(state);
    const active = getActiveContracts(state);
    if (active.length >= 2 && !active.some((c) => c.brandId === offer.brandId)) {
      return { ok: false, message: '生效合同已达上限（2 份），请先解约一份。' };
    }
    const brand = (SPONSOR_BRAND_TIERS || []).find((b) => b.id === offer.brandId);
    if (!brand) return { ok: false, message: '品牌不存在。' };
    // 同品牌续签替换旧约，不计入 2 份上限
    active.filter((c) => c.brandId === offer.brandId).forEach((c) => { c.status = 'replaced'; });
    const contract = {
      id: offer.id || ('deal_' + offer.brandId + '_' + (state.season || 1) + '_' + Math.floor(Math.random() * 1e6).toString(36)),
      brandId: offer.brandId, brandName: brand.name,
      weekly: clamp(Math.round(numOr(offer.weekly, brand.baseWeekly)), 1, Math.round(numOr(brand.baseWeekly, 18) * 1.6)),
      years: clamp(Math.round(numOr(offer.years, 1)), 1, 3),
      seasonStart: state.season || 1,
      clause: offer.clause || null,
      buyout: Math.max(0, Math.round(numOr(offer.buyout, 0))),
      strategy: offer.strategy || 'safe',
      status: 'active',
      signedSeason: state.season || 1,
      priceRatio: numOr(offer.priceRatio, 1)
    };
    contract.seasonEnd = contract.seasonStart + contract.years - 1;
    op.contracts = (op.contracts || []).concat([contract]);
    op.sponsorId = contract.brandId;
    op.sponsorSatisfaction = 72;
    op.sponsorYears = contract.years;
    addNews(state, 'finance', `【商务签约】${teamName(state.clubId)} 与「${contract.brandName}」签下 ${contract.years} 年合同，周薪 ${contract.weekly} 万${contract.clause ? `（条款：${contract.clause.label}，未达标扣 ${Math.round(contract.clause.penalty * 100)}%）` : ''}，违约金 ${contract.buyout} 万。`);
    return { ok: true, contract: contract, message: `已与「${contract.brandName}」签约（${contract.weekly} 万/周 × ${contract.years} 年）` };
  }
  function terminateContract(state, contractId, rng) {
    const op = ensureOperations(state);
    const idx = (op.contracts || []).findIndex((c) => c && c.id === contractId && c.status === 'active');
    if (idx < 0) return { ok: false, penalty: 0, message: '未找到生效合同。' };
    const c = op.contracts[idx];
    const penalty = Math.max(0, Math.round(numOr(c.buyout, 0)));
    c.status = 'terminated';
    state.cash = Math.round(numOr(state.cash, 0) - penalty);
    op.negotiationLog = (op.negotiationLog || []).concat([{
      season: state.season, week: state.week, round: 0, brandId: c.brandId,
      strategy: c.strategy || 'safe', ratio: 0, status: 'terminated', penalty: penalty
    }]).slice(-12);
    const rest = getActiveContracts(state);
    if (op.sponsorId === c.brandId) {
      op.sponsorId = rest.length ? rest[0].brandId : 'peripheral';
      op.sponsorSatisfaction = 72;
      op.sponsorYears = 1;
    }
    addNews(state, 'finance', `【合同解约】${teamName(state.clubId)} 提前终止与「${c.brandName || c.brandId}」的合作，支付违约金 ${penalty} 万。`);
    return { ok: true, penalty: penalty, message: `已解约「${c.brandName || c.brandId}」，支付违约金 ${penalty} 万` };
  }
  function selectMerchLine(state, lineId) {
    const op = ensureSeasonBusinessState(state);
    const line = (MERCH_LINES || []).find((l) => l.lineId === lineId);
    if (!line) return { ok: false, message: '周边商品线不存在。' };
    const lines = getActiveMerchLines(state);
    if (lines.some((l) => l.lineId === lineId)) return { ok: false, message: `「${line.name}」本季已投入运营。` };
    if (lines.length >= 2) return { ok: false, message: '每赛季最多同时运营 2 条周边商品线。' };
    // 一次性企划费：每赛季仅首次投入时扣费，避免重复扣费
    let cost = 0;
    if (op.merchInvestedSeason !== state.season) {
      cost = Math.max(0, Math.round(numOr(line.investedCost, 0)));
      state.cash = Math.round(numOr(state.cash, 0) - cost);
      op.merchInvestedSeason = state.season;
    }
    lines.push({ lineId: line.lineId, name: line.name, season: state.season, weeklyBase: numOr(line.weeklyBase, 0), investedCost: cost });
    op.merchLines = lines.slice(0, 2);
    addNews(state, 'finance', `【周边企划】${teamName(state.clubId)} 上线「${line.name}」商品线，预计周产出 +${line.weeklyBase} 万${cost ? `，企划投入 ${cost} 万` : '（本季企划费已投入）'}。`);
    return { ok: true, cost: cost, lines: op.merchLines, message: `已上线「${line.name}」${cost ? `（企划投入 ${cost} 万）` : ''}` };
  }

  function getSalaryCap(state) {
    const fin = getWeeklyFinance(state);
    const cap = Math.round((fin.leagueShare + fin.merch) * getSeasonWeeks(state) * SALARY_CAP_FACTOR);
    return { cap, used: fin.totalSalary, ratio: cap > 0 ? fin.totalSalary / cap : 0, over: fin.totalSalary > cap, warn: fin.totalSalary >= cap * SALARY_CAP_WARN };
  }
  function setSponsor(state, sponsorId) {
    const op = ensureOperations(state);
    const sponsor = getSponsor(state, sponsorId);
    const team = getTeam(state.clubId);
    if (!sponsor) return { ok: false, message: '赞助商不存在' };
    if ((team.rep || 0) < sponsor.reqRep) return { ok: false, message: `俱乐部声望不足（需要 ${sponsor.reqRep}，当前 ${team.rep || 0}）` };
    if (sponsor.id === op.sponsorId) return { ok: false, message: '当前已签约该赞助商' };
    op.sponsorId = sponsor.id;
    op.sponsorSatisfaction = 72;
    op.sponsorYears = 1;
    addNews(state, 'finance', `【商业合作】${teamName(state.clubId)} 与「${sponsor.name}」签约，预计周赞助 ${sponsor.weekly} 万${sponsor.clause ? `（考核：${sponsor.clause.label}）` : ''}。`);
    return { ok: true, message: `已签约「${sponsor.name}」` };
  }
  function runSocialAction(state, actionId, rng) {
    rng = rng || Math.random;
    const op = ensureOperations(state);
    const act = SOCIAL_ACTIONS.find((a) => a.id === actionId);
    if (!act) return { ok: false, message: '运营方式不存在' };
    if (op.socialLastWeek === state.week && state.season === (op.socialSeason || state.season)) {
      return { ok: false, message: '本周已进行过社媒运营，下周可再次发布' };
    }
    op.socialLastWeek = state.week;
    op.socialSeason = state.season;
    const streak = op.socialStreak || 0;
    const decay = Math.max(0.55, 1 - streak * 0.09);
    const fanDelta = round1(act.fan * decay + (gauss(rng) * 0.4));
    state.fanbase = clamp(round1(state.fanbase + fanDelta), 0, 100);
    state.boardConfidence = clamp(round1(state.boardConfidence + act.board), 0, 100);
    op.sponsorSatisfaction = clamp(round1(op.sponsorSatisfaction + act.sponsor), 0, 100);
    getUserRoster(state).forEach((p) => { p.morale = clamp(round1(p.morale + act.morale), 0, 100); });
    if (act.fan > 0 && streak >= 2) op.sponsorSatisfaction = clamp(round1(op.sponsorSatisfaction + 1), 0, 100);
    op.socialStreak = act.fan > 0 ? streak + 1 : 0;
    op.socialLog = (op.socialLog || []).concat([{ week: state.week, season: state.season, action: act.id, name: act.name, fan: fanDelta }]).slice(-16);
    const socialSentiment = clamp(round1((act.fan > 0 ? 1.2 + act.fan * 0.6 : -1.0) * decay - (op.publicSentiment > 70 ? 0.8 : 0)), -8, 8);
    adjustSentiment(state, socialSentiment, '社媒·' + act.name, rng);
    updateFanMomentum(state);
    addNews(state, 'club', `【社媒运营】${act.name}：粉丝 ${fanDelta >= 0 ? '+' : ''}${fanDelta}，董事会信心 ${act.board >= 0 ? '+' : ''}${act.board}，赞助商满意度 +${act.sponsor}。`);
    return { ok: true, message: `${act.name}完成 · 粉丝 ${fanDelta >= 0 ? '+' : ''}${fanDelta}`, act, fanDelta };
  }
  // 选手诉求：低士气 / 合同年 / 长期替补时触发，每周最多一条
  function rollPlayerDemand(state, rng) {
    rng = rng || Math.random;
    const op = ensureOperations(state);
    if (op.demand || (op.demandCooldown || 0) > 0) return null;
    if (state.week < 3 || state.week > getSeasonWeeks(state) - 2) return null;
    const roster = getUserRoster(state);
    const starters = new Set(Object.values(state.lineup || {}));
    // 个人化退役意向：生涯末期 + 伤病/士气/下滑综合评分较高的老将，赛季中有概率向俱乐部表达退役想法
    const retireCands = roster.filter((p) => p.age >= 26 && p.retirePromisedSeason !== state.season
      && retirementAssessment(state, p).score >= 30);
    if (retireCands.length && rng() < 0.28) {
      const rp = retireCands[Math.floor(rng() * retireCands.length)];
      const ra = retirementAssessment(state, rp);
      const rd = {
        playerId: rp.id, name: rp.name, role: rp.role, type: 'retire',
        title: `${rp.name} 向俱乐部表达退役想法`,
        desc: `${rp.name}（${ROLE_META[rp.role].name}，${rp.age} 岁，能力 ${rp.ovr} / 巅峰 ${ra.peakOvr}）近期状态与职业规划出现动摇：${ra.factors.slice(0, 3).join('、')}。他希望听取你的态度。`,
        prob: ra.probability
      };
      op.demand = rd;
      return rd;
    }
    const candidates = roster.filter((p) => {
      const expected = expectedSalary(p);
      return p.morale < 52 || (p.contractYears <= 1 && p.salary < expected * 0.95)
        || (!starters.has(p.id) && p.ovr >= 78 && p.age <= 27);
    }).sort((a, b) => a.morale - b.morale);
    if (!candidates.length) return null;
    if (rng() > 0.42) return null;
    const p = candidates[Math.min(candidates.length - 1, Math.floor(rng() * Math.min(2, candidates.length)))];
    const isStarter = starters.has(p.id);
    const askRaise = Math.round(expectedSalary(p) * 1.12 / 5) * 5;
    const type = !isStarter && p.ovr >= 78 ? 'playingTime' : 'raise';
    const demand = {
      playerId: p.id, name: p.name, role: p.role, type,
      raise: askRaise,
      title: type === 'playingTime' ? `${p.name} 要求首发机会` : `${p.name} 提出续约加薪诉求`,
      desc: type === 'playingTime'
        ? `${p.name}（${ROLE_META[p.role].name}，能力 ${p.ovr}）认为自己具备首发实力，近期士气 ${Math.round(p.morale)}，要求进入首发轮换，否则考虑赛季末离队。`
        : `${p.name}（${ROLE_META[p.role].name}，能力 ${p.ovr}，合同 ${p.contractYears} 年）对当前年薪 ${p.salary} 万不满，希望提升至 ${askRaise} 万/年，否则可能影响更衣室氛围。`
    };
    op.demand = demand;
    return demand;
  }
  function resolveDemand(state, choice, rng) {
    rng = rng || Math.random;
    const op = ensureOperations(state);
    const d = op.demand;
    if (!d) return { ok: false, message: '当前没有待处理的选手诉求' };
    const p = getUserRoster(state).find((x) => x.id === d.playerId);
    op.demand = null;
    op.demandCooldown = 6;
    if (!p) return { ok: false, message: '相关球员已不在队中' };
    if (d.type === 'retire') {
      let rmsg = '';
      if (choice === 'honor') {
        const rr = retirePlayer(state, p.id, '与俱乐部充分沟通后决定挂靴，俱乐部为其举办退役仪式', { userClub: true });
        if (!rr.ok) { op.demand = d; return rr; }
        state.chemistry = clamp(round1(state.chemistry - 2), 0, 100);
        op.demandHistory = (op.demandHistory || []).concat([{ season: state.season, week: state.week, name: d.name, type: 'retire', choice: 'honor', cash: 0, morale: 0 }]).slice(-24);
        rmsg = `已尊重 ${p.name} 的决定并举办退役仪式，其职业生涯记录已收入「荣誉室 · 退役名人堂」。`;
        addNews(state, 'club', `【退役仪式】${rmsg}`);
        return { ok: true, retired: true, message: rmsg };
      }
      if (choice === 'persuade') {
        p.morale = clamp(round1(p.morale + 14), 0, 100);
        state.chemistry = clamp(round1(state.chemistry + 2), 0, 100);
        p.retirePromisedSeason = state.season;
        rmsg = `你与 ${p.name} 深谈至深夜并承诺战术地位，他决定履行完本赛季合同，继续征战。`;
      } else {
        p.morale = clamp(round1(p.morale - 8), 0, 100);
        state.chemistry = clamp(round1(state.chemistry - 3), 0, 100);
        state.boardConfidence = clamp(round1(state.boardConfidence + 1), 0, 100);
        p.retirePromisedSeason = state.season;
        rmsg = `你以合同与纪律要求 ${p.name} 必须打完本赛季，他留了下来，但心情明显低落。`;
      }
      op.demandHistory = (op.demandHistory || []).concat([{ season: state.season, week: state.week, name: d.name, type: 'retire', choice, cash: 0, morale: choice === 'persuade' ? 14 : -8 }]).slice(-24);
      addNews(state, 'club', `【更衣室】${rmsg}`);
      return { ok: true, message: rmsg, choice };
    }
    let message = '', morale = 0, chem = 0, cash = 0, board = 0;
    if (choice === 'accept') {
      if (d.type === 'raise') {
        const delta = Math.max(0, d.raise - p.salary);
        if (delta > state.cash) {
          op.demand = d;
          return { ok: false, message: `资金不足，无法满足（需要补差 ${delta} 万）` };
        }
        state.cash -= delta;
        p.salary = d.raise;
        p.contractYears = Math.max(p.contractYears, 2);
        cash = -delta;
        morale = 16; chem = 3; board = -1.2;
        message = `已与 ${p.name} 续约加薪至 ${p.salary} 万/年（合同 ${p.contractYears} 年），更衣室气氛回暖。`;
      } else {
        // 承诺下轮首发：把该位置首发换为该球员
        state.lineup[p.role] = p.id;
        morale = 18; chem = 2; board = -0.5;
        message = `已承诺 ${p.name} 出任 ${ROLE_META[p.role].name} 首发，士气大幅提升。`;
      }
    } else if (choice === 'calm') {
      const ok = rng() < 0.55;
      morale = ok ? 6 : -5;
      chem = ok ? 1 : -2;
      message = ok ? `${p.name} 接受了沟通，暂时稳定情绪，但诉求仍未根本解决。` : `${p.name} 对口头安抚并不买账，士气继续下滑。`;
    } else if (choice === 'release') {
      morale = 8; chem = -4; board = -1.0;
      p.morale = clamp(p.morale + morale, 0, 100);
      message = `已告知 ${p.name} 可在转会窗自行寻找下家，更衣室默契略有波动。`;
    } else {
      morale = -16; chem = -6; board = 1.2;
      message = `强硬回绝了 ${p.name} 的诉求，董事会认可纪律，但更衣室气氛转冷。`;
    }
    p.morale = clamp(round1(p.morale + morale), 0, 100);
    state.chemistry = clamp(round1(state.chemistry + chem), 0, 100);
    state.boardConfidence = clamp(round1(state.boardConfidence + board), 0, 100);
    op.demandHistory = (op.demandHistory || []).concat([{
      season: state.season, week: state.week, name: d.name, type: d.type, choice, cash, morale
    }]).slice(-24);
    addNews(state, 'club', `【更衣室】${message}`);
    return { ok: true, message, choice, name: p.name };
  }

  /* ======================================================================
     退役系统：完全由选手个人状态模型驱动（年龄、巅峰下滑、特质、伤病、士气、
     出场时间、合同与续约前景、生涯年限与冠军荣誉），代码模拟 + 个人决策
     ====================================================================== */
  function proYearsFor(state, p) {
    const year = state.year || ERA_YEAR;
    if (p.debutYear) return Math.max(1, year - p.debutYear + 1);
    const rc = p.realCareer || [];
    if (rc.length && rc[0].year) return Math.max(1, year - rc[0].year + 1);
    // 估算出道年龄：青训晋升者 17 岁出道，常规选手 18 岁出道
    const debutAge = p.youthBorn ? 17 : 18;
    return Math.max(1, (p.age || 18) - debutAge);
  }

  function postCareerFor(state, p) {
    const R = RD.RETIRE_POST_CAREERS || {};
    const peak = p.peakOvr || p.ovr;
    const leadership = (p.attrs && p.attrs.leadership) || 60;
    let key = 'streamer';
    if (p.trait === 'popular' && peak >= 78) key = 'streamer';
    else if (p.trait === 'commander' || leadership >= 82) key = 'coach';
    else if (peak >= 80 || p.trait === 'popular') key = 'analyst';
    else if (p.trait === 'grinder' || p.trait === 'steady') key = 'scout';
    return Object.assign({}, R[key] || { id: key, label: key, desc: '' });
  }

  // 计算某位选手当前的退役倾向（只读，不修改任何存档字段）
  function retirementAssessment(state, p) {
    const age = (p && p.age) || 20;
    if (!p || age < 23) {
      return {
        score: 0, probability: 0, level: 'low', label: '黄金生涯期 · 不考虑退役',
        peakOvr: (p && (p.peakOvr || p.ovr)) || 0, decline: 0, proYears: proYearsFor(state, p || { age: 20 }),
        factors: ['年龄尚轻，职业上升期']
      };
    }
    const peakOvr = p.peakOvr || Math.max(p.ovr, p.potential || p.ovr);
    const decline = round1(Math.max(0, peakOvr - p.ovr));
    const proYears = proYearsFor(state, p);
    const factors = [];
    let score = 0;
    // 1) 年龄曲线（电竞职业寿命：27 后进入尾声，30 后急剧上升）
    if (age <= 26) score += (age - 23) * 2;
    else if (age <= 28) score += 6 + (age - 26) * 6;       // 27:12, 28:18
    else if (age <= 30) score += 18 + (age - 28) * 9;       // 29:27, 30:36
    else if (age <= 32) score += 36 + (age - 30) * 10;      // 31:46, 32:56
    else score += 56 + (age - 32) * 13;                     // 33:69, 34:82, 35:95
    factors.push(`年龄 ${age} 岁`);
    // 2) 个人能力相对巅峰的下滑幅度（选手本人最直观的感知）
    if (decline >= 2) {
      score += decline * 2.4;
      if (decline >= 5) factors.push(`较巅峰 ${peakOvr} 下滑 ${decline} 点`);
    }
    // 3) 出场时间与首发地位
    const starters = new Set(Object.values(state.lineup || {}));
    const onUser = p.teamId === state.clubId || (state.rosters[state.clubId] || []).some((x) => x.id === p.id);
    const isStarter = !onUser ? (p.ovr >= (getTeam(p.teamId) || {}).baseOvr - 2) : starters.has(p.id);
    if (!isStarter) {
      const bw = p.benchWeeks || 0;
      score += 7 + Math.min(12, bw * 0.6);
      factors.push('非绝对主力，出场时间有限');
    } else if (age >= 29) {
      score -= 4; // 仍是首发说明宝刀未老
    }
    // 4) 士气与更衣室情绪
    const morale = p.morale != null ? p.morale : 65;
    if (morale < 38) { score += 14; factors.push(`士气低落（${Math.round(morale)}）`); }
    else if (morale < 50) { score += 6; }
    else if (morale >= 72) { score -= 6; factors.push('团队氛围积极，乐在赛场'); }
    // 5) 伤病史与体质（特质）
    const injuryCareer = p.injuryCareer || 0;
    if (injuryCareer >= 8) { score += Math.min(16, injuryCareer * 0.6); factors.push(`生涯累计伤停 ${Math.round(injuryCareer)} 周`); }
    if (p.injuryWeeks > 0) { score += 8; factors.push('正在伤病恢复期'); }
    if (p.trait === 'fragile') { score += 9; factors.push('玻璃人体质：伤病恢复压力大'); }
    // 6) 个人性格特质对生涯长度的影响
    if (p.trait === 'ironman') { score -= 13; factors.push('劳模特质：自律与体能延长职业寿命'); }
    if (p.trait === 'grinder') { score -= 8; factors.push('训练狂特质：坚持高强度训练'); }
    if (p.trait === 'steady') { score -= 4; factors.push('稳定先生：状态波动小'); }
    if (p.trait === 'commander') { score -= 5; factors.push('指挥官特质：场上领袖价值突出'); }
    if (p.trait === 'loner' && morale < 50) { score += 4; }
    // 7) 合同与续约市场（合同年到期的老将若无保障，退役意愿上升）
    const expected = expectedSalary(p);
    if ((p.contractYears || 1) <= 1 && age >= 26) {
      if (p.ovr < 72 || p.salary > expected * 1.12) { score += 11; factors.push('合同即将到期，难获心仪报价'); }
      else { score += 4; factors.push('合同年面临去留抉择'); }
    }
    // 8) 生涯长度与荣誉心态（追梦 vs 功成身退）
    if (proYears >= 8) { score += 7; factors.push(`已征战职业赛场 ${proYears} 年`); }
    const titles = p.titles || 0;
    if (!titles && (p.trait === 'bigheart' || p.trait === 'clutch') && age < 34) {
      score -= 7; factors.push('大心脏/关键先生：尚未夺冠，仍想搏一把');
    }
    if (titles > 0 && age >= 28) { score += 4; factors.push(`已获 ${titles} 座冠军，具备功成身退底气`); }
    if (p.ovr >= 84 && age <= 31) { score -= 9; factors.push('实力依旧处于顶尖行列'); }
    if (p.retirePromisedSeason === state.season) { score -= 40; factors.push('已向俱乐部承诺本赛季留队'); }

    const clampedScore = Math.max(0, Math.round(score));
    let probability = clamp(clampedScore / 115, 0, 0.88);
    if (age < 24) probability = 0;
    if (age >= 37) { probability = 1; factors.push('已达职业选手生涯极限年龄'); }
    if (age >= 33 && p.ovr < 64) { probability = Math.max(probability, 0.75); }
    const level = probability < 0.16 ? 'low' : probability < 0.33 ? 'considering' : probability < 0.5 ? 'high' : 'imminent';
    const label = { low: '退役意愿很低 · 渴望继续征战', considering: '偶有退役念头 · 视下赛季状态而定', high: '认真考虑挂靴 · 退役风险偏高', imminent: '退役意愿强烈 · 极可能挂靴' }[level];
    return { score: clampedScore, probability: round1(probability * 100) / 100, level, label, peakOvr, decline, proYears, factors };
  }

  // 执行一名选手的退役（从原队或自由市场移除，写入退役名人堂与名录日志）
  function retirePlayer(state, playerId, reason, opts) {
    opts = opts || {};
    let p = null, tid = null, fromFA = false;
    for (const t of Object.keys(state.rosters || {})) {
      const found = (state.rosters[t] || []).find((x) => x.id === playerId);
      if (found) { p = found; tid = t; break; }
    }
    if (!p) {
      p = (state.freeAgents || []).find((x) => x.id === playerId) || null;
      if (p) { tid = null; fromFA = true; }
    }
    if (!p) return { ok: false, message: '该选手不在当前联赛名单中，无法办理退役' };
    if (p.age < 18) return { ok: false, message: '青训未成年选手不适用职业退役' };

    const year = state.year || ERA_YEAR;
    const career = (p.career || []).slice();
    const rc = (p.realCareer || []).slice();
    const debutYear = (rc[0] && rc[0].year) || (career[0] && career[0].year)
      || Math.max(YEAR_MIN, year - proYearsFor(state, p) + 1);
    const proYears = Math.max(1, year - debutYear + 1);
    const games = career.reduce((a, c) => a + (c.games || 0), 0);
    const mvps = career.reduce((a, c) => a + (c.mvps || 0), 0);
    const avgRating = games ? round2(career.reduce((a, c) => a + (c.avg || 0) * (c.games || 0), 0) / games) : 0;
    const peakOvr = p.peakOvr || Math.max(p.ovr, p.potential || p.ovr);
    const isLegend = peakOvr >= 85 || rc.length >= 4 || (p.titles || 0) > 0;
    const post = postCareerFor(state, p);
    const teamObj = tid ? (TEAM_MAP[tid] || (state.teams || []).find((t) => t.id === tid)) : null;
    const tName = tid === state.clubId ? teamName(state.clubId) : teamObj ? teamObj.name : tid || '自由球员';
    const isUser = opts.userClub != null ? opts.userClub : (tid === state.clubId);

    if (fromFA) state.freeAgents = state.freeAgents.filter((x) => x.id !== playerId);
    else if (tid) state.rosters[tid] = state.rosters[tid].filter((x) => x.id !== playerId);
    if (state.lineup && Object.values(state.lineup).includes(playerId)) {
      ROLES.forEach((r) => { if (state.lineup[r] === playerId) delete state.lineup[r]; });
      if (tid === state.clubId || isUser) ensureLineup(state);
    }

    const record = {
      playerId: p.id, name: p.name, role: p.role, age: p.age,
      year, season: state.season || 1, teamId: tid, teamName: tName,
      debutYear, retireYear: year, proYears: Math.max(proYears, year - debutYear + 1),
      ovr: p.ovr, peakOvr, trait: p.titles && p.trait ? p.trait : (p.trait || 'none'),
      titles: p.titles || 0, mvps, games, avg: avgRating,
      realCareer: rc.slice(0, 40), career: career.slice(-8),
      reason: reason || '结束职业征程', postCareer: post, isLegend,
      userClub: !!isUser
    };
    state.retirements = (state.retirements || []).concat([record]).slice(-160);
    pushTransferLog(state, {
      type: 'retire', teamId: tid, playerName: record.name, role: record.role, ovr: record.ovr,
      text: `${record.name}（${ROLE_META[record.role].name}，${record.age} 岁，生涯 ${record.debutYear}-${year}）宣布退役：${record.reason}`
    });
    if (isUser || record.isLegend) {
      addNews(state, 'contract', `【退役告别】${record.name}（${ROLE_META[record.role].name}，巅峰 OVR ${peakOvr}）在 ${year} 赛季挂靴退役，职业生涯 ${record.debutYear}-${year}（${proYears} 季）${record.titles ? `，冠军 ×${record.titles}` : ''}，退役后将转型${post.label}。`);
    }
    if (isUser) {
      state.fanbase = clamp(round1(state.fanbase + (isLegend ? 3 : 1)), 0, 100);
      state.boardConfidence = clamp(round1(state.boardConfidence + 1), 0, 100);
      if (state.operations) { state.operations.demand = null; }
      if (typeof checkAchievements === 'function') checkAchievements(state);
    }
    return { ok: true, record };
  }

  // 休赛期集中退役评估：先归档生涯数据，再对所有在役选手与自由人按个人模型抽样
  function runOffseasonRetirements(state, rng) {
    rng = rng || Math.random;
    const records = [];
    const seen = new Set();
    // 1) 各队在役选手（含用户一队）
    Object.keys(state.rosters || {}).forEach((tid) => {
      const list = (state.rosters[tid] || []).slice();
      list.forEach((p) => {
        if (seen.has(p.id)) return;
        seen.add(p.id);
        const a = retirementAssessment(state, p);
        const hard = p.age >= 37 || (p.age >= 33 && p.ovr < 64)
          || (p.age >= 32 && a.decline >= 10 && (p.contractYears || 1) <= 1);
        const isUser = tid === state.clubId;
        if (hard || rng() < a.probability) {
          // 对已在队的选手先归档本季数据（retirePlayer 内部也会保留 career 快照）
          const reason = hard && p.age >= 36 ? `年满 ${p.age} 岁，结束 ${a.proYears} 年职业征程`
            : a.decline >= 6 ? `竞技状态较巅峰下滑 ${a.decline} 点，选择急流勇退`
            : p.injuryCareer >= 10 ? '受长期伤病困扰，决定告别赛场'
            : !isStarterIn(state, p, tid) ? '长期缺乏稳定出场机会，决定挂靴转型'
            : '经过深思熟虑，决定在本赛季结束后退役';
          const res = retirePlayer(state, p.id, reason, { userClub: isUser });
          if (res.ok) records.push(res.record);
        }
      });
    });
    // 2) 自由球员市场中的老将（只产生退役记录，不污染自由市场）
    (state.freeAgents || []).slice().forEach((p) => {
      if (seen.has(p.id)) return;
      seen.add(p.id);
      if (p.age < 27) return;
      const a = retirementAssessment(state, p);
      const prob = clamp(a.probability + 0.12, 0, 0.95);
      if (p.age >= 33 || rng() < prob) {
        const res = retirePlayer(state, p.id, '在自由市场中未能找到合适的合同，选择挂靴退役', { userClub: false });
        if (res.ok) records.push(res.record);
      }
    });
    return records;
  }
  function isStarterIn(state, p, tid) {
    if (tid !== state.clubId) return p.ovr >= ((getTeam(tid) || {}).baseOvr || 75) - 2;
    return Object.values(state.lineup || {}).includes(p.id);
  }

  function getAcademyTier(state) { return ACADEMY_TIERS[clamp((state.academy && state.academy.level) || 0, 0, ACADEMY_TIERS.length - 1)]; }
  function getAcademyCoach(state) { return ACADEMY_COACHES.find((c) => c.id === (state.academy && state.academy.coach)) || ACADEMY_COACHES[0]; }
  function getAcademyFocus(state) { return ACADEMY_FOCUS[(state.academy && state.academy.focus)] || ACADEMY_FOCUS.fundamentals; }
  function getAcademyBudget(state) { return ACADEMY_BUDGETS.find((b) => b.id === (state.academy && state.academy.budget)) || ACADEMY_BUDGETS[1]; }
  function getAcademyScouting(state) { return ACADEMY_SCOUTING[clamp((state.academy && state.academy.scouting) || 0, 0, ACADEMY_SCOUTING.length - 1)]; }
  function getAcademyProgram(state) { return YOUTH_PROGRAMS.find((p) => p.id === (state.academy && state.academy.program)) || YOUTH_PROGRAMS[0]; }
  function getAcademyWeeklyCost(state) {
    if (!state.academy || state.academy.level <= 0) return 0;
    const thirdCost = state.thirdTeam && state.thirdTeam.enabled ? THIRD_TEAM.weeklyCost : 0;
    return getAcademyTier(state).weeklyCost + getAcademyBudget(state).weeklyCost + thirdCost;
  }
  function youthSlotsLeft(state) { return Math.max(0, getAcademyTier(state).slots - (state.youthSquad || []).length); }

  /* ------------------------------ 新游戏 ------------------------------ */
  // 兼容旧签名 newGame(clubId, managerName, rng)
  // 新签名 newGame({ mode, clubId, customTeam, managerName }, _, rng)
  // 按年份生成完整 LPL 联赛战队表：使用该年全部真实活跃俱乐部，不按固定 12 支截断、也不用虚构新军凑数
  function buildLeagueTeams(year, rng, opts) {
    opts = opts || {};
    year = clamp(Number(year) || DEFAULT_START_YEAR, YEAR_MIN, YEAR_MAX);
    setEra(year);
    const pool = leaguePoolForYear(year).map((t) => Object.assign({}, t));
    // 玩家指定的俱乐部若因特殊原因不在当年池内（例如跨赛季演化时玩家自建队仍在 LPL），确保其保留一席
    if (opts.forceClubId && !pool.some((t) => t.id === opts.forceClubId)) {
      const tpl = leaguePoolForYear(year).find((t) => t.id === opts.forceClubId);
      if (tpl) pool.push(Object.assign({}, tpl));
    }
    return pool;
  }

  // 次级联赛池：老牌次级队（LDL/LSPL 共用模板）+ 按年份轮换的新军，始终 11 支 AI 队
  function buildSecondaryTeams(year, rng) {
    setEra(year);
    const pool = SECONDARY_TEAMS.map((t) => Object.assign({}, t));
    const churn = 1 + (year % 3 === 0 ? 1 : 0);
    for (let i = 0; i < churn; i++) {
      const ex = expansionClubsForYear(year + 47, i + 1)[i];
      ex.id = `Y${year}L${i}`;
      ex.tier = 'D'; ex.tierLabel = '次级新军'; ex.rep = 1.5;
      ex.baseOvr = clamp(62 + (year - YEAR_MIN) * 0.2 + rng() * 3, 58, 74);
      ex.cash = Math.round((820 + (year - YEAR_MIN) * 20) / 10) * 10;
      pool[(year * 3 + i) % pool.length] = ex;
    }
    pool.forEach((t) => {
      t.baseOvr = round1(clamp(t.baseOvr + (year - YEAR_MIN) * 0.16, 58, 76));
      t.cash = Math.round((t.cash + (year - YEAR_MIN) * 14) / 10) * 10;
      t.foundedYear = t.foundedYear || (year - 2);
    });
    return pool;
  }

  // 开局候选俱乐部：按年份确定性生成并缓存，界面与实际开局使用同一份
  const START_CLUB_CACHE = {};
  function seededRng(seed) {
    let x = (seed >>> 0) || 1;
    return () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; };
  }
  function cloneTeam(t) {
    return Object.assign({}, t, {
      colors: Object.assign({}, t.colors),
      tactics: Object.assign({}, t.tactics),
      facilities: Object.assign({}, t.facilities || {}),
      subRoles: (t.subRoles || []).slice(),
      starRoles: (t.starRoles || [t.starRole]).slice()
    });
  }
  function getStartClubs(year) {
    year = clamp(Number(year) || DEFAULT_START_YEAR, YEAR_MIN, YEAR_MAX);
    const key = String(year);
    if (!START_CLUB_CACHE[key]) START_CLUB_CACHE[key] = buildLeagueTeams(year, seededRng(year * 7919 + 13), {});
    return START_CLUB_CACHE[key];
  }

  // 记录名单变动（转入 / 转出 / 阵容变化），供后续名单展示，保证与 rosters 同源
  function pushTransferLog(state, rec) {
    if (!state.transferLog) state.transferLog = [];
    state.transferLog.unshift(Object.assign({
      year: state.year || ERA_YEAR, season: state.season || 1, week: state.week || 1
    }, rec));
    if (state.transferLog.length > 80) state.transferLog.length = 80;
  }

  function newGame(arg, managerName, rng) {
    rng = rng || Math.random;
    let opts = {};
    if (typeof arg === 'string') opts = { mode: 'lpl', clubId: arg, managerName: managerName || '' };
    else if (arg && typeof arg === 'object') opts = Object.assign({}, arg);
    const mode = opts.mode === 'custom' ? 'custom' : 'lpl';
    const leagueTier = mode === 'custom' ? 'secondary' : 'lpl';
    const difficulty = ['easy', 'normal', 'hard'].includes(opts.difficulty) ? opts.difficulty : 'normal';
    const mgr = String(opts.managerName || managerName || '').trim() || 'New Manager';
    const year = clamp(Number(opts.year) || DEFAULT_START_YEAR, YEAR_MIN, YEAR_MAX);
    setEra(year);

    let teams, team;
    if (mode === 'custom') {
      if (!RD.customClubAllowed(year)) throw new Error(`自建俱乐部仅支持 LSPL 时代（2014-${LEAGUES.secondary.lsplUntil} 赛季）开局：LSPL 于 2014 年设立，${LEAGUES.secondary.lsplUntil + 1} 赛季起更名 LDL。`);
      team = makeCustomTeam(Object.assign({}, opts.customTeam || {}, { managerName: mgr, year }), rng);
      teams = buildSecondaryTeams(year, rng).concat([team]);
    } else {
      teams = getStartClubs(year).map(cloneTeam);
      team = teams.find((t) => t.id === opts.clubId) || teams[0];
    }
    activateLeague({ teams, year });

    const used = new Set();
    const rosters = {};
    TEAMS.forEach((t) => { rosters[t.id] = buildRosterForTeam(t, rng, used); });

    // 自由市场先以本土（CN）自由球员为主，韩国引援候选稍后按年代规模补充（2013 年 0 韩援）
    const freeAgents = [];
    const faCount = 12;
    for (let i = 0; i < faCount; i++) {
      const role = ROLES[i % ROLES.length];
      const target = (mode === 'custom' ? 55 : 63) + rng() * (mode === 'custom' ? 12 : 16);
      const age = 19 + Math.floor(rng() * 10);
      const p = generatePlayer(rng, {
        role, targetOvr: target, age, teamId: null, used, isStarter: false, nat: 'CN',
        forceTrait: rng() < 0.4 ? ['prodigy', 'bigheart', 'steady', 'clutch', 'popular', 'commander'] : null,
        contractYears: 1
      });
      p.salary = expectedSalary(p);
      p.morale = 62;
      p.form = 55;
      freeAgents.push(p);
    }

    const aiTactics = {};
    const aiChemistry = {};
    TEAMS.forEach((t) => {
      aiTactics[t.id] = { style: t.tactics.style, tempo: t.tactics.tempo, focus: t.tactics.focus };
      aiChemistry[t.id] = t.initialChem;
    });

    const lineup = {};
    const clubId = team.id;
    const state = {
      version: 4,
      mode, leagueTier, teams,
      managerName: mgr,
      clubId,
      year,
      joined: true,             // 玩家已加入俱乐部：此后才启动联赛内部转会模拟
      transferLog: [],
      leagueHistory: [{ year, teams: teams.map((t) => ({ id: t.id, code: t.code, name: t.name, city: t.city })) }],
      season: 1,
      week: 1,
      phase: 'regular',
      cash: team.cash,
      boardConfidence: team.initialBoard || 62,
      fanbase: team.fanbase,
      chemistry: team.initialChem,
      facilities: Object.assign({}, team.facilities),
      tactics: Object.assign({}, team.tactics),
      tacticMastery: {},
      training: { plan: 'teamfight', intensity: 'standard' },
      lineup,
      lastLineup: null,
      rosters,
      freeAgents,
      schedule: generateSchedule(TEAMS.map((t) => t.id)),
      playoffs: null,
      objectives: createObjectives(team, team.cash),
      aiTactics,
      aiChemistry,
      academy: makeAcademyState(),
      thirdTeam: makeThirdTeamState(),
      operations: makeOperationsState(),
      youthSquad: [],
      youthIntake: null,
      promotionHistory: [],
      news: [],
      eventHistory: [],
      lastWeekReport: null,
      seasonSummary: null,
      history: [],
      matchReports: {},
      seasonStats: {},
      financeHistory: [{ week: 0, season: 1, cash: team.cash }],
      totalWeeksManaged: 0,
      difficulty, honors: [], intlHistory: [], achievements: {}
    };

    applyOriginsToAll(state);
    ensureKoreanFreeAgents(state, rng, leagueTier === 'secondary' ? 0 : krImportTargetForYear(year));
    // 初始战术熟练度 = 当前首发阵容的体系契合度
    state.lineup = getBestLineup(state, clubId);
    const starters = getStarterPlayers(state, clubId);
    const avg = getTeamAttrAverages(starters);
    Object.keys(STYLES).forEach((sid) => {
      state.tacticMastery[sid] = clamp(Math.round(rosterStyleFit(avg, STYLES[sid])), 25, 95);
    });

    const league = getLeague(state);
    if (mode === 'custom') {
      addNews(state, 'club', `【建队公告】${year} 赛季，${mgr} 创立 ${team.name}（${team.code}），落户 ${team.city}，将征战 ${league.fullName}。`);
      addNews(state, 'league', `第 1 赛季 ${league.name} 正式开打：常规赛前 2 名可获升级资格，向 ${LEAGUES.lpl.name} 发起冲击。`);
      addNews(state, 'info', '青训体系尚未建立：前往「青训体系」建立梯队、招募苗子，培养完成后可提拔至一队。');
    } else {
      addNews(state, 'club', `【上任公告】${year} 赛季，${mgr} 接替原经理出任 ${team.name}（${team.code}）战队经理，目标：${TARGET_FINISH_LABELS[team.targetFinish]}。`);
      addNews(state, 'league', `第 1 赛季${RD.TRANSFER_WINDOWS[0].name}已开启（第 1-4 周），自由市场与各队挂牌球员均可洽谈。`);
    }
    addNews(state, 'info', `俱乐部当前可用资金 ${team.cash} 万，赛季财务目标：赛季末资金不低于 ${team.financeTarget} 万。`);
    return state;
  }

  /* ======================================================================
     5. 阵容与团队协同
     ====================================================================== */
  function getRoster(state, teamId) {
    if (state && state.intlLive && state.intlLive.rosters && state.intlLive.rosters[teamId]) return state.intlLive.rosters[teamId];
    return state.rosters[teamId] || [];
  }
  function getUserRoster(state) { return state.rosters[state.clubId] || []; }

  function getStarterPlayers(state, teamId, lineupIds) {
    const roster = getRoster(state, teamId);
    const map = {};
    roster.forEach((p) => { map[p.id] = p; });
    const ids = lineupIds || (teamId === state.clubId ? state.lineup : getBestLineup(state, teamId));
    const out = {};
    ROLES.forEach((r) => { if (ids && map[ids[r]]) out[r] = map[ids[r]]; });
    return out;
  }

  // 穷举最优五人组（10 人以内，5 个位置，复杂度约 3 万次）
  function getBestLineup(state, teamId) {
    const t = getTeam(teamId);
    const noCap = !!(t && t.intl && !t.proxyLpl);
    return bestLineupFromPool(getRoster(state, teamId), noCap);
  }

  function bestLineupFromPool(roster, noForeignCap) {
    if (!roster || !roster.length) return {};
    const healthy = roster.filter((p) => p.injuryWeeks === 0);
    const pool = healthy.length >= 5 ? healthy : roster.slice();
    const n = pool.length;
    const scoreMatrix = pool.map((p) => {
      const row = {};
      ROLES.forEach((r) => { row[r] = baseEffAtRole(p, r) + (p.injuryWeeks > 0 && healthy.length < 5 ? -4 : 0); });
      return row;
    });
    let bestScore = -Infinity;
    let bestAssign = null;
    const used = new Array(n).fill(false);
    const current = {};
    function dfs(ri, sc, fUsed) {
      if (ri === ROLES.length) {
        if (sc > bestScore) { bestScore = sc; bestAssign = Object.assign({}, current); }
        return;
      }
      const role = ROLES[ri];
      const candidates = [];
      for (let i = 0; i < n; i++) if (!used[i]) candidates.push(i);
      candidates.sort((a, b) => scoreMatrix[b][role] - scoreMatrix[a][role]);
      for (const i of candidates) {
        const isF = pool[i].foreign ? 1 : 0;
        // LPL 上场规则：首发最多同时 2 名外援（国际队不受 LPL 外援名额限制）
        if (isF && !noForeignCap && fUsed >= 2) continue;
        used[i] = true;
        current[role] = pool[i].id;
        dfs(ri + 1, sc + scoreMatrix[i][role], fUsed + isF);
        used[i] = false;
      }
    }
    if (n >= 5) dfs(0, 0, 0);
    if (bestAssign) return bestAssign;
    const fallback = {};
    const usedId = new Set();
    let fUsed = 0;
    ROLES.forEach((r) => {
      let best = null;
      pool.forEach((p) => {
        if (usedId.has(p.id)) return;
        if (p.foreign && fUsed >= 2) return;
        if (!best || baseEffAtRole(p, r) > baseEffAtRole(best, r)) best = p;
      });
      if (!best) pool.forEach((p) => { if (!usedId.has(p.id) && (!best || baseEffAtRole(p, r) > baseEffAtRole(best, r))) best = p; });
      if (best) { fallback[r] = best.id; usedId.add(best.id); if (best.foreign) fUsed++; }
    });
    return fallback;
  }

  // 保证首发完整合法：优先保留用户选择，自动替换伤员/缺失位置
  function ensureLineup(state, forceBest) {
    const roster = getUserRoster(state);
    if (!roster.length) { state.lineup = {}; return state.lineup; }
    if (forceBest) {
      state.lineup = getBestLineup(state, state.clubId);
      return state.lineup;
    }
    const map = {};
    roster.forEach((p) => { map[p.id] = p; });
    const healthy = roster.filter((p) => p.injuryWeeks === 0);
    const healthyPool = healthy.length >= 5 ? healthy : roster.slice();
    const lineup = {};
    const used = new Set();
    ROLES.forEach((role) => {
      const pid = state.lineup && state.lineup[role];
      const p = pid ? map[pid] : null;
      if (p && !used.has(pid) && (p.injuryWeeks === 0 || healthy.length < 5)) {
        lineup[role] = pid;
        used.add(pid);
      }
    });
    // 缺失位置按当前位置最优补人（健康优先）
    ROLES.forEach((role) => {
      if (lineup[role]) return;
      let cands = healthyPool.filter((p) => !used.has(p.id));
      if (!cands.length) cands = roster.filter((p) => !used.has(p.id));
      if (!cands.length) return;
      let best = null, bestV = -Infinity;
      cands.forEach((p) => {
        const v = baseEffAtRole(p, role) + (p.role === role ? 2.5 : 0) + (p.injuryWeeks > 0 ? -5 : 0);
        if (v > bestV) { bestV = v; best = p; }
      });
      if (best) { lineup[role] = best.id; used.add(best.id); }
    });
    // 如果因伤导致人数不足，允许带伤出战
    if (Object.keys(lineup).length < 5) {
      for (const p of roster) {
        if (used.has(p.id)) continue;
        const role = ROLES.find((r) => !lineup[r]);
        if (!role) break;
        lineup[role] = p.id; used.add(p.id);
      }
    }
    // LPL 上场外援名额规则：首发最多同时 2 名外援，超出时自动用本土替补替换 OVR 损失最小的外援位置
    for (let guard = 0; guard < 5; guard++) {
      const curPs = ROLES.map((r) => map[lineup[r]]).filter(Boolean);
      if (curPs.filter((p) => p.foreign).length <= 2) break;
      const usedIds = new Set(Object.keys(lineup).map((r) => lineup[r]));
      let bestSwap = null, bestLoss = Infinity;
      ROLES.forEach((role) => {
        const curP = map[lineup[role]];
        if (!curP || !curP.foreign) return;
        healthyPool.forEach((cand) => {
          if (cand.foreign || usedIds.has(cand.id)) return;
          const loss = baseEffAtRole(curP, role) - baseEffAtRole(cand, role) - (cand.role === role ? 0 : -7);
          if (loss < bestLoss) { bestLoss = loss; bestSwap = { role, pid: cand.id }; }
        });
      });
      if (!bestSwap) break;
      lineup[bestSwap.role] = bestSwap.pid;
    }
    state.lineup = lineup;
    return lineup;
  }

  function getTeamAttrAverages(playersMap) {
    const arr = Object.values(playersMap);
    const keys = ['mech', 'lane', 'fight', 'macro', 'consistency', 'leadership'];
    const out = {};
    keys.forEach((k) => { out[k] = mean(arr.map((p) => p.attrs[k])); });
    return out;
  }

  function rosterStyleFit(avg, style) {
    const dot = Object.keys(style.weights).reduce((s, k) => s + (avg[k] || 0) * style.weights[k], 0);
    return clamp(40 + (dot - 62) * 1.55, 25, 96);
  }

  function getFacilityBonuses(state) {
    const f = state.facilities || { training: 1, analysis: 1, medical: 1, academy: 1, business: 1 };
    return {
      trainingGrowth: (f.training - 1) * 0.08,
      analysisFit: (f.analysis - 1) * 2.0,
      transferDiscount: (f.analysis - 1) * 0.03,
      medicalRecovery: (f.medical - 1) * 2.0,
      injuryReduction: Math.min(0.45, (f.medical - 1) * 0.11),
      injuryShorten: f.medical >= 4,
      academyGrowth: (f.academy - 1) * 0.04,
      academyLevel: f.academy,
      academyYouthOvr: 59 + (f.academy - 1) * 2.3,
      academyYouthPot: 77 + (f.academy - 1) * 2.6,
      academyCount: 1 + (f.academy >= 4 ? 1 : 0),
      businessIncome: (f.business - 1) * 0.08
    };
  }

  function getSynergy(state, teamId, lineupIds) {
    const isUser = teamId === state.clubId;
    const ids = lineupIds || (isUser ? state.lineup : getBestLineup(state, teamId));
    const roster = getRoster(state, teamId);
    const map = {};
    roster.forEach((p) => { map[p.id] = p; });
    const ps = ROLES.map((r) => map[ids && ids[r]]).filter(Boolean);
    if (ps.length < 5) return 55;
    const baseChem = isUser ? state.chemistry : (state.aiChemistry[teamId] || 60);
    let chem = baseChem;
    // 外援默契规则：LPL 队上场阵容中外援超过 2 人时沟通受阻；纯国际队按本土默契对待
    const tObj = TEAM_MAP[teamId];
    const foreignCount = ps.filter((p) => p.foreign).length;
    if (foreignCount > 2 && !(tObj && tObj.intl && !tObj.proxyLpl)) chem -= (foreignCount - 2) * 6;
    if (isUser && state.lastLineup) {
      let same = 0;
      ROLES.forEach((r) => { if (state.lastLineup[r] && state.lastLineup[r] === ids[r]) same++; });
      if (same === 5) chem += 2.5;
      else if (same === 4) chem += 1.0;
    }
    const roleFit = mean(ROLES.map((r) => (map[ids[r]] && map[ids[r]].role === r ? 1 : 0.72)));
    const loners = ps.filter((p) => p.trait === 'loner').length;
    const syn = 0.75 * chem + 0.25 * roleFit * 100 - loners * 2;
    return clamp(syn, 0, 100);
  }

  function focusFitFor(avgEffByRole, tactics) {
    const focus = FOCUSES[tactics.focus] || FOCUSES.balanced;
    const teamAvg = mean(ROLES.map((r) => avgEffByRole[r]));
    if (!focus.fitRoles) return clamp(66 + (teamAvg - 74) * 0.6, 40, 93);
    const targetAvg = Object.keys(focus.fitRoles).reduce((s, r) => s + avgEffByRole[r] * focus.fitRoles[r], 0);
    return clamp(66 + (targetAvg - teamAvg) * 4.0 + (teamAvg - 74) * 0.4, 35, 96);
  }

  // 计算战术契合：体系、资源重心、节奏
  function computeTacticFit(state, teamId, tactics, lineupPlayers) {
    const isUser = teamId === state.clubId;
    const players = Object.values(lineupPlayers).filter(Boolean);
    const avg = getTeamAttrAverages(lineupPlayers);
    const style = STYLES[tactics.style] || STYLES.balanced;
    const tempo = TEMPOS[tactics.tempo] || TEMPOS.standard;
    const bonuses = isUser ? getFacilityBonuses(state) : { analysisFit: 0 };
    const rosterFit = rosterStyleFit(avg, style);
    const mastery = isUser ? (state.tacticMastery[tactics.style] || rosterFit) : rosterFit;
    const styleFit = clamp(0.55 * rosterFit + 0.45 * mastery + bonuses.analysisFit, 20, 98);
    const tempoFit = clamp(40 + (Object.keys(tempo.weights).reduce((s, k) => s + (avg[k] || 0) * tempo.weights[k], 0) - 62) * 1.55, 28, 96);
    const effByRole = {};
    ROLES.forEach((r) => {
      effByRole[r] = lineupPlayers[r] ? baseEffAtRole(lineupPlayers[r], r) : 55;
    });
    const focusFit = focusFitFor(effByRole, tactics);
    const overall = clamp(0.55 * styleFit + 0.25 * focusFit + 0.20 * tempoFit, 20, 98);
    return {
      rosterStyleFit: Math.round(rosterFit),
      mastery: Math.round(mastery),
      styleFit: Math.round(styleFit),
      focusFit: Math.round(focusFit),
      tempoFit: Math.round(tempoFit),
      overall: Math.round(overall)
    };
  }

  /* ======================================================================
     6. 战队比赛档案（阶段战力、协同、战术偏置）
     ====================================================================== */
  const PHASE_WEIGHTS = {
    early: { TOP: 0.22, JGL: 0.23, MID: 0.24, ADC: 0.21, SUP: 0.10 },
    mid: { TOP: 0.18, JGL: 0.23, MID: 0.24, ADC: 0.21, SUP: 0.14 },
    late: { TOP: 0.18, JGL: 0.20, MID: 0.23, ADC: 0.23, SUP: 0.16 }
  };

  function traitIndividual(p, phase, isPlayoff) {
    let v = 0;
    const t = p.trait;
    if (t === 'bigheart') v += 0.6 + (isPlayoff ? 1.2 : 0);
    if (t === 'loner') v += 1.5;
    if (t === 'clutch' && phase === 'late') v += 1.3;
    if (t === 'steady' && phase === 'late') v += 0.4;
    return v;
  }

  function resolvedUserLineup(state) {
    const roster = getUserRoster(state);
    const map = {};
    roster.forEach((p) => { map[p.id] = p; });
    const out = {};
    const used = new Set();
    ROLES.forEach((r) => {
      const p = state.lineup && map[state.lineup[r]];
      if (p && !used.has(p.id)) { out[r] = p; used.add(p.id); }
    });
    if (Object.keys(out).length < 5) {
      const best = getBestLineup(state, state.clubId);
      ROLES.forEach((r) => {
        if (!out[r] && best[r] && map[best[r]] && !used.has(best[r])) { out[r] = map[best[r]]; used.add(best[r]); }
      });
      // 仍不足则允许重复/伤员兜底
      ROLES.forEach((r) => {
        if (!out[r]) {
          const p = roster.find((x) => !used.has(x.id)) || roster[0];
          if (p) { out[r] = p; used.add(p.id); }
        }
      });
    }
    return out;
  }

  function getTeamMatchContext(state, teamId, opts) {
    opts = opts || {};
    const isUser = teamId === state.clubId;
    const team = getTeam(teamId);
    let players;
    if (isUser) players = opts.players || resolvedUserLineup(state);
    else {
      const ids = opts.lineupIds || getBestLineup(state, teamId);
      const map = {};
      getRoster(state, teamId).forEach((p) => { map[p.id] = p; });
      players = {};
      ROLES.forEach((r) => { if (map[ids[r]]) players[r] = map[ids[r]]; });
    }
    const tactics = Object.assign({}, opts.tactics || (isUser ? state.tactics : state.aiTactics[teamId]) || { style: 'balanced', tempo: 'standard', focus: 'balanced' });
    if (!STYLES[tactics.style]) tactics.style = 'balanced';
    if (!TEMPOS[tactics.tempo]) tactics.tempo = tactics.tempo === 'fast' ? 'aggressive' : tactics.tempo === 'slow' ? 'flexible' : 'standard';
    if (!FOCUSES[tactics.focus]) tactics.focus = 'balanced';
    const fit = computeTacticFit(state, teamId, tactics, players);
    const playerIds = ROLES.reduce((o, r) => { if (players[r]) o[r] = players[r].id; return o; }, {});
    const synergy = getSynergy(state, teamId, playerIds);
    const style = STYLES[tactics.style] || STYLES.balanced;
    const tempo = TEMPOS[tactics.tempo] || TEMPOS.standard;
    const focus = FOCUSES[tactics.focus] || FOCUSES.balanced;
    const isPlayoff = !!opts.isPlayoff;

    const eff = {};
    const rawRoleEff = {};
    ROLES.forEach((r) => {
      const p = players[r];
      rawRoleEff[r] = p ? baseEffAtRole(p, r) : 55;
    });

    const phaseRole = { early: {}, mid: {}, late: {} };
    ROLES.forEach((r) => {
      const p = players[r];
      if (!p) {
        phaseRole.early[r] = phaseRole.mid[r] = phaseRole.late[r] = 55;
        return;
      }
      const focusMod = (focus.mods && focus.mods[r]) || 0;
      // 阶段实战分锚定在角色基础实战评分（OVR + 状态/体力/伤病/错位）上：
      // 属性形状只提供压缩后的相位倾斜（对线型/团战型/运营型特色），不再把属性方差与稳定性放大成额外 OVR。
      const roleCore = p.role === r ? p.ovr : calcRoleOvr(p.attrs, r);
      const anchor = rawRoleEff[r];
      const earlyBlend = 0.56 * p.attrs.lane + 0.44 * p.attrs.mech;
      const midBlend = 0.55 * p.attrs.fight + 0.45 * p.attrs.macro;
      const lateBlend = 0.62 * p.attrs.fight + 0.38 * p.attrs.macro;
      const shapeK = 0.32;
      eff[r] = anchor + focusMod + traitIndividual(p, 'all', isPlayoff);
      phaseRole.early[r] = anchor + shapeK * (earlyBlend - roleCore) + traitIndividual(p, 'early', isPlayoff);
      phaseRole.mid[r] = anchor + shapeK * (midBlend - roleCore) + traitIndividual(p, 'mid', isPlayoff);
      phaseRole.late[r] = anchor + shapeK * (lateBlend - roleCore) + traitIndividual(p, 'late', isPlayoff);
    });

    const starters = ROLES.map((r) => players[r]).filter(Boolean);
    const leadEff = mean(starters.map((p) => p.attrs.leadership + (p.trait === 'commander' ? 5 : 0) + (p.trait === 'steady' ? 2 : 0)));
    const synergyBonus = (synergy - 68) * 0.07;
    const fitBonus = (fit.overall - 55) * 0.05;
    const leadBonus = (leadEff - 65) * 0.06;
    const focusPhaseBonus = ROLES.reduce((s, r) => s + ((focus.mods && focus.mods[r]) || 0) * PHASE_WEIGHTS.mid[r], 0);

    const phases = {};
    ['early', 'mid', 'late'].forEach((ph) => {
      let v = 0;
      ROLES.forEach((r) => { v += phaseRole[ph][r] * PHASE_WEIGHTS[ph][r]; });
      v += style.phase[ph] + tempo.phase[ph] + synergyBonus + fitBonus + leadBonus + focusPhaseBonus;
      phases[ph] = v;
    });
    if (opts.homeBonusTeam && opts.homeBonusTeam === teamId) {
      phases.early += 0.5; phases.mid += 0.5; phases.late += 0.5;
    }


    const avgCons = mean(starters.map((p) => p.attrs.consistency + (p.trait === 'steady' ? 8 : 0) + (p.trait === 'bigheart' ? 4 : 0)));
    const varianceFactor = clamp((1 - (avgCons - 68) * 0.006) * style.variance * tempo.variance, 0.72, 1.38);
    const ctxTmp = { phaseRole, phases, eff, style, tempo, tactics, players, team };
    applyBalancePatchToContext(state, teamId, ctxTmp);

    return {
      teamId, team,
      players,
      tactics, style, tempo, focus, fit, synergy,
      rawRoleEff, eff, phases, phaseRole, patchEffect: ctxTmp.patchEffect || null,
      avgOvr: mean(starters.map((p) => p.ovr)),
      nerfedChampSet: ctxTmp.nerfedChampSet || null,
      nerfedChampRatio: ctxTmp.nerfedChampRatio || 0,
      avgEff: mean(starters.map((p) => baseEffAtRole(p, p.role))),
      overallPower: 0.30 * phases.early + 0.35 * phases.mid + 0.35 * phases.late,
      varianceFactor,
      objectiveBias: {
        early: (focus.objective.early || 0) + (style.id === 'early' ? 0.08 : style.id === 'macro' ? 0.04 : 0),
        dragon: (focus.objective.dragon || 0) + (style.id === 'teamfight' ? 0.06 : 0),
        baron: (focus.objective.baron || 0) + (style.id === 'macro' ? 0.10 : style.id === 'scaling' ? 0.04 : 0)
      },
      playerIds: ROLES.reduce((o, r) => { if (players[r]) o[r] = players[r].id; return o; }, {})
    };
  }

  function seriesWinProb(pGame, bestOf) {
    if (bestOf === 3) return pGame * pGame * (3 - 2 * pGame);
    if (bestOf === 5) return Math.pow(pGame, 3) * (10 - 15 * pGame + 6 * pGame * pGame);
    return pGame;
  }

  // 赛前模型特征向量：个人实战分（phaseRole 加权）、团队战术/协同修正、期望 BP 与风格克制
  function previewFeatureVector(ctxA, ctxB) {
    const wAvg = (pr, ph) => ROLES.reduce((s, r) => s + (pr[ph][r] || 0) * PHASE_WEIGHTS[ph][r], 0);
    const prA = 0.30 * wAvg(ctxA.phaseRole, 'early') + 0.35 * wAvg(ctxA.phaseRole, 'mid') + 0.35 * wAvg(ctxA.phaseRole, 'late');
    const prB = 0.30 * wAvg(ctxB.phaseRole, 'early') + 0.35 * wAvg(ctxB.phaseRole, 'mid') + 0.35 * wAvg(ctxB.phaseRole, 'late');
    const prW = prA - prB;
    const teamMod = (ctxA.overallPower - prA) - (ctxB.overallPower - prB);
    const ca = expectedCompPhaseDelta(ctxA), cb = expectedCompPhaseDelta(ctxB);
    const compW = (0.30 * ca.early + 0.35 * ca.mid + 0.35 * ca.late) - (0.30 * cb.early + 0.35 * cb.mid + 0.35 * cb.late);
    const counter = (STYLE_COUNTERS[ctxA.style.id] === ctxB.style.id ? 1 : 0) - (STYLE_COUNTERS[ctxB.style.id] === ctxA.style.id ? 1 : 0);
    const compFight = (ca.fight - cb.fight) + counter * 0.3;
    return { prW, teamMod, compW, compFight, counter };
  }

  // 赛前模型胜率与阶段对比（与模拟内核实际兑现曲线拟合校准）
  function getMatchPreview(state, teamA, teamB, bestOf, opts) {
    opts = opts || {};
    const ctxA = getTeamMatchContext(state, teamA, opts.ctxA || {});
    const ctxB = getTeamMatchContext(state, teamB, opts.ctxB || {});
    const f = previewFeatureVector(ctxA, ctxB);
    // 基于原生模拟内核蒙特卡洛 probit 回归拟合：个人实战分加权差为主，期望团战 BP 与团队修正为辅
    const probitScore = 0.0905 * f.prW + 0.0206 * f.teamMod - 0.017 * f.compW + 0.0745 * f.compFight + 0.0024 * f.counter;
    const pGame = clamp(normCdf(probitScore), 0.001, 0.999);
    const pSeries = (bestOf || 3) === 1 ? pGame : seriesWinProb(pGame, bestOf || 3);
    return { ctxA, ctxB, pGame, pSeries, pSeriesB: 1 - pSeries, prob: pSeries };
  }

  function tacticalTip(oppStyleId, oppFocusId, userStyleId) {
    let tip = '';
    if (oppStyleId === 'early') tip = '对手擅长前期进攻，开局就会疯狂施压。稳住对线、做好视野，把比赛拖进 25 分钟后你的胜算会明显提升。';
    else if (oppStyleId === 'macro') tip = '对手运营功底深厚，喜欢用资源置换慢慢勒死比赛。多主动接小龙团、逼他们正面打架，别被拖入兵线泥潭。';
    else if (oppStyleId === 'teamfight') tip = '对手正面团战极强。避免无视野接团，利用边线牵扯与分带，逼他们在不利地形开团。';
    else if (oppStyleId === 'scaling') tip = '对手押注后期双 C。前期主动入侵野区、争夺先锋与小龙，别让他们舒服拖到三件套。';
    else tip = '对手体系均衡、没有明显短板，拼的是临场状态与细节执行，尽量拿到自己熟练度最高的体系。';
    const focusNames = { top: '上半区', mid: '中野', bot: '下半区', balanced: '全局' };
    tip += ` 他们的资源重心在${focusNames[oppFocusId] || '全局'}，注意对应区域的防守。`;
    return tip;
  }

  /* ======================================================================
     7. 比赛模拟（v2 涌现式团战引擎）
     - 胜负不再开局写死：由逐分钟对线经济、遭遇战、资源团战、大龙/龙魂/远古龙推进自然涌现
     - 每次团战的击杀、阵亡、助攻当场记到具体选手头上，比分牌、战报、选手数据严格同源
     - 采用 LPL 解说口径：「A 换 B」= 己方阵亡 A 人、击杀对方 B 人
     ====================================================================== */
  const SIM_SENS = 0.26;
  const SIM_KILL_W = { TOP: 0.18, JGL: 0.21, MID: 0.24, ADC: 0.25, SUP: 0.12 };
  const SIM_DEATH_W = { TOP: 0.21, JGL: 0.21, MID: 0.17, ADC: 0.15, SUP: 0.26 };
  const SIM_ASSIST_W = { TOP: 0.95, JGL: 1.4, MID: 1.15, ADC: 0.88, SUP: 2.05 };
  const SIM_GOLD_W = { TOP: 0.20, JGL: 0.19, MID: 0.22, ADC: 0.24, SUP: 0.15 };
  const SIM_CS_RATE = { TOP: 8.4, JGL: 6.3, MID: 8.8, ADC: 9.1, SUP: 1.6 };
  const SIM_DAMAGE_W = { TOP: 1.0, JGL: 0.95, MID: 1.45, ADC: 1.6, SUP: 0.45 };

  // 英雄阵容标签：用于 BP 英雄池构成与团队体系契合
  const CHAMP_ARCHETYPE = (function () {
    const m = {};
    const add = (list, tags) => list.forEach((n) => {
      m[n] = Object.assign({ tf: 1.2, scale: 1.2, early: 1.2, engage: 1.0 }, m[n] || {}, tags);
    });
    add(['奥恩', '石头人', '猪妹', '猴子', '酒桶', '加里奥', '洛', '蕾欧娜', '布隆', '塔姆', '芮尔'], { tf: 2.3, engage: 2.3, early: 1.2, scale: 1.3 });
    add(['厄斐琉斯', '金克丝', '泽丽', '小火龙', '维克托', '飞机', '卡莎', '千珏', '格温', '贾克斯'], { scale: 2.4, early: 0.9 });
    add(['鳄鱼', '盲僧', '赵信', '雷克塞', '卢锡安', '女警', '寒冰', '妖姬', '豹女', '兰博'], { early: 2.2, scale: 1.0 });
    add(['莉莉娅', '卡蜜尔', '蔚', '阿狸', '塞拉斯', '阿卡丽', '永恩', '阿萝拉', '艾克', '佛耶戈'], { tf: 1.6, engage: 1.7, early: 1.5, scale: 1.2 });
    add(['剑魔', '杰斯', '纳尔', '铁男', '奎桑提'], { tf: 1.5, early: 1.4 });
    add(['发条', '辛德拉', '塔莉垭', '霞', '烬', '韦鲁斯', '伊泽瑞尔'], { tf: 1.5, scale: 1.5 });
    add(['锤石', '娜美', '烈娜塔', '米利欧', '璐璐', '卡尔玛', '巴德'], { tf: 1.5, engage: 1.5 });
    return m;
  })();

  function champTag(name) {
    return CHAMP_ARCHETYPE[name] || { tf: 1.3, scale: 1.3, early: 1.3, engage: 1.1 };
  }

  function pickChamp(player, role, rng, avoidChamp) {
    const pool = (player && player.champs && player.champs.length) ? player.champs : CHAMPIONS[role];
    const cands = pool.filter((c) => c !== avoidChamp);
    const usePool = cands.length ? cands : pool;
    return usePool[Math.floor(rng() * usePool.length)];
  }

  // 阵容构成对三阶段战力与团战执行的影响（返回本地修正量，绝不改动共享的 ctx.phases）
  function compDeltaFromTags(rows, styleId) {
    let early = 0, mid = 0, late = 0, tfSum = 0, engSum = 0, scaleSum = 0;
    rows.forEach(({ tag, sig }) => {
      tfSum += tag.tf; engSum += tag.engage; scaleSum += tag.scale;
      early += 0.5 * tag.early + 0.25 * tag.engage + 0.25 * tag.tf;
      mid += 0.4 * tag.tf + 0.35 * tag.engage + 0.25 * tag.scale;
      late += tag.scale * 1.1 + tag.tf * 0.35;
      early += sig; mid += sig; late += sig;
    });
    const normTf = tfSum / 5, normEng = engSum / 5, normScale = scaleSum / 5;
    return {
      early: ((early / 5) - 1.28) * 2.2 + (styleId === 'early' ? 0.9 : 0) + (normEng - 1.1) * 0.6,
      mid: ((mid / 5) - 1.25) * 2.0 + (normEng - 1.1) * 0.4,
      late: (normScale - 1.42) * 1.9 + (styleId === 'scaling' ? 0.9 : 0),
      fight: (normTf - 1.4) * 0.85 + (normEng - 1.15) * 0.4 + (styleId === 'teamfight' ? 0.35 : 0)
    };
  }

  function compPhaseDelta(ctx, picksSide) {
    const st = ctx.style.id;
    const ns = ctx.nerfedChampSet || null, nr = ctx.nerfedChampRatio || 0;
    return compDeltaFromTags(ROLES.map((r) => {
      const p = ctx.players[r];
      const c = picksSide[r];
      const baseSig = p && p.champs && p.champs[0] === c ? 0.28 : 0;
      // 被削英雄本体变弱：BP 中拿出被削英雄时熟练度/强度红利同步下调
      return { tag: champTag(c), sig: baseSig - (ns && ns[c] ? 2.4 * nr : 0) };
    }), st);
  }

  // 期望阵容修正：按选手英雄池均值计算 BP 期望贡献（批量蒙特卡洛与赛前预估使用，消除单一批次只抽一套英雄导致的偏置）
  function expectedCompPhaseDelta(ctx) {
    const st = ctx.style.id;
    const ns = ctx.nerfedChampSet || null, nr = ctx.nerfedChampRatio || 0;
    return compDeltaFromTags(ROLES.map((r) => {
      const p = ctx.players[r];
      const pool = (p && p.champs && p.champs.length) ? p.champs : CHAMPIONS[r];
      // BP 权重：被削英雄优先级下调（权重 0.3），模拟队伍在 BP 阶段主动避开版本陷阱英雄
      let wSum = 0;
      const sum = { tf: 0, engage: 0, early: 0, scale: 0, sig: 0 };
      pool.forEach((c, idx) => {
        const t = champTag(c);
        const w = (ns && ns[c] && nr > 0) ? 0.3 : 1;
        const sig = (idx === 0 ? 0.28 : 0) - (ns && ns[c] ? 2.4 * nr : 0);
        wSum += w;
        sum.tf += t.tf * w; sum.engage += t.engage * w; sum.early += t.early * w; sum.scale += t.scale * w;
        sum.sig += sig * w;
      });
      const n = wSum || 1;
      return { tag: { tf: sum.tf / n, engage: sum.engage / n, early: sum.early / n, scale: sum.scale / n }, sig: sum.sig / n };
    }), st);
  }

  // 风格克制小加成（前期进攻压制后期发育，后期发育克制盲目运营，运营拉扯消耗正面硬刚，正面强开突破前期慢热）
  const STYLE_COUNTERS = { early: 'scaling', scaling: 'macro', macro: 'teamfight', teamfight: 'early' };

  function phaseBlendAt(m) {
    const e = clamp((15 - m) / 7, 0, 1);
    const l = clamp((m - 20) / 11, 0, 1);
    const mid = Math.max(0, 1 - e - l);
    return { e, m: mid, l };
  }

  function playerCombatAt(ctx, role, m, fAdj) {
    const p = ctx.players[role];
    const w = phaseBlendAt(m);
    if (ctx.phaseRole && ctx.phaseRole.early && ctx.phaseRole.early[role] != null) {
      const base = w.e * ctx.phaseRole.early[role] + w.m * ctx.phaseRole.mid[role] + w.l * ctx.phaseRole.late[role];
      return base + (fAdj || 0);
    }
    const roleCore = p.role === role ? p.ovr : calcRoleOvr(p.attrs, role);
    const anchor = baseEffAtRole(p, role);
    const earlyB = anchor + 0.32 * (0.56 * p.attrs.lane + 0.44 * p.attrs.mech - roleCore);
    const midB = anchor + 0.32 * (0.55 * p.attrs.fight + 0.45 * p.attrs.macro - roleCore);
    const lateB = anchor + 0.32 * (0.62 * p.attrs.fight + 0.38 * p.attrs.macro - roleCore);
    return w.e * earlyB + w.m * midB + w.l * lateB + (fAdj || 0);
  }

  function teamFightTeamBonus(ctx, m) {
    const pw = teamPowerAt(ctx, m);
    const avgRole = mean(ROLES.map((r) => playerCombatAt(ctx, r, m, 0)));
    return (pw - avgRole) * 0.55;
  }

  function teamPowerAt(ctx, m, compPh, fAdjMean) {
    const w = phaseBlendAt(m);
    return w.e * ctx.phases.early + w.m * ctx.phases.mid + w.l * ctx.phases.late + (fAdjMean || 0);
  }

  function traitTeamFightBonus(p, goldLeadSign, opts) {
    if (!p) return 0;
    let b = 0;
    if (p.trait === 'commander' && opts.size >= 4) b += 1.6;
    if (p.trait === 'clutch') b += (goldLeadSign < 0 || opts.important) ? 2.1 : 0.35;
    if (p.trait === 'bigheart' && (opts.important || opts.isPlayoff)) b += 1.7;
    if (p.trait === 'loner' && opts.size >= 4) b -= 2.0;
    if (p.trait === 'steady') b += 0.4;
    return b;
  }

  function weightedSampleRoles(rolePool, weightFn, count, rng) {
    const avail = rolePool.slice();
    const out = [];
    const want = Math.min(count, avail.length);
    while (out.length < want && avail.length) {
      const chosen = weightedPick(avail, weightFn, rng);
      out.push(chosen);
      avail.splice(avail.indexOf(chosen), 1);
    }
    return out;
  }

  // 核心团战解算器（纯计算：不修改 ctx / state）
  // killA = A 方拿下的击杀数（= B 方死亡数），killB = B 方拿下的击杀数（= A 方死亡数）
  function resolveCombatExchange(ctxA, ctxB, cfg) {
    const rng = cfg.rng || Math.random;
    const m = cfg.m || 15;
    const rolesA = (cfg.rolesA || ROLES).slice();
    const rolesB = (cfg.rolesB || ROLES).slice();
    const formAdj = cfg.formAdj || { A: {}, B: {} };
    const sizeA = rolesA.length, sizeB = rolesB.length;

    const evalSide = (ctx, side, roles) => {
      const size = roles.length || 1;
      const base = mean(roles.map((r) => playerCombatAt(ctx, r, m, (formAdj[side] || {})[r] || 0)));
      let traitSum = 0, consSum = 0;
      roles.forEach((r) => {
        const p = ctx.players[r];
        const myGold = side === 'A' ? (cfg.goldDiffA || 0) : -(cfg.goldDiffA || 0);
        traitSum += traitTeamFightBonus(p, myGold >= 0 ? 1 : -1, { size: roles.length, important: cfg.important, isPlayoff: cfg.isPlayoff });
        consSum += p.attrs.consistency + (p.trait === 'steady' ? 8 : 0);
      });
      return { base, traitAvg: traitSum / size, avgCons: consSum / size, n: roles.length };
    };
    const ea = evalSide(ctxA, 'A', rolesA);
    const eb = evalSide(ctxB, 'B', rolesB);
    const compA = cfg.compA || { fight: 0 }, compB = cfg.compB || { fight: 0 };
    // 装备经济优势折算为团战战力加成（正为 A 优），受进攻/体系雪球兑现系数调节
    const snowA = (ctxA.style && ctxA.style.snowball) || 1;
    const goldPowerA = clamp((cfg.goldDiffA || 0) * 0.00032, -4.5, 4.5) * snowA;

    // 选手个人 combat 差主导团战走向（与 Rust 内核保持一致）
    const baseDiff = (ea.base - eb.base) * 0.65;
    const pa = 50 + baseDiff + teamFightTeamBonus(ctxA, m) + ea.traitAvg + compA.fight * (sizeA >= 4 ? 0.8 : 0.45)
      + (ctxA.synergy - 60) * 0.035 + (ctxA.style.id === 'teamfight' ? 0.35 : 0)
      + (sizeA - sizeB) * 1.5 + (cfg.buffA || 0) + (cfg.commandBonusA || 0)
      + (cfg.defSide === 'A' ? 3.0 : 0) + (ctxA.eff.JGL - 70) * 0.03 + goldPowerA * 0.5;
    const pb = 50 - baseDiff + teamFightTeamBonus(ctxB, m) + eb.traitAvg + compB.fight * (sizeB >= 4 ? 0.8 : 0.45)
      + (ctxB.synergy - 60) * 0.035 + (ctxB.style.id === 'teamfight' ? 0.35 : 0)
      + (sizeB - sizeA) * 1.5 + (cfg.buffB || 0) + (cfg.commandBonusB || 0)
      + (cfg.defSide === 'B' ? 3.0 : 0) + (ctxB.eff.JGL - 70) * 0.03 - goldPowerA * 0.5;

    const avgCons = (ea.avgCons + eb.avgCons) / 2;
    const spread = (cfg.spread || 10.5) * (cfg.varF || 1) * clamp(1 - (avgCons - 68) * 0.01, 0.76, 1.26);
    const netDiff = (pa - pb) * (cfg.sens || 1) + gauss(rng) * spread;
    const adv = Math.abs(netDiff);
    let winSide = netDiff >= 0 ? 'A' : 'B';
    let loseSide = winSide === 'A' ? 'B' : 'A';

    const sizeL = loseSide === 'A' ? sizeA : sizeB;
    const sizeW = winSide === 'A' ? sizeA : sizeB;
    const expL = clamp(1.12 + adv * 0.105, 1, sizeL);
    let kL = clamp(Math.round(expL + gauss(rng) * 1.0), 1, sizeL);
    if (adv > 14 && rng() < 0.26) kL = sizeL;
    const expW = clamp(1.32 - adv * 0.065, 0.2, Math.max(0.2, sizeW - 0.5));
    let kW = clamp(Math.round(expW + gauss(rng) * 0.92), 0, sizeW);
    if (kW > kL) kW = kL > 0 ? Math.max(0, kL - (rng() < 0.5 ? 1 : 0)) : 0;

    const victimsPool = loseSide === 'A' ? rolesA : rolesB;
    const loserCtx = loseSide === 'A' ? ctxA : ctxB;
    const victimRoles = weightedSampleRoles(victimsPool, (r) => {
      const p = loserCtx.players[r];
      const frontline = (r === 'SUP' || r === 'JGL') ? 1.12 : r === 'TOP' ? 1.05 : 0.95;
      return SIM_DEATH_W[r] * frontline * (0.8 + (100 - p.attrs.consistency) / 180);
    }, kL, rng);
    kL = victimRoles.length;

    const winnerCtx = winSide === 'A' ? ctxA : ctxB;
    const wRoles = (winSide === 'A' ? rolesA : rolesB).slice();
    const killsByRole = { A: { TOP: 0, JGL: 0, MID: 0, ADC: 0, SUP: 0 }, B: { TOP: 0, JGL: 0, MID: 0, ADC: 0, SUP: 0 } };
    const deathsByRole = { A: { TOP: 0, JGL: 0, MID: 0, ADC: 0, SUP: 0 }, B: { TOP: 0, JGL: 0, MID: 0, ADC: 0, SUP: 0 } };
    const assistsByRole = { A: { TOP: 0, JGL: 0, MID: 0, ADC: 0, SUP: 0 }, B: { TOP: 0, JGL: 0, MID: 0, ADC: 0, SUP: 0 } };
    victimRoles.forEach((r) => { deathsByRole[loseSide][r] += 1; });

    // 胜方同样会付出阵亡代价（交换比），阵亡者由对方参与者收下击杀与助攻
    let kWActual = clamp(kW, 0, sizeW);
    if (kWActual > kL) kWActual = kL > 0 ? Math.max(0, kL - (rng() < 0.55 ? 1 : 0)) : 0;
    const winnerCasualties = weightedSampleRoles(wRoles, (r) => SIM_DEATH_W[r] * (r === 'ADC' || r === 'MID' ? 0.9 : 1.1), kWActual, rng);
    winnerCasualties.forEach((r) => { deathsByRole[winSide][r] += 1; });
    const loserCtxRoles = (loseSide === 'A' ? rolesA : rolesB).slice();
    winnerCasualties.forEach(() => {
      if (!loserCtxRoles.length) return;
      const killerRole = weightedPick(loserCtxRoles, (r) => SIM_KILL_W[r] * (0.7 + (loserCtx.players[r].attrs.fight + loserCtx.players[r].attrs.mech) / 240), rng);
      killsByRole[loseSide][killerRole] += 1;
      const assPool = loserCtxRoles.filter((r) => r !== killerRole);
      const nA = Math.min(assPool.length, weightedPick([0, 1, 2, 3], (n) => [0.12, 0.28, 0.42, 0.18][n], rng));
      weightedSampleRoles(assPool, (r) => SIM_ASSIST_W[r], nA, rng).forEach((r) => { assistsByRole[loseSide][r] += 1; });
    });

    let penta = false, pentaRole = null;
    const pentaChance = cfg.pentaChance != null ? cfg.pentaChance : 0.16;
    if (kL === 5 && sizeL === 5 && wRoles.length >= 3 && rng() < pentaChance) {
      penta = true;
      const carryPool = wRoles.filter((r) => r !== 'SUP');
      pentaRole = weightedPick(carryPool, (r) => (r === 'ADC' || r === 'MID' ? 1.5 : 1.0) * (0.7 + winnerCtx.players[r].attrs.fight / 120), rng);
      killsByRole[winSide][pentaRole] += 5;
      const others = wRoles.filter((r) => r !== pentaRole);
      weightedSampleRoles(others, (r) => SIM_ASSIST_W[r], Math.min(2, others.length), rng).forEach((r) => { assistsByRole[winSide][r] += 1; });
    } else {
      victimRoles.forEach(() => {
        const killerRole = weightedPick(wRoles, (r) => {
          const p = winnerCtx.players[r];
          return SIM_KILL_W[r] * (0.65 + (p.attrs.fight + p.attrs.mech) / 220) * (p.trait === 'clutch' && cfg.important ? 1.15 : 1);
        }, rng);
        killsByRole[winSide][killerRole] += 1;
        const assPool = wRoles.filter((r) => r !== killerRole);
        if (!assPool.length) return;
        const nA = Math.min(assPool.length, weightedPick([0, 1, 2, 3], (n) => [0.12, 0.28, 0.42, 0.18][n], rng));
        weightedSampleRoles(assPool, (r) => SIM_ASSIST_W[r], nA, rng).forEach((r) => { assistsByRole[winSide][r] += 1; });
      });
    }

    const sumK = (obj) => ROLES.reduce((s, r) => s + obj[r], 0);
    let killA = sumK(killsByRole.A), killB = sumK(killsByRole.B);
    // winSide 统一为团战人头占优方（击杀打平时才由场面优势 netDiff 决定控制权），保证下游文案与比分严格同源
    const netWinSide = netDiff >= 0 ? 'A' : 'B';
    winSide = killA === killB ? netWinSide : (killA > killB ? 'A' : 'B');
    loseSide = winSide === 'A' ? 'B' : 'A';
    loseSide = winSide === 'A' ? 'B' : 'A';
    const kWinnerScored = winSide === 'A' ? killA : killB;
    const kLoserScored = winSide === 'A' ? killB : killA;

    const finalWinCtx = winSide === 'A' ? ctxA : ctxB;
    const finalWRoles = winSide === 'A' ? rolesA : rolesB;
    const wsKills = killsByRole[winSide];
    const topRole = pentaRole || ROLES.filter((r) => wsKills[r] > 0).sort((a, b) => wsKills[b] - wsKills[a] || SIM_KILL_W[b] - SIM_KILL_W[a])[0]
      || weightedPick(finalWRoles, (r) => SIM_KILL_W[r], rng);
    const topPlayer = finalWinCtx.players[topRole];
    return {
      winSide, loseSide, netDiff, adv, killA, killB,
      kWinnerScored, kLoserScored,
      killsByRole, deathsByRole, assistsByRole,
      penta, pentaRole, pentaName: pentaRole ? winnerCtx.players[pentaRole].name : null,
      topRole, topName: topPlayer.name, topChamp: (cfg.picks && cfg.picks[winSide][topRole]) || ''
    };
  }

  function preferNonNerfedPool(pool, ctx, rng) {
    if (ctx && ctx.nerfedChampSet) {
      const clean = pool.filter((c) => !ctx.nerfedChampSet[c]);
      if (clean.length && rng() < 0.78) return clean;
    }
    return pool;
  }

  function pickChampPair(ctxA, ctxB, rng) {
    const picks = { A: {}, B: {} };
    const usedA = new Set(), usedB = new Set();
    ROLES.forEach((r) => {
      const pa = ctxA.players[r], pb = ctxB.players[r];
      const poolA = preferNonNerfedPool(((pa && pa.champs && pa.champs.length) ? pa.champs : CHAMPIONS[r]).filter((c) => !usedA.has(c)), ctxA, rng);
      const chA = poolA.length ? poolA[Math.floor(rng() * poolA.length)] : pickChamp(pa, r, rng, null);
      usedA.add(chA); picks.A[r] = chA;
      const poolB = preferNonNerfedPool(((pb && pb.champs && pb.champs.length) ? pb.champs : CHAMPIONS[r]).filter((c) => !usedB.has(c) && !(c === chA && rng() < 0.82)), ctxB, rng);
      const chB = poolB.length ? poolB[Math.floor(rng() * poolB.length)] : CHAMPIONS[r].filter((c) => c !== chA)[0];
      usedB.add(chB); picks.B[r] = chB;
    });
    return picks;
  }

  function simulateGameJS(ctxA, ctxB, rng, opts) {
    opts = opts || {};
    const A = ctxA, B = ctxB;
    ROLES.forEach((r) => {
      if (!A.players[r]) A.players[r] = makeStandIn(r);
      if (!B.players[r]) B.players[r] = makeStandIn(r);
    });
    rng = rng || Math.random;
    const varF = clamp((A.varianceFactor + B.varianceFactor) / 2, 0.72, 1.4);
    const tempoKills = (A.tempo.kills + B.tempo.kills) / 2;
    const picks = opts.picks || pickChampPair(A, B, rng);
    const gfA = gauss(rng) * 3.0, gfB = gauss(rng) * 3.0;
    const formAdj = { A: {}, B: {} };
    ROLES.forEach((r) => {
      formAdj.A[r] = ((opts.formAdj && opts.formAdj.A && opts.formAdj.A[r]) || 0) + gfA;
      formAdj.B[r] = ((opts.formAdj && opts.formAdj.B && opts.formAdj.B[r]) || 0) + gfB;
    });
    const adjMean = (side) => mean(ROLES.map((r) => formAdj[side][r] || 0));
    const compA = compPhaseDelta(A, picks.A);
    const compB = compPhaseDelta(B, picks.B);

    // 三阶段战力基准（本地副本，不污染 series 共享 ctx）
    const phaseA = { early: A.phases.early + compA.early, mid: A.phases.mid + compA.mid, late: A.phases.late + compA.late };
    const phaseB = { early: B.phases.early + compB.early, mid: B.phases.mid + compB.mid, late: B.phases.late + compB.late };
    if (STYLE_COUNTERS[A.style.id] === B.style.id) { phaseA.mid += 0.45; phaseA.late += 0.3; }
    if (STYLE_COUNTERS[B.style.id] === A.style.id) { phaseB.mid += 0.45; phaseB.late += 0.3; }
    const compressPh = (ph) => ({ early: 85 + (ph.early - 85) * 0.65, mid: 85 + (ph.mid - 85) * 0.65, late: 85 + (ph.late - 85) * 0.65 });
    const compressRole = (pr) => {
      if (!pr) return pr;
      const out = { early: {}, mid: {}, late: {} };
      ['early', 'mid', 'late'].forEach((k) => ROLES.forEach((r) => { out[k][r] = pr[k][r] != null ? 85 + (pr[k][r] - 85) * 0.65 : 85; }));
      return out;
    };
    // 与 Rust read_team 一致的 0.65 实力差兑现平滑（本地副本，不污染 series 共享 ctx）
    const ctxA2 = Object.assign({}, A, { phases: compressPh(phaseA), phaseRole: compressRole(A.phaseRole) });
    const ctxB2 = Object.assign({}, B, { phases: compressPh(phaseB), phaseRole: compressRole(B.phaseRole) });
    const compFightA = compA.fight + ((STYLE_COUNTERS[A.style.id] === B.style.id) ? 0.18 : 0);
    const compFightB = compB.fight + ((STYLE_COUNTERS[B.style.id] === A.style.id) ? 0.18 : 0);

    const eraY = getEra();
    const hasGrubs = eraY >= 2024, hasSoulMech = eraY >= 2020, hasElderMech = eraY >= 2016;
    // ---- 模拟内部状态 ----
    let goldDiff = 0, killsA = 0, killsB = 0;
    let firstBloodSide = null, firstBloodDone = false;
    const dragons = { A: 0, B: 0 }, barons = { A: 0, B: 0 }, grubs = { A: 0, B: 0 }, elders = { A: 0, B: 0 };
    const towerLanes = { A: [0, 0, 0], B: [0, 0, 0] };
    const inhibMin = { A: [null, null, null], B: [null, null, null] };
    let towersA = 0, towersB = 0;
    let soul = null, elderDueMin = Infinity, nextDragonMin = 5.4 + rng() * 1.4;
    const baronUntil = { A: -1, B: -1 }, elderUntil = { A: -1, B: -1 };
    let nextBaronMin = 20, nextFightMin = 4;
    let fightThisMinute = false, lastFeedMin = -5, failedBaseDef = 0;
    const recentDeaths = [];
    const laneGold10 = {}, laneCs10 = {}, lanePowDiff10 = {};
    ROLES.forEach((r) => { laneGold10[r] = 0; laneCs10[r] = 0; lanePowDiff10[r] = 0; });

    const killsRole = { A: { TOP: 0, JGL: 0, MID: 0, ADC: 0, SUP: 0 }, B: { TOP: 0, JGL: 0, MID: 0, ADC: 0, SUP: 0 } };
    const deathsRole = { A: { TOP: 0, JGL: 0, MID: 0, ADC: 0, SUP: 0 }, B: { TOP: 0, JGL: 0, MID: 0, ADC: 0, SUP: 0 } };
    const assistsRole = { A: { TOP: 0, JGL: 0, MID: 0, ADC: 0, SUP: 0 }, B: { TOP: 0, JGL: 0, MID: 0, ADC: 0, SUP: 0 } };
    const dmgAcc = { A: { TOP: 0, JGL: 0, MID: 0, ADC: 0, SUP: 0 }, B: { TOP: 0, JGL: 0, MID: 0, ADC: 0, SUP: 0 } };
    const killStreak = { A: { TOP: 0, JGL: 0, MID: 0, ADC: 0, SUP: 0 }, B: { TOP: 0, JGL: 0, MID: 0, ADC: 0, SUP: 0 } };
    const deadUntil = { A: { TOP: 0, JGL: 0, MID: 0, ADC: 0, SUP: 0 }, B: { TOP: 0, JGL: 0, MID: 0, ADC: 0, SUP: 0 } };
    const tfWon = { A: 0, B: 0 };

    const timeline = [];
    const ZONE_BY_TYPE = { firstblood: 'bot', objective: 'dragon', fight: 'mid', tower: 'top', baron: 'baron', end: 'baseA', command: 'mid', elder: 'dragon', herald: 'top', inhibitor: 'mid', penta: 'mid' };
    const curInhibDown = (side) => inhibMin[side].filter((t) => t != null).length;
    const deadNowCount = (side, m) => recentDeaths.filter((d) => d.side === side && m - d.min < 1.2).reduce((s, d) => s + d.count, 0);
    const aliveRolesAt = (side, m) => ROLES.filter((r) => deadUntil[side][r] <= m);

    const snapshot = (min, type, side, text, important, zone, actor, champ) => {
      const item = {
        min: Math.round(min), type, side: side || null, text,
        kA: killsA, kB: killsB, goldDiff: Math.round(goldDiff),
        dA: dragons.A, dB: dragons.B, bA: barons.A, bB: barons.B, tA: towersA, tB: towersB,
        important: !!important, zone: zone || ZONE_BY_TYPE[type] || 'mid',
        actor: actor || '', champ: champ || ''
      };
      timeline.push(item);
      lastFeedMin = Math.round(min);
      return item;
    };

    const pickFightRoles = (side, m, zone, maxSize) => {
      const alive = aliveRolesAt(side, m);
      const need = Math.min(maxSize, alive.length);
      const zPref = zone === 'bot' || zone === 'dragon' ? { ADC: 1.6, SUP: 1.7, JGL: 1.5, MID: 1.2, TOP: 0.9 }
        : zone === 'top' ? { TOP: 1.8, JGL: 1.5, MID: 1.15, ADC: 0.85, SUP: 0.85 }
          : zone === 'baron' ? { JGL: 1.6, MID: 1.3, TOP: 1.2, SUP: 1.2, ADC: 1.2 }
            : { MID: 1.3, JGL: 1.4, TOP: 1.1, ADC: 1.15, SUP: 1.15 };
      if (maxSize >= 5) return alive.length >= 5 ? ROLES.slice() : alive.slice();
      return weightedSampleRoles(alive, (r) => zPref[r] || 1, need, rng);
    };

    function execFight(m, zone, cfg) {
      cfg = cfg || {};
      const rolesA = cfg.rolesA || pickFightRoles('A', m, zone, cfg.maxSize || 5);
      const rolesB = cfg.rolesB || pickFightRoles('B', m, zone, cfg.maxSize || 5);
      if (!rolesA.length || !rolesB.length) return null;
      const res = resolveCombatExchange(ctxA2, ctxB2, {
        rng, m, rolesA, rolesB, formAdj, picks,
        goldDiffA: goldDiff,
        compA: { fight: compFightA }, compB: { fight: compFightB },
        buffA: (baronUntil.A > m ? 1.4 : 0) + (elderUntil.A > m ? 6.5 : 0),
        buffB: (baronUntil.B > m ? 1.4 : 0) + (elderUntil.B > m ? 6.5 : 0),
        commandBonusA: cfg.commandBonusA || 0, commandBonusB: cfg.commandBonusB || 0,
        defSide: cfg.defSide || null, important: cfg.important, isPlayoff: opts.isPlayoff,
        varF, sens: SIM_SENS, spread: cfg.spread || 10.5, pentaChance: cfg.pentaChance
      });
      fightThisMinute = true;

      const partA = new Set(rolesA), partB = new Set(rolesB);
      ['A', 'B'].forEach((side) => {
        const part = side === 'A' ? partA : partB;
        ROLES.forEach((r) => {
          const k = res.killsByRole[side][r], d = res.deathsByRole[side][r], a = res.assistsByRole[side][r];
          killsRole[side][r] += k;
          deathsRole[side][r] += d;
          assistsRole[side][r] += a;
          if (k) killStreak[side][r] += k;
          if (d) { killStreak[side][r] = 0; deadUntil[side][r] = m + 0.62 + m * 0.012; }
          if (k || a || part.has(r)) dmgAcc[side][r] += 900 + k * 1100 + a * 380 + (part.has(r) ? 1400 : 0);
        });
      });
      const newDeadA = ROLES.reduce((s, r) => s + res.deathsByRole.A[r], 0);
      const newDeadB = ROLES.reduce((s, r) => s + res.deathsByRole.B[r], 0);
      for (let i = recentDeaths.length - 1; i >= 0; i--) if (m - recentDeaths[i].min > 2.2) recentDeaths.splice(i, 1);
      if (newDeadA) recentDeaths.push({ min: m, side: 'A', count: newDeadA });
      if (newDeadB) recentDeaths.push({ min: m, side: 'B', count: newDeadB });
      killsA += res.killA; killsB += res.killB;
      // 击杀赏金转化为实时经济差（基础 300g + 终结/后期赏金成长）
      const goldGainA = res.killA * (300 + (m > 20 ? 22 : 10));
      const goldGainB = res.killB * (300 + (m > 20 ? 22 : 10));
      goldDiff += Math.round((goldGainA - goldGainB) * 0.55);
      if (res.kWinnerScored > res.kLoserScored) tfWon[res.winSide] += 1;
      return res;
    }

    function deathsRoleSum(obj) { return ROLES.reduce((s, r) => s + obj[r], 0); }

    function describeFight(tm, res, zoneLabel) {
      const foeLoss = res.kWinnerScored;  // 对手被击杀数（胜方打出的击杀）
      const ownLoss = res.kLoserScored;   // 胜方自身阵亡数（败方拿到的击杀）
      const actor = tm.players[res.topRole] || tm.players.JGL;
      const ch = picks[res.winSide][res.topRole] || picks[res.winSide].JGL;
      const nm = tm.team.name;
      if (res.penta) {
        return `${nm}在${zoneLabel}团战彻底打崩对手！${res.pentaName} 的 ${picks[res.winSide][res.pentaRole]} 豪取五杀（PENTA KILL），全场沸腾！`;
      }
      if (foeLoss === 5 && ownLoss === 0) return `${nm} 在${zoneLabel}打出一波 0 换 5 完美团灭！${actor.name} 的 ${ch} 输出拉满，对手五人全部倒下！`;
      if (foeLoss === 5) return `${nm} 在${zoneLabel}发起致命团战，打出 ${ownLoss} 换 5 团灭对手！${actor.name} 的 ${ch} 收割战场。`;
      if (ownLoss === 0 && foeLoss >= 2) return `${nm} ${zoneLabel}配合默契，零阵亡打出 0 换 ${foeLoss}！${actor.name} 的 ${ch} 追杀到底。`;
      if (ownLoss === 0) return `${actor.name} 的 ${ch} 在${zoneLabel}抓到关键破绽，${nm} 零阵亡收下人头（0 换 ${foeLoss}）。`;
      if (ownLoss === foeLoss) return `${zoneLabel}双方爆发正面碰撞，人头一换一十分惨烈（${ownLoss} 换 ${foeLoss}），${nm} 随后占住场面主动，${actor.name} 的 ${ch} 表现活跃。`;
      if (ownLoss < foeLoss) return `${nm} 在${zoneLabel}团战打出 ${ownLoss} 换 ${foeLoss}！${actor.name} 的 ${ch} 挺身而出，帮助队伍赢下这波交锋。`;
      return `${zoneLabel}双方混战惨烈，${nm} 付出 ${ownLoss} 人代价换掉对手 ${foeLoss} 人并抢下场上主动权，${actor.name} 的 ${ch} 关键发挥。`;
    }

    const LANE_KEYS = ['top', 'mid', 'bot'];
    const LANE_NAMES = { top: '上路', mid: '中路', bot: '下路' };
    function pushStructures(s, m, count, allowInhib) {
      let didTowers = 0, didInhibs = 0, lastLane = 'top';
      for (let i = 0; i < count; i++) {
        const order = [0, 1, 2].sort((a, b) => towerLanes[s][a] - towerLanes[s][b] || (a === 1 ? -1 : 1));
        let done = false;
        for (const li of order) {
          if (towerLanes[s][li] < 3) {
            towerLanes[s][li] += 1;
            if (s === 'A') towersA += 1; else towersB += 1;
            goldDiff += (s === 'A' ? 1 : -1) * (520 + Math.round(rng() * 140));
            lastLane = LANE_KEYS[li]; didTowers++; done = true;
            break;
          }
          if (allowInhib && inhibMin[s][li] == null) {
            inhibMin[s][li] = m + 4.2;
            didInhibs++; lastLane = LANE_KEYS[li]; done = true;
            goldDiff += (s === 'A' ? 1 : -1) * 900;
            break;
          }
        }
        if (!done) break;
      }
      return { didTowers, didInhibs, lastLane, laneName: LANE_NAMES[lastLane] };
    }

    // ================= 主循环：逐分钟推进 =================
    let duration = 36, winnerSide = null, endPenta = null, nextCloseCooldown = 0;
    const maxMin = 48;

    for (let m = 1; m <= maxMin; m++) {
      fightThisMinute = false;
      ['A', 'B'].forEach((s) => {
        for (let li = 0; li < 3; li++) if (inhibMin[s][li] != null && m >= inhibMin[s][li]) inhibMin[s][li] = null;
      });

      // ---- 被动对线与兵线经济 ----
      if (m <= 10) {
        const jglDiff = playerCombatAt(ctxA2, 'JGL', m, formAdj.A.JGL) - playerCombatAt(ctxB2, 'JGL', m, formAdj.B.JGL);
        ROLES.forEach((r) => {
          const pDiff = playerCombatAt(ctxA2, r, m, formAdj.A[r]) - playerCombatAt(ctxB2, r, m, formAdj.B[r])
            + (r !== 'JGL' ? jglDiff * 0.18 : 0) + gauss(rng) * 1.9;
          const laneW = r === 'SUP' ? 0.55 : r === 'JGL' ? 0.7 : 1.0;
          const gRate = pDiff * 1.45 * laneW;
          laneGold10[r] += gRate;
          laneCs10[r] += pDiff * 0.55 + gauss(rng) * 1.4;
          lanePowDiff10[r] = lanePowDiff10[r] * 0.8 + pDiff * 0.2;
          goldDiff += gRate;
        });
      } else {
        const pA = teamPowerAt(ctxA2, m, compA, adjMean('A'));
        const pB = teamPowerAt(ctxB2, m, compB, adjMean('B'));
        const superMinions = (curInhibDown('B') - curInhibDown('A')) * 28;
        goldDiff += (pA - pB) * 0.85 + superMinions + gauss(rng) * 52 * varF;
      }

      // ---- 1) 一血窗口（3–6 分钟）----
      if (!firstBloodDone && m >= 3 && (m >= 6 || rng() < 0.3)) {
        firstBloodDone = true;
        const z = pick(['bot', 'bot', 'mid', 'top'], rng);
        const zName = z === 'bot' ? '下路河道' : z === 'top' ? '上路' : '中路';
        const res = execFight(m, z, { maxSize: 3, important: true, spread: 9.0 });
        if (res) {
          const fbSide = (res.killA >= res.killB) ? 'A' : 'B';
          firstBloodSide = fbSide;
          const fbCtx = fbSide === 'A' ? A : B;
          const kMap = res.killsByRole[fbSide];
          const fbRole = ROLES.slice().sort((a, b) => kMap[b] - kMap[a])[0];
          const fbP = fbCtx.players[fbRole];
          const myK = fbSide === 'A' ? res.killA : res.killB, oppK = fbSide === 'A' ? res.killB : res.killA;
          snapshot(m, 'firstblood', fbSide,
            `${zName}爆发前期交锋，${fbP.name} 的 ${picks[fbSide][fbRole]} 拿下一血！${fbCtx.team.name} 本波交锋己方阵亡 ${oppK} 人、击杀 ${myK} 人（${oppK} 换 ${myK}），占得先机。`,
            true, z, fbP.name, picks[fbSide][fbRole]);
        }
        nextFightMin = m + 2;
      }

      // ---- 2) 小龙 / 龙魂 / 远古巨龙（按真实刷新节奏：拿龙后约 4.5–5.5 分钟刷新，集齐 4 条得龙魂，龙魂后再生远古龙）----
      if (!fightThisMinute && m >= nextDragonMin) {
        const isElder = hasElderMech && !!soul && m >= elderDueMin;
        const isSoulPoint = hasSoulMech && !soul && (dragons.A === 3 || dragons.B === 3);
        const isBig = isElder || isSoulPoint;
        const res = execFight(m, 'dragon', {
          maxSize: 5, important: isBig, spread: isBig ? 9.5 : 10.5,
          commandBonusA: (A.objectiveBias.dragon - B.objectiveBias.dragon) * 5
        });
        const winnerOfFight = res ? res.winSide : (teamPowerAt(ctxA2, m, compA, adjMean('A')) >= teamPowerAt(ctxB2, m, compB, adjMean('B')) ? 'A' : 'B');
        let dragonSide = winnerOfFight;
        const loserOfFight = winnerOfFight === 'A' ? 'B' : 'A';
        if (res) {
          const margin = res.kWinnerScored - res.kLoserScored;
          const keepChance = margin >= 2 ? 0.88 : 0.64;
          if (rng() > keepChance) dragonSide = loserOfFight;
        }
        const loserJglAlive = deadUntil[loserOfFight].JGL <= m;
        const pSteal = loserJglAlive ? clamp(0.05 + (isSoulPoint ? 0.03 : 0), 0.03, 0.11) : 0;
        const stolen = !isElder && rng() < pSteal;
        if (stolen) dragonSide = loserOfFight;
        else if (!res && rng() < 0.4) dragonSide = (A.objectiveBias.dragon + goldDiff / 3000 > B.objectiveBias.dragon ? 'A' : 'B');

        if (isElder) {
          elders[dragonSide] += 1;
          elderUntil[dragonSide] = m + 3.2;
          elderDueMin = m + 5.5;
          nextDragonMin = m + 5.5 + rng();
          const tm = dragonSide === 'A' ? A : B;
          const txt = res && res.winSide === dragonSide
            ? `${tm.team.name} 在远古龙坑团战中打出 ${res.kLoserScored} 换 ${res.kWinnerScored} 并控下远古巨龙！${tm.players.JGL.name} 的 ${picks[dragonSide].JGL} 惩戒稳稳落袋，斩杀之力将终结比赛。`
            : `${tm.team.name} 顶住龙坑混战压力收下远古巨龙！${tm.players.JGL.name} 的 ${picks[dragonSide].JGL} 控下斩杀增益，吹响反攻号角。`;
          snapshot(m, 'elder', dragonSide, txt, true, 'dragon', tm.players.JGL.name, picks[dragonSide].JGL);
        } else {
          dragons[dragonSide] += 1;
          let gotSoul = false;
          if (!soul && dragons[dragonSide] >= 4) { if (hasSoulMech) { soul = dragonSide; elderDueMin = m + 5.5; } gotSoul = hasSoulMech; }
          nextDragonMin = soul ? m + 5.5 + rng() : m + 4.6 + rng() * 1.4;
          const tm = dragonSide === 'A' ? A : B;
          const drakeName = '小龙';
          const exK = res ? (res.winSide === dragonSide ? res.kLoserScored : res.kWinnerScored) : 0;
          const eyK = res ? (res.winSide === dragonSide ? res.kWinnerScored : res.kLoserScored) : 0;
          let txt;
          if (gotSoul) txt = `龙魂决战分出高下！${tm.team.name} ${res ? `在龙坑团战中打出 ${exK} 换 ${eyK} 后` : ''}成功拿下龙魂！${tm.players.JGL.name} 的 ${picks[dragonSide].JGL} 节奏封神，队伍获得永久龙魂增益。`;
          else if (stolen) txt = `龙坑拼惩戒！${tm.team.name} 虽然正面交锋不占优，但 ${tm.players.JGL.name} 的 ${picks[dragonSide].JGL} 关键下坑抢走了${drakeName}！（小龙 ${dragons.A}:${dragons.B}）`;
          else if (res && res.winSide === dragonSide) txt = `${tm.team.name} 赢下小龙坑拉扯战（己方阵亡 ${exK} 人、击杀对手 ${eyK} 人），顺势收下第 ${dragons[dragonSide]} 条小龙（当前 ${dragons.A}:${dragons.B}）。`;
          else if (res) txt = `小龙坑一番混战互有伤亡，${tm.team.name} 在局势拉扯中收下第 ${dragons[dragonSide]} 条小龙（当前小龙 ${dragons.A}:${dragons.B}）。`;
          else txt = `${tm.team.name} 卡好刷新时间稳稳收下${drakeName}，${tm.players.JGL.name} 的 ${picks[dragonSide].JGL} 控龙节奏出色（当前 ${dragons.A}:${dragons.B}）。`;
          snapshot(m, 'objective', dragonSide, txt, gotSoul || isSoulPoint || (res && res.kWinnerScored >= 3), 'dragon', tm.players.JGL.name, picks[dragonSide].JGL);
        }
        nextFightMin = Math.max(nextFightMin, m + 2);
      }

      // ---- 3) 虚空巢虫（第 8、14 分钟，共 6 层）----
      if (!fightThisMinute && (hasGrubs ? (m === 8 || m === 14) : false)) {
        const isSecond = m === 14;
        const pA = logistic((teamPowerAt(ctxA2, m, compA, adjMean('A')) - teamPowerAt(ctxB2, m, compB, adjMean('B'))) / 9.5 + goldDiff / 2800 + (A.objectiveBias.early - B.objectiveBias.early) * 3.5);
        const side = rng() < pA ? 'A' : 'B';
        const take = 2 + Math.floor(rng() * 2);
        grubs[side] = Math.min(6, grubs[side] + take);
        goldDiff += (side === 'A' ? 1 : -1) * 120;
        const tm = side === 'A' ? A : B;
        if (!isSecond || grubs.A === 0 || grubs.B === 0 || rng() < 0.5) {
          snapshot(m, 'objective', side, `${tm.team.name} 控住上半区河道，拿下${isSecond ? '第二轮' : '首轮'}虚空巢虫（本局累计 ${grubs[side]} 层），${tm.players.JGL.name} 的 ${picks[side].JGL} 节奏压制对手。`,
            false, 'top', tm.players.JGL.name, picks[side].JGL);
        }
      }

      // ---- 4) 峡谷先锋（第 10 分钟）并推塔 ----
      if (!fightThisMinute && m === 10) {
        const pA = logistic((teamPowerAt(ctxA2, m, compA, adjMean('A')) - teamPowerAt(ctxB2, m, compB, adjMean('B'))) / 10.0 + goldDiff / 2500);
        const side = rng() < pA ? 'A' : 'B';
        const tm = side === 'A' ? A : B;
        const conv = pushStructures(side, m, 1, false);
        goldDiff += (side === 'A' ? 1 : -1) * 160;
        snapshot(m, 'herald', side, `${tm.team.name} 拿下峡谷先锋并部署推进，${tm.players.JGL.name} 的 ${picks[side].JGL} 放先锋撞掉${conv.laneName}一塔（推塔 ${towersA}:${towersB}）。`,
          false, conv.lastLane, tm.players.JGL.name, picks[side].JGL);
      }

      if (!fightThisMinute && !hasGrubs && m === 14) {
        const pA2 = logistic((teamPowerAt(ctxA2, m, compA, adjMean('A')) - teamPowerAt(ctxB2, m, compB, adjMean('B'))) / 10.0 + goldDiff / 2600);
        const side2 = rng() < pA2 ? 'A' : 'B';
        const tm2 = side2 === 'A' ? A : B;
        const cv2 = pushStructures(side2, m, 1, false);
        snapshot(m, 'herald', side2, tm2.team.name + ' 拿下第二条峡谷先锋并抱团推进，' + (cv2.didTowers ? '撞掉' + cv2.laneName + '防御塔' : '压缩对手守塔空间') + '（推塔 ' + towersA + ':' + towersB + '）。', false, cv2.lastLane, tm2.players.JGL.name, picks[side2].JGL);
      }

      // ---- 5) 大龙逼团与惩戒拼抢（20 分钟以后，刷新间隔 ≥ 6 分钟）----
      if (!fightThisMinute && m >= Math.max(20, nextBaronMin)) {
        const leadA = goldDiff >= 0 ? 'A' : 'B';
        const behindDead = deadNowCount(leadA === 'A' ? 'B' : 'A', m);
        const baronChance = clamp(0.07 + Math.abs(goldDiff) / 42000 + (behindDead >= 2 ? 0.16 : 0) + (A.objectiveBias.baron + B.objectiveBias.baron) * 0.12, 0.06, 0.32);
        const elderActiveOnOther = elderUntil[leadA === 'A' ? 'B' : 'A'] > m;
        if (!elderActiveOnOther && rng() < baronChance) {
          const res = execFight(m, 'baron', { maxSize: 5, important: true, spread: 10.0 });
          const wSide = res ? res.winSide : leadA;
          const lSide = wSide === 'A' ? 'B' : 'A';
          const stealPossible = deadUntil[lSide].JGL <= m && deadUntil[wSide].JGL > m;
          let baronSide = wSide;
          if (rng() < (stealPossible ? 0.24 : 0.035)) baronSide = lSide;
          barons[baronSide] += 1;
          baronUntil[baronSide] = m + 3.2;
          nextBaronMin = m + 6;
          const tm = baronSide === 'A' ? A : B;
          const isStealText = baronSide !== wSide;
          let txt;
          if (isStealText) txt = `惊天逆转！${tm.team.name} 打野 ${tm.players.JGL.name}（${picks[baronSide].JGL}）在队友倒下后拼惩戒抢下纳什男爵！全场沸腾！`;
          else if (res && res.winSide === baronSide) {
            const ownL = res.kLoserScored, foeK = res.kWinnerScored;
            txt = `大龙团决战！${tm.team.name} 打出 ${ownL} 换 ${foeK}（己方阵亡在前）后拿下纳什男爵，${tm.players.JGL.name} 的 ${picks[baronSide].JGL} 掌控龙坑！`;
          } else if (res) {
            txt = `大龙坑混战互有得失，${tm.team.name} 抢占时机收下纳什男爵，${tm.players.JGL.name} 的 ${picks[baronSide].JGL} 控下男爵 buff！`;
          } else txt = `${tm.team.name} 抓住对手回城间隙果断 RUSH 大龙，${tm.players.JGL.name} 的 ${picks[baronSide].JGL} 稳稳收下男爵 buff！`;
          if (!isStealText && res && res.kWinnerScored >= 3) {
            const cv = pushStructures(baronSide, m, 2, m >= 25);
            if (cv.didInhibs) snapshot(m, 'inhibitor', baronSide, `${tm.team.name} 携大龙 buff 攻破${cv.laneName}高地水晶！超级兵线开始给对手施压。`, true, cv.lastLane, tm.players.TOP.name, picks[baronSide].TOP);
          }
          snapshot(m, 'baron', baronSide, txt, true, 'baron', tm.players.JGL.name, picks[baronSide].JGL);
          nextFightMin = Math.max(nextFightMin, m + 2);
        }
      }

      // ---- 6) 自然爆发的对线 Gank / 野区遭遇战 / 中路 5v5 ----
      if (!fightThisMinute && m >= 4 && m >= nextFightMin) {
        const earlyBoost = A.style.id === 'early' || B.style.id === 'early' ? 1.15 : 1;
        const pF = clamp(0.104 * tempoKills * earlyBoost * (m > 28 ? 1.1 : 1), 0.07, 0.22);
        if (rng() < pF) {
          const big = rng() < clamp(0.42 + (tempoKills - 1) * 0.4, 0.25, 0.68);
          const z = pick(['mid', 'bot', 'bot', 'dragon', 'top'], rng);
          const zName = { mid: '中路', bot: '下路河道', dragon: '龙坑河道', top: '上半区野区' }[z] || '中路';
          const res = execFight(m, z, { maxSize: big ? 5 : 3, important: false, spread: big ? 10.5 : 9.5 });
          if (res) {
            const shouldEmit = res.penta || res.kWinnerScored >= 4 || (res.kWinnerScored >= 2 && m - lastFeedMin >= 1.2) || (m - lastFeedMin >= 2.6 && timeline.length < 19);
            if (shouldEmit && timeline.length < 24) {
              const wCtx = res.winSide === 'A' ? A : B;
              const txt = describeFight(wCtx, res, zName);
              snapshot(m, res.penta ? 'penta' : 'fight', res.winSide, txt, res.penta || res.kWinnerScored >= 4 || (res.kWinnerScored >= 3 && res.kLoserScored <= 1), z, res.topName, res.topChamp);
            }
            if (res.kWinnerScored >= 3 && (res.kWinnerScored - res.kLoserScored) >= 2 && m >= 9) {
              const wS = res.winSide;
              const cv = pushStructures(wS, m, res.kWinnerScored >= 4 && m >= 16 ? 2 : 1, m >= 23);
              if (cv.didInhibs && timeline.length < 26) {
                const tm = wS === 'A' ? A : B;
                snapshot(m, 'inhibitor', wS, `${tm.team.name} 打赢团战后兵临城下，一波拆掉${cv.laneName}高地水晶！`, true, cv.lastLane, tm.players.TOP.name, picks[wS].TOP);
              } else if (cv.didTowers && rng() < 0.45 && timeline.length < 24) {
                const tm = wS === 'A' ? A : B;
                snapshot(m, 'tower', wS, `${tm.team.name} 利用击杀优势抱团推进，拔掉${cv.laneName}防御塔（推塔 ${towersA}:${towersB}）。`, false, cv.lastLane, tm.players.TOP.name, picks[wS].TOP);
              }
            }
          }
          nextFightMin = m + (tempoKills > 1.1 ? 2 : 3);
        }
      }

      // ---- 7) 大龙 buff 兵线推进 & 纯运营磨塔 ----
      ['A', 'B'].forEach((s) => {
        if (baronUntil[s] > m) {
          if (rng() < 0.62) pushStructures(s, m, 1, true);
          goldDiff += (s === 'A' ? 1 : -1) * 110;
        }
      });
      if (m >= 11) {
        const pMacro = clamp(0.2 + Math.abs(goldDiff) / 75000, 0.2, 0.38);
        if (rng() < pMacro) {
          const pPushA = logistic((teamPowerAt(ctxA2, m, compA, adjMean('A')) - teamPowerAt(ctxB2, m, compB, adjMean('B'))) / 9.0 + goldDiff / 6500);
          pushStructures(rng() < pPushA ? 'A' : 'B', m, 1, false);
        }
      }

      // ---- 8) 终局判定：由实际地图压力、龙魂/远古龙、高地水晶与决胜团战自然分出胜负 ----
      if (m >= 22) {
        const pressureA = goldDiff + (towersA - towersB) * 280 + (soul === 'A' ? 2400 : soul === 'B' ? -2400 : 0)
          + (elderUntil.A > m ? 9000 : 0) - (elderUntil.B > m ? 9000 : 0)
          + (baronUntil.A > m ? 1500 : 0) - (baronUntil.B > m ? 1500 : 0)
          + (curInhibDown('B') - curInhibDown('A')) * 1300;
        const lead = pressureA >= 0 ? 'A' : 'B';
        const behind = lead === 'A' ? 'B' : 'A';
        const absP = Math.abs(pressureA);
        const leadCtx = lead === 'A' ? A : B, loserCtx = behind === 'A' ? A : B;
        const elderOnLead = elderUntil[lead] > m;
        const zBase = behind === 'A' ? 'baseA' : 'baseB';
        const zAttBase = lead === 'A' ? 'baseB' : 'baseA';
        const lateRamp = clamp((m - 30) * 0.055, 0, 0.36);
        const baseClose = m < 26 ? 0.05 : 0.11;
        const pClose = m >= maxMin - 2 ? 1 : clamp(baseClose + Math.max(0, absP - 1200) / 24000 + (elderOnLead ? 0.28 : 0) + lateRamp, 0.04, 0.85);

        if (m >= nextCloseCooldown && rng() < pClose) {
          const res = execFight(m, zBase, {
            maxSize: 5, important: true, spread: elderOnLead ? 9.5 : 11.0,
            commandBonusA: lead === 'A' ? (1.4 + Math.min(3, absP / 3600) + (elderOnLead ? 2.5 : 0)) : 0,
            commandBonusB: lead === 'B' ? (1.4 + Math.min(3, absP / 3600) + (elderOnLead ? 2.5 : 0)) : 0,
            pentaChance: 0.2
          });
          if (res) {
            const attK = lead === 'A' ? res.killA : res.killB;
            const defK = lead === 'A' ? res.killB : res.killA;
            const margin = attK - defK;
            const canFinish = margin >= 1 || (margin === 0 && (elderOnLead || absP > 6800)) || m >= maxMin - 1;
            if (canFinish) {
              duration = m;
              winnerSide = lead;
              endPenta = res.penta ? res.pentaName : null;
              const endActorRole = res.pentaRole || res.topRole;
              const endActor = leadCtx.players[endActorRole];
              const finalText = endPenta
                ? `${leadCtx.team.name} 在决胜团中由 ${endPenta} 豪取五杀！一波推平对手基地水晶，拿下本局胜利！`
                : margin >= 1
                  ? `${leadCtx.team.name} 最后一波团战势不可挡，己方阵亡 ${defK} 人、击杀对手 ${attK} 人（${defK} 换 ${attK}）后直捣黄龙！${endActor.name} 的 ${picks[lead][endActorRole]} 点爆基地水晶！`
                  : `${leadCtx.team.name} 抓住兵线与大龙/龙魂窗口强势推进，攻破高地水晶终结比赛！${endActor.name} 的 ${picks[lead][endActorRole]} 完成最后一击。`;
              snapshot(duration, 'end', lead, finalText, true, zAttBase, endActor.name, picks[lead][endActorRole]);
              break;
            } else {
              // 防守成功：守方反推一波并拿到终结赏金，双方重新回到均势拉扯
              nextCloseCooldown = m + 2.2;
              goldDiff += (behind === 'A' ? 1 : -1) * Math.round(850 + Math.max(0, -margin) * 200);
              if (-margin >= 2) pushStructures(behind, m, 1, false);
              if (failedBaseDef < 2 && timeline.length < 24) {
                failedBaseDef += 1;
                const defActor = loserCtx.players[res.topRole] || loserCtx.players.JGL;
                snapshot(m, 'fight', behind, `${loserCtx.team.name} 在高地背水一战，己方阵亡 ${defK} 人换掉对手 ${attK} 人（${defK} 换 ${attK}）顽强守住基地！${defActor.name} 的 ${picks[behind][res.topRole]} 力挽狂澜，比赛悬念继续！`, true, zBase, defActor.name, picks[behind][res.topRole]);
              }
            }
          }
        }
      }
    }

    if (!winnerSide) {
      winnerSide = (goldDiff >= 0) ? 'A' : 'B';
      const maxTlMin = timeline.reduce((mx, e) => Math.max(mx, e.min), 0);
      duration = Math.max(maxTlMin + 1, maxMin);
      snapshot(duration, 'end', winnerSide, `${(winnerSide === 'A' ? A : B).team.name} 鏖战至终局一波推进拿下基地胜利！`, true, winnerSide === 'A' ? 'baseB' : 'baseA', (winnerSide === 'A' ? A : B).players.JGL.name, picks[winnerSide].JGL);
    }

    killsA = ROLES.reduce((s, r) => s + killsRole.A[r], 0);
    killsB = ROLES.reduce((s, r) => s + killsRole.B[r], 0);
    const lastItem = timeline[timeline.length - 1];


    const durationFinal = clamp(duration, 22, 49);
    const baseGold = 37000 + durationFinal * 615;
    const maxDiff = Math.round(baseGold * 0.33);
    const finalDiff = clamp(Math.round(goldDiff), -maxDiff, maxDiff);
    if (lastItem && lastItem.type === 'end') { lastItem.kA = killsA; lastItem.kB = killsB; lastItem.goldDiff = finalDiff; }
    const goldA = Math.round((baseGold + finalDiff) / 2), goldB = Math.round((baseGold - finalDiff) / 2);

    const lanes = ROLES.map((r) => {
      const g = Math.round(laneGold10[r] || 0);
      return { role: r, diff: round1((lanePowDiff10[r] || 0) * 1.8), gold: g, cs: Math.round(laneCs10[r] || 0), side: g >= 0 ? 'A' : 'B' };
    });

    function buildTeamStatsV2(ctx, side, teamKills, teamDeaths, teamGold, won) {
      const isWinSide = side === winnerSide;
      const rows = ROLES.map((r) => {
        const p = ctx.players[r];
        const ks = killsRole[side][r], ds = deathsRole[side][r], as = assistsRole[side][r];
        const gW = SIM_GOLD_W[r] * Math.max(0.35, 1 + (ks - ds) * 0.045 + ((laneGold10[r] || 0) / 2500));
        const partDmg = dmgAcc[side][r] || 0;
        const meanDmg = mean(Object.values(dmgAcc[side])) || 1;
        const dW = SIM_DAMAGE_W[r] * (0.55 + partDmg / meanDmg);
        return { role: r, p, ks, ds, as, gW, dW };
      });
      const goldShare = normalizeFloats(teamGold, rows.map((x) => x.gW), 0);
      const totalDmg = Math.round(durationFinal * (2900 + tempoKills * 600) * (0.92 + rng() * 0.16));
      const dmgShare = normalizeFloats(totalDmg, rows.map((x) => x.dW), 0);
      const enriched = rows.map((x, i) => {
        const p = x.p;
        const csBase = durationFinal * SIM_CS_RATE[x.role] * (0.94 + rng() * 0.12) + (laneCs10[x.role] || 0) * (1 - durationFinal / 80);
        const cs = Math.max(12, Math.round(csBase));
        const kp = teamKills > 0 ? (x.ks + x.as) / teamKills : 0;
        const dmgPct = dmgShare[i] / totalDmg;
        let rating = 5.65 + x.ks * 0.5 + x.as * 0.23 - x.ds * 0.41 + kp * 0.85
          + (dmgPct - 0.2) * 3.6 + (isWinSide ? 0.95 : -0.12) + (ctx.eff[x.role] - 72) * 0.018 + gauss(rng) * 0.32;
        if (x.role === 'SUP') rating += x.as * 0.06;
        rating = clamp(round1(rating), 4.2, 10.0);
        return {
          role: x.role, playerId: p.id, name: p.name, ovr: p.ovr, champ: picks[side][x.role],
          kills: x.ks, deaths: x.ds, assists: x.as, kda: round2((x.ks + x.as) / Math.max(1, x.ds)),
          gold: Math.round(goldShare[i]), cs, dmg: Math.round(dmgShare[i]), rating, side, kp: round1(kp)
        };
      });
      void teamDeaths; void won;
      const mvpRow = enriched.slice().sort((a, b) => b.rating - a.rating || b.kp - a.kp)[0];
      return { rows: enriched, mvpRow };
    }

    const statA = buildTeamStatsV2(A, 'A', killsA, killsB, goldA, winnerSide === 'A');
    const statB = buildTeamStatsV2(B, 'B', killsB, killsA, goldB, winnerSide === 'B');
    const winnerStat = winnerSide === 'A' ? statA : statB;
    const mvp = {
      side: winnerSide, playerId: winnerStat.mvpRow.playerId, name: winnerStat.mvpRow.name,
      role: winnerStat.mvpRow.role, champ: winnerStat.mvpRow.champ, line: `${winnerStat.mvpRow.kills}/${winnerStat.mvpRow.deaths}/${winnerStat.mvpRow.assists}`,
      rating: winnerStat.mvpRow.rating
    };

    const winKills = winnerSide === 'A' ? killsA : killsB, loseKills = winnerSide === 'A' ? killsB : killsA;
    const rawAdvantage = Math.abs(finalDiff) / 420 + Math.max(0, winKills - loseKills) * 0.62 + 1.1;
    const strength = round2((winnerSide === 'A' ? 1 : -1) * clamp(rawAdvantage, 0.8, 46));

    const result = {
      winnerSide,
      winnerId: winnerSide === 'A' ? A.teamId : B.teamId,
      loserId: winnerSide === 'A' ? B.teamId : A.teamId,
      duration: durationFinal,
      killsA, killsB, firstBloodSide: firstBloodSide || winnerSide,
      gold: { A: goldA, B: goldB }, goldDiff: finalDiff,
      dragons: { A: dragons.A, B: dragons.B },
      barons: { A: barons.A, B: barons.B },
      towers: { A: towersA, B: towersB },
      grubs: { A: grubs.A, B: grubs.B },
      elders: { A: elders.A, B: elders.B },
      souls: { A: soul === 'A' ? 1 : 0, B: soul === 'B' ? 1 : 0 },
      soulSide: soul || null,
      inhibitors: { A: curInhibDown('A'), B: curInhibDown('B') },
      teamfights: { A: tfWon.A, B: tfWon.B },
      lanes, picks,
      players: { A: statA.rows, B: statB.rows },
      mvp,
      timeline,
      strength,
      draft: { edge: round2((A.fit.overall - B.fit.overall) * 0.055), fitA: round1(A.fit.overall), fitB: round1(B.fit.overall) },
      comp: { fightA: round2(compFightA), fightB: round2(compFightB) },
      commands: [], commandPower: 0
    };
    Object.defineProperty(result, 'mapFrames', {
      value: buildMapFrames(result), enumerable: false, writable: true, configurable: true
    });
    return result;
  }

  /* ======================================================================
     7a+. Rust WASM 原生模拟内核桥接（原生优先，异常自动回退 simulateGameJS）
     - 输入/输出布局与 native/sim_core.rs 严格对应
     - Rust 负责纯数值模拟与结构化事件流；JS 负责英雄 BP、中文战报与地图帧
     ====================================================================== */
  let nativeEnabled = true;
  const nativeStats = { calls: 0, nativeGames: 0, fallbackGames: 0, batchRuns: 0, lastMs: 0, totalMs: 0 };
  const NATIVE_STYLE_CODE = { early: 0, scaling: 1, macro: 2, teamfight: 3 };
  const NATIVE_TRAIT_CODE = { commander: 1, clutch: 2, bigheart: 3, loner: 4, steady: 5 };
  const NATIVE_ZONE_KEYS = ['bot', 'mid', 'top', 'dragon', 'baron', 'baseA', 'baseB'];
  const NATIVE_LANE_KEYS = ['top', 'mid', 'bot'];
  const NATIVE_LANE_NAMES = ['上路', '中路', '下路'];

  function getNativeModule() {
    if (global && global.RiftSimNative) return global.RiftSimNative;
    if (global && global.window && global.window.RiftSimNative) return global.window.RiftSimNative;
    return null;
  }

  function setNativeEnabled(v) { nativeEnabled = !!v; }
  function nativeEngineInfo() {
    const mod = getNativeModule();
    return {
      available: !!(mod && mod.available),
      enabled: !!(nativeEnabled && mod && mod.available),
      backend: (mod && mod.available) ? (mod.backend || 'Rust WASM') : 'JavaScript',
      version: (mod && mod.version) || 0,
      wasmBytes: (mod && mod.wasmBytes) || 0,
      stats: Object.assign({}, nativeStats)
    };
  }

  // 把双方比赛上下文编码进 WASM 输入缓冲区（f64 数组，长度 1024）
  function buildNativeInput(ctxA, ctxB, rng, opts) {
    opts = opts || {};
    ROLES.forEach((r) => {
      if (!ctxA.players[r]) ctxA.players[r] = makeStandIn(r);
      if (!ctxB.players[r]) ctxB.players[r] = makeStandIn(r);
    });
    rng = rng || Math.random;
    const picks = opts.picks || pickChampPair(ctxA, ctxB, rng);
    const compA = opts.expectedComp ? expectedCompPhaseDelta(ctxA) : compPhaseDelta(ctxA, picks.A);
    const compB = opts.expectedComp ? expectedCompPhaseDelta(ctxB) : compPhaseDelta(ctxB, picks.B);
    const phaseA = { early: ctxA.phases.early + compA.early, mid: ctxA.phases.mid + compA.mid, late: ctxA.phases.late + compA.late };
    const phaseB = { early: ctxB.phases.early + compB.early, mid: ctxB.phases.mid + compB.mid, late: ctxB.phases.late + compB.late };
    if (STYLE_COUNTERS[ctxA.style.id] === ctxB.style.id) { phaseA.mid += 0.45; phaseA.late += 0.3; }
    if (STYLE_COUNTERS[ctxB.style.id] === ctxA.style.id) { phaseB.mid += 0.45; phaseB.late += 0.3; }
    const compFightA = compA.fight + ((STYLE_COUNTERS[ctxA.style.id] === ctxB.style.id) ? 0.18 : 0);
    const compFightB = compB.fight + ((STYLE_COUNTERS[ctxB.style.id] === ctxA.style.id) ? 0.18 : 0);

    const seedLo = (Math.floor(rng() * 4294967296)) >>> 0;
    const seedHi = (Math.floor(rng() * 4294967296)) >>> 0;
    const inp = new Float64Array(1024);
    inp[0] = getEra();
    inp[1] = opts.isPlayoff ? 1 : 0;
    inp[2] = seedLo; inp[3] = seedHi;
    inp[4] = NATIVE_STYLE_CODE[ctxA.style.id] != null ? NATIVE_STYLE_CODE[ctxA.style.id] : 4;
    inp[5] = NATIVE_STYLE_CODE[ctxB.style.id] != null ? NATIVE_STYLE_CODE[ctxB.style.id] : 4;
    inp[6] = ctxA.tempo.kills; inp[7] = ctxB.tempo.kills;
    inp[8] = ctxA.synergy; inp[9] = ctxB.synergy;
    inp[10] = ctxA.eff.JGL; inp[11] = ctxB.eff.JGL;
    const obA = ctxA.objectiveBias || { early: 0, dragon: 0, baron: 0 };
    const obB = ctxB.objectiveBias || { early: 0, dragon: 0, baron: 0 };
    inp[12] = obA.early; inp[13] = obA.dragon; inp[14] = obA.baron;
    inp[15] = obB.early; inp[16] = obB.dragon; inp[17] = obB.baron;
    inp[18] = ctxA.varianceFactor || 1; inp[19] = ctxB.varianceFactor || 1;
    inp[20] = phaseA.early; inp[21] = phaseA.mid; inp[22] = phaseA.late;
    inp[23] = phaseB.early; inp[24] = phaseB.mid; inp[25] = phaseB.late;
    inp[26] = compFightA; inp[27] = compFightB;
    inp[28] = clamp(((ctxA.varianceFactor || 1) + (ctxB.varianceFactor || 1)) / 2, 0.72, 1.4);
    inp[29] = (ctxA.tempo.kills + ctxB.tempo.kills) / 2;
    inp[40] = (ctxA.style && ctxA.style.snowball) || 1;
    inp[41] = (ctxB.style && ctxB.style.snowball) || 1;

    const formAdj = opts.formAdj || { A: {}, B: {} };
    ROLES.forEach((r, ri) => {
      inp[30 + ri] = (formAdj.A && formAdj.A[r]) || 0;
      inp[35 + ri] = (formAdj.B && formAdj.B[r]) || 0;
      [ctxA, ctxB].forEach((ctx, s) => {
        const p = ctx.players[r];
        const b = 64 + (s * 5 + ri) * 16;
        const roleCore = p.role === r ? p.ovr : calcRoleOvr(p.attrs, r);
        const anchor = ctx.rawRoleEff && ctx.rawRoleEff[r] != null ? ctx.rawRoleEff[r] : baseEffAtRole(p, r);
        const prE = ctx.phaseRole && ctx.phaseRole.early && ctx.phaseRole.early[r] != null
          ? ctx.phaseRole.early[r] : (anchor + 0.32 * (0.56 * p.attrs.lane + 0.44 * p.attrs.mech - roleCore));
        const prM = ctx.phaseRole && ctx.phaseRole.mid && ctx.phaseRole.mid[r] != null
          ? ctx.phaseRole.mid[r] : (anchor + 0.32 * (0.55 * p.attrs.fight + 0.45 * p.attrs.macro - roleCore));
        const prL = ctx.phaseRole && ctx.phaseRole.late && ctx.phaseRole.late[r] != null
          ? ctx.phaseRole.late[r] : (anchor + 0.32 * (0.62 * p.attrs.fight + 0.38 * p.attrs.macro - roleCore));
        inp[b] = prE; inp[b + 1] = prM; inp[b + 2] = prL;
        inp[b + 3] = p.attrs.consistency; inp[b + 4] = p.attrs.fight; inp[b + 5] = p.attrs.mech;
        inp[b + 6] = NATIVE_TRAIT_CODE[p.trait] || 0;
        inp[b + 7] = (ctx.eff && ctx.eff[r] != null) ? ctx.eff[r] : p.ovr;
      });
    });
    return { inp, picks, compFightA, compFightB };
  }

  // 把 Rust 输出的 20 元素结构化事件翻译为完整中文战报条目
  function formatNativeEvent(e, ctxA, ctxB, picks) {
    const typeCode = e[1] | 0, sideCode = e[2] | 0;
    const side = sideCode === 1 ? 'A' : sideCode === 2 ? 'B' : null;
    const zone = NATIVE_ZONE_KEYS[e[3] | 0] || 'mid';
    const tm = side === 'A' ? ctxA : side === 'B' ? ctxB : ctxA;
    const jglP = tm.players.JGL, topP = tm.players.TOP;
    const jglChamp = (picks[side] && picks[side].JGL) || '', jglName = jglP ? jglP.name : '';
    const rKey = ROLES[e[14] | 0] || 'JGL';
    const fP = tm.players[rKey] || jglP;
    const actor = fP ? fP.name : '', champ = (picks[side] && picks[side][rKey]) || '';
    const kA = e[4], kB = e[5], gd = Math.round(e[6]);
    const dA = e[7], dB = e[8], bA = e[9], bB = e[10], tA = e[11], tB = e[12];
    const important = !!e[13], aux1 = e[15], aux2 = e[16], flag = e[17] | 0;
    const laneName = NATIVE_LANE_NAMES[e[18] | 0] || '中路';
    const nm = tm.team.name;
    let type = 'fight', text = '';

    if (typeCode === 2) {
      type = 'firstblood';
      const zName = zone === 'bot' ? '下路河道' : zone === 'top' ? '上路' : '中路';
      text = `${zName}爆发前期交锋，${actor} 的 ${champ} 拿下一血！${nm} 本波交锋己方阵亡 ${aux1} 人、击杀 ${aux2} 人（${aux1} 换 ${aux2}），占得先机。`;
    } else if (typeCode === 5) {
      type = 'elder';
      text = flag === 1
        ? `${nm} 在远古龙坑团战中打出 ${aux1} 换 ${aux2} 并控下远古巨龙！${jglName} 的 ${jglChamp} 惩戒稳稳落袋，斩杀之力将终结比赛。`
        : `${nm} 顶住龙坑混战压力收下远古巨龙！${jglName} 的 ${jglChamp} 控下斩杀增益，吹响反攻号角。`;
    } else if (typeCode === 3) {
      type = 'objective';
      const myDragons = side === 'A' ? dA : dB;
      if (flag === 1) {
        text = `龙魂决战分出高下！${nm} ${aux1 + aux2 > 0 ? `在龙坑团战中打出 ${aux1} 换 ${aux2} 后` : ''}成功拿下龙魂！${jglName} 的 ${jglChamp} 节奏封神，队伍获得永久龙魂增益。`;
      } else if (flag === 2) {
        text = `龙坑拼惩戒！${nm} 虽然正面交锋不占优，但 ${jglName} 的 ${jglChamp} 关键下坑抢走了小龙！（小龙 ${dA}:${dB}）`;
      } else if (flag === 3) {
        text = `${nm} 赢下小龙坑拉扯战（己方阵亡 ${aux1} 人、击杀对手 ${aux2} 人），顺势收下第 ${myDragons} 条小龙（当前 ${dA}:${dB}）。`;
      } else if (flag === 4) {
        text = `小龙坑一番混战互有伤亡，${nm} 在局势拉扯中收下第 ${myDragons} 条小龙（当前小龙 ${dA}:${dB}）。`;
      } else {
        text = `${nm} 卡好刷新时间稳稳收下小龙，${jglName} 的 ${jglChamp} 控龙节奏出色（当前 ${dA}:${dB}）。`;
      }
    } else if (typeCode === 12) {
      type = 'objective';
      text = `${nm} 控住上半区河道，拿下${flag === 1 ? '第二轮' : '首轮'}虚空巢虫（本局累计 ${aux1} 层），${jglName} 的 ${jglChamp} 节奏压制对手。`;
    } else if (typeCode === 4) {
      type = 'herald';
      if (flag === 0) text = `${nm} 拿下峡谷先锋并部署推进，${jglName} 的 ${jglChamp} 放先锋撞掉${laneName}一塔（推塔 ${tA}:${tB}）。`;
      else text = `${nm} 拿下第二条峡谷先锋并抱团推进，${aux1 ? '撞掉' + laneName + '防御塔' : '压缩对手守塔空间'}（推塔 ${tA}:${tB}）。`;
    } else if (typeCode === 7) {
      type = 'baron';
      if (flag === 1) text = `惊天逆转！${nm} 打野 ${jglName}（${jglChamp}）在队友倒下后拼惩戒抢下纳什男爵！全场沸腾！`;
      else if (flag === 2) text = `大龙团决战！${nm} 打出 ${aux1} 换 ${aux2}（己方阵亡在前）后拿下纳什男爵，${jglName} 的 ${jglChamp} 掌控龙坑！`;
      else if (flag === 3) text = `大龙坑混战互有得失，${nm} 抢占时机收下纳什男爵，${jglName} 的 ${jglChamp} 控下男爵 buff！`;
      else text = `${nm} 抓住对手回城间隙果断 RUSH 大龙，${jglName} 的 ${jglChamp} 稳稳收下男爵 buff！`;
    } else if (typeCode === 8) {
      type = 'inhibitor';
      text = flag === 1
        ? `${nm} 携大龙 buff 攻破${laneName}高地水晶！超级兵线开始给对手施压。`
        : `${nm} 打赢团战后兵临城下，一波拆掉${laneName}高地水晶！`;
    } else if (typeCode === 10) {
      type = 'tower';
      text = `${nm} 利用击杀优势抱团推进，拔掉${laneName}防御塔（推塔 ${tA}:${tB}）。`;
    } else if (typeCode === 11) {
      type = 'end';
      if (flag === 1) text = `${nm} 在决胜团中由 ${actor} 豪取五杀！一波推平对手基地水晶，拿下本局胜利！`;
      else if (flag === 2) text = `${nm} 最后一波团战势不可挡，己方阵亡 ${aux1} 人、击杀对手 ${aux2} 人（${aux1} 换 ${aux2}）后直捣黄龙！${actor} 的 ${champ} 点爆基地水晶！`;
      else if (flag === 3) text = `${nm} 抓住兵线与大龙/龙魂窗口强势推进，攻破高地水晶终结比赛！${actor} 的 ${champ} 完成最后一击。`;
      else text = `${nm} 鏖战至终局一波推进拿下基地胜利！`;
    } else {
      const zlMap = { 1: '中路', 0: '下路河道', 3: '龙坑河道', 2: '上半区野区' };
      const zoneLabel = zlMap[e[3] | 0] || '中路';
      if (flag === 1 || typeCode === 9) {
        type = 'penta';
        text = `${nm}在${zoneLabel}团战彻底打崩对手！${actor} 的 ${champ} 豪取五杀（PENTA KILL），全场沸腾！`;
      } else if (flag === 9) {
        text = `${nm} 在高地背水一战，己方阵亡 ${aux1} 人换掉对手 ${aux2} 人（${aux1} 换 ${aux2}）顽强守住基地！${actor} 的 ${champ} 力挽狂澜，比赛悬念继续！`;
      } else if (flag === 2) text = `${nm} 在${zoneLabel}打出一波 0 换 5 完美团灭！${actor} 的 ${champ} 输出拉满，对手五人全部倒下！`;
      else if (flag === 3) text = `${nm} 在${zoneLabel}发起致命团战，打出 ${aux1} 换 5 团灭对手！${actor} 的 ${champ} 收割战场。`;
      else if (flag === 4) text = `${nm} ${zoneLabel}配合默契，零阵亡打出 0 换 ${aux2}！${actor} 的 ${champ} 追杀到底。`;
      else if (flag === 5) text = `${actor} 的 ${champ} 在${zoneLabel}抓到关键破绽，${nm} 零阵亡收下人头（0 换 ${aux2}）。`;
      else if (flag === 6) text = `${zoneLabel}双方爆发正面碰撞，人头一换一十分惨烈（${aux1} 换 ${aux2}），${nm} 随后占住场面主动，${actor} 的 ${champ} 表现活跃。`;
      else if (flag === 7) text = `${nm} 在${zoneLabel}团战打出 ${aux1} 换 ${aux2}！${actor} 的 ${champ} 挺身而出，帮助队伍赢下这波交锋。`;
      else text = `${zoneLabel}双方混战惨烈，${nm} 付出 ${aux1} 人代价换掉对手 ${aux2} 人并抢下场上主动权，${actor} 的 ${champ} 关键发挥。`;
    }
    void topP;
    return {
      min: e[0], type, side, text, kA, kB, goldDiff: gd,
      dA, dB, bA, bB, tA, tB, important, zone, actor: actor || '', champ: champ || ''
    };
  }

  function simulateGameNative(ctxA, ctxB, rng, opts) {
    const N = getNativeModule();
    opts = opts || {};
    const t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    const { inp, picks, compFightA, compFightB } = buildNativeInput(ctxA, ctxB, rng, opts);
    const out = N.simulateGame(inp);
    const winnerSide = out[0] === 0 ? 'A' : 'B';
    const durationFinal = out[1], killsA = out[2], killsB = out[3];
    const finalDiff = out[4], goldA = out[5], goldB = out[6];
    const soulSide = out[18] === 1 ? 'A' : out[18] === 2 ? 'B' : null;

    const lanes = ROLES.map((r, ri) => {
      const b = 32 + ri * 12;
      const g = out[b + 3];
      return { role: r, diff: out[b + 5], gold: g, cs: out[b + 4], side: g >= 0 ? 'A' : 'B' };
    });

    function buildRows(ctx, side) {
      const rows = ROLES.map((r, ri) => {
        const b = 32 + (side === 'A' ? ri : 5 + ri) * 12;
        const p = ctx.players[r];
        const ks = out[b], ds = out[b + 1], as = out[b + 2];
        return {
          role: r, playerId: p.id, name: p.name, ovr: p.ovr, champ: picks[side][r],
          kills: ks, deaths: ds, assists: as, kda: round2((ks + as) / Math.max(1, ds)),
          gold: out[b + 8], cs: out[b + 7], dmg: out[b + 6], rating: out[b + 9], side, kp: out[b + 10]
        };
      });
      const mvpRow = rows.slice().sort((a, b) => b.rating - a.rating || b.kp - a.kp)[0];
      return { rows, mvpRow };
    }
    const statA = buildRows(ctxA, 'A'), statB = buildRows(ctxB, 'B');
    const winnerStat = winnerSide === 'A' ? statA : statB;
    const mvp = {
      side: winnerSide, playerId: winnerStat.mvpRow.playerId, name: winnerStat.mvpRow.name,
      role: winnerStat.mvpRow.role, champ: winnerStat.mvpRow.champ,
      line: `${winnerStat.mvpRow.kills}/${winnerStat.mvpRow.deaths}/${winnerStat.mvpRow.assists}`,
      rating: winnerStat.mvpRow.rating
    };

    const timeline = [];
    const evCount = Math.min(48, out[24] | 0);
    for (let i = 0; i < evCount; i++) {
      const base = 160 + i * 20;
      timeline.push(formatNativeEvent(out.subarray(base, base + 20), ctxA, ctxB, picks));
    }

    const fitA = (ctxA.fit && ctxA.fit.overall != null) ? ctxA.fit.overall : 50;
    const fitB = (ctxB.fit && ctxB.fit.overall != null) ? ctxB.fit.overall : 50;
    const result = {
      winnerSide,
      winnerId: winnerSide === 'A' ? ctxA.teamId : ctxB.teamId,
      loserId: winnerSide === 'A' ? ctxB.teamId : ctxA.teamId,
      duration: durationFinal,
      killsA, killsB, firstBloodSide: out[7] === 1 ? 'A' : out[7] === 2 ? 'B' : winnerSide,
      gold: { A: goldA, B: goldB }, goldDiff: finalDiff,
      dragons: { A: out[8], B: out[9] },
      barons: { A: out[10], B: out[11] },
      towers: { A: out[12], B: out[13] },
      grubs: { A: out[14], B: out[15] },
      elders: { A: out[16], B: out[17] },
      souls: { A: soulSide === 'A' ? 1 : 0, B: soulSide === 'B' ? 1 : 0 },
      soulSide,
      inhibitors: { A: out[19], B: out[20] },
      teamfights: { A: out[21], B: out[22] },
      lanes, picks,
      players: { A: statA.rows, B: statB.rows },
      mvp, timeline,
      strength: out[23],
      draft: { edge: round2((fitA - fitB) * 0.055), fitA: round1(fitA), fitB: round1(fitB) },
      comp: { fightA: round2(compFightA), fightB: round2(compFightB) },
      commands: [], commandPower: 0
    };
    Object.defineProperty(result, 'mapFrames', {
      value: buildMapFrames(result), enumerable: false, writable: true, configurable: true
    });
    Object.defineProperty(result, 'engineBackend', { value: 'native', enumerable: false, configurable: true });
    nativeStats.nativeGames += 1;
    const dt = ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - t0;
    nativeStats.lastMs = dt; nativeStats.totalMs += dt;
    return result;
  }

  function simulateGame(ctxA, ctxB, rng, opts) {
    nativeStats.calls += 1;
    const N = getNativeModule();
    if (nativeEnabled && N && N.available) {
      try {
        return simulateGameNative(ctxA, ctxB, rng, opts);
      } catch (err) {
        nativeStats.fallbackGames += 1;
        if (!nativeStats.lastError) nativeStats.lastError = String((err && err.message) || err);
      }
    } else {
      nativeStats.fallbackGames += 1;
    }
    return simulateGameJS(ctxA, ctxB, rng, opts);
  }

  // 单配置批量系列赛蒙特卡洛：优先走 Rust simulate_batch，无 WASM 时用 JS 系列赛回退
  function simulateBatchMonteCarlo(ctxA, ctxB, options) {
    options = options || {};
    const n = clamp(Math.round(options.n || 2000), 50, 20000);
    const bestOf = options.bestOf || 3;
    const N = getNativeModule();
    const t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    if (nativeEnabled && N && N.available && typeof N.simulateBatch === 'function') {
      const { inp } = buildNativeInput(ctxA, ctxB, options.rng || Math.random, { isPlayoff: !!options.isPlayoff, expectedComp: true });
      const seedLo = (Math.floor(Math.random() * 4294967296)) >>> 0;
      const seedHi = (Math.floor(Math.random() * 4294967296)) >>> 0;
      const a = N.simulateBatch(inp, n, bestOf, seedLo, seedHi);
      const ms = ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - t0;
      nativeStats.batchRuns += 1;
      return shapeBatchResult(a, n, bestOf, ms, true);
    }
    // JS 回退（自动降采样保证浏览器流畅）
    const effN = Math.min(n, 200);
    let winsA = 0, gamesSum = 0, durSum = 0, killsASum = 0, killsBSum = 0;
    const scores = {};
    const labels = scoreLabelsForBestOf(bestOf);
    labels.forEach((l) => { scores[l] = 0; });
    // 直接用单局接口做无 state 依赖的系列赛回退
    for (let i = 0; i < effN; i++) {
      let wa = 0, wb = 0, formAdj = { A: {}, B: {} };
      ROLES.forEach((r) => { formAdj.A[r] = 0; formAdj.B[r] = 0; });
      while (wa < (bestOf >> 1) + 1 && wb < (bestOf >> 1) + 1) {
        const g = simulateGameJS(ctxA, ctxB, Math.random, { isPlayoff: !!options.isPlayoff, formAdj });
        if (g.winnerSide === 'A') wa++; else wb++;
        gamesSum++; durSum += g.duration; killsASum += g.killsA; killsBSum += g.killsB;
        ROLES.forEach((r) => {
          const rowA = g.players.A.find((x) => x.role === r), rowB = g.players.B.find((x) => x.role === r);
          formAdj.A[r] = clamp(((rowA ? rowA.rating : 6.6) - 6.6) * 0.42 + (formAdj.A[r] || 0) * 0.3, -1.4, 1.4);
          formAdj.B[r] = clamp(((rowB ? rowB.rating : 6.6) - 6.6) * 0.42 + (formAdj.B[r] || 0) * 0.3, -1.4, 1.4);
        });
      }
      if (wa > wb) winsA++;
      const key = seriesLabel(wa, wb, bestOf);
      if (scores[key] != null) scores[key] += 1;
    }
    const ms = ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - t0;
    const fake = new Float64Array(48);
    fake[2] = winsA; fake[3] = effN - winsA; fake[13] = gamesSum; fake[12] = durSum;
    fake[14] = killsASum; fake[15] = killsBSum;
    const out = shapeBatchResult(fake, effN, bestOf, ms, false);
    out.scores = {};
    Object.keys(scores).forEach((k) => { out.scores[k] = scores[k] / effN; });
    out.effN = effN;
    return out;
  }

  function seriesLabel(wa, wb, bestOf) {
    if (bestOf === 1) return wa > wb ? '1:0' : '0:1';
    if (bestOf === 3) return wa === 2 ? (wb === 0 ? '2:0' : '2:1') : (wb === 0 ? '0:2' : '1:2');
    if (wa === 3) return wb === 0 ? '3:0' : wb === 1 ? '3:1' : '3:2';
    return wb === 0 ? '0:3' : wb === 1 ? '1:3' : '2:3';
  }

  function scoreLabelsForBestOf(bestOf) {
    if (bestOf === 1) return ['1:0', '0:1'];
    if (bestOf === 3) return ['2:0', '2:1', '1:2', '0:2'];
    return ['3:0', '3:1', '3:2', '2:3', '1:3', '0:3'];
  }

  function shapeBatchResult(a, n, bestOf, ms, nativeUsed) {
    const labels = scoreLabelsForBestOf(bestOf);
    let idxMap;
    if (bestOf === 1) idxMap = [2, 3];
    else if (bestOf === 3) idxMap = [6, 7, 10, 9];
    else idxMap = [6, 7, 8, 11, 10, 9];
    const scores = {};
    labels.forEach((l, i) => { scores[l] = (a[idxMap[i]] || 0) / n; });
    const gPlayed = a[13] || 1;
    const avgDur = a[12] / gPlayed;
    const varDur = Math.max(0, a[33] / gPlayed - avgDur * avgDur);
    const buckets = [0, 1, 2, 3, 4].map((i) => (a[28 + i] || 0) / gPlayed);
    return {
      n, bestOf, native: nativeUsed, ms: round1(ms), effN: n,
      winsA: a[2] || 0, winsB: a[3] || 0, winRateA: (a[2] || 0) / n, winRateB: (a[3] || 0) / n,
      scores,
      avgDuration: round1(avgDur), stdDuration: round1(Math.sqrt(varDur)),
      avgGames: round2(gPlayed / n),
      durBuckets: buckets,
      avgKillsA: round1((a[14] || 0) / gPlayed), avgKillsB: round1((a[15] || 0) / gPlayed),
      avgTowersA: round1((a[16] || 0) / gPlayed), avgTowersB: round1((a[17] || 0) / gPlayed),
      avgDragonsA: round2((a[18] || 0) / gPlayed), avgDragonsB: round2((a[19] || 0) / gPlayed),
      avgBaronsA: round2((a[20] || 0) / gPlayed), avgBaronsB: round2((a[21] || 0) / gPlayed),
      firstBloodRateA: round1(((a[22] || 0) / gPlayed) * 100),
      soulGameRate: round1(((a[26] || 0) / gPlayed) * 100),
      pentaPer100: round2(((a[24] || 0) / gPlayed) * 100)
    };
  }

  // 实战推演实验室：对比我方多套战术风格对阵指定对手的蒙特卡洛胜率与资源指标
  function simulateTacticalLab(state, oppId, options) {
    options = options || {};
    const bestOf = options.bestOf || 3;
    const n = clamp(Math.round(options.n || 2000), 50, 20000);
    const styleIds = options.styleIds || ['balanced', 'early', 'scaling', 'macro', 'teamfight'];
    const isPlayoff = options.isPlayoff != null ? !!options.isPlayoff : bestOf > 3;
    const results = [];
    let totalMs = 0;
    styleIds.forEach((sid) => {
      const tactics = Object.assign({}, state.tactics || {}, { style: sid });
      const ctxA = getTeamMatchContext(state, state.clubId, { tactics, isPlayoff });
      const ctxB = getTeamMatchContext(state, oppId, { isPlayoff });
      const r = simulateBatchMonteCarlo(ctxA, ctxB, { n, bestOf, isPlayoff });
      totalMs += r.ms || 0;
      results.push(Object.assign({ styleId: sid, styleName: (STYLES[sid] || STYLES.balanced).name }, r));
    });
    const preview = getMatchPreview(state, state.clubId, oppId, bestOf, { ctxA: { isPlayoff } });
    let best = results[0];
    results.forEach((r) => { if (r.winRateA > best.winRateA + 1e-9) best = r; });
    return {
      oppId, oppName: getTeam(oppId).name, userId: state.clubId, userName: getTeam(state.clubId).name,
      bestOf, n, isPlayoff, native: results.some((r) => r.native), ms: round1(totalMs),
      currentStyleId: (state.tactics && state.tactics.style) || 'balanced',
      modelPGame: preview.pGame, modelPSeries: preview.pSeries,
      oppPower: round1(getTeamMatchContext(state, oppId, { isPlayoff }).overallPower),
      userPower: round1(getTeamMatchContext(state, state.clubId, { isPlayoff }).overallPower),
      bestStyleId: best ? best.styleId : 'balanced',
      styles: results
    };
  }

  function normalizeFloats(total, weights, decimals) {
    const sumW = sum(weights);
    const out = weights.map((w) => (total * w) / sumW);
    let remain = total - sum(out.map((x) => Math.round(x * Math.pow(10, decimals)) / Math.pow(10, decimals)));
    out[0] += remain;
    return out.map((x) => round2(x));
  }

  // 阵容缺位兜底：极端伤病/名单状态下自动以低属性替补补齐位置，防止比赛模拟崩溃
  function makeStandIn(role) {
    const p = generatePlayer(Math.random, { role, targetOvr: 50, age: 20, teamId: null, used: new Set(), isStarter: false });
    p.name = '替补·' + ROLE_META[role].name;
    p.form = 50; p.morale = 50; p.stamina = 78; p.injuryWeeks = 0;
    return p;
  }

  /* ======================================================================
     7b. 实时战术地图：把比赛时间轴转成逐帧动态
     ====================================================================== */
  const MAP_STEP = 0.25;
  const LANE_PATH = {
    TOP: [[0.10, 0.90], [0.10, 0.13], [0.88, 0.10]],
    MID: [[0.10, 0.90], [0.90, 0.10]],
    BOT: [[0.10, 0.90], [0.89, 0.90], [0.89, 0.10]],
    JGL: [[0.10, 0.90], [0.30, 0.72], [0.50, 0.50], [0.70, 0.28], [0.90, 0.10]],
    SUP: [[0.10, 0.90], [0.45, 0.88], [0.86, 0.74]]
  };
  function pathPoint(role, t) {
    const path = LANE_PATH[role] || LANE_PATH.MID;
    t = clamp(t, 0, 1);
    const segs = [];
    let total = 0;
    for (let i = 1; i < path.length; i++) {
      const d = Math.hypot(path[i][0] - path[i-1][0], path[i][1] - path[i-1][1]);
      segs.push(d); total += d;
    }
    let want = t * total;
    for (let i = 0; i < segs.length; i++) {
      if (want <= segs[i] || i === segs.length - 1) {
        const k = segs[i] ? clamp(want / segs[i], 0, 1) : 0;
        return { x: path[i][0] + (path[i+1][0] - path[i][0]) * k, y: path[i][1] + (path[i+1][1] - path[i][1]) * k };
      }
      want -= segs[i];
    }
    const last = path[path.length - 1];
    return { x: last[0], y: last[1] };
  }
  function zonePos(zone) {
    const z = MAP_ZONES[zone] || MAP_ZONES.mid;
    return { x: z.x, y: z.y };
  }
  function buildMapFrames(game) {
    const duration = game.duration || 36;
    const tl = (game.timeline || []).slice().sort((a, b) => a.min - b.min);
    const frames = [];
    const towerTotal = ((game.towers && game.towers.A) || 0) + ((game.towers && game.towers.B) || 0);
    const n = Math.ceil(duration / MAP_STEP);
    for (let i = 0; i <= n; i++) {
      const min = Math.min(duration, i * MAP_STEP);
      let ev = null;
      for (let k = 0; k < tl.length; k++) { if (tl[k].min <= min) ev = tl[k]; else break; }
      const gd = ev ? ev.goldDiff : 0;
      const lead = clamp(gd / 9000, -0.28, 0.28);
      const progress = clamp(min / duration, 0, 1);
      const units = [];
      ROLES.forEach((r, ri) => {
        ['A', 'B'].forEach((side) => {
          const baseT = side === 'A'
            ? clamp(0.16 + progress * 0.62 + lead + (ri - 2) * 0.012, 0.05, 0.95)
            : clamp(0.84 - progress * 0.62 + lead - (ri - 2) * 0.012, 0.05, 0.95);
          let pt = pathPoint(r, baseT);
          if (ev) {
            const dt = min - ev.min;
            if (dt >= 0 && dt < 2.4) {
              const zp = zonePos(ev.zone);
              const pull = (ev.type === 'fight' || ev.type === 'baron' || ev.type === 'command' ? 0.62 : 0.34) * (1 - dt / 2.4);
              pt = { x: pt.x + (zp.x - pt.x) * pull, y: pt.y + (zp.y - pt.y) * pull };
            }
          }
          const w = Math.sin(min * 1.7 + ri * 1.9 + (side === 'A' ? 0 : 2.3));
          pt = {
            x: clamp(pt.x + w * 0.012, 0.02, 0.98),
            y: clamp(pt.y + Math.cos(min * 1.5 + ri * 2.1) * 0.012, 0.02, 0.98)
          };
          units.push({ x: round2(pt.x), y: round2(pt.y), side, role: r });
        });
      });
      frames.push({
        min: round2(min), goldDiff: Math.round(gd),
        kA: ev ? ev.kA : 0, kB: ev ? ev.kB : 0, units,
        towerFallen: Math.round(towerTotal * clamp((min - 10) / (duration - 10), 0, 1)),
        zone: ev ? ev.zone : 'mid', evType: ev ? ev.type : null, evSide: ev ? ev.side : null
      });
    }
    const pulses = tl.filter((e) => e.type !== 'end').map((e) => ({
      min: e.min, zone: e.zone, side: e.side, type: e.type, important: !!e.important, text: e.text
    }));
    return { step: MAP_STEP, duration, frames, pulses, zones: MAP_ZONES };
  }

  /* ======================================================================
     7c. 临场指挥：直播中的可选项，真正影响赛果且保持系列赛一致
     ====================================================================== */
  /* ======================================================================
     7b-2. v1.2 现场气势 / Bo5 心理层 / 赛后采访 / 局间换人
     ====================================================================== */
  function teamAvgConsistency(state, teamId) {
    const roster = teamId === state.clubId ? getUserRoster(state) : getRoster(state, teamId);
    const starters = (roster || []).filter((p) => p && numOr(p.injuryWeeks, 0) === 0);
    if (!starters.length) return 68;
    return clamp(mean(starters.map((p) => numOr(p.attrs && p.attrs.consistency, 68)
      + (p.trait === 'steady' ? 8 : 0) + (p.trait === 'bigheart' ? 4 : 0) + (p.trait === 'commander' ? 2 : 0))), 30, 100);
  }
  // 每局结束按击杀/经济/资源/推塔差更新 series.momentum（衰减 0.6，夹逼 ±100）
  function computeSeriesMomentum(game, series, state) {
    if (!game || !series) return { deltaA: 0, deltaB: 0, a: 0, b: 0 };
    const winSign = game.winnerSide === 'A' ? 1 : -1;
    const kills = (numOr(game.killsA, 0) - numOr(game.killsB, 0)) * 1.2;
    const gold = (numOr(game.goldDiff, 0) / 1000) * 0.8;
    const dA = game.dragons ? numOr(game.dragons.A, 0) : numOr(game.dA, 0);
    const dB = game.dragons ? numOr(game.dragons.B, 0) : numOr(game.dB, 0);
    const bA = game.barons ? numOr(game.barons.A, 0) : numOr(game.bA, 0);
    const bB = game.barons ? numOr(game.barons.B, 0) : numOr(game.bB, 0);
    const tA = game.towers ? numOr(game.towers.A, 0) : numOr(game.tA, 0);
    const tB = game.towers ? numOr(game.towers.B, 0) : numOr(game.tB, 0);
    const raw = kills + gold + ((dA - dB) + (bA - bB)) * 3 + (tA - tB) * 1.5;
    const adv = Math.abs(clamp(raw, -80, 80)) * winSign;
    const deltaA = adv, deltaB = -adv;
    const a = clamp(round1(((series.momentum && series.momentum.A) || 0) * 0.6 + deltaA), -100, 100);
    const b = clamp(round1(((series.momentum && series.momentum.B) || 0) * 0.6 + deltaB), -100, 100);
    if (series.momentum) { series.momentum.A = a; series.momentum.B = b; }
    return { deltaA, deltaB, a, b };
  }
  // 单侧注入：phaseDelta / formAdjDelta 硬夹逼 ±1.2，主场加成与 0-2 背水一战同源
  function computeMomentumInjection(series, side, state) {
    const mom = (series && series.momentum && series.momentum[side]) || 0;
    const teamId = side === 'A' ? series.homeId : series.awayId;
    const isHomeSide = !!(series.isPlayoff && series.homeBonusTeam && series.homeBonusTeam === teamId);
    const homeFanBonus = isHomeSide && state
      ? clamp(numOr(state.fanbase, 0) / 20 + numOr(state.operations && state.operations.publicSentiment, 50) / 80, 0, 12)
      : 0;
    const myWins = side === 'A' ? numOr(series.homeWinsBefore, numOr(series.homeWins, 0)) : numOr(series.awayWinsBefore, numOr(series.awayWins, 0));
    const foeWins = side === 'A' ? numOr(series.awayWinsBefore, numOr(series.awayWins, 0)) : numOr(series.homeWinsBefore, numOr(series.homeWins, 0));
    const down02 = numOr(series.bestOf, 3) >= 5 && myWins === 0 && foeWins >= 2;
    const otherDown02 = numOr(series.bestOf, 3) >= 5 && foeWins === 0 && myWins >= 2;
    const avgCons = state ? teamAvgConsistency(state, teamId) : 68;
    const backdropBonus = down02 ? clamp(0.8 * (avgCons / 100), 0, 0.8) : 0;
    const phaseDelta = clamp(round2(mom / 100 * 0.6 + homeFanBonus / 20 + backdropBonus), -1.2, 1.2);
    const formAdjDelta = clamp(round2(phaseDelta * 0.5), -1.2, 1.2);
    return {
      phaseDelta, formAdjDelta, homeFanBonus, backdropBonus, down02,
      varianceFactorMul: otherDown02 ? 0.94 : 1
    };
  }
  // simulateSeries 与 resumeSeries 的唯一注入口径：同构作用于 JS / WASM ctx
  function buildSeriesGameContexts(series, state) {
    const baseA = (series._ctx && series._ctx.home) || (state ? getTeamMatchContext(state, series.homeId, { isPlayoff: !!series.isPlayoff }) : null);
    const baseB = (series._ctx && series._ctx.away) || (state ? getTeamMatchContext(state, series.awayId, { isPlayoff: !!series.isPlayoff }) : null);
    const injA = baseA ? computeMomentumInjection(series, 'A', state) : { phaseDelta: 0, formAdjDelta: 0, varianceFactorMul: 1 };
    const injB = baseB ? computeMomentumInjection(series, 'B', state) : { phaseDelta: 0, formAdjDelta: 0, varianceFactorMul: 1 };
    const withInj = (ctx, inj) => {
      if (!ctx) return ctx;
      return Object.assign({}, ctx, {
        phases: {
          early: ctx.phases.early + inj.phaseDelta,
          mid: ctx.phases.mid + inj.phaseDelta,
          late: ctx.phases.late + inj.phaseDelta
        },
        varianceFactor: clamp(numOr(ctx.varianceFactor, 1) * inj.varianceFactorMul, 0.72, 1.4)
      });
    };
    return {
      ctxA: withInj(baseA, injA), ctxB: withInj(baseB, injB),
      phaseDelta: { A: injA.phaseDelta, B: injB.phaseDelta },
      formAdjDelta: { A: injA.formAdjDelta, B: injB.formAdjDelta },
      injA, injB
    };
  }
  // 赛后采访三选一：舆论 + 董事会 + 粉丝 + 士气，1–2 周后舆论回访
  function applyInterview(state, choiceId, rng) {
    rng = rng || Math.random;
    const op = ensureOperations(state);
    if ((op.interviewCooldownWeeks || 0) > 0) return { ok: false, message: '本周刚完成赛后采访，请下周再安排' };
    const ch = (INTERVIEW_CHOICES || []).find((x) => x.id === choiceId);
    if (!ch) return { ok: false, message: '采访表态无效' };
    op.pendingInterview = null;
    op.interviewCooldownWeeks = 2;
    const chips = [];
    adjustSentiment(state, ch.sentiment, '赛后采访·' + ch.name, rng);
    applyEffects(state, { board: ch.board, fanbase: ch.fan, moraleAll: ch.morale }, null, chips);
    chips.push({ label: '舆论口碑', text: '+' + ch.sentiment, tone: 'good' });
    op.interviewFollowup = {
      week: (state.week || 0) + 1 + Math.floor(rng() * 2),
      season: state.season,
      choice: ch.id,
      delta: ch.id === 'review' ? 1 : 2
    };
    addNews(state, 'club', ch.news);
    return {
      ok: true,
      effects: { sentiment: ch.sentiment, board: ch.board, fanbase: ch.fan, moraleAll: ch.morale },
      text: ch.news, chips
    };
  }
  // Bo5 局间换人：同步 _ctx 与 lineups，重算后续局保证 K/D/A 归属无错乱
  function substitutePlayer(state, series, role, pid, rng) {
    rng = rng || Math.random;
    if (!state || !series || !series._ctx) return { ok: false, message: '当前系列赛不支持换人' };
    if (ROLES.indexOf(role) < 0) return { ok: false, message: '位置无效' };
    const side = series.homeId === state.clubId ? 'home' : series.awayId === state.clubId ? 'away' : null;
    if (!side) return { ok: false, message: '本场没有你的队伍' };
    const roster = getUserRoster(state);
    const p = roster.find((x) => x.id === pid);
    if (!p) return { ok: false, message: '该选手不在大名单中' };
    if (numOr(p.injuryWeeks, 0) > 0) return { ok: false, message: `${p.name} 仍在伤病恢复期，无法上场` };
    const lineup = Object.assign({}, series.lineups && series.lineups[side]);
    if (!lineup[role]) return { ok: false, message: '首发阵容缺少该位置' };
    if (lineup[role] === pid) return { ok: false, message: `${p.name} 已在首发阵容中` };
    const oldP = roster.find((x) => x.id === lineup[role]);
    const nextIds = Object.keys(lineup).map((k) => k === role ? pid : lineup[k]);
    const nextStarters = nextIds.map((id) => roster.find((x) => x.id === id)).filter(Boolean);
    if (nextStarters.filter((x) => x.foreign).length > 2) return { ok: false, message: '首发外援不得超过 2 人' };
    const newPlayers = Object.assign({}, series._ctx[side].players);
    newPlayers[role] = p;
    const newCtx = getTeamMatchContext(state, state.clubId, { isPlayoff: !!series.isPlayoff, players: newPlayers });
    series._ctx[side] = newCtx;
    series.lineups[side] = ROLES.reduce((o, r) => { if (newCtx.players[r]) o[r] = newCtx.players[r].id; return o; }, {});
    series.subs = (series.subs || []).concat([{
      role, out: oldP ? oldP.name : lineup[role], in: p.name,
      gameNo: (series.games ? series.games.length : 0) + 1
    }]);
    // 保留已播对局，仅以最新 ctx 续算后续对局，确保 K/D/A 与选手 ID 一一对应
    resumeSeries(series, Math.max(0, (series.games ? series.games.length : 1) - 1), rng, state);
    addNews(state, 'club', `【局间换人】${getTeam(state.clubId).name} 用 ${p.name} 换下 ${oldP ? oldP.name : lineup[role]}（${ROLE_META[role].name}），调整阵容再战。`);
    return { ok: true, series, from: oldP ? oldP.name : lineup[role], to: p.name, message: `已换上 ${p.name}（${ROLE_META[role].name}）` };
  }

  /* ======================================================================
     交互式 BP 选角：候选池、AI 自动选角、将玩家 BP 写回真实对局模拟
     ====================================================================== */
  const ALL_CHAMPS = (function () {
    const set = new Set();
    ROLES.forEach((r) => (CHAMPIONS[r] || []).forEach((c) => set.add(c)));
    Object.keys(CHAMP_ARCHETYPE || {}).forEach((c) => set.add(c));
    const RC = global.RiftChampions;
    if (RC && typeof RC.names === 'function') RC.names().forEach((c) => set.add(c));
    return Array.from(set);
  })();

  function draftCandidates(series, side, state) {
    const ctx = series && series._ctx && (side === 'A' ? series._ctx.home : series._ctx.away);
    const ns = (ctx && ctx.nerfedChampSet) || null;
    const out = {};
    ROLES.forEach((r) => {
      const p = ctx && ctx.players && ctx.players[r];
      const pool = (p && Array.isArray(p.champs) && p.champs.length) ? p.champs : (CHAMPIONS[r] || []);
      const list = Array.from(new Set(pool.concat(CHAMPIONS[r] || [])));
      out[r] = list.map((c, idx) => {
        const sigIdx = pool.indexOf(c);
        return {
          name: c,
          signature: sigIdx >= 0,
          sigRank: sigIdx,
          nerfed: !!(ns && ns[c]),
          tag: champTag(c)
        };
      });
    });
    return out;
  }

  function aiDraftPick(series, side, role, used, rng, banned) {
    rng = rng || Math.random;
    const cands = draftCandidates(series, side, null)[role] || [];
    const ctx = series && series._ctx && (side === 'A' ? series._ctx.home : series._ctx.away);
    const ns = (ctx && ctx.nerfedChampSet) || null;
    const nr = (ctx && ctx.nerfedChampRatio) || 0;
    const avail = cands.filter((x) => !used.has(x.name) && !(banned && banned.has(x.name)));
    const pool = avail.length ? avail : cands.filter((x) => !used.has(x.name));
    if (!pool.length) return (CHAMPIONS[role] || ALL_CHAMPS)[0];
    const style = (ctx && ctx.style && ctx.style.id) || 'balanced';
    // 系列赛已登场英雄降权，避免 BO3/BO5 里每局照搬同一套阵容
    const hist = (series && series.draftHistory) || [];
    const usedInSeries = (name) => {
      let n = 0;
      hist.forEach((h) => {
        if (!h || !h.picks) return;
        const mine = h.picks[side] || {};
        const foe = h.picks[foeSide] || {};
        if (Object.keys(mine).some((r) => mine[r] === name)) n += 1;
        else if (Object.keys(foe).some((r) => foe[r] === name)) n += 0.25;
      });
      return n;
    };
    const foeSide = side === 'A' ? 'B' : 'A';
    const score = (x) => {
      let s = 1.0 + (x.signature ? 1.35 : 0) + (x.sigRank === 0 ? 0.7 : x.sigRank === 1 ? 0.35 : 0);
      const t = x.tag || {};
      if (style === 'early') s += (t.early || 1.2) * 0.45;
      else if (style === 'scaling') s += (t.scale || 1.2) * 0.45;
      else if (style === 'teamfight') s += (t.tf || 1.2) * 0.45;
      else s += ((t.tf || 1.2) + (t.engage || 1.0)) * 0.25;
      if (ns && ns[x.name]) s *= Math.max(0.12, 1 - 2.2 * nr);
      const rep = usedInSeries(x.name);
      if (rep) s *= Math.pow(0.42, rep);
      return Math.max(0.05, s);
    };
    return weightedPick(pool, score, rng).name;
  }

  function aiDraftBan(series, side, used, rng) {
    rng = rng || Math.random;
    const foe = side === 'A' ? 'B' : 'A';
    const pool = ALL_CHAMPS.filter((c) => !used.has(c));
    if (!pool.length) return null;
    const foeCands = [];
    ROLES.forEach((r) => {
      const arr = draftCandidates(series, foe, null)[r] || [];
      arr.forEach((x) => { if (!used.has(x.name)) foeCands.push(x.name); });
    });
    const weighted = foeCands.length ? foeCands : pool;
    const prevBans = new Set();
    ((series && series.draftHistory) || []).forEach((h) => {
      if (!h || !h.bans) return;
      (h.bans.A || []).concat(h.bans.B || []).forEach((c) => prevBans.add(c));
    });
    return weightedPick(weighted, (c) => {
      const t = champTag(c);
      let w = 1 + (t.tf || 1.2) * 0.3 + (t.engage || 1.0) * 0.2 + rng() * 0.6;
      if (prevBans.has(c)) w *= 0.55;
      return w;
    }, rng);
  }

  function commitDraft(series, gameIdx, draft, state, rng) {
    rng = rng || Math.random;
    const g = series && series.games && series.games[gameIdx];
    if (!g || !series._ctx || !draft || !draft.A || !draft.B) return { ok: false, message: '当前对局不支持 BP 锁角' };
    const picks = { A: {}, B: {} };
    const usedA = new Set(), usedB = new Set();
    for (const side of ['A', 'B']) {
      const target = side === 'A' ? usedA : usedB;
      for (const r of ROLES) {
        const c = draft[side][r];
        if (typeof c !== 'string' || ALL_CHAMPS.indexOf(c) < 0) return { ok: false, message: '选角无效：' + r };
        if (target.has(c)) return { ok: false, message: '同队不能重复选择同一英雄：' + c };
        target.add(c); picks[side][r] = c;
      }
    }
    const built = buildSeriesGameContexts(series, state);
    if (!built.ctxA || !built.ctxB) return { ok: false, message: '缺少对局上下文' };
    const formAdj = { A: {}, B: {} };
    ROLES.forEach((r) => {
      formAdj.A[r] = clamp(built.formAdjDelta.A, -1.4, 1.4);
      formAdj.B[r] = clamp(built.formAdjDelta.B, -1.4, 1.4);
    });
    if (gameIdx > 0) {
      const prev = series.games[gameIdx - 1];
      if (prev && prev.players) {
        ROLES.forEach((r) => {
          const rowA = prev.players.A.find((x) => x.role === r), rowB = prev.players.B.find((x) => x.role === r);
          formAdj.A[r] = clamp(formAdj.A[r] + ((rowA ? rowA.rating : 6.6) - 6.6) * 0.42, -1.4, 1.4);
          formAdj.B[r] = clamp(formAdj.B[r] + ((rowB ? rowB.rating : 6.6) - 6.6) * 0.42, -1.4, 1.4);
        });
      }
    }
    const fresh = simulateGameJS(built.ctxA, built.ctxB, rng, {
      isPlayoff: !!series.isPlayoff, formAdj, picks
    });
    Object.assign(g, fresh);
    Object.defineProperty(g, 'mapFrames', { value: buildMapFrames(g), enumerable: false, writable: true, configurable: true });
    g.index = gameIdx + 1;
    g.homeId = series.homeId; g.awayId = series.awayId;
    g.homeWinsBefore = (series.homeWinsBefore || 0);
    g.awayWinsBefore = (series.awayWinsBefore || 0);
    g.draftBans = { A: (draft.bans && draft.bans.A || []).slice(), B: (draft.bans && draft.bans.B || []).slice() };
    g.draftSource = 'interactive';
    series.draftHistory = (series.draftHistory || []).concat([{
      gi: gameIdx,
      picks: { A: Object.assign({}, picks.A), B: Object.assign({}, picks.B) },
      bans: { A: g.draftBans.A.slice(), B: g.draftBans.B.slice() }
    }]);
    computeSeriesMomentum(g, series, state);
    resumeSeries(series, gameIdx, rng, state);
    series.homeWinsBefore = g.homeWinsBefore;
    series.awayWinsBefore = g.awayWinsBefore;
    return {
      ok: true, game: g, picks,
      compA: compPhaseDelta(built.ctxA, picks.A),
      compB: compPhaseDelta(built.ctxB, picks.B)
    };
  }

  const CMD_BY_ID = {};
  LIVE_COMMANDS.forEach((c) => { CMD_BY_ID[c.id] = c; });

  function getLiveCommandChoices(usedIds, rng) {
    rng = rng || Math.random;
    const pool = LIVE_COMMANDS.filter((c) => (usedIds || []).indexOf(c.id) < 0);
    return pool.slice().sort(() => rng() - 0.5).slice(0, 3);
  }

  function applyLiveCommand(series, gameIdx, cmdId, userTeamId, atMin, rng, anchorEv) {
    rng = rng || Math.random;
    if (cmdId === 'tacticalPause') {
      const pauseState = (anchorEv && typeof anchorEv === 'object' && anchorEv.state) || null;
      const side = series && series.homeId === userTeamId ? 'home' : series && series.awayId === userTeamId ? 'away' : null;
      if (!series || !side) return { ok: false, message: '本场没有你的队伍' };
      if (numOr(series.bestOf, 3) < 5) return { ok: false, message: '战术暂停仅适用于 BO5 系列赛' };
      if (series.pauseUsed) return { ok: false, message: '本系列赛战术暂停已用完（每 BO5 限 1 次）' };
      const optId = typeof anchorEv === 'string' ? anchorEv : (anchorEv && (anchorEv.option || anchorEv.id)) || 'resources';
      const opt = (TACTICAL_PAUSE_OPTIONS || []).find((o) => o.id === optId) || (TACTICAL_PAUSE_OPTIONS || [])[0];
      const g0 = series.games && series.games[gameIdx];
      if (!opt || !g0 || !series._ctx) return { ok: false, message: '当前局无法暂停' };
      series.pauseUsed = true;
      series.pauseChoices = (series.pauseChoices || []).concat([opt.id]);
      const ctxSide = side === 'home' ? 'A' : 'B';
      const dir = ctxSide === 'A' ? 1 : -1;
      const targetCtx = series._ctx[side];
      ['early', 'mid', 'late'].forEach((ph) => { targetCtx.phases[ph] = round2(targetCtx.phases[ph] + opt.phase); });
      const goldDelta = Math.round(numOr(opt.gold, 0) * dir);
      g0.goldDiff = Math.round(numOr(g0.goldDiff, 0) + goldDelta);
      if (g0.gold) { g0.gold.A = Math.max(10000, g0.gold.A + Math.round(goldDelta / 2)); g0.gold.B = Math.max(10000, g0.gold.B - Math.round(goldDelta / 2)); }
      const min = clamp(Math.round(atMin || 12), 1, Math.max(2, numOr(g0.duration, 36) - 1));
      const before = g0.timeline && g0.timeline.length ? g0.timeline[g0.timeline.length - 1] : null;
      const ev = {
        min, type: 'pause', side: ctxSide, important: true, zone: 'mid',
        text: `【战术暂停】教练组叫停比赛，布置「${opt.name}」：${opt.desc}`,
        kA: before ? before.kA : 0, kB: before ? before.kB : 0, goldDiff: g0.goldDiff,
        dA: g0.dragons ? g0.dragons.A : 0, dB: g0.dragons ? g0.dragons.B : 0,
        bA: g0.barons ? g0.barons.A : 0, bB: g0.barons ? g0.barons.B : 0,
        tA: g0.towers ? g0.towers.A : 0, tB: g0.towers ? g0.towers.B : 0,
        actor: '教练组', champ: '', command: 'tacticalPause', pauseOption: opt.id
      };
      const anchorIdx = (g0.timeline || []).findIndex((e) => e.min > min);
      g0.timeline.splice(anchorIdx < 0 ? g0.timeline.length : anchorIdx, 0, ev);
      if (!g0.commands) g0.commands = [];
      g0.pauseUsed = true;
      resumeSeries(series, gameIdx, rng, pauseState);
      return { ok: true, cmd: { id: 'tacticalPause', name: '战术暂停 · ' + opt.name }, option: opt, event: ev, pauseUsed: true, limit: 1, used: 1, userSide: ctxSide };
    }
    const cmd = CMD_BY_ID[cmdId];
    const g = series && series.games && series.games[gameIdx];
    if (!cmd || !g) return { ok: false, message: '指令无效' };
    if (!g.commands) g.commands = [];
    if (g.commands.length >= LIVE_COMMAND_LIMIT) return { ok: false, message: '本局指挥点已用完' };
    const userSide = series.homeId === userTeamId ? 'A' : series.awayId === userTeamId ? 'B' : null;
    if (!userSide) return { ok: false, message: '本场没有你的队伍' };
    const foeSide = userSide === 'A' ? 'B' : 'A';
    const userDir = userSide === 'A' ? 1 : -1;
    const min = clamp(Math.round(atMin || 12), 1, Math.max(2, (g.duration || 36) - 1));

    const rawCtxA = series._ctx && series._ctx.home ? series._ctx.home : null;
    const rawCtxB = series._ctx && series._ctx.away ? series._ctx.away : null;
    const picks = g.picks || pickChampPair(rawCtxA, rawCtxB, rng);

    // 根据指令性质决定交战规模、区域与额外收益
    const smallCmds = ['swapLanes', 'vision', 'slowDown'];
    const maxSize = smallCmds.indexOf(cmd.id) >= 0 ? 3 : 5;
    const pickZoneRoles = (side) => {
      const pref = cmd.zone === 'bot' || cmd.zone === 'dragon'
        ? { ADC: 1.7, SUP: 1.7, JGL: 1.6, MID: 1.2, TOP: 0.8 }
        : cmd.zone === 'top' ? { TOP: 1.9, JGL: 1.5, MID: 1.1, ADC: 0.8, SUP: 0.8 }
          : cmd.zone === 'baron' ? { JGL: 1.8, MID: 1.3, SUP: 1.2, TOP: 1.1, ADC: 1.1 }
            : { MID: 1.4, JGL: 1.5, TOP: 1.1, ADC: 1.1, SUP: 1.2 };
      const pool = ROLES.slice();
      return weightedSampleRoles(pool, (r) => pref[r] || 1, Math.min(maxSize, pool.length), rng);
    };

    const failRoll = rng() < cmd.risk;
    const ctxA = rawCtxA, ctxB = rawCtxB;
    // 插入点：优先插在触发指挥的未播放事件（anchorEv）之前，避免把尚未播出的同分钟事件计入比分基准
    let anchorIdx = -1;
    if (anchorEv && g.timeline) anchorIdx = g.timeline.indexOf(anchorEv);
    if (anchorIdx < 0) {
      anchorIdx = g.timeline.findIndex((e) => e.min > min);
      if (anchorIdx < 0) anchorIdx = g.timeline.length;
    }
    const before = anchorIdx > 0 ? g.timeline[anchorIdx - 1] : null;
    const gdBefore = before ? before.goldDiff : (g.goldDiff || 0);

    let res = null;
    if (ctxA && ctxB) {
      const compA = compPhaseDelta(ctxA, picks.A).fight;
      const compB = compPhaseDelta(ctxB, picks.B).fight;
      res = resolveCombatExchange(ctxA, ctxB, {
        rng, m: min, rolesA: pickZoneRoles('A'), rolesB: pickZoneRoles('B'),
        goldDiffA: gdBefore,
        compA: { fight: compA }, compB: { fight: compB },
        commandBonusA: (userSide === 'A' ? (failRoll ? -cmd.power * 1.3 : cmd.power * 2.1) : 0),
        commandBonusB: (userSide === 'B' ? (failRoll ? -cmd.power * 1.3 : cmd.power * 2.1) : 0),
        important: true, spread: 10.5, pentaChance: 0.15, picks
      });
    }

    // 若缺少系列赛上下文（异常兜底），按指令风险构造小规模交锋数据
    if (!res) {
      const uK = failRoll ? 1 : 3, uD = failRoll ? 3 : 1;
      const kA = userSide === 'A' ? uK : uD, kB = userSide === 'A' ? uD : uK;
      const mkMap = () => ({ TOP: 0, JGL: 0, MID: 0, ADC: 0, SUP: 0 });
      res = { winSide: kA >= kB ? 'A' : 'B', killA: kA, killB: kB, killsByRole: { A: mkMap(), B: mkMap() }, deathsByRole: { A: mkMap(), B: mkMap() }, assistsByRole: { A: mkMap(), B: mkMap() }, penta: false, pentaRole: null, pentaName: null, topRole: 'JGL', topName: '', topChamp: '', netDiff: 0 };
      res.killsByRole[userSide].JGL = userSide === 'A' ? kA : kB;
      res.deathsByRole[foeSide].SUP = userSide === 'A' ? kA : kB;
    }

    const dKillsA = res.killA, dKillsB = res.killB;
    const uKills = userSide === 'A' ? dKillsA : dKillsB;
    const uDeaths = userSide === 'A' ? dKillsB : dKillsA;
    const objectiveBonusGold = failRoll ? -Math.round(cmd.gold * 0.55) : cmd.gold;
    const gdUserDelta = Math.round((uKills - uDeaths) * 320 + objectiveBonusGold);
    const gdADelta = gdUserDelta * userDir;

    // 1) 把击杀/阵亡/助攻真实记到具体选手数据上
    ['A', 'B'].forEach((side) => {
      (g.players[side] || []).forEach((row) => {
        const r = row.role;
        row.kills += res.killsByRole[side][r] || 0;
        row.deaths += res.deathsByRole[side][r] || 0;
        row.assists += res.assistsByRole[side][r] || 0;
        row.kda = round2((row.kills + row.assists) / Math.max(1, row.deaths));
        row.gold = Math.max(0, Math.round(row.gold + ((side === 'A' ? gdADelta : -gdADelta) * 0.22) + (res.killsByRole[side][r] || 0) * 180));
        row.dmg = Math.max(0, Math.round(row.dmg + ((res.killsByRole[side][r] || 0) * 1350 + (res.assistsByRole[side][r] || 0) * 450)));
      });
    });
    g.killsA = (g.killsA || 0) + dKillsA;
    g.killsB = (g.killsB || 0) + dKillsB;
    if (!g.towers) g.towers = { A: 0, B: 0 };
    if (!g.dragons) g.dragons = { A: 0, B: 0 };
    if (!g.barons) g.barons = { A: 0, B: 0 };
    if (!g.gold) g.gold = { A: 50000, B: 50000 };

    // 资源收益：部分指令附带小龙 / 大龙 / 推塔收益
    let extraDragonUser = 0, extraBaronUser = 0, extraTowerUser = 0;
    const wonFightForUser = uKills >= uDeaths;
    if (cmd.id === 'dragonStack' && !failRoll) { extraDragonUser = 1; g.dragons[userSide] += 1; }
    if (cmd.id === 'forceBaron' && !failRoll) { extraBaronUser = 1; g.barons[userSide] += 1; }
    if ((cmd.id === 'splitPush' || cmd.id === 'teamfight' || cmd.id === 'forceBaron') && wonFightForUser && !failRoll) {
      extraTowerUser = 1; g.towers[userSide] = Math.min(9, g.towers[userSide] + 1);
    }

    const netBenefit = (uKills - uDeaths) * 1.5 + (failRoll ? -cmd.power : cmd.power) * 1.1 + (extraDragonUser + extraBaronUser + extraTowerUser) * 0.5;
    const fail = netBenefit < -0.4;
    const power = userDir * netBenefit * 2.2;
    const team = getTeam(userTeamId);
    const zoneName = MAP_ZONES[cmd.zone] ? MAP_ZONES[cmd.zone].name : '峡谷';

    // 生成贴合真实交换比与资源收益的指挥战报文案（统一「己方阵亡 换 击杀对手」口径）
    let bodyText;
    if (res.penta) {
      bodyText = `教练组临场指挥「${cmd.name}」收到奇效，${res.pentaName} 率队打崩对手并豪取五杀！`;
    } else if (fail) {
      bodyText = `【临场指挥 · ${cmd.name}】${team.name} 的布置被对手识破（己方阵亡 ${uKills} 人、击杀对手 ${uDeaths} 人，交换口径 ${uDeaths} 换 ${uKills}），在${zoneName}节奏受挫。`;
    } else if (extraBaronUser) {
      bodyText = `【临场指挥 · 果断开大龙】${team.name} 听取教练组建议果断 RUSH 纳什男爵，成功拿下大龙 buff！`;
    } else if (extraDragonUser) {
      bodyText = `【临场指挥 · 控龙攒魂】${team.name} 稳稳控住河道视野收下关键小龙，资源运营节奏极佳！`;
    } else {
      bodyText = `【临场指挥 · ${cmd.name}】${team.name} 教练组果断调整奏效，在${zoneName}打出 ${uDeaths} 换 ${uKills} 的交锋优势！`;
    }
    // 文案内交换比统一为「己方阵亡 uDeaths 换 击杀对手 uKills」
    bodyText = bodyText.replace(`己方阵亡 ${uKills} 人、击杀对手 ${uDeaths} 人，交换口径 ${uDeaths} 换 ${uKills}`, `己方阵亡 ${uDeaths} 人、击杀对手 ${uKills} 人（${uDeaths} 换 ${uKills}）`);

    const newGoldDiffBeforeFuture = Math.round(gdBefore + gdADelta);
    const ev = {
      min, type: 'command', side: userSide, important: true, zone: cmd.zone,
      text: bodyText,
      kA: before ? before.kA : 0, kB: before ? before.kB : 0,
      goldDiff: newGoldDiffBeforeFuture,
      dA: g.dragons.A, dB: g.dragons.B, bA: g.barons.A, bB: g.barons.B, tA: g.towers.A, tB: g.towers.B,
      actor: '教练组', champ: '', command: cmd.id, success: !fail
    };
    // ev 自身的 kA/kB 反映本波交锋刚结束后的比分
    ev.kA = (before ? before.kA : 0) + dKillsA;
    ev.kB = (before ? before.kB : 0) + dKillsB;

    // 2) 插入时间轴：同步插入点之后（含同分钟的未播事件）的累计人头与经济差
    for (let i = anchorIdx; i < g.timeline.length; i++) {
      const e = g.timeline[i];
      e.kA += dKillsA; e.kB += dKillsB; e.goldDiff = Math.round(e.goldDiff + gdADelta);
    }
    g.timeline.splice(anchorIdx, 0, ev);
    g.commands.push({ id: cmd.id, name: cmd.name, min, success: !fail, zone: cmd.zone, power: round2(power) });
    g.commandPower = (g.commandPower || 0) + power;

    // 3) 胜负推演：结合赛前强度、当前比分差与指挥收益判断是否改写本局结果
    const currentStrength = (typeof g.strength === 'number') ? g.strength : 0;
    let newStrength = currentStrength + power + gdADelta * 0.0012;
    const candidateSide = newStrength >= 0 ? 'A' : 'B';
    const newWinner = (candidateSide === g.winnerSide) ? g.winnerSide : candidateSide;
    const flipped = newWinner !== g.winnerSide;

    const refreshPlayersAftermath = (winnerSideFinal) => {
      const winK = winnerSideFinal === 'A' ? g.killsA : g.killsB;
      const loseK = winnerSideFinal === 'A' ? g.killsB : g.killsA;
      ['A', 'B'].forEach((side) => {
        const teamK = side === 'A' ? g.killsA : g.killsB;
        (g.players[side] || []).forEach((row) => {
          row.kp = teamK > 0 ? round1((row.kills + row.assists) / teamK) : 0;
          row.kda = round2((row.kills + row.assists) / Math.max(1, row.deaths));
        });
      });
      void winK; void loseK;
      const winRows = (g.players[winnerSideFinal] || []).slice().sort((a, b) => b.rating - a.rating || b.kills - a.kills);
      const mvpRow = winRows[0];
      if (mvpRow) {
        g.mvp = { side: winnerSideFinal, playerId: mvpRow.playerId, name: mvpRow.name, role: mvpRow.role, champ: mvpRow.champ, line: `${mvpRow.kills}/${mvpRow.deaths}/${mvpRow.assists}`, rating: mvpRow.rating };
      }
    };

    if (flipped) {
      g.winnerSide = newWinner;
      g.winnerId = newWinner === 'A' ? series.homeId : series.awayId;
      g.loserId = newWinner === 'A' ? series.awayId : series.homeId;
      const newLeadCtx = newWinner === 'A' ? rawCtxA : rawCtxB;
      const winTeamName = getTeam(g.winnerId) ? getTeam(g.winnerId).name : newWinner;
      // 截断指挥插入点之后的旧时间轴（保留 ev），补写一段由新胜方主导的收官推进，人头与 KDA 严格同源
      g.timeline = g.timeline.slice(0, anchorIdx + 1);
      const endMin = Math.max(min + 3, Math.min(g.duration || min + 8, min + 10));
      const midMin = Math.min(endMin - 1, min + 2);
      // 收官前哨战：新胜方再拿 2–4 个击杀、对手反拿 0–2 个
      const cKillsWin = 2 + Math.floor(rng() * 3), cKillsLose = Math.floor(rng() * 2.4);
      const winRows = g.players[newWinner] || [], loseRows = g.players[foeSideOf(newWinner)] || [];
      const winLoserSide = foeSideOf(newWinner);
      for (let i = 0; i < cKillsWin; i++) {
        const kr = winRows[i % Math.max(1, winRows.length)];
        const dr = loseRows[(i * 2 + 1) % Math.max(1, loseRows.length)];
        if (kr) { kr.kills += 1; kr.rating = round1(Math.min(10, kr.rating + 0.22)); }
        if (dr) { dr.deaths += 1; dr.rating = round1(Math.max(4.0, dr.rating - 0.15)); }
      }
      for (let i = 0; i < cKillsLose; i++) {
        const kr = loseRows[i % Math.max(1, loseRows.length)];
        const dr = winRows[(i * 2 + 2) % Math.max(1, winRows.length)];
        if (kr) { kr.kills += 1; }
        if (dr) { dr.deaths += 1; }
      }
      g.killsA += (newWinner === 'A' ? cKillsWin : cKillsLose);
      g.killsB += (newWinner === 'B' ? cKillsWin : cKillsLose);
      g.towers[newWinner] = Math.min(9, g.towers[newWinner] + 2);
      g.towers[winTeamOtherSide(newWinner)] = g.towers[winTeamOtherSide(newWinner)] || 0;
      // 重算经济，使新胜方拥有合理终结经济差
      const endGoldDiffA = (newWinner === 'A' ? 1 : -1) * Math.max(2800, Math.abs(g.goldDiff || 0) * 0.6 + cKillsWin * 350);
      g.goldDiff = endGoldDiffA;
      const baseGold = 37000 + endMin * 615;
      g.gold = { A: Math.round((baseGold + endGoldDiffA) / 2), B: Math.round((baseGold - endGoldDiffA) / 2) };
      const midActor = (newWinner === 'A' ? rawCtxA : rawCtxB) && newLeadCtx ? newLeadCtx.players.MID : null;
      g.timeline.push({
        min: midMin, type: 'tower', side: newWinner, important: true, zone: 'mid',
        text: `${winTeamName} 凭借教练组调整后的节奏连破防线，抱团推掉中路高地塔，对手无力组织有效防守！`,
        kA: g.killsA, kB: g.killsB,
        goldDiff: endGoldDiffA, dA: g.dragons.A, dB: g.dragons.B, bA: g.barons.A, bB: g.barons.B, tA: g.towers.A, tB: g.towers.B,
        actor: midActor ? midActor.name : '', champ: (g.picks && g.picks[newWinner].MID) || ''
      });
      g.timeline.push({
        min: endMin, type: 'end', side: newWinner, important: true, zone: newWinner === 'A' ? 'baseB' : 'baseA',
        text: `${winTeamName} 在教练组临场指挥调整后士气大振，最后一波团战击溃对手并推平基地水晶，完成翻盘拿下本局胜利！`,
        kA: g.killsA, kB: g.killsB, goldDiff: endGoldDiffA, dA: g.dragons.A, dB: g.dragons.B, bA: g.barons.A, bB: g.barons.B, tA: g.towers.A, tB: g.towers.B,
        actor: '', champ: ''
      });
      g.duration = endMin;
      if (Math.sign(newStrength) !== (newWinner === 'A' ? 1 : -1)) newStrength = (newWinner === 'A' ? 1 : -1) * Math.max(1.5, Math.abs(newStrength));
      g.strength = round2(newStrength);
      refreshPlayersAftermath(newWinner);
    } else {
      // 未翻盘：确保 strength 符号仍与胜者一致，并以最终时间轴经济差更新总经济
      if (Math.sign(newStrength) !== (g.winnerSide === 'A' ? 1 : -1)) newStrength = (g.winnerSide === 'A' ? 1 : -1) * 0.35;
      g.strength = round2(newStrength);
      const endEv = g.timeline.filter((e) => e.type === 'end').pop();
      if (endEv) {
        endEv.kA = g.killsA; endEv.kB = g.killsB;
        g.goldDiff = endEv.goldDiff;
      } else {
        g.goldDiff = newGoldDiffBeforeFuture;
      }
      const totalG = g.gold.A + g.gold.B;
      const aG = Math.max(10000, Math.round((totalG + g.goldDiff) / 2));
      g.gold = { A: aG, B: Math.max(10000, totalG - aG) };
      refreshPlayersAftermath(g.winnerSide);
    }

    Object.defineProperty(g, 'mapFrames', { value: buildMapFrames(g), enumerable: false, writable: true, configurable: true });
    if (flipped) resumeSeries(series, gameIdx, rng);
    return {
      ok: true, cmd, fail, min, flipped, goldShift: gdUserDelta, power: round2(power), event: ev,
      userSide, limit: LIVE_COMMAND_LIMIT, used: g.commands.length
    };
  }

  function foeSideOf(side) { return side === 'A' ? 'B' : 'A'; }
  function winTeamOtherSide(side) { return side === 'A' ? 'B' : 'A'; }

  // 当前局胜负因指挥改变后，截断并重算后续局，保证大比分 / MVP / 胜者与赛后结算一致
  function resumeSeries(series, fromIdx, rng, state) {
    rng = rng || Math.random;
    const ctx = series._ctx;
    if (!ctx) return series;
    const games = series.games.slice(0, fromIdx + 1);
    const wins = {}; wins[series.homeId] = 0; wins[series.awayId] = 0;
    games.forEach((g) => { wins[g.winnerId] += 1; });
    const need = Math.ceil(series.bestOf / 2);
    let n = games.length;
    while (wins[series.homeId] < need && wins[series.awayId] < need && n < series.bestOf) {
      n++;
      series.homeWinsBefore = wins[series.homeId]; series.awayWinsBefore = wins[series.awayId];
      series.homeWins = wins[series.homeId]; series.awayWins = wins[series.awayId];
      const built = buildSeriesGameContexts(series, state);
      const formAdj = { A: {}, B: {} };
      ROLES.forEach((r) => {
        formAdj.A[r] = clamp(built.formAdjDelta.A, -1.4, 1.4);
        formAdj.B[r] = clamp(built.formAdjDelta.B, -1.4, 1.4);
      });
      const g = simulateGame(built.ctxA, built.ctxB, rng, { isPlayoff: !!series.isPlayoff, formAdj });
      g.index = n; g.homeId = series.homeId; g.awayId = series.awayId;
      g.homeWinsBefore = wins[series.homeId]; g.awayWinsBefore = wins[series.awayId];
      games.push(g); wins[g.winnerId] += 1;
      computeSeriesMomentum(g, series, state);
    }
    series.games = games; series.wins = wins;
    series.homeWins = wins[series.homeId]; series.awayWins = wins[series.awayId];
    series.winnerId = wins[series.homeId] > wins[series.awayId] ? series.homeId : series.awayId;
    series.loserId = series.winnerId === series.homeId ? series.awayId : series.homeId;
    const agg = {};
    games.forEach((g) => {
      const side = g.winnerId === series.homeId ? 'A' : 'B';
      (g.players[side] || []).forEach((row) => {
        if (!agg[row.playerId]) agg[row.playerId] = { playerId: row.playerId, name: row.name, role: row.role, teamId: g.winnerId, total: 0, games: 0 };
        agg[row.playerId].total += row.rating; agg[row.playerId].games += 1;
      });
    });
    const mvpRow = Object.values(agg).sort((a, b) => b.total - a.total)[0] || null;
    series.mvp = mvpRow ? { playerId: mvpRow.playerId, name: mvpRow.name, role: mvpRow.role, teamId: mvpRow.teamId, avgRating: round1(mvpRow.total / mvpRow.games), games: mvpRow.games } : null;
    return series;
  }

  function simulateSeries(state, homeId, awayId, bestOf, opts) {
    opts = opts || {};
    const rng = opts.rng || Math.random;
    const isPlayoff = !!opts.isPlayoff;
    const homeBonusTeam = opts.homeBonusTeam || null;
    const ctxHome = getTeamMatchContext(state, homeId, { isPlayoff, homeBonusTeam });
    const ctxAway = getTeamMatchContext(state, awayId, { isPlayoff, homeBonusTeam });
    const wins = {};
    wins[homeId] = 0; wins[awayId] = 0;
    const games = [];
    const need = Math.ceil(bestOf / 2);
    let gameNo = 0;
    // 局间手感传导：上一局评分影响下一局对线与团战倾向，不改动 state 中的选手对象
    let formAdj = { A: {}, B: {} };
    ROLES.forEach((r) => { formAdj.A[r] = 0; formAdj.B[r] = 0; });
    // v1.2 现场气势与心理层的唯一可序列化载体；零初始化时注入恒为 0，与 1.1.x 完全一致
    const seriesMeta = {
      homeId, awayId, bestOf, isPlayoff, homeBonusTeam,
      momentum: { A: 0, B: 0 }, homeWinsBefore: 0, awayWinsBefore: 0,
      homeWins: 0, awayWins: 0
    };
    while (wins[homeId] < need && wins[awayId] < need && gameNo < bestOf) {
      gameNo++;
      seriesMeta.homeWinsBefore = wins[homeId]; seriesMeta.awayWinsBefore = wins[awayId];
      seriesMeta.homeWins = wins[homeId]; seriesMeta.awayWins = wins[awayId];
      const built = buildSeriesGameContexts(seriesMeta, state);
      const adj = { A: {}, B: {} };
      ROLES.forEach((r) => {
        adj.A[r] = clamp((formAdj.A[r] || 0) + built.formAdjDelta.A, -1.4, 1.4);
        adj.B[r] = clamp((formAdj.B[r] || 0) + built.formAdjDelta.B, -1.4, 1.4);
      });
      const g = simulateGame(built.ctxA, built.ctxB, rng, { isPlayoff, formAdj: adj });
      g.index = gameNo;
      g.homeId = homeId; g.awayId = awayId;
      g.homeWinsBefore = wins[homeId]; g.awayWinsBefore = wins[awayId];
      games.push(g);
      wins[g.winnerId] += 1;
      computeSeriesMomentum(g, seriesMeta, state);
      const nextAdj = { A: {}, B: {} };
      ROLES.forEach((r) => {
        const rowA = g.players.A.find((x) => x.role === r), rowB = g.players.B.find((x) => x.role === r);
        nextAdj.A[r] = clamp(((rowA ? rowA.rating : 6.6) - 6.6) * 0.42 + formAdj.A[r] * 0.3, -1.4, 1.4);
        nextAdj.B[r] = clamp(((rowB ? rowB.rating : 6.6) - 6.6) * 0.42 + formAdj.B[r] * 0.3, -1.4, 1.4);
      });
      formAdj = nextAdj;
    }
    const winnerId = wins[homeId] > wins[awayId] ? homeId : awayId;
    const loserId = winnerId === homeId ? awayId : homeId;

    // 系列赛 MVP：胜方累计评分最高者
    const agg = {};
    games.forEach((g) => {
      const side = g.winnerId === homeId ? 'A' : 'B';
      g.players[side].forEach((row) => {
        if (!agg[row.playerId]) agg[row.playerId] = { playerId: row.playerId, name: row.name, role: row.role, teamId: g.winnerId, total: 0, games: 0 };
        agg[row.playerId].total += row.rating;
        agg[row.playerId].games += 1;
      });
    });
    const mvpRow = Object.values(agg).sort((a, b) => b.total - a.total)[0] || null;
    const mvp = mvpRow ? {
      playerId: mvpRow.playerId, name: mvpRow.name, role: mvpRow.role, teamId: mvpRow.teamId,
      avgRating: round1(mvpRow.total / mvpRow.games), games: mvpRow.games
    } : null;

    const out = {
      homeId, awayId, bestOf, isPlayoff,
      games, homeWins: wins[homeId], awayWins: wins[awayId], wins,
      winnerId, loserId, mvp,
      lineups: {
        home: ROLES.reduce((o, r) => { if (ctxHome.players[r]) o[r] = ctxHome.players[r].id; return o; }, {}),
        away: ROLES.reduce((o, r) => { if (ctxAway.players[r]) o[r] = ctxAway.players[r].id; return o; }, {})
      },
      pregame: {
        homePower: round1(ctxHome.overallPower), awayPower: round1(ctxAway.overallPower),
        homeName: ctxHome.team.name, awayName: ctxAway.team.name,
        homeTactics: ctxHome.tactics, awayTactics: ctxAway.tactics,
        homeFit: ctxHome.fit.overall, awayFit: ctxAway.fit.overall
      },
      quick: !!opts.quick,
      momentum: seriesMeta.momentum,
      homeBonusTeam: homeBonusTeam || null,
      pauseUsed: false, pauseChoices: [], subs: [],
      reverseSweep: !!(bestOf >= 5 && games.length >= 5 && games.slice(0, 2).every((g) => g.winnerId !== winnerId)),
      homeCrowdRoar: false
    };
    const roarSide = homeBonusTeam === homeId ? 'A' : homeBonusTeam === awayId ? 'B' : null;
    if (roarSide && out.momentum[roarSide] >= 85 && winnerId === (roarSide === 'A' ? homeId : awayId)) {
      out.homeCrowdRoar = true;
    }
    if (state && winnerId === state.clubId && (out.reverseSweep || out.homeCrowdRoar)) {
      const clubName = getTeam(state.clubId).name;
      if (out.reverseSweep) addNews(state, 'match', `【让二追三】${clubName} 在 0:2 落后时连扳三局完成逆转，粉丝 +12、舆论口碑 +18！`);
      if (out.homeCrowdRoar) addNews(state, 'match', `【满场山呼】${clubName} 主场气势达到 ${Math.round(out.momentum[roarSide])}，全场声浪助推球队赢下系列赛！`);
      checkAchievements(state);
    }
    // 非枚举：直播中临场指挥若翻盘，resumeSeries 用它续算剩余局；不会被存档序列化
    Object.defineProperty(out, '_ctx', { value: { home: ctxHome, away: ctxAway }, enumerable: false });
    return out;
  }

  function seriesScoreText(series) {
    const map = {};
    map[series.homeId] = series.homeWins;
    map[series.awayId] = series.awayWins;
    if (series.homeId && series.awayId) {
      return `${series.homeWins} : ${series.awayWins}`;
    }
    return '';
  }

  function seriesKills(series) {
    let homeK = 0, awayK = 0;
    series.games.forEach((g) => { homeK += g.killsA; awayK += g.killsB; });
    return { homeK, awayK };
  }

  /* ======================================================================
     8. 财务
     ====================================================================== */
  function getWeeklyFinance(state) {
    const team = getTeam(state.clubId);
    const bonuses = getFacilityBonuses(state);
    const dif = (RD.DIFFICULTIES || []).find((d) => d.id === state.difficulty) || (RD.DIFFICULTIES || [{}])[1] || {};
    const bizFactor = (1 + bonuses.businessIncome) * (dif.income || 1);
    const leagueShare = Math.round((42 + team.rep * 22) * bizFactor);
    const sponsorDeal = getSponsorWeekly(state);
    const sponsor = leagueShare + sponsorDeal.weekly;
    const merchInfo = getMerchWeekly(state);
    const merch = merchInfo.total;
    const totalSalary = sum((state.rosters[state.clubId] || []).map((p) => p.salary));
    const payroll = Math.round(totalSalary / getSeasonWeeks(state));
    const facilityLevels = sum(Object.values(state.facilities));
    const academyCost = getAcademyWeeklyCost(state);
    const upkeep = Math.round(facilityLevels * 3 + academyCost);
    const op = ensureOperations(state);
    return {
      sponsor, leagueShare, sponsorDeal, merch, payroll, upkeep, academyCost,
      net: sponsor + merch - payroll - upkeep, totalSalary, facilityLevels,
      merchDetail: merchInfo, sponsorDealList: sponsorDeal.dealList || [],
      sentiment: op.publicSentiment
    };
  }

  function applyWeeklyFinances(state, rng) {
    const info = getWeeklyFinance(state);
    state.cash = Math.round(state.cash + info.net);
    const dif = (RD.DIFFICULTIES || []).find((d) => d.id === state.difficulty) || (RD.DIFFICULTIES || [{}])[1] || {};
    state.boardConfidence = clamp(state.boardConfidence - (dif.board || 0), 5, 100);
    const cap = Math.round((info.leagueShare + info.merch) * getSeasonWeeks(state) * SALARY_CAP_FACTOR);
    if (cap > 0 && info.totalSalary > cap) {
      state.boardConfidence = clamp(state.boardConfidence - 1.5, 5, 100);
    }
    const op = ensureOperations(state);
    if (op.demandCooldown > 0) op.demandCooldown -= 1;
    decayWeeklySentiment(state);
    if (op.publicSentiment < 25) op.sponsorSatisfaction = clamp(round1(op.sponsorSatisfaction - 1), 0, 100);
    if (state.cash < 0) {
      state.boardConfidence = clamp(state.boardConfidence - 2, 5, 100);
      addNews(state, 'finance', `俱乐部资金出现赤字（${state.cash} 万），董事会要求尽快改善财务状况。`);
    }
    state.financeHistory.push({ week: state.week, season: state.season, cash: state.cash });
    if (state.financeHistory.length > 80) state.financeHistory.shift();
    return Object.assign({}, info, { cashAfter: state.cash, week: state.week });
  }

  /* ======================================================================
     9. 训练
     ====================================================================== */
  function applyWeeklyTraining(state, rng) {
    const plan = TRAINING_PLANS[state.training.plan] || TRAINING_PLANS.teamfight;
    const inten = INTENSITIES[state.training.intensity] || INTENSITIES.standard;
    const bonuses = getFacilityBonuses(state);
    const starters = new Set(Object.values(state.lineup || {}));
    const report = {
      week: state.week, planId: plan.id, planName: plan.name, intensityId: inten.id, intensityName: inten.name,
      gains: [], injuries: [], notes: []
    };
    const roster = getUserRoster(state);
    const sortedByRole = ROLES.reduce((o, r) => { o[r] = []; return o; }, {});
    roster.forEach((p) => sortedByRole[p.role] && sortedByRole[p.role].push(p));

    roster.forEach((p) => {
      if (p.injuryWeeks > 0) {
        p.stamina = clamp(p.stamina + 6, 0, 100);
        return;
      }
      const beforeOvr = p.ovr;
      const ovrBefore = p.ovr;
      const beforeExact = calcRoleOvr(p.attrs, p.role);
      // 体能
      let staminaDelta;
      if (plan.staminaRecover > 0) {
        staminaDelta = plan.staminaRecover + bonuses.medicalRecovery + inten.staminaMod;
      } else {
        staminaDelta = -(Math.max(0, plan.staminaCost - inten.staminaMod));
      }
      p.stamina = clamp(p.stamina + staminaDelta, 0, 100);

      const lowStamina = p.stamina < 35 ? 0.55 : 1;
      const age = p.age;
      const ageF = age <= 19 ? 1.25 : age <= 22 ? 1.05 : age <= 25 ? 0.8 : age <= 28 ? 0.45 : 0.2;
      const gap = p.potential - p.ovr;
      const potF = gap >= 8 ? 1.28 : gap >= 3 ? 1.05 : gap > 0 ? 0.72 : 0.35;
      let traitF = 1;
      if (p.trait === 'grinder') traitF *= 1.2;
      if (p.trait === 'prodigy') traitF *= 1.15;
      if (age < 24) traitF *= 1 + bonuses.academyGrowth;
      const facF = 1 + bonuses.trainingGrowth;
      const playF = starters.has(p.id) ? 1 : 0.82;
      const gains = [];
      Object.keys(plan.baseGains).forEach((attr) => {
        const base = plan.baseGains[attr];
        let factor = facF * ageF * traitF * playF * inten.mult * lowStamina * potF * GROWTH_PACE.firstTeam * (0.7 + rng() * 0.6);
        if (!['mech', 'lane', 'fight', 'macro'].includes(attr)) factor = facF * ageF * traitF * playF * inten.mult * lowStamina * (gap > 0 ? 0.9 : 0.6) * GROWTH_PACE.firstTeam * (0.7 + rng() * 0.6);
        let inc = base * factor;
        p.attrs[attr] = clamp(p.attrs[attr] + inc, 30, 99);
        if (inc > 0.004) gains.push({ attr, inc: round2(inc) });
      });
      if (plan.form) p.form = clamp(p.form + plan.form * inten.mult * (0.8 + rng() * 0.4), 0, 100);
      if (plan.morale) p.morale = clamp(p.morale + plan.morale * inten.mult, 0, 100);
      if (plan.id === 'fitness') p.form = clamp(p.form + 2, 0, 100);
      ['mech', 'lane', 'fight', 'macro', 'consistency', 'leadership'].forEach((a) => { p.attrs[a] = round2(p.attrs[a]); });
      refreshPlayer(p);
      if (gains.length) {
        recordDevLog(p, state, beforeExact, p.ovrExact, { team: 'first' });
        report.gains.push({
          playerId: p.id, name: p.name, role: p.role, age: p.age,
          ovrBefore, ovrAfter: p.ovr, exactBefore: round2(beforeExact), exactAfter: round2(p.ovrExact),
          delta: round2(p.ovrExact - beforeExact),
          attrs: gains, total: round2(sum(gains.map((g) => g.inc)))
        });
      }
      // 训练伤病
      let injProb = 0.010 * inten.injuryMod * (1 - bonuses.injuryReduction) *
        (p.age >= 28 ? 1.35 : p.age <= 20 ? 0.9 : 1) * (p.stamina < 35 ? 1.7 : 1) *
        (p.trait === 'fragile' ? 1.9 : p.trait === 'ironman' ? 0.6 : 1);
      if (plan.id === 'fitness') injProb *= 0.3;
      if (rng() < injProb) {
        let weeks = 1 + Math.floor(rng() * 3);
        if (bonuses.injuryShorten) weeks = Math.max(1, weeks - 1);
        p.injuryWeeks = Math.max(p.injuryWeeks, weeks);
        p.form = clamp(p.form - 5, 0, 100);
        report.injuries.push({ playerId: p.id, name: p.name, role: p.role, weeks });
        addNews(state, 'injury', `【伤病】${p.name} 在${plan.name}训练中受伤，预计缺席 ${weeks} 场比赛。`);
      }
    });

    // 团队默契与战术熟练
    if (plan.chem) {
      const actual = growChemistry(state, plan.chem * inten.chemMult);
      if (actual > 0.01) report.notes.push(`团队默契 +${round1(actual)}`);
    }
    if (plan.tactic) {
      const inc = (plan.tactic + (state.facilities.analysis || 1) * 0.6) * inten.mult;
      const styleId = state.tactics.style;
      state.tacticMastery[styleId] = clamp((state.tacticMastery[styleId] || 50) + inc, 0, 100);
      report.notes.push(`「${STYLES[styleId].name}」熟练度 +${round1(inc)}`);
    }
    // 未首发的替补如果不满，每周轻微掉士气（由出场/续约管理驱动）
    report.gains.sort((a, b) => b.total - a.total);
    return report;
  }

  /* ======================================================================
     9.5 青训体系：梯队建设 · 招募 · 培养 · 晋升
     ====================================================================== */
  function generateYouthProspect(state, rng, used, quality) {
    const Y = YOUTH;
    const role = pick(ROLES, rng);
    const age = Y.minAge + Math.floor(rng() * (Y.maxAge - Y.minAge + 1));
    const coach = getAcademyCoach(state);
    const target = clamp(Y.baseOvr + quality + gauss(rng) * 3.0, 40, 68);
    const p = generatePlayer(rng, {
      role, targetOvr: target, age, teamId: state.clubId, used, isStarter: false,
      forceTrait: rng() < 0.55 ? ['prodigy', 'grinder', 'bigheart', 'steady', 'clutch'] : null,
      contractYears: 3
    });
    const pot = clamp(Y.basePotential + quality * 0.9 + getAcademyTier(state).growth * 1.6 +
      coach.potential + rng() * 9 + (p.trait === 'prodigy' ? 3 : 0), p.ovr + 6, 96);
    p.potential = Math.round(Math.max(p.potential, pot));
    p.salary = 0;
    p.value = 0;
    p.youth = true;
    p.joinedSeason = state.season;
    p.joinedWeek = state.week;
    p.academyGames = 0;
    p.devPoints = 0;
    p.ready = false;
    p.form = round1(clamp(56 + rng() * 12, 45, 78));
    p.morale = round1(clamp(66 + rng() * 14, 55, 88));
    p.stamina = 96;
    p.injuryWeeks = 0;
    return p;
  }

  function getAcademyInfo(state) {
    const A = state.academy || makeAcademyState();
    const tier = getAcademyTier(state);
    const sc = getAcademyScouting(state);
    const cd = YOUTH.scoutCooldownWeeks;
    const remain = A.lastScoutAt == null ? 0 : Math.max(0, cd - (absoluteWeek(state) - A.lastScoutAt));
    return {
      config: A, tier, nextTier: ACADEMY_TIERS[A.level + 1] || null,
      coach: getAcademyCoach(state), focus: getAcademyFocus(state),
      budget: getAcademyBudget(state), scouting: sc, program: getAcademyProgram(state),
      growthMult: tier.growth * getAcademyCoach(state).growth * getAcademyBudget(state).mult * (1 + getFacilityBonuses(state).academyGrowth),
      scrimHistory: Array.isArray(A.scrimHistory) ? A.scrimHistory : [],
      lastDevSummary: A.lastDevSummary || null,
      ldl: getLdlInfo(state),
      thirdTeam: getThirdTeamInfo(state),
      slots: tier.slots, used: (state.youthSquad || []).length, slotsLeft: youthSlotsLeft(state),
      weeklyCost: getAcademyWeeklyCost(state), scoutCost: sc.cost, scoutRemain: remain,
      canScout: A.level > 0 && remain === 0 && state.cash >= sc.cost && youthSlotsLeft(state) > 0,
      intake: state.youthIntake || null,
      promoteMinOvr: YOUTH.promoteMinOvr, promoteMinAge: YOUTH.promoteMinAge,
      rosterCount: getUserRoster(state).length, maxRoster: MAX_ROSTER,
      promoted: A.promoted || 0, graduated: A.graduated || 0, totalInvested: A.totalInvested || 0
    };
  }

  function upgradeAcademy(state) {
    const A = state.academy;
    const cur = getAcademyTier(state);
    if (!cur.upgradeCost) return { ok: false, message: '青训梯队已达最高等级。' };
    if (state.cash < cur.upgradeCost) return { ok: false, message: `资金不足，建立/升级梯队需要 ${cur.upgradeCost} 万。` };
    state.cash -= cur.upgradeCost;
    A.level += 1;
    A.totalInvested = (A.totalInvested || 0) + cur.upgradeCost;
    const nt = getAcademyTier(state);
    state.boardConfidence = clamp(state.boardConfidence + 2, 3, 100);
    addNews(state, 'youth', `【青训建设】俱乐部投入 ${cur.upgradeCost} 万，青训梯队升级为「${nt.name}」：${nt.effect}。`);
    return { ok: true, cost: cur.upgradeCost, level: A.level, message: `青训梯队已升级为「${nt.name}」。` };
  }

  function setAcademyOption(state, key, value) {
    const A = state.academy;
    if (key === 'coach') {
      const c = ACADEMY_COACHES.find((x) => x.id === value);
      if (!c) return { ok: false, message: '未知教练类型。' };
      if (A.coach === c.id) return { ok: false, message: '当前已聘用该教练。' };
      if (state.cash < c.cost) return { ok: false, message: `聘请 ${c.name} 需要 ${c.cost} 万。` };
      state.cash -= c.cost;
      A.totalInvested = (A.totalInvested || 0) + c.cost;
      A.coach = c.id;
      return { ok: true, cost: c.cost, message: `已聘请${c.name}执掌青训梯队。` };
    }
    if (key === 'focus') {
      if (!ACADEMY_FOCUS[value]) return { ok: false, message: '未知培养方向。' };
      A.focus = value;
      return { ok: true, message: `青训培养方向已调整为「${ACADEMY_FOCUS[value].name}」。` };
    }
    if (key === 'budget') {
      if (!ACADEMY_BUDGETS.find((b) => b.id === value)) return { ok: false, message: '未知投入档位。' };
      A.budget = value;
      return { ok: true, message: `青训每周投入已调整为「${getAcademyBudget(state).name}」。` };
    }
    if (key === 'program') {
      const pr = YOUTH_PROGRAMS.find((p) => p.id === value);
      if (!pr) return { ok: false, message: '未知特训方案。' };
      if (A.program === pr.id) return { ok: false, message: '当前已是该特训方案。' };
      A.program = pr.id;
      return { ok: true, message: `重点特训方案已切换为「${pr.name}」（${pr.cost} 万 / 次）。` };
    }
    if (key === 'scouting') {
      const lv = clamp(Number(value) || 0, 0, ACADEMY_SCOUTING.length - 1);
      if (lv === A.scouting) return { ok: false, message: '当前已是该球探等级。' };
      const sc = ACADEMY_SCOUTING[lv];
      if (state.cash < sc.cost) return { ok: false, message: `升级球探网络需要 ${sc.cost} 万。` };
      state.cash -= sc.cost;
      A.totalInvested = (A.totalInvested || 0) + sc.cost;
      A.scouting = lv;
      return { ok: true, cost: sc.cost, message: `球探网络升级为「${sc.name}」。` };
    }
    return { ok: false, message: '未知设置项。' };
  }

  function scoutYouth(state, rng) {
    rng = rng || Math.random;
    const A = state.academy;
    if (A.level <= 0) return { ok: false, message: '请先建立青训梯队。' };
    const sc = getAcademyScouting(state);
    const info = getAcademyInfo(state);
    if (info.scoutRemain > 0) return { ok: false, message: `球探网络休整中，还需 ${info.scoutRemain} 周才能再次招募。` };
    if (state.cash < sc.cost) return { ok: false, message: `球探费用不足（需要 ${sc.cost} 万）。` };
    if (info.slotsLeft <= 0) return { ok: false, message: '梯队名额已满，请先提拔或放弃现有青训选手。' };
    state.cash -= sc.cost;
    A.totalInvested = (A.totalInvested || 0) + sc.cost;
    A.lastScoutAt = absoluteWeek(state);
    A.scoutCountSeason = (A.scoutCountSeason || 0) + 1;
    const used = collectUsedNames(state);
    (state.youthSquad || []).forEach((p) => used.add(p.name));
    const candidates = [];
    for (let i = 0; i < sc.candidates; i++) {
      candidates.push(generateYouthProspect(state, rng, used, sc.quality + getAcademyTier(state).growth * 1.5));
    }
    state.youthIntake = { season: state.season, week: state.week, candidates, signed: [] };
    addNews(state, 'youth', `【青训招募】球探带回 ${candidates.length} 名试训苗子，前往「青训体系」查看并择优签约。`);
    return { ok: true, cost: sc.cost, candidates, message: `球探招募完成，共 ${candidates.length} 名候选苗子。` };
  }

  function youthSigningCost(p) {
    return Math.max(20, Math.round((p.potential - 60) * YOUTH.signingCostPerPot / 5) * 5);
  }

  function signYouth(state, playerId) {
    const intake = state.youthIntake;
    if (!intake) return { ok: false, message: '当前没有可签约的试训名单，请先发起球探招募。' };
    const p = intake.candidates.find((x) => x.id === playerId);
    if (!p) return { ok: false, message: '该苗子不在本次试训名单中。' };
    if (intake.signed.includes(playerId)) return { ok: false, message: '该苗子已签下。' };
    if (youthSlotsLeft(state) <= 0) return { ok: false, message: '梯队名额已满。' };
    const cost = youthSigningCost(p);
    if (state.cash < cost) return { ok: false, message: `签约费用不足（需要 ${cost} 万）。` };
    state.cash -= cost;
    state.academy.totalInvested = (state.academy.totalInvested || 0) + cost;
    state.academy.signed = (state.academy.signed || 0) + 1;
    intake.signed.push(playerId);
    p.teamId = state.clubId;
    (state.youthSquad = state.youthSquad || []).push(p);
    addNews(state, 'youth', `【青训签约】${p.name}（${ROLE_META[p.role].name}，${p.age} 岁，能力 ${p.ovr} / 潜力 ${p.potential}）加入青训梯队，签约费 ${cost} 万。`);
    return { ok: true, cost, player: p, message: `${p.name} 已加入青训梯队（签约费 ${cost} 万）。` };
  }

  // 每周青训培养：属性成长 + 梯队比赛经验 + 突破事件
  function applyYouthDevelopment(state, rng) {
    rng = rng || Math.random;
    const A = state.academy;
    if (!A || A.level <= 0 || !(state.youthSquad || []).length) return null;
    const tier = getAcademyTier(state);
    const coach = getAcademyCoach(state);
    const focus = getAcademyFocus(state);
    const budget = getAcademyBudget(state);
    const bonuses = getFacilityBonuses(state);
    const report = { week: state.week, gains: [], breakthroughs: [], games: 0, cost: getAcademyWeeklyCost(state) };
    A.weeklySpend = report.cost;

    (state.youthSquad || []).forEach((p) => {
      const before = p.ovr;
      const beforeExact = calcRoleOvr(p.attrs, p.role);
      const gap = p.potential - p.ovr;
      const ageF = p.age <= 18 ? 1.25 : p.age <= 20 ? 1.0 : 0.68;
      const potF = gap >= 10 ? 1.32 : gap >= 5 ? 1.06 : gap > 0 ? 0.72 : 0.3;
      let traitF = 1;
      if (p.trait === 'prodigy') traitF *= 1.18;
      if (p.trait === 'grinder') traitF *= 1.22;
      const f = 1.8 * GROWTH_PACE.youth * tier.growth * coach.growth * budget.mult * ageF * potF * traitF *
        (1 + bonuses.academyGrowth) * (0.8 + rng() * 0.4);
      const gains = [];
      Object.keys(focus.gains).forEach((attr) => {
        const inc = focus.gains[attr] * f;
        if (inc <= 0) return;
        p.attrs[attr] = clamp(p.attrs[attr] + inc, 30, 99);
        gains.push({ attr, inc: round2(inc) });
      });
      // 梯队比赛经验：额外小幅全属性成长
      if (tier.level >= 2) {
        p.academyGames = (p.academyGames || 0) + 1;
        report.games += 1;
        const exp = 0.05 * tier.growth * (0.7 + rng() * 0.6);
        ['mech', 'lane', 'fight', 'macro'].forEach((a) => { p.attrs[a] = clamp(p.attrs[a] + exp, 30, 99); });
      }
      // 偶尔的突破：天赋兑现
      let broke = false;
      if (gap > 2 && rng() < 0.035 * GROWTH_PACE.breakthrough * tier.level * coach.growth) {
        const boost = 0.6 + rng() * 1.1;
        ['mech', 'lane', 'fight', 'macro'].forEach((a) => { p.attrs[a] = clamp(p.attrs[a] + boost, 30, 99); });
        gains.push({ attr: 'breakthrough', inc: round2(boost * 4) });
        broke = true;
        report.breakthroughs.push({ name: p.name, role: p.role });
      }
      ['mech', 'lane', 'fight', 'macro', 'consistency', 'leadership'].forEach((a) => { p.attrs[a] = round2(p.attrs[a]); });
      refreshPlayer(p);
      p.value = 0;
      p.devPoints = round2((p.devPoints || 0) + sum(gains.map((g) => g.inc)));
      p.stamina = clamp(p.stamina - (budget.mult > 1 ? 4 : 2) + 3, 0, 100);
      p.form = clamp(p.form + (62 - p.form) * 0.12, 0, 100);
      p.morale = clamp(p.morale + (70 - p.morale) * 0.08, 0, 100);
      p.ready = p.age >= YOUTH.promoteMinAge && p.ovr >= YOUTH.promoteMinOvr;
      report.gains.push({ playerId: p.id, name: p.name, role: p.role, age: p.age, ovrBefore: before, ovrAfter: p.ovr, exactBefore: round2(beforeExact), exactAfter: round2(p.ovrExact), total: round2(p.ovr - before), delta: round2(p.ovrExact - beforeExact), breakthrough: broke });
      // 成长轨迹（保留最近 8 条，供选手档案展示）
      recordDevLog(p, state, beforeExact, p.ovrExact, { brk: broke, team: 'second' });
    });
    // 1.2.2：已编排 LDL 分部的梯队每周参加一轮 LDL 双循环；否则沿用 2 级以上教学赛
    if (ldlLineupReady(state)) {
      const ldlRes = playYouthLdlRound(state, rng);
      if (ldlRes) {
        report.ldl = ldlRes;
        report.scrim = { opponent: ldlRes.opponentName, win: ldlRes.win, score: ldlRes.score, ldl: true };
      }
    } else if (tier.level >= 2 && report.games > 0) {
      const avgOvr = (state.youthSquad || []).reduce((acc, x) => acc + x.ovr, 0) / Math.max(1, state.youthSquad.length);
      const winProb = clamp(0.38 + (avgOvr - 55) * 0.022 + tier.level * 0.03 + (coach.growth - 1) * 0.2, 0.18, 0.86);
      const win = rng() < winProb;
      const opp = pick(['RNG 青训营', 'EDG 青训营', 'TES 青训营', 'WBG 青训营', 'BLG 青训营', 'LNG 青训营', 'JDG 青训营'], rng);
      const wl = 1 + Math.floor(rng() * 3);
      const score = win ? `${wl} : ${Math.floor(rng() * wl)}` : `${Math.floor(rng() * wl)} : ${wl}`;
      report.scrim = { opponent: opp, win, score };
      A.lastScrim = { season: state.season || 1, week: state.week || 1, opponent: opp, win, score };
      A.scrimHistory = (Array.isArray(A.scrimHistory) ? A.scrimHistory : []).concat([Object.assign({}, A.lastScrim)]).slice(-8);
      if (win && rng() < 0.6) addNews(state, 'youth', `【梯队赛况】教学赛 ${report.scrim.score} 力克 ${opp}，青训营氛围火热。`);
    }
    report.gains.sort((a, b) => b.total - a.total);
    A.lastDevSummary = {
      season: state.season || 1, week: state.week || 1,
      totalGain: round2(report.gains.reduce((acc, g) => acc + (g.total || 0), 0)),
      breakthroughs: report.breakthroughs.length, games: report.games || 0,
      cost: report.cost, topName: report.gains[0] ? report.gains[0].name : null
    };
    if (report.breakthroughs.length) {
      addNews(state, 'youth', `【青训突破】${report.breakthroughs.map((b) => b.name).join('、')} 在梯队训练中迎来明显涨球。`);
    }
    return report;
  }

  // 重点特训：花钱即时提升单名青训选手（1.2.1：三种特训方案）
  function focusTrainYouth(state, playerId, rng) {
    rng = rng || Math.random;
    const p = (state.youthSquad || []).find((x) => x.id === playerId);
    if (!p) return { ok: false, message: '青训选手不存在。' };
    const prog = getAcademyProgram(state);
    if (state.cash < prog.cost) return { ok: false, message: `${prog.name}需要 ${prog.cost} 万。` };
    if (p.ovr >= p.potential) return { ok: false, message: `${p.name} 已触及当前潜力上限，建议提拔至一队继续成长。` };
    state.cash -= prog.cost;
    state.academy.totalInvested = (state.academy.totalInvested || 0) + prog.cost;
    const focus = getAcademyFocus(state);
    const before = p.ovr;
    const beforeExact = p.ovrExact != null ? p.ovrExact : calcRoleOvr(p.attrs, p.role);
    const potBefore = p.potential;
    Object.keys(focus.gains).forEach((attr) => {
      if (focus.gains[attr] <= 0) return;
      p.attrs[attr] = clamp(p.attrs[attr] + YOUTH.specialTrainGain * GROWTH_PACE.specialTrain * focus.gains[attr] * 3.2, 30, 99);
    });
    if (prog.id === 'scrim') {
      ['fight', 'macro'].forEach((a) => { p.attrs[a] = clamp(p.attrs[a] + 0.55, 30, 99); });
      p.academyGames = (p.academyGames || 0) + 1;
      p.morale = clamp(p.morale + prog.morale, 0, 100);
    } else if (prog.id === 'review') {
      ['macro', 'consistency'].forEach((a) => { p.attrs[a] = clamp(p.attrs[a] + 0.45, 30, 99); });
      p.morale = clamp(p.morale + prog.morale, 0, 100);
      if ((p.reviewCount || 0) < 2 && p.potential < 96) {
        p.potential += 1;
        p.reviewCount = (p.reviewCount || 0) + 1;
      }
    }
    ['mech', 'lane', 'fight', 'macro', 'consistency', 'leadership'].forEach((a) => { p.attrs[a] = round2(p.attrs[a]); });
    refreshPlayer(p);
    p.value = 0;
    p.stamina = clamp(p.stamina - (prog.id === 'scrim' ? 10 : 8), 0, 100);
    p.devPoints = round2((p.devPoints || 0) + (p.ovr - before));
    p.ready = p.age >= YOUTH.promoteMinAge && p.ovr >= YOUTH.promoteMinOvr;
    recordDevLog(p, state, beforeExact, p.ovrExact, { brk: p.potential > potBefore, team: 'second' });
    const potNote = p.potential > potBefore ? `，潜力 ${potBefore} → ${p.potential}` : '';
    addNews(state, 'youth', `【重点特训】${p.name} 完成${prog.name}，能力 ${before} → ${p.ovr}${potNote}。`);
    return { ok: true, cost: prog.cost, program: prog.id, before, after: p.ovr, potential: p.potential, message: `${p.name} 完成${prog.name}，能力 ${before} → ${p.ovr}${potNote}。` };
  }

  // 晋升至一队：完整流程的终点
  function promoteYouth(state, playerId) {
    const idx = (state.youthSquad || []).findIndex((x) => x.id === playerId);
    if (idx < 0) return { ok: false, message: '青训选手不存在。' };
    const p = state.youthSquad[idx];
    if (getUserRoster(state).length >= MAX_ROSTER) return { ok: false, message: `一队大名单已满（最多 ${MAX_ROSTER} 人），请先出售或解约球员。` };
    if (p.age < YOUTH.promoteMinAge) return { ok: false, message: `选手需年满 ${YOUTH.promoteMinAge} 岁才能升入一队。` };
    if (p.ovr < YOUTH.promoteMinOvr) return { ok: false, message: `能力需达到 ${YOUTH.promoteMinOvr} 才能升入一队（当前 ${p.ovr}），继续培养或重点特训。` };
    const cost = Math.max(15, Math.round(p.ovr * 1.4 / 5) * 5);
    if (state.cash < cost) return { ok: false, message: `转正签约需要 ${cost} 万。` };
    state.cash -= cost;
    delete p.youth;
    delete p.joinedSeason;
    delete p.joinedWeek;
    delete p.devPoints;
    delete p.ready;
    p.teamId = state.clubId;
    p.contractYears = 3;
    p.salary = Math.max(15, roundTo(expectedSalary(p) * 0.62, 5));
    p.form = clamp(p.form + 6, 0, 100);
    p.morale = clamp(p.morale + 10, 0, 100);
    p.stamina = 92;
    p.injuryWeeks = 0;
    refreshPlayer(p);
    state.rosters[state.clubId].push(p);
    state.youthSquad.splice(idx, 1);
    (state.promotionHistory = state.promotionHistory || []).push({
      season: state.season, week: state.week, name: p.name, role: p.role, age: p.age,
      ovr: p.ovr, potential: p.potential, academyGames: p.academyGames || 0, source: '青训梯队'
    });
    state.academy.promoted = (state.academy.promoted || 0) + 1;
    state.chemistry = clamp(state.chemistry - 1.5, 0, 100);
    ensureLineup(state);
    addNews(state, 'youth', `【晋升一队】青训出身的 ${p.name}（${ROLE_META[p.role].name}，${p.age} 岁，能力 ${p.ovr} / 潜力 ${p.potential}）正式升入一队！`);
    return { ok: true, cost, player: p, message: `${p.name} 已晋升至一队，签下 3 年新秀合同（年薪 ${p.salary} 万）。` };
  }

  /* ==================== 可选三队（预备队） ====================
     比二队更年轻的慢速培养池，不打断主线，可按需开设 / 停用；达标苗子可选拔进入二队。 */
  function getThirdTeamInfo(state) {
    const T = ensureThirdTeam(state);
    const A = state.academy || makeAcademyState();
    const remain = T.lastScoutAt == null ? 0 : Math.max(0, THIRD_TEAM.scoutCooldownWeeks - (absoluteWeek(state) - T.lastScoutAt));
    const candidates = T.intake ? (T.intake.candidates || []).filter((p) => !(T.intake.signed || []).includes(p.id)) : [];
    return {
      config: T, enabled: !!T.enabled, unlocked: A.level >= THIRD_TEAM.unlockTier,
      setupCost: THIRD_TEAM.setupCost, weeklyCost: THIRD_TEAM.weeklyCost,
      slots: THIRD_TEAM.squadSize, used: T.squad.length, slotsLeft: Math.max(0, THIRD_TEAM.squadSize - T.squad.length),
      scoutCost: THIRD_TEAM.scoutCost, scoutRemain: remain,
      pendingCands: candidates.length,
      canScout: !!T.enabled && remain === 0 && state.cash >= THIRD_TEAM.scoutCost && T.squad.length < THIRD_TEAM.squadSize,
      ready: T.squad.filter((p) => p.ready).length,
      promoteMinOvr: THIRD_TEAM.promoteMinOvr, promoteMinAge: THIRD_TEAM.promoteMinAge,
      games: T.games || 0, wins: T.wins || 0, promoted: T.promoted || 0,
      history: (T.history || []).slice().reverse()
    };
  }

  function setThirdTeamEnabled(state, enabled) {
    const T = ensureThirdTeam(state);
    const A = state.academy || makeAcademyState();
    if (enabled) {
      if (T.enabled) return { ok: true, message: '三队已在运行中。' };
      if (A.level < THIRD_TEAM.unlockTier) return { ok: false, message: `青训基地需达到 Lv.${THIRD_TEAM.unlockTier} 才能开设三队。` };
      const firstTime = !T.established;
      if (firstTime) {
        if (state.cash < THIRD_TEAM.setupCost) return { ok: false, message: `开设三队需要 ${THIRD_TEAM.setupCost} 万启动资金。` };
        state.cash -= THIRD_TEAM.setupCost;
        T.established = true;
      }
      T.enabled = true;
      T.weeklySpend = THIRD_TEAM.weeklyCost;
      addNews(state, 'youth', firstTime
        ? `【三队成立】${teamName(state.clubId)} 正式设立预备队（三队），每周运营投入 ${THIRD_TEAM.weeklyCost} 万，用于沉淀 15–18 岁年轻苗子。`
        : `【三队恢复】${teamName(state.clubId)} 恢复预备队（三队）运营。`);
      return { ok: true, cost: firstTime ? THIRD_TEAM.setupCost : 0, message: firstTime ? `三队（预备队）已成立，启动投入 ${THIRD_TEAM.setupCost} 万。` : '三队已恢复运营，无需重复缴纳启动费。' };
    }
    if (!T.enabled) return { ok: true, message: '三队尚未开启。' };
    T.enabled = false;
    T.weeklySpend = 0;
    addNews(state, 'youth', `【三队停用】${teamName(state.clubId)} 暂停三队运营，苗子与档案保留，可随时恢复。`);
    return { ok: true, message: '三队已停用（名单与档案保留，恢复无需重复缴纳启动费）。' };
  }

  function generateThirdTeamProspect(state, rng, used) {
    const T3 = THIRD_TEAM;
    const role = pick(ROLES, rng);
    const age = clamp(Math.round(T3.minAge + rng() * (T3.maxAge - T3.minAge + 1)), T3.minAge, T3.maxAge);
    const target = clamp(T3.baseOvr + gauss(rng) * 3.5, 38, 58);
    const p = generatePlayer(rng, {
      role, targetOvr: target, age, teamId: state.clubId, used, isStarter: false,
      forceTrait: rng() < 0.5 ? ['prodigy', 'grinder', 'steady', 'bigheart'] : null,
      contractYears: 3
    });
    p.potential = Math.round(clamp(T3.basePotential + gauss(rng) * 5 + (p.trait === 'prodigy' ? 4 : 0), p.ovr + 8, 92));
    p.salary = 0;
    p.value = 0;
    p.youth = true;
    p.thirdTeam = true;
    p.joinedSeason = state.season;
    p.joinedWeek = state.week;
    p.academyGames = 0;
    p.thirdGames = 0;
    p.devPoints = 0;
    p.ready = false;
    p.form = round1(clamp(54 + rng() * 12, 45, 78));
    p.morale = round1(clamp(66 + rng() * 14, 55, 88));
    p.stamina = 96;
    p.injuryWeeks = 0;
    refreshPlayer(p);
    return p;
  }

  function scoutThirdTeam(state, rng) {
    rng = rng || Math.random;
    const info = getThirdTeamInfo(state);
    if (!info.enabled) return { ok: false, message: '请先开设三队（预备队）。' };
    if (!info.unlocked) return { ok: false, message: `青训基地需达到 Lv.${THIRD_TEAM.unlockTier} 才能招募三队苗子。` };
    if (info.scoutRemain > 0) return { ok: false, message: `三队球探休整中，${info.scoutRemain} 周后可再次招募。` };
    if (state.cash < THIRD_TEAM.scoutCost) return { ok: false, message: `三队招募需要 ${THIRD_TEAM.scoutCost} 万。` };
    if (info.slotsLeft <= 0) return { ok: false, message: '三队名额已满。' };
    state.cash -= THIRD_TEAM.scoutCost;
    const T = ensureThirdTeam(state);
    T.lastScoutAt = absoluteWeek(state);
    const used = collectUsedNames(state);
    const candidates = Array.from({ length: 3 }, () => {
      const p = generateThirdTeamProspect(state, rng, used);
      used.add(p.name);
      return p;
    });
    T.intake = { season: state.season, week: state.week, candidates, signed: [] };
    addNews(state, 'youth', `【三队招募】预备队完成一轮球探试训，${candidates.length} 名年轻苗子等待签约。`);
    return { ok: true, candidates, message: `三队试训名单已出炉（${candidates.length} 人）。` };
  }

  function thirdTeamSigningCost(p) {
    return Math.max(15, Math.round((p.potential || 65) * THIRD_TEAM.signingCostPerPot / 5) * 5);
  }

  function signThirdTeam(state, playerId) {
    const T = ensureThirdTeam(state);
    if (!T.enabled) return { ok: false, message: '三队尚未开启。' };
    const intake = T.intake;
    const p = intake && (intake.candidates || []).find((x) => x.id === playerId);
    if (!p) return { ok: false, message: '该苗子不在三队试训名单中。' };
    if ((intake.signed || []).includes(playerId)) return { ok: false, message: '该苗子已签下。' };
    if (T.squad.length >= THIRD_TEAM.squadSize) return { ok: false, message: '三队名额已满。' };
    const cost = thirdTeamSigningCost(p);
    if (state.cash < cost) return { ok: false, message: `签约费需要 ${cost} 万。` };
    state.cash -= cost;
    intake.signed.push(playerId);
    p.teamId = state.clubId;
    T.squad.push(p);
    state.academy = state.academy || makeAcademyState();
    state.academy.totalInvested = (state.academy.totalInvested || 0) + cost;
    addNews(state, 'youth', `【三队签约】${p.name}（${ROLE_META[p.role].name}，${p.age} 岁，能力 ${p.ovr} / 潜力 ${p.potential}）加入预备队，签约费 ${cost} 万。`);
    return { ok: true, cost, player: p, message: `${p.name} 已加入三队（签约费 ${cost} 万）。` };
  }

  function releaseThirdTeam(state, playerId) {
    const T = ensureThirdTeam(state);
    const idx = T.squad.findIndex((x) => x.id === playerId);
    if (idx < 0) return { ok: false, message: '三队中找不到该选手。' };
    const p = T.squad[idx];
    T.squad.splice(idx, 1);
    addNews(state, 'youth', `【三队离队】预备队选手 ${p.name} 已离队。`);
    return { ok: true, player: p, message: `${p.name} 已离开三队。` };
  }

  function promoteThirdToSecond(state, playerId) {
    const T = ensureThirdTeam(state);
    if (!T.enabled) return { ok: false, message: '三队尚未开启。' };
    const idx = T.squad.findIndex((x) => x.id === playerId);
    if (idx < 0) return { ok: false, message: '三队中找不到该选手。' };
    const p = T.squad[idx];
    if (youthSlotsLeft(state) <= 0) return { ok: false, message: '二队（青训梯队）名额已满，请先晋升或释放苗子。' };
    if (p.age < THIRD_TEAM.promoteMinAge) return { ok: false, message: `需年满 ${THIRD_TEAM.promoteMinAge} 岁才能升入二队。` };
    if (p.ovr < THIRD_TEAM.promoteMinOvr) return { ok: false, message: `能力需达到 ${THIRD_TEAM.promoteMinOvr} 才能选拔进二队（当前 ${p.ovr}）。` };
    T.squad.splice(idx, 1);
    delete p.thirdTeam;
    p.youth = true;
    p.joinedSeason = state.season;
    p.joinedWeek = state.week;
    p.devPoints = 0;
    p.ready = p.age >= YOUTH.promoteMinAge && p.ovr >= YOUTH.promoteMinOvr;
    (state.youthSquad = state.youthSquad || []).push(p);
    T.promoted = (T.promoted || 0) + 1;
    (T.history = T.history || []).push({ season: state.season, week: state.week, name: p.name, role: p.role, age: p.age, ovr: p.ovr, potential: p.potential });
    addNews(state, 'youth', `【三队选拔】预备队 ${p.name}（${ROLE_META[p.role].name}，能力 ${p.ovr}）升入二队青训梯队。`);
    return { ok: true, player: p, message: `${p.name} 已从三队选拔进入二队。` };
  }

  function applyThirdTeamDevelopment(state, rng) {
    rng = rng || Math.random;
    const T = ensureThirdTeam(state);
    if (!T.enabled || !T.squad.length) { T.weeklySpend = 0; return null; }
    const A = state.academy || makeAcademyState();
    const tier = getAcademyTier(state);
    const coach = getAcademyCoach(state);
    const focus = getAcademyFocus(state);
    const bonuses = getFacilityBonuses(state);
    const report = { week: state.week, gains: [], cost: THIRD_TEAM.weeklyCost, scrim: null };
    T.weeklySpend = report.cost;
    const mult = GROWTH_PACE.thirdTeam * tier.growth * coach.growth * getAcademyBudget(state).mult * (1 + bonuses.academyGrowth);

    T.squad.forEach((p) => {
      const before = p.ovr;
      const beforeExact = p.ovrExact != null ? p.ovrExact : calcRoleOvr(p.attrs, p.role);
      const gap = p.potential - p.ovr;
      const potF = gap >= 10 ? 1.25 : gap >= 5 ? 1.0 : gap > 0 ? 0.65 : 0.25;
      const ageF = p.age <= 16 ? 1.15 : 1.0;
      const f = 1.8 * mult * potF * ageF * (0.8 + rng() * 0.4);
      Object.keys(focus.gains).forEach((attr) => {
        if (focus.gains[attr] <= 0) return;
        p.attrs[attr] = clamp(p.attrs[attr] + focus.gains[attr] * f, 30, 99);
      });
      ['mech', 'lane', 'fight', 'macro'].forEach((a) => { p.attrs[a] = clamp(p.attrs[a] + 0.04 * mult * (0.7 + rng() * 0.6), 30, 99); });
      ['mech', 'lane', 'fight', 'macro', 'consistency', 'leadership'].forEach((a) => { p.attrs[a] = round2(p.attrs[a]); });
      refreshPlayer(p);
      p.value = 0;
      p.thirdGames = (p.thirdGames || 0) + 1;
      p.ready = p.age >= THIRD_TEAM.promoteMinAge && p.ovr >= THIRD_TEAM.promoteMinOvr;
      p.stamina = clamp(p.stamina - 2 + 3, 0, 100);
      p.form = clamp(p.form + (60 - p.form) * 0.1, 0, 100);
      recordDevLog(p, state, beforeExact, p.ovrExact, { team: 'third' });
      report.gains.push({ playerId: p.id, name: p.name, role: p.role, age: p.age, ovrBefore: before, ovrAfter: p.ovr, exactBefore: round2(beforeExact), exactAfter: round2(p.ovrExact), delta: round2(p.ovrExact - beforeExact) });
    });

    // 与二队的内部对抗赛：给三队苗子额外的比赛经验与士气
    const second = state.youthSquad || [];
    const thirdAvg = T.squad.reduce((a, x) => a + x.ovr, 0) / T.squad.length;
    const secondAvg = second.length ? second.reduce((a, x) => a + x.ovr, 0) / second.length : thirdAvg + 10;
    const winProb = clamp(0.5 + (thirdAvg - secondAvg) * 0.03 + THIRD_TEAM.scrimWinBonus, 0.18, 0.82);
    const win = rng() < winProb;
    T.games = (T.games || 0) + 1;
    if (win) T.wins = (T.wins || 0) + 1;
    T.squad.forEach((p) => {
      p.morale = clamp(p.morale + (win ? 3 : -1), 0, 100);
      if (win) {
        ['mech', 'lane', 'fight', 'macro'].forEach((a) => { p.attrs[a] = clamp(p.attrs[a] + THIRD_TEAM.scrimWinBonus, 30, 99); });
        refreshPlayer(p);
      }
    });
    report.scrim = { win, opponent: '二队青训梯队', score: win ? '3 : 1' : '1 : 3' };
    A.lastThirdDev = { week: state.week, totalGain: round1(report.gains.reduce((a, g) => a + g.delta, 0)) };
    return report;
  }

  // 修改青训选手 ID（仅限尚未升入一队的梯队选手；不得与联赛现役/自由人/梯队/试训重名）
  function renameYouth(state, playerId, newName) {
    const p = (state.youthSquad || []).find((x) => x.id === playerId);
    if (!p) return { ok: false, message: '青训选手不存在（升入一队后 ID 固定，不可再修改）。' };
    const name = String(newName || '').trim();
    if (!name) return { ok: false, message: '请输入新的选手 ID。' };
    if (name.length > 14) return { ok: false, message: '选手 ID 最多 14 个字符。' };
    if (name === p.name) return { ok: false, message: '新 ID 与当前 ID 相同。' };
    const used = collectUsedNames(state);
    used.delete(p.name);
    if (used.has(name) || (RD.realIdBlocklist && RD.realIdBlocklist().has(name.toLowerCase())))
      return { ok: false, message: `ID「${name}」已被占用或属于历史真实选手，虚构选手请使用原创 ID。` };
    const old = p.name;
    p.name = name;
    addNews(state, 'youth', `【梯队更名】青训选手 ${old} 更名为 ${name}，将以新 ID 出战。`);
    return { ok: true, old, name, message: `${old} 已更名为 ${name}。` };
  }

  /* ==================== 存档身份体检与人工纠正 ====================
     旧存档里玩家可能自定义过撞名 ID（如把原创选手命名成 Chovy），
     迁移按名字归位后会误挂真实履历。这里提供按内部 id 的显式纠正与去重，
     全程不改 p.id，因此合同、首发、战绩与新闻引用都不会断。 */
  function playerPools(state) {
    const teamName = (tid) => {
      const t = (state.teams || []).find((x) => x.id === tid);
      return t ? t.name : tid;
    };
    const pools = [];
    Object.keys(state.rosters || {}).forEach((tid) => pools.push({ arr: state.rosters[tid] || [], source: 'roster', label: teamName(tid), teamId: tid }));
    pools.push({ arr: state.freeAgents || [], source: 'free', label: '自由市场' });
    pools.push({ arr: state.youthSquad || [], source: 'youth', label: '青训梯队' });
    if (state.youthIntake && state.youthIntake.candidates) pools.push({ arr: state.youthIntake.candidates, source: 'youth', label: '试训名单' });
    if (state.thirdTeam && Array.isArray(state.thirdTeam.squad)) pools.push({ arr: state.thirdTeam.squad, source: 'third', label: '三队预备队' });
    if (state.thirdTeam && state.thirdTeam.intake && state.thirdTeam.intake.candidates) pools.push({ arr: state.thirdTeam.intake.candidates, source: 'third', label: '三队试训名单' });
    if (state.intlLive && state.intlLive.rosters) Object.keys(state.intlLive.rosters).forEach((tid) => pools.push({ arr: state.intlLive.rosters[tid] || [], source: 'intl', label: '国际赛·' + teamName(tid) }));
    if (state.academy && state.academy.ldl && Array.isArray(state.academy.ldl.lineup)) pools.push({ arr: state.academy.ldl.lineup, source: 'youth', label: 'LDL 分部' });
    return pools;
  }
  function allStatePlayers(state) {
    const out = [];
    playerPools(state).forEach(({ arr, source, label }) => (arr || []).forEach((p) => {
      if (p && p.id && p.name) out.push({ p, source, label });
    }));
    return out;
  }
  function auditPlayerIdentities(state) {
    if (!state) return { total: 0, duplicates: [], suspected: [], blockedOriginals: [] };
    const all = allStatePlayers(state);
    const blocked = RD.realIdBlocklist ? RD.realIdBlocklist() : new Set();
    const byName = {};
    all.forEach((x) => {
      const k = String(x.p.name).toLowerCase();
      (byName[k] = byName[k] || []).push(x);
    });
    const brief = ({ p, source, label }) => ({
      id: p.id, name: p.name, real: p.real, realKey: p.realKey || null,
      source, label, ovr: p.ovr, role: p.role, nat: p.nat
    });
    const duplicates = Object.keys(byName).filter((k) => byName[k].length > 1)
      .map((k) => ({ name: byName[k][0].p.name, players: byName[k].map(brief) }));
    // 非历史联赛阵容里命中真实名录却被标成真实选手：可能是玩家自定义命名被误判
    const suspected = all.filter(({ p, source }) => source !== 'roster' && p.real === true && blocked.has(String(p.name).toLowerCase()))
      .map(brief);
    // 原创选手顶着真实名宿 ID（不挂履历，但显示上会混淆）
    const blockedOriginals = all.filter(({ p }) => p.real === false && blocked.has(String(p.name).toLowerCase()))
      .map(brief);
    return { total: all.length, duplicates, suspected, blockedOriginals };
  }
  function setPlayerRealFlag(state, pid, real, opts) {
    if (!state) return { ok: false, message: '存档无效。' };
    const found = allStatePlayers(state).find((x) => x.p.id === pid);
    if (!found) return { ok: false, message: '未找到该选手。' };
    const p = found.p;
    if (real) {
      const L = lore();
      const key = (opts && opts.realKey) || (L && L.canon ? L.canon(p.name) : p.name);
      if (!L || !L.get(key)) return { ok: false, message: `「${p.name}」不在真实选手名录中，无法恢复史实身份。` };
      p.real = true;
      p.realKey = key;
      p.honors = (p.honors || []).filter((h) => h && h.inGame);
      delete p.realCareer;
      L.applyToPlayer(p, state.year || ERA_YEAR);
      if (opts && opts.nat) p.nat = opts.nat;
      applyOrigin(p, state.year || ERA_YEAR);
      return { ok: true, name: p.name, realKey: key, message: `${p.name} 已恢复为史实选手，真实生涯与荣誉已重新载入。` };
    }
    p.real = false;
    p.realKey = null;
    cleanFictionalData(p);
    if (opts && opts.nat) p.nat = opts.nat;
    applyOrigin(p, state.year || ERA_YEAR);
    return { ok: true, name: p.name, message: `${p.name} 已标记为原创选手，史实履历与冠军荣誉已清除，显示 ID 保留。` };
  }
  // 真实选手改显示名保留 realKey（史实身份不丢）；原创选手改名禁止使用历史真实 ID
  function renamePlayer(state, pid, newName, opts) {
    if (!state) return { ok: false, message: '存档无效。' };
    const found = allStatePlayers(state).find((x) => x.p.id === pid);
    if (!found) return { ok: false, message: '未找到该选手。' };
    const p = found.p;
    const name = String(newName || '').trim();
    if (!name) return { ok: false, message: '请输入新的选手 ID。' };
    if (name.length > 14) return { ok: false, message: '选手 ID 最多 14 个字符。' };
    if (name === p.name) return { ok: false, message: '新 ID 与当前 ID 相同。' };
    const used = collectUsedNames(state);
    used.delete(p.name);
    if (used.has(name)) return { ok: false, message: `ID「${name}」已被存档内其他选手占用。` };
    const keepReal = p.real === true && !(opts && opts.forceOriginal);
    const blocked = RD.realIdBlocklist ? RD.realIdBlocklist() : new Set();
    if (!keepReal && blocked.has(name.toLowerCase()))
      return { ok: false, message: `ID「${name}」属于历史真实选手，原创选手请使用原创 ID。` };
    const old = p.name;
    p.name = name;
    if (!keepReal) { p.real = false; p.realKey = null; cleanFictionalData(p); }
    addNews(state, found.source === 'youth' ? 'youth' : 'contract',
      found.source === 'youth' ? `【梯队更名】青训选手 ${old} 更名为 ${name}，将以新 ID 出战。` : `【选手更名】${old} 更名为 ${name}。`);
    return { ok: true, old, name, real: p.real, message: `${old} 已更名为 ${name}。` };
  }
  // 一键处理重名：保留史实身份 / 历史阵容 / OVR 更高者，其余分配原创 ID 并解除真实身份
  function fixDuplicateIdentities(state) {
    if (!state) return { ok: false, renamed: [] };
    const audit = auditPlayerIdentities(state);
    const renamed = [];
    const all = allStatePlayers(state);
    const blocked = RD.realIdBlocklist ? RD.realIdBlocklist() : new Set();
    audit.duplicates.forEach((group) => {
      const rank = (x) => (x.real === true ? 100 : 0) + (x.source === 'roster' ? 10 : 0) + (x.ovr || 0) / 100;
      const sorted = group.players.slice().sort((a, b) => rank(b) - rank(a));
      const used = collectUsedNames(state);
      sorted.slice(1).forEach((x) => {
        const found = all.find((y) => y.p.id === x.id);
        if (!found) return;
        const p = found.p;
        p.real = false;
        p.realKey = null;
        cleanFictionalData(p);
        used.delete(p.name);
        let fresh = makeHandle(Math.random, used, { nat: 'CN' });
        if (!fresh || blocked.has(String(fresh).toLowerCase())) {
          fresh = `Rift${String(p.id || '').replace(/[^a-zA-Z0-9]/g, '').slice(-6)}`;
          used.add(fresh);
        }
        const old = p.name;
        p.name = fresh;
        applyOrigin(p, state.year || ERA_YEAR);
        renamed.push({ id: p.id, old, name: fresh, source: found.source, label: found.label });
      });
    });
    if (renamed.length) addNews(state, 'contract', `【存档体检】已为 ${renamed.length} 名重名选手分配原创 ID：${renamed.map((x) => `${x.old}→${x.name}`).join('、')}。`);
    return { ok: true, renamed };
  }

  function releaseYouth(state, playerId) {
    const idx = (state.youthSquad || []).findIndex((x) => x.id === playerId);
    if (idx < 0) return { ok: false, message: '青训选手不存在。' };
    const p = state.youthSquad[idx];
    state.youthSquad.splice(idx, 1);
    addNews(state, 'youth', `【梯队调整】${p.name} 离开青训梯队，进入自由市场。`);
    return { ok: true, message: `${p.name} 已离开青训梯队。` };
  }

  /* ======================================================================
     9.6 青训 LDL 分部（1.2.2）：5 人首发 · 11 支 LDL 队 · 22 轮双循环
     ====================================================================== */
  function makeYouthLdlState() {
    return {
      season: null, round: 0, lineup: {}, schedule: [], aiPairs: [], results: [],
      standings: {}, history: [], champion: 0, lastResult: null,
      honors: [], liveMode: false, liveCount: 0
    };
  }

  function youthLdlOwnId(state) { return 'YOUTH_' + (state.clubId || 'CUS'); }
  function youthLdlOwnName(state) {
    const own = (state.teams || []).find((t) => t.id === state.clubId);
    return (own ? own.name : '俱乐部') + ' 青训';
  }

  function ensureAcademyLdl(state) {
    const A = state.academy;
    if (!A) return makeYouthLdlState();
    const base = makeYouthLdlState();
    if (!A.ldl || typeof A.ldl !== 'object') A.ldl = base;
    const ldl = A.ldl;
    Object.keys(base).forEach((k) => { if (ldl[k] === undefined) ldl[k] = base[k]; });
    if (!ldl.lineup || typeof ldl.lineup !== 'object' || Array.isArray(ldl.lineup)) ldl.lineup = {};
    if (!Array.isArray(ldl.schedule)) ldl.schedule = [];
    if (!Array.isArray(ldl.results)) ldl.results = [];
    if (!Array.isArray(ldl.history)) ldl.history = [];
    if (!Array.isArray(ldl.honors)) ldl.honors = [];
    if (ldl.liveMode === undefined) ldl.liveMode = false;
    if (ldl.liveCount === undefined) ldl.liveCount = 0;
    if (!ldl.standings || typeof ldl.standings !== 'object') ldl.standings = {};
    if (ldl.season !== state.season || ldl.schedule.length !== YOUTH_LDL.roundsPerHalf * 2 ||
        !Array.isArray(ldl.aiPairs) || ldl.aiPairs.length !== YOUTH_LDL.roundsPerHalf * 2) {
      buildYouthLdlSchedule(state);
    }
    return ldl;
  }

  function applyLdlGameResult(standings, a, b, rng) {
    if (!a || !b || a.id === b.id) return null;
    const pa = a.isUser ? 0 : (a.baseOvr || 64);
    const pb = b.isUser ? 0 : (b.baseOvr || 64);
    const winA = pa === 0 ? false : (pb === 0 ? true : rng() < clamp(0.5 + (pa - pb) * 0.05, 0.16, 0.84));
    const winner = winA ? a : b, loser = winA ? b : a;
    const gl = rng() < 0.52 ? 0 : 1;
    const ws = standings[winner.id], ls = standings[loser.id];
    if (ws && ls) {
      ws.w += 1; ws.gw += 2; ws.gl += gl; ws.pts += YOUTH_LDL.winPoints + gl * YOUTH_LDL.gameWinPoints;
      ls.l += 1; ls.gw += gl; ls.gl += 2; ls.pts += gl * YOUTH_LDL.gameWinPoints;
    }
    return { winner: winner.id, loser: loser.id, score: `2 : ${gl}` };
  }

  function buildYouthLdlSchedule(state) {
    const ldl = ensureAcademyLdlRaw(state);
    const seed = (state.year || 2024) * 997 + String(state.clubId || 'CUS').split('').reduce((a, c) => a + c.charCodeAt(0), 0) * 31 + 17;
    const rng = seededRng(seed);
    const foes = buildSecondaryTeams(state.year, rng).map((t) => ({
      id: t.id, name: t.name, code: t.code, baseOvr: t.baseOvr, colors: t.colors
    }));
    const own = (state.teams || []).find((t) => t.id === state.clubId);
    const ownId = youthLdlOwnId(state);
    const ownTeam = { id: ownId, name: youthLdlOwnName(state), code: (own ? own.code : 'Y') + 'Y', baseOvr: 0, isUser: true };
    const all = [ownTeam].concat(foes);
    const standings = {};
    all.forEach((t) => {
      standings[t.id] = { id: t.id, name: t.name, code: t.code, w: 0, l: 0, gw: 0, gl: 0, pts: 0, isUser: !!t.isUser };
    });
    const rounds = [];
    const aiPairs = [];
    let order = all.slice();
    for (let r = 0; r < YOUTH_LDL.roundsPerHalf; r++) {
      const pairs = [];
      for (let i = 0; i < order.length / 2; i++) pairs.push([order[i], order[order.length - 1 - i]]);
      const userPair = pairs.find((pr) => pr[0].id === ownId || pr[1].id === ownId);
      const foe = userPair[0].id === ownId ? userPair[1] : userPair[0];
      rounds.push({ round: r + 1, opponentId: foe.id, opponentName: foe.name, opponentOvr: foe.baseOvr, home: userPair[0].id === ownId });
      aiPairs.push(pairs.filter((pr) => pr !== userPair).map((pr) => ({ a: { id: pr[0].id, baseOvr: pr[0].baseOvr, isUser: pr[0].isUser }, b: { id: pr[1].id, baseOvr: pr[1].baseOvr, isUser: pr[1].isUser } })));
      order = [order[0]].concat([order[order.length - 1]]).concat(order.slice(1, order.length - 1));
    }
    for (let r = 0; r < YOUTH_LDL.roundsPerHalf; r++) {
      const first = rounds[r];
      rounds.push({ round: YOUTH_LDL.roundsPerHalf + r + 1, opponentId: first.opponentId, opponentName: first.opponentName, opponentOvr: first.opponentOvr, home: !first.home });
      aiPairs.push(aiPairs[r].map((g) => ({ a: g.b, b: g.a })));
    }
    ldl.season = state.season;
    ldl.round = 0;
    ldl.schedule = rounds;
    ldl.aiPairs = aiPairs;
    ldl.results = [];
    ldl.standings = standings;
    ldl.lastResult = null;
    return ldl;
  }

  // 归一化但不触发赛程重建，供 buildYouthLdlSchedule 内部调用
  function ensureAcademyLdlRaw(state) {
    const A = state.academy;
    if (!A) return makeYouthLdlState();
    const base = makeYouthLdlState();
    if (!A.ldl || typeof A.ldl !== 'object') A.ldl = base;
    const ldl = A.ldl;
    Object.keys(base).forEach((k) => { if (ldl[k] === undefined) ldl[k] = base[k]; });
    return ldl;
  }

  function getLdlLineupPlayers(state) {
    const ldl = ensureAcademyLdl(state);
    const squad = state.youthSquad || [];
    return ROLES.map((role) => {
      const id = ldl.lineup[role];
      return id ? (squad.find((p) => p.id === id) || null) : null;
    });
  }

  function ldlLineupReady(state) {
    if ((state.academy && state.academy.level || 0) < YOUTH_LDL.minTier) return false;
    return getLdlLineupPlayers(state).every(Boolean);
  }

  function getLdlStandings(state) {
    const ldl = ensureAcademyLdl(state);
    return Object.values(ldl.standings || {}).sort((a, b) =>
      (b.pts - a.pts) || ((b.gw - b.gl) - (a.gw - a.gl)) || (b.w - a.w) || a.name.localeCompare(b.name)
    );
  }

  function getLdlInfo(state) {
    const ldl = ensureAcademyLdl(state);
    const standings = getLdlStandings(state);
    const ownId = youthLdlOwnId(state);
    const myRow = standings.find((x) => x.id === ownId) || { w: 0, l: 0, gw: 0, gl: 0, pts: 0 };
    return {
      ready: ldlLineupReady(state),
      lineup: getLdlLineupPlayers(state),
      next: ldl.schedule[ldl.round] || null,
      round: ldl.round, totalRounds: ldl.schedule.length,
      rank: standings.findIndex((x) => x.id === ownId) + 1,
      teams: standings.length,
      wins: myRow.w, losses: myRow.l, points: myRow.pts,
      standings, results: ldl.results.slice().reverse().slice(0, 8),
      history: ldl.history || [], champion: ldl.champion || 0,
      honors: getLdlHonors(state), review: buildLdlSeasonReview(state, standings.findIndex((x) => x.id === ownId) + 1),
      liveMode: !!ldl.liveMode,
      highlights: (ldl.results || []).slice(-6).reduce((acc, r) => acc.concat(r.highlights || []), []).slice(-6).reverse(),
      ownId, ownName: youthLdlOwnName(state),
      canAuto: (state.academy && state.academy.level || 0) >= YOUTH_LDL.minTier && (state.youthSquad || []).length >= YOUTH_LDL.lineupSize
    };
  }

  function setLdlLineup(state, role, playerId) {
    if (!ROLES.includes(role)) return { ok: false, message: '未知位置。' };
    const ldl = ensureAcademyLdl(state);
    const p = playerId ? (state.youthSquad || []).find((x) => x.id === playerId) : null;
    if (playerId && !p) return { ok: false, message: '该选手不在青训梯队。' };
    Object.keys(ldl.lineup).forEach((r) => { if (r !== role && ldl.lineup[r] === playerId) ldl.lineup[r] = null; });
    ldl.lineup[role] = p ? p.id : null;
    return { ok: true, message: p ? `${p.name} 已出任 LDL 分部 ${ROLE_META[role].name}。` : `已清空 LDL 分部 ${ROLE_META[role].name}。` };
  }

  function autoLdlLineup(state) {
    const ldl = ensureAcademyLdl(state);
    const squad = state.youthSquad || [];
    if ((state.academy && state.academy.level || 0) < YOUTH_LDL.minTier) return { ok: false, message: 'LDL 分部需先将青训梯队升级至「城市青训基地」。' };
    if (squad.length < YOUTH_LDL.lineupSize) return { ok: false, message: `至少需要 ${YOUTH_LDL.lineupSize} 名青训苗子才能组建 LDL 分部（当前 ${squad.length} 人）。` };
    const used = new Set();
    ROLES.forEach((role) => {
      const pool = squad.filter((p) => !used.has(p.id));
      const fit = pool.filter((p) => p.role === role).sort((a, b) => (b.ovr - a.ovr));
      const best = fit[0] || pool.sort((a, b) => b.ovr - a.ovr)[0];
      if (best) { used.add(best.id); ldl.lineup[role] = best.id; }
    });
    addNews(state, 'youth', '【LDL 分部】已按位置与能力自动编排 5 人首发名单，本周起参加 LDL 双循环赛程。');
    return { ok: true, count: used.size, message: `LDL 分部首发已自动编排（${used.size} 人）。` };
  }

  // 1.2.3 统一赛果结算：快模拟与直播共用一套积分、成长、战报与赛季荣誉口径
  function settleLdlMatch(state, match, outcome, rng) {
    rng = rng || Math.random;
    const ldl = ensureAcademyLdl(state);
    if (!ldlLineupReady(state) || ldl.round >= ldl.schedule.length) return null;
    const roundAi = Array.isArray(ldl.aiPairs) ? ldl.aiPairs[ldl.round] : null;
    if (roundAi) roundAi.forEach((g) => applyLdlGameResult(ldl.standings, g.a, g.b, rng));
    const lineup = getLdlLineupPlayers(state);
    const win = !!outcome.win;
    const gl = clamp(Number(outcome.gl) || 0, 0, 1);
    const score = win ? `2 : ${gl}` : `${gl} : 2`;
    const ownId = youthLdlOwnId(state);
    const ws = ldl.standings[ownId], ls = ldl.standings[match.opponentId];
    if (ws && ls) {
      if (win) {
        ws.w += 1; ws.gw += 2; ws.gl += gl; ws.pts += YOUTH_LDL.winPoints + gl * YOUTH_LDL.gameWinPoints;
        ls.l += 1; ls.gw += gl; ls.gl += 2; ls.pts += gl * YOUTH_LDL.gameWinPoints;
      } else {
        ws.l += 1; ws.gw += gl; ws.gl += 2; ws.pts += gl * YOUTH_LDL.gameWinPoints;
        ls.w += 1; ls.gw += 2; ls.gl += gl; ls.pts += YOUTH_LDL.winPoints + gl * YOUTH_LDL.gameWinPoints;
      }
    }
    const lineupRoles = {};
    ROLES.forEach((r, i) => { if (lineup[i]) lineupRoles[lineup[i].id] = r; });
    const res = {
      round: match.round, season: state.season || 1, week: state.week || 1,
      opponentId: match.opponentId, opponentName: match.opponentName, home: match.home,
      win, score, ourOvr: outcome.ourOvr || 0, oppOvr: outcome.oppOvr || 0,
      lineup: lineup.map((p) => p.id), lineupRoles, live: !!outcome.live,
      playerRatings: outcome.playerRatings || null, mvp: outcome.mvp || null,
      highlights: outcome.highlights || []
    };
    ldl.results.push(res);
    ldl.lastResult = res;
    ldl.round += 1;
    if (outcome.live) ldl.liveCount = (ldl.liveCount || 0) + 1;

    lineup.forEach((p) => {
      const before = p.ovr;
      const beforeExact = p.ovrExact != null ? p.ovrExact : calcRoleOvr(p.attrs, p.role);
      const boost = (YOUTH_LDL.weeklyGrowthBonus + (win ? YOUTH_LDL.winGrowthBonus : 0)) * GROWTH_PACE.ldlBonus * (0.8 + rng() * 0.4);
      ['mech', 'lane', 'fight', 'macro'].forEach((a) => { p.attrs[a] = clamp(p.attrs[a] + boost, 30, 99); });
      ['mech', 'lane', 'fight', 'macro', 'consistency', 'leadership'].forEach((a) => { p.attrs[a] = round2(p.attrs[a]); });
      refreshPlayer(p);
      p.value = 0;
      p.academyGames = (p.academyGames || 0) + 2 + gl;
      p.morale = clamp(p.morale + (win ? YOUTH_LDL.winMorale : YOUTH_LDL.lossMorale), 0, 100);
      p.ready = p.age >= YOUTH.promoteMinAge && p.ovr >= YOUTH.promoteMinOvr;
      recordDevLog(p, state, beforeExact, p.ovrExact, { ldl: true, team: 'second' });
    });

    const A = state.academy;
    A.lastScrim = { season: res.season, week: res.week, opponent: match.opponentName, win, score, ldl: true, live: !!outcome.live };
    A.scrimHistory = (Array.isArray(A.scrimHistory) ? A.scrimHistory : []).concat([Object.assign({}, A.lastScrim)]).slice(-8);
    addNews(state, 'youth', `【LDL 分部${outcome.live ? '· 新秀舞台' : ''}】第 ${match.round} 轮${match.home ? '主场' : '客场'}对阵 ${match.opponentName}，${win ? '力克' : '惜败'} ${score}（青训阵容均分 ${res.ourOvr} vs ${res.oppOvr}）。`);

    let seasonDone = false, rank = 0, honor = null;
    if (ldl.round >= ldl.schedule.length) {
      seasonDone = true;
      const standings = getLdlStandings(state);
      rank = standings.findIndex((x) => x.id === ownId) + 1;
      const review = buildLdlSeasonReview(state, rank);
      honor = {
        season: state.season, rank, w: ws ? ws.w : 0, l: ws ? ws.l : 0,
        champion: rank === 1, mvp: review.mvp, bestFive: review.bestFive,
        liveCount: review.liveGames
      };
      ldl.history.push({ season: state.season, rank, w: honor.w, l: honor.l, champion: rank === 1, mvp: review.mvp ? review.mvp.name : '' });
      ldl.honors = (ldl.honors || []).concat([honor]).slice(-12);
      if (rank === 1) ldl.champion = (ldl.champion || 0) + 1;
      if (rank <= 3) {
        state.fanbase = clamp(round1((state.fanbase || 0) + (rank === 1 ? 3.5 : rank === 2 ? 2 : 1)), 0, 100);
        state.boardConfidence = clamp(round1((state.boardConfidence || 0) + (rank === 1 ? 3 : 1.5)), 3, 100);
      }
      addNews(state, 'youth', `【LDL 赛季结算】青训分部第 ${state.season} 赛季排名第 ${rank} / ${standingsLen(ldl)}${rank <= 3 ? '，俱乐部声望与董事会信心提升。' : '。'}`);
    }
    return { res, seasonDone, rank, honor };
  }

  function playYouthLdlRound(state, rng) {
    rng = rng || Math.random;
    const ldl = ensureAcademyLdl(state);
    if (!ldlLineupReady(state) || ldl.round >= ldl.schedule.length) return null;
    const match = ldl.schedule[ldl.round];
    const lineup = getLdlLineupPlayers(state);
    const coach = getAcademyCoach(state);
    const bonus = (coach.growth - 1) * 2 + (match.home ? 0.8 : 0) + (state.academy.level || 0) * 2;
    const ourOvr = round1(lineup.reduce((acc, p) => acc + p.ovr, 0) / lineup.length + bonus);
    const oppOvr = round1((match.opponentOvr || 64) + (rng() - 0.5) * 2);
    const win = rng() < clamp(0.5 + (ourOvr - oppOvr) * 0.038, 0.14, 0.88);
    const gl = rng() < 0.52 ? 0 : 1;
    const settled = settleLdlMatch(state, match, { win, gl, ourOvr, oppOvr }, rng);
    return settled ? settled.res : null;
  }

  function buildLdlSeasonReview(state, rank) {
    const ldl = ensureAcademyLdl(state);
    const season = state.season || 1;
    const rows = (ldl.results || []).filter((r) => r.season === season);
    const agg = {};
    rows.forEach((r) => {
      const ratings = r.playerRatings || {};
      (r.lineup || []).forEach((pid) => {
        const p = (state.youthSquad || []).find((x) => x.id === pid);
        if (!p) return;
        const role = (r.lineupRoles && r.lineupRoles[pid]) || p.role;
        if (!agg[pid]) agg[pid] = { playerId: pid, name: p.name, role, total: 0, games: 0, best: 0 };
        const rt = Number(ratings && ratings[pid]);
        const val = Number.isFinite(rt) && rt > 0 ? rt : clamp(6.2 + (p.ovr - 62) * 0.055 + (r.win ? 0.45 : -0.25), 4.5, 9.8);
        agg[pid].total += val; agg[pid].games += 1;
        agg[pid].best = Math.max(agg[pid].best, val);
      });
    });
    const list = Object.values(agg).map((x) => Object.assign(x, { avg: round2(x.total / x.games) }));
    const byRole = {};
    list.slice().sort((a, b) => b.avg - a.avg).forEach((x) => { if (!byRole[x.role]) byRole[x.role] = x; });
    const bestFive = ROLES.map((r) => byRole[r]).filter(Boolean);
    const mvp = list.slice().sort((a, b) => (b.avg - a.avg) || (b.best - a.best))[0] || null;
    const highlights = rows.reduce((acc, r) => acc.concat(r.highlights || []), []).slice(0, 6);
    return { season, rank, games: rows.length, wins: rows.filter((r) => r.win).length, mvp, bestFive, highlights, liveGames: rows.filter((r) => r.live).length };
  }

  function getLdlHonors(state) {
    const ldl = ensureAcademyLdl(state);
    const honors = (ldl.honors || []).slice().reverse();
    return {
      honors, champion: ldl.champion || 0, seasons: honors.length,
      bestRank: honors.length ? Math.min.apply(null, honors.map((h) => h.rank)) : 0,
      liveCount: ldl.liveCount || 0, liveMode: !!ldl.liveMode
    };
  }

  // 1.2.3 新秀舞台：为 LDL 轮次构造独立模拟上下文，复用一队完整的 BO3 直播与交互式 BP
  function buildLdlLiveContext(state, rng) {
    rng = rng || Math.random;
    const ldl = ensureAcademyLdl(state);
    if (!ldlLineupReady(state) || ldl.round >= ldl.schedule.length) return null;
    const match = ldl.schedule[ldl.round];
    const ownId = youthLdlOwnId(state);
    const oppId = match.opponentId;
    const own = (state.teams || []).find((t) => t.id === state.clubId) || {};
    const foeTpl = (SECONDARY_TEAMS || []).find((t) => t.id === oppId) || {};
    const ownTeam = {
      id: ownId, code: (own.code || 'Y') + 'Y', name: youthLdlOwnName(state), en: 'YOUTH ACADEMY',
      glyph: 'Y', colors: { primary: (own.colors && own.colors.primary) || '#6C8CFF', secondary: (own.colors && own.colors.secondary) || '#15203A' },
      tier: 'D', tierLabel: 'LDL 青训分部', baseOvr: 0, rep: 1.5, fanbase: 20,
      tactics: { style: 'balanced', tempo: 'standard', focus: 'balanced' }
    };
    const oppTeam = {
      id: oppId, code: foeTpl.code || oppId, name: match.opponentName || foeTpl.name || oppId,
      en: foeTpl.en || '', glyph: foeTpl.glyph || 'L', colors: foeTpl.colors || { primary: '#D9824B', secondary: '#2B1B12' },
      tier: 'D', tierLabel: 'LDL', baseOvr: match.opponentOvr || 64, rep: 1.5, fanbase: 20,
      tactics: Object.assign({}, foeTpl.tactics || { style: 'balanced', tempo: 'standard', focus: 'balanced' })
    };
    const ownPlayers = getLdlLineupPlayers(state).map((p) => Object.assign({}, p, {
      teamId: ownId, attrs: Object.assign({}, p.attrs), champs: (p.champs || []).slice(),
      injuryWeeks: 0, stamina: clamp(p.stamina == null ? 88 : p.stamina, 70, 100),
      form: clamp(p.form == null ? 70 : p.form, 55, 95), morale: clamp(p.morale == null ? 70 : p.morale, 55, 95)
    }));
    const oppPlayers = ROLES.map((role) => {
      const base = clamp(Number(match.opponentOvr || 64) + (rng() - 0.5) * 4, 55, 82);
      const off = ROLE_ATTR_OFFSET[role] || {};
      const attrs = {};
      ['mech', 'lane', 'fight', 'macro', 'consistency', 'leadership'].forEach((k) => {
        attrs[k] = round2(clamp(base + (off[k] || 0) + (rng() - 0.5) * 4, 45, 90));
      });
      const p = {
        id: `LDLOPP_${oppId}_${role}`, name: `${oppTeam.code} · ${ROLE_META[role].name}`,
        role, teamId: oppId, age: 20, attrs,
        trait: pick(['steady', 'grinder', 'commander', 'none', 'none'], rng),
        champs: [], form: 68, morale: 70, stamina: 88, injuryWeeks: 0, foreign: false
      };
      refreshPlayer(p);
      return p;
    });
    const lineupIds = {};
    ROLES.forEach((r, i) => { if (ownPlayers[i]) lineupIds[r] = ownPlayers[i].id; });
    const simState = Object.assign({}, state, {
      clubId: ownId,
      teams: (state.teams || []).concat([ownTeam, oppTeam]),
      rosters: Object.assign({}, state.rosters, { [ownId]: ownPlayers, [oppId]: oppPlayers }),
      aiTactics: Object.assign({}, state.aiTactics, { [ownId]: Object.assign({}, ownTeam.tactics), [oppId]: Object.assign({}, oppTeam.tactics) }),
      aiChemistry: Object.assign({}, state.aiChemistry, { [ownId]: 62, [oppId]: 60 }),
      lineup: lineupIds, chemistry: 62,
      news: [], achievements: Object.assign({}, state.achievements || {})
    });
    activateLeague(simState);
    const series = simulateSeries(simState, ownId, oppId, 3, { rng });
    activateLeague(state);
    const ctx = { simState, ownTeam, oppTeam, ownId, oppId, match, round: ldl.round, ownPlayers };
    Object.defineProperty(series, '_ldl', { value: ctx, enumerable: false });
    return { series, ctx };
  }

  function applyLdlLiveResult(state, series, ctx) {
    if (!series || !ctx || !ctx.match) return null;
    const ownWins = series.winnerId === ctx.ownId ? series.homeWins : series.awayWins;
    const oppWins = series.winnerId === ctx.ownId ? series.awayWins : series.homeWins;
    const win = ownWins > oppWins;
    const gl = win ? oppWins : ownWins;
    const playerRatings = {}, highlights = [];
    (series.games || []).forEach((g, gi) => {
      (g.players && g.players.A ? g.players.A : []).forEach((row) => {
        if (!playerRatings[row.playerId]) playerRatings[row.playerId] = { total: 0, games: 0 };
        playerRatings[row.playerId].total += row.rating;
        playerRatings[row.playerId].games += 1;
      });
      const best = (g.players && g.players.A || []).slice().sort((a, b) => b.rating - a.rating)[0];
      if (best) highlights.push({ round: gi + 1, type: 'mvp', text: `第 ${gi + 1} 局 ${best.name}（${ROLE_META[best.role].name}）打出 ${best.rating} 分` });
      const key = (g.timeline || []).filter((e) => e.important && e.side === 'A' && ['penta', 'baron', 'fight'].indexOf(e.type) >= 0);
      if (key.length) highlights.push({ round: gi + 1, type: 'play', text: `第 ${gi + 1} 局 ${key[key.length - 1].text}` });
    });
    const ratingsOut = {};
    Object.keys(playerRatings).forEach((pid) => { ratingsOut[pid] = round2(playerRatings[pid].total / playerRatings[pid].games); });
    const mvp = series.mvp && series.mvp.teamId === ctx.ownId
      ? { playerId: series.mvp.playerId, name: series.mvp.name, avgRating: series.mvp.avgRating } : null;
    const ownOvr = round1(ctx.ownPlayers.reduce((s, p) => s + p.ovr, 0) / Math.max(1, ctx.ownPlayers.length));
    const oppOvr = round1(ctx.oppTeam.baseOvr || 64);
    return settleLdlMatch(state, ctx.match, {
      win, gl, ourOvr: ownOvr, oppOvr, live: true,
      playerRatings: ratingsOut, mvp, highlights: highlights.slice(0, 6)
    }, Math.random);
  }

  function standingsLen(ldl) { return Object.keys(ldl.standings || {}).length; }

  /* ======================================================================
     10. 随机事件
     ====================================================================== */
  function lineupStarterIds(state) {
    return new Set(Object.values(state.lineup || {}));
  }

  function findEventTarget(state, kind, rng, rosterOverride) {
    const roster = (rosterOverride || getUserRoster(state)).filter((p) => p.injuryWeeks === 0);
    if (!roster.length) return null;
    const starterIds = lineupStarterIds(state);
    if (kind === 'star') return roster.slice().sort((a, b) => b.ovr - a.ovr)[0];
    if (kind === 'young') {
      const young = roster.filter((p) => p.age <= 21);
      if (!young.length) return null;
      const benchYoung = young.filter((p) => !starterIds.has(p.id));
      return pick(benchYoung.length ? benchYoung : young, rng);
    }
    if (kind === 'bench') {
      const bench = roster.filter((p) => !starterIds.has(p.id));
      return bench.length ? pick(bench, rng) : null;
    }
    if (kind === 'lowStamina') {
      const low = roster.filter((p) => p.stamina < 58).sort((a, b) => a.stamina - b.stamina);
      return low[0] || null;
    }
    if (kind === 'lowForm') {
      const low = roster.filter((p) => p.form < 50).sort((a, b) => a.form - b.form);
      return low[0] || null;
    }
    if (kind === 'expiring') {
      const exp = roster.filter((p) => p.contractYears <= 1).sort((a, b) => (starterIds.has(b.id) ? 1 : 0) - (starterIds.has(a.id) ? 1 : 0) || b.ovr - a.ovr);
      return exp[0] || null;
    }
    return pick(roster, rng);
  }

  function userLosingStreak(state) {
    const user = state.clubId;
    const results = [];
    for (const wk of state.schedule) {
      const m = wk.matches.find((x) => x.homeId === user || x.awayId === user);
      if (m && m.played) results.push(m.winnerId === user);
    }
    let streak = 0;
    for (let i = results.length - 1; i >= 0; i--) { if (!results[i]) streak++; else break; }
    return streak;
  }

  const EVENTS = [
    {
      id: 'sponsor_add', title: '赞助商追加合作', tag: '商业', glyph: '商', weight: 8, needsTarget: null,
      cond: (s) => s.phase === 'regular' && s.week >= 3,
      text: () => '某运动饮料品牌看中了战队近期的曝光度，希望签下一份短期代言合同，但需要占用选手两个下午的拍摄时间。',
      choices: [
        { label: '签下短期代言', hint: '+120万 · 粉丝热度 +4 · 全队体能 -5、状态 -2', effects: { cash: 120, fanbase: 4, staminaAll: -5, formAll: -2 },
          result: () => '代言拍摄占用了两个下午，选手们略显疲惫，但俱乐部账户实打实多了 120 万。' },
        { label: '只参加一次线上活动', hint: '+50万 · 粉丝热度 +2 · 全队士气 +1', effects: { cash: 50, fanbase: 2, moraleAll: 1 },
          result: () => '一次轻松的线上直播活动，既赚了外快，也让队员们放松了不少。' },
        { label: '婉拒，专注训练', hint: '全队士气 +3 · 团队默契 +2', effects: { moraleAll: 3, chemistry: 2 },
          result: () => '你婉拒了商业邀约，把全部精力留给训练。选手们对管理层的专业态度表示认可。' }
      ]
    },
    {
      id: 'star_slump', title: '核心选手手感冰冷', tag: '状态', glyph: '冷', weight: 9, needsTarget: 'star',
      cond: (s) => s.phase === 'regular',
      text: (t) => `${t.name} 最近在训练赛中频频失误，招牌英雄的命中率明显下滑，教练组开始担心他的竞技状态。`,
      choices: [
        { label: '加练到深夜找回手感', hint: `${'{target}'} 状态 +8、体能 -12、士气 -2`, effects: { target: { form: 8, stamina: -12, morale: -2 } },
          result: (t) => `${t.name} 在训练室练到凌晨，手感有所回暖，但黑眼圈也藏不住了。` },
        { label: '请心理教练一对一疏导', hint: '-30万 · {target} 状态 +6、士气 +6', effects: { cash: -30, target: { form: 6, morale: 6 } },
          result: (t) => `心理教练帮 ${t.name} 卸下了包袱。他笑着说：“下一场看我的。”` },
        { label: '安排一天假期', hint: '{target} 状态 +3、士气 +4 · 团队默契 +1', effects: { target: { form: 3, morale: 4 }, chemistry: 1 },
          result: (t) => `你给 ${t.name} 放了一天假。归队时，他看起来轻松了许多。` }
      ]
    },
    {
      id: 'locker_clash', title: '更衣室出现分歧', tag: '更衣室', glyph: '争', weight: 7, needsTarget: null,
      cond: (s) => s.phase === 'regular' && getUserRoster(s).length >= 6,
      text: () => '复盘会上，上野两位选手因为一波资源团的决策爆发争执，气氛一度降到冰点。',
      choices: [
        { label: '公开各打五十大板', hint: '团队默契 -3 · 士气 -2 · 董事会 +2 · 状态 +1', effects: { chemistry: -3, moraleAll: -2, board: 2, formAll: 1 },
          result: () => '你各罚了两人一顿，训练场安静了下来，但空气里仍有一丝火药味。' },
        { label: '私下调解，明确指挥权', hint: '-15万 · 团队默契 +6 · 全队士气 +2', effects: { cash: -15, chemistry: 6, moraleAll: 2 },
          result: () => '你带着两人吃了顿夜宵，把指挥权归属摊开讲清楚。心结解开，配合反而更默契了。' },
        { label: '训练赛用表现说话', hint: '团队默契 +2 · 全队状态 +2 · 全队体能 -4', effects: { chemistry: 2, formAll: 2, staminaAll: -4 },
          result: () => '你安排了一场高强度对抗训练赛。两人在场上真刀真枪地较量，最后击掌言和。' }
      ]
    },
    {
      id: 'rookie_plea', title: '青训小将请战', tag: '青训', glyph: '青', weight: 9, needsTarget: 'young',
      cond: (s) => s.phase === 'regular' && getUserRoster(s).some((p) => p.age <= 21),
      text: (t) => `年轻小将 ${t.name} 主动敲开了经理室的门，他希望得到更多与一队合练甚至登场比赛的机会。`,
      choices: [
        { label: '承诺进入轮换，安排一队合练', hint: '{target} 士气 +10、状态 +5、运营 +0.4 · 团队默契 -1', effects: { target: { morale: 10, form: 5, attr: { macro: 0.4 } }, chemistry: -1 },
          result: (t) => `${t.name} 兴奋地加入了主力轮换组。老将们嘴上抱怨，训练里却开始主动带着他跑图。` },
        { label: '下放二队继续磨炼', hint: '{target} 对线 +0.3、操作 +0.3、士气 -4', effects: { target: { morale: -4, attr: { lane: 0.3, mech: 0.3 } } },
          result: (t) => `${t.name} 有些不甘心地去了二队。不过在那里，他得到了充足的上场时间。` }
      ]
    },
    {
      id: 'fatigue_warning', title: '体能教练亮起红灯', tag: '医疗', glyph: '疲', weight: 9, needsTarget: 'lowStamina',
      cond: (s) => s.phase === 'regular',
      text: (t) => `体能教练把一份报告放在你桌上：${t.name} 的疲劳指数已经接近临界点，继续高强度出战受伤风险很高。`,
      choices: [
        { label: '减少训练量，强制恢复', hint: '{target} 体能 +24、状态 -2 · 团队默契 -1', effects: { target: { stamina: 24, form: -2 }, chemistry: -1 },
          result: (t) => `${t.name} 被按在理疗室里休息了两天，体能明显回升。` },
        { label: '轮换休息，并重新演练体系', hint: '{target} 体能 +18 · 全队状态 +1 · 战术熟练度 +3', effects: { target: { stamina: 18 }, formAll: 1, tacticMastery: 3 },
          result: (t) => `${t.name} 暂时退出对抗训练，球队也借机重新演练了几套战术。` },
        { label: '让他咬牙坚持', hint: '{target} 体能 +8、状态 +2、士气 -2 · 董事会 +1、资金 -8万', effects: { cash: -8, board: 1, target: { stamina: 8, form: 2, morale: -2 } },
          result: (t) => `你请了最好的理疗师给 ${t.name} 做紧急恢复。他嘴上没说什么，心里却有些不满。` }
      ]
    },
    {
      id: 'patch_update', title: '版本更新：下路影响力上升', tag: '版本', glyph: '版', weight: 8, needsTarget: null,
      cond: (s) => s.phase === 'regular' && s.week >= 4,
      text: () => '新版本加强了暴击装备与软辅英雄，下路的战术权重明显提升。教练组需要决定如何应对。',
      choices: [
        { label: '全队加练下路体系', hint: '全队状态 +3 · 战术熟练度 +5 · 全队体能 -4', effects: { formAll: 3, tacticMastery: 5, staminaAll: -4 },
          result: () => '全队加练了下路四包二与小龙团体系，战术库更加丰富。' },
        { label: '请数据分析中心深度拆解', hint: '-40万 · 战术熟练度 +9 · 全队运营 +0.2 · 团队默契 +2', effects: { cash: -40, tacticMastery: 9, attrAll: { macro: 0.2 }, chemistry: 2 },
          result: () => '数据团队连夜产出了一份 40 页的版本报告，选手们对新版本的理解上了一个台阶。' },
        { label: '以我为主，保持原有节奏', hint: '团队默契 +3 · 全队体能 +4', effects: { chemistry: 3, staminaAll: 4 },
          result: () => '你选择相信自己的体系。选手们得到了更多休息时间，心态平稳。' }
      ]
    },
    {
      id: 'streaming_offer', title: '直播平台抛来橄榄枝', tag: '商业', glyph: '播', weight: 7, needsTarget: 'star',
      cond: (s) => s.phase === 'regular',
      text: (t) => `某直播平台希望以 ${t.name} 为核心打造签约主播阵容，报价相当诱人，但直播时长要求不低。`,
      choices: [
        { label: '签下全队直播约', hint: '+150万 · 粉丝热度 +6 · {target} 士气 -4 · 全队状态 -3、体能 -4', effects: { cash: 150, fanbase: 6, formAll: -3, staminaAll: -4, target: { morale: -4 } },
          result: (t) => `全队签下了直播合同，热度水涨船高。${t.name} 虽然赚得盆满钵满，却私下抱怨训练时间被挤压。` },
        { label: '只安排每月两次公益直播', hint: '+40万 · 粉丝热度 +5 · 全队士气 +1', effects: { cash: 40, fanbase: 5, moraleAll: 1 },
          result: () => '轻松的公益直播既维持了曝光，也没有占用太多训练时间。' },
        { label: '全部婉拒，专注赛场', hint: '全队状态 +3、士气 +1 · 粉丝热度 -2', effects: { formAll: 3, moraleAll: 1, fanbase: -2 },
          result: () => '你回绝了平台，选手们得以心无旁骛地投入训练。' }
      ]
    },
    {
      id: 'fan_meetup', title: '粉丝见面会提案', tag: '运营', glyph: '粉', weight: 6, needsTarget: null,
      cond: (s) => s.phase === 'regular' && s.fanbase >= 35,
      text: () => '运营团队提交了本月的粉丝互动方案，希望进一步拉近战队与主场观众的距离。',
      choices: [
        { label: '周末举办线下见面会', hint: '-25万 · 粉丝热度 +9 · 全队士气 +3 · 全队体能 -3', effects: { cash: -25, fanbase: 9, moraleAll: 3, staminaAll: -3 },
          result: () => '见面会现场座无虚席，选手们和粉丝打成一片，主场氛围更加火热。' },
        { label: '改为线上直播互动', hint: '+15万 · 粉丝热度 +4 · 全队士气 +1 · 全队体能 -2', effects: { cash: 15, fanbase: 4, moraleAll: 1, staminaAll: -2 },
          result: () => '一场两个小时的线上互动，弹幕刷屏，礼物不断，运营团队笑开了花。' },
        { label: '取消活动，封闭集训', hint: '全队状态 +2 · 团队默契 +2 · 粉丝热度 -4', effects: { formAll: 2, chemistry: 2, fanbase: -4 },
          result: () => '你取消了活动，把时间留给封闭集训。部分粉丝在官博下表达了不满。' }
      ]
    },
    {
      id: 'gear_failure', title: '训练室外设集体故障', tag: '后勤', glyph: '设', weight: 6, needsTarget: null,
      cond: (s) => s.phase === 'regular',
      text: () => '训练室多套键鼠与显示器出现延迟和断触问题，选手们抱怨训练体验受到严重影响。',
      choices: [
        { label: '立刻采购顶级外设', hint: '-35万 · 全队状态 +2、士气 +3', effects: { cash: -35, formAll: 2, moraleAll: 3 },
          result: () => '全新的顶级外设当天送达，选手们摩拳擦掌，训练效率肉眼可见地提升了。' },
        { label: '临时借用赞助商设备', hint: '-10万 · 全队状态 -2、体能 -2', effects: { cash: -10, formAll: -2, staminaAll: -2 },
          result: () => '你从赞助商那里借来一批备用设备，虽然型号不统一，但至少能凑合训练。' },
        { label: '将就使用，赛季结束再换', hint: '全队状态 -4、体能 -5', effects: { formAll: -4, staminaAll: -5 },
          result: () => '你决定把钱花在刀刃上。只是训练室里此起彼伏的抱怨声，一时半会儿停不下来。' }
      ]
    },
    {
      id: 'media_provocation', title: '对手赛前放话挑衅', tag: '舆论', glyph: '论', weight: 7, needsTarget: null,
      cond: (s) => s.phase === 'regular' && s.week <= 19,
      text: () => '下一轮对手的核心选手在采访中公开嘲讽我们“只会打训练赛”，言论迅速登上热搜。',
      choices: [
        { label: '教练组公开回击', hint: '全队士气 +4、状态 +2 · 粉丝热度 +4 · 董事会 -2', effects: { moraleAll: 4, formAll: 2, fanbase: 4, board: -2 },
          result: () => '你的回应金句频出，粉丝拍手叫好，但也引来了联盟方面的关注。' },
        { label: '闭门加练，用比赛回应', hint: '全队状态 +3 · 团队默契 +2 · 战术熟练度 +3 · 全队体能 -5', effects: { formAll: 3, chemistry: 2, tacticMastery: 3, staminaAll: -5 },
          result: () => '你没有打嘴仗，而是带着队伍加练到深夜。选手们憋着一口气，等待赛场上了结恩怨。' },
        { label: '一笑置之', hint: '全队士气 +1、状态 +1 · 粉丝热度 -1', effects: { moraleAll: 1, formAll: 1, fanbase: -1 },
          result: () => '你让选手们关掉社交媒体。外界觉得不够硬气，但队内氛围没有受到影响。' }
      ]
    },
    {
      id: 'double_training', title: '教练组提议加练', tag: '训练', glyph: '练', weight: 6, needsTarget: null,
      cond: (s) => s.phase === 'regular',
      text: () => '本周赛程相对宽松，教练组提交了一份强化训练方案，希望利用空档再抠一抠细节。',
      choices: [
        { label: '批准高强度加练', hint: '全队操作/对线/团战小幅提升 · 全队体能 -14、状态 -2', effects: { attrAll: { mech: 0.25, lane: 0.22, fight: 0.22 }, staminaAll: -14, formAll: -2 },
          result: () => '训练强度拉满，选手们的操作细节有所精进，但走出训练室时个个脚步虚浮。' },
        { label: '按原计划执行', hint: '全队体能 +4、状态 +2', effects: { staminaAll: 4, formAll: 2 },
          result: () => '你选择让队伍保持节奏。充足的休息让选手们精神饱满。' }
      ]
    },
    {
      id: 'board_pressure', title: '董事会紧急约谈', tag: '董事会', glyph: '董', weight: 10, needsTarget: null,
      cond: (s) => s.phase === 'regular' && s.week >= 3 && (s.boardConfidence < 45 || userLosingStreak(s) >= 3),
      text: (t, s) => `连续的不理想表现让董事会坐不住了。主席在会议室里盯着你：“${s.managerName}，我们需要一个解释，也需要一个计划。”`,
      choices: [
        { label: '立下军令状：下一场必须打出内容', hint: '董事会 +4 · 全队士气 +3、状态 +2 · 全队体能 -4', effects: { board: 4, moraleAll: 3, formAll: 2, staminaAll: -4 },
          result: () => '你拍着胸脯立下军令状。消息传到训练室，选手们既紧张又兴奋。' },
        { label: '提交长期重建方案，请求耐心', hint: '董事会 +3 · 全队士气 -2 · 资金 +80万（获批特别预算）', effects: { board: 3, moraleAll: -2, cash: 80 },
          result: () => '董事会勉强认可了你的长期规划，并批下一笔 80 万的特别运营预算。' },
        { label: '主动揽责，保护选手', hint: '董事会 +5 · 全队士气 +4 · 粉丝热度 +3 · 全队状态 -1', effects: { board: 5, moraleAll: 4, fanbase: 3, formAll: -1 },
          result: () => '你在发布会上把输球责任全部揽到自己身上。选手们看在眼里，纷纷表态要为你拼命。' }
      ]
    },
    {
      id: 'contract_rumor', title: '续约流言登上热搜', tag: '合同', glyph: '约', weight: 8, needsTarget: 'expiring',
      cond: (s) => s.phase === 'regular' && getUserRoster(s).some((p) => p.contractYears <= 1),
      text: (t) => `${t.name} 的合同即将到期，多家俱乐部被曝与其经纪人接触，流言迅速登上热搜。`,
      choices: [
        { label: '公开表态：他是非卖品', hint: '{target} 士气 +8 · 董事会 +2 · 粉丝热度 +3', effects: { target: { morale: 8 }, board: 2, fanbase: 3 },
          result: (t) => `你在采访中明确表示 ${t.name} 是球队基石。球迷吃下定心丸，选手本人也备受鼓舞。` },
        { label: '向球员承诺顶薪计划', hint: '{target} 士气 +6 · 团队默契 +2 · 粉丝热度 +1', effects: { target: { morale: 6 }, chemistry: 2, fanbase: 1 },
          result: (t) => `你与 ${t.name} 进行了一次坦诚的对话，承诺赛季结束后送上顶薪合同。` },
        { label: '冷处理，专注比赛', hint: '{target} 士气 -5、状态 -3 · 团队默契 -2', effects: { target: { morale: -5, form: -3 }, chemistry: -2 },
          result: (t) => `你要求所有人不要回应流言。${t.name} 嘴上答应，训练时却明显心不在焉。` }
      ]
    },
    {
      id: 'medical_plan', title: '运动康复新方案', tag: '医疗', glyph: '医', weight: 6, needsTarget: 'star',
      cond: (s) => s.phase === 'regular',
      text: () => '合作医院推荐了一套全新的运动康复方案，包含低温舱与筋膜理疗，能帮助选手更快恢复。',
      choices: [
        { label: '引入全套理疗服务', hint: '-50万 · 全队体能 +16 · 伤病恢复加速 1 周', effects: { cash: -50, staminaAll: 16, healInjured: 1 },
          result: () => '全套理疗设备进驻基地，选手们的疲劳感一扫而空，伤员也看到了提前复出的希望。' },
        { label: '只为核心选手购买体验套餐', hint: '-20万 · 核心选手 体能 +15、状态 +3', effects: { cash: -20, target: { stamina: 15, form: 3 } },
          result: (t) => `${t.name} 体验完低温舱后直呼“像换了个人”，训练状态明显回升。` },
        { label: '维持现有方案', hint: '团队默契 +1 · 全队体能 +2', effects: { chemistry: 1, staminaAll: 2 },
          result: () => '你决定不折腾，把预算留到更需要的地方。' }
      ]
    },
    {
      id: 'player_late', title: '选手深夜排位被罚款', tag: '纪律', glyph: '纪', weight: 6, needsTarget: 'random',
      cond: (s) => s.phase === 'regular' && getUserRoster(s).length >= 5,
      text: (t) => `${t.name} 因通宵排位导致次日训练迟到，按照队规应当接受处罚。`,
      choices: [
        { label: '队内通报批评并罚款', hint: '+5万 · {target} 士气 -5 · 董事会 +2 · 全队状态 +1', effects: { cash: 5, board: 2, formAll: 1, target: { morale: -5 } },
          result: (t) => `${t.name} 黑着脸交了罚款。队内纪律得到重申，其他选手也收敛了不少。` },
        { label: '私下谈话，帮助调整作息', hint: '-10万 · {target} 士气 +3、状态 +3、体能 +5', effects: { cash: -10, target: { morale: 3, form: 3, stamina: 5 } },
          result: (t) => `你和 ${t.name} 聊了很久，并请营养师为他定制了作息表。他保证不再犯同样的错误。` },
        { label: '安排体能教练监督作息', hint: '-15万 · {target} 体能 +10、状态 +2 · 团队默契 +1', effects: { cash: -15, target: { stamina: 10, form: 2 }, chemistry: 1 },
          result: (t) => `体能教练接管了 ${t.name} 的作息管理，几天下来他的精神状态好了很多。` }
      ]
    },
    {
      id: 'sponsor_big', title: '头部品牌抛来赞助', tag: '商业', glyph: '赞', weight: 6, needsTarget: null,
      cond: (s) => s.phase === 'regular' && s.week >= 6 && s.fanbase >= 55,
      text: () => '一家头部汽车品牌希望成为战队首席赞助商，他们的品牌团队已经准备好了官宣海报。',
      choices: [
        { label: '签下一年期首席赞助', hint: '+220万 · 粉丝热度 +5 · 全队士气 +2、状态 -1', effects: { cash: 220, fanbase: 5, moraleAll: 2, formAll: -1 },
          result: () => '官宣微博冲上热搜，220 万赞助款到账，俱乐部商业价值再上一个台阶。' },
        { label: '只签短约，保持灵活', hint: '+120万 · 全队士气 +2', effects: { cash: 120, moraleAll: 2 },
          result: () => '你签下一份灵活的短期合同，既拿到了现金，也为未来留足了谈判空间。' }
      ]
    },
    {
      id: 'bootcamp', title: '韩国集训邀请', tag: '训练', glyph: '训', weight: 6, needsTarget: null,
      cond: (s) => s.phase === 'regular' && s.week >= 4 && s.week <= 16,
      text: (t, s) => `一家首尔电竞学院发来邀请，希望战队前往韩国进行为期五天的封闭集训，与 ${(s && s.year < 2015 ? 'OGN' : 'LCK')} 青训队伍约训。`,
      choices: [
        { label: '全队赴韩集训', hint: '-80万 · 团队默契 +8 · 战术熟练度 +7 · 全队团战 +0.3 · 体能 -10、状态 -2', effects: { cash: -80, chemistry: 8, tacticMastery: 7, attrAll: { fight: 0.3 }, staminaAll: -10, formAll: -2 },
          result: () => '五天的高强度中韩对抗赛让队伍脱胎换骨，虽然舟车劳顿，但收获远超预期。' },
        { label: '只派替补与教练组前往', hint: '-30万 · 战术熟练度 +4 · 替补阵容小幅成长 · 全队状态 +1', effects: { cash: -30, tacticMastery: 4, formAll: 1, benchAttr: { mech: 0.25, lane: 0.25, macro: 0.25 } },
          result: () => '替补队员和教练组带回了先进的训练方法，一队主力则得到了宝贵的休整时间。' },
        { label: '婉拒邀请', hint: '全队体能 +5、士气 +1', effects: { staminaAll: 5, moraleAll: 1 },
          result: () => '你婉拒了邀请，让队伍留在基地按部就班地备战。' }
      ]
    },
    {
      id: 'charity', title: '城市电竞公益赛', tag: '运营', glyph: '益', weight: 5, needsTarget: null,
      cond: (s) => s.phase === 'regular',
      text: () => '本地电竞协会邀请战队参加一场公益表演赛，全部收益将捐赠给青少年电竞发展基金。',
      choices: [
        { label: '全队出战公益赛', hint: '-15万 · 粉丝热度 +8 · 全队士气 +3、体能 -4', effects: { cash: -15, fanbase: 8, moraleAll: 3, staminaAll: -4 },
          result: () => '公益赛气氛热烈，选手们和粉丝组队互动，战队的城市好感度大幅提升。' },
        { label: '捐款但不出战', hint: '-40万 · 粉丝热度 +5 · 董事会 +1', effects: { cash: -40, fanbase: 5, board: 1 },
          result: () => '俱乐部直接捐出一笔善款，既支持了公益，也没有打乱训练计划。' },
        { label: '婉拒', hint: '全队士气 +2 · 粉丝热度 -2', effects: { moraleAll: 2, fanbase: -2 },
          result: () => '你婉拒了邀请，让队伍专心备战。部分网友觉得俱乐部“不够有社会责任感”。' }
      ]
    },
    {
      id: 'analyst_report', title: '数据团队提交对手报告', tag: '战术', glyph: '析', weight: 6, needsTarget: null,
      cond: (s) => s.phase === 'regular',
      text: () => '数据分析中心提交了一份针对下一轮对手的深度报告，里面详细拆解了对手的视野习惯与资源团站位。',
      choices: [
        { label: '组织全队深度学习', hint: '战术熟练度 +6 · 团队默契 +1 · 全队体能 -3', effects: { tacticMastery: 6, chemistry: 1, staminaAll: -3 },
          result: () => '两个小时的录像分析课，选手们把对手的习惯记得滚瓜烂熟。' },
        { label: '只给教练组参考', hint: '战术熟练度 +3 · 全队状态 +1', effects: { tacticMastery: 3, formAll: 1 },
          result: () => '教练组消化了报告内容，并把它融入到接下来的训练安排里。' },
        { label: '暂时搁置，自由训练', hint: '全队士气 +2、状态 +2', effects: { moraleAll: 2, formAll: 2 },
          result: () => '你让选手们按自己的节奏调整。放松下来后，训练氛围反而更好了。' }
      ]
    },
    {
      id: 'star_award', title: '核心选手当选周最佳', tag: '荣誉', glyph: '奖', weight: 5, needsTarget: 'star',
      cond: (s) => s.phase === 'regular' && s.week >= 5,
      text: (t) => `${t.name} 凭借上周的统治级表现当选联赛周最佳选手，联盟官方已经发来了采访邀约。`,
      choices: [
        { label: '全队加餐庆祝', hint: '-10万 · 全队士气 +4 · 团队默契 +3 · {target} 士气 +3', effects: { cash: -10, moraleAll: 4, chemistry: 3, target: { morale: 3 } },
          result: (t) => `你请全队吃了顿大餐，大家举杯祝贺 ${t.name}，更衣室气氛好得不得了。` },
        { label: '保持低调，继续加练', hint: '{target} 状态 +4 · 团队默契 +1 · 全队体能 -3', effects: { target: { form: 4 }, chemistry: 1, staminaAll: -3 },
          result: (t) => `${t.name} 只是笑了笑，转身又开了一把排位。` },
        { label: '安排媒体专访', hint: '粉丝热度 +6 · {target} 士气 +2、状态 -1', effects: { fanbase: 6, target: { morale: 2, form: -1 } },
          result: (t) => `专访播出后反响热烈，${t.name} 的知名度又上了一个台阶。` }
      ]
    }
  ];

  function rollEvent(state, rng) {
    if (state.phase !== 'regular') return null;
    // 事件概率：约 48%，避免连续两周高密度触发
    const lastWeek = state.eventHistory.length ? state.eventHistory[state.eventHistory.length - 1] : null;
    const p = lastWeek && lastWeek.week === state.week - 1 ? 0.34 : 0.48;
    if (rng() > p) return null;
    const recentIds = state.eventHistory.slice(-6).map((e) => e.id);
    const recentWeeks = state.eventHistory.slice(-2).filter((e) => e.week >= state.week - 1);
    const eligible = EVENTS.filter((e) => {
      if (recentIds.includes(e.id)) return false;
      if (recentWeeks.length >= 2) return false;
      if (e.needsTarget && !findEventTarget(state, e.needsTarget, rng)) return false;
      if (e.cond && !e.cond(state)) return false;
      return true;
    });
    if (!eligible.length) return null;
    const ev = weightedPick(eligible, (e) => e.weight, rng);
    const target = ev.needsTarget ? findEventTarget(state, ev.needsTarget, rng) : null;
    if (ev.needsTarget && !target) return null;
    const targetId = target ? target.id : null;
    const text = typeof ev.text === 'function' ? ev.text(target, state) : ev.text;
    return { eventId: ev.id, targetId, title: ev.title, tag: ev.tag, glyph: ev.glyph, text };
  }

  function getEventById(id) { return EVENTS.find((e) => e.id === id) || null; }

  function applyEffects(state, effects, target, chips) {
    const addChip = (label, value, unit, goodWhenPositive) => {
      if (!value) return;
      const num = round1(value);
      if (num === 0) return;
      const sign = num > 0 ? '+' : '';
      const good = goodWhenPositive ? num > 0 : num < 0;
      chips.push({ label, text: `${sign}${num}${unit || ''}`, tone: good ? 'good' : 'bad' });
    };
    if (!effects) return;
    if (effects.cash) { state.cash = Math.round(state.cash + effects.cash); addChip('资金', effects.cash, '万', true); }
    if (effects.board) { state.boardConfidence = clamp(state.boardConfidence + effects.board, 0, 100); addChip('董事会信心', effects.board, '', true); }
    if (effects.fanbase) { state.fanbase = clamp(state.fanbase + effects.fanbase, 0, 100); addChip('粉丝热度', effects.fanbase, '', true); }
    if (effects.chemistry) { state.chemistry = clamp(state.chemistry + effects.chemistry, 0, 100); addChip('团队默契', effects.chemistry, '', true); }
    const roster = getUserRoster(state);
    if (effects.moraleAll) { roster.forEach((p) => { p.morale = clamp(p.morale + effects.moraleAll, 0, 100); }); addChip('全队士气', effects.moraleAll, '', true); }
    if (effects.formAll) { roster.forEach((p) => { p.form = clamp(p.form + effects.formAll, 0, 100); }); addChip('全队状态', effects.formAll, '', true); }
    if (effects.staminaAll) { roster.forEach((p) => { p.stamina = clamp(p.stamina + effects.staminaAll, 0, 100); }); addChip('全队体能', effects.staminaAll, '', true); }
    if (effects.tacticMastery) {
      const sid = state.tactics.style;
      state.tacticMastery[sid] = clamp((state.tacticMastery[sid] || 50) + effects.tacticMastery, 0, 100);
      addChip('战术熟练度', effects.tacticMastery, '', true);
    }
    if (effects.attrAll) {
      roster.forEach((p) => {
        Object.keys(effects.attrAll).forEach((a) => { p.attrs[a] = clamp(p.attrs[a] + effects.attrAll[a], 30, 99); });
        ['mech', 'lane', 'fight', 'macro', 'consistency', 'leadership'].forEach((a) => { p.attrs[a] = round2(p.attrs[a]); });
        refreshPlayer(p);
      });
      addChip('全队属性', 1, ' 项提升', true);
      chips[chips.length - 1].text = '小幅提升';
      chips[chips.length - 1].tone = 'good';
    }
    if (effects.benchAttr) {
      const starterIds = lineupStarterIds(state);
      roster.forEach((p) => {
        if (starterIds.has(p.id)) return;
        Object.keys(effects.benchAttr).forEach((a) => { p.attrs[a] = clamp(p.attrs[a] + effects.benchAttr[a], 30, 99); });
        refreshPlayer(p);
      });
      chips.push({ label: '替补阵容', text: '训练成长', tone: 'good' });
    }
    if (effects.healInjured) {
      roster.forEach((p) => { if (p.injuryWeeks > 0) p.injuryWeeks = Math.max(0, p.injuryWeeks - effects.healInjured); });
      chips.push({ label: '伤员恢复', text: '加速', tone: 'good' });
    }
    if (effects.target && target) {
      const t = effects.target;
      const prefix = target.name + ' ';
      if (t.morale) { target.morale = clamp(target.morale + t.morale, 0, 100); addChip(prefix + '士气', t.morale, '', true); }
      if (t.form) { target.form = clamp(target.form + t.form, 0, 100); addChip(prefix + '状态', t.form, '', true); }
      if (t.stamina) { target.stamina = clamp(target.stamina + t.stamina, 0, 100); addChip(prefix + '体能', t.stamina, '', true); }
      if (t.injuryWeeks) { target.injuryWeeks = Math.max(0, target.injuryWeeks + t.injuryWeeks); addChip(prefix + '伤病', t.injuryWeeks, ' 周', false); }
      if (t.attr) {
        Object.keys(t.attr).forEach((a) => { target.attrs[a] = clamp(target.attrs[a] + t.attr[a], 30, 99); });
        refreshPlayer(target);
        chips.push({ label: prefix + '能力', text: '小幅提升', tone: 'good' });
      }
    }
  }

  function resolveEvent(state, pendingEvent, choiceIndex, rng) {
    const ev = getEventById(pendingEvent.eventId);
    if (!ev) return { ok: false, message: '事件不存在' };
    const choice = ev.choices[choiceIndex];
    if (!choice) return { ok: false, message: '选项不存在' };
    const target = pendingEvent.targetId ? getUserRoster(state).find((p) => p.id === pendingEvent.targetId) || null : null;
    const chips = [];
    applyEffects(state, choice.effects, target, chips);
    const result = typeof choice.result === 'function' ? choice.result(target, state) : choice.result;
    state.eventHistory.push({ week: state.week, id: ev.id });
    if (state.eventHistory.length > 20) state.eventHistory.shift();
    addNews(state, 'event', `【${ev.title}】${result}`);
    return {
      ok: true,
      outcome: { eventId: ev.id, title: ev.title, tag: ev.tag, glyph: ev.glyph, choiceLabel: choice.label, result, chips }
    };
  }

  /* ======================================================================
     11. 积分榜、排名与奖项工具
     ====================================================================== */
  function getStandings(state) {
    const stats = {};
    TEAMS.forEach((t) => {
      stats[t.id] = {
        teamId: t.id, wins: 0, losses: 0, played: 0, gameWins: 0, gameLosses: 0, gameDiff: 0,
        killsFor: 0, killsAgainst: 0, killDiff: 0, recent: [], form: ''
      };
    });
    const h2h = {};
    state.schedule.forEach((wk) => {
      wk.matches.forEach((m) => {
        if (!m.played) return;
        const a = stats[m.homeId], b = stats[m.awayId];
        if (!a || !b) return;
        a.played++; b.played++;
        a.gameWins += m.homeScore; a.gameLosses += m.awayScore;
        b.gameWins += m.awayScore; b.gameLosses += m.homeScore;
        a.killsFor += m.homeKills || 0; a.killsAgainst += m.awayKills || 0;
        b.killsFor += m.awayKills || 0; b.killsAgainst += m.homeKills || 0;
        if (m.winnerId === m.homeId) { a.wins++; b.losses++; a.recent.push('W'); b.recent.push('L'); }
        else { b.wins++; a.losses++; b.recent.push('W'); a.recent.push('L'); }
        const key = [m.homeId, m.awayId].sort().join('|');
        if (!h2h[key]) h2h[key] = {};
        h2h[key][m.winnerId] = (h2h[key][m.winnerId] || 0) + 1;
      });
    });
    const list = Object.values(stats).map((s) => {
      s.gameDiff = s.gameWins - s.gameLosses;
      s.killDiff = s.killsFor - s.killsAgainst;
      s.last5 = s.recent.slice(-5).join('');
      s.points = s.wins;
      return s;
    });
    list.sort((a, b) => {
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (b.gameDiff !== a.gameDiff) return b.gameDiff - a.gameDiff;
      const key = [a.teamId, b.teamId].sort().join('|');
      const ha = (h2h[key] && h2h[key][a.teamId]) || 0;
      const hb = (h2h[key] && h2h[key][b.teamId]) || 0;
      if (hb !== ha) return hb - ha;
      if (b.killDiff !== a.killDiff) return b.killDiff - a.killDiff;
      const ba = TEAM_MAP[a.teamId] ? TEAM_MAP[a.teamId].baseOvr : 0;
      const bb = TEAM_MAP[b.teamId] ? TEAM_MAP[b.teamId].baseOvr : 0;
      if (bb !== ba) return bb - ba;
      return a.teamId.localeCompare(b.teamId);
    });
    list.forEach((s, i) => { s.rank = i + 1; });
    return list;
  }

  function getUserMatch(state, week) {
    const wk = state.schedule[week - 1];
    if (!wk) return null;
    return wk.matches.find((m) => m.homeId === state.clubId || m.awayId === state.clubId) || null;
  }

  function getNextMatch(state) {
    if (state.phase !== 'regular') return null;
    return getUserMatch(state, state.week);
  }

  function getOpponentId(match, teamId) {
    if (!match) return null;
    return match.homeId === teamId ? match.awayId : match.homeId;
  }

  function initSeasonStats(state, playerId) {
    if (!state.seasonStats[playerId]) state.seasonStats[playerId] = { games: 0, kills: 0, deaths: 0, assists: 0, mvps: 0, wins: 0, ratingSum: 0 };
    return state.seasonStats[playerId];
  }

  /* ======================================================================
     12. 常规赛流程
     ====================================================================== */
  function simulateUserMatchRecord(state, matchId, series, rng) {
    // 将系列赛写入赛程匹配
    let match = null;
    state.schedule.forEach((wk) => wk.matches.forEach((m) => { if (m.id === matchId) match = m; }));
    if (!match) return null;
    match.played = true;
    match.homeScore = series.homeWins;
    match.awayScore = series.awayWins;
    match.winnerId = series.winnerId;
    const k = seriesKills(series);
    match.homeKills = k.homeK;
    match.awayKills = k.awayK;
    return match;
  }

  function simulateOtherRegularMatches(state, week, excludeMatchId, rng) {
    const wk = state.schedule[week - 1];
    if (!wk) return [];
    const out = [];
    wk.matches.forEach((m) => {
      if (m.id === excludeMatchId || m.played) return;
      const series = simulateSeries(state, m.homeId, m.awayId, 3, { rng, isPlayoff: false, quick: true });
      m.played = true;
      m.homeScore = series.homeWins;
      m.awayScore = series.awayWins;
      m.winnerId = series.winnerId;
      const k = seriesKills(series);
      m.homeKills = k.homeK;
      m.awayKills = k.awayK;
      applyAISeriesPostMatch(state, series, rng);
      out.push(m);
    });
    return out;
  }

  function applyAISeriesPostMatch(state, series, rng) {
    [series.homeId, series.awayId].forEach((teamId) => {
      if (!teamId || teamId === state.clubId) return;
      const roster = getRoster(state, teamId);
      if (!roster.length) return;
      const won = series.winnerId === teamId;
      const ids = series.lineups ? series.lineups[series.winnerId === series.homeId ? 'home' : 'away'] : null;
      roster.forEach((p) => {
        p.form = clamp(p.form + (won ? 3.4 : -3.4) + gauss(rng) * 1.8, 0, 100);
        p.morale = clamp(p.morale + (won ? 2.2 : -1.8), 0, 100);
        p.stamina = clamp(p.stamina - 13 + gauss(rng) * 1.5, 0, 100);
      });
    });
  }

  function recoverAITeams(state, extra) {
    TEAMS.forEach((t) => {
      if (t.id === state.clubId) return;
      const roster = getRoster(state, t.id);
      roster.forEach((p) => {
        p.stamina = clamp(p.stamina + 13 + (extra || 0), 0, 100);
        p.form = clamp(p.form + (55 - p.form) * 0.10, 0, 100);
        p.morale = clamp(p.morale + (58 - p.morale) * 0.06, 0, 100);
        if (p.injuryWeeks > 0) p.injuryWeeks = Math.max(0, p.injuryWeeks - 1);
      });
    });
  }

  function updateUserPostMatch(state, series, win, isPlayoff, rng) {
    const isHome = series.homeId === state.clubId;
    const side = isHome ? 'A' : 'B';
    const lineup = series.lineups ? (isHome ? series.lineups.home : series.lineups.away) : {};
    const starterSet = new Set(Object.values(lineup));
    const roster = getUserRoster(state);

    // 赛季数据累计
    series.games.forEach((g) => {
      const rows = g.players[side];
      const won = g.winnerId === state.clubId;
      rows.forEach((row) => {
        const st = initSeasonStats(state, row.playerId);
        st.games += 1; st.kills += row.kills; st.deaths += row.deaths; st.assists += row.assists;
        st.ratingSum += row.rating;
        if (won) st.wins += 1;
        if (g.mvp && g.mvp.playerId === row.playerId) st.mvps += 1;
      });
    });

    // 选手平均评分
    const avgRating = {};
    series.games.forEach((g) => {
      g.players[side].forEach((row) => {
        if (!avgRating[row.playerId]) avgRating[row.playerId] = { sum: 0, n: 0 };
        avgRating[row.playerId].sum += row.rating; avgRating[row.playerId].n += 1;
      });
    });

    const teamTempo = state.tactics.tempo;
    roster.forEach((p) => {
      const isStarter = starterSet.has(p.id) && p.injuryWeeks === 0;
      if (isStarter) {
        const r = avgRating[p.id] ? avgRating[p.id].sum / avgRating[p.id].n : 6.8;
        let df = (win ? 3.2 : -3.0) + (r >= 7.4 ? 1.8 : r < 6.3 ? -1.8 : 0) + gauss(rng) * 1.2;
        p.form = clamp(p.form + df, 0, 100);
        p.morale = clamp(p.morale + (win ? 2.4 : -1.8), 0, 100);
        let cost = 13 + (teamTempo === 'aggressive' ? 3 : 0) - (p.trait === 'ironman' ? 2 : 0) + (p.trait === 'grinder' ? 1.5 : 0);
        p.stamina = clamp(p.stamina - cost + gauss(rng) * 1.5, 0, 100);
      } else {
        p.morale = clamp(p.morale + (win ? 1.2 : -0.8), 0, 100);
        p.form = clamp(p.form + (win ? 0.8 : -0.8), 0, 100);
        p.stamina = clamp(p.stamina + 3, 0, 100);
      }
    });

    growChemistry(state, win ? 1.4 : 0.35);
    const sid = state.tactics.style;
    state.tacticMastery[sid] = clamp((state.tacticMastery[sid] || 50) + (isPlayoff ? 1.8 : 1.2), 0, 100);
    state.lastLineup = Object.assign({}, lineup);

    // 董事会信心与粉丝热度
    const diff = series.pregame ? series.pregame.homePower - series.pregame.awayPower : 0;
    const userIsHome = isHome;
    const signedDiff = userIsHome ? diff : -diff; // 用户战力 - 对手战力
    let boardDelta;
    if (win) boardDelta = 1.0 + clamp(-signedDiff * 0.09, -0.4, 1.0) + (isPlayoff ? 0.4 : 0);
    else boardDelta = -(1.1 + clamp(signedDiff * 0.10, -0.4, 1.1)) - (isPlayoff ? 0.3 : 0);
    state.boardConfidence = clamp(state.boardConfidence + boardDelta, 3, 100);
    const popularStarters = ROLES.filter((r) => { const p = roster.find((x) => x.id === lineup[r]); return p && p.trait === 'popular'; }).length;
    const fanMult = 1 + (popularStarters ? 0.15 : 0);
    const prevFan = numOr(state.fanbase, 0);
    if (win) state.fanbase = clamp(state.fanbase + (0.7 + clamp(-signedDiff * 0.05, -0.2, 0.6)) * fanMult, 0, 100);
    else state.fanbase = clamp(state.fanbase - 0.35, 0, 100);

    // v1.2 舆论联动：赛果 / 横扫 / 让二追三 / 连败驱动 publicSentiment 与 fanMomentum
    const op = ensureOperations(state);
    const userWins = series.games.filter((g) => g.winnerId === state.clubId).length;
    const userLosses = series.games.length - userWins;
    const swept = !win && userWins === 0 && series.games.length >= 2;
    const reverseSweep = !!win && (series.reverseSweep || (numOr(series.bestOf, 3) >= 5 && userLosses >= 2));
    if (reverseSweep) state.fanbase = clamp(state.fanbase + 12, 0, 100);
    op.resultStreak = win ? Math.max(0, numOr(op.resultStreak, 0)) + 1 : Math.min(0, numOr(op.resultStreak, 0)) - 1;
    let sentimentDelta = win ? 4 : -5;
    if (swept) sentimentDelta -= 3;
    if (reverseSweep) sentimentDelta = 18;
    if (!win && op.resultStreak <= -3) sentimentDelta -= 3;
    const sentimentReason = reverseSweep ? '让二追三逆转' : swept ? '系列赛被横扫' : (win ? '比赛获胜' : '比赛失利');
    adjustSentiment(state, sentimentDelta, sentimentReason, rng);
    op.socialLog = (op.socialLog || []).concat([{
      week: state.week, season: state.season, action: 'match',
      name: sentimentReason, fan: round1(state.fanbase - prevFan)
    }]).slice(-16);
    updateFanMomentum(state);
    return { avgRating, sentimentDelta: sentimentDelta };
  }

  // 每周开始时结算：训练 + 财务 + 随机事件
  function beginRegularWeek(state, rng) {
    rng = rng || Math.random;
    // 先清理阵容中的伤员
    ensureLineup(state);
    const trainingReport = applyWeeklyTraining(state, rng);
    // 训练可能新增伤员，自动调整首发
    ensureLineup(state);
    const youthReport = applyYouthDevelopment(state, rng);
    const thirdTeamReport = applyThirdTeamDevelopment(state, rng);
    const financeReport = applyWeeklyFinances(state, rng);
    const event = rollEvent(state, rng);
    const pendingDemand = rollPlayerDemand(state, rng);
    const transferMoves = stepAITransferMarket(state, rng);
    state.totalWeeksManaged = (state.totalWeeksManaged || 0) + 1;
    return { trainingReport, youthReport, thirdTeamReport, financeReport, pendingEvent: event, pendingDemand, transferMoves: transferMoves.moves };
  }

  // 常规赛收官 / 季中冠军赛触发边界（finishRegularWeek 与轮空周结算共用）
  function settleRegularSeasonBoundary(state, rng) {
    const totalWeeks = getSeasonWeeks(state);
    const standings = getStandings(state);
    const userRow = standings.find((s) => s.teamId === state.clubId) || { rank: state.teams.length };
    const userRank = userRow.rank;
    let regularEnded = false, qualified = false, seed = null, intlEvent = null, intlLiveStarted = false;
    if (state.week > totalWeeks) {
      regularEnded = true;
      beginPlayoffs(state);
      qualified = state.playoffs.seeds.includes(state.clubId);
      seed = qualified ? state.playoffs.seeds.indexOf(state.clubId) + 1 : null;
      addNews(state, 'league', `常规赛收官！${teamName(state.playoffs.seeds[0])} 夺得常规赛头名，季后赛六强全部产生。`);
    } else if (state.year >= 2025 && !state.intlFirstStandDone && !state.intlLive && state.week === Math.max(3, Math.round(totalWeeks * 3.5 / SEASON_WEEKS))) {
      // 全球先锋赛（First Stand，2025 年起）：现实 3 月中旬窗口（常规赛早期）挂起联赛推进
      state.intlFirstStandDone = true;
      if (state.leagueTier !== 'secondary') {
        const live = startIntlTournament(state, 'firststand', { rng: rng || Math.random });
        intlLiveStarted = !!live;
      }
    } else if (state.year >= 2015 && !state.intlMsiDone && !state.intlLive && state.week === Math.round(totalWeeks * 12 / SEASON_WEEKS)) {
      // 季中冠军赛：常规赛约 54% 进度处开启多阶段国际赛；挂起常规赛推进，玩家在国际赛中心逐场或整届打完再继续
      state.intlMsiDone = true;
      if (state.leagueTier !== 'secondary') {
        const live = startIntlTournament(state, 'msi', { rng: rng || Math.random });
        intlLiveStarted = !!live;
      }
    }
    return { standings, userRank, regularEnded, qualified, seed, intlEvent, intlLiveStarted };
  }

  // 奇数队联赛轮空周结算：完成其他 AI 场次、全队休整恢复、推进周次并检查常规赛是否收官
  function finishRegularByeWeek(state, context, rng) {
    rng = rng || Math.random;
    context = context || {};
    const weekPlayed = state.week;
    simulateOtherRegularMatches(state, weekPlayed, null, rng);
    const bonuses = getFacilityBonuses(state);
    getUserRoster(state).forEach((p) => {
      p.stamina = clamp(p.stamina + 14 + bonuses.medicalRecovery, 0, 100);
      p.form = clamp(p.form + (55 - p.form) * 0.10, 0, 100);
      p.morale = clamp(p.morale + (58 - p.morale) * 0.04, 0, 100);
      if (p.injuryWeeks > 0) p.injuryWeeks = Math.max(0, p.injuryWeeks - 1);
      p.benchWeeks = 0;
    });
    recoverAITeams(state, 1);
    addNews(state, 'match', `【第${weekPlayed}周】轮空休整 · 全队恢复体能，本周其他场次赛果已结算`);
    state.week = weekPlayed + 1;
    tickBalancePatch(state);
    const cal = settleRegularSeasonBoundary(state, rng);
    const weeklyReport = {
      season: state.season, week: weekPlayed,
      training: context.trainingReport || null,
      finance: context.financeReport || null,
      event: context.eventOutcome || null,
      match: { bye: true, opponentId: null, opponentName: '轮空', home: true, win: false, score: 'BYE', mvp: '', games: 0 },
      rankAfter: cal.userRank,
      cashAfter: state.cash
    };
    state.lastWeekReport = weeklyReport;
    const achievementsUnlocked = checkAchievements(state);
    return { weeklyReport, regularEnded: cal.regularEnded, qualified: cal.qualified, seed: cal.seed, standings: cal.standings, intlEvent: cal.intlEvent, intlLiveStarted: cal.intlLiveStarted, intlLive: state.intlLive || null, achievementsUnlocked, bye: true };
  }

  function simulateUserRegularWeek(state, rng) {
    // 供快速测试使用：自动完成本周（不处理弹窗）
    rng = rng || Math.random;
    const pre = beginRegularWeek(state, rng);
    const week = state.week;
    const match = getUserMatch(state, week);
    if (!match) {
      const report = finishRegularByeWeek(state, { trainingReport: pre.trainingReport, financeReport: pre.financeReport }, rng);
      return { pre, series: null, report };
    }
    simulateOtherRegularMatches(state, week, match.id, rng);
    const oppId = getOpponentId(match, state.clubId);
    const series = simulateSeries(state, match.homeId, match.awayId, 3, { rng, isPlayoff: false });
    const report = finishRegularWeek(state, match.id, series, {
      trainingReport: pre.trainingReport, financeReport: pre.financeReport,
      eventOutcome: pre.pendingEvent ? resolveEvent(state, { eventId: pre.pendingEvent.eventId, targetId: pre.pendingEvent.targetId }, 0, rng).outcome : null
    }, rng);
    if (state.intlLive && !state.intlLive.finished) {
      simRestOfIntl(state, rng || Math.random);
      finalizeIntlTournament(state, rng || Math.random);
      report.intlEvent = state.lastIntlEvent;
    }
    return { pre, series, report };
  }

  // 用户比赛结束后：写入赛果、结算赛后状态、进入下一周；若常规赛结束则开启季后赛
  function finishRegularWeek(state, matchId, series, context, rng) {
    rng = rng || Math.random;
    context = context || {};
    const match = simulateUserMatchRecord(state, matchId, series, rng);
    if (!match) return { error: '比赛不存在' };
    const isHome = series.homeId === state.clubId;
    const side = isHome ? 'A' : 'B';
    const won = series.winnerId === state.clubId;
    const oppId = getOpponentId(match, state.clubId);
    const weekPlayed = state.week;
    state.matchReports[matchId] = series;

    // 用户赛后状态（内部包含赛季数据累计）
    updateUserPostMatch(state, series, won, false, rng);
    if (won) {
      state.winsTotal = (state.winsTotal || 0) + 1;
      const lostGames = isHome ? series.awayWins : series.homeWins;
      if (lostGames === 0) state.sweepSeen = true;
    }
    // 对手 AI 赛后状态（同周其他 AI 已在前面模拟，故只更新本场对手）
    const oppRoster = getRoster(state, oppId);
    oppRoster.forEach((p) => {
      p.form = clamp(p.form + (won ? -3.2 : 3.2) + gauss(rng) * 1.6, 0, 100);
      p.morale = clamp(p.morale + (won ? -2 : 2), 0, 100);
      p.stamina = clamp(p.stamina - 13, 0, 100);
    });

    // 用户每周恢复 & 伤病倒计时（保证伤员至少缺席当周）
    const bonuses = getFacilityBonuses(state);
    const lineupNow = series.lineups ? (isHome ? series.lineups.home : series.lineups.away) : {};
    const starterNow = new Set(Object.values(lineupNow));
    getUserRoster(state).forEach((p) => {
      const wasStarter = starterNow.has(p.id);
      p.stamina = clamp(p.stamina + 13 + bonuses.medicalRecovery + (wasStarter ? 0 : 4) + (p.injuryWeeks > 0 ? 3 : 0), 0, 100);
      p.form = clamp(p.form + (55 - p.form) * 0.08, 0, 100);
      p.morale = clamp(p.morale + (58 - p.morale) * 0.04, 0, 100);
      if (p.injuryWeeks > 0) { p.injuryCareer = round1((p.injuryCareer || 0) + 1); p.injuryWeeks = Math.max(0, p.injuryWeeks - 1); }
      p.benchWeeks = wasStarter ? 0 : (p.benchWeeks || 0) + 1;
      p.lowMoraleWeeks = p.morale < 45 ? (p.lowMoraleWeeks || 0) + 1 : 0;
    });
    // AI 每周恢复（包含对手，统一 +13）
    TEAMS.forEach((t) => {
      if (t.id === state.clubId) return;
      getRoster(state, t.id).forEach((p) => {
        p.stamina = clamp(p.stamina + 13, 0, 100);
        p.form = clamp(p.form + (55 - p.form) * 0.10, 0, 100);
        p.morale = clamp(p.morale + (58 - p.morale) * 0.06, 0, 100);
      });
    });

    const scoreText = isHome ? `${series.homeWins}:${series.awayWins}` : `${series.awayWins}:${series.homeWins}`;
    addNews(state, 'match', `【第${weekPlayed}周】${won ? '胜' : '负'} ${teamName(oppId)}（${scoreText}）${series.mvp ? ' · 系列赛最佳：' + series.mvp.name : ''}`);

    state.week = weekPlayed + 1;
    tickBalancePatch(state);
    const cal = settleRegularSeasonBoundary(state, rng);

    const weeklyReport = {
      season: state.season, week: weekPlayed,
      training: context.trainingReport || null,
      finance: context.financeReport || null,
      event: context.eventOutcome || null,
      match: {
        opponentId: oppId, opponentName: teamName(oppId), home: isHome,
        win: won, score: scoreText, gameScore: `${series.homeWins}-${series.awayWins}`,
        mvp: series.mvp ? series.mvp.name : '', games: series.games.length,
        seriesWinner: series.winnerId
      },
      rankAfter: cal.userRank,
      cashAfter: state.cash
    };
    state.lastWeekReport = weeklyReport;

    const achievementsUnlocked = checkAchievements(state);
    return { weeklyReport, regularEnded: cal.regularEnded, qualified: cal.qualified, seed: cal.seed, standings: cal.standings, intlEvent: cal.intlEvent, intlLiveStarted: cal.intlLiveStarted, intlLive: state.intlLive || null, achievementsUnlocked };
  }

  /* ======================================================================
     13. 季后赛
     ====================================================================== */
  function makePlayoffSeries(state, round, index, homeId, awayId, homeSeed, awaySeed, bestOf, roundName) {
    const s = {
      id: `s${state.season}_po_r${round}_s${index}`,
      round, index, bestOf,
      homeId: homeId || null, awayId: awayId || null,
      homeSeed: homeSeed || null, awaySeed: awaySeed || null,
      played: false, homeWins: 0, awayWins: 0, winnerId: null
    };
    if (roundName) s.roundName = roundName;
    return s;
  }

  function beginPlayoffs(state) {
    const standings = getStandings(state);
    const fmt = formatForYear(state.year) || (PLAYOFF_FORMAT_FALLBACKS && PLAYOFF_FORMAT_FALLBACKS.legacy6);
    const targetSeeds = clamp(Math.round(numOr(fmt && fmt.seeds, PLAYOFF_TEAMS)), 6, 8);
    const seeds = standings.slice(0, targetSeeds).map((s) => s.teamId);
    while (seeds.length < targetSeeds && seeds.length < standings.length) seeds.push(standings[seeds.length].teamId);
    while (seeds.length < targetSeeds && TEAMS[seeds.length]) seeds.push(TEAMS[seeds.length].id);
    const bo = (fmt && Array.isArray(fmt.bo)) ? fmt.bo : [3, 3, 5];
    const qfPairs = (fmt && Array.isArray(fmt.qfPairs)) ? fmt.qfPairs : [[4, 5], [3, 6]];
    const sfHomeSeeds = (fmt && Array.isArray(fmt.sfHomeSeeds)) ? fmt.sfHomeSeeds : [1, 2];
    const qf = qfPairs.map((pair, i) => makePlayoffSeries(
      state, 0, i,
      seeds[pair[0] - 1] || null, seeds[pair[1] - 1] || null,
      pair[0], pair[1], numOr(bo[0], 3), '1/4 决赛'
    ));
    // 8 队 4 场 1/4 决赛没有轮空种子，半决赛席位必须由 QF 胜者填满；
    // 只有 6 队 2 场 QF 才让 1/2 号种子轮空直接进半决赛
    const hasByes = qf.length < 4;
    const sf = sfHomeSeeds.map((homeSeed, j) => makePlayoffSeries(
      state, 1, j,
      hasByes ? (seeds[homeSeed - 1] || null) : null, null,
      hasByes ? homeSeed : null, null,
      numOr(bo[1], 3), '半决赛'
    ));
    const fin = [makePlayoffSeries(state, 2, 0, null, null, null, null, numOr(bo[2], 5), '总决赛')];
    const verified = !!(fmt && fmt.verified === true);
    state.playoffs = {
      seeds,
      regularOrder: standings.map((s) => s.teamId),
      round: 0,
      rounds: [
        { id: 'qf', name: '1/4决赛', short: 'QF', bestOf: numOr(bo[0], 3), series: qf },
        { id: 'sf', name: '半决赛', short: 'SF', bestOf: numOr(bo[1], 3), series: sf },
        { id: 'final', name: '总决赛', short: 'FINAL', bestOf: numOr(bo[2], 5), series: fin }
      ],
      formatId: (fmt && fmt.id) || 'legacy6',
      splitName: (fmt && fmt.split) || '春季/夏季',
      formatLabel: verified ? ((fmt && fmt.rounds) || '赛制待考') : '赛制待考',
      formatNote: verified ? ((fmt && fmt.rounds) || '') : `${(fmt && fmt.rounds) || '赛制待考'} · 待双源核实`,
      formatVerified: verified,
      format: fmt,
      gauntlet: null,
      lowerBracket: null,
      championCoach: null
    };
    state.phase = 'playoffs';
    return state.playoffs;
  }

  function getPlayoffSeriesById(state, id) {
    if (!state.playoffs) return null;
    for (const round of state.playoffs.rounds) {
      const s = round.series.find((x) => x.id === id);
      if (s) return s;
    }
    return null;
  }

  function getUserPlayoffSeries(state, roundIdx) {
    if (!state.playoffs) return null;
    const r = roundIdx == null ? state.playoffs.round : roundIdx;
    const round = state.playoffs.rounds[r];
    if (!round) return null;
    return round.series.find((s) => s.homeId && s.awayId && (s.homeId === state.clubId || s.awayId === state.clubId)) || null;
  }

  function isRoundComplete(state, roundIdx) {
    if (!state.playoffs) return false;
    const round = state.playoffs.rounds[roundIdx == null ? state.playoffs.round : roundIdx];
    if (!round) return false;
    return round.series.every((s) => s.played && s.winnerId && s.homeId && s.awayId);
  }

  function simulateAIPlayoffSeries(state, series, rng) {
    if (series.played) return series;
    if (!series.homeId || !series.awayId) return series;
    const higher = (series.homeSeed || 9) <= (series.awaySeed || 9) ? series.homeId : series.awayId;
    if (series.homeSeed == null || series.awaySeed == null) {
      // 根据常规赛排名决定主场优势
      const order = state.playoffs.regularOrder || [];
      const hSeed = order.indexOf(series.homeId) + 1;
      const aSeed = order.indexOf(series.awayId) + 1;
      series._bonusTeam = hSeed <= aSeed ? series.homeId : series.awayId;
    } else {
      series._bonusTeam = higher;
    }
    const s = simulateSeries(state, series.homeId, series.awayId, series.bestOf, { rng, isPlayoff: true, homeBonusTeam: series._bonusTeam, quick: true });
    series.played = true;
    series.homeWins = s.homeWins;
    series.awayWins = s.awayWins;
    series.winnerId = s.winnerId;
    delete series._bonusTeam;
    applyAISeriesPostMatch(state, s, rng);
    if (s.winnerId === state.clubId || s.loserId === state.clubId) {
      // 若用户被 AI 模拟卷进来（不应发生）也保存报告
      state.matchReports[series.id] = s;
    }
    return series;
  }

  function fillNextPlayoffRound(state, completedRound) {
    const po = state.playoffs;
    const rounds = po.rounds;
    const seeds = po.seeds;
    const fmt = po.format || formatForYear(state.year) || (PLAYOFF_FORMAT_FALLBACKS && PLAYOFF_FORMAT_FALLBACKS.legacy6) || {};
    if (completedRound === 0) {
      const qf = rounds[0].series;
      const sfSource = fmt.sfSource || [[0], [1]];
      const sfHomeSeeds = fmt.sfHomeSeeds || [1, 2];
      const hasByes = qf.length < 4;
      rounds[1].series.forEach((s, j) => {
        if (hasByes) {
          const homeSeed = numOr(sfHomeSeeds[j], j + 1);
          s.homeId = seeds[homeSeed - 1] || null;
          s.homeSeed = s.homeId ? homeSeed : null;
          // 从候选 QF 中挑出不含本轮轮空种子（homeId）的那一场胜者
          const candidates = (sfSource[j] || [j]).filter((k) => {
            const q = qf[k];
            return q && q.homeId !== s.homeId && q.awayId !== s.homeId;
          });
          const src = qf[candidates[0]];
          s.awayId = src ? (src.winnerId || null) : null;
          s.awaySeed = src && s.awayId ? (s.awayId === src.homeId ? src.homeSeed : src.awaySeed) : null;
        } else {
          // 八强单败：两场 QF 胜者直接对话，不存在轮空种子；常规赛排名更高者为主场
          const idx = (sfSource[j] || [j * 2, j * 2 + 1]).filter((k) => qf[k] && qf[k].winnerId);
          const a = qf[idx[0]], c = qf[idx[1]];
          if (a && c && a.winnerId && c.winnerId) {
            const seedOf = (q, id) => id === q.homeId ? q.homeSeed : q.awaySeed;
            const seedA = numOr(seedOf(a, a.winnerId), 99);
            const seedC = numOr(seedOf(c, c.winnerId), 99);
            const aHome = seedA <= seedC;
            s.homeId = aHome ? a.winnerId : c.winnerId;
            s.homeSeed = aHome ? seedA : seedC;
            s.awayId = aHome ? c.winnerId : a.winnerId;
            s.awaySeed = aHome ? seedC : seedA;
          } else {
            s.homeId = null; s.awayId = null; s.homeSeed = null; s.awaySeed = null;
          }
        }
      });
    } else if (completedRound === 1) {
      const sf = rounds[1].series;
      const finalSource = fmt.finalSource || [[0], [1]];
      const f = rounds[2].series[0];
      const homeSrc = sf[numOr((finalSource[0] || [0])[0], 0)];
      const awaySrc = sf[numOr((finalSource[1] || [1])[0], 1)];
      f.homeId = homeSrc ? (homeSrc.winnerId || null) : null;
      f.awayId = awaySrc ? (awaySrc.winnerId || null) : null;
      // 兜底：任何异常配置都不能让同一支球队出现在总决赛两边
      if (f.homeId && f.homeId === f.awayId) {
        const alt = sf.find((x) => x !== homeSrc && x.winnerId && x.winnerId !== f.homeId);
        f.awayId = alt ? alt.winnerId : null;
      }
      const order = po.regularOrder || [];
      f.homeSeed = f.homeId ? (order.indexOf(f.homeId) + 1 || null) : null;
      f.awaySeed = f.awayId ? (order.indexOf(f.awayId) + 1 || null) : null;
    }
  }

  function finalizePlayoffRoundIfComplete(state, rng) {
    if (!state.playoffs) return { advanced: false };
    const r = state.playoffs.round;
    if (r >= 3) return { advanced: false, seasonEnded: state.phase === 'offseason' };
    if (r === 2) {
      if (!isRoundComplete(state, 2)) return { advanced: false };
      const qualFmt = state.playoffs.format || formatForYear(state.year);
      // 赛区资格赛（冒泡赛）：总决赛后、Worlds 前完成，决定 3/4 号种子；用户参与时返回等待直播
      if (qualFmt && qualFmt.qualifier && !state.intlWorldsDone && !state.intlLive
          && state.year >= 2013 && state.leagueTier !== 'secondary') {
        const g = beginGauntlet(state, null, rng);
        if (g && !g.done) {
          const gRes = advanceGauntletAI(state, rng);
          if (!gRes.done) {
            return {
              advanced: true, gauntletWaiting: true, waitingForUser: !!gRes.waitingForUser,
              userSeries: gRes.userSeries || null, gauntlet: g
            };
          }
        }
      }
      if (!state.intlWorldsDone && !state.intlLive && state.year >= 2013 && state.leagueTier !== 'secondary') {
        state.intlWorldsDone = true;
        const live = startIntlTournament(state, 'worlds', { rng: rng || Math.random });
        if (live) return { advanced: true, seasonEnded: false, intlLiveStarted: true, waitingForIntl: true };
      }
      endSeason(state, rng);
      return { advanced: true, seasonEnded: true, summary: state.seasonSummary };
    }
    if (!isRoundComplete(state, r)) return { advanced: false };
    fillNextPlayoffRound(state, r);
    state.playoffs.round = r + 1;
    return { advanced: true, round: state.playoffs.round };
  }

  // 校验对阵图：同一轮内同一支球队出现两次，或出现自己打自己，即为晋级错乱
  function hasCorruptedPlayoffs(state) {
    if (!state || !state.playoffs || !Array.isArray(state.playoffs.rounds)) return false;
    return state.playoffs.rounds.some((round) => {
      const seen = new Set();
      return (round.series || []).some((s) => {
        if (s.homeId && s.homeId === s.awayId) return true;
        for (const id of [s.homeId, s.awayId]) {
          if (!id) continue;
          if (seen.has(id)) return true;
          seen.add(id);
        }
        return false;
      });
    });
  }
  // 依据有效的 1/4 决赛胜者重算半决赛与总决赛
  function repairPlayoffBracket(state, rng) {
    if (!state || !hasCorruptedPlayoffs(state)) return { ok: true, repaired: 0 };
    const rounds = state.playoffs.rounds;
    const qf = rounds[0].series, sf = rounds[1].series, fin = rounds[2].series;
    const qfWinners = qf.map((s) => s.winnerId).filter(Boolean);
    const qfOk = qf.every((s) => s.played && s.winnerId && s.homeId && s.awayId && s.homeId !== s.awayId)
      && new Set(qfWinners).size === qfWinners.length;
    if (!qfOk) return { ok: false, repaired: 0, reason: 'quarterfinals_invalid' };
    rng = rng || Math.random;
    [sf, fin].forEach((arr) => arr.forEach((s) => {
      s.played = false; s.homeId = null; s.awayId = null; s.homeSeed = null; s.awaySeed = null;
      s.homeWins = 0; s.awayWins = 0; s.winnerId = null;
    }));
    fillNextPlayoffRound(state, 0);
    sf.forEach((s) => { if (s.homeId && s.awayId && s.homeId !== s.awayId) simulateAIPlayoffSeries(state, s, rng); });
    fillNextPlayoffRound(state, 1);
    fin.forEach((s) => { if (s.homeId && s.awayId && s.homeId !== s.awayId) simulateAIPlayoffSeries(state, s, rng); });
    addNews(state, 'playoff', '【对阵校验】已依据 1/4 决赛胜者重算半决赛与总决赛，修复重复晋级。');
    return { ok: true, repaired: sf.length + fin.length };
  }
  // 已结束赛季的对阵错乱：撤销上次结算后重算，保证冠军 / 奖杯 / 历史与对阵图一致
  function recomputeFinishedPlayoffs(state, rng) {
    if (!state || state.phase !== 'offseason' || !hasCorruptedPlayoffs(state))
      return { ok: false, message: '当前没有需要重算的已结束赛季对阵。' };
    rng = rng || Math.random;
    const old = state.seasonSummary;
    if (old) {
      (state.rosters[old.championId] || []).forEach((p) => { p.titles = Math.max(0, (p.titles || 0) - 1); });
      state.cash = Math.max(0, (state.cash || 0) - (old.prize || 0));
      state.boardConfidence = clamp((state.boardConfidence || 50) - (old.boardDelta || 0), 3, 100);
      if (old.championId === state.clubId && Array.isArray(state.honors)) {
        state.honors = state.honors.filter((h) => !(h.year === (state.year || 0) && h.type === 'lpl' && /总冠军/.test(String(h.title || ''))));
      }
    }
    if (Array.isArray(state.trophyDetails)) state.trophyDetails = state.trophyDetails.filter((t) => t.season !== state.season);
    if (Array.isArray(state.history)) state.history = state.history.filter((h) => h.season !== state.season);
    state.seasonSummary = null;
    state.phase = 'playoffs';
    const rep = repairPlayoffBracket(state, rng);
    if (!rep.ok) {
      state.phase = 'offseason';
      state.seasonSummary = old || null;
      return { ok: false, message: '1/4 决赛数据不完整，无法重算。' };
    }
    const next = endSeason(state, rng);
    return { ok: true, championId: next && next.championId, message: `已重算本赛季季后赛，新的总冠军：${teamName(next && next.championId)}。` };
  }

  // 用户季后赛系列赛结束后写入结果
  function recordPlayoffSeries(state, seriesId, series, rng) {
    rng = rng || Math.random;
    const ps = getPlayoffSeriesById(state, seriesId);
    if (!ps) return { error: '系列赛不存在' };
    ps.played = true;
    ps.homeWins = series.homeWins;
    ps.awayWins = series.awayWins;
    ps.winnerId = series.winnerId;
    state.matchReports[seriesId] = series;
    const won = series.winnerId === state.clubId;
    updateUserPostMatch(state, series, won, true, rng);
    // 对手 AI 的赛后状态
    const oppId = ps.homeId === state.clubId ? ps.awayId : ps.homeId;
    getRoster(state, oppId).forEach((p) => {
      p.form = clamp(p.form + (won ? -3 : 3) + gauss(rng) * 1.5, 0, 100);
      p.morale = clamp(p.morale + (won ? -2 : 2), 0, 100);
      p.stamina = clamp(p.stamina - 13, 0, 100);
    });
    // 用户伤员与恢复
    const bonuses = getFacilityBonuses(state);
    getUserRoster(state).forEach((p) => {
      p.stamina = clamp(p.stamina + 13 + bonuses.medicalRecovery + (p.injuryWeeks > 0 ? 3 : 0), 0, 100);
      if (p.injuryWeeks > 0) p.injuryWeeks = Math.max(0, p.injuryWeeks - 1);
    });
    const roundName = state.playoffs.rounds[ps.round].name;
    addNews(state, 'playoff', `【季后赛·${roundName}】${won ? '战胜' : '不敌'} ${teamName(oppId)}（${ps.homeId === state.clubId ? ps.homeWins + ':' + ps.awayWins : ps.awayWins + ':' + ps.homeWins}）`);
    return { ok: true, series: ps, won };
  }

  /* ------------------------------ v1.2 赛区资格赛（冒泡赛） ------------------------------ */
  // 总决赛完成后按 format.qualifier 生成：胜者拿 Worlds 3 号种子，次轮胜者拿 4 号种子
  function beginGauntlet(state, seeds, rng) {
    rng = rng || Math.random;
    if (!state || !state.playoffs) return null;
    if (state.playoffs.gauntlet) return state.playoffs.gauntlet;
    const fmt = state.playoffs.format || formatForYear(state.year);
    if (!fmt || !fmt.qualifier) return null;
    const finalSeries = state.playoffs.rounds[2].series[0];
    const championId = finalSeries.winnerId;
    const runnerUpId = finalSeries.homeId === championId ? finalSeries.awayId : finalSeries.homeId;
    const order = state.playoffs.regularOrder || state.playoffs.seeds || [];
    const pool = (Array.isArray(seeds) && seeds.length)
      ? seeds.slice()
      : order.filter((id) => id && id !== championId && id !== runnerUpId);
    const unique = [];
    pool.forEach((id) => { if (unique.indexOf(id) < 0) unique.push(id); });
    const gs = unique.slice(0, 4);
    if (gs.length < 2) return null;
    const bestOf = numOr(fmt.qualifierBestOf, 5);
    const s0 = makePlayoffSeries(state, 0, 0, gs[0], gs[1], 1, 2, bestOf, '赛区资格赛·第一轮');
    const s1 = makePlayoffSeries(state, 0, 1, null, gs[2] || null, null, gs[2] ? 3 : null, bestOf, '赛区资格赛·次轮');
    s0.id = `s${state.season}_ga_r0_s0`;
    s1.id = `s${state.season}_ga_r0_s1`;
    const g = {
      type: fmt.qualifier,
      bestOf,
      seeds: gs,
      round: 0,
      rounds: [{ id: 'qual', name: '赛区资格赛', short: 'QUAL', bestOf, series: [s0, s1] }],
      seedsAssigned: {},
      worldSeeds: [],
      done: Boolean(!gs[2])
    };
    state.playoffs.gauntlet = g;
    addNews(state, 'playoff', `【赛区资格赛】${gs.map((id) => teamName(id)).join('、')} 争夺全球总决赛 3/4 号种子（BO${bestOf}）。`);
    return g;
  }

  function recordGauntletSeries(state, seriesId, series, rng) {
    rng = rng || Math.random;
    const g = state && state.playoffs && state.playoffs.gauntlet;
    if (!g) return { error: '当前没有进行中的赛区资格赛' };
    const ps = g.rounds[0].series.find((s) => s.id === seriesId);
    if (!ps) return { error: '资格赛系列赛不存在' };
    ps.played = true;
    ps.homeWins = series.homeWins;
    ps.awayWins = series.awayWins;
    ps.winnerId = series.winnerId;
    state.matchReports[seriesId] = series;
    const won = series.winnerId === state.clubId;
    updateUserPostMatch(state, series, won, true, rng);
    const oppId = ps.homeId === state.clubId ? ps.awayId : ps.homeId;
    getRoster(state, oppId).forEach((p) => {
      p.form = clamp(p.form + (won ? -3 : 3) + gauss(rng) * 1.5, 0, 100);
      p.morale = clamp(p.morale + (won ? -2 : 2), 0, 100);
    });
    addNews(state, 'playoff', `【赛区资格赛·${ps.roundName || '资格赛'}】${won ? '战胜' : '不敌'} ${oppId ? teamName(oppId) : '对手'}（${ps.homeWins}:${ps.awayWins}）`);
    return advanceGauntletAI(state, rng);
  }

  function advanceGauntletAI(state, rng) {
    rng = rng || Math.random;
    const g = state && state.playoffs && state.playoffs.gauntlet;
    if (!g) return { waitingForUser: false, userSeries: null, done: true };
    if (g.done) return { waitingForUser: false, userSeries: null, done: true, seedsAssigned: g.seedsAssigned };
    const s0 = g.rounds[0].series[0];
    const s1 = g.rounds[0].series[1];
    const playOrWait = (ps) => {
      const involvesUser = ps.homeId === state.clubId || ps.awayId === state.clubId;
      if (involvesUser) return { wait: true, userSeries: ps };
      if (!ps.homeId || !ps.awayId) return { wait: false, skipped: true };
      const higher = (ps.homeSeed || 9) <= (ps.awaySeed || 9) ? ps.homeId : ps.awayId;
      const s = simulateSeries(state, ps.homeId, ps.awayId, ps.bestOf, { rng, isPlayoff: true, homeBonusTeam: higher, quick: true });
      ps.played = true;
      ps.homeWins = s.homeWins;
      ps.awayWins = s.awayWins;
      ps.winnerId = s.winnerId;
      return { wait: false, winnerId: s.winnerId };
    };
    if (!s0.played) {
      const r0 = playOrWait(s0);
      if (r0.wait) return { waitingForUser: true, userSeries: r0.userSeries, done: false, gauntlet: g };
    }
    // 第一轮败者进入次轮
    if (s0.played && s1.awayId) s1.homeId = s0.winnerId === s0.homeId ? s0.awayId : s0.homeId;
    if (s1.awayId && !s1.played) {
      const r1 = playOrWait(s1);
      if (r1.wait) return { waitingForUser: true, userSeries: r1.userSeries, done: false, gauntlet: g };
    }
    if (s0.played && (!s1.awayId || s1.played)) {
      g.seedsAssigned = { 3: s0.winnerId || null, 4: s1.awayId ? (s1.winnerId || null) : null };
      g.worldSeeds = [g.seedsAssigned[3], g.seedsAssigned[4]].filter(Boolean);
      g.done = true;
      addNews(state, 'playoff', `【赛区资格赛】${g.worldSeeds.map((id) => teamName(id)).join('、')} 获得全球总决赛 3/4 号种子。`);
      return { waitingForUser: false, userSeries: null, done: true, seedsAssigned: g.seedsAssigned, gauntlet: g };
    }
    return { waitingForUser: false, userSeries: null, done: false, gauntlet: g };
  }

  // 推进所有不涉及用户的季后赛进程；若遇到用户未进行的系列赛则停下并返回
  function advancePlayoffsAI(state, rng, opts) {
    rng = rng || Math.random;
    if (state.intlLive) {
      if (opts && opts.quickSim) {
        finishSeasonQuickly(state, rng);
        return { seasonEnded: state.phase === 'offseason', summary: state.seasonSummary, waitingForIntl: false };
      }
      return { seasonEnded: false, waitingForIntl: true, intlLive: true, waitingForUser: false };
    }
    if (state.phase === 'offseason') return { seasonEnded: true, summary: state.seasonSummary, waitingForUser: false };
    if (state.phase !== 'playoffs' || !state.playoffs) return { seasonEnded: false, waitingForUser: false };
    let guard = 0;
    while (state.phase === 'playoffs' && guard++ < 12) {
      const r = state.playoffs.round;
      if (r >= 3) break;
      const round = state.playoffs.rounds[r];
      const userSeries = getUserPlayoffSeries(state, r);
      if (userSeries && !userSeries.played) {
        // 先模拟本轮其他系列赛，让用户比赛结束后即可直接进入下一轮
        round.series.forEach((s) => {
          if (s.id !== userSeries.id && !s.played && s.homeId && s.awayId) simulateAIPlayoffSeries(state, s, rng);
        });
        return { seasonEnded: false, waitingForUser: true, userSeries, round: r };
      }
      if (isRoundComplete(state, r)) {
        recoverAITeams(state, 2);
        const res = finalizePlayoffRoundIfComplete(state, rng);
        if (res.seasonEnded) return { seasonEnded: true, summary: state.seasonSummary, waitingForUser: false };
        if (res.waitingForIntl) return { seasonEnded: false, waitingForIntl: true, intlLiveStarted: true, intlLive: true, waitingForUser: false };
        if (res.advanced) continue;
      } else {
        round.series.forEach((s) => {
          if (!s.played && s.homeId && s.awayId) simulateAIPlayoffSeries(state, s, rng);
        });
        recoverAITeams(state, 2);
      }
    }
    const userSeries = state.phase === 'playoffs' ? getUserPlayoffSeries(state, state.playoffs.round) : null;
    if (state.phase === 'offseason') return { seasonEnded: true, summary: state.seasonSummary, waitingForUser: false };
    return { seasonEnded: false, waitingForUser: !!(userSeries && !userSeries.played), userSeries, round: state.playoffs.round };
  }

  /* ======================================================================
     14. 赛季结算
     ====================================================================== */
  function computeAwards(state, rng) {
    const standings = getStandings(state);
    const rankMap = {};
    standings.forEach((s) => { rankMap[s.teamId] = s; });
    const seasonStats = state.seasonStats || {};
    const finalSeries = state.playoffs.rounds[2].series[0];
    const championId = finalSeries.winnerId;

    const playerScores = [];
    TEAMS.forEach((t) => {
      const ws = rankMap[t.id].wins;
      getRoster(state, t.id).forEach((p) => {
        const st = seasonStats[p.id];
        let score = p.ovr + ws * 0.85 + (rankMap[t.id].rank <= 6 ? 1.0 : 0) + (p.form - 55) * 0.025 + rng() * 1.8;
        if (st) score += Math.min(1.6, st.games * 0.035 + st.mvps * 0.15);
        if (p.trait === 'popular') score += 0.3;
        playerScores.push({ playerId: p.id, name: p.name, role: p.role, teamId: t.id, teamName: t.name, ovr: p.ovr, age: p.age, potential: p.potential, score });
      });
    });
    playerScores.sort((a, b) => b.score - a.score);
    const mvp = playerScores[0];

    const allLeague = ROLES.map((role) => playerScores.filter((p) => p.role === role)[0]).filter(Boolean);
    const young = playerScores.filter((p) => p.age <= 20).sort((a, b) => (b.ovr + b.potential * 0.25 + rankMap[b.teamId].wins * 0.4) - (a.ovr + a.potential * 0.25 + rankMap[a.teamId].wins * 0.4))[0] || playerScores.find((p) => p.age <= 22) || playerScores[0];

    // 总决赛 MVP
    let finalsMvp;
    const report = state.matchReports[finalSeries.id];
    const champRoster = getRoster(state, championId);
    if (report) {
      const side = report.homeId === championId ? 'A' : 'B';
      const agg = {};
      report.games.forEach((g) => g.players[side].forEach((row) => {
        if (!agg[row.playerId]) agg[row.playerId] = { playerId: row.playerId, name: row.name, role: row.role, teamId: championId, teamName: teamName(championId), ovr: row.ovr, total: 0, n: 0 };
        agg[row.playerId].total += row.rating; agg[row.playerId].n += 1;
      }));
      const best = Object.values(agg).sort((a, b) => b.total / b.n - a.total / a.n)[0];
      if (best) finalsMvp = best;
    }
    if (!finalsMvp) {
      const bestP = champRoster.slice().sort((a, b) => b.ovr - a.ovr)[0];
      finalsMvp = bestP ? { playerId: bestP.id, name: bestP.name, role: bestP.role, teamId: championId, teamName: teamName(championId), ovr: bestP.ovr } : mvp;
    }

    // v1.2：一阵 / 二阵 / 最佳教练（游戏内荣誉，不写入真实史料）
    const firstTeam = allLeague.slice();
    const secondTeam = ROLES.map((role) => playerScores.filter((p) => p.role === role)[1]).filter(Boolean);
    const bestCoach = {
      name: state.managerName || '主教练',
      teamId: championId,
      teamName: teamName(championId),
      title: '最佳教练'
    };
    return { mvp, allLeague, firstTeam, secondTeam, young, finalsMvp, bestCoach, championId };
  }

  function findPlayerInState(state, ref) {
    if (!ref) return null;
    const rosters = state.rosters || {};
    let found = null;
    Object.keys(rosters).forEach((tid) => {
      if (found) return;
      (rosters[tid] || []).forEach((p) => {
        if (found) return;
        if ((ref.playerId && p.id === ref.playerId) || (ref.name && p.name === ref.name)) found = p;
      });
    });
    return found;
  }
  // 把 inGame 荣誉合入选手档案：仅追加，不覆盖 player-lore 真实荣誉；按 year + title 去重
  function commitAwardHonors(state, awards, rng) {
    if (!awards) return { added: 0, skipped: 0 };
    const year = state.year || (YEAR_MIN + (state.season || 1) - 1);
    const list = [];
    const push = (ref, title) => { if (ref) list.push({ ref, title }); };
    push(awards.finalsMvp, '总决赛 FMVP');
    push(awards.mvp, '常规赛 MVP');
    (awards.firstTeam || []).forEach((p) => push(p, '最佳阵容一阵'));
    (awards.secondTeam || []).forEach((p) => push(p, '最佳阵容二阵'));
    push(awards.young, '最佳新秀');
    let added = 0, skipped = 0;
    list.forEach((item) => {
      const p = findPlayerInState(state, item.ref);
      if (!p) { skipped += 1; return; }
      p.honors = Array.isArray(p.honors) ? p.honors : [];
      const real = (p.real === true && global.RiftPlayerLore && global.RiftPlayerLore.honorsFor)
        ? global.RiftPlayerLore.honorsFor(p.realKey || p.name, year + 1) : [];
      const dup = p.honors.some((h) => h && h.year === year && h.title === item.title)
        || real.some((h) => h && h.year === year && h.title === item.title);
      if (dup) { skipped += 1; return; }
      p.honors.push({
        year, type: 'award', title: item.title,
        team: item.ref.teamName || item.ref.team || '', inGame: true
      });
      added += 1;
    });
    return { added, skipped };
  }
  function getTrophyDetails(state) {
    return (state && Array.isArray(state.trophyDetails)) ? state.trophyDetails : [];
  }

  function endSeason(state, rng) {
    rng = rng || Math.random;
    if (state.intlLive) {
      simRestOfIntl(state, rng);
      finalizeIntlTournament(state, rng);
      if (state.phase === 'offseason' && state.seasonSummary) return state.seasonSummary;
    }
    if (state.phase === 'offseason' && state.seasonSummary) return state.seasonSummary;
    const playoffs = state.playoffs;
    if (!playoffs) return null;
    const finalSeries = playoffs.rounds[2].series[0];
    const championId = finalSeries.winnerId;
    const runnerUpId = finalSeries.homeId === championId ? finalSeries.awayId : finalSeries.homeId;
    const standings = getStandings(state);
    const order = playoffs.regularOrder || standings.map((s) => s.teamId);
    const regRank = {};
    order.forEach((id, i) => { regRank[id] = i + 1; });
    const stage = {}; // 1 冠军 2 亚军 3 四强 4 首轮 5 未进季后赛
    const finishRank = {};
    finishRank[championId] = 1; stage[championId] = 1;
    finishRank[runnerUpId] = 2; stage[runnerUpId] = 2;
    const sfLosers = playoffs.rounds[1].series.map((s) => (s.homeId === s.winnerId ? s.awayId : s.homeId)).filter(Boolean);
    sfLosers.sort((a, b) => regRank[a] - regRank[b]);
    sfLosers.forEach((id, i) => { finishRank[id] = 3 + i; stage[id] = 3; });
    const qfLosers = playoffs.rounds[0].series.map((s) => (s.homeId === s.winnerId ? s.awayId : s.homeId)).filter(Boolean);
    qfLosers.sort((a, b) => regRank[a] - regRank[b]);
    qfLosers.forEach((id, i) => { finishRank[id] = 5 + i; stage[id] = 4; });
    order.slice(6).forEach((id, i) => { finishRank[id] = 7 + i; stage[id] = 5; });

    const user = state.clubId;
    const userStage = stage[user] || 5;
    const userFinish = finishRank[user] || 12;
    const userReg = regRank[user] || 12;
    const obj = state.objectives;

    // 奖金
    const prizeTable = { 1: 1800, 2: 1000, 3: 600, 4: 600, 5: 380, 6: 380, 7: 260, 8: 230, 9: 200, 10: 170, 11: 140, 12: 110 };
    const prize = prizeTable[userFinish] || 100;
    state.cash = Math.round(state.cash + prize);

    const regularMet = userReg <= obj.targetRank;
    const playoffMet = userStage <= obj.targetFinish;
    const financeMet = state.cash >= obj.financeTarget;
    const exceededPlayoff = userStage < obj.targetFinish;

    let boardDelta = 0;
    boardDelta += regularMet ? 7 : -5;
    if (playoffMet) {
      boardDelta += userStage === 1 ? 14 : userStage === 2 ? 9 : userStage === 3 ? 6 : 3;
    } else {
      boardDelta -= (userStage - obj.targetFinish >= 2) ? 10 : 6;
    }
    boardDelta += financeMet ? 4 : -5;
    state.boardConfidence = clamp(state.boardConfidence + boardDelta, 3, 100);

    const metCount = [regularMet, playoffMet, financeMet].filter(Boolean).length;
    let grade;
    if (userStage === 1) grade = 'S';
    else if (metCount === 3) grade = 'A';
    else if (metCount === 2) grade = 'B';
    else if (metCount === 1) grade = 'C';
    else grade = 'D';

    const actualStageLabel = userStage === 1 ? '总冠军' : userStage === 2 ? '亚军' : userStage === 3 ? '四强' : userStage === 4 ? '季后赛首轮' : `常规赛第${userReg}名`;
    const objectives = [
      { key: 'regular', label: `常规赛前 ${obj.targetRank} 名`, target: `前 ${obj.targetRank} 名`, actual: `第 ${userReg} 名`, met: regularMet, weight: '高' },
      { key: 'playoff', label: TARGET_FINISH_LABELS[obj.targetFinish], target: TARGET_FINISH_LABELS[obj.targetFinish], actual: actualStageLabel, met: playoffMet, weight: '高' },
      { key: 'finance', label: `赛季末资金 ≥ ${obj.financeTarget} 万`, target: `${obj.financeTarget} 万`, actual: `${state.cash} 万`, met: financeMet, weight: '中' }
    ];

    const awards = computeAwards(state, rng);
    commitAwardHonors(state, awards, rng);
    const finalScore = `${finalSeries.homeWins} : ${finalSeries.awayWins}`;
    const boardMessage = grade === 'S' ? '董事会欣喜若狂：冠军奖杯是最好的答卷，你的帅位稳如磐石。'
      : grade === 'A' ? '董事会非常满意：赛季目标全部达成，俱乐部正走在正确的轨道上。'
      : grade === 'B' ? '董事会基本认可：有亮点也有遗憾，下赛季需要更进一步。'
      : grade === 'C' ? '董事会略有失望：仅完成部分目标，休赛期必须拿出改变。'
      : '董事会震怒：这是一个失败的赛季，你需要立刻证明自己。';

    const summary = {
      season: state.season,
      championId, runnerUpId, finalsScore: finalScore,
      userStage, userFinishRank: userFinish, userRegRank: userReg,
      regularStandings: order.map((id, i) => ({ rank: i + 1, teamId: id, wins: standings.find((s) => s.teamId === id).wins, losses: standings.find((s) => s.teamId === id).losses, gameDiff: standings.find((s) => s.teamId === id).gameDiff })),
      objectives, grade, prize, boardDelta, boardConfidence: state.boardConfidence, boardMessage,
      cashAfter: state.cash, financeTarget: obj.financeTarget,
      awards, objectivesMetCount: metCount, exceededPlayoff,
      splitName: playoffs.splitName || null,
      mode: state.mode, leagueTier: state.leagueTier, leagueName: getLeague(state).fullName,
      promotionEligible: state.mode === 'custom' && state.leagueTier === 'secondary' && (userReg <= 2 || userStage <= 2),
      playoffResults: {
        qf: playoffs.rounds[0].series.map((s) => ({ homeId: s.homeId, awayId: s.awayId, homeWins: s.homeWins, awayWins: s.awayWins, winnerId: s.winnerId })),
        sf: playoffs.rounds[1].series.map((s) => ({ homeId: s.homeId, awayId: s.awayId, homeWins: s.homeWins, awayWins: s.awayWins, winnerId: s.winnerId })),
        final: { homeId: finalSeries.homeId, awayId: finalSeries.awayId, homeWins: finalSeries.homeWins, awayWins: finalSeries.awayWins, winnerId: finalSeries.winnerId }
      }
    };
    state.seasonSummary = summary;
    (state.rosters[championId] || []).forEach((p) => { p.titles = (p.titles || 0) + 1; });
    // 联赛冠军荣誉（仅用户）
    if (championId === state.clubId) {
      addHonor(state, state.year || ERA_YEAR, 'lpl', `${getLeague(state).name} 总冠军`);
    }
    // 全球总决赛战报并入赛季总结（由季后赛后的多阶段 Worlds 产生）
    const lastEv = state.lastIntlEvent;
    if (lastEv && lastEv.year === state.year && lastEv.type === 'worlds') {
      summary.intl = { type: 'worlds', name: lastEv.name, championName: lastEv.championName, userStage: lastEv.userStage, userFinishText: lastEv.userFinishText, userScore: lastEv.userScore, userOppId: lastEv.userOppId, fmvp: lastEv.fmvp ? lastEv.fmvp.name : null };
    } else if (state.mode === 'custom' && state.leagueTier === 'secondary') {
      addNews(state, 'intl', `【国际赛】次级联赛队伍暂无全球总决赛参赛席位，冲击 LPL 后再战世界之巅。`);
    }
    checkAchievements(state);
    const headCoach = state.managerName || playoffs.championCoach || null;
    playoffs.championCoach = headCoach;
    const trophy = {
      season: state.season, year: state.year,
      split: playoffs.splitName || '春季/夏季',
      formatLabel: playoffs.formatLabel || '赛制待考',
      championId, runnerUpId, finalsScore: finalScore,
      fmvpId: awards.finalsMvp ? (awards.finalsMvp.playerId || null) : null,
      fmvpName: awards.finalsMvp ? (awards.finalsMvp.name || null) : null,
      headCoach
    };
    state.trophyDetails = Array.isArray(state.trophyDetails) ? state.trophyDetails : [];
    state.trophyDetails.push(trophy);
    if (state.trophyDetails.length > 40) state.trophyDetails.shift();
    state.history.push({
      season: state.season, championId, championName: teamName(championId),
      userRank: userFinish, userRegRank: userReg, userStage, grade, prize,
      split: trophy.split, finalsScore: finalScore,
      fmvpId: trophy.fmvpId, fmvpName: trophy.fmvpName, headCoach,
      objectivesMet: metCount, objectives: objectives.map((o) => ({ label: o.label, met: o.met }))
    });
    state.phase = 'offseason';
    addNews(state, 'season', `【赛季总结】${teamName(championId)} 夺得第 ${state.season} 赛季总冠军！${teamName(state.clubId)} 最终排名第 ${userFinish}，赛季评级 ${grade}，获得奖金 ${prize} 万。`);
    return summary;
  }

  /* ======================================================================
     15. 新赛季
     ====================================================================== */
  function developPlayerOffseason(p, isUser, bonuses, rng) {
    const coreAttrs = ['mech', 'lane', 'fight', 'macro'];
    let delta = 0;
    if (p.age <= 23) {
      const gap = Math.max(0, p.potential - p.ovr);
      if (gap > 0) {
        delta = clamp(gap * 0.30 + rng() * 1.2, 0.3, 5.0) * GROWTH_PACE.offseason;
        if (isUser) delta *= 1 + bonuses.academyGrowth * 1.2;
        if (p.trait === 'prodigy') delta *= 1.12;
      }
    } else if (p.age <= 26) {
      if (p.ovr < p.potential) delta = rng() * 0.8;
    } else {
      const dec = p.age <= 29 ? 0.4 + rng() * 0.8 : p.age <= 31 ? 1.2 + rng() * 1.0 : 2.0 + rng() * 1.6;
      delta = -dec;
      if (p.trait === 'ironman') delta *= 0.85;
    }
    if (Math.abs(delta) > 0.01) {
      // 按位置权重分布，增加一点随机
      const w = ROLE_WEIGHTS[p.role];
      coreAttrs.forEach((a) => {
        const share = delta * (w[a] / 0.9) * (0.75 + rng() * 0.5);
        p.attrs[a] = clamp(p.attrs[a] + share, 32, 99);
      });
      // 修正实际变化≈delta
      const before = p.ovr;
      refreshPlayer(p);
      const drift = delta - (p.ovr - before);
      if (Math.abs(drift) > 0.01) {
        coreAttrs.forEach((a) => { p.attrs[a] = clamp(p.attrs[a] + drift, 32, 99); });
      }
    }
    ['mech', 'lane', 'fight', 'macro', 'consistency', 'leadership'].forEach((a) => { p.attrs[a] = round2(p.attrs[a]); });
    if (p.age >= 27) p.potential = Math.max(p.ovr, Math.min(p.potential, p.ovr + (p.age <= 29 ? 1 : 0)));
    refreshPlayer(p);
    return p.ovr;
  }

  function generateYouthForUser(state, rng, used, bonuses) {
    const roster = getUserRoster(state);
    const counts = {};
    ROLES.forEach((r) => { counts[r] = roster.filter((p) => p.role === r).length; });
    const minCount = Math.min(...ROLES.map((r) => counts[r]));
    const needRoles = ROLES.filter((r) => counts[r] === minCount);
    const role = pick(needRoles.length ? needRoles : ROLES, rng);
    const target = clamp(bonuses.academyYouthOvr + gauss(rng) * 2.2, 57, 79);
    const age = 18 + Math.floor(rng() * 2);
    const p = generatePlayer(rng, {
      role, targetOvr: target, age, teamId: state.clubId, used, isStarter: false,
      forceTrait: rng() < 0.55 ? ['prodigy', 'bigheart', 'steady', 'grinder', 'clutch'] : null,
      contractYears: 3
    });
    p.potential = clamp(Math.round(Math.max(p.potential, bonuses.academyYouthPot + rng() * 4.5)), p.ovr + 4, 95);
    p.salary = 25;
    p.value = marketValue(p);
    p.form = 58; p.morale = 70; p.stamina = 96; p.injuryWeeks = 0;
    return p;
  }

  function refillAIRosters(state, rng, used) {
    TEAMS.forEach((t) => {
      if (t.id === state.clubId) return;
      const roster = getRoster(state, t.id);
      if (roster.length < 8) {
        // 优先补齐缺少的位置
        while (roster.length < 8) {
          const counts = {};
          ROLES.forEach((r) => { counts[r] = roster.filter((p) => p.role === r).length; });
          const minCount = Math.min(...ROLES.map((r) => counts[r]));
          const role = pick(ROLES.filter((r) => counts[r] === minCount), rng);
          const target = clamp(t.baseOvr - 6.5 + gauss(rng) * 2, 55, 85);
          const p = generatePlayer(rng, {
            role, targetOvr: target, age: 18 + Math.floor(rng() * 6), teamId: t.id, used, isStarter: false,
            contractYears: 2 + Math.floor(rng() * 2)
          });
          p.salary = expectedSalary(p);
          roster.push(p);
        }
      }
    });
  }

  /* ------------------------------ 联赛升级 ------------------------------ */
  // 自建队伍在次级联赛常规赛前 2（或打进决赛）即可升级 LPL
  function maybePromoteLeague(state, rng) {
    if (state.mode !== 'custom' || state.leagueTier !== 'secondary') return null;
    const sum = state.seasonSummary;
    if (!sum) return null;
    const rank = sum.userRegRank || 12;
    if (rank > 2 && sum.userStage > 2) return null;
    return promoteToLPL(state, rng);
  }

  function promoteToLPL(state, rng) {
    rng = rng || Math.random;
    const user = state.clubId;
    const old = TEAM_MAP[user] || {};
    const promoted = Object.assign({}, old, {
      tier: 'C', tierLabel: 'LPL 新军',
      rep: clamp((old.rep || 1.5) + 1.4, 1, 5),
      baseOvr: clamp((old.baseOvr || 64) + 2, 60, 90),
      financeTarget: Math.round(((old.financeTarget || 900) * 1.8) / 100) * 100,
      targetRank: 6, targetFinish: 4,
      initialChem: old.initialChem || 58,
      desc: `从 ${RD.leagueForYear('secondary', state.year).fullName} 一路打上来的新军，如今站在 ${LEAGUES.lpl.fullName} 的舞台上。青训与务实经营，是这支队伍最大的资本。`
    });
    // 按升级后年份取全部真实 LPL 俱乐部，玩家自建队作为新军加入（不挤掉真实参赛队、不凑固定 12 支）
    const lplPool = buildLeagueTeams((state.year || DEFAULT_START_YEAR) + 1, rng, {});
    state.teams = lplPool.filter((t) => t.id !== user).concat([promoted]);
    activateLeague(state);
    const used = collectUsedNames(state);
    TEAMS.forEach((t) => {
      if (t.id === user) return;
      state.rosters[t.id] = buildRosterForTeam(t, rng, used);
      state.aiTactics[t.id] = { style: t.tactics.style, tempo: t.tactics.tempo, focus: t.tactics.focus };
      state.aiChemistry[t.id] = t.initialChem;
    });
    Object.keys(state.rosters).forEach((id) => { if (id !== user && !TEAM_MAP[id]) delete state.rosters[id]; });
    Object.keys(state.aiTactics).forEach((id) => { if (!TEAM_MAP[id]) delete state.aiTactics[id]; });
    Object.keys(state.aiChemistry).forEach((id) => { if (!TEAM_MAP[id]) delete state.aiChemistry[id]; });
    state.leagueTier = 'lpl';
    state.promotedSeen = true;
    state.fanbase = clamp(state.fanbase + 18, 5, 100);
    state.cash += 900;
    state.boardConfidence = clamp(state.boardConfidence + 12, 3, 100);
    if (state.objectives) {
      state.objectives.baseTargetRank = promoted.targetRank;
      state.objectives.baseTargetFinish = promoted.targetFinish;
      state.objectives.financeTarget = promoted.financeTarget;
    }
    addNews(state, 'season', `【历史性升级】${promoted.name} 成功冲上 ${LEAGUES.lpl.fullName}！获得升级奖金 900 万，粉丝热度大幅提升，董事会信心 +12。`);
    addNews(state, 'league', `新赛季起，${promoted.name} 将与 ${TEAMS.filter((t) => t.id !== user).map((t) => t.name).slice(0, 3).join('、')} 等 LPL 俱乐部同场竞技。`);
    return { league: 'lpl', leagueName: LEAGUES.lpl.fullName, prize: 900, teamName: promoted.name };
  }

  /* ======================================================================
     16b. 年份推进与联赛名录演化 / 转会模拟
     ====================================================================== */
  // 年份 +1：俱乐部进出、更名迁城、老将退役、名单快照；全部写回 state 保证存档一致
  function evolveLeague(state, rng, opts) {
    opts = opts || {};
    if (!state.joined) return { changes: [], year: state.year || ERA_YEAR };
    rng = rng || Math.random;
    const newYear = clamp((state.year || DEFAULT_START_YEAR) + 1, YEAR_MIN, YEAR_MAX + 30);
    setEra(newYear);
    state.year = newYear;
    const changes = [];
    const used = collectUsedNames(state);
    const oldTeams = (state.teams || []).slice();
    const oldById = {};
    oldTeams.forEach((t) => { oldById[t.id] = t; });

    let next;
    if (opts.skipTeams) next = oldTeams.slice();
    else if (state.leagueTier === 'secondary') {
      const userT = oldById[state.clubId] || oldTeams[oldTeams.length - 1];
      next = buildSecondaryTeams(newYear, rng).concat([userT]);
    } else {
      next = buildLeagueTeams(newYear, rng, { forceClubId: state.clubId });
      if (!next.some((t) => t.id === state.clubId) && oldById[state.clubId]) {
        next[next.length - 1] = Object.assign({}, oldById[state.clubId]);
      }
    }

    // 同 id 的名称 / 简称 / 城市变化 → 名录与队徽索引自动同步
    next.forEach((t) => {
      const o = oldById[t.id];
      if (o && (o.name !== t.name || o.code !== t.code || o.city !== t.city)) {
        changes.push({ type: 'rename', id: t.id, from: o.name, to: t.name, code: t.code, city: t.city });
        pushTransferLog(state, { type: 'rename', teamId: t.id, text: `${o.name} → ${t.name}（${t.code}）` });
        addNews(state, 'league', `【俱乐部变更】${o.name} 自 ${newYear} 赛季起更名为 ${t.name}（${t.code}），主场迁至 ${t.city}。`);
      }
    });

    const nextIds = {};
    next.forEach((t) => { nextIds[t.id] = t; });

    // 退出俱乐部：球员全部流入自由市场（是否退役由 startNewSeason 的个人退役模型统一评估），清理阵容与 AI 状态
    oldTeams.forEach((t) => {
      if (nextIds[t.id]) return;
      const roster = state.rosters[t.id] || [];
      roster.forEach((p) => {
        p.teamId = null; p.contractYears = 1;
        p.salary = expectedSalary(p); p.value = marketValue(p);
        state.freeAgents.push(p);
      });
      delete state.rosters[t.id];
      if (state.aiTactics) delete state.aiTactics[t.id];
      if (state.aiChemistry) delete state.aiChemistry[t.id];
      changes.push({ type: 'leave', id: t.id, name: t.name });
      pushTransferLog(state, { type: 'leave', teamId: t.id, text: `${t.name} 退出 ${newYear} 赛季联赛，${roster.length} 名选手进入自由市场` });
      addNews(state, 'league', `【联赛名录】${t.name} 自 ${newYear} 赛季起退出联赛，队内选手进入自由市场。`);
    });

    // 新加入俱乐部：按当前年代名池生成完整阵容
    next.forEach((t) => {
      if (oldById[t.id]) return;
      state.rosters[t.id] = buildRosterForTeam(t, rng, used);
      if (!state.aiTactics) state.aiTactics = {};
      if (!state.aiChemistry) state.aiChemistry = {};
      state.aiTactics[t.id] = { style: t.tactics.style, tempo: t.tactics.tempo, focus: t.tactics.focus };
      state.aiChemistry[t.id] = t.initialChem;
      changes.push({ type: 'join', id: t.id, name: t.name, code: t.code });
      pushTransferLog(state, { type: 'join', teamId: t.id, text: `${t.name}（${t.code}）加入 ${newYear} 赛季联赛` });
      addNews(state, 'league', `【联赛名录】${t.name}（${t.code}）加入 ${newYear} 赛季联赛，落户 ${t.city}。`);
    });

    state.teams = next;
    activateLeague(state); // 重建 TEAM_MAP / 同步年代名池

    // 注：选手退役统一在 startNewSeason 中由 retirementAssessment 个人模型集中模拟（此处不再硬编码年龄一刀切）
    refillAIRosters(state, rng, used);

    state.leagueHistory = state.leagueHistory || [];
    state.leagueHistory.push({ year: newYear, teams: next.map((t) => ({ id: t.id, code: t.code, name: t.name, city: t.city })) });
    if (state.leagueHistory.length > 30) state.leagueHistory.shift();
    addNews(state, 'league', `【${newYear} 赛季】联赛名录已更新：${next.length} 支俱乐部 · ${eraLabel(newYear)}。`);
    return { year: newYear, changes, teams: next };
  }

  // 转会模拟：仅在玩家加入俱乐部后、转会窗开放期间运行；所有变动直接写回 rosters / freeAgents
  function stepAITransferMarket(state, rng) {
    if (!state.joined) return { moves: [] };
    rng = rng || Math.random;
    const win = getTransferWindow(state);
    if (!win.open) return { moves: [] };
    const ai = (state.teams || []).filter((t) => t.id !== state.clubId);
    if (ai.length < 2) return { moves: [] };
    const moves = [];
    const rounds = rng() < 0.66 ? 1 + (rng() < 0.32 ? 1 : 0) : 0;
    for (let k = 0; k < rounds; k++) {
      const r = rng();
      if (r < 0.46 && (state.freeAgents || []).length) {
        const t = pick(ai, rng);
        const tRoster = state.rosters[t.id] || [];
        if (tRoster.length >= MAX_ROSTER) continue;
        // AI 引援也按 LPL 建队逻辑：优先本土选手，外援名额（队内非本土身份 ≤ 2）未满才考虑外援
        const krEra = state.year >= 2014 && state.year <= 2016;
        const maxForeignRoster = krEra ? 3 : 2;
        const fCount = tRoster.filter((x) => x.foreign).length;
        let cands = state.freeAgents.filter((x) => tRoster.filter((y) => y.role === x.role).length < 2);
        if (!cands.length) cands = state.freeAgents.slice();
        if (fCount >= maxForeignRoster) cands = cands.filter((x) => !x.foreign);
        const cnCands = cands.filter((x) => !x.foreign);
        const cnBias = krEra ? 0.55 : 0.82;
        const pickPool = (cnCands.length && rng() < cnBias) ? cnCands : cands;
        if (!pickPool.length) continue;
        const p = pick(pickPool, rng);
        state.freeAgents = state.freeAgents.filter((x) => x.id !== p.id);
        p.teamId = t.id; p.contractYears = 1 + Math.floor(rng() * 3);
        p.signedInLpl = true;
        if (p.lckPool) delete p.lckPool;
        p.salary = expectedSalary(p); p.value = marketValue(p);
        p.form = clamp(50 + rng() * 10, 40, 80); p.morale = clamp(58 + rng() * 10, 45, 85);
        applyOrigin(p, state.year);
        state.rosters[t.id].push(p);
        moves.push({ type: 'in', teamId: t.id, playerName: p.name, role: p.role, ovr: p.ovr, text: `${t.name} 签下自由人 ${p.name}（${ROLE_META[p.role].name}）` });
      } else if (r < 0.82) {
        const from = pick(ai, rng);
        const roster = state.rosters[from.id] || [];
        if (roster.length <= 6) continue;
        const cands = roster.filter((p) => p.age >= 24 || p.contractYears <= 1 || p.ovr < 70);
        if (!cands.length) continue;
        const p = pick(cands, rng);
        const to = pick(ai.filter((t) => t.id !== from.id), rng);
        const toRoster = state.rosters[to.id] || [];
        if (toRoster.length >= MAX_ROSTER) continue;
        // AI 队间交易同样避免在已有 2 名外援的情况下盲目囤积外援（明显升级除外）
        if (p.foreign && toRoster.filter((x) => x.foreign).length >= 2) {
          const worstF = toRoster.filter((x) => x.foreign).sort((a, b) => a.ovr - b.ovr)[0];
          if (!worstF || p.ovr <= worstF.ovr + 3) continue;
        }
        state.rosters[from.id] = roster.filter((x) => x.id !== p.id);
        p.teamId = to.id; p.contractYears = 2;
        p.salary = expectedSalary(p); p.value = marketValue(p);
        p.morale = clamp(p.morale + 4, 0, 100);
        state.rosters[to.id].push(p);
        moves.push({ type: 'move', teamId: to.id, fromTeam: from.id, playerName: p.name, role: p.role, ovr: p.ovr, fee: Math.round(p.value * 0.8 / 10) * 10, text: `${p.name} 从 ${from.name} 转会至 ${to.name}` });
      } else {
        const from = pick(ai, rng);
        const roster = state.rosters[from.id] || [];
        if (roster.length <= 6) continue;
        const weak = roster.filter((x) => x.age >= 28 || x.ovr < 66);
        const p = pick(weak.length ? weak : roster, rng);
        state.rosters[from.id] = roster.filter((x) => x.id !== p.id);
        p.teamId = null; p.contractYears = 1;
        p.salary = expectedSalary(p); p.value = marketValue(p);
        state.freeAgents.push(p);
        moves.push({ type: 'out', teamId: from.id, playerName: p.name, role: p.role, ovr: p.ovr, text: `${from.name} 释放 ${p.name} 进入自由市场` });
      }
    }
    moves.forEach((m) => {
      pushTransferLog(state, Object.assign({ source: 'ai' }, m));
      addNews(state, 'transfer', `【转会动态】${m.text}`);
    });
    return { moves };
  }

  function startNewSeason(state, rng) {
    rng = rng || Math.random;
    const lastSummary = state.seasonSummary;
    // 先把刚结束赛季的个人数据归档到 career（在年份 +1 与退役离队之前执行，保证年份与履历完整）
    recordSeasonCareers(state);
    const op = ensureOperations(state);
    op.demand = null;
    op.demandCooldown = 0;
    op.socialLastWeek = 0;
    op.socialStreak = 0;
    if (lastSummary) {
      const perf = lastSummary.userStage === 1 ? 6 : lastSummary.userStage <= 3 ? 3 : lastSummary.userStage <= 4 ? 1 : -4;
      op.sponsorSatisfaction = clamp(round1((op.sponsorSatisfaction || 72) + perf), 20, 100);
    }
    // 0) 自建队伍升级判定（会重建联赛战队表与 AI 阵容）
    const leaguePromotion = maybePromoteLeague(state, rng);
    // 年份推进 + 名录演化：之后的年龄/合同/自由市场/赛程全部基于新年份与新战队表
    const leagueEvolution = evolveLeague(state, rng, { skipTeams: !!leaguePromotion });
    const lastHistory = state.history[state.history.length - 1] || null;
    const user = state.clubId;
    const team = getTeam(user);
    const bonuses = getFacilityBonuses(state);
    const used = collectUsedNames(state);
    const departures = [];
    const developments = [];
    const youths = [];

    // 1) 全局年龄 +1、成长/下滑（退役评估在年龄与能力结算之后进行，让「选手本人」基于最新身体与实力做决定）
    const leavingIds = new Set();
    const processed = new Set();
    TEAMS.forEach((t) => {
      getRoster(state, t.id).forEach((p) => {
        if (processed.has(p.id)) return;
        processed.add(p.id);
        p.age += 1;
        if (t.id === user) {
          const before = p.ovr;
          const after = developPlayerOffseason(p, true, bonuses, rng);
          developments.push({ name: p.name, role: p.role, age: p.age, before, after, delta: after - before });
        } else {
          developPlayerOffseason(p, false, bonuses, rng);
        }
      });
    });
    (state.freeAgents || []).forEach((p) => { if (!processed.has(p.id)) p.age += 1; });

    // 1.5) 个人化退役模拟：覆盖用户队、AI 队与自由球员；退役者不再进入自由市场
    const retirementRecords = runOffseasonRetirements(state, rng);
    const userRetirements = retirementRecords.filter((r) => r.userClub);
    const leagueRetirements = retirementRecords.filter((r) => !r.userClub);
    if (userRetirements.length) {
      addNews(state, 'club', `【退役名单】休赛期 ${userRetirements.map((r) => `${r.name}（${r.age} 岁）`).join('、')} 告别赛场，可在「荣誉室 · 退役名人堂」回顾其生涯。`);
    }

    // 2) 合同到期离队（用户阵容中未退役者）
    getUserRoster(state).forEach((p) => {
      if (p.contractYears <= 1) { leavingIds.add(p.id); departures.push({ name: p.name, role: p.role, ovr: p.ovr, age: p.age }); }
    });

    // 3) 移除离队球员，剩余合同年限 -1
    const userRoster = getUserRoster(state);
    state.rosters[user] = userRoster.filter((p) => !leavingIds.has(p.id));
    state.rosters[user].forEach((p) => {
      if (p.contractYears > 1) p.contractYears -= 1;
      p.form = round1(clamp(p.form * 0.5 + 58 * 0.5 + gauss(rng) * 2, 45, 78));
      p.morale = round1(clamp(p.morale * 0.5 + 63 * 0.5, 45, 85));
      p.stamina = round1(94 + rng() * 6);
      p.injuryWeeks = 0;
      p.value = marketValue(p);
    });

    // 4) 青训梯队：休赛期成长、超龄毕业、学院设施补充苗子
    const youthGraduates = [];
    (state.youthSquad = state.youthSquad || []).forEach((p) => {
      p.age += 1;
      developPlayerOffseason(p, true, bonuses, rng);
      p.value = 0;
      p.form = round1(clamp(p.form * 0.5 + 60 * 0.5, 45, 80));
      p.morale = round1(clamp(p.morale * 0.5 + 70 * 0.5, 50, 90));
      p.stamina = 96;
      p.injuryWeeks = 0;
      p.ready = p.age >= YOUTH.promoteMinAge && p.ovr >= YOUTH.promoteMinOvr;
    });
    state.youthSquad = state.youthSquad.filter((p) => {
      if (p.age <= YOUTH.graduateAge) return true;
      youthGraduates.push({ name: p.name, role: p.role, age: p.age, ovr: p.ovr });
      state.academy.graduated = (state.academy.graduated || 0) + 1;
      addNews(state, 'youth', `【梯队毕业】${p.name}（${ROLE_META[p.role].name}）已超过青训年龄上限，离开梯队进入自由市场。`);
      return false;
    });
    state.youthIntake = null;
    state.academy.lastScoutAt = null;
    state.academy.scoutCountSeason = 0;
    // 青训学院设施：每赛季自动向梯队补充高质量苗子（受名额限制）
    for (let i = 0; i < bonuses.academyCount; i++) {
      if (state.academy.level <= 0 || youthSlotsLeft(state) <= 0) break;
      const y = generateYouthProspect(state, rng, used, 3 + bonuses.academyYouthOvr * 0.12);
      y.joinedSeason = state.season;
      state.youthSquad.push(y);
      youths.push({ name: y.name, role: y.role, age: y.age, ovr: y.ovr, potential: y.potential, trait: y.trait, source: '青训学院' });
      addNews(state, 'youth', `【学院推荐】${y.name}（${ROLE_META[y.role].name}，${y.age}岁，能力 ${y.ovr} / 潜力 ${y.potential}）进入青训梯队。`);
    }
    // 5) 人数兜底（至少 5 人）
    while (state.rosters[user].length < MIN_ROSTER) {
      const counts = {};
      ROLES.forEach((r) => { counts[r] = state.rosters[user].filter((p) => p.role === r).length; });
      const minCount = Math.min(...ROLES.map((r) => counts[r]));
      const role = pick(ROLES.filter((r) => counts[r] === minCount), rng);
      const p = generatePlayer(rng, { role, targetOvr: clamp(team.baseOvr - 8 + gauss(rng) * 2, 58, 75), age: 21 + Math.floor(rng() * 4), teamId: user, used, isStarter: false, contractYears: 2 });
      p.salary = Math.max(20, roundTo(expectedSalary(p) * 0.9, 5));
      p.form = 58; p.morale = 62; p.stamina = 95;
      state.rosters[user].push(p);
      addNews(state, 'transfer', `【紧急签约】为补足大名单，俱乐部签下自由球员 ${p.name}（${ROLE_META[role].name}，能力 ${p.ovr}）。`);
    }
    // 6) 清理用户赛季统计中已离队者
    Object.keys(state.seasonStats || {}).forEach((pid) => {
      if (!state.rosters[user].some((p) => p.id === pid)) delete state.seasonStats[pid];
    });

    // 7) 自由市场重组：未签约 LCK 外援候选返回韩国赛区；部分本土自由人留池；补充新本土自由人与适量韩援
    applyOriginsToAll(state);
    const newFAs = [];
    let returnedKr = 0;
    (state.freeAgents || []).forEach((p) => {
      if (p.lckPool && !p.signedInLpl) { returnedKr++; return; }
      if (p.age >= 33) return;
      if (rng() < 0.5) newFAs.push(p);
    });
    departures.forEach((d) => {
      // 离队球员以自由身进入市场（需要找回原对象）
      const old = state._departingPlayers && state._departingPlayers[d.name];
      if (old) { old.teamId = null; old.contractYears = 1; old.salary = expectedSalary(old); old.value = marketValue(old); applyOrigin(old, state.year); newFAs.push(old); }
    });
    // 补充新的本土自由球员（CN 风格 ID，不混入韩援/欧美 ID）
    const faCount = 10;
    for (let i = 0; i < faCount; i++) {
      const role = ROLES[i % ROLES.length];
      const target = 63 + rng() * 17;
      const age = 19 + Math.floor(rng() * 10);
      const p = generatePlayer(rng, { role, targetOvr: target, age, teamId: null, used, isStarter: false, nat: 'CN', forceTrait: rng() < 0.4 ? ['prodigy', 'bigheart', 'steady', 'clutch', 'popular', 'commander'] : null, contractYears: 1 });
      p.salary = expectedSalary(p); p.morale = 62; p.form = 55; p.stamina = 93;
      newFAs.push(p);
    }
    state.freeAgents = newFAs.slice(0, 24);
    ensureKoreanFreeAgents(state, rng, state.leagueTier === 'secondary' ? 0 : krImportTargetForYear(state.year));
    if (returnedKr > 0) {
      addNews(state, 'transfer', `【外援流动】${returnedKr} 名未签约外援候选结束试训返回原赛区，自由市场持续以本土选手为主。`);
    }

    // 8) AI 阵容补全、状态重置 + 生涯库按新年份刷新（历史履历与荣誉随年份扩展）
    refillAIRosters(state, rng, used);
    if (global.RiftPlayerLore) {
      TEAMS.forEach((t) => { getRoster(state, t.id).forEach((p) => global.RiftPlayerLore.applyToPlayer(p, state.year)); });
      (state.freeAgents || []).forEach((p) => global.RiftPlayerLore.applyToPlayer(p, state.year));
      applyOriginsToAll(state);
    }
    state.intlMsiDone = false;
    state.intlFirstStandDone = false;
    state.intlWorldsDone = false;
    TEAMS.forEach((t) => {
      if (t.id === user) return;
      getRoster(state, t.id).forEach((p) => {
        p.form = round1(50 + rng() * 14);
        p.morale = round1(56 + rng() * 14);
        p.stamina = round1(93 + rng() * 7);
        p.injuryWeeks = 0;
        p.contractYears = 1 + Math.floor(rng() * 3);
        p.value = marketValue(p);
      });
      state.aiChemistry[t.id] = clamp(t.initialChem + gauss(rng) * 2 - 1.5, 54, 72);
      // AI 每季有概率调整战术：在契合当前首发属性前 3 的体系中切换，避免随机换入低契合体系自废武功
      if (rng() < 0.3) {
        const startersAi = getStarterPlayers(state, t.id);
        const avgAi = getTeamAttrAverages(startersAi);
        const rankedStyles = Object.keys(STYLES).map((sid) => ({ sid, fit: rosterStyleFit(avgAi, STYLES[sid]) })).sort((a, b) => b.fit - a.fit);
        const curStyle = state.aiTactics[t.id] && state.aiTactics[t.id].style;
        const candStyles = rankedStyles.slice(0, 3).map((x) => x.sid).filter((sid) => sid !== curStyle);
        if (candStyles.length) state.aiTactics[t.id].style = pick(candStyles, rng);
      }
    });

    // 9) 赛季推进与重置（生涯归档已在年龄增长与退役之前完成）
    state.season += 1;
    state.week = 1;
    state.phase = 'regular';
    state.playoffs = null;
    state.schedule = generateSchedule(TEAMS.map((t) => t.id));
    if (typeof archiveCurrentReports === 'function') archiveCurrentReports(state);
    state.matchReports = {};
    state.lastWeekReport = null;
    state.lastLineup = null;
    state.seasonSummary = null;
    state.seasonStats = {};
    state.eventHistory = [];
    state.chemistry = clamp(56 + team.rep * 1.6 - (departures.length >= 2 ? 3 : departures.length === 1 ? 1 : 0), 54, 68);
    state.boardConfidence = clamp(state.boardConfidence * 0.75 + 55 * 0.25, 5, 100);
    state.fanbase = clamp(state.fanbase * 0.94 + 3, 5, 100);
    state.financeHistory = [{ week: 0, season: state.season, cash: state.cash }];
    Object.keys(state.tacticMastery).forEach((sid) => {
      state.tacticMastery[sid] = clamp(state.tacticMastery[sid] - 3, 25, 100);
    });

    // 10) 新赛季目标
    if (lastSummary) {
      const lastStage = lastSummary.userStage;
      const baseR = team.targetRank, baseF = team.targetFinish;
      let targetRank, targetFinish;
      if (lastStage === 1) { targetRank = Math.min(baseR, 2); targetFinish = 1; }
      else if (lastStage === 2) { targetRank = Math.min(baseR, 2); targetFinish = Math.min(baseF, 2); }
      else if (lastStage <= baseF) { targetRank = baseR; targetFinish = baseF; }
      else if (lastStage === baseF + 1) { targetRank = Math.min(6, baseR + 1); targetFinish = baseF; }
      else { targetRank = Math.min(6, baseR + 2); targetFinish = Math.min(4, baseF + 1); }
      // 刚升上 LPL 的首个赛季：以站稳脚跟为主，不立刻套用豪门目标
      if (leaguePromotion) { targetRank = 6; targetFinish = 4; }
      state.objectives = {
        targetRank, targetFinish,
        financeTarget: Math.max(800, Math.round(state.cash * 0.70 / 100) * 100),
        baseTargetRank: baseR, baseTargetFinish: baseF, openingCash: state.cash
      };
    }

    // 11) 首发阵容
    state.lineup = getBestLineup(state, user);

    addNews(state, 'league', `第 ${state.season} 赛季正式开幕！${team.name} 的赛季目标：常规赛前 ${state.objectives.targetRank} 名、${TARGET_FINISH_LABELS[state.objectives.targetFinish]}。`);
    addNews(state, 'club', `休赛期结束，训练营重新集结。本赛季转会窗将在第 1-4 周开放。`);
    if (state.balancePatch && state.balancePatch.effectiveYear === state.year && state.balancePatch.weeksLeft > 0) {
      const bp = state.balancePatch;
      addNews(state, 'info', `【版本蓝贴 ${bp.patchNo} 生效】${bp.champName} 冠军削弱补丁已随新赛季正式服更新生效，影响持续 ${bp.weeksLeft} 周${bp.targetIsUser || bp.champId === user ? '，我方正处于削弱中心！' : '。'}`);
    }

    return {
      season: state.season, year: state.year, leagueEvolution, departures, youths, youthGraduates, leaguePromotion,
      developments: developments.sort((a, b) => b.delta - a.delta),
      retirements: { user: userRetirements, league: leagueRetirements },
      lastSummary,
      objectives: state.objectives, cash: state.cash, leagueTier: state.leagueTier
    };
  }

  // 保存离队球员对象的辅助（在 startNewSeason 前调用时可以保留引用）
  // 说明：departures 里只有摘要，真正加入自由市场的是重新生成的自由球员 + 原队内留存的离队老将需额外保留。
  // 为保证离队老将也能出现在市场中，我们在 startNewSeason 里通过 _departingPlayers 临时映射处理。
  function wrapStartNewSeason(state, rng) {
    const map = {};
    getUserRoster(state).forEach((p) => { if (p.contractYears <= 1) map[p.name] = p; });
    state._departingPlayers = map;
    const res = startNewSeason(state, rng);
    delete state._departingPlayers;
    return res;
  }

  /* ======================================================================
     16. 转会、合同、设施
     ====================================================================== */
  function getTransferWindow(state) {
    if (state.phase !== 'regular') return { open: false, name: null, message: state.phase === 'playoffs' ? '季后赛期间转会窗关闭' : '休赛期转会窗关闭，新赛季第 1 周开启' };
    const windows = getTransferWindows(state);
    const win = windows.find((w) => state.week >= w.from && state.week <= w.to);
    if (win) return { open: true, name: win.name, from: win.from, to: win.to, message: `${win.name}开放中（第 ${win.from}-${win.to} 周）` };
    const next = windows.find((w) => state.week < w.from);
    if (next) return { open: false, name: null, message: `转会窗已关闭 · 第 ${next.from} 周开启${next.name}` };
    return { open: false, name: null, message: '转会窗已关闭 · 本赛季引援结束' };
  }

  function getTransferAsk(state, player) {
    if (player.teamId === state.clubId) return null;
    if (!player.teamId) {
      return { status: 'free', statusLabel: '自由人', price: 0, salary: expectedSalary(player), note: '无需转会费，可直接洽谈合同' };
    }
    const originRoster = (state.rosters[player.teamId] || []).filter((p) => p.id !== player.id);
    if (originRoster.length < 6) {
      return { status: 'locked', statusLabel: '非卖品', price: null, salary: expectedSalary(player), note: '对方人手不足，拒绝出售' };
    }
    const sorted = getRoster(state, player.teamId).slice().sort((a, b) => b.ovr - a.ovr);
    const rank = sorted.findIndex((p) => p.id === player.id);
    const best = getBestLineup(state, player.teamId);
    const isStarter = Object.values(best).includes(player.id);
    let mult, status, statusLabel;
    if (rank <= 1) { mult = 2.0; status = 'core'; statusLabel = '核心球员'; }
    else if (isStarter) { mult = 1.55; status = 'starter'; statusLabel = '主力可谈'; }
    else { mult = 1.2; status = 'bench'; statusLabel = '轮换可谈'; }
    if (player.age <= 21 && player.potential - player.ovr >= 6) mult += 0.15;
    const discount = getFacilityBonuses(state).transferDiscount;
    const raw = player.value * mult * (1 - discount);
    const price = Math.max(10, Math.round(raw / 10) * 10);
    return { status, statusLabel, price, salary: expectedSalary(player), note: status === 'core' ? '绝对核心，需要溢价才能打动对方' : status === 'starter' ? '主力球员，对方愿意听取报价' : '轮换球员，转会难度较低' };
  }

  // 转会决策情报：阵容缺口、性价比、薪资/现金流影响与磨合提示（只读，不改存档）
  function getTransferInsight(state, player, ask) {
    ask = ask || getTransferAsk(state, player);
    if (!ask) return null;
    const roster = getUserRoster(state);
    const lineup = state.lineup || {};
    const starter = roster.find((p) => p.id === lineup[player.role]);
    const roleGap = round1(player.ovr - (starter ? starter.ovr : 0));
    const sameRole = roster.filter((p) => p.role === player.role).length;
    const fin = getWeeklyFinance(state);
    const salaryAfter = fin.totalSalary + ask.salary;
    const payrollAfter = Math.round(salaryAfter / getSeasonWeeks(state));
    const netAfter = fin.net - (payrollAfter - fin.payroll);
    const price = ask.price || 0;
    const valueRatio = price > 0 ? round1(player.value / price) : null;
    const affordable = price <= state.cash;
    const growth = player.potential - player.ovr;
    const runwayWeeks = netAfter < 0 ? state.cash / Math.abs(netAfter) : 999;
    const financialRisk = netAfter < 0 && runwayWeeks < 26;
    const mapP = {};
    roster.forEach((p) => { mapP[p.id] = p; });
    const foreignStarters = ROLES.filter((r) => mapP[lineup[r]] && mapP[lineup[r]].foreign).length;
    // 外援身份本身只是磨合成本；若现有首发已满 2 名外援，再签外援打首发就会超 LPL 2 外援上限
    const foreignSlotFull = !!player.foreign && foreignStarters >= 2;
    const chemistryRisk = foreignSlotFull;
    const recommended = ask.status !== 'locked' && affordable && roleGap >= 0
      && !financialRisk && !foreignSlotFull && (roleGap >= 3 || sameRole >= 2 || player.age <= 24);
    const fitScore = round1(roleGap * 3 + Math.min(growth, 12) * 0.5
      + (valueRatio == null ? 6 : (valueRatio - 1) * 14)
      - (financialRisk ? 16 : 0) - (foreignSlotFull ? 8 : (player.foreign ? 2 : 0))
      - (player.age >= 30 ? 5 : 0));
    const tags = [];
    if (roleGap >= 4) tags.push(`补强 +${roleGap}`);
    else if (roleGap >= 1) tags.push(`小幅升级 +${roleGap}`);
    else if (roleGap === 0) tags.push('同水平轮换');
    else tags.push(`低于现首发 ${Math.abs(roleGap)}`);
    if (valueRatio != null) tags.push(valueRatio >= 1.1 ? `性价比 ${valueRatio}x` : valueRatio >= 0.9 ? `估值合理 ${valueRatio}x` : `溢价 ${valueRatio}x`);
    else tags.push('零转会费');
    if (growth >= 6 && player.age <= 23) tags.push(`成长空间 +${growth}`);
    if (financialRisk) tags.push('薪资预警');
    if (foreignSlotFull) tags.push(`首发外援已满 ${foreignStarters}/2`);
    else if (player.foreign) tags.push(`外援名额 ${foreignStarters + 1}/2`);
    else if (player.localStatus) tags.push('本土身份·不占外援');
    return {
      roleGap, starterOvr: starter ? starter.ovr : 0, sameRole, valueRatio, affordable,
      salaryAfter, payrollAfter, netAfter, fin, financialRisk, chemistryRisk,
      foreignStarters, foreignSlotFull,
      recommended, fitScore, tags
    };
  }

  // 出售决策情报：年薪释放、合同状态与出售建议
  function getSaleInsight(state, player) {
    const roster = getUserRoster(state);
    const lineup = state.lineup || {};
    const isStarter = Object.values(lineup).includes(player.id);
    const offer = getSaleOffer(state, player);
    const growth = player.potential - player.ovr;
    const reasons = [];
    if (player.contractYears <= 1 && player.age >= 27) reasons.push('合同年且年龄偏大');
    if (player.age >= 30) reasons.push('高龄合同');
    if (player.form < 60) reasons.push('状态低迷');
    if (player.injuryWeeks > 0) reasons.push('伤病在身');
    if (growth <= 1 && player.ovr < 82) reasons.push('潜力见顶');
    const keepReasons = [];
    if (isStarter) keepReasons.push('当前首发');
    if (growth >= 6) keepReasons.push(`潜力 +${growth}`);
    if (player.trait === 'prodigy' || player.trait === 'popular') keepReasons.push('特殊特质');
    return {
      offer, isStarter, salarySaved: player.salary,
      suggestSell: !isStarter && reasons.length >= 1 && keepReasons.length === 0,
      reasons, keepReasons
    };
  }

  function evaluateOffer(state, playerId, offer) {
    const player = (state.freeAgents || []).find((p) => p.id === playerId) || Object.values(state.rosters).flat().find((p) => p.id === playerId);
    if (!player) return { status: 'reject', message: '球员不存在' };
    if (player.teamId === state.clubId) return { status: 'reject', message: '该球员已在你麾下' };
    const windowInfo = getTransferWindow(state);
    if (!windowInfo.open) return { status: 'reject', message: windowInfo.message };
    if (getUserRoster(state).length >= MAX_ROSTER) return { status: 'reject', message: `大名单已满（最多 ${MAX_ROSTER} 人），请先出售或解约球员` };
    const ask = getTransferAsk(state, player);
    if (!ask || ask.status === 'locked') return { status: 'reject', message: '对方拒绝出售该球员' };
    let fee = ask.price === 0 ? 0 : Math.max(0, Math.round(Number(offer.fee) || 0));
    let salary = Math.max(0, Math.round(Number(offer.salary) || 0));
    let years = clamp(Math.round(Number(offer.years) || 2), 1, 3);
    if (fee > state.cash) return { status: 'reject', message: `可用资金不足（需要 ${fee} 万，当前 ${state.cash} 万）` };
    const feeR = ask.price === 0 ? 1 : fee / ask.price;
    const salR = salary / ask.salary;
    const counter = { fee: ask.price, salary: ask.salary, years };

    if (ask.status === 'free') {
      if (salR >= 1) return { status: 'accept', message: '球员接受了合同，交易可以完成！', counter, ask };
      if (salR >= 0.93) return { status: 'counter', message: `${player.name} 愿意加盟，但希望年薪提高到 ${ask.salary} 万。`, counter, ask };
      return { status: 'reject', message: `${player.name} 认为年薪报价过低，期望至少 ${ask.salary} 万/年。`, counter, ask };
    }
    if (feeR >= 1 && salR >= 1) return { status: 'accept', message: '对方俱乐部与球员均接受了报价！', counter, ask };
    if (feeR < 0.85) return { status: 'reject', message: `对方认为转会费报价过低（要价 ${ask.price} 万），直接拒绝了谈判。`, counter, ask };
    if (salR < 0.92) return { status: 'reject', message: `${player.name} 对年薪报价不满意，期望至少 ${ask.salary} 万/年。`, counter, ask };
    return { status: 'counter', message: `双方接近达成一致：对方还价 ${ask.price} 万转会费，球员要求年薪 ${ask.salary} 万。`, counter, ask };
  }

  function completeTransfer(state, playerId, terms, rng) {
    rng = rng || Math.random;
    const windowInfo = getTransferWindow(state);
    if (!windowInfo.open) return { ok: false, message: windowInfo.message };
    const userRoster = getUserRoster(state);
    if (userRoster.length >= MAX_ROSTER) return { ok: false, message: '大名单已满，无法签约' };
    let player = (state.freeAgents || []).find((p) => p.id === playerId);
    let fromTeam = null;
    if (!player) {
      for (const tid of Object.keys(state.rosters)) {
        if (tid === state.clubId) continue;
        const p = state.rosters[tid].find((x) => x.id === playerId);
        if (p) { player = p; fromTeam = tid; break; }
      }
    }
    if (!player) return { ok: false, message: '球员不存在' };
    const ask = getTransferAsk(state, player);
    if (!ask || ask.status === 'locked') return { ok: false, message: '对方拒绝出售该球员' };
    const fee = ask.price === 0 ? 0 : Math.max(0, Math.round(Number(terms.fee) || 0));
    const salary = Math.max(1, Math.round(Number(terms.salary) || 0));
    const years = clamp(Math.round(Number(terms.years) || 2), 1, 3);
    if (fee > state.cash) return { ok: false, message: '可用资金不足' };
    // 再次校验报价是否达到成交线
    const check = evaluateOffer(state, playerId, { fee, salary, years });
    if (check.status !== 'accept') return { ok: false, message: check.message };

    if (fromTeam) {
      const originRoster = state.rosters[fromTeam];
      const beforeLen = originRoster.length;
      state.rosters[fromTeam] = originRoster.filter((p) => p.id !== playerId);
      if (state.rosters[fromTeam].length < 5) { // 安全兜底
        state.rosters[fromTeam] = originRoster;
        return { ok: false, message: '对方俱乐部拒绝放人' };
      }
    } else {
      state.freeAgents = state.freeAgents.filter((p) => p.id !== playerId);
    }
    state.cash = Math.round(state.cash - fee);
    player.teamId = state.clubId;
    player.contractYears = years;
    player.salary = salary;
    player.signedInLpl = true;
    if (player.lckPool) delete player.lckPool;
    applyOrigin(player, state.year);
    player.injuryWeeks = player.injuryWeeks || 0;
    player.morale = clamp(Math.max(player.morale, 62), 0, 100);
    player.form = clamp(player.form, 50, 70);
    player.value = marketValue(player);
    userRoster.push(player);
    state.chemistry = clamp(state.chemistry - 6, 0, 100);
    state.boardConfidence = clamp(state.boardConfidence + (fee > 0 ? -0.5 : 0.5), 3, 100);
    initSeasonStats(state, player.id);
    ensureLineup(state);
    addNews(state, 'transfer', `【官宣】${teamName(state.clubId)} 以 ${fee} 万转会费签下 ${player.name}（${ROLE_META[player.role].name}，能力 ${player.ovr}），年薪 ${salary} 万，合同 ${years} 年。`);
    pushTransferLog(state, { type: 'in', source: 'user', teamId: state.clubId, fromTeam: fromTeam, playerName: player.name, role: player.role, ovr: player.ovr, fee, text: `${player.name} 加盟 ${teamName(state.clubId)}` });
    return { ok: true, message: `${player.name} 正式加盟！`, player, fee, fromTeam, salary, years };
  }

  function getSaleOffer(state, player) {
    let factor = 0.86 + (player.form - 55) * 0.0015 + (player.morale - 58) * 0.001;
    if (player.age <= 22) factor += 0.06;
    if (player.age >= 30) factor -= 0.12;
    if (player.injuryWeeks > 0) factor -= 0.08;
    if (player.trait === 'prodigy') factor += 0.05;
    if (player.potential - player.ovr >= 6) factor += 0.06;
    factor = clamp(factor, 0.65, 1.15);
    return Math.max(5, Math.round((player.value * factor) / 10) * 10);
  }

  function sellPlayer(state, playerId, rng) {
    rng = rng || Math.random;
    const windowInfo = getTransferWindow(state);
    if (!windowInfo.open) return { ok: false, message: windowInfo.message };
    const roster = getUserRoster(state);
    if (roster.length <= MIN_ROSTER) return { ok: false, message: `大名单至少需要保留 ${MIN_ROSTER} 名选手，无法继续出售` };
    const player = roster.find((p) => p.id === playerId);
    if (!player) return { ok: false, message: '球员不在你的阵容中' };
    const fee = getSaleOffer(state, player);
    // 选择下家：优先有空间的 AI 球队
    const candidates = TEAMS.filter((t) => t.id !== state.clubId && getRoster(state, t.id).length < MAX_ROSTER);
    const buyer = candidates.length ? pick(candidates, rng) : null;
    state.rosters[state.clubId] = roster.filter((p) => p.id !== playerId);
    state.cash = Math.round(state.cash + fee);
    if (buyer) {
      player.teamId = buyer.id;
      player.contractYears = 2;
      player.salary = expectedSalary(player);
      getRoster(state, buyer.id).push(player);
    } else {
      player.teamId = null;
      state.freeAgents.push(player);
    }
    state.chemistry = clamp(state.chemistry - 4, 0, 100);
    // 从首发/统计中清理
    if (state.lineup) {
      Object.keys(state.lineup).forEach((r) => { if (state.lineup[r] === playerId) delete state.lineup[r]; });
    }
    if (state.lastLineup) {
      Object.keys(state.lastLineup).forEach((r) => { if (state.lastLineup[r] === playerId) delete state.lastLineup[r]; });
    }
    delete state.seasonStats[playerId];
    ensureLineup(state);
    addNews(state, 'transfer', `【转会】${player.name} 转会加盟 ${buyer ? buyer.name : '自由市场'}，俱乐部获得 ${fee} 万转会费。`);
    pushTransferLog(state, { type: 'out', source: 'user', teamId: state.clubId, toTeam: buyer ? buyer.id : null, playerName: player.name, role: player.role, ovr: player.ovr, fee, text: `${player.name} 离开 ${teamName(state.clubId)}${buyer ? ' 加盟 ' + buyer.name : ' 进入自由市场'}` });
    return { ok: true, message: `${player.name} 已售出，入账 ${fee} 万`, fee, buyerId: buyer ? buyer.id : null };
  }

  function getRenewalOptions(state, player) {
    const expected = expectedSalary(player);
    const moraleF = player.morale >= 70 ? 0.96 : player.morale < 45 ? 1.04 : 1.0;
    return [1, 2, 3].map((years) => {
      const base = expected * (years === 1 ? 1.0 : years === 2 ? 1.04 : 1.09);
      const floor = player.salary * 1.04;
      const demand = Math.max(15, Math.round((Math.max(base, floor) * moraleF) / 5) * 5);
      return { years, salary: demand, willing: player.morale >= 38 };
    });
  }

  function renewContract(state, playerId, years) {
    const player = getUserRoster(state).find((p) => p.id === playerId);
    if (!player) return { ok: false, message: '球员不在你的阵容中' };
    if (player.morale < 38) return { ok: false, message: `${player.name} 对目前处境不满（士气 ${Math.round(player.morale)}），拒绝续约谈判。` };
    const opt = getRenewalOptions(state, player).find((o) => o.years === years);
    if (!opt) return { ok: false, message: '无效的合同年限' };
    const oldSalary = player.salary;
    player.contractYears = years;
    player.salary = opt.salary;
    player.morale = clamp(player.morale + 6, 0, 100);
    player.value = marketValue(player);
    addNews(state, 'contract', `【续约】${player.name} 与俱乐部续约 ${years} 年，年薪由 ${oldSalary} 万调整为 ${opt.salary} 万。`);
    return { ok: true, message: `${player.name} 续约 ${years} 年，新年薪 ${opt.salary} 万。`, salary: opt.salary, years };
  }

  function releasePlayer(state, playerId) {
    const roster = getUserRoster(state);
    if (roster.length <= MIN_ROSTER) return { ok: false, message: `大名单至少需要保留 ${MIN_ROSTER} 名选手` };
    const player = roster.find((p) => p.id === playerId);
    if (!player) return { ok: false, message: '球员不存在' };
    const buyout = Math.round(player.salary * player.contractYears * 0.35);
    if (state.cash < buyout) return { ok: false, message: `买断合同需要 ${buyout} 万，可用资金不足` };
    state.cash -= buyout;
    player.teamId = null;
    player.contractYears = 1;
    player.salary = expectedSalary(player);
    state.freeAgents.push(player);
    state.rosters[state.clubId] = roster.filter((p) => p.id !== playerId);
    if (state.lineup) Object.keys(state.lineup).forEach((r) => { if (state.lineup[r] === playerId) delete state.lineup[r]; });
    if (state.lastLineup) Object.keys(state.lastLineup).forEach((r) => { if (state.lastLineup[r] === playerId) delete state.lastLineup[r]; });
    delete state.seasonStats[playerId];
    state.chemistry = clamp(state.chemistry - 3, 0, 100);
    ensureLineup(state);
    addNews(state, 'contract', `【解约】俱乐部支付 ${buyout} 万买断费，与 ${player.name} 解除合同。`);
    pushTransferLog(state, { type: 'out', source: 'user', teamId: state.clubId, playerName: player.name, role: player.role, ovr: player.ovr, fee: buyout, text: `${player.name} 与 ${teamName(state.clubId)} 解约进入自由市场` });
    return { ok: true, message: `已与 ${player.name} 解约，支付买断费 ${buyout} 万。`, buyout };
  }

  function getUpgradeCost(state, facilityId) {
    const fac = FACILITIES.find((f) => f.id === facilityId);
    const level = state.facilities[facilityId];
    if (level >= 5) return null;
    return fac.costs[level - 1];
  }

  function upgradeFacility(state, facilityId) {
    const fac = FACILITIES.find((f) => f.id === facilityId);
    if (!fac) return { ok: false, message: '设施不存在' };
    const level = state.facilities[facilityId];
    if (level >= 5) return { ok: false, message: '该设施已达最高等级' };
    const cost = getUpgradeCost(state, facilityId);
    if (state.cash < cost) return { ok: false, message: `资金不足，升级需要 ${cost} 万` };
    state.cash -= cost;
    state.facilities[facilityId] = level + 1;
    state.boardConfidence = clamp(state.boardConfidence + 1, 3, 100);
    addNews(state, 'facility', `【设施升级】${fac.name} 升级至 Lv.${level + 1}「${fac.levelNames[level]}」，投入 ${cost} 万。`);
    return { ok: true, message: `${fac.name} 升级成功！`, level: level + 1, cost };
  }

  function facilityEffectText(facilityId, level) {
    switch (facilityId) {
      case 'training': return `训练成长 +${(level - 1) * 8}%`;
      case 'analysis': return `战术契合 +${(level - 1) * 2} · 引援要价 -${(level - 1) * 3}%`;
      case 'medical': return `周恢复 +${(level - 1) * 2} · 伤病概率 -${(level - 1) * 11}%${level >= 4 ? ' · 伤停 -1 周' : ''}`;
      case 'academy': return `青训能力 ${59 + (level - 1) * 2}+ / 潜力 ${77 + (level - 1) * 2.6}+ · 新星成长 +${(level - 1) * 4}%${level >= 4 ? ' · 每季 2 名新星' : ''}`;
      case 'business': return `赞助与周边收入 +${(level - 1) * 8}%`;
      default: return '';
    }
  }

  /* ======================================================================
     17. 俱乐部/董事会状态文案 & 辅助查询
     ====================================================================== */
  function getBoardMood(conf) {
    if (conf >= 80) return { label: '全力支持', tone: 'great', msg: '董事会对你充满信心，愿意在转会与设施上继续投入。' };
    if (conf >= 65) return { label: '满意', tone: 'good', msg: '董事会认可球队目前的走势，保持现有节奏即可。' };
    if (conf >= 50) return { label: '审慎观望', tone: 'mid', msg: '董事会仍在观察，关键阶段的成绩将决定你的评价。' };
    if (conf >= 35) return { label: '不满', tone: 'bad', msg: '董事会已经表达不满，需要用胜利尽快止住质疑。' };
    return { label: '濒临下课', tone: 'danger', msg: '帅位岌岌可危！必须立刻扭转战绩，否则赛季末将被清算。' };
  }

  function getRosterSummary(state, teamId) {
    const roster = getRoster(state, teamId);
    const lineup = teamId === state.clubId ? (state.lineup || {}) : getBestLineup(state, teamId);
    const map = {};
    roster.forEach((p) => { map[p.id] = p; });
    const starters = ROLES.map((r) => map[lineup[r]]).filter(Boolean);
    const totalSalary = sum(roster.map((p) => p.salary));
    return {
      count: roster.length,
      avgOvr: starters.length ? round1(mean(starters.map((p) => p.ovr))) : 0,
      avgAge: roster.length ? round1(mean(roster.map((p) => p.age))) : 0,
      totalSalary,
      starters
    };
  }

  function getSquadRadar(state) {
    const players = resolvedUserLineup(state);
    const avg = getTeamAttrAverages(players);
    const map = { mech: '操作', lane: '对线', fight: '团战', macro: '运营', consistency: '稳定', leadership: '领导力' };
    const out = {};
    Object.keys(map).forEach((k) => { out[map[k]] = clamp(Math.round(avg[k] || 0), 20, 99); });
    return out;
  }

  // 用户阵容诊断建议
  function getSquadDiagnosis(state) {
    const tips = [];
    const roster = getUserRoster(state);
    const lineup = resolvedUserLineup(state);
    ROLES.forEach((r) => {
      const p = lineup[r];
      if (p && p.role !== r) tips.push({ tone: 'warn', text: `${ROLE_META[r].name}位置由${ROLE_META[p.role].name} ${p.name} 客串，实战评分 -7，建议调整首发。` });
    });
    const injured = roster.filter((p) => p.injuryWeeks > 0);
    injured.forEach((p) => tips.push({ tone: 'bad', text: `${p.name} 正在伤停，预计还需缺席 ${p.injuryWeeks} 场。` }));
    const lowStam = Object.values(lineup).filter((p) => p.stamina < 55);
    if (lowStam.length) tips.push({ tone: 'warn', text: `${lowStam.map((p) => p.name).join('、')} 体能低于 55，实战评分与伤病风险都会受到影响。` });
    const expiring = roster.filter((p) => p.contractYears <= 1);
    if (expiring.length) tips.push({ tone: 'warn', text: `合同年警报：${expiring.map((p) => `${p.name}（${p.salary}万）`).join('、')} 将在赛季末到期，记得提前续约。` });
    const rolesNatural = {};
    ROLES.forEach((r) => { rolesNatural[r] = roster.filter((p) => p.role === r).length; });
    ROLES.forEach((r) => { if (rolesNatural[r] === 0) tips.push({ tone: 'warn', text: `阵容缺少天然${ROLE_META[r].name}，一旦主力受伤或离队将被迫客串。` }); });
    if (state.chemistry >= 80) tips.push({ tone: 'good', text: `团队默契 ${Math.round(getSynergy(state, state.clubId))}，五人之间的配合已臻化境。` });
    else if (state.chemistry < 58) tips.push({ tone: 'warn', text: '团队默契偏低，多安排「团战协同」训练并保持首发稳定。' });
    if (!tips.length) tips.push({ tone: 'good', text: '阵容结构健康，没有明显的短板或合同隐患。' });
    return tips.slice(0, 6);
  }

  function computeFinancesProjection(state) {
    const w = getWeeklyFinance(state);
    return { ...w, next: null };
  }

  /* ======================================================================
     17. v1.2.4 复盘数据中心：跨赛季归档、单局曲线与阶段评分
     只读 matchReports / reviewArchive，不改动任何模拟口径
     ====================================================================== */
  function archiveCurrentReports(state) {
    if (!state) return;
    const arch = Object.assign({}, state.reviewArchive || {});
    Object.keys(state.matchReports || {}).forEach((id) => {
      const s = state.matchReports[id];
      if (!s || !Array.isArray(s.games) || !s.games.length) return;
      if (s.homeId !== state.clubId && s.awayId !== state.clubId) return;
      const key = `${state.season}@${id}`;
      arch[key] = Object.assign({}, s, { _reviewSeason: state.season, _reportId: id });
    });
    const keys = Object.keys(arch);
    if (keys.length > 120) {
      keys.slice(0, keys.length - 120).forEach((k) => { delete arch[k]; });
    }
    state.reviewArchive = arch;
  }

  function reviewReportMeta(state, id, series, season, key) {
    if (!series || !Array.isArray(series.games) || !series.games.length) return null;
    const uid = state && state.clubId;
    const side = series.homeId === uid ? 'A' : series.awayId === uid ? 'B' : null;
    if (!side) return null;
    const oppSide = side === 'A' ? 'B' : 'A';
    const oppId = side === 'A' ? series.awayId : series.homeId;
    const opp = (state && state.teams || []).find((t) => t.id === oppId) || null;
    const games = series.games;
    let gWins = 0, goldDiffSum = 0, durSum = 0, ratingSum = 0;
    let fb = 0, drag = 0, dragOpp = 0, baron = 0, baronOpp = 0;
    games.forEach((g) => {
      if (g.winnerId === uid) gWins++;
      const raw = numOr(g.goldDiff, numOr(g.gold && g.gold.A, 0) - numOr(g.gold && g.gold.B, 0));
      goldDiffSum += side === 'A' ? raw : -raw;
      durSum += numOr(g.duration, 30);
      ((g.players && g.players[side]) || []).forEach((r) => { ratingSum += numOr(r.rating, 6.5); });
      if (g.firstBloodSide === side) fb++;
      if (g.dragons) { drag += numOr(g.dragons[side], 0); dragOpp += numOr(g.dragons[oppSide], 0); }
      if (g.barons) { baron += numOr(g.barons[side], 0); baronOpp += numOr(g.barons[oppSide], 0); }
    });
    const ownWins = side === 'A' ? numOr(series.homeWins, 0) : numOr(series.awayWins, 0);
    const oppWins = side === 'A' ? numOr(series.awayWins, 0) : numOr(series.homeWins, 0);
    const stage = /po|playoff|gauntlet/i.test(id) ? '季后赛' : /intl|msi|worlds|firststand|fs/i.test(id) ? '国际赛' : '常规赛';
    const wm = /^w(\d+)/.exec(id);
    const week = stage === '常规赛' ? (wm ? Number(wm[1]) : null) : null;
    return {
      key: key || `${season || 1}@${id}`, reportId: id, season: season || 1, week, stage,
      homeId: series.homeId, awayId: series.awayId, side,
      oppId, oppName: opp ? opp.name : (oppId || '对手'),
      win: series.winnerId === uid, score: `${ownWins}:${oppWins}`, ownWins, oppWins,
      games: games.length, gWins, gLoss: games.length - gWins,
      avgDuration: round1(durSum / games.length),
      avgGoldDiff: Math.round(goldDiffSum / games.length),
      avgRating: round2(ratingSum / Math.max(1, games.length * 5)),
      firstBlood: fb, dragons: drag, dragonOpp: dragOpp, barons: baron, baronOpp: baronOpp,
      mvpName: series.mvp && series.mvp.name ? series.mvp.name : '',
      series
    };
  }

  function getReviewArchive(state) {
    if (!state) return [];
    const list = [];
    const seen = new Set();
    const arch = state.reviewArchive || {};
    Object.keys(arch).forEach((k) => {
      const s = arch[k];
      const id = s._reportId || (s && s.id) || k.split('@').slice(1).join('@');
      const season = numOr(s._reviewSeason, numOr(s.season, state.season));
      const key = k.includes('@') ? k : `${season}@${id}`;
      if (seen.has(key)) return;
      const m = reviewReportMeta(state, id, s, season, key);
      if (m) { seen.add(key); m.archived = true; list.push(m); }
    });
    const cur = state.matchReports || {};
    Object.keys(cur).forEach((id) => {
      const key = `${state.season}@${id}`;
      if (seen.has(key)) return;
      const m = reviewReportMeta(state, id, cur[id], state.season, key);
      if (m) list.push(m);
    });
    list.sort((a, b) => (b.season - a.season) || String(b.key).localeCompare(String(a.key)));
    return list;
  }

  function buildAnalytics(state, seasonFilter) {
    const all = getReviewArchive(state);
    const seasons = Array.from(new Set(all.map((m) => m.season))).sort((a, b) => b - a);
    const sel = seasonFilter === 'all' ? 'all' : (Number(seasonFilter) || seasons[0] || (state && state.season) || 1);
    const reports = all.filter((m) => sel === 'all' || m.season === sel);
    const games = [];
    const players = {};
    const champs = {};
    reports.forEach((m) => {
      const s = m.series;
      const side = m.side;
      s.games.forEach((g, gi) => {
        const raw = numOr(g.goldDiff, numOr(g.gold && g.gold.A, 0) - numOr(g.gold && g.gold.B, 0));
        const gd = side === 'A' ? raw : -raw;
        const tl = (g.timeline || []).slice().sort((a, b) => a.min - b.min);
        const goldAt = (maxMin) => {
          let last = 0;
          tl.forEach((e) => { if (e.min <= maxMin) last = numOr(e.goldDiff, 0); });
          return side === 'A' ? last : -last;
        };
        games.push({
          key: m.key, reportId: m.reportId, season: m.season, stage: m.stage, week: m.week,
          gameIdx: gi, oppId: m.oppId, oppName: m.oppName, win: g.winnerId === state.clubId,
          duration: numOr(g.duration, 30), goldDiff: gd,
          earlyGold: goldAt(10), midGold: goldAt(22) - goldAt(10),
          kills: side === 'A' ? numOr(g.killsA, 0) : numOr(g.killsB, 0),
          deaths: side === 'A' ? numOr(g.killsB, 0) : numOr(g.killsA, 0),
          firstBlood: g.firstBloodSide === side ? 1 : 0,
          dragons: numOr(g.dragons && g.dragons[side], 0),
          dragonOpp: numOr(g.dragons && g.dragons[side === 'A' ? 'B' : 'A'], 0),
          barons: numOr(g.barons && g.barons[side], 0),
          mvp: (g.mvp && g.mvp.name) || ''
        });
        ((g.players && g.players[side]) || []).forEach((r) => {
          const id = r.playerId || `${r.name}|${r.role}`;
          if (!players[id]) players[id] = { playerId: id, name: r.name, role: r.role, games: 0, rating: 0, kills: 0, deaths: 0, assists: 0, dmg: 0, gold: 0, best: 0, champs: {} };
          const p = players[id];
          p.games++; p.rating += numOr(r.rating, 6.5);
          p.kills += numOr(r.kills, 0); p.deaths += numOr(r.deaths, 0); p.assists += numOr(r.assists, 0);
          p.dmg += numOr(r.dmg, 0); p.gold += numOr(r.gold, 0);
          p.best = Math.max(p.best, numOr(r.rating, 0));
          if (r.champ) p.champs[r.champ] = (p.champs[r.champ] || 0) + 1;
        });
        const picks = g.picks || {};
        ROLES.forEach((role) => {
          const ch = picks[side] && picks[side][role];
          if (ch) {
            if (!champs[ch]) champs[ch] = { champ: ch, picked: 0, wins: 0, bans: 0 };
            champs[ch].picked++;
            if (g.winnerId === state.clubId) champs[ch].wins++;
          }
        });
        (((g.draftBans && g.draftBans[side]) || [])).forEach((ch) => {
          if (!champs[ch]) champs[ch] = { champ: ch, picked: 0, wins: 0, bans: 0 };
          champs[ch].bans++;
        });
      });
    });
    const n = games.length;
    const avg = (fn) => n ? round2(games.reduce((a, g) => a + fn(g), 0) / n) : 0;
    const dragTotal = games.reduce((a, g) => a + g.dragons + g.dragonOpp, 0);
    const playerList = Object.values(players).map((p) => ({
      playerId: p.playerId, name: p.name, role: p.role, games: p.games,
      avgRating: round2(p.rating / p.games), avgK: round2(p.kills / p.games),
      avgD: round2(p.deaths / p.games), avgA: round2(p.assists / p.games),
      avgDmg: Math.round(p.dmg / p.games), avgGold: Math.round(p.gold / p.games),
      kda: round2((p.kills + p.assists) / Math.max(1, p.deaths)),
      best: round2(p.best),
      topChamp: Object.keys(p.champs).sort((a, b) => p.champs[b] - p.champs[a])[0] || '—'
    })).sort((a, b) => b.avgRating - a.avgRating);
    const summary = {
      series: reports.length,
      seriesWins: reports.filter((m) => m.win).length,
      winRate: reports.length ? round1(reports.filter((m) => m.win).length / reports.length * 100) : 0,
      games: n,
      gameWins: games.filter((g) => g.win).length,
      avgDuration: avg((g) => g.duration),
      avgGoldDiff: Math.round(avg((g) => g.goldDiff)),
      avgEarlyGold: Math.round(avg((g) => g.earlyGold)),
      avgMidGold: Math.round(avg((g) => g.midGold)),
      firstBloodRate: n ? round1(games.reduce((a, g) => a + g.firstBlood, 0) / n * 100) : 0,
      dragonRate: dragTotal ? round1(games.reduce((a, g) => a + g.dragons, 0) / dragTotal * 100) : 0,
      avgRating: playerList.length ? round2(playerList.reduce((a, p) => a + p.avgRating * p.games, 0) / Math.max(1, playerList.reduce((a, p) => a + p.games, 0))) : 0
    };
    const champList = Object.values(champs).sort((a, b) => (b.picked + b.bans) - (a.picked + a.bans));
    return { seasons, season: sel, reports, games, summary, players: playerList, champions: champList, notes: (state && state.reviewNotes) || {} };
  }

  function buildGameReview(series, gameIdx, side) {
    const g = series && series.games && series.games[gameIdx];
    if (!g) return null;
    const sign = side === 'B' ? -1 : 1;
    const tl = (g.timeline || []).slice().sort((a, b) => a.min - b.min);
    const dur = Math.max(1, numOr(g.duration, 30));
    const curve = [{ min: 0, goldDiff: 0, label: '开局' }].concat(tl.map((e) => ({
      min: round1(e.min), goldDiff: Math.round(numOr(e.goldDiff, 0) * sign),
      type: e.type, side: e.side, text: e.text || '', important: !!e.important
    })));
    if (curve[curve.length - 1].min < dur) {
      curve.push({ min: dur, goldDiff: Math.round(numOr(g.goldDiff, 0) * sign), type: 'end', label: '终局' });
    }
    const goldAt = (maxMin) => {
      let last = 0;
      tl.forEach((e) => { if (e.min <= maxMin) last = numOr(e.goldDiff, 0) * sign; });
      return Math.round(last);
    };
    const finalGold = Math.round(numOr(g.goldDiff, 0) * sign);
    const phases = [
      { id: 'early', name: '对线期', range: '0–10 分钟', gold: goldAt(10) },
      { id: 'mid', name: '中期运营', range: '10–22 分钟', gold: goldAt(22) - goldAt(10) },
      { id: 'late', name: '后期决胜', range: '22 分钟–终局', gold: finalGold - goldAt(22) }
    ].map((p) => Object.assign({}, p, { score: clamp(round1(6.5 + p.gold / 2600), 2, 9.8) }));
    const turns = [];
    for (let i = 1; i < curve.length; i++) {
      const d = curve[i].goldDiff - curve[i - 1].goldDiff;
      if (Math.abs(d) >= 2000) turns.push({ min: curve[i].min, delta: Math.round(d), text: curve[i].text, side: curve[i].side, type: curve[i].type });
    }
    turns.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
    const picksA = (g.picks && g.picks.A) || {}, picksB = (g.picks && g.picks.B) || {};
    const bansA = (g.draftBans && g.draftBans.A) || [], bansB = (g.draftBans && g.draftBans.B) || [];
    return {
      curve, phases, turns: turns.slice(0, 3), duration: dur, goldDiff: finalGold,
      draft: {
        picksA, picksB, bansA, bansB,
        fitA: numOr(g.draft && g.draft.fitA, 0), fitB: numOr(g.draft && g.draft.fitB, 0),
        edge: numOr(g.draft && g.draft.edge, 0)
      }
    };
  }

  function saveReviewNote(state, key, text) {
    if (!state || !key) return '';
    state.reviewNotes = state.reviewNotes || {};
    const clean = String(text || '').trim().slice(0, 300);
    if (clean) state.reviewNotes[key] = clean;
    else delete state.reviewNotes[key];
    return clean;
  }

  // 核心导出
  const API = {
    // 工具
    clamp, round1, round2, roundTo, sum, mean, pick, shuffle, gauss, logistic, normCdf, growChemistry,
    // 选手
    calcRoleOvr, calcOvr, refreshPlayer, marketValue, expectedSalary, tierOfOvr, staminaPenalty, baseEffAtRole,
    generatePlayer, collectUsedNames,
    // 赛程 & 新游戏
    generateSchedule, newGame, activateLeague, getLeague, makeCustomTeam, makeAcademyState,
    setEra, getEra, buildLeagueTeams, buildSecondaryTeams, getStartClubs, cloneTeam,
    pushTransferLog, evolveLeague, stepAITransferMarket,
    // 青训体系
    getAcademyTier, getAcademyCoach, getAcademyFocus, getAcademyBudget, getAcademyScouting, getAcademyProgram,
    getAcademyWeeklyCost, getAcademyInfo, youthSlotsLeft, generateYouthProspect,
    upgradeAcademy, setAcademyOption, scoutYouth, youthSigningCost, signYouth,
    applyYouthDevelopment, focusTrainYouth, promoteYouth, releaseYouth, renameYouth,
    ensureThirdTeam, makeThirdTeamState, getThirdTeamInfo, setThirdTeamEnabled, scoutThirdTeam,
    thirdTeamSigningCost, signThirdTeam, releaseThirdTeam, promoteThirdToSecond, applyThirdTeamDevelopment,
    ensureAcademyLdl, getLdlInfo, getLdlStandings, getLdlLineupPlayers, ldlLineupReady,
    setLdlLineup, autoLdlLineup, playYouthLdlRound, settleLdlMatch,
    buildLdlSeasonReview, getLdlHonors, buildLdlLiveContext, applyLdlLiveResult,
    // 联赛升级
    maybePromoteLeague, promoteToLPL,
    // 阵容
    getRoster, getUserRoster, getStarterPlayers, getBestLineup, ensureLineup, resolvedUserLineup,
    getTeamAttrAverages, rosterStyleFit, getFacilityBonuses, getSynergy, computeTacticFit,
    getTeamMatchContext, getMatchPreview, previewFeatureVector, tacticalTip, seriesWinProb,
    // 比赛
    simulateGame, simulateSeries, seriesScoreText, seriesKills, resolveCombatExchange,
    setNativeEnabled, nativeEngineInfo, simulateBatchMonteCarlo, simulateTacticalLab,
    buildMapFrames, pathPoint, zonePos, getLiveCommandChoices, applyLiveCommand, resumeSeries,
    computeSeriesMomentum, computeMomentumInjection, buildSeriesGameContexts, applyInterview, substitutePlayer,
    compPhaseDelta, pickChampPair, champTag, draftCandidates, aiDraftPick, aiDraftBan, commitDraft,
    // 财务/训练
    getWeeklyFinance, applyWeeklyFinances, applyWeeklyTraining,
    // 事件
    rollEvent, resolveEvent, getEventById, EVENTS, findEventTarget, userLosingStreak,
    // 排名
    getStandings, getUserMatch, getNextMatch, getOpponentId, initSeasonStats,
    // 常规赛
    beginRegularWeek, simulateOtherRegularMatches, simulateUserMatchRecord, finishRegularWeek, finishRegularByeWeek, simulateUserRegularWeek,
    getSeasonWeeks, getTransferWindows,
    updateUserPostMatch,
    // 季后赛
    formatForYear, makePlayoffSeries, beginPlayoffs, beginGauntlet, recordGauntletSeries, advanceGauntletAI,
    hasCorruptedPlayoffs, repairPlayoffBracket, recomputeFinishedPlayoffs,
    getPlayoffSeriesById, getUserPlayoffSeries, isRoundComplete, advancePlayoffsAI,
    recordPlayoffSeries, finalizePlayoffRoundIfComplete, simulateAIPlayoffSeries, fillNextPlayoffRound,
    // 赛季
    endSeason, finishRegularWeek, startNewSeason, wrapStartNewSeason, computeAwards, commitAwardHonors,
    getTrophyDetails, developPlayerOffseason,
    // 转会/合同/设施
    getTransferWindow, getTransferAsk, getTransferInsight, getSaleInsight, evaluateOffer, completeTransfer, getSaleOffer, sellPlayer,
    getRenewalOptions, renewContract, releasePlayer, getUpgradeCost, upgradeFacility, facilityEffectText, recordSeasonCareers, renameYouth, runIntlTournament, checkAchievements, addHonor, intlPowerAt, intlRegionLabel,
    // 1.1.1 / v1.2 俱乐部运营
    makeOperationsState, ensureOperations, ensureSeasonBusinessState, getActiveContracts,
    getSponsor, sponsorClauseActive, getSponsorWeekly, getSentimentFactor, getActiveMerchLines,
    getMerchWeekly, adjustSentiment, pushSentimentLog, updateFanMomentum, decayWeeklySentiment,
    getNegotiationBrands, negotiateSponsor, acceptContract, terminateContract, selectMerchLine,
    getSalaryCap, setSponsor, runSocialAction, rollPlayerDemand, resolveDemand,
    retirementAssessment, retirePlayer, runOffseasonRetirements, proYearsFor, postCareerFor,
    startIntlTournament, createIntlTournament, getActiveIntlStage, getNextIntlUserMatch, getNextUserMatchAnywhere, prepareIntlUserMatch,
    recordIntlUserSeries, quickSimIntlMatch, advanceIntlAI, simIntlStage, simRestOfIntl, finalizeIntlTournament,
    finishSeasonQuickly, intlUserEliminated,
    getBalancePatchList, getBalancePatchById, isBalancePatchActive, getPatchImpactForTeam, getActiveBalancePatchInfo, applyPatchBootcamp, PATCH_BOOTCAMP_COST,
    applyOrigin, applyOriginsToAll, migratePlayerIdentities, auditPlayerIdentities, setPlayerRealFlag, renamePlayer, fixDuplicateIdentities, playerPools, allStatePlayers, ensureKoreanFreeAgents, krImportTargetForYear,
    // 俱乐部辅助
    getBoardMood, getRosterSummary, getSquadRadar, getSquadDiagnosis, computeFinancesProjection,
    // v1.2.4 复盘数据中心
    archiveCurrentReports, reviewReportMeta, getReviewArchive, buildAnalytics, buildGameReview, saveReviewNote,
    TEAM_MAP
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  global.RiftEngine = API;
})(typeof window !== 'undefined' ? window : globalThis);
