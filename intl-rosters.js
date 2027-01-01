/* 2013–2026 国际赛（MSI / 全球总决赛）真实首发阵容
 * 数据来源：Leaguepedia Cargo ScoreboardPlayers，按对应赛事各队各位置出场数最高者确定首发
 * 已剔除 LPL 队伍（LPL 阵容以 rosters.js 为准），确保国际赛不会出现跨赛区错配（如 Bin 效力 T1）
 * 每条记录：[队标代码, 当年队名, 赛区, TOP, JGL, MID, ADC, SUP]
 * code 对应 intl-logos.js；未收录队标时 code 可为 null，UI 使用中性字母盾徽
 */
(function (global) {
  'use strict';

  const DATA = {
    2013: {
      worlds: [
        ['SKT','SK Telecom T1','LCK','Impact','bengi','Faker','Piglet','PoohManDu'],
        ['FNC','Fnatic','LEC','sOAZ','Cyanide','xPeke','Puszu','YellOwStaR'],
        ['GMB','Gambit Gaming','LEC','Darien','Diamondprox','Alex Ich','Genja','Voidle'],
        ['SSO','Samsung Ozone','LCK','Looper','DanDy','Dade','imp','Mata'],
        ['NJBS','NaJin Black Sword','LCK','Expession','Watch','Nagne','PraY','Cain'],
        ['TSM','TSM','LCS','Dyrus','TheOddOne','Reginald','WildTurtle','Xpecial'],
        ['C9','Cloud9','LCS','Balls','Meteos','Hai','Sneaky','LemonNation'],
        ['TPA','Gamania Bears','PCS','Steak','Winds','Maple','NL','SwordArt']
      ]
    },
    2014: {
      worlds: [
        ['SSW','Samsung White','LCK','Looper','Dandy','PawN','imp','Mata'],
        ['SSB','Samsung Blue','LCK','Acorn','Spirit','Dade','Deft','Heart'],
        ['NJWS','NaJin White Shield','LCK','Save','Watch','Ggoong','Zefa','GorillA'],
        ['C9','Cloud9','LCS','Balls','Meteos','Hai','Sneaky','LemonNation'],
        ['TSM','TSM','LCS','Dyrus','Amazing','Bjergsen','WildTurtle','Lustboy'],
        ['FNC','Fnatic','LEC','sOAZ','Cyanide','xPeke','Rekkles','YellOwStaR'],
        ['SK','SK Gaming','LEC','fredy122','Svenskeren','Jesiz','CandyPanda','nRated'],
        ['KBM','KaBuM! Esports','CBLOL','LEP','Danagorn','TinOwns','Minerva','dans'],
        ['AHQ','ahq eSports Club','PCS','Prydz','NAZ','westdoor','GarnetDevil','GreenTea'],
        ['TPA','Taipei Assassins','PCS','Achie','Winds','Morning','BeBe','Jay']
      ]
    },
    2015: {
      msi: [
        ['SKT','SK Telecom T1','LCK','MaRin','Bengi','Faker','Bang','Wolf'],
        ['FNC','Fnatic','LEC','Huni','Reignover','Febiven','Steeelback','YellOwStaR'],
        ['TSM','TSM','LCS','Dyrus','Santorin','Bjergsen','WildTurtle','Lustboy'],
        ['AHQ','ahq eSports Club','PCS','Ziv','Mountain','westdoor','AN','Albis'],
        [null,'Beşiktaş Esports','LEC','Thaldrin','Theokoles','Energy','Nardeus','Dumbledoge']
      ],
      worlds: [
        ['SKT','SK Telecom T1','LCK','MaRin','Bengi','Faker','Bang','Wolf'],
        ['KOO','KOO Tigers','LCK','Smeb','Hojin','Kuro','PraY','GorillA'],
        ['KT','KT Rolster','LCK','Ssumday','Score','Nagne','Arrow','Piccaboo'],
        ['FNC','Fnatic','LEC','Huni','Reignover','Febiven','Rekkles','YellOwStaR'],
        ['OG','Origen','LEC','Soaz','Amazing','xPeke','Niels','Mithy'],
        ['C9','Cloud9','LCS','Balls','Hai','Incarnati0n','Sneaky','LemonNation'],
        ['CLG','Counter Logic Gaming','LCS','ZionSpartan','Xmithie','Pobelter','Doublelift','aphromoo'],
        ['TSM','TSM','LCS','Dyrus','Santorin','Bjergsen','WildTurtle','Lustboy'],
        ['FW','Flash Wolves','PCS','Steak','Karsa','Maple','NL','SwordArt'],
        ['AHQ','ahq eSports Club','PCS','Ziv','Mountain','Westdoor','AN','Albis'],
        ['PNG','paiN Gaming','CBLOL','Mylon','SirT','Kami','brTT','Dioud']
      ]
    },
    2016: {
      msi: [
        ['SKT','SK Telecom T1','LCK','Duke','Blank','Faker','Bang','Wolf'],
        ['CLG','Counter Logic Gaming','LCS','Darshan','Xmithie','Huhi','Stixxay','aphromoo'],
        ['FW','Flash Wolves','PCS','MMD','Karsa','Maple','NL','SwordArt'],
        ['G2','G2 Esports','LEC','Kikis','Trick','Perkz','Emperor','Hybrid'],
        [null,'SuperMassive Esports','LEC','Thaldrin','Stomaged','Naru','Achuu','Dumbledoge']
      ],
      worlds: [
        ['SKT','SK Telecom T1','LCK','Duke','Blank','Faker','Bang','Wolf'],
        ['SSG','Samsung Galaxy','LCK','CuVee','Ambition','Crown','Ruler','CoreJJ'],
        ['ROX','ROX Tigers','LCK','Smeb','Peanut','Kuro','PraY','GorillA'],
        ['C9','Cloud9','LCS','Impact','Meteos','Jensen','Sneaky','Smoothie'],
        ['CLG','Counter Logic Gaming','LCS','Darshan','Xmithie','Huhi','Stixxay','aphromoo'],
        ['TSM','TSM','LCS','Hauntzer','Svenskeren','Bjergsen','Doublelift','Biofrost'],
        ['G2','G2 Esports','LEC','Expect','Trick','Perkz','Zven','mithy'],
        ['SPY','Splyce','LEC','Wunder','Trashy','Sencux','Kobbe','Mikyx'],
        [null,'Albus NoX Luna','LEC','Smurf','PvPStejos','Kira','aMiracle','Likkrit'],
        ['FW','Flash Wolves','PCS','MMD','Karsa','Maple','NL','SwordArt'],
        ['AHQ','ahq eSports Club','PCS','Ziv','Mountain','Westdoor','AN','Albis']
      ]
    },
    2017: {
      msi: [
        ['SKT','SK Telecom T1','LCK','Huni','Peanut','Faker','Bang','Wolf'],
        ['G2','G2 Esports','LEC','Expect','Trick','Perkz','Zven','mithy'],
        ['FW','Flash Wolves','PCS','MMD','Karsa','Maple','Betty','SwordArt'],
        ['TSM','TSM','LCS','Hauntzer','Svenskeren','Bjergsen','WildTurtle','Biofrost'],
        ['GAM2017','GIGABYTE Marines','PCS','Stark','Levi','Optimus','Slay','Archie'],
        [null,'SuperMassive Esports','LEC','fabFabulous','Stomaged','Naru','Zeitnot','Dumbledoge']
      ],
      worlds: [
        ['SKT','SK Telecom T1','LCK','Huni','Peanut','Faker','Bang','Wolf'],
        ['SSG','Samsung Galaxy','LCK','CuVee','Ambition','Crown','Ruler','CoreJJ'],
        ['LZ','Longzhu Gaming','LCK','Khan','Cuzz','Bdd','PraY','GorillA'],
        ['KT','KT Rolster','LCK','Smeb','Score','Ucal','Deft','Mata'],
        ['AAF','Afreeca Freecs','LCK','Kiin','Spirit','Kuro','Kramer','TusiN'],
        ['FNC','Fnatic','LEC','sOAZ','Broxah','Caps','Rekkles','Jesiz'],
        ['MFS','Misfits','LEC','Alphari','Maxlore','PowerOfEvil','Hans Sama','IgNar'],
        ['C9','Cloud9','LCS','Impact','Contractz','Jensen','Sneaky','Smoothie'],
        ['IMT','Immortals','LCS','Flame','Xmithie','Pobelter','Cody Sun','Olleh'],
        ['FW','Flash Wolves','PCS','MMD','Karsa','Maple','Betty','SwordArt'],
        ['GAM2017','GIGABYTE Marines','PCS','Archie','Levi','Optimus','Noway','Sya']
      ]
    },
    2018: {
      msi: [
        ['KZ','Kingzone DragonX','LCK','Khan','Peanut','Bdd','PraY','GorillA'],
        ['FW','Flash Wolves','PCS','Hanabi','Moojin','Maple','Betty','SwordArt'],
        ['FNC','Fnatic','LEC','sOAZ','Broxah','Caps','Rekkles','Hylissang'],
        ['TL','Team Liquid','LCS','Impact','Xmithie','Pobelter','Doublelift','Olleh'],
        ['GMB','Gambit Esports','LEC','PvPStejos','Diamondprox','Kira','Lodik','Edward'],
        [null,'SuperMassive Esports','LEC','fabFabulous','Stomaged','GBM','Zeitnot','SnowFlower'],
        [null,'EVOS Esports','PCS','Stark','YiJin','Warzone','Slay','RonOP']
      ],
      worlds: [
        ['G2','G2 Esports','LEC','Wunder','Jankos','Perkz','Hjarnan','Wadid'],
        ['FNC','Fnatic','LEC','Bwipo','Broxah','Caps','Rekkles','Hylissang'],
        ['KT','KT Rolster','LCK','Smeb','Score','Ucal','Deft','Mata'],
        ['AAF','Afreeca Freecs','LCK','Kiin','Spirit','Kuro','Kramer','TusiN'],
        ['GRF','Griffin','LCK','Sword','Tarzan','Chovy','Viper','Lehends'],
        ['C9','Cloud9','LCS','Licorice','Blaber','Jensen','Sneaky','Zeyzal'],
        ['TL','Team Liquid','LCS','Impact','Xmithie','Pobelter','Doublelift','CoreJJ'],
        ['FW','Flash Wolves','PCS','Hanabi','Moojin','Maple','Betty','SwordArt'],
        ['GAM','GAM Esports','PCS','Zeros','Levi','G4','BigKoro','Palette'],
        [null,'SuperMassive Esports','LEC','fabFabulous','Stomaged','GBM','Zeitnot','SnowFlower']
      ]
    },
    2019: {
      msi: [
        ['TL','Team Liquid','LCS','Impact','Xmithie','Jensen','Doublelift','CoreJJ'],
        ['G2','G2 Esports','LEC','Wunder','Jankos','Caps','Perkz','Mikyx'],
        ['SKT','SK Telecom T1','LCK','Khan','Clid','Faker','Teddy','Mata'],
        ['FW','Flash Wolves','PCS','Hanabi','Bugi','Rather','Betty','ShiauC'],
        ['PVB','Phong Vu Buffalo','PCS','Zeros','Meliodas','Naul','BigKoro','Palette'],
        ['FNC','Fnatic','LEC','Bwipo','Broxah','Nemesis','Rekkles','Hylissang'],
        ['100T','100 Thieves','LCS','Ssumday','AnDa','Huhi','Bang','aphromoo']
      ],
      worlds: [
        ['G2','G2 Esports','LEC','Wunder','Jankos','Caps','Perkz','Mikyx'],
        ['FNC','Fnatic','LEC','Bwipo','Broxah','Nemesis','Rekkles','Hylissang'],
        ['SKT','SK Telecom T1','LCK','Khan','Clid','Faker','Teddy','Effort'],
        ['C9','Cloud9','LCS','Licorice','Svenskeren','Nisqy','Sneaky','Zeyzal'],
        ['TL','Team Liquid','LCS','Impact','Xmithie','Jensen','Doublelift','CoreJJ'],
        ['GRF','Griffin','LCK','Sword','Tarzan','Chovy','Viper','Lehends'],
        ['DWG','DAMWON Gaming','LCK','Nuguri','Canyon','ShowMaker','Nuclear','BeryL'],
        ['SPY','Splyce','LEC','Vizicsacsi','Xerxe','Humanoid','Kobbe','Norskeren'],
        ['GAM','GAM Esports','PCS','Zeros','Levi','Kiaya','Zin','Slay'],
        ['FQ','FlyQuest','LCS','Solo','Santorin','PowerOfEvil','WildTurtle','IgNar'],
        ['PNG','paiN Gaming','CBLOL','Robo','CarioK','tinowns','brTT','Luci']
      ]
    },
    2020: {
      worlds: [
        ['DWG','DAMWON Gaming','LCK','Nuguri','Canyon','ShowMaker','Ghost','BeryL'],
        ['G2','G2 Esports','LEC','Wunder','Jankos','Caps','Perkz','Mikyx'],
        ['FNC','Fnatic','LEC','Bwipo','Selfmade','Nemesis','Rekkles','Hylissang'],
        ['TL','Team Liquid','LCS','Impact','Broxah','Jensen','Tactical','CoreJJ'],
        ['TSM','TSM','LCS','Broken Blade','Spica','Bjergsen','Doublelift','Biofrost'],
        ['FQ','FlyQuest','LCS','Solo','Santorin','PowerOfEvil','WildTurtle','IgNar'],
        ['MAD','MAD Lions','LEC','Orome','Shad0w','Humanoid','Carzzy','Kaiser'],
        ['ROG','Rogue','LEC','Finn','Inspired','Larssen','Hans sama','Vander'],
        ['GEN','Gen.G','LCK','Rascal','Clid','Bdd','Ruler','Life'],
        ['DRX','DRX','LCK','Doran','Pyosik','Chovy','Deft','Keria'],
        ['PSG','PSG Talon','PCS','Hanabi','River','Tank','Unified','Kaiwing'],
        ['GAM','GAM Esports','PCS','Zeros','Levi','Kiaya','Zin','Slay']
      ]
    },
    2021: {
      msi: [
        ['DK','DWG KIA','LCK','Khan','Canyon','ShowMaker','Ghost','BeryL'],
        ['MAD','MAD Lions','LEC','Armut','Elyoya','Humanoid','Carzzy','Kaiser'],
        ['C9','Cloud9','LCS','Fudge','Blaber','Perkz','Zven','Vulcan'],
        ['PSG','PSG Talon','PCS','Hanabi','River','Maple','Doggo','Kaiwing'],
        ['EG','Evil Geniuses','LCS','Impact','Svenskeren','Jiizuke','Danny','IgNar'],
        [null,'Unicorns of Love.CIS','LEC','BOSS','AHaHaCiK','Nomanz','Lodik','SaNTaS'],
        [null,'Pentanet.GG','PCS','BioPanther','Pabu','Chazz','Praedyth','Decoy']
      ],
      worlds: [
        ['DK','DWG KIA','LCK','Khan','Canyon','ShowMaker','Ghost','BeryL'],
        ['HLE','Hanwha Life Esports','LCK','Morgan','Willer','Chovy','Deft','Vsta'],
        ['GEN','Gen.G','LCK','Rascal','Clid','Bdd','Ruler','Life'],
        ['T1','T1','LCK','Canna','Oner','Faker','Gumayusi','Keria'],
        ['C9','Cloud9','LCS','Fudge','Blaber','Perkz','Zven','Vulcan'],
        ['TL','Team Liquid','LCS','Alphari','Santorin','Jensen','Tactical','CoreJJ'],
        ['100T','100 Thieves','LCS','Ssumday','Closer','Abbedagge','FBI','huhi'],
        ['MAD','MAD Lions','LEC','Armut','Elyoya','Humanoid','Carzzy','Kaiser'],
        ['FNC','Fnatic','LEC','Adam','Bwipo','Nisqy','BEAN','Hylissang'],
        ['ROG','Rogue','LEC','Odoamne','Inspired','Larssen','Hans sama','Trymbi'],
        ['PSG','PSG Talon','PCS','Hanabi','River','Maple','Unified','Kaiwing'],
        ['DFM','DetonatioN FocusMe','PCS','Evi','Steal','Aria','Yutapon','Gaeng'],
        ['RED','RED Canids','CBLOL','Guigo','Aegis','Grevthar','TitaN','Jojo']
      ]
    },
    2022: {
      msi: [
        ['T1','T1','LCK','Zeus','Oner','Faker','Gumayusi','Keria'],
        ['G2','G2 Esports','LEC','BrokenBlade','Jankos','caPs','Flakked','Targamas'],
        ['EG','Evil Geniuses','LCS','Impact','Inspired','jojopyun','Danny','Vulcan'],
        ['PSG','PSG Talon','PCS','Hanabi','Juhan','Bay','Unified','Kaiwing'],
        ['SGB','Saigon Buffalo','PCS','Hasmed','BeanJ','Froggy','Shogun','Taki'],
        ['RED','RED Canids','CBLOL','Guigo','Aegis','Grevthar','TitaN','Jojo'],
        ['DFM','DetonatioN FocusMe','PCS','Evi','Steal','Yaharong','Yutapon','Harp']
      ],
      worlds: [
        ['DRX','DRX','LCK','Kingen','Pyosik','Zeka','Deft','BeryL'],
        ['T1','T1','LCK','Zeus','Oner','Faker','Gumayusi','Keria'],
        ['GEN','Gen.G','LCK','Doran','Peanut','Chovy','Ruler','Lehends'],
        ['DK','DWG KIA','LCK','Nuguri','Canyon','ShowMaker','deokdam','Kellin'],
        ['FNC','Fnatic','LEC','Wunder','Razork','Humanoid','Upset','Hylissang'],
        ['G2','G2 Esports','LEC','BrokenBlade','Jankos','caPs','Flakked','Targamas'],
        ['MAD','MAD Lions','LEC','Armut','Elyoya','Nisqy','UNF0RGIVEN','Kaiser'],
        ['ROG','Rogue','LEC','Odoamne','Malrang','Larssen','Comp','Trymbi'],
        ['C9','Cloud9','LCS','Fudge','Blaber','Jensen','Berserker','Zven'],
        ['EG','Evil Geniuses','LCS','Impact','Inspired','jojopyun','Kaori','Vulcan'],
        ['100T','100 Thieves','LCS','Ssumday','Closer','Abbedagge','FBI','huhi'],
        ['TL','Team Liquid','LCS','Bwipo','Santorin','Bjergsen','Hans sama','CoreJJ'],
        ['PSG','PSG Talon','PCS','Azhi','Juhan','Maple','Unified','Woody'],
        ['GAM','GAM Esports','PCS','Kiaya','Levi','Kati','Sty1e','Bie'],
        ['SGB','Saigon Buffalo','PCS','Hasmed','BeanJ','Froggy','Shogun','Taki'],
        ['LOUD','LOUD','CBLOL','Robo','Croc','tinowns','Brance','Ceos'],
        ['DFM','DetonatioN FocusMe','PCS','Evi','Steal','Yaharong','Yutapon','Harp']
      ]
    },
    2023: {
      msi: [
        ['T1','T1','LCK','Zeus','Oner','Faker','Gumayusi','Keria'],
        ['GEN','Gen.G','LCK','Doran','Peanut','Chovy','Peyz','Delight'],
        ['G2','G2 Esports','LEC','BrokenBlade','Yike','Caps','Hans Sama','Mikyx'],
        ['C9','Cloud9','LCS','Fudge','Blaber','EMENES','Berserker','Zven'],
        ['GGS','Golden Guardians','LCS','Licorice','River','Gori','Stixxay','huhi'],
        ['PSG','PSG Talon','PCS','Azhi','JunJia','ubao','Wako','Woody'],
        ['GAM','GAM Esports','PCS','Kiaya','Levi','Kati','Sty1e','Zin'],
        ['LOUD','LOUD','CBLOL','Robo','Croc','tinowns','Route','Ceos'],
        ['MAD','MAD Lions','LEC','Chasy','Elyoya','Nisqy','Carzzy','Hylissang'],
        ['DFM','DetonatioN FocusMe','PCS','apaMEN','Steal','Aria','Yutapon','Harp']
      ],
      worlds: [
        ['T1','T1','LCK','Zeus','Oner','Faker','Gumayusi','Keria'],
        ['GEN','Gen.G','LCK','Doran','Peanut','Chovy','Peyz','Delight'],
        ['KT','KT Rolster','LCK','Kiin','Cuzz','Bdd','Aiming','Lehends'],
        ['DK','Dplus KIA','LCK','Canna','Canyon','ShowMaker','Deft','Kellin'],
        ['G2','G2 Esports','LEC','BrokenBlade','Yike','Caps','Hans Sama','Mikyx'],
        ['FNC','Fnatic','LEC','Oscarinin','Razork','Humanoid','Noah','Trymbi'],
        ['MAD','MAD Lions','LEC','Chasy','Elyoya','Nisqy','Carzzy','Hylissang'],
        ['NRG','NRG','LCS','Dhokla','Contractz','Palafox','FBI','IgNar'],
        ['C9','Cloud9','LCS','Fudge','Blaber','EMENES','Berserker','Zven'],
        ['TL','Team Liquid','LCS','Summit','Pyosik','APA','Yeon','CoreJJ'],
        ['PSG','PSG Talon','PCS','Azhi','JunJia','Maple','Wako','Woody'],
        ['CFO','CTBC Flying Oyster','PCS','Rest','Gemini','JimieN','Shunn','ShiauC'],
        ['GAM','GAM Esports','PCS','Kiaya','Levi','Kati','Slayder','Palette'],
        ['LOUD','LOUD','CBLOL','Robo','Croc','tinowns','Route','Ceos'],
        ['DFM','DetonatioN FocusMe','PCS','apaMEN','Steal','Aria','Yutapon','Harp']
      ]
    },
    2024: {
      msi: [
        ['T1','T1','LCK','Zeus','Oner','Faker','Gumayusi','Keria'],
        ['GEN','Gen.G','LCK','Kiin','Canyon','Chovy','Peyz','Lehends'],
        ['TL','Team Liquid','LCS','Impact','UmTi','APA','Yeon','CoreJJ'],
        ['FQ','FlyQuest','LCS','Bwipo','Inspired','Quad','Massu','Busio'],
        ['G2','G2 Esports','LEC','BrokenBlade','Yike','Caps','Hans Sama','Mikyx'],
        ['FNC','Fnatic','LEC','Oscarinin','Razork','Humanoid','Noah','Jun'],
        ['PSG','PSG Talon','PCS','Azhi','JunJia','Maple','Betty','Woody'],
        ['GAM','GAM Esports','PCS','Kiaya','Levi','Emo','EasyLove','Elio'],
        ['LOUD','LOUD','CBLOL','Robo','Croc','tinowns','Route','RedBert'],
        ['PNG','paiN Gaming','CBLOL','Wizer','CarioK','dyNquedo','TitaN','Kuri'],
        ['MADKOI','MAD Lions KOI','LEC','Myrwn','Elyoya','Fresskowy','Supa','Alvaro']
      ],
      worlds: [
        ['T1','T1','LCK','Zeus','Oner','Faker','Gumayusi','Keria'],
        ['GEN','Gen.G','LCK','Kiin','Canyon','Chovy','Peyz','Lehends'],
        ['HLE','Hanwha Life Esports','LCK','Doran','Peanut','Zeka','Viper','Delight'],
        ['DK','Dplus KIA','LCK','Kingen','Lucid','ShowMaker','Aiming','Moham'],
        ['G2','G2 Esports','LEC','BrokenBlade','Yike','Caps','Hans Sama','Mikyx'],
        ['FNC','Fnatic','LEC','Oscarinin','Razork','Humanoid','Noah','Jun'],
        ['MADKOI','MAD Lions KOI','LEC','Myrwn','Elyoya','Fresskowy','Supa','Alvaro'],
        ['TL','Team Liquid','LCS','Impact','UmTi','APA','Yeon','CoreJJ'],
        ['FQ','FlyQuest','LCS','Bwipo','Inspired','Quad','Massu','Busio'],
        ['100T','100 Thieves','LCS','Sniper','River','Quid','Tomo','Eyla'],
        ['PSG','PSG Talon','PCS','Azhi','JunJia','Maple','Betty','Woody'],
        ['CFO','CTBC Flying Oyster','PCS','Rest','Gemini','JimieN','Shunn','ShiauC'],
        ['GAM','GAM Esports','PCS','Kiaya','Levi','Emo','EasyLove','Elio'],
        ['PNG','paiN Gaming','CBLOL','Wizer','CarioK','dyNquedo','TitaN','Kuri'],
        ['FUR','FURIA','CBLOL','Guigo','Tatu','Tutsz','Ayu','JoJo']
      ]
    },
    2025: {
      msi: [
        ['T1','T1','LCK','Doran','Oner','Faker','Gumayusi','Keria'],
        ['GEN','Gen.G','LCK','Kiin','Canyon','Chovy','Ruler','Duro'],
        ['G2','G2 Esports','LEC','BrokenBlade','SkewMond','Caps','Hans Sama','Labrov'],
        ['FQ','FlyQuest','LCS','Bwipo','Inspired','Quad','Massu','Busio'],
        ['CFO','CTBC Flying Oyster','PCS','Driver','JunJia','HongQ','Doggo','Kaiwing'],
        ['GAM','GAM Esports','PCS','Kiaya','Levi','Aress','Artemis','Elio'],
        ['FUR','FURIA','CBLOL','Guigo','Tatu','Tutsz','Ayu','JoJo'],
        ['MADKOI','Movistar KOI','LEC','Myrwn','Elyoya','Jojopyun','Supa','Alvaro']
      ],
      worlds: [
        ['T1','T1','LCK','Doran','Oner','Faker','Gumayusi','Keria'],
        ['GEN','Gen.G','LCK','Kiin','Canyon','Chovy','Ruler','Duro'],
        ['HLE','Hanwha Life Esports','LCK','Zeus','Peanut','Zeka','Viper','Delight'],
        ['KT','KT Rolster','LCK','PerfecT','Cuzz','Bdd','deokdam','Peter'],
        ['DK','Dplus KIA','LCK','Siwoo','Lucid','ShowMaker','Smash','Career'],
        ['G2','G2 Esports','LEC','BrokenBlade','SkewMond','Caps','Hans Sama','Labrov'],
        ['FNC','Fnatic','LEC','Oscarinin','Razork','Poby','Upset','Mikyx'],
        ['MADKOI','Movistar KOI','LEC','Myrwn','Elyoya','Jojopyun','Supa','Alvaro'],
        ['TL','Team Liquid','LCS','Impact','UmTi','APA','Yeon','CoreJJ'],
        ['100T','100 Thieves','LCS','Dhokla','River','Quid','FBI','Eyla'],
        ['FQ','FlyQuest','LCS','Bwipo','Inspired','Quad','Massu','Busio'],
        ['CFO','CTBC Flying Oyster','PCS','Driver','JunJia','HongQ','Doggo','Kaiwing'],
        ['PSG','PSG Talon','PCS','Azhi','Karsa','Maple','Betty','Woody'],
        ['TSW','Team Secret Whales','PCS','Hiro02','Hizto','Dire','Eddie','Bie'],
        ['FUR','FURIA','CBLOL','Guigo','Tatu','Tutsz','Ayu','JoJo']
      ]
    },
    2026: {
      msi: [
        ['T1','T1','LCK','Doran','Oner','Faker','Peyz','Keria'],
        ['HLE','Hanwha Life Esports','LCK','Zeus','Kanavi','Zeka','Gumayusi','Delight'],
        ['G2','G2 Esports','LEC','BrokenBlade','SkewMond','Caps','Hans Sama','Labrov'],
        ['TL','Team Liquid','LCS','Morgan','Josedeodo','Quid','Yeon','CoreJJ'],
        ['TSW','Team Secret Whales','PCS','Pun','Hizto','Dire','Eddie','Bie'],
        ['FUR','FURIA','CBLOL','Guigo','Tatu','Tutsz','Ayu','JoJo'],
        [null,'Karmine Corp','LEC','Canna','Yike','kyeahoo','Caliste','Busio'],
        [null,'LYON','LCS','Dhokla','Inspired','Saint','Berserker','Isles']
      ],
      worlds: [
        ['T1','T1','LCK','Doran','Oner','Faker','Peyz','Keria'],
        ['GEN','Gen.G','LCK','Kiin','Canyon','Chovy','Ruler','Duro'],
        ['HLE','Hanwha Life Esports','LCK','Zeus','Kanavi','Zeka','Gumayusi','Delight'],
        ['KT','KT Rolster','LCK','PerfecT','Cuzz','Bdd','deokdam','Peter'],
        ['DK','Dplus KIA','LCK','Siwoo','Lucid','ShowMaker','Smash','Career'],
        ['G2','G2 Esports','LEC','BrokenBlade','SkewMond','Caps','Hans Sama','Labrov'],
        ['FNC','Fnatic','LEC','Oscarinin','Razork','Poby','Upset','Mikyx'],
        ['MADKOI','Movistar KOI','LEC','Myrwn','Elyoya','Jojopyun','Supa','Alvaro'],
        ['TL','Team Liquid','LCS','Morgan','Josedeodo','Quid','Yeon','CoreJJ'],
        ['C9','Cloud9','LCS','Thanatos','Blaber','Loki','Tactical','Vulcan'],
        ['CFO','CTBC Flying Oyster','PCS','Rest','Shad0w','POUT','Doggo','Kino'],
        ['TSW','Team Secret Whales','PCS','Pun','Hizto','Dire','Eddie','Bie'],
        ['FUR','FURIA','CBLOL','Guigo','Tatu','Tutsz','Ayu','JoJo'],
        [null,'Karmine Corp','LEC','Canna','Yike','kyeahoo','Caliste','Busio'],
        [null,'LYON','LCS','Dhokla','Inspired','Saint','Berserker','Isles']
      ]
    }
  };

  // 转换为对象，便于引擎读取；同时反查国际选手履历
  const ROLES = ['TOP', 'JGL', 'MID', 'ADC', 'SUP'];
  const BY_YEAR = {};
  const CAREER = {};
  Object.keys(DATA).forEach(function (year) {
    const y = {};
    Object.keys(DATA[year]).forEach(function (type) {
      y[type] = DATA[year][type].map(function (r) {
        const roster = {};
        ROLES.forEach(function (role, i) { roster[role] = r[i + 3]; });
        return { code: r[0], name: r[1], region: r[2], roster: roster, year: Number(year), event: type };
      });
      y[type].forEach(function (t) {
        ROLES.forEach(function (role) {
          const n = t.roster[role];
          if (!n) return;
          (CAREER[n] = CAREER[n] || []).push({ year: Number(year), code: t.code, name: t.name, role: role, event: t.event });
        });
      });
    });
    BY_YEAR[year] = y;
  });

  // 取该年对应赛事的国际队；不足 7 支时并入同年另一赛事的真实队伍（同一年份阵容）
  function forYear(year, type) {
    const y = BY_YEAR[String(year)];
    if (!y) return [];
    const primary = y[type] || [];
    if (primary.length >= 7) return primary.slice();
    const other = type === 'msi' ? (y.worlds || []) : (y.msi || []);
    const seen = {};
    primary.forEach(function (t) { seen[t.name] = true; });
    return primary.concat(other.filter(function (t) { return !seen[t.name]; }));
  }

  function careerFor(name) {
    return (name && CAREER[name]) ? CAREER[name].slice() : null;
  }

  const api = { data: BY_YEAR, forYear: forYear, careerFor: careerFor, roles: ROLES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.RiftIntlRosters = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
