export function diagram(kind:string,frame:string,label:string){
 const steel='fill="#dce6ed" stroke="#294b60" stroke-width="2.3"'
 const face='fill="#a6c4d4" stroke="#294b60" stroke-width="2.3"'
 const datum='fill="none" stroke="#376578" stroke-width="1.5" stroke-dasharray="5 4"'
 const dim='stroke="#496875" stroke-width="1.5" fill="none" marker-start="url(#arr)" marker-end="url(#arr)"'
 const centre='stroke="#376578" stroke-width="1.2" stroke-dasharray="5 4" fill="none"'
 const dot=(x:number,y:number)=>'<circle cx="'+x+'" cy="'+y+'" r="5" fill="#f9c76f" stroke="#805322" stroke-width="1.4"/>'
 const id=(x:number,y:number,s:string)=>'<text x="'+x+'" y="'+y+'" class="as-label">'+s+'</text>'
 let g=''
 if(kind==='plate'||kind==='datum'){
  g='<path d="M70 122 L296 122 L346 72 L122 72Z" '+steel+'/><path d="M70 122 V153 H296 V122Z" '+face+'/><path d="M296 122 L346 72 V103 L296 153Z" '+face+'/>'
  if(kind==='datum')g+='<path d="M80 157 H286" '+datum+'/><path d="M55 105 V153 M301 155 L353 106" '+datum+'/>'+
   [96,170,260].map(x=>'<path d="M'+(x-8)+' 170 l8 -13 8 13Z" fill="#458da3"/>').join('')+
   '<rect x="43" y="125" width="20" height="18" rx="2" fill="#477e93"/><rect x="315" y="126" width="20" height="18" rx="2" fill="#477e93"/>'+id(164,183,'A')+id(47,115,'B')+id(331,119,'C')
  else g+=[116,189,265].map((x,i)=>dot(x,111)+id(x-5,99,String(i+1))).join('')+'<path d="M50 123 V150" '+dim+'/>'+id(23,142,'t')
 }else if(kind==='line'){
  g='<path d="M48 138 L124 125 L205 92 L286 125 L364 138 V164 H48Z" '+steel+'/><path d="M48 140 H364" '+datum+'/>'+
   [[48,138],[205,92],[364,138]].map(([x,y],i)=>dot(x,y)+id(x-5,y-14,String(i+1))).join('')
 }else if(kind==='angle'){
  g='<path d="M73 166 H342 V141 H188 L110 70Z" '+steel+'/><path d="M58 169 H358" '+datum+'/>'+
   '<path d="M112 70 L110 161" '+datum+'/><path d="M110 143 H132 V163" fill="none" stroke="#376578" stroke-width="1.5"/>'+id(328,188,'A')+
   [[113,83],[149,111],[185,140]].map(([x,y],i)=>dot(x,y)+id(x+8,y-8,String(i+1))).join('')
 }else if(kind==='profile'||kind==='profile3'){
  const off=kind==='profile3'?[22,11,0]:[0]
  g=off.map((n,j)=>'<g transform="translate('+n+' '+(-n)+')"><path d="M108 153 Q123 68 205 66 Q287 68 302 153Z" '+steel+'/><path d="M108 153 Q123 68 205 66 Q287 68 302 153" '+datum+'/>'+(j===off.length-1?[[145,93],[205,66],[265,93]].map(([x,y],i)=>dot(x,y)+id(x-5,y-13,String(i+1))).join(''):'')+'</g>').join('')+
   '<path d="M93 169 H318" '+datum+'/>'+id(320,177,'A')
 }else if(kind==='circle'||kind==='centre'){
  g='<circle cx="205" cy="116" r="72" '+steel+'/><circle cx="205" cy="116" r="44" fill="#fff" stroke="#294b60" stroke-width="2"/>'+
   '<path d="M106 116 H300 M205 22 V206" '+centre+'/>'+id(293,109,'X')+id(214,28,'Y')
  if(kind==='centre')g+='<circle cx="220" cy="105" r="44" fill="none" stroke="#ad6428" stroke-width="2"/>'+dot(220,105)+dot(205,116)+'<path d="M205 116 H220 V105" stroke="#805322" fill="none" stroke-width="1.5"/>'+id(171,135,'A')
  else g+=[[205,44],[277,116],[205,188],[133,116]].map(([x,y],i)=>dot(x,y)+id(x+9,y-4,String(i+1))).join('')
 }else if(kind==='shaft'){
  g='<path d="M77 83 H330 V151 H77Z" '+face+'/><ellipse cx="77" cy="117" rx="22" ry="34" '+steel+'/><ellipse cx="330" cy="117" rx="22" ry="34" '+steel+'/>'+
   '<path d="M32 117 H382" '+centre+'/>'+[114,205,296].map((x,i)=>'<ellipse cx="'+x+'" cy="117" rx="12" ry="34" '+datum+'/>'+dot(x,83)+id(x-5,68,String(i+1))).join('')+id(346,110,'A')
 }else if(kind==='slot'){
  g='<rect x="80" y="49" width="250" height="134" rx="3" '+steel+'/><rect x="158" y="65" width="94" height="102" rx="20" fill="#fff" stroke="#294b60" stroke-width="2"/>'+
   '<path d="M205 25 V199" '+centre+'/>'+id(215,39,'A')+
   [90,141].map((y,i)=>dot(158,y)+dot(252,y)+id(125,y+4,String(i*2+1))+id(269,y+4,String(i*2+2))).join('')
 }else{
  g='<rect x="82" y="41" width="246" height="153" rx="3" '+steel+'/><circle cx="208" cy="118" r="58" fill="white" stroke="#294b60" stroke-width="2.4"/><circle cx="208" cy="118" r="56" '+datum+'/>'+
   '<path d="M208 49 V190 M119 118 H320" '+centre+'/>'+
   '<path d="M266 118 H328" '+dim+'/>'+id(284,108,'s')+'<path d="M151 116 H265" '+dim+'/>'+id(190,108,'D')+dot(208,118)
 }
 return '<svg class="as-diagram" viewBox="0 0 410 220" role="img" aria-label="'+label+'"><defs><marker id="arr" markerWidth="7" markerHeight="7" refX="3.5" refY="3.5" orient="auto-start-reverse"><path d="M0 0 L7 3.5 L0 7" fill="none" stroke="#496875"/></marker><pattern id="as-grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#e6edf1" stroke-width=".7"/></pattern></defs><rect width="410" height="220" fill="#f8fbfc"/><rect width="410" height="220" fill="url(#as-grid)"/>'+g+'<g transform="translate(15 8)"><rect x="0" y="0" rx="2" width="181" height="23" fill="#fff" stroke="#294b60" stroke-width="1.5"/><text x="8" y="16" class="as-frame">'+frame+'</text></g></svg>'
}
