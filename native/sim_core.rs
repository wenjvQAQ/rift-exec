//! 峡谷操盘手 · RIFT EXEC — Rust 原生涌现式模拟内核 (WASM)
//! - `#![no_std]`、零堆分配、纯数值计算，编译为极小的 wasm32-unknown-unknown 模块
//! - 职责：逐分钟对线经济、团战解算（双向减员与 K/D/A 归属）、小龙/龙魂/远古龙、虚空巢虫/先锋、
//!   大龙逼团与高地决胜团的完整推进；以及批量系列赛蒙特卡洛推演（含局间手感传导）。
//! - 中文战报文案与 UI 元数据由 engine.js 依据本内核输出的结构化事件流组装。
#![no_std]

use core::panic::PanicInfo;
use core::ptr::{addr_of, addr_of_mut};

#[panic_handler]
fn panic(_: &PanicInfo) -> ! {
    loop {}
}

// ---------------- 常量 ----------------
const KILL_W: [f64; 5] = [0.18, 0.21, 0.24, 0.25, 0.12];
const DEATH_W: [f64; 5] = [0.21, 0.21, 0.17, 0.15, 0.26];
const ASSIST_W: [f64; 5] = [0.95, 1.4, 1.15, 0.88, 2.05];
const GOLD_W: [f64; 5] = [0.20, 0.19, 0.22, 0.24, 0.15];
const CS_RATE: [f64; 5] = [8.4, 6.3, 8.8, 9.1, 1.6];
const DMG_W: [f64; 5] = [1.0, 0.95, 1.45, 1.6, 0.45];
const SIM_SENS: f64 = 0.26;
const EV_STRIDE: usize = 20;
const MAX_EVENTS: usize = 48;
const IN_CAP: usize = 1024;
const OUT_CAP: usize = 4096;
const PLAYER_BASE: usize = 64;
const PLAYER_IN_STRIDE: usize = 16;
const P_OUT: usize = 32;
const P_OUT_STRIDE: usize = 12;
const EV_OUT: usize = 160;

// 输入字义映射（与 engine.js 的 NativeBridge 保持一致）：
// 0 eraY | 1 isPlayoff | 2 seedLo | 3 seedHi
// 4 styleA (0 early,1 scaling,2 macro,3 teamfight,4 other) | 5 styleB
// 6 tempoKillsA | 7 tempoKillsB | 8 synergyA | 9 synergyB | 10 effJglA | 11 effJglB
// 12..14 objBiasA (early,dragon,baron) | 15..17 objBiasB
// 18 varFactorA | 19 varFactorB | 20..22 phaseA (含 comp 与克制) | 23..25 phaseB
// 26 compFightA | 27 compFightB | 28 varF | 29 tempoKills(mean) | 30..34 baseFormAdjA | 35..39 baseFormAdjB
// 40 snowballA | 41 snowballB（体系雪球兑现系数，<=0 时按 1.0 处理）
// 玩家块: base 64 + pi*16: 0 pr.early | 1 pr.mid | 2 pr.late | 3 consistency | 4 fight | 5 mech | 6 traitCode | 7 eff

static mut IN_BUF: [f64; IN_CAP] = [0.0; IN_CAP];
static mut OUT_BUF: [f64; OUT_CAP] = [0.0; OUT_CAP];

#[no_mangle]
pub extern "C" fn input_ptr() -> *mut f64 {
    addr_of_mut!(IN_BUF) as *mut f64
}

#[no_mangle]
pub extern "C" fn output_ptr() -> *mut f64 {
    addr_of_mut!(OUT_BUF) as *mut f64
}

#[no_mangle]
pub extern "C" fn kernel_version() -> i32 {
    102 // v1.0.2 Rust 原生模拟内核（选手战力主导 + 风格均衡校准）
}

// ---------------- 纯数学函数（无 libm 依赖） ----------------
#[inline]
fn maxf(a: f64, b: f64) -> f64 { if a > b { a } else { b } }
#[inline]
fn clampf(v: f64, lo: f64, hi: f64) -> f64 { if v < lo { lo } else if v > hi { hi } else { v } }
#[inline]
fn iround(x: f64) -> i32 {
    if x >= 0.0 { (x + 0.5) as i32 } else { (x - 0.5) as i32 }
}
#[inline]
fn r1(x: f64) -> f64 { iround(x * 10.0) as f64 / 10.0 }
#[inline]
fn r2(x: f64) -> f64 { iround(x * 100.0) as f64 / 100.0 }

#[inline]
fn pow2(n: i32) -> f64 {
    if n >= -1022 && n <= 1023 {
        f64::from_bits(((n + 1023) as u64) << 52)
    } else if n < -1022 {
        pow2(n + 1000) * pow2(-1000)
    } else {
        pow2(500) * pow2(n - 500)
    }
}

fn my_ln(x: f64) -> f64 {
    if x <= 0.0 { return -1.0e300; }
    let bits = x.to_bits();
    let mut exp2 = ((bits >> 52) & 0x7ff) as i32 - 1023;
    let mut mant = f64::from_bits((bits & 0x000f_ffff_ffff_ffff) | (1023u64 << 52));
    if mant > 1.4142135623730951 {
        mant *= 0.5;
        exp2 += 1;
    }
    let y = (mant - 1.0) / (mant + 1.0);
    let y2 = y * y;
    let s = y * (1.0 + y2 * (0.3333333333333333 + y2 * (0.2 + y2 * (0.14285714285714285
        + y2 * (0.1111111111111111 + y2 * (0.09090909090909091 + y2 * 0.07692307692307693))))));
    2.0 * s + (exp2 as f64) * 0.6931471805599453
}

fn my_exp(x: f64) -> f64 {
    if x < -700.0 { return 0.0; }
    if x > 700.0 { return 1.0e300; }
    let k = iround(x / 0.6931471805599453);
    let r = x - (k as f64) * 0.6931471805599453;
    let p = 1.0 + r * (1.0 + r * (0.5 + r * (0.16666666666666666
        + r * (0.041666666666666664 + r * (0.008333333333333333
        + r * (0.001388888888888889 + r * (0.0001984126984126984
        + r * (0.000024801587301587302 + r * (0.0000027557319223985893 + r * 0.00000027557319223985893)))))))));
    p * pow2(k)
}

fn my_sqrt(v: f64) -> f64 {
    if v <= 0.0 { return 0.0; }
    let mut x = f64::from_bits((v.to_bits().wrapping_add(0x3ff0_0000_0000_0000)) >> 1);
    for _ in 0..6 { x = 0.5 * (x + v / x); }
    x
}

#[inline]
fn logistic(x: f64) -> f64 { 1.0 / (1.0 + my_exp(-x)) }

// ---------------- PRNG (SplitMix64) ----------------
struct Rng {
    state: u64,
}

impl Rng {
    fn new(lo: u32, hi: u32) -> Self {
        Rng { state: ((hi as u64) << 32) | (lo as u64) }
    }
    #[inline]
    fn next_u64(&mut self) -> u64 {
        self.state = self.state.wrapping_add(0x9E3779B97F4A7C15);
        let mut z = self.state;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58476D1CE4E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D049BB133111EB);
        z ^ (z >> 31)
    }
    #[inline]
    fn f64(&mut self) -> f64 {
        ((self.next_u64() >> 11) as f64) * (1.0 / 9007199254740992.0)
    }
    fn gauss(&mut self) -> f64 {
        loop {
            let u = 2.0 * self.f64() - 1.0;
            let v = 2.0 * self.f64() - 1.0;
            let s = u * u + v * v;
            if s > 0.0 && s < 1.0 {
                return u * my_sqrt(-2.0 * my_ln(s) / s);
            }
        }
    }
    #[inline]
    fn chance(&mut self, p: f64) -> bool { self.f64() < p }
}

fn weighted_pick_role(pool: &[usize], weights: &[f64], rng: &mut Rng) -> usize {
    let mut total = 0.0;
    for &r in pool { total += weights[r]; }
    if total <= 0.0 || pool.is_empty() { return pool[0]; }
    let mut x = rng.f64() * total;
    for &r in pool {
        x -= weights[r];
        if x <= 0.0 { return r; }
    }
    pool[pool.len() - 1]
}

fn weighted_sample(pool: &[usize], weights: &[f64], count: usize, rng: &mut Rng) -> ([usize; 5], usize) {
    let mut avail = [0usize; 5];
    let mut avail_len = pool.len().min(5);
    for i in 0..avail_len { avail[i] = pool[i]; }
    let mut out = [0usize; 5];
    let want = (count.min(avail_len)) as usize;
    let mut n = 0;
    while n < want && avail_len > 0 {
        let chosen = weighted_pick_role(&avail[..avail_len], weights, rng);
        out[n] = chosen;
        n += 1;
        for j in 0..avail_len {
            if avail[j] == chosen {
                for k in j..(avail_len - 1) { avail[k] = avail[k + 1]; }
                avail_len -= 1;
                break;
            }
        }
    }
    (out, n)
}

// ---------------- 上下文与团战模型 ----------------
#[derive(Clone, Copy)]
struct PlayerCtx {
    pr: [f64; 3],
    cons: f64,
    fight: f64,
    mech: f64,
    trait_c: i32,
    eff: f64,
}

#[derive(Clone, Copy)]
struct CtxTeam {
    phases: [f64; 3],
    comp_fight: f64,
    style_id: i32,
    tempo_kills: f64,
    synergy: f64,
    eff_jgl: f64,
    obj_bias: [f64; 3],
    var_factor: f64,
    snowball: f64,
    players: [PlayerCtx; 5],
}

fn read_team(inp: &[f64], side: usize) -> CtxTeam {
    let style_id = inp[4 + side] as i32;
    let tempo_kills = inp[6 + side];
    let synergy = inp[8 + side];
    let eff_jgl = inp[10 + side];
    let ob = 12 + side * 3;
    let var_factor = inp[18 + side];
    let ph = 20 + side * 3;
    let comp_fight = inp[26 + side];
    // 实力差兑现平滑：以 85 为中心压缩相位与个人实战差，保留风格相对形状、避免 OVR 微差被复利放大成碾压局
    const K_DIFF: f64 = 0.65;
    const CENTER: f64 = 85.0;
    let mut players = [PlayerCtx {
        pr: [55.0, 55.0, 55.0], cons: 70.0, fight: 70.0, mech: 70.0, trait_c: 0, eff: 70.0,
    }; 5];
    for r in 0..5 {
        let b = PLAYER_BASE + (side * 5 + r) * PLAYER_IN_STRIDE;
        players[r] = PlayerCtx {
            pr: [CENTER + (inp[b] - CENTER) * K_DIFF, CENTER + (inp[b + 1] - CENTER) * K_DIFF, CENTER + (inp[b + 2] - CENTER) * K_DIFF],
            cons: inp[b + 3], fight: inp[b + 4], mech: inp[b + 5],
            trait_c: inp[b + 6] as i32, eff: inp[b + 7],
        };
    }
    CtxTeam {
        phases: [CENTER + (inp[ph] - CENTER) * K_DIFF, CENTER + (inp[ph + 1] - CENTER) * K_DIFF, CENTER + (inp[ph + 2] - CENTER) * K_DIFF],
        comp_fight, style_id, tempo_kills, synergy, eff_jgl,
        obj_bias: [inp[ob], inp[ob + 1], inp[ob + 2]],
        var_factor,
        snowball: if inp[40 + side] > 0.0 { inp[40 + side] } else { 1.0 },
        players,
    }
}

#[inline]
fn phase_blend(m: f64) -> [f64; 3] {
    let e = clampf((15.0 - m) / 7.0, 0.0, 1.0);
    let l = clampf((m - 20.0) / 11.0, 0.0, 1.0);
    [e, maxf(0.0, 1.0 - e - l), l]
}

#[inline]
fn player_combat(ctx: &CtxTeam, r: usize, m: f64, f_adj: f64) -> f64 {
    let w = phase_blend(m);
    w[0] * ctx.players[r].pr[0] + w[1] * ctx.players[r].pr[1] + w[2] * ctx.players[r].pr[2] + f_adj
}

#[inline]
fn adj_mean(form_adj: &[f64; 5]) -> f64 {
    (form_adj[0] + form_adj[1] + form_adj[2] + form_adj[3] + form_adj[4]) / 5.0
}

#[inline]
fn team_power(ctx: &CtxTeam, m: f64, form_adj: &[f64; 5]) -> f64 {
    let w = phase_blend(m);
    w[0] * ctx.phases[0] + w[1] * ctx.phases[1] + w[2] * ctx.phases[2] + adj_mean(form_adj)
}

fn team_fight_bonus(ctx: &CtxTeam, m: f64) -> f64 {
    let pw = team_power(ctx, m, &[0.0; 5]);
    let mut ar = 0.0;
    for r in 0..5 { ar += player_combat(ctx, r, m, 0.0); }
    (pw - ar / 5.0) * 0.55
}

fn trait_bonus(tc: i32, gold_lead_sign: f64, size: usize, important: bool, is_playoff: bool) -> f64 {
    let mut b = 0.0;
    if tc == 1 && size >= 4 { b += 1.6; }
    if tc == 2 { b += if gold_lead_sign < 0.0 || important { 2.1 } else { 0.35 }; }
    if tc == 3 && (important || is_playoff) { b += 1.7; }
    if tc == 4 && size >= 4 { b -= 2.0; }
    if tc == 5 { b += 0.4; }
    b
}

struct FightRes {
    win_side: usize,
    kill_a: i32,
    kill_b: i32,
    kills: [[i32; 5]; 2],
    deaths: [[i32; 5]; 2],
    assists: [[i32; 5]; 2],
    penta: bool,
    penta_role: i32,
    top_role: usize,
    k_winner_scored: i32,
    k_loser_scored: i32,
}

struct FightCfg {
    m: f64,
    gold_diff: f64,
    buff: [f64; 2],
    cmd: [f64; 2],
    def_side: i32,
    important: bool,
    spread: f64,
    penta_chance: f64,
    var_f: f64,
}

fn n_assists(rng: &mut Rng, pool_len: usize) -> usize {
    if pool_len == 0 { return 0; }
    let u = rng.f64();
    let v = if u < 0.12 { 0 } else if u < 0.40 { 1 } else if u < 0.82 { 2 } else { 3 };
    v.min(pool_len)
}

fn resolve_exchange(ctxs: &[CtxTeam; 2], f_roles: &[[usize; 5]; 2], f_sizes: &[usize; 2], form_adj: &[[f64; 5]; 2], cfg: &FightCfg, is_playoff: bool, rng: &mut Rng) -> Option<FightRes> {
    let size_a = f_sizes[0];
    let size_b = f_sizes[1];
    if size_a == 0 || size_b == 0 { return None; }
    let pool_a = &f_roles[0][..size_a];
    let pool_b = &f_roles[1][..size_b];

    let eval_side = |s: usize, pool: &[usize]| -> (f64, f64, f64) {
        let n = pool.len();
        let mut bsum = 0.0;
        let mut tsum = 0.0;
        let mut csum = 0.0;
        for &r in pool {
            bsum += player_combat(&ctxs[s], r, cfg.m, form_adj[s][r]);
            let my_gold = if s == 0 { cfg.gold_diff } else { -cfg.gold_diff };
            tsum += trait_bonus(ctxs[s].players[r].trait_c, if my_gold >= 0.0 { 1.0 } else { -1.0 }, n, cfg.important, is_playoff);
            let p = &ctxs[s].players[r];
            csum += p.cons + if p.trait_c == 5 { 8.0 } else { 0.0 };
        }
        let sz = if n > 0 { n as f64 } else { 1.0 };
        (bsum / sz, tsum / sz, csum / sz)
    };
    let ea = eval_side(0, pool_a);
    let eb = eval_side(1, pool_b);
    let gold_power_a = clampf(cfg.gold_diff * 0.00032, -4.5, 4.5) * ctxs[0].snowball;
    // 选手个人 combat 差直接决定团战上限（原 *0.52 再减半导致 OVR 几乎不决定胜负）
    let base_diff = (ea.0 - eb.0) * 0.65;

    let calc_p = |s: usize, base: f64, trait_avg: f64, size: usize, foe_size: usize, gd_half: f64| -> f64 {
        let ctx = &ctxs[s];
        50.0 + base + team_fight_bonus(ctx, cfg.m) + trait_avg + ctx.comp_fight * (if size >= 4 { 0.8 } else { 0.45 })
            + (ctx.synergy - 60.0) * 0.035 + (if ctx.style_id == 3 { 0.35 } else { 0.0 })
            + ((size as f64) - (foe_size as f64)) * 1.5 + cfg.buff[s] + cfg.cmd[s]
            + (ctx.eff_jgl - 70.0) * 0.03 + gd_half
            // defSide 由调用方传入 cfg.def_side，下方加上
            + (if cfg.def_side == (s as i32) { 3.0 } else { 0.0 })
    };

    let pa = calc_p(0, base_diff, ea.1, size_a, size_b, gold_power_a * 0.5);
    let pb = calc_p(1, -base_diff, eb.1, size_b, size_a, -gold_power_a * 0.5);

    let avg_cons = (ea.2 + eb.2) / 2.0;
    let spread = cfg.spread * cfg.var_f * clampf(1.0 - (avg_cons - 68.0) * 0.01, 0.76, 1.26);
    let net_diff = (pa - pb) * SIM_SENS + rng.gauss() * spread;
    let adv = net_diff.abs();
    let mut win_side = if net_diff >= 0.0 { 0usize } else { 1usize };
    let lose_side = 1 - win_side;

    let size_l = if lose_side == 0 { size_a } else { size_b };
    let size_w = if win_side == 0 { size_a } else { size_b };
    let exp_l = clampf(1.12 + adv * 0.105, 1.0, size_l as f64);
    let mut kl = iround(exp_l + rng.gauss()).max(1).min(size_l as i32) as usize;
    if adv > 14.0 && rng.chance(0.26) { kl = size_l; }
    let exp_w = clampf(1.32 - adv * 0.065, 0.2, maxf(0.2, size_w as f64 - 0.5));
    let mut kw = iround(exp_w + rng.gauss() * 0.92).max(0).min(size_w as i32) as usize;
    if kw > kl { kw = if kl > 0 { kl - (if rng.chance(0.5) { 1 } else { 0 }) } else { 0 }; }

    let mut weights = [0.0; 5];
    let victims_pool: &[usize] = if lose_side == 0 { pool_a } else { pool_b };
    for &r in victims_pool {
        let frontline = if r == 4 || r == 1 { 1.12 } else if r == 0 { 1.05 } else { 0.95 };
        weights[r] = DEATH_W[r] * frontline * (0.8 + (100.0 - ctxs[lose_side].players[r].cons) / 180.0);
    }
    let (victims, kln) = weighted_sample(victims_pool, &weights, kl, rng);
    kl = kln;
    let w_roles: &[usize] = if win_side == 0 { pool_a } else { pool_b };

    let mut kills = [[0i32; 5]; 2];
    let mut deaths = [[0i32; 5]; 2];
    let mut assists = [[0i32; 5]; 2];
    for &r in &victims[..kln] { deaths[lose_side][r] += 1; }

    let mut kw_actual = kw.min(size_w);
    if kw_actual > kl { kw_actual = if kl > 0 { kl - (if rng.chance(0.55) { 1 } else { 0 }) } else { 0 }; }
    for &r in w_roles {
        weights[r] = DEATH_W[r] * (if r == 3 || r == 2 { 0.9 } else { 1.1 });
    }
    let (wcas, kwcn) = weighted_sample(w_roles, &weights, kw_actual, rng);
    for &r in &wcas[..kwcn] { deaths[win_side][r] += 1; }

    let loser_roles: &[usize] = if lose_side == 0 { pool_a } else { pool_b };
    for _ in 0..kwcn {
        if loser_roles.is_empty() { break; }
        for &r in loser_roles {
            weights[r] = KILL_W[r] * (0.7 + (ctxs[lose_side].players[r].fight + ctxs[lose_side].players[r].mech) / 240.0);
        }
        let kr = weighted_pick_role(loser_roles, &weights, rng);
        kills[lose_side][kr] += 1;
        let mut ass_pool = [0usize; 5];
        let mut apl = 0;
        for &r in loser_roles { if r != kr { ass_pool[apl] = r; apl += 1; } }
        let n_a = n_assists(rng, apl);
        if n_a > 0 {
            let (picked, pn) = weighted_sample(&ass_pool[..apl], &ASSIST_W, n_a, rng);
            for &pr in &picked[..pn] { assists[lose_side][pr] += 1; }
        }
    }

    let mut penta = false;
    let mut penta_role: i32 = -1;
    if kl == 5 && size_l == 5 && w_roles.len() >= 3 && rng.chance(cfg.penta_chance) {
        penta = true;
        let mut carry_pool = [0usize; 5];
        let mut cpl = 0;
        for &r in w_roles { if r != 4 { carry_pool[cpl] = r; cpl += 1; } }
        for &r in &carry_pool[..cpl] {
            weights[r] = (if r == 3 || r == 2 { 1.5 } else { 1.0 }) * (0.7 + ctxs[win_side].players[r].fight / 120.0);
        }
        let pr_role = weighted_pick_role(&carry_pool[..cpl], &weights, rng);
        penta_role = pr_role as i32;
        kills[win_side][pr_role] += 5;
        let mut others = [0usize; 5];
        let mut ol = 0;
        for &r in w_roles { if r != pr_role { others[ol] = r; ol += 1; } }
        let take_a = ol.min(2);
        let (picked, pn) = weighted_sample(&others[..ol], &ASSIST_W, take_a, rng);
        for &pr in &picked[..pn] { assists[win_side][pr] += 1; }
    } else {
        for _ in 0..kl {
            for &r in w_roles {
                weights[r] = KILL_W[r] * (0.65 + (ctxs[win_side].players[r].fight + ctxs[win_side].players[r].mech) / 220.0)
                    * (if ctxs[win_side].players[r].trait_c == 2 && cfg.important { 1.15 } else { 1.0 });
            }
            let kr = weighted_pick_role(w_roles, &weights, rng);
            kills[win_side][kr] += 1;
            let mut ass_pool = [0usize; 5];
            let mut apl = 0;
            for &r in w_roles { if r != kr { ass_pool[apl] = r; apl += 1; } }
            let n_a = n_assists(rng, apl);
            if n_a > 0 {
                let (picked, pn) = weighted_sample(&ass_pool[..apl], &ASSIST_W, n_a, rng);
                for &pr in &picked[..pn] { assists[win_side][pr] += 1; }
            }
        }
    }

    let kill_a: i32 = kills[0].iter().sum();
    let kill_b: i32 = kills[1].iter().sum();
    win_side = if kill_a == kill_b {
        if net_diff >= 0.0 { 0 } else { 1 }
    } else if kill_a > kill_b { 0 } else { 1 };
    let k_winner_scored = if win_side == 0 { kill_a } else { kill_b };
    let k_loser_scored = if win_side == 0 { kill_b } else { kill_a };

    let ws_kills = kills[win_side];
    let top_role: usize = if penta_role >= 0 {
        penta_role as usize
    } else {
        let max_k = ws_kills.iter().copied().max().unwrap_or(0);
        if max_k > 0 {
            let mut chosen = 0usize;
            for r in 0..5 { if ws_kills[r] == max_k { chosen = r; break; } }
            for r in 0..5 { if ws_kills[r] == max_k && KILL_W[r] > KILL_W[chosen] { chosen = r; } }
            chosen
        } else {
            weighted_pick_role(w_roles, &KILL_W, rng)
        }
    };

    Some(FightRes {
        win_side, kill_a, kill_b, kills, deaths, assists, penta, penta_role, top_role,
        k_winner_scored, k_loser_scored,
    })
}

// ---------------- 单场模拟器状态 ----------------
struct Sim {
    ctxs: [CtxTeam; 2],
    form_adj: [[f64; 5]; 2],
    is_playoff: bool,
    has_grubs: bool,
    has_soul: bool,
    has_elder: bool,
    var_f: f64,
    tempo_kills: f64,

    gold_diff: f64,
    kills: [i32; 2],
    first_blood_side: i32, // -1 none, 0 A, 1 B
    first_blood_done: bool,
    dragons: [i32; 2],
    barons: [i32; 2],
    grubs: [i32; 2],
    elders: [i32; 2],
    tower_lanes: [[i32; 3]; 2],
    inhib_min: [[f64; 3]; 2],
    towers: [i32; 2],
    soul: i32, // -1 none, 0 A, 1 B
    elder_due_min: f64,
    next_dragon_min: f64,
    baron_until: [f64; 2],
    elder_until: [f64; 2],
    next_baron_min: f64,
    next_fight_min: f64,
    fight_this_minute: bool,
    last_feed_min: i32,
    failed_base_def: i32,
    recent_deaths: [(f64, usize, i32); 32],
    rd_len: usize,
    lane_gold10: [f64; 5],
    lane_cs10: [f64; 5],
    lane_pow_diff10: [f64; 5],
    kills_role: [[i32; 5]; 2],
    deaths_role: [[i32; 5]; 2],
    assists_role: [[i32; 5]; 2],
    dmg_acc: [[f64; 5]; 2],
    kill_streak: [[i32; 5]; 2],
    dead_until: [[f64; 5]; 2],
    tf_won: [i32; 2],
    events: [[f64; EV_STRIDE]; MAX_EVENTS],
    ev_len: usize,
    penta_total: i32,
    had_elder: i32,
    duration: i32,
    winner_side: usize,
    row_gold: [[f64; 5]; 2],
    row_cs: [[f64; 5]; 2],
    row_dmg: [[f64; 5]; 2],
    row_ratings: [[f64; 5]; 2],
    row_kp: [[f64; 5]; 2],
}

fn zone_code(z: &str) -> f64 {
    match z {
        "bot" => 0.0, "mid" => 1.0, "top" => 2.0, "dragon" => 3.0,
        "baron" => 4.0, "baseA" => 5.0, _ => 6.0,
    }
}

#[inline]
fn lane_to_zone(li: usize) -> f64 {
    match li { 0 => 2.0, 1 => 1.0, _ => 0.0 }
}

impl Sim {
    fn new(inp: &[f64], ctxs: [CtxTeam; 2], form_adj: [[f64; 5]; 2], seed_lo: u32, seed_hi: u32, rng: &mut Rng) -> Self {
        let era_y = inp[0] as i32;
        let var_f = clampf((ctxs[0].var_factor + ctxs[1].var_factor) / 2.0, 0.72, 1.4);
        let tempo_kills = (ctxs[0].tempo_kills + ctxs[1].tempo_kills) / 2.0;
        let _ = (seed_lo, seed_hi);
        let gf_a = rng.gauss() * 3.0;
        let gf_b = rng.gauss() * 3.0;
        let mut fa = form_adj;
        for r in 0..5 { fa[0][r] += gf_a; fa[1][r] += gf_b; }
        let next_dragon_min = 5.4 + rng.f64() * 1.4;
        Sim {
            ctxs,
            form_adj: fa,
            is_playoff: inp[1] > 0.5,
            has_grubs: era_y >= 2024,
            has_soul: era_y >= 2020,
            has_elder: era_y >= 2016,
            var_f, tempo_kills,
            gold_diff: 0.0, kills: [0, 0], first_blood_side: -1, first_blood_done: false,
            dragons: [0, 0], barons: [0, 0], grubs: [0, 0], elders: [0, 0],
            tower_lanes: [[0, 0, 0], [0, 0, 0]], inhib_min: [[0.0; 3]; 2], towers: [0, 0],
            soul: -1, elder_due_min: 1.0e9, next_dragon_min,
            baron_until: [-1.0, -1.0], elder_until: [-1.0, -1.0],
            next_baron_min: 20.0, next_fight_min: 4.0,
            fight_this_minute: false, last_feed_min: -5, failed_base_def: 0,
            recent_deaths: [(0.0, 0, 0); 32], rd_len: 0,
            lane_gold10: [0.0; 5], lane_cs10: [0.0; 5], lane_pow_diff10: [0.0; 5],
            kills_role: [[0; 5]; 2], deaths_role: [[0; 5]; 2], assists_role: [[0; 5]; 2],
            dmg_acc: [[0.0; 5]; 2], kill_streak: [[0; 5]; 2], dead_until: [[0.0; 5]; 2], tf_won: [0, 0],
            events: [[0.0; EV_STRIDE]; MAX_EVENTS], ev_len: 0,
            penta_total: 0, had_elder: 0, duration: 36, winner_side: 0,
            row_gold: [[0.0; 5]; 2], row_cs: [[0.0; 5]; 2], row_dmg: [[0.0; 5]; 2],
            row_ratings: [[6.5; 5]; 2], row_kp: [[0.0; 5]; 2],
        }
    }

    fn cur_inhib_down(&self, s: usize) -> i32 {
        let mut c = 0;
        for li in 0..3 { if self.inhib_min[s][li] != 0.0 { c += 1; } }
        c
    }

    fn dead_now_count(&self, side: usize, m: f64) -> i32 {
        let mut c = 0;
        for i in 0..self.rd_len {
            let d = self.recent_deaths[i];
            if d.1 == side && m - d.0 < 1.2 { c += d.2; }
        }
        c
    }

    #[allow(clippy::too_many_arguments)]
    fn snapshot(&mut self, min: f64, typ: f64, side_code: i32, zone: f64, important: bool, focus: usize, aux1: f64, aux2: f64, flag: f64, lane_idx: f64) {
        if self.ev_len >= MAX_EVENTS { return; }
        let mi = iround(min);
        let mut e = [0.0; EV_STRIDE];
        e[0] = mi as f64;
        e[1] = typ;
        e[2] = side_code as f64;
        e[3] = zone;
        e[4] = self.kills[0] as f64;
        e[5] = self.kills[1] as f64;
        e[6] = iround(self.gold_diff) as f64;
        e[7] = self.dragons[0] as f64;
        e[8] = self.dragons[1] as f64;
        e[9] = self.barons[0] as f64;
        e[10] = self.barons[1] as f64;
        e[11] = self.towers[0] as f64;
        e[12] = self.towers[1] as f64;
        e[13] = if important { 1.0 } else { 0.0 };
        e[14] = focus as f64;
        e[15] = aux1;
        e[16] = aux2;
        e[17] = flag;
        e[18] = lane_idx;
        self.events[self.ev_len] = e;
        self.ev_len += 1;
        self.last_feed_min = mi;
    }

    fn pick_fight_roles(&mut self, side: usize, m: f64, zone: f64, max_size: usize, rng: &mut Rng) -> ([usize; 5], usize) {
        let mut alive = [0usize; 5];
        let mut al = 0;
        for r in 0..5 {
            if self.dead_until[side][r] <= m { alive[al] = r; al += 1; }
        }
        if max_size >= 5 { return (alive, al); }
        let zc = zone as i32;
        let weights = if zc == 0 || zc == 3 {
            [0.9, 1.5, 1.2, 1.6, 1.7]
        } else if zc == 2 {
            [1.8, 1.5, 1.15, 0.85, 0.85]
        } else if zc == 4 {
            [1.2, 1.6, 1.3, 1.2, 1.2]
        } else {
            [1.1, 1.4, 1.3, 1.15, 1.15]
        };
        let need = max_size.min(al);
        weighted_sample(&alive[..al], &weights, need, rng)
    }

    fn exec_fight(&mut self, m: f64, zone: f64, max_size: usize, important: bool, spread: f64, cmd_extra: [f64; 2], def_side: i32, penta_chance: f64, rng: &mut Rng) -> Option<FightRes> {
        let (ra, na) = self.pick_fight_roles(0, m, zone, max_size, rng);
        let (rb, nb) = self.pick_fight_roles(1, m, zone, max_size, rng);
        let buff_a = (if self.baron_until[0] > m { 1.4 } else { 0.0 }) + (if self.elder_until[0] > m { 6.5 } else { 0.0 });
        let buff_b = (if self.baron_until[1] > m { 1.4 } else { 0.0 }) + (if self.elder_until[1] > m { 6.5 } else { 0.0 });
        let fcfg = FightCfg {
            m, gold_diff: self.gold_diff,
            buff: [buff_a, buff_b],
            cmd: [cmd_extra[0], cmd_extra[1]],
            def_side, important, spread,
            penta_chance, var_f: self.var_f,
        };
        let roles = [ra, rb];
        let sizes = [na, nb];
        let res = resolve_exchange(&self.ctxs, &roles, &sizes, &self.form_adj, &fcfg, self.is_playoff, rng)?;
        self.fight_this_minute = true;

        for s in 0..2 {
            for r in 0..5 {
                let k = res.kills[s][r];
                let d = res.deaths[s][r];
                let a = res.assists[s][r];
                self.kills_role[s][r] += k;
                self.deaths_role[s][r] += d;
                self.assists_role[s][r] += a;
                if k > 0 { self.kill_streak[s][r] += k; }
                if d > 0 { self.kill_streak[s][r] = 0; self.dead_until[s][r] = m + 0.62 + m * 0.012; }
                if k > 0 || a > 0 || roles[s].contains(&r) {
                    self.dmg_acc[s][r] += 900.0 + (k as f64) * 1100.0 + (a as f64) * 380.0 + (if roles[s].contains(&r) { 1400.0 } else { 0.0 });
                }
            }
        }
        let nd_a: i32 = res.deaths[0].iter().sum();
        let nd_b: i32 = res.deaths[1].iter().sum();
        let mut write_i = 0;
        for i in 0..self.rd_len {
            if m - self.recent_deaths[i].0 <= 2.2 {
                self.recent_deaths[write_i] = self.recent_deaths[i];
                write_i += 1;
            }
        }
        self.rd_len = write_i;
        if nd_a > 0 && self.rd_len < 32 { self.recent_deaths[self.rd_len] = (m, 0, nd_a); self.rd_len += 1; }
        if nd_b > 0 && self.rd_len < 32 { self.recent_deaths[self.rd_len] = (m, 1, nd_b); self.rd_len += 1; }

        self.kills[0] += res.kill_a;
        self.kills[1] += res.kill_b;
        let bounty = 300.0 + (if m > 20.0 { 22.0 } else { 10.0 });
        let gold_gain_a = (res.kill_a as f64) * bounty;
        let gold_gain_b = (res.kill_b as f64) * bounty;
        self.gold_diff += iround((gold_gain_a - gold_gain_b) * 0.55) as f64;
        if res.k_winner_scored > res.k_loser_scored { self.tf_won[res.win_side] += 1; }
        if res.penta { self.penta_total += 1; }
        Some(res)
    }

    fn push_structures(&mut self, s: usize, m: f64, count: usize, allow_inhib: bool, rng: &mut Rng) -> (usize, usize, usize) {
        let mut did_towers = 0;
        let mut did_inhibs = 0;
        let mut last_lane = 0usize;
        for _ in 0..count {
            let tl = [self.tower_lanes[s][0], self.tower_lanes[s][1], self.tower_lanes[s][2]];
            let cmp = |a: usize, b: usize| -> i32 {
                let d = tl[a] - tl[b];
                if d != 0 { d } else if a == 1 { -1 } else { 1 }
            };
            let mut order = [0usize, 1, 2];
            if cmp(order[1], order[0]) < 0 { order.swap(0, 1); }
            if cmp(order[2], order[1]) < 0 {
                order.swap(1, 2);
                if cmp(order[1], order[0]) < 0 { order.swap(0, 1); }
            }
            let mut done = false;
            for &li in &order {
                if self.tower_lanes[s][li] < 3 {
                    self.tower_lanes[s][li] += 1;
                    self.towers[s] += 1;
                    let inc = 520.0 + iround(rng.f64() * 140.0) as f64;
                    self.gold_diff += (if s == 0 { 1.0 } else { -1.0 }) * inc;
                    last_lane = li;
                    did_towers += 1;
                    done = true;
                    break;
                }
                if allow_inhib && self.inhib_min[s][li] == 0.0 {
                    self.inhib_min[s][li] = m + 4.2;
                    did_inhibs += 1;
                    last_lane = li;
                    self.gold_diff += (if s == 0 { 1.0 } else { -1.0 }) * 900.0;
                    done = true;
                    break;
                }
            }
            if !done { break; }
        }
        (did_towers, did_inhibs, last_lane)
    }

    fn run(&mut self, rng: &mut Rng) {
        let max_min = 48i32;
        let mut next_close_cooldown = 0.0f64;
        let mut duration = 36i32;
        let mut winner_side: i32 = -1;

        for m_i in 1..=max_min {
            let m = m_i as f64;
            self.fight_this_minute = false;
            for s in 0..2 {
                for li in 0..3 {
                    if self.inhib_min[s][li] != 0.0 && m >= self.inhib_min[s][li] {
                        self.inhib_min[s][li] = 0.0;
                    }
                }
            }

            // 对线与兵线经济
            if m_i <= 10 {
                let jgl_diff = player_combat(&self.ctxs[0], 1, m, self.form_adj[0][1]) - player_combat(&self.ctxs[1], 1, m, self.form_adj[1][1]);
                for r in 0..5 {
                    let lane_w = if r == 4 { 0.55 } else if r == 1 { 0.7 } else { 1.0 };
                    let p_diff = player_combat(&self.ctxs[0], r, m, self.form_adj[0][r]) - player_combat(&self.ctxs[1], r, m, self.form_adj[1][r])
                        + (if r != 1 { jgl_diff * 0.18 } else { 0.0 }) + rng.gauss() * 1.9;
                    let g_rate = p_diff * 1.45 * lane_w;
                    self.lane_gold10[r] += g_rate;
                    self.lane_cs10[r] += p_diff * 0.55 + rng.gauss() * 1.4;
                    self.lane_pow_diff10[r] = self.lane_pow_diff10[r] * 0.8 + p_diff * 0.2;
                    self.gold_diff += g_rate;
                }
            } else {
                let pa = team_power(&self.ctxs[0], m, &self.form_adj[0]);
                let pb = team_power(&self.ctxs[1], m, &self.form_adj[1]);
                let super_minions = (self.cur_inhib_down(1) - self.cur_inhib_down(0)) as f64 * 28.0;
                self.gold_diff += (pa - pb) * 0.85 + super_minions + rng.gauss() * 52.0 * self.var_f;
            }

            // 1) 一血窗口
            if !self.first_blood_done && m_i >= 3 && (m_i >= 6 || rng.chance(0.3)) {
                self.first_blood_done = true;
                let z_pick = [0.0, 0.0, 1.0, 2.0][(rng.f64() * 4.0) as usize % 4];
                if let Some(res) = self.exec_fight(m, z_pick, 3, true, 9.0, [0.0, 0.0], -1, 0.16, rng) {
                    let fb_side = if res.kill_a >= res.kill_b { 0usize } else { 1usize };
                    self.first_blood_side = fb_side as i32;
                    let k_map = res.kills[fb_side];
                    let mut fb_role = 0usize;
                    for r in 1..5 { if k_map[r] > k_map[fb_role] { fb_role = r; } }
                    let my_k = if fb_side == 0 { res.kill_a } else { res.kill_b };
                    let opp_k = if fb_side == 0 { res.kill_b } else { res.kill_a };
                    self.snapshot(m, 2.0, fb_side as i32 + 1, z_pick, true, fb_role, opp_k as f64, my_k as f64, 0.0, 0.0);
                }
                self.next_fight_min = m + 2.0;
            }

            // 2) 小龙 / 龙魂 / 远古龙
            if !self.fight_this_minute && m >= self.next_dragon_min {
                let is_elder = self.has_elder && self.soul >= 0 && m >= self.elder_due_min;
                let is_soul_point = self.has_soul && self.soul < 0 && (self.dragons[0] == 3 || self.dragons[1] == 3);
                let is_big = is_elder || is_soul_point;
                let cmd_a = (self.ctxs[0].obj_bias[1] - self.ctxs[1].obj_bias[1]) * 5.0;
                let res_opt = self.exec_fight(m, 3.0, 5, is_big, if is_big { 9.5 } else { 10.5 }, [cmd_a, 0.0], -1, 0.16, rng);
                let winner_of_fight = match &res_opt {
                    Some(r) => r.win_side,
                    None => {
                        let pa = team_power(&self.ctxs[0], m, &self.form_adj[0]);
                        let pb = team_power(&self.ctxs[1], m, &self.form_adj[1]);
                        if pa >= pb { 0 } else { 1 }
                    }
                };
                let mut dragon_side = winner_of_fight;
                let loser_of_fight = 1 - winner_of_fight;
                if let Some(r) = &res_opt {
                    let margin = r.k_winner_scored - r.k_loser_scored;
                    let keep_chance = if margin >= 2 { 0.88 } else { 0.64 };
                    if rng.f64() > keep_chance { dragon_side = loser_of_fight; }
                }
                let loser_jgl_alive = self.dead_until[loser_of_fight][1] <= m;
                let p_steal = if loser_jgl_alive { clampf(0.05 + (if is_soul_point { 0.03 } else { 0.0 }), 0.03, 0.11) } else { 0.0 };
                let stolen = !is_elder && rng.chance(p_steal);
                if stolen { dragon_side = loser_of_fight; }
                else if res_opt.is_none() && rng.chance(0.4) {
                    dragon_side = if self.ctxs[0].obj_bias[1] + self.gold_diff / 3000.0 > self.ctxs[1].obj_bias[1] { 0 } else { 1 };
                }

                if is_elder {
                    self.elders[dragon_side] += 1;
                    self.elder_until[dragon_side] = m + 3.2;
                    self.elder_due_min = m + 5.5;
                    self.next_dragon_min = m + 5.5 + rng.f64();
                    self.had_elder = 1;
                    let flag = if res_opt.as_ref().map(|r| r.win_side == dragon_side).unwrap_or(false) { 1.0 } else { 0.0 };
                    let (aux1, aux2) = match &res_opt { Some(r) => (r.k_loser_scored as f64, r.k_winner_scored as f64), None => (0.0, 0.0) };
                    self.snapshot(m, 5.0, dragon_side as i32 + 1, zone_code("dragon"), true, 1, aux1, aux2, flag, 0.0);
                } else {
                    self.dragons[dragon_side] += 1;
                    let mut got_soul = false;
                    if self.soul < 0 && self.dragons[dragon_side] >= 4 {
                        if self.has_soul { self.soul = dragon_side as i32; self.elder_due_min = m + 5.5; }
                        got_soul = self.has_soul;
                    }
                    self.next_dragon_min = if self.soul >= 0 { m + 5.5 + rng.f64() } else { m + 4.6 + rng.f64() * 1.4 };
                    let (ex_k, ey_k) = match &res_opt {
                        Some(r) => {
                            if r.win_side == dragon_side { (r.k_loser_scored as f64, r.k_winner_scored as f64) }
                            else { (r.k_winner_scored as f64, r.k_loser_scored as f64) }
                        }
                        None => (0.0, 0.0),
                    };
                    let flag: f64 = if got_soul { 1.0 } else if stolen { 2.0 }
                        else if res_opt.as_ref().map(|r| r.win_side == dragon_side).unwrap_or(false) { 3.0 }
                        else if res_opt.is_some() { 4.0 } else { 0.0 };
                    let important = got_soul || is_soul_point || res_opt.as_ref().map(|r| r.k_winner_scored >= 3).unwrap_or(false);
                    self.snapshot(m, 3.0, dragon_side as i32 + 1, zone_code("dragon"), important, 1, ex_k, ey_k, flag, 0.0);
                }
                self.next_fight_min = self.next_fight_min.max(m + 2.0);
            }

            // 3) 虚空巢虫（2024+）
            if !self.fight_this_minute && self.has_grubs && (m_i == 8 || m_i == 14) {
                let is_second = m_i == 14;
                let tp_a = team_power(&self.ctxs[0], m, &self.form_adj[0]);
                let tp_b = team_power(&self.ctxs[1], m, &self.form_adj[1]);
                let pa = logistic((tp_a - tp_b) / 9.5 + self.gold_diff / 2800.0 + (self.ctxs[0].obj_bias[0] - self.ctxs[1].obj_bias[0]) * 3.5);
                let side = if rng.chance(pa) { 0usize } else { 1 };
                let take = 2 + (rng.f64() * 2.0) as i32;
                self.grubs[side] = (self.grubs[side] + take).min(6);
                self.gold_diff += (if side == 0 { 1.0 } else { -1.0 }) * 120.0;
                if !is_second || self.grubs[0] == 0 || self.grubs[1] == 0 || rng.chance(0.5) {
                    self.snapshot(m, 12.0, side as i32 + 1, zone_code("top"), false, 1, self.grubs[side] as f64, 0.0, if is_second { 1.0 } else { 0.0 }, 0.0);
                }
            }

            // 4) 峡谷先锋 m=10 与旧年代二先锋 m=14
            if !self.fight_this_minute && m_i == 10 {
                let pa = logistic((team_power(&self.ctxs[0], m, &self.form_adj[0]) - team_power(&self.ctxs[1], m, &self.form_adj[1])) / 10.0 + self.gold_diff / 2500.0);
                let side = if rng.chance(pa) { 0usize } else { 1 };
                let (_, _, last_lane) = self.push_structures(side, m, 1, false, rng);
                self.gold_diff += (if side == 0 { 1.0 } else { -1.0 }) * 160.0;
                self.snapshot(m, 4.0, side as i32 + 1, lane_to_zone(last_lane), false, 1, 1.0, 0.0, 0.0, last_lane as f64);
            }
            if !self.fight_this_minute && !self.has_grubs && m_i == 14 {
                let pa2 = logistic((team_power(&self.ctxs[0], m, &self.form_adj[0]) - team_power(&self.ctxs[1], m, &self.form_adj[1])) / 10.0 + self.gold_diff / 2600.0);
                let side2 = if rng.chance(pa2) { 0usize } else { 1 };
                let (did_t, _, last_lane) = self.push_structures(side2, m, 1, false, rng);
                self.snapshot(m, 4.0, side2 as i32 + 1, lane_to_zone(last_lane), false, 1, did_t as f64, 0.0, 1.0, last_lane as f64);
            }

            // 5) 大龙逼团
            if !self.fight_this_minute && m_i >= 20 && m >= self.next_baron_min.max(20.0) {
                let lead_a = if self.gold_diff >= 0.0 { 0usize } else { 1 };
                let behind_dead = self.dead_now_count(1 - lead_a, m);
                let baron_chance = clampf(0.07 + self.gold_diff.abs() / 42000.0 + (if behind_dead >= 2 { 0.16 } else { 0.0 })
                    + (self.ctxs[0].obj_bias[2] + self.ctxs[1].obj_bias[2]) * 0.12, 0.06, 0.32);
                let elder_active_other = self.elder_until[1 - lead_a] > m;
                if !elder_active_other && rng.chance(baron_chance) {
                    let res_opt = self.exec_fight(m, 4.0, 5, true, 10.0, [0.0, 0.0], -1, 0.16, rng);
                    let w_side = res_opt.as_ref().map(|r| r.win_side).unwrap_or(lead_a);
                    let l_side = 1 - w_side;
                    let steal_possible = self.dead_until[l_side][1] <= m && self.dead_until[w_side][1] > m;
                    let mut baron_side = w_side;
                    if rng.chance(if steal_possible { 0.24 } else { 0.035 }) { baron_side = l_side; }
                    self.barons[baron_side] += 1;
                    self.baron_until[baron_side] = m + 3.2;
                    self.next_baron_min = m + 6.0;
                    let flag: f64 = if baron_side != w_side { 1.0 }
                        else if res_opt.as_ref().map(|r| r.win_side == baron_side).unwrap_or(false) { 2.0 }
                        else if res_opt.is_some() { 3.0 } else { 0.0 };
                    let (aux1, aux2) = match &res_opt { Some(r) => (r.k_loser_scored as f64, r.k_winner_scored as f64), None => (0.0, 0.0) };
                    if flag != 1.0 && res_opt.as_ref().map(|r| r.k_winner_scored >= 3).unwrap_or(false) {
                        let (_, did_inhibs, last_lane) = self.push_structures(baron_side, m, 2, m >= 25.0, rng);
                        if did_inhibs > 0 {
                            self.snapshot(m, 8.0, baron_side as i32 + 1, lane_to_zone(last_lane), true, 0, 0.0, 0.0, 1.0, last_lane as f64);
                        }
                    }
                    self.snapshot(m, 7.0, baron_side as i32 + 1, zone_code("baron"), true, 1, aux1, aux2, flag, 0.0);
                    self.next_fight_min = self.next_fight_min.max(m + 2.0);
                }
            }

            // 6) 自然遭遇战 / 团战
            if !self.fight_this_minute && m_i >= 4 && m >= self.next_fight_min {
                let early_boost = if self.ctxs[0].style_id == 0 || self.ctxs[1].style_id == 0 { 1.15 } else { 1.0 };
                let pf = clampf(0.104 * self.tempo_kills * early_boost * (if m > 28.0 { 1.1 } else { 1.0 }), 0.07, 0.22);
                if rng.chance(pf) {
                    let big = rng.chance(clampf(0.42 + (self.tempo_kills - 1.0) * 0.4, 0.25, 0.68));
                    let z_choices = [1.0, 0.0, 0.0, 3.0, 2.0];
                    let z = z_choices[(rng.f64() * 5.0) as usize % 5];
                    if let Some(res) = self.exec_fight(m, z, if big { 5 } else { 3 }, false, if big { 10.5 } else { 9.5 }, [0.0, 0.0], -1, 0.16, rng) {
                        let tl_len = self.ev_len;
                        let last_feed = self.last_feed_min as f64;
                        let should_emit = res.penta || res.k_winner_scored >= 4 || (res.k_winner_scored >= 2 && m - last_feed >= 1.2) || (m - last_feed >= 2.6 && tl_len < 19);
                        if should_emit && tl_len < 24 {
                            let own_l = res.k_loser_scored;
                            let foe_k = res.k_winner_scored;
                            let subtype: f64 = if res.penta { 1.0 }
                                else if foe_k == 5 && own_l == 0 { 2.0 }
                                else if foe_k == 5 { 3.0 }
                                else if own_l == 0 && foe_k >= 2 { 4.0 }
                                else if own_l == 0 { 5.0 }
                                else if own_l == foe_k { 6.0 }
                                else if own_l < foe_k { 7.0 } else { 8.0 };
                            let important = res.penta || foe_k >= 4 || (foe_k >= 3 && own_l <= 1);
                            let typ = if res.penta { 9.0 } else { 6.0 };
                            self.snapshot(m, typ, res.win_side as i32 + 1, z, important, res.top_role, own_l as f64, foe_k as f64, subtype, 0.0);
                        }
                        if res.k_winner_scored >= 3 && (res.k_winner_scored - res.k_loser_scored) >= 2 && m_i >= 9 {
                            let w_s = res.win_side;
                            let (did_t, did_inh, last_lane) = self.push_structures(w_s, m, if res.k_winner_scored >= 4 && m_i >= 16 { 2 } else { 1 }, m_i >= 23, rng);
                            if did_inh > 0 && self.ev_len < 26 {
                                self.snapshot(m, 8.0, w_s as i32 + 1, lane_to_zone(last_lane), true, 0, 0.0, 0.0, 2.0, last_lane as f64);
                            } else if did_t > 0 && rng.chance(0.45) && self.ev_len < 24 {
                                self.snapshot(m, 10.0, w_s as i32 + 1, lane_to_zone(last_lane), false, 0, 0.0, 0.0, 0.0, last_lane as f64);
                            }
                        }
                    }
                    self.next_fight_min = m + (if self.tempo_kills > 1.1 { 2.0 } else { 3.0 });
                }
            }

            // 7) 大龙 buff 与运营磨塔
            for s in 0..2 {
                if self.baron_until[s] > m {
                    if rng.chance(0.62) { self.push_structures(s, m, 1, true, rng); }
                    self.gold_diff += (if s == 0 { 1.0 } else { -1.0 }) * 110.0;
                }
            }
            if m_i >= 11 {
                let p_macro = clampf(0.2 + self.gold_diff.abs() / 75000.0, 0.2, 0.38);
                if rng.chance(p_macro) {
                    let p_push_a = logistic((team_power(&self.ctxs[0], m, &self.form_adj[0]) - team_power(&self.ctxs[1], m, &self.form_adj[1])) / 9.0 + self.gold_diff / 6500.0);
                    self.push_structures(if rng.chance(p_push_a) { 0 } else { 1 }, m, 1, false, rng);
                }
            }

            // 8) 终局决胜团
            if m_i >= 22 {
                let pressure_a = self.gold_diff + ((self.towers[0] - self.towers[1]) as f64) * 280.0
                    + (if self.soul == 0 { 2400.0 } else if self.soul == 1 { -2400.0 } else { 0.0 })
                    + (if self.elder_until[0] > m { 9000.0 } else { 0.0 }) - (if self.elder_until[1] > m { 9000.0 } else { 0.0 })
                    + (if self.baron_until[0] > m { 1500.0 } else { 0.0 }) - (if self.baron_until[1] > m { 1500.0 } else { 0.0 })
                    + ((self.cur_inhib_down(1) - self.cur_inhib_down(0)) as f64) * 1300.0;
                let lead = if pressure_a >= 0.0 { 0usize } else { 1 };
                let behind = 1 - lead;
                let abs_p = pressure_a.abs();
                let elder_on_lead = self.elder_until[lead] > m;
                let z_base = zone_code(if behind == 0 { "baseA" } else { "baseB" });
                let z_att_base = zone_code(if lead == 0 { "baseB" } else { "baseA" });
                let late_ramp = clampf((m - 30.0) * 0.055, 0.0, 0.36);
                let base_close = if m_i < 26 { 0.05 } else { 0.11 };
                let p_close = if m_i >= max_min - 2 { 1.0 } else { clampf(base_close + maxf(0.0, abs_p - 1200.0) / 24000.0 + (if elder_on_lead { 0.28 } else { 0.0 }) + late_ramp, 0.04, 0.85) };

                if m >= next_close_cooldown && rng.chance(p_close) {
                    let bonus = 1.4 + (abs_p / 3600.0).min(3.0) + (if elder_on_lead { 2.5 } else { 0.0 });
                    let cmd = if lead == 0 { [bonus, 0.0] } else { [0.0, bonus] };
                    if let Some(res) = self.exec_fight(m, z_base, 5, true, if elder_on_lead { 9.5 } else { 11.0 }, cmd, -1, 0.2, rng) {
                        let att_k = if lead == 0 { res.kill_a } else { res.kill_b };
                        let def_k = if lead == 0 { res.kill_b } else { res.kill_a };
                        let margin = att_k - def_k;
                        let can_finish = margin >= 1 || (margin == 0 && (elder_on_lead || abs_p > 6800.0)) || m_i >= max_min - 1;
                        if can_finish {
                            duration = m_i;
                            winner_side = lead as i32;
                            self.winner_side = lead;
                            let focus = if res.penta_role >= 0 { res.penta_role as usize } else { res.top_role };
                            let flag = if res.penta { 1.0 } else if margin >= 1 { 2.0 } else { 3.0 };
                            self.snapshot(m, 11.0, lead as i32 + 1, z_att_base, true, focus, def_k as f64, att_k as f64, flag, 0.0);
                            break;
                        } else {
                            next_close_cooldown = m + 2.2;
                            self.gold_diff += (if behind == 0 { 1.0 } else { -1.0 }) * iround(850.0 + maxf(0.0, -(margin as f64)) * 200.0) as f64;
                            if -margin >= 2 { self.push_structures(behind, m, 1, false, rng); }
                            if self.failed_base_def < 2 && self.ev_len < 24 {
                                self.failed_base_def += 1;
                                self.snapshot(m, 6.0, behind as i32 + 1, z_base, true, res.top_role, def_k as f64, att_k as f64, 9.0, 0.0);
                            }
                        }
                    }
                }
            }
        }

        if winner_side < 0 {
            let ws = if self.gold_diff >= 0.0 { 0usize } else { 1 };
            self.winner_side = ws;
            let mut max_tl_min = 0i32;
            for i in 0..self.ev_len { max_tl_min = max_tl_min.max(iround(self.events[i][0])); }
            duration = (max_tl_min + 1).max(max_min);
            self.snapshot(duration as f64, 11.0, ws as i32 + 1, zone_code(if ws == 0 { "baseB" } else { "baseA" }), true, 1, 0.0, 0.0, 4.0, 0.0);
        }
        self.duration = duration;
        self.kills[0] = self.kills_role[0].iter().sum();
        self.kills[1] = self.kills_role[1].iter().sum();

        let duration_final = clampf(self.duration as f64, 22.0, 49.0);
        let base_gold = 37000.0 + duration_final * 615.0;
        let max_diff = iround(base_gold * 0.33) as f64;
        let final_diff = clampf(iround(self.gold_diff) as f64, -max_diff, max_diff);
        self.gold_diff = final_diff;
        let gold_a = iround((base_gold + final_diff) / 2.0) as f64;
        let gold_b = iround((base_gold - final_diff) / 2.0) as f64;

        self.finalize_stats(rng, duration_final, gold_a, gold_b);
        if self.ev_len > 0 {
            let last = &mut self.events[self.ev_len - 1];
            last[4] = self.kills[0] as f64;
            last[5] = self.kills[1] as f64;
            last[6] = final_diff;
        }
    }

    fn finalize_stats(&mut self, rng: &mut Rng, duration_final: f64, gold_a: f64, gold_b: f64) {
        for s in 0..2 {
            let team_kills = self.kills[s];
            let team_gold = if s == 0 { gold_a } else { gold_b };
            let mut gw = [0.0; 5];
            let mut dw = [0.0; 5];
            let mut mean_dmg = 0.0;
            for r in 0..5 { mean_dmg += self.dmg_acc[s][r]; }
            mean_dmg /= 5.0;
            if mean_dmg == 0.0 { mean_dmg = 1.0; }
            for r in 0..5 {
                let ks = self.kills_role[s][r] as f64;
                let ds = self.deaths_role[s][r] as f64;
                gw[r] = GOLD_W[r] * (1.0 + (ks - ds) * 0.045 + self.lane_gold10[r] / 2500.0).max(0.35);
                dw[r] = DMG_W[r] * (0.55 + self.dmg_acc[s][r] / mean_dmg);
            }
            let total_dmg = iround(duration_final * (2900.0 + self.tempo_kills * 600.0) * (0.92 + rng.f64() * 0.16)) as f64;
            let mut d_raw = [0i32; 5];
            let mut g_raw = [0i32; 5];
            let dsum: f64 = dw.iter().sum();
            let gsum: f64 = gw.iter().sum();
            for r in 0..5 {
                d_raw[r] = iround(total_dmg * dw[r] / dsum);
                g_raw[r] = iround(team_gold * gw[r] / gsum);
            }
            let mut d_rem = total_dmg as i32 - d_raw.iter().sum::<i32>();
            let mut g_rem = team_gold as i32 - g_raw.iter().sum::<i32>();
            d_raw[0] += d_rem;
            g_raw[0] += g_rem;
            for r in 0..5 {
                let ks = self.kills_role[s][r] as f64;
                let ds = self.deaths_role[s][r] as f64;
                let a_s = self.assists_role[s][r] as f64;
                let cs_base = duration_final * CS_RATE[r] * (0.94 + rng.f64() * 0.12) + self.lane_cs10[r] * (1.0 - duration_final / 80.0);
                let cs = maxf(12.0, iround(cs_base) as f64);
                let kp = if team_kills > 0 { (ks + a_s) / (team_kills as f64) } else { 0.0 };
                let dmg_pct = if total_dmg > 0.0 { (d_raw[r] as f64) / total_dmg } else { 0.2 };
                let mut rating = 5.65 + ks * 0.5 + a_s * 0.23 - ds * 0.41 + kp * 0.85
                    + (dmg_pct - 0.2) * 3.6 + (if s == self.winner_side { 0.95 } else { -0.12 }) + (self.ctxs[s].players[r].eff - 72.0) * 0.018 + rng.gauss() * 0.32;
                if r == 4 { rating += a_s * 0.06; }
                self.row_gold[s][r] = g_raw[r] as f64;
                self.row_dmg[s][r] = d_raw[r] as f64;
                self.row_cs[s][r] = cs;
                self.row_kp[s][r] = r1(kp);
                self.row_ratings[s][r] = r1(clampf(rating, 4.2, 10.0));
            }
            d_rem = 0; g_rem = 0;
            let _ = (d_rem, g_rem);
        }
    }

    fn write_out(&self, out: &mut [f64]) -> i32 {
        let ws = self.winner_side;
        let duration_final = clampf(self.duration as f64, 22.0, 49.0);
        let base_gold = 37000.0 + duration_final * 615.0;
        let final_diff = self.gold_diff;
        let gold_a = iround((base_gold + final_diff) / 2.0) as f64;
        let gold_b = iround((base_gold - final_diff) / 2.0) as f64;

        out[0] = ws as f64;
        out[1] = duration_final;
        out[2] = self.kills[0] as f64;
        out[3] = self.kills[1] as f64;
        out[4] = final_diff;
        out[5] = gold_a;
        out[6] = gold_b;
        out[7] = (self.first_blood_side + 1) as f64;
        out[8] = self.dragons[0] as f64;
        out[9] = self.dragons[1] as f64;
        out[10] = self.barons[0] as f64;
        out[11] = self.barons[1] as f64;
        out[12] = self.towers[0] as f64;
        out[13] = self.towers[1] as f64;
        out[14] = self.grubs[0] as f64;
        out[15] = self.grubs[1] as f64;
        out[16] = self.elders[0] as f64;
        out[17] = self.elders[1] as f64;
        out[18] = (self.soul + 1) as f64;
        out[19] = self.cur_inhib_down(0) as f64;
        out[20] = self.cur_inhib_down(1) as f64;
        out[21] = self.tf_won[0] as f64;
        out[22] = self.tf_won[1] as f64;
        let win_kills = self.kills[ws] as f64;
        let lose_kills = self.kills[1 - ws] as f64;
        let raw_adv = final_diff.abs() / 420.0 + (win_kills - lose_kills).max(0.0) * 0.62 + 1.1;
        out[23] = r2(if ws == 0 { 1.0 } else { -1.0 } * clampf(raw_adv, 0.8, 46.0));
        out[24] = self.ev_len as f64;
        out[25] = self.penta_total as f64;
        out[26] = if self.soul >= 0 { 1.0 } else { 0.0 };
        out[27] = self.had_elder as f64;

        for s in 0..2 {
            for r in 0..5 {
                let b = P_OUT + (s * 5 + r) * P_OUT_STRIDE;
                out[b] = self.kills_role[s][r] as f64;
                out[b + 1] = self.deaths_role[s][r] as f64;
                out[b + 2] = self.assists_role[s][r] as f64;
                out[b + 3] = iround(self.lane_gold10[r]) as f64;
                out[b + 4] = iround(self.lane_cs10[r]) as f64;
                out[b + 5] = r1(self.lane_pow_diff10[r] * 1.8);
                out[b + 6] = self.row_dmg[s][r];
                out[b + 7] = self.row_cs[s][r];
                out[b + 8] = self.row_gold[s][r];
                out[b + 9] = self.row_ratings[s][r];
                out[b + 10] = self.row_kp[s][r];
                out[b + 11] = 0.0;
            }
        }

        for i in 0..self.ev_len {
            let dst = EV_OUT + i * EV_STRIDE;
            for j in 0..EV_STRIDE { out[dst + j] = self.events[i][j]; }
        }
        (EV_OUT + self.ev_len * EV_STRIDE) as i32
    }
}

fn run_game(inp: &[f64], out: &mut [f64], seed_lo: u32, seed_hi: u32) -> i32 {
    let ctx_a = read_team(inp, 0);
    let ctx_b = read_team(inp, 1);
    let fa = [
        [inp[30], inp[31], inp[32], inp[33], inp[34]],
        [inp[35], inp[36], inp[37], inp[38], inp[39]],
    ];
    let mut rng = Rng::new(seed_lo, seed_hi);
    let mut sim = Sim::new(inp, [ctx_a, ctx_b], fa, 0, 0, &mut rng);
    sim.run(&mut rng);
    sim.write_out(out)
}

// ---------------- 导出 C ABI ----------------
#[no_mangle]
pub extern "C" fn simulate_game() -> i32 {
    let inp = unsafe { core::slice::from_raw_parts(addr_of!(IN_BUF) as *const f64, IN_CAP) };
    let out = unsafe { core::slice::from_raw_parts_mut(addr_of_mut!(OUT_BUF) as *mut f64, OUT_CAP) };
    run_game(inp, out, inp[2] as u32, inp[3] as u32)
}

/// 批量系列赛蒙特卡洛推演（含局间手感传导与比赛大比分分布），结果写入 OUT_BUF[0..48]
#[no_mangle]
pub extern "C" fn simulate_batch(n_series: i32, best_of: i32, seed_lo: u32, seed_hi: u32) -> i32 {
    let inp = unsafe { core::slice::from_raw_parts(addr_of!(IN_BUF) as *const f64, IN_CAP) };
    let out = unsafe { core::slice::from_raw_parts_mut(addr_of_mut!(OUT_BUF) as *mut f64, OUT_CAP) };
    run_batch(inp, out, n_series.max(1).min(200000), best_of.max(1).min(7), seed_lo, seed_hi)
}

fn run_batch(inp: &[f64], out: &mut [f64], n_series: i32, best_of: i32, seed_lo: u32, seed_hi: u32) -> i32 {
    let base_a = read_team(inp, 0);
    let base_b = read_team(inp, 1);
    let mut batch_rng = Rng::new(seed_lo ^ 0xA5A5A5A5, seed_hi ^ 0x5A5A5A5A);
    let need = (best_of / 2) + 1;

    let mut agg = [0.0f64; 48];
    agg[0] = n_series as f64;
    agg[1] = best_of as f64;

    for _ in 0..n_series {
        let mut w = [0i32; 2];
        let mut momentum = [[0.0f64; 5]; 2];
        while w[0] < need && w[1] < need {
            let s_lo = (batch_rng.next_u64() >> 16) as u32;
            let s_hi = (batch_rng.next_u64() >> 16) as u32;
            let mut game_rng = Rng::new(s_lo, s_hi);
            let mut ctx_a = base_a;
            let mut ctx_b = base_b;
            let d_jit = (game_rng.f64() - 0.5) * 1.6;
            ctx_a.comp_fight += d_jit;
            ctx_b.comp_fight -= d_jit;
            let mut sim = Sim::new(inp, [ctx_a, ctx_b], momentum, 0, 0, &mut game_rng);
            sim.run(&mut game_rng);
            let ws = sim.winner_side;
            w[ws] += 1;

            let dur = clampf(sim.duration as f64, 22.0, 49.0);
            agg[12] += dur;
            agg[13] += 1.0;
            agg[33] += dur * dur;
            agg[14] += sim.kills[0] as f64;
            agg[15] += sim.kills[1] as f64;
            agg[16] += sim.towers[0] as f64;
            agg[17] += sim.towers[1] as f64;
            agg[18] += sim.dragons[0] as f64;
            agg[19] += sim.dragons[1] as f64;
            agg[20] += sim.barons[0] as f64;
            agg[21] += sim.barons[1] as f64;
            if sim.first_blood_side == 0 { agg[22] += 1.0; } else if sim.first_blood_side == 1 { agg[23] += 1.0; }
            agg[24] += sim.penta_total as f64;
            if sim.soul >= 0 { agg[26] += 1.0; }
            if sim.had_elder > 0 { agg[25] += 1.0; }
            if dur < 25.0 { agg[28] += 1.0; } else if dur < 30.0 { agg[29] += 1.0; } else if dur < 35.0 { agg[30] += 1.0; } else if dur < 40.0 { agg[31] += 1.0; } else { agg[32] += 1.0; }

            let prev_momentum = momentum;
            for s in 0..2 {
                for r in 0..5 {
                    momentum[s][r] = clampf((sim.row_ratings[s][r] - 6.6) * 0.42 + prev_momentum[s][r] * 0.3, -1.4, 1.4);
                }
            }
        }
        let winner = if w[0] > w[1] { 0usize } else { 1 };
        agg[2 + winner] += 1.0;
        agg[4] += w[0] as f64;
        agg[5] += w[1] as f64;
        agg[38] += w[0] as f64;
        agg[39] += w[1] as f64;
        let opp_games = if winner == 0 { w[1] } else { w[0] };
        if winner == 0 {
            if opp_games == 0 { agg[6] += 1.0; }
            else if opp_games == 1 { agg[7] += 1.0; }
            else { agg[8] += 1.0; }
        } else {
            if opp_games == 0 { agg[9] += 1.0; }
            else if opp_games == 1 { agg[10] += 1.0; }
            else { agg[11] += 1.0; }
        }
    }
    for i in 0..48 { out[i] = agg[i]; }
    48
}
