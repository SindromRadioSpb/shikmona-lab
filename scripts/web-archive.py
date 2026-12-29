"""Package the built site and carry the previous release's teaching media intact."""
from pathlib import Path, PurePosixPath
import hashlib, json, sys, tarfile

root=Path(__file__).resolve().parents[1]
site=root/'build'/'lab'
version=json.loads((root/'package.json').read_text('utf8'))['version']
out=root/'release'/version
out.mkdir(exist_ok=True,parents=True)
previous=Path(sys.argv[1])
target=out/f'shikmona-web-{version}.tar.gz'
assert previous.resolve()!=target.resolve()
def digest(stream):
    return hashlib.file_digest(stream,'sha256').hexdigest()
paths={p.relative_to(site).as_posix():p for p in site.rglob('*') if p.is_file()}
assert 'index.html' in paths and 'position/index.html' in paths
assert not any(p.startswith('media/') for p in paths),'Review new media before merging'
assert len([p for p in paths if p.startswith('teacher/')])>=6
expected={}
temp=target.with_suffix('.gz.partial')
with tarfile.open(temp,'w:gz',compresslevel=6) as dst:
    for name,file in sorted(paths.items()):
        with file.open('rb') as stream:expected[name]=digest(stream)
        dst.add(file,name,recursive=False)
    with tarfile.open(previous,'r:gz') as src:
        for item in src:
            if item.name.startswith('media/') and item.isfile():
                assert '..' not in PurePosixPath(item.name).parts and item.name not in expected
                with src.extractfile(item) as stream:
                    expected[item.name]=digest(stream)
                with src.extractfile(item) as stream:
                    dst.addfile(item,stream)
assert 'media/tour.mp4' in expected and 'media/guide.pdf' in expected
with tarfile.open(temp,'r:gz') as archive:
    for item in archive:
        with archive.extractfile(item) as stream:
            assert digest(stream)==expected.pop(item.name),item.name
assert not expected
temp.replace(target)
with target.open('rb') as stream:print(digest(stream),target.name,len(paths),'site files')
