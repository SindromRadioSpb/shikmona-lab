import * as T from 'three'
import outline from './facadeStudyEmblem.json'

/** Physical sign on the blind core, traced in local study photo 031. */
export function emblem(width:number){
 const shape=new T.Shape(outline.map(([x,y])=>new T.Vector2(x*width,-y*width)))
 const g=new T.ExtrudeGeometry(shape,{depth:.058,bevelEnabled:true,bevelSize:.013,bevelThickness:.014,bevelSegments:1})
 const m=new T.MeshStandardMaterial({color:0x246e9c,metalness:.18,roughness:.57})
 const mesh=new T.Mesh(g,m);mesh.name='Blue relief on the blind stair core';mesh.castShadow=mesh.receiveShadow=true
 return mesh
}
