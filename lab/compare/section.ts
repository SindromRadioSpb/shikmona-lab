import {preload, read, type Geometry} from '../runout/physics'

// The enlarged diagram is a second circular section with the same radius
// and a scaled eccentricity. The plot and dial always use the true trace.
const cx=144, cy=177, radius=98, px=radius/10000
const x=(angle:number)=>353+angle*232/360
const y=(value:number)=>178-(value-preload)*.89

export function diagram(){
 return `<svg class="cp-section" viewBox="0 0 604 360" role="img" aria-label="Вид вдоль оси вала и график отсчёта индикатора">
  <defs>
   <linearGradient id="cp-steel" x2="1" y2=".6">
    <stop stop-color="#acc4cc"/><stop offset=".56" stop-color="#fbfdfd"/><stop offset="1" stop-color="#bfd0d4"/>
   </linearGradient>
   <linearGradient id="cp-pin">
    <stop stop-color="#6d848d"/><stop offset=".36" stop-color="#e6eef1"/><stop offset="1" stop-color="#758891"/>
   </linearGradient>
  </defs>
  <g fill="none">
   <g id="cp-body">
    <circle r="${radius}" fill="url(#cp-steel)" stroke="#00695f" stroke-width="3"/>
    <g transform="rotate(45)">
     <path d="M0 0V-98" stroke="#00695f" stroke-width="2"/>
     <path d="M-7 -98L0 -83L7 -98Z" fill="#00695f"/>
    </g>
   </g>
   <g id="cp-zone" stroke="#214d89" stroke-dasharray="5 4" stroke-width="2.5">
    <circle id="cp-band" r="${radius}" stroke="#3365ad" stroke-opacity=".17" stroke-dasharray="none"/>
    <circle id="cp-near"/>
    <circle id="cp-far"/>
   </g>
   <path d="M144 31V323 M7 177H281" stroke="#315687" stroke-dasharray="19 5 2 5" stroke-opacity=".62"/>
   <circle id="cp-orbit" cx="144" cy="177" r="0" stroke="#00695f" stroke-dasharray="4 4" stroke-width="1.6"/>
   <path id="cp-distance" stroke="#183e50" stroke-width="2"/>
   <circle id="cp-center" r="7" fill="#00695f" stroke="white" stroke-width="2"/>
   <path d="M134 177H154M144 167V187" stroke="white" stroke-width="6"/>
   <path d="M134 177H154M144 167V187" stroke="#214d89" stroke-width="3.5"/>
   <g id="cp-pin-tip">
    <path d="M-6 -140H6V-16L0 -1L-6 -16Z" stroke="#475864" stroke-width="1.4" fill="url(#cp-pin)"/>
    <circle r="5" fill="#b14b16" stroke="white" stroke-width="1.8"/>
   </g>
   <g stroke="#cedbdd" stroke-width="1.4">
    ${[125,205,285].map(n=>`<path d="M353 ${y(n)}H585"/>`).join('')}
    ${[0,180,360].map(a=>`<path d="M${x(a)} 107V249"/>`).join('')}
   </g>
   <path id="cp-curve" stroke="#ae4612" stroke-linejoin="round" stroke-width="3.5"/>
   <path id="cp-guide" stroke="#ae4612" stroke-dasharray="3 4" stroke-width="1.5"/>
   <circle id="cp-dot" r="6" stroke="white" stroke-width="2" fill="#ae4612"/>
  </g>
  <g text-anchor="middle" font-size="18" font-weight="790" fill="#a54110" stroke="#f0f5f5" stroke-width="5" paint-order="stroke">
   <text id="cp-peak" x="399"></text><text id="cp-low" x="469"></text>
  </g>
  <g font-size="18" text-anchor="middle" font-weight="630">
   <text x="101" y="24" fill="#89401c">Щуп</text>
   <text x="457" y="24" fill="#405961">Отсчёт модели</text>
   <text id="cp-reading" x="457" y="70" font-size="36" fill="#a54110" font-weight="790"></text>
   ${[125,205,285].map(n=>`<text x="342" y="${y(n)+6}" text-anchor="end">${n}</text>`).join('')}
   ${[0,180,360].map(a=>`<text x="${x(a)}" y="277">${a}°</text>`).join('')}
  </g>
  <circle cx="27" cy="341" r="7" fill="#00695f"/>
  <path d="M272 341H292 M282 331V351" stroke="#214d89" stroke-width="3.5"/>
  <g font-size="19" font-weight="720">
   <text x="44" y="348" fill="#00695f">Центр сечения</text>
   <text x="301" y="348" fill="#214d89">Ось вращения (база)</text>
  </g>
 </svg>`
}

export function connectSection(root:HTMLElement){
 const svg=root.querySelector<SVGSVGElement>('.cp-section')!
 const node=(name:string)=>svg.querySelector<SVGElement>('#cp-'+name)!
 const body=node('body'),orbit=node('orbit'),center=node('center'),distance=node('distance')
 const pin=node('pin-tip'),curve=node('curve'),dot=node('dot'),guide=node('guide'),reading=node('reading')
 const zone=node('zone'),band=node('band'),near=node('near'),far=node('far')
 const peak=node('peak'),low=node('low')
 let points:string[]=[],series:number[]=[]
 return (part:Geometry,values:number[],angle:number,scale:number,datum:boolean)=>{
  const offset=part.eccentricity*scale
  const theta=angle*Math.PI/180
  const u=cx+px*offset*Math.sin(theta),v=cy-px*offset*Math.cos(theta)
  const height=read({...part,eccentricity:offset},0,angle)-preload
  body.setAttribute('transform',`translate(${u} ${v}) rotate(${angle})`)
  // For a perfect circle, the two free boundaries coincide with its rim.
  // Locking the centre to the datum separates their radii by exactly 2e.
  const half=datum?px*offset:0
  zone.setAttribute('transform',datum?`translate(${cx} ${cy})`:`translate(${u} ${v})`)
  band.setAttribute('stroke-width',String(2*half))
  near.setAttribute('r',String(radius-half))
  far.setAttribute('r',String(radius+half))
  zone.setAttribute('stroke',datum?'#214d89':'#00695f')
  center.setAttribute('cx',String(u))
  center.setAttribute('cy',String(v))
  orbit.setAttribute('r',String(offset*px))
  distance.setAttribute('d',`M${cx} ${cy}L${u} ${v}`)
  pin.setAttribute('transform',`translate(${cx} ${cy-radius-px*height})`)
  if(series!==values){
   series=values
   points=values.map((value,a)=>(a?'L':'M')+x(a).toFixed(2)+' '+y(value).toFixed(2))
  }
  const value=values[angle],at=x(angle),level=y(value)
  curve.setAttribute('d',points.slice(0,angle+1).join(''))
  dot.setAttribute('cx',String(at))
  dot.setAttribute('cy',String(level))
  guide.setAttribute('d',`M${at} ${level}V249`)
  peak.textContent=String(values[0])
  peak.setAttribute('y',String(y(values[0])-9))
  low.textContent=angle>=180&&offset?String(values[180]):''
  low.setAttribute('y',String(y(values[180])-11))
  reading.textContent=Math.round(value)+' мкм'
  svg.setAttribute('aria-label',`Смещение центра ${part.eccentricity} мкм. Угол ${angle}°. Отсчёт модели ${Math.round(value)} мкм.`)
 }
}
