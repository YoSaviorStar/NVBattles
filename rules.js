export const ranks=['Bronze','Silver','Gold','Platinum','Diamond','Emerald'].flatMap(name=>[1,2,3,4].map(n=>name+' '+n)).concat('Nightmare')
export const mods=['2341072508','1861837970','3827806613']
export function check(ok,msg='Invalid request'){if(!ok)throw Object.assign(new Error(msg),{public:true})}
export function player(id,name){return {id,name,games:0,wins:0,points:null}}
export function rating(p){
 if(p.points===null)return {rank:'Unranked',rp:0,index:-1}
 const index=Math.min(ranks.length-1,Math.floor(p.points/100))
 return {rank:ranks[index],rp:p.points-index*100,index}
}
import {randomUUID,randomInt} from 'node:crypto'
export const pending=p=>p.points==null&&p.games>=5
export const access=p=>p.banned?'banned':mods.includes(p.id)?'approved':p.access||'pending'
export const eligible=p=>p&&access(p)==='approved'&&!pending(p)
export const view=p=>({id:p.id,name:p.name,display:p.display||p.name,alias:p.alias||'',color:p.color||'',custom:!!p.photo,picture:p.photo?'/avatar/'+p.id+'?v='+p.photo:p.picture||'',games:p.games,wins:p.wins,points:p.points,...rating(p),mod:mods.includes(p.id),review:pending(p)})
const current=(d,id)=>d.active.find(m=>m.ids.includes(id))
const pick=a=>a[randomInt(a.length)]
export function start(d,ids,games,name,custom=false,past=false){
 check(ids.length===2&&ids[0]!==ids[1]&&ids.every(id=>/^\d+$/.test(id)&&eligible(d.players[id])&&!current(d,id)),'Choose two different approved, available players.')
 const pool=games.filter(g=>past||!d.active.some(m=>m.link===g.link))
 check(pool.length,'No available servers')
 name=name||pick([...new Set(pool.map(g=>g.name))])
 const options=pool.filter(g=>g.name===name)
 check(options.length,'This game has no free server.')
 const time=Date.now()
 const m={id:randomUUID(),ids,name,time,link:past?'':pick(options).link,line:[0,0],goals:[],version:0,reveal:custom?time:time+6000}
 d.active.push(m)
 return m
}
function update(d,b,mod,m){
 check(m,'Match already closed')
 check((m.version||0)===b.version,'Another moderator updated this match. Refresh before posting.')
 const now=Date.now()
 const {link,...info}=m
 if(b.action==='void'){
  d.active.splice(d.active.indexOf(m),1)
  d.history.unshift({...info,winner:'void',mod,closed:now,scores:m.ids.map(id=>[d.players[id].points,d.players[id].points])})
  return
 }
 const seconds=Math.floor(elapsed(m,now)/1000)
 check((!m.breaking||b.action==='finish')&&!m.checking,'Resolve the break or bug check first.')
 const line=b.line
 check(Array.isArray(line)&&line.length===2&&line.every(n=>Number.isInteger(n)&&n>=0&&n<=9999),'Scores must be 0–9999')
 if(b.action!=='live')check(line[0]!==line[1],'Final scores cannot be tied.')
 const goals=[...(m.goals||[])]
 for(let i=0;i<2;i++){
  const diff=line[i]-(m.line?.[i]||0)
  if(diff>0){
   const at=b.at??seconds
   check(Number.isSafeInteger(at)&&at>=0&&at<=seconds,'Goal time must be within the elapsed match time.')
   goals.push({id:randomUUID(),side:i,count:diff,at:b.action==='record'?null:at,stamp:now})
  }else if(diff<0){
   let remaining=-diff
   for(let j=goals.length-1;j>=0&&remaining;j--)if(goals[j].side===i){
    const remove=Math.min(remaining,goals[j].count)
    remaining-=remove
    goals[j]={...goals[j],count:goals[j].count-remove}
    if(!goals[j].count)goals.splice(j,1)
   }
  }
 }
 if(b.action==='live'){
  Object.assign(m,{line,goals,version:(m.version||0)+1})
  return
 }
 const winner=m.ids[line[0]>line[1]?0:1]
 const scores=m.ids.map(id=>{
  const before=d.players[id].points
  if(before==null)return [null,null]
  const delta=b.values?.[id]
  check(Number.isSafeInteger(delta)&&Number.isSafeInteger(before+delta),'Enter signed whole RP for each ranked player.')
  return [before,Math.max(0,before+delta)]
 })
 m.ids.forEach((id,i)=>{
  const p=d.players[id]
  p.games++
  if(id===winner)p.wins++
  p.points=scores[i][1]
 })
 d.active.splice(d.active.indexOf(m),1)
 d.history.unshift({...info,line,goals,winner,mod,closed:b.action==='record'?m.time:now,scores})
}
export function change(d,b,id,games){
 const me=d.players[id],p=typeof b.id==='string'&&/^\d+$/.test(b.id)?d.players[b.id]:null
 if(b.action==='color'){
  check(/^#[a-f0-9]{6}$/i.test(b.color)&&typeof b.color==='string')
  me.color=b.color
  return
 }
 if(b.action==='alias'){
  const name=String(b.alias??'').trim()
  check(!name||/^[A-Za-z0-9_]{3,20}$/.test(name),'Use 3–20 letters, digits or underscores.')
  check(!name||!Object.values(d.players).some(x=>x.id!==id&&[x.name,x.alias].some(n=>n?.toLowerCase()===name.toLowerCase())),'Name already taken.')
  me.alias=name
  return
 }
 if(b.action==='request'){
  check(access(me)!=='approved'&&typeof b.reason==='string'&&b.reason.length<=500)
  Object.assign(me,{access:'pending',reason:b.reason.trim(),requested:Date.now()})
  return
 }
 check(mods.includes(id),'Moderators only')
 switch(b.action){
 case 'approve':case 'decline':case 'ban':
  check(p&&!p.banned&&!mods.includes(p.id),'Invalid account')
  if(b.action==='ban'){
   check(!current(d,p.id),'Finish or void the active match first.')
   p.banned=true
  }else{
   check(access(p)==='pending','Request already handled')
   p.access=b.action==='approve'?'approved':'declined'
  }
  p.decidedBy=id
  return
 case 'adjust':{
  check(p&&!p.banned&&!current(d,p.id)&&p.points===b.before,'Refresh or finish this player’s match first.')
  check(Number.isSafeInteger(b.points)&&b.points>=0)
  d.history.unshift({ids:[p.id],mod:id,closed:Date.now(),scores:[[p.points,b.points]],winner:'adjust',name:'Rank adjustment'})
  p.points=b.points
  return
 }
 case 'create':case 'record':{
  check(Array.isArray(b.ids)&&typeof b.name==='string'&&b.name.trim()&&b.name.length<=100)
  const past=b.action==='record'
  const m=start(d,b.ids,past?[{name:b.name,link:''}]:games,b.name,true,past)
  if(past){
   check(Number.isSafeInteger(b.time)&&b.time>0&&b.time<=Date.now(),'Choose a past date and time.')
   m.time=m.reveal=b.time
   update(d,{...b,version:0},id,m)
  }
  return
 }
 case 'chance':case 'possession':case 'visibility':return changeStats(d.active.find(x=>x.id===b.match),b)
 case 'pause':case 'break':case 'return':case 'setTime':case 'warn':case 'spectrum':case 'check':case 'decision':
  return control(d.active.find(x=>x.id===b.match),b)
 case 'timer':case 'setup':case 'palette':{
  const m=d.active.find(x=>x.id===b.match)
  check(m,'Select a current match')
  check((m.version||0)===b.version,'Match updated. Refresh and retry.')
  if(b.action==='timer'){
   check(!m.started&&!m.breaking,'The timer is already running.')
   m.started=Date.now()
  }else if(b.action==='setup'){
   check(Number.isInteger(b.skin)&&b.skin>=1&&b.skin<=18&&m.ids.includes(b.home)&&m.ids.includes(b.away)&&b.home!==b.away,'Choose a template, home player and away player.')
   m.layout={skin:b.skin,home:b.home,colors:m.layout?.colors||{}}
  }else{
   check(m.layout,'Set up a scoreboard first.')
   m.layout.colors={}
   if(!b.reset)for(const pid of m.ids){
    const c=b.colors?.[pid]
    check(typeof c==='string'&&/^#[a-f0-9]{6}$/i.test(c))
    m.layout.colors[pid]=c
   }
  }
  m.version=(m.version||0)+1
  return
 }
 case 'void':case 'live':case 'finish':
  return update(d,b,id,d.active.find(x=>x.id===b.match))
 default:check(false,'Refresh to load the latest version.')
 }
}

export const standings=people=>people.filter(p=>!p.banned&&p.points!=null).sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name)).slice(0,25).map(p=>p.id)


export function elapsed(m,now=Date.now()){
 return (m.elapsed||0)+(m.started?Math.max(0,(m.closed||now)-m.started):0)
}
function control(m,b){
 check(m,'Match unavailable')
 check(m.version===b.version,'Match changed. Refresh first.')
 const now=Date.now()
 const freeze=()=>{m.elapsed=elapsed(m,now);m.started=0}
 const flash=(kind,ms,side)=>m.flash={kind,side,stamp:now,until:now+ms}
 if(m.breaking)check(b.action==='return','Resume match first.')
 if(m.checking)check(b.action==='decision','Decide BUG or POINT first.')
 switch(b.action){
  case 'pause':check(m.started);freeze();break
  case 'setTime':
   check(Number.isSafeInteger(b.seconds)&&b.seconds>=0&&Number.isSafeInteger(b.seconds*1000))
   m.elapsed=b.seconds*1000
   if(m.started)m.started=now
   break
  case 'break':freeze();m.breaking=true;delete m.flash;break
  case 'return':check(m.breaking);m.breaking=false;m.started=now;flash('returned',12000);break
  case 'check':m.checking=true;delete m.flash;break
  case 'decision':check(m.checking&&['bug','point'].includes(b.verdict));m.checking=false;flash(b.verdict,5000);break
  case 'warn':case 'spectrum':
   check([0,1].includes(b.side))
   ;(m.warnings??=[]).push({kind:b.action,side:b.side,at:Math.floor(elapsed(m,now)/1000)})
   flash(b.action,6000,b.side)
   break
 }
 m.version++
}

export function metrics(c0,c1,pp0){
 const pp=[pp0,Math.round((100-pp0)*100)/100]
 const chances=[c0,c1],xp=chances.map((c,i)=>c*pp[i]/100)
 const share=(a,b)=>a+b===0?0.5:a/(a+b)
 const first=50*share(xp[0],xp[1])+25*share(c0,c1)+pp0/4
 return {chances,pp,xp,momentum:[first,100-first]}
}
function changeStats(m,b){
 check(m?.layout,'Create a scoreboard for an active match first.')
 check(m.version===b.version,'Match changed. Refresh before updating stats.')
 const stats=m.stats??={chances:[0,0],pp:50,show:{},samples:[]}
 if(b.action==='visibility'){
  check(['chances','pp','xp','momentum','graph','h2h','form'].includes(b.field)&&typeof b.show==='boolean')
  stats.show[b.field]=b.show
 }else{
  check(!m.breaking&&!m.checking,'Resume play before changing statistics.')
  check(b.side===0||b.side===1,'Choose a player.')
  if(b.action==='chance')stats.chances[b.side]++
  else{
   check(b.action==='possession'&&Number.isFinite(b.value)&&b.value>=0&&b.value<=100,'Enter 0–100 percent.')
   const next=Math.round((b.side?100-b.value:b.value)*100)/100
   if(next===stats.pp)return
   stats.pp=next
  }
  stats.samples.push([elapsed(m),...stats.chances,stats.pp])
 }
 m.version++
}

export function meetings(history,m){
 return history.filter(x=>x.id!==m.id && x.closed<=m.time && x.ids.length===2 &&
  x.ids.includes(x.winner) && m.ids.every(i=>x.ids.includes(i)))
 .sort((a,b)=>b.closed-a.closed)
 .map(x=>({id:x.id,name:x.name,closed:x.closed,winner:x.winner,
  line:x.line?m.ids.map(i=>x.line[x.ids.indexOf(i)]):null}))
}

export function formBefore(history,m){
 const prior=history.filter(x=>x.id!==m.id&&x.closed<=m.time&&x.ids.length===2&&x.ids.includes(x.winner)&&x.ids.some(id=>m.ids.includes(id))).sort((a,b)=>b.closed-a.closed)
 return m.ids.map(id=>prior.filter(x=>x.ids.includes(id)).slice(0,5).map(x=>x.winner===id?'W':'L'))
}
