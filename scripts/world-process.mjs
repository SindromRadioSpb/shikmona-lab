// Separate Windows memory run. Keep process queries and the forced GC away
// from any frame intervals used in the motion comparison.
import {chromium} from 'playwright'
import {execFileSync} from 'node:child_process'
import {writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'

const scenarios=process.argv.slice(2),report={}
assert(scenarios.length>0,'Pass label=port for each locally served kit')
mkdirSync('build/process',{recursive:true})
for(const spec of scenarios){
 const [name,port]=spec.split('=')
 assert.match(port,/^\d+$/)
 const browser=await chromium.launch({channel:'chrome',args:['--enable-precise-memory-info','--ignore-gpu-blocklist']})
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  const root=await browser.newBrowserCDPSession(),cdp=await page.context().newCDPSession(page)
  const errors=[]
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.on('pageerror',e=>errors.push(String(e)))
  async function measure(){
   const {processInfo}=await root.send('SystemInfo.getProcessInfo')
   const ids=processInfo.map(v=>Number(v.id)).filter(n=>Number.isInteger(n)&&n>0)
   const info=execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',
    'Get-Process -Id '+ids.join(',')+' -ErrorAction SilentlyContinue | Select-Object Id,WorkingSet64,PrivateMemorySize64 | ConvertTo-Json -Compress; exit 0'
   ],{windowsHide:true,encoding:'utf8'})
   const entries=[JSON.parse(info)].flat()
   const total=k=>entries.reduce((n,v)=>n+v[k],0)
   await cdp.send('HeapProfiler.collectGarbage')
   const heap=await cdp.send('Runtime.getHeapUsage')
   return {count:entries.length,privateBytes:total('PrivateMemorySize64'),workingSetSum:total('WorkingSet64'),liveJS:heap.usedSize,backingStorage:heap.backingStorageSize}
  }
  await page.goto('http://127.0.0.1:'+port+'/?lang=ru#/tide/orbit/passage/day',{waitUntil:'domcontentloaded'})
  await page.waitForSelector('#harbor-live[data-ready=true]',{timeout:90000})
  await page.waitForTimeout(1500)
  const entry=await measure()
  for(const area of ['passage','yard','gallery']){
   await page.selectOption('#visitor-places','walk:'+area)
   await page.waitForTimeout(450)
   await page.locator('#harbor-live canvas').first().focus()
   await page.keyboard.down('w');await page.waitForTimeout(2350);await page.keyboard.up('w')
  }
  const walk=await measure()
  assert.deepEqual(errors,[])
  report[name]={entry,walk}
  console.log(name,report[name])
  writeFileSync('build/process/results.json',JSON.stringify(report,null,2)+'\n')
 }finally{await browser.close()}
}
