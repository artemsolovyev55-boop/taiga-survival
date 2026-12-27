'use strict'
// The host keeps the game simulation. Each RTT is measured
// over the same connection the guest will use after choosing a nickname.
const Lan=(()=>{
 const web=/^https?:$/.test(location.protocol)
 const privateHost=/^(localhost$|127\.|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\]$)/.test(location.hostname)
 const enabled=web&&(Wifi.supported()||privateHost&&!!globalThis.crypto?.getRandomValues)
 const modes={zone:'Мусорщики',story:'Глухой эфир',arena:'Ангар',mission:'Радиомачта',survival:'Выживание'}
 const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 const channel=()=>new RTCPeerConnection({iceServers:[]})
 const list=$('#lanList'),note=$('#lanNote')
 // Hosted worlds can only be found with their invite.
 $('#lanPublic').checked=true
 let advert=null,search=null
 const transport=async(data,keepalive=false)=>{
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),5000)
  try{
   const res=await fetch('/lan',{method:'POST',headers:{'Content-Type':'application/json',...(data.op==='listen'?{'X-Taiga-Batch':'1'}:{})},
    body:JSON.stringify(data),signal:controller.signal,cache:'no-store',keepalive})
   if(!res.ok)throw Error('offline')
   return await res.json()
  }finally{clearTimeout(timeout)}
 }
 function withdraw(entry){
  if(entry.id)transport({op:'close',id:entry.id,owner:entry.owner},true).catch(()=>{})
 }
 function stopHost(){
  const a=advert
  if(!a)return
  advert=null;clearTimeout(a.timer);withdraw(a)
  for(const pc of a.pending)pc.close()
 }
 async function answer(a,offer){
  if(a.pending.size>=16)return
  const pc=channel()
  a.pending.add(pc)
  const discard=()=>{a.pending.delete(pc);pc.close()}
  const timeout=setTimeout(discard,18000)
  try{
   pc.ondatachannel=e=>{
    pc.ondatachannel=null
    const ch=e.channel
    function open(){
     clearTimeout(timeout)
     if(advert!==a||ch.label!=='taiga')return discard()
     a.pending.delete(pc)
     a.host.attach(pc,ch)
    }
    if(ch.readyState==='open')open()
    else ch.onopen=open
   }
   await pc.setRemoteDescription({type:'offer',sdp:offer.sdp})
   const desc=await Wifi.gather(pc,await pc.createAnswer())
   if(advert!==a)return discard()
   const r=await transport({op:'answer',id:a.id,owner:a.owner,call:offer.call,sdp:desc.sdp})
   if(!r.ok)discard()
  }catch{clearTimeout(timeout);discard()}
 }
 // On a local Node server, the same private address can carry packets for
 // phones that cannot negotiate a direct channel. Never relay via the web.
 async function listen(a,id,owner){
  let replies=[]
  while(advert===a&&a.id===id){
   try{
    const r=await transport({op:'listen',id,owner,replies})
    if(advert!==a||a.id!==id)return
    if(!r.requests)throw Error()
    replies=r.requests.map(({key,peer,d})=>({key,data:a.host.forward(peer,d)}))
   }catch{replies=[];await delay(600)}
  }
 }
 function advertise(host,room,nick){
  stopHost()
  if(!enabled||!$('#lanPublic').checked)return
  const a=advert={host,pending:new Set(),message:'Добавляем мир в список…'}
  async function update(){
   if(advert!==a)return
   const data=room.data
   if(!data)return stopHost()
   let wait=1500
   try{
    const r=await transport({op:'advertise',id:a.id,owner:a.owner,nick,
     active:data.state==='play',mode:data.mode,count:data.occupied??data.players.length,limit:data.limit,code:data.code})
    if(advert!==a){if(r.id)withdraw(r);return}
    if(r.error){
     if(r.error==='expired'){a.id=a.owner=undefined;wait=500}
     else wait=10000
     throw Error(r.error)
    }
    const start=r.local&&a.id!==r.id
    a.id=r.id;a.owner=r.owner;a.pin=r.pin
    if(start)listen(a,r.id,r.owner)
    a.message=r.local?'Мир в списке. Держи вкладку открытой.':'Пришли ссылку или назови код друзьям в том же Wi-Fi. Оставь игру открытой.'
    for(const offer of r.offers)answer(a,offer)
   }catch{a.pin=null;a.message='Нет связи с каталогом. Используй обмен QR.'}
   if(advert===a)a.timer=setTimeout(update,wait)
  }
  update()
 }
 function hostStatus(){return advert?.message||'Вход по приглашению. Для каждого друга создай новый QR.'}
 function remove(row){
  row.failed=true
  clearTimeout(row.timer);clearTimeout(row.deadline)
  row.link?.close();row.pc?.close();row.element.remove()
 }
 function stop(){
  if(!search)return
  const old=search;search=null;clearTimeout(old.timer)
  for(const row of old.rows.values())remove(row)
  old.rows.clear()
 }
 function state(row,label,ok=false){
  row.ping.textContent=label
  row.element.disabled=!ok
  row.element.classList.toggle('ready',ok)
 }
 function fallback(row){
  if(row.taken||row.failed||row.link||row.forwarding)return
  if(!row.local)return failed(row)
  row.forwarding=true
  clearTimeout(row.deadline)
  row.pc?.close()
  const peer=Wifi.peerId()
  let closed=false
  row.link={
   hosting:false,forwarded:true,
   close(){closed=true},
   async request(d){
    if(closed)throw Error('offline')
    const r=await transport({op:'forward',id:row.info.id,peer,d})
    if(!r.data)throw Error('offline')
    return r.data
   }
  }
  ping(row)
 }
 function failed(row){
  if(row.taken||row.failed)return
  row.failed=true
  clearTimeout(row.timer);clearTimeout(row.deadline)
  row.link?.close();row.pc?.close()
  state(row,'Нет связи')
  if(search?.direct)note.textContent='Нет прямой связи. Проверьте общий Wi-Fi и доступ браузера к локальной сети. Если связь заблокирована, создайте комнату в «Игре по сети».'
 }
 function take(row){
  if(!search||!row.link||row.element.disabled||net||busy)return
  row.taken=true
  clearTimeout(row.timer)
  search.rows.delete(row.info.id)
  stop();list.replaceChildren()
  wifi=row.link
  $('#code').value=row.info.code
  askName('join')
  $('#radioTitle').textContent='Мир · '+row.info.nick
 }
 async function ping(row){
  if(row.taken||row.failed)return
  try{
   const start=performance.now()
   const data=await row.link.request({op:'ping',code:row.info.code})
   if(!data.pong)throw Error()
   const ms=Math.max(1,Math.round(performance.now()-start))
   if(row.taken||row.failed)return
   if(row.forwarding)row.mode.textContent=modes[row.info.mode]+' · LAN'
   row.samples.push(ms)
   if(row.samples.length>3)row.samples.shift()
   const sorted=[...row.samples].sort((a,b)=>a-b)
   state(row,sorted[Math.floor(sorted.length/2)]+' ms',true)
   if(search?.direct)return take(row)
   row.timer=setTimeout(()=>ping(row),row.samples.length<3?220:3000)
  }catch{failed(row)}
 }
 async function probe(s,row){
  const id=row.info.id
  const live=()=>s===search&&s.rows.get(id)===row&&!row.failed&&!row.forwarding
  try{
   if(!Wifi.supported())return fallback(row)
   const pc=row.pc=channel(),ch=pc.createDataChannel('taiga')
   row.deadline=setTimeout(()=>fallback(row),row.local?6500:19000)
   ch.onopen=()=>{
    if(!live())return pc.close()
    clearTimeout(row.deadline)
    row.link=Wifi.guest(pc,ch,()=>{
     if(!row.taken)return failed(row)
     if(wifi!==row.link)return
     if(net)leave('Хозяин отключился от Wi-Fi')
     else{wifi=null;configure(true);statusText('Мир закрыт. Выбери другой.')}
    })
    ping(row)
   }
   const desc=await Wifi.gather(pc,await pc.createOffer())
   if(!live())return
   const request=await transport({op:'offer',id,sdp:desc.sdp})
   if(!request.ticket)throw Error()
   while(live()){
    await delay(500)
    if(!live())return
    const result=await transport({op:'receive',id,call:request.call,ticket:request.ticket})
    if(result.error)throw Error()
    if(result.answer){
     if(live())await pc.setRemoteDescription({type:'answer',sdp:result.answer})
     return
    }
   }
  }catch{fallback(row)}
 }
 function render(s,worlds){
  for(const [id,row] of s.rows){
   const info=worlds.find(w=>w.id===id)
   if(!info||row.failed||row.full!==(info.count>=info.limit)){
    s.rows.delete(id);remove(row)
   }
  }
  for(const info of worlds){
   let row=s.rows.get(info.id)
   if(!row){
    const element=document.createElement('button')
    element.className='lanWorld'
    const title=document.createElement('strong'),capacity=document.createElement('span'),ping=document.createElement('b')
    const name=document.createElement('span'),mode=document.createElement('small')
    title.append(name,mode);element.append(title,capacity,ping);list.append(element)
    row={local:s.local,info,element,name,mode,capacity,ping,full:info.count>=info.limit,samples:[]}
    s.rows.set(info.id,row)
    element.onclick=()=>take(row)
    state(row,row.full?'Заполнен':'Проверка…')
    if(!row.full)probe(s,row)
   }
   row.info=info
   row.name.textContent=info.nick
   row.mode.textContent=(modes[info.mode]||'Мир')+(row.forwarding?' · LAN':'')
   row.capacity.textContent=info.count+' / '+info.limit
  }
  note.textContent=worlds.length?'Выбери мир после проверки связи. Пинг измеряется до хозяина.':'Миров пока нет. Откройте один адрес игры в общей сети Wi-Fi.'
 }
 async function connect(pin){
  if(!enabled||net||busy||pendingOp||!localMode)return
  if(!/^\d{8}$/.test(pin)){note.textContent='Введи 8 цифр с экрана хозяина.';return}
  stop();list.replaceChildren()
  const s=search={rows:new Map(),direct:true}
  note.textContent='Ищем мир…'
  try{
   const data=await transport({op:'lookup',pin})
   if(search!==s)return
   if(data.error==='busy'){note.textContent='Слишком много попыток. Попробуй через минуту.';return}
   if(!data.worlds?.length){note.textContent='Мир не найден. Проверь код и адрес сайта у хозяина.';return}
   s.local=data.local
   render(s,data.worlds)
   const info=data.worlds[0]
   note.textContent=info.count>=info.limit?'Все места заняты.':'Подключаемся к миру · '+info.nick+'…'
  }catch{if(search===s)note.textContent='Для входа по коду нужен сервер. Без интернета используй обмен QR.'}
 }
 $('#quickJoin').onsubmit=e=>{
  e.preventDefault()
  const field=$('#quickCode')
  field.blur();connect(field.value.replace(/\s/g,''))
 }
 function browse(){
  stop();list.replaceChildren()
  $('#quickJoin').hidden=!enabled
  $('#listTitle').hidden=!enabled||!privateHost
  if(!enabled){
   note.textContent=web?'Для локальной игры нужен браузер с WebRTC.':'В файле доступен вход по QR. Для списка откройте один адрес сервера игры по Wi-Fi.'
   return
  }
  if(!privateHost){
   note.textContent='Подключитесь к одной сети Wi-Fi. Введи 8 цифр с экрана хозяина или открой его ссылку. Для входа нужен интернет.'
   return
  }
  note.textContent='Ищем миры…'
  const s=search={rows:new Map()}
  async function poll(){
   if(s!==search)return
   try{
    const data=await transport({op:'list'})
    if(s!==search)return
    if(!Array.isArray(data.worlds))throw Error()
    s.local=data.local
    render(s,data.worlds)
   }catch{
    if(s!==search)return
    note.textContent='Список недоступен. Используй QR или открой общий локальный сервер.'
   }
   s.timer=setTimeout(poll,4000)
  }
  poll()
 }
 function view(create){
  stop()
  $('#lanJoin').classList.toggle('chosen',!create)
  $('#lanCreate').classList.toggle('chosen',create)
  $('#lanBrowser').hidden=create
  $('#worldSetup').hidden=!create
  $('#lanPublicRow').hidden=!enabled||!create||!Wifi.supported()
  $('#lanScope').textContent=privateHost?'Показывать мир в локальной сети':'Вход по ссылке или коду через сайт'
  if(!Wifi.supported())$('#lanPublic').checked=true
  $('#joinWifiRow').hidden=create||!Wifi.supported()
  $('#lanRefresh').hidden=!enabled
  if(!create)browse()
 }
 $('#lanCreate').onclick=()=>view(true)
 $('#lanJoin').onclick=()=>view(false)
 $('#lanRefresh').onclick=browse
 window.addEventListener('pagehide',()=>{stop();stopHost()})
 return {stop,view,advertise,stopHost,hostStatus,enabled,connect,pin:()=>advert?.pin}
})()
