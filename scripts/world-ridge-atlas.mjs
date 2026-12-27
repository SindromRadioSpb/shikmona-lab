/**
 * Render a small CC0 plant atlas from the same meshes used in the foreground.
 * No external content. Run from repository root with node scripts/world-ridge-atlas.mjs.
 */
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {writeFile} from 'node:fs/promises'
const server=await createServer({
 root:process.cwd(),cacheDir:'build/archRidge/atlas-cache',configFile:false,logLevel:'error',
 server:{host:'127.0.0.1',port:56286,strictPort:true,hmr:false,watch:null},
 optimizeDeps:{include:['three','three/addons/loaders/GLTFLoader.js']},
 plugins:[{name:'atlas',configureServer(s){
  s.middlewares.use((req,res,next)=>{
   if(req.url!=='/sample.html')return next()
   res.setHeader('Content-Type','text/html')
   res.end('<html><body></body></html>')
  })
 }}]
})
await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage()
 await page.goto('http://127.0.0.1:56286/sample.html')
 const url=await page.evaluate(async()=>{
  const T=await import('/node_modules/three/build/three.module.js')
  const {GLTFLoader}=await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js')
  const src='/lab/tide/harbor/'
  const loader=new GLTFLoader(),pictures=new T.TextureLoader()
  const sources=await Promise.all(['landscapeTree','coastalTree','shrub_02','shrub_03','grass_bermuda_01'].map(async(name,i)=>{
   const asset=await loader.loadAsync(src+name+'.glb')
   if(i<2)return asset.scene
   const [map,alphaMap]=await Promise.all([name+'.jpg',name+'-cut.png'].map(n=>pictures.loadAsync(src+n)))
   map.flipY=alphaMap.flipY=false;map.colorSpace=T.SRGBColorSpace
   const m=new T.MeshStandardMaterial({map,alphaMap,side:T.DoubleSide,alphaTest:.33,roughness:.8})
   return asset.scene.children.filter(o=>i!==4||/medium|seedling|small/.test(o.name)).map(o=>{
    const g=o.geometry.clone().applyQuaternion(o.quaternion)
    g.computeBoundingBox()
    const box=g.boundingBox,scale=1/(box.max.y-box.min.y)
    g.translate(0,-box.min.y,0).scale(scale,scale,scale)
    return new T.Mesh(g,m)
   })
  }))
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
  const size=256
  renderer.setSize(size*4,size*4)
  renderer.setClearColor(0x000000,0)
  renderer.setScissorTest(true)
  const scene=new T.Scene(),key=new T.DirectionalLight(0xffeaca,2.56)
  key.position.set(2,5,2);scene.add(key,new T.HemisphereLight(0xf3faff,0x96916e,1.49))
  let seed=334759
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
  for(let tile=0;tile<16;tile++){
   const row=Math.floor(tile/4),id=tile%4,plant=new T.Group()
   scene.add(plant)
   const number=row===0?(id===3?3:1):row===1?27+id*4:row===2?23+id*5:111+id*37
   for(let i=0;i<number;i++){
    const list=sources[row+1],phi=i*2.4+tile*.22
    const item=(row===0?sources[id%2]:list[Math.floor(rand()*list.length)]).clone(true)
    const d=row===0?(i?.83:0):row===1?.51:row===2?.66:.98
    const r=d*Math.sqrt(rand())
    const h=(.55+.94*rand())*(1.-.34*r)
    item.position.set(r*Math.cos(phi),0,r*Math.sin(phi))
    item.rotation.y=rand()*6.28
    if(row===0)item.scale.setScalar(i===0?1:.74)
    else {
     item.scale.set(h*(row===3?.46:1.06),h,h*(row===3?.48:1.08))
     item.rotation.z=(rand()-.47)*.56
    }
    plant.add(item)
   }
   const box=new T.Box3().setFromObject(plant)
   const h=box.max.y,w=2*Math.max(Math.abs(box.min.x),Math.abs(box.max.x))
   const camera=new T.OrthographicCamera(-w*.521,w*.521,h*1.04,-h*.004,.1,40)
   camera.position.set(0,0,12)
   renderer.setViewport(id*size,(3-row)*size,size,size)
   renderer.setScissor(id*size,(3-row)*size,size,size)
   renderer.render(scene,camera)
   scene.remove(plant)
  }
  return renderer.domElement.toDataURL('image/png')
 })
 await writeFile('lab/tide/harbor/ridgeFoliage.png',Buffer.from(url.split(',')[1],'base64'))
}finally{await browser.close();await server.close()}
