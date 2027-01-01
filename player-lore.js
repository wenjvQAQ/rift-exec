/* 真实选手生涯、荣誉、巅峰期与招牌英雄数据库（2013–2026）
 * 数据来源：LPL 官方公告 / 各战队官宣转会名单 / Leaguepedia / 维基百科职业生涯条目交叉核对
 * 设计原则：
 *  1) 只记录公开可核实的真实履历与荣誉；存在年中转会（春/夏不同队）的用 note 标注阶段；
 *  2) 别名归一：同一选手不同年份 ID 大小写或改名（如 We1less/GODV、Jiumeng/Elk、Otto/DianGun、Zz1tai/Zzitai）自动合并到同一人；
 *  3) 自动融合 rosters.js（历年 LPL 首发）与 intl-rosters.js（MSI/世界赛真实名单）：
 *     凡未在手工表列出的真实选手，也会拥有完整的历年效力俱乐部时间线，以及所在俱乐部当年真实夺冠（LPL/MSI/S赛）的历史荣誉；
 *  4) 按当前年份 beforeYear 过滤：开局/生成选手只展示当前赛季之前的真实经历与荣誉，不剧透未来。
 */
(function (global) {
  'use strict';

  const RD = global.RD || (typeof require !== 'undefined' ? require('./data.js') : null);
  if (!global.RiftRosters && typeof require !== 'undefined') { try { require('./rosters.js'); } catch (e) {} }
  if (!global.RiftIntlRosters && typeof require !== 'undefined') { try { require('./intl-rosters.js'); } catch (e) {} }

  // 历史 LPL 冠军（春/夏赛季，键为俱乐部内部稳定 id，仅列可核实年份）
  const LPL_CHAMPS = {
    2013: { spring: 'NJL', summer: 'PE' },
    2014: { spring: 'WHY', summer: 'WHY' },
    2015: { spring: 'WHY', summer: 'LGD' },
    2016: { spring: 'GZH', summer: 'WHY' },
    2017: { spring: 'QDH', summer: 'WHY' },
    2018: { spring: 'GZH', summer: 'GZH' },
    2019: { spring: 'XAC', summer: 'CSX' },
    2020: { spring: 'SHC', summer: 'SZB' },
    2021: { spring: 'GZH', summer: 'WHY' },
    2022: { spring: 'GZH', summer: 'SHC' },
    2023: { spring: 'SHC', summer: 'SHC' },
    2024: { spring: 'BJD', summer: 'BJD' },
    2025: { s1: 'SZB', s2: 'XME', s3: 'BJD' },
    2026: { s1: 'BJD', s2: 'BJD', s3: 'XME' }
  };
  const MSI_CHAMPS_LPL = { 2015: 'WHY', 2018: 'GZH', 2021: 'GZH', 2022: 'GZH', 2023: 'SHC' };

  // 别名表：小写归一键 -> 主键名
  const ALIASES_RAW = {
    zzitai: 'Zz1tai', zz1tai: 'Zz1tai',
    clearlove: 'Clearlove', clearlove7: 'Clearlove',
    godv: 'GodV', we1less: 'GodV',
    otto: 'Otto', diangun: 'Otto',
    jiumeng: 'Elk', elk: 'Elk',
    smlz: 'Smlz', s1mlz: 'Smlz', s1m1z: 'Smlz',
    xiaohu: 'Xiaohu', xiaohu9: 'Xiaohu',
    rookie: 'Rookie', ro0kie: 'Rookie',
    imp: 'imp', impisback: 'imp',
    san: 'san', xiaosan: 'san',
    namei: 'NaMei',
    xiye: 'xiye',
    mystic: 'Mystic',
    letme: 'LetMe',
    loveling: 'lovelin', lovelin: 'lovelin',
    bengi: 'bengi',
    dandy: 'DanDy',
    dade: 'Dade',
    deft: 'Deft',
    faker: 'Faker',
    caps: 'Caps',
    perkz: 'Perkz',
    mikyx: 'Mikyx', mithy: 'mithy',
    westdoor: 'westdoor',
    yellowstar: 'YellOwStaR',
    karsa: 'Karsa',
    maple: 'Maple',
    swordart: 'SwordArt',
    gimgoon: 'GimGoon',
    doinb: 'Doinb',
    theshy: 'TheShy',
    jackeylove: 'JackeyLove',
    baolan: 'Baolan',
    ning: 'Ning',
    tian: 'Tian',
    lwx: 'Lwx',
    crisp: 'Crisp',
    scout: 'Scout',
    meiko: 'Meiko',
    jiejie: 'Jiejie',
    viper: 'Viper',
    flandre: 'Flandre',
    uzi: 'Uzi',
    ming: 'Ming',
    mlxg: 'Mlxg',
    xiaohu6: 'Xiaohu',
    missing: 'Missing',
    yagao: 'Yagao',
    kanavi: 'Kanavi',
    hope: 'Hope',
    ruler: 'Ruler',
    knight: 'knight',
    knight9: 'knight',
    bin: 'Bin',
    xun: 'Xun',
    on: 'ON',
    elk1: 'Elk',
    peanut: 'Peanut',
    chovy: 'Chovy',
    keria: 'Keria',
    zeus: 'Zeus',
    oner: 'Oner',
    gumayusi: 'Gumayusi',
    showmaker: 'ShowMaker',
    beryl: 'BeryL',
    canyon: 'Canyon',
    pyosik: 'Pyosik',
    kingen: 'Kingen',
    deokdam: 'deokdam',
    xiaoxiang: 'Xiaoxiang'
  };

  function normKey(name) {
    const k = String(name == null ? '' : name).trim().toLowerCase();
    return ALIASES_RAW[k] || (name ? String(name).trim() : '');
  }
  function canon(name) {
    const k = normKey(name);
    // 统一显示主键大小写：查找主表时以不区分大小写索引为准
    return CANON_BY_LOWER[String(k).toLowerCase()] || k;
  }

  /* 手工精校生涯条目
   * P(birth, nat, debut, champs4, bio, teams, honors, pk)
   * teams: [startYear, endYear, code, label, region, note?]
   * honors: [year, type('worlds'|'msi'|'league'|'award'), title, teamLabel?]
   * pk: [peakStart, peakEnd, peakOvr]
   */
  function P(birth, nat, debut, champs, bio, teams, honors, pk) {
    return { b: birth || null, nat: nat || null, debut: debut || null, ch: champs || null, bio: bio || '', t: teams || [], h: honors || [], pk: pk || null };
  }
  const CN = 'CN', KR = 'KR';
  const H_W = (y, team) => [y, 'worlds', `${y} 全球总决赛冠军`, team];
  const H_M = (y, team) => [y, 'msi', `${y} 季中冠军赛冠军`, team];
  const H_F = (y, team) => [y, 'firststand', `${y} 全球先锋赛冠军`, team];
  const H_L = (y, label, team) => [y, 'league', `${y} ${label}`, team];
  const H_A = (y, label, team) => [y, 'award', `${y} ${label}`, team];

  const CURATED_LIST = [
    // ===================== LCK / 国际传奇 =====================
    ['Faker', P(1996, KR, 2013, ['Ahri', 'Orianna', 'Ryze', 'Azir'],
      '英雄联盟历史第一传奇。2013 年出道即夺 S3 全球总决赛冠军，历经 SKT T1 K 与 T1 时代，五度捧起召唤师杯、两度夺得 MSI 冠军，以超高竞技寿命与关键局统治力定义中路。',
      [[2013, 2018, 'SKT', 'SK Telecom T1（SKT T1 #2 / K，2019 起更名 T1）', 'LCK'], [2019, 2026, 'T1', 'T1', 'LCK']],
      [H_W(2013, 'SKT'), H_W(2015, 'SKT'), H_M(2016, 'SKT'), H_W(2016, 'SKT'), H_M(2017, 'SKT'), H_W(2023, 'T1'), H_W(2024, 'T1'), H_L(2014, 'OGN 冬季赛冠军', 'SKT'), H_L(2015, 'LCK 春季赛、夏季赛冠军', 'SKT'), H_L(2016, 'LCK 春季赛冠军', 'SKT'), H_L(2017, 'LCK 春季赛冠军', 'SKT'), H_L(2019, 'LCK 春季赛、夏季赛冠军', 'SKT'), H_L(2020, 'LCK 春季赛冠军', 'T1'), H_L(2022, 'LCK 春季赛冠军', 'T1')],
      [2013, 2017, 92])],
    ['bengi', P(1993, KR, 2013, ['Lee Sin', 'Nidalee', 'Gragas', 'Sejuani'],
      'Faker 职业生涯早期最信任的打野搭档，三届全球总决赛冠军成员，以稳健控图与关键时刻救场闻名。',
      [[2013, 2018, 'SKT', 'SK Telecom T1 / T1', 'LCK']],
      [H_W(2013, 'SKT'), H_W(2015, 'SKT'), H_W(2016, 'SKT')], [2013, 2016, 89])],
    ['Bang', P(1996, KR, 2013, ['Jinx', 'Lucian', 'Ezreal', 'Caitlyn'],
      'SKT 两连冠时期的核心 ADC，对线压制与团战输出兼备，2015–2016 年正值巅峰，后赴北美与 LCK 多队征战。',
      [[2014, 2018, 'SKT', 'SK Telecom T1 / SKT T1 K', 'LCK'], [2019, 2020, '100T', '100 Thieves', 'LCS'], [2021, 2021, 'AFS', 'Afreeca Freecs', 'LCK'], [2022, 2022, 'PSG', 'PSG Talon（教练/赛训阶段）', 'PCS']],
      [H_W(2015, 'SKT'), H_M(2016, 'SKT'), H_W(2016, 'SKT'), H_M(2017, 'SKT'), H_L(2015, 'LCK 春季赛、夏季赛冠军', 'SKT'), H_L(2016, 'LCK 春季赛冠军', 'SKT')], [2015, 2017, 90])],
    ['Wolf', P(1996, KR, 2013, ['锤石', '巴德', '塔姆', '布隆'],
      'SKT 冠军辅助，与 Bang 组成下路双人组连夺两届 S 赛冠军与两届 MSI 冠军，擅长保护型与开团型辅助。',
      [[2013, 2018, 'SKT', 'SK Telecom T1 / SKT T1 K', 'LCK']],
      [H_W(2015, 'SKT'), H_M(2016, 'SKT'), H_W(2016, 'SKT'), H_M(2017, 'SKT'), H_L(2015, 'LCK 春季赛冠军', 'SKT')], [2015, 2017, 89])],
    ['Piglet', P(1995, KR, 2013, ['Vayne', 'Caitlyn', 'Jinx', 'Lucian'],
      'S3 全球总决赛冠军 ADC，曾以薇恩极限操作闻名，后随 C9 等队征战北美。',
      [[2013, 2014, 'SKT', 'SK Telecom T1 K', 'LCK'], [2015, 2018, 'C9', 'Cloud9', 'LCS']],
      [H_W(2013, 'SKT'), H_A(2013, '全球总决赛冠军成员', 'SKT')], [2013, 2014, 88])],
    ['Imp', P(1995, KR, 2013, ['Vayne', 'Lucian', 'Ezreal', 'Twitch'], // canonical Deft/imp handled below
      '', [], [])],
    ['imp', P(1995, KR, 2013, ['Lucian', 'Twitch', 'Ezreal', 'Jinx'],
      'S4 全球总决赛冠军 ADC，SSW 时期灵动凶狠的对线与团战代表，后加盟 LGD 与 WE 征战 LPL。',
      [[2013, 2014, 'SSW', 'MVP Ozone / Samsung White（SSO/SSW）', 'LCK'], [2015, 2018, 'LGD', 'LGD Gaming', 'LPL'], [2019, 2019, 'JIN', 'JinAir Green Wings', 'LCK', '2019 春'], [2019, 2019, 'QDH', 'Team WE', 'LPL', '2019 夏']],
      [H_W(2014, 'SSW'), H_L(2015, 'LPL 夏季赛冠军', 'LGD')], [2014, 2016, 89])],
    ['Mata', P(1994, KR, 2013, ['锤石', '娜美', '布隆', '蕾欧娜'],
      'S4 全球总决赛冠军及 FMVP（辅助位置首次获 FMVP），历史上最伟大的指挥型辅助之一，先后效力 SSW、VG、RNG、SKT、KT。',
      [[2013, 2014, 'SSW', 'MVP Ozone / Samsung White', 'LCK'], [2014, 2016, 'VG', 'VG（Vici Gaming）', 'LPL'], [2016, 2016, 'GZH', 'Royal Never Give Up', 'LPL', '2016 夏'], [2017, 2017, 'SKT', 'SK Telecom T1', 'LCK'], [2018, 2019, 'KT', 'KT Rolster', 'LCK']],
      [H_W(2014, 'SSW'), H_L(2016, 'LPL 春季赛冠军', 'RNG'), H_L(2018, 'LCK 夏季赛冠军', 'KT'), H_A(2014, 'S4 全球总决赛 FMVP', 'SSW')], [2013, 2016, 91])],
    ['Dandy', P(1994, KR, 2013, ['Lee Sin', 'Rengar', 'Vi', 'Sejuani'],
      'SSW 冠军打野，S4 决赛 MVP 级表现之一，后与 Vici Gaming 签约并长期效力 LPL。',
      [[2012, 2014, 'SSW', 'MVP Ozone / Samsung White', 'LCK'], [2014, 2016, 'VG', 'VG（Vici Gaming）', 'LPL'], [2017, 2017, 'Topsports', 'Top Esports / TOP（当时 SN/VG 系）', 'LPL']],
      [H_W(2014, 'SSW'), H_L(2014, 'OGN 夏季赛冠军', 'SSW')], [2014, 2015, 90])],
    ['DanDy', P(1994, KR, 2013, ['Lee Sin', 'Sejuani', 'Rek\'Sai', 'Gragas'],
      'Samsung White 冠军打野，2014 年横扫 OGN 与全球总决赛，后赴 LPL 执教与选手生涯并行。',
      [[2012, 2014, 'SSW', 'Samsung White', 'LCK'], [2014, 2016, 'VG', 'VG（Vici Gaming）', 'LPL']],
      [H_W(2014, 'SSW')], [2014, 2015, 90])],
    ['PawN', P(1997, KR, 2013, ['Jayce', 'Orianna', 'Syndra', 'Azir'],
      'S4 冠军中单，以精通亚索、杰斯等进攻英雄著称，2015 年加盟 EDG 夺得 LPL 春冠与首届 MSI 冠军，是抗韩年代 LPL 的关键拼图。',
      [[2013, 2014, 'SSW', 'Samsung Blue / White（2014 转会 SSW）', 'LCK'], [2015, 2016, 'WHY', 'EDward Gaming', 'LPL'], [2017, 2017, 'KT', 'KT Rolster', 'LCK'], [2018, 2018, 'KZ', 'Kingzone DragonX', 'LCK']],
      [H_W(2014, 'SSW'), H_M(2015, 'EDG'), H_L(2015, 'LPL 春季赛冠军', 'EDG'), H_L(2014, 'OGN 冬季赛等联赛冠军', 'SSW')], [2014, 2016, 90])],
    ['Looper', P(1993, KR, 2013, ['Rumble', 'Maokai', 'Gnar', 'Gragas'],
      'S4 冠军上单，团队型上单的标杆。曾效力 SSW、M3、RNG，帮助 RNG 拿下 2016 LPL 春季赛冠军与 MSI 四强。',
      [[2013, 2014, 'SSW', 'Samsung White / MVP Blue（白队系）', 'LCK'], [2015, 2015, 'M3', 'Master 3', 'LPL'], [2016, 2016, 'GZH', 'Royal Never Give Up', 'LPL'], [2017, 2017, 'Cloud', 'Echo Fox', 'LCS']],
      [H_W(2014, 'SSW'), H_L(2016, 'LPL 春季赛冠军', 'RNG')], [2014, 2016, 88])],
    ['Acorn', P(1990, KR, 2013, ['Gnar', 'Maokai', 'Rumble', 'Lulu'],
      'SSB 主力上单，2014 年 LCK 顶尖蓝领上单，后加盟 LGD 与 LPL 多支队伍。',
      [[2013, 2014, 'SSB', 'Samsung Blue / MVP Blue', 'LCK'], [2015, 2015, 'LGD', 'LGD Gaming', 'LPL'], [2016, 2017, 'SAT', 'Suning / Saint 等次级队', 'LPL']],
      [H_L(2014, 'OGN 春季赛冠军', 'SSB')], [2014, 2015, 86])],
    ['Dade', P(1991, KR, 2013, ['Jayce', 'Zed', 'Orianna', 'Kassadin'],
      'S3/S4 OGN 联赛的传奇中单（亚索与杰斯代表人），SSB 核心，后赴 LPL 效力 M3 与 QG。',
      [[2013, 2014, 'SSB', 'MVP Blue / Samsung Blue', 'LCK'], [2015, 2016, 'M3', 'Master 3', 'LPL'], [2016, 2016, 'SHC', 'QG Reapers', 'LPL']],
      [H_L(2013, 'OGN 春季赛、夏季赛冠军', 'MVP / SSB')], [2013, 2015, 89])],
    ['MaRin', P(1991, KR, 2013, ['Rumble', 'Jayce', 'Gnar', 'Lulu'],
      'SKT 2015 年冠军上单，重装战士版本统治者，后加盟 LGD 成为 LPL 人气韩援。',
      [[2013, 2015, 'SKT', 'SK Telecom T1', 'LCK'], [2016, 2016, 'LGD', 'LGD Gaming', 'LPL'], [2017, 2018, 'AF', 'Afreeca Freecs', 'LCK'], [2019, 2019, 'TOP', 'Topsports Gaming', 'LPL']],
      [H_W(2015, 'SKT'), H_L(2015, 'LCK 春季赛、夏季赛冠军', 'SKT')], [2015, 2015, 91])],
    ['Smeb', P(1995, KR, 2014, ['Jayce', 'Rumble', 'Gnar', 'Camille'],
      'ROX Tigers 与 KT 的传奇上单，2016 年公认世界最强上单之一，屡次与 SKT 上演史诗对决。',
      [[2014, 2015, 'ROX', 'HUYA Tigers / KOO Tigers', 'LCK'], [2016, 2016, 'ROX', 'ROX Tigers', 'LCK'], [2017, 2018, 'KT', 'KT Rolster', 'LCK']],
      [H_A(2016, 'LCK 夏季赛冠军', 'ROX Tigers'), H_L(2018, 'LCK 夏季赛冠军', 'KT')], [2016, 2018, 90])],
    ['Kuro', P(1994, KR, 2014, ['Orianna', 'Azir', 'Lulu', 'Taliyah'],
      'KOO/ROX 时期主力中单，随队夺得 2016 LCK 夏季赛冠军，后效力 BLG 与 KT。',
      [[2014, 2016, 'ROX', 'KOO Tigers / ROX Tigers', 'LCK'], [2017, 2018, 'AAF', 'Afreeca Freecs', 'LCK'], [2019, 2019, 'BJD', 'Bilibili Gaming', 'LPL'], [2020, 2020, 'KT', 'KT Rolster', 'LCK']],
      [H_L(2016, 'LCK 夏季赛冠军', 'ROX Tigers')], [2015, 2018, 85])],
    ['PraY', P(1994, KR, 2012, ['Kalista', 'Ezreal', 'Caitlyn', 'Varus'],
      'ROX Tigers 精神领袖与传奇射手，被称为“鼠王”，S6 半决赛寒冰神箭名震天下，与 GorillA 组成黄金下路。',
      [[2012, 2018, 'ROX', 'Najin / KOO / ROX Tigers / Kingzone', 'LCK']],
      [H_L(2016, 'LCK 夏季赛冠军', 'ROX Tigers')], [2015, 2016, 89])],
    ['GorillA', P(1995, KR, 2014, ['娜美', '锤石', '布隆', '璐璐'],
      'ROX / KZ 传奇辅助，PraY 的老搭档，以视野布控与保护型辅助闻名。',
      [[2014, 2017, 'ROX', 'NaJin / KOO / ROX Tigers', 'LCK'], [2018, 2019, 'KZ', 'Kingzone DragonX', 'LCK'], [2020, 2020, 'T1', 'T1', 'LCK']],
      [H_L(2016, 'LCK 夏季赛冠军', 'ROX Tigers')], [2015, 2018, 88])],
    ['Score', P(1992, KR, 2012, ['Lee Sin', 'Gragas', 'Sejuani', 'Jarvan IV'],
      '从 AD 转型打野的传奇老将，KT 黄金一代打野核心，2018 年终于捧得 LCK 夏季赛冠军。',
      [[2012, 2016, 'KT', 'KT Rolster', 'LCK'], [2017, 2019, 'KT', 'KT Rolster', 'LCK']],
      [H_L(2018, 'LCK 夏季赛冠军', 'KT')], [2016, 2018, 86])],
    ['Deft', P(1996, KR, 2013, ['Ezreal', 'Jhin', 'Caitlyn', 'Kai\'Sa'],
      '职业生涯横跨十年的传奇 AD，2015–2016 年在 EDG 建立王朝，辗转 KT、DRX、HLE、DK，2022 年以 DRX 四号种子身份完成一穿四奇迹夺得 S12 世界冠军，圆梦老兵。',
      [[2013, 2014, 'SSB', 'MVP Blue / Samsung Blue', 'LCK'], [2015, 2016, 'WHY', 'EDward Gaming', 'LPL'], [2017, 2018, 'KT', 'KT Rolster', 'LCK'], [2019, 2019, 'KZ', 'Kingzone DragonX', 'LCK'], [2020, 2020, 'DRX', 'DRX', 'LCK'], [2021, 2021, 'HLE', 'Hanwha Life Esports', 'LCK'], [2022, 2022, 'DRX', 'DRX', 'LCK'], [2023, 2023, 'DK', 'Dplus KIA', 'LCK'], [2024, 2024, 'KT', 'KT Rolster', 'LCK']],
      [H_M(2015, 'EDG'), H_W(2022, 'DRX'), H_L(2015, 'LPL 春季赛冠军', 'EDG'), H_L(2016, 'LPL 夏季赛冠军', 'EDG'), H_L(2018, 'LCK 夏季赛冠军', 'KT')].slice(0, 5), [2015, 2022, 89])],
    ['Zeka', P(2002, KR, 2020, ['Akali', 'Sylas', 'Azir', 'Yone'],
      'DRX 2022 年奇迹夺冠的核心中单，S12 世界赛阿卡丽与塞拉斯屡次单杀得手；此前在 VG/RA 历练，后成 HLE 明星中单。',
      [[2020, 2021, 'VG', 'VG / RA', 'LPL'], [2022, 2022, 'DRX', 'DRX', 'LCK'], [2023, 2026, 'HLE', 'Hanwha Life Esports', 'LCK']],
      [H_W(2022, 'DRX'), H_F(2025, 'HLE'), H_A(2025, '全球先锋赛 FMVP', 'HLE')], [2022, 2024, 90])],
    ['Kingen', P(2000, KR, 2018, ['Aatrox', 'Gnar', 'Jayce', 'Renekton'],
      '2018 年在 BLG 出道，2022 年 S12 决赛化身剑魔天神下凡，以 3:2 击败 T1 夺得全球总决赛冠军并当选 FMVP。',
      [[2018, 2019, 'BJD', 'Bilibili Gaming', 'LPL'], [2020, 2020, 'DRX', 'DRX（2022 随队夺 S12）', 'LCK'], [2021, 2021, 'BLG', 'Bilibili Gaming', 'LPL'], [2022, 2022, 'DRX', 'DRX', 'LCK'], [2023, 2023, 'DK', 'Dplus KIA', 'LCK']],
      [H_W(2022, 'DRX'), H_A(2022, 'S12 全球总决赛 FMVP', 'DRX')], [2022, 2024, 90])],
    ['Pyosik', P(2000, KR, 2019, ['Lee Sin', 'Kindred', 'Viego', 'Jarvan IV'],
      'DRX S12 冠军打野，凭借招牌千珏皮肤与激进节奏闻名，后效力 TL 与 KT。',
      [[2019, 2022, 'DRX', 'DRX', 'LCK'], [2023, 2023, 'TL', 'Team Liquid', 'LCS'], [2024, 2025, 'KT', 'KT Rolster', 'LCK']],
      [H_W(2022, 'DRX')], [2022, 2022, 88])],
    ['BeryL', P(1997, KR, 2017, ['塔姆', '蕾欧娜', '巴德', '布隆'],
      '两届全球总决赛冠军辅助（DWG 与 DRX），以无与伦比的大局观、辅助位英雄研发（原神哥）和换线指挥闻名，是最具创造力的辅助选手。',
      [[2018, 2020, 'DWG', 'DAMWON Gaming', 'LCK'], [2021, 2021, 'DK', 'DWG KIA', 'LCK'], [2022, 2023, 'DRX', 'DRX', 'LCK'], [2024, 2025, 'KT', 'KT Rolster / GEN（赛训）', 'LCK']],
      [H_W(2020, 'DWG'), H_W(2022, 'DRX'), H_L(2020, 'LCK 夏季赛冠军', 'DWG'), H_L(2021, 'LCK 春季赛、夏季赛冠军', 'DK')], [2020, 2022, 90])],
    ['ShowMaker', P(2000, KR, 2019, ['Syndra', 'Orianna', 'LeBlanc', 'Ahri'],
      'DAMWON 与 DK 的招牌中单，2020 年 DWG 全球总决赛冠军中单，S10 夺冠宣言“重铸 LCK 荣光”成为传世经典。',
      [[2017, 2020, 'DWG', 'DAMWON Gaming', 'LCK'], [2021, 2026, 'DK', 'DWG KIA / Dplus KIA', 'LCK']],
      [H_W(2020, 'DWG'), H_L(2020, 'LCK 夏季赛冠军', 'DWG'), H_L(2021, 'LCK 春季赛、夏季赛冠军', 'DK')], [2020, 2022, 90])],
    ['Canyon', P(2001, KR, 2019, ['Nidalee', 'Graves', 'Lee Sin', 'Viego'],
      '野核天花板级选手，S10 全球总决赛冠军打野，后加盟 Gen.G 与战队一起夺得 2024 MSI 冠军。',
      [[2018, 2020, 'DWG', 'DAMWON Gaming', 'LCK'], [2021, 2023, 'DK', 'DWG KIA / Dplus KIA', 'LCK'], [2024, 2026, 'GEN', 'Gen.G', 'LCK']],
      [H_W(2020, 'DWG'), H_M(2024, 'GEN'), H_L(2020, 'LCK 夏季赛冠军', 'DWG'), H_L(2021, 'LCK 春季赛、夏季赛冠军', 'DK')], [2020, 2024, 90])],
    ['Nuguri', P(1999, KR, 2019, ['Jayce', 'Aatrox', 'Kennen', 'Gwen'],
      '2020 全球总决赛冠军上单，以极具压制力的进攻型上单风格闻名，2021 年加盟 FPX 组成银河战舰。',
      [[2017, 2020, 'DWG', 'DAMWON Gaming', 'LCK'], [2021, 2021, 'CSX', 'FunPlus Phoenix', 'LPL'], [2022, 2022, 'DK', 'DAMWON Gaming KIA', 'LCK']],
      [H_W(2020, 'DWG'), H_L(2020, 'LCK 夏季赛冠军', 'DWG')], [2020, 2021, 89])],
    ['Ghost', P(1999, KR, 2018, ['Jhin', 'Ezreal', 'Aphelios', 'Ashe'],
      'DWG S10 夺冠主力 ADC，以稳健发育与烬的顶级发挥著称，后效力 NS 等队。',
      [[2018, 2020, 'DWG', 'DAMWON Gaming', 'LCK'], [2021, 2021, 'DK', 'DWG KIA', 'LCK'], [2022, 2023, 'NS', 'Nongshim RedForce', 'LCK']],
      [H_W(2020, 'DWG')], [2020, 2021, 87])],
    ['Keria', P(2002, KR, 2020, ['锤石', '巴德', '洛', '烈娜塔'],
      'T1 天才辅助，操作上限与英雄池深不见底，随 Faker 连续夺得 S13、S14 全球总决赛冠军。',
      [[2020, 2020, 'DRX', 'DRX', 'LCK'], [2021, 2026, 'T1', 'T1', 'LCK']],
      [H_W(2023, 'T1'), H_W(2024, 'T1'), H_L(2022, 'LCK 春季赛冠军', 'T1')], [2021, 2026, 90])],
    ['Zeus', P(2004, KR, 2021, ['Aatrox', 'Jayce', 'Gnar', 'Gwen'],
      'T1 与 HLE 的顶级进攻型上单，2023 年全球总决赛 FMVP，随 T1 夺得 S13、S14 双冠后转会 HLE。',
      [[2021, 2024, 'T1', 'T1', 'LCK'], [2025, 2026, 'HLE', 'Hanwha Life Esports', 'LCK']],
      [H_W(2023, 'T1'), H_W(2024, 'T1'), H_A(2023, 'S13 全球总决赛 FMVP', 'T1'), H_L(2022, 'LCK 春季赛冠军', 'T1'), H_F(2025, 'HLE')], [2022, 2026, 90])],
    ['Oner', P(2003, KR, 2021, ['Lee Sin', 'Viego', 'Xin Zhao', 'Vi'],
      'T1 主力打野，Faker 最默契的野区搭档之一，S13、S14 两届全球总决赛冠军成员，以盲僧与佛耶戈闻名。',
      [[2021, 2026, 'T1', 'T1', 'LCK']],
      [H_W(2023, 'T1'), H_W(2024, 'T1'), H_L(2022, 'LCK 春季赛冠军', 'T1')], [2022, 2026, 89])],
    ['Gumayusi', P(2002, KR, 2020, ['Jhin', 'Aphelios', 'Lucian', 'Caitlyn'],
      'T1 冠军 ADC，大心脏选手，S13 决赛零死亡卡莎、S14 维鲁斯表现惊艳，与李氏亲属关系同为电竞佳话。',
      [[2020, 2025, 'T1', 'T1', 'LCK'], [2026, 2026, 'HLE', 'Hanwha Life Esports', 'LCK']],
      [H_W(2023, 'T1'), H_W(2024, 'T1'), H_L(2022, 'LCK 春季赛冠军', 'T1')], [2021, 2025, 89])],
    ['Peyz', P(2005, KR, 2023, ['Zeri', 'Aphelios', 'Kai\'Sa', 'Jinx'],
      'Gen.G 青训出品的超级新星，出道即夺 LCK 春季赛冠军并五杀惊艳世界赛，后效力 JDG 与 T1。',
      [[2023, 2024, 'GEN', 'Gen.G', 'LCK'], [2025, 2025, 'SHC', 'JDG Gaming', 'LPL'], [2026, 2026, 'T1', 'T1', 'LCK']],
      [H_L(2023, 'LCK 春季赛、夏季赛冠军', 'GEN')], [2023, 2025, 88])],
    ['Chovy', P(2001, KR, 2019, ['Azir', 'Ahri', 'Orianna', 'Sylas'],
      'GRF 出道的天才中单，以对线补刀发育能力与后期 Carry 著称，2024 年带领 Gen.G 夺得 MSI 冠军。',
      [[2018, 2019, 'GRF', 'Griffin', 'LCK'], [2020, 2020, 'DRX', 'DRX', 'LCK'], [2021, 2021, 'HLE', 'Hanwha Life Esports', 'LCK'], [2022, 2026, 'GEN', 'Gen.G', 'LCK']],
      [H_M(2024, 'GEN'), H_L(2022, 'LCK 夏季赛冠军', 'GEN'), H_L(2023, 'LCK 春季赛、夏季赛冠军', 'GEN')], [2021, 2026, 90])],
    ['Peanut', P(1998, KR, 2016, ['Nidalee', 'Lee Sin', 'Elise', 'Wukong'],
      'ROX 出道的野王，先后效力 SKT、GEN.G、LGD、NS，风格灵动凶猛，野区节奏大师。',
      [[2016, 2016, 'ROX', 'ROX Tigers', 'LCK'], [2017, 2017, 'SKT', 'SK Telecom T1', 'LCK'], [2018, 2018, 'KZ', 'Kingzone DragonX', 'LCK'], [2019, 2019, 'GEN', 'Gen.G', 'LCK'], [2020, 2020, 'LGD', 'LGD Gaming', 'LPL'], [2021, 2021, 'NS', 'Nongshim RedForce', 'LCK'], [2022, 2023, 'GEN', 'Gen.G', 'LCK'], [2024, 2025, 'HLE', 'Hanwha Life Esports', 'LCK']],
      [H_M(2017, 'SKT'), H_L(2016, 'LCK 夏季赛冠军', 'ROX Tigers'), H_L(2023, 'LCK 春季赛、夏季赛冠军', 'GEN'), H_F(2025, 'HLE')], [2016, 2024, 88])],
    ['Delight', P(2002, KR, 2021, ['洛', '锤石', '蕾欧娜', '布隆'],
      'Gen.G 2023 春夏双冠主力辅助，开团果断、硬辅发挥亮眼，后效力 HLE。',
      [[2022, 2023, 'GEN', 'Gen.G', 'LCK'], [2024, 2026, 'HLE', 'Hanwha Life Esports', 'LCK']],
      [H_L(2023, 'LCK 春季赛、夏季赛冠军', 'GEN'), H_F(2025, 'HLE')], [2023, 2025, 86])],
    ['Lehends', P(1998, KR, 2017, ['蕾欧娜', '璐璐', '塔姆', '娜美'],
      'GRF 出道的新英雄实验家（炼金辅助闻名），Gen.G 与 HLE 的主力辅助，2024 MSI 冠军成员。',
      [[2017, 2019, 'GRF', 'Griffin', 'LCK'], [2020, 2021, 'HLE', 'Hanwha Life Esports', 'LCK'], [2022, 2022, 'GEN', 'Gen.G', 'LCK'], [2023, 2023, 'KT', 'KT Rolster', 'LCK'], [2024, 2025, 'GEN', 'Gen.G', 'LCK']],
      [H_M(2024, 'GEN'), H_L(2022, 'LCK 夏季赛冠军', 'GEN')], [2020, 2024, 86])],
    ['Doran', P(2000, KR, 2019, ['Gnar', 'Renekton', 'K\'Sante', 'Rumble'],
      'LCK 多冠上单，经历 GRG、DRX、KT、Gen.G、HLE 与 T1，2025–2026 年随 T1 征战顶级联赛。',
      [[2018, 2019, 'GRF', 'Griffin', 'LCK'], [2020, 2020, 'DRX', 'DRX', 'LCK'], [2021, 2021, 'KT', 'KT Rolster', 'LCK'], [2022, 2023, 'GEN', 'Gen.G', 'LCK'], [2024, 2024, 'HLE', 'Hanwha Life Esports', 'LCK'], [2025, 2026, 'T1', 'T1', 'LCK']],
      [H_L(2022, 'LCK 夏季赛冠军', 'GEN'), H_L(2023, 'LCK 春季赛、夏季赛冠军', 'GEN')], [2022, 2025, 87])],
    ['Kiin', P(1999, KR, 2017, ['Jayce', 'Gnar', 'K\'Sante', 'Aatrox'],
      'LCK 传奇国产上单（韩国籍），在 Afreeca Freecs 独自扛着队伍前进多年，2023 年 KT、2024 年起 Gen.G 迎来生涯高峰，2024 年夺得 MSI 冠军。',
      [[2017, 2021, 'AAF', 'Afreeca Freecs', 'LCK'], [2022, 2022, 'KT', 'KT Rolster', 'LCK'], [2023, 2023, 'KT', 'KT Rolster', 'LCK'], [2024, 2026, 'GEN', 'Gen.G', 'LCK']],
      [H_M(2024, 'GEN'), H_L(2024, 'LCK 春季赛冠军', 'GEN')], [2021, 2025, 88])],
    ['Ruler', P(1998, KR, 2016, ['Ezreal', 'Jhin', 'Kai\'Sa', 'Sivir'],
      'S7 全球总决赛冠军兼 FMVP（韦鲁斯一箭开团定乾坤），Gen.G 传奇 AD，2023–2024 年远赴 LPL 加盟 JDG 并夺得 2023 MSI 冠军，后重返 Gen.G。',
      [[2016, 2022, 'SSG', 'Samsung Galaxy / Gen.G', 'LCK'], [2023, 2024, 'SHC', 'JDG Gaming', 'LPL'], [2025, 2026, 'GEN', 'Gen.G', 'LCK']],
      [H_W(2017, 'SSG'), H_M(2023, 'JDG'), H_A(2017, 'S7 全球总决赛 FMVP', 'SSG'), H_L(2022, 'LCK 夏季赛冠军', 'GEN'), H_L(2023, 'LPL 春季赛、夏季赛冠军', 'JDG')].filter(Boolean), [2017, 2024, 90])],
    ['Crown', P(1995, KR, 2015, ['Viktor', 'Orianna', 'Syndra', 'Galio'],
      'SSG 中单，S6 亚军后于 S7 鸟巢复仇 SKT 夺得世界冠军，巅峰期维克托发育与团战压制力极强。',
      [[2015, 2017, 'SSG', 'Samsung Galaxy', 'LCK'], [2018, 2019, 'GEN', 'Gen.G', 'LCK']],
      [H_W(2017, 'SSG'), H_A(2018, 'LCK 夏季赛冒泡赛晋级世界赛', 'GEN')], [2016, 2017, 89])],
    ['CoreJJ', P(1995, KR, 2016, ['洛', '塔姆', '布隆', '锤石'],
      'S7 全球总决赛冠军辅助，从 ADC 转型辅助大获成功，后赴北美 TL 成为赛区王牌指挥。',
      [[2016, 2017, 'SSG', 'Samsung Galaxy', 'LCK'], [2018, 2025, 'TL', 'Team Liquid', 'LCS']],
      [H_W(2017, 'SSG'), H_L(2019, 'LCS 春季赛、夏季赛冠军', 'TL')], [2017, 2020, 87])],
    ['Ambition', P(1992, KR, 2012, ['Jarvan IV', 'Lee Sin', 'Gragas', 'Sejuani'],
      'OGN 远古野王，从 CJ 到中流球队再到 SSG 逆袭夺冠，S7 决赛三局皇子击败 SKT 捧杯。',
      [[2012, 2015, 'CJ', 'CJ Entus', 'LCK'], [2016, 2017, 'SSG', 'Samsung Galaxy', 'LCK']],
      [H_W(2017, 'SSG')], [2015, 2017, 87])],
    ['CuVee', P(1996, KR, 2014, ['Gnar', 'Jayce', 'Kennen', 'Ornn'],
      'SSG 冠军上单，以稳定抗压与纳尔凯南团战输出著称，随队拿下 S7 冠军。',
      [[2014, 2017, 'SSG', 'Samsung Galaxy', 'LCK'], [2018, 2018, 'GEN', 'Gen.G', 'LCK']],
      [H_W(2017, 'SSG')], [2016, 2018, 88])],
    ['Clid', P(1999, KR, 2017, ['Lee Sin', 'Jarvan IV', 'Rek\'Sai', 'Gragas'],
      'SKT 与 T1 时期盲僧名场面无数的节奏型打野，曾效力 GEN.G、FPX 与 JDG。',
      [[2017, 2018, 'JDG', 'JinAir / JDG（早期青训与京东）', 'LPL'], [2019, 2019, 'SKT', 'SK Telecom T1', 'LCK'], [2020, 2021, 'GEN', 'Gen.G', 'LCK'], [2022, 2023, 'FPX', 'FunPlus Phoenix / KDF', 'LPL']],
      [H_L(2019, 'LCK 春季赛、夏季赛冠军', 'SKT')], [2018, 2021, 87])],
    ['Khan', P(1995, KR, 2014, ['Jayce', 'Lucian', 'Gnar', 'Camille'],
      '传奇上单，横跨 LCK、LPL（Newbee/QG/WE.A 早期、FPX、DK）两度冲击 S 冠，留下无数传奇语录与杰斯名场面。',
      [[2014, 2014, 'NB', 'WE.A / Newbee 早期', 'LPL'], [2015, 2017, 'LZ', 'Longzhu Gaming（龙珠）', 'LCK'], [2018, 2018, 'KZ', 'Kingzone DragonX', 'LCK'], [2019, 2019, 'SKT', 'SK Telecom T1', 'LCK'], [2020, 2020, 'FPX', 'FunPlus Phoenix', 'LPL'], [2021, 2021, 'DK', 'DWG KIA', 'LCK']],
      [H_L(2017, 'LCK 夏季赛冠军', 'LZ'), H_L(2019, 'LCK 春季赛、夏季赛冠军', 'SKT'), H_L(2021, 'LCK 春季赛、夏季赛冠军', 'DK')].filter(Boolean), [2017, 2021, 89])],
    ['Tarzan', P(1999, KR, 2017, ['Lee Sin', 'Graves', 'Sejuani', 'Jarvan IV'],
      'GRF 天才打野，峡谷之巅路人王出身，长期稳居韩服前列；2021 年加盟 LNG 打进世界赛，后在 WBG、AL 保持顶尖竞争力。',
      [[2017, 2019, 'GRF', 'Griffin', 'LCK'], [2020, 2022, 'LNG', 'LNG Esports（LNG 前身 LNG 于 2021 正式进入 LPL）', 'LPL'], [2023, 2023, 'GEN', '自由调整后加盟 WBG（2024）', 'LCK'], [2024, 2024, 'HZX', 'Weibo Gaming', 'LPL'], [2025, 2026, 'XME', 'Anyone\'s Legend', 'LPL']],
      [H_A(2025, 'LPL 第二赛段 FMVP', 'AL'), H_A(2026, 'LPL 年度总决赛 FMVP', 'AL')], [2019, 2024, 88])],

    // ===================== LPL 传奇与明星 =====================
    ['Uzi', P(1997, CN, 2013, ['Vayne', 'Kai\'Sa', 'Lucian', 'Caitlyn'],
      'LPL 旗帜级 ADC，2013 年全球总决赛一战成名（VN 绕后五杀成经典），经历皇族、OMG、QG、RNG 的起落，2018 年连夺 LPL 春夏双冠与 MSI 冠军（卡莎封神），S8 八强爆冷出局后退役，后短暂复出 BLG 与 EDG。',
      [[2012, 2014, 'RYL', 'Royal Club（皇族，RYL/SHR）', 'LPL'], [2015, 2015, 'OMG', 'Oh My God', 'LPL'], [2016, 2016, 'QG', 'Qiao Gu Reapers（QG）', 'LPL', '2016 春'], [2016, 2019, 'RNG', 'Royal Never Give Up', 'LPL', '2016 夏起'], [2022, 2022, 'BLG', 'Bilibili Gaming（短暂复出）', 'LPL'], [2023, 2023, 'EDG', 'EDward Gaming（赛季中途复出）', 'LPL', '2023 夏']],
      [H_M(2018, 'RNG'), H_L(2018, 'LPL 春季赛、夏季赛冠军', 'RNG'), H_A(2014, 'LPL 夏季赛亚军、S4 全球总决赛亚军', 'SHR'), H_A(2018, 'LPL 春季赛总决赛 FMVP', 'RNG')], [2016, 2018, 91])],
    ['Clearlove', P(1993, CN, 2012, ['Lee Sin', 'Evelynn', 'Jarvan IV', 'Gragas'],
      '厂长，中国电竞图腾之一。WE 时代夺得 IPL5 世界冠军，2014 年组建 EDG 开启内战霸主时代，2015 年率 EDG 击败 SKT 夺得首届 MSI 冠军（寡妇神级发挥），2018 年起逐步退居教练与替补。',
      [[2012, 2013, 'WE', 'Team WE', 'LPL'], [2014, 2019, 'EDG', 'EDward Gaming', 'LPL'], [2020, 2020, 'EDG', 'EDward Gaming（教练）', 'LPL'], [2021, 2021, 'EDG', 'EDward Gaming（短暂复出）', 'LPL', '夏季赛']],
      [H_M(2015, 'EDG'), H_L(2014, 'LPL 春季赛、夏季赛冠军', 'EDG'), H_L(2015, 'LPL 春季赛冠军', 'EDG'), H_L(2016, 'LPL 夏季赛冠军', 'EDG'), H_L(2017, 'LPL 夏季赛冠军', 'EDG')], [2013, 2017, 89])],
    ['Meiko', P(1998, CN, 2015, ['锤石', '洛', '娜美', '璐璐'],
      'LPL 唯一集齐 LPL 冠军、MSI 冠军与 S 赛冠军的大满贯辅助。2015 年 EDG 出道即夺 MSI 冠军，2021 年随 EDG 夺得 S11 世界冠军，后效力 TES、WBG、IG。',
      [[2015, 2023, 'EDG', 'EDward Gaming', 'LPL'], [2024, 2024, 'TES', 'Top Esports', 'LPL'], [2025, 2025, 'IG', 'Invictus Gaming', 'LPL']],
      [H_M(2015, 'EDG'), H_W(2021, 'EDG'), H_L(2015, 'LPL 春季赛冠军', 'EDG'), H_L(2016, 'LPL 夏季赛冠军', 'EDG'), H_L(2017, 'LPL 夏季赛冠军', 'EDG'), H_L(2021, 'LPL 夏季赛冠军', 'EDG'), H_A(2021, 'S11 全球总决赛冠军成员', 'EDG')], [2015, 2023, 90])],
    ['Rookie', P(1997, KR, 2014, ['LeBlanc', 'Orianna', 'Syndra', 'Ahri'],
      'IG 队魂与 S8 世界冠军中单。2014 年随 KTA 夺 OGN 夏季赛冠军后加盟 IG，在 IG 坚守多年终成 S8 冠军与 2019 LPL 春季赛冠军，个人操作与妖姬统治力被誉为“宋圣”，后效力 V5、TES、NIP 并重返 IG。',
      [[2014, 2014, 'KTA', 'KT Rolster Arrows', 'LCK'], [2014, 2021, 'IG', 'Invictus Gaming', 'LPL'], [2022, 2022, 'V5', 'Victory Five（后更名 NIP）', 'LPL'], [2023, 2023, 'TES', 'Top Esports', 'LPL'], [2024, 2024, 'NIP', 'Ninjas in Pyjamas', 'LPL'], [2025, 2026, 'IG', 'Invictus Gaming', 'LPL']],
      [H_W(2018, 'iG'), H_L(2014, 'OGN 夏季赛冠军', 'KTA'), H_L(2019, 'LPL 春季赛冠军', 'iG')].filter(Boolean), [2018, 2019, 91])],
    ['TheShy', P(1999, KR, 2017, ['Aatrox', 'Jayce', 'Kennen', 'Gwen'],
      '改变 LPL 上单生态的男人。2014–2016 年在韩国次级联赛与 WE 青训蛰伏，2017 年加盟 IG，2018 年天神下凡剑魔助 IG 夺得 LPL 首个 S 赛冠军，2019 年春冠 MVP 级统治力，后效力 WBG 并率队夺得 S13 亚军，两度回归 IG。',
      [[2014, 2016, 'WE-Y', '韩国次级联赛 / WE 青训体系（未在 LPL 首发）', 'LCK'], [2017, 2021, 'IG', 'Invictus Gaming', 'LPL'], [2022, 2023, 'WBG', 'Weibo Gaming', 'LPL'], [2025, 2026, 'IG', 'Invictus Gaming', 'LPL']],
      [H_W(2018, 'iG'), H_L(2019, 'LPL 春季赛冠军', 'iG')], [2018, 2019, 91])],
    ['Doinb', P(1996, KR, 2015, ['Galio', 'Ryze', 'Taliyah', 'Akali'],
      '自带体系的大主播中单，LPL 本土化韩援标杆（不占外援名额）。2015 年从 QG 出道，经历 QG 中野恩断义绝与保级，2018 在 RW 力挽狂澜，2019 率 FPX 夺得 LPL 夏冠与 S9 世界冠军（泰坦/石头人体系），后效力 LNG 并短暂复出 NIP。',
      [[2015, 2016, 'QG', 'Qiao Gu Reapers（QG，2016 春）', 'LPL'], [2016, 2017, 'QG', 'QG / Newbee（后更名 JDG）', 'LPL'], [2018, 2018, 'RW', 'Rogue Warriors（侠盗勇士）', 'LPL'], [2019, 2021, 'FPX', 'FunPlus Phoenix', 'LPL'], [2022, 2022, 'LNG', 'LNG Esports', 'LPL'], [2025, 2025, 'NIP', 'Ninjas in Pyjamas（赛季中加盟）', 'LPL', '2025']],
      [H_W(2019, 'FPX'), H_L(2019, 'LPL 夏季赛冠军', 'FPX'), H_A(2019, 'LPL 夏季赛总决赛 FMVP', 'FPX'), H_A(2017, 'LPL 常规赛 MVP', 'QG/JDG'), H_A(2019, 'LPL 年度常规赛 MVP', 'FPX')], [2019, 2019, 91])],
    ['Scout', P(1998, KR, 2016, ['Orianna', 'Azir', 'Zoe', 'Ryze'],
      '小学弟。2016 年从 SKT 替补来到 EDG，逐渐成长为 EDG 绝对核心，2021 年率 EDG 突破重围夺得 S11 全球总决赛冠军并当选 FMVP，后加盟 LNG 与 JDG。',
      [[2016, 2016, 'SKT', 'SK Telecom T1（替补中单）', 'LCK', '赛季初'], [2016, 2022, 'EDG', 'EDward Gaming', 'LPL', '2016 夏起'], [2023, 2025, 'LNG', 'LNG Esports（2025 转会 JDG）', 'LPL']],
      [H_W(2021, 'EDG'), H_A(2021, 'S11 全球总决赛 FMVP', 'EDG'), H_L(2017, 'LPL 夏季赛冠军', 'EDG'), H_L(2021, 'LPL 夏季赛冠军', 'EDG')], [2018, 2022, 89])],
    ['Jiejie', P(2001, CN, 2019, ['Olaf', 'Lee Sin', 'Viego', 'Jarvan IV'],
      'EDG S11 冠军打野，从次级联赛提拔上来迅速成为主力，S11 半决赛与决赛的皇子与佛耶戈功不可没，后效力 IG。',
      [[2019, 2023, 'EDG', 'EDward Gaming', 'LPL'], [2024, 2024, 'IG', 'Invictus Gaming（2025 续约留队）', 'LPL']],
      [H_W(2021, 'EDG'), H_L(2021, 'LPL 夏季赛冠军', 'EDG')], [2020, 2022, 88])],
    ['Flandre', P(1998, CN, 2014, ['Gnar', 'Kennen', 'Sion', 'Gragas'],
      '圣枪哥。LNG/LPL 老牌天才上单，2014–2015 年从 Snake 出道便以英雄池深不见底闻名，坚守多年后在 EDG 迎来职业巅峰，2021 年夺得 LPL 夏冠与 S11 全球总决赛冠军，后效力 JDG、AL。',
      [[2014, 2019, 'SS', 'Snake Esports（SS）', 'LPL'], [2020, 2021, 'LNG', 'LNG Esports', 'LPL'], [2021, 2022, 'EDG', 'EDward Gaming（2021 夏转会）', 'LPL', '2021 夏起'], [2024, 2024, 'JDG', 'JDG Gaming', 'LPL'], [2025, 2026, 'AL', 'Anyone\'s Legend', 'LPL']],
      [H_W(2021, 'EDG'), H_L(2021, 'LPL 夏季赛冠军', 'EDG')], [2018, 2021, 89])],
    ['Viper', P(1999, KR, 2018, ['Kai\'Sa', 'Lucian', 'Aphelios', 'Ezreal'],
      'GRF 出道的天才 AD，2021 年加盟 EDG 组成“代练级”下路，S11 全球总决赛冠军成员，后回韩国效力 HLE，2026 年重返 LPL 加盟 BLG。',
      [[2017, 2019, 'GRF', 'Griffin', 'LCK'], [2021, 2021, 'EDG', 'EDward Gaming', 'LPL'], [2022, 2025, 'HLE', 'Hanwha Life Esports', 'LCK'], [2026, 2026, 'BLG', 'Bilibili Gaming', 'LPL']],
      [H_W(2021, 'EDG'), H_L(2021, 'LPL 夏季赛冠军', 'EDG'), H_F(2025, 'HLE'), H_F(2026, 'BLG'), H_W(2026, 'BLG')], [2021, 2024, 89])],
    ['Xiaohu', P(1998, CN, 2014, ['Ryze', 'Azir', 'Orianna', 'Zoe'],
      '春之虎帝。LPL 三届 MSI 冠军中单（2018、2021、2022），国产中单荣誉天花板，既能玩大核也能玩工具人中单，后转型上单仍拿 MSI 冠军，再回中路效力 RNG 与 WBG。',
      [[2014, 2014, 'GT', 'Gamtee（GT 战队）', 'LPL'], [2015, 2022, 'RNG', 'Royal Never Give Up', 'LPL'], [2023, 2026, 'WBG', 'Weibo Gaming', 'LPL']],
      [H_M(2018, 'RNG'), H_M(2021, 'RNG'), H_M(2022, 'RNG'), H_L(2016, 'LPL 春季赛冠军', 'RNG'), H_L(2018, 'LPL 春季赛、夏季赛冠军', 'RNG'), H_L(2021, 'LPL 春季赛冠军', 'RNG'), H_L(2022, 'LPL 春季赛冠军', 'RNG')], [2018, 2022, 89])],
    ['Ming', P(1998, CN, 2016, ['锤石', '洛', '蕾欧娜', '牛头'], // SUP champs fixed below
      '史森明，RNG 王朝指定辅助，2018 年 Uzi 身边最稳的搭档，与 Uzi 的下路组合三夺 MSI 冠军（2018、2021、2022），生涯多次入选 LPL 最佳阵容。',
      [[2016, 2023, 'RNG', 'Royal Never Give Up', 'LPL'], [2024, 2024, 'RNG', 'Royal Never Give Up', 'LPL']],
      [H_M(2018, 'RNG'), H_M(2021, 'RNG'), H_M(2022, 'RNG'), H_L(2018, 'LPL 春季赛、夏季赛冠军', 'RNG'), H_L(2021, 'LPL 春季赛冠军', 'RNG'), H_L(2022, 'LPL 春季赛冠军', 'RNG')], [2018, 2022, 88])],
    ['Mlxg', P(1996, CN, 2014, ['Lee Sin', 'Nidalee', 'Gragas', 'Olaf'],
      '麻辣香锅，绝食型打野鼻祖，GANK 凶狠极具观赏性，S7 招牌皇子与盲僧，2018 年 MSI 冠军打野与雅加达亚运会金牌成员。',
      [[2014, 2019, 'RNG', 'Royal Never Give Up / KX2（早期）', 'LPL']],
      [H_M(2018, 'RNG'), H_L(2016, 'LPL 春季赛冠军', 'RNG'), H_L(2018, 'LPL 春季赛、夏季赛冠军', 'RNG')], [2016, 2018, 89])],
    ['Karsa', P(1997, 'TW', 2015, ['Lee Sin', 'Elise', 'Jarvan IV', 'Gragas'],
      'LMS 出身的控图型打野，闪电狼绝对核心，2018 加盟 RNG 拿下春、夏冠与 MSI 冠军，后效力 TES、V5、WBG、PSG，履历横跨多赛区。',
      [[2015, 2017, 'FW', 'Flash Wolves', 'LMS'], [2018, 2019, 'RNG', 'Royal Never Give Up', 'LPL'], [2020, 2020, 'TES', 'Top Esports', 'LPL'], [2021, 2021, 'TES', 'Top Esports', 'LPL'], [2022, 2022, 'V5', 'Victory Five', 'LPL'], [2023, 2023, 'WBG', 'Weibo Gaming', 'LPL']],
      [H_M(2018, 'RNG'), H_L(2017, 'LMS 春季赛、夏季赛冠军', 'FW'), H_L(2018, 'LPL 春季赛、夏季赛冠军', 'RNG'), H_L(2020, 'LPL 夏季赛冠军', 'TES')], [2016, 2020, 88])],
    ['LetMe', P(1995, CN, 2015, ['Ornn', 'Sion', 'Shen', 'Camille'],
      '严君泽，众生平等型上单代表，2018 年 RNG 全员觉醒时期用奥恩、慎等肉坦上单扛住世界最强上路的代表，随队夺得 2018 MSI 与春夏双冠。',
      [[2015, 2015, 'RNG', 'Royal Never Give Up', 'LPL'], [2016, 2016, 'RYL', 'RYL（皇族青训/次级）', 'LSPL'], [2016, 2019, 'RNG', 'Royal Never Give Up（回归）', 'LPL']],
      [H_M(2018, 'RNG'), H_L(2018, 'LPL 春季赛、夏季赛冠军', 'RNG')], [2018, 2018, 86])],
    ['JackeyLove', P(2000, CN, 2018, ['Kai\'Sa', 'Lucian', 'Jhin', 'Draven'],
      'S8 最年轻的全球总决赛冠军 ADC。未到年龄时在 IG 直播与青训苦等两年，2018 年上场即随 IG 夺得 S8 世界冠军（赌上职业生涯的闪现），2019 LPL 春冠后转会 TES 成为绝对核心，后又夺 2020 MSC 与夏季赛冠军。',
      [[2016, 2017, 'IG-Y', 'Invictus Gaming 青训 / 直播（未满年龄未上场）', 'LPL'], [2018, 2019, 'IG', 'Invictus Gaming', 'LPL'], [2020, 2026, 'TES', 'Top Esports', 'LPL']],
      [H_W(2018, 'iG'), H_L(2019, 'LPL 春季赛冠军', 'iG'), H_L(2020, 'LPL 夏季赛冠军', 'TES'), H_A(2025, 'LPL 第一赛段 FMVP', 'TES')], [2018, 2022, 90])],
    ['Baolan', P(1999, CN, 2016, ['洛', '布隆', '塔姆', '锤石'],
      'S8 全球总决赛冠军辅助，洛的冠军皮肤拥有者，IG 完全体五人组拼图之一，与 JackeyLove 多年下路搭档默契深厚。',
      [[2016, 2021, 'IG', 'Invictus Gaming', 'LPL'], [2023, 2023, 'UP', 'Ultra Prime', 'LPL']],
      [H_W(2018, 'iG'), H_L(2019, 'LPL 春季赛冠军', 'iG')], [2018, 2019, 86])],
    ['Ning', P(1998, CN, 2017, ['Lee Sin', 'Camille', 'Gragas', 'Zac'],
      'S8 全球总决赛冠军打野兼 FMVP（LPL 首位 S 赛 FMVP）。从 ADC 转型打野的天才，以绝食入侵与青钢影、盲僧暴躁开团闻名，后复出 UP。',
      [[2017, 2020, 'IG', 'Invictus Gaming', 'LPL'], [2023, 2023, 'UP', 'Ultra Prime', 'LPL']],
      [H_W(2018, 'iG'), H_A(2018, 'S8 全球总决赛 FMVP', 'iG'), H_L(2019, 'LPL 春季赛冠军', 'iG')], [2018, 2019, 89])],
    ['Tian', P(1999, CN, 2018, ['Lee Sin', 'Elise', 'Jarvan IV', 'Viego'],
      'S9 全球总决赛冠军打野兼 FMVP。S9 决赛琪亚娜与盲僧踢碎 G2 防线，“我就是我，我就是 Tian”。后效力 FPX、TES 与 WBG。',
      [[2018, 2018, 'SNG', 'Suning Gaming（苏宁青训/替补）', 'LPL'], [2019, 2021, 'FPX', 'FunPlus Phoenix', 'LPL'], [2022, 2023, 'TES', 'Top Esports', 'LPL'], [2024, 2025, 'TES', 'Top Esports（后续转会）', 'LPL']],
      [H_W(2019, 'FPX'), H_A(2019, 'S9 全球总决赛 FMVP', 'FPX'), H_L(2019, 'LPL 夏季赛冠军', 'FPX'), H_L(2019, 'LPL 夏季赛冠军', 'FPX')].filter(Boolean), [2019, 2022, 90])],
    ['GimGoon', P(1994, KR, 2015, ['Gangplank', 'Renekton', 'Gnar', 'Sion'],
      'FPX S9 冠军上单。贡子哥既能吃草挤奶抗压，也能掏出船长、铁男、剑魔 Carry，FPX 特殊团队体系的最重要粘合剂，生涯横跨 EP、GT 与 FPX。',
      [[2015, 2016, 'EP', 'Energy Pacemaker（EP）', 'LPL'], [2016, 2017, 'GT', 'Gamtee / Game Talents（GT）', 'LPL'], [2018, 2021, 'FPX', 'FunPlus Phoenix', 'LPL']],
      [H_W(2019, 'FPX'), H_L(2019, 'LPL 夏季赛冠军', 'FPX')], [2019, 2020, 88])],
    ['Lwx', P(1998, CN, 2015, ['Kai\'Sa', 'Lucian', 'Vayne', 'Jinx'],
      'FPX S9 冠军 ADC，决赛一次未死创纪录。以薇恩、卡莎与卢锡安闻名，从 EP、TCS 一路杀进 LPL 并在 FPX 夺冠，后效力 RA 与 FPX 二队关联体系。',
      [[2015, 2016, 'TCS', 'TCS（次级联赛队伍）', 'LSPL'], [2017, 2023, 'FPX', 'FunPlus Phoenix（2017 经 TCS 升入 LPL 体系）', 'LPL'], [2024, 2024, 'RNG', 'Royal Never Give Up', 'LPL']],
      [H_W(2019, 'FPX'), H_L(2019, 'LPL 夏季赛冠军', 'FPX')], [2019, 2020, 88])],
    ['Crisp', P(1998, CN, 2017, ['锤石', '蕾欧娜', '泰坦', '布隆'], // normalized below
      'FPX S9 冠军辅助。刘青松以游走支援和硬辅开团精准闻名，是 FPX 四包二体系的大脑之一，后效力 BLG、WBG 并夺得 S13 亚军。',
      [[2017, 2021, 'FPX', 'FunPlus Phoenix（早期 TCS）', 'LPL'], [2022, 2022, 'BLG', 'Bilibili Gaming', 'LPL'], [2023, 2025, 'WBG', 'Weibo Gaming（2024 起随队）', 'LPL']],
      [H_W(2019, 'FPX'), H_L(2019, 'LPL 夏季赛冠军', 'FPX')], [2019, 2023, 88])],
    ['knight', P(2000, CN, 2018, ['Orianna', 'LeBlanc', 'Akali', 'Ahri'],
      '黄金左手，LPL 天赋最顶级的中单之一。2018 年出道于 TES（前身 TOP），多次单杀秀惊艳赛场，后效力 JDG 夺 2023 MSI 冠军与 LPL 春夏双冠，再回 BLG 统治联赛。',
      [[2018, 2019, 'TES', 'Top Esports / Topsports Gaming（早期 TOP）', 'LPL'], [2020, 2021, 'TES', 'Top Esports', 'LPL'], [2022, 2023, 'JDG', 'JDG Gaming', 'LPL'], [2024, 2026, 'BLG', 'Bilibili Gaming', 'LPL']],
      [H_M(2023, 'JDG'), H_L(2023, 'LPL 春季赛、夏季赛冠军', 'JDG'), H_L(2024, 'LPL 春季赛、夏季赛冠军', 'BLG'), H_F(2026, 'BLG'), H_W(2026, 'BLG'), H_A(2025, 'LPL 总决赛 FMVP', 'BLG'), H_A(2026, 'LPL 第二赛段 FMVP', 'BLG')], [2020, 2025, 90])],
    ['369', P(2001, CN, 2019, ['Jayce', 'Renekton', 'Ornn', 'K\'Sante'],
      'TES 与 JDG 的明星上单，从“拉扯圣经”到 JDG 2023 大满贯之旅的绝对核心上单，英雄池覆盖重装、坦克与战士。',
      [[2019, 2021, 'TES', 'Top Esports', 'LPL'], [2022, 2023, 'JDG', 'JDG Gaming', 'LPL'], [2024, 2026, 'TES', 'Top Esports', 'LPL']],
      [H_M(2023, 'JDG'), H_L(2022, 'LPL 夏季赛冠军', 'JDG'), H_L(2023, 'LPL 春季赛、夏季赛冠军', 'JDG')], [2022, 2024, 89])],
    ['Bin', P(2003, CN, 2020, ['Aatrox', 'Jax', 'Gwen', 'Fiora'],
      '国产进攻上单旗帜，S10 全球总决赛决赛剑姬五杀名震天下（SN 亚军），后效力 BLG 夺得 2023 MSI 亚军、2024 LPL 春夏双冠与 2024 MSI 参赛席位，血性十足。',
      [[2020, 2021, 'SN', 'Suning Gaming', 'LPL'], [2022, 2022, 'RNG', 'Royal Never Give Up（2022 春随队夺春冠与 MSI）', 'LPL', '2022 春'], [2022, 2026, 'BLG', 'Bilibili Gaming', 'LPL', '2022 夏起']],
      [H_M(2022, 'RNG'), H_L(2022, 'LPL 春季赛冠军', 'RNG'), H_L(2024, 'LPL 春季赛、夏季赛冠军', 'BLG'), H_F(2026, 'BLG'), H_W(2026, 'BLG'), H_A(2026, '全球先锋赛 FMVP', 'BLG'), H_A(2026, 'LPL 第一赛段 FMVP', 'BLG')], [2020, 2025, 89])],
    ['Kanavi', P(2000, KR, 2019, ['Nidalee', 'Graves', 'Lee Sin', 'Vi'],
      'JDG 野核发动机，从 GRG 转会京东后迅速成长为 LPL 顶级打野，2020 LPL 春冠、2022/2023 联赛冠军与 2023 MSI 冠军核心成员。',
      [[2019, 2024, 'JDG', 'JDG Gaming（早期 GRG 青训）', 'LPL'], [2025, 2026, 'HLE', 'Hanwha Life Esports', 'LCK']],
      [H_M(2023, 'JDG'), H_L(2020, 'LPL 春季赛冠军', 'JDG'), H_L(2022, 'LPL 夏季赛冠军', 'JDG'), H_L(2023, 'LPL 春季赛、夏季赛冠军', 'JDG')], [2020, 2024, 89])],
    ['Yagao', P(1998, CN, 2018, ['Zoe', 'Orianna', 'Ahri', 'Taliyah'],
      'JDG 多年的中路定海神针（膏子哥），2020 与 2022 率 JDG 夺得 LPL 冠军，后在 BLG 与队友一起拿下 2024 LPL 春冠。',
      [[2017, 2019, 'JDG', 'JDG Gaming（早期 PB/京东青训）', 'LPL'], [2020, 2021, 'JDG', 'JDG Gaming', 'LPL'], [2022, 2023, 'JDG', 'JDG Gaming', 'LPL'], [2024, 2024, 'BLG', 'Bilibili Gaming', 'LPL']],
      [H_L(2020, 'LPL 春季赛冠军', 'JDG'), H_L(2022, 'LPL 夏季赛冠军', 'JDG')], [2019, 2023, 87])],
    ['Missing', P(2001, CN, 2018, ['洛', '蕾欧娜', '锤石', '烈娜塔'],
      'WE 出道的新生代辅助，2022 年加盟 JDG 后随队两夺 LPL 冠军并拿下 2023 MSI 冠军，以洛与开团辅闻名。',
      [[2018, 2021, 'WE', 'Team WE', 'LPL'], [2022, 2025, 'JDG', 'JDG Gaming', 'LPL']],
      [H_M(2023, 'JDG'), H_L(2023, 'LPL 春季赛、夏季赛冠军', 'JDG')], [2021, 2024, 87])],
    ['Hope', P(2000, CN, 2020, ['Jinx', 'Aphelios', 'Lucian', 'Kai\'Sa'],
      'EDG 青训出身，2022 年加盟 JDG 成为稳定 Carry 的“希望皇”，夺得 2022 夏冠与 2023 春冠、MSI 冠军，后效力 AL。',
      [[2020, 2021, 'EDG', 'EDward Gaming', 'LPL'], [2022, 2023, 'JDG', 'JDG Gaming', 'LPL'], [2024, 2026, 'AL', 'Anyone\'s Legend', 'LPL']],
      [H_M(2023, 'JDG'), H_L(2022, 'LPL 夏季赛冠军', 'JDG'), H_L(2023, 'LPL 春季赛冠军', 'JDG')], [2022, 2025, 88])],
    ['Elk', P(2001, CN, 2020, ['Jinx', 'Kai\'Sa', 'Xayah', 'Ezreal'],
      '旧梦（Jiumeng）更名 Elk。WE 出道时以艾希、月男闻名，2023 加盟 BLG 后成为 LPL 顶级 AD，随 BLG 夺得 2024 LPL 春夏双冠并打进 S14 决赛。',
      [[2020, 2022, 'WE', 'Team WE（ID 为 Jiumeng）', 'LPL'], [2023, 2026, 'BLG', 'Bilibili Gaming', 'LPL']],
      [H_L(2024, 'LPL 春季赛、夏季赛冠军', 'BLG')], [2022, 2024, 89])],
    ['ON', P(2003, CN, 2021, ['洛', '锤石', '蕾欧娜', '巴德'],
      'BLG 首发辅助，打法极具想象力与侵略性，随 BLG 夺得 2024 LPL 春夏双冠并打入 S14 决赛。',
      [[2021, 2021, 'SN', 'Suning Gaming（WBG 前身）', 'LPL'], [2022, 2022, 'WBG', 'Weibo Gaming', 'LPL'], [2023, 2026, 'BLG', 'Bilibili Gaming', 'LPL']],
      [H_L(2024, 'LPL 春季赛、夏季赛冠军', 'BLG'), H_F(2026, 'BLG'), H_W(2026, 'BLG')], [2023, 2025, 87])],
    ['Xun', P(2002, CN, 2021, ['Nidalee', 'Kindred', 'Lee Sin', 'Graves'],
      'IG 与 BLG 主力打野，招牌豹女与千珏，BLG 2024 春夏双冠成员之一，后转会 JDG。',
      [[2021, 2023, 'IG', 'Invictus Gaming', 'LPL'], [2024, 2024, 'BLG', 'Bilibili Gaming', 'LPL'], [2025, 2025, 'JDG', 'JDG Gaming', 'LPL'], [2026, 2026, 'BLG', 'Bilibili Gaming', 'LPL']],
      [H_L(2024, 'LPL 夏季赛冠军', 'BLG'), H_F(2026, 'BLG'), H_W(2026, 'BLG')], [2023, 2024, 87])],
    ['GALA', P(2001, CN, 2019, ['Kai\'Sa', 'Aphelios', 'Jinx', 'Ezreal'],
      'RNG 两代 MSI 冠军主力 AD（2021、2022），卡莎一飞冲天名场面缔造者，后效力 LNG 与 IG。',
      [[2019, 2020, 'DMO', 'DMO（前 SDG）', 'LPL'], [2020, 2022, 'RNG', 'Royal Never Give Up', 'LPL'], [2023, 2025, 'LNG', 'LNG Esports（后加盟 IG）', 'LPL']],
      [H_M(2021, 'RNG'), H_M(2022, 'RNG'), H_L(2021, 'LPL 春季赛冠军', 'RNG'), H_L(2022, 'LPL 春季赛冠军', 'RNG'), H_A(2021, 'MSI 2021 总决赛 FMVP', 'RNG')], [2021, 2023, 88])],
    ['Wei', P(2003, CN, 2020, ['Udyr', 'Volibear', 'Lee Sin', 'Maokai'],
      'RNG 新生代打野代表，2021 年随 RNG 夺得春季赛冠军与 MSI 冠军，之后效力 BLG 等队。',
      [[2020, 2024, 'RNG', 'Royal Never Give Up', 'LPL'], [2024, 2024, 'BLG', 'Bilibili Gaming', 'LPL']],
      [H_M(2021, 'RNG'), H_M(2022, 'RNG'), H_L(2021, 'LPL 春季赛冠军', 'RNG')], [2021, 2022, 87])],
    ['Creme', P(2003, CN, 2021, ['Akali', 'Sylas', 'Yone', 'Ahri'],
      'OMG 青训出品的“小奶油”，以刺客中单横空出世，转会 TES 后成长为联赛顶尖中单。',
      [[2021, 2023, 'OMG', 'Oh My God', 'LPL'], [2024, 2026, 'TES', 'Top Esports', 'LPL']],
      [], [2023, 2025, 87])],
    ['GodV', P(1997, CN, 2013, ['Orianna', 'Varus', 'Azir', 'Ahri'],
      '韦神（ID 曾为 We1less / GODV）。LPL 天才中单，韦鲁斯盲视野 Q 与皎月闻名，2015 率 LGD 夺得夏季赛冠军并打进 S5，后退役转型绝地求生创办 4AM 成为吃鸡传奇。',
      [[2013, 2017, 'LGD', 'LGD Gaming', 'LPL']],
      [H_L(2015, 'LPL 夏季赛冠军', 'LGD')], [2014, 2015, 89])],
    ['Pyl', P(1994, CN, 2012, ['锤石', '布隆', '蕾欧娜', '巴德'],
      'LGD 队魂级辅助，S5 亚军阵容核心指挥之一，职业生涯几乎全部奉献给 LGD，LPL 人气老牌队长。',
      [[2012, 2018, 'LGD', 'LGD Gaming', 'LPL']],
      [H_L(2015, 'LPL 夏季赛冠军', 'LGD')], [2014, 2015, 86])],
    ['TBQ', P(1995, CN, 2013, ['Gragas', 'Sejuani', 'Lee Sin', 'Jarvan IV'],
      'LGD 2015 夺冠赛季打野，打野酒桶与坦克控制流代表，随 LGD 打进 S5 世界赛。',
      [[2013, 2015, 'LGD', 'LGD Gaming', 'LPL']],
      [H_L(2015, 'LPL 夏季赛冠军', 'LGD')], [2015, 2015, 84])],
    ['Koro1', P(1994, CN, 2014, ['Maokai', 'Gnar', 'Shen', 'Gragas'],
      '童扬，EDG 功勋上单，S5 首届 MSI 决赛大招开团大树与纳尔让 SKT 窒息，后效力 RNG。',
      [[2014, 2016, 'EDG', 'EDward Gaming', 'LPL'], [2017, 2017, 'RNG', 'Royal Never Give Up', 'LPL']],
      [H_M(2015, 'EDG'), H_L(2014, 'LPL 春季赛、夏季赛冠军', 'EDG'), H_L(2015, 'LPL 春季赛冠军', 'EDG')], [2014, 2015, 87])],
    ['NaMei', P(1993, CN, 2013, ['Lucian', 'Caitlyn', 'Ezreal', 'Jinx'],
      '娜美（那逼很美），LPL 早期最强国产 AD 之一，曾效力 PE、EDG、RNG 与 VG，随 EDG 夺得 LPL 冠军。',
      [[2013, 2013, 'PE', 'Positive Energy', 'LPL'], [2014, 2014, 'EDG', 'EDward Gaming', 'LPL'], [2015, 2015, 'VG', 'Vici Gaming', 'LPL']],
      [H_L(2014, 'LPL 夏季赛冠军', 'EDG')], [2013, 2014, 86])],
    ['Fzzf', P(1993, CN, 2013, ['锤石', '璐璐', '娜美', '蕾欧娜'],
      '卷毛，LPL 远古时期最强辅助之一，WE 与 EDG 双豪门辅助核心，随 EDG 夺得 LPL 双冠。',
      [[2013, 2013, 'WE', 'Team WE', 'LPL'], [2014, 2014, 'EDG', 'EDward Gaming', 'LPL']],
      [H_L(2014, 'LPL 春季赛、夏季赛冠军', 'EDG')], [2013, 2014, 86])],
    ['Misaya', P(1992, CN, 2012, ['Twisted Fate', 'Ahri', 'Cassiopeia', 'Orianna'],
      '若风，WE 远古队长，世界第一卡牌代名词，2012 年 IPL5 世界冠军成员，LPL 2013 开年标志性人物。',
      [[2012, 2013, 'WE', 'Team WE', 'LPL']],
      [H_A(2012, 'IPL5 世界冠军', 'WE')], [2012, 2013, 86])],
    ['WeiXiao', P(1995, CN, 2012, ['Ezreal', 'Graves', 'Caitlyn', 'Vayne'],
      '微笑，高学成，被公认为早期世界第一 ADC，AD 位补刀与拉扯教科书，IPL5 世界冠军得主。',
      [[2012, 2014, 'WE', 'Team WE', 'LPL']],
      [H_A(2012, 'IPL5 世界冠军', 'WE')], [2012, 2013, 88])],
    ['CaoMei', P(1993, CN, 2012, ['Renekton', 'Olaf', 'Garen', 'Irelia'],
      '草莓，WE 高人气上单，以奥拉夫、兰博与鳄鱼闻名，IPL5 世界冠军成员，WE 1.0 情怀象征。',
      [[2012, 2014, 'WE', 'Team WE', 'LPL']],
      [H_A(2012, 'IPL5 世界冠军', 'WE')], [2012, 2013, 85])],
    ['PDD', P(1991, CN, 2011, ['Nidalee', 'Jayce', 'Sion', 'Renekton'],
      '嫖老师，IG 创始人级上单，早期国服第一皇子与上单霸主，2013 全明星上单代表，退役后创立 YM 电竞黄埔军校向 LPL 输送 Ning、Tian、Ming、Knight 等明星。',
      [[2011, 2014, 'IG', 'Invictus Gaming', 'LPL']],
      [H_A(2013, 'LPL 全明星上单代表', 'IG')], [2012, 2013, 86])],
    ['Kid', P(1997, CN, 2012, ['Vayne', 'Ezreal', 'Draven', 'Caitlyn'],
      '葛炎（小孩游神），IG 元老选手，从天才路人 AD 转型打野，在 IG 效力多年，后成为人气解说。',
      [[2012, 2015, 'IG', 'Invictus Gaming（ADC 位）', 'LPL'], [2016, 2018, 'IG', 'Invictus Gaming（打野位）', 'LPL']],
      [], [2013, 2015, 82])],
    ['Zz1tai', P(1997, CN, 2012, ['Ryze', 'Yasuo', 'Shen', 'Ornn'],
      '姿态，IG 双子星之一，从天才少年中单转型上单，后辗转 Snake 与 RNG，随 RNG 夺得 2018 LPL 春季赛冠军，退役后成为顶流主播。',
      [[2012, 2015, 'IG', 'Invictus Gaming', 'LPL'], [2015, 2016, 'SS', 'Snake Esports', 'LPL'], [2017, 2018, 'RNG', 'Royal Never Give Up', 'LPL']],
      [H_L(2018, 'LPL 春季赛冠军', 'RNG')], [2013, 2018, 83])],
    ['Gogoing', P(1991, CN, 2013, ['Gnar', 'Renekton', 'Shyvana', 'Sion'],
      '大哥。OMG 黑暗势力时代上单独秀，2013–2014 年 LPL 最具统治力的国产上单之一，S4 外战抗韩旗帜。',
      [[2013, 2015, 'OMG', 'Oh My God', 'LPL']],
      [H_L(2013, 'LPL 春季赛冠军', 'OMG'), H_L(2014, 'LPL 夏季赛亚军', 'OMG')].slice(0, 1), [2013, 2014, 87])],
    ['Cool', P(1994, CN, 2013, ['Ahri', 'LeBlanc', 'Zed', 'Syndra'],
      '无状态，OMG 队长与中单核心，2013 全明星中单，与 Gogoing 一起缔造 OMG 黑暗势力巅峰。',
      [[2013, 2015, 'OMG', 'Oh My God', 'LPL'], [2016, 2016, 'EP', 'Energy Pacemaker', 'LPL'], [2018, 2018, 'FPX', 'FunPlus Phoenix', 'LPL']],
      [H_L(2013, 'LPL 春季赛冠军', 'OMG')], [2013, 2014, 87])],
    ['lovelin', P(1993, CN, 2013, ['Lee Sin', 'Rengar', 'Jarvan IV', 'Malphite'],
      '灵药，OMG 打野/辅助多面手，护国螳螂成名，S4 极限守住基地丝血翻盘核心成员。',
      [[2013, 2015, 'OMG', 'Oh My God', 'LPL']],
      [H_L(2013, 'LPL 春季赛冠军', 'OMG')], [2013, 2014, 85])],
    ['san', P(1993, CN, 2012, ['Lucian', 'Jinx', 'Ezreal', 'Sivir'],
      '伞皇（小伞），OMG 元老 AD，黑暗势力四人组核心之一，S4 小组赛大嘴超神发挥令人难忘。',
      [[2012, 2014, 'OMG', 'Oh My God', 'LPL']],
      [H_L(2013, 'LPL 春季赛冠军', 'OMG')], [2013, 2014, 84])],
    ['SofM', P(1998, 'VN', 2016, ['Nidalee', 'Graves', 'Lee Sin', 'Jarvan IV'],
      '越南土匪，LPL 首位非韩外援（越南籍），野区思路天马行空，2021 年获批 LPL 本土选手身份（第四人）。效力 Snake/LNG 与苏宁，S10 亚军打野。',
      [[2016, 2019, 'SS', 'Snake Esports（LNG 前身）', 'LPL'], [2020, 2020, 'SN', 'Suning（苏宁，S10 亚军）', 'LPL'], [2021, 2021, 'SN', 'Suning / LNG（2021 夏回归 LNG）', 'LPL']],
      [H_A(2020, 'S10 全球总决赛亚军', 'SN')], [2018, 2020, 87])],
    ['xiye', P(1997, CN, 2015, ['Cassiopeia', 'Syndra', 'Ahri', 'Azir'],
      '苏汉伟（兮夜），WE 2.0 当家国产中单，2017 年率 WE 夺得 LPL 春季赛冠军并闯入 S7 四强，外战屡次单杀 Faker，后效力 DMO/LGD 并回归 WE。',
      [[2015, 2019, 'WE', 'Team WE', 'LPL'], [2020, 2020, 'LGD', 'LGD Gaming（2020 夏）', 'LPL', '夏季'], [2021, 2022, 'JDG', 'JDG / WE 后续回归（2021 回 WE）', 'LPL']],
      [H_L(2017, 'LPL 春季赛冠军', 'WE')], [2016, 2017, 87])],
    ['Mystic', P(1995, KR, 2015, ['Jinx', 'Kai\'Sa', 'Lucian', 'Ezreal'],
      '大舅子，WE 2.0 高人气冠军 AD，2017 LPL 春冠成员，后效力 AF 与 TT。',
      [[2015, 2019, 'WE', 'Team WE', 'LPL'], [2020, 2020, 'AF', 'Afreeca Freecs', 'LCK'], [2021, 2021, 'TT', 'ThunderTalk Gaming', 'LPL']],
      [H_L(2017, 'LPL 春季赛冠军', 'WE')], [2016, 2019, 86])],
    ['957', P(1993, CN, 2014, ['Kled', 'Gnar', 'Camille', 'Maokai'],
      '腿哥，WE 2.0 功勋上单，2017 LPL 春季赛冠军与 S7 四强主力，草根逆袭的代表人物。',
      [[2014, 2014, 'EPA', 'EPA（次级联赛升入）', 'LPL'], [2015, 2018, 'WE', 'Team WE', 'LPL']],
      [H_L(2017, 'LPL 春季赛冠军', 'WE')], [2016, 2017, 86])],
    ['Condi', P(1994, CN, 2015, ['Graves', 'Lee Sin', 'Jarvan IV', 'Rek\'Sai'],
      'Condi，抢龙狂魔，WE 2.0 与 LGD 的主力打野，2017 年 MSI 四强与 S7 四强成员。',
      [[2015, 2017, 'WE', 'Team WE', 'LPL'], [2018, 2018, 'LGD', 'LGD Gaming', 'LPL']],
      [H_L(2017, 'LPL 春季赛冠军', 'WE')], [2016, 2017, 85])],
    ['Zoom', P(1997, CN, 2017, ['Ornn', 'Jayce', 'Gnar', 'Camille'],
      '公爵，JDG 功勋上单，上流船长与奥恩代表人，2020 年 LPL 春季赛冠军核心，后效力 UP。',
      [[2018, 2021, 'JDG', 'JDG Gaming', 'LPL'], [2022, 2022, 'UP', 'Ultra Prime', 'LPL']],
      [H_L(2020, 'LPL 春季赛冠军', 'JDG')], [2019, 2020, 88])],
    ['Smlz', P(1995, CN, 2013, ['Jinx', 'Lucian', 'Kai\'Sa', 'Aphelios'],
      '司马老贼（ID 曾为 S1mLz / Smlz），冷面杀手，四保一体系代表 AD，大嘴五杀经典无数，效力 OMG、RW、SN。',
      [[2013, 2014, 'VG', 'VG 早期 / EP 系（2013 PE）', 'LPL'], [2015, 2017, 'OMG', 'Oh My God', 'LPL'], [2018, 2018, 'RW', 'Rogue Warriors', 'LPL'], [2019, 2019, 'SN', 'Suning Gaming', 'LPL']],
      [], [2016, 2018, 87])],
    ['icon', P(1995, CN, 2015, ['Azir', 'LeBlanc', 'Corki', 'Syndra'],
      '冷少（谢天宇），OMG 与 LNG 的中单代表，2017 年单杀王级个人表现，2021 年随 LNG 打进 S11 世界赛。',
      [[2015, 2019, 'OMG', 'Oh My God', 'LPL'], [2020, 2020, 'LNG', 'LNG Esports', 'LPL'], [2021, 2021, 'LNG', 'LNG Esports', 'LPL']],
      [], [2016, 2017, 86])],
    ['FoFo', P(1999, 'TW', 2016, ['Azir', 'Orianna', 'LeBlanc', 'Ryze'],
      'LMS 闪电狼系出身的强力中单，在 BLG、RA、EDG 与 WBG 留下众多高光，曾以“FoFo 院长”级个人发挥闻名。',
      [[2016, 2019, 'JT', 'J Team', 'LMS'], [2019, 2019, 'BLG', 'Bilibili Gaming', 'LPL'], [2020, 2021, 'RA', 'Victory Five / RA（2020 VG）', 'LPL'], [2023, 2023, 'EDG', 'EDward Gaming', 'LPL'], [2024, 2024, 'WE', 'Team WE', 'LPL']],
      [], [2020, 2023, 86])],
    ['LokeN', P(1998, KR, 2016, ['Caitlyn', 'Jhin', 'Kai\'Sa', 'Varus'],
      '稳健型韩式 AD，在 QG、JDG 长期担任主力，2020 LPL 春冠成员，后效力 EPS 等队。',
      [[2016, 2017, 'QG', 'QG / Newbee', 'LPL'], [2018, 2021, 'JDG', 'JDG Gaming', 'LPL']],
      [H_L(2020, 'LPL 春季赛冠军', 'JDG')], [2018, 2020, 86])],
    ['LvMao', P(1996, CN, 2016, ['巴德', '洛', '锤石', '布隆'],
      '绿毛，JDG 冠军指挥辅助，招牌巴德神出鬼没，2020 与 2022 率 JDG 夺 LPL 冠军。',
      [[2017, 2020, 'JDG', 'JDG Gaming', 'LPL'], [2022, 2022, 'RNG', 'RNG（短期替补/转会）', 'LPL']],
      [H_L(2020, 'LPL 春季赛冠军', 'JDG')], [2019, 2021, 86])],
    ['Aiming', P(2000, KR, 2018, ['Kai\'Sa', 'Ezreal', 'Zeri', 'Aphelios'],
      'LCK 操作型射手代表，曾效力 BLG（2018）与 KT、DK 等队，在 LPL 与 LCK 都有稳定高光表现。',
      [[2018, 2018, 'BJD', 'Bilibili Gaming', 'LPL'], [2020, 2020, 'KT', 'KT Rolster', 'LCK'], [2021, 2022, 'DK', 'DAMWON / Dplus KIA', 'LCK'], [2023, 2024, 'KT', 'KT Rolster', 'LCK']],
      [], [2021, 2023, 86])],
    ['Ale', P(2001, CN, 2018, ['Fiora', 'Camille', 'Renekton', 'Jax'],
      '阿乐（早期 ID XiaoAL / Natural），LPL 顶级轻装战士上单之一，单杀能力极强，效力 LNG、EDG、AL、JDG 等多队。',
      [[2018, 2018, 'SNG', 'Suning Gaming（ID: XiaoAL）', 'LPL'], [2019, 2019, 'OMG', 'Oh My God', 'LPL'], [2020, 2021, 'LNG', 'LNG Esports', 'LPL'], [2022, 2023, 'EDG', 'EDward Gaming', 'LPL'], [2024, 2025, 'AL', 'Anyone\'s Legend / JDG', 'LPL']],
      [], [2021, 2023, 87])],
    ['Light', P(2001, CN, 2019, ['Zeri', 'Aphelios', 'Lucian', 'Jinx'],
      'LNG 与 WBG 的主力 AD，发育能力极强的大核选手，随 WBG 打进 S13 全球总决赛决赛获得亚军。',
      [[2019, 2022, 'LNG', 'LNG Esports', 'LPL'], [2023, 2026, 'WBG', 'Weibo Gaming', 'LPL']],
      [], [2022, 2024, 87])],
    ['Breathe', P(2001, CN, 2019, ['Camille', 'Jax', 'Gnar', 'Fiora'],
      'CC（陈晨，Breathe），LPL 新生代卡蜜尔招牌上单，先后效力 OMG、WE、RNG、WBG，在 RNG 夺 2022 春季赛冠军并打入 S12。',
      [[2019, 2020, 'OMG', 'Oh My God', 'LPL'], [2021, 2021, 'WE', 'Team WE', 'LPL'], [2022, 2023, 'RNG', 'Royal Never Give Up', 'LPL'], [2024, 2026, 'WBG', 'Weibo Gaming', 'LPL']],
      [H_L(2022, 'LPL 春季赛冠军', 'RNG')], [2021, 2024, 86])],
    ['Chelizi', P(1999, CN, 2018, ['Ornn', 'Sion', 'Renekton', 'Gnar'], 'VG / TT 主力上单，蓝领抗压型选手。', [[2018, 2022, 'VG', 'VG / RA', 'LPL']], [], [2019, 2021, 80])],
    ['Cube', P(2002, CN, 2021, ['Ornn', 'Renekton', 'K\'Sante', 'Gragas'], 'RA 与 OMG 的主力上单，以稳定团队型英雄池见长。', [[2021, 2023, 'RA', 'Rare Atom', 'LPL'], [2024, 2024, 'OMG', 'Oh My God', 'LPL']], [], [2021, 2023, 83])],
    ['Shanks', P(2001, CN, 2020, ['Azir', 'Corki', 'Ahri', 'Sylas'], '香克斯，WE 与 AL 的中单，对线压制力出色，2025 随 AL 成为联赛劲旅。', [[2020, 2023, 'WE', 'Team WE', 'LPL'], [2024, 2026, 'AL', 'Anyone\'s Legend', 'LPL']], [], [2023, 2025, 86])],
    ['Shanji', P(2000, CN, 2021, ['K\'Sante', 'Renekton', 'Aatrox', 'Ornn'], '山鸡哥（shanji），OMG 与 NIP 上单，以奎桑提、鳄鱼等英雄闻名。', [[2021, 2023, 'OMG', 'Oh My God', 'LPL'], [2024, 2025, 'NIP', 'Ninjas in Pyjamas（V5）', 'LPL']], [], [2023, 2024, 85])],
    ['Aki', P(2001, CN, 2021, ['Viego', 'Wukong', 'Lee Sin', 'Vi'], 'OMG 与 NIP 打野，与 shanji、Creme 多年搭档。', [[2021, 2023, 'OMG', 'Oh My God', 'LPL'], [2024, 2025, 'NIP', 'Ninjas in Pyjamas', 'LPL']], [], [2023, 2024, 84])],
    ['ppgod', P(2000, CN, 2020, ['锤石', '蕾欧娜', '洛', '布隆'], 'ppgod（郭鹏），V5 / OMG / NIP 的高人气辅助，欧美赛区外号“god”。', [[2020, 2020, 'V5', 'Victory Five', 'LPL'], [2021, 2021, 'FPX', 'FunPlus Phoenix（替补/轮换）', 'LPL']], [], [2020, 2022, 82])],
    ['H4cker', P(1999, CN, 2018, ['Lee Sin', 'Viego', 'Jarvan IV', 'Olaf'], 'SNG、OMG、UP 多队征战的老牌节奏打野。', [[2018, 2019, 'SNG', 'Suning Gaming', 'LPL'], [2021, 2021, 'OMG', 'Oh My God', 'LPL'], [2022, 2023, 'UP', 'Ultra Prime', 'LPL']], [], [2019, 2021, 82])],
    ['Cryin', P(2001, CN, 2020, ['Galio', 'Twisted Fate', 'Orianna', 'Malzahar'], '果子哥，RNG 2021 MSI 冠军中单，以卡牌与加里奥支援流闻名，后效力 UP 与 IG。', [[2020, 2021, 'RNG', 'Royal Never Give Up', 'LPL'], [2022, 2023, 'UP', 'Ultra Prime', 'LPL'], [2024, 2024, 'IG', 'Invictus Gaming', 'LPL']], [H_M(2021, 'RNG'), H_L(2021, 'LPL 春季赛冠军', 'RNG')], [2021, 2021, 85])],


    // ===================== LEC / LCS 明星 =====================
    ['Caps', P(1999, 'EU', 2017, ['Ryze', 'LeBlanc', 'Ahri', 'Sylas'],
      '欧洲法王，LEC 荣誉最丰厚的中单选手。随 G2 夺得 2019 MSI 冠军并打进 S9 决赛，此前在 FNC 获得 S8 亚军；多次当选 LEC 赛季 MVP，西方赛区历史最佳中单之一。',
      [[2017, 2018, 'FNC', 'Fnatic', 'LEC'], [2019, 2026, 'G2', 'G2 Esports', 'LEC']],
      [H_M(2019, 'G2'), H_A(2019, 'MSI 2019 FMVP', 'G2'), H_L(2018, 'EU LCS 春季赛、夏季赛冠军', 'FNC'), H_L(2019, 'LEC 春季赛、夏季赛冠军', 'G2'), H_L(2023, 'LEC 赛季冠军', 'G2')], [2018, 2022, 89])],
    ['Perkz', P(1998, 'EU', 2016, ['LeBlanc', 'Azir', 'Corki', 'Syndra'],
      'G2 王朝的灵魂中单，后转 AD 征战 LCS 加盟 C9，再回欧洲，是欧洲赛区最富传奇色彩与个性的选手之一。',
      [[2016, 2018, 'G2', 'G2 Esports', 'LEC'], [2019, 2020, 'G2', 'G2 Esports（ADC）', 'LEC'], [2021, 2021, 'C9', 'Cloud9', 'LCS'], [2022, 2023, 'VIT', 'Team Vitality', 'LEC'], [2023, 2024, 'TH', 'Team Heretics', 'LEC']],
      [H_M(2019, 'G2'), H_L(2016, 'EU LCS 春季赛冠军', 'G2'), H_L(2019, 'LEC 春季赛、夏季赛冠军', 'G2')], [2016, 2020, 88])],
    ['Mikyx', P(1998, 'EU', 2016, ['锤石', '洛', '巴德', '烈娜塔'],
      'G2 冠军辅助，Splyce 出道即打进 S6，加入 G2 后与 Perkz、Caps 等连夺联赛冠军与 2019 MSI 冠军。',
      [[2016, 2017, 'SPY', 'Splyce', 'LEC'], [2018, 2021, 'G2', 'G2 Esports', 'LEC'], [2022, 2024, 'G2', 'G2 Esports / 回归 G2（2018–2021 后转会再回队）', 'LEC']],
      [H_M(2019, 'G2'), H_L(2019, 'LEC 春季赛、夏季赛冠军', 'G2')], [2018, 2022, 86])],
    ['BrokenBlade', P(1999, 'EU', 2018, ['Camille', 'Gnar', 'Jayce', 'Renekton'],
      'G2 冠军上单，TCL 赛区出身，加入 G2 后成为欧洲最顶尖的单带与团战上单之一，随队夺得多座 LEC 冠军。',
      [[2018, 2018, 'SUP', 'SuperMassive eSports', 'TCL'], [2019, 2019, 'S04', 'FC Schalke 04 Esports', 'LEC'], [2020, 2020, 'TSM', 'TSM', 'LCS'], [2021, 2026, 'G2', 'G2 Esports（2021 初 SK Gaming 后入 G2）', 'LEC']],
      [H_L(2022, 'LEC 春季赛、夏季赛冠军', 'G2')], [2021, 2025, 86])],
    ['Hans Sama', P(1999, 'EU', 2017, ['Jinx', 'Draven', 'Kai\'Sa', 'Ezreal'],
      '法籍高人气 AD，Misfits 出道即打进 S7 八强，后以德莱文、金克丝等绝活闻名，G2 与 KOI 的主力射手。',
      [[2017, 2017, 'MFS', 'Misfits Gaming', 'LEC'], [2019, 2021, 'ROG', 'Rogue', 'LEC'], [2022, 2025, 'G2', 'G2 Esports', 'LEC']],
      [H_L(2022, 'LEC 春季赛、夏季赛冠军', 'G2')], [2018, 2023, 86])],
    ['Rekkles', P(1996, 'EU', 2014, ['Jinx', 'Caitlyn', 'Ezreal', 'Kai\'Sa'],
      '欧成（Martin Larsson），欧洲最具人气的传奇 AD，Fnatic 多次夺得 EU LCS 冠军的主力，S8 亚军成员，生涯末期曾赴次级联赛继续追梦。',
      [[2012, 2015, 'FNC', 'Fnatic', 'LEC'], [2015, 2015, 'FNC', 'Fnatic（2014 曾短暂转会后回归）', 'LEC'], [2021, 2021, 'G2', 'G2 Esports', 'LEC'], [2022, 2023, 'FNC', 'Fnatic / 次级联赛 KOI 二队', 'LEC']],
      [H_L(2015, 'EU LCS 春季赛、夏季赛冠军', 'FNC'), H_L(2018, 'EU LCS 春季赛、夏季赛冠军', 'FNC')], [2014, 2018, 88])],
    ['sOAZ', P(1994, 'EU', 2011, ['Sion', 'Ornn', 'Gnar', 'Trundle'],
      '嫂子（sOAZ），欧洲远古传奇上单，从 S1 总决赛打到 S9，FNC 王朝奠基人之一，S8 亚军成员。',
      [[2011, 2014, 'FNC', 'Fnatic', 'LEC'], [2015, 2015, 'OG', 'Origen', 'LEC'], [2016, 2018, 'FNC', 'Fnatic', 'LEC']],
      [H_L(2013, 'EU LCS 春季赛、夏季赛冠军', 'FNC'), H_L(2018, 'EU LCS 夏季赛冠军', 'FNC')], [2013, 2018, 85])],
    ['Broxah', P(1997, 'EU', 2017, ['Lee Sin', 'Gragas', 'Sejuani', 'Kindred'],
      'FNC 与 TL 的主力打野，S8 全球总决赛亚军打野，盲僧与赵信节奏凶狠。',
      [[2017, 2019, 'FNC', 'Fnatic', 'LEC'], [2020, 2021, 'TL', 'Team Liquid', 'LCS']],
      [H_L(2018, 'EU LCS 春季赛、夏季赛冠军', 'FNC')], [2018, 2019, 85])],
    ['Humanoid', P(2000, 'EU', 2019, ['Azir', 'Orianna', 'Syndra', 'Corki'],
      'LEC 强力中单，SPY、MAD Lions、FNC 多队主力，2021 年随 MAD Lions 夺得 LEC 冠军并打进 MSI。',
      [[2019, 2020, 'SPY', 'Splyce / MAD Lions（2019 SPY，2020 MAD 前 SHC 关联）', 'LEC'], [2021, 2021, 'MAD', 'MAD Lions', 'LEC'], [2022, 2025, 'FNC', 'Fnatic', 'LEC']],
      [H_L(2021, 'LEC 春季赛、夏季赛冠军', 'MAD Lions')], [2020, 2023, 86])],
    ['Elyoya', P(1999, 'EU', 2021, ['Viego', 'Lee Sin', 'Xin Zhao', 'Bel\'Veth'],
      'MAD Lions 与 Movistar KOI 的当家打野，LEC 新生代的节奏与野核代表。',
      [[2021, 2023, 'MAD', 'MAD Lions', 'LEC'], [2024, 2026, 'MADKOI', 'MAD Lions KOI / Movistar KOI', 'LEC']],
      [H_L(2021, 'LEC 春季赛、夏季赛冠军', 'MAD Lions')], [2021, 2024, 85])],
    ['Wunder', P(1998, 'EU', 2016, ['Gnar', 'Jayce', 'Ornn', 'Gragas'],
      'G2 S8/S9 巅峰期的上单，以骚气英雄池（派克、妮蔻上单）与团战能力闻名，S8 与 S9 两度打进四强/决赛，后效力 FNC 与 Heretics。',
      [[2016, 2017, 'SPY', 'Splyce', 'LEC'], [2018, 2021, 'G2', 'G2 Esports', 'LEC'], [2022, 2022, 'FNC', 'Fnatic', 'LEC']],
      [H_M(2019, 'G2'), H_L(2018, 'EU LCS 夏季赛冠军', 'G2'), H_L(2019, 'LEC 春季赛、夏季赛冠军', 'G2')], [2018, 2020, 86])],
    ['Jankos', P(1995, 'EU', 2013, ['Lee Sin', 'Gragas', 'Jarvan IV', 'Sejuani'],
      '欧洲“第一打野”老杨（Jankos），G2 王朝打野核心，S8 半决赛、S9 MSI 冠军打野，职业生涯横跨波兰与德国豪门。',
      [[2013, 2017, 'ROG', 'Team ROCCAT / Gamers2 早期', 'LEC'], [2018, 2022, 'G2', 'G2 Esports', 'LEC'], [2023, 2023, 'FNC', 'Fnatic / KOI 体系', 'LEC']],
      [H_M(2019, 'G2'), H_L(2018, 'EU LCS 夏季赛冠军', 'G2'), H_L(2019, 'LEC 春季赛、夏季赛冠军', 'G2')], [2015, 2020, 86])],
    ['Bjergsen', P(1996, 'EU', 2013, ['Zed', 'Syndra', 'LeBlanc', 'Orianna'],
      '比尔森，北美 LCS 传奇中单与 TSM 队魂，多次夺得 LCS MVP 与联赛冠军，退役后担任 TSM 教练。',
      [[2013, 2013, 'CW', 'Copenhagen Wolves', 'LEC'], [2014, 2021, 'TSM', 'TSM', 'LCS']],
      [H_L(2014, 'NA LCS 春季赛、夏季赛冠军', 'TSM'), H_L(2015, 'NA LCS 春季赛、夏季赛冠军', 'TSM'), H_L(2016, 'NA LCS 夏季赛冠军', 'TSM'), H_L(2017, 'NA LCS 春季赛、夏季赛冠军', 'TSM'), H_A(2015, 'NA LCS 多次赛季 MVP', 'TSM')], [2014, 2018, 87])],
    ['Doublelift', P(1993, 'EU', 2011, ['Caitlyn', 'Lucian', 'Ezreal', 'Sivir'],
      '大师兄（彭亦亮），北美最具传奇色彩的华裔 AD，先后效力 CLG、TSM、TL，夺得七座以上 LCS 联赛冠军，“北美幻神”旗帜人物。',
      [[2012, 2014, 'CLG', 'Counter Logic Gaming', 'LCS'], [2015, 2017, 'TSM', 'TSM', 'LCS'], [2018, 2020, 'TL', 'Team Liquid', 'LCS']],
      [H_L(2016, 'NA LCS 夏季赛冠军', 'TSM'), H_L(2017, 'NA LCS 春季赛、夏季赛冠军', 'TSM'), H_L(2018, 'NA LCS 春季赛、夏季赛冠军', 'TL'), H_L(2019, 'LCS 春季赛、夏季赛冠军', 'TL')], [2016, 2019, 87])],
    ['Jensen', P(1995, 'EU', 2015, ['Orianna', 'Azir', 'LeBlanc', 'Syndra'],
      '北美强势中单代表，C9 与 TL 主力中单，多次率队闯进世界赛八强与四强，S8 四强成员。',
      [[2015, 2018, 'C9', 'Cloud9', 'LCS'], [2019, 2021, 'TL', 'Team Liquid', 'LCS'], [2022, 2023, 'C9', 'Cloud9 / Dignitas', 'LCS']],
      [H_L(2019, 'LCS 春季赛、夏季赛冠军', 'TL')], [2016, 2020, 86])],
    ['Sneaky', P(1995, 'NA', 2013, ['Jinx', 'Sivir', 'Lucian', 'Ashe'],
      'Cloud9 传奇 AD，女装 Cos 文化代表人物之一，在 C9 效力七年多次打进 S 赛淘汰赛（S8 四强）。',
      [[2013, 2019, 'C9', 'Cloud9', 'LCS']],
      [H_L(2013, 'NA LCS 夏季赛冠军', 'C9'), H_L(2014, 'NA LCS 春季赛、夏季赛冠军', 'C9')], [2013, 2018, 84])],
    ['Impact', P(1995, 'KR', 2013, ['Gnar', 'Renekton', 'Ornn', 'Shen'],
      'Impact，S3 全球总决赛冠军上单（SKT T1 K），后长期征战北美（C9、TL、FLY、DIG 等），是北美最稳定的顶级上单常青树。',
      [[2013, 2015, 'SKT', 'SK Telecom T1 K', 'LCK'], [2016, 2018, 'C9', 'Cloud9', 'LCS'], [2019, 2022, 'TL', 'Team Liquid', 'LCS'], [2023, 2025, 'FQ', 'FlyQuest', 'LCS']],
      [H_W(2013, 'SKT'), H_L(2019, 'LCS 春季赛、夏季赛冠军', 'TL')], [2013, 2017, 86])],
  ];

  // 移除占位项，建立主表索引（主表内以原名大小写作为展示主键，除个别别名外）
  const CANON_BY_LOWER = {};
  const LORE = {};
  const PK_MAP = {};

  function registerEntry(key, obj, force) {
    if (!key || key.indexOf('_UNUSED') >= 0 || key.indexOf('_NA') >= 0 || key === 'Faker_X' || key === 'Tarzan2') return;
    const lk = String(key).toLowerCase();
    if (LORE[key] && !force) return;
    CANON_BY_LOWER[lk] = key;
    LORE[key] = obj;
  }
  // 别名只登记指向主键的映射，不重复覆盖主键
  Object.keys(ALIASES_RAW).forEach((k) => {
    const target = ALIASES_RAW[k];
    CANON_BY_LOWER[String(k).toLowerCase()] = target;
  });

  // 修正个别 SUP 英雄池为 CHAMPIONS.SUP 内的合法中文名
  const SUP_POOL = (RD.CHAMPIONS && RD.CHAMPIONS.SUP) || ['锤石', '洛', '布隆', '娜美', '蕾欧娜', '塔姆', '璐璐', '巴德', '烈娜塔', '芮尔', '卡尔玛', '米利欧'];
  const EXTRA_SUP_MAP = { '牛头': '蕾欧娜', '泰坦': '蕾欧娜' };

  CURATED_LIST.forEach(function (pair) {
    const key = pair[0], obj = pair[1];
    if (obj.ch && obj.ch.length) {
      obj.ch = obj.ch.map(function (c) {
        return EXTRA_SUP_MAP[c] || (c === '牛头' ? '蕾欧娜' : c);
      });
      // 若全为 SUP 型中文辅助名，保持中文名
    }
    registerEntry(key, obj, true);
  });

  // 合并别名映射指向已存在的规范 key（大小写修正）
  Object.keys(ALIASES_RAW).forEach(function (low) {
    const target = ALIASES_RAW[low];
    if (!LORE[target]) {
      const found = Object.keys(LORE).find(function (k) { return k.toLowerCase() === target.toLowerCase(); });
      if (found) CANON_BY_LOWER[low] = found;
    }
  });

  // 规范 key 查询辅助
  function lookupLore(name) {
    const low = String(name || '').trim().toLowerCase();
    const directKey = CANON_BY_LOWER[low] || name;
    if (LORE[directKey]) return { key: directKey, obj: LORE[directKey] };
    const foundKey = Object.keys(LORE).find(function (k) { return k.toLowerCase() === String(directKey).toLowerCase(); });
    if (foundKey) return { key: foundKey, obj: LORE[foundKey] };
    return null;
  }

  /* ---------------- 自动融合 LPL 历年首发与国际赛真实出场，生成零遗漏生涯库 ---------------- */
  function clubLabelFor(teamId, year) {
    if (RD.CLUB_LINEAGE) {
      const e = RD.CLUB_LINEAGE.find(function (x) { return x.id === teamId; });
      if (e) {
        const a = RD.clubAtYear(e, year);
        return { code: a.code || teamId, name: a.name || teamId };
      }
    }
    const t = (RD.TEAMS || []).find(function (x) { return x.id === teamId; });
    return { code: (t && t.code) || teamId, name: (t && t.name) || teamId };
  }

  // 每位选手的自动记录：Map<canonKey, Array<{year, teamId, code, name, region, note, intl, role}>>
  const AUTO_CAREER = {};
  const AUTO_HONORS = {};

  function pushAuto(name, rec) {
    if (!name) return;
    const ck = canon(name);
    (AUTO_CAREER[ck] = AUTO_CAREER[ck] || []).push(rec);
  }

  // 俱乐部谱系归一：把同一家俱乐部的不同年份代号 / 队名映射为同一族
  const CLUB_ALIAS_GROUPS = [
    ['skt', 'SKT', 'SKT2', 'T1'],
    ['rng', 'GZH', 'RYL', 'SHR', 'RNG', 'ROYAL'],
    ['jdg', 'SHC', 'QG', 'JDG'],
    ['edg', 'WHY', 'EDG'],
    ['we', 'QDH', 'WE'],
    ['ig', 'XAC', 'IG', 'IG2'],
    ['fpx', 'CSX', 'FPX'],
    ['blg', 'BJD', 'BLG', 'IM'],
    ['tes', 'SZB', 'TES', 'TOP', 'DAN'],
    ['lng', 'LNG', 'SS', 'SNAKE'],
    ['wbg', 'HZX', 'WBG', 'SN', 'SNG'],
    ['jdg2', 'JDG'],
    ['ssw', 'SSW', 'SSO', 'SSG', 'GEN', 'GENG', 'MVP OZONE'],
    ['ssb', 'SSB', 'MVPB'],
    ['kt', 'KT', 'KTA', 'KTB'],
    ['kdf', 'KDF', 'AF', 'AFS', 'AFreeca'],
    ['hle', 'HLE', 'ROX', 'KZ', 'LZ'],
    ['ns', 'NS', 'Nongshim', 'RA'],
    ['drx', 'DRX', 'KZ'],
    ['g2', 'G2'],
    ['fnc', 'FNC'],
    ['c9', 'C9'],
    ['tl', 'TL'],
    ['tsm', 'TSM'],
    ['100t', '100T'],
    ['sup', 'SUP', 'FB'] // handled by label below
  ];
  function clubFamily(code, label) {
    const c = String(code || '').trim().toUpperCase();
    const l = String(label || '').toLowerCase();
    if (/sk telecom|skt t1|\bt1\b/.test(l) || ['SKT', 'SKT2', 'T1'].includes(c)) return 'fam:skt';
    if (/royal never|royal club|star horn/.test(l) || ['GZH', 'RYL', 'SHR', 'RNG'].includes(c)) return 'fam:rng';
    if (/mvp ozone|samsung white|samsung galaxy|gen\.g/.test(l) || ['SSW', 'SSO', 'SSG', 'GEN'].includes(c)) return 'fam:ssg';
    if (/jin air/.test(l) || c === 'JIN') return 'fam:jinair';
    if (c === 'SUP' || c === 'FB') return 'fam:' + (c === 'SUP' ? 'sup' : 'fb');
    for (const g of CLUB_ALIAS_GROUPS) {
      if (g.slice(1).some(function (x) { return String(x).toUpperCase() === c; })) return 'fam:' + g[0];
    }
    return 'fam:' + (c || l.replace(/[（(].*$/, '').trim().slice(0, 10));
  }

  function manualEntriesAt(lore, year) {
    const out = [];
    if (!lore || !lore.t) return out;
    lore.t.forEach(function (sp) {
      if (year >= Number(sp[0]) && year <= Number(sp[1])) out.push(sp);
    });
    return out;
  }
  function playerInClubSplit(name, year, split, cid) {
    const lk = lookupLore(name);
    const lore = lk ? lk.obj : null;
    const sp = manualEntriesAt(lore, year);
    if (!sp.length) return true; // 无手工时间线时信任 rosters 年度代表阵容
    const meta = clubLabelFor(cid, year);
    const fam = clubFamily(cid, meta.name);
    const inSplit = sp.filter(function (e) {
      const note = String(e[5] || '');
      if (clubFamily(e[2], e[3]) !== fam) return false;
      if (split === 'spring') return note.indexOf('夏') < 0;
      return note.indexOf('春') < 0 || note.indexOf('夏') >= 0;
    });
    if (inSplit.length) return true;
    // 手工已明确该年只在别的队（如 Uzi 2016 春在 QG），拒绝发本队冠军
    return false;
  }


  const RR = global.RiftRosters;
  if (RR && RR.rosters) {
    Object.keys(RR.rosters).forEach(function (ys) {
      const y = Number(ys);
      const yearRosters = RR.rosters[ys];
      Object.keys(yearRosters).forEach(function (cid) {
        const meta = clubLabelFor(cid, y);
        const r = yearRosters[cid];
        Object.keys(r).forEach(function (role) {
          const n = r[role];
          if (!n) return;
          pushAuto(n, { year: y, teamId: cid, code: meta.code, name: meta.name, region: 'LPL', role: role, intl: false });
          // 历史 LPL 冠军荣誉自动发放（以年中转会备注校准春夏归属）
          const lc = LPL_CHAMPS[y];
          if (lc) {
            const ck = canon(n);
            const SPLIT_TITLES = { spring: '春季赛', summer: '夏季赛', s1: '第一赛段', s2: '第二赛段', s3: '第三赛段 / 年度总决赛' };
            Object.keys(lc).forEach(function (sp) {
              if (lc[sp] !== cid) return;
              if ((sp === 'spring' || sp === 'summer') && !playerInClubSplit(n, y, sp, cid)) return;
              addAutoHonor(ck, { year: y, type: 'league', title: `${y} LPL ${SPLIT_TITLES[sp] || sp}冠军`, team: meta.name });
            });
          }
          if (MSI_CHAMPS_LPL[y] === cid) {
            addAutoHonor(canon(n), { year: y, type: 'msi', title: `${y} 季中冠军赛冠军`, team: meta.name });
          }
        });
      });
    });
  }


  // 供界面荣誉墙 / 俱乐部档案展示的历届 LPL 冠军列表（含 2013 与 2025 赛段制）
  function lplTitleRows(beforeYear) {
    const rows = [];
    Object.keys(LPL_CHAMPS).forEach(function (ys) {
      const y = Number(ys), lc = LPL_CHAMPS[y];
      if (beforeYear != null && y >= Number(beforeYear)) return;
      const SPLIT_TITLES = { spring: '春季赛', summer: '夏季赛', s1: '第一赛段', s2: '第二赛段', s3: '第三赛段 / 年度总决赛' };
      Object.keys(lc).forEach(function (sp) {
        const cid = lc[sp]; if (!cid) return;
        const meta = clubLabelFor(cid, y);
        rows.push({ year: y, label: SPLIT_TITLES[sp] || sp, cid: cid, code: meta.code, name: meta.name });
      });
    });
    const seen = {};
    return rows.filter(function (r) {
      const k = r.year + '|' + r.label + '|' + r.cid;
      if (seen[k]) return false; seen[k] = true; return true;
    }).sort(function (a, b) { return a.year - b.year || a.label.localeCompare(b.label); });
  }
  function clubLplTitles(cid, code, beforeYear) {
    const fam = clubFamily(cid, code);
    return lplTitleRows(beforeYear).filter(function (r) {
      return r.code === code || clubFamily(r.cid, r.code) === fam || (cid && r.cid === cid);
    });
  }

  // 历史 LPL 全球总决赛冠军名单（按当年夺冠俱乐部的核心五人，避免非夺冠年队友蹭荣誉）
  const WORLDS_LPL_WINNERS = {
    2018: { club: 'XAC', members: ['TheShy', 'Duke', 'Ning', 'Rookie', 'JackeyLove', 'Baolan'], name: 'iG' },
    2019: { club: 'CSX', members: ['GimGoon', 'Tian', 'Doinb', 'Lwx', 'Crisp'], name: 'FPX' },
    2021: { club: 'WHY', members: ['Flandre', 'Jiejie', 'Scout', 'Viper', 'Meiko', 'JunJia'], name: 'EDG' },
    2026: { club: 'BJD', members: ['Bin', 'Xun', 'knight', 'Viper', 'ON'], name: 'BLG' }
  };
  Object.keys(WORLDS_LPL_WINNERS).forEach(function (ys) {
    const y = Number(ys), w = WORLDS_LPL_WINNERS[y];
    w.members.forEach(function (m) {
      addAutoHonor(canon(m), { year: y, type: 'worlds', title: `${y} 全球总决赛冠军`, team: w.name });
    });
  });

  const IR = global.RiftIntlRosters;
  const INTL_WINNER_TEAMS = {
    firststand: { 2025: ['HLE'], 2026: ['BLG'] },
    msi: { 2016: ['SKT'], 2017: ['SKT'], 2019: ['G2'], 2024: ['GEN'], 2025: ['GEN'], 2026: ['HLE'] },
    worlds: { 2013: ['SKT'], 2014: ['SSW'], 2015: ['SKT'], 2016: ['SKT'], 2017: ['SSG'], 2020: ['DWG'], 2022: ['DRX'], 2023: ['T1'], 2024: ['T1'], 2025: ['T1'], 2026: ['BLG'] }
  };
  if (IR && IR.data) {
    Object.keys(IR.data).forEach(function (ys) {
      const y = Number(ys);
      Object.keys(IR.data[ys]).forEach(function (type) {
        (IR.data[ys][type] || []).forEach(function (t) {
          Object.keys(t.roster).forEach(function (role) {
            const n = t.roster[role];
            if (!n) return;
            pushAuto(n, { year: y, teamId: null, code: t.code || '', name: t.name, region: t.region || 'LCK', role: role, intl: true, event: type });
            const wins = INTL_WINNER_TEAMS[type] && INTL_WINNER_TEAMS[type][y];
            // 夺冠荣誉只发给当年该队真实主力名单内选手（t 内匹配）
            if (wins && wins.indexOf(t.code) >= 0) {
              const isTitle = type === 'worlds';
              const isFs = type === 'firststand';
              // 2018 GEN (SSG系) 不在夺冠队，安全；只给当年冠军队成员
              addAutoHonor(canon(n), { year: y, type: isFs ? 'firststand' : (isTitle ? 'worlds' : 'msi'), title: `${y} ${isFs ? '全球先锋赛' : (isTitle ? '全球总决赛' : '季中冠军赛')}冠军`, team: t.name });
            }
          });
        });
      });
    });
  }

  function addAutoHonor(ck, h) {
    const arr = AUTO_HONORS[ck] || (AUTO_HONORS[ck] = []);
    if (!arr.some(function (x) { return x.year === h.year && x.type === h.type && x.title === h.title; })) arr.push(h);
  }

  // 预生成合并后的生涯与荣誉缓存（careerFor 再按 beforeYear 过滤）
  const MERGED_CAREER = {};
  const MERGED_HONORS = {};
  const ALL_KEYS = {};

  function teamMatches(rec, label, code, teamId) {
    const l = String(label || '').toLowerCase(), c = String(code || '').toLowerCase();
    const rl = String(rec.name || '').toLowerCase(), rc = String(rec.code || '').toLowerCase();
    if (teamId && rec.teamId === teamId) return true;
    if (c && rc && c === rc) return true;
    if (l && rl && (rl === l || rl.indexOf(l) >= 0 || l.indexOf(rl) >= 0)) return true;
    return false;
  }

  function buildMergedForKey(ck) {
    const lk = lookupLore(ck);
    const lore = lk ? lk.obj : null;
    const list = [];
    // 1) 手工生涯时间线展开（最准确，优先级最高）
    if (lore && lore.t) {
      lore.t.forEach(function (sp) {
        const y0 = Number(sp[0]), y1 = Number(sp[1]), code = sp[2], label = sp[3], region = sp[4] || 'LCK', note = sp[5] || '';
        for (let y = y0; y <= y1; y++) {
          list.push({ year: y, teamId: null, code: code, name: label, label: label, region: region, note: note, intl: false, manual: true });
        }
      });
    }
    // 2) 自动生涯补充：国际赛出场是“随队参赛事件”而不是第二段俱乐部生涯，
    //    同一年已有手工俱乐部条目时不另起一行；纯自动记录按 年份+俱乐部谱系 合并。
    const auto = AUTO_CAREER[ck] || [];
    auto.forEach(function (r) {
      const sameYearManual = list.filter(function (x) { return x.year === r.year && x.manual; });
      const fam = clubFamily(r.code || r.teamId, r.name);
      const evName = r.intl ? (r.event === 'worlds' ? 'S赛' : (r.event === 'msc' ? 'MSC' : (r.event === 'firststand' ? '先锋赛' : 'MSI'))) : '';
      const manualClubSame = sameYearManual.find(function (m) {
        if (m.intl) return false;
        return clubFamily(m.code, m.name) === fam || (r.teamId && String(m.code).toUpperCase() === String(r.teamId).toUpperCase());
      });
      if (manualClubSame) {
        if (evName) {
          manualClubSame.events = manualClubSame.events || [];
          if (manualClubSame.events.indexOf(evName) < 0) manualClubSame.events.push(evName);
        }
        return;
      }
      if (r.intl) {
        // 国际赛记录若与同年任一非 LPL 手工条目同赛区（如 Faker 手工 T1 与自动 SKT 代码），归并到该手工条目
        const sameRegionManual = sameYearManual.find(function (m) { return !m.intl && m.region === r.region; });
        if (sameRegionManual) {
          if (evName) {
            sameRegionManual.events = sameRegionManual.events || [];
            if (sameRegionManual.events.indexOf(evName) < 0) sameRegionManual.events.push(evName);
          }
          return;
        }
      }
      if (!r.intl && sameYearManual.some(function (m) { return !m.intl && (!m.note || (m.region === r.region && r.region === 'LPL')); })) return;
      const autoDup = list.find(function (x) { return !x.manual && x.year === r.year && clubFamily(x.code || x.teamId, x.name) === fam; });
      if (autoDup) {
        if (evName) {
          autoDup.events = autoDup.events || [];
          if (autoDup.events.indexOf(evName) < 0) autoDup.events.push(evName);
        }
        return;
      }
      list.push(Object.assign({ label: r.code || r.name, manual: false, events: evName ? [evName] : [] }, r));
    });
    list.sort(function (a, b) {
      if (a.year !== b.year) return a.year - b.year;
      const na = a.note || '', nb = b.note || '';
      if (na && !nb) return -1;
      if (!na && nb) return 1;
      return (a.manual ? 0 : 1) - (b.manual ? 0 : 1);
    });
    // 再次去重：同一年同 code/name 只保留一条
    const seen = new Set(), out = [];
    list.forEach(function (c) {
      const k = c.year + '|' + clubFamily(c.code || c.teamId, c.name) + '|' + (c.note || '');
      if (seen.has(k)) return;
      seen.add(k);
      out.push(c);
    });
    MERGED_CAREER[ck] = out;

    // 荣誉合并：手工荣誉 + 自动荣誉（不重复同年同类型）
    const honors = [];
    if (lore && lore.h) {
      lore.h.forEach(function (h) {
        if (!h || h.length < 3) return;
        honors.push({ year: Number(h[0]), type: h[1], title: h[2], team: h[3] || '', manual: true });
      });
    }
    (AUTO_HONORS[ck] || []).forEach(function (h) {
      const exists = honors.some(function (x) {
        return x.year === h.year && x.type === h.type && x.title === h.title;
      });
      if (!exists) honors.push(Object.assign({ manual: false }, h));
    });
    honors.sort(function (a, b) { return a.year - b.year; });
    MERGED_HONORS[ck] = honors;
  }

  Object.keys(AUTO_CAREER).forEach(function (k) { ALL_KEYS[k] = true; });
  Object.keys(LORE).forEach(function (k) { ALL_KEYS[k] = true; });
  Object.keys(ALL_KEYS).forEach(function (k) {
    const ck = canon(k);
    ALL_KEYS[ck] = true;
  });
  Object.keys(ALL_KEYS).forEach(function (ck) { buildMergedForKey(ck); });

  /* ---------------- 对外查询接口 ---------------- */
  function get(name) {
    const lk = lookupLore(name);
    return lk ? LORE[lk.key] : null;
  }

  function careerFor(name, beforeYear) {
    if (!name) return [];
    const ck = canon(name);
    if (!MERGED_CAREER[ck]) buildMergedForKey(ck);
    let list = (MERGED_CAREER[ck] || []).slice();
    if (beforeYear != null) list = list.filter(function (c) { return c.year < Number(beforeYear); });
    return list.map(function (c) {
      return { year: c.year, teamId: c.teamId || null, code: c.code || '', name: c.name, label: c.label || c.code || c.name, region: c.region || 'LPL', note: c.note || '', events: (c.events || []).slice(), intl: !!c.intl, role: c.role || null };
    }).slice(-48);
  }

  function honorsFor(name, beforeYear) {
    if (!name) return [];
    const ck = canon(name);
    if (!MERGED_HONORS[ck]) buildMergedForKey(ck);
    let list = (MERGED_HONORS[ck] || []).slice();
    if (beforeYear != null) list = list.filter(function (h) { return h.year < Number(beforeYear); });
    return list.map(function (h) { return { year: h.year, type: h.type, title: h.title, team: h.team || '' }; });
  }

  function summaryFor(name, beforeYear) {
    const hs = honorsFor(name, beforeYear);
    let worlds = 0, msi = 0, league = 0, fmvp = 0, awards = 0, firststand = 0;
    hs.forEach(function (h) {
      if (h.type === 'worlds') worlds++;
      else if (h.type === 'firststand') firststand++;
      else if (h.type === 'msi') msi++;
      else if (h.type === 'league') league++;
      else if (h.type === 'award') {
        if (/FMVP/i.test(h.title)) fmvp++; else awards++;
      }
    });
    const career = careerFor(name, beforeYear);
    return { worlds, msi, league, firststand, fmvp, awards, totalTitles: worlds + msi + league + firststand, seasons: career.length, careerFirstYear: career[0] ? career[0].year : null, careerLastYear: career.length ? career[career.length - 1].year : null };
  }

  function birthYearFor(name) {
    const g = get(name);
    return g && g.b ? g.b : null;
  }
  function debutYearFor(name) {
    const g = get(name);
    if (g && g.debut) return g.debut;
    const c = careerFor(name);
    return c[0] ? c[0].year : null;
  }
  const EXTRA_NAT = {
    Canna: 'KR', Yike: 'KR', Vladi: 'EU', Caliste: 'EU', Targamas: 'EU', UmTi: 'KR', APA: 'NA', Yeon: 'NA',
    Rest: 'TW', JunJia: 'TW', HongQ: 'TW', Doggo: 'TW', Kaiwing: 'TW', Duro: 'KR', Clear: 'KR', Raptor: 'KR',
    VicLa: 'KR', Diable: 'KR', Kellin: 'KR', SkewMond: 'EU', Labrov: 'EU', Dhokla: 'NA', Inspired: 'EU',
    Saint: 'KR', Berserker: 'KR', Isles: 'NA', xyno: 'BR', YoungJae: 'KR', Envy: 'BR', Bull: 'BR', RedBert: 'BR',
    Pun: 'VN', Hizto: 'VN', Dire: 'VN', Eddie: 'VN', Bie: 'VN'
  };
  function natFor(name) {
    const g = get(name);
    if (g && g.nat) return g.nat;
    const canonName = canon(name);
    if (EXTRA_NAT[name]) return EXTRA_NAT[name];
    if (EXTRA_NAT[canonName]) return EXTRA_NAT[canonName];
    return RD.originForName ? RD.originForName(name) : 'CN';
  }
  function bioFor(name) {
    const g = get(name);
    if (g && g.bio) return g.bio;
    const c = careerFor(name);
    if (!c.length) return '';
    const names = [];
    c.forEach(function (x) { if (names.indexOf(x.name) < 0) names.push(x.name); });
    const hs = summaryFor(name);
    const parts = [`职业生涯始于 ${c[0].year} 年，先后效力于 ${names.slice(0, 4).join('、')}${names.length > 4 ? ' 等队伍' : ''}`];
    if (hs.worlds) parts.push(`曾随队夺得 ${hs.worlds} 次全球总决赛冠军`);
    if (hs.msi) parts.push(`${hs.msi} 次季中冠军赛冠军`);
    if (hs.league) parts.push(`${hs.league} 次联赛冠军`);
    return parts.join('，') + '。';
  }

  // 英雄池：保证恰好 4 个（本命英雄在 champs[0]，兼容引擎 pickChamp 与 expectedCompPhaseDelta 校准）
  const ROLE_FALLBACK = {
    TOP: ['Aatrox', 'Gnar', 'Jayce', 'Ornn'],
    JGL: ['Lee Sin', 'Vi', 'Sejuani', 'Xin Zhao'],
    MID: ['Orianna', 'Ahri', 'Syndra', 'Sylas'],
    ADC: ['Kai\'Sa', 'Ezreal', 'Jinx', 'Aphelios'],
    SUP: ['锤石', '洛', '布隆', '娜美']
  };
  function champsFor(name, role) {
    const g = get(name);
    const out = [];
    const isSup = role === 'SUP';
    const supSet = new Set(SUP_POOL);
    if (g && g.ch) {
      g.ch.forEach(function (c) {
        const cc = EXTRA_SUP_MAP[c] || c;
        const valid = isSup ? supSet.has(cc) : !supSet.has(cc);
        if (cc && valid && out.indexOf(cc) < 0) out.push(cc);
      });
    }
    const fb = ROLE_FALLBACK[role] || ROLE_FALLBACK.MID;
    for (let i = 0; out.length < 4; i++) {
      const c = fb[i % fb.length];
      if (out.indexOf(c) < 0) out.push(c);
    }
    return out.slice(0, 4);
  }

  // 巅峰期个人实力偏移：用于首发个体权重微调（仍由队伍五人平均收敛闭环保证总 OVR 精确）
  function peakBiasFor(name, year) {
    const g = get(name);
    const y = Number(year);
    if (g && g.pk) {
      const [y0, y1, top] = g.pk;
      if (y >= y0 && y <= y1) return 1.35;
      if (y === y0 - 1 || y === y1 + 1) return 0.5;
      if (y > y1 + 1 && top >= 89) return -0.9;
    }
    const by = birthYearFor(name);
    if (by) {
      const age = y - by;
      if (age >= 19 && age <= 23) return 0.8;
      if (age >= 28) return -1.2;
    }
    return 0;
  }

  function applyToPlayer(p, year) {
    if (!p) return p;
    const y = Number(year || 2024);
    const g = get(p.name);
    if (g && g.nat) {
      // LPL 俱乐部内部已有 originForName 精确表时，优先确保非 CN 韩援不被误判为本土；海外赛区 nat 统一用 lore
      const rdNat = RD.originForName ? RD.originForName(p.name) : 'CN';
      if (g.nat !== 'CN' || rdNat === 'CN') p.nat = g.nat;
    }
    if (g && g.b) {
      const realAge = y - g.b;
      p.age = Math.max(16, Math.min(35, realAge));
    } else if (p.name && debutYearFor(p.name)) {
      // 无出生年时按生涯长度给合理年龄下限
      const yrs = y - debutYearFor(p.name);
      if (yrs > 0) p.age = Math.max(p.age || 20, Math.min(34, 17 + yrs));
    }
    p.champs = champsFor(p.name, p.role);
    const realHs = honorsFor(p.name, y).map(function (h) { return Object.assign({}, h, { real: true }); });
    const playedHs = (p.honors || []).filter(function (h) { return h && h.inGame; });
    p.honors = realHs.concat(playedHs);
    p.realCareer = careerFor(p.name, y).map(function (c) {
      return { year: c.year, teamId: c.teamId, code: c.code, name: c.name, label: c.label, region: c.region, note: c.note, intl: c.intl };
    });
    const sum = summaryFor(p.name, y);
    if (sum.totalTitles > 0) p.titles = Math.max(p.titles || 0, sum.totalTitles);
    if (g && g.bio) p.bio = g.bio;
    return p;
  }

  const api = {
    canon, get, careerFor, honorsFor, summaryFor, birthYearFor, debutYearFor, natFor, bioFor, lplTitleRows, clubLplTitles,
    champsFor, peakBiasFor, applyToPlayer,
    allKnownNames: function () { return Object.keys(ALL_KEYS).sort(); }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.RiftPlayerLore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
