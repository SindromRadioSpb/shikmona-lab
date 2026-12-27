"""Build local study surfaces from the user's Shikmona photo selection.
Usage: python concepts/environment/pilot/field_undercroft.py "directory of selected JPEGs"
Only observed surface patches are sampled. Dimensions are visual estimates.
"""
from pathlib import Path
import argparse
import cv2
import numpy as np
from PIL import Image

root=Path(__file__).resolve().parents[3]
out=root/'lab/tide/harbor'
parser=argparse.ArgumentParser()
parser.add_argument('folder',type=Path)
src=parser.parse_args().folder
pano=np.asarray(Image.open(src/'152_panorama.jpg').convert('RGB'))
height,width=pano.shape[:2]

def sample(rays):
    x,y,z=rays.transpose(2,0,1)
    u=((np.arctan2(x,z)/(2*np.pi)+.5)*width-.5).astype('f')
    v=((.5-np.arctan2(y,np.hypot(x,z))/np.pi)*height-.5).astype('f')
    return cv2.remap(pano,u,v,cv2.INTER_CUBIC,borderMode=cv2.BORDER_WRAP)

def span(a,b,c,w,h):
    # Three points of the plane in the camera frame, ordered top-left, top-right, bottom-left.
    u,v=np.meshgrid(np.linspace(0,1,w),np.linspace(0,1,h))
    return sample(np.array(a)+u[:,:,None]*(np.array(b)-a)+v[:,:,None]*(np.array(c)-a))

def corrected(im,target):
    rgb=im.astype('f')/255
    # Retain water marks and spalls. Remove low-frequency illumination from a shaded photograph.
    grey=rgb@np.float32([.24,.62,.14])
    broad=cv2.GaussianBlur(grey,(0,0),max(15,im.shape[1]/13))
    density=grey*(target/np.maximum(.17,.68*broad+.32*np.median(grey)))
    return np.uint8(255*np.clip(density[:,:,None]+(rgb-grey[:,:,None])*.73,.025,.92))

def write(name,im,quality=93):
    Image.fromarray(im).save(out/name,quality=quality,optimize=True)

wall=span([6.44,2.20,.38],[1.52,2.20,-.76],[6.44,-1.29,.38],1700,870)
flank=span([1.58,2.05,-.86],[3.33,2.05,-6.94],[1.58,-1.28,-.86],1720,720)
# Window recesses will be modelled. Fill their photographs and preserve the graffiti below.
repair=np.zeros(wall.shape[:2],np.uint8)
cv2.fillPoly(repair,[np.int32([(889,150),(1450,193),(1390,552),(875,545)])],255)
repair[140:575,:68]=255
wall=cv2.inpaint(wall,repair,8,cv2.INPAINT_TELEA)
write('field-wall.jpg',corrected(wall,.63))
write('field-return.jpg',corrected(flank,.59))
# This patch is entirely on the underside of the slab. Local depth and light are supplied by the mesh.
def perspective(yaw,pitch,w,h,fov):
    f=h*.5/np.tan(np.deg2rad(fov*.5))
    u,v=np.meshgrid((np.arange(w)+.5-w/2)/f,(h/2-np.arange(h)-.5)/f)
    a,b=np.deg2rad([yaw,pitch])
    yy=v*np.cos(b)+np.sin(b);zz=np.cos(b)-v*np.sin(b)
    return sample(np.stack((u*np.cos(a)+zz*np.sin(a),yy,zz*np.cos(a)-u*np.sin(a)),axis=-1))
post=perspective(158,0,960,680,72)
corners=np.float32([[552,155],[653,153],[664,449],[554,448]])
pier=cv2.warpPerspective(post,cv2.getPerspectiveTransform(corners,np.float32([[0,0],[383,0],[383,1023],[0,1023]])),(384,1024))
write('field-pier.jpg',corrected(pier,.64))
ceiling=perspective(150,80,1400,1000,85)
write('field-soffit.jpg',corrected(ceiling[213:681,170:894],.52))
floor=perspective(157,-50,1260,840,78)
strip=np.float32([[171,74],[243,74],[243,168],[121,168]])*3
tile=cv2.warpPerspective(floor,cv2.getPerspectiveTransform(strip,np.float32([[0,0],[383,0],[383,383],[0,383]])),(384,384),flags=cv2.INTER_CUBIC)
tile=corrected(tile,.36)
write('field-path.jpg',np.vstack((np.hstack((tile,tile[:,::-1])),np.hstack((tile[::-1],tile[::-1,::-1])))))
# Rectify three different visible panels from the sunlit tower; preserve variations in its coating.
tower=np.asarray(Image.open(src/'046.jpg').convert('RGB'))
h,w=tower.shape[:2]
box=np.array([.486*w,.184*h]);scale=np.array([.072*w/300,.128*h/300])
faceSamples=[[(46,108),(112,98),(111,170),(46,176)],[(120,98),(205,98),(205,169),(120,169)],[(214,100),(260,109),(260,171),(215,169)]]
tiles=[]
for vertices in faceSamples:
    corners=np.float32(np.array(vertices)*scale+box)
    tile=cv2.warpPerspective(tower,cv2.getPerspectiveTransform(corners,np.float32([[0,0],[191,0],[191,191],[0,191]])),(192,192))
    tiles.append(corrected(tile,.73))
write('field-tower.jpg',np.hstack([tiles[i%3][:,::-1] if i%2 else tiles[i%3] for i in range(8)]))
