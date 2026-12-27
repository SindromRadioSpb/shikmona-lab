"""Build the tidal shelf, photographed pool and lace of breaking surf for the 3-D harbor.
Source image: Or Bialik, 22 Oct 2025, Wikimedia Commons, CC0 (see harbor/CREDITS.md).
Run with Python, NumPy, Pillow and OpenCV. Coordinates use the existing harbor frame in metres.
The photographed pool rim is hand-traced. Camera and depths are visual estimates.
"""
from pathlib import Path
import math
import cv2
import numpy as np
from PIL import Image

ROOT=Path(__file__).resolve().parents[3]
OUTPUT=ROOT/'lab/tide/harbor'
source=np.asarray(Image.open(ROOT/'concepts/environment/sea/references/Or-Bialik-2025.jpg').convert('RGB'))
rng=np.random.default_rng(20260419)
def smooth(a,b,x):
    t=np.clip((x-a)/(b-a),0,1)
    return t*t*(3-2*t)
def noise(shape,scale):
    small=rng.normal(0,.45,(max(3,round(shape[0]/scale)),max(3,round(shape[1]/scale)))).astype(np.float32)
    return cv2.resize(small,(shape[1],shape[0]),interpolation=cv2.INTER_CUBIC)
def field(x,z):
    return np.meshgrid(x.astype(np.float32),z.astype(np.float32))
def write_img(path,image):
    Image.fromarray(np.clip(image,0,255).astype(np.uint8)).save(OUTPUT/path)
# Perspective registration of the nearest basin. The horizon in the source is at y=269 of 720.
eye=np.array([81.,2.0,-119.])
yaw=np.array([-.49,.872])
yaw/=np.linalg.norm(yaw)
right=np.array([-yaw[1],yaw[0]])
pitch=math.atan2(91,720)
def project(x,z,plane):
    ahead=(x-eye[0])*yaw[0]+(z-eye[2])*yaw[1]
    side=(x-eye[0])*right[0]+(z-eye[2])*right[1]
    depth=np.maximum(.01,ahead*math.cos(pitch)-(plane-eye[1])*math.sin(pitch))
    high=ahead*math.sin(pitch)+(plane-eye[1])*math.cos(pitch)
    return (480+720*side/depth).astype(np.float32),(360-720*high/depth).astype(np.float32)
rim=np.array([[77,492],[129,472],[219,453],[231,429],[302,418],[409,419],[472,411],[536,424],[621,438],[699,450],[743,473],[779,502],[795,533],[765,559],[706,581],[648,603],[632,624],[579,640],[525,651],[491,655],[454,639],[405,632],[360,637],[303,648],[245,652],[208,628],[165,606],[128,580],[105,554]],np.int32)
basin=np.zeros((720,960),np.uint8)
cv2.fillPoly(basin,[rim],255)
# True-color photograph redressed for diffuse sky; camera-position projections are limited to
# the nearby slab so no distant people, boats, equipment or building end up on the ground.
SIZE=1024
x,z=field(np.linspace(67,91,SIZE),np.linspace(-129,-105,SIZE))
u,v=project(x,z,.24)
mask=cv2.remap(basin,u,v,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
inside=mask>128
dist=(cv2.distanceTransform((~inside).astype('uint8'),cv2.DIST_L2,5)-cv2.distanceTransform(inside.astype('uint8'),cv2.DIST_L2,5))*(24/(SIZE-1))
confidence=smooth(22,80,u)*smooth(15,75,960-u)*smooth(339,407,v)*smooth(0,25,683-v)
confidence*=1-smooth(1.7,4.2,dist)
# Separate coverage of the original photograph from the shape of the fractured shelf.
# The rock therefore continues with natural edges behind and beside the photographed basin.
rough=noise(x.shape,1.5)*.010+noise(x.shape,7)*.036+noise(x.shape,29)*.059
height=(-.52+.75*smooth(-.20,.09,dist)+rough+.055*np.sin(x*2.2+z*1.1)
        -.10*smooth(.62,1.7,dist))
height-=.12*(1-smooth(-.24,.21,dist))*(1-smooth(.2,1.9,-dist))
variable=dist+noise(x.shape,45)*.96+noise(x.shape,19)*.39+.38*np.sin(x*.77+z*.45)
protect=1-smooth(2.3,4.5,variable)
height-=.22*smooth(1.4,3.5,variable)
# Store rectified albedo and geometry mask with identical map registration.
# Keep source-detail resolution for the pool floor and vertical rim. The external
# scene shader projects this limited crop onto the displaced mesh in three dimensions.
Image.fromarray(source[496:1140]).save(OUTPUT/'shore-pool.jpg',quality=96,subsampling=0)
# Field sample from within the basin. Retain the relative sizes of coarse sand
# and pebble grains while suppressing the direct sun patch in the albedo.
bed_src=np.float32([[267,477],[628,461],[681,531],[247,580]])*(1600/960)
bed_dst=np.float32([[0,0],[767,0],[767,383],[0,383]])
gravel=cv2.warpPerspective(source,cv2.getPerspectiveTransform(bed_src,bed_dst),(768,384),flags=cv2.INTER_CUBIC).astype('f')
local_light=cv2.GaussianBlur(gravel,(0,0),17)
gravel=np.clip((gravel-local_light)*.82+np.float32([112,119,105])+(local_light-local_light.mean(axis=(0,1)))*.20,0,255)
gravel=np.concatenate([gravel,gravel[:,::-1]],axis=1);gravel=np.concatenate([gravel,gravel[::-1]],axis=0)
Image.fromarray(gravel.astype(np.uint8)).resize((1024,512),Image.Resampling.LANCZOS).save(OUTPUT/'shore-native-bed.jpg',quality=94)
write_img('shore-pool-shape.png',np.dstack([(height+1.6)/2.4,confidence,protect])*255)
# Dry kurkar surface samples. Each quadrilateral is confined to bare native rock.
samples=[]
for corners in [[[693,406],[811,409],[844,443],[746,435]],[[854,485],[934,469],[949,520],[885,554]],[[13,683],[109,678],[177,704],[23,717]]]:
    points=np.float32(corners)*(1600/960)
    hom=cv2.getPerspectiveTransform(points,np.float32([[0,0],[383,0],[383,383],[0,383]]))
    sample=cv2.warpPerspective(source,hom,(384,384),flags=cv2.INTER_CUBIC).astype(np.float32)
    low=cv2.GaussianBlur(sample,(0,0),34)
    samples.append(sample-low*.55+np.array([158,140,105],np.float32)*.55)
a,b,c=samples
w=smooth(-.35,.35,noise(a.shape[:2],75))[:,:,None]
patch=c*.20+(a*w+b*(1-w))*.80
patch=np.concatenate([patch,patch[:,::-1]],axis=1);patch=np.concatenate([patch,patch[::-1]],axis=0)
write_img('shore-kurkar.jpg',patch)

# The mid-distance row of discontinuous dark ledges is distinct from the near
# basin, and belongs to the same southern photograph. Gate the rock traces in
# 960×720 reference coordinates before separating their dark, warm upper surfaces
# from blue water and bright foam. Only the resulting protrusions receive photo colour.
midX,midZ=field(np.linspace(51.,88.,832),np.linspace(-114.,-87.,608))
def reef_pixel(X,Z,Y):
    dx=X-81.;dy=Y-2.;dz=Z+119.
    along=np.maximum(.02,-.56220184*dx+.04164458*dy+.82595086*dz)
    return ((928.83+1179.88*(-.826668*dx-.56268998*dz)/along)*.6).astype('f'),((396.03-1179.88*(.02343299*dx+.99913249*dy-.03442624*dz)/along)*.6).astype('f')
mu,mv=reef_pixel(midX,midZ,.094)
gate=np.zeros((720,960),np.uint8)
shapes=[
 [(0,340),(38,341),(95,331),(172,327),(230,324),(311,327),(304,332),(177,333),(105,339),(53,348),(0,352)],
 [(14,351),(74,347),(119,346),(173,345),(220,341),(236,343),(190,350),(119,353),(40,358),(13,356)],
 [(337,337),(427,332),(483,331),(503,334),(478,337),(397,340),(345,341)],
 [(503,331),(553,326),(596,326),(649,329),(652,333),(599,335),(542,337),(484,337)],
 [(672,321),(688,319),(706,321),(716,325),(712,329),(692,326),(675,325)],
 [(739,335),(811,330),(848,330),(906,324),(959,324),(959,334),(909,337),(829,336),(768,340)],
 [(865,341),(907,337),(959,335),(959,350),(928,350),(882,348),(850,347)],
 [(502,358),(519,353),(536,353),(546,359),(537,362),(507,363)],
 [(623,374),(654,363),(676,362),(720,367),(745,368),(756,376),(738,379),(705,376),(674,377),(634,381)],
 [(792,373),(815,368),(850,368),(877,372),(897,380),(876,384),(843,383),(815,386),(781,383)],
 [(302,381),(335,376),(363,377),(381,382),(403,382),(411,391),(385,394),(355,391),(323,390),(300,390)]
]
for shape in shapes:cv2.fillPoly(gate,[np.int32(shape)],255)
midRgb=cv2.remap(source,mu*5/3,mv*5/3,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).astype('f')
r,g,b=midRgb.transpose(2,0,1);luma=.3*r+.57*g+.13*b
roi=cv2.remap(gate,mu,mv,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)>128
warm=(r/(b+1)>.88)&(g-r<15)
dark=(luma<98)&(r/(b+1)>.75)
midMask=(roi&(warm|dark)&(luma<175)).astype(np.uint8)
midMask=cv2.morphologyEx(midMask,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8))
_,labels,stats,_=cv2.connectedComponentsWithStats(midMask)
select=stats[:,cv2.CC_STAT_AREA]>6;select[0]=False
midMask=select[labels].astype(np.uint8)
outside=cv2.distanceTransform(1-midMask,cv2.DIST_L2,5)
distance=(cv2.distanceTransform(midMask,cv2.DIST_L2,5)-outside)*.0445
crest=.082+.085*smooth(0,.52,distance)+.032*noise(midX.shape,9)+.018*noise(midX.shape,2)
midHeight=-.26+(.26+crest)*smooth(-.092,.027,distance)
midConfidence=(1-smooth(.10,.41,-distance))
replaced=smooth(302,321,mv)*(1-smooth(389,402,mv))*smooth(-8,36,mu)*(1-smooth(925,968,mu))
replaced*=1-smooth(.18,1.18,-distance)
write_img('shore-outcrop.png',np.dstack([(midHeight+.36)/.69,midConfidence,replaced])*255)

# Tidal shelves: low fractured bands interrupted by scoured channels; the two much larger
# shoreline draw calls share this height atlas with the water to keep whitewater attached.
size=1536
x,z=field(np.linspace(-80,220,size),np.linspace(-150,150,size))
fine=noise(x.shape,2);medium=noise(x.shape,16);wide=noise(x.shape,85)
edge=-6.4+.022*z+4.9*np.sin((111-z)*.105+.38)+2.5*np.sin((111-z)*.34+.15)
along=x-edge
ribbons=np.minimum(abs(along-1.2+wide*2.0)-4.2,abs(along-8.8+np.sin(z*.14)*2)-2.6)
gap=1-smooth(12,26,np.abs(z)) # clear the enclosed institute footprint
feature=-ribbons+medium*1.6+fine*.38+wide*1.7-gap*15
# The southern tip of the headland, where the source photograph's pool is re-created.
head=76-(z+117)*.47+3*np.sin((z+117)*.09)
bands=np.minimum(abs(x-head-2)-6.5,abs(x-head-11.5+np.sin(z*.14)*1.7)-2.1)
headFeature=-bands+medium*3.25+fine*.68+wide*2.8-3.4-2.5*np.sin(z*.31+x*.14)
headFeature=np.minimum(headFeature,np.minimum(z+145,-63-z)*.40)
feature=np.maximum(feature,headFeature)
cuts=noise(x.shape,24)+noise(x.shape,7)*.25
feature-=np.maximum(0,cuts-.16)*5.2
h=-.69+.91*smooth(-.72,.28,feature)+wide*.105+medium*.06+fine*.033
h-=.15*smooth(.1,1.4,np.abs(np.sin(z*.72+x*.26+medium*.35)))*smooth(.4,1.,feature)
h-=smooth(45,64,x)*(.18+.11*np.sin(z*.24+wide*.8))
h-=.11+.14*smooth(1.0,11.,along)+.045*np.cos(z*.26+x*.83)
h+=.16*wide+.075*medium
shoal=np.exp(-np.maximum(-feature,0)/3.8)
shelter=np.clip(shoal*.45+.25*smooth(0,4,-feature)*shoal,0,1)
near=-1.57+(.87+.20*medium)*np.exp(-np.maximum(-feature,0)/7)
h=np.where(feature<-.72,np.minimum(h,near),h)
# Project map-frame ground controls into Eldadi's source frame. The only observed
# quantities are water colour, the instantaneous position of breakers and exposed
# stone. Approximate depths below are used to render refraction, not as survey data.
aerial=np.array(Image.open(ROOT/'concepts/environment/sea/references/Eldar-Eldadi-2021.jpg').convert('RGB'))
from photo_geometry import toWorld,map_to_scene
corners=np.float32([[0,0],[999,0],[999,666],[0,666]])
foot=[]
for pixel in corners:
    east,_,north=toWorld(pixel,0)
    foot.append(map_to_scene(east,north))
sea_to_photo=cv2.getPerspectiveTransform(np.float32(foot),corners)
uv=cv2.perspectiveTransform(np.dstack([x,z]),sea_to_photo)
u,v=uv[:,:,0],uv[:,:,1]
def onto_map(raster):
    return cv2.remap(raster,u,v,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
factor=2.4
source_small=cv2.resize(aerial,(2400,1601),interpolation=cv2.INTER_AREA).astype('f')
def detail_to_map(raster):
    return cv2.remap(raster,u*factor,v*factor,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
visible=np.zeros((667,1000),np.uint8)
shoreline=[(999,452),(941,450),(875,446),(790,438),(731,428),(659,406),(606,389),
           (568,365),(541,350),(530,337),(552,334),(582,327),(581,280),(569,235),
           (526,226),(507,228),(505,196),(483,196),(481,214),(430,220),(418,233),
           (423,261),(366,266),(319,274),(276,280),(235,287),(204,288),(180,279),
           (153,277),(108,282),(64,283),(30,277),(0,272)]
cv2.fillPoly(visible,[np.int32([(0,0),(999,0)]+shoreline)],255)
edgeDist=cv2.distanceTransform(visible,cv2.DIST_L2,5)
confidence=onto_map(smooth(0,4,edgeDist))*smooth(0,13,u)*smooth(0,13,999-u)*smooth(0,7,v)
# Brightness relative to neighbouring water distinguishes breaking foam from light sand.
r,g,b=source_small.transpose(2,0,1)
light=.31*r+.56*g+.13*b
average=cv2.GaussianBlur(light,(0,0),7*factor)
white=smooth(101,192,r)*(.28+.72*smooth(0,32,light-average))*smooth(.50,.82,r/(b+1))
waveEnvelope=cv2.GaussianBlur(white,(0,0),2.1*factor)
breaker=detail_to_map(np.clip(.66*waveEnvelope+.95*white,0,1))*onto_map(smooth(.5,4,edgeDist))
bank=cv2.GaussianBlur(np.clip((r/(b+1)-.33)/.58,0,1),(0,0),3.1*factor)
bank=detail_to_map(bank)
exposed=onto_map(1-smooth(3,10,edgeDist))*detail_to_map(smooth(.97,1.14,r/(b+1)))*smooth(.13,.75,medium+.45)
# The separate southern low-angle reference includes the near basin, at another tide.
# Keep the registered field local to the extent of the water photographed in 2021.
nearPool=1-smooth(28,55,np.hypot(x-80,z+118))
weight=confidence*(1-nearPool)
survey_floor=-1.53+1.19*bank+.20*wide+.08*medium
survey_floor=np.minimum(-.24,survey_floor)
survey_floor=np.maximum(survey_floor,-1.3+1.18*breaker)
survey_floor=survey_floor*(1-exposed)+(.09+fine*.037)*exposed
# Fade any inferred outer ribbon below the water as it approaches the edge
# of the registered photo; otherwise the crop produces an exposed rectangular lip.
north=smooth(18,47,z)
h-=north*(.31+.14*wide)
h=h*(1-weight)+survey_floor*weight
shoal=shoal*(1-weight)+np.clip(.09+.65*bank+.65*breaker,0,1)*weight
shelter=shelter*(1-weight)+(.14+.19*bank)*weight
def from_mid(m):
    return cv2.remap(m,(x-51.)/37.*831,(z+114.)/27.*607,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
midW=from_mid(replaced)
h=h*(1-midW)+from_mid(midHeight)*midW
shoal=shoal*(1-midW)+midW*(.59+.41*from_mid(midConfidence))
shelter=shelter*(1-midW)+.70*midW
write_img('shore-observation.png',np.dstack([breaker,bank,weight])*255)
write_img('shore-relief.png',np.dstack([(h+1.6)/2.4,shoal,shelter])*255)
# Wrapped foam lace; deform Voronoi cell boundaries and tear them into clusters.
size=512
py,px=np.mgrid[:size,:size].astype(np.float32)
p=2*math.pi/size
X=px*12/size+.40*np.sin(p*(2*px+py))+.22*np.sin(p*(5*py-px))
Y=py*12/size+.60*np.sin(p*(px-2*py))+.14*np.sin(p*(7*px+py))
X+=.23*np.sin(p*(8*px+3*py))+.115*np.sin(p*(19*py+6*px))+.05*np.cos(p*(33*px+7*py))
Y+=.25*np.cos(p*(5*py-7*px))+.125*np.sin(p*(21*px-3*py))+.06*np.cos(p*(36*py-6*px))
seeds=rng.uniform(.10,.90,(12,12,2))
def webbing(x,y):
    ix=np.floor(x).astype(int);iy=np.floor(y).astype(int)
    first=np.full(x.shape,20.);second=first.copy()
    for a in [-1,0,1]:
        for b in [-1,0,1]:
            s=seeds[(ix+a)%12,(iy+b)%12]
            d=(ix+a+s[:,:,0]-x)**2+(iy+b+s[:,:,1]-y)**2
            second=np.minimum(second,np.maximum(first,d));first=np.minimum(first,d)
    return np.sqrt(second)-np.sqrt(first)
gap=webbing(X,Y);small=webbing(2*X,2*Y)
tear=.5+.20*np.sin(p*(3*px+py))+.18*np.cos(p*(px-5*py))+.093*np.sin(p*(9*px+py))
foam=(1-smooth(.024,.13,gap))*.84+(1-smooth(.016,.086,small))*.28
write_img('shore-foam.png',np.dstack([foam*(.37+.63*tear),tear,1-smooth(.09,.39,gap)])*255)
# CC BY-SA 4.0, Eldar Eldadi, 2021. Sample open sea and breakers only, without
# the building, shadows, beach or skyline. Layer the tiles dynamically in WebGL.
def crop(x0,y0,x1,y1):
    k=aerial.shape[1]/980.
    return aerial[round(y0*k):round(y1*k),round(x0*k):round(x1*k)]
def periodic(a):
    # Periodic-plus-smooth decomposition removes four edge discontinuities without mirrored waves.
    a=a.astype(np.float64);h,w=a.shape[:2]
    edges=np.zeros_like(a)
    edges[0]=a[-1]-a[0];edges[-1]=-edges[0]
    edges[:,0]+=a[:,-1]-a[:,0];edges[:,-1]-=a[:,-1]-a[:,0]
    den=2*np.cos(2*np.pi*np.arange(h)[:,None]/h)+2*np.cos(2*np.pi*np.arange(w)[None,:]/w)-4
    den[0,0]=1
    fr=np.fft.fft2(edges,axes=(0,1))/den[:,:,None];fr[0,0]=0
    return a-np.fft.ifft2(fr,axes=(0,1)).real
sea=periodic(cv2.resize(crop(556,9,967,205),(1024,512),interpolation=cv2.INTER_AREA))
sea=sea.mean(axis=(0,1))+(sea-sea.mean(axis=(0,1)))*1.38
Image.fromarray(np.uint8(np.clip(sea,0,255))).save(OUTPUT/'shore-offshore.jpg',quality=96)
# Whitewater: isolate the foam rather than importing a fixed photograph of water.
spray=cv2.resize(crop(656,313,728,342),(512,256),interpolation=cv2.INTER_CUBIC).astype(np.float32)
lum=spray@np.array([.30,.57,.13],np.float32)
foamDetail=periodic(np.dstack([smooth(73,160,lum),smooth(86,183,lum),smooth(109,195,lum)])*255)
# Blue carries the small directional glints of Bialik's shallow water, separately
# from Eldadi's breaking surf. Both are advected on the live water normals.
riffle=source[578:644,14:566]
micro=cv2.resize(riffle,(512,256),interpolation=cv2.INTER_CUBIC).astype('f')@np.float32([.3,.57,.13])
micro=np.tanh((micro-cv2.GaussianBlur(micro,(0,0),9))/19.)
foamDetail[:,:,2]=periodic(np.dstack([micro,micro,micro]))[:,:,0]*109+128
write_img('shore-spindrift.png',foamDetail)
print('Prepared co-registered shoals, projected pool, kurkar and foam.')
