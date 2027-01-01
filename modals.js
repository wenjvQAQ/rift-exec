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
      ${(p.devLog || []).length ? `<div class="pd-devlog"><span class="al-label">成长轨迹（最近 ${(p.devLog || []).length} 次记录）</span><div class="devlog-row">${(p.devLog || []).map((d) => `<span class="devlog-chip ${d.brk ? 'brk' : ''} ${d.after - d.before >= 1 ? 'big' : ''}" title="第 ${d.season} 赛季第 ${d.week} 周：能力 ${d.before} → ${d.after}">S${d.season}·W${d.week} ${d.after - d.before >= 0 ? '+' : ''}${(d.after - d.before).toFixed(1)}${d.brk ? ' ✦突破' : ''}</span>`).join('')}</div></div>` : ''}
      <p class="modal-note">${icon('info', 14)} ${p.ready ? `已达晋升条件（能力 ≥ ${info.promoteMinOvr}、年满 ${info.promoteMinAge} 岁），可在青训体系页晋升至一队。` : `晋升条件：年满 ${info.promoteMinAge} 岁且能力达到 ${info.promoteMinOvr}（当前 ${p.ovr}，还差 ${Math.max(0, info.promoteMinOvr - p.ovr)}）。每周随比赛日自动成长，也可用「重点特训」加速。`}</p>`;
    return shell({
      kicker: 'YOUTH ACADEMY', title: '青训选手档案', body, bodyCls: 'player-body',
      foot: `<button class="btn ghost" data-action="openRenameYouth" data-pid="${p.id}">${icon('user', 15)} 修改 ID</button><button class="btn ghost" data-action="focusTrainYouth" data-pid="${p.id}">${icon('bolt', 15)} 重点特训 · ${D.YOUTH.specialTrainCost} 万</button><button class="btn primary" data-action="closeModal">关闭</button>`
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

  function playerDetailModal(S, pid) {
    const roster = E.getUserRoster(S);
    const p = roster.find((x) => x.id === pid);
    if (!p) return '';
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
    const body = `<div class="pd-head">
        <div class="pd-id">${avatar(p, 64)}<div><div class="pd-name"><h3>${esc(p.name)}</h3>${ovrBadge(p.ovr)}</div><p>${D.ROLE_META[p.role].name} · ${p.age} 岁 · 潜力 ${p.potential} · 身价 ${fmt(p.value)} 万</p></div></div>
        <div class="pd-tags">
          ${isStarter ? `<span class="pill gold">${roleBadge(starterRole, { short: true })} 当前首发</span>` : '<span class="pill subtle">替补席</span>'}
          ${p.contractYears <= 1 ? `<span class="pill warn">合同年 · 赛季末到期</span>` : `<span class="pill subtle">合同剩 ${p.contractYears} 年</span>`}
          ${p.injuryWeeks > 0 ? `<span class="pill loss">伤停 ${p.injuryWeeks} 场</span>` : ''}
          ${U.originTag(p) ? `<span class="pill subtle">${U.originTag(p)}</span>` : ''}
        </div>
      </div>
      <div class="pd-grid">
        <div class="pd-col">
          <div class="pd-box">
            <div class="pd-box-head"><span>能力属性</span><small>综合能力 ${p.ovr} · 潜力上限 ${p.potential}</small></div>
            <div class="pd-attrs">${attrs}</div>
          </div>
          <div class="pd-box">
            <div class="pd-box-head"><span>竞技状态</span></div>
            <div class="pd-state">
              <div><span>状态</span><b class="f-${fm.cls}">${fm.arrow} ${Math.round(p.form)} · ${fm.label}</b></div>
              <div><span>士气</span>${bar(p.morale, U.moraleTone(p.morale))}<b>${Math.round(p.morale)}</b></div>
              <div><span>体能</span>${bar(p.stamina, V.valTone(p.stamina))}<b>${Math.round(p.stamina)}</b></div>
            </div>
            <p class="pd-note">状态影响实战评分约 ±4.5；士气约 ±2；体能低于 70 后每点额外扣分。士气低于 38 会拒绝续约谈判。</p>
          </div>
          <div class="pd-box">
            <div class="pd-box-head"><span>选手特质与英雄池</span></div>
            <div class="pd-trait"><span class="trait-glyph">${esc(trait.glyph)}</span><div><strong>${esc(trait.name)}</strong><p>${esc(trait.desc)}</p></div></div>
            <div class="pd-champs">${p.champs.map((c) => `<span class="champ-chip">${esc(c)}</span>`).join('')}</div>
          </div>
        </div>
        <div class="pd-col">
          <div class="pd-box">
            <div class="pd-box-head"><span>合同与薪资</span></div>
            <div class="pd-contract">
              <div><span>合同年限</span><b>${p.contractYears} 年</b></div>
              <div><span>年薪</span><b>${fmt(p.salary)} 万</b></div>
              <div><span>市场身价</span><b>${fmt(p.value)} 万</b></div>
              <div><span>期望年薪</span><b>${fmt(E.expectedSalary(p))} 万</b></div>
              <div><span>注册归属</span><b>${esc(U.originLabel(p))}</b></div>
              <div><span>外援名额</span><b>${p.foreign ? '占用（首发上限 2 名）' : '不占用'}</b></div>
            </div>
            <div class="pd-renew-title">续约报价 <small>${p.morale < 38 ? '士气不足，球员拒绝谈判' : '球员愿意听取报价，点击即生效'}</small></div>
            <div class="renew-grid">${renewBtns}</div>
          </div>
          <div class="pd-box">
            <div class="pd-box-head"><span>本赛季数据</span></div>
            ${stats && stats.games ? `<div class="pd-season">
              <div><span>出场</span><b>${stats.games}</b></div>
              <div><span>K / D / A</span><b>${stats.kills} / ${stats.deaths} / ${stats.assists}</b></div>
              <div><span>场均评分</span><b>${(stats.ratingSum / stats.games).toFixed(2)}</b></div>
              <div><span>MVP 次数</span><b>${stats.mvps}</b></div>
            </div>` : `<div class="empty-inline">${icon('info', 15)} 本赛季尚未出场，数据会在正式比赛后累计。</div>`}
            <div class="pd-career">
              <div class="pd-box-head"><span>生涯履历</span></div>
              ${(() => {
                const runs = [];
                const rc = p.realCareer || [];
                rc.forEach((c) => {
                  const last = runs[runs.length - 1];
                  if (last && last.teamId === c.teamId && c.year === last.to + 1) last.to = c.year;
                  else runs.push({ from: c.year, to: c.year, teamId: c.teamId });
                });
                const realHtml = runs.length ? `<div class="career-real"><span class="career-label">${icon('shield', 12)} 真实履历</span><div class="career-chips">${runs.map((r) => {
                  const tm = U.TEAM_INDEX[r.teamId] || (D.TEAMS || []).find((t) => t.id === r.teamId);
                  const hc = tm && D.clubAtYear ? D.clubAtYear(tm, r.from) : null;
                  const label = (hc && hc.code) || (tm && (tm.code || tm.id)) || r.teamId;
                  const fullName = (hc && hc.name) || (tm ? tm.name : r.teamId);
                  return `<span class="career-chip" title="${esc(fullName)}">${r.from === r.to ? r.from : r.from + '-' + r.to} ${esc(label)}</span>`;
                }).join('')}</div></div>` : '';
                const career = p.career || [];
                const gameHtml = career.length ? `<div class="career-game"><span class="career-label">${icon('clock', 12)} 游戏内履历</span><table class="career-table"><thead><tr><th>赛季</th><th>球队</th><th>出场</th><th>战绩</th><th>MVP</th><th>场均评分</th></tr></thead><tbody>${career.slice().reverse().map((c) => {
                  const tm = c.teamId ? U.TEAM_INDEX[c.teamId] : null;
                  return `<tr><td class="num">S${c.season} · ${c.year}</td><td>${tm ? esc(tm.name) : '自由球员'}</td><td class="num">${c.games}</td><td class="num">${c.wins} 胜</td><td class="num">${c.mvps ? '×' + c.mvps : '—'}</td><td class="num">${c.avg ? c.avg.toFixed(2) : '—'}</td></tr>`;
                }).join('')}</tbody></table></div>` : '';
                if (!runs.length && !career.length) return `<div class="empty-inline">${icon('info', 15)} 新秀赛季，还没有可追溯的履历记录。</div>`;
                return realHtml + gameHtml;
              })()}
            </div>
          </div>
          ${(() => {
            const ra = E.retirementAssessment(S, p);
            const tone = ra.level === 'imminent' ? 'bad' : ra.level === 'high' ? 'mid' : 'good';
            return `<div class="pd-box retire-box r-${ra.level}">
              <div class="pd-box-head"><span>生涯规划 · 退役倾向</span><small>退役概率参考 ${Math.round(ra.probability * 100)}%（赛季末综合评估）</small></div>
              <div class="pd-retire-meter"><b>${esc(ra.label)}</b>${bar(Math.min(100, ra.score), tone)}</div>
              <div class="pd-career-facts"><span>生涯巅峰 OVR <b>${ra.peakOvr}</b></span><span>已征战约 <b>${ra.proYears}</b> 季</span><span>累计冠军 <b>${p.titles || 0}</b></span><span>累计伤停 <b>${Math.round(p.injuryCareer || 0)}</b> 周</span></div>
              <div class="retire-factors">${ra.factors.slice(0, 5).map((f) => `<span class="mk-chip">${esc(f)}</span>`).join('')}</div>
              ${p.age >= 24 ? `<p class="pd-note" style="margin-top:7px">退役由选手个人意愿驱动；你也可以主动与其商议提前挂靴（放弃剩余薪资，无需买断费）。</p><button class="btn ghost sm" data-action="negotiateRetire" data-pid="${p.id}" ${roster.length <= D.MIN_ROSTER ? 'disabled' : ''}>${icon('shield', 14)} 商议提前退役</button>` : `<p class="pd-note" style="margin-top:7px">选手未满 24 岁，处于职业上升期，正常情况下不会考虑退役。</p>`}
            </div>`;
          })()}
          <div class="pd-box danger-zone">
            <div class="pd-box-head"><span>合同操作</span></div>
            <p class="pd-note">买断合同需要一次性支付 <b>${fmt(buyout)} 万</b>（剩余年薪 × 年限 × 35%），球员将进入自由市场，团队默契 -3。大名单至少保留 5 人。</p>
            <button class="btn ghost sm danger" data-action="releasePlayer" data-pid="${p.id}">${icon('trash', 14)} 买断并解约</button>
          </div>
        </div>
      </div>`;
    const foot = `<button class="btn ghost" data-action="closeModal">关闭</button>
      ${!isStarter && p.injuryWeeks === 0 ? `<button class="btn primary" data-action="startSub" data-pid="${p.id}">${icon('arrowUp', 15)} 设为首发（${D.ROLE_META[p.role].name}）</button>` : ''}`;
    return shell({ kicker: 'PLAYER PROFILE', title: '选手详情', body, foot, bodyCls: 'player-modal-body' });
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
    const homeId = ps ? ps.homeId : S.clubId;
    const awayId = ps ? ps.awayId : oppId;
    const pv = V.previewForUser(S, homeId, awayId, bestOf, contextOpts);
    const oppCtx = pv.ctxOpp;
    const tip = E.tacticalTip(oppCtx.tactics.style, oppCtx.tactics.focus, S.tactics.style);
    const lineupRows = D.ROLES.map((r) => {
      const p = oppCtx.players[r];
      if (!p) return '';
      const fm = formMeta(p.form);
      const off = p.role !== r;
      return `<div class="scout-row">${roleBadge(r, { short: true })}${avatar(p, 30)}<span class="sr-name"><strong>${esc(p.name)}</strong><small>${off ? '客串' : '本位'} · ${esc((D.TRAITS[p.trait] || D.TRAITS.none).name)}</small></span><span class="sr-ovr">${p.ovr}</span><span class="sr-eff">实战 ${(oppCtx.eff[r] || 0).toFixed(1)}</span><span class="f-${fm.cls} sr-form">${fm.arrow}</span></div>`;
    }).join('');
    const body = `<div class="scout-hero">
        <div class="scout-teams">
          <div class="st-team">${crestBox(S.clubId, 46)}<div><strong>${esc(team.name)}</strong><small>${D.STYLES[S.tactics.style].name} · ${D.FOCUSES[S.tactics.focus].name}</small></div></div>
          <div class="st-prob"><b>${Math.round(pv.prob * 100)}<small>%</small></b><span>${bestOf === 5 ? 'BO5' : 'BO3'} 晋级/取胜概率</span></div>
          <div class="st-team right"><div><strong>${esc(opp.name)}</strong><small>${D.STYLES[oppCtx.tactics.style].name} · ${D.FOCUSES[oppCtx.tactics.focus].name}</small></div>${crestBox(oppId, 46)}</div>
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
              <div><span>比赛节奏</span><b>${D.TEMPOS[oppCtx.tactics.tempo].glyph} ${D.TEMPOS[oppCtx.tactics.tempo].name}</b></div>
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
    const t = U.TEAM_INDEX[teamId];
    if (!t) return '';
    const ctx = E.getTeamMatchContext(S, teamId);
    const st = E.getStandings(S).find((x) => x.teamId === teamId) || { rank: 12, wins: 0, losses: 0, gameDiff: 0, recent: [] };
    const rows = D.ROLES.map((r) => {
      const p = ctx.players[r];
      if (!p) return '';
      const fm = formMeta(p.form);
      return `<tr>
        <td>${roleCell(r)}</td>
        <td><div class="tbl-player">${avatar(p, 28)}<div><strong>${esc(p.name)}</strong><small>${p.age} 岁 · ${esc((D.TRAITS[p.trait] || D.TRAITS.none).name)}</small></div></div></td>
        <td class="num"><b>${p.ovr}</b> <small class="muted">/ ${p.potential}</small></td>
        <td class="num">${ctx.fit ? '' : ''}${(ctx.eff[r] || 0).toFixed(1)}</td>
        <td><span class="f-${fm.cls}">${fm.arrow} ${Math.round(p.form)}</span></td>
        <td>${bar(p.stamina, V.valTone(p.stamina), { cls: 'w-56' })}</td>
      </tr>`;
    }).join('');
    const body = `<div class="team-modal-head" style="--tc:${t.colors.primary}">
        ${crest(teamId, 64)}
        <div><span class="kicker">${t.en}</span><h3>${esc(t.name)} <small>${t.id} · ${esc(t.city)}</small></h3><p>${esc(t.desc)}</p><div class="tm-tags"><span class="pill subtle">${esc(t.tierLabel)}</span><span class="pill subtle">常规赛第 ${st.rank} 名 · ${st.wins} 胜 ${st.losses} 负</span><span class="pill subtle">协作 ${Math.round(ctx.synergy)} · 契合 ${ctx.fit.overall}</span></div></div>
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
              <div><span>体系</span><b style="color:${D.STYLES[ctx.tactics.style].color}">${D.STYLES[ctx.tactics.style].glyph} ${D.STYLES[ctx.tactics.style].name}</b></div>
              <div><span>资源重心</span><b>${D.FOCUSES[ctx.tactics.focus].glyph} ${D.FOCUSES[ctx.tactics.focus].name}</b></div>
              <div><span>比赛节奏</span><b>${D.TEMPOS[ctx.tactics.tempo].glyph} ${D.TEMPOS[ctx.tactics.tempo].name}</b></div>
            </div>
          </div>
          <div class="pd-box">
            <div class="pd-box-head"><span>近期状态</span></div>
            <div class="tm-form">${U.formDots(st.recent.join(''), 5)}<span>近 5 场 ${st.recent.slice(-5).filter((x) => x === 'W').length} 胜 · 小分 ${st.gameDiff > 0 ? '+' : ''}${st.gameDiff}</span></div>
          </div>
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
          <div class="sum-tags"><span class="pill ${sum.objectivesMetCount >= 2 ? 'win' : 'loss'}">目标达成 ${sum.objectivesMetCount}/3</span><span class="pill subtle">常规赛第 ${sum.userRegRank} 名</span><span class="pill subtle">奖金 +${fmt(sum.prize)} 万</span><span class="pill ${sum.boardDelta >= 0 ? 'win' : 'loss'}">董事会 ${sum.boardDelta >= 0 ? '+' : ''}${sum.boardDelta}</span></div>
        </div>
        <div class="sum-champ">${crest(sum.championId, 58)}<div><small>总冠军</small><strong>${esc(champ.name)}</strong><span>总决赛 ${esc(sum.finalsScore)} · vs ${esc(U.TEAM_INDEX[sum.runnerUpId].name)}</span></div></div>
      </div>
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
            <div class="award-row"><span class="aw-ico">${icon('star', 17)}</span><div><small>常规赛 MVP</small><strong>${esc(awards.mvp.name)}</strong><span>${esc(awards.mvp.teamName)} · ${D.ROLE_META[awards.mvp.role].name} · 能力 ${awards.mvp.ovr}</span></div></div>
            <div class="award-row"><span class="aw-ico gold">${icon('medal', 17)}</span><div><small>总决赛 MVP</small><strong>${esc(awards.finalsMvp.name)}</strong><span>${esc(awards.finalsMvp.teamName)} · ${D.ROLE_META[awards.finalsMvp.role].name}</span></div></div>
            <div class="award-row"><span class="aw-ico green">${icon('bolt', 17)}</span><div><small>最佳新秀</small><strong>${esc(awards.young.name)}</strong><span>${esc(awards.young.teamName)} · ${awards.young.age} 岁 · 能力 ${awards.young.ovr} / 潜力 ${awards.young.potential}</span></div></div>
          </div>
          <div class="all-league"><span class="al-label">赛季最佳阵容</span><div>${allLeague}</div></div>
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
    const t = U.TEAM_INDEX[teamId];
    if (!t) return '';
    const league = D.leagueForYear('lpl', year);
    const hist = global.RiftRosters && global.RiftRosters.get ? global.RiftRosters.get(teamId, year) : null;
    const rosterRows = D.ROLES.map((r) => {
      const name = hist ? hist[r] : null;
      return `<tr>
        <td>${roleCell(r)}</td>
        ${name
          ? `<td><div class="tbl-player"><span class="tbl-roster-name"><strong>${esc(name)}</strong></span></div></td><td class="muted" style="border:none"><small>真实首发</small></td>`
          : `<td colspan="2" class="muted"><small>该年份暂无真实首发记录，开局将按名录随机生成。</small></td>`}
      </tr>`;
    }).join('');
    const fact = (label, value) => `<div class="cd-fact"><span>${esc(label)}</span><b>${value}</b></div>`;
    const side = `<div class="pd-box">
        <div class="pd-box-head"><span>俱乐部档案</span></div>
        <div class="cd-facts">
          ${fact('纸面战力', `<span class="num">${Number(t.baseOvr || 0).toFixed(1)}</span>`)}
          ${fact('联赛定位', `${esc(t.tierLabel)} · ${'★'.repeat(Math.max(1, Math.round(t.rep || 1)))}`)}
          ${fact('联盟简称', esc(t.code || t.id))}
          ${fact('所在城市', esc(t.city))}
          ${fact('粉丝热度', `<span class="num">${Math.round(t.fanbase || 50)}</span>`)}
          ${fact('战术体系', `${D.STYLES[t.tactics.style].glyph} ${esc(D.STYLES[t.tactics.style].name)}`)}
          ${fact('比赛节奏', `${D.TEMPOS[t.tactics.tempo].glyph} ${esc(D.TEMPOS[t.tactics.tempo].name)}`)}
          ${fact('资源重心', `${D.FOCUSES[t.tactics.focus].glyph} ${esc(D.FOCUSES[t.tactics.focus].name)}`)}
          ${fact('主场', esc(t.arena || '—'))}
          ${fact('赛季目标', esc(D.TARGET_FINISH_LABELS[t.targetFinish]))}
        </div>
        <p class="cd-motto">“${esc(t.motto)}”</p>
      </div>`;
    const body = `<div class="team-modal-head" style="--tc:${t.colors.primary}">
        ${crest(teamId, 64)}
        <div><span class="kicker">${esc(t.en)}</span><h3>${esc(t.name)} <small>${esc(t.code || t.id)} · ${esc(t.city)}</small></h3><p>${esc(t.desc)}</p><div class="tm-tags"><span class="pill subtle">${esc(t.tierLabel)}</span><span class="pill subtle">${esc(league.fullName)} · ${year} 赛季</span></div></div>
      </div>
      <div class="scout-grid">
        <div class="pd-box">
          <div class="pd-box-head"><span>${year} 赛季真实首发</span><small>来源：历年 LPL 真实名单（rosters.js）</small></div>
          <div class="table-wrap"><table class="data-table compact"><thead><tr><th>位置</th><th>选手</th><th></th></tr></thead><tbody>${rosterRows}</tbody></table></div>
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

  /* ------------------------------ 国际赛战报 ------------------------------ */
  const INTL_STAGE_MAP = { 1: '冠军', 2: '亚军', 3: '四强', 4: '八强' };
  function INTL_STAGE(stage) { return INTL_STAGE_MAP[stage] || '参赛'; }

  function intlReportModal(S, gameIdx) {
    const ev = S.lastIntlEvent;
    if (!ev) return '';
    // 注册国际赛队进队伍索引（与联赛队合并，供队标/头像渲染），国际队用官方队标
    U.registerTeams((S.teams || []).concat(ev.teams.map((t) => ({
      id: t.id, code: t.code, name: t.name, en: String(t.name).toUpperCase(),
      colors: t.colors, glyph: String(t.code || t.name).charAt(0), tier: 'B', tierLabel: '国际强队',
      city: t.code || ev.name, intl: true, year: ev.year
    }))));
    const gi = U.clamp(typeof gameIdx === 'number' ? gameIdx : 0, 0, Math.max(0, ev.games.length - 1));
    const bracket = ev.rounds.map((rd) => {
      const rows = rd.matches.map((m) => {
        const a = U.TEAM_INDEX[m.a], b = U.TEAM_INDEX[m.b];
        const wA = m.winnerId === m.a;
        return `<div class="intl-match">
          <span class="${wA ? 'winner' : ''}">${esc(a ? a.name : m.a)}</span>
          <b>${esc(m.scoreText)}</b>
          <span class="${!wA ? 'winner' : ''}">${esc(b ? b.name : m.b)}</span>
        </div>`;
      }).join('');
      return `<div class="intl-round"><span class="intl-round-name">${esc(rd.name)}</span>${rows}</div>`;
    }).join('');
    const userBlock = ev.games.length && ev.userOppId ? gameDetailHTML({ homeId: S.clubId, awayId: ev.userOppId, games: ev.games }, gi, { tabAction: 'intlGameTab' }) : '';
    const body = `<div class="intl-hero">
        <span class="kicker">${ev.year} · ${esc(ev.name)}</span>
        <h3>${ev.championId === S.clubId ? '我们是世界冠军！' : esc(ev.championName) + ' 夺得冠军'}</h3>
        <div class="tm-tags">
          <span class="pill ${ev.userStage === 1 ? 'gold' : 'subtle'}">我方名次：${INTL_STAGE(ev.userStage)}</span>
          ${ev.userOppId ? `<span class="pill subtle">我方战绩 ${esc(ev.userScore)}</span>` : ''}
          <span class="pill subtle">8 队 · 单败淘汰 · BO5</span>
        </div>
      </div>
      <div class="intl-bracket">${bracket}</div>
      ${userBlock ? `<div class="intl-detail"><div class="pd-box-head" style="margin-bottom:8px"><span>我方系列赛详情</span></div><div id="intlDetail">${userBlock}</div></div>` : `<div class="empty-inline">${icon('info', 15)} 本届赛事我方未获得参赛资格。</div>`}`;
    return shell({
      kicker: 'INTERNATIONAL EVENT', title: `${ev.year} ${ev.name} · 完整战报`,
      body, bodyCls: 'intl-body',
      foot: `<button class="btn primary" data-action="closeModal">${icon('check', 15)} 收下这份荣耀</button>`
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
    const c = Object.assign({ reduceMotion: false, autoSave: true, fastLive: false, sfxEnabled: true, sfxVolume: 0.45, ttsEnabled: false, ttsVoiceURI: 'auto', ttsRate: 1.08, ttsPitch: 1.0, ttsVolume: 0.9, customVoiceEnabled: true, customVoiceVolume: 0.85 }, cfg || {});
    const pct = (v) => `${Math.round((Number(v) || 0) * 100)}%`;
    const A = global.RiftAudio;
    const ttsOk = A ? A.isSpeechSupported() : false;
    const body = `<div class="settings-body audio-settings">
      <div class="set-section-title"><h4>基础与节奏</h4></div>
      <label class="set-row"><span><strong>精简动效</strong><small>关闭界面过渡动画，低配设备更流畅</small></span><input type="checkbox" data-setting="reduceMotion" ${c.reduceMotion ? 'checked' : ''}/></label>
      <label class="set-row"><span><strong>自动存档</strong><small>每周比赛结束后自动写入「自动存档」槽位</small></span><input type="checkbox" data-setting="autoSave" ${c.autoSave ? 'checked' : ''}/></label>
      <label class="set-row"><span><strong>快速直播</strong><small>加快实时比赛推进节奏（每步间隔缩短至 35%）</small></span><input type="checkbox" data-setting="fastLive" ${c.fastLive ? 'checked' : ''}/></label>

      <div class="set-section-title"><h4>${icon('volume', 15)} 比赛音效（WebAudio 合成，零外部文件）</h4><button class="btn sm ghost" data-action="testSfx">试听音效</button></div>
      <label class="set-row"><span><strong>启用比赛音效</strong><small>一血、团战、推塔、大龙、远古龙、五杀与胜负各有专属合成音效</small></span><input type="checkbox" data-setting="sfxEnabled" ${c.sfxEnabled ? 'checked' : ''}/></label>
      <label class="set-row range-row"><span><strong>音效音量</strong><small>当前 <b data-set-val="sfxVolume">${pct(c.sfxVolume)}</b></small></span><input type="range" min="0" max="1" step="0.05" value="${c.sfxVolume}" data-setting="sfxVolume"/></label>

      <div class="set-section-title"><h4>${icon('mic', 15)} TTS 语音解说（浏览器本地 Web Speech）</h4><div class="set-head-btns"><button class="btn sm ghost" data-action="refreshVoices">刷新声音</button><button class="btn sm ghost" data-action="testTts">试听解说</button></div></div>
      <label class="set-row"><span><strong>启用语音解说</strong><small>${ttsOk ? '重点节点自动播报；上一条未读完会自动跳过普通播报，保证解说不落后比赛' : '当前浏览器不支持 speechSynthesis，建议用最新版 Chrome / Edge'}</small></span><input type="checkbox" data-setting="ttsEnabled" ${c.ttsEnabled ? 'checked' : ''} ${!ttsOk ? 'disabled' : ''}/></label>
      <label class="set-row"><span><strong>解说声音</strong><small>可选中文普通话、粤语、英语等；可用声音取决于你的系统和浏览器</small></span><select data-setting="ttsVoiceURI" id="ttsVoiceSelect" ${!ttsOk ? 'disabled' : ''}>${ttsVoiceOptionsHTML(c.ttsVoiceURI)}</select></label>
      <div class="set-range-grid">
        <label class="set-row range-row"><span><strong>语速</strong><small><b data-set-val="ttsRate">${Number(c.ttsRate).toFixed(2)}x</b></small></span><input type="range" min="0.8" max="1.4" step="0.02" value="${c.ttsRate}" data-setting="ttsRate"/></label>
        <label class="set-row range-row"><span><strong>音调</strong><small><b data-set-val="ttsPitch">${Number(c.ttsPitch).toFixed(2)}</b></small></span><input type="range" min="0.7" max="1.3" step="0.05" value="${c.ttsPitch}" data-setting="ttsPitch"/></label>
        <label class="set-row range-row"><span><strong>解说音量</strong><small><b data-set-val="ttsVolume">${pct(c.ttsVolume)}</b></small></span><input type="range" min="0" max="1" step="0.05" value="${c.ttsVolume}" data-setting="ttsVolume"/></label>
      </div>

      <div class="set-section-title"><h4>${icon('volume', 15)} 自定义语音包（导入你自己的解说录音）</h4></div>
      <label class="set-row"><span><strong>优先播放自定义语音</strong><small>对应场景已上传音频时优先播放录音，不叠加 TTS</small></span><input type="checkbox" data-setting="customVoiceEnabled" ${c.customVoiceEnabled ? 'checked' : ''}/></label>
      <label class="set-row range-row"><span><strong>自定义语音音量</strong><small>当前 <b data-set-val="customVoiceVolume">${pct(c.customVoiceVolume)}</b></small></span><input type="range" min="0" max="1" step="0.05" value="${c.customVoiceVolume}" data-setting="customVoiceVolume"/></label>
      <div id="voicePackSection">${voicePackSectionHTML()}</div>

      <div class="set-section-title"><h4>存档维护</h4></div>
      <div class="set-row"><span><strong>清除浏览器存档</strong><small>仅清空本浏览器的自动存档与手动槽位，不影响已导出文件</small></span><button class="btn sm danger-solid" data-action="clearSavesConfirm">清除存档</button></div>
      <p class="set-note">设置保存在本机浏览器 localStorage（与游戏存档独立），对旧存档完全兼容。浏览器首次播放声音前需要你点击页面一次（浏览器自动播放策略）。</p>
    </div>`;
    return shell({ kicker: 'PREFERENCES', title: '游戏设置', body, bodyCls: 'settings-modal-body audio-settings-modal', foot: `<button class="btn primary" data-action="closeModal">${icon('check', 16)} 完成</button>` });
  }

  function helpModal() {
    const body = `<div class="help-grid">
      <section><h4><span>01</span> 两种开局，一套体系</h4><p>「自建战队」由你命名、选色、定预算，从次级联赛（2014-2017 赛季为 LSPL，2018 赛季起为 LDL）起步，常规赛前 2 名可升级 LPL；「接手 LPL 俱乐部」则替换原经理，继承当年真实 LPL 参赛俱乐部（如 2024 赛季完整 17 队）之一的阵容与目标。LPL 参赛规模随年份还原历史：2013-2014 为 8 队、2018 为 14 队、2019 为 16 队、2020-2024 为 17 队、2025 为 16 队、2026 为 14 队；常规赛采用双循环赛制，奇数队数时每周 1 队轮空。两种模式的菜单、流程、数据展示与青训体系完全一致。董事会每赛季给出三项硬指标：常规赛排名、季后赛成绩、赛季末资金。开局可选难度：休闲 / 标准 / 硬核（影响每周收入与董事会耐心）。2015 赛季起季中冠军赛节点（随赛季周数缩放，22 周赛程为第 12 周）排名前 2 可获季中冠军赛席位；赛季末常规赛积分前 4 可获全球总决赛席位，国际赛对手采用当年真实参赛队与首发阵容，荣耀记入「荣誉室」。外援生态贴近真实 LPL：2013 年无韩援，2014 年韩援初现，2015-2016 为韩援潮（自由市场韩援候选较多），此后联赛以本土选手为绝对主体、适量引进韩援；越南外援历史上仅有 SofM 等极个别案例，欧美外援基本为零。LPL 规则首发最多同时上场 2 名外援（占外援名额者包括韩援、越援及 LMS 赛区注册选手，超过 2 人时默契受罚且换人/最优阵容会自动合规）；历史上仅 Doinb（2019 年底生效）、Scout（2021）、SofM（2021 年底）、Rookie（2021 年底）4 人获批 LPL 本土选手身份，获批后不再占用外援名额。未签约的外部 LCK 韩援候选会在跨赛季时返回原赛区。</p></section>
      <section><h4><span>02</span> 每周流程</h4><p>配置阵容、战术与训练 → 点击右上角「开始比赛」→ 系统先结算训练与财务、可能触发场外事件（需要你做出选择）→ 进入 BO3 比赛模拟 → 自动进入下一周。</p></section>
      <section><h4><span>03</span> 比赛是怎么算出来的（涌现式团战引擎）</h4><p>比赛不再开局写死胜负，而是逐分钟推进的真实对局模拟：每名首发按「属性 + 状态 + 士气 + 体能 + 战术重心 + 特质（关键先生、大场面先生、独狼等）」形成前中后期战力，BP 所选英雄池与阵容标签（开团/后期/前期压制）以及战术风格克制会影响三阶段曲线与团战执行。一血、巢虫（2024 年起，更早年代为第二条峡谷先锋）与先锋、小龙与龙魂（2020 年起）/远古巨龙（2016 年起）、纳什男爵逼团与拼惩戒抢龙都会按真实刷新与争夺逻辑发生。每次团战当场结算双方减员、击杀归属与助攻，比分牌、选手 K/D/A、经济差与推塔完全同源；阵亡选手在复活时间窗口内无法参加下一轮资源争夺。手握经济、高地或远古龙压力的一方需要通过决胜团战才能真正终结比赛，守方背水一战守住高地仍可翻盘。直播中你的「临场指挥」会真实触发一场有胜负与减员的交锋并改写后续局势。</p></section>
      <section><h4><span>04</span> 状态与体能</h4><p>体能低于 70 后每点都会降低实战评分，低于 35 时训练成长减半；每场比赛消耗约 13 点体能，赛后恢复 13 点（受医疗中心加成，替补恢复更多）。定期安排「体能恢复」训练，或轮换替补。</p></section>
      <section><h4><span>05</span> 训练与成长</h4><p>训练计划每周结算一次：对线专精、团战协同、宏观运营、战术演练、体能恢复、心理建设。强度越高成长越快，但体能消耗与伤病风险也越高。年轻球员、高潜力、训练基地与青训学院都会放大成长。</p></section>
      <section><h4><span>06</span> 转会与合同</h4><p>赛季初转会窗在第 1-4 周开放，季中转会窗按赛季总周数安排在中段（如 22 周赛程为第 11-13 周），具体周次见「转会市场」顶部说明。自由人只需谈年薪；挖角其他队球员需支付转会费，轮换/主力/核心球员要价约为身价的 1.2/1.55/2.0 倍。合同年球员在赛季结束后离队，记得续约或用出售/买断止损。</p></section>
      <section><h4><span>07</span> 财务与设施</h4><p>每周收入 = 联盟分红 + 商业赞助（可在「俱乐部运营」签约）+ 周边，支出 = 薪资（年薪/赛季周数）+ 设施维护（总等级 ×3 万）+ 青训每周投入。薪资总额超过动态薪资帽时每周董事会信心 -1.5。设施升级立即生效：训练基地提升成长、数据中心提升战术契合并降低引援要价、医疗中心提升恢复并降低伤病、青训学院每季向梯队推荐新星、商务中心提升收入。</p></section>
      <section><h4><span>08</span> 起始年份与动态名录</h4><p>开局先选择起始年份，再按该年份创建俱乐部或接手已有俱乐部。俱乐部名称与选手 ID 保留原始名称，不使用中文译名。名录随年份与赛季推进动态演化：俱乐部更名、迁城、加入与退出、老将退役、新秀按年代进入市场都会写进「联赛名录」。只有在你加入俱乐部之后，联赛内部转会模拟才会启动；转入、转出与阵容变化会实时反映到各队名单与变动记录中，并随存档保存。</p></section>
      <section><h4><span>09</span> 青训体系（重点）</h4><p>在「青训体系」中：① 花资金建立 / 升级梯队，解锁名额与培养效率；② 聘请教练、设定培养方向、每周投入与球探网络；③ 发起球探招募，从候选苗子中择优签约；④ 每周随比赛日自动成长（梯队等级、教练、方向、投入、潜力与特质共同决定），也可花 70 万「重点特训」单名选手；⑤ 年满 17 岁且能力达到 66 后可「晋升一队」，签下 3 年新秀合同进入正式大名单，履历记入晋升记录。超过 22 岁未提拔者会在休赛期毕业离队。</p></section>
      <section><h4><span>10</span> 季后赛与赛季结算</h4><p>常规赛打完全部双循环轮次后，前 6 名进入季后赛：4v5、3v6 打 1/4 决赛，1、2 名直接进入半决赛，总决赛为 BO5。赛季结束后按目标完成度评定 S/A/B/C/D 评级，发放奖金并影响董事会信心；随后进入休赛期，可续约、升级设施，再开启新赛季。自建队伍若拿到次级联赛常规赛前 2（或打进决赛），新赛季将升入 LPL。</p></section>
      <section><h4><span>11</span> 俱乐部运营（1.1.1）</h4><p>「俱乐部运营」集中管理商业赞助（按声望解锁，成绩条款未达标会扣减周赞助）、每周社媒运营（粉丝、董事会、赞助商满意度与士气，连发造势收益递减）、薪资帽与财务健康（超帽每周扣董事会信心），以及更衣室选手诉求（低士气、合同年薪资偏低或长期替补时触发，需选择满足加薪 / 承诺首发、口头安抚、同意挂牌或强硬拒绝）。</p></section>
      <section><h4><span>12</span> 退役与生涯规划</h4><p>退役完全由选手个人因素模拟：年龄曲线、相对生涯巅峰的下滑幅度、个人特质（劳模/训练狂延长生涯，玻璃人更易受困伤病）、累计伤停、士气与出场时间、合同年续约前景、征战年限与冠军荣誉。你可以在选手详情中查看「退役倾向」与具体原因，也可主动「商议提前退役」（放弃剩余薪资、免买断费，生涯档案收入「荣誉室 · 退役名人堂」）。生涯末期的老将也可能在赛季中主动表达退役想法，由你决定尊重退役、真诚挽留还是按合同留人。退役后选手按特质与领导力转型教练、解说、主播或青训导师。</p></section>
      <section><h4><span>13</span> 音效、语音解说与自定义语音包</h4><p>右上角「设置」可开启三类声音：① <strong>WebAudio 合成音效</strong>（纯代码生成，无需下载音频文件，GitHub Pages 与本地 file:// 均可用）；② <strong>TTS 语音解说</strong>（调用浏览器本地 speechSynthesis，支持切换普通话、粤语、英语等系统声音，可调语速/音调/音量；解说自动跳过低优先级节点避免落后于直播）；③ <strong>自定义语音包</strong>（为「一血、团战、大龙、龙魂远古龙、五杀、临场指挥、胜利、落败」8 个场景上传你自己的解说录音，优先于 TTS 播放）。录音只保存在你浏览器的 IndexedDB 本地库中，不上传任何服务器；你也可以直接把喜欢的英文/粤语/日语解说片段导入对应槽位。比赛直播顶栏有「音效」「解说」快捷开关，关闭比赛弹窗、跳过动画或进入结算页会自动停止所有声音。</p></section>
      <section><h4><span>14</span> Rust WASM 原生引擎与实战推演实验室</h4><p>正式比赛默认由使用 <strong>Rust 编写并编译为 WebAssembly（WASM）</strong>的原生模拟内核驱动：逐分钟对线经济、双向减员团战解算、小龙/龙魂/远古龙、虚空巢虫与先锋、大龙逼团与高地决胜团都在原生内核中以纯数值方式高速推进，再由界面层组装中文战报、BP 英雄与战术地图帧。WASM 二进制已内联在页面脚本中，因此双击本地文件（file://）或部署到 GitHub Pages 都能直接运行；若浏览器不支持 WebAssembly 或运行异常，会自动无缝回退到内置 JavaScript 引擎。战术页右上角或「赛前情报」弹窗中的<strong>「实战推演实验室」</strong>可利用原生批量蒙特卡洛能力，在几百毫秒内对比 5 套战术风格针对指定对手的数千个系列赛胜率、大比分与时长分布，并支持一键采用推荐战术。</p></section>
    </div>`;
    return shell({ kicker: 'HOW TO PLAY', title: '玩法说明', body, bodyCls: 'help-body', foot: `<button class="btn primary" data-action="closeModal">${icon('check', 16)} 明白了</button>` });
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

  global.RiftModals = {
    shell, onboardingModal, youthDetailModal, eventModal, eventOutcomeModal, lineupPickerModal, playerDetailModal, offerModal,
    confirmModal, scoutModal, simLabModal, teamInfoModal, regularEndModal, roundReadyModal, seasonSummaryModal,
    newSeasonConfirmModal, newSeasonModal, savesModal, helpModal, demandModal, settingsModal, voicePackSectionHTML, ttsVoiceOptionsHTML, gameDetailHTML, miniDuel, clubDetailModal, renameYouthModal, intlReportModal, INTL_STAGE
  };
})(typeof window !== 'undefined' ? window : globalThis);
