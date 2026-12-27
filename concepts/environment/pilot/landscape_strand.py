"""Refine the visible sand/water boundary of the Eldadi aerial photograph.
The central occluded building is excluded. Output local metres, step 0.5 m."""
import numpy as np, cv2,json
from PIL import Image
from pathlib import Path
from photo_geometry import toWorld,map_to_scene
root=Path(__file__).resolve().parents[3];out=root/'lab/tide/harbor'
photo=np.asarray(Image.open(root/'concepts/environment/sea/references/Eldar-Eldadi-2021.jpg').convert('RGB'))
im=cv2.resize(photo,(2000,1334),interpolation=cv2.INTER_AREA).astype('f')/255
# Expected wetted edge. Search normal to the observed edge for the stable
# transition from blue-grey water to brown beach, independently of white foam.
control=[[0,272],[30,277],[64,283],[108,282],[153,277],[180,279],[204,288],[235,287],[276,280],[319,274],[366,266],[423,261],[541,350],[568,365],[606,389],[659,406],[731,428],[790,438],[875,446],[941,450],[999,452]]
gu,gv=np.array(control).T
land=im[:,:,0]-im[:,:,2]+.16*(im[:,:,0]+im[:,:,1])
land=cv2.GaussianBlur(land,(0,0),1.6);observations=[]
for u in range(1000):
 pred=np.interp(u,gu,gv);dy=np.arange(-7.,7.2,.5)
 iy=(2*(pred+dy)).astype(int)
 score=land[iy+4,min(1999,2*u)]-land[iy-4,min(1999,2*u)]-.0025*abs(dy)
 obs=pred+dy[score.argmax()] if u<420 or u>560 else pred
 x,_,z=toWorld((u,obs),0);xx,zz=map_to_scene(x,z);observations.append((zz,xx))
z,x=np.array(sorted(observations)).T
zr=np.arange(-132,91,.5)
xc=np.interp(zr,z,x)
xc=cv2.GaussianBlur(xc[:,None],(1,5),.69).ravel()
(out/'landscapeShoreline.json').write_text(json.dumps(np.round(xc,2).tolist(),separators=(',',':')))

xmin,xmax,zmin,zmax=-125,72,-139,98
X,Z=np.meshgrid(np.linspace(xmax,xmin,1170,dtype='f'),np.linspace(zmax,zmin,1420,dtype='f'))
anchors=np.float32([[0,0],[999,0],[999,666],[0,666]])
ctrl=[]
for uv in anchors:
 a,_,b=toWorld(uv,0);ctrl.append(map_to_scene(a,b))
H=cv2.getPerspectiveTransform(np.float32(ctrl),anchors)
uv=cv2.perspectiveTransform(np.dstack((X,Z)),H);u,v=uv.transpose(2,0,1)
mapped=cv2.remap(photo,(u*photo.shape[1]/1000).astype('f'),(v*photo.shape[0]/667).astype('f'),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).astype('f')/255
edge=np.interp(Z,zr,xc)-X
clip=np.clip
w=(clip((edge-.35)/1.5,0,1)*clip((16.-edge)/6,0,1)
   *clip(np.maximum(407-u,u-565)/16,0,1)*clip(u/15,0,1)*clip((999-u)/15,0,1))
# Preserve gravel and seaweed on the strand. Grade the sunlit source to diffuse colour.
mean=mapped.mean(2,keepdims=True)
corrected=np.clip((mapped*.81+mean*.19)*np.array([.84,.84,.81]),0,1)
Image.fromarray(np.uint8(np.dstack((corrected,w))*255)).save(out/'landscapeStrand.png',optimize=True)