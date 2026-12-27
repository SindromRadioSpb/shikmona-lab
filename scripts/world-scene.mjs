import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdirSync,writeFileSync,openSync,writeSync,closeSync} from 'node:fs'
const dir='build/art'
mkdirSync(dir,{recursive:true})
const srv=await createServer({configFile:'lab/vite.config.mjs',cacheDir:'../build/art/cache',server:{host:'127.0.0.1',port:55947,hmr:false},plugins:[{
 name:'survey',enforce:'pre',
 transform(code,id){
  if(id.endsWith('/tide/exterior.ts'))return code.replace('  cacheMirror(water.water)',`
   globalThis.survey={T,cam,scene,campus,palms,passage,terrain,shore,yard,nav,walkGround,paint,lighting}
   cacheMirror(water.water)`)
 }
}]})
await srv.listen()
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:920},reducedMotion:'reduce'})
 page.on('pageerror',e=>console.error(e))
 page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,900))})
 await page.goto('http://127.0.0.1:55947/?lang=ru#/tide/orbit/passage/day')
 await page.waitForSelector('#harbor-live[data-ready=true]',{timeout:90000})
 const surveyResult=await page.evaluate(()=>{
  const {nav}=window.survey
  const result=[]
  const lane=nav.spawn(-63,8.04,1.64,.5)
  if(!lane||lane.y<3.25||nav.move(lane,7,.47).x< -56.2)throw Error('Service lane lost support above the shore')
  for(const z of [-8.96,-8.46,-7.96])for(const stride of [.1,.0275,.055,.021]){
   let p=nav.spawn(-52,z,1.73)
   const steps=[]
   for(let i=0;i<1350;i++){
    const q=nav.move(p,stride,0)
    if(Math.abs(q.y-p.y)>.01)steps.push(q.toArray().map(n=>+n.toFixed(2)))
    if(q.distanceTo(p)<.001)break
    p=q
   }
   const far=p.x
   for(let i=0;i<1350&&p.x> -45;i++){
    const q=nav.move(p,-stride,0)
    if(q.distanceTo(p)<.001)break
    p=q
   }
   result.push([z,far,steps,p.x,stride])
  }
  return result
 })
 console.log('stairs',JSON.stringify(surveyResult.map(([z,x,,back,d])=>[z,x,back,d])))
 for(const [,x,steps,back] of surveyResult){
  if(back> -45||x< -29||x> -28||steps.filter(([,y])=>y>3.5&&y<=4.35).length<6)
   throw Error('Access to the entrance or the closed door changed')
 }
 const rays=await page.evaluate(()=>{
  const {T,campus,yard}=window.survey
  const out=[]
  for(let x=-74;x<=-20;x+=2){
   let row=x+' '
   for(let z=-7;z<=10;z++){
    const h=new T.Raycaster(new T.Vector3(x,9,z),new T.Vector3(0,-1,0)).intersectObjects([campus,yard],true).filter(h=>h.object.visible&&h.object.material?.isMeshStandardMaterial&&h.point.y>0)
    row+=z+':'+(h[0]?.point.y.toFixed(1)??'-')+' '
   }
   out.push(row)
  }
  return out
 })
 writeFileSync(dir+'/section.txt',rays.join('\n'))
 if(process.argv.includes('--mesh')){
  const fd=openSync(dir+'/geometry.bin','w')
  await page.exposeFunction('savePart',s=>{writeSync(fd,Buffer.from(s,'base64'))})
  const rows=await page.evaluate(async()=>{
   const {campus,palms,passage,terrain,shore,yard}=window.survey
   const meshes=[],rows=[]
   for(const [label,root] of Object.entries({campus,palms,terrain,shore})){
    root.traverseVisible(m=>{
     if(!m.isMesh||m.material?.isShaderMaterial||m.material?.isMeshBasicMaterial&&m.isInstancedMesh)return
     let group=label
     for(let o=m;o;o=o.parent){
      if(o===passage)group='passage'
      if(o===yard)group='yard'
     }
     meshes.push([group,m])
    })
   }
   let offset=0,chunk=''
   function save(buf){
    const data=new Uint8Array(buf.buffer,buf.byteOffset,buf.byteLength)
    const at=offset;offset+=data.length
    for(let i=0;i<data.length;i+=16384)chunk+=String.fromCharCode(...data.subarray(i,i+16384))
    return [at,buf.length]
   }
   for(const [group,m] of meshes){
    const g=m.geometry,mat=m.material
    if(Array.isArray(mat)||!mat.visible||!g.attributes.position?.count)continue
    const pic=t=>t?.image?.src?.split('/').pop().split('?')[0]||''
    const rec={group,name:m.name||m.parent.name||mat.name||group,material:mat.name,base:mat.color.toArray(),metal:mat.metalness,rough:mat.roughness,alpha:mat.opacity,texture:pic(mat.map),cutout:pic(mat.alphaMap),normal:pic(mat.normalMap),flip:mat.map?.flipY,scale:mat.map?.repeat.toArray(),world:m.matrixWorld.toArray()}
    for(const key of ['position','uv','color','normal']){
     const a=g.getAttribute(key)
     if(!a||key==='color'&&!mat.vertexColors)continue
     const size=key==='uv'?2:3,arr=new Float32Array(a.count*size)
     for(let i=0;i<a.count;i++)for(let j=0;j<size;j++)arr[i*size+j]=a.getComponent(i,j)
     rec[key+'Data']=save(arr)
    }
    if(g.index)rec.faces=save(new Uint32Array(g.index.array))
    if(m.isInstancedMesh){
     rec.transforms=save(m.instanceMatrix.array.subarray(0,m.count*16))
     if(m.instanceColor)rec.tints=save(m.instanceColor.array.subarray(0,m.count*3))
    }
    rows.push(rec)
    while(chunk.length>786432){await window.savePart(btoa(chunk.slice(0,786432)));chunk=chunk.slice(786432)}
   }
   if(chunk.length)await window.savePart(btoa(chunk))
   return rows
  })
  closeSync(fd)
  writeFileSync(dir+'/geometry.json',JSON.stringify(rows,null,1))
  console.log('exported',rows.length)
 }
 const canvas=page.locator('#harbor-live canvas').first()
 for(const key of process.argv.slice(2).filter(a=>!a.startsWith('--'))){
  if(key==='rain'||key==='day'){await page.click('#harbor-day');continue}
  if(key.startsWith('observe:')||key.startsWith('walk:'))await page.selectOption('#visitor-places',key)
  await page.evaluate(id=>{
   const {cam,paint}=window.survey
   const poses={lane:[-63,3.26,7.7,-20,7.8,9.4],lot:[-68,3.30,-6.87,-24,7.8,-5.3],lobby:[-31,4.34,-8.46,-26,4,-8.46],rail:[-42,3.42,-8.46,-20,6.75,-8.46],under:[11.76,2.0,-1.94,8.64,1.86,-2.53],low:[12.5,2,-9.6,15.2,1.18,-12],approach:[-52,3.41,-8.46,-24,6,-8.46],entry:[-39,4.34,-8.46,-20,5,-8.46],reverse:[-36,4.34,-8.46,-64,3.6,-8.46],deep:[12.08,2,-5.8,13,1.7,-13],corner:[-34,3.34,-11,-23,4,-8]}
   if(!poses[id])return
   const [x,y,z,a,b,c]=poses[id]
   cam.position.set(x,y,z);cam.lookAt(a,b,c);cam.fov=60;cam.clearViewOffset();cam.updateProjectionMatrix();paint()
  },key)
  await page.waitForTimeout(300)
  await canvas.screenshot({path:dir+'/'+(process.env.STAGE??'look')+'-'+key.replace(':','-')+'.jpg',quality:94})
 }
}finally{await browser.close();await srv.close()}
