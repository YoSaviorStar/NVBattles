export const ranks=['Bronze','Silver','Gold','Platinum','Diamond','Emerald'].flatMap(name=>['I','II','III','IV'].map(n=>name+' '+n)).concat('Nightmare')
export const mods=['2341072508','1861837970','3827806613']
export function check(ok,msg='Invalid request'){if(!ok)throw Object.assign(new Error(msg),{public:true})}
export function player(id,name){return {id,name,games:0,wins:0,points:null}}
export function rating(p){
 if(p.points===null)return {rank:'Unranked',rp:0,index:-1}
 const index=Math.min(ranks.length-1,Math.floor(p.points/100))
 return {rank:ranks[index],rp:p.points-index*100,index}
}
export function resolve(db,b,mod){
 check(mods.includes(mod),'Moderators only')
 const m=db.active.find(x=>x.id===b.match)
 check(m,'Match already closed')
 check((m.version??0)===(b.version??0),'Score changed. Refresh matches before posting.')
 if(b.winner!=='void'||b.action==='live'){
  const line=b.line
  check(Array.isArray(line)&&line.length===2&&line.every(n=>Number.isSafeInteger(n)&&n>=0),'Enter two whole scores, zero or higher.')
  if(b.action==='live'){
   m.line=[...line]
   m.version=(m.version??0)+1
   return
  }
  check(line[0]!==line[1],'A final result needs a winner.')
  b.winner=m.ids[line[0]>line[1]?0:1]
 }
 const changes=m.ids.map(id=>{
  const p={...db.players[id]},before=p.points
  if(b.winner!=='void'){
   p.games++
   if(b.winner===id)p.wins++
   const v=b.values?.[id]
   if(p.games===5){
    check(Number.isInteger(v)&&v>=3&&v<=12,'Select a valid placement')
    p.points=v*100
   }else if(p.games>5){
    check(Number.isSafeInteger(v)&&Number.isSafeInteger(before+v),'Enter whole RP')
    p.points=Math.max(0,before+v)
   }
  }
  return {p,before}
 })
 for(const {p} of changes)db.players[p.id]=p
 db.active.splice(db.active.indexOf(m),1)
 const {link,...info}=m
 db.history.unshift({ ...info,...(b.winner==='void'?{}:{line:b.line}),winner:b.winner,mod,closed:Date.now(),scores:changes.map(({p,before})=>[before,p.points])})
 db.history.length=Math.min(500,db.history.length)
}
