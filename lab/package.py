"""Make a portable classroom kit and verify its contents using the bundled runtime."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from tempfile import TemporaryDirectory
import shutil, json, subprocess, hashlib, sys
root=Path(__file__).resolve().parents[1]
lab=root/'lab'
version=json.loads((root/'package.json').read_text('utf-8'))['version']
out=root/'release'/version/('rc4' if '--rc4' in sys.argv else 'rc3' if '--rc3' in sys.argv else '.')
out.mkdir(parents=True,exist_ok=True)
node=Path(shutil.which('node.exe'))
assert subprocess.check_output([node,'-p','process.arch'],text=True).strip()=='x64'
runtime=subprocess.check_output([node,'--version'],text=True).strip()

def sha(f):
    with f.open('rb') as s:
        return hashlib.file_digest(s,'sha256').hexdigest()

def add_tree(files,folder,endings):
    for file in sorted((root/folder).rglob('*')):
        if file.is_file() and file.suffix.lower() in endings:
            files[file.relative_to(root).as_posix()]=file

def package(source):
    kind='Source' if source else 'Windows-x64'
    zipname=f'Metrology-Lab-{version}-{kind}.zip'
    tmp=out/(zipname+'.partial')
    if source:
        files={n:root/n for n in ('README.md','RELEASE.md','package.json','package-lock.json','index.html','tsconfig.json','lesson/plate.json','Запустить лабораторию.cmd')}
        add_tree(files,'lab',{'.ts','.mjs','.md','.cmd','.json','.html','.css','.txt','.glb','.blend','.hdr','.jpg','.png','.webp','.mp3','.mp4','.py','.tsv'})
        for script in ['harbor_materials.py','harbor_scans.py','harbor_satellite.py','harbor_geography.py','harbor_foliage.py','coastal_export.py','facade_occlusion.py','reef_mask.py','daylight_sky.py','shore_shelf.py','landscape_survey.py','landscape_tree.py','landscape_photos.py','landscape_brush.py','landscape_strand.py','photo_geometry.py','worn_stones.py','field_undercroft.py','selected_clouds.py','selected_refs.py','shore_selection.py','yard_selection.py','yard_coast.py']:
            path='concepts/environment/pilot/'+script
            files[path]=root/path
        for ref in ['Or-Bialik-2025.jpg','Eldar-Eldadi-2021.jpg','index.html']:
            path='concepts/environment/sea/references/'+ref
            files[path]=root/path
        add_tree(files,'authoring',{'.blend'})
        add_tree(files,'docs',{'.md','.png','.webp','.json'})

        add_tree(files,'app',{'.ts','.css'})
        add_tree(files,'scripts',{'.mjs','.py'})
        for name in ['CURRICULUM-AUDIT-RU.md','TEACHER-RUBRIC.md']:
            files['docs/'+name]=root/'docs'/name
        for f in (root/'tests').glob('*.test.ts'):
            files['tests/'+f.name]=f
    else:
        files={'lab/server.mjs':lab/'server.mjs','Запустить лабораторию.cmd':root/'Запустить лабораторию.cmd','Start.cmd':root/'Запустить лабораторию.cmd',
               'runtime/node.exe':node,'runtime/LICENSE':node.with_name('LICENSE'),
               'Начните здесь.txt':lab/'start.txt','Преподавателю.pdf':root/'build/teacher/guide.ru.pdf','Ракурсы.html':root/'build/cinema/Ракурсы.html',
               'Обход института.mp4':root/'concepts/environment/pilot/Обход института.mp4',
               'Демонстрация.mp4':root/'build/lab-preview.mp4','Демонстрация.ru.vtt':root/'build/lab-preview.ru.vtt'}
        for kind in ('guide','worksheet'):
            for lang in ('ru','en','he'):
                if kind=='guide' and lang=='ru':
                    continue # Russian guide retains the legacy root filename.
                files[f'teacher-{kind}-{lang}.pdf']=root/'build'/'teacher'/f'{kind}.{lang}.pdf'
        add_tree(files,'build/lab',{'.html','.js','.css','.jpg','.png','.webp','.mp3','.mp4','.glb','.hdr','.woff','.woff2','.ttf','.svg'})
        assert len(list(p for p in (root/'build/lab').rglob('*') if p.is_file()))==len([k for k in files if k.startswith('build/lab/')])
        for key in ['three','katex','@fontsource-variable/manrope','@fontsource/ibm-plex-mono']:
            files['licenses/'+key+'/LICENSE']=root/'node_modules'/key/'LICENSE'
    files['licenses/world-0100-results.json']=root/'docs/world-0100-results.json'
    files['licenses/world-0100-map.png']=root/'docs/world-0100-map.png'
    files['licenses/world-099-results.json']=root/'docs/world-099-results.json'
    files['licenses/world-098-results.json']=root/'docs/world-098-results.json'
    files['licenses/world-099-map.png']=root/'docs/world-099-map.png'
    files['licenses/meshoptimizer/LICENSE.md']=root/'node_modules/meshoptimizer/LICENSE.md'
    for name in ['WORLD-098-RU.md','ARCH-098.md','LIGHT-098.md','COAST-098.md','WORLD-099-RU.md','ARCH-099.md','LIGHT-099.md','COAST-099.md','WORLD-0100-RU.md','SEA-0100.md','GLAZING-0100.md','DISTANCE-0100.md']:
        files['licenses/'+name]=root/'docs'/name
    for name in ['campus-source.md','landscapeSources.md','shore-credits.md','facadeStudySources.md','yardSurveySources.md','field-sources.md']:
        files['licenses/'+name]=lab/'tide/harbor'/name
    for name in ['landscapeCity.json','landscapePlants.json','yardSurveyTransit.json']:
        files['licenses/OSM/'+name]=lab/'tide/harbor'/name
    for name in ['WORLD-VEHICLES-RU.md','WORLD-FABRIC-RU.md','WORLD-TERRAIN-RU.md','WORLD-NATURE-RU.md','WORLD-RIDGE-RU.md','WORLD-GARDEN-RU.md','WORLD-BEACH-RU.md']:
        files['licenses/'+name]=root/'docs'/name
    for name in ['world-process-results.json','world-nature-results.json']:
        files['licenses/'+name]=root/'docs'/name
    for photo in (root/'docs'/'review-rc4').glob('*.webp'):
        files['licenses/review-rc4/'+photo.name]=photo
    files['Фотосверка.html']=out/'Фотосверка.html'
    if not source:
        for subject in ['Carmel','Light','Quay']:
            name='Compare-'+subject+'.jpg'
            files['Сравнения/'+name]=out/name
        files['План прогулки.png']=root/'docs/world-0100-map.png'
        if (out/'walkthrough.mp4').exists():
            files[f'Прогулка {version}.mp4']=out/'walkthrough.mp4'
    files['licenses/Harbor-3D.md']=lab/'tide/harbor/CREDITS.md'
    files['licenses/OSM/shikmona-geography.json']=lab/'tide/harbor/geography.json'
    files['licenses/Studio-Small-08.txt']=lab/'credits.txt'
    info=dict(version=version,kit=kind,runtime=runtime,files={k:sha(p) for k,p in files.items()})
    with ZipFile(tmp,'w',ZIP_DEFLATED,compresslevel=4) as z:
        for path,f in files.items():
            z.write(f,path)
        z.writestr('manifest.json',json.dumps(info,ensure_ascii=False,indent=2))
    with TemporaryDirectory(prefix='Проверка комплекта ',dir=root/'build') as dest:
        temp=Path(dest)
        with ZipFile(tmp) as z:
            z.extractall(temp)
        for name,h in info['files'].items():
            assert sha(temp/name)==h,name
        if not source:
            subprocess.run([temp/'runtime/node.exe','lab/server.mjs','--verify'],check=True,cwd=temp,timeout=15)
    tmp.replace(out/zipname)
    print(zipname,len(files),'files',(out/zipname).stat().st_size,'bytes')
    return out/zipname

if __name__=='__main__':
    archives=[package(False)]
    if '--windows-only' not in sys.argv:
        archives.append(package(True))
    gallery=out/f'Metrology-Lab-{version}-Gallery.zip'
    if gallery.exists():
        archives.append(gallery)
    (out/'SHA256.txt').write_text(''.join(sha(z)+'  '+z.name+'\n' for z in archives),encoding='ascii')
