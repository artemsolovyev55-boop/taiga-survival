'use strict'
const yardKey='taiga-yard-v1'
let sheet='',lastSheet='',mapMark=null,bookTimer=0
const sections={items:'Рюкзак',build:'Крафт',skills:'Умения',tasks:'Задания',map:'Карта'}
const chapters2=[
 ['Встреча у проходной','Найди Марту в жёлтом капюшоне у перекрёстка. Она видела, как на свалку пришёл поезд из Северки.'],
 ['Крыша над головой','Наруби 6 брёвен. Выбери «База → Дом». Перемести чертёж джойстиком на свободную площадку, затем нажми «Строить».'],
 ['Первые всходы','Построй грядку за 2 бревна рядом с домом. Подойди к ней и нажми «Посадить». Семена уже в рюкзаке.'],
 ['Линия обороны','Поставь секцию забора у дома. Ты можешь перелезть через неё, а заражённые застрянут.'],
 ['Вернуть свет','Собери 4 металла и 2 бревна для генератора. Поставь его у дома и подключи 2 кабеля. Кабель можно сделать из металла.'],
 ['Ночная смена','Войди в дом через южную дверь. Нажми «Спать до утра». Нужно 15 сытости и все живые игроки в доме.'],
 ['Завтрак смены','Собери первый урожай на грядке. Часть семян вернётся в рюкзак. Еду можно съесть или отдать по поручению.'],
 ['Пустая кабина','Свет горит, смена накормлена. Иди на северо-восток к вагону № 7 и прочти запись самописца. Берегись заражённых.'],
 ['Голоса под землёй','Отнеси запись Марте. Пассажиры ушли в убежище под сортировочной станцией.'],
 ['Свободная игра','Глава 2 пройдена. Лагерь остаётся твоим. Обустраивай двор, развивай навыки и бери поручения Мусорщиков.']
]
function playYard(ending=''){
 const fromFirst=!!world?.chapter
 if(!fromFirst)previousSolo=world
 closeScene();closeYard();release();planning=false;mapMark=null
 let stored
 try{stored=JSON.parse(localStorage.getItem(yardKey))}catch{}
 const carried=fromFirst?p.ammo:0
 world=stored||Zone.generate(crypto.getRandomValues(new Uint32Array(1))[0],ending)
 p=world.p
 if(!stored)p.ammo=Math.max(p.ammo,carried)
 paintGround();save();start()
 if(fromFirst&&saveOK){try{localStorage.removeItem(chapterKey)}catch{}}
 $('#yardStart').textContent=yardLabel()
 if(!stored)openYard('intro')
 else say('Лагерь восстановлен · День '+world.zone.day)
}
$('#yardStart').onclick=()=>playYard()
function yardLabel(){
 try{return localStorage.getItem(yardKey)?'ПРОДОЛЖИТЬ · ГЛАВА 2':'ГЛАВА 2 · МУСОРЩИКИ'}catch{return 'ГЛАВА 2 · МУСОРЩИКИ'}
}
$('#yardStart').textContent=yardLabel()
$('#radar').onclick=()=>openYard('map')
function yardTick(dt){
 if(sheet)return
 notice-=dt;hurt-=dt;flash-=dt
 const input={x:dx+Number(!!(keys.KeyD||keys.ArrowRight))-Number(!!(keys.KeyA||keys.ArrowLeft)),
  y:dy+Number(!!(keys.KeyS||keys.ArrowDown))-Number(!!(keys.KeyW||keys.ArrowUp)),
  fire:!planning&&!!(fireTap||shot!==null||keys.Space)}
 const health=p.hp
 Zone.tick(world,[{p,input,notify:say}],dt)
 if(p.hp<health)hurt=.2
 if(p.hp<=0){planning=false;release()}
 if(p.shot){target=p.shot;flash=.05}
 fireTap=false
}
function yardCommand(cmd){
 if(!active||!world.zone||p.hp<=0)return
 if(cmd.startsWith('track:'))mapMark=null
 if(net)return queueAction(cmd)
 const msg=Zone.action(world,p,cmd)
 if(msg)say(msg,2.4)
 save()
}
function yardInteract(){
 if(sheet||planning||p.hp<=0)return
 const action=Zone.nearby(world,p)
 if(!action)return
 const cmd=action.cmd
 if(cmd.startsWith('npc:')||cmd==='train'||cmd==='sleep')openYard(cmd)
 else yardCommand(cmd)
}
function yardGoal(){
 const s=world.zone,i=p.track,h=Zone.home(world)
 const nearestDrop=k=>Zone.best(p,world.drops.filter(o=>!o.used&&o.k===k))
 const wood=()=>Zone.best(p,world.trees.filter(t=>!t.cut&&!t.removed))
 let text=chapters2[s.stage][0],point
 if(mapMark){text='Метка';point=mapMark}
 else if(i>=0){
  const [,k,q]=Zone.jobs[Zone.job(world.seed,i,p.rounds[i])]
  const done=p[k]>=q
  text=done?'К '+['Марте','Яну','Руте'][i]:Zone.labels[k]+' '+p[k]+'/'+q
  point=done?Zone.people[i]:nearestDrop(k)
 }else switch(s.stage){
  case 0:case 8: point=Zone.people[0];text='Марта';break
  case 1:case 3:case 2:{
   const need=s.stage===1?6:2
   if(s.stage===2&&s.beds.length){
    point=p.seeds?s.beds[0]:nearestDrop('seeds');text=p.seeds?'Посади семена':'Найди семена';break
   }
   if(s.stock.wood<need){text='Дерево '+s.stock.wood+'/'+need;point=wood()}
   else {text='База → '+['','Дом','Грядка','Забор'][s.stage];if(h&&!Zone.near(p,h,155))point=h}
   break
  }
  case 4:
   if(!s.gen&&s.stock.metal<4){text='Металл '+s.stock.metal+'/4';point=nearestDrop('metal')}
   else if(!s.gen&&s.stock.wood<2){text='Дерево '+s.stock.wood+'/2';point=wood()}
   else if(!s.gen){text='База → Генератор';if(!Zone.near(p,h,155))point=h}
   else if(s.stock.wire<2){text='Кабель '+s.stock.wire+'/2';point=nearestDrop('wire')}
   else {text='Проведи свет';point=s.gen}
   break
  case 5:point=h;text='Спать дома';break
  case 6:
   point=Zone.harvestGoal(world,p)
   text=point?.growth<60?'Рост '+Math.floor(point.growth*100/60)+'%':'Собери урожай';break
  case 7:point=Zone.train;text='Вагон № 7';break
 }
 const home=room()
 if(home&&((point&&!inside(point,home))||(!point&&text.startsWith('База → '))))point={x:home.x,y:home.y+39}
 else if(point===h&&h&&!home)point={x:h.x,y:h.y+34}
 return {point,text}
}
function openYard(which){
 if(!active||!world?.zone||p.hp<=0)return
 release();planning=false;sheet=which;lastSheet=''
 $('#yardOverlay').hidden=false
 $('#bookTabs').hidden=!Object.hasOwn(sections,which)
 $('#bookTabs').innerHTML=Object.entries(sections).map(([k,v])=>'<button data-ui="'+k+'" class="'+(k===which?'current':'')+'">'+v+'</button>').join('')
 $('#pages').scrollTop=0;renderYardBook()
}
function closeYard(){
 sheet='';$('#yardOverlay').hidden=true
}
$('#bookClose').onclick=closeYard
$('#book').onclick=e=>{
 const b=e.target.closest('button')
 if(!b)return
 const {ui,do:cmd,plan}=b.dataset
 if(ui)return openYard(ui)
 if(plan){
  if(room()){say('Выйди из дома');renderYardBook();return}
  closeYard();planning=plan;return
 }
 if(!cmd)return
 if(cmd==='marta'&&world.zone.stage===8){
  yardCommand(cmd)
  if(!net&&world.zone.stage===9)openYard('end')
  return
 }
 if(cmd.startsWith('track:')||cmd.startsWith('sleep:')||cmd==='marta'||cmd==='train')closeYard()
 yardCommand(cmd)
 if(sheet)renderYardBook()
}
function renderYardBook(){
 const s=world.zone,stock=s.stock,stage=s.stage
 const npc=sheet.startsWith('npc:')?Number(sheet.slice(4)):-1
 const who=Zone.people[npc]
 const story=chapters2[stage],personal=p.track
 const button=(cmd,label,primary=false,off=false)=>'<button data-do="'+cmd+'" class="'+(primary?'primary':'')+'" '+(off?'disabled':'')+'>'+label+'</button>'
 const slot=(a,b,on=false)=>'<div class="slot '+(on?'active':'')+'"><span>'+a+'</span>'+b+'</div>'
 const pic='<canvas id="face" width="32" height="32"></canvas>'
 const spread=(title,text,buttons='')=>'<div class="spread">'+pic+'<div class="side"><h2>'+title+'</h2><p>'+text+'</p><div class="strip">'+buttons+'</div></div></div>'
 const jobData=i=>Zone.jobs[Zone.job(world.seed,i,p.rounds[i])]
 const sub='<div class="sub">Склад · Дерево '+stock.wood+' / Металл '+stock.metal+' / Кабель '+stock.wire+'</div>'
 let out='',title='II  /  МУСОРЩИКИ'
 if(sheet==='intro'){
  const lead={bus:'Седьмой автобус привёз детей к воротам свалки.',town:'Жители Северки дошли сюда вдоль реки.',both:'Петька высадил у ворот и детей, и жителей Северки.'}
  title='ГЛАВА 2  /  СВАЛКА МЁРТВОЙ ЗОНЫ'
  out=spread('Мусорщики',(lead[s.ending]||'На рассвете ты переходишь границу Мёртвой зоны.')+' Из тумана выступает электричка из Северки. На всех окнах отпечатки ладоней. Снаружи. У проходной женщина в жёлтом капюшоне подаёт знак опустить оружие.','<button class="primary" data-ui="tasks">Выбрать задание</button>')
 }else if(sheet==='end'){
  out=spread('Последняя смена','Марта ставит кассету ещё раз. За стуком колёс слышны три коротких удара. Она стучит ключом по трубе. Снизу отвечают. «Это наш сигнал. Там живые. И кто-то держит люк с той стороны».','<button data-ui="tasks">Свободная игра</button>')
 }else if(sheet==='train'){
  out=spread('Вагон № 7',stage>=7?'«Я вывел пассажиров под землю. Двери вагона заблокировал снаружи. Машиниста укусили, состав ушёл под уклон. Марта, если слышишь, не открывай северный люк». В конце записи три удара.':'Самописец обесточен. Сначала наладь питание и подготовь лагерь для спасённых.',stage===7?button('train','Взять кассету',true):'')
 }else if(sheet==='sleep'){
  out=spread('Ночлег',s.power?'Ночь пройдёт до 08:00. Урожай созреет, здоровье восстановится. Каждый потратит 15 сытости. Вся команда должна быть в доме.':'В доме слишком холодно. Поставь рядом генератор, подойди к нему с двумя кабелями и подключи свет.',s.power?button('sleep:'+(s.nights??0),'До утра',true):'')
 }else if(who){
  title=who.role+' / '+who.name
  const [name,k,q,msg]=jobData(npc)
  const dialogue=npc===0?(stage===0?'Мы Мусорщики. Вчера собирали железо, сегодня ищем людей. Вагон с Северки пуст. Обустроим здесь дом, огород и свет. Тогда я дам тебе ключ от самописца.':stage===8?'Узнаю голос брата. Дай мне кассету.':stage>=7?'Ключ у тебя. Вагон стоит у восточной ветки.':'Загляни в задания. В лагере ещё есть работа.'):npc===1?'Металл ищи в серых пачках у дороги. В рюкзаке из него можно сделать кабель. Подключи генератор рядом с домом.':'Дождь поит корни вдвое быстрее. Перед сном не забудь посеять семена, утром сможешь собрать овощи.'
  out=spread(who.name,dialogue,npc===0&&(stage===0||stage===8)?button('marta',stage?'Отдать запись':'Помочь смене',true):'')
  out+='<p>'+name+' · '+msg+'</p><div class="strip">'+button('track:'+npc,'Отслеживать')+button('job:'+npc,'Отдать · '+Zone.labels[k]+' '+p[k]+'/'+q,true,p[k]<q)+'</div>'
 }else if(sheet==='items'){
  out=sub+'<div class="grid">'+slot('Здоровье '+Math.ceil(p.hp),button('eat:kits','Аптечка × '+p.kits))+slot('Сытость '+Math.ceil(p.food),button('eat:cans','Консервы × '+p.cans))+slot('Овощи '+p.veg,button('eat:veg','Съесть'))+slot('Семена','× '+p.seeds)+slot(p.rifle?'Карабин':'Пистолет','Патроны '+p.ammo)+slot('Дом',s.power?'Свет включён':Zone.home(world)?'Без света':'Нет')+'</div><p>Предметы подбираются автоматически. В доме можно спать. Дерево, металл и кабель общие.</p><div class="sub">'+['Ясно · До смены погоды можно разведать окрестности.','Дождь · Рост вдвое быстрее, скорость шага ниже на 17%.','Туман · Дальность стрельбы снижена на 38%.','Холод · Быстрее нарастает голод. Укройся в доме или у отопления.'][Zone.weather(world)]+'</div>'
 }else if(sheet==='build'){
  out=sub+'<div class="grid">'
  for(const [k,cost] of Object.entries(Zone.costs)){
   if(k==='link')continue
   const can=Object.entries(cost).every(([key,v])=>(stock[key]??p[key])>=v)
   const made=k==='house'&&Zone.home(world)||k==='gen'&&s.gen||k==='rifle'&&p.rifle
   const build=['house','gen','fence','bed'].includes(k)
   const info=Object.entries(cost).map(([key,v])=>Zone.labels[key]+' '+v).join(' · ')
   out+=slot(Zone.titles[k],'<button '+(made||!can?'disabled':'')+' '+(build?'data-plan="'+k+'"':'data-do="craft:'+k+'"')+'>'+(made?'Готово':info)+'</button>')
  }
  out+='</div><p>Выбери цену для создания. Снаружи передвигай чертёж джойстиком. Радиус стройки от дома — 37 м. Подключение у генератора стоит 2 кабеля.</p>'
 }else if(sheet==='skills'){
  out='<div class="sub">Очки умений · '+p.points+'　 Опыт · '+p.xp+' / 10</div>'
  const perks=['Скорость +12%','Урожай +1, рост +20%','Скорострельность +20%','Дерево +1 за рубку']
  Object.entries(Zone.skills).forEach(([k,v],i)=>{out+=slot(v+' · '+perks[i],button('skill:'+k,p.skills[k]+' / 3  +',false,!p.points||p.skills[k]>=3))})
  out+='<p>Опыт дают находки, рубка, бой и задания. Каждые 10 опыта дают одно очко.</p>'
 }else if(sheet==='tasks'){
  out+=slot('Сюжет · '+story[0],button('track:-1',personal===-1?'К цели':'Отслеживать'),personal===-1)+'<p>'+story[1]+'</p>'
  Zone.people.forEach((o,i)=>{
   const [name,k,q]=jobData(i)
   out+=slot(o.name+' · '+name+' · '+Zone.labels[k]+' '+p[k]+'/'+q,button('track:'+i,personal===i?'К цели':'Выбрать'),personal===i)
  })
  out+='<p>Выбирай любую цель. Отнеси заказ лично. За каждый получишь 1 очко умений, 2 металла и кабель. Поручения обновляются после сдачи.</p>'
 }else if(sheet==='map'){
  out='<div class="spread"><canvas id="atlas" width="320" height="320"></canvas><div class="side"><h2>Мёртвая зона</h2><p>Белый · ты<br>Зелёный · дом<br>Голубой · люди<br>Жёлтый · цель<br>Красный · заражённые<br>Оранжевый · поезд</p>Коснись карты для метки.<div class="strip">'+button('track:'+personal,'Вернуть цель')+'</div></div></div>'
 }
 $('#sheetTitle').textContent=title
 if(lastSheet!==out){
  const old=$('#pages').scrollTop
  $('#pages').innerHTML=out;lastSheet=out;$('#pages').scrollTop=old
  if($('#face'))yardPortrait(npc<0?0:npc)
  if($('#atlas'))$('#atlas').onclick=e=>{
   const r=e.target.getBoundingClientRect()
   mapMark={x:(e.clientX-r.left)*Zone.size/r.width,y:(e.clientY-r.top)*Zone.size/r.height}
   closeYard()
  }
 }
 if($('#atlas'))yardMap($('#atlas'),true)
 $('#feedback').textContent=notice>0?$('#note').textContent:net?'В сети время идёт · стройматериалы общие':'Одиночная игра · время остановлено'
}
function yardHUD(t,goal,plan){
 const s=world.zone,near=Zone.nearby(world,p),alive=p.hp>0
 $('nav').classList.add('yard')
 $('#forecast').hidden=$('#radar').hidden=$('#bag').hidden=false
 ;[p.hp,p.food,p.ammo,s.stock.wood].forEach((v,i)=>{const n=String(Math.ceil(v));if(counters[i].textContent!==n)counters[i].textContent=n})
 const clock=Math.floor(s.clock/10).toString().padStart(2,'0')+':'+String(Math.floor(s.clock%10)*6).padStart(2,'0')
 html('#forecast','День '+s.day+' · '+clock+' · '+Zone.climate[Zone.weather(world)])
 if(!$('#task')){html('#quest','<button id="task"></button>');$('#task').onclick=()=>openYard('tasks')}
 html('#task','☰ '+goal.text+(goal.point?' · '+Math.ceil(dist(p,goal.point)/5)+' м':''))
 html('#build',planning?'ОТМЕНА':icon('house')+'БАЗА')
 html('#fire',icon('aim')+(p.ammo?'ОГОНЬ':'НОЖ'))
 $('#fire').hidden=planning||!!room()||!alive
 $('#chop').hidden=planning||!nearbyTree()||!alive
 $('#place').hidden=!planning
 $('#talk').hidden=!near||!!planning||!alive
 if(near)$('#talk').textContent=near.label
 $('#note').hidden=notice<=0
 const hint=!alive?'Возвращение · '+Math.ceil(p.wait)+' с':plan?plan.reason||Zone.titles[planning]+' · Выбери место':!near&&s.stage===0?'Стрелка ведёт к цели':!near&&p.food<20?'Поешь из рюкзака':''
 $('#help').hidden=!hint;html('#help',hint)
 if(t>bookTimer){bookTimer=t+.2;yardMap($('#radar'));if(sheet)renderYardBook()}
}
