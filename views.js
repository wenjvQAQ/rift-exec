/* ==========================================================================
   RIFT EXEC · 峡谷操盘手 — 页面视图
   ========================================================================== */
(function (global) {
  'use strict';

  const D = global.RD;
  const E = global.RiftEngine;
  const U = global.UI;
  const { esc, fmt, signed, icon, crest, crestBox, avatar, roleBadge, roleCell, ovrBadge, bar, pips, formDots, formMeta, emptyState } = U;

  const VIEW_META = {
    dashboard: { title: '俱乐部总览', en: 'COMMAND CENTER' },
    roster: { title: '阵容管理', en: 'ROSTER & CONTRACTS' },
    transfer: { title: '转会市场', en: 'TRANSFER MARKET' },
    tactics: { title: '训练与战术', en: 'TRAINING & TACTICS' },
    schedule: { title: '赛程与比赛', en: 'SCHEDULE' },
    intl: { title: '国际赛事', en: 'FST · MSI · WORLDS' },
    standings: { title: '积分榜与季后赛', en: 'STANDINGS' },
    finance: { title: '财务与设施', en: 'FINANCE & FACILITIES' },
    operations: { title: '俱乐部运营', en: 'CLUB OPERATIONS' },
    academy: { title: '青训体系', en: 'YOUTH ACADEMY' },
    registry: { title: '联赛名录', en: 'LEAGUE REGISTRY' },
    objectives: { title: '赛季目标', en: 'SEASON OBJECTIVES' },
    honors: { title: '荣誉室', en: 'TROPHY ROOM' },
    analytics: { title: '数据中心', en: 'REVIEW LAB · v1.2.4' }
  };

  const ATTR_ORDER = ['mech', 'lane', 'fight', 'macro', 'consistency', 'leadership'];

  /* ======================================================================
     通用辅助
     ====================================================================== */
  function seasonWeeks(S) {
    return E.getSeasonWeeks ? E.getSeasonWeeks(S) : ((S.schedule && S.schedule.length) || D.SEASON_WEEKS);
  }

  function phaseLabel(S) {
    if (S.intlLive) return `${S.intlLive.label} · 进行中`;
    if (S.phase === 'regular') return `常规赛 · 第 ${S.week} / ${seasonWeeks(S)} 周`;
    if (S.phase === 'playoffs') {
      const round = S.playoffs && S.playoffs.rounds[S.playoffs.round];
      return `季后赛 · ${round ? round.name : '收官'}`;
    }
    return `休赛期 · 第 ${S.season} 赛季结束`;
  }

  function getUserStanding(S) {
    return E.getStandings(S).find((x) => x.teamId === S.clubId) || { rank: 12, wins: 0, losses: 0, gameDiff: 0, recent: [] };
  }

  function userNextPlayoffSeries(S, roundIdx) {
    if (!S.playoffs) return null;
    return E.getUserPlayoffSeries(S, roundIdx == null ? S.playoffs.round : roundIdx);
  }

  function userStillAlive(S) {
    if (!S.playoffs || S.phase === 'offseason') return false;
    const user = S.clubId;
    if (!S.playoffs.seeds || !S.playoffs.seeds.includes(user)) return false;
    for (const round of S.playoffs.rounds) {
      for (const s of round.series) {
        if (s.played && (s.homeId === user || s.awayId === user) && s.winnerId !== user) return false;
      }
    }
    return true;
  }

  function ctaInfo(S, busy) {
    if (busy) return { label: '结算中…', icon: 'clock', busy: true };
    if (S.intlLive) {
      const nx = E.getNextIntlUserMatch(S);
      return { label: nx ? '国际赛 · 出战下一场' : '国际赛 · 推进赛程', icon: 'shield' };
    }
    if (S.phase === 'offseason') return { label: '开启新赛季', icon: 'refresh' };
    if (S.phase === 'playoffs') {
      const round = S.playoffs.rounds[S.playoffs.round];
      const ps = userNextPlayoffSeries(S);
      if (ps && !ps.played) return { label: `${round ? round.name : '季后赛'} · 开始比赛`, icon: 'play' };
      if (userStillAlive(S)) return { label: `推进${round ? round.name : '季后赛'}`, icon: 'play' };
      return { label: '模拟季后赛', icon: 'play' };
    }
    const nextM = E.getNextMatch(S);
    if (!nextM) return { label: `第${S.week}周 · 轮空休整`, icon: 'clock' };
    return { label: `第${S.week}周 · 开始比赛`, icon: 'play' };
  }

  function seriesTotal(series) {
    const k = E.seriesKills(series);
    return { homeKills: k.homeK, awayKills: k.awayK };
  }

  // 用户视角的胜率
  function previewForUser(S, homeId, awayId, bestOf, opts) {
    const preview = E.getMatchPreview(S, homeId, awayId, bestOf || 3, opts || {});
    const userHome = homeId === S.clubId;
    return {
      preview, userHome,
      ctxUser: userHome ? preview.ctxA : preview.ctxB,
      ctxOpp: userHome ? preview.ctxB : preview.ctxA,
      prob: userHome ? preview.pSeries : preview.pSeriesB,
      gameProb: userHome ? preview.pGame : 1 - preview.pGame
    };
  }

  function formChip(v) {
    const fm = formMeta(v);
    return `<span class="form-chip f-${fm.cls}">${fm.arrow} ${fm.label}</span>`;
  }

  function valTone(v) { return U.toneOf(v, 70, 45); }

  /* ======================================================================
     开始界面
     ====================================================================== */
  function startScreen(model) {
    const { mode, selected, managerName, saveInfo, custom, customPreview,
      year, yearList, yearTeams, eraLabel, difficulty } = model;
    const startYear = year || D.DEFAULT_START_YEAR;
    const clubs = yearTeams || D.TEAMS;
    const years = yearList || D.YEAR_LIST;
    const era = eraLabel || D.eraLabel(startYear);
    const isCustom = mode === 'custom';
    const customLocked = isCustom || !D.customClubAllowed(startYear);
    const t = isCustom ? customPreview : selected;
    const codeOf = (x) => x.code || x.id;
    const CITY_CN = { Shanghai: '上海', Beijing: '北京', Chengdu: '成都', "Xi'an": '西安', Wuhan: '武汉', Hangzhou: '杭州', Chongqing: '重庆', Nanjing: '南京', Suzhou: '苏州', Shenzhen: '深圳', Guangzhou: '广州' };
    const cityOf = (x) => CITY_CN[x.city] || x.city || '';
    const basePower = Number(t.baseOvr || 0).toFixed(1);
    const league = D.leagueForYear(isCustom ? 'secondary' : 'lpl', startYear);

    const sortedPower = clubs.slice().sort((a, b) => Number(b.baseOvr || 0) - Number(a.baseOvr || 0));
    const cards = clubs.map((team) => {
      const sel = team.id === selected.id;
      return `<div class="club-card rail-item ${sel ? 'selected' : ''}" data-action="selectClub" data-club="${team.id}" style="--tc:${team.colors.primary}" title="${esc(team.name)} · ${esc(team.city)}">
        <button class="rail-pick" data-action="selectClub" data-club="${team.id}" aria-pressed="${sel}" aria-label="${esc(team.name)}">
          <span class="rail-crest">${crestBox(team.id, 38)}</span>
          <span class="cc-name"><strong>${esc(codeOf(team))}</strong><small>${esc(cityOf(team))}</small></span>
        </button>
        <button class="cc-detail" data-action="clubDetail" data-club="${team.id}" title="查看 ${esc(team.name)} 俱乐部详情" aria-label="查看 ${esc(team.name)} 详情">i</button>
      </div>`;
    }).join('');

    const lsplNote = `LSPL 于 2014 年设立、2017 赛季后由 LDL 接替，自建俱乐部仅支持 LSPL 时代（2014-${D.LEAGUES.secondary.lsplUntil} 赛季）开局。`;
    const modeCards = D.GAME_MODES.map((m) => {
      const on = m.id === mode;
      const locked = m.id === 'custom' && !D.customClubAllowed(startYear);
      const descTxt = m.id === 'custom' ? m.desc.replace('发展联赛', D.leagueForYear('secondary', startYear).name) : `从 ${startYear} 赛季真实的 ${clubs.length} 支 LPL 参赛俱乐部中选择一家接手，替换原经理，立刻面对冠军与董事会的双重压力。`;
      return `<button class="mode-card ${on ? 'on' : ''} ${locked ? 'locked' : ''}" data-action="setStartMode" data-mode="${m.id}" aria-pressed="${on}" ${locked ? 'title="' + esc(lsplNote) + '"' : ''}>
        <span class="mc-glyph">${m.glyph}</span>
        <span class="mc-body"><span class="mc-kicker">${esc(m.en)}</span><strong>${esc(m.name)}</strong><small>${locked ? `仅 LSPL 时代（2014-${D.LEAGUES.secondary.lsplUntil}）可用` : esc(m.tag)}</small><span class="mc-desc">${esc(descTxt)}</span></span>
        <span class="mc-check">${on ? icon('check', 16) : ''}</span>
      </button>`;
    }).join('');

    const colorSwatches = D.CUSTOM_TEAM.colors.map((c, i) => `<button class="swatch ${Number(custom.colorIndex) === i ? 'on' : ''}" data-action="setCustomColor" data-index="${i}" style="--sw:${c.primary}" title="${esc(c.name)}" aria-label="${esc(c.name)}">${Number(custom.colorIndex) === i ? icon('check', 14) : ''}</button>`).join('');
    const budgetCards = D.CUSTOM_TEAM.budgets.map((b) => `<button class="budget-card ${custom.budget === b.id ? 'on' : ''}" data-action="setCustomBudget" data-id="${b.id}" aria-pressed="${custom.budget === b.id}">
      <strong>${esc(b.name)}</strong><small>${esc(b.desc)}</small>
    </button>`).join('');
    const cityOptions = D.CUSTOM_TEAM.cities.map((c) => `<option value="${esc(c)}" ${custom.city === c ? 'selected' : ''}>${esc(c)}</option>`).join('');

    const createForm = `<div class="create-wrap">
      <div class="create-form">
        <div class="cf-row two">
          <label class="cf-field"><span>俱乐部名称 <i>*</i></span><input data-field="customName" maxlength="8" autocomplete="off" placeholder="例：破晓先锋" value="${esc(custom.name || '')}" /></label>
          <label class="cf-field"><span>联盟简称</span><input data-field="customCode" maxlength="4" autocomplete="off" placeholder="例：DBV" value="${esc(custom.code || '')}" /></label>
        </div>
        <div class="cf-row two">
          <label class="cf-field"><span>英文队名</span><input data-field="customEn" maxlength="24" autocomplete="off" placeholder="DAYBREAK VANGUARDS" value="${esc(custom.en || '')}" /></label>
          <label class="cf-field"><span>所在城市</span><select data-field="customCity">${cityOptions}</select></label>
        </div>
        <div class="cf-row two">
          <label class="cf-field"><span>队徽文字</span><input data-field="customGlyph" maxlength="1" autocomplete="off" placeholder="单字，如：晓" value="${esc(custom.glyph || '')}" /></label>
          <div class="cf-field"><span>主色调</span><div class="swatches">${colorSwatches}</div></div>
        </div>
        <div class="cf-row">
          <div class="cf-field"><span>队标 <i class="muted">（可选：上传自定义图片）</i></span>
            <div class="logo-editor">
              <span class="le-crest">${crest(customPreview.id, 60)}</span>
              <div class="le-actions">
                <div class="le-btns">
                  <button class="btn ghost sm" data-action="setCustomLogo">${icon('upload', 15)} 上传图片</button>
                  ${custom.logo ? `<button class="btn ghost sm" data-action="clearCustomLogo">${icon('refresh', 15)} 恢复默认盾徽</button>` : ''}
                </div>
                <small>支持 PNG / JPG / WebP / SVG，自动压缩至 256px 并随存档保存；不上传则使用主色调字母盾徽。</small>
              </div>
            </div>
          </div>
        </div>
        <div class="cf-block"><span class="cf-label">启动预算与阵容底子</span><div class="budget-grid">${budgetCards}</div></div>
      </div>
      <aside class="create-preview" style="--tc:${customPreview.colors.primary}">
        <span class="kicker">YOUR CLUB</span>
        <div class="cp-crest">${crest(customPreview.id, 96)}</div>
        <strong>${esc(customPreview.name)}</strong>
        <small>${esc(customPreview.code)} · ${esc(customPreview.en)}</small>
        <div class="cp-facts">
          <span>${icon('shield', 14)} ${esc(league.fullName)}</span>
          <span>${icon('wallet', 14)} 启动资金 <b>${fmt(customPreview.cash)} 万</b></span>
          <span>${icon('trend', 14)} 纸面战力 <b>${basePower}</b></span>
          <span>${icon('target', 14)} 目标 <b>${D.TARGET_FINISH_LABELS[customPreview.targetFinish]}</b></span>
        </div>
        <p class="cp-note">${esc(D.GAME_MODES[0].lead)}</p>
        <div class="cp-path"><span>次级联赛</span>${icon('chevronRight', 14)}<span>青训与引援</span>${icon('chevronRight', 14)}<span class="gold-text">冲击 LPL</span></div>
      </aside>
    </div>`;

    const selIndex = Math.max(0, clubs.findIndex((x) => x.id === selected.id));
    const selRank = Math.max(1, sortedPower.findIndex((x) => x.id === t.id) + 1);
    const pct = Math.max(0, Math.min(100, Number(t.baseOvr || 0)));
    const founded = t.foundedYear ? `${t.foundedYear} 建队` : '';
    const metaBits = [codeOf(t), cityOf(t), founded].filter(Boolean).map((x) => esc(x)).join(' · ');
    const lplPicker = `<div class="club-picker club-court">
      <div class="picker-head">
        <div><span class="kicker">CHOOSE YOUR CLUB · EPIC ROSTER</span><h2>选择接手的 LPL 俱乐部</h2></div>
        <span class="picker-hint">${startYear} 赛季名录 · ${clubs.length} 支俱乐部</span>
      </div>
      <div class="court-stage" style="--tc:${t.colors.primary};--tc2:${t.colors.secondary || '#0b1424'};--pct:${pct}">
        <div class="court-aura"></div>
        <div class="court-watermark" aria-hidden="true">${crest(t.id, 340)}</div>
        <div class="court-top">
          <span class="court-index"><i>FRANCHISE</i><b>${String(selIndex + 1).padStart(2, '0')}</b><em>/ ${String(clubs.length).padStart(2, '0')}</em></span>
          <div class="court-nav">
            <button class="court-arrow" data-action="cycleClub" data-dir="-1" aria-label="上一支俱乐部">${icon('chevronLeft', 16)}</button>
            <button class="court-arrow" data-action="cycleClub" data-dir="1" aria-label="下一支俱乐部">${icon('chevronRight', 16)}</button>
          </div>
        </div>
        <div class="court-main">
          <div class="court-crest">${crestBox(t.id, 96)}</div>
          <div class="court-title">
            <span class="court-en">${esc(t.en || t.name)}</span>
            <strong class="court-name">${esc(t.name)}</strong>
            <span class="court-meta">${metaBits}</span>
            <p class="court-motto"><i class="court-quote-mark">“</i>${esc(t.motto || '为荣耀而战')}</p>
          </div>
          <div class="court-power">
            <div class="power-ring" style="--p:${pct}">
              <div class="power-ring-in"><b>${Number(t.baseOvr || 0).toFixed(1)}</b><span>纸面战力</span></div>
            </div>
            <span class="court-rank">联赛第 <b>${selRank}</b></span>
          </div>
        </div>
        <div class="court-facts">
          <div><span>赛季目标</span><b>${esc(D.TARGET_FINISH_LABELS[t.targetFinish] || '—')}</b></div>
          <div><span>启动预算</span><b>${fmt(t.cash)} 万</b></div>
          <div><span>阵容核心</span><b>${esc((D.ROLE_META[t.starRole] || {}).name || '—')}</b></div>
          <div><span>粉丝基数</span><b>${esc(t.fanbase != null ? t.fanbase : '—')}</b></div>
        </div>
        <p class="court-desc">${esc(t.desc || '')}</p>
        <div class="court-actions">
          <button class="btn ghost sm" data-action="clubDetail">${icon('search', 13)} 查看俱乐部档案</button>
          <span class="court-tip">${icon('info', 13)} 已选中 · 填写经理姓名后即可正式上任</span>
        </div>
      </div>
      <div class="club-grid crest-rail-wrap"><div class="crest-rail">${cards}</div></div>
    </div>`;

    const collage = isCustom ? 'assets/start/lpl-epic-create.webp' : 'assets/start/lpl-epic-select.webp';
    return `<div class="start-screen ${isCustom ? 'epic-create' : 'epic-select'}">
      <div class="start-bg" aria-hidden="true">
        <div class="sb-photo" style="background-image:url('${collage}')"></div>
        <div class="sb-veil"></div>
        <div class="sb-glow"></div>
        <div class="sb-grid"></div>
        <div class="sb-frame"><i></i><i></i><i></i><i></i></div>
        <div class="sb-ticker"><span>LPL 2013 — 2026</span><i></i><span>REAL LEGENDS · 225 OFFICIAL PORTRAITS</span><i></i><span>RIFT EXEC</span></div>
      </div>
      <header class="start-top">
        <div class="brand">
          <span class="brand-mark">RE</span>
          <span class="brand-text"><strong>峡谷操盘手</strong><small>RIFT EXEC · 2026</small></span>
        </div>
        <div class="start-top-right">
          <span class="season-pill"><i></i> ${isCustom ? league.name + ' CREATE-A-CLUB' : 'LPL CLUB MANAGER'} · ${startYear} 赛季</span>
          <button class="btn ghost sm start-theme" data-action="toggleUiTheme" title="切换明亮 / 深色主题" aria-label="切换明亮 / 深色主题">${icon('star', 15)} <span>${document.body.classList.contains('theme-dark') ? '明亮' : '深色'}</span></button>
          <button class="btn ghost sm" data-action="openSettings">${icon('settings', 15)} 设置</button>
          <button class="btn ghost sm" data-action="openPatch125Notes">${icon('star', 15)} 1.2.5 更新公告<i class="pn-new-dot">NEW</i></button>
          <button class="btn ghost sm" data-action="openHelp">${icon('book', 15)} 玩法说明</button>
          <button class="btn ghost sm" data-action="openSaves">${icon('save', 15)} 存档管理</button>
        </div>
      </header>

      <main class="start-main">
        <section class="hero">
          <div class="eyebrow"><span class="eyebrow-line"></span> FROM SCOUTING TO THE SUMMONER'S CUP</div>
          <h1>${isCustom ? '白手起家，<br>把名字写进<span class="gold-text">顶级联赛</span>。' : '执掌战队，<br>把名字刻上<span class="gold-text">召唤师杯</span>。'}</h1>
          <p class="hero-lead">${isCustom ? '从命名、选色到搭建青训梯队，一切由你决定。带领自建俱乐部从次级联赛起步，一路打上 LPL。' : '从更衣室到转会窗，从战术板到董事会——签下谁、练什么、怎么打，每一个决定都会写进赛季的最终排名。'}</p>

          <div class="hero-board" style="--tc:${t.colors.primary}">
            <div class="hb-ring r1"></div><div class="hb-ring r2"></div>
            <svg class="hb-lines" viewBox="0 0 420 270" aria-hidden="true">
              <line x1="210" y1="124" x2="210" y2="28"/><line x1="210" y1="124" x2="42" y2="96"/>
              <line x1="210" y1="124" x2="92" y2="224"/><line x1="210" y1="124" x2="328" y2="224"/>
              <line x1="210" y1="124" x2="378" y2="96"/>
              <circle cx="210" cy="28" r="3"/><circle cx="42" cy="96" r="3"/><circle cx="92" cy="224" r="3"/>
              <circle cx="328" cy="224" r="3"/><circle cx="378" cy="96" r="3"/>
            </svg>
            <div class="hb-center">
              ${crest(t.id, 88)}
              <span class="hb-code">${codeOf(t)}</span>
            </div>
            <div class="hb-node n-top"><b>TOP</b><span>上单</span></div>
            <div class="hb-node n-jgl"><b>JGL</b><span>打野</span></div>
            <div class="hb-node n-mid"><b>MID</b><span>中单</span></div>
            <div class="hb-node n-adc"><b>ADC</b><span>射手</span></div>
            <div class="hb-node n-sup"><b>SUP</b><span>辅助</span></div>
            <div class="hb-caption"><span>STARTING FIVE</span><i></i><span>${esc(t.motto)}</span></div>
          </div>

          <div class="selected-summary" style="--tc:${t.colors.primary}">
            <div class="ss-head">
              ${crestBox(t.id, 46)}
              <div class="ss-title"><strong>${esc(t.name)}</strong><span>${esc(t.code || t.id)} · ${esc(t.city)}</span></div>
              <div class="ss-power"><b>${basePower}</b><span>纸面战力</span></div>
            </div>
            <p class="ss-desc">${esc(t.desc)}</p>
            <div class="ss-facts">
              <span>${icon('shield', 14)} <b>${esc(league.fullName)}</b></span>
              <span>${icon('target', 14)} <b>${D.TARGET_FINISH_LABELS[t.targetFinish]}</b></span>
              <span>${icon('wallet', 14)} 预算 <b>${fmt(t.cash)} 万</b></span>
              <span>${icon('star', 14)} 核心 <b>${D.ROLE_META[t.starRole].name}</b></span>
            </div>
          </div>

          <div class="difficulty-picker">
            <span class="filter-label">难度</span>
            ${(D.DIFFICULTIES || []).map((d) => `<button class="fchip ${(difficulty || 'normal') === d.id ? 'active' : ''}" data-action="setStartDifficulty" data-diff="${d.id}" title="${esc(d.desc)}">${esc(d.name)}</button>`).join('')}
            <small>${esc(((D.DIFFICULTIES || []).find((d) => (difficulty || 'normal') === d.id) || {}).desc || '')}</small>
          </div>

          ${saveInfo ? `<button class="continue-card" data-action="continueGame">
            <span class="cont-ico">${icon('play', 20)}</span>
            <span class="cont-body"><small>继续征程 · 自动存档</small><strong>${esc(saveInfo.clubName)} · 第 ${saveInfo.season} 赛季${saveInfo.phase === 'offseason' ? ' 休赛期' : saveInfo.phase === 'playoffs' ? ' 季后赛' : ` 第 ${saveInfo.week} 周`}</strong></span>
            <span class="cont-meta">${esc(saveInfo.managerName || '')} ${icon('chevronRight', 18)}</span>
          </button>` : ''}
        </section>

        <section class="start-setup">
          <div class="setup-head">
            <span class="kicker">CHOOSE YOUR PATH</span>
            <h2>两种开局，一套经营体系</h2>
            <p>无论自建新军还是接手豪门，赛程、比赛、转会、青训与赛季目标的操作与数据展示完全一致。</p>
          </div>
          <div class="year-picker">
            <div class="yp-head"><span class="kicker">SELECT START YEAR</span><strong>起始年份</strong><span class="yp-era">${esc(era)}</span></div>
            <div class="yp-list">${years.map((y) => `<button class="year-chip ${y === startYear ? 'on' : ''}" data-action="setStartYear" data-year="${y}" aria-pressed="${y === startYear}">${y}</button>`).join('')}</div>
            <p class="yp-note">${startYear} 赛季名录 · ${clubs.length} 支俱乐部。俱乐部名称、球员名单与阵容按年份生成，赛季推进后自动演化。${D.customClubAllowed(startYear) ? '' : ` ${esc(`自 ${D.LEAGUES.secondary.lsplUntil + 1} 赛季起次级联赛更名 LDL，自建俱乐部仅支持 LSPL 时代（2014-${D.LEAGUES.secondary.lsplUntil}）开局。`)}`}</p>
          </div>
          <div class="mode-switch">${modeCards}</div>

          ${isCustom ? createForm : lplPicker}

          <div class="start-footer">
            <label class="name-field">
              <span>经理姓名</span>
              <div class="nf-input">${icon('user', 16)}<input id="managerName" data-field="managerName" maxlength="12" autocomplete="off" placeholder="输入你的名字" value="${esc(managerName)}" /></div>
            </label>
            <button class="btn primary xl" data-action="startGame">${icon('shield', 18)} ${isCustom ? '创建俱乐部并开赛' : '正式上任'} ${icon('chevronRight', 18)}</button>
          </div>
          <p class="start-tip">${icon('info', 14)} 建议先阅读「玩法说明」；两种模式均可在「青训体系」中自主建设梯队、培养并提拔年轻选手。进度自动保存在本地。</p>
        </section>
      </main>
      <footer class="start-foot">
        <span>RIFT EXEC · 非官方球迷向模拟游戏</span>
        <span class="start-credit">背景群像由 LPL 官网公开选手定妆照离线拼贴合成 · 俱乐部与选手名称保留原始名称</span>
      </footer>
    </div>`;
  }

  /* ======================================================================
     游戏壳层：侧栏 + 顶栏
     ====================================================================== */
  function sidebar(S, ui) {
    const team = U.TEAM_INDEX[S.clubId];
    const mood = E.getBoardMood(S.boardConfidence);
    const syn = E.getSynergy(S, S.clubId);
    const win = E.getTransferWindow(S);
    const expiring = E.getUserRoster(S).filter((p) => p.contractYears <= 1).length;
    const navMap = {
      dashboard: { label: '总览', icon: 'dashboard' },
      analytics: { label: '数据中心', icon: 'trend', badge: (E.getReviewArchive ? E.getReviewArchive(S).length : 0) ? 'v1.2.4' : null, badgeCls: 'open' },
      objectives: { label: '赛季目标', icon: 'target', badge: S.phase === 'offseason' ? '待总结' : null, badgeCls: 'gold' },
      roster: { label: '阵容管理', icon: 'roster', badge: expiring ? `${expiring} 合同年` : null, badgeCls: 'warn' },
      transfer: { label: '转会市场', icon: 'transfer', badge: win.open ? '窗口开放' : null, badgeCls: 'open' },
      tactics: { label: '训练与战术', icon: 'tactics' },
      academy: { label: '青训体系', icon: 'star', badge: (S.youthSquad || []).filter((p) => p.ready).length ? `${(S.youthSquad || []).filter((p) => p.ready).length} 可提拔` : null, badgeCls: 'gold' },
      schedule: { label: '赛程与比赛', icon: 'calendar' },
      intl: { label: '国际赛事', icon: 'shield', badge: S.intlLive ? '进行中' : ((S.intlArchive || []).length ? '史册' : null), badgeCls: S.intlLive ? 'open' : 'gold' },
      standings: { label: '积分榜', icon: 'standings' },
      honors: { label: '荣誉室', icon: 'medal', badge: (S.honors || []).length ? `${(S.honors || []).length} 冠` : null, badgeCls: 'gold' },
      registry: { label: '联赛名录', icon: 'book' },
      finance: { label: '财务与设施', icon: 'finance' },
      operations: { label: '俱乐部运营', icon: 'briefcase', badge: (S.operations && S.operations.demand) ? '诉求' : null, badgeCls: 'gold' }
    };
    const navGroups = [
      { label: '指挥中枢', en: 'COMMAND', ids: ['dashboard', 'analytics', 'objectives'] },
      { label: '队伍经营', en: 'SQUAD', ids: ['roster', 'transfer', 'tactics', 'academy'] },
      { label: '赛程与荣誉', en: 'SEASON', ids: ['schedule', 'intl', 'standings', 'honors', 'registry'] },
      { label: '俱乐部', en: 'CLUB', ids: ['finance', 'operations'] }
    ];
    const league = D.leagueForYear(S.leagueTier || 'lpl', S.year);
    return `<aside class="sidebar" id="sidebar" style="--tc:${team.colors.primary}">
      <div class="side-brand">
        <span class="brand-mark">RE</span>
        <span class="brand-text"><strong>峡谷操盘手</strong><small>RIFT EXEC · COMMAND DECK</small></span>
        <button class="icon-btn side-close" data-action="toggleSidebar" aria-label="关闭菜单">${icon('close', 18)}</button>
      </div>
      <div class="side-club">
        ${crest(team.id, 44)}
        <div class="sc-info"><strong>${esc(team.name)}</strong><span>${team.code || team.id} · ${S.year || ''} 赛季</span></div>
      </div>
      <div class="league-strip"><span class="lg-dot" style="--lc:${league.color}"></span>${esc(league.fullName)}<small>${esc(league.tierName)}</small></div>
      <nav class="side-nav" aria-label="主导航">
        ${navGroups.map((g) => `<div class="sn-group">
          <div class="sn-label"><span>${g.label}</span><small>${g.en}</small></div>
          ${g.ids.map((id) => {
            const n = navMap[id];
            return `<button class="nav-item ${ui.view === id ? 'active' : ''}" data-action="nav" data-view="${id}">
              <span class="ni-icon">${icon(n.icon, 18)}</span>
              <span class="ni-label">${n.label}</span>
              ${n.badge ? `<span class="ni-badge ${n.badgeCls || ''}">${n.badge}</span>` : ''}
            </button>`;
          }).join('')}
        </div>`).join('')}
      </nav>
      <div class="side-status">
        <div class="ss-row"><span>董事会信心</span><b>${Math.round(S.boardConfidence)}% · ${mood.label}</b></div>
        ${bar(S.boardConfidence, S.boardConfidence >= 65 ? 'good' : S.boardConfidence >= 50 ? 'mid' : 'bad')}
        <div class="ss-mini"><span>阵容默契 <b>${Math.round(syn)}</b></span><span>可用资金 <b>${fmt(S.cash)} 万</b></span></div>
      </div>
      <div class="side-foot">
        <button data-action="openSaves">${icon('save', 15)} 存档 / 读档</button>
        <button data-action="openSettings">${icon('settings', 15)} 游戏设置</button>
        <button data-action="openPatch125Notes">${icon('star', 15)} 1.2.5 更新公告<i class="pn-new-dot">NEW</i></button>
        <button data-action="openHelp">${icon('book', 15)} 玩法说明</button>
        <button data-action="newGameConfirm">${icon('refresh', 15)} 重新开始</button>
      </div>
    </aside>`;
  }

  function topbar(S, ui) {
    const meta = VIEW_META[ui.view] || VIEW_META.dashboard;
    const cta = ctaInfo(S, ui.busy);
    const mood = E.getBoardMood(S.boardConfidence);
    const standing = getUserStanding(S);
    return `<header class="topbar">
      <div class="tb-left">
        <button class="icon-btn menu-btn" data-action="toggleSidebar" aria-label="打开菜单">${icon('menu', 20)}</button>
        <div class="tb-title"><span class="tb-kicker"><span class="tbe">${esc(meta.en)} · </span>${phaseLabel(S)}</span><h1>${esc(meta.title)}</h1></div>
      </div>
      <div class="tb-kpis">
        <div class="tb-stat"><span>可用资金</span><b class="${S.cash < 0 ? 'neg' : ''}">${fmt(S.cash)} 万</b></div>
        <div class="tb-stat tb-hide-md"><span>董事会</span><b class="mood-${mood.tone}">${Math.round(S.boardConfidence)}%</b></div>
        <div class="tb-stat tb-hide-md"><span>联赛排名</span><b>#${standing.rank}</b></div>
      </div>
      <div class="tb-right">
        <button class="icon-btn tb-icon tb-theme" data-action="toggleUiTheme" title="切换明亮 / 深色主题" aria-label="切换明亮 / 深色主题">${icon('star', 18)}</button>
        <button class="icon-btn tb-icon" data-action="openPatch125Notes" title="1.2.5 版本更新" aria-label="1.2.5 版本更新">${icon('star', 18)}</button>
        <button class="icon-btn tb-icon" data-action="openSettings" title="游戏设置" aria-label="游戏设置">${icon('settings', 18)}</button>
        <button class="icon-btn tb-icon" data-action="openSaves" title="存档 / 读档" aria-label="存档 / 读档">${icon('save', 18)}</button>
        <button class="btn primary cta ${cta.busy ? 'is-busy' : ''}" data-action="advance" ${cta.busy || ui.busy ? 'disabled' : ''}>
          ${icon(cta.icon, 17)}<span>${esc(cta.label)}</span>
        </button>
      </div>
    </header>`;
  }

  /* ======================================================================
     1. 总览
     ====================================================================== */
  function duelPhases(ctxUser, ctxOpp) {
    const rows = [['early', '前期'], ['mid', '中期'], ['late', '后期']];
    return `<div class="duel-phases">
      ${rows.map(([k, label]) => {
        const a = ctxUser.phases[k], b = ctxOpp.phases[k];
        const aw = Math.round(U.clamp((a - 55) / 40 * 100, 8, 100));
        const bw = Math.round(U.clamp((b - 55) / 40 * 100, 8, 100));
        return `<div class="dp-row">
          <span class="dp-label">${label}</span>
          <div class="dp-bars">
            <div class="dp-bar user"><i style="width:${aw}%"></i><b>${a.toFixed(1)}</b></div>
            <div class="dp-bar opp"><i style="width:${bw}%"></i><b>${b.toFixed(1)}</b></div>
          </div>
        </div>`;
      }).join('')}
    </div>`;
  }

  function nextEventCard(S, ui) {
    const team = U.TEAM_INDEX[S.clubId];
    const cta = ctaInfo(S, ui.busy);
    if (S.phase === 'regular') {
      const m = E.getNextMatch(S);
      if (!m) {
        const standing = getUserStanding(S);
        return `<section class="panel next-match">
          <div class="nm-head"><span class="kicker">BYE WEEK · 第 ${S.week} 周</span><span class="pill gold">本周轮空</span></div>
          <div style="padding:10px 2px 6px"><h3 style="margin:0 0 8px">本周轮空 · 休整与训练</h3><p class="muted" style="margin:0;line-height:1.7">${esc(team.name)} 本周轮空（当前 ${standing.wins} 胜 ${standing.losses} 负，联赛第 ${standing.rank} 名）。点击右上角「${esc(cta.label)}」即可模拟本周其他对阵并让全队恢复体能。</p></div>
        </section>`;
      }
      const oppId = E.getOpponentId(m, S.clubId);
      const opp = U.TEAM_INDEX[oppId];
      const pv = previewForUser(S, m.homeId, m.awayId, 3);
      const prob = Math.round(pv.prob * 100);
      const standing = getUserStanding(S);
      const oppSt = E.getStandings(S).find((x) => x.teamId === oppId) || { wins: 0, losses: 0, rank: 12 };
      return `<section class="panel next-match">
        <div class="nm-head">
          <span class="kicker">NEXT MATCH · 第 ${S.week} 周</span>
          <span class="pill subtle">${pv.userHome ? '主场' : '客场'} · BO3</span>
        </div>
        <div class="nm-teams">
          <div class="nm-team me">
            ${crestBox(S.clubId, 56)}
            <div><strong>${esc(team.name)}</strong><span>${standing.wins} 胜 ${standing.losses} 负 · 联赛第 ${standing.rank}</span></div>
          </div>
          <div class="nm-center">
            <div class="nm-prob"><b>${prob}<small>%</small></b><span>模型胜率</span></div>
            <em>VS</em>
          </div>
          <div class="nm-team opp">
            <div class="nm-opp-text"><strong>${esc(opp.name)}</strong><span>${oppSt.wins} 胜 ${oppSt.losses} 负 · 联赛第 ${oppSt.rank}</span></div>
            ${crestBox(oppId, 56)}
          </div>
        </div>
        ${duelPhases(pv.ctxUser, pv.ctxOpp)}
        <div class="nm-actions">
          <button class="btn ghost sm" data-action="scoutOpponent" data-team="${oppId}">${icon('search', 15)} 赛前情报</button>
          <button class="btn ghost sm" data-action="nav" data-view="tactics">${icon('tactics', 15)} 调整战术</button>
          <button class="btn primary sm" data-action="nav" data-view="roster">${icon('roster', 15)} 调整首发</button>
          <span class="nm-cta-hint">${ui.busy ? '正在结算本周…' : '准备就绪后点击右上角「开始比赛」'}</span>
        </div>
      </section>`;
    }
    if (S.phase === 'playoffs') {
      const ps = userNextPlayoffSeries(S);
      const round = S.playoffs.rounds[S.playoffs.round];
      if (ps && !ps.played) {
        const oppId = ps.homeId === S.clubId ? ps.awayId : ps.homeId;
        const opp = U.TEAM_INDEX[oppId];
        const bonus = (ps.homeSeed || 9) <= (ps.awaySeed || 9) ? ps.homeId : ps.awayId;
        const pv = previewForUser(S, ps.homeId, ps.awayId, ps.bestOf, { ctxA: { isPlayoff: true, homeBonusTeam: bonus }, ctxB: { isPlayoff: true, homeBonusTeam: bonus } });
        const prob = Math.round(pv.prob * 100);
        return `<section class="panel next-match playoff-next">
          <div class="nm-head"><span class="kicker">PLAYOFFS · ${esc(round.name)}</span><span class="pill gold">BO${ps.bestOf} · 淘汰赛</span></div>
          <div class="nm-teams">
            <div class="nm-team me">${crestBox(S.clubId, 56)}<div><strong>${esc(team.name)}</strong><span>常规赛第 ${S.playoffs.regularOrder.indexOf(S.clubId) + 1} 名</span></div></div>
            <div class="nm-center"><div class="nm-prob"><b>${prob}<small>%</small></b><span>晋级概率</span></div><em>VS</em></div>
            <div class="nm-team opp"><div class="nm-opp-text"><strong>${esc(opp.name)}</strong><span>常规赛第 ${S.playoffs.regularOrder.indexOf(oppId) + 1} 名</span></div>${crestBox(oppId, 56)}</div>
          </div>
          ${duelPhases(pv.ctxUser, pv.ctxOpp)}
          <div class="nm-actions">
            <button class="btn ghost sm" data-action="scoutOpponent" data-team="${oppId}">${icon('search', 15)} 对手情报</button>
            <button class="btn ghost sm" data-action="nav" data-view="standings">${icon('standings', 15)} 查看对阵图</button>
            <span class="nm-cta-hint">${esc(round.name)}采用 BO${ps.bestOf} 赛制，输球即回家。</span>
          </div>
        </section>`;
      }
      const alive = userStillAlive(S);
      const nextRoundName = round ? round.name : '季后赛';
      return `<section class="panel next-match playoff-next">
        <div class="nm-head"><span class="kicker">PLAYOFFS · ${esc(nextRoundName)}</span><span class="pill gold">BO${round ? round.bestOf : 3}</span></div>
        <div class="playoff-idle">
          <div class="pi-icon">${icon(alive ? 'clock' : 'alert', 28)}</div>
          <div>
            <h3>${alive ? (S.playoffs.round === 0 ? '首轮轮空，静待对手出炉' : '本轮没有你的比赛') : '球队已无缘继续争冠'}</h3>
            <p>${alive ? '作为常规赛前二，你直接晋级半决赛。点击下方按钮模拟本轮其他系列赛，半决赛对手将随即产生。' : '季后赛仍在进行。点击下方按钮模拟剩余系列赛直至总决赛结束，然后查看赛季总结。'}</p>
          </div>
        </div>
        <div class="nm-actions">
          <button class="btn ghost sm" data-action="nav" data-view="standings" data-tab="bracket">${icon('standings', 15)} 查看对阵图</button>
          <button class="btn primary sm" data-action="advance" ${ui.busy ? 'disabled' : ''}>${icon('play', 15)} ${esc(cta.label)}</button>
        </div>
      </section>`;
    }
    // offseason
    const sum = S.seasonSummary;
    const champ = sum ? U.TEAM_INDEX[sum.championId] : null;
    return `<section class="panel next-match offseason-next">
      <div class="nm-head"><span class="kicker">OFFSEASON · 第 ${S.season} 赛季落幕</span><span class="pill gold">休赛期</span></div>
      <div class="playoff-idle">
        <div class="pi-icon gold">${icon('medal', 30)}</div>
        <div>
          <h3>${champ ? `${esc(champ.name)} 捧起召唤师杯` : '赛季已经结束'}</h3>
          <p>${sum ? `你的最终评级为 <b class="grade-inline g-${sum.grade}">${sum.grade}</b>，获得赛季奖金 ${fmt(sum.prize)} 万。休赛期可以续约到期球员、升级设施，然后开启新赛季。` : '点击右上角开启新赛季。'}</p>
        </div>
      </div>
      <div class="nm-actions">
        ${sum ? `<button class="btn ghost sm" data-action="showSeasonSummary">${icon('book', 15)} 查看赛季总结</button>` : ''}
        <button class="btn primary sm" data-action="advance" ${ui.busy ? 'disabled' : ''}>${icon('refresh', 15)} 开启新赛季</button>
      </div>
    </section>`;
  }

  function miniStandings(S, standings) {
    const user = S.clubId;
    const top = standings.slice(0, 6);
    const userRow = standings.find((s) => s.teamId === user);
    const showUser = userRow && userRow.rank > 6;
    const row = (s) => {
      const t = U.TEAM_INDEX[s.teamId];
      return `<button class="ms-row ${s.teamId === user ? 'me' : ''}" data-action="openTeam" data-team="${s.teamId}">
        <span class="ms-rank ${s.rank <= 6 ? 'po' : ''}">${s.rank}</span>
        ${crest(s.teamId, 24)}
        <span class="ms-name">${esc(t.name)}</span>
        <span class="ms-rec">${s.wins}-${s.losses}</span>
        <span class="ms-diff">${s.gameDiff > 0 ? '+' : ''}${s.gameDiff}</span>
      </button>`;
    };
    return `<section class="panel mini-standings">
      <div class="panel-head"><div><span class="kicker">STANDINGS</span><h3>联赛积分榜</h3></div><button class="link-btn" data-action="nav" data-view="standings">查看全部 ${icon('chevronRight', 14)}</button></div>
      <div class="ms-head"><span>#</span><span>战队</span><span>胜-负</span><span>小分</span></div>
      ${top.map(row).join('')}
      ${showUser ? `<div class="ms-cut"><span>季后赛线</span></div>${row(userRow)}` : '<div class="ms-cut"><span>前 6 名晋级季后赛</span></div>'}
    </section>`;
  }

  function dashboardView(S, ui) {
    const team = U.TEAM_INDEX[S.clubId];
    const standings = E.getStandings(S);
    const st = standings.find((x) => x.teamId === S.clubId);
    const ctx = E.getTeamMatchContext(S, S.clubId);
    const syn = ctx.synergy;
    const fin = E.getWeeklyFinance(S);
    const lastMomReport = (S.matchReports && Object.values(S.matchReports).filter((r) => r && r.momentum && (r.homeId === S.clubId || r.awayId === S.clubId)).slice(-1)[0]) || null;
    const myMomentum = lastMomReport ? Math.round(lastMomReport.homeId === S.clubId ? (lastMomReport.momentum.A || 0) : (lastMomReport.momentum.B || 0)) : 0;
    const clauseWarn = (E.getActiveContracts(S) || []).filter((c) => c.clause && !E.sponsorClauseActive(S, { clause: c.clause })).length;
    const radarVals = E.getSquadRadar(S);
    const mood = E.getBoardMood(S.boardConfidence);
    const lastReport = S.lastWeekReport;
    const recentDots = formDots(st.recent.join(''), 5);

    const lineupRows = D.ROLES.map((role) => {
      const p = ctx.players[role];
      if (!p) return '';
      const fm = formMeta(p.form);
      const off = p.role !== role;
      return `<button class="lu-row ${off ? 'offrole' : ''}" data-action="playerDetail" data-pid="${p.id}" title="查看 ${esc(p.name)}">
        ${roleBadge(role, { short: true })}
        ${avatar(p, 34)}
        <span class="lu-name"><strong>${esc(p.name)}</strong><small>${off ? '客串 · ' : ''}${esc((D.TRAITS[p.trait] || D.TRAITS.none).name)}</small></span>
        ${ovrBadge(p.ovr, 'sm')}
        <span class="lu-form f-${fm.cls}">${fm.arrow}</span>
        <span class="lu-eff">${(ctx.eff[role] || 0).toFixed(1)}</span>
      </button>`;
    }).join('');

    let reportHtml = '';
    if (lastReport) {
      const tr = lastReport.training;
      const fr = lastReport.finance;
      const ev = lastReport.event;
      const mt = lastReport.match;
      const gains = tr ? tr.gains.slice(0, 3).map((g) => `<span class="gain-chip"><b>${esc(g.name)}</b> ${g.delta != null ? `能力 +${g.delta.toFixed(2)}` : ''}${g.attrs && g.attrs.length ? ` · ${g.attrs.slice(0, 2).map((a) => `${U.attrName(a.attr)} +${a.inc.toFixed(1)}`).join(' · ')}` : ''}</span>`).join('') : '';
      const growthTotal = tr && tr.gains.length ? tr.gains.reduce((acc, g) => acc + (g.delta || 0), 0) / tr.gains.length : 0;
      reportHtml = `<section class="panel weekly-report">
        <div class="panel-head">
          <div><span class="kicker">WEEKLY REPORT</span><h3>第 ${lastReport.week} 周周报</h3></div>
          ${mt.bye ? '<span class="pill gold">轮空休整</span>' : `<span class="pill ${mt.win ? 'win' : 'loss'}">${mt.win ? '胜' : '负'} ${esc(mt.score)} · vs ${esc(mt.opponentName)}</span>`}
        </div>
        <div class="wr-grid">
          <div class="wr-cell">
            <span class="wr-label">${icon('standings', 14)} 比赛结果</span>
            ${mt.bye
              ? `<strong>轮空周 · 体能恢复 <small>（无比赛）</small></strong><p>其他场次已模拟完成 · 赛后联赛排名 <b>#${lastReport.rankAfter}</b></p>`
              : `<strong>${mt.win ? '拿下胜利' : '遗憾落败'} <small>（${mt.games} 局 · BO3）</small></strong><p>系列赛最佳：<b>${esc(mt.mvp || '—')}</b> · 赛后联赛排名 <b>#${lastReport.rankAfter}</b></p>`}
          </div>
          <div class="wr-cell">
            <span class="wr-label">${icon('bolt', 14)} 训练成果</span>
            <div class="gain-list">${gains || '<span class="muted">本周以恢复调整为主</span>'}</div>
            <p>${tr ? `${esc(tr.planName)} · ${esc(tr.intensityName)}${tr.gains.length ? ` · 一队 ${tr.gains.length} 人成长，均 +${growthTotal.toFixed(2)}` : ''}${tr.notes && tr.notes.length ? ' · ' + esc(tr.notes.join(' · ')) : ''}` : ''}</p>
          </div>
          <div class="wr-cell">
            <span class="wr-label">${icon('wallet', 14)} 财务结算</span>
            <strong class="${fr && fr.net >= 0 ? 'pos' : 'neg'}">${fr ? signed(fr.net, ' 万') : '—'}</strong>
            <p>${fr ? `赞助 +${fr.sponsor} · 周边 +${fr.merch} · 薪资 -${fr.payroll} · 维护 -${fr.upkeep}` : ''}</p>
          </div>
          <div class="wr-cell">
            <span class="wr-label">${icon('info', 14)} 场外事件</span>
            <strong>${ev ? esc(ev.title) : '风平浪静'}</strong>
            <p>${ev ? `选择：${esc(ev.choiceLabel)}` : '本周没有触发随机事件。'}</p>
          </div>
        </div>
      </section>`;
    } else {
      reportHtml = `<section class="panel weekly-report empty-report">
        <div class="er-inner">${icon('calendar', 22)}<div><strong>${S.season === 1 && S.week === 1 ? '新赛季即将开始' : '本周周报将在比赛结束后生成'}</strong><p>训练成果、财务结算、场外事件与比赛结果都会汇总在这里。</p></div></div>
      </section>`;
    }

    const newsHtml = (S.news || []).slice(0, 6).map((n) => {
      const map = { match: 'standings', event: 'bolt', transfer: 'transfer', contract: 'book', facility: 'settings', injury: 'alert', season: 'medal', playoff: 'standings', league: 'info', club: 'shield', finance: 'wallet', youth: 'star', info: 'info' };
      return `<li class="news-item type-${n.type}"><span class="ni-ico">${icon(map[n.type] || 'info', 14)}</span><div><p>${esc(n.text)}</p><small>S${n.season} · 第 ${n.week} 周</small></div></li>`;
    }).join('') || '<li class="news-empty">暂无新闻动态</li>';

    let userNerfHtml = '';
    if (S.balancePatch && E.isBalancePatchActive(S, S.balancePatch) && E.getPatchImpactForTeam) {
      const imp = E.getPatchImpactForTeam(S, S.clubId);
      if (imp && imp.isTarget) {
        const bp = S.balancePatch;
        userNerfHtml = `<section class="panel rp-dash-alert">
          <div class="rp-da-ico">${icon('flame', 22)}</div>
          <div class="rp-da-body"><strong>拳头 v${esc(bp.patchNo)} 削弱补丁正在生效：我方平均三阶段实战分 −${imp.avgDrop.toFixed(2)}</strong>
          <span>点名 ${bp.nerfedChamps.map((n) => esc(n.name)).join('、')} · ${imp.styleDrop > 0 ? `当前「${esc(bp.styleLabel)}」体系仍吃 −${imp.styleDrop.toFixed(2)} 针对惩罚，换战术可免` : '已切换非被针对战术，规避了体系针对惩罚'} · 剩余 ${bp.weeksLeft} 周</span></div>
          <div class="rp-da-btns"><button class="btn sm ghost" data-action="openRiotPatch" data-id="${esc(bp.id)}">查看蓝贴</button>
          ${bp.bootcampUsed ? '' : `<button class="btn sm primary" data-action="patchBootcamp" data-id="${esc(bp.id)}">${icon('bolt', 13)} 版本特训</button>`}</div>
        </section>`;
      }
    }

    return `<div class="view dashboard">
      <div class="dash-greeting">
        <div><span class="kicker">GOOD LUCK, COACH</span><h2>${esc(S.managerName === '新任经理' ? '教练' : S.managerName + ' 教练')}，${S.phase === 'offseason' ? '赛季结束了' : '欢迎回到指挥中心'}</h2><p>${esc(team.name)} · ${esc(team.motto)}</p></div>
        <div class="greet-tags"><span class="pill ${st.rank <= (S.objectives.targetRank || 6) ? 'win' : 'subtle'}">${icon('target', 13)} 联赛第 ${st.rank} 名</span><span class="pill subtle">${icon('shield', 13)} 董事会：${mood.label}</span></div>
      </div>

      ${userNerfHtml}
      <div class="dash-top">
        ${nextEventCard(S, ui)}
        <div class="stat-grid">
          <div class="stat-tile"><span class="st-ico">${icon('standings', 17)}</span><span class="st-label">联赛排名</span><b class="st-val">#${st.rank}</b><span class="st-sub">${st.wins} 胜 ${st.losses} 负 · 小分 ${st.gameDiff > 0 ? '+' : ''}${st.gameDiff}</span></div>
          <div class="stat-tile"><span class="st-ico">${icon('trend', 17)}</span><span class="st-label">近期状态</span><div class="st-form">${recentDots}</div><span class="st-sub">${st.played ? `近 5 场 ${st.recent.slice(-5).filter((x) => x === 'W').length} 胜` : '尚未出战'}</span></div>
          <div class="stat-tile"><span class="st-ico">${icon('heart', 17)}</span><span class="st-label">团队默契</span><b class="st-val">${Math.round(syn)}</b>${bar(syn, syn >= 75 ? 'good' : syn >= 62 ? 'mid' : 'bad')}<span class="st-sub">基础化学 ${Math.round(S.chemistry)} · 战术契合 ${ctx.fit.overall}</span></div>
          <div class="stat-tile"><span class="st-ico">${icon('wallet', 17)}</span><span class="st-label">本周净现金流</span><b class="st-val ${fin.net >= 0 ? 'pos' : 'neg'}">${signed(fin.net, ' 万')}</b><span class="st-sub">薪资 ${fmt(fin.payroll)} 万/周 · 维护 ${fmt(fin.upkeep)} 万/周</span></div>
        </div>
      </div>

      <section class="panel v12-situation-card">
        <div class="v12-situation-item">
          <div class="v12-situation-label"><span>粉丝舆论口碑</span><span class="v12-tag ${E.ensureOperations(S).publicSentiment >= 60 ? 'good' : E.ensureOperations(S).publicSentiment < 25 ? 'bad' : ''}">${E.ensureOperations(S).publicSentiment >= 60 ? '热度正循环' : E.ensureOperations(S).publicSentiment < 25 ? '舆论反噬' : '平稳'}</span></div>
          <div class="v12-situation-value">${Math.round(E.ensureOperations(S).publicSentiment)} <small style="font-size:11px;font-weight:600;color:var(--muted)">/ 100</small></div>
          <div class="v12-sentiment-bar"><i class="v12-sentiment-fill" style="left:calc(${Math.max(0, Math.min(100, E.ensureOperations(S).publicSentiment))}% - 1px)"></i></div>
          <div class="v12-situation-meta">粉丝动量 ${signed(E.ensureOperations(S).fanMomentum || 0)} · 粉丝 ${Math.round(S.fanbase || 0)} · 每周向 50 回归 1.5</div>
        </div>
        <div class="v12-situation-item">
          <div class="v12-situation-label"><span>生效商业合同</span><span class="v12-tag gold">${E.getActiveContracts(S).length}/2</span></div>
          <div class="v12-situation-value">+${fmt(fin.sponsorDeal.weekly)} <small style="font-size:11px;font-weight:600;color:var(--muted)">万/周</small></div>
          <div class="v12-situation-meta">${E.getActiveContracts(S).length ? E.getActiveContracts(S).map((c) => esc(c.brandName || c.brandId)).join(' · ') : '沿用旧赞助体系'} · 满意度 ${Math.round(E.ensureOperations(S).sponsorSatisfaction)}%</div>
        </div>
        <div class="v12-situation-item">
          <div class="v12-situation-label"><span>周边商品线</span><span class="v12-tag">${E.getMerchWeekly(S).lines.length}/2</span></div>
          <div class="v12-situation-value">+${fmt(fin.merch)} <small style="font-size:11px;font-weight:600;color:var(--muted)">万/周</small></div>
          <div class="v12-situation-meta">${E.getMerchWeekly(S).lines.length ? E.getMerchWeekly(S).lines.map((l) => esc(l.name || l.lineId)).join(' · ') : '尚未开启企划'} · 舆论系数 ×${E.getMerchWeekly(S).sentimentFactor.toFixed(2)}</div>
        </div>
        <div class="v12-situation-item" style="grid-column:1/-1;flex-direction:row;align-items:center;justify-content:space-between;flex-wrap:wrap">
          <span class="v12-note">现场气势 <b class="${myMomentum >= 60 ? 'pos' : myMomentum < -20 ? 'neg' : ''}">${myMomentum >= 0 ? '+' : ''}${myMomentum}</b>${lastMomReport ? '（最近系列赛）' : '（待开赛）'} · 赞助条款预警 <b class="${clauseWarn ? 'neg' : 'pos'}">${clauseWarn}</b> 条 · 商务谈判支持 3 品牌 × 2 轮报价 × 三策略。</span>
          <button class="btn sm primary" data-action="openSponsorNegotiation">${icon('bolt', 14)} 开启商务谈判</button>
        </div>
      </section>

      <div class="dash-cols">
        <div class="dash-main">
          ${reportHtml}
          <div class="dash-two">
            <section class="panel lineup-mini">
              <div class="panel-head"><div><span class="kicker">STARTING FIVE</span><h3>首发五虎</h3></div><button class="link-btn" data-action="nav" data-view="roster">管理阵容 ${icon('chevronRight', 14)}</button></div>
              <div class="lu-list">${lineupRows}</div>
            </section>
            <section class="panel plan-mini">
              <div class="panel-head"><div><span class="kicker">GAME PLAN</span><h3>本周计划</h3></div><button class="link-btn" data-action="nav" data-view="tactics">调整 ${icon('chevronRight', 14)}</button></div>
              <div class="pm-block">
                <span class="pm-label">训练安排</span>
                <div class="pm-plan"><span class="pm-glyph">${D.TRAINING_PLANS[S.training.plan].glyph}</span><div><strong>${esc(D.TRAINING_PLANS[S.training.plan].name)}</strong><small>${esc(D.INTENSITIES[S.training.intensity].name)}强度 · ${esc(D.TRAINING_PLANS[S.training.plan].tag)}</small></div></div>
              </div>
              <div class="pm-block">
                <span class="pm-label">战术体系</span>
                <div class="pm-tactic"><span class="ttag" style="--c:${D.STYLES[S.tactics.style].color}">${D.STYLES[S.tactics.style].glyph} ${esc(D.STYLES[S.tactics.style].name)}</span><span class="ttag">${D.FOCUSES[S.tactics.focus].glyph} ${esc(D.FOCUSES[S.tactics.focus].name)}</span><span class="ttag">${D.TEMPOS[S.tactics.tempo].glyph} ${esc(D.TEMPOS[S.tactics.tempo].name)}</span></div>
                <div class="fit-line"><span>战术契合</span>${bar(ctx.fit.overall, ctx.fit.overall >= 75 ? 'good' : ctx.fit.overall >= 62 ? 'mid' : 'bad')}<b>${ctx.fit.overall}</b></div>
              </div>
              <div class="pm-block">
                <span class="pm-label">阵容诊断</span>
                <ul class="pm-tips">${E.getSquadDiagnosis(S).slice(0, 3).map((t) => `<li class="tip-${t.tone}">${esc(t.text)}</li>`).join('')}</ul>
              </div>
            </section>
          </div>
        </div>
        <aside class="dash-aside">
          ${miniStandings(S, standings)}
          <section class="panel news-panel">
            <div class="panel-head"><div><span class="kicker">CLUB WIRE</span><h3>俱乐部动态</h3></div></div>
            <ul class="news-list">${newsHtml}</ul>
          </section>
        </aside>
      </div>
    </div>`;
  }

  /* ======================================================================
     2. 阵容管理
     ====================================================================== */
  function starterCard(S, ctx, role) {
    const p = ctx.players[role];
    if (!p) {
      return `<div class="starter-card empty" style="--rc:${D.ROLE_META[role].color}"><div class="sc-top">${roleBadge(role)}</div><div class="sc-empty">${icon('alert', 22)}<span>缺少该位置选手</span><button class="btn ghost sm" data-action="pickForRole" data-role="${role}">选择选手</button></div></div>`;
    }
    const fm = formMeta(p.form);
    const off = p.role !== role;
    const inj = p.injuryWeeks > 0;
    return `<div class="starter-card ${off ? 'offrole' : ''} ${inj ? 'injured' : ''}" style="--rc:${D.ROLE_META[role].color}">
      <div class="sc-top">
        ${roleBadge(role)}
        <span class="fit-flag ${off ? 'bad' : 'ok'}">${off ? `客串 ${D.ROLE_META[p.role].name} -7` : '本位'}</span>
      </div>
      <div class="sc-player">
        ${avatar(p, 46)}
        <div class="sc-name"><strong>${esc(p.name)}${U.originTag ? U.originTag(p) : ''}</strong><span>${p.age} 岁 · ${esc((D.TRAITS[p.trait] || D.TRAITS.none).name)}</span></div>
        ${ovrBadge(p.ovr)}
      </div>
      ${inj ? `<div class="inj-flag">${icon('alert', 14)} 伤停中 · 还需缺席 ${p.injuryWeeks} 场</div>` : ''}
      <div class="sc-metrics">
        <div class="scm"><span>状态</span><b class="f-${fm.cls}">${fm.arrow} ${Math.round(p.form)} <small>${fm.label}</small></b></div>
        <div class="scm"><span>体能</span><div class="scm-bar">${bar(p.stamina, valTone(p.stamina))}<b>${Math.round(p.stamina)}</b></div></div>
        <div class="scm"><span>士气</span><div class="scm-bar">${bar(p.morale, U.moraleTone(p.morale))}<b>${Math.round(p.morale)}</b></div></div>
      </div>
      <div class="sc-foot">
        <span class="sc-eff">实战评分 <b>${(ctx.eff[role] || 0).toFixed(1)}</b></span>
        <div class="sc-actions">
          <button class="mini-btn" data-action="playerDetail" data-pid="${p.id}">详情</button>
          <button class="mini-btn accent" data-action="pickForRole" data-role="${role}">更换</button>
        </div>
      </div>
    </div>`;
  }

  function rosterView(S, ui) {
    const ctx = E.getTeamMatchContext(S, S.clubId);
    const roster = E.getUserRoster(S);
    const summary = E.getRosterSummary(S, S.clubId);
    const starterIds = new Set(Object.values(ctx.playerIds));
    const subs = roster.filter((p) => !starterIds.has(p.id)).sort((a, b) => b.ovr - a.ovr);
    const radar = U.radar(E.getSquadRadar(S));
    const tips = E.getSquadDiagnosis(S);
    const expiring = roster.filter((p) => p.contractYears <= 1).length;
    const rMap = {}; roster.forEach((p) => { rMap[p.id] = p; });
    const starterForeign = D.ROLES.filter((r) => S.lineup && rMap[S.lineup[r]] && rMap[S.lineup[r]].foreign).length;

    const subCards = subs.map((p) => {
      const fm = formMeta(p.form);
      const inj = p.injuryWeeks > 0;
      return `<div class="sub-card ${inj ? 'injured' : ''}" style="--rc:${D.ROLE_META[p.role].color}">
        <div class="sub-top">${roleBadge(p.role)}${ovrBadge(p.ovr, 'sm')}</div>
        <div class="sub-player">${avatar(p, 38)}<div><strong>${esc(p.name)}${U.originTag(p)}</strong><span>${p.age} 岁 · ${esc((D.TRAITS[p.trait] || D.TRAITS.none).name)}</span></div></div>
        <div class="sub-stats">
          <span class="f-${fm.cls}">${fm.arrow} ${fm.label}</span>
          <span>体能 ${Math.round(p.stamina)}</span>
          <span>潜力 ${p.potential}</span>
        </div>
        ${inj ? `<div class="inj-flag small">${icon('alert', 13)} 伤停 ${p.injuryWeeks} 场</div>` : ''}
        <div class="sub-foot">
          <button class="mini-btn" data-action="playerDetail" data-pid="${p.id}">详情</button>
          <button class="mini-btn accent" data-action="startSub" data-pid="${p.id}" ${inj ? 'disabled' : ''}>${icon('arrowUp', 13)} 设为首发</button>
        </div>
      </div>`;
    }).join('');

    const tableRows = roster.slice().sort((a, b) => {
      const order = ['TOP', 'JGL', 'MID', 'ADC', 'SUP'];
      const ao = starterIds.has(a.id) ? 0 : 1;
      const bo = starterIds.has(b.id) ? 0 : 1;
      return ao - bo || order.indexOf(a.role) - order.indexOf(b.role) || b.ovr - a.ovr;
    }).map((p) => {
      const fm = formMeta(p.form);
      const st = S.seasonStats[p.id];
      return `<tr>
        <td><div class="tbl-player">${avatar(p, 30)}<div><strong>${esc(p.name)}${U.originTag(p)}</strong><small>${p.age} 岁 · ${esc((D.TRAITS[p.trait] || D.TRAITS.none).name)}</small></div></div></td>
        <td>${roleCell(p.role)}</td>
        <td><b class="num">${p.ovr}</b> <small class="muted">/ ${p.potential}</small></td>
        <td><span class="f-${fm.cls}">${fm.arrow} ${Math.round(p.form)}</span></td>
        <td>${bar(p.stamina, valTone(p.stamina), { cls: 'w-56' })} <small class="num">${Math.round(p.stamina)}</small></td>
        <td>${p.contractYears <= 1 ? `<span class="pill warn sm">合同年 · ${p.contractYears} 年</span>` : `<span class="pill subtle sm">${p.contractYears} 年</span>`}</td>
        <td class="num">${fmt(p.salary)} 万</td>
        <td class="num">${fmt(p.value)} 万</td>
        <td class="num">${st && st.games ? `${st.kills}/${st.deaths}/${st.assists}` : '—'}</td>
        <td><button class="mini-btn accent" data-action="playerDetail" data-pid="${p.id}">详情</button></td>
      </tr>`;
    }).join('');

    return `<div class="view roster-view">
      <div class="page-head">
        <div><span class="kicker">ROSTER & CONTRACTS</span><h2>首发阵容与替补席</h2><p>5 名首发决定比赛走势，替补提供位置覆盖与轮换。点击选手查看属性、合同与赛季数据。</p></div>
        <div class="head-actions">
          <button class="btn ghost sm" data-action="nav" data-view="transfer">${icon('transfer', 15)} 前往转会市场</button>
          <button class="btn primary sm" data-action="autoLineup">${icon('swap', 15)} 一键最优阵容</button>
        </div>
      </div>

      <div class="roster-summary">
        <div class="rs-item"><span>大名单</span><b>${roster.length}<small> / ${D.MAX_ROSTER}</small></b></div>
        <div class="rs-item"><span>首发平均能力</span><b>${summary.avgOvr.toFixed(1)}</b></div>
        <div class="rs-item"><span>团队默契</span><b>${Math.round(ctx.synergy)}</b></div>
        <div class="rs-item"><span>战术契合</span><b>${ctx.fit.overall}</b></div>
        <div class="rs-item"><span>年薪总额</span><b>${fmt(summary.totalSalary)} <small>万</small></b></div>
        <div class="rs-item ${expiring ? 'warn' : ''}"><span>合同年球员</span><b>${expiring} <small>人</small></b></div>
      </div>

      <section class="panel lineup-panel">
        <div class="panel-head"><div><span class="kicker">STARTING FIVE</span><h3>首发五人组</h3></div><div class="panel-head-side"><span class="panel-note">实战评分已包含状态、体能、士气、客串与资源重心加成</span><span class="pill ${starterForeign > 2 ? 'warn' : 'subtle'}">首发外援 ${starterForeign}/2</span></div></div>
        ${starterForeign > 2 ? `<div class="foreign-warn">${icon('alert', 14)} 首发外援超过 2 名（当前 ${starterForeign} 名），将触发默契惩罚。请点击「一键最优阵容」自动合规，或手动换上本土选手。</div>` : ''}
        <div class="lineup-grid">${D.ROLES.map((r) => starterCard(S, ctx, r)).join('')}</div>
      </section>

      <section class="panel subs-panel">
        <div class="panel-head"><div><span class="kicker">BENCH</span><h3>替补席 <small>${subs.length} 人</small></h3></div><span class="panel-note">替补每场赛后恢复更多体能；点击「设为首发」可替换其本位首发</span></div>
        ${subs.length ? `<div class="subs-grid">${subCards}</div>` : `<div class="empty-inline">${icon('info', 16)} 目前没有替补球员，建议前往转会市场补充阵容深度。</div>`}
      </section>

      <div class="roster-insights">
        <section class="panel radar-panel">
          <div class="panel-head"><div><span class="kicker">SQUAD PROFILE</span><h3>首发能力雷达</h3></div></div>
          ${radar}
          <div class="radar-legend"><span>${icon('info', 13)} 取首发五人各项属性均值，满值 100</span></div>
        </section>
        <section class="panel diag-panel">
          <div class="panel-head"><div><span class="kicker">DIAGNOSIS</span><h3>阵容诊断</h3></div><span class="pill subtle">${tips.length} 条</span></div>
          <ul class="diag-list">${tips.map((t) => `<li class="tip-${t.tone}"><span class="dot"></span><p>${esc(t.text)}</p></li>`).join('')}</ul>
          <div class="synergy-note">
            <strong>默契是怎么来的？</strong>
            <p>团队默契 = 基础化学 × 75% + 本位契合 × 25%。保持同一套首发（+2.5）、赢下比赛、安排「团战协同」都会提升化学；引援或出售球员会立刻降低化学。</p>
          </div>
        </section>
      </div>

      <section class="panel table-panel">
        <div class="panel-head"><div><span class="kicker">CONTRACTS & SALARY</span><h3>全员名单 · 合同与薪资</h3></div><span class="panel-note">合同年球员将在赛季结束后离队，记得提前续约</span></div>
        <div class="table-wrap">
          <table class="data-table roster-table">
            <thead><tr><th>选手</th><th>位置</th><th>能力 / 潜力</th><th>状态</th><th>体能</th><th>合同</th><th>年薪</th><th>身价</th><th>赛季 K/D/A</th><th>操作</th></tr></thead>
            <tbody>${tableRows}</tbody>
          </table>
        </div>
      </section>
    </div>`;
  }

  /* ======================================================================
     3. 转会市场
     ====================================================================== */
  function allTransferTargets(S) {
    const list = [];
    (S.freeAgents || []).forEach((p) => {
      const ask = E.getTransferAsk(S, p);
      if (ask) list.push({ player: p, ask, teamId: null, teamName: '自由球员' });
    });
    (S.teams || D.TEAMS).forEach((t) => {
      if (t.id === S.clubId) return;
      (S.rosters[t.id] || []).forEach((p) => {
        const ask = E.getTransferAsk(S, p);
        if (ask) list.push({ player: p, ask, teamId: t.id, teamName: t.name });
      });
    });
    return list;
  }

  function transferView(S, ui) {
    const win = E.getTransferWindow(S);
    const roster = E.getUserRoster(S);
    const tab = ui.marketTab || 'buy';
    const tabsHtml = `<div class="seg-tabs">
      <button class="seg-tab ${tab === 'buy' ? 'active' : ''}" data-action="setMarketTab" data-tab="buy">${icon('search', 15)} 引援市场</button>
      <button class="seg-tab ${tab === 'sell' ? 'active' : ''}" data-action="setMarketTab" data-tab="sell">${icon('transfer', 15)} 出售球员 · ${roster.length} 人</button>
    </div>`;

    let body = '';
    if (tab === 'buy') {
      let targets = allTransferTargets(S).map((x) => Object.assign({}, x, {
        insight: E.getTransferInsight && E.getTransferInsight(S, x.player, x.ask)
      }));
      const role = ui.marketRole || 'ALL';
      const status = ui.marketStatus || 'affordable';
      const sort = ui.marketSort || 'ovr';
      const q = (ui.marketSearch || '').trim().toLowerCase();
      // 阵容推荐：按适配度排序的补强目标，独立于筛选条件，便于快速定位短板
      const recs = targets.filter((x) => x.insight && x.insight.recommended)
        .sort((a, b) => b.insight.fitScore - a.insight.fitScore).slice(0, 3);
      if (role !== 'ALL') targets = targets.filter((x) => x.player.role === role);
      if (q) targets = targets.filter((x) => x.player.name.toLowerCase().includes(q));
      if (status === 'affordable') targets = targets.filter((x) => x.ask.status !== 'locked' && (x.ask.price || 0) <= S.cash);
      else if (status === 'available') targets = targets.filter((x) => x.ask.status !== 'locked');
      else if (status === 'free') targets = targets.filter((x) => x.ask.status === 'free');
      else if (status === 'core') targets = targets.filter((x) => x.ask.status === 'core' || x.ask.status === 'starter');
      else if (status === 'recommended') targets = targets.filter((x) => x.insight && x.insight.recommended);
      else if (status === 'foreign') targets = targets.filter((x) => x.player.foreign || x.player.localStatus || (x.player.nat && x.player.nat !== 'CN'));
      targets.sort((a, b) => {
        if (sort === 'fit') return (b.insight ? b.insight.fitScore : 0) - (a.insight ? a.insight.fitScore : 0) || b.player.ovr - a.player.ovr;
        if (sort === 'ovr') return b.player.ovr - a.player.ovr;
        if (sort === 'price') return (a.ask.price || 0) - (b.ask.price || 0) || b.player.ovr - a.player.ovr;
        if (sort === 'age') return a.player.age - b.player.age || b.player.ovr - a.player.ovr;
        if (sort === 'potential') return b.player.potential - a.player.potential || b.player.ovr - a.player.ovr;
        if (sort === 'salary') return a.ask.salary - b.ask.salary;
        return 0;
      });
      const pageSize = 12;
      const totalPages = Math.max(1, Math.ceil(targets.length / pageSize));
      const page = U.clamp(ui.marketPage || 1, 1, totalPages);
      const pageItems = targets.slice((page - 1) * pageSize, page * pageSize);

      const careerHint = (p) => {
        const rc = p.realCareer || [];
        const last = (p.career || []).slice(-1)[0];
        if (rc.length) {
          const lastC = rc[rc.length - 1];
          const tmLast = U.TEAM_INDEX[lastC.teamId] || (D.TEAMS || []).find((t) => t.id === lastC.teamId);
          const hcLast = tmLast && D.clubAtYear ? D.clubAtYear(tmLast, lastC.year) : null;
          const label = (hcLast && hcLast.name) || (tmLast ? (tmLast.name || tmLast.code || tmLast.id) : lastC.name || lastC.teamId);
          return `<span class="mk-career" title="${esc(rc.map((c) => c.year + ' ' + (c.name || c.teamId)).join(' / '))}">${icon('shield', 12)} ${rc[0].year}-${rc[rc.length - 1].year} ${esc(label)} · ${rc.length} 季真实首发</span>`;
        }
        if (last) {
          const tm = last.teamId ? U.TEAM_INDEX[last.teamId] : null;
          return `<span class="mk-career">${icon('clock', 12)} 上季 ${tm ? esc(tm.name || tm.code || tm.id) : '自由'} · ${last.games} 场${last.mvps ? ` · MVP×${last.mvps}` : ''}</span>`;
        }
        if (p.lckPool) {
          return `<span class="mk-career" title="来自 LCK 联赛的外援候选，本赛季窗口内未被任何俱乐部签下将在跨赛季时返回韩国赛区">${icon('star', 12)} LCK 引援候选 · 未签约赛季末返韩</span>`;
        }
        return `<span class="mk-career new">${icon('star', 12)} 暂无职业首发履历</span>`;
      };

      const recStrip = recs.length ? `<div class="mk-rec-strip">
        <div class="mrs-head">${icon('bolt', 15)} 阵容补强推荐 <small>按位置缺口、性价比与薪资承受力综合排序</small></div>
        <div class="mrs-list">${recs.map(({ player: p, ask, insight }) => `<div class="mrs-item">
          ${avatar(p, 32)}
          <div class="mrs-main"><strong>${esc(p.name)}</strong><small>${D.ROLE_META[p.role].name} · ${p.ovr} → 顶替 ${insight.starterOvr}（+${insight.roleGap}）</small></div>
          <span class="mk-chip good">${insight.valueRatio == null ? '自由身' : insight.valueRatio + 'x 估值'}</span>
          <button class="btn sm ${win.open ? 'primary' : 'ghost'}" data-action="openOffer" data-pid="${p.id}" ${win.open ? '' : 'disabled'}>洽谈</button>
        </div>`).join('')}</div>
      </div>` : '';

      const cards = pageItems.map(({ player: p, ask, teamId, teamName, insight }) => {
        const fm = formMeta(p.form);
        const tooPoor = ask.status !== 'free' && ask.status !== 'locked' && (ask.price || 0) > S.cash;
        const disabled = !win.open || ask.status === 'locked' || tooPoor;
        const btnLabel = ask.status === 'locked' ? '非卖品' : !win.open ? '转会窗关闭' : tooPoor ? '资金不足' : (ask.status === 'free' ? '洽谈合同' : '洽谈报价');
        const statusCls = { free: 'free', bench: 'bench', starter: 'starter', core: 'core', locked: 'locked' }[ask.status];
        const insightChips = insight ? insight.tags.map((t) => {
          const cls = /预警|溢价|低于|已满/.test(t) ? 'bad' : /补强|性价比|成长|本土/.test(t) ? 'good' : '';
          return `<span class="mk-chip ${cls}">${esc(t)}</span>`;
        }).join('') : '';
        return `<div class="mk-card ${ask.status === 'locked' ? 'mk-locked' : ''} ${insight && insight.recommended ? 'mk-recommended' : ''}">
          <div class="mk-top">
            ${avatar(p, 46)}
            <div class="mk-name"><strong><button class="link-btn strong" data-action="playerDetail" data-pid="${p.id}" data-name="${esc(p.name)}" title="${p.real === true ? '点击查看真实生涯与荣誉' : '点击查看游戏内档案'}">${esc(p.name)}</button>${insight && insight.recommended ? '<span class="mk-star" title="阵容补强推荐">推荐</span>' : ''}</strong><small>${roleCell(p.role)} · ${p.age} 岁 · ${esc((D.TRAITS[p.trait] || D.TRAITS.none).name)}${U.originTag(p) ? ' · ' + U.originTag(p) : ''}</small></div>
            <div class="mk-ovr"><b class="num o-${U.ovrTier(p.ovr)}">${p.ovr}</b><small>潜力 ${p.potential}</small><button class="mini-btn" data-action="playerDetail" data-pid="${p.id}" data-name="${esc(p.name)}">生涯资料</button></div>
          </div>
          ${careerHint(p)}
          ${marketHonorBadges(p)}
          ${insightChips ? `<div class="mk-insight">${insightChips}</div>` : ''}
          <div class="mk-form"><span class="f-${fm.cls}">${fm.arrow} ${fm.label}</span><span class="cell-sub">士气 ${Math.round(p.morale)} · 体能 ${Math.round(p.stamina)}</span></div>
          <div class="mk-tags"><span class="status-pill st-${statusCls}">${esc(ask.statusLabel)}</span><span class="mk-team">${esc(teamName)}</span>${insight ? `<span class="mk-net ${insight.netAfter < 0 ? 'bad' : ''}" title="签下后预计每周净收支">签约后周净 ${insight.netAfter >= 0 ? '+' : ''}${fmt(insight.netAfter)} 万</span>` : ''}</div>
          <div class="mk-ask">
            <div><small>年薪要求</small><b>${fmt(ask.salary)} 万</b></div>
            <div><small>${ask.price === 0 ? '转会费' : '对方要价'}</small><b class="${ask.price === 0 ? 'pos' : ''}">${ask.price === 0 ? '自由身' : fmt(ask.price) + ' 万'}</b></div>
            <button class="btn sm ${disabled ? 'ghost' : 'primary'}" data-action="openOffer" data-pid="${p.id}" ${disabled ? 'disabled' : ''}>${btnLabel}</button>
          </div>
        </div>`;
      }).join('');

      const roleChips = ['ALL', ...D.ROLES].map((r) => `<button class="fchip ${role === r ? 'active' : ''}" data-action="setMarketFilter" data-key="marketRole" data-val="${r}">${r === 'ALL' ? '全部位置' : D.ROLE_META[r].name}</button>`).join('');
      const statusChips = [['recommended', '推荐补强'], ['affordable', '买得起'], ['available', '可谈判'], ['free', '自由人'], ['foreign', '外援 / 韩援'], ['core', '主力 / 核心'], ['all', '全部球员']].map(([k, l]) => `<button class="fchip sm ${status === k ? 'active' : ''}" data-action="setMarketFilter" data-key="marketStatus" data-val="${k}">${l}</button>`).join('');
      const pager = totalPages > 1 ? `<div class="pager">
        <button class="icon-btn sm" data-action="marketPage" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''} aria-label="上一页">${icon('chevronLeft', 16)}</button>
        ${Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => `<button class="pg ${n === page ? 'active' : ''}" data-action="marketPage" data-page="${n}">${n}</button>`).join('')}
        <button class="icon-btn sm" data-action="marketPage" data-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''} aria-label="下一页">${icon('chevronRight', 16)}</button>
      </div>` : '';
      body = `<section class="panel market-panel">
        <div class="market-toolbar">
          <div class="search-box">${icon('search', 16)}<input id="marketSearch" data-field="marketSearch" placeholder="搜索选手 ID…" value="${esc(ui.marketSearch || '')}" autocomplete="off" />${ui.marketSearch ? `<button data-action="clearMarketSearch" aria-label="清空搜索">${icon('close', 14)}</button>` : ''}</div>
          <div class="filter-row scroll-x">${roleChips}</div>
          <select class="select" data-field="marketSort" aria-label="排序方式">
            <option value="fit" ${sort === 'fit' ? 'selected' : ''}>按阵容适配度</option>
            <option value="ovr" ${sort === 'ovr' ? 'selected' : ''}>按能力从高到低</option>
            <option value="price" ${sort === 'price' ? 'selected' : ''}>按转会费从低到高</option>
            <option value="potential" ${sort === 'potential' ? 'selected' : ''}>按潜力从高到低</option>
            <option value="age" ${sort === 'age' ? 'selected' : ''}>按年龄从小到大</option>
            <option value="salary" ${sort === 'salary' ? 'selected' : ''}>按年薪从低到高</option>
          </select>
        </div>
        <div class="filter-row second"><span class="filter-label">身份</span>${statusChips}<span class="result-count">共 <b>${targets.length}</b> 名球员</span></div>
        ${recStrip}
        <div class="market-grid">${cards || `<div class="empty-inline">${icon('search', 16)} 没有符合条件的球员，试试切换位置、身份筛选或清空搜索关键词。</div>`}</div>
        ${pager}
        <div class="market-note">${icon('info', 14)} 定价规则：轮换球员约 1.2× 身价，主力约 1.55×，核心约 2.0×；数据分析中心可降低对方要价。报价低于要价 85% 会被直接拒绝，介于 85%-100% 之间对方会还价。「推荐补强」综合位置缺口、估值与签约后周净收支给出，仅供决策参考。</div>
      </section>`;
    } else {
      const sellRows = roster.slice().sort((a, b) => {
        const sa = E.getSaleInsight ? E.getSaleInsight(S, a) : null;
        const sb = E.getSaleInsight ? E.getSaleInsight(S, b) : null;
        return (sb && sb.suggestSell ? 1 : 0) - (sa && sa.suggestSell ? 1 : 0) || b.value - a.value;
      }).map((p) => {
        const offer = E.getSaleOffer(S, p);
        const si = E.getSaleInsight ? E.getSaleInsight(S, p) : null;
        const fm = formMeta(p.form);
        const last = (p.career || []).slice(-1)[0];
        const disabled = !win.open || roster.length <= D.MIN_ROSTER;
        return `<tr class="${si && si.suggestSell ? 'sell-suggest' : ''}">
          <td><div class="tbl-player">${avatar(p, 32)}<div><strong>${esc(p.name)}${si && si.suggestSell ? `<span class="mk-star sell" title="${esc(si.reasons.join('、'))}">建议清理</span>` : ''}</strong><small>${p.age} 岁 · ${esc((D.TRAITS[p.trait] || D.TRAITS.none).name)}${last ? ` · 上季 ${last.games} 场 ${last.wins} 胜${last.mvps ? ` · MVP×${last.mvps}` : ''}` : ' · 本队新援'}${si && si.reasons.length && !si.suggestSell ? ` · ${esc(si.reasons[0])}` : ''}</small></div></div></td>
          <td>${roleCell(p.role)}</td>
          <td><b class="num">${p.ovr}</b> <small class="muted">/ ${p.potential}</small></td>
          <td><span class="f-${fm.cls}">${fm.arrow} ${Math.round(p.form)}</span><div class="cell-sub">体能 ${Math.round(p.stamina)}</div></td>
          <td>${p.contractYears <= 1 ? `<span class="pill warn sm">合同年</span>` : `<span class="pill subtle sm">${p.contractYears} 年</span>`}</td>
          <td class="num">${fmt(p.salary)} 万<small class="cell-sub">出售后省 ${fmt(Math.round(p.salary / seasonWeeks(S)))} 万/周</small></td>
          <td class="num">${fmt(p.value)} 万</td>
          <td class="num"><b class="pos">${fmt(offer)} 万</b><small class="cell-sub">预估报价</small></td>
          <td><button class="btn sm ghost" data-action="sellPlayer" data-pid="${p.id}" ${disabled ? 'disabled' : ''}>${icon('transfer', 14)} 挂牌出售</button></td>
        </tr>`;
      }).join('');
      body = `<section class="panel market-panel">
        <div class="sell-note">${icon('alert', 15)} 出售球员可立即回笼资金、腾出大名单空间并节省年薪，但会降低团队默契（-4）。大名单至少保留 ${D.MIN_ROSTER} 人；出售后球员将加盟其他俱乐部或进入自由市场。</div>
        <div class="table-wrap">
          <table class="data-table market-table">
            <thead><tr><th>选手</th><th>位置</th><th>能力</th><th>状态</th><th>合同</th><th>年薪</th><th>身价</th><th>预估报价</th><th>操作</th></tr></thead>
            <tbody>${sellRows}</tbody>
          </table>
        </div>
      </section>`;
    }

    return `<div class="view transfer-view">
      <div class="page-head">
        <div><span class="kicker">TRANSFER MARKET</span><h2>转会市场</h2><p>补强短板、清理冗余合同。${esc((E.getTransferWindows ? E.getTransferWindows(S) : D.TRANSFER_WINDOWS).map((w) => `${w.name}第 ${w.from}-${w.to} 周`).join('、'))}开放。</p></div>
      </div>
      <div class="window-banner ${win.open ? 'open' : 'closed'}">
        <span class="wb-icon">${icon(win.open ? 'transfer' : 'lock', 22)}</span>
        <div class="wb-text"><strong>${win.open ? `${esc(win.name)}开放中` : '转会窗已关闭'}</strong><span>${esc(win.message)} · 可用资金 <b>${fmt(S.cash)} 万</b> · 大名单 <b>${roster.length}/${D.MAX_ROSTER}</b></span></div>
        <span class="pill ${win.open ? 'win' : 'subtle'}">${win.open ? '可进行谈判' : '仅可查看'}</span>
      </div>
      ${tabsHtml}
      ${body}
    </div>`;
  }

  /* ======================================================================
     4. 训练与战术
     ====================================================================== */
  function modChips(mods, map) {
    return Object.keys(mods || {}).map((k) => {
      const v = mods[k];
      const label = (map || D.ROLE_META)[k] ? ((map || D.ROLE_META)[k].name || (map || D.ROLE_META)[k]) : k;
      return `<span class="mod-chip ${v >= 0 ? 'pos' : 'neg'}">${label} ${v >= 0 ? '+' : ''}${v}</span>`;
    }).join('');
  }

  function planEffectChips(plan) {
    const arr = [];
    Object.keys(plan.baseGains).forEach((a) => { arr.push(`<span class="eff-chip">${U.attrName(a)} ↑</span>`); });
    if (plan.tactic) arr.push(`<span class="eff-chip">战术熟练 +${plan.tactic}</span>`);
    if (plan.chem) arr.push(`<span class="eff-chip">默契 +${plan.chem}</span>`);
    if (plan.staminaRecover) arr.push(`<span class="eff-chip good">体能 +${plan.staminaRecover}</span>`);
    else arr.push(`<span class="eff-chip bad">体能 -${plan.staminaCost}</span>`);
    if (plan.form) arr.push(`<span class="eff-chip good">状态 +${plan.form}</span>`);
    if (plan.morale) arr.push(`<span class="eff-chip good">士气 +${plan.morale}</span>`);
    return arr.join('');
  }

  function tacticsView(S, ui) {
    const ctx = E.getTeamMatchContext(S, S.clubId);
    const fit = ctx.fit;
    const bonuses = E.getFacilityBonuses(S);
    const masteries = S.tacticMastery || {};
    const rosterPlayers = Object.values(ctx.players).filter(Boolean);
    const avg = E.getTeamAttrAverages(ctx.players);
    const currentStyle = D.STYLES[S.tactics.style];

    const styleCards = Object.values(D.STYLES).map((st) => {
      const active = S.tactics.style === st.id;
      const mastery = Math.round(masteries[st.id] || 0);
      const rfit = Math.round(E.rosterStyleFit(avg, st));
      const effFit = Math.round(U.clamp(0.55 * rfit + 0.45 * mastery + bonuses.analysisFit, 20, 98));
      const ph = st.phase;
      const tag = (label, v) => `<span class="phase-tag ${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}">${label} ${v > 0 ? '+' : ''}${v}</span>`;
      return `<button class="style-card ${active ? 'active' : ''}" data-action="setStyle" data-id="${st.id}" style="--c:${st.color}">
        <span class="sty-top"><span class="sty-glyph">${st.glyph}</span><span class="sty-title"><strong>${esc(st.name)}</strong><small>${st.en}</small></span>${active ? `<span class="sty-check">${icon('check', 15)}</span>` : ''}</span>
        <p class="sty-desc">${esc(st.desc)}</p>
        <div class="sty-phase">${tag('前期', ph.early)}${tag('中期', ph.mid)}${tag('后期', ph.late)}</div>
        <div class="sty-fit"><span>体系契合</span><div class="fit-bar">${bar(effFit, effFit >= 75 ? 'good' : effFit >= 62 ? 'mid' : 'bad')}</div><b>${effFit}</b></div>
        <div class="sty-meta"><span>熟练度 ${mastery}</span><span>阵容适配 ${rfit}</span></div>
      </button>`;
    }).join('');

    const focusCards = Object.values(D.FOCUSES).map((f) => {
      const active = S.tactics.focus === f.id;
      let fitV;
      if (!f.fitRoles) fitV = Math.round(U.clamp(66 + (ctx.avgEff - 74) * 0.6, 40, 93));
      else {
        const targetAvg = Object.keys(f.fitRoles).reduce((s, r) => s + (ctx.rawRoleEff[r] || 55) * f.fitRoles[r], 0);
        fitV = Math.round(U.clamp(66 + (targetAvg - meanRoles(ctx.rawRoleEff)) * 4 + (ctx.avgEff - 74) * 0.4, 35, 96));
      }
      return `<button class="opt-card ${active ? 'active' : ''}" data-action="setFocus" data-id="${f.id}">
        <span class="opt-top"><span class="opt-glyph">${f.glyph}</span><span class="opt-name"><strong>${esc(f.name)}</strong><small>${f.en}</small></span><span class="opt-fit">${fitV}</span></span>
        <p class="opt-desc">${esc(f.desc)}</p>
        <div class="opt-mods">${modChips(f.mods)}</div>
      </button>`;
    }).join('');

    const tempoCards = Object.values(D.TEMPOS).map((t) => {
      const active = S.tactics.tempo === t.id;
      const dot = Object.keys(t.weights).reduce((s, k) => s + (avg[k] || 0) * t.weights[k], 0);
      const fitV = Math.round(U.clamp(40 + (dot - 62) * 1.55, 28, 96));
      const mods = `<span class="mod-chip ${t.phase.early > 0 ? 'pos' : t.phase.early < 0 ? 'neg' : ''}">前期 ${t.phase.early >= 0 ? '+' : ''}${t.phase.early}</span>
        <span class="mod-chip ${t.phase.mid > 0 ? 'pos' : t.phase.mid < 0 ? 'neg' : ''}">中期 ${t.phase.mid >= 0 ? '+' : ''}${t.phase.mid}</span>
        <span class="mod-chip ${t.phase.late > 0 ? 'pos' : t.phase.late < 0 ? 'neg' : ''}">后期 ${t.phase.late >= 0 ? '+' : ''}${t.phase.late}</span>
        <span class="mod-chip">波动 ×${t.variance}</span>`;
      return `<button class="opt-card ${active ? 'active' : ''}" data-action="setTempo" data-id="${t.id}">
        <span class="opt-top"><span class="opt-glyph">${t.glyph}</span><span class="opt-name"><strong>${esc(t.name)}</strong><small>${t.en}</small></span><span class="opt-fit">${fitV}</span></span>
        <p class="opt-desc">${esc(t.desc)}</p>
        <div class="opt-mods">${mods}</div>
      </button>`;
    }).join('');

    const planCards = Object.values(D.TRAINING_PLANS).map((p) => {
      const active = S.training.plan === p.id;
      return `<button class="plan-card ${active ? 'active' : ''}" data-action="setTrainingPlan" data-id="${p.id}">
        <span class="plan-top"><span class="plan-glyph">${p.glyph}</span><span class="plan-name"><strong>${esc(p.name)}</strong><small>${esc(p.tag)}</small></span>${active ? `<span class="sty-check">${icon('check', 15)}</span>` : ''}</span>
        <p class="plan-desc">${esc(p.desc)}</p>
        <div class="plan-eff">${planEffectChips(p)}</div>
      </button>`;
    }).join('');

    const inten = D.INTENSITIES;
    const curPlan = D.TRAINING_PLANS[S.training.plan];
    const curInten = inten[S.training.intensity];
    const staminaDelta = curPlan.staminaRecover > 0
      ? curPlan.staminaRecover + bonuses.medicalRecovery + curInten.staminaMod
      : -(Math.max(0, curPlan.staminaCost - curInten.staminaMod));

    return `<div class="view tactics-view">
      <div class="page-head">
        <div><span class="kicker">TRAINING & TACTICS</span><h2>训练与战术</h2><p>战术倾向会真实进入比赛模拟：体系决定前中后期战力权重，资源重心强化对应位置，节奏影响击杀数与波动。</p></div>
        <div class="head-actions"><button class="btn ghost sm" data-action="openSimLab">${icon('target', 15)} 实战推演实验室</button><button class="btn primary sm" data-action="advance" ${ui.busy ? 'disabled' : ''}>${icon('play', 15)} 保存并前往比赛日</button></div>
      </div>

      <section class="panel fit-overview">
        <div class="fo-main">
          <div class="fo-ring" style="--p:${fit.overall}"><b>${fit.overall}</b><span>综合契合</span></div>
          <div class="fo-text">
            <span class="kicker">TACTICAL FIT</span>
            <h3>${esc(currentStyle.name)} <small>· ${esc(D.FOCUSES[S.tactics.focus].name)} · ${esc(D.TEMPOS[S.tactics.tempo].name)}</small></h3>
            <p>${esc(currentStyle.long)}</p>
          </div>
        </div>
        <div class="fo-bars">
          <div class="fo-bar"><div><span>体系契合 <small>55%</small></span><b>${fit.styleFit}</b></div>${bar(fit.styleFit, fit.styleFit >= 75 ? 'good' : 'mid')}<small>阵容适配 ${fit.rosterStyleFit} · 熟练度 ${fit.mastery}${bonuses.analysisFit ? ` · 数据中心 +${bonuses.analysisFit}` : ''}</small></div>
          <div class="fo-bar"><div><span>资源重心契合 <small>25%</small></span><b>${fit.focusFit}</b></div>${bar(fit.focusFit, fit.focusFit >= 72 ? 'good' : 'mid')}<small>资源向强势位置倾斜时收益更高</small></div>
          <div class="fo-bar"><div><span>节奏契合 <small>20%</small></span><b>${fit.tempoFit}</b></div>${bar(fit.tempoFit, fit.tempoFit >= 72 ? 'good' : 'mid')}<small>依据全队操作/对线/运营/稳定等属性计算</small></div>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head"><div><span class="kicker">PLAYSTYLE</span><h3>核心战术体系</h3></div><span class="panel-note">切换体系不会清空熟练度，但未练过的体系契合度更低</span></div>
        <div class="style-grid">${styleCards}</div>
      </section>

      <div class="tactics-two">
        <section class="panel">
          <div class="panel-head"><div><span class="kicker">RESOURCE FOCUS</span><h3>资源重心</h3></div><span class="panel-note">强化对应位置，削弱被放养位置</span></div>
          <div class="opt-grid">${focusCards}</div>
        </section>
        <section class="panel">
          <div class="panel-head"><div><span class="kicker">TEMPO</span><h3>比赛节奏</h3></div><span class="panel-note">影响击杀频率与比赛波动</span></div>
          <div class="opt-grid tempos">${tempoCards}</div>
        </section>
      </div>

      <div class="training-two">
        <section class="panel">
          <div class="panel-head"><div><span class="kicker">WEEKLY TRAINING</span><h3>本周训练计划</h3></div><span class="panel-note">每周比赛日开始时结算，伤病球员不会训练</span></div>
          <div class="plan-grid">${planCards}</div>
        </section>
        <section class="panel intensity-panel">
          <div class="panel-head"><div><span class="kicker">INTENSITY</span><h3>训练强度</h3></div></div>
          <div class="intensity-list">
            ${Object.values(inten).map((it) => `<button class="inten-card ${S.training.intensity === it.id ? 'active' : ''}" data-action="setIntensity" data-id="${it.id}">
              <span class="inten-radio"></span>
              <span class="inten-body"><strong>${esc(it.name)} <small>×${it.mult.toFixed(2)}</small></strong><small>${esc(it.desc)}</small></span>
            </button>`).join('')}
          </div>
          <div class="plan-summary">
            <span class="kicker">THIS WEEK</span>
            <h4>${curPlan.glyph} ${esc(curPlan.name)} · ${esc(curInten.name)}强度</h4>
            <div class="ps-rows">
              <div><span>成长倍率</span><b>×${curInten.mult.toFixed(2)}</b></div>
              <div><span>训练体能变化</span><b class="${staminaDelta >= 0 ? 'pos' : 'neg'}">${staminaDelta >= 0 ? '+' : ''}${Math.round(staminaDelta)}</b></div>
              <div><span>本周战术熟练度</span><b class="pos">${curPlan.tactic ? '+' + (curPlan.tactic + bonuses.analysisLevel * 0.6) * curInten.mult : '—'}</b></div>
              <div><span>训练伤病风险</span><b>${S.training.intensity === 'high' ? '较高' : S.training.intensity === 'standard' ? '常规' : '很低'}</b></div>
            </div>
            <p class="ps-note">${icon('info', 13)} 比赛还会消耗约 13 点体能；赛后自动恢复 ${13 + bonuses.medicalRecovery} 点（替补 +4）。体能低于 70 会降低实战评分，记得定期安排「体能恢复」。</p>
            <button class="btn primary wide" data-action="advance" ${ui.busy ? 'disabled' : ''}>${icon('play', 16)} ${ctaInfo(S, ui.busy).label}</button>
          </div>
        </section>
      </div>
    </div>`;
  }

  function meanRoles(obj) {
    const arr = D.ROLES.map((r) => obj[r] || 55);
    return arr.reduce((a, b) => a + b, 0) / arr.length;
  }

  /* ======================================================================
     5. 赛程与比赛
     ====================================================================== */
  function scheduleView(S, ui) {
    const tab = ui.scheduleTab || 'mine';
    const standings = E.getStandings(S);
    const myMatches = [];
    S.schedule.forEach((wk) => {
      const m = wk.matches.find((x) => x.homeId === S.clubId || x.awayId === S.clubId);
      if (m) myMatches.push(m);
    });

    const weeks = seasonWeeks(S);
    const tabs = `<div class="seg-tabs">
      <button class="seg-tab ${tab === 'mine' ? 'active' : ''}" data-action="setScheduleTab" data-tab="mine">${icon('calendar', 15)} 我的赛程 · ${myMatches.length} 场</button>
      <button class="seg-tab ${tab === 'league' ? 'active' : ''}" data-action="setScheduleTab" data-tab="league">${icon('standings', 15)} 联赛赛程</button>
    </div>`;

    let body;
    if (tab === 'mine') {
      const cards = myMatches.map((m) => {
        const oppId = E.getOpponentId(m, S.clubId);
        const opp = U.TEAM_INDEX[oppId];
        const home = m.homeId === S.clubId;
        const isNext = S.phase === 'regular' && S.week === m.week && !m.played;
        const userWon = m.played && m.winnerId === S.clubId;
        const score = m.played ? (home ? `${m.homeScore} : ${m.awayScore}` : `${m.awayScore} : ${m.homeScore}`) : '';
        const gameDiff = m.played ? (home ? m.homeScore - m.awayScore : m.awayScore - m.homeScore) : 0;
        const cls = m.played ? (userWon ? 'win' : 'loss') : isNext ? 'next' : 'future';
        let right;
        if (m.played) {
          right = `<div class="mr-result"><b class="res-${cls}">${userWon ? '胜' : '负'} <span>${score}</span></b><small>小分 ${gameDiff > 0 ? '+' : ''}${gameDiff}</small></div>
            <button class="mini-btn accent" data-action="openMatchReport" data-id="${m.id}">战报 ${icon('chevronRight', 13)}</button>`;
        } else if (isNext) {
          right = `<div class="mr-result"><span class="pill gold">本周对手</span><small>${home ? '主场' : '客场'} · BO3</small></div>
            <button class="mini-btn accent" data-action="scoutOpponent" data-team="${oppId}">赛前情报 ${icon('chevronRight', 13)}</button>`;
        } else {
          right = `<div class="mr-result"><span class="pill subtle">未开始</span><small>${home ? '主场' : '客场'} · BO3</small></div>
            <button class="mini-btn" data-action="scoutOpponent" data-team="${oppId}">预览</button>`;
        }
        return `<div class="match-row ${cls}">
          <span class="mr-week">W${m.week}</span>
          <div class="mr-opp">${crest(oppId, 34)}<div><strong>${esc(opp.name)}</strong><small>${home ? '主场' : '客场'} · 联赛第 ${standings.find((x) => x.teamId === oppId).rank}</small></div></div>
          <div class="mr-right">${right}</div>
        </div>`;
      }).join('');
      body = `<div class="my-schedule">${cards}</div>`;
    } else {
      const round = U.clamp(ui.scheduleRound || (S.phase === 'regular' ? S.week : weeks), 1, weeks);
      const wk = S.schedule[round - 1] || { matches: [] };
      const chips = Array.from({ length: weeks }, (_, i) => i + 1).map((n) => `<button class="round-chip ${n === round ? 'active' : ''} ${S.phase === 'regular' && n === S.week ? 'current' : ''}" data-action="setScheduleRound" data-round="${n}">${n}<small>周</small></button>`).join('');
      const rows = wk.matches.map((m) => {
        const h = U.TEAM_INDEX[m.homeId], a = U.TEAM_INDEX[m.awayId];
        const userIn = m.homeId === S.clubId || m.awayId === S.clubId;
        const played = m.played;
        return `<div class="fixture ${userIn ? 'user' : ''} ${played ? 'played' : ''}">
          <div class="fx-team home ${played && m.winnerId === m.homeId ? 'winner' : ''}">${played && m.winnerId === m.homeId ? `<span class="fx-w">${icon('check', 13)}</span>` : ''}<span>${esc(h.name)}</span>${crest(m.homeId, 26)}</div>
          <div class="fx-mid">${played ? `<b>${m.homeScore} : ${m.awayScore}</b><small>BO3</small>` : `<span>VS</span><small>未开始</small>`}</div>
          <div class="fx-team away ${played && m.winnerId === m.awayId ? 'winner' : ''}">${crest(m.awayId, 26)}<span>${esc(a.name)}</span>${played && m.winnerId === m.awayId ? `<span class="fx-w">${icon('check', 13)}</span>` : ''}</div>
        </div>`;
      }).join('');
      body = `<section class="panel league-schedule">
        <div class="round-strip">${chips}</div>
        <div class="fixture-list">${rows}</div>
      </section>`;
    }

    let playoffBanner = '';
    if (S.phase === 'playoffs') {
      const round = S.playoffs.rounds[S.playoffs.round];
      playoffBanner = `<div class="window-banner open playoff-banner"><span class="wb-icon">${icon('standings', 22)}</span><div class="wb-text"><strong>季后赛进行中 · ${esc(round ? round.name : '')}</strong><span>常规赛赛果已全部归档；季后赛对阵与战报请在积分榜页面查看。</span></div><button class="btn ghost sm" data-action="nav" data-view="standings" data-tab="bracket">查看对阵图</button></div>`;
    } else if (S.phase === 'offseason') {
      playoffBanner = `<div class="window-banner closed"><span class="wb-icon">${icon('medal', 22)}</span><div class="wb-text"><strong>第 ${S.season} 赛季已结束</strong><span>开启新赛季后会按当年联赛规模生成全新的双循环赛程。</span></div><button class="btn ghost sm" data-action="showSeasonSummary">查看赛季总结</button></div>`;
    }

    return `<div class="view schedule-view">
      <div class="page-head">
        <div><span class="kicker">SCHEDULE & RESULTS</span><h2>赛程与比赛</h2><p>${S.teams.length} 支战队进行 ${weeks} 轮双循环常规赛${S.teams.length % 2 ? '（奇数队数时每周 1 队轮空）' : ''}，前 6 名晋级季后赛。点击已结束的比赛查看完整战报。</p></div>
        <div class="head-actions">${S.phase === 'regular' ? `<button class="btn primary sm" data-action="advance" ${ui.busy ? 'disabled' : ''}>${icon('play', 15)} ${esc(ctaInfo(S, ui.busy).label)}</button>` : ''}</div>
      </div>
      ${playoffBanner}
      ${tabs}
      ${body}
    </div>`;
  }

  /* ======================================================================
     6. 积分榜与季后赛
     ====================================================================== */
  function teamShort(teamId, cls) {
    const t = U.TEAM_INDEX[teamId];
    if (!t) return `<span class="tbd ${cls || ''}">待定</span>`;
    return `<span class="team-inline ${cls || ''}">${crest(teamId, 24)}<span>${esc(t.name)}</span></span>`;
  }

  function seriesCard(ps, S, opts) {
    opts = opts || {};
    const userIn = ps.homeId === S.clubId || ps.awayId === S.clubId;
    const hw = ps.played && ps.winnerId === ps.homeId;
    const aw = ps.played && ps.winnerId === ps.awayId;
    const hasReport = ps.played && userIn && S.matchReports && S.matchReports[ps.id];
    const row = (teamId, seed, wins, isWinner, side) => {
      const t = teamId ? U.TEAM_INDEX[teamId] : null;
      return `<div class="bs-row ${side} ${isWinner ? 'winner' : ''} ${t && t.id === S.clubId ? 'me' : ''}">
        <span class="bs-seed">${seed || '·'}</span>
        ${teamId ? crest(teamId, 24) : `<span class="bs-ghost">${icon('shield', 14)}</span>`}
        <span class="bs-name">${t ? esc(t.name) : '待定'}</span>
        <span class="bs-score">${ps.played ? wins : ''}</span>
      </div>`;
    };
    return `<div class="bracket-series ${ps.played ? 'done' : ''} ${userIn ? 'user' : ''}">
      <div class="bs-head"><span>BO${ps.bestOf}</span>${userIn ? '<b>你的比赛</b>' : ''}<span>${ps.played ? '已结束' : '未开始'}</span></div>
      ${row(ps.homeId, ps.homeSeed, ps.homeWins, hw, 'home')}
      ${row(ps.awayId, ps.awaySeed, ps.awayWins, aw, 'away')}
      ${hasReport ? `<button class="mini-btn accent bs-report" data-action="openMatchReport" data-id="${ps.id}">${icon('book', 13)} 查看战报</button>` : ''}
    </div>`;
  }

  function bracketView(S) {
    if (!S.playoffs) {
      return `<section class="panel">${emptyState('standings', '季后赛对阵尚未产生', `常规赛 ${seasonWeeks(S)} 轮结束后，积分榜前 6 名将晋级季后赛：1/4 决赛 → 半决赛 → 总决赛 BO5。`)}</section>`;
    }
    const po = S.playoffs;
    const fmt = po.format || (E.formatForYear ? E.formatForYear(S.year) : null) || {};
    const verified = po.formatVerified === true || fmt.verified === true;
    const formatLabel = po.formatLabel || (verified ? (fmt.rounds || '赛制待考') : '赛制待考');
    const splitName = po.splitName || fmt.split || '春季/夏季';
    const formatNote = po.formatNote || (verified ? (fmt.rounds || '') : `${fmt.rounds || '赛制待考'} · 待双源核实`);
    const champion = S.phase === 'offseason' ? (S.seasonSummary ? S.seasonSummary.championId : po.rounds[2].series[0].winnerId) : null;
    const qf = po.rounds[0].series.map((s) => seriesCard(s, S)).join('');
    const sf = po.rounds[1].series.map((s) => seriesCard(s, S)).join('');
    const fin = seriesCard(po.rounds[2].series[0], S);
    const trophy = (E.getTrophyDetails ? E.getTrophyDetails(S).slice(-1)[0] : null) || null;
    const sumAwards = (S.seasonSummary && S.seasonSummary.awards) || {};
    const finalsScore = (trophy && trophy.finalsScore) || (S.seasonSummary && S.seasonSummary.finalsScore) || '—';
    const fmvpName = (trophy && trophy.fmvpName) || (sumAwards.finalsMvp && sumAwards.finalsMvp.name) || '—';
    const headCoach = (trophy && trophy.headCoach) || '—';
    const gauntletHtml = po.gauntlet ? (() => {
      const g = po.gauntlet;
      const rows = g.rounds[0].series.map((ps) => {
        const hn = ps.homeId && U.TEAM_INDEX[ps.homeId] ? U.TEAM_INDEX[ps.homeId].name : '待定';
        const an = ps.awayId && U.TEAM_INDEX[ps.awayId] ? U.TEAM_INDEX[ps.awayId].name : '待定';
        return `<div class="v12-gauntlet-row"><span class="v12-min0 v12-ellipsis">${esc(hn)} <b>${ps.played ? `${ps.homeWins}:${ps.awayWins}` : 'vs'}</b> ${esc(an)}</span><span class="v12-tag ${ps.played ? 'good' : ''}">${ps.played ? '已结束' : '待进行'}</span></div>`;
      }).join('');
      const seedTxt = g.done && g.worldSeeds.length
        ? `3 号种子 ${esc(g.worldSeeds[0] && U.TEAM_INDEX[g.worldSeeds[0]] ? U.TEAM_INDEX[g.worldSeeds[0]].name : '—')} · 4 号种子 ${esc(g.worldSeeds[1] && U.TEAM_INDEX[g.worldSeeds[1]] ? U.TEAM_INDEX[g.worldSeeds[1]].name : '—')}`
        : '资格赛进行中 · 决定全球总决赛 3/4 号种子';
      return `<div class="v12-gauntlet-card"><div class="v12-gauntlet-head"><strong>赛区资格赛（冒泡赛） · BO${g.bestOf}</strong><span class="v12-tag gold">${seedTxt}</span></div>${rows}</div>`;
    })() : '';
    return `<div class="bracket-wrap v12-root">
      <div class="v12-bracket-format">
        <div class="v12-min0"><span class="kicker">游戏内季后赛推演（三轮浓缩） · ${S.year} · ${esc(splitName)}</span><strong>${esc(formatLabel)}</strong><small class="muted v12-ellipsis" title="游戏内推演映射与史实档案分离">${esc(fmt.note || formatNote)}</small></div>
        <div class="v12-flex" style="gap:6px;flex-wrap:wrap">
          <span class="v12-tag ${verified ? 'good' : 'gold'}">${verified ? '赛制已核实' : '浓缩推演 · 赛制待考'}</span>
          <button class="btn sm ghost" data-action="openFinalReport" data-year="${S.year}" data-tab="format">${icon('book', 13)} LPL 真实赛制档案</button>
        </div>
      </div>
      ${champion ? `<div class="champion-banner">
        <div class="cb-glow"></div>
        ${crest(champion, 74)}
        <div class="cb-text"><span class="kicker">SEASON ${S.season} CHAMPIONS</span><h2>${esc(U.TEAM_INDEX[champion].name)}</h2><p>${esc(U.TEAM_INDEX[champion].motto)} · 捧起第 ${S.season} 赛季召唤师杯</p></div>
        <div class="v12-champion-meta"><span>决赛 <b>${esc(finalsScore)}</b></span><span>FMVP <b>${esc(fmvpName)}</b></span><span>主教练 <b>${esc(headCoach)}</b></span></div>
        ${S.seasonSummary && S.seasonSummary.championId === S.clubId ? `<div class="cb-badge">${icon('star', 16)} 你的冠军</div>` : ''}
        ${S.seasonSummary ? `<button class="btn sm primary v12-ceremony-btn" data-action="openTrophyCeremony">${icon('medal', 14)} 颁奖仪式</button>` : ''}
      </div>` : ''}
      <div class="bracket-scroll">
        <div class="bracket">
          <div class="bracket-col">
            <div class="bc-head"><span>1/4 决赛${po.rounds[0].series.length > 2 ? ` · ${po.rounds[0].series.length} 场` : ''}</span><small>BO${po.rounds[0].bestOf} · 第 ${po.round === 0 ? '进行中' : '结束'}</small></div>
            <div class="bc-series">${qf}</div>
          </div>
          <div class="bracket-col">
            <div class="bc-head"><span>半决赛</span><small>BO${po.rounds[1].bestOf}</small></div>
            <div class="bc-series">${sf}</div>
          </div>
          <div class="bracket-col">
            <div class="bc-head"><span>总决赛</span><small>BO${po.rounds[2].bestOf}</small></div>
            <div class="bc-series">${fin}</div>
          </div>
        </div>
      </div>
      ${gauntletHtml}
      <p class="bracket-note">${icon('info', 14)} ${verified ? `季后赛规则：${esc(formatLabel)} · ${esc(splitName)}，高顺位种子拥有主场优势（战力 +0.5）。` : '赛制待考：当前按 1.1.x 通用六强单败规则推演（1/4 决赛 BO3 → 半决赛 BO3 → 总决赛 BO5），史实赛制待双源核实后启用。'}</p>
    </div>`;
  }

  function standingsView(S, ui) {
    const phase = S.phase;
    const tab = ui.standingsTab || (phase === 'regular' ? 'table' : 'bracket');
    const standings = E.getStandings(S);
    const tabs = `<div class="seg-tabs">
      <button class="seg-tab ${tab === 'table' ? 'active' : ''}" data-action="setStandingsTab" data-tab="table">${icon('standings', 15)} 常规赛积分榜</button>
      <button class="seg-tab ${tab === 'bracket' ? 'active' : ''}" data-action="setStandingsTab" data-tab="bracket">${icon('medal', 15)} 季后赛对阵 ${phase !== 'regular' ? `<span class="dot-badge"></span>` : ''}</button>
    </div>`;

    let body = '';
    if (tab === 'table') {
      const rows = standings.map((s) => {
        const t = U.TEAM_INDEX[s.teamId];
        const recentW = s.recent.slice(-5).filter((x) => x === 'W').length;
        const status = !s.played ? ['neutral', '未出战'] : recentW >= 4 ? ['hot', '火热'] : recentW === 3 ? ['warm', '回暖'] : recentW <= 1 ? ['cold', '低迷'] : ['steady', '平稳'];
        const winPct = s.played ? Math.round((s.wins / s.played) * 100) + '%' : '—';
        return `<tr class="${s.teamId === S.clubId ? 'me' : ''} ${s.rank <= 6 ? 'po-row' : ''}" data-action="openTeam" data-team="${s.teamId}">
          <td><span class="rank-num ${s.rank <= 6 ? 'po' : ''}">${s.rank}</span></td>
          <td><div class="tbl-team">${crest(s.teamId, 30)}<div><strong>${esc(t.name)}</strong><small>${t.id} · ${esc(t.city)}</small></div>${s.teamId === S.clubId ? '<span class="you-tag">你</span>' : ''}</div></td>
          <td class="num"><b>${s.wins}</b> <small>- ${s.losses}</small></td>
          <td class="num">${winPct}</td>
          <td class="num"><b class="${s.gameDiff > 0 ? 'pos' : s.gameDiff < 0 ? 'neg' : ''}">${s.gameDiff > 0 ? '+' : ''}${s.gameDiff}</b></td>
          <td class="num"><small>${s.killsFor} / ${s.killsAgainst}</small></td>
          <td>${formDots(s.recent.join(''), 5)}</td>
          <td><span class="status-pill st-${status[0]}">${status[1]}</span></td>
          <td>${icon('chevronRight', 15, 'row-arrow')}</td>
        </tr>${s.rank === Math.min(6, standings.length - 1) && standings.length > 6 ? `<tr class="cut-row"><td colspan="9"><span>季后赛晋级线 · 前 6 名晋级</span></td></tr>` : ''}`;
      }).join('');
      body = `<section class="panel standings-panel">
        <div class="standings-meta"><span>${icon('info', 14)} 排名规则：胜场数 &gt; 小分差 &gt; 相互战绩 &gt; 击杀差</span><span>点击任意战队查看阵容与战术</span></div>
        <div class="table-wrap">
          <table class="data-table standings-table">
            <thead><tr><th>排名</th><th>战队</th><th>胜 - 负</th><th>胜率</th><th>小分</th><th>击杀 / 死亡</th><th>近 5 场</th><th>状态</th><th></th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </section>`;
    } else {
      body = bracketView(S);
    }
    return `<div class="view standings-view">
      <div class="page-head">
        <div><span class="kicker">STANDINGS & PLAYOFFS</span><h2>积分榜与季后赛</h2><p>常规赛前 6 名进入季后赛。每一场胜负、每一个小分，都可能决定你的季后赛命运。</p></div>
      </div>
      ${tabs}
      ${body}
    </div>`;
  }

  /* ======================================================================
     7. 财务与设施
     ====================================================================== */
  function financeView(S, ui) {
    const fin = E.getWeeklyFinance(S);
    const bonuses = E.getFacilityBonuses(S);
    const levels = Object.values(S.facilities).reduce((a, b) => a + b, 0);
    const maxFlow = Math.max(fin.sponsor, fin.merch, fin.payroll, fin.upkeep, 1);
    const flowRow = (label, value, kind, sub) => {
      const pct = Math.round((Math.abs(value) / maxFlow) * 100);
      return `<div class="flow-row">
        <span class="flow-label">${label}${sub ? `<small>${sub}</small>` : ''}</span>
        <div class="flow-bar"><i class="${kind}" style="width:${Math.max(4, pct)}%"></i></div>
        <b class="flow-val ${value >= 0 ? 'pos' : 'neg'}">${value >= 0 ? '+' : '−'}${fmt(Math.abs(value))}</b>
      </div>`;
    };
    const facCards = D.FACILITIES.map((f) => {
      const lv = S.facilities[f.id];
      const cost = E.getUpgradeCost(S, f.id);
      const can = cost != null && S.cash >= cost;
      const nextTxt = lv < 5 ? E.facilityEffectText(f.id, lv + 1) : '已达最高等级';
      return `<div class="facility-card" style="--fc:${f.color}">
        <div class="fa-top">
          <span class="fa-glyph">${f.glyph}</span>
          <div class="fa-name"><strong>${esc(f.name)}</strong><span>Lv.${lv} · ${esc(f.levelNames[lv - 1])}</span></div>
          ${pips(lv, 5)}
        </div>
        <p class="fa-desc">${esc(f.desc)}</p>
        <div class="fa-effects">
          <div class="fa-eff current"><span>当前效果</span><b>${esc(E.facilityEffectText(f.id, lv))}</b></div>
          ${lv < 5 ? `<div class="fa-eff next"><span>升级后</span><b>${esc(nextTxt)}</b></div>` : ''}
        </div>
        <div class="fa-foot">
          ${lv < 5 ? `<span class="fa-cost">${icon('wallet', 14)} 升级费用 <b>${fmt(cost)} 万</b></span><button class="btn sm ${can ? 'primary' : 'ghost'}" data-action="upgradeFacility" data-id="${f.id}" ${can ? '' : 'disabled'}>${can ? '升级设施' : (S.cash < cost ? '资金不足' : '已满级')}</button>` : `<span class="fa-max">${icon('check', 14)} 已升至顶级</span>`}
        </div>
      </div>`;
    }).join('');

    return `<div class="view finance-view">
      <div class="page-head">
        <div><span class="kicker">FINANCE & FACILITIES</span><h2>财务与设施</h2><p>赞助与周边是稳定收入，薪资与设施维护是每周固定支出。合理投资设施，让每一分钱都变成胜场。</p></div>
      </div>

      <div class="fin-stats">
        <div class="fin-tile"><span class="st-ico">${icon('wallet', 17)}</span><span class="st-label">可用资金</span><b class="st-val ${S.cash < 0 ? 'neg' : ''}">${fmt(S.cash)} <small>万</small></b><span class="st-sub">财务目标：赛季末 ≥ ${fmt(S.objectives.financeTarget)} 万</span></div>
        <div class="fin-tile"><span class="st-ico">${icon('trend', 17)}</span><span class="st-label">本周预计净现金流</span><b class="st-val ${fin.net >= 0 ? 'pos' : 'neg'}">${signed(fin.net, ' 万')}</b><span class="st-sub">${fin.net >= 0 ? '经营健康，现金流为正' : '每周亏损，注意控制薪资与开支'}</span></div>
        <div class="fin-tile"><span class="st-ico">${icon('roster', 17)}</span><span class="st-label">年度薪资总额</span><b class="st-val">${fmt(fin.totalSalary)} <small>万</small></b><span class="st-sub">按 ${seasonWeeks(S)} 周均摊 · 每周 ${fmt(fin.payroll)} 万</span></div>
        <div class="fin-tile"><span class="st-ico">${icon('settings', 17)}</span><span class="st-label">设施总等级</span><b class="st-val">${levels} <small>/ 25</small></b><span class="st-sub">每周维护费 ${fmt(fin.upkeep)} 万</span></div>
      </div>

      <div class="fin-two">
        <section class="panel chart-panel">
          <div class="panel-head"><div><span class="kicker">CASH TREND</span><h3>资金走势</h3></div><span class="panel-note">每周末结算后</span></div>
          ${U.financeChart(S.financeHistory)}
        </section>
        <section class="panel flow-panel">
          <div class="panel-head"><div><span class="kicker">WEEKLY CASH FLOW</span><h3>本周收支结构</h3></div><span class="pill ${fin.net >= 0 ? 'win' : 'loss'}">${signed(fin.net, ' 万')}</span></div>
          <div class="flow-list">
            ${flowRow('赞助收入', fin.sponsor, 'in', `声望 ${U.TEAM_INDEX[S.clubId].rep} · 商务加成 +${Math.round(bonuses.businessIncome * 100)}%`)}
            ${flowRow('周边收入', fin.merch, 'in', `粉丝热度 ${Math.round(S.fanbase)} · 商务加成 +${Math.round(bonuses.businessIncome * 100)}%`)}
            ${flowRow('选手薪资', -fin.payroll, 'out', `${E.getUserRoster(S).length} 名选手 · 年薪 / ${seasonWeeks(S)}`)}
            ${flowRow('设施与青训', -fin.upkeep, 'out', `设施 ${levels} × 3 万${fin.academyCost ? ` + 青训 ${fmt(fin.academyCost)} 万` : ''}`)}
          </div>
          <div class="flow-total"><span>预计净现金流</span><b class="${fin.net >= 0 ? 'pos' : 'neg'}">${signed(fin.net, ' 万')}</b></div>
          <div class="flow-next"><span>结算后预计资金</span><b>${fmt(S.cash + fin.net)} 万</b></div>
          <p class="flow-note">${icon('info', 13)} 赛季末还会根据最终排名发放 110 - 1800 万不等的赛季奖金。</p>
        </section>
      </div>

      <section class="panel facilities-panel">
        <div class="panel-head"><div><span class="kicker">CLUB FACILITIES</span><h3>俱乐部设施</h3></div><span class="panel-note">每次升级立即生效，并小幅提升董事会信心（+1）</span></div>
        <div class="facility-grid">${facCards}</div>
      </section>
    </div>`;
  }

  /* ======================================================================
     8. 青训体系
     ====================================================================== */
  function youthProgress(p) {
    const start = 42;
    const pct = Math.round(U.clamp((p.ovr - start) / Math.max(1, p.potential - start) * 100, 2, 100));
    return `<div class="yp-bar" title="能力 ${p.ovr} / 潜力 ${p.potential}"><i style="width:${pct}%"></i></div>`;
  }

  function youthGrade(p) {
    if (p.potential >= 88) return { g: 'S', label: '天才苗子' };
    if (p.potential >= 82) return { g: 'A', label: '精英苗子' };
    if (p.potential >= 76) return { g: 'B', label: '优质苗子' };
    return { g: 'C', label: '潜力可塑' };
  }

  function youthStage(p, info) {
    if (p.ready) return { label: '可晋升', cls: 'ready' };
    if (p.ovr >= (info.promoteMinOvr || 66) - 4) return { label: '冲刺', cls: 'sprint' };
    const ratio = (p.ovr - 42) / Math.max(1, (p.potential || 70) - 42);
    if (ratio >= 0.55) return { label: '成型', cls: 'formed' };
    return { label: '苗子', cls: 'seed' };
  }

  function youthFocusFit(p, focus) {
    const gains = (focus && focus.gains) || {};
    const keys = Object.keys(gains);
    let score = 0, max = 0;
    keys.forEach((k) => {
      const w = gains[k] || 0;
      score += (p.attrs && p.attrs[k] ? p.attrs[k] : 50) * w;
      max += 100 * w;
    });
    const pct = max > 0 ? Math.round(score / max * 100) : 50;
    return pct >= 62 ? { label: '契合方向', cls: 'good' } : pct >= 55 ? { label: '可塑性强', cls: 'mid' } : { label: '需打磨', cls: 'low' };
  }

  function academyView(S, ui) {
    const info = E.getAcademyInfo(S);
    const A = info.config;
    const prog = info.program;
    const tiers = D.ACADEMY_TIERS;
    const league = D.leagueForYear(S.leagueTier || 'lpl', S.year);
    const squad = S.youthSquad || [];
    const intake = S.youthIntake;
    const history = (S.promotionHistory || []).slice().reverse();
    const readyList = squad.filter((p) => p.ready);
    const scrims = info.scrimHistory.slice().reverse();
    const scrimWins = scrims.filter((x) => x.win).length;
    const summary = info.lastDevSummary;
    const pendingCands = intake ? intake.candidates.filter((p) => !intake.signed.includes(p.id)).length : 0;
    const stageIndex = A.level <= 0 ? 0 : pendingCands > 0 ? 1 : squad.length > 0 ? 2 : 3;

    const tierPips = tiers.map((t) => `<div class="at-tier ${t.level === A.level ? 'cur' : ''} ${t.level < A.level ? 'done' : ''}" style="--atc:${A.level >= t.level ? 'var(--gold)' : 'var(--line-2)'}">
      <span class="at-num">${t.level === 0 ? '—' : 'Lv.' + t.level}</span><strong>${esc(t.name)}</strong><small>${esc(t.effect)}</small>
    </div>`).join('');

    const optionGroup = (key, title, hint, items, current, labelFn, subFn) => `<div class="ac-opt">
      <div class="aco-head"><strong>${title}</strong><small>${hint}</small></div>
      <div class="aco-btns">${items.map((it) => `<button class="aco-btn ${current === it.id ? 'on' : ''}" data-action="setAcademyOption" data-key="${key}" data-val="${it.id}" ${current === it.id ? 'disabled' : ''}>
        <b>${esc(labelFn(it))}</b><small>${esc(subFn(it))}</small></button>`).join('')}</div>
    </div>`;

    const candidateCards = intake ? intake.candidates.map((p) => {
      const signed = intake.signed.includes(p.id);
      const cost = E.youthSigningCost(p);
      const can = !signed && info.slotsLeft > 0 && S.cash >= cost;
      const grade = youthGrade(p);
      const fit = youthFocusFit(p, info.focus);
      const mini = ['mech', 'lane', 'fight', 'macro'].map((a) => `<span><i>${esc(D.ATTR_META[a].name.slice(0, 2))}</i><b>${Math.round((p.attrs && p.attrs[a]) || 50)}</b></span>`).join('');
      return `<div class="cand-card ${signed ? 'signed' : ''}" style="--rc:${D.ROLE_META[p.role].color}">
        <div class="ya-cand-head"><span class="ya-grade g-${grade.g}"><b>${grade.g}</b><small>${grade.label}</small></span><span class="ya-fit ${fit.cls}">${fit.label}</span></div>
        <div class="cand-top">${avatar(p, 34)}<div><strong>${esc(p.name)}</strong><small>${D.ROLE_META[p.role].name} · ${p.age} 岁 · ${esc((D.TRAITS[p.trait] || D.TRAITS.none).name)}</small></div>${ovrBadge(p.ovr)}</div>
        <div class="cand-stats"><span>潜力 <b class="gold-text">${p.potential}</b></span><span>特质 <b>${esc(D.TRAITS[p.trait] ? D.TRAITS[p.trait].name : '—')}</b></span></div>
        <div class="ya-mini-attr">${mini}</div>
        ${youthProgress(p)}
        <div class="cand-foot"><span>${icon('wallet', 13)} 签约费 <b>${fmt(cost)} 万</b></span>
          <button class="btn sm ${can ? 'primary' : 'ghost'}" data-action="signYouth" data-pid="${p.id}" ${can ? '' : 'disabled'}>${signed ? '已签下' : info.slotsLeft <= 0 ? '名额已满' : S.cash < cost ? '资金不足' : '签下'}</button></div>
      </div>`;
    }).join('') : '';

    const squadRows = squad.map((p) => {
      const full = info.rosterCount >= info.maxRoster;
      const st = youthStage(p, info);
      const last = (p.devLog || []).slice(-1)[0];
      const delta = last ? (last.after - last.before) : 0;
      return `<tr class="${p.ready ? 'ready-row' : ''}">
        <td><button class="player-link" data-action="youthDetail" data-pid="${p.id}">${avatar(p, 30)}<span><b>${esc(p.name)}</b><small>${p.age} 岁 · 第 ${p.joinedSeason} 赛季加入</small></span></button></td>
        <td>${roleCell(p.role)}</td>
        <td class="num"><b>${p.ovr}</b><small class="cell-sub">/ ${p.potential}</small></td>
        <td><div class="yp-cell">${youthProgress(p)}<small>${Math.round(U.clamp((p.ovr - 42) / Math.max(1, p.potential - 42) * 100, 0, 100))}%</small></div></td>
        <td><span class="ya-stage ${st.cls}">${st.label}</span></td>
        <td class="num">${p.academyGames || 0}<small class="cell-sub">${last ? ` · ${delta >= 0 ? '+' : ''}${delta.toFixed(1)}` : ''}</small></td>
        <td class="row-actions">
          <button class="btn ghost xs" data-action="openRenameYouth" data-pid="${p.id}" title="修改选手 ID">${icon('user', 13)} 改名</button>
          <button class="btn ghost xs" data-action="focusTrainYouth" data-pid="${p.id}" title="${esc(prog.name)}（${prog.cost} 万）">${icon('bolt', 13)} 特训</button>
          <button class="btn sm ${p.ready && !full ? 'primary' : 'ghost'}" data-action="promoteYouth" data-pid="${p.id}" ${p.ready && !full ? '' : 'disabled'}>${icon('arrowUp', 13)} 晋升</button>
          <button class="icon-btn tiny" data-action="releaseYouth" data-pid="${p.id}" title="放弃">${icon('close', 14)}</button>
        </td>
      </tr>`;
    }).join('');

    const readyCards = readyList.map((p) => {
      const st = youthStage(p, info);
      const tail = (p.devLog || []).slice(-3).map((d) => `<span class="devlog-chip ${d.brk ? 'brk' : ''}">S${d.season}·W${d.week} +${Math.max(0, d.after - d.before).toFixed(2)}</span>`).join('');
      return `<div class="ya-ready-card" style="--rc:${D.ROLE_META[p.role].color}">
        <div class="ya-ready-top">${avatar(p, 38)}<div><strong>${esc(p.name)}</strong><small>${D.ROLE_META[p.role].name} · ${p.age} 岁 · ${esc((D.TRAITS[p.trait] || D.TRAITS.none).name)}</small></div><span class="ya-stage ready">${st.label}</span></div>
        <div class="ya-ready-stats"><span>能力 <b>${p.ovr}</b> / 潜力 <b class="gold-text">${p.potential}</b></span><span>梯队赛 <b>${p.academyGames || 0}</b> 场</span></div>
        ${tail ? `<div class="devlog-row">${tail}</div>` : ''}
        <button class="btn ghost xs" data-action="youthDetail" data-pid="${p.id}">${icon('star', 12)} 查看成长档案</button>
      </div>`;
    }).join('');

    const scrimList = scrims.slice(0, 6).map((s) => `<span class="ya-scrim-item ${s.win ? 'win' : 'loss'}" title="第 ${s.season} 赛季第 ${s.week} 周 · ${esc(s.opponent)}"><b>${esc(s.score)}</b><small>${s.win ? '胜' : '负'} ${esc(s.opponent)}</small></span>`).join('');

    const historyRows = history.map((h) => `<tr>
      <td class="num">S${h.season} · W${h.week}</td>
      <td><b>${esc(h.name)}</b> <span class="ya-alumni">青训出身</span></td>
      <td>${roleCell(h.role)}</td>
      <td class="num">${h.age} 岁</td>
      <td class="num"><b>${h.ovr}</b> / ${h.potential}</td>
      <td class="num">${h.academyGames || 0} 场</td>
      <td><span class="pill subtle">${esc(h.source || '青训梯队')}</span></td>
    </tr>`).join('');

    const flow = [
      { n: '01', t: '建设基地', d: `Lv.${A.level} ${esc(info.tier.name)}`, on: stageIndex === 0 },
      { n: '02', t: '球探试训', d: pendingCands ? `${pendingCands} 名候选待签约` : `${info.scouting.name} · ${info.scoutCost} 万/次`, on: stageIndex === 1 },
      { n: '03', t: '在训培养', d: `${squad.length} 名苗子 · ${esc(prog.name)}`, on: stageIndex === 2 },
      { n: '04', t: '晋升一队', d: `${info.promoted} 人已转正`, on: stageIndex === 3 }
    ];
    const flowHTML = flow.map((f, i) => `${i ? icon('chevronRight', 16) : ''}<div class="${f.on ? 'cur' : ''}"><b>${f.n}</b><strong>${f.t}</strong><span>${f.d}</span></div>`).join('');

    const ldl = info.ldl;
    const ldlSlots = D.ROLES.map((role, idx) => {
      const p = ldl.lineup[idx] || null;
      return `<button class="ldl-slot ${p ? 'filled' : 'empty'}" data-action="pickLdlSlot" data-role="${role}" style="--rc:${D.ROLE_META[role].color}">
        <span class="ldl-slot-role">${esc(D.ROLE_META[role].name)}</span>
        ${p ? `${avatar(p, 36)}<strong>${esc(p.name)}</strong><small>OVR ${p.ovr} · 潜力 ${p.potential}</small>` : `<span class="ldl-slot-plus">${icon('plus', 18)}</span><strong>待指派</strong><small>点击选择苗子</small>`}
      </button>`;
    }).join('');
    const ldlResults = ldl.results.slice(0, 6).map((r) => `<span class="ldl-res ${r.win ? 'win' : 'loss'}" title="第 ${r.round} 轮 · ${r.home ? '主场' : '客场'} · 我方均分 ${r.ourOvr} vs ${r.oppOvr}"><b>R${r.round}</b><em>${esc(r.score)}</em><small>${r.win ? '胜' : '负'} ${esc(r.opponentName)}</small></span>`).join('');
    const ldlNote = A.level < D.YOUTH_LDL.minTier
      ? `将青训梯队升级至「${esc(D.ACADEMY_TIERS[D.YOUTH_LDL.minTier].name)}」后开放 LDL 分部，与 11 支 LDL 队打完整 22 轮双循环。`
      : !ldl.ready
        ? `签下至少 ${D.YOUTH_LDL.lineupSize} 名苗子并指派五个位置后，每周比赛日自动参加一轮 LDL 联赛（当前 ${squad.length}/${D.YOUTH_LDL.lineupSize} 人，已指派 ${ldl.lineup.filter(Boolean).length}/${D.YOUTH_LDL.lineupSize}）。`
        : `每周比赛日自动出战 LDL（或点「直播下一轮」亲自看 OB、BP 与指挥）：首发苗子额外获得比赛经验、评分与高光；赛季结算颁发最佳新秀与最佳阵容，前三名提升俱乐部声望与董事会信心。`;

    // 可选三队（预备队）
    const third = info.thirdTeam;
    const tConfig = third.config;
    const tEnabled = third.enabled;
    const tCands = tConfig.intake ? (tConfig.intake.candidates || []).filter((p) => !(tConfig.intake.signed || []).includes(p.id)) : [];
    const tCandCards = tCands.map((p) => {
      const cost = E.thirdTeamSigningCost(p);
      const can = tEnabled && third.slotsLeft > 0 && S.cash >= cost;
      return `<div class="tt-cand" style="--rc:${D.ROLE_META[p.role].color}">
        <div class="tt-cand-top">${avatar(p, 32)}<div><strong>${esc(p.name)}</strong><small>${D.ROLE_META[p.role].name} · ${p.age} 岁 · ${esc((D.TRAITS[p.trait] || D.TRAITS.none).name)}</small></div>${ovrBadge(p.ovr)}</div>
        <div class="tt-cand-meta"><span>潜力 <b class="gold-text">${p.potential}</b></span><span>签约费 <b>${fmt(cost)} 万</b></span></div>
        <button class="btn sm ${can ? 'primary' : 'ghost'}" data-action="signThirdTeam" data-pid="${p.id}" ${can ? '' : 'disabled'}>${third.slotsLeft <= 0 ? '名额已满' : S.cash < cost ? '资金不足' : '签下'}</button>
      </div>`;
    }).join('');
    const tSquadRows = tConfig.squad.map((p) => {
      const last = (p.devLog || []).slice(-1)[0];
      const delta = last ? (last.after - last.before) : 0;
      const canPromote = tEnabled && p.ready && info.slotsLeft > 0;
      return `<tr>
        <td><button class="player-link" data-action="youthDetail" data-pid="${p.id}">${avatar(p, 28)}<span><b>${esc(p.name)}</b><small>${p.age} 岁 · 预备队</small></span></button></td>
        <td>${roleCell(p.role)}</td>
        <td class="num"><b>${p.ovr}</b><small class="cell-sub">/ ${p.potential}</small></td>
        <td class="num">${p.thirdGames || 0}<small class="cell-sub">${last ? ` · ${delta >= 0 ? '+' : ''}${delta.toFixed(2)}` : ''}</small></td>
        <td>${p.ready ? '<span class="ya-stage ready">可选拔</span>' : '<span class="ya-stage growing">培养中</span>'}</td>
        <td class="row-actions">
          <button class="btn sm ${canPromote ? 'primary' : 'ghost'}" data-action="promoteThirdToSecond" data-pid="${p.id}" ${canPromote ? '' : 'disabled'}>${icon('arrowUp', 13)} 选拔进二队</button>
          <button class="icon-btn tiny" data-action="releaseThirdTeam" data-pid="${p.id}" title="放弃">${icon('close', 14)}</button>
        </td>
      </tr>`;
    }).join('');
    const tNote = !third.unlocked
      ? `将青训基地升至「${esc(D.ACADEMY_TIERS[D.THIRD_TEAM.unlockTier].name)}」后，可选择性开设三队（预备队），以 ${fmt(D.THIRD_TEAM.setupCost)} 万启动、${fmt(D.THIRD_TEAM.weeklyCost)} 万/周运营。`
      : !tEnabled
        ? `三队为可选模块：开设后接收 15–18 岁年轻苗子，成长更慢、成本更低，达标后可选拔进二队；停用不删除名单与档案。`
        : `三队每周与二队进行内部对抗赛并小幅成长，能力 ≥ ${third.promoteMinOvr} 且年满 ${third.promoteMinAge} 岁可选拔进二队（当前二队空位 ${info.slotsLeft}）。`;

    return `<div class="view academy-view ya-v121">
      <div class="ya-hero">
        <div class="ya-hero-main">
          <span class="kicker">YOUTH ACADEMY · 星火计划 · ${esc(league.name)}</span>
          <div class="ya-hero-title">
            <div class="ya-crest"><span>${esc(info.tier.glyph)}</span></div>
            <div><h2>青训基地</h2><p>${A.level > 0 ? `当前「${esc(info.tier.name)}」· ${esc(info.tier.effect)}` : '从第一间训练室开始，亲手搭起属于俱乐部的造星流水线。'}</p></div>
          </div>
          <div class="ya-progress">
            <div class="ya-progress-top"><span>基地建设进度</span><b class="gold-text">Lv.${A.level} / 4</b></div>
            <div class="ya-progress-track"><i style="width:${Math.round(A.level / 4 * 100)}%"></i></div>
          </div>
        </div>
        <div class="ya-hero-side">
          <div class="ya-brief">
            <div><span>上周全队成长</span><b>${summary ? '+' + Number(summary.totalGain || 0).toFixed(1) : '—'}</b></div>
            <div><span>${ldl.ready ? 'LDL 分部战绩' : '梯队教学赛'}</span><b>${scrims.length ? `${scrimWins} 胜 / ${scrims.length} 场` : '未开赛'}</b></div>
            <div><span>可晋升苗子</span><b class="${readyList.length ? 'gold-text' : ''}">${readyList.length} 人</b></div>
          </div>
          <div class="ya-hero-actions">
            <button class="btn primary sm" data-action="scoutYouth" ${info.canScout ? '' : 'disabled'}>${icon('search', 15)} ${info.canScout ? `发起球探招募 · ${fmt(info.scoutCost)} 万` : `球探休整中 · ${info.scoutRemain} 周后`}</button>
            <button class="btn ghost sm" data-action="openPatch125Notes">${icon('star', 14)} 1.2.5 更新说明<i class="pn-new-dot">NEW</i></button>
            <button class="btn ghost sm" data-action="openHelp">${icon('book', 14)} 玩法说明</button>
          </div>
        </div>
      </div>

      <div class="ac-flow ya-pipeline">${flowHTML}</div>

      <section class="panel ya-ldl" id="youthLdlPanel">
        <div class="panel-head">
          <div><span class="kicker">LDL ACADEMY DIVISION · 新秀舞台</span><h3>LDL 青训分部</h3></div>
          <div class="ldl-head-actions">
            <button class="btn ghost sm" data-action="openLdlStandings">${icon('standings', 14)} 积分榜</button>
            <button class="btn ghost sm" data-action="openLdlHonors">${icon('medal', 14)} 荣誉档案</button>
            <button class="btn primary sm" data-action="autoLdlLineup" ${ldl.canAuto ? '' : 'disabled'}>${icon('roster', 14)} 自动最佳阵容</button>
          </div>
        </div>
        <div class="ldl-stage-bar">
          <div class="ldl-stage-copy">
            <span class="ldl-stage-tag">NEWCOMER STAGE · LDL</span>
            <strong>新秀舞台 · 亲自直播指挥 LDL 分部</strong>
            <small>LDL 单独进行，不打断主线推进；点此进入与一队共用的演播室，每局独立 BP 与临场指挥，赛果、评分与高光直接写回积分榜。</small>
          </div>
          <div class="ldl-stage-actions">
            <button class="btn primary sm" data-action="watchLdlLive" ${ldl.ready && ldl.next ? '' : 'disabled'}>${icon('play', 14)} 直播下一轮</button>
          </div>
        </div>
        <div class="ldl-summary">
          <div class="ldl-badge"><span>LDL</span><small>DEVELOPMENT</small></div>
          <div class="ldl-fact"><span>当前排名</span><b>${ldl.round ? `第 ${ldl.rank} / ${ldl.teams}` : '待首轮'}</b></div>
          <div class="ldl-fact"><span>赛季战绩</span><b>${ldl.wins} 胜 ${ldl.losses} 负<small> · ${ldl.points} 分</small></b></div>
          <div class="ldl-fact"><span>赛程进度</span><b>第 ${Math.min(ldl.round + 1, ldl.totalRounds)} / ${ldl.totalRounds} 轮</b></div>
          <div class="ldl-fact ldl-next"><span>下一轮对手</span><b>${ldl.next ? `${ldl.next.home ? '主场' : '客场'} vs ${esc(ldl.next.opponentName)}` : '本赛季已完赛'}</b></div>
        </div>
        <div class="ldl-lineup">${ldlSlots}</div>
        ${ldlResults ? `<div class="ldl-results">${ldlResults}</div>` : ''}
        ${ldl.honors.seasons || ldl.honors.liveCount ? `<div class="ldl-honor-strip"><span>${icon('medal', 13)} LDL 冠军 <b>${ldl.honors.champion}</b> 次</span><span>直播 <b>${ldl.honors.liveCount}</b> 场</span><span>最佳名次 <b>${ldl.honors.bestRank ? '第 ' + ldl.honors.bestRank : '—'}</b></span>${ldl.honors.seasons ? `<button class="btn ghost xs" data-action="openLdlFinale">回看最近赛季颁奖</button>` : ''}</div>` : ''}
        ${ldl.highlights.length ? `<div class="ldl-highlights"><span class="kicker">新秀高光</span>${ldl.highlights.map((h) => `<em>${esc(h.text)}</em>`).join('')}</div>` : ''}
        <p class="ldl-note">${icon('info', 14)} ${ldlNote}</p>
      </section>

      <section class="panel tt-panel" id="thirdTeamPanel">
        <div class="panel-head">
          <div><span class="kicker">THIRD TEAM · 预备队（可选）</span><h3>三队 · 苗子蓄水池</h3></div>
          <div class="tt-head-actions">
            ${tEnabled
              ? `<button class="btn ghost sm" data-action="toggleThirdTeam" data-enable="0">${icon('close', 14)} 停用三队</button>
                 <button class="btn primary sm" data-action="scoutThirdTeam" ${third.canScout ? '' : 'disabled'}>${icon('search', 14)} ${third.canScout ? `三队招募 · ${fmt(third.scoutCost)} 万` : third.scoutRemain ? `休整中 · ${third.scoutRemain} 周后` : third.slotsLeft <= 0 ? '名额已满' : '资金不足'}</button>`
              : `<button class="btn primary sm" data-action="toggleThirdTeam" data-enable="1" ${third.unlocked && (tConfig.established || S.cash >= third.setupCost) ? '' : 'disabled'}>${icon('plus', 14)} ${tConfig.established ? '恢复三队' : `开设三队 · ${fmt(third.setupCost)} 万`}</button>`}
          </div>
        </div>
        <div class="tt-summary">
          <div class="tt-badge"><span>III</span><small>RESERVE</small></div>
          <div class="tt-fact"><span>运营状态</span><b>${tEnabled ? '运行中' : '未开设'}</b></div>
          <div class="tt-fact"><span>名单名额</span><b>${third.used} / ${third.slots}</b></div>
          <div class="tt-fact"><span>内部对抗</span><b>${third.games ? `${third.wins} 胜 / ${third.games} 场` : '待开赛'}</b></div>
          <div class="tt-fact"><span>已选拔进二队</span><b>${third.promoted} 人</b></div>
          <div class="tt-fact"><span>每周投入</span><b>${tEnabled ? fmt(third.weeklyCost) + ' 万' : '—'}</b></div>
        </div>
        ${tEnabled && tCandCards ? `<div class="tt-cand-row">${tCandCards}</div>` : ''}
        ${tEnabled && tSquadRows ? `<div class="table-wrap"><table class="data-table tt-table">
          <thead><tr><th>预备队选手</th><th>位置</th><th>能力 / 潜力</th><th>三队赛 / 上周</th><th>状态</th><th>操作</th></tr></thead>
          <tbody>${tSquadRows}</tbody>
        </table></div>` : ''}
        ${third.history.length ? `<div class="tt-history"><span class="kicker">选拔记录</span>${third.history.slice(0, 5).map((h) => `<span class="tt-hist-chip">S${h.season}·W${h.week} <b>${esc(h.name)}</b> → 二队</span>`).join('')}</div>` : ''}
        <p class="tt-note">${icon('info', 14)} ${tNote}</p>
      </section>

      <div class="ac-stats">
        <div class="fin-tile"><span class="st-ico">${icon('star', 17)}</span><span class="st-label">梯队等级</span><b class="st-val">${esc(info.tier.name)}</b><span class="st-sub">${esc(info.tier.effect)}</span></div>
        <div class="fin-tile"><span class="st-ico">${icon('roster', 17)}</span><span class="st-label">梯队名额</span><b class="st-val">${info.used} <small>/ ${info.slots}</small></b><span class="st-sub">${info.slotsLeft ? `剩余 ${info.slotsLeft} 个名额` : '名额已满'}</span></div>
        <div class="fin-tile"><span class="st-ico">${icon('wallet', 17)}</span><span class="st-label">每周青训投入</span><b class="st-val">${fmt(info.weeklyCost)} <small>万</small></b><span class="st-sub">已计入每周设施维护支出</span></div>
        <div class="fin-tile"><span class="st-ico">${icon('arrowUp', 17)}</span><span class="st-label">晋升一队 / 累计投入</span><b class="st-val">${info.promoted} <small>人</small></b><span class="st-sub">累计投入 ${fmt(info.totalInvested)} 万 · 毕业 ${info.graduated} 人</span></div>
      </div>

      ${scrims.length ? `<div class="ya-scrim scrim-banner ${scrims[0].win ? 'win' : 'loss'}">
        <div class="ya-scrim-head">${icon('shield', 15)}<strong>梯队教学赛战绩</strong><span>最近 ${scrims.length} 场 · ${scrimWins} 胜 ${scrims.length - scrimWins} 负</span></div>
        <div class="ya-scrim-list">${scrimList}</div>
      </div>` : ''}

      <section class="panel academy-build ya-build">
        <div class="panel-head"><div><span class="kicker">ACADEMY INFRASTRUCTURE</span><h3>基地建设与训练配置</h3></div>
          ${info.nextTier ? `<button class="btn sm ${S.cash >= info.tier.upgradeCost ? 'primary' : 'ghost'}" data-action="upgradeAcademy" ${S.cash >= info.tier.upgradeCost ? '' : 'disabled'}>${icon('arrowUp', 14)} 升级至「${esc(info.nextTier.name)}」· ${fmt(info.tier.upgradeCost)} 万</button>` : `<span class="pill gold">已达最高等级</span>`}
        </div>
        <div class="at-ladder">${tierPips}</div>
        <p class="ac-build-note">${icon('info', 14)} ${A.level <= 0 ? '当前尚未建立青训梯队，升级后即可招募并培养年轻选手。' : esc(info.tier.desc)} 升级立即生效，每周运营成本随等级提高。</p>
        <div class="ya-efficiency">
          <div><span>综合培养效能</span><b>×${info.growthMult.toFixed(2)}</b></div>
          <div><span>每周固定支出</span><b>${fmt(info.weeklyCost)} 万</b></div>
          <div><span>当前特训方案</span><b>${esc(prog.name)} · ${prog.cost} 万/次</b></div>
          <div><span>晋升门槛</span><b>≥ ${info.promoteMinOvr} 能力 · ≥ ${info.promoteMinAge} 岁</b></div>
          <div><span>成长节奏</span><b>慢速 ×${D.GROWTH_PACE.youth.toFixed(2)} · 每周可见</b></div>
        </div>

        <div class="ac-options">
          ${optionGroup('coach', '青训教练', '聘请一次性付费，长期影响培养速度', D.ACADEMY_COACHES, A.coach, (x) => x.name, (x) => `${x.cost ? x.cost + ' 万 · ' : ''}成长 ×${x.growth.toFixed(2)}`)}
          ${optionGroup('focus', '培养方向', '决定每周属性成长的分布', Object.values(D.ACADEMY_FOCUS), A.focus, (x) => x.name, (x) => x.desc)}
          ${optionGroup('budget', '每周投入', '影响培养速度与每周支出', D.ACADEMY_BUDGETS, A.budget, (x) => x.name, (x) => x.desc)}
          ${optionGroup('program', '特训方案 · 1.2.1', '决定重点特训的课表与额外收益', D.YOUTH_PROGRAMS, prog.id, (x) => `${x.glyph} ${x.name}`, (x) => `${x.cost} 万 / 次 · ${x.desc}`)}
          ${optionGroup('scouting', '球探网络', '影响招募批次人数与苗子质量', D.ACADEMY_SCOUTING.map((x) => Object.assign({ id: String(x.level) }, x)), String(A.scouting), (x) => x.name, (x) => `${x.cost} 万 / 次 · ${x.candidates} 人`)}
        </div>
      </section>

      <section class="panel academy-intake ya-intake">
        <div class="panel-head"><div><span class="kicker">SCOUTING INTAKE</span><h3>试训名单</h3></div><span class="panel-note">${intake ? `第 ${intake.season} 赛季 · 第 ${intake.week} 周招募 · ${pendingCands} 人待签` : '尚未发起招募'}</span></div>
        ${intake && candidateCards ? `<div class="cand-grid">${candidateCards}</div>` : `<div class="empty-inline">${icon('search', 16)} ${A.level <= 0 ? '先建立青训梯队，再发起球探招募。' : info.scoutRemain ? `球探网络休整中，${info.scoutRemain} 周后可再次招募。` : '点击「发起球探招募」，从候选苗子中择优签约。'}</div>`}
      </section>

      ${readyCards ? `<section class="panel ya-ready">
        <div class="panel-head"><div><span class="kicker">PROMOTION READY</span><h3>晋升就绪 · ${readyList.length} 名苗子已达标</h3></div><span class="panel-note">在下方梯队名单中完成晋升仪式，签下 3 年新秀合同</span></div>
        <div class="ya-ready-grid">${readyCards}</div>
      </section>` : ''}

      <section class="panel table-panel academy-squad ya-squad">
        <div class="panel-head"><div><span class="kicker">YOUTH SQUAD</span><h3>梯队名单与培养</h3></div><span class="panel-note">每周随比赛日自动成长 · 达到 ${info.promoteMinOvr} 能力且满 ${info.promoteMinAge} 岁可晋升一队</span></div>
        ${squad.length ? `<div class="table-wrap"><table class="data-table academy-table">
          <thead><tr><th>选手</th><th>位置</th><th>能力 / 潜力</th><th>兑现进度</th><th>阶段</th><th>梯队赛 / 上周</th><th>操作</th></tr></thead>
          <tbody>${squadRows}</tbody>
        </table></div>` : `<div class="empty-inline">${icon('star', 16)} 梯队中还没有选手。建立梯队并签下试训苗子后，这里会显示每周成长与晋升操作。</div>`}
      </section>

      <section class="panel table-panel">
        <div class="panel-head"><div><span class="kicker">PROMOTION HISTORY</span><h3>晋升记录 · 青训光荣榜</h3></div><span class="panel-note">${history.length ? `共 ${history.length} 名青训选手升入一队` : '尚无晋升记录'}</span></div>
        ${history.length ? `<div class="table-wrap"><table class="data-table">
          <thead><tr><th>时间</th><th>选手</th><th>位置</th><th>年龄</th><th>能力 / 潜力</th><th>梯队赛</th><th>来源</th></tr></thead>
          <tbody>${historyRows}</tbody>
        </table></div>` : `<div class="empty-inline">${icon('clock', 16)} 完成第一次晋升后，球员的青训履历会记录在这里。</div>`}
      </section>
    </div>`;
  }

  /* ======================================================================
     9. 赛季目标
     ====================================================================== */
  function liveObjectives(S) {
    const obj = S.objectives;
    const standings = E.getStandings(S);
    const myRank = standings.find((x) => x.teamId === S.clubId).rank;
    const sum = S.phase === 'offseason' ? S.seasonSummary : null;
    if (sum) return sum.objectives;
    const regularMet = myRank <= obj.targetRank;
    let playoffActual = '待季后赛检验', playoffMet = false, playoffStatus = 'pending';
    if (S.phase === 'playoffs') {
      if (userStillAlive(S)) {
        playoffActual = S.playoffs.round === 2 ? '正在争夺总冠军' : S.playoffs.round === 1 ? '已晋级半决赛' : ((S.playoffs.regularOrder || []).indexOf(S.clubId) < 2 ? '已直通半决赛' : '已晋级季后赛');
        playoffStatus = 'pending';
      } else {
        // 已被淘汰：计算阶段
        const ps = S.playoffs.rounds[0].series.find((x) => x.homeId === S.clubId || x.awayId === S.clubId);
        const lostIn = ps && ps.winnerId !== S.clubId ? 4 : 3;
        playoffActual = lostIn === 4 ? '季后赛首轮' : '四强';
        playoffMet = lostIn <= obj.targetFinish;
        playoffStatus = playoffMet ? 'met' : 'miss';
      }
    }
    const financeMet = S.cash >= obj.financeTarget;
    const financeGap = obj.financeTarget - S.cash;
    return [
      { key: 'regular', label: `常规赛前 ${obj.targetRank} 名`, target: `前 ${obj.targetRank} 名`, actual: `第 ${myRank} 名`, met: regularMet, status: regularMet ? 'ahead' : 'behind', weight: '高', note: regularMet ? `目前处于目标线内（前 ${obj.targetRank} 名），赛季仍在进行` : `距离目标线还差 ${myRank - obj.targetRank} 个名次，赛季仍在进行` },
      { key: 'playoff', label: D.TARGET_FINISH_LABELS[obj.targetFinish], target: D.TARGET_FINISH_LABELS[obj.targetFinish], actual: playoffActual, met: playoffMet, status: playoffMet ? 'met' : playoffStatus, weight: '高' },
      { key: 'finance', label: `赛季末资金 ≥ ${fmt(obj.financeTarget)} 万`, target: `${fmt(obj.financeTarget)} 万`, actual: `${fmt(S.cash)} 万`, met: financeMet, status: financeMet ? 'ahead' : 'behind', weight: '中', note: financeMet ? `目前超出目标 ${fmt(S.cash - obj.financeTarget)} 万，注意控制后续开支` : `距离目标还差 ${fmt(financeGap)} 万，可通过奖金与赞助补足` }
    ];
  }

  function objectivesView(S, ui) {
    const team = U.TEAM_INDEX[S.clubId];
    const mood = E.getBoardMood(S.boardConfidence);
    const list = liveObjectives(S);
    const sum = S.phase === 'offseason' ? S.seasonSummary : null;
    const statusMap = { met: ['win', '已达成'], miss: ['loss', '未达成'], ahead: ['win', '当前达标'], behind: ['warn', '暂未达标'], pending: ['subtle', '待定 / 进行中'] };

    const objCards = list.map((o, i) => {
      const key = o.status || (o.met ? 'met' : 'miss');
      const st = statusMap[key] || statusMap.pending;
      const iconName = i === 0 ? 'target' : i === 1 ? 'medal' : 'wallet';
      const cls = (key === 'met' || key === 'ahead') ? 'met' : key === 'miss' ? 'miss' : 'pending';
      return `<div class="obj-card ${cls}">
        <div class="oc-top"><span class="oc-ico">${icon(iconName, 20)}</span><span class="pill ${st[0]}">${st[1]}</span></div>
        <span class="oc-kicker">${i === 0 ? 'REGULAR SEASON' : i === 1 ? 'PLAYOFFS' : 'FINANCE'} · 权重${o.weight || '高'}</span>
        <h3>${esc(o.label)}</h3>
        <div class="oc-progress">
          <div><span>${sum ? '最终结果' : '当前进度'}</span><b>${esc(o.actual)}</b></div>
          <div><span>目标</span><b>${esc(o.target)}</b></div>
        </div>
        ${o.note ? `<p class="oc-note">${esc(o.note)}</p>` : ''}
      </div>`;
    }).join('');

    const historyRows = (S.history || []).slice().reverse().map((h) => `<tr>
      <td class="num">S${h.season}</td>
      <td><span class="team-inline">${crest(h.championId, 22)}<span>${esc(h.championName)}</span></span></td>
      <td class="num">${h.userRank === 1 ? '冠军' : '第 ' + h.userRank + ' 名'}</td>
      <td class="num">${h.userRegRank ? '第 ' + h.userRegRank + ' 名' : '—'}</td>
      <td><span class="grade-badge g-${h.grade}">${h.grade}</span></td>
      <td class="num">${fmt(h.prize)} 万</td>
      <td>${h.objectivesMet}/3 项</td>
    </tr>`).join('');

    const gradeDist = sum ? `
      <div class="grade-panel">
        <div class="gp-grade g-${sum.grade}">${sum.grade}</div>
        <div class="gp-text"><span class="kicker">SEASON GRADE</span><h4>${sum.grade === 'S' ? '冠军教头' : sum.grade === 'A' ? '超额完成' : sum.grade === 'B' ? '基本合格' : sum.grade === 'C' ? '喜忧参半' : '需要反思'}</h4><p>${esc(sum.boardMessage)}</p></div>
      </div>` : '';

    return `<div class="view objectives-view">
      <div class="page-head">
        <div><span class="kicker">SEASON OBJECTIVES · ${esc(D.leagueForYear(S.leagueTier || 'lpl', S.year).name)}</span><h2>赛季目标与董事会</h2><p>${esc(team.name)} 第 ${S.season} 赛季 · ${S.mode === 'custom' && S.leagueTier === 'secondary' ? '次级联赛常规赛前 2 名可获得升级 LPL 的资格。' : '目标由俱乐部定位、上赛季成绩与财务状况动态生成。'}</p></div>
        <div class="head-actions">
          ${sum ? `<button class="btn ghost sm" data-action="showSeasonSummary">${icon('book', 15)} 赛季总结</button>` : ''}
          ${S.phase === 'offseason' ? `<button class="btn primary sm" data-action="advance" ${ui.busy ? 'disabled' : ''}>${icon('refresh', 15)} 开启新赛季</button>` : ''}
        </div>
      </div>

      ${S.mode === 'custom' && S.leagueTier === 'secondary' ? `<div class="promo-banner">${icon('arrowUp', 20)}<div><strong>冲级目标：打进 LPL</strong><span>次级联赛常规赛前 2 名（或打进决赛）即可在下一赛季升级至 ${D.LEAGUES.lpl.fullName}，获得升级奖金、粉丝增长与更高的商业收入。</span></div></div>` : ''}

      <div class="obj-top">
        <section class="panel board-panel">
          <div class="bp-head">
            <div class="bp-ring" style="--p:${Math.round(S.boardConfidence)};--c:${S.boardConfidence >= 65 ? 'var(--green)' : S.boardConfidence >= 50 ? 'var(--gold)' : 'var(--red)'}"><b>${Math.round(S.boardConfidence)}</b><span>董事会信心</span></div>
            <div class="bp-text"><span class="kicker">BOARD CONFIDENCE</span><h3>${mood.label}</h3><p>${esc(mood.msg)}</p><div class="bp-meta"><span>${icon('user', 14)} 经理：${esc(S.managerName)}</span><span>${icon('shield', 14)} ${esc(team.tierLabel)}</span><span>${icon('star', 14)} 声望 ${team.rep}</span></div></div>
          </div>
          ${gradeDist}
        </section>
        <section class="panel reward-panel">
          <div class="panel-head"><div><span class="kicker">SEASON REWARD</span><h3>赛季奖金池</h3></div></div>
          <div class="reward-list">
            <div><span>总冠军</span><b>1,800 万</b></div><div><span>亚军</span><b>1,000 万</b></div>
            <div><span>四强</span><b>600 万</b></div><div><span>季后赛首轮</span><b>380 万</b></div>
            <div><span>常规赛 7-9 名</span><b>200 - 260 万</b></div><div><span>常规赛 10-12 名</span><b>110 - 170 万</b></div>
          </div>
          <p class="reward-note">${icon('info', 13)} 赛季评级达到 A 及以上可显著提升董事会信心；连续完不成目标，帅位将岌岌可危。</p>
        </section>
      </div>

      <div class="obj-grid">${objCards}</div>

      <section class="panel table-panel">
        <div class="panel-head"><div><span class="kicker">CLUB HISTORY</span><h3>俱乐部赛季历史</h3></div><span class="panel-note">${S.history && S.history.length ? `共 ${S.history.length} 个赛季` : '你的故事才刚刚开始'}</span></div>
        ${S.history && S.history.length ? `<div class="table-wrap"><table class="data-table history-table">
          <thead><tr><th>赛季</th><th>总冠军</th><th>你的最终排名</th><th>常规赛排名</th><th>评级</th><th>奖金</th><th>目标达成</th></tr></thead>
          <tbody>${historyRows}</tbody>
        </table></div>` : `<div class="empty-inline">${icon('clock', 16)} 完成第一个赛季后，这里会记录你的执教履历与冠军归属。</div>`}
      </section>
    </div>`;
  }

  /* ======================================================================
     导出
     ====================================================================== */
  /* ======================================================================
     联赛名录：当前年份俱乐部 / 各队名单 / 转会动态 / 历年名录
     ====================================================================== */
  function registryView(S, ui) {
    const year = S.year || D.DEFAULT_START_YEAR;
    const teams = S.teams || [];
    const hist = (S.leagueHistory || []).slice().reverse();
    const histYear = ui.registryYear || (hist[0] ? hist[0].year : year);
    const snap = hist.find((h) => h.year === histYear) || null;
    const focusId = ui.registryTeam || S.clubId;
    const focus = teams.find((t) => t.id === focusId) || teams[0];
    const roster = (S.rosters[focus.id] || []).slice().sort((a, b) => b.ovr - a.ovr);
    const starterIds = new Set(Object.values(S.lineup || {}).filter(Boolean));
    const logFilter = ui.registryLogFilter || 'all';
    const log = (S.transferLog || []).filter((m) => {
      if (logFilter === 'in') return m.type === 'in';
      if (logFilter === 'out') return m.type === 'out' || m.type === 'leave' || m.type === 'retire';
      if (logFilter === 'mine') return m.source === 'user' || m.teamId === S.clubId || m.fromTeam === S.clubId;
      return true;
    });

    const teamCards = teams.map((t) => {
      const rs = S.rosters[t.id] || [];
      const avg = rs.length ? rs.reduce((a, p) => a + p.ovr, 0) / rs.length : 0;
      return `<button class="rg-team ${t.id === focus.id ? 'on' : ''} ${t.id === S.clubId ? 'mine' : ''}" data-action="registryTeam" data-team="${t.id}" style="--tc:${t.colors.primary}">
        ${crestBox(t.id, 36)}
        <span class="rgt-name"><strong>${esc(t.name)}</strong><small>${esc(t.code || t.id)} · ${esc(t.city)}</small></span>
        <span class="rgt-meta"><b>${rs.length}</b><small>人 · ${Math.round(avg)}</small></span>
      </button>`;
    }).join('');

    const rows = roster.map((p) => `<div class="rg-row ${starterIds.has(p.id) ? 'starter' : ''}">
      ${roleCell(p.role)}
      <span class="rgr-name"><strong>${esc(p.name)}</strong><small>${p.age} 岁 · ${esc((D.TRAITS[p.trait] || D.TRAITS.none).name)} · ${p.champs ? p.champs.slice(0, 2).join(' / ') : ''}</small></span>
      ${ovrBadge(p.ovr, 'sm')}
      <span class="rgr-form">${p.form.toFixed(0)}</span>
      <span class="rgr-contract">${p.contractYears} 年 · ${p.salary} 万</span>
    </div>`).join('') || `<div class="muted empty-note">暂无选手数据</div>`;

    const logRows = log.slice(0, 14).map((m) => `<li class="rg-log-item ${m.type}">
      <span class="rgl-tag">${m.type === 'in' ? '转入' : m.type === 'out' ? '转出' : m.type === 'move' ? '转会' : m.type === 'join' ? '加入' : m.type === 'leave' ? '退出' : m.type === 'rename' ? '更名' : m.type === 'retire' ? '退役' : '名单'}</span>
      <span class="rgl-text">${esc(m.text || '')}</span>
      <span class="rgl-when">${m.year || year} · S${m.season || S.season} W${m.week || S.week}</span>
    </li>`).join('') || `<li class="muted empty-note">尚无转会记录，转会窗开放且玩家加入俱乐部后会启动联赛内部模拟。</li>`;

    const histYears = hist.map((h) => `<button class="rg-year ${h.year === histYear ? 'on' : ''}" data-action="registryHistory" data-year="${h.year}">${h.year}</button>`).join('');
    const snapRows = snap ? snap.teams.map((t, i) => `<span class="rg-snap-team"><b>${i + 1}</b> ${esc(t.name)} <small>${esc(t.code)} · ${esc(t.city)}</small></span>`).join('') : '<span class="muted">暂无名录快照</span>';

    return `<div class="view registry-view">
      <div class="rg-hero">
        <div><span class="kicker">LEAGUE REGISTRY · ${esc(D.eraLabel(year))}</span><h2>${year} 赛季联赛名录</h2>
        <p>${teams.length} 支俱乐部 · ${Object.values(S.rosters || {}).reduce((a, r) => a + r.length, 0)} 名注册选手 · 转入 / 转出与阵容变化实时同步</p></div>
        <div class="rg-hero-badge"><b>${year}</b><span>SEASON ${S.season}</span></div>
      </div>
      <div class="rg-cols">
        <section class="panel rg-clubs">
          <div class="panel-head"><div><span class="kicker">CLUBS</span><h3>俱乐部名录</h3></div><span class="panel-note">点击查看该队名单</span></div>
          <div class="rg-team-grid">${teamCards}</div>
        </section>
        <section class="panel rg-roster">
          <div class="panel-head"><div><span class="kicker">SQUAD</span><h3>${esc(focus.name)} · 阵容名单</h3></div><span class="panel-note">${roster.length} 名选手 · 首发已标注</span></div>
          <div class="rg-rows">${rows}</div>
        </section>
      </div>
      <div class="rg-cols">
        <section class="panel rg-log">
          <div class="panel-head"><div><span class="kicker">TRANSFER ACTIVITY</span><h3>名单变动记录</h3></div><span class="panel-note">共 ${log.length} 条</span></div>
          <div class="filter-row scroll-x rg-log-filters">${[['all', '全部'], ['in', '转入'], ['out', '转出 / 离队'], ['mine', '我方相关']].map(([k, l]) => `<button class="fchip sm ${logFilter === k ? 'active' : ''}" data-action="setRegistryLogFilter" data-val="${k}">${l}</button>`).join('')}</div>
          <ul class="rg-log">${logRows}</ul>
        </section>
        <section class="panel rg-hist">
          <div class="panel-head"><div><span class="kicker">HISTORY</span><h3>历年名录</h3></div></div>
          <div class="rg-years">${histYears || '<span class="muted">首个赛季</span>'}</div>
          <div class="rg-snap">${snapRows}</div>
        </section>
      </div>
    </div>`;
  }

  /* ======================================================================
     荣誉室：奖杯陈列 + 国际赛历史 + 成就系统
     ====================================================================== */
  const HONOR_META = {
    lpl: { name: '联赛总冠军', icon: 'medal', cls: 'gold' },
    firststand: { name: '全球先锋赛冠军', icon: 'star', cls: 'gold' },
    msi: { name: '季中冠军赛冠军', icon: 'star', cls: 'gold' },
    msc: { name: '季中杯（MSC）冠军', icon: 'star', cls: 'gold' },
    worlds: { name: '全球总决赛冠军', icon: 'shield', cls: 'gold' }
  };
  const INTL_STAGE_LABELS = { 1: '冠军', 2: '亚军', 3: '四强', 4: '八强' };

  function honorsView(S, ui) {
    const honors = (S.honors || []).slice().reverse();
    const intl = (S.intlHistory || []).slice().reverse();
    const last = S.lastIntlEvent;
    const achievements = (D.ACHIEVEMENTS || []).concat(D.V12_ACHIEVEMENTS || []);
    const have = S.achievements || {};
    const unlockedCount = achievements.filter((a) => have[a.id]).length;

    const trophyCards = honors.length ? honors.map((h) => {
      const meta = HONOR_META[h.type] || { name: h.name || '荣誉', icon: 'medal', cls: 'gold' };
      return `<div class="honor-card ${meta.cls}">
        <span class="hc-ico">${icon(meta.icon, 22)}</span>
        <strong>${esc(h.name || meta.name)}</strong>
        <small>${h.year} 赛季${h.note ? ' · ' + esc(h.note) : ''}</small>
      </div>`;
    }).join('') : `<div class="empty-inline">${icon('medal', 16)} 奖杯柜还是空的。夺得联赛冠军、季中冠军赛或全球总决赛冠军后，奖杯会陈列在这里。</div>`;

    const arcList = (S.intlArchive || []).map((ev, i) => ({ ev, i })).reverse();
    const intlRows = arcList.length ? arcList.map(({ ev: e, i }) => {
      const label = (e.honorType === 'firststand' || e.type === 'firststand') ? '全球先锋赛（FST）' : e.honorType === 'msc' || e.type === 'msc' ? '季中杯（MSC）' : (e.type === 'msi' || e.honorType === 'msi') ? '季中冠军赛（MSI）' : '全球总决赛（S 赛）';
      return `<tr class="${e.userStage === 1 ? 'po-row' : ''}">
        <td class="num">${e.year}</td>
        <td>${esc(label)}</td>
        <td><div class="tbl-player">${crest(e.championId, 22)}<b>${esc(e.championName)}</b><small class="cell-sub">FMVP ${esc(e.fmvp ? e.fmvp.name : '—')}</small></div></td>
        <td>${e.championId === S.clubId ? `<span class="pill gold">冠军</span>` : `<span class="pill subtle">${esc(e.userFinishText || INTL_STAGE_LABELS[e.userStage] || '未参赛')}</span>`}</td>
        <td><button class="btn sm ghost" data-action="openIntlReportArchive" data-idx="${i}">完整战报</button></td>
      </tr>`;
    }).join('') : intl.map((e) => {
      const label = e.type === 'firststand' ? '全球先锋赛（FST）' : e.type === 'msc' ? '季中杯（MSC）' : e.type === 'msi' ? '季中冠军赛（MSI）' : '全球总决赛（S 赛）';
      return `<tr><td class="num">${e.year}</td><td>${esc(label)}</td><td><b>${esc(e.championName)}</b></td><td><span class="pill subtle">${esc(e.userStageLabel || INTL_STAGE_LABELS[e.userStage] || '未参赛')}</span></td><td>—</td></tr>`;
    }).join('');
    const L = global.RiftPlayerLore;
    const realLpl = L && L.lplTitleRows ? L.lplTitleRows((S.year || 2026) + 1) : [];
    const realLplHtml = realLpl.length ? `<div class="lpl-wall">${realLpl.slice().reverse().map((r) => `<div class="lw-item">${U.TEAM_INDEX[r.cid] ? crest(r.cid, 24) : `<span class="code-pill">${esc(r.code)}</span>`}<div><b>${r.year} ${esc(r.label)}</b><small>${esc(r.name)}</small></div></div>`).join('')}</div>` : '';
    const trophyBySeason = {};
    (E.getTrophyDetails ? E.getTrophyDetails(S) : []).forEach((t) => { trophyBySeason[t.season] = t; });
    const gameChampsHtml = (S.history && S.history.length) ? `<div class="table-wrap"><table class="data-table compact"><thead><tr><th>赛季 / 赛制</th><th>联赛冠军</th><th>决赛比分</th><th>FMVP</th><th>主教练</th><th>我方排名</th><th>评级</th></tr></thead><tbody>${S.history.slice().reverse().map((h) => {
      const hy = (S.year || 2024) + (h.season || 1) - (S.season || 1);
      const td = trophyBySeason[h.season] || {};
      return `<tr><td class="num">${hy}（S${h.season}）<small class="cell-sub">${esc(h.split || td.split || '—')} · ${esc(td.formatLabel || '赛制待考')}</small></td><td><div class="tbl-player">${crest(h.championId, 22)}<b>${esc(h.championName)}</b></div></td><td class="num">${esc(h.finalsScore || td.finalsScore || '—')}</td><td>${esc(h.fmvpName || td.fmvpName || '—')}</td><td>${esc(h.headCoach || td.headCoach || '—')}</td><td class="num">第 ${h.userRegRank || h.userRank || '—'} 名</td><td><span class="pill subtle sm">${esc(h.grade || '—')}</span></td></tr>`;
    }).join('')}</tbody></table></div>` : '<div class="empty-inline">首个赛季结束后，历届联赛冠军将陈列在这里。</div>';

    // v1.2 LPL 史册：全部经 RiftHistoryLore 按 beforeYear 严格过滤，未核实字段显示「待考」
    const HL = global.RiftHistoryLore;
    const loreBeforeYear = Math.min(S.year || 2026, D.YEAR_MAX) + 1;
    const loreSectionHtml = HL ? (() => {
      const yMax = Math.min(S.year || D.YEAR_MAX, D.YEAR_MAX);
      const sel = Math.max(D.YEAR_MIN, Math.min(Number(ui && ui.loreYear) || yMax, yMax));
      const tab = ['format', 'playoffs', 'awards'].includes(ui && ui.loreTab) ? ui.loreTab : 'format';
      const txt = (val) => `<span class="${val == null || val === '' ? 'v12-unverified' : ''}" title="未双源核实，暂缺">${esc(HL.loreText(val))}</span>`;
      const years = HL.formats(loreBeforeYear).map((x) => x.year);
      const tabsHtml = [['format', '赛制演进'], ['playoffs', '季后赛对阵与决赛'], ['awards', '个人荣誉与教练名录']]
        .map(([k, label]) => `<button class="fchip sm ${tab === k ? 'active' : ''}" data-action="setLoreTab" data-tab="${k}">${label}</button>`).join('');
      const selectHtml = `<select class="select v12-lore-select" data-lore-year>${years.slice().reverse().map((y) => `<option value="${y}" ${y === sel ? 'selected' : ''}>${y} 年</option>`).join('')}</select>`;
      let content = '';
      if (tab === 'format') {
        const f = HL.byYear(sel);
        content = `<div class="v12-lore-list">
          <div class="v12-lore-card"><div class="v12-lore-card-head">${sel} 年 LPL 赛制</div><div class="v12-lore-card-body">${txt(f && f.format)}</div></div>
          <div class="table-wrap"><table class="v12-lore-table data-table compact"><thead><tr><th>年份</th><th>赛制</th><th>核实状态</th></tr></thead><tbody>${years.slice().reverse().map((y) => {
            const ff = HL.byYear(y);
            return `<tr><td class="num">${y}</td><td>${txt(ff && ff.format)}</td><td><span class="v12-tag ${HL.verified(y) ? 'good' : 'gold'}">${HL.verified(y) ? '已核实' : '待考'}</span></td></tr>`;
          }).join('')}</tbody></table></div>
        </div>`;
      } else if (tab === 'playoffs') {
        const rows = HL.playoffs(loreBeforeYear).filter((p) => p.year === sel);
        content = rows.length ? `<div class="v12-lore-list">${rows.map((p) => `<div class="v12-lore-card">
          <div class="v12-lore-card-head"><span>${sel} ${esc(p.split)}</span><span class="v12-tag">冠军 ${txt(p.final && p.final.champ)}</span></div>
          <div class="v12-lore-card-body">亚军 ${txt(p.final && p.final.runner)} · 决赛比分 ${txt(p.final && p.final.score)} · FMVP ${txt(p.final && p.final.fmvp)} · 冠军教练 ${txt(p.final && p.final.coach)}</div>
          <div style="margin-top:6px"><button class="btn sm ghost" data-action="openFinalReport" data-year="${sel}" data-tab="playoffs">查看详情与对阵</button></div>
        </div>`).join('')}</div>` : `<div class="v12-lore-empty">${sel} 年暂无已收录的季后赛记录（防剧透：仅展示 ${loreBeforeYear - 1} 年及以前）。</div>`;
      } else {
        const a = (HL.awards(loreBeforeYear).find((x) => x.year === sel)) || {};
        const cs = HL.coaches(null, loreBeforeYear).filter((c) => Number(c.from) <= sel && (c.to == null || Number(c.to) >= sel));
        content = `<div class="v12-lore-list">
          <div class="v12-lore-card"><div class="v12-lore-card-head">${sel} 年个人荣誉</div><div class="v12-lore-card-body">常规赛 MVP ${txt(a.mvp)} · 最佳新秀 ${txt(a.rookie)} · FMVP ${txt(a.fmvp)} · 最佳阵容一阵 ${(a.firstTeam && a.firstTeam.length) ? esc(a.firstTeam.join('、')) : txt(null)}</div></div>
          ${cs.length ? cs.map((c) => `<div class="v12-lore-coach-row"><strong>${esc(c.code)}</strong><span>主教练 ${txt(c.name)} · ${c.from}–${txt(c.to)}</span></div>`).join('') : `<div class="v12-lore-empty">${sel} 年教练名录待双源核实回填。</div>`}
        </div>`;
      }
      return `<section class="panel v12-lore-wrap">
        <div class="panel-head v12-lore-head"><div><span class="kicker">LPL ARCHIVE · VERIFIED HISTORY</span><h3>LPL 史册 · 真实历史赛制与决赛档案</h3></div><span class="panel-note">仅收录截至 ${loreBeforeYear - 1} 年双源核实条目，与游戏内三轮浓缩推演分离</span></div>
        <div class="v12-lore-notice">史实口径：赛制文本、决赛比分、FMVP 与冠军教练均按双源核对清单逐字段标记；冲突或单源字段（如 2013–2016 FMVP、2015 夏 LGD 教练、2019 春 iG 教练）一律标「待考」，绝不臆造。游戏内季后赛对阵为三轮浓缩推演，不代表真实赛制。</div>
        <div class="filter-row v12-flex" style="gap:8px;flex-wrap:wrap">${tabsHtml}${selectHtml}<button class="btn sm ghost" data-action="openFinalReport" data-year="${sel}" data-tab="${tab}">展开史册详情</button></div>
        ${content}
      </section>`;
    })() : '';

    const achCards = achievements.map((a) => {
      const got = !!have[a.id];
      return `<div class="ach-card ${got ? 'on' : ''}" title="${esc(a.desc)}">
        <span class="ach-ico">${icon(got ? 'check' : 'lock', 14)}</span>
        <div><strong>${esc(a.name)}</strong><small>${esc(a.desc)}</small></div>
        ${got ? `<span class="ach-when">S${have[a.id]}</span>` : ''}
      </div>`;
    }).join('');

    return `<div class="view honors-view">
      <div class="page-head">
        <div><span class="kicker">TROPHY ROOM · ACHIEVEMENTS</span><h2>荣誉室</h2><p>执教生涯的所有奖杯、国际赛征程与成就徽章都会沉淀在这里——这是属于你的俱乐部博物馆。</p></div>
        <div class="head-actions">${last ? `<button class="btn ghost sm" data-action="openIntlReport">${icon('calendar', 14)} 查看最近国际赛战报</button>` : ''}</div>
      </div>

      <section class="panel honors-trophies">
        <div class="panel-head"><div><span class="kicker">TROPHIES</span><h3>奖杯陈列</h3></div><span class="panel-note">共 ${honors.length} 座奖杯</span></div>
        <div class="honor-grid">${trophyCards}</div>
      </section>

      <section class="panel">
        <div class="panel-head"><div><span class="kicker">INTERNATIONAL HISTORY</span><h3>国际赛史册（完整阶段战报）</h3></div><span class="panel-note">先锋赛（2025 起，3 月窗口）· MSI（年中窗口）· S 赛（季后赛后）</span></div>
        ${intl.length ? `<div class="table-wrap"><table class="data-table">
          <thead><tr><th>年份</th><th>赛事</th><th>冠军与 FMVP</th><th>我方成绩</th><th>操作</th></tr></thead>
          <tbody>${intlRows}</tbody>
        </table></div>` : `<div class="empty-inline">${icon('star', 16)} 尚未踏上国际赛舞台：联赛排名前 2（年中）或前 4（赛季末）即可获得参赛资格。</div>`}
      </section>

      <section class="panel">
        <div class="panel-head"><div><span class="kicker">RIOT NERF BLUE POSTS</span><h3>历届拳头冠军削弱蓝贴</h3></div><span class="panel-note">仅先锋赛 / MSI / S 赛冠军触发 · 全局英雄削弱 + 冠军专属针对</span></div>
        ${(() => {
          const pl = E.getBalancePatchList ? E.getBalancePatchList(S) : [];
          if (!pl.length) return `<div class="empty-inline">${icon('flame', 16)} 首届先锋赛、MSI 或 S 赛落幕后，拳头的冠军定制削弱蓝贴将在此归档，随时可查。</div>`;
          const rows = pl.map((p) => {
            const active = E.isBalancePatchActive(S, p);
            const isCur = S.balancePatch && S.balancePatch.id === p.id;
            return `<tr class="${p.champId === S.clubId ? 'po-row' : ''}">
              <td class="num"><b>v${esc(p.patchNo)}</b></td>
              <td>${esc(p.eventName && String(p.eventName).indexOf(String(p.year)) === 0 ? p.eventName : p.year + ' ' + p.eventName)}</td>
              <td><b>${esc(p.champName)}</b>${p.champId === S.clubId ? ' <span class="pill gold sm">我方</span>' : ''}<small class="cell-sub">${esc(p.styleLabel)}</small></td>
              <td class="rp-hc-cell">${(p.nerfedChamps || []).slice(0, 5).map((n) => `<span class="rp-mini-chip">${esc(n.name)}</span>`).join('')}</td>
              <td>${isCur ? (active ? `<span class="pill loss sm">生效中 · 剩 ${p.weeksLeft} 周</span>` : `<span class="pill gold sm">${p.weeksLeft > 0 ? p.effectiveYear + ' 赛季生效' : '已消退'}</span>`) : '<span class="pill subtle sm">历史归档</span>'}</td>
              <td><button class="btn sm ghost" data-action="openRiotPatch" data-id="${esc(p.id)}">查看蓝贴</button></td>
            </tr>`;
          }).join('');
          return `<div class="table-wrap"><table class="data-table compact"><thead><tr><th>版本</th><th>赛事</th><th>被削冠军</th><th>招牌英雄点名</th><th>状态</th><th>操作</th></tr></thead><tbody>${rows}</tbody></table></div>`;
        })()}
      </section>

      <section class="panel">
        <div class="panel-head"><div><span class="kicker">SILVER DRAGON CUP</span><h3>LPL 历届联赛冠军墙（真实史实）</h3></div><span class="panel-note">含 2013 首届 OMG / PE 与 2025 赛段制冠军</span></div>
        ${realLplHtml}
      </section>

      ${loreSectionHtml}

      <section class="panel">
        <div class="panel-head"><div><span class="kicker">CLUB LEAGUE DYNASTY</span><h3>本存档历届联赛冠军</h3></div><span class="panel-note">已产生 ${(S.history || []).length} 个联赛冠军</span></div>
        ${gameChampsHtml}
      </section>

      ${(() => {
        const allRet = (S.retirements || []).slice().reverse();
        if (!allRet.length) return '';
        const rf = (ui && ui.retireFilter) || 'all';
        const filtered = allRet.filter((r) => rf === 'mine' ? r.userClub : rf === 'legend' ? r.isLegend : true);
        const maxAge = Math.max(...allRet.map((r) => r.age));
        const legendCount = allRet.filter((r) => r.isLegend).length;
        const retCards = filtered.map((r) => {
          const clubs = [];
          const seenC = {};
          (r.realCareer || []).concat(r.career || []).forEach((c) => {
            const key = c.teamId || c.name;
            if (!key || seenC[key]) return;
            seenC[key] = true;
            const tm = U.TEAM_INDEX[c.teamId];
            clubs.push(esc(tm ? (tm.code || tm.id) : (c.teamId || c.name || '?')));
          });
          const chips = clubs.slice(0, 5).map((c) => `<span class="career-chip">${c}</span>`).join('') + (clubs.length > 5 ? `<span class="career-chip more">+${clubs.length - 5}</span>` : '');
          return `<div class="ret-card ${r.isLegend ? 'legend' : ''} ${r.userClub ? 'mine' : ''}">
            <div class="rc-top">
              ${avatar({ id: r.playerId, name: r.name, role: r.role, teamId: r.teamId }, 44)}
              <div class="rc-id"><strong>${esc(r.name)}${r.isLegend ? '<span class="rc-crown" title="传奇选手">★</span>' : ''}</strong><small>${roleCell(r.role)} · ${r.age} 岁退役 · 巅峰 OVR ${r.peakOvr}</small></div>
              <span class="pill ${r.userClub ? 'gold' : 'subtle'} sm">${r.userClub ? '我队退役' : '联盟退役'}</span>
            </div>
            <div class="rc-span">${icon('clock', 12)} 职业生涯 ${r.debutYear}–${r.retireYear}（${r.proYears} 季）${r.titles ? ` · 冠军 ×${r.titles}` : ''}${r.mvps ? ` · MVP ×${r.mvps}` : ''}</div>
            <p class="rc-reason">${esc(r.reason)}</p>
            ${chips ? `<div class="rc-clubs">${chips}</div>` : ''}
            <div class="rc-foot"><span class="mk-chip good">${icon('briefcase', 11)} 退役后：${esc(r.postCareer.label)}</span><span class="cell-sub">${r.year} 赛季退役</span></div>
          </div>`;
        }).join('');
        return `<section class="panel retire-hall">
          <div class="panel-head"><div><span class="kicker">HALL OF FAREWELL</span><h3>退役名人堂</h3></div><span class="panel-note">累计退役 ${allRet.length} 人 · 传奇选手 ${legendCount} 人 · 最高退役年龄 ${maxAge} 岁</span></div>
          <div class="filter-row scroll-x ret-filter-row">
            ${[['all', '全部退役'], ['mine', '我队退役球员'], ['legend', '传奇选手']].map(([k, l]) => `<button class="fchip sm ${rf === k ? 'active' : ''}" data-action="setRetireFilter" data-val="${k}">${l}</button>`).join('')}
            <span class="result-count">显示 <b>${filtered.length}</b> 人</span>
          </div>
          <div class="ret-grid">${retCards || '<div class="empty-inline">当前筛选下暂无退役记录。</div>'}</div>
        </section>`;
      })()}

      <section class="panel">
        <div class="panel-head"><div><span class="kicker">ACHIEVEMENTS</span><h3>成就</h3></div><span class="panel-note">已解锁 ${unlockedCount} / ${achievements.length}</span></div>
        <div class="ach-grid">${achCards}</div>
      </section>
    </div>`;
  }

  function operationsView(S, ui) {
    const op = E.ensureOperations(S);
    const fin = E.getWeeklyFinance(S);
    const cap = E.getSalaryCap(S);
    const team = U.TEAM_INDEX[S.clubId] || {};
    const deal = fin.sponsorDeal;
    const deals = E.getActiveContracts(S);
    const merchInfo = E.getMerchWeekly(S);
    const sentimentLog = (op.sentimentLog || []).slice(-5).reverse();
    const runway = fin.net < 0 ? Math.round(S.cash / Math.abs(fin.net)) : null;
    const pct = Math.min(100, Math.round(cap.ratio * 100));
    const demandBanner = op.demand ? `<div class="window-banner open demand-banner ${op.demand.type === 'retire' ? 'retire' : ''}">
      <span class="wb-icon">${icon(op.demand.type === 'retire' ? 'medal' : 'alert', 22)}</span>
      <div class="wb-text"><strong>${op.demand.type === 'retire' ? '退役意向沟通' : '更衣室诉求待处理'} · ${esc(op.demand.name)}</strong><span>${esc(op.demand.title)} · ${op.demand.type === 'retire' ? '选手正考虑挂靴转型，你的态度将决定他是否立刻告别赛场' : '建议尽快回应，否则士气与默契会持续下滑'}</span></div>
      <button class="btn primary sm" data-action="openDemandModal">${op.demand.type === 'retire' ? '商谈去留' : '立即沟通'}</button>
    </div>` : '';

    const sponsorCards = D.SPONSORS.map((s) => {
      const unlocked = (team.rep || 0) >= s.reqRep;
      const current = op.sponsorId === s.id;
      const preview = current ? deal.weekly : s.weekly;
      return `<div class="op-card ${current ? 'on' : ''} ${unlocked ? '' : 'locked'}">
        <div class="opc-head"><strong>${esc(s.name)}</strong><span class="pill ${current ? 'win' : unlocked ? 'subtle' : 'warn'} sm">${current ? '合作中' : unlocked ? '可签约' : `需声望 ${s.reqRep}`}</span></div>
        <div class="opc-num">${s.weekly ? `+${s.weekly} 万<small>/周</small>` : '无商业收入'}</div>
        <p>${esc(s.desc)}</p>
        ${s.clause ? `<div class="opc-clause">${icon('shield', 12)} 考核：${esc(s.clause.label)}${current && !deal.clauseOk ? ` · <b class="neg">未达标，本周扣 ${deal.penalty} 万</b>` : ''}</div>` : ''}
        ${!current ? `<button class="btn sm ${unlocked ? 'primary' : 'ghost'}" data-action="setSponsor" data-id="${s.id}" ${unlocked ? '' : 'disabled'}>${unlocked ? '签约' : '声望不足'}</button>` : `<div class="opc-sat">满意度 <b>${Math.round(op.sponsorSatisfaction || 72)}%</b> · 周实收 ${preview} 万</div>`}
      </div>`;
    }).join('');

    const usedSocial = op.socialLastWeek === S.week && op.socialSeason === S.season;
    const socialCards = D.SOCIAL_ACTIONS.map((a) => `<div class="op-card social">
      <div class="opc-head"><span class="opc-glyph">${esc(a.glyph)}</span><strong>${esc(a.name)}</strong></div>
      <p>${esc(a.desc)}</p>
      <div class="opc-effects">
        <span class="mk-chip ${a.fan >= 0 ? 'good' : 'bad'}">粉丝 ${a.fan >= 0 ? '+' : ''}${a.fan}</span>
        <span class="mk-chip">信心 +${a.board}</span>
        <span class="mk-chip">赞助 +${a.sponsor}</span>
      </div>
      <button class="btn sm ${usedSocial ? 'ghost' : 'primary'}" data-action="socialAction" data-id="${a.id}" ${usedSocial ? 'disabled' : ''}>${usedSocial ? '本周已运营' : '发布运营'}</button>
    </div>`).join('');

    const hist = (op.demandHistory || []).slice().reverse().slice(0, 12);
    const histRows = hist.map((h) => {
      const label = { accept: '满足诉求', calm: '口头安抚', release: '同意挂牌', reject: h.type === 'retire' ? '合同约束留队' : '强硬拒绝', honor: '举办退役仪式', persuade: '挽留再战一季' }[h.choice] || h.choice;
      return `<tr><td>S${h.season} · W${h.week}</td><td><strong>${esc(h.name)}</strong></td><td>${h.type === 'raise' ? '加薪续约' : h.type === 'retire' ? '退役意向' : '首发诉求'}</td><td>${label}</td><td class="num">${h.cash ? `<span class="neg">${fmt(h.cash)} 万</span>` : '—'}</td></tr>`;
    }).join('');
    const socialLog = (op.socialLog || []).slice(-3).reverse().map((l) => `S${l.season}W${l.week} ${esc(l.name)}（粉丝 ${l.fan >= 0 ? '+' : ''}${l.fan}）`).join(' · ');

    return `<div class="view operations-view">
      <div class="page-head"><div><span class="kicker">CLUB OPERATIONS</span><h2>俱乐部运营</h2><p>商业赞助、社媒舆论、薪资帽与更衣室诉求：经营不止于赛场。</p></div><button class="btn primary sm" data-action="openSponsorNegotiation">${icon('bolt', 15)} 开启商务谈判</button></div>
      ${demandBanner}
      <section class="panel">
        <div class="panel-head"><div><span class="kicker">SALARY CAP</span><h3>薪资帽与财务健康</h3></div><span class="panel-note">薪资帽按联盟分红 + 周边收入动态核算</span></div>
        <div class="cap-box ${cap.over ? 'over' : cap.warn ? 'warn' : ''}">
          <div class="cap-top"><span>本年度薪资总额 <b>${fmt(cap.used)} 万</b> / 薪资帽 <b>${fmt(cap.cap)} 万</b></span><b class="${cap.over ? 'neg' : cap.warn ? 'warn-txt' : 'pos'}">${pct}%</b></div>
          <div class="cap-bar"><i style="width:${pct}%"></i><em title="预警线 ${Math.round(D.SALARY_CAP_WARN * 100)}%"></em></div>
          <div class="cap-notes">
            <span>${cap.over ? `${icon('alert', 13)} 超出薪资帽，每周董事会信心 -1.5` : cap.warn ? `${icon('info', 13)} 接近薪资帽，续约与引援需谨慎` : `${icon('check', 13)} 薪资结构健康`}</span>
            <span>周净收支 <b class="${fin.net >= 0 ? 'pos' : 'neg'}">${fin.net >= 0 ? '+' : ''}${fmt(fin.net)} 万</b> · 资金可支撑 ${runway == null ? '盈余运转' : `${runway} 周`}</span>
          </div>
        </div>
        <div class="op-flow">
          <div><span>联盟分红</span><b class="pos">+${fmt(fin.leagueShare)}</b></div>
          <div><span>商业赞助</span><b class="pos">+${fmt(deal.weekly)}</b></div>
          <div><span>周边与粉丝</span><b class="pos">+${fmt(fin.merch)}</b></div>
          <div><span>周薪支出</span><b class="neg">−${fmt(fin.payroll)}</b></div>
          <div><span>设施与梯队</span><b class="neg">−${fmt(fin.upkeep)}</b></div>
        </div>
      </section>
      <section class="panel">
        <div class="panel-head"><div><span class="kicker">SPONSORSHIP</span><h3>商业赞助合同</h3></div><span class="panel-note">俱乐部声望 ${team.rep || 0} · 满意度影响实收，成绩条款按赛季结算</span></div>
        <div class="op-grid">${sponsorCards}</div>
      </section>
      <section class="panel">
        <div class="panel-head"><div><span class="kicker">SOCIAL MEDIA</span><h3>每周社媒运营</h3></div><span class="panel-note">连发造势收益递减 · 当前连续 ${op.socialStreak || 0} 周${socialLog ? ` · 最近：${socialLog}` : ''}</span></div>
        <div class="op-grid four">${socialCards}</div>
      </section>
      <section class="panel">
        <div class="panel-head"><div><span class="kicker">V1.2 CONTRACTS</span><h3>生效商务合同</h3></div><span class="panel-note">最多 2 份生效合同 · 主合同同步计入旧赞助栏</span></div>
        ${deals.length ? `<div class="v12-contract-list">${deals.map((c, i) => `<div class="v12-contract-item">
          <div class="v12-contract-main">
            <div class="v12-contract-title">${esc(c.brandName || c.brandId)} <span class="v12-tag ${i === 0 ? 'gold' : ''} sm">${i === 0 ? '主合同' : '副赞助'}</span> <span class="v12-tag sm">${esc(((D.SPONSOR_STRATEGIES || []).find((st) => st.id === c.strategy) || {}).name || c.strategy || 'safe')}</span></div>
            <div class="v12-note">+${fmt(c.weekly)} 万/周 · S${c.seasonStart}–S${c.seasonEnd}（${c.years} 年）· 违约金 ${fmt(c.buyout)} 万${c.clause ? ` · 条款 ${esc(c.clause.label)}（未达标周扣 ${Math.round(c.clause.penalty * 100)}%）` : ''}</div>
          </div>
          <button class="btn sm ghost" data-action="sponsorTerminate" data-id="${esc(c.id)}">解约</button>
        </div>`).join('')}</div>` : '<div class="empty-inline">暂无谈判合同，当前沿用 1.1.x 赞助体系。点击「开启商务谈判」签约新品牌。</div>'}
      </section>
      <section class="panel">
        <div class="panel-head"><div><span class="kicker">FAN SENTIMENT</span><h3>舆论与粉丝</h3></div><span class="panel-note">赛果 / 连胜连败 / 让二追三 / 社媒与采访共同驱动，每周向 50 回归 1.5</span></div>
        <div class="v12-situation-card">
          <div class="v12-situation-item"><div class="v12-situation-label"><span>舆论口碑</span><span class="v12-tag ${op.publicSentiment >= 60 ? 'good' : op.publicSentiment < 25 ? 'bad' : ''}">${op.publicSentiment >= 60 ? '热度正循环' : op.publicSentiment < 25 ? '舆论反噬' : '平稳'}</span></div><div class="v12-situation-value">${Math.round(op.publicSentiment)}</div><div class="v12-sentiment-bar"><i class="v12-sentiment-fill" style="left:calc(${Math.max(0, Math.min(100, op.publicSentiment))}% - 1px)"></i></div></div>
          <div class="v12-situation-item"><div class="v12-situation-label"><span>粉丝动量（近 4 周均值）</span><span class="v12-tag ${op.fanMomentum >= 0 ? 'good' : 'bad'}">${signed(op.fanMomentum || 0)}</span></div><div class="v12-situation-value">${Math.round(S.fanbase || 0)} <small style="font-size:11px;font-weight:600;color:var(--muted)">粉丝热度</small></div><div class="v12-situation-meta">赞助满意度 ${Math.round(op.sponsorSatisfaction)}% · 舆论系数 ×${E.getSentimentFactor(S).toFixed(2)}</div></div>
          <div class="v12-situation-item"><div class="v12-situation-label"><span>近期舆论事件</span><span class="v12-tag">最近 ${sentimentLog.length}/20 条</span></div><div class="v12-sentiment-log">${sentimentLog.length ? sentimentLog.map((l) => `<div class="v12-sentiment-entry"><span>S${l.season}W${l.week} ${esc(l.reason || '舆情变动')}</span><span class="delta ${l.delta >= 0 ? 'up' : 'down'}">${l.delta >= 0 ? '+' : ''}${l.delta}</span></div>`).join('') : '<div class="v12-note">尚无舆情记录，比赛与社媒运营后开始累计。</div>'}</div></div>
        </div>
      </section>
      <section class="panel">
        <div class="panel-head"><div><span class="kicker">MERCHANDISE</span><h3>周边商品线</h3></div><span class="panel-note">每赛季最多同时运营 2 条 · 企划费每赛季仅首次扣一次 · 合计周产出 ≤ 14 万</span></div>
        <div class="v12-merch-grid">${(D.MERCH_LINES || []).map((l) => {
          const activeLine = merchInfo.lines.some((x) => x.lineId === l.lineId);
          const full = merchInfo.lines.length >= 2;
          return `<div class="v12-merch-card ${activeLine ? 'active' : ''}">
            <div class="v12-neg-row"><strong>${esc(l.name)}</strong><span class="v12-tag ${activeLine ? 'good' : ''} sm">${activeLine ? '运营中' : `+${l.weeklyBase} 万/周`}</span></div>
            <div class="v12-merch-cost">${activeLine ? '本季已投入' : `企划投入 ${l.investedCost} 万`}</div>
            <p class="v12-note">${esc(l.desc)}</p>
            <button class="btn sm ${activeLine || full ? 'ghost' : 'primary'}" data-action="selectMerchLine" data-id="${esc(l.lineId)}" ${activeLine || full ? 'disabled' : ''}>${activeLine ? '已上线' : full ? '已达 2 条上限' : '投入上线'}</button>
          </div>`;
        }).join('')}</div>
        <div class="v12-note" style="margin-top:8px">当前周周边收入 +${fmt(fin.merch)} 万 · 人气王首发 ${merchInfo.popularStarters} 人 · 舆论系数 ×${merchInfo.sentimentFactor.toFixed(2)}</div>
      </section>
      <section class="panel">
        <div class="panel-head"><div><span class="kicker">LOCKER ROOM LOG</span><h3>更衣室诉求记录</h3></div><span class="panel-note">处理诉求会影响士气、默契与董事会信心</span></div>
        ${histRows ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>时间</th><th>选手</th><th>诉求</th><th>处理</th><th>支出</th></tr></thead><tbody>${histRows}</tbody></table></div>` : '<div class="empty-inline">尚无诉求处理记录。</div>'}
      </section>
    </div>`;
  }


  function marketHonorBadges(p) {
    const L = global.RiftPlayerLore;
    const key = L && L.realKeyOf ? L.realKeyOf(p, p && p.name) : (p && p.real === false ? null : (p && p.name));
    const realHs = (key && L) ? L.honorsFor(key, 2027) : [];
    const list = realHs.concat((p.honors || []).filter((h) => h.inGame));
    let w = 0, m = 0, l = 0, f = 0, fsN = 0;
    const seen = {};
    list.forEach((h) => {
      const k = h.year + '|' + h.type + '|' + h.title;
      if (seen[k]) return; seen[k] = 1;
      if (h.type === 'worlds') w++; else if (h.type === 'firststand') fsN++; else if (h.type === 'msi' || h.type === 'msc') m++; else if (h.type === 'league') l++; else if (/FMVP/i.test(h.title)) f++;
    });
    const chips = [];
    if (w) chips.push(`<span class="hon-chip hc-w">S 冠 ×${w}</span>`);
    if (m) chips.push(`<span class="hon-chip hc-m">MSI ×${m}</span>`);
    if (fsN) chips.push(`<span class="hon-chip hc-m">先锋冠 ×${fsN}</span>`);
    if (l) chips.push(`<span class="hon-chip hc-l">联赛冠 ×${l}</span>`);
    if (f) chips.push(`<span class="hon-chip hc-f">FMVP ×${f}</span>`);
    return chips.length ? `<div class="mk-honors">${chips.join('')}</div>` : '';
  }

  /* ======================================================================
     国际赛中心（MSI / 季中杯 / 全球总决赛 · 全程可交互）
     ====================================================================== */
  function intlTeamName(S, ev, id) {
    if (!id) return '待定';
    const t = U.TEAM_INDEX[id] || ((ev && ev.teams) || []).find((x) => x.id === id) || ((S && S.teams) || []).find((x) => x.id === id);
    return t ? (t.name || t.code || id) : id;
  }

  function slotHintText(src, stage) {
    if (!src) return '待定';
    if (src.type === 'slotWinner') return `第 ${src.slot + 1} 场胜者`;
    if (src.type === 'slotLoser') return `第 ${src.slot + 1} 场败者`;
    if (src.type === 'seed' && stage.seedIds) return `种子位 ${src.idx + 1}`;
    return '待定（待前置赛果）';
  }

  function intlMatchCard(S, ev, m, stage) {
    const u = S.clubId;
    const isUserMatch = m.a === u || m.b === u;
    const ready = !m.played && m.a && m.b;
    const repOk = S.matchReports && m.id && S.matchReports[m.id];
    const nameA = m.a ? intlTeamName(S, ev, m.a) : slotHintText(m.srcA, stage);
    const nameB = m.b ? intlTeamName(S, ev, m.b) : slotHintText(m.srcB, stage);
    const bo = m.bestOf === 1 ? 'BO1' : m.bestOf === 3 ? 'BO3' : 'BO5';
    const subLabel = m.roundLabel && m.label && m.label !== m.roundLabel ? m.label : (m.label || m.roundLabel || '');
    let actions = '';
    if (ready) {
      const btns = [];
      if (isUserMatch) btns.push(`<button class="btn sm primary" data-action="intlLiveMatch" data-id="${esc(m.id)}">${icon('play', 13)} 直播</button>`);
      btns.push(`<button class="btn sm ghost" data-action="intlQuickSimMatch" data-id="${esc(m.id)}">快模拟</button>`);
      actions = `<div class="ei-m-actions">${btns.join('')}</div>`;
    } else if (m.played && repOk) {
      actions = `<div class="ei-m-actions"><button class="mini-btn accent" data-action="openMatchReport" data-id="${esc(m.id)}">逐局回放</button></div>`;
    }
    return `<div class="ei-mcard ${isUserMatch ? 'user-match' : ''} ${m.isChampionshipFinal ? 'final-card' : ''} ${m.played ? 'played' : ''}">
      ${subLabel ? `<div class="ei-m-top"><span>${esc(subLabel)}</span><b class="bo-tag">${bo}</b></div>` : `<div class="ei-m-top"><span>${m.played ? '已结束' : '待进行'}</span><b class="bo-tag">${bo}</b></div>`}
      <div class="ei-team-row ${m.winnerId && m.winnerId === m.a ? 'win' : ''} ${m.winnerId && m.winnerId !== m.a ? 'lose' : ''}">
        ${m.a ? crest(m.a, 22) : ''}<span class="ei-tname">${esc(nameA)}</span><b class="num">${m.played ? m.homeWins : ''}</b>
      </div>
      <div class="ei-team-row ${m.winnerId && m.winnerId === m.b ? 'win' : ''} ${m.winnerId && m.winnerId !== m.b ? 'lose' : ''}">
        ${m.b ? crest(m.b, 22) : ''}<span class="ei-tname">${esc(nameB)}</span><b class="num">${m.played ? m.awayWins : ''}</b>
      </div>
      <div class="ei-m-foot">
        <small>${m.played ? (m.mvp ? `MVP：${esc(m.mvp.name)}` : '比赛结束') : (m.eliminates ? '淘汰场次' : '积分/出线场次')}</small>
        ${actions}
      </div>
    </div>`;
  }

  function renderIntlLiveStageBody(S, ev, st, ui, forOverview) {
    const ms = st.matches || [];
    const played = ms.filter((m) => m.played);
    const unplayed = ms.filter((m) => !m.played);
    const readyUnplayed = unplayed.filter((m) => m.a && m.b);
    const statusTag = st.status === 'done' ? '<span class="pill win sm">阶段已结束</span>' : st.status === 'active' ? '<span class="pill gold sm">进行中</span>' : '<span class="pill subtle sm">未开始</span>';
    const head = `<div class="ei-stage-head">
      <div><span class="kicker">${esc(st.key || '').toUpperCase()}</span><h3>${esc(st.name)} ${statusTag}</h3><p>${esc(st.desc || '')}${st.desc && /BO[135]/.test(st.desc) ? '' : ` · BO${st.bestOf === 1 ? 1 : st.bestOf === 3 ? 3 : 5}`}</p></div>
      <div class="ei-stage-meta"><span>已赛 <b>${played.length}</b> / ${st.kind === 'swiss' || st.kind === 'roundRobin' || st.kind === 'doubleElim' ? ms.length : (ms.length || '—')} 场</span>${(st.qualifiers && st.qualifiers.length) ? `<span>晋级席位：<b>${st.qualifiers.length}</b></span>` : ''}</div>
    </div>`;

    if (st.status === 'pending' && !played.length) {
      const kindLabel = st.isGslGroupStage ? `GSL 双败小组赛（每组前 2 出线，全部 BO${st.bestOf || 5}）` : st.kind === 'singleElim' ? `单败淘汰赛（BO${st.bestOf || 5}）` : st.kind === 'doubleElim' ? `双败淘汰赛（BO${st.bestOf || 5}）` : st.kind === 'swiss' ? '瑞士轮（3 胜晋级 / 3 负淘汰）' : '小组循环赛';
      const rndInfo = st.roundLabels && st.roundLabels.length ? `赛制轮次：${st.roundLabels.join(' → ')}。` : '';
      return head + `<div class="panel pd-box ei-pending-box" style="padding:26px 22px;text-align:center">
        <div style="font-size:15px;font-weight:700;color:var(--txt);margin-bottom:8px">${esc(st.name)} 尚未开战</div>
        <p class="muted" style="margin:0 auto 14px;max-width:580px;line-height:1.75">本阶段为 ${esc(kindLabel)}。${esc(rndInfo)}完成前置阶段后，晋级队伍与完整对阵将自动生成；点击下方按钮可推进当前进行中阶段。</p>
        <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap">
          <button class="btn primary sm" data-action="intlSimStage">模拟当前阶段</button>
          <button class="btn ghost sm" data-action="intlAdvanceAI">推进至下一战</button>
        </div>
      </div>`;
    }

    if (st.kind === 'roundRobin') {
      const gs = st.groupStandings || [];
      const names = st.groupNames && st.groupNames.length ? st.groupNames : gs.map((_, i) => `小组 ${String.fromCharCode(65 + i)}`);
      const groupsHtml = gs.map((rows, gi) => {
        const gn = names[gi] || `小组 ${gi + 1}`;
        const gms = ms.filter((m) => (m.groupIdx === gi) || (m.groupName && m.groupName === gn));
        const sortedMs = gms.slice().sort((a, b) => (a.roundIdx || 0) - (b.roundIdx || 0));
        return `<div class="ei-group-block">
          <div class="panel pd-box ei-stand-box">
            <div class="pd-box-head"><span>${esc(gn)} · 积分榜</span><small>前 ${(st.advancePerGroup && st.advancePerGroup[gi]) || st.advancePerGroup || 2} 名出线</small></div>
            <div class="table-wrap"><table class="data-table compact"><thead><tr><th>#</th><th>战队</th><th>胜-负</th><th>小分</th><th>净胜</th></tr></thead><tbody>
              ${(rows || []).map((r) => `<tr class="${r.qualified ? 'q-row' : ''} ${r.teamId === S.clubId ? 'me-row' : ''}"><td class="num"><b>${r.place || ''}</b></td><td><div class="tbl-player">${crest(r.teamId, 20)}<span class="strong">${esc(intlTeamName(S, ev, r.teamId))}</span></div></td><td class="num">${r.w}-${r.l}</td><td class="num">${r.gf}:${r.ga}</td><td class="num ${r.gd >= 0 ? 'pos' : 'neg'}">${r.gd > 0 ? '+' : ''}${r.gd}</td></tr>`).join('')}
            </tbody></table></div>
          </div>
          ${forOverview ? '' : `<div class="ei-m-list-wrap"><div class="al-label" style="margin:10px 0 6px">${esc(gn)} 赛程赛果（${sortedMs.length} 场）</div><div class="ei-m-grid">${sortedMs.map((m) => intlMatchCard(S, ev, m, st)).join('')}</div></div>`}
        </div>`;
      }).join('');
      return head + `<div class="ei-groups-stack">${groupsHtml}</div>`;
    }

    if (st.kind === 'swiss') {
      const recs = st.records || {};
      const list = (st.seedIds || Object.keys(recs)).map((id) => Object.assign({ teamId: id }, recs[id] || { w: 0, l: 0, seed: 99 })).sort((a, b) => (b.w - a.w) || (a.l - b.l) || (a.seed - b.seed));
      const qCount = list.filter((r) => r.w >= 3).length;
      const curR = st.currentRound || 1;
      const curMs = ms.filter((m) => m.swissRound === curR || (!m.swissRound && curR === 1));
      const prevMs = ms.filter((m) => m.swissRound && m.swissRound < curR);
      return head + `<div class="ei-swiss-summary">当前第 <b>${curR}</b> / ${st.maxRounds || 5} 轮 · 已晋级 <b>${qCount}</b> / 8 队${st.qualifiers && st.qualifiers.length === 8 ? ' · 八强已全部产生！' : ''} · 任一方 2 胜或 2 负进入赛点 BO3，其余 BO1</div>
        ${curMs.length && st.status !== 'done' ? `<div class="al-label" style="margin:10px 0 8px">第 ${curR} 轮对阵</div><div class="ei-m-grid cols-4">${curMs.map((m) => intlMatchCard(S, ev, m, st)).join('')}</div>` : ''}
        <div class="panel pd-box" style="margin-top:12px">
          <div class="pd-box-head"><span>瑞士轮实时战绩榜</span><small>同战绩按种子顺位排列（引擎自动回避重复交手）</small></div>
          <div class="table-wrap"><table class="data-table compact"><thead><tr><th>#</th><th>战队</th><th>战绩</th><th>小分</th><th>状态</th></tr></thead><tbody>
            ${list.map((r, i) => `<tr class="${r.w >= 3 ? 'q-row' : ''} ${r.teamId === S.clubId ? 'me-row' : ''}"><td class="num">${i + 1}</td><td><div class="tbl-player">${crest(r.teamId, 20)}<span class="strong">${esc(intlTeamName(S, ev, r.teamId))}</span></div></td><td class="num"><b>${r.w} - ${r.l}</b></td><td class="num">${r.gf || 0}:${r.ga || 0}</td><td>${r.w >= 3 ? '<span class="pill win sm">晋级八强</span>' : r.l >= 3 ? '<span class="pill loss sm">3 负淘汰</span>' : '<span class="pill subtle sm">存活</span>'}</td></tr>`).join('')}
          </tbody></table></div>
        </div>
        ${forOverview || !prevMs.length ? '' : `<details class="rp-details" style="margin-top:10px"><summary>查看前 ${curR - 1} 轮已结束的 ${prevMs.length} 场比赛</summary><div class="ei-m-grid cols-4" style="margin-top:8px">${prevMs.map((m) => intlMatchCard(S, ev, m, st)).join('')}</div></details>`}`;
    }

    if (st.kind === 'qualifyMatches') {
      return head + `${(st.directQualifiers && st.directQualifiers.length) ? `<div class="ei-direct-q"><span class="al-label">已直通正赛队伍：</span>${st.directQualifiers.map((id) => `<span class="mk-chip good">${crest(id, 18)} ${esc(intlTeamName(S, ev, id))}</span>`).join('')}</div>` : ''}<div class="ei-m-grid">${ms.map((m) => intlMatchCard(S, ev, m, st)).join('')}</div>`;
    }

    // singleElim / doubleElim：按轮次分组卡片列
    const groups = [];
    ms.forEach((m) => {
      const rn = m.roundLabel || m.label || st.name;
      let g = groups.find((x) => x.name === rn);
      if (!g) { g = { name: rn, ms: [] }; groups.push(g); }
      g.ms.push(m);
    });
    return head + `<div class="ei-elim-grid">${groups.map((g) => `<div class="ei-elim-col">
      <div class="ei-col-title"><span>${esc(g.name)}</span><small>${g.ms.filter((m) => m.played).length}/${g.ms.length}</small></div>
      ${g.ms.map((m) => intlMatchCard(S, ev, m, st)).join('')}
    </div>`).join('')}</div>`;
  }

  function intlOverviewPanel(S, ev, st, ui) {
    const nx = E.getNextIntlUserMatch(S);
    const nextUpcoming = E.getNextUserMatchAnywhere ? E.getNextUserMatchAnywhere(S) : null;
    const elim = E.intlUserEliminated(S);
    let nextHtml = '';
    if (nx && nx.match) {
      const m = nx.match;
      const oppId = m.a === S.clubId ? m.b : m.a;
      const bo = m.bestOf;
      let pv = null, prob = null, tip = '';
      try {
        pv = E.getMatchPreview(S, m.a, m.b, bo, { isPlayoff: true });
        prob = m.a === S.clubId ? pv.pSeries : pv.pSeriesB;
        const oppCtx = m.a === S.clubId ? pv.ctxB : pv.ctxA;
        tip = E.tacticalTip(oppCtx.tactics.style, oppCtx.tactics.focus, S.tactics.style);
      } catch (e) { /* noop */ }
      const oppPlayers = D.ROLES.map((r) => {
        const ros = (ev.rosters && ev.rosters[oppId]) || [];
        const line = E.getBestLineup ? E.getBestLineup(S, oppId) : null;
        const pid = line && line[r];
        const pl = ros.find((p) => p.id === pid) || ros.find((p) => p.role === r) || ros[0];
        return pl ? { p: pl, r } : null;
      }).filter(Boolean);
      nextHtml = `<div class="panel pd-box ei-next-card">
        <div class="pd-box-head"><span>${icon('target', 16)} 我方下一战 · ${esc(nx.stage.name)}${m.label ? ' · ' + esc(m.label) : ''}</span><span class="pill gold">BO${bo}</span></div>
        <div class="ei-vs-row">
          <div class="ei-vs-team">${crest(S.clubId, 56)}<strong>${esc(U.TEAM_INDEX[S.clubId].name)}</strong><small>我方出战</small></div>
          <div class="ei-vs-mid"><b>${prob != null ? Math.round(prob * 100) + '%' : 'VS'}</b><span>赛前模拟胜率（BO${bo}）</span></div>
          <div class="ei-vs-team right"><div><strong>${esc(intlTeamName(S, ev, oppId))}</strong><small>${esc((U.TEAM_INDEX[oppId] || {}).region || '海外赛区')} · 对手</small></div>${crest(oppId, 56)}</div>
        </div>
        ${pv ? `<div class="duel-phases" style="margin:10px 0">${[['early', '前期'], ['mid', '中期'], ['late', '后期']].map(([k, lb]) => {
          const a = pv.ctxA.phases[k], b = pv.ctxB.phases[k];
          const aw = U.clamp(Math.round((a - 55) / 40 * 100), 8, 100), bw = U.clamp(Math.round((b - 55) / 40 * 100), 8, 100);
          return `<div class="dp-row"><span class="dp-label">${lb}</span><div class="dp-bars"><div class="dp-bar user"><i style="width:${aw}%"></i><b>${a.toFixed(1)}</b></div><div class="dp-bar opp"><i style="width:${bw}%"></i><b>${b.toFixed(1)}</b></div></div></div>`;
        }).join('')}</div>` : ''}
        <div class="ei-opp-starters"><div class="al-label" style="margin-bottom:6px">对手预计首发（点击看生涯）</div><div class="ei-starter-grid">${oppPlayers.map(({ p, r }) => `<button class="ei-p-chip" data-action="playerDetail" data-pid="${esc(p.id)}" data-name="${esc(p.name)}">${roleBadge(r, { short: true })}${avatar(p, 32)}<div><strong>${esc(p.name)}</strong><small>OVR ${p.ovr} · ${esc((p.champs || [])[0] || '')}</small></div></button>`).join('')}</div></div>
        ${tip ? `<p class="tip-sub" style="margin-top:10px">${icon('info', 13)} 教练组建议：${esc(tip)}</p>` : ''}
        <div class="ei-card-btns">
          <button class="btn primary" data-action="intlLiveMatch" data-id="${esc(m.id)}">${icon('play', 15)} 进入直播</button>
          <button class="btn ghost" data-action="intlQuickMatch" data-id="${esc(m.id)}">${icon('bolt', 15)} 快模拟本场</button>
          <button class="btn ghost" data-action="scoutOpponent" data-team="${esc(oppId)}">完整赛前情报</button>
          <button class="btn ghost" data-action="nav" data-view="tactics">调整战术</button>
        </div>
      </div>`;
    } else if (nextUpcoming) {
      const ns = nextUpcoming.stage;
      nextHtml = `<div class="pd-box ei-next-card"><div class="pd-box-head"><span>${icon('clock', 15)} 我方尚未登场</span><span class="pill subtle">直通后续阶段</span></div><p style="padding:10px 0;color:var(--txt-2);line-height:1.6">我方种子排位直通后续阶段，当前正在进行的「<b>${esc(st.name)}</b>」阶段无需我方出战。我方预计将在「<b>${esc(ns.name)}</b>」亮相 —— 你可以先推进其他赛区的比赛，或调整我方阵容与战术备战。</p>
      <div class="ei-card-btns"><button class="btn primary" data-action="intlAdvanceAI">${icon('play', 15)} 推进赛程（至下一战/阶段末）</button><button class="btn ghost" data-action="nav" data-view="roster">调整阵容</button><button class="btn ghost" data-action="nav" data-view="tactics">调整战术</button></div></div>`;
    } else if (ev.userParticipated && elim) {
      nextHtml = `<div class="pd-box ei-next-card"><div class="pd-box-head"><span>本届征程小结</span><span class="pill subtle">已结束我方赛程</span></div><p style="padding:10px 0;color:var(--txt-2)">我方在本阶段已无法继续晋级或被淘汰出局。你可以继续观看剩余国际赛强强对话，也可以选择「模拟本阶段」或「整届模拟」快速完成本届赛事并领取奖金与荣誉结算。</p>
      <div class="ei-card-btns"><button class="btn ghost" data-action="intlAdvanceAI">推进至阶段结束</button><button class="btn primary" data-action="intlSimStage">模拟本阶段</button><button class="btn primary" data-action="intlSimAll">整届模拟</button></div></div>`;
    } else {
      nextHtml = `<div class="pd-box ei-next-card"><p style="padding:8px 0;color:var(--txt-2)">本阶段比赛即将全部完成，请点击「推进赛程」或「模拟本阶段」进入下一阶段。</p><div class="ei-card-btns"><button class="btn primary" data-action="intlAdvanceAI">推进赛程</button><button class="btn ghost" data-action="intlSimStage">模拟本阶段</button></div></div>`;
    }

    // 最近战况 + 最近我方战绩
    const allPlayed = [];
    ev.stages.forEach((s) => (s.matches || []).forEach((m) => { if (m.played) allPlayed.push({ s, m }); }));
    const recent = allPlayed.slice(-8).reverse();
    const lastUser = ev.lastUserResult;
    const leftStats = `<div class="pd-box">
      <div class="pd-box-head"><span>最新赛果速览</span><small>全赛事最新 ${recent.length} 场</small></div>
      <div class="ei-recent-list">${recent.length ? recent.map(({ s, m }) => `<div class="ei-rec-row ${m.a === S.clubId || m.b === S.clubId ? 'me' : ''}">
        <span class="ei-rec-st">${esc(s.name)}</span>
        <span class="ei-rec-t">${crest(m.a, 18)}${esc(intlTeamName(S, ev, m.a))}</span>
        <b class="ei-rec-score">${m.homeWins} : ${m.awayWins}</b>
        <span class="ei-rec-t right">${esc(intlTeamName(S, ev, m.b))}${crest(m.b, 18)}</span>
      </div>`).join('') : '<div class="empty-inline">本届首场对决尚未开打，快去开启直播或推进赛程！</div>'}</div>
      ${lastUser ? `<div class="ei-last-user"><span>我方上一场（${esc(lastUser.stageName || '')}）</span><b class="${lastUser.won ? 'pos' : 'neg'}">${lastUser.won ? '胜' : '负'} ${esc(lastUser.scoreText)} vs ${esc(lastUser.oppName)}</b>${S.matchReports && S.matchReports[lastUser.matchId] ? `<button class="mini-btn accent" data-action="openMatchReport" data-id="${esc(lastUser.matchId)}">回放</button>` : ''}</div>` : ''}
    </div>`;
    return `<div class="ei-overview-grid">${nextHtml}<div class="ei-ov-side">${leftStats}
      <div class="pd-box"><div class="pd-box-head"><span>当前阶段：${esc(st.name)}</span><small>第 ${ev.stageIdx + 1} / ${ev.stages.length} 阶段</small></div><p class="modal-note" style="margin:0">${icon('shield', 14)} ${esc(st.desc || ev.formatText)}</p><button class="btn ghost sm wide" style="margin-top:8px" data-action="intlTab" data-tab="bracket">查看完整赛程与积分榜</button></div>
    </div></div>`;
  }

  function intlTeamsPanel(S, ev) {
    const ids = [];
    (ev.teams || []).forEach((t) => { if (!ids.includes(t.id)) ids.push(t.id); });
    (ev.lplTeamIds || []).forEach((id) => { if (!ids.includes(id)) ids.push(id); });
    (ev.participatingLeagueIds || []).forEach((id) => { if (!ids.includes(id)) ids.push(id); });
    const cards = ids.map((tid) => {
      const t = U.TEAM_INDEX[tid] || (ev.teams || []).find((x) => x.id === tid) || {};
      const line = E.getBestLineup(S, tid);
      const ros = E.getRoster(S, tid) || (ev.rosters && ev.rosters[tid]) || [];
      const plist = D.ROLES.map((r) => {
        const pid = line && line[r];
        const p = ros.find((x) => x.id === pid) || ros.find((x) => x.role === r);
        return p ? `<div class="itp-p" data-action="playerDetail" data-pid="${esc(p.id)}" data-name="${esc(p.name)}" title="查看 ${esc(p.name)} 生涯与荣誉">${roleBadge(r, { short: true })}<span class="itp-name">${esc(p.name)}${U.originTag(p) ? U.originTag(p) : ''}</span><b class="num">${p.ovr}</b></div>` : '';
      }).join('');
      return `<div class="pd-box intl-team-card ${tid === S.clubId ? 'me' : ''}">
        <div class="itp-head">${crest(tid, 38)}<div><strong>${esc(t.name || intlTeamName(S, ev, tid))}</strong><small>${esc(t.region || ((ev.lplTeamIds || []).includes(tid) ? 'LPL' : '国际赛区'))}</small></div>${ev.lplSeeds && ev.lplSeeds[tid] ? `<span class="pill gold sm">${esc(ev.lplSeeds[tid])}</span>` : `<span class="pill subtle sm">${esc(t.code || t.region || '参赛队')}</span>`}</div>
        <div class="itp-list">${plist}</div>
        <div class="itp-foot"><button class="btn sm ghost" data-action="openTeam" data-team="${esc(tid)}">战队情报</button><button class="btn sm ghost" data-action="scoutOpponent" data-team="${esc(tid)}">对手侦察</button></div>
      </div>`;
    }).join('');
    return `<div class="intl-teams-grid">${cards}</div>`;
  }

  function intlStatsPanel(S, ev) {
    const ps = ev.playerStats || {};
    const list = Object.keys(ps).map((k) => ps[k]).filter((x) => x && x.games > 0);
    const teamOf = (pid) => {
      for (const tid of Object.keys(ev.rosters || {})) {
        if ((ev.rosters[tid] || []).some((p) => p.id === pid)) return intlTeamName(S, ev, tid);
      }
      const ros = E.getUserRoster(S); const me = ros.find((p) => p.id === pid);
      return me ? U.TEAM_INDEX[S.clubId].name : '—';
    };
    const byKda = list.slice().sort((a, b) => (b.games - a.games) || ((b.ratingSum / b.games) - (a.ratingSum / a.games))).slice(0, 30);
    const rows = byKda.map((x, i) => `<tr>
      <td class="num"><b>${i + 1}</b></td>
      <td><button class="link-btn strong" data-action="playerDetail" data-pid="${esc(x.playerId || '')}" data-name="${esc(x.name)}">${esc(x.name)}</button></td>
      <td>${x.role ? roleBadge(x.role, { short: true }) : ''}</td>
      <td class="muted">${esc(teamOf(x.playerId))}</td>
      <td class="num">${x.games} 场</td><td class="num">${x.wins} 胜</td>
      <td class="num">${x.kills}/${x.deaths}/${x.assists}</td>
      <td class="num"><b>${x.deaths ? ((x.kills + x.assists) / x.deaths).toFixed(2) : (x.kills + x.assists).toFixed(2)}</b></td>
      <td class="num"><span class="rating-badge r-${x.ratingSum / x.games >= 7.5 ? 'great' : x.ratingSum / x.games >= 6.5 ? 'good' : 'mid'}">${(x.ratingSum / x.games).toFixed(2)}</span></td>
      <td class="num">${x.mvps || 0}</td>
    </tr>`).join('');
    return `<div class="panel pd-box">
      <div class="pd-box-head"><span>国际赛个人数据榜</span><small>按出场与场均评分综合展示前 30 名（独立于联赛数据）</small></div>
      ${byKda.length ? `<div class="table-wrap"><table class="data-table compact"><thead><tr><th>#</th><th>选手</th><th>位置</th><th>战队</th><th>出场</th><th>胜场</th><th>K / D / A</th><th>KDA</th><th>场均评分</th><th>MVP</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<div class="empty-inline">${icon('trend', 16)} 比赛开始后，所有上场选手的国际赛 K/D/A、评分与 MVP 数据将实时统计在这里。</div>`}
    </div>`;
  }

  function intlHistoryArchiveHtml(S, compact) {
    const arc = (S.intlArchive || []);
    if (!arc.length) return '';
    const items = arc.map((ev, i) => ({ ev, i })).reverse();
    const cards = items.map(({ ev, i }) => `<div class="arch-card">
      <div class="arch-top"><span class="arch-year">${ev.year}</span><span class="pill ${ev.championId === S.clubId ? 'gold' : 'subtle'}">${esc(ev.name || (ev.honorType === 'worlds' ? '全球总决赛' : (ev.honorType === 'firststand' ? '全球先锋赛' : '季中冠军赛')))}</span></div>
      <div class="arch-champ">${crest(ev.championId, 36)}<div><strong>${esc(ev.championName)}</strong><small>决赛 ${esc(ev.finalsScore || '—')} vs ${esc(ev.runnerUpName || '—')}</small></div></div>
      <div class="arch-meta">${ev.fmvp ? `<span>FMVP：<b class="link-btn" data-action="playerDetail" data-name="${esc(ev.fmvp.name)}">${esc(ev.fmvp.name)}</b></span>` : ''}${ev.userParticipated ? `<span class="muted">我方：${esc(ev.userFinishText || '')}</span>` : `<span class="muted">我方未参赛</span>`}</div>
      <button class="btn sm ghost wide" data-action="openIntlReportArchive" data-idx="${i}">查看完整阶段战报</button>
    </div>`);
    return `<div class="intl-archive-grid ${compact ? 'sm' : ''}">${cards.join('')}</div>`;
  }

  function ensurePatchCrestView(S, p) {
    if (!p || U.TEAM_INDEX[p.champId]) return;
    let meta = null;
    (S.intlArchive || []).forEach((ev) => (ev.teams || []).forEach((t) => { if (t.id === p.champId) meta = t; }));
    U.TEAM_INDEX[p.champId] = Object.assign({
      id: p.champId, code: p.champCode, name: p.champName, en: p.champName, year: p.year,
      glyph: String(p.champCode || '?').charAt(0),
      colors: { primary: '#b8892e', secondary: '#1f2a44' }
    }, meta || {}, { year: (meta && meta.year) || p.year });
  }

  function balancePatchLobbyCard(S) {
    const patch = S.balancePatch;
    const all = E.getBalancePatchList ? E.getBalancePatchList(S) : (patch ? [patch] : []);
    if (!patch) {
      return `<section class="panel rp-lobby-panel">
        <div class="panel-head"><div><span class="kicker">RIOT BALANCE PATCH</span><h3>拳头平衡补丁 · 谁夺冠就削谁</h3></div><span class="panel-note">特色规则</span></div>
        <div class="rp-lobby-empty">${icon('flame', 22)}<div><strong>三大赛冠军定制削弱机制已就绪</strong><p>全球先锋赛（First Stand）、MSI 与 S 赛冠军夺冠后，拳头都会发布平衡蓝贴：被削招牌英雄全局变弱，被削冠军还额外承受研究与夺冠体系针对（MSC 等特殊赛不触发）。</p></div></div>
      </section>`;
    }
    ensurePatchCrestView(S, patch);
    const active = E.isBalancePatchActive(S, patch);
    const ratio = active ? Math.round((patch.weeksLeft / patch.weeksTotal) * 100) : 0;
    const isMine = patch.champId === S.clubId || !!(E.getPatchImpactForTeam && E.getPatchImpactForTeam(S, S.clubId) && E.getPatchImpactForTeam(S, S.clubId).isTarget);
    const myImp = E.getPatchImpactForTeam ? E.getPatchImpactForTeam(S, S.clubId) : null;
    const status = active
      ? `<span class="pill loss">生效中 · 剩余 ${patch.weeksLeft}/${patch.weeksTotal} 周（${ratio}% 强度）</span>`
      : (patch.weeksLeft > 0 && (S.year || 0) < (patch.effectiveYear || patch.year)
        ? `<span class="pill gold">蓄力中 · ${patch.effectiveYear} 赛季第 1 周生效（共 ${patch.weeksTotal} 周）</span>`
        : `<span class="pill subtle">影响已完全消退</span>`);
    const chips = (patch.nerfedChamps || []).map((n) => `<span class="rp-lobby-chip" title="冠军使用者：${esc(n.playerName)}"><i>${esc((D.ROLE_META[n.role] || {}).short || n.role)}</i>${esc(n.name)}</span>`).join('');
    const foot = (isMine && myImp && myImp.isTarget)
      ? `<div class="rp-lobby-self warn">${icon('alert', 16)}<div><b>我方正处于版本削弱中心！</b>当前战术下平均三阶段实战分 −${myImp.avgDrop.toFixed(2)}。${myImp.styleDrop > 0 ? `换用非「${esc(patch.styleLabel)}」战术可再免 −${myImp.styleDrop.toFixed(2)} 体系惩罚。` : (patch.teamStyle !== 'balanced' ? '切换非夺冠战术风格可免体系惩罚。' : '该冠军夺冠体系为均衡型，无额外体系惩罚。')}</div>
          ${active || patch.weeksLeft > 0 ? (patch.bootcampUsed ? '<button class="btn sm ghost" disabled>版本特训已完成</button>' : `<button class="btn sm primary" data-action="patchBootcamp" data-id="${esc(patch.id)}">${icon('bolt', 13)} 版本特训（${E.PATCH_BOOTCAMP_COST || 250} 万）</button>`) : ''}
        </div>`
      : (active && myImp && myImp.avgDrop > 0.005
        ? `<div class="rp-lobby-self ok">${icon('info', 16)}<div><b>我方非被削主角，仅受轻微英雄池波及。</b>我方部分选手池内命中被削英雄，当前平均三阶段实战分 −${myImp.avgDrop.toFixed(2)}（被削冠军承受重得多的专属针对）。BP 少拿被削英雄即可规避。</div></div>`
        : `<div class="rp-lobby-self ok">${icon('shield', 16)}<div><b>我方完全未受本次削弱影响。</b> 我方首发英雄池未命中被削英雄${active ? `；被削冠军对手正处版本阵痛期，正是联赛抢分好机会。` : '。'}</div></div>`);

    return `<section class="panel rp-lobby-panel ${isMine ? 'is-mine' : ''}">
      <div class="panel-head"><div><span class="kicker">RIOT BALANCE PATCH · v${esc(patch.patchNo)}</span><h3>当前版本环境 · 拳头对冠军的定制削弱</h3></div>
        <div class="head-actions">${all.length > 1 ? `<span class="panel-note">历史蓝贴 ${all.length} 份</span>` : ''}<button class="btn primary sm" data-action="openRiotPatch" data-id="${esc(patch.id)}">${icon('book', 14)} 查看蓝贴</button></div>
      </div>
      <div class="rp-lobby-body">
        <div class="rp-lobby-top">
          ${crest(patch.champId, 46)}
          <div class="rp-lobby-title"><strong>${esc(patch.champName)}</strong><span>${esc(patch.eventName && String(patch.eventName).indexOf(String(patch.year)) === 0 ? patch.eventName : patch.year + ' ' + patch.eventName)} 冠军 · 被削核心体系：${esc(patch.styleLabel)}</span></div>
          <div class="rp-lobby-pills">${status}${isMine ? '<span class="pill gold">我方冠军</span>' : ''}</div>
        </div>
        <div class="rp-lobby-chips"><small>遭削英雄（全服削弱）：</small>${chips}</div>
        ${foot}
      </div>
    </section>`;
  }

  function intlLobbyView(S, ui) {
    const year = S.year || 2024;
    const isLpl = (S.leagueTier || 'lpl') === 'lpl';
    const standings = E.getStandings(S);
    const weeks = E.getSeasonWeeks(S) || 22;
    const msiWeek = Math.round(weeks * 12 / 22);
    const fstWeek = Math.max(3, Math.round(weeks * 3.5 / 22));
    const msiEligibleYear = year >= 2015;
    const msiRuleText = year === 2020 ? '2020 年史实 MSI 停办，特别篇还原为「季中杯 MSC」：LPL 积分前 4 对阵 LCK 4 支劲旅，中韩对抗 BO1 小组循环 + BO5 淘汰。'
      : year < 2023 ? `MSI 名额：联赛（春季赛）积分第 1 名代表 LPL 出征（${year <= 2019 ? '直通正赛/入围直通' : '进入分组循环赛'}）。` : 'MSI 名额：联赛积分前 2 名代表 LPL 出征（第 1 名直通正赛双败阶段，第 2 名从入围赛打起）。';
    const worldsSeats = year <= 2013 ? 2 : year <= 2019 ? 3 : 4;
    const topRows = standings.slice(0, Math.max(6, year >= 2023 ? 6 : 4)).map((r, i) => `<tr class="${i < (year >= 2023 ? 2 : 1) && msiEligibleYear ? 'q-row' : ''} ${r.teamId === S.clubId ? 'me-row' : ''}">
      <td class="num"><b>${r.rank}</b></td><td><div class="tbl-player">${crest(r.teamId, 22)}<strong>${esc(intlTeamName(S, null, r.teamId))}</strong></div></td><td class="num">${r.wins} 胜 ${r.losses} 负</td><td class="num">${r.gameDiff > 0 ? '+' : ''}${r.gameDiff}</td><td>${msiEligibleYear && i < (year >= 2023 ? 2 : 1) ? `<span class="pill gold sm">${year >= 2023 ? (i === 0 ? 'MSI 1号种子直通' : 'MSI 2号种子') : 'MSI 出征资格线'}</span>` : `<span class="muted">—</span>`}</td>
    </tr>`).join('');

    return `<div class="view intl-view intl-lobby">
      <div class="intl-lobby-hero">
        <div class="ilh-main">
          <span class="kicker">INTERNATIONAL STAGE · ${year}</span>
          <h2>${year >= 2025 ? '国际赛事中心 · 先锋赛 / MSI / S 赛' : '国际赛事中心 · MSI 与全球总决赛'}</h2>
          <p>告别一键瞬间出结果的草率国际赛。这里还原各年份真实赛制演进：入围赛循环、小组赛单循环、瑞士轮 3 胜晋级 3 负淘汰、无重置双败 BO5 与单败淘汰 BO5 —— 每一场都能进直播指挥、看数据、查对手生涯。</p>
          <div class="ilh-pills">${year >= 2025 ? `<span class="pill open">先锋赛窗口：约第 ${fstWeek} 周</span>` : ''}<span class="pill gold">MSI 窗口：约第 ${msiWeek} 周</span><span class="pill subtle">S 赛窗口：季后赛结束后</span><span class="pill subtle">历史档案最多保留 24 届</span></div>
        </div>
        <div class="ilh-flags"><div>${icon('shield', 34)}</div><strong>${year} 国际赛历</strong><small>${year >= 2025 ? '先锋赛 + MSI + S 赛' : (msiEligibleYear ? (year === 2020 ? 'MSC 特别篇' : 'MSI + S 赛') : '早期联赛 · S 赛为主')}</small></div>
      </div>

      ${year >= 2025 ? `<section class="panel" style="margin-bottom:12px">
        <div class="panel-head"><div><span class="kicker">FIRST STAND · 全球先锋赛</span><h3>全球先锋赛席位与赛制规则</h3></div><span class="panel-note">预计第 ${fstWeek} 周开赛（常规赛早期挂起）</span></div>
        <p class="lobby-rule">${year === 2025 ? 'LPL 联赛积分第 1 名代表赛区出征（2025 首届共 5 支赛区队：LPL / LCK / LEC / LTA / LCP 各 1 席）。赛制：5 队 BO3 单循环（第 5 名淘汰）→ 前四名交叉半决赛 BO5（1v4 / 2v3）→ 总决赛 BO5。' : 'LPL 联赛积分前 2 名代表赛区出征（2026 年起 8 支代表队、全部比赛 BO5）。赛制：两组 GSL 双败小组赛（每组 4 队 5 场 BO5，每组前 2 出线）→ A1 对 B2、B1 对 A2 交叉半决赛 BO5 → 总决赛 BO5。'}</p>
      </section>` : ''}

      <div class="ei-lobby-grid">
        <section class="panel">
          <div class="panel-head"><div><span class="kicker">MSI QUALIFICATION</span><h3>季中赛资格争夺形势</h3></div><span class="panel-note">${msiEligibleYear ? `预计第 ${msiWeek} 周开赛` : `${year} 年 MSI 尚未创立（首届 2015 年）`}</span></div>
          ${isLpl ? `<p class="lobby-rule">${esc(msiRuleText)}</p>
          <div class="table-wrap"><table class="data-table compact"><thead><tr><th>名次</th><th>俱乐部</th><th>战绩</th><th>小分</th><th>资格状态</th></tr></thead><tbody>${topRows}</tbody></table></div>` : `<p class="lobby-rule">当前身处次级联赛（LSPL / LDL），LPL 顶级联赛队伍代表赛区出征 MSI 与 S 赛；升级至 LPL 后即可争夺国际赛席位。</p>`}
        </section>
        <section class="panel">
          <div class="panel-head"><div><span class="kicker">WORLDS QUALIFICATION</span><h3>全球总决赛席位规则</h3></div><span class="panel-note">今年 LPL 拥有 <b>${worldsSeats}</b> 个正赛名额</span></div>
          <div class="lobby-rules-list">
            <div class="lr-item"><b>席位数演进</b><p>2013 年 2 席 → 2014–2019 年 3 席 → 2020 年起 4 席（第 4 种子按当年规则参加入围赛或直接进瑞士轮）。</p></div>
            <div class="lr-item"><b>出征顺位</b><p>季后赛冠军与亚军分列前两位，随后按季后赛淘汰轮次（同轮参考常规赛排名）及常规赛积分顺位依次递补。${year >= 2020 ? '前 3 种子直通正赛/瑞士轮，第 4 种子按当年赛制参加入围赛。' : '各队直接晋级主赛事小组。'}</p></div>
            <div class="lr-item"><b>赛制演进</b><p>${year < 2023 ? `当年 S 赛：入围赛（按年份配额）→ 4 组小组赛 BO1 前二出线 → 8 队单败淘汰 BO5。` : `当年 S 赛：入围赛决出 2 席 → 16 队瑞士轮（3 胜晋级 / 3 负淘汰，赛点 BO3）→ 8 队单败淘汰 BO5。`}</p></div>
          </div>
        </section>
      </div>

      ${balancePatchLobbyCard(S)}

      ${S.lastIntlEvent ? `<section class="panel last-intl-panel">
        <div class="panel-head"><div><span class="kicker">LATEST RESULT</span><h3>最近一届国际赛战报</h3></div><button class="btn primary sm" data-action="openIntlReport">查看完整战报</button></div>
        <div class="last-intl-banner">${crest(S.lastIntlEvent.championId, 48)}<div><strong>${esc(S.lastIntlEvent.name)} 冠军：${esc(S.lastIntlEvent.championName)}</strong><span>决赛 ${esc(S.lastIntlEvent.finalsScore || '—')} 击败 ${esc(S.lastIntlEvent.runnerUpName || '')}${S.lastIntlEvent.fmvp ? ' · FMVP ' + esc(S.lastIntlEvent.fmvp.name) : ''}${S.lastIntlEvent.userFinishText ? ' · 我方：' + esc(S.lastIntlEvent.userFinishText) : ''}</span></div><button class="btn ghost" data-action="nav" data-view="honors">前往荣誉室</button></div>
      </section>` : ''}

      ${(S.intlArchive || []).length ? `<section class="panel">
        <div class="panel-head"><div><span class="kicker">HALL OF HISTORY</span><h3>历届国际赛史册</h3></div><span class="panel-note">共收录 ${S.intlArchive.length} 届完整阶段战报，点击随时回看</span></div>
        ${intlHistoryArchiveHtml(S)}
      </section>` : `<section class="panel"><div class="empty-inline">${icon('medal', 16)} 首届国际赛结束后，历届 MSI 与 S 赛的完整对阵、小组积分、FMVP 都会收录在史册中。</div></section>`}
    </div>`;
  }

  function intlView(S, ui) {
    const ev = S.intlLive;
    if (!ev) return intlLobbyView(S, ui);
    const activeIdx = ev.stageIdx || 0;
    const viewIdx = (ui.intlStageViewIdx != null && ui.intlStageViewIdx >= 0 && ui.intlStageViewIdx < ev.stages.length) ? ui.intlStageViewIdx : activeIdx;
    const st = ev.stages[viewIdx] || ev.stages[activeIdx];
    const tab = ui.intlTab || 'overview';
    const lplTeams = (ev.lplTeamIds || []).map((id) => `<span class="ei-seed-chip" title="${esc(ev.lplSeeds[id] || '')}">${crest(id, 24)}<b>${esc(intlTeamName(S, ev, id))}</b><small>${esc(ev.lplSeeds[id] || '')}</small></span>`).join('');
    const steps = ev.stages.map((s, i) => `<button class="ei-step ${i === activeIdx ? 'active' : ''} ${s.status === 'done' ? 'done' : ''}" data-action="intlStageView" data-idx="${i}" title="点击查看 ${esc(s.name)} 赛程与对阵"><span class="ei-step-n">${s.status === 'done' ? '✓' : i + 1}</span><span class="ei-step-name">${esc(s.name)}</span></button>`).join('<span class="ei-step-sep">›</span>');

    const nx = E.getNextIntlUserMatch(S);
    const elim = E.intlUserEliminated(S);
    const tabsHtml = `<div class="seg-tabs ei-tabs">
      <button class="seg-tab ${tab === 'overview' ? 'active' : ''}" data-action="intlTab" data-tab="overview">${icon('dashboard', 15)} 总览与下一战</button>
      <button class="seg-tab ${tab === 'bracket' ? 'active' : ''}" data-action="intlTab" data-tab="bracket">${icon('medal', 15)} 赛程与对阵</button>
      <button class="seg-tab ${tab === 'teams' ? 'active' : ''}" data-action="intlTab" data-tab="teams">${icon('roster', 15)} 参赛队伍</button>
      <button class="seg-tab ${tab === 'stats' ? 'active' : ''}" data-action="intlTab" data-tab="stats">${icon('trend', 15)} 赛事数据榜</button>
    </div>`;

    let body = '';
    if (tab === 'overview') body = intlOverviewPanel(S, ev, ev.stages[activeIdx], ui);
    else if (tab === 'bracket') {
      const viewChips = ev.stages.map((s, i) => `<button class="fchip sm ${i === viewIdx ? 'active' : ''}" data-action="intlStageView" data-idx="${i}">${esc(s.name)}${s.status === 'done' ? ' ✓' : i === activeIdx ? ' ●' : ''}</button>`).join('');
      body = `<div class="pd-box" style="margin-bottom:12px"><div class="ei-stage-chips">${viewChips}</div></div>${renderIntlLiveStageBody(S, ev, st, ui, false)}`;
    } else if (tab === 'teams') body = intlTeamsPanel(S, ev);
    else body = intlStatsPanel(S, ev);

    return `<div class="view intl-view intl-live-view">
      <div class="intl-hero-v2">
        <div class="ih-top">
          <div class="ih-title"><span class="kicker">${ev.year} · ${(ev.honorType || ev.type) === 'worlds' ? 'WORLD CHAMPIONSHIP' : (ev.honorType || ev.type) === 'firststand' ? 'FIRST STAND' : (ev.honorType || ev.type) === 'msc' ? 'MID-SEASON CUP' : 'MID-SEASON INVITATIONAL'}</span><h2>${esc(ev.label)}</h2><p>${esc(ev.formatText || '')}</p></div>
          <span class="pill gold">阶段 ${activeIdx + 1} / ${ev.stages.length}</span>
        </div>
        <div class="ih-lpl-row"><span class="ih-lpl-label">LPL 出征军团</span><div class="ih-seeds">${lplTeams || '<span class="muted">本届我方联赛未获席位</span>'}</div></div>
        <div class="ei-pipeline">${steps}</div>
      </div>

      <div class="intl-control-bar">
        <div class="icb-status">${nx && nx.match ? `<span class="pill open">轮到我方出战 · ${esc(E.getActiveIntlStage(S).name)}</span>` : !ev.userParticipated ? `<span class="pill subtle">我方未获本届参赛资格 · 可推进观赛</span>` : elim ? `<span class="pill subtle">我方本届征程已结束</span>` : `<span class="pill subtle">其他赛区交锋中</span>`}</div>
        <div class="icb-btns">
          ${nx && nx.match ? `<button class="btn primary" data-action="intlLiveMatch" data-id="${esc(nx.match.id)}">${icon('play', 15)} 直播下一场</button><button class="btn ghost" data-action="intlQuickMatch">快模拟本场</button>` : ''}
          <button class="btn ghost" data-action="intlAdvanceAI">${icon('arrowUp', 15)} 推进至下一战</button>
          <button class="btn ghost" data-action="intlSimStage">${icon('refresh', 15)} 模拟本阶段</button>
          <button class="btn ghost" data-action="intlSimAll">${icon('clock', 15)} 整届模拟</button>
        </div>
      </div>
      ${tabsHtml}
      <div class="ei-tab-content">${body}</div>
    </div>`;
  }

  /* ======================================================================
     v1.2.4 复盘数据中心：经济差曲线与战术统计视图
     ====================================================================== */
  function reviewCurveSVG(points, opts) {
    opts = opts || {};
    const w = opts.width || 640, h = opts.height || 180;
    const pad = { l: 42, r: 14, t: 14, b: 24 };
    const data = (points || []).filter((p) => p && isFinite(p.goldDiff));
    if (!data.length) return `<div class="rv-empty">${icon('trend', 16)} 暂无经济曲线数据，打完第一场比赛后自动生成。</div>`;
    const maxAbs = Math.max(2500, ...data.map((p) => Math.abs(p.goldDiff)));
    const maxMin = Math.max(1, ...data.map((p) => p.min || 0));
    const x = (m) => pad.l + (m / maxMin) * (w - pad.l - pad.r);
    const y = (g) => pad.t + (1 - (g + maxAbs) / (2 * maxAbs)) * (h - pad.t - pad.b);
    const z = y(0);
    const line = data.map((p, i) => `${i ? 'L' : 'M'}${x(p.min).toFixed(1)},${y(p.goldDiff).toFixed(1)}`).join(' ');
    const last = data[data.length - 1];
    const area = `${line} L${x(last.min).toFixed(1)},${z.toFixed(1)} L${x(data[0].min).toFixed(1)},${z.toFixed(1)} Z`;
    const marks = (opts.marks || []).map((p) => `<circle cx="${x(p.min).toFixed(1)}" cy="${y(p.goldDiff).toFixed(1)}" r="3.6" class="rv-curve-mark"><title>${esc(p.text || (p.min + ' 分钟'))}</title></circle>`).join('');
    const grid = [-maxAbs, -maxAbs / 2, 0, maxAbs / 2, maxAbs].map((v) => `<line x1="${pad.l}" y1="${y(v).toFixed(1)}" x2="${w - pad.r}" y2="${y(v).toFixed(1)}" class="${v === 0 ? 'rv-zero' : 'rv-grid'}"/><text x="${pad.l - 6}" y="${(y(v) + 3).toFixed(1)}" text-anchor="end" class="rv-axis">${v > 0 ? '+' : ''}${(v / 1000).toFixed(1)}k</text>`).join('');
    const ticks = [0, 10, 20, 30, 40, 50].filter((m) => m <= maxMin).map((m) => `<text x="${x(m).toFixed(1)}" y="${h - 6}" text-anchor="middle" class="rv-axis">${m}'</text>`).join('');
    return `<svg class="rv-curve" viewBox="0 0 ${w} ${h}" role="img" aria-label="经济差曲线">
      ${grid}${ticks}
      <path d="${area}" class="rv-curve-area ${last.goldDiff >= 0 ? 'pos' : 'neg'}"/>
      <path d="${line}" class="rv-curve-line"/>
      ${marks}
    </svg>`;
  }

  function analyticsView(S, ui) {
    const A = E.buildAnalytics(S, (ui.analyticsSeason == null ? 'all' : ui.analyticsSeason));
    const s = A.summary;
    const tab = ['overview', 'players', 'draft', 'archive'].includes(ui.analyticsTab) ? ui.analyticsTab : 'overview';
    const seasons = A.seasons.length ? A.seasons : [S.season];
    const seasonChips = `<button class="fchip sm ${A.season === 'all' ? 'active' : ''}" data-action="setAnalyticsSeason" data-season="all">全部赛季</button>`
      + seasons.map((y) => `<button class="fchip sm ${A.season === y ? 'active' : ''}" data-action="setAnalyticsSeason" data-season="${y}">${y} 赛季</button>`).join('');
    const tabs = [
      ['overview', 'trend', '赛季走势'], ['players', 'roster', '选手表现'],
      ['draft', 'shield', 'BP 偏好'], ['archive', 'book', '复盘档案']
    ].map(([k, ic, label]) => `<button class="seg-tab ${tab === k ? 'active' : ''}" data-action="setAnalyticsTab" data-tab="${k}">${icon(ic, 15)} ${label}</button>`).join('');
    const winLoss = A.reports.slice().reverse().map((m) => `<span class="an-dot ${m.win ? 'win' : 'loss'}" title="${esc(m.stage + (m.week ? ' 第' + m.week + '周' : '') + ' vs ' + m.oppName + ' ' + m.score)}"></span>`).join('');
    const goldPts = A.games.map((g, i) => ({
      min: i + 1, goldDiff: g.goldDiff,
      text: `${g.stage}${g.week ? ' W' + g.week : ''} 第${g.gameIdx + 1}局 vs ${g.oppName}`
    }));
    const avgPhase = (fn) => Math.round(A.games.reduce((a, g) => a + fn(g), 0) / Math.max(1, A.games.length));
    const tiles = [
      { ic: 'medal', label: '系列赛战绩', val: `${s.seriesWins} 胜 ${s.series - s.seriesWins} 负`, sub: `胜率 ${s.winRate}% · 共 ${s.series} 个 BO` },
      { ic: 'trend', label: '小局胜率', val: `${s.gameWins} / ${s.games}`, sub: `场均时长 ${s.avgDuration} 分钟` },
      { ic: 'bolt', label: '场均经济差', val: `${s.avgGoldDiff >= 0 ? '+' : ''}${fmt(s.avgGoldDiff)}`, sub: `前 10 分钟 ${s.avgEarlyGold >= 0 ? '+' : ''}${fmt(s.avgEarlyGold)} · 中期 ${s.avgMidGold >= 0 ? '+' : ''}${fmt(s.avgMidGold)}`, tone: s.avgGoldDiff >= 0 ? 'pos' : 'neg' },
      { ic: 'flame', label: '一血率', val: `${s.firstBloodRate}%`, sub: `小龙控制 ${s.dragonRate}%` },
      { ic: 'star', label: '场均评分', val: s.avgRating.toFixed(2), sub: `覆盖 ${A.players.length} 名出场选手` },
      { ic: 'shield', label: '复盘档案', val: `${A.reports.length} 场`, sub: `已存教练笔记 ${Object.keys(A.notes || {}).length} 条` }
    ].map((t) => `<div class="an-tile"><span class="an-tile-ico">${icon(t.ic, 16)}</span><span class="an-tile-label">${t.label}</span><b class="an-tile-val ${t.tone || ''}">${t.val}</b><small>${t.sub}</small></div>`).join('');
    let content = '';
    if (tab === 'overview') {
      const phases = [
        { label: '对线期 0–10′', val: avgPhase((g) => g.earlyGold) },
        { label: '中期 10–22′', val: avgPhase((g) => g.midGold) },
        { label: '终局经济差', val: avgPhase((g) => g.goldDiff) }
      ].map((p) => {
        const w = Math.min(50, Math.max(3, Math.abs(p.val) / 120));
        return `<div class="an-phase-row"><span>${p.label}</span><div class="an-phase-track"><i class="${p.val >= 0 ? 'pos' : 'neg'}" style="left:${(p.val >= 0 ? 50 : 50 - w).toFixed(1)}%;width:${w.toFixed(1)}%"></i></div><b class="${p.val >= 0 ? 'pos' : 'neg'}">${p.val >= 0 ? '+' : ''}${fmt(p.val)}</b></div>`;
      }).join('');
      content = `<div class="an-overview">
        <section class="an-card">
          <div class="an-card-head"><span>${icon('trend', 15)} 逐局经济差走势</span><small>我方视角 · 每个点为一局终局经济差</small></div>
          ${reviewCurveSVG(goldPts, { height: 190, marks: goldPts.filter((_, i) => i % 3 === 0) })}
        </section>
        <section class="an-card">
          <div class="an-card-head"><span>${icon('flame', 15)} 阶段运营均值</span><small>基于时间轴真实经济节点</small></div>
          <div class="an-phase-list">${phases}</div>
          <div class="an-wl"><span>${icon('check', 13)} 胜负序列</span><div class="an-dots">${winLoss || '<small>暂无已完成比赛</small>'}</div></div>
        </section>
      </div>`;
    } else if (tab === 'players') {
      const rows = A.players.map((p, i) => `<tr>
        <td class="an-rank">${String(i + 1).padStart(2, '0')}</td>
        <td><div class="gd-player">${avatar({ name: p.name, role: p.role }, 26)}<div><strong>${esc(p.name)}</strong><small>${esc(p.topChamp)}</small></div></div></td>
        <td>${roleBadge(p.role, { short: true })}</td>
        <td class="num">${p.games}</td>
        <td class="num"><b>${p.kda.toFixed(2)}</b><small>${p.avgK}/${p.avgD}/${p.avgA}</small></td>
        <td class="num"><small>${(p.avgDmg / 1000).toFixed(1)}k</small></td>
        <td class="num"><small>${(p.avgGold / 1000).toFixed(1)}k</small></td>
        <td class="num"><span class="rating-badge r-${p.avgRating >= 8 ? 'great' : p.avgRating >= 7 ? 'good' : p.avgRating >= 6 ? 'mid' : 'bad'}">${p.avgRating.toFixed(2)}</span><small>最高 ${p.best.toFixed(1)}</small></td>
      </tr>`).join('');
      content = A.players.length
        ? `<section class="an-card"><div class="an-card-head"><span>${icon('roster', 15)} 出场选手场均表现</span><small>按场均评分排序 · 仅统计我方选手</small></div><div class="table-wrap"><table class="data-table compact an-table"><thead><tr><th>#</th><th>选手 / 常用英雄</th><th>位置</th><th>局数</th><th>KDA</th><th>场均伤害</th><th>场均经济</th><th>评分</th></tr></thead><tbody>${rows}</tbody></table></div></section>`
        : `<div class="empty-inline">${icon('trend', 16)} 打完比赛后，这里会自动汇总每名选手的评分、KDA、伤害与英雄池。</div>`;
    } else if (tab === 'draft') {
      const picked = A.champions.filter((c) => c.picked > 0).slice(0, 12);
      const banned = A.champions.filter((c) => c.bans > 0).slice(0, 12);
      const chip = (c, mode) => `<span class="an-champ-chip ${mode}" title="${mode === 'pick' ? '选用 ' + c.picked + ' 次 · 胜 ' + c.wins + ' 次' : '禁用 ' + c.bans + ' 次'}">
        <b>${esc(c.champ)}</b><small>${mode === 'pick' ? `${c.picked} 选 · ${c.picked ? Math.round(c.wins / c.picked * 100) : 0}% 胜` : `${c.bans} 禁`}</small>
      </span>`;
      content = `<div class="an-draft-grid">
        <section class="an-card"><div class="an-card-head"><span>${icon('shield', 15)} 高频选用</span><small>按选用次数排序</small></div><div class="an-champ-list">${picked.length ? picked.map((c) => chip(c, 'pick')).join('') : '<small class="an-muted">暂无选角记录</small>'}</div></section>
        <section class="an-card"><div class="an-card-head"><span>${icon('close', 15)} 高频禁用</span><small>按禁用次数排序</small></div><div class="an-champ-list">${banned.length ? banned.map((c) => chip(c, 'ban')).join('') : '<small class="an-muted">暂无禁用记录</small>'}</div></section>
      </div>`;
    } else {
      const list = A.reports.map((m) => {
        const note = A.notes && A.notes[m.key];
        return `<div class="an-archive-row ${m.win ? 'win' : 'loss'}">
          <div class="an-ar-stage">${esc(m.stage)}${m.week ? ` · W${m.week}` : ''}<small>${m.season} 赛季</small></div>
          <div class="an-ar-vs">${crest(m.oppId, 26)}<strong>${esc(m.oppName)}</strong><span class="${m.win ? 'pos' : 'neg'}">${m.score} ${m.win ? '胜' : '负'}</span></div>
          <div class="an-ar-meta"><span>${m.games} 局 · 均时 ${m.avgDuration}′</span><span>均经差 ${m.avgGoldDiff >= 0 ? '+' : ''}${fmt(m.avgGoldDiff)} · 均分 ${m.avgRating.toFixed(2)}</span>${note ? `<span class="an-ar-note">${icon('book', 11)} 有笔记</span>` : ''}</div>
          <button class="btn sm ${m.win ? 'primary' : 'ghost'}" data-action="openGameReview" data-key="${esc(m.key)}">${icon('trend', 13)} 进入复盘</button>
        </div>`;
      }).join('');
      content = `<section class="an-card">
        <div class="an-card-head"><span>${icon('book', 15)} 复盘档案</span><small>常规赛 / 季后赛 / 国际赛逐场沉淀，可写教练笔记</small></div>
        <div class="an-archive-list">${list || `<div class="empty-inline">${icon('book', 16)} 还没有可复盘的比赛，点击右上角「开始比赛」后自动归档。</div>`}</div>
      </section>`;
    }
    return `<div class="view analytics rv-root">
      <div class="an-hero">
        <div class="an-hero-copy"><span class="kicker">REVIEW LAB · v1.2.4</span><h2>数据中心与赛后复盘</h2><p>每一局的经济曲线、阶段运营、选手评分与 BP 选择都会自动沉淀，帮你从比分之外看清胜负的原因。</p></div>
        <div class="an-hero-actions"><button class="btn sm ghost" data-action="openIdentityAudit">${icon('shield', 14)} 存档体检${E.hasCorruptedPlayoffs && E.hasCorruptedPlayoffs(S) ? '<i class="pn-new-dot">!</i>' : ''}</button><button class="btn sm ghost" data-action="openPatch125Notes">${icon('star', 14)} 1.2.5 更新说明<i class="pn-new-dot">NEW</i></button>${A.reports.length ? `<button class="btn sm primary" data-action="openGameReview" data-key="${esc(A.reports[0].key)}">${icon('play', 14)} 复盘最近一场</button>` : ''}</div>
      </div>
      <div class="an-toolbar"><div class="an-tabs">${tabs}</div><div class="an-seasons">${seasonChips}</div></div>
      <div class="an-tiles">${tiles}</div>
      ${content}
    </div>`;
  }

  function renderView(S, ui) {
    switch (ui.view) {
      case 'intl': return intlView(S, ui);
      case 'analytics': return analyticsView(S, ui);
      case 'roster': return rosterView(S, ui);
      case 'transfer': return transferView(S, ui);
      case 'tactics': return tacticsView(S, ui);
      case 'schedule': return scheduleView(S, ui);
      case 'standings': return standingsView(S, ui);
      case 'finance': return financeView(S, ui);
      case 'operations': return operationsView(S, ui);
      case 'academy': return academyView(S, ui);
      case 'objectives': return objectivesView(S, ui);
      case 'registry': return registryView(S, ui);
      case 'honors': return honorsView(S, ui);
      default: return dashboardView(S, ui);
    }
  }

  function shell(S, ui, viewHtml) {
    return `<div class="game-shell ${ui.navOpen ? 'nav-open' : ''}">
      ${sidebar(S, ui)}
      <div class="side-scrim" data-action="toggleSidebar"></div>
      <div class="main-wrap">
        ${topbar(S, ui)}
        <main class="main-content" id="mainContent">${viewHtml}</main>
      </div>
    </div>`;
  }

  global.RiftViews = {
    startScreen, shell, renderView, dashboardView, rosterView, transferView, tacticsView, scheduleView, operationsView,
    bracketView, honorsView, standingsView, financeView, academyView, objectivesView, registryView, intlView, analyticsView, reviewCurveSVG, previewForUser, ctaInfo, getUserStanding, phaseLabel,
    userNextPlayoffSeries, userStillAlive, formChip, valTone, seriesCard, teamShort, allTransferTargets, liveObjectives,
    ATTR_ORDER
  };
})(typeof window !== 'undefined' ? window : globalThis);
