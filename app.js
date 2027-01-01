const $=s=>document.querySelector(s),screenEl=$('#screen'),page=location.pathname==='/'?'/ranked':location.pathname
$('nav a[href="'+page+'"]').classList.add('on')
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
let data,busy=false,last='',timer
const options=(lo,hi,i)=>data.ranks.map((r,j)=>j<lo||j>hi?'':'<option value="'+j+'" '+(i===j?'selected':'')+'>'+r+'</option>').join('')
function score(n){let i=Math.min((data.ranks.length-1),Math.floor(n/100));return n==null?'Unranked':data.ranks[i]+' · '+(n-i*100)+' RP'}
function history(){
 return '<h3>Recent activity</h3>'+(data.history.map(m=>'<article><small>'+new Date(m.closed).toLocaleString()+' / '+esc(m.name)+(m.rounds?' · '+m.rounds+'R':'')+'</small><h4>'+m.players.map(p=>esc(p.name)+(p.id===m.winner?' ✓ Winner':'')).join(' vs ')+(m.winner==='void'?' · Voided':'')+'</h4>'+m.scores.map(([a,b],i)=>esc(m.players[i].name)+' · '+score(a)+' → '+score(b)).join('<br>')+(data.admin?'<br>Mod '+m.mod:'')+'</article>').join('')||'<article>No results yet.</article>')
}
function icon(rank){
 const src=data.icons[rank.split(' ')[0]]
 return src?'<img width="42" height="42" alt="" src="'+esc(src)+'"> ':''
}
function play(){
 const {me:p,match:m,queued:q,configured}=data
 if(m)return '<section><small>MATCH FOUND / '+m.rounds+(m.rounds===1?' ROUND':' ROUNDS')+'</small><h1 id="game">'+esc(m.name)+'</h1><h2>'+m.players.map(x=>esc(x.name)).join(' vs ')+'</h2><a class="cta" target="_blank" rel="noopener" href="'+esc(m.link)+'">'+(data.demo?'Open demo link':'Join private server ↗')+'</a><p>A moderator will post your result here.</p></section>'+history()
 const n=Math.min(p?.games||0,5),rank=p?.rank||'Unranked'
 return '<section><small>NV RANKED &nbsp; / &nbsp; 1 VS 1</small><h1>'+icon(rank)+rank+'</h1>'+(n<5?'<div class="bars">'+Array.from({length:5},(_,i)=>'<b class="'+(i<n?'lit':'')+'"></b>').join('')+'</div><p>'+n+' / 5 placements completed</p>':'<p>'+p.rp+(p.index===(data.ranks.length-1)?' RP · Unlimited':' / 100 RP')+'</p>')+
 (!p?'<a class="cta" href="/login">Link Roblox ↗</a><p>Link your account to queue.</p>':q?'<button class="cta" id="leave">Cancel queue</button><p>Searching for a rival and an available server…</p>':'<button class="cta" id="join" '+(!configured?'disabled':'')+'>Queue</button><p>'+(configured?'Random game · 1 or 3 rounds':'Waiting for server links')+'</p>')+'</section>'+
 '<div class="grid"><article><small>01 / PLACEMENT</small><h3>Play five matches</h3>Moderators place you from Bronze IV through Platinum I.</article><article><small>02 / PROGRESSION</small><h3>Earn 100 RP per division</h3>Carry extra points into the next rank. Nightmare has no cap.</article></div>'+(p?history():'')
}
function board(){
 return '<small>NV RANKED / STANDINGS</small><h2>Leaderboard</h2><article><div class="row"><span>#</span><span>Player</span><span>Rank</span><span>RP</span></div>'+ (data.board.map((p,i)=>'<div class="row '+(p.id===data.me?.id?'mine':'')+'"><strong>'+(i+1)+'</strong><span>'+esc(p.name)+'</span><span>'+icon(p.rank)+p.rank+'</span><strong>'+p.rp+'</strong></div>').join('')||'<p>Players appear after five placements.</p>')+'</article>'
}
function review(){
 if(!data.admin)return 'Moderator sign-in required.'
 return '<small>STAFF / RESULTS</small><h2>Match review</h2><a href="/moderation">Refresh matches ↻</a>'+ (data.matches.map(m=>'<article><h3>'+esc(m.name)+' · '+m.rounds+'R</h3>'+new Date(m.time).toLocaleString()+' · <a target="_blank" rel="noopener" href="'+esc(m.link)+'">Server ↗</a><form data-match="'+m.id+'">'+m.players.map(p=>'<label>'+esc(p.name)+' #'+p.id+' · '+p.rank+' · '+p.rp+' RP '+(p.games<4?'Placement '+(p.games+1)+'/5':p.games===4?'<select required name="'+p.id+'"><option value="">Place player</option>'+options(3,12)+'</select>':'<input required type="number" placeholder="+/− RP" name="'+p.id+'">')+'</label>').join('')+'<select required name="winner"><option value="">Choose winner</option>'+m.players.map(p=>'<option value="'+p.id+'">'+esc(p.name)+'</option>').join('')+'</select><button>Post result</button><button type="button" data-void="'+m.id+'">Void</button></form></article>').join('')||'<article>No active matches.</article>')+
 '<h3>Manual rank changes</h3>'+data.board.map(p=>'<form data-id="'+p.id+'"><label>'+esc(p.name)+' #'+p.id+'</label><select name="tier">'+options(0,(data.ranks.length-1),p.index)+'</select><input name="rp" type="number" required min="0" value="'+p.rp+'"><button>Save</button></form>').join('')+history()
}
async function refresh(body){
 if(busy)return
 busy=true
 try{
  const res=await fetch('/api',body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
  const d=await res.json()
  if(d.error)throw Error(d.error)
  if(body?.action==='logout')return location.assign('/ranked')
  $('#error').textContent=''
  if(JSON.stringify(d)===last&&!body)return
  data=d;last=JSON.stringify(d)
  $('#mod').hidden=!d.admin
  $('#account').innerHTML=(d.demo?'<a href="/login?other">Demo P2</a> ':'')+(d.me?esc(d.me.name)+' <button id="out">Sign out</button>':'<a href="/login">Link Roblox ↗</a>')
  screenEl.innerHTML=(d.demo?'<p>LOCAL DEMO · Simulated accounts and links</p>':'')+(page==='/moderation'?review():page==='/leaderboard'?board():play())
  clearInterval(timer)
  if($('#game')&&sessionStorage.spin!==d.match.id){
   sessionStorage.spin=d.match.id
   let i=0
   timer=setInterval(()=>{if(++i>=14){clearInterval(timer);$('#game').textContent=d.match.name}else $('#game').textContent=d.pool[i%d.pool.length]},95)
  }
 }catch(e){$('#error').textContent=e.message;if(!data)screenEl.textContent=''}
 finally{busy=false}
}
document.onclick=e=>{
 const t=e.target
 if(['join','leave','out'].includes(t.id))refresh({action:t.id==='out'?'logout':t.id})
 if(t.dataset.void&&confirm('Void without changing RP or placements?'))refresh({action:'resolve',match:t.dataset.void,winner:'void'})
}
document.onsubmit=e=>{
 e.preventDefault()
 const f=e.target,v=Object.fromEntries(new FormData(f)),id=f.dataset.id
 if(id&&+v.tier<(data.ranks.length-1)&&+v.rp>=100)return alert('Use 0–99 RP or select a higher division.')
 if(!confirm('Commit this change?'))return
 refresh(id?{action:'adjust',id,before:data.board.find(p=>p.id===id).points,points:100*v.tier+Number(v.rp)}:{action:'resolve',match:f.dataset.match,winner:v.winner,values:Object.fromEntries(Object.entries(v).filter(([k])=>k!=='winner').map(([k,n])=>[k,Number(n)]))})
}
refresh()
setInterval(()=>{if(page!=='/moderation'||!data?.admin)refresh()},5000)

