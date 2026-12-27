"""Prepare the outer concrete and roof maps from local and CC0 source scans."""
from pathlib import Path
import io
import urllib.request
import numpy as np
from PIL import Image
import cv2

out = Path(__file__).resolve().parent
for part in ('diff', 'nor_gl', 'rough'):
    name = f'bitumen_{part}_1k.jpg'
    url = f'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/bitumen/{name}'
    req = urllib.request.Request(url, headers={'User-Agent':'MetrologyLab educational reconstruction'})
    with urllib.request.urlopen(req, timeout=30) as response:
        im = Image.open(io.BytesIO(response.read())).convert('RGB')
    if part == 'diff':
        lum = np.asarray(im, dtype=float) @ np.array([.30, .56, .14])
        color = (lum / np.median(lum))[:, :, None] ** .47 * np.array([151, 145, 132])
        im = Image.fromarray(np.uint8(np.clip(color, 0, 255)))
    im.save(out / f'campus-bitumen-{part}.jpg', quality=90, optimize=True)
im = np.asarray(Image.open(out / 'concrete_wall_006-diff.jpg').convert('RGB'), dtype=float)
grays = im @ np.array([.30, .56, .14])
mapped = (grays / np.median(grays))[:, :, None] ** .50 * np.array([177, 175, 166])
mapped += .16 * (im - np.median(im, axis=(0, 1)))
Image.fromarray(np.uint8(np.clip(mapped, 0, 255))).save(out / 'campus-concrete.jpg', quality=91, optimize=True)

# Rectify only the inset glazing of the actual CC0 southern elevation.
# Coordinates refer to the full 1600 by 1200 photograph by Or Bialik.
reference = Path(__file__).resolve().parents[3] / 'concepts/environment/sea/references/Or-Bialik-2025.jpg'
src = np.asarray(Image.open(reference).convert('RGB'))
def rectified(name, corners, size):
    points = np.asarray(corners, np.float32)*.5 + np.array([740,210], np.float32)
    w,h = size
    target = np.array([[0,0],[w-1,0],[w-1,h-1],[0,h-1]],np.float32)
    plate = cv2.warpPerspective(src,cv2.getPerspectiveTransform(points,target),size,flags=cv2.INTER_CUBIC)
    # Retain interior contrasts but suppress the sunny sky colour and camera exposure.
    luma = plate @ np.array([.26,.58,.16])
    lum = ((luma / 255)**.80 * 126. + 10.)[:, :, None]
    color = lum * np.array([.96,1.,1.016]) + (plate-luma[:,:,None])*.23
    Image.fromarray(np.uint8(np.clip(color,0,255))).save(out / ('campus-'+name+'.jpg'),quality=93,optimize=True)
rectified('upper-bays', [(217,240),(424,250),(422,275),(215,270)], (384,72))
rectified('lower-bays', [(214,314),(415,321),(413,350),(212,350)], (384,72))
rectified('gallery', [(517,247),(616,249),(614,307),(518,307)], (224,144))

# The aerial finish is an adaptation of Eldar Eldadi's 2021 Haifa image (CC BY-SA 4.0).
# Obtain a shallow, texture-only clean patch of the roof. Mask the remaining antennas
# and their long shadows, then use the CC0 material only for fine multi-scale grain.
aerial_path = reference.with_name('Eldar-Eldadi-2021.jpg')
aerial = np.asarray(Image.open(aerial_path).convert('RGB'))
corners = np.float32([[624,215],[834,198],[928,399],[603,423]])+np.float32([2090,1010])
target = np.float32([[0,0],[511,0],[511,511],[0,511]])
roof = cv2.warpPerspective(aerial,cv2.getPerspectiveTransform(corners,target),(512,512),flags=cv2.INTER_CUBIC)
patch = roof[344:498,190:466].copy()
mask = np.zeros(patch.shape[:2],np.uint8)
for a,b,r in [((336,418),(388,362),13),((206,435),(229,418),8),((243,474),(257,460),7)]:
 cv2.line(mask,(a[0]-190,a[1]-344),(b[0]-190,b[1]-344),255,r)
patch = cv2.inpaint(patch,mask,9,cv2.INPAINT_TELEA)
patch = patch[0:121,19:134]  # entirely left of the antenna's long hard-edged shadow
tile = cv2.resize(np.vstack((np.hstack((patch,patch[:,::-1])),np.hstack((patch[::-1],patch[::-1,::-1])))),(1024,1024),interpolation=cv2.INTER_CUBIC)
grit = np.asarray(Image.open(out/'campus-bitumen-diff.jpg'),dtype=float)
fine = grit - cv2.GaussianBlur(grit,(0,0),6)
final = np.clip(tile.astype(float)*.81 + fine*.65,0,255)
Image.fromarray(final.astype('uint8')).save(out/'campus-aerial-roof.jpg',quality=92,optimize=True)
# Register a second image to the four surveyed corners of the principal roof.
# This sheet is a whole-plane diffuse observation. Opaque apparatus is reconstructed in 3D.
points=np.float32([[529,109],[664,86],[709,185],[565,211]])*(1800/780)+np.float32([1400,1000])
plane=cv2.warpPerspective(aerial,cv2.getPerspectiveTransform(points,target),(512,512),flags=cv2.INTER_CUBIC)
obstruction=np.zeros((512,512),np.uint8)
masks=[
 [(0,0),(381,0),(375,24),(246,33),(218,74),(204,111),(160,131),(52,151),(0,149)],
 [(118,77),(365,72),(391,95),(373,145),(219,156),(148,132),(112,121)],
 [(95,148),(339,158),(391,173),(384,238),(351,253),(117,232),(83,212)],
 [(114,228),(218,234),(223,270),(116,262)],
 [(0,245),(63,252),(77,294),(128,308),(178,321),(188,373),(207,392),(207,421),(174,435),(128,453),(80,470),(0,469)],
 [(322,335),(343,293),(375,277),(400,277),(369,310),(342,345)],
 [(415,272),(411,243),(429,217),(466,190),(492,171),(512,162),(512,280)],
 [(0,450),(87,460),(241,475),(512,499),(512,512),(0,512)],
 [(475,0),(512,0),(512,512),(494,512),(472,420),(472,328),(482,282)],
 [(412,39),(450,40),(452,74),(419,84),(401,68)],
]
for poly in masks:cv2.fillPoly(obstruction,[np.int32(poly)],255)
for a,b,r in [((235,158),(263,137),9),((213,239),(235,220),11),((123,281),(139,266),7),
              ((217,340),(251,325),10),((247,393),(265,375),7),((335,165),(350,146),8)]:
 cv2.line(obstruction,a,b,255,r)
obstruction=cv2.dilate(obstruction,np.ones((7,7),np.uint8))
roof_luma=plane.astype(float)@np.array([.30,.56,.14])
obstruction[(roof_luma<147)|(roof_luma>226)]=255
obstruction=cv2.dilate(obstruction,np.ones((5,5),np.uint8))
good=1.-obstruction.astype(float)/255
# Smooth normalized interpolation of *only* unoccluded observations. It does not
# propagate masked fan shadows across the neighbouring repair, as directional inpainting can.
def fit_light(sigma):
 weight=cv2.GaussianBlur(good,(0,0),sigma)
 signal=cv2.GaussianBlur(plane.astype(float)*good[:,:,None],(0,0),sigma)
 return signal/np.maximum(weight[:,:,None],.00001),weight
near,confidence=fit_light(27)
far,_=fit_light(91)
fraction=np.clip(confidence/.2,0,1)[:,:,None]
low=near*fraction+far*(1-fraction)
alpha=cv2.GaussianBlur(obstruction.astype(float)/255,(0,0),2.15)[:,:,None]
alpha=np.maximum(alpha,(obstruction>0)[:,:,None])
corrected=low+np.clip(plane.astype(float)-low,-8.,8.)*(1.-alpha)
base=cv2.resize(corrected,(1024,1024),interpolation=cv2.INTER_CUBIC)*.81+fine*.35
Image.fromarray(np.uint8(np.clip(base,0,255))).save(out/'campus-registered-roof.jpg',quality=93,optimize=True)
