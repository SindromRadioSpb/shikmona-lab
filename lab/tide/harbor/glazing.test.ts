import {expect,it} from 'vitest'
import * as T from 'three'
import {glazingState,bindGlazing} from './glazing'
import layout from './glazingLayout.json'

it('shares a single pair of maps and the existing weather clock inside each campus',()=>{
 const model=()=>{
  const campus=new T.Group(),pane=new T.MeshStandardMaterial(),steel=new T.MeshStandardMaterial()
  const maps={probe:new T.Texture(),skin:new T.Texture()}
  const door=glazingState(pane,maps),hardware=glazingState(steel)
  const weather={value:0},clock={value:0}
  campus.add(new T.Mesh(new T.BoxGeometry(),steel),new T.Mesh(new T.BoxGeometry(),[pane,steel]))
  bindGlazing(campus,weather,clock)
  return {weather,clock,door,hardware,maps}
 }
 const first=model(),next=model()
 first.weather.value=1;first.clock.value=9
 expect(first.door.windowRain.value).toBe(1)
 expect(first.hardware.windowTime.value).toBe(9)
 expect(first.hardware.windowProbe.value).toBe(first.maps.probe)
 expect(first.door.windowSkin.value).toBe(first.maps.skin)
 expect(next.door.windowRain.value).toBe(0)
 expect(next.hardware.windowTime.value).toBe(0)
 expect(next.hardware.windowProbe.value).not.toBe(first.maps.probe)
})

it('keeps hemispheres and steel panoramas disjoint across the day and rain rows',()=>{
 expect(layout.map(p=>p.name)).toEqual(['portal','sample','strip','gallery','slip','south','hardware','rail','sill'])
 const grid=new Set<number>()
 for(let weather=0;weather<=1;weather++)for(const sample of layout){
  const [x,y,s]=sample.tile,left=x*4+(sample.steel?weather*6:0),top=y*4+(sample.steel?0:weather*4)
  for(let u=left;u<left+s*4;u++)for(let v=top;v<top+s*(sample.steel?2:4);v++){
   expect(0<=u&&u<12&&0<=v&&v<9).toBe(true)
   expect(grid.has(v*12+u)).toBe(false)
   grid.add(v*12+u)
  }
 }
 expect(grid.size).toBe(108)
})
