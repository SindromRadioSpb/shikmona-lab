import {chromium} from 'playwright'
import {openSite} from './serve.mjs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {writeFile,rename} from 'node:fs/promises'
const {server,url}=await openSite()
const browser=await chromium.launch({channel:'chrome'})
const preview=process.argv.includes('--preview')
const frames=30*24
const checks=[0,57,105,162,218,270,324,390,480,534,587,637,690]
const p=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
let encoder
try{
 await p.addInitScript(()=>{
  let clock=0,token=0
  const scheduled=new Map()
  window.requestAnimationFrame=fn=>{scheduled.set(++token,fn);return token}
  window.cancelAnimationFrame=id=>scheduled.delete(id)
  performance.now=()=>clock
  window.step=t=>{
   clock=t
   const batch=[...scheduled];scheduled.clear()
   for(const [,fn] of batch)fn(clock)
  }
 })
 await p.goto(url)
 await p.addStyleTag({content:`
 body{height:100vh;grid-template-rows:1fr}
 .activity header,.activity aside,.activity #journey,.activity #rigViews,.activity #cmmSketch,.activity #lessonFigure,.activity .message{display:none!important}
 .activity main{display:block;height:100vh}
 .activity main section{height:100vh;display:block}
 .activity .stage{position:absolute;inset:96px 0 118px 0}
 .activity #space{inset:0}
 .dualView #space::after{background:#98aabb}
 #headline,#comment{position:absolute;z-index:5;display:flex;align-items:center;left:0;right:0;padding:0 78px;justify-content:space-between}
 #headline{top:0;height:110px;font-weight:750;font-size:44px;letter-spacing:-.04em}
 #headline small{font-size:26px;letter-spacing:0;color:#426994}
 #comment{bottom:0;height:114px;background:#17324f;color:white;font-size:31px;font-weight:600}
 #comment i{height:6px;position:absolute;top:0;left:0;background:#3e9cff}
 `})
 await p.evaluate(()=>{
  for(const id of ['headline','comment']){
   const d=document.createElement('div');d.id=id;document.body.append(d)
  }
 })
 await p.evaluate(()=>document.fonts.ready)
 const cdp=await p.context().newCDPSession(p)
 if(!preview){
  encoder=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-vcodec','png','-framerate','30','-i','-','-c:v','libx264','-crf','15','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart','build/studio-pending.mp4'],{stdio:['pipe','inherit','inherit'],windowsHide:true})
 }
 for(let n=0;n<frames;n++){
  await p.evaluate(n=>{
   const get=id=>document.getElementById(id)
   const click=id=>get(id).click()
   const chapter=i=>{get('chapter').value=i;get('chapter').dispatchEvent(new Event('change'))}
   const title=(a,b,c)=>{
    get('headline').innerHTML='<span>'+a+'</span><small>'+b+'</small>'
    get('comment').innerHTML=c+'<i></i>'
   }
   window.step(n*1000/30)
   if(n===0)title('Сборка на штифтах','Отверстие H4','Радиальный зазор 0,050 мм. При сдвиге 0,040 мм пластина сядет на основание.')
   if(n===25)click('fits')
   if(n===95){chapter(1);title('Базирование 3–2–1','Система A, B, C','Три точки на первой грани, две на второй и одна на третьей фиксируют пластину.')}
   if(n===105)click('seatA')
   if(n===135)click('seatB')
   if(n===162)click('seatC')
   if(n===195){chapter(3);click('bridgeView');title('Координатно-измерительная машина','Общий вид','Портал перемещает щуп между отверстиями. Во время перехода наконечник поднят.')}
   if(n===212)click('bore0')
   if(n===245)click('bore3')
   if(n===276){click('bridgeView');title('Касание стенок','H4 · глубина 2 мм','Слева видна машина целиком. Справа — рубиновый наконечник и выбранное сечение.')}
   if(n===287||n===335)click('probe')
   if(n===380)click('sweep')
   if(n===435){
    chapter(4)
    title('Измерение высотомером','Штифт Ø9,980 мм','Вставляем штифт в H4. Его выступающий конец доступен измерительному наконечнику.')
   }
   if(n===458)click('mount')
   if(n===508){click('zero');title('Высота центра по X','На плите база A','X = 45,050 − 9,980 / 2 = 40,060 мм при центрированном штифте.')}
   if(n===561){
    get('center').value='40,060';click('record')
    title('Смена установки','Поворот на 90°','Сначала отводим щуп. Поворачиваем пластину и устанавливаем её на грань B.')
   }
   if(n===635){
    click('zero')
    title('Высота центра по Y','На плите база B','Y = 45,030 − 9,980 / 2 = 40,040 мм. Координаты центра H4 получены.')
   }
   get('comment').querySelector('i').style.width=((n+1)/7.2)+'%'
  },n)
  if(errors.length)throw Error(errors.join(' '))
  if(preview&&!checks.includes(n))continue
  const {data}=await cdp.send('Page.captureScreenshot',{format:'png',optimizeForSpeed:true})
  const image=Buffer.from(data,'base64')
  if(checks.includes(n))await writeFile('build/studio-'+n+'.png',image)
  if(encoder&&!encoder.stdin.write(image))await once(encoder.stdin,'drain')
  if(n%120===0)console.log(n)
 }
 if(encoder){
  const done=once(encoder,'close')
  encoder.stdin.end()
  if((await done)[0]!==0)throw Error('Encoding failed')
  await rename('build/studio-pending.mp4','build/studio.mp4')
 }
}finally{encoder?.stdin.end();await browser.close();server.close()}
