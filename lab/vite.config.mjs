import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
const root=fileURLToPath(new URL('.',import.meta.url))
import localization from './localize.mjs'
export default {
 plugins:[localization()],
 root, base:'./',publicDir:resolve(root,'../build/lab-public'),
 server:{host:'127.0.0.1',port:52346,strictPort:true,fs:{allow:[resolve(root,'..')]}},
 build:{outDir:resolve(root,'../build/lab'),emptyOutDir:true,chunkSizeWarningLimit:900},
 assetsInclude:['**/*.glb','**/*.hdr']
}
