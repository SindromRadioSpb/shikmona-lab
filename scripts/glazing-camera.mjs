import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'

const dir='build/glazing'
const source=resolve('lab/tide/harbor')
const layout=JSON.parse(readFileSync(source+'/glazingLayout.json','utf8'))
const bake=process.argv[2]==='bake'
const mobile=process.argv.includes('--mobile')
const label=process.argv[2]??'inspection'
mkdirSync(dir+'/'+label,{recursive:true})
const errors=[]
const srv=await createServer({
 configFile:'lab/vite.config.mjs',cacheDir:'../build/glazing/cache',
 server:{host:'127.0.0.1',port:52361,hmr:false},plugins:[{
  name:'glazing-review',enforce:'pre',
  resolveId(id){
   // Bootstrap from a neutral swatch when regenerating the probes. Never
   // bake the previous reflection atlas back into itself.
   if(bake&&/glazing-probes(-small)?\.webp$/.test(id))return resolve(source,'campus-cast.jpg')
  },
  transform(code,id){
   if(!id.endsWith('/tide/exterior.ts'))return
   const anchor='  cacheMirror(water.water)'
   if(!code.includes(anchor))throw Error('Review camera hook')
   const instrumented=code.replace(' function paint(){',' function paint(){if(globalThis.review&&motion.size)globalThis.review.frames.push(performance.now());')
   return instrumented.replace(anchor,`
    globalThis.review={T,gl,cam,scene,campus,nav,paint,rain,gust,flight,
     light:(clear)=>{day=clear;lighting()},setTime:(seconds)=>{clock=seconds;gust.value=seconds},
     frames:[],start:(door,clear)=>{
      if(!walking())throw Error('Expected walking mode')
      stopMotion();day=clear;weather=true;lighting()
      const eye=door?nav.spawn(-29.42,-9.34,2.66,.2):nav.spawn(-28.03,-14.08,1.66,.2)
      if(!eye)throw Error('No start position')
      cam.position.copy(eye);yaw=Math.PI/2;pitch=-.158;visitorLook()
     }}
    cacheMirror(water.water)`)
  }
 }]})
await srv.listen()
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist','--enable-precise-memory-info']})
try{
 const page=await browser.newPage({reducedMotion:'reduce',...mobile?{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true}:{viewport:{width:1440,height:920}}})
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
 page.on('console',m=>{if(m.type()==='error'||m.text().includes('Program Info Log')){console.error(m.text().slice(0,2400));errors.push(m.text())}})
 await page.goto('http://127.0.0.1:52361/?lang=ru#/tide/orbit/gallery/walk/day')
 await page.waitForSelector('#harbor-live[data-ready=true]',{timeout:130000})
 if(bake){
  const maps=await page.evaluate(({layout,resolution})=>{
   const {T,gl,scene,rain,flight,light,cam,paint}=globalThis.review
   const image=document.createElement('canvas')
   image.width=3*resolution;image.height=2.25*resolution
   const ctx=image.getContext('2d')
   const cube=new T.WebGLCubeRenderTarget(Math.ceil(resolution*.68),{type:T.HalfFloatType,generateMipmaps:false})
   const probe=new T.CubeCamera(.09,4500,cube)
   probe.layers.enable(3)
   const view=new T.OrthographicCamera(-1,1,1,-1,.1,4)
   view.position.z=1
   const mat=new T.ShaderMaterial({
    uniforms:{sky:{value:cube.texture},south:{value:0},span:{value:1}},
    vertexShader:'varying vec2 tc;void main(){tc=uv;gl_Position=vec4(position,1.);}',
    fragmentShader:`uniform samplerCube sky;uniform float south,span;varying vec2 tc;
     void main(){
      vec2 a=3.14159265*vec2((tc.x-.5)*span,.5-tc.y);
      vec3 ray=vec3(-cos(a.x)*cos(a.y),sin(a.y),sin(a.x)*cos(a.y));
      if(south>.5)ray=vec3(-ray.z,ray.y,ray.x);
      vec3 rgb=max(textureCube(sky,ray).rgb,vec3(0.));
      // Retain highlights, then quantise in an approximate gamma-2 space.
      gl_FragColor=vec4(sqrt(rgb/(1.+rgb)),1.);
     }`
   })
   const copyScene=new T.Scene()
   const plane=new T.Mesh(new T.PlaneGeometry(2,2),mat)
   copyScene.add(plane)
   const target=new T.WebGLRenderTarget(resolution,resolution,{depthBuffer:false})
   const old=gl.getRenderTarget()
   if(flight)flight.group.visible=false
   // Render the custom full-screen sky as an opaque background first.
   // Cube cameras use a different projection from the display camera.
   const air=scene.getObjectByName('Sky / upper hemisphere')
   if(air){
    air.material.side=T.DoubleSide
    air.renderOrder=-9000
    air.material.depthTest=false
    air.layers.enableAll()
    air.material.needsUpdate=true
   }
   const hardware=[]
   scene.traverse(o=>{
    if(o.isMesh&&/Architecture Satin|Architecture Oxidised bronze/.test(o.material?.name))hardware.push(o)
    // Keep mirrors from photographing themselves. The rooms behind the
    // metal hardware are real meshes, so the reverse lobe sees them.
    if(o.isMesh&&/Entrance glass|Sample room glazing/.test(o.material?.name))o.visible=false
   })
   for(let state=0;state<2;state++){
    light(!state);rain.lines.visible=false
    if(!air?.visible)throw Error('Upper hemisphere disabled in the capture scene')
    for(const sample of layout){
     const [x,y,size]=sample.tile
     const edge=resolution*size,height=sample.steel?edge/2:edge
     target.setSize(edge,height)
     for(const o of hardware)o.visible=!sample.steel
     probe.position.set(...sample.point)
     cam.position.copy(probe.position)
     cam.lookAt(cam.position.x-1,cam.position.y,cam.position.z)
     cam.updateMatrixWorld()
     paint()
     probe.update(gl,scene)
     mat.uniforms.span.value=sample.steel?2:1
     mat.uniforms.south.value=Number(sample.name==='south')
     gl.setRenderTarget(target)
     gl.render(copyScene,view)
     const bytes=new Uint8Array(edge*height*4)
     gl.readRenderTargetPixels(target,0,0,edge,height,bytes)
     const shiftX=sample.steel?state*1.5:0,shiftY=sample.steel?0:state
     ctx.putImageData(new ImageData(new Uint8ClampedArray(bytes.buffer),edge,height),(x+shiftX)*resolution,(y+shiftY)*resolution)
     gl.setRenderTarget(old)
    }
   }
   plane.geometry.dispose();cube.dispose();target.dispose();mat.dispose()
   const small=document.createElement('canvas')
   small.width=image.width/2;small.height=image.height/2
   const c=small.getContext('2d')
   c.imageSmoothingQuality='high';c.drawImage(image,0,0,small.width,small.height)
   return [image.toDataURL('image/webp',.923),small.toDataURL('image/webp',.885),small.toDataURL('image/jpeg',.92)]
  },{layout,resolution:1024})
  if(errors.length)throw Error('Errors in scene capture')
  for(const [index,name] of ['glazing-probes.webp','glazing-probes-small.webp','preview.jpg'].entries()){
   const data=Buffer.from(maps[index].split(',')[1],'base64')
   console.log(name,data.length)
   if(index===2||process.argv.includes('--preview'))writeFileSync(dir+'/'+name,data)
   else writeFileSync(source+'/'+name,data)
  }
 }else{
  const {inspect}=await import('./glazing-review.mjs')
  await inspect(page,dir+'/'+label,mobile)
 }
 if(errors.length)throw Error(errors[0])
}finally{await browser.close();await srv.close()}
