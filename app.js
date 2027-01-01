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
function result(m){
 return '<article><div class="split"><small>'+esc(m.name)+'</small><span>'+date(m.closed||m.time)+'</span></div>'+duel(m)+goals(m)+(!m.closed?broadcast(m):'')+'</article>'
}
function games(list){return list.map(result).join('')||'<article>No matches yet.</article>'}
function request(p){
 return '<article><h3>'+(p.access==='declined'?'Request declined':'Queue access requested')+'</h3>Only moderators see your explanation.<form data-action="request"><label>Why would you like to play? (optional)<textarea maxlength="500" name="reason">'+esc(p.reason)+'</textarea></label><button>'+(p.access==='declined'?'Request again':'Update request')+'</button></form></article>'
}
function play(){
 const p=d.me,m=d.match
 if(m)return '<section><small>MATCH FOUND</small><h1 id="game">'+esc(m.name)+'</h1>'+duel(m,true)+(m.link?'<a class="cta" target="_blank" rel="noopener" href="'+esc(m.link)+'">Join private server ↗</a>':'<p>Preparing your server…</p>')+'</section>'+goals(m)
 const n=Math.min(p?.games||0,5),rank=p?.rank||'Unranked'
 let button=!p?'<a class="cta" href="/login">Link Roblox ↗</a>':p.review?'<h2>A moderator is reviewing your rank</h2><p>A moderator will assign your starting rank.</p>':p.access!=='approved'?'<p>Moderator approval required to queue.</p>':d.queued?'<button class="cta" data-action="leave">Cancel queue</button><p>Searching for a rival…</p>':'<button class="cta" data-action="join" '+(!d.configured?'disabled':'')+'>Queue</button>'
 return '<section><small>NV RANKED / 1 VS 1</small><h1>'+icon(rank)+rank+'</h1>'+(p?.points==null?'<div class="bars">'+Array.from({length:5},(_,i)=>'<b class="'+(i<n?'lit':'')+'"></b>').join('')+'</div><p>'+n+' / 5 placements completed</p>':'<p>'+p.rp+(rank==='Nightmare'?' RP · Unlimited':' / 100 RP')+'</p>')+button+'</section>'+
 (p&&p.access!=='approved'?request(p):'')+(p?'<h3>Recent matches</h3>'+games(d.played):'')
}
function board(){
 return tabs()+'<small>NV RANKED / TOP 25</small><h2>Leaderboard</h2><article><div class="row"><span>#</span><span>Player</span><span>Rank</span><span>RP</span></div>'+ (d.board.map((id,i)=>{const p=user(id);return '<div class="row '+(id===d.me?.id?'mine':'')+'"><strong>'+(i+1)+'</strong><span>'+profile(p)+'</span><span>'+icon(p.rank)+p.rank+'</span><strong>'+p.rp+'</strong></div>'}).join('')||'<p>No ranked players yet.</p>')+'</article>'
}
function profilePage(){
 const id=query.get('id')||d.me?.id,p=user(id)
 if(!p?.id)return 'Profile unavailable'
 return '<section>'+card(p)+friendBar(p)+'<p>Roblox · '+esc(p.display)+' (@'+esc(p.name)+')</p><h3>'+p.games+' matches · '+p.wins+' wins · '+(p.games?(100*p.wins/p.games).toFixed(1):'0')+'% win rate</h3>'+(p.review?'<p>Rank under review</p>':'')+'</section>'+
 (d.me?.id===id?custom(p)+'<form data-action="alias"><label>Site name <input name="alias" maxlength="20" value="'+esc(p.alias)+'" placeholder="'+esc(p.name)+'"></label><button>Save name</button><button type="button" data-action="reset">Use Roblox name</button></form>':'')+'<h2>Match history</h2>'+games(d.played.slice(0,limit))+more(d.played)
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
const skins=['Crown','Metro','Velocity','Blocks','Split','Mirror','Badge','Panorama','Peak','Track','Tower','Rush','Panels','Curve','Elderwood','Midnight Heist']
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

function scenery(skin){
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
function scorehall(){
 if(!d.admin)return 'Moderator sign-in required.'
 const m=d.live.find(x=>x.id===query.get('id'))
 if(!m?.layout){
  const done=d.played?.find(x=>x.id===query.get('id'))
  if(done?.layout&&time()<done.closed+12000)return '<div id="closing"><div class="stage">'+graphic(done,done.ids.map(user))+'</div>'+bulletin(done,done.ids.map(user))+'</div>'
  return setup()
 }
 const ids=[m.layout.home,m.ids.find(id=>id!==m.layout.home)]
 return '<div class="split"><h2>Scorehall</h2><a href="/scorehall">Change template or sides ↗</a></div><div class="stage">'+graphic(m,m.ids.map(user))+'</div>'+bulletin(m,m.ids.map(user))+
 '<div class="quick">'+ids.map(id=>'<button class="finish" data-action="quick" data-side="'+m.ids.indexOf(id)+'">+1 · '+label(user(id))+'</button>').join(m.started||m.breaking?clockTag(m):'<button data-id="'+m.id+'" data-action="timer">Start timer</button>')+'</div>'+eventControls(m,ids)+'<div class="split">'+broadcast(m)+'</div>'+
 '<form class="split" data-action="palette" data-id="'+m.id+'">'+ids.map((id,i)=>'<label>'+(i?'Away':'Home')+' · '+label(user(id))+' <input type="color" name="'+id+'" value="'+sideColor(m,user(id),i)+'"></label>').join('')+'<button>Apply colors</button><button type="button" data-action="restore">Use player colors</button></form>'+
 editor(m)+'<details><summary>All moderator controls</summary>'+staffPage(m.id)+accessPanel()+'</details>'
}

function overlay(){
 const m=d.match
 const g=m.goals.at(-1),fresh=initialized&&g&&animated!==g.id&&time()-g.stamp<6000&&(!animated||g.stamp>=(overlay.latest||0))
 if(g)overlay.latest=Math.max(overlay.latest||0,g.stamp)
 animated=g?.id
 initialized=true
 return graphic(m,d.players)+(bulletin(m,d.players)||(fresh?'<div class="goal">GOAL! · '+esc(d.players[g.side].display)+'</div>':''))
}
function tick(){
 if(hall&&$('#closing')&&!$('#closing .flash')){query.delete('id');chosen=0;picked='';render();return}
 if(obs&&d?.match?.closed&&time()>=d.match.closed+12000){screenEl.innerHTML='';return}
 document.querySelectorAll('[data-until]').forEach(x=>{if(+x.dataset.until&&time()>=+x.dataset.until)x.remove()})
 document.querySelectorAll('[data-clock]').forEach(e=>e.textContent=clock(Math.max(0,Math.floor((time()-Number(e.dataset.clock))/1000))))
 const el=$('#game'),m=d?.match
 if(!el||!m?.reveal||m.link)return
 const left=m.reveal-time()
 if(left>4000)el.textContent='Match found'
 else if(left>0)el.textContent=d.pool[Math.floor((4000-left)/110)%d.pool.length]||'Drawing…'
 else if(!busy&&spin!==m.id){spin=m.id;refresh()}
}
function render(){
 if(obs){screenEl.innerHTML=overlay();paint();tick();return}
 $('nav a[href="/scorehall"]').hidden=!d.admin
 const a=$('nav a[href="/moderation"]'),r=$('nav a[href="/requests"]')
 a.hidden=r.hidden=!d.admin
 r.textContent='Requests ('+d.requests+')'
 $('#account').innerHTML=(d.demo?'<a href="/login?other">Demo P2</a> ':'')+(d.me?profile(d.me)+' <button data-action="logout">Sign out</button>'+switcher():'<a href="/login">Link Roblox ↗</a>')
 if(page==='/matches'&&$('#list'))$('#list').innerHTML=filtered()
 else screenEl.innerHTML=({'/chat':chatPage,'/scorehall':scorehall,'/profile':profilePage,'/matches':matches,'/leaderboard':board,'/moderation':staffPage,'/requests':accessPanel}[page]||play)()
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
  if(body?.action==='setup')return location.assign('/scorehall?id='+body.match)
  if(['logout','switch'].includes(body?.action))return location.assign('/ranked')
  $('#error').textContent=''
  offset=next.now-Date.now()
  delete next.now
  if(page==='/ranked'&&next.match?.reveal){
   const m=next.match,key='draw-'+m.id
   if(m.reveal>m.time&&!m.link&&!sessionStorage.getItem(key))sessionStorage.setItem(key,String(time()+5000))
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
  d=next
  render()
  last=hash
  if(body&&staff){$('#notice').textContent='Saved';setTimeout(()=>$('#notice').textContent='',2500)}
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
document.onclick=async e=>{
 const t=e.target.closest('button')
 if(!t)return
 const {action,id,side,copy}=t.dataset
 if(action==='leaveGroup')return refresh({action,room:roomId})
 if(t.dataset.end){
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
 if(e.target.id==='search'){search=e.target.value;limit=20;$('#list').innerHTML=filtered()}
}
document.onchange=e=>{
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
