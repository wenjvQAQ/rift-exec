/* ==========================================================================
   RIFT EXEC · 峡谷操盘手 — UI 基础组件（图标 / 队徽 / 头像 / 图表）
   ========================================================================== */
(function (global) {
  'use strict';

  const D = global.RD;
  const TEAM_INDEX = {};
  // 当前展示年份：队标按 2013–2026 历年版本随年份切换
  let CURRENT_YEAR = null;
  function setYear(year) { CURRENT_YEAR = year == null ? null : Number(year); return CURRENT_YEAR; }
  // 随当前存档的联赛战队表动态注册（支持自建队伍 / 升级后换联赛 / 读档）
  function registerTeams(teams) {
    Object.keys(TEAM_INDEX).forEach((k) => { delete TEAM_INDEX[k]; });
    (teams && teams.length ? teams : D.TEAMS).forEach((t) => { TEAM_INDEX[t.id] = t; });
    return TEAM_INDEX;
  }
  registerTeams(D.TEAMS);

  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  const fmt = (n) => {
    const num = Math.round(Number(n) || 0);
    return num.toLocaleString('en-US');
  };
  const signed = (n, unit) => {
    const num = Math.round(Number(n) || 0);
    const s = num > 0 ? '+' : num < 0 ? '−' : '';
    return `${s}${fmt(Math.abs(num))}${unit || ''}`;
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ------------------------------ 图标 ------------------------------ */
  const ICON_PATHS = {
    dashboard: '<rect x="3" y="3" width="7.5" height="7.5" rx="1.6"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.6"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.6"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.6"/>',
    roster: '<circle cx="9" cy="8" r="3.2"/><path d="M2.8 20c.5-3.4 3-5.4 6.2-5.4s5.7 2 6.2 5.4"/><circle cx="17.2" cy="9" r="2.4"/><path d="M16.4 14.8c2.6.2 4.4 1.8 4.8 4.6"/>',
    transfer: '<path d="M4 8h14"/><path d="M14 4l4 4-4 4"/><path d="M20 16H6"/><path d="M10 12l-4 4 4 4"/>',
    tactics: '<path d="M4 6h9"/><circle cx="16" cy="6" r="2.2"/><path d="M20 6h0"/><path d="M4 12h3"/><circle cx="10" cy="12" r="2.2"/><path d="M20 12h-5"/><path d="M4 18h11"/><circle cx="18" cy="18" r="2.2"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2.4"/><path d="M3 10h18"/><path d="M8 3v4"/><path d="M16 3v4"/><path d="M8 14h2"/><path d="M14 14h2"/><path d="M8 17.5h2"/>',
    standings: '<path d="M8 21h8"/><path d="M12 17v4"/><path d="M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.2 11"/><path d="M17 6h3v1.5A3.5 3.5 0 0 1 16.8 11"/>',
    finance: '<rect x="2.5" y="6" width="19" height="12" rx="2.4"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5"/><path d="M18 9.5v5"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.6"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>',
    save: '<path d="M5 3.5h11l3 3V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1z"/><path d="M8 3.5V9h7V3.5"/><rect x="8" y="13" width="8" height="5.5" rx="1"/>',
    menu: '<path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/>',
    close: '<path d="M6 6l12 12"/><path d="M18 6L6 18"/>',
    chevronRight: '<path d="M9 5l7 7-7 7"/>',
    chevronLeft: '<path d="M15 5l-7 7 7 7"/>',
    chevronDown: '<path d="M5 9l7 7 7-7"/>',
    play: '<path d="M7 4.5l12 7.5-12 7.5z" fill="currentColor" stroke="none"/>',
    volume: '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>',
    mic: '<rect x="9" y="2.5" width="6" height="11" rx="3"/><path d="M5.5 10.5a6.5 6.5 0 0 0 13 0"/><path d="M12 17v4"/>',
    check: '<path d="M4.5 12.5l4.6 4.6L19.5 6.8"/>',
    alert: '<path d="M12 3.5l9.5 16.5h-19z"/><path d="M12 9.5v4.5"/><circle cx="12" cy="17" r="0.9" fill="currentColor" stroke="none"/>',
    star: '<path d="M12 3.2l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17.2l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="M16 16l4.8 4.8"/>',
    plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
    arrowUp: '<path d="M12 19V5"/><path d="M6 11l6-6 6 6"/>',
    arrowDown: '<path d="M12 5v14"/><path d="M6 13l6 6 6-6"/>',
    refresh: '<path d="M20 7v5h-5"/><path d="M4 17v-5h5"/><path d="M6.3 8.2A7.2 7.2 0 0 1 19.6 11"/><path d="M17.7 15.8A7.2 7.2 0 0 1 4.4 13"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5.3l3.5 2"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5"/><circle cx="12" cy="8" r="0.9" fill="currentColor" stroke="none"/>',
    download: '<path d="M12 4v11"/><path d="M7 10.5l5 5 5-5"/><path d="M4 20h16"/>',
    upload: '<path d="M12 15V4"/><path d="M7 8.5l5-5 5 5"/><path d="M4 20h16"/>',
    trash: '<path d="M4 7h16"/><path d="M9 7V4.5h6V7"/><path d="M6.5 7l1 13h9l1-13"/><path d="M10 11v5.5"/><path d="M14 11v5.5"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9.5C7.5 20 4 17 4 12V6z"/><path d="M9 12l2.2 2.2L15.2 10"/>',
    bolt: '<path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z"/>',
    heart: '<path d="M12 20s-7.5-4.4-7.5-10A4.2 4.2 0 0 1 12 7.2 4.2 4.2 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10z"/>',
    trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    user: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 21c.6-4 3.4-6.2 7.5-6.2s6.9 2.2 7.5 6.2"/>',
    swap: '<path d="M7 4L3 8l4 4"/><path d="M3 8h14"/><path d="M17 20l4-4-4-4"/><path d="M21 16H7"/>',
    flame: '<path d="M12 3c1 4 5 5.2 5 10a5 5 0 0 1-10 0c0-2.1 1.2-3.4 2.2-4.5.2 1.5.9 2.4 1.8 2.8C11 8.5 11.2 5.6 12 3z"/>',
    wallet: '<path d="M3.5 7.5A2.5 2.5 0 0 1 6 5h12a2 2 0 0 1 2 2v1"/><rect x="3.5" y="7.5" width="17" height="12" rx="2.2"/><path d="M16 13.5h2.2"/>',
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2.2"/><path d="M8.5 7V5.2A1.7 1.7 0 0 1 10.2 3.5h3.6A1.7 1.7 0 0 1 15.5 5.2V7"/><path d="M3 12.5h18"/>',
    medal: '<circle cx="12" cy="14" r="5.5"/><path d="M8.5 9L6 3h4l2 5.5"/><path d="M15.5 9L18 3h-4l-2 5.5"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 5.5V20.5"/><path d="M8.5 7.5H16"/><path d="M8.5 11H16"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7"/>',
    external: '<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'
  };

  function icon(name, size, cls) {
    const p = ICON_PATHS[name] || ICON_PATHS.info;
    const s = size || 18;
    return `<svg class="ic ${cls || ''}" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  }

  /* ------------------------------ 队徽 ------------------------------ */
  function crest(teamId, size) {
    const t = TEAM_INDEX[teamId];
    const s = size || 40;
    const h = Math.round(s * 60 / 56);
    if (!t) {
      return `<span class="crest ghost" style="width:${s}px;height:${h}px"><span>?</span></span>`;
    }
    // 自建队上传的自定义队标优先；真实俱乐部按当前年份的官方名称匹配队标；国际赛队标按 code 匹配；其余回退字母盾徽
    const logo = t.logo || (global.RiftLogos && global.RiftLogos.get(t, 'hd', CURRENT_YEAR))
      || (global.RiftIntlLogos && global.RiftIntlLogos.logo
        ? (global.RiftIntlLogos.logo(t.code, t.year || CURRENT_YEAR) || global.RiftIntlLogos.logo(t.name, t.year || CURRENT_YEAR))
        : null);
    if (logo) {
      const glyph = esc(t.glyph || String(t.name || '?').charAt(0));
      return `<span class="crest crest-logo" style="width:${s}px;height:${h}px" role="img" aria-label="${esc(t.name)}队徽" data-glyph="${glyph}"><img src="${esc(logo)}" alt="${esc(t.name)}" onerror="this.style.display='none';this.parentNode.classList.add('crest-fallback')"/></span>`;
    }
    const gid = `cg_${t.id}_${s}`;
    const fs = Math.round(s * 0.42);
    return `<svg class="crest" width="${s}" height="${h}" viewBox="0 0 56 60" role="img" aria-label="${esc(t.name)}队徽">
      <defs>
        <linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="${t.colors.primary}" stop-opacity="0.9"/>
          <stop offset="0.5" stop-color="${t.colors.primary}" stop-opacity="0.32"/>
          <stop offset="1" stop-color="${t.colors.secondary}" stop-opacity="0.95"/>
        </linearGradient>
      </defs>
      <path d="M28 2 L52 10.5 V29.5 C52 43.5 42 53 28 58 C14 53 4 43.5 4 29.5 V10.5 Z" fill="url(#${gid})" stroke="${t.colors.primary}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M28 7.2 L47 13.8 V29 C47 40.2 39 48 28 52 C17 48 9 40.2 9 29 V13.8 Z" fill="#091120" fill-opacity="0.8" stroke="${t.colors.primary}" stroke-opacity="0.4" stroke-width="1"/>
      <path d="M9 24 H47" stroke="${t.colors.primary}" stroke-opacity="0.25" stroke-width="1"/>
      <text x="28" y="${33 + fs * 0.34}" text-anchor="middle" font-size="${fs}" font-weight="900" fill="#ffffff" stroke="${t.colors.secondary}" stroke-width="0.7" paint-order="stroke" font-family="'PingFang SC','Microsoft YaHei',sans-serif">${esc(t.glyph)}</text>
    </svg>`;
  }

  function crestBox(teamId, size, frame) {
    const t = TEAM_INDEX[teamId];
    const s = size || 40;
    return `<span class="crest-box ${frame === false ? 'plain' : ''}" style="--cs:${s}px;--tc:${t ? t.colors.primary : '#8b96ac'}">${crest(teamId, s)}</span>`;
  }

  /* ------------------------------ 头像与徽章 ------------------------------ */
  /* ------------------------------ 选手定妆照 ------------------------------ */
  // 以选手 id 为确定性种子的程序化半身像：队色背景 + 肤色 / 发型 / 发色 / 耳机组合，无需外部图片
  let _pidSeq = 0;
  function portrait(player, size) {
    const s = size || 36;
    const role = player.role || 'MID';
    const rm = D.ROLE_META[role] || D.ROLE_META.MID;
    const team = player.teamId && TEAM_INDEX[player.teamId];
    const primary = team ? team.colors.primary : rm.color;
    const secondary = team ? team.colors.secondary : '#182338';
    // 确定性哈希 → 稳定随机流
    let h = 2166136261;
    const seedStr = String(player.id != null ? player.id : (player.name || '?'));
    for (let i = 0; i < seedStr.length; i++) { h ^= seedStr.charCodeAt(i); h = Math.imul(h, 16777619); }
    const rand = () => { h = (Math.imul(h ^ (h >>> 13), 1274126177) >>> 0); return (h % 10000) / 10000; };
    const pick = (arr) => arr[Math.min(arr.length - 1, Math.floor(rand() * arr.length))];
    const skin = pick(['#f7d9bc', '#f1cda6', '#e9bf92', '#e0b284', '#d8a978']);
    const hairColor = pick(['#20242c', '#171c26', '#33291f', '#443527', '#5d4a30', '#7e3434', '#25314a']);
    const hv = Math.floor(rand() * 8);
    const glasses = rand() < 0.14;
    const headset = rand() < 0.42;
    const tilt = (rand() * 14 - 7).toFixed(1);
    const gid = `pg${(_pidSeq = (_pidSeq + 1) % 999983)}`;
    // 发型路径（画在头部圆之上）
    const hairPaths = [
      `<path d="M20 25 A12 12 0 0 1 44 25 L44 21 A12 12 0 0 0 20 21 Z" fill="${hairColor}"/>`, // 0 寸头
      `<path d="M20 27 A12 12 0 0 1 44 27 L44 20 A12 12 0 0 0 20 20 Z M20 27 Q26 24 31 27 L31 30 Q26 27 20 29 Z" fill="${hairColor}"/>`, // 1 侧分短发
      `<path d="M21 24 L23 15 L27 21 L30 13 L34 21 L38 15 L42 24 A12 12 0 0 0 21 24 Z" fill="${hairColor}"/>`, // 2 刺猬短发
      `<path d="M20 26 A12 12 0 0 1 44 26 L44 19 A12 12 0 0 0 20 19 Z M30 14 L34 14 L34 26 L30 26 Z M32 26 L32 29" fill="${hairColor}" stroke="${hairColor}" stroke-width="1"/>`, // 3 中分刘海
      `<path d="M20 26 A12 12 0 0 1 44 26 L44 20 A12 12 0 0 0 20 20 Z M18 24 L18 36 Q20 38 22 36 L22 24 Z M42 24 L42 36 Q44 38 46 36 L46 24 Z" fill="${hairColor}"/>`, // 4 中长发披肩
      `<path d="M20 26 A12 12 0 0 1 44 26 L44 20 A12 12 0 0 0 20 20 Z" fill="${hairColor}"/><circle cx="32" cy="13" r="4.5" fill="${hairColor}"/>`, // 5 丸子头
      `<circle cx="24" cy="18" r="5" fill="${hairColor}"/><circle cx="32" cy="15" r="5.5" fill="${hairColor}"/><circle cx="40" cy="18" r="5" fill="${hairColor}"/><path d="M20 24 A12 12 0 0 1 44 24 L44 21 A12 12 0 0 0 20 21 Z" fill="${hairColor}"/>`, // 6 卷发
      `<path d="M22 22 A10 10 0 0 1 42 22 L42 16 A11 11 0 0 0 22 16 Z" fill="${hairColor}"/>` // 7 Undercut 油头
    ];
    const hs = `<rect x="23.5" y="12.5" width="17" height="4" rx="2" fill="#20242c" transform="rotate(${tilt} 32 24)"/>` +
      `<rect x="16.5" y="21" width="6" height="9" rx="3" fill="#2a3140"/><rect x="41.5" y="21" width="6" height="9" rx="3" fill="#2a3140"/>`;
    const glassesSvg = glasses ? `<g fill="none" stroke="#2a3140" stroke-width="1.6"><rect x="23.5" y="22.5" width="8" height="6" rx="2.5"/><rect x="32.5" y="22.5" width="8" height="6" rx="2.5"/><path d="M31.5 25 L32.5 25"/></g>` : '';
    return `<span class="avatar portrait" style="--ac:${primary};width:${s}px;height:${s}px" role="img" aria-label="${esc(player.name || '')}定妆照"><svg viewBox="0 0 64 64" width="${s}" height="${s}" aria-hidden="true">
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${primary}"/><stop offset="1" stop-color="${secondary}"/></linearGradient></defs>
      <rect width="64" height="64" fill="url(#${gid})"/>
      <circle cx="32" cy="30" r="24" fill="rgba(255,255,255,0.12)"/>
      <path d="M9 64 C11 49 22 43 32 43 C42 43 53 49 55 64 Z" fill="${secondary}"/>
      <path d="M9 64 C11 49 22 43 32 43 C42 43 53 49 55 64 Z" fill="${primary}" opacity="0.9"/>
      <path d="M25 45 L32 52 L39 45" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="2"/>
      <circle cx="32" cy="26" r="12.5" fill="${skin}"/>
      <ellipse cx="19.5" cy="26" rx="2" ry="2.8" fill="${skin}"/><ellipse cx="44.5" cy="26" rx="2" ry="2.8" fill="${skin}"/>
      ${hairPaths[hv]}
      <circle cx="27.5" cy="26" r="1.5" fill="#232b36"/><circle cx="36.5" cy="26" r="1.5" fill="#232b36"/>
      <path d="M29 32 Q32 34 35 32" stroke="rgba(35,43,54,0.55)" stroke-width="1.4" fill="none" stroke-linecap="round"/>
      ${glassesSvg}
      ${headset ? hs : ''}
      <rect width="64" height="64" fill="rgba(10,16,28,0.08)"/>
    </svg></span>`;
  }
  function avatar(player, size) {
    return portrait(player, size);
  }

  function roleCell(role) {
    const m = D.ROLE_META[role] || D.ROLE_META.MID;
    return `<span class="role-cell" style="--rc:${m.color}"><i></i>${m.name}</span>`;
  }

  function roleBadge(role, opts) {
    const m = D.ROLE_META[role] || D.ROLE_META.MID;
    opts = opts || {};
    if (opts.short) return `<span class="role-badge short" style="--rc:${m.color}">${m.short}</span>`;
    return `<span class="role-badge" style="--rc:${m.color}"><i>${m.short}</i>${m.name}</span>`;
  }

  function ovrTier(ovr) {
    if (ovr >= 88) return 'splus';
    if (ovr >= 83) return 's';
    if (ovr >= 78) return 'a';
    if (ovr >= 73) return 'b';
    if (ovr >= 68) return 'c';
    return 'd';
  }

  function ovrBadge(ovr, size) {
    return `<span class="ovr-badge o-${ovrTier(ovr)} ${size || ''}">${ovr}</span>`;
  }

  function formMeta(form) {
    if (form >= 70) return { label: '火热', arrow: '↑', cls: 'great' };
    if (form >= 58) return { label: '不错', arrow: '↗', cls: 'good' };
    if (form >= 45) return { label: '平稳', arrow: '→', cls: 'mid' };
    if (form >= 32) return { label: '低迷', arrow: '↘', cls: 'bad' };
    return { label: '冰冷', arrow: '↓', cls: 'awful' };
  }

  const staminaTone = (v) => (v >= 70 ? 'good' : v >= 45 ? 'mid' : 'bad');
  const moraleTone = (v) => (v >= 65 ? 'good' : v >= 45 ? 'mid' : 'bad');
  const toneOf = (v, goodAt, badAt) => (v >= goodAt ? 'good' : v <= badAt ? 'bad' : 'mid');

  function bar(value, tone, opts) {
    opts = opts || {};
    const v = clamp(Number(value) || 0, 0, opts.max || 100);
    const pct = (v / (opts.max || 100)) * 100;
    const cls = tone ? `t-${tone}` : 't-auto';
    return `<span class="bar ${cls} ${opts.cls || ''}"><span class="bar-fill" style="width:${pct.toFixed(1)}%"></span></span>`;
  }

  function pips(level, max) {
    let out = '<span class="pips">';
    for (let i = 0; i < (max || 5); i++) out += `<i class="${i < level ? 'on' : ''}"></i>`;
    return out + '</span>';
  }

  function formDots(recent, n) {
    const arr = (recent || '').slice(-(n || 5)).split('');
    if (!arr.length) return '<span class="form-empty">尚无战绩</span>';
    return `<span class="form-dots">${arr.map((c) => `<i class="fd ${c === 'W' ? 'w' : 'l'}">${c === 'W' ? '胜' : '负'}</i>`).join('')}</span>`;
  }

  function kv(label, value, cls) {
    return `<div class="kv ${cls || ''}"><span>${label}</span><b>${value}</b></div>`;
  }

  function attrName(a) { return (D.ATTR_META[a] && D.ATTR_META[a].name) || a; }

  /* ------------------------------ 雷达图 ------------------------------ */
  function radar(values) {
    const labels = Object.keys(values);
    const n = labels.length;
    const cx = 170, cy = 144, R = 88;
    const pt = (i, frac) => {
      const ang = -Math.PI / 2 + (i * 2 * Math.PI) / n;
      return [cx + Math.cos(ang) * R * frac, cy + Math.sin(ang) * R * frac];
    };
    let rings = '';
    [0.2, 0.4, 0.6, 0.8, 1].forEach((f) => {
      const pts = labels.map((_, i) => pt(i, f).map((x) => x.toFixed(1)).join(',')).join(' ');
      rings += `<polygon points="${pts}" class="radar-ring" />`;
    });
    let axes = '';
    labels.forEach((_, i) => {
      const [x, y] = pt(i, 1);
      axes += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" class="radar-axis" />`;
    });
    const vals = labels.map((l) => clamp(values[l], 0, 100) / 100);
    const pts = vals.map((v, i) => pt(i, Math.max(0.06, v)).map((x) => x.toFixed(1)).join(',')).join(' ');
    let dots = '';
    let texts = '';
    labels.forEach((l, i) => {
      const [x, y] = pt(i, Math.max(0.06, vals[i]));
      dots += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.2" class="radar-dot" />`;
      const [lx, ly] = pt(i, 1.25);
      const anchor = Math.abs(lx - cx) < 8 ? 'middle' : lx > cx ? 'start' : 'end';
      texts += `<text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="${anchor}" class="radar-label">${esc(l)} <tspan class="radar-val">${Math.round(values[l])}</tspan></text>`;
    });
    return `<svg class="radar" viewBox="0 0 340 288" role="img" aria-label="阵容能力雷达图">
      ${rings}${axes}
      <polygon points="${pts}" class="radar-area" />
      <polygon points="${pts}" class="radar-line" />
      ${dots}${texts}
    </svg>`;
  }

  /* ------------------------------ 资金折线图 ------------------------------ */
  function financeChart(history) {
    const hist = (history || []).slice(-30);
    if (!hist.length) return '<div class="chart-empty">暂无财务数据</div>';
    const W = 580, H = 210, L = 52, R = 22, T = 22, B = 34;
    const vals = hist.map((h) => h.cash);
    let min = Math.min(...vals), max = Math.max(...vals);
    if (max === min) { max += 200; min -= 200; }
    const pad = (max - min) * 0.16;
    min -= pad; max += pad;
    const n = hist.length;
    const x = (i) => (n === 1 ? L + (W - L - R) / 2 : L + (i * (W - L - R)) / (n - 1));
    const y = (v) => T + ((max - v) / (max - min)) * (H - T - B);
    const pts = hist.map((h, i) => [x(i), y(h.cash)]);
    let line = '';
    pts.forEach((p, i) => { line += (i === 0 ? 'M' : 'L') + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ' '; });
    const area = `${line}L${pts[pts.length - 1][0].toFixed(1)} ${H - B} L${pts[0][0].toFixed(1)} ${H - B} Z`;
    let grid = '';
    for (let k = 0; k <= 3; k++) {
      const gy = T + (k * (H - T - B)) / 3;
      const gv = max - (k * (max - min)) / 3;
      grid += `<line x1="${L}" y1="${gy.toFixed(1)}" x2="${W - R}" y2="${gy.toFixed(1)}" class="fc-grid"/><text x="${L - 8}" y="${(gy + 4).toFixed(1)}" text-anchor="end" class="fc-axis">${fmt(gv)}</text>`;
    }
    const last = hist[n - 1];
    const first = hist[0];
    const lastColor = last.cash >= 0 ? 'var(--green)' : 'var(--red)';
    return `<svg class="finance-chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="俱乐部资金走势">
      <defs>
        <linearGradient id="fcArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="var(--gold)" stop-opacity="0.28"/>
          <stop offset="1" stop-color="var(--gold)" stop-opacity="0"/>
        </linearGradient>
      </defs>
      ${grid}
      <path d="${area}" fill="url(#fcArea)"/>
      <path d="${line}" fill="none" class="fc-line"/>
      ${n > 1 ? `<circle cx="${pts[0][0].toFixed(1)}" cy="${pts[0][1].toFixed(1)}" r="3.5" class="fc-dot start"/>` : ''}
      <circle cx="${pts[n - 1][0].toFixed(1)}" cy="${pts[n - 1][1].toFixed(1)}" r="5" class="fc-dot end" style="--dc:${lastColor}"/>
      <text x="${pts[n - 1][0].toFixed(1)}" y="${(pts[n - 1][1] - 12).toFixed(1)}" text-anchor="end" class="fc-current">${fmt(last.cash)} 万</text>
      <text x="${L}" y="${H - 10}" class="fc-axis">S${first.season} · W${first.week}</text>
      <text x="${W - R}" y="${H - 10}" text-anchor="end" class="fc-axis">S${last.season} · W${last.week}</text>
    </svg>`;
  }

  function emptyState(iconName, title, desc, actionHtml) {
    return `<div class="empty-state"><div class="es-icon">${icon(iconName, 26)}</div><strong>${esc(title)}</strong><p>${esc(desc || '')}</p>${actionHtml || ''}</div>`;
  }

  // 外援 / 本土身份徽章（韩援、越援、LMS 注册外援、已转本土选手）
  function originTag(p) {
    if (!p) return '';
    if (p.localStatus) return '<b class="origin-tag local-tag" title="已获批 LPL 本土选手身份，不占用外援名额">本土</b>';
    if (p.foreign || (p.nat && p.nat !== 'CN')) {
      if (p.nat === 'VN') return '<b class="origin-tag vn-tag" title="越南籍外援，占用外援名额">越援</b>';
      if (p.nat === 'TW' || p.nat === 'HK' || p.nat === 'MO') return '<b class="origin-tag lms-tag" title="LMS/港澳台赛区注册，按 LPL 规则占用外援名额">LMS</b>';
      if (p.nat === 'EU' || ['DE','DK','FR','SE','ES','HR','SI','BE','NL'].includes(p.nat)) return '<b class="origin-tag kr-tag" title="欧洲籍外援，占用外援名额">欧援</b>';
      if (p.nat === 'NA' || p.nat === 'US' || p.nat === 'CA') return '<b class="origin-tag kr-tag" title="北美籍外援，占用外援名额">北美援</b>';
      if (p.nat === 'BR') return '<b class="origin-tag kr-tag" title="巴西籍外援，占用外援名额">巴西援</b>';
      if (p.nat === 'JP') return '<b class="origin-tag kr-tag" title="日本籍外援，占用外援名额">日援</b>';
      if (p.nat && p.nat !== 'CN' && p.nat !== 'KR') return '<b class="origin-tag lms-tag" title="外援（' + p.nat + '），占用外援名额">外援</b>';
      return '<b class="origin-tag kr-tag" title="韩国籍外援，占用外援名额">韩援</b>';
    }
    return '';
  }

  function originLabel(p) {
    if (!p) return '中国大陆本土';
    if (p.localStatus) return (p.nat === 'VN' ? '越南裔' : p.nat === 'KR' || !p.nat ? '韩裔' : p.nat) + ' · 已获 LPL 本土选手身份';
    if (p.nat === 'VN') return '越南外援';
    if (p.nat === 'TW' || p.nat === 'HK' || p.nat === 'MO') return 'LMS 赛区注册（按规则占外援名额）';
    if (p.nat === 'EU' || ['DE','DK','FR','SE','ES','HR','SI','BE','NL'].includes(p.nat)) return '欧洲外援';
    if (p.nat === 'NA' || p.nat === 'US' || p.nat === 'CA') return '北美外援';
    if (p.nat === 'BR') return '巴西外援';
    if (p.nat === 'JP') return '日本外援';
    if (p.nat === 'KR' || p.foreign) return '韩国外援';
    return '中国大陆本土';
  }

  const UI = {
    esc, fmt, signed, clamp, icon, crest, crestBox, avatar, portrait, roleBadge, roleCell, ovrTier, ovrBadge,
    formMeta, staminaTone, moraleTone, toneOf, bar, pips, formDots, kv, attrName, radar, financeChart,
    emptyState, TEAM_INDEX, registerTeams, setYear, originTag, originLabel
  };
  global.UI = UI;
})(typeof window !== 'undefined' ? window : globalThis);
