"""Shell of the institute, rebuilt from the photo survey (scripts/recon/survey.py).

blender --background --factory-startup --python-exit-code 1 --python scripts/institute.py -- [--bake 2048] [--samples 192]
Writes lab/tide/harbor/institute.glb and institute-sky.webp (sky + bounce, OptiX).

Coordinates: u seaward, v north, y up, metres above water. Every number marked
S was solved from photographs 026 031 046 125 183 198 204 and the aerial view
(residual 2-4 px on 1900 px crops, about 0.1 m). A = assumed: not visible.
"""
import bpy,bmesh,json,math,random,sys
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'lab/tide/harbor'
ARGS=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
arg=lambda k,d:type(d)(ARGS[ARGS.index(k)+1]) if k in ARGS else d
random.seed(1973)
ANGLE=math.radians(10);TOWER=(9.14,6.40);AT=(-1.5,-1.0)   # tower axis in the survey, and in the scene
CA,SA=math.cos(ANGLE),math.sin(ANGLE)
def W(u,v,y):                                              # survey -> Blender world (glTF turns it into scene x,y,z)
    a,b=u-TOWER[0],v-TOWER[1];return Vector((AT[0]+a*CA-b*SA,-(AT[1]+a*SA+b*CA),y))
MESH={}
def put(mat,verts,faces):
    V,F=MESH.setdefault(mat,([],[]));n=len(V);V.extend(verts);F.extend([tuple(n+i for i in f) for f in faces])
def box(mat,u0,u1,v0,v1,y0,y1,bevel=0.,skip=''):
    """Axis-aligned in the survey. skip: faces left out, from -u +u -v +v -y +y as 'uUvVyY'."""
    if u0>u1:u0,u1=u1,u0
    if v0>v1:v0,v1=v1,v0
    c=[(u,v,y) for y in (y0,y1) for v in (v0,v1) for u in (u0,u1)]
    f={'y':(0,2,3,1)[::-1],'Y':(4,6,7,5),'v':(0,1,5,4)[::-1],'V':(2,3,7,6),'u':(0,4,6,2)[::-1],'U':(1,3,7,5)[::-1]}
    f={k:t[::-1] for k,t in f.items()}
    if bevel:
        bm=bmesh.new();vs=[bm.verts.new(p) for p in c];[bm.faces.new([vs[i] for i in t]) for t in f.values()]
        bm.normal_update();bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
        bmesh.ops.bevel(bm,geom=bm.edges[:],offset=bevel,segments=1,profile=.5,affect='EDGES');bm.verts.index_update()
        put(mat,[W(*p.co) for p in bm.verts],[[p.index for p in q.verts] for q in bm.faces]);bm.free();return
    put(mat,[W(*p) for p in c],[t for k,t in f.items() if k not in skip])
def quad(mat,*p):put(mat,[W(*q) for q in p],[(0,1,2,3)[:len(p)]])
def rod(mat,a,b,r,n=5):
    a,b=W(*a),W(*b);d=(b-a).normalized();s=d.cross(Vector((0,0,1)) if abs(d.z)<.9 else Vector((1,0,0))).normalized();t=d.cross(s)
    ring=[(s*math.cos(2*math.pi*i/n)+t*math.sin(2*math.pi*i/n))*r for i in range(n)]
    put(mat,[a+q for q in ring]+[b+q for q in ring],[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[tuple(range(n))[::-1],tuple(range(n,2*n))])
def pipe(mat,pts,r,n=6):
    for a,b in zip(pts,pts[1:]):rod(mat,a,b,r,n)
def drum(mat,u,v,y0,y1,r,n=20):rod(mat,(u,v,y0),(u,v,y1),r,n)

class Side:
    """One outside face: position along it (s), height (y), distance out of it (o)."""
    def __init__(self,face,at,a,b):self.face,self.at,self.a,self.b=face,at,a,b
    def p(self,s,y,o=0.):
        f=self.face
        return (self.at-o,s,y) if f=='-u' else (self.at+o,s,y) if f=='+u' else (s,self.at-o,y) if f=='-v' else (s,self.at+o,y)
    def box(self,mat,s0,s1,y0,y1,o0,o1,bevel=0.):
        a,b=self.p(s0,y0,o0),self.p(s1,y1,o1);box(mat,a[0],b[0],a[1],b[1],y0,y1,bevel)
    def quad(self,mat,pts):
        pts=list(pts)
        if self.face in('-u','+v'):pts=pts[::-1]
        quad(mat,*[self.p(*q) for q in pts])

BEV=.018
def ring(mat,u0,u1,v0,v1,y0,y1,t=.28):
    box(mat,u0,u1,v0,v0+t,y0,y1,BEV);box(mat,u0,u1,v1-t,v1,y0,y1,BEV);box(mat,u0,u0+t,v0+t,v1-t,y0,y1,BEV);box(mat,u1-t,u1,v0+t,v1-t,y0,y1,BEV)
def strip(side,y0,y1,pitch=1.22,inset=.14,a=None,b=None,panels=False,open_share=.10):
    """Ribbon window: light aluminium casements, a few tilted open."""
    a=side.a if a is None else a;b=side.b if b is None else b;n=max(1,round((b-a)/pitch));w=(b-a)/n
    side.box('dark',a,b,y0,y1,-inset-.20,-inset-.16)
    side.box('alu',a,b,y0,y0+.07,-inset-.10,.025);side.box('alu',a,b,y1-.07,y1,-inset-.06,-inset+.05)
    if panels:side.box('alu',a,b,(y0+y1)/2-.03,(y0+y1)/2+.03,-inset-.04,-inset+.05)
    for i in range(n+1):
        s=a+i*w;side.box('alu',max(a,s-.065),min(b,s+.065),y0+.07,y1-.07,-inset-.06,-inset+.05)
    for i in range(n):
        s0,s1=a+i*w+.065,a+(i+1)*w-.065;ya,yb=y0+.07,y1-.07;out=.26*random.uniform(.5,1) if random.random()<open_share and not panels else 0
        if panels and random.random()<.45:                 # white spandrel boards over the lower lights, 125 and 183
            side.box('board',s0,s1,(y0+y1)/2+.03,yb,-inset-.05,-inset-.02);yb=(y0+y1)/2-.03
        o=-inset;side.quad('glass',[(s0,ya,o+out),(s1,ya,o+out),(s1,yb,o),(s0,yb,o)])
        for s in (s0,s1):put('alu',[W(*side.p(s+d,y,q+e)) for y,q in((ya,o+out),(yb,o)) for d in(-.022,.022) for e in(-.02,.03)],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)])
        side.box('alu',s0,s1,ya,ya+.045,o+out-.02,o+out+.03);side.box('alu',s0,s1,yb-.045,yb,o-.02,o+.03)
def curtain(side,y0,y1,pitch=1.45,rows=(),o=0.,a=None,b=None,mat='alu'):
    """Curtain wall on a recessed plane."""
    a=side.a if a is None else a;b=side.b if b is None else b;n=max(1,round((b-a)/pitch))
    side.quad('glass',[(a,y0,o),(b,y0,o),(b,y1,o),(a,y1,o)])
    for i in range(n+1):s=a+(b-a)*i/n;side.box(mat,s-.035,s+.035,y0,y1,o-.04,o+.075)
    for y in (y0+.035,*rows,y1-.035):side.box(mat,a,b,y-.035,y+.035,o-.03,o+.06)
def awning(side,root,sill,reach=1.30,drop=.95,pitch=1.22,hip=(True,True),a=None,b=None,gap=0.):
    """Sheet-metal shade on struts. S: root under the parapet band, tip 1.30 m out and 0.95 m lower."""
    a=side.a if a is None else a;b=side.b if b is None else b;n=max(1,round((b-a)/pitch));w=(b-a)/n;t=.03
    def sheet(c):                                           # root a, root b, tip b, tip a
        up=[W(*side.p(*q)) for q in c];dn=[p-Vector((0,0,t)) for p in up];m=len(c)
        f=[tuple(range(m)),tuple(range(2*m))[m:][::-1]]+[(i,(i+1)%m,m+(i+1)%m,m+i) for i in range(m)]
        put('awning',up+dn,f)
    y=root-gap
    for i in range(n):
        s0,s1=a+i*w+.012,a+(i+1)*w-.012;d=random.uniform(-.018,.018);e=random.uniform(-.018,.018)
        sheet([(s0,y,.02),(s1,y,.02),(s1,y-drop+e,reach),(s0,y-drop+d,reach)])
        side.box('awning',s0,s1,y-drop-.07,y-drop,reach-.02,reach+.012)
    for k,(s,sgn) in enumerate(((a,-1),(b,1))):             # S: corners are chamfered, each face carries its half of the infill
        if hip[k]:
            q=[(s,y,.02),(s+sgn*reach/2,y-drop,reach/2),(s,y-drop,reach)]
            sheet(q)
            rod('awning',side.p(*q[1]),side.p(*q[2]),.03,4)
    for i in range(n+1):
        s=min(max(a+i*w,a+.05),b-.05);rod('strut',side.p(s,sill+.05,.03),side.p(s,y-drop-.02,reach-.04),.021,4);rod('strut',side.p(s,y-.03,.02),side.p(s,y-drop-.03,reach-.04),.018,4)
        if gap:                                             # S: triangular brackets with daylight above the sheet on both pods
            side.quad('awning',[(s-.03,y,.02),(s+.03,y,.02),(s+.03,y+gap,.02),(s-.03,y+gap,.02)])
            side.box('awning',s-.03,s+.03,y+gap-.07,y+gap,0,.62);rod('awning',side.p(s,y+.02,.04),side.p(s,y+gap-.05,.6),.035,4)
    if gap:side.box('awning',a,b,y+gap-.03,y+gap,.0,.66)
def fin(side,s,root,sill,reach=1.15,drop=.95):
    """S: cast cantilever under the shade on the column lines."""
    w=.17;c=[(sill-.02,0),(sill+.30,0),(root-drop+.12,reach),(root-drop-.10,reach)]
    put('concrete',[W(*side.p(s+d,y,o)) for d in(-w,w) for y,o in c],[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)])
def rail(pts,h=1.02,pick=.14,mat='galv'):
    for a,b in zip(pts,pts[1:]):
        a3,b3=Vector(a),Vector(b);L=(b3-a3).length;n=max(1,round(L/1.5))
        for y in ((h,.12) if pick else (h,h*.52)):rod(mat,(a[0],a[1],a[2]+y),(b[0],b[1],b[2]+y),.022,5)
        for i in range(n+1):q=a3.lerp(b3,i/n);rod(mat,tuple(q),(q.x,q.y,q.z+h),.02,5)
        if pick:
            m=round(L/pick)
            for i in range(m):q=a3.lerp(b3,(i+.5)/m);rod(mat,(q.x,q.y,q.z+.12),(q.x,q.y,q.z+h),.008,3)
def roof(u0,u1,v0,v1,y):box('roof',u0,u1,v0,v1,y-.12,y,skip='uUvVy')
def soffit(u0,u1,v0,v1,y):box('concrete',u0,u1,v0,v1,y,y+.05,skip='uUvVY')

# ---------------------------------------------------------------- north block
Nu,Nv=(-10.11,9.66),(3.30,23.41)                            # S; south plane from 183/026
f,n,e=Side('-u',Nu[0],*Nv),Side('+v',Nv[1],*Nu),Side('+u',Nu[1],*Nv)
ring('concrete',*Nu,*Nv,15.95,17.65);roof(Nu[0]+.2,Nu[1]-.2,Nv[0]+.2,Nv[1]-.2,17.02)
IN=4.85                                                     # S: glazing line behind the south gallery
for y0,y1 in ((12.47,14.11),(8.95,10.72),(5.57,7.24)):box('concrete',*Nu,IN,Nv[1],y0,y1,BEV)
box('concrete',Nu[0],Nu[0]+.28,5.9,8.31,14.0,16.0)          # S: plain wall between the core and the ribbon
for y0,y1,a in ((14.11,15.95,8.31),(7.24,8.95,8.59)):
    strip(f,y0,y1,a=a);strip(n,y0,y1);strip(e,y0,y1,a=7.3)
    awning(f,y1,y0,a=a,hip=(False,True));awning(n,y1,y0);awning(e,y1,y0,a=7.3,hip=(False,True))
    fin(f,13.45,y1,y0);fin(n,-.1,y1,y0)
r=1.62                                                      # S: middle storey set back 1.6 m
curtain(Side('-u',Nu[0]+r,8.6,20.7),10.72,12.47,1.2,(11.5,),a=8.6,b=20.7)
curtain(Side('+v',Nv[1]-r,-7.69,7.98),10.72,12.47,1.2,(11.5,));curtain(Side('+u',7.98,7.3,Nv[1]-r),10.72,12.47,1.2,(11.5,))
box('concrete',Nu[0]+r,-7.69,20.7,Nv[1]-r,10.72,12.47)      # S: closed corner cupboard, 046
for u0,u1,v0,v1 in ((-10.02,-9.45,13.05,13.9),(-.55,.25,22.75,23.33)):box('concrete',u0,u1,v0,v1,10.7,12.5)
box('concrete',-10.11,-9.2,13.03,13.95,.3,5.6,BEV);box('concrete',-2.2,.25,22.45,23.41,-1.6,5.6,BEV)   # S: piers
# S: low balcony band and set-back ground floor under the block
box('concrete',-4.5,7.2,6.2,18.1,2.69,3.79,BEV);box('concrete',-4.1,6.6,6.6,17.7,-1.4,2.72)
g1,g2=Side('-u',-3.3,6.4,16.9),Side('+v',16.9,-3.3,6.2)
for g in (g1,g2):
    g.box('concrete',g.a,g.b,3.7,5.6,-.25,0)
    for k in range(3):
        s=g.a+(g.b-g.a)*(.2+.28*k);g.box('alu',s-.55,s+.55,3.85,5.05,.0,.05);g.quad('glass',[(s-.48,3.92,.055),(s+.48,3.92,.055),(s+.48,4.98,.055),(s-.48,4.98,.055)])
# south gallery over the court, 026 and 031
side=Side('-v',IN,-7.82,7.2);curtain(side,5.57,15.95,1.3,(7.3,9.0,10.8,12.55,14.3))
for y in (9.05,12.62):box('concrete',-7.82,.2,3.45,IN,y-.18,y);rail([(-7.8,3.5,y),(.1,3.5,y)])
box('concrete',-.35,.18,3.30,3.95,1.5,15.97,BEV)            # S: column on the court
# ---------------------------------------------------------------- logo core and sign
box('concrete',-11.71,-7.82,2.0,5.96,11.6,17.63,BEV)
rail([(-11.6,2.1,17.6),(-11.6,5.85,17.6),(-9.6,5.85,17.6)],.9,0)
box('concrete',-9.2,-5.4,4.4,9.06,17.0,19.45,BEV)           # S: plant room on the roof
box('board',-10.27,-10.13,9.8,19.35,16.68,17.6)
def outline(path,place,mat,depth):
    cu=bpy.data.curves.new('o','CURVE');cu.dimensions='2D';cu.fill_mode='BOTH';cu.extrude=depth/2
    for loop in path:
        sp=cu.splines.new('POLY');sp.points.add(len(loop)-1);sp.use_cyclic_u=True
        for q,(x,y) in zip(sp.points,loop):q.co=(x,y,0,1)
    o=bpy.data.objects.new('o',cu);me=o.to_mesh();put(mat,[place(*p.co) for p in me.vertices],[tuple(p.vertices) for p in me.polygons]);o.to_mesh_clear();bpy.data.objects.remove(o);bpy.data.curves.remove(cu)
for letter in json.loads((OUT/'entrance-name.json').read_text('utf8')):
    outline([[(x*9.05,(y-.5)*.66) for x,y in loop] for loop in letter],lambda x,y,z:W(-10.30-z,10.05+x,17.14+y),'sign',.05)
outline([[(x*3.3,-y*3.3) for x,y in json.loads((OUT/'facadeStudyEmblem.json').read_text('utf8'))]],lambda x,y,z:W(-11.80-z,2.33+x,15.80+y),'sign',.12)   # S
# ---------------------------------------------------------------- north pod
Pu,Pv=(-15.47,-5.20),(-1.78,8.59)
pf,pn,ps=Side('-u',Pu[0],*Pv),Side('+v',Pv[1],Pu[0],-10.11),Side('-v',Pv[0],*Pu)
ring('concrete',*Pu,*Pv,10.64,12.36);roof(Pu[0]+.2,Pu[1]-.2,Pv[0]+.2,Pv[1]-.2,11.74);box('concrete',*Pu,*Pv,7.09,8.88,BEV)
for s,h in ((pf,(True,True)),(pn,(True,False)),(ps,(True,True))):strip(s,8.88,10.64);awning(s,10.64,8.88,hip=h,gap=.34,drop=.80)
fin(pf,3.45,10.3,8.88);strip(Side('+u',Pu[1],Pv[0],3.3),8.88,10.64)
box('concrete',Pu[0],-9.0,3.4,Pv[1],3.63,5.42,BEV)          # S: balcony band, north part only
box('concrete',Pu[0]+.05,Pu[0]+.6,3.1,3.66,1.2,7.1,BEV)
curtain(Side('+v',Pv[1]-1.0,Pu[0]+1.0,-9.6),5.42,7.09,1.2,(6.3,));curtain(Side('-u',Pu[0]+1.0,3.5,Pv[1]-1.0),5.42,7.09,1.2,(6.3,))
curtain(Side('-u',Pu[0]+1.4,Pv[0]+.5,3.3),2.4,7.09,1.25,(4.9,));curtain(Side('-v',Pv[0]+.5,Pu[0]+1.4,Pu[1]),2.4,7.09,1.25,(4.9,))
box('concrete',Pu[0]+1.5,Pu[1]+.1,Pv[0]+.6,Pv[1]-1.1,.4,3.66)
# ---------------------------------------------------------------- south block, half a storey lower
Su,Sv=(5.0,21.01),(-7.82,7.24)
sf,ss,se,sn=Side('-u',Su[0],*Sv),Side('-v',Sv[0],*Su),Side('+u',Su[1],*Sv),Side('+v',Sv[1],9.7,Su[1])
ring('concrete',*Su,*Sv,14.1,15.80);roof(Su[0]+.2,Su[1]-.2,Sv[0]+.2,Sv[1]-.2,15.2)
GL=6.35                                                     # S: glass line behind the front lintel
for y0,y1 in ((10.67,12.39),(7.19,8.87),(3.66,5.46)):box('concrete',GL+.05,Su[1],*Sv,y0,y1,BEV)
strip(ss,12.39,14.1,.93,a=8.55,panels=True,open_share=0);strip(se,12.39,14.1,.93,panels=True,open_share=0);strip(sn,12.39,14.1,.93,panels=True,open_share=0)
for s,a,h in ((ss,11.02,(False,True)),(se,Sv[0],(True,True)),(sn,9.7,(False,True))):strip(s,8.87,10.67,a=a);awning(s,10.67,8.87,a=a,hip=h)
fin(ss,13.5,10.67,8.87);fin(se,-.3,10.67,8.87)
curtain(Side('-v',Sv[0]+1.0,11.0,20.0),5.46,7.19,1.25,(6.4,));curtain(Side('+u',20.0,Sv[0]+1.0,Sv[1]-1.0),5.46,7.19,1.25,(6.4,));curtain(Side('+v',Sv[1]-1.0,9.8,20.0),5.46,7.19,1.25,(6.4,))
for u,v in ((13.5,-7.75),(20.75,-7.6),(20.75,7.0),(20.75,-.3)):box('concrete',u-.2,u+.2,v-.06,v+.3,5.4,7.2)
box('concrete',19.3,20.65,-7.8,-6.7,-1.6,3.7,BEV);box('concrete',19.3,20.65,5.9,7.1,-1.6,3.7,BEV)      # S west pier; A its twin
curtain(Side('-u',GL,-5.2,IN),2.6,14.1,1.42,(4.45,6.3,8.15,10.0,11.85))
box('concrete',GL-.06,GL+.34,-5.3,IN,1.3,2.62,BEV);box('concrete',GL-.06,7.3,IN-.1,6.3,1.3,3.8)       # A: plinth under the glass, closed corner
box('concrete',5.05,5.6,-2.78,-2.25,1.5,14.12,BEV)          # S: column on the court
box('concrete',4.73,8.52,-9.37,-5.23,8.0,15.80,BEV);rail([(4.85,-9.25,15.78),(4.85,-5.4,15.78),(7.2,-5.4,15.78)],.9,0);rail([(4.85,-9.25,15.78),(8.4,-9.25,15.78)],.9,0)
box('concrete',7.5,11.5,-6.3,-2.2,15.1,17.64,BEV)           # S: plant room
box('concrete',5.45,8.3,-1.3,3.25,15.1,17.62,BEV);box('door',5.40,5.46,1.2,2.05,15.25,17.15);box('board',5.36,5.45,1.95,2.15,15.25,17.2)
box('concrete',12.5,22.45,-11.5,15.1,3.70,3.98,BEV);rail([(22.3,-11.3,3.98),(22.3,15.0,3.98),(12.7,15.0,3.98)],1.02,0)   # A: terrace over the seaward passage
# ---------------------------------------------------------------- south pod
Qu,Qv=(1.05,11.02),(-13.31,-2.61)
qf,qs,qe,qn=Side('-u',Qu[0],*Qv),Side('-v',Qv[0],*Qu),Side('+u',Qu[1],Qv[0],Sv[0]),Side('+v',Qv[1],Qu[0],5.0)
ring('concrete',*Qu,*Qv,8.92,10.57);roof(Qu[0]+.2,Qu[1]-.2,Qv[0]+.2,Qv[1]-.2,9.98);box('concrete',*Qu,*Qv,5.45,7.08,BEV)
for s,h in ((qf,(True,True)),(qs,(True,True)),(qe,(True,False)),(qn,(True,False))):strip(s,7.08,8.92);awning(s,8.92,7.08,hip=h,gap=.34,drop=.80)
fin(qs,6.1,8.58,7.08);fin(qf,-8.2,8.58,7.08)
for s in (Side('-u',Qu[0]+1.0,Qv[0]+1,Qv[1]-1),Side('-v',Qv[0]+1.0,Qu[0]+1,Qu[1]-1),Side('+u',Qu[1]-1.0,Qv[0]+1,Sv[0])):curtain(s,3.62,5.45,1.3,(4.6,))
box('concrete',Qu[0]+.9,Qu[1]-.9,Qv[0]+.9,Qv[1]-.9,.2,3.64,BEV)                                       # A: base
# ---------------------------------------------------------------- tower: S size and levels (046, 125, 183, 026), cast octagon on a square stem
def octagon():
    U,Vv=TOWER;K=1/math.cos(math.pi/8);prof=[(22.42,.90),(23.62,1.945),(23.66,1.975),(25.12,1.975),(25.16,1.945),(26.02,1.20),(26.08,1.14)]
    P=[];F=[]
    for y,a in prof:P+=[W(U+a*K*math.cos(math.pi/8+i*math.pi/4),Vv+a*K*math.sin(math.pi/8+i*math.pi/4),y) for i in range(8)]
    for j in range(len(prof)-1):F+=[(8*j+i,8*j+(i+1)%8,8*j+8+(i+1)%8,8*j+8+i) for i in range(8)]
    put('concrete',P,F+[tuple(range(8))[::-1],tuple(range(8*len(prof)-8,8*len(prof)))])
    for i in range(8):                                       # raised joints between the plates
        q=[(U+(a+.004)*K*math.cos(math.pi/8+i*math.pi/4),Vv+(a+.004)*K*math.sin(math.pi/8+i*math.pi/4),y) for y,a in prof[:-1]]
        for a,b in zip(q,q[1:]):rod('concrete',a,b,.018,4)
    box('concrete',U-.78,U+.78,Vv-.78,Vv+.78,18.0,22.5,.03)
    for s in (Side('-u',U-.78,Vv-.78,Vv+.78),Side('+u',U+.78,Vv-.78,Vv+.78),Side('-v',Vv-.78,U-.78,U+.78),Side('+v',Vv+.78,U-.78,U+.78)):
        c=(s.a+s.b)/2;s.quad('dark',[(c-.13,20.9,.004),(c,20.68,.004),(c+.13,20.9,.004),(c,21.12,.004)])   # S: diamond vents
octagon()
# ---------------------------------------------------------------- tower plinth and roof plant
box('concrete',4.45,11.2,4.54,8.60,16.9,19.35,BEV);box('door',4.38,4.46,5.2,6.05,17.1,18.9)
for u,v,y,rr,h in ((6.4,4.9,19.35,.72,.75),(6.9,.8,17.62,1.02,1.05),(9.3,-4.2,17.64,.78,.66),(-7.4,8.2,19.45,.62,.55),(-.6,18.9,17.02,.8,1.25),(3.9,20.4,17.02,.66,1.1)):
    drum('board',u,v,y,y+h,rr);drum('board',u,v,y+h,y+h+.05,rr+.06)
def cooler(u,v,y,w=1.5,d=1.0,h=.85):
    """Roof condenser on rails: coil slots on the long sides, one or two fan rings on top."""
    for a in (.12,d-.18):box('galv',u-.15,u+w+.15,v+a,v+a+.06,y,y+.12)
    box('board',u,u+w,v,v+d,y+.12,y+.12+h)
    for q,t in ((v-.006,v),(v+d,v+d+.006)):box('dark',u+.06,u+w-.06,q,t,y+.2,y+h-.02)
    for k in range(6):
        z=y+.24+(h-.28)*k/5
        for q in (v-.012,v+d+.002):box('galv',u+.05,u+w-.05,q,q+.01,z,z+.045)
    for k in range(2 if w>1.2 else 1):
        c=u+w*((.27,.73)[k] if w>1.2 else .5);drum('galv',c,v+d/2,y+.12+h,y+.17+h,.36*min(1,d),16);drum('dark',c,v+d/2,y+.17+h,y+.175+h,.31*min(1,d),16)
# S: two staggered rows on the aerial photograph
for u,v in ((3.2,12.6),(4.1,14.4),(4.9,16.1),(-.9,11.6),(-.5,13.3),(0,15.2),(.9,16.6),(1.4,18.1)):cooler(u,v,17.02)
for v in (11.0,13.0,14.9,16.7):pipe('galv',[(2.4,v,17.12),(2.4,v+1.7,17.12)],.03);pipe('cable',[(2.55,v,17.1),(2.55,v+1.7,17.1)],.025)
pipe('galv',[(2.4,11.0,17.12),(2.4,9.2,17.12),(4.4,9.2,17.12),(4.4,8.7,17.12)],.05);box('board',-3.2,-2.2,7.6,8.6,17.02,17.5)
for u in (-8.2,-5.4,-2.6):box('galv',u,u+2.5,10.35,10.8,17.02,17.05)   # A: walking pads
for u,v in ((-4.5,20.6),(6.9,10.4),(-8.6,16.5)):drum('galv',u,v,17.02,17.5,.09,10);drum('galv',u,v,17.5,17.56,.17,10)
for v in (5.3,6.1):drum('board',-7.0,v,19.45,20.95,.17,12);drum('board',-7.0,v,20.95,21.05,.24,12)
for v in (-11.6,-10.3):drum('board',9.0,v,10.0,11.35,.28,14)
for u,v0 in ((7.1,-12.9),(5.6,-12.9),(4.1,-12.9)):cooler(u,v0,9.98,1.15,.6,1.05)
for u,v in ((15.6,-4.2),(15.6,-1.2),(18.0,-4.2)):cooler(u,v,15.2)
def duct(side,s,bottom,top,w=.17):
    side.box('board',s-w,s+w,bottom,top,.06,.06+2*w);side.box('board',s-w-.02,s+w+.02,top,top+.3,-.55,.06+2*w)
    for y in range(int(bottom)+1,int(top),3):side.box('galv',s-w-.02,s+w+.02,y,y+.05,.0,.08+2*w)
duct(n,-6.43,11.75,17.75);duct(n,6.99,14.6,17.75);duct(ss,13.12,6.9,15.9,.15);duct(ss,15.64,13.6,15.9,.13)
for v in (9.35,20.2):pipe('galv',[(-10.25,v,16.9),(-10.25,v,19.3)],.025)
pipe('galv',[(2.6,21.9,17.0),(2.6,21.9,22.4)],.03);rod('galv',(2.2,21.9,22.0),(3.0,21.9,22.0),.015)
for s,(a,b) in ((n,(17.2,18.0)),):
    for u in (-9.6,-8.5):pipe('strut',[n.p(u,17.5,.02),n.p(u,17.5,.42),n.p(u,16.4,.42),n.p(u,16.4,.02)],.02)
# loose cables over the parapets and rain pipes: S in kind, A in exact place
def cable(side,s,y0,y1,r=.014):
    pts=[];m=7;ph=random.random()*6;amp=random.uniform(.03,.16)
    for i in range(m+1):t=i/m;pts.append(side.p(s+amp*math.sin(ph+4.2*t)*t,y0+(y1-y0)*t,.03+.03*math.sin(3.1*t)))
    pipe('cable',pts,r,4)
for s,a,b,y0,y1,c in ((n,-9,9,17.66,15.95,5),(n,-9,9,10.73,8.95,7),(f,9.5,23,10.73,8.95,5),(pf,-1.5,8.3,12.37,10.7,6),(pn,-15,-11,12.37,10.7,2),(ss,9,20.5,15.81,14.1,3),(qs,1.5,10.5,10.58,9.0,3),(f,9,23,14.0,12.5,2),(n,-9,9,14.0,12.5,3)):
    for _ in range(c):cable(s,random.uniform(a,b),y0,y1-random.random()*.5,random.choice((.012,.016,.024)))
# ---------------------------------------------------------------- A: single-storey entrance block around the furnished lobby, in scene metres
def here(mat,x0,x1,z0,z1,y0,y1,bevel=BEV):
    old=globals()['W'];globals()['W']=lambda x,z,y:Vector((x,-z,y));box(mat,x0,x1,z0,z1,y0,y1,bevel);globals()['W']=old
here('concrete',-28.45,-22.6,-10.5,-6.35,5.42,5.95);here('concrete',-26.95,-22.6,-15.2,-10.5,4.42,5.0)
here('concrete',-28.2,-22.6,-6.72,-6.42,1.2,5.44);here('concrete',-28.2,-26.56,-10.42,-10.12,1.2,5.44);here('concrete',-26.56,-22.6,-10.42,-10.12,4.42,5.44)
here('concrete',-26.72,-26.44,-15.0,-10.1,1.2,2.10);here('concrete',-26.72,-22.6,-15.05,-14.68,1.2,4.44)
for k in range(5):here('alu',-26.60,-26.46,-14.66+1.14*k,-14.60+1.14*k,2.1,4.42,0)
for y in (2.1,4.36):here('alu',-26.60,-26.46,-14.66,-10.1,y,y+.06,0)

# ---------------------------------------------------------------- A: paved court and the floor under the building, level with the car park, in scene metres
# The aerial view shows an even court here. Its seaward end is a quay wall with a parapet.
COURT=[(-17.2,-25.6),(-5.6,-24.5),(-5.0,-20.6),(-6.5,-12.1),(-2.0,-11.1),(-3.5,-2.4),(-4.3,-.9),(-14.3,-2.6),(-16.3,7.7),(-5.9,9.5),(-5.0,9.7),(-5.0,13.75),(-17.2,12.65)]
def prism(mat,side,pts,y0,y1):
    V=lambda y:[Vector((x,-z,y)) for x,z in pts];n=len(pts)
    put(mat,V(y1),[tuple(reversed(range(n)))]);put(side,V(y0)+V(y1),[(i,n+i,n+(i+1)%n,(i+1)%n) for i in range(n)])
prism('paving','concrete',COURT,-1.6,1.68)
here('concrete',-5.28,-5.0,9.55,13.8,1.6,2.62)
# ---------------------------------------------------------------- mesh, UV, light
scene=bpy.context.scene
for o in list(bpy.data.objects):bpy.data.objects.remove(o)
LIT=('paving','concrete','awning','board','roof');ALB=dict(paving=(.30,.28,.24),concrete=(.36,.35,.31),awning=(.62,.56,.42),board=(.72,.71,.67),roof=(.24,.23,.21),glass=(.05,.06,.065),dark=(.02,)*3,alu=(.5,.5,.48),galv=(.4,)*3,strut=(.45,.43,.38),cable=(.05,)*3,sign=(.03,.14,.35),door=(.05,.09,.08))
objs={}
for name,(V,F) in MESH.items():
    me=bpy.data.meshes.new(name);me.from_pydata(V,[],F);me.validate()
    m=bpy.data.materials.new('Institute / '+name);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*ALB[name],1);b.inputs['Roughness'].default_value=.8
    me.materials.append(m);o=bpy.data.objects.new('Institute '+name,me);scene.collection.objects.link(o);objs[name]=o
    bm=bmesh.new();bm.from_mesh(me)
    if name in('roof','paving'):                                        # single sheets: turn every one of them up
        bm.normal_update();bmesh.ops.reverse_faces(bm,faces=[f for f in bm.faces if f.normal.z<0])
    elif name!='glass':bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    bm.to_mesh(me);bm.free()
def select(o):
    bpy.ops.object.select_all(action='DESELECT')
    for q in o:q.select_set(True)
    bpy.context.view_layer.objects.active=o[0]
lit=[objs[k] for k in LIT];select(lit);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60),island_margin=.0008,area_weight=0,correct_aspect=True);bpy.ops.uv.select_all(action='SELECT')
bpy.ops.uv.average_islands_scale();bpy.ops.uv.pack_islands(margin=.0008,rotate=True);bpy.ops.object.mode_set(mode='OBJECT')
size=arg('--bake',0)
if size:
    scene.render.engine='CYCLES';p=bpy.context.preferences.addons['cycles'].preferences;p.compute_device_type='OPTIX';p.get_devices()
    for d in p.devices:d.use=d.type=='OPTIX'
    scene.cycles.device='GPU';scene.cycles.samples=arg('--samples',192);scene.cycles.seed=7;scene.cycles.diffuse_bounces=3;scene.cycles.max_bounces=4
    w=bpy.data.worlds.new('sky');w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1);scene.world=w
    me=bpy.data.meshes.new('ground');me.from_pydata([(-200,-200,-.05),(200,-200,-.05),(200,200,-.05),(-200,200,-.05)],[],[(0,1,2,3)]);gm=bpy.data.materials.new('ground');gm.use_nodes=True;gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.24,.22,.18,1);me.materials.append(gm);ground=bpy.data.objects.new('ground',me);scene.collection.objects.link(ground)
    img=bpy.data.images.new('sky',size,size,float_buffer=True);img.colorspace_settings.name='Non-Color'
    for o in lit:
        nt=o.data.materials[0].node_tree;t=nt.nodes.new('ShaderNodeTexImage');t.image=img;nt.nodes.active=t
    select(lit);scene.render.bake.use_pass_direct=True;scene.render.bake.use_pass_indirect=True;scene.render.bake.use_pass_color=False
    scene.render.bake.margin=6;scene.render.bake.margin_type='EXTEND'
    bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},use_clear=True)
    import numpy as np
    a=np.empty(size*size*4,np.float32);img.pixels.foreach_get(a);a=a.reshape(size,size,4);l=a[...,:3].mean(-1);print('SKY mean',float(l[l>0].mean()),'p99',float(np.percentile(l,99)))
    a[...,:3]=np.sqrt(np.clip(l,0,1))[...,None];a[...,3]=1                                                # stored as square root, 8 bit
    img2=bpy.data.images.new('out',size,size);img2.colorspace_settings.name='Non-Color';img2.pixels.foreach_set(a.ravel());img2.filepath_raw=str(OUT/'institute-sky.webp');img2.file_format='WEBP';img2.save(quality=88)
    bpy.data.objects.remove(ground)
if '--views' in ARGS:                                       # the shell seen by the cameras of the survey, for overlaying on the photographs
    import numpy as np
    D=json.loads((ROOT/'build/survey.json').read_text());S={'046':(5985,3991),'204':(4608,3456),'198':(4000,1800),'031r':(4578,2312),'125':(2560,1440),'183':(2560,1440),'026':(4000,3000)}
    scene.render.engine='CYCLES';p=bpy.context.preferences.addons['cycles'].preferences;p.compute_device_type='OPTIX';p.get_devices()
    for d in p.devices:d.use=d.type=='OPTIX'
    scene.cycles.device='GPU';scene.cycles.samples=24;scene.cycles.use_denoising=True;scene.cycles.denoiser='OPTIX'
    w=bpy.data.worlds.new('sky');w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.45,.6,.85,1);scene.world=w
    sun=bpy.data.objects.new('sun',bpy.data.lights.new('sun','SUN'));sun.data.energy=3;sun.rotation_euler=(.9,0,-.9);scene.collection.objects.link(sun)
    cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam'));scene.collection.objects.link(cam);scene.camera=cam;cam.data.sensor_width=36;cam.data.clip_end=5000
    def rodrigues(r):
        t=np.linalg.norm(r);k=np.array(r)/t;K=np.array([[0,-k[2],k[1]],[k[2],0,-k[0]],[-k[1],k[0],0]]);return np.eye(3)+math.sin(t)*K+(1-math.cos(t))*K@K
    for name,(w0,h0) in S.items():
        c=D['cameras'][name];R=rodrigues(c[:3]);o=W(0,0,0);lin=lambda d:W(d[0],d[2],d[1])-o      # rows of R: right, down, forward in u,y,v
        r,d,f=(lin(R[i]) for i in range(3));from mathutils import Matrix
        M=Matrix((r,-d,-f)).transposed().to_4x4();M.translation=W(c[3],c[5],c[4]+.75);cam.matrix_world=M
        cam.data.lens=math.exp(c[6])/max(w0,h0)*36;scene.render.resolution_x=1600;scene.render.resolution_y=round(1600*h0/w0);scene.render.filepath=str(ROOT/f'build/shots/shell/{name}.png');bpy.ops.render.render(write_still=True)
    for o in (sun,cam):bpy.data.objects.remove(o)
for o in objs.values():o.data.materials[0].node_tree.nodes.clear()
select(list(objs.values()))
bpy.ops.export_scene.gltf(filepath=str(OUT/'institute.glb'),export_format='GLB',use_selection=True,export_yup=True,export_normals=True,export_texcoords=True,export_animations=False)
print('INSTITUTE',{k:len(o.data.polygons) for k,o in objs.items()},'bytes',(OUT/'institute.glb').stat().st_size)
(ROOT/'build/institute.json').write_text(json.dumps({k:len(o.data.polygons) for k,o in objs.items()}))
