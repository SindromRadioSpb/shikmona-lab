import {mountTransfer} from '../index'
const p=new URL(location.href).searchParams
const id=p.get('id')||'intro'
const root=document.getElementById('fixture')!
const key='shik-transfer-fixture-'+id+'-'+p.get('lang')
let saved:unknown
try{saved=JSON.parse(sessionStorage.getItem(key)||'null')}catch{}
const logs:unknown[]=[]
mountTransfer(root,{
 id,saved,signal:new AbortController().signal,
 save(value){sessionStorage.setItem(key,JSON.stringify(value));root.dataset.fixtureSaved='true'},
 log(e){logs.push(e);root.dataset.events=JSON.stringify(logs)},
 complete(summary){root.dataset.completed='true';root.dataset.summary=summary}
})
