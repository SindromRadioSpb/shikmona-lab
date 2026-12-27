import {chromium} from 'playwright'
import {openSite} from '../render/serve.mjs'
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
const {server,url}=await openSite()
const result=[]
try{
 for(const channel of ['chrome','msedge'])for(const width of [1366,1920])for(const zoom of [1,2]){
  const dir=await mkdtemp(join(tmpdir(),'true-position-display-'))
  const level=Math.log(zoom)/Math.log(1.2)
  await mkdir(dir+'/Default')
  await writeFile(dir+'/Default/Preferences',JSON.stringify({partition:{default_zoom_level:{x:level},per_host_zoom_levels:{x:{'127.0.0.1':level}}}}))
  const c=await chromium.launchPersistentContext(dir,{channel,viewport:null,args:['--window-size='+width+','+(width===1366?768:1080)]})
  try{
   const p=c.pages()[0];p.setDefaultTimeout(8000)
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   await p.goto(process.argv[2]||url)
   await p.waitForSelector('#fits')
   const device=await p.evaluate(()=>[outerWidth,outerHeight,innerWidth,innerHeight,devicePixelRatio])
   console.log(channel,zoom,device)
   assert(Math.abs(device[4]-zoom)<.01)
   await p.locator('#reference').press('Enter')
   await p.locator('#still').press('Space')
   await p.keyboard.press('Escape')
   const sizes=[]
   const cdp=await p.context().newCDPSession(p)
   for(let part=0;part<10;part++){
    await p.selectOption('#chapter',String(part))
    if(part===1)for(const d of 'ABC')await p.locator('#seat'+d).press('Enter')
    if(part===9)await p.locator('#scan').press('Enter')
    if(part===7)await p.locator('#slideD').press('ArrowRight')
    const metrics=await p.evaluate(()=>({page:document.body.scrollWidth-innerWidth,work:document.querySelector('#work').scrollWidth-document.querySelector('#work').clientWidth,stage:document.querySelector('.stage').clientHeight}))
    sizes.push(metrics)
    if(metrics.page>1||metrics.work>1)console.log('Overflow',part,metrics)
    if(part===7||part===8){
     await p.evaluate(()=>{window.scrollTo(0,0);document.querySelector('aside').scrollTop=0})
     const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:90,fromSurface:true})
     await writeFile('checks/zoom-'+channel+'-'+width+'-'+zoom+'-'+part+'.jpg',Buffer.from(data,'base64'))
    }
   }
   await p.goto((process.argv[2]||url)+'/?study')
   await p.locator('#plan').press('Enter')
   const dim=p.locator('#graphic [data-axis="X"][data-dimension="30"]')
   await dim.focus();await p.keyboard.press('Enter')
   await p.waitForSelector('#space canvas:visible')
   assert.match(await p.innerText('#heading'),/30 мм/)
   assert.match(await p.locator('#labels svg').textContent(),/30 мм/)
   await p.locator('#plan').press('Enter')
   await p.locator('#graphic [data-axis="Y"][data-dimension="40"]').press('Enter')
   assert.match(await p.innerText('#heading'),/40 мм/)
   assert.deepEqual(errors,[])
   result.push({channel,width,zoom,device,sizes})
  }finally{await c.close()}
 }
 await writeFile('checks/display.json',JSON.stringify(result,null,2))
 assert(result.every(row=>row.sizes.every(s=>s.page<=1&&s.work<=1)))
}finally{server.close()}
