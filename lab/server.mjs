import {createServer} from 'node:http'
import {createReadStream,existsSync,readFileSync,statSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve,extname} from 'node:path'
import {spawn} from 'node:child_process'
import {createHash} from 'node:crypto'
const tide=process.argv.includes('--tide')
const coast=process.argv.includes('--coast')
const reef=process.argv.includes('--reef')
const site=fileURLToPath(new URL(tide?'../build/tide-review/':'../build/lab/',import.meta.url))
const entry=resolve(site,'index.html')
const verify=process.argv.includes('--verify')
if(!existsSync(entry))throw new Error('Missing build/lab/index.html. Run node lab/build.mjs or extract the entire archive.')
const ident=()=> 'metrology-'+createHash('sha256').update(readFileSync(entry)).digest('hex').slice(0,20)
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf','.png':'image/png','.webp':'image/webp','.mp4':'video/mp4','.mp3':'audio/mpeg','.jpg':'image/jpeg','.svg':'image/svg+xml','.glb':'model/gltf-binary','.hdr':'application/octet-stream'}
const ip='127.0.0.1'
let port=verify?0:tide?52349:52345
const server=createServer((req,res)=>{
 const end=status=>{res.writeHead(status);res.end()}
 if(req.headers.host!==ip+':'+port)return end(403)
 if(req.method!=='GET'&&req.method!=='HEAD')return end(405)
 const url=req.url.split('?')[0]
 if(url==='/favicon.ico')return end(204)
 const item=url==='/'?'index.html':url.slice(1)
 if(!/^(?:(position\/)?(index\.html|assets\/[\w.-]+)|teacher\/(?:guide|worksheet)\.(?:ru|en|he)\.html)$/.test(item))return end(404)
 const path=resolve(site,item),mime=types[extname(path)]
 const stat=statSync(path,{throwIfNoEntry:false})
 if(!mime||!stat?.isFile())return end(404)
 const headers={'Content-Type':mime,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'SAMEORIGIN','X-Lab-Release':ident(),'Referrer-Policy':'no-referrer'}
 let start=0,last=stat.size-1,status=200
 if(mime.startsWith('video/')||mime.startsWith('audio/')){
  headers['Accept-Ranges']='bytes'
  if(req.headers.range){
   const match=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range)
   if(match&&(match[1]||match[2])){
    start=match[1]?Number(match[1]):Math.max(0,stat.size-Number(match[2]))
    last=match[1]&&match[2]?Math.min(last,Number(match[2])):last
   }else start=stat.size
   if(!Number.isSafeInteger(start)||start>last){
    res.writeHead(416,{'Content-Range':'bytes */'+stat.size});return res.end()
   }
   status=206;headers['Content-Range']='bytes '+start+'-'+last+'/'+stat.size
  }
 }
 headers['Content-Length']=Math.max(0,last-start+1)
 res.writeHead(status,headers)
 if(req.method==='HEAD'||stat.size===0)return res.end()
 createReadStream(path,{start,end:last}).on('error',()=>res.destroy()).pipe(res)
})
const address=()=> 'http://'+ip+':'+port+'/'
function launch(){
 console.log(address(),ident())
 if(process.platform==='win32'&&!process.argv.includes('--silent')){
  spawn('rundll32.exe',['url.dll,FileProtocolHandler',address()+(reef?'?lang=ru#/tide/orbit/cycle/photo/day':coast?'#/tide/orbit/promenade/walk/day':tide?'#/tide':'')],{detached:true,windowsHide:true,stdio:'ignore'}).unref()
 }
}
server.on('listening',async()=>{
 port=server.address().port
 if(!verify)return launch()
 try{
  for(const page of ['','position/index.html']){
   const res=await fetch(address()+page)
   if(!res.ok||!(await res.text()).includes('type="module"'))throw Error('Missing entry '+page)
  }
  for(const kind of ['guide','worksheet'])for(const lang of ['ru','en','he']){
   const page='teacher/'+kind+'.'+lang+'.html'
   const res=await fetch(address()+page)
   if(!res.ok||!(await res.text()).includes('lang="'+lang+'"'))throw Error('Missing teacher document '+page)
  }
  console.log('Local check OK',ident())
 }finally{server.close()}
})
server.on('error',async e=>{
 if(e.code!=='EADDRINUSE'||verify||port>=52360)throw e
 const res=await fetch(address(),{method:'HEAD',redirect:'error',signal:AbortSignal.timeout(800)}).catch(()=>null)
 if(res?.headers.get('X-Lab-Release')===ident())return launch()
 server.listen(++port,ip)
})
server.listen(port,ip)
