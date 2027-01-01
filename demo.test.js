import {spawn} from 'node:child_process'
import test from 'node:test'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
test('two sessions complete five matches',async t=>{
 const child=spawn(process.execPath,['server.js'],{env:{DEMO:'1',SystemRoot:process.env.SystemRoot}})
 t.after(()=>child.kill())
 const url='http://127.0.0.1:3000'
 for(let i=0;i<30;i++){await wait(100);try{await fetch(url+'/health');break}catch{}}
 const login=async q=>(await fetch(url+'/login'+q,{redirect:'manual'})).headers.get('set-cookie').split(';')[0]
 const {icons}=await (await fetch(url+'/api')).json()
 assert.equal(Object.keys(icons).length,8)
 for(const path of Object.values(icons)){
  const png=await fetch(url+path)
  assert.equal(png.headers.get('content-type'),'image/png')
  assert.equal(Buffer.from(await png.arrayBuffer()).toString('ascii',1,4),'PNG')
 }
 const a=await login(''),b=await login('?other')
 async function call(cookie,body){
  const res=await fetch(url+'/api',{method:body?'POST':'GET',headers:{cookie,origin:'http://localhost:3000','content-type':'application/json'},body:JSON.stringify(body)})
  return res.json()
 }
 for(let i=0;i<5;i++){
  assert.ok((await call(a,{action:'join'})).queued)
  const {match}=await call(b,{action:'join'})
  assert.deepEqual(match,(await call(a)).match)
  assert.ok([1,3].includes(match.rounds))
  assert.ok(!JSON.stringify(await call('')).includes(match.link))
  const partial={action:'live',match:match.id,line:[2,2]}
  assert.ok((await call(b,partial)).error)
  const pending=await call(a,partial)
  assert.equal(pending.me.games,i)
  assert.deepEqual(pending.match.line,[2,2])
  const feed=async()=>await (await fetch(url+'/api?feed=1')).json()
  assert.ok(!JSON.stringify(await feed()).includes(match.link))
  assert.deepEqual((await feed()).live[0].line,[2,2])
  const result={action:'resolve',match:match.id,line:[0,4],version:1,values:{102:12,2341072508:3}}
  assert.ok((await call(b,result)).error)
  assert.ok((await call(a,{...result,version:0})).error)
  assert.equal((await call(a,result)).me.games,i+1)
  assert.deepEqual((await feed()).played[0].line,[0,4])
 }
 await call(a,{action:'join'})
 const {match}=await call(b,{action:'join'})
 const done=await call(a,{action:'resolve',match:match.id,line:[4,0],values:{2341072508:32,102:-17}})
 assert.deepEqual(done.history[0].scores,[[300,332],[1200,1183]])
 assert.equal((await call('')).board[0].id,'102')
})
