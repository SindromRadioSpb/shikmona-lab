// Hold a graphics slot while another program runs:
//   node scripts/gpu-run.mjs [--alone] blender-launcher.exe --background ...
import {spawn} from 'node:child_process'
import {gpuSlot} from './gpu-slot.mjs'
const args=process.argv.slice(2),alone=args[0]==='--alone'&&!!args.shift(),free=await gpuSlot(alone),from=Date.now()
const child=spawn(args[0],args.slice(1),{stdio:'inherit'})
child.on('error',e=>{free();console.error(String(e));process.exit(1)})
child.on('exit',code=>{free();console.log('slot held',((Date.now()-from)/1000).toFixed(1)+' s','exit',code);process.exit(code??1)})
