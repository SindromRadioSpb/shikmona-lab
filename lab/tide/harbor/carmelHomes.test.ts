import * as T from 'three'
import {describe,it,expect,vi,afterEach} from 'vitest'
import {neighborhoods} from './landscapeHomes'
import {clearance,panelRows,roofLayout} from './carmelRoofs'
import {CarmelLightmap} from './carmelLightmap'
import {occupiedFrontage,accessClear} from './carmelFrontage'
import {RidgeContact} from './ridgeContact'
import {Family,type Elevation} from './carmelElevations'
import mapped from './landscapeCity.json'

afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks()})

describe('Carmel residential district',()=>{
 it('keeps rooftop tanks, collectors and access huts inside all near footprints without overlap',()=>{
  let tested=0,minEdge=Infinity,minGap=Infinity
  for(const [height,seed,points] of mapped as [number,number,number[][]][]){
   const poly=points.map(p=>new T.Vector2(...p))
   const cx=points.reduce((sum,p)=>sum+p[0],0)/points.length,cz=points.reduce((sum,p)=>sum+p[1],0)/points.length
   const distance=Math.hypot(cx,cz)
   if(distance>=1100||height<6)continue
   const mass=Math.sqrt(Math.abs(T.ShapeUtils.area(poly)))
   const roof={poly,height,seed,mass,distance,top:height+2,civic:false,compact:false}
   const {stairs,stations}=roofLayout(roof)
   const all=stairs?[stairs,...stations]:stations
   for(const [i,a] of all.entries()){
    tested++
    minEdge=Math.min(minEdge,clearance(poly,a.x,a.z)-a.r)
    for(const b of all.slice(i+1))minGap=Math.min(minGap,Math.hypot(a.x-b.x,a.z-b.z)-a.r-b.r)
   }
  }
  expect(tested).toBeGreaterThan(1000)
  expect(minEdge).toBeGreaterThan(.10)
  expect(minGap).toBeGreaterThan(0)
 })
 it('leaves the stair shaft clear and follows the ridge direction on oblique PV roofs',()=>{
  for(const [height,seed,points] of mapped as [number,number,number[][]][]){
   if(![17300,17304,17310,17356].includes(seed))continue
   const poly=points.map(p=>new T.Vector2(...p))
   const roof={poly,height,seed,mass:15,distance:330,top:30,civic:true,compact:false}
   const {angle,stairs}=roofLayout(roof)
   const racks=panelRows(poly,angle,stairs)
   expect(racks.length).toBeGreaterThan(1)
   for(const {x,z,w,d} of racks){
    const c=Math.cos(angle),s=Math.sin(angle)
    for(const u of [-w/2,w/2])for(const v of [-d/2,d/2]){
     expect(clearance(poly,x+c*u-s*v,z+s*u+c*v)).toBeGreaterThan(0)
    }
    if(stairs){
     const dx=stairs.x-x,dz=stairs.z-z
     const u=Math.max(0,Math.abs(dx*c+dz*s)-w/2),v=Math.max(0,Math.abs(dz*c-dx*s)-d/2)
     expect(Math.hypot(u,v)).toBeGreaterThan(stairs.r)
    }
   }
  }
 })
 it('isolates shadow charts and attenuates the solar print on an unlit wall',()=>{
  const atlas=new CarmelLightmap(true)
  const a=atlas.surface(0,0,12,13,320)!,b=atlas.surface(0,0,12,13,320)!
  const image=atlas.texture.image
  const read=(chart:typeof a,x:number,y:number)=>{
   const uv:number[]=[]
   chart.uv(uv,x,y)
   return (image.data as Uint8Array)[Math.floor(uv[1]*image.height)*image.width+Math.floor(uv[0]*image.width)]
  }
  a.wall(6,4,3,.18,1,0,1,1,0)
  expect(read(a,6,5)).toBeGreaterThan(145)
  expect(read(b,6,5)).toBe(0)
  b.wall(6,4,3,.18,1,0,1,-1,0)
  expect(read(b,6,5)).toBe(0)
  expect(read(b,6,4)).toBeGreaterThan(0)
  expect(atlas.surface(0,0,4,8,1521)).toBeUndefined()
 })
 it('reserves the actual parked vehicle bounds and ignores unused instance slots',()=>{
  const parked=new T.InstancedMesh(new T.BoxGeometry(4.3,1.6,1.85),new T.MeshStandardMaterial(),3)
  parked.name='Haifa / parked test'
  parked.count=1
  parked.setMatrixAt(0,new T.Matrix4().makeRotationY(.32).setPosition(-345,19,-127))
  const blocked=occupiedFrontage(new T.Group().add(parked))
  expect(blocked(-345, -127)).toBe(true)
  expect(blocked(-342.75,-127)).toBe(true)
  const edge:Elevation={x:-350,z:-128,tx:1,tz:0,nx:0,nz:1,length:20,top:31,bottom:18,height:12.2,distance:372,floor:3.05,bays:6,
   family:Family.walkup,seed:132,unit:35,plaster:0xffffff,compact:false}
  expect(accessClear(edge,blocked,5,3,2)).toBe(false)
  expect(accessClear(edge,()=>false,5,3,2)).toBe(true)
 })
 it.each([false,true])('builds finite instanced geometry with matched facade, roof and contact attributes, compact=%s',compact=>{
  vi.stubGlobal('matchMedia',()=>({matches:compact}))
  vi.stubGlobal('innerWidth',compact?390:1440)
  const chart=vi.spyOn(CarmelLightmap.prototype,'surface')
  const model=neighborhoods((x,z)=>19+.032*x*.1+.016*z*.1,new RidgeContact(),new T.Texture())
  const missed=chart.mock.calls.filter(([,,w,h,distance],i)=>
   distance<405&&w>=2.25&&h>=1&&!chart.mock.results[i].value)
  expect(missed).toEqual([])
  const wall=model.getObjectByName('distant · balconies and limestone') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
  const roof=model.getObjectByName('distant · roof felt') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
  expect(wall.material.userData.houseContact).toBe(roof.material.userData.houseContact)
  expect(roof.material.userData.houseContact.image.width).toEqual(compact?1024:2048)
  for(const geo of [wall.geometry,roof.geometry]){
   const n=geo.getAttribute('position').count
   expect(n).toBeGreaterThan(14000)
   for(const attribute of ['uv','color','homeStyle','cityUV']){
    expect(geo.getAttribute(attribute).count).toBe(n)
    expect(geo.getAttribute(attribute).array.every(Number.isFinite)).toBe(true)
   }
   expect(geo.getAttribute('cityUV').array.every(u=>u>=0&&u<=1)).toBe(true)
  }
  let instances=0
  model.traverse(o=>{
   if(!(o instanceof T.InstancedMesh))return
   expect(o.instanceMatrix.array.every(Number.isFinite)).toBe(true)
   expect(o.instanceColor?.count).toBe(o.count)
   instances+=o.count
  })
  expect(instances).toBeGreaterThan(15000)
  expect(instances).toBeLessThan(compact?26500:34500)
 })
})
