/* ==========================================================================
   RIFT EXEC · 实时战术地图 v2（官方 Data Dragon 底图 + 高 DPI 战术叠加层）
   用法：RiftMap.mount(canvas, game, opts) → seek(min) / auto(on) / pulse(zone, side, strong)
        / setCommand(cmd) / destroy()
   零运行时依赖、file:// 直接可用；保留 v1 全部对外 API。
   ========================================================================== */
(function (global) {
  'use strict';

  const CONFIG = {
    pad: 10,
    ease: 190,               // 时间轴缓动系数（ms）
    unitR: 0.026,            // 英雄头像半径（相对地图边长）
    laneW: 0.018,            // 兵线路径宽度
    rippleMs: 1300,          // 事件涟漪持续
    autoMsPerMin: 240,       // 自动播放时每「比赛分钟」对应的现实毫秒
    mapUrl: 'assets/map/map11-clean.png'
  };

  const C = {
    bg: '#0b1422',
    bgGlow: 'rgba(46, 118, 214, 0.14)',
    frame: 'rgba(242, 198, 92, 0.22)',
    river: 'rgba(64, 176, 214, 0.34)',
    lane: 'rgba(242, 198, 92, 0.30)',
    ink: '#e8effa',
    muted: 'rgba(214, 228, 248, 0.62)',
    A: '#3b86e8',
    B: '#e05066',
    gold: '#f2c65c',
    dragon: '#2fc8b6',
    white: '#ffffff'
  };

  // 与引擎 buildMapFrames 完全一致的路径 / 区域定义
  const LANE_PATH = {
    TOP: [[0.10, 0.90], [0.10, 0.13], [0.88, 0.10]],
    MID: [[0.10, 0.90], [0.90, 0.10]],
    BOT: [[0.10, 0.90], [0.89, 0.90], [0.89, 0.10]],
    JGL: [[0.10, 0.90], [0.30, 0.72], [0.50, 0.50], [0.70, 0.28], [0.90, 0.10]],
    SUP: [[0.10, 0.90], [0.45, 0.88], [0.86, 0.74]]
  };
  const LANES = ['TOP', 'MID', 'BOT'];
  const ROLES = ['TOP', 'JGL', 'MID', 'ADC', 'SUP'];
  const ROLE_CN = { TOP: '上', JGL: '野', MID: '中', ADC: '射', SUP: '辅' };
  const ZONES = (global.RD && global.RD.MAP_ZONES) || {
    baseA: { x: 0.09, y: 0.91 }, baseB: { x: 0.91, y: 0.09 },
    top: { x: 0.14, y: 0.28 }, mid: { x: 0.50, y: 0.50 }, bot: { x: 0.86, y: 0.74 },
    baron: { x: 0.33, y: 0.31 }, dragon: { x: 0.67, y: 0.69 },
    jglA: { x: 0.25, y: 0.70 }, jglB: { x: 0.75, y: 0.30 }
  };

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;

  function pathPoint(role, t) {
    const path = LANE_PATH[role] || LANE_PATH.MID;
    t = clamp(t, 0, 1);
    const segs = [];
    let total = 0;
    for (let i = 1; i < path.length; i++) {
      const d = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
      segs.push(d); total += d;
    }
    let want = t * total;
    for (let i = 0; i < segs.length; i++) {
      if (want <= segs[i] || i === segs.length - 1) {
        const k = segs[i] ? clamp(want / segs[i], 0, 1) : 0;
        return { x: path[i][0] + (path[i + 1][0] - path[i][0]) * k, y: path[i][1] + (path[i + 1][1] - path[i][1]) * k };
      }
      want -= segs[i];
    }
    const last = path[path.length - 1];
    return { x: last[0], y: last[1] };
  }

  // 官方底图与英雄头像缓存（全静态、同目录相对路径）
  let mapImg = null;
  let mapLoaded = false;
  const iconCache = {};
  function loadMap() {
    if (mapImg) return;
    const img = new Image();
    img.onload = () => { mapImg = img; mapLoaded = true; };
    img.onerror = () => { mapImg = null; mapLoaded = false; };
    img.src = CONFIG.mapUrl;
  }
  function championIcon(name) {
    if (!name) return null;
    if (iconCache[name] !== undefined) return iconCache[name];
    const RC = global.RiftChampions;
    const src = RC && RC.icon ? RC.icon(name) : '';
    if (!src) { iconCache[name] = null; return null; }
    const img = new Image();
    const rec = { img, ready: false };
    img.onload = () => { rec.ready = true; };
    img.onerror = () => { rec.ready = false; };
    img.src = src;
    iconCache[name] = rec;
    return rec;
  }

  let inst = null;

  function geometry(st) {
    const W = st.w, H = st.h;
    const S = Math.max(100, Math.min(W, H) - CONFIG.pad * 2);
    const ox = (W - S) / 2, oy = (H - S) / 2;
    return { W, H, S, ox, oy, X: (v) => ox + v * S, Y: (v) => oy + v * S };
  }

  function mount(canvas, game, opts) {
    destroy();
    loadMap();
    if (!canvas || !game) return null;
    opts = opts || {};
    const mf = game.mapFrames || { step: 0.25, duration: game.duration || 36, frames: [], pulses: [] };
    const st = {
      canvas, ctx: canvas.getContext('2d'), mf, game, opts,
      min: 0, target: 0, raf: 0, last: 0, dpr: 1, w: 0, h: 0,
      ripples: [], command: null, auto: !!opts.auto, autoAcc: 0,
      colorA: (opts.colors && opts.colors.A) || C.A,
      colorB: (opts.colors && opts.colors.B) || C.B,
      picks: opts.picks || game.picks || null,
      onMinute: typeof opts.onMinute === 'function' ? opts.onMinute : null,
      hover: null
    };
    inst = st;
    resize();
    st.onClick = (e) => {
      const G = geometry(st);
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left, y = e.clientY - rect.top;
      // 时间轴区域点击跳转
      if (y >= G.H - 22 && y <= G.H - 2 && x >= G.ox && x <= G.ox + G.S) {
        seek(((x - G.ox) / G.S) * (st.mf.duration || 36));
        return;
      }
      // 地图区域点击定位到最近事件
      const nx = (x - G.ox) / G.S, ny = (y - G.oy) / G.S;
      const pulse = (st.mf.pulses || []).slice().sort((a, b) => {
        const da = Math.hypot((ZONES[a.zone] ? ZONES[a.zone].x : 0.5) - nx, (ZONES[a.zone] ? ZONES[a.zone].y : 0.5) - ny);
        const db = Math.hypot((ZONES[b.zone] ? ZONES[b.zone].x : 0.5) - nx, (ZONES[b.zone] ? ZONES[b.zone].y : 0.5) - ny);
        return da - db;
      })[0];
      if (pulse) seek(pulse.min);
    };
    st.onMove = (e) => {
      const G = geometry(st);
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left, y = e.clientY - rect.top;
      const f = frameAt(st, st.min);
      let best = null, bestD = G.S * 0.045;
      if (f) f.units.forEach((u) => {
        const d = Math.hypot(G.X(u.x) - x, G.Y(u.y) - y);
        if (d < bestD) { bestD = d; best = u; }
      });
      st.hover = best;
    };
    st.onLeave = () => { st.hover = null; };
    canvas.addEventListener('click', st.onClick);
    canvas.addEventListener('mousemove', st.onMove);
    canvas.addEventListener('mouseleave', st.onLeave);
    canvas.style.cursor = 'pointer';
    if (typeof ResizeObserver !== 'undefined') {
      st.ro = new ResizeObserver(() => resize());
      st.ro.observe(canvas);
    } else {
      st.onResize = () => resize();
      global.addEventListener('resize', st.onResize);
    }
    st.last = 0;
    st.raf = requestAnimationFrame(loop);
    return api;
  }

  function resize() {
    const st = inst; if (!st) return;
    const rect = st.canvas.getBoundingClientRect();
    const w = Math.max(140, rect.width || st.canvas.clientWidth || 420);
    const h = Math.max(140, rect.height || st.canvas.clientHeight || 320);
    const dpr = Math.min(2, global.devicePixelRatio || 1);
    st.dpr = dpr; st.w = w; st.h = h;
    st.canvas.width = Math.round(w * dpr);
    st.canvas.height = Math.round(h * dpr);
    st.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function loop(ts) {
    const st = inst; if (!st) return;
    const dt = st.last ? Math.min(64, ts - st.last) : 16;
    st.last = ts;
    if (st.auto) {
      st.autoAcc += dt;
      const step = CONFIG.autoMsPerMin;
      if (st.autoAcc >= step) {
        const add = Math.floor(st.autoAcc / step);
        st.autoAcc -= add * step;
        st.target = clamp(st.target + add * 0.25, 0, st.mf.duration);
      }
    }
    st.min += (st.target - st.min) * clamp(dt / CONFIG.ease, 0, 1);
    if (Math.abs(st.target - st.min) < 0.01) st.min = st.target;
    draw(st, ts);
    st.raf = requestAnimationFrame(loop);
  }

  function frameAt(st, min) {
    const frames = st.mf.frames;
    if (!frames || !frames.length) return null;
    const step = st.mf.step || 0.25;
    const i = clamp(Math.floor(min / step), 0, frames.length - 1);
    const j = Math.min(i + 1, frames.length - 1);
    const k = clamp((min - frames[i].min) / step, 0, 1);
    const f = frames[i], g = frames[j];
    const units = (f.units || []).map((u, idx) => {
      const v = g.units && g.units[idx] ? g.units[idx] : u;
      return { x: lerp(u.x, v.x, k), y: lerp(u.y, v.y, k), side: u.side, role: u.role };
    });
    return {
      min, units, goldDiff: lerp(f.goldDiff, g.goldDiff, k),
      kA: f.kA, kB: f.kB, towerFallen: f.towerFallen,
      zone: f.zone, evType: f.evType
    };
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function drawBase(st, G, ts) {
    const ctx = st.ctx, { W, H, S, ox, oy, X, Y } = G;
    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createRadialGradient(W / 2, H / 2, S * 0.08, W / 2, H / 2, Math.max(W, H) * 0.7);
    bg.addColorStop(0, '#16253a'); bg.addColorStop(1, C.bg);
    ctx.fillStyle = bg;
    roundRect(ctx, 0, 0, W, H, 12); ctx.fill();

    ctx.save();
    roundRect(ctx, 0, 0, W, H, 12); ctx.clip();

    // 官方召唤师峡谷底图（Data Dragon 16.24.1，外缘已透明化）
    if (mapLoaded && mapImg) {
      ctx.save();
      ctx.globalAlpha = 0.92;
      ctx.drawImage(mapImg, ox, oy, S, S);
      ctx.restore();
      // 轻微蓝金暗角，提高战术叠加层对比度
      const vig = ctx.createRadialGradient(ox + S / 2, oy + S / 2, S * 0.25, ox + S / 2, oy + S / 2, S * 0.78);
      vig.addColorStop(0, 'rgba(8,16,28,0)');
      vig.addColorStop(1, 'rgba(8,16,28,0.46)');
      ctx.fillStyle = vig;
      ctx.fillRect(ox, oy, S, S);
    } else {
      // 底图未加载时的程序化兜底
      ctx.fillStyle = '#1b2c36';
      ctx.fillRect(ox, oy, S, S);
      ctx.save();
      ctx.strokeStyle = C.river; ctx.lineWidth = S * CONFIG.laneW * 3.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(X(-0.05), Y(1.05)); ctx.lineTo(X(1.05), Y(-0.05)); ctx.stroke();
      LANES.forEach((r) => {
        const path = LANE_PATH[r];
        ctx.strokeStyle = C.lane; ctx.lineWidth = S * CONFIG.laneW; ctx.lineJoin = 'round';
        ctx.beginPath();
        path.forEach((p, i) => { if (i === 0) ctx.moveTo(X(p[0]), Y(p[1])); else ctx.lineTo(X(p[0]), Y(p[1])); });
        ctx.stroke();
      });
      ctx.restore();
    }

    // 河道流光
    ctx.save();
    ctx.strokeStyle = 'rgba(84, 208, 236, 0.42)';
    ctx.lineWidth = Math.max(1.5, S * 0.004);
    ctx.setLineDash([S * 0.025, S * 0.035]);
    ctx.lineDashOffset = -(ts / 45) % (S * 0.06);
    ctx.beginPath(); ctx.moveTo(X(-0.02), Y(1.02)); ctx.lineTo(X(1.02), Y(-0.02)); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 三路推进线（细金线）
    LANES.forEach((r) => {
      const path = LANE_PATH[r];
      ctx.beginPath();
      path.forEach((p, i) => { if (i === 0) ctx.moveTo(X(p[0]), Y(p[1])); else ctx.lineTo(X(p[0]), Y(p[1])); });
      ctx.lineWidth = Math.max(1.2, S * CONFIG.laneW * 0.16);
      ctx.strokeStyle = C.lane;
      ctx.stroke();
    });
  }

  function drawStructures(st, G, f) {
    const ctx = st.ctx, { S, X, Y } = G;
    const fallen = f ? f.towerFallen : 0;
    const towerSpots = [];
    LANES.forEach((r) => {
      [0.20, 0.36, 0.52].forEach((t) => towerSpots.push({ role: r, t, side: 'A', color: st.colorA }));
      [0.80, 0.64, 0.48].forEach((t) => towerSpots.push({ role: r, t, side: 'B', color: st.colorB }));
    });
    towerSpots.sort((a, b) => (b.side === 'A' ? b.t : 1 - b.t) - (a.side === 'A' ? a.t : 1 - a.t));
    const r = Math.max(3, S * 0.010);
    towerSpots.forEach((sp, i) => {
      const alive = i >= Math.min(fallen, towerSpots.length - 2);
      const p = pathPoint(sp.role, sp.t);
      ctx.save();
      ctx.translate(X(p.x), Y(p.y));
      ctx.rotate(Math.PI / 4);
      if (alive) {
        ctx.shadowColor = sp.color; ctx.shadowBlur = 6;
        ctx.fillStyle = sp.color;
        ctx.fillRect(-r, -r, r * 2, r * 2);
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 1;
        ctx.strokeRect(-r, -r, r * 2, r * 2);
      } else {
        ctx.fillStyle = 'rgba(130,150,180,0.22)';
        ctx.fillRect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6);
      }
      ctx.restore();
    });

    // 基地水晶
    const base = (cx, cy, color, label) => {
      const r0 = S * 0.038;
      ctx.save();
      const g = ctx.createRadialGradient(X(cx), Y(cy), 1, X(cx), Y(cy), r0 * 1.45);
      g.addColorStop(0, color); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(X(cx), Y(cy), r0 * 1.45, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = color; ctx.strokeStyle = C.white; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(X(cx), Y(cy), r0 * 0.62, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = C.white; ctx.font = `800 ${Math.round(S * 0.026)}px "Bahnschrift",sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, X(cx), Y(cy));
      ctx.restore();
    };
    base(0.09, 0.91, st.colorA, 'A');
    base(0.91, 0.09, st.colorB, 'B');

    // 大龙 / 小龙
    const epic = (z, label, color) => {
      const p = ZONES[z]; if (!p) return;
      const r = Math.max(7, S * 0.024);
      ctx.save();
      ctx.translate(X(p.x), Y(p.y));
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(10,18,30,0.86)'; ctx.fill();
      ctx.strokeStyle = color; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = color; ctx.font = `800 ${Math.round(S * 0.022)}px sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, 0.5);
      ctx.restore();
    };
    epic('baron', '大龙', C.gold);
    epic('dragon', '小龙', C.dragon);
  }

  function drawRipples(st, G, ts) {
    const ctx = st.ctx, { S, X, Y } = G;
    st.ripples = st.ripples.filter((rp) => ts - rp.t0 < CONFIG.rippleMs);
    st.ripples.forEach((rp) => {
      const k = (ts - rp.t0) / CONFIG.rippleMs;
      const p = ZONES[rp.zone] || ZONES.mid;
      const col = rp.color || (rp.side === 'A' ? st.colorA : st.colorB);
      ctx.beginPath();
      ctx.arc(X(p.x), Y(p.y), S * (0.022 + k * (rp.strong ? 0.14 : 0.09)), 0, Math.PI * 2);
      ctx.strokeStyle = col; ctx.globalAlpha = (1 - k) * (rp.strong ? 0.85 : 0.55);
      ctx.lineWidth = rp.strong ? 2.8 : 1.8; ctx.stroke();
      ctx.globalAlpha = 1;
    });
    if (st.command) {
      const p = ZONES[st.command.zone] || ZONES.mid;
      const pulse = 0.5 + 0.5 * Math.sin(ts / 220);
      ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), S * (0.05 + pulse * 0.012), 0, Math.PI * 2);
      ctx.setLineDash([5, 4]); ctx.strokeStyle = C.gold; ctx.lineWidth = 2.2; ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = C.gold; ctx.font = `800 ${Math.round(S * 0.028)}px sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('令', X(p.x), Y(p.y));
    }
  }

  function drawUnits(st, G, f) {
    if (!f) return;
    const ctx = st.ctx, { S, X, Y } = G;
    const r = Math.max(5, S * CONFIG.unitR);
    f.units.forEach((u) => {
      const col = u.side === 'A' ? st.colorA : st.colorB;
      const cx = X(u.x), cy = Y(u.y);
      const champ = st.picks && st.picks[u.side] ? st.picks[u.side][u.role] : null;
      const icon = championIcon(champ);
      ctx.save();
      // 队伍色外圈 + 阴影
      ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 5;
      ctx.beginPath(); ctx.arc(cx, cy, r + 2.4, 0, Math.PI * 2);
      ctx.fillStyle = col; ctx.fill();
      ctx.shadowBlur = 0;
      ctx.beginPath(); ctx.arc(cx, cy, r - 0.6, 0, Math.PI * 2);
      ctx.fillStyle = '#0f1b2d'; ctx.fill();
      if (icon && icon.ready) {
        ctx.save();
        ctx.beginPath(); ctx.arc(cx, cy, r - 0.8, 0, Math.PI * 2); ctx.clip();
        ctx.drawImage(icon.img, cx - r, cy - r, r * 2, r * 2);
        ctx.restore();
      } else {
        ctx.fillStyle = C.white; ctx.font = `800 ${Math.round(r * 1.05)}px sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(ROLE_CN[u.role] || '?', cx, cy + 0.5);
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.arc(cx, cy, r + 2.4, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    });
    // 悬停提示
    if (st.hover) {
      const u = st.hover;
      const champ = st.picks && st.picks[u.side] ? st.picks[u.side][u.role] : '';
      const txt = `${champ || u.role} · ${ROLE_CN[u.role] || ''}`;
      ctx.save();
      ctx.font = `700 ${Math.max(10, Math.round(S * 0.022))}px sans-serif`;
      const tw = ctx.measureText(txt).width + 14;
      const hx = clamp(X(u.x) - tw / 2, 4, G.W - tw - 4);
      const hy = clamp(Y(u.y) - r - 28, 4, G.H - 30);
      ctx.fillStyle = 'rgba(8,16,28,0.92)';
      roundRect(ctx, hx, hy, tw, 22, 6); ctx.fill();
      ctx.strokeStyle = u.side === 'A' ? st.colorA : st.colorB; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = C.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(txt, hx + tw / 2, hy + 11);
      ctx.restore();
    }
  }

  function drawHud(st, G, f) {
    const ctx = st.ctx, { W, H, S, ox, oy, X, Y } = G;
    const min = Math.floor(st.min);
    const pad = 6;
    ctx.save();
    ctx.fillStyle = 'rgba(8,16,28,0.82)';
    roundRect(ctx, ox + pad, oy + pad, 104, 24, 6); ctx.fill();
    ctx.strokeStyle = C.frame; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = C.ink; ctx.font = `700 11px "Bahnschrift","DIN Alternate",sans-serif`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(`${String(min).padStart(2, '0')}'   ${f ? (f.kA + ' : ' + f.kB) : '0 : 0'}`, ox + pad + 8, oy + pad + 12);

    if (f && Math.abs(f.goldDiff) > 60) {
      const txt = `${f.goldDiff > 0 ? 'A +' : 'B +'}${Math.abs(Math.round(f.goldDiff))} G`;
      ctx.fillStyle = 'rgba(8,16,28,0.82)';
      roundRect(ctx, ox + S - pad - 92, oy + pad, 92, 24, 6); ctx.fill();
      ctx.strokeStyle = C.frame; ctx.stroke();
      ctx.fillStyle = f.goldDiff > 0 ? st.colorA : st.colorB;
      ctx.textAlign = 'right';
      ctx.fillText(txt, ox + S - pad - 8, oy + pad + 12);
    }

    // 底部可点击时间轴 + 事件刻度
    const ty = H - 14, tx = ox, tw = S;
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    roundRect(ctx, tx, ty, tw, 4, 2); ctx.fill();
    const prog = clamp(st.min / (st.mf.duration || 36), 0, 1);
    ctx.fillStyle = C.gold;
    roundRect(ctx, tx, ty, Math.max(2, tw * prog), 4, 2); ctx.fill();
    (st.mf.pulses || []).forEach((p) => {
      const px = tx + clamp(p.min / (st.mf.duration || 36), 0, 1) * tw;
      ctx.fillStyle = p.important ? C.gold : 'rgba(200,220,245,0.55)';
      ctx.beginPath(); ctx.arc(px, ty + 2, p.important ? 3 : 1.8, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = C.gold;
    ctx.beginPath(); ctx.arc(tx + tw * prog, ty + 2, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    if (st.onMinute && f) st.onMinute(min, f);
  }

  function draw(st, ts) {
    const G = geometry(st);
    const f = frameAt(st, st.min);
    drawBase(st, G, ts);
    ctxClip(st, G);
    drawStructures(st, G, f);
    drawRipples(st, G, ts);
    drawUnits(st, G, f);
    st.ctx.restore();
    ctxFrame(st, G);
    drawHud(st, G, f);
  }

  function ctxClip(st, G) {
    st.ctx.save();
    st.ctx.beginPath();
    st.ctx.rect(G.ox, G.oy, G.S, G.S);
    st.ctx.clip();
  }
  function ctxFrame(st, G) {
    const ctx = st.ctx;
    ctx.strokeStyle = C.frame; ctx.lineWidth = 1;
    roundRect(ctx, 0.5, 0.5, G.W - 1, G.H - 1, 12); ctx.stroke();
    ctx.strokeStyle = 'rgba(242,198,92,0.16)';
    ctx.strokeRect(G.ox + 0.5, G.oy + 0.5, G.S - 1, G.S - 1);
  }

  function seek(min) {
    if (!inst) return;
    inst.auto = false;
    inst.target = clamp(Number(min) || 0, 0, inst.mf.duration || 36);
  }
  function auto(on) {
    if (!inst) return;
    inst.auto = !!on; inst.autoAcc = 0;
  }
  function pulse(zone, side, strong) {
    if (!inst) return;
    inst.ripples.push({
      zone: zone || 'mid', side: side || null, strong: !!strong,
      t0: (typeof performance !== 'undefined' ? performance.now() : Date.now())
    });
    if (inst.ripples.length > 8) inst.ripples.shift();
  }
  function setCommand(cmd) {
    if (!inst) return;
    inst.command = cmd || null;
    if (cmd) pulse(cmd.zone, null, true);
  }
  function destroy() {
    if (!inst) return;
    cancelAnimationFrame(inst.raf);
    if (inst.ro) inst.ro.disconnect();
    if (inst.onResize) global.removeEventListener('resize', inst.onResize);
    if (inst.onClick) inst.canvas.removeEventListener('click', inst.onClick);
    if (inst.onMove) inst.canvas.removeEventListener('mousemove', inst.onMove);
    if (inst.onLeave) inst.canvas.removeEventListener('mouseleave', inst.onLeave);
    inst = null;
  }

  const api = { mount, seek, auto, pulse, setCommand, destroy, resize, pathPoint, version: '2.0' };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.RiftMap = api;
})(typeof window !== 'undefined' ? window : globalThis);
