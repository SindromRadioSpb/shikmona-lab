"""Pinhole reference for the 2021 Eldadi aerial photo, in the 1000×667 working preview.
Reprojects four visible street/path positions. Heights and camera intrinsics are approximate.
This module is used for correspondence checks and for mapping surface observations at a specified height.
"""
import math
import cv2
import numpy as np

map_points=np.array([[-58,3,-109],[26,2,-86],[-12,2,-49],[-64,3,-129]],dtype=float)
photo_points=np.array([[552,550],[308,424],[495,405],[537,606]],dtype=float)
# 135 mm from the file's EXIF. 22.3 mm APS-C width; square pixels in the 1000-wide preview.
focal=1000*135/22.3
K=np.array([[focal,0,500],[0,focal,333],[0,0,1.]])
ok,rotation,offset=cv2.solvePnP(map_points,photo_points,K,None,flags=cv2.SOLVEPNP_SQPNP)
if not ok:raise RuntimeError('Could not fit the four aerial reference points')
rotation,offset=cv2.solvePnPRefineLM(map_points,photo_points,K,None,rotation,offset)
axes=cv2.Rodrigues(rotation)[0]
eye=(-axes.T@offset).ravel()

def toWorld(uv,y):
    ray=axes.T@np.linalg.solve(K,[*uv,1])
    return eye+ray*((y-eye[1])/ray[1])

def map_to_scene(x,z):
    angle=math.radians(-38)
    dx,dz=x-9,z-6
    return (dx*math.cos(angle)-dz*math.sin(angle),dx*math.sin(angle)+dz*math.cos(angle))

if __name__=='__main__':
    image=cv2.projectPoints(map_points,rotation,offset,K,None)[0][:,0]
    print('Ground control residuals in the 1000px preview:',np.linalg.norm(image-photo_points,axis=1).round(2))
