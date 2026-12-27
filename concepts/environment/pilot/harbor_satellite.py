"""Register a Sentinel-2 true-color crop and its water mask to the rendered DEM.
Requires rasterio, Pillow, numpy. Source S2B_36SXB_20230624_0_L2A, 24 June 2023.
"""
import math,json,shutil,urllib.request
from pathlib import Path
import numpy as np
from PIL import Image,ImageEnhance
import rasterio
from rasterio.warp import reproject,Resampling
from rasterio.transform import from_bounds
root=Path(__file__).resolve().parents[3]
base='https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/36/S/XB/2023/6/S2B_36SXB_20230624_0_L2A/'
lat,lon=32.8260582,34.9566967
xmin,xmax,zmin,zmax=-2400,800,-2000,2000
width,height=320,400
cos=111320*math.cos(math.radians(lat))
xf=from_bounds(lon-xmax/cos,lat+zmin/111132,lon-xmin/cos,lat+zmax/111132,width,height)
def crop(file,bands,method):
 cached=root/'build/harbor-geodata'/('S2B-20230624-'+file+'.tif')
 cached.parent.mkdir(parents=True,exist_ok=True)
 if not cached.exists():
  part=cached.with_suffix('.partial')
  with urllib.request.urlopen(base+file+'.tif',timeout=60) as src,part.open('wb') as dst:shutil.copyfileobj(src,dst,1024*1024)
  part.replace(cached)
 with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_TIMEOUT='25'):
  with rasterio.open(cached) as source:
   dst=np.zeros((bands,height,width),np.uint8)
   for i in range(bands):
    reproject(rasterio.band(source,i+1),dst[i],dst_transform=xf,dst_crs='EPSG:4326',resampling=method)
 return dst
rgb=crop('TCI',3,Resampling.bilinear)
im=Image.fromarray(rgb.transpose(1,2,0))
im=ImageEnhance.Color(im).enhance(.82)
im.save(root/'lab/tide/harbor/haifa.jpg',quality=95)
mask=crop('SCL',1,Resampling.nearest)[0]
coast=[]
for z in range(zmin,zmax+1,20):
 row=mask[np.clip((zmax-z)//10,0,height-1)]
 # Walk east from open water, requiring three contiguous dry cells at the shoreline.
 land=np.isin(row,[4,5,7]);candidates=np.where(land[:-2]&land[1:-1]&land[2:])[0]
 coast.append(int(xmax-10*candidates[0]) if len(candidates) else xmin)
cache=root/'build/harbor-geodata'
cache.mkdir(exist_ok=True)
(cache/'coast.json').write_text(json.dumps(coast),'utf8')
print(im.size,'shore extent',min(coast),max(coast))
