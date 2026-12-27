"""Extract mesh buffers and leaf colour from Poly Haven CC0 shrubs.
Run with Python, Pillow and --fetch to refresh the cache."""
from pathlib import Path
import json,struct,sys,hashlib,urllib.request as web
from PIL import Image
root=Path(__file__).resolve().parents[1]
src=root/'build/third'
dst=root/'lab/tide/harbor'
def fetch(url):
 return web.urlopen(web.Request(url,headers={'User-Agent':'Shikmona-Lab educational materials'}),timeout=90).read()
for name in ['shrub_02','shrub_03','grass_bermuda_01']:
 p=src/name
 if '--fetch' in sys.argv:
  entry=json.loads(fetch('https://api.polyhaven.com/files/'+name))['gltf']['1k']['gltf']
  for file,asset in [('model.gltf',entry),*entry['include'].items()]:
   if file!='model.gltf' and not ('_diff_' in file or file.endswith('.bin')):continue
   target=p/file
   if p.resolve() not in target.resolve().parents:raise ValueError('outside source folder')
   target.parent.mkdir(exist_ok=True,parents=True)
   data=fetch(asset['url'])
   assert hashlib.md5(data).hexdigest()==asset['md5']
   target.write_bytes(data)
 alpha=p/'alpha.png'
 if '--fetch' in sys.argv or not alpha.exists():
  meta=json.loads(fetch('https://api.polyhaven.com/files/'+name))
  entry=meta['Alpha']['1k']['png'];data=fetch(entry['url'])
  assert hashlib.md5(data).hexdigest()==entry['md5']
  alpha.write_bytes(data)
 mask=Image.open(alpha)
 if mask.mode.startswith('I'):mask=mask.convert('F').point(lambda i:i/257)
 mask=mask.convert('L')
 mask.save(dst/(name+'-cut.png'),optimize=True)
 doc=json.loads((p/'model.gltf').read_text())
 assert len(doc['buffers'])==1
 pixels=Image.open(p/next(i['uri'] for i in doc['images'] if '_diff_' in i['uri']))
 if name!='shrub_02':pixels.thumbnail((640,640),Image.Resampling.LANCZOS)
 pixels.save(dst/(name+'.jpg'),quality=87,optimize=True)
 blob=(p/doc['buffers'][0].pop('uri')).read_bytes()
 for m in doc['meshes']:
  for primitive in m['primitives']:primitive.pop('material',None)
 for key in ['materials','images','textures','samplers']:doc.pop(key,None)
 info=json.dumps(doc,separators=(',',':')).encode()
 info+=b' '*(-len(info)%4);blob+=b'\0'*(-len(blob)%4)
 glb=struct.pack('<4sIII4s',b'glTF',2,len(blob)+len(info)+28,len(info),b'JSON')+info+struct.pack('<I4s',len(blob),b'BIN\0')+blob
 (dst/(name+'.glb')).write_bytes(glb)
 print(name,len(glb))
