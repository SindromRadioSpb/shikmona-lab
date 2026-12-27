"""Site-registered wear, drainage and close aggregate maps for the court.
All scan inputs are CC0 from Poly Haven. Run with --fetch to refresh them.
"""
from pathlib import Path
import hashlib,json,sys,urllib.request as web
import numpy as np
import cv2 as cv
root=Path(__file__).resolve().parents[1]
src=root/'build/fourth'
src.mkdir(exist_ok=True,parents=True)
lib=root/'lab/tide/harbor'
def fetch(url):
 return web.urlopen(web.Request(url,headers={'User-Agent':'Shikmona Lab visual reconstruction'}),timeout=60).read()
def load(name,t='diff',size=1024):
 p=src/(name+'_'+t+'_2k.jpg')
 if '--fetch' in sys.argv:
  meta=json.loads(fetch('https://api.polyhaven.com/files/'+name))
  entry=meta[{'diff':'Diffuse','disp':'Displacement','rough':'Rough'}.get(t,t)]['2k']['jpg']
  data=fetch(entry['url'])
  if hashlib.md5(data).hexdigest()!=entry['md5']:raise ValueError(entry['url'])
  p.write_bytes(data)
 a=cv.imread(str(p))
 if a is None:raise FileNotFoundError(p)
 return cv.resize(a,(size,size),interpolation=cv.INTER_AREA)
def save(name,a,q):
 dest=lib/(name+'.jpg')
 assert cv.imwrite(str(dest),np.clip(a,0,255).astype('uint8'),[cv.IMWRITE_JPEG_QUALITY,q,cv.IMWRITE_JPEG_OPTIMIZE,1,cv.IMWRITE_JPEG_SAMPLING_FACTOR,cv.IMWRITE_JPEG_SAMPLING_FACTOR_444])
 print(name,dest.stat().st_size)
def mono(a):return cv.cvtColor(a,cv.COLOR_BGR2GRAY).astype('f')
def band(a,std):
 return (a-np.mean(a))*std/max(1.,np.std(a))+128
# Channel isolation permits different metric scales without separate samplers.
surface=mono(load('asphalt_04'))
fracture=mono(load('asphalt_02'))
aggregate=mono(load('concrete_floor_01'))
save('paving-scans',cv.merge((band(fracture,27),band(surface,27),band(aggregate,32))),79)
soil=load('brown_mud_dry',size=768)
green=load('brown_mud_leaves_01',size=768)
# Use fine moss only in the depressions of dry earth.
moss=np.clip((127-mono(soil))*.0042,.0,.57)[:,:,None]
save('paving-loam',soil*(1-moss)+green*moss,82)
relief=mono(load('concrete_floor_01','disp'))
stone=mono(load('asphalt_04','disp'))
rough=mono(load('asphalt_04','rough'))
save('paving-depth',cv.merge((band(rough,36),band(stone,35),band(relief,36))),79)

# The layout is in world metres. One texel represents 4.17 cm; small
# grains and leaf shadows are left to the two high-frequency maps.
H,W=1024,1536
Z,X=np.mgrid[0:H,0:W].astype('f')
X=(X+.5)/24-84;Z=(Z+.5)/24-20
rng=np.random.default_rng(106037)
def waves(d):
 a=rng.standard_normal((round(H/d),round(W/d))).astype('f')
 return cv.resize(a,(W,H),interpolation=cv.INTER_CUBIC)
large,mid,fine=waves(99),waves(31),waves(6)
grime=.15*large+.09*mid+.052*fine
def ramp(t):
 t=np.clip(t,0,1);return t*t*(3-2*t)
def span(x,a,b,edge=.07):return ramp((x-a)/edge)*ramp((b-x)/edge)
def stripe(pos,width):return np.exp(-np.square(pos/width))
def box(a,b,c,d):
 dx=np.maximum(a-X,X-b);dz=np.maximum(c-Z,Z-d)
 return np.sqrt(np.maximum(0,dx)**2+np.maximum(0,dz)**2)+np.minimum(0,np.maximum(dx,dz))
nearest=np.full((H,W),100,dtype='f')
for q in [(-53.05,-35.12,1.8,5.47),(-57.68,-45.11,-6.98,-5.66),(-41.52,-24.3,-11.01,-9.94),
          (-39.16,-30.02,-17.62,-16.5),(-34.6,-33.72,-5.96,-.34),(-33.54,-24.5,-6.16,7.8),
          (-30.69,-29.47,-16.4,-12.89),(-47.74,-43.3,-1,.4)]:
 nearest=np.minimum(nearest,box(*q))
lane=np.interp(X,[-81,-67,-52,-38,-24.1],[1.32,7.02,9.5,10.2,10.4]).astype('f')
cross=Z-lane
laneFactor=span(X,-81,-24.1,.5)*span(cross,-2.93,2.93)
nearest=np.minimum(nearest,np.where(laneFactor>.55,2.74-np.abs(cross),100))
nearest=np.minimum(nearest,np.where((X> -73)&(X< -41.53),np.abs(np.abs(Z+8.46)-1.462),100))
# Tyres polish two tracks. Release breaks up at the drains and wall bases.
travel=laneFactor*stripe(np.abs(cross+.19+.15*mid)-.78,.19+.17*ramp(.6+large))
dirt=np.exp(-np.maximum(0,nearest)/np.maximum(.05,.225+.057*mid+.044*fine))
dirt*=np.clip(.82+.27*mid+.14*fine,.31,1.46)
dirt=np.maximum(dirt,span(Z,-16.9,-16.22)*span(X,-79,-43)*.82)
depressions=.31*mid+.12*fine+.37*large
drain=np.zeros_like(X)
for x in [-54.2,-71.5]:
 r=np.hypot(X-x,Z+11.18)
 drain+=np.exp(-r*r/.58)
for x,z in [(-44.63,-13.68),(-47.82,-13.5),(-57.4,-13.45),(-60.61,-13.64),(-70.08,-13.58),(-36,10.03)]:
 direction=1 if z<0 else -1
 for k in range(6):
  dx,dz=rng.normal(0,.34,2)
  oil=stripe(X-x+dx,.31)*stripe(Z-z+direction+dz,.36)
  grime-=oil*(.14+.089*fine)
# Asphalt patch repairs and cracking that branch towards the kerbs.
patches=np.zeros_like(X);cracks=np.zeros_like(X)
def line(a,b,n,width):
 if n<=0:
  cv.line(cracks,tuple(np.int32(a)),tuple(np.int32(b)),1.,width,cv.LINE_AA)
  return
 diff=b-a
 m=(a+b)*.5+np.float32([diff[1],-diff[0]])*rng.normal(0,.085)
 line(a,m,n-1,width);line(m,b,n-1,width)
 if n==3 and rng.random()<.23:line(m,m+np.float32([diff[1],-diff[0]])*.71,2,1)
for a,b,c,d in [(-56.11,-52.16,7.62,11.8),(-48.2,-46.41,-12.23,-10.2),(-65.7,-63.3,-11.86,-9.9),(-58,-55,-4.16,.18),(-40.2,-37.8,-4.1,-.91)]:
 sdf=box(a,b,c,d)+fine*.027
 patches+=ramp(-sdf/.08)*.24+stripe(sdf,.046)*.34
for j in range(46):
 a=np.float32([rng.uniform(-80,-25)+84,rng.uniform(-16,13)+20])*24
 b=a+np.float32(rng.uniform(-2.6,2.6,2))*24
 line(a,b,5,1)
cracks=cv.GaussianBlur(cracks,(3,3),.57)
# The macro scan has oblique drying marks and older repair seams.
crackle=mono(load('aerial_asphalt_01',size=1536))
survey=cv.remap(crackle,(X+.16*mid)*40,(Z+.16*mid)*40,cv.INTER_LINEAR,borderMode=cv.BORDER_WRAP)
shade=.60+.52*grime+.16*(survey/np.median(crackle)-1)-.23*dirt-.18*drain-.081*travel-.54*patches-.24*cracks
basin=.48+.34*depressions+.13*travel-.21*drain+.11*dirt+.23*cracks
clay=.10+.69*dirt+.12*large+.051*fine+.081*drain-.10*travel
save('paving-catchment',255*cv.merge((clay,basin,shade)),83)
