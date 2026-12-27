"""Download the CC0 surface scans for the harbor. Keep the working maps local."""
from pathlib import Path
import cv2, numpy as np
import urllib.request as u, concurrent.futures,io
from PIL import Image
root=Path(__file__).resolve().parents[3]
out=root/'lab/tide/harbor'
jobs=[(name,part) for name in ['concrete_wall_006','rock_face_03','coast_sand_rocks_02'] for part in ['diff','nor_gl','rough']]
def load(job):
 name,part=job
 url=f'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/{name}/{name}_{part}_1k.jpg'
 req=u.Request(url,headers={'User-Agent':'MetrologyLab/1.0'})
 data=u.urlopen(req,timeout=15).read()
 im=Image.open(io.BytesIO(data)).convert('RGB')
 im.save(out/f'{name}-{part}.jpg',quality=92,optimize=True)
 print(name,part,im.size)
hdr='overcast_soil_puresky'
url=f'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/{hdr}_2k.hdr'
cache=root/'build/overcast_soil_puresky.hdr'
if not cache.exists():cache.write_bytes(u.urlopen(url,timeout=30).read())
original=cv2.imdecode(np.frombuffer(cache.read_bytes(),np.uint8),cv2.IMREAD_UNCHANGED)
# Grade the real sky in linear light for the station's rain sequence.
luma=original@np.array([.0722,.7152,.2126],dtype=np.float32)
cloud=(original*.67+luma[:,:,None]*.33)*np.array([1.12,1.008,.865],dtype=np.float32)
cloud*=np.maximum(.02,luma[:,:,None]/1.35)**.56
(out/'overcast.hdr').write_bytes(cv2.imencode('.hdr',cloud)[1].tobytes())
if '--sky-only' not in __import__('sys').argv:
 with concurrent.futures.ThreadPoolExecutor(5) as pool:list(pool.map(load,jobs))
