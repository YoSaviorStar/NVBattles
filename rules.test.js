import test from 'node:test'
import assert from 'node:assert/strict'
import {resolve,mods,player,rating,ranks} from './rules.js'
test('placements, permissions, carry, relegation, uncapped RP and void',()=>{
 const db={players:{a:player('a','A'),b:player('b','B')},active:[],history:[]}
 const run=(a,b,winner='a',mod=mods[0])=>resolve(db,{match:'m',line:[4,0],winner,values:{a,b}},mod)
 function match(){db.active.push({id:'m',ids:['a','b'],link:'secret'})}
 match();assert.throws(()=>run(0,0,'a','999'));run(0,0,'void')
 for(let i=0;i<4;i++){match();run()}
 match();assert.throws(()=>run(2,13));run(3,12)
 const {a,b}=db.players
 assert.equal(rating(db.players.a).rank,'Bronze IV');assert.equal(rating(db.players.b).rank,'Platinum I')
 assert.throws(()=>run(1,1))
 match();run(105,-1)
 assert.equal(rating(db.players.a).rank,'Silver I');assert.equal(rating(db.players.b).rp,99)
 match();run(5000,-9999)
 assert.equal(rating(db.players.a).rp,3005);assert.equal(rating(db.players.b).rank,'Bronze I')
 assert.equal(ranks.length,25);assert.ok(!JSON.stringify(db).includes('secret'))
})


test('Emerald IV rolls into Nightmare',()=>{
 assert.equal(rating({points:2399}).rank,'Emerald IV')
 assert.deepEqual(rating({points:2400}),{rank:'Nightmare',rp:0,index:24})
 assert.equal(rating({points:9999}).rp,7599)
})
