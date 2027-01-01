"""Structured survey of the institute.

Corners read by eye in eight owner photographs are solved together with the
cameras. A corner is named by the two wall planes and the level it lies on, so
planes stay orthogonal and shared between views. u runs seaward, v north, y up
(metres). Scale comes from the OSM outline of the north block.
Usage: python scripts/recon/survey.py [out.json]
"""
import sys,json
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as R

# view: crop offset, original px per crop px, original size, focal prior (px) and its log-sigma, start position
V={
'046':((1077,718),1.89,(5985,3991),12000,.06,(-120,4,130)),
'204':((1658,552),1.31,(4608,3456),3400,.08,(-45,3,75)),
'198':((960,0),1.0105,(4000,1800),7700,.5,(-60,6,140)),
'031r':((2380,601),1.1568,(4578,2312),20000,.6,(-250,25,-60)),
'031l':((686,693),.9879,(4578,2312),20000,.6,(-250,25,-60)),
'125':((1075,28),.7816,(2560,1440),1850,.08,(-10,2,-50)),
'183':((972,288),.6468,(2560,1440),1850,.08,(-10,3,-75)),
'026':((560,240),1.7263,(4000,3000),5600,.6,(-60,8,-95)),
'air':((0,0),1.,(1900,1473),16000,.8,(-380,270,-170))}
SAME={'031l':'031r'}
def col(u,v,**k):return [(u,v,n,p) for n,p in k.items()]
P={
'046':col('uNf','vNn',yT=(1204,299),yS3=(1203,497),yB3=(1201,593),yD2=(1201,687),yA2=(1201,789),yS2=(1202,888),yB2=(1202,981))
 +col('uNs','vNn',yT=(1775,395),yB3=(1773,652),yD2=(1773,738),yB2=(1773,993))
 +col('uCf','vCn',yCT=(425,354))+col('uCf','vCs',yCT=(274,366))+col('uNf','vCn',yCT=(467,357))
 +col('uPf','vPn',yPT=(385,609),yPS=(383,797),yPb=(382,891),yPD=(382,983),yPDb=(380,1079)),
'204':col('uNf','vNn',yT=(1320,132),yS3=(1325,333),yB3=(1330,419),yD2=(1341,522),yA2=(1350,625),yS2=(1357,724),yB2=(1365,822))
 +col('uNs','vNn',yT=(1720,328),yB3=(1740,557),yD2=(1750,632),yB2=(1770,862))
 +col('uCf','vCn',yCT=(513,360))+col('uCf','vCs',yCT=(385,402))
 +col('uPf','vPn',yPT=(494,561),yPS=(502,737),yPb=(509,826),yPD=(513,909),yPDb=(519,1004))
 +col('uPf','vPs',yPT=(160,644),yPS=(169,797),yPb=(172,878)),
'198':col('uNf','vNn',yT=(1000,372),yS3=(1000,567),yB3=(1000,659),yD2=(1007,762),yS2=(1010,952),yB2=(1008,1045))
 +col('uNs','vNn',yT=(1813,409),yB3=(1817,676),yD2=(1824,767),yB2=(1829,1030))
 +col('uCf','vCn',yCT=(407,457))+col('uCf','vCs',yCT=(296,470))
 +col('uPf','vPn',yPT=(313,712),yPS=(312,893),yPb=(318,990),yPD=(322,1077),yPDb=(325,1170))
 +col('uPf','vPs',yPT=(43,739),yPS=(47,908),yPb=(49,998)),
'031r':col('uNf','vNn',yT=(1472,357),yW3=(1472,470),yS3=(1470,600))
 +col('uCf','vCn',yCT=(694,338))+col('uCf','vCs',yCT=(498,333))
 +col('uPf','vPn',yPT=(1017,709),yPB=(1017,833))+col('uPf','vPs',yPT=(498,712),yPB=(497,835),yPS=(497,965)),
'031l':col('uPr','vPs',yPT=(1687,744),yPB=(1690,893),yPb=(1690,1188))
 +col('uQf','vQs',yQT=(635,897),yQB=(635,1042),yQS=(635,1190))+col('uQf','vQn',yQT=(1275,896),yQB=(1277,1035))+col('uQr','vQs',yQT=(77,900))
 +col('uKf','vKs',yKT=(658,463))+col('uKf','vKn',yKT=(908,468))+col('uKr','vKs',yKT=(450,468)),
'125':col('uSs','vSs',yST=(157,473),yRS3=(153,681),yRA2=(149,790),yRS2=(140,905),yRB2=(130,1015),yRD=(135,1128),yRDb=(128,1250))
 +col('uKf','vKs',yKT=(1192,513))+col('uKr','vKs',yKT=(960,497))
 +col('uQr','vQs',yQT=(888,752),yQS=(908,995),yQb=(927,1118))+col('uQf','vQs',yQT=(1582,787))
 +col('uCf','vCs',yCT=(1677,667))+col('uCr','vCs',yCT=(1503,657)),
'183':col('uSs','vSs',yST=(84,413),yRS3=(86,584),yRA2=(86,670),yRS2=(86,763),yRB2=(87,848),yRD=(87,941),yRDb=(86,1034))
 +col('uKr','vKs',yKT=(722,391))+col('uKf','vKs',yKT=(922,393))
 +col('uQr','vQs',yQT=(622,628),yQB=(625,718),yQS=(636,818))+col('uQf','vQs',yQT=(1181,627),yQS=(1190,818))
 +col('uCr','vCs',yCT=(1352,428))+col('uCf','vCs',yCT=(1514,427))
 +col('uPr','vPs',yPT=(1308,622),yPS=(1318,781),yPb=(1322,862))+col('uPf','vPs',yPT=(1761,621),yPS=(1776,776)),
'026':col('uSs','vSs',yST=(90,497),yRS3=(92,640),yRA2=(92,712),yRS2=(96,785))
 +col('uKr','vKs',yKT=(505,440))+col('uKf','vKs',yKT=(658,432))+col('uKf','vKn',yKT=(743,450))
 +col('uQr','vQs',yQT=(312,680),yQS=(318,848))+col('uQf','vQs',yQT=(734,657),yQS=(738,833))+col('uQf','vQn',yQT=(950,680))
 +col('uCr','vCs',yCT=(1377,367))+col('uCf','vCs',yCT=(1543,346))+col('uCf','vCn',yCT=(1587,365))
 +col('uPr','vPs',yPT=(1220,587),yPS=(1225,742))+col('uPf','vPs',yPT=(1687,557),yPS=(1692,722))+col('uPf','vPn',yPT=(1783,590)),
'air':col('uNf','vNn',yT=(1770,772))+col('uNs','vNn',yT=(1580,347))+col('uPf','vPn',yPT=(1222,1095))+col('uPf','vPs',yPT=(835,1130))
 +col('uQf','vQs',yQT=(248,870))+col('uQf','vQn',yQT=(637,858))+col('uQr','vQs',yQT=(155,690))
 +col('uSs','vSs',yST=(272,275))+col('uSs','vSn',yST=(852,230))+col('uKf','vKn',yKT=(515,600))+col('uCf','vCn',yCT=(1105,840))}
G=dict(uNf=-10,uNs=9.66,vNn=23.41,uCf=-12.5,uCr=-8,vCs=4,vCn=8.5,uPf=-17,uPr=-7,vPs=0,vPn=11,uSs=16.4,vSs=-12,vSn=7,uKf=-1,uKr=4,vKs=-13,vKn=-8,uQf=-6,uQr=5,vQs=-17,vQn=-6,
 yT=16.9,yW3=15.3,yS3=14,yB3=12.6,yD2=11,yA2=9.6,yS2=8.4,yB2=7,yCT=17,yPT=11.5,yPB=9.8,yPS=8.5,yPb=7.2,yPD=5.8,yPDb=4.5,
 yST=14.9,yRS3=12,yRA2=10.6,yRS2=9.2,yRB2=7.8,yRD=6.3,yRDb=4.8,yKT=15,yQT=10.6,yQB=9,yQS=7.7,yQb=6.4)
FIX=('uNs','vNn','yT')                     # origin of the frame
names=[k for k in G if k not in FIX];cams=[k for k in V if k not in SAME]
def look(eye,to=(-3,9,4)):
    f=np.subtract(to,eye);f=f/np.linalg.norm(f);r=np.cross(f,[0,1,0]);r/=np.linalg.norm(r);d=np.cross(f,r)
    return R.from_matrix(np.array([r,d,f]))
def unpack(x):
    g=dict(G);g.update(zip(names,x[:len(names)]));c=x[len(names):].reshape(-1,7);return g,dict(zip(cams,c))
def rays(view,g,c):
    (ox,oy),s,(W,H),*_=V[view];cam=c[SAME.get(view,view)]
    X=np.array([(g[u],g[y],g[v]) for u,v,y,_ in P[view]]);Y=R.from_rotvec(cam[:3]).apply(X-cam[3:6]);z=np.maximum(Y[:,2],1);f=np.exp(cam[6])
    return np.c_[((W/2+f*Y[:,0]/z)-ox)/s,((H/2+f*Y[:,1]/z)-oy)/s]
def res(x,only=None,width=None):
    g,c=unpack(x);out=[]
    for k in V:
        if only and SAME.get(k,k)!=only:continue
        out.append((rays(k,g,c)-np.array([p[3] for p in P[k]])).ravel()/(2 if k!='air' else 5))
    if not only:
        out+=[[(c[k][6]-np.log(V[k][3]))/V[k][4] for k in cams],[(g['uNs']-g['uNf']-W0)/.3]]
    else:out.append([(c[only][6]-np.log(V[only][3]))/V[only][4]])
    return np.concatenate(out)
W0=19.6
x=np.array([G[k] for k in names]+[a for k in cams for a in (*look(V[k][5]).as_rotvec(),*V[k][5],np.log(V[k][3]))],float)
n=len(names)
for i,k in enumerate(cams):                # resection of every camera on the starting guess
    s=slice(n+7*i,n+7*i+7)
    def one(p):y=x.copy();y[s]=p;return res(y,k)
    x[s]=least_squares(one,x[s],loss='soft_l1',x_scale=np.r_[.01,.01,.01,5,2,5,.05]).x
    print(k,'resection',round(float(np.sqrt(np.mean(one(x[s])**2))),1),x[s][3:6].round(0),round(float(np.exp(x[s][6]))))
scale=np.r_[np.ones(n),np.tile([.01,.01,.01,5,2,5,.05],len(cams))]
sol=least_squares(res,x,loss='soft_l1',x_scale=scale,max_nfev=400);g,c=unpack(sol.x)
for k in V:
    d=np.linalg.norm(rays(k,g,c)-np.array([p[3] for p in P[k]]),axis=1);w=int(d.argmax());print(k,'rms px',d.mean().round(1),'max',d.max().round(1),P[k][w][:3])
for k in cams:print(k,'eye',c[k][3:6].round(1),'f',round(float(np.exp(c[k][6]))),'prior',V[k][3])
J=sol.jac[:,:n]
for pre in 'uvy':print(pre,{k[1:]:round(float(g[k]),2) for k in g if k[0]==pre})
if len(sys.argv)>1:json.dump({'planes':{k:round(float(a),3) for k,a in g.items()},'cameras':{k:[float(a) for a in c[k]] for k in cams}},open(sys.argv[1],'w'),indent=1)
