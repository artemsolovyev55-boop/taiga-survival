'use strict'
// Node.js co-op. Only the server changes inventories, collisions and world objects.
const http=require('node:http'), fs=require('node:fs'), path=require('node:path')
const {randomInt,randomBytes}=require('node:crypto')
const {networkInterfaces}=require('node:os')
const {beginChapter,chapterAction,chapterTick,chapterShelter,blocked,size,playerName,generateWorld,dist,clip,move,inside,clearShot,makePlan}=require('./core')
const Zone=require('./zone')
const editions=require('./news')
const port=Number(process.env.PORT||3000)
const rooms=new Map()
// Some Android systems allow listening on Wi-Fi but hide network interfaces.
let addresses=[]
try{addresses=Object.values(networkInterfaces()).flat()}catch{}
const lan=addresses.find(a=>a.family==='IPv4'&&!a.internal&&/^(192[.]168[.]|10[.]|172[.](1[6-9]|2[0-9]|3[01])[.])/.test(a.address))?.address
const recent=(r,now=Date.now())=>[...r.members.values()].filter(m=>now-m.seen<10000)
function nearest(p,options,range){
 let best
 for(const o of options){
  let d=dist(o,p)
  if(d<range){range=d;best=o}
 }
 return best
}
function tell(m,text){m.message=text;m.event++}
function survival(r){
 const w=r.world
 w.houses.forEach((h,i)=>{
  h.loot[3].k=i%3===0?5:4
  h.loot[2].k=i%2?4:3
 })
 r.day=1
}
function supplies(r,m,type){
 const p=m.p,w=r.world
 const base=w.houses.find(h=>h.base&&inside(p,h))
 const spend=(logs,scrap)=>{
  if(w.p.wood<logs||p.scrap<scrap){tell(m,'Не хватает ресурсов');return false}
  w.p.wood-=logs;p.scrap-=scrap;return true
 }
 if(type==='eat'||type==='heal'){
  const eating=type==='eat',key=eating?'food':'hp',item=eating?'cans':'kits'
  if(!p[item]||p[key]>=100)return tell(m,'Сейчас нельзя использовать')
  p[item]--;p[key]=Math.min(100,p[key]+(eating?45:40))
  return tell(m,eating?'Сытость +45':'Здоровье +40')
 }
 if(type==='chest'&&base&&!base.chest&&spend(4,0)){
  base.chest={ammo:0,cans:0,kits:0,scrap:0};r.rev++
  return tell(m,'Установлен общий сундук')
 }
 if(type==='study'&&!p.plan&&spend(2,2)){
  p.plan=true;return tell(m,'Чертёж карабина готов')
 }
 if(type==='rifle'&&p.plan&&!p.rifle&&spend(4,3)){
  p.rifle=true;return tell(m,'Карабин экипирован')
 }
 if(type==='rounds'&&spend(0,1)){
  p.ammo+=8;return tell(m,'+8 патронов')
 }
 if(!base?.chest||typeof type!=='string')return
 const [op,key]=type.split(':')
 if(!['take','put'].includes(op)||!['cans','ammo','kits','scrap'].includes(key))return
 const [from,to]=op==='take'?[base.chest,p]:[p,base.chest]
 let count=Math.min(from[key],key==='ammo'?5:1)
 if(count>0){from[key]-=count;to[key]+=count;r.rev++;tell(m,op==='take'?'Взято из сундука':'В сундуке')}
}
function action(r,m,type){
 const w=r.world,p=m.p
 if(p.hp<=0)return
 if(w.zone){
  const msg=Zone.action(w,p,type,recent(r).map(o=>o.p))
  if(msg)tell(m,msg)
  return
 }
 if(w.chapter&&typeof type==='string'&&type.startsWith('story:')){
  if(!chapterAction(w,p,type.slice(6)))return tell(m,'Подойди к текущей цели')
  if(w.chapter.ending)r.state='won'
  else for(const a of r.members.values())tell(a,'Задание обновлено')
  return
 }
 if(r.mode==='survival'&&type!=='chop'&&type!=='place')return supplies(r,m,type)
 if(w.houses.some(h=>inside(p,h)))return
 if(type==='chop'){
  const t=nearest(p,w.trees.filter(t=>!t.cut&&!t.removed),24)
  if(!t)return tell(m,'Дерево уже срублено или далеко')
  t.cut=true;w.p.wood+=2;r.rev++
  tell(m,'+2 древесины в общий запас')
 }
 if(type==='place'){
  let {h,blocked}=makePlan(w,p)
  if(blocked||[...r.members.values()].some(a=>inside(a.p,h,5)))return tell(m,'Место занято')
  if(w.p.wood<6)return tell(m,'Нужно 6 брёвен')
  w.p.wood-=6
  for(let t of w.trees)if(inside(t,h,11))t.removed=true
  w.houses.push(h);r.rev++
  for(let a of r.members.values())tell(a,'Построена общая база!')
 }
}
function step(r,dt,now){
 let live=recent(r,now)
 if(!live.length||r.state!=='play')return
 const w=r.world
 if(w.zone){
  Zone.tick(w,live.map(m=>({p:m.p,input:now-m.seen<450?m.input:{},notify:msg=>tell(m,msg)})),dt)
  return
 }
 w.time+=dt
 const endless=r.mode==='survival'
 if(endless&&w.time>=r.day*100){
  r.day++
  for(let h of w.houses)if(!h.base){
   for(let [x,y,k] of [[24,10,2],[23,-12,4],[-25,9,1],[-21,-13,3]]){
    if(!h.loot.some(i=>i.x===h.x+x&&i.y===h.y+y))h.loot.push({x:h.x+x,y:h.y+y,k})
   }
  }
  for(let t of w.trees)if(!t.removed)t.cut=false
  for(let t of w.trees)if(w.z.length<55&&t.kind===0&&!t.removed&&live.every(a=>dist(a.p,t)>105)&&!w.z.some(z=>dist(z,t)<40))w.z.push({x:t.x,y:t.y,hp:2,cd:0})
  r.rev++
  for(let a of live)tell(a,'День '+r.day+' · Припасы в домах обновились')
 }
 const exposed=[]
 for(let m of live){
  let p=m.p
  if(p.hp<=0){
   if(w.time<m.respawn)continue
   const base=w.houses.filter(h=>h.base).at(-1)
   Object.assign(p,{x:base?.x??600,y:base?.y??600,hp:80,food:75,ammo:8})
   tell(m,'Ты снова в строю')
  }
  let {x,y,fire}=now-m.seen<450?m.input:{x:0,y:0}
  let s=dt*61/Math.max(1,Math.hypot(x,y))
  if(x)p.face=Math.sign(x)
  move(w,p,x*s,y*s)
  let home=w.houses.find(h=>inside(p,h))
  const sheltered=chapterShelter(w,p)
  if(home){
   if(home.base&&p.food>0)p.hp=Math.min(100,p.hp+dt*6)
   for(let item of home.loot)if(dist(item,p)<11){
    if(item.k===0)w.p.n++
    if(item.k===1)p.ammo+=8
    if(endless&&item.k>=2){
     if(item.k===2)p.cans++
     if(item.k===3)p.kits++
     if(item.k===4)p.scrap+=2
     if(item.k===5)p.plan=true
    }else if(item.k===2)p.food=Math.min(100,p.food+45)
    if(!endless&&item.k===3)p.hp=Math.min(100,p.hp+35)
    home.loot=home.loot.filter(i=>i!==item);r.rev++
    if(!item.k)for(let a of live)tell(a,'Батарея найдена · '+w.p.n+'/3')
    else tell(m,['','+8 патронов','Консервы','Аптечка','Металл +2','Чертёж карабина'][item.k])
   }
  }else if(!sheltered)exposed.push(p)
  if(!sheltered)p.food=Math.max(0,p.food-dt*.72)
  if(!p.food&&!sheltered)p.hp-=dt*2
  p.cd-=dt
  if(!home&&fire&&p.cd<=0){
   let range=p.rifle?145:102
   let target=nearest(p,w.z.filter(o=>dist(o,p)<range&&clearShot(w,p,o)),range)
   if(target&&(p.ammo||dist(p,target)<18)){
    let melee=dist(p,target)<18
    if(!melee)p.ammo--
    p.face=Math.sign(target.x-p.x)||1;p.cd=melee?.45:.24
    p.shot={x:target.x,y:target.y,until:w.time+.13}
    target.hp-=p.rifle&&!melee?2:1
    if(target.hp<=0){
     w.z=w.z.filter(o=>o!==target)
     if(endless){p.scrap++;tell(m,'Металл +1')}
    }
   }
  }
  if(p.shot&&p.shot.until<w.time)delete p.shot
 }
 for(let z of w.z){
  z.cd-=dt
  const p=nearest(z,exposed,97)
  if(!p)continue
  let d=dist(z,p)
  if(d>8)move(w,z,(p.x-z.x)/d*dt*21,(p.y-z.y)/d*dt*21,true)
  if(d<10&&z.cd<=0){p.hp-=10;z.cd=1}
 }
 for(let m of live)if(m.p.hp<=0&&!(m.respawn>w.time)){
  m.p.hp=0;m.respawn=w.time+8
 }
 if(w.chapter)chapterTick(w,live.map(m=>m.p),dt)
 if(live.every(m=>m.p.hp<=0))r.state='lost'
 else if(!endless&&w.p.n===3&&live.some(m=>m.p.hp>0&&dist(m.p,w.tower)<17))r.state='won'
}
function snapshot(r,m,rev){
 const w=r.world,players=recent(r)
 const data={chapter:w.chapter,mode:r.mode,day:r.day,code:r.code,state:r.state,id:m.p.id,leader:players[0]?.p.id,
  players:players.map(a=>({...a.p,wait:Math.max(0,Math.ceil(w.zone?a.p.wait||0:a.respawn-w.time))})),
  event:m.event,message:m.message}
 Object.assign(data,{seed:w.seed,time:w.time,z:w.z.map(o=>[Math.round(o.x*10)/10,Math.round(o.y*10)/10]),wood:w.p.wood,n:w.p.n,rev:r.rev})
 if(w.zone){
  data.zone=w.zone;data.wood=w.zone.stock.wood;data.rev=w.rev
  data.z=w.z.filter(o=>dist(m.p,o)<540).map(o=>[Math.round(o.x),Math.round(o.y)])
  if(w.rev!==rev)data.used=w.drops.flatMap((o,i)=>o.used?[i]:[])
 }
 if(data.rev!==rev){
  data.houses=w.houses
  data.cuts=[];data.removed=[]
  w.trees.forEach((t,i)=>{if(t.removed)data.removed.push(i);else if(t.cut)data.cuts.push(i)})
 }
 return data
}
function handle(d){
 if(!d||typeof d!=='object')return {error:'Некорректный запрос'}
 const nick=playerName(d.nick)
 if((d.op==='create'||d.op==='join')&&!nick)return {error:'Введи никнейм. Нужна хотя бы одна буква или цифра.'}
 let r=rooms.get(d.code)
 if(d.op==='create'){
  if(rooms.size>=32)return {error:'Сервер заполнен'}
  let code
  do{code=String(randomInt(100000,1000000))}while(rooms.has(code))
  r={code,world:generateWorld(randomInt(2**32)),members:new Map(),state:'play',rev:0}
  r.mode=d.mode==='zone'?'zone':d.mode==='story'?'story':d.mode==='survival'?'survival':'mission'
  if(r.mode==='survival')survival(r)
  if(r.mode==='zone')r.world=Zone.generate(r.world.seed)
  if(r.mode==='story')beginChapter(r.world)
  rooms.set(code,r)
 }
 if(!r)return {error:'Комната не найдена. Проверь код и адрес сервера.'}
 let now=Date.now()
 if(d.op==='create'||d.op==='join'){
  if(r.state!=='play')return {error:'Вылазка завершена'}
  if([...r.members.values()].some(a=>a.p.nick?.toLowerCase()===nick.toLowerCase()))return {error:'Этот никнейм уже занят. Придумай другой.'}
  if(r.members.size>=4)return {error:'Все четыре места заняты'}
  let token=randomBytes(24).toString('hex')
  let id=[1,2,3,4].find(i=>![...r.members.values()].some(a=>a.p.id===i))
  let p={...r.world.p,nick,cans:1,kits:0,scrap:0,plan:false,rifle:false,id,x:600+(id-1)*15}
  if(r.world.zone)Zone.initPlayer(p,id)
  const players=recent(r)
  const friend=players.find(a=>a.p.hp>0)
  if(friend){
   const spot=[16,-16,32,-32,0].map(offset=>({x:friend.p.x+offset,y:friend.p.y}))
    .find(o=>o.x>5&&o.x<(r.world.size||size)-5&&!blocked(r.world,o,false)&&
     players.every(a=>dist(a.p,o)>12)&&r.world.houses.every(h=>inside(o,h)===inside(friend.p,h)))
   p.x=spot?.x??friend.p.x;p.y=spot?.y??friend.p.y
  }
  for(const a of players)tell(a,nick+' в игре')
  let m={seen:now,p,input:{x:0,y:0},event:0,respawn:0,seq:0}
  r.members.set(token,m)
  return {...snapshot(r,m),token}
 }
 let m=r.members.get(d.token)
 if(!m)return {error:'Соединение истекло. Войди по коду снова.'}
 if(d.op==='leave'){
  r.members.delete(d.token)
  if(!r.members.size)rooms.delete(r.code)
  return {left:true}
 }
 m.seen=now
 if(r.state==='won'&&r.world.chapter?.ending&&d.action==='nextZone'&&d.seq===m.seq+1){
  const w=Zone.generate(randomInt(2**32),r.world.chapter.ending)
  w.rev=r.rev+1
  r.mode='zone';r.world=w;r.state='play';m.seq=d.seq
  for(const a of r.members.values()){
   Zone.initPlayer(a.p,a.p.id);a.input={};a.respawn=0
   tell(a,'Глава 2 · Мусорщики')
  }
 }
 if(r.state==='play'){
  let axis=v=>Number.isFinite(v)?clip(v,-1,1):0
  m.input={x:axis(d.x),y:axis(d.y),fire:d.fire===true}
  if(d.seq===m.seq+1){
   m.seq=d.seq;action(r,m,d.action)
  }
 }
 return {...snapshot(r,m,d.rev),ack:m.seq}
}
function serve(req,res){
 const send=(status,body,type='application/json')=>{
  res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
  res.end(body)
 }
 const url=req.url.split('?')[0]
 if(req.method==='GET'||req.method==='HEAD'){
  if(url==='/healthz')return send(200,'{"ok":true}')
  if(url==='/news.json')return send(200,JSON.stringify(editions[0]))
  const file=({'/news.js':'news.js','/':'index.html','/index.html':'index.html','/core.js':'core.js','/coop.js':'coop.js','/chapter.js':'chapter.js','/zone.js':'zone.js','/yard.js':'yard.js','/yard-art.js':'yard-art.js'})[url]
  if(typeof file!=='string')return send(404,'{}')
  fs.readFile(path.join(__dirname,file),(err,data)=>{
   if(err)return send(404,'{}')
   send(200,data,file.endsWith('.html')?'text/html; charset=utf-8':'text/javascript; charset=utf-8')
  })
  return
 }
 if(req.method!=='POST'||url!=='/room'||req.headers['content-type']!=='application/json'||req.headers['sec-fetch-site']==='cross-site')return send(403,'{}')
 let body=''
 req.setEncoding('utf8')
 req.on('data',part=>{if(body.length<2048)body+=part})
 req.on('end',()=>{
  try{
   if(body.length>=2048)return send(413,'{}')
   const result=handle(JSON.parse(body))
   if(/^(localhost|127[.]0[.]0[.]1)(:|$)/.test(req.headers.host))result.lan=lan
   send(200,JSON.stringify(result))
  }catch{send(400,'{}')}
 })
}
if(require.main===module){
 setInterval(()=>{
  let now=Date.now()
  for(let r of rooms.values()){
   for(let [key,m] of r.members)if(now-m.seen>60000)r.members.delete(key)
   if(!r.members.size)rooms.delete(r.code)
   else step(r,1/30,now)
  }
 },1000/30)
 http.createServer(serve).listen(port,'0.0.0.0',()=>{
  if(process.env.PORT){
   console.log('Глухой эфир · Сервер запущен на порту '+port)
   return
  }
  console.log('Глухой эфир · На компьютере откройте http://localhost:'+port)
  console.log('Для телефонов в одной сети Wi-Fi:')
  if(!addresses.length)console.log('Найдите IP в свойствах Wi-Fi и откройте http://IP:'+port)
  for(let addr of addresses)if(!addr.internal&&addr.family==='IPv4')console.log('  http://'+addr.address+':'+port)
  console.log('Оставьте это окно открытым. Для остановки нажмите Ctrl+C.')
 })
}
module.exports={handle,rooms,step}
