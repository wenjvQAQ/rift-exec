/* ==========================================================================
   RIFT EXEC · 峡谷操盘手 — 静态数据
   所有战队、选手名池、英雄池、战术、设施与特质定义
   ========================================================================== */
(function (global) {
  'use strict';

  const ROLES = ['TOP', 'JGL', 'MID', 'ADC', 'SUP'];

  const ROLE_META = {
    TOP: { name: '上单', short: '上', en: 'TOP', color: '#ff7a6b', desc: '边线对抗与团战前排' },
    JGL: { name: '打野', short: '野', en: 'JGL', color: '#4ed39a', desc: '节奏发动机与资源控制' },
    MID: { name: '中单', short: '中', en: 'MID', color: '#a394ff', desc: '中路线权与全场支援' },
    ADC: { name: '射手', short: '射', en: 'ADC', color: '#f2c15c', desc: '持续输出与后期保障' },
    SUP: { name: '辅助', short: '辅', en: 'SUP', color: '#48c9e8', desc: '视野、开团与保护' }
  };

  // 各位置对四项核心属性的权重（求和为 1）
  const ROLE_WEIGHTS = {
    TOP: { mech: 0.32, lane: 0.30, fight: 0.22, macro: 0.16 },
    JGL: { mech: 0.20, lane: 0.14, fight: 0.24, macro: 0.42 },
    MID: { mech: 0.30, lane: 0.28, fight: 0.24, macro: 0.18 },
    ADC: { mech: 0.34, lane: 0.26, fight: 0.28, macro: 0.12 },
    SUP: { mech: 0.16, lane: 0.22, fight: 0.30, macro: 0.32 }
  };

  const ATTR_META = {
    mech: { name: '操作', en: 'MECHANICS', desc: '微操、反应与技能命中' },
    lane: { name: '对线', en: 'LANING', desc: '补刀、换血与线权处理' },
    fight: { name: '团战', en: 'TEAMFIGHT', desc: '站位、开团与输出转化' },
    macro: { name: '运营', en: 'MACRO', desc: '视野、转线、资源置换与决策' },
    consistency: { name: '稳定', en: 'CONSISTENCY', desc: '降低比赛中的随机波动' },
    leadership: { name: '领导力', en: 'LEADERSHIP', desc: '提升全队执行力与默契' }
  };

  const TIER_BY_OVR = [
    { min: 88, label: 'S+', cls: 'splus' },
    { min: 83, label: 'S', cls: 's' },
    { min: 78, label: 'A', cls: 'a' },
    { min: 73, label: 'B', cls: 'b' },
    { min: 68, label: 'C', cls: 'c' },
    { min: 0, label: 'D', cls: 'd' }
  ];

  /* ------------------------------ 开局模式 ------------------------------ */
  const GAME_MODES = [
    {
      id: 'custom', name: '自建战队', en: 'CREATE YOUR CLUB', glyph: '创',
      tag: '从零开始 · 次级联赛',
      desc: '创建属于你的俱乐部，从发展联赛起步，搭建青训、打磨阵容，一路冲上 LPL。',
      lead: '没有豪门底蕴，只有一张空白的建队蓝图。命名、选色、定预算，然后带队打上去。',
      league: 'secondary'
    },
    {
      id: 'lpl', name: '接手 LPL 俱乐部', en: 'TAKE OVER AN LPL CLUB', glyph: '掌',
      tag: '即插即战 · 顶级联赛',
      desc: '从当年真实的 LPL 参赛俱乐部中选择一家接手（按赛季还原真实参赛规模，如 2024 年完整 17 队），替换原经理，立刻面对冠军与董事会的双重压力。',
      lead: '阵容、薪资、战术体系全部继承，你要做的是在现有基础上交出成绩。',
      league: 'lpl'
    }
  ];

  const LEAGUES = {
    lpl: { id: 'lpl', name: 'LPL', fullName: '英雄联盟职业联赛', tierName: '顶级联赛', color: '#d8a12e', promoteTo: null },
    // 次级联赛：2014-2017 为 LSPL（英雄联盟甲级联赛，2013 年尚未设立）；2018 起由 LDL（发展联赛）接替
    secondary: { id: 'secondary', name: 'LDL', fullName: '英雄联盟发展联赛', tierName: '次级联赛', color: '#3b82c4', promoteTo: 'lpl', lsplUntil: 2017 }
  };
  // 按年份返回次级联赛命名（LSPL 时代 / LDL 时代）；顶级联赛恒为 LPL
  function leagueForYear(tier, year) {
    const L = LEAGUES[tier || 'lpl'] || LEAGUES.lpl;
    if (tier === 'secondary' && year && year <= LEAGUES.secondary.lsplUntil) {
      return Object.assign({}, LEAGUES.secondary, { name: 'LSPL', fullName: '英雄联盟甲级联赛（LSPL）' });
    }
    return L;
  }
  // 自建俱乐部门槛：仅 LSPL 时代可自建（LSPL 2014-2017，LDL 自 2018 起不再开放）
  function customClubAllowed(year) { return !year || (year >= 2014 && year <= LEAGUES.secondary.lsplUntil); }

  /* ------------------------------ 俱乐部基础模板（ID 稳定兼容存档；LPL 年度队数由 CLUB_LINEAGE 决定） ------------------------------ */
  // code 为对外显示的联盟简称，id 为存档兼容用的内部标识
  const TEAMS = [
    {
      id: 'SHC', code: 'JDG', name: 'JD Gaming', en: 'JD GAMING', city: 'Beijing', glyph: 'J',
      colors: { primary: '#E23C43', secondary: '#2B1216' },
      tier: 'S', tierLabel: '争冠豪门', rep: 5, baseOvr: 84.4, starRole: 'MID',
      cash: 4600, fanbase: 92, initialChem: 67,
      facilities: { training: 3, analysis: 3, medical: 3, academy: 2, business: 3 },
      targetRank: 2, targetFinish: 1, financeTarget: 3000,
      arena: 'Beijing · JDG Arena', motto: '红色铁军，只争第一',
      desc: '联赛历史上最成功的俱乐部之一，明星云集、预算充裕。前任经理因成绩未达预期离任，董事会只接受一个结果：把冠军奖杯留下。',
      tactics: { style: 'macro', tempo: 'standard', focus: 'mid' },
      subRoles: ['JGL', 'MID', 'SUP'], emoji: 'stadium'
    },
    {
      id: 'BJD', code: 'BLG', name: 'Bilibili Gaming', en: 'BILIBILI GAMING', city: 'Shanghai', glyph: 'B',
      colors: { primary: '#4AA8E8', secondary: '#122A44' },
      tier: 'S', tierLabel: '争冠豪门', rep: 5, baseOvr: 83.6, starRole: 'ADC',
      cash: 4300, fanbase: 88, initialChem: 65,
      facilities: { training: 3, analysis: 2, medical: 2, academy: 2, business: 3 },
      targetRank: 2, targetFinish: 2, financeTarget: 2800,
      arena: 'Shanghai · BLG Arena', motto: '蓝白之师，全力以赴',
      desc: '资本与流量齐飞的超级战队，下路核心正值巅峰。阵容深度出色，但更衣室里的自我同样需要被管理。',
      tactics: { style: 'early', tempo: 'aggressive', focus: 'bot' },
      subRoles: ['TOP', 'ADC', 'SUP'], emoji: 'fire'
    },
    {
      id: 'SZB', code: 'TES', name: 'Top Esports', en: 'TOP ESPORTS', city: 'Shanghai', glyph: 'T',
      colors: { primary: '#D9413F', secondary: '#2A1010' },
      tier: 'A', tierLabel: '冠军挑战者', rep: 4.5, baseOvr: 82.3, starRole: 'JGL',
      cash: 3900, fanbase: 80, initialChem: 64,
      facilities: { training: 2, analysis: 3, medical: 2, academy: 2, business: 2 },
      targetRank: 3, targetFinish: 2, financeTarget: 2600,
      arena: 'Shanghai · TES Arena', motto: '全华班，全力冲',
      desc: '拥有联赛最灵性的打野，中野联动是战队的招牌。只要下路稳住，他们有能力击败任何对手。',
      tactics: { style: 'teamfight', tempo: 'standard', focus: 'mid' },
      subRoles: ['TOP', 'JGL', 'MID'], emoji: 'wave'
    },
    {
      id: 'CDR', code: 'LNG', name: 'LNG Esports', en: 'LNG ESPORTS', city: 'Suzhou', glyph: 'L',
      colors: { primary: '#3E7BD6', secondary: '#142544' },
      tier: 'A', tierLabel: '冠军挑战者', rep: 4, baseOvr: 81.2, starRole: 'MID',
      cash: 3500, fanbase: 84, initialChem: 63,
      facilities: { training: 2, analysis: 2, medical: 2, academy: 2, business: 2 },
      targetRank: 4, targetFinish: 3, financeTarget: 2300,
      arena: 'Suzhou · LNG Arena', motto: '麒麟出海，一寸不让',
      desc: '主场氛围联盟顶级，中单选手是联赛最具观赏性的操作怪。打法激进，情绪同样容易上头。',
      tactics: { style: 'teamfight', tempo: 'aggressive', focus: 'mid' },
      subRoles: ['JGL', 'ADC', 'SUP'], emoji: 'flame'
    },
    {
      id: 'HZX', code: 'WBG', name: 'Weibo Gaming', en: 'WEIBO GAMING', city: 'Beijing', glyph: 'W',
      colors: { primary: '#E8A13C', secondary: '#3A2610' },
      tier: 'A', tierLabel: '冠军挑战者', rep: 4, baseOvr: 80.3, starRole: 'ADC',
      cash: 3200, fanbase: 72, initialChem: 63,
      facilities: { training: 2, analysis: 3, medical: 2, academy: 1, business: 2 },
      targetRank: 4, targetFinish: 3, financeTarget: 2100,
      arena: 'Beijing · WBG Arena', motto: '聚光灯下，唯有胜利',
      desc: '数据驱动的新型俱乐部，战术素养极高。双核体系需要保护，一旦拖入后期便极其可怕。',
      tactics: { style: 'macro', tempo: 'standard', focus: 'bot' },
      subRoles: ['TOP', 'MID', 'ADC'], emoji: 'star'
    },
    {
      id: 'WHY', code: 'EDG', name: 'Edward Gaming', en: 'EDWARD GAMING', city: 'Shanghai', glyph: 'E',
      colors: { primary: '#3D3D46', secondary: '#14141A' },
      tier: 'B', tierLabel: '季后赛劲旅', rep: 3.5, baseOvr: 78.4, starRole: 'MID',
      cash: 2800, fanbase: 68, initialChem: 62,
      facilities: { training: 2, analysis: 2, medical: 2, academy: 1, business: 2 },
      targetRank: 6, targetFinish: 4, financeTarget: 1800,
      arena: 'Shanghai · EDG Arena', motto: '银龙骑士，逆风展翼',
      desc: '韧性十足的季后赛常客，中单是队伍绝对核心，上野敢打敢拼。预算不算充裕，每一笔引援都要花在刀刃上。',
      tactics: { style: 'early', tempo: 'flexible', focus: 'top' },
      subRoles: ['MID', 'ADC', 'SUP'], emoji: 'bird'
    },
    {
      id: 'GZH', code: 'RNG', name: 'Royal Never Give Up', en: 'ROYAL NEVER GIVE UP', city: 'Shanghai', glyph: 'R',
      colors: { primary: '#D4AF47', secondary: '#33270C' },
      tier: 'B', tierLabel: '季后赛劲旅', rep: 3.5, baseOvr: 77.4, starRole: 'JGL',
      cash: 2700, fanbase: 65, initialChem: 61,
      facilities: { training: 2, analysis: 1, medical: 2, academy: 1, business: 2 },
      targetRank: 6, targetFinish: 4, financeTarget: 1700,
      arena: 'Shanghai · RNG Arena', motto: '永不言弃',
      desc: '崇尚快节奏进攻的豪门劲旅，打野是联盟最锋利的前期利刃。只要能稳住中后期，季后赛不是问题。',
      tactics: { style: 'early', tempo: 'aggressive', focus: 'top' },
      subRoles: ['TOP', 'JGL', 'ADC'], emoji: 'wind'
    },
    {
      id: 'XAC', code: 'IG', name: 'Invictus Gaming', en: 'INVICTUS GAMING', city: 'Shanghai', glyph: 'I',
      colors: { primary: '#5B6472', secondary: '#171C26' },
      tier: 'C', tierLabel: '中游黑马', rep: 3, baseOvr: 75.6, starRole: 'TOP',
      cash: 2400, fanbase: 55, initialChem: 60,
      facilities: { training: 1, analysis: 2, medical: 1, academy: 2, business: 1 },
      targetRank: 6, targetFinish: 4, financeTarget: 1500,
      arena: 'Shanghai · iG Arena', motto: '不惧质疑，只凭操作',
      desc: '以强悍上野对抗立足的老牌战队，主场球迷忠诚而热烈。想摸到季后赛地板，需要更稳定的中后期指挥。',
      tactics: { style: 'teamfight', tempo: 'standard', focus: 'top' },
      subRoles: ['JGL', 'MID', 'SUP'], emoji: 'mountain'
    },
    {
      id: 'CSX', code: 'FPX', name: 'FunPlus Phoenix', en: 'FUNPLUS PHOENIX', city: 'Shanghai', glyph: 'F',
      colors: { primary: '#E4574C', secondary: '#32110F' },
      tier: 'C', tierLabel: '中游黑马', rep: 3, baseOvr: 74.6, starRole: 'ADC',
      cash: 2300, fanbase: 58, initialChem: 59,
      facilities: { training: 1, analysis: 1, medical: 2, academy: 1, business: 2 },
      targetRank: 6, targetFinish: 4, financeTarget: 1400,
      arena: 'Shanghai · FPX Arena', motto: '浴火重生，一飞冲天',
      desc: '年轻的双核战队，射手天赋出众但经验尚浅。给他们一点时间，凤凰终会燎原。',
      tactics: { style: 'scaling', tempo: 'standard', focus: 'bot' },
      subRoles: ['TOP', 'JGL', 'SUP'], emoji: 'spark'
    },
    {
      id: 'NJL', code: 'OMG', name: 'Oh My God', en: 'OH MY GOD', city: 'Chengdu', glyph: 'O',
      colors: { primary: '#7B8494', secondary: '#1B2029' },
      tier: 'C', tierLabel: '中游黑马', rep: 2.8, baseOvr: 73.6, starRole: 'SUP',
      cash: 2100, fanbase: 50, initialChem: 59,
      facilities: { training: 1, analysis: 1, medical: 1, academy: 3, business: 1 },
      targetRank: 6, targetFinish: 4, financeTarget: 1300,
      arena: 'Chengdu · OMG Arena', motto: '黑暗势力，卷土重来',
      desc: '联盟著名的“黄埔军校”，青训体系首屈一指。明星辅助坐镇指挥，年轻人需要快速成长。',
      tactics: { style: 'macro', tempo: 'standard', focus: 'bot' },
      subRoles: ['TOP', 'MID', 'ADC'], emoji: 'leaf'
    },
    {
      id: 'QDH', code: 'WE', name: 'Team WE', en: 'TEAM WE', city: 'Xi\'an', glyph: 'W',
      colors: { primary: '#D64550', secondary: '#33121A' },
      tier: 'D', tierLabel: '重建之师', rep: 2.5, baseOvr: 72.1, starRole: 'JGL',
      cash: 1900, fanbase: 45, initialChem: 58,
      facilities: { training: 1, analysis: 1, medical: 1, academy: 2, business: 1 },
      targetRank: 6, targetFinish: 4, financeTarget: 1200,
      arena: 'Xi\'an · WE Arena', motto: '红色信仰，向海而生',
      desc: '小本经营的老牌战队，靠着一群敢打敢拼的年轻人冲击季后赛。预算有限，但故事可以写得很热血。',
      tactics: { style: 'early', tempo: 'flexible', focus: 'bot' },
      subRoles: ['JGL', 'MID', 'ADC'], emoji: 'wave'
    },
    {
      id: 'XME', code: 'AL', name: 'Anyone\'s Legend', en: "ANYONE'S LEGEND", city: 'Shanghai', glyph: 'A',
      colors: { primary: '#5B7FE0', secondary: '#141F3C' },
      tier: 'D', tierLabel: '重建之师', rep: 2.2, baseOvr: 70.7, starRole: 'ADC',
      cash: 1800, fanbase: 40, initialChem: 57,
      facilities: { training: 1, analysis: 1, medical: 1, academy: 2, business: 1 },
      targetRank: 6, targetFinish: 4, financeTarget: 1100,
      arena: 'Shanghai · AL Arena', motto: '凡人亦可成传奇',
      desc: '联赛新军，阵容年轻且薪资结构健康。没有成绩包袱，正适合一位野心勃勃的经理人从零搭建王朝。',
      tactics: { style: 'scaling', tempo: 'standard', focus: 'bot' },
      subRoles: ['TOP', 'JGL', 'SUP'], emoji: 'bird'
    }
  ];

  /* ------------------------------ 次级联赛（LDL）队伍 ------------------------------ */
  // 次级联赛 11 支 AI 队伍 + 玩家自建队 = 12 队（22 轮双循环）；LPL 队数与周数按年份真实规模变化
  const SECONDARY_TEAMS = [
    { id: 'LNB', code: 'NBW', name: 'Ningbo Waves', en: 'NINGBO WAVES', city: 'Ningbo', glyph: 'N', colors: { primary: '#3B9AD8', secondary: '#13293C' }, tier: 'D', tierLabel: '发展联赛', rep: 2.0, baseOvr: 68.4, starRole: 'MID', cash: 1200, fanbase: 34, initialChem: 56, facilities: { training: 1, analysis: 1, medical: 1, academy: 1, business: 1 }, targetRank: 4, targetFinish: 3, financeTarget: 900, arena: 'Ningbo · Waves Hall', motto: '后浪推前浪', desc: '发展联赛的老牌劲旅，擅长培养中单。', tactics: { style: 'teamfight', tempo: 'standard', focus: 'mid' }, subRoles: ['TOP', 'JGL', 'SUP'] },
    { id: 'LFS', code: 'FSL', name: 'Foshan Lions', en: 'FOSHAN LIONS', city: 'Foshan', glyph: 'F', colors: { primary: '#E06C3C', secondary: '#3A1B10' }, tier: 'D', tierLabel: '发展联赛', rep: 1.9, baseOvr: 67.6, starRole: 'TOP', cash: 1120, fanbase: 32, initialChem: 55, facilities: { training: 1, analysis: 1, medical: 1, academy: 2, business: 1 }, targetRank: 4, targetFinish: 3, financeTarget: 850, arena: 'Foshan · Lions Hall', motto: '醒狮出山', desc: '上野对抗强硬，青训投入在次级联赛中少见。', tactics: { style: 'early', tempo: 'aggressive', focus: 'top' }, subRoles: ['JGL', 'MID', 'SUP'] },
    { id: 'LZZ', code: 'ZYP', name: 'Zhengzhou Central', en: 'ZHENGZHOU CENTRAL', city: 'Zhengzhou', glyph: 'Z', colors: { primary: '#C9A34A', secondary: '#332A12' }, tier: 'D', tierLabel: '发展联赛', rep: 1.8, baseOvr: 66.8, starRole: 'JGL', cash: 1080, fanbase: 30, initialChem: 55, facilities: { training: 1, analysis: 1, medical: 1, academy: 1, business: 1 }, targetRank: 5, targetFinish: 4, financeTarget: 800, arena: 'Zhengzhou · Central Arena', motto: '中原逐鹿', desc: '节奏型打野的摇篮，前期进攻极具压迫感。', tactics: { style: 'early', tempo: 'aggressive', focus: 'mid' }, subRoles: ['TOP', 'ADC', 'SUP'] },
    { id: 'LCQ', code: 'CQM', name: 'Chongqing Mountains', en: 'CHONGQING MOUNTAINS', city: 'Chongqing', glyph: 'C', colors: { primary: '#B4678F', secondary: '#301A26' }, tier: 'D', tierLabel: '发展联赛', rep: 1.8, baseOvr: 66.2, starRole: 'ADC', cash: 1040, fanbase: 31, initialChem: 54, facilities: { training: 1, analysis: 1, medical: 1, academy: 1, business: 1 }, targetRank: 5, targetFinish: 4, financeTarget: 780, arena: 'Chongqing · Mountains Hall', motto: '层层向上', desc: '偏爱后期双核，比赛往往拖到三十分钟后。', tactics: { style: 'scaling', tempo: 'standard', focus: 'bot' }, subRoles: ['TOP', 'JGL', 'SUP'] },
    { id: 'LTJ', code: 'TJH', name: 'Tianjin Rivers', en: 'TIANJIN RIVERS', city: 'Tianjin', glyph: 'T', colors: { primary: '#3FAE9A', secondary: '#10302A' }, tier: 'D', tierLabel: '发展联赛', rep: 1.7, baseOvr: 65.5, starRole: 'SUP', cash: 1000, fanbase: 28, initialChem: 54, facilities: { training: 1, analysis: 2, medical: 1, academy: 1, business: 1 }, targetRank: 5, targetFinish: 4, financeTarget: 750, arena: 'Tianjin · Rivers Base', motto: '静水流深', desc: '运营稳健、失误少，是难缠的中游对手。', tactics: { style: 'macro', tempo: 'standard', focus: 'bot' }, subRoles: ['JGL', 'MID', 'ADC'] },
    { id: 'LWX', code: 'WXL', name: 'Wuxi Starlink', en: 'WUXI STARLINK', city: 'Wuxi', glyph: 'S', colors: { primary: '#7B7BE0', secondary: '#1C1C3C' }, tier: 'D', tierLabel: '发展联赛', rep: 1.6, baseOvr: 64.9, starRole: 'MID', cash: 960, fanbase: 26, initialChem: 53, facilities: { training: 1, analysis: 1, medical: 1, academy: 2, business: 1 }, targetRank: 5, targetFinish: 4, financeTarget: 720, arena: 'Wuxi · Starlink Hall', motto: '连线全场', desc: '数据分析见长，年轻选手成长速度很快。', tactics: { style: 'macro', tempo: 'flexible', focus: 'mid' }, subRoles: ['TOP', 'JGL', 'SUP'] },
    { id: 'LHF', code: 'HFZ', name: 'Hefei Luzhou', en: 'HEFEI LUZHOU', city: 'Hefei', glyph: 'L', colors: { primary: '#5CA456', secondary: '#182E17' }, tier: 'D', tierLabel: '发展联赛', rep: 1.6, baseOvr: 64.2, starRole: 'TOP', cash: 920, fanbase: 25, initialChem: 53, facilities: { training: 2, analysis: 1, medical: 1, academy: 1, business: 1 }, targetRank: 6, targetFinish: 4, financeTarget: 700, arena: 'Hefei · Luzhou Arena', motto: '厚积薄发', desc: '训练强度冠绝次级联赛，体能储备出色。', tactics: { style: 'teamfight', tempo: 'standard', focus: 'top' }, subRoles: ['JGL', 'MID', 'ADC'] },
    { id: 'LJN', code: 'JNQ', name: 'Jinan Springs', en: 'JINAN SPRINGS', city: 'Jinan', glyph: 'J', colors: { primary: '#47A8C4', secondary: '#123039' }, tier: 'D', tierLabel: '发展联赛', rep: 1.5, baseOvr: 63.6, starRole: 'JGL', cash: 880, fanbase: 24, initialChem: 52, facilities: { training: 1, analysis: 1, medical: 2, academy: 1, business: 1 }, targetRank: 6, targetFinish: 4, financeTarget: 680, arena: 'Jinan · Springs Base', motto: '涌动不息', desc: '医疗康复条件不俗，擅长打持久战。', tactics: { style: 'balanced', tempo: 'standard', focus: 'balanced' }, subRoles: ['TOP', 'MID', 'SUP'] },
    { id: 'LKM', code: 'KMD', name: 'Kunming Peaks', en: 'KUNMING PEAKS', city: 'Kunming', glyph: 'K', colors: { primary: '#D08A4E', secondary: '#392313' }, tier: 'D', tierLabel: '发展联赛', rep: 1.4, baseOvr: 62.9, starRole: 'ADC', cash: 840, fanbase: 22, initialChem: 52, facilities: { training: 1, analysis: 1, medical: 1, academy: 1, business: 1 }, targetRank: 6, targetFinish: 4, financeTarget: 650, arena: 'Kunming · Peaks Arena', motto: '登高望远', desc: '高原主场，射手个人能力突出。', tactics: { style: 'scaling', tempo: 'standard', focus: 'bot' }, subRoles: ['TOP', 'JGL', 'SUP'] },
    { id: 'LFZ', code: 'FZB', name: 'Fuzhou Banyan', en: 'FUZHOU BANYAN', city: 'Fuzhou', glyph: 'B', colors: { primary: '#4E9E68', secondary: '#152C1C' }, tier: 'D', tierLabel: '发展联赛', rep: 1.4, baseOvr: 62.2, starRole: 'SUP', cash: 800, fanbase: 21, initialChem: 51, facilities: { training: 1, analysis: 1, medical: 1, academy: 1, business: 1 }, targetRank: 6, targetFinish: 4, financeTarget: 620, arena: 'Fuzhou · Banyan Hall', motto: '根深叶茂', desc: '辅助指挥体系成熟，团战执行力不差。', tactics: { style: 'teamfight', tempo: 'standard', focus: 'mid' }, subRoles: ['TOP', 'JGL', 'ADC'] },
    { id: 'LSY', code: 'SYN', name: 'Shenyang North', en: 'SHENYANG NORTH', city: 'Shenyang', glyph: 'N', colors: { primary: '#7D8CA6', secondary: '#1E2531' }, tier: 'D', tierLabel: '发展联赛', rep: 1.3, baseOvr: 61.4, starRole: 'MID', cash: 760, fanbase: 20, initialChem: 50, facilities: { training: 1, analysis: 1, medical: 1, academy: 1, business: 1 }, targetRank: 6, targetFinish: 4, financeTarget: 580, arena: 'Shenyang · North Base', motto: '向北而生', desc: '联赛新军，一切都在起步阶段。', tactics: { style: 'early', tempo: 'flexible', focus: 'top' }, subRoles: ['JGL', 'ADC', 'SUP'] }
  ];

  /* ------------------------------ 自建队伍预设 ------------------------------ */
  const CUSTOM_TEAM = {
    id: 'CUS',
    defaultName: 'Daybreak Vanguards',
    defaultEn: 'DAYBREAK VANGUARDS',
    defaultGlyph: 'D',
    cities: ['Shanghai','Beijing','Guangzhou','Shenzhen','Chengdu','Hangzhou','Wuhan',"Xi'an",'Nanjing','Chongqing','Suzhou','Changsha','Qingdao','Xiamen','Tianjin','Zhengzhou'],
    namePrefix: ['Daybreak','Starfall','Thunder','Crimson','Obsidian','Lightchase','Skyline','Frost','阿萝拉','Tempest','Solar','Vortex'],
    nameSuffix: ['Vanguards','Gaming','Wings','Knights','Hunters','Beacon','Surge','Blades','Starship','Resolve'],
    colors: [
      { name: '曜金', primary: '#C9971F', secondary: '#33280C' },
      { name: '电光蓝', primary: '#3B7FD4', secondary: '#12253F' },
      { name: '烈焰红', primary: '#D1453F', secondary: '#361210' },
      { name: '青碧', primary: '#2FA98C', secondary: '#0E312A' },
      { name: '曜紫', primary: '#7B62D6', secondary: '#1E1740' },
      { name: '玄墨', primary: '#3F4A5C', secondary: '#161B25' },
      { name: '樱粉', primary: '#D4669C', secondary: '#3A162A' },
      { name: '橙光', primary: '#E07B33', secondary: '#3B2110' }
    ],
    budgets: [
      { id: 'lean', name: '小本经营', desc: '启动资金 900 万 · 阵容较弱 · 财务目标宽松', cash: 900, baseOvr: 60.5, fanbase: 18, rep: 1.2, financeTarget: 600, targetRank: 6, targetFinish: 4, board: 58 },
      { id: 'standard', name: '稳健建队', desc: '启动资金 1400 万 · 阵容均衡 · 平衡挑战', cash: 1400, baseOvr: 64.0, fanbase: 26, rep: 1.6, financeTarget: 950, targetRank: 5, targetFinish: 4, board: 62 },
      { id: 'ambitious', name: '雄心冲级', desc: '启动资金 2000 万 · 阵容较强 · 董事会要求升级', cash: 2000, baseOvr: 67.0, fanbase: 34, rep: 2.0, financeTarget: 1400, targetRank: 2, targetFinish: 2, board: 66 }
    ]
  };

  /* ------------------------------ 1.1 难度分级 ------------------------------ */
  const DIFFICULTIES = [
    { id: 'easy', name: '休闲', desc: '每周赞助与周边收入 +15%，董事会信心每周小幅回升，适合体验剧情与养成。', income: 1.15, board: -0.35 },
    { id: 'normal', name: '标准', desc: '原版平衡体验，收支与董事会反馈不做调整。', income: 1, board: 0 },
    { id: 'hard', name: '硬核', desc: '每周收入 -12%，董事会信心每周缓慢流失，失败会被严格问责。', income: 0.88, board: 0.4 }
  ];

  /* ------------------------------ 韩援 ID 池（2014-2016 LPL 真实韩援） ------------------------------ */
  // 来源：LPL 官方巡礼 / Leaguepedia 2014-2016 各赛季参赛名单；2013 年 LPL 尚无韩援
  // LPL 历史真实韩援 ID（与 rosters.js 历年真实名单逐一核对，小写不敏感）
  const KR_LPL_NAMES = [
    'TheShy','Doinb','Rookie','Scout','Viper','Kanavi','Tarzan','Nuguri','Zeka','Peyz','Ruler','Deft','PawN',
    'imp','Kakao','dade','DanDy','Mata','Looper','Spirit','Swift','Mystic','Easyhoon','Acorn','inSec','Zero',
    'Duke','GimGoon','Kuro','Peanut','Bengi','Kramer','LokeN','MaRin','Aiming','Life','Clid','Ben','Road',
    'Rain','TANK','Ohq','Beast','Ella','Athena','Raphael','Republic','Ggoong','UCAL','Burdol','Rich','deokdam',
    'Kingen','Morgan','ADD','Avoidless','Baeme','Beame','BuLLDoG','Chieftain','Croco','Flawless','Fury','gideon','Grizzly','Guwon',
    'Hena','Heru','Holder','HOYA','Jinoo','Juhan','Kael','Karis','Moham','Plex','Poss','Ray','Ruby','SamD',
    'SeTab','Taeyoon','Yoon','Zet','VicLa','yolo'
  ];
  const KR_HANDLES = KR_LPL_NAMES.slice();
  // LMS / 港澳台赛区注册选手：按 LPL 官方规则占用外援名额（非国籍含义）
  const TW_LPL_NAMES = ['Karsa', 'Maple', 'SwordArt', 'FoFo', 'Betty', 'Doggo', 'Wako', 'Ziv', 'JunJia', 'Uniboy', 'ShiauC', 'HongQ'];
  // 越南外援：LPL 历史上非韩外援凤毛麟角（SofM 为首位非韩外援，Levi 曾效力 JDG）；欧美外援基本为 0（shad0w 为中国籍华裔）
  const VN_LPL_NAMES = ['SofM', 'Levi'];
  // LPL 本土选手身份生效年份（仅这 4 位历史真实获批，2016-08-01 后加盟者无法靠居住年限申请）
  // Doinb 2019-12-11 获批（2020 赛季起算本土）；Scout 2021-06-06 获批；SofM 2021-12-22、Rookie 2021 年底获批（2022 赛季起）
  const LPL_LOCAL_STATUS_FROM = { doinb: 2020, scout: 2021, sofm: 2022, rookie: 2022 };
  const PLAYER_ORIGIN_LOOKUP = (function () {
    const m = {};
    KR_LPL_NAMES.forEach((n) => { m[String(n).toLowerCase()] = 'KR'; });
    TW_LPL_NAMES.forEach((n) => { m[String(n).toLowerCase()] = 'TW'; });
    VN_LPL_NAMES.forEach((n) => { m[String(n).toLowerCase()] = 'VN'; });
    return m;
  })();
  function originForName(name) {
    return PLAYER_ORIGIN_LOOKUP[String(name || '').toLowerCase()] || 'CN';
  }

  /* ------------------------------ 成就系统 ------------------------------ */
  const ACHIEVEMENTS = [
    { id: 'firstWin', name: '开门红', desc: '赢下执教生涯的首场系列赛。', check: (s) => (s.winsTotal || 0) >= 1 },
    { id: 'tenWins', name: '势如破竹', desc: '累计取得 10 场系列赛胜利。', check: (s) => (s.winsTotal || 0) >= 10 },
    { id: 'thirtyWins', name: '常胜将军', desc: '累计取得 30 场系列赛胜利。', check: (s) => (s.winsTotal || 0) >= 30 },
    { id: 'sweep', name: '横扫大师', desc: '以不失一局的方式横扫对手。', check: (s) => !!s.sweepSeen },
    { id: 'lplChamp', name: '召唤师之巅', desc: '夺得联赛总冠军。', check: (s) => (s.honors || []).some((h) => h.type === 'lpl') },
    { id: 'msiChamp', name: '季中之王', desc: '夺得季中冠军赛冠军。', check: (s) => (s.honors || []).some((h) => h.type === 'msi') },
    { id: 'worldsChamp', name: '世界之巅', desc: '捧起全球总决赛召唤师杯。', check: (s) => (s.honors || []).some((h) => h.type === 'worlds') },
    { id: 'grandSlam', name: '金满贯', desc: '同一个自然年包揽联赛、季中冠军赛与全球总决赛冠军。', check: (s) => { const hs = s.honors || []; return hs.some((h) => h.type === 'lpl' && hs.some((m) => m.type === 'msi' && m.year === h.year) && hs.some((w) => w.type === 'worlds' && w.year === h.year)); } },
    { id: 'intlPodium', name: '为国出征', desc: '首次站上国际赛舞台。', check: (s) => (s.intlHistory || []).length >= 1 },
    { id: 'youthGrad', name: '青训之光', desc: '培养出一名晋升一队的青训选手。', check: (s) => (s.academy && s.academy.promoted) >= 1 },
    { id: 'youthMaster', name: '桃李满园', desc: '累计培养 3 名青训选手升入一队。', check: (s) => (s.academy && s.academy.promoted) >= 3 },
    { id: 'promotion', name: '冲级成功', desc: '带领次级联赛队伍升入顶级联赛。', check: (s) => !!s.promotedSeen },
    { id: 'krRoster', name: '韩援军师', desc: '韩援潮（2014-2016）签下 3 名以上韩援。', check: (s) => s.year >= 2014 && s.year <= 2016 && ((s.rosters && s.rosters[s.clubId]) || []).filter((p) => p.foreign).length >= 3 },
    { id: 'seasonSurvivor', name: '屹立不倒', desc: '执教满 3 个赛季。', check: (s) => (s.season || 1) >= 3 },
    { id: 'legend', name: '十年老店', desc: '执教跨越 10 个赛季。', check: (s) => (s.season || 1) >= 10 },
    { id: 'richClub', name: '财源广进', desc: '俱乐部资金突破 8000 万。', check: (s) => s.cash >= 8000 },
    { id: 'fanFav', name: '人气顶峰', desc: '俱乐部粉丝热度达到 95。', check: (s) => s.fanbase >= 95 },
    { id: 'firstFarewell', name: '岁月如歌', desc: '见证首位选手在俱乐部光荣退役。', check: (s) => (s.retirements || []).some((r) => r.userClub) },
    { id: 'legendRetire', name: '传奇谢幕', desc: '见证一名传奇级选手（巅峰 ≥85、冠军或真实履历 ≥4 季）在队退役。', check: (s) => (s.retirements || []).some((r) => r.userClub && r.isLegend) },
    { id: 'veteranTenure', name: '老当益壮', desc: '队中有一名 35 岁及以上仍在征战的一线选手。', check: (s) => ((s.rosters && s.rosters[s.clubId]) || []).some((p) => p.age >= 35) }
  ];

  // 退役后转型去向（由特质、领导力与巅峰能力决定）
  const RETIRE_POST_CAREERS = {
    coach: { id: 'coach', label: '战队教练', desc: '凭借领导力与战术理解留队或执教其他战队' },
    analyst: { id: 'analyst', label: '赛事解说 / 分析师', desc: '受邀成为官方赛事解说与战术分析师' },
    streamer: { id: 'streamer', label: '主播 / 内容创作', desc: '回归直播平台开启职业生涯第二春' },
    scout: { id: 'scout', label: '青训导师 / 球探', desc: '投身青训建设，发掘与培养后备人才' }
  };

  /* ------------------------------ 青训体系 ------------------------------ */
  // 梯队等级：决定青训名额、每周培养效率与每周运营支出
  const ACADEMY_TIERS = [
    { level: 0, name: '未建立梯队', en: 'NO ACADEMY', glyph: '—', slots: 0, growth: 0, weeklyCost: 0, upgradeCost: 320,
      desc: '俱乐部尚无青训梯队，无法招募和培养年轻选手。', effect: '无' },
    { level: 1, name: '试训营', en: 'TRIAL CAMP', glyph: '试', slots: 3, growth: 1.00, weeklyCost: 8, upgradeCost: 520,
      desc: '一间训练室、一位兼职教练，能容纳 3 名青训苗子。', effect: '3 个梯队名额 · 基础培养' },
    { level: 2, name: '城市青训基地', en: 'CITY ACADEMY', glyph: '基', slots: 5, growth: 1.28, weeklyCost: 16, upgradeCost: 780,
      desc: '固定梯队与常规梯队联赛赛程，年轻选手开始积累比赛经验。', effect: '5 个名额 · 培养 +28% · 梯队比赛' },
    { level: 3, name: '精英青训学院', en: 'ELITE ACADEMY', glyph: '精', slots: 7, growth: 1.58, weeklyCost: 28, upgradeCost: 1100,
      desc: '专业教练组与数据复盘体系，成才率显著提升。', effect: '7 个名额 · 培养 +58% · 高质量梯队赛' },
    { level: 4, name: '全国青训网络', en: 'NATIONAL NETWORK', glyph: '网', slots: 9, growth: 1.92, weeklyCost: 44, upgradeCost: null,
      desc: '覆盖全国的球探与梯队网络，顶级天才愿意加盟。', effect: '9 个名额 · 培养 +92% · 顶级梯队赛' }
  ];

  const ACADEMY_COACHES = [
    { id: 'rookie', name: '青训助教', glyph: '助', growth: 1.00, potential: 0, cost: 0, desc: '带队经验尚浅，胜在成本低。' },
    { id: 'tactician', name: '战术教练', glyph: '策', growth: 1.16, potential: 2, cost: 260, desc: '善于打磨运营与团战意识，潜力上限略有提升。' },
    { id: 'mechanic', name: '操作教练', glyph: '刃', growth: 1.20, potential: 0, cost: 300, desc: '高强度个人训练，操作与对线成长更快。' },
    { id: 'mentor', name: '功勋导师', glyph: '师', growth: 1.34, potential: 4, cost: 520, desc: '带出过多名国手，全面加速年轻选手兑现天赋。' }
  ];

  const ACADEMY_FOCUS = {
    fundamentals: { id: 'fundamentals', name: '基本功', glyph: '本', desc: '均衡提升操作、对线与团战，稳扎稳打。', gains: { mech: 0.16, lane: 0.18, fight: 0.12, macro: 0.06, consistency: 0.06 } },
    mechanics: { id: 'mechanics', name: '个人操作', glyph: '刃', desc: '强化微操与对线压制，容易出对线怪。', gains: { mech: 0.28, lane: 0.20, fight: 0.08, macro: 0.0, consistency: 0.0 } },
    macro: { id: 'macro', name: '战术意识', glyph: '略', desc: '强化运营、大局观与稳定性，成型更慢但上限稳。', gains: { mech: 0.04, lane: 0.04, fight: 0.10, macro: 0.28, consistency: 0.12 } },
    balanced: { id: 'balanced', name: '全能培养', glyph: '衡', desc: '按位置权重全面培养，无明显短板。', gains: { mech: 0.14, lane: 0.14, fight: 0.14, macro: 0.14, consistency: 0.06 } }
  };

  const ACADEMY_BUDGETS = [
    { id: 'low', name: '精简', mult: 0.78, weeklyCost: 0, desc: '每周运营投入较低，培养速度 -22%' },
    { id: 'standard', name: '标准', mult: 1.00, weeklyCost: 6, desc: '常规梯队运营，培养速度正常' },
    { id: 'high', name: '重点投入', mult: 1.30, weeklyCost: 18, desc: '额外训练与外出比赛，培养速度 +30%' }
  ];

  const ACADEMY_SCOUTING = [
    { level: 0, name: '本地推荐', candidates: 3, quality: 0, cost: 60, desc: '从本地试训中挑人，苗子质量一般' },
    { level: 1, name: '区域球探', candidates: 4, quality: 2.0, cost: 130, desc: '覆盖周边城市，能发现更好的苗子' },
    { level: 2, name: '全国球探网', candidates: 5, quality: 4.0, cost: 240, desc: '全国范围选材，天赋上限明显提升' },
    { level: 3, name: '顶级星探', candidates: 6, quality: 6.0, cost: 400, desc: '能挖到罕见的天赋怪' }
  ];

  // 1.2.1 特训方案：决定「重点特训」的课表与收益结构（duel 与旧版数值完全一致）
  const YOUTH_PROGRAMS = [
    { id: 'duel', name: '一对一加练', glyph: '练', cost: 70, gameBonus: 0, reviewPot: 0, morale: 0,
      desc: '沿用当前培养方向集中打磨主属性，最直接的能力提升。' },
    { id: 'scrim', name: '梯队实战模拟', glyph: '赛', cost: 90, gameBonus: 1, reviewPot: 0, morale: 4,
      desc: '与外校梯队高强度对抗，额外积累 1 场梯队赛经验与士气，团战与运营收益更高。' },
    { id: 'review', name: '数据复盘课', glyph: '研', cost: 80, gameBonus: 0, reviewPot: 1, morale: 1,
      desc: '逐帧复盘强化大局观与稳定性，每名选手最多拔高 2 点潜力上限。' }
  ];

  // 1.2.2 青训 LDL 分部：以青训苗子组建 5 人首发，与 11 支 LDL 队打完整双循环
  const YOUTH_LDL = {
    minTier: 2, lineupSize: 5, roundsPerHalf: 11,
    winPoints: 3, gameWinPoints: 1,
    weeklyGrowthBonus: 0.18, winGrowthBonus: 0.65,
    winMorale: 3, lossMorale: -1
  };

  const YOUTH = {
    minAge: 16, maxAge: 19, graduateAge: 22,
    promoteMinOvr: 66, promoteMinAge: 17,
    scoutCooldownWeeks: 6,
    baseOvr: 48, basePotential: 72,
    signingCostPerPot: 3.2,
    specialTrainCost: 70,
    specialTrainGain: 2.0,
    maxSquadBonus: 2
  };

  // 成长节奏：统一放慢一队 / 二队 / 三队与休赛期的成长曲线，保留每周可见的小幅能力波动
  const GROWTH_PACE = {
    firstTeam: 0.58,
    youth: 0.60,
    thirdTeam: 0.42,
    offseason: 0.62,
    ldlBonus: 0.65,
    breakthrough: 0.55,
    specialTrain: 0.62
  };

  // 可选三队（预备队）：比二队更年轻的梯队，慢速培养并择优输送至二队
  const THIRD_TEAM = {
    unlockTier: 2, setupCost: 260, weeklyCost: 45,
    squadSize: 6, scoutCost: 55, scoutCooldownWeeks: 8,
    minAge: 15, maxAge: 18, baseOvr: 44, basePotential: 70,
    signingCostPerPot: 2.4,
    promoteMinOvr: 58, promoteMinAge: 16,
    scrimWinBonus: 0.22
  };

  /* ------------------------------ 战术体系 ------------------------------ */
  const STYLES = {
    balanced: {
      id: 'balanced', name: '均衡体系', en: 'BALANCED', glyph: '衡',
      desc: '攻守均衡，没有明显短板，适合仍在磨合期的阵容。',
      long: '前中后期都不吃亏，容错率最高，但缺少一锤定音的杀手锏。',
      color: '#9AA8C2',
      phase: { early: 1.3, mid: 1.4, late: 1.4 }, variance: 1.0, snowball: 1.0, objective: 1.0,
      weights: { mech: 0.22, lane: 0.18, fight: 0.22, macro: 0.24, consistency: 0.14 }
    },
    macro: {
      id: 'macro', name: '运营拉扯', en: 'MACRO', glyph: '略',
      desc: '以资源置换、视野布控与兵线运营滚大雪球，中后期决策更稳。',
      long: '前期略弱，中期开始发力，后期通过大龙与远古龙逼团终结比赛；节奏偏慢，害怕被前期打穿。',
      color: '#5AA9FF',
      phase: { early: -0.6, mid: 1.7, late: 1.7 }, variance: 0.97, snowball: 0.95, objective: 1.06,
      weights: { mech: 0.08, lane: 0.08, fight: 0.14, macro: 0.46, consistency: 0.24 }
    },
    teamfight: {
      id: 'teamfight', name: '团战决胜', en: 'TEAMFIGHT', glyph: '团',
      desc: '围绕小龙与先锋逼团，用正面执行力与配合击溃对手。',
      long: '中期团战强度极高，资源团胜率明显提升；后期略显乏力，需要在前中期建立足够优势。',
      color: '#FF8A4A',
      phase: { early: -0.3, mid: 1.9, late: 0.6 }, variance: 1.0, snowball: 1.0, objective: 1.0,
      weights: { mech: 0.18, lane: 0.10, fight: 0.46, macro: 0.12, consistency: 0.14 }
    },
    early: {
      id: 'early', name: '前期进攻', en: 'EARLY AGGRESSION', glyph: '攻',
      desc: '从对线期就疯狂施压，一旦滚起雪球便能迅速终结比赛。',
      long: '前期战力与滚雪球能力极强，前中期都能保持压制，但后期上限略逊；若前期没打出优势，容易被拖入决胜团。',
      color: '#EE5B63',
      phase: { early: 3.4, mid: 1.3, late: -0.4 }, variance: 1.03, snowball: 1.18, objective: 1.03,
      weights: { mech: 0.30, lane: 0.36, fight: 0.16, macro: 0.04, consistency: 0.14 }
    },
    scaling: {
      id: 'scaling', name: '后期大核', en: 'LATE GAME', glyph: '核',
      desc: '前期避战保发育，把胜负押注在双 C 的后期接管能力上。',
      long: '前期对线需要抗压，但后期上限最高；只要把比赛拖进 30 分钟，就有机会一波翻盘。',
      color: '#9C8FFF',
      phase: { early: -1.9, mid: -0.1, late: 3.3 }, variance: 1.0, snowball: 0.92, objective: 1.01,
      weights: { mech: 0.16, lane: 0.10, fight: 0.24, macro: 0.22, consistency: 0.28 }
    }
  };

  const TEMPOS = {
    standard: {
      id: 'standard', name: '稳健运营', en: 'CONTROLLED', glyph: '稳',
      desc: '控制节奏、减少失误，降低比赛波动，后期更值得信赖。',
      phase: { early: 0.2, mid: 0.5, late: 0.8 }, variance: 0.96, snowball: 0.95, kills: 0.95,
      weights: { mech: 0.10, lane: 0.10, fight: 0.15, macro: 0.35, consistency: 0.30 }
    },
    aggressive: {
      id: 'aggressive', name: '激进压制', en: 'AGGRESSIVE', glyph: '压',
      desc: '主动接团、入侵野区，用更高的击杀数换取前期主动权，但波动更大。',
      phase: { early: 1.4, mid: 0.5, late: 0.0 }, variance: 1.04, snowball: 1.08, kills: 1.12,
      weights: { mech: 0.45, lane: 0.35, fight: 0.20, macro: 0.0, consistency: 0.0 }
    },
    flexible: {
      id: 'flexible', name: '灵活应变', en: 'FLEXIBLE', glyph: '变',
      desc: '根据局势在打架与运营之间切换，没有突出偏向，适合聪明的队伍。',
      phase: { early: 0.5, mid: 0.5, late: 0.5 }, variance: 1.0, snowball: 1.0, kills: 1.05,
      weights: { mech: 0.20, lane: 0.20, fight: 0.20, macro: 0.20, consistency: 0.20 }
    }
  };

  const FOCUSES = {
    top: {
      id: 'top', name: '上半区', en: 'TOPSIDE', glyph: '上',
      desc: '资源向上路与上半野区倾斜，强化先锋与上野对抗。',
      mods: { TOP: 2.6, JGL: 1.8, MID: 0.3, ADC: -1.2, SUP: -0.8 },
      fitRoles: { TOP: 0.65, JGL: 0.35 },
      objective: { early: 0.14, dragon: 0.0, baron: 0.06 }
    },
    mid: {
      id: 'mid', name: '中野联动', en: 'MID-JUNGLE', glyph: '中',
      desc: '中单与打野双游走，带动全场节奏，强化先锋与小龙团。',
      mods: { TOP: -0.8, JGL: 2.2, MID: 2.4, ADC: -0.8, SUP: -0.6 },
      fitRoles: { MID: 0.55, JGL: 0.45 },
      objective: { early: 0.08, dragon: 0.06, baron: 0.02 }
    },
    bot: {
      id: 'bot', name: '下半区', en: 'BOTSIDE', glyph: '下',
      desc: '围绕下路四包二与小龙展开博弈，强化射手与辅助。',
      mods: { TOP: -1.2, JGL: -0.8, MID: -0.4, ADC: 2.4, SUP: 2.0 },
      fitRoles: { ADC: 0.58, SUP: 0.42 },
      objective: { early: 0.0, dragon: 0.16, baron: 0.0 }
    },
    balanced: {
      id: 'balanced', name: '全局均衡', en: 'BALANCED MAP', glyph: '全',
      desc: '不刻意倾斜资源，根据对线情况灵活分配，容错率高。',
      mods: { TOP: 0.2, JGL: 0.2, MID: 0.2, ADC: 0.2, SUP: 0.2 },
      fitRoles: null,
      objective: { early: 0.04, dragon: 0.04, baron: 0.02 }
    }
  };

  /* ------------------------------ 训练计划 ------------------------------ */
  const TRAINING_PLANS = {
    lane: {
      id: 'lane', name: '对线专精', glyph: '刃', tag: '基本功',
      desc: '强化补刀、换血与微操，适合年轻选手打磨对线基本功。',
      baseGains: { lane: 0.28, mech: 0.16 }, chem: 0, tactic: 0,
      staminaCost: 4, form: 0, morale: 0, staminaRecover: 0
    },
    teamfight: {
      id: 'teamfight', name: '团战协同', glyph: '团', tag: '配合',
      desc: '五人抱团演练开团、拉扯与集火，同时提升团队默契。',
      baseGains: { fight: 0.28 }, chem: 1.2, tactic: 0,
      staminaCost: 4, form: 0, morale: 0, staminaRecover: 0
    },
    macro: {
      id: 'macro', name: '宏观运营', glyph: '略', tag: '决策',
      desc: '复盘视野、转线与资源置换，提升中后期决策与稳定性。',
      baseGains: { macro: 0.28, consistency: 0.08 }, chem: 0.3, tactic: 0,
      staminaCost: 3, form: 0, morale: 0, staminaRecover: 0
    },
    tactics: {
      id: 'tactics', name: '战术演练', glyph: '策', tag: '体系',
      desc: '围绕当前战术体系反复推演，快速提升该体系的战术熟练度。',
      baseGains: { macro: 0.07 }, chem: 0.8, tactic: 6.0,
      staminaCost: 4, form: 0, morale: 0, staminaRecover: 0
    },
    fitness: {
      id: 'fitness', name: '体能恢复', glyph: '养', tag: '恢复',
      desc: '低强度恢复训练与理疗，大幅回复体能并降低疲劳积累。',
      baseGains: {}, chem: 0, tactic: 0,
      staminaCost: 0, form: 0, morale: 0, staminaRecover: 22
    },
    mental: {
      id: 'mental', name: '心理建设', glyph: '心', tag: '心态',
      desc: '心理辅导与团队复盘，改善竞技状态、士气与大赛稳定性。',
      baseGains: { consistency: 0.16, leadership: 0.08 }, chem: 0.4, tactic: 0,
      staminaCost: 2, form: 4, morale: 3, staminaRecover: 0
    }
  };

  const INTENSITIES = {
    light: { id: 'light', name: '轻松', desc: '成长 ×0.65 · 额外回复体能', mult: 0.65, staminaMod: 4, injuryMod: 0.25, chemMult: 0.8 },
    standard: { id: 'standard', name: '标准', desc: '成长 ×1.00 · 常规负荷', mult: 1.0, staminaMod: 0, injuryMod: 1.0, chemMult: 1.0 },
    high: { id: 'high', name: '高强度', desc: '成长 ×1.45 · 额外消耗体能 · 伤病风险提升', mult: 1.45, staminaMod: -6, injuryMod: 2.8, chemMult: 1.15 }
  };

  /* ------------------------------ 设施 ------------------------------ */
  const FACILITIES = [
    {
      id: 'training', name: '训练基地', glyph: '训', color: '#5AA9FF', levelNames: ['基础训练室', '标准训练基地', '专业训练中心', '顶级训练基地', '冠军训练殿堂'],
      desc: '更先进的训练设备与复盘环境，直接提升选手每周的训练成长。',
      costs: [420, 650, 950, 1300]
    },
    {
      id: 'analysis', name: '数据分析中心', glyph: '析', color: '#9C8FFF', levelNames: ['兼职分析师', '专职分析团队', '数据实验室', 'AI 战术实验室', '冠军级数据中枢'],
      desc: '更精准的对手拆解与版本分析：提升战术契合度，并降低引援谈判中的对方要价。',
      costs: [360, 560, 820, 1120]
    },
    {
      id: 'medical', name: '医疗康复中心', glyph: '医', color: '#3FD68F', levelNames: ['合作诊所', '队医驻队', '专业理疗室', '运动康复中心', '顶级医疗中心'],
      desc: '提升每周体能恢复、降低训练伤病概率；达到 4 级后伤病恢复时间缩短 1 周。',
      costs: [320, 500, 760, 1020]
    },
    {
      id: 'academy', name: '青训学院', glyph: '青', color: '#F1C75B', levelNames: ['青训营', '城市青训基地', '精英青训学院', '全国青训网络', '电竞黄埔军校'],
      desc: '每赛季开始产出高质量青训新星，并提升 23 岁以下年轻选手的成长速度。',
      costs: [400, 620, 900, 1250]
    },
    {
      id: 'business', name: '商务运营中心', glyph: '商', color: '#FF8A4A', levelNames: ['基础运营', '商务专员', '品牌运营团队', '整合营销中心', '顶级商业帝国'],
      desc: '更强的赞助与周边变现能力，直接提升每周赞助与周边收入。',
      costs: [350, 580, 860, 1180]
    }
  ];

  /* ------------------------------ 选手特质 ------------------------------ */
  const TRAITS = {
    none: { id: 'none', name: '无', glyph: '—', desc: '没有特殊标签，表现取决于日常训练与临场状态。' },
    bigheart: { id: 'bigheart', name: '大心脏', glyph: '心', desc: '越到关键战越兴奋：季后赛发挥提升，并且状态波动更小。' },
    grinder: { id: 'grinder', name: '训练狂', glyph: '练', desc: '训练成长 +20%，但比赛体能消耗略高。' },
    fragile: { id: 'fragile', name: '玻璃人', glyph: '璃', desc: '伤病概率明显偏高，需要医疗团队格外照顾。' },
    commander: { id: 'commander', name: '指挥官', glyph: '令', desc: '场上指挥核心：相当于额外 +5 领导力，提升全队团战与运营。' },
    loner: { id: 'loner', name: '独行侠', glyph: '孤', desc: '个人操作 +1.5，但会轻微削弱团队默契（约 -2）。' },
    steady: { id: 'steady', name: '稳定先生', glyph: '稳', desc: '稳定性 +8，后期决策更可靠。' },
    prodigy: { id: 'prodigy', name: '天赋怪', glyph: '赋', desc: '训练成长 +15%，且年轻时更容易兑现潜力。' },
    ironman: { id: 'ironman', name: '劳模', glyph: '劳', desc: '比赛体能消耗 -2，伤病概率降低。' },
    clutch: { id: 'clutch', name: '关键先生', glyph: '钥', desc: '比赛进入 24 分钟后，个人团战能力提升。' },
    popular: { id: 'popular', name: '人气王', glyph: '星', desc: '进入首发时，周边收入 +8%，球队粉丝增长更快。' }
  };

  const TRAIT_POOL = ['bigheart', 'grinder', 'fragile', 'commander', 'loner', 'steady', 'prodigy', 'ironman', 'clutch', 'popular'];

  /* ------------------------------ 英雄池 ------------------------------ */
  const CHAMPIONS = {
    TOP: ['剑魔', '杰斯', '纳尔', '鳄鱼', '贾克斯', '奥恩', '奎桑提', '兰博', '酒桶', '卡蜜尔', '铁男', '格温'],
    JGL: ['盲僧', '蔚', '赵信', '佛耶戈', '猪妹', '石头人', '千珏', '豹女', '猴子', '艾克', '雷克塞', '莉莉娅'],
    MID: ['阿狸', '阿卡丽', '塞拉斯', '辛德拉', '发条', '塔莉垭', '永恩', '妖姬', '加里奥', '飞机', '维克托', '阿萝拉'],
    ADC: ['卡莎', '伊泽瑞尔', '厄斐琉斯', '泽丽', '霞', '卢锡安', '金克丝', '韦鲁斯', '烬', '女警', '小火龙', '寒冰'],
    SUP: ['洛', '璐璐', '娜美', '蕾欧娜', '锤石', '布隆', '塔姆', '烈娜塔', '米利欧', '芮尔', '卡尔玛', '巴德']
  };

  /* ------------------------------ 选手名池 ------------------------------ */
  const CN_PREFIX = ['青', '白', '北', '星', '月', '风', '云', '霜', '暮', '朝', '听', '观', '逐', '拾', '归', '临', '望', '知', '南', '清', '长', '九', '鹤', '鹿', '眠', '折', '渡', '饮', '踏', '枕', '孤', '寒', '明', '夜', '秋', '春', '江', '海', '山', '林'];
  const CN_SUFFIX = ['锋', '夜', '辰', '澜', '尘', '歌', '山', '河', '川', '野', '舟', '光', '火', '雨', '雪', '霜', '星', '月', '风', '云', '鹤', '鹿', '鸢', '狼', '刃', '影', '墨', '白', '辞', '年', '声', '行', '空', '海', '川', '原', '泽', '岚', '屿', '洲'];
  const EN_HANDLES = ['Kael', 'Vex', 'Nova', 'Rift', 'Zephyr', 'Onyx', 'Echo', 'Blaze', 'Frost', 'Lynx', 'Cipher', 'Drift', 'Ember', 'Flux', 'Havoc', 'Ion', 'Kite', 'Lumen', 'Mirage', 'Nox', 'Orion', 'Pulse', 'Quill', 'Raven', 'Sable', 'Titan', 'Umbra', 'Vortex', 'Wraith', 'Xen', 'Yoru', 'Zenith', 'Ace', 'Bolt', 'Cruz', 'Dusk', 'Edge', 'Fable', 'Glint', 'Halo', 'Iris', 'Jett', 'Kaze', 'Loki', 'Mako', 'Nyx', 'Oath', 'Prym', 'Qrow', 'Rune', 'Shade', 'Taro', 'Vale', 'Wisp', 'Xylo', 'Yuki', 'Zion', 'Aero', 'Bane', 'Cove', 'Dune', 'Eon', 'Fawn', 'Gale', 'Haze', 'Icon', 'Jade', 'Koi', 'Lark', 'Moss', 'Neo', 'Opal', 'Pike', 'Quartz', 'Rei', 'Sora', 'Tide', 'Vega', 'Wild', 'Yin', 'Zest', 'Arco', 'Rin', 'Kuro', 'Shiro', 'Aoi', 'Ren'];

  /* ======================================================================
     年份体系与俱乐部谱系（按真实 LPL 历史核对）
     - LPL 每年参赛规模遵循真实历史：2013-2014 为 8 队，2015 扩为 12 队，2018 为 14 队，
       2019 为 16 队，2020-2024 为 17 队，2025（RA 退出）为 16 队，2026（RNG/FPX 退出）为 14 队。
     - 联赛池只放当年真实活跃俱乐部，不再按声望砍成固定 12 支、也不用虚构英文新军凑数；
       2015-2017 因春夏季升降级名单不同，年度代表名录收录当年出战过的真实核心俱乐部。
     - 俱乐部可更名 / 迁城 / 加入 / 退出；真实首发见 rosters.js
     ====================================================================== */
  const YEAR_MIN = 2013;
  const YEAR_MAX = 2026;
  const YEAR_LIST = (() => { const a = []; for (let y = YEAR_MIN; y <= YEAR_MAX; y++) a.push(y); return a; })();
  // 次级联赛默认队数（LSPL/LDL 仍为 11 AI + 1 自建 = 12 队）；LPL 队数按年份由 leaguePoolForYear 决定
  const LEAGUE_SIZE = 12;
  const DEFAULT_START_YEAR = 2024;

  // id 稳定（兼容存档）；from/to 为活跃年份；aliases 为按年份生效的更名 / 迁城链
  const CLUB_LINEAGE = [
    { id: 'XAC', code: 'IG',  name: 'Invictus Gaming',      city: 'Shanghai',   glyph: 'I', from: 2013, to: null, rep: 4.2, base: 78.5, curve: [[2013,-1.5],[2014,1.5],[2015,-1.0],[2018,4.0],[2019,5.0],[2020,-1.0],[2022,-2.5]], star: 'MID', style: 'teamfight', tempo: 'aggressive', focus: 'mid' },
    { id: 'NJL', code: 'OMG', name: 'Oh My God',            city: 'Chengdu',    glyph: 'O', from: 2013, to: null, rep: 3.4, base: 75.5, curve: [[2013,3.0],[2014,1.5],[2016,-1.0],[2018,-2.0]], star: 'ADC', style: 'early',     tempo: 'aggressive', focus: 'bot' },
    { id: 'QDH', code: 'WE',  name: 'Team WE',              city: "Xi'an",      glyph: 'W', from: 2013, to: null, rep: 3.8, base: 76.5, curve: [[2013,-0.5],[2015,-3.0],[2017,4.0],[2019,-2.5],[2022,-1.5]], star: 'MID', style: 'macro',     tempo: 'standard',   focus: 'balanced' },
    { id: 'GZH', code: 'RNG', name: 'Royal Never Give Up',  city: 'Shanghai',   glyph: 'R', from: 2013, to: 2025, rep: 4.4, base: 80.5, curve: [[2013,-1.5],[2015,-1.0],[2016,2.0],[2017,1.5],[2018,4.0],[2020,0.5],[2021,4.5],[2022,4.5],[2024,-3.0]], star: 'ADC', style: 'scaling',   tempo: 'standard',   focus: 'bot',
      aliases: [
        { from: 2013, to: 2013, code: 'RYL', name: 'Royal Club', city: 'Shanghai', glyph: 'R' },
        { from: 2014, to: 2014, code: 'SHR', name: 'Star Horn Royal Club', city: 'Shanghai', glyph: 'S' }
      ] },
    { id: 'LGD', code: 'LGD', name: 'LGD Gaming',            city: 'Hangzhou',   glyph: 'L', from: 2014, to: null, rep: 3.1, base: 74.5, curve: [[2013,-0.5],[2015,5.5],[2017,-1.0],[2020,-1.5]], star: 'MID', style: 'balanced',  tempo: 'flexible',   focus: 'mid', colors: { primary: '#C24A4A', secondary: '#2C1113' } },
    { id: 'PE',  code: 'PE',  name: 'Positive Energy',      city: 'Shanghai',   glyph: 'P', from: 2013, to: 2014, rep: 2.4, base: 71.0, curve: [[2013,7.5],[2014,1.0]], star: 'JGL', style: 'early',     tempo: 'aggressive', focus: 'top', colors: { primary: '#4E9E68', secondary: '#152C1C' } },
    { id: 'EP',  code: 'EP',  name: 'Energy Pacemaker',     city: 'Wuhan',      glyph: 'E', from: 2013, to: 2015, rep: 2.2, base: 69.0, star: 'TOP', style: 'teamfight', tempo: 'standard',   focus: 'mid', colors: { primary: '#5C7FC4', secondary: '#17233C' } },
    { id: 'M3',  code: 'M3',  name: 'Master3',              city: 'Shanghai',   glyph: 'M', from: 2015, to: 2016, rep: 2.5, base: 70.0, curve: [[2015,0.0],[2016,-2.0]], star: 'TOP', style: 'teamfight', tempo: 'standard', focus: 'top', colors: { primary: '#8E5BC4', secondary: '#211336' } },
    { id: 'WHY', code: 'EDG', name: 'Edward Gaming',        city: 'Shanghai',   glyph: 'E', from: 2014, to: null, rep: 4.6, base: 81.0, curve: [[2014,1.0],[2016,2.0],[2017,2.5],[2019,-0.5],[2021,3.5],[2023,-1.5]], star: 'MID', style: 'macro',     tempo: 'standard',   focus: 'mid' },
    { id: 'VG',  code: 'VG',  name: 'Vici Gaming',          city: 'Shanghai',   glyph: 'V', from: 2015, to: 2020, rep: 2.8, base: 71.5, curve: [[2015,-1.0],[2017,-1.5]], star: 'JGL', style: 'early',     tempo: 'aggressive', focus: 'jgl', colors: { primary: '#7B62D6', secondary: '#1E1740' } },
    { id: 'SHC', code: 'JDG', name: 'JD Gaming',            city: 'Beijing',    glyph: 'J', from: 2015, to: null, rep: 5.0, base: 84.0, curve: [[2015,-4.0],[2017,-5.0],[2019,-2.5],[2020,1.0],[2021,-2.0],[2022,2.0],[2023,2.0],[2024,-1.0]], star: 'MID', style: 'macro',     tempo: 'standard',   focus: 'mid',
      // 2015–2016 以 Qiao Gu Reapers 参赛，2017 被京东收购更名 JD Gaming（同 id 折叠别名链）
      aliases: [{ from: 2015, to: 2016, code: 'QG', name: 'Qiao Gu Reapers', city: 'Shanghai', glyph: 'Q', rep: 3.0, base: 73.5, star: 'MID', style: 'teamfight', tempo: 'standard', focus: 'mid', colors: { primary: '#D1453F', secondary: '#361210' } }] },
    { id: 'IM',  code: 'IM',  name: 'I May',                city: 'Shanghai',   glyph: 'M', from: 2016, to: 2017, rep: 2.7, base: 72.0, curve: [[2016,-1.0],[2017,-1.0]], star: 'SUP', style: 'macro',     tempo: 'standard',   focus: 'bot', colors: { primary: '#3B7FD4', secondary: '#12253F' } },
    { id: 'BJD', code: 'BLG', name: 'Bilibili Gaming',      city: 'Shanghai',   glyph: 'B', from: 2018, to: null, rep: 5.0, base: 83.2, curve: [[2018,-6.0],[2019,-4.0],[2021,-2.0],[2022,-2.5],[2023,1.0],[2024,3.5]], star: 'ADC', style: 'early',     tempo: 'aggressive', focus: 'bot' },
    { id: 'CDR', code: 'LNG', name: 'LNG Esports',          city: 'Suzhou',     glyph: 'L', from: 2015, to: null, rep: 4.1, base: 79.0, curve: [[2016,-3.0],[2018,-2.0],[2021,0.5],[2023,2.5],[2024,-1.0]], star: 'JGL', style: 'scaling',   tempo: 'standard',   focus: 'bot',
      aliases: [{ from: 2015, to: 2018, code: 'SS', name: 'Snake Esports', city: 'Chongqing', glyph: 'S' }] },
    { id: 'SZB', code: 'TES', name: 'Top Esports',          city: 'Shanghai',   glyph: 'T', from: 2017, to: null, rep: 4.5, base: 82.0, curve: [[2017,-5.0],[2019,-1.0],[2020,3.0],[2022,1.5],[2024,1.5]], star: 'JGL', style: 'teamfight', tempo: 'aggressive', focus: 'mid',
      aliases: [
        { from: 2017, to: 2017, code: 'DAN', name: 'DAN Gaming', city: 'Shanghai', glyph: 'D' },
        { from: 2018, to: 2018, code: 'TOP', name: 'Topsports Gaming', city: 'Shanghai', glyph: 'T' }
      ] },
    { id: 'CSX', code: 'FPX', name: 'FunPlus Phoenix',      city: 'Shanghai',   glyph: 'F', from: 2018, to: 2025, rep: 4.3, base: 80.5, curve: [[2018,-0.5],[2019,4.5],[2021,2.0],[2023,-2.0]], star: 'JGL', style: 'early',     tempo: 'aggressive', focus: 'mid' },
    { id: 'RW',  code: 'RW',  name: 'Rogue Warriors',       city: 'Shanghai',   glyph: 'R', from: 2018, to: 2021, rep: 3.2, base: 74.5, curve: [[2018,-1.0],[2020,-1.5]], star: 'TOP', style: 'teamfight', tempo: 'aggressive', focus: 'top', colors: { primary: '#C9971F', secondary: '#33280C' } },
    { id: 'SN',  code: 'SN',  name: 'Suning',               city: 'Nanjing',    glyph: 'S', from: 2018, to: 2021, rep: 3.6, base: 77.5, curve: [[2018,-1.0],[2020,2.0]], star: 'ADC', style: 'scaling',   tempo: 'standard',   focus: 'bot', colors: { primary: '#4AA8E8', secondary: '#122A44' } },
    { id: 'V5',  code: 'V5',  name: 'Victory Five',        city: 'Shenzhen',   glyph: 'V', from: 2019, to: null, rep: 3.3, base: 75.5, curve: [[2019,-1.0],[2021,1.0]], star: 'MID', style: 'macro',     tempo: 'flexible',   focus: 'mid',
      aliases: [{ from: 2023, to: null, code: 'NIP', name: 'Ninjas in Pyjamas', city: 'Shenzhen', glyph: 'N' }], colors: { primary: '#2FA98C', secondary: '#0E312A' } },
    { id: 'DMO', code: 'DMO', name: 'Dominus Esports',     city: 'Beijing',    glyph: 'D', from: 2019, to: 2020, rep: 2.5, base: 70.5, curve: [[2019,-0.5]], star: 'JGL', style: 'early',     tempo: 'aggressive', focus: 'jgl', colors: { primary: '#D08A4E', secondary: '#392313' },
      aliases: [{ from: 2019, to: 2019, code: 'SDG', name: 'SinoDragon Gaming', city: 'Chongqing', glyph: 'S' }] },
    // eStar 于 2020 赛季征战 LPL，2021 起其 LPL 席位由 Ultra Prime（UP）接手
    { id: 'ES',  code: 'ES',  name: 'EStar Gaming',         city: 'Wuhan',      glyph: 'E', from: 2020, to: 2020, rep: 2.6, base: 71.0, curve: [[2020,-0.5]], star: 'SUP', style: 'teamfight', tempo: 'aggressive', focus: 'mid', colors: { primary: '#D4669C', secondary: '#3A162A' } },
    { id: 'TT',  code: 'TT',  name: 'ThunderTalk Gaming',   city: 'Guangzhou',  glyph: 'T', from: 2021, to: null, rep: 2.9, base: 72.5, curve: [[2021,-1.0]], star: 'MID', style: 'early',     tempo: 'aggressive', focus: 'top', colors: { primary: '#7D8CA6', secondary: '#1E2531' } },
    { id: 'HZX', code: 'WBG', name: 'Weibo Gaming',         city: 'Beijing',    glyph: 'W', from: 2022, to: null, rep: 4.4, base: 81.0, curve: [[2022,-1.0],[2023,0.5],[2024,2.0]], star: 'TOP', style: 'teamfight', tempo: 'standard',   focus: 'top' },
    { id: 'XME', code: 'AL',  name: "Anyone's Legend",     city: 'Shanghai',   glyph: 'A', from: 2022, to: null, rep: 3.3, base: 76.0, curve: [[2022,-1.5],[2024,0.5],[2025,4.5]], star: 'MID', style: 'balanced',  tempo: 'standard',   focus: 'mid' },
    // 2021 年 VG 更名 Rare Atom；RA 官方于 2024-11-18 官宣自 2025-01-01 起退出 LPL（故 2024 为最后一个参赛赛季）
    { id: 'RA',  code: 'RA',  name: 'Rare Atom',            city: 'Beijing',    glyph: 'R', from: 2021, to: 2024, rep: 2.9, base: 72.5, curve: [[2021,-1.0]], star: 'MID', style: 'teamfight', tempo: 'standard',   focus: 'mid', colors: { primary: '#D1484F', secondary: '#321216' } },
    { id: 'UP',  code: 'UP',  name: 'Ultra Prime',          city: 'Guangzhou',  glyph: 'U', from: 2021, to: null, rep: 2.7, base: 71.5, curve: [[2021,-0.5]], star: 'ADC', style: 'scaling',   tempo: 'standard',   focus: 'bot', colors: { primary: '#B4678F', secondary: '#301A26' } },
    // 2013 年德玛西亚杯 Season 1 / LPL 夏季赛真实参赛队（补齐全年名录）
    { id: 'LMQ', code: 'LMQ', name: 'LMQ',                  city: 'Shanghai',   glyph: 'L', from: 2013, to: 2013, rep: 2.4, base: 69.0, star: 'MID', style: 'early',     tempo: 'aggressive', focus: 'mid', colors: { primary: '#3B6FD4', secondary: '#142043' } },
    { id: 'YG',  code: 'YG',  name: 'Young Glory',          city: 'Shanghai',   glyph: 'Y', from: 2013, to: 2014, rep: 2.3, base: 69.0, star: 'TOP', style: 'teamfight', tempo: 'standard',   focus: 'top', colors: { primary: '#C24A4A', secondary: '#1D1418' } }
  ];

  // 次级联赛新军补位池：次级联赛轮换或特殊缺口时按年份确定性生成（LPL 常规年份不使用）
  const EXPANSION_CITIES = ['Hangzhou','Chengdu','Wuhan','Nanjing','Shenzhen','Guangzhou','Xiamen','Qingdao','Changsha','Zhengzhou','Tianjin','Chongqing','Suzhou','Jinan','Hefei','Fuzhou','Kunming','Shenyang','Ningbo','Foshan','Wuxi','Nanchang','Dalian','Harbin'];
  const EXPANSION_WORDS = ['Vanguard','Nexus','Tempest','阿萝拉','Sentinels','Titans','Echo','Horizon','Vertex','Pulse','Crown','Rift','Legion','Apex','Nova','Onyx','Zenith','Mirage','Ember','Falcon'];
  const EXPANSION_COLORS = [
    { primary: '#3B7FD4', secondary: '#12253F' }, { primary: '#D1453F', secondary: '#361210' },
    { primary: '#2FA98C', secondary: '#0E312A' }, { primary: '#C9971F', secondary: '#33280C' },
    { primary: '#7B62D6', secondary: '#1E1740' }, { primary: '#D4669C', secondary: '#3A162A' }
  ];

  // 年代实力微调曲线：[[year, delta], ...] 分段线性插值，用于修正单一年份的强弱错位
  function curveAt(curve, year) {
    if (!Array.isArray(curve) || !curve.length) return 0;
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

  // 按生效年份折叠别名链
  function clubAtYear(entry, year) {
    let a = { code: entry.code, name: entry.name, city: entry.city, glyph: entry.glyph };
    (entry.aliases || []).slice().sort((x, y) => (x.from || 0) - (y.from || 0)).forEach((al) => {
      if (year >= (al.from || 0) && (al.to == null || year <= al.to)) a = Object.assign(a, al);
    });
    return a;
  }

  // 年度代表参赛名单覆盖：仅用于春季赛/夏季赛参赛队不同的年份，明确指定一组当年真实参赛的 LPL 俱乐部
  // 2014 春季赛官方 8 队：IG、OMG、WE、皇族(RYL/SHR)、LGD、EDG、EP、Positive Energy（夏季赛 YG、WE.A 替换 PE、EP）
  const LPL_SEASON_CLUB_IDS = {
    2014: ['XAC', 'NJL', 'QDH', 'GZH', 'LGD', 'WHY', 'PE', 'EP']
  };

  /* ------------------------------ 年度真实实力基准表（五人首发平均 OVR 目标） ------------------------------
     依据：LPL 官方赛历与维基/Leaguepedia 公开赛果——各年春夏常规赛最终排名、季后赛冠军/亚军/四强、
     MSI/世界赛成绩与当年常规赛最佳阵容（一阵/二阵/三阵）交叉校准；不再用静态声望 base 线性插值，
     避免“没落豪门虚高压过当季黑马”“世界赛亚军排第九”等错位。
     键为内部稳定 club id（与 rosters.js 一致），值为该赛季开局五名首发的目标平均 OVR（区间约 70.5–90）。 */
  const SEASON_TEAM_POWER = {
    2013: { XAC: 82.8, NJL: 88.6, QDH: 83.6, GZH: 85.8, PE: 84.8, EP: 72.2, LMQ: 75.4, YG: 74.0 },
    2014: { XAC: 79.4, NJL: 87.4, QDH: 80.6, GZH: 86.4, LGD: 80.0, WHY: 89.0, PE: 73.4, EP: 72.4 },
    2015: { XAC: 84.4, NJL: 82.0, QDH: 77.6, GZH: 76.8, LGD: 86.4, EP: 72.0, M3: 80.2, WHY: 90.0, VG: 82.6, SHC: 84.6, CDR: 82.8 },
    2016: { XAC: 78.4, NJL: 74.6, QDH: 83.6, GZH: 88.0, LGD: 79.0, M3: 72.4, WHY: 90.0, VG: 81.4, SHC: 83.4, IM: 81.6, CDR: 80.4 },
    2017: { XAC: 84.6, NJL: 83.0, QDH: 87.4, GZH: 88.0, LGD: 76.2, WHY: 88.0, VG: 76.0, SHC: 80.0, IM: 78.4, CDR: 79.4, SZB: 73.6 },
    2018: { XAC: 89.8, NJL: 74.4, QDH: 78.2, GZH: 89.2, LGD: 77.0, WHY: 85.0, VG: 70.6, SHC: 85.6, BJD: 80.0, CDR: 80.2, SZB: 82.4, CSX: 80.0, RW: 83.8, SN: 79.0 },
    2019: { XAC: 88.0, NJL: 73.0, QDH: 81.0, GZH: 86.8, LGD: 76.0, WHY: 82.4, VG: 70.4, SHC: 83.0, BJD: 83.0, CDR: 81.4, SZB: 86.2, CSX: 89.6, RW: 74.6, SN: 79.6, V5: 75.4, DMO: 80.4 },
    2020: { XAC: 85.0, NJL: 76.4, QDH: 82.0, GZH: 79.0, LGD: 83.4, WHY: 79.6, VG: 78.0, SHC: 89.0, BJD: 78.0, CDR: 74.6, SZB: 89.6, CSX: 80.6, RW: 74.0, SN: 86.4, V5: 82.4, DMO: 74.4, ES: 77.4 },
    2021: { XAC: 79.0, NJL: 80.0, QDH: 84.0, GZH: 88.6, LGD: 78.4, WHY: 89.4, SHC: 81.4, BJD: 81.0, CDR: 84.8, SZB: 84.4, CSX: 88.2, RW: 74.0, SN: 81.4, V5: 71.4, TT: 73.4, RA: 84.2, UP: 75.0 },
    2022: { XAC: 77.0, NJL: 80.4, QDH: 73.0, GZH: 87.4, LGD: 75.4, WHY: 86.0, SHC: 88.8, BJD: 81.8, CDR: 84.0, SZB: 87.0, CSX: 79.4, V5: 84.8, TT: 78.2, HZX: 83.6, XME: 77.4, RA: 79.0, UP: 75.8 },
    // 2023 大小王：JDG（春夏双冠+MSI 冠军）与 BLG（春亚+MSI 亚+夏常规赛 15-1 第一+S13 四强）断层前二
    2023: { SHC: 89.6, BJD: 89.4, CDR: 85.6, HZX: 85.4, SZB: 84.2, NJL: 82.8, WHY: 82.4, GZH: 81.0, TT: 79.8, QDH: 79.4, V5: 78.6, XAC: 78.0, CSX: 77.6, UP: 75.4, RA: 74.8, XME: 74.4, LGD: 72.6 },
    2024: { BJD: 90.0, SZB: 87.2, HZX: 85.2, CDR: 84.8, SHC: 84.4, V5: 82.0, XME: 82.0, CSX: 81.4, NJL: 80.0, TT: 78.6, QDH: 78.4, XAC: 78.4, RA: 77.4, LGD: 76.4, GZH: 74.4, UP: 73.8, WHY: 72.4 },
    2025: { BJD: 89.0, SZB: 88.2, XME: 87.2, SHC: 84.6, XAC: 85.4, HZX: 83.6, QDH: 79.8, V5: 79.4, WHY: 78.6, TT: 78.4, LGD: 78.0, CSX: 76.0, GZH: 75.0, NJL: 75.0, UP: 74.4, CDR: 74.2 },
    2026: { BJD: 90.0, XME: 87.8, SZB: 85.2, XAC: 84.8, SHC: 84.4, HZX: 83.0, V5: 79.4, LGD: 79.4, QDH: 79.0, WHY: 77.4, TT: 76.0, CDR: 75.4, NJL: 74.6, UP: 74.0 }
  };

  // 年度多核心位置（首位为主核心；未列出的队伍由 starRole + 资源重心自动推导双核心）
  const SEASON_STAR_ROLES = {
    2018: { XAC: ['MID', 'TOP', 'ADC'], GZH: ['ADC', 'JGL', 'TOP'], SHC: ['TOP', 'MID', 'JGL'] },
    2019: { CSX: ['MID', 'JGL', 'SUP'], XAC: ['TOP', 'MID', 'ADC'], GZH: ['ADC', 'JGL', 'MID'], SZB: ['MID', 'TOP'] },
    2020: { SZB: ['MID', 'ADC', 'TOP'], SHC: ['JGL', 'TOP', 'MID'], SN: ['JGL', 'TOP', 'ADC'], XAC: ['TOP', 'MID'], V5: ['MID', 'JGL'] },
    2021: { WHY: ['ADC', 'MID', 'JGL'], GZH: ['TOP', 'ADC', 'JGL'], CSX: ['TOP', 'MID', 'JGL'], CDR: ['JGL', 'TOP', 'ADC'], QDH: ['TOP', 'ADC', 'MID'], RA: ['MID', 'ADC', 'JGL'] },
    2022: { SHC: ['JGL', 'TOP', 'ADC'], GZH: ['ADC', 'MID', 'TOP'], SZB: ['MID', 'ADC', 'JGL'], V5: ['MID', 'JGL', 'ADC'], CDR: ['MID', 'JGL', 'ADC'], WHY: ['ADC', 'MID'] },
    2023: {
      SHC: ['MID', 'ADC', 'JGL', 'TOP'],
      BJD: ['TOP', 'ADC'],
      CDR: ['MID', 'JGL'],
      HZX: ['TOP', 'MID', 'ADC'],
      SZB: ['MID', 'ADC', 'JGL'],
      NJL: ['TOP', 'ADC', 'MID'],
      WHY: ['JGL', 'MID', 'TOP'],
      GZH: ['ADC', 'TOP', 'JGL'],
      XAC: ['TOP', 'MID'],
      CSX: ['ADC', 'MID'],
      V5: ['ADC', 'MID']
    },
    2024: {
      BJD: ['MID', 'TOP', 'ADC'], SZB: ['TOP', 'JGL', 'ADC'], HZX: ['JGL', 'ADC', 'TOP'],
      CDR: ['MID', 'ADC'], SHC: ['ADC', 'JGL', 'TOP'], V5: ['MID', 'TOP'], XME: ['TOP', 'JGL', 'ADC']
    },
    2025: {
      BJD: ['MID', 'TOP', 'ADC'], SZB: ['JGL', 'ADC', 'TOP'], XME: ['JGL', 'TOP', 'MID'],
      XAC: ['TOP', 'MID', 'ADC'], SHC: ['MID', 'ADC', 'JGL'], HZX: ['JGL', 'MID', 'ADC']
    },
    2026: {
      BJD: ['MID', 'TOP', 'ADC'], XME: ['JGL', 'TOP', 'MID'], SZB: ['JGL', 'ADC', 'MID'],
      XAC: ['TOP', 'MID'], SHC: ['ADC', 'JGL'], HZX: ['JGL', 'ADC']
    }
  };

  function defaultStarRoles(starRole, focusId, explicitRoles) {
    if (Array.isArray(explicitRoles) && explicitRoles.length) {
      const clean = explicitRoles.filter((r) => ROLES.indexOf(r) >= 0).filter((r, i, arr) => arr.indexOf(r) === i).slice(0, 4);
      if (clean.length) return clean;
    }
    const out = [ROLES.indexOf(starRole) >= 0 ? starRole : 'MID'];
    const f = FOCUSES[focusId] || null;
    const fitRoles = f && f.fitRoles ? Object.keys(f.fitRoles).sort((a, b) => f.fitRoles[b] - f.fitRoles[a]) : [];
    for (const r of fitRoles) { if (out.indexOf(r) < 0 && out.length < 2) out.push(r); }
    for (const r of ['MID', 'JGL', 'ADC', 'TOP', 'SUP']) { if (out.length < 2 && out.indexOf(r) < 0) out.push(r); }
    return out;
  }

  // 该年份活跃的俱乐部模板（不含阵容）；baseOvr 即五人首发目标平均 OVR（2013–2026 取真实赛季实力表）
  function leaguePoolForYear(year) {
    const tplById = {};
    TEAMS.concat(SECONDARY_TEAMS).forEach((t) => { tplById[t.id] = t; });
    const era = (year - YEAR_MIN) * 0.26;
    const out = [];
    const explicitIds = LPL_SEASON_CLUB_IDS[year] || null;
    CLUB_LINEAGE.forEach((e) => {
      if (explicitIds) {
        if (explicitIds.indexOf(e.id) < 0) return;
      } else if (year < e.from || (e.to != null && year > e.to)) return;
      const a = clubAtYear(e, year);
      const tpl = tplById[e.id] || {};
      const rep = a.rep != null ? a.rep : e.rep;
      const base = a.base != null ? a.base : e.base;
      const wobble = ((year * 7 + e.id.charCodeAt(0) * 13 + e.id.charCodeAt(1) * 3) % 11 - 5) * 0.14;
      const powMap = SEASON_TEAM_POWER[year] || null;
      const tableOvr = powMap && powMap[e.id] != null ? powMap[e.id] : null;
      const rawOvr = tableOvr != null ? tableOvr : (base + era * 0.55 + wobble + curveAt(e.curve, year));
      const baseOvr = Math.round(Math.max(60, Math.min(90.5, rawOvr)) * 10) / 10;
      const starRole = a.star || e.star;
      const starRoles = defaultStarRoles(starRole, a.focus || e.focus, (SEASON_STAR_ROLES[year] || {})[e.id] || (powMap ? null : a.starRoles));
      out.push({
        id: e.id, code: a.code, name: a.name, en: String(a.name).toUpperCase(), city: a.city, glyph: a.glyph,
        colors: a.colors || e.colors || tpl.colors || EXPANSION_COLORS[e.id.charCodeAt(0) % EXPANSION_COLORS.length],
        tier: baseOvr >= 84 ? 'S' : baseOvr >= 80.5 ? 'A' : baseOvr >= 77 ? 'B' : 'C',
        tierLabel: baseOvr >= 87.5 ? '争冠豪门' : baseOvr >= 83.5 ? '冠军挑战者' : baseOvr >= 78.5 ? '中游劲旅' : '联赛新军',
        rep: rep, baseOvr, starRole, starRoles,
        cash: Math.round((900 + rep * 620 + era * 34 + wobble * 90) / 10) * 10,
        fanbase: Math.round(30 + rep * 12 + era * 0.7),
        initialChem: Math.round(62 + (rep - 3) * 1.4),
        facilities: tpl.facilities || { training: 2, analysis: 2, medical: 2, academy: 2, business: 2 },
        targetRank: Math.max(2, 8 - Math.round(rep)), targetFinish: rep >= 4.5 ? 1 : rep >= 3.8 ? 2 : 3,
        financeTarget: Math.round((900 + rep * 400) / 100) * 100,
        arena: `${a.city} · ${a.code} Arena`, motto: tpl.motto || '只为胜利',
        desc: tpl.desc || `${a.name} 是 ${year} 赛季 LPL 的参赛俱乐部，阵容与经营状态会随赛季推进变化。`,
        tactics: { style: a.style || e.style || 'balanced', tempo: a.tempo || e.tempo || 'standard', focus: a.focus || e.focus || 'balanced' },
        subRoles: tpl.subRoles || ['JGL', 'MID', 'SUP'],
        foundedYear: e.from, lineage: true, seasonPowerRanked: true
      });
    });
    // 按当年真实实力排序校准联赛定位、档位标签与董事会预期（非旧静态声望）
    const sorted = out.slice().sort((x, y) => y.baseOvr - x.baseOvr || x.id.localeCompare(y.id));
    const n = sorted.length || 1;
    sorted.forEach((t, i) => {
      const rank = i + 1;
      t.tier = t.baseOvr >= 84 ? 'S' : t.baseOvr >= 80.5 ? 'A' : t.baseOvr >= 77 ? 'B' : 'C';
      t.tierLabel = t.baseOvr >= 87.5 ? '争冠豪门' : t.baseOvr >= 83.5 ? '冠军挑战者' : t.baseOvr >= 78.5 ? '中游劲旅' : '联赛中下游';
      t.powerRank = rank;
      if (rank === 1) { t.targetRank = 1; t.targetFinish = 1; }
      else if (rank <= 3) { t.targetRank = 2; t.targetFinish = rank === 2 ? 1 : 2; }
      else if (rank <= Math.max(4, Math.round(n * 0.28))) { t.targetRank = Math.min(4, rank + 1); t.targetFinish = 3; }
      else if (rank <= Math.max(6, Math.round(n * 0.55))) { t.targetRank = Math.min(6, Math.max(4, Math.round(n * 0.38))); t.targetFinish = 4; }
      else { t.targetRank = Math.min(n, Math.max(8, Math.round(n * 0.65))); t.targetFinish = 4; }
    });
    return out;
  }

  // 当前年份游戏内 LPL 真实俱乐部池大小（按联赛池实际长度计算）
  function leagueTeamCountForYear(year) {
    return leaguePoolForYear(clampYear(year)).length;
  }
  function clampYear(year) {
    const y = Number(year) || DEFAULT_START_YEAR;
    return Math.max(YEAR_MIN, Math.min(YEAR_MAX + 30, y));
  }

  // 次级联赛或特殊缺口补位新军模板（LPL 常规年份不使用虚构新军）
  function expansionClubsForYear(year, count) {
    const out = [];
    for (let i = 0; i < count; i++) {
      const seed = (year * 31 + i * 17) % (EXPANSION_CITIES.length * EXPANSION_WORDS.length);
      const city = EXPANSION_CITIES[(seed + i * 3) % EXPANSION_CITIES.length];
      const word = EXPANSION_WORDS[(Math.floor(seed / EXPANSION_CITIES.length) + i) % EXPANSION_WORDS.length];
      const code = (word.slice(0, 2) + String(year).slice(-1)).toUpperCase();
      const base = 66 + (year - YEAR_MIN) * 0.22 + (seed % 7) * 0.5;
      out.push({
        id: `Y${year}E${i}`, code, name: `${city} ${word}`, en: `${city} ${word}`.toUpperCase(),
        city, glyph: code[0], colors: EXPANSION_COLORS[seed % EXPANSION_COLORS.length],
        tier: 'C', tierLabel: '联赛新军', rep: 2.0, baseOvr: Math.round(base * 10) / 10,
        starRole: ['TOP','JGL','MID','ADC','SUP'][seed % 5],
        cash: Math.round((850 + (year - YEAR_MIN) * 25 + seed % 5 * 60) / 10) * 10,
        fanbase: 22 + (seed % 9), initialChem: 56,
        facilities: { training: 1, analysis: 1, medical: 1, academy: 2, business: 1 },
        targetRank: 6, targetFinish: 4, financeTarget: 700,
        arena: `${city} · ${code} Arena`, motto: '新血入列', desc: `${year} 赛季加入联赛的新军，阵容以年轻选手为主。`,
        tactics: { style: ['early','balanced','teamfight','macro'][seed % 4], tempo: 'standard', focus: 'balanced' },
        subRoles: ['JGL', 'MID', 'SUP'], foundedYear: year, expansion: true
      });
    }
    return out;
  }

  // LPL 本土选手风格 ID 兜底池（拼音组合，避免欧美奇幻单词 ID 和跨年代韩援名混入国内球员）
  const CN_HANDLE_FALLBACK = [
    'XiaoYu','LinFeng','YuChen','HaoRan','ZiHang','MingXuan','JiaHao','YuZe','KaiWen','ShaoYang','ZiChen','TianQi',
    'YunFan','ChenXi','ZeYu','HaoKai','BoWen','RuiZe','JunXi','LeKai','AnRan','BeiChen','ChuFeng','DongYang','EnXi',
    'FengMing','GuangYu','HanYu','HeXuan','HongYi','HuiJie','JiaLe','JianFei','JingHao','JunYang','KaiXuan','KeXin',
    'LangYu','LeiMing','LiXuan','LinHao','LingFeng','LuChen','LuoYi','MingJie','MoXuan','NanFeng','NingYu','PengFei',
    'QiFeng','QianYu','QingYang','RuiLin','SanYu','ShiYu','ShuHao','SiChen','SongLin','SuHang','TaoRan','TengFei',
    'TongXuan','WanLin','WenKai','WuYang','XiChen','XiaMing','XiangYu','XinYang','XuanFeng','YaLin','YanBo','YangFan',
    'YiChen','YiFan','YinHe','YingJie','YongQi','YouLin','YuanZhe','ZhiQiang','ZhongYu','ZhuoRan','ZouKai','A-Qiang',
    'A-Lin','A-Zhe','A-Kai','XiaoBei','XiaoDong','XiaoJie','XiaoKai','XiaoLei','XiaoLin','XiaoPeng','XiaoQiang','XiaoRui',
    'XiaoTian','XiaoXiang','XiaoZhe','XiaoZhi','WenBo','ZhiYuan','LingXiao','JiuYue','BeiMo','YunQi'
  ];
  // 明星选手的别名/变体 ID（如 Clearlove7 属于 Clearlove）不分配给虚构替补或自由人
  const STAR_ALT_HANDLES = ['clearlove7', 'knight9', 's1mlz', 'fzm'];
  // 球员名池按年代切换：仅使用当年前后活跃的中国大陆选手 ID 与本土拼音风格 ID
  // 排除韩援 / LMS 注册选手 / 越南外援以及幻想欧美单词 ID（EN_HANDLES 不再混入 LPL 选手池）
  /* ------------------------------ 原创 ID 生成系统 ------------------------------
     真实历史选手 ID 只来自 rosters / intl-rosters / player-lore，绝不分配给虚构选手。
     虚构选手（替补、自由人、青训苗子、临时替补）由以下音节池按赛区风格合成原创 ID。
     -------------------------------------------------------------------------------- */
  let _realIdBlocklist = null;
  let _realIdBlocklistComplete = false;
  function realIdBlocklist() {
    const g = typeof globalThis !== 'undefined' ? globalThis : {};
    const complete = !!(g.RiftRosters && g.RiftIntlRosters && g.RiftPlayerLore);
    if (_realIdBlocklist && (_realIdBlocklistComplete || complete)) return _realIdBlocklist;
    _realIdBlocklistComplete = complete;
    const s = new Set();
    const add = (n) => { if (n) s.add(String(n).toLowerCase()); };
    (KR_LPL_NAMES || []).forEach(add);
    (TW_LPL_NAMES || []).forEach(add);
    (VN_LPL_NAMES || []).forEach(add);
    (STAR_ALT_HANDLES || []).forEach(add);
    const addHandles = (v) => {
      if (!v) return;
      if (typeof v === 'function') { const r = v(); if (r && r.forEach) r.forEach(add); }
      else if (v.forEach) v.forEach(add);
    };
    const rr = typeof globalThis !== 'undefined' ? globalThis.RiftRosters : null;
    if (rr) {
      addHandles(rr.allHandles);
      if (rr.rosters) Object.values(rr.rosters).forEach((byTeam) => Object.values(byTeam || {}).forEach((r) => Object.values(r || {}).forEach(add)));
    }
    const ir = typeof globalThis !== 'undefined' ? globalThis.RiftIntlRosters : null;
    if (ir) {
      addHandles(ir.allHandles);
      if (ir.data) Object.values(ir.data).forEach((e) => Object.values(e || {}).forEach(add));
    }
    const PL = typeof globalThis !== 'undefined' ? globalThis.RiftPlayerLore : null;
    if (PL && typeof PL.allKnownNames === 'function') PL.allKnownNames().forEach(add);
    _realIdBlocklist = s;
    return s;
  }

  const FIC_CN_PRE = [
    'Bai','Cang','Chu','Dong','En','Fei','Feng','Guang','Guo','Hai','Han','Hao','He','Hong','Hu','Hui','Jia','Jian','Jie','Jing','Jun','Kai','Ke','Ku','Lan','Lang','Lei','Li','Lin','Ling','Long','Lu','Luo','Man','Miao','Ming','Mo','Nan','Ning','Ou','Pan','Peng','Qi','Qian','Qing','Qiu','Ran','Ren','Rui','San','Shao','Shen','Shi','Shu','Si','Song','Su','Tao','Teng','Tian','Tie','Tong','Wan','Wen','Wu','Xi','Xiang','Xiao','Xin','Xuan','Ya','Yan','Yang','Ye','Yi','Yin','Ying','Yong','You','Yu','Yuan','Yue','Zeng','Zhan','Zhen','Zheng','Zhi','Zhong','Zhou','Zhu','Zhuo','Zou'
  ];
  const FIC_CN_SUF = [
    'An','Bei','Bo','Chen','Chu','Dong','Fan','Fei','Ge','Hao','Hang','He','Jian','Jie','Jing','Kai','Ke','Kun','Lan','Le','Lei','Li','Lin','Ling','Lu','Luo','Man','Ming','Mo','Nan','Ning','Nuo','Peng','Qian','Qing','Ran','Rui','Shan','Shi','Shu','Song','Sui','Tao','Tian','Tong','Wan','Wei','Wen','Wu','Xiao','Xing','Xin','Yan','Yang','Ye','Yi','Yin','Yong','Yuan','Ze','Zhe','Zhen','Zhi','Zhong','Zhuo'
  ];
  const FIC_KR_PRE = [
    'Baek','Bae','Byun','Chae','Choi','Do','Dong','Eun','Gang','Go','Han','Heo','Hwang','Hyun','Jae','Jang','Ji','Jin','Jung','Kang','Kim','Kwon','Lee','Lim','Min','Mo','Nam','Oh','Park','Ryu','Seo','Seung','Shin','Sol','Song','Sung','Tae','Yoon','Yun'
  ];
  const FIC_KR_SUF = [
    'Bin','Chan','Dae','Do','Eun','Haneul','Hwan','Hyuk','Hyun','Jae','Jin','Jinwoo','Jun','Kyo','Miru','Min','Nara','Rae','Seo','Seojun','Sori','Soon','Sung','Tae','Woo','Won','Yun'
  ];
  const FIC_VN_PRE = ['Anh','Bao','Duc','Gia','Hoang','Huy','Khanh','Minh','Nhat','Phuc','Quang','Thanh','Trung','Tuan','Vinh','Xuan'];
  const FIC_VN_SUF = ['Anh','Bao','Duc','Huy','Khanh','Lam','Minh','Nam','Nhat','Phuc','Quan','Thang','Trung','Vinh'];
  const _pickFic = (arr, rng) => arr[Math.floor((rng || Math.random)() * arr.length)];

  function makeFictionalHandle(rng, used, opts) {
    opts = opts || {};
    rng = rng || Math.random;
    used = used || new Set();
    const blocked = realIdBlocklist();
    const nat = opts.nat || 'CN';
    const pre = nat === 'KR' ? FIC_KR_PRE : nat === 'VN' ? FIC_VN_PRE : FIC_CN_PRE;
    const suf = nat === 'KR' ? FIC_KR_SUF : nat === 'VN' ? FIC_VN_SUF : FIC_CN_SUF;
    const usedLow = new Set();
    used.forEach((u) => { if (u) usedLow.add(String(u).toLowerCase()); });
    const ok = (n) => n.length >= 3 && n.length <= 12 && !usedLow.has(n.toLowerCase()) && !blocked.has(n.toLowerCase());
    const commit = (n) => { used.add(n); usedLow.add(n.toLowerCase()); return n; };
    for (let i = 0; i < 260; i++) {
      const style = rng();
      let name;
      if (style < 0.50) name = _pickFic(pre, rng) + _pickFic(suf, rng);
      else if (style < 0.68 && nat === 'CN') name = 'Xiao' + _pickFic(suf, rng);
      else if (style < 0.80 && nat === 'CN') name = 'A-' + _pickFic(suf, rng);
      else if (style < 0.92) name = _pickFic(pre, rng) + _pickFic(suf, rng) + (1 + Math.floor(rng() * 9));
      else name = _pickFic(suf, rng) + _pickFic(pre, rng);
      if (ok(name)) return commit(name);
    }
    // 兜底：合成音节 + 递增序号，绝不退回真实历史 ID
    const base = _pickFic(pre, rng) + _pickFic(suf, rng);
    let n = 1, out = `${base}${n}`;
    while (!ok(out)) { n++; out = `${base}${n}`; }
    return commit(out);
  }

  let _cnHandleYearCache = null;
  function cnHandleYearIndex() {
    if (_cnHandleYearCache) return _cnHandleYearCache;
    _cnHandleYearCache = {};
    const rr = typeof globalThis !== 'undefined' ? globalThis.RiftRosters : null;
    if (rr && rr.rosters) {
      Object.keys(rr.rosters).forEach((y) => {
        const yr = Number(y);
        Object.values(rr.rosters[y]).forEach((r) => {
          Object.values(r).forEach((n) => {
            if (!n || originForName(n) !== 'CN') return;
            const k = String(n).toLowerCase();
            (_cnHandleYearCache[k] = _cnHandleYearCache[k] || { name: String(n), years: [] }).years.push(yr);
          });
        });
      });
    }
    return _cnHandleYearCache;
  }
  function handlesForYear(year) {
    const idx = cnHandleYearIndex();
    const out = [];
    Object.keys(idx).forEach((k) => {
      const e = idx[k];
      // 只取在该年前后窗口内真实活跃过的本土 ID，避免 2013 自由市场出现 2025 才出道的新秀 ID 或明星别名
      if (STAR_ALT_HANDLES.indexOf(k) >= 0) return;
      if (e.years.some((yy) => yy >= year - 3 && yy <= year + 2)) out.push(e.name);
    });
    const blocked = realIdBlocklist();
    return out.concat(CN_HANDLE_FALLBACK.filter((n) => !blocked.has(String(n).toLowerCase())));
  }
  function eraLabel(year) {
    if (year <= 2015) return 'Early LPL';
    if (year <= 2018) return 'Rise of franchising';
    if (year <= 2021) return 'Golden era';
    if (year <= 2024) return 'Modern era';
    return 'New generation';
  }

  /* ------------------------------ 其他常量 ------------------------------ */
  // SEASON_WEEKS 为次级联赛与旧版 12 队存档的默认轮次；LPL 实际周数 = state.schedule.length（由 engine.getSeasonWeeks 统一读取）
  const SEASON_WEEKS = 22;
  const PLAYOFF_TEAMS = 6;
  const MAX_ROSTER = 10;
  const MIN_ROSTER = 5;
  const WEEKLY_SALARY_DIVISOR = SEASON_WEEKS;
  const TRANSFER_WINDOWS = [
    { from: 1, to: 4, name: '赛季初转会窗' },
    { from: 11, to: 13, name: '季中转会窗' }
  ];

  const DIFFICULTY_LABELS = {
    S: '豪门', A: '劲旅', B: '中坚', C: '黑马', D: '草根'
  };

  const FINISH_LABELS = {
    1: '总冠军', 2: '亚军', 3: '四强', 4: '季后赛', 5: '季后赛', 6: '季后赛', 7: '常规赛第7名', 8: '常规赛第8名', 9: '常规赛第9名', 10: '常规赛第10名', 11: '常规赛第11名', 12: '常规赛第12名',
    13: '常规赛第13名', 14: '常规赛第14名', 15: '常规赛第15名', 16: '常规赛第16名', 17: '常规赛第17名'
  };

  const TARGET_FINISH_LABELS = {
    1: '夺得总冠军', 2: '打进总决赛', 3: '晋级四强', 4: '进入季后赛'
  };

  /* ------------------------------ 实时战术地图 ------------------------------ */
  // 归一化坐标：x 向右、y 向下。蓝方基地左下，红方基地右上，河道为对角线。
  const MAP_ZONES = {
    baseA:  { x: 0.09, y: 0.91, name: '蓝色方基地' },
    baseB:  { x: 0.91, y: 0.09, name: '红色方基地' },
    top:    { x: 0.14, y: 0.28, name: '上路' },
    mid:    { x: 0.50, y: 0.50, name: '中路' },
    bot:    { x: 0.86, y: 0.74, name: '下路' },
    baron:  { x: 0.33, y: 0.31, name: '大龙坑' },
    dragon: { x: 0.67, y: 0.69, name: '小龙坑' },
    jglA:   { x: 0.25, y: 0.70, name: '蓝色方野区' },
    jglB:   { x: 0.75, y: 0.30, name: '红色方野区' }
  };

  /* ------------------------------ 临场指挥指令 ------------------------------ */
  // power 注入单局 latent strength（与原 gameNoise=16 同量纲），gold 影响后续经济曲线，risk 为失手反噬概率。
  const LIVE_COMMANDS = [
    { id: 'gankBot',   name: '打野包下',   glyph: '抓', zone: 'bot',    power: 2.6, gold: 380, risk: 0.28, desc: '中野联动下路强开，抢节奏但也容易被反蹲。' },
    { id: 'swapLanes', name: '换线避战',   glyph: '换', zone: 'top',    power: 1.4, gold: 220, risk: 0.14, desc: '避开对手强势对线，稳住发育再找机会。' },
    { id: 'forceBaron',name: '果断开大龙', glyph: '龙', zone: 'baron',  power: 3.4, gold: 620, risk: 0.42, desc: '赌一波大龙，成功直接奠定胜势，失手可能被一波。' },
    { id: 'dragonStack',name:'控龙攒魂',   glyph: '魂', zone: 'dragon', power: 1.8, gold: 260, risk: 0.18, desc: '稳稳控下小龙，把胜利押到后期团战。' },
    { id: 'teamfight', name: '抱团强开',   glyph: '团', zone: 'mid',    power: 2.8, gold: 340, risk: 0.34, desc: '五人集结中路正面开团，考验团战与默契。' },
    { id: 'splitPush', name: '四一分推',   glyph: '推', zone: 'top',    power: 2.0, gold: 300, risk: 0.30, desc: '单人带线牵制，四人控图运营，风险与收益并存。' },
    { id: 'vision',    name: '布控视野',   glyph: '眼', zone: 'jglA',   power: 1.2, gold: 140, risk: 0.10, desc: '铺开野区视野，降低被抓与资源被偷的概率。' },
    { id: 'slowDown',  name: '拖后期运营', glyph: '稳', zone: 'baseA',  power: 1.6, gold: 180, risk: 0.22, desc: '主动放缓节奏，把胜负交给后期决策与稳定性。' }
  ];
  const LIVE_COMMAND_LIMIT = 2; // 每局可用指挥点

  // 1.1.1 商业赞助合同：按俱乐部声望解锁，成绩条款未达标时扣减当周赞助
  const SPONSORS = [
    { id: 'none', name: '无商业赞助', tier: 0, weekly: 0, reqRep: 0, clause: null, desc: '仅依靠联盟分红运转，无额外商业收入与考核。' },
    { id: 'peripheral', name: '外设品牌', tier: 1, weekly: 16, reqRep: 0, clause: null, desc: '小额稳定赞助，不设成绩条款。' },
    { id: 'energy', name: '能量饮料', tier: 2, weekly: 34, reqRep: 3.5, clause: { type: 'wins', value: 8, penalty: 0.25, label: '赛季胜场 ≥ 8' }, desc: '赛季胜场不足 8 场时，周赞助扣减 25%。' },
    { id: 'tech', name: '科技大厂', tier: 3, weekly: 62, reqRep: 4.2, clause: { type: 'playoffs', value: 1, penalty: 0.35, label: '打进季后赛' }, desc: '未能打进季后赛时，周赞助扣减 35%。' },
    { id: 'global', name: '全球汽车品牌', tier: 4, weekly: 96, reqRep: 4.8, clause: { type: 'top4', value: 1, penalty: 0.45, label: '联赛四强' }, desc: '未进入四强时，周赞助扣减 45%。' }
  ];

  // 每周社媒运营：一次一周，影响粉丝、董事会、赞助商满意度与选手士气
  const SOCIAL_ACTIONS = [
    { id: 'hype', name: '造势预热', glyph: '势', cost: 0, fan: 3.2, board: 0.4, sponsor: 1.5, morale: 0.8, desc: '发布赛前物料与选手高光，拉动粉丝增长，效果随连发递减。' },
    { id: 'respond', name: '回应质疑', glyph: '应', cost: 0, fan: 1.2, board: 1.8, sponsor: 2.0, morale: 1.4, desc: '主动沟通战绩与调整方向，稳定舆论与更衣室情绪。' },
    { id: 'youth', name: '聚焦青训', glyph: '青', cost: 0, fan: 1.6, board: 1.0, sponsor: 0.8, morale: 1.8, desc: '展示梯队与青训成果，提升年轻选手归属感与长期口碑。' },
    { id: 'quiet', name: '低调备战', glyph: '静', cost: 0, fan: -0.4, board: 0.9, sponsor: 0.2, morale: 1.0, desc: '减少场外噪音，专注训练，粉丝增长略缓但状态稳定。' }
  ];

  // 1.1.1 选手诉求触发与薪资帽系数
  const SALARY_CAP_FACTOR = 1.15; // 薪资帽 = (联盟分红 + 周边 + 赞助) × 赛季周数 × 系数
  const SALARY_CAP_WARN = 0.92;   // 超过 92% 预警，超帽每周扣董事会信心

  /* ------------------------------ v1.2 赛制声明式配置 ------------------------------ */
  // 仅收录公开赛制结构，不含赛果，不剧透；全部年份 verified:false，核实后再逐条置 true。
  // formatForYear 命中未核实条目时统一回退 legacy6（逐字段等同 1.1.x 六强单败规则）。
  const PLAYOFF_FORMAT_FALLBACKS = {
    legacy6: {
      id: 'legacy6', split: '春季/夏季', rounds: '六强单败', seeds: 6, bo: [3, 3, 5],
      qfPairs: [[4, 5], [3, 6]], sfSource: [[0], [1]], sfHomeSeeds: [1, 2],
      finalSource: [[0], [1]], qualifier: null, qualifierBestOf: null,
      verified: false, fallback: true, note: '1.1.x 通用六强单败规则（默认回退，赛制待考）'
    }
  };
  const PLAYOFF_FORMATS = {
    2013: { id: 'std8', split: '春季/夏季', rounds: '八强单败（浓缩推演）', seeds: 8, bo: [3, 3, 5],
      qfPairs: [[4, 5], [3, 6], [2, 7], [1, 8]], sfSource: [[0, 1], [2, 3]], sfHomeSeeds: [1, 2],
      finalSource: [[0], [1]], qualifier: null, qualifierBestOf: null,
      verified: false, note: '真实赛制（史实层 RiftHistoryLore）：2013 春/夏常规赛前 4 进季后赛、单败淘汰，决赛 3:1 / 3:2；本配置三轮 QF 为浓缩推演，非真实赛制' },
    2015: { id: 'std8', split: '春季', rounds: '八队 BO5 单败（春季赛制）', seeds: 8, bo: [5, 5, 5],
      qfPairs: [[4, 5], [3, 6], [2, 7], [1, 8]], sfSource: [[0, 1], [2, 3]], sfHomeSeeds: [1, 2],
      finalSource: [[0], [1]], qualifier: 'gauntlet', qualifierBestOf: 5,
      verified: true, note: '2015 春季 8 队 BO5 单败三轮（QF4/SF2/Final1）已双源核实；qfPairs/sfHomeSeeds 属引擎推演映射，不计史实核验。真实赛制中 2015 夏季为 8 队 BO5 冒泡+单败，不在本三轮模板内；完整史实档案见 RiftHistoryLore' },
    2018: { id: 'de6_condensed', split: '春季/夏季', rounds: '六强双败（浓缩推演）', seeds: 6, bo: [3, 3, 5],
      qfPairs: [[4, 5], [3, 6]], sfSource: [[0], [1]], sfHomeSeeds: [1, 2],
      finalSource: [[0], [1]], qualifier: 'gauntlet', qualifierBestOf: 5,
      verified: false, note: '真实赛制（史实层 RiftHistoryLore）：2018 为 14 队东/西部常规赛、季后赛 8 队 BO5 冒泡 + 单败共 4 轮；本配置六强双败仅为三轮浓缩推演，禁止标为真实赛制' },
    2023: { id: 'std6', split: '春季/夏季', rounds: '六强单败（浓缩推演）', seeds: 6, bo: [3, 3, 5],
      qfPairs: [[4, 5], [3, 6]], sfSource: [[0], [1]], sfHomeSeeds: [1, 2],
      finalSource: [[0], [1]], qualifier: 'regional', qualifierBestOf: 5,
      verified: false, note: '真实赛制（史实层 RiftHistoryLore）：2023 春/夏均为前 10、BO5 冒泡 + 四强双败；本配置 std6 与史实相反，禁止启用' },
    2025: { id: 'split', split: '第一/二/三赛段', rounds: '赛段季后赛 + 年度总决赛（浓缩推演）', seeds: 6, bo: [3, 3, 5],
      qfPairs: [[4, 5], [3, 6]], sfSource: [[0], [1]], sfHomeSeeds: [1, 2],
      finalSource: [[0], [1]], qualifier: 'points', qualifierBestOf: 5,
      verified: false, note: '真实赛制（史实层 RiftHistoryLore）：2025 全年一赛季三赛段、16 队双边无畏征召，每赛段均为 8 队双败 BO5；三轮单败映射仅作浓缩推演，非真实赛制' },
    2026: { id: 'split', split: '第一/二/三赛段', rounds: '赛段季后赛 + 年度总决赛（浓缩推演）', seeds: 6, bo: [3, 3, 5],
      qfPairs: [[4, 5], [3, 6]], sfSource: [[0], [1]], sfHomeSeeds: [1, 2],
      finalSource: [[0], [1]], qualifier: 'points', qualifierBestOf: 5,
      verified: false, note: '真实赛制（史实层 RiftHistoryLore）：2026 三赛段 14/14/12 队、全程双边无畏征召、8 队双败 BO5 与三赛段积分决定 Worlds 资格；三轮单败映射仅作浓缩推演' }
};
  /* ------------------------------ v1.2 商务与周边配置 ------------------------------ */
  // 谈判品牌分层：由 negotiateSponsor 按声望/粉丝/赛季年份解锁（单轮展示最多 3 个）
  const SPONSOR_BRAND_TIERS = [
    { id: 'peripheral', name: '外设品牌', tier: 1, baseWeekly: 18, reqRep: 0, minFanbase: 0, minSeason: 1,
      tone: '稳健', desc: '节奏平缓、考核宽松，适合重建期稳步积累商业信誉。' },
    { id: 'energy', name: '能量饮料', tier: 2, baseWeekly: 36, reqRep: 3.5, minFanbase: 30, minSeason: 1,
      tone: '活力', desc: '看重联赛胜场与粉丝活跃度，周薪中等。' },
    { id: 'tech', name: '科技大厂', tier: 3, baseWeekly: 64, reqRep: 4.2, minFanbase: 45, minSeason: 2,
      tone: '竞速', desc: '要求打进季后赛，预算充裕但考核严格。' },
    { id: 'global', name: '全球汽车品牌', tier: 4, baseWeekly: 98, reqRep: 4.8, minFanbase: 60, minSeason: 3,
      tone: '高端', desc: '只与联赛豪门合作，条款苛刻但周薪顶尖。' }
  ];

  // 成绩条款模板：由条款强度滑块与品牌档位共同决定
  const SPONSOR_CLAUSES = [
    { type: 'wins', label: '赛季胜场 ≥ 8', value: 8, penalty: 0.25, desc: '赛季胜场不足 8 场时按比例扣减周赞助。' },
    { type: 'playoffs', label: '打进季后赛', value: 1, penalty: 0.30, desc: '未晋级季后赛时按比例扣减周赞助。' },
    { type: 'top4', label: '联赛四强', value: 1, penalty: 0.35, desc: '未进入四强时按比例扣减周赞助。' },
    { type: 'final', label: '打进总决赛', value: 1, penalty: 0.38, desc: '未打进总决赛时按比例扣减周赞助。' },
    { type: 'champion', label: '夺得总冠军', value: 1, penalty: 0.45, desc: '未夺冠时按比例扣减周赞助。' },
    { type: 'fanbase', label: '粉丝热度 ≥ 60', value: 60, penalty: 0.20, desc: '赛季末粉丝热度不足时按比例扣减周赞助。' }
  ];

  // 周边商品线：每赛季最多同时运营 2 条，一次性企划费仅赛季内首次扣除
  const MERCH_LINES = [
    { lineId: 'jersey', name: '主客场队服', weeklyBase: 4, investedCost: 40,
      desc: '经典队服与基础零售，启动成本低，提供稳定周边收入。' },
    { lineId: 'collab', name: '品牌联名款', weeklyBase: 6, investedCost: 65,
      desc: '联名限定与潮流单品，扩大年轻受众覆盖。' },
    { lineId: 'cheer', name: '主场应援套装', weeklyBase: 8, investedCost: 90,
      desc: '应援物与主场限定礼盒，单周产出最高、投入也最大。' }
  ];

  const SPONSOR_STRATEGIES = [
    { id: 'safe', name: '保底长约', weeklyMul: 0.92, buyoutMul: 1.3, penaltyMul: 1.0, years: 2, revShare: 0,
      desc: '两年长约与更高违约金，换取稳定现金流与宽松条款。' },
    { id: 'gamble', name: '成绩对赌', weeklyMul: 1.18, buyoutMul: 1.0, penaltyMul: 1.4, years: 1, revShare: 0,
      desc: '周薪上浮 18%，但成绩条款未达标时扣减更重。' },
    { id: 'revenue', name: '流量分成', weeklyMul: 0.95, buyoutMul: 1.0, penaltyMul: 1.0, years: 1, revShare: 0.03, revCap: 20,
      desc: '基础周薪略低，额外按周边收入分成 3%（上限 20 万/周）。' }
  ];

  /* ------------------------------ v1.2 采访 / 暂停 / 成就 ------------------------------ */
  const INTERVIEW_CHOICES = [
    { id: 'shield', name: '揽责护队员', desc: '把失利责任扛在教练组身上，稳住更衣室与粉丝情绪。',
      sentiment: 6, fan: 1.5, board: -0.8, morale: 4, news: '【舆论发酵】赛后发布会主教练主动揽责，队员与粉丝评价回暖。' },
    { id: 'vow', name: '力挺首发立军令状', desc: '公开表态信任首发五人并立下阶段目标，舆论热度上升但压力同步增加。',
      sentiment: 10, fan: 3.2, board: 1.4, morale: 2, news: '【舆论发酵】主教练力挺首发并立下军令状，话题度迅速攀升。' },
    { id: 'review', name: '低调复盘', desc: '只谈战术调整与训练安排，减少场外噪音，董事会观感更稳。',
      sentiment: 2, fan: -0.5, board: 1.8, morale: 1, news: '【舆论发酵】主教练低调复盘比赛，咎责声浪趋于平缓。' }
  ];

  const TACTICAL_PAUSE_OPTIONS = [
    { id: 'resources', name: '换资源重心', desc: '把兵线与野区资源倾斜给优势路，稳住经济曲线。', phase: 0.45, gold: 260 },
    { id: 'tempo', name: '换节奏', desc: '由抱团推进切换为分带牵制，打乱对手布防。', phase: 0.55, gold: 140 },
    { id: 'focus', name: '换集火目标', desc: '重新指定团战第一集火点，针对对手核心输出。', phase: 0.50, gold: 180 }
  ];

  const V12_ACHIEVEMENTS = [
    { id: 'comebackReverse', name: '让二追三', desc: '在 Bo5 0:2 落后时逆转赢下系列赛。',
      check: (s) => (s.matchReports && Object.values(s.matchReports).some((r) => r && r.reverseSweep)) },
    { id: 'homeRoar', name: '满场山呼', desc: '主场气势达到 85 以上时赢下系列赛。',
      check: (s) => (s.matchReports && Object.values(s.matchReports).some((r) => r && r.homeCrowdRoar)) }
  ];

  const DATA = {
    ROLES, ROLE_META, ROLE_WEIGHTS, ATTR_META, TIER_BY_OVR, TEAMS, STYLES, TEMPOS, FOCUSES,
    TRAINING_PLANS, INTENSITIES, FACILITIES, TRAITS, TRAIT_POOL, CHAMPIONS,
    CN_PREFIX, CN_SUFFIX, EN_HANDLES, SEASON_WEEKS, PLAYOFF_TEAMS, MAX_ROSTER, MIN_ROSTER,
    WEEKLY_SALARY_DIVISOR, TRANSFER_WINDOWS, DIFFICULTY_LABELS, FINISH_LABELS, TARGET_FINISH_LABELS,
    GAME_MODES, LEAGUES, SECONDARY_TEAMS, CUSTOM_TEAM, leagueForYear, customClubAllowed,
    DIFFICULTIES, KR_HANDLES, KR_LPL_NAMES, TW_LPL_NAMES, VN_LPL_NAMES, LPL_LOCAL_STATUS_FROM, originForName, ACHIEVEMENTS,
    ACADEMY_TIERS, ACADEMY_COACHES, ACADEMY_FOCUS, ACADEMY_BUDGETS, ACADEMY_SCOUTING, YOUTH, YOUTH_PROGRAMS, YOUTH_LDL, GROWTH_PACE, THIRD_TEAM,
    MAP_ZONES, LIVE_COMMANDS, LIVE_COMMAND_LIMIT,
    SPONSORS, SOCIAL_ACTIONS, SALARY_CAP_FACTOR, SALARY_CAP_WARN, RETIRE_POST_CAREERS,
    PLAYOFF_FORMATS, PLAYOFF_FORMAT_FALLBACKS, SPONSOR_BRAND_TIERS, SPONSOR_CLAUSES,
    MERCH_LINES, SPONSOR_STRATEGIES, INTERVIEW_CHOICES, TACTICAL_PAUSE_OPTIONS, V12_ACHIEVEMENTS,
    YEAR_MIN, YEAR_MAX, YEAR_LIST, LEAGUE_SIZE, DEFAULT_START_YEAR, CLUB_LINEAGE, LPL_SEASON_CLUB_IDS, SEASON_TEAM_POWER, SEASON_STAR_ROLES,
    EXPANSION_CITIES, EXPANSION_WORDS, EXPANSION_COLORS, handlesForYear, CN_HANDLE_FALLBACK, eraLabel,
    realIdBlocklist, makeFictionalHandle,
    clubAtYear, leaguePoolForYear, leagueTeamCountForYear, expansionClubsForYear
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = DATA;
  global.RD = DATA;
})(typeof window !== 'undefined' ? window : globalThis);
