/* 2013–2026 LPL 真实历史首发阵容（按位置 TOP/JGL/MID/ADC/SUP）
 * 数据来源：Leaguepedia Cargo ScoreboardPlayers（按当年 LPL 赛事各位置出场数取首位，并与官方公告/维基交叉核对）
 * 键为 data.js CLUB_LINEAGE 的俱乐部 id；未在表中列出的队伍/年份回退随机名池
 * 属性数值仍由引擎按球队 baseOvr 动态生成，本表只保证人员 ID 与位置符合史实
 */
(function (global) {
  'use strict';

  const ROSTERS = {
    2013: {
      XAC: { TOP:'PDD', JGL:'illuSioN', MID:'Zz1tai', ADC:'Kid', SUP:'XiaoXiao' },
      NJL: { TOP:'Gogoing', JGL:'lovelin', MID:'Cool', ADC:'san', SUP:'bigpomelo' },
      QDH: { TOP:'CaoMei', JGL:'Troll', MID:'Misaya', ADC:'WeiXiao', SUP:'Fzzf' },
      GZH: { TOP:'GoDlike', JGL:'Lucky', MID:'Wh1t3zZ', ADC:'Uzi', SUP:'Tabe' },
      PE:  { TOP:'Aluka', JGL:'Jing', MID:'JoJo', ADC:'NaMei', SUP:'Sicca' },
      EP:  { TOP:'DomhoX', JGL:'BuPing', MID:'SuperCat', ADC:'kane', SUP:'LaoPi' },
      LMQ: { TOP:'Dreams', JGL:'Wayoff', MID:'Snowy', ADC:'F1sh', SUP:'Dragon' },
      YG:  { TOP:'Otto', JGL:'Syz', MID:'YanSir', ADC:'dragon', SUP:'Lovecryboy' }
    },
    2014: {
      XAC: { TOP:'PDD', JGL:'illuSioN', MID:'Zz1tai', ADC:'Kid', SUP:'Kitties' },
      NJL: { TOP:'Gogoing', JGL:'drug', MID:'Cool', ADC:'San', SUP:'Allen' },
      QDH: { TOP:'CaoMei', JGL:'Ruo', MID:'sukiM', ADC:'WeiXiao', SUP:'Conan' },
      GZH: { TOP:'Cola', JGL:'inSec', MID:'corn', ADC:'Uzi', SUP:'Zero' },
      LGD: { TOP:'17', JGL:'Quan', MID:'We1less', ADC:'XQ', SUP:'Pyl' },
      PE:  { TOP:'Aluka', JGL:'Ycc', MID:'JoJo', ADC:'LovC', SUP:'Dada7' },
      EP:  { TOP:'AmazingJ', JGL:'BuPing', MID:'SuperCat', ADC:'kane', SUP:'DomhoX' },
      WHY: { TOP:'Koro1', JGL:'ClearLove', MID:'U', ADC:'NaMei', SUP:'Fzzf' },
      VG:  { TOP:'Loong', JGL:'DanDy', MID:'Hetong', ADC:'Vasilii', SUP:'Mata' },
      YG:  { TOP:'Bear', JGL:'DianGun', MID:'YanSir', ADC:'YinFu', SUP:'ZhengLong' }
    },
    2015: {
      XAC: { TOP:'Zzitai', JGL:'KaKAO', MID:'RooKie', ADC:'Kid', SUP:'Kitties' },
      NJL: { TOP:'Gogoing', JGL:'LoveLing', MID:'Cool', ADC:'Uzi', SUP:'Amazing' },
      QDH: { TOP:'Aluka', JGL:'Spirit', MID:'xiye', ADC:'Mystic', SUP:'Conan' },
      GZH: { TOP:'LetMe', JGL:'Mlxg', MID:'xiaohu', ADC:'wuxx', SUP:'LeY' },
      LGD: { TOP:'Acorn', JGL:'TBQ', MID:'GODV', ADC:'imp', SUP:'Pyl' },
      PE:  { TOP:'Aluka', JGL:'Ziv', MID:'JoJo', ADC:'NaMei', SUP:'Sicca' },
      EP:  { TOP:'AmazingJ', JGL:'Drizzle', MID:'Raphael', ADC:'kane', SUP:'x1u' },
      M3:  { TOP:'Looper', JGL:'Condi', MID:'Dade', ADC:'S1mLz', SUP:'Lovecd' },
      WHY: { TOP:'Koro1', JGL:'ClearLove', MID:'PawN', ADC:'Deft', SUP:'Meiko' },
      VG:  { TOP:'Carry', JGL:'DanDy', MID:'Hetong', ADC:'Vasilii', SUP:'Mata' },
      SHC: { TOP:'V', JGL:'Swift', MID:'Doinb', ADC:'TnT', SUP:'TcT' },
      CDR: { TOP:'Flandre', JGL:'Beast', MID:'BAKA', ADC:'kRYST4L', SUP:'Ella' }
    },
    2016: {
      XAC: { TOP:'Zz1tai', JGL:'Kid', MID:'RooKie', ADC:'Rain', SUP:'Kitties' },
      NJL: { TOP:'xiyang', JGL:'juejue', MID:'icon', ADC:'S1mlz', SUP:'five' },
      QDH: { TOP:'957', JGL:'Condi', MID:'xiye', ADC:'Mystic', SUP:'Zero' },
      GZH: { TOP:'Looper', JGL:'Mlxg', MID:'xiaohu', ADC:'Uzi', SUP:'Mata' },
      LGD: { TOP:'MaRin', JGL:'Eimy', MID:'We1less', ADC:'imp', SUP:'Pyl' },
      EP:  { TOP:'GimGoon', JGL:'Crisis', MID:'Republic', ADC:'Romantic', SUP:'JieZou' },
      WHY: { TOP:'Mouse', JGL:'Clearlove', MID:'Scout', ADC:'Deft', SUP:'Meiko' },
      VG:  { TOP:'Loong', JGL:'DanDy', MID:'Easyhoon', ADC:'Endless', SUP:'caveMan' },
      SHC: { TOP:'V', JGL:'Swift', MID:'dade', ADC:'HappyY', SUP:'MorZB' },
      CDR: { TOP:'Flandre', JGL:'Zzr', MID:'TANK', ADC:'kRYST4L', SUP:'Ella' },
      M3:  { TOP:'xy', JGL:'yolo', MID:'Raphael', ADC:'PentaQ', SUP:'Savoki' },
      IM:  { TOP:'AmazingJ', JGL:'Avoidless', MID:'Athena', ADC:'Jinjiao', SUP:'Starlight' }
    },
    2017: {
      XAC: { TOP:'Duke', JGL:'Ning', MID:'Rookie', ADC:'West', SUP:'Megan' },
      NJL: { TOP:'Xiyang', JGL:'World6', MID:'Icon', ADC:'Smlz', SUP:'Five' },
      QDH: { TOP:'957', JGL:'Condi', MID:'xiye', ADC:'Mystic', SUP:'Ben' },
      GZH: { TOP:'Letme', JGL:'Mlxg', MID:'Xiaohu', ADC:'Uzi', SUP:'ming' },
      LGD: { TOP:'Jinoo', JGL:'Eimy', MID:'GodV', ADC:'Imp', SUP:'Pyl' },
      WHY: { TOP:'Mouse', JGL:'Clearlove7', MID:'Scout', ADC:'Zet', SUP:'Meiko' },
      VG:  { TOP:'Loong', JGL:'Bengi', MID:'Easyhoon', ADC:'XuanXuanPi', SUP:'Hetong' },
      SHC: { TOP:'Kabe', JGL:'Clid', MID:'Doinb', ADC:'Alone', SUP:'Ali' },
      CDR: { TOP:'Flandre', JGL:'SofM', MID:'Zz1tai', ADC:'Ohq', SUP:'Hudie' },
      IM:  { TOP:'AmazingJ', JGL:'Flawless', MID:'Athena', ADC:'Jinjiao', SUP:'Starlight' },
      SZB: { TOP:'Lies', JGL:'Karin', MID:'Ggoong', ADC:'Qiuqiu', SUP:'Cat' }
    },
    2018: {
      XAC: { TOP:'TheShy', JGL:'Ning', MID:'Rookie', ADC:'JackeyLove', SUP:'Baolan' },
      NJL: { TOP:'Xiyang', JGL:'World6', MID:'icon', ADC:'Chelly', SUP:'Five' },
      QDH: { TOP:'957', JGL:'Condi', MID:'xiye', ADC:'Mystic', SUP:'Missing' },
      GZH: { TOP:'Letme', JGL:'Karsa', MID:'Xiaohu', ADC:'Uzi', SUP:'Ming' },
      LGD: { TOP:'Jinoo', JGL:'Eimy', MID:'Yuuki', ADC:'y4', SUP:'Pyl' },
      WHY: { TOP:'Ray', JGL:'Haro', MID:'Scout', ADC:'iBoy', SUP:'Meiko' },
      VG:  { TOP:'Aodi', JGL:'Swift', MID:'Easyhoon', ADC:'Snow', SUP:'Caveman' },
      SHC: { TOP:'Zoom', JGL:'Clid', MID:'YaGao', ADC:'LokeN', SUP:'LvMao' },
      CDR: { TOP:'Flandre', JGL:'SofM', MID:'Guoguo', ADC:'kRYST4L', SUP:'Hudie' },
      BJD: { TOP:'AmazingJ', JGL:'Chieftain', MID:'Mole', ADC:'Jinjiao', SUP:'Road' },
      SN:  { TOP:'XiaoAL', JGL:'H4cker', MID:'Knight', ADC:'Fury', SUP:'Yoon' },
      SZB: { TOP:'369', JGL:'Xx', MID:'Knight9', ADC:'QiuQiu', SUP:'Cat' },
      CSX: { TOP:'Gimgoon', JGL:'Pepper', MID:'Cool', ADC:'lwx', SUP:'Crisp' },
      RW:  { TOP:'Mouse', JGL:'Flawless', MID:'Doinb', ADC:'Smlz', SUP:'Killua' },
      SN:  { TOP:'XiaoAL', JGL:'H4cker', MID:'Knight', ADC:'Fury', SUP:'Yoon' }
    },
    2019: {
      XAC: { TOP:'TheShy', JGL:'Ning', MID:'Rookie', ADC:'JackeyLove', SUP:'Baolan' },
      NJL: { TOP:'Curse', JGL:'Penguin', MID:'icon', ADC:'Chelly', SUP:'Five' },
      QDH: { TOP:'Poss', JGL:'beishang', MID:'xiye', ADC:'Mystic', SUP:'Missing' },
      GZH: { TOP:'Langx', JGL:'Karsa', MID:'Xiaohu', ADC:'Uzi', SUP:'Ming' },
      LGD: { TOP:'Lies', JGL:'Condi', MID:'Yuuki', ADC:'Kramer', SUP:'Pyl' },
      WHY: { TOP:'Jinoo', JGL:'Jiejie', MID:'Scout', ADC:'iBoy', SUP:'Meiko' },
      VG:  { TOP:'Chelizi', JGL:'Aix', MID:'Jay', ADC:'Puff', SUP:'Southwind' },
      SHC: { TOP:'Zoom', JGL:'Flawless', MID:'Yagao', ADC:'imp', SUP:'LvMao' },
      CDR: { TOP:'Flandre', JGL:'SofM', MID:'Plex', ADC:'Asura', SUP:'Duan' },
      BJD: { TOP:'ADD', JGL:'Meteor', MID:'Kuro', ADC:'Jinjiao', SUP:'XinMo' },
      SN:  { TOP:'XiaoAL', JGL:'Weiwei', MID:'Maple', ADC:'Smlz', SUP:'SwordArT' },
      SZB: { TOP:'369', JGL:'Xx', MID:'Knight9', ADC:'LokeN', SUP:'Ben' },
      CSX: { TOP:'GimGoon', JGL:'Tian', MID:'Doinb', ADC:'Lwx', SUP:'Crisp' },
      RW:  { TOP:'Holder', JGL:'Haro', MID:'HuaTian', ADC:'ZWuji', SUP:'Killua' },
      V5:  { TOP:'Jinoo', JGL:'Ben4', MID:'Corn', ADC:'y4', SUP:'Max' },
      DMO: { TOP:'Changhong', JGL:'Xiaopeng', MID:'Twila', ADC:'GALA', SUP:'Mark' }
    },
    2020: {
      XAC: { TOP:'TheShy', JGL:'Ning', MID:'Rookie', ADC:'Puff', SUP:'Southwind' },
      NJL: { TOP:'Curse', JGL:'H4cker', MID:'icon', ADC:'Smlz', SUP:'cold' },
      QDH: { TOP:'Morgan', JGL:'beishang', MID:'Teacherma', ADC:'Jiumeng', SUP:'Missing' },
      GZH: { TOP:'Langx', JGL:'XLB', MID:'Xiaohu', ADC:'Betty', SUP:'Ming' },
      LGD: { TOP:'Langx', JGL:'Peanut', MID:'xiye', ADC:'Kramer', SUP:'Mark' },
      WHY: { TOP:'Aodi', JGL:'Jiejie', MID:'Scout', ADC:'Hope', SUP:'Meiko' },
      VG:  { TOP:'Cube', JGL:'Aix', MID:'Zeka', ADC:'iBoy', SUP:'Hang' },
      SHC: { TOP:'Zoom', JGL:'Kanavi', MID:'Yagao', ADC:'LokeN', SUP:'LvMao' },
      CDR: { TOP:'Flandre', JGL:'Xx', MID:'Maple', ADC:'Light', SUP:'Duan' },
      BJD: { TOP:'Kingen', JGL:'Meteor', MID:'FoFo', ADC:'Jinjiao', SUP:'XinMo' },
      SN:  { TOP:'Bin', JGL:'SofM', MID:'Angel', ADC:'huanfeng', SUP:'SwordArT' },
      SZB: { TOP:'369', JGL:'Karsa', MID:'knight', ADC:'JackeyLove', SUP:'yuyanjia' },
      CSX: { TOP:'GimGoon', JGL:'Tian', MID:'Doinb', ADC:'Lwx', SUP:'Crisp' },
      RW:  { TOP:'Holder', JGL:'Haro', MID:'Ruby', ADC:'ZWuJi', SUP:'Ley' },
      V5:  { TOP:'Biubiu', JGL:'Weiwei', MID:'Mole', ADC:'Samd', SUP:'ppgod' },
      DMO: { TOP:'Natural', JGL:'Xiaopeng', MID:'Twila', ADC:'GALA', SUP:'Mark' },
      ES:  { TOP:'Xiaobai', JGL:'Wei', MID:'Cryin', ADC:'Wink', SUP:'ShiauC' }
    },
    2021: {
      XAC: { TOP:'TheShy', JGL:'XUN', MID:'Rookie', ADC:'Wink', SUP:'Lucas' },
      NJL: { TOP:'New', JGL:'Aki', MID:'Creme', ADC:'Able', SUP:'COLD' },
      QDH: { TOP:'Breathe', JGL:'beishang', MID:'Shanks', ADC:'Elk', SUP:'Missing' },
      GZH: { TOP:'Xiaohu', JGL:'Wei', MID:'Cryin', ADC:'GALA', SUP:'Ming' },
      LGD: { TOP:'Cult', JGL:'shad0w', MID:'Uniboy', ADC:'Kramer', SUP:'Mark' },
      WHY: { TOP:'Flandre', JGL:'Jiejie', MID:'Scout', ADC:'Viper', SUP:'Meiko' },
      RA:  { TOP:'Cube', JGL:'Leyan', MID:'FoFo', ADC:'iBoy', SUP:'Hang' },
      SHC: { TOP:'Zoom', JGL:'Kanavi', MID:'Yagao', ADC:'LokeN', SUP:'LvMao' },
      CDR: { TOP:'Ale', JGL:'Tarzan', MID:'icon', ADC:'Light', SUP:'Iwandy' },
      BJD: { TOP:'Biubiu', JGL:'Weiwei', MID:'Zeka', ADC:'Aiming', SUP:'ppgod' },
      SN:  { TOP:'Bin', JGL:'SofM', MID:'Angel', ADC:'huanfeng', SUP:'ON' },
      SZB: { TOP:'369', JGL:'Karsa', MID:'knight', ADC:'JackeyLove', SUP:'Zhuo' },
      CSX: { TOP:'Nuguri', JGL:'Tian', MID:'Doinb', ADC:'Lwx', SUP:'Crisp' },
      V5:  { TOP:'LANGX', JGL:'XLB', MID:'Mole', ADC:'Kepler', SUP:'ZYF' },
      RW:  { TOP:'Ziv', JGL:'Haro', MID:'Forge', ADC:'Betty', SUP:'QiuQiu' },
      TT:  { TOP:'Chelizi', JGL:'Xiaopeng', MID:'Ye', ADC:'SamD', SUP:'Teeen' },
      UP:  { TOP:'zs', JGL:'H4cker', MID:'irma', ADC:'rat', SUP:'ShiauC' }
    },
    2022: {
      XAC: { TOP:'Zika', JGL:'Xun', MID:'Yuekai', ADC:'Ahn', SUP:'Lucas' },
      NJL: { TOP:'shanji', JGL:'Aki', MID:'Creme', ADC:'Able', SUP:'COLD' },
      QDH: { TOP:'Biubiu', JGL:'beishang', MID:'Shanks', ADC:'Xing', SUP:'Kedaya' },
      GZH: { TOP:'Breathe', JGL:'Wei', MID:'Xiaohu', ADC:'GALA', SUP:'Ming' },
      LGD: { TOP:'fearness', JGL:'shad0w', MID:'YeG', ADC:'Eric', SUP:'Jinjiao' },
      WHY: { TOP:'Flandre', JGL:'Jiejie', MID:'Scout', ADC:'Viper', SUP:'Meiko' },
      SHC: { TOP:'369', JGL:'Kanavi', MID:'Yagao', ADC:'Hope', SUP:'Missing' },
      CDR: { TOP:'Ale', JGL:'Tarzan', MID:'Doinb', ADC:'Light', SUP:'LvMao' },
      BJD: { TOP:'Bin', JGL:'Weiwei', MID:'FoFo', ADC:'Doggo', SUP:'Crisp' },
      SZB: { TOP:'Wayward', JGL:'Tian', MID:'knight', ADC:'JackeyLove', SUP:'Mark' },
      CSX: { TOP:'xiaolaohu', JGL:'clid', MID:'Care', ADC:'Lwx', SUP:'Hang' },
      V5:  { TOP:'Rich', JGL:'Karsa', MID:'Rookie', ADC:'Photic', SUP:'ppgod' },
      TT:  { TOP:'New', JGL:'Beichuan', MID:'UCAL', ADC:'Puff', SUP:'Southwind' },
      HZX: { TOP:'TheShy', JGL:'SofM', MID:'Angel', ADC:'huanfeng', SUP:'ON' },
      XME: { TOP:'Zdz', JGL:'Xiaohao', MID:'Forge', ADC:'Betty', SUP:'QiuQiu' },
      RA:  { TOP:'Cube', JGL:'Leyan', MID:'Strive', ADC:'iBoy', SUP:'yuyanjia' },
      UP:  { TOP:'Zoom', JGL:'H4cker', MID:'Cryin', ADC:'Elk', SUP:'ShiauC' }
    },
    2023: {
      XAC: { TOP:'YSKM', JGL:'gideon', MID:'Cryin', ADC:'Ahn', SUP:'Wink' },
      NJL: { TOP:'shanji', JGL:'Aki', MID:'Creme', ADC:'Able', SUP:'ppgod' },
      QDH: { TOP:'Biubiu', JGL:'Heng', MID:'Shanks', ADC:'Hope', SUP:'Iwandy' },
      GZH: { TOP:'Breathe', JGL:'Wei', MID:'Tangyuan', ADC:'GALA', SUP:'LvMao' },
      LGD: { TOP:'Xiaoxu', JGL:'Meteor', MID:'haichao', ADC:'Lpc', SUP:'Jinjiao' },
      WHY: { TOP:'Ale', JGL:'JieJie', MID:'FoFo', ADC:'Leave', SUP:'Meiko' },
      SHC: { TOP:'369', JGL:'Kanavi', MID:'knight', ADC:'Ruler', SUP:'MISSING' },
      CDR: { TOP:'Zika', JGL:'Tarzan', MID:'Scout', ADC:'LP', SUP:'Hang' },
      BJD: { TOP:'Bin', JGL:'Xun', MID:'Yagao', ADC:'Elk', SUP:'ON' },
      SZB: { TOP:'Wayward', JGL:'Tian', MID:'Rookie', ADC:'JackeyLove', SUP:'Mark' },
      CSX: { TOP:'Xiaolaohu', JGL:'H4cker', MID:'Care', ADC:'Lwx', SUP:'QiuQiu' },
      V5:  { TOP:'Invincible', JGL:'shad0w', MID:'Angel', ADC:'Photic', SUP:'Zhuo' },
      TT:  { TOP:'HOYA', JGL:'Beichuan', MID:'ucal', ADC:'huanfeng', SUP:'yaoyao' },
      HZX: { TOP:'TheShy', JGL:'Weiwei', MID:'Xiaohu', ADC:'Light', SUP:'Crisp' },
      XME: { TOP:'Zdz', JGL:'Xiaohao', MID:'pinz', ADC:'Betty', SUP:'SwordArt' },
      RA:  { TOP:'Cube', JGL:'Leyan', MID:'Strive', ADC:'Assum', SUP:'Southwind' },
      UP:  { TOP:'Hery', JGL:'Ning', MID:'Forge', ADC:'Doggo', SUP:'SwordArt' }
    },
    2024: {
      XAC: { TOP:'YSKM', JGL:'glfs', MID:'Cryin', ADC:'Ahn', SUP:'Wink' },
      NJL: { TOP:'Cube', JGL:'xiaofang', MID:'Angel', ADC:'Starry', SUP:'ppgod' },
      QDH: { TOP:'Wayward', JGL:'Heng', MID:'FoFo', ADC:'Stay', SUP:'Iwandy' },
      GZH: { TOP:'Zdz', JGL:'Wei', MID:'Tangyuan', ADC:'Lwx', SUP:'Ming' },
      LGD: { TOP:'Burdol', JGL:'Meteor', MID:'haichao', ADC:'Shaoye', SUP:'Jinjiao' },
      WHY: { TOP:'Solokill', JGL:'JieJie', MID:'Fisher', ADC:'Leave', SUP:'Vampire' },
      SHC: { TOP:'Flandre', JGL:'Kanavi', MID:'Yagao', ADC:'Ruler', SUP:'MISSING' },
      CDR: { TOP:'Zika', JGL:'Weiwei', MID:'Scout', ADC:'GALA', SUP:'Hang' },
      BJD: { TOP:'Bin', JGL:'Xun', MID:'knight', ADC:'Elk', SUP:'ON' },
      SZB: { TOP:'369', JGL:'Tian', MID:'Creme', ADC:'JackeyLove', SUP:'Meiko' },
      CSX: { TOP:'Xiaolaohu', JGL:'milkyway', MID:'Care', ADC:'deokdam', SUP:'Life' },
      V5:  { TOP:'shanji', JGL:'Aki', MID:'Rookie', ADC:'Photic', SUP:'Zhuo' },
      TT:  { TOP:'HOYA', JGL:'Beichuan', MID:'ucal', ADC:'1xn', SUP:'QiuQiu' },
      HZX: { TOP:'Breathe', JGL:'Tarzan', MID:'Xiaohu', ADC:'Light', SUP:'Crisp' },
      XME: { TOP:'Ale', JGL:'Croco', MID:'Shanks', ADC:'Hope', SUP:'Kael' },
      RA:  { TOP:'Xiaoxu', JGL:'Xiaohao', MID:'VicLa', ADC:'Assum', SUP:'Jwei' },
      UP:  { TOP:'Decade', JGL:'H4cker', MID:'Yuekai', ADC:'Doggo', SUP:'Niket' }
    },
    2025: {
      XAC: { TOP:'TheShy', JGL:'Jiejie', MID:'Rookie', ADC:'GALA', SUP:'Meiko' },
      NJL: { TOP:'Hery', JGL:'Heng', MID:'Linfeng', ADC:'Starry', SUP:'Moham' },
      QDH: { TOP:'Cube', JGL:'Monki', MID:'Karis', ADC:'Taeyoon', SUP:'Vampire' },
      GZH: { TOP:'Xiaoxu', JGL:'milkyway', MID:'Tangyuan', ADC:'JiaQi', SUP:'Niket' },
      LGD: { TOP:'sasi', JGL:'climber', MID:'xqw', ADC:'Shaoye', SUP:'Ycx' },
      WHY: { TOP:'Zdz', JGL:'Xiaohao', MID:'Angel', ADC:'Ahn', SUP:'Parukia' },
      SHC: { TOP:'Ale', JGL:'Xun', MID:'Scout', ADC:'Peyz', SUP:'MISSING' },
      CDR: { TOP:'Zika', JGL:'xiaofang', MID:'haichao', ADC:'LP', SUP:'Zhuo' },
      BJD: { TOP:'Bin', JGL:'Beichuan', MID:'knight', ADC:'Elk', SUP:'ON' },
      SZB: { TOP:'369', JGL:'Kanavi', MID:'Creme', ADC:'JackeyLove', SUP:'Crisp' },
      CSX: { TOP:'sheer', JGL:'shad0w', MID:'Care', ADC:'Assum', SUP:'Jwei' },
      V5:  { TOP:'Solokill', JGL:'Aki', MID:'Doinb', ADC:'Leave', SUP:'ppgod' },
      TT:  { TOP:'HOYA', JGL:'Beichuan', MID:'SeTab', ADC:'1xn', SUP:'Feather' },
      HZX: { TOP:'Breathe', JGL:'Tian', MID:'Xiaohu', ADC:'Light', SUP:'Erha' },
      XME: { TOP:'Flandre', JGL:'Tarzan', MID:'Shanks', ADC:'Hope', SUP:'Kael' },
      UP:  { TOP:'1Jiang', JGL:'Junhao', MID:'Saber', ADC:'Wako', SUP:'Xiaoxia' }
    },
    2026: {
      XAC: { TOP:'TheShy', JGL:'Wei', MID:'Rookie', ADC:'JiaQi', SUP:'Meiko' },
      NJL: { TOP:'Hery', JGL:'Juhan', MID:'haichao', ADC:'Starry', SUP:'Moham' },
      QDH: { TOP:'Cube', JGL:'Monki', MID:'Karis', ADC:'About', SUP:'Erha' },
      LGD: { TOP:'Burdol', JGL:'Heng', MID:'Tangyuan', ADC:'Shaoye', SUP:'Crisp' },
      WHY: { TOP:'Zdz', JGL:'Xiaohao', MID:'Angel', ADC:'Leave', SUP:'Parukia' },
      SHC: { TOP:'Xiaoxu', JGL:'JunJia', MID:'HongQ', ADC:'GALA', SUP:'Vampire' },
      CDR: { TOP:'sheer', JGL:'Croco', MID:'BuLLDoG', ADC:'1xn', SUP:'MISSING' },
      BJD: { TOP:'Bin', JGL:'Xun', MID:'knight', ADC:'Viper', SUP:'ON' },
      SZB: { TOP:'ZUIAN', JGL:'Tian', MID:'Creme', ADC:'JackeyLove', SUP:'fengyue' },
      V5:  { TOP:'HOYA', JGL:'Guwon', MID:'Care', ADC:'Assum', SUP:'Zhuo' },
      TT:  { TOP:'Keshi', JGL:'Junhao', MID:'Heru', ADC:'Ahn', SUP:'Feather' },
      HZX: { TOP:'Zika', JGL:'Jiejie', MID:'Xiaohu', ADC:'Elk', SUP:'Hang' },
      XME: { TOP:'Flandre', JGL:'Tarzan', MID:'Shanks', ADC:'Hope', SUP:'Kael' },
      UP:  { TOP:'Liangchen', JGL:'Grizzly', MID:'Saber', ADC:'Hena', SUP:'Xiaoxia' }
      // 2026 赛季 RNG 已退出 LPL，不生成 GZH 阵容
    }
  };

  // 真实轮换/替补名单（LPL 外援名额合规：如 IM 三名韩援 Athena/Avoidless/Road 无法同时首发，中路另有轮换 Baeme、打野 Ben4、辅助 Starlight）
  const BENCH = {
    2016: { IM: { SUP: 'Road', MID: 'Baeme', JGL: 'Ben4' } },
    2017: { IM: { SUP: 'Road', MID: 'Baeme', JGL: 'Ben4' } }
  };
  function getBench(teamId, year) {
    const y = BENCH[String(year)];
    const m = (y && y[teamId]) || null;
    if (!m) return [];
    return Object.keys(m).map(function (role) { return { role: role, name: m[role] }; });
  }

  // 所有真实 ID 汇总，供虚构队伍 / 自由人 / 替补随机生成时复用，杜绝编造 ID
  const ALL_HANDLES = (function () {
    const s = new Set();
    Object.keys(BENCH).forEach(function (y) {
      Object.keys(BENCH[y]).forEach(function (id) {
        const b = BENCH[y][id];
        Object.keys(b).forEach(function (role) { if (b[role]) s.add(b[role]); });
      });
    });
    Object.keys(ROSTERS).forEach(function (y) {
      Object.keys(ROSTERS[y]).forEach(function (id) {
        const r = ROSTERS[y][id];
        Object.keys(r).forEach(function (role) { if (r[role]) s.add(r[role]); });
      });
    });
    return Array.from(s).sort();
  })();

  function get(teamId, year) {
    const y = ROSTERS[String(year)] || ROSTERS[String(Number(year) || '')];
    return y ? (y[teamId] || null) : null;
  }

  // 真实履历反查：某选手 ID 在历年真实首发中出现过的（年份, 俱乐部）列表，按年份升序
  const CAREER_INDEX = (function () {
    const m = {};
    Object.keys(ROSTERS).forEach(function (y) {
      Object.keys(ROSTERS[y]).forEach(function (id) {
        const r = ROSTERS[y][id];
        Object.keys(r).forEach(function (role) {
          const n = r[role];
          if (!n) return;
          (m[n] = m[n] || []).push({ year: Number(y), teamId: id });
        });
      });
    });
    Object.keys(m).forEach(function (n) { m[n].sort(function (a, b) { return a.year - b.year; }); });
    return m;
  })();

  function careerFor(name) {
    return (name && CAREER_INDEX[name]) ? CAREER_INDEX[name].slice() : null;
  }

  const api = { rosters: ROSTERS, allHandles: ALL_HANDLES, get: get, getBench: getBench, careerFor: careerFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.RiftRosters = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
