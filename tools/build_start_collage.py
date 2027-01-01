#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
RIFT EXEC · 开局界面 LPL 史诗群像拼贴生成器（Python 3 + Pillow）

从 LPL 官方赛事站公开数据 LOL_MATCH2_TEAM_MEMBER_PHOTO_LIST.js 拉取真实选手定妆照，
经过去重、暗调筛选、蓝金电影调色与多层蒙太奇合成，产出两张离线背景图：
  assets/start/lpl-epic-select.webp  （接手 LPL 俱乐部 · 史诗群像）
  assets/start/lpl-epic-create.webp  （自建俱乐部 · 新军集结）

仅开发期运行；游戏运行期零网络请求，file:// 与 GitHub Pages 均可直接使用。
照片来源：腾讯英雄联盟职业联赛官网 lpl.qq.com（选手官方定妆照）。
"""
import argparse
import concurrent.futures
import io
import json
import math
import os
import random
import re
import urllib.request
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PHOTO_DATA = 'https://lpl.qq.com/web201612/data/LOL_MATCH2_TEAM_MEMBER_PHOTO_LIST.js'
UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) RIFT-EXEC-CollageBuilder'}


def fetch(url, timeout=20):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def normalize_url(u):
    if not u:
        return ''
    u = u.replace('\\/', '/')
    if u.startswith('//'):
        return 'https:' + u
    if u.startswith('http://'):
        return 'https://' + u[7:]
    return u


def dhash(im, size=8):
    g = ImageOps.grayscale(im).resize((size + 1, size), Image.Resampling.LANCZOS)
    px = g.load()
    bits = 0
    for y in range(size):
        for x in range(size):
            bits = (bits << 1) | (1 if px[x, y] > px[x + 1, y] else 0)
    return bits


def collect_candidates(cache_path=None, limit=260):
    if cache_path:
        text = open(cache_path, encoding='utf-8').read()
    else:
        text = fetch(PHOTO_DATA).decode('utf-8', 'replace')
    data = json.loads(text[text.index('{'):].strip().rstrip(';'))
    by_year = {}
    for m in data.get('msg', {}).values():
        u = normalize_url(m.get('UserPhoto550') or m.get('UserIcon'))
        if not u or 'default' in u or 'noperson' in u:
            continue
        mt = re.search(r'/lolwebvideo/(\d{4})', u)
        year = int(mt.group(1)) if mt else 2020
        by_year.setdefault(year, []).append(u)
    print('LPL 官方照片年份分布:', {k: len(v) for k, v in sorted(by_year.items())})
    # 各年份均衡抽样，保证 2015–2026 群像跨度
    rng = random.Random(20260102)
    picked = []
    years = sorted(by_year.keys())
    per_year = max(6, limit // max(1, len(years)))
    for y in years:
        pool = list(dict.fromkeys(by_year[y]))
        rng.shuffle(pool)
        picked.extend(pool[:per_year])
    return list(dict.fromkeys(picked))[:limit]


def download_one(url):
    try:
        raw = fetch(url, 15)
        im = Image.open(io.BytesIO(raw))
        if im.mode in ('RGBA', 'LA', 'P'):
            im = im.convert('RGBA')
        else:
            im = im.convert('RGB')
        if im.width < 180 or im.height < 180:
            return None
        # 裁成正方形，优先保留人脸中心偏上区域
        im = ImageOps.fit(im, (320, 320), Image.Resampling.LANCZOS, centering=(0.5, 0.32))
        # 肤色调占比过滤：排除插画/海报/纯图标，保留真实选手定妆照
        small = im.convert('RGB').resize((64, 64), Image.Resampling.LANCZOS)
        skin = 0
        for r, g, b in small.getdata():
            if r > 70 and g > 40 and b > 25 and r > g > b and (max(r, g, b) - min(r, g, b)) > 15:
                skin += 1
        ratio = skin / 4096
        if ratio < 0.09 or ratio > 0.72:
            return None
        return (url, im)
    except Exception:
        return None


def grade(im, warm=0.12, brightness=0.72, contrast=1.12, sat=0.62):
    """电影蓝金调色：降饱和、压暗，再叠加蓝金双色调。"""
    im = im.convert('RGB')
    im = ImageEnhance.Color(im).enhance(sat)
    im = ImageEnhance.Contrast(im).enhance(contrast)
    im = ImageEnhance.Brightness(im).enhance(brightness)
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255.0
            # 暗部偏蓝，亮部偏金
            tr = 8 + lum * (205 + 45 * warm) + r * 0.10
            tg = 16 + lum * (188 + 20 * warm) + g * 0.08
            tb = 34 + lum * (172 - 35 * warm) + b * 0.14
            px[x, y] = (min(255, int(tr)), min(255, int(tg)), min(255, int(tb)))
    return im


def tile_mask(size, feather=0.10):
    """四周柔化遮罩，让照片自然融入深色底图。"""
    m = Image.new('L', (size, size), 0)
    d = ImageDraw.Draw(m)
    f = int(size * feather)
    d.rectangle((f, f, size - f, size - f), fill=255)
    return m.filter(ImageFilter.GaussianBlur(max(3, f * 0.65)))


def base_canvas(W, H, seed):
    rng = random.Random(seed)
    im = Image.new('RGB', (W, H), (7, 13, 24))
    px = im.load()
    for y in range(0, H, 2):
        for x in range(0, W, 2):
            t = y / H
            u = x / W
            # 深蓝黑基底 + 右侧暖金光晕
            r = 8 + 10 * (1 - t) + 34 * math.exp(-((u - 0.72) ** 2 / 0.10 + (t - 0.36) ** 2 / 0.14))
            g = 14 + 14 * (1 - t) + 25 * math.exp(-((u - 0.72) ** 2 / 0.10 + (t - 0.36) ** 2 / 0.14))
            b = 28 + 20 * (1 - t) + 12 * math.exp(-((u - 0.72) ** 2 / 0.10 + (t - 0.36) ** 2 / 0.14))
            c = (int(r), int(g), int(b))
            px[x, y] = c
            if x + 1 < W: px[x + 1, y] = c
            if y + 1 < H: px[x, y + 1] = c
            if x + 1 < W and y + 1 < H: px[x + 1, y + 1] = c
    # 细密斜向纹路
    ov = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    for k in range(-H, W + H, 46):
        od.line([(k, 0), (k + H, H)], fill=(242, 198, 92, 9), width=1)
    im = Image.alpha_composite(im.convert('RGBA'), ov)
    void = rng
    return im


def compose(photos, out_path, seed, dense=False):
    W, H = 2048, 1152
    rng = random.Random(seed)
    canvas = base_canvas(W, H, seed)
    mask = tile_mask(320, 0.08)

    # Layer 1：远景照片墙（低亮度、低对比，铺满全屏）
    step = 128 if dense else 134
    cols = math.ceil(W / step) + 1
    rows = math.ceil(H / step) + 1
    idx = 0
    for r in range(rows):
        for c in range(cols):
            src = photos[idx % len(photos)]
            idx += 1
            tile = grade(src, warm=0.05, brightness=0.34, contrast=1.02, sat=0.32)
            tile = tile.resize((step + 6, step + 6), Image.Resampling.LANCZOS)
            tile.putalpha(mask.resize((step + 6, step + 6), Image.Resampling.LANCZOS))
            x = int(c * step - step * 0.18 + (r % 2) * step * 0.5)
            y = int(r * step - step * 0.18)
            canvas.alpha_composite(tile, (x, y))

    # 压暗远景
    canvas = Image.alpha_composite(canvas, Image.new('RGBA', (W, H), (6, 11, 22, 118)))

    # Layer 2：中近景英雄群像（错落大块，金色细边）
    slots = []
    if dense:
        # 创建模式：右侧为主、左缘点缀，给表单留出深色空间
        for r in range(4):
            for c in range(5):
                x = int(760 + c * 258 + (r % 2) * 96 - 120)
                y = int(60 + r * 264 - 60)
                slots.append((x, y, 236))
        for r in range(4):
            slots.append((int(-60 + (r % 2) * 70), int(80 + r * 270), 180))
    else:
        # 接手模式：左右两翼群像簇，中央留呼吸感
        for r in range(4):
            for c in range(3):
                x = int(20 + c * 232 + (r % 2) * 88)
                y = int(40 + r * 262 - 40)
                slots.append((x, y, 226))
        for r in range(4):
            for c in range(3):
                x = int(1220 + c * 232 + (r % 2) * 88)
                y = int(40 + r * 262 - 40)
                slots.append((x, y, 226))
    rng.shuffle(slots)
    for i, (x, y, sz) in enumerate(slots):
        src = photos[(i * 7 + seed) % len(photos)]
        tile = grade(src, warm=0.22, brightness=0.62 + rng.uniform(-0.08, 0.14), contrast=1.16, sat=0.68)
        tile = tile.resize((sz + 30, sz + 30), Image.Resampling.LANCZOS)
        m = tile_mask(sz + 30, 0.06)
        tile.putalpha(m)
        canvas.alpha_composite(tile, (x - 15, y - 15))
        # 金色 1px 细边框（仅内框区域）
        d = ImageDraw.Draw(canvas)
        b = int(sz * 0.09)
        d.rectangle((x + b, y + b, x + sz - b, y + sz - b), outline=(242, 198, 92, 42), width=1)

    # 斜向金色光带
    beam = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    bd = ImageDraw.Draw(beam)
    for k in range(0, 90):
        alpha = int(11 * (1 - k / 90))
        bd.polygon([(int(W * 0.28) + k * 9, 0), (int(W * 0.28) + k * 9 + 160, 0),
                    (int(W * 0.62) + k * 9 + 160, H), (int(W * 0.62) + k * 9, H)],
                   fill=(242, 198, 92, alpha))
    beam = beam.filter(ImageFilter.GaussianBlur(28))
    canvas = Image.alpha_composite(canvas, beam)

    # 中心聚光 + 暗角
    vig = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    vd = ImageDraw.Draw(vig)
    cx, cy = (W * 0.72, H * 0.42) if dense else (W * 0.50, H * 0.44)
    for i in range(70):
        a = int(4.6 * (i / 70) ** 1.6)
        inset = int(i * 13)
        vd.ellipse((cx - 260 - inset, cy - 220 - inset, cx + 260 + inset, cy + 220 + inset),
                   outline=(4, 8, 16, a), width=14)
    canvas = Image.alpha_composite(canvas, vig)
    # 边缘四角压暗
    edge = Image.new('L', (W, H), 0)
    ed = ImageDraw.Draw(edge)
    ed.rectangle((0, 0, W, H), fill=90)
    ed.ellipse((int(W * 0.06), int(H * 0.02), int(W * 0.94), int(H * 0.98)), fill=0)
    edge = edge.filter(ImageFilter.GaussianBlur(90))
    dark = Image.new('RGBA', (W, H), (4, 8, 16, 0))
    dark.putalpha(edge)
    canvas = Image.alpha_composite(canvas, dark)

    # 金色尘埃粒子
    dust = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    dd = ImageDraw.Draw(dust)
    for _ in range(180):
        x = rng.randrange(W); y = rng.randrange(H)
        r = rng.choice([1, 1, 1, 2])
        a = rng.randrange(25, 95)
        dd.ellipse((x - r, y - r, x + r, y + r), fill=(242, 198, 92, a))
    canvas = Image.alpha_composite(canvas, dust)

    out = canvas.convert('RGB')
    out.save(out_path, 'WEBP', quality=86, method=5)
    print('OK', os.path.relpath(out_path, ROOT), os.path.getsize(out_path) // 1024, 'KB')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--cache', default=None, help='本地 LOL_MATCH2_TEAM_MEMBER_PHOTO_LIST.js 缓存')
    ap.add_argument('--limit', type=int, default=260)
    args = ap.parse_args()
    urls = collect_candidates(args.cache, args.limit)
    print('下载官方照片:', len(urls))
    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as ex:
        got = [r for r in ex.map(download_one, urls) if r]
    # 感知去重
    seen = set(); photos = []
    for _, im in got:
        h = dhash(im)
        if h in seen:
            continue
        seen.add(h); photos.append(im)
    print('可用去重照片:', len(photos))
    if len(photos) < 40:
        raise RuntimeError('下载到的有效照片不足')
    out_dir = os.path.join(ROOT, 'assets', 'start')
    os.makedirs(out_dir, exist_ok=True)
    # 两组不同顺序与不同取景
    compose(photos[::1], os.path.join(out_dir, 'lpl-epic-select.webp'), seed=7, dense=False)
    compose(photos[3::1] + photos[:3], os.path.join(out_dir, 'lpl-epic-create.webp'), seed=19, dense=True)


if __name__ == '__main__':
    main()
