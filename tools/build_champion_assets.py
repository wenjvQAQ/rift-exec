#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
RIFT EXEC · 官方视觉资源离线管线（Python 3 + Pillow）

从 Riot Data Dragon 官方 CDN 拉取英雄图标与召唤师峡谷底图，
建立「LPL 常用中文名 → Data Dragon 英文 ID → 本地图标」映射，
并生成浏览器端零依赖索引 champion-assets.js。

用法：
  python tools/build_champion_assets.py
  python tools/build_champion_assets.py --cache dd-champions-zh.json --version 16.24.1

产物（全部本地相对路径，file:// 与 GitHub Pages 均可直接读取）：
  assets/champions/<DataDragonId>.webp
  assets/map/map11-clean.png
  champion-assets.js
"""
import argparse
import io
import json
import os
import re
import sys
import urllib.request
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DD_BASE = "https://ddragon.leagueoflegends.com/cdn"

# LPL 常用中文俗称 → Data Dragon 英文 ID（与 data.js / player-lore.js / engine.js 中的英雄名一一对应）
LPL_ALIAS = {
    '剑魔': 'Aatrox', '鳄鱼': 'Renekton', '盲僧': 'LeeSin', '发条': 'Orianna',
    '妖姬': 'Leblanc', '女警': 'Caitlyn', '小火龙': 'Smolder', '石头人': 'Malphite',
    '猪妹': 'Sejuani', '卡莎': 'Kaisa', '奎桑提': 'KSante', '杰斯': 'Jayce',
    '纳尔': 'Gnar', '贾克斯': 'Jax', '奥恩': 'Ornn', '兰博': 'Rumble',
    '酒桶': 'Gragas', '卡蜜尔': 'Camille', '铁男': 'Mordekaiser', '格温': 'Gwen',
    '蔚': 'Vi', '赵信': 'XinZhao', '佛耶戈': 'Viego', '千珏': 'Kindred',
    '豹女': 'Nidalee', '猴子': 'MonkeyKing', '艾克': 'Ekko', '雷克塞': 'RekSai',
    '莉莉娅': 'Lillia', '阿狸': 'Ahri', '阿卡丽': 'Akali', '塞拉斯': 'Sylas',
    '辛德拉': 'Syndra', '塔莉垭': 'Taliyah', '永恩': 'Yone', '加里奥': 'Galio',
    '飞机': 'Corki', '维克托': 'Viktor', '阿萝拉': 'Aurora', '伊泽瑞尔': 'Ezreal',
    '厄斐琉斯': 'Aphelios', '泽丽': 'Zeri', '霞': 'Xayah', '卢锡安': 'Lucian',
    '金克丝': 'Jinx', '韦鲁斯': 'Varus', '烬': 'Jhin', '寒冰': 'Ashe',
    '洛': 'Rakan', '璐璐': 'Lulu', '娜美': 'Nami', '蕾欧娜': 'Leona',
    '锤石': 'Thresh', '布隆': 'Braum', '塔姆': 'TahmKench', '烈娜塔': 'Renata',
    '米利欧': 'Milio', '芮尔': 'Rell', '卡尔玛': 'Karma', '巴德': 'Bard',
    '乌迪尔': 'Udyr', '亚索': 'Yasuo', '佐伊': 'Zoe', '克烈': 'Kled',
    '凯南': 'Kennen', '刀妹': 'Irelia', '剑姬': 'Fiora', '劫': 'Zed',
    '卡牌': 'TwistedFate', '卡莉丝塔': 'Kalista', '卡萨丁': 'Kassadin',
    '奥拉夫': 'Olaf', '寡妇': 'Evelynn', '德莱文': 'Draven', '慎': 'Shen',
    '扎克': 'Zac', '泰坦': 'Nautilus', '牛头': 'Alistar', '狗熊': 'Volibear',
    '狮子狗': 'Rengar', '玛尔扎哈': 'Malzahar', '瑞兹': 'Ryze', '男枪': 'Graves',
    '皇子': 'JarvanIV', '盖伦': 'Garen', '老鼠': 'Twitch', '船长': 'Gangplank',
    '茂凯': 'Maokai', '薇恩': 'Vayne', '蛇女': 'Cassiopeia', '蜘蛛': 'Elise',
    '赛恩': 'Sion', '轮子妈': 'Sivir', '阿兹尔': 'Azir', '龙女': 'Shyvana',
    'Trundle': 'Trundle', 'VN': 'Vayne'
}


def fetch(url, retries=3):
    last = None
    for _ in range(retries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 RIFT-EXEC-AssetBuilder'})
            with urllib.request.urlopen(req, timeout=25) as resp:
                return resp.read()
        except Exception as exc:
            last = exc
    raise RuntimeError('下载失败 %s: %s' % (url, last))


def active_champions():
    """从游戏源码提取当前实际使用的全部中文英雄名，保证映射零遗漏。"""
    names = set()
    data = open(os.path.join(ROOT, 'data.js'), encoding='utf-8').read()
    m = re.search(r'const CHAMPIONS\s*=\s*\{(.*?)\};', data, re.S)
    if m:
        for arr in re.findall(r'\[(.*?)\]', m.group(1), re.S):
            names.update(re.findall(r"'([^']+)'", arr))
    lore = open(os.path.join(ROOT, 'player-lore.js'), encoding='utf-8').read()
    for block in re.findall(r'P\(\s*\d{4}\s*,\s*[A-Z]{2}\s*,\s*\d{4}\s*,\s*\[([^\]]+)\]', lore):
        names.update(re.findall(r"'([^']+)'", block))
    engine = open(os.path.join(ROOT, 'engine.js'), encoding='utf-8').read()
    idx = engine.find('CHAMP_ARCHETYPE =')
    if idx >= 0:
        for arr in re.findall(r"add\(\[([^\]]+)\]", engine[idx:idx + 2200]):
            names.update(re.findall(r"'([^']+)'", arr))
    return sorted(names)


def process_map(raw):
    """仅将官方 map11.png 外缘黑色背景转为透明，保留地图内的墙体/地形暗部；2x 锐化。"""
    im = Image.open(io.BytesIO(raw)).convert('RGBA')
    pix = im.load()
    w, h = im.size
    is_black = lambda x, y: (lambda p: p[0] < 18 and p[1] < 18 and p[2] < 18)(pix[x, y])
    seen = bytearray(w * h)
    stack = []
    for x in range(w):
        for y in (0, h - 1):
            if not seen[y * w + x] and is_black(x, y):
                seen[y * w + x] = 1; stack.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not seen[y * w + x] and is_black(x, y):
                seen[y * w + x] = 1; stack.append((x, y))
    while stack:
        x, y = stack.pop()
        r, g, b, a = pix[x, y]
        pix[x, y] = (r, g, b, 0)
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx] and is_black(nx, ny):
                seen[ny * w + nx] = 1; stack.append((nx, ny))
    im = im.resize((w * 2, h * 2), Image.Resampling.LANCZOS)
    out = os.path.join(ROOT, 'assets', 'map', 'map11-clean.png')
    im.save(out, 'PNG', optimize=True)
    return out, os.path.getsize(out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--version', default=None, help='Data Dragon 版本，默认读取 versions.json 最新')
    ap.add_argument('--cache', default=None, help='本地 champion.json 缓存路径')
    args = ap.parse_args()

    ver = args.version or json.loads(fetch('https://ddragon.leagueoflegends.com/api/versions.json').decode('utf-8'))[0]
    if args.cache:
        dd = json.load(open(args.cache, encoding='utf-8'))['data']
    else:
        dd = json.loads(fetch('%s/%s/data/zh_CN/champion.json' % (DD_BASE, ver)).decode('utf-8'))['data']

    names = active_champions()
    missing = [n for n in names if n not in LPL_ALIAS or LPL_ALIAS[n] not in dd]
    if missing:
        print('ERROR 未映射或 DD 不存在的英雄:', missing)
        sys.exit(1)

    champ_dir = os.path.join(ROOT, 'assets', 'champions')
    os.makedirs(champ_dir, exist_ok=True)
    needed_ids = sorted(set(LPL_ALIAS[n] for n in names))
    entries = {}
    total_bytes = 0
    for cid in needed_ids:
        out = os.path.join(champ_dir, cid + '.webp')
        if not os.path.exists(out):
            raw = fetch('%s/%s/img/champion/%s.png' % (DD_BASE, ver, cid))
            im = Image.open(io.BytesIO(raw)).convert('RGBA')
            im.save(out, 'WEBP', quality=90, method=6)
        total_bytes += os.path.getsize(out)
        meta = next((v for v in dd.values() if v['id'] == cid), {})
        entries[cid] = {
            'name': meta.get('name', cid),
            'tags': meta.get('tags', []),
            'icon': 'assets/champions/%s.webp' % cid
        }

    map_path, map_bytes = process_map(fetch('%s/%s/img/map/map11.png' % (DD_BASE, ver)))

    alias = {n: LPL_ALIAS[n] for n in names}
    out_js = os.path.join(ROOT, 'champion-assets.js')
    payload = {
        'version': ver,
        'source': 'Riot Data Dragon (zh_CN)',
        'alias': alias,
        'champions': entries
    }
    with open(out_js, 'w', encoding='utf-8', newline='\n') as fp:
        fp.write('/* RIFT EXEC · 官方英雄图标索引（Data Dragon %s，离线生成） */\n' % ver)
        fp.write('(function (global) {\n  "use strict";\n')
        fp.write('  const DATA = %s;\n' % json.dumps(payload, ensure_ascii=False, separators=(',', ':')))
        fp.write('  const byName = {};\n')
        fp.write('  Object.keys(DATA.alias).forEach((zh) => { byName[zh] = DATA.champions[DATA.alias[zh]] || null; });\n')
        fp.write('  const api = {\n')
        fp.write('    version: DATA.version,\n    source: DATA.source,\n    alias: DATA.alias,\n    champions: DATA.champions,\n    byName,\n')
        fp.write('    idOf(zh) { return DATA.alias[zh] || null; },\n')
        fp.write('    info(zh) { return byName[zh] || null; },\n')
        fp.write('    icon(zh) { const e = byName[zh]; return e ? e.icon : ""; },\n')
        fp.write('    names() { return Object.keys(DATA.alias); }\n')
        fp.write('  };\n')
        fp.write('  if (typeof module !== "undefined" && module.exports) module.exports = api;\n')
        fp.write('  global.RiftChampions = api;\n')
        fp.write('})(typeof window !== "undefined" ? window : globalThis);\n')

    print('OK Data Dragon %s: %d 英雄图标 (%d KB), %s (%d KB), %s' % (
        ver, len(needed_ids), total_bytes // 1024, os.path.relpath(map_path, ROOT), map_bytes // 1024, os.path.relpath(out_js, ROOT)))


if __name__ == '__main__':
    main()
