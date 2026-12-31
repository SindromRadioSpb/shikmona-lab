import {readFile} from 'node:fs/promises'
import {describe,it,expect} from 'vitest'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {compressHarbor} from '../../harbor-compression.mjs'
import {canopyGeometry} from './carmelCrowns'

describe('Carmel crown islands in the Blender and compressed meshes',()=>{
 it('preserves the planted trunk and emits the same lobes and texture coordinates in both builds',async()=>{
  const glb=await readFile(new URL('./distant-groves.glb',import.meta.url))
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const parse=async b=>(await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')).scene
  const original=await parse(glb),packed=await parse(await compressHarbor(glb))
  for(const [kind,n] of [['Carob',11],['Pine',9],['Cypress',6]]){
   const source=original.getObjectByName(kind).geometry
   source.computeBoundingBox()
   for(const compact of [false,true]){
    const g=canopyGeometry(source,kind,compact)
    const release=canopyGeometry(packed.getObjectByName(kind).geometry,kind,compact)
    expect(g.userData.lobes).toBe(n)
    const count=g.attributes.position.count
    expect(g.index.count).toBeLessThan(source.index.count)
    expect(g.index.array.every(i=>i<count)).toBe(true)
    for(const name of ['position','normal','color','sprayCoord','uv']){
     expect(g.attributes[name].count).toBe(count)
     expect(g.attributes[name].array.every(Number.isFinite)).toBe(true)
     expect(g.attributes[name].array).toEqual(release.attributes[name].array)
    }
    g.computeBoundingBox()
    expect(g.boundingBox.min.y).toBeCloseTo(source.boundingBox.min.y,5)
    expect(g.boundingBox.max.y).toBeGreaterThan(.85)
    expect(g.boundingBox.max.y).toBeLessThan(1.29)
   }
  }
 })
})
