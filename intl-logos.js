/* 国际赛对手赛区名单与队标索引（按年代生效）
 * 覆盖 LCK / LCS / LEC / PCS-LCP-VCS / CBLOL，含历史队标与更名链
 * 来源：Leaguepedia (lol.fandom.com / static.wikia.nocookie.net)
 * hd = 方形主队标（WebP，本地离线可用）；from/to = 该队标/名称生效年份
 * 未命中年代时由 ui.crest() 生成中性字母盾徽，绝不套用错误年代或错误队伍的队标
 */
(function (global) {
  'use strict';

  const REGIONS = {
    LCK:   { name: 'LCK',   label: 'LCK · Korea' },
    LCS:   { name: 'LCS',   label: 'LCS · Americas' },
    LEC:   { name: 'LEC',   label: 'LEC · EMEA' },
    PCS:   { name: 'PCS',   label: 'PCS / LCP / VCS · Asia-Pacific' },
    CBLOL: { name: 'CBLOL', label: 'CBLOL · Brazil' }
  };

  // [code, name, region, from, to, hdFile?]
  const RAW = [
    // ---- LCK 历史与现役 ----
    ['SKT',  'SK Telecom T1',      'LCK', 2013, 2019, 'SKT-hd.webp'],
    ['T1',   'T1',                 'LCK', 2019, null],
    ['SSO',  'Samsung Ozone',      'LCK', 2013, 2013, 'SSO-hd.webp'],
    ['SSW',  'Samsung White',      'LCK', 2014, 2014, null],
    ['SSB',  'Samsung Blue',       'LCK', 2014, 2014, 'SSB-hd.webp'],
    ['NJBS', 'NaJin Black Sword',  'LCK', 2013, 2013, 'NJBS-hd.webp'],
    ['NJWS', 'NaJin White Shield', 'LCK', 2014, 2014, 'NJWS-hd.webp'],
    ['SSG',  'Samsung Galaxy',     'LCK', 2016, 2017, 'SSG-hd.webp'],
    ['KOO',  'KOO Tigers',         'LCK', 2015, 2015, 'KOO-hd.webp'],
    ['ROX',  'ROX Tigers',         'LCK', 2016, 2016, 'ROX-hd.webp'],
    ['LZ',   'Longzhu Gaming',     'LCK', 2017, 2017, 'LZ-hd.webp'],
    ['KZ',   'Kingzone DragonX',   'LCK', 2018, 2018, 'KZ-hd.webp'],
    ['DWG',  'DAMWON Gaming',      'LCK', 2019, 2020, 'DWG-hd.webp'],
    ['GEN',  'Gen.G',              'LCK', 2018, null],
    ['HLE',  'Hanwha Life Esports','LCK', 2018, null],
    ['DK',   'Dplus KIA',          'LCK', 2021, null],
    ['KT',   'KT Rolster',         'LCK', 2013, null],
    ['DRX',  'DRX',                'LCK', 2020, null],
    ['NS',   'Nongshim RedForce',  'LCK', 2021, null],
    ['KDF',  'Kwangdong Freecs',   'LCK', 2022, null],
    ['BRION','BRION',             'LCK', 2023, null],
    ['LSB',  'Liiv SANDBOX',       'LCK', 2021, null],
    ['AAF',  'Afreeca Freecs',     'LCK', 2016, 2021],
    ['GRF',  'Griffin',            'LCK', 2018, 2020],
    // ---- LCS / NA ----
    ['C9',   'Cloud9',             'LCS', 2013, null],
    ['TL',   'Team Liquid',        'LCS', 2015, null],
    ['TSM',  'TSM',                'LCS', 2013, null],
    ['FQ',   'FlyQuest',           'LCS', 2017, null],
    ['100T', '100 Thieves',        'LCS', 2018, null],
    ['EG',   'Evil Geniuses',      'LCS', 2019, null],
    ['NRG',  'NRG',                'LCS', 2023, null],
    ['OPTC', 'OpTic Gaming',       'LCS', 2018, null],
    ['CLG',  'Counter Logic Gaming','LCS', 2015, null],
    ['DIG',  'Dignitas',           'LCS', 2017, null],
    ['GGS',  'Golden Guardians',   'LCS', 2018, null],
    ['IMT',  'Immortals',          'LCS', 2017, null],
    // ---- LEC / EU ----
    ['G2',   'G2 Esports',         'LEC', 2016, null],
    ['FNC',  'Fnatic',             'LEC', 2013, null],
    ['MAD','MAD Lions',            'LEC', 2017, 2023, null],
    ['MADKOI','MAD Lions KOI',     'LEC', 2024, null],
    ['VIT',  'Team Vitality',      'LEC', 2018, null],
    ['SK',   'SK Gaming',          'LEC', 2014, null],
    ['ROG',  'Rogue',              'LEC', 2020, null],
    ['SPY',  'Splyce',             'LEC', 2016, 2019],
    ['XL',   'Excel Esports',      'LEC', 2019, null],
    ['S04',  'FC Schalke 04 Esports','LEC', 2018, null],
    ['OG',   'Origen',             'LEC', 2015, null],
    ['MFS',  'Misfits',            'LEC', 2017, null],
    ['AST',  'Astralis',           'LEC', 2019, null],
    ['TH',   'Team Heretics',      'LEC', 2023, null],
    ['GMB',  'Gambit Gaming',      'LEC', 2013, 2018, 'GMB-hd.webp'],
    ['M5',   'Moscow Five',        'LEC', 2013, 2013, 'GMB-hd.webp'],
    // ---- PCS / LCP / VCS / LMS / SEA ----
    ['CFO',  'CTBC Flying Oyster', 'PCS', 2022, null],
    ['PSG',  'PSG Talon',          'PCS', 2020, null],
    ['GAM',  'GAM Esports',        'PCS', 2018, null],
    ['GAM2017','GIGABYTE Marines', 'PCS', 2017, 2017, 'GAM2017-hd.webp'],
    ['TSW',  'Team Secret Whales', 'PCS', 2025, null],
    ['FW',   'Flash Wolves',       'PCS', 2015, 2019],
    ['AHQ',  'ahq eSports Club',   'PCS', 2014, 2019, 'AHQ-hd.webp'],
    ['TPA',  'Taipei Assassins',   'PCS', 2013, 2014, 'TPA-hd.webp'],
    ['DFM',  'DetonatioN FocusMe', 'PCS', 2018, 2024, null],
    ['SGB',  'Saigon Buffalo',     'PCS', 2022, null],
    ['PVB',  'Phong Vu Buffalo',   'PCS', 2018, 2019],
    // ---- CBLOL / LLA ----
    ['PNG',  'paiN Gaming',        'CBLOL', 2015, null],
    ['LOUD', 'LOUD',               'CBLOL', 2022, null],
    ['KBM',  'KaBuM! Esports',     'CBLOL', 2014, null],
    ['FUR',  'FURIA',              'CBLOL', 2024, null],
    ['RED',  'RED Canids',         'CBLOL', 2021, null]
  ];

  const TEAMS = RAW.map(function (r) {
    return {
      code: r[0], name: r[1], region: r[2], from: r[3], to: r[4],
      hd: 'intl-logos/' + (r[5] || r[0] + '-hd.webp')
    };
  });

  function normalize(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  const BY_CODE = {}, BY_NAME = {}, BY_REGION = {};
  TEAMS.forEach(function (t) {
    BY_CODE[t.code.toUpperCase()] = t;
    BY_NAME[normalize(t.name)] = t;
    (BY_REGION[t.region] = BY_REGION[t.region] || []).push(t);
  });

  function activeInYear(t, year) {
    if (!year) return true;
    return year >= (t.from || 0) && (t.to == null || year <= t.to);
  }

  function get(teamOrName, year) {
    if (!teamOrName) return null;
    const code = typeof teamOrName === 'string' ? teamOrName : (teamOrName.code || teamOrName.name);
    const name = typeof teamOrName === 'string' ? teamOrName : (teamOrName.name || teamOrName.code);
    const t = BY_CODE[String(code || '').toUpperCase()] || BY_NAME[normalize(name)] || null;
    return t && activeInYear(t, year) ? t : null;
  }

  function logo(teamOrName, year) {
    const t = get(teamOrName, year);
    return t ? t.hd : null;
  }

  const api = {
    regions: REGIONS, teams: TEAMS, byCode: BY_CODE, byName: BY_NAME, byRegion: BY_REGION,
    get: get, logo: logo, activeInYear: activeInYear
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.RiftIntlLogos = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
