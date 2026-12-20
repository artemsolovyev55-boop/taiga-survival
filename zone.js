'use strict'
// Shared simulation. The same rules run locally or on the room server.
const Zone=(()=>{
 const {inside,move,clearShot,dist,clip,random}=typeof module==='undefined'?zoneCore:require('./core')
 const size=2400
 const people=[
  {x:1240,y:1200,name:'Марта',role:'Старшая смены',color:'#f5ad43'},
  {x:1040,y:1100,name:'Ян',role:'Электрик',color:'#69d8dc'},
  {x:1390,y:1050,name:'Рута',role:'Агроном',color:'#f58278'}
 ]
 const train={x:1640,y:800,name:'Вагон № 7'}
 const labels={wood:'Дерево',metal:'Металл',wire:'Кабель',seeds:'Семена',veg:'Овощи',kits:'Аптечки',cans:'Консервы',ammo:'Патроны'}
 const costs={house:{wood:6},bed:{wood:2},fence:{wood:2},gen:{metal:4,wood:2},link:{wire:2},ammo:{metal:1},rifle:{metal:4,wood:2},wire:{metal:1},seeds:{veg:1}}
 const titles={house:'Дом',bed:'Грядка',fence:'Забор',gen:'Генератор',link:'Проводка',ammo:'8 патронов',rifle:'Карабин',wire:'Кабель',seeds:'3 семени'}
 const skills={run:'Бег',farm:'Огород',shoot:'Стрельба',axe:'Лесоруб'}
 const jobs=[
  ['В дорогу','cans',2,'Дальняя группа сутки без еды. Отложи пару банок.'],
  ['Перевязочная','kits',1,'Под прессом нашли живого. Нужна аптечка.'],
  ['Запас на посту','ammo',12,'На южном посту остались одни ножи.'],
  ['Теплица','veg',3,'Принеси свежих овощей. Оставим лучшие плоды на семена.'],
  ['Посевная','seeds',2,'У нас есть земля и вода. Осталось найти семена.'],
  ['Вторая смена','veg',2,'Для ночной смены варим суп. Выручишь с овощами?'],
  ['Сигнальные выстрелы','ammo',6,'Если к проходной выйдут люди, дадим три двойных выстрела.'],
  ['Обожжённые руки','kits',2,'Рванул аккумулятор. Помоги ребятам из мастерской.'],
  ['Зимний запас','cans',3,'До следующей поставки неделя. Заполним кладовую.'],
  ['Полевой лазарет','kits',2,'Отправляю группу на поиски пассажиров. Дай им две аптечки.'],
  ['На подстанцию','cans',2,'Электрики ночуют на подстанции. Передам им ужин.'],
  ['Обмен с югом','seeds',4,'Соседи обещали отдать медь за семена для теплицы.']
 ]
 // Each NPC offers four distinct jobs in a seeded, shuffled cycle.
 function job(seed,i,round){
  const cycle=Math.floor(round/4)
  const draw=random((seed^Math.imul(i+1,0x68e31da4)^Math.imul(cycle,0x9e3779b9))>>>0)
  const deck=[i,i+3,i+6,i+9]
  for(let n=3;n>0;n--){
   const j=Math.floor(draw()*(n+1)),temp=deck[n]
   deck[n]=deck[j];deck[j]=temp
  }
  return deck[round%4]
 }
 function initPlayer(p,id=1){
  Object.assign(p,{x:1200+(id-1)*9,y:1200,hp:100,food:100,ammo:Math.max(p.ammo||0,24),cd:0,face:1,
   cans:2,kits:1,seeds:3,veg:0,points:1,skills:{run:0,farm:0,shoot:0,axe:0},xp:0,rounds:[0,0,0],track:-1,wood:0,n:0})
  delete p.shot
  return p
 }
 function generate(seed,ending=''){
  const r=random(seed),roads=[280,760,1200,1640,2120]
  const w={seed,size,p:initPlayer({}),houses:[],trees:[],drops:[],junk:[],roads,z:[],time:0,rev:0,
   zone:{ending,stock:{wood:0,metal:0,wire:0},stage:0,clock:80,day:1,beds:[],fences:[],gen:null,power:false,slept:false,harvest:0}}
  const special=[...people,train]
  for(const x of roads)for(const y of roads){
   const h={x:x+(r()<.5?-1:1)*Math.floor(92+r()*42),y:y-74,road:y,roof:Math.floor(r()*3),loot:[]}
   if(special.some(o=>inside(o,h,50))||dist(h,w.p)<195)continue
   for(let j=0;j<4;j++)h.loot.push({x:h.x+(j%2?25:-25),y:h.y+(j<2?12:-12),k:1+Math.floor(r()*4)})
   w.houses.push(h)
  }
  const free=o=>!special.some(a=>dist(a,o)<42)&&!w.houses.some(h=>inside(o,h,13))
  for(let y=45;y<2380;y+=50)for(let x=45;x<2380;x+=50){
   const o={x:x+Math.floor(r()*30),y:y+Math.floor(r()*30)}
   if(!free(o)||dist(o,w.p)<110||roads.some(t=>Math.abs(t-o.x)<28||Math.abs(t-o.y)<28))continue
   if(r()<.4)w.trees.push({...o,kind:Math.floor(r()*3),s:24+Math.floor(r()*12)})
   else if(r()<.46)w.junk.push({...o,kind:Math.floor(r()*5)})
  }
  for(const [x,y] of [[1158,1198],[1146,1174],[1130,1207],[1198,1272],[1240,1260],[1266,1250]]){
   w.trees.push({x,y,kind:1,s:31})
  }
  w.junk.push({x:1285,y:1170,kind:0},{x:1120,y:1155,kind:1},{x:1292,y:1228,kind:2})
  const types=Object.keys(labels)
  function drop(x,y,k){
   w.drops.push({x,y,k,q:({ammo:8,metal:2,wood:2,seeds:2})[k]||1})
  }
  for(let i=0;i<680;i++){
   const x=Math.floor(30+r()*2340),y=Math.floor(30+r()*2340)
   if(free({x,y})&&dist({x,y},w.p)>115)drop(x,y,types[Math.floor(r()*types.length)])
  }
  for(const [x,y,k] of [[1168,1223,'metal'],[1250,1232,'metal'],[1295,1200,'wire'],[1140,1244,'wire'],[1190,1150,'seeds']])
   drop(x,y,k)
  for(let i=0;i<152;i++){
   const z={x:20+r()*2360,y:20+r()*2360,cd:0,hp:2}
   if(free(z)&&dist(z,w.p)>185)w.z.push(z)
  }
  for(let i=0;i<5;i++)w.z.push({x:train.x-90+i*36,y:train.y+68,cd:0,hp:2})
  return w
 }
 const weather=w=>Math.floor((w.zone.clock-80+240*w.zone.day)/60)%4
 const climate=['Ясно','Дождь','Туман','Холод']
 const home=w=>w.houses.find(h=>h.base)
 const near=(p,o,d=28)=>o&&dist(p,o)<=d
 const best=(p,list)=>list.reduce((a,b)=>a&&dist(p,a)<=dist(p,b)?a:b,null)
 function experience(p,n){
  p.xp+=n
  while(p.xp>=10){p.xp-=10;p.points++}
 }
 function advance(w,players){
  const s=w.zone,old=s.stage
  if(s.stage===1&&home(w))s.stage=2
  if(s.stage===2&&s.beds.some(b=>b.growth>=0))s.stage=3
  if(s.stage===3&&s.fences.length)s.stage=4
  if(s.stage===4&&s.power)s.stage=5
  if(s.stage===5&&s.slept)s.stage=6
  if(s.stage===6&&s.harvest)s.stage=7
  if(s.stage!==old)for(const p of players)experience(p,5*(s.stage-old))
 }
 function plan(w,p,type,players=[]){
  const s=w.zone,house=type==='house',fence=type==='fence'
  const h={x:Math.round(p.x),y:Math.round(p.y)-(house?43:23),base:true,roof:3,loot:[]}
  const a=house?47:fence?21:15,b=house?40:12
  const overlaps=(o,x,y)=>Math.abs(o.x-h.x)<a+x&&Math.abs(o.y-h.y)<b+y
  let reason=''
  if(h.x<a+6||h.y<b+6||h.x>size-a-6||h.y>size-b-6||
    w.houses.some(o=>overlaps(o,43,38))||[...people,train].some(o=>overlaps(o,20,20))||
    [...s.beds,...(s.gen?[s.gen]:[])].some(o=>overlaps(o,14,12))||s.fences.some(o=>overlaps(o,19,6))||
    players.some(o=>o!==p&&overlaps(o,3,2))||w.z.some(o=>overlaps(o,1,1)))reason='Место занято'
  if(house&&home(w))reason='Дом уже построен'
  if(!house&&(!home(w)||dist(h,home(w))>185))reason='Строй в радиусе 37 м от дома'
  if(type==='gen'&&s.gen)reason='Генератор уже установлен'
  return {h,blocked:!!reason,reason}
 }
 function harvestGoal(w,p){
  const planted=w.zone.beds.filter(b=>b.growth>=0)
  return best(p,planted.filter(b=>b.growth>=60))||best(p,planted)
 }
 function growthRate(w,b){
  return (weather(w)===1?2:1)*(1+(b.bonus||0)*.2)
 }
 function nearby(w,p){
  const s=w.zone,h=w.houses.find(o=>inside(p,o))
  if(h)return h.base?{cmd:'sleep',label:'Спать до утра'}:null
  const npc=best(p,people)
  if(near(p,npc))return {cmd:'npc:'+people.indexOf(npc),label:npc.name+' · Говорить'}
  if(near(p,train,38))return {cmd:'train',label:'Самописец'}
  const b=best(p,s.beds)
  if(near(p,s.gen,29)&&!s.power&&(!near(p,b,24)||dist(p,s.gen)<dist(p,b)))
   return {cmd:'link',label:'Подключить'}
  if(near(p,b,24)){
   const verb=b.growth<0?'plant':b.growth>=60?'harvest':'inspect'
   return {cmd:verb+':'+s.beds.indexOf(b),label:verb==='plant'?'Посадить':verb==='harvest'?'Собрать':'Рост '+Math.floor(b.growth*100/60)+'%'}
  }
  return null
 }
 function action(w,p,cmd,players=[p]){
  if(p.hp<=0||typeof cmd!=='string')return ''
  const s=w.zone,stock=s.stock,[verb,arg]=cmd.split(':'),i=Number(arg)
  const pay=key=>{
   const entries=Object.entries(costs[key])
   if(entries.some(([k,v])=>(stock[k]??p[k])<v))return false
   for(const [k,v] of entries)(Object.hasOwn(stock,k)?stock:p)[k]-=v
   return true
  }
  const ok=msg=>{advance(w,players);return msg}
  const h=w.houses.find(o=>inside(p,o))
  if(cmd==='chop'&&!h){
   const tree=best(p,w.trees.filter(t=>!t.cut&&!t.removed))
   if(!near(p,tree,24))return 'Подойди к дереву'
   tree.cut=true;stock.wood+=2+p.skills.axe;w.rev++;experience(p,1)
   return 'Дерево +'+(2+p.skills.axe)
  }
  if(verb==='build'&&['house','gen','bed','fence'].includes(arg)&&!h){
   const {h:site,reason}=plan(w,p,arg,players)
   if(reason)return reason
   if(!pay(arg))return 'Не хватает материалов'
   const {x,y}=site
   if(arg==='house')w.houses.push(site)
   if(arg==='gen')s.gen={x,y}
   if(arg==='bed')s.beds.push({x,y,growth:-1})
   if(arg==='fence')s.fences.push({x,y})
   const cover=o=>arg==='house'?inside(o,site,9):dist(o,site)<19
   for(const t of w.trees)if(cover(t))t.removed=true
   for(const d of w.drops)if(cover(d))d.used=true
   w.rev++
   return ok(titles[arg]+' · Готово')
  }
  if(verb==='craft'&&['rifle','ammo','wire','seeds'].includes(arg)){
   if(arg==='rifle'&&p.rifle)return 'Карабин уже есть'
   if(!pay(arg))return 'Не хватает материалов'
   if(arg==='rifle')p.rifle=true
   if(arg==='ammo')p.ammo+=8
   if(arg==='wire')stock.wire++
   if(arg==='seeds')p.seeds+=3
   experience(p,1);return titles[arg]+' · Готово'
  }
  if(verb==='skill'&&Object.hasOwn(skills,arg)&&p.points>0&&p.skills[arg]<3){
   p.points--;p.skills[arg]++;return skills[arg]+' +1'
  }
  if(verb==='eat'&&['cans','veg','kits'].includes(arg)){
   const key=arg==='kits'?'hp':'food'
   if(p[key]>=100||!p[arg])return 'Сейчас нельзя использовать'
   p[arg]--;p[key]=Math.min(100,p[key]+(arg==='veg'?32:45))
   return arg==='kits'?'Рана перевязана':'Сытость восстановлена'
  }
  if(verb==='track'&&Number.isInteger(i)&&i>=-1&&i<3){
   p.track=i;return 'Цель отмечена'
  }
  if(verb==='job'&&Number.isInteger(i)&&near(p,people[i])&&!h){
   const [,k,n]=jobs[job(w.seed,i,p.rounds[i])]
   if(p[k]<n)return 'Собери припасы для задания'
   p[k]-=n;p.rounds[i]++;experience(p,10);stock.metal+=2;stock.wire++
   if(p.track===i)p.track=-1
   return 'Награда · +1 умение, +2 металла, +1 кабель'
  }
  if(cmd==='marta'&&near(p,people[0])&&!h){
   if(s.stage===0){s.stage=1;return ok('Найди место для дома')}
   if(s.stage===8){s.stage=9;for(const o of players)experience(o,20);return 'Глава 2 пройдена · Свободная игра'}
  }
  if(cmd==='link'&&!s.power&&near(p,s.gen,29)&&!h){
   if(!pay('link'))return 'Нужно 2 кабеля · Крафт в рюкзаке'
   s.power=true;return ok('Дом подключён · Свет и отопление')
  }
  if(['plant','harvest','inspect'].includes(verb)&&Number.isInteger(i)&&near(p,s.beds[i],24)&&!h){
   const bed=s.beds[i]
   // Do not turn a delayed harvest from another player into a new planting.
   if(bed.growth<0){
    if(verb!=='plant')return 'Урожай уже собран'
    if(!p.seeds)return 'Нужны семена'
    p.seeds--;bed.growth=0;bed.bonus=p.skills.farm;return ok('Посажено · Дождь ускоряет рост')
   }
   if(bed.growth<60)return 'До урожая около '+Math.ceil((60-bed.growth)/growthRate(w,bed))+' с'
   if(verb!=='harvest')return 'Урожай созрел'
   bed.growth=-1;p.veg+=3+bed.bonus;p.seeds+=2;s.harvest++;experience(p,4)
   return ok('Овощи +'+(3+bed.bonus)+' · Семена +2')
  }
  if(verb==='sleep'&&h?.base){
   // Simultaneous requests must all refer to the same night, including after midnight.
   if(i!==(s.nights??0))return 'Команда уже отдохнула'
   if(!s.power)return 'Сначала проведи электричество'
   if(players.some(o=>o.hp>0&&!inside(o,h)))return 'Для сна соберите команду в доме'
   if(players.some(o=>o.hp>0&&o.food<15))return 'Перед сном поешьте'
   if(s.clock>=80){s.day++;renew(w)}
   s.nights=i+1;s.clock=80;s.slept=true
   for(const b of s.beds)if(b.growth>=0)b.growth=60
   for(const o of players)if(o.hp>0){o.hp=100;o.food-=15}
   return ok('Утро · День '+s.day+' · Урожай созрел')
  }
  if(cmd==='train'&&near(p,train,38)){
   if(s.stage!==7)return s.stage<7?'Сначала обустрой лагерь':'Запись уже найдена'
   s.stage=8;return 'Кассета у тебя · Вернись к Марте'
  }
  return 'Действие недоступно'
 }
 function renew(w){
  for(const t of w.trees)if(!t.removed)t.cut=false
  for(const d of w.drops)if(!w.houses.some(h=>inside(d,h,7)))d.used=false
  w.rev++
 }
 function tick(w,group,dt){
  const s=w.zone,weatherId=weather(w),base=home(w)
  w.time+=dt;s.clock+=dt
  if(s.clock>=240){s.clock-=240;s.day++;renew(w)}
  if(base&&s.clock>=195&&s.clock-dt<195&&w.z.length<180){
   const side=base.y>size-120?-1:1
   for(let j=-2;j<=2;j++){
    const z={x:base.x+j*22,y:base.y+side*90,hp:2,cd:0}
    if(!w.houses.some(h=>inside(z,h,6)))w.z.push(z)
   }
   for(const a of group)a.notify('Сумерки · Заражённые у дома')
  }
  for(const b of s.beds)if(b.growth>=0)b.growth=Math.min(60,b.growth+dt*growthRate(w,b))
  const exposed=[]
  for(const {p,input,notify} of group){
   const {x=0,y=0,fire=false}=input
   if(p.hp<=0){
    p.wait-=dt
    if(p.wait<=0)Object.assign(p,{x:base?.x??1200,y:base?.y??1200,hp:80,food:70,ammo:Math.max(p.ammo,8),wait:0})
    continue
   }
   const speed=dt*61*(1+p.skills.run*.12)*(weatherId===1?.83:1)/Math.max(1,Math.hypot(x,y))
   if(x)p.face=Math.sign(x)
   move(w,p,x*speed,y*speed)
   const h=w.houses.find(o=>inside(p,o)),safe=h||people.some(o=>near(p,o,30))
   if(!safe)exposed.push(p)
   const warm=s.power&&near(p,base,88)
   if(h?.base&&p.food>0)p.hp=Math.min(100,p.hp+dt*(warm?5:1))
   p.food=Math.max(0,p.food-dt*(weatherId===3&&!warm&&!h ? .53 : .26))
   if(!p.food)p.hp-=dt
   const item=h?h.loot.find(o=>near(p,o,12)):w.drops.find(o=>!o.used&&Math.abs(o.x-p.x)<13&&near(p,o,13))
   if(item){
    const k=h?['','ammo','cans','kits','metal'][item.k]:item.k,q=item.q||(k==='ammo'?8:k==='metal'?2:1)
    if(h)h.loot.splice(h.loot.indexOf(item),1)
    else item.used=true
    const bag=Object.hasOwn(s.stock,k)?s.stock:p
    bag[k]+=q;w.rev++;experience(p,1);notify(labels[k]+' +'+q)
   }
   p.cd-=dt
   if(p.shot&&p.shot.until<w.time)delete p.shot
   if(!h&&fire&&p.cd<=0){
    const range=(p.rifle?145:102)*(weatherId===2?.62:1)
    const z=best(p,w.z.filter(o=>near(p,o,range)&&clearShot(w,p,o)))
    if(z&&(p.ammo||near(p,z,18))){
     const melee=near(p,z,18)
     if(!melee)p.ammo--
     p.cd=(melee?.45:.24)/(1+p.skills.shoot*.2);p.face=Math.sign(z.x-p.x)||1
     p.shot={x:z.x,y:z.y,until:w.time+.11}
     z.hp-=p.rifle&&!melee?2:1
     if(z.hp<=0){w.z.splice(w.z.indexOf(z),1);experience(p,3);s.stock.metal++}
    }
   }
  }
  for(const z of w.z){
   const p=best(z,exposed)
   if(!p||!near(p,z,105))continue
   const d=dist(p,z)
   z.cd-=dt
   if(d>8)move(w,z,(p.x-z.x)/d*dt*22,(p.y-z.y)/d*dt*22,true)
   if(d<10&&z.cd<=0&&clearShot(w,p,z)){p.hp-=10;z.cd=1}
  }
  for(const {p} of group)if(p.hp<=0&&!(p.wait>0)){p.hp=0;p.wait=5}
 }
 return {size,people,train,labels,titles,costs,skills,jobs,job,initPlayer,generate,weather,climate,home,near,best,plan,nearby,harvestGoal,action,tick}
})()
if(typeof module!=='undefined')module.exports=Zone
