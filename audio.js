/* ======================================================================
   峡谷操盘手 · RIFT EXEC — 音效 / 语音解说 / 自定义语音包模块
   纯前端实现，零外部音频依赖，可直接运行于 file:// 与 GitHub Pages：
   1) WebAudio 程序化合成音效（击杀、团战、大龙、远古龙、五杀、胜利等）
   2) 浏览器 Web Speech API 多语音 TTS 解说（自动规避队列积压，重要事件打断）
   3) IndexedDB 自定义语音包（Blob 本地存储，不占 localStorage 配额；不可用时回退内存）
   ====================================================================== */
(function (global) {
  'use strict';

  const VOICE_SLOTS = [
    { id: 'firstblood', name: '一血爆发', hint: '首杀 / 前期一血交锋触发' },
    { id: 'fight', name: '精彩团战', hint: '大型正面团战或 3 杀以上交锋' },
    { id: 'baron', name: '纳什男爵', hint: '大龙击杀或抢龙时触发' },
    { id: 'elder', name: '龙魂 / 远古龙', hint: '龙魂决战或远古巨龙争夺触发' },
    { id: 'penta', name: '五杀时刻', hint: '选手豪取五杀时触发（优先级最高）' },
    { id: 'command', name: '临场指挥', hint: '你下达临场指令并奏效时触发' },
    { id: 'victory', name: '比赛 / 系列赛胜利', hint: '本局或整场赢下系列赛时触发' },
    { id: 'defeat', name: '遗憾落败', hint: '我方输掉系列赛时触发' },
    { id: 'bp', name: 'BP 对位登场', hint: '每局开场 BP 对位面板展开时触发' },
    { id: 'crowd', name: '观众声浪', hint: '主场气势高涨 / 关键人气节点触发' },
    { id: 'pause', name: '战术暂停', hint: 'BO5 战术暂停与战术板布置时触发' }
  ];

  const DEFAULTS = {
    sfxEnabled: true, sfxVolume: 0.45,
    ttsEnabled: false, ttsVoiceURI: 'auto', ttsRate: 1.08, ttsPitch: 1.0, ttsVolume: 0.9,
    customVoiceEnabled: true, customVoiceVolume: 0.85
  };

  let settings = Object.assign({}, DEFAULTS);
  let ctx = null, masterGain = null;
  let voicesCache = [];
  let voicesBound = false;
  let audioEl = null;           // 当前播放的自定义语音 Audio 对象
  let currentCustomSlot = null;
  let activeNodes = new Set();  // 正在发声的合成节点，便于 stopAll 立即停止
  let lastEventKey = '';        // 防止同一事件重复发声
  let unlocked = false;

  /* --------------------------- IndexedDB 语音包存储 --------------------------- */
  const DB_NAME = 'rift_exec_audio_v1';
  const STORE = 'clips';
  let dbPromise = null;
  let idbBroken = false;
  const memBlobs = new Map();       // slot -> Blob（IndexedDB 不可用时的会话级兜底）
  const clipMeta = {};              // slot -> { name, size, type, updatedAt }
  const objUrlCache = {};           // slot -> objectURL

  function openDB() {
    if (idbBroken) return Promise.resolve(null);
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve) => {
      try {
        if (!global.indexedDB) { idbBroken = true; resolve(null); return; }
        const req = global.indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => { idbBroken = true; resolve(null); };
        req.onblocked = () => { idbBroken = true; resolve(null); };
      } catch (e) { idbBroken = true; resolve(null); }
    });
    return dbPromise;
  }

  function refreshClips() {
    return openDB().then((db) => {
      if (!db) {
        Object.keys(memBlobs).forEach((slot) => {
          const b = memBlobs.get(slot);
          clipMeta[slot] = { name: (b && (b.__metaName || b.name)) || ('自定义音频·' + slot), size: b.size || 0, type: b.type || 'audio/*', updatedAt: Date.now(), memoryOnly: true };
        });
        return Object.assign({}, clipMeta);
      }
      return new Promise((resolve) => {
        try {
          const nextMeta = {};
          const tx = db.transaction(STORE, 'readonly');
          const cur = tx.objectStore(STORE).openCursor();
          cur.onsuccess = () => {
            const c = cur.result;
            if (c) {
              const v = c.value || {};
              const slot = c.key;
              const b = memBlobs.get(slot);
              nextMeta[slot] = { name: v.name || (b && b.name) || slot, size: v.size || (v.blob ? v.blob.size : 0), type: v.type || '', updatedAt: v.updatedAt || 0 };
              if (b) { /* 已缓存 Blob 可直接同步播放 */ }
              c.continue();
            } else {
              Object.keys(clipMeta).forEach((k) => { delete clipMeta[k]; });
              Object.assign(clipMeta, nextMeta);
              resolve(Object.assign({}, clipMeta));
            }
          };
          cur.onerror = () => resolve(Object.assign({}, clipMeta));
        } catch (e) { resolve(Object.assign({}, clipMeta)); }
      });
    });
  }

  function saveClip(slot, file) {
    if (!file || VOICE_SLOTS.every((s) => s.id !== slot)) return Promise.reject(new Error('无效的语音槽位或文件'));
    const item = { blob: file, name: file.name || '自定义语音', type: file.type || 'audio/*', size: file.size || 0, updatedAt: Date.now() };
    const finish = () => {
      clipMeta[slot] = { name: item.name, size: item.size, type: item.type, updatedAt: item.updatedAt };
      if (objUrlCache[slot]) { try { URL.revokeObjectURL(objUrlCache[slot]); } catch (e) { /* noop */ } delete objUrlCache[slot]; }
      return clipMeta[slot];
    };
    return openDB().then((db) => {
      if (!db) {
        try { file.__fileName = item.name; } catch (e) { /* Blob 只读则忽略 */ }
        memBlobs.set(slot, file);
        memBlobs.get(slot).__metaName = item.name;
        return finish();
      }
      return new Promise((resolve, reject) => {
        try {
          const tx = db.transaction(STORE, 'readwrite');
          tx.objectStore(STORE).put(item, slot);
          tx.oncomplete = () => { memBlobs.set(slot, file); resolve(finish()); };
          tx.onerror = () => { memBlobs.set(slot, file); resolve(finish()); }; // 写入失败仍保留会话内可用
        } catch (e) { memBlobs.set(slot, file); resolve(finish()); }
      });
    });
  }

  function deleteClip(slot) {
    memBlobs.delete(slot);
    delete clipMeta[slot];
    if (objUrlCache[slot]) { try { URL.revokeObjectURL(objUrlCache[slot]); } catch (e) { /* noop */ } delete objUrlCache[slot]; }
    if (currentCustomSlot === slot) stopCustomAudio();
    return openDB().then((db) => {
      if (!db) return true;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction(STORE, 'readwrite');
          tx.objectStore(STORE).delete(slot);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(true);
        } catch (e) { resolve(true); }
      });
    });
  }

  function getClipBlob(slot) {
    if (memBlobs.has(slot)) return Promise.resolve(memBlobs.get(slot));
    return openDB().then((db) => {
      if (!db) return null;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction(STORE, 'readonly');
          const req = tx.objectStore(STORE).get(slot);
          req.onsuccess = () => {
            const v = req.result;
            if (v && v.blob) { memBlobs.set(slot, v.blob); resolve(v.blob); } else resolve(null);
          };
          req.onerror = () => resolve(null);
        } catch (e) { resolve(null); }
      });
    });
  }

  function getClipBlobSync(slot) {
    return memBlobs.get(slot) || null;
  }

  function getClipURLSync(slot) {
    const b = getClipBlobSync(slot);
    if (!b) return null;
    if (objUrlCache[slot]) return objUrlCache[slot];
    try { objUrlCache[slot] = URL.createObjectURL(b); return objUrlCache[slot]; } catch (e) { return null; }
  }

  /* --------------------------- WebAudio 音效合成 --------------------------- */
  function ensureAudioCtx() {
    try {
      if (ctx) {
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        return ctx;
      }
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = 1;
      masterGain.connect(ctx.destination);
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    } catch (e) { return null; }
  }

  function trackNode(node) {
    activeNodes.add(node);
    const cleanup = () => { try { activeNodes.delete(node); } catch (e) { /* noop */ } };
    node.onended = cleanup;
  }

  function tone(freq, type, dur, opts) {
    const c = ensureAudioCtx(); if (!c) return;
    opts = opts || {};
    const t0 = c.currentTime + (opts.delay || 0);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (opts.endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), t0 + dur);
    const peak = (opts.gain || 0.22);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + (opts.attack || 0.012));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(masterGain);
    trackNode(osc);
    osc.start(t0); osc.stop(t0 + dur + 0.03);
  }

  function noiseBurst(dur, opts) {
    const c = ensureAudioCtx(); if (!c) return;
    opts = opts || {};
    const t0 = c.currentTime + (opts.delay || 0);
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, opts.decay || 2.2);
    const src = c.createBufferSource(); src.buffer = buf;
    const filter = c.createBiquadFilter(); filter.type = opts.filterType || 'lowpass'; filter.frequency.value = opts.freq || 900;
    const g = c.createGain(); g.gain.value = opts.gain || 0.3;
    src.connect(filter); filter.connect(g); g.connect(masterGain);
    trackNode(src);
    src.start(t0);
  }

  const SFX_MAP = {
    firstblood() { tone(880, 'sawtooth', 0.14, { gain: 0.12 }); tone(1320, 'triangle', 0.2, { delay: 0.08, gain: 0.18 }); noiseBurst(0.16, { gain: 0.22, freq: 1800 }); },
    fight() { noiseBurst(0.22, { gain: 0.28, freq: 1200 }); tone(150, 'sawtooth', 0.25, { endFreq: 70, gain: 0.25 }); tone(320, 'square', 0.12, { delay: 0.1, gain: 0.07 }); },
    objective() { tone(587, 'triangle', 0.16, { gain: 0.16 }); tone(880, 'triangle', 0.24, { delay: 0.1, gain: 0.18 }); },
    tower() { noiseBurst(0.3, { gain: 0.32, freq: 600 }); tone(110, 'sine', 0.28, { endFreq: 48, gain: 0.3 }); },
    baron() { [110, 138.6, 164.8].forEach((f) => tone(f, 'sawtooth', 0.85, { attack: 0.08, gain: 0.09 })); noiseBurst(0.5, { gain: 0.3, freq: 420 }); },
    elder() { [146.8, 220, 293.7].forEach((f, i) => tone(f, 'sawtooth', 0.7, { delay: i * 0.08, gain: 0.1 })); noiseBurst(0.6, { gain: 0.28, freq: 800 }); },
    penta() { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => { tone(f, 'triangle', 0.3, { delay: i * 0.09, gain: 0.2 }); tone(f * 0.5, 'sawtooth', 0.25, { delay: i * 0.09, gain: 0.06 }); }); },
    command() { tone(740, 'sine', 0.08, { gain: 0.14 }); tone(1108, 'sine', 0.14, { delay: 0.07, gain: 0.16 }); },
    victory() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 'triangle', i === 3 ? 0.75 : 0.22, { delay: i * 0.14, gain: 0.22 })); },
    defeat() { [440, 392, 349.23, 293.66].forEach((f, i) => tone(f, 'sine', i === 3 ? 0.7 : 0.26, { delay: i * 0.18, gain: 0.2 })); },
    start() { tone(392, 'triangle', 0.18, { gain: 0.14 }); tone(587.33, 'triangle', 0.28, { delay: 0.14, gain: 0.18 }); },
    bp() { [330, 415.3, 493.9].forEach((f, i) => tone(f, 'triangle', 0.12, { delay: i * 0.06, gain: 0.11 })); },
    crowd() { noiseBurst(0.7, { gain: 0.18, freq: 900 }); tone(196, 'sine', 0.45, { attack: 0.1, gain: 0.08 }); },
    pause() { tone(520, 'square', 0.07, { gain: 0.08 }); tone(390, 'sine', 0.16, { delay: 0.09, gain: 0.12 }); },
    ui() { tone(640, 'sine', 0.05, { gain: 0.1 }); }
  };

  function playSfx(kind, opts) {
    opts = opts || {};
    if (!opts.force && !settings.sfxEnabled) return false;
    const fn = SFX_MAP[kind] || SFX_MAP.ui;
    try {
      const c = ensureAudioCtx(); if (!c) return false;
      if (masterGain) masterGain.gain.value = Math.max(0, Math.min(1.5, settings.sfxVolume == null ? 0.45 : settings.sfxVolume)) * 2.0;
      fn();
      return true;
    } catch (e) { return false; }
  }

  /* --------------------------- TTS 语音解说 --------------------------- */
  function speechSupported() { return !!(global.speechSynthesis && global.SpeechSynthesisUtterance); }

  function loadVoices() {
    if (!speechSupported()) return [];
    try {
      const v = global.speechSynthesis.getVoices() || [];
      if (v.length) voicesCache = v.slice();
      if (!voicesBound && global.speechSynthesis.addEventListener) {
        voicesBound = true;
        global.speechSynthesis.addEventListener('voiceschanged', () => {
          try { voicesCache = (global.speechSynthesis.getVoices() || []).slice(); } catch (e) { /* noop */ }
          if (typeof voicesChangedCb === 'function') { try { voicesChangedCb(voicesCache); } catch (e) { /* noop */ } }
        });
      }
    } catch (e) { /* noop */ }
    return voicesCache.slice();
  }
  let voicesChangedCb = null;

  function listVoices() { return loadVoices(); }

  function pickAutoVoice() {
    const vs = voicesCache.length ? voicesCache : loadVoices();
    if (!vs.length) return null;
    const find = (pred) => vs.find(pred);
    return find((v) => /zh[-_]CN/i.test(v.lang) && /Microsoft|Google|Xiaoxiao|Yunxi|Ting|Mei/i.test(v.name))
      || find((v) => /zh[-_]CN/i.test(v.lang))
      || find((v) => /^zh/i.test(v.lang))
      || vs[0];
  }

  function resolveVoice(uri) {
    if (!uri || uri === 'auto') return pickAutoVoice();
    const vs = voicesCache.length ? voicesCache : loadVoices();
    return vs.find((v) => v.voiceURI === uri) || pickAutoVoice();
  }

  function cleanForSpeech(text) {
    return String(text || '')
      .replace(/【([^】]*)】/g, '$1，')
      .replace(/（[^）]*）/g, '')
      .replace(/\([^)]*\)/g, '')
      .replace(/（PENTA KILL）/g, '五杀！')
      .replace(/PENTA KILL/g, '五杀！')
      .replace(/[：:]\s*/g, '，')
      .replace(/\s+/g, ' ')
      .replace(/，+/g, '，')
      .trim()
      .slice(0, 130);
  }

  function speak(text, opts) {
    opts = opts || {};
    if (!opts.force && !settings.ttsEnabled) return false;
    if (!speechSupported()) return false;
    const t = cleanForSpeech(text);
    if (!t) return false;
    try {
      loadVoices();
      const important = !!opts.important;
      // 队列保护：普通播报若上一条还在说就直接跳过，避免解说落后比赛几十秒
      if (!important && global.speechSynthesis.speaking) return false;
      if (important) global.speechSynthesis.cancel();
      // 与自定义语音互斥
      stopCustomAudio();
      const u = new global.SpeechSynthesisUtterance(t);
      const v = resolveVoice(opts.voiceURI || settings.ttsVoiceURI);
      if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'zh-CN';
      u.rate = Number(opts.rate || settings.ttsRate || 1.08);
      u.pitch = Number(opts.pitch || settings.ttsPitch || 1.0);
      u.volume = Math.max(0, Math.min(1, Number(opts.volume != null ? opts.volume : settings.ttsVolume)));
      global.speechSynthesis.speak(u);
      return true;
    } catch (e) { return false; }
  }

  /* --------------------------- 自定义语音播放 --------------------------- */
  function stopCustomAudio() {
    if (audioEl) {
      try { audioEl.pause(); audioEl.currentTime = 0; } catch (e) { /* noop */ }
      audioEl = null;
    }
    currentCustomSlot = null;
  }

  function playSlotClip(slot, opts) {
    opts = opts || {};
    const url = getClipURLSync(slot);
    if (url) return playUrl(url, slot, opts);
    return getClipBlob(slot).then((b) => {
      if (!b) return false;
      try { objUrlCache[slot] = URL.createObjectURL(b); } catch (e) { return false; }
      return playUrl(objUrlCache[slot], slot, opts);
    });
  }

  function playUrl(url, slot, opts) {
    try {
      if (audioEl && currentCustomSlot === slot && !opts.restart && audioEl.currentTime > 0) return true;
      stopCustomAudio();
      if (global.speechSynthesis) { try { global.speechSynthesis.cancel(); } catch (e) { /* noop */ } }
      const el = new global.Audio(url);
      el.volume = Math.max(0, Math.min(1, settings.customVoiceVolume == null ? 0.85 : settings.customVoiceVolume));
      audioEl = el; currentCustomSlot = slot;
      el.onended = () => { if (audioEl === el) { audioEl = null; currentCustomSlot = null; } };
      el.onerror = () => { if (audioEl === el) { audioEl = null; currentCustomSlot = null; } };
      const p = el.play();
      if (p && p.catch) p.catch(() => { if (audioEl === el) { audioEl = null; currentCustomSlot = null; } });
      return true;
    } catch (e) { return false; }
  }

  function isCustomPlaying() { return !!audioEl && !audioEl.paused && !audioEl.ended; }

  function playSlotPreview(slot) {
    if (slot && clipMeta[slot]) {
      const p = playSlotClip(slot, { restart: true });
      if (p && typeof p.then === 'function') return p;
      return Promise.resolve(!!p);
    }
    const demo = {
      firstblood: '一血爆发！打野下路河道成功抓人，先声夺人！',
      fight: '正面团战打响了！双 C 火力全开，这波零换三太漂亮了！',
      baron: '纳什男爵稳稳拿下！带着大龙 buff，推平对手高地！',
      elder: '远古巨龙降世！斩杀之力加身，一波终结比赛！',
      penta: '五杀！五杀！有没有五杀！他做到了，全场沸腾！',
      command: '临场指挥奏效！教练组这波调整太关键了！',
      victory: '恭喜我们的战队，赢下这场系列赛！',
      defeat: '可惜最后一步棋差一招，调整心态我们下次再来！',
      bp: '双方阵容已经锁定，BP 对位尘埃落定，召唤师峡谷即将开战！',
      crowd: '现场观众山呼海啸，主场声浪把气势推向顶点！',
      pause: '教练组叫停比赛，战术暂停布置关键调整！'
    }[slot] || '峡谷操盘手语音解说测试，欢迎来到召唤师峡谷！';
    return Promise.resolve(speak(demo, { force: true, important: true }));
  }

  /* --------------------------- 比赛事件统一发声 --------------------------- */
  function eventToSlot(ev, ctxInfo) {
    if (!ev) return null;
    const txt = ev.text || '';
    if (ev.type === 'penta' || txt.indexOf('五杀') >= 0) return 'penta';
    if (ev.type === 'firstblood') return 'firstblood';
    if (ev.type === 'elder' || (ev.type === 'objective' && (txt.indexOf('龙魂') >= 0 || txt.indexOf('远古') >= 0))) return 'elder';
    if (ev.type === 'baron') return 'baron';
    if (ev.type === 'pause') return 'pause';
    if (ev.type === 'bp') return 'bp';
    if (ev.type === 'crowd') return 'crowd';
    if (ev.type === 'command') return ev.success === false ? null : 'command';
    if (ev.type === 'end') {
      if (ctxInfo && ctxInfo.userSide) return ev.side === ctxInfo.userSide ? 'victory' : 'defeat';
      return 'victory';
    }
    if (ev.type === 'fight' && (ev.important || txt.indexOf('0 换 5') >= 0)) return 'fight';
    return null;
  }

  function onMatchEvent(ev, info) {
    if (!ev) return;
    const key = `${ev.min}|${ev.type}|${ev.text}`;
    if (key === lastEventKey) return;
    lastEventKey = key;
    info = info || {};

    // 1) 合成音效（重要事件映射专属音效，普通大龙/先锋/塔也各有声音）
    const sfxKind = (ev.type === 'penta' || (ev.text || '').indexOf('五杀') >= 0) ? 'penta'
      : ev.type === 'firstblood' ? 'firstblood'
        : ev.type === 'baron' ? 'baron'
          : ev.type === 'elder' ? 'elder'
            : ev.type === 'inhibitor' || ev.type === 'tower' || ev.type === 'herald' ? 'tower'
              : ev.type === 'objective' ? 'objective'
                : ev.type === 'fight' ? 'fight'
                  : ev.type === 'pause' ? 'pause'
                    : ev.type === 'bp' ? 'bp'
                      : ev.type === 'crowd' ? 'crowd'
                        : ev.type === 'command' ? 'command' : null;
    if (sfxKind) playSfx(sfxKind);
    if (ev.type === 'end') playSfx(info.userSide && ev.side !== info.userSide ? 'defeat' : 'victory');
    if (ev.type === 'crowd' || (ev.important && info && info.crowdPulse)) playSfx('crowd', { force: false });

    // 2) 自定义语音包优先（有对应槽位音频则播放本人/解说录音，不再叠机器人 TTS）
    const slot = eventToSlot(ev, info);
    if (slot && settings.customVoiceEnabled && clipMeta[slot]) {
      const highPrio = slot === 'penta' || slot === 'baron' || slot === 'elder' || slot === 'victory' || slot === 'defeat' || ev.type === 'end';
      if (highPrio || !isCustomPlaying()) playSlotClip(slot);
      return; // 自定义语音已经覆盖解说，避免重叠
    }

    // 3) TTS 解说：只播报重点节点，防止语速跟不上直播
    if (settings.ttsEnabled && (ev.important || ev.type === 'firstblood' || ev.type === 'penta' || ev.type === 'end')) {
      speak(ev.text, { important: ev.type === 'end' || ev.type === 'penta' || ev.type === 'baron' || ev.type === 'elder' || ev.type === 'firstblood' });
    }
  }

  function stopAll() {
    lastEventKey = '';
    try { if (global.speechSynthesis) global.speechSynthesis.cancel(); } catch (e) { /* noop */ }
    stopCustomAudio();
    activeNodes.forEach((n) => { try { n.stop(); } catch (e) { /* noop */ } });
    activeNodes.clear();
  }

  function unlock() {
    unlocked = true;
    ensureAudioCtx();
    if (speechSupported()) {
      loadVoices();
      // 某些浏览器需要用户手势后才允许 speechSynthesis.speak 发音
      try { global.speechSynthesis.resume && global.speechSynthesis.resume(); } catch (e) { /* noop */ }
    }
  }

  function configure(next) {
    settings = Object.assign({}, settings, next || {});
    if (masterGain && ctx) masterGain.gain.value = Math.max(0, Math.min(1.5, settings.sfxVolume == null ? 0.45 : settings.sfxVolume)) * 2.0;
  }

  function bindAutoUnlock(doc) {
    if (!doc || !doc.addEventListener) return;
    const h = () => { if (!unlocked) unlock(); };
    doc.addEventListener('pointerdown', h, { passive: true });
    doc.addEventListener('keydown', h);
  }

  const API = {
    VOICE_SLOTS, DEFAULTS,
    configure, unlock, bindAutoUnlock,
    playSfx, speak, onMatchEvent, stopAll,
    listVoices, refreshClips, saveClip, deleteClip,
    playSlotClip, playSlotPreview, stopCustomAudio,
    getClipMeta: (slot) => clipMeta[slot] || null,
    getClipSummaries: () => Object.assign({}, clipMeta),
    hasCustomClip: (slot) => !!clipMeta[slot],
    isCustomPlaying,
    isSpeechSupported: speechSupported,
    isIndexedDBFallback: () => idbBroken,
    setVoicesChangedCallback: (fn) => { voicesChangedCb = fn; loadVoices(); },
    _cleanForSpeech: cleanForSpeech,
    _eventToSlot: eventToSlot
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  global.RiftAudio = API;
})(typeof window !== 'undefined' ? window : globalThis);
