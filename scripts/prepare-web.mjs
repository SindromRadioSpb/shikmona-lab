import {readFile, writeFile, mkdir, copyFile} from 'node:fs/promises'

// The portfolio uses query links for direct entry. Keep the normal hash links shareable.
const script = `<script>if (!location.hash) { const route = new URLSearchParams(location.search).get('start'); const views = {reef:'#/tide/orbit/pools/day',passage:'#/tide/orbit/passage/day',position:'#/position',compare:'#/compare',bench:'#/tide/bench'}; if (Object.hasOwn(views,route)) history.replaceState(null,'',location.pathname+location.search+views[route]); }</script>`
for (const path of ['build/lab/index.html','build/lab/position/index.html']) {
  const html = await readFile(path,'utf8')
  await writeFile(path,html.replace('<head>','<head><meta name="robots" content="noindex,follow">'+(path==='build/lab/index.html'?script:'')))
}

// Teacher and learner materials are intentionally separate local/offline documents.
await mkdir('build/lab/teacher', {recursive:true})
for (const kind of ['guide','worksheet']) for (const locale of ['ru','en','he']) {
  const name = kind+'.'+locale+'.html'
  const source = 'lab/teacher/'+name
  const html = await readFile(source,'utf8')
  if (!html.includes('lang="'+locale+'"') && !html.includes("lang='"+locale+"'")) throw new Error('Teacher material language mismatch: '+name)
  await copyFile(source,'build/lab/teacher/'+name)
}
