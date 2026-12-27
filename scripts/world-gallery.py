"""Build a self-contained 360 degree inspection viewer from Cycles outputs."""
import base64
from pathlib import Path
root=Path(__file__).resolve().parents[1]
out=root/'build/art'
page="""<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Шикмона • прогулка в панорамах</title>
<style>*{box-sizing:border-box}body{margin:0;background:#101b1c;color:#fff;font:15px system-ui}canvas{width:100vw;height:100dvh;display:block;touch-action:none;cursor:grab}
header,footer{position:fixed;left:0;width:100%;padding:24px 4vw;pointer-events:none;text-shadow:0 1px 3px #0008}
header{top:0;background:linear-gradient(#0c1e26bb,transparent)}footer{bottom:0;background:linear-gradient(transparent,#0c1e26dd)}
button{pointer-events:auto;padding:10px 18px;border:1px solid #fff6;color:inherit;background:#101e23aa;cursor:pointer;font:inherit;border-radius:20px}
button[aria-pressed=true]{background:#f8f5eb;color:#243136}h1{font-size:clamp(20px,3vw,42px);margin:0 0 12px}small{letter-spacing:.14em}@media(max-width:550px){button{padding:8px 10px;font-size:13px}footer{font-size:12px}header,footer{padding:14px 3vw}}</style>
<canvas tabindex="0" aria-label="Панорама, поворот мышью или стрелками"></canvas>
<header><small>ХАЙФА　/　BLENDER CYCLES　/　360°</small><h1>Шикмона</h1><button>К институту</button> <button>Под корпусом</button> <button>На берегу</button></header>
<footer>Потяните, чтобы осмотреться. Колесо меняет угол обзора.<br>Панорамы трёхмерной реконструкции. Свободная прогулка доступна в лаборатории.<br>Автомобили адаптированы из <a style="color:white;pointer-events:auto" href="https://github.com/w1379/Edinburgh-Through-the-Lens">Edinburgh Through the Lens · w1379</a> · <a style="color:white;pointer-events:auto" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></footer>
<script>
const c=document.querySelector('canvas'),gl=c.getContext('webgl2'),p=gl.createProgram()
function shader(t,src){
 const s=gl.createShader(t);gl.shaderSource(s,'#version 300 es\\n'+src);gl.compileShader(s)
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
 gl.attachShader(p,s)
}
shader(gl.VERTEX_SHADER,`out vec2 q;void main(){q=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))*2.-1.;gl_Position=vec4(q,0.,1.);}`)
shader(gl.FRAGMENT_SHADER,`precision highp float;in vec2 q;out vec4 col;uniform sampler2D img;uniform vec4 lens;
void main(){
 vec3 d=normalize(vec3(q*vec2(lens.z,1.)*lens.w,1.));
 d.yz=mat2(cos(lens.y),-sin(lens.y),sin(lens.y),cos(lens.y))*d.yz;
 col=texture(img,vec2(.5+(atan(d.x,d.z)+lens.x)/6.2831853,.5-asin(d.y)/3.1415926));
}`)
gl.linkProgram(p);gl.useProgram(p)
let yaw=0,pitch=0,fov=.54,x,y,selected
const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex)
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
function draw(){
 gl.uniform4f(gl.getUniformLocation(p,'lens'),yaw,pitch,c.width/c.height,fov);gl.drawArrays(gl.TRIANGLES,0,3)
}
window.onresize=()=>{c.width=innerWidth*devicePixelRatio;c.height=innerHeight*devicePixelRatio;gl.viewport(0,0,c.width,c.height);draw()}
window.onresize()
const buttons=[...document.querySelectorAll('button')]
const payload=['ENTRANCE_DATA','BREAKWATER_DATA','STRAND_DATA']
buttons.forEach((b,i)=>b.onclick=()=>{
 selected=i;buttons.forEach(el=>el.setAttribute('aria-pressed',String(el===b)))
 const image=new Image();image.onload=()=>{if(selected!==i)return
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);gl.generateMipmap(gl.TEXTURE_2D)
 yaw=0;pitch=0;draw()}
 image.src='data:image/jpeg;base64,'+payload[i]
})
buttons[0].click()
c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);x=e.clientX;y=e.clientY}
function turn(h,v){yaw+=h;pitch=Math.max(-1.47,Math.min(1.47,pitch+v));draw()}
c.onpointermove=e=>{if(c.hasPointerCapture(e.pointerId)){turn((x-e.clientX)*.004,(e.clientY-y)*.004);x=e.clientX;y=e.clientY}}
c.onwheel=e=>{fov=Math.max(.3,Math.min(.99,fov+e.deltaY*.0006));draw()}
window.onkeydown=e=>turn(({ArrowRight:.08,ArrowLeft:-.08})[e.key]||0,({ArrowUp:.08,ArrowDown:-.08})[e.key]||0)
</script></html>"""
for name in ['entrance','breakwater','strand']:
 page=page.replace(name.upper()+'_DATA',base64.b64encode((out/(name+'.jpg')).read_bytes()).decode())
(out/'Shikmona-360.html').write_text(page,encoding='utf8')
