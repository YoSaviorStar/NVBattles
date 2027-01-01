const $=s=>document.querySelector(s),screenEl=$('#screen'),page=location.pathname==='/'?'/ranked':location.pathname
const query=new URLSearchParams(location.search),obs=page==='/obs',staff=['/scorehall','/requests','/moderation'].includes(page)
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
let d,offset=0,busy=false,last='',limit=20,search='',tier='',spin='',animated='',initialized=false
const time=()=>Date.now()+offset
const clock=s=>[Math.floor(s/60),s%60].map(n=>String(n).padStart(2,'0')).join(':')
const date=n=>new Date(n).toLocaleString()
const icon=r=>'<img class="badge" alt="" src="'+d.icons[r.split(' ')[0]]+'">'
const user=id=>d.users[id]
const label=p=>esc(p.alias||p.name)+(p.mod?' <img class="verified" src="/verified.png" alt="Moderator">':'')
const profile=p=>'<a class="handle" href="/profile?id='+p.id+'">'+label(p)+'</a>'
const avatar=p=>'<div class="avatar">'+esc((p.alias||p.display||p.name||'?')[0])+(p.picture?'<img alt="" src="'+esc(p.picture)+'">':'')+'</div>'
document.addEventListener('error',e=>{if(e.target.matches?.('.avatar img'))e.target.remove()},true)
const at=n=>n==null?'Unranked':d.ranks[Math.min(d.ranks.length-1,Math.floor(n/100))]
const rp=n=>n-100*Math.min(d.ranks.length-1,Math.floor(n/100))
const points=n=>n==null?'Unranked':at(n)+' · '+rp(n)+' RP'
const signed=n=>(n>0?'+':'')+n+' RP'
function card(p,n=p.points){
 return '<div class="person">'+avatar(p)+profile(p)+'<div>'+icon(at(n))+points(n)+'</div></div>'
}
function options(lo=0,hi=24,sel=lo){
 return d.ranks.map((r,i)=>i<lo||i>hi?'':'<option value="'+i+'" '+(i===sel?'selected':'')+'>'+r+'</option>').join('')
}
function goals(m){
 return m.goals.length?'<div class="events">'+m.goals.map(g=>'<span>'+(g.at==null?'FT':clock(g.at))+' · '+label(user(m.ids[g.side]))+' +'+g.count+'</span>').join('')+'</div>':''
}
function duel(m,own=false){
 const i=own?m.ids.indexOf(d.me.id):m.layout?m.ids.indexOf(m.layout.home):0,j=1-i
 const side=k=>{
  const p=user(m.ids[k]),n=m.scores?m.scores[k][0]:p.points
  let extra=''
  if(m.scores){
   const [a,b]=m.scores[k]
   extra='<p class="'+(a>b?'loss':'mine')+'">'+(a==null?'Placement':signed(b-a)+' → '+points(b))+'</p>'
  }
  return '<div>'+(own?'<small>'+(k===i?'YOU':'OPPONENT')+'</small>':'')+card(p,n)+(m.winner===p.id?'<small>WINNER</small>':'')+extra+'</div>'
 }
 return '<div class="duel">'+side(i)+'<div><small>'+(m.closed?'FINAL':'LIVE')+'</small><h2>'+(m.line?m.line[i]+' – '+m.line[j]:'VS')+'</h2>'+clockTag(m)+'</div>'+side(j)+'</div>'
}
function obsLink(m){return '/obs?id='+encodeURIComponent(m.id)}
const broadcast=m=>!m.layout?(d.admin?'<a href="/scorehall">Set up scoreboard ↗</a>':''):(d.admin?'<a href="/scorehall?id='+m.id+'">Scorehall ↗</a> · ':'')+'<a target="_blank" rel="noopener" href="'+obsLink(m)+'">OBS scoreboard ↗</a> <button data-copy="'+esc(m.id)+'">Copy URL</button>'
function orderedMatch(m){
 const home=m.layout?.home||m.ids[0]
 return facts({...m,layout:m.layout||{home}},m.ids.map(user))
}
function result(m){
 const [a,b]=orderedMatch(m)
  const side=s=>{
  const delta=m.scores?.[s.k]
  return '<div><span>'+label(s.p)+'<small class="rowRP">'+esc(delta?points(delta[0])+(delta[0]!=null?' ('+signed(delta[1]-delta[0])+')':''):points(s.p.points))+'</small></span>'+avatar(s.p)+'</div>'
 }
 return '<a class="fixture" href="/matches?id='+encodeURIComponent(m.id)+'"><small>'+(m.closed?'FT':clockTag(m))+'</small>'+side(a)+'<strong>'+(m.line?m.line[a.k]+' – '+m.line[b.k]:'VS')+'</strong>'+side(b)+'<small>'+esc(m.name)+' · '+new Date(m.time).toLocaleDateString()+'</small></a>'
}
function matchView(id){
 const m=[...d.live,...d.played].find(x=>x.id===id)
 const back='<a href="/matches">‹ Matches</a>'
 if(!m)return back+'<article>Match unavailable.</article>'
 const pair=orderedMatch(m),[a,b]=pair
 const score=line=>line?line[a.k]+' – '+line[b.k]:'VS'
 const side=s=>{
  const delta=m.scores?.[s.k]
  const rank=delta?points(delta[0])+(delta[0]!=null?' ('+signed(delta[1]-delta[0])+')':''):points(s.p.points)
  return '<div>'+avatar(s.p)+profile(s.p)+'<small>'+esc(rank)+'</small></div>'
 }
 const events=[...m.goals,...(m.warnings||[])].sort((x,y)=>(x.at??Infinity)-(y.at??Infinity))
 const tally=[0,0]
 const timeline=events.map(e=>{
  const home=e.side===a.k
  if(e.count)tally[e.side]+=e.count
  const txt=e.count?'+'+e.count+' point'+(e.count===1?'':'s')+' · '+score(tally):e.kind==='warn'?'🟨 Warning':'🟥 Spectrum warning'
  const who='<div>'+label(home?a.p:b.p)+'<small>'+txt+'</small></div>'
  return '<div class="moment">'+(home?who:'<div></div>')+'<b>'+(e.at==null?'FT':clock(e.at))+'</b>'+(home?'':who)+'</div>'
 }).join('')
 const line=(key,title,suffix='')=>'<div class="compare"><b>'+a[key]+suffix+'</b>'+title+'<b>'+b[key]+suffix+'</b></div>'
 const stats=m.stats?'<div class="facts9">'+plot(m,pair)+'<div><h3>Top stats</h3>'+line('pp','Point Possession','%')+'<div class="posMeter">'+pair.map(s=>'<i data-tone="'+s.color+'" data-share="'+s.pp+'"></i>').join('')+'</div>'+line('xp','Expected points (xP)')+line('chances','Chances')+line('momentum','Momentum','%')+'</div></div>':'<article>No chance or possession data recorded.</article>'
 return '<div class="report"><article><div class="split">'+back+'<strong class="venue11">'+gameIcon(m)+esc(m.name)+'</strong><small>'+date(m.time)+'</small></div><div class="lineup">'+side(a)+'<div><strong>'+score(m.line)+'</strong><small>'+(m.closed?'Full time':m.breaking?'Short break':'Live')+'</small>'+clockTag(m)+'</div>'+side(b)+'</div><div class="split"><span><button data-report="facts" aria-pressed="'+!h2hOpen+'">Facts</button><button data-report="events">Events</button><button data-report="h2h" aria-pressed="'+h2hOpen+'">Head-to-Head</button></span><span>'+(!m.closed?broadcast(m):'')+'</span></div></article>'+(h2hOpen?rivalry(m,pair):'<div id="facts">'+formStrip(m,pair)+stats+'</div><article id="events"><h3>Events</h3>'+ (timeline||'No recorded events')+'<hr>'+(m.closed?'FT':'Live')+'　'+score(m.line)+'</article>')+'</div>'
}
function games(list){return list.map(result).join('')||'<article>No matches yet.</article>'}
function request(p){
 return '<article><h3>'+(p.access==='declined'?'Request declined':'Queue access requested')+'</h3>Only moderators see your explanation.<form data-action="request"><label>Why would you like to play? (optional)<textarea maxlength="500" name="reason">'+esc(p.reason)+'</textarea></label><button>'+(p.access==='declined'?'Request again':'Update request')+'</button></form></article>'
}
function formStrip(m,pair){
 return '<div class="form11"><small>PLAYER FORM　 /　 LATEST FIRST</small><div>'+pair.map(s=>{
  const results=m.form?.[s.k]||[]
  return '<div><strong>'+s.name+'</strong><div>'+Array.from({length:5},(_,i)=>'<b class="chip'+(results[i]||'')+'">'+(results[i]||'–')+'</b>').join('')+'</div></div>'
 }).join('')+'</div></div>'
}
function gameIcon(m){
 return '<img class="game11" alt="" src="/game-icon?key='+m.name.toLowerCase().replace(/[^a-z0-9]/g,'')+'">'
}
document.addEventListener('error',e=>{if(e.target.matches?.('.game11')&&!e.target.dataset.failed){e.target.dataset.failed='1';e.target.src='/logo.png'}},true)
function arena(m){
 const i=m.ids.indexOf(d.me.id),j=1-i
 const player=k=>'<div class="fighter">'+(k===i?'<small>YOU</small>':'<small>OPPONENT</small>')+card(user(m.ids[k]))+'</div>'
 const ready=!!m.link
 return '<section class="arena11 versus"><small>◆　 NV RANKED　 /　 '+(ready?'ARENA SELECTED':'MATCH FOUND')+'　◆</small><div class="faces">'+player(i)+'<div class="vs11">'+(ready?gameIcon(m):'<b>VS</b>')+'</div>'+player(j)+'</div><h1 id="game">'+esc(m.name)+'</h1>'+(ready?'<div class="live11">'+m.line[i]+'　–　'+m.line[j]+'　'+clockTag(m)+'</div><a class="cta" target="_blank" rel="noopener" href="'+esc(m.link)+'">Join private server ↗</a>':'<div class="roll11"></div><p>Drawing your arena…</p>')+'</section>'+goals(m)
}

function play(){
 const p=d.me,m=d.match
 if(m)return arena(m)
 const n=Math.min(p?.games||0,5),rank=p?.rank||'Unranked'
 let button=!p?'<a class="cta" href="/login">Link Roblox ↗</a>':p.review?'<h2>A moderator is reviewing your rank</h2><p>A moderator will assign your starting rank.</p>':p.access!=='approved'?'<p>Moderator approval required to queue.</p>':d.queued?'<button class="cta" data-action="leave">Cancel queue</button><p>Searching for a rival…</p>':'<button class="cta" data-action="join" '+(!d.configured?'disabled':'')+'>Queue　↗</button>'
 return '<section class="arena11 '+(d.queued?'search11':'')+'"><small>◆　 NV RANKED　 /　 1 VS 1 　◆</small><div class="crest11">'+icon(rank)+'</div><h1>'+rank+'</h1>'+(p?.points==null?'<div class="bars">'+Array.from({length:5},(_,i)=>'<b class="'+(i<n?'lit':'')+'"></b>').join('')+'</div><p>'+n+' / 5 placements completed</p>':'<p>'+p.rp+(rank==='Nightmare'?' RP · Unlimited':' / 100 RP')+'</p>')+button+'</section>'+
 (p&&p.access!=='approved'?request(p):'')+(p?'<h3>Recent matches</h3>'+games(d.played):'')
}
let range=0,rpMode='division'
function mailbox(){
 if(!d.me)return '<a href="/login">Sign in to open your mailbox</a>'
 return '<small>NV / NOTIFICATIONS</small><div class="split"><h2>Mailbox</h2><button data-action="readAll">Mark all as read</button></div>'+
 (d.mail.map(m=>'<article class="letter '+(m.read?'':'newmail')+'"><div class="split"><small>'+(m.read?'':'● ')+esc(m.topic)+'</small><time>'+date(m.stamp)+'</time></div><h3>'+esc(m.text)+'</h3><button data-action="readOne" data-id="'+m.id+'">Open ↗</button></article>').join('')||'<article>No notifications yet.</article>')
}
function progress(){
 const list=(d.trend||[]).filter(x=>!range||x.when>=time()-range*86400000)
 const choice=(x,name)=>'<option value="'+x+'" '+(range===x?'selected':'')+'>'+name+'</option>'
 return '<article id="progress"><div class="split"><h3>Rank & RP history</h3><select aria-label="Period" id="period">'+choice(0,'All time')+choice(7,'7 days')+choice(30,'30 days')+choice(90,'90 days')+'</select></div>'+
 (!list.length?'<p>No ranked results in this period.</p>':trendChart(list,true)+'<select id="rpMode" aria-label="Points view"><option value="division">Division RP</option><option value="total" '+(rpMode==='total'?'selected':'')+'>Total ladder points</option></select>'+trendChart(list,false))+'</article>'
}
function trendChart(list,rank){
 const vals=list.map(x=>rank?Math.min(24,Math.floor(x.points/100)):rpMode==='total'?x.points:rp(x.points))
 const [min,max]=vals.reduce(([a,b],v)=>[Math.min(a,v),Math.max(b,v)],[Infinity,-Infinity])
 const low=rank?Math.max(0,min-1):rpMode==='total'?Math.max(0,Math.floor(min/100)*100-100):0
 const high=rank?Math.min(24,max+1):Math.max(low+100,Math.ceil(max/100)*100)
 const start=list[0].when,end=list.at(-1).when
 const color=rank?'#ca91ff':'#ff79c7',id=rank?'rank':'rp'
 const y=v=>172-145*(v-low)/(high-low),x=i=>start===end?472:130+684*(list[i].when-start)/(end-start)
 const ticks=rank&&high-low<=7?Array.from({length:high-low+1},(_,i)=>low+i):[...new Set(Array.from({length:5},(_,i)=>Math.round(low+(high-low)*i/4)))]
 const grid=ticks.map(v=>'<text x="116" y="'+(y(v)+5)+'" text-anchor="end">'+(rank?d.ranks[v]:v)+'</text><path d="M130 '+y(v)+'H814" stroke="#31384b"/>').join('')
 const line=vals.map((v,i)=>i===0?'M'+x(i)+' '+y(v):rank?'H'+x(i)+'V'+y(v):'L'+x(i)+' '+y(v)).join(' ')
 const info=i=>esc(date(list[i].when)+' · '+list[i].label+' · '+points(list[i].points)+' · '+list[i].points+' total')
 const marks=vals.map((v,i)=>'<circle tabindex="0" role="img" aria-label="'+info(i)+'" data-tip="'+info(i)+'" cx="'+x(i)+'" cy="'+y(v)+'" r="5" fill="'+color+'" stroke="#141525"><title>'+info(i)+'</title></circle>').join('')
 const short=t=>new Date(t).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'2-digit'})
 return '<div class="trend"><small>'+(rank?'RANK':rpMode==='total'?'TOTAL LADDER POINTS':'DIVISION RP')+'</small><svg viewBox="0 0 840 208" role="group"><defs><linearGradient id="'+id+'Fill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="'+color+'" stop-opacity=".28"/><stop offset="1" stop-color="'+color+'" stop-opacity="0"/></linearGradient></defs>'+grid+'<path d="'+line+'V172H'+x(0)+'Z" fill="url(#'+id+'Fill)"/><path d="'+line+'" stroke="'+color+'" fill="none" stroke-width="3"/>'+marks+'<text x="130" y="200">'+short(start)+'</text>'+(end!==start?'<text x="814" y="200" text-anchor="end">'+short(end)+'</text>':'')+'</svg><output>'+info(vals.length-1)+'</output></div>'
}
for(const ev of ['focusin','pointerover','click'])document.addEventListener(ev,e=>{
 if(e.target.dataset?.tip)e.target.closest('.trend').querySelector('output').textContent=e.target.dataset.tip
})


function rivalry(m,pair,onAir=false){
 const rows=m.meetings||[], [a,b]=pair
 const wins=s=>rows.filter(r=>r.winner===s.p.id).length
 const title='<div class="rtitle">HEAD-TO-HEAD · '+rows.length+' PRIOR '+(rows.length===1?'MATCH':'MATCHES')+'</div>'
 const total='<div class="rscore"><span>'+a.name+'</span><b>'+wins(a)+' – '+wins(b)+'</b><span>'+b.name+'</span></div>'
 const score=r=>r.line?r.line[a.k]+' – '+r.line[b.k]:r.winner===a.p.id?'W – L':'L – W'
 const games=rows.map(r=>'<a href="/matches?id='+encodeURIComponent(r.id)+'"><span>'+esc(r.name)+'<small>'+date(r.closed)+'</small></span><b>'+score(r)+'</b><span>'+ (r.winner===a.p.id?a.name:b.name)+' won</span></a>').join('')
 if(!onAir)return '<article class="rivalry">'+title+total+'<small>Wins before this match</small>'+ (games||'<p>First meeting</p>')+'</article>'
 return '<div class="rivalry">'+title+total+(rows.length?'<div class="reel">'+rows.map(r=>'<div hidden>'+new Date(r.closed).toLocaleDateString()+'　'+esc(r.name)+'　<b>'+score(r)+'</b></div>').join('')+'</div>':'')+'</div>'
}
let h2hOpen=false
function board(){
 const list=d.board.slice(0,25).map(user)
 const crown='<svg width="54" height="38" viewBox="0 0 54 38" aria-hidden="true"><path fill="currentColor" d="M4 8l13 9L27 2l10 15 13-9-6 22H10zM10 33h34v3H10Z"/><path fill="#623721" d="M27 14l4 6-4 6-4-6Z"/></svg>'
 const top=list.slice(0,3).map((p,i)=>'<a class="pedal place'+i+'" href="/profile?id='+p.id+'">'+(i===0?crown:'')+'<div class="medal">'+avatar(p)+'<b>'+(i+1)+'</b></div><strong>'+label(p)+'</strong><div>'+icon(p.rank)+p.rank+'</div><em>'+p.rp+' RP</em></a>').join('')
 const rest=list.slice(3).map((p,i)=>'<a class="honor '+(p.id===d.me?.id?'mySpot':'')+'" href="/profile?id='+p.id+'"><b>'+String(i+4).padStart(2,'0')+'</b><span>'+avatar(p)+label(p)+'</span><span>'+icon(p.rank)+p.rank+'</span><strong>'+p.rp+' RP</strong></a>').join('')
 return tabs()+'<div class="royal"><div class="gala"><small>◆　 NV BATTLES　 /　 RANKED 　◆</small><h1>Hall of Champions</h1><div class="podium">'+(top||'Awaiting the first ranked player')+'</div></div>'+(rest?'<div class="honor"><small>#</small><small>PLAYER</small><small>RANK</small><small>RP</small></div>'+rest:'')+'</div>'
}
function profilePage(){
 const id=query.get('id')||d.me?.id,p=user(id)
 if(!p?.id)return 'Profile unavailable'
 return '<section>'+card(p)+friendBar(p)+'<p>Roblox · '+esc(p.display)+' (@'+esc(p.name)+')</p><h3>'+p.games+' matches · '+p.wins+' wins · '+(p.games?(100*p.wins/p.games).toFixed(1):'0')+'% win rate</h3>'+(p.review?'<p>Rank under review</p>':'')+'</section>'+
 progress()+(d.me?.id===id?custom(p)+'<form data-action="alias"><label>Site name <input name="alias" maxlength="20" value="'+esc(p.alias)+'" placeholder="'+esc(p.name)+'"></label><button>Save name</button><button type="button" data-action="reset">Use Roblox name</button></form>':'')+'<h2>Match history</h2>'+games(d.played.slice(0,limit))+more(d.played)
}
function more(a){return limit<a.length?'<button data-action="more">Show more</button>':''}
function filtered(){
 if(sessionsTab)return onlineList()
 const filter=m=>m.ids.some((id,i)=>{
  const p=user(id),r=m.scores?at(m.scores[i][0]):p.rank
  return (!tier||r===tier||r.split(' ')[0]===tier)&&[p.name,p.display,p.alias,id].some(n=>n.toLowerCase().includes(search.trim().toLowerCase()))
 })
 const live=d.live.filter(filter),played=d.played.filter(filter)
 return '<h2>Live matches · '+live.length+'</h2>'+games(live)+'<h2>Matches played · '+played.length+'</h2>'+games(played.slice(0,limit))+more(played)
}
function matches(){
 if(query.get('id'))return matchView(query.get('id'))
 const opts=[...new Set(['Unranked',...d.ranks.flatMap(r=>[r.split(' ')[0],r])])]
 return tabs()+'<div class="filters"><input type="search" id="search" placeholder="Search players" aria-label="Search players" value="'+esc(search)+'"><select id="tier" aria-label="Rank"><option value="">All ranks</option>'+opts.map(r=>'<option '+(tier===r?'selected':'')+'>'+r+'</option>').join('')+'</select></div><div id="list">'+filtered()+'</div>'
}
function accessPanel(){
 if(!d.admin)return 'Moderator sign-in required.'
 return '<small>MODERATION</small><h2>Queue requests</h2>'+(d.staff.filter(p=>p.access==='pending').map(p=>'<article>'+card(p)+'<p>@'+esc(p.name)+' · '+p.id+'</p><p>'+esc(p.reason||'No explanation provided')+'</p><button class="finish" data-action="approve" data-id="'+p.id+'">Approve</button><button data-action="decline" data-id="'+p.id+'">Decline</button></article>').join('')||'No pending requests.')
}
function editor(m){
 return '<article><div class="split"><small>'+esc(m.name)+'</small>'+(m.link?'<a target="_blank" rel="noopener" href="'+esc(m.link)+'">Private server ↗</a>':'')+'</div>'+duel(m)+goals(m)+(m.breaking?'<small>On break</small>':m.started?'<small>Clock running</small>':'<button class="finish" data-action="timer" data-id="'+m.id+'">Start timer</button>')+
 '<form data-action="score" data-id="'+m.id+'"><div class="grid">'+(m.layout?[m.layout.home,m.ids.find(id=>id!==m.layout.home)]:m.ids).map(id=>{
  const i=m.ids.indexOf(id),p=user(id)
  return '<div>'+(m.layout?(m.layout.home===id?'HOME · ':'AWAY · '):'')+label(p)+'<label>Score <input name="s'+i+'" type="number" min="0" max="9999" required value="'+m.line[i]+'"></label><button type="button" data-action="point" data-side="'+i+'">+1 point</button>'+(p.points==null?'Placement '+(p.games+1)+'/5':'<label>RP change <input name="r'+i+'" placeholder="+25 or -15" required pattern="[+\\-]?[0-9]+"></label>')+'</div>'
 }).join('')+'</div><label>Goal time <input name="at" placeholder="Auto · mm:ss"></label><p>+1 saves immediately. Leave time empty for the match clock. RP applies only when you finish.</p><button value="live" formnovalidate>Save score</button><button class="finish" value="finish">Finish match</button><button type="button" data-action="void">Void</button></form>'+broadcast(m)+'</article>'
}
function staffPage(skip){
 if(!d.admin)return 'Moderator sign-in required.'
 const free=d.staff.filter(p=>p.access==='approved'&&!p.review&&!d.live.some(m=>m.ids.includes(p.id)))
 const opts=list=>'<option value="">Select player</option>'+list.map(p=>'<option value="'+p.id+'">'+esc(p.alias||p.name)+' · @'+esc(p.name)+' #'+p.id+'</option>').join('')
 const select=i=>'<label>Player '+(i+1)+' <select required name="p'+i+'">'+opts(free)+'</select></label>'
 const game='<label>Game <select name="name" required>'+d.pool.map(n=>'<option>'+esc(n)+'</option>').join('')+'</select></label>'

 return '<div id="reviews">'+reviews()+'</div><div class="split"><h2>Match desk</h2><a href="/moderation">Refresh ↻</a></div>'+
 (d.live.filter(x=>x.id!==skip).map(editor).join('')||'<article>No live matches.</article>')+
 ''+
 '<details><summary>Create a match</summary><form data-action="create">'+select(0)+select(1)+game+'<button>Start match</button></form></details>'+
 '<details><summary>Record a past result</summary><form data-action="record"><label>Game <input name="name" maxlength="100" required></label><label>Played at (local time) <input required type="datetime-local" name="date"></label>'+[0,1].map(i=>select(i)+'<label>Score <input name="s'+i+'" type="number" required min="0" max="9999"></label><label>RP change (ranked only) <input name="r'+i+'" type="number" required value="0"></label>').join('')+'<p>Changes apply to current totals. Earlier ratings are not recalculated.</p><button>Record result</button></form></details>'+
 '<details><summary>Player management</summary><select id="manage">'+opts(d.staff)+'</select><div id="managePanel"></div></details>'+
 '<template id="forms">'+d.staff.map(p=>'<div id="manage'+p.id+'">'+(p.access==='banned'?'Permanently banned':rankForm(p)+(p.mod?'':'<button class="loss" data-action="ban" data-id="'+p.id+'">Permanently ban</button>'))+'</div>').join('')+'</template>'
}
const skins=['Crown','Metro','Velocity','Blocks','Split','Mirror','Badge','Panorama','Peak','Track','Tower','Rush','Panels','Curve','Elderwood','Midnight Heist','Canopy Falls','Sunset Cove']
const hall=page==='/scorehall',sessionsTab=query.get('tab')==='sessions'
let chosen=0,picked='',home='',away=''
 const rankForm=p=>'<form data-action="adjust" data-id="'+p.id+'">'+card(p)+'<label>Rank <select name="tier">'+(options(0,24,Math.max(0,p.index)))+'</select></label><label>RP <input name="rp" type="number" min="0" required value="'+p.rp+'"></label><button>Assign rank</button></form>'
function clockTag(m){
 const base=m.elapsed||0
 const ms=base+(m.started?Math.max(0,(m.closed||time())-m.started):0)
 return '<span class="timecode" '+(m.started&&!m.closed?'data-clock="'+(m.started-base)+'"':'')+'>'+clock(Math.floor(ms/1000))+'</span>'
}
function eventControls(m,ids){
 const btn=(act,text,side='')=>'<button type="button" data-event="'+act+'" data-side="'+side+'" data-match="'+m.id+'">'+text+'</button>'
 if(m.breaking)return '<article>Short break in progress '+btn('return','Resume Match')+'<button data-end="'+m.id+'">End match</button></article>'
 if(m.checking)return '<article>BUG CHECK '+btn('bug','BUG')+btn('point','POINT')+'</article>'
 return '<div class="warnings">'+ids.map(id=>'<div>'+btn('warn','Warning',m.ids.indexOf(id))+btn('spectrum','Spectrum Warning',m.ids.indexOf(id))+'</div>').join('')+'</div><div class="console">'+(m.started?btn('pause','Pause timer'):'')+btn('setTime','Set time')+btn('break','Short Break')+btn('check','BUG CHECK')+'<button data-end="'+m.id+'">End match</button></div>'
}
function bulletin(m,players){
 const e=m.flash
 let msg='',icon='',kind='',until=0
 if(m.closed){
  until=m.closed+12000
  msg='MATCH ENDED · '+players.map((p,i)=>esc(p.display)+' '+m.line[i]).join(' / ')
 }else if(m.checking)msg='BUG CHECK'
 else if(m.breaking)msg='SHORT BREAK IN PROGRESS'
 else if(e&&e.until>time()){
  until=e.until;kind=e.kind
  const p=players[e.side],n=esc(p?.alias||p?.display)
  msg={bug:'DECISION: BUG!',point:'DECISION: POINT.',returned:'MATCH RESUMED',warn:'WARNING · '+n,spectrum:'SPECTRUM WARNING · '+n+' has gone up a spectrum'}[kind]
  if(['warn','spectrum'].includes(kind))icon='<img src="/'+kind+'.png" alt="">'
 }
 return msg?'<div class="flash '+kind+'" data-until="'+until+'">'+icon+'<strong>'+msg+'</strong></div>':''
}
function friendBar(p){
 if(!d.me||d.me.id===p.id||!d.social)return ''
 const act=(a,t)=>'<button data-action="'+a+'" data-id="'+p.id+'">'+t+'</button>'
 if(d.social.friends.includes(p.id))return '<a href="/chat?friend='+p.id+'">Message ↗</a>'+act('removeFriend','Remove friend')
 if(d.social.incoming.includes(p.id))return act('accept','Accept friend')+act('declineFriend','Decline')
 return d.social.outgoing.includes(p.id)?'<p>Friend request sent</p>':act('friend','Add friend')
}
let roomId=query.get('room')||''
function chatPage(){
 if(!d.me||!d.chat)return '<a href="/login">Sign in to chat</a>'
 const {rooms,items,people}=d.chat
 const friend=query.get('friend')
 if(friend&&!roomId){const dest=rooms.find(r=>!r.title&&r.ids.includes(friend));if(dest){location.replace('/chat?room='+dest.id);return ''}}
 const current=rooms.find(x=>x.id===roomId)
 const title=r=>r.title?esc(r.title):label(user(r.ids.find(i=>i!==d.me.id)))
 const incoming=d.social.incoming.filter(i=>user(i)).map(i=>'<div>'+profile(user(i))+friendBar(user(i))+'</div>').join('')
 const group='<details><summary>New group</summary><form data-action="group"><input name="title" maxlength="60" required placeholder="Group name">'+d.social.friends.filter(i=>user(i)).map(i=>'<label><input type="checkbox" name="members" value="'+i+'">'+label(user(i))+'</label>').join('')+'<button>Create group</button></form></details>'
 return '<h2>Chat</h2>'+incoming+'<div class="messenger"><aside>'+group+'<details><summary>Find players</summary>'+people.filter(i=>i!==d.me.id).map(i=>'<p>'+profile(user(i))+'</p>').join('')+'</details>'+rooms.map(r=>'<a class="room '+(r===current?'on':'')+'" href="/chat?room='+r.id+'">'+title(r)+'</a>').join('')+'</aside><article>'+(current?'<h3>'+title(current)+'</h3>'+(current.title?current.ids.map(i=>profile(user(i))).join(', ')+' <button data-action="leaveGroup">Leave group</button>':'')+'<div id="thread">'+thread(items)+'</div><form data-action="send"><textarea name="text" maxlength="1500" placeholder="Write a message"></textarea><input type="file" name="file" accept="image/png,image/webp,image/jpeg"><button class="finish">Send</button></form>':'Open a player profile to add a friend, or choose a conversation.')+'</article></div>'
}
function thread(items){
 return items.map(x=>'<div class="bubble '+(x.from===d.me.id?'mine':'')+'">'+profile(user(x.from))+' · '+date(x.stamp)+'<p>'+esc(x.text)+'</p>'+(x.image?'<img class="attachment" src="data:image/webp;base64,'+x.image+'">':'')+'</div>').join('')
}
function switcher(){
 return '<div class="switcher"><a href="/chat">Chat</a> <details><summary>Accounts · '+(d.accounts?.length||1)+'/10</summary>'+(d.accounts||[]).filter(a=>a.id!==d.me.id).map(a=>'<button data-action="switch" data-id="'+a.id+'">'+esc(a.name)+'</button>').join('')+((d.accounts?.length||1)<10?'<a href="/login">+ Add Roblox account</a>':'')+'</details></div>'
}
function reviews(){
 return d.staff.filter(p=>p.review&&p.access!=='banned').map(p=>'<article><small>PLACEMENT REVIEW REQUIRED</small><h3>'+profile(p)+'</h3><details><summary>Review matches</summary>'+games((d.reviewGames||[]).filter(m=>m.ids.includes(p.id)))+'</details>'+rankForm(p)+'</article>').join('')
}
async function reviewPoll(){
 if(!d?.admin||!staff||busy||!$('#reviews'))return
 try{
  const fresh=await (await fetch('/api?page=/moderation')).json()
  if(!fresh.staff)return
  const keys=x=>x.filter(p=>p.review&&p.access!=='banned').map(p=>p.id).join(',')
  if(keys(fresh.staff)!==keys(d.staff)){
   d.staff=fresh.staff;Object.assign(d.users,fresh.users);d.reviewGames=fresh.reviewGames
   $('#reviews').innerHTML=reviews()
  }
 }catch{}
}
setInterval(reviewPoll,2000)
function detail(forest){
 if(forest){
  const fronds=Array.from({length:28},(_,i)=>{
   const x=(i%14)*24+6,y=192-(i*11%21)
   return '<g transform="translate('+(i<14?x:900-x)+' '+y+') rotate('+(i%2?34:-32)+')"><path d="M0 10Q-20-23 1-41Q18-14 0 10" fill="'+['#155342','#337658','#607f37','#143e31'][i%4]+'"/><path d="M0 4L1-34M0-12L-7-22M0-18L7-28" stroke="#90b451" opacity=".65" fill="none"/></g>'
  }).join('')
  return fronds+[65,94,764,817,851].map((x,i)=>'<g transform="translate('+x+' '+(168+i%3*5)+') scale('+(i%2?.65:1)+')"><path fill="#f1db95" d="M-5 10Q-3-7-9-13H9Q2 1 5 10Z"/><path d="M-18-9Q-17-23 0-25Q16-25 19-9Q0-5-18-9" fill="#c94b22" stroke="#f59145"/><circle cx="-6" cy="-17" r="2" fill="#ffdb9c"/><circle cx="7" cy="-14" r="2.7" fill="#ffdb9c"/></g>').join('')+
  '<path d="M190 24q6-5 12 1q7-8 13-5M245 17q5-4 9 1q6-6 10-4M682 28q6-7 12 0q7-7 12-4" stroke="#142f28" stroke-width="2.8" fill="none"/><path d="M0 4Q80 13 113 27L140 45M90 18L172 6M900 4Q831 13 802 35L765 49M817 26L755 7" stroke="#0c3025" stroke-width="6" fill="none"/>'
 }
 const cash=Array.from({length:6},(_,i)=>'<g transform="translate('+(i<3?30+i*63:709+(i-3)*64)+' 133) rotate('+(i%2?5:-4)+')"><rect width="57" height="23" rx="3" fill="#21584d" stroke="#97d7a4" stroke-width="2"/><rect x="4" y="3" width="49" height="16" stroke="#70cb9f" fill="none"/><circle cx="28" cy="11" r="8" fill="#59b387"/><path d="M23 0h11v23H23Z" fill="#e4cb85"/></g>').join('')
 return cash+'<g font-family="monospace" font-size="12" font-weight="bold" letter-spacing="2" fill="#ffc676"><text x="243" y="150">NV • VAULT</text><text x="577" y="150">SECTOR 07</text></g><g class="beacon" fill="#fd4855"><circle cx="41" cy="44" r="6"/><circle cx="853" cy="44" r="6"/></g>'
}

function landscape(skin){
 const wood=skin===15,jungle=skin===17
 const rep=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
 const group=(x,y,k,shape,turn=0,flip=1)=>'<g transform="translate('+x+' '+y+') rotate('+turn+') scale('+k*flip+' '+k+')">'+shape+'</g>'
 const path=(p,c,s='none',w=1)=>'<path d="'+p+'" fill="'+c+'" stroke="'+s+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"/>'
 const dot=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'
 const line=(p,c,w)=>path(p,'none',c,w)
 const grad=(name,colors)=>'<linearGradient id="'+name+skin+'" x1="0%" y1="0%" x2="0%" y2="100%">'+colors.map((c,i)=>'<stop offset="'+100*i/(colors.length-1)+'%" stop-color="'+c+'"/>').join('')+'</linearGradient>'
 const paint=name=>'url(#'+name+skin+')'
 const sky=wood?['#091738','#274079','#409d90','#081f29']:jungle?['#063f51','#10b8ac','#ffdb71','#004042']:['#587bc4','#fb8491','#ffd58e','#fdaf6a']
 let out='<defs>'+grad('sky',sky)+grad('wave',['#126389','#2dd4d6','#e2ffff'])+grad('sun',['#fff5b0','#ff9544'])+grad('stone',['#a87430','#ffdf94','#875224'])+'</defs><rect width="960" height="270" fill="'+paint('sky')+'"/>'
 const glint=path('M0-7L1-1L5 0L1 1L0 7L-1 1L-5 0L-1-1Z','#fff2ab')
 const bird=line('M-16 0Q-5-3 0 5Q5-3 16 0','#372442',2.6)
 const leaf=(c,v)=>path('M0 0Q-12-52 75-76L74-51 64-43 72-44Q66-19 42-9L20-10 33-5Q15 1 0 0',c)+line('M0 0Q18-30 70-70M22-26L45-25M33-36L34-50M44-46L61-46',v,2)
 const bloom=(c,s)=>rep(5,i=>group(0,0,1,path('M0 0C-34-18-14-42 0-33C17-42 29-19 0 0',c)+line('M0-2L0-21M0-2L-7-19M0-2L7-19',s,2),i*72))+dot(0,0,8,'#ffb32f')+line('M0 0Q10-13 22-13','#ffe984',3)+dot(22,-13,4,'#ffed91')
 const palm=path('M0 0Q30-82-9-147Q20-78-14 0','#532941')+rep(7,i=>group(-4,-140,1,path('M0 0Q35-66 116-9L95-14 91-25 89-15 76-16 64-31 70-15 55-17 42-27 46-15Q20-13 0 0','#183848'),i*50-15))+dot(2,-137,7,'#ad4e3b')
 if(wood){
  out+=rep(58,i=>dot(i*67%960,i*41%99,0.6+i%3*.45,'#def4ff'))+dot(480,60,54,'#dbfff51f')+dot(480,60,44,'#cffffb3d')+dot(480,60,36,'#ffedb9')+dot(497,48,32,'#315470')
  out+=path('M0 114L123 47L178 72L272 20L381 100L565 86L687 18L745 63L825 26L960 116V270H0','#183855')
  out+=rep(48,i=>group(i*21,147,.42+(i*19%65)/100,path('M0-105L-26-52L-13-57L-32-26L-18-29L-42 0H42L18-29L32-26L13-57L26-52Z',i%2?'#0c3544':'#11504f')))
  out+=path('M0 139Q306 97 529 153T960 130V270H0','#0b252b')
  const trunk=path('M-16 268Q51 158 24 97Q9 30-7 0H157L81 18L181 34L260 5L211 42L113 50Q47 27 66 90Q78 142 44 185L122 233L57 219L98 270','#091c27')+line('M6 240Q45 143 37 86Q30 42 17 20M29 253Q54 181 53 131M57 44L119 39L167 43','#255448',4)+rep(7,i=>group(97+i*23,36,1,line('M0 0q-9 24 0 '+(21+i*17%44),'#658862',2)+group(0,20+i*17%44,.19,leaf('#557c50','#a9b961'),120)))
  const antler=line('M0 5Q24-12 30-39L23-54M28-28L45-40L47-57M11-7L7-31M40-37L58-35M26-46L33-62','#f0c478',4)
  const lantern=line('M0-45V0','#ffcb6e',2)+dot(0,14,24,'#ffb44425')+path('M0-5L11 6L6 26L0 32L-6 26L-11 6Z','#623f21','#ffcd63',2)+path('M0 1L7 7L0 26L-7 7Z','#fff69c')
  for(const flip of [1,-1]){
   const x=flip===1?0:960
   out+=group(x,0,1,trunk+group(311,48,.85,lantern)+group(199,36,.65,lantern)+group(239,219,1,line('M-160 7Q-30-10 107 0L152-23','#c3974d',3)+rep(9,i=>group(-124+i*29,2,.48,glint,i*10))),0,flip)
   out+=group(480,123,1,antler,0,flip)
   out+=rep(10,i=>group(x+flip*(i*31+12),274,.55+(i%3)*.18,leaf(i%2?'#13625b':'#287661','#67a27d'),i%2?-26:28,flip))
   out+=rep(5,i=>group(x+flip*(48+i*57),253,1+i%3*.28,line('M0 0Q4-11 0-22','#e5dcaa',5)+path('M-14-19Q-1-47 15-19Q0-14-14-19','#58cfe3','#c5ffff',1.8)+dot(1,-23,3,'#fff'),0,flip))
  }
  out+=rep(17,i=>'<g class="wisp">'+group(i*113%930+12,32+i*43%215,.55+i%4*.19,glint)+'</g>')
 }else if(jungle){
  out+=dot(480,52,48,'#ffec803d')+dot(480,52,35,paint('sun'))+path('M0 105L80 50L185 68L319 24L404 67L495 92L640 21L805 97L960 31V270H0','#186f6d')
  out+=path('M0 38L225 88L351 45L404 67H555L635 35L719 90L960 32V270H0','#164344')
  out+=path('M406 64Q434 70 550 64L591 256H356Z',paint('wave'))+'<g class="waterfall">'+rep(15,i=>line('M'+(411+i*9)+' 66l'+(i-7)*4+' 180','#c5ffff93',i%3+1))+'</g>'
  out+=path('M0 184Q250 200 444 185T960 178V270H0','#06878a')+rep(18,i=>line('M'+(i*87%883)+' '+(182+i*21%81)+'h'+(20+i*7%80),'#b2f3de83',2))
  const toucan=path('M0 0Q-19-51 14-50Q38-50 30-8L42 4L-4 4Z','#111c39')+path('M13-43Q34-45 26-9Q6-19 13-43','#fffac5')+path('M12-45Q-38-63-55-27Q-42-34 10-29Z','#ffb332')+path('M-33-46Q-51-42-55-27L-34-33Z','#f84d48')+dot(17,-39,6,'#38d4cb')+dot(17,-39,3,'#091729')
  for(const f of [1,-1]){
   const x=f===1?0:960
   out+=group(x,0,1,group(118,164,.84,palm)+group(230,107,.53,palm)+line('M0 20Q144 117 301 62','#542c31',8)+group(281,64,1,toucan,0,-1),0,f)
   out+=rep(11,i=>group(x+f*(i*33),261,.8+i%4*.23,leaf(['#005344','#24a269','#138469'][i%3],'#97db65'),i%2?-54:22,f))
   out+=rep(4,i=>group(x+f*(34+i*83),220+i%2*20,1-i*.11,bloom(i%2?'#ff8b38':'#fa2961','#ffbe82'),i*34))
   out+=rep(5,i=>group(x+f*(i*47+5),0,.77,leaf('#075642','#3daf65'),74+i*12,f))
  }
  out+='<g class="parrots">'+group(367,33,.8,bird)+group(396,24,.7,bird)+group(579,25,.86,bird)+'</g>'
 }else{
  out+=rep(6,i=>line('M'+(i*133+55)+' '+(21+i%3*13)+'h'+(86+i%4*11),'#fff2dc65',6))+dot(479,83,60,'#ffdf9844')+dot(479,83,44,'#fff4bf')
  out+=path('M0 101H960V270H0Z',paint('wave'))+path('M0 84Q49 87 85 61T188 103H0M709 105Q775 62 852 86T960 66V106Z','#53476b')
  out+=group(67,110,.78,palm)+group(844,106,.72,palm,0,-1)+group(903,103,.5,palm)
  out+='<g class="sailing">'+group(668,91,.83,path('M-32 0H34L19 12H-17Z','#60364c')+path('M-26-6L-5-54V-6Z','#ffebce')+path('M0-6V-62L30-6Z','#fa5e42')+line('M-2-63V0','#432a43',2))+'</g>'
  out+=rep(28,i=>line('M'+(i*173%912)+' '+(107+i*37%91)+'h'+(18+i*19%34),'#d0fffc95',2))
  out+=path('M0 182Q144 155 331 210T705 199T960 178V270H0Z','#f7c37a')+'<g class="surf">'+path('M0 178Q144 151 331 206T705 195T960 174V144H0Z','#2abccc66')+line('M0 178Q144 151 331 206T705 195T960 174','#fff7db',8)+'</g>'
  const umbrella=line('M0-52V12','#90483c',5)+path('M-59-43Q0-115 59-43Z','#ff5e43')+path('M-33-43Q-22-70 0-79Q22-70 33-43H13L0-79L-12-43Z','#fff8d3')
  out+=group(122,241,1,umbrella,-17)+group(207,249,.63,umbrella,12)
  out+=rep(5,i=>group(72+i*78,252-i%2*19,.7,path('M0-18L5-5L19-5L7 4L10 17L0 8L-11 15L-7 3L-18-5L-5-5Z','#f57b4b','#fff8d4',2),i*34))
  out+=rep(3,i=>group(764+i*42,246,.82,path('M0 0Q-30-45 0-103Q30-45 0 0',i%2?'#fbf2bf':'#df5270','#71465c',2)+line('M-11-43L12-58M-11-31L13-46','#27bac1',6),i*8+8))
  out+='<g class="gulls">'+group(259,33,.86,bird)+group(296,49,.73,bird)+group(343,37,1,bird)+'</g>'
 }
 return '<svg class="scenery" viewBox="0 0 960 270" preserveAspectRatio="none" aria-hidden="true">'+out+'</svg>'
}

function scenery(skin){
 if([15,17,18].includes(skin))return landscape(skin)
 if(skin<15)return ''
 const forest=skin===15
 const trees=Array.from({length:34},(_,i)=>{
  const x=i*27-10,h=30+(i*29)%65
  return '<g transform="translate('+x+' 113) scale('+(h/100)+')"><use href="#pine'+skin+'"/></g>'
 }).join('')
 const bolts=Array.from({length:16},(_,i)=>'<circle cx="'+(23+i*57)+'" cy="12" r="3" fill="#efe4b6"/><path d="M'+(21+i*57)+' 12h4" stroke="#432e22"/>').join('')
 const code=forest?'<defs><g id="pine15"><path fill="#092e2c" d="M0 -100L-22 -57H-13L-33 -23H-19L-42 0H42L20 -23H33L13 -57H22Z"/><path fill="#225944" d="M0 -100L-22 -57H-13L-33 -23H-19L-42 0H0Z"/></g></defs><circle cx="454" cy="39" r="30" fill="#fff1ba"/><path d="M0 85L150 12L246 68L352 27L456 75L613 10L725 69L882 8V114H0" fill="#498982"/><path d="M0 66L180 53L270 90L420 35L580 90L710 35L900 71V130H0" fill="#26675b"/>'+trees+'<path d="M18 127Q165 215 295 167T530 172T883 124" stroke="#89a343" stroke-width="5" fill="none"/>'+Array.from({length:24},(_,i)=>'<ellipse cx="'+(25+i*37)+'" cy="'+(151+Math.sin(i)*17)+'" rx="12" ry="5" fill="'+(i%2?'#91b548':'#37724d')+'" transform="rotate('+(i%2?34:-34)+' '+(25+i*37)+' 150)"/>').join('')+Array.from({length:21},(_,i)=>'<circle class="fly" cx="'+(15+i*43)+'" cy="'+(12+i*37%155)+'" r="2.6" fill="#fff689"/>').join(''):
 '<path fill="#1d2330" d="M0 5H900V177H0Z"/>'+bolts+'<path stroke="#eda831" stroke-width="6" stroke-dasharray="17 6" d="M0 24H900M0 165H900"/><path stroke="#788595" stroke-width="2" d="M12 30L80 96L12 152M888 30L820 96L888 152M25 35H875V145H25Z" fill="none"/><g class="laser" stroke="#ff244b" stroke-width="2"><path d="M8 32L891 151M8 151L892 32"/></g><g transform="translate(450 95)"><circle r="80" fill="#272f3a" stroke="#ae9163" stroke-width="8"/><circle r="66" fill="none" stroke="#c8d1d8" stroke-dasharray="2 7" stroke-width="9"/><g class="vault">'+Array.from({length:6},(_,i)=>'<path d="M0 0V-56" transform="rotate('+60*i+')" stroke="#e8bd6d" stroke-width="7"/>').join('')+'</g></g><path fill="#69eec8" stroke="#fff" d="M450 64L480 82L450 119L420 82Z"/><path stroke="#1b766f" fill="none" d="M420 82H480M450 64L438 82L450 119L462 82Z"/>'
 return '<svg class="scenery" viewBox="0 0 900 190" preserveAspectRatio="none">'+code+detail(forest)+'</svg>'
}

function tabs(){
 return '<div class="tabs"><a class="'+(page==='/matches'&&!sessionsTab?'on':'')+'" href="/matches">Matches</a><a class="'+(sessionsTab?'on':'')+'" href="/matches?tab=sessions">Player sessions</a><a class="'+(page==='/leaderboard'?'on':'')+'" href="/leaderboard">Top 25</a></div>'
}
function onlineList(){
 return '<h2>Player sessions</h2>'+ (d.online.filter(x=>{
 const p=user(x.id)
 return (!tier||p.rank===tier||p.rank.split(' ')[0]===tier)&&[p.name,p.alias,p.display,p.id].some(s=>s.toLowerCase().includes(search.toLowerCase()))
 }).map(x=>{const p=user(x.id);return '<article class="session">'+avatar(p)+profile(p)+'<span>'+icon(p.rank)+points(p.points)+'</span><small>'+x.status+'</small>'+clockTag({started:x.since})+'</article>'}).join('')||'<article>No active sessions found.</article>')
}
function custom(p){
 return '<div class="grid"><form data-action="photo"><h3>Profile picture</h3><p>Choose an image. The center square is saved at 512 × 512.</p><input type="file" name="file" required accept="image/png,image/jpeg,image/webp"><button>Upload</button>'+(p.custom?'<button type="button" data-action="unphoto">Restore Roblox avatar</button>':'')+'</form><form data-action="color"><h3>Scoreboard color</h3><canvas width="176" height="176" class="wheel" aria-label="Color wheel"></canvas><label>RGB <input name="color" type="color" value="'+(p.color||'#ac40e6')+'"></label><button>Save color</button></form></div>'
}
async function photo(file,message){
 try{
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12000000)throw Error('Use a PNG, JPG or WebP under 12 MB.')
  const img=await createImageBitmap(file),size=Math.min(img.width,img.height)
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const ctx=canvas.getContext('2d',{alpha:false})
  ctx.fillStyle='#171423';ctx.fillRect(0,0,512,512)
  if(message){const scale=512/Math.max(img.width,img.height),w=img.width*scale,h=img.height*scale;ctx.drawImage(img,(512-w)/2,(512-h)/2,w,h)}else ctx.drawImage(img,(img.width-size)/2,(img.height-size)/2,size,size,0,0,512,512)
  img.close()
  let raw
  for(const q of [.9,.76,.58,.4]){
   raw=canvas.toDataURL('image/webp',q)
   if(raw.length<249900)break
  }
  if(!raw.startsWith('data:image/webp;'))throw Error('Try Chrome or Edge to upload WebP.')
  refresh({...message,action:message?'send':'photo',image:raw.split(',')[1]})
 }catch(e){$('#error').textContent=e.message}
}
function wheel(){
 const c=$('.wheel')
 if(!c)return
 const ctx=c.getContext('2d',{willReadFrequently:true})
 for(let i=0;i<360;i++){
  ctx.beginPath();ctx.moveTo(88,88);ctx.arc(88,88,88,i*Math.PI/180,(i+2)*Math.PI/180)
  ctx.fillStyle='hsl('+i+' 100% 50%)';ctx.fill()
 }
 const grad=ctx.createRadialGradient(88,88,0,88,88,88)
 grad.addColorStop(0,'white');grad.addColorStop(1,'transparent')
 ctx.fillStyle=grad;ctx.fillRect(0,0,176,176)
 c.onpointerdown=c.onpointermove=e=>{
  if(!e.buttons)return
  const pixel=ctx.getImageData(e.offsetX,e.offsetY,1,1).data
  if(pixel[3])c.closest('form').elements.color.value='#'+Array.from(pixel.slice(0,3),v=>v.toString(16).padStart(2,'0')).join('')
 }
}
const sideColor=(m,p,i)=>m.layout.colors?.[p.id]||p.color||(i?'#e82b89':'#682bce')
function graphic(m,players){
 const idx=m.ids.indexOf(m.layout.home)
 const side=(k,i)=>{
  const p=players[k],code=Array.from(p.display.trim().toUpperCase()).slice(0,3).join('')
  return '<div class="club '+(i?'away':'home')+'" data-color="'+sideColor(m,p,i)+'">'+avatar(p)+'<strong>'+esc(code)+'</strong><b>'+m.line[k]+'</b></div>'
 }
 return '<div class="scorebug skin'+m.layout.skin+'">'+scenery(m.layout.skin)+side(idx,0)+'<div class="emblem"><img src="/logo.png" alt="NV"></div>'+side(1-idx,1)+'<div class="bugtime">'+clockTag(m)+'</div></div>'
}
function paint(){
 statPaint()
 document.querySelectorAll('.club').forEach(el=>{
  const c=el.dataset.color
  el.style.setProperty('--club',c)
  const n=parseInt(c.slice(1),16)
  el.style.setProperty('--ink',((n>>16)*299+((n>>8)&255)*587+(n&255)*114)>147000?'#11121b':'white')
 })
}
const title=m=>m.ids.map(id=>esc(user(id).alias||user(id).name)).join(' vs ')+' · '+esc(m.name)
const previews=[{id:'a',display:'Nova',name:'Nova'},{id:'b',display:'Nino',name:'Nino'}]
function setup(){
 const match=d.live.find(m=>m.id===picked)
 const sample={ids:['a','b'],line:[2,1],closed:99000,started:1000}
 const menu=skins.map((n,i)=>'<button data-action="skin" data-skin="'+(i+1)+'" class="skinpick '+(chosen===i+1?'selected':'')+'"><div class="mini">'+graphic({...sample,layout:{home:'a',skin:i+1}},previews)+'</div><span>'+String(i+1).padStart(2,'0')+' / '+n+'</span></button>').join('')
 const opts=match?.ids.map(id=>'<option value="'+id+'">'+esc(user(id).alias||user(id).name)+'</option>').join('')
 return '<small>NV BROADCAST</small><h2>Scoreboards</h2>'+d.live.filter(m=>m.layout).map(m=>'<article class="split">'+title(m)+'<a href="/scorehall?id='+m.id+'">Open Scorehall ↗</a></article>').join('')+'<h3>1 · Choose a template</h3><div class="skinmenu">'+menu+'</div>'+
 (chosen?'<article id="choose"><h3>2 · Choose a live or newly paired match</h3><select id="pickMatch"><option value="">Select a match</option>'+d.live.map(m=>'<option value="'+m.id+'" '+(m===match?'selected':'')+'>'+title(m)+'</option>').join('')+'</select>'+(d.live.length?'':'<p>No current matches. Start a game in Moderation or refresh after a pair queues.</p>')+
 (match?'<form data-action="setup" data-id="'+match.id+'"><h3>3 · Assign sides</h3><label>Home <select name="home" required><option value="">Select home</option>'+opts+'</select></label><label>Away <select name="away" required><option value="">Select away</option>'+opts+'</select></label><button class="finish">Enter Scorehall</button></form>':'')+'</article>':'')
}
function metrics(c0,c1,pp0){
 const pp=[pp0,Math.round((100-pp0)*100)/100]
 const chances=[c0,c1],xp=chances.map((c,i)=>c*pp[i]/100)
 const share=(a,b)=>a+b===0?0.5:a/(a+b)
 const first=50*share(xp[0],xp[1])+25*share(c0,c1)+pp0/4
 return {chances,pp,xp,momentum:[first,100-first]}
}
const statNames={chances:'Chances',pp:'Point Possession',xp:'xP',momentum:'Momentum',graph:'Graph',h2h:'Head-to-Head',form:'Player form'}
const pct=n=>Number(n.toFixed(2))+'%'
const xpText=n=>(Math.round((n+1e-10)*100)/100).toFixed(2)
function facts(m,players){
 const stats=m.stats||{chances:[0,0],pp:50,show:{},samples:[]}
 const values=metrics(...stats.chances,stats.pp)
 const h=m.ids.indexOf(m.layout.home)
 return [h,1-h].map((k,i)=>{
  const p=players[k]
  return {p,k,name:esc(p.alias||p.name||p.display),color:sideColor(m,p,i),chances:values.chances[k],pp:values.pp[k],xp:xpText(values.xp[k]),momentum:Math.round((i?10000-Math.round(values.momentum[h]*100):values.momentum[h]*100))/100}
 })
}
function plot(m,pair,compact=false){
 const samples=m.stats?.samples||[]
 const [a,b]=pair
 const raw=[[0,0,0,50],...samples]
 const last=raw.at(-1)[0],ordered=last>0&&raw.every((x,i)=>!i||x[0]>=raw[i-1][0])
 const W=720,H=212,left=24,right=696,mid=103
 const coord=(t,i)=>left+(right-left)*(ordered?t/last:i/Math.max(1,raw.length-1))
 const data=raw.map(([t,c0,c1,pp],i)=>{
  const v=metrics(c0,c1,pp)
  const mm=v.momentum[a.k]
  return {x:coord(t,i),y:mid-(mm-50)*1.6,tip:clock(Math.floor(t/1000))+' · '+a.name+' '+mm.toFixed(2)+'% / '+b.name+' '+(100-mm).toFixed(2)+'%'}
 })
 const id=compact?'air':'desk'
 const path=data.map((v,i)=>(i?'L':'M')+v.x.toFixed(2)+' '+v.y.toFixed(2)).join('')
 const lineColor=i=>pair[i].color
 const ticks=Array.from({length:5},(_,i)=>{
  const x=left+(right-left)*i/4
  const label=ordered?clock(Math.round(i*last/4000)):''
  return '<path d="M'+x+' 16V182" stroke="#64718a" stroke-dasharray="3 5" opacity=".42"/><text x="'+x+'" y="204" text-anchor="'+(i===0?'start':i===4?'end':'middle')+'">'+label+'</text>'
 }).join('')
 const goals=(m.goals||[]).filter(g=>ordered&&g.at!=null&&g.at*1000<=last).map(g=>{
  const x=coord(g.at*1000,0),y=g.side===a.k?15:180
  return '<g><title>'+clock(g.at)+' · +'+g.count+'</title><path d="M'+x+' '+mid+'V'+y+'" stroke="#ffffff70" stroke-dasharray="2 3"/><circle cx="'+x+'" cy="'+y+'" r="7" stroke="white" fill="'+lineColor(g.side===a.k?0:1)+'"/><path stroke="white" stroke-width="2" d="M'+(x-3)+' '+y+'h6M'+x+' '+(y-3)+'v6"/></g>'
 }).join('')
 const colors=[a,b].map((x,i)=>'<linearGradient id="'+id+i+'" x1="0" x2="0" y1="'+(i?1:0)+'" y2="'+(1-i)+'"><stop stop-color="'+x.color+'" stop-opacity=".95"/><stop offset="1" stop-color="'+x.color+'" stop-opacity=".35"/></linearGradient><clipPath id="'+id+'cut'+i+'"><rect width="720" height="103" y="'+(i?mid:0)+'"/></clipPath>').join('')
 const curves=[0,1].map(i=>'<g clip-path="url(#'+id+'cut'+i+')"><path d="'+path+'V'+mid+'H24Z" fill="url(#'+id+i+')"/><path d="'+path+'" stroke="'+lineColor(i)+'" fill="none" stroke-width="3" stroke-linejoin="round"/></g>').join('')
 const markers=data.map((v,i)=>'<circle cx="'+v.x+'" cy="'+v.y+'" r="'+(i===data.length-1?5:3)+'" fill="#fff" opacity="'+(i===data.length-1?1:.52)+'" data-pulse="'+v.tip+'"><title>'+v.tip+'</title></circle>').join('')
 return '<div class="pulse"><div class="split"><strong>Match momentum</strong><small>'+(ordered?'MATCH TIME':'UPDATE ORDER')+'</small></div><div class="legend"><span><i data-tone="'+a.color+'"></i> ↑ '+a.name+' · '+a.momentum.toFixed(2)+'%</span><span>'+b.momentum.toFixed(2)+'% · '+b.name+' ↓ <i data-tone="'+b.color+'"></i></span></div><svg viewBox="0 0 '+W+' '+H+'" aria-label="Home momentum above 50 percent, away below"><defs>'+colors+'</defs>'+ticks+curves+'<path d="M24 103H696" stroke="#e9ebff" opacity=".65"/>'+goals+markers+(!ordered?'<text x="24" y="204">Start</text><text x="696" y="204" text-anchor="end">'+samples.length+' updates</text>':'')+(!samples.length?'<text x="360" y="88" text-anchor="middle">Balanced · waiting for the first update</text>':'')+'</svg>'+(!compact?'<output id="pulseTip">'+data.at(-1).tip+'</output>':'')+'</div>'
}
function airStats(m,players){
 const show=m.stats?.show||{}
 if(!Object.values(show).some(Boolean))return ''
 const sides=facts(m,players)
 const names=sides.map(s=>'<strong><i data-tone="'+s.color+'"></i> '+s.name+'</strong>')
 const fmt=(p,key)=>key==='pp'?pct(p.pp):key==='momentum'?p.momentum.toFixed(2)+'%':p[key]
 return '<div class="airStats">'+(Object.keys(show).some(k=>k!=='graph'&&k!=='h2h'&&k!=='form'&&show[k])?'<div class="airRow">'+names[0]+'<small>LIVE STATS</small>'+names[1]+'</div>':'')+
 ['chances','pp','xp','momentum'].filter(k=>show[k]).map(k=>'<div class="airRow"><b>'+fmt(sides[0],k)+'</b><span>'+statNames[k]+'</span><b>'+fmt(sides[1],k)+'</b></div>').join('')+(show.form?formStrip(m,sides):'')+(show.h2h?rivalry(m,sides,true):'')+(show.graph?plot(m,sides,true):'')+'</div>'
}
function statsDesk(m,players){
 const sides=facts(m,players)
 const [a,b]=sides
 const disabled=m.breaking||m.checking?'disabled':''
 const controls='<div class="show9"><small>OBS · Click to show, double-click to hide</small>'+Object.entries(statNames).map(([field,title])=>'<button type="button" aria-pressed="'+!!m.stats?.show?.[field]+'" data-air="'+field+'">'+(field==='graph'?'Match Momentum graph':title)+'</button>').join('')+'</div>'
 const cell=(s,i)=>'<div class="statSide"><div class="idline">'+avatar(s.p)+'<div><small>'+(i?'AWAY':'HOME')+'</small><strong>'+s.name+'</strong></div></div><div class="chanceLine"><span>Chances <b>'+s.chances+'</b></span><button type="button" data-chance="'+s.k+'" '+disabled+'>+1 Chance</button></div><label>Point Possession <span><input aria-label="'+(i?'Away':'Home')+' point possession" type="number" step="0.01" value="'+s.pp+'" min="0" max="100" data-pos="'+s.k+'" '+disabled+'>%</span></label><div class="xprow">Expected points <strong>'+s.xp+' xP</strong></div>'+controls+'</div>'
 return '<div class="statSides">'+cell(a,0)+cell(b,1)+'</div><div class="posMeter"><i data-tone="'+a.color+'" data-share="'+a.pp+'"></i><i data-tone="'+b.color+'" data-share="'+b.pp+'"></i></div>'+plot(m,sides)+'<details class="math"><summary>How these stats work</summary><p>xP = chances × possession ÷ 100. This index uses one point per opportunity and is not a calibrated prediction. Momentum combines xP share (50%), chance share (25%) and possession (25%). When a total is zero its share is split equally.</p></details>'
}
function statPaint(){
 document.querySelectorAll('[data-tone]').forEach(x=>{x.style.backgroundColor=x.dataset.tone;if(x.dataset.share)x.style.width=x.dataset.share+'%'})
}
let statQueue=Promise.resolve()
function commitStat(body){
 const id=query.get('id')
 statQueue=statQueue.then(async()=>{
  while(busy)await new Promise(r=>setTimeout(r,60))
  const m=d.live.find(x=>x.id===id)
  if(m)await refresh({...body,match:id,version:m.version})
 }).catch(e=>$('#error').textContent=e.message)
}
document.addEventListener('pointerover',e=>{if(e.target.dataset?.pulse&&$('#pulseTip'))$('#pulseTip').textContent=e.target.dataset.pulse})
function editPossession(input,send){
 if(!input.value||!input.checkValidity()){
  if(send)input.reportValidity()
  return
 }
 const k=Number(input.dataset.pos),n=Number(input.value)
 const other=document.querySelector('[data-pos="'+(1-k)+'"]')
 other.value=Math.round((100-n)*100)/100
 if(send)return commitStat({action:'possession',side:k,value:n})
 const m=d.live.find(x=>x.id===query.get('id'))
 const draft={...m,stats:{pp:k?100-n:n,chances:m.stats?.chances||[0,0]}}
 facts(draft,m.ids.map(user)).forEach((s,i)=>{
  document.querySelectorAll('.xprow strong')[i].textContent=s.xp+' xP'
  document.querySelectorAll('.posMeter i')[i].style.width=s.pp+'%'
 })
}


function scorehall(){
 if(!d.admin)return 'Moderator sign-in required.'
 const m=d.live.find(x=>x.id===query.get('id'))
 if(!m?.layout){
  const done=d.played?.find(x=>x.id===query.get('id'))
  if(done?.layout&&time()<done.closed+12000)return '<div id="closing"><div class="stage">'+graphic(done,done.ids.map(user))+'</div>'+bulletin(done,done.ids.map(user))+'</div>'
  return setup()
 }
 const ids=[m.layout.home,m.ids.find(id=>id!==m.layout.home)]
 const players=m.ids.map(user)
 return '<div class="shell9"><div class="split head9"><div><small>NV / SCOREHALL</small><h2>'+esc(m.name)+'</h2></div><div>'+broadcast(m)+' · <a href="/scorehall">Template & sides ↗</a></div></div><div class="desk9"><div class="control9"><div class="stage">'+graphic(m,m.ids.map(user))+'</div>'+bulletin(m,players)+
 '<div class="quick">'+ids.map(id=>'<button class="finish" data-action="quick" data-side="'+m.ids.indexOf(id)+'">+1 · '+label(user(id))+'</button>').join(m.started||m.breaking?clockTag(m):'<button data-id="'+m.id+'" data-action="timer">Start timer</button>')+'</div>'+eventControls(m,ids)+'<details><summary>Broadcast colors</summary>'+
 '<form class="split" data-action="palette" data-id="'+m.id+'">'+ids.map((id,i)=>'<label>'+(i?'Away':'Home')+' · '+label(user(id))+' <input type="color" name="'+id+'" value="'+sideColor(m,user(id),i)+'"></label>').join('')+'<button>Apply colors</button><button type="button" data-action="restore">Use player colors</button></form>'+
 '</details></div><div class="analysis9">'+statsDesk(m,players)+'</div></div><details class="air"><summary>OBS preview with selected statistics</summary>'+airStats(m,players)+'</details><details id="resultDesk"><summary>Score corrections, goal time & final RP</summary>'+editor(m)+'</details><details><summary>All moderator controls</summary>'+staffPage(m.id)+accessPanel()+'</details></div>'
}

function overlay(){
 const m=d.match
 const g=m.goals.at(-1),fresh=initialized&&g&&animated!==g.id&&time()-g.stamp<6000&&(!animated||g.stamp>=(overlay.latest||0))
 if(g)overlay.latest=Math.max(overlay.latest||0,g.stamp)
 animated=g?.id
 initialized=true
 return graphic(m,d.players)+(bulletin(m,d.players)||(fresh?'<div class="goal">GOAL! · '+esc(d.players[g.side].display)+'</div>':''))+airStats(m,d.players)
}
function tick(){
 document.querySelectorAll('.reel').forEach(el=>{
  const index=Math.floor(time()/5000)%el.children.length
  if(el.dataset.index!==String(index)){
   if(el.dataset.index)el.children[el.dataset.index].hidden=true
   el.children[index].hidden=false
   el.dataset.index=index
  }
 })
 if(hall&&$('#closing')&&!$('#closing .flash')){query.delete('id');chosen=0;picked='';render();return}
 if(obs&&d?.match?.closed&&time()>=d.match.closed+12000){screenEl.innerHTML='';return}
 document.querySelectorAll('[data-until]').forEach(x=>{if(+x.dataset.until&&time()>=+x.dataset.until)x.remove()})
 document.querySelectorAll('[data-clock]').forEach(e=>e.textContent=clock(Math.max(0,Math.floor((time()-Number(e.dataset.clock))/1000))))
 const el=$('#game'),m=d?.match
 if(!el||!m?.reveal||m.link)return
 const left=m.reveal-time()
 if(left>5000)el.textContent='Match found'
 else if(left>0)el.textContent=d.pool[Math.floor((5000-left)/110)%d.pool.length]||'Drawing…'
 else if(!busy&&spin!==m.id){spin=m.id;refresh()}
}
function render(){
 document.body.classList.toggle('wide9',hall&&!!query.get('id'))
 if(obs){screenEl.innerHTML=overlay();paint();tick();return}
 $('nav a[href="/scorehall"]').hidden=!d.admin
 const mail=$('nav a[href="/mailbox"]')
 mail.hidden=!d.me
 mail.textContent='Mailbox'+(d.unread?' ('+d.unread+')':'')
 const a=$('nav a[href="/moderation"]'),r=$('nav a[href="/requests"]')
 a.hidden=r.hidden=!d.admin
 r.textContent='Requests ('+d.requests+')'
 $('#account').innerHTML=(d.demo?'<a href="/login?other">Demo P2</a> ':'')+(d.me?profile(d.me)+' <button data-action="logout">Sign out</button>'+switcher():'<a href="/login">Link Roblox ↗</a>')
 if(page==='/matches'&&$('#list'))$('#list').innerHTML=filtered()
 else screenEl.innerHTML=({'/mailbox':mailbox,'/chat':chatPage,'/scorehall':scorehall,'/profile':profilePage,'/matches':matches,'/leaderboard':board,'/moderation':staffPage,'/requests':accessPanel}[page]||play)()
 paint();wheel();tick();if($('#thread'))$('#thread').scrollTop=$('#thread').scrollHeight
}
async function refresh(body){
 if(busy){if(body)setTimeout(()=>refresh(body),100);return}
 busy=true
 try{
  const args=new URLSearchParams({page,id:query.get('id')||''})
  if(sessionsTab)args.set('tab','sessions')
  if(page==='/chat'&&roomId)args.set('room',roomId)
  if(body&&d?.me)body.actor=d.me.id
  if(obs)args.set('obs',query.get('id')||'missing')
  const response=await fetch('/api?'+args,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
  const next=await response.json()
  if(next.error)throw Error(next.error)
  if(body?.action==='readOne'){
   const letter=d.mail.find(x=>x.id===body.id)
   if(letter)return location.assign(letter.url)
  }
  if(body?.action==='setup')return location.assign('/scorehall?id='+body.match)
  if(['logout','switch'].includes(body?.action))return location.assign('/ranked')
  $('#error').textContent=''
  offset=next.now-Date.now()
  delete next.now
  if(page==='/ranked'&&next.match?.reveal){
   const m=next.match,key='draw-'+m.id
   if(m.reveal>m.time&&!m.link&&!sessionStorage.getItem(key))sessionStorage.setItem(key,String(time()+6000))
   const end=Number(sessionStorage.getItem(key))
   if(end>time()){
    m.reveal=end
    m.name='Match found'
    delete m.link
   }
  }
  if(body?.action==='leaveGroup')return location.assign('/chat')
  const hash=JSON.stringify(next)
  if(page==='/chat'&&!body&&d?.chat&&next.chat&&last!==hash&&$('#thread')&&JSON.stringify(d.chat.rooms)===JSON.stringify(next.chat.rooms)&&JSON.stringify(d.social)===JSON.stringify(next.social)){
   const box=$('#thread'),bottom=box.scrollHeight-box.scrollTop-box.clientHeight<60
   d=next;last=hash;box.innerHTML=thread(next.chat.items)
   if(bottom)box.scrollTop=box.scrollHeight
   return
  }
  if(page==='/chat'&&!body&&document.querySelector('form[data-action=send] textarea')?.value)return
  if(last===hash&&!body)return
  if(!body&&d&&page==='/profile'&&$('input[type=file]')?.files.length)return
  if(!body&&d&&!obs&&['/ranked','/profile'].includes(page)&&document.activeElement?.closest('form'))return
  const preserve=hall&&query.get('id')&&d&&next.live?.some(m=>m.id===query.get('id'))
  const saved=preserve?Array.from(document.querySelectorAll('.shell9 details'),x=>x.open):[]
  const drafts=preserve?Array.from(document.querySelectorAll('#resultDesk input'),x=>[x.name,x.value,x.defaultValue]):[]
  d=next
  render()
  if(preserve){
   document.querySelectorAll('.shell9 details').forEach((el,i)=>el.open=!!saved[i])
   for(const [name,value,old] of drafts){
    const el=document.querySelector('#resultDesk input[name="'+name+'"]')
    if(el&&value!==old&&(!name.startsWith('s')||old===el.defaultValue)&&name!=='at')el.value=value
   }
  }
  last=hash
  if(body&&staff&&!['chance','possession','visibility'].includes(body.action)){$('#notice').textContent='Saved';setTimeout(()=>$('#notice').textContent='',2500)}
 }catch(e){
  $('#error').textContent=e.message
  if(!d||e.message.includes('revoked')){screenEl.innerHTML='';$('#account').innerHTML='<button data-action="logout">Sign out</button>'}
 }finally{busy=false}
}
function scoreBody(f,action,side){
 const v=Object.fromEntries(new FormData(f)),m=d.live.find(x=>x.id===f.dataset.id)
 const ids=m?.ids||[v.p0,v.p1]
 const line=side==null?[+v.s0,+v.s1]:[...m.line]
 if(side!=null)line[side]++
 const values=Object.fromEntries(ids.map((id,i)=>[id,Number(v['r'+i]||0)]))
 const b={action,line,values,match:m?.id,version:m?.version}
 if(v.at){
  if(!/^[0-9]+:[0-5][0-9]$/.test(v.at))return alert('Use mm:ss, for example 02:35.')
  const [min,sec]=v.at.split(':').map(Number)
  b.at=min*60+sec
 }
 if(action==='record')Object.assign(b,{ids,time:new Date(v.date).getTime(),name:v.name})
 if(line[0]===line[1]&&action!=='live')return alert('Enter a winning score to finish, or void a tied match.')
 if(action!=='live'&&!confirm(ids.map((id,i)=>{const p=user(id);return (p.alias||p.name)+' · '+line[i]+' · '+(p.points==null?'Placement':signed(values[id]))}).join('\n')+'\nCommit final result?'))return
 refresh(b)
}
document.onsubmit=e=>{
 e.preventDefault()
 const f=e.target,v=Object.fromEntries(new FormData(f)),action=f.dataset.action,id=f.dataset.id
 if(action==='group')return refresh({action,title:v.title,members:new FormData(f).getAll('members')})
 if(action==='send'){
  const message={action,room:roomId,text:v.text}
  return v.file?.size?photo(v.file,message):refresh(message)
 }
 if(action==='photo')return photo(v.file)
 if(action==='setup'||action==='palette'){
  const m=d.live.find(x=>x.id===id)
  const colors=Object.fromEntries(m.ids.map(i=>[i,v[i]]))
  return refresh({action,match:id,version:m.version,skin:chosen,home:v.home,away:v.away,colors})
 }
 if(action==='score'||action==='record')return scoreBody(f,action==='record'?'record':e.submitter?.value==='finish'?'finish':'live')
 if(action==='adjust'){
  if(+v.tier<24&&+v.rp>=100)return alert('Use 0–99 RP outside Nightmare.')
  if(confirm('Assign '+d.ranks[v.tier]+' with '+v.rp+' RP to '+(user(id).alias||user(id).name)+'?'))refresh({action,id,before:user(id).points,points:100*v.tier+Number(v.rp)})
 }else if(action==='create')refresh({action,ids:[v.p0,v.p1],name:v.name})
 else refresh({action,...v})
}
const pendingAir=new Map()
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.hasAttribute('data-pos'))e.target.blur()})
document.onclick=async e=>{
 const t=e.target.closest('button')
 if(!t)return
 if(t.dataset.report){
  h2hOpen=t.dataset.report==='h2h'
  render()
  if(t.dataset.report==='events')$('#events').scrollIntoView()
  return
 }
 if(t.dataset.air){
  const field=t.dataset.air,twice=e.detail>=2||pendingAir.has(field)
  clearTimeout(pendingAir.get(field))
  pendingAir.delete(field)
  const send=show=>commitStat({action:'visibility',field,show})
  if(twice)return send(false)
  if(!e.detail)return send(t.getAttribute('aria-pressed')!=='true')
  pendingAir.set(field,setTimeout(()=>{pendingAir.delete(field);send(true)},350))
  return
 }
 if(t.dataset.chance!=null)return commitStat({action:'chance',side:Number(t.dataset.chance)})
 const {action,id,side,copy}=t.dataset
 if(action==='leaveGroup')return refresh({action,room:roomId})
 if(t.dataset.end){
  $('#resultDesk').open=true
  const form=document.querySelector('form[data-action=score]')
  for(const field of form.querySelectorAll('input[name^=r]'))if(!field.value)field.value='0'
  if(!form.reportValidity())return
  return scoreBody(form,'finish')
 }
 if(t.dataset.event){
  const m=d.live.find(x=>x.id===t.dataset.match)
  const type=t.dataset.event
  const body={action:type,match:m.id,version:m.version}
  if(type==='setTime'){
   const v=prompt('Set match time in minutes and seconds','00:00')
   if(!v)return
   if(!/^[0-9]+:[0-5][0-9]$/.test(v))return alert('Use mm:ss')
   const [min,sec]=v.split(':').map(Number)
   body.seconds=min*60+sec
  }
  if(['bug','point'].includes(type)){body.action='decision';body.verdict=type}
  if(type==='warn'||type==='spectrum')body.side=Number(side)
  return refresh(body)
 }
 if(copy){
  const url=location.origin+obsLink({id:copy})
  try{await navigator.clipboard.writeText(url);t.textContent='Copied'}catch{prompt('OBS Browser Source URL',url)}
 }
 if(!action)return
 if(action==='skin'){
  chosen=+t.dataset.skin;picked='';render();$('#choose').scrollIntoView({block:'center'});return
 }
 if(action==='unphoto')return refresh({action:'photo',image:''})
 if(action==='timer'||action==='restore'){
  const m=d.live.find(x=>x.id===(id||t.form?.dataset.id))
  return refresh({action:action==='timer'?'timer':'palette',match:m.id,version:m.version,reset:true})
 }
 if(action==='more'){limit+=20;render();return}
 if(action==='reset')return refresh({action:'alias',alias:''})
 if(action==='quick'&&d.live.find(m=>m.id===query.get('id'))?.breaking)return alert('Resume the match before scoring.')
 if(action==='quick')return scoreBody(document.querySelector('form[data-action="score"]'),'live',+side)
 if(action==='point')return scoreBody(t.form,'live',+side)
 if(action==='void'){
  const m=d.live.find(x=>x.id===t.form.dataset.id)
  if(confirm('Void this match without RP or placement credit?'))refresh({action,match:m.id,version:m.version})
  return
 }
 if(action==='ban'&&prompt('Permanently ban @'+user(id).name+'? Type their Roblox ID '+id+' to confirm.')!==id)return
 refresh({action,id})
}
document.oninput=e=>{
 if(e.target.dataset.pos!=null)return editPossession(e.target,false)
 if(e.target.id==='search'){search=e.target.value;limit=20;$('#list').innerHTML=filtered()}
}
document.onchange=e=>{
 if(e.target.dataset.pos!=null)return editPossession(e.target,true)
 if(e.target.dataset.show)return commitStat({action:'visibility',field:e.target.dataset.show,show:e.target.checked})
 if(e.target.id==='period'||e.target.id==='rpMode'){
  if(e.target.id==='period')range=Number(e.target.value)
  else rpMode=e.target.value
  $('#progress').outerHTML=progress()
  return
 }
 if(e.target.id==='pickMatch'){picked=e.target.value;render();$('#choose').scrollIntoView({block:'center'});return}
 if(e.target.id==='tier'){tier=e.target.value;limit=20;$('#list').innerHTML=filtered()}
 if(e.target.id==='manage')$('#managePanel').innerHTML=e.target.value?$('#forms').content.querySelector('#manage'+e.target.value).innerHTML:''
}
if(obs){document.documentElement.classList.add('obs');screenEl.innerHTML=''}
else $('nav a[href="'+page+'"]')?.classList.add('on')
refresh()
if(staff)setInterval(()=>{if(d?.admin)fetch('/api?presence=1').catch(()=>{})},25000)
setInterval(tick,60)
setInterval(()=>{if(!staff||!d?.admin||page==='/requests'||(hall&&!picked&&!query.get('id'))||(!hall&&!document.querySelector('details[open]')&&!document.querySelector('form[data-action=score],form[data-action=adjust]')))refresh()},obs?750:page==='/ranked'?1000:3500)

