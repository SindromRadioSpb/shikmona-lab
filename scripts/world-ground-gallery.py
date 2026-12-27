"""Build the offline field comparison from two completed world-ground.mjs runs.

Run from any directory with Python 3.10+ and Pillow installed.
    python scripts/world-ground-gallery.py
For a local preview, pass --after and --output together. The normal release
path accepts only the completed final run, never the development preview.
"""
from __future__ import annotations

import argparse
import base64
import io
import json
import math
import os
from pathlib import Path
import tempfile

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
GROUND = ROOT / 'build' / 'ground'
PHOTOS = ROOT / 'lab' / 'tide' / 'harbor' / 'selected'
TARGET = ROOT / 'release' / '0.9.4' / 'rc4' / 'Сравнение.html'

# The public thumbnail titles are intentionally independent from file names.
# All source frames remain byte-for-byte intact, including any attribution.
VIEWS = {
    'shore':     ('Институт с берега', 'Южный фасад, опоры и береговая линия.'),
    'coast':     ('У стены института', 'Охристая рама и стена служебного двора.'),
    'dune':      ('Кромка пляжа', 'Переход от сухого берега к воде.'),
    'tide':      ('У южных опор', 'Мелководье у основания здания.'),
    'wet':       ('Вдоль прибоя', 'Граница сухой и мокрой гальки.'),
    'shell':     ('Ракушечная полоса', 'Вид под ноги вдоль линии воды.'),
    'grit':      ('Песок и галька', 'Фактура пляжа вблизи.'),
    'path':      ('Тропа к воротам', 'Подход к ограде со стороны пляжа.'),
    'field':     ('Прибрежное поле', 'Трава у тропы и деревья перед склоном.'),
    'ridge':     ('Склон Кармеля', 'Растительность у подножия и силуэты домов.'),
    'forecourt': ('Перед входом', 'Лестница и остеклённая галерея.'),
    'stairs':    ('Лестница', 'Нижние ступени со стороны парковки.'),
    'eye':       ('У первой ступени', 'Край ступеней и примыкание к клумбе.'),
    'palms':     ('Под пальмами', 'Остекление первого этажа и посадки во дворе.'),
    'kerb':      ('Край дорожки', 'Бордюр, стыки плит и зелень.'),
    'concrete':  ('У парапета', 'Поверхность бетона в тени пальмы.'),
    'drain':     ('Водосток', 'Решётка на краю площадки.'),
    'asphalt':   ('Проезд у моря', 'Дорога между стеной и сетчатой оградой.'),
    'carmel':    ('Из двора на склон', 'Линия крыш за парковкой и дальний план.'),
}
RAIN = ('shore', 'coast', 'tide', 'grit', 'forecourt', 'palms', 'kerb', 'asphalt')
KEYS = [*VIEWS, *(key + '-rain' for key in RAIN)]
# Reference views are neighbours of the virtual cameras. They are deliberately
# shown uncropped, side by side, never used as one half of the wipe.
REFERENCES = {
    'shore': ('162', 'Низкий ракурс с юга. На фотографии ближе видна полоса прибоя.'),
    'coast': ('125', 'Южная стена с площадкой под навесом. На фотографии корпус виден целиком.'),
    'path': ('037', 'Вид на служебную ограду и охристую раму. Фотограф стоял ближе к воротам.'),
    'tide': ('140_panorama', 'Фрагмент панорамы с южной стороны. Видны опоры и выступающий над водой угол.'),
    'forecourt': ('031', 'Вид с суши. Фотография сделана издалека и показывает расположение галереи между крыльями.'),
    'asphalt': ('106', 'Проезд между стеной и оградой. На фотографии камера направлена выше, к вывеске.'),
}


def read_run(directory: Path) -> dict[str, list[float]]:
    summary = json.loads((directory / 'ground.json').read_text(encoding='utf-8-sig'))
    if summary.get('errors') != []:
        raise ValueError(f'{directory} — прогон без отметки об отсутствии ошибок')
    result = {}
    for key in KEYS:
        entry = summary.get('positions', {}).get(key)
        xyz = entry.get('position') if isinstance(entry, dict) else None
        if not isinstance(xyz, list) or len(xyz) != 3 or not all(
            isinstance(v, (int, float)) and math.isfinite(v) for v in xyz
        ):
            raise ValueError(f'{directory} — нет достоверной позиции {key}')
        result[key] = xyz
    return result


def encode(data: bytes) -> str:
    return base64.b64encode(data).decode('ascii')


def frame(path: Path, thumb: bool = False):
    source = path.read_bytes()
    small = None
    with Image.open(io.BytesIO(source)) as photo:
        if photo.format != 'JPEG':
            raise ValueError(f'{path} — требуется JPEG')
        photo.load()  # Also reject a truncated scan with a valid JPEG header.
        size = photo.size
        if thumb:
            preview = photo.convert('RGB')
            preview.thumbnail((288, 144), Image.Resampling.LANCZOS)
            stream = io.BytesIO()
            preview.save(stream, format='JPEG', quality=81, optimize=True)
            small = encode(stream.getvalue())
    return encode(source), size, small


def gallery(before: Path, after: Path) -> str:
    old = read_run(before)
    new = read_run(after)
    records = []
    media: dict[str, str] = {}
    for key in KEYS:
        base = key.removesuffix('-rain')
        name, detail = VIEWS[base]
        left, size, _ = frame(before / (key + '.jpg'))
        right, right_size, thumb = frame(after / (key + '.jpg'), thumb=True)
        if size != right_size:
            raise ValueError(f'{key} — размеры не совпадают {size} и {right_size}')
        if left == right:
            detail += ' Оба кадра совпадают.'
        offset = math.dist(old[key][::2], new[key][::2])
        if offset > .01:
            detail += f' Смещение в плане {round(offset * 100)} см.'
            print(f'{key} — смещение в плане {offset:.3f} м')
        media[key + '-old'] = left
        media[key + '-new'] = right
        media[key + '-thumb'] = thumb
        ref = None
        if base in REFERENCES:
            filename, note = REFERENCES[base]
            number = filename.split('_')[0]
            source_id = 'ref-' + number
            if source_id not in media:
                media[source_id] = frame(PHOTOS / f'view-{filename}.jpg')[0]
            ref = dict(id=source_id, number=number, note=note)
        records.append(dict(
            id=key, title=name, detail=detail, rain=key.endswith('-rain'),
            ref=ref, width=size[0], height=size[1], old=old[key], new=new[key],
        ))
    # Only the current full-size pair is mounted in the viewer. The filmstrip
    # and overview use reduced copies. Binary payloads have safe, static IDs.
    blobs = '\n'.join(
        f'<script type="application/octet-stream" id="image-{key}">{value}</script>'
        for key, value in media.items()
    )
    manifest = json.dumps(records, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
    return HTML.replace('@@MANIFEST@@', manifest).replace('@@BLOBS@@', blobs)


def main():
    cli = argparse.ArgumentParser(description='Автономная галерея Шикмоны')
    cli.add_argument('--before', type=Path, default=GROUND / 'previous')
    cli.add_argument('--after', type=Path, default=GROUND / 'final')
    cli.add_argument('--output', type=Path, default=TARGET)
    args = cli.parse_args()
    output = args.output.resolve()
    if args.before.resolve() == args.after.resolve():
        cli.error('Укажите два разных каталога со снимками')
    if output == TARGET.resolve() and (
        args.before.resolve() != (GROUND / 'previous').resolve()
        or args.after.resolve() != (GROUND / 'final').resolve()
    ):
        cli.error('Для пробной галереи укажите отдельный файл через --output')
    if output.suffix.lower() != '.html':
        cli.error('Укажите выходной файл .html')
    page = gallery(args.before, args.after)
    output.parent.mkdir(parents=True, exist_ok=True)
    staging = tempfile.NamedTemporaryFile(dir=output.parent, suffix='.tmp', delete=False)
    path = Path(staging.name)
    try:
        with staging:
            staging.write(page.encode('utf-8'))
        os.replace(path, output)
    finally:
        path.unlink(missing_ok=True)
    print(f'{len(KEYS)} пар, {len(REFERENCES)} фото, {output.stat().st_size:,} байт — {output}')


HTML = r"""<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="dark">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Шикмона · Сравнение</title>
<style>
:root{--bg:#10191c;--line:#334346;--text:#f4f5ef;--sub:#adbcbd;--accent:#99e2cc;--surface:#1a292c;--accent-ink:#0d302b;--gap:clamp(12px,2.3vw,36px)}
*{box-sizing:border-box}
[hidden]{display:none!important}
html{background:var(--bg);color:var(--text);font:16px/1.4 "Segoe UI",system-ui,sans-serif}
body{margin:0;padding:0 var(--gap);font-variant-numeric:tabular-nums}
main{max-width:min(1590px,max(840px,calc(200svh - 564px)));margin-inline:auto}
button,input{-webkit-tap-highlight-color:transparent;font:inherit;color:inherit;cursor:pointer}
button{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:42px;background:none;border:1px solid transparent;border-radius:9px;font-size:14px;font-weight:600;padding:0 13px;white-space:nowrap}
button:disabled{opacity:.45;cursor:default}
button:not(:disabled):active{scale:.98}
button:focus-visible,input:focus-visible,summary:focus-visible{outline:3px solid var(--accent);outline-offset:3px}
svg{display:block;width:20px;height:20px;flex:none;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
@media (hover:hover){button:not(:disabled):not([aria-pressed=true]):hover{background:#27383b;border-color:#4d6264}}
header,.brand,.scene,.nav,.tools,.modes,.right,.help,.dialog-head,.stats,.rail-wrap{display:flex;align-items:center}
header{gap:22px;min-height:78px}
.brand{gap:10px;color:var(--accent);font-weight:650;font-size:16px;line-height:1.25}
.brand svg{width:34px;height:34px;stroke-width:1.6}
.brand small{display:block;color:var(--sub);font-size:11.5px;letter-spacing:.7px;font-weight:500}
.scene{gap:12px;border-left:1px solid var(--line);padding-left:22px;min-width:0}
h1,h2,p{margin:0}
h1{font-size:clamp(20px,1.9vw,28px);font-weight:580;line-height:1.18;letter-spacing:-.025em}
.weather{display:flex;align-items:center;gap:6px;font-size:13px;font-weight:500;color:#f4ce89}
.weather.rain{color:#b2d6ef}
.weather svg{width:17px;height:17px}
.nav{margin-left:auto;gap:6px}
.icon{width:43px;padding:0;flex:none}
.outline{border-color:var(--line)}
#catalog{gap:10px;min-width:121px;color:#e6f1ef;font-size:15px}
#catalog svg{width:16px;height:16px;color:var(--accent)}
#catalog span{display:inline-flex;align-items:center;gap:7px}
#catalog strong{font-weight:650}
#catalog i{font-style:normal;color:var(--sub);font-weight:400}
.stage{--split:50%;isolation:isolate;position:relative;aspect-ratio:1325/662;overflow:hidden;background:#1e2c2e;border-radius:12px;-webkit-user-select:none;user-select:none}
.stage img{display:block;position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#earlier{clip-path:inset(0 calc(100% - var(--split)) 0 0)}
#slider{position:absolute;inset:0;z-index:5;margin:0;width:100%;height:100%;opacity:0;cursor:ew-resize;touch-action:pan-y pinch-zoom;-webkit-tap-highlight-color:transparent}
#slider:focus-visible~.divider .handle{outline:4px solid #122e2d;box-shadow:0 0 0 7px var(--accent)}
.divider{position:absolute;inset:0 auto 0 var(--split);z-index:3;width:2px;transform:translateX(-50%);background:#fff;box-shadow:0 0 0 1px #13222850,0 0 13px #1322287f;pointer-events:none}
.handle{display:grid;place-items:center;position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);border-radius:50%;width:46px;height:46px;background:#f8faf8;color:#17272b;box-shadow:0 2px 15px #0a131855}
.handle svg{width:26px;height:26px;stroke-width:2}
.label{position:absolute;top:14px;display:flex;align-items:center;gap:7px;z-index:2;padding:7px 11px;background:#0d181ccf;color:#fff;border:1px solid #ffffff30;border-radius:7px;line-height:1.2;font-size:13px;font-weight:550;pointer-events:none}
#old-label{left:14px}
#new-label{right:14px}
.label::before{content:"";width:7px;height:7px;background:#f4ce89;border-radius:50%}
#new-label::before,#lens .label:last-child::before{background:var(--accent)}
.tools{gap:16px;min-height:68px;justify-content:space-between}
.modes{border:1px solid var(--line);border-radius:11px;padding:3px;gap:2px}
.modes button{min-height:34px;border-radius:7px;padding:0 14px;color:var(--sub);font-size:13px}
.modes button[aria-pressed=true]{color:var(--accent-ink);background:var(--accent)}
.modes svg{width:16px;height:16px}
.help{color:var(--sub);font-size:14px;gap:8px}
.help svg{width:17px;height:17px}
.right{gap:7px}
#reference{color:var(--accent);background:#172b2b;border-color:#36534e}
.rail-wrap{position:relative}
.rail{display:flex;gap:9px;overflow-x:auto;overscroll-behavior-inline:contain;scrollbar-width:thin;scrollbar-color:#526462 transparent;padding:4px 2px 9px;width:100%}
.thumb{display:block;position:relative;flex:0 0 clamp(106px,9.3vw,143px);border:0;min-height:auto;min-width:0;padding:0;border-radius:7px}
.thumb img{display:block;width:100%;height:auto;aspect-ratio:2/1;border-radius:7px;opacity:.69}
.thumb[aria-current=true] img,.thumb:hover img,.thumb:focus-visible img{opacity:1}
.thumb[aria-current=true] img{outline:2px solid var(--accent);outline-offset:1px}
.thumb:focus-visible{outline-offset:0;outline-color:#ffe1a8}
.thumb .code{display:flex;align-items:center;gap:4px;position:absolute;left:4px;top:4px;background:#0c171be0;color:#fff;border-radius:4px;padding:2px 5px;font-weight:600;font-size:11px}
.thumb .code svg{width:13px;height:13px;color:#b5d9f8}
.thumb .has-photo{display:none;place-items:center;position:absolute;right:4px;bottom:4px;width:21px;height:20px;border-radius:4px;background:#0c171bcc;color:var(--accent)}
@media(min-width:721px){.rail .has-photo{display:grid}}
.thumb .has-photo svg{width:14px;height:14px}
.thumb .name{display:block;padding:7px 0 0;text-align:left;white-space:normal;font-size:12px;color:var(--sub);font-weight:500;line-height:1.25}
.thumb[aria-current=true] .name{color:var(--accent)}
.rail .thumb .name{display:none}
footer{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:44px;color:var(--sub);font-size:13px;padding-bottom:8px}
footer button{font-weight:500;font-size:13px;color:var(--sub);padding:0 6px}
footer svg{width:16px;height:16px}
dialog{width:min(1140px,94vw);max-width:94vw;max-height:92svh;padding:0;color:var(--text);background:var(--bg);border:1px solid var(--line);border-radius:16px;overscroll-behavior:contain}
dialog::backdrop{background:#000a}
.dialog-head{position:sticky;top:0;z-index:3;justify-content:space-between;padding:13px 20px;gap:12px;min-height:64px;background:var(--bg);border-bottom:1px solid var(--line)}
h2{font-size:20px;line-height:1.2;font-weight:580;letter-spacing:-.02em}
#grid{padding:20px;display:grid;grid-template-columns:repeat(auto-fit,minmax(144px,1fr));align-items:start;gap:20px 12px}
#grid h3{grid-column:1/-1;margin:0;font-size:14px;color:var(--accent);letter-spacing:.02em}
#info{width:min(580px,94vw)}
.note{padding:20px;line-height:1.55;color:#c8d6d6;font-size:15px}
.note p+p{margin-top:12px}
.note strong{color:var(--text);font-weight:600}
#photos{width:min(1660px,96vw)}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:14px;padding:18px 18px 0}
figure{margin:0;min-width:0}
figcaption{font-size:14px;font-weight:570;margin-bottom:8px}
.pair img{width:100%;height:min(31vw,55svh);object-fit:contain;display:block;border-radius:7px;background:#0a1113}
.pair+div{font-size:14px}
.stats{color:var(--sub);margin-top:18px;display:grid;grid-template-columns:1fr 1fr;gap:3px 14px;font-size:13px}
.stats b{font-weight:500;color:var(--text)}
body:has(dialog[open]){overflow:hidden}
body.focus{padding:0}
body.focus main{max-width:none;height:100dvh;display:flex;flex-direction:column;justify-content:center;align-items:center}
body.focus .stage{width:min(100%,calc(200dvh - 116px));border-radius:0}
body.focus header{order:2;min-height:52px;padding:0 8px;width:min(100%,calc(200dvh - 116px))}
body.focus .brand,body.focus .tools,body.focus .rail-wrap,body.focus footer{display:none}
body.focus .scene{padding:0;border:0}
body.focus h1{font-size:17px}
body.focus .nav{gap:3px}
body.focus #close-focus{display:flex}
#close-focus,.lens-wrap{display:none}
@media(orientation:portrait){
 body.focus .stage,body.focus header,body.focus .lens-wrap{width:min(100%,calc((100dvh - 116px) / 1.26))}
 body.focus .lens-wrap{display:block}
 body.focus #slider{touch-action:none}
 #lens{isolation:isolate;position:relative;width:100%;aspect-ratio:1.33;overflow:hidden;background:#0a1113;pointer-events:none}
 #lens::after{content:"";position:absolute;inset:0 auto 0 50%;width:2px;background:white;box-shadow:0 0 5px #0006}
 #lens img{display:block;width:300%;height:auto;position:absolute;left:50%;top:50%;transform:translate(var(--x,-50%),var(--y,-50%))}
 .left-crop{position:absolute;inset:0;clip-path:inset(0 50% 0 0)}
 .lens-wrap p{font-size:13px;line-height:1.35;padding:10px;color:var(--sub);text-align:center}
 .lens-wrap b{color:var(--accent)}
}
@media(max-width:980px){
 .help{display:none}
 header{gap:14px}
 .scene{padding-left:14px}
}
@media(max-width:720px){
 body{padding-inline:12px}
 header{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;padding:11px 0 13px}
 .scene{grid-column:1/-1;grid-row:2;border:0;padding:0;justify-content:space-between;gap:6px}
 .brand{gap:7px;font-size:15px}
 .brand svg{width:29px;height:29px}
 .brand small{font-size:10px}
 .nav{gap:4px}
 #catalog{padding:0 8px;min-width:100px;gap:7px;font-size:14px}
 .icon{width:40px}
 .tools{min-height:0;gap:5px;padding:12px 0;flex-wrap:wrap}
 .help{display:flex;font-size:12px;gap:4px;order:3;flex-basis:100%;margin-top:4px}
 .help svg{width:15px;height:15px}
 .right{gap:4px}
 #reference{padding:0 10px;gap:6px}
 #reference .wide{display:none}
 .modes{padding:2px}
 .modes button{min-height:36px;padding:0 10px}
 .modes button svg{display:none}
 .label{font-size:11px;padding:5px 7px;gap:5px;top:8px}
 #new-label{right:8px}
 #old-label{left:8px}
 .handle{width:38px;height:38px}
 .handle svg{width:23px;height:23px}
 .stage{border-radius:8px}
 .rail{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px 8px;align-items:start;padding-top:7px;overflow:visible}
 .rail .thumb .name{display:block}
 .rail-wrap{order:3}
 .rail .thumb .code{font-size:10px}
 .thumb img{border-radius:5px}
 .dialog-head{padding:10px 12px}
 h2{font-size:17px}
 #grid{padding:14px;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px 10px}
 .pair{grid-template-columns:1fr;gap:15px;padding:12px 12px 0}
 .pair img{height:auto;max-height:32svh}
 .note{padding:16px;font-size:14px}
 .pair+div{font-size:13px}
 body.focus header{display:flex;padding-block:4px;gap:4px}
 body.focus .weather,body.focus #catalog{display:none}
 body.focus h1{font-size:15px}
 footer{font-size:12px;flex-wrap:wrap}
}
@media(max-width:375px){
 .brand svg{display:none}
 .modes button{padding-inline:7px;font-size:12px}
 #reference{font-size:12px;padding:0 7px}
 #reference svg{display:none}
 #catalog{min-width:84px}
 #catalog svg{display:none}
}
@media(max-height:520px) and (orientation:landscape){
 header{min-height:52px;display:flex;padding-block:4px}
 header .brand,.help{display:none}
 .stage,body.focus .stage{width:min(100%,calc(200dvh - 112px));margin:auto}
 .scene{padding:0;border:none}
 h1{font-size:17px}
 .rail{display:flex;overflow-x:auto}
 .rail .thumb .name{display:none}
}
@media(prefers-reduced-motion:reduce){button:active{scale:none!important}}
</style>
</head>
<body>
<svg aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden">
 <symbol id="wave" viewBox="0 0 36 36">
  <path d="M2 18Q6 14 11 18T20 18T29 18Q32 20 34 18M2 24Q6 20 11 24T20 24T29 24Q32 26 34 24M2 30Q6 26 11 30T20 30T29 30Q32 32 34 30M9 12a9 9 0 0 1 18 0"/>
 </symbol>
 <symbol id="left" viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></symbol>
 <symbol id="right" viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></symbol>
 <symbol id="split" viewBox="0 0 24 24"><path d="M12 3v18m-4-13-4 4 4 4m8-8 4 4-4 4"/></symbol>
 <symbol id="drag" viewBox="0 0 24 24"><path d="m8 7-5 5 5 5m8-10 5 5-5 5"/></symbol>
 <symbol id="sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m7-1-2 2M22 12h-2m0 7-2-2m-6 5v-2m-7-1 2-2M2 12h2M5 5l2 2"/></symbol>
 <symbol id="rain" viewBox="0 0 24 24"><path d="M4 14a4 4 0 0 1 2-7 6 6 0 0 1 11 1 4 4 0 0 1 3 7M8 14l-1 3m6-3-2 6m7-6-1 3"/></symbol>
 <symbol id="grid-icon" viewBox="0 0 24 24"><path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z"/></symbol>
 <symbol id="photo-icon" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="9" r="1.5"/><path d="m3 18 5-5 3 3 5-5 5 5"/></symbol>
 <symbol id="expand-icon" viewBox="0 0 24 24"><path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/></symbol>
 <symbol id="close-icon" viewBox="0 0 24 24"><path d="m5 5 14 14M19 5 5 19"/></symbol>
 <symbol id="about-icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 16v-5m0-3v-.1"/></symbol>
</svg>
<main>
 <header>
  <div class="brand"><svg aria-hidden="true"><use href="#wave"/></svg><div>Шикмона<small>СВЕРКА · 0.9.4</small></div></div>
  <div class="scene" aria-live="polite" aria-atomic="true">
   <h1 id="title">Сравнение видов</h1>
   <span id="weather" class="weather"></span>
  </div>
  <nav class="nav" aria-label="Выбор вида">
   <button class="icon outline" id="prev" aria-label="Предыдущий вид" title="Предыдущий вид (←)"><svg aria-hidden="true"><use href="#left"/></svg></button>
   <button class="outline" id="catalog" title="Все виды" aria-haspopup="dialog"><svg aria-hidden="true"><use href="#grid-icon"/></svg><span><strong id="number">01</strong><i>/ 27</i></span></button>
   <button class="icon outline" id="next" aria-label="Следующий вид" title="Следующий вид (→)"><svg aria-hidden="true"><use href="#right"/></svg></button>
   <button class="icon outline" id="close-focus" aria-label="Вернуться в галерею" title="Вернуться в галерею (Esc)"><svg aria-hidden="true"><use href="#close-icon"/></svg></button>
  </nav>
 </header>
 <div class="stage" id="stage">
  <img id="later" alt="">
  <img id="earlier" alt="">
  <span class="label" id="old-label">Предыдущая</span>
  <span class="label" id="new-label">Новая</span>
  <input type="range" id="slider" min="0" max="100" step="1" value="50" aria-label="Доля предыдущей версии слева" aria-describedby="drag-note">
  <div class="divider" id="divider" aria-hidden="true"><span class="handle"><svg><use href="#drag"/></svg></span></div>
 </div>
 <div class="lens-wrap">
  <p><b>Лупа ×3</b> · Нажмите на нужную деталь в верхнем кадре</p>
  <div id="lens" aria-hidden="true">
   <img id="lens-new" alt="">
   <div class="left-crop"><img id="lens-old" alt=""></div>
   <span class="label" style="left:8px">Было</span>
   <span class="label" style="right:8px">Стало</span>
  </div>
 </div>
 <div class="tools">
  <div class="modes" role="group" aria-label="Что показать">
   <button id="old" aria-label="Только предыдущая версия">Было</button>
   <button id="both" aria-label="Обе версии поровну"><svg aria-hidden="true"><use href="#split"/></svg>Сравнить</button>
   <button id="new" aria-label="Только новая версия">Стало</button>
  </div>
  <div class="help" id="drag-note"><svg aria-hidden="true"><use href="#drag"/></svg>Потяните границу или нажмите на кадр</div>
  <div class="right">
   <button id="reference" aria-haspopup="dialog" aria-label="Сравнить с фотографией места" hidden><svg aria-hidden="true"><use href="#photo-icon"/></svg><span>Фото<span class="wide"> места</span></span></button>
   <button id="expand" class="icon outline" aria-label="Развернуть сравнение" title="Развернуть сравнение"><svg aria-hidden="true"><use href="#expand-icon"/></svg></button>
  </div>
 </div>
 <div class="rail-wrap"><nav id="rail" class="rail" aria-label="Миниатюры всех видов"></nav></div>
 <footer>
  <p id="detail"></p>
  <button id="explain" aria-haspopup="dialog"><svg aria-hidden="true"><use href="#about-icon"/></svg>Как сравнивать</button>
 </footer>
 <noscript>Чтобы сравнить кадры, откройте этот файл в браузере с включённым JavaScript.</noscript>
</main>
<dialog id="index" aria-labelledby="index-title">
 <div class="dialog-head"><h2 id="index-title">Все виды</h2><button class="icon outline" data-close aria-label="Закрыть выбор вида"><svg aria-hidden="true"><use href="#close-icon"/></svg></button></div>
 <div id="grid"></div>
</dialog>
<dialog id="photos" aria-labelledby="photos-title">
 <div class="dialog-head"><h2 id="photos-title">Сверка с фотографией</h2><button class="icon outline" data-close aria-label="Закрыть фотографию"><svg aria-hidden="true"><use href="#close-icon"/></svg></button></div>
 <div class="pair">
  <figure><figcaption id="photo-caption">Фотография места</figcaption><img id="real" alt=""></figure>
  <figure><figcaption>Новая версия</figcaption><img id="render" alt=""></figure>
 </div>
 <div class="note"><p id="photo-note"></p><p>Точка съёмки, объектив и освещение могут отличаться. Снимок показан целиком.</p></div>
</dialog>
<dialog id="info" aria-labelledby="info-title">
 <div class="dialog-head"><h2 id="info-title">Как сравнивать</h2><button class="icon outline" data-close aria-label="Закрыть справку"><svg aria-hidden="true"><use href="#close-icon"/></svg></button></div>
 <div class="note">
  <p><strong>Слева предыдущая версия, справа новая.</strong> Перетащите границу или коснитесь кадра. Кнопки «Было» и «Стало» показывают весь кадр. «Сравнить» возвращает границу в центр.</p>
  <p>Стрелки ← и → переключают виды. Если выбрана граница, стрелки перемещают её. Нажмите Tab, чтобы перейти к следующей кнопке.</p>
  <p>Здесь 19 дневных видов и ещё 8 тех же ракурсов в дождь. Для обеих версий заданы одинаковые точки и направления взгляда. Высота глаз следует за рельефом. Если препятствие сместило камеру на плане, под кадром указано расстояние. Вертикальный угол обзора составляет 55°.</p>
  <p>Если есть близкая по ракурсу фотография, нажмите «Фото места». В галерее использованы шесть снимков из одобренной подборки Шикмоны.</p>
  <p>Автомобили адаптированы для сцены из Edinburgh Through the Lens, w1379, github.com/w1379/Edinburgh-Through-the-Lens. Упрощена геометрия, изменены материалы и номера. CC BY 4.0, creativecommons.org/licenses/by/4.0/.</p>
  <p>Фрагменты наземных покрытий адаптированы из Haifa Oceanographic Institute air dec 2021, Элдар Эльдади, Wikimedia Commons. CC BY-SA 4.0, creativecommons.org/licenses/by-sa/4.0/. Данные карты © OpenStreetMap contributors, ODbL 1.0.</p>
  <div class="stats" id="stats"></div>
 </div>
</dialog>
@@BLOBS@@
<script>
'use strict';
const views = @@MANIFEST@@;
const byId = id => document.getElementById(id);
const rail = byId('rail'), grid = byId('grid'), stage = byId('stage');
const slider = byId('slider'), marker = byId('divider');
const reference = byId('reference'), catalog = byId('catalog');
const number = n => String(n + 1).padStart(2, '0');
const weather = view => view.rain ? 'Дождь' : 'День';
const describe = view => view.title + ' · ' + weather(view).toLowerCase();
const photoURL = key => 'data:image/jpeg;base64,' + byId('image-' + key).textContent;
const icon = id => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
const pos = coordinates => coordinates.map(v => v.toFixed(2).replace('.', ',')).join(' / ');
const mobile = matchMedia('(max-width:720px) and (orientation:portrait)');
const dialogs = Array.from(document.querySelectorAll('dialog'));
let current = -1, pointer = null;
let beforeFocus = 0, centreY = 0.5;
const portrait = matchMedia('(orientation:portrait)');
function setLensPosition() {
  if (!portrait.matches || !document.body.classList.contains('focus')) return;
  const lens = byId('lens');
  const halfHeight = lens.clientHeight / (6 * lens.clientWidth * selected().height / selected().width);
  const x = Math.min(5 / 6, Math.max(1 / 6, slider.valueAsNumber / 100));
  const y = Math.min(1 - halfHeight, Math.max(halfHeight, centreY));
  lens.style.setProperty('--x', (-100 * x) + '%');
  lens.style.setProperty('--y', (-100 * y) + '%');
}
function loadLens() {
  if (portrait.matches && document.body.classList.contains('focus')) {
    byId('lens-new').src = byId('later').src;
    byId('lens-old').src = byId('earlier').src;
    setLensPosition();
  } else {
    byId('lens-new').removeAttribute('src');
    byId('lens-old').removeAttribute('src');
  }
}
const selected = () => views[current];

function updateSplit(value) {
  slider.value = String(Math.max(0, Math.min(100, Math.round(value))));
  const pct = slider.valueAsNumber;
  stage.style.setProperty('--split', pct + '%');
  byId('old-label').hidden = pct < 1;
  byId('new-label').hidden = pct > 99;
  marker.hidden = pct === 0 || pct === 100;
  byId('old').setAttribute('aria-pressed', pct === 100);
  byId('new').setAttribute('aria-pressed', pct === 0);
  byId('both').setAttribute('aria-pressed', pct > 0 && pct < 100);
  setLensPosition();
  slider.setAttribute('aria-valuetext', 'Предыдущая версия ' + pct + ' %, новая ' + (100 - pct) + ' %');
}

function drag(event) {
  const rect = stage.getBoundingClientRect();
  centreY = (event.clientY - rect.top) / rect.height;
  updateSplit(100 * (event.clientX - rect.left) / rect.width);
}
slider.addEventListener('pointerdown', event => {
  if (event.button !== 0 || !event.isPrimary || pointer !== null) return;
  event.preventDefault();
  pointer = event.pointerId;
  slider.setPointerCapture(pointer);
  drag(event);
});
slider.addEventListener('pointermove', event => {
  if (pointer === event.pointerId) drag(event);
});
slider.addEventListener('lostpointercapture', event => {
  if (event.pointerId === pointer) pointer = null;
});
slider.addEventListener('input', () => updateSplit(slider.valueAsNumber));
for (const [id, value] of [['old', 100], ['both', 50], ['new', 0]]) {
  byId(id).addEventListener('click', () => updateSplit(value));
}

function trackSelection() {
  const active = rail.querySelector('[aria-current=true]');
  if (!active || rail.scrollWidth <= rail.clientWidth) return;
  rail.scrollLeft = active.offsetLeft + active.offsetWidth / 2 - rail.clientWidth / 2;
}

function select(index, scroll = false) {
  current = (index + views.length) % views.length;
  const v = selected();
  const name = describe(v);
  byId('title').textContent = v.title;
  byId('number').textContent = number(current);
  catalog.setAttribute('aria-label', 'Все виды. Выбран ' + (current + 1) + ' из ' + views.length);
  byId('weather').innerHTML = icon(v.rain ? 'rain' : 'sun') + weather(v);
  byId('weather').classList.toggle('rain', v.rain);
  byId('detail').textContent = v.detail;
  reference.hidden = !v.ref;
  stage.style.aspectRatio = v.width + ' / ' + v.height;
  stage.dataset.view = v.id;
  byId('later').src = photoURL(v.id + '-new');
  byId('earlier').src = photoURL(v.id + '-old');
  byId('later').alt = name + ', новая версия';
  byId('earlier').alt = name + ', предыдущая версия';
  loadLens();
  document.title = number(current) + ' · ' + name + ' — Шикмона';
  for (const thumb of document.querySelectorAll('.thumb')) {
    const active = Number(thumb.dataset.index) === current;
    thumb.setAttribute('aria-current', active);
    thumb.tabIndex = active || grid.contains(thumb) ? 0 : -1;
  }
  trackSelection();
  if (scroll && mobile.matches && window.scrollY > 0) window.scrollTo(0, 0);
  try { history.replaceState(null, '', '#' + v.id); } catch (_) { /* Local viewer without History API. */ }
}

function thumbnail(view, index, inDialog) {
  const btn = document.createElement('button');
  btn.className = 'thumb';
  btn.dataset.index = index;
  btn.setAttribute('aria-label', number(index) + '. ' + describe(view));
  btn.title = describe(view) + (view.ref ? ' · есть фото места' : '');
  const image = new Image();
  image.alt = '';
  image.src = photoURL(view.id + '-thumb');
  const code = document.createElement('span');
  code.className = 'code';
  code.innerHTML = number(index) + (view.rain ? icon('rain') : '');
  const label = document.createElement('span');
  label.className = 'name';
  label.textContent = view.title;
  btn.append(image, code, label);
  if (view.ref && !inDialog) {
    const hint = document.createElement('span');
    hint.className = 'has-photo';
    hint.innerHTML = icon('photo-icon');
    btn.append(hint);
  }
  btn.onclick = () => {
    if (inDialog) byId('index').close();
    select(index, true);
  };
  // The dialog uses ordinary tab order, the filmstrip uses a roving tab stop.
  return btn;
}

for (const [i, v] of views.entries()) {
  rail.append(thumbnail(v, i, false));
  if (i === 0 || views[i - 1].rain !== v.rain) {
    const heading = document.createElement('h3');
    heading.textContent = v.rain ? 'Под дождём' : 'Дневной свет';
    grid.append(heading);
  }
  grid.append(thumbnail(v, i, true));
}
rail.addEventListener('wheel', e => {
  if (rail.scrollWidth <= rail.clientWidth || Math.abs(e.deltaX) >= Math.abs(e.deltaY) || e.ctrlKey) return;
  const before = rail.scrollLeft;
  rail.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 22 : 1);
  if (rail.scrollLeft !== before) e.preventDefault();
}, {passive:false});

byId('prev').onclick = () => select(current - 1);
byId('next').onclick = () => select(current + 1);
catalog.onclick = () => {
  const index = byId('index');
  index.showModal();
  const active = grid.querySelector('[aria-current=true]');
  active.focus({preventScroll:true});
  active.scrollIntoView({block:'center'});
};

reference.onclick = () => {
  const v = selected();
  if (!v.ref) return;
  byId('photos-title').textContent = describe(v);
  byId('photo-caption').textContent = 'Фотография места · ' + v.ref.number;
  byId('real').alt = 'Фотография места. ' + v.ref.note;
  byId('real').src = photoURL(v.ref.id);
  byId('render').src = byId('later').src;
  byId('render').alt = byId('later').alt;
  byId('photo-note').textContent = v.ref.note;
  byId('photos').showModal();
};
byId('photos').addEventListener('close', () => {
  byId('real').removeAttribute('src');
  byId('render').removeAttribute('src');
});
byId('explain').onclick = () => {
  const v = selected();
  const rows = [['Камера в метрах', 'X / Y / Z'], ['Предыдущая версия', pos(v.old)], ['Новая версия', pos(v.new)]];
  byId('stats').replaceChildren(...rows.flatMap(([label, value]) => {
    const tag = document.createElement('span'), data = document.createElement('b');
    tag.textContent = label;
    data.textContent = value;
    return [tag, data];
  }));
  byId('info').showModal();
};
for (const dialog of dialogs) {
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
  });
}

const focusMode = () => document.body.classList.contains('focus');
function closeFocus() {
  if (!focusMode()) return;
  document.body.classList.remove('focus');
  loadLens();
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  byId('expand').focus({preventScroll:true});
  trackSelection();
  window.scrollTo(0, beforeFocus);
}
byId('expand').onclick = () => {
  beforeFocus = window.scrollY;
  document.body.classList.add('focus');
  centreY = .5;
  loadLens();
  byId('close-focus').focus({preventScroll:true});
  window.scrollTo(0, 0);
  if (document.fullscreenEnabled) document.documentElement.requestFullscreen().catch(() => {});
};
byId('close-focus').onclick = closeFocus;
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement) closeFocus();
});
document.addEventListener('keydown', event => {
  if (event.altKey || event.metaKey || event.ctrlKey) return;
  if (dialogs.some(dialog => dialog.open)) return;
  if (event.key === 'Escape' && focusMode()) { closeFocus(); return; }
  if (event.target === slider) return;
  const offset = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
  if (!offset) return;
  event.preventDefault();
  const atThumb = rail.contains(document.activeElement);
  select(current + offset, true);
  if (atThumb) rail.querySelector('[aria-current=true]').focus({preventScroll:true});
});
grid.addEventListener('keydown', event => {
  const btn = event.target.closest('.thumb');
  if (!btn) return;
  const arrow = event.key;
  const horizontal = arrow === 'ArrowRight' ? 1 : arrow === 'ArrowLeft' ? -1 : 0;
  const vertical = arrow === 'ArrowDown' ? 1 : arrow === 'ArrowUp' ? -1 : 0;
  if (!horizontal && !vertical) return;
  event.preventDefault();
  let target;
  if (horizontal) target = grid.querySelector('[data-index="' + (Number(btn.dataset.index) + horizontal) + '"]');
  if (vertical) {
    const candidates = [...grid.querySelectorAll('.thumb')].filter(el => (el.offsetTop - btn.offsetTop) * vertical > 0);
    const score = el => Math.abs(el.offsetTop - btn.offsetTop) * 100 + Math.abs(el.offsetLeft - btn.offsetLeft);
    target = candidates.sort((a, b) => score(a) - score(b))[0];
  }
  if (target) {
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'center'});
  }
});
window.addEventListener('resize', () => { trackSelection(); loadLens(); });
updateSplit(50);
select(Math.max(0, views.findIndex(v => v.id === location.hash.slice(1))));
</script>
</body>
</html>
"""

if __name__ == '__main__':
    main()
