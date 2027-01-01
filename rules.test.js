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
  assert.equal(m.reveal-m.time,6000)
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
import {metrics} from './rules.js'
test('Chance and possession example, zero totals and complementary momentum',()=>{
 const z=metrics(0,0,50)
 assert.deepEqual(z.momentum,[50,50])
 assert.deepEqual(metrics(0,0,100).momentum,[62.5,37.5])
 assert.deepEqual(metrics(1,0,0).momentum,[50,50])
 const db={active:[],history:[],players:Object.fromEntries(ids.map(id=>[id,{...player(id,id),access:'approved'}]))}
 const m=start(db,ids,pool)
 const run=(action,x={},actor=a)=>change(db,{action,version:m.version,match:m.id,...x},actor,pool)
 run('setup',{skin:17,home:b,away:a})
 assert.throws(()=>run('chance',{side:0},b))
 assert.throws(()=>run('possession',{side:1,value:102}))
 for(const side of [1,1,1,1,1,0,0,0])run('chance',{side})
 run('possession',{side:1,value:69})
 run('visibility',{field:'chances',show:true})
 assert.equal(m.stats.samples.length,9)
 assert.equal(m.stats.show.chances,true)
 const z2=metrics(...m.stats.chances,m.stats.pp)
 assert.deepEqual(z2.pp,[31,69])
 assert.deepEqual(z2.xp,[0.93,3.45])
 assert.deepEqual(z2.momentum.map(n=>n.toFixed(2)),['27.74','72.26'])
 run('setup',{skin:18,home:a,away:b})
 assert.deepEqual(m.stats.chances,[3,5])
 run('possession',{side:0,value:62.25})
 assert.equal(metrics(...m.stats.chances,m.stats.pp).pp[1],37.75)
 run('finish',{line:[4,0]})
 assert.equal(db.history[0].stats.samples.length,10)
})

import {meetings} from './rules.js'
test('Head-to-head follows player IDs, excludes current, later, unrelated and void matches',()=>{
 const current={id:'now',time:100,ids:['a','b']}
 const old={id:'prior',closed:42,ids:['b','a'],line:[4,1],winner:'b'}
 const rows=meetings([old,{...old,closed:102},{...old,id:'now'},{...old,winner:'void'},{...old,ids:['b','c']}],current)
 assert.equal(rows.length,1)
 assert.deepEqual(rows[0].line,[1,4])
 assert.equal(rows[0].winner,'b')
})

import {formBefore} from './rules.js'
test('Form takes five earlier results against any opponent, newest first',()=>{
 const h=Array.from({length:7},(_,i)=>({id:i,closed:i,ids:['a','c'],winner:i%2?'a':'c'}))
 h.push({id:9,closed:7,ids:['a','b'],winner:'void'},{id:10,closed:10,ids:['a','b'],winner:'b'})
 assert.deepEqual(formBefore(h,{id:20,time:8,ids:['b','a']}),[[],['L','W','L','W','L']])
})
