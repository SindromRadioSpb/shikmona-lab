import {expect,it} from 'vitest'
import * as T from 'three'
import {anchorage} from './anchorage'

it('batches the fleet and keeps waterline contact out of its own reflection',()=>{
 const fleet=anchorage()
 const [ships,contact]=fleet.children as T.Mesh[]
 expect(fleet.children).toHaveLength(2)
 expect(ships.layers.isEnabled(0)).toBe(true)
 expect(contact.layers.isEnabled(0)).toBe(false)
 expect(contact.layers.isEnabled(3)).toBe(true)
 for(const mesh of [ships,contact]){
  const positions=mesh.geometry.getAttribute('position')
  expect(mesh.geometry.getAttribute('color').count).toBe(positions.count)
  expect(positions.array.every(Number.isFinite)).toBe(true)
  const bounds=new T.Box3().setFromBufferAttribute(positions as T.BufferAttribute)
  expect(bounds.max.y).toBeGreaterThan(0)
  expect(bounds.max.y).toBeLessThan(20)
  if(mesh===ships)expect(bounds.min.y).toBeLessThan(0)
  else expect(bounds.min.y).toBeGreaterThan(0)
  mesh.geometry.dispose()
  ;(mesh.material as T.Material).dispose()
 }
})
