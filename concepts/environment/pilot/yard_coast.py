from pathlib import Path
import argparse,json,math
import numpy as np,cv2
from PIL import Image

root=Path(__file__).resolve().parents[3]
parser=argparse.ArgumentParser(description='Register the wetted north shore observed in user frame 085.')
parser.add_argument('source',type=Path,help='Directory containing selected 085.jpg')
p=parser.parse_args();out=root/'lab/tide/harbor'
# Four map/scene correspondences: both footbridge shoulders, outer ramp landing and top of the institute tower.
# Manual fit in the 1024-wide reference, square pixels and the recorded 105 mm Nikkor on a D40X.
eye=np.array([-1089.339,127.660,158.739])
yaw,pitch,roll=1.711272,-.1150594,-.000393835
focal=1024*105/23.6
forward=np.array([np.sin(yaw)*np.cos(pitch),np.sin(pitch),np.cos(yaw)*np.cos(pitch)])
r=np.cross(forward,[0,1,0]);r/=np.linalg.norm(r);u=np.cross(r,forward)
right=r*np.cos(roll)+u*np.sin(roll);up=u*np.cos(roll)-r*np.sin(roll)
angle=math.radians(-38);cs,sn=math.cos(angle),math.sin(angle)

def to_map(uv,height):
    rays=forward+(uv[:,0:1]-512)*right/focal-(uv[:,1:2]-343)*up/focal
    return eye+rays*((height-eye[1])/rays[:,1])[:,None]
def image_of(local_x,local_z,height):
    mx=9+cs*local_x+sn*local_z;mz=6-sn*local_x+cs*local_z
    dx,dy,dz=mx-eye[0],height-eye[1],mz-eye[2]
    dot=lambda v:dx*v[0]+dy*v[1]+dz*v[2]
    depth=dot(forward)
    return np.float32(512+focal*dot(right)/depth),np.float32(343-focal*dot(up)/depth)
im=np.array(Image.open(p.source/'085.jpg').convert('RGB'))
factor=im.shape[1]/1024
# Trace the bay's actual wet edge towards the footbridge, leaving the institute undercut to the near survey.
path=np.array([[409,388],[411,404],[409,418],[403,435],[405,443],[421,449],[445,454],[474,457],
 [510,463],[548,470],[595,477],[644,487],[706,499],[754,505],[806,514],[855,521],[903,530],[950,534],[1018,544]],dtype=float)
samples=[]
for a,b in zip(path,path[1:]):
 count=max(2,round(np.linalg.norm(b-a)/2))
 for t in np.linspace(0,1,count,endpoint=False):samples.append(a*(1-t)+b*t)
samples+=[path[-1]]
map_points=to_map(np.array(samples),0)
dx=map_points[:,0]-9;dz=map_points[:,2]-6
lx,lz=cs*dx-sn*dz,sn*dx+cs*dz
order=np.argsort(lz)
zs=np.arange(46,311,1.)
shore=np.interp(zs,lz[order],lx[order])
shore=cv2.GaussianBlur(shore[:,None],(1,5),.80).ravel()
(out/'yardSurveyShore.json').write_text(json.dumps(shore.round(2).tolist(),separators=(',',':')),'utf8')
# Derive only the pale/gravel shore and nearby shallow wet face. No buildings, trains, crowds or water plates.
x,z=np.meshgrid(np.linspace(-64,-209,783,dtype='f'),np.linspace(310,45,1166,dtype='f'))
edge=np.interp(z,zs,shore)-x
u,v=image_of(x,z,np.clip(edge/14,0,1)*.95)
sample=cv2.remap(im,u*factor,v*factor,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).astype('f')
lum=sample@np.float32([.28,.57,.15])
correct=(sample*.67+lum[:,:,None]*.33)*np.array([.76,.77,.79])
clip=np.clip
fade=clip((edge+.35)/1.7,0,1)*clip((22-edge)/9,0,1)*clip((z-65)/22,0,1)*clip((294-z)/23,0,1)*clip((u-398)/32,0,1)*clip((1018-u)/30,0,1)
Image.fromarray(np.uint8(np.dstack((np.clip(correct,0,255),fade*255)))).save(out/'yardSurveyShore.png',optimize=True)
print('Coast in registered frame:',round(lz.min()),round(lz.max()),'metres. Output',len(zs),'samples.')
