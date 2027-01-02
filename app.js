/* ==========================================================================
   RIFT EXEC · 峡谷操盘手 — 应用控制器（状态、交互、直播模拟、存读档）
   ========================================================================== */
(function () {
  'use strict';

  const D = window.RD;
  const E = window.RiftEngine;
  const U = window.UI;
  const V = window.RiftViews;
  const M = window.RiftModals;
  const AU = window.RiftAudio;

  const STORE_KEY = 'rift_exec_saves_v1';
  const SETTINGS_KEY = 'rift_exec_settings_v1';
  const app = document.getElementById('app');
  const modalRoot = document.getElementById('modal-root');
  const toastRoot = document.getElementById('toast-root');

  let S = null;
  let store = { slots: {} };
  let settings = { reduceMotion: false, autoSave: true, fastLive: false };
  let liveTimer = null;
  let cmdTimer = null;
  const CMD_WAIT = 3200;
  const ui = {
    view: 'dashboard',
    busy: false,
    navOpen: false,
    startMode: 'lpl',
    startClub: 'SHC',
    startYear: D.DEFAULT_START_YEAR,
    startDifficulty: 'normal',
    managerName: '',
    customTeam: {
      name: 'Daybreak Vanguards', code: 'DBV', en: 'DAYBREAK VANGUARDS', city: 'Shanghai',
      glyph: 'D', colorIndex: 1, budget: 'standard', starRole: 'MID', logo: null
    },
    marketTab: 'buy',
    marketRole: 'ALL',
    marketStatus: 'affordable',
    marketSort: 'ovr',
    marketSearch: '',
    marketPage: 1,
    scheduleTab: 'mine',
    scheduleRound: 1,
    standingsTab: null,
    analyticsTab: 'overview',
    analyticsSeason: 'all',
    focusId: null,
    modalOpts: null,
    liveData: null,
    pendingAdvance: null,
    negotiation: null
  };

  /* ======================================================================
     存储
     ====================================================================== */
  function loadStore() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      store = raw ? JSON.parse(raw) : { slots: {} };
      if (!store || typeof store !== 'object') store = { slots: {} };
      if (!store.slots || typeof store.slots !== 'object') store.slots = {};
    } catch (e) { store = { slots: {} }; }
  }
  function persist() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); return true; }
    catch (e) { toast('本地存储写入失败（可能空间不足），请导出存档备份。', 'error', 4200); return false; }
  }
  function defaultSettings() {
    return Object.assign({ reduceMotion: false, autoSave: true, fastLive: false, simplifyLiveFx: false, uiTheme: 'light' }, AU ? AU.DEFAULTS : {});
  }
  function loadSettings() {
    const base = defaultSettings();
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      settings = Object.assign(base, raw ? JSON.parse(raw) : {});
    } catch (e) { settings = base; }
    applySettings();
  }
  function bodySettingClasses() {
    return (settings.reduceMotion ? ' reduce-motion' : '')
      + (settings.simplifyLiveFx ? ' simplify-live-fx' : '')
      + (settings.uiTheme === 'dark' ? ' theme-dark' : '');
  }
  function applySettings() {
    document.body.classList.toggle('reduce-motion', !!settings.reduceMotion);
    document.body.classList.toggle('simplify-live-fx', !!settings.simplifyLiveFx);
    const dark = settings.uiTheme === 'dark';
    document.body.classList.toggle('theme-dark', dark);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    if (AU) AU.configure(settings);
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* noop */ }
  }
  function settingValueFromInput(t) {
    if (t.type === 'checkbox') return !!t.checked;
    if (t.type === 'range') return Number(t.value);
    return t.value;
  }
  function formatSettingLabel(key, val) {
    if (key === 'sfxVolume' || key === 'ttsVolume' || key === 'customVoiceVolume') return `${Math.round(Number(val) * 100)}%`;
    if (key === 'ttsRate') return `${Number(val).toFixed(2)}x`;
    if (key === 'ttsPitch') return Number(val).toFixed(2);
    return String(val);
  }
  function refreshVoicePackSection() {
    const box = document.getElementById('voicePackSection');
    if (box) box.innerHTML = M.voicePackSectionHTML();
  }
  function refreshTtsVoiceSelect() {
    const sel = document.getElementById('ttsVoiceSelect');
    if (sel && M.ttsVoiceOptionsHTML) {
      const cur = settings.ttsVoiceURI || 'auto';
      sel.innerHTML = M.ttsVoiceOptionsHTML(cur);
      sel.value = cur;
    }
  }
  function handleVoiceFileUpload(slot, file) {
    if (!AU || !file) return;
    if ((file.size || 0) > 15 * 1024 * 1024) { toast('音频文件过大，请选择 15MB 以内的语音片段。', 'error'); return; }
    AU.unlock();
    AU.saveClip(slot, file).then((meta) => {
      refreshVoicePackSection();
      AU.playSlotPreview(slot);
      toast(`已导入「${meta.name}」并自动试听。`, 'success', 2600);
    }).catch((e) => { toast((e && e.message) || '音频导入失败', 'error'); });
  }
  function liveDelay(ms) { return settings.fastLive ? Math.max(120, Math.round(ms * 0.35)) : ms; }
  function formatTime(ts) {
    if (!ts) return '';
    try {
      return new Date(ts).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
    } catch (e) { return ''; }
  }
  function makeRecord() {
    const team = U.TEAM_INDEX[S.clubId];
    return {
      meta: {
        clubId: S.clubId, clubName: team ? team.name : S.clubId, managerName: S.managerName,
        season: S.season, week: S.week, phase: S.phase, savedAt: Date.now(),
        mode: S.mode || 'lpl', leagueTier: S.leagueTier || 'lpl', leagueName: (D.LEAGUES[S.leagueTier || 'lpl'] || {}).fullName || '',
        year: S.year || D.DEFAULT_START_YEAR
      },
      state: JSON.parse(JSON.stringify(S))
    };
  }
  function autosave() {
    if (!S || ui.busy || !settings.autoSave) return;
    const rec = makeRecord();
    store.slots.auto = rec;
    persist();
  }
  function validateState(st) {
    if (!st || typeof st !== 'object') return false;
    // 在读档校验前把联赛战队表注册进 UI / 引擎，保证自建队伍与升级后存档可读
    if (st.teams && Array.isArray(st.teams) && st.teams.length) {
      U.registerTeams(st.teams.concat(st.intlLive && st.intlLive.teams ? st.intlLive.teams : []));
      E.activateLeague(st);
    }
    if (!U.TEAM_INDEX[st.clubId]) return false;
    if (!st.rosters || !Array.isArray(st.rosters[st.clubId]) || st.rosters[st.clubId].length < 5) return false;
    if (!Array.isArray(st.schedule) || st.schedule.length < 1) return false;
    if (!st.objectives || !st.tactics || !st.facilities || !st.lineup) return false;
    return true;
  }
  function normalizeState(st) {
    if ((st.version || 0) < 4) st.version = 4;
    st.mode = st.mode || 'lpl';
    st.leagueTier = st.leagueTier || 'lpl';
    // 年份体系：旧存档按当前赛季回推年份，并补齐名录 / 转会日志
    st.year = st.year || Math.min(D.YEAR_MAX, D.YEAR_MIN + (st.season || 1) - 1);
    st.joined = st.joined !== false;
    st.transferLog = st.transferLog || [];
    st.leagueHistory = st.leagueHistory || [{ year: st.year, teams: (st.teams || []).map((t) => ({ id: t.id, code: t.code, name: t.name, city: t.city })) }];
    st.teams = (st.teams && st.teams.length) ? st.teams : D.TEAMS.map((t) => Object.assign({}, t));
    st.academy = Object.assign(E.makeAcademyState(), st.academy || {});
    st.retirements = st.retirements || [];
    E.ensureOperations(st);
    if (E.ensureSeasonBusinessState) E.ensureSeasonBusinessState(st);
    st.trophyDetails = st.trophyDetails || [];
    // v1.2：仅补齐赛制标签，不重构进行中的 state.playoffs.rounds
    if (st.playoffs && Array.isArray(st.playoffs.rounds) && E.formatForYear) {
      const fmt = E.formatForYear(st.year);
      if (fmt) {
        st.playoffs.formatId = st.playoffs.formatId || fmt.id;
        st.playoffs.splitName = st.playoffs.splitName || fmt.split;
        st.playoffs.formatVerified = st.playoffs.formatVerified != null ? st.playoffs.formatVerified : (fmt.verified === true);
        st.playoffs.formatLabel = st.playoffs.formatLabel || (st.playoffs.formatVerified ? fmt.rounds : '赛制待考');
        st.playoffs.formatNote = st.playoffs.formatNote || (st.playoffs.formatVerified ? fmt.rounds : `${fmt.rounds} · 待双源核实`);
        st.playoffs.format = st.playoffs.format || fmt;
        st.playoffs.gauntlet = st.playoffs.gauntlet || null;
        st.playoffs.lowerBracket = st.playoffs.lowerBracket || null;
        st.playoffs.championCoach = st.playoffs.championCoach || null;
      }
    }
    st.youthSquad = st.youthSquad || [];
    st.youthIntake = st.youthIntake || null;
    st.promotionHistory = st.promotionHistory || [];
    st.news = st.news || [];
    st.freeAgents = st.freeAgents || [];
    st.matchReports = st.matchReports || {};
    st.seasonStats = st.seasonStats || {};
    st.history = st.history || [];
    st.intlArchive = st.intlArchive || [];
    st.intlHistory = st.intlHistory || [];
    st.eventHistory = st.eventHistory || [];
    st.aiTactics = st.aiTactics || {};
    st.aiChemistry = st.aiChemistry || {};
    st.tacticMastery = st.tacticMastery || {};
    st.financeHistory = st.financeHistory || [{ week: 0, season: st.season || 1, cash: st.cash || 0 }];
    st.training = st.training || { plan: 'teamfight', intensity: 'standard' };
    if (E.ensureThirdTeam) E.ensureThirdTeam(st);
    if (E.migratePlayerIdentities) E.migratePlayerIdentities(st);
    // 进行中的旧档若存在八强半决赛重复晋级，载入时自动依据 QF 胜者重算
    if (st.phase === 'playoffs' && E.repairPlayoffBracket) E.repairPlayoffBracket(st);
    if (E.applyOriginsToAll) { E.applyOriginsToAll(st); E.ensureLineup(st); }
    if (st.phase === 'offseason' && !st.seasonSummary) st.phase = 'regular';
    return st;
  }

  /* ======================================================================
     渲染与提示
     ====================================================================== */
  function registerAllTeams() {
    if (!S) return;
    U.registerTeams((S.teams || []).concat(S.intlLive && S.intlLive.teams ? S.intlLive.teams : []).concat(ui.ldlLiveTeams || []));
  }
  function ensureTeamsInIndex(tids) {
    (tids || []).forEach((tid) => {
      if (!tid || U.TEAM_INDEX[tid]) return;
      const pools = [];
      if (S && S.intlLive && S.intlLive.teams) pools.push(S.intlLive.teams);
      if (S && S.lastIntlEvent && S.lastIntlEvent.teams) pools.push(S.lastIntlEvent.teams);
      (S && S.intlArchive ? S.intlArchive : []).forEach((a) => { if (a.teams) pools.push(a.teams); });
      for (const p of pools) {
        const t = p.find((x) => x.id === tid);
        if (t) { U.TEAM_INDEX[tid] = t; break; }
      }
    });
  }
  function intlScoreToastText(m) {
    if (!m) return '已完成';
    return `${U.TEAM_INDEX[m.a] ? U.TEAM_INDEX[m.a].name : m.a} ${m.homeWins}:${m.awayWins} ${U.TEAM_INDEX[m.b] ? U.TEAM_INDEX[m.b].name : m.b}`;
  }
  function handleIntlAfterStep(res, opts) {
    opts = opts || {};
    const finished = (res && res.finishedTournament) || (S && S.intlLive && S.intlLive.finished);
    let finRes = null;
    if (finished && S.intlLive) finRes = E.finalizeIntlTournament(S, Math.random);
    ui.intlStageViewIdx = null;
    registerAllTeams();
    autosave(); render();
    if (finRes && finRes.event) {
      ui.intlGameIdx = 0; ui.intlReportArchiveIdx = null;
      openModal(M.intlReportModal(S, 0), { size: 'xl', cls: 'intl-report-modal', patchId: reportPatchIdOf(S.lastIntlEvent) });
      return true;
    }
    return false;
  }

  function render() {
    U.setYear(S ? S.year : ui.startYear);
    if (!S) {
      const year = ui.startYear;
      const clubs = E.getStartClubs(year);
      const preview = E.makeCustomTeam(Object.assign({}, ui.customTeam, { managerName: ui.managerName, year }));
      U.registerTeams(clubs.concat([preview]));
      if (!clubs.some((t) => t.id === ui.startClub)) ui.startClub = clubs[0].id;
      const sel = U.TEAM_INDEX[ui.startClub] || clubs[0];
      app.innerHTML = V.startScreen({
        mode: ui.startMode, selected: sel, managerName: ui.managerName,
        custom: ui.customTeam, customPreview: preview,
        year, yearList: D.YEAR_LIST, yearTeams: clubs, eraLabel: D.eraLabel(year),
        difficulty: ui.startDifficulty,
        saveInfo: store.slots.auto ? store.slots.auto.meta : null
      });
      document.body.className = 'mode-start' + bodySettingClasses();
      const rail = app.querySelector('.crest-rail');
      const railSel = rail && rail.querySelector('.rail-item.selected');
      if (rail && railSel) {
        rail.scrollLeft = Math.max(0, railSel.offsetLeft - rail.clientWidth / 2 + railSel.clientWidth / 2);
      }
      return;
    }
    registerAllTeams();
    app.innerHTML = V.shell(S, ui, V.renderView(S, ui));
    document.body.className = 'mode-game' + (ui.busy ? ' is-busy' : '') + bodySettingClasses();
    if (ui.focusId) {
      const el = document.getElementById(ui.focusId);
      if (el) {
        el.focus();
        try { if (el.setSelectionRange && typeof el.value === 'string') el.setSelectionRange(el.value.length, el.value.length); } catch (e) { /* noop */ }
      }
      ui.focusId = null;
    }
  }

  // 开始界面自建队伍表单：局部刷新预览，避免重建 DOM 打断输入与点击
  function refreshStartPreview() {
    if (S) return;
    const p = E.makeCustomTeam(Object.assign({}, ui.customTeam, { managerName: ui.managerName, year: ui.startYear }));
    U.registerTeams(E.getStartClubs(ui.startYear).concat([p]));
    const power = Number(p.baseOvr || 0).toFixed(1);
    const box = document.querySelector('.create-preview');
    if (box) {
      box.style.setProperty('--tc', p.colors.primary);
      const crestEl = box.querySelector('.cp-crest');
      if (crestEl) crestEl.innerHTML = U.crest(p.id, 96);
      const leCrest = document.querySelector('.le-crest');
      if (leCrest) leCrest.innerHTML = U.crest(p.id, 60);
      const nm = box.querySelector(':scope > strong'), en = box.querySelector(':scope > small');
      if (nm) nm.textContent = p.name;
      if (en) en.textContent = `${p.code} · ${p.en}`;
      const facts = box.querySelectorAll('.cp-facts span b');
      if (facts[0]) facts[0].textContent = `${U.fmt(p.cash)} 万`;
      if (facts[1]) facts[1].textContent = String(power);
    }
    const hb = document.querySelector('.hero-board');
    if (hb) {
      hb.style.setProperty('--tc', p.colors.primary);
      const hc = hb.querySelector('.hb-center');
      if (hc) hc.innerHTML = U.crest(p.id, 88) + `<span class="hb-code">${U.esc(p.code)}</span>`;
      const cap = hb.querySelector('.hb-caption span:last-child');
      if (cap) cap.textContent = p.motto;
    }
    const ss = document.querySelector('.selected-summary');
    if (ss) {
      ss.style.setProperty('--tc', p.colors.primary);
      const head = ss.querySelector('.ss-head');
      if (head) head.innerHTML = `${U.crestBox(p.id, 46)}<div class="ss-title"><strong>${U.esc(p.name)}</strong><span>${U.esc(p.code)} · ${U.esc(p.city)}</span></div><div class="ss-power"><b>${power}</b><span>纸面战力</span></div>`;
      const desc = ss.querySelector('.ss-desc');
      if (desc) desc.textContent = p.desc;
    }
  }

  function toast(msg, type, ms) {
    const el = document.createElement('div');
    el.className = `toast toast-${type || 'info'}`;
    el.innerHTML = `${U.icon(type === 'success' ? 'check' : type === 'error' ? 'alert' : 'info', 16)}<span>${U.esc(msg)}</span>`;
    toastRoot.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 260); }, ms || 2800);
  }

  function reportPatchIdOf(ev) {
    if (!ev || !S) return null;
    const list = E.getBalancePatchList ? E.getBalancePatchList(S) : (S.balancePatch ? [S.balancePatch] : []);
    const hit = (ev.patchId && list.find((x) => x.id === ev.patchId))
      || list.find((x) => x.year === ev.year && (x.honorType || x.type) === (ev.honorType || ev.type));
    return hit ? hit.id : null;
  }

  let liveShellHtml = '';
  function openModal(innerHtml, opts) {
    opts = opts || {};
    if (!innerHtml || !String(innerHtml).trim()) {
      toast('暂无可显示的详情内容', 'warn');
      return;
    }
    const liveForSubModal = opts.liveKeep ? ui.liveData : null;
    if (opts.liveKeep) liveShellHtml = modalRoot.innerHTML;
    closeModal(true);
    ui.modalOpts = opts;
    if (liveForSubModal) ui.liveData = liveForSubModal;
    modalRoot.innerHTML = `<div class="modal-overlay"><div class="modal-dialog ${opts.size || 'md'} ${opts.cls || ''}" role="dialog" aria-modal="true">${innerHtml}</div></div>`;
    modalRoot.querySelector('.modal-overlay').addEventListener('mousedown', (e) => {
      if (e.target === e.currentTarget && !(ui.modalOpts && ui.modalOpts.locked)) closeModal();
    });
    document.body.classList.add('modal-open');
    const dlg = modalRoot.querySelector('.modal-dialog');
    if (dlg) dlg.scrollTop = 0;
  }
  function closeModal(force) {
    if (!force && ui.modalOpts && ui.modalOpts.locked) return;
    const closingPatchId = ui.modalOpts && ui.modalOpts.patchId;
    const keepLive = !!(ui.modalOpts && ui.modalOpts.liveKeep);
    const liveBeforeClose = ui.liveData;
    clearLiveTimer();
    if (window.RiftMap) window.RiftMap.destroy();
    modalRoot.innerHTML = '';
    document.body.classList.remove('modal-open');
    ui.modalOpts = null;
    ui.liveData = keepLive ? liveBeforeClose : null;
    if (keepLive) {
      modalRoot.innerHTML = liveShellHtml;
      liveShellHtml = '';
      document.body.classList.add('modal-open');
      const ov = modalRoot.querySelector('.modal-overlay');
      if (ov) ov.addEventListener('mousedown', (e) => {
        if (e.target === e.currentTarget && !(ui.modalOpts && ui.modalOpts.locked)) closeModal();
      });
    }
    if (keepLive && liveBeforeClose && !liveBeforeClose.finished && !liveBeforeClose.cmdPending) {
      liveTimer = setTimeout(liveStep, liveDelay(420));
    }
    // 玩家主动关闭「带蓝贴的」三大赛战报 / 赛季总结后，精准自动弹出该届蓝贴一次（MSC 等无蓝贴赛事不弹、不抢占新弹窗）
    if (!force && S && closingPatchId) {
      const pid = closingPatchId;
      ui.patchAutoShown = ui.patchAutoShown || {};
      const listNow = E.getBalancePatchList ? E.getBalancePatchList(S) : (S.balancePatch ? [S.balancePatch] : []);
      const existsNow = listNow.some((x) => x.id === pid);
      if (existsNow && !ui.patchAutoShown[pid]) {
        setTimeout(() => {
          if (!S || ui.patchAutoShown[pid]) return;
          if (modalRoot.querySelector('.modal-overlay')) return;
          if (!M || typeof M.riotPatchModal !== 'function') return;
          const listLater = E.getBalancePatchList ? E.getBalancePatchList(S) : [];
          if (!listLater.some((x) => x.id === pid)) return;
          const html = M.riotPatchModal(S, pid);
          if (!html) return;
          ui.patchAutoShown[pid] = true;
          openModal(html, { size: 'lg', cls: 'riot-patch-dialog' });
        }, 140);
      }
    }
  }
  /* ======================================================================
     实战推演实验室（Rust WASM 蒙特卡洛）
     ====================================================================== */
  function defaultSimLabOppId() {
    try {
      const m = E.getNextMatch(S);
      if (m) {
        const oid = E.getOpponentId(m, S.clubId);
        if (oid && oid !== S.clubId) return oid;
      }
    } catch (e) { /* 非常规赛阶段忽略 */ }
    const t = (S.teams || []).find((x) => x.id !== S.clubId);
    return t ? t.id : '';
  }
  function renderSimLabModal(resetScroll) {
    if (!ui.simLab) return;
    const dlg = modalRoot.querySelector('.sim-lab-modal');
    if (dlg) {
      const bodyEl = dlg.querySelector('.modal-body');
      const st = bodyEl ? bodyEl.scrollTop : 0;
      dlg.innerHTML = M.simLabModal(S, ui.simLab);
      const nb = modalRoot.querySelector('.sim-lab-modal .modal-body');
      if (nb && !resetScroll) nb.scrollTop = st;
    } else {
      openModal(M.simLabModal(S, ui.simLab), { size: 'xl', cls: 'sim-lab-modal' });
    }
  }
  function openSimLabModal(oppId) {
    if (!ui.simLab || ui.simLab.clubId !== S.clubId) {
      ui.simLab = { clubId: S.clubId, oppId: defaultSimLabOppId(), bestOf: 3, n: 2000, focusStyleId: null, result: null };
    }
    if (oppId) ui.simLab.oppId = oppId;
    if (!ui.simLab.oppId) ui.simLab.oppId = defaultSimLabOppId();
    runSimLabAsync();
  }
  function runSimLabAsync() {
    if (!S || !ui.simLab) return;
    const lab = ui.simLab;
    const token = (lab._token || 0) + 1;
    lab._token = token;
    lab.running = true; lab.error = null;
    renderSimLabModal(true);
    setTimeout(() => {
      if (!ui.simLab || ui.simLab !== lab || lab._token !== token) return;
      try {
        lab.result = E.simulateTacticalLab(S, lab.oppId, { bestOf: lab.bestOf, n: lab.n });
        lab.focusStyleId = lab.focusStyleId && lab.result.styles.some((x) => x.styleId === lab.focusStyleId) ? lab.focusStyleId : lab.result.bestStyleId;
        lab.running = false;
        renderSimLabModal(true);
      } catch (err) {
        console.error(err);
        lab.running = false; lab.error = (err && err.message) || String(err); lab.result = null;
        renderSimLabModal(false);
      }
    }, 30);
  }

  let farewellTimer = null;
  let farewellSnap = null;
  let arrivalTimer = null;
  let arrivalSnap = null;
  function clearLiveTimer() {
    if (liveTimer) { clearTimeout(liveTimer); liveTimer = null; }
    if (cmdTimer) { clearTimeout(cmdTimer); cmdTimer = null; }
    if (farewellTimer) { clearTimeout(farewellTimer); farewellTimer = null; }
    if (arrivalTimer) { clearTimeout(arrivalTimer); arrivalTimer = null; }
    if (ui.liveData) ui.liveData.cmdPending = false;
    if (AU) AU.stopAll();
  }
  // 卖人或买断成功后播放「Thank you」离队致谢小动画
  function playFarewell(type, p, destName, fee) {
    if (!p || !S) return;
    const stats = S.seasonStats && S.seasonStats[p.id];
    const career = Array.isArray(p.career) ? p.career : [];
    const games = (stats && stats.games || 0) + career.reduce((a, c) => a + (c.games || 0), 0);
    const wins = (stats && stats.wins || 0) + career.reduce((a, c) => a + (c.wins || 0), 0);
    const mvps = (stats && stats.mvps || 0) + career.reduce((a, c) => a + (c.mvps || 0), 0);
    const joined = p.joinedSeason || p.career && p.career[0] && p.career[0].season;
    const seasons = joined ? Math.max(1, (S.season || 1) - joined + 1) : Math.max(1, career.length + 1);
    farewellSnap = {
      type, player: p, name: p.name, role: p.role, age: p.age, ovr: p.ovr,
      clubName: U.TEAM_INDEX[S.clubId] ? U.TEAM_INDEX[S.clubId].name : S.clubId,
      year: S.year || (S.season || 1), seasons, games, wins, mvps,
      titles: p.titles || 0, destName, fee: fee || 0
    };
    openModal(M.farewellModal(S, farewellSnap), { size: 'xl', cls: 'farewell-dialog' });
    farewellTimer = setTimeout(() => { farewellTimer = null; closeModal(true); }, settings.reduceMotion ? 2200 : 4600);
  }
  // 签约买入 / 青训晋升成功后播放「Welcome」欢迎入队小动画
  function playArrival(type, p, opts) {
    if (!p || !S) return;
    const o = opts || {};
    arrivalSnap = {
      type, player: p, name: p.name, role: p.role, age: p.age, ovr: p.ovr,
      potential: p.potential, salary: o.salary != null ? o.salary : p.salary,
      years: o.years != null ? o.years : (p.contractYears || 1),
      fee: o.fee || 0, fromName: o.fromName || '',
      source: o.source || '', teamLabel: o.teamLabel || '', noFee: !!o.noFee,
      clubName: U.TEAM_INDEX[S.clubId] ? U.TEAM_INDEX[S.clubId].name : S.clubId,
      year: S.year || (S.season || 1)
    };
    openModal(M.arrivalModal(S, arrivalSnap), { size: 'xl', cls: 'arrival-dialog' });
    arrivalTimer = setTimeout(() => { arrivalTimer = null; closeModal(true); }, settings.reduceMotion ? 2200 : 4600);
  }
  function replayArrival() {
    if (!S || !arrivalSnap) return;
    if (arrivalTimer) { clearTimeout(arrivalTimer); arrivalTimer = null; }
    openModal(M.arrivalModal(S, arrivalSnap), { size: 'xl', cls: 'arrival-dialog' });
    arrivalTimer = setTimeout(() => { arrivalTimer = null; closeModal(true); }, settings.reduceMotion ? 2200 : 4600);
  }
  function scrollTop() { window.scrollTo(0, 0); }

  /* ======================================================================
     开始界面
     ====================================================================== */
  function startGame() {
    const input = document.getElementById('managerName');
    if (input) ui.managerName = input.value;
    const name = (ui.managerName || '').trim();
    if (name.length > 12) { toast('经理姓名最多 12 个字符', 'error'); return; }
    try {
      if (ui.startMode === 'custom') {
        const c = ui.customTeam;
        const cname = (c.name || '').trim();
        if (!cname) { toast('请填写俱乐部名称', 'error'); return; }
        if (cname.length > 24) { toast('俱乐部名称最多 24 个字符', 'error'); return; }
        S = E.newGame({ mode: 'custom', year: ui.startYear, managerName: name || 'New Manager', difficulty: ui.startDifficulty, customTeam: Object.assign({}, c, { name: cname }) });
      } else {
        S = E.newGame({ mode: 'lpl', clubId: ui.startClub, year: ui.startYear, managerName: name || 'New Manager', difficulty: ui.startDifficulty });
      }
    } catch (err) {
      console.error(err);
      toast('创建存档失败：' + (err && err.message ? err.message : '未知错误'), 'error');
      return;
    }
    registerAllTeams();
    E.activateLeague(S);
    resetUiForNewGame();
    window.scrollTo(0, 0);
    autosave();
    render();
    openModal(M.onboardingModal(S), { size: 'lg' });
  }
  function resetUiForNewGame() {
    ui.view = 'dashboard'; ui.busy = false; ui.navOpen = false; ui.marketTab = 'buy';
    ui.marketRole = 'ALL'; ui.marketStatus = 'affordable'; ui.marketSort = 'ovr'; ui.marketSearch = '';
    ui.marketPage = 1; ui.scheduleTab = 'mine'; ui.scheduleRound = 1; ui.standingsTab = null;
    ui.pendingAdvance = null; ui.focusId = null; ui.negotiation = null;
    ui.registryTeam = null; ui.registryYear = null; ui.ldlLiveTeams = null;
  }
  function loadRecord(rec, silent) {
    if (!rec || !validateState(rec.state)) { toast('存档数据无效或已损坏，无法读取。', 'error'); return false; }
    S = normalizeState(JSON.parse(JSON.stringify(rec.state)));
    registerAllTeams();
    E.activateLeague(S);
    try { E.ensureLineup(S); } catch (e) { console.warn(e); }
    resetUiForNewGame();
    render();
    window.scrollTo(0, 0);
    // 读取后同步自动存档
    store.slots.auto = makeRecord();
    persist();
    if (!silent) toast(`已读取存档：${U.TEAM_INDEX[S.clubId].name} · 第 ${S.season} 赛季${S.phase === 'offseason' ? ' 休赛期' : S.phase === 'playoffs' ? ' 季后赛' : ` 第 ${S.week} 周`}`, 'success');
    return true;
  }

  /* ======================================================================
     常规赛推进
     ====================================================================== */
  function onAdvance() {
    if (ui.busy || !S) return;
    if (S.intlLive) { ui.view = 'intl'; ui.navOpen = false; render(); toast('国际赛进行中，可在赛事中心选择直播、快模拟或整届推进', 'info'); return; }
    if (S.phase === 'offseason') {
      openModal(M.newSeasonConfirmModal(S), { size: 'lg' });
      return;
    }
    if (S.phase === 'playoffs') { startPlayoffAdvance(); return; }
    startRegularAdvance();
  }

  function startRegularAdvance() {
    if (ui.busy) return;
    ui.busy = true;
    try {
      const pre = E.beginRegularWeek(S, Math.random);
      ui.pendingAdvance = {
        trainingReport: pre.trainingReport, financeReport: pre.financeReport,
        eventOutcome: null, pending: pre.pendingEvent || null,
        pendingDemand: pre.pendingDemand || null
      };
      render();
      showNextPending();
    } catch (err) {
      console.error(err);
      ui.busy = false; ui.pendingAdvance = null; render();
      toast('推进本周时出现问题，已恢复操作，请重试。', 'error');
    }
  }

  function showNextPending() {
    if (!ui.pendingAdvance) { runRegularMatch(); return; }
    if (ui.pendingAdvance.pending) {
      openModal(M.eventModal(ui.pendingAdvance.pending, S), { size: 'md', locked: true });
      return;
    }
    if (ui.pendingAdvance.pendingDemand && S.operations && S.operations.demand) {
      openModal(M.demandModal(S.operations.demand, S), { size: 'md', locked: true });
      return;
    }
    runRegularMatch();
  }

  function chooseEventHandler(index) {
    if (!ui.pendingAdvance || !ui.pendingAdvance.pending) return;
    const pending = ui.pendingAdvance.pending;
    const out = E.resolveEvent(S, pending, index, Math.random);
    if (!out || !out.ok) { toast((out && out.message) || '选择无效', 'error'); return; }
    ui.pendingAdvance.eventOutcome = out.outcome;
    ui.pendingAdvance.pending = null;
    render();
    openModal(M.eventOutcomeModal(out.outcome), { size: 'md', locked: true });
  }

  function eventContinueHandler() {
    if (!ui.pendingAdvance) { closeModal(true); return; }
    closeModal(true);
    showNextPending();
  }

  function resolveDemandHandler(choice) {
    if (!ui.pendingAdvance) return;
    const res = E.resolveDemand(S, choice, Math.random);
    if (!res || !res.ok) { toast((res && res.message) || '无法处理该诉求', 'error'); return; }
    ui.pendingAdvance.pendingDemand = null;
    toast(res.message, 'success', 3400);
    closeModal(true);
    render();
    showNextPending();
  }

  function runRegularMatch() {
    if (!ui.pendingAdvance) return;
    try {
      const week = S.week;
      const match = E.getUserMatch(S, week);
      if (!match) { finishRegularWithoutMatch(); return; }
      E.simulateOtherRegularMatches(S, week, match.id, Math.random);
      const series = E.simulateSeries(S, match.homeId, match.awayId, 3, { isPlayoff: false, rng: Math.random });
      const title = `第 ${week} 周 · 常规赛`;
      openLiveMatch(series, {
        title,
        onFinish: () => {
          try {
            const ctx = ui.pendingAdvance || {};
            const res = E.finishRegularWeek(S, match.id, series, {
              trainingReport: ctx.trainingReport, financeReport: ctx.financeReport, eventOutcome: ctx.eventOutcome
            }, Math.random);
            ui.pendingAdvance = null; ui.busy = false;
            closeModal(true);
            ui.view = (res && res.intlLiveStarted && S.intlLive) ? 'intl' : 'dashboard'; ui.standingsTab = null;
            if (S.intlLive) { ui.intlTab = 'overview'; ui.intlStageViewIdx = null; }
            autosave(); render(); scrollTop();
            if (res && res.intlLiveStarted && S.intlLive) {
              toast(`【${S.intlLive.label}】开幕！联赛暂时挂起，前往国际赛中心逐场出征`, 'success', 4400);
            } else if (res && res.regularEnded) {
              openModal(M.regularEndModal(S, res), { size: 'lg', locked: !res.qualified });
            } else if (res && res.intlEvent) {
              ui.intlGameIdx = 0; ui.intlReportArchiveIdx = null;
              openModal(M.intlReportModal(S, 0), { size: 'xl', cls: 'intl-report-modal', patchId: reportPatchIdOf(S.lastIntlEvent) });
            } else if (res && res.weeklyReport) {
              const mt = res.weeklyReport.match;
              toast(mt.win ? `第 ${week} 周：战胜 ${mt.opponentName}（${mt.score}）` : `第 ${week} 周：不敌 ${mt.opponentName}（${mt.score}）`, mt.win ? 'success' : 'info');
            }
            if (res && res.achievementsUnlocked && res.achievementsUnlocked.length) {
              setTimeout(() => {
                res.achievementsUnlocked.forEach((a, i) => {
                  setTimeout(() => toast(`成就解锁：「${a.name}」`, 'success', 3600), i * 900);
                });
              }, 400);
            }
          } catch (err) {
            console.error(err);
            ui.busy = false; ui.pendingAdvance = null; closeModal(true); autosave(); render();
            toast('周结算出现异常，已回退到自动存档。', 'error');
          }
        }
      });
    } catch (err) {
      console.error(err);
      ui.busy = false; ui.pendingAdvance = null; render();
      toast('比赛模拟出现异常，请重试。', 'error');
    }
  }

  function finishRegularWithoutMatch() {
    // 奇数队赛程中的轮空周：正常模拟其他 AI 场次并结算全队休整，若常规赛收官则进入季后赛
    const ctx = ui.pendingAdvance || {};
    const week = S.week;
    let res = null;
    try {
      res = E.finishRegularByeWeek(S, {
        trainingReport: ctx.trainingReport, financeReport: ctx.financeReport, eventOutcome: ctx.eventOutcome
      }, Math.random);
    } catch (err) {
      console.error(err);
      ui.busy = false; ui.pendingAdvance = null; closeModal(true); render();
      toast('轮空周结算出现异常，请重试。', 'error');
      return;
    }
    ui.pendingAdvance = null; ui.busy = false;
    closeModal(true);
    ui.view = (res && res.intlLiveStarted && S.intlLive) ? 'intl' : 'dashboard'; ui.standingsTab = null;
    if (S.intlLive) { ui.intlTab = 'overview'; ui.intlStageViewIdx = null; }
    autosave(); render(); scrollTop();
    if (res && res.intlLiveStarted && S.intlLive) {
      toast(`【${S.intlLive.label}】开幕！联赛暂时挂起，前往国际赛中心逐场出征`, 'success', 4400);
    } else if (res && res.regularEnded) {
      openModal(M.regularEndModal(S, res), { size: 'lg', locked: !res.qualified });
    } else if (res && res.intlEvent) {
      ui.intlGameIdx = 0; ui.intlReportArchiveIdx = null;
      openModal(M.intlReportModal(S, 0), { size: 'xl', cls: 'intl-report-modal', patchId: reportPatchIdOf(S.lastIntlEvent) });
    } else {
      toast(`第 ${week} 周轮空：全队完成休整，其他场次赛果已更新`, 'info');
    }
    if (res && res.achievementsUnlocked && res.achievementsUnlocked.length) {
      res.achievementsUnlocked.forEach((a, i) => {
        setTimeout(() => toast(`成就解锁：「${a.name}」`, 'success', 3600), 400 + i * 900);
      });
    }
  }

  /* ======================================================================
     季后赛推进
     ====================================================================== */
  function startPlayoffAdvance() {
    if (ui.busy || !S.playoffs) return;
    ui.busy = true;
    try {
      const ps = V.userNextPlayoffSeries(S);
      if (ps && !ps.played) {
        const round = S.playoffs.rounds[ps.round];
        const bonus = (ps.homeSeed || 9) <= (ps.awaySeed || 9) ? ps.homeId : ps.awayId;
        const series = E.simulateSeries(S, ps.homeId, ps.awayId, ps.bestOf, { isPlayoff: true, homeBonusTeam: bonus, rng: Math.random });
        render();
        openLiveMatch(series, {
          title: `季后赛 · ${round.name}`,
          onFinish: () => {
            try {
              E.recordPlayoffSeries(S, ps.id, series, Math.random);
              const res = E.advancePlayoffsAI(S, Math.random);
              ui.busy = false; ui.standingsTab = null;
              closeModal(true);
              ui.view = (res && (res.waitingForIntl || S.intlLive)) ? 'intl' : 'dashboard';
              if (S.intlLive) { ui.intlTab = 'overview'; ui.intlStageViewIdx = null; }
              autosave(); render(); scrollTop();
              if (res && res.gauntletWaiting && res.waitingForUser && res.userSeries) {
                const gs = res.userSeries;
                const gser = E.simulateSeries(S, gs.homeId, gs.awayId, gs.bestOf, { isPlayoff: true, rng: Math.random });
                openLiveMatch(gser, {
                  title: `赛区资格赛 · ${gs.roundName || '冒泡赛'}`,
                  onFinish: () => {
                    try {
                      E.recordGauntletSeries(S, gs.id, gser, Math.random);
                      const nr = E.finalizePlayoffRoundIfComplete(S, Math.random);
                      ui.busy = false; closeModal(true);
                      ui.view = (nr && (nr.waitingForIntl || S.intlLive)) ? 'intl' : 'dashboard';
                      if (S.intlLive) { ui.intlTab = 'overview'; ui.intlStageViewIdx = null; }
                      autosave(); render(); scrollTop();
                      if (nr && (nr.waitingForIntl || S.intlLive)) {
                        toast(`【${S.intlLive.label}】开幕！前往国际赛中心推进赛程`, 'success', 4000);
                      } else if (nr.seasonEnded) {
                        ui.standingsTab = 'bracket';
                        openModal(M.seasonSummaryModal(S), { size: 'xl', cls: 'summary-modal', patchId: (S.seasonSummary && S.seasonSummary.patchId) || null });
                      }
                    } catch (err) {
                      console.error(err); ui.busy = false; closeModal(true); autosave(); render();
                      toast('赛区资格赛结算出现异常，已回退到自动存档。', 'error');
                    }
                  }
                });
                return;
              }
              if (res && (res.waitingForIntl || S.intlLive)) {
                toast(`【${S.intlLive.label}】开幕！${S.intlLive.userParticipated ? 'LPL 军团已就位，前往赛事中心逐场指挥' : '前往国际赛中心观战与推进'}`, 'success', 4400);
              } else if (res.seasonEnded) {
                ui.standingsTab = 'bracket';
                openModal(M.seasonSummaryModal(S), { size: 'xl', cls: 'summary-modal', patchId: (S.seasonSummary && S.seasonSummary.patchId) || null });
              } else if (res.waitingForUser) {
                openModal(M.roundReadyModal(S, res), { size: 'md' });
              }
            } catch (err) {
              console.error(err);
              ui.busy = false; closeModal(true); autosave(); render();
              toast('季后赛结算出现异常，已回退到自动存档。', 'error');
            }
          }
        });
      } else {
        const res = E.advancePlayoffsAI(S, Math.random);
        ui.busy = false;
        if (res && (res.waitingForIntl || S.intlLive)) { ui.view = 'intl'; ui.intlTab = 'overview'; ui.intlStageViewIdx = null; }
        else if (res.seasonEnded) { ui.view = 'dashboard'; ui.standingsTab = 'bracket'; }
        autosave(); render();
        if (res && res.gauntletWaiting && res.waitingForUser && res.userSeries) {
          startPlayoffAdvance();
        } else if (res && (res.waitingForIntl || S.intlLive)) {
          toast(`【${S.intlLive.label}】国际赛阶段开启，可在国际赛中心推进赛程`, 'success', 4000);
        } else if (res.seasonEnded) {
          openModal(M.seasonSummaryModal(S), { size: 'xl', cls: 'summary-modal', patchId: (S.seasonSummary && S.seasonSummary.patchId) || null });
        } else if (res.waitingForUser) {
          openModal(M.roundReadyModal(S, res), { size: 'md' });
        } else {
          toast('季后赛已推进。', 'info');
        }
      }
    } catch (err) {
      console.error(err);
      ui.busy = false; closeModal(true); render();
      toast('季后赛推进出现异常，请重试。', 'error');
    }
  }

  function simPlayoffsHandler() {
    closeModal(true);
    try {
      E.finishSeasonQuickly(S, Math.random);
      ui.busy = false; ui.view = 'dashboard'; ui.standingsTab = 'bracket';
      registerAllTeams(); autosave(); render(); scrollTop();
      if (S.phase === 'offseason' && S.seasonSummary) openModal(M.seasonSummaryModal(S), { size: 'xl', cls: 'summary-modal', patchId: (S.seasonSummary && S.seasonSummary.patchId) || null });
      else if (S.intlLive) { ui.view = 'intl'; render(); toast('国际赛仍在进行，可继续模拟。', 'info'); }
    } catch (err) {
      console.error(err);
      toast('模拟季后赛出现异常。', 'error');
    }
  }

  /* ======================================================================
     新赛季
     ====================================================================== */
  function doNewSeasonHandler() {
    closeModal(true);
    try {
      const res = E.wrapStartNewSeason(S, Math.random);
      // 升级 LPL 会更换联赛战队表，需同步刷新队徽 / 队名索引
      registerAllTeams();
      E.activateLeague(S);
      ui.busy = false; ui.view = 'dashboard'; ui.standingsTab = null; ui.marketTab = 'buy';
      ui.marketPage = 1; ui.marketSearch = ''; ui.marketRole = 'ALL'; ui.marketStatus = 'affordable';
      ui.scheduleTab = 'mine'; ui.scheduleRound = 1;
      autosave(); render(); scrollTop();
      openModal(M.newSeasonModal(S, res), { size: 'xl', cls: 'summary-modal' });
    } catch (err) {
      console.error(err);
      toast('开启新赛季时出现异常，请重试。', 'error');
    }
  }

  /* ======================================================================
     直播式比赛弹窗
     ====================================================================== */
  function openLiveMatch(series, opts) {
    opts = opts || {};
    const home = U.TEAM_INDEX[series.homeId], away = U.TEAM_INDEX[series.awayId];
    const html = `<div class="live-modal">
      <div class="live-head">
        <div class="lh-title"><span class="kicker">${U.esc(opts.title || 'MATCH DAY')}</span><h3>${U.esc(home.name)} <em>VS</em> ${U.esc(away.name)}</h3></div>
        <div class="lh-actions">
          <span class="live-series" id="liveSeries">BO${series.bestOf}</span>
          <button class="btn ghost sm live-aud-btn" id="liveSfxBtn" data-action="toggleLiveSfx" title="切换比赛音效">${U.icon('volume', 13)} 音效：${settings.sfxEnabled ? '开' : '关'}</button>
          <button class="btn ghost sm live-aud-btn" id="liveTtsBtn" data-action="toggleLiveTts" title="切换语音解说">${U.icon('mic', 13)} 解说：${settings.ttsEnabled ? '开' : '关'}</button>
          <button class="btn ghost sm" id="liveSkipBtn" data-action="liveSkip">跳过动画 ${U.icon('chevronRight', 14)}</button>
          <button class="icon-btn" id="liveCloseBtn" data-action="closeModal" aria-label="关闭" style="display:none">${U.icon('close', 18)}</button>
        </div>
      </div>
      <div class="live-body">
        <div id="liveStage" class="live-stage"></div>
        <div id="liveResult" class="live-result" style="display:none"></div>
      </div>
      <div class="live-foot" id="liveFoot" style="display:none"></div>
    </div>`;
    openModal(html, { size: 'xl', cls: 'live-dialog', locked: !!opts.onFinish && !opts.replay });
    ui.liveData = {
      series, opts, running: !opts.replay, finished: !!opts.replay, gameIdx: 0, selectedGame: series.games.length - 1
    };
    if (AU) { AU.stopAll(); if (!opts.replay) AU.unlock(); }
    resetLiveScroll();
    if (opts.replay) {
      showLiveResult();
    } else if (shouldRunDraft(ui.liveData)) {
      startLiveDraft(0);
    } else {
      playLiveGame(0);
    }
  }

  function resetLiveScroll() {
    const lb = document.querySelector('#modal-root .live-body');
    if (lb) lb.scrollTop = 0;
  }

  function liveRefs() {
    return {
      stage: document.getElementById('liveStage'),
      result: document.getElementById('liveResult'),
      foot: document.getElementById('liveFoot'),
      skip: document.getElementById('liveSkipBtn'),
      close: document.getElementById('liveCloseBtn'),
      series: document.getElementById('liveSeries')
    };
  }

  function liveUserSide(d) {
    if (!d || !S || !d.series) return null;
    const uid = (d.opts && d.opts.userTeamId) || S.clubId;
    return d.series.homeId === uid ? 'A' : d.series.awayId === uid ? 'B' : null;
  }
  function liveMomentumHtml(series, d) {
    const m = series && series.momentum;
    if (!m) return '';
    const a = U.clamp(m.A || 0, -100, 100), b = U.clamp(m.B || 0, -100, 100);
    const home = U.TEAM_INDEX[series.homeId], away = U.TEAM_INDEX[series.awayId];
    const host = (series.isPlayoff && series.homeBonusTeam)
      ? (series.homeBonusTeam === series.homeId ? home : away) : null;
    const hTag = home.code || home.id, aTag = away.code || away.id;
    return `<div class="v12-ls-momentum">
      <div class="v12-ls-momentum-head"><span>${U.esc(hTag)} 气势 <b class="v12-ls-momentum-val">${Math.round(a)}</b></span>
        <span class="v12-ls-crowd ${host ? 'hot' : 'cold'}">${U.icon('flame', 12)} ${host ? U.esc(host.code || host.id) + ' 主场声浪' : '中立场馆'}</span>
        <span><b class="v12-ls-momentum-val">${Math.round(b)}</b> 气势 ${U.esc(aTag)}</span></div>
      <div class="v12-ls-momentum-track"><em class="v12-ls-momentum-center"></em>
        <i class="v12-ls-momentum-pin" style="left:${U.clamp(50 + a / 4, 2, 98).toFixed(1)}%"></i>
        <i class="v12-ls-momentum-pin away" style="left:${U.clamp(50 + b / 4, 2, 98).toFixed(1)}%"></i></div>
    </div>`;
  }
  function livePauseBtn(series, d) {
    if (!S || !d || d.opts.replay || !liveUserSide(d) || U.clamp(Number(series.bestOf) || 3, 1, 5) < 5 || series.pauseUsed) return '';
    return `<button class="btn sm ghost v12-live-pause-btn" data-action="livePause">${U.icon('bolt', 13)} 战术暂停 1/1</button>`;
  }
  function champIconHtml(name, cls) {
    const src = (window.RiftChampions && window.RiftChampions.icon) ? window.RiftChampions.icon(name) : '';
    if (!src) return `<span class="lv2-champ-empty">${U.esc(name || '—')}</span>`;
    return `<img class="${cls || 'lv2-champ-icon'}" src="${U.esc(src)}" alt="${U.esc(name || '')}" />`;
  }
  function liveBpHtml(series, gi) {
    const g = series.games && series.games[gi];
    if (!g || !g.picks || !series._ctx) return '';
    const ctx = series._ctx;
    const compA = E.compPhaseDelta(ctx.home, g.picks.A);
    const compB = E.compPhaseDelta(ctx.away, g.picks.B);
    const nerfA = ctx.home.nerfedChampSet, nerfB = ctx.away.nerfedChampSet;
    const hasNerf = (set, champ) => !!(set && typeof set.has === 'function' && set.has(champ));
    const edge = (compA.fight || 0) - (compB.fight || 0);
    const rows = D.ROLES.map((r) => {
      const pa = g.picks.A[r] || '—', pb = g.picks.B[r] || '—';
      const na = hasNerf(nerfA, pa), nb = hasNerf(nerfB, pb);
      const ta = (E.champTag ? E.champTag(pa) : null), tb = (E.champTag ? E.champTag(pb) : null);
      let re = 0;
      if (ta && tb) re = ((ta.early || 0) + (ta.tf || 0) - (tb.early || 0) - (tb.tf || 0)) * 0.35;
      if (na) re -= 0.25; if (nb) re += 0.25;
      const reTxt = Math.abs(re) < 0.08 ? '均势' : (re > 0 ? '蓝 +' + re.toFixed(2) : '红 +' + Math.abs(re).toFixed(2));
      const reCls = Math.abs(re) < 0.08 ? 'even' : (re > 0 ? 'good' : 'bad');
      return `<div class="v12-bp-row lv2-bp-row"><span class="v12-bp-role">${D.ROLE_META[r].name}</span>
        <span class="v12-bp-pick lv2-bp-pick ${na ? 'nerfed' : ''}">${champIconHtml(pa)}<b>${U.esc(pa)}</b>${na ? '<i class="lv2-nerf">削</i>' : ''}</span>
        <span class="v12-bp-edge ${reCls}">${reTxt}</span>
        <span class="v12-bp-pick lv2-bp-pick ${nb ? 'nerfed' : ''}">${champIconHtml(pb)}<b>${U.esc(pb)}</b>${nb ? '<i class="lv2-nerf">削</i>' : ''}</span></div>`;
    }).join('');
    const bans = g.draftBans || {};
    const banRow = (side) => ((bans[side] || []).length ? (bans[side] || []).map((c) =>
      `<span class="lv2-ban-chip" title="${U.esc(c)}">${champIconHtml(c, 'lv2-champ-icon sm')}</span>`).join('') : '<span class="lv2-ban-none">无禁用</span>');
    return `<div class="v12-bp-panel lv2-bp-panel" id="liveBpPanel">
      <div class="v12-bp-head lv2-bp-head" data-action="toggleBpPanel"><span>${U.icon('shield', 13)} BP 对位 · 第 ${gi + 1} 局${g.draftSource === 'interactive' ? ' · 玩家主导' : ''}</span>
        <small>蓝 ${Number(compA.fight || 0).toFixed(2)} / 红 ${Number(compB.fight || 0).toFixed(2)} · 点击折叠</small></div>
      <div class="v12-bp-body lv2-bp-body">
        <div class="lv2-ban-line"><span>蓝色方禁用</span>${banRow('A')}<span class="lv2-ban-sep">|</span><span>红色方禁用</span>${banRow('B')}</div>
        <div class="v12-bp-row lv2-bp-headrow" style="font-size:11px;color:var(--muted);border-bottom:1px solid var(--line)"><span>位置</span><span>蓝色方</span><span>对位研判</span><span>红色方</span></div>${rows}
      </div>
    </div>`;
  }

  /* ======================================================================
     交互式 BP 选角阶段（官方图标 · 逐手 Ban / Pick · 写回对局模拟）
     ====================================================================== */
  function shouldRunDraft(d) {
    return !!(d && !d.opts.replay && S && d.series && d.series._ctx && liveUserSide(d));
  }
  function buildDraftScript(userSide) {
    const script = [];
    ['A', 'B', 'A', 'B', 'A', 'B'].forEach((side) => script.push({ phase: 'ban', side }));
    const pickOrder = [
      ['B', 'TOP'], ['A', 'TOP'], ['A', 'JGL'], ['B', 'JGL'], ['B', 'MID'],
      ['A', 'MID'], ['A', 'ADC'], ['B', 'ADC'], ['B', 'SUP'], ['A', 'SUP']
    ];
    pickOrder.forEach(([side, role]) => script.push({ phase: 'pick', side, role }));
    script.userSide = userSide;
    return script;
  }
  function draftCandidateScore(series, side, cand, ctx, stepRole) {
    const t = cand.tag || {};
    const style = (ctx && ctx.style && ctx.style.id) || 'balanced';
    let s = 1 + (cand.signature ? 1.4 : 0) + (cand.sigRank === 0 ? 0.7 : cand.sigRank === 1 ? 0.35 : 0);
    if (style === 'early') s += (t.early || 1.2) * 0.42;
    else if (style === 'scaling') s += (t.scale || 1.2) * 0.42;
    else if (style === 'teamfight') s += (t.tf || 1.2) * 0.42;
    else s += ((t.tf || 1.2) + (t.engage || 1.0)) * 0.22;
    if (cand.nerfed) s *= 0.3;
    // 系列赛已用英雄降权，让每局 BP 有真实变化
    const hist = (series && series.draftHistory) || [];
    let used = 0;
    hist.forEach((h) => {
      const picks = h && h.picks && h.picks[side];
      if (picks && Object.keys(picks).some((r) => picks[r] === cand.name)) used++;
    });
    if (used) s *= Math.pow(0.4, used);
    void stepRole;
    return s;
  }
  function startLiveDraft(gi) {
    const d = ui.liveData; if (!d) return;
    const userSide = liveUserSide(d);
    const script = buildDraftScript(userSide);
    d.draft = {
      gi, userSide, script, step: 0,
      bans: { A: [], B: [] }, picks: { A: {}, B: {} },
      used: new Set(), banned: new Set(), tab: 'ALL', timer: 0
    };
    resetLiveScroll();
    renderDraftStage();
    scheduleDraftStep();
  }
  function clearDraftTimer() {
    const d = ui.liveData;
    if (d && d.draft && d.draft.timer) { clearTimeout(d.draft.timer); d.draft.timer = 0; }
  }
  function scheduleDraftStep() {
    const d = ui.liveData; if (!d || !d.draft || d.draft.finished) return;
    const dr = d.draft;
    const step = dr.script[dr.step];
    if (!step) { finishDraft(); return; }
    if (step.side !== dr.userSide) {
      clearDraftTimer();
      dr.timer = setTimeout(() => {
        dr.timer = 0;
        if (!ui.liveData || ui.liveData.draft !== dr || dr.finished) return;
        draftAutoStep();
      }, 340);
    }
  }
  function draftAutoStep() {
    const d = ui.liveData; if (!d || !d.draft) return;
    const dr = d.draft, step = dr.script[dr.step];
    if (!step) { finishDraft(); return; }
    const teamId = step.side === 'A' ? d.series.homeId : d.series.awayId;
    if (step.phase === 'ban') {
      const c = E.aiDraftBan(d.series, step.side, dr.banned, Math.random);
      if (c) applyDraftBan(c);
    } else {
      const c = E.aiDraftPick(d.series, step.side, step.role, dr.used, Math.random, dr.banned);
      if (c) applyDraftPick(c);
    }
    void teamId;
  }
  function applyDraftBan(champ) {
    const d = ui.liveData; if (!d || !d.draft || !champ) return;
    const dr = d.draft, step = dr.script[dr.step];
    if (!step || step.phase !== 'ban') return;
    if (dr.banned.has(champ)) return;
    dr.banned.add(champ); dr.bans[step.side].push(champ);
    dr.step++;
    renderDraftStage();
    if (AU) AU.playSfx('bp');
    scheduleDraftStep();
  }
  function applyDraftPick(champ) {
    const d = ui.liveData; if (!d || !d.draft || !champ) return;
    const dr = d.draft, step = dr.script[dr.step];
    if (!step || step.phase !== 'pick') return;
    if (dr.used.has(champ) || dr.banned.has(champ)) return;
    dr.used.add(champ); dr.picks[step.side][step.role] = champ;
    dr.step++;
    renderDraftStage();
    if (AU) AU.playSfx('bp');
    scheduleDraftStep();
  }
  function draftSkipAll() {
    const d = ui.liveData; if (!d || !d.draft) return;
    clearDraftTimer();
    const dr = d.draft;
    while (dr.step < dr.script.length) draftAutoStep();
  }
  function finishDraft() {
    const d = ui.liveData; if (!d || !d.draft || d.finished) return;
    const dr = d.draft; clearDraftTimer();
    const res = E.commitDraft(d.series, dr.gi, { A: dr.picks.A, B: dr.picks.B, bans: dr.bans }, S, Math.random);
    dr.finished = true;
    if (res.ok) {
      const g = res.game;
      toast(`第 ${dr.gi + 1} 局 BP 已锁定，双方进入召唤师峡谷`, 'info', 2200);
      playLiveGame(dr.gi);
      void g;
    } else {
      toast(res.message || 'BP 锁角失败，已沿用默认选角', 'warn');
      playLiveGame(dr.gi);
    }
  }
  function draftTeamColumn(dr, side, team, ctx) {
    const isUser = side === dr.userSide;
    const picks = dr.picks[side], bans = dr.bans[side];
    const rows = D.ROLES.map((r) => {
      const c = picks[r];
      const na = !!(c && ctx.nerfedChampSet && ctx.nerfedChampSet[c]);
      const active = dr.script[dr.step] && dr.script[dr.step].phase === 'pick'
        && dr.script[dr.step].side === side && dr.script[dr.step].role === r;
      return `<div class="lv2-draft-slot ${c ? 'locked' : ''} ${active ? 'active' : ''}">
        <span class="lv2-slot-role">${D.ROLE_META[r].name}</span>
        ${c ? `${champIconHtml(c)}<span class="lv2-slot-name">${U.esc(c)}</span>${na ? '<i class="lv2-nerf">削</i>' : ''}` : '<span class="lv2-slot-empty">等待选角</span>'}
      </div>`;
    }).join('');
    return `<div class="lv2-draft-team ${side === 'A' ? 'blue' : 'red'} ${isUser ? 'mine' : ''}">
      <div class="lv2-draft-team-head">${U.crest(team.id, 32)}<div><strong>${U.esc(team.name)}</strong><small>${side === 'A' ? '蓝色方' : '红色方'}${isUser ? ' · 你的队伍' : ' · AI'}</small></div></div>
      <div class="lv2-draft-bans"><span>禁用</span>${bans.length ? bans.map((c) => `<span class="lv2-ban-chip" title="${U.esc(c)}">${champIconHtml(c, 'lv2-champ-icon sm')}</span>`).join('') : '<i>—</i>'}</div>
      <div class="lv2-draft-slots">${rows}</div>
    </div>`;
  }
  function renderDraftStage() {
    const d = ui.liveData; if (!d || !d.draft) return;
    const dr = d.draft, { series } = d;
    const stage = document.getElementById('liveStage'); if (!stage) return;
    const step = dr.script[dr.step];
    const home = U.TEAM_INDEX[series.homeId], away = U.TEAM_INDEX[series.awayId];
    const ctxA = series._ctx.home, ctxB = series._ctx.away;
    const compA = E.compPhaseDelta(ctxA, dr.picks.A);
    const compB = E.compPhaseDelta(ctxB, dr.picks.B);
    let poolHtml = '';
    if (step) {
      const side = step.side, isUser = side === dr.userSide;
      const poolByRole = E.draftCandidates(series, side, S);
      const cands = step.phase === 'pick'
        ? (poolByRole[step.role] || []).map((c) => Object.assign({ role: step.role }, c))
        : D.ROLES.flatMap((r) => (poolByRole[r] || []).map((c) => Object.assign({ role: r }, c)));
      const byName = {};
      cands.forEach((c) => { if (!byName[c.name]) byName[c.name] = c; else byName[c.name].signature = byName[c.name].signature || c.signature; });
      const unique = Object.values(byName)
        .filter((c) => !dr.used.has(c.name) && !dr.banned.has(c.name))
        .sort((a, b) => (b.signature - a.signature) || (a.sigRank - b.sigRank) || a.name.localeCompare(b.name, 'zh-CN'));
      const role = step.phase === 'pick' ? step.role : dr.tab;
      const shown = unique.filter((c) => role === 'ALL' || c.role === role);
      const list = step.phase === 'pick' ? unique : shown;
      const ctx = side === 'A' ? ctxA : ctxB;
      const tabs = step.phase === 'ban'
        ? `<div class="lv2-draft-tabs"><button class="lv2-tab ${dr.tab === 'ALL' ? 'active' : ''}" data-action="draftTab" data-tab="ALL">全部</button>${D.ROLES.map((r) => `<button class="lv2-tab ${dr.tab === r ? 'active' : ''}" data-action="draftTab" data-tab="${r}">${D.ROLE_META[r].name}</button>`).join('')}</div>`
        : '';
      poolHtml = `<div class="lv2-draft-pool">
        <div class="lv2-draft-pool-head">
          <div><strong>${isUser ? '轮到你' : '对手正在'} ${step.phase === 'ban' ? '禁用英雄' : '选择 ' + D.ROLE_META[step.role].name + ' 英雄'}</strong>
          <small>${isUser ? '点击官方头像锁角 · 带★为选手招牌英雄 · 红「削」为版本削弱' : 'AI 教练组正在评估阵容…'}</small></div>
          ${isUser ? `<div class="lv2-draft-quick"><button class="btn sm ghost" data-action="draftSuggest">推荐选角</button><button class="btn sm ghost" data-action="draftSkip">跳过 BP</button></div>` : ''}
        </div>
        ${tabs}
        <div class="lv2-champ-grid ${isUser ? '' : 'locked'}">${list.map((c) => {
          const score = draftCandidateScore(series, side, c, ctx, step.role);
          const prevUsed = series.draftHistory && series.draftHistory.some((h) => h && h.picks && (Object.keys(h.picks.A || {}).some((r) => h.picks.A[r] === c.name) || Object.keys(h.picks.B || {}).some((r) => h.picks.B[r] === c.name)));
          return `<button class="lv2-champ-tile ${c.signature ? 'signature' : ''} ${c.nerfed ? 'nerfed' : ''} ${prevUsed ? 'series-used' : ''}" ${isUser ? `data-action="draftChoose" data-champ="${U.esc(c.name)}"` : 'disabled'} title="${U.esc((window.RiftChampions && window.RiftChampions.info(c.name) || {}).name || c.name)} · 适配 ${score.toFixed(2)}${prevUsed ? ' · 本系列赛已用' : ''}">
            ${champIconHtml(c.name)}
            <span class="lv2-tile-name">${U.esc(c.name)}</span>
            ${c.signature ? '<i class="lv2-star">★</i>' : ''}${c.nerfed ? '<i class="lv2-nerf">削</i>' : ''}
          </button>`;
        }).join('')}</div>
      </div>`;
    }
    const hist = series.draftHistory || [];
    const seriesUsed = new Set();
    hist.forEach((h) => {
      if (!h || !h.picks) return;
      ['A', 'B'].forEach((sd) => Object.keys(h.picks[sd] || {}).forEach((r) => seriesUsed.add(h.picks[sd][r])));
    });
    const prev = hist.length ? hist[hist.length - 1] : null;
    const prevStrip = prev && prev.picks ? `<div class="lv2-draft-prev"><span>上局阵容</span><b class="blue">蓝</b>${D.ROLES.map((r) => champIconHtml(prev.picks.A && prev.picks.A[r], 'lv2-champ-icon sm')).join('')}<b class="red">红</b>${D.ROLES.map((r) => champIconHtml(prev.picks.B && prev.picks.B[r], 'lv2-champ-icon sm')).join('')}<em>本局重新禁用与选角</em></div>` : '';
    stage.innerHTML = `<div class="lv2-draft-stage">
      <div class="lv2-draft-top">
        <span class="pill gold">BP 选角 · 第 ${dr.gi + 1} 局 / BO${series.bestOf}</span>
        <span class="lv2-draft-progress">阶段 ${Math.min(dr.step + 1, dr.script.length)} / ${dr.script.length} · ${step ? (step.phase === 'ban' ? '禁用阶段' : '选角阶段') : '锁定阵容'}${hist.length ? ` · 系列赛已用 ${seriesUsed.size} 英雄` : ''}</span>
        <button class="btn sm ghost" data-action="draftSkip">${U.icon('chevronRight', 13)} 跳过 BP</button>
      </div>
      ${prevStrip}
      <div class="lv2-draft-cols">
        ${draftTeamColumn(dr, 'A', home, ctxA)}
        <div class="lv2-draft-center">
          <div class="lv2-draft-vs">VS</div>
          <div class="lv2-draft-comp"><span>蓝方阵容战力</span><b>${Number(compA.fight || 0).toFixed(2)}</b><i>前期 ${Number(compA.early || 0).toFixed(1)} · 后期 ${Number(compA.late || 0).toFixed(1)}</i></div>
          <div class="lv2-draft-comp red"><span>红方阵容战力</span><b>${Number(compB.fight || 0).toFixed(2)}</b><i>前期 ${Number(compB.early || 0).toFixed(1)} · 后期 ${Number(compB.late || 0).toFixed(1)}</i></div>
        </div>
        ${draftTeamColumn(dr, 'B', away, ctxB)}
      </div>
      ${poolHtml}
    </div>`;
  }

  function liveIntervalHtml(series, d, gi) {
    if (!series || !d || d.opts.replay || Number(series.bestOf) < 5) return '';
    const side = liveUserSide(d);
    if (!side) return '';
    const played = (series.games || []).slice(0, gi);
    let myWins = 0, oppWins = 0;
    played.forEach((g) => { if (g.winnerSide === side) myWins++; else oppWins++; });
    if (Math.abs(myWins - oppWins) < 2 || played.length >= Number(series.bestOf) - 2) return '';
    const down02 = myWins === 0 && oppWins >= 2;
    return `<div class="v12-ls-interval ${down02 ? 'danger' : ''}">
      <div><strong>${down02 ? '更衣室调整 · 背水一战' : '更衣室调整 · 乘胜追击'}</strong><span>${down02 ? '0:2 落后触发背水一战士气加成，可换 1 名同位置替补' : '2:0 领先，注意对手背水一战的反扑'}</span></div>
      ${down02 ? `<div class="v12-ls-interval-actions"><button class="btn sm ghost" data-action="openSubstitution">${U.icon('roster', 13)} 局间换人</button></div>` : ''}
    </div>`;
  }

  function renderLiveStage(gi) {
    const d = ui.liveData; if (!d) return;
    const { series, opts } = d;
    const g = series.games[gi];
    const home = U.TEAM_INDEX[series.homeId], away = U.TEAM_INDEX[series.awayId];
    const { stage } = liveRefs(); if (!stage) return;
    const homeWinsBefore = g.homeWinsBefore, awayWinsBefore = g.awayWinsBefore;
    const roundLabel = opts.title || '';
    stage.innerHTML = `<div class="ls-wrap">
      <div class="ls-topline">
        <span class="pill gold">第 ${gi + 1} 局 / 共 ${series.games.length} 局 · BO${series.bestOf}</span>
        <span class="ls-round">${U.esc(roundLabel)}</span>${livePauseBtn(series, d)}
      </div>
      ${liveMomentumHtml(series, d)}
      <div class="ls-board">
        <div class="ls-team home">${U.crest(series.homeId, 44)}<div><strong>${U.esc(home.name)}</strong><small>${U.esc(home.code || home.id)} · 蓝色方</small></div></div>
        <div class="ls-center">
          <div class="ls-kills"><b id="lsKA" class="home">0</b><span>:</span><b id="lsKB" class="away">0</b></div>
          <div class="ls-clock" id="lsClock">比赛开始</div>
          <div class="ls-series" id="lsSeriesScore">大比分 ${homeWinsBefore} - ${awayWinsBefore}</div>
        </div>
        <div class="ls-team away"><div><strong>${U.esc(away.name)}</strong><small>${U.esc(away.code || away.id)} · 红色方</small></div>${U.crest(series.awayId, 44)}</div>
      </div>
      <div class="ls-gold">
        <span class="ls-gold-team home">${U.esc(home.code || home.id)}</span>
        <div class="ls-bar-wrap"><div class="ls-bar"><i id="lsBarFill" style="width:50%;background:${home.colors.primary}"></i><em></em></div><span class="ls-gold-text" id="lsGoldText">经济持平</span></div>
        <span class="ls-gold-team away">${U.esc(away.code || away.id)}</span>
      </div>
      <div class="ls-objs" id="lsObjs"><span>小龙 <b id="lsDr">0 : 0</b></span><span>大龙 <b id="lsBar">0 : 0</b></span><span>推塔 <b id="lsTw">0 : 0</b></span></div>
      ${liveIntervalHtml(series, d, gi)}
      <div class="ls-live-grid lv2-ls-map">
        <div class="lm-panel">
          <div class="lm-head"><span class="kicker">LIVE TACTICAL MAP v2</span><strong>召唤师峡谷 · 实时动态</strong><span class="lv2-map-hint">可点击回看</span></div>
          <canvas id="liveMapCanvas" class="lm-canvas" aria-label="实时战术地图"></canvas>
          <div class="lm-legend">
            <span><i class="lm-dot" style="background:${home.colors.primary}"></i>${U.esc(home.code || home.id)} 蓝色方</span>
            <span><i class="lm-dot" style="background:${away.colors.primary}"></i>${U.esc(away.code || away.id)} 红色方</span>
            <span class="lm-zone" id="lmZone">对线期</span>
          </div>
        </div>
        <div class="lf-panel">
          <div class="ls-feed-head"><span class="live-pulse"><i></i> LIVE</span><span>实时战报</span></div>
          <ul class="live-feed" id="liveFeed"></ul>
          <div id="liveCmd" class="live-cmd"></div>
        </div>
      </div>
      ${liveBpHtml(series, gi)}
    </div>`;
  }

  function playLiveGame(gi) {
    if (!ui.liveData || ui.liveData.finished) return;
    const d = ui.liveData; const { series } = d;
    d.gameIdx = gi;
    const g = series.games[gi];
    const home = U.TEAM_INDEX[series.homeId], away = U.TEAM_INDEX[series.awayId];
    resetLiveScroll();
    renderLiveStage(gi);
    d.queue = g.timeline.slice();
    d.ei = 0;
    d.cmdOffered = 0;
    d.cmdPending = false;
    d.pendingEv = null;
    const feed = document.getElementById('liveFeed');
    if (feed) feed.innerHTML = `<li class="live-intro"><span class="li-dot"></span><p>第 ${gi + 1} 局开始，${U.esc(home.name)} 对阵 ${U.esc(away.name)}，双方进入召唤师峡谷。</p></li>`;
    if (window.RiftMap) {
      const cv = document.getElementById('liveMapCanvas');
      window.RiftMap.mount(cv, g, { colors: { A: home.colors.primary, B: away.colors.primary }, picks: g.picks });
    }
    idleCommandPanel(g);
    if (AU) {
      AU.stopAll();
      AU.playSfx('start');
      AU.playSfx('bp');
      const momNow = series.momentum || {};
      if (series.isPlayoff && ((series.homeBonusTeam === series.homeId && (momNow.A || 0) >= 60) || (series.homeBonusTeam === series.awayId && (momNow.B || 0) >= 60))) AU.playSfx('crowd');
      if (settings.ttsEnabled) AU.speak(`第 ${gi + 1} 局比赛开始，${home.name} 对阵 ${away.name}，BP 对位已锁定，双方进入召唤师峡谷。`, { important: true });
    }
    liveTimer = setTimeout(liveStep, liveDelay(800));
  }

  function liveStep() {
    const d = ui.liveData;
    if (!d || d.finished || d.cmdPending) return;
    const { series } = d;
    const gi = d.gameIdx, g = series.games[gi];
    if (!g || !d.queue) return;
    const home = U.TEAM_INDEX[series.homeId], away = U.TEAM_INDEX[series.awayId];
    if (d.ei >= d.queue.length) {
      const fl = document.getElementById('liveFeed');
      if (fl) {
        const winTeam = g.winnerSide === 'A' ? home : away;
        const hwNow = (g.homeWinsBefore || 0) + (g.winnerSide === 'A' ? 1 : 0);
        const awNow = (g.awayWinsBefore || 0) + (g.winnerSide === 'B' ? 1 : 0);
        const li = document.createElement('li');
        li.className = 'live-gameover';
        li.innerHTML = `<span class="li-dot">${U.icon('check', 13)}</span><p>第 ${gi + 1} 局结束，<b style="color:${winTeam.colors.primary}">${U.esc(winTeam.name)}</b> 获胜！当前大比分 <b>${hwNow} : ${awNow}</b>（${home.code || home.id} 在前）</p>`;
        fl.insertBefore(li, fl.firstChild);
      }
      const ss = document.getElementById('lsSeriesScore');
      if (ss) ss.textContent = `大比分 ${(g.homeWinsBefore || 0) + (g.winnerSide === 'A' ? 1 : 0)} - ${(g.awayWinsBefore || 0) + (g.winnerSide === 'B' ? 1 : 0)}`;
      liveTimer = setTimeout(() => {
        if (!ui.liveData || ui.liveData.finished) return;
        if (gi + 1 < series.games.length) {
          // 每局独立 BP：上一局锁定后重新进入禁用/选角，不再沿用同一套阵容
          if (shouldRunDraft(ui.liveData)) startLiveDraft(gi + 1);
          else playLiveGame(gi + 1);
        } else showLiveResult();
      }, 1500);
      return;
    }
    const ev = d.queue[d.ei];
    if (!ev) { d.ei = d.queue.length; liveTimer = setTimeout(liveStep, liveDelay(120)); return; }
    if (shouldOfferCommand(d, g, ev)) { showCommandPanel(g, ev); return; }
    d.ei++;
    appendLiveEvent(ev, g, gi, home, away);
    liveTimer = setTimeout(liveStep, liveDelay(ev.important ? (settings.ttsEnabled ? 1100 : 520) : (settings.ttsEnabled ? 760 : 310)));
  }

  function shouldOfferCommand(d, g, ev) {
    if (!ev || !S || d.opts.replay) return false;
    if (!liveUserSide(d)) return false;
    if ((d.cmdOffered || 0) >= D.LIVE_COMMAND_LIMIT) return false;
    if ((g.commands || []).length >= D.LIVE_COMMAND_LIMIT) return false;
    if (ev.type === 'command' || ev.type === 'end') return false;
    if (ev.min < 10 || ev.min > (g.duration || 36) - 4) return false;
    return ['fight', 'baron', 'objective', 'tower'].indexOf(ev.type) >= 0;
  }

  function showCommandPanel(g, ev) {
    const d = ui.liveData; if (!d) return;
    const cmds = E.getLiveCommandChoices((g.commands || []).map((x) => x.id), Math.random);
    if (!cmds.length) { d.ei++; liveTimer = setTimeout(liveStep, liveDelay(200)); return; }
    d.cmdPending = true;
    d.cmdOffered = (d.cmdOffered || 0) + 1;
    d.pendingEv = ev;
    const used = (g.commands || []).length;
    const box = document.getElementById('liveCmd');
    if (box) {
      box.innerHTML = `<div class="lc-head">${U.icon('target', 14)} 临场指挥 · 第 ${ev.min} 分钟关键节点 <span>剩余 ${D.LIVE_COMMAND_LIMIT - used} 次</span></div>
        <div class="lc-grid">${cmds.map((c) => `<button class="lc-card" data-action="liveCommand" data-cmd="${c.id}">
          <span class="lc-glyph">${c.glyph}</span><strong>${U.esc(c.name)}</strong>
          <small>${U.esc(D.MAP_ZONES[c.zone] ? D.MAP_ZONES[c.zone].name : '')} · 风险 ${Math.round(c.risk * 100)}%</small>
          <p>${U.esc(c.desc)}</p></button>`).join('')}</div>
        <div class="lc-tip">3 秒内未选择将自动跳过，比赛继续</div>`;
      if (box.scrollIntoView) {
        try { box.scrollIntoView({ block: 'nearest' }); } catch (err) { /* noop */ }
      }
    }
    if (window.RiftMap) window.RiftMap.pulse(ev.zone, ev.side, true);
    cmdTimer = setTimeout(() => {
      hideCommandPanel();
      liveTimer = setTimeout(liveStep, liveDelay(260));
    }, CMD_WAIT);
  }

  function hideCommandPanel() {
    if (cmdTimer) { clearTimeout(cmdTimer); cmdTimer = null; }
    const d = ui.liveData; if (d) d.cmdPending = false;
    const box = document.getElementById('liveCmd');
    if (box) box.innerHTML = idleCommandHTML(d && d.series.games[d.gameIdx]);
  }

  function idleCommandHTML(g) {
    const used = g ? (g.commands || []).length : 0;
    const userIn = !!(S && ui.liveData && liveUserSide(ui.liveData));
    if (!userIn) return `<div class="lc-idle">${U.icon('info', 13)} AI 对战 · 本场无法下达临场指令</div>`;
    return `<div class="lc-idle">${U.icon('target', 13)} 临场指挥待命 · 关键节点可下达指令（本局剩余 ${D.LIVE_COMMAND_LIMIT - used} 次）</div>`;
  }

  function idleCommandPanel(g) {
    const box = document.getElementById('liveCmd');
    if (box) box.innerHTML = idleCommandHTML(g);
  }

  function liveCommandHandler(cmdId) {
    const d = ui.liveData;
    if (!d || !d.cmdPending || d.finished || !S) return;
    const g = d.series.games[d.gameIdx];
    const atMin = d.pendingEv ? d.pendingEv.min : 12;
    const res = E.applyLiveCommand(d.series, d.gameIdx, cmdId, (d.opts && d.opts.userTeamId) || S.clubId, atMin, Math.random, d.pendingEv);
    if (!res.ok) {
      toast(res.message || '指令无效', 'error');
      hideCommandPanel(); liveTimer = setTimeout(liveStep, liveDelay(240)); return;
    }
    const home = U.TEAM_INDEX[d.series.homeId], away = U.TEAM_INDEX[d.series.awayId];
    hideCommandPanel();
    appendLiveEvent(res.event, g, d.gameIdx, home, away);
    if (window.RiftMap) { window.RiftMap.setCommand(res.cmd); window.RiftMap.seek(atMin); }
    d.queue = g.timeline.slice();
    const evIdx = d.queue.indexOf(res.event);
    d.ei = evIdx >= 0 ? evIdx + 1 : d.queue.length;
    const ss = document.getElementById('lsSeriesScore');
    if (ss) ss.textContent = `大比分 ${g.homeWinsBefore || 0} - ${g.awayWinsBefore || 0}`;
    toast(
      res.flipped ? `【${res.cmd.name}】奏效！局势逆转，本局胜负改写`
        : res.fail ? `【${res.cmd.name}】被对手识破，节奏受挫`
          : `【${res.cmd.name}】奏效，经济摆动 ${res.goldShift > 0 ? '+' : ''}${res.goldShift}`,
      res.fail ? 'error' : 'success', 3200);
    liveTimer = setTimeout(liveStep, liveDelay(760));
  }

  function appendLiveEvent(ev, g, gi, home, away) {
    const feed = document.getElementById('liveFeed');
    if (!feed) return;
    const team = ev.side === 'A' ? home : ev.side === 'B' ? away : null;
    const color = team ? team.colors.primary : '#93a0b8';
    const glyph = ev.type === 'command' ? '令' : ev.type === 'end' ? '终' : ev.type === 'penta' ? '五' : ev.type === 'fight' ? '团' : ev.type === 'baron' ? '龙' : ev.type === 'elder' ? '远' : ev.type === 'herald' ? '先' : ev.type === 'inhibitor' ? '水' : ev.type === 'objective' ? '资' : ev.type === 'tower' ? '塔' : ev.type === 'firstblood' ? '血' : '资';
    if (typeof ev.dA === 'number') {
      const dr = document.getElementById('lsDr'), br = document.getElementById('lsBar'), tw = document.getElementById('lsTw');
      if (dr) dr.textContent = `${ev.dA} : ${ev.dB}`;
      if (br) br.textContent = `${ev.bA} : ${ev.bB}`;
      if (tw) tw.textContent = `${ev.tA} : ${ev.tB}`;
    }
    const li = document.createElement('li');
    li.className = `live-ev ev-${ev.type} ${ev.important ? 'important' : ''}`;
    li.style.setProperty('--tc', color);
    const gd = ev.goldDiff;
    li.innerHTML = `<span class="le-min">${ev.min}'</span><span class="le-dot">${glyph}</span><div class="le-text"><p>${U.esc(ev.text)}</p><small>${ev.kA} - ${ev.kB} · 经济差 ${gd > 0 ? '+' : ''}${U.fmt(gd)}</small></div>`;
    feed.insertBefore(li, feed.firstChild);
    while (feed.children.length > 9) feed.removeChild(feed.lastChild);
    const ka = document.getElementById('lsKA'), kb = document.getElementById('lsKB'), clock = document.getElementById('lsClock');
    if (ka) ka.textContent = ev.kA;
    if (kb) kb.textContent = ev.kB;
    if (clock) clock.textContent = `第 ${ev.min} 分钟${ev.type === 'end' ? ' · 比赛结束' : ''}`;
    const goldText = document.getElementById('lsGoldText');
    const fill = document.getElementById('lsBarFill');
    if (goldText && fill) {
      if (Math.abs(gd) < 80) {
        goldText.textContent = '经济持平';
        goldText.className = 'ls-gold-text';
      } else {
        const lead = gd > 0 ? home : away;
        goldText.textContent = `${lead.code || lead.id} 经济领先 +${U.fmt(Math.abs(gd))}`;
        goldText.className = `ls-gold-text ${gd > 0 ? 'home' : 'away'}`;
      }
      const pct = 50 + 46 * Math.tanh(gd / 4200);
      fill.style.width = `${pct.toFixed(1)}%`;
      fill.style.background = gd >= 0 ? home.colors.primary : away.colors.primary;
    }
    if (window.RiftMap) {
      window.RiftMap.seek(ev.min);
      window.RiftMap.pulse(ev.zone || 'mid', ev.side, !!ev.important);
    }
    const lz = document.getElementById('lmZone');
    if (lz && D.MAP_ZONES[ev.zone]) lz.textContent = D.MAP_ZONES[ev.zone].name;
    if (AU && ui.liveData) {
      const d = ui.liveData;
      const userSide = S ? (d.series.homeId === S.clubId ? 'A' : d.series.awayId === S.clubId ? 'B' : null) : null;
      AU.onMatchEvent(ev, { userSide, playing: !d.finished });
    }
  }

  function renderLiveResultHTML() {
    const d = ui.liveData; if (!d) return '';
    const { series, opts, selectedGame } = d;
    const home = U.TEAM_INDEX[series.homeId], away = U.TEAM_INDEX[series.awayId];
    const winner = U.TEAM_INDEX[series.winnerId], loser = U.TEAM_INDEX[series.loserId];
    const uid = (opts && opts.userTeamId) || (S ? S.clubId : null);
    const userIsHome = uid ? series.homeId === uid : null;
    const userWon = uid ? series.winnerId === uid : null;
    const userSideScore = userIsHome ? series.homeWins : series.awayWins;
    const oppSideScore = userIsHome ? series.awayWins : series.homeWins;
    const userTeam = uid ? U.TEAM_INDEX[uid] : null;
    return `<div class="lr-summary">
        <div class="lr-winner">
          ${U.crest(series.winnerId, 56)}
          <div><span class="kicker">${opts && opts.ldlLive ? 'LDL NEWCOMER STAGE' : 'SERIES RESULT'}</span><h3 style="color:${winner.colors.primary}">${U.esc(winner.name)} 赢下系列赛</h3>
          <p>大比分 <b>${series.homeWins} : ${series.awayWins}</b>（${U.esc(home.code || home.id)} 在前） · 系列赛最佳 <b>${U.esc(series.mvp ? series.mvp.name : '—')}</b>${series.mvp ? `（${D.ROLE_META[series.mvp.role].name} · 场均 ${series.mvp.avgRating}）` : ''}</p></div>
        </div>
        ${userIsHome !== null ? `<div class="lr-verdict ${userWon ? 'win' : 'loss'}"><b>${userWon ? (opts && opts.ldlLive ? '新秀告捷' : '胜利') : (opts && opts.ldlLive ? '新秀历练' : '落败')}</b><span>${U.esc(userTeam ? userTeam.name : '')} ${userSideScore} : ${oppSideScore}</span></div>` : `<div class="lr-verdict neutral"><b>${series.games.length} 局</b><span>BO${series.bestOf}</span></div>`}
      </div>
      <div id="liveDetail">${M.gameDetailHTML(series, selectedGame)}</div>`;
  }

  function showLiveResult() {
    const d = ui.liveData; if (!d) return;
    clearDraftTimer();
    d.draft = null;
    clearLiveTimer();
    if (window.RiftMap) window.RiftMap.destroy();
    d.finished = true; d.running = false;
    d.selectedGame = U.clamp(d.selectedGame == null ? d.series.games.length - 1 : d.selectedGame, 0, d.series.games.length - 1);
    const refs = liveRefs();
    if (!refs.stage || !refs.result) return;
    if (d.opts.replay && !refs.stage.innerHTML.trim()) renderLiveStage(d.selectedGame);
    refs.stage.style.display = 'none';
    refs.result.style.display = 'block';
    refs.result.innerHTML = renderLiveResultHTML();
    if (refs.skip) refs.skip.style.display = 'none';
    const totalGames = d.series.games.length;
    const winner = U.TEAM_INDEX[d.series.winnerId];
    if (refs.series) refs.series.textContent = `大比分 ${d.series.homeWins} : ${d.series.awayWins}`;
    if (refs.foot) {
      refs.foot.style.display = 'flex';
      const canInterview = !d.opts.replay && !d.opts.ldlLive && S && liveUserSide(d) && !(S.operations && (S.operations.interviewCooldownWeeks || 0) > 0);
      const interviewHtml = canInterview ? `<div class="v12-ls-interview" id="liveInterview">
        <div class="v12-ls-interview-head">赛后采访 · 选择表态（影响舆论与粉丝）</div>
        <div class="v12-ls-interview-actions">${(D.INTERVIEW_CHOICES || []).map((c) => `<button class="btn sm ghost" data-action="interviewChoice" data-id="${U.esc(c.id)}">${U.esc(c.name)} <small>舆论 +${c.sentiment}</small></button>`).join('')}</div>
      </div>` : '';
      if (d.opts.onFinish) {
        refs.foot.innerHTML = `${interviewHtml}<span class="foot-hint">${U.icon('info', 14)} 系列赛结束 · ${totalGames} 局 · 胜者 ${U.esc(winner.name)}。${d.opts.continueHint || '点击继续结算本周并进入下一周。'}</span><button class="btn primary" data-action="liveContinue">继续 ${U.icon('chevronRight', 16)}</button>`;
      } else {
        if (refs.close) refs.close.style.display = 'grid';
        refs.foot.innerHTML = `<span class="foot-hint">${U.icon('info', 14)} 历史比赛战报 · 点击上方局数切换查看每局数据</span><button class="btn primary" data-action="liveContinue">关闭</button>`;
      }
    }
    const modalBody = modalRoot.querySelector('.live-body');
    if (modalBody) modalBody.scrollTop = 0;
    if (AU && !d.opts.replay) {
      const userWon = S ? d.series.winnerId === S.clubId : true;
      const slot = userWon ? 'victory' : 'defeat';
      AU.playSfx(userWon ? 'victory' : 'defeat');
      if (settings.customVoiceEnabled && AU.hasCustomClip(slot)) {
        AU.playSlotClip(slot);
      } else if (settings.ttsEnabled) {
        const wName = winner ? winner.name : '';
        AU.speak(`系列赛结束，${wName} 以 ${d.series.homeWins} 比 ${d.series.awayWins} 赢下本轮对决！`, { important: true });
      }
    }
  }

  function liveSkipHandler() {
    const d = ui.liveData; if (!d || d.finished) return;
    clearDraftTimer();
    d.draft = null;
    if (cmdTimer) { clearTimeout(cmdTimer); cmdTimer = null; }
    d.cmdPending = false;
    d.selectedGame = d.series.games.length - 1;
    showLiveResult();
  }

  function liveContinueHandler() {
    const d = ui.liveData;
    if (!d) { closeModal(true); return; }
    if (d.opts && typeof d.opts.onFinish === 'function') {
      const fn = d.opts.onFinish;
      fn();
    } else {
      closeModal(true);
    }
  }

  /* ======================================================================
     1.2.3 新秀舞台 · LDL 分部直播
     ====================================================================== */
  function watchLdlLive() {
    if (!S || ui.busy) return;
    const info = E.getAcademyInfo(S);
    if (!info.ldl.ready || !info.ldl.next) {
      toast(info.ldl.ready ? '本赛季 LDL 已完赛，等待下赛季开启。' : '请先升级青训基地并指派 5 人 LDL 首发。', 'warn');
      return;
    }
    const built = E.buildLdlLiveContext(S, Math.random);
    if (!built) { toast('当前没有可直播的 LDL 轮次。', 'warn'); return; }
    ui.ldlLiveTeams = [built.ctx.ownTeam, built.ctx.oppTeam];
    registerAllTeams();
    const match = built.ctx.match;
    const title = `LDL 新秀舞台 · 第 ${match.round} 轮 · ${match.home ? '主场' : '客场'}`;
    openLiveMatch(built.series, {
      title, ldlLive: true, userTeamId: built.ctx.ownId,
      continueHint: '点击继续结算本轮 LDL 积分、新秀评分与成长。',
      onFinish: () => finishLdlLive(built.series, built.ctx)
    });
    toast(`新秀舞台开播：${built.ctx.ownTeam.name} vs ${built.ctx.oppTeam.name}`, 'info', 2400);
  }

  function finishLdlLive(series, ctx) {
    const settled = E.applyLdlLiveResult(S, series, ctx);
    ui.ldlLiveTeams = null;
    closeModal(true);
    ui.liveData = null;
    registerAllTeams();
    autosave(); render();
    if (settled) {
      const r = settled.res;
      toast(`LDL 第 ${r.round} 轮 ${r.score} ${r.win ? '取胜' : '落败'}，新秀评分与积分榜已更新。`, r.win ? 'success' : 'info', 3600);
      if (settled.seasonDone) {
        setTimeout(() => {
          if (!S || modalRoot.querySelector('.modal-overlay')) return;
          openModal(M.ldlSeasonFinaleModal(S, settled.honor), { size: 'xl', cls: 'ldl-finale-dialog' });
        }, 240);
      }
    } else {
      toast('LDL 赛果写入失败，请重试。', 'error');
    }
  }

  function liveGameTabHandler(idx) {
    const d = ui.liveData; if (!d || !d.finished) return;
    const i = U.clamp(Number(idx) || 0, 0, d.series.games.length - 1);
    d.selectedGame = i;
    const detail = document.getElementById('liveDetail');
    if (detail) detail.innerHTML = M.gameDetailHTML(d.series, i);
    const lb = modalRoot.querySelector('.live-body');
    if (lb) lb.scrollTop = 0;
  }

  /* ======================================================================
     转会 / 合同 / 设施
     ====================================================================== */
  function findAnyPlayer(pid) {
    let p = (S.freeAgents || []).find((x) => x.id === pid);
    if (p) return p;
    for (const tid of Object.keys(S.rosters)) {
      const found = S.rosters[tid].find((x) => x.id === pid);
      if (found) return found;
    }
    return null;
  }

  function openOfferModal(pid, vals, evalResult) {
    openModal(M.offerModal(S, pid, vals, evalResult), { size: 'lg' });
  }

  function submitOfferHandler(pid) {
    const feeEl = document.getElementById('offerFee'), salaryEl = document.getElementById('offerSalary'), yearsEl = document.getElementById('offerYears');
    const vals = { fee: Number(feeEl ? feeEl.value : 0) || 0, salary: Number(salaryEl ? salaryEl.value : 0) || 0, years: Number(yearsEl ? yearsEl.value : 2) || 2 };
    if (!isFinite(vals.fee) || vals.fee < 0 || vals.salary <= 0) { toast('请输入有效的报价数字。', 'error'); return; }
    const ev = E.evaluateOffer(S, pid, vals);
    if (ev.status === 'accept') {
      const res = E.completeTransfer(S, pid, vals, Math.random);
      if (res.ok) {
        closeModal(true); autosave(); render();
        toast(`${res.message} 转会费 ${res.fee} 万，年薪 ${res.salary} 万，合同 ${res.years} 年。`, 'success', 3600);
        playArrival('transfer', res.player, {
          fee: res.fee, salary: res.salary, years: res.years,
          fromName: res.fromTeam && U.TEAM_INDEX[res.fromTeam] ? U.TEAM_INDEX[res.fromTeam].name : ''
        });
      } else {
        openOfferModal(pid, vals, { status: 'reject', message: res.message });
      }
    } else {
      openOfferModal(pid, vals, ev);
    }
  }

  function acceptCounterHandler(el) {
    const pid = el.dataset.pid;
    const terms = { fee: Number(el.dataset.fee) || 0, salary: Number(el.dataset.salary) || 0, years: Number(el.dataset.years) || 2 };
    const res = E.completeTransfer(S, pid, terms, Math.random);
    if (res.ok) {
      closeModal(true); autosave(); render();
      toast(`${res.message} 转会费 ${res.fee} 万，年薪 ${res.salary} 万，合同 ${res.years} 年。`, 'success', 3600);
      playArrival('transfer', res.player, {
        fee: res.fee, salary: res.salary, years: res.years,
        fromName: res.fromTeam && U.TEAM_INDEX[res.fromTeam] ? U.TEAM_INDEX[res.fromTeam].name : ''
      });
    } else {
      openOfferModal(pid, terms, { status: 'reject', message: res.message });
    }
  }

  /* ======================================================================
     操作分发
     ====================================================================== */
  const actions = {
    setStartMode(el) {
      const m = el.dataset.mode === 'custom' ? 'custom' : 'lpl';
      if (m === 'custom' && !D.customClubAllowed(ui.startYear)) {
        toast(`自建俱乐部仅支持 LSPL 时代（2014-${D.LEAGUES.secondary.lsplUntil} 赛季）开局：LSPL 于 2014 年设立，${D.LEAGUES.secondary.lsplUntil + 1} 赛季起更名 LDL。`, 'error', 4200);
        return;
      }
      ui.startMode = m;
      window.scrollTo(0, 0);
      render();
    },
    setCustomColor(el) { ui.customTeam.colorIndex = Number(el.dataset.index) || 0; render(); },
    setCustomBudget(el) { ui.customTeam.budget = el.dataset.id; render(); },
    setCustomLogo() {
      const input = document.getElementById('logoFile');
      if (input) { input.value = ''; input.click(); }
    },
    clearCustomLogo() {
      ui.customTeam.logo = null;
      render();
      toast('已恢复默认字母盾徽', 'success');
    },
    clubDetail(el) {
      const id = el.dataset.club || ui.startClub;
      if (id) ui.startClub = id;
      openModal(M.clubDetailModal(id, ui.startYear), { size: 'lg' });
    },
    openRenameYouth(el) {
      openModal(M.renameYouthModal(S, el.dataset.pid), { size: 'md' });
    },
    setStartDifficulty(el) {
      ui.startDifficulty = ['easy', 'normal', 'hard'].includes(el.dataset.diff) ? el.dataset.diff : 'normal';
      render();
    },
    openIntlReport() {
      if (S && !S.lastIntlEvent) { toast('本届或历届国际赛战报暂未生成。', 'info'); return; }
      ui.intlGameIdx = 0; ui.intlReportArchiveIdx = null;
      openModal(M.intlReportModal(S, 0), { size: 'xl', cls: 'intl-report-modal', patchId: reportPatchIdOf(S.lastIntlEvent) });
    },
    openIntlReportArchive(el) {
      const idx = Number(el.dataset.idx) || 0;
      if (!S || !S.intlArchive || !S.intlArchive[idx]) { toast('未找到该届历史战报档案。', 'error'); return; }
      ui.intlGameIdx = 0; ui.intlReportArchiveIdx = idx;
      openModal(M.intlReportModal(S, 0, idx), { size: 'xl', cls: 'intl-report-modal', patchId: null });
    },
    intlGameTab(el) {
      ui.intlGameIdx = Number(el.dataset.idx) || 0;
      openModal(M.intlReportModal(S, ui.intlGameIdx, ui.intlReportArchiveIdx == null ? null : ui.intlReportArchiveIdx), { size: 'xl', cls: 'intl-report-modal', patchId: (ui.intlReportArchiveIdx == null ? reportPatchIdOf(S.lastIntlEvent) : null) });
    },
    intlTab(el) { ui.intlTab = el.dataset.tab || 'overview'; render(); },
    intlStageView(el) {
      ui.intlStageViewIdx = Number(el.dataset.idx);
      ui.intlTab = 'bracket';
      render();
    },
    intlScoutTeam(el) { closeModal(true); openModal(M.scoutModal(S, el.dataset.team), { size: 'xl' }); },
    intlLiveMatch(el) {
      if (!S || !S.intlLive) { toast('当前没有进行中的国际赛。', 'info'); return; }
      registerAllTeams();
      const prep = E.prepareIntlUserMatch(S, el.dataset.id || null, Math.random);
      if (!prep || !prep.ok) { toast((prep && prep.error) || '该场比赛暂不可直播，请先推进前置赛程。', 'error', 3400); render(); return; }
      const evLabel = S.intlLive.label, stName = prep.stage ? prep.stage.name : '国际赛';
      const mid = prep.match.id, series = prep.series;
      openLiveMatch(series, {
        title: `${evLabel} · ${stName}（BO${prep.match.bestOf}）`,
        continueHint: '点击继续结算本场国际赛赛果。',
        onFinish: () => {
          try {
            closeModal(true);
            ui.view = 'intl'; ui.intlTab = 'overview'; ui.intlStageViewIdx = null;
            const r = E.recordIntlUserSeries(S, mid, series, Math.random);
            if (!handleIntlAfterStep(r)) {
              const won = series.winnerId === S.clubId;
              toast(won ? `国际赛告捷！${series.homeWins} : ${series.awayWins} 赢下系列赛` : `本场失利（${series.homeWins} : ${series.awayWins}），调整状态继续征战`, won ? 'success' : 'info', 3800);
            }
          } catch (err) {
            console.error(err);
            closeModal(true); autosave(); render(); toast('国际赛赛果写入出现异常。', 'error');
          }
        }
      });
    },
    intlQuickMatch(el) {
      if (!S || !S.intlLive) return;
      const r = E.quickSimIntlMatch(S, el.dataset.id || null, Math.random);
      if (r && r.error) { toast(r.error, 'error'); return; }
      if (r && r.match) toast(`快模拟完成：${intlScoreToastText(r.match)}`, 'info');
      handleIntlAfterStep(r);
    },
    intlQuickSimMatch(el) {
      if (!S || !S.intlLive || !el.dataset.id) return;
      const r = E.quickSimIntlMatch(S, el.dataset.id, Math.random);
      if (r && r.error) { toast(r.error, 'error'); return; }
      if (r && r.match) toast(`单场快模拟：${intlScoreToastText(r.match)}`, 'info');
      handleIntlAfterStep(r);
    },
    intlAdvanceAI() {
      if (!S || !S.intlLive) return;
      const r = E.advanceIntlAI(S, Math.random);
      if (!handleIntlAfterStep(r)) {
        if (r.waitingForUser) toast('其他场次已推进，轮到我方出战下一场！', 'success');
        else toast(r.stageAdvanced ? `已推进至新阶段：${E.getActiveIntlStage(S) ? E.getActiveIntlStage(S).name : ''}` : '赛程已推进。', 'info');
      }
    },
    intlSimStage() {
      if (!S || !S.intlLive) return;
      const curName = E.getActiveIntlStage(S) ? E.getActiveIntlStage(S).name : '当前阶段';
      const r = E.simIntlStage(S, Math.random);
      if (!handleIntlAfterStep(r)) toast(`「${curName}」阶段模拟完成。`, 'success');
    },
    intlSimAll() {
      if (!S || !S.intlLive) return;
      openModal(M.confirmModal({
        title: '整届模拟本届国际赛？',
        kicker: 'SIM REST OF EVENT',
        body: `<p>将一次性打完「<b>${U.esc(S.intlLive.label)}</b>」剩余全部赛程并结算冠军、FMVP、奖金与我方荣誉。${S.intlLive.type === 'worlds' ? '全球总决赛落幕后将直接进入赛季总结（休赛期）。' : '季中赛结束后将返回联赛继续常规赛。'}</p>`,
        action: 'doIntlSimAll', confirmLabel: '确认整届模拟', tone: 'primary'
      }), { size: 'md' });
    },
    doIntlSimAll() {
      closeModal(true);
      if (!S || !S.intlLive) return;
      ui.view = 'intl';
      E.simRestOfIntl(S, Math.random);
      handleIntlAfterStep({ finishedTournament: true });
    },
    doRenameYouth(el) {
      const input = document.getElementById('youthRenameInput');
      const r = E.renameYouth(S, el.dataset.pid, input ? input.value : '');
      if (!r.ok) { toast(r.message, 'error', 3600); return; }
      closeModal(true);
      render();
      toast(r.message, 'success');
    },
    selectClub(el) {
      ui.startClub = el.dataset.club;
      render();
    },
    cycleClub(el) {
      const clubs = E.getStartClubs(ui.startYear);
      if (!clubs.length) return;
      let i = clubs.findIndex((t) => t.id === ui.startClub);
      if (i < 0) i = 0;
      const dir = Number(el.dataset.dir) >= 0 ? 1 : -1;
      i = (i + dir + clubs.length) % clubs.length;
      ui.startClub = clubs[i].id;
      render();
    },
    startGame() { startGame(); },
    continueGame() {
      const rec = store.slots.auto;
      if (!rec) { toast('没有可继续的自动存档。', 'error'); return; }
      loadRecord(rec);
    },
    openSaves() { openSavesModal(); },
    closeModal() { closeModal(); },
    openRiotPatch(el) {
      if (!S || !E.getBalancePatchList || !E.getBalancePatchList(S).length) { toast('目前还没有发布过冠军削弱蓝贴。', 'info'); return; }
      const pid = el.dataset.id || (S.balancePatch && S.balancePatch.id);
      const p = E.getBalancePatchById(S, pid);
      if (!p) { toast('未找到该份蓝贴。', 'error'); return; }
      ui.patchAutoShown = ui.patchAutoShown || {};
      ui.patchAutoShown[p.id] = true;
      openModal(M.riotPatchModal(S, p.id), { size: 'lg', cls: 'riot-patch-dialog' });
    },
    patchBootcamp(el) {
      if (!S) return;
      const res = E.applyPatchBootcamp(S, el.dataset.id);
      if (!res || res.error) { toast((res && res.error) || '版本特训不可用。', 'error', 3600); return; }
      ui.patchAutoShown = ui.patchAutoShown || {};
      if (S.balancePatch) ui.patchAutoShown[S.balancePatch.id] = true;
      autosave(); render();
      toast(res.message || '版本适应特训完成！', 'success', 4000);
      if (modalRoot.querySelector('.riot-patch-dialog')) {
        openModal(M.riotPatchModal(S, S.balancePatch && S.balancePatch.id), { size: 'lg', cls: 'riot-patch-dialog' });
      }
    },
    toggleSidebar() { ui.navOpen = !ui.navOpen; document.querySelector('.game-shell')?.classList.toggle('nav-open', ui.navOpen); },
    nav(el) {
      const view = el.dataset.view;
      if (!view) return;
      if (el.dataset.close) closeModal(true);
      if (view === 'standings') ui.standingsTab = el.dataset.tab || (S.phase === 'regular' ? 'table' : 'bracket');
      ui.view = view;
      ui.navOpen = false;
      render(); scrollTop();
    },
    advance() { onAdvance(); },
    openHelp() { openModal(M.helpModal(), { size: 'xl', cls: 'help-modal' }); },
    openPatchNotes() { openModal(M.patchNotesModal(), { size: 'xl', cls: 'patch-notes-dialog' }); },
    openPatch121Notes() { openModal(M.patchNotes121Modal(), { size: 'xl', cls: 'patch-notes-dialog ya-patch121-dialog' }); },
    openPatch122Notes() { openModal(M.patchNotes122Modal(), { size: 'xl', cls: 'patch-notes-dialog ya-patch122-dialog' }); },
    openSettings() {
      if (AU) { AU.refreshClips().then(() => refreshVoicePackSection()); AU.listVoices(); }
      openModal(M.settingsModal(settings), { size: 'lg', cls: 'settings-console-dialog ' + (settings.uiTheme === 'dark' ? 'theme-dark' : '') });
      refreshTtsVoiceSelect();
    },
    settingsTheme(el) {
      const theme = el.dataset.theme === 'dark' ? 'dark' : 'light';
      settings.uiTheme = theme;
      applySettings();
      const dlg = modalRoot.querySelector('.settings-console-dialog');
      if (dlg) dlg.classList.toggle('theme-dark', theme === 'dark');
      modalRoot.querySelectorAll('[data-action="settingsTheme"]').forEach((btn) => {
        btn.classList.toggle('on', btn.dataset.theme === theme);
      });
      app.querySelectorAll('.start-theme span').forEach((el) => { el.textContent = theme === 'dark' ? '明亮' : '深色'; });
      toast(`全站主题：${theme === 'dark' ? '深色演播室' : '明亮指挥台'}`, 'info', 1500);
    },
    toggleUiTheme() {
      const next = settings.uiTheme === 'dark' ? 'light' : 'dark';
      settings.uiTheme = next;
      applySettings();
      const dlg = modalRoot.querySelector('.settings-console-dialog');
      if (dlg) dlg.classList.toggle('theme-dark', next === 'dark');
      modalRoot.querySelectorAll('[data-action="settingsTheme"]').forEach((btn) => {
        btn.classList.toggle('on', btn.dataset.theme === next);
      });
      app.querySelectorAll('.start-theme span').forEach((el) => { el.textContent = next === 'dark' ? '明亮' : '深色'; });
      toast(`全站主题：${next === 'dark' ? '深色演播室' : '明亮指挥台'}`, 'info', 1600);
    },
    settingsJump(el) {
      const main = modalRoot.querySelector('.sc-main');
      const target = modalRoot.querySelector('#' + (el.dataset.target || ''));
      if (!main || !target) return;
      main.scrollTop = Math.max(0, target.offsetTop - main.offsetTop - 8);
      modalRoot.querySelectorAll('.sc-nav-item').forEach((x) => x.classList.toggle('active', x === el));
    },
    settingsPreset(el) {
      const name = el.dataset.preset;
      const presets = {
        balanced: { reduceMotion: false, simplifyLiveFx: false, autoSave: true, fastLive: false, sfxEnabled: true, sfxVolume: 0.45, ttsEnabled: false, customVoiceEnabled: true, customVoiceVolume: 0.85 },
        smooth: { reduceMotion: true, simplifyLiveFx: true, autoSave: true, fastLive: true, sfxEnabled: true, sfxVolume: 0.35, ttsEnabled: false, customVoiceEnabled: true, customVoiceVolume: 0.7 },
        immersive: { reduceMotion: false, simplifyLiveFx: false, autoSave: true, fastLive: false, sfxEnabled: true, sfxVolume: 0.65, ttsEnabled: !!(AU && AU.isSpeechSupported()), customVoiceEnabled: true, customVoiceVolume: 0.9 }
      };
      if (!presets[name]) return;
      Object.assign(settings, presets[name]);
      applySettings();
      openModal(M.settingsModal(settings), { size: 'lg', cls: 'settings-console-dialog ' + (settings.uiTheme === 'dark' ? 'theme-dark' : '') });
      refreshTtsVoiceSelect();
      const label = { balanced: '均衡推荐', smooth: '流畅省电', immersive: '沉浸解说' }[name];
      toast(`已切换设置方案：${label}`, 'success', 2000);
    },
    setSetting(el) {
      const key = el.dataset.setting;
      if (!key || !(key in settings)) return;
      settings[key] = settingValueFromInput(el);
      applySettings();
      toast('设置已保存。', 'info', 1800);
    },
    testSfx() {
      if (!AU) return;
      AU.unlock();
      AU.playSfx('penta', { force: true });
    },
    testTts() {
      if (!AU) return;
      AU.unlock();
      // 同步当前弹窗中尚未失焦的语音控件值
      modalRoot.querySelectorAll('[data-setting="ttsVoiceURI"], [data-setting="ttsRate"], [data-setting="ttsPitch"], [data-setting="ttsVolume"]').forEach((el) => {
        settings[el.dataset.setting] = settingValueFromInput(el);
      });
      applySettings();
      if (!AU.isSpeechSupported()) { toast('当前浏览器不支持 Web Speech 语音合成，建议使用最新版 Chrome / Edge。', 'error', 3600); return; }
      const ok = AU.speak('欢迎来到峡谷操盘手！这波团战配合拉满，零换五完美团灭，纳什男爵一波带走！', { force: true, important: true });
      if (!ok) toast('当前没有可用的语音合成声音，可尝试点击「刷新声音」或更换系统浏览器。', 'info', 3600);
    },
    refreshVoices() {
      if (!AU) return;
      const list = AU.listVoices();
      refreshTtsVoiceSelect();
      toast(`已刷新本机语音列表：共 ${list.length} 个可用声音（含中文 ${list.filter(v => /^zh/i.test(v.lang)).length} 个）`, 'info', 3000);
    },
    voicePreview(el) {
      if (!AU) return;
      AU.unlock();
      AU.playSlotPreview(el.dataset.slot).then((ok) => {
        if (!ok) toast('试听播放失败：请先上传音频文件，或检查浏览器语音支持。', 'info', 2800);
      });
    },
    voiceDelete(el) {
      if (!AU) return;
      AU.deleteClip(el.dataset.slot).then(() => { refreshVoicePackSection(); toast('已删除该槽位的自定义语音。', 'info', 2000); });
    },
    toggleLiveSfx() {
      if (!AU) return;
      settings.sfxEnabled = !settings.sfxEnabled;
      applySettings();
      const b = document.getElementById('liveSfxBtn');
      if (b) b.innerHTML = `${U.icon('volume', 13)} 音效：${settings.sfxEnabled ? '开' : '关'}`;
      if (settings.sfxEnabled) { AU.unlock(); AU.playSfx('ui'); }
    },
    toggleLiveTts() {
      if (!AU) return;
      settings.ttsEnabled = !settings.ttsEnabled;
      applySettings();
      const b = document.getElementById('liveTtsBtn');
      if (b) b.innerHTML = `${U.icon('mic', 13)} 解说：${settings.ttsEnabled ? '开' : '关'}`;
      if (settings.ttsEnabled) { AU.unlock(); AU.speak('语音解说已开启。', { force: true, important: true }); }
      else AU.stopAll();
    },
    clearSavesConfirm() {
      openModal(M.confirmModal({
        title: '清除所有本地存档？', tone: 'danger', iconName: 'trash', confirmLabel: '确认清除', action: 'doClearSaves',
        body: '<p>将删除自动存档与全部手动槽位，此操作不可撤销。已导出的存档文件不受影响。</p>'
      }), { size: 'md' });
    },
    doClearSaves() { store = { slots: {} }; persist(); toast('本地存档已清除。', 'info'); closeModal(true); if (!S) render(); },
    setSponsor(el) {
      const res = E.setSponsor(S, el.dataset.id);
      toast(res.message, res.ok ? 'success' : 'error');
      if (res.ok) { autosave(); render(); }
    },
    socialAction(el) {
      const res = E.runSocialAction(S, el.dataset.id, Math.random);
      toast(res.message, res.ok ? 'success' : 'error');
      if (res.ok) { autosave(); render(); }
    },
    openSponsorNegotiation(el) {
      if (!S) return;
      const brands = E.getNegotiationBrands(S);
      ui.negotiation = {
        brandId: (el && el.dataset && el.dataset.brand) || (brands[0] && brands[0].id) || 'peripheral',
        strategy: 'safe', intensity: 100, round: 1, offer: null,
        feedback: '选择品牌与谈判策略，拖动报价强度滑块后发起报价。'
      };
      openModal(M.sponsorNegotiationModal(S, ui.negotiation.brandId, ui.negotiation), { size: 'xl', cls: 'v12-neg-modal' });
    },
    negSelectBrand(el) {
      if (!S || !ui.negotiation) return;
      ui.negotiation.brandId = el.dataset.brand;
      ui.negotiation.round = 1; ui.negotiation.offer = null;
      ui.negotiation.feedback = '已切换品牌，请重新发起第 1 轮报价。';
      openModal(M.sponsorNegotiationModal(S, ui.negotiation.brandId, ui.negotiation), { size: 'xl', cls: 'v12-neg-modal' });
    },
    negSelectStrategy(el) {
      if (!S || !ui.negotiation) return;
      ui.negotiation.strategy = el.dataset.strategy;
      ui.negotiation.offer = null;
      ui.negotiation.feedback = '已切换谈判策略，请重新发起报价。';
      openModal(M.sponsorNegotiationModal(S, ui.negotiation.brandId, ui.negotiation), { size: 'xl', cls: 'v12-neg-modal' });
    },
    sponsorOffer() {
      if (!S || !ui.negotiation) return;
      const neg = ui.negotiation;
      const res = E.negotiateSponsor(S, neg.brandId, neg.round, neg.strategy, (neg.intensity || 100) / 100, Math.random);
      neg.feedback = res.message || '谈判暂无回应。';
      if (!res.ok) neg.offer = null;
      else {
        neg.offer = res.offer;
        if (res.status === 'counter' && neg.round < 2) neg.round = 2;
      }
      if (res.ok) autosave();
      openModal(M.sponsorNegotiationModal(S, neg.brandId, neg), { size: 'xl', cls: 'v12-neg-modal' });
    },
    sponsorAccept() {
      if (!S || !ui.negotiation || !ui.negotiation.offer) return;
      const res = E.acceptContract(S, ui.negotiation.offer);
      toast(res.message, res.ok ? 'success' : 'error');
      if (res.ok) { closeModal(true); ui.negotiation = null; autosave(); render(); }
    },
    sponsorTerminate(el) {
      if (!S) return;
      const res = E.terminateContract(S, el.dataset.id, Math.random);
      toast(res.message, res.ok ? 'success' : 'error');
      if (res.ok) { autosave(); render(); }
    },
    selectMerchLine(el) {
      if (!S) return;
      const res = E.selectMerchLine(S, el.dataset.id);
      toast(res.message, res.ok ? 'success' : 'error');
      if (res.ok) { autosave(); render(); }
    },
    openDemandModal() {
      if (!S.operations || !S.operations.demand) return;
      openModal(M.demandModal(S.operations.demand, S), { size: 'md', locked: !!ui.pendingAdvance });
    },
    resolveDemand(el) {
      const choice = el.dataset.choice;
      if (ui.pendingAdvance && ui.pendingAdvance.pendingDemand) { resolveDemandHandler(choice); return; }
      const res = E.resolveDemand(S, choice, Math.random);
      toast(res.message, res.ok ? 'success' : 'error');
      if (res.ok) { closeModal(true); autosave(); render(); }
    },
    setRegistryLogFilter(el) { ui.registryLogFilter = el.dataset.val; render(); },
    newGameConfirm() {
      openModal(M.confirmModal({
        title: '重新开始游戏？', tone: 'danger', iconName: 'refresh', confirmLabel: '重新开始', action: 'doNewGame',
        body: `<p>当前执教进度将被放弃并返回俱乐部选择界面。</p><p class="muted">自动存档不会立刻被清除，但新开一局后会覆盖它。如有需要，可先在「存档管理」中手动保存或导出。</p>`
      }), { size: 'md' });
    },
    doNewGame() {
      closeModal(true); S = null; resetUiForNewGame(); render(); window.scrollTo(0, 0);
    },

    pickForRole(el) {
      const role = el.dataset.role;
      openModal(M.lineupPickerModal(S, role), { size: 'lg' });
    },
    setLineupPlayer(el) {
      const role = el.dataset.role, pid = el.dataset.pid;
      const p = E.getUserRoster(S).find((x) => x.id === pid);
      if (!p) return;
      if (p.injuryWeeks > 0) { toast(`${p.name} 正在伤停，无法首发。`, 'error'); return; }
      const mapL = {}; E.getUserRoster(S).forEach((x) => { mapL[x.id] = x; });
      const otherForeign = Object.keys(S.lineup || {}).filter((r) => r !== role && mapL[S.lineup[r]] && mapL[S.lineup[r]].foreign).length;
      S.lineup[role] = pid;
      E.ensureLineup(S);
      closeModal(true); autosave(); render();
      if (p.foreign && otherForeign >= 2) toast('LPL 规则首发最多 2 名外援，已自动将超额外援位置换为本土选手。', 'info');
      else toast(`首发已调整：${D.ROLE_META[role].name} · ${p.name}`, 'success');
    },
    startSub(el) {
      const pid = el.dataset.pid;
      const p = E.getUserRoster(S).find((x) => x.id === pid);
      if (!p) return;
      if (p.injuryWeeks > 0) { toast(`${p.name} 正在伤停，无法首发。`, 'error'); return; }
      const already = Object.values(S.lineup || {}).includes(pid);
      if (!already) {
        const mapL = {}; E.getUserRoster(S).forEach((x) => { mapL[x.id] = x; });
        const otherForeign = Object.keys(S.lineup || {}).filter((r) => r !== p.role && mapL[S.lineup[r]] && mapL[S.lineup[r]].foreign).length;
        S.lineup[p.role] = pid;
        E.ensureLineup(S);
        autosave();
        if (p.foreign && otherForeign >= 2) toast('LPL 规则首发最多 2 名外援，已自动调整其他外援位置为本土选手。', 'info');
        else toast(`${p.name} 进入首发（${D.ROLE_META[p.role].name}）。`, 'success');
      } else {
        toast(`${p.name} 已在首发阵容中。`, 'info');
      }
      closeModal(true); render();
    },
    autoLineup() {
      E.ensureLineup(S, true);
      autosave(); render();
      toast('已按当前能力、状态与体能排出最优首发。', 'success');
    },
    playerDetail(el) {
      const pid = el.dataset.pid || null, name = el.dataset.name || null;
      if (!pid && !name) return;
      openModal(M.playerDetailModal(S, pid, name), { size: 'xl', cls: 'player-modal' });
    },
    renewPlayer(el) {
      const pid = el.dataset.pid, years = Number(el.dataset.years) || 2;
      const res = E.renewContract(S, pid, years);
      if (res.ok) {
        closeModal(true); autosave(); render();
        toast(`续约成功：${res.message}`, 'success', 3200);
      } else {
        toast(res.message, 'error', 3400);
      }
    },
    releasePlayer(el) {
      const pid = el.dataset.pid;
      const p = E.getUserRoster(S).find((x) => x.id === pid);
      if (!p) return;
      const buyout = Math.round(p.salary * p.contractYears * 0.35);
      openModal(M.confirmModal({
        title: `买断并解约 ${p.name}？`, tone: 'danger', iconName: 'trash', confirmLabel: `支付 ${U.fmt(buyout)} 万买断`, action: 'doRelease', data: { pid },
        body: `<p>买断 ${U.esc(p.name)} 的合同需要一次性支付 <b>${U.fmt(buyout)} 万</b>（年薪 ${U.fmt(p.salary)} 万 × ${p.contractYears} 年 × 35%）。</p><p class="muted">球员将进入自由市场，团队默契 -3，大名单至少保留 ${D.MIN_ROSTER} 人。</p>`
      }), { size: 'md' });
    },
    doRelease(el) {
      const pid = el.dataset.pid;
      const p = E.getUserRoster(S).find((x) => x.id === pid);
      if (!p) return;
      const res = E.releasePlayer(S, pid);
      if (res.ok) {
        closeModal(true); autosave(); render();
        toast(res.message, 'success', 3200);
        playFarewell('release', p, '自由市场', res.buyout);
      } else { toast(res.message, 'error'); }
    },
    negotiateRetire(el) {
      const pid = el.dataset.pid;
      const p = E.getUserRoster(S).find((x) => x.id === pid);
      if (!p) return;
      const a = E.retirementAssessment(S, p);
      openModal(M.confirmModal({
        title: `与 ${U.esc(p.name)} 商议退役？`, tone: 'primary', iconName: 'shield', confirmLabel: '举办退役仪式并告别', action: 'doRetirePlayer', data: { pid },
        body: `<p>${U.esc(p.name)} 今年 <b>${p.age} 岁</b>，当前能力 <b>${p.ovr}</b>（生涯巅峰 ${a.peakOvr}），已征战职业赛场约 <b>${a.proYears} 个赛季</b>。</p>
          <p>当前生涯规划评估：<b>${U.esc(a.label)}</b>（退役倾向 ${Math.round(a.probability * 100)}%）。</p>
          <p class="muted">选手退役后将放弃剩余合同薪资（无需支付买断金），不会流入自由市场；生涯档案将永久收入「荣誉室 · 退役名人堂」。大名单至少保留 ${D.MIN_ROSTER} 人。</p>`
      }), { size: 'md' });
    },
    doRetirePlayer(el) {
      const res = E.retirePlayer(S, el.dataset.pid, '与经理深入沟通职业规划后选择挂靴，俱乐部为其举办告别仪式', { userClub: true });
      if (res.ok) {
        closeModal(true); autosave(); render();
        toast(`${res.record.name} 光荣退役（${res.record.age} 岁，生涯 ${res.record.debutYear}-${res.record.retireYear}），已收入退役名人堂。`, 'success', 4200);
      } else { toast(res.message, 'error'); }
    },
    setRetireFilter(el) { ui.retireFilter = el.dataset.val || 'all'; render(); },

    setMarketTab(el) { ui.marketTab = el.dataset.tab; ui.marketPage = 1; render(); },
    setMarketFilter(el) {
      const key = el.dataset.key, val = el.dataset.val;
      if (key === 'marketRole' || key === 'marketStatus' || key === 'marketSort') { ui[key] = val; ui.marketPage = 1; render(); }
    },
    clearMarketSearch() { ui.marketSearch = ''; ui.marketPage = 1; ui.focusId = 'marketSearch'; render(); },
    marketPage(el) { ui.marketPage = Math.max(1, Number(el.dataset.page) || 1); render(); },
    openOffer(el) {
      const pid = el.dataset.pid;
      openOfferModal(pid);
    },
    submitOffer(el) { submitOfferHandler(el.dataset.pid); },
    fillOffer(el) {
      const pid = el.dataset.pid;
      const vals = { fee: Number(el.dataset.fee) || 0, salary: Number(el.dataset.salary) || 0, years: Number(el.dataset.years) || 2 };
      openOfferModal(pid, vals);
    },
    acceptCounter(el) { acceptCounterHandler(el); },
    sellPlayer(el) {
      const pid = el.dataset.pid;
      const p = E.getUserRoster(S).find((x) => x.id === pid);
      if (!p) return;
      const offer = E.getSaleOffer(S, p);
      openModal(M.confirmModal({
        title: `挂牌出售 ${p.name}？`, tone: 'danger', iconName: 'transfer', confirmLabel: `确认出售 · 入账 ${U.fmt(offer)} 万`, action: 'doSell', data: { pid },
        body: `<p>预计成交价 <b class="pos">${U.fmt(offer)} 万</b>。出售后 ${U.esc(p.name)} 将加盟其他俱乐部，年薪 ${U.fmt(p.salary)} 万从账面上移除。</p><p class="muted">团队默契 -4，大名单变为 ${E.getUserRoster(S).length - 1} 人。若该球员在首发中，系统会自动补位。</p>`
      }), { size: 'md' });
    },
    doSell(el) {
      const pid = el.dataset.pid;
      const p = E.getUserRoster(S).find((x) => x.id === pid);
      if (!p) return;
      const res = E.sellPlayer(S, pid, Math.random);
      if (res.ok) {
        closeModal(true); autosave(); render();
        toast(res.message, 'success', 3200);
        const dest = res.buyerId && U.TEAM_INDEX[res.buyerId] ? U.TEAM_INDEX[res.buyerId].name : '自由市场';
        playFarewell('sale', p, dest, res.fee);
      } else { toast(res.message, 'error'); }
    },
    replayFarewell() {
      if (!S || !farewellSnap) return;
      if (farewellTimer) { clearTimeout(farewellTimer); farewellTimer = null; }
      openModal(M.farewellModal(S, farewellSnap), { size: 'xl', cls: 'farewell-dialog' });
      farewellTimer = setTimeout(() => { farewellTimer = null; closeModal(true); }, settings.reduceMotion ? 2200 : 4600);
    },
    replayArrival() { replayArrival(); },

    setStyle(el) { S.tactics.style = el.dataset.id; autosave(); render(); },
    setFocus(el) { S.tactics.focus = el.dataset.id; autosave(); render(); },
    setTempo(el) { S.tactics.tempo = el.dataset.id; autosave(); render(); },
    setTrainingPlan(el) { S.training.plan = el.dataset.id; autosave(); render(); },
    setIntensity(el) { S.training.intensity = el.dataset.id; autosave(); render(); },

    setScheduleTab(el) { ui.scheduleTab = el.dataset.tab; if (el.dataset.tab === 'league' && S.phase === 'regular') ui.scheduleRound = S.week; render(); },
    setScheduleRound(el) { ui.scheduleRound = Number(el.dataset.round) || 1; render(); },
    scoutOpponent(el) { openModal(M.scoutModal(S, el.dataset.team), { size: 'xl' }); },
    openSimLab(el) {
      if (!S) return;
      openSimLabModal(el && el.dataset ? el.dataset.opp : null);
    },
    runSimLab() { runSimLabAsync(); },
    simLabFocusStyle(el) {
      if (!ui.simLab || ui.simLab.running) return;
      ui.simLab.focusStyleId = el.dataset.id;
      renderSimLabModal(false);
    },
    simLabAdoptStyle(el) {
      if (!S || !el.dataset.id) return;
      S.tactics.style = el.dataset.id;
      ui.simLab.focusStyleId = el.dataset.id;
      autosave(); render();
      renderSimLabModal(false);
      toast(`已采用「${D.STYLES[el.dataset.id].name}」作为当前战术体系。`, 'success');
    },
    openMatchReport(el) {
      const id = el.dataset.id;
      const rep = S.matchReports && S.matchReports[id];
      if (!rep) {
        const key = `${S.season}@${id}`;
        if (S.reviewArchive && S.reviewArchive[key]) {
          registerAllTeams();
          openModal(M.reviewModal(S, key, 0), { size: 'xl', cls: 'review-lab-dialog' });
          return;
        }
        toast('该场比赛没有可用的详细战报。', 'error'); return;
      }
      registerAllTeams(); ensureTeamsInIndex([rep.homeId, rep.awayId]);
      openLiveMatch(rep, { title: '比赛战报回放', replay: true });
    },

    setStandingsTab(el) { ui.standingsTab = el.dataset.tab; render(); },
    openTeam(el) { openModal(M.teamInfoModal(S, el.dataset.team), { size: 'xl' }); },

    upgradeFacility(el) {
      const res = E.upgradeFacility(S, el.dataset.id);
      if (res.ok) { autosave(); render(); toast(`${res.message} 花费 ${res.cost} 万。`, 'success'); }
      else toast(res.message, 'error');
    },

    // 青训体系
    upgradeAcademy() {
      const res = E.upgradeAcademy(S);
      if (res.ok) { autosave(); render(); toast(`${res.message} 花费 ${res.cost} 万。`, 'success'); }
      else toast(res.message, 'error');
    },
    setAcademyOption(el) {
      const res = E.setAcademyOption(S, el.dataset.key, el.dataset.val);
      if (res.ok) { autosave(); render(); toast(res.message + (res.cost ? ` 花费 ${res.cost} 万。` : ''), 'success'); }
      else toast(res.message, 'error');
    },
    scoutYouth() {
      const res = E.scoutYouth(S, Math.random);
      if (res.ok) { autosave(); render(); toast(res.message, 'success'); }
      else toast(res.message, 'error');
    },
    signYouth(el) {
      const res = E.signYouth(S, el.dataset.pid);
      if (res.ok) {
        autosave(); render(); toast(res.message, 'success');
        playArrival('youth', res.player, { fee: res.cost });
      } else toast(res.message, 'error');
    },
    youthDetail(el) {
      openModal(M.youthDetailModal(S, el.dataset.pid), { size: 'lg', cls: 'player-modal' });
    },
    focusTrainYouth(el) {
      const pid = el.dataset.pid;
      const res = E.focusTrainYouth(S, pid, Math.random);
      if (res.ok) {
        autosave();
        if (ui.modalOpts && ui.modalOpts.cls === 'player-modal') openModal(M.youthDetailModal(S, pid), { size: 'lg', cls: 'player-modal' });
        else render();
        toast(res.message, 'success');
      } else toast(res.message, 'error');
    },
    promoteYouth(el) {
      const pid = el.dataset.pid;
      const p = (S.youthSquad || []).find((x) => x.id === pid);
      if (!p) return;
      openModal(M.promotionCeremonyModal(S, pid), { size: 'md', cls: 'ya-ceremony-dialog' });
    },
    doPromoteYouth(el) {
      const res = E.promoteYouth(S, el.dataset.pid);
      if (res.ok) {
        closeModal(true); autosave(); render(); toast(res.message, 'success', 3600);
        playArrival('promotion', res.player, { fee: res.cost, salary: res.player.salary, years: res.player.contractYears });
      } else toast(res.message, 'error');
    },
    // 可选三队（预备队）
    toggleThirdTeam(el) {
      const res = E.setThirdTeamEnabled(S, el.dataset.enable === '1');
      if (res.ok) { autosave(); render(); toast(res.message, 'success', 3400); }
      else toast(res.message, 'error');
    },
    scoutThirdTeam() {
      const res = E.scoutThirdTeam(S, Math.random);
      if (res.ok) { autosave(); render(); toast(res.message, 'success'); }
      else toast(res.message, 'error');
    },
    signThirdTeam(el) {
      const res = E.signThirdTeam(S, el.dataset.pid);
      if (res.ok) {
        autosave(); render(); toast(res.message, 'success');
        playArrival('youth', res.player, { fee: res.cost, teamLabel: '三队预备队', source: '三队试训签约 · 预备队' });
      } else toast(res.message, 'error');
    },
    releaseThirdTeam(el) {
      const res = E.releaseThirdTeam(S, el.dataset.pid);
      if (res.ok) {
        closeModal(true); autosave(); render(); toast(res.message, 'info');
        playFarewell('release', res.player, '自由市场', 0);
      } else toast(res.message, 'error');
    },
    promoteThirdToSecond(el) {
      const res = E.promoteThirdToSecond(S, el.dataset.pid);
      if (res.ok) {
        autosave(); render(); toast(res.message, 'success', 3400);
        playArrival('youth', res.player, { noFee: true, teamLabel: '二队梯队', source: '三队预备队选拔进入二队' });
      } else toast(res.message, 'error');
    },
    releaseYouth(el) {
      const pid = el.dataset.pid;
      const p = (S.youthSquad || []).find((x) => x.id === pid);
      if (!p) return;
      openModal(M.confirmModal({
        title: `放弃 ${p.name}？`, tone: 'danger', iconName: 'trash', confirmLabel: '确认放弃', action: 'doReleaseYouth', data: { pid },
        body: `<p>将释放梯队名额，${U.esc(p.name)} 会离开俱乐部进入自由市场。</p>`
      }), { size: 'md' });
    },
    doReleaseYouth(el) {
      const res = E.releaseYouth(S, el.dataset.pid);
      if (res.ok) { closeModal(true); autosave(); render(); toast(res.message, 'info'); }
      else toast(res.message, 'error');
    },

    // 1.2.2 青训 LDL 分部
    openLdlStandings() { openModal(M.ldlStandingsModal(S), { size: 'lg', cls: 'ldl-standings-dialog' }); },
    pickLdlSlot(el) { openModal(M.ldlLineupModal(S, el.dataset.role), { size: 'lg', cls: 'ldl-pick-dialog' }); },
    setLdlLineup(el) {
      const role = el.dataset.role;
      const res = E.setLdlLineup(S, role, el.dataset.pid || null);
      if (res.ok) {
        autosave();
        if (el.dataset.close) {
          closeModal(true);
          render();
          openModal(M.ldlLineupModal(S, role), { size: 'lg', cls: 'ldl-pick-dialog' });
        } else render();
        toast(res.message, 'success');
      } else toast(res.message, 'error');
    },
    autoLdlLineup() {
      const res = E.autoLdlLineup(S);
      if (res.ok) { autosave(); render(); toast(res.message, 'success'); }
      else toast(res.message, 'error');
    },

    // 1.2.3 新秀舞台
    watchLdlLive() { watchLdlLive(); },
    openLdlHonors() { openModal(M.ldlHonorsModal(S), { size: 'lg', cls: 'ldl-honors-dialog' }); },
    openLdlFinale(el) {
      const info = E.getAcademyInfo(S);
      const list = (info.ldl.honors && info.ldl.honors.honors) || [];
      const season = el && Number(el.dataset.season);
      const honor = season ? list.find((h) => h.season === season) : list[list.length - 1];
      if (!honor) { toast('暂无 LDL 赛季颁奖记录。', 'info'); return; }
      openModal(M.ldlSeasonFinaleModal(S, honor), { size: 'xl', cls: 'ldl-finale-dialog' });
    },
    openPatch123Notes() { openModal(M.patchNotes123Modal(), { size: 'xl', cls: 'patch-notes-dialog ya-patch123-dialog' }); },

    // 1.2.4 数据中心与复盘室
    setAnalyticsTab(el) { ui.analyticsTab = el.dataset.tab || 'overview'; render(); },
    setAnalyticsSeason(el) { ui.analyticsSeason = el.dataset.season === 'all' ? 'all' : Number(el.dataset.season); render(); },
    openAnalytics() { closeModal(true); ui.view = 'analytics'; ui.navOpen = false; render(); scrollTop(); },
    openGameReview(el) {
      if (!S) return;
      const key = el.dataset.key;
      const list = E.getReviewArchive(S);
      if (!list.some((m) => m.key === key)) { toast('该场比赛暂无复盘档案。', 'error'); return; }
      registerAllTeams();
      openModal(M.reviewModal(S, key, 0), { size: 'xl', cls: 'review-lab-dialog' });
    },
    reviewGameTab(el) {
      const key = el.dataset.key, idx = Number(el.dataset.idx) || 0;
      openModal(M.reviewModal(S, key, idx), { size: 'xl', cls: 'review-lab-dialog' });
    },
    saveReviewNote(el) {
      if (!S || !el.dataset.key) return;
      const ta = document.getElementById('reviewNoteInput');
      const val = ta ? ta.value : '';
      E.saveReviewNote(S, el.dataset.key, val);
      autosave(); render();
      toast(val.trim() ? '教练复盘笔记已保存。' : '已清空本场复盘笔记。', 'success');
    },
    openPatch124Notes() { openModal(M.patchNotes124Modal(), { size: 'xl', cls: 'patch-notes-dialog rv-patch124-dialog' }); },
    openPatch125Notes() { openModal(M.patchNotes125Modal(), { size: 'xl', cls: 'patch-notes-dialog rv-patch125-dialog' }); },

    // 存档身份体检与选手 ID 纠正
    openIdentityAudit(el) {
      if (!S) return;
      openModal(M.identityAuditModal(S, el && el.dataset && el.dataset.query ? el.dataset.query : ui.auditQuery || ''), { size: 'xl', cls: 'identity-audit-dialog' });
    },
    auditSearch() {
      const inp = document.getElementById('auditSearchInput');
      ui.auditQuery = inp ? inp.value : '';
      actions.openIdentityAudit({ dataset: { query: ui.auditQuery } });
    },
    fixDuplicateIds() {
      if (!S) return;
      const res = E.fixDuplicateIdentities(S);
      autosave(); render();
      if (!res.ok || !res.renamed.length) { toast('没有需要去重的重名选手。', 'info'); return; }
      ui.auditQuery = '';
      actions.openIdentityAudit();
      toast(`已为 ${res.renamed.length} 名重名选手分配原创 ID，史实履历与合同引用均已保留。`, 'success');
    },
    clearPlayerReal(el) {
      if (!S || !el.dataset.pid) return;
      const fromAudit = !!document.querySelector('.identity-audit-dialog');
      const res = E.setPlayerRealFlag(S, el.dataset.pid, false);
      if (!res.ok) { toast(res.message, 'error'); return; }
      autosave(); render();
      if (fromAudit) actions.openIdentityAudit();
      else openModal(M.playerDetailModal(S, el.dataset.pid, res.name), { size: 'xl', cls: 'player-modal' });
      toast(res.message, 'success');
    },
    openRenamePlayer(el) {
      if (!S || !el.dataset.pid) return;
      ui.renameFromAudit = !!document.querySelector('.identity-audit-dialog');
      openModal(M.renamePlayerModal(S, el.dataset.pid), { size: 'md', cls: 'rename-player-dialog' });
    },
    doRenamePlayer(el) {
      if (!S || !el.dataset.pid) return;
      const inp = document.getElementById('playerRenameInput');
      const res = E.renamePlayer(S, el.dataset.pid, inp ? inp.value : '');
      if (!res.ok) { toast(res.message, 'error'); return; }
      autosave(); render();
      closeModal(true);
      if (ui.renameFromAudit) { ui.renameFromAudit = false; actions.openIdentityAudit(); }
      else openModal(M.playerDetailModal(S, el.dataset.pid, res.name), { size: 'xl', cls: 'player-modal' });
      toast(res.message, 'success');
    },
    recomputePlayoffs() {
      if (!S) return;
      const res = S.phase === 'offseason'
        ? E.recomputeFinishedPlayoffs(S)
        : E.repairPlayoffBracket(S);
      if (!res || !res.ok) { toast((res && res.message) || '对阵校验未发现问题。', 'error'); return; }
      autosave(); render();
      actions.openIdentityAudit();
      toast(res.message || '已按 1/4 决赛胜者重算季后赛对阵。', 'success');
    },

    showSeasonSummary() {
      if (!S.seasonSummary) { toast('暂无赛季总结。', 'info'); return; }
      openModal(M.seasonSummaryModal(S), { size: 'xl', cls: 'summary-modal', patchId: (S.seasonSummary && S.seasonSummary.patchId) || null });
    },
    chooseEvent(el) { chooseEventHandler(Number(el.dataset.index)); },
    eventContinue() { eventContinueHandler(); },
    simPlayoffs() { simPlayoffsHandler(); },
    doNewSeason() { doNewSeasonHandler(); },

    // 开局年份
    setStartYear(el) {
      const y = Number(el.dataset.year);
      if (!D.YEAR_LIST.includes(y) || y === ui.startYear) return;
      ui.startYear = y;
      ui.startClub = E.getStartClubs(y)[0].id;
      if (ui.startMode === 'custom' && !D.customClubAllowed(y)) {
        ui.startMode = 'lpl';
        toast(`已切回「接手 LPL 俱乐部」：${y} 赛季次级联赛为 LDL，自建俱乐部仅支持 LSPL 时代（2014-${D.LEAGUES.secondary.lsplUntil}）。`, 'info', 4200);
      }
      render();
    },
    // 联赛名录
    registryTeam(el) { ui.registryTeam = el.dataset.team; render(); },
    registryHistory(el) { ui.registryYear = Number(el.dataset.year); render(); },

    // 直播 · 交互式 BP
    draftChoose(el) {
      const d = ui.liveData; if (!d || !d.draft) return;
      const dr = d.draft, step = dr.script[dr.step];
      if (!step || step.side !== dr.userSide) return;
      const champ = el.dataset.champ;
      if (step.phase === 'ban') applyDraftBan(champ);
      else applyDraftPick(champ);
    },
    draftSuggest() {
      const d = ui.liveData; if (!d || !d.draft) return;
      const dr = d.draft, step = dr.script[dr.step];
      if (!step || step.side !== dr.userSide) return;
      const side = step.side;
      if (step.phase === 'ban') {
        const c = E.aiDraftBan(d.series, side, dr.banned, Math.random);
        if (c) applyDraftBan(c);
      } else {
        const ctx = side === 'A' ? d.series._ctx.home : d.series._ctx.away;
        const cands = (E.draftCandidates(d.series, side, S)[step.role] || [])
          .filter((c) => !dr.used.has(c.name) && !dr.banned.has(c.name))
          .sort((a, b) => draftCandidateScore(d.series, side, b, ctx, step.role) - draftCandidateScore(d.series, side, a, ctx, step.role));
        if (cands.length) applyDraftPick(cands[0].name);
      }
    },
    draftTab(el) {
      const d = ui.liveData; if (!d || !d.draft) return;
      d.draft.tab = el.dataset.tab || 'ALL';
      renderDraftStage();
    },
    draftSkip() { draftSkipAll(); },
    // 直播
    liveSkip() { liveSkipHandler(); },
    liveContinue() { liveContinueHandler(); },
    liveGameTab(el) { liveGameTabHandler(el.dataset.idx); },
    liveCommand(el) { liveCommandHandler(el.dataset.cmd); },
    livePause() {
      const d = ui.liveData; if (!d || !S || d.finished) return;
      if (d.series.pauseUsed) { toast('本系列赛战术暂停已用完。', 'info'); return; }
      if (AU) { AU.playSfx('pause'); if (settings.ttsEnabled) AU.speak('教练组叫停比赛，打开战术暂停板。', { important: true }); }
      openModal(M.pauseTacticModal(S, d.series), { size: 'md', liveKeep: true });
    },
    pauseTacticChoice(el) {
      const d = ui.liveData; if (!d || !S || d.finished) return;
      const res = E.applyLiveCommand(d.series, d.gameIdx, 'tacticalPause', S.clubId, d.pendingEv ? d.pendingEv.min : 12, Math.random, { option: el.dataset.id, state: S });
      toast(res.message || `战术暂停：${res.option ? res.option.name : '已布置'}`, res.ok ? 'success' : 'error');
      if (!res.ok) return;
      closeModal(true);
      if (AU) AU.playSfx('command');
      const g = d.series.games[d.gameIdx];
      d.queue = g.timeline.slice();
      const idx = d.queue.indexOf(res.event);
      d.ei = idx >= 0 ? idx + 1 : d.queue.length;
      d.pendingEv = null;
      renderLiveStage(d.gameIdx);
      if (window.RiftMap) window.RiftMap.mount(document.getElementById('liveMapCanvas'), g, { colors: { A: U.TEAM_INDEX[d.series.homeId].colors.primary, B: U.TEAM_INDEX[d.series.awayId].colors.primary }, picks: g.picks });
      clearLiveTimer();
      liveTimer = setTimeout(liveStep, liveDelay(420));
    },
    openSubstitution() {
      const d = ui.liveData; if (!d || !S || d.finished) return;
      openModal(M.substitutionModal(S, d.series), { size: 'lg', liveKeep: true });
    },
    substitutePlayer(el) {
      const d = ui.liveData; if (!d || !S || d.finished) return;
      const res = E.substitutePlayer(S, d.series, el.dataset.role, el.dataset.pid, Math.random);
      toast(res.message, res.ok ? 'success' : 'error');
      if (!res.ok) return;
      closeModal(true); autosave();
      renderLiveStage(d.gameIdx);
      const g = d.series.games[d.gameIdx];
      if (g) { d.queue = g.timeline.slice(); d.ei = Math.min(d.ei, d.queue.length); }
      if (g && window.RiftMap) window.RiftMap.mount(document.getElementById('liveMapCanvas'), g, { colors: { A: U.TEAM_INDEX[d.series.homeId].colors.primary, B: U.TEAM_INDEX[d.series.awayId].colors.primary }, picks: g.picks });
    },
    toggleBpPanel() {
      const el = document.getElementById('liveBpPanel');
      if (!el) return;
      const body = el.querySelector('.v12-bp-body');
      if (body) body.style.display = body.style.display === 'none' ? '' : 'none';
    },
    openInterview() {
      const d = ui.liveData; if (!S) return;
      openModal(M.interviewModal(S, d ? d.series : null), { size: 'md', liveKeep: true });
    },
    interviewChoice(el) {
      if (!S) return;
      const res = E.applyInterview(S, el.dataset.id, Math.random);
      toast(res.message || (res.ok ? '赛后采访完成，舆论与士气已更新' : '采访暂无法安排'), res.ok ? 'success' : 'error');
      if (!res.ok) return;
      if (el.closest && el.closest('#liveInterview')) {
        const box = document.getElementById('liveInterview');
        if (box) box.innerHTML = `<div class="v12-note">采访已发布：${U.esc(res.text)}</div>`;
      } else closeModal(true);
      autosave(); render();
    },

    // 存档
    saveSlot(el) { saveSlotHandler(el.dataset.slot); },
    loadSlot(el) { loadSlotHandler(el.dataset.slot); },
    deleteSlot(el) {
      const slot = el.dataset.slot;
      openModal(M.confirmModal({
        title: '删除这个存档？', tone: 'danger', iconName: 'trash', confirmLabel: '删除存档', action: 'doDeleteSlot', data: { slot },
        body: `<p>将永久删除 <b>${U.esc(slotLabel(slot))}</b> 的存档数据，无法恢复。</p>`
      }), { size: 'md' });
    },
    doDeleteSlot(el) {
      const slot = el.dataset.slot;
      if (slot === 'auto') return;
      delete store.slots[slot]; persist();
      openSavesModal(); toast('存档已删除。', 'info');
    },
    exportSave() { exportSaveHandler(); },
    importSave() {
      const input = document.getElementById('importFile');
      if (input) { input.value = ''; input.click(); }
    },
    setLoreYear(el) {
      const yMax = Math.min((S && S.year) || D.YEAR_MAX, D.YEAR_MAX);
      const y = Number(el && el.dataset && el.dataset.year);
      if (!Number.isFinite(y)) return;
      ui.loreYear = Math.max(D.YEAR_MIN, Math.min(yMax, y));
      if (el && el.closest && el.closest('.modal-dialog')) {
        openModal(M.historyLoreModal(S, ui.loreYear, ui.loreTab || 'format'), { size: 'lg' });
      } else render();
    },
    setLoreTab(el) {
      const tab = ['format', 'playoffs', 'awards'].includes(el && el.dataset && el.dataset.tab) ? el.dataset.tab : 'format';
      ui.loreTab = tab;
      const y = Number(el && el.dataset && el.dataset.year) || ui.loreYear || Math.min((S && S.year) || D.YEAR_MAX, D.YEAR_MAX);
      ui.loreYear = y;
      if (el && el.closest && el.closest('.modal-dialog')) {
        openModal(M.historyLoreModal(S, y, tab), { size: 'lg' });
      } else render();
    },
    openFinalReport(el) {
      const yMax = Math.min((S && S.year) || D.YEAR_MAX, D.YEAR_MAX);
      const y = Math.max(D.YEAR_MIN, Math.min(Number(el && el.dataset && el.dataset.year) || (ui.loreYear || yMax), yMax));
      const tab = ['format', 'playoffs', 'awards'].includes(el && el.dataset && el.dataset.tab) ? el.dataset.tab : 'playoffs';
      ui.loreYear = y; ui.loreTab = tab;
      openModal(M.historyLoreModal(S, y, tab), { size: 'lg' });
    },
    openTrophyCeremony() {
      if (!S || !S.seasonSummary) { toast('暂无可展示的夺冠仪式。', 'info'); return; }
      if (AU && AU.playSfx) AU.playSfx('win');
      openModal(M.trophyCeremonyModal(S), { size: 'md', cls: 'v12-ceremony-modal' });
    }
  };

  /* ======================================================================
     存档弹窗与导入导出
     ====================================================================== */
  function slotLabel(key) {
    return key === 'auto' ? '自动存档' : `存档位 ${key.replace('slot', '')}`;
  }
  function openSavesModal() {
    const keys = ['auto', 'slot1', 'slot2', 'slot3'];
    const slots = keys.map((key) => {
      const rec = store.slots[key] || null;
      return {
        key, label: slotLabel(key), desc: key === 'auto' ? '每周结束后自动更新' : '手动存档位', record: rec,
        timeText: rec && rec.meta ? formatTime(rec.meta.savedAt) : ''
      };
    });
    openModal(M.savesModal(slots, !!S), { size: 'lg' });
  }
  function saveSlotHandler(slot) {
    if (!S) { toast('当前没有进行中的游戏。', 'error'); return; }
    if (ui.busy) { toast('正在结算中，请稍候再保存。', 'info'); return; }
    store.slots[slot] = makeRecord(); persist();
    openSavesModal();
    toast(`已保存到${slotLabel(slot)}。`, 'success');
  }
  function loadSlotHandler(slot) {
    const rec = store.slots[slot];
    if (!rec) { toast('该存档位为空。', 'error'); return; }
    if (loadRecord(rec)) { closeModal(true); render(); scrollTop(); }
  }
  function exportSaveHandler() {
    if (!S) { toast('当前没有可导出的进度。', 'error'); return; }
    try {
      const rec = makeRecord();
      const blob = new Blob([JSON.stringify(rec)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `rift-exec-S${S.season}-W${S.week}-${S.clubId}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      toast('存档文件已导出。', 'success');
    } catch (e) { toast('导出失败：' + e.message, 'error'); }
  }
  // 自建队队标上传：读取图片 → 256px 等比压缩 → dataURL 存入 ui.customTeam.logo
  function handleLogoFile(file) {
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp|svg\+xml)$/i.test(file.type)) { toast('仅支持 PNG / JPG / WebP / SVG 图片', 'error'); return; }
    if (file.size > 6 * 1024 * 1024) { toast('图片过大（超过 6MB），请压缩后再上传', 'error'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const SZ = 256;
          const iw = img.naturalWidth || img.width || 0;
          const ih = img.naturalHeight || img.height || 0;
          if (!iw || !ih) { toast('图片解析失败（SVG 建议导出 PNG 后上传）', 'error'); return; }
          const canvas = document.createElement('canvas');
          canvas.width = SZ; canvas.height = SZ;
          const ctx = canvas.getContext('2d');
          const scale = Math.min(SZ / iw, SZ / ih);
          const w = Math.max(1, Math.round(iw * scale));
          const h = Math.max(1, Math.round(ih * scale));
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, Math.round((SZ - w) / 2), Math.round((SZ - h) / 2), w, h);
          const url = canvas.toDataURL('image/png');
          if (!url || url.length > 400000) { toast('图片压缩后仍过大，请换一张更简洁的图', 'error'); return; }
          ui.customTeam.logo = url;
          render();
          toast('队标已上传，将随存档一起保存', 'success');
        } catch (err) {
          console.error(err);
          toast('队标处理失败：' + (err && err.message ? err.message : '未知错误'), 'error');
        }
      };
      img.onerror = () => toast('图片解析失败，请换一张图', 'error');
      img.src = reader.result;
    };
    reader.onerror = () => toast('读取文件失败', 'error');
    reader.readAsDataURL(file);
  }
  function importFileHandler(file) {
    if (!file) return;
    const reader = new FileReader();    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        const st = data && data.state ? data.state : data;
        if (!validateState(st)) { toast('导入失败：文件不是有效的存档。', 'error', 3600); return; }
        S = normalizeState(st);
        registerAllTeams();
        E.activateLeague(S);
        try { E.ensureLineup(S); } catch (e) { console.warn(e); }
        resetUiForNewGame(); closeModal(true); render(); window.scrollTo(0, 0);
        autosave(); render();
        toast('存档导入成功，已载入当前进度。', 'success', 3200);
      } catch (e) { toast('导入失败：文件格式错误。', 'error'); }
    };
    reader.onerror = () => toast('读取文件失败。', 'error');
    reader.readAsText(file);
  }

  /* ======================================================================
     事件绑定
     ====================================================================== */
  document.addEventListener('keydown', (e) => {
    if (S || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const ae = document.activeElement;
    if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return;
    if (document.querySelector('.modal-overlay')) return;
    if (!document.querySelector('.court-stage')) return;
    const clubs = E.getStartClubs(ui.startYear);
    if (!clubs.length) return;
    e.preventDefault();
    let i = clubs.findIndex((t) => t.id === ui.startClub);
    if (i < 0) i = 0;
    i = (i + (e.key === 'ArrowRight' ? 1 : -1) + clubs.length) % clubs.length;
    ui.startClub = clubs[i].id;
    render();
  });

  // 设置控制台：右侧滚动时同步高亮左侧分类
  document.addEventListener('scroll', (e) => {
    const main = e.target;
    if (!main || !main.classList || !main.classList.contains('sc-main')) return;
    const sections = Array.from(main.querySelectorAll('.sc-section'));
    let active = sections[0];
    sections.forEach((sec) => { if (sec.offsetTop - main.offsetTop - 28 <= main.scrollTop) active = sec; });
    if (!active) return;
    modalRoot.querySelectorAll('.sc-nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.target === active.id);
    });
  }, true);

  document.addEventListener('click', (e) => {
    const actionEl = e.target.closest('[data-action]');
    if (!actionEl || actionEl.disabled) return;
    const action = actionEl.dataset.action;
    const fn = actions[action];
    if (!fn) return;
    // 避免点击行内按钮时触发父级 data-action（如积分榜行）
    e.preventDefault();
    try { fn(actionEl); } catch (err) { console.error(err); toast('操作出现异常：' + (err && err.message ? err.message : '未知错误'), 'error', 3600); }
  });

  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset && t.dataset.setting && t.type === 'range') {
      const key = t.dataset.setting;
      if (key in settings) {
        document.querySelectorAll(`[data-set-val="${key}"]`).forEach((el) => { el.textContent = formatSettingLabel(key, settingValueFromInput(t)); });
      }
      return;
    }
    const field = t.dataset && t.dataset.field;
    if (!field) return;
    if (field === 'negIntensity') {
      if (!ui.negotiation) ui.negotiation = {};
      ui.negotiation.intensity = Number(t.value) || 100;
      const row = t.closest('.v12-slider-row');
      if (row) { const b = row.querySelector('b'); if (b) b.textContent = '×' + (ui.negotiation.intensity / 100).toFixed(2); }
      return;
    }
    if (field === 'managerName') { ui.managerName = t.value; refreshStartPreview(); return; }
    if (field && field.indexOf('custom') === 0) {
      const map = { customName: 'name', customCode: 'code', customEn: 'en', customGlyph: 'glyph' };
      if (map[field]) ui.customTeam[map[field]] = t.value;
      refreshStartPreview();
      return;
    }
    if (field === 'marketSearch') {
      ui.marketSearch = t.value; ui.marketPage = 1; ui.focusId = 'marketSearch';
      if (ui.view === 'transfer') render();
    }
  });
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset && t.dataset.field === 'negIntensity' && ui.negotiation && S) {
      ui.negotiation.intensity = Number(t.value) || 100;
      openModal(M.sponsorNegotiationModal(S, ui.negotiation.brandId, ui.negotiation), { size: 'xl', cls: 'v12-neg-modal' });
      return;
    }
    if (t.dataset && t.dataset.loreYear != null && actions.setLoreYear) {
      actions.setLoreYear({ dataset: { year: String(t.value) }, closest: () => null });
      return;
    }
    if (t.dataset && t.dataset.simField && ui.simLab) {
      const k = t.dataset.simField;
      if (k === 'oppId') ui.simLab.oppId = t.value;
      else if (k === 'bestOf') ui.simLab.bestOf = Number(t.value) || 3;
      else if (k === 'n') ui.simLab.n = Number(t.value) || 2000;
      ui.simLab.focusStyleId = null;
      runSimLabAsync();
      return;
    }
    if (t.id === 'importFile') { importFileHandler(t.files && t.files[0]); return; }
    if (t.id === 'logoFile') { handleLogoFile(t.files && t.files[0]); return; }
    if (t.dataset && t.dataset.voiceSlot) {
      const f = t.files && t.files[0];
      if (f) handleVoiceFileUpload(t.dataset.voiceSlot, f);
      t.value = '';
      return;
    }
    if (t.dataset && t.dataset.setting) {
      const key = t.dataset.setting;
      if (key in settings) {
        settings[key] = settingValueFromInput(t);
        applySettings();
        document.querySelectorAll(`[data-setting="${key}"]`).forEach((el) => {
          const sw = el.closest('.set-switch');
          if (!sw) return;
          sw.classList.toggle('on', !!el.checked);
          const st = sw.querySelector('.set-switch-state');
          if (st) st.textContent = el.checked ? 'ON' : 'OFF';
        });
        document.querySelectorAll(`[data-set-val="${key}"]`).forEach((el) => { el.textContent = formatSettingLabel(key, settings[key]); });
        if (key === 'sfxEnabled' && settings.sfxEnabled && AU) { AU.unlock(); AU.playSfx('ui'); }
        if (t.type !== 'range') toast('设置已保存。', 'info', 1500);
      }
      return;
    }
    const field = t.dataset && t.dataset.field;
    if (!field) return;
    if (field === 'customCity') { ui.customTeam.city = t.value; refreshStartPreview(); return; }
    if (field.indexOf('custom') === 0) { refreshStartPreview(); return; }
    if (field === 'marketSort') { ui.marketSort = t.value; ui.marketPage = 1; render(); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (ui.modalOpts && !ui.modalOpts.locked) closeModal();
      else if (ui.navOpen) { ui.navOpen = false; document.querySelector('.game-shell')?.classList.remove('nav-open'); }
    }
  });

  /* ======================================================================
     启动
     ====================================================================== */
  function init() {
    loadStore();
    loadSettings();
    if (AU) {
      AU.bindAutoUnlock(document);
      AU.refreshClips();
      AU.listVoices();
      AU.setVoicesChangedCallback(() => { if (document.getElementById('ttsVoiceSelect')) refreshTtsVoiceSelect(); });
    }
    render();
  }
  // 调试/测试钩子：只读访问当前存档状态（供自动化测试注入场景，不影响正常运行）
  window.RiftDebug = { getState: () => S, ui: ui, render: () => render(), openModal: openModal, openLiveMatch: openLiveMatch, renderLiveStage: renderLiveStage, playLiveGame: playLiveGame };
  init();
})();
