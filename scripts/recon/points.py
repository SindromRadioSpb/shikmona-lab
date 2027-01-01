"""Triangulates further features from the solved survey cameras.
tri(view=(px,py),...) -> u,y,v; hit(view,px,py,u|v|y=plane) -> u,y,v."""
import json,numpy as np
from scipy.spatial.transform import Rotation as R
D=json.load(open('build/survey.json'));C=D['cameras'];g=D['planes']
V={'046':((1077,718),1.89,(5985,3991)),'204':((1658,552),1.31,(4608,3456)),'198':((960,0),1.0105,(4000,1800)),'031r':((2380,601),1.1568,(4578,2312)),'031l':((686,693),.9879,(4578,2312)),'031c':((686,277),2.0484,(4578,2312)),'125':((1075,28),.7816,(2560,1440)),'183':((972,288),.6468,(2560,1440)),'026':((560,240),1.7263,(4000,3000)),'air':((0,0),1.,(1900,1473))}
def ray(v,px,py):
    (ox,oy),s,(W,H)=V[v];c=np.array(C['031r' if v[:3]=='031' else v]);f=np.exp(c[6]);d=R.from_rotvec(c[:3]).inv().apply([(ox+px*s-W/2)/f,(oy+py*s-H/2)/f,1]);return c[3:6],d/np.linalg.norm(d)
def hit(view,px,py,**k):
    e,d=ray(view,px,py);(a,val),=k.items();i='uyv'.index(a);return (e+d*(val-e[i])/d[i]).round(2)
def tri(**k):
    A=np.zeros((3,3));b=np.zeros(3);L=[]
    for v,p in k.items():
        e,d=ray(v.strip('_'),*p);w=np.eye(3)-np.outer(d,d);z=1/max(np.linalg.norm(e),1)**2;A+=w*z;b+=w@e*z;L.append((e,d))
    X=np.linalg.solve(A,b);return X.round(2),'miss',[round(float(np.linalg.norm(np.cross(X-e,d))),2) for e,d in L]
