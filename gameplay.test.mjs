import assert from 'node:assert/strict'
import {test} from 'node:test'
import core from './core.js'
import Zone from './zone.js'
import Arena from './arena.js'
import rooms from './rooms.js'

function game(mode){
 let id=0
 const server=rooms(core,Zone,{randomInt:()=>123456,tokenHex:()=>String(++id)})
 const {code,token}=server.handle({op:'create',mode,nick:'Лис'})
 const r=server.rooms.get(code),w=r.world,m=r.members.get(token),p=m.p
 w.z=[]
 const sync=d=>server.handle({op:'sync',code,token,...d})
 const tick=(n=1)=>{for(let i=0;i<n;i++)server.step(r,1/30,Date.now())}
 return {w,p,m,sync,tick,r,server}
}
for(const mode of ['arena','story','survival','mission','zone']){
 test(mode+' · короткое нажатие переживает следующий пакет и срабатывает один раз',()=>{
  const {p,sync,tick}=game(mode)
  const ammo=p.ammo
  p.cd=.09
  sync({fire:true,tap:true,ay:1})
  sync({x:1})
  tick(4)
  assert.equal(p.ammo,ammo-1)
  assert.ok(p.shot.y>p.y)
  tick(14)
  assert.equal(p.ammo,ammo-1)
 })
}
test('Ангар · граната использует новый прицел и сохраняет направление у границы',()=>{
 const {w,p,sync}=game('arena')
 Object.assign(p,{x:700,y:120,lookX:0,lookY:-1})
 sync({action:'grenade',seq:1,ax:1,ay:1})
 const b=w.bombs[0]
 assert.ok(b.x>p.x&&b.x<=716)
 assert.ok(Math.abs((b.x-p.x)-(b.y-p.y))<.001)
})
test('Ангар · игрок не стреляет после возрождения из старого нажатия',()=>{
 const {w,p,m,sync,tick}=game('arena')
 p.hp=0;m.respawn=w.time+.02
 sync({fire:true,tap:true,ay:1})
 tick(3)
 assert.equal(p.ammo,14)
 assert.ok(p.shield>w.time)
})
test('Ангар · после победного попадания остальные игроки не тратят боезапас',()=>{
 const {w,p,sync,tick,server,r}=game('arena')
 const other=server.handle({op:'join',code:r.code,nick:'Сова'})
 const third=server.handle({op:'join',code:r.code,nick:'Тигр'})
 const q=r.members.get(other.token).p,a=r.members.get(third.token).p
 Object.assign(p,{x:120,y:25,score:Arena.goal-1,shield:0})
 Object.assign(q,{x:120,y:70,shield:0,hp:1})
 server.handle({op:'sync',code:r.code,token:third.token,fire:true})
 sync({fire:true,ay:1})
 tick()
 assert.equal(r.winner,p.nick)
 assert.equal(a.ammo,14)
})
for(const mode of ['survival','zone']){
 test(mode+' · после смены дня под палаткой не вырастает дерево',()=>{
  const {w,p,tick}=game(mode)
  const tree=w.trees.find(t=>!t.removed)
  tree.cut=true
  core.Winter.init(w).camps.push({type:'tent',x:tree.x,y:tree.y})
  if(w.zone)w.zone.clock=239.99
  else w.time=99.99
  tick()
  assert.ok(tree.cut||tree.removed)
 })
}
test('Выживание · обновление припасов не дублирует старые предметы',()=>{
 const {w,tick}=game('survival')
 const count=w.houses.map(h=>h.loot.length)
 w.time=99.99;tick()
 assert.deepEqual(w.houses.map(h=>h.loot.length),count)
})
test('Ангар · 16 игроков, 90 секунд движения и боя без прохода сквозь контейнеры',()=>{
 const {server,r,w}=game('arena')
 const rand=core.random(173)
 for(let i=2;i<=16;i++){
  const joined=server.handle({op:'join',code:r.code,nick:'Боец'+i})
  assert.equal(joined.players.length,i)
 }
 const players=[...r.members.values()].map(m=>m.p)
 assert.equal(new Set(players.map(p=>p.x+','+p.y)).size,16)
 let frames=0,kills=0
 for(;frames<2700&&r.state==='play';frames++){
  if(frames%12===0)for(const [token,m] of r.members){
   const angle=rand()*Math.PI*2
   const cmd={op:'sync',code:r.code,token,x:Math.cos(angle),y:Math.sin(angle),fire:true}
   if(m.p.grenades&&rand()<.04)Object.assign(cmd,{action:'grenade',seq:m.seq+1})
   server.handle(cmd)
  }
  server.step(r,1/30,Date.now())
  for(const p of [...players,...w.z]){
   assert.ok(p.x>=6&&p.x<=714&&p.y>=6&&p.y<=714)
   assert.ok(!core.blocked(w,p))
   assert.ok(p.hp>=0&&Number.isFinite(p.hp))
  }
  for(const p of players)assert.ok(p.ammo>=0&&p.grenades>=0)
  kills=players.reduce((sum,p)=>sum+p.score,0)
 }
 assert.ok(frames===2700||r.winner)
 assert.ok(kills>0)
})
test('Ангар · запоздалый выстрел отменяется, удержание огня всё ещё работает',()=>{
 const {p,sync,m,r,server}=game('arena')
 p.cd=.3
 sync({fire:true,tap:true})
 const t=m.seen
 for(let i=1;i<=12;i++)server.step(r,1/30,t+i*1000/30)
 assert.equal(p.ammo,14)
 sync({fire:true})
 for(let i=0;i<12;i++)server.step(r,1/30,m.seen+i*1000/30)
 assert.equal(p.ammo,12)
})
