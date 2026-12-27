import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest'
const key='marine.world'
let storage:Map<string,string>,root:EventTarget&{parent:unknown;location:{origin:string}}
beforeEach(()=>{
 vi.resetModules()
 storage=new Map()
 root=Object.assign(new EventTarget(),{parent:null as unknown,location:{origin:'https://lab.test'}})
 root.parent=root
 vi.stubGlobal('window',root)
 vi.stubGlobal('location',root.location)
 vi.stubGlobal('localStorage',{getItem:(k:string)=>storage.get(k)??null,setItem:(k:string,v:string)=>storage.set(k,v)})
})
afterEach(()=>vi.unstubAllGlobals())
describe('immersive world preference',()=>{
 it('defaults on and remembers explicit off',async()=>{
  const first=await import('./worldPreference');expect(first.worldEnabled()).toBe(true)
  first.setWorldEnabled(false);expect(storage.get(key)).toBe('off')
  vi.resetModules();expect((await import('./worldPreference')).worldEnabled()).toBe(false)
 })
 it('notifies listeners synchronously and tears them down',async()=>{
  const m=await import('./worldPreference'),listener=vi.fn(),stop=m.watchWorld(listener)
  m.setWorldEnabled(false);expect(listener).toHaveBeenCalledWith(false)
  stop();m.setWorldEnabled(true);expect(listener).toHaveBeenCalledTimes(1)
 })
 it('shares the same-origin parent bus with the embedded laboratory',async()=>{
  const parent=Object.assign(new EventTarget(),{location:root.location});root.parent=parent
  const m=await import('./worldPreference'),listener=vi.fn(),stop=m.watchWorld(listener)
  parent.dispatchEvent(new CustomEvent('shikmona-world-preference',{detail:false}))
  expect(listener).toHaveBeenCalledOnce();expect(m.worldEnabled()).toBe(false)
  stop()
 })
 it('synchronizes another tab without overwriting audio or course state',async()=>{
  storage.set('marine.sound','off');storage.set('metrology.v2.test','keep')
  const m=await import('./worldPreference'),listener=vi.fn(),stop=m.watchWorld(listener)
  root.dispatchEvent(Object.assign(new Event('storage'),{key,newValue:'off'}))
  expect(m.worldEnabled()).toBe(false);expect(listener).toHaveBeenCalledWith(false)
  m.setWorldEnabled(true);expect(storage.get('marine.sound')).toBe('off');expect(storage.get('metrology.v2.test')).toBe('keep')
  stop()
 })
})
