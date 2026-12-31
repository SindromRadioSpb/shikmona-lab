import * as T from 'three'
import type {RidgeContact} from './ridgeContact'
import {residentialFinish} from './distantFacades'
import {HouseDetails} from './carmelDetails'
import {Family,fitElevation} from './carmelElevations'
import {CarmelLightmap} from './carmelLightmap'
import {fitRoof} from './carmelRoofs'
import {occupiedFrontage} from './carmelFrontage'
import {RidgePlants} from './ridgePlants'
import mapped from './landscapeCity.json'
import concreteURL from './concrete_wall_006-diff.jpg'

/** Sample the existing CC0 scan as raw luminance, without baking
 * additional light or the colour of the concrete into whitewash. */
export async function loadHomeFinish(){
 const texture=await new T.TextureLoader().loadAsync(concreteURL)
 texture.wrapS=texture.wrapT=T.RepeatWrapping
 return texture
}

type Footprint=[number,number,number[][]]
type Layer={vertices:number[],colors:number[],uv:number[],styles:number[],shadow:number[]}
const layer=():Layer=>({vertices:[],colors:[],uv:[],styles:[],shadow:[]})
const plaster=[0xcabea7,0xe5e1d4,0xbabdb3,0xd9b698,0xece8e0,0xb8bab0,0xcbbb9f,0xaf9180,0xcdc7b7,0xe4dfce,0xc4bcaf,0xc3c1bd]
const whitewash=[0xd0cabb,0xc6c2b1,0xaca896,0xe0decf,0xbdb4a4,0xd2cab5]
const apartment=[0xf0ebe2,0xe3ddd0,0xe4e2dd,0xe8decb,0xd2cdc5,0xdcdacc]
// A blue and ochre group with PV roofs, suggested by the view from
// the ridge. These are artistic variations, not verified building uses.
const civic=new Map([[17300,0xb5d4e4],[17304,0x90bdd4],[17356,0xcbb491],[17310,0xe2decb]])

function mesh(data:Layer,walls:boolean,wear:T.Texture,contact:T.DataTexture){
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(data.vertices,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(data.colors,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2))
 geometry.setAttribute('homeStyle',new T.Float32BufferAttribute(data.styles,4))
 geometry.setAttribute('cityUV',new T.Float32BufferAttribute(data.shadow,2))
 geometry.computeVertexNormals()
 const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.86,envMapIntensity:.48})
 residentialFinish(material,wear,contact,walls)
 const object=new T.Mesh(geometry,material)
 object.name=material.name
 return object
}

/** Apartment bands follow the original footprints and estimated heights.
 * Local coordinates are map metres, transformed once by the terrain group. */
export function neighborhoods(heightAt:(x:number,z:number)=>number,shade:RidgeContact,finish:T.Texture,gust={value:0},growth?:T.Group){
 const compact=typeof matchMedia!=='undefined'&&(matchMedia('(pointer: coarse)').matches||innerWidth<650)
 const wall=layer(),roof=layer(),details=new HouseDetails(),atlas=new CarmelLightmap(compact)
 const point=new T.Color()
 const occupied=occupiedFrontage(growth)
 const fringe=growth?.getObjectByName('Shrub fringe') as T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>|undefined
 const beds=fringe?.material.map?new RidgePlants(shade):undefined
 // Allocate the atlas from the coast up the slope. If a distant shelf
 // cannot fit, it never displaces a closer roof or stair landing.
 const buildings=(mapped as Footprint[]).map(([height,seed,points])=>{
  const cx=points.reduce((sum,p)=>sum+p[0],0)/points.length,cz=points.reduce((sum,p)=>sum+p[1],0)/points.length
  return {height,seed,points,cx,cz,distance:Math.hypot(cx,cz)}
 }).sort((a,b)=>a.distance-b.distance)
 for(const {height,seed,points,cx,cz,distance} of buildings){
  const ground=points.map(([x,z])=>heightAt(x,z))
  if(ground.every(y=>y<0))continue
  const poly=points.map(([x,z])=>new T.Vector2(x,z))
  const bottom=Math.min(...ground)-2.1,area=T.ShapeUtils.area(poly)
  const mass=Math.sqrt(Math.abs(area)),ccw=area>0
  shade.plant(cx,cz,mass*.96,mass*.91,.82)
  const median=[...ground].sort((a,b)=>a-b)[Math.floor(ground.length*.5)]
  const top=Math.max(median+height,Math.max(...ground)+height*.57)
  const bounds=new T.Box2().setFromPoints(poly),extent=bounds.getSize(new T.Vector2())
  const surface=atlas.surface(bounds.min.x,bounds.min.y,extent.x,extent.y,distance)
  const triangles=T.ShapeUtils.triangulateShape(poly,[])
  const floors=Math.max(1,Math.round(height/3.05)),floor=T.MathUtils.clamp(height/floors,2.93,3.36)
  const lengths=poly.map((v,i)=>v.distanceTo(poly[(i+1)%poly.length]))
  const long=Math.max(...lengths),major=lengths.indexOf(long)
  if(long<.12)continue
  const majorX=(points[(major+1)%points.length][0]-points[major][0])/long
  const majorZ=(points[(major+1)%points.length][1]-points[major][1])/long
  const campus=distance<430&&civic.has(seed)
  const family=campus?Family.civic:height>20||poly.length>15?Family.tower:
   long>31&&height<=16?Family.walkup:seed%4===0?Family.terrace:Family.flats
  const paint=campus?civic.get(seed)!:family===Family.tower?apartment[seed%apartment.length]:plaster[seed%plaster.length]
  point.setHex(whitewash[seed%whitewash.length])
  if(distance>900)point.multiplyScalar(.77)
  for(const tri of triangles){
   for(const idx of tri){
    const [x,z]=points[idx]
    roof.vertices.push(x,top,z)
    roof.colors.push(point.r,point.g,point.b)
    roof.uv.push((x-cx)*majorX+(z-cz)*majorZ,(z-cz)*majorX-(x-cx)*majorZ)
    roof.styles.push(family,seed%863,0,0)
    if(surface)surface.uv(roof.shadow,x,z);else roof.shadow.push(0,0)
   }
  }
  point.setHex(paint)
  for(let i=0;i<points.length;i++){
   const j=(i+1)%points.length,length=lengths[i]
   if(length<.12)continue
   const [x,z]=points[i],[xx,zz]=points[j],dx=xx-x,dz=zz-z
   const tx=dx/length,tz=dz/length,nx=ccw?tz:-tz,nz=ccw?-tx:tx
   const bayWidth=family===Family.walkup?3.36:family===Family.tower?3.83:3.03+.108*(seed%7)
   const bays=Math.max(1,Math.round(length/bayWidth)),unit=(seed*7+i*73)%863
   const chart=atlas.surface(0,0,length,top-bottom,distance)
   const tone=.95+.053*Math.sin(unit+.74)
   for(const [t,high] of [[0,0],[0,1],[1,1],[0,0],[1,1],[1,0]]){
    const y=high?top:bottom,illumination=high?tone:.56
    wall.vertices.push(x+t*dx,y,z+t*dz)
    wall.uv.push(t*bays,(top-y)/floor)
    const service=family===Family.walkup&&nx<-.15&&length>21
    wall.styles.push(service?5:family,unit,y-ground[t?j:i],length/bays)
    wall.colors.push(point.r*illumination,point.g*illumination,point.b*illumination)
    if(chart)chart.uv(wall.shadow,t*length,top-y);else wall.shadow.push(0,0)
   }
   if(distance<1250&&length>5){
    const count=Math.floor(length/4)
    for(let k=0;k<count;k++)shade.plant(x+dx*(k+.5)/count,z+dz*(k+.5)/count,5.2,5.2,.64)
   }
   if(distance<1170)fitElevation(details,chart,heightAt,{x,z,tx,tz,nx,nz,length,top,bottom,height,
    distance,floor,bays,family,seed,unit,plaster:paint,compact},occupied,beds)
  }
  if(distance<1100&&height>=6&&triangles.length){
   fitRoof(details,surface,{poly,top,seed,height,mass,distance,civic:campus,compact})
  }else if(height>6&&seed%5!==0&&triangles.length){
   // Preserve the stepped mountain skyline beyond the detailed district.
   const tri=triangles.reduce((best,t)=>Math.abs(T.ShapeUtils.area(t.map(k=>poly[k])))>
    Math.abs(T.ShapeUtils.area(best.map(k=>poly[k])))?t:best)
   const x=tri.reduce((a,k)=>a+points[k][0],0)/3,z=tri.reduce((a,k)=>a+points[k][1],0)/3
   const extent=Math.min(6.2,Math.sqrt(Math.abs(T.ShapeUtils.area(tri.map(k=>poly[k]))))*.57)
   if(extent>1){
    const lift=1.61+.43*(seed%6),a=Math.atan2(majorZ,majorX)
    details.box(x,top+lift*.5,z,extent,lift,extent*.78,a,paint)
    details.box(x,top+lift+.034,z,extent+.27,.11,extent*.78+.19,a,0xddd9cb)
   }
  }
 }
 const group=new T.Group()
 group.name='Carmel residential district'
 group.add(mesh(wall,true,finish,atlas.texture),mesh(roof,false,finish,atlas.texture),details.mesh(finish,gust))
 if(beds&&fringe?.material.map)group.add(beds.mesh(fringe.material.map,compact?2:3,'distant · courtyard planting',685))
 return group
}
