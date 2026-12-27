"""Make local, reduced reference views from the selected files. Keep the whole frame for ordinary photos."""
from argparse import ArgumentParser
from pathlib import Path
import numpy as np, cv2
from PIL import Image, ImageOps
arg=ArgumentParser();arg.add_argument('directory',type=Path);src=arg.parse_args().directory
out=Path(__file__).resolve().parents[3]/'lab/tide/harbor/selected';out.mkdir(exist_ok=True)
pano_views={140:(29,2,74),150:(-24,1,76),152:(155,4,68),153:(-140,2,72)}
for n in [28,1,6,22,26,31,37,41,46,47,65,85,95,102,106,125,140,143,144,150,152,153,162]:
    stem=f'{n:03}'+('_panorama' if n in pano_views else '')
    im=ImageOps.exif_transpose(Image.open(src/(stem+'.jpg'))).convert('RGB')
    if n in pano_views:
        w,h=1400,700;yaw,pitch,fov=np.deg2rad(pano_views[n])
        focal=h*.5/np.tan(fov*.5);u,v=np.meshgrid((np.arange(w)+.5-w/2)/focal,(h/2-np.arange(h)-.5)/focal)
        yy=v*np.cos(pitch)+np.sin(pitch);zz=np.cos(pitch)-v*np.sin(pitch)
        x=u*np.cos(yaw)+zz*np.sin(yaw);z=zz*np.cos(yaw)-u*np.sin(yaw)
        mx=((np.arctan2(x,z)/(2*np.pi)+.5)*im.width-.5).astype('f');my=((.5-np.arctan2(yy,np.hypot(x,z))/np.pi)*im.height-.5).astype('f')
        im=Image.fromarray(cv2.remap(np.asarray(im),mx,my,cv2.INTER_CUBIC,borderMode=cv2.BORDER_WRAP))
    else:im.thumbnail((1536,1024),Image.Resampling.LANCZOS)
    im.save(out/('view-'+stem+'.jpg'),quality=91,optimize=True)
