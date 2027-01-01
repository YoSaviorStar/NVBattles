import fs from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {check} from './rules.js'
const src=fs.readFileSync(new URL('./server.js',import.meta.url),'utf8')
test('Roblox chat create, read and update use exact collection and entry URLs',async()=>{
 const urls=[],chats=new Map(),endpoint='https://apis.roblox.com/cloud/v2/universes/10798573852/data-stores/NVRankedV1/entries/season1'
 const stub=async(url,opt)=>{
  urls.push([opt.method,url.split('/NVRankedV1')[1]])
  return opt.method==='GET'?new Response(null,{status:404}):new Response('{}')
 }
 const messages=Function('fetch','endpoint','chats','demo','E','check',src.slice(src.indexOf('async function messages('),src.indexOf('async function inbox('))+';return messages')(stub,endpoint,chats,false,{ROBLOX_API_KEY:'fake'},check)
 await messages({id:'abc'},{text:'hello'})
 await messages({id:'abc'},{text:'again'})
 assert.deepEqual(urls,[['GET','/entries/c-abc'],['POST','/entries?id=c-abc'],['PATCH','/entries/c-abc']])
})
test('Rating history includes adjustments and excludes voids and unmatched players',()=>{
 const timeline=Function(src.slice(src.indexOf('function timeline'),src.indexOf('async function save('))+';return timeline')()
 const history=['adjust','1','void'].map((winner,i)=>({winner,ids:['1'],closed:300-i,scores:[[300,320-i]],name:'Test'}))
 assert.deepEqual(timeline({history},'1').map(t=>t.points),[319,320])
 assert.deepEqual(timeline({history},'2'),[])
})
