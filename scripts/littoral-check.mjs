import {readFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {compressHarbor} from '../lab/harbor-compression.mjs'

const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const parse=async bytes=>(await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')).scene
for(const [filename,expected] of [
 ['littoral',['Channel','Notch','Bedrock','Flake','SandSpurge','Umbels','StrapLeaves']],
 ['littoral-palms',['Pinnate','Drooping','Folded','Splayed','Heel','Spathe']]
]){
 const data=await readFile(new URL('../lab/tide/harbor/'+filename+'.glb',import.meta.url))
 const compact=await compressHarbor(data)
 const [source,decoded]=await Promise.all([parse(data),parse(compact)])
 for(const name of expected){
  const geometry=source.getObjectByName(name).geometry
  const output=decoded.getObjectByName(name).geometry
  for(const key of ['position','color','normal']){
   const values=geometry.getAttribute(key)
   assert.equal(values.count,geometry.getAttribute('position').count,name+' incomplete '+key)
   assert(values.array.every(Number.isFinite),name+' invalid '+key)
   assert.deepEqual(values.array,output.getAttribute(key).array)
  }
  assert.deepEqual(geometry.index.array,output.index.array)
  assert(geometry.index.array.every(i=>i<geometry.getAttribute('position').count))
  if(['Pinnate','Drooping','Folded','Splayed'].includes(name)){
   geometry.computeBoundingBox()
   const {min,max}=geometry.boundingBox
   assert(min.x>-.09&&min.x<.09,name+' detached from the crown')
   assert(max.x>1.36&&max.x<4.2,name+' length outside expected metric scale')
  }
  if(name==='Channel'){
   // The Blender mesh must stay inside the excision in the wave bank
   // and extend above and below the old truncated height range.
   geometry.computeBoundingBox()
   const {min,max}=geometry.boundingBox
   assert(min.x>35&&max.x<42&&min.z> -68.6&&max.z< -64.7)
   assert(min.y<-.3&&max.y>.8)
  }
  console.log(name,geometry.index.count/3,'triangles')
 }
 console.log(data.length,'bytes;',compact.length,'compressed')
}
