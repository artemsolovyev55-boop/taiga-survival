'use strict'
// Report actual transport latency. Do not locate the player or guess a city from a proxy.
const connectionLabel=$('#connection')
function linkInfo(status,ping,region){
 connectionLabel.textContent=[status,ping==null?'':ping+' ms',region].filter(Boolean).join(' · ')
 connectionLabel.dataset.state=status==='Нет связи'?'down':'up'
}
let checkNumber=0
async function probeServer(){
 const id=++checkNumber
 if(localMode)return linkInfo('Локальная сеть',null,'Сервер на устройстве хозяина')
 linkInfo('Проверка сервера…')
 const start=performance.now()
 try{
  const res=await fetch('/status.json',{cache:'no-store',signal:AbortSignal.timeout(6000)})
  if(!res.ok)throw Error()
  const data=await res.json()
  if(id===checkNumber&&!net)linkInfo('Онлайн',Math.round(performance.now()-start),data.region||location.hostname+' · Регион не указан')
 }catch{if(id===checkNumber&&!net)linkInfo('Нет связи')}
}
setInterval(()=>{if(!net&&!localMode&&!$('#radio').hidden)probeServer()},12000)
function roomStatus(){
 const lost=net.offline||performance.now()-net.seen>2000
 const region=wifi?(wifi.hosting?'Ваше устройство':wifi.forwarded?'Через сервер LAN':'Устройство хозяина'):net.data.region||location.hostname+' · Регион не указан'
 linkInfo(lost?'Нет связи':wifi?'Wi-Fi':'Онлайн',lost?null:net.ping,region)
}
function snow(t,storm=false){
 const n=c.width*c.height/(storm?380:770)
 for(let i=0;i<n;i++){
  const depth=1+i%3
  const x=(i*131+t*(storm?42:6)*depth+Math.sin(i+t)*5+c.width)%c.width
  const y=(i*193+t*depth*(storm?17:9))%c.height
  rect(x,y,storm?3:depth===3?2:1,depth===3?2:1,depth===1?'#e1faff75':'#f5fcffd9')
 }
}
function campArt(visible,layer){
 const winter=Winter.init(world)
 for(const o of winter.camps)if(visible(o)){
  const {x,y}=o
  if(o.type==='tent'){
   rect(x-19,y-5,39,13,'#24405366')
   for(let j=0;j<21;j++){
    const d=Math.floor(j*.65)
    rect(x-6-d,y-16+j,13+d*2,1,'#243643')
    if(j>0)rect(x-6-d+1,y-16+j,11+d*2,1,j<4?'#ecffff':'#407474')
    if(j>3)rect(x-d,y-16+j,2*d,1,'#de7637')
    if(j>6)rect(x-d+3,y-16+j,2*d-6,1,'#412f30')
   }
   rect(x+10,y-2,3,4,'#ffe692')
  }else{
   rect(x-10,y-3,21,7,'#523c3299')
   for(let i=0;i<8;i++)rect(x-1+Math.cos(i*.79)*9,y-2+Math.sin(i*.79)*4,4,3,i%2?'#475461':'#69798b')
   rect(x-7,y-1,15,2,'#63321e')
   if(o.until<=world.time)continue
   const glow=g.createRadialGradient(x,y,1,x,y,43)
   glow.addColorStop(0,'#ffb13ec9');glow.addColorStop(1,'#ff922100')
   rect(x-43,y-43,86,86,glow)
   for(let i=-2;i<=2;i++){
    const h=7+Math.sin(i*7+world.time*10)*3+(2-Math.abs(i))*3
    rect(x+i*2,y-h,3,h,'#fa5622');rect(x+i*2,y-h*.65,2,h*.65,'#ffdc4c')
    if(i>0)rect(x+i*3-5,y-10-(world.time*19+i*7)%17,1,2,'#ffb820')
   }
   rect(x-2,y-5,5,5,'#fff6bb')
  }
 }
 if(room())for(const o of winter.rolls)if(visible(o)&&inside(o,room()))layer.add(o.y-1,()=>{
  rect(o.x-8,o.y-5,16,8,'#152933');rect(o.x-7,o.y-4,14,6,'#50c0ac')
  for(const a of [-4,3])rect(o.x+a,o.y-4,2,6,'#155363')
  rect(o.x-6,o.y-4,12,1,'#b3ffed')
 })
}
function temperatureHUD(t){
 const b=$('#temperature')
 b.hidden=!!world.arena
 if(world.arena)return
 const temp=p.temp??36.6,place=Winter.warmth(world,p)
 const rest=Math.ceil((p.restUntil||0)-world.time)
 const status=rest>0?' · '+rest+' с':place?' ↑':temp<35.5?' !':''
 b.textContent=temp.toFixed(1).replace('.',',')+'°C'+status
 b.dataset.state=place?'warm':temp<35.5?'cold':'ok'
 if(!room())snow(t,world.zone&&Zone.weather(world)===1)
 if(temp<35.5){
  g.strokeStyle='#9ee7ff99';g.lineWidth=5;g.strokeRect(0,0,c.width,c.height)
 }
}
function campMenu(build){
 const heat=Winter.warmth(world,p),wood=world.zone?.stock.wood??p.wood
 const btn=(k,text,disabled)=>'<button data-camp="camp:'+k+'" '+(disabled?'disabled':'')+'>'+text+'</button>'
 const f=Winter.fireNear(world,p)
 const temp=(p.temp??36.6).toFixed(1).replace('.',',')
 const info=temp+' °C · '+(build?wood+' бр. · ':'')+(heat||'На морозе')+(f?' · Костёр '+Math.max(0,Math.ceil(f.until-world.time))+' с':'')
 const rest=p.sleepingBag?btn('rest','Спальник · Отдых 10 с',!heat||p.food<10||p.restUntil>world.time):''
 return '<div class="camp wide"><strong>'+info+'</strong>'+
  (build?btn('fire','Костёр · 2 бр.',wood<2||room())+btn('tent','Палатка · 4 бр.',wood<4||room()):'')+
  (f?btn('fuel','Дрова · 1 бр.',wood<1):'')+rest+
  '<small>'+(build?'Строй на свободном месте под ногами. ':'')+
  (p.sleepingBag?'Отдых в тепле стоит 10 сытости. Стой на месте.':'Ищи бирюзовый спальный мешок в домах.')+'</small></div>'
}
function campClick(cmd){
 if(!active||!cmd||world.arena)return
 if(net)queueAction(cmd)
 else{
  const result=Winter.action(world,p,cmd)
  if(result)say(result,3)
  save()
 }
 closeBag();closeYard()
}
$('#temperature').onclick=()=>world.chapter||world.zone?openYard('build'):fieldMenu('craft')

// Hangar floor, cargo and flashlight cones. Obstacles use the simulation's ray test.
function hangarFloor(){
 const n=world.size
 terrain.width=terrain.height=n
 const ctx=terrain.getContext('2d'),rand=random(world.seed)
 const d=(x,y,w,h,k)=>rect(x,y,w,h,k,ctx)
 d(0,0,n,n,'#283842')
 for(let x=0;x<n;x+=30)for(let y=0;y<n;y+=30){
  d(x,y,29,29,rand()<.5?'#374650':'#36434c')
  d(x+2,y+2,1,1,'#667481')
 }
 for(let i=0;i<3500;i++)d(rand()*n,rand()*n,rand()*6,1,rand()<.5?'#253341':'#48535a')
 for(let i=0;i<n;i+=120){
  for(let a=0;a<n;a+=15){d(a,i,10,1,'#c09447');d(i,a,1,10,'#c09447')}
  d(0,i,6,9,'#fd952f');d(n-6,i,6,9,'#fd952f')
 }
 for(const b of world.boxes){
  const [ink,mid,lite]=[['#542920','#aa4a2e','#da7548'],['#182d48','#28617c','#5096ae'],['#463629','#92703d','#d5a657'],['#1e4040','#387264','#6ca08c']][b.color]
  const x=b.x-b.rx,y=b.y-b.ry,u=2*b.rx,v=2*b.ry
  d(x+3,y+3,u+4,v+4,'#152128aa')
  d(x-1,y-8,u+2,v+9,ink);d(x,y-7,u,v,mid)
  for(let i=2;i<u-2;i+=5){d(x+i,y-5,2,v-3,ink);d(x+i+2,y-5,1,v-3,lite)}
  d(x,y-8,u,2,lite);d(x,y+v-7,u,2,lite)
  d(x+3,y+v-4,8,2,'#ffd680');d(x+u-7,y+v-4,4,2,'#dbe8df')
 }
}
function beam(o){
 const a=Math.atan2(o.lookY,o.lookX),x=o.x,y=o.y-7
 g.beginPath();g.moveTo(x,y)
 for(let j=-22;j<=22;j++){
  const dx=Math.cos(a+j*.029),dy=Math.sin(a+j*.029)
  const d=Arena.ray(world,o,dx,dy,162)
  g.lineTo(x+d*dx,y+d*dy)
 }
 const grad=g.createRadialGradient(x,y,0,x,y,162)
 grad.addColorStop(0,'#ffe6ad99');grad.addColorStop(1,'#fff9d800')
 g.closePath();g.fillStyle=grad;g.fill()
}
function drawArena(t){
 const a=c.width>>1,b=c.height>>1
 g.save();g.translate(a-Math.round(p.x),b-Math.round(p.y))
 rect(p.x-a-2,p.y-b-2,c.width+4,c.height+4,'#080e18')
 g.drawImage(terrain,0,0)
 const nearby=o=>Math.abs(p.x-o.x)<a+20&&Math.abs(p.y-o.y)<b+30
 const lit=o=>dist(p,o)<34||p.light&&dist(p,o)<163&&
  (o.x-p.x)*p.lookX+(o.y-p.y)*p.lookY>dist(p,o)*.8
 for(const o of world.loot)if(!o.taken&&nearby(o)){
  const {x,y,kind}=o
  rect(x-6,y-5,13,9,'#142029')
  if(kind==='stick'||kind==='rifle'){
   rect(x-7,y-2,15,2,kind==='stick'?'#ffbf68':'#cee2ec')
   if(kind==='rifle')rect(x-2,y,3,3,'#c5ced1')
  }else if(kind==='grenade'){
   rect(x-2,y-4,4,6,'#9cc946');rect(x-1,y-6,3,2,'#efefae')
  }else loot({x,y,k:kind==='ammo'?1:3})
 }
 rect(0,0,world.size,world.size,'#020917a8')
 const halo=g.createRadialGradient(p.x,p.y,0,p.x,p.y,39)
 halo.addColorStop(0,'#99dafa55');halo.addColorStop(1,'#a1f2ff00')
 rect(p.x-40,p.y-40,80,80,halo)
 const enemies=others.filter(o=>o.hp>0&&nearby(o)&&Arena.visible(world,p,o))
 for(const o of enemies)if(o.light)beam(o)
 if(p.light&&p.hp>0)beam(p)
 for(const z of world.z)if(nearby(z)&&lit(z)&&Arena.visible(world,p,z))person(z,false)
 for(const o of [...enemies,p]){
  if(o.hp<=0||o!==p&&!o.light&&!o.shot&&!lit(o))continue
  if(o.shield>world.time){g.beginPath();g.arc(o.x,o.y-9,14,0,Math.PI*2);g.strokeStyle='#72fafa';g.stroke()}
  person(o,true)
  if(o.shot)line(o.x,o.y-8,o.shot.x,o.shot.y-9,'#ffd765')
  if(o!==p){g.font='bold 8px monospace';g.fillStyle='#ffcb95';g.fillText(o.nick,o.x-g.measureText(o.nick).width/2,o.y-25)}
 }
 for(const o of world.bombs){
  g.beginPath();g.arc(o.x,o.y,51,0,Math.PI*2);g.strokeStyle='#ffa759';g.stroke()
  if(o.burst){g.fillStyle='#ff873bad';g.fill()}
  rect(o.x-2,o.y-3,5,6,Math.sin(t*21)>0?'#ffffa9':'#ff5337')
 }
 drawAim();g.restore()
 if(hurt>0){g.strokeStyle='#f64d3999';g.lineWidth=8;g.strokeRect(0,0,c.width,c.height)}
 html('#arenaStats',icon('heart')+Math.ceil(p.hp)+icon('ammo')+p.ammo+' · Ур. '+p.level+' · '+p.score+'/'+Arena.goal)
 $('#arenaPerks').hidden=!p.points||p.hp<=0
 html('#quest',p.points?'Навыки · '+p.points+' очк.':(p.rifle?'Карабин':'Пистолет')+' · '+(p.level<5?p.xp+'/5 XP':'МАКС.'))
 html('#lamp',p.light?'Свет вкл.':'Свет выкл.')
 html('#throw','Граната × '+p.grenades)
 $('#throw').disabled=!p.grenades||p.hp<=0
 $('#note').hidden=notice<=0
 html('#fire',icon('aim')+(p.ammo?'ОГОНЬ':p.stick?'ПАЛКА':'НОЖ'))
 showFire(p.hp<=0)
 $('#help').hidden=world.time>14||notice>0
 html('#help','Бросок по направлению фонаря · До 10 побед')
}
