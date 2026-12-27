"""Generate the offline OSM/terrain assets. Needs Pillow, numpy, OpenCV; run
harbor_satellite.py first. Original S2 SCL uses the project's rasterio geoenv."""
from pathlib import Path
from urllib.request import Request,urlopen
from xml.etree import ElementTree as ET
import json,math,shutil,subprocess,sys
from PIL import Image,ImageDraw
import numpy as np, cv2
from landscape_photos import flat_photos,hillside,yard_positions,foliage_atlas,ROOT,OUT
cache=ROOT/'build/backdrop-check';cache.mkdir(exist_ok=True)
bounds=[(34.949,32.8065,34.969,32.8265),(34.969,32.8065,34.986,32.8265),(34.949,32.8265,34.969,32.845),(34.969,32.8265,34.986,32.845)]
def write(name,data):
    (OUT/name).write_text(json.dumps(data,separators=(',',':')),encoding='utf8')
def mapped(x,z):
    return ((800-x)*.5,(2000-z)*.5)
def survey():
    ways={};roads={};c=111320*math.cos(math.radians(32.8260582))
    for i,box in enumerate(bounds):
        path=cache/f'city-{i}.osm'
        if not path.is_file():
            req=Request('https://api.openstreetmap.org/api/0.6/map?bbox='+','.join(map(str,box)),headers={'User-Agent':'MetrologyLab educational visualization'})
            with urlopen(req,timeout=60) as r,path.open('wb') as f:shutil.copyfileobj(r,f)
        doc=ET.parse(path)
        nodes={n.get('id'):(round((34.9566967-float(n.get('lon')))*c,1),round((float(n.get('lat'))-32.8260582)*111132,1)) for n in doc.findall('node')}
        for way in doc.findall('way'):
            tags={k.get('k'):k.get('v') for k in way.findall('tag')};kind=tags.get('building');ident=way.get('id')
            if not(kind or 'highway' in tags):continue
            pts=[nodes[k.get('ref')] for k in way.findall('nd') if k.get('ref') in nodes]
            if len(pts)<2:continue
            if not kind:roads[ident]=[tags['highway'],pts];continue
            if len(pts)<4 or pts[0]!=pts[-1] or kind in ('ship','ruins','greenhouse'):continue
            pts=pts[:-1];center=np.mean(pts,axis=0);x,z=center
            if not(-2375<x<775 and abs(z)<1970) or math.hypot(x,z)<58:continue
            try:height=float(tags['height'].split(' ')[0]) if tags.get('height') else 3.05*float(tags.get('building:levels',0))
            except ValueError:height=0
            area=cv2.contourArea(np.float32(pts))
            if area>=12:ways[ident]=(kind,center,area,height,pts)
    recorded=[v for v in ways.values() if v[3]>0]
    centers=np.array([v[1] for v in recorded]);areas=np.array([v[2] for v in recorded]);heights=np.array([v[3] for v in recorded])
    buildings=[]
    for ident,(kind,center,area,height,pts) in sorted(ways.items()):
        if height<=0:
            if kind in ('garage','roof','shed','service') or area<55:height=3.1
            elif kind in ('school','kindergarten','sports_hall'):height=6.8
            else:
                score=np.linalg.norm(centers-center,axis=1)+100*np.abs(np.log(area/areas))
                nearest=np.argsort(score)[:6]
                floors=round(float(np.percentile(heights[nearest],23+((int(ident)*691)%39)))/3.05)
                height=min(15.25 if area<140 else 30.5,max(6.1,floors*3.05))
        buildings.append([round(min(height,100),1),int(ident)%65521,pts])
    write('landscapeCity.json',buildings)
    print('OSM polygons',len(buildings),'measured or tagged levels',len(recorded))
    return buildings,roads.values()
def scene_class():
    scene=cache/'scl.png'
    if not scene.is_file():
        geo=ROOT/'build/harbor-geodata/geoenv/Scripts/python.exe'
        subprocess.run([str(geo if geo.exists() else Path(sys.executable)),'-c',"""
import numpy as np,rasterio,math
from rasterio.warp import reproject,Resampling
from rasterio.transform import from_bounds
from PIL import Image
lat,lon=32.8260582,34.9566967;c=111320*math.cos(math.radians(lat))
xf=from_bounds(lon-800/c,lat-2000/111132,lon+2400/c,lat+2000/111132,320,400)
dst=np.zeros((400,320),np.uint8)
with rasterio.open('build/harbor-geodata/S2B-20230624-SCL.tif') as src:reproject(rasterio.band(src,1),dst,dst_transform=xf,dst_crs='EPSG:4326',resampling=Resampling.nearest)
Image.fromarray(dst).save('build/backdrop-check/scl.png')
"""],cwd=ROOT,check=True)
    return np.asarray(Image.open(scene))
def generate():
    patch=flat_photos();hillside();foliage_atlas()
    buildings,roads=survey();scl=scene_class()
    rgb=np.asarray(Image.open(OUT/'haifa.jpg')).astype('f')/255;luma=rgb@np.float32([.30,.55,.15]);g=rgb[:,:,1]
    veg=np.clip((g-rgb[:,:,2])*.92+(g-rgb[:,:,0])*.65+.55*(.62-luma),0,1)
    cover=np.clip(veg+.48*(scl==4)+.12*(scl==5),0,1);cover[scl==6]=0
    w,h=1600,2000
    obstacle=Image.new('L',(w,h));draw=ImageDraw.Draw(obstacle)
    for b in buildings:draw.polygon([mapped(*p) for p in b[2]],fill=255)
    for key,pts in roads:
        wid={'primary':13,'secondary':10,'residential':7,'tertiary':9,'service':4,'footway':1.7,'path':1.3}.get(key,2.2)
        draw.line([mapped(*v) for v in pts],fill=255,width=max(1,round(wid/2+1.5)))
    obstacle=np.asarray(obstacle);rng=np.random.default_rng(4269)
    far=[];yard=yard_positions();shadow=np.full((h,w),255,dtype='uint8')
    def imprint(x,z,size):
        u,v=mapped(x,z);cv2.ellipse(shadow,(int(u),int(v)),(max(1,round(size*.36)),max(1,round(size*.23))),7,0,360,162,-1)
    for x,z,size in yard:imprint(x,z,size)
    for _ in range(227000):
        x,z=rng.uniform(-2390,795),rng.uniform(-1990,1990);u,v=mapped(x,z);iu,iv=int(u),int(v)
        if obstacle[iv,iu] or math.hypot(x,z)<60:continue
        co,cl=cover[iv//5,iu//5],scl[iv//5,iu//5]
        if cl==6 or co<.09:continue
        clump=.5+.27*math.sin(x*.107+math.sin(z*.072))+.23*math.cos(z*.094+math.cos(x*.038))
        if rng.random()>min(.77,max(0,co-.10)**1.65*(.36+1.15*clump)):continue
        tree=rng.random()<(.32 if co>.52 else .05)
        size=float(rng.uniform(3.8,7.6) if tree else rng.uniform(1.3,3.7))
        far.append([round(x,1),round(z,1),round(size,1),int(rng.integers(2))+(0 if tree else 2)])
        imprint(x,z,size)
    # The aerial shot resolves individual patches of scrub on the foreshore that
    # the June Sentinel classification labels as bare ground. Use only the
    # registered, opaque portion of the photo, outside mapped paths/buildings.
    court=np.asarray(Image.open(OUT/'landscapeCourt.png'))
    for _ in range(13000):
        x,z=rng.uniform(-172,196),rng.uniform(-205,103)
        u,v=mapped(x,z)
        if obstacle[int(v),int(u)] or math.hypot(x,z)<41:continue
        r,g,b,alpha=map(float,court[min(1231,int((103-z)*4)),min(1471,int((196-x)*4))])
        if alpha<245 or not (r*.97<g and b*1.055<g and 36<g<116):continue
        if rng.random() > .26*(1.-max(0,g-78)/75):continue
        size=rng.uniform(.54,1.62)
        far.append([round(x,1),round(z,1),round(size,1),int(rng.integers(2))+2])
        imprint(x,z,size)
    write('landscapePlants.json',{'crowns':far,'yard':yard})
    base=cv2.resize(rgb,(w,h),interpolation=cv2.INTER_CUBIC)
    v=cv2.resize(cover,(w,h),interpolation=cv2.INTER_LINEAR)
    zz,xx=np.mgrid[:h,:w].astype('f')
    def grain(freq):
        return cv2.remap(patch,(xx*freq+16*np.sin(zz*.039)+zz*.31)%patch.shape[1],(zz*freq+13*np.sin(xx*.031)-xx*.28)%patch.shape[0],cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
    rough=grain(4.8)*.58+grain(11.3)*.42
    m=np.clip(rough[:,:,1]/float(np.mean(rough[:,:,1]))-.25,.28,1.7)
    mix=np.clip(v*1.6,0,1)[:,:,None]
    native=(np.float32([.33,.30,.23])*(1-mix)+np.float32([.19,.23,.16])*mix)*m[:,:,None]
    ground=(base*(.38-.17*mix)+native*(.62+.17*mix))*(.82-.23*mix)
    ground*=((cv2.GaussianBlur(shadow,(5,5),1.1)/255)**.68)[:,:,None]
    Image.fromarray(np.clip(ground*255,0,255).astype('uint8')).save(OUT/'landscapeGround.jpg',quality=91,optimize=True)
    print('Estimated background plants',len(far),'photo-aligned specimen trees',len(yard))
if __name__=='__main__':generate()