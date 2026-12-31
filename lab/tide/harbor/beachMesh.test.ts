import {describe,it,expect} from 'vitest'
import * as T from 'three'
import {imprintStrand} from './beachSwash'
import {tileFaces,triangleSurface} from './beachMesh'
import {seatGrain,shingleContact} from './beachClasts'
import {installBeachMaterial} from './beachSurface'

describe('coastal elevation',()=>{
 it('packs both 40 m shingle strips alongside the final slip imprint, without a new sampler',()=>{
  const w=1024,h=640,source=new Uint8Array(w*h*2)
  const apron=new T.DataTexture(source,w,h,T.RGFormat)
  const contact=shingleContact(apron),data=contact.image.data as Uint8Array
  const stamp=(z:number)=>seatGrain(contact,28,z,.054)
  const index=(z:number)=>4*(Math.floor((28-16)*h/32)*w+Math.floor((z+112)*w/40)%w)
  stamp(-88)
  expect(data[index(-88)+2]).toBeGreaterThan(130)
  expect(data[index(-48)+3]).toBe(0)
  stamp(-48)
  expect(data[index(-48)+3]).toBeGreaterThan(130)
  stamp(-72)
  expect(data[index(-72.01)+2]).toBeGreaterThan(100)
  expect(data[index(-71.99)+3]).toBeGreaterThan(100)
  const mat=new T.MeshStandardMaterial(),shellColour=new T.Texture<HTMLImageElement>(),shellRelief=new T.Texture<HTMLImageElement>()
  installBeachMaterial(mat,{apron,shellColour,shellRelief,compact:true},{value:0},contact)
  // Shore geometry can still add new imprints before shader compilation.
  const k=index(-88)
  source[k/2]=218;source[k/2+1]=82
  const shader={vertexShader:'',fragmentShader:'',uniforms:{}} as Parameters<typeof mat.onBeforeCompile>[0]
  mat.onBeforeCompile(shader,{} as T.WebGLRenderer)
  expect(shader.uniforms.rockTide.value).toBe(contact)
  expect(shader.uniforms.shadeLimit.value).toBe(8)
  expect([data[k],data[k+1]]).toEqual([218,82])
  expect(data[k+2]).toBeGreaterThan(130)
  expect(data[k+3]).toBeGreaterThan(130)
 })
 it('shares all transition vertices with the fine edge and covers exactly one tile',()=>{
  for(const n of [1,2,4,8,16]){
   const xyz:number[]=[],faces:number[]=[],seen=new Map<number,number>()
   const at=(x:number,z:number)=>{
    const key=x+128*z
    if(seen.has(key))return seen.get(key)!
    const i=xyz.length/3
    xyz.push(x,.45*x+.21*z,z);seen.set(key,i)
    return i
   }
   tileFaces(faces,n,[16,8,4,1],at)
   const count=(col:number,val:number)=>xyz.filter((x,i)=>i%3===col&&x===val).length
   expect(count(0,0)).toBe(17)
   expect(count(2,1)).toBe(Math.max(n,8)+1)
   expect(count(0,1)).toBe(Math.max(n,4)+1)
   expect(count(2,0)).toBe(n+1)
   let area=0
   for(let i=0;i<faces.length;i+=3){
    const [a,b,c]=faces.slice(i,i+3).map(k=>new T.Vector3().fromArray(xyz,3*k))
    const up=b.sub(a).cross(c.sub(a)).y
    expect(up).toBeGreaterThan(0)
    area+=up*.5
   }
   expect(area).toBeCloseTo(1,6)
   const geometry=new T.BufferGeometry()
   geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
   geometry.setIndex(faces)
   const floor=triangleSurface(geometry,[0,1],[0,1],new Uint32Array([0,faces.length]))
   for(const x of [0,.035,.277,.51,.964,1])for(const z of [0,.13,.52,.99,1])
    expect(floor(x,z)).toBeCloseTo(.45*x+.21*z,6)
   expect(floor(1.001,.001)).toBeUndefined()
  }
 })
 it('registers water depth in the rotated shore frame and keeps the offshore map intact',()=>{
  const geometry=new T.BufferGeometry()
  const coords:number[]=[]
  const a=38*Math.PI/180
  for(const [x,z] of [[14,-132],[14,-22],[63,-132],[63,-22]]){
   coords.push(9+x*Math.cos(a)-z*Math.sin(a),.008*(x-14)+.002*(z+132),6+x*Math.sin(a)+z*Math.cos(a))
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  geometry.setIndex([0,1,2,2,1,3])
  const pixels=new Uint8Array(8*8*4).fill(41)
  const map=new T.DataTexture(pixels,8,8,T.RGBAFormat)
  imprintStrand(geometry,map)
  for(let j=0;j<8;j++)for(let i=0;i<8;i++){
   const k=(i+j*8)*4
   expect([pixels[k],pixels[k+1],pixels[k+3]]).toEqual([41,41,255])
   const y=.008*(i+.5)*49/8+.002*(j+.5)*110/8
   expect(Math.abs(pixels[k+2]/255*1.8-.6-y)).toBeLessThan(.0036)
  }
 })
 it('places the eye and loose stones on the rendered diagonal, without bilinear smoothing',()=>{
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute([0,0,0,0,1,1,1,1,0,1,0,1],3))
  geometry.setIndex([0,1,2,2,1,3])
  const floor=triangleSurface(geometry,[0,1],[0,1],new Uint32Array([0,6]))
  expect(floor(.5,.5)).toBe(1)
  expect(floor(.25,.25)).toBe(.5)
  expect(floor(.75,.75)).toBe(.5)
 })
})

it('registers the southern contact in alpha without moving the original bed or phase channels',()=>{
 const angle=T.MathUtils.degToRad(38)
 const geo=new T.BufferGeometry(),position:number[]=[]
 const surface=(x:number,z:number)=>.0023*x+.002*z+.23
 for(const [x,z] of [[8,-250],[8,0],[86,-250],[86,0]]){
  position.push(9+x*Math.cos(angle)-z*Math.sin(angle),surface(x,z),6+x*Math.sin(angle)+z*Math.cos(angle))
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(position,3));geo.setIndex([0,1,2,2,1,3])
 const n=16,data=new Uint8Array(n*n*4).fill(77)
 const depth=new T.DataTexture(data,n,n,T.RGBAFormat)
 imprintStrand(geo,depth,true)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const k=4*(i+j*n),u=(i+.5)/n,v=(j+.5)/n
  expect([data[k],data[k+1]]).toEqual([77,77])
  expect(Math.abs(data[k+2]*1.8/255-.6-surface(14+49*u,-132+110*v))).toBeLessThan(.0036)
  expect(Math.abs(data[k+3]*1.8/255-.6-surface(31+47*u,-243+122*v))).toBeLessThan(.0036)
 }
 geo.dispose();depth.dispose()
})
