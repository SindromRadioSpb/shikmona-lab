// Views of the development scene from free cameras or from the surveyed photographs.
//   node scripts/recon/look.mjs OUTDIR name=ex,ey,ez,tx,ty,tz,fov … | photo:046 …
import {chromium} from 'playwright'
import {mkdirSync,readFileSync} from 'node:fs'
import {gpuSlot} from '../gpu-slot.mjs'
const [out,...views]=process.argv.slice(2);mkdirSync(out,{recursive:true})
const light=process.env.LIGHT??'day',free=await gpuSlot(),b=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
try{
 const p=await b.newPage({viewport:{width:1440,height:900}});p.on('pageerror',e=>console.log('error',String(e).slice(0,300)));p.on('console',m=>{if(m.type()==='error'||/THREE/.test(m.text()))console.log(m.text().slice(0,900))})
 await p.goto((process.env.DEV??'http://localhost:5199/')+'?lang=ru#/tide/orbit/facade/photo/'+light);await p.waitForSelector('#harbor-live[data-ready=true]',{timeout:100000});await p.waitForTimeout(800)
 const survey=JSON.parse(readFileSync('build/survey.json','utf8')),size={'046':[5985,3991],'204':[4608,3456],'198':[4000,1800],'031r':[4578,2312],'125':[2560,1440],'183':[2560,1440],'026':[4000,3000]}
 for(const v of views){
  const photo=v.startsWith('photo:')?v.slice(6):'',[name,nums]=photo?['p'+photo,'']:v.split('=')
  const url=await p.evaluate(({nums,cam:c,size})=>{
   const {T,scene,cam,gl}=globalThis.shikmona,k=new T.PerspectiveCamera(45,1.6,.3,9000);let w=1600,h=1000
   k.layers.mask=cam.layers.mask
   if(c){
    const a=10*Math.PI/180,C=Math.cos(a),S=Math.sin(a),dir=(u,y,v)=>new T.Vector3(u*C-v*S,y,u*S+v*C),r=new T.Vector3(c[0],c[1],c[2]),R=new T.Matrix4().makeRotationAxis(r.clone().normalize(),r.length()),e=R.elements
    const row=i=>dir(e[i],e[i+4],e[i+8]),right=row(0),down=row(1),fwd=row(2);h=Math.round(1600*size[1]/size[0])
    k.matrixAutoUpdate=false;k.matrix.makeBasis(right,down.negate(),fwd.clone().negate());k.matrix.setPosition(dir(c[3]-9.14,0,c[5]-6.4).add(new T.Vector3(-1.5,c[4]+.75,-1)));k.matrix.decompose(k.position,k.quaternion,k.scale)
    k.fov=2*Math.atan(size[1]/2/Math.exp(c[6]))*180/Math.PI
   }else{const q=nums.split(',').map(Number);k.position.set(q[0],q[1],q[2]);k.lookAt(q[3],q[4],q[5]);k.fov=q[6]??50;k.updateMatrix()}
   k.aspect=w/h;k.updateProjectionMatrix();k.updateMatrixWorld(true)
   const t=new T.WebGLRenderTarget(w,h,{samples:4,colorSpace:T.SRGBColorSpace}),old=gl.getRenderTarget();gl.shadowMap.needsUpdate=true;gl.setRenderTarget(t);gl.render(scene,k)
   const d=new Uint8Array(w*h*4);gl.readRenderTargetPixels(t,0,0,w,h,d);gl.setRenderTarget(old);t.dispose()
   const cv=document.createElement('canvas');cv.width=w;cv.height=h;const x=cv.getContext('2d'),im=x.createImageData(w,h)
   const tone=v=>{v/=255;v*=1.05;return 255*Math.min(1,v)};for(let y=0;y<h;y++)for(let i=0;i<w*4;i++)im.data[y*w*4+i]=i%4===3?255:tone(d[(h-1-y)*w*4+i]);x.putImageData(im,0,0);return cv.toDataURL('image/jpeg',.92)
  },{nums,cam:photo?survey.cameras[photo]:null,size:size[photo]})
  const {writeFileSync}=await import('node:fs');writeFileSync(`${out}/${name}.jpg`,Buffer.from(url.split(',')[1],'base64'))
 }
}finally{await b.close();free()}
