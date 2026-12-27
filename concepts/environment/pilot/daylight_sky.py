"""Register only the sky in Or Bialik's CC0 shore photograph onto a CC0 HDR panorama.
The resulting environment lights the 3D surfaces and appears in their reflections.
No ground, coastal geometry, vegetation or buildings are projected into the sky.
"""
from pathlib import Path
from urllib.request import Request,urlopen
import math,cv2,numpy as np
root=Path(__file__).resolve().parents[3]
cache=root/'build/survey-061';cache.mkdir(parents=True,exist_ok=True)
original=cache/'kloofendal-original.hdr'
if not original.exists():
 url='https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/kloofendal_48d_partly_cloudy_puresky_1k.hdr'
 original.write_bytes(urlopen(Request(url,headers={'User-Agent':'MetrologyLab educational visualization'}),timeout=30).read())
sky=cv2.imdecode(np.frombuffer(original.read_bytes(),np.uint8),cv2.IMREAD_UNCHANGED)[:,:,::-1]
source=root/'concepts/environment/sea/references/Or-Bialik-2025.jpg'
photo=cv2.imdecode(np.frombuffer(source.read_bytes(),np.uint8),cv2.IMREAD_COLOR)[:,:,::-1]/255.
# An exclusion envelope outside the silhouettes: the sampled part is all sky.
envelope=np.array([(0,439),(140,437),(570,430),(700,416),(770,418),(797,324),(858,302),(876,273),(878,221),(925,221),(935,293),(1020,278),(1096,299),(1180,318),(1365,287),(1420,257),(1599,243)])
mask=np.zeros(photo.shape[:2],np.uint8)
cv2.fillPoly(mask,[np.int32([(0,0),(1599,0),*envelope[::-1].tolist()])],255)
linear=np.where(photo<.04045,photo/12.92,((photo+.055)/1.055)**2.4).astype('f')
# Invert the display transform used by this viewer. Daylight intensity 0.82, exposure 1.05.
out=np.array([[1.60475,-.53108,-.07367],[-.10208,1.10813,-.00605],[-.00327,-.07276,1.07602]])
inp=np.array([[.59719,.35458,.04823],[.076,.90834,.01566],[.0284,.13383,.83777]])
q=np.clip(linear@np.linalg.inv(out).T,0,.987)
a=1.-.983729*q;b=.0245786-.432951*q;c=-.000090537-.238081*q
radiance=((np.sqrt(b*b-4*a*c)-b)/(2*a))@np.linalg.inv(inp).T
radiance=np.maximum(.002,radiance*.6/(.82*1.05)).astype('f')
W,H=2048,1024
az=((np.arange(W)+.5)/W-.5)*2*math.pi
el=(.5-(np.arange(H)+.5)/H)*math.pi
rays=np.stack(np.broadcast_arrays(np.cos(el)[:,None]*np.cos(az),np.sin(el)[:,None],np.cos(el)[:,None]*np.sin(az)),axis=-1)
# Place the HDR's measured solar maximum in the same azimuth as the shadow-casting light.
iy,ix=np.unravel_index(sky.mean(2).argmax(),sky.shape[:2])
srcAz=((ix+.5)/sky.shape[1]-.5)*2*math.pi
desiredAz=math.atan2(-54,-36)
mx=np.broadcast_to((((az+srcAz-desiredAz)/(2*math.pi)+.5)%1)*sky.shape[1]-.5,(H,W)).astype('f')
my=np.broadcast_to(((np.arange(H)+.5)*sky.shape[0]/H-.5)[:,None],(H,W)).astype('f')
pan=cv2.remap(sky,mx,my,cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP)
forward=np.array([-81,6,119.]);forward/=np.linalg.norm(forward)
right=np.cross(forward,[0,1,0]);right/=np.linalg.norm(right);up=np.cross(right,forward)
ahead=rays@forward;distance=np.maximum(.01,ahead)
f=400/math.tan(math.radians(54)/2)
x=(920.+f*(rays@right)/distance).astype('f')
y=(389.+f*(-(rays@up))/distance).astype('f')
shot=cv2.remap(radiance,x,y,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
weight=cv2.remap(cv2.distanceTransform(mask,cv2.DIST_L2,5),x,y,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
w=np.minimum.reduce([weight/50,x/150,(1599-x)/150,y/75,(1199-y)/75,np.where(ahead>0,1,0)])
w=np.clip(w,0,1);w=w*w*(3-2*w)
pan=pan*(1-w[:,:,None])+shot*w[:,:,None]
(root/'lab/tide/harbor/day-sky.hdr').write_bytes(cv2.imencode('.hdr',np.float32(pan[:,:,::-1]))[1].tobytes())
