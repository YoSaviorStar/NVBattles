import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'
import {mods,player,change,start,rating} from './rules.js'
const [a]=mods,b='102',ids=[a,b],pool=[{name:'Test',link:'secret'}]
test('Approvals, queue, privacy, live goals, overlay, custom games and bans',async t=>{
 const child=spawn(process.execPath,['server.js'],{env:{DEMO:'1',SystemRoot:process.env.SystemRoot}})
 child.stderr.on('data',buf=>console.error(buf.toString()))
 t.after(()=>child.kill())
 const url='http://127.0.0.1:3000'
 for(let i=0;i<30;i++){await wait(100);try{await fetch(url+'/health');break}catch{}}
 const login=async q=>(await fetch(url+'/login'+q,{redirect:'manual'})).headers.get('set-cookie').split(';')[0]
 const admin=await login(''),p=await login('?other')
 async function call(cookie='',body,q=''){
  const res=await fetch(url+'/api?'+q,{method:body?'POST':'GET',headers:{cookie,origin:'http://localhost:3000','content-type':'application/json'},body:body?JSON.stringify(body):undefined})
  return res.json()
 }
 for(const path of ['/logo.png','/verified.png','/matches','/obs','/requests','/profile'])assert.ok((await fetch(url+path)).ok)
 assert.equal((await call(p)).me.access,'pending')
 assert.ok((await call(p,{action:'join'})).error)
 await call(p,{action:'request',reason:'private text'})
 assert.ok(!JSON.stringify(await call()).includes('private text'))
 assert.equal((await call(admin,null,'page=/requests')).requests,1)
 await call(admin,{action:'approve',id:b})
 await call(p,{action:'alias',alias:'Winner'})
 await call(admin,{action:'join'})
 const {match}=await call(p,{action:'join'})
 assert.ok(!match.link&&!match.rounds)
 const setup={match:match.id,version:0,action:'setup',skin:14,home:b,away:a}
 assert.ok((await call('',null,'obs='+match.id)).error)
 assert.ok((await call(p,setup)).error)
 assert.ok((await call(admin,{...setup,away:b})).error)
 assert.ok((await call(admin,{...setup,skin:0})).error)
 assert.equal((await call(admin,setup)).match.layout.home,b)
 assert.equal((await call(p,{action:'color',color:'#abcdef'})).me.color,'#abcdef')
 assert.ok((await call(p,{action:'photo',image:'invalid'})).error)
 assert.equal((await call('',null,'page=/matches&tab=sessions')).online.filter(x=>x.status==='Playing').length,2)
 const photo=await call(p,{action:'photo',image:'UklGRuoDAABXRUJQVlA4WAoAAAAgAAAA/wEA/wEASUNDUMgBAAAAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADZWUDgg/AEAAFA6AJ0BKgACAAI+bTaZSaQjIqEgCACADYlpbuF3YRtACewD32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHrAAA/v/rAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='})
 assert.ok(photo.me.custom)
 const picture=await fetch(url+photo.me.picture)
 assert.equal(picture.headers.get('content-type'),'image/webp')
 assert.equal((await call(p,{action:'photo',image:''})).me.custom,false)
 const timer={action:'timer',version:1,match:match.id}
 assert.ok((await call(p,timer)).error)
 const started=(await call(admin,timer)).match.started
 assert.ok(started>0)
 assert.ok((await call(admin,{...timer,version:2})).error)
 const palette={action:'palette',version:2,match:match.id,colors:{[a]:'#abcdef',[b]:'#dd2288'}}
 assert.equal((await call(admin,palette)).match.layout.colors[b],'#dd2288')
 await wait(5100)
 const open=(await call(p)).match
 assert.ok(open.link)
 const body={match:match.id,action:'live',line:[0,1],version:3,at:3}
 assert.ok((await call(p,body)).error)
 await call(admin,body)
 const feed=await call('',null,'page=/matches')
 assert.equal(feed.live[0].goals[0].at,3)
 assert.ok(!JSON.stringify(feed).includes(open.link))
 const overlay=await call('',null,'obs='+match.id)
 assert.equal(overlay.players[1].display,'Nino')
 assert.ok(!overlay.match.link)
 assert.equal(overlay.match.started,started)
 assert.equal(overlay.match.layout.home,b)
 assert.equal(overlay.players[1].color,'#abcdef')
 assert.equal(feed.users[b].alias,'Winner')
 await call(admin,{...body,version:4,action:'finish',line:[0,4]})
 assert.equal((await call(p)).me.wins,1)
 assert.equal((await call('',null,'page=/profile&id=102')).played.length,1)
 const custom=await call(admin,{action:'create',ids,name:'NV Battles'})
 assert.ok(custom.match.link)
 await call(admin,{action:'void',match:custom.match.id,version:0})
 await call(admin,{action:'ban',id:b})
 assert.ok((await call(p)).error)
})

