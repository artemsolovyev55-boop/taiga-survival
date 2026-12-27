'use strict'
const colors=['','#ffa34e','#64eafa','#e69efe','#b8ec68',...Array.from({length:12},(_,i)=>'hsl('+i*137%360+' 79% 71%)')]
const invited=location.hash.match(/^#([0-9]{6})$/)?.[1]
const sessionKey='taiga-room'
let busy=false,pendingOp=null
function statusText(text){$('#status').textContent=text}
let localMode=false,wifi=null
function configure(local=false){
 localMode=local
 probeServer()
 Lan.stop()
 $('#connection').hidden=local
 $('#lanTabs').hidden=$('#wifiHint').hidden=!local
 $('#joinWifiRow').hidden=$('#lanPublicRow').hidden=true
 $('#worldSetup').hidden=false
 if(local)Lan.view(false)
 $('#onlineHint').hidden=$('#joinCodeRow').hidden=local
 $('#offlineDownload').hidden=!/^https?:$/.test(location.protocol)
 $('#host').textContent=local?'СОЗДАТЬ МИР WI-FI':'СОЗДАТЬ КОМНАТУ'
 $('#joinWifi').disabled=local&&!Wifi.supported()
 $('#host').disabled=local&&!Lan.enabled&&!Wifi.supported()
 pendingOp=null
 $('#nickname').hidden=true
 $('#radio').hidden=false
 $('#radioTitle').textContent=local?'Локальная сеть':'Игра по сети'
 $('#connect').hidden=false;$('#lobby').hidden=true
 $('#back').textContent='НАЗАД'
 statusText(local&&!Lan.enabled&&!Wifi.supported()?'Для локальной игры открой файл в Chrome или Safari.':'')
}
async function request(payload){
 if(wifi)return wifi.request(payload)
 if(localMode)throw Error('Wi-Fi')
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
 Lan.stop()
 pendingOp=op
 $('#connect').hidden=true
 $('#nickname').hidden=false
 $('#panel').scrollTop=0
 $('#radioTitle').textContent=op==='join'?(localMode?'Войти по Wi-Fi':'Комната '+code):choice==='arena'?'Ангар · '+$('#limit').value+' мест':choice==='zone'?'Мусорщики':choice==='survival'?'Выживание':choice==='story'?'Глухой эфир':'Радиомачта'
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
  if(localMode&&op==='create')wifi=Wifi.host()
  let data=await request({op,code,nick,mode:choice,limit:Number($('#limit').value),token:session?.token})
  if(data.retry)return statusText('Повтори подключение.')
  if(data.error){
   if(wifi?.hosting){wifi.close();wifi=null}
   if(session)remember(null)
   return statusText(data.error)
  }
  solo=world
  planning=false;closeBag();closeYard();release()
  net={code:data.code,token:data.token||session.token,id:data.id,rev:-1,ack:data.ack||0,queue:[],event:0,
   state:'',playing:false,seen:performance.now(),team:''}
  if(!wifi){
   remember(net)
   const link=new URL('/',location.href)
   if(['localhost','127.0.0.1'].includes(link.hostname)&&data.lan)link.hostname=data.lan
   link.hash=data.code
   $('#invite').value=link.href
  }else $('#invite').value=''
  $('#code').value=data.code
  pendingOp=null
  $('#nickname').hidden=true
  $('#connect').hidden=true
  $('main').hidden=true
  if(!localMode&&location.hash)history.replaceState(null,'',location.pathname+location.search)
  $('#connection').hidden=false
  applyState(data)
  if(!wifi&&data.websocket)openChannel(net)
  poll(net)
  if(wifi?.hosting)Lan.advertise(wifi,net,nick)
  if(op==='create')say(wifi?(Lan.enabled&&$('#lanPublic').checked?'Нажми «Wi-Fi» вверху, чтобы пригласить друзей':'Пригласи друзей через Wi-Fi → QR'):'Нажми «Комната», чтобы пригласить друзей.',4)
 }catch(e){
  if(net)return leave('Не удалось открыть мир. Попробуй ещё раз.')
  if(localMode){
   wifi?.close();wifi=null;configure(true)
   statusText('Не удалось подключиться. Обнови список миров или повтори обмен QR.')
  }else statusText('Связь с сервером недоступна. Попробуй ещё раз.')
 }finally{busy=false;$('#back').disabled=false;$('#nick').disabled=false;$('#play').disabled=!playerName($('#nick').value)}
}
function showRoom(){
 closeYard()
 closeScene()
 closeBag();active=false;planning=false;release();resize()
 $('nav').hidden=true;$('main').hidden=true
 $('#radio').hidden=false;$('#connect').hidden=true;$('#lobby').hidden=false
 $('#back').textContent='ВЫЙТИ'
 $('#radioTitle').textContent=wifi?'Wi-Fi · Локальная игра':'Комната '+net.code
 statusText('')
 if(net.data)lobby(net.data)
}
function lobby(data){
 roomStatus()
 let end=['won','lost'].includes(data.state)
 $('#launch').hidden=end
 const pin=wifi?.hosting&&!end&&Lan.pin()
 $('#lanPin').hidden=!pin
 if(pin){
  $('#lanPin').textContent='Wi-Fi · '+pin.slice(0,4)+' '+pin.slice(4)
  const url=location.origin+location.pathname+'#wifi-'+pin
  if($('#invite').value!==url)$('#invite').value=url
 }
 $('#invite').hidden=$('#copy').hidden=end||!!wifi&&!pin
 $('#share').hidden=$('#copy').hidden||!navigator.share
 $('#addWifi').hidden=end||!wifi?.hosting||!Wifi.supported()
 const occupied=data.occupied??data.players.length
 $('#addWifi').disabled=occupied>=data.limit
 const mode=data.mode==='arena'?'Ангар · '+occupied+'/'+data.limit+' · До '+Arena.goal+' побед':data.mode==='zone'?'Глава 2 · Мусорщики':data.mode==='story'?'Глава 1 · Глухой эфир':data.mode==='survival'?'Выживание · День '+data.day:'Радиомачта · Батареи '+data.n+'/3'
 $('#roomHint').textContent=data.winner?'Победитель · '+data.winner:end?(data.state==='won'?'Сигнал принят!':'Команда погибла.')+' '+mode:
  wifi?mode+' · '+(wifi.hosting?Lan.hostStatus():'Не отключайся от сети хозяина.') :
  mode+' · Отправь ссылку друзьям. Игра продолжится, пока открыто меню.'
 if(!end&&occupied>data.players.length){
  $('#roomHint').textContent=mode+' · Ждём возвращения игроков ('+(occupied-data.players.length)+'). Место сохраняется до минуты после обрыва связи.'
 }
 let team=data.players.map(o=>o.id+o.nick+':'+o.score).join()+':'+data.leader
 if(team!==net.team){
  net.team=team
  $('#roster').replaceChildren(...data.players.slice().sort((a,b)=>(b.score||0)-(a.score||0)).map(o=>{
   const el=document.createElement('span')
   el.style.borderColor=colors[o.id]
   el.textContent=o.nick+(data.mode==='arena'?' · '+o.score:'')+(o.id===data.id?' · Ты':'')+(o.id===data.leader?' ★':'')
   return el
  }))
 }
}
function resumeRoom(){
 if(net?.state!=='play')return
 $('#radio').hidden=true;$('nav').hidden=false;$('#channel').hidden=false
 $('#bag').hidden=false;active=true;release();resize()
}
function leave(error){
 closeYard()
 closeScene()
 let old=net
 if(!old)return
 closeBag();$('#bag').hidden=true;net=null;others=[]
 closeChannel(old)
 Lan.stopHost();Lan.stop()
 Wifi.finish()
 if(!error)request({op:'leave',code:old.code,token:old.token}).catch(()=>{})
 if(wifi){wifi.close();wifi=null}else remember(null)
 world=solo;solo=null;p=world?.p
 if(world)paintGround()
 notice=flash=hurt=0
 $('#channel').hidden=true;$('#radio').hidden=true
 if(!localMode)history.replaceState(null,'',location.pathname+location.search)
 menu('',world?'Одиночная вылазка сохранена.':'',world?'ПРОДОЛЖИТЬ':'НАЧАТЬ ВЫЛАЗКУ')
 if(error){configure(localMode);statusText(error)}
}
function queueAction(action){
 if(net&&(p?.hp>0||action==='nextZone')&&net.queue.length<3)net.queue.push(action)
}
function inputs(){
 if(net.state==='won'&&net.queue[0]==='nextZone')return {seq:net.ack+1,action:'nextZone'}
 if(!active||portrait||!p||p.hp<=0)return {}
 const x=dx+Number(!!(keys.KeyD||keys.ArrowRight))-Number(!!(keys.KeyA||keys.ArrowLeft))
 const y=dy+Number(!!(keys.KeyS||keys.ArrowDown))-Number(!!(keys.KeyW||keys.ArrowUp))
 const talk=world.zone?(sheet==='amanda'?3:sheet.startsWith('npc:')?Number(sheet.slice(4)):null):reading
 return {x,y,talk,...fireInput(),seq:net.ack+1,action:net.queue[0]}
}
function closeChannel(n){
 const ws=n.ws
 if(!ws)return
 n.ws=null
 n.retryAt=performance.now()+30000
 n.sent=[]
 ws.close()
}
function openChannel(n){
 if(typeof WebSocket!=='function')return
 let ws
 n.retryAt=performance.now()+30000
 try{ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/room')}
 catch{return}
 n.ws=ws;n.sent=[];n.openedAt=performance.now()
 ws.onclose=ws.onerror=()=>{if(n.ws===ws)closeChannel(n)}
 ws.onmessage=e=>{
  if(net!==n||n.ws!==ws)return
  try{
   // Each input gets exactly one ordered reply. Use its own send time for RTT.
   const data=JSON.parse(e.data),start=n.sent.shift()
   if(start==null||(!data.error&&data.code!==n.code))return closeChannel(n)
   acceptSync(n,data,start)
  }catch{closeChannel(n)}
 }
}
function syncInput(n){
 const cmd=inputs()
 if(!cmd.action)delete cmd.seq
 return {op:'sync',code:n.code,token:n.token,rev:n.rev,...cmd}
}
function acceptSync(n,data,start){
 if(data.error)return leave(wifi?'Связь потеряна. Выбери мир заново.':data.error)
 if(data.ack>n.ack){n.queue.shift();n.ack=data.ack}
 if(n.offline){statusText('');n.offline=false}
 n.seen=performance.now()
 n.ping=Math.round(n.ping==null?n.seen-start:.75*n.ping+.25*(n.seen-start))
 applyState(data)
}
async function poll(n){
 if(net!==n)return
 const start=performance.now()
 if(!n.ws&&n.retryAt&&start>=n.retryAt)openChannel(n)
 if(n.ws){
  const ready=n.ws.readyState===WebSocket.OPEN
  if((!ready&&start-n.openedAt>3500)||(n.sent.length&&start-n.sent[0]>2000))closeChannel(n)
  else if(ready){
   // Do not wait one round trip per input. Bound the queue on slow links
   // and only consume quick taps when there is space to send them.
   try{
    if(n.sent.length<10&&n.ws.bufferedAmount<8192){
     n.ws.send(JSON.stringify(syncInput(n)))
     n.sent.push(start)
    }
    return setTimeout(()=>poll(n),n.state==='play'?66:650)
   }catch{closeChannel(n)}
  }
 }
 // Keep playing over HTTP during the handshake or if a proxy blocks WSS.
 let delay=n.state==='play'?wifi?48:(location.protocol==='https:'?110:48):650
 try{
  const data=await request(syncInput(n))
  if(net!==n)return
  if(data.retry)return setTimeout(()=>poll(n),40)
  acceptSync(n,data,start)
 }catch(e){
  if(net!==n)return
  if(wifi&&performance.now()-n.seen>15000)return leave('Связь потеряна. Обнови список и выбери мир заново.')
  delay=750;n.offline=true;release()
  roomStatus();statusText('Нет связи. Переподключение…')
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
 // A teammate can finish the chapter before our last choice is acknowledged.
 // Discard those commands so they cannot block nextZone or run in the new world.
 if(finale||entering)n.queue.length=0
 if(!n.playing||entering){
  if(entering){closeBag();closeScene();closeYard();planning=false;mapMark=null;release()}
  world=data.mode==='arena'?Arena.generate(data.seed):data.zone?Zone.generate(data.seed):generateWorld(data.seed)
  $('nav').classList.toggle('arena',!!world.arena)
  if(world.arena)hangarFloor()
  else paintGround()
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
 if(data.winter)world.winter=data.winter
 if(world.arena){
  world.bombs=data.bombs
  world.loot.forEach((o,i)=>o.taken=data.taken.includes(i))
  n.rev=data.rev
 }
 if(data.houses){
  world.houses=data.houses
  for(let t of world.trees)t.cut=false
  for(let i of data.cuts)world.trees[i].cut=true
  for(let i of data.removed)world.trees[i].removed=true
  n.rev=data.rev
 }
 if(data.chapter){
  if(world.chapter?.stage!==data.chapter.stage){
   mapMark=null
   if(reading!==null)closeScene()
  }
  world.chapter=data.chapter
  if(changed&&data.chapter.stage===0)showScene('intro')
 }
 world.time=data.time
 world.trophies=data.trophies||[]
 world.z=data.z.map(([x,y,hp,face,aim,shot])=>hp?{x,y,hp,face,aim,shot,renegade:true}:{x,y})
 if(me.hp<p.hp)hurt=.17
 if(me.hp<=0||p.hp<=0){release();n.queue.length=0}
 if(!me.shot)delete p.shot
 let xy={x:p.x,y:p.y}
 Object.assign(p,me,{wood:data.wood,n:data.n,tint:colors[n.id]})
 if(dist(xy,me)<16&&!blocked(world,xy))Object.assign(p,xy)
 others=data.players.filter(o=>o!==me).map(o=>({...o,tint:colors[o.id]}))
 if(me.shot){target=me.shot;flash=.06}
 if(me.hp<=0){closeBag();closeScene();closeYard()}
 if(me.hp<=0||room())planning=false
 if(n.event!==data.event){n.event=data.event;say(data.message)}
 if(finale){
  closeBag();closeYard()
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
 const x=p.x+(me.x-p.x)*delta,y=p.y+(me.y-p.y)*delta
 // Network smoothing must never place boots in a wall while turning a corner.
 if(blocked(world,{x,y})){p.x=me.x;p.y=me.y}
 else {p.x=x;p.y=y}
 const lag=performance.now()-net.seen>1600
 const channel=lag?'Нет связи…':p.hp<=0?'Возврат · '+me.wait+' с':(wifi?'Wi-Fi':'Комната '+net.code)+' · '+(net.data.occupied??net.data.players.length)+'/'+net.data.limit+' · '+(net.ping??'…')+' ms'
 if($('#channel').textContent!==channel)$('#channel').textContent=channel
}
function drawTeam(a,b,layer){
 for(let friend of others){
  if(friend.hp<=0)continue
  if(Math.abs(friend.x-p.x)>a-10||Math.abs(friend.y-p.y)>b-6){
   let angle=Math.atan2(friend.y-p.y,friend.x-p.x)
   let x=p.x+Math.cos(angle)*36,y=p.y+Math.sin(angle)*36
   layer.add(Infinity,()=>{rect(x-3,y-3,7,7,'#10252b');rect(x-2,y-2,5,5,friend.tint)})
   continue
  }
  if(world.houses.some(h=>inside(friend,h)&&!inside(p,h)))continue
  layer.add(friend.y,()=>{
   person(friend,true)
   if(friend.shot)line(friend.x,friend.y-8,friend.shot.x,friend.shot.y-9,'#ffec88')
  })
  layer.add(Infinity,()=>{
   g.font='bold 8px monospace'
   const w=Math.ceil(g.measureText(friend.nick).width)+6
   const left=Math.round(friend.x-w/2)
   rect(left,friend.y-30,w,10,'#112326')
   rect(left,friend.y-21,w*friend.hp/100,2,friend.tint)
   g.fillStyle=friend.tint
   g.fillText(friend.nick,left+3,Math.round(friend.y)-23)
  })
 }
}
$('#network').onclick=()=>configure()
$('#local').onclick=()=>configure(true)
$('#addWifi').onclick=()=>Wifi.pair(wifi,net.code).catch(()=>statusText('WebRTC недоступен. Проверь разрешения браузера.'))
$('#joinWifi').onclick=async()=>{
 Lan.stop()
 try{await Wifi.pair(null,null,(transport,code)=>{
  wifi=transport
  $('#code').value=code
  askName('join')
 },()=>{
  if(net)leave('Хозяин отключился от Wi-Fi')
  else{wifi=null;configure(true);statusText('Комната закрыта. Подключись заново.')}
 })}catch{statusText('WebRTC недоступен. Проверь разрешения браузера.')}
}
$('#pairBox').addEventListener('close',()=>{
 if(localMode&&!wifi&&!net&&!pendingOp&&!$('#radio').hidden)Lan.view(false)
})
$('#host').onclick=()=>askName('create')
$('#join').onclick=()=>askName('join')
$('#code').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();askName('join')}}
$('#channel').onclick=showRoom
$('#launch').onclick=()=>{landscape();resumeRoom()}
$('#back').onclick=()=>{
 if(net)leave()
 else if(pendingOp){
  if(!localMode&&location.hash)history.replaceState(null,'',location.pathname+location.search)
  wifi?.close();wifi=null;configure(localMode)
 }else {Lan.stop();$('#radio').hidden=true;localMode=false}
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
$('#limit').oninput=e=>$('#seatCount').textContent=e.target.value
$('#arenaPerks').onclick=e=>{
 const skill=e.target.dataset.perk
 if(skill&&p.points&&world.arena)queueAction('perk:'+skill)
}
$('#lamp').onclick=()=>queueAction('light')
$('#throw').onclick=()=>queueAction('grenade')
for(let mode of ['mission','survival','campaign','zone','arena'])$('#'+mode).onclick=()=>{
 choice=mode==='campaign'?'story':mode
 for(let b of document.querySelectorAll('#modes button'))b.classList.toggle('chosen',b.id===mode)
 $('#limitBox').hidden=mode!=='arena'
 $('#modeHint').textContent=mode==='arena'?'Каждый сам за себя · 10 побед. Веди огонь по лучу фонаря. Укрывайся за контейнерами, собирай припасы и берегись зомби.':mode==='zone'?'Свалка Мёртвой зоны · Построй дом и разыщи пассажиров поезда.':mode==='campaign'?'Глава 1 · Глухой эфир. Решения общие для всей команды.':mode==='survival'?'Без финала. Строй базы, ищи еду и создавай оружие.':'Собери три батареи и запусти радиомачту.'
}
$('#share').onclick=async()=>{
 try{await navigator.share({title:'Глухой эфир',url:$('#invite').value})}
 catch(e){if(e.name!=='AbortError')$('#copy').click()}
}
function nearbyLoot(){
 return world.trophies.filter(t=>Field.reachable(world,p,t)).sort((a,b)=>dist(p,a)-dist(p,b))
}
function gearStrip(){
 const n=Field.load(p),max=Field.capacity(p),color=packColors[p.pack||0]
 return '<div class="gear"><svg viewBox="0 0 24 24" shape-rendering="crispEdges" aria-hidden="true">'+
  '<path fill="#d2c49b" d="M8 1h8v4h-2V3h-4v2H8z"/><path fill="'+color+'" d="M5 4h14v2h2v15h-2v2H5v-2H3V6h2z"/>'+
  '<path fill="#23363a" d="M3 9h18v2H3zM6 14h12v6H6z"/><path fill="#eaba69" d="M10 8h4v5h-4zm0 7h4v2h-4z"/></svg>'+
  '<div><b>'+Field.packs[p.pack||0]+'</b><span>'+n+' / '+max+' яч.</span><i style="--slots:'+max+';--fill:'+Math.min(100,n*100/max)+'%;--shade:'+(n>=max?'#ff8b67':color)+'"></i></div></div>'
}
function fieldMenu(which){
 release();planning=false;closeYard();tab=which
 $('#pack').scrollTop=0
 $('#bagPanel').hidden=false;renderPack()
}
function renderField(button){
 if(tab==='discard'){
  let out='<div class="wide">Оставить одну стопку на земле. Подобрать её сможет любой игрок.</div>'
  for(const [k,size] of Object.entries(Field.stacks))if(p[k]){
   out+=button('drop:'+k,Field.names[k]+' −'+((p[k]-1)%size+1),!!room())
  }
  return out+(room()?'<div class="wide">Сначала выйди на улицу.</div>':'')
 }
 let out=''
 for(const t of nearbyLoot()){
  const title={supplies:'Припасы',infected:'Заражённый',renegade:'Ренегат'}[t.source]
  const prefix='search:'+t.id+':'
  out+='<div class="trade victim"><span>'+title+'</span>'+button(prefix+'all','Забрать всё')+'</div>'
  for(const [k,n] of Object.entries(t.items)){
   const gear=k==='pack'
   out+=button(prefix+k,gear?Field.packs[n]+' · '+Field.slots[n]+' яч.':Field.names[k]+' × '+n,gear&&p.pack>=n)
  }
 }
 return out||'<div class="wide">Рядом больше нет добычи.</div>'
}
function fieldHUD(){
 const list=planning||p.hp<=0||reading!==null?[]:nearbyLoot()
 const b=$('#search')
 $('#bag').hidden=false
 b.hidden=!list.length
 if(list.length){
  b.classList.toggle('raised',!$('#talk').hidden)
  $('#help').hidden=true
  html('#search',list.every(t=>t.source==='supplies')?'Подобрать':'Обыскать')
 }
 if(!$('#bagPanel').hidden)renderPack()
}
$('#search').onclick=()=>fieldMenu('search')
$('#searchTab').onclick=()=>fieldMenu('search')
$('#discardTab').onclick=()=>fieldMenu('discard')
function closeBag(){$('#bagPanel').hidden=true}
$('#closeBag').onclick=closeBag
$('#bag').onclick=()=>{
 if(world.zone||world.chapter)return openYard('items')
 fieldMenu('items')
}
for(let t of ['items','craft','chest'])$('#'+t+'Tab').onclick=()=>{
 if(world.zone||world.chapter){closeBag();return openYard('items')}
 fieldMenu(t)
}
$('#inventory').onclick=e=>{
 const camp=e.target.closest('button')?.dataset.camp
 if(camp)return campClick(camp)
 const cmd=e.target.closest('button')?.dataset.cmd
 if(!cmd)return
 if(net)return queueAction(cmd)
 const msg=Field.action(world,p,cmd)
 if(msg){say(msg,2.4);save();renderPack()}
}
function renderPack(){
 const base=room(),stash=base?.chest
 for(let t of ['items','craft','chest','search','discard'])$('#'+t+'Tab').classList.toggle('current',tab===t)
 $('#craftTab').hidden=!!world.zone||!!world.chapter
 $('#chestTab').hidden=!endless()
 $('#searchTab').hidden=tab!=='search'&&!nearbyLoot().length
 html('#materials',gearStrip()+(endless()?'Брёвна команды '+p.wood+' · Металл '+p.scrap+' · ':'')+'Патроны '+p.ammo)
 const button=(cmd,label,disabled=false)=>'<button data-cmd="'+cmd+'" '+(disabled?'disabled':'')+'>'+label+'</button>'
 let content=''
 if(tab==='search'||tab==='discard')content=renderField(button)
 else if(tab==='items'){
  content=button('use:cans','Съесть консервы × '+p.cans,!p.cans||p.food>=100)+button('use:kits','Аптечка × '+p.kits,!p.kits||p.hp>=100)
  content+='<div class="wide">Сытость '+Math.ceil(p.food)+'/100 · Здоровье '+Math.ceil(p.hp)+'/100<br>Оружие · '+(p.rifle?'Карабин':'Пистолет и нож')+(endless()?'<br>Чертёж карабина · '+(p.plan?'Изучен':'Найди в доме или создай'):'')+'<br>Обыскивай заражённых и Ренегатов. У бандитов бывают рюкзаки на 20 и 32 ячейки.</div>'
 }else if(tab==='craft'){
  if(endless())content=button('study',p.plan?'Чертёж изучен':'Чертёж · 2 бревна + 2 металла',p.plan)
   +button('rifle',p.rifle?'Карабин готов':'Карабин · 4 бревна + 3 металла',!p.plan||p.rifle)
   +button('rounds','8 патронов · 1 металл')
   +button('chest',stash?'Сундук установлен':'Сундук · 4 бревна',!base?.base||stash)
   +'<div class="wide">Металл ищи в домах и у зомби. Для сундука зайди на базу. Карабин бьёт дальше и наносит двойной урон.</div>'
 }else if(!base?.base)content='<div class="wide">Сруби 3 дерева, построй базу и зайди внутрь. Сундук доступен всей команде.</div>'
 else if(!stash)content=button('chest','Установить сундук · 4 бревна')
 else for(let [key,name] of Object.entries({cans:'Еда',kits:'Аптечки',scrap:'Металл',ammo:'Патроны'})){
  content+='<div class="trade"><span>'+name+' · с собой '+p[key]+' / в сундуке '+stash[key]+'</span>'+button('put:'+key,'Внутрь',!p[key])+button('take:'+key,'Взять',!stash[key])+'</div>'
 }
 if(tab==='craft'||tab==='items')content=campMenu(tab==='craft')+content
 html('#inventory',content)
 $('#packMsg').textContent=notice>0?$('#note').textContent:net?'В сети время идёт · Берегись Ренегатов':'Одиночная игра · Время остановлено'
}
let previous
try{previous=JSON.parse(sessionStorage.getItem(sessionKey))}catch{}
const wifiInvite=location.hash.match(/^#wifi-(\d{8})$/)?.[1]
if(wifiInvite&&/^https?:$/.test(location.protocol)){
 history.replaceState(null,'',location.pathname+location.search)
 configure(true);$('#quickCode').value=wifiInvite;Lan.connect(wifiInvite)
}else if(invited&&/^https?:$/.test(location.protocol)){
 configure();$('#code').value=invited
 askName('join')
}else if(previous&&/^https?:$/.test(location.protocol)){
 configure();enter('sync',previous)
}
