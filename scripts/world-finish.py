"""Pack licensed CC0 scans into realtime PBR maps. No photography of the site in these files."""
import cv2 as cv
import numpy as np
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import hashlib,json,urllib.request as web,sys
root=Path(__file__).resolve().parents[1]
out=root/'lab/tide/harbor'
tmp=root/'build/third'
tmp.mkdir(parents=True,exist_ok=True)
sources={'concrete_floor_damaged_01':['diff','nor_gl','rough'],'gravel_concrete_04':['diff','nor_gl'],'concrete_floor_02':['diff','disp'],'rusty_metal_03':['diff'],'overcast_soil_puresky':['hdri'],'kloofendal_48d_partly_cloudy_puresky':['hdri']}
def get(url):
 return web.urlopen(web.Request(url,headers={'User-Agent':'Shikmona Lab educational world material preparation'}),timeout=60).read()
def download(name):
 data=json.loads(get('https://api.polyhaven.com/files/'+name))
 for kind in sources[name]:
  entry=data[{'diff':'Diffuse','disp':'Displacement','rough':'Rough'}.get(kind,kind)]['2k']['hdr' if kind=='hdri' else 'jpg']
  path=tmp/entry['url'].split('/')[-1]
  if not path.exists():path.write_bytes(get(entry['url']))
  assert hashlib.md5(path.read_bytes()).hexdigest()==entry['md5']
if '--fetch' in sys.argv:
 with ThreadPoolExecutor(3) as pool:list(pool.map(download,sources))
def scan(name,kind='diff',size=1024):
 a=cv.imread(str(tmp/(name+'_'+kind+'_2k.jpg')))
 return cv.resize(a,(size,size),interpolation=cv.INTER_AREA)
def save(name,a,quality=90):
 assert cv.imwrite(str(out/(name+'.jpg')),a,[cv.IMWRITE_JPEG_QUALITY,quality,cv.IMWRITE_JPEG_OPTIMIZE,1])
def center(g,std):
 return np.clip((g.astype('f')-np.median(g))*std/np.std(g)+128,0,255).astype('uint8')
aggregate=scan('gravel_concrete_04')
height=scan('concrete_floor_02','disp')[:,:,0]
stains=scan('concrete_floor_damaged_01')[:,:,1]
wear=scan('concrete_floor_02')[:,:,1]
save('entry-stone',aggregate,92)
save('entry-grain',scan('gravel_concrete_04','nor_gl'),86)
save('entry-weather',cv.merge((center(height,37),center(stains,40),center(wear,38))),91)
save('breakwater-corrosion',scan('rusty_metal_03',size=512),87)
save('breakwater-cast',scan('concrete_floor_damaged_01'),90)
# Retain the full upper hemisphere. Suppress the second sun in the specular
# probe (a direct key lights the meshes), and simplify the unseen lower field.
for day,src in enumerate(('overcast_soil_puresky','kloofendal_48d_partly_cloudy_puresky')):
 a=cv.imread(str(tmp/(src+'_2k.hdr')),-1)
 luminance=a.mean(2)
 a*=np.minimum(1,18/np.maximum(luminance,.001))[:,:,None]
 ground=np.array([.153,.162,.17],dtype='f')
 for y in range(512,1024):
  f=np.clip((y-512)/85,0,1);a[y]=a[y]*(1-f)+ground*f
 assert cv.imwrite(str(out/('harbor-day.hdr' if day else 'harbor-cloud.hdr')),a)
