// Repack the licensed radiance map as log RGB for the visible sky and
// a much smaller linear HDRI for reflections. There is one directional
// sun in the scene, so its solar core is clipped in the ambient map.
import {readFileSync,writeFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {FloatType} from 'three'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
const source=readFileSync(process.argv[2])
const hdr=new HDRLoader().setDataType(FloatType).parse(source.buffer.slice(source.byteOffset,source.byteOffset+source.byteLength))
const {width:w,height:h,data}=hdr
if(w!==4096||h!==2048)throw Error('Use the 4K Industrial Sunset 02 (Pure Sky) source')
const prefix='lab/tide/harbor/'
let peak=0,x=0,y=0
const pixels=Buffer.alloc(w*1088*3)
for(let i=0;i<w*1088;i++){
 if(data[i*4]>peak){peak=data[i*4];x=i%w;y=Math.floor(i/w)}
 for(let c=0;c<3;c++)pixels[i*3+c]=Math.min(255,Math.round(255*Math.log2(1+12*data[i*4+c])/8))
}
console.log({peak,x,y,azimuth:((x+.5)/w-.5)*2*Math.PI,elevation:(.5-(y+.5)/h)*Math.PI})
for(const n of [4096,2048]){
 const file=prefix+(n===4096?'air-evening.webp':'air-evening-touch.webp')
 const result=spawnSync('ffmpeg',['-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','4096x1088','-i','-','-vf','scale='+n+':-1:flags=lanczos','-c:v','libwebp','-quality','93','-frames:v','1',file],{input:pixels})
 if(result.status)throw Error(result.stderr.toString())
}
const parts=[Buffer.from('#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 256 +X 512\n')]
for(let j=0;j<256;j++){
 const row=Buffer.alloc(512*4)
 for(let i=0;i<512;i++){
  const sum=[0,0,0]
  for(let v=0;v<8;v++)for(let u=0;u<8;u++){
   const start=4*((8*j+v)*w+8*i+u)
   const ratio=Math.min(1,5.31/Math.max(.0001,data[start]))/64
   for(let c=0;c<3;c++)sum[c]+=data[start+c]*ratio
  }
  const exp=Math.ceil(Math.log2(Math.max(.000001,...sum)))
  for(let c=0;c<3;c++)row[c*512+i]=Math.round(255*sum[c]/2**exp)
  row[1536+i]=exp+128
 }
 parts.push(Buffer.from([2,2,2,0]))
 for(let start=0;start<row.length;start+=128)parts.push(Buffer.from([128]),row.subarray(start,start+128))
}
writeFileSync(prefix+'harbor-evening.hdr',Buffer.concat(parts))
