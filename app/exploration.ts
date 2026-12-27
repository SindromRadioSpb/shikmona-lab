import {plate,points} from './model'

export type Pose={position:number[],target:number[],zoom:number}
export type Exploration={
 id:number
 offsets:number[]
 savedTilt?:number[]
 depth:number
 lastDepth:number
 mode:number
 ghost:boolean
 base:number
 zoom:number
 time:number
 movie:boolean
 pose?:Pose
}

// Tab storage may hold an older build. Never feed unchecked state to the renderer.
function vector(v:unknown,length:number,valid:(n:number)=>boolean):v is number[]{
 return Array.isArray(v)&&v.length===length&&v.every(n=>Number.isFinite(n)&&valid(n))
}
function offsets(v:unknown,length:number){
 return vector(v,length,n=>Number.isInteger(n)&&Math.abs(n)<=200)
}
export function isExploration(value:unknown):value is Exploration{
 if(!value||typeof value!=='object')return false
 const v=value as Exploration
 const pose=v.pose
 return Number.isInteger(v.id)&&v.id>=0&&v.id<points.length
  &&(offsets(v.offsets,2)||offsets(v.offsets,4))
  &&(v.savedTilt===undefined||offsets(v.savedTilt,4))
  &&Number.isFinite(v.depth)&&v.depth>=0&&v.depth<=plate.depth
  &&Number.isFinite(v.lastDepth)&&v.lastDepth>0&&v.lastDepth<plate.depth
  &&[0,1,2].includes(v.mode)&&typeof v.ghost==='boolean'
  &&[-2,-1,0,1,2].includes(v.base)&&[1,10,50,100].includes(v.zoom)
  &&Number.isFinite(v.time)&&v.time>=0&&v.time<=75&&typeof v.movie==='boolean'
  &&(pose===undefined||!!pose&&Number.isFinite(pose.zoom)&&pose.zoom>=.65&&pose.zoom<=18
    &&vector(pose.position,3,n=>Math.abs(n)<200)&&vector(pose.target,3,n=>Math.abs(n)<100))
}
