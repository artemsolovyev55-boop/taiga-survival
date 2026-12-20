'use strict'
const colors=['','#ffa34e','#64eafa','#e69efe','#b8ec68']
const invited=location.hash.match(/^#([0-9]{6})$/)?.[1]
const sessionKey='taiga-room'
let busy=false,pendingOp=null
function statusText(text){$('#status').textContent=text}
function configure(){
 pendingOp=null
 $('#nickname').hidden=true
 $('#radio').hidden=false
 $('#radioTitle').textContent='Игра по сети'
 $('#connect').hidden=false;$('#lobby').hidden=true
 $('#back').textContent='НАЗАД'
 statusText('')
}
async function request(payload){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),3500)
 try{
  let res=await fetch('/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:controller.signal})
  if(!res.ok)throw Error('offline')
  let data=await res.json()
  if(!data.retry&&!data.code&&!data.error&&!data.left)throw Error('offline')
  return data
 }finally{clearTimeout(timeout)}
}
function remember(data){
 try{
  if(data)sessionStorage.setItem(sessionKey,JSON.stringify({code:data.code,token:data.token}))
  else sessionStorage.removeItem(sessionKey)
 }catch{}
}
function askName(op){
 if(net||busy)return
 const code=$('#code').value.trim()
 if(op==='join'&&!/^\d{6}$/.test(code))return statusText('Введи шесть цифр кода.')
 pendingOp=op
 $('#connect').hidden=true
 $('#nickname').hidden=false
 $('#radioTitle').textContent=op==='join'?'Комната '+code:choice==='zone'?'Мусорщики':choice==='survival'?'Выживание':choice==='story'?'Глухой эфир':'Радиомачта'
 $('#nick').value=''
 $('#play').disabled=true
 $('#play').textContent=op==='join'?'ВОЙТИ В МИР':'ИГРАТЬ'
 statusText('')
}
$('#nick').oninput=()=>{
 const valid=!!playerName($('#nick').value)
 $('#play').disabled=busy||!valid
 statusText(!valid&&$('#nick').value?'Нужна буква или цифра. Пробелы внутри имени недопустимы.':'')
}
$('#nickname').onsubmit=e=>{
 e.preventDefault()
 if(!pendingOp||busy||!playerName($('#nick').value))return
 $('#nick').blur()
 landscape()
 enter(pendingOp)
}
async function enter(op,session){
 if(net||busy)return
 const code=session?.code||$('#code').value.trim()
 if(op==='join'&&!/^\d{6}$/.test(code))return statusText('Введи шесть цифр кода.')
 const nick=playerName($('#nick').value)
 if(op!=='sync'&&!nick)return statusText('Введи никнейм.')
 busy=true;$('#play').disabled=true;$('#nick').disabled=true;$('#back').disabled=true
 statusText(op==='create'?'Создаём мир…':'Подключение…')
 try{
  let data=await request({op,code,nick,mode:choice,token:session?.token})
  if(data.retry)return statusText('Повтори подключение.')
  if(data.error){
   if(session)remember(null)
   return statusText(data.error)
  }
  solo=world
  net={code:data.code,token:data.token||session.token,id:data.id,rev:-1,ack:data.ack||0,queue:[],event:0,
   state:'',playing:false,seen:performance.now(),team:''}
  remember(net)
  let link=new URL('/',location.href)
  if(['localhost','127.0.0.1'].includes(link.hostname)&&data.lan)link.hostname=data.lan
  link.hash=data.code
  $('#invite').value=link.href
  $('#code').value=data.code
  pendingOp=null
  $('#nickname').hidden=true
  $('#connect').hidden=true
  $('main').hidden=true
  if(location.hash)history.replaceState(null,'',location.pathname+location.search)
  applyState(data);poll(net)
  if(op==='create')say('Нажми «Комната», чтобы пригласить друзей.',4)
 }catch(e){
  if(net)return leave('Не удалось открыть мир. Попробуй ещё раз.')
  statusText('Связь с сервером недоступна. Попробуй ещё раз.')
 }finally{busy=false;$('#back').disabled=false;$('#nick').disabled=false;$('#play').disabled=!playerName($('#nick').value)}
}
function showRoom(){
 closeYard()
 closeScene()
 closeBag();active=false;planning=false;release();resize()
 $('nav').hidden=true;$('main').hidden=true
 $('#radio').hidden=false;$('#connect').hidden=true;$('#lobby').hidden=false
 $('#back').textContent='ВЫЙТИ'
 $('#radioTitle').textContent='Комната '+net.code
 statusText('')
 if(net.data)lobby(net.data)
}
function lobby(data){
 let end=['won','lost'].includes(data.state)
 $('#launch').hidden=end
 $('#invite').hidden=$('#copy').hidden=end
 $('#share').hidden=end||!navigator.share
 const mode=data.mode==='zone'?'Глава 2 · Мусорщики':data.mode==='story'?'Глава 1 · Глухой эфир':data.mode==='survival'?'Выживание · День '+data.day:'Радиомачта · Батареи '+data.n+'/3'
 $('#roomHint').textContent=end?(data.state==='won'?'Сигнал принят!':'Команда погибла.')+' '+mode:
  mode+' · Отправь ссылку друзьям. Игра продолжится, пока открыто меню.'
 let team=data.players.map(o=>o.id+o.nick).join()+':'+data.leader
 if(team!==net.team){
  net.team=team
  $('#roster').replaceChildren(...data.players.map(o=>{
   const el=document.createElement('span')
   el.style.borderColor=colors[o.id]
   el.textContent=o.nick+(o.id===data.id?' · Ты':'')+(o.id===data.leader?' ★':'')
   return el
  }))
 }
}
function resumeRoom(){
 if(net?.state!=='play')return
 $('#radio').hidden=true;$('nav').hidden=false;$('#channel').hidden=false
 $('#bag').hidden=!endless()&&!world.zone;active=true;release();resize()
}
function leave(error){
 closeYard()
 closeScene()
 let old=net
 if(!old)return
 closeBag();$('#bag').hidden=true;net=null;others=[];remember(null)
 if(!error)request({op:'leave',code:old.code,token:old.token}).catch(()=>{})
 world=solo;solo=null;p=world?.p
 if(world)paintGround()
 notice=flash=hurt=0
 $('#channel').hidden=true;$('#radio').hidden=true
 history.replaceState(null,'',location.pathname+location.search)
 menu('',world?'Одиночная вылазка сохранена.':'',world?'ПРОДОЛЖИТЬ':'НАЧАТЬ ВЫЛАЗКУ')
 if(error){configure();statusText(error)}
}
function queueAction(action){
 if(net.queue.length<3)net.queue.push(action)
}
function inputs(){
 if(net.state==='won'&&net.queue[0]==='nextZone')return {seq:net.ack+1,action:'nextZone'}
 if(!active||portrait||!p||p.hp<=0)return {}
 const x=dx+Number(!!(keys.KeyD||keys.ArrowRight))-Number(!!(keys.KeyA||keys.ArrowLeft))
 const y=dy+Number(!!(keys.KeyS||keys.ArrowDown))-Number(!!(keys.KeyW||keys.ArrowUp))
 const fire=!planning&&!!(fireTap||shot!==null||keys.Space)
 fireTap=false
 return {x,y,fire,seq:net.ack+1,action:net.queue[0]}
}
async function poll(n){
 if(net!==n)return
 let delay=n.state==='play'?(location.protocol==='https:'?110:48):650
 let start=performance.now()
 try{
  const cmd=inputs()
  if(!cmd.action)delete cmd.seq
  let data=await request({op:'sync',code:n.code,token:n.token,rev:n.rev,...cmd})
  if(net!==n)return
  if(data.retry)return setTimeout(()=>poll(n),40)
  if(data.error)return leave(data.error)
  if(data.ack>n.ack){n.queue.shift();n.ack=data.ack}
  if(n.offline){statusText('');n.offline=false}
  n.seen=performance.now()
  applyState(data)
 }catch(e){
  if(net!==n)return
  delay=750;n.offline=true;release()
  statusText('Нет связи. Переподключение…')
 }
 if(net===n)setTimeout(()=>poll(n),Math.max(10,delay-(performance.now()-start)))
}
function applyState(data){
 const n=net,changed=n.state!==data.state
 n.data=data;n.state=data.state
 if(!active)lobby(data)
 const finale=data.state==='won'&&!!data.chapter?.ending
 if(data.state!=='play'&&!finale){
  if(changed)showRoom()
  return
 }
 if(finale&&!changed)return
 const me=data.players.find(o=>o.id===n.id)
 const entering=!!data.zone&&(!n.playing||!world?.zone)
 if(!n.playing||entering){
  if(entering){closeScene();closeYard();planning=false;mapMark=null;release()}
  world=data.zone?Zone.generate(data.seed):generateWorld(data.seed);paintGround()
  p=world.p;Object.assign(p,me)
  flash=hurt=notice=0;n.playing=true
 }
 if(data.zone){
  const finished=world.zone.stage===8&&data.zone.stage===9
  if(sheet==='sleep'&&(data.zone.nights??0)!==(world.zone.nights??0))closeYard()
  world.zone=data.zone
  if(finished&&active)openYard('end')
  if(data.used){
   for(const d of world.drops)d.used=false
   for(const i of data.used)world.drops[i].used=true
  }
 }
 if(data.houses){
  world.houses=data.houses
  for(let t of world.trees)t.cut=false
  for(let i of data.cuts)world.trees[i].cut=true
  for(let i of data.removed)world.trees[i].removed=true
  n.rev=data.rev
 }
 if(data.chapter){
  if(reading!==null&&world.chapter?.stage!==data.chapter.stage)closeScene()
  world.chapter=data.chapter
  if(changed&&data.chapter.stage===0)showScene('intro')
 }
 world.time=data.time
 world.z=data.z.map(([x,y])=>({x,y}))
 if(me.hp<p.hp)hurt=.17
 let xy={x:p.x,y:p.y}
 Object.assign(p,me,{wood:data.wood,n:data.n,tint:colors[n.id]})
 if(dist(xy,me)<16)Object.assign(p,xy)
 others=data.players.filter(o=>o!==me).map(o=>({...o,tint:colors[o.id]}))
 if(me.shot){target=me.shot;flash=.06}
 if(me.hp<=0){closeBag();closeScene();closeYard()}
 if(me.hp<=0||room())planning=false
 if(n.event!==data.event){n.event=data.event;say(data.message)}
 if(finale){
  $('#radio').hidden=true
  $('nav').hidden=true
  active=true;resize();showScene('end')
 }else if(changed||entering){
  resumeRoom()
  if(entering)openYard(data.zone.stage?'tasks':'intro')
 }
}
function networkFrame(dt){
 notice-=dt;hurt-=dt;flash-=dt
 const me=net.data.players.find(o=>o.id===net.id)
 const delta=Math.min(1,dt*22)
 p.x+=(me.x-p.x)*delta;p.y+=(me.y-p.y)*delta
 const lag=performance.now()-net.seen>1600
 const channel=lag?'Нет связи…':p.hp<=0?'Возврат · '+me.wait+' с':'Комната '+net.code+' · '+net.data.players.length+'/4'
 if($('#channel').textContent!==channel)$('#channel').textContent=channel
}
function drawTeam(a,b){
 for(let friend of others){
  if(friend.hp<=0)continue
  if(Math.abs(friend.x-p.x)>a-10||Math.abs(friend.y-p.y)>b-6){
   let angle=Math.atan2(friend.y-p.y,friend.x-p.x)
   let x=p.x+Math.cos(angle)*36,y=p.y+Math.sin(angle)*36
   rect(x-3,y-3,7,7,'#10252b');rect(x-2,y-2,5,5,friend.tint)
   continue
  }
  if(!world.houses.some(h=>inside(friend,h)&&!inside(p,h))){
   person(friend,true)
   if(friend.shot)line(friend.x,friend.y-8,friend.shot.x,friend.shot.y-9,'#ffec88')
  }
  g.font='bold 8px monospace'
  const w=Math.ceil(g.measureText(friend.nick).width)+6
  const left=Math.round(friend.x-w/2)
  rect(left,friend.y-30,w,10,'#112326')
  rect(left,friend.y-21,w*friend.hp/100,2,friend.tint)
  g.fillStyle=friend.tint
  g.fillText(friend.nick,left+3,Math.round(friend.y)-23)
 }
}
$('#network').onclick=configure
$('#host').onclick=()=>askName('create')
$('#join').onclick=()=>askName('join')
$('#code').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();askName('join')}}
$('#channel').onclick=showRoom
$('#launch').onclick=()=>{landscape();resumeRoom()}
$('#back').onclick=()=>{
 if(net)leave()
 else if(pendingOp){
  if(location.hash)history.replaceState(null,'',location.pathname+location.search)
  configure()
 }else $('#radio').hidden=true
}
$('#invite').onclick=e=>e.target.select()
$('#copy').onclick=async()=>{
 const input=$('#invite')
 try{await navigator.clipboard.writeText(input.value);statusText('Приглашение скопировано')}
 catch{
  input.focus();input.select()
  try{if(document.execCommand('copy'))return statusText('Приглашение скопировано')}catch{}
  statusText('Скопируй выделенный адрес и отправь друзьям.')
 }
}
let choice='survival',tab='items'
function endless(){return net?.data?.mode==='survival'}
for(let mode of ['mission','survival','campaign','zone'])$('#'+mode).onclick=()=>{
 choice=mode==='campaign'?'story':mode
 for(let b of document.querySelectorAll('#modes button'))b.classList.toggle('chosen',b.id===mode)
 $('#modeHint').textContent=mode==='zone'?'Свалка Мёртвой зоны · Построй дом и разыщи пассажиров поезда.':mode==='campaign'?'Глава 1 · Глухой эфир. Решения общие для всей команды.':mode==='survival'?'Без финала. Строй базы, ищи еду и создавай оружие.':'Собери три батареи и запусти радиомачту.'
}
$('#share').onclick=async()=>{
 try{await navigator.share({title:'Глухой эфир',url:$('#invite').value})}
 catch(e){if(e.name!=='AbortError')$('#copy').click()}
}
function closeBag(){$('#bagPanel').hidden=true}
$('#closeBag').onclick=closeBag
$('#bag').onclick=()=>{
 if(world.zone)return openYard('items')
 release();planning=false;tab='items'
 $('#bagPanel').hidden=false;renderPack()
}
for(let t of ['items','craft','chest'])$('#'+t+'Tab').onclick=()=>{tab=t;renderPack()}
$('#inventory').onclick=e=>{
 const cmd=e.target.closest('button')?.dataset.cmd
 if(cmd)queueAction(cmd)
}
function renderPack(){
 const base=room(),stash=base?.chest
 for(let t of ['items','craft','chest'])$('#'+t+'Tab').classList.toggle('current',tab===t)
 html('#materials','Брёвна команды '+p.wood+' · Металл '+p.scrap+' · Патроны '+p.ammo)
 const button=(cmd,label,disabled=false)=>'<button data-cmd="'+cmd+'" '+(disabled?'disabled':'')+'>'+label+'</button>'
 let content=''
 if(tab==='items'){
  content=button('eat','Съесть консервы × '+p.cans,!p.cans||p.food>=100)+button('heal','Аптечка × '+p.kits,!p.kits||p.hp>=100)
  content+='<div class="wide">Сытость '+Math.ceil(p.food)+'/100 · Здоровье '+Math.ceil(p.hp)+'/100<br>Оружие · '+(p.rifle?'Карабин':'Пистолет и нож')+'<br>Чертёж карабина · '+(p.plan?'Изучен':'Найди в доме или создай')+'</div>'
 }else if(tab==='craft'){
  content=button('study',p.plan?'Чертёж изучен':'Чертёж · 2 бревна + 2 металла',p.plan)
   +button('rifle',p.rifle?'Карабин готов':'Карабин · 4 бревна + 3 металла',!p.plan||p.rifle)
   +button('rounds','8 патронов · 1 металл')
   +button('chest',stash?'Сундук установлен':'Сундук · 4 бревна',!base?.base||stash)
   +'<div class="wide">Металл ищи в домах и у зомби. Для сундука зайди на базу. Карабин бьёт дальше и наносит двойной урон.</div>'
 }else if(!base?.base)content='<div class="wide">Сруби 3 дерева, построй базу и зайди внутрь. Сундук доступен всей команде.</div>'
 else if(!stash)content=button('chest','Установить сундук · 4 бревна')
 else for(let [key,name] of Object.entries({cans:'Еда',kits:'Аптечки',scrap:'Металл',ammo:'Патроны'})){
  content+='<div class="trade"><span>'+name+' · с собой '+p[key]+' / в сундуке '+stash[key]+'</span>'+button('put:'+key,'Внутрь',!p[key])+button('take:'+key,'Взять',!stash[key])+'</div>'
 }
 html('#inventory',content)
 $('#packMsg').textContent=notice>0?$('#note').textContent:'Время в игре идёт. Остерегайся зомби.'
}
let previous
try{previous=JSON.parse(sessionStorage.getItem(sessionKey))}catch{}
if(invited){
 configure();$('#code').value=invited
 askName('join')
}else if(previous){
 configure();enter('sync',previous)
}
