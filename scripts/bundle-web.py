"""Package the browser site with its guide, rendered examples and asset notices."""
from pathlib import Path
from tempfile import TemporaryDirectory
from shutil import copy2, copytree
from argparse import ArgumentParser
import tarfile

parser = ArgumentParser()
parser.add_argument('media', type=Path, help='Folder containing reef.jpg, bench.jpg, passage.jpg, tour.mp4 and guide.pdf')
parser.add_argument('output', type=Path)
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
args.output.parent.mkdir(parents=True, exist_ok=True)
with TemporaryDirectory() as temp:
    site = Path(temp) / 'site'
    copytree(root / 'build/lab', site)
    (site / 'media').mkdir()
    for name in ('reef.jpg','bench.jpg','passage.jpg','tour.mp4','guide.pdf','teacher-worksheet-ru.pdf','teacher-guide-en.pdf','teacher-worksheet-en.pdf','teacher-guide-he.pdf','teacher-worksheet-he.pdf'):
        copy2(args.media / name, site / 'media' / name)
    credits = site / 'credits'
    credits.mkdir()
    for name in ('CREDITS.md','campus-source.md','landscapeSources.md','shore-credits.md','field-sources.md','facadeStudySources.md','yardSurveySources.md','yardSurveyTransit.json','cycleRoute.json','geography.json','landscapeCity.json','landscapePlants.json'):
        copy2(root / 'lab/tide/harbor' / name, credits / name)
    for name in ('WORLD-VEHICLES-RU.md','WORLD-FABRIC-RU.md','WORLD-TERRAIN-RU.md','WORLD-NATURE-RU.md','WORLD-RIDGE-RU.md','WORLD-GARDEN-RU.md','WORLD-BEACH-RU.md'):
        copy2(root / 'docs' / name, credits / name)
    for name in ['PHOTOREAL-INSTITUTE-RU','PHOTOREAL-SHORE-RU','PHOTOREAL-LAND-RU','PHOTOREAL-LIGHT-RU','WORLD-0140-RU','WORLD-0150-RU','SHORE-LIFE','ROCK-POOL','COAST-CYCLE','INSTITUTE-EXTERIOR','LIVING-COAST','WORLD-LIVING-RU','COASTAL-LAUNCH','TRAIN-MODEL',
                 'SHORE-DETAIL','TEL-SHIKMONA','CARMEL-HOMES','FIELD-OBSERVER',
                 'ROAD-TRAFFIC','SEA-DAFFODIL','SHOREBIRDS','SOUTH-SWASH','ANCHORAGE']:
        copy2(root/'docs'/(name+'.md'),credits/(name+'.md'))
    (credits/'CREDITS.md').write_text((credits/'CREDITS.md').read_text('utf8').replace('../../../docs/',''), encoding='utf8')
    study=credits/'INSTITUTE-EXTERIOR.md'
    study.write_text(study.read_text('utf8').replace('../lab/tide/harbor/',''), encoding='utf8')
    copy2(root/'docs/world-living-results.json', credits/'world-living-results.json')
    for name in ['world-process-results.json','world-nature-results.json']:
        copy2(root / 'docs' / name, credits / name)
    copytree(root / 'docs' / 'review-rc4', credits / 'review-rc4')
    copy2(root / 'lab/credits.txt', credits / 'Studio-Small-08.txt')
    for name in ('three','katex','@fontsource-variable/manrope','@fontsource/ibm-plex-mono'):
        destination = credits / name / 'LICENSE'
        destination.parent.mkdir(parents=True, exist_ok=True)
        copy2(root / 'node_modules' / name / 'LICENSE', destination)
    with tarfile.open(args.output, 'w:gz', compresslevel=6) as archive:
        for f in sorted(site.rglob('*')):
            if f.is_file():
                archive.add(f, arcname=f.relative_to(site).as_posix())
