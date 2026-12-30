import {strict as assert} from 'node:assert'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {compressHarbor} from '../lab/harbor-compression.mjs'

const glb=await readFile(new URL('../lab/tide/harbor/distant-groves.glb',import.meta.url))
const packed=await compressHarbor(glb)
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const parse=async b=>(await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')).scene
const [original,compressed]=await Promise.all([parse(glb),parse(packed)])
const kinds=['Pine','Carob','Cypress','RoadPalm','Estate']
for(const key of kinds){
 const shape=original.getObjectByName(key)?.geometry
 const other=compressed.getObjectByName(key)?.geometry
 assert(shape&&other,'Missing study '+key)
 for(const field of ['position','normal','color']){
  const a=shape.getAttribute(field)
  assert(a.array.every(Number.isFinite))
  assert.equal(a.count,shape.getAttribute('position').count)
  assert.deepEqual(a.array,other.getAttribute(field).array)
 }
 assert.deepEqual(shape.index.array,other.index.array)
 assert(shape.index.array.every(i=>i<shape.getAttribute('position').count))
 shape.computeBoundingBox()
 const {min,max}=shape.boundingBox
 if(key==='Estate')assert(max.x-min.x>3&&max.x-min.x<5&&Math.abs(min.y)<.05)
 else assert(min.y<0&&max.y>.93&&max.y<1.22,key+' should straddle the planting datum')
 console.log(key,shape.index.count/3,'triangles')
}
console.log(glb.length,'bytes before;',packed.length,'bytes after lossless meshopt')
