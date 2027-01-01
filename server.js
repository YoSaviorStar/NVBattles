import http from 'node:http'
import {readFileSync} from 'node:fs'
import {randomUUID,randomInt,randomBytes,createHash} from 'node:crypto'
import {mods,ranks,check,player,rating,resolve} from './rules.js'
const E=process.env, demo=E.DEMO==='1'&&!E.RENDER
const origin=demo?'http://localhost:3000':E.PUBLIC_URL?.replace(/\/$/,'')
const oauth='https://apis.roblox.com/oauth/v1/', redirect_uri=origin+'/callback'
const endpoint='https://apis.roblox.com/cloud/v2/universes/'+(E.UNIVERSE_ID||'10798573852')+'/data-stores/NVRankedV1/entries/season1'
const games=demo?[{name:'NV Battles',link:'https://www.roblox.com/games/93867730057303'},{name:'Practice Arena',link:'https://www.roblox.com/'}]:JSON.parse(E.GAMES_JSON||'[]')
for(const g of games){
 const url=new URL(g.link)
 check(typeof g.name==='string'&&g.name.trim()&&url.protocol==='https:'&&['roblox.com','www.roblox.com'].includes(url.hostname)&&!url.username&&!url.password,'Invalid Roblox link')
}
let db,tail=Promise.resolve()
const sessions=new Map(),states=new Map(),queue=new Map()
async function cloud(next){
 if(demo)return next||{players:{},active:[],history:[]}
 const res=await fetch(endpoint+(next?'?allowMissing=true':''),{method:next?'PATCH':'GET',headers:{'x-api-key':E.ROBLOX_API_KEY,'Content-Type':'application/json'},body:next?JSON.stringify({value:next}):undefined,signal:AbortSignal.timeout(12000)})
 if(!next&&res.status===404)return {players:{},active:[],history:[]}
 if(!res.ok)throw Error('DataStore HTTP '+res.status)
 if(next)return next
 const {value}=await res.json()
 if(!value?.players||!Array.isArray(value.active)||!Array.isArray(value.history))throw Error('Unexpected data format')
 return value
}
async function save(fn){
 const copy=structuredClone(db)
 fn(copy)
 check(Buffer.byteLength(JSON.stringify(copy))<3500000,'Season storage full')
 try{db=await cloud(copy)}catch(e){db=null;throw e}
}
const active=id=>db.active.find(m=>m.ids.includes(id))
const pick=a=>a[randomInt(a.length)]
async function pair(){
 for(const [id,t] of queue)if(Date.now()-t>45000||active(id))queue.delete(id)
 if(queue.size<2)return
 const pool=games.filter(g=>!db.active.some(m=>m.link===g.link))
 if(!pool.length)return
 const ids=[...queue.keys()].slice(0,2)
 const name=pick([...new Set(pool.map(g=>g.name))])
 const {link}=pick(pool.filter(g=>g.name===name))
 await save(d=>d.active.push({id:randomUUID(),ids,name,link,rounds:pick([1,3]),time:Date.now()}))
 ids.forEach(id=>queue.delete(id))
}
const view=p=>({...p,...rating(p)})
async function api(u,b){
 db??=await cloud()
 const id=u?.id,admin=mods.includes(id)
 if(u&&db.players[id]?.name!==u.name)await save(d=>{d.players[id]??=player(id,u.name);d.players[id].name=u.name})
 if(b){
  check(u,'Link Roblox first')
  if(b.action==='join'){
   check(games.length,'No private servers configured')
   check(!active(id),'Match already running')
   queue.set(id,Date.now())
  }else if(b.action==='leave')queue.delete(id)
  else if(b.action==='resolve')await save(d=>resolve(d,b,id))
  else if(b.action==='adjust'){
   check(admin,'Moderators only')
   const p=db.players[b.id]
   check(p&&p.points!=null&&!active(b.id)&&p.points===b.before,'Refresh player or finish their match')
   check(Number.isSafeInteger(b.points)&&b.points>=0)
   await save(d=>{
    d.players[b.id].points=b.points
    d.history.unshift({ids:[b.id],mod:id,closed:Date.now(),scores:[[p.points,b.points]],winner:'adjust',name:'Rank adjustment'})
    d.history.length=Math.min(500,d.history.length)
   })
  }else check(false)
 }
 if(queue.has(id)){queue.set(id,Date.now());await pair()}
 const expand=m=>({...m,players:m.ids.map(i=>view(db.players[i]))})
 const match=active(id)
 return {demo,admin,icons,ranks,configured:!!games.length,me:u&&view(db.players[id]),queued:queue.has(id),match:match&&expand(match),
 board:Object.values(db.players).filter(p=>p.points!==null).sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name)).map(view),
 history:db.history.filter(m=>admin||m.ids.includes(id)).slice(0,30).map(expand),
 matches:admin?db.active.map(expand):[],pool:match?[...new Set(games.map(g=>g.name))]:[]}
}
const icons=JSON.parse(readFileSync('icons.json','utf8'))
const badges=new Map(Object.values(icons).map(path=>[path,readFileSync('.'+path)]))
const files=Object.fromEntries(['index.html','app.js','style.css'].map(f=>[f,readFileSync(f)]))
setInterval(()=>{for(const map of [sessions,states])for(const [k,v] of map)if(v.until<Date.now())map.delete(k)},60000).unref()
http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' https:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
 const cookie=(k,v,t)=>res.setHeader('Set-Cookie',k+'='+v+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+t+(demo?'':'; Secure'))
 const go=url=>{res.writeHead(303,{Location:url});res.end()}
 const get=k=>req.headers.cookie?.split('; ').find(x=>x.startsWith(k+'='))?.split('=')[1]
 const sid=get('nv'),session=sessions.get(sid),u=session?.until>Date.now()?session.user:null
 const login=user=>{
  const key=randomUUID()
  sessions.delete(sid)
  sessions.set(key,{user,until:Date.now()+86400000})
  cookie('nv',key,86400);go('/ranked')
 }
 try{
  const {pathname:path,searchParams:q}=new URL(req.url,'http://localhost')
  if(path==='/privacy'||path==='/terms'){
   res.setHeader('Content-Type','text/plain; charset=utf-8')
   return res.end((path==='/privacy'?
    'NV Ranked | Privacy\n\nWe use Roblox login to verify your user ID and username. We store these with your ranking, results and match assignments in the NV Roblox experience. Placed players appear on a public leaderboard with their username, ID, wins, games, rank and points. Participants and moderators can see match details. We keep player records for the season and the latest 500 results or adjustments. Render hosts the service. Login cookies last up to 24 hours. Sign out to end your session. Contact us for access, corrections or deletion.':
    'NV Ranked | Terms\n\nUse your own Roblox account and follow Roblox rules. Keep private server links private. Play the displayed round count fairly. Moderators decide placements, results, point changes and disputes. Rankings have no cash value. Service may be interrupted. NV Ranked is independent of Roblox. Contact us to appeal a result.')+'\n\nContact: '+(E.CONTACT||'Contact the NV Battles experience owner.'))
  }
  if(badges.has(path)){res.setHeader('Content-Type','image/png');return res.end(badges.get(path))}
  if(path==='/health')return res.end('ok')
  if(['/','/ranked','/leaderboard','/moderation','/style.css','/app.js'].includes(path)){
   res.setHeader('Content-Type',(path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':'text/html')+'; charset=utf-8')
   return res.end(files[path.slice(1)]||files['index.html'])
  }
  if(path==='/login'){
   if(demo)return login(q.has('other')?{id:'102',name:'Orbit'}:{id:mods[0],name:'Nova'})
   check(origin&&E.CLIENT_ID&&E.CLIENT_SECRET,'Configure Roblox OAuth on Render')
   const state=randomUUID(),verifier=randomBytes(48).toString('base64url')
   states.set(state,{verifier,until:Date.now()+600000})
   cookie('flow',state,600)
   return go(oauth+'authorize?'+new URLSearchParams({client_id:E.CLIENT_ID,response_type:'code',redirect_uri,scope:'openid profile',state,code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256'}))
  }
  if(path==='/callback'&&!demo){
   const state=q.get('state'),flow=states.get(state)
   check(flow?.until>Date.now()&&get('flow')===state&&q.get('code'),'Login expired or declined. Return to /ranked and try again.')
   states.delete(state)
   const t=await fetch(oauth+'token',{method:'POST',body:new URLSearchParams({grant_type:'authorization_code',code:q.get('code'),redirect_uri,client_id:E.CLIENT_ID,client_secret:E.CLIENT_SECRET,code_verifier:flow.verifier})})
   check(t.ok,'Roblox login failed. Verify redirect URL and credentials.')
   const info=await fetch(oauth+'userinfo',{headers:{Authorization:'Bearer '+(await t.json()).access_token}})
   const p=await info.json()
   check(info.ok&&/^\d+$/.test(p.sub)&&p.preferred_username,'Roblox profile unavailable')
   return login({id:String(p.sub),name:p.preferred_username})
  }
  check(path==='/api')
  let b
  if(req.method==='POST'){
   check(req.headers.origin===origin&&req.headers['content-type']==='application/json')
   let raw=''
   for await(const part of req){raw+=part;check(raw.length<8192)}
   b=JSON.parse(raw)
   if(b.action==='logout'){sessions.delete(sid);queue.delete(u?.id);cookie('nv','',0);return res.end('{}')}
  }else check(req.method==='GET')
  check(demo||E.ROBLOX_API_KEY,'Connect Roblox DataStore in Render to enable ranked.')
  const op=tail.then(()=>api(u,b))
  tail=op.catch(()=>{})
  res.setHeader('Content-Type','application/json')
  res.end(JSON.stringify(await op))
 }catch(e){
  if(!e.public)console.error(e.message)
  res.statusCode=e.public?400:503
  res.end(JSON.stringify({error:e.public?e.message:'Service unavailable. Check Render logs and refresh.'}))
 }
}).listen(demo?3000:Number(E.PORT||10000),demo?'127.0.0.1':'0.0.0.0')
