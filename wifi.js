'use strict'
// Offline co-op. Only the host runs the simulation. No STUN or relay server. Discovery is optional.
const Wifi=(()=>{
 const supported=()=>typeof RTCPeerConnection==='function'&&!!globalThis.crypto?.getRandomValues
 const entropy={
  randomInt(a,b){
   if(b===undefined){b=a;a=0}
   const range=b-a,limit=Math.floor(2**32/range)*range
   let x
   do{x=crypto.getRandomValues(new Uint32Array(1))[0]}while(x>=limit)
   return a+x%range
  },
  tokenHex:()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,'0')).join('')
 }
 function host(){
  const engine=createRooms({...zoneCore,size,playerName,generateWorld,makePlan,beginChapter,chapterAction,chapterTick,chapterShelter},Zone,entropy)
  const timer=setInterval(engine.tick,1000/30),peers=new Map()
  let code
  const remote=new Map()
  // Remote player credentials stay on the host. A random peer ID identifies
  // a forwarded guest, just as a data channel identifies a direct guest.
  function forward(peer,d){
   if(!code||d.code!==code)return {error:'Мир недоступен'}
   if(d.op==='ping')return {pong:true}
   for(const [id,token] of remote)if(!engine.rooms.get(code)?.members.has(token))remote.delete(id)
   const token=remote.get(peer)
   if(token?!['sync','leave'].includes(d.op):d.op!=='join')return {error:'Войди в мир заново'}
   const result=engine.handle({...d,code,token})
   if(result.token){remote.set(peer,result.token);result.token='local'}
   if(result.left)remote.delete(peer)
   return result
  }
  function attach(pc,ch){
   let token
   let idle=setTimeout(()=>release(),90000)
   peers.set(pc,ch)
   const release=()=>{
    clearTimeout(idle)
    if(!peers.delete(pc))return
    if(token)engine.handle({op:'leave',code,token})
    pc.close()
   }
   ch.onclose=release
   pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed')release()}
   ch.onmessage=e=>{
    if(typeof e.data!=='string'||e.data.length>2048||ch.bufferedAmount>128*1024)return
    try{
     const {id,d}=JSON.parse(e.data)
     if(!Number.isSafeInteger(id)||!d||d.code!==code)return
     if(d.op==='ping'&&!token){
      clearTimeout(idle);idle=setTimeout(()=>release(),90000)
      ch.send(JSON.stringify({id,data:{pong:true}}));return
     }
     if(token?!['sync','leave'].includes(d.op):d.op!=='join')return
     // Bind each guest to its own channel. Never accept a guest-supplied identity.
     const data=engine.handle({...d,code,token})
     if(data.token){clearTimeout(idle);token=data.token}
     if(data.left){token=null;release();return}
     ch.send(JSON.stringify({id,data}))
    }catch{release()}
   }
  }
  return {
   hosting:true,attach,forward,
   request(d){
    const data=engine.handle(d)
    if(d.op==='create')code=data.code
    // Same serialization boundary as HTTP, so the renderer cannot mutate server state.
    return Promise.resolve(JSON.parse(JSON.stringify(data)))
   },
   close(){
    clearInterval(timer)
    for(const [pc,ch] of peers){ch.close();pc.close()}
    peers.clear();remote.clear();engine.rooms.clear()
   }
  }
 }
 function guest(pc,ch,disconnect){
  let seq=0,closed=false
  const pending=new Map()
  function close(){
   if(closed)return
   closed=true
   for(const fail of pending.values())fail({error:'Хозяин отключился от Wi-Fi'})
   pending.clear();ch.close();pc.close()
  }
  function lost(){if(!closed){close();disconnect()}}
  pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed')lost()}
  ch.onclose=lost
  ch.onmessage=e=>{
   try{
    const {id,data}=JSON.parse(e.data)
    pending.get(id)?.(data)
   }catch{lost()}
  }
  return {
   hosting:false,close,
   request(d){
    return new Promise((resolve,reject)=>{
     if(closed||ch.readyState!=='open')return reject(Error('offline'))
     const id=++seq
     const timeout=setTimeout(()=>{pending.delete(id);reject(Error('timeout'))},4000)
     pending.set(id,data=>{clearTimeout(timeout);pending.delete(id);resolve(data)})
     ch.send(JSON.stringify({id,d}))
    })
   }
  }
 }
 // Compress complete, non-trickle ICE descriptions to fit in a single QR per direction.
 async function encode(desc,code,key){
  const raw=new TextEncoder().encode(JSON.stringify([desc.type,code,key,desc.sdp]))
  let bytes=raw,format='T1.'
  if(typeof CompressionStream==='function'){
   bytes=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer())
   format='TZ.'
  }
  return format+btoa(String.fromCharCode(...bytes))
 }
 async function decode(text,expected){
  const s=text.trim()
  if(!/^T[1Z]\.[A-Za-z0-9+/=]{30,12000}$/.test(s))throw Error('Это не код игры. Скопируй его целиком.')
  const bytes=Uint8Array.from(atob(s.slice(3)),c=>c.charCodeAt(0))
  let raw=bytes
  if(s.startsWith('TZ.')){
   if(!globalThis.DecompressionStream)throw Error('Открой игру в свежей версии Chrome.')
   const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader()
   raw=new Uint8Array(16384)
   let n=0
   while(true){
    const {done,value}=await reader.read()
    if(done)break
    if(n+value.length>raw.length){reader.cancel();throw Error('Некорректный код')}
    raw.set(value,n);n+=value.length
   }
   raw=raw.subarray(0,n)
  }
  const [type,code,key,sdp]=JSON.parse(new TextDecoder().decode(raw))
  if(type!==expected||!/^\d{6}$/.test(code)||!/^\w{16}$/.test(key)||typeof sdp!=='string'||!sdp.includes('m=application'))throw Error('Нужен '+(expected==='answer'?'ответ друга':'код хозяина'))
  return {code,key,desc:{type,sdp}}
 }
 async function gather(pc,description){
  await pc.setLocalDescription(description)
  if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
   const done=()=>{clearTimeout(timer);pc.onicegatheringstatechange=null;resolve()}
   const timer=setTimeout(done,4500)
   pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')done()}
  })
  if(!pc.localDescription?.sdp.includes('a=candidate:'))throw Error('Нет локального адреса. Проверь Wi-Fi и разрешения браузера, затем повтори вход.')
  return pc.localDescription
 }
 const box=$('#pairBox'),qr=$('#wifiQR'),video=$('#wifiCamera'),field=$('#wifiText')
 const tip=msg=>{$('#wifiStatus').textContent=msg}
 let current=null,camera,scanning=0
 function stopCamera(){
  scanning++
  $('#wifiScan').textContent=current?.host?'Сканировать ответ':'Сканировать QR'
  camera?.getTracks().forEach(t=>t.stop())
  camera=null;video.srcObject=null;video.hidden=true
  qr.hidden=!current?.out
  $('#wifiPlaceholder').toggleAttribute('hidden',!!current?.out)
 }
 function finish(){
  const state=current
  if(!state)return
  current=null;stopCamera()
  clearTimeout(state.timer)
  if(!state.ready)state.pc.close()
  box.close();field.value=''
 }
 function drawQR(text){
  const m=qrcode(0,'L')
  m.addData(text);m.make()
  const n=m.getModuleCount()
  qr.width=qr.height=(n+8)*5
  const ctx=qr.getContext('2d')
  ctx.fillStyle='white';ctx.fillRect(0,0,qr.width,qr.height);ctx.fillStyle='black'
  for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(m.isDark(i,j))ctx.fillRect((j+4)*5,(i+4)*5,5,5)
  qr.hidden=false;$('#wifiPlaceholder').setAttribute('hidden','')
 }
 function watch(state,ch){
  const opened=()=>{
   ch.onopen=null
   if(state!==current)return state.pc.close()
   state.ready=true
   finish()
   if(state.host){
    state.host.attach(state.pc,ch)
    statusText('Связь установлена. Друг вводит никнейм.')
   }else state.connected(guest(state.pc,ch,state.disconnect),state.code)
  }
  if(ch.readyState==='open')opened()
  else ch.onopen=opened
 }
 function waitLink(state){
  state.timer=setTimeout(()=>{
   if(state===current)tip('Нет связи. Проверьте общую сеть и изоляцию клиентов на точке доступа. Закройте окно и повторите обмен.')
  },25000)
 }
 function showOutput(state,text){
  if(current!==state)return
  state.out=text
  $('#wifiCopy').hidden=false
  try{drawQR(text)}catch{tip('QR не помещается. Скопируй код как текст.')}
 }
 function controls(read){
  for(const id of ['wifiScan','wifiPhoto','wifiPaste'])$('#'+id).hidden=!read
  $('#wifiManual').hidden=true
  field.value=''
 }
 function problem(e){
  return e.name==='Error'?e.message:'Код не подошёл. Проверь его или создай новое приглашение.'
 }
 async function accept(text){
  const state=current
  if(!state||state.busy)return
  stopCamera();state.busy=true
  try{
   const data=await decode(text,state.host?'answer':'offer')
   if(current!==state)return
   if(state.host&&(data.code!==state.code||data.key!==state.key))throw Error('Этот ответ для другого приглашения')
   await state.pc.setRemoteDescription(data.desc)
   if(current!==state)return
   controls(false)
   if(state.host){
    tip('Устанавливаем соединение…')
   }else{
    state.code=data.code
    tip('Готовим ответ…')
    const answer=await gather(state.pc,await state.pc.createAnswer())
    const out=await encode(answer,data.code,data.key)
    if(current!==state)return
    $('#wifiStep').textContent='2 / 2 · Ответ хозяину'
    $('#wifiHelp').textContent='Покажи этот QR хозяину. После сканирования откроется ввод никнейма.'
    tip('Ожидаем хозяина…')
    showOutput(state,out)
   }
   waitLink(state)
  }catch(e){if(current===state){state.busy=false;tip(problem(e))}}
 }
 async function pair(host,code,connected,disconnect){
  if(current)return
  const pc=new RTCPeerConnection({iceServers:[]})
  const state=current={pc,host,code,connected,disconnect,key:entropy.tokenHex().slice(0,16)}
  stopCamera();controls(!host);$('#wifiCopy').hidden=true
  $('#wifiStep').textContent=host?'1 / 2 · Пригласи друга':'1 / 2 · Войти по Wi-Fi'
  $('#wifiHelp').textContent=host?'Покажи QR другу. Когда на его телефоне появится ответ, отсканируй его здесь.':'Подключись к Wi-Fi хозяина и отсканируй QR с его экрана. Камера нужна только для чтения кода.'
  tip(host?'Готовим приглашение…':'')
  box.showModal()
  if(!host){
   pc.ondatachannel=e=>{pc.ondatachannel=null;watch(state,e.channel)}
   return
  }
  try{
   watch(state,pc.createDataChannel('taiga'))
   const offer=await gather(pc,await pc.createOffer())
   const out=await encode(offer,code,state.key)
   if(state!==current)return
   controls(true);tip('')
   $('#wifiScan').textContent='Сканировать ответ'
   showOutput(state,out)
  }catch(e){if(state===current)tip(problem(e))}
 }
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true})
 function readFrame(input,w,h){
  const k=Math.min(1,1100/Math.max(w,h))
  canvas.width=Math.round(w*k);canvas.height=Math.round(h*k)
  ctx.drawImage(input,0,0,canvas.width,canvas.height)
  const frame=ctx.getImageData(0,0,canvas.width,canvas.height)
  return jsQR(frame.data,frame.width,frame.height,{inversionAttempts:'dontInvert'})?.data
 }
 $('#wifiScan').onclick=async()=>{
  if(camera){stopCamera();tip('');return}
  if(!navigator.mediaDevices?.getUserMedia)return tip('Камера недоступна. Выбери фото QR или вставь код.')
  const gen=++scanning
  try{
   const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280}},audio:false})
   if(scanning!==gen){stream.getTracks().forEach(t=>t.stop());return}
   camera=stream;video.srcObject=stream;video.hidden=false;qr.hidden=true;$('#wifiPlaceholder').setAttribute('hidden','')
   $('#wifiScan').textContent='Выключить камеру'
   tip('Помести весь QR в кадр')
   const scan=()=>{
    if(scanning!==gen)return
    if(video.videoWidth&&video.readyState>=2){
     const result=readFrame(video,video.videoWidth,video.videoHeight)
     if(result){accept(result);return}
    }
    setTimeout(scan,240)
   }
   scan()
  }catch{if(scanning===gen)tip('Нет доступа к камере. Выбери фото QR или вставь код.')}
 }
 $('#wifiPhoto').onclick=()=>{stopCamera();$('#wifiFile').click()}
 $('#wifiFile').onchange=async e=>{
  const file=e.target.files[0],state=current
  e.target.value=''
  if(!file)return
  try{
   const pic=await createImageBitmap(file)
   if(state!==current){pic.close();return}
   const result=readFrame(pic,pic.width,pic.height)
   pic.close()
   if(result)return accept(result)
  }catch{}
  tip('Не удалось прочитать QR. Сними его крупнее или вставь код.')
 }
 $('#wifiPaste').onclick=()=>{stopCamera();$('#wifiManual').hidden=false;field.readOnly=false;field.value='';$('#wifiApply').hidden=false;field.focus()}
 $('#wifiApply').onclick=()=>accept(field.value)
 $('#wifiCopy').onclick=async()=>{
  const text=current?.out
  if(!text)return
  try{await navigator.clipboard.writeText(text);tip('Код скопирован')}
  catch{
   $('#wifiManual').hidden=false;field.readOnly=true;field.value=text;$('#wifiApply').hidden=true
   field.focus();field.select()
   try{if(document.execCommand('copy'))return tip('Код скопирован')}catch{}
   tip('Скопируй выделенный текст')
  }
 }
 $('#wifiCancel').onclick=finish
 box.oncancel=e=>{e.preventDefault();finish()}
 window.addEventListener('pagehide',finish)
 return {host,pair,finish,supported,gather,guest,peerId:entropy.tokenHex}
})()
