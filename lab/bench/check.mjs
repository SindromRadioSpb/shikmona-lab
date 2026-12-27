// Offline geometry check. Run "node lab/bench/check.mjs" from the repository root.
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const data=await readFile(new URL('./bench.glb',import.meta.url))
assert.equal(data.toString('ascii',0,4),'glTF')
assert.equal(data.readUInt32LE(8),data.length)
const size=data.readUInt32LE(12)
const json=JSON.parse(data.toString('utf8',20,20+size))
const node=name=>{
 const n=json.nodes.find(n=>n.name===name)
 assert(n,'Missing '+name)
 return n
}
const vectors=(name,material)=>{
 const mesh=json.meshes[node(name+'_parts').mesh]
 const primitive=mesh.primitives.find(p=>json.materials[p.material].name===material)
 assert(primitive,material)
 const accessor=json.accessors[primitive.attributes.POSITION]
 const view=json.bufferViews[accessor.bufferView]
 assert.equal(accessor.componentType,5126)
 assert.equal(accessor.type,'VEC3')
 const offset=28+size+(view.byteOffset||0)+(accessor.byteOffset||0)
 return Array.from({length:accessor.count},(_,i)=>[0,1,2].map(axis=>data.readFloatLE(offset+i*(view.byteStride||12)+4*axis)))
}
const near=(actual,expected,eps=.00005)=>assert(Math.abs(actual-expected)<eps,actual+' != '+expected)
for(const n of ['Carrier','IndicatorMount','Shaft','Needle','SmallHand','Glass','Plunger'])node(n)
const wall=vectors('Shaft','Test surface')
const bead=vectors('Plunger','Polished carbide')
const bezel=vectors('Indicator','Black enamel')
const glass=vectors('Glass','Watch glass')
const ink=vectors('Indicator','Dial ink')
const pointer=vectors('Needle','Vermilion')
const maxY=pts=>Math.max(...pts.map(p=>p[1]))
const minY=pts=>Math.min(...pts.map(p=>p[1]))
// Use the inner ends of the marks so the circular outline cannot count as ticks.
const faceTicks=ink.filter(([x,y,z])=>Math.hypot(x,y)>21.5&&Math.hypot(x,y)<23&&z>16.65&&z<16.7)
const divisions=new Set(faceTicks.map(([x,y])=>(Math.round(Math.atan2(x,y)*50/Math.PI)+100)%100))
assert.equal(divisions.size,100,'The dial must have 100 divisions')
assert(maxY(pointer)>22.81&&maxY(pointer)<24.91,'Pointer must end within the graduated band')
const pivot=node('Needle').translation[2]
const handParts=json.meshes[node('Needle_parts').mesh].primitives
const handFront=Math.max(...handParts.map(p=>json.accessors[p.attributes.POSITION].max[2]))
assert(pivot+handFront<Math.min(...glass.map(p=>p[2])),'Pointer and hub must clear the glass')
near(Math.max(...glass.map(p=>p[2])),18.1)
near(maxY(bezel),47.2)
const casing=vectors('Indicator','Ground tool steel')
const stem=vectors('Plunger','Hard chrome')
const lug=vectors('Lug','Ground tool steel')
const outerDiameter=points=>2*Math.max(...points.map(([x,,z])=>Math.hypot(x,z)))
near(2*Math.max(...casing.filter(([,y,z])=>Math.abs(y)<24&&z>0&&z<7)
 .map(([x,y])=>Math.hypot(x,y))),52)
near(outerDiameter(casing.filter(([,y])=>y< -39)),8)
near(minY(casing),-45.4)
near(outerDiameter(stem.filter(([,y])=>y> -56)),4.8)
near(2*Math.max(...lug.map(([x])=>Math.abs(x))),5)
near(2*Math.min(...lug.map(([,y,z])=>Math.hypot(y,z+20))),6.5,.015)
near(maxY(bead)-minY(bead),3)
near(minY(bead),-65.2)
near(node('Plunger').translation[1],.205)
near(2*Math.atan2(node('Needle').rotation[2],node('Needle').rotation[3]),-.205*2*Math.PI)
near(2*Math.atan2(node('SmallHand').rotation[2],node('SmallHand').rotation[3]),.0205*2*Math.PI)
const worldTip=node('Indicator').translation[1]+Math.min(...bead.map(p=>p[1]))
const cy=node('Shaft').translation[1]
near(worldTip,159.795)
near(cy,150)
near(Math.max(...bezel.filter(p=>p[2]>8).map(p=>Math.hypot(p[0],p[1])))*2,57)
const test={rise:50,eccentricity:30}
for(const x of [-80,0,80]){
 const ring=wall.filter(([xx])=>Math.abs(x-xx)<1e-5)
 assert(ring.length>=256,'Missing section at '+x)
 const r=10+test.rise*x/160000
 const ys=ring.map(([,y])=>cy+y*r/10+test.eccentricity*.001)
 const min=worldTip+(.205+.001*(test.rise*x/160-test.eccentricity))
 const max=worldTip+(.205+.001*(test.rise*x/160+test.eccentricity))
 near(Math.max(...ys),max)
 near(cy+(cy-Math.min(...ys)),min)
 near(max-min,.060)
}
const bronze=vectors('Shaft','Vermilion')
assert(bronze.length>0)
near(Math.max(...wall.map(p=>Math.abs(p[0])))*2,200)
console.log('GLB 2.0, bezel Ø57, case Ø52, sleeve Ø8, stem Ø4.8, lug bore Ø6.5, 100 divisions, hands, glass, ball Ø3, shaft Ø20 × 200 and three sections verified.')
