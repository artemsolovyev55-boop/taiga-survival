'use strict'
// Shared simulation. The same rules run locally or on the room server.
const Zone=(()=>{
 const {Winter,Crew,Field,fireWeapon,inside,move,clearShot,dist,clip,random,blocked,unstick,trainSite,inDoorPath,touchesSite}=typeof module==='undefined'?zoneCore:require('./core')
 const size=2400
 const people=[
  {x:1240,y:1200,name:'Марта',role:'Старшая смены',color:'#f5ad43'},
  {x:1040,y:1100,name:'Ян',role:'Электрик',color:'#69d8dc'},
  {x:1390,y:1050,name:'Рута',role:'Агроном',color:'#f58278'}
 ]
 const amanda={name:'Аманда',role:'Радистка',color:'#b8a1ff'}
 const train=trainSite
 const posts=s=>[...people,s.radioPost]
 const residents=w=>[...people,amanda].map((person,i)=>({...person,...(w.zone.workers?.[i]||posts(w.zone)[i])}))
 function workSide(w,site,job){
  if(!site)return
  // Put the tool next to the object, without standing on its collision box.
  for(const [x,y] of [[22,0],[-22,0],[22,9],[-22,9],[22,-9],[-22,-9]]){
   const q=Crew.point(site,x,y,job)
   if(!blocked(w,q,true)&&clearShot(w,q,{x:site.x+Math.sign(x)*20,y:site.y})){
    return {...q,face:-Math.sign(x),site}
   }
  }
 }
 function shifts(w,group,dt){
  const s=w.zone,stations=posts(s),night=s.clock<60||s.clock>=195
  const staff=s.workers??=stations.map(Crew.actor)
  for(const [i,a] of staff.entries()){
   const post=stations[i],at=(...args)=>Crew.point(post,...args)
   const speaker=group.find(({p,input})=>input.talk===i&&p.hp>0&&near(p,a,34))?.p
   let route
   if(i===0){
    route=[at(17,-25,'watch'),at(-22,-29,'notes',2),{...at(-16,19,night?'watch':'carry',2),carry:!night},at(0,0,'notes',2)]
   }else if(i===1){
    const gen=a.next===2&&near(post,s.gen,310)?s.gen:null
    route=[at(-23,5,'repair',3.4),at(0,0,'carry',1),
     workSide(w,gen,s.power?'check':'repair')||at(25,-12,'check'),at(0,0,'notes',2)]
   }else if(i===2){
    // Visit one planted bed per round. Water only on arrival, never per frame.
    const bed=a.next===2&&best(post,s.beds.filter(b=>b.growth>=0&&b.growth<60&&near(post,b,310)))
    route=[at(-22,8,night?'notes':'seedlings'),at(0,0,'carry',1),
     workSide(w,bed,'water')||at(22,-12,night?'watch':'notes'),at(0,0,'notes',2)]
   }else{
    route=[at(32,-12,'radio'),at(51,9,s.flight===1||s.flight===2?'watch':'signal',2),
     at(0,0,'radio',3),at(-13,-15,'notes',2)]
   }
   const done=Crew.step(w,a,route,dt,speaker)
   if(i===2&&done?.job==='water'&&done.site){
    const b=done.site
    if(b&&b.growth>=0&&b.growth<60)b.growth=Math.min(60,b.growth+5)
   }
  }
 }
 // Keep the original random stream and respect camps built before 1.2.2f.
 function placeFlight(w){
  const s=w.zone
  if(s.crash)return
  const built=[...s.beds,...s.fences,...(s.gen?[s.gen]:[])]
  function free(x,y,rx,ry){
   const close=(o,a,b)=>Math.abs(o.x-x)<rx+a&&Math.abs(o.y-y)<ry+b
   return !w.houses.some(h=>close(h,50,75))&&!built.some(o=>close(o,24,20))
  }
  const pick=(sites,rx,ry)=>{
   for(const [x,y] of sites)if(free(x,y,rx,ry))return {x,y}
   // A legacy save may have occupied the preferred clearings.
   for(let y=900;y<2100;y+=50)for(let x=650;x<2100;x+=50){
    if(free(x,y,rx,ry)&&[...people,s.radioPost,w.p].every(o=>!o||dist(o,{x,y})>rx+70))return {x,y}
   }
  }
  s.radioPost=pick([[1330,1200],[1200,1330],[975,1200],[1200,1000],[1510,1200],[1200,1510]],22,22)
  s.crash=pick([[1490,1270],[920,1270],[1470,1440],[930,1440],[1490,925],[925,915]],98,62)
  s.beacon={x:s.crash.x+70,y:s.crash.y+43}
  s.flight=0
  const clear=o=>near(o,s.radioPost,25)||(Math.abs(o.x-s.crash.x)<103&&Math.abs(o.y-s.crash.y)<72)
  for(const t of w.trees)if(clear(t))t.removed=true
  w.junk=w.junk.filter(o=>!clear(o))
 }
 function flightPoint(s){
  if(s.flight===1)return {x:s.crash.x+20,y:s.crash.y+14}
  return s.flight===2?s.beacon:s.workers?.[3]||s.radioPost
 }
 function flightNear(s,p){return s.flight<4&&near(p,flightPoint(s),s.flight===1?32:s.flight===2?26:31)}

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
  Object.assign(p,{pack:p.pack||0,x:1200+(id-1)*9,y:1200,hp:100,food:100,ammo:Math.max(p.ammo||0,24),cd:0,face:1,
   cans:2,kits:1,seeds:3,veg:0,points:1,skills:{run:0,farm:0,shoot:0,axe:0},xp:0,rounds:[0,0,0],track:-1,wood:0,n:0})
  delete p.shot;delete p.lookX;delete p.lookY
  return p
 }
 // Keep the player's gear. Starting supplies may only fill remaining space.
 function enterChapter(p,previous,id=1){
  const {pack=0,ammo=0,cans=0,kits=0,sleepingBag=false,temp=36.6}=previous
  initPlayer(p,id)
  Object.assign(p,{pack,ammo,cans,kits,seeds:0,sleepingBag,temp,restUntil:0})
  for(const [k,n] of [['seeds',3],['ammo',24],['cans',2],['kits',1]]){
   if(p[k]<n)Field.give(p,k,n-p[k])
  }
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
  placeFlight(w)
  settle(w)
  Field.init(w)
  return w
 }
 function settle(w){
  for(const t of w.trees)if(w.houses.some(h=>inDoorPath(t,h)))t.removed=true
  const staff=w.zone.workers??=posts(w.zone).map(Crew.actor)
  for(const worker of staff)unstick(w,worker,true)
  unstick(w,w.p)
  for(const z of w.z)unstick(w,z,true)
  for(const t of w.trophies||[])unstick(w,t,true)
  // Resolve only after consuming all random draws so client/server indices stay stable.
  for(const d of w.drops)if(!d.used)unstick(w,d,true)
 }
 const weather=w=>Math.floor((w.zone.clock-80+240*w.zone.day)/60)%4
 const climate=['Ясно','Снегопад','Туман','Холод']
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
  if(s.stage===2&&(s.harvest>0||s.beds.some(b=>b.growth>=0)))s.stage=3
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
  if(w.winter?.camps.some(o=>overlaps(o,17,12))||h.x<a+6||h.y<b+6||h.x>size-a-6||h.y>size-b-6||
    w.houses.some(o=>overlaps(o,43,38))||[...people,train,s.radioPost,s.beacon].some(o=>overlaps(o,20,20))||overlaps(s.crash,67,38)||
    [...s.beds,...(s.gen?[s.gen]:[])].some(o=>overlaps(o,14,12))||s.fences.some(o=>overlaps(o,19,6))||
    s.workers.some(o=>touchesSite(o,h,type))||
    players.some(o=>o!==p&&(overlaps(o,3,2)||touchesSite(o,h,type)))||
    w.z.some(o=>overlaps(o,1,1)||touchesSite(o,h,type)))reason='Место занято'
  if(!house&&w.houses.some(o=>Math.abs(h.x-o.x)<a+16&&h.y>o.y&&h.y<o.y+71))
   reason='Оставь проход к двери'
  if(Math.abs(h.x-train.x)<a+68&&h.y>train.y-32-b&&h.y<train.y+11+b)
   reason='Здесь стоит вагон'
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
 function vaultTarget(w,p,f){
  if(!f||Math.abs(p.x-f.x)>20||Math.abs(p.y-f.y)>21)return null
  const side=p.y<f.y?1:-1,y=f.y+(side>0?10:-14)
  for(let j=p.y;side*(y-j)>=0;j+=side){
   if(blocked(w,{x:p.x,y:j},false,f))return null
  }
  if(y<6||y>size-6||blocked(w,{x:p.x,y}))return null
  return {x:p.x,y}
 }
 function nearby(w,p){
  const s=w.zone,h=w.houses.find(o=>inside(p,o))
  if(h)return h.base?{cmd:'sleep',label:'Спать до утра'}:null
  if(s.flight===1&&flightNear(s,p))return {cmd:'crash',label:'Осмотреть кабину'}
  if(s.flight===2&&flightNear(s,p))return {cmd:'beacon',label:'Проверить сигнал'}
  if(near(p,train,38))return {cmd:'train',label:'Самописец'}
  const f=best(p,s.fences)
  const b=best(p,s.beds)
  const staff=residents(w),npc=best(p,staff),i=staff.indexOf(npc)
  const talk=near(p,npc,i===3?26:28)?{cmd:i===3?'amanda':'npc:'+i,label:npc.name+' · Говорить'}:null
  // Prefer a nearer interactive object when an NPC is working next to it.
  if(talk&&![b,s.power?null:s.gen,f].some(o=>o&&dist(o,p)<dist(npc,p)))return talk
  if(f&&(!b||dist(p,f)<dist(p,b))&&(s.power||!s.gen||dist(p,f)<dist(p,s.gen))&&vaultTarget(w,p,f))
   return {cmd:'vault:'+s.fences.indexOf(f)+':'+(p.y<f.y?'north':'south'),label:'Перелезть'}
  if(near(p,s.gen,29)&&!s.power&&(!near(p,b,24)||dist(p,s.gen)<dist(p,b)))
   return {cmd:'link',label:'Подключить'}
  if(near(p,b,24)){
   const verb=b.growth<0?'plant':b.growth>=60?'harvest':'inspect'
   return {cmd:verb+':'+s.beds.indexOf(b),label:verb==='plant'?'Посадить':verb==='harvest'?'Собрать':'Рост '+Math.floor(b.growth*100/60)+'%'}
  }
  return talk
 }
 function covered(o,site,type){
  return touchesSite(o,site,type)||(type==='house'?inside(o,site,9):dist(o,site)<19)
 }
 function action(w,p,cmd,players=[p]){
  if(p.hp<=0||typeof cmd!=='string')return ''
  const reply=Winter.action(w,p,cmd)||Field.action(w,p,cmd)
  if(reply)return reply
  const s=w.zone,stock=s.stock,[verb,arg,round]=cmd.split(':'),i=Number(arg)
  const pay=key=>{
   const entries=Object.entries(costs[key])
   if(entries.some(([k,v])=>(stock[k]??p[k])<v))return false
   for(const [k,v] of entries)(Object.hasOwn(stock,k)?stock:p)[k]-=v
   return true
  }
  const ok=msg=>{advance(w,players);return msg}
  const h=w.houses.find(o=>inside(p,o))
  if(verb==='vault'&&!h&&Number.isInteger(i)){
   const f=s.fences[i],q=vaultTarget(w,p,f)
   if(!q||round!==(p.y<f.y?'north':'south'))return 'Нет места за забором'
   Object.assign(p,q)
   return 'Через забор'
  }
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
   const cover=o=>covered(o,site,arg)
   for(const t of w.trees)if(cover(t)||(arg==='house'&&inDoorPath(t,site)))t.removed=true
   for(const d of w.drops)if(cover(d))d.used=true
   for(const t of w.trophies)unstick(w,t,true)
   w.rev++
   return ok(titles[arg]+' · Готово')
  }
  if(verb==='craft'&&['rifle','ammo','wire','seeds'].includes(arg)){
   if(arg==='rifle'&&p.rifle)return 'Карабин уже есть'
   if(arg==='ammo'&&!Field.fits(p,{ammo:p.ammo+8})||
      arg==='seeds'&&p.veg&&!Field.fits(p,{seeds:p.seeds+3,veg:p.veg-1}))return 'Рюкзак полон'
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
  if(verb==='flight'){
   if(arg!==String(s.flight)||s.flight>=4)return 'Команда уже выполнила этот этап'
   if(h||!flightNear(s,p))return 'Подойди ближе к цели'
   s.flight++
   if(s.flight===4){
    stock.metal+=4;stock.wire+=2
    for(const o of players){
     experience(o,10)
     if(o.track===3)o.track=-1
    }
    return 'Борт 07 · +1 очко умений каждому, на склад +4 металла и +2 кабеля'
   }
   p.track=3
   return ['','Найди разбитый вертолёт','Иди по следам к маяку','Вернись к Аманде с записью'][s.flight]
  }
  if(verb==='track'&&Number.isInteger(i)&&i>=-1&&(i<3||i===3&&s.flight<4)){
   p.track=i;return 'Цель отмечена'
  }
  if(verb==='job'&&Number.isInteger(i)&&i>=0&&i<people.length&&near(p,s.workers[i],31)&&!h){
   // The request is tied to the offer the player saw, not whatever comes next.
   if(round!==String(p.rounds[i]))return 'Поручение уже сменилось'
   const [,k,n]=jobs[job(w.seed,i,p.rounds[i])]
   if(p[k]<n)return 'Собери припасы для задания'
   p[k]-=n;p.rounds[i]++;experience(p,10);stock.metal+=2;stock.wire++
   if(p.track===i)p.track=-1
   return 'Награда · +1 умение, +2 металла, +1 кабель'
  }
  if(cmd==='marta'&&near(p,s.workers[0],31)&&!h){
   if(s.stage===0){
    s.stage=1
    return ok(home(w)?'Марта приняла лагерь · Задание обновлено':'Найди место для дома')
   }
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
    p.seeds--;bed.growth=0;bed.bonus=p.skills.farm;return ok('Посажено · Снегопад ускоряет рост')
   }
   if(bed.growth<60)return 'До урожая около '+Math.ceil((60-bed.growth)/growthRate(w,bed))+' с'
   if(verb!=='harvest')return 'Урожай созрел'
   const amount=3+(bed.bonus??0)
   if(!Field.fits(p,{veg:p.veg+amount,seeds:p.seeds+2}))return 'Освободи место в рюкзаке'
   bed.growth=-1;p.veg+=amount;p.seeds+=2;s.harvest++;experience(p,4)
   return ok('Овощи +'+amount+' · Семена +2')
  }
  if(verb==='sleep'&&h?.base){
   // Simultaneous requests must all refer to the same night, including after midnight.
   if(i!==(s.nights??0))return 'Команда уже отдохнула'
   if(!s.power)return 'Сначала проведи электричество'
   if(players.some(o=>o.hp>0&&!inside(o,h)))return 'Для сна соберите команду в доме'
   if(players.some(o=>o.hp>0&&o.food<15))return 'Перед сном поешьте'
   if(s.clock>=80){s.day++;renew(w,players)}
   s.nights=i+1;s.clock=80;s.slept=true
   for(const b of s.beds)if(b.growth>=0)b.growth=60
   for(const o of players)if(o.hp>0){o.hp=100;o.temp=36.6;o.food-=15}
   return ok('Утро · День '+s.day+' · Урожай созрел')
  }
  if(cmd==='train'&&near(p,train,38)){
   if(s.stage!==7)return s.stage<7?'Сначала обустрой лагерь':'Запись уже найдена'
   s.stage=8;return 'Кассета у тебя · Вернись к Марте'
  }
  return 'Действие недоступно'
 }
 function refreshDrops(w,renewLoot){
  const s=w.zone
  for(const d of w.drops){
   if(!renewLoot&&d.used)continue
   d.used=w.houses.some(h=>covered(d,h,'house'))||s.beds.some(o=>covered(d,o,'bed'))||
    s.fences.some(o=>covered(d,o,'fence'))||!!(s.gen&&covered(d,s.gen,'gen'))
  }
 }
 function restore(w){
  // Reconcile older saves without spawning collected loot or advancing time.
  // A generator placed right against an old doorstep could seal the only exit.
  w.p.veg??=0
  const g=w.zone.gen
  if(g)for(const h of w.houses){
   if(inDoorPath(g,h)&&Math.abs(g.x-h.x)<23&&g.y<h.y+56)g.y=h.y+56
  }
  placeFlight(w)
  Field.init(w)
  advance(w,[w.p])
  refreshDrops(w,false)
  settle(w)
 }
 function renew(w,players){
  Field.patrols(w,players)
  Winter.regrow(w)
  refreshDrops(w,true)
  settle(w)
  w.rev++
 }
 function tick(w,group,dt){
  const s=w.zone,weatherId=weather(w),base=home(w)
  w.time+=dt;s.clock+=dt
  if(s.clock>=240){s.clock-=240;s.day++;renew(w,group.map(a=>a.p))}
  if(base&&s.clock>=195&&s.clock-dt<195&&w.z.length<180){
   const side=base.y>size-120?-1:1
   for(let j=-2;j<=2;j++){
    const z={x:base.x+j*22,y:base.y+side*90,hp:2,cd:0}
    if(!blocked(w,z,true))w.z.push(z)
   }
   for(const a of group)a.notify('Сумерки · Заражённые у дома')
  }
  for(const b of s.beds)if(b.growth>=0)b.growth=Math.min(60,b.growth+dt*growthRate(w,b))
  shifts(w,group,dt)
  const exposed=[]
  for(const {p,input,notify} of group){
   const {x=0,y=0}=input
   if(p.hp<=0){
    p.wait-=dt
    if(p.wait<=0){
     Object.assign(p,{x:base?.x??1200,y:base?.y??1200,hp:80,food:70,wait:0,temp:36.6,restUntil:0})
     if(p.ammo<8)Field.resupply(w,p,8-p.ammo)
     unstick(w,p)
    }
    continue
   }
   const speed=dt*61*(1+p.skills.run*.12)*(weatherId===1?.83:1)/Math.max(1,Math.hypot(x,y))
   if(x)p.face=Math.sign(x)
   move(w,p,x*speed,y*speed)
   const h=w.houses.find(o=>inside(p,o)),safe=h||s.workers.some(o=>near(p,o,30))
   if(!safe)exposed.push(p)
   const warm=s.power&&near(p,base,88)
   if(h?.base&&p.food>0)p.hp=Math.min(100,p.hp+dt*(warm?5:1))
   p.food=Math.max(0,p.food-dt*(weatherId===3&&!warm&&!h ? .53 : .26))
   if(!p.food)p.hp-=dt
   Winter.tick(w,p,dt,notify,weatherId===3||weatherId===1)
   // Keep one pickup per tick, skipping stacks that can't fit in the pack.
   let full=false
   for(const item of h?h.loot:w.drops){
    if(item.used||Math.abs(item.x-p.x)>13||!near(p,item,h?12:13))continue
    const k=h?['','ammo','cans','kits','metal'][item.k]:item.k,q=item.q||(k==='ammo'?8:k==='metal'?2:1)
    if(Object.hasOwn(s.stock,k))s.stock[k]+=q
    else if(!Field.give(p,k,q)){full=true;continue}
    if(h)h.loot.splice(h.loot.indexOf(item),1)
    else item.used=true
    w.rev++;experience(p,1);notify(labels[k]+' +'+q)
    full=false
    break
   }
   if(full&&!(p.fullUntil>w.time)){
    p.fullUntil=w.time+3;notify('Рюкзак полон')
   }
   p.cd-=dt
   const kill=fireWeapon(w,p,input,false,weatherId===2)
   if(kill)experience(p,kill.renegade?6:3)
  }
  for(const z of w.z){
   if(z.renegade){Field.fight(w,z,exposed,dt,weatherId===2);continue}
   const p=best(z,exposed)
   if(!p||!near(p,z,105))continue
   const d=dist(p,z)
   z.cd-=dt
   if(d>8)move(w,z,(p.x-z.x)/d*dt*22,(p.y-z.y)/d*dt*22,true)
   if(d<10&&z.cd<=0&&clearShot(w,p,z)){p.hp-=10;z.cd=1}
  }
  for(const {p} of group)if(p.hp<=0&&!(p.wait>0)){p.hp=0;p.wait=5}
 }
 return {size,people,amanda,residents,flightPoint,train,labels,titles,costs,skills,jobs,job,initPlayer,enterChapter,generate,weather,climate,home,near,best,plan,nearby,harvestGoal,action,tick,restore}
})()
if(typeof module!=='undefined')module.exports=Zone
