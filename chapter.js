'use strict'
const chapterKey='taiga-chapter-1'
const scenes={
 intro:['Северка','День первый · 06:12',[
  'Утром по радио отменили уроки. Через пять минут тот же голос попросил всех жителей собраться на вокзале.',
  'Ты идёшь на смену к радиомачте. На перекрёстке стоит пустая скорая. Женщина в жёлтой куртке машет тебе обеими руками.'
 ]],
 0:['Лида','Диспетчер автобазы',[
  'Слышишь? «К шести тридцати на вокзал». Теперь слушай… Дзынь! Ложка о стакан. И так каждые сорок секунд.',
  'Это мой голос. Запись с прошлогодних учений. Кто её включил? Я сегодня с четырёх за рулём, водители не вышли.',
  'Мой брат Петька ведёт седьмой автобус с ребятами из лагеря. Тоже на вокзал. Узнай у Тимура в медпункте, почему он перекрыл дорогу.'
 ]],
 1:['Тимур','Фельдшер · Медпункт',[
  'Первого привезли с ночной электрички. Я записал время смерти на манжете. В пять ноль семь. В пять одиннадцать он вцепился в санитара.',
  'Я запер его в смотровой. Через минуту из морга тоже постучали. Сперва в одну дверцу. Потом в три сразу. На перроне люди до сих пор ждут врачей.',
  'Вот, дай перевяжу. В северной диспетчерской стоит регистратор. Послушай, что было перед объявлением. Там должен быть голос дежурного.'
 ]],
 2:['Катушка № 7','Диспетчерская · Запись 05:14',[
  '«Семён, это дежурный. Срочно дай по посёлку, чтоб к нам не шли. У меня тут полвагона… Коля? Ты же…» Слышно, как падает трубка.',
  'Щелчок реле. «Питание отключено. Резервное сообщение». На плёнке звякает ложка.',
  'На крышке регистратора карандашом выведено «При аварии искать Семёна у северного переезда».'
 ]],
 3:['Семён','Связист · Северный переезд',[
  'Вырубил ток на станции. Думал, электрические двери откроются, люди выбегут. Двери-то открылись. А резервная лента погнала сюда весь посёлок.',
  'Отключить ленту можно с мачты. Там остался заряд на одну передачу. Либо уличные динамики, либо рация седьмого автобуса.',
  'В мастерской у мачты есть второй блок питания. С ним хватит на обе частоты. Решай, пойдёшь за ним или прямо к мачте?'
 ]],
 4:['Передатчик','Мачта · Один канал',[
  'Лента останавливается на полуслове. В динамике мальчишка спрашивает водителя, почему у вокзала столько людей.',
  'В шкафчике 24 патрона. Дизель загрохочет на весь посёлок. Оставайся у мачты 15 секунд и отбейся от заражённых.'
 ]],
 5:['Второй блок','Мастерская · Аварийный шкаф',[
  'За мотком кабеля лежит тяжёлый блок с надписью «Списан». Под ней свежая приписка Семёна «Работает. Не отдавать в район».'
 ]],
 6:['Передатчик','Мачта · Два канала',[
  'Вторая лампа загорается. Теперь хватит заряда и на громкоговорители, и на рацию автобуса.',
  'В шкафчике 24 патрона. Удерживай мачту 15 секунд, пока работает дизель. Заражённые уже идут на звук.'
 ]],
 8:['Прямой эфир','Северка · Выход на связь',[
  'У вокзала открывают ворота. В рации Петька кричит, что уже видит перрон. Нажми кнопку передачи.'
 ]]
}
const endings={
 town:['Пустой перрон','Твой голос разносится над крышами. Люди сворачивают к реке. Лида стоит возле пустой дороги и всё нажимает кнопку вызова седьмого. В ответ только шум.'],
 bus:['Седьмой','«Принял. Ухожу на лесную». Из автобуса слышен звонкий детский смех. Мимо Лиды к вокзалу идут соседи с чемоданами. Она бежит им наперерез.'],
 both:['Две частоты','Автобус разворачивается у ворот. Петька открывает двери и подбирает тех, кто повернул на твой голос. «Лида, я всех в один рейс не увезу. Возвращаюсь за остальными».']
}
function finaleText(ch){
 const [title,text]=endings[ch.ending]
 return [title,'Конец главы 1 · Глухой эфир',[text,'В 23:40 на связь выходит соседняя станция. «Северка, ваша электричка пришла. Состав полный. Почему вы не предупредили, что кабина машиниста пустая?»']]
}
// The same book and map controls serve both stories. Keep the chapter-one rules.
function villagePeople(){
 return [0,1,3].map((stage,i)=>({...chapterSite(world,stage),color:['#ffba38','#eeeade','#7cdae1'][i]}))
}
function villageTarget(){
 const ch=world.chapter
 if(!mapMark||ch.stage===7)return chapterSite(world)
 if(mapMark.worker!==undefined)return villagePeople()[mapMark.worker]
 return mapMark
}
function villagePage(button,slot){
 const ch=world.chapter
 if(sheet==='items'){
  return gearStrip()+'<div class="grid">'+
   slot('Здоровье '+Math.ceil(p.hp),button('use:kits','Аптечка × '+p.kits,false,!p.kits||p.hp>=100))+
   slot('Сытость '+Math.ceil(p.food),button('use:cans','Консервы × '+p.cans,false,!p.cans||p.food>=100))+
   slot('Пистолет','Патроны '+p.ammo)+slot('Дерево',String(p.wood))+
   '</div><div class="strip"><button data-ui="discard">Выложить вещи</button>'+
   (nearbyLoot().length?'<button data-ui="search">Обыскать</button>':'')+
   '</div><p>Оставляй вещи снаружи, чтобы их мог забрать напарник.</p>'
 }
 if(sheet==='build'){
  const bases=world.houses.filter(h=>h.base)
  const missing=Math.max(0,6-p.wood)
  return '<div class="sub">Дерево · '+p.wood+'　 Базы · '+bases.length+'</div>'+
   slot('Дом · 6 брёвен','<button class="primary" data-plan="house" '+(missing||room()?'disabled':'')+'>Поставить чертёж</button>')+
   '<p>'+(missing?'Нужно ещё '+missing+' ед. древесины. Подойди к дереву и нажми «Рубить».':room()?'Для строительства выйди из дома.':'Двигай чертёж левым джойстиком. Когда контур станет зелёным, нажми «Строить».')+'</p>'+
   '<div class="strip">'+button('tree','Найти дерево')+(bases.length?button('base','К ближайшей базе'):'')+'</div>'+
   '<p>В доме можно укрыться от заражённых. На своей базе ты восстанавливаешь здоровье, пока есть запас сытости.</p>'
 }
 if(sheet==='skills'){
  return '<div class="sub">Навыки выживания · Северка</div><div class="skillList">'+
   slot('Стрельба','Удерживай «Огонь» и веди палец в сторону цели.')+
   slot('Ближний бой','Коснись «Огонь» рядом с врагом для удара ножом.')+
   slot('Лесоруб',button('tree','К дереву · +2 за рубку'))+
   slot('Первая помощь','<button data-ui="items">В рюкзак · +40 здоровья</button>')+
   '</div><p>Очки для улучшения умений появятся в главе 2.</p>'
 }
 if(sheet==='tasks'){
  const entries=journalText(ch)[2]
  const objective=ch.stage===7?'Оборона мачты · '+Math.ceil(ch.seconds)+' с':chapterSite(world).name
  return slot('Сюжет · '+objective,button('objective','К цели',true),!mapMark)+
   '<p>'+entries[0]+'</p><div class="strip">'+button('journal','Журнал · '+entries.length)+
   '<button data-ui="map">Открыть карту</button></div>'
 }
}
function villageCommand(cmd,plan){
 if(plan){
  if(p.wood<6||room())return
  closeYard();planning=true;notice=0;return
 }
 if(cmd==='journal'){closeYard();return journal()}
 if(cmd==='objective'){mapMark=null;closeYard();return}
 if(cmd==='tree'||cmd==='base'){
  const tree=cmd==='tree'
  const site=nearest(tree?world.trees.filter(t=>!t.cut&&!t.removed):world.houses.filter(h=>h.base))
  if(site){
   return markMap(tree?{x:site.x,y:site.y,name:'Дерево',tree:true}:
    {x:site.x,y:site.y,name:'База',index:world.houses.indexOf(site)})
  }
  closeYard()
  say(tree?'Вокруг нет деревьев':'База ещё не построена')
  return
 }
 if(cmd?.startsWith('use:')){
  if(net)return queueAction(cmd)
  const msg=Field.action(world,p,cmd)
  if(msg){say(msg);save();renderYardBook()}
 }
}
function storyGoal(w,hero){
 if(mapMark?.tree&&!w.trees.some(t=>!t.cut&&!t.removed&&t.x===mapMark.x&&t.y===mapMark.y))mapMark=null
 const site=villageTarget()
 const home=w.houses.find(h=>inside(hero,h))
 if(home&&home!==w.houses[site.index])return {x:home.x,y:home.y+39,name:'Выход'}
 if(!home&&site.index!==undefined)return {...site,x:w.houses[site.index].x,y:w.houses[site.index].y+34}
 return site
}
// Draw handheld tools in local sprite coordinates. The task itself runs in the simulation.
function workerTools(o){
 const t=world.time,beat=Math.sin(t*7),lift=Math.round(beat*2)
 const hand='#ffca93',ink='#19242c',steel='#a6bab6',gold='#ffd070'
 if(o.talking){rect(5,-11,3,4,hand);return}
 if(o.job==='walk'){
  rect(4,-11,3,4,ink);rect(4,-8+lift,3,2,hand)
 }else if(o.job==='radio'||o.job==='signal'){
  rect(4,-13,5,7,ink);rect(7,-20,1,8,ink);rect(5,-12,3,2,beat>0?'#64ffe4':gold)
  rect(3,-9,4,3,hand)
  for(let i=0;i<2;i++)if(Math.sin(t*5-i*1.6)>-.2){
   rect(10+i*3,-21-i,1,4+i*2,'#9bffef')
   rect(9+i*3,-22-i,1,1,'#9bffef');rect(9+i*3,-17+i,1,1,'#9bffef')
  }
 }else if(o.job==='water'||o.job==='seedlings'){
  if(o.job==='seedlings'){
   rect(13,-3,10,5,'#713c2d');rect(12,-4,12,2,'#d98753')
   rect(18,-8,2,4,'#95d477');rect(15,-9,4,2,'#9dea71');rect(20,-8,3,2,'#70bd53')
  }
  rect(4,-9,8,7,ink);rect(5,-8,6,5,'#4c9796');rect(5,-7,4,1,'#9de2ba')
  rect(5,-12,5,2,steel);rect(4,-11,2,4,steel);rect(9,-11,2,4,steel);rect(4,-11,3,2,hand)
  rect(11,-7,3,2,steel);rect(13,-9,3,3,steel)
  for(let j=0;j<3;j++){
   const k=(t*2+j/3)%1
   rect(15+k*4,-7+k*9,2,2,'#7bf3ff')
  }
 }else if(o.job==='repair'||o.job==='check'){
  rect(4,-9,3,3,hand);rect(6,-9+lift,6,2,steel);rect(10,-11+lift,2,6,steel)
  rect(12,-11+lift,2,1,steel);rect(12,-6+lift,2,1,steel)
  rect(7,-3,10,5,ink);rect(8,-3,8,2,'#ba7038');rect(10,-1,3,1,gold)
  if(beat>.55){
   rect(12,-5,2,2,'#fff8c6');rect(15,-7,2,1,gold);rect(18,-4,1,2,gold)
  }
 }else if(o.job==='watch'){
  rect(0,-17,12,5,ink);rect(9,-18,4,7,ink);rect(11,-17,2,4,'#a5e5e3')
  rect(3,-13,4,3,hand);rect(6,-16,1,3,steel)
 }else if(o.job==='notes'){
  rect(2,-11,10,9,'#744531');rect(3,-10,8,6,'#ffe9b2');rect(5,-11,4,2,steel)
  rect(5,-8,4,1,ink);rect(1,-8,3,3,hand);rect(8+lift,-9,2,4,'#454153')
 }else if(o.job==='carry'||o.job==='haul'||o.job==='medical'){
  rect(-4,-9,15,10,ink)
  rect(-3,-8,13,8,o.job==='medical'?'#f4e4cb':'#b77a48')
  if(o.job==='medical'){rect(2,-7,3,6,'#cb3e35');rect(0,-5,7,2,'#cb3e35')}
  else {rect(-2,-6,11,1,'#754533');rect(2,-8,2,8,gold)}
  rect(-5,-6,3,3,hand);rect(9,-6,3,3,hand)
 }else if(o.job==='wave'){
  rect(5,-13,3,5,gold);rect(7,-16+lift,3,6,gold);rect(7,-18+lift,3,3,hand)
 }
}
function storySprite(stage,o){
 const x=Math.round(o.x),y=Math.round(o.y)
 const stride=o.job==='walk'&&!o.talking&&Math.sin(world.time*14)>0?2:0
 const color={0:'#ffba38',1:'#eeeade',3:'#56bcc3'}[stage]
 if(color){
  rect(x-6,y-2,13,4,'#19332a99')
  rect(x-4,y-5,3,6-stride,'#1d282c');rect(x+1,y-5,3,4+stride,'#1d282c')
  rect(x-6,y-12,12,8,'#243640');rect(x-5,y-12,10,7,color)
  rect(x-4,y-18,8,7,'#e5a678');rect(x-3,y-15,1,1,'#291923');rect(x+1,y-15,1,1,'#291923')
  rect(x-5,y-20,10,4,stage===3?'#59606c':'#663127')
  if(stage===0){rect(x-5,y-17,2,7,'#663127');rect(x-5,y-8,10,1,'#ffffb3')}
  if(stage===1){rect(x-1,y-11,2,5,'#ce4438');rect(x-3,y-10,6,2,'#ce4438')}
  if(stage===3){rect(x-4,y-13,8,4,'#d7c8a9');rect(x-6,y-18,12,2,'#343945')}
  g.save();g.translate(x,y);g.scale(o.face||1,1);workerTools(o);g.restore()
 }else if(stage===2||stage===5){
  rect(x-9,y-12,18,14,'#18262f');rect(x-8,y-11,16,10,'#916842')
  if(stage===2)for(let k of [-4,4]){
   rect(x+k-3,y-10,6,6,'#d6e0d1');rect(x+k-1,y-8,2,2,'#16242b')
  }
  else {rect(x-6,y-14,4,3,'#e9694b');rect(x+3,y-14,4,3,'#a1bece');rect(x-3,y-7,7,2,'#ffe774');rect(x-1,y-9,3,6,'#ffe774')}
 }
}
function drawChapter(home,t,layer){
 const stage=world.chapter.stage
 // The ambulance and striped crossing gate identify the two roadside stops.
 const x=644,y=584
 layer.add(y,()=>{
  rect(x-15,y,38,5,'#29232170');rect(x-19,y-14,38,16,'#29353b')
  rect(x-18,y-13,36,13,'#d7d4be');rect(x-18,y-13,36,2,'#fff0cf')
  rect(x-18,y-3,36,2,'#b52f29');rect(x+3,y-13,1,13,'#7b756c')
  rect(x-13,y-9,9,3,'#cf3526');rect(x-10,y-12,3,9,'#cf3526')
  rect(x+6,y-12,10,7,'#273b46');rect(x+7,y-11,8,4,'#598396')
  rect(x+8,y-11,3,2,'#b5cec8');rect(x+16,y-5,2,2,'#ffb158')
  for(const a of [-14,9]){
   rect(x+a,y-2,6,6,'#27272b');rect(x+a+1,y-1,4,4,'#756b5a');rect(x+a+2,y,2,2,'#3b3940')
  }
  rect(x+6,y-17,7,3,'#313342');rect(x+7,y-17,5,2,Math.sin(t*5)>0?'#84ddff':'#366399')
 })
 for(let i=0;i<8;i++)rect(580+i*5,world.roads[0]-19,5,4,i%2?'#e04330':'#ffedd4')
 for(const i of [0,1,2,3,5]){
  const o=chapterSite(world,i)
  if(o.index!==undefined&&home!==world.houses[o.index])continue
  if(i===5&&stage!==5)continue
  layer.add(o.y,()=>storySprite(i,o))
 }
 const o=storyGoal(world,p)
 if(stage===7){
  g.strokeStyle='#ffcb59';g.lineWidth=1;g.setLineDash([4,3])
  g.beginPath();g.arc(world.tower.x,world.tower.y,55,0,Math.PI*2);g.stroke();g.setLineDash([])
 }else{
  const yy=o.y-(o.index!==undefined&&!home?3:25)+Math.round(Math.sin(t*4)*2)
  layer.add(Infinity,()=>{rect(o.x-4,yy-9,9,10,'#1c2829');rect(o.x-1,yy-8,3,5,'#ffcb59');rect(o.x-1,yy-2,3,2,'#ffcb59')})
 }
}
function portraitArt(kind){
 const pen=$('#speaker').getContext('2d')
 const r=(x,y,w,h,k)=>rect(x,y,w,h,k,pen)
 const hair=['#873c28','#372429','','#cdbb98'][kind],shirt=['#f9b442','#e1e9dd','','#47848b'][kind]
 r(0,0,32,32,'#22393e')
 for(let y=1;y<32;y+=3)r(0,y,32,1,'#304d4b')
 if(!hair){
  r(4,8,24,17,'#0e2025');r(6,10,20,13,'#af7643');r(7,11,18,8,'#1f3136')
  for(let x of [9,19]){r(x,12,5,6,'#e2d5a5');r(x+1,13,3,4,'#475359')}
  r(10,21,12,1,'#512919');r(21,6,4,2,'#ff9854');return
 }
 r(3,28,26,4,shirt);r(7,25,18,5,shirt);r(13,19,6,8,'#bd7051')
 r(7,6,18,15,hair);r(10,3,13,8,hair);r(9,9,14,13,'#d98960');r(11,10,12,11,'#fac48d')
 r(12,21,9,3,'#db9266');r(13,17,2,1,'#bd7051');r(15,20,4,1,'#7c3d31')
 for(let x of [11,18]){r(x,12,4,1,'#603631');r(x+1,14,2,2,'#172428')}
 if(kind===0){
  r(6,12,3,13,hair);r(8,21,3,7,hair);r(9,8,10,3,hair);r(7,4,17,2,'#191f27')
  r(5,11,4,8,'#111f25');r(7,18,2,3,'#121f2b');r(8,20,6,2,'#121f2b')
 }else if(kind===1){
  r(11,18,11,5,'#a0d4c7');r(12,20,9,1,'#588c90');r(6,11,2,8,'#172029')
  r(20,26,2,6,'#bd4937');r(18,28,6,2,'#bd4937')
 }else{
  r(9,17,3,5,hair);r(21,16,3,6,hair);r(11,21,11,4,hair);r(13,18,7,2,hair)
  r(7,4,18,5,'#414858');r(5,8,22,3,'#616674');r(10,2,12,3,'#414858')
 }
}
let reading=null
function closeScene(){
 reading=null;$('#sceneBox').hidden=true
}
// The journal is reconstructed from shared progress, even after a late join.
function journal(){
 if(!active||!world.chapter||reading!==null||p.hp<=0||world.chapter.ending)return
 showScene('journal')
}
function journalText(ch){
 const entries=[
  '06:12. Радио зовёт всех на вокзал. У пустой скорой на перекрёстке машет женщина в жёлтой куртке. Надо поговорить с ней.',
  'Лида узнала свой голос на старой записи с учений. Её брат везёт детей на вокзал. В медпункте нужно найти Тимура.',
  'В 05:07 умер пассажир ночной электрички. Через четыре минуты он напал на санитара. Тимур просит проверить регистратор в диспетчерской.',
  'В 05:14 дежурный просил не пускать людей на вокзал. Когда пропал ток, включилась запись с учений. Связист Семён у переезда.',
  'Семён обесточил станцию, чтобы открыть двери. Мы идём прямо к мачте. Заряда хватит на одно предупреждение.',
  'Семён обесточил станцию, чтобы открыть двери. В мастерской остался запасной блок. С ним можно предупредить и посёлок, и автобус.',
  'Запасной блок у нас. Нужно доставить его к мачте и запустить передатчик.',
  'Дизель привлёк заражённых. Оставайся в круге у мачты и удерживай огонь. За границей круга отсчёт останавливается.',
  ch.backup?'Передатчик готов. Можно предупредить и посёлок, и седьмой автобус.':'Передатчик готов. Выбери, кому передать предупреждение — жителям или седьмому автобусу.'
 ]
 const path=[0,1,2,3,...(ch.backup||ch.stage===5?[5,6]:[4]),7,8]
 return ['Журнал','Северка · День первый',path.filter(i=>i<=ch.stage).reverse().map(i=>entries[i])]
}
function showScene(stage,page=0){
 release();planning=false
 reading=stage
 const ch=world.chapter
 const [title,subtitle,pages]=stage==='end'?finaleText(ch):stage==='journal'?journalText(ch):scenes[stage]
 $('#sceneBox').hidden=false
 $('#speakerName').textContent=title
 $('#speakerRole').textContent=subtitle
 $('#speech').textContent=pages[page]
 $('#count').textContent=(page+1)+' / '+pages.length
 portraitArt(stage)
 const actions=$('#choices')
 actions.replaceChildren()
 function add(label,fn){
  const btn=document.createElement('button')
  if(!actions.children.length)btn.className='primary'
  btn.textContent=label;btn.onclick=fn;actions.append(btn)
 }
 function advance(code){
  closeScene()
  if(ch.stage!==stage)return
  const cmd=stage+':'+code
  if(net){queueAction('story:'+cmd);return}
  if(!chapterAction(world,p,cmd))return
  mapMark=null;save()
  if(ch.ending)showScene('end')
 }
 if(stage==='journal'){
  if(page>0)add('Новее',()=>showScene(stage,page-1))
  if(page<pages.length-1)add('Раньше',()=>showScene(stage,page+1))
  add('В игру',closeScene)
  return
 }
 if(page<pages.length-1)add('Дальше →',()=>showScene(stage,page+1))
 else if(stage==='intro')add('Найти Лиду',closeScene)
 else if(stage==='end'){
  add('На свалку → Глава 2',()=>{
   if(net){
    if(!net.queue.includes('nextZone'))queueAction('nextZone')
   }else playYard(ch.ending)
  })
  add('В меню',()=>{
  closeScene()
  if(net)leave()
  else {try{localStorage.removeItem(chapterKey)}catch{};backToSolo()}
 })
 }else if(stage===3){
  add('В мастерскую',()=>advance('detour'))
  add('Сразу к мачте',()=>advance('direct'))
 }else if(stage===8){
  if(ch.backup)add('Оба канала',()=>advance('both'))
  add('Посёлок',()=>advance('town'));add('Автобус № 7',()=>advance('bus'))
 }else add(['В медпункт','К регистратору','На переезд','','Запустить дизель','Взять блок','Запустить дизель'][stage],()=>advance('next'))
 if(typeof stage==='number')add('Позже',closeScene)
}
function interact(){
 if(world?.zone)return yardInteract()
 if(!active||!world.chapter||reading!==null||planning||!atSite(world,p)||world.chapter.stage>=9||world.chapter.stage===7)return
 showScene(world.chapter.stage)
}
function updateChapterHUD(point,t){
 const ch=world.chapter
 const near=atSite(world,p)
 const site=chapterSite(world)
 const inRange=dist(p,world.tower)<=55
 const task=ch.stage===7?(inRange?'Держись у мачты':'Вернись в круг')+' · '+Math.ceil(ch.seconds)+' с':
  point.name+' · '+Math.ceil(dist(p,point)/5)+' м'
 const minutes=372+Math.floor(world.time*6)
 storyHUD(t,task,'День '+(1+Math.floor(minutes/1440))+' · '+formatClock(minutes)+' · Ясно')
 $('#talk').hidden=!near||planning||ch.stage===7
 $('#talk').textContent=site.action
 if(!$('#talk').hidden){$('#chop').hidden=true;$('#help').hidden=true}
}
let previousSolo=null
function backToSolo(){
 closeScene();closeYard();mapMark=null;world=previousSolo;previousSolo=null;p=world?.p
 if(world)paintGround()
 flash=notice=hurt=0
 menu('',world?'Одиночная вылазка сохранена.':'',world?'ПРОДОЛЖИТЬ':'НАЧАТЬ ВЫЛАЗКУ')
}
function playChapter(){
 if(world?.chapter||world?.zone){save();backToSolo();return}
 previousSolo=world;mapMark=null
 let stored
 try{stored=JSON.parse(localStorage.getItem(chapterKey))}catch{}
 world=stored||generateWorld(crypto.getRandomValues(new Uint32Array(1))[0])
 if(!stored)beginChapter(world)
 p=world.p;unstick(world,p);for(const z of world.z)unstick(world,z,true)
 paintGround();save();start()
 if(world.chapter.ending)showScene('end')
 else if(!stored)showScene('intro')
}
$('#story').onclick=playChapter
$('#talk').onclick=interact
