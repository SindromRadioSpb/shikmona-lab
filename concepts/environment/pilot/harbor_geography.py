"""Low-resolution terrain and generalized building/road outlines, Haifa.
Terrain Tiles (Terrarium); OSM contributors, ODbL. Coordinates in metres.
Exclude the institute itself; its reconstruction is part of the project."""
from pathlib import Path
import math,json,urllib.request as web
from xml.etree import ElementTree as ET
from PIL import Image
import numpy as np
root=Path(__file__).resolve().parents[3]
cache=root/'build/harbor-geodata';cache.mkdir(exist_ok=True)
lat=32.8260582;lon=34.9566967
def position(x,z):
 la=lat+z/111132;lo=lon-x/(111320*math.cos(math.radians(lat)))
 return (lo+180)/360*8192,(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*8192
def fetch(url,path):
 if not path.is_file():
  path.write_bytes(web.urlopen(web.Request(url,headers={'User-Agent':'MetrologyLab local educational visualization'}),timeout=20).read())
tiles={}
def height(x,z):
 u,v=position(x,z);i,j=int(u),int(v)
 if (i,j) not in tiles:
  path=cache/f'{i}-{j}.png'
  fetch(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/13/{i}/{j}.png',path)
  a=np.asarray(Image.open(path).convert('RGB'),dtype=float)
  tiles[i,j]=a[:,:,0]*256+a[:,:,1]+a[:,:,2]/256-32768
 return max(0.,float(tiles[i,j][min(255,int((v-j)*256)),min(255,int((u-i)*256))]))
xs=list(range(-2400,801,20));zs=list(range(-2000,2001,20))
terrain=[round(height(x,z)*10) for z in zs for x in xs]
path=root/'build/harbor-map.osm'
fetch('https://api.openstreetmap.org/api/0.6/map?bbox=34.951,32.820,34.970,32.834',path)
tree=ET.parse(path);nodes={e.get('id'):(round((lon-float(e.get('lon')))*111320*math.cos(math.radians(lat)),1),round((float(e.get('lat'))-lat)*111132,1)) for e in tree.findall('node')}
coast=json.loads((cache/'coast.json').read_text())
crossings=[[] for z in zs]
for way in tree.findall('way'):
 if not any(t.get('k')=='natural' and t.get('v')=='coastline' for t in way.findall('tag')):continue
 pts=[nodes[n.get('ref')] for n in way.findall('nd') if n.get('ref') in nodes]
 for (x1,z1),(x2,z2) in zip(pts,pts[1:]):
  for k,z in enumerate(zs):
   if min(z1,z2)<=z<max(z1,z2):crossings[k].append(x1+(x2-x1)*(z-z1)/(z2-z1))
for k,hits in enumerate(crossings):
 if hits and abs(zs[k])<760:coast[k]=round(max(hits),1)
buildings=[];roads=[];vegetation=[]
for way in tree.findall('way'):
 tags={v.get('k'):v.get('v') for v in way.findall('tag')}
 kind=tags.get('natural',tags.get('landuse',tags.get('leisure','')))
 pts=[nodes[x.get('ref')] for x in way.findall('nd') if x.get('ref') in nodes]
 if kind in ('park','forest','wood','scrub','garden') and len(pts)>3 and pts[0]==pts[-1]:
  vegetation.append([kind,pts[:-1]])
for way in tree.findall('way'):
 tags={v.get('k'):v.get('v') for v in way.findall('tag')}
 pts=[nodes[x.get('ref')] for x in way.findall('nd') if x.get('ref') in nodes]
 if len(pts)<2:continue
 if tags.get('building') and pts[0]==pts[-1] and len(pts)>3:
  if any(x*x+z*z<45**2 for x,z in pts):continue
  try:h=float(tags.get('height',float(tags.get('building:levels','3'))*3.1))
  except ValueError:h=9.3
  buildings.append([round(min(max(2.4,h),85),1),pts[:-1]])
 elif tags.get('highway') in ('primary','secondary','tertiary','residential','service','unclassified','footway','path'):
  roads.append([{'primary':12,'secondary':9,'tertiary':8,'residential':6,'service':4}.get(tags['highway'],2),pts])
out=root/'lab/tide/harbor/geography.json'
out.write_text(json.dumps(dict(x0=xs[0],z0=zs[0],step=20,width=len(xs),depth=len(zs),coast=coast,terrain=terrain,buildings=buildings,roads=roads,vegetation=vegetation),separators=(',',':')),'utf8')
print(len(tiles),'terrain tiles,',len(buildings),'footprints and',len(roads),'road/path lines')
