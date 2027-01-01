/* ==========================================================================
   RIFT EXEC · 实时战术地图（Canvas 2D，程序化绘制，零依赖）
   用法：RiftMap.mount(canvas, game, opts) → seek(min) / pulse(zone, side) / setCommand(cmd) / destroy()
   ========================================================================== */
(function (global) {
  'use strict';

  // === CONFIG === 可调参数集中在这里
  const CONFIG = {
    pad: 16,                 // 画布内边距
    ease: 190,               // 时间轴缓动系数（ms），越小越跟手
    unitR: 0.019,            // 选手圆点半径（相对画布短边）
    laneW: 0.026,            // 兵线路径宽度（相对画布宽）
    riverW: 0.105,           // 河道宽度
    rippleMs: 1150,          // 事件涟漪持续
    autoMsPerMin: 240        // 自动播放时每「比赛分钟」对应的现实毫秒
  };

  const C = {
    bg: '#eaf1e6',
    bgEdge: 'rgba(30,52,90,0.10)',
    river: 'rgba(214,232,246,0.9)',
    riverEdge: 'rgba(47,111,208,0.14)',
    lane: '#f7f4e9',
    laneEdge: 'rgba(30,52,90,0.10)',
    jungleA: 'rgba(47,111,208,0.055)',
    jungleB: 'rgba(195,64,82,0.055)',
    ink: '#46566f',
    faint: 'rgba(30,52,90,0.22)',
    A: '#2f6fd0',
    B: '#c34052',
    gold: '#a87a17',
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

  let inst = null;

  function mount(canvas, game, opts) {
    destroy();
    if (!canvas || !game) return null;
    opts = opts || {};
    const mf = game.mapFrames || { step: 0.25, duration: game.duration || 36, frames: [], pulses: [] };
    const st = {
      canvas, ctx: canvas.getContext('2d'), mf, game, opts,
      min: 0, target: 0, raf: 0, last: 0, dpr: 1, w: 0, h: 0,
      ripples: [], command: null, auto: !!opts.auto, autoAcc: 0,
      colorA: (opts.colors && opts.colors.A) || C.A,
      colorB: (opts.colors && opts.colors.B) || C.B,
      onMinute: typeof opts.onMinute === 'function' ? opts.onMinute : null
    };
    inst = st;
    resize();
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
    const w = Math.max(120, rect.width || st.canvas.clientWidth || 420);
    const h = Math.max(120, rect.height || st.canvas.clientHeight || 320);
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

  function draw(st, ts) {
    const ctx = st.ctx;
    const W = st.w, H = st.h, P = CONFIG.pad;
    const w = W - P * 2, h = H - P * 2;
    const X = (v) => P + v * w, Y = (v) => P + v * h;
    const S = Math.min(w, h);
    ctx.clearRect(0, 0, W, H);

    // 底板
    ctx.save();
    roundRect(ctx, 0, 0, W, H, 12);
    ctx.clip();
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, W, H);

    // 双方野区色块（对角三角）
    ctx.fillStyle = C.jungleA;
    ctx.beginPath(); ctx.moveTo(X(0), Y(1)); ctx.lineTo(X(0.62), Y(1)); ctx.lineTo(X(0), Y(0.38)); ctx.closePath(); ctx.fill();
    ctx.fillStyle = C.jungleB;
    ctx.beginPath(); ctx.moveTo(X(1), Y(0)); ctx.lineTo(X(0.38), Y(0)); ctx.lineTo(X(1), Y(0.62)); ctx.closePath(); ctx.fill();

    // 河道（左下 → 右上对角带）
    ctx.strokeStyle = C.river;
    ctx.lineWidth = w * CONFIG.riverW;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(X(-0.05), Y(1.05)); ctx.lineTo(X(1.05), Y(-0.05)); ctx.stroke();
    ctx.strokeStyle = C.riverEdge;
    ctx.lineWidth = w * CONFIG.riverW + 2;
    ctx.beginPath(); ctx.moveTo(X(-0.05), Y(1.05)); ctx.lineTo(X(1.05), Y(-0.05)); ctx.stroke();

    // 三路 + 打野/辅助路径
    const drawPath = (role, width, color) => {
      const path = LANE_PATH[role];
      ctx.beginPath();
      path.forEach((p, i) => { if (i === 0) ctx.moveTo(X(p[0]), Y(p[1])); else ctx.lineTo(X(p[0]), Y(p[1])); });
      ctx.lineWidth = width; ctx.strokeStyle = color; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
    };
    LANES.forEach((r) => { drawPath(r, w * 0.034, C.laneEdge); drawPath(r, w * CONFIG.laneW, C.lane); });
    drawPath('JGL', w * 0.009, 'rgba(30,52,90,0.10)');

    // 基地
    const base = (cx, cy, color, label) => {
      const r = S * 0.055;
      const g = ctx.createRadialGradient(X(cx), Y(cy), 1, X(cx), Y(cy), r);
      g.addColorStop(0, color); g.addColorStop(1, 'rgba(255,255,255,0.15)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(X(cx), Y(cy), r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = C.white; ctx.font = `700 ${Math.round(S * 0.026)}px sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, X(cx), Y(cy));
    };
    base(0.09, 0.91, st.colorA, 'A');
    base(0.91, 0.09, st.colorB, 'B');

    // 资源点
    const epic = (z, label, color) => {
      const p = ZONES[z]; if (!p) return;
      const r = S * 0.021;
      ctx.save();
      ctx.translate(X(p.x), Y(p.y)); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = 'rgba(255,255,255,0.86)'; ctx.strokeStyle = color; ctx.lineWidth = 1.6;
      ctx.fillRect(-r, -r, r * 2, r * 2); ctx.strokeRect(-r, -r, r * 2, r * 2);
      ctx.restore();
      ctx.fillStyle = color; ctx.font = `700 ${Math.round(S * 0.019)}px sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, X(p.x), Y(p.y));
    };
    epic('baron', '大龙', C.gold);
    epic('dragon', '小龙', '#0f8f86');

    // 防御塔：三路各 3 座，按已拔塔数熄灭
    const f = frameAt(st, st.min);
    const fallen = f ? f.towerFallen : 0;
    const towerSpots = [];
    LANES.forEach((r) => {
      [0.20, 0.36, 0.52].forEach((t) => towerSpots.push({ role: r, t, side: 'A', color: st.colorA }));
      [0.80, 0.64, 0.48].forEach((t) => towerSpots.push({ role: r, t, side: 'B', color: st.colorB }));
    });
    // 按离自家基地的远近排序，先掉外塔
    towerSpots.sort((a, b) => (b.side === 'A' ? b.t : 1 - b.t) - (a.side === 'A' ? a.t : 1 - a.t));
    towerSpots.forEach((sp, i) => {
      const alive = i >= Math.min(fallen, towerSpots.length - 2);
      const p = pathPoint(sp.role, sp.t);
      const r = S * 0.009;
      ctx.beginPath();
      ctx.rect(X(p.x) - r, Y(p.y) - r, r * 2, r * 2);
      ctx.fillStyle = alive ? sp.color : 'rgba(30,52,90,0.10)';
      ctx.fill();
      if (alive) { ctx.strokeStyle = C.white; ctx.lineWidth = 1; ctx.stroke(); }
    });

    // 事件涟漪
    st.ripples = st.ripples.filter((rp) => ts - rp.t0 < CONFIG.rippleMs);
    st.ripples.forEach((rp) => {
      const k = (ts - rp.t0) / CONFIG.rippleMs;
      const p = ZONES[rp.zone] || ZONES.mid;
      const col = rp.color || (rp.side === 'A' ? st.colorA : st.colorB);
      ctx.beginPath();
      ctx.arc(X(p.x), Y(p.y), S * (0.018 + k * (rp.strong ? 0.16 : 0.10)), 0, Math.PI * 2);
      ctx.strokeStyle = col; ctx.globalAlpha = (1 - k) * (rp.strong ? 0.72 : 0.45);
      ctx.lineWidth = rp.strong ? 2.6 : 1.8; ctx.stroke();
      ctx.globalAlpha = 1;
    });

    // 指挥标记
    if (st.command) {
      const p = ZONES[st.command.zone] || ZONES.mid;
      const pulse = 0.5 + 0.5 * Math.sin(ts / 220);
      ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), S * (0.05 + pulse * 0.012), 0, Math.PI * 2);
      ctx.setLineDash([4, 4]); ctx.strokeStyle = C.gold; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = C.gold; ctx.font = `800 ${Math.round(S * 0.026)}px sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('令', X(p.x), Y(p.y));
    }

    // 10 名选手（帧间插值）
    if (f) {
      f.units.forEach((u) => {
        const col = u.side === 'A' ? st.colorA : st.colorB;
        const r = Math.max(3, S * CONFIG.unitR);
        ctx.beginPath(); ctx.arc(X(u.x), Y(u.y), r + 2.1, 0, Math.PI * 2);
        ctx.fillStyle = C.white; ctx.fill();
        ctx.beginPath(); ctx.arc(X(u.x), Y(u.y), r, 0, Math.PI * 2);
        ctx.fillStyle = col; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1; ctx.stroke();
      });
    }

    // 兵线前沿（优势方推进）
    if (f) {
      const lead = clamp(f.goldDiff / 9000, -0.22, 0.22);
      const prog = clamp(st.min / (st.mf.duration || 36), 0, 1);
      LANES.forEach((r) => {
        const t = clamp(0.5 + lead * 0.9 + (prog - 0.5) * 0.1, 0.12, 0.88);
        const p = pathPoint(r, t);
        ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), 2.2, 0, Math.PI * 2);
        ctx.fillStyle = lead >= 0 ? st.colorA : st.colorB; ctx.globalAlpha = 0.75; ctx.fill(); ctx.globalAlpha = 1;
      });
    }

    ctx.restore();
    ctx.strokeStyle = C.bgEdge; ctx.lineWidth = 1;
    roundRect(ctx, 0.5, 0.5, W - 1, H - 1, 12); ctx.stroke();

    // HUD：比赛时间 + 经济差
    const min = Math.floor(st.min);
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    roundRect(ctx, P, P, 96, 24, 7); ctx.fill();
    ctx.fillStyle = C.ink; ctx.font = `700 11px "Bahnschrift","DIN Alternate",sans-serif`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(`${String(min).padStart(2, '0')}'  ${f ? (f.kA + ' : ' + f.kB) : '0 : 0'}`, P + 8, P + 12);
    if (f && Math.abs(f.goldDiff) > 60) {
      const txt = `${f.goldDiff > 0 ? '+A' : '+B'} ${Math.abs(Math.round(f.goldDiff))}`;
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      roundRect(ctx, W - P - 78, P, 78, 24, 7); ctx.fill();
      ctx.fillStyle = f.goldDiff > 0 ? st.colorA : st.colorB;
      ctx.textAlign = 'right';
      ctx.fillText(txt, W - P - 8, P + 12);
    }
    if (st.onMinute && f) st.onMinute(min, f);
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
    inst = null;
  }

  const api = { mount, seek, auto, pulse, setCommand, destroy, resize, pathPoint };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.RiftMap = api;
})(typeof window !== 'undefined' ? window : globalThis);
