import assert from 'node:assert/strict'
export const outcomes={
 profileLine:['0,040','pass',3],
 profileSurface:['0.090','fail',9],
 perpendicularity:['0,080','fail',3],
 angularity:['0,040','pass',3],
 symmetry:['0.070','fail',6]
}
export async function checkGeometry(p,base){
 const press=k=>p.click('[data-gm="'+k+'"]')
 for(const [id,[value,decision,n]] of Object.entries(outcomes)){
  await p.goto(base+'#/'+id+'/study')
  await p.waitForSelector('[data-lesson="'+id+'"] .gm-root')
  await press('reset')
  await press('retry')
  assert.equal(await p.locator('.gm-answer').count(),0)
  await press('choose')
  await press('p0')
  await p.waitForSelector('[data-gm=p0][data-done=true]')
  assert.equal(await p.locator('.gm-answer').count(),0)
  await press('scan')
  await p.waitForSelector('.gm-answer input')
  assert.equal(await p.locator('.gm-point[data-done=true]').count(),n)
  await p.fill('.gm-answer input','0.0')
  await p.selectOption('.gm-answer select',decision)
  await press('grade')
  assert.equal(await p.locator('.gm-feedback').getAttribute('data-status'),'retry')
  await p.fill('.gm-answer input',value)
  await press('grade')
  await press('repeat')
  assert.equal(await p.locator('.gm-complete').count(),0)
  await press('finish')
  assert.match(await p.innerText('.gm-complete'),/Урок пройден/)
 }
}
