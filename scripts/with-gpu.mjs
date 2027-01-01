// Runs a command while holding the shared graphics slot: node scripts/with-gpu.mjs [alone] cmd args…
import {spawnSync} from 'node:child_process'
import {gpuSlot} from './gpu-slot.mjs'
const a=process.argv.slice(2),alone=a[0]==='alone';if(alone)a.shift()
const free=await gpuSlot(alone);let r;try{r=spawnSync(a[0],a.slice(1),{stdio:'inherit'})}finally{free()}process.exit(r.status??1)
