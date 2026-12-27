/** Export only the static opaque triangles required to reproduce the baked contact shading. */
import {createServer} from 'vite'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import * as T from 'three'

const here=dirname(fileURLToPath(import.meta.url)),root=resolve(here,'../../..')
const out=resolve(root,'build/campus-study')
await mkdir(out,{recursive:true})
const triangles=[],original=[]
let trim,register
const server=await createServer({configFile:false,root,cacheDir:'build/campus-study/vite-bake',optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true},logLevel:'error'})
// This geometry-only build never allocates a WebGL context or fetches any textures.
const stock=T.TextureLoader.prototype.loadAsync
T.TextureLoader.prototype.loadAsync=async()=>new T.Texture()
try{
 const {facadeDetails,cutRegisteredAtrium,registerSeawardWing}=await server.ssrLoadModule('/lab/tide/harbor/details.ts');trim=cutRegisteredAtrium;register=registerSeawardWing
 const set=await facadeDetails();register(set)
 set.updateMatrixWorld(true)
 set.traverse(mesh=>{
   if(!mesh.isMesh||!mesh.visible||mesh.material.transparent)return
   const p=mesh.geometry.getAttribute('position'),idx=mesh.geometry.getIndex()
   const v=new T.Vector3(),m=new T.Matrix4()
   for(let s=0;s<(mesh.isInstancedMesh?mesh.count:1);s++){
    if(mesh.isInstancedMesh){mesh.getMatrixAt(s,m);m.premultiply(mesh.matrixWorld)}else m.copy(mesh.matrixWorld)
    for(let i=0;i<(idx?.count??p.count);i++){
     v.fromBufferAttribute(p,idx?.getX(i)??i).applyMatrix4(m)
     triangles.push(v.x,v.y,v.z)
    }
   }
 })
}finally{
 T.TextureLoader.prototype.loadAsync=stock
 await server.close()
}
const glb=await readFile(resolve(here,'campus.glb'))
const jsonLength=glb.readUInt32LE(12),doc=JSON.parse(glb.toString('utf8',20,20+jsonLength)),bin=glb.subarray(28+jsonLength)
function scalar(id,index,component=0){
 const a=doc.accessors[id],b=doc.bufferViews[a.bufferView],n=a.type==='VEC3'?3:1
 const bytes=({5121:1,5123:2,5125:4,5126:4})[a.componentType]
 const address=(b.byteOffset??0)+(a.byteOffset??0)+index*(b.byteStride??n*bytes)+component*bytes
 if(a.componentType===5126)return bin.readFloatLE(address)
 return bin.readUIntLE(address,bytes)
}
for(const node of doc.nodes){
 if(node.mesh===undefined||/palm|littoral/i.test(node.name))continue
 const m=new T.Matrix4().compose(new T.Vector3(...(node.translation??[0,0,0])),new T.Quaternion(...(node.rotation??[0,0,0,1])),new T.Vector3(...(node.scale??[1,1,1])))
 for(const prim of doc.meshes[node.mesh].primitives){
  const pos=prim.attributes.POSITION
  for(let i=0;i<doc.accessors[prim.indices].count;i++){
   const index=scalar(prim.indices,i)
   const p=new T.Vector3(scalar(pos,index,0),scalar(pos,index,1),scalar(pos,index,2)).applyMatrix4(m)
   original.push(p.x,p.y,p.z)
  }
 }
}
const baseGeometry=new T.BufferGeometry()
baseGeometry.setAttribute('position',new T.Float32BufferAttribute(original,3))
const base=new T.Mesh(baseGeometry);trim(base);register(base)
for(const coordinate of base.geometry.attributes.position.array)triangles.push(coordinate)
await writeFile(resolve(out,'opaque.f32'),Buffer.from(new Float32Array(triangles).buffer))
console.log(triangles.length/9,'triangles in world metres')
