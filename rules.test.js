import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'
import {mods,player,change,start,rating} from './rules.js'
const [a]=mods,b='102',ids=[a,b],pool=[{name:'Test',link:'secret'}]
test('Placement review blocks play until ranked, preserves overflow and rejects stale scores',()=>{
 const db={active:[],history:[],players:Object.fromEntries(ids.map(id=>[id,{...player(id,id),access:'approved'}]))}
 for(let i=0;i<5;i++){
  const m=start(db,ids,pool)
  assert.equal(m.reveal-m.time,5000)
  const body={action:'live',match:m.id,version:0,line:[1,0]}
  assert.throws(()=>change(db,body,b,pool))
  change(db,body,a,pool)
  assert.throws(()=>change(db,body,a,pool))
  change(db,{...body,action:'finish',version:1,line:[4,0]},a,pool)
 }
 assert.equal(db.players[a].points,null)
 assert.throws(()=>start(db,ids,pool))
 for(const id of ids)change(db,{action:'adjust',before:null,id,points:350},a,pool)
 change(db,{action:'record',ids,time:1000,line:[4,0],values:{[a]:2600,[b]:-60},name:'Test'},a,pool)
 assert.equal(rating(db.players[a]).rp,550)
 assert.equal(db.players[b].points,290)
 assert.equal(db.history[0].closed,1000)
})
import {standings} from './rules.js'
test('Top 25 rotates on RP changes and excludes pending placements and bans',()=>{
 const people=Array.from({length:28},(_,id)=>({id:String(id),points:id*100}))
 people.push({id:'extra',points:null},{id:'ban',points:3000,banned:true})
 assert.equal(standings(people).length,25)
 assert.equal(standings(people).at(-1),'3')
 people[0].points=301
 assert.equal(standings(people).at(-1),'0')
 assert.equal(standings(people)[0],'27')
})
test('Numeric divisions preserve RP across the full ladder',()=>{
 const tiers=['Bronze','Silver','Gold','Platinum','Diamond','Emerald']
 for(let i=0;i<24;i++)for(let r=0;r<100;r++){
  assert.deepEqual(rating({points:i*100+r}),{rank:tiers[Math.floor(i/4)]+' '+(1+i%4),rp:r,index:i})
 }
 assert.equal(rating({points:null}).rank,'Unranked')
 assert.equal(rating({points:2712}).rp,312)
 assert.equal(rating({points:2712}).rank,'Nightmare')
})
import {elapsed} from './rules.js'
test('Scorehall, free ranks, return from break, decisions and end clock',()=>{
 const db={active:[],history:[],players:Object.fromEntries(ids.map(id=>[id,{...player(id,id),access:'approved'}]))}
 change(db,{action:'adjust',before:null,id:b,points:2465},a,pool)
 assert.equal(rating(db.players[b]).rank,'Nightmare')
 let m=start(db,ids,pool)
 const run=(action,x={})=>change(db,{action,version:m.version,match:m.id,...x},a,pool)
 run('setup',{skin:16,home:a,away:b})
 run('timer')
 run('setTime',{seconds:6500})
 run('pause')
 assert.equal(Math.floor(elapsed(m,Date.now()+10000)/1000),6500)
 run('timer');run('break')
 const ms=elapsed(m)
 assert.equal(elapsed(m,Date.now()+100000),ms)
 run('return')
 assert.equal(m.flash.until-m.flash.stamp,12000)
 run('warn',{side:0});run('spectrum',{side:1})
 assert.equal(m.warnings.length,2)
 run('check');assert.ok(m.checking)
 run('decision',{verdict:'point'})
 assert.equal(m.flash.until-m.flash.stamp,5000)
 run('finish',{line:[4,0],values:{[b]:-10}})
 const end=db.history[0]
 assert.equal(elapsed(end),elapsed(end,Date.now()+20000))
})
