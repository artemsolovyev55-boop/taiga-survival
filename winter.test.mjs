import assert from 'node:assert/strict'
import core from './core.js'
import server from './server.js'
import Zone from './zone.js'
import Arena from './arena.js'
import createRooms from './rooms.js'

const {Winter,generateWorld,move}=core
const noop=()=>{}
for(const w of [generateWorld(712),Zone.generate(712)]){
 const {p}=w
 const stock=w.zone?.stock||w.p
 delete w.winter // migration from 1.2.2s
 Winter.tick(w,p,1,noop)
 assert.ok(p.temp<36.6&&w.winter.rolls.length>=3)
 const initial=w.winter.rolls.length
 assert.match(Winter.action(w,p,'camp:rest'),/Найди/)
 const spawn={x:p.x,y:p.y}
 Object.assign(p,w.winter.rolls[0])
 Winter.tick(w,p,.1,noop)
 assert.equal(p.sleepingBag,true)
 assert.equal(w.winter.rolls.length,initial-1)
 stock.wood=8
 assert.match(Winter.action(w,p,'camp:fire'),/Выйди/)
 Object.assign(p,spawn,{temp:34,hp:80})
 Winter.tick(w,p,1,noop)
 assert.ok(p.hp<80)
 w.trees=[];w.junk=[]
 if(w.zone){p.x=600;p.y=600}
 const cmd=(key)=>w.zone?Zone.action(w,p,'camp:'+key):Winter.action(w,p,'camp:'+key)
 assert.match(cmd('fire'),/зажжён/)
 assert.equal(stock.wood,6)
 assert.equal(Winter.warmth(w,p),'Костёр')
 assert.match(cmd('tent'),/Отойди/)
 assert.equal(stock.wood,6)
 w.time+=91
 assert.equal(Winter.warmth(w,p),'')
 cmd('fuel')
 assert.equal(stock.wood,5)
 assert.equal(Winter.warmth(w,p),'Костёр')
 p.x+=55
 assert.match(cmd('tent'),/поставлена/)
 assert.equal(stock.wood,1)
 assert.equal(Winter.warmth(w,p),'Палатка')
 const food=p.food,hp=p.hp
 cmd('rest');cmd('rest')
 assert.equal(p.food,food-10)
 for(let i=0;i<9;i++){w.time++;Winter.tick(w,p,1,noop)}
 assert.ok(p.hp>hp&&p.temp>36.5)
 const restored=JSON.parse(JSON.stringify(w))
 core.Field.init(restored)
 assert.equal(restored.winter.rolls.length,initial-1)
 assert.equal(restored.winter.camps.length,2)
}
console.log('Зима · старые сохранения, температура, поиск спальника, костёр, дрова и отдых проверены.')
const call=(op,args)=>server.handle({op,...args})
for(const mode of ['survival','mission','story','zone']){
 const host=call('create',{mode,nick:'Ян'}),{code,token}=host
 const guest=call('join',{code,nick:'Ира'})
 const r=server.rooms.get(code),w=r.world,stock=w.zone?.stock||w.p
 stock.wood=4
 const a=[...r.members.values()]
 for(const m of a)Object.assign(m.p,{x:600,y:600})
 w.trees=[];w.junk=[]
 const send=who=>call('sync',{code,token:who,seq:1,action:'camp:fire'})
 assert.equal(send(token).winter.camps.length,1)
 assert.equal(send(guest.token).winter.camps.length,1)
 assert.equal(stock.wood,2)
 server.step(r,.05,Date.now())
 assert.ok(a.every(m=>m.p.temp===36.6))
 for(const user of [host,guest])call('leave',{code,token:user.token})
}
const local=createRooms(core,Zone,{randomInt:()=>345678,tokenHex:(()=>{let id=0;return ()=>String(++id)})()})
for(const engine of [local,server]){
 const send=d=>engine.handle(d)
 for(const limit of [0,1,17,5.25,'4'])assert.ok(send({op:'create',mode:'arena',nick:'Тест',limit}).error)
 const host=send({op:'create',mode:'arena',nick:'Лиса',limit:16})
 const {code}=host,room=engine.rooms.get(code)
 const users=[host]
 for(let i=1;i<16;i++)users.push(send({op:'join',nick:'Гость'+i,code}))
 assert.equal(users.at(-1).players.length,16)
 assert.ok(send({op:'join',nick:'Лишний',code}).error)
 const all=[...room.members.values()].map(m=>m.p)
 assert.equal(new Set(all.map(p=>p.id)).size,16)
 assert.equal(new Set(all.map(p=>p.x+','+p.y)).size,16)
 assert.ok(all.every(p=>!core.blocked(room.world,p)))
 for(let i=0;i<30;i++)engine.step(room,1/30,Date.now())
 for(const {token} of users)send({op:'leave',code,token})
}
{
 const host=call('create',{mode:'arena',nick:'Лиса',limit:2})
 const {code,token}=host,guest=call('join',{code,nick:'Волк'})
 assert.ok(call('join',{code,nick:'Дым'}).error)
 const r=server.rooms.get(code),w=r.world,[a,b]=[...r.members.values()].map(m=>m.p)
 w.z=[];w.loot=[];w.time=5
 Object.assign(a,{x:60,y:25});Object.assign(b,{x:60,y:98})
 const step=()=>server.step(r,1/30,Date.now())
 const fire=()=>{a.cd=0;call('sync',{code,token,fire:true,tap:true,ay:1});step()}
 assert.ok(!Arena.visible(w,a,b))
 move(w,a,0,85)
 assert.ok(a.y<45)
 fire();assert.equal(b.hp,100)
 call('sync',{code,token,action:'grenade',seq:1})
 call('sync',{code,token,action:'grenade',seq:1})
 assert.equal(w.bombs.length,1)
 for(let i=0;i<42;i++)step()
 assert.equal(b.hp,100)
 assert.equal(a.hp,0)
 for(let i=0;i<125;i++)step()
 assert.equal(a.hp,100)
 Object.assign(a,{x:120,y:20,shield:0})
 Object.assign(b,{x:120,y:90})
 for(let i=0;i<4;i++)fire()
 assert.equal(b.hp,0);assert.equal(a.score,1)
 assert.equal(a.points,0)
 w.z=[{x:120,y:65,hp:1,cd:0},{x:120,y:70,hp:1,cd:0}]
 fire();fire()
 assert.equal(a.score,1)
 assert.equal(a.level,2)
 assert.equal(a.points,1)
 call('sync',{code,token,seq:2,action:'perk:health'})
 call('sync',{code,token,seq:3,action:'perk:health'})
 assert.equal(a.points,0)
 assert.equal(a.perks.health,1)
 assert.equal(a.hp,110)
 for(let i=0;i<125;i++)step()
 Object.assign(b,{x:120,y:90})
 fire();assert.equal(b.hp,100)
 b.shield=0;a.score=9
 for(let i=0;i<4;i++)fire()
 assert.equal(r.winner,a.nick);assert.equal(r.state,'won')
 assert.equal(a.level,2)
 for(const user of [host,guest])call('leave',{code,token:user.token})
}
console.log('Ангар · 16 мест, ограничение комнаты, попадания, укрытия, взрывы, возрождение, уровень и победа проверены.')
