"""Metric, tileable droplet normals and salt / abrasion masks for the glazing.
Python 3, NumPy, OpenCV. Pure procedural fields, no downloaded inputs.
One tile spans 0.78 m. Water heights and coordinates are in pixels.
"""
from pathlib import Path
import cv2
import numpy as np
rng=np.random.default_rng(124198)
n=1024
y,x=np.mgrid[0:n,0:n].astype(np.float32)
def field(w,h):
    cells=rng.normal(0.,1.,(h,w)).astype(np.float32)
    return cv2.remap(cells,x*(w/n),y*(h/n),cv2.INTER_CUBIC,borderMode=cv2.BORDER_WRAP)

h=np.zeros_like(x)
run=field(8,5)
salt=field(12,8)*.28+field(55,26)*.25+field(206,110)*.18+field(410,280)*.08
salt+=field(152,9)*.17+field(430,12)*.17
for _ in range(120):
    x0=rng.uniform(0,n)
    y0=rng.uniform(0,n)
    radius=rng.uniform(.29,1.68)
    t=np.linspace(0,1,rng.integers(87,358),dtype=np.float32)
    yy=np.int32(y0+t*len(t))%n
    xx=np.int32(x0+np.sin(t*12+x0)*2.07+t*6+np.sin(t*6)*3.3)%n
    salt[yy,xx]-=.39
    h[yy,xx]=np.maximum(h[yy,xx],.031)
for _ in range(4810):
    i,j=rng.integers(n,size=2)
    if run[j,i]<-.64 and rng.random()<.79:continue
    r=.60+rng.random()**3*3.68
    w=rng.uniform(.76,1.03)
    height=rng.uniform(.81,1.62)
    left=np.arange(i-6,i+7)
    top=np.arange(j-10,j+11)
    dy=(top[:,None]-j)/(r*height)
    dx=(left[None,:]-i)/(r*w)+rng.uniform(-.25,.25)*dy
    dist=dy*dy+dx*dx*(1.-dy*.26)**2
    cap=np.maximum(0.,1.-dist)**.74
    sub=np.ix_(top%n,left%n)
    h[sub]=np.maximum(h[sub],cap*r*.48)
    salt[sub]+=.36*np.exp(-((dist-1.)/.26)**2)
cuts=np.zeros_like(h)
for _ in range(342):
    px,py=rng.integers(n,size=2)
    angle=rng.choice([np.pi*.53,np.pi*.02,rng.random()*np.pi])+rng.normal(0,.20)
    for dx in (-n,0,n):
        for dy in (-n,0,n):
            start=(int(px+dx),int(py+dy))
            length=10+rng.random()**4*122
            cv2.line(cuts,start,(int(px+dx+length*np.cos(angle)),int(py+dy+length*np.sin(angle))),float(rng.uniform(.17,.94)),1)
mask=np.clip(.50+.123*salt+.33*cuts,0,1)
def delta(axis):return (np.roll(h,-1,axis)-np.roll(h,1,axis))*.5
# Image Y grows downwards. Sampled UV V grows upwards.
rg=np.stack((delta(1),-delta(0)),axis=-1)
rg=rg/np.sqrt(1.+np.sum(rg*rg,axis=-1,keepdims=True))
output=np.dstack((mask,np.clip(.5+.67*rg[:,:,1],0,1),np.clip(.5+.67*rg[:,:,0],0,1)))
# Keep the derivative channels separate. Coarse levels are smoothed
# optically by the minification filter when seen at eye height.
output[:,:,0]=np.round(output[:,:,0]*12.)/12.
output[:,:,1:]=np.round(output[:,:,1:]*22.)/22.
target=Path(__file__).resolve().parents[1]/'lab/tide/harbor/glazing-skin.webp'
assert cv2.imwrite(str(target),np.uint8(output*255+.5),[cv2.IMWRITE_WEBP_QUALITY,101])
print(target.name,target.stat().st_size)
