'use strict'
// A match is simulated by the room owner, never by individual guests.
const Arena=(()=>{
 const {random,move,clip,dist,blocked}=typeof module==='undefined'?zoneCore:require('./core')
 const size=720,goal=10
 function generate(seed){
  const rand=random(seed),boxes=[],loot=[],z=[]
  const kinds=Array.from({length:36},(_,i)=>['ammo','rifle','grenade','stick','med'][i%5])
  for(let i=kinds.length-1;i>0;i--){
   const j=Math.floor(rand()*(i+1))
   ;[kinds[i],kinds[j]]=[kinds[j],kinds[i]]
  }
  const w={seed,size,p:{wood:0,n:0},arena:true,boxes,loot,z,time:0,houses:[],trees:[],trophies:[],bombs:[]}
  for(let i=0;i<6;i++)for(let j=0;j<6;j++){
   const x=60+i*120,y=60+j*120,vertical=(i+j)%2
   boxes.push({x,y,rx:vertical?14:38,ry:vertical?38:14,color:Math.floor(rand()*4)})
   const kind=kinds.pop()
   loot.push({x:x+(vertical?rand()<.5?33:-33:0),y:y+(vertical?0:rand()<.5?33:-33),kind})
  }
  for(let i=0;i<9;i++)z.push({x:120+i%3*240,y:120+Math.floor(i/3)*240,hp:60,cd:0})
  return w
 }
 // Slab intersections also clip flashlight rays and blast damage at cover.
 function ray(w,p,dx,dy,len){
  const ix=1/(dx||1e-8),iy=1/(dy||1e-8)
  for(const b of w.boxes){
   const x=(b.x-p.x)*ix,y=(b.y-p.y)*iy,a=(b.rx+3)*Math.abs(ix),h=(b.ry+2)*Math.abs(iy)
   const start=Math.max(x-a,y-h,0)
   if(start<=Math.min(x+a,y+h)&&start<len)len=start
  }
  return len
 }
 function visible(w,p,q){
  const d=dist(p,q)
  return d<1||ray(w,p,(q.x-p.x)/d,(q.y-p.y)/d,d)>=d
 }
 function spawn(w,p,others){
  let best=-1,spot
  for(let j=0;j<16;j++){
   const i=(j+p.id-1)%16,o={x:90+i%4*180,y:90+Math.floor(i/4)*180}
   if(blocked(w,o))continue
   const gap=Math.min(250,...others.filter(a=>a!==p&&a.hp>0).map(a=>dist(a,o)),...w.z.map(a=>dist(a,o)))
   if(gap>best){best=gap;spot=o}
  }
  p.perks??={health:0,run:0,shoot:0}
  p.points??=0
  Object.assign(p,spot,{hp:100+p.perks.health*10,face:1,cd:0,ammo:14,grenades:1,rifle:false,stick:false,
   light:true,lookX:1,lookY:0,shield:w.time+3,food:100,score:p.score||0,level:p.level||1,xp:p.xp||0})
  delete p.shot
 }
 function aimAt(p,{x=0,y=0,ax=0,ay=0}){
  const aim=Math.hypot(ax,ay)>.01,dirX=aim?ax:x,dirY=aim?ay:y,len=Math.hypot(dirX,dirY)
  if(len>.01){p.lookX=dirX/len;p.lookY=dirY/len;if(dirX)p.face=Math.sign(dirX)}
  return aim
 }
 function command(w,p,cmd,input={}){
  if(typeof cmd==='string'&&cmd.startsWith('perk:')){
   const skill=cmd.slice(5)
   if(!p.points||!Object.hasOwn(p.perks,skill))return 'Нет доступного улучшения'
   p.points--;p.perks[skill]++
   if(skill==='health')p.hp+=10
   return 'Навык улучшен'
  }
  if(cmd==='light'){p.light=!p.light;return p.light?'Фонарь включён':'Фонарь выключен'}
  if(cmd==='grenade'){
   if(!p.grenades)return 'Нет гранат'
   if(p.nextThrow>w.time)return 'Подожди перед броском'
   aimAt(p,input)
   const x=p.lookX,y=p.lookY
   const edge=(pos,dir)=>dir>0?(size-4-pos)/dir:dir<0?(4-pos)/dir:Infinity
   const len=Math.max(0,Math.min(ray(w,p,x,y,93)-2,edge(p.x,x),edge(p.y,y)))
   p.shield=0;p.grenades--;p.nextThrow=w.time+1
   w.bombs.push({x:clip(p.x+x*len,4,size-4),y:clip(p.y+y*len,4,size-4),owner:p.id,at:w.time+1.25})
   return 'Граната!'
  }
 }
 function tick(r,live,dt,now,tell){
  const w=r.world
  w.time+=dt
  const players=live.map(m=>m.p)
  function damage(q,amount,attacker){
   if(r.winner||q.hp<=0||q.shield>w.time)return
   q.hp=Math.max(0,q.hp-amount)
   if(q.hp)return
   if(q.id){
    const victim=live.find(m=>m.p===q)
    victim.respawn=w.time+4
    tell(victim,attacker&&q!==attacker?'Тебя победил '+attacker.nick:'Возвращение через 4 с')
   }
   if(!attacker||q===attacker)return
   if(q.id){
    attacker.score++
    if(attacker.score>=goal&&!r.winner){r.winner=attacker.nick;r.state='won'}
   }
   const gain=attacker.level<5?(q.id?3:1):0
   attacker.xp+=gain
   const earned=attacker.xp>=5&&attacker.level<5
   if(earned){attacker.level++;attacker.xp-=5;attacker.points++}
   const result=q.id?'Победа над '+q.nick:'Заражённый повержен'
   tell(live.find(m=>m.p===attacker),earned?'Новый уровень · Выбери навык':result+(gain?' · +'+gain+' XP':''))
  }
  for(const m of live){
   const p=m.p
   if(p.hp<=0){
    if(w.time>=m.respawn)spawn(w,p,players)
    continue
   }
   if(p.shot?.until<w.time)delete p.shot
   const input=now-m.seen<450?m.input:{}
   const {x=0,y=0}=input
   const speed=dt*(66+4*p.perks.run)/Math.max(1,Math.hypot(x,y))
   move(w,p,x*speed,y*speed)
   const aim=aimAt(p,input)
   for(const o of w.loot){
    if(o.until>w.time||dist(p,o)>12)continue
    if(o.kind==='rifle'){p.rifle=true;p.ammo+=16}
    if(o.kind==='ammo')p.ammo+=12
    if(o.kind==='grenade')p.grenades++
    if(o.kind==='stick'){
     if(p.stick)continue
     p.stick=true
    }
    if(o.kind==='med'){
     const max=100+p.perks.health*10
     if(p.hp>=max)continue
     p.hp=Math.min(max,p.hp+40)
    }
    tell(m,{rifle:'Карабин',ammo:'+12 патронов',stick:'Палка · дальний удар',med:'Аптечка',grenade:'+1 граната'}[o.kind])
    o.until=w.time+35
   }
   p.cd-=dt
   if(!input.fire)continue
   if(input.tap)input.fire=false
   if(p.cd>0)continue
   const melee=!p.ammo
   let reach=melee?(p.stick?29:17):p.rifle?156:108,hit
   // Aim tolerance cannot bend a shot around the corner of a container.
   if(aim)reach=ray(w,p,p.lookX,p.lookY,reach)
   for(const q of [...players,...w.z]){
    if(q===p||q.hp<=0||q.shield>w.time)continue
    const a=q.x-p.x,b=q.y-p.y,d=Math.hypot(a,b)
    if(d>reach||(!aim&&d>32&&(!p.light||a*p.lookX+b*p.lookY<d*.8)))continue
    if(aim&&(a*p.lookX+b*p.lookY<0||Math.abs(a*p.lookY-b*p.lookX)>7))continue
    if(visible(w,p,q)){hit=q;reach=d}
   }
   if(!melee)p.ammo--
   p.cd=(melee?.45:p.rifle?.2:.31)/(1+.12*p.perks.shoot)
   p.shield=0
   if(hit){
    damage(hit,melee?p.stick?55:33:p.rifle?40:26,p)
    p.shot={x:hit.x,y:hit.y,until:w.time+.13}
    if(r.winner)return
   }else{
    if(!aim)reach=ray(w,p,p.lookX,p.lookY,reach)
    p.shot={x:p.x+p.lookX*reach,y:p.y+p.lookY*reach,until:w.time+.13}
   }
  }
  for(const b of w.bombs)if(!b.burst&&w.time>=b.at){
   b.burst=true
   for(const q of [...players,...w.z])if(dist(q,b)<51&&visible(w,b,q)){
    damage(q,Math.ceil(135-dist(q,b)*2),players.find(o=>o.id===b.owner))
    if(r.winner)return
   }
  }
  w.bombs=w.bombs.filter(b=>w.time<b.at+.32)
  w.z=w.z.filter(z=>z.hp>0)
  // Every 20 seconds, let another infected enter from a distant loading bay.
  if(w.z.length<9&&w.time>=(w.reinforce??20)){
   w.reinforce=w.time+20
   for(const [x,y] of [[12,360],[360,12],[708,360],[360,708]]){
    const o={x,y,hp:60,cd:0}
    if(players.every(p=>dist(p,o)>110)&&w.z.every(z=>dist(z,o)>24)){w.z.push(o);break}
   }
  }
  for(const z of w.z){
   z.cd-=dt
   let target,d=122
   for(const p of players)if(p.hp>0&&p.shield<=w.time&&dist(z,p)<d&&visible(w,z,p)){target=p;d=dist(z,p)}
   if(!target)continue
   if(d>9)move(w,z,dt*22*(target.x-z.x)/d,dt*22*(target.y-z.y)/d,true)
   else if(z.cd<=0){damage(target,12);z.cd=1}
  }
 }
 return {generate,spawn,command,tick,goal,ray,visible}
})()
if(typeof module!=='undefined')module.exports=Arena
