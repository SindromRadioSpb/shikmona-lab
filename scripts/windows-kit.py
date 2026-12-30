"""Carry a verified Windows kit to the current version: python scripts/windows-kit.py PREVIOUS.zip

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
out=root/'release'/version
out.mkdir(parents=True,exist_ok=True)
target=out/f'Metrology-Lab-{version}-Windows-x64.zip'
tag=version.replace('.','')
fresh={'build/lab/'+p.relative_to(root/'build/lab').as_posix():p for p in (root/'build/lab').rglob('*') if p.is_file()}
fresh['lab/server.mjs']=root/'lab/server.mjs'
fresh['licenses/Harbor-3D.md']=root/'lab/tide/harbor/CREDITS.md'
fresh[f'licenses/WORLD-{tag}-RU.md']=root/f'docs/WORLD-{tag}-RU.md'
fresh[f'licenses/world-{tag}-before-after.jpg']=root/f'docs/world-{tag}-before-after.jpg'
packed={'.mp4','.mp3','.jpg','.png','.webp','.woff2','.glb','.pdf'}
sha=lambda b:hashlib.sha256(b).hexdigest()
hashes={}
temp=target.with_suffix('.zip.partial')
with ZipFile(sys.argv[1]) as old,ZipFile(temp,'w',ZIP_DEFLATED,compresslevel=4) as new:
    before=json.loads(old.read('manifest.json'))
    def put(name,data):
        hashes[name]=sha(data)
        new.writestr(name,data,compress_type=ZIP_STORED if Path(name).suffix in packed else ZIP_DEFLATED)
    for name,digest in before['files'].items():
        if name in fresh or name.startswith('build/lab/'):continue
        data=old.read(name)
        assert sha(data)==digest,name
        put(name,data)
    for name,file in sorted(fresh.items()):put(name,file.read_bytes())
    info=dict(version=version,kit=before['kit'],runtime=before['runtime'],carriedFrom=before['version'],files=hashes)
    new.writestr('manifest.json',json.dumps(info,ensure_ascii=False,indent=2))
with TemporaryDirectory(prefix='Проверка комплекта ',dir=root/'build') as dest:
    with ZipFile(temp) as z:z.extractall(dest)
    for name,digest in hashes.items():assert sha((Path(dest)/name).read_bytes())==digest,name
    subprocess.run([Path(dest)/'runtime/node.exe','lab/server.mjs','--verify'],check=True,cwd=dest,timeout=15)
temp.replace(target)
print(target.name,len(hashes),'files',target.stat().st_size,'bytes')
