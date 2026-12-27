'use strict'
// A local host owns one isolated copy of the same simulation as the public server.
function createRooms(core,Zone,{randomInt,tokenHex}){
const arena=typeof module==='undefined'?Arena:require('./arena')
const {Winter,Field,fireWeapon,beginChapter,chapterAction,chapterTick,chapterShelter,blocked,unstick,size,playerName,generateWorld,dist,clip,move,inside,clearShot,makePlan}=core
const rooms=new Map()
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
 if(type==='rounds'&&p.scrap&&!Field.fits(p,{scrap:p.scrap-1,ammo:p.ammo+8}))return tell(m,'Рюкзак полон')
 if(type==='rounds'&&spend(0,1)){
  p.ammo+=8;return tell(m,'+8 патронов')
 }
 if(!base?.chest||typeof type!=='string')return
 const [op,key]=type.split(':')
 if(!['take','put'].includes(op)||!['cans','ammo','kits','scrap'].includes(key))return
 const [from,to]=op==='take'?[base.chest,p]:[p,base.chest]
 let count=Math.min(from[key],key==='ammo'?5:1)
 if(op==='take'&&count){
  count=Math.min(count,Field.available(p,key))
  if(!count)return tell(m,'Рюкзак полон')
 }
 if(count>0){from[key]-=count;to[key]+=count;r.rev++;tell(m,op==='take'?'Взято из сундука':'В сундуке')}
}
function action(r,m,type){
 const w=r.world,p=m.p
 if(p.hp<=0)return
 if(w.arena){
  const msg=arena.command(w,p,type,m.input)
  if(msg)tell(m,msg)
  return
 }
 if(w.zone){
  const msg=Zone.action(w,p,type,recent(r).map(o=>o.p))
  if(msg)tell(m,msg)
  return
 }
 const reply=Winter.action(w,p,type)||Field.action(w,p,type)
 if(reply)return tell(m,reply)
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
  if(blocked||[...r.members.values()].some(a=>inside(a.p,h,10)))return tell(m,'Место занято')
  if(w.p.wood<6)return tell(m,'Нужно 6 брёвен')
  w.p.wood-=6
  for(let t of w.trees)if(inside(t,h,11))t.removed=true
  w.houses.push(h);r.rev++
  for(const t of w.trophies)unstick(w,t,true)
  for(let a of r.members.values())tell(a,'Построена общая база!')
 }
}
function step(r,dt,now){
 let live=recent(r,now)
 if(!live.length||r.state!=='play')return
 const w=r.world
 // A quick tap can arrive between ticks or just before the cooldown ends.
 for(const m of live){
  if(m.p.hp<=0){m.input={x:0,y:0};m.tap=null;continue}
  if(!m.tap)continue
  if(now>m.tap.until){m.tap=null;continue}
  if(m.p.cd<=dt){
   Object.assign(m.input,{fire:true,tap:true,ax:m.tap.ax,ay:m.tap.ay})
   m.tap=null
  }
 }
 if(w.arena)return arena.tick(r,live,dt,now,tell)
 if(w.zone){
  Zone.tick(w,live.map(m=>({p:m.p,input:now-m.seen<450?m.input:{},notify:msg=>tell(m,msg)})),dt)
  return
 }
 w.time+=dt
 const endless=r.mode==='survival'
 if(endless&&w.time>=r.day*100){
  r.day++
  Field.patrols(w,live.map(a=>a.p))
  for(let h of w.houses)if(!h.base){
   for(let [x,y,k] of [[24,10,2],[23,-12,4],[-25,9,1],[-21,-13,3]]){
    if(!h.loot.some(i=>i.x===h.x+x&&i.y===h.y+y))h.loot.push({x:h.x+x,y:h.y+y,k})
   }
  }
  Winter.regrow(w)
  for(let t of w.trees)if(w.z.length<55&&t.kind===0&&!t.removed&&live.every(a=>dist(a.p,t)>105)&&!w.z.some(z=>dist(z,t)<40))w.z.push({x:t.x,y:t.y,hp:2,cd:0})
  for(const z of w.z)unstick(w,z,true)
  for(const t of w.trophies)unstick(w,t,true)
  r.rev++
  for(let a of live)tell(a,'День '+r.day+' · Припасы в домах обновились')
 }
 const exposed=[]
 for(let m of live){
  let p=m.p
  if(p.hp<=0){
   if(w.time<m.respawn)continue
   const base=w.houses.filter(h=>h.base).at(-1)
   Object.assign(p,{x:base?.x??600,y:base?.y??600,hp:80,food:75,temp:36.6,restUntil:0,ammo:0})
   Field.resupply(w,p,8)
   unstick(w,p)
   tell(m,'Ты снова в строю')
  }
  const input=now-m.seen<450?m.input:{x:0,y:0}
  const {x,y}=input
  let s=dt*61/Math.max(1,Math.hypot(x,y))
  if(x)p.face=Math.sign(x)
  move(w,p,x*s,y*s)
  let home=w.houses.find(h=>inside(p,h))
  const sheltered=chapterShelter(w,p)
  if(home){
   if(home.base&&p.food>0)p.hp=Math.min(100,p.hp+dt*6)
   for(let item of home.loot)if(dist(item,p)<11){
    if(item.k===0)w.p.n++
    const key=['','ammo','cans','kits','scrap'][item.k]
    if(key&&!Field.give(p,key,item.k===1?8:item.k===4?2:1)){
     if(!(p.fullUntil>w.time)){p.fullUntil=w.time+3;tell(m,'Рюкзак полон')}
     continue
    }
    if(item.k===5)p.plan=true
    home.loot=home.loot.filter(i=>i!==item);r.rev++
    if(!item.k)for(let a of live)tell(a,'Батарея найдена · '+w.p.n+'/3')
    else tell(m,['','+8 патронов','Консервы','Аптечка','Металл +2','Чертёж карабина'][item.k])
   }
  }else if(!sheltered)exposed.push(p)
  if(!sheltered)p.food=Math.max(0,p.food-dt*.72)
  if(!p.food&&!sheltered)p.hp-=dt*2
  Winter.tick(w,p,dt,msg=>tell(m,msg))
  p.cd-=dt
  fireWeapon(w,p,input,endless)
 }
 for(let z of w.z){
  if(z.renegade){Field.fight(w,z,exposed,dt);continue}
  z.cd-=dt
  const p=nearest(z,exposed,97)
  if(!p)continue
  let d=dist(z,p)
  if(d>8)move(w,z,(p.x-z.x)/d*dt*21,(p.y-z.y)/d*dt*21,true)
  if(d<10&&z.cd<=0&&clearShot(w,p,z)){p.hp-=10;z.cd=1}
 }
 for(let m of live)if(m.p.hp<=0&&!(m.respawn>w.time)){
  m.p.hp=0;m.respawn=w.time+8
 }
 if(w.chapter)chapterTick(w,live.map(m=>m.p),dt,
  live.filter(m=>now-m.seen<450&&m.input.talk===w.chapter.stage).map(m=>({id:m.input.talk,p:m.p})))
 if(live.every(m=>m.p.hp<=0))r.state='lost'
 else if(!endless&&w.p.n===3&&live.some(m=>m.p.hp>0&&dist(m.p,w.tower)<17))r.state='won'
}
function enemyState(o){
 const xy=[Math.round(o.x*10)/10,Math.round(o.y*10)/10]
 if(o.renegade)xy.push(o.hp,o.face,!!o.aim,o.shot)
 return xy
}
// Send the full inventory only to its owner. Teammates need the sprite,
// shot, flashlight and leaderboard, but never render another player's bag.
function peer({id,nick,x,y,hp,face,rifle,pack,shot,score,light,shield,lookX,lookY}){
 return {id,nick,x,y,hp,face,rifle,pack,shot,score,light,shield,lookX,lookY}
}
function snapshot(r,m,rev,compact=false){
 const w=r.world,players=recent(r)
 // Inactive players are hidden after 10 s but keep their seat for reconnect.
 const data={limit:r.limit,occupied:r.members.size,winter:w.winter,chapter:w.chapter,mode:r.mode,day:r.day,code:r.code,state:r.state,id:m.p.id,leader:players[0]?.p.id,
  players:players.map(a=>compact&&a!==m?peer(a.p):({...a.p,wait:Math.max(0,Math.ceil(w.zone?a.p.wait||0:a.respawn-w.time))})),
  event:m.event,message:m.message}
 Object.assign(data,{seed:w.seed,time:w.time,z:w.zone?[]:w.z.map(enemyState),trophies:w.trophies.filter(o=>dist(m.p,o)<540),wood:w.p.wood,n:w.p.n,rev:r.rev})
 if(w.arena){
  data.winner=r.winner
  data.bombs=w.bombs
  data.taken=w.loot.flatMap((o,i)=>o.until>w.time?[i]:[])
  return data
 }
 if(w.zone){
  data.zone=w.zone;data.wood=w.zone.stock.wood;data.rev=w.rev
  data.z=w.z.filter(o=>dist(m.p,o)<540).map(enemyState)
  if(w.rev!==rev)data.used=w.drops.flatMap((o,i)=>o.used?[i]:[])
 }
 if(data.rev!==rev){
  data.houses=w.houses
  data.cuts=[];data.removed=[]
  w.trees.forEach((t,i)=>{if(t.removed)data.removed.push(i);else if(t.cut)data.cuts.push(i)})
 }
 return data
}
function handle(d,compact=false){
 if(!d||typeof d!=='object')return {error:'Некорректный запрос'}
 const nick=playerName(d.nick)
 if((d.op==='create'||d.op==='join')&&!nick)return {error:'Введи никнейм. Нужна хотя бы одна буква или цифра.'}
 let r=rooms.get(d.code)
 if(d.op==='create'){
  if(rooms.size>=32)return {error:'Сервер заполнен'}
  let code
  do{code=String(randomInt(100000,1000000))}while(rooms.has(code))
  const limit=d.mode==='arena'?(d.limit??16):4
  if(!Number.isInteger(limit)||limit<2||limit>16)return {error:'Выбери от 2 до 16 мест'}
  const seed=randomInt(2**32)
  r={code,limit,world:d.mode==='arena'?arena.generate(seed):generateWorld(seed),members:new Map(),state:'play',rev:0}
  r.mode=d.mode==='arena'?'arena':d.mode==='zone'?'zone':d.mode==='story'?'story':d.mode==='survival'?'survival':'mission'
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
  if(r.members.size>=r.limit)return {error:'Все места заняты · '+r.limit}
  let token=tokenHex()
  let id=Array.from({length:r.limit},(_,i)=>i+1).find(i=>![...r.members.values()].some(a=>a.p.id===i))
  let p={...r.world.p,nick,cans:1,kits:0,scrap:0,plan:false,rifle:false,id,x:600+(id-1)*15}
  if(r.world.zone)Zone.initPlayer(p,id)
  const players=recent(r)
  const friend=players.find(a=>a.p.hp>0)
  if(r.world.arena)arena.spawn(r.world,p,players.map(a=>a.p))
  else if(friend){
   // A narrow room or a chest can block every horizontal spawn.
   // Check a clear walk from the host, including the intervening walls.
   const origin=friend.p,world=r.world,edge=(world.size||size)-6
   const candidates=[]
   for(const radius of [16,32,48])for(let i=0;i<8;i++){
    const dx=Math.round(radius*Math.cos(i*Math.PI/4)),dy=Math.round(radius*Math.sin(i*Math.PI/4))
    candidates.push({x:origin.x+dx,y:origin.y+dy})
   }
   const spot=candidates.find(o=>{
    if(o.x<6||o.x>edge||o.y<6||o.y>edge||players.some(a=>dist(a.p,o)<=12))return false
    if(world.houses.some(h=>inside(o,h)!==inside(origin,h)))return false
    const steps=Math.ceil(dist(origin,o))
    for(let i=1;i<=steps;i++){
     if(blocked(world,{x:origin.x+(o.x-origin.x)*i/steps,y:origin.y+(o.y-origin.y)*i/steps}))return false
    }
    return true
   })
   p.x=spot?.x??friend.p.x;p.y=spot?.y??friend.p.y
  }
  for(const a of players)tell(a,nick+' в игре')
  unstick(r.world,p)
  let m={seen:now,p,input:{x:0,y:0},event:0,respawn:0,seq:0}
  r.members.set(token,m)
  return {...snapshot(r,m),token}
 }
 let m=r.members.get(d.token)
 if(!m)return {error:'Соединение истекло. Войди по коду снова.'}
 if(d.op==='leave'){
  if(r.world.arena)for(const b of r.world.bombs)if(b.owner===m.p.id)b.owner=null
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
   Zone.enterChapter(a.p,a.p,a.p.id);a.input={};a.tap=null;a.respawn=0
   tell(a,'Глава 2 · Мусорщики')
  }
 }
 if(r.state==='play'){
  let axis=v=>Number.isFinite(v)?clip(v,-1,1):0
  m.input={talk:Number.isInteger(d.talk)?d.talk:null,x:axis(d.x),y:axis(d.y),fire:d.fire===true,tap:d.tap===true,ax:axis(d.ax),ay:axis(d.ay)}
  if(m.input.fire&&m.input.tap){
   if(m.p.hp>0)m.tap={ax:m.input.ax,ay:m.input.ay,until:now+150}
   m.input.fire=false
  }else if(m.input.fire)m.tap=null
  if(d.seq===m.seq+1){
   m.seq=d.seq;action(r,m,d.action)
  }
 }
 return {...snapshot(r,m,d.rev,compact),ack:m.seq}
}
function tick(){
  let now=Date.now()
  for(let r of rooms.values()){
   for(let [key,m] of r.members)if(now-m.seen>60000)handle({op:'leave',code:r.code,token:key})
   if(!r.members.size)rooms.delete(r.code)
   else step(r,1/30,now)
  }
}
// A reserved reconnect slot is not an online player. Keep rooms.size for
// deploy checks, including completed rooms that clients haven't left yet.
function activity(now=Date.now()){
 let activeRooms=0,players=0
 for(const r of rooms.values()){
  if(r.state!=='play')continue
  const n=recent(r,now).length
  if(n)activeRooms++
  players+=n
 }
 return {rooms:rooms.size,activeRooms,players}
}
return {handle,rooms,step,tick,activity}
}
if(typeof module!=='undefined')module.exports=createRooms
