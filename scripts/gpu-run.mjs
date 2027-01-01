// Run one short graphics job inside the shared card's queue:
//   node scripts/gpu-run.mjs [--alone] command args...
import {spawn} from 'node:child_process'
import {gpuSlot} from './gpu-slot.mjs'
const args=process.argv.slice(2),alone=args[0]==='--alone'&&!!args.shift()
const free=await gpuSlot(alone)
spawn(args[0],args.slice(1),{stdio:'inherit'}).on('exit',code=>{free();process.exit(code??1)}).on('error',e=>{free();console.error(e.message);process.exit(1)})
