"""Produce a local Windows classroom kit and the complete editable teacher kit."""
import json, shutil, hashlib, subprocess, re
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from datetime import datetime

root=Path(__file__).resolve().parents[1]
build=root/'build'
version=json.loads((root/'package.json').read_text('utf-8'))['version']
out=root/'release'/version
out.mkdir(parents=True,exist_ok=True)
node=Path(shutil.which('node.exe'))
nodeversion=subprocess.check_output([node,'--version'],text=True).strip()
def sha(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()
def files(folder):
    return [f for f in (root/folder).rglob('*') if f.is_file() and f.suffix not in ('.blend1','.pyc') and '__pycache__' not in f.parts]
def kit(name,teacher):
    target=out/f'Position-{version}-{name}.zip'
    tmp=target.with_suffix('.tmp.zip')
    members={p.relative_to(root).as_posix():p for p in files('build/site')}
    members['runtime/node.exe']=node
    members['runtime/LICENSE']=node.with_name('LICENSE')
    members['Запустить урок.cmd']=root/'Запустить урок.cmd'
    members['render/serve.mjs']=root/'render/serve.mjs'
    members['Начните здесь.txt']=root/'lesson'/'start.txt'
    for dep in ['three','katex','@fontsource-variable/manrope','@fontsource/ibm-plex-mono']:
        members['licenses/'+dep+'/LICENSE']=root/'node_modules'/dep/'LICENSE'
    if teacher:
        for folder in ['app','lesson','tests','render','checks']:
            for p in files(folder):members[p.relative_to(root).as_posix()]=p
        for n in ['index.html','package.json','package-lock.json','tsconfig.json','README.md','build/position-4k.mp4','build/position-ru.vtt','build/report.pdf','build/guided-report.pdf','build/partial.pdf','build/pilot.mp4','build/studio.mp4','build/probe-4k.mp4','build/lesson-4k.mp4','build/teacher.pdf']:
            members[n]=root/n
        for doc in next(root.glob('0.*')).glob('*.md'):members[doc.relative_to(root).as_posix()]=doc
    info=dict(version=version,edition=name,runtime=nodeversion,created=datetime.now().astimezone().isoformat(),files={path:sha(file) for path,file in members.items()})
    with ZipFile(tmp,'w',ZIP_DEFLATED,compresslevel=3) as archive:
        for path,file in members.items():archive.write(file,path)
        archive.writestr('manifest.json',json.dumps(info,indent=2,ensure_ascii=False))
    with ZipFile(tmp) as archive:
        assert archive.testzip() is None
        for asset in re.findall(r'"(/assets/[^"]+)"',archive.read('build/site/index.html').decode()):
            assert 'build/site'+asset in members
    tmp.replace(target)
    print(target.name,len(members),'files',target.stat().st_size,'bytes')
    return target
zips=[kit('Student-Windows-x64',False),kit('Teacher-Windows-x64',True)]
(out/'SHA256.txt').write_text(''.join(sha(z)+'  '+z.name+'\n' for z in zips),encoding='ascii')
