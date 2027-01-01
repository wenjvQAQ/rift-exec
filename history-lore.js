/* ==========================================================================
   RIFT EXEC · LPL 历史档案馆静态数据（history-lore.js）
   零依赖 IIFE：仅挂 global.RiftHistoryLore，可选读取 global.RD 做俱乐部名映射。
   史实口径（v12-facts.md 双源核对清单，58 条来源）：
     - 史实层记录真实赛制文本、真实决赛比分、FMVP、冠军教练，字段级 verified。
     - 冲突或单源字段一律 null → 「待考」，绝不臆造。
     - 与 data.js PLAYOFF_FORMATS（游戏内三轮浓缩推演层）严格分离。
   所有查询接口统一按 beforeYear 严格过滤（year < beforeYear），杜绝剧透。
   ========================================================================== */
(function (global) {
  'use strict';

  const UNVERIFIED = '待考';

  /* ========================================================================
     史实层数据区（来源：gui-refactor/v12-facts.md，字段级双源核验）
     ------------------------------------------------------------------------
     【待考字段红线，严禁回填】
       1. 2013–2016 全部 8 个赛段 FMVP（2016 存在 MLXG/Meiko vs 无官方 FMVP 冲突）。
       2. 16 个赛段冠军主教练：2013春/夏、2014春/夏、2015春/夏（2015夏 LGD 白色月牙/Homme 冲突）、
          2016春/夏、2017夏、2018春/夏、2019春（iG Kim/Karam 冲突）、2019夏、2020夏、2021春/夏。
       3. awards.firstTeam / awards.rookie 未双源确认，一律 [] / null。
       4. 2013 季后赛各轮 BO 细节口径冲突，仅写「单败淘汰、决赛打满五局」。
     ======================================================================== */

  // 全部年份真实赛制档案描述（v12-facts.md §1，verified:true；与三轮浓缩推演层分离）
  const LORE_FORMATS = {
    2013: '春季/夏季两季；常规赛 BO1 循环，积分前 4 进季后赛；季后赛单败淘汰（半决赛与决赛，无八强；决赛打满五局，各轮 BO 细节待考）。',
    2014: '春季常规赛 BO2 循环、前 4 进季后赛 BO5 单败；夏季 LPL 首次在季后赛采用 BO5 双败（胜者组胜者决赛带 1 分优势），并首次引入 LSPL 升降级赛。',
    2015: '常规赛扩至 12 队 BO2 循环、前 8 进季后赛；春季 8 队 BO5 单败（三轮 QF4/SF2/Final1）；夏季 8 队 BO5 冒泡淘汰 + 冒泡定位 + 半决赛/决赛。',
    2016: '常规赛首次分 A/B 两组 BO3 循环、各组前 4 共 8 队进季后赛；全程 BO5；A3vB4、B3vA4 冒泡首轮且 A3/B3 带 1:0 小分，A1/B1 轮空直接进半决赛（共 4 轮）。',
    2017: '沿用 12 队两组 BO3、每组前 4 共 8 队；季后赛 BO5 冒泡 + 单败；夏季赛起取消升降级、改为 14 队与主客场制。',
    2018: '14 队东/西部常规赛，季后赛 8 队 BO5 冒泡 + 单败（共 4 轮）。',
    2019: '常规赛 14 队 BO3 单循环、前 8 进季后赛；8 队 BO5 冒泡 + 单败（共 4 轮）。',
    2020: '常规赛 BO3 单循环、前 8；8 队 BO5 冒泡 + 单败（共 4 轮）；S 赛资格赛扩至 2 个名额。',
    2021: '常规赛 BO3 单循环、前 10 进季后赛；BO5 冒泡 + 四强双败（春、夏同）。',
    2022: '沿用 2021：前 10、BO5 冒泡 + 四强双败（春季线上、夏季无观众虚拟演播）。',
    2023: '春季、夏季均为前 10、BO5 冒泡 + 四强双败。',
    2024: '春季前 10、BO5 冒泡 + 双败；夏季定组赛（无畏征召、分组双循环 BO3）→ 组内赛 → 抢位赛 → 10 队 BO5 冒泡 + 双败。',
    2025: '全年合并为一赛季、取消春夏，改三赛段、16 队、全程双边无畏征召；第一/二/三赛段均为 8 队双败 BO5，第三赛段决出年度总冠军，世界赛名额由冠军 + 全年积分 + 资格赛决定。',
    2026: '全年一赛季三赛段（14/14/12 队）、全程双边无畏征召；各赛段经组内赛与骑士之路后进入 8 队双败 BO5；第三赛段冠军即年度总冠军与 Worlds 一号种子，其余按三赛段积分与资格赛决出。'
  };

  // 30 条赛段决赛（v12-facts.md §2）；champ/runner 沿用 player-lore.js 俱乐部代码，score/fmvp/coach 逐字段双源核验
  const LORE_FINALS = [
    { year: 2013, split: '春季', champ: 'NJL', runner: 'PE', score: '3:1', fmvp: null, coach: null },
    { year: 2013, split: '夏季', champ: 'PE', runner: 'NJL', score: '3:2', fmvp: null, coach: null },
    { year: 2014, split: '春季', champ: 'WHY', runner: 'XAC', score: '3:0', fmvp: null, coach: null },
    { year: 2014, split: '夏季', champ: 'WHY', runner: 'NJL', score: '3:0', fmvp: null, coach: null },
    { year: 2015, split: '春季', champ: 'WHY', runner: 'LGD', score: '3:2', fmvp: null, coach: null },
    { year: 2015, split: '夏季', champ: 'LGD', runner: 'QG', score: '3:2', fmvp: null, coach: null },
    { year: 2016, split: '春季', champ: 'GZH', runner: 'WHY', score: '3:1', fmvp: null, coach: null },
    { year: 2016, split: '夏季', champ: 'WHY', runner: 'GZH', score: '3:0', fmvp: null, coach: null },
    { year: 2017, split: '春季', champ: 'QDH', runner: 'GZH', score: '3:0', fmvp: 'Condi', coach: 'Homme（尹成荣，韩国）' },
    { year: 2017, split: '夏季', champ: 'WHY', runner: 'GZH', score: '3:2', fmvp: 'Scout', coach: null },
    { year: 2018, split: '春季', champ: 'GZH', runner: 'WHY', score: '3:1', fmvp: 'Uzi', coach: null },
    { year: 2018, split: '夏季', champ: 'GZH', runner: 'XAC', score: '3:2', fmvp: 'Uzi', coach: null },
    { year: 2019, split: '春季', champ: 'XAC', runner: 'SHC', score: '3:0', fmvp: 'TheShy', coach: null },
    { year: 2019, split: '夏季', champ: 'CSX', runner: 'GZH', score: '3:1', fmvp: 'Crisp', coach: null },
    { year: 2020, split: '春季', champ: 'SHC', runner: 'SZB', score: '3:2', fmvp: 'LvMao', coach: 'Homme（尹成荣，韩国）' },
    { year: 2020, split: '夏季', champ: 'SZB', runner: 'SHC', score: '3:2', fmvp: 'Knight', coach: null },
    { year: 2021, split: '春季', champ: 'GZH', runner: 'CSX', score: '3:1', fmvp: 'GALA', coach: null },
    { year: 2021, split: '夏季', champ: 'WHY', runner: 'CSX', score: '3:1', fmvp: 'Scout', coach: null },
    { year: 2022, split: '春季', champ: 'GZH', runner: 'SZB', score: '3:2', fmvp: 'Bin', coach: 'Tabe（王柏勤，中国香港）' },
    { year: 2022, split: '夏季', champ: 'SHC', runner: 'SZB', score: '3:2', fmvp: 'Yagao', coach: 'Homme（尹成荣，韩国）' },
    { year: 2023, split: '春季', champ: 'SHC', runner: 'BJD', score: '3:1', fmvp: 'Ruler', coach: 'Homme（尹成荣，韩国）' },
    { year: 2023, split: '夏季', champ: 'SHC', runner: 'CDR', score: '3:2', fmvp: 'Knight', coach: 'Homme（尹成荣，韩国）' },
    { year: 2024, split: '春季', champ: 'BJD', runner: 'SZB', score: '3:1', fmvp: 'Elk', coach: 'BigWei（傅千威，中国台湾）' },
    { year: 2024, split: '夏季', champ: 'BJD', runner: 'HZX', score: '3:0', fmvp: 'Knight', coach: 'BigWei（傅千威，中国台湾）' },
    { year: 2025, split: '第一赛段', champ: 'SZB', runner: 'XME', score: '3:1', fmvp: 'JackeyLove', coach: 'Homme（尹成荣，韩国）' },
    { year: 2025, split: '第二赛段', champ: 'XME', runner: 'BJD', score: '3:1', fmvp: 'Tarzan', coach: 'Tabe（王柏勤，中国香港）' },
    { year: 2025, split: '第三赛段 / 年度总决赛', champ: 'BJD', runner: 'SZB', score: '3:2', fmvp: 'Knight', coach: 'BigWei（傅千威，中国台湾）' },
    { year: 2026, split: '第一赛段', champ: 'BJD', runner: 'SHC', score: '3:1', fmvp: 'Bin', coach: 'Daeny（韩国）' },
    { year: 2026, split: '第二赛段', champ: 'BJD', runner: 'SZB', score: '3:0', fmvp: 'Knight', coach: 'Daeny（韩国）' },
    { year: 2026, split: '第三赛段 / 年度总决赛', champ: 'XME', runner: 'BJD', score: '3:1', fmvp: 'Tarzan', coach: 'BigWei（傅千威，中国台湾）' }
  ];

  // 常规赛年度 MVP（v12-facts.md §3.1，双源 [S02][S57]）；最佳阵容一阵 / 最佳新秀未核实，留空
  const LORE_MVP = {
    2014: 'Uzi', 2015: 'Clearlove', 2016: 'Deft', 2017: 'Xiaohu', 2018: 'Rookie',
    2019: 'Doinb', 2020: 'SofM', 2021: 'Scout', 2022: '369', 2023: 'Knight',
    2024: 'Knight', 2025: 'Tarzan', 2026: 'Knight'
  };

  /* ------------------------------ 内部构造与来源表 ------------------------------ */
  const SOURCES = {};
  const FINALS_BY_YEAR = {};
  LORE_FINALS.forEach(function (f) {
    const y = Number(f.year);
    const key = f.split.indexOf('第一') >= 0 ? 's1' : f.split.indexOf('第二') >= 0 ? 's2'
      : f.split.indexOf('第三') >= 0 ? 's3' : f.split === '春季' ? 'spring' : 'summer';
    f.key = key;
    (FINALS_BY_YEAR[y] || (FINALS_BY_YEAR[y] = [])).push(f);
    const src = SOURCES[y] || (SOURCES[y] = {});
    src['format'] = 'v12-facts.md §1（双源核实）';
    src[key + '.final.champ'] = 'player-lore.js LPL_CHAMPS / v12-facts.md §2（双源核实）';
    src[key + '.final.runner'] = 'v12-facts.md §2（双源核实）';
    src[key + '.final.score'] = 'v12-facts.md §2（双源核实）';
    if (f.fmvp) src[key + '.final.fmvp'] = 'v12-facts.md §2 / §3.1（双源核实）';
    if (f.coach) src[key + '.final.coach'] = 'v12-facts.md §2 / §3.1（双源核实）';
  });
  Object.keys(LORE_FORMATS).forEach(function (ys) {
    const src = SOURCES[Number(ys)] || (SOURCES[Number(ys)] = {});
    src['format'] = 'v12-facts.md §1（双源核实）';
  });
  Object.keys(LORE_MVP).forEach(function (ys) {
    const src = SOURCES[Number(ys)] || (SOURCES[Number(ys)] = {});
    src['awards.mvp'] = 'v12-facts.md §3.1 [S02][S57]（双源核实）';
  });

  const YEARS = Object.keys(LORE_FORMATS).map(Number).sort(function (a, b) { return a - b; });

  function num(v, fallback) {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }
  function before(v) {
    return v == null ? Infinity : num(v, Infinity);
  }
  function clubName(code) {
    const RD = global.RD;
    if (RD && RD.CLUB_LINEAGE) {
      const c = RD.CLUB_LINEAGE.find(function (x) { return x.id === code || x.code === code; });
      if (c) return c.name || code;
    }
    if (RD && RD.TEAM_MAP && RD.TEAM_MAP[code]) return RD.TEAM_MAP[code].name || code;
    return code;
  }
  function makeHistoryYear(year) {
    const finals = FINALS_BY_YEAR[year] || [];
    return {
      year: year,
      format: LORE_FORMATS[year] || null,
      splits: finals.map(function (f) {
        return {
          split: f.split,
          bracket: [],
          final: {
            champ: f.champ || null, champName: f.champ ? clubName(f.champ) : null,
            runner: f.runner || null, runnerName: f.runner ? clubName(f.runner) : null,
            score: f.score || null, fmvp: f.fmvp || null, coach: f.coach || null
          }
        };
      }),
      awards: { mvp: LORE_MVP[year] || null, firstTeam: [], rookie: null, fmvp: finals.length ? (finals[finals.length - 1].fmvp || null) : null },
      coaches: finals.filter(function (f) { return !!f.coach; }).map(function (f) {
        return { code: f.champ, name: f.coach, from: year, to: year, split: f.split };
      }),
      sources: Object.assign({}, SOURCES[year] || {})
    };
  }

  /* ------------------------------ 公开 API ------------------------------ */
  function byYear(year) {
    const y = num(year, NaN);
    if (!Number.isFinite(y) || !LORE_FORMATS[y]) return null;
    return makeHistoryYear(y);
  }

  function formats(beforeYear) {
    const lim = before(beforeYear);
    return YEARS.filter(function (y) { return y < lim; }).map(function (y) {
      return { year: y, format: LORE_FORMATS[y] || null };
    });
  }

  function playoffs(beforeYear) {
    const lim = before(beforeYear);
    const out = [];
    YEARS.filter(function (y) { return y < lim; }).forEach(function (y) {
      makeHistoryYear(y).splits.forEach(function (sp) {
        out.push({ year: y, split: sp.split, bracket: sp.bracket, final: Object.assign({}, sp.final) });
      });
    });
    return out;
  }

  function coaches(clubCode, beforeYear) {
    const lim = before(beforeYear);
    const out = [];
    YEARS.filter(function (y) { return y < lim; }).forEach(function (y) {
      makeHistoryYear(y).coaches.forEach(function (c) {
        if (!clubCode || c.code === clubCode) out.push(c);
      });
    });
    return out;
  }

  function awards(beforeYear) {
    const lim = before(beforeYear);
    return YEARS.filter(function (y) { return y < lim; }).map(function (y) {
      const a = makeHistoryYear(y).awards;
      return { year: y, mvp: a.mvp, firstTeam: a.firstTeam, rookie: a.rookie, fmvp: a.fmvp };
    });
  }

  function verified(year, field) {
    const y = num(year, NaN);
    const src = SOURCES[y];
    if (!src) return false;
    if (field == null) return Object.keys(src).length > 0;
    return Object.prototype.hasOwnProperty.call(src, String(field));
  }

  function loreText(value) {
    if (value === null || value === undefined || value === '') return UNVERIFIED;
    return String(value);
  }

  // 供 modals.js mergedHonors 追加真实荣誉徽章；去重键沿用 year + title
  function awardBadges(name, beforeYear) {
    if (!name) return [];
    const key = String(name).toLowerCase();
    const lim = before(beforeYear);
    const out = [];
    playoffs(lim).forEach(function (p) {
      if (p.final && p.final.fmvp && String(p.final.fmvp).toLowerCase() === key) {
        out.push({ year: p.year, type: 'award', title: `${p.split} FMVP`, team: p.final.champName || p.final.champ });
      }
    });
    awards(lim).forEach(function (a) {
      if (a.mvp && String(a.mvp).toLowerCase() === key) {
        out.push({ year: a.year, type: 'award', title: '常规赛 MVP', team: UNVERIFIED });
      }
    });
    return out;
  }

  global.RiftHistoryLore = {
    version: 2,
    UNVERIFIED: UNVERIFIED,
    byYear: byYear,
    formats: formats,
    playoffs: playoffs,
    coaches: coaches,
    awards: awards,
    verified: verified,
    loreText: loreText,
    awardBadges: awardBadges
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = global.RiftHistoryLore;
})(typeof window !== 'undefined' ? window : globalThis);
