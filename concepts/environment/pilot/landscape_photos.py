"""Prepare the projective photo and albedo crops for the Shikmona landscape."""
import cv2
import numpy as np
from PIL import Image,ImageDraw
from pathlib import Path
ROOT=Path(__file__).resolve().parents[3]
OUT=ROOT/'lab/tide/harbor'
REF=ROOT/'concepts/environment/sea/references'
control=np.float32([[-58,-109],[26,-86],[-12,-49],[-64,-129]])
pixels=np.float32([[552,550],[308,424],[495,405],[537,606]])
transform=cv2.getPerspectiveTransform(control,pixels)
crowns=[(366,395,5),(378,381,5.8),(410,349,4.4),(420,355,4),(481,362,5.2),(498,377,5.8),(507,393,4),(518,413,4.8),(531,430,5.5),(482,436,5),(452,449,5.5),(425,450,5),(407,452,7),(386,440,4),(358,425,4.3),(506,475,6),(538,491,4),(566,518,4),(697,512,6.1),(839,516,6.5)]

def yard_positions():
    inverse=np.linalg.inv(transform)
    points=[]
    for u,v,height in crowns:
        x,z=cv2.perspectiveTransform(np.float32([[[u,v+2.2]]]),inverse)[0,0]
        points.append([round(float(x),1),round(float(z),1),height])
    return points

def hillside():
    frame=Image.open(REF/'Or-Bialik-2025.jpg').convert('RGBA')
    land=Image.new('L',frame.size);brush=ImageDraw.Draw(land)
    brush.polygon([(1085,330),(1103,330),(1125,328),(1157,324),(1185,323),(1208,319),(1228,317),(1255,322),(1277,318),(1292,309),(1313,313),(1337,313),(1355,313),(1362,302),(1386,299),(1394,315),(1416,316),(1448,317),(1478,318),(1502,323),(1524,309),(1549,308),(1570,304),(1588,295),(1599,296),(1599,433),(1572,432),(1540,431),(1500,431),(1463,430),(1438,428),(1408,426),(1394,413),(1373,414),(1350,414),(1334,411),(1311,402),(1287,405),(1266,416),(1235,416),(1206,410),(1173,410),(1150,409),(1131,409),(1131,378),(1128,364),(1085,359)],fill=255)
    # Exclude the foreground palm crowns; they belong to the near equipment yard.
    brush.polygon([(1250,311),(1330,299),(1335,328),(1321,359),(1303,368),(1303,415),(1285,417),(1283,372),(1262,390),(1249,383),(1258,353),(1236,338)],fill=0)
    dist=cv2.distanceTransform((np.asarray(land)>0).astype('uint8'),cv2.DIST_L2,5)
    frame.putalpha(Image.fromarray(np.uint8(np.clip(dist/5,0,1)*255)))
    frame.crop((1070,275,1600,443)).save(OUT/'landscapeHillside.png',optimize=True)

def flat_photos():
    photo=np.asarray(Image.open(REF/'Eldar-Eldadi-2021.jpg').convert('RGB'))
    ph,pw=photo.shape[:2]
    X,Z=np.meshgrid(np.linspace(196,-172,1472,dtype='f'),np.linspace(103,-205,1232,dtype='f'))
    q=cv2.perspectiveTransform(np.dstack((X,Z)),transform)
    uv=lambda array: cv2.remap(array,q[:,:,0],q[:,:,1],cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
    source=cv2.remap(photo,(q[:,:,0]*pw/1000).astype('f'),(q[:,:,1]*ph/667).astype('f'),cv2.INTER_AREA,borderMode=cv2.BORDER_REPLICATE)
    mask=Image.new('L',(1000,667),0);brush=ImageDraw.Draw(mask)
    brush.polygon([(0,301),(60,303),(122,309),(209,309),(275,317),(287,350),(343,354),(390,345),(415,355),(460,348),(503,347),(544,390),(633,418),(712,433),(805,452),(930,471),(999,473),(999,665),(0,665)],fill=255)
    land_mask=mask.copy()
    brush.polygon([(546,396),(599,403),(637,437),(678,448),(687,501),(625,524),(565,511),(559,461)],fill=0)
    for cx,cy,r in [(366,395,15),(378,381,13),(410,349,12),(420,355,10),(481,362,15),(498,377,12),(507,393,13),(518,413,12),(531,430,12),(482,436,14),(452,449,15),(425,450,14),(407,452,16),(386,440,13),(358,425,14),(506,475,13),(538,491,11),(566,518,10),(697,512,17),(839,516,18)]:
        brush.ellipse((cx-r,cy-r,cx+r,cy+r),fill=0)
    removed=cv2.subtract(np.asarray(land_mask),np.asarray(mask))
    thumb=np.asarray(Image.fromarray(photo).resize((1000,667),Image.Resampling.LANCZOS))
    restored=cv2.inpaint(thumb,removed,5,cv2.INPAINT_TELEA)
    fill=uv(cv2.GaussianBlur(removed,(9,9),2)).astype('f')[:,:,None]/255
    source=(source*(1-fill)+uv(restored)*fill)/255
    alpha=np.clip(cv2.distanceTransform((uv(np.asarray(land_mask))>65).astype('uint8'),cv2.DIST_L2,5)/20,0,1)
    alpha*=np.clip(np.minimum.reduce([X+172,196-X,Z+205,103-Z])/7,0,1)
    tone=np.clip(source,0,1)**1.18
    tone=(tone*.82+tone.mean(axis=2,keepdims=True)*.18)*np.array([.84,.89,.90])
    Image.fromarray(np.dstack((tone*255,alpha*255)).astype('uint8')).save(OUT/'landscapeCourt.png',optimize=True)
    tile=photo[int(ph*.618):int(ph*.789),int(pw*.033):int(pw*.207)]
    tile=cv2.resize(tile,(600,600),interpolation=cv2.INTER_AREA).astype('f')/255
    tile=np.clip((tile-cv2.GaussianBlur(tile,(0,0),32))*.76+np.array([.34,.345,.278]),0,1)
    tile=np.concatenate((tile,tile[:,::-1]),axis=1);tile=np.concatenate((tile,tile[::-1]),axis=0)
    Image.fromarray(np.uint8(tile*255)).resize((1024,1024),Image.Resampling.LANCZOS).save(OUT/'landscapeUnderstory.jpg',quality=92,optimize=True)
    return photo[int(ph*.658):int(ph*.767),int(pw*.011):int(pw*.232)].astype('f')/255

if __name__=='__main__':
    flat_photos();hillside()
def foliage_atlas():
    atlas=Image.open(OUT/'foliage.png').convert('RGBA')
    cache=ROOT/'build/harbor-geodata/foliage/wild_rooibos_bush'
    for i in range(2):
        view=Image.open(cache/f'brush-{i}.png').convert('RGBA')
        view=view.crop(view.getchannel('A').point(lambda a:255 if a>8 else 0).getbbox())
        view.thumbnail((374,374),Image.Resampling.LANCZOS)
        x=384*i
        atlas.paste((0,0,0,0),(x,384,x+384,768))
        atlas.paste(view,(x+(384-view.width)//2,765-view.height))
    atlas.save(OUT/'landscapeCanopies.png',optimize=True)