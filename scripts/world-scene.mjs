import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdirSync,writeFileSync,openSync,writeSync,closeSync} from 'node:fs'
const dir='build/art'
mkdirSync(dir,{recursive:true})
const srv=await createServer({configFile:'lab/vite.config.mjs',cacheDir:'../build/art/cache',server:{host:'127.0.0.1',port:55947,strictPort:false,hmr:false},plugins:[{
 name:'survey',enforce:'pre',
 transform(code,id){
  if(id.endsWith('/tide/exterior.ts'))return code.replace('  cacheMirror(water.water)',`
   const fixedLayers=[]
   for(const [zone,root] of Object.entries({campus,palms,terrain,shore,fittings:dock.group,flight:flight.group})){
    root.traverseVisible(m=>{
     if(!m.isMesh||m.material?.isShaderMaterial)return
     let group=zone==='fittings'?'yard':zone==='flight'?'sea':zone
     for(let o=m;o;o=o.parent){
      if(o===passage)group='passage'
      if(o===yard)group='yard'
     }
     fixedLayers.push([group,m,m.geometry])
    })
   }
   globalThis.survey={T,gl,fixedLayers,cam,scene,campus,palms,passage,terrain,shore,yard,nav,walkGround,paint,lighting}
   cacheMirror(water.water)`)
 }
}]})
await srv.listen()
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:920},reducedMotion:'reduce'})
 page.on('pageerror',e=>console.error(e))
 page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,900))})
 await page.goto(srv.resolvedUrls.local[0]+'?lang=ru#/tide/orbit/passage/day')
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
   const {fixedLayers:meshes}=window.survey
   const rows=[]
   let offset=0,chunk=''
   function save(buf){
    const data=new Uint8Array(buf.buffer,buf.byteOffset,buf.byteLength)
    const at=offset;offset+=data.length
    for(let i=0;i<data.length;i+=16384)chunk+=String.fromCharCode(...data.subarray(i,i+16384))
    return [at,buf.length]
   }
   for(const [group,m,g] of meshes){
    const mat=m.material
    if(Array.isArray(mat)||!mat.visible||!g.attributes.position?.count)continue
    const pic=t=>t?.image?.src?.split('/').pop().split('?')[0]||''
    for(const [k,a] of Object.entries(g.attributes)){
     if(!a.array.every(Number.isFinite))throw Error('Non-finite '+(m.name||mat.name||group)+'/'+k)
    }
    if(m.isInstancedMesh&&!m.instanceMatrix.array.every(Number.isFinite))throw Error('Non-finite instances '+(m.name||mat.name||group))
    const rec={group,name:m.name||m.parent?.name||mat.name||group,material:mat.name,base:mat.color.toArray(),metal:mat.metalness??0,rough:mat.roughness??.65,alpha:mat.opacity,texture:pic(mat.map),cutout:pic(mat.alphaMap),normal:pic(mat.normalMap),flip:mat.map?.flipY,scale:mat.map?.repeat.toArray(),world:m.matrixWorld.toArray()}
    for(const key of ['position','uv','color','normal']){
     const a=g.getAttribute(key)
     if(!a||key==='color'&&!mat.vertexColors)continue
     const size=key==='uv'?2:3,arr=new Float32Array(a.count*size)
     for(let i=0;i<a.count;i++)for(let j=0;j<size;j++)arr[i*size+j]=a.getComponent(i,j)
     rec[key+'Data']=save(arr)
    }
    if(g.index)rec.faces=save(new Uint32Array(g.index.array))
    if(m.isInstancedMesh){
     const kind=g.getAttribute('leafCell')
     if(kind)rec.tiles=save(new Float32Array(kind.array))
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
 // Orthographic material transfer. Export substrate only, without
 // sky, fog, camera effects or vegetation. The DEM still travels as 3D.
 if(process.argv.includes('--maps')){
  const planes=[
   ['beach',-170,-187,300,4096],
   ['ridge',-1512,-1440,2900,2048],
   ['yard',-84,-32,64,2048]
  ]
  for(const [name,x,z,side,pixels] of planes){
   const data=await page.evaluate(([key,x,z,size,pixels])=>{
    const {T,gl,terrain,campus,yard}=window.survey
    const scene=new T.Scene()
    const camera=new T.OrthographicCamera(-size/2,size/2,size/2,-size/2,.1,3000)
    camera.up.set(0,0,-1);camera.position.set(x+size/2,1200,z+size/2)
    camera.lookAt(x+size/2,0,z+size/2)
    scene.background=new T.Color(0x928774)
    const seen=new Set()
    for(const root of key==='yard'?[campus,yard]:[terrain])root.traverse(o=>{
     if(!o.isMesh||o.isInstancedMesh||!o.material?.isMeshStandardMaterial||seen.has(o))return
     const label=o.name+' '+o.material.name
     if(key==='yard'?!/IOLR \/ yard|Washed aggregate|Yard · (asphalt|soil|paving)|Root bed|Terracotta inlay/.test(label):!o.geometry.getAttribute('bank'))return
     seen.add(o)
     const original=o.material
     const m=new T.MeshStandardMaterial()
     for(const k of ['map','normalMap','roughnessMap','bumpMap','color','side','vertexColors','normalScale'])m[k]=original[k]
     const mesh=new T.Mesh(o.geometry,m)
     mesh.matrixAutoUpdate=false;mesh.matrix.copy(o.matrixWorld)
     m.toneMapped=false;m.fog=false
     m.customProgramCacheKey=()=>original.customProgramCacheKey()+'/substrate-'+key
     m.onBeforeCompile=(shader,renderer)=>{
      original.onBeforeCompile(shader,renderer)
      shader.fragmentShader=shader.fragmentShader
       .replace(/float cameraRange\s*=\s*[^;]*;/,'float cameraRange=0.;')
       .replace(/float photoDistance\s*=\s*[^;]*;/,'float photoDistance='+(key==='ridge'?'1.':'0.')+';')
       .replace('#include <opaque_fragment>','gl_FragColor=vec4(diffuseColor.rgb,1.);')
     }
     scene.add(mesh)
    })
    if(!scene.children.length)throw Error('No transfer surface: '+key)
    const saved=gl.getSize(new T.Vector2()),dpr=gl.getPixelRatio()
    gl.setPixelRatio(1);gl.setSize(pixels,pixels,false)
    gl.render(scene,camera)
    const url=gl.domElement.toDataURL('image/jpeg',.96)
    gl.setPixelRatio(dpr);gl.setSize(saved.x,saved.y,false)
    scene.children.forEach(m=>m.material.dispose())
    return url.split(',')[1]
   },[name,x,z,side,pixels])
   if(!data)throw Error('Missing map '+name)
   writeFileSync(dir+'/surface-'+name+'.jpg',Buffer.from(data,'base64'))
   console.log(name,pixels)
  }
  writeFileSync(dir+'/surfaces.json',JSON.stringify(planes))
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
