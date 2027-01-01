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
    ['RED',  'RED Canids',         'CBLOL', 2021, null],
    // ---- 历史补充队伍 / 外卡赛区（无高清 webp 的代码自动回退矢量盾徽，不产生 404） ----
    ['ITZ',  'INTZ e-Sports',      'CBLOL', 2014, 2020],
    ['SUP',  'SuperMassive eSports','TCL',  2016, 2018],
    ['ANX',  'Albus NoX Luna',     'LCL',   2016, 2016],
    ['FB',   '1907 Fenerbahçe',    'TCL',   2017, 2019],
    ['EVS',  'EVOS Esports',       'VCS',   2018, 2018],
    ['H2K',  'H2k-Gaming',         'LEC',   2015, 2018],
    ['ALL',  'Alliance',           'LEC',   2013, 2016],
    ['CJF',  'CJ Entus Frost',     'LCK',   2012, 2015],
    ['CJB',  'CJ Entus Blaze',     'LCK',   2012, 2015],
    ['MVPB', 'MVP Blue',           'LCK',   2013, 2013],
    ['BKT',  'Bangkok Titans',     'PCS',   2015, 2015],
    ['UOL',  'Unicorns of Love',   'LCL',   2017, 2021],
    ['PGG',  'Pentanet.GG',        'PCS',   2021, 2021],
    ['BYG',  'Beyond Gaming',      'PCS',   2021, 2022],
    ['GS',   'Galatasaray Esports','TCL',   2020, 2021],
    ['CG',   'Clutch Gaming',      'LCS',   2018, 2019],
    ['R7',   'Rainbow7',           'LLA',   2018, null],
    ['BDS',  'Team BDS',           'LEC',   2021, null],
    ['KC',   'Karmine Corp',       'LEC',   2024, null],
    ['LYON', 'LYON',               'LCS',   2026, null],
    ['BFX',  'BNK FearX',          'LCK',   2025, null]
  ];

  // 本地实际存在 intl-logos/<CODE>-hd.webp 的队标代码（未列出的使用矢量字母盾徽）
  const HD_CODES = {
    '100T':1,'AAF':1,'AHQ':1,'AST':1,'BRION':1,'C9':1,'CFO':1,'CLG':1,'DFM':1,'DIG':1,'DK':1,'DRX':1,'DWG':1,'EG':1,
    'FNC':1,'FQ':1,'FUR':1,'FW':1,'G2':1,'GAM':1,'GAM2017':1,'GEN':1,'GGS':1,'GMB':1,'GRF':1,'HLE':1,'IMT':1,'KBM':1,
    'KDF':1,'KOO':1,'KT':1,'KZ':1,'LOUD':1,'LSB':1,'LZ':1,'MAD':1,'MADKOI':1,'MFS':1,'NJBS':1,'NJWS':1,'NRG':1,'NS':1,
    'OG':1,'OPTC':1,'PNG':1,'PSG':1,'PVB':1,'RED':1,'ROG':1,'ROX':1,'S04':1,'SGB':1,'SK':1,'SKT':1,'SPY':1,'SSB':1,
    'SSG':1,'SSO':1,'SSW':1,'T1':1,'TH':1,'TL':1,'TPA':1,'TSM':1,'TSW':1,'VIT':1,'XL':1,'KC':1,'LYON':1,'BFX':1
  };

  const TEAMS = RAW.map(function (r) {
    return {
      code: r[0], name: r[1], region: r[2], from: r[3], to: r[4],
      hd: (r[5] || HD_CODES[r[0]]) ? ('intl-logos/' + (r[5] || r[0] + '-hd.webp')) : null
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
