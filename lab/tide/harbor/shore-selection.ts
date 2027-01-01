import * as T from 'three'
import {beachScans,installBeachMaterial} from './beachSurface'
import {imprintStrand} from './beachSwash'
import {shellBank,shingleContact,stoneGrain} from './beachClasts'
import {loadSpecimens,duneFlowers} from './littoral'
import {registerChannel} from './marineSeaChannel'
import {stormDeposits} from './beachWrack'
import {loadShoreStones,setStone,StoneField,stoneTone,strandStones,type Stone} from './shoreStones'
import {groundHeight} from './landscape'
import shoreTrace from './landscapeShoreline.json'
import stoneUrl from './shore-selection-kurkar.jpg'
import poresUrl from './shore-selection-kurkar-normal.jpg'
import shingleUrl from './shore-selection-shingle.jpg'
import bedUrl from './shore-selection-bed.jpg'
import rippleUrl from './shore-selection-ripple.png'
import bankUrl from './shore-selection-bank.png'
import rockFaceUrl from './shore-selection-rock-face.png'

export const boulderRegion={x:25,z:-79,width:30,depth:29}

export async function selectedCoastMaps(loader:T.TextureLoader){
 const [scans,selected,specimens,stones]=await Promise.all([
  beachScans(loader),
  Promise.all([stoneUrl,poresUrl,shingleUrl,bedUrl,rippleUrl,bankUrl,rockFaceUrl].map(url=>loader.loadAsync(url))),loadSpecimens(),loadShoreStones()
 ])
 const [rockSurface,rockNormal,beachGrains,gravelBed,fieldRipple,rockBank,face022]=selected
 face022.flipY=false;face022.anisotropy=8
 for(const tex of [rockSurface,beachGrains,gravelBed,face022])tex.colorSpace=T.SRGBColorSpace
 for(const tex of [rockSurface,rockNormal,beachGrains,gravelBed,fieldRipple]){
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=8
 }
 rockBank.flipY=false
 registerChannel(rockBank,specimens.channel)
 return {specimens,stones,rockSurface,rockNormal,beachGrains,gravelBed,fieldRipple,rockBank,face022,...scans}
}

type CoastMaps=Awaited<ReturnType<typeof selectedCoastMaps>>

/** The DEM is in map metres; the shore and the wave field live in scene metres. */
export function installStrandSurface(terrain:T.Group,maps:CoastMaps&{apron:T.DataTexture,capping:T.Texture,terrainDepth:T.DataTexture,shoreDay:{value:number}},time:{value:number}){
 const contact=shingleContact(maps.apron)
 terrain.traverse(node=>{
  if(!(node instanceof T.Mesh)||!node.geometry.getAttribute('bank'))return
  imprintStrand(node.geometry,maps.terrainDepth,true)
  installBeachMaterial(node.material as T.MeshStandardMaterial,maps,time,contact)
 })
 terrain.add(duneFlowers(groundHeight,maps.specimens.herbs,time),strandFragments(maps),shellBank(groundHeight,maps.capping,contact,maps.compact))
}

function strandFragments(maps:CoastMaps&{capping:T.Texture,shoreDay:{value:number}}){
 const root=new T.Group()
 let state=70021
 const rand=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296
 const stones:Stone[]=strandStones(maps.stones,groundHeight)
 const angle=T.MathUtils.degToRad(38),cs=Math.cos(angle),sn=Math.sin(angle)
 for(let site=0;site<1420;site++){
  const z=-131+rand()*207,idx=(z+132)*2,k=Math.floor(idx)
  const edge=T.MathUtils.lerp(shoreTrace[k],shoreTrace[k+1],idx-k)
  const x=edge-.32-rand()**1.55*13
  // Loose shingle gathered in patches beyond the beach, along the yard fence.
  const apron=site>=770
  if(!apron&&z>-131&&z<-29)continue
  const cx=apron?-29+rand()*45:x,cz=apron?-28-rand()**1.4*24:z
  if(Math.hypot(cx,cz)<28)continue
  const pale=rand(),count=1+Math.floor(rand()**2*11)
  for(let i=0;i<count;i++){
   const xx=cx+(rand()-.5)*1.13,zz=cz+(rand()-.5)*.76,X=xx*cs-zz*sn+9,Z=xx*sn+zz*cs+6
   const floor=groundHeight(X,Z)
   if(floor<.025||floor>1.56)continue
   const size=.015+(apron?.063:.075)*rand()**2.2
   stones.push(setStone(maps.stones,groundHeight,X,Z,size,i%8,.55+.45*rand(),.7+.3*rand(),rand()*6.283,[rand()*.57-.31,rand()*.52-.26],.18+.2*rand(),stoneTone(.55*pale+.45*rand(),rand(),rand(),new T.Color())))
  }
 }
 const field=new StoneField(stones,maps.stones,maps.capping,maps.shoreDay)
 root.add(field,stormDeposits(groundHeight,maps.capping,stones.map(s=>s.matrix)));return root
}
