import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
export async function openSite(port=0,directory="build/site"){
 await readFile(directory+'/index.html')
 const server=createServer(async(req,res)=>{
 const file=req.url.split('?')[0]
 if(!/^\/(assets\/[a-zA-Z0-9_.-]+|index\.html)?$/.test(file)){res.writeHead(404).end();return}
 try{
 const name=file==='/'?'/index.html':file
 const data=await readFile(directory+name)
 res.setHeader('Content-Length',data.length)
 res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.woff2':'font/woff2'})[extname(name)]||'application/octet-stream')
 res.end(data)
 }catch{res.writeHead(404).end()}
 })
 server.listen(port,'127.0.0.1')
 await once(server,'listening')
 const url='http://127.0.0.1:'+server.address().port
 if(!(await fetch(url)).ok)throw Error('Run npm.cmd run build')
 return {server,url}
}
export async function launchSite(port=52343){
 try {
  return await openSite(port)
 } catch(error){
  if(!['EADDRINUSE','EACCES'].includes(error.code))throw error
  const url='http://127.0.0.1:'+port
  const html=await readFile('build/site/index.html','utf8')
  const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(1200)}).catch(()=>null)
  if(response?.ok && response.headers.get('content-length')===String(Buffer.byteLength(html)) &&
     await response.text().catch(()=>null)===html)return {url,server:null}
  console.warn('Port',port,'unavailable. Using a free local port.')
  return openSite()
 }
}
if(process.argv[1]?.endsWith('serve.mjs')){
 const verifying=process.argv.includes('--verify')
 const {url,server}=verifying?await openSite():await launchSite()
 console.log(url,server?'  Ctrl+C to stop':'  Already running')
 if(!verifying)spawn('rundll32.exe',['url.dll,FileProtocolHandler',url])
}
