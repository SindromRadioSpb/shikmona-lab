// Horizontal sections of the assembled world, from the development server.
//   DEV=http://localhost:5199/ node scripts/recon/slices.mjs OUT.json 0.6 1.6 3 …
import {chromium} from 'playwright'
import {writeFileSync} from 'node:fs'
const [out,...levels]=process.argv.slice(2),b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:640,height:400}});p.on('pageerror',e=>console.log('error',String(e).slice(0,200)))
 await p.goto((process.env.DEV??'http://localhost:5199/')+'?lang=ru#/tide/orbit/facade/photo/day');await p.waitForSelector('#harbor-live[data-ready=true]',{timeout:110000})
 const r=await p.evaluate(levels=>{
  const {T,scene}=globalThis.shikmona,box=[-64,34,-46,36],res={},tall=[];scene.updateMatrixWorld(true)
  const a=[new T.Vector3(),new T.Vector3(),new T.Vector3()]
  scene.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||!o.visible)return;let top=o;while(top.parent&&top.parent!==scene&&top.parent.parent!==scene)top=top.parent
   const name=(top.name||top.type+top.id)+'|'+(o.name||[].concat(o.material)[0]?.name||'')
   const g=o.geometry,P=g.attributes.position;if(!P||P.count>900000)return;g.computeBoundingBox();const B=g.boundingBox.clone().applyMatrix4(o.matrixWorld)
   if(B.max.x<box[0]||B.min.x>box[1]||B.max.z<box[2]||B.min.z>box[3])return
   tall.push([name,...[B.min.x,B.max.x,B.min.y,B.max.y,B.min.z,B.max.z].map(v=>+v.toFixed(1))])
   const ix=g.index,n=ix?ix.count:P.count
   for(let i=0;i<n;i+=3){for(let j=0;j<3;j++)a[j].fromBufferAttribute(P,ix?ix.getX(i+j):i+j).applyMatrix4(o.matrixWorld)
    for(const y of levels){if(Math.min(a[0].y,a[1].y,a[2].y)>y||Math.max(a[0].y,a[1].y,a[2].y)<=y)continue;const q=[]
     for(let j=0;j<3;j++){const s=a[j],e=a[(j+1)%3];if((s.y>y)!==(e.y>y)){const t=(y-s.y)/(e.y-s.y);q.push(s.x+(e.x-s.x)*t,s.z+(e.z-s.z)*t)}}
     if(q.length===4&&q[0]>box[0]&&q[0]<box[1]&&q[1]>box[2]&&q[1]<box[3])((res[y]??={})[name]??=[]).push(q.map(v=>+v.toFixed(2)))}}})
  return {res,tall}},levels.map(Number))
 writeFileSync(out,JSON.stringify(r));console.log(Object.entries(r.res).map(([y,v])=>y+': '+Object.values(v).reduce((s,a)=>s+a.length,0)).join(' | '))
}finally{await b.close()}
