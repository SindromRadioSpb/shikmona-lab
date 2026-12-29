import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer'
import {strict as assert} from 'node:assert'

// Source meshes stay editable. INDICES preserves even the starting corner of
// each triangle, important for the facade cuts and the walking surface.
export async function compressHarbor(input){
 await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready])
 const end=20+input.readUInt32LE(12)
 const d=JSON.parse(input.toString('utf8',20,end))
 const ext='EXT_meshopt_compression'
 if(d.buffers.length!==1||d.extensionsUsed?.includes(ext))return input
 const pieces=[]
 let size=0,fallback=0
 function append(data){
  const start=size,padding=(4-data.length%4)%4
  pieces.push(data,Buffer.alloc(padding))
  size+=data.length+padding
  return start
 }
 for(const [i,v] of d.bufferViews.entries()){
  const start=end+8+(v.byteOffset??0)
  const raw=input.subarray(start,start+v.byteLength)
  const attrs=d.accessors.filter(a=>a.bufferView===i)
  const count=attrs[0]?.count,stride=raw.length/count
  const mode=v.target===34963?'INDICES':'ATTRIBUTES'
  if(attrs.length===1&&!attrs[0].byteOffset&&count>=32&&Number.isInteger(stride)&&
     (mode==='INDICES'?[2,4].includes(stride):stride%4===0&&stride<=256)){
   const code=MeshoptEncoder.encodeGltfBuffer(raw,count,stride,mode)
   if(code.length+145<raw.length){
    const check=Buffer.alloc(raw.length)
    MeshoptDecoder.decodeGltfBuffer(check,count,stride,code,mode)
    assert(check.equals(raw),'Non-lossless mesh buffer '+i)
    v.extensions={...v.extensions,[ext]:{buffer:0,byteOffset:append(code),byteLength:code.length,byteStride:stride,count,mode}}
    v.buffer=1;v.byteOffset=fallback;fallback+=Math.ceil(raw.length/4)*4
    continue
   }
  }
  v.byteOffset=append(raw)
 }
 if(!fallback)return input
 d.buffers=[{byteLength:size},{byteLength:fallback,extensions:{[ext]:{fallback:true}}}]
 for(const key of ['extensionsUsed','extensionsRequired'])d[key]=[...(d[key]??[]),ext]
 const json=Buffer.from(JSON.stringify(d)),length=Math.ceil(json.length/4)*4
 const header=Buffer.alloc(28+length,32)
 input.copy(header,0,0,20)
 header.writeUInt32LE(header.length+size,8);header.writeUInt32LE(length,12)
 json.copy(header,20)
 header.writeUInt32LE(size,20+length);header.write('BIN\0',24+length)
 return Buffer.concat([header,...pieces])
}
