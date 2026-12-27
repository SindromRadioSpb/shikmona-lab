"""Register only cloud pixels from the user's 028 and 001 images into the overcast HDR.
The original overcast environment supplies radiance in the rest of the sphere.
"""
from pathlib import Path
import argparse,math
import numpy as np,cv2
from PIL import Image
parser=argparse.ArgumentParser();parser.add_argument('folder',type=Path);folder=parser.parse_args().folder
harbor=Path(__file__).resolve().parents[3]/'lab/tide/harbor'
pan=cv2.imdecode(np.frombuffer((harbor/'overcast.hdr').read_bytes(),np.uint8),-1)[:,:,::-1].copy()
h,w=pan.shape[:2]
az=((np.arange(w)+.5)/w-.5)*2*np.pi-.87
el=(.5-(np.arange(h)+.5)/h)*np.pi
rays=np.stack(np.broadcast_arrays(np.cos(el)[:,None]*np.cos(az),np.sin(el)[:,None],np.cos(el)[:,None]*np.sin(az)),axis=-1)
inverse_out=np.linalg.inv([[1.60475,-.53108,-.07367],[-.10208,1.10813,-.00605],[-.00327,-.07276,1.07602]]).T
inverse_in=np.linalg.inv([[.59719,.35458,.04823],[.076,.90834,.01566],[.0284,.13383,.83777]]).T
def layer(file,forward,focal,cy,cut,intensity=.65):
 global pan
 im=Image.open(folder/file).convert('RGB');im.thumbnail((1600,1200))
 a=np.asarray(im,dtype='f')/255;ih,iw=a.shape[:2]
 lin=np.where(a<.04045,a/12.92,((a+.055)/1.055)**2.4)
 q=np.clip(lin@inverse_out,0,.981);aa=1-.983729*q;bb=.0245786-.432951*q;cc=-.000090537-.238081*q
 data=np.float32(np.maximum(.002,((np.sqrt(bb*bb-4*aa*cc)-bb)/(2*aa))@inverse_in*.6/(1.05*intensity)))
 f=np.array(forward,dtype=float);f/=np.linalg.norm(f);r=np.cross(f,[0,1,0]);r/=np.linalg.norm(r);u=np.cross(r,f)
 ahead=rays@f;safe=np.maximum(.02,ahead)
 x=np.float32(.5*iw+focal*iw*(rays@r)/safe);y=np.float32(cy*ih-focal*iw*(rays@u)/safe)
 sample=cv2.remap(data,x,y,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
 # Small source frames contribute cloud detail without hard exposure transitions.
 luminance=sample@np.array([.2126,.7152,.0722])
 sample=np.minimum(sample,2.3*luminance[:,:,None]+.04)
 sample=.84*sample+.16*luminance[:,:,None]
 blend=np.minimum.reduce([x/(iw*.27),(iw-1-x)/(iw*.27),y/(ih*.24),(ih*cut-y)/(ih*.20),np.where(ahead>0,1,0)])
 blend=np.clip(blend,0,1);blend=blend*blend*(3.-2.*blend)
 weight=.66*blend[:,:,None]
 pan=pan*(1.-weight)+sample*weight
layer('028.jpg',[.788,0,-.616],.83,.552,.546)
layer('001.jpg',[-.32,0,-.947],1.25,.655,.248)
(harbor/'selected-overcast.hdr').write_bytes(cv2.imencode('.hdr',np.float32(pan[:,:,::-1]))[1].tobytes())
pan=cv2.imdecode(np.frombuffer((harbor/'day-sky.hdr').read_bytes(),np.uint8),-1)[:,:,::-1].copy()
h,w=pan.shape[:2]
az=((np.arange(w)+.5)/w-.5)*2*np.pi
el=(.5-(np.arange(h)+.5)/h)*np.pi
rays=np.stack(np.broadcast_arrays(np.cos(el)[:,None]*np.cos(az),np.sin(el)[:,None],np.cos(el)[:,None]*np.sin(az)),axis=-1)
layer('143.jpg',[.985,0,-.17],.81,.340,.318,.82)
layer('095.jpg',[.58,0,-.815],1.20,.453,.353,.82)
(harbor/'selected-day.hdr').write_bytes(cv2.imencode('.hdr',np.float32(pan[:,:,::-1]))[1].tobytes())
