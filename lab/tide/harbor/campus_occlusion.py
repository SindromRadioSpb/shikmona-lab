"""Bake the actual opaque tour geometry to four visibility/depth projections.
Run node lab/tide/harbor/campus_bake.mjs first. Dependencies: numpy, Pillow, embreex.
"""
from pathlib import Path
import math
import numpy as np
from PIL import Image
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh

here=Path(__file__).resolve().parent
root=here.parents[2]
tri=np.fromfile(root/'build/campus-study/opaque.f32',dtype='float32').reshape(-1,3,3)
scene=rtcore_scene.EmbreeScene()
mesh=TriangleMesh(scene,tri)
size=512
atlas=np.zeros((size*2,size*2,3),np.uint8)
def vector(q):return np.asarray(q,np.float32)
def normalize(a):return a/np.clip(np.linalg.norm(a,axis=1,keepdims=True),1e-6,None)
def tile(right,up,toward,x_lo,x_hi,y_lo,y_hi):
    x,y=np.meshgrid(x_lo+(np.arange(size)+.5)*(x_hi-x_lo)/size,y_lo+(np.arange(size)+.5)*(y_hi-y_lo)/size)
    eye,side,lift=vector(toward),vector(right),vector(up)
    points=(x.ravel()[:,None]*side+y.ravel()[:,None]*lift+eye*70).astype('f')
    result=scene.run(points,np.tile(-eye,(len(points),1)),output=1)
    hit=result['primID']>=0
    world=points[hit]-result['tfar'][hit,None]*eye
    n=normalize(result['Ng'][hit]);n[n@eye<0]*=-1
    axis=np.zeros_like(n);axis[:,1]=1;axis[np.abs(n[:,1])>.92]=vector([1,0,0])
    tangent=normalize(np.cross(n,axis));bitangent=np.cross(n,tangent)
    origin=np.ascontiguousarray(world+.017*n,dtype='f')
    block=np.zeros(len(world))
    steps=40
    for i in range(steps):
        frac=(i+.5)/steps;r=math.sqrt(frac);ang=i*2.39996323
        ray=n*math.sqrt(1-frac)+r*(tangent*math.cos(ang)+bitangent*math.sin(ang))
        t=scene.run(origin,np.ascontiguousarray(ray,dtype='f'),query='DISTANCE',dists=4.8)
        block+=np.maximum(0,1-(t/4.8)**.69)
    plane=np.full((size*size,3),255,np.uint8)
    plane[hit,0]=np.rint(255*(1-block/steps)).astype(np.uint8)
    depth=np.clip((world@eye+60)/120,0,1)
    code=np.rint(depth*65535).astype(np.uint16)
    plane[hit,1]=code>>8;plane[hit,2]=code&255
    return plane.reshape((size,size,3))[::-1]
# Tile zero in GLSL is bottom left. Positive Z is north in the tour.
atlas[size:,:size]=tile([1,0,0],[0,0,1],[0,1,0],-51,29,-28,22)
atlas[size:,size:]=tile([1,0,0],[0,1,0],[0,0,-1],-51,29,-1,30)
atlas[:size,:size]=tile([1,0,0],[0,1,0],[0,0,1],-51,29,-1,30)
atlas[:size,size:]=tile([0,0,1],[0,1,0],[-1,0,0],-28,22,-1,30)
Image.fromarray(atlas).save(here/'campus-contact.png',optimize=True)
print('Four projections of',len(tri),'triangles at',size,'pixels per tile')
