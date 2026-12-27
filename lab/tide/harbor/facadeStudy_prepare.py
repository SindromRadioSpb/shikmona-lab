"""Rectify individual visible facade strips from the user's Shikmona selection.
Pass the folder containing 006.jpg, 026.jpg, 031.jpg, 046.jpg, 125.jpg and 144.jpg.
The outputs are local study assets. Source watermarks, skies and whole facades are not used as textures.
"""
import argparse
import json
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageOps

ap=argparse.ArgumentParser(description=__doc__)
ap.add_argument('source',type=Path)
args=ap.parse_args()
out=Path(__file__).resolve().parent
sizes={6:733,26:733,31:840,46:825,125:840,144:733}
images={}
for n in sizes:
    im=ImageOps.exif_transpose(Image.open(args.source/f'{n:03}.jpg')).convert('RGB')
    images[n]=np.asarray(im)

def rect(n,points,w,h):
    src=np.float32(points)*images[n].shape[1]/sizes[n]
    dst=np.float32([(0,0),(w-1,0),(w-1,h-1),(0,h-1)])
    return cv2.warpPerspective(images[n],cv2.getPerspectiveTransform(src,dst),(w,h),flags=cv2.INTER_CUBIC)

def balance(im,target,contrast):
    a=np.float32(im)
    mid=np.median(a.reshape(-1,3),axis=0)
    # Retain local paint loss and damp stains while removing exposure and sunset colour.
    return np.uint8(np.clip(np.array(target)+(a-mid)*contrast,9,239))

def clean_vertical(im,positions):
    mask=np.zeros(im.shape[:2],np.uint8)
    for center,half in positions:
        x=int(im.shape[1]*center);w=max(1,int(im.shape[1]*half))
        mask[:,max(0,x-w):x+w+1]=255
    return cv2.inpaint(im,mask,8,cv2.INPAINT_TELEA)

W,H=2048,128
plates=[]
for points,target,occlusions in [
    ([(58,32),(509,43),(510,82),(58,74)],(178,176,166),[(.19,.012),(.878,.011)]),
    ([(59,130),(522,134),(523,171),(59,169)],(171,171,162),[(.188,.010),(.494,.009)]),
    ([(61,221),(515,222),(517,260),(62,262)],(180,177,163),[]),
    ([(61,270),(516,264),(528,288),(60,290)],(200,188,157),[]),
]:
    plates.append(balance(clean_vertical(rect(144,points,W,H),occlusions),target,.91))

# Independent panes inside each old frame. Physical frames, recesses, reflections and awning braces are live.
def panes(rectangles):
    cells=[]
    for k,(x0,y0,x1,y1) in enumerate(rectangles):
        cells.append(rect(144,[(x0,y0),(x1,y0),(x1,y1),(x0,y1)],W//8,H))
    return np.concatenate(cells,axis=1)

dark=panes([(62,107,79,122),(97,106,111,121),(123,106,133,120),(218,108,230,124),
            (325,109,339,123),(355,111,365,125),(476,115,492,127),(499,114,510,124)])
clear=panes([(104,201,119,215),(125,201,139,214),(145,201,159,216),(184,201,196,215),
             (319,200,327,215),(389,201,402,216),(410,201,420,216),(428,200,438,216)])
plates += [np.uint8(np.clip(dark.astype('f')*.94+12,12,205)), np.uint8(np.clip(clear.astype('f')*.89+14,12,209))]
# Mild cloudy-day glass colours: the inset room is darker than the sky reflected in the pane.
for i in [4,5]:
    layer=plates[i].astype('f')
    luminance=layer@np.array([.27,.60,.13])
    plates[i]=np.uint8(np.clip((layer*.74+luminance[:,:,None]*.26)*.82+24,0,240))
Image.fromarray(np.vstack([plates[4],plates[5]])).resize((1024,256),Image.Resampling.LANCZOS).save(out/'facadeStudyWingGlass.jpg',quality=92,optimize=True)
# A seamless secondary panel material sampled on the shadow-free sides of 144/006.
# Mix the two scales before mirroring to avoid repeating a strong stain on adjacent panels.
grain=rect(144,[(324,140),(419,141),(420,167),(324,166)],512,213)
patina=rect(144,[(322,323),(416,321),(416,351),(322,355)],512,440)
higher=rect(144,[(320,41),(398,42),(397,77),(320,75)],512,440)
ly,lx=np.mgrid[0:440,0:512]
weight=(.5+.25*np.sin(lx/87.+ly/125.)+.19*np.cos(ly/110.-lx/49.))[:,:,None]
patina=patina*(1.-weight)+higher*weight
# Leave the hanging wires on the registered strips. Here they would repeat on every wall.
luma=cv2.cvtColor(np.uint8(patina),cv2.COLOR_RGB2GRAY)
lines=cv2.morphologyEx(luma,cv2.MORPH_BLACKHAT,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(31,23)))
remove=cv2.dilate(np.uint8(lines>8)*255,np.ones((5,5),np.uint8))
patina=cv2.inpaint(np.uint8(patina),remove,8,cv2.INPAINT_TELEA)
grain=cv2.resize(grain,(512,440))
micro=grain.astype('f')-cv2.GaussianBlur(grain,(0,0),7).astype('f')
paint=balance(np.uint8(np.clip(patina.astype('f')+micro*.58,0,255)),(179,178,166),.78)
tile=np.vstack([np.hstack([paint,paint[:,::-1]]),np.hstack([paint[::-1],paint[::-1,::-1]])])
Image.fromarray(tile).save(out/'facadeStudyCladding.jpg',quality=92,optimize=True)
atlas=np.vstack(plates)
Image.fromarray(atlas).save(out/'facadeStudyMarine.jpg',quality=94,optimize=True)

# Use only the window area. The reference porch beams and shadows are represented by the mesh.
for name,coords,target in [
 ('Upper',[(396,159),(587,172),(586,195),(394,183)],(113,122,122)),
 ('Lower',[(391,229),(546,237),(545,250),(388,244)],(89,100,103))]:
    shot=balance(rect(125,coords,1024,132),target,.75)
    Image.fromarray(shot).save(out/f'facadeStudySouth{name}.jpg',quality=93,optimize=True)
# A span of the glazed two-level gallery in 031. Palms and the concrete piers are outside this strip.
gallery=balance(rect(31,[(376,216),(428,215),(426,272),(377,273)],320,360),(65,73,72),.73)
Image.fromarray(gallery).save(out/'facadeStudyLoggia.jpg',quality=92,optimize=True)
# At the landward face, the diffuse backing alternates milky infills with translucent bays.
onshore=rect(26,[(132,225),(250,215),(250,233),(132,246)],896,128)
onshore=clean_vertical(onshore,[(.494,.015),(.711,.016)])
Image.fromarray(balance(onshore,(143,155,153),.81)).save(out/'facadeStudyInlandGlass.jpg',quality=94,optimize=True)
# The cobalt front emblem is a relief mounted on the building. Trace its contour from the clear view 031.
photo=images[31];scale=photo.shape[1]/840
x0,y0,x1,y1=np.round(np.array([540,195,591,231])*scale).astype(int)
crop=photo[y0:y1,x0:x1];r,g,b=crop.astype('f').transpose(2,0,1)
mask=np.uint8((b-r>32)&(b-g>2)&(g-r>12))*255
mask=cv2.morphologyEx(mask,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8))
contour=max(cv2.findContours(mask,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)[0],key=cv2.contourArea)
line=cv2.approxPolyDP(contour,1.2,True).reshape(-1,2);x,y,w,h=cv2.boundingRect(contour)
normalized=np.round((line-[x,y]) / w,4).tolist()
(out/'facadeStudyEmblem.json').write_text(json.dumps(normalized,separators=(',',':'))+'\n','utf8')
