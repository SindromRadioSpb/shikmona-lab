// These flat Blender exports contain obsolete layers replaced by the procedural
// shelf, worn-stones.glb and yardPalms(). Keep authoring models untouched.
// This is not a general glTF optimizer. A changed source falls back to Vite.
import {compressHarbor} from './harbor-compression.mjs'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'

const originals={
 'campus.glb':'68769a47a92fa5593fd9c1db7306bbab37748ce01a5ec9803903ff466bd2d5e5',
 'shore.glb':'ab8ee4e434317454d21767c98cced9035b291063a5846eecd9130b278c71fc53'
}

function pack(src){
 const end=20+src.readUInt32LE(12)
 const doc=JSON.parse(src.toString('utf8',20,end))
 doc.nodes=doc.nodes.filter(n=>!['Shore palms','Littoral shelf & stone apron','Kurkar ledges shore',
  // Replaced by institute.glb; exterior.ts drops the same parts on the development server.
  'Main laboratory','Stair core & landward wing','Octagonal tower and roof equipment'].includes(n.name)&&!n.name.startsWith('Raised letters'))
 doc.meshes=doc.nodes.map(n=>doc.meshes[n.mesh])
 doc.scenes[0].nodes=doc.nodes.map((n,i)=>n.mesh=i)
 const keep=(list,ids)=>{const used=[...new Set(ids)].filter(i=>i!=null).sort((a,b)=>a-b);return [used.map(i=>list[i]),new Map(used.map((i,k)=>[i,k]))]}
 const parts=doc.meshes.flatMap(m=>m.primitives),slots=m=>[m.normalTexture,m.occlusionTexture,m.emissiveTexture,m.pbrMetallicRoughness?.baseColorTexture,m.pbrMetallicRoughness?.metallicRoughnessTexture].filter(Boolean)
 const [materials,mat]=keep(doc.materials,parts.map(p=>p.material));doc.materials=materials
 for(const p of parts)if(p.material!=null)p.material=mat.get(p.material)
 const [textures,tex]=keep(doc.textures??[],doc.materials.flatMap(slots).map(t=>t.index));doc.textures=textures
 for(const t of new Set(doc.materials.flatMap(slots)))t.index=tex.get(t.index)
 const [images,img]=keep(doc.images??[],textures.map(t=>t.source));doc.images=images
 for(const t of textures)t.source=img.get(t.source)
 for(const k of ['textures','images','materials'])if(!doc[k].length)delete doc[k]
 const accessors=[],views=[],data=[]
 let size=0
 function view(index){
  const v=doc.bufferViews[index],offset=end+8+v.byteOffset
  const length=(v.byteLength+3)&~3
  data.push(src.subarray(offset,offset+length))
  views.push({...v,byteOffset:size})
  size+=length
  return views.length-1
 }
 function accessor(i){
  const a=doc.accessors[i]
  return accessors.push({...a,bufferView:view(a.bufferView)})-1
 }
 for(const mesh of doc.meshes)for(const p of mesh.primitives){
  for(const k in p.attributes)p.attributes[k]=accessor(p.attributes[k])
  p.indices=accessor(p.indices)
 }
 for(const img of doc.images??[])img.bufferView=view(img.bufferView)
 doc.accessors=accessors
 doc.bufferViews=views
 doc.buffers[0].byteLength=size
 const json=Buffer.from(JSON.stringify(doc))
 const padded=(json.length+3)&~3
 const header=Buffer.alloc(28+padded,32)
 src.copy(header,0,0,20)
 header.writeUInt32LE(header.length+size,8)
 header.writeUInt32LE(padded,12)
 json.copy(header,20)
 header.writeUInt32LE(size,20+padded)
 header.writeUInt32LE(0x004e4942,24+padded)
 return Buffer.concat([header,...data])
}

export default {
 name:'harbor-static-layers',apply:'build',enforce:'pre',
 async load(id){
  const match=id.replaceAll('\\','/').match(/\/(?:tide\/harbor\/(?:shore|campus|worn-stones|dockside|littoral|littoral-palms|coast-field|land-plants|tidal-concrete|gull|distant-groves|quay-metal|architecture-portal|architecture-rooms|institute)|tide\/world\/room|bench\/bench)\.glb\?url$/)
  if(!match)return
  const name=match[0].split('/').at(-1).split('?')[0],src=await readFile(id.split('?')[0])
  if(originals[name]&&createHash('sha256').update(src).digest('hex')!==originals[name]){
   this.warn('New '+name+' — using complete authoring asset')
   return
  }
  const ref=this.emitFile({type:'asset',name,source:await compressHarbor(originals[name]?pack(src):src)})
  return 'export default import.meta.ROLLUP_FILE_URL_'+ref
 }
}
