"""Carry a verified Windows kit to the current version.
Usage: python scripts/windows-kit.py PREVIOUS.zip [--coast-preview | --reef-preview]

The optional preview keeps its own directory, launcher, credits and media.

Everything outside the site (runtime, teacher PDFs, earlier films and photo
comparisons) is taken unchanged from the previous kit and checked against its
manifest. The site, the server and the documents of this version are new.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED
import hashlib, json, subprocess, sys

root=Path(__file__).resolve().parents[1]
version=json.loads((root/'package.json').read_text('utf8'))['version']
preview='--reef-preview' in sys.argv or '--coast-preview' in sys.argv
reef='--reef-preview' in sys.argv or version=='0.13.0' and not preview
out=root/'release'/('tide-0130' if reef and preview else 'living-2027-01-01' if preview else version)
out.mkdir(parents=True,exist_ok=True)
target=out/('Shikmona-Reef-Preview-Windows-x64.zip' if reef and preview else 'Shikmona-Coast-Preview-Windows-x64.zip' if preview else f'Metrology-Lab-{version}-Windows-x64.zip')
tag=version.replace('.','')
fresh={'build/lab/'+p.relative_to(root/'build/lab').as_posix():p for p in (root/'build/lab').rglob('*') if p.is_file()}
fresh['lab/server.mjs']=root/'lab/server.mjs'
fresh['licenses/Harbor-3D.md']=root/'lab/tide/harbor/CREDITS.md'
for file in (root/f'docs/WORLD-{tag}-RU.md', root/f'docs/world-{tag}-before-after.jpg'):
    if file.is_file():
        fresh['licenses/'+file.name]=file
if reef or preview or version=='0.12.0':
    # Keep a self-contained, distinctly labelled local build. Never replace
    # the archived release or drop the older films and teacher's material.
    for name in ['LIVING-COAST','WORLD-LIVING-RU','COASTAL-LAUNCH','TRAIN-MODEL',
                 'SHORE-DETAIL','TEL-SHIKMONA','CARMEL-HOMES','FIELD-OBSERVER',
                 'ROAD-TRAFFIC','SEA-DAFFODIL','SHOREBIRDS','SOUTH-SWASH','ANCHORAGE']:
        fresh[f'licenses/{name}.md']=root/f'docs/{name}.md'
    fresh['Start Coast.cmd']=root/'Start Coast.cmd'
    fresh['Сравнение.html']=out/'Сравнение.html'
    fresh['Начните здесь.txt']=root/'lab/start-coast.txt'
    fresh['Shikmona.mp4']=out/'Shikmona.mp4'
    fresh['licenses/world-living-results.json']=root/'docs/world-living-results.json'
if reef:
    fresh['Start Reef.cmd']=root/'Start Reef.cmd'
    pictures=sorted((out/'4K').glob('*.jpg'))
    assert len(pictures)==10
    for photo in pictures:
        fresh['4K/'+photo.name]=photo
    fresh['Начните здесь.txt']=root/'lab/start-reef.txt'
    for name in ['SHORE-LIFE','ROCK-POOL','COAST-CYCLE','INSTITUTE-EXTERIOR','WORLD-FABRIC-RU']:
        fresh[f'licenses/{name}.md']=root/f'docs/{name}.md'
    for name in ['cycleRoute.json','field-sources.md','facadeStudySources.md']:
        fresh[f'licenses/{name}']=root/f'lab/tide/harbor/{name}'
stage={'0.14.0':'0.13.0','0.15.0':'0.14.0'}.get(version)
if stage:
    # New site, film and comparison. The teaching media stay as they are; the
    # pictures, film and gallery of the previous release move to the archive.
    for name in ['PHOTOREAL-INSTITUTE-RU','PHOTOREAL-SHORE-RU','PHOTOREAL-LAND-RU','PHOTOREAL-LIGHT-RU','WORLD-0140-RU',f'WORLD-{tag}-RU','SHORE-LIFE','INSTITUTE-EXTERIOR']:
        fresh[f'licenses/{name}.md']=root/f'docs/{name}.md'
    fresh['licenses/facadeStudySources.md']=root/'lab/tide/harbor/facadeStudySources.md'
    fresh['Start Reef.cmd']=root/'Start Reef.cmd'
    fresh['Начните здесь.txt']=root/'lab/start-reef.txt'
    fresh['Shikmona.mp4']=out/'Shikmona.mp4'
    fresh['Сравнение.html']=out/'Сравнение.html'
packed={'.mp4','.mp3','.jpg','.png','.webp','.woff2','.glb','.pdf'}
sha=lambda b:hashlib.sha256(b).hexdigest()
hashes={}
temp=target.with_suffix('.zip.partial')
with ZipFile(sys.argv[1]) as old,ZipFile(temp,'w',ZIP_DEFLATED,compresslevel=4) as new:
    before=json.loads(old.read('manifest.json'))
    assert target.resolve()!=Path(sys.argv[1]).resolve()
    if reef:
        assert before['version']=='0.12.0'
    elif version=='0.12.0':
        assert before['version']=='0.11.0'
    elif stage:
        assert before['version']==stage

    def put(name,data):
        hashes[name]=sha(data)
        new.writestr(name,data,compress_type=ZIP_STORED if Path(name).suffix in packed else ZIP_DEFLATED)
    if reef:
        # Preserve both links between the old gallery and its own film.
        for name in ['Shikmona.mp4','Сравнение.html','Начните здесь.txt']:
            data=old.read(name)
            assert sha(data)==before['files'][name]
            put('archive/0.12.0/'+name,data)
    if stage:
        for name,digest in before['files'].items():
            if name in ('Shikmona.mp4','Сравнение.html','Начните здесь.txt') or name.startswith('4K/'):
                data=old.read(name);assert sha(data)==digest
                put(f'archive/{stage}/'+name,data)
    for name,digest in before['files'].items():
        if stage and name.startswith('4K/'):continue
        if name in fresh or name.startswith('build/lab/'):continue
        data=old.read(name)
        assert sha(data)==digest,name
        put(name,data)
    for name,file in sorted(fresh.items()):
        data=file.read_bytes()
        if name=='licenses/Harbor-3D.md':
            data=data.replace(b'../../../docs/',b'')
        if (reef or stage) and name=='licenses/INSTITUTE-EXTERIOR.md':
            data=data.replace(b'../lab/tide/harbor/',b'')
        put(name,data)
    info=dict(version=version,kit=before['kit'],runtime=before['runtime'],carriedFrom=before['version'],files=hashes)
    if reef and preview:
        info['version']='0.13.0-preview'
        info['edition']='Shikmona / reef and sails / local preview'
    elif preview:
        info['edition']='Living coast / local preview'
    new.writestr('manifest.json',json.dumps(info,ensure_ascii=False,indent=2))
with TemporaryDirectory(prefix='Проверка комплекта ',dir=root/'build') as dest:
    with ZipFile(temp) as z:z.extractall(dest)
    for name,digest in hashes.items():assert sha((Path(dest)/name).read_bytes())==digest,name
    subprocess.run([Path(dest)/'runtime/node.exe','lab/server.mjs','--verify'],check=True,cwd=dest,timeout=15)
temp.replace(target)
print(target.name,len(hashes),'files',target.stat().st_size,'bytes')
