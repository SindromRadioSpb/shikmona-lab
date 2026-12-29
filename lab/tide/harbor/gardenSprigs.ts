import * as T from 'three'

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const up=V(0,1,0),tau=Math.PI*2
export function gardenRandom(state:number){
 return ()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296
}

/** Metric geometry. UV coordinates are measured from the scan's top left. */
class Plant {
 private xyz:number[]=[]
 private colors:number[]=[]
 private coords:number[]=[]
 private faces:number[]=[]
 readonly silhouette:number[]=[]
 push(p:T.Vector3,tint:T.Color,light:number,u=0,v=0){
  const index=this.xyz.length/3
  this.xyz.push(p.x,p.y,p.z)
  this.colors.push(tint.r*light,tint.g*light,tint.b*light)
  this.coords.push(u,v)
  return index
 }
 quad(a:number,b:number,c:number,d:number){this.faces.push(a,b,d,d,b,c)}
 twig(a:T.Vector3,b:T.Vector3,base:number,tip:number,shade:number){
  const axis=b.clone().sub(a).normalize()
  const n=V().crossVectors(axis,Math.abs(axis.y)>.93?V(1,0,0):up).normalize()
  const e=V().crossVectors(n,axis)
  const color=new T.Color(.74,.88,.68)
  const baseIndex=this.xyz.length/3
  for(let i=0;i<=4;i++){
   const t=i/4,angle=t*tau
   const r=n.clone().multiplyScalar(Math.cos(angle)).addScaledVector(e,Math.sin(angle))
   const j=this.push(a.clone().addScaledVector(r,base),color,shade,.81+t*.073,.34)
   this.push(b.clone().addScaledVector(r,tip),color,shade*1.13,.81+t*.073,.64)
   if(i)this.quad(j-2,j-1,j+1,j)
  }
  const k=baseIndex
  this.silhouette.push(k,k+1,k+4,k+4,k+1,k+5)
 }
 geometry(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(this.coords,2))
  g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
  if(this.silhouette.length)g.userData.silhouette=this.silhouette
  g.setIndex(this.faces);g.computeVertexNormals();g.computeBoundingSphere()
  return g
 }
}

// Petiole, apex, half width in pixels on the unaltered CC0 shrub_04 atlas.
// The blade bends and rolls around its physical midrib.
export const scans=[
 [307,938,291,653,64],[463,950,432,714,73],
 [627,901,580,699,59],[684,597,642,393,59],
 [522,645,490,409,72],[139,328,219,99,57],[586,333,560,75,58]
]
export function shrub(seed:number){
 const rnd=gardenRandom(seed),g=new Plant()
 const woodCount=6+(seed%3)
 const root=V(0,-.055,0),shift=rnd()*tau
 function blade(p:T.Vector3,ray:T.Vector3,slope:number,length:number,age:number,shade:number){
  const [a,b,c,d,half]=scans[Math.floor(rnd()*scans.length)]
  const u=c-a,v=d-b,n=Math.hypot(u,v),width=half/n*length*1.11
  const forward=ray.clone().addScaledVector(up,slope).normalize()
  const across=V().crossVectors(forward,up).normalize().applyAxisAngle(forward,(rnd()-.5)*1.86)
  const normal=V().crossVectors(across,forward).normalize()
  const color=new T.Color(.55,.86,.93).lerp(new T.Color(1.23,1.12,.64),rnd()*.73+age*.11)
  if(age>.66&&rnd()<.059)color.setRGB(1.3,.72,.47)
  const roll=(rnd()-.5)*1.33,down=.12+.42*age+.43*rnd(),curve=(rnd()-.5)*.32
  for(let i=0;i<3;i++){
   const t=i*.5
   const center=p.clone().addScaledVector(forward,t*length).addScaledVector(up,-t*t*length*down).addScaledVector(across,t*t*length*curve)
   const wing=across.clone().applyAxisAngle(forward,t*roll)
   for(let j=-1;j<=1;j++){
    const q=center.clone().addScaledVector(wing,j*width).addScaledVector(normal,Math.abs(j)*width*(.45-.31*t))
    const uvX=(a+t*u-j*half*v/n)/1024,uvY=(b+t*v+j*half*u/n)/1024
    const k=g.push(q,color,shade*(.58+.59*t)*(j===0?.73:j>0?1.08:.98),uvX,uvY)
    if(i&&j!==-1)g.quad(k-4,k-3,k,k-1)
    // A single silhouette preserves the same tip and rolling UVs when
    // the central fold is narrower than a pixel.
    if(i===2&&j===1)g.silhouette.push(k-8,k-6,k-2,k-2,k-6,k)
   }
  }
 }
 // Growth comes from several cut stems. Forks carry alternating leaf pairs.
 for(let i=0;i<woodCount;i++){
  const az=shift+i*2.399963+(rnd()-.5)*.64
  const out=V(Math.cos(az),0,Math.sin(az)),side=V(-out.z,0,out.x)
  const radial=i/woodCount,length=.31+.088*radial+.07*rnd(),h=1.01-.29*radial-.10*rnd()
  const toe=root.clone().addScaledVector(out,.08*rnd())
  const curve=(t:number)=>toe.clone().addScaledVector(up,t*h).addScaledVector(out,length*t*(1.76-.76*t))
   .addScaledVector(side,.061*Math.sin(5*t+az)*t)
  const steps=5
  for(let j=0;j<steps;j++){
   const t=(j+1)/steps,basis=curve(t)
   g.twig(curve(j/steps),basis,.012-.0018*j,.0102-.0018*j,.42+.32*t)
   const s=j%2===0?1:-1
   const dir=out.clone().multiplyScalar(.43+.36*rnd()).addScaledVector(side,s*(.42+.66*rnd())).normalize()
   const reach=(.20+.14*rnd())*(1.14-.48*t),lift=.058+.14*rnd()
   const branch=(f:number)=>basis.clone().addScaledVector(dir,reach*f).addScaledVector(up,(.7+.3*f)*lift*f)
   const knee=branch(.47)
   g.twig(basis,knee,.0048,.0024,.59);g.twig(knee,branch(1),.0024,.0012,.68+.29*t)
   for(let k=0;k<12;k++){
    const f=.056+.94*(k+.22*rnd())/12
    const offset=(k%2===0?1:-1)*(.55+1.06*(1.-f)+.33*rnd())
    const aim=dir.clone().applyAxisAngle(up,offset)
    const shade=(.18+.82*t**1.23)*(.58+.38*f+.38*rnd())
    blade(branch(f),aim,.19+.81*rnd()+.49*f,.095+.093*rnd(),1.-t,shade)
   }
  }
 }
 return g.geometry()
}

/** Fleshy channelled leaf sections, curled edges, a darker underside and
 * an ageing, hardened terminal spine. The basal leaves curve out to the soil. */
export function agave(seed:number){
 const rnd=gardenRandom(seed),g=new Plant()
 const count=28+seed%12
 for(let j=0;j<count;j++){
  const a=2.399963*j+rnd()*.25,age=j/count
  const dir=V(Math.cos(a),0,Math.sin(a)),side=V(-dir.z,0,dir.x)
  const length=(.49+.37*Math.sin(age*2.14))*(.81+.34*rnd()),width=.037+.055*rnd()
  const tilt=.035+.092*rnd()+age*1.21,sweep=(rnd()-.5)*.16,twist=(rnd()-.5)*.76
  const green=new T.Color(0x426e5d).lerp(new T.Color(0x8ba275),rnd()*.58+age*.22)
  const old=age>.86&&rnd()<.62
  const base=old?new T.Color(0x806548):green
  for(let i=0;i<=9;i++){
   const t=i/9,reach=(.035+Math.sin(tilt)*length*t)*(.75+.25*t)
   const rise=length*t*Math.cos(tilt)-.21*age*t*t+.036*Math.sin(t*4.2)
   const mid=dir.clone().multiplyScalar(reach).addScaledVector(side,sweep*t*t)
   mid.y=Math.max(.016,rise+.057*(1-age))
   const across=side.clone().applyAxisAngle(dir,twist*t)
   const bladeN=up.clone().multiplyScalar(Math.sin(tilt)).addScaledVector(dir,-Math.cos(tilt))
   const w=width*(.35+.87*Math.sin(Math.PI*t**.83))*Math.min(1,(1.002-t)*3)
   for(const [k,f] of [[-1,.18],[-.75,.09],[0,-.108],[.75,.09],[1,.18],[0,-.34]]){
    const edge=Math.abs(k)===1
    const pt=mid.clone().addScaledVector(across,k*w).addScaledVector(bladeN,f*w)
    const shade=(.32+.67*Math.min(1,t*2))*(f<-.2?.65:1)*(edge?1.21:1)
    const tint=i===9?new T.Color(0x5e3b20):edge?base.clone().lerp(new T.Color(0xb7a768),.33):base
    const n=g.push(pt,tint,shade)
    if(i&&k!==-1)g.quad(n-7,n-6,n,n-1)
    if(i&&f<-.2)g.quad(n-6,n-11,n-5,n)
   }
  }
 }
 return g.geometry()
}

/** Short grasses at planter edges. Rooted blades replace intersecting grass planes. */
export function tussock(seed:number){
 const rnd=gardenRandom(seed),g=new Plant()
 for(let j=0;j<38;j++){
  const a=rnd()*tau,dir=V(Math.cos(a),0,Math.sin(a)),side=V(-dir.z,0,dir.x)
  const length=.09+.22*rnd(),tilt=.19+.78*rnd(),sag=.17+.64*rnd()
  const origin=V((rnd()-.5)*.085,-.012,(rnd()-.5)*.081)
  const tint=new T.Color(0x5e712e).lerp(new T.Color(0xbfa56b),rnd()**2)
  for(let i=0;i<=4;i++){
   const t=i*.25,w=.0047*(1.01-t)
   const center=origin.clone().addScaledVector(dir,length*t*tilt*(.4+.6*t))
   center.y+=length*t*(1.21-sag*t)
   const n=g.push(center.clone().addScaledVector(side,w),tint,.38+t*.61)
   g.push(center.clone().addScaledVector(side,-w),tint,.43+t*.77)
   if(i)g.quad(n-2,n-1,n+1,n)
  }
 }
 return g.geometry()
}

/** A salt-pruned convex crown of densely overlapping, small, thick leaves.
 * The tip of each short lateral is bound to the stem below it. */
export function windbreak(seed:number,compact:boolean){
 const rand=gardenRandom(seed),g=new Plant()
 const stems=compact?12:16,turn=rand()*tau
 for(let j=0;j<stems;j++){
  const phi=turn+2.399963*j
  const out=V(Math.cos(phi),0,Math.sin(phi)),side=V(-out.z,0,out.x)
  const reach=.46*Math.sqrt((j+.7)/stems)
  const high=.96-.36*(j/stems)**1.83+.127*(rand()-.5)
  const axis=(t:number)=>out.clone().multiplyScalar(reach*(.14+1.38*t-.52*t*t))
    .addScaledVector(up,t*high-.033).addScaledVector(side,.061*Math.sin(5.3*t+phi))
  for(let k=0;k<5;k++){
   const t=(k+1)/5,basis=axis(t)
   g.twig(axis(k/5),basis,.012-.008*t,.01-.007*t,.056+.105*t)
   const slash=(k%2?1:-1)*(.77+.51*rand())
   const dir=out.clone().applyAxisAngle(up,slash)
   const spur=dir.clone().multiplyScalar(.118+.093*rand()).addScaledVector(up,.097+.048*rand())
   const tip=basis.clone().add(spur)
   g.twig(basis,tip,.0047,.0018,.117)
   const young=rand(),color=new T.Color(0x47522b).lerp(new T.Color(0x78804c),young)
   for(let i=0;i<11;i++){
    const u=(i+.6)/11
    const p=basis.clone().lerp(tip,u)
    const blade=dir.clone().applyAxisAngle(up,i*2.399963+.23*rand())
    const wing=V().crossVectors(up,blade).normalize()
    wing.y=.32*(rand()-.5)
    const length=(.064+.058*rand())*(1.13-.39*u)
    const width=length*(.28+.14*rand())
    const q=p.clone().addScaledVector(blade,length).addScaledVector(up,length*(.17+.67*rand()))
    const middle=p.clone().lerp(q,.57).addScaledVector(up,length*.16)
    const tone=rand()<.086?new T.Color(0x967341):color
    const lit=(.13+.93*t**1.7)*(.49+rand()*.66)*(.58+.56*u)
    const n=g.push(p,tone,.45*lit)
    g.push(middle.clone().addScaledVector(wing,width),tone,.75*lit)
    g.push(middle.clone().addScaledVector(up,.44*width),tone,1.24*lit)
    g.push(middle.clone().addScaledVector(wing,-width),tone,.88*lit)
    g.push(q,tone,1.29*lit)
    g.quad(n,n+1,n+4,n+2)
    g.quad(n,n+2,n+4,n+3)
    g.silhouette.push(n,n+1,n+3,n+1,n+4,n+3)
   }
  }
 }
 return g.geometry()
}
