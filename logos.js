/* 队标资源索引：与 data.js CLUB_LINEAGE 的官方名称 / 历史别名一一对应
 * 来源：Leaguepedia (lol.fandom.com / static.wikia.nocookie.net)
 * hd  = 方形主队标（WebP，261–5000px，用于俱乐部详情 / 国际赛展示）
 * std = 60×25 横版小标（用于赛程行 / 卡片等紧凑场景，缺失时回退 hd）
 * 均为本地文件，file:// 直接打开即可离线显示，无外部依赖。
 */
(function (global) {
  'use strict';

  const ENTRIES = {
    'Invictus Gaming':    { code: 'IG',  hd: 'logos/IG-hd.webp',  std: 'logos/IG.png' },
    'Oh My God':          { code: 'OMG', hd: 'logos/OMG-hd.webp', std: 'logos/OMG.png',
      eras: [{ from: 2013, to: 2022, hd: 'logos/OMG-2022-hd.webp' }, { from: 2023, to: null, hd: 'logos/OMG-hd.webp' }] },
    'Team WE':            { code: 'WE',  hd: 'logos/WE-hd.webp',  std: 'logos/WE.png' },
    'Royal Never Give Up':{ code: 'RNG', hd: 'logos/RNG-hd.webp', std: 'logos/RNG.png' },
    'Royal Club':         { code: 'RYL', hd: 'logos/SHR-hd.webp' },
    'Star Horn Royal Club': { code: 'SHR', hd: 'logos/SHR-hd.webp' },
    'LGD Gaming':         { code: 'LGD', hd: 'logos/LGD-hd.webp', std: 'logos/LGD.png',
      eras: [{ from: 2013, to: 2020, hd: 'logos/LGD-2020-hd.webp' }, { from: 2021, to: null, hd: 'logos/LGD-hd.webp' }] },
    'Positive Energy':    { code: 'PE',  hd: 'logos/PE-hd.webp' },
    'Energy Pacemaker':   { code: 'EP',  hd: 'logos/EP-hd.webp' },
    'Edward Gaming':      { code: 'EDG', hd: 'logos/EDG-hd.webp', std: 'logos/EDG.png' },
    'Vici Gaming':        { code: 'VG',  hd: 'logos/VG-hd.webp',  std: 'logos/VG.png' },
    'Qiao Gu Reapers':    { code: 'QG',  hd: 'logos/QG-hd.webp' },
    'JD Gaming':          { code: 'JDG', hd: 'logos/JDG-hd.webp', std: 'logos/JDG.png',
      eras: [
        { from: 2017, to: 2017, hd: 'logos/JDG-1718-hd.webp' },
        { from: 2018, to: 2018, hd: 'logos/JDG-1819-hd.webp' },
        { from: 2019, to: 2021, hd: 'logos/JDG-1921-hd.webp' },
        { from: 2022, to: null, hd: 'logos/JDG-hd.webp' }
      ] },
    'I May':              { code: 'IM',  hd: 'logos/IM-hd.webp' },
    'Bilibili Gaming':    { code: 'BLG', hd: 'logos/BLG-hd.webp', std: 'logos/BLG.png' },
    'LNG Esports':        { code: 'LNG', hd: 'logos/LNG-hd.webp', std: 'logos/LNG.png' },
    'Snake Esports':      { code: 'SS',  hd: 'logos/SS-hd.webp',  std: 'logos/SS.png' },
    'Top Esports':        { code: 'TES', hd: 'logos/TES-hd.webp', std: 'logos/TES.png' },
    'Topsports Gaming':   { code: 'TSP', hd: 'logos/TSP-hd.webp', std: 'logos/TSP.png' },
    'DAN Gaming':         { code: 'DAN', hd: 'logos/DAN-hd.webp' },
    'FunPlus Phoenix':    { code: 'FPX', hd: 'logos/FPX-hd.webp', std: 'logos/FPX.png' },
    'Rogue Warriors':     { code: 'RW',  hd: 'logos/RW-hd.webp',  std: 'logos/RW.png' },
    'Suning':             { code: 'SN',  hd: 'logos/SN-hd.webp',  std: 'logos/SN.png' },
    'Victory Five':       { code: 'V5',  hd: 'logos/V5-hd.webp',  std: 'logos/V5.png',
      eras: [{ from: 2019, to: 2020, hd: 'logos/V5-old-hd.webp' }, { from: 2021, to: 2022, hd: 'logos/V5-hd.webp' }] },
    'Ninjas in Pyjamas':  { code: 'NIP', hd: 'logos/NIP-hd.webp' },
    'Dominus Esports':    { code: 'DMO', hd: 'logos/DMO-hd.webp', std: 'logos/DMO.png' },
    'SinoDragon Gaming':  { code: 'SDG', hd: 'logos/SDG-hd.webp' },
    'EStar Gaming':       { code: 'ES',  hd: 'logos/ES-hd.webp',  std: 'logos/ES-std.webp' },
    'LMQ':                { code: 'LMQ', hd: 'logos/LMQ-hd.webp', std: 'logos/LMQ-std.webp' },
    'Young Glory':        { code: 'YG',  hd: 'logos/YG-hd.webp',  std: 'logos/YG-std.webp' },
    'ThunderTalk Gaming': { code: 'TT',  hd: 'logos/TT-hd.webp' },
    'Weibo Gaming':       { code: 'WBG', hd: 'logos/WBG-hd.webp', std: 'logos/WBG-std.webp' },
    "Anyone's Legend":    { code: 'AL',  hd: 'logos/AL-hd.webp' },
    'Ultra Prime':        { code: 'UP',  hd: 'logos/UP-hd.webp' },
    'Rare Atom':          { code: 'RA',  hd: 'logos/RA-hd.webp' }
  };

  const BY_CODE = {};
  Object.keys(ENTRIES).forEach(function (name) {
    BY_CODE[ENTRIES[name].code] = Object.assign({ name: name, code: ENTRIES[name].code }, ENTRIES[name]);
  });

  function normalize(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  const BY_NORM = {};
  Object.keys(ENTRIES).forEach(function (name) {
    BY_NORM[normalize(name)] = Object.assign({ name: name, code: ENTRIES[name].code }, ENTRIES[name]);
  });

  function info(teamOrName) {
    if (!teamOrName) return null;
    const name = typeof teamOrName === 'string' ? teamOrName : (teamOrName.name || teamOrName.code);
    return BY_NORM[normalize(name)] || BY_CODE[String(teamOrName.code || '').toUpperCase()] || null;
  }

  function eraAt(rec, year) {
    if (!rec || !Array.isArray(rec.eras) || year == null) return null;
    const y = Number(year);
    if (!isFinite(y)) return null;
    for (let i = 0; i < rec.eras.length; i++) {
      const e = rec.eras[i];
      if (y >= e.from && (e.to == null || y <= e.to)) return e;
    }
    return null;
  }

  function byYear(teamOrName, year) {
    const rec = info(teamOrName);
    if (!rec) return null;
    const era = eraAt(rec, year);
    return era ? Object.assign({}, rec, era) : rec;
  }

  function get(teamOrName, size, year) {
    const rec = info(teamOrName);
    if (!rec) return null;
    const era = eraAt(rec, year);
    if (era && era.hd) return era.hd;
    return (size === 'std' && rec.std) ? rec.std : rec.hd;
  }

  const api = { entries: ENTRIES, byCode: BY_CODE, byNorm: BY_NORM, get: get, info: info, byYear: byYear };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.RiftLogos = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
