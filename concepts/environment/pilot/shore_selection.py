"""Build local study materials from the user's selected shore photographs.
Usage: python concepts/environment/pilot/shore_selection.py [folder with the selected JPEGs]
Stored colours are approximations of diffuse reflectance; a single photograph cannot
supply physical stone dimensions or calibrated roughness. No photographic sky or building
is included in these maps.
"""
import sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageOps

root = Path(__file__).resolve().parents[3]
input_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.home() / 'Downloads' / 'המכון לחקר ימים ואגמים, המרכז הימי' / 'Новая папка'
out = root / 'lab/tide/harbor'
rng = np.random.default_rng(4322)

def load(name):
    with Image.open(input_dir / (name + '.jpg')) as photo:
        return np.asarray(ImageOps.exif_transpose(photo).convert('RGB'))

def rectify(photo, thumb_width, quadrilateral, side):
    points = np.float32(quadrilateral) * photo.shape[1] / thumb_width
    dst = np.float32([(0, 0), (side-1, 0), (side-1, side-1), (0, side-1)])
    return cv2.warpPerspective(photo, cv2.getPerspectiveTransform(points, dst), (side, side), flags=cv2.INTER_CUBIC).astype('f')

def period(a):
    """Remove the visible edge jump while keeping the random spatial phase of grains."""
    a = a.astype('f')
    h, w = a.shape[:2]
    edge = np.zeros_like(a)
    edge[0] = a[-1] - a[0]
    edge[-1] = -edge[0]
    edge[:, 0] += a[:, -1] - a[:, 0]
    edge[:, -1] -= a[:, -1] - a[:, 0]
    freq = 2*np.cos(2*np.pi*np.arange(h)[:, None]/h) + 2*np.cos(2*np.pi*np.arange(w)[None, :]/w) - 4
    freq[0, 0] = 1
    drift = np.fft.fft2(edge, axes=(0,1)) / freq[:, :, None]
    drift[0, 0] = 0
    return (a-np.fft.ifft2(drift, axes=(0,1)).real).astype('f')

def albedo(a, target, amount=1.0):
    # Remove broad illumination from the photographed patch. Keep chipped rims,
    # shell particles and small pockets with their local tonal relationships.
    brightness = np.maximum(10., a @ np.float32([.27, .60, .13]))
    smooth = cv2.GaussianBlur(brightness, (0, 0), max(8, a.shape[0]*.045))
    field = np.clip(brightness / np.maximum(15., .75*smooth + .25*np.median(brightness)), .35, 1.8)
    chroma = a / brightness[:, :, None]
    chroma = chroma / np.maximum(.1, np.median(chroma, axis=(0, 1)))
    return period(np.float32(target)[None, None] * (.45+.55*chroma) * field[:, :, None]**amount)

def save(name, array, quality=94):
    im = Image.fromarray(np.clip(array, 0, 255).astype(np.uint8))
    im.save(out / name, quality=quality, optimize=True)

rock = load('022')
rock_face = rectify(rock, 472, [(141,314),(220,308),(242,378),(156,388)], 512)
rock_top = rectify(rock, 472, [(387,266),(446,242),(463,321),(389,342)], 512)
a = albedo(rock_face, (159,144,113), .93)
b = albedo(rock_top, (159,147,121), .84)
mask = cv2.resize(rng.random((6,6)).astype('f'), (512,512), interpolation=cv2.INTER_CUBIC)
stone = period(a * (.78-.49*mask[:,:,None]) + b * (.22+.49*mask[:,:,None]))
save('shore-selection-kurkar.jpg', stone)
grey = stone @ np.float32([.26,.59,.15])/255
dx = (np.roll(grey,-1,1)-np.roll(grey,1,1))*1.8
dy = (np.roll(grey,-1,0)-np.roll(grey,1,0))*1.8
n = np.stack((-dx,dy,np.ones_like(dx)), axis=-1)
n /= np.linalg.norm(n,axis=2,keepdims=True)
save('shore-selection-kurkar-normal.jpg', (n*.5+.5)*255)

sand = rectify(load('162'), 720, [(532,191),(640,179),(703,248),(509,260)], 768)
coarse = albedo(sand,(174,164,145), .84)
# Real sand-and-gravel mottling from the sheltered part of the beach in 125.
fine = rectify(load('125'),720,[(385,344),(530,339),(568,399),(347,397)],768)
fine = albedo(fine,(172,161,140), .89)
mixed = coarse*.78 + fine*.22
save('shore-selection-shingle.jpg', mixed)
bed = rectify(load('143'),720,[(379,287),(505,275),(562,366),(342,375)],512)
save('shore-selection-bed.jpg',albedo(bed,(122,114,89),.91))

# The near-sea information in 143 supplies *parameters*: directional surface slopes
# and transient bright crests. They are advected separately across the live water.
sea = rectify(load('143'),720,[(92,161),(622,144),(687,212),(37,228)],512)
crest = sea @ np.float32([.27,.60,.13])
crest = period(crest[:,:,None])[:,:,0]
deviation = (crest-cv2.GaussianBlur(crest,(0,0),4))/max(1.,crest.std())
broad = period(cv2.GaussianBlur(crest,(0,0),1.18)[:,:,None])[:,:,0]
sy,sx = np.gradient(broad)
q = lambda v: np.clip(v/max(.01,float(np.percentile(np.abs(v),96))),-1,1)
# Rectify the narrow wash in 162. Only the froth mask is sampled, animated along
# the model's actual shore normal. The land, water colour and horizon are excluded.
xx=np.broadcast_to(np.linspace(63.,336.,512,dtype='f'),(512,512))
yy=np.broadcast_to(np.linspace(-1,1,512,dtype='f')[:,None],(512,512))
line=np.interp(xx,[63,103,135,164,194,224,251,280,303,324,336],
  [266,255,249,247,239,231,221,213,205,200,198]).astype('f')
span=18.-(xx-63.)*.035
ref=load('162');factor=ref.shape[1]/720
swell=cv2.remap(ref,xx*factor,(line+yy*span)*factor,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).astype('f')
froth=np.clip((np.min(swell,axis=2)-150.)/82.,0,1)**1.3
froth*=np.clip((1.-np.abs(yy))*3.,0,1)
# Mirroring the tiny end margin prevents a sudden reset along the coast.
mix=np.linspace(0,1,32)
froth[:,:32]=froth[:,:32]*mix+froth[:,-32:]*(1-mix)
save('shore-selection-ripple.png',np.dstack((q(sx)*91+128,q(sy)*91+128,np.clip((deviation+.22)/1.6,0,1)*255,72.+froth*183.)))

# A rock channel with two asymmetrical shoulders, low tongues and smaller spent
# fragments. Its profile follows the shape in 022/140; absolute placement and
# depths are staged visual estimates. Coordinates belong to the common world.
x0,z0,w,h=25.,-79.,30.,29.
S=680
x,z=np.meshgrid(np.linspace(x0,x0+w,S,dtype='f'),np.linspace(z0,z0+h,S,dtype='f'))
def noise(grid):
    return cv2.resize(rng.uniform(-1,1,(grid,grid)).astype('f'),(S,S),interpolation=cv2.INTER_CUBIC)
fracture=noise(79);abrasion=noise(350);coherent=noise(16)
floor=-1.40+.09*coherent
upper=floor.copy()
def piece(cx,cz,rx,rz,top,angle,exponent,phase):
    global upper
    co,si=np.cos(angle),np.sin(angle)
    u=((x-cx)*co+(z-cz)*si)/rx
    v=(-(x-cx)*si+(z-cz)*co)/rz
    edge=(np.abs(u)**exponent+np.abs(v)**exponent)**(1/exponent)
    edge+=.081*np.sin(u*3.4+v*5.3+phase)+.05*fracture+.066*coherent
    y=floor + (top-floor)*np.maximum(0.,1.-np.clip(edge,0.,1.)**3)**.36
    joint=np.exp(-((u*.89+v*.24+.18*np.sin(v*2.0+phase)-.28)/.070)**2)
    y-=np.maximum(0,1.-edge)*joint*.23
    y+=(.046*fracture+.017*abrasion+.07*v)*np.clip(1-edge,0,1)
    upper=np.maximum(upper,y)
# Solve the front contour in a local pinhole view. The contact curve meets the sea
# plane; each upper contour is lifted onto a rounded shoulder, followed by an
# inferred landward face. This preserves the broken channel seen in photo 022.
eye_x,eye_y,eye_z=41.,1.10,-69.
forward=np.array([-41.,69.],dtype=float);forward/=np.linalg.norm(forward)
right=np.array([-forward[1],forward[0]])
focal=450.
pitch=np.arctan2(80.,focal)
cs,sn=np.cos(pitch),np.sin(pitch)
ahead=(x-eye_x)*forward[0]+(z-eye_z)*forward[1]
transverse=(x-eye_x)*right[0]+(z-eye_z)*right[1]
pixel_x=236.+focal*transverse/np.maximum(.04,ahead*cs+eye_y*sn)
mask=np.zeros((540,472),np.uint8)

def slope(y_px):
    vertical=(270.-y_px)/focal
    return (vertical*cs-sn)/(cs+vertical*sn)

def shoulder(top,foot,front_depth,back_depth,seed):
    # Input traces in the inspected 472-wide, orientation-correct preview.
    global upper
    a=np.float32(top);b=np.float32(foot)
    if a[0,0]!=b[0,0] or a[-1,0]!=b[-1,0]:raise ValueError('Contours must share endpoints')
    cv2.fillPoly(mask,[np.int32(top+list(reversed(foot)))],255)
    u=pixel_x+1.0*fracture
    front=-eye_y/slope(np.interp(u,b[:,0],b[:,1]))
    peak=front+front_depth
    crown=np.clip(eye_y+peak*slope(np.interp(u,a[:,0],a[:,1])),.025,1.44)
    front_rel=(ahead-front+.12)/(front_depth+.12)
    front_curve=np.sin(np.clip(front_rel,0,1)*np.pi*.5)**.68
    back_rel=(ahead-peak)/back_depth
    back_curve=np.maximum(0.,1.-np.clip(back_rel,0,1)**2.0)**.62
    flank=-.17+(crown+.17)*front_curve*back_curve
    # Irregular upper joints are directional seams rather than distributed dimples.
    grain=.038*coherent+.026*fracture+.009*abrasion
    fissure=np.exp(-((transverse*.64+ahead*.49+.06*np.sin(ahead*4.3)+seed)/.06)**2)
    flank+=grain-.085*fissure
    valid=(ahead>front-.12)&(ahead<peak+back_depth)&(u>a[0,0])&(u<a[-1,0])
    upper=np.maximum(upper,np.where(valid,flank,floor))

shoulder([(40,378),(59,317),(84,297),(105,278),(138,272),(165,269),(196,267),
          (218,272),(245,277),(265,281),(282,302),(294,309),(305,331),(313,345),(319,377)],
         [(40,430),(73,428),(113,421),(158,410),(208,407),(245,405),(273,401),(300,393),(319,377)],
         .31,1.24,-1.8)
shoulder([(-72,409),(-45,322),(-13,285),(11,281),(29,298),(48,305),(61,334),
          (83,348),(103,372),(132,394),(146,420)],
         [(-72,465),(-33,451),(0,443),(44,438),(76,436),(109,430),(146,420)],.22,.94,-.68)
shoulder([(325,367),(331,347),(344,327),(337,305),(341,288),(360,280),(382,274),
          (395,255),(406,242),(417,216),(435,193),(452,185),(470,169),(498,155),(521,170),(547,229),(561,335)],
         [(325,367),(343,381),(373,389),(399,400),(422,406),(460,411),(500,408),(540,397),(561,335)],.31,1.38,-3.65)
# Further back, smaller fractured hummocks interrupt the shallow water.
for shape in [(40.,-59.8,1.03,.54,.14,.48,3.3,.3),
              (37.3,-60.7,1.61,.61,.25,-.19,3.8,2.3),(42.,-59.7,.85,.71,.16,.35,2.7,-1)]:
    piece(*shape)

# Only the segmented exposed surfaces enter this native photographic finish.
# Outside the observed contours alpha is zero, including the protected water gap.
source_rgb=load('022').astype('f')
full_mask=cv2.resize(mask,(source_rgb.shape[1],source_rgb.shape[0]),interpolation=cv2.INTER_NEAREST)
inward=cv2.distanceTransform((full_mask>0).astype('uint8'),cv2.DIST_L2,5)
alpha=np.clip((inward-2.)/34.,0,1)
alpha=alpha*alpha*(3.-2.*alpha)
selected_color=np.clip(source_rgb*np.array([.78,.91,1.21],dtype='f')+np.array([.5,1.5,2.]),0,255)
rgba=np.dstack((selected_color,alpha*255)).astype('uint8')
# Dilation of valid colour prevents dark fringes in the mip levels at a silhouette.
valid_colour=alpha>.0
for _ in range(3):
    border=(cv2.dilate(valid_colour.astype('uint8'),np.ones((3,3),np.uint8))>0)&~valid_colour
    for k in range(3):
        rgba[:,:,k][border]=cv2.dilate(np.where(valid_colour,rgba[:,:,k],0),np.ones((3,3),np.uint8))[border]
    valid_colour|=border
rgba[:,:,:3][~valid_colour]=0
y0,y1=round(145/540*source_rgb.shape[0]),round(472/540*source_rgb.shape[0])
Image.fromarray(rgba[y0:y1]).save(out/'shore-selection-rock-face.png',optimize=True)
for i in range(39):
    cx=rng.uniform(27.0,51.5);cz=rng.uniform(-76,-51.5)
    if ((cx-39.4)/4.7)**2+((cz+65.7)/5.0)**2<1:continue
    r=rng.uniform(.29,.98)
    piece(cx,cz,r*rng.uniform(1.1,1.8),r*.63,rng.uniform(-.23,.25),
          rng.uniform(-1.0,.9),rng.uniform(2.2,3.8),rng.uniform(0,6))
influence=np.clip((upper+1.38)/.38,0,1)
slope=np.stack(np.gradient(upper,h/(S-1),w/(S-1)),axis=-1)
edge=np.clip(np.linalg.norm(slope,axis=2)*.64,0,1)
# Ground occlusion is strongest in the narrow slit and at the wet foot.
distance=cv2.distanceTransform((upper<.055).astype('uint8'),cv2.DIST_L2,5)*w/(S-1)
ambient=np.exp(-distance/.81)
# Non-zero alpha preserves the unrelated RGB information in premultiplied-image decoders.
save('shore-selection-bank.png',np.dstack(((upper+1.6)/2.4,influence,edge,.28+.72*ambient))*255)
print('Generated selected coastal material maps')
