from pathlib import Path
import argparse
import cv2
import numpy as np
from PIL import Image

parser=argparse.ArgumentParser(description="Prepare local yard material swatches from the supplied Shikmona selection.")
parser.add_argument("source",type=Path,help="Directory containing the selected 037.jpg and 106.jpg.")
p=parser.parse_args()
out=Path(__file__).resolve().parents[3]/'lab/tide/harbor'

def crop(number,points,size):
    image=np.asarray(Image.open(p.source/number).convert('RGB'))
    scale=image.shape[1]/950.
    width,height=size
    dest=np.float32([[0,0],[width-1,0],[width-1,height-1],[0,height-1]])
    H=cv2.getPerspectiveTransform(np.float32(points)*scale,dest)
    return cv2.warpPerspective(image,H,size,flags=cv2.INTER_LANCZOS4)

def save(name,img):
    Image.fromarray(np.uint8(np.clip(img,0,255))).save(out/name,quality=94,optimize=True)

def tile(img,albedo,contrast):
    # Remove the directional cast of the sun/shade without flattening pores and aggregate.
    # Exclude photographed wires, seams and long cast shadows before repeating the grain.
    src=img.copy();g=cv2.cvtColor(src,cv2.COLOR_RGB2GRAY)
    med=cv2.medianBlur(g,15)
    dark=cv2.subtract(med,g);bright=cv2.subtract(g,med)
    mask=np.uint8((dark>10)|(bright>15))*255
    mask=cv2.dilate(mask,np.ones((3,3),np.uint8))
    img=cv2.inpaint(src,mask,5,cv2.INPAINT_TELEA).astype('f');gray=img@np.float32([.29,.55,.16])
    broad=cv2.GaussianBlur(gray,(0,0),15)
    variation=contrast*((gray-broad)*.70+(broad-broad.mean())*.25)
    neutral=np.float32(albedo)+variation[:,:,None]
    return np.concatenate([np.concatenate([neutral,neutral[:,::-1]],axis=1),np.concatenate([neutral[::-1],neutral[::-1,::-1]],axis=1)],axis=0)

# Visible green band on the exposed southern concrete section in 037. Keep only the intact lettering fragment.
sign=crop('037.jpg',[(690,380),(795,372),(796,405),(690,412)],(384,116)).astype('f')
sign*=np.float32([.86,1.01,1.15])
save('yardSurveyPaint.jpg',sign)
wall=crop('037.jpg',[(687,413),(797,407),(798,443),(687,447)],(256,128))
save('yardSurveyConcrete.jpg',tile(wall,[165,158,144],1.35))
asphalt=crop('106.jpg',[(441,465),(508,466),(531,511),(411,512)],(256,256))
save('yardSurveyAsphalt.jpg',tile(asphalt,[94,91,83],1.38))

# Actual two railway centrelines and public pedestrian crossing, in the DEM coordinate frame.
import xml.etree.ElementTree as ET
import math,json
base=out.parents[2]
osm=ET.parse(base/'build/harbor-map.osm').getroot()
lon,lat=34.9566967,32.8260582
nodes={n.get('id'):[round((lon-float(n.get('lon')))*111320*math.cos(math.radians(lat)),2),
                     round((float(n.get('lat'))-lat)*111132,2)] for n in osm.findall('node')}
rail_ids=('95924850','324067337');bridge_ids=('753012161','753012162','753012163')
lines={}
for way in osm.findall('way'):
    ident=way.get('id')
    if ident not in (*rail_ids,*bridge_ids):continue
    pts=[nodes[n.get('ref')] for n in way.findall('nd') if n.get('ref') in nodes]
    if ident in rail_ids:
        keep=[k for k,p in enumerate(pts) if math.hypot(*p)<1350]
        pts=pts[max(0,min(keep)-1):min(len(pts),max(keep)+2)]
    lines[ident]=pts
assert all(k in lines for k in (*rail_ids,*bridge_ids))
(out/'yardSurveyTransit.json').write_text(json.dumps({'tracks':[lines[k] for k in rail_ids],
    'bridge':[lines[k] for k in bridge_ids]},separators=(',',':')),'utf8')
