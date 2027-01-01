/* 2013–2026 国际赛（MSI / 全球总决赛 / 2025 起全球先锋赛 First Stand / 2020 MSC 季中杯）非 LPL 真实首发阵容
 * 数据来源：LPL 官方赛事公告（lpl.qq.com）、维基百科/Leaguepedia 当年国际赛名单交叉核对
 * 原则：
 *  1) 每条五人组均为该俱乐部当年真实队友组合，绝不跨队拼凑选手 ID（例如不会把 LPL 的 Bin 放进 T1）；
 *  2) 已剔除 LPL 队伍：LPL 出征队由引擎按游戏内当年联赛成绩从 state.teams 中动态选取（保证玩家与 AI 强队都能真实出征）；
 *  3) tier: 1=正赛种子/豪门 2=正赛常规/入围赛晋级热门 3=入围赛外卡或当年同赛区真实联赛劲旅（用于补足世界线改变后的签表池）
 *  4) region: LCK / LEC / LCS / LTA / PCS(LMS) / LCP / VCS / CBLOL / TCL / LLA / LJL / LCL
 * 每条记录：[队标代码, 当年队名, 赛区, TOP, JGL, MID, ADC, SUP, tier(可选，默认1)]
 */
(function (global) {
  'use strict';

  const DATA = {
    2013: {
      worlds: [
        ['SKT', 'SK Telecom T1', 'LCK', 'Impact', 'bengi', 'Faker', 'Piglet', 'PoohManDu', 1],
        ['FNC', 'Fnatic', 'LEC', 'sOAZ', 'Cyanide', 'xPeke', 'Puszu', 'YellOwStaR', 1],
        ['GMB', 'Gambit Gaming', 'LEC', 'Darien', 'Diamondprox', 'Alex Ich', 'Genja', 'Voidle', 1],
        ['SSO', 'Samsung Ozone', 'LCK', 'Looper', 'DanDy', 'Dade', 'imp', 'Mata', 1],
        ['NJBS', 'NaJin Black Sword', 'LCK', 'Expession', 'Watch', 'Nagne', 'PraY', 'Cain', 1],
        ['TSM', 'TSM', 'LCS', 'Dyrus', 'TheOddOne', 'Reginald', 'WildTurtle', 'Xpecial', 2],
        ['C9', 'Cloud9', 'LCS', 'Balls', 'Meteos', 'Hai', 'Sneaky', 'LemonNation', 2],
        ['GAB', 'Gamania Bears', 'PCS', 'Steak', 'Winds', 'Maple', 'NL', 'SwordArt', 2],
        // S3 其余真实参赛队：柠檬狗、Vulcun、橘子熊、Mineski、GamingGear.eu（共 12 支非 LPL + 2 支 LPL = 14 队）
        ['LD', 'Lemondogs', 'LEC', 'Zorozero', 'Dexter', 'Nukeduck', 'Tabzz', 'Mithy', 2],
        ['VUL', 'Team Vulcun', 'LCS', 'Sycho Sid', 'Xmithie', 'Mancloud', 'Zuna', 'BloodWater', 2],
        ['MSK', 'Mineski', 'PCS', 'Snoy', 'kaigo', 'Yume', 'Exo', 'tgee', 3],
        ['GG', 'GamingGear.eu', 'LCL', 'Nbs', 'Alunir', 'Mazzerin', 'DeadlyBrother', 'Inspirro', 3]
      ]
    },
    2014: {
      worlds: [
        ['SSW', 'Samsung White', 'LCK', 'Looper', 'Dandy', 'PawN', 'imp', 'Mata', 1],
        ['SSB', 'Samsung Blue', 'LCK', 'Acorn', 'Spirit', 'dade', 'Deft', 'Heart', 1],
        ['NJWS', 'NaJin White Shield', 'LCK', 'Save', 'Watch', 'Ggoong', 'Zefa', 'GorillA', 1],
        ['C9', 'Cloud9', 'LCS', 'Balls', 'Meteos', 'Hai', 'Sneaky', 'LemonNation', 2],
        ['TSM', 'TSM', 'LCS', 'Dyrus', 'Amazing', 'Bjergsen', 'WildTurtle', 'Lustboy', 2],
        ['FNC', 'Fnatic', 'LEC', 'sOAZ', 'Cyanide', 'xPeke', 'Rekkles', 'YellOwStaR', 1],
        ['SK', 'SK Gaming', 'LEC', 'fredy122', 'Svenskeren', 'Jesiz', 'CandyPanda', 'nRated', 2],
        ['KBM', 'KaBuM! Esports', 'CBLOL', 'LEP', 'Danagorn', 'tinowns', 'Minerva', 'dans', 3],
        ['AHQ', 'ahq eSports Club', 'PCS', 'Prydz', 'NAZ', 'westdoor', 'GarnetDevil', 'GreenTea', 2],
        ['TPA', 'Taipei Assassins', 'PCS', 'Achie', 'Winds', 'Morning', 'BeBe', 'Jay', 2],
        // 当年真实联赛劲旅补充池
        ['SKT', 'SK Telecom T1 K', 'LCK', 'Impact', 'Bengi', 'Faker', 'Piglet', 'PoohManDu', 1],
        ['ALL', 'Alliance', 'LEC', 'Wickd', 'Shook', 'Froggen', 'Tabzz', 'Nyph', 2],
        ['DP', 'Dark Passage', 'TCL', 'fabFabulous', 'Crystal', 'Naru', 'HolyPhoenix', 'Touch', 3]
      ]
    },
    2015: {
      msi: [
        ['SKT', 'SK Telecom T1', 'LCK', 'MaRin', 'Bengi', 'Faker', 'Bang', 'Wolf', 1],
        ['FNC', 'Fnatic', 'LEC', 'Huni', 'Reignover', 'Febiven', 'Steeelback', 'YellOwStaR', 1],
        ['TSM', 'TSM', 'LCS', 'Dyrus', 'Santorin', 'Bjergsen', 'WildTurtle', 'Lustboy', 1],
        ['AHQ', 'ahq eSports Club', 'PCS', 'Ziv', 'Mountain', 'westdoor', 'AN', 'Albis', 2],
        ['ITZ', 'INTZ e-Sports', 'CBLOL', 'Yang', 'Revolta', 'tockers', 'micaO', 'Jockster', 3]
      ],
      worlds: [
        ['SKT', 'SK Telecom T1', 'LCK', 'MaRin', 'Bengi', 'Faker', 'Bang', 'Wolf', 1],
        ['KOO', 'KOO Tigers', 'LCK', 'Smeb', 'Hojin', 'Kuro', 'PraY', 'GorillA', 1],
        ['KT', 'KT Rolster', 'LCK', 'Ssumday', 'Score', 'Nagne', 'Arrow', 'Piccaboo', 1],
        ['FNC', 'Fnatic', 'LEC', 'Huni', 'Reignover', 'Febiven', 'Rekkles', 'YellOwStaR', 1],
        ['OG', 'Origen', 'LEC', 'Soaz', 'Amazing', 'xPeke', 'Niels', 'Mithy', 1],
        ['H2K', 'H2k-Gaming', 'LEC', 'Odoamne', 'Jankos', 'Ryu', 'FORG1VEN', 'Hylissang', 1],
        ['C9', 'Cloud9', 'LCS', 'Balls', 'Hai', 'Incarnati0n', 'Sneaky', 'LemonNation', 2],
        ['CLG', 'Counter Logic Gaming', 'LCS', 'ZionSpartan', 'Xmithie', 'Pobelter', 'Doublelift', 'aphromoo', 2],
        ['TSM', 'TSM', 'LCS', 'Dyrus', 'Santorin', 'Bjergsen', 'WildTurtle', 'Lustboy', 2],
        ['FW', 'Flash Wolves', 'PCS', 'Steak', 'Karsa', 'Maple', 'NL', 'SwordArt', 2],
        ['AHQ', 'ahq eSports Club', 'PCS', 'Ziv', 'Mountain', 'westdoor', 'AN', 'Albis', 2],
        ['PNG', 'paiN Gaming', 'CBLOL', 'Mylon', 'SirT', 'Kami', 'brTT', 'Dioud', 3],
        ['BKT', 'Bangkok Titans', 'PCS', 'WarL0cK', '007x', 'G4', 'Lloyd', 'Moss', 3]
      ]
    },
    2016: {
      msi: [
        ['SKT', 'SK Telecom T1', 'LCK', 'Duke', 'Blank', 'Faker', 'Bang', 'Wolf', 1],
        ['CLG', 'Counter Logic Gaming', 'LCS', 'Darshan', 'Xmithie', 'Huhi', 'Stixxay', 'aphromoo', 1],
        ['FW', 'Flash Wolves', 'PCS', 'MMD', 'Karsa', 'Maple', 'NL', 'SwordArt', 1],
        ['G2', 'G2 Esports', 'LEC', 'Kikis', 'Trick', 'Perkz', 'Emperor', 'Hybrid', 1],
        ['SUP', 'SuperMassive eSports', 'TCL', 'Thaldrin', 'Stomaged', 'Naru', 'Achuu', 'Dumbledoge', 3]
      ],
      worlds: [
        ['SKT', 'SK Telecom T1', 'LCK', 'Duke', 'Bengi', 'Faker', 'Bang', 'Wolf', 1],
        ['SSG', 'Samsung Galaxy', 'LCK', 'CuVee', 'Ambition', 'Crown', 'Ruler', 'CoreJJ', 1],
        ['ROX', 'ROX Tigers', 'LCK', 'Smeb', 'Peanut', 'Kuro', 'PraY', 'GorillA', 1],
        ['C9', 'Cloud9', 'LCS', 'Impact', 'Meteos', 'Jensen', 'Sneaky', 'Smoothie', 2],
        ['CLG', 'Counter Logic Gaming', 'LCS', 'Darshan', 'Xmithie', 'Huhi', 'Stixxay', 'aphromoo', 2],
        ['TSM', 'TSM', 'LCS', 'Hauntzer', 'Svenskeren', 'Bjergsen', 'Doublelift', 'Biofrost', 1],
        ['G2', 'G2 Esports', 'LEC', 'Expect', 'Trick', 'Perkz', 'Zven', 'mithy', 1],
        ['SPY', 'Splyce', 'LEC', 'Wunder', 'Trashy', 'Sencux', 'Kobbe', 'Mikyx', 2],
        ['H2K', 'H2k-Gaming', 'LEC', 'Odoamne', 'Jankos', 'Ryu', 'FORG1VEN', 'Vander', 1],
        ['ANX', 'Albus NoX Luna', 'LCL', 'Smurf', 'PvPStejos', 'Kira', 'aMiracle', 'Likkrit', 3],
        ['FW', 'Flash Wolves', 'PCS', 'MMD', 'Karsa', 'Maple', 'NL', 'SwordArt', 2],
        ['AHQ', 'ahq eSports Club', 'PCS', 'Ziv', 'Mountain', 'westdoor', 'AN', 'Albis', 2],
        ['ITZ', 'INTZ e-Sports', 'CBLOL', 'Yang', 'Revolta', 'tockers', 'micaO', 'Jockster', 3]
      ]
    },
    2017: {
      msi: [
        ['SKT', 'SK Telecom T1', 'LCK', 'Huni', 'Peanut', 'Faker', 'Bang', 'Wolf', 1],
        ['G2', 'G2 Esports', 'LEC', 'Expect', 'Trick', 'Perkz', 'Zven', 'mithy', 1],
        ['FW', 'Flash Wolves', 'PCS', 'MMD', 'Karsa', 'Maple', 'Betty', 'SwordArt', 1],
        ['TSM', 'TSM', 'LCS', 'Hauntzer', 'Svenskeren', 'Bjergsen', 'WildTurtle', 'Biofrost', 1],
        ['GAM2017', 'GIGABYTE Marines', 'VCS', 'Stark', 'Levi', 'Optimus', 'Slay', 'Archie', 2],
        // 2017 MSI 入围赛真实队伍
        ['SUP', 'SuperMassive eSports', 'TCL', 'fabFabulous', 'Stomaged', 'Naru', 'Zeitnot', 'Dumbledoge', 3]
      ],
      worlds: [
        // S7 正赛真实 13 支非 LPL 队（官方小组赛分组核对：SKT/AHQ/C9, LZ/IMT/GAM/FNC, G2/SSG/FB, FW/MSF/TSM）
        ['SKT', 'SK Telecom T1', 'LCK', 'Huni', 'Peanut', 'Faker', 'Bang', 'Wolf', 1],
        ['SSG', 'Samsung Galaxy', 'LCK', 'CuVee', 'Ambition', 'Crown', 'Ruler', 'CoreJJ', 1],
        ['LZ', 'Longzhu Gaming', 'LCK', 'Khan', 'Cuzz', 'Bdd', 'PraY', 'GorillA', 1],
        ['FNC', 'Fnatic', 'LEC', 'sOAZ', 'Broxah', 'Caps', 'Rekkles', 'Jesiz', 2],
        ['G2', 'G2 Esports', 'LEC', 'Expect', 'Trick', 'Perkz', 'Zven', 'mithy', 1],
        ['MFS', 'Misfits Gaming', 'LEC', 'Alphari', 'Maxlore', 'PowerOfEvil', 'Hans Sama', 'IgNar', 2],
        ['C9', 'Cloud9', 'LCS', 'Impact', 'Contractz', 'Jensen', 'Sneaky', 'Smoothie', 2],
        ['IMT', 'Immortals', 'LCS', 'Flame', 'Xmithie', 'Pobelter', 'Cody Sun', 'Olleh', 2],
        ['TSM', 'TSM', 'LCS', 'Hauntzer', 'Svenskeren', 'Bjergsen', 'Doublelift', 'Biofrost', 1],
        ['FW', 'Flash Wolves', 'PCS', 'MMD', 'Karsa', 'Maple', 'Betty', 'SwordArt', 2],
        ['AHQ', 'ahq eSports Club', 'PCS', 'Ziv', 'Mountain', 'westdoor', 'AN', 'Albis', 2],
        ['GAM2017', 'GIGABYTE Marines', 'VCS', 'Stark', 'Levi', 'Optimus', 'Noway', 'Sya', 3],
        ['FB', '1907 Fenerbahçe', 'TCL', 'Thaldrin', 'Crash', 'Frozen', 'Padden', 'Japone', 3]
      ]
    },
    2018: {
      msi: [
        ['KZ', 'Kingzone DragonX', 'LCK', 'Khan', 'Peanut', 'Bdd', 'PraY', 'GorillA', 1],
        ['FW', 'Flash Wolves', 'PCS', 'Hanabi', 'Moojin', 'Maple', 'Betty', 'SwordArt', 1],
        ['FNC', 'Fnatic', 'LEC', 'sOAZ', 'Broxah', 'Caps', 'Rekkles', 'Hylissang', 1],
        ['TL', 'Team Liquid', 'LCS', 'Impact', 'Xmithie', 'Pobelter', 'Doublelift', 'Olleh', 1],
        ['GMB', 'Gambit Esports', 'LCL', 'PvPStejos', 'Diamondprox', 'Kira', 'Lodik', 'Edward', 3],
        ['SUP', 'SuperMassive eSports', 'TCL', 'fabFabulous', 'Stomaged', 'GBM', 'Zeitnot', 'SnowFlower', 3],
        ['EVS', 'EVOS Esports', 'VCS', 'Stark', 'YiJin', 'Warzone', 'Slay', 'RonOP', 2]
      ],
      worlds: [
        ['KT', 'KT Rolster', 'LCK', 'Smeb', 'Score', 'Ucal', 'Deft', 'Mata', 1],
        ['AAF', 'Afreeca Freecs', 'LCK', 'Kiin', 'Spirit', 'Kuro', 'Kramer', 'TusiN', 1],
        ['GEN', 'Gen.G', 'LCK', 'CuVee', 'Ambition', 'Crown', 'Ruler', 'CoreJJ', 1],
        ['FNC', 'Fnatic', 'LEC', 'Bwipo', 'Broxah', 'Caps', 'Rekkles', 'Hylissang', 1],
        ['G2', 'G2 Esports', 'LEC', 'Wunder', 'Jankos', 'Perkz', 'Hjarnan', 'Wadid', 2],
        ['VIT', 'Team Vitality', 'LEC', 'Cabochard', 'Kikis', 'Jiizuke', 'Attila', 'Jactroll', 2],
        ['C9', 'Cloud9', 'LCS', 'Licorice', 'Blaber', 'Jensen', 'Sneaky', 'Zeyzal', 2],
        ['TL', 'Team Liquid', 'LCS', 'Impact', 'Xmithie', 'Pobelter', 'Doublelift', 'Olleh', 1],
        ['100T', '100 Thieves', 'LCS', 'Ssumday', 'AnDa', 'Ryu', 'Cody Sun', 'aphromoo', 2],
        ['FW', 'Flash Wolves', 'PCS', 'Hanabi', 'Moojin', 'Maple', 'Betty', 'SwordArt', 2],
        ['PVB', 'Phong Vu Buffalo', 'VCS', 'Zeros', 'Meliodas', 'Naul', 'BigKoro', 'Palette', 3],
        ['SUP', 'SuperMassive eSports', 'TCL', 'fabFabulous', 'Stomaged', 'GBM', 'Zeitnot', 'SnowFlower', 3],
        // 当年 LCK 联赛劲旅备选池（五人组真实同队，用于世界线偏离时补足入围赛/小组赛）
        ['GRF', 'Griffin', 'LCK', 'Sword', 'Tarzan', 'Chovy', 'Viper', 'Lehends', 3]
      ]
    },
    2019: {
      msi: [
        // 2019 MSI 真实小组赛 6 队（除 LPL 的 iG）：SKT、G2 直通小组赛，TL、FW、PVB 从入围赛出线
        ['SKT', 'SK Telecom T1', 'LCK', 'Khan', 'Clid', 'Faker', 'Teddy', 'Mata', 1],
        ['G2', 'G2 Esports', 'LEC', 'Wunder', 'Jankos', 'Caps', 'Perkz', 'Mikyx', 1],
        ['TL', 'Team Liquid', 'LCS', 'Impact', 'Xmithie', 'Jensen', 'Doublelift', 'CoreJJ', 2],
        ['FW', 'Flash Wolves', 'PCS', 'Hanabi', 'Bugi', 'Rather', 'Betty', 'ShiauC', 2],
        ['PVB', 'Phong Vu Buffalo', 'VCS', 'Zeros', 'Meliodas', 'Naul', 'BigKoro', 'Palette', 3],
        // 2019 MSI 入围赛第一轮真实参赛队
        ['FB', '1907 Fenerbahçe', 'TCL', 'Ruin', 'Kirei', 'Bolulu', 'Hades', 'only35', 3],
        ['ITZ', 'INTZ e-Sports', 'CBLOL', 'Yang', 'Shini', 'Envy', 'mills', 'RedBert', 3],
        ['DFM', 'DetonatioN FocusMe', 'LJL', 'Evi', 'Steal', 'Ceros', 'Yutapon', 'Gaeng', 3]
      ],
      worlds: [
        ['SKT', 'SK Telecom T1', 'LCK', 'Khan', 'Clid', 'Faker', 'Teddy', 'Effort', 1],
        ['GRF', 'Griffin', 'LCK', 'Sword', 'Tarzan', 'Chovy', 'Viper', 'Lehends', 1],
        ['DWG', 'DAMWON Gaming', 'LCK', 'Nuguri', 'Canyon', 'ShowMaker', 'Nuclear', 'BeryL', 1],
        ['G2', 'G2 Esports', 'LEC', 'Wunder', 'Jankos', 'Caps', 'Perkz', 'Mikyx', 1],
        ['FNC', 'Fnatic', 'LEC', 'Bwipo', 'Broxah', 'Nemesis', 'Rekkles', 'Hylissang', 2],
        ['SPY', 'Splyce', 'LEC', 'Vizicsacsi', 'Xerxe', 'Humanoid', 'Kobbe', 'Norskeren', 2],
        ['C9', 'Cloud9', 'LCS', 'Licorice', 'Svenskeren', 'Nisqy', 'Sneaky', 'Zeyzal', 2],
        ['TL', 'Team Liquid', 'LCS', 'Impact', 'Xmithie', 'Jensen', 'Doublelift', 'CoreJJ', 1],
        ['CG', 'Clutch Gaming', 'LCS', 'Huni', 'Lira', 'Damonte', 'Cody Sun', 'Vulcan', 2],
        ['FW', 'Flash Wolves', 'PCS', 'Hanabi', 'Bugi', 'Rather', 'Betty', 'ShiauC', 3],
        ['AHQ', 'ahq eSports Club', 'PCS', 'Ziv', 'Alex', 'Rainbow', 'Wako', 'Ysera', 3],
        ['GAM', 'GAM Esports', 'VCS', 'Zeros', 'Levi', 'Kiaya', 'Zin', 'Slay', 3]
      ]
    },
    2020: {
      // 2020 年 MSI 因特殊原因停办，官方举办季中杯（MSC，LPL vs LCK）；此处收录当年 LCK 参赛队
      msc: [
        ['T1', 'T1', 'LCK', 'Canna', 'Cuzz', 'Faker', 'Teddy', 'Effort', 1],
        ['GEN', 'Gen.G', 'LCK', 'Rascal', 'Clid', 'Bdd', 'Ruler', 'Life', 1],
        ['DWG', 'DAMWON Gaming', 'LCK', 'Nuguri', 'Canyon', 'ShowMaker', 'Ghost', 'BeryL', 1],
        ['DRX', 'DRX', 'LCK', 'Doran', 'Pyosik', 'Chovy', 'Deft', 'Keria', 1]
      ],
      worlds: [
        ['DWG', 'DAMWON Gaming', 'LCK', 'Nuguri', 'Canyon', 'ShowMaker', 'Ghost', 'BeryL', 1],
        ['DRX', 'DRX', 'LCK', 'Doran', 'Pyosik', 'Chovy', 'Deft', 'Keria', 1],
        ['GEN', 'Gen.G', 'LCK', 'Rascal', 'Clid', 'Bdd', 'Ruler', 'Life', 1],
        ['G2', 'G2 Esports', 'LEC', 'Wunder', 'Jankos', 'Caps', 'Perkz', 'Mikyx', 1],
        ['FNC', 'Fnatic', 'LEC', 'Bwipo', 'Selfmade', 'Nemesis', 'Rekkles', 'Hylissang', 2],
        ['MAD', 'MAD Lions', 'LEC', 'Orome', 'Shad0w', 'Humanoid', 'Carzzy', 'Kaiser', 2],
        ['ROG', 'Rogue', 'LEC', 'Finn', 'Inspired', 'Larssen', 'Hans sama', 'Vander', 2],
        ['TL', 'Team Liquid', 'LCS', 'Impact', 'Broxah', 'Jensen', 'Tactical', 'CoreJJ', 2],
        ['TSM', 'TSM', 'LCS', 'Broken Blade', 'Spica', 'Bjergsen', 'Doublelift', 'Biofrost', 1],
        ['FQ', 'FlyQuest', 'LCS', 'Solo', 'Santorin', 'PowerOfEvil', 'WildTurtle', 'IgNar', 2],
        ['PSG', 'PSG Talon', 'PCS', 'Hanabi', 'River', 'Tank', 'Unified', 'Kaiwing', 2],
        ['UOL', 'Unicorns of Love', 'LCL', 'BOSS', 'AHaHaCiK', 'Nomanz', 'Gadget', 'SaNTaS', 3],
        ['ITZ', 'INTZ e-Sports', 'CBLOL', 'Tay', 'Revoltz', 'Envy', 'micaO', 'RedBert', 3]
      ]
    },
    2021: {
      msi: [
        ['DK', 'DWG KIA', 'LCK', 'Khan', 'Canyon', 'ShowMaker', 'Ghost', 'BeryL', 1],
        ['MAD', 'MAD Lions', 'LEC', 'Armut', 'Elyoya', 'Humanoid', 'Carzzy', 'Kaiser', 1],
        ['C9', 'Cloud9', 'LCS', 'Fudge', 'Blaber', 'Perkz', 'Zven', 'Vulcan', 1],
        ['PSG', 'PSG Talon', 'PCS', 'Hanabi', 'River', 'Maple', 'Doggo', 'Kaiwing', 1],
        ['UOL', 'Unicorns of Love', 'LCL', 'BOSS', 'AHaHaCiK', 'Nomanz', 'Lodik', 'SaNTaS', 2],
        ['PGG', 'Pentanet.GG', 'PCS', 'BioPanther', 'Pabu', 'Chazz', 'Praedyth', 'Decoy', 3],
        ['DFM', 'DetonatioN FocusMe', 'LJL', 'Evi', 'Steal', 'Aria', 'Yutapon', 'Kazu', 2],
        ['IW', 'Istanbul Wildcats', 'TCL', 'StarScreen', 'Ferret', 'Serin', 'HolyPhoenix', 'Farfetch', 3]
      ],
      worlds: [
        ['DK', 'DWG KIA', 'LCK', 'Khan', 'Canyon', 'ShowMaker', 'Ghost', 'BeryL', 1],
        ['GEN', 'Gen.G', 'LCK', 'Rascal', 'Clid', 'Bdd', 'Ruler', 'Life', 1],
        ['T1', 'T1', 'LCK', 'Canna', 'Oner', 'Faker', 'Gumayusi', 'Keria', 1],
        ['HLE', 'Hanwha Life Esports', 'LCK', 'Morgan', 'Willer', 'Chovy', 'Deft', 'Vsta', 2],
        ['MAD', 'MAD Lions', 'LEC', 'Armut', 'Elyoya', 'Humanoid', 'Carzzy', 'Kaiser', 1],
        ['FNC', 'Fnatic', 'LEC', 'Adam', 'Bwipo', 'Nisqy', 'BEAN', 'Hylissang', 2],
        ['ROG', 'Rogue', 'LEC', 'Odoamne', 'Inspired', 'Larssen', 'Hans sama', 'Trymbi', 2],
        ['C9', 'Cloud9', 'LCS', 'Fudge', 'Blaber', 'Perkz', 'Zven', 'Vulcan', 2],
        ['TL', 'Team Liquid', 'LCS', 'Alphari', 'Santorin', 'Jensen', 'Tactical', 'CoreJJ', 2],
        ['100T', '100 Thieves', 'LCS', 'Ssumday', 'Closer', 'Abbedagge', 'FBI', 'huhi', 1],
        ['PSG', 'PSG Talon', 'PCS', 'Hanabi', 'River', 'Maple', 'Unified', 'Kaiwing', 2],
        ['BYG', 'Beyond Gaming', 'PCS', 'PK', 'Husha', 'Maoan', 'Doggo', 'Kino', 3],
        ['DFM', 'DetonatioN FocusMe', 'LJL', 'Evi', 'Steal', 'Aria', 'Yutapon', 'Gaeng', 2],
        ['RED', 'RED Canids', 'CBLOL', 'Guigo', 'Aegis', 'Grevthar', 'TitaN', 'Jojo', 3],
        ['GS', 'Galatasaray Esports', 'TCL', 'Crazy', 'Mojito', 'Bolulu', 'Alive', 'Zergsting', 3]
      ]
    },
    2022: {
      msi: [
        ['T1', 'T1', 'LCK', 'Zeus', 'Oner', 'Faker', 'Gumayusi', 'Keria', 1],
        ['G2', 'G2 Esports', 'LEC', 'BrokenBlade', 'Jankos', 'Caps', 'Flakked', 'Targamas', 1],
        ['EG', 'Evil Geniuses', 'LCS', 'Impact', 'Inspired', 'jojopyun', 'Danny', 'Vulcan', 1],
        ['PSG', 'PSG Talon', 'PCS', 'Hanabi', 'Juhan', 'Bay', 'Unified', 'Kaiwing', 1],
        ['SGB', 'Saigon Buffalo', 'VCS', 'Hasmed', 'BeanJ', 'Froggy', 'Shogun', 'Taki', 2],
        ['RED', 'RED Canids', 'CBLOL', 'Guigo', 'Aegis', 'Grevthar', 'TitaN', 'Jojo', 3],
        ['DFM', 'DetonatioN FocusMe', 'LJL', 'Evi', 'Steal', 'Yaharong', 'Yutapon', 'Harp', 3],
        ['IW', 'Istanbul Wildcats', 'TCL', 'StarScreen', 'Ferret', 'Serin', 'HolyPhoenix', 'Farfetch', 3]
      ],
      worlds: [
        ['DRX', 'DRX', 'LCK', 'Kingen', 'Pyosik', 'Zeka', 'Deft', 'BeryL', 1],
        ['T1', 'T1', 'LCK', 'Zeus', 'Oner', 'Faker', 'Gumayusi', 'Keria', 1],
        ['GEN', 'Gen.G', 'LCK', 'Doran', 'Peanut', 'Chovy', 'Ruler', 'Lehends', 1],
        ['DK', 'Dplus KIA', 'LCK', 'Nuguri', 'Canyon', 'ShowMaker', 'deokdam', 'Kellin', 1],
        ['FNC', 'Fnatic', 'LEC', 'Wunder', 'Razork', 'Humanoid', 'Upset', 'Hylissang', 2],
        ['G2', 'G2 Esports', 'LEC', 'BrokenBlade', 'Jankos', 'Caps', 'Flakked', 'Targamas', 1],
        ['MAD', 'MAD Lions', 'LEC', 'Armut', 'Elyoya', 'Nisqy', 'UNF0RGIVEN', 'Kaiser', 2],
        ['ROG', 'Rogue', 'LEC', 'Odoamne', 'Malrang', 'Larssen', 'Comp', 'Trymbi', 1],
        ['C9', 'Cloud9', 'LCS', 'Fudge', 'Blaber', 'Jensen', 'Berserker', 'Zven', 1],
        ['EG', 'Evil Geniuses', 'LCS', 'Impact', 'Inspired', 'jojopyun', 'Kaori', 'Vulcan', 2],
        ['100T', '100 Thieves', 'LCS', 'Ssumday', 'Closer', 'Abbedagge', 'FBI', 'huhi', 2],
        ['TL', 'Team Liquid', 'LCS', 'Bwipo', 'Santorin', 'Bjergsen', 'Hans sama', 'CoreJJ', 2],
        ['PSG', 'PSG Talon', 'PCS', 'Azhi', 'Juhan', 'Maple', 'Unified', 'Woody', 2],
        ['CFO', 'CTBC Flying Oyster', 'PCS', 'Rest', 'Gemini', 'Mission', 'Atlen', 'Koala', 3],
        ['GAM', 'GAM Esports', 'VCS', 'Kiaya', 'Levi', 'Kati', 'Sty1e', 'Bie', 2],
        ['SGB', 'Saigon Buffalo', 'VCS', 'Hasmed', 'BeanJ', 'Froggy', 'Shogun', 'Taki', 3],
        ['LOUD', 'LOUD', 'CBLOL', 'Robo', 'Croc', 'tinowns', 'Brance', 'Ceos', 3],
        ['DFM', 'DetonatioN FocusMe', 'LJL', 'Evi', 'Steal', 'Yaharong', 'Yutapon', 'Harp', 3],
        ['R7', 'Rainbow7', 'LLA', 'SoHwan', 'Oddie', 'Mireu', 'Ceo', 'Lyonz', 3]
      ]
    },
    2023: {
      msi: [
        // 2023 MSI 正赛直通队伍（GEN、JDG、MAD、C9 直通正赛；T1、BLG、G2 等从入围赛突围）
        ['GEN', 'Gen.G', 'LCK', 'Doran', 'Peanut', 'Chovy', 'Peyz', 'Delight', 1],
        ['MAD', 'MAD Lions', 'LEC', 'Chasy', 'Elyoya', 'Nisqy', 'Carzzy', 'Hylissang', 1],
        ['C9', 'Cloud9', 'LCS', 'Fudge', 'Blaber', 'EMENES', 'Berserker', 'Zven', 1],
        ['T1', 'T1', 'LCK', 'Zeus', 'Oner', 'Faker', 'Gumayusi', 'Keria', 1],
        ['G2', 'G2 Esports', 'LEC', 'BrokenBlade', 'Yike', 'Caps', 'Hans Sama', 'Mikyx', 2],
        ['GGS', 'Golden Guardians', 'LCS', 'Licorice', 'River', 'Gori', 'Stixxay', 'huhi', 2],
        ['PSG', 'PSG Talon', 'PCS', 'Azhi', 'JunJia', 'ubao', 'Wako', 'Woody', 2],
        ['GAM', 'GAM Esports', 'VCS', 'Kiaya', 'Levi', 'Kati', 'Sty1e', 'Zin', 2],
        ['LOUD', 'LOUD', 'CBLOL', 'Robo', 'Croc', 'tinowns', 'Route', 'Ceos', 3],
        ['DFM', 'DetonatioN FocusMe', 'LJL', 'apaMEN', 'Steal', 'Aria', 'Yutapon', 'Harp', 3],
        ['R7', 'Rainbow7', 'LLA', 'Buggax', 'Oddie', 'Mireu', 'Ceo', 'Lyonz', 3]
      ],
      worlds: [
        ['GEN', 'Gen.G', 'LCK', 'Doran', 'Peanut', 'Chovy', 'Peyz', 'Delight', 1],
        ['T1', 'T1', 'LCK', 'Zeus', 'Oner', 'Faker', 'Gumayusi', 'Keria', 1],
        ['KT', 'KT Rolster', 'LCK', 'Kiin', 'Cuzz', 'Bdd', 'Aiming', 'Lehends', 1],
        ['DK', 'Dplus KIA', 'LCK', 'Canna', 'Canyon', 'ShowMaker', 'Deft', 'Kellin', 1],
        ['G2', 'G2 Esports', 'LEC', 'BrokenBlade', 'Yike', 'Caps', 'Hans Sama', 'Mikyx', 1],
        ['FNC', 'Fnatic', 'LEC', 'Oscarinin', 'Razork', 'Humanoid', 'Noah', 'Trymbi', 2],
        ['MAD', 'MAD Lions', 'LEC', 'Chasy', 'Elyoya', 'Nisqy', 'Carzzy', 'Hylissang', 2],
        ['NRG', 'NRG', 'LCS', 'Dhokla', 'Contractz', 'Palafox', 'FBI', 'IgNar', 1],
        ['C9', 'Cloud9', 'LCS', 'Fudge', 'Blaber', 'EMENES', 'Berserker', 'Zven', 1],
        ['TL', 'Team Liquid', 'LCS', 'Summit', 'Pyosik', 'APA', 'Yeon', 'CoreJJ', 1],
        // S13 入围赛真实队伍
        ['PSG', 'PSG Talon', 'PCS', 'Azhi', 'JunJia', 'Maple', 'Wako', 'Woody', 2],
        ['CFO', 'CTBC Flying Oyster', 'PCS', 'Rest', 'Gemini', 'JimieN', 'Shunn', 'ShiauC', 2],
        ['GAM', 'GAM Esports', 'VCS', 'Kiaya', 'Levi', 'Kati', 'Slayder', 'Palette', 2],
        ['LOUD', 'LOUD', 'CBLOL', 'Robo', 'Croc', 'tinowns', 'Route', 'Ceos', 3],
        ['DFM', 'DetonatioN FocusMe', 'LJL', 'apaMEN', 'Steal', 'Aria', 'Yutapon', 'Harp', 3],
        ['R7', 'Movistar R7', 'LLA', 'Buggax', 'Oddie', 'Mireu', 'Ceo', 'Lyonz', 3],
        ['BDS', 'Team BDS', 'LEC', 'Adam', 'Sheo', 'nuc', 'Crownie', 'Labrov', 2],
        ['GGS', 'Golden Guardians', 'LCS', 'Licorice', 'River', 'Gori', 'Stixxay', 'huhi', 3]
      ]
    },
    2024: {
      msi: [
        // 2024 MSI 真实参赛非 LPL 队（BLG、TES 为 LPL 出战队，由引擎从 LPL 池选取）
        ['GEN', 'Gen.G', 'LCK', 'Kiin', 'Canyon', 'Chovy', 'Peyz', 'Lehends', 1],
        ['T1', 'T1', 'LCK', 'Zeus', 'Oner', 'Faker', 'Gumayusi', 'Keria', 1],
        ['G2', 'G2 Esports', 'LEC', 'BrokenBlade', 'Yike', 'Caps', 'Hans Sama', 'Mikyx', 1],
        ['FNC', 'Fnatic', 'LEC', 'Oscarinin', 'Razork', 'Humanoid', 'Noah', 'Jun', 2],
        ['TL', 'Team Liquid', 'LCS', 'Impact', 'UmTi', 'APA', 'Yeon', 'CoreJJ', 1],
        ['FQ', 'FlyQuest', 'LCS', 'Bwipo', 'Inspired', 'Quad', 'Massu', 'Busio', 2],
        ['PSG', 'PSG Talon', 'PCS', 'Azhi', 'JunJia', 'Maple', 'Betty', 'Woody', 2],
        ['GAM', 'GAM Esports', 'VCS', 'Kiaya', 'Levi', 'Emo', 'EasyLove', 'Elio', 2],
        ['LOUD', 'LOUD', 'CBLOL', 'Robo', 'Croc', 'tinowns', 'Route', 'RedBert', 2],
        ['PNG', 'paiN Gaming', 'CBLOL', 'Wizer', 'CarioK', 'dyNquedo', 'TitaN', 'Kuri', 3]
      ],
      worlds: [
        ['T1', 'T1', 'LCK', 'Zeus', 'Oner', 'Faker', 'Gumayusi', 'Keria', 1],
        ['GEN', 'Gen.G', 'LCK', 'Kiin', 'Canyon', 'Chovy', 'Peyz', 'Lehends', 1],
        ['HLE', 'Hanwha Life Esports', 'LCK', 'Doran', 'Peanut', 'Zeka', 'Viper', 'Delight', 1],
        ['DK', 'Dplus KIA', 'LCK', 'Kingen', 'Lucid', 'ShowMaker', 'Aiming', 'Moham', 1],
        ['G2', 'G2 Esports', 'LEC', 'BrokenBlade', 'Yike', 'Caps', 'Hans Sama', 'Mikyx', 1],
        ['FNC', 'Fnatic', 'LEC', 'Oscarinin', 'Razork', 'Humanoid', 'Noah', 'Jun', 2],
        ['MADKOI', 'MAD Lions KOI', 'LEC', 'Myrwn', 'Elyoya', 'Fresskowy', 'Supa', 'Alvaro', 2],
        ['BDS', 'Team BDS', 'LEC', 'Adam', 'Sheo', 'nuc', 'Ice', 'Labrov', 2],
        ['TL', 'Team Liquid', 'LCS', 'Impact', 'UmTi', 'APA', 'Yeon', 'CoreJJ', 1],
        ['FQ', 'FlyQuest', 'LCS', 'Bwipo', 'Inspired', 'Quad', 'Massu', 'Busio', 1],
        ['C9', 'Cloud9', 'LCS', 'Thanatos', 'Blaber', 'Jojopyun', 'Berserker', 'Vulcan', 2],
        ['PSG', 'PSG Talon', 'PCS', 'Azhi', 'JunJia', 'Maple', 'Betty', 'Woody', 2],
        ['CFO', 'CTBC Flying Oyster', 'PCS', 'Rest', 'Karsa', 'Gori', 'Shunn', 'SwordArt', 3],
        ['GAM', 'GAM Esports', 'VCS', 'Kiaya', 'Levi', 'Emo', 'EasyLove', 'Elio', 2],
        ['PNG', 'paiN Gaming', 'CBLOL', 'Wizer', 'CarioK', 'dyNquedo', 'TitaN', 'Kuri', 3],
        ['R7', 'Rainbow7', 'LLA', 'Summit', 'Oddie', 'Keine', 'Ceo', 'Lyonz', 3]
      ]
    },
    2025: {
      firststand: [
        // 2025 首届全球先锋赛（3.10–3.16 首尔 LoL Park，版本 25.5）非 LPL 四支赛区代表队真实五人；LPL 代表 TES 由引擎按联赛头名动态出征
        ['HLE', 'Hanwha Life Esports', 'LCK', 'Zeus', 'Peanut', 'Zeka', 'Viper', 'Delight', 1],
        ['KC', 'Karmine Corp', 'LEC', 'Canna', 'Yike', 'Vladi', 'Caliste', 'Targamas', 1],
        ['TL', 'Team Liquid', 'LTA', 'Impact', 'UmTi', 'APA', 'Yeon', 'CoreJJ', 1],
        ['CFO', 'CTBC Flying Oyster', 'LCP', 'Rest', 'JunJia', 'HongQ', 'Doggo', 'Kaiwing', 1]
      ],
      msi: [
        ['GEN', 'Gen.G', 'LCK', 'Kiin', 'Canyon', 'Chovy', 'Ruler', 'Duro', 1],
        ['T1', 'T1', 'LCK', 'Doran', 'Oner', 'Faker', 'Gumayusi', 'Keria', 1],
        ['G2', 'G2 Esports', 'LEC', 'BrokenBlade', 'SkewMond', 'Caps', 'Hans Sama', 'Labrov', 1],
        ['MADKOI', 'Movistar KOI', 'LEC', 'Myrwn', 'Elyoya', 'Jojopyun', 'Supa', 'Alvaro', 2],
        ['FQ', 'FlyQuest', 'LCS', 'Bwipo', 'Inspired', 'Quad', 'Massu', 'Busio', 2],
        ['C9', 'Cloud9', 'LCS', 'Thanatos', 'Blaber', 'Loki', 'Zven', 'Vulcan', 2],
        ['CFO', 'CTBC Flying Oyster', 'PCS', 'Driver', 'JunJia', 'HongQ', 'Doggo', 'Kaiwing', 1],
        ['GAM', 'GAM Esports', 'VCS', 'Kiaya', 'Levi', 'Aress', 'Artemis', 'Elio', 2],
        ['FUR', 'FURIA', 'CBLOL', 'Guigo', 'Tatu', 'Tutsz', 'Ayu', 'JoJo', 3]
      ],
      worlds: [
        ['T1', 'T1', 'LCK', 'Doran', 'Oner', 'Faker', 'Gumayusi', 'Keria', 1],
        ['GEN', 'Gen.G', 'LCK', 'Kiin', 'Canyon', 'Chovy', 'Ruler', 'Duro', 1],
        ['HLE', 'Hanwha Life Esports', 'LCK', 'Zeus', 'Peanut', 'Zeka', 'Viper', 'Delight', 1],
        ['KT', 'KT Rolster', 'LCK', 'PerfecT', 'Cuzz', 'Bdd', 'deokdam', 'Peter', 1],
        ['DK', 'Dplus KIA', 'LCK', 'Siwoo', 'Lucid', 'ShowMaker', 'Smash', 'Career', 2],
        ['G2', 'G2 Esports', 'LEC', 'BrokenBlade', 'SkewMond', 'Caps', 'Hans Sama', 'Labrov', 1],
        ['FNC', 'Fnatic', 'LEC', 'Oscarinin', 'Razork', 'Poby', 'Upset', 'Mikyx', 2],
        ['MADKOI', 'Movistar KOI', 'LEC', 'Myrwn', 'Elyoya', 'Jojopyun', 'Supa', 'Alvaro', 2],
        ['KC', 'Karmine Corp', 'LEC', 'Canna', 'Yike', 'Vladi', 'Caliste', 'Targamas', 2],
        ['TL', 'Team Liquid', 'LCS', 'Impact', 'UmTi', 'APA', 'Yeon', 'CoreJJ', 1],
        ['C9', 'Cloud9', 'LCS', 'Thanatos', 'Blaber', 'Loki', 'Zven', 'Vulcan', 2],
        ['100T', '100 Thieves', 'LCS', 'Dhokla', 'River', 'Quid', 'FBI', 'Eyla', 2],
        ['FQ', 'FlyQuest', 'LCS', 'Bwipo', 'Inspired', 'Quad', 'Massu', 'Busio', 2],
        ['CFO', 'CTBC Flying Oyster', 'PCS', 'Driver', 'JunJia', 'HongQ', 'Doggo', 'Kaiwing', 1],
        ['PSG', 'PSG Talon', 'PCS', 'Azhi', 'Karsa', 'Maple', 'Betty', 'Woody', 2],
        ['GAM', 'GAM Esports', 'VCS', 'Kiaya', 'Levi', 'Aress', 'Artemis', 'Elio', 3],
        ['TSW', 'Team Secret Whales', 'PCS', 'Pun', 'Hizto', 'Dire', 'Eddie', 'Bie', 3],
        ['FUR', 'FURIA', 'CBLOL', 'Guigo', 'Tatu', 'Tutsz', 'Ayu', 'JoJo', 3]
      ]
    },
    2026: {
      firststand: [
        // 2026 第二届全球先锋赛（3.16–3.22 巴西圣保罗）非 LPL 六支代表队真实五人；LPL 两席（BLG/JDG）由引擎按联赛前二动态出征
        ['GEN', 'Gen.G', 'LCK', 'Kiin', 'Canyon', 'Chovy', 'Ruler', 'Duro', 1],
        ['BFX', 'BNK FearX', 'LCK', 'Clear', 'Raptor', 'VicLa', 'Diable', 'Kellin', 1],
        ['G2', 'G2 Esports', 'LEC', 'BrokenBlade', 'SkewMond', 'Caps', 'Hans Sama', 'Labrov', 1],
        ['LYON', 'LYON', 'LCS', 'Dhokla', 'Inspired', 'Saint', 'Berserker', 'Isles', 1],
        ['LOUD', 'LOUD', 'CBLOL', 'xyno', 'YoungJae', 'Envy', 'Bull', 'RedBert', 1],
        ['TSW', 'Team Secret Whales', 'LCP', 'Pun', 'Hizto', 'Dire', 'Eddie', 'Bie', 1]
      ],
      msi: [
        ['T1', 'T1', 'LCK', 'Doran', 'Oner', 'Faker', 'Peyz', 'Keria', 1],
        ['HLE', 'Hanwha Life Esports', 'LCK', 'Zeus', 'Kanavi', 'Zeka', 'Gumayusi', 'Delight', 1],
        ['GEN', 'Gen.G', 'LCK', 'Kiin', 'Canyon', 'Chovy', 'Ruler', 'Duro', 1],
        ['G2', 'G2 Esports', 'LEC', 'BrokenBlade', 'SkewMond', 'Caps', 'Hans Sama', 'Labrov', 1],
        ['KC', 'Karmine Corp', 'LEC', 'Canna', 'Yike', 'kyeahoo', 'Caliste', 'Busio', 2],
        ['MADKOI', 'Movistar KOI', 'LEC', 'Myrwn', 'Elyoya', 'Jojopyun', 'Supa', 'Alvaro', 2],
        ['LYON', 'LYON', 'LCS', 'Dhokla', 'Inspired', 'Saint', 'Berserker', 'Isles', 2],
        ['TL', 'Team Liquid', 'LCS', 'Morgan', 'Josedeodo', 'Quid', 'Yeon', 'CoreJJ', 2],
        ['CFO', 'CTBC Flying Oyster', 'PCS', 'Rest', 'Shad0w', 'POUT', 'Doggo', 'Kino', 2],
        ['TSW', 'Team Secret Whales', 'PCS', 'Pun', 'Hizto', 'Dire', 'Eddie', 'Bie', 3],
        ['FUR', 'FURIA', 'CBLOL', 'Guigo', 'Tatu', 'Tutsz', 'Ayu', 'JoJo', 3]
      ],
      worlds: [
        ['T1', 'T1', 'LCK', 'Doran', 'Oner', 'Faker', 'Peyz', 'Keria', 1],
        ['GEN', 'Gen.G', 'LCK', 'Kiin', 'Canyon', 'Chovy', 'Ruler', 'Duro', 1],
        ['HLE', 'Hanwha Life Esports', 'LCK', 'Zeus', 'Kanavi', 'Zeka', 'Gumayusi', 'Delight', 1],
        ['KT', 'KT Rolster', 'LCK', 'PerfecT', 'Cuzz', 'Bdd', 'deokdam', 'Peter', 1],
        ['DK', 'Dplus KIA', 'LCK', 'Siwoo', 'Lucid', 'ShowMaker', 'Smash', 'Career', 2],
        ['G2', 'G2 Esports', 'LEC', 'BrokenBlade', 'SkewMond', 'Caps', 'Hans Sama', 'Labrov', 1],
        ['FNC', 'Fnatic', 'LEC', 'Oscarinin', 'Razork', 'Poby', 'Upset', 'Mikyx', 2],
        ['MADKOI', 'Movistar KOI', 'LEC', 'Myrwn', 'Elyoya', 'Jojopyun', 'Supa', 'Alvaro', 2],
        ['KC', 'Karmine Corp', 'LEC', 'Canna', 'Yike', 'kyeahoo', 'Caliste', 'Busio', 2],
        ['TL', 'Team Liquid', 'LCS', 'Morgan', 'Josedeodo', 'Quid', 'Yeon', 'CoreJJ', 1],
        ['C9', 'Cloud9', 'LCS', 'Thanatos', 'Blaber', 'Loki', 'Tactical', 'Vulcan', 2],
        ['LYON', 'LYON', 'LCS', 'Dhokla', 'Inspired', 'Saint', 'Berserker', 'Isles', 2],
        ['CFO', 'CTBC Flying Oyster', 'PCS', 'Rest', 'Shad0w', 'POUT', 'Doggo', 'Kino', 2],
        ['TSW', 'Team Secret Whales', 'PCS', 'Pun', 'Hizto', 'Dire', 'Eddie', 'Bie', 3],
        ['GAM', 'GAM Esports', 'VCS', 'Kiaya', 'Levi', 'Aress', 'Artemis', 'Elio', 3],
        ['FUR', 'FURIA', 'CBLOL', 'Guigo', 'Tatu', 'Tutsz', 'Ayu', 'JoJo', 3]
      ]
    }
  };

  // 转换为对象，便于引擎读取；同时反查国际选手履历（合并 MSI 与 Worlds 出场）
  const ROLES = ['TOP', 'JGL', 'MID', 'ADC', 'SUP'];
  const BY_YEAR = {};
  const CAREER = {};
  Object.keys(DATA).forEach(function (year) {
    const y = {};
    Object.keys(DATA[year]).forEach(function (type) {
      y[type] = DATA[year][type].map(function (r) {
        const roster = {};
        ROLES.forEach(function (role, i) { roster[role] = r[i + 3]; });
        return { code: r[0], name: r[1], region: r[2], tier: r[8] || 1, source: type, roster: roster, year: Number(year), event: type };
      });
      y[type].forEach(function (t) {
        ROLES.forEach(function (role) {
          const n = t.roster[role];
          if (!n) return;
          (CAREER[n] = CAREER[n] || []).push({ year: Number(year), code: t.code, name: t.name, region: t.region, role: role, event: t.event });
        });
      });
    });
    BY_YEAR[year] = y;
  });

  // 不跨赛事混池的原始列表（保持真实参赛名单语义）
  function rawForYear(year, type) {
    const y = BY_YEAR[String(year)];
    if (!y || !y[type]) return [];
    return y[type].slice();
  }

  // 当年非 LPL 真实五人池（按指定赛事优先，其次同年其它国际赛与联赛真实劲旅补足）
  // opts: { includeMscAsMsi: bool } 2020 年把 MSC 季中杯队伍并入 msi 优先池
  function poolForYear(year, type, opts) {
    opts = opts || {};
    const y = BY_YEAR[String(year)] || {};
    const primaryType = (type === 'msi' && year === 2020) ? 'msc' : type;
    const primary = (y[primaryType] || []).slice();
    const seen = {};
    const out = [];
    function pushList(list, source) {
      list.forEach(function (t) {
        const k = t.code || t.name;
        if (seen[k]) return;
        seen[k] = true;
        out.push(Object.assign({}, t, { poolSource: source }));
      });
    }
    pushList(primary, primaryType);
    pushList(type === 'msi' ? (y.worlds || []) : (y.msi || y.msc || []), type === 'msi' ? 'worlds' : 'msi');
    if (type === 'msi' && y.msc) pushList(y.msc, 'msc');
    return out;
  }

  // 兼容旧接口：优先当年对应赛事队伍，不足 7 支时并入同年另一赛事真实队伍
  function forYear(year, type) {
    return poolForYear(year, type).slice(0, 40);
  }

  function careerFor(name) {
    return (name && CAREER[name]) ? CAREER[name].slice() : null;
  }

  function allHandles() {
    return Object.keys(CAREER).sort();
  }

  const api = {
    data: BY_YEAR, forYear: forYear, rawForYear: rawForYear, poolForYear: poolForYear,
    careerFor: careerFor, allHandles: allHandles, roles: ROLES
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.RiftIntlRosters = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
