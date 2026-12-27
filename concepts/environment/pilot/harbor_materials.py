"""Local texture preparation. Shore detail uses Or Bialik's CC0 Shikmona photograph."""
from pathlib import Path
from PIL import Image,ImageOps,ImageFilter,ImageEnhance
import numpy as np
root=Path(__file__).resolve().parents[3]
out=root/'lab/tide/harbor'
def pack_plants():
 # Each square starts at the root, which keeps trees in contact with sloping terrain.
 atlas=Image.new('RGBA',(768,768))
 cache=root/'build/harbor-geodata/foliage'
 for i,name in enumerate(['tree_small_02-0','tree_small_02-1','shrub_02-0','shrub_02-1']):
  view=Image.open(cache/(name+'.png')).convert('RGBA')
  view=view.crop(view.getchannel('A').point(lambda a:255 if a>8 else 0).getbbox())
  view.thumbnail((378,378),Image.Resampling.LANCZOS)
  atlas.paste(view,(i%2*384+(384-view.width)//2,i//2*384+382-view.height))
 atlas.save(out/'foliage.png',optimize=True)
if '--foliage' in __import__('sys').argv:
 pack_plants()
 raise SystemExit
ref=Image.open(root/'concepts/environment/sea/references/Or-Bialik-2025.jpg').convert('RGB')
# Crop the near kurkar shelf, avoiding the sky, people and water.
rock=ref.crop((1240,802,1510,905)).resize((512,256),Image.Resampling.LANCZOS)
rock=ImageEnhance.Color(rock).enhance(.43)
canvas=Image.new('RGB',(1024,512));canvas.paste(rock,(0,0));canvas.paste(ImageOps.mirror(rock),(512,0))
canvas.paste(ImageOps.flip(canvas.crop((0,0,1024,256))),(0,256))
canvas.save(out/'kurkar.jpg',quality=93)
# Eliminate a baked lighting gradient before tiling; retain fine local pores.
arr=np.asarray(canvas,dtype='f');blur=np.asarray(canvas.filter(ImageFilter.GaussianBlur(22)),dtype='f')
arr=np.clip(129+(arr-blur)*.76,0,255).astype('uint8')
canvas=Image.fromarray(arr);canvas.save(out/'kurkar.jpg',quality=92)
rng=np.random.default_rng(170)
n=512
ky,kx=np.meshgrid(np.fft.fftfreq(n),np.fft.rfftfreq(n),indexing='ij')
h=np.fft.irfft2((rng.normal(size=kx.shape)+1j*rng.normal(size=kx.shape))*np.exp(-((kx/.19)**2+(ky/.066)**2))*np.minimum(1,np.hypot(kx,ky)*35),s=(n,n))
dx=np.roll(h,1,1)-np.roll(h,-1,1);dy=np.roll(h,1,0)-np.roll(h,-1,0)
v=np.stack((dx/dx.std()*.28,dy/dy.std()*.17,np.ones_like(h)),axis=2);v/=np.linalg.norm(v,axis=2,keepdims=True)
Image.fromarray(((v*.5+.5)*255).astype('uint8')).save(out/'ripples.png')
