"""Calibrate the captured room reflection map for the lit inspection surface.
Add large luminous diffusion panels in the ceiling of the workshop in linear RGB.
The sea, window divisions and colored lamp already come from the station capture."""
from pathlib import Path
import numpy as np
import cv2
root=Path(__file__).resolve().parents[3]
im=cv2.imdecode(np.frombuffer((root/'lab/tide/instrument/workshop.hdr').read_bytes(),np.uint8),cv2.IMREAD_UNCHANGED)
h,w=im.shape[:2]
u,v=np.meshgrid((np.arange(w)+.5)/w,(np.arange(h)+.5)/h)
def soft(x):return 1/(1+np.exp(-np.clip(x,-30,30)))
def panel(cx,cy,rx,ry,power,tint):
    x=(u-cx+.5)%1-.5
    a=soft((rx-np.abs(x+.16*(v-cy)))/.003)*soft((ry-np.abs(v-cy))/.004)
    im[:]+=a[:,:,None]*np.array(tint[::-1])*power
panel(.32,.24,.056,.043,3.8,(.91,.95,1))
panel(.446,.29,.008,.079,2.1,(.91,.95,1))
panel(.84,.27,.04,.065,2.8,(1,.91,.77))
(root/'lab/tide/world/task-light.hdr').write_bytes(cv2.imencode('.hdr',im)[1].tobytes())
