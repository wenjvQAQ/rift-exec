/* ==========================================================================
   RIFT EXEC · 峡谷操盘手 — 弹窗与比赛详情模板
   ========================================================================== */
(function (global) {
  'use strict';

  const D = global.RD;
  const E = global.RiftEngine;
  const U = global.UI;
  const V = global.RiftViews;
  const { esc, fmt, signed, icon, crest, crestBox, avatar, roleBadge, roleCell, ovrBadge, bar, formMeta } = U;

  // 真实身份由数据来源显式标记；绝不凭显示名字符串判断选手是谁
  function loreKeyOf(p, fallbackName) {
    const L = global.RiftPlayerLore;
    if (L && L.realKeyOf) return L.realKeyOf(p, fallbackName);
    return p && p.real === false ? null : (fallbackName || (p && p.name) || null);
  }

  function shell(opts) {
    const o = opts || {};
    return `<div class="modal-head ${o.headCls || ''}">
        <div class="mh-title">${o.kicker ? `<span class="kicker">${esc(o.kicker)}</span>` : ''}<h3>${o.title || ''}</h3></div>
        ${o.closable === false ? '' : `<button class="icon-btn modal-x" data-action="closeModal" aria-label="关闭">${icon('close', 18)}</button>`}
      </div>
      <div class="modal-body ${o.bodyCls || ''}">${o.body || ''}</div>
      ${o.foot ? `<div class="modal-foot">${o.foot}</div>` : ''}`;
  }

  /* ------------------------------ 上任简报 ------------------------------ */
  function onboardingModal(S) {
    const team = U.TEAM_INDEX[S.clubId];
    const obj = S.objectives;
    const league = D.LEAGUES[S.leagueTier || 'lpl'];
    const isCustom = S.mode === 'custom';
    const body = `<div class="onboard">
      <div class="ob-hero">
        ${crest(team.id, 76)}
        <div><span class="kicker">${isCustom ? 'A NEW CLUB IS BORN' : 'WELCOME TO ' + team.en}</span><h3>${isCustom ? `${esc(team.name)} 成立` : `${esc(team.name)} 的新任经理`}${S.managerName === 'New Manager' ? '' : '，' + esc(S.managerName)}</h3><p>${esc(team.desc)}</p></div>
      </div>
      <div class="ob-objectives">
        <div class="ob-obj"><span class="kicker">${S.year || ''} SEASON · LEAGUE</span><strong>${esc(league.fullName)}</strong><small>${isCustom ? '常规赛前 2 名可升级 LPL' : `顶级联赛 · ${S.teams.length} 队 ${E.getSeasonWeeks(S)} 轮双循环`} · ${esc(D.eraLabel(S.year))}</small></div>
        <div class="ob-obj"><span class="kicker">REGULAR / PLAYOFFS</span><strong>常规赛前 ${obj.targetRank} 名 · ${esc(D.TARGET_FINISH_LABELS[obj.targetFinish])}</strong><small>前 6 名晋级季后赛，总决赛 BO5</small></div>
        <div class="ob-obj"><span class="kicker">FINANCE</span><strong>赛季末资金 ≥ ${fmt(obj.financeTarget)} 万</strong><small>当前可用资金 ${fmt(S.cash)} 万</small></div>
      </div>
      <div class="ob-steps">
        <div><b>01</b><strong>先看阵容</strong><p>确认首发五人没有客串或伤员，合同年球员尽早续约。</p></div>
        <div><b>02</b><strong>建设青训体系</strong><p>在「青训体系」建立梯队、招募苗子，培养达标后晋升一队。</p></div>
        <div><b>03</b><strong>定战术、开始比赛</strong><p>设置战术与训练后点击右上角「开始比赛」。加入俱乐部后联赛内部转会模拟才会启动，可在「联赛名录」查看名单变化。</p></div>
      </div>
    </div>`;
    return shell({
      kicker: isCustom ? 'CREATE YOUR CLUB' : 'WELCOME, COACH', title: isCustom ? '建队简报' : '上任简报',
      body,
      foot: `<span class="foot-hint">${icon('info', 14)} 随时可以在侧栏底部重新查看「玩法说明」</span><button class="btn primary" data-action="closeModal">${icon('check', 16)} 开始工作</button>`
    });
  }

  /* ------------------------------ 青训选手详情 ------------------------------ */
  function youthDetailModal(S, pid) {
    const p = (S.youthSquad || []).find((x) => x.id === pid);
    if (!p) return '';
    const info = E.getAcademyInfo(S);
    const attrs = ['mech', 'lane', 'fight', 'macro', 'consistency', 'leadership'];
    const attrRows = attrs.map((a) => `<div class="pd-attr"><span>${esc(D.ATTR_META[a].name)}</span>${bar(p.attrs[a], p.attrs[a] >= 70 ? 'good' : p.attrs[a] >= 55 ? 'mid' : 'bad')}<b>${Math.round(p.attrs[a])}</b></div>`).join('');
    const gap = p.potential - p.ovr;
    const body = `<div class="pd-hero youth-pd">
        ${avatar(p, 64)}
        <div><span class="kicker">YOUTH PROSPECT · ${esc(D.ROLE_META[p.role].name)}</span><h3>${esc(p.name)}</h3><p>${p.age} 岁 · 第 ${p.joinedSeason} 赛季第 ${p.joinedWeek} 周加入梯队 · ${esc((D.TRAITS[p.trait] || D.TRAITS.none).name)}</p></div>
        <div class="pd-ovr"><b>${p.ovr}</b><span>当前能力</span></div>
      </div>
      <div class="pd-tiles">
        <div><span>潜力上限</span><b class="gold-text">${p.potential}</b></div>
        <div><span>成长空间</span><b>${gap > 0 ? '+' + gap : '已兑现'}</b></div>
        <div><span>梯队比赛</span><b>${p.academyGames || 0} 场</b></div>
        <div><span>培养进度</span><b>${Math.round(U.clamp((p.ovr - 42) / Math.max(1, p.potential - 42) * 100, 0, 100))}%</b></div>
      </div>
      <div class="pd-attrs">${attrRows}</div>
      <div class="pd-champs"><span class="al-label">英雄池</span><div>${(p.champs || []).map((c) => `<span class="champ-chip">${esc(c)}</span>`).join('')}</div></div>
      ${(p.devLog || []).length ? `<div class="pd-devlog"><span class="al-label">成长轨迹（最近 ${(p.devLog || []).length} 次记录）</span><div class="devlog-row">${(p.devLog || []).map((d) => `<span class="devlog-chip ${d.brk ? 'brk' : ''} ${d.after - d.before >= 1 ? 'big' : ''}" title="第 ${d.season} 赛季第 ${d.week} 周：能力 ${d.before} → ${d.after}">S${d.season}·W${d.week} ${d.after - d.before >= 0 ? '+' : ''}${(d.after - d.before).toFixed(2)}${d.brk ? ' ✦突破' : ''}</span>`).join('')}</div></div>` : ''}
      <p class="modal-note">${icon('info', 14)} ${p.ready ? `已达晋升条件（能力 ≥ ${info.promoteMinOvr}、年满 ${info.promoteMinAge} 岁），可在青训体系页晋升至一队。` : `晋升条件：年满 ${info.promoteMinAge} 岁且能力达到 ${info.promoteMinOvr}（当前 ${p.ovr}，还差 ${Math.max(0, info.promoteMinOvr - p.ovr)}）。每周随比赛日自动成长，也可用「重点特训」加速。`}</p>`;
    return shell({
      kicker: 'YOUTH ACADEMY', title: '青训选手档案', body, bodyCls: 'player-body',
      foot: `<button class="btn ghost" data-action="openRenameYouth" data-pid="${p.id}">${icon('user', 15)} 修改 ID</button><button class="btn ghost" data-action="focusTrainYouth" data-pid="${p.id}">${icon('bolt', 15)} ${esc(E.getAcademyProgram(S).name)} · ${E.getAcademyProgram(S).cost} 万</button><button class="btn primary" data-action="closeModal">关闭</button>`
    });
  }

  /* ------------------------------ 1.2.1 晋升仪式 ------------------------------ */
  function promotionCeremonyModal(S, pid) {
    const p = (S.youthSquad || []).find((x) => x.id === pid);
    if (!p) return '';
    const info = E.getAcademyInfo(S);
    const cost = Math.max(15, Math.round(p.ovr * 1.4 / 5) * 5);
    const salary = Math.max(15, Math.round(E.expectedSalary(p) * 0.62 / 5) * 5);
    const full = info.rosterCount >= info.maxRoster;
    const log = (p.devLog || []).slice(-5);
    const body = `<div class="ya-ceremony">
      <div class="ya-ceremony-stage">
        ${avatar(p, 68)}
        <div><span class="kicker">PROMOTION CEREMONY · 青训晋升仪式</span><h4>${esc(p.name)}</h4>
          <p>${esc(D.ROLE_META[p.role].name)} · ${p.age} 岁 · ${esc((D.TRAITS[p.trait] || D.TRAITS.none).name)} · 第 ${p.joinedSeason} 赛季第 ${p.joinedWeek} 周入队</p></div>
        <div class="ya-ceremony-ovr"><b>${p.ovr}</b><span>当前能力 / 潜力 ${p.potential}</span></div>
      </div>
      <div class="ya-ceremony-grid">
        <div><span>梯队比赛</span><b>${p.academyGames || 0} 场</b></div>
        <div><span>潜力上限</span><b class="gold-text">${p.potential}</b></div>
        <div><span>转正签约费</span><b>${cost} 万</b></div>
        <div><span>新秀年薪</span><b>约 ${salary} 万</b></div>
      </div>
      ${log.length ? `<div class="ya-ceremony-log">${log.map((d) => `<span class="devlog-chip ${d.brk ? 'brk' : ''}">S${d.season}·W${d.week} ${d.after - d.before >= 0 ? '+' : ''}${(d.after - d.before).toFixed(1)}</span>`).join('')}</div>` : ''}
      <p class="ya-ceremony-note">${icon('star', 14)} 将签下 <b>3 年新秀合同</b>（年薪按市场价六折计算，团队默契 -1.5），正式进入一队大名单，晋升后可在「阵容管理」中安排首发。${full ? `<br><span class="neg">一队大名单已满（最多 ${info.maxRoster} 人），请先出售或解约球员后再晋升。</span>` : ''}</p>
    </div>`;
    return shell({
      kicker: 'YOUTH ACADEMY · v1.2.1', title: `晋升 ${p.name} 至一队？`,
      body, bodyCls: 'ya-ceremony-body',
      foot: `<span class="foot-hint">${icon('info', 14)} 晋升后该选手 ID 固定，不可再修改</span><button class="btn ghost" data-action="closeModal">再培养一下</button><button class="btn primary" data-action="doPromoteYouth" data-pid="${p.id}" ${full ? 'disabled' : ''}>${icon('arrowUp', 15)} 确认晋升</button>`
    });
  }

  /* ------------------------------ 青训选手修改 ID ------------------------------ */
  function renameYouthModal(S, pid) {
    const p = (S.youthSquad || []).find((x) => x.id === pid);
    if (!p) return '';
    const body = `<div class="rename-youth">
      <div class="ry-hero">${avatar(p, 56)}<div><span class="kicker">YOUTH RENAME</span><h3>${esc(p.name)}</h3><p>${D.ROLE_META[p.role].name} · ${p.age} 岁 · 能力 ${p.ovr} / 潜力 ${p.potential} · 梯队赛 ${p.academyGames || 0} 场</p></div></div>
      <label class="cf-field"><span>新的选手 ID <i>*</i></span><input id="youthRenameInput" maxlength="14" autocomplete="off" value="${esc(p.name)}" placeholder="例：Lightning" /></label>
      <p class="modal-note">${icon('info', 14)} 仅梯队选手可以修改 ID，升入一队后 ID 固定。不得与联赛现役、自由人、梯队或试训名单中的选手重名。</p>
    </div>`;
    return shell({
      kicker: 'YOUTH ACADEMY', title: '修改选手 ID', body,
      foot: `<button class="btn ghost" data-action="closeModal">取消</button><button class="btn primary" data-action="doRenameYouth" data-pid="${p.id}">${icon('check', 15)} 确认修改</button>`
    });
  }

  /* ------------------------------ 存档身份体检与选手 ID 管理 ------------------------------ */
  function renamePlayerModal(S, pid) {
    const found = (E.allStatePlayers ? E.allStatePlayers(S) : []).find((x) => x.p.id === pid);
    const p = found && found.p;
    if (!p) return '';
    const real = p.real === true;
    const body = `<div class="rename-youth">
      <div class="ry-hero">${avatar(p, 56)}<div><span class="kicker">PLAYER ID</span><h3>${esc(p.name)}</h3><p>${D.ROLE_META[p.role].name} · ${p.age} 岁 · OVR ${p.ovr} · ${real ? '史实选手（改显示名不改真实身份）' : '原创选手'}</p></div></div>
      <label class="cf-field"><span>新的选手 ID <i>*</i></span><input id="playerRenameInput" maxlength="14" autocomplete="off" value="${esc(p.name)}" placeholder="输入原创 ID" /></label>
      <p class="modal-note">${icon('info', 14)} ${real ? '史实选手修改显示 ID 会保留真实身份与荣誉；若想彻底清除真实履历，请先在选手详情点「解除真实身份」。' : '原创选手不能使用历史真实选手 ID，也不能与存档内其他选手重名。'} 内部编号不变，合同与战绩引用不受影响。</p>
    </div>`;
    return shell({
      kicker: 'IDENTITY CONTROL', title: '修改选手 ID', body,
      foot: `<button class="btn ghost" data-action="closeModal">取消</button><button class="btn primary" data-action="doRenamePlayer" data-pid="${p.id}">${icon('check', 15)} 确认修改</button>`
    });
  }

  function identityRowHTML(x, action, label) {
    return `<div class="ia-row">
      <div class="ia-who"><strong>${esc(x.name || '')}</strong><small>${esc(x.label || '')} · ${esc(D.ROLE_META[x.role] ? D.ROLE_META[x.role].name : x.role || '')} · OVR ${x.ovr || '—'}${x.real === true ? ` · 史实${x.realKey ? '(' + esc(x.realKey) + ')' : ''}` : ' · 原创'}</small></div>
      <div class="ia-actions">
        ${action === 'clear' ? `<button class="btn ghost sm" data-action="clearPlayerReal" data-pid="${esc(x.id)}">解除真实身份（保留 ID）</button>` : ''}
        ${action === 'rename' ? `<button class="btn ghost sm" data-action="openRenamePlayer" data-pid="${esc(x.id)}">改原创 ID</button>` : ''}
        <button class="btn ghost sm" data-action="playerDetail" data-pid="${esc(x.id)}" data-name="${esc(x.name || '')}">查看档案</button>
        <span class="ia-tag">${esc(label)}</span>
      </div>
    </div>`;
  }

  function identityAuditModal(S, query) {
    if (!S || !E.auditPlayerIdentities) return '';
    const a = E.auditPlayerIdentities(S);
    const q = String(query || '').trim().toLowerCase();
    const matches = q ? (E.allStatePlayers(S) || []).filter((x) => String(x.p.name).toLowerCase().includes(q) || String(x.p.realKey || '').toLowerCase().includes(q)).slice(0, 30) : [];
    const clean = !a.duplicates.length && !a.suspected.length && !a.blockedOriginals.length;
    const badPlayoffs = E.hasCorruptedPlayoffs ? E.hasCorruptedPlayoffs(S) : false;
    const body = `<div class="identity-audit">
      ${badPlayoffs ? `<div class="ia-block ia-playoff-warn">
        <div class="ia-block-head"><strong>季后赛对阵校验异常（同一队重复晋级 / 自己打自己）</strong><button class="btn primary sm" data-action="recomputePlayoffs">${icon('refresh', 14)} ${S.phase === 'offseason' ? '重算本赛季季后赛与冠军' : '重算半决赛与总决赛'}</button></div>
        <p class="modal-note">${icon('alert', 14)} 旧版八强赛制把 1/2 号种子错误地同时放进 1/4 决赛与半决赛。将依据有效的 1/4 决赛胜者重算半决赛与总决赛；已结束赛季会同步修正冠军、奖杯与赛季总结。</p>
      </div>` : ''}
      <div class="ia-summary">
        <div><b>${a.total}</b><span>存档选手总数</span></div>
        <div><b class="${a.duplicates.length ? 'warn' : ''}">${a.duplicates.length}</b><span>重名组合</span></div>
        <div><b class="${a.suspected.length ? 'warn' : ''}">${a.suspected.length}</b><span>疑似误判真实</span></div>
        <div><b>${a.blockedOriginals.length}</b><span>原创撞名宿 ID</span></div>
      </div>
      <p class="modal-note">${icon('info', 14)} 重名去重会保留史实身份 / 历史联赛阵容 / OVR 更高者，其余自动分配原创 ID 并清除真实履历；内部编号不变，合同、首发与战绩引用全部保留。</p>
      ${a.duplicates.length ? `<div class="ia-block">
        <div class="ia-block-head"><strong>重名选手</strong><button class="btn primary sm" data-action="fixDuplicateIds">${icon('check', 14)} 一键去重（${a.duplicates.length} 组）</button></div>
        ${a.duplicates.map((g) => `<div class="ia-group"><div class="ia-group-title">「${esc(g.name)}」 × ${g.players.length}</div>${g.players.map((x) => identityRowHTML(x, x.real === true ? 'detail' : 'rename', x.source === 'roster' ? '联赛阵容' : '非阵容')).join('')}</div>`).join('')}
      </div>` : ''}
      ${a.suspected.length ? `<div class="ia-block">
        <div class="ia-block-head"><strong>疑似把自定义命名识别成真实选手</strong></div>
        ${a.suspected.map((x) => identityRowHTML(x, 'clear', x.label)).join('')}
      </div>` : ''}
      ${a.blockedOriginals.length ? `<div class="ia-block">
        <div class="ia-block-head"><strong>原创选手顶着历史真实 ID（仅显示，未挂真实履历）</strong></div>
        ${a.blockedOriginals.slice(0, 40).map((x) => identityRowHTML(x, 'rename', x.label)).join('')}
      </div>` : ''}
      ${clean && !q ? `<div class="empty-inline">${icon('check', 15)} 未发现重名或身份误判，存档身份状态正常。</div>` : ''}
      <div class="ia-block ia-find">
        <div class="ia-block-head"><strong>按 ID 查找任意选手并纠正身份</strong></div>
        <div class="ia-search"><input id="auditSearchInput" maxlength="20" autocomplete="off" placeholder="输入选手 ID，如 Chovy / 姿态" value="${esc(query || '')}" /><button class="btn ghost sm" data-action="auditSearch">${icon('search', 14)} 查找</button></div>
        ${q ? (matches.length ? matches.map((x) => identityRowHTML({ id: x.p.id, name: x.p.name, real: x.p.real, realKey: x.p.realKey, role: x.p.role, ovr: x.p.ovr, label: x.label }, x.p.real === true ? 'clear' : 'rename', x.label)).join('') : `<div class="empty-inline">没有找到包含「${esc(query)}」的选手。</div>`) : ''}
      </div>
    </div>`;
    return shell({
      kicker: 'SAVE IDENTITY AUDIT', title: '存档体检 · 选手身份与 ID', body,
      foot: `<span class="foot-hint">${icon('info', 14)} 所有纠正都按内部编号执行，不会打断存档进度</span><button class="btn ghost" data-action="closeModal">关闭</button>`
    });
  }

  /* ------------------------------ 随机事件 ------------------------------ */
  function eventModal(pending, S) {
    const ev = E.getEventById(pending.eventId);
    if (!ev) return '';
    let targetName = '目标选手';
    if (S && pending.targetId) {
      const tp = (E.getUserRoster(S) || []).find((x) => x.id === pending.targetId);
      if (tp && tp.name) targetName = tp.name;
    }
    const choices = ev.choices.map((c, i) => `<button class="choice-btn" data-action="chooseEvent" data-index="${i}">
        <span class="choice-idx">${String.fromCharCode(65 + i)}</span>
        <span class="choice-body"><strong>${esc(c.label)}</strong><small>${esc((c.hint || '').replace(/\{target\}/g, targetName))}</small></span>
        <span class="choice-arrow">${icon('chevronRight', 16)}</span>
      </button>`).join('');
    const body = `<div class="event-hero">
        <span class="event-glyph">${esc(pending.glyph || ev.glyph)}</span>
        <div><span class="pill gold">${esc(pending.tag || ev.tag)}</span><h3>${esc(pending.title || ev.title)}</h3></div>
      </div>
      <p class="event-text">${esc(pending.text)}</p>
      <div class="event-choices">${choices}</div>
      <p class="event-hint">${icon('clock', 13)} 本周事件 · 选择后立即生效，然后进入比赛日</p>`;
    return shell({ kicker: 'CLUB EVENT', title: '场外事件', body, closable: false });
  }

  function eventOutcomeModal(outcome) {
    const chips = (outcome.chips || []).map((c) => `<span class="delta-chip ${c.tone}">${esc(c.label)} <b>${esc(c.text)}</b></span>`).join('');
    const body = `<div class="event-hero small">
        <span class="event-glyph">${esc(outcome.glyph || '事')}</span>
        <div><span class="pill gold">${esc(outcome.tag || '事件')}</span><h3>${esc(outcome.title)}</h3></div>
      </div>
      <div class="event-result"><span class="er-label">你的决定：${esc(outcome.choiceLabel)}</span><p>${esc(outcome.result)}</p></div>
      ${chips ? `<div class="delta-chips">${chips}</div>` : ''}`;
    return shell({
      kicker: 'EVENT RESOLVED', title: '事件结果', body: body, closable: false,
      foot: `<span class="foot-hint">${icon('info', 14)} 接下来将模拟本周比赛</span><button class="btn primary" data-action="eventContinue">继续 · 进入比赛日 ${icon('chevronRight', 16)}</button>`
    });
  }

  /* ------------------------------ 阵容选择 / 球员详情 ------------------------------ */
  function lineupPickerModal(S, role) {
    const roster = E.getUserRoster(S).slice();
    const current = S.lineup && S.lineup[role];
    roster.sort((a, b) => {
      const ah = a.injuryWeeks > 0 ? 1 : 0, bh = b.injuryWeeks > 0 ? 1 : 0;
      if (ah !== bh) return ah - bh;
      return E.baseEffAtRole(b, role) - E.baseEffAtRole(a, role);
    });
    const rows = roster.map((p) => {
      const off = p.role !== role;
      const inj = p.injuryWeeks > 0;
      const eff = E.baseEffAtRole(p, role).toFixed(1);
      const isCur = p.id === current;
      const fm = formMeta(p.form);
      return `<div class="pick-row ${isCur ? 'current' : ''} ${off ? 'offrole' : ''} ${inj ? 'injured' : ''}">
        ${roleBadge(p.role, { short: true })}
        ${avatar(p, 36)}
        <div class="pick-name"><strong>${esc(p.name)}${U.originTag(p)}</strong><small>${p.age} 岁 · ${off ? `<span class="warn-text">客串${D.ROLE_META[role].name} -7</span>` : '本位选手'} · 体能 ${Math.round(p.stamina)}</small></div>
        ${ovrBadge(p.ovr, 'sm')}
        <div class="pick-eff"><span>该位置实战</span><b>${eff}</b></div>
        <span class="f-${fm.cls} pick-form">${fm.arrow} ${fm.label}</span>
        ${inj ? `<span class="pill loss sm">伤停 ${p.injuryWeeks} 场</span>` : isCur ? `<span class="pill gold sm">当前首发</span>` : `<button class="btn sm primary" data-action="setLineupPlayer" data-role="${role}" data-pid="${p.id}">选为首发</button>`}
      </div>`;
    }).join('');
    const body = `<p class="pick-note">${icon('info', 14)} 为 <b>${D.ROLE_META[role].name}</b> 选择首发。排序依据「该位置实战评分」，已综合能力、本位契合、状态、体能与士气。伤员无法出战。</p>
      <div class="pick-list">${rows}</div>`;
    return shell({ kicker: 'STARTING LINEUP', title: `更换${D.ROLE_META[role].name}首发`, body, foot: `<button class="btn ghost" data-action="closeModal">取消</button>` });
  }

  /* ==========================================================================
     全场景选手档案 · 荣誉墙 · 生涯时间线 · 国际赛多阶段战报
     ========================================================================== */
  const L = global.RiftPlayerLore || null;

  function registerTeamsWithIntl(S, extraTeams) {
    const list = (S && S.teams ? S.teams.slice() : []).concat(S && S.intlLive ? S.intlLive.teams : []);
    (extraTeams || []).forEach((t) => { if (t && !list.some((x) => x.id === t.id)) list.push(t); });
    U.registerTeams(list.map((t) => Object.assign({}, t, {
      code: t.code || t.id, en: t.en || String(t.name || t.id).toUpperCase(),
      glyph: t.glyph || String(t.code || t.name || '?').charAt(0),
      colors: t.colors || { primary: '#475569', secondary: '#1e293b' },
      year: t.year || (S && S.year) || null
    })));
  }

  function findPlayerAnywhere(S, pid, name) {
    if (!S) return { p: null, teamId: null };
    const check = (arr, tid) => {
      if (!Array.isArray(arr)) return null;
      let found = pid ? arr.find((x) => x && x.id === pid) : null;
      if (!found && name) found = arr.find((x) => x && x.name === name);
      return found ? { p: found, teamId: tid || found.teamId || null } : null;
    };
    let r = check(E.getUserRoster(S), S.clubId); if (r) return r;
    for (const tid of Object.keys(S.rosters || {})) {
      r = check(S.rosters[tid], tid); if (r) return r;
    }
    r = check(S.freeAgents, null); if (r) return r;
    if (S.intlLive && S.intlLive.rosters) {
      for (const tid of Object.keys(S.intlLive.rosters)) {
        r = check(S.intlLive.rosters[tid], tid); if (r) return r;
      }
    }
    r = check(S.youthSquad, S.clubId); if (r) return r;
    return { p: null, teamId: null };
  }

  const _loreRoleCache = {};
  function guessRoleFromRosters(name) {
    if (!name) return 'MID';
    if (_loreRoleCache[name]) return _loreRoleCache[name];
    const cn = L ? L.canon(name) : name;
    let found = null;
    const walk = (obj, depth) => {
      if (found || !obj || typeof obj !== 'object' || depth > 6) return;
      if ('TOP' in obj || 'MID' in obj) {
        for (const r of D.ROLES) {
          if (obj[r] && typeof obj[r] === 'string') {
            if (obj[r] === name || (L && L.canon(obj[r]) === cn)) { found = r; return; }
          }
        }
        return;
      }
      const keys = Object.keys(obj);
      for (const k of keys) { walk(obj[k], depth + 1); if (found) return; }
    };
    try { if (global.RiftRosters && global.RiftRosters.rosters) walk(global.RiftRosters.rosters, 0); } catch (e) { /* noop */ }
    try { if (!found && global.RiftIntlRosters && global.RiftIntlRosters.data) walk(global.RiftIntlRosters.data, 0); } catch (e) { /* noop */ }
    _loreRoleCache[name] = found || 'MID';
    return _loreRoleCache[name];
  }

  function mergedHonors(p, name, year) {
    // 原创选手绝不继承真实选手的冠军、FMVP 与史册奖项，只保留本存档内打出的荣誉
    const key = loreKeyOf(p, name);
    if (!key) {
      return (p && p.honors ? p.honors : []).filter((h) => h && h.inGame)
        .slice().sort((a, b) => (b.year || 0) - (a.year || 0));
    }
    // 真实生涯荣誉统一展示至最新已核实赛季（2026）：避免默认 2024 开局时看不到 Bin / Xun 等人的 2026 冠军。
    // 防剧透仍作用于「LPL 史册」历史层，以及 honorsFor(name, beforeYear) 的显式过滤调用。
    const limit = ((D && D.YEAR_MAX) || 2026) + 1;
    const realHs = L ? L.honorsFor(key, limit) : [];
    const HL = global.RiftHistoryLore;
    const loreAwards = ((HL && HL.awardBadges) ? HL.awardBadges(key, limit) : []).map((h) => {
      const t = String(h.title || '');
      if (!/FMVP/i.test(t) && /MVP/i.test(t) && !/常规赛 MVP/.test(t)) return Object.assign({}, h);
      if (/FMVP/i.test(t)) {
        const stem = t.replace(/\s*FMVP\s*$/i, '');
        return Object.assign({}, h, { title: `${h.year} LPL ${stem} FMVP` });
      }
      return Object.assign({}, h, { title: `${h.year} 常规赛 MVP` });
    });
    const inGame = (p && p.honors ? p.honors : []).filter((h) => h.inGame || !L);
    const out = [];
    const seen = {};
    const normTitle = (t) => String(t || '').replace(/\s+/g, '').replace(/LPL/gi, '');
    const fmvpEvent = (h) => {
      const t = String(h.title || '');
      if (!/FMVP/i.test(t)) return '';
      if (/先锋赛/.test(t)) return 'firststand';
      if (/季中|MSI/i.test(t)) return 'msi';
      if (/全球总决赛|S赛/.test(t)) return 'worlds';
      if (/第一赛段/.test(t)) return 'lpl1';
      if (/第二赛段/.test(t)) return 'lpl2';
      if (/第三赛段|总决赛/.test(t)) return 'lplfinals';
      if (/春季/.test(t)) return 'spring';
      if (/夏季/.test(t)) return 'summer';
      return normTitle(t);
    };
    realHs.concat(loreAwards, inGame).forEach((h) => {
      // 联赛冠军按「年份+类型+标题」保留多个赛段；FMVP 按「年份+赛事」去重，避免史册徽章与选手档案同一奖项重复
      const isFmvp = h.type === 'award' && /FMVP/i.test(String(h.title || ''));
      const key = isFmvp ? `${h.year}|fmvp|${fmvpEvent(h)}` : `${h.year}|${h.type}|${normTitle(h.title)}`;
      if (seen[key]) return;
      seen[key] = true;
      out.push(Object.assign({}, h));
    });
    out.sort((a, b) => b.year - a.year || (a.type === 'worlds' ? -1 : 0));
    return out;
  }
  function S_yearSafe(y) { return y || 2026; }

  function honorSummaryOf(hs) {
    const s = { worlds: 0, msi: 0, league: 0, fmvp: 0, awards: 0 };
    hs.forEach((h) => {
      if (h.type === 'worlds') s.worlds++;
      else if (h.type === 'msi' || h.type === 'msc' || h.type === 'firststand') s.msi++;
      else if (h.type === 'league') s.league++;
      else if (/FMVP/i.test(h.title)) s.fmvp++;
      else s.awards++;
    });
    return s;
  }

  function honorWallHTML(hs) {
    const s = honorSummaryOf(hs);
    const tile = (num, label, cls) => `<div class="hw-tile ${num ? '' : 'zero'} ${cls || ''}"><b>${num}</b><span>${label}</span></div>`;
    const chips = hs.length ? hs.map((h) => {
      const meta = h.type === 'worlds' ? ['S 冠', 'w'] : h.type === 'firststand' ? ['先锋冠', 'm'] : h.type === 'msi' || h.type === 'msc' ? [/季中杯|MSC/i.test(h.title) ? 'MSC' : 'MSI', 'm'] : h.type === 'league' ? ['联赛冠军', 'l'] : /FMVP/i.test(h.title) ? ['FMVP', 'f'] : ['荣誉', 'a'];
      return `<span class="hw-chip hw-${meta[1]}" title="${esc((h.team || '') + ' · ' + h.title)}"><i>${meta[0]}</i>${esc(h.title)}</span>`;
    }).join('') : `<div class="empty-inline">${icon('medal', 14)} 暂无正式冠军荣誉记录，未来仍有机会书写传奇。</div>`;
    return `<div class="honor-wall">
      <div class="hw-tiles">
        ${tile(s.worlds, 'S 赛世界冠军', 'worlds')}${tile(s.msi, 'MSI / 先锋赛冠军', 'msi')}${tile(s.league, '联赛冠军', 'league')}${tile(s.fmvp, 'FMVP', 'fmvp')}${tile(s.awards, '其他成绩荣誉', 'award')}
      </div>
      <div class="hw-chips">${chips}</div>
    </div>`;
  }

  function careerTimelineHTML(S, name, year, isFictional) {
    if (!L || !name) return `<div class="empty-inline">${icon('clock', 14)} ${isFictional ? '原创选手 · 无真实历史履历，游戏内生涯见下方。' : '暂无该选手的真实俱乐部履历记录（游戏内生涯见下方）。'}</div>`;
    const limit = (year || 2026) + 1;
    const raw = L.careerFor(name, limit).slice().sort((a, b) => a.year - b.year);
    // 对同年两段不同队伍（如春季在 A、夏季转会 B）保持独立行展示
    const segsClean = [];
    raw.forEach((c) => {
      const shortName = String(c.label || c.name || c.code || '').split('（')[0];
      const last = segsClean[segsClean.length - 1];
      if (last && last.code === c.code && last.region === c.region && last.note === c.note && c.year === last.to + 1) {
        last.to = c.year;
        (c.events || []).forEach((ev) => { if (last.events.indexOf(ev) < 0) last.events.push(ev); });
      } else {
        segsClean.push({ from: c.year, to: c.year, code: c.code || shortName, label: shortName, fullLabel: c.label || c.name || shortName, region: c.region || 'LPL', note: c.note || '', events: (c.events || []).slice(), teamId: c.teamId || null });
      }
    });
    if (!segsClean.length) return `<div class="empty-inline">${icon('clock', 14)} 暂无该选手的真实俱乐部履历记录（游戏内生涯见下方）。</div>`;
    return `<div class="ct-list">${segsClean.slice().reverse().map((s) => `<div class="ct-row">
      <div class="ct-year">${s.from === s.to ? s.from : `${s.from}–${s.to}`}</div>
      <div class="ct-body">
        <div class="ct-head"><strong title="${esc(s.fullLabel)}">${esc(s.code)}</strong>${String(s.label).toLowerCase() !== String(s.code).toLowerCase() ? `<span class="ct-full">${esc(s.label)}</span>` : ''}<span class="pill subtle sm">${esc(s.region)}</span>${s.note ? `<span class="ct-note">${esc(s.note)}</span>` : ''}</div>
        ${s.events.length ? `<div class="ct-events">${s.events.map((e) => `<span class="ev-pill ev-${e === 'S赛' ? 's' : 'm'}">${e} 出场</span>`).join('')}</div>` : ''}
      </div>
    </div>`).join('')}</div>`;
  }

  function gameCareerHTML(S, p) {
    const career = (p && p.career) || [];
    if (!career.length) return '';
    return `<div class="game-career-table"><div class="al-label" style="margin:10px 0 6px">游戏内赛季履历（本存档）</div><div class="table-wrap"><table class="career-table"><thead><tr><th>赛季</th><th>球队</th><th>出场</th><th>战绩</th><th>MVP</th><th>场均评分</th></tr></thead><tbody>${career.slice().reverse().map((c) => {
      const tm = c.teamId ? U.TEAM_INDEX[c.teamId] : null;
      return `<tr><td class="num">S${c.season} · ${c.year}</td><td>${tm ? esc(tm.name) : '自由球员'}</td><td class="num">${c.games}</td><td class="num">${c.wins} 胜</td><td class="num">${c.mvps ? '×' + c.mvps : '—'}</td><td class="num">${c.avg ? c.avg.toFixed(2) : '—'}</td></tr>`;
    }).join('')}</tbody></table></div></div>`;
  }

  function lorePanelsHTML(S, p, name) {
    const key = loreKeyOf(p, name);
    const year = (S && S.year) || (p && p.birthYear ? new Date().getFullYear() : 2026);
    const hs = mergedHonors(p, name, S ? S.year : year);
    const careerRows = (key && L) ? L.careerFor(key, (S && S.year || 2026) + 1) : [];
    const hsSum = honorSummaryOf(hs);
    // 游戏内严格按当前年份截断生成简介，避免手写简介剧透未来年份的冠军
    let bio = '';
    if (key && S && L) {
      const clubNames = [];
      careerRows.forEach((c) => { const n = String(c.code || c.label).split('（')[0]; if (clubNames.indexOf(n) < 0) clubNames.push(n); });
      const bits = [`职业生涯始于 ${L.debutYearFor(key) || (careerRows[0] && careerRows[0].year) || '—'} 年`];
      if (clubNames.length) bits.push(`先后效力于 ${clubNames.slice(0, 6).join('、')}${clubNames.length > 6 ? ' 等战队' : ''}`);
      const titles = [];
      if (hsSum.worlds) titles.push(`${hsSum.worlds} 次全球总决赛冠军`);
      if (hsSum.msi) titles.push(`${hsSum.msi} 次季中冠军赛冠军`);
      if (hsSum.league) titles.push(`${hsSum.league} 次联赛冠军`);
      if (titles.length) bits.push(`真实生涯已累计夺得 ${titles.join('、')}`);
      else bits.push('生涯仍在为冠军奖杯冲击');
      bio = bits.join('，') + '。';
    } else if (key && L) {
      bio = L.bioFor(key) || '';
    }
    return `<div class="pd-lore-full">
      <div class="pd-box">
        <div class="pd-box-head"><span>${icon('medal', 15)} 荣誉墙</span><small>${key ? (careerRows.length ? `生涯 ${careerRows[careerRows.length - 1].year - careerRows[0].year + 1} 年 · ` : '') : '原创选手 · '}冠军与 FMVP 履历统计</small></div>
        ${honorWallHTML(hs)}
        ${(() => {
          const ig = (p && Array.isArray(p.honors) ? p.honors : []).filter((h) => h && h.inGame).slice().sort((a, b) => (b.year || 0) - (a.year || 0));
          if (!ig.length) return '';
          return `<div class="v12-award-inline"><span class="al-label" style="margin-bottom:6px">游戏内年度荣誉（本存档）</span><div class="v12-flex" style="flex-wrap:wrap;gap:5px">${ig.map((h) => `<span class="v12-tag gold" title="${esc(h.team || '')}">${h.year} · ${esc(h.title)}</span>`).join('')}</div></div>`;
        })()}
      </div>
      <div class="pd-box">
        <div class="pd-box-head"><span>${icon('book', 15)} ${key ? '真实职业经历' : '选手档案'}</span><small>生涯时间线 · ${key && L ? `出道年份 ${L.debutYearFor(key) || (careerRows[0] && careerRows[0].year) || '—'}` : '原创选手 · 本存档成长记录'}</small></div>
        ${bio ? `<p class="pd-bio">${esc(bio)}</p>` : ''}
        ${careerTimelineHTML(S, key, S ? S.year : null, !key)}
        ${gameCareerHTML(S, p)}
      </div>
    </div>`;
  }

  function identityPanelHTML(S, p) {
    if (!p || !p.id) return '';
    const real = p.real === true;
    const badge = real
      ? '<span class="id-badge real">史实选手 · 依据真实生涯</span>'
      : '<span class="id-badge original">原创选手 · 仅本存档履历</span>';
    const hint = real
      ? '如果这位选手其实是你自己命名或青训培养的原创选手，可一键解除真实身份：保留当前 ID，清除史实冠军、生涯时间线与简介。'
      : '原创选手不会继承真实选手的冠军与履历；可随时修改显示 ID（不可使用历史真实选手 ID）。';
    return `<div class="pd-box id-manage-box">
      <div class="pd-box-head"><span>${icon('shield', 15)} 身份与 ID 管理</span>${badge}</div>
      <p class="pd-note">${hint}</p>
      <div class="id-manage-actions">
        <button class="btn ghost sm" data-action="openRenamePlayer" data-pid="${esc(p.id)}">${icon('refresh', 14)} 修改选手 ID</button>
        ${real ? `<button class="btn ghost sm danger" data-action="clearPlayerReal" data-pid="${esc(p.id)}">${icon('shield', 14)} 解除真实身份（保留 ID）</button>` : ''}
      </div>
    </div>`;
  }

  function playerDetailModal(S, pid, name) {
    const found = findPlayerAnywhere(S, pid, name);
    const p = found.p;
    const displayName = p ? p.name : (name || '');
    if (!displayName) return '';
    const year = (S && S.year) || D.DEFAULT_START_YEAR || 2024;

    // —— 本队球员：保留完整续约/首发/退役/解约管理功能，并补充荣誉墙与真实时间线 ——
    if (p && S && E.getUserRoster(S).some((x) => x.id === p.id)) {
      const roster = E.getUserRoster(S);
      const isStarter = Object.values(S.lineup || {}).includes(p.id);
      const starterRole = D.ROLES.find((r) => S.lineup[r] === p.id);
      const fm = formMeta(p.form);
      const trait = D.TRAITS[p.trait] || D.TRAITS.none;
      const opts = E.getRenewalOptions(S, p);
      const stats = S.seasonStats[p.id];
      const buyout = Math.round(p.salary * p.contractYears * 0.35);
      const attrs = ['mech', 'lane', 'fight', 'macro', 'consistency', 'leadership'].map((a) => {
        const v = p.attrs[a];
        const tone = v >= 82 ? 'good' : v >= 70 ? 'mid' : 'bad';
        return `<div class="pd-attr"><span>${U.attrName(a)} <small>${D.ATTR_META[a].en}</small></span>${bar(v, tone)}<b>${v.toFixed(0)}</b></div>`;
      }).join('');
      const renewBtns = opts.map((o) => `<button class="renew-btn" data-action="renewPlayer" data-pid="${p.id}" data-years="${o.years}" ${!o.willing ? 'disabled' : ''}>
          <strong>续约 ${o.years} 年</strong><span>年薪 ${fmt(o.salary)} 万</span><small>${o.years === 1 ? '短约灵活' : o.years === 2 ? '标准合同' : '长约锁定'}</small>
        </button>`).join('');
      const loreBox = lorePanelsHTML(S, p, displayName);
      const body = `<div class="pd-head">
          <div class="pd-id">${avatar(p, 64)}<div><div class="pd-name"><h3>${esc(p.name)}</h3>${ovrBadge(p.ovr)}</div><p>${D.ROLE_META[p.role].name} · ${p.age} 岁 · 潜力 ${p.potential} · 身价 ${fmt(p.value)} 万</p></div></div>
          <div class="pd-tags">
            ${isStarter ? `<span class="pill gold">${roleBadge(starterRole, { short: true })} 当前首发</span>` : '<span class="pill subtle">替补席</span>'}
            ${p.contractYears <= 1 ? `<span class="pill warn">合同年 · 赛季末到期</span>` : `<span class="pill subtle">合同剩 ${p.contractYears} 年</span>`}
            ${p.injuryWeeks > 0 ? `<span class="pill loss">伤停 ${p.injuryWeeks} 场</span>` : ''}
            ${U.originTag(p) ? `<span class="pill subtle">${U.originTag(p)}</span>` : ''}
          </div>
        </div>
        ${loreBox}
        ${identityPanelHTML(S, p)}
        <div class="pd-grid">
          <div class="pd-col">
            <div class="pd-box"><div class="pd-box-head"><span>能力属性</span><small>综合能力 ${p.ovr} · 潜力上限 ${p.potential}</small></div><div class="pd-attrs">${attrs}</div></div>
            ${(p.devLog || []).length ? `<div class="pd-box"><div class="pd-box-head"><span>每周成长轨迹</span><small>最近 ${(p.devLog || []).length} 周 · 放慢曲线后的真实能力变化</small></div><div class="pd-devlog"><div class="devlog-row">${(p.devLog || []).slice(-8).map((d) => `<span class="devlog-chip ${d.brk ? 'brk' : ''} ${d.after - d.before >= 1 ? 'big' : ''}" title="第 ${d.season} 赛季第 ${d.week} 周：能力 ${d.before} → ${d.after}">S${d.season}·W${d.week} ${d.after - d.before >= 0 ? '+' : ''}${(d.after - d.before).toFixed(2)}${d.brk ? ' ✦突破' : ''}</span>`).join('')}</div></div></div>` : ''}
            <div class="pd-box">
              <div class="pd-box-head"><span>竞技状态</span></div>
              <div class="pd-state">
                <div><span>状态</span><b class="f-${fm.cls}">${fm.arrow} ${Math.round(p.form)} · ${fm.label}</b></div>
                <div><span>士气</span>${bar(p.morale, U.moraleTone(p.morale))}<b>${Math.round(p.morale)}</b></div>
                <div><span>体能</span>${bar(p.stamina, V.valTone(p.stamina))}<b>${Math.round(p.stamina)}</b></div>
              </div>
              <p class="pd-note">状态影响实战评分约 ±4.5；士气约 ±2；体能低于 70 后每点额外扣分。</p>
            </div>
            <div class="pd-box">
              <div class="pd-box-head"><span>选手特质与招牌英雄池</span></div>
              <div class="pd-trait"><span class="trait-glyph">${esc(trait.glyph)}</span><div><strong>${esc(trait.name)}</strong><p>${esc(trait.desc)}</p></div></div>
              <div class="pd-champs">${(p.champs || []).map((c) => `<span class="champ-chip">${esc(c)}</span>`).join('')}</div>
            </div>
          </div>
          <div class="pd-col">
            <div class="pd-box">
              <div class="pd-box-head"><span>合同与薪资</span></div>
              <div class="pd-contract">
                <div><span>合同年限</span><b>${p.contractYears} 年</b></div><div><span>年薪</span><b>${fmt(p.salary)} 万</b></div>
                <div><span>市场身价</span><b>${fmt(p.value)} 万</b></div><div><span>期望年薪</span><b>${fmt(E.expectedSalary(p))} 万</b></div>
                <div><span>注册归属</span><b>${esc(U.originLabel(p))}</b></div><div><span>外援名额</span><b>${p.foreign && !p.localStatus ? '占用（首发上限 2 名）' : '不占用'}</b></div>
              </div>
              <div class="pd-renew-title">续约报价 <small>${p.morale < 38 ? '士气不足，球员拒绝谈判' : '点击报价即生效'}</small></div>
              <div class="renew-grid">${renewBtns}</div>
            </div>
            <div class="pd-box">
              <div class="pd-box-head"><span>本赛季联赛数据</span></div>
              ${stats && stats.games ? `<div class="pd-season"><div><span>出场</span><b>${stats.games}</b></div><div><span>K / D / A</span><b>${stats.kills} / ${stats.deaths} / ${stats.assists}</b></div><div><span>场均评分</span><b>${(stats.ratingSum / stats.games).toFixed(2)}</b></div><div><span>MVP 次数</span><b>${stats.mvps}</b></div></div>` : `<div class="empty-inline">${icon('info', 15)} 本赛季联赛尚未出场。</div>`}
            </div>
            ${(() => {
              const ra = E.retirementAssessment(S, p);
              const tone = ra.level === 'imminent' ? 'bad' : ra.level === 'high' ? 'mid' : 'good';
              return `<div class="pd-box retire-box r-${ra.level}">
                <div class="pd-box-head"><span>生涯规划 · 退役倾向</span><small>概率 ${Math.round(ra.probability * 100)}%</small></div>
                <div class="pd-retire-meter"><b>${esc(ra.label)}</b>${bar(Math.min(100, ra.score), tone)}</div>
                <div class="pd-career-facts"><span>巅峰 <b>${ra.peakOvr}</b></span><span>征战 <b>${ra.proYears}</b> 季</span><span>冠军 <b>${p.titles || 0}</b></span></div>
                ${p.age >= 24 ? `<button class="btn ghost sm" style="margin-top:8px" data-action="negotiateRetire" data-pid="${p.id}" ${roster.length <= D.MIN_ROSTER ? 'disabled' : ''}>${icon('shield', 14)} 商议提前退役</button>` : ''}
              </div>`;
            })()}
            <div class="pd-box danger-zone">
              <div class="pd-box-head"><span>合同操作</span></div>
              <p class="pd-note">买断费 <b>${fmt(buyout)} 万</b>（剩余薪资 35%），大名单至少保留 5 人。</p>
              <button class="btn ghost sm danger" data-action="releasePlayer" data-pid="${p.id}">${icon('trash', 14)} 买断并解约</button>
            </div>
          </div>
        </div>`;
      const foot = `<button class="btn ghost" data-action="closeModal">关闭</button>
        ${!isStarter && p.injuryWeeks === 0 ? `<button class="btn primary" data-action="startSub" data-pid="${p.id}">${icon('arrowUp', 15)} 设为首发（${D.ROLE_META[p.role].name}）</button>` : ''}`;
      return shell({ kicker: 'PLAYER PROFILE · 生涯全档案', title: '选手详情', body, foot, bodyCls: 'player-modal-body' });
    }

    // —— 通用只读档案（转会市场 / 对手 / 国际赛 / 自由人 / 开局历史选手 / 纯 lore）——
    const loreKey = loreKeyOf(p, displayName);
    const role = p ? p.role : guessRoleFromRosters(displayName);
    const roleMeta = D.ROLE_META[role] || D.ROLE_META.MID;
    const nat = p && p.nat ? p.nat : (loreKey && L ? L.natFor(loreKey) : 'CN');
    const proxyP = p || { name: displayName, nat, foreign: nat !== 'CN' && nat !== 'TW' };
    const birth = (loreKey && L) ? L.birthYearFor(loreKey) : null;
    const age = p ? p.age : (birth ? Math.max(15, year - birth) : null);
    const clubTeam = found.teamId && U.TEAM_INDEX[found.teamId] ? U.TEAM_INDEX[found.teamId] : null;
    const champs = (p && p.champs && p.champs.length ? p.champs : (loreKey && L ? L.champsFor(loreKey, role) : [])).slice(0, 4);
    const hs = mergedHonors(p, displayName, year);
    const summary = honorSummaryOf(hs);
    let curTeamName = clubTeam ? clubTeam.name : '';
    if (!curTeamName && S) {
      for (const tid of Object.keys(S.rosters || {})) {
        if ((S.rosters[tid] || []).some((x) => x.id === (p && p.id))) { curTeamName = U.TEAM_INDEX[tid] ? U.TEAM_INDEX[tid].name : tid; break; }
      }
    }
    let bio = (p && p.bio) || (loreKey && L ? L.bioFor(loreKey) : '') || '';
    if (S && loreKey && L) {
      const cr = L.careerFor(loreKey, year + 1);
      if (cr.length) {
        const cns = []; cr.forEach((c) => { const n = String(c.code || c.label).split('（')[0]; if (cns.indexOf(n) < 0) cns.push(n); });
        const sm = summary; const tt = [];
        if (sm.worlds) tt.push(`${sm.worlds} 次 S 冠`); if (sm.msi) tt.push(`${sm.msi} 次 MSI 冠军`); if (sm.league) tt.push(`${sm.league} 次联赛冠军`);
        bio = `职业生涯始于 ${L.debutYearFor(loreKey) || cr[0].year} 年，曾效力 ${cns.slice(0, 5).join('、')}${cns.length > 5 ? ' 等队' : ''}${tt.length ? '；真实生涯荣誉包括 ' + tt.join('、') : ''}（统计至 2026 赛季）。`;
      } else bio = '';
    }
    const attrsHtml = p && p.attrs ? `<div class="pd-box"><div class="pd-box-head"><span>能力属性</span><small>综合能力 ${p.ovr} · 潜力上限 ${p.potential}</small></div><div class="pd-attrs">${['mech', 'lane', 'fight', 'macro', 'consistency', 'leadership'].map((a) => {
      const v = p.attrs[a]; if (v == null) return '';
      return `<div class="pd-attr"><span>${U.attrName(a)}</span>${bar(v, v >= 82 ? 'good' : v >= 70 ? 'mid' : 'bad')}<b>${Math.round(v)}</b></div>`;
    }).join('')}</div></div>` : '';

    let offerBtn = '';
    if (p && S) {
      const isFreeAgent = (S.freeAgents || []).some((x) => x.id === p.id);
      const isOtherClub = Object.keys(S.rosters || {}).some((tid) => tid !== S.clubId && (S.rosters[tid] || []).some((x) => x.id === p.id));
      if (isFreeAgent || isOtherClub) {
        try {
          const ask = E.getTransferAsk(S, p);
          if (ask && ask.status !== 'locked' && typeof ask.price === 'number') {
            offerBtn = `<button class="btn primary" data-action="openOffer" data-pid="${esc(p.id)}">${icon('transfer', 15)} 洽谈转会（要价 ${ask.status === 'free' ? '自由身' : fmt(ask.price) + ' 万'}）</button>`;
          }
        } catch (e) { /* 转会窗/非LPL状态不可报价时不显示 */ }
      }
    }

    const intlStat = S && S.intlLive && p && S.intlLive.playerStats ? S.intlLive.playerStats[p.id] : null;
    const body = `<div class="pd-head">
        <div class="pd-id">${avatar(p || { id: 'lore_' + displayName, name: displayName, role }, 68)}
          <div>
            <div class="pd-name"><h3>${esc(displayName)}</h3>${p ? ovrBadge(p.ovr) : ''}</div>
            <p>${roleMeta.name}${age != null ? ` · ${age} 岁` : ''}${p ? ` · 潜力 ${p.potential} · 身价 ${fmt(p.value || 0)} 万` : ' · 真实选手生涯档案'}${!p || loreKey ? (birth ? ` · 出生于 ${birth} 年` : '') : ' · 原创选手档案'}</p>
          </div>
        </div>
        <div class="pd-tags">
          ${curTeamName ? `<span class="pill gold">${icon('shield', 13)} ${esc(curTeamName)}</span>` : `<span class="pill subtle">自由球员 / 历史选手</span>`}
          <span class="pill subtle">${esc(U.originLabel(proxyP))}</span>
          ${summary.worlds ? `<span class="pill gold">S 冠 ×${summary.worlds}</span>` : ''}
          ${summary.msi ? `<span class="pill subtle">MSI ×${summary.msi}</span>` : ''}
          ${summary.fmvp ? `<span class="pill warn">FMVP ×${summary.fmvp}</span>` : ''}
        </div>
      </div>
      <div class="pd-two-col">
        <div class="pd-col">
          ${attrsHtml}
          <div class="pd-box">
            <div class="pd-box-head"><span>招牌英雄池</span><small>按场上位置校验</small></div>
            <div class="pd-champs">${champs.map((c, i) => `<span class="champ-chip ${i === 0 ? 'sig' : ''}">${i === 0 ? '★ ' : ''}${esc(c)}</span>`).join('')}</div>
            ${bio ? `<p class="pd-bio" style="margin-top:10px">${esc(bio)}</p>` : ''}
          </div>
          ${p && p.contractYears != null ? `<div class="pd-box"><div class="pd-box-head"><span>合同与市场信息</span></div><div class="pd-contract">
            <div><span>年薪</span><b>${fmt(p.salary || 0)} 万</b></div><div><span>剩余合同</span><b>${p.contractYears} 年</b></div>
            <div><span>市场身价</span><b>${fmt(p.value || 0)} 万</b></div><div><span>外援身份</span><b>${proxyP.foreign && !proxyP.localStatus ? '占用名额' : '本土/不占'}</b></div>
          </div></div>` : ''}
          ${intlStat ? `<div class="pd-box"><div class="pd-box-head"><span>本届国际赛数据</span></div><div class="pd-season">
            <div><span>出场</span><b>${intlStat.games}</b></div><div><span>胜率</span><b>${intlStat.games ? Math.round(intlStat.wins / intlStat.games * 100) : 0}%</b></div>
            <div><span>K / D / A</span><b>${intlStat.kills} / ${intlStat.deaths} / ${intlStat.assists}</b></div><div><span>场均评分</span><b>${intlStat.games ? (intlStat.ratingSum / intlStat.games).toFixed(2) : '—'}</b></div>
          </div></div>` : ''}
        </div>
        <div class="pd-col">
          <div class="pd-box">
            <div class="pd-box-head"><span>${icon('medal', 15)} 荣誉墙</span><small>${loreKey ? '真实冠军 / FMVP / 游戏内荣誉合并统计' : '原创选手 · 仅统计本存档荣誉'}</small></div>
            ${honorWallHTML(hs)}
          </div>
          <div class="pd-box">
            <div class="pd-box-head"><span>${icon('book', 15)} 职业生涯时间线</span><small>${loreKey && L ? `出道 ${L.debutYearFor(loreKey) || '—'} · 按年份排列不剧透未来` : '原创选手 · 本存档成长记录'}</small></div>
            ${careerTimelineHTML(S, loreKey, S ? year : null, !loreKey)}
            ${gameCareerHTML(S, p)}
          </div>
          ${identityPanelHTML(S, p)}
        </div>
      </div>`;
    const foot = `<span class="foot-hint">${icon('info', 14)} 真实选手可查看史实生涯与荣誉；原创选手仅展示本存档履历</span>${offerBtn}<button class="btn ghost" data-action="closeModal">关闭</button>`;
    return shell({ kicker: 'PLAYER CAREER ARCHIVE', title: '选手生涯档案', body, foot, bodyCls: 'player-modal-body player-archive-body' });
  }

  /* ------------------------------ 转会报价 ------------------------------ */
  function offerModal(S, pid, vals, evalResult) {
    const p = (S.freeAgents || []).find((x) => x.id === pid) || Object.values(S.rosters).flat().find((x) => x.id === pid);
    if (!p) return '';
    const ask = E.getTransferAsk(S, p);
    if (!ask) return '';
    const windowInfo = E.getTransferWindow(S);
    const v = Object.assign({ fee: ask.price || 0, salary: ask.salary, years: 2 }, vals || {});
    const isFree = ask.status === 'free';
    const insufficient = !isFree && v.fee > S.cash;
    const insight = E.getTransferInsight && E.getTransferInsight(S, p, ask);
    const feePreset = isFree ? 0 : Math.min(ask.price || 0, S.cash);
    const lowFee = isFree ? 0 : Math.round((ask.price || 0) * 0.9 / 10) * 10;
    const presetHtml = `<div class="offer-presets">
      <button class="fchip sm" data-action="fillOffer" data-pid="${p.id}" data-fee="${feePreset}" data-salary="${ask.salary}" data-years="2">${icon('check', 13)} 按要价直接成交</button>
      ${!isFree ? `<button class="fchip sm" data-action="fillOffer" data-pid="${p.id}" data-fee="${lowFee}" data-salary="${ask.salary}" data-years="2">${icon('refresh', 13)} 试探还价（90%）</button>` : ''}
      <button class="fchip sm" data-action="fillOffer" data-pid="${p.id}" data-fee="${feePreset}" data-salary="${Math.round(ask.salary * 0.95)}" data-years="3">${icon('clock', 13)} 长约压薪</button>
    </div>`;
    const impactHtml = insight ? `<div class="offer-impact">
      <div class="oi-head">${icon('target', 15)} 签约影响预估</div>
      <div class="oi-grid">
        <div><span>${D.ROLE_META[p.role].name}首发</span><b>${insight.starterOvr} → ${p.ovr} <em class="${insight.roleGap > 0 ? 'pos' : insight.roleGap < 0 ? 'neg' : ''}">${insight.roleGap >= 0 ? '+' : ''}${insight.roleGap}</em></b></div>
        <div><span>年薪总额</span><b>${fmt(insight.fin.totalSalary)} → ${fmt(insight.salaryAfter)} 万</b></div>
        <div><span>周薪支出</span><b>${fmt(insight.fin.payroll)} → ${fmt(insight.payrollAfter)} 万</b></div>
        <div><span>周净收支</span><b class="${insight.netAfter < 0 ? 'neg' : 'pos'}">${insight.netAfter >= 0 ? '+' : ''}${fmt(insight.netAfter)} 万</b></div>
      </div>
      <div class="oi-tags">${insight.tags.map((t) => `<span class="mk-chip ${/预警|溢价|低于|已满/.test(t) ? 'bad' : /补强|性价比|成长|本土/.test(t) ? 'good' : ''}">${esc(t)}</span>`).join('')}<span class="mk-chip">阵容默契 -6</span></div>
      ${insight.foreignSlotFull ? `<p class="offer-foreign-warn">注意：你当前首发已有 ${insight.foreignStarters} 名外援。LPL 规则首发最多 2 名外援同时上场，若用其替换外援位置不受影响；若挤占本土首发位导致超过 2 名外援，将自动换为本土替补或触发默契惩罚。</p>` : ''}
    </div>` : '';
    let evalHtml = '';
    if (evalResult) {
      const tone = evalResult.status === 'accept' ? 'good' : evalResult.status === 'counter' ? 'mid' : 'bad';
      evalHtml = `<div class="offer-eval ${tone}">
        <span class="oe-icon">${icon(evalResult.status === 'accept' ? 'check' : evalResult.status === 'counter' ? 'refresh' : 'alert', 18)}</span>
        <div><strong>${evalResult.status === 'accept' ? '报价被接受' : evalResult.status === 'counter' ? '对方还价' : '报价被拒绝'}</strong><p>${esc(evalResult.message)}</p></div>
      </div>`;
      if (evalResult.status === 'counter') {
        evalHtml += `<button class="btn primary wide" data-action="acceptCounter" data-pid="${p.id}" data-fee="${evalResult.counter.fee}" data-salary="${evalResult.counter.salary}" data-years="${evalResult.counter.years}">${icon('check', 16)} 接受还价并签约（${isFree ? '年薪 ' + fmt(evalResult.counter.salary) + ' 万' : fmt(evalResult.counter.fee) + ' 万 + 年薪 ' + fmt(evalResult.counter.salary) + ' 万'}）</button>`;
      }
    }
    const body = `      <div class="offer-head">
        ${avatar(p, 46)}
        <div><strong>${esc(p.name)}${U.originTag(p)}</strong><span>${D.ROLE_META[p.role].name} · ${p.age} 岁 · ${esc(U.originLabel(p))} · 能力 ${p.ovr} / 潜力 ${p.potential}</span></div>
        <span class="status-pill st-${ask.status}">${esc(ask.statusLabel)}</span>
      </div>
      <div class="offer-facts">
        <div><span>对方要价</span><b>${isFree ? '自由身（0 万）' : fmt(ask.price) + ' 万'}</b></div>
        <div><span>年薪要求</span><b>${fmt(ask.salary)} 万</b></div>
        <div><span>可用资金</span><b class="${S.cash < 0 ? 'neg' : ''}">${fmt(S.cash)} 万</b></div>
        <div><span>大名单</span><b>${E.getUserRoster(S).length} / ${D.MAX_ROSTER}</b></div>
      </div>
      <p class="offer-note">${esc(ask.note)}${!isFree ? ` · 成交参考：转会费达到要价的 100%、年薪达到要求的 100% 必然接受；转会费 85%-99% 且薪资达标会触发还价。` : ' · 自由球员只需谈妥年薪，年薪达到要求的 93% 以上会触发还价。'}</p>
      ${presetHtml}
      ${impactHtml}
      <div class="offer-form">
        <label class="of-field ${isFree ? 'disabled' : ''}"><span>转会费报价 <small>万</small></span><div class="of-input"><input id="offerFee" type="number" min="0" step="10" value="${v.fee}" ${isFree ? 'disabled' : ''} /><em>万</em></div></label>
        <label class="of-field"><span>年薪报价 <small>万 / 年</small></span><div class="of-input"><input id="offerSalary" type="number" min="10" step="5" value="${v.salary}" /><em>万</em></div></label>
        <label class="of-field"><span>合同年限</span><div class="of-input"><select id="offerYears"><option value="1" ${v.years === 1 ? 'selected' : ''}>1 年（短约）</option><option value="2" ${v.years === 2 ? 'selected' : ''}>2 年（标准）</option><option value="3" ${v.years === 3 ? 'selected' : ''}>3 年（长约）</option></select></div></label>
      </div>
      ${insufficient ? `<div class="inline-warn">${icon('alert', 15)} 转会费报价 ${fmt(v.fee)} 万超过当前可用资金 ${fmt(S.cash)} 万，请降低报价或先出售球员。</div>` : ''}
      ${!windowInfo.open ? `<div class="inline-warn">${icon('lock', 15)} ${esc(windowInfo.message)}</div>` : ''}
      ${evalHtml}`;
    const foot = `<button class="btn ghost" data-action="closeModal">取消</button><button class="btn primary" data-action="submitOffer" data-pid="${p.id}" ${!windowInfo.open ? 'disabled' : ''}>${icon('transfer', 16)} 提交报价</button>`;
    return shell({ kicker: 'TRANSFER TALKS', title: '洽谈报价', body, foot });
  }

  /* ------------------------------ 确认弹窗 ------------------------------ */
  function confirmModal(opts) {
    const o = Object.assign({ tone: 'primary', iconName: 'alert', confirmLabel: '确认' }, opts);
    const extra = Object.entries(o.data || {}).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');
    const body = `<div class="confirm-body"><span class="confirm-ico ${o.tone}">${icon(o.iconName, 24)}</span><div>${o.body || ''}</div></div>`;
    return shell({
      kicker: o.kicker || 'PLEASE CONFIRM', title: o.title || '确认操作', body,
      foot: `<button class="btn ghost" data-action="closeModal">取消</button><button class="btn ${o.tone === 'danger' ? 'danger-solid' : 'primary'}" data-action="${o.action}"${extra}>${esc(o.confirmLabel)}</button>`
    });
  }

  /* ------------------------------ 赛前情报 ------------------------------ */
  function miniDuel(pv) {
    const rows = [['early', '前期'], ['mid', '中期'], ['late', '后期']];
    return `<div class="duel-phases">${rows.map(([k, label]) => {
      const a = pv.ctxUser.phases[k], b = pv.ctxOpp.phases[k];
      const aw = Math.round(U.clamp((a - 55) / 40 * 100, 8, 100));
      const bw = Math.round(U.clamp((b - 55) / 40 * 100, 8, 100));
      return `<div class="dp-row"><span class="dp-label">${label}</span><div class="dp-bars"><div class="dp-bar user"><i style="width:${aw}%"></i><b>${a.toFixed(1)}</b></div><div class="dp-bar opp"><i style="width:${bw}%"></i><b>${b.toFixed(1)}</b></div></div></div>`;
    }).join('')}</div>`;
  }

  function scoutModal(S, oppId) {
    registerTeamsWithIntl(S);
    const team = U.TEAM_INDEX[S.clubId], opp = U.TEAM_INDEX[oppId];
    if (!opp) return '';
    let bestOf = 3, contextOpts = {};
    let ps = null;
    if (S.phase === 'regular') {
      const m = E.getNextMatch(S);
      if (m && E.getOpponentId(m, S.clubId) === oppId) { bestOf = 3; }
      else bestOf = 3;
    } else if (S.phase === 'playoffs') {
      ps = V.userNextPlayoffSeries(S);
      if (ps && (ps.homeId === oppId || ps.awayId === oppId)) {
        bestOf = ps.bestOf;
        const bonus = (ps.homeSeed || 9) <= (ps.awaySeed || 9) ? ps.homeId : ps.awayId;
        contextOpts = { ctxA: { isPlayoff: true, homeBonusTeam: bonus }, ctxB: { isPlayoff: true, homeBonusTeam: bonus } };
      }
    }
    if (S.intlLive) {
      for (const stg of S.intlLive.stages) {
        const im = stg.matches.find((m) => !m.played && (m.a === S.clubId || m.b === S.clubId) && (m.a === oppId || m.b === oppId));
        if (im) { bestOf = im.bestOf; break; }
      }
    }
    const homeId = ps ? ps.homeId : (S.intlLive && S.intlLive.lastUserResult && S.intlLive.lastUserResult.oppId === oppId ? S.clubId : S.clubId);
    const awayId = ps ? ps.awayId : oppId;
    const pv = V.previewForUser(S, homeId, awayId, bestOf, contextOpts);
    const oppCtx = pv.ctxOpp;
    const tip = E.tacticalTip(oppCtx.tactics.style, oppCtx.tactics.focus, S.tactics.style);
    const lineupRows = D.ROLES.map((r) => {
      const p = oppCtx.players[r];
      if (!p) return '';
      const fm = formMeta(p.form);
      const off = p.role !== r;
      return `<div class="scout-row clickable" data-action="playerDetail" data-pid="${p.id}" data-name="${esc(p.name)}" title="点击查看 ${esc(p.name)} 生涯与荣誉">${roleBadge(r, { short: true })}${avatar(p, 30)}<span class="sr-name"><strong>${esc(p.name)}</strong><small>${off ? '客串' : '本位'} · ${esc((D.TRAITS[p.trait] || D.TRAITS.none).name)} · 点看生涯</small></span><span class="sr-ovr">${p.ovr}</span><span class="sr-eff">实战 ${(oppCtx.eff[r] || 0).toFixed(1)}</span><span class="f-${fm.cls} sr-form">${fm.arrow}</span></div>`;
    }).join('');
    const body = `<div class="scout-hero">
        <div class="scout-teams">
          <div class="st-team">${crestBox(S.clubId, 46)}<div><strong>${esc(team.name)}</strong><small>${D.STYLES[S.tactics.style].name} · ${D.FOCUSES[S.tactics.focus].name}</small></div></div>
          <div class="st-prob"><b>${Math.round(pv.prob * 100)}<small>%</small></b><span>${bestOf === 5 ? 'BO5' : 'BO3'} 晋级/取胜概率</span></div>
          <div class="st-team right"><div><strong class="link-btn" data-action="openTeam" data-team="${esc(oppId)}">${esc(opp.name)}</strong><small>${D.STYLES[oppCtx.tactics.style].name} · ${D.FOCUSES[oppCtx.tactics.focus].name}</small></div>${crestBox(oppId, 46)}</div>
        </div>
        ${miniDuel(pv)}
      </div>
      <div class="scout-grid">
        <div class="pd-box">
          <div class="pd-box-head"><span>对手预计首发</span><small>战力 ${oppCtx.overallPower.toFixed(1)} · 默契 ${Math.round(oppCtx.synergy)} · 契合 ${oppCtx.fit.overall}</small></div>
          <div class="scout-list">${lineupRows}</div>
        </div>
        <div class="scout-side">
          <div class="pd-box">
            <div class="pd-box-head"><span>对手战术倾向</span></div>
            <div class="scout-tactics">
              <div><span>体系</span><b style="color:${D.STYLES[oppCtx.tactics.style].color}">${D.STYLES[oppCtx.tactics.style].glyph} ${D.STYLES[oppCtx.tactics.style].name}</b></div>
              <div><span>资源重心</span><b>${D.FOCUSES[oppCtx.tactics.focus].glyph} ${D.FOCUSES[oppCtx.tactics.focus].name}</b></div>
              <div><span>比赛节奏</span><b>${(D.TEMPOS[oppCtx.tactics.tempo] || D.TEMPOS.standard).glyph} ${(D.TEMPOS[oppCtx.tactics.tempo] || D.TEMPOS.standard).name}</b></div>
            </div>
          </div>
          <div class="pd-box tip-box">
            <div class="pd-box-head"><span>教练组建议</span></div>
            <p>${esc(tip)}</p>
            <p class="tip-sub">${icon('info', 13)} 胜率由双方当前首发、状态、体能、默契与战术契合度模拟计算，仅供参考。</p>
          </div>
        </div>
      </div>`;
    return shell({
      kicker: 'PRE-MATCH SCOUTING', title: `赛前情报 · vs ${esc(opp.name)}`, body,
      foot: `<button class="btn ghost" data-action="openSimLab" data-opp="${esc(oppId)}">${icon('target', 15)} 实战推演实验室</button><button class="btn ghost" data-action="nav" data-view="tactics" data-close="1">${icon('tactics', 15)} 调整战术</button><button class="btn primary" data-action="closeModal">${icon('check', 15)} 情报已阅</button>`
    });
  }

  /* ------------------------------ 实战推演实验室（Rust WASM 蒙特卡洛） ------------------------------ */
  function simLabModal(S, lab) {
    lab = lab || {};
    const info = E.nativeEngineInfo();
    const teams = (S.teams || []).filter((t) => t.id !== S.clubId);
    const oppId = lab.oppId || (teams[0] && teams[0].id) || '';
    const oppObj = teams.find((t) => t.id === oppId) || { name: oppId };
    const bestOf = lab.bestOf || 3, n = lab.n || 2000;
    const r = lab.result;
    const oppOpts = teams.map((t) => `<option value="${esc(t.id)}" ${t.id === oppId ? 'selected' : ''}>${esc(t.name)}（${esc(t.id)}）</option>`).join('');

    const engineBanner = info.available
      ? `<div class="sim-engine-bar ${info.enabled ? 'on' : 'off'}">
          <span class="seb-dot"></span>
          <div><strong>${info.enabled ? 'Rust WASM 原生模拟内核运行中' : 'Rust WASM 已加载（当前由用户/测试切换为 JS 引擎）'}</strong>
          <small>内核 v${info.version} · ${(info.wasmBytes / 1024).toFixed(1)} KB · 已完成原生对局 ${fmt(info.stats.nativeGames)} 场 · 批量推演 ${info.stats.batchRuns} 组 · 自动回退 ${info.stats.fallbackGames} 次</small></div>
        </div>`
      : `<div class="sim-engine-bar off"><span class="seb-dot"></span><div><strong>JavaScript 兼容引擎</strong><small>未检测到 WebAssembly 原生模块，推演将自动使用 JS 引擎（样本数自动降为 200 组）</small></div></div>`;

    let resultHTML = '';
    if (lab.running || !r) {
      resultHTML = `<div class="sim-empty">${icon('refresh', 26)}<strong>${lab.error ? '推演未完成' : 'Rust 内核正在高速推演…'}</strong><p>${lab.error ? esc(lab.error) : '正在对 5 套战术体系分别进行数千次系列赛蒙特卡洛模拟，包含 BP 随机与局间手感传导。'}</p></div>`;
    } else {
      const liveCurId = (S.tactics && S.tactics.style) || r.currentStyleId;
      const bestRow = r.styles.find((x) => x.styleId === r.bestStyleId) || r.styles[0];
      const curRow = r.styles.find((x) => x.styleId === liveCurId) || bestRow;
      const focusId = lab.focusStyleId || r.bestStyleId;
      const focusRow = r.styles.find((x) => x.styleId === focusId) || bestRow;
      const bestSt = D.STYLES[bestRow.styleId] || D.STYLES.balanced;
      const uplift = (bestRow.winRateA - curRow.winRateA) * 100;
      const totalGames = Math.round(r.styles.reduce((s, x) => s + (x.avgGames || 2) * (x.effN || x.n || n), 0));

      const kpiHTML = `<div class="sim-kpis">
        <div class="sim-kpi gold"><span>最优战术体系</span><strong>${esc(bestSt.name)}</strong><small>蒙特卡洛胜率 ${(bestRow.winRateA * 100).toFixed(1)}%</small></div>
        <div class="sim-kpi"><span>当前战术胜率</span><strong>${(curRow.winRateA * 100).toFixed(1)}%</strong><small>模型预估 ${(r.modelPSeries * 100).toFixed(1)}%（未含 BP 随机与风格克制）</small></div>
        <div class="sim-kpi ${uplift >= 0.5 ? 'pos-kpi' : ''}"><span>切换增益</span><strong>${uplift >= 0.05 ? '+' : ''}${uplift.toFixed(1)}<small> pt</small></strong><small>${uplift >= 0.05 ? `换用「${esc(bestSt.name)}」可提升系列赛胜率` : '当前战术已接近最优'}</small></div>
        <div class="sim-kpi"><span>本次推演规模</span><strong>${fmt(totalGames)} <small>局</small></strong><small>共 ${r.styles.length} 套风格 · 计算耗时 ${r.ms} ms</small></div>
      </div>`;

      const styleRows = r.styles.map((x) => {
        const st = D.STYLES[x.styleId] || D.STYLES.balanced;
        const isCur = x.styleId === liveCurId;
        const isBest = x.styleId === r.bestStyleId;
        const isFocus = x.styleId === focusRow.styleId;
        const pct = (x.winRateA * 100).toFixed(1);
        return `<tr class="sim-style-row ${isFocus ? 'focus' : ''}" data-action="simLabFocusStyle" data-id="${x.styleId}">
          <td><div class="sim-style-name"><span class="sim-glyph" style="--sc:${st.color}">${st.glyph}</span><div><strong>${esc(st.name)}</strong>${isCur ? '<em class="sim-tag cur">当前</em>' : ''}${isBest ? '<em class="sim-tag best">推荐</em>' : ''}</div></div></td>
          <td class="num"><b class="sim-wr">${pct}%</b><div class="sim-mini-bar"><i style="width:${Math.min(100, x.winRateA * 100)}%;background:${st.color}"></i></div></td>
          <td class="num">${x.avgDuration} <small>分</small></td>
          <td class="num">${x.avgKillsA} : ${x.avgKillsB}</td>
          <td>${isCur ? `<span class="sim-adopted">已采用</span>` : `<button class="btn sm ${isBest ? 'primary' : 'ghost'}" data-action="simLabAdoptStyle" data-id="${x.styleId}">采用此战术</button>`}</td>
        </tr>`;
      }).join('');

      // 大比分分布堆叠条
      const scColors = r.bestOf === 1 ? ['#2f6fd0', '#c34052']
        : r.bestOf === 3 ? ['#2f6fd0', '#73a2ec', '#e08b6c', '#c34052']
          : ['#1f5cc4', '#4684e6', '#86b0f3', '#ef8a80', '#d9534f', '#a82832'];
      const scKeys = Object.keys(focusRow.scores || {});
      const stackSegs = scKeys.map((k, i) => `<i style="width:${(focusRow.scores[k] * 100).toFixed(2)}%;background:${scColors[i % scColors.length]}" title="${k}: ${(focusRow.scores[k] * 100).toFixed(1)}%"></i>`).join('');
      const scLegend = scKeys.map((k, i) => `<div class="sim-legend-item"><i style="background:${scColors[i % scColors.length]}"></i><span>${k}</span><b>${(focusRow.scores[k] * 100).toFixed(1)}%</b></div>`).join('');

      // 时长分布直方
      const bucketLabels = ['<25', '25–29', '30–34', '35–39', '40+'];
      const maxB = Math.max(0.01, ...focusRow.durBuckets);
      const bucketHTML = focusRow.durBuckets.map((v, i) => `<div class="sim-hbar-col"><div class="sim-hbar-wrap"><b>${(v * 100).toFixed(0)}%</b><i style="height:${Math.max(4, (v / maxB) * 72)}px"></i></div><span>${bucketLabels[i]}</span></div>`).join('');
      const fSt = D.STYLES[focusRow.styleId] || D.STYLES.balanced;

      resultHTML = kpiHTML + `
        <div class="sim-grid">
          <div class="pd-box sim-table-box">
            <div class="pd-box-head"><span>五套战术风格横向对比</span><small>${esc(r.userName)}（综合战力 ${r.userPower}） vs ${esc(r.oppName)}（${r.oppPower}） · BO${r.bestOf} · 每套 ${fmt(r.native ? r.n : (focusRow.effN || 200))} 个系列赛</small></div>
            <div class="table-wrap"><table class="data-table compact sim-table">
              <thead><tr><th>战术体系</th><th>我方系列赛胜率</th><th>场均时长</th><th>场均击杀</th><th>操作</th></tr></thead>
              <tbody>${styleRows}</tbody>
            </table></div>
            <p class="sim-click-hint">${icon('info', 12)} 点击任意一行查看该战术的大比分与时长分布明细；「胜率」由实际模拟产生，已计入战术契合、BP 随机与风格克制。</p>
          </div>
          <div class="pd-box sim-detail-box">
            <div class="pd-box-head"><span>分布明细 · <b style="color:${fSt.color}">${esc(fSt.name)}</b></span><small>平均 ${focusRow.avgGames} 局结束系列赛</small></div>
            <div class="sim-detail-sec">
              <div class="sim-sub-title">大比分分布（我方 : 对手）</div>
              <div class="sim-stack">${stackSegs}</div>
              <div class="sim-legend">${scLegend}</div>
            </div>
            <div class="sim-detail-sec">
              <div class="sim-sub-title">单局时长分布（分钟） · 均值 ${focusRow.avgDuration} ± ${focusRow.stdDuration}</div>
              <div class="sim-hbar">${bucketHTML}</div>
            </div>
            <div class="sim-extra-stats">
              <span>场均推塔 <b>${focusRow.avgTowersA} : ${focusRow.avgTowersB}</b></span>
              <span>场均小龙 <b>${focusRow.avgDragonsA} : ${focusRow.avgDragonsB}</b></span>
              <span>场均大龙 <b>${focusRow.avgBaronsA} : ${focusRow.avgBaronsB}</b></span>
              <span>一血率 <b>${focusRow.firstBloodRateA}%</b></span>
              <span>龙魂局 <b>${focusRow.soulGameRate}%</b></span>
            </div>
          </div>
        </div>`;
    }

    const body = `<div class="sim-lab-wrap">
      ${engineBanner}
      <div class="sim-controls">
        <label><span>推演对手</span><select class="select" data-sim-field="oppId">${oppOpts}</select></label>
        <label><span>赛制</span><select class="select" data-sim-field="bestOf">
          <option value="1" ${bestOf === 1 ? 'selected' : ''}>BO1 单局决胜</option>
          <option value="3" ${bestOf === 3 ? 'selected' : ''}>BO3 三局两胜</option>
          <option value="5" ${bestOf === 5 ? 'selected' : ''}>BO5 五局三胜</option>
        </select></label>
        <label><span>每套战术样本</span><select class="select" data-sim-field="n">
          ${[1000, 2000, 5000, 10000].map((v) => `<option value="${v}" ${n === v ? 'selected' : ''}>${fmt(v)} 个系列赛</option>`).join('')}
        </select></label>
        <button class="btn primary" data-action="runSimLab" ${lab.running ? 'disabled' : ''}>${icon('refresh', 15)} 重新推演</button>
      </div>
      ${resultHTML}
    </div>`;

    const foot = `<span class="sim-foot-note">对手当前默认体系参赛；我方采用当前资源重心与节奏，仅替换体系对比。BP 英雄按选手英雄池随机抽取。</span><button class="btn primary" data-action="closeModal">${icon('check', 15)} 完成</button>`;
    return shell({ kicker: 'MONTE CARLO · RUST NATIVE KERNEL', title: `实战推演实验室 · vs ${esc(oppObj.name)}`, body, bodyCls: 'sim-lab-body', foot });
  }

  /* ------------------------------ 战队详情 ------------------------------ */
  function teamInfoModal(S, teamId) {
    registerTeamsWithIntl(S);
    const t = U.TEAM_INDEX[teamId];
    if (!t) return '';
    const isIntl = !!t.intl || !(S.teams || []).some((x) => x.id === teamId);
    const ctx = E.getTeamMatchContext(S, teamId);
    const st = E.getStandings(S).find((x) => x.teamId === teamId) || null;
    const rows = D.ROLES.map((r) => {
      const p = ctx.players[r];
      if (!p) return '';
      const fm = formMeta(p.form);
      return `<tr>
        <td>${roleCell(r)}</td>
        <td><div class="tbl-player">${avatar(p, 28)}<div><button class="link-btn strong" data-action="playerDetail" data-pid="${p.id}" data-name="${esc(p.name)}">${esc(p.name)}${U.originTag(p) ? ' ' + U.originTag(p) : ''}</button><small>${p.age} 岁 · ${esc((D.TRAITS[p.trait] || D.TRAITS.none).name)} · 点击查看生涯</small></div></div></td>
        <td class="num"><b>${p.ovr}</b> <small class="muted">/ ${p.potential}</small></td>
        <td class="num">${(ctx.eff[r] || 0).toFixed(1)}</td>
        <td><span class="f-${fm.cls}">${fm.arrow} ${Math.round(p.form)}</span></td>
        <td>${bar(p.stamina, V.valTone(p.stamina), { cls: 'w-56' })}</td>
      </tr>`;
    }).join('');
    const evLplLabel = isIntl && S.intlLive && S.intlLive.lplSeeds && S.intlLive.lplSeeds[teamId];
    const tags = isIntl
      ? `<span class="pill gold">${esc(t.region || '国际赛')} 参赛队</span>${evLplLabel ? `<span class="pill win">${esc(evLplLabel)}</span>` : ''}<span class="pill subtle">战术 ${(D.STYLES[ctx.tactics.style] || D.STYLES.balanced).name}</span><span class="pill subtle">协作 ${Math.round(ctx.synergy)}</span>`
      : `<span class="pill subtle">${esc(t.tierLabel || '联赛俱乐部')}</span><span class="pill subtle">${st ? `常规赛第 ${st.rank} 名 · ${st.wins} 胜 ${st.losses} 负` : '联赛球队'}</span><span class="pill subtle">协作 ${Math.round(ctx.synergy)} · 契合 ${ctx.fit.overall}</span>`;
    const body = `<div class="team-modal-head" style="--tc:${(t.colors && t.colors.primary) || '#2f6fd0'}">
        ${crest(teamId, 64)}
        <div><span class="kicker">${esc(t.en || t.code || '')}</span><h3>${esc(t.name)} <small>${esc(t.code || t.id)}${t.city ? ' · ' + esc(t.city) : ''}</small></h3><p>${esc(t.desc || (isIntl ? `${t.region || '海外'}赛区强队，本赛季国际赛参赛阵容。` : ''))}</p><div class="tm-tags">${tags}</div></div>
      </div>
      <div class="scout-grid">
        <div class="pd-box">
          <div class="pd-box-head"><span>预计首发</span><small>综合战力 ${ctx.overallPower.toFixed(1)}（前 ${ctx.phases.early.toFixed(1)} / 中 ${ctx.phases.mid.toFixed(1)} / 后 ${ctx.phases.late.toFixed(1)}）</small></div>
          <div class="table-wrap"><table class="data-table compact"><thead><tr><th>位置</th><th>选手</th><th>能力/潜力</th><th>实战</th><th>状态</th><th>体能</th></tr></thead><tbody>${rows}</tbody></table></div>
        </div>
        <div class="scout-side">
          <div class="pd-box">
            <div class="pd-box-head"><span>战术倾向</span></div>
            <div class="scout-tactics">
              <div><span>体系</span><b style="color:${(D.STYLES[ctx.tactics.style] || D.STYLES.balanced).color}">${(D.STYLES[ctx.tactics.style] || D.STYLES.balanced).glyph} ${(D.STYLES[ctx.tactics.style] || D.STYLES.balanced).name}</b></div>
              <div><span>资源重心</span><b>${(D.FOCUSES[ctx.tactics.focus] || D.FOCUSES.balanced).glyph} ${(D.FOCUSES[ctx.tactics.focus] || D.FOCUSES.balanced).name}</b></div>
              <div><span>比赛节奏</span><b>${(D.TEMPOS[ctx.tactics.tempo] || D.TEMPOS.standard).glyph} ${(D.TEMPOS[ctx.tactics.tempo] || D.TEMPOS.standard).name}</b></div>
            </div>
          </div>
          ${!isIntl && st ? `<div class="pd-box"><div class="pd-box-head"><span>近期状态</span></div><div class="tm-form">${U.formDots(st.recent.join(''), 5)}<span>近 5 场 ${st.recent.slice(-5).filter((x) => x === 'W').length} 胜 · 小分 ${st.gameDiff > 0 ? '+' : ''}${st.gameDiff}</span></div></div>` : ''}
          ${isIntl && S.intlLive ? `<button class="btn primary wide" data-action="intlScoutTeam" data-team="${esc(teamId)}" style="margin-top:10px">${icon('target', 15)} 针对该对手进行战术分析</button>` : ''}
        </div>
      </div>`;
    return shell({ kicker: 'CLUB PROFILE', title: '战队情报', body, foot: `<button class="btn primary" data-action="closeModal">关闭</button>` });
  }


  /* ------------------------------ 常规赛收官 / 季后赛预告 ------------------------------ */
  function regularEndModal(S, res) {
    const team = U.TEAM_INDEX[S.clubId];
    const st = res.standings.find((s) => s.teamId === S.clubId);
    const seeds = S.playoffs.seeds;
    let body, foot;
    if (res.qualified) {
      const seed = res.seed;
      let nextTxt;
      if (seed <= 2) nextTxt = `作为常规赛第 ${seed} 名，你直接晋级半决赛，首轮轮空。`;
      else {
        const ps = S.playoffs.rounds[0].series.find((x) => x.homeId === S.clubId || x.awayId === S.clubId);
        const oppId = ps.homeId === S.clubId ? ps.awayId : ps.homeId;
        nextTxt = `1/4 决赛对手：<b>${esc(U.TEAM_INDEX[oppId].name)}</b>（${ps.homeId === S.clubId ? '主场' : '客场'}，BO3）。`;
      }
      body = `<div class="end-hero">
          <div class="end-ring"><b>#${res.seed}</b><span>常规赛排名</span></div>
          <div><span class="kicker">REGULAR SEASON COMPLETE</span><h3>${esc(team.name)} 以 ${st.wins} 胜 ${st.losses} 负结束常规赛</h3><p>${nextTxt}</p></div>
        </div>
        <div class="seed-strip">${seeds.map((id, i) => `<div class="seed-chip ${id === S.clubId ? 'me' : ''}"><span>#${i + 1}</span>${crest(id, 24)}<b>${esc(U.TEAM_INDEX[id].name)}</b></div>`).join('')}</div>
        <p class="modal-note">${icon('info', 14)} 季后赛首轮（3v6、4v5）与半决赛为 BO3，总决赛为 BO5。高顺位种子拥有主场优势。</p>`;
      foot = `<button class="btn primary" data-action="closeModal">${icon('play', 16)} 进入季后赛</button>`;
    } else {
      body = `<div class="end-hero">
          <div class="end-ring miss"><b>#${st.rank}</b><span>常规赛排名</span></div>
          <div><span class="kicker">REGULAR SEASON COMPLETE</span><h3>遗憾止步常规赛</h3><p>${esc(team.name)} 最终取得 ${st.wins} 胜 ${st.losses} 负，排名第 ${st.rank}，无缘季后赛六强。赛季还没有结束——季后赛仍将产生总冠军，之后会进入赛季总结。</p></div>
        </div>
        <div class="seed-strip">${seeds.map((id, i) => `<div class="seed-chip ${id === S.clubId ? 'me' : ''}"><span>#${i + 1}</span>${crest(id, 24)}<b>${esc(U.TEAM_INDEX[id].name)}</b></div>`).join('')}</div>`;
      foot = `<button class="btn primary" data-action="simPlayoffs">${icon('play', 16)} 模拟季后赛并结算赛季</button>`;
    }
    return shell({ kicker: 'END OF REGULAR SEASON', title: '常规赛收官', body, foot, closable: !!res.qualified });
  }

  function roundReadyModal(S, res) {
    const ps = res.userSeries || V.userNextPlayoffSeries(S);
    if (!ps) return '';
    const round = S.playoffs.rounds[ps.round];
    const oppId = ps.homeId === S.clubId ? ps.awayId : ps.homeId;
    const opp = U.TEAM_INDEX[oppId];
    const bonus = (ps.homeSeed || 9) <= (ps.awaySeed || 9) ? ps.homeId : ps.awayId;
    const pv = V.previewForUser(S, ps.homeId, ps.awayId, ps.bestOf, { ctxA: { isPlayoff: true, homeBonusTeam: bonus }, ctxB: { isPlayoff: true, homeBonusTeam: bonus } });
    const body = `<div class="ready-hero">
        <span class="kicker">${round.name.toUpperCase()} · BO${ps.bestOf}</span>
        <div class="ready-teams">
          <div>${crestBox(S.clubId, 54)}<strong>${esc(U.TEAM_INDEX[S.clubId].name)}</strong><small>${ps.homeId === S.clubId ? '主场' : '客场'}</small></div>
          <div class="ready-prob"><b>${Math.round(pv.prob * 100)}<small>%</small></b><span>晋级概率</span><em>VS</em></div>
          <div>${crestBox(oppId, 54)}<strong>${esc(opp.name)}</strong><small>${ps.awayId === S.clubId ? '主场' : '客场'}</small></div>
        </div>
        ${miniDuel(pv)}
      </div>
      <p class="modal-note">${icon('info', 14)} 淘汰赛输球即出局。点击右上角「${esc(V.ctaInfo(S, false).label)}」开始比赛；赛前可在「训练与战术」「阵容管理」做最后调整。</p>`;
    return shell({ kicker: 'PLAYOFFS', title: `${round.name}对阵出炉`, body, foot: `<button class="btn primary" data-action="closeModal">${icon('check', 16)} 知道了</button>` });
  }

  /* ------------------------------ 赛季总结 ------------------------------ */
  function seasonSummaryModal(S) {
    const sum = S.seasonSummary;
    if (!sum) return '';
    const team = U.TEAM_INDEX[S.clubId];
    const champ = U.TEAM_INDEX[sum.championId];
    const objRows = sum.objectives.map((o) => `<div class="sum-obj ${o.met ? 'met' : 'miss'}">
        <span class="so-ico">${icon(o.met ? 'check' : 'close', 16)}</span>
        <div><strong>${esc(o.label)}</strong><small>目标：${esc(o.target)} · 实际：${esc(o.actual)}</small></div>
        <span class="pill ${o.met ? 'win' : 'loss'}">${o.met ? '达成' : '未达成'}</span>
      </div>`).join('');
    const awards = sum.awards || {};
    const allLeague = (awards.allLeague || []).map((p) => `<span class="all-league-chip">${roleBadge(p.role, { short: true })}<b>${esc(p.name)}</b><small>${esc(p.teamName)}</small></span>`).join('');
    const body = `<div class="summary-hero">
        <div class="sum-grade g-${sum.grade}"><b>${sum.grade}</b><span>赛季评级</span></div>
        <div class="sum-title">
          <span class="kicker">SEASON ${sum.season} FINAL REPORT</span>
          <h3>${esc(team.name)} · 最终排名第 ${sum.userFinishRank}</h3>
          <p>${esc(sum.boardMessage)}</p>
          <div class="sum-tags"><span class="pill ${sum.objectivesMetCount >= 2 ? 'win' : 'loss'}">目标达成 ${sum.objectivesMetCount}/3</span><span class="pill subtle">常规赛第 ${sum.userRegRank} 名</span><span class="pill subtle">奖金 +${fmt(sum.prize)} 万</span><span class="pill ${sum.boardDelta >= 0 ? 'win' : 'loss'}">董事会 ${sum.boardDelta >= 0 ? '+' : ''}${sum.boardDelta}</span><span class="v12-tag gold" title="未双源核实，暂缺">${esc((S.playoffs && S.playoffs.formatLabel) || '赛制待考')}</span></div>
        </div>
        <div class="sum-champ">${crest(sum.championId, 58)}<div><small>总冠军</small><strong>${esc(champ ? champ.name : '—')}</strong><span>总决赛 ${esc(sum.finalsScore)} · vs ${esc((U.TEAM_INDEX[sum.runnerUpId] || {}).name || '—')}</span></div></div>
      </div>
      ${(() => { const plist = E.getBalancePatchList ? E.getBalancePatchList(S) : (S.balancePatch ? [S.balancePatch] : []); const sp = (sum.patchId && plist.find((x) => x.id === sum.patchId)) || (!sum.patchId && S.balancePatch && S.balancePatch.honorType === 'worlds' && S.balancePatch.year === (S.year || 0) ? S.balancePatch : null); return sp ? riotPatchBannerHtml(S, sp) : ''; })()}
      ${sum.intl ? `<div class="promo-banner" style="background:var(--gold-soft);border:1px solid var(--gold-line);margin-bottom:12px">${icon('shield', 20)}<div><strong>国际赛成绩 · ${esc(sum.intl.userFinishText || '')}</strong><span>${esc(sum.intl.name || '')}${sum.intl.fmvp ? ' · FMVP ' + esc(sum.intl.fmvp.name || sum.intl.fmvp) : ''}</span></div></div>` : ''}
      ${sum.promotionEligible ? `<div class="promo-banner gold">${icon('arrowUp', 20)}<div><strong>升级资格已达成！</strong><span>常规赛第 ${sum.userRegRank} 名，${esc(team.name)} 将在开启新赛季后升入 ${D.LEAGUES.lpl.fullName}，获得 900 万升级奖金、粉丝热度 +18 与董事会信心 +12。</span></div></div>` : ''}
      <div class="sum-grid">
        <div class="sum-box">
          <div class="pd-box-head"><span>赛季目标评估</span></div>
          <div class="sum-objs">${objRows}</div>
          <div class="sum-finance"><span>赛季末资金</span><b>${fmt(sum.cashAfter)} 万</b><small>财务目标 ${fmt(sum.financeTarget)} 万</small></div>
        </div>
        <div class="sum-box">
          <div class="pd-box-head"><span>赛季奖项</span></div>
          <div class="award-list">
            <div class="award-row"><span class="aw-ico">${icon('star', 17)}</span><div><small>常规赛 MVP</small><strong>${esc(awards.mvp ? awards.mvp.name : '—')}</strong><span>${awards.mvp ? `${esc(awards.mvp.teamName)} · ${D.ROLE_META[awards.mvp.role] ? esc(D.ROLE_META[awards.mvp.role].name) : ''} · 能力 ${awards.mvp.ovr}` : '旧档缺省'}</span></div></div>
            <div class="award-row"><span class="aw-ico gold">${icon('medal', 17)}</span><div><small>总决赛 MVP</small><strong>${esc(awards.finalsMvp ? awards.finalsMvp.name : '—')}</strong><span>${awards.finalsMvp ? `${esc(awards.finalsMvp.teamName)} · ${D.ROLE_META[awards.finalsMvp.role] ? esc(D.ROLE_META[awards.finalsMvp.role].name) : ''}` : '旧档缺省'}</span></div></div>
            <div class="award-row"><span class="aw-ico green">${icon('bolt', 17)}</span><div><small>最佳新秀</small><strong>${esc(awards.young ? awards.young.name : '—')}</strong><span>${awards.young ? `${esc(awards.young.teamName)} · ${awards.young.age} 岁 · 能力 ${awards.young.ovr} / 潜力 ${awards.young.potential}` : '旧档缺省'}</span></div></div>
          </div>
          <div class="all-league"><span class="al-label">赛季最佳阵容${awards.firstTeam ? '一阵' : ''}</span><div>${allLeague}</div></div>
          ${(() => {
            const trophies = E.getTrophyDetails ? E.getTrophyDetails(S) : [];
            const td = trophies.length ? trophies[trophies.length - 1] : null;
            const first = awards.firstTeam || awards.allLeague || [];
            const second = awards.secondTeam || [];
            const rows = [];
            const chip = (p, label) => p ? `<div class="award-row"><span class="aw-ico gold">${icon('medal', 15)}</span><div><small>${label}</small><strong><button class="link-btn strong" data-action="playerDetail" data-pid="${esc(p.playerId || '')}" data-name="${esc(p.name || '')}">${esc(p.name || '—')}</button></strong><span>${esc(p.teamName || '—')}</span></div></div>` : '';
            if (awards.finalsMvp) rows.push(chip(awards.finalsMvp, '总决赛 FMVP'));
            first.forEach((p) => rows.push(chip(p, '最佳阵容一阵')));
            second.forEach((p) => rows.push(chip(p, '最佳阵容二阵')));
            if (awards.young) rows.push(chip(awards.young, '最佳新秀'));
            if (awards.bestCoach) rows.push(`<div class="award-row"><span class="aw-ico gold">${icon('star', 15)}</span><div><small>最佳教练</small><strong>${esc(awards.bestCoach.name)}</strong><span>${esc(awards.bestCoach.teamName || '')}</span></div></div>`);
            return `<div class="v12-sum-honors"><div class="al-label" style="margin:10px 0 6px">个人荣誉与决赛明细</div>
              <div class="v12-flex" style="flex-wrap:wrap;gap:6px;margin-bottom:8px">
                <span class="v12-tag gold">赛制 ${esc((S.playoffs && S.playoffs.formatLabel) || '赛制待考')}</span>
                <span class="v12-tag">决赛比分 ${esc((td && td.finalsScore) || sum.finalsScore || '—')}</span>
                <span class="v12-tag">FMVP ${esc((td && td.fmvpName) || (awards.finalsMvp && awards.finalsMvp.name) || '—')}</span>
                <span class="v12-tag">主教练 ${esc((td && td.headCoach) || '—')}</span>
              </div>
              <div class="award-list">${rows.join('')}</div>
              ${sum.championId === S.clubId ? `<button class="btn sm primary" style="margin-top:8px" data-action="openTrophyCeremony">${icon('medal', 14)} 回放银龙杯颁奖仪式</button>` : ''}
            </div>`;
          })()}
        </div>
      </div>`;
    return shell({
      kicker: 'SEASON REVIEW', title: `第 ${sum.season} 赛季总结`, body, bodyCls: 'summary-body',
      foot: `<span class="foot-hint">${icon('info', 14)} 进入休赛期后可以续约、升级设施，再开启新赛季</span><button class="btn primary" data-action="closeModal">${icon('check', 16)} 进入休赛期</button>`
    });
  }

  /* ------------------------------ 新赛季 ------------------------------ */
  function newSeasonConfirmModal(S) {
    const roster = E.getUserRoster(S);
    const expiring = roster.filter((p) => p.contractYears <= 1);
    const body = `<p class="confirm-lead">开启第 <b>${S.season + 1}</b> 赛季后，以下 <b>${expiring.length}</b> 名合同年球员将以自由身离队（如未续约），随后进入年龄增长、球员成长/下滑、青训梯队成长与毕业，以及新赛季赛程生成。</p>
      ${expiring.length ? `<div class="expire-list">${expiring.map((p) => `<div class="expire-row">${roleBadge(p.role, { short: true })}${avatar(p, 30)}<div><strong>${esc(p.name)}</strong><small>${p.age} 岁 · 能力 ${p.ovr} / 潜力 ${p.potential} · 当前年薪 ${fmt(p.salary)} 万</small></div><button class="mini-btn accent" data-action="playerDetail" data-pid="${p.id}">续约 / 详情</button></div>`).join('')}</div>` : `<div class="empty-inline">${icon('check', 16)} 没有合同年到期的球员，阵容将保持完整。</div>`}
      <p class="modal-note">${icon('info', 14)} 也可以先取消，前往「阵容管理」完成续约后再开启新赛季。</p>`;
    return shell({
      kicker: 'NEW SEASON', title: '开启新赛季', body,
      foot: `<button class="btn ghost" data-action="closeModal">取消</button><button class="btn primary" data-action="doNewSeason">${icon('refresh', 16)} 确认开启第 ${S.season + 1} 赛季</button>`
    });
  }

  function newSeasonModal(S, res) {
    const team = U.TEAM_INDEX[S.clubId];
    const dep = res.departures.length ? res.departures.map((d) => `<span class="ns-dep">${roleBadge(d.role, { short: true })} ${esc(d.name)} <small>${d.age} 岁 · 能力 ${d.ovr}</small></span>`).join('') : '<span class="muted">无球员离队，阵容保持完整。</span>';
    const youths = res.youths.map((y) => `<div class="ns-youth">${roleBadge(y.role, { short: true })}<div><strong>${esc(y.name)}</strong><small>${y.age} 岁 · 能力 <b>${y.ovr}</b> / 潜力 <b>${y.potential}</b> · ${esc((D.TRAITS[y.trait] || D.TRAITS.none).name)}</small></div><span class="pill gold">梯队新苗</span></div>`).join('');
    const grads = (res.youthGraduates || []).map((g) => `<span class="dev-chip neg">${esc(g.name)} ${g.age} 岁毕业</span>`).join('');
    const devs = res.developments.filter((d) => d.delta !== 0).slice(0, 5).map((d) => `<span class="dev-chip ${d.delta > 0 ? 'pos' : 'neg'}">${esc(d.name)} ${d.before} ${d.delta > 0 ? '→' : '↘'} ${d.after}</span>`).join('');
    const obj = res.objectives;
    const promotion = res.leaguePromotion;
    const sum = res.lastSummary || null;
    const rets = res.retirements || { user: [], league: [] };
    const retItem = (r, isMine) => `<div class="ns-retire ${r.isLegend ? 'legend' : ''} ${isMine ? 'mine' : ''}">
      ${avatar({ id: r.playerId, name: r.name, role: r.role, teamId: isMine ? S.clubId : r.teamId }, 34)}
      <div><strong>${esc(r.name)} <small>${D.ROLE_META[r.role] ? esc(D.ROLE_META[r.role].name) : ''} · ${r.age} 岁</small></strong>
      <small>生涯 ${r.debutYear}-${r.retireYear} · 巅峰 ${r.peakOvr} · 转型${esc(r.postCareer.label)}</small></div>
      <span class="pill ${r.isLegend ? 'gold' : 'subtle'} sm">${r.isLegend ? '传奇谢幕' : '退役'}</span>
    </div>`;
    const retireHtml = (rets.user.length || rets.league.length) ? `<div class="ns-box ns-retire-box">
      <div class="pd-box-head"><span>休赛期退役告别</span><small>本队 ${rets.user.length} 人 · 联赛其他 ${rets.league.length} 人</small></div>
      ${rets.user.length ? `<div class="ns-ret-list">${rets.user.map((r) => retItem(r, true)).join('')}</div>` : ''}
      ${rets.league.length ? `<div class="pd-box-head sub"><small>联赛退役名将</small></div><div class="ns-ret-list">${rets.league.slice(0, 6).map((r) => retItem(r, false)).join('')}${rets.league.length > 6 ? `<small class="muted">另有 ${rets.league.length - 6} 人退役，详见「荣誉室 · 退役名人堂」</small>` : ''}</div>` : ''}
      ${!rets.user.length && !rets.league.length ? '<span class="muted">本休赛期无人退役。</span>' : ''}
    </div>` : '';
    const body = `<div class="ns-hero">
        ${crest(team.id, 56)}
        <div><span class="kicker">${res.year || S.year || ''} SEASON · S${res.season} · PRESEASON BRIEFING · ${esc(D.LEAGUES[res.leagueTier || 'lpl'].fullName)}</span><h3>${esc(team.name)} 重新集结</h3><p>新赛季目标：常规赛前 ${obj.targetRank} 名 · ${esc(D.TARGET_FINISH_LABELS[obj.targetFinish])} · 赛季末资金 ≥ ${fmt(obj.financeTarget)} 万</p></div>
      </div>
      ${res.leagueEvolution && res.leagueEvolution.changes && res.leagueEvolution.changes.length ? `<div class="promo-banner"><span class="pb-ico">${icon('refresh', 18)}</span><div><strong>${res.year} 赛季联赛名录已更新</strong><span>${res.leagueEvolution.changes.map((c) => c.type === 'rename' ? `${esc(c.from)} → ${esc(c.to)}` : c.type === 'join' ? `${esc(c.name)} 加入` : `${esc(c.name)} 退出`).join(' · ')}</span></div></div>` : ''}
      ${promotion ? `<div class="promo-banner gold">${icon('arrowUp', 20)}<div><strong>恭喜升入 ${esc(promotion.leagueName)}！</strong><span>${esc(promotion.teamName)} 从次级联赛突围成功：升级奖金 +${fmt(promotion.prize)} 万、粉丝热度 +18、董事会信心 +12。本赛季起与 11 支 LPL 俱乐部同场竞技，赛季目标以站稳脚跟为主。</span></div></div>` : ''}
      ${sum && sum.intl ? `<div class="promo-banner ${sum.intl.userStage === 1 ? 'gold' : ''}">${icon('star', 20)}<div><strong>全球总决赛 · ${sum.intl.userStage === 1 ? '世界之巅！' : INTL_STAGE(sum.intl.userStage)}</strong><span>${sum.intl.userStage === 1 ? `${esc(sum.intl.championName)} 捧起召唤师杯！俱乐部荣誉室新增一座全球总决赛冠军奖杯。` : `冠军由 ${esc(sum.intl.championName)} 获得${sum.intl.userStage ? `，我队止步${INTL_STAGE(sum.intl.userStage)}（${sum.intl.userScore}）` : ''}。完整战报可在「荣誉室」查看。`}</span></div></div>` : ''}
      <div class="ns-grid">
        <div class="ns-box"><div class="pd-box-head"><span>离队球员（合同到期）</span><small>${res.departures.length} 人</small></div><div class="ns-deps">${dep}</div></div>
        <div class="ns-box"><div class="pd-box-head"><span>青训梯队动态</span><small>${res.youths.length} 名新苗</small></div><div class="ns-youths">${youths || '<span class="muted">本赛季没有新苗加入梯队。</span>'}${grads ? `<div class="ns-grads">${grads}</div>` : ''}</div></div>
        <div class="ns-box"><div class="pd-box-head"><span>休赛期成长 / 下滑</span><small>队内变化</small></div><div class="ns-devs">${devs || '<span class="muted">球员能力没有明显变化。</span>'}</div></div>
        <div class="ns-box"><div class="pd-box-head"><span>新赛季提醒</span></div><ul class="ns-tips">
          <li>所有球员恢复体能并清除伤病，年龄 +1。</li>
          <li>合同年限已递减；留队球员的合同还剩若干年。</li>
          <li>战术熟练度因版本更迭小幅下降（-3），可在训练中重新打磨。</li>
          <li>转会窗将在第 1-4 周开放，自由市场已按新年份名池刷新。</li>
          <li>退役由选手个人年龄、状态、伤病与合同综合决定，生涯档案见「荣誉室 · 退役名人堂」。</li>
        </ul></div>
        ${retireHtml}
      </div>`;
    return shell({ kicker: 'NEW SEASON', title: `第 ${res.season} 赛季简报`, body, bodyCls: 'summary-body', foot: `<button class="btn primary" data-action="closeModal">${icon('play', 16)} 开始新赛季</button>` });
  }

  /* ------------------------------ 开局俱乐部详情 ------------------------------ */
  function clubDetailModal(teamId, year) {
    registerTeamsWithIntl(null, D.TEAMS || []);
    const yearNum = Number(year) || D.DEFAULT_START_YEAR;
    const yearPool = D.leaguePoolForYear ? D.leaguePoolForYear(yearNum) : [];
    const t = yearPool.find((x) => x.id === teamId) || U.TEAM_INDEX[teamId] ||
      (D.TEAMS || []).find((x) => x.id === teamId) ||
      (D.SECONDARY_TEAMS || []).find((x) => x.id === teamId);
    if (!t) return '';
    if (!U.TEAM_INDEX[teamId]) U.registerTeams(yearPool.concat(D.TEAMS || []));
    const league = D.leagueForYear('lpl', year);
    const hist = global.RiftRosters && global.RiftRosters.get ? global.RiftRosters.get(teamId, year) : null;
    const rosterRows = D.ROLES.map((r) => {
      const name = hist ? hist[r] : null;
      return `<tr class="${name ? 'clickable-row' : ''}">
        <td>${roleCell(r)}</td>
        ${name
          ? `<td><div class="tbl-player"><button class="link-btn strong" data-action="playerDetail" data-name="${esc(name)}"><strong>${esc(name)}</strong>${L ? `<small class="cd-honor-sub">${(() => { const s = L.summaryFor(name, (D.YEAR_MAX || 2026) + 1); return s.totalTitles ? `${s.totalTitles} 冠履历` : '生涯档案'; })()}</small>` : ''}</button></div></td><td class="muted" style="border:none"><span class="mini-btn" data-action="playerDetail" data-name="${esc(name)}">查看生涯档案</span></td>`
          : `<td colspan="2" class="muted"><small>该年份暂无真实首发记录，开局将按名录随机生成。</small></td>`}
      </tr>`;
    }).join('');
    const clubTitles = L && L.clubLplTitles ? L.clubLplTitles(teamId, t.code || t.id, year + 1) : [];
    const titleHtml = clubTitles.length ? `<div class="cd-titles"><div class="al-label" style="margin-bottom:6px">银龙杯冠军墙（截至 ${year} 年）</div><div class="cd-title-chips">${clubTitles.map((c) => `<span class="cd-title-chip" title="${esc(c.name)}">${c.year} ${esc(c.label)}</span>`).join('')}</div></div>` : '';
    const HL = global.RiftHistoryLore;
    const beforeYear = Math.min(year || D.DEFAULT_START_YEAR, D.YEAR_MAX) + 1;
    const loreTextVal = (val) => HL ? `<span class="${val == null || val === '' ? 'v12-unverified' : ''}" title="未双源核实，暂缺">${esc(HL.loreText(val))}</span>` : '—';
    const coaches = HL && HL.coaches ? HL.coaches(t.code || t.id, beforeYear) : [];
    const champDetails = HL && HL.playoffs ? HL.playoffs(beforeYear).filter((p) => p.final && p.final.champ === (t.code || t.id)) : [];
    const clubLoreHtml = HL ? `<div class="v12-club-lore" style="margin-top:10px">
      <div class="al-label" style="margin-bottom:6px">历任教练（截至 ${beforeYear - 1} 年）</div>
      ${coaches.length ? coaches.map((c) => `<div class="v12-lore-coach-row"><strong>${esc(c.from)}–${loreTextVal(c.to)}</strong><span>主教练 ${loreTextVal(c.name)}</span></div>`).join('') : `<div class="v12-note v12-unverified" title="未双源核实，暂缺">教练名录待考</div>`}
      ${champDetails.length ? `<div class="al-label" style="margin:10px 0 6px">冠军决赛明细</div>${champDetails.slice().reverse().map((p) => `<div class="v12-lore-card"><div class="v12-lore-card-head">${p.year} ${esc(p.split)} · 冠军 ${loreTextVal(p.final.champ)}</div><div class="v12-lore-card-body">比分 ${loreTextVal(p.final.score)} · FMVP ${loreTextVal(p.final.fmvp)} · 主教练 ${loreTextVal(p.final.coach)} <button class="mini-btn accent" data-action="openFinalReport" data-year="${p.year}" data-tab="playoffs">查看决赛史册</button></div></div>`).join('')}` : ''}
    </div>` : '';
    const fact = (label, value) => `<div class="cd-fact"><span>${esc(label)}</span><b>${value}</b></div>`;
    const side = `<div class="pd-box">
        <div class="pd-box-head"><span>俱乐部档案</span></div>
        <div class="cd-facts">
          ${fact('纸面战力', `<span class="num">${Number(t.baseOvr || 0).toFixed(1)}</span>`)}
          ${fact('联赛定位', `${esc(t.tierLabel || '')} · ${'★'.repeat(Math.max(1, Math.round(t.rep || 1)))}`)}
          ${fact('联盟简称', esc(t.code || t.id))}
          ${fact('所在城市', esc(t.city || '—'))}
          ${fact('粉丝热度', `<span class="num">${Math.round(t.fanbase || 50)}</span>`)}
          ${fact('战术体系', `${(D.STYLES[t.tactics.style] || D.STYLES.balanced).glyph} ${esc((D.STYLES[t.tactics.style] || D.STYLES.balanced).name)}`)}
          ${fact('比赛节奏', `${(D.TEMPOS[t.tactics.tempo] || D.TEMPOS.standard).glyph} ${esc((D.TEMPOS[t.tactics.tempo] || D.TEMPOS.standard).name)}`)}
          ${fact('资源重心', `${(D.FOCUSES[t.tactics.focus] || D.FOCUSES.balanced).glyph} ${esc((D.FOCUSES[t.tactics.focus] || D.FOCUSES.balanced).name)}`)}
          ${fact('赛季目标', esc(D.TARGET_FINISH_LABELS[t.targetFinish] || '—'))}
        </div>
        ${titleHtml}${clubLoreHtml}
        <p class="cd-motto">“${esc(t.motto || '')}”</p>
      </div>`;
    const body = `<div class="team-modal-head" style="--tc:${t.colors.primary}">
        ${crest(teamId, 64)}
        <div><span class="kicker">${esc(t.en || '')}</span><h3>${esc(t.name)} <small>${esc(t.code || t.id)} · ${esc(t.city || '')}</small></h3><p>${esc(t.desc || '')}</p><div class="tm-tags"><span class="pill subtle">${esc(t.tierLabel || '')}</span><span class="pill subtle">${esc(league.fullName)} · ${year} 赛季</span></div></div>
      </div>
      <div class="scout-grid">
        <div class="pd-box">
          <div class="pd-box-head"><span>${year} 赛季真实首发</span><small>点击选手查看真实生涯与荣誉墙</small></div>
          <div class="table-wrap"><table class="data-table compact"><thead><tr><th>位置</th><th>选手</th><th>操作</th></tr></thead><tbody>${rosterRows}</tbody></table></div>
        </div>
        ${side}
      </div>`;
    return shell({
      kicker: 'CLUB PROFILE · ' + year,
      title: '俱乐部详情',
      body,
      foot: `<button class="btn ghost" data-action="closeModal">关闭</button><button class="btn primary" data-action="closeModal">${icon('shield', 16)} 就选这家</button>`
    });
  }


  /* ------------------------------ 国际赛多阶段战报 / 史册档案回看 ------------------------------ */
  const INTL_STAGE_MAP = { 1: '冠军', 2: '亚军', 3: '四强', 4: '八强' };
  function INTL_STAGE(stage) { return INTL_STAGE_MAP[stage] || '参赛'; }

  function rpMatchCard(m, S, opts) {
    opts = opts || {};
    const a = U.TEAM_INDEX[m.a], b = U.TEAM_INDEX[m.b];
    const wA = m.winnerId === m.a;
    const na = a ? a.name : (m.a || '待定'), nb = b ? b.name : (m.b || '待定');
    const repOk = S && S.matchReports && m.id && S.matchReports[m.id];
    const boLabel = m.bestOf === 1 ? 'BO1' : m.bestOf === 3 ? 'BO3' : 'BO5';
    return `<div class="rp-mcard ${wA && m.a === (S && S.clubId) || m.b === (S && S.clubId) ? 'has-me' : ''}">
      <div class="intl-match rp-match-rows">
        <div class="rp-trow ${m.winnerId ? (wA ? 'winner' : 'lose') : ''}">${m.a && !opts.noCrest ? crest(m.a, 20) : ''}<span title="${esc(na)}">${esc(na)}</span><b>${m.winnerId ? m.homeWins : '-'}</b></div>
        <div class="rp-trow ${m.winnerId ? (!wA ? 'winner' : 'lose') : ''}">${m.b && !opts.noCrest ? crest(m.b, 20) : ''}<span title="${esc(nb)}">${esc(nb)}</span><b>${m.winnerId ? m.awayWins : '-'}</b></div>
      </div>
      <div class="rp-m-meta">
        <small>${esc(boLabel)}${m.mvp ? ` · MVP ${esc(m.mvp.name)}` : ''}</small>
        ${repOk ? `<button class="mini-btn accent" data-action="openMatchReport" data-id="${esc(m.id)}">逐局回放</button>` : ''}
      </div>
    </div>`;
  }

  function intlStageSummaryBlock(s, S) {
    const isRR = s.kind === 'roundRobin';
    const isSwiss = s.kind === 'swiss';
    const ms = s.matches || [];
    if (isRR) {
      const gs = s.groupStandings || [];
      const names = s.groupNames && s.groupNames.length ? s.groupNames : gs.map((_, i) => `小组 ${i + 1}`);
      return `<div class="rp-stage">
        <div class="rp-stage-head"><strong>${esc(s.name)}</strong><span>${esc(s.desc || '')}</span></div>
        <div class="rp-group-grid">${names.map((gn, gi) => {
          const rows = gs[gi] || [];
          const filteredGms = ms.length && ms.some((m) => m.groupName) ? ms.filter((m) => m.groupName === gn) : (gs.length <= 1 ? ms : []);
          return `<div class="rp-group-card">
            <div class="rp-g-head">${esc(gn)}</div>
            <table class="rp-table"><thead><tr><th>#</th><th>战队</th><th>胜-负</th><th>小分</th><th>净胜</th></tr></thead><tbody>
              ${rows.map((r) => `<tr class="${r.qualified ? 'q-row' : ''} ${r.teamId === (S && S.clubId) ? 'me-row' : ''}"><td class="num">${r.place || ''}</td><td><div class="rp-tcell">${crest(r.teamId, 20)}<span>${esc((U.TEAM_INDEX[r.teamId] || {}).name || r.teamId)}</span></div></td><td class="num">${r.w}-${r.l}</td><td class="num">${r.gf}:${r.ga}</td><td class="num">${r.gd > 0 ? '+' : ''}${r.gd}</td></tr>`).join('')}
            </tbody></table>
            ${filteredGms.length ? `<details class="rp-details"><summary>展开本组 ${filteredGms.length} 场比赛明细</summary><div class="rp-m-list">${filteredGms.map((m) => rpMatchCard(m, S, { noCrest: true })).join('')}</div></details>` : ''}
          </div>`;
        }).join('')}</div>
      </div>`;
    }
    if (isSwiss) {
      const recs = s.swissRecords || [];
      const buckets = [];
      // 固定按 3-0, 3-1, 3-2, 2-3, 1-3, 0-3 展示
      const order = [[3, 0], [3, 1], [3, 2], [2, 3], [1, 3], [0, 3]];
      order.forEach(([w, l]) => {
        const list = recs.filter((r) => r.w === w && r.l === l).sort((a, b) => a.seed - b.seed);
        if (list.length) buckets.push({ w, l, list });
      });
      return `<div class="rp-stage">
        <div class="rp-stage-head"><strong>${esc(s.name)}</strong><span>${esc(s.desc || '3 胜晋级 · 3 负淘汰 · 赛点轮 BO3')}</span></div>
        <div class="swiss-buckets">${buckets.map((b) => `<div class="sw-bucket ${b.w === 3 ? 'qual' : 'out'}">
          <div class="sw-b-head"><b>${b.w}-${b.l}</b><span>${b.w === 3 ? '晋级八强' : '淘汰出局'} · ${b.list.length} 队</span></div>
          <div class="sw-chips">${b.list.map((r) => `<div class="sw-chip">${crest(r.teamId, 22)}<span>${esc((U.TEAM_INDEX[r.teamId] || {}).name || r.teamId)}</span></div>`).join('')}</div>
        </div>`).join('')}</div>
        ${ms.length ? `<details class="rp-details"><summary>展开瑞士轮全部 ${ms.length} 场赛果</summary><div class="rp-swiss-rounds">${(() => {
          const byR = {}; ms.forEach((m) => { const k = m.label && /第/.test(m.label) ? m.label.split(' · ')[0] : '瑞士轮赛果'; (byR[k] = byR[k] || []).push(m); });
          const keys = Object.keys(byR);
          if (!keys.length) return `<div class="rp-m-list grid">${ms.map((m) => rpMatchCard(m, S, { noCrest: true })).join('')}</div>`;
          return keys.map((k) => `<div class="rp-sw-r"><div class="al-label">${esc(k)}</div><div class="rp-m-list grid">${byR[k].map((m) => rpMatchCard(m, S, { noCrest: true })).join('')}</div></div>`).join('');
        })()}</div></details>` : ''}
      </div>`;
    }
    // 淘汰赛 / 晋级赛：按轮次列展示（兼容 .intl-bracket 与 .intl-match 结构）
    const byRound = [];
    ms.forEach((m) => {
      const rn = m.roundLabel || m.label || s.name;
      let col = byRound.find((c) => c.name === rn);
      if (!col) { col = { name: rn, ms: [] }; byRound.push(col); }
      col.ms.push(m);
    });
    return `<div class="rp-stage">
      <div class="rp-stage-head"><strong>${esc(s.name)}</strong><span>${esc(s.desc || '')}</span></div>
      <div class="rp-elim-cols ${byRound.length > 3 ? 'scroll-x' : ''}">${byRound.map((col) => `<div class="rp-elim-col">
        <div class="rp-col-head">${esc(col.name)}</div>
        ${col.ms.map((m) => rpMatchCard(m, S)).join('')}
      </div>`).join('')}</div>
    </div>`;
  }

  function intlReportModal(S, gameIdx, archiveIdx) {
    registerTeamsWithIntl(S, null);
    const isArchive = archiveIdx != null && S.intlArchive && !!S.intlArchive[archiveIdx];
    const ev = isArchive ? S.intlArchive[archiveIdx] : S.lastIntlEvent;
    if (!ev) return '';
    registerTeamsWithIntl(S, ev.teams || []);
    const stages = (ev.stages && ev.stages.length ? ev.stages : (ev.rounds || []).map((rd) => ({ name: rd.name, kind: rd.kind || 'singleElim', matches: rd.matches || [] })));
    const isMeChamp = ev.championId === S.clubId;
    const trophyWord = (ev.honorType || ev.type) === 'worlds' ? '全球总决赛' : (ev.honorType || ev.type) === 'firststand' ? '全球先锋赛' : (ev.honorType || ev.type) === 'msc' ? '季中杯' : '季中冠军赛';

    const lplLine = (ev.lplTeams || []).length ? `<div class="rp-lpl-line">LPL 出征：${ev.lplTeams.map((t) => `<span class="mk-chip">${esc(t.name)}${t.seed ? '（' + esc(t.seed) + '）' : ''}</span>`).join('')}</div>` : '';
    const archiveBadge = isArchive ? `<span class="pill gold">历史档案 · ${ev.year}</span>` : '';
    const userFinish = ev.userFinishText || INTL_STAGE(ev.userStage);
    const hero = `<div class="intl-hero rp-hero">
      <span class="kicker">${ev.year} · ${esc(trophyWord)} · ${ev.fullName && ev.fullName !== ev.name ? esc(ev.fullName) : '完整赛果复盘'}</span>
      <h3>${isMeChamp ? `我们是冠军！${esc(ev.championName)} 登顶${trophyWord}` : `${esc(ev.championName)} 夺得冠军`}</h3>
      <div class="tm-tags">
        ${archiveBadge}
        <span class="pill subtle">亚军：${esc(ev.runnerUpName || '—')}${ev.finalsScore ? `（决赛 ${esc(ev.finalsScore)}）` : ''}</span>
        <span class="pill gold fmvp-pill" ${ev.fmvp && ev.fmvp.name ? `data-action="playerDetail" data-name="${esc(ev.fmvp.name)}" title="点击查看 FMVP 生涯档案"` : ''}>${icon('star', 13)} FMVP：${esc(ev.fmvp ? ev.fmvp.name : '—')}</span>
        <span class="pill ${ev.userStage === 1 ? 'gold' : 'subtle'}">我方成绩：${esc(userFinish)}</span>
        ${ev.prize ? `<span class="pill win">国际赛奖金 +${fmt(ev.prize)} 万</span>` : ''}
      </div>
      <p class="rp-format">${icon('info', 13)} ${esc(ev.formatText || '多阶段赛制')}</p>
      ${lplLine}
    </div>`;

    const stageHtml = stages.map((s) => intlStageSummaryBlock(s, S)).join('');
    const bracket = `<div class="intl-bracket rp-stages-wrap">${stageHtml}</div>`;

    // 我方本届所有有详细战报的场次列表 + 默认展开最近一场逐局详情
    const userRepMatches = [];
    stages.forEach((s) => (s.matches || []).forEach((m) => {
      if ((m.a === S.clubId || m.b === S.clubId) && S.matchReports && S.matchReports[m.id]) userRepMatches.push({ s, m });
    }));
    const detailSeries = userRepMatches.length ? S.matchReports[userRepMatches[userRepMatches.length - 1].m.id] : null;
    const gi = U.clamp(typeof gameIdx === 'number' ? gameIdx : 0, 0, detailSeries && detailSeries.games ? detailSeries.games.length - 1 : 0);
    const userBlock = detailSeries ? `<div class="intl-detail">
      <div class="pd-box-head" style="margin-bottom:8px"><span>我方本届赛事完整回放（共 ${userRepMatches.length} 个系列赛）</span></div>
      <div class="rp-user-reps">${userRepMatches.map(({ s, m }) => {
        const opp = m.a === S.clubId ? m.b : m.a;
        return `<button class="fchip sm ${m.id === userRepMatches[userRepMatches.length - 1].m.id ? 'active' : ''}" data-action="openMatchReport" data-id="${esc(m.id)}">${esc(s.name)} ${m.a === S.clubId ? m.homeWins + ':' + m.awayWins : m.awayWins + ':' + m.homeWins} vs ${esc((U.TEAM_INDEX[opp] || {}).name || opp)}</button>`;
      }).join('')}</div>
      <div id="intlDetail" style="margin-top:10px">${gameDetailHTML(detailSeries, gi, { tabAction: 'intlGameTab' })}</div>
    </div>` : `<div class="empty-inline">${icon('info', 15)} ${ev.userParticipated ? '本届我方场次的逐局战报已不在缓存中（存档瘦身），各场比分详见上方赛果。' : '本届赛事我方未获得参赛资格。'}</div>`;

    const patchList = E.getBalancePatchList ? E.getBalancePatchList(S) : (S.balancePatch ? [S.balancePatch] : []);
    const evPatch = (ev.patchId && patchList.find((x) => x.id === ev.patchId))
      || patchList.find((x) => x.year === ev.year && (x.honorType || x.type) === (ev.honorType || ev.type)) || null;
    const footBtns = `<span class="foot-hint">${icon('shield', 14)} 点击上方比赛卡片「逐局回放」可重新观看比赛直播</span>
      ${evPatch ? `<button class="btn ghost" data-action="openRiotPatch" data-id="${esc(evPatch.id)}">${icon('flame', 14)} 拳头削弱蓝贴 v${esc(evPatch.patchNo)}</button>` : ''}
      ${S.phase === 'offseason' && S.seasonSummary ? `<button class="btn ghost" data-action="showSeasonSummary">查看赛季总结</button>` : ''}
      ${!isArchive ? `<button class="btn ghost" data-action="nav" data-view="intl" data-close="1">前往国际赛中心</button>` : ''}
      <button class="btn primary" data-action="closeModal">${icon('check', 15)} 关闭战报</button>`;

    return shell({
      kicker: isArchive ? `ARCHIVE · ${ev.year}` : 'INTERNATIONAL EVENT', title: `${ev.name || ((ev.year || '') + ' ' + (ev.label || '')).trim()} · 完整战报`,
      body: hero + riotPatchBannerHtml(S, evPatch) + bracket + userBlock, bodyCls: 'intl-body rp-body', foot: footBtns
    });
  }


  /* ------------------------------ 存档管理 ------------------------------ */
  function savesModal(slots, hasGame) {
    const rows = slots.map((s) => {
      const rec = s.record;
      const meta = rec ? rec.meta : null;
      return `<div class="save-row ${rec ? '' : 'empty'}">
        <div class="sr-badge">${s.key === 'auto' ? icon('refresh', 18) : icon('save', 18)}</div>
        <div class="sr-body">
          <strong>${esc(s.label)} <small>${esc(s.desc || '')}</small></strong>
          ${meta ? `<span>${esc(meta.clubName)} · ${meta.year ? meta.year + ' 赛季 · ' : ''}第 ${meta.season} 赛季 · ${meta.phase === 'offseason' ? '休赛期' : meta.phase === 'playoffs' ? '季后赛' : `第 ${meta.week} 周`} · ${esc(meta.managerName || '')}</span><small>${esc(s.timeText || '')}</small>` : `<span>空存档位</span>`}
        </div>
        <div class="sr-actions">
          ${s.key !== 'auto' && hasGame ? `<button class="btn sm ghost" data-action="saveSlot" data-slot="${s.key}">${rec ? '覆盖' : '保存'}</button>` : ''}
          ${rec ? `<button class="btn sm primary" data-action="loadSlot" data-slot="${s.key}">读取</button>` : ''}
          ${rec && s.key !== 'auto' ? `<button class="icon-btn sm" data-action="deleteSlot" data-slot="${s.key}" title="删除存档" aria-label="删除存档">${icon('trash', 15)}</button>` : ''}
        </div>
      </div>`;
    }).join('');
    const body = `<p class="save-note">${icon('info', 14)} 存档保存在浏览器本地存储中；自动存档会在每周比赛结束后、转会与续约等操作后更新。也可以导出 JSON 文件备份。</p>
      <div class="save-list">${rows}</div>
      <div class="save-io">
        <button class="btn ghost sm" data-action="exportSave" ${hasGame ? '' : 'disabled'}>${icon('download', 15)} 导出当前进度</button>
        <button class="btn ghost sm" data-action="importSave">${icon('upload', 15)} 导入存档文件</button>
      </div>`;
    return shell({ kicker: 'SAVE & LOAD', title: '存档管理', body, foot: `<button class="btn primary" data-action="closeModal">完成</button>` });
  }

  /* ------------------------------ 玩法说明 ------------------------------ */
  /* ------------------------------ 选手诉求 ------------------------------ */
  function demandModal(demand, S) {
    if (!demand) return '';
    const p = (S.rosters[S.clubId] || []).find((x) => x.id === demand.playerId);
    const canPay = demand.type !== 'raise' || (p && (demand.raise - p.salary) <= S.cash);
    const diff = p ? demand.raise - p.salary : 0;
    const body = `<div class="demand-body">
      <div class="dm-head">${avatar(p || { name: demand.name, role: demand.role }, 52)}
        <div><span class="kicker">LOCKER ROOM DEMAND</span><h3>${esc(demand.title)}</h3><p>${esc(demand.desc)}</p></div>
      </div>
      <div class="dm-options">
        ${demand.type === 'retire' ? `
        <button class="dm-opt" data-action="resolveDemand" data-choice="honor">
          <span class="dmo-ico">${icon('medal', 18)}</span>
          <div><strong>尊重决定 · 举办退役仪式光荣挂靴</strong><small>立即退役并收入退役名人堂，粉丝与董事会认可俱乐部情怀；默契短暂 -2</small></div>
        </button>
        <button class="dm-opt" data-action="resolveDemand" data-choice="persuade">
          <span class="dmo-ico">${icon('heart', 18)}</span>
          <div><strong>真诚挽留 · 承诺战术地位再战一季</strong><small>士气 +14、默契 +2；本赛季不再提出退役，下赛季仍按个人状态评估</small></div>
        </button>
        <button class="dm-opt" data-action="resolveDemand" data-choice="reject">
          <span class="dmo-ico">${icon('alert', 18)}</span>
          <div><strong>合同约束 · 要求打完本赛季合同</strong><small>董事会信心 +1，但士气 -8、默契 -3</small></div>
        </button>` : `
        <button class="dm-opt" data-action="resolveDemand" data-choice="accept" ${canPay ? '' : 'disabled'}>
          <span class="dmo-ico">${icon('check', 18)}</span>
          <div><strong>${demand.type === 'raise' ? `满足诉求 · 加薪至 ${demand.raise} 万/年（补差 ${diff} 万）` : '满足诉求 · 安排下一轮首发'}</strong><small>士气大幅提升、默契 +2~3，${demand.type === 'raise' ? '董事会信心 -1.2，合同至少 2 年' : '董事会信心 -0.5'}${canPay ? '' : ' · 资金不足'}</small></div>
        </button>
        <button class="dm-opt" data-action="resolveDemand" data-choice="calm">
          <span class="dmo-ico">${icon('heart', 18)}</span>
          <div><strong>口头安抚 · 承诺后续视表现调整</strong><small>无直接成本，约 55% 概率稳住情绪；未解决诉求可能再次出现</small></div>
        </button>
        <button class="dm-opt" data-action="resolveDemand" data-choice="release">
          <span class="dmo-ico">${icon('transfer', 18)}</span>
          <div><strong>同意挂牌 · 允许其接触下家</strong><small>缓解个人对立，但默契 -4、董事会信心 -1.0</small></div>
        </button>
        <button class="dm-opt" data-action="resolveDemand" data-choice="reject">
          <span class="dmo-ico">${icon('alert', 18)}</span>
          <div><strong>强硬拒绝 · 维持更衣室纪律</strong><small>董事会信心 +1.2，但士气 -16、默契 -6</small></div>
        </button>`}
      </div>
    </div>`;
    return shell({ kicker: 'PLAYER DEMAND', title: '更衣室诉求', body, bodyCls: 'demand-modal-body', foot: `<button class="btn ghost" data-action="closeModal">稍后处理</button>` });
  }

  /* ------------------------------ 游戏设置 ------------------------------ */
  function voicePackSectionHTML() {
    const A = global.RiftAudio;
    if (!A) return '';
    const slots = A.getClipSummaries ? A.getClipSummaries() : {};
    const rows = A.VOICE_SLOTS.map((s) => {
      const m = slots[s.id];
      const kb = m ? Math.max(1, Math.round((m.size || 0) / 1024)) : 0;
      return `<div class="voice-slot-row" data-voice-row="${s.id}">
        <div class="vs-info"><strong>${esc(s.name)}</strong><small>${esc(s.hint)}</small></div>
        <div class="vs-file">${m ? `<span class="vs-badge ok" title="${esc(m.name)}">已上传 · ${kb} KB</span>` : '<span class="vs-badge">未上传（默认用合成音效/TTS）</span>'}</div>
        <div class="vs-actions">
          <label class="btn sm ghost vs-upload-btn">上传 / 更换<input type="file" class="voice-file-input" data-voice-slot="${s.id}" accept="audio/*,.mp3,.wav,.ogg,.m4a,.webm" hidden/></label>
          <button class="btn sm ghost" data-action="voicePreview" data-slot="${s.id}">试听</button>
          ${m ? `<button class="btn sm ghost danger-text" data-action="voiceDelete" data-slot="${s.id}">删除</button>` : ''}
        </div>
      </div>`;
    }).join('');
    return `<div class="voice-pack-list">${rows}</div>
      <p class="set-note">自定义语音音频仅保存在当前浏览器的 IndexedDB 本地数据库中，<strong>不会上传服务器</strong>，也不随 JSON 存档导出；清理浏览器站点数据会一并清除。支持 MP3 / WAV / OGG / M4A / WebM（单文件建议 ≤15MB，短句效果最好）。有自定义音频的槽位会优先播放录音而不重复播放机器人解说。</p>`;
  }

  function ttsVoiceOptionsHTML(selected) {
    const A = global.RiftAudio;
    const vs = A && A.listVoices ? A.listVoices() : [];
    const sorted = vs.slice().sort((a, b) => {
      const za = /^zh/i.test(a.lang) ? 0 : 1, zb = /^zh/i.test(b.lang) ? 0 : 1;
      return za !== zb ? za - zb : a.lang.localeCompare(b.lang);
    });
    const opts = [`<option value="auto" ${!selected || selected === 'auto' ? 'selected' : ''}>自动选择（优先中文普通话）</option>`];
    sorted.forEach((v) => {
      const label = `${v.name}（${v.lang}${v.localService ? ' · 本机' : ''}）`;
      opts.push(`<option value="${esc(v.voiceURI)}" ${selected === v.voiceURI ? 'selected' : ''}>${esc(label)}</option>`);
    });
    return opts.join('');
  }

  function settingsModal(cfg) {
    const c = Object.assign({ reduceMotion: false, autoSave: true, fastLive: false, simplifyLiveFx: false, uiTheme: 'light', sfxEnabled: true, sfxVolume: 0.45, ttsEnabled: false, ttsVoiceURI: 'auto', ttsRate: 1.08, ttsPitch: 1.0, ttsVolume: 0.9, customVoiceEnabled: true, customVoiceVolume: 0.85 }, cfg || {});
    const pct = (v) => `${Math.round((Number(v) || 0) * 100)}%`;
    const A = global.RiftAudio;
    const ttsOk = A ? A.isSpeechSupported() : false;
    const toggle = (key, label, disabled) => `<span class="set-switch ${c[key] ? 'on' : ''} ${disabled ? 'is-disabled' : ''}">
      <input type="checkbox" class="set-switch-input" data-setting="${key}" aria-label="${esc(label)}" ${c[key] ? 'checked' : ''} ${disabled ? 'disabled' : ''}/>
      <span class="set-switch-track"><i></i></span>
      <em class="set-switch-state">${c[key] ? 'ON' : 'OFF'}</em>
    </span>`;
    const row = (key, title, desc, extra = '', disabled = false) => `<label class="set-row ${extra}">
      <span class="set-copy"><strong>${title}</strong><small>${desc}</small></span>
      <span class="set-ctrl">${toggle(key, title, disabled)}</span>
    </label>`;
    const slider = (key, title, desc, val, min, max, step, fmtVal, extra = '') => `<label class="set-row range-row ${extra}">
      <span class="set-copy"><strong>${title}</strong><small>${desc}</small></span>
      <span class="set-ctrl"><b class="set-range-val" data-set-val="${key}">${fmtVal}</b><input type="range" min="${min}" max="${max}" step="${step}" value="${val}" data-setting="${key}"/></span>
    </label>`;

    const body = `<div class="settings-console">
      <aside class="sc-nav">
        <div class="sc-brand"><span class="sc-brand-mark">${icon('settings', 18)}</span><div><span class="kicker">SYSTEM CONFIG</span><strong>指挥台设置</strong></div></div>
        <nav class="sc-nav-list" aria-label="设置分类">
          <button class="sc-nav-item active" data-action="settingsJump" data-target="sc-gameplay">${icon('bolt', 15)}<span>玩法与节奏</span><small>01</small></button>
          <button class="sc-nav-item" data-action="settingsJump" data-target="sc-visual">${icon('dashboard', 15)}<span>画面与动效</span><small>02</small></button>
          <button class="sc-nav-item" data-action="settingsJump" data-target="sc-audio">${icon('volume', 15)}<span>音频与解说</span><small>03</small></button>
          <button class="sc-nav-item" data-action="settingsJump" data-target="sc-voicepack">${icon('mic', 15)}<span>自定义语音包</span><small>04</small></button>
          <button class="sc-nav-item" data-action="settingsJump" data-target="sc-data">${icon('save', 15)}<span>存档维护</span><small>05</small></button>
        </nav>
        <div class="sc-presets">
          <span class="kicker">QUICK PRESET · 快捷方案</span>
          <button class="sc-preset" data-action="settingsPreset" data-preset="balanced"><b>${icon('star', 13)} 均衡推荐</b><small>默认平衡体验</small></button>
          <button class="sc-preset" data-action="settingsPreset" data-preset="smooth"><b>${icon('bolt', 13)} 流畅省电</b><small>精简动效 · 快速直播</small></button>
          <button class="sc-preset" data-action="settingsPreset" data-preset="immersive"><b>${icon('volume', 13)} 沉浸解说</b><small>全音效 · 语音播报</small></button>
        </div>
        <div class="sc-nav-foot"><span class="sc-dot"></span> 本机实时保存 · 兼容旧存档</div>
      </aside>

      <div class="settings-body sc-main">
        <div class="sc-hero">
          <div class="sc-hero-text"><span class="kicker">PREFERENCES · 1.2</span><h4>系统设置</h4><p>所有选项即时生效并自动写入本机，随时可切换快捷方案或恢复单项。</p></div>
          <div class="sc-hero-side">
            <div class="sc-theme-switch" role="group" aria-label="设置界面主题">
              <button class="sc-theme-btn ${c.uiTheme !== 'dark' ? 'on' : ''}" data-action="settingsTheme" data-theme="light">${icon('star', 12)} 明亮</button>
              <button class="sc-theme-btn ${c.uiTheme === 'dark' ? 'on' : ''}" data-action="settingsTheme" data-theme="dark">${icon('settings', 12)} 深色</button>
            </div>
            <div class="sc-hero-bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
          </div>
        </div>

        <section class="sc-section" id="sc-gameplay">
          <div class="sc-sec-head">${icon('bolt', 15)}<div><strong>玩法与节奏</strong><small>存档策略与比赛推进速度</small></div><span class="sc-sec-tag">GAMEPLAY</span></div>
          ${row('autoSave', '自动存档', '每周比赛结束后自动写入「自动存档」槽位', 'set-featured')}
          ${row('fastLive', '快速直播', '加快实时比赛推进节奏（每步间隔缩短至 35%）')}
          <div class="sc-hint">${icon('info', 13)} 想一口气打完整个赛季？开启快速直播可显著缩短观赛等待，BP 与临场指挥仍完整保留。</div>
        </section>

        <section class="sc-section" id="sc-visual">
          <div class="sc-sec-head">${icon('dashboard', 15)}<div><strong>画面与动效</strong><small>界面过渡与现场转播特效</small></div><span class="sc-sec-tag">DISPLAY</span></div>
          ${row('reduceMotion', '精简动效', '关闭界面过渡动画，低配设备更流畅')}
          ${row('simplifyLiveFx', '简化现场动效', '关闭直播气势条动画与奖杯升起等现场特效')}
          <div class="sc-visual-preview"><span>转播画面预览</span><div class="sc-vp-bars"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div><small>深色演播室主题 · 官方峡谷地图</small></div>
        </section>

        <section class="sc-section" id="sc-audio">
          <div class="sc-sec-head">${icon('volume', 15)}<div><strong>音频与解说</strong><small>WebAudio 合成音效与浏览器本地语音解说</small></div><span class="sc-sec-tag">AUDIO</span></div>
          <div class="sc-audio-demo">
            <div class="sc-ad-info"><span class="kicker">LIVE AUDIO ENGINE</span><strong>比赛音效 &amp; 语音解说</strong><small>${ttsOk ? '一血 / 团战 / 大龙 / 五杀专属音效 · 语音合成就绪' : '当前浏览器不支持 speechSynthesis，建议使用 Chrome / Edge'}</small></div>
            <div class="sc-ad-actions"><button class="btn sm ghost" data-action="testSfx">${icon('volume', 13)} 试听音效</button><button class="btn sm ghost" data-action="testTts">${icon('mic', 13)} 试听解说</button></div>
          </div>
          ${row('sfxEnabled', '启用比赛音效', '一血、团战、推塔、大龙、远古龙、五杀与胜负各有专属合成音效')}
          ${slider('sfxVolume', '音效音量', '实时调节合成音效输出强度', c.sfxVolume, 0, 1, 0.05, pct(c.sfxVolume))}
          <div class="sc-subhead"><span>${icon('mic', 13)} TTS 语音解说</span><div class="set-head-btns"><button class="btn sm ghost" data-action="refreshVoices">${icon('refresh', 12)} 刷新声音</button></div></div>
          ${row('ttsEnabled', '启用语音解说', ttsOk ? '重点节点自动播报；上一条未读完会自动跳过普通播报，保证解说不落后比赛' : '当前浏览器不支持 speechSynthesis，建议用最新版 Chrome / Edge', '', !ttsOk)}
          <label class="set-row"><span class="set-copy"><strong>解说声音</strong><small>可选中文普通话、粤语、英语等；可用声音取决于你的系统和浏览器</small></span><span class="set-ctrl"><select data-setting="ttsVoiceURI" id="ttsVoiceSelect" ${!ttsOk ? 'disabled' : ''}>${ttsVoiceOptionsHTML(c.ttsVoiceURI)}</select></span></label>
          <div class="set-range-grid">
            ${slider('ttsRate', '语速', '解说播报速度', c.ttsRate, 0.8, 1.4, 0.02, `${Number(c.ttsRate).toFixed(2)}x`)}
            ${slider('ttsPitch', '音调', '声线高低', c.ttsPitch, 0.7, 1.3, 0.05, Number(c.ttsPitch).toFixed(2))}
            ${slider('ttsVolume', '解说音量', '语音输出强度', c.ttsVolume, 0, 1, 0.05, pct(c.ttsVolume))}
          </div>
        </section>

        <section class="sc-section" id="sc-voicepack">
          <div class="sc-sec-head">${icon('upload', 15)}<div><strong>自定义语音包</strong><small>导入你自己的解说录音</small></div><span class="sc-sec-tag">VOICE PACK</span></div>
          ${row('customVoiceEnabled', '优先播放自定义语音', '对应场景已上传音频时优先播放录音，不叠加 TTS')}
          ${slider('customVoiceVolume', '自定义语音音量', '录音播放强度', c.customVoiceVolume, 0, 1, 0.05, pct(c.customVoiceVolume))}
          <div id="voicePackSection">${voicePackSectionHTML()}</div>
        </section>

        <section class="sc-section" id="sc-data">
          <div class="sc-sec-head">${icon('save', 15)}<div><strong>存档维护</strong><small>本地槽位与数据安全</small></div><span class="sc-sec-tag">DATA</span></div>
          <div class="set-row"><span class="set-copy"><strong>清除浏览器存档</strong><small>仅清空本浏览器的自动存档与手动槽位，不影响已导出文件</small></span><span class="set-ctrl"><button class="btn sm danger-solid" data-action="clearSavesConfirm">${icon('trash', 13)} 清除存档</button></span></div>
          <p class="set-note">设置保存在本机浏览器 localStorage（与游戏存档独立），对旧存档完全兼容。浏览器首次播放声音前需要你点击页面一次（浏览器自动播放策略）。</p>
        </section>
      </div>
    </div>`;
    return shell({ kicker: 'SYSTEM CONFIGURATION', title: '游戏设置', body, bodyCls: 'settings-modal-body audio-settings-modal settings-console-modal', foot: `<span class="sc-foot-note">${icon('shield', 13)} 设置即时写入本机 · 无需重启</span><button class="btn primary" data-action="closeModal">${icon('check', 16)} 完成</button>` });
  }

  /* ------------------------------ 拳头平衡蓝贴（冠军削弱） ------------------------------ */
  function ensurePatchCrestMeta(S, p) {
    if (!p) return;
    if (!U.TEAM_INDEX[p.champId]) {
      let meta = null;
      (S.intlArchive || []).forEach((ev) => {
        (ev.teams || []).forEach((t) => { if (t.id === p.champId) meta = t; });
      });
      if (!meta && S.intlLive && S.intlLive.teams) meta = S.intlLive.teams.find((t) => t.id === p.champId) || null;
      U.TEAM_INDEX[p.champId] = Object.assign({
        id: p.champId, code: p.champCode, name: p.champName, en: p.champName, year: p.year,
        glyph: String(p.champCode || '?').charAt(0),
        colors: { primary: '#b8892e', secondary: '#1f2a44' }
      }, meta || {}, { year: (meta && meta.year) || p.year });
    }
  }

  function riotPatchBannerHtml(S, patch) {
    if (!patch) return '';
    const isMine = patch.champId === S.clubId || patch.targetIsUser;
    return `<div class="rp-patch-banner" data-action="openRiotPatch" data-id="${esc(patch.id)}" role="button" tabindex="0" title="点击查看拳头 ${esc(patch.patchNo)} 平衡蓝贴全文">
      <span class="rp-pb-ico">${icon('flame', 21)}</span>
      <div class="rp-pb-body">
        <strong>拳头平衡蓝贴 v${esc(patch.patchNo)} 已发布：${esc(patch.champName)} 喜提冠军定制削弱</strong>
        <span>${patch.nerfedChamps.length} 名招牌英雄 +「${esc(patch.styleLabel)}」体系被点名 · ${patch.effectiveYear > patch.issuedYear ? `${patch.effectiveYear} 赛季正式生效` : `持续 ${patch.weeksTotal} 周线性消退`}${isMine ? ' · <b class="neg">我方正是被削目标！</b>' : ''} · 点击查看蓝贴全文</span>
      </div>
      <span class="btn sm ghost">${icon('book', 14)} 蓝贴详情</span>
    </div>`;
  }

  function riotPatchModal(S, patchId) {
    const list = E.getBalancePatchList ? E.getBalancePatchList(S) : [];
    if (!list.length) return '';
    const p = E.getBalancePatchById(S, patchId);
    if (!p) return '';
    registerTeamsWithIntl(S, null);
    ensurePatchCrestMeta(S, p);

    const isCurrent = !!(S.balancePatch && S.balancePatch.id === p.id);
    const active = E.isBalancePatchActive(S, p);
    const ratio = active ? Math.max(0, Math.min(1, p.weeksLeft / p.weeksTotal)) : 0;
    const isMine = p.champId === S.clubId || (!!(S.balancePatch && S.balancePatch.id === p.id) && isMineTarget(p, S));

    function isMineTarget(patchObj, st) {
      return patchObj.champId === st.clubId || (E.getPatchImpactForTeam && E.getPatchImpactForTeam(st, st.clubId) && E.getPatchImpactForTeam(st, st.clubId).isTarget);
    }

    const fullBase = p.baseNerf != null ? p.baseNerf : (p.honorType === 'worlds' ? 1.8 : (p.honorType === 'firststand' ? 1.4 : 1.6));
    const curBase = fullBase * ratio;
    const curStyle = p.teamStyle !== 'balanced' ? 1.0 * ratio : 0;

    // 若看的是当前补丁，同时给出我方当前阵容/战术下的精确受影响数值
    let myImp = null;
    if (isCurrent && E.getPatchImpactForTeam) myImp = E.getPatchImpactForTeam(S, S.clubId);

    const statusPill = active
      ? `<span class="pill loss">${icon('flame', 12)} 正式服生效中 · 剩余 ${p.weeksLeft}/${p.weeksTotal} 周（当前强度 ${Math.round(ratio * 100)}%）</span>`
      : (p.weeksLeft > 0 && (S.year || 0) < (p.effectiveYear || p.year)
        ? `<span class="pill gold">${icon('clock', 12)} 休赛期蓄力中 · ${p.effectiveYear} 赛季第 1 周满威力生效（持续 ${p.weeksTotal} 周）</span>`
        : `<span class="pill subtle">${icon('check', 12)} 历史蓝贴 · 版本影响已消化完毕</span>`);

    const histBtns = list.map((it) => `<button class="rp-h-chip ${it.id === p.id ? 'active' : ''}" data-action="openRiotPatch" data-id="${esc(it.id)}" title="${esc(it.year + ' ' + it.eventName)} 冠军：${esc(it.champName)}">
      <b>v${esc(it.patchNo)}</b><span>${esc(it.champName)}</span>${it.weeksLeft > 0 && S.balancePatch && it.id === S.balancePatch.id ? '<i class="rp-live-dot"></i>' : ''}
    </button>`).join('');

    const champsHtml = (p.nerfedChamps || []).map((n) => `<div class="rp-champ-card">
      <div class="rp-cc-head">
        ${roleBadge(n.role, { short: true })}
        <strong class="rp-cc-name">${esc(n.name)}</strong>
        <span class="rp-cc-nerf">NERF</span>
      </div>
      <div class="rp-cc-owner">冠军使用者：<b>${esc(n.playerName || '冠军成员')}</b> · ${esc((D.ROLE_META[n.role] || {}).name || n.role)}位</div>
      <ul class="rp-cc-changes">${(n.changes || []).map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
      <p class="rp-cc-note">“${esc(n.note || '职业赛场表现过于强势。')}”</p>
    </div>`).join('');

    const impactHtml = isCurrent ? (active ? `
      <div class="rp-num-grid">
        <div class="rp-ng-item"><small>冠军研究针对（仅被削冠军）</small><b>−${curBase.toFixed(2)}</b><span>夺冠队额外承受的全位置惩罚</span></div>
        <div class="rp-ng-item"><small>夺冠体系针对（仅被削冠军）</small><b>−${curStyle.toFixed(2)}</b><span>${p.teamStyle !== 'balanced' ? `沿用夺冠风格时生效，换战术可免` : '夺冠风格为均衡，无额外体系针对'}</span></div>
        <div class="rp-ng-item"><small>被削英雄本体削弱（全局生效）</small><b>−0 ~ 3.60</b><span>按被削英雄在各队英雄池内排位权重计算</span></div>
      </div>
      ${myImp && myImp.isTarget ? `<div class="rp-self-alert">${icon('alert', 16)}<div><b>我方为被削主角：</b>当前战术下我方平均三阶段实战分 <b>−${myImp.avgDrop.toFixed(2)}</b>（其中英雄池本体削弱 −${myImp.champAvgDrop.toFixed(2)}）${curStyle > 0 ? `；换用非「${esc(p.styleLabel)}」风格可降至约 −${(myImp.avgDrop - myImp.styleDrop).toFixed(2)}` : ''}。赛前预测与实际比赛模拟均已同步兑现。</div></div>`
        : (myImp && myImp.avgDrop > 0.005 ? `<div class="rp-self-ok">${icon('info', 16)}<div><b>我方非被削主角，但有轻度版本波及：</b>我方部分选手英雄池命中了 ${myImp.champHitCount} 个被削英雄，当前平均三阶段实战分 <b>−${myImp.avgDrop.toFixed(2)}</b>（被削冠军对手则承受 −${fullBase.toFixed(2)}~−4.5 的更重针对）。BP 阶段减少选用这些被削英雄即可规避大部分影响。</div></div>`
          : `<div class="rp-self-ok">${icon('shield', 16)}<div><b>我方完全安全：</b>我方首发五人英雄池未命中本版本被削英雄，不受实战削弱；${esc(p.champName)} 正吃重针对，联赛交锋正是抢分良机！</div></div>`)}
      ` : `<div class="rp-self-ok">${icon('info', 15)}<div>补丁已发布但尚未进入生效窗口：休赛期不消耗影响周期，进入 <b>${p.effectiveYear} 赛季</b>后自动以满威力生效并按周消退。</div></div>`)
      : `<div class="rp-self-ok">${icon('book', 15)}<div>本蓝贴已归档（满威力参考：被削英雄全局池削弱最高 −3.6/位置${p.teamStyle !== 'balanced' ? ` + 被削冠军专属研究针对 −${fullBase.toFixed(1)} 与体系针对 −1.0` : ''}，随联赛周数线性消退）。最新生效补丁请查看列表中带圆点标记的蓝贴。</div></div>`;

    const bootcampBtn = (isCurrent && isMine && p.weeksLeft > 0)
      ? (p.bootcampUsed
        ? `<button class="btn ghost" disabled>${icon('check', 15)} 版本特训已完成</button>`
        : `<button class="btn riot-bootcamp" data-action="patchBootcamp" data-id="${esc(p.id)}" title="花费 ${E.PATCH_BOOTCAMP_COST || 250} 万资金：剩余影响周期立即缩短至当前的 45%，全队士气 +3（每份蓝贴限用一次）">${icon('bolt', 15)} 版本适应特训（${E.PATCH_BOOTCAMP_COST || 250} 万）</button>`)
      : '';

    const body = `<div class="rp-doc">
      <div class="rp-doc-topbar">
        <span class="rp-brand">${icon('shield', 15)} 拳头游戏 · 召唤师峡谷平衡团队</span>
        <span class="rp-ver-tag">版本 ${esc(p.patchNo)}</span>
      </div>
      <div class="rp-hist-bar"><span class="rp-hist-label">蓝贴档案：</span><div class="rp-hist-list">${histBtns}</div></div>
      <div class="rp-doc-hero">
        <div class="rp-dh-main">
          ${crest(p.champId, 60)}
          <div>
            <span class="kicker">${esc(p.eventName && String(p.eventName).indexOf(String(p.year)) === 0 ? p.eventName : p.year + ' ' + p.eventName)} 冠军定制平衡公告 · v${esc(p.patchNo)}</span>
            <h3>《谁夺冠就削谁：${esc(p.champName)}》</h3>
            <p>发布年份：${p.issuedYear} 年 · 决赛 ${esc(p.finalsScore || '—')} 胜 ${esc(p.runnerUpName || '—')}${p.fmvp ? ' · FMVP ' + esc(p.fmvp.name) : ''}</p>
          </div>
        </div>
        <div class="rp-dh-pills">
          ${statusPill}
          <span class="pill ${isMine ? 'gold' : 'subtle'}">${isMine ? '我方俱乐部 · 被削主角' : (isCurrent ? '对手 / 友军情报' : '历史档案')}</span>
        </div>
      </div>

      <div class="rp-box rp-notes-box">
        <div class="pd-box-head"><span>设计师致召唤师的一封信</span><small>${esc(p.disclaimer || '游戏内趣味平衡机制（非官方历史补丁数值）')}</small></div>
        <div class="rp-analysis">${(p.analysis || []).map((t) => `<p>${esc(t)}</p>`).join('')}</div>
      </div>

      <div class="pd-box-head" style="margin:14px 0 8px"><span>冠军招牌英雄削弱明细（共 ${p.nerfedChamps.length} 名英雄）</span><small>英雄本体全服削弱 · 冠军池核心命中吃重刀</small></div>
      <div class="rp-champ-grid">${champsHtml}</div>

      <div class="rp-box" style="margin-top:14px">
        <div class="pd-box-head"><span>战术体系调整与当前实战影响</span><small>被针对风格：${esc(p.styleLabel)}（夺冠时主战术）</small></div>
        <p class="rp-style-desc">${icon('info', 14)}<span><b>双层削弱机制：</b>① <b>英雄本体削弱（全局）</b>：上述 5 名被削英雄在版本期间对所有队伍同步变弱，BP 优先级与实际选出收益均下调；任何选手英雄池越靠前含有它们，对应位置实战评分扣得越多。② <b>冠军专属针对</b>：仅被削冠军 ${esc(p.champName)} 额外承受「冠军研究针对」，继续使用「<b>${esc(p.styleLabel)}</b>」体系时再吃体系针对。<b>应对方式</b>：前往「训练与战术」切换战术风格、调整首发/英雄池避开被削英雄，或在下方进行版本适应特训。</span></p>
        ${impactHtml}
      </div>
    </div>`;

    return shell({
      headCls: 'riot-patch-head',
      kicker: 'RIOT GAMES · BALANCE HOTFIX',
      title: `拳头平衡蓝贴 · v${p.patchNo}`,
      body,
      bodyCls: 'riot-patch-body',
      foot: `<span class="foot-hint">${icon('info', 14)} 共收录 ${list.length} 份冠军蓝贴 · ${esc(p.disclaimer || '趣味模拟机制')}</span>
        ${bootcampBtn}
        <button class="btn primary" data-action="closeModal">${icon('check', 15)} ${isMine ? '了解，开始适应版本' : '收到，感谢设计师'}</button>`
    });
  }

  /* ------------------------------ v1.2 大版本更新公告 ------------------------------ */
  function patchNotesSwitcher(active) {
    const vers = [
      ['120', '1.2', 'openPatchNotes'],
      ['121', '1.2.1', 'openPatch121Notes'],
      ['122', '1.2.2', 'openPatch122Notes'],
      ['123', '1.2.3', 'openPatch123Notes'],
      ['124', '1.2.4', 'openPatch124Notes'],
      ['125', '1.2.5', 'openPatch125Notes']
    ];
    return `<div class="pn-version-switch"><span>历届版本</span>${vers.map(([k, label, action]) =>
      `<button class="pn-ver-chip ${active === k ? 'active' : ''}" data-action="${action}">${label}</button>`).join('')}</div>`;
  }

  function patchNotesModal() {
    const notes = [
      {
        en: 'BROADCAST STUDIO', icon: 'flame', tag: '直播重制',
        title: '深色演播室级赛事转播',
        desc: '直播弹窗整体统一为深色转播台视觉：记分牌、气势条、官方峡谷地图、实时战报、临场指挥、赛后单局战报与采访条浑然一体；1366×768 首屏完整呈现战场与战报，地图按正方形自适应。',
        bullets: ['BP 对位面板移至战场之后并可折叠，逐位置真实计算对位研判', '切换阶段自动复位滚动，临场指挥出现时自动滚入可视区', 'Data Dragon 16.24.1 官方英雄头像与 map11 战术地图 v2']
      },
      {
        en: 'FRESH DRAFT EVERY GAME', icon: 'shield', tag: '博弈升级',
        title: 'BO3 / BO5 每局独立 BP',
        desc: '不再把一次禁选沿用到多局：每一局开赛前都会重新进入 6 手禁用 + 10 手蛇形选角，玩家锁定的阵容真正写回该局模拟并续算后续对局。',
        bullets: ['系列赛已登场英雄降权，AI 与「推荐选角」自动换阵', '舞台展示上局阵容参考条与「系列赛已用 N 英雄」', '已用英雄在选角池中以虚线边框标出，可随时强制再选']
      },
      {
        en: 'FRANCHISE COURT', icon: 'star', tag: '开局仪式',
        title: '「战队殿堂」取代俱乐部卡片网格',
        desc: '选队从平铺列表升级为俱乐部档案舞台 + 徽章轨道：队色径向光晕、巨型队徽水印、座右铭、conic 战力环与联赛排名、四格档案数据一屏呈现。',
        bullets: ['下方徽章轨道横向滚动、点击切换并自动居中', '支持左右箭头按钮与键盘 ← / → 循环切换', '城市名中文化，俱乐部档案入口随时查看']
      },
      {
        en: 'CAREER HONORS', icon: 'medal', tag: '史实校准',
        title: '真实生涯荣誉墙修复',
        desc: '修复同年多赛段冠军被去重吞并、默认开局防剧透截断 2026 冠军、合并文本未拆分与 FMVP 重复展示等历史遗留问题。',
        bullets: ['Bin / Xun / knight 等选手档案完整展示至 2026 真实冠军', '同年春/夏、第一/第二赛段冠军逐条独立呈现', '荣誉室「LPL 历届冠军墙」仍按开局年份防剧透']
      },
      {
        en: 'SYSTEM CONSOLE', icon: 'settings', tag: '界面体验',
        title: '游戏化系统设置指挥台',
        desc: '设置从表单列表重构为双栏控制台：5 个分类导航、3 套快捷方案、游戏拨动开关与实时读数滑块；默认明亮浅色主题，一键切换深色演播室主题并持久化。',
        bullets: ['均衡推荐 / 流畅省电 / 沉浸解说，一键切换整组参数', '原有 14 项设置与 11 个自定义语音槽位全部保留', '独立作用域样式，不影响其它页面与弹窗']
      }
    ];
    const cards = notes.map((n, i) => `<article class="pn-card">
      <div class="pn-card-top">
        <span class="pn-icon">${icon(n.icon, 18)}</span>
        <span class="pn-en">${n.en}</span>
        <span class="pn-badge">${n.tag}</span>
      </div>
      <h4><em>${String(i + 1).padStart(2, '0')}</em> ${n.title}</h4>
      <p>${n.desc}</p>
      <ul>${n.bullets.map((b) => `<li>${icon('check', 12)}<span>${b}</span></li>`).join('')}</ul>
    </article>`).join('');
    const body = `<div class="pn-body">
      ${patchNotesSwitcher('120')}
      <div class="pn-hero">
        <div class="pn-hero-copy">
          <span class="kicker">VERSION 1.2 · MAJOR UPDATE</span>
          <h3>峡谷操盘手 <b>v1.2</b>「临场与荣耀」</h3>
          <p>从选队殿堂到每局独立 BP，从演播室直播到真实生涯荣誉墙——这一版把「执掌一支战队」的每一步都做得更有仪式感，也经得起推敲。</p>
          <div class="pn-hero-tags"><span>${icon('bolt', 12)} 每局重新 BP</span><span>${icon('flame', 12)} 演播室转播</span><span>${icon('medal', 12)} 真实冠军墙</span><span>${icon('settings', 12)} 明亮 / 深色设置</span></div>
        </div>
        <div class="pn-version-seal"><span>RELEASE</span><strong>1.2</strong><small>2026 SEASON</small></div>
      </div>
      <div class="pn-grid">${cards}</div>
      <div class="pn-core">
        <div class="pn-core-head">${icon('shield', 15)}<strong>v1.2 核心体系（延续并强化）</strong></div>
        <div class="pn-core-items">
          <span>现场气势 · 主场声浪 · 0-2 背水一战</span>
          <span>每 BO5 限 1 次战术暂停与局间换人</span>
          <span>赛后采访三选一与舆论回访</span>
          <span>商务谈判 · 社媒运营 · 选手诉求</span>
          <span>LPL 史册与拳头冠军定制削弱蓝贴</span>
          <span>Rust WASM 原生引擎与实战推演实验室</span>
        </div>
      </div>
      <div class="pn-foot">
        <p>${icon('save', 13)} <b>存档兼容：</b>v1.2 完全兼容 1.1.x 存档（version: 4 合并式迁移），旧语音包缺键自动回退 TTS；纯静态零构建，双击 index.html 或在线页面均可运行。</p>
      </div>
    </div>`;
    return shell({ kicker: 'PATCH NOTES · V1.2', title: '1.2 大版本更新公告', body, bodyCls: 'patch-notes-body', foot: `<button class="btn primary" data-action="closeModal">${icon('check', 16)} 进入新版本</button>` });
  }

  /* ------------------------------ v1.2.1 青训重制公告 ------------------------------ */
  function patchNotes121Modal() {
    const notes = [
      {
        en: 'ACADEMY COMMAND', icon: 'star', tag: '基地重制',
        title: '青训基地指挥台',
        desc: '「青训体系」从台账表格重构为基地指挥台：基地徽章、建设进度、实时简报与四阶段流水线一屏总览，当前该做哪一步一目了然。',
        bullets: ['上周全队成长、教学赛战绩、可晋升人数实时呈现', '基地建设路线与综合培养效能、周支出、晋升门槛同屏对照', '配置中心新增「特训方案」并保留全部原有教练 / 方向 / 投入 / 球探设置']
      },
      {
        en: 'TRAINING PROGRAMS', icon: 'bolt', tag: '玩法升级',
        title: '三种重点特训方案',
        desc: '重点特训不再只是单一加练按钮，可按苗子特点选择课表，在能力、比赛经验与潜力上限之间做经营取舍。',
        bullets: ['一对一加练（70 万）：沿用原数值，最快拉高主属性', '梯队实战模拟（90 万）：额外 +1 场梯队赛经验与士气，团战 / 运营加成', '数据复盘课（80 万）：强化大局观与稳定性，每名选手最多拔高 2 点潜力']
      },
      {
        en: 'VISIBLE GROWTH', icon: 'shield', tag: '成长可见',
        title: '球探评级与成长轨迹',
        desc: '试训苗子新增 S/A/B/C 潜力评级、培养方向契合度与四维属性速览；梯队花名册展示阶段徽章、上周成长与兑现进度。',
        bullets: ['梯队教学赛保留最近 8 场战绩与胜率，不再只留最后一场', '可晋升苗子单独高亮，附最近成长轨迹与查看档案入口', '晋升记录新增「青训出身」荣誉标记']
      },
      {
        en: 'PROMOTION CEREMONY', icon: 'medal', tag: '晋升仪式',
        title: '新秀晋升仪式',
        desc: '晋升一队从普通确认框升级为晋升仪式：队色舞台、选手定妆照、能力 / 潜力 / 梯队赛 / 新秀合同与成长轨迹集中呈现。',
        bullets: ['转正签约费、新秀年薪与名单容量在仪式上直接核对', '完整保留原有晋升逻辑、3 年新秀合同与成就统计', '文档与玩法说明同步更新至 1.2.1 口径']
      }
    ];
    const cards = notes.map((n, i) => `<article class="pn-card">
      <div class="pn-card-top">
        <span class="pn-icon">${icon(n.icon, 18)}</span>
        <span class="pn-en">${n.en}</span>
        <span class="pn-badge">${n.tag}</span>
      </div>
      <h4><em>${String(i + 1).padStart(2, '0')}</em> ${n.title}</h4>
      <p>${n.desc}</p>
      <ul>${n.bullets.map((b) => `<li>${icon('check', 12)}<span>${b}</span></li>`).join('')}</ul>
    </article>`).join('');
    const body = `<div class="pn-body">
      ${patchNotesSwitcher('121')}
      <div class="pn-hero">
        <div class="pn-hero-copy">
          <span class="kicker">VERSION 1.2.1 · ACADEMY REBUILD</span>
          <h3>峡谷操盘手 <b>v1.2.1</b>「星火计划」</h3>
          <p>青训不该是一张等待数字自己涨起来的表格。这一版把梯队经营变成看得见、选得动、有仪式感的造星流水线——从球探试训到新秀晋升，每一步都握在你手里。</p>
          <div class="pn-hero-tags"><span>${icon('star', 12)} 基地指挥台</span><span>${icon('bolt', 12)} 三种特训方案</span><span>${icon('shield', 12)} 成长轨迹与战绩</span><span>${icon('medal', 12)} 晋升仪式</span></div>
        </div>
        <div class="pn-version-seal"><span>RELEASE</span><strong>1.2.1</strong><small>ACADEMY</small></div>
      </div>
      <div class="pn-grid">${cards}</div>
      <div class="pn-core">
        <div class="pn-core-head">${icon('shield', 15)}<strong>v1.2.1 保留与兼容</strong></div>
        <div class="pn-core-items">
          <span>旧存档自动补齐新字段，无需清档</span>
          <span>默认「一对一加练」与旧版特训数值完全一致</span>
          <span>全部原有操作入口、改名与晋升 / 毕业规则不变</span>
          <span>v1.2 演播室直播、每局独立 BP、战队殿堂与设置控制台继续生效</span>
        </div>
      </div>
      <div class="pn-foot">
        <p>${icon('save', 13)} <b>存档兼容：</b>v1.2.1 沿用 version: 4 合并式迁移，在读取存档时补齐特训方案、教学赛战绩与成长简报默认值；纯静态零构建，双击 index.html 或在线页面均可运行。</p>
      </div>
    </div>`;
    return shell({ kicker: 'PATCH NOTES · V1.2.1', title: '1.2.1 青训重制更新说明', body, bodyCls: 'patch-notes-body', foot: `<button class="btn primary" data-action="closeModal">${icon('check', 16)} 前往青训基地</button>` });
  }

  /* ------------------------------ 1.2.2 LDL 分部阵容指派 ------------------------------ */
  function ldlLineupModal(S, role) {
    const info = E.getAcademyInfo(S);
    const ldl = info.ldl;
    if (!D.ROLES.includes(role)) return '';
    const squad = (S.youthSquad || []).slice().sort((a, b) => (a.role === role ? -1 : 0) - (b.role === role ? -1 : 0) || b.ovr - a.ovr);
    const rows = squad.map((p) => {
      const current = ldl.lineup[role] === p.id;
      const elsewhere = Object.keys(ldl.lineup).find((r) => r !== role && ldl.lineup[r] === p.id);
      return `<div class="ldl-pick ${current ? 'on' : ''} ${p.role === role ? 'fit' : ''}" style="--rc:${D.ROLE_META[p.role].color}">
        ${avatar(p, 40)}
        <div class="ldl-pick-info"><strong>${esc(p.name)}</strong><small>${D.ROLE_META[p.role].name} · ${p.age} 岁 · 能力 <b>${p.ovr}</b> / 潜力 <b class="gold-text">${p.potential}</b> · ${esc((D.TRAITS[p.trait] || D.TRAITS.none).name)}</small></div>
        ${elsewhere ? `<span class="pill subtle">原 ${esc(D.ROLE_META[elsewhere].name)}</span>` : ''}
        ${p.role === role ? `<span class="pill win">对口</span>` : ''}
        <button class="btn sm ${current ? 'ghost' : 'primary'}" data-action="setLdlLineup" data-role="${role}" data-pid="${p.id}" data-close="1" ${current ? 'disabled' : ''}>${current ? '已出场' : '指派'}</button>
      </div>`;
    }).join('');
    const body = `<div class="ldl-pick-wrap">
      <div class="ldl-pick-head">${icon('roster', 16)} <strong>指派 LDL 分部 ${esc(D.ROLE_META[role].name)}</strong><small>从青训梯队中选择首发；若选手已在其他位置，将自动从原位置移出。</small></div>
      <div class="ldl-pick-list">${rows || `<div class="empty-inline">${icon('star', 16)} 梯队还没有选手，请先发起球探招募并签约苗子。</div>`}</div>
    </div>`;
    return shell({
      kicker: 'LDL ACADEMY DIVISION', title: `LDL 分部 · ${esc(D.ROLE_META[role].name)}首发`, body, bodyCls: 'ldl-pick-body',
      foot: `<button class="btn ghost" data-action="setLdlLineup" data-role="${role}" data-pid="" data-close="1">清空该位置</button><button class="btn primary" data-action="closeModal">${icon('check', 15)} 完成</button>`
    });
  }

  /* ------------------------------ 1.2.2 LDL 分部积分榜 ------------------------------ */
  function ldlStandingsModal(S) {
    const info = E.getAcademyInfo(S);
    const ldl = info.ldl;
    const rows = ldl.standings.map((t, i) => `<tr class="${t.isUser ? 'ldl-user-row' : ''}">
      <td class="num"><b>${i + 1}</b></td>
      <td><b>${esc(t.name)}</b>${t.isUser ? ` <span class="ya-alumni">我方青训</span>` : ''}</td>
      <td class="num">${t.w}</td>
      <td class="num">${t.l}</td>
      <td class="num">${t.gw} : ${t.gl}</td>
      <td class="num"><b>${t.pts}</b></td>
    </tr>`).join('');
    const hist = (ldl.history || []).slice().reverse().map((h) => `<span class="ldl-hist-chip ${h.champion ? 'champ' : ''}">S${h.season} 第 ${h.rank} 名 · ${h.w}胜${h.l}负${h.champion ? ' · 冠军' : ''}</span>`).join('');
    const last = ldl.results.slice(0, 6).map((r) => `<span class="ldl-res ${r.win ? 'win' : 'loss'}" title="我方均分 ${r.ourOvr} vs ${r.oppOvr}"><b>R${r.round}</b><em>${esc(r.score)}</em><small>${r.win ? '胜' : '负'} ${esc(r.opponentName)}</small></span>`).join('');
    const body = `<div class="ldl-standings">
      <div class="ldl-st-head">${icon('standings', 16)} <strong>${esc(ldl.ownName)} · LDL 双循环积分榜</strong><span>第 ${ldl.round} / ${ldl.totalRounds} 轮 · 胜 3 分，每胜一小局 +1 分</span></div>
      <div class="table-wrap"><table class="data-table ldl-table">
        <thead><tr><th>排名</th><th>队伍</th><th>胜</th><th>负</th><th>小局</th><th>积分</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
      ${last ? `<div class="ldl-results">${last}</div>` : ''}
      ${hist ? `<div class="ldl-hist"><span class="al-label">历季战绩</span><div>${hist}</div></div>` : ''}
      <p class="modal-note">${icon('info', 14)} LDL 分部独立于一队主线联赛：接手 LPL 俱乐部后，青训苗子仍可在 LDL 打满整个赛季；每周比赛日自动结算一轮，首发苗子获得额外比赛经验、成长与士气，赛季前三名提升俱乐部声望与董事会信心。</p>
    </div>`;
    return shell({
      kicker: 'LDL ACADEMY DIVISION', title: 'LDL 分部积分榜', body, bodyCls: 'ldl-standings-body',
      foot: `<button class="btn primary" data-action="closeModal">${icon('check', 15)} 关闭</button>`
    });
  }

  /* ------------------------------ v1.2.2 LDL 分部公告 ------------------------------ */
  function patchNotes122Modal() {
    const notes = [
      {
        en: 'LDL ACADEMY DIVISION', icon: 'standings', tag: '新增分部',
        title: '青训正式组建 LDL 分部',
        desc: '青训梯队不再只打内部教学赛：升级至「城市青训基地」并签下 5 名苗子后，即可组建 LDL 分部，与 11 支 LDL 队伍打完整 22 轮双循环（BO3）。',
        bullets: ['独立于一队主线联赛，接手 LPL 豪门也能让青训打满 LDL 赛季', '11 支 LDL 对手按开局年份动态生成实力与名单', '每周比赛日自动结算一轮，主客场与赛程真实轮转']
      },
      {
        en: 'FIVE-MAN LINEUP', icon: 'roster', tag: '阵容编排',
        title: '五位置首发与一键最佳阵容',
        desc: '按上单 / 打野 / 中单 / 射手 / 辅助五个位置从青训梯队指派 LDL 首发，系统自动校对位置与能力；也可一键排出当前最强五人。',
        bullets: ['点击位置槽位即可从全部苗子中挑选，对口位置优先高亮', '把已在其他位置的苗子指派到新位置会自动腾出原槽位', '首发满 5 人即自动参赛，未满时保留赛程不判负']
      },
      {
        en: 'WEEKLY TABLE', icon: 'shield', tag: '积分与战报',
        title: '逐周积分榜与赛果战报',
        desc: '12 队积分榜随轮次真实推进：胜 3 分、每胜一小局再 +1 分；青训基地与积分榜弹窗同步显示排名、战绩、下一轮对手与最近战报。',
        bullets: ['其余 5 场 LDL 对局同轮结算，积分榜与赛程完全同源', '基地「梯队教学赛战绩」自动纳入 LDL 正式赛果', '历季排名与冠亚军记录沉淀在积分榜弹窗']
      },
      {
        en: 'DEVELOPMENT LOOP', icon: 'medal', tag: '成长闭环',
        title: '比赛反哺成长与声望奖励',
        desc: 'LDL 首发苗子每周获得额外比赛经验、属性成长与士气，梯队赛场次与成长轨迹同步更新；赛季前三名还会提升俱乐部粉丝基础与董事会信心。',
        bullets: ['胜场额外成长加成，青训新星兑现天赋更快', '梯队赛经验与 devLog 记录每轮 LDL 表现', '赛季夺冠计入 LDL 分部冠军数并触发新闻播报']
      }
    ];
    const cards = notes.map((n, i) => `<article class="pn-card">
      <div class="pn-card-top"><span class="pn-icon">${icon(n.icon, 18)}</span><span class="pn-en">${n.en}</span><span class="pn-badge">${n.tag}</span></div>
      <h4><em>${String(i + 1).padStart(2, '0')}</em> ${n.title}</h4>
      <p>${n.desc}</p>
      <ul>${n.bullets.map((b) => `<li>${icon('check', 12)}<span>${b}</span></li>`).join('')}</ul>
    </article>`).join('');
    const body = `<div class="pn-body">
      ${patchNotesSwitcher('122')}
      <div class="pn-hero">
        <div class="pn-hero-copy">
          <span class="kicker">VERSION 1.2.2 · LDL ACADEMY DIVISION</span>
          <h3>峡谷操盘手 <b>v1.2.2</b>「青训出海」</h3>
          <p>青训苗子终于有了属于自己的正式赛场。组建 LDL 分部、排出五人首发，和 11 支发展联赛队伍真刀真枪打满一个赛季——让每一名新星都在积分榜与聚光灯下成长。</p>
          <div class="pn-hero-tags"><span>${icon('standings', 12)} 22 轮双循环</span><span>${icon('roster', 12)} 五人首发</span><span>${icon('shield', 12)} 逐周积分榜</span><span>${icon('medal', 12)} 成长反哺</span></div>
        </div>
        <div class="pn-version-seal"><span>RELEASE</span><strong>1.2.2</strong><small>LDL DIV</small></div>
      </div>
      <div class="pn-grid">${cards}</div>
      <div class="pn-core">
        <div class="pn-core-head">${icon('shield', 15)}<strong>存档与玩法兼容</strong></div>
        <div class="pn-core-items">
          <span>旧存档自动补齐 LDL 分部默认状态，无需清档</span>
          <span>未组建分部时完全沿用 1.2.1 教学赛与全部操作</span>
          <span>v1.2.2 与一队主线赛程、转会、季后赛与国际赛互不干扰</span>
          <span>1.2 演播室直播、每局独立 BP 与基地指挥台继续生效</span>
        </div>
      </div>
      <div class="pn-foot"><p>${icon('save', 13)} <b>存档兼容：</b>v1.2.2 沿用 version: 4 合并式迁移，读取存档时自动生成当季 LDL 赛程与积分榜；纯静态零构建，双击 index.html 或在线页面均可运行。</p></div>
    </div>`;
    return shell({ kicker: 'PATCH NOTES · V1.2.2', title: '1.2.2 青训 LDL 分部更新说明', body, bodyCls: 'patch-notes-body', foot: `<button class="btn primary" data-action="closeModal">${icon('check', 16)} 前往 LDL 分部</button>` });
  }

  /* ------------------------------ 1.2.3 LDL 新秀舞台 · 赛季颁奖礼 ------------------------------ */
  function ldlSeasonFinaleModal(S, honor) {
    const info = E.getAcademyInfo(S);
    const h = honor || ((info.ldl.honors || [])[info.ldl.honors.length - 1] || null);
    if (!h) return shell({ kicker: 'LDL AWARDS', title: 'LDL 赛季颁奖礼', body: '<div class="empty-inline">暂无赛季结算记录。</div>', foot: `<button class="btn primary" data-action="closeModal">${icon('check', 15)} 关闭</button>` });
    const medal = h.rank === 1 ? '冠军' : h.rank <= 3 ? '季军区' : '完赛';
    const mvp = h.mvp || null;
    const bestFive = (h.bestFive || []).map((p, idx) => `<div class="ldl-award-five" style="--rc:${D.ROLE_META[p.role].color}">
      <span>${D.ROLE_META[p.role].name}</span><strong>${esc(p.name)}</strong><small>场均 ${p.avg}</small>
    </div>`).join('');
    const highlights = (h.highlights || []).slice(0, 4).map((x) => `<li>${icon('play', 12)}<span>${esc(x.text)}</span></li>`).join('');
    const body = `<div class="ldl-finale">
      <div class="ldl-finale-hero ${h.champion ? 'champ' : ''}">
        <div class="ldl-finale-seal"><span>LDL</span><strong>${h.champion ? '冠军' : 'S' + h.season}</strong><small>${esc(medal)}</small></div>
        <div class="ldl-finale-copy">
          <span class="kicker">LDL NEWCOMER STAGE · SEASON ${h.season} AWARDS</span>
          <h3>${esc(info.ldl.ownName)} · 第 ${h.season} 赛季颁奖礼</h3>
          <p>双循环 22 轮战罢，青训分部最终排名 <b>第 ${h.rank} / ${info.ldl.teams}</b>，战绩 <b>${h.w} 胜 ${h.l} 负</b>${h.champion ? '，捧起 LDL 冠军奖杯！' : h.rank <= 3 ? '，站上领奖台并为俱乐部带来声望与信心。' : '，新秀们在真刀真枪的联赛里完成了成长。'}</p>
          <div class="ldl-finale-tags"><span>${icon('play', 12)} 直播 ${h.liveCount || 0} 场</span><span>${icon('medal', 12)} 历史冠军 ${info.ldl.champion} 次</span><span>${icon('standings', 12)} 第 ${h.rank} 名</span></div>
        </div>
      </div>
      <div class="ldl-finale-grid">
        <div class="ldl-mvp-card">
          <span class="kicker">SEASON ROOKIE MVP</span>
          ${mvp ? `<div class="ldl-mvp-main">${icon('star', 22)}<div><strong>${esc(mvp.name)}</strong><small>${esc(D.ROLE_META[mvp.role].name)} · 场均评分 ${mvp.avg}</small></div></div><p>本赛季 LDL 分部表现最稳定的新秀，评分与关键局发挥领跑全队。</p>`
            : `<p>本赛季暂无可用评分记录。</p>`}
        </div>
        <div class="ldl-five-card"><span class="kicker">SEASON BEST FIVE</span><div class="ldl-five-grid">${bestFive || '<div class="empty-inline">暂无最佳阵容</div>'}</div></div>
      </div>
      ${highlights ? `<div class="ldl-finale-hl"><span class="kicker">新秀高光时刻</span><ul>${highlights}</ul></div>` : ''}
    </div>`;
    return shell({ kicker: 'LDL SEASON AWARDS · v1.2.3', title: `第 ${h.season} 赛季 LDL 颁奖礼`, body, bodyCls: 'ldl-finale-body', foot: `<button class="btn primary" data-action="closeModal">${icon('check', 16)} 收下荣誉</button>` });
  }

  /* ------------------------------ 1.2.3 LDL 荣誉档案 ------------------------------ */
  function ldlHonorsModal(S) {
    const info = E.getAcademyInfo(S);
    const ho = info.ldl.honors;
    const rev = info.ldl.review || {};
    const rows = ho.honors.map((h) => `<tr class="${h.champion ? 'ldl-honor-champ' : ''}">
      <td class="num"><b>S${h.season}</b></td>
      <td><b>第 ${h.rank} 名</b>${h.champion ? ' <span class="pill gold">冠军</span>' : h.rank <= 3 ? ' <span class="pill win">领奖台</span>' : ''}</td>
      <td class="num">${h.w} 胜 ${h.l} 负</td>
      <td>${h.mvp ? `<b>${esc(h.mvp.name)}</b> <small>${esc(D.ROLE_META[h.mvp.role].name)} · ${h.mvp.avg}</small>` : '—'}</td>
      <td class="num">${h.liveCount || 0} 场</td>
      <td><button class="btn ghost xs" data-action="openLdlFinale" data-season="${h.season}">回看</button></td>
    </tr>`).join('');
    const body = `<div class="ldl-honors">
      <div class="ldl-honor-tiles">
        <div><span>LDL 冠军</span><b class="gold-text">${ho.champion}</b><small>次</small></div>
        <div><span>完赛赛季</span><b>${ho.seasons}</b><small>季</small></div>
        <div><span>历史最佳名次</span><b>${ho.bestRank ? '第 ' + ho.bestRank : '—'}</b><small>名</small></div>
        <div><span>新秀直播</span><b>${ho.liveCount}</b><small>场</small></div>
      </div>
      <div class="ldl-standings-head ldl-honors-head">${icon('medal', 16)} <strong>历季荣誉与赛季最佳新秀</strong><span>直播与快模拟共用同一套评分与荣誉口径</span></div>
      <div class="table-wrap"><table class="data-table ldl-table">
        <thead><tr><th>赛季</th><th>名次</th><th>战绩</th><th>赛季最佳新秀</th><th>直播</th><th>颁奖</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="6" class="empty-inline">尚无完赛赛季，打满 22 轮后自动生成颁奖礼与荣誉记录。</td></tr>'}</tbody>
      </table></div>
      <div class="ldl-honors-now">
        <span class="kicker">本赛季进行中 · S${S.season || 1}</span>
        <div><span>当前最佳新秀</span><b>${rev.mvp ? esc(rev.mvp.name) + '（' + esc(D.ROLE_META[rev.mvp.role].name) + ' · 场均 ' + rev.mvp.avg + '）' : '待开赛'}</b></div>
        <div><span>已打轮次</span><b>${rev.games || 0} / 22 · ${rev.wins || 0} 胜</b></div>
      </div>
    </div>`;
    return shell({ kicker: 'LDL HALL OF HONORS · v1.2.3', title: 'LDL 分部荣誉档案', body, bodyCls: 'ldl-honors-body',
      foot: `<button class="btn primary" data-action="closeModal">${icon('check', 15)} 关闭</button>` });
  }

  /* ------------------------------ v1.2.3 新秀舞台公告 ------------------------------ */
  function patchNotes123Modal() {
    const notes = [
      {
        en: 'NEWCOMER STAGE', icon: 'play', tag: 'LDL 直播',
        title: '新秀舞台正式开播',
        desc: 'LDL 分部不再只有一行快模拟比分：点击「直播下一轮」，青训五人组将走进与一队完全相同的深色演播室，打一场可看、可指挥的 BO3。',
        bullets: ['沿用实时 OB 战术地图、击杀经济面板与逐分钟战报', '专属「LDL 新秀舞台」标题与赛果条，短队标清晰呈现', '直播结束自动结算积分榜、新秀评分与成长，无需重复操作']
      },
      {
        en: 'PER-GAME DRAFT', icon: 'shield', tag: '逐局 BP',
        title: '青训也能亲自锁角指挥',
        desc: 'LDL 直播同样支持每局重新禁用与选角，招牌英雄与版本削弱一并生效；关键节点可下达临场指挥，真实改写交锋与局势。',
        bullets: ['每局独立 6 禁 10 选，系列赛已用英雄自动降权', '按青训选手英雄池给出招牌 ★ 与推荐选角', '关键团战 / 大龙节点可下达临场指令，战报实时同步']
      },
      {
        en: 'ROOKIE METRICS', icon: 'star', tag: '评分高光',
        title: '每名新秀都有评分与高光',
        desc: '直播中的每一次交锋都会沉淀为青训选手的场均评分、系列赛 MVP 与高光时刻，并写入成长轨迹与基地战绩条。',
        bullets: ['逐局评分汇总为轮次场均分，参与赛季最佳新秀评选', '关键团战、五杀与抢龙自动生成新秀高光文案', '快模拟与直播共用统一结算口径，旧存档无缝兼容']
      },
      {
        en: 'SEASON AWARDS', icon: 'medal', tag: '赛季颁奖',
        title: 'LDL 赛季颁奖礼与荣誉档案',
        desc: '22 轮双循环打完后自动弹出颁奖礼：公布最终名次、赛季最佳新秀与最佳阵容，历季冠军与MVP沉淀在「荣誉档案」可随时回看。',
        bullets: ['赛季前 3 名继续提升粉丝基础与董事会信心', '冠军计入 LDL 分部冠军数，并写入历季荣誉表', 'LDL 直播单独进行，不打断主线推进，想看时点「直播下一轮」']
      }
    ];
    const cards = notes.map((n, i) => `<article class="pn-card">
      <div class="pn-card-top"><span class="pn-icon">${icon(n.icon, 18)}</span><span class="pn-en">${n.en}</span><span class="pn-badge">${n.tag}</span></div>
      <h4><em>${String(i + 1).padStart(2, '0')}</em> ${n.title}</h4>
      <p>${n.desc}</p>
      <ul>${n.bullets.map((b) => `<li>${icon('check', 12)}<span>${b}</span></li>`).join('')}</ul>
    </article>`).join('');
    const body = `<div class="pn-body">
      ${patchNotesSwitcher('123')}
      <div class="pn-hero">
        <div class="pn-hero-copy">
          <span class="kicker">VERSION 1.2.3 · NEWCOMER STAGE</span>
          <h3>峡谷操盘手 <b>v1.2.3</b>「新秀舞台」</h3>
          <p>把 1.2.2 的数值快模拟，升级成能亲自看直播、锁角、指挥与颁奖的青训赛场。你亲手签下的苗子，终于有了属于自己的聚光灯。</p>
          <div class="pn-hero-tags"><span>${icon('play', 12)} LDL 直播</span><span>${icon('shield', 12)} 逐局 BP</span><span>${icon('star', 12)} 新秀评分</span><span>${icon('medal', 12)} 赛季颁奖</span></div>
        </div>
        <div class="pn-version-seal"><span>RELEASE</span><strong>1.2.3</strong><small>STAGE</small></div>
      </div>
      <div class="pn-grid">${cards}</div>
      <div class="pn-core">
        <div class="pn-core-head">${icon('shield', 15)}<strong>存档与玩法兼容</strong></div>
        <div class="pn-core-items">
          <span>旧存档自动补齐 LDL 直播开关与荣誉档案，无需清档</span>
          <span>默认仍为快模拟，不拖慢常规推进；需要看直播时点「直播下一轮」</span>
          <span>1.2.2 赛程、积分榜与成长反哺全部保留，直播与快模拟同源结算</span>
          <span>一队主线联赛、季后赛与国际赛流程不受影响</span>
        </div>
      </div>
      <div class="pn-foot"><p>${icon('save', 13)} <b>存档兼容：</b>v1.2.3 沿用合并式迁移，读取旧存档时自动补齐 LDL 荣誉与直播状态；纯静态零构建，双击 index.html 或在线页面均可运行。</p></div>
    </div>`;
    return shell({ kicker: 'PATCH NOTES · V1.2.3', title: '1.2.3 新秀舞台更新说明', body, bodyCls: 'patch-notes-body', foot: `<button class="btn primary" data-action="closeModal">${icon('check', 16)} 前往新秀舞台</button>` });
  }

  function patchNotes124Modal() {
    const notes = [
      {
        en: 'REVIEW LAB', icon: 'trend', tag: '数据中心',
        title: '跨赛季复盘中枢上线',
        desc: '新增侧栏「数据中心」，把常规赛、季后赛与国际赛的逐局战报自动归档成可对比的战术台账，不再只能一场一场翻找。',
        bullets: ['系列赛胜率、小局胜率、场均经济差、一血率与小龙控制率一屏总览', '胜负序列与逐局经济差走势，一眼看出起伏节点', '赛季切换支持全部赛季与单赛季筛选，跨赛季归档自动保留']
      },
      {
        en: 'GOLD CURVE', icon: 'bolt', tag: '逐局复盘',
        title: '经济曲线与三阶段评分',
        desc: '复盘室以我方视角重绘每局经济差曲线，标注关键团战、大龙与指挥节点，并把对线 / 中期 / 后期拆成独立评分。',
        bullets: ['自动识别经济差波动 ≥ 2000 的关键转折点与对应战报', '对线期、中期运营、后期决胜三段评分与阶段经济增量', 'BP 对位、阵容契合差与双方禁用池完整回看']
      },
      {
        en: 'PLAYER & DRAFT', icon: 'roster', tag: '表现洞察',
        title: '选手表现与 BP 偏好',
        desc: '从真实逐局数据汇总每名出场选手的场均评分、KDA、伤害、经济与常用英雄，并统计高频选用 / 禁用英雄的胜率。',
        bullets: ['按场均评分排序，展示最高单局评分与招牌英雄', '高频选用附胜率、高频禁用附次数，便于版本准备', '所有指标直接取自比赛同源数据，不另起一套数值']
      },
      {
        en: 'COACH NOTES', icon: 'book', tag: '教练笔记',
        title: '把复盘结论写进存档',
        desc: '每场复盘都能留下教练笔记，随本地存档一起保存；档案列表会标记「有笔记」，下次切回来直接接着看。',
        bullets: ['支持 300 字以内笔记，可随时修改或清空', '一键跳转完整逐局战报，曲线与原始时间轴互相印证', '纯只读聚合层，不改变比赛引擎、BP 与既有存档结构']
      }
    ];
    const cards = notes.map((n, i) => `<article class="pn-card">
      <div class="pn-card-top"><span class="pn-icon">${icon(n.icon, 18)}</span><span class="pn-en">${n.en}</span><span class="pn-badge">${n.tag}</span></div>
      <h4><em>${String(i + 1).padStart(2, '0')}</em> ${n.title}</h4>
      <p>${n.desc}</p>
      <ul>${n.bullets.map((b) => `<li>${icon('check', 12)}<span>${b}</span></li>`).join('')}</ul>
    </article>`).join('');
    const body = `<div class="pn-body">
      ${patchNotesSwitcher('124')}
      <div class="pn-hero">
        <div class="pn-hero-copy">
          <span class="kicker">VERSION 1.2.4 · REVIEW LAB</span>
          <h3>峡谷操盘手 <b>v1.2.4</b>「复盘数据中心」</h3>
          <p>赢要赢得明白，输要输得清楚。把所有比赛数据收进一间复盘室，让每一次调整都有依据。</p>
          <div class="pn-hero-tags"><span>${icon('trend', 12)} 数据中心</span><span>${icon('bolt', 12)} 经济曲线</span><span>${icon('roster', 12)} 选手洞察</span><span>${icon('book', 12)} 教练笔记</span></div>
        </div>
        <div class="pn-version-seal"><span>RELEASE</span><strong>1.2.4</strong><small>LAB</small></div>
      </div>
      <div class="pn-grid">${cards}</div>
      <div class="pn-core">
        <div class="pn-core-head">${icon('shield', 15)}<strong>存档与玩法兼容</strong></div>
        <div class="pn-core-items">
          <span>旧存档自动读取现有 matchReports 生成复盘数据，无需清档</span>
          <span>跨赛季切换时自动归档上一赛季战报，最多保留最近 120 场</span>
          <span>直播、每局独立 BP、LDL 新秀舞台与手机端布局全部保持原样</span>
          <span>纯只读统计层，不改动模拟内核与比赛结果口径</span>
        </div>
      </div>
      <div class="pn-foot"><p>${icon('save', 13)} <b>存档兼容：</b>v1.2.4 沿用合并式迁移，新增复盘笔记字段；纯静态零构建，双击 index.html 或在线页面均可运行。</p></div>
    </div>`;
    return shell({ kicker: 'PATCH NOTES · V1.2.4', title: '1.2.4 复盘数据中心更新说明', body, bodyCls: 'patch-notes-body', foot: `<button class="btn primary" data-action="closeModal">${icon('check', 16)} 前往数据中心</button>` });
  }

  function patchNotes125Modal() {
    const notes = [
      {
        en: 'WEEKLY GROWTH', icon: 'trend', tag: '一队成长',
        title: '一队每周都有能力变化',
        desc: '一队不再只看到四舍五入后的整数能力：每周训练都会结算两位小数的精确能力变化，并写进与二队同源的成长轨迹。',
        bullets: ['周报「训练成果」显示每名选手的每周能力增量与属性变化', '一队选手详情新增「每周成长轨迹」，逐周回看能力走势', '伤员周照常休整不训练，体能与伤病逻辑保持原样']
      },
      {
        en: 'THIRD TEAM', icon: 'shield', tag: '可选三队',
        title: '三队预备队 · 青训纵深',
        desc: '在青训基地 Lv.2 之后可选择性开设三队，用更低成本沉淀 15–18 岁的年轻苗子，形成「三队 → 二队 → 一队」完整梯队。',
        bullets: ['260 万启动、45 万/周运营；可随时停用与免费恢复，名单与档案保留', '6 人名额、每 8 周一次球探试训，原创 ID 与真实名宿严格隔离', '每周与二队打内部对抗赛，达标苗子可选拔进二队并播放欢迎入队动画']
      },
      {
        en: 'GROWTH PACE', icon: 'clock', tag: '慢速曲线',
        title: '全队成长曲线整体放慢',
        desc: '统一引入成长节奏系数，一队、二队、三队、LDL 加成、重点特训与休赛期成长同步放缓，让阵容沉淀更有分量。',
        bullets: ['一队 ×0.58、二队 ×0.60、三队 ×0.42、休赛期 ×0.62、突破概率 ×0.55', '整数 OVR 跳变更克制，但每周精确能力波动依旧可见', '青训基地效能条同步显示当前成长节奏，数值口径透明']
      },
      {
        en: 'LONG GAME', icon: 'star', tag: '长线体验',
        title: '仪式感与存档兼容一并补齐',
        desc: '三队签约、晋升与离队接入出入队动画；所有新字段随本地存档自动迁移，老档打开即可继续经营。',
        bullets: ['旧存档自动补齐三队状态，不影响阵容、合同、战绩与历史', '欢迎入队与 Thank You 离队动画覆盖一队、二队、三队全部流转', '手机端三队面板、周报与成长轨迹完整适配，无横向溢出']
      }
    ];
    const cards = notes.map((n, i) => `<article class="pn-card">
      <div class="pn-card-top"><span class="pn-icon">${icon(n.icon, 18)}</span><span class="pn-en">${n.en}</span><span class="pn-badge">${n.tag}</span></div>
      <h4><em>${String(i + 1).padStart(2, '0')}</em> ${n.title}</h4>
      <p>${n.desc}</p>
      <ul>${n.bullets.map((b) => `<li>${icon('check', 12)}<span>${b}</span></li>`).join('')}</ul>
    </article>`).join('');
    const body = `<div class="pn-body">
      ${patchNotesSwitcher('125')}
      <div class="pn-hero">
        <div class="pn-hero-copy">
          <span class="kicker">VERSION 1.2.5 · LONG GAME</span>
          <h3>峡谷操盘手 <b>v1.2.5</b>「长线根基」</h3>
          <p>冠军是一时的，梯队是一代代的。让每周成长看得见，让三队蓄水可选，把节奏放慢，把根基扎深。</p>
          <div class="pn-hero-tags"><span>${icon('trend', 12)} 每周成长</span><span>${icon('shield', 12)} 可选三队</span><span>${icon('clock', 12)} 慢速曲线</span><span>${icon('star', 12)} 长线经营</span></div>
        </div>
        <div class="pn-version-seal"><span>RELEASE</span><strong>1.2.5</strong><small>ROOTS</small></div>
      </div>
      <div class="pn-grid">${cards}</div>
      <div class="pn-core">
        <div class="pn-core-head">${icon('shield', 15)}<strong>存档与玩法兼容</strong></div>
        <div class="pn-core-items">
          <span>旧存档自动补齐 thirdTeam 状态，无需清档，恢复三队不重复收费</span>
          <span>直播、每局独立 BP、LDL 新秀舞台、数据中心与出入队动画全部保持原样</span>
          <span>三队苗子走原创起名与真实身份隔离，绝不套用名宿 ID</span>
          <span>纯静态零构建，双击 index.html 或在线页面均可运行</span>
        </div>
      </div>
      <div class="pn-foot"><p>${icon('save', 13)} <b>存档兼容：</b>v1.2.5 沿用合并式迁移，新增三队与每周精确能力轨迹字段；既有存档读取后自动生效。</p></div>
    </div>`;
    return shell({ kicker: 'PATCH NOTES · V1.2.5', title: '1.2.5 长线根基更新说明', body, bodyCls: 'patch-notes-body', foot: `<button class="btn primary" data-action="closeModal">${icon('check', 16)} 前往青训体系</button>` });
  }

  function reviewModal(S, key, gameIdx) {
    const list = E.getReviewArchive(S);
    const m = list.find((x) => x.key === key) || list[0];
    if (!m) return shell({ kicker: 'REVIEW LAB', title: '复盘室', body: `<div class="empty-inline">${icon('book', 16)} 还没有可复盘的比赛。</div>`, foot: `<button class="btn primary" data-action="closeModal">${icon('check', 15)} 关闭</button>` });
    const gi = U.clamp(Number(gameIdx) || 0, 0, m.series.games.length - 1);
    const detail = gameDetailHTML(m.series, gi, {
      tabAction: 'reviewGameTab', review: true, side: m.side, reviewKey: m.key
    });
    const note = (S.reviewNotes && S.reviewNotes[m.key]) || '';
    const hasLiveReport = !!(S.matchReports && S.matchReports[m.reportId]);
    const body = `<div class="rv-lab">
      <div class="rv-hero ${m.win ? 'win' : 'loss'}">
        <div class="rv-hero-main">
          <span class="kicker">${esc(m.stage)} · ${m.season} 赛季${m.week ? ' · 第 ' + m.week + ' 周' : ''}</span>
          <h3>${esc(m.oppName)} <em>${m.score} ${m.win ? '胜' : '负'}</em></h3>
          <div class="rv-hero-tags"><span>${m.games} 局 · 均时 ${m.avgDuration}′</span><span>均经差 ${m.avgGoldDiff >= 0 ? '+' : ''}${fmt(m.avgGoldDiff)}</span><span>均分 ${m.avgRating.toFixed(2)}</span>${m.mvpName ? `<span>系列赛 MVP ${esc(m.mvpName)}</span>` : ''}</div>
        </div>
        <div class="rv-hero-seal">${m.win ? 'WIN' : 'LOSS'}<small>${m.score}</small></div>
      </div>
      <div class="rv-note-box">
        <div class="rv-note-head"><span>${icon('book', 14)} 教练复盘笔记</span><small>随本地存档保存，最多 300 字</small></div>
        <div class="rv-note-row"><textarea id="reviewNoteInput" maxlength="300" rows="2" placeholder="记下这场的BP思路、关键转折或下轮调整…">${esc(note)}</textarea><button class="btn sm primary" data-action="saveReviewNote" data-key="${esc(m.key)}">${icon('save', 13)} 保存笔记</button></div>
      </div>
      ${detail}
    </div>`;
    return shell({
      kicker: 'V1.2.4 · REVIEW LAB', title: '赛后复盘室', body, bodyCls: 'review-lab-body',
      foot: `${hasLiveReport ? `<button class="btn ghost" data-action="openMatchReport" data-id="${esc(m.reportId)}">${icon('book', 14)} 完整逐局战报</button>` : ''}<button class="btn ghost" data-action="openAnalytics">${icon('trend', 14)} 返回数据中心</button><button class="btn primary" data-action="closeModal">${icon('check', 16)} 关闭复盘</button>`
    });
  }

  function helpModal() {
    const body = `<div class="help-grid">
      <section><h4><span>01</span> 两种开局，一套体系</h4><p>「自建战队」由你命名、选色、定预算，从次级联赛（2014-2017 赛季为 LSPL，2018 赛季起为 LDL）起步，常规赛前 2 名可升级 LPL；「接手 LPL 俱乐部」则替换原经理，继承当年真实 LPL 参赛俱乐部（如 2024 赛季完整 17 队）之一的阵容与目标。LPL 参赛规模随年份还原历史：2013-2014 为 8 队、2018 为 14 队、2019 为 16 队、2020-2024 为 17 队、2025 为 16 队、2026 为 14 队；常规赛采用双循环赛制，奇数队数时每周 1 队轮空。两种模式的菜单、流程、数据展示与青训体系完全一致。董事会每赛季给出三项硬指标：常规赛排名、季后赛成绩、赛季末资金。开局可选难度：休闲 / 标准 / 硬核（影响每周收入与董事会耐心）。2015 赛季起在常规赛第 12 周（按赛季周数比例缩放）前后按真实名额规则决出季中冠军赛席位（2015-2022 为春季/常规赛积分头名 1 席，2023 起前 2 席且 1 号种子直通正赛；2020 年特别还原为季中杯 MSC 中韩对抗赛），季后赛结束后进入全球总决赛（2013 年 2 席、2014-2019 年 3 席、2020 年起 4 席）。国际赛完整还原入围赛、小组循环、对抗赛、瑞士轮（2023 起 S 赛，3 胜晋级 / 3 负淘汰，赛点局 BO3）、无重置双败（2023 起 MSI）与 BO5 淘汰阶段，比赛挂起联赛进行，可逐场直播、快模拟单场、推进至下一战、模拟本阶段或整届模拟，并支持历届史册回看。外援生态贴近真实 LPL：2013 年无韩援，2014 年韩援初现，2015-2016 为韩援潮（自由市场韩援候选较多），此后联赛以本土选手为绝对主体、适量引进韩援；越南外援历史上仅有 SofM 等极个别案例，欧美外援基本为零。LPL 规则首发最多同时上场 2 名外援（占外援名额者包括韩援、越援及 LMS 赛区注册选手，超过 2 人时默契受罚且换人/最优阵容会自动合规）；历史上仅 Doinb（2019 年底生效）、Scout（2021）、SofM（2021 年底）、Rookie（2021 年底）4 人获批 LPL 本土选手身份，获批后不再占用外援名额。2025 赛季起新增每年 3 月窗口（常规赛早期）的全球先锋赛（First Stand）：2025 年由联赛积分第 1 名出战 5 队 BO3 单循环 + 交叉半决赛 BO5，2026 年起由联赛前 2 名出战 8 队两组 GSL 双败 BO5 + 交叉半决赛 BO5。未签约的外部 LCK 韩援候选会在跨赛季时返回原赛区。</p></section>
      <section><h4><span>02</span> 每周流程</h4><p>配置阵容、战术与训练 → 点击右上角「开始比赛」→ 系统先结算训练与财务、可能触发场外事件（需要你做出选择）→ 进入 BO3 比赛模拟 → 自动进入下一周。</p></section>
      <section><h4><span>03</span> 比赛是怎么算出来的（涌现式团战引擎）</h4><p>比赛不再开局写死胜负，而是逐分钟推进的真实对局模拟：每名首发按「属性 + 状态 + 士气 + 体能 + 战术重心 + 特质（关键先生、大场面先生、独狼等）」形成前中后期战力，BP 所选英雄池与阵容标签（开团/后期/前期压制）以及战术风格克制会影响三阶段曲线与团战执行。一血、巢虫（2024 年起，更早年代为第二条峡谷先锋）与先锋、小龙与龙魂（2020 年起）/远古巨龙（2016 年起）、纳什男爵逼团与拼惩戒抢龙都会按真实刷新与争夺逻辑发生。每次团战当场结算双方减员、击杀归属与助攻，比分牌、选手 K/D/A、经济差与推塔完全同源；阵亡选手在复活时间窗口内无法参加下一轮资源争夺。手握经济、高地或远古龙压力的一方需要通过决胜团战才能真正终结比赛，守方背水一战守住高地仍可翻盘。直播中你的「临场指挥」会真实触发一场有胜负与减员的交锋并改写后续局势。</p></section>
      <section><h4><span>04</span> 状态与体能</h4><p>体能低于 70 后每点都会降低实战评分，低于 35 时训练成长减半；每场比赛消耗约 13 点体能，赛后恢复 13 点（受医疗中心加成，替补恢复更多）。定期安排「体能恢复」训练，或轮换替补。</p></section>
      <section><h4><span>05</span> 训练与成长</h4><p>训练计划每周结算一次：对线专精、团战协同、宏观运营、战术演练、体能恢复、心理建设。强度越高成长越快，但体能消耗与伤病风险也越高。年轻球员、高潜力、训练基地与青训学院都会放大成长。</p></section>
      <section><h4><span>06</span> 转会与合同</h4><p>赛季初转会窗在第 1-4 周开放，季中转会窗按赛季总周数安排在中段（如 22 周赛程为第 11-13 周），具体周次见「转会市场」顶部说明。自由人只需谈年薪；挖角其他队球员需支付转会费，轮换/主力/核心球员要价约为身价的 1.2/1.55/2.0 倍。合同年球员在赛季结束后离队，记得续约或用出售/买断止损。</p></section>
      <section><h4><span>07</span> 财务与设施</h4><p>每周收入 = 联盟分红 + 商业赞助（可在「俱乐部运营」签约）+ 周边，支出 = 薪资（年薪/赛季周数）+ 设施维护（总等级 ×3 万）+ 青训每周投入。薪资总额超过动态薪资帽时每周董事会信心 -1.5。设施升级立即生效：训练基地提升成长、数据中心提升战术契合并降低引援要价、医疗中心提升恢复并降低伤病、青训学院每季向梯队推荐新星、商务中心提升收入。</p></section>
      <section><h4><span>08</span> 起始年份与动态名录</h4><p>开局先选择起始年份，再按该年份创建俱乐部或接手已有俱乐部。俱乐部名称与选手 ID 保留原始名称，不使用中文译名。名录随年份与赛季推进动态演化：俱乐部更名、迁城、加入与退出、老将退役、新秀按年代进入市场都会写进「联赛名录」。只有在你加入俱乐部之后，联赛内部转会模拟才会启动；转入、转出与阵容变化会实时反映到各队名单与变动记录中，并随存档保存。</p></section>
      <section><h4><span>09</span> 青训基地（1.2.1 重制）</h4><p>「青训基地」按「建设基地 → 球探试训 → 在训培养 → 晋升一队」四阶段推进：① 建立 / 升级梯队解锁名额与培养效率，配置青训教练、培养方向、每周投入与球探网络；② 发起球探招募，按 S/A/B/C 潜力评级、方向契合度与四维属性择优签约；③ 每周随比赛日自动成长（梯队等级、教练、方向、投入、潜力与特质共同决定），也可选择「一对一加练（70 万）」「梯队实战模拟（90 万，额外比赛经验与士气）」「数据复盘课（80 万，每人最多 +2 潜力）」三种重点特训方案，教学赛战绩与上周成长在基地首页实时可见；④ 年满 17 岁且能力达到 66 的苗子进入「晋升就绪」，通过晋升仪式签下 3 年新秀合同进入正式大名单，履历记入青训光荣榜。超过 22 岁未提拔者会在休赛期毕业离队。⑥ <b>1.2.2 LDL 分部</b>：梯队升至「城市青训基地」并拥有 5 名苗子后，可按五个位置指派首发（或一键自动最佳阵容），与 11 支 LDL 队伍进行 22 轮双循环 BO3；每周比赛日自动结算并更新积分榜，首发苗子获得额外比赛经验、成长与士气，赛季前三名提升声望与董事会信心。⑦ <b>1.2.3 新秀舞台</b>：点击「直播下一轮」可单独进入与一队相同的演播室直播，逐局重开 BP、实时 OB 地图、临场指挥并结算每名新秀的评分与高光，不打断主线推进节奏。22 轮打完后自动弹出 LDL 赛季颁奖礼，评选赛季最佳新秀与最佳阵容，历季荣誉沉淀在「荣誉档案」中。</p></section>
      <section><h4><span>10</span> 季后赛与赛季结算</h4><p>常规赛打完全部双循环轮次后，前 6 名进入季后赛：4v5、3v6 打 1/4 决赛，1、2 名直接进入半决赛，总决赛为 BO5。赛季结束后按目标完成度评定 S/A/B/C/D 评级，发放奖金并影响董事会信心；随后进入休赛期，可续约、升级设施，再开启新赛季。自建队伍若拿到次级联赛常规赛前 2（或打进决赛），新赛季将升入 LPL。</p></section>
      <section><h4><span>11</span> 俱乐部运营（1.1.1）</h4><p>「俱乐部运营」集中管理商业赞助（按声望解锁，成绩条款未达标会扣减周赞助）、每周社媒运营（粉丝、董事会、赞助商满意度与士气，连发造势收益递减）、薪资帽与财务健康（超帽每周扣董事会信心），以及更衣室选手诉求（低士气、合同年薪资偏低或长期替补时触发，需选择满足加薪 / 承诺首发、口头安抚、同意挂牌或强硬拒绝）。</p></section>
      <section><h4><span>12</span> 退役与生涯规划</h4><p>退役完全由选手个人因素模拟：年龄曲线、相对生涯巅峰的下滑幅度、个人特质（劳模/训练狂延长生涯，玻璃人更易受困伤病）、累计伤停、士气与出场时间、合同年续约前景、征战年限与冠军荣誉。你可以在选手详情中查看「退役倾向」与具体原因，也可主动「商议提前退役」（放弃剩余薪资、免买断费，生涯档案收入「荣誉室 · 退役名人堂」）。生涯末期的老将也可能在赛季中主动表达退役想法，由你决定尊重退役、真诚挽留还是按合同留人。退役后选手按特质与领导力转型教练、解说、主播或青训导师。</p></section>
      <section><h4><span>13</span> 音效、语音解说与自定义语音包</h4><p>右上角「设置」可开启三类声音：① <strong>WebAudio 合成音效</strong>（纯代码生成，无需下载音频文件，GitHub Pages 与本地 file:// 均可用）；② <strong>TTS 语音解说</strong>（调用浏览器本地 speechSynthesis，支持切换普通话、粤语、英语等系统声音，可调语速/音调/音量；解说自动跳过低优先级节点避免落后于直播）；③ <strong>自定义语音包</strong>（为「一血、团战、大龙、龙魂远古龙、五杀、临场指挥、胜利、落败」8 个场景上传你自己的解说录音，优先于 TTS 播放）。录音只保存在你浏览器的 IndexedDB 本地库中，不上传任何服务器；你也可以直接把喜欢的英文/粤语/日语解说片段导入对应槽位。比赛直播顶栏有「音效」「解说」快捷开关，关闭比赛弹窗、跳过动画或进入结算页会自动停止所有声音。</p></section>
      <section><h4><span>14</span> Rust WASM 原生引擎与实战推演实验室</h4><p>正式比赛默认由使用 <strong>Rust 编写并编译为 WebAssembly（WASM）</strong>的原生模拟内核驱动：逐分钟对线经济、双向减员团战解算、小龙/龙魂/远古龙、虚空巢虫与先锋、大龙逼团与高地决胜团都在原生内核中以纯数值方式高速推进，再由界面层组装中文战报、BP 英雄与战术地图帧。WASM 二进制已内联在页面脚本中，因此双击本地文件（file://）或部署到 GitHub Pages 都能直接运行；若浏览器不支持 WebAssembly 或运行异常，会自动无缝回退到内置 JavaScript 引擎。战术页右上角或「赛前情报」弹窗中的<strong>「实战推演实验室」</strong>可利用原生批量蒙特卡洛能力，在几百毫秒内对比 5 套战术风格针对指定对手的数千个系列赛胜率、大比分与时长分布，并支持一键采用推荐战术。</p></section>
      <section><h4><span>15</span> 数据中心与复盘室（1.2.4）</h4><p>侧栏「数据中心」自动把常规赛、季后赛与国际赛的逐局战报归档为可分析的战术台账：系列赛 / 小局胜率、场均经济差、一血率、小龙控制率、胜负序列与逐局经济差走势；「选手表现」按场均评分汇总 KDA、伤害、经济与常用英雄；「BP 偏好」统计高频选用（含胜率）与禁用。点任一「进入复盘」打开赛后复盘室，可看我方视角的经济差曲线、三阶段评分、关键转折点、BP 对位，并写下随存档保存的教练笔记。跨赛季时自动归档上一赛季战报，纯只读统计，不影响比赛结果。</p></section>
      <section><h4><span>17</span> 每周成长与可选三队（1.2.5）</h4><p>一队每周训练都会结算两位小数的精确能力变化并写入选手档案「每周成长轨迹」，周报同步显示全队能力增量；全队成长节奏统一放慢（一队 ×0.58、二队 ×0.60、三队 ×0.42、休赛期 ×0.62、突破概率 ×0.55），让长期培养更有分量。青训基地 Lv.2 后可选择性开设<b>三队（预备队）</b>：260 万启动、45 万/周运营，6 人名额接收 15–18 岁原创苗子，每 8 周一次球探试训，每周与二队打内部对抗赛；能力 ≥58 且满 16 岁可选拔进二队，达标后再晋升一队。三队可随时停用并免费恢复，名单与档案保留；签约、晋升与离队都会触发欢迎入队 / Thank You 动画，旧存档自动兼容。</p></section>
      <section><h4><span>16</span> 三大国际赛与拳头「冠军定制削弱」蓝贴</h4><p>只有全球先锋赛（First Stand，2025 年起）、季中冠军赛（MSI）与全球总决赛（S 赛）三大国际赛冠军夺冠后，拳头平衡团队才会发布定制削弱蓝贴（2020 MSC 季中杯等特殊赛事不触发）。同一时间只生效最新一份主补丁，旧蓝贴自动归档。蓝贴包含双层机制：① 英雄本体削弱（全服生效）：点名冠军五人首发最招牌的 5 个英雄直接削弱本体数值——所有队伍只要选手英雄池里带有这些英雄，都会按其在池内的排位权重承受实战惩罚，BP 中选出被削英雄时阵容收益也同步下降，同时各队在 BP 阶段会优先避开这些版本陷阱英雄；② 被削冠军专属针对：冠军队因五人本命被点名吃满英雄削弱，还额外承受「冠军研究针对」，若继续使用夺冠战术风格（非均衡）再吃「夺冠体系针对」。惩罚随联赛周数线性消退；S 赛蓝贴在休赛期蓄力，新赛季第 1 周满威力生效。若我方夺冠被削：① 前往「训练与战术」切换非被针对战术，立即免疫体系针对；② 启用不含被削英雄的替补/轮换调整英雄池；③ 在蓝贴或大厅点击「版本适应特训」（250 万资金，每份蓝贴限一次）将剩余影响周期压缩至 45% 并提升全队士气。国际赛大厅与「荣誉室」可随时回看历届蓝贴。</p></section>
    </div>`;
    return shell({ kicker: 'HOW TO PLAY', title: '玩法说明', body, bodyCls: 'help-body', foot: `<button class="btn primary" data-action="closeModal">${icon('check', 16)} 明白了</button>` });
  }

  /* ------------------------------ v1.2.4 复盘模块（嵌入单局详情） ------------------------------ */
  function reviewModulesHTML(series, gameIdx, opts) {
    const R = E.buildGameReview(series, gameIdx, opts.side);
    if (!R) return '';
    const marks = R.curve.filter((p) => p.type && p.type !== 'end' && /fight|baron|elder|penta|command/.test(p.type)).slice(0, 8);
    const phaseCards = R.phases.map((p) => `<div class="rv-phase ${p.gold >= 0 ? 'pos' : 'neg'}">
      <span class="rv-phase-name">${p.name}<small>${p.range}</small></span>
      <b>${p.gold >= 0 ? '+' : ''}${fmt(p.gold)}</b>
      <div class="rv-phase-score"><i style="width:${Math.round(p.score / 10 * 100)}%"></i></div>
      <small>阶段评分 ${p.score.toFixed(1)}</small>
    </div>`).join('');
    const turns = R.turns.length ? R.turns.map((t) => `<li class="rv-turn ${t.delta >= 0 ? 'pos' : 'neg'}">
      <span class="rv-turn-min">${t.min}′</span><b>${t.delta >= 0 ? '+' : ''}${fmt(t.delta)}</b><span>${esc(t.text || '经济差急剧变化')}</span>
    </li>`).join('') : '<li class="rv-turn-empty">本局没有超过 2000 经济差的剧烈转折，属于平稳推进。</li>';
    const pickRow = (side) => D.ROLES.map((role) => {
      const ch = (R.draft['picks' + side] || {})[role];
      return `<span class="rv-bp-cell"><small>${D.ROLE_META[role].name}</small><b>${ch ? esc(ch) : '—'}</b></span>`;
    }).join('');
    const bans = (arr) => arr.length ? arr.map((c) => `<span class="rv-ban-chip">${esc(c)}</span>`).join('') : '<small>—</small>';
    const own = opts.side === 'B' ? 'B' : 'A';
    const opp = own === 'A' ? 'B' : 'A';
    return `<div class="rv-modules">
      <div class="rv-mod-card">
        <div class="rv-mod-head"><span>${icon('trend', 15)} 经济差曲线（我方视角）</span><small>终局 ${R.goldDiff >= 0 ? '+' : ''}${fmt(R.goldDiff)} · ${R.duration} 分钟</small></div>
        ${global.RiftViews && global.RiftViews.reviewCurveSVG ? global.RiftViews.reviewCurveSVG(R.curve, { height: 196, marks }) : ''}
      </div>
      <div class="rv-mod-grid">
        <div class="rv-mod-card">
          <div class="rv-mod-head"><span>${icon('bolt', 15)} 三阶段评分</span><small>按经济差换算</small></div>
          <div class="rv-phases">${phaseCards}</div>
        </div>
        <div class="rv-mod-card">
          <div class="rv-mod-head"><span>${icon('flame', 15)} 关键转折点</span><small>经济差波动 ≥ 2000</small></div>
          <ul class="rv-turns">${turns}</ul>
        </div>
      </div>
      <div class="rv-mod-card">
        <div class="rv-mod-head"><span>${icon('shield', 15)} BP 对位复盘</span><small>阵容契合 ${R.draft.fitA.toFixed(1)} : ${R.draft.fitB.toFixed(1)}${R.draft.edge ? ` · 差值 ${R.draft.edge > 0 ? '+' : ''}${R.draft.edge}` : ''}</small></div>
        <div class="rv-bp-grid">
          <div class="rv-bp-side ${own === 'A' ? 'mine' : ''}"><span class="rv-bp-tag">${own === 'A' ? '我方 · 蓝方' : '我方 · 红方'}</span><div class="rv-bp-picks">${pickRow(own)}</div><div class="rv-bp-bans"><small>禁用</small>${bans(R.draft[`bans${own.toUpperCase()}`])}</div></div>
          <div class="rv-bp-side ${opp === 'A' ? 'mine' : ''}"><span class="rv-bp-tag">${opp === 'A' ? '对手 · 蓝方' : '对手 · 红方'}</span><div class="rv-bp-picks">${pickRow(opp)}</div><div class="rv-bp-bans"><small>禁用</small>${bans(R.draft[`bans${opp.toUpperCase()}`])}</div></div>
        </div>
      </div>
    </div>`;
  }

  /* ------------------------------ 比赛详情（静态 / 实时共用） ------------------------------ */
  function gameDetailHTML(series, gameIdx, opts) {
    opts = opts || {};
    const gi = U.clamp(gameIdx || 0, 0, series.games.length - 1);
    const g = series.games[gi];
    const home = U.TEAM_INDEX[series.homeId], away = U.TEAM_INDEX[series.awayId];
    const tabAction = opts.tabAction || 'liveGameTab';
    const tabs = series.games.map((gg, i) => {
      const w = gg.winnerId === series.homeId ? home : away;
      const wonHome = gg.winnerId === series.homeId;
      return `<button class="game-tab ${i === gi ? 'active' : ''}" data-action="${tabAction}" data-idx="${i}">
        <span>第 ${i + 1} 局</span><b class="${wonHome ? 'home' : 'away'}">${gg.winnerId && w ? esc(w.id) : esc(gg.winnerSide === 'A' ? 'A' : 'B')} 胜</b><small>${gg.duration} 分钟 · ${gg.killsA}-${gg.killsB}</small>
      </button>`;
    }).join('');
    const scoreRows = (rows, side, team, winnerSide) => rows.map((r) => {
      const isMvp = g.mvp && g.mvp.playerId === r.playerId;
      return `<tr class="${isMvp ? 'mvp-row' : ''}">
        <td>${roleBadge(r.role, { short: true })}</td>
        <td><div class="gd-player">${avatar({ name: r.name, role: r.role }, 26)}<div><strong>${esc(r.name)}${isMvp ? ` <span class="mvp-star">${icon('star', 11)} MVP</span>` : ''}</strong><small>${esc(r.champ)}</small></div></div></td>
        <td class="num"><b>${r.kills}/${r.deaths}/${r.assists}</b></td>
        <td class="num"><small>${(r.gold / 1000).toFixed(1)}k</small></td>
        <td class="num"><small>${(r.dmg / 1000).toFixed(1)}k</small></td>
        <td class="num"><span class="rating-badge r-${r.rating >= 8 ? 'great' : r.rating >= 7 ? 'good' : r.rating >= 6 ? 'mid' : 'bad'}">${r.rating.toFixed(1)}</span></td>
      </tr>`;
    }).join('');
    const tHome = g.killsA, tAway = g.killsB;
    const goldHome = g.gold.A, goldAway = g.gold.B;
    const winnerName = g.winnerSide === 'A' ? home.name : away.name;
    const firstSide = g.firstBloodSide;
    const lanes = g.lanes.map((l) => {
      const cls = l.diff >= 0 ? 'home' : 'away';
      const w = Math.min(100, Math.round(Math.abs(l.diff) / 20 * 100));
      return `<div class="lane-row"><span class="lane-role">${D.ROLE_META[l.role].name}</span><div class="lane-bar"><i class="${cls}" style="width:${Math.max(6, w)}%"></i></div><b class="${cls}">${l.gold >= 0 ? '+' : ''}${fmt(l.gold)}</b><small>补刀 ${l.cs >= 0 ? '+' : ''}${l.cs}</small></div>`;
    }).join('');
    const events = g.timeline.map((ev) => {
      const team = ev.side === 'A' ? home : ev.side === 'B' ? away : null;
      return `<li class="tl-item tl-${ev.type} ${ev.important ? 'important' : ''}">
        <span class="tl-min">${ev.min}'</span>
        <span class="tl-dot" style="--tc:${team ? team.colors.primary : '#8b96ac'}">${ev.type === 'end' ? '终' : ev.type === 'command' ? '令' : ev.type === 'penta' ? '五' : ev.type === 'fight' ? '团' : ev.type === 'baron' ? '龙' : ev.type === 'elder' ? '远' : ev.type === 'herald' ? '先' : ev.type === 'inhibitor' ? '水' : ev.type === 'objective' ? '资' : ev.type === 'tower' ? '塔' : '血'}</span>
        <div class="tl-text"><p>${esc(ev.text)}</p><small>${ev.kA} - ${ev.kB} · 经济差 ${ev.goldDiff >= 0 ? '+' : ''}${fmt(ev.goldDiff)}${typeof ev.dA === 'number' ? ` · 龙 ${ev.dA}:${ev.dB}` : ''}</small></div>
      </li>`;
    }).join('');
    return `<div class="gd-wrap" data-game-idx="${gi}">
      ${opts.review ? reviewModulesHTML(series, gi, opts) : ''}
      <div class="gd-tabs">${tabs}</div>
      <div class="gd-scoreline">
        <div class="gd-team home ${g.winnerSide === 'A' ? 'win' : ''}">${crest(series.homeId, 42)}<div><strong>${esc(home.name)}</strong><small>${g.winnerSide === 'A' ? '本局胜者' : ''}</small></div></div>
        <div class="gd-kills"><b class="home">${tHome}</b><span>击杀</span><b class="away">${tAway}</b></div>
        <div class="gd-team away ${g.winnerSide === 'B' ? 'win' : ''}"><div><strong>${esc(away.name)}</strong><small>${g.winnerSide === 'B' ? '本局胜者' : ''}</small></div>${crest(series.awayId, 42)}</div>
      </div>
      <div class="gd-meta">
        <span>${icon('clock', 13)} ${g.duration} 分钟</span>
        <span class="${goldHome >= goldAway ? 'pos' : ''}">经济 ${(goldHome / 1000).toFixed(1)}k : ${(goldAway / 1000).toFixed(1)}k</span>
        <span>小龙 ${g.dragons.A} : ${g.dragons.B}</span>
        <span>大龙 ${g.barons.A} : ${g.barons.B}</span>
        <span>防御塔 ${g.towers.A} : ${g.towers.B}</span>
        ${g.soulSide ? `<span class="pos">龙魂：${g.soulSide === 'A' ? home.id : away.id}</span>` : (g.souls && (g.souls.A || g.souls.B) ? `<span>龙魂 ${g.souls.A} : ${g.souls.B}</span>` : '')}
        ${g.elders && (g.elders.A || g.elders.B) ? `<span>远古龙 ${g.elders.A} : ${g.elders.B}</span>` : ''}
        ${g.grubs && (g.grubs.A || g.grubs.B) ? `<span>巢虫 ${g.grubs.A} : ${g.grubs.B}</span>` : ''}
        <span>一血 ${firstSide === 'A' ? home.id : (firstSide === 'B' ? away.id : '—')}</span>
        <span class="gd-mvp">${icon('star', 13)} 本局 MVP：${esc(g.mvp.name)}（${D.ROLE_META[g.mvp.role].name} · ${g.mvp.line} · ${g.mvp.rating.toFixed(1)}）</span>
      </div>
      <div class="gd-stars">
        ${(() => {
          const best = (rows2, label, id) => {
            if (!rows2.length) return '';
            const top = rows2.slice().sort((a, b) => b.rating - a.rating)[0];
            return `<span class="gd-star"><b>${label} 最佳</b>${avatar({ name: top.name, role: top.role }, 22)}<strong>${esc(top.name)}</strong><small>${esc(top.champ)} · ${top.kills}/${top.deaths}/${top.assists} · ${top.rating.toFixed(1)}</small></span>`;
          };
          return best(g.players.A, home.id, home.id) + best(g.players.B, away.id, away.id);
        })()}
      </div>
      <div class="gd-boards">
        <div class="gd-board">
          <div class="gd-board-head"><span>${esc(home.name)}</span><small>${g.winnerSide === 'A' ? '胜利' : '失利'}</small></div>
          <table class="gd-table"><thead><tr><th></th><th>选手 / 英雄</th><th>K/D/A</th><th>经济</th><th>伤害</th><th>评分</th></tr></thead><tbody>${scoreRows(g.players.A, 'A', home, g.winnerSide)}</tbody></table>
        </div>
        <div class="gd-board">
          <div class="gd-board-head away"><span>${esc(away.name)}</span><small>${g.winnerSide === 'B' ? '胜利' : '失利'}</small></div>
          <table class="gd-table"><thead><tr><th></th><th>选手 / 英雄</th><th>K/D/A</th><th>经济</th><th>伤害</th><th>评分</th></tr></thead><tbody>${scoreRows(g.players.B, 'B', away, g.winnerSide)}</tbody></table>
        </div>
      </div>
      <div class="gd-bottom">
        <div class="gd-lanes">
          <div class="gd-subhead"><span>${icon('trend', 14)} 对线期压制（10 分钟经济差）</span><small>${esc(home.id)} 优势 ← → ${esc(away.id)} 优势</small></div>
          <div class="lane-list">${lanes}</div>
        </div>
        <div class="gd-timeline">
          <div class="gd-subhead"><span>${icon('clock', 14)} 比赛时间轴</span><small>共 ${g.timeline.length} 个关键节点</small></div>
          <ul class="tl-list">${events}</ul>
        </div>
      </div>
    </div>`;
  }

  /* ------------------------------ v1.2 颁奖仪式与 LPL 史册 ------------------------------ */
  function trophyCeremonyModal(S) {
    const sum = S && S.seasonSummary;
    if (!sum) return '';
    const HL = global.RiftHistoryLore;
    const txt = (val) => HL ? `<span class="${val == null || val === '' ? 'v12-unverified' : ''}" title="未双源核实，暂缺">${esc(HL.loreText(val))}</span>` : '—';
    const champ = U.TEAM_INDEX[sum.championId];
    const td = (E.getTrophyDetails ? E.getTrophyDetails(S).slice(-1)[0] : null) || null;
    const awards = sum.awards || {};
    const first = awards.firstTeam || awards.allLeague || [];
    const fmvp = (td && td.fmvpName) || (awards.finalsMvp && awards.finalsMvp.name) || '—';
    const coach = (td && td.headCoach) || (S.playoffs && S.playoffs.championCoach) || '—';
    const score = (td && td.finalsScore) || sum.finalsScore || '—';
    const lineup = first.map((p) => `<div class="v12-ceremony-cell"><div class="k">${esc(D.ROLE_META[p.role] ? D.ROLE_META[p.role].name : '选手')}</div><div class="v"><button class="link-btn strong" data-action="playerDetail" data-pid="${esc(p.playerId || '')}" data-name="${esc(p.name || '')}">${esc(p.name || '—')}</button></div></div>`).join('');
    const body = `<div class="v12-ceremony v12-root">
      <div class="v12-ceremony-trophy">${icon('medal', 46)}</div>
      <div class="v12-ceremony-title">${esc(champ ? champ.name : '冠军')} · 银龙杯加冕</div>
      <div class="v12-ceremony-sub">${S.year} 赛季 · ${esc((S.playoffs && S.playoffs.formatLabel) || '赛制待考')}</div>
      <div class="v12-ceremony-grid">
        <div class="v12-ceremony-cell"><div class="k">决赛比分</div><div class="v">${esc(score)}</div></div>
        <div class="v12-ceremony-cell"><div class="k">总决赛 FMVP</div><div class="v">${esc(fmvp)}</div></div>
        <div class="v12-ceremony-cell"><div class="k">冠军主教练</div><div class="v">${esc(coach)}</div></div>
      </div>
      <div class="v12-ceremony-quote">“这个赛季的每一场博弈、每一次临场调整，最终都凝结成了这座奖杯。训练室的灯光、粉丝的声浪与队员的信任，是冠军真正的分量。”</div>
      <div style="width:100%;text-align:left"><div class="al-label" style="margin:6px 0 6px">赛季最佳阵容一阵</div><div class="v12-ceremony-grid">${lineup || `<div class="v12-note">${txt(null)}</div>`}</div></div>
    </div>`;
    return shell({
      kicker: 'SILVER DRAGON CUP · CEREMONY',
      title: '颁奖仪式',
      body,
      foot: `<button class="btn ghost" data-action="openFinalReport" data-year="${S.year}" data-tab="playoffs">${icon('book', 14)} 查阅 LPL 史册</button><button class="btn primary" data-action="closeModal">${icon('check', 16)} 捧杯收官</button>`
    });
  }

  function historyLoreModal(S, year, tab) {
    const HL = global.RiftHistoryLore;
    if (!HL) return '';
    const beforeYear = Math.min((S && S.year) || D.YEAR_MAX, D.YEAR_MAX) + 1;
    const yMax = Math.min((S && S.year) || D.YEAR_MAX, D.YEAR_MAX);
    const sel = Math.max(D.YEAR_MIN, Math.min(Number(year) || yMax, yMax));
    const curTab = ['format', 'playoffs', 'awards'].includes(tab) ? tab : 'format';
    const txt = (val) => `<span class="${val == null || val === '' ? 'v12-unverified' : ''}" title="未双源核实，暂缺">${esc(HL.loreText(val))}</span>`;
    const tabs = [['format', '赛制演进'], ['playoffs', '季后赛对阵与决赛'], ['awards', '个人荣誉与教练名录']]
      .map(([k, label]) => `<button class="fchip sm ${curTab === k ? 'active' : ''}" data-action="setLoreTab" data-tab="${k}" data-year="${sel}">${label}</button>`).join('');
    const years = HL.formats(beforeYear).map((x) => x.year).slice().reverse();
    const yrBar = `<div class="filter-row v12-flex" style="gap:6px;flex-wrap:wrap">${years.map((y) => `<button class="fchip sm ${y === sel ? 'active' : ''}" data-action="setLoreYear" data-year="${y}">${y}</button>`).join('')}</div>`;
    let content = '';
    if (curTab === 'format') {
      const hy = HL.byYear(sel);
      content = `<div class="v12-lore-card"><div class="v12-lore-card-head">${sel} 年赛制</div><div class="v12-lore-card-body">${txt(hy && hy.format)} · 核实状态 ${HL.verified(sel) ? '已核实' : '待考'}</div></div>`;
    } else if (curTab === 'playoffs') {
      const rows = HL.playoffs(beforeYear).filter((p) => p.year === sel);
      content = rows.length ? rows.map((p) => `<div class="v12-lore-card">
        <div class="v12-lore-card-head">${sel} ${esc(p.split)} · 冠军 ${txt(p.final.champ)}</div>
        <div class="v12-lore-card-body">亚军 ${txt(p.final.runner)} · 决赛比分 ${txt(p.final.score)} · FMVP ${txt(p.final.fmvp)} · 冠军教练 ${txt(p.final.coach)} · 对阵表 ${(p.bracket && p.bracket.length) ? esc(p.bracket.join(' / ')) : txt(null)}</div>
      </div>`).join('') : `<div class="v12-lore-empty">${sel} 年暂无已收录对阵，待双源核实回填。</div>`;
    } else {
      const a = HL.awards(beforeYear).find((x) => x.year === sel) || {};
      const cs = HL.coaches(null, beforeYear).filter((c) => Number(c.from) <= sel && (c.to == null || Number(c.to) >= sel));
      content = `<div class="v12-lore-card"><div class="v12-lore-card-head">${sel} 年个人荣誉</div><div class="v12-lore-card-body">MVP ${txt(a.mvp)} · 最佳新秀 ${txt(a.rookie)} · FMVP ${txt(a.fmvp)} · 一阵 ${(a.firstTeam && a.firstTeam.length) ? esc(a.firstTeam.join('、')) : txt(null)}</div></div>
        ${cs.length ? cs.map((c) => `<div class="v12-lore-coach-row"><strong>${esc(c.code)}</strong><span>${txt(c.name)} · ${c.from}–${txt(c.to)}</span></div>`).join('') : `<div class="v12-lore-empty">教练名录待考。</div>`}`;
    }
    const body = `<div class="v12-lore-wrap v12-root">
      <div class="v12-lore-notice">LPL 真实历史赛制与决赛档案（与游戏内三轮浓缩季后赛推演分离）。防剧透口径：仅显示 ${beforeYear - 1} 年及以前双源核实条目，冲突或单源字段显示「待考」。</div>
      ${tabs}${yrBar}${content}
    </div>`;
    return shell({ kicker: 'LPL ARCHIVE · VERIFIED HISTORY', title: `${sel} LPL 史册`, body, foot: `<button class="btn primary" data-action="closeModal">${icon('check', 16)} 关闭</button>` });
  }

  /* ------------------------------ v1.2 商务谈判弹窗 ------------------------------ */
  function sponsorNegotiationModal(S, brandId, negState) {
    const op = E.ensureOperations(S);
    const brands = E.getNegotiationBrands(S);
    const strategies = D.SPONSOR_STRATEGIES || [];
    const neg = negState || {};
    const curBrand = brandId || neg.brandId || (brands[0] && brands[0].id) || 'peripheral';
    const curStrat = strategies.find((s) => s.id === (neg.strategy || 'safe')) || strategies[0] || { id: 'safe', name: '保底长约' };
    const intensity = Math.max(70, Math.min(160, Math.round(Number(neg.intensity) || 100)));
    const round = Math.max(1, Math.min(2, Math.round(Number(neg.round) || 1)));
    const offer = neg.offer || null;
    const feedback = neg.feedback || '选择品牌与谈判策略，拖动报价强度滑块后发起报价。';
    const active = E.getActiveContracts(S);

    const brandCards = brands.map((b) => {
      const sel = b.id === curBrand;
      const weeklyRange = `${Math.round(b.baseWeekly * 0.7)}–${Math.round(b.baseWeekly * 1.6)} 万/周`;
      const tag = b.unlocked ? `<span class="v12-tag good">可谈判</span>` : `<span class="v12-tag warn">需声望 ${b.reqRep} / 粉丝 ${b.minFanbase} / S${b.minSeason}</span>`;
      return `<div class="v12-brand-card ${sel ? 'selected' : ''} ${b.unlocked ? '' : 'locked'}" data-action="negSelectBrand" data-brand="${esc(b.id)}">
        <div class="v12-neg-row"><span class="v12-brand-name">${esc(b.name)}</span><span class="v12-tag">T${b.tier} · ${esc(b.tone || '')}</span></div>
        <div class="v12-brand-weekly">${weeklyRange}</div>
        <div class="v12-brand-meta">${tag}</div>
        <div class="v12-note">${esc(b.desc)}</div>
      </div>`;
    }).join('');

    const stratCards = strategies.map((st) => {
      const sel = st.id === curStrat.id;
      return `<div class="v12-strategy-card ${sel ? 'selected' : ''}" data-action="negSelectStrategy" data-strategy="${esc(st.id)}">
        <div class="v12-strategy-name">${esc(st.name)} <span class="v12-tag ${sel ? 'gold' : ''} sm">${st.years} 年 · ${Math.round(st.weeklyMul * 100)}% 周薪</span></div>
        <div class="v12-strategy-desc">${esc(st.desc)}</div>
      </div>`;
    }).join('');

    const offerHtml = offer ? `<div class="v12-offer-box">
      <div class="v12-neg-row"><strong>AI 报价 · ${esc(offer.brandName || (brands.find((b) => b.id === offer.brandId) || {}).name || curBrand)}</strong><span class="v12-tag ${offer.status === 'proposed' ? 'gold' : 'warn'}">${offer.round === 2 ? '第 2 轮' : '第 1 轮'} · ${esc((strategies.find((s) => s.id === offer.strategy) || curStrat).name)}</span></div>
      <div class="v12-offer-grid">
        <div class="v12-offer-kv"><div class="k">周薪</div><div class="v">${fmt(offer.weekly)} 万</div></div>
        <div class="v12-offer-kv"><div class="k">年限</div><div class="v">${offer.years} 年</div></div>
        <div class="v12-offer-kv"><div class="k">违约金</div><div class="v">${fmt(offer.buyout)} 万</div></div>
        <div class="v12-offer-kv"><div class="k">价格系数</div><div class="v">×${Number(offer.priceRatio || 1).toFixed(2)}</div></div>
      </div>
      ${offer.clause ? `<div class="v12-clause-line">${icon('shield', 12)} 成绩条款：<b>${esc(offer.clause.label)}</b> · 未达标周扣 ${Math.round(offer.clause.penalty * 100)}%（S${offer.seasonStart}–S${offer.seasonEnd}）</div>` : ''}
    </div>` : `<div class="v12-lore-empty">尚未取得报价，点击「发起报价」开始第 1 轮谈判。</div>`;

    const body = `<div class="v12-neg-wrap v12-root">
      <div class="v12-neg-row"><span class="v12-note">俱乐部声望 ${(U.TEAM_INDEX[S.clubId] || {}).rep || 0} · 粉丝 ${Math.round(S.fanbase || 0)} · 舆论 ${Math.round(op.publicSentiment)} · 满意度 ${Math.round(op.sponsorSatisfaction)}% · 生效合同 ${active.length}/2</span><span class="v12-tag gold">第 ${round}/2 轮报价</span></div>
      <div class="v12-neg-brands">${brandCards}</div>
      <div class="v12-neg-panel">
        <div class="v12-neg-row"><strong>谈判策略</strong><span class="v12-note">三策略对应不同年限、违约金与条款惩罚</span></div>
        <div class="v12-neg-strategies" style="margin-top:8px">${stratCards}</div>
        <div class="v12-slider-row" style="margin-top:10px">
          <span class="v12-note">报价强度</span>
          <input type="range" min="70" max="160" step="5" value="${intensity}" data-field="negIntensity" aria-label="报价强度" />
          <b class="v12-brand-weekly" style="font-size:14px">×${(intensity / 100).toFixed(2)}</b>
        </div>
        <div class="v12-note" style="margin-top:6px">最终周薪夹逼在基础价的 70%–160%；报价过高将触发 AI 还价或拒绝，过高条款强度会加重未达标扣减。</div>
      </div>
      <div class="v12-offer-box" style="margin-top:0;background:var(--panel-2);border-color:var(--line)">
        <div class="v12-neg-row"><strong>谈判反馈</strong><span class="v12-tag">每周每品牌每轮限谈 1 次</span></div>
        <div class="v12-note" style="margin-top:4px">${esc(feedback)}</div>
      </div>
      ${offerHtml}
    </div>`;
    return shell({
      kicker: 'SPONSOR NEGOTIATION · V1.2',
      title: '商务谈判',
      body: body,
      foot: `<button class="btn ghost" data-action="closeModal">${icon('close', 15)} 放弃</button>
        <button class="btn ghost" data-action="sponsorOffer" ${round > 2 ? 'disabled' : ''}>${icon('bolt', 15)} ${round === 1 ? '发起报价' : '再谈一次（第 2 轮）'}</button>
        <button class="btn primary" data-action="sponsorAccept" ${offer ? '' : 'disabled'}>${icon('check', 15)} 确认签约</button>`
    });
  }

  /* ------------------------------ v1.2 战术暂停 / 局间换人 / 赛后采访 ------------------------------ */
  function pauseTacticModal(S, series) {
    const opts = D.TACTICAL_PAUSE_OPTIONS || [];
    const isHome = series && series.homeId === S.clubId;
    const myTac = (series && series.pregame && (isHome ? series.pregame.homeTactics : series.pregame.awayTactics)) || S.tactics;
    const oppTac = (series && series.pregame && (isHome ? series.pregame.awayTactics : series.pregame.homeTactics)) || {};
    let tip = '';
    try { tip = E.tacticalTip(oppTac.style, oppTac.focus, myTac.style) || ''; } catch (e) { tip = ''; }
    const used = !!(series && series.pauseUsed);
    const body = `<div class="v12-choice-list v12-root">
      <div class="v12-note">每场 BO5 仅限 1 次战术暂停，不占用每局 2 点临场指挥；选择后立刻注入当前局并重算后续对局。</div>
      ${tip ? `<div class="v12-clause-line">${icon('info', 12)} 战术板推荐：${esc(tip)}</div>` : ''}
      ${opts.map((o) => `<button class="v12-choice-card" data-action="pauseTacticChoice" data-id="${esc(o.id)}" ${used ? 'disabled' : ''}>
        <div class="v12-choice-title">${icon('bolt', 14)} ${esc(o.name)} <span class="v12-tag gold">相位 +${o.phase} · 经济 +${o.gold}</span></div>
        <div class="v12-choice-desc">${esc(o.desc)}</div>
      </button>`).join('')}
      ${used ? '<div class="v12-note">本系列赛已使用战术暂停。</div>' : ''}
    </div>`;
    return shell({ kicker: 'TACTICAL PAUSE · 1/1', title: '战术暂停板', body,
      foot: `<button class="btn ghost" data-action="closeModal">${icon('close', 15)} 暂不调整</button>` });
  }
  function substitutionModal(S, series) {
    const side = series && series.homeId === S.clubId ? 'home' : series && series.awayId === S.clubId ? 'away' : null;
    const lineup = (series && series.lineups && side && series.lineups[side]) || {};
    const roster = E.getUserRoster(S) || [];
    const foreignStarters = D.ROLES.filter((r) => {
      const p = roster.find((x) => x.id === lineup[r]);
      return p && p.foreign;
    }).length;
    const blocks = D.ROLES.map((role) => {
      const cur = roster.find((x) => x.id === lineup[role]);
      const cands = roster.filter((p) => p.id !== lineup[role] && p.role === role && numOrCli(p.injuryWeeks) === 0)
        .concat(roster.filter((p) => p.id !== lineup[role] && p.role !== role && numOrCli(p.injuryWeeks) === 0))
        .filter((p, i, arr) => arr.indexOf(p) === i).slice(0, 4);
      return `<div class="v12-sub-block">
        <div class="v12-neg-row"><strong>${D.ROLE_META[role].name}</strong><span class="v12-note">当前首发 ${esc(cur ? cur.name : '—')} · OVR ${cur ? cur.ovr : '—'}</span></div>
        <div class="v12-sub-grid" style="margin-top:6px">${cands.map((p) => {
          const foreignFull = !!p.foreign && foreignStarters >= 2;
          return `<button class="v12-sub-player" data-action="substitutePlayer" data-role="${role}" data-pid="${esc(p.id)}" ${foreignFull ? 'disabled' : ''}>
            <span>${esc(p.name)} <span class="starter">${p.role === role ? '本位置' : '客串'}</span></span>
            <small>OVR ${p.ovr} · 状态 ${Math.round(p.form)} · 体能 ${Math.round(p.stamina)}${p.foreign ? ' · 外援' : ''}${foreignFull ? ' · 外援已满' : ''}</small>
          </button>`;
        }).join('') || '<div class="v12-note">暂无健康替补</div>'}</div>
      </div>`;
    }).join('');
    return shell({ kicker: 'LOBBER ROOM · BO5', title: '局间换人',
      body: `<div class="v12-choice-list v12-root"><div class="v12-note">换人后同步更新首发与模拟上下文，并重算后续对局；已结束对局的数据保持原归属。外援首发上限 2 人，伤病选手不可上场。</div>${blocks}</div>`,
      foot: `<button class="btn ghost" data-action="closeModal">${icon('close', 15)} 保持阵容</button>` });
  }
  function numOrCli(v) { const n = Number(v); return Number.isFinite(n) ? n : 0; }
  function interviewModal(S, series) {
    const chs = D.INTERVIEW_CHOICES || [];
    const body = `<div class="v12-choice-list v12-root">
      <div class="v12-note">赛后发布会三选一：表态即时影响舆论口碑、粉丝热度、董事会信心与全队士气，并在 1–2 周后触发舆论回访。</div>
      ${chs.map((c) => `<button class="v12-choice-card" data-action="interviewChoice" data-id="${esc(c.id)}">
        <div class="v12-choice-title">${icon('mic', 14)} ${esc(c.name)} <span class="v12-tag gold">舆论 +${c.sentiment}</span></div>
        <div class="v12-choice-desc">${esc(c.desc)}</div>
        <div class="v12-choice-effects">
          <span class="mk-chip ${c.fan >= 0 ? 'good' : 'bad'}">粉丝 ${c.fan >= 0 ? '+' : ''}${c.fan}</span>
          <span class="mk-chip ${c.board >= 0 ? 'good' : 'bad'}">信心 ${c.board >= 0 ? '+' : ''}${c.board}</span>
          <span class="mk-chip good">士气 +${c.morale}</span>
        </div>
      </button>`).join('')}
    </div>`;
    return shell({ kicker: 'POST-MATCH INTERVIEW', title: '赛后采访',
      body, foot: `<button class="btn ghost" data-action="closeModal">${icon('close', 15)} 跳过采访</button>` });
  }

  /* ------------------------------ 欢迎入队小动画（Welcome） ------------------------------ */
  function arrivalModal(S, snap) {
    const s = snap || {};
    const p = s.player || {};
    const type = s.type || 'transfer';
    const isPromotion = type === 'promotion';
    const isYouth = type === 'youth';
    const club = s.clubName || (U.TEAM_INDEX[S && S.clubId] ? U.TEAM_INDEX[S.clubId].name : '俱乐部');
    const role = s.role || p.role || 'MID';
    const roleMeta = D.ROLE_META[role] || D.ROLE_META.MID;
    const staticMode = typeof document !== 'undefined' && document.body && document.body.classList.contains('reduce-motion');
    const letters = ['W', 'E', 'L', 'C', 'O', 'M', 'E'];
    const feeLabel = isPromotion ? '转正签约' : '转会费';
    const termsHtml = isYouth
      ? (s.noFee
        ? `<span class="ar-term"><em>阶段</em><b>三队 → 二队</b></span><span class="ar-term"><em>潜力</em><b>${s.potential || p.potential || 0}</b></span><span class="ar-term"><em>所属</em><b>${esc(s.teamLabel || '二队梯队')}</b></span>`
        : `<span class="ar-term"><em>签约费</em><b>${fmt(s.fee || 0)} 万</b></span><span class="ar-term"><em>潜力</em><b>${s.potential || p.potential || 0}</b></span><span class="ar-term"><em>所属</em><b>${esc(s.teamLabel || '青训梯队')}</b></span>`)
      : `<span class="ar-term"><em>${feeLabel}</em><b>${fmt(s.fee || 0)} 万</b></span><span class="ar-term"><em>年薪</em><b>${fmt(s.salary || p.salary || 0)} 万</b></span><span class="ar-term"><em>合同</em><b>${s.years || p.contractYears || 1} 年</b></span>`;
    const source = s.source || (isPromotion ? '青训梯队晋升一队' : isYouth ? '青训试训签约 · 梯队' : (s.fromName ? `自 ${s.fromName} 加盟` : '自由市场加盟'));
    const quote = isPromotion
      ? '从青训营到一队更衣室，这一刻属于天赋与坚持'
      : isYouth
        ? '欢迎来到青训梯队，故事从今天正式开始'
        : `新战袍已就绪，与 ${club} 一起奔赴下一座奖杯`;
    const body = `<div class="ar-stage ${staticMode ? 'ar-static' : ''} ar-${type}">
      <div class="ar-spotlight"></div>
      <div class="ar-crest">${crest(S && S.clubId, 220)}</div>
      <div class="ar-ring"></div>
      <div class="ar-particles">${Array.from({ length: 16 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>
      <div class="ar-frame">
        <div class="ar-kicker">${icon('star', 13)} ${esc(club)} · ${s.year || ''} NEW ARRIVAL</div>
        <div class="ar-cn">欢迎入队</div>
        <div class="ar-portrait">${avatar(p, 90)}</div>
        <div class="ar-welcome">${letters.map((ch) => `<span>${ch}</span>`).join('')}</div>
        <div class="ar-name">${esc(s.name || p.name || '')}</div>
        <div class="ar-sub">${esc(roleMeta.name)} · OVR ${s.ovr || p.ovr || 0} · ${s.age || p.age || 0} 岁${isYouth || isPromotion ? ` · 潜力 ${s.potential || p.potential || 0}` : ''}</div>
        <div class="ar-terms">${termsHtml}</div>
        <div class="ar-quote">${esc(quote)}</div>
        <div class="ar-sign">${esc(source)} · 官宣加盟 ${esc(club)}</div>
      </div>
      <div class="ar-progress"><i></i></div>
    </div>`;
    return shell({
      kicker: 'ARRIVAL VIDEO · 欢迎入队', title: 'Welcome', body,
      bodyCls: 'arrival-body',
      foot: `<span class="foot-hint">${icon('info', 14)} 官宣完成 · 动画结束自动关闭</span><button class="btn ghost sm" data-action="replayArrival">${icon('refresh', 14)} 重播</button><button class="btn primary sm" data-action="closeModal">${icon('check', 14)} 跳过</button>`
    });
  }

  /* ------------------------------ 离队致谢小动画（Thank You） ------------------------------ */
  function farewellModal(S, snap) {
    const s = snap || {};
    const p = s.player || {};
    const isSale = s.type === 'sale';
    const club = s.clubName || (U.TEAM_INDEX[S && S.clubId] ? U.TEAM_INDEX[S.clubId].name : '俱乐部');
    const dest = s.destName || (isSale ? '新的俱乐部' : '自由市场');
    const role = s.role || p.role || 'MID';
    const roleMeta = D.ROLE_META[role] || D.ROLE_META.MID;
    const seasons = Math.max(1, s.seasons || 1);
    const staticMode = typeof document !== 'undefined' && document.body && document.body.classList.contains('reduce-motion');
    const letters = ['T', 'H', 'A', 'N', 'K', '&nbsp;', 'Y', 'O', 'U'];
    const body = `<div class="fw-stage ${staticMode ? 'fw-static' : ''} ${isSale ? 'fw-sale' : 'fw-release'}">
      <div class="fw-spotlight"></div>
      <div class="fw-crest">${crest(S && S.clubId, 210)}</div>
      <div class="fw-particles">${Array.from({ length: 14 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>
      <div class="fw-frame">
        <div class="fw-kicker">${icon('heart', 13)} ${esc(club)} · ${s.year || ''} SEASON</div>
        <div class="fw-portrait">${avatar(p, 90)}</div>
        <div class="fw-thanks">${letters.map((ch) => `<span>${ch}</span>`).join('')}</div>
        <div class="fw-name">${esc(s.name || p.name || '')}</div>
        <div class="fw-sub">${esc(roleMeta.name)} · 效力 ${seasons} 季 · ${s.games || 0} 场出场${s.wins ? ` · ${s.wins} 胜` : ''}${s.mvps ? ` · ${s.mvps} 次 MVP` : ''}${s.titles ? ` · ${s.titles} 冠` : ''}</div>
        <div class="fw-quote">${isSale ? `从今日起，奔赴 ${esc(dest)} 继续追逐召唤师杯` : '合同已买断，下一站由自己书写'}</div>
        <div class="fw-sign">${isSale ? `转会费 ${fmt(s.fee || 0)} 万` : `买断费 ${fmt(s.fee || 0)} 万`} · 感谢你曾为 ${esc(club)} 而战</div>
      </div>
      <div class="fw-progress"><i></i></div>
    </div>`;
    return shell({
      kicker: 'FAREWELL VIDEO · 离队致谢', title: 'Thank You', body,
      bodyCls: 'farewell-body',
      foot: `<span class="foot-hint">${icon('info', 14)} ${isSale ? '转会已完成' : '买断已完成'} · 动画结束自动关闭</span><button class="btn ghost sm" data-action="replayFarewell">${icon('refresh', 14)} 重播</button><button class="btn primary sm" data-action="closeModal">${icon('check', 14)} 跳过</button>`
    });
  }

  global.RiftModals = {
    shell, patchNotesSwitcher, onboardingModal, youthDetailModal, eventModal, eventOutcomeModal, lineupPickerModal, playerDetailModal, offerModal,
    confirmModal, scoutModal, simLabModal, teamInfoModal, regularEndModal, roundReadyModal, seasonSummaryModal,
    newSeasonConfirmModal, newSeasonModal, savesModal, helpModal, patchNotesModal, patchNotes121Modal, patchNotes122Modal, patchNotes123Modal, patchNotes124Modal, patchNotes125Modal, reviewModal, reviewModulesHTML, promotionCeremonyModal, ldlLineupModal, ldlStandingsModal, ldlSeasonFinaleModal, ldlHonorsModal, demandModal, settingsModal, voicePackSectionHTML, ttsVoiceOptionsHTML, gameDetailHTML, miniDuel, clubDetailModal, renameYouthModal, renamePlayerModal, identityAuditModal, arrivalModal, farewellModal, intlReportModal, riotPatchModal, trophyCeremonyModal, historyLoreModal, sponsorNegotiationModal, pauseTacticModal, substitutionModal, interviewModal, INTL_STAGE
  };
})(typeof window !== 'undefined' ? window : globalThis);
