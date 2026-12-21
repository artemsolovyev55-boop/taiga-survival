'use strict'
function paintRails(tile,n){
 tile(0,793,n,20,'#51433d77')
 for(let x=0;x<n;x+=7){
  tile(x,794,4,17,'#48332d');tile(x,794,1,16,'#9a7350')
  for(const y of [796,806])tile(x-1,y-1,5,5,'#352f2d')
 }
 for(const y of [796,806]){
  tile(0,y,n,3,'#312c2e');tile(0,y,n,1,'#bcb399')
  for(let x=0;x<n;x+=14)tile(x,y+1,2,1,'#77604b')
 }
}
function scrapArt(o){
 const {x,y,kind}=o
 const d=(a,b,w,h,k)=>rect(x+a,y+b,w,h,k)
 d(-17,-2,40,6,'#251d2494');d(-12,4,36,2,'#35292655')
 if(kind===0||kind===4){
  const k=kind?'#458586':'#b85032',light=kind?'#72aba2':'#df7946'
  d(-18,-13,36,14,'#392c2b');d(-17,-12,34,10,k)
  d(-11,-20,20,11,'#392c2b');d(-10,-19,18,8,k)
  d(-9,-20,17,1,light);d(-8,-17,15,6,'#1b2b35')
  for(const a of [-7,1]){
   d(a,-16,5,4,'#3f5960');d(a,-16,2,2,'#739597');d(a+2,-16,1,1,'#acc4aa')
  }
  d(-1,-17,2,6,'#412f30');d(6,-14,1,3,'#201e25')
  d(-16,-11,32,1,light);d(-17,-9,3,2,'#802c28')
  d(13,-10,4,3,'#faca77');d(15,-9,2,1,'#fff6b8')
  d(0,-10,1,7,'#402925');d(2,-9,3,1,'#c7a781')
  d(-16,-5,32,3,'#582e29');d(-19,-5,4,3,'#807566');d(14,-5,5,2,'#a4947b')
  d(-14,-8,3,2,'#7c3d2c');d(-11,-7,2,1,'#de874a');d(5,-6,3,2,'#764025')
  for(const a of [-13,8]){
   d(a,-6,8,7,'#241f25');d(a+1,-7,6,9,'#292632');d(a+2,-5,4,5,'#615755')
   d(a+2,-5,4,1,'#ac947e');d(a+3,-3,2,2,'#322b30')
  }
 }else if(kind===1){
  d(-23,-26,46,28,'#432d2c');d(-22,-25,44,24,'#99462f')
  for(let i=-20;i<=20;i+=5){d(i,-22,2,19,'#713c35');d(i+2,-22,1,19,'#c2663d')}
  d(-22,-26,44,3,'#b95e3a');d(-22,-26,44,1,'#ec985f')
  d(-22,-3,44,2,'#5e3028');d(-22,-4,44,1,'#ac5436')
  d(-14,-18,14,9,'#674031');d(-14,-18,13,8,'#e0c49d');d(-12,-16,9,2,'#513639')
  for(let i=0;i<5;i++)d(-12+i*2,-13,1,2,'#875741')
  for(const a of [9,16]){
   d(a,-23,2,20,'#3e3836');d(a,-22,1,18,'#ae8b68')
   for(const b of [-21,-8])d(a-1,b,4,2,'#56382b')
  }
  for(const a of [-22,19])for(const b of [-25,-4])d(a,b,3,3,'#45312f')
  d(-19,-21,3,4,'#793e31');d(-18,-17,1,5,'#64372b');d(3,-9,3,2,'#d58a45')
 }else if(kind===2){
  for(let i=0;i<5;i++){
   const a=-17+i%3*12,b=-6-Math.floor(i/3)*8
   d(a,b,11,8,'#25272a');d(a,b,11,2,'#505256');d(a+3,b,5,2,'#222627')
   d(a+1,b+3,2,3,'#3f4044');d(a+5,b+3,1,4,'#16191d')
  }
 }else{
  for(let j=0;j<3;j++){
   const a=-14+j*10,b=-14-j%2*4
   d(a,b,10,15,'#312926');d(a+1,b+1,8,13,'#975032')
   d(a+1,b,8,2,'#d08349');d(a+2,b+2,1,11,'#b56336');d(a+7,b+2,2,12,'#713729')
   for(const z of [4,7,11])d(a,b+z,10,2,z===7?'#ebaf4b':'#403231')
  }
 }
}
function trainArt(){
 const {x,y}=Zone.train
 const d=(a,b,w,h,k)=>rect(x+a,y+b,w,h,k)
 d(-58,3,126,8,'#1a162269');d(-63,-26,126,32,'#22212b')
 d(-61,-23,122,23,'#68888a');d(-61,-24,122,3,'#42575f')
 d(-61,-10,122,10,'#446571');d(-61,-8,122,4,'#b8422f')
 d(-61,-8,122,1,'#f48249');d(-61,-2,122,1,'#96ac9d')
 for(const a of [-57,-44,-31,-18,8,21,34,47]){
  d(a,-21,11,11,'#26383e');d(a+1,-20,9,8,'#1e2a35')
  d(a+1,-20,9,2,'#678489');d(a,-11,11,1,'#93aba0')
  d(a+1,-18,3,3,'#374c58');d(a+4,-18,2,1,'#536675')
  if(a===21||a===-44){d(a+4,-20,4,3,'#182632');d(a+3,-17,2,2,'#1b212a')}
  d(a-1,-9,1,8,'#25203144')
  d(a+1,2,8,6,'#26262b');d(a+2,2,6,5,'#514447');d(a+3,3,3,3,'#2d292b')
 }
 d(-62,-29,124,5,'#8e9d99');d(-60,-29,120,1,'#d4d7b6')
 for(let j=-54;j<60;j+=15)d(j,-28,2,4,'#607376')
 for(const a of [-40,-29,13,36,50]){
  d(a,-10,2,4,'#965033');d(a+1,-6,1,4,'#713a2a');d(a-2,-7,2,1,'#eb8547')
 }
 d(-8,-23,16,24,'#25242b');d(-6,-20,12,16,'#151921')
 d(-7,-9,14,2,'#f5c055')
 for(let i=0;i<3;i++){d(-9,1+i*3,18,2,'#564e45');d(-9,1+i*3,18,1,'#c6bda3')}
}
function yardPortrait(i){
 const ctx=$('#face').getContext('2d'),coat=Zone.residents(world)[i].color
 const r=(x,y,w,h,k)=>rect(x,y,w,h,k,ctx)
 r(0,0,32,32,'#1c373b')
 for(let j=0;j<32;j+=4)r(0,j,32,1,'#325453')
 const hair=['#713e2e','#bcb7a6','#542c31','#412638'][i]
 r(4,26,24,7,coat);r(9,24,14,5,coat);r(13,21,6,7,'#914c3c')
 r(6,7,20,16,hair);r(9,4,14,20,hair);r(10,9,13,13,'#cd825f');r(12,9,11,12,'#ffc794')
 for(let x of [11,18]){
  r(x,12,4,1,hair);r(x+1,14,2,2,'#1d262e')
 }
 r(15,18,4,1,'#8e483b')
 if(i===0){r(7,4,18,5,coat);r(10,2,12,3,coat);r(4,8,4,16,coat);r(24,8,4,16,coat);r(6,5,20,3,'#52372d');r(10,5,5,2,'#9cc8ce');r(18,5,5,2,'#9cc8ce');r(10,20,13,5,'#934533')}
 if(i===1){r(6,5,20,6,'#2e464e');r(4,8,24,2,coat);r(10,18,3,4,hair);r(20,18,3,4,hair);r(12,20,10,5,hair);r(8,13,17,3,'#2a4147');r(11,13,4,2,'#7be0e6');r(18,13,4,2,'#7be0e6')}
 if(i===3){
  r(4,9,4,16,hair);r(22,9,4,17,hair);r(7,5,19,5,coat);r(9,3,14,3,coat)
  r(3,10,5,9,'#171e32');r(24,10,5,9,'#171e32');r(4,12,3,5,'#67d9c4')
  r(6,18,4,2,'#192330');r(9,19,6,2,'#192330');r(5,25,21,4,'#653a76');r(23,3,2,4,'#fae090')
 }
 if(i===2){r(4,3,8,9,hair);r(5,6,20,4,coat);r(9,10,4,2,hair);r(5,15,4,13,hair);r(4,22,6,2,coat);r(22,16,2,2,'#ffec94')}
}
function survivor(o,hero,npc=-1){
 const isNpc=npc>=0,coat=isNpc?o.color:hero?o.tint||'#e99c42':'#805046'
 g.save();g.translate(Math.round(o.x),Math.round(o.y));g.scale(hero?o.face||1:p.x<o.x?-1:1,1)
 const moving=isNpc?(o.job==='walk'||o.job==='haul')&&!o.talking:hero?dx||dy||Object.keys(keys).length:dist(p,o)<100
 const step=moving&&Math.sin(world.time*14)>0?2:0
 rect(-8,-2,16,5,'#2a252687')
 rect(-5,-6,4,7-step,'#242432');rect(1,-6,4,5+step,'#242432')
 rect(-6,-14,12,10,'#26232a');rect(-5,-13,10,7,coat);rect(-5,-8,10,2,'#53382b')
 rect(-5,-21,10,9,hero?'#fac68e':'#acb589')
 if(isNpc){
  rect(-6,-22,12,4,npc===1?'#274651':coat);rect(-3,-16,2,2,'#281f24');rect(2,-16,2,2,'#281f24')
  if(npc===0){rect(-6,-19,2,8,coat);rect(4,-19,2,8,coat);rect(-5,-21,10,2,'#724337');rect(-4,-13,8,3,'#a3452f')}
  if(npc===1){rect(-6,-17,12,2,'#274651');rect(-4,-14,8,4,'#cdc7ab');rect(-7,-8,3,7,'#8aa6a9')}
  if(npc===3){
   rect(-5,-19,10,8,'#ffc794');rect(-3,-16,2,2,'#332237');rect(2,-16,2,2,'#332237')
   rect(-6,-19,2,11,'#4c2832');rect(4,-19,2,11,'#4c2832');rect(-7,-17,3,4,'#22223a')
   rect(-5,-12,10,3,'#713e79');rect(-8,-11,5,8,'#272539');rect(-8,-18,1,7,'#24242f')
   rect(-7,-10,3,2,'#8ff5d3');rect(-4,-24,8,2,coat);rect(2,-22,2,2,'#ffd678')
  }
  if(npc===2){rect(-7,-24,5,5,'#62312d');rect(-6,-19,3,11,'#62312d');rect(-4,-11,8,6,'#41544a')}
  workerTools(o)
 }else if(hero){
  rect(-6,-22,11,5,'#313e42');rect(-4,-24,8,3,'#526467');rect(-5,-20,11,2,'#7b9593')
  rect(-3,-17,9,3,'#1e2b30');rect(1,-17,4,2,'#8ad6cb');rect(-1,-14,7,3,'#594333')
  packArt(o)
  weaponArt(o)
 }else{
  rect(-6,-22,10,4,'#48513c');rect(2,-17,3,2,'#f16a4a');rect(3,-11,8,3,'#96ac75');rect(-1,-8,3,4,'#a94031')
 }
 g.restore()
}
function siteArt(type,o){
 const {x,y}=o
 if(type==='house')return house(o,false)
 if(type==='bed'){
  rect(x-13,y-7,31,20,'#291c2377');rect(x-15,y-10,30,20,'#49362c')
  rect(x-14,y-9,28,17,'#ba8144');rect(x-14,y-10,28,1,'#eeba76')
  for(const a of [-15,12])for(const b of [-10,6])rect(x+a,y+b,3,3,'#d19656')
  for(let i=-1;i<=1;i++){
   rect(x-13,y+i*5-3,26,4,'#603e2b')
   if(o.growth>=0)for(let j=-1;j<=1;j++){
    const a=x+j*8,b=y+i*5-1
    rect(a,b-2,2,3,'#b7d774')
    if(o.growth>18){rect(a-2,b-3,5,2,'#75ae47');rect(a+1,b-5,3,2,'#ace05a')}
    if(o.growth>=60){
     rect(a-1,b-1,4,4,'#ae4529');rect(a-1,b-1,3,3,'#ff8849');rect(a-1,b-1,2,1,'#ffda67')
    }
   }
  }
 }else if(type==='fence'){
  rect(x-20,y-12,40,4,'#412d26');rect(x-20,y-5,40,3,'#513928')
  rect(x-18,y+1,41,3,'#39292b65')
  for(let j=-19;j<20;j+=5){
   const h=14+(j+19)%3
   rect(x+j,y-h,4,h+2,'#6b3924');rect(x+j,y-h,3,h-1,'#b07441')
   rect(x+j,y-h,1,h-3,'#d4a260');rect(x+j,y-h,3,1,'#ecc181')
   for(const v of [-11,-4])rect(x+j+1,y+v,1,1,'#402f2b')
  }
 }else{
  rect(x-10,y+1,26,4,'#37243388');rect(x-12,y-15,25,17,'#252834');rect(x-10,y-14,20,12,'#e09a37');rect(x-8,y-12,9,9,'#463e39')
  rect(x-10,y-14,20,1,'#ffe085');rect(x-10,y-4,20,2,'#ac5523')
  for(const a of [-10,6])rect(x+a,y+1,5,2,'#2c2526')
  for(let j=0;j<3;j++)rect(x-7,y-11+j*3,7,1,'#a79672')
  rect(x+2,y-12,7,6,'#433732');rect(x+2,y-5,3,1,'#633224')
  rect(x+3,y-11,5,4,world.zone.power?'#99ff95':'#b03928');rect(x-9,y-20,4,6,'#3b3e43')
 }
}
function yardMap(canvas,full=false){
 const ctx=canvas.getContext('2d'),n=canvas.width,scale=n/(full?(world.size||size):500)
 const X=x=>Math.round((x-(full?0:p.x))*scale+(full?0:n/2)),Y=y=>Math.round((y-(full?0:p.y))*scale+(full?0:n/2))
 function mark(o,k,m){if(o)rect(clip(X(o.x),2,n-2)-m,clip(Y(o.y),2,n-2)-m,m*2+1,m*2+1,k,ctx)}
 rect(0,0,n,n,'#182927',ctx)
 for(const a of world.roads){rect(X(a)-2,0,5,n,'#4e5e56',ctx);rect(0,Y(a)-2,n,5,'#4e5e56',ctx)}
 if(world.zone)rect(0,Y(800),n,2,'#99735c',ctx)
 for(const h of world.houses)rect(X(h.x)-5,Y(h.y)-4,10,8,h.base?'#73f39f':'#a38467',ctx)
 if(world.zone&&!full)for(const d of world.drops)if(!d.used)rect(X(d.x),Y(d.y),2,2,'#d4c195',ctx)
 const inView=o=>full||Math.max(Math.abs(o.x-p.x),Math.abs(o.y-p.y))<245
 for(const o of world.z)if(inView(o))mark(o,o.renegade?'#f092ff':'#ef5941',o.renegade?3:full?2:1)
 for(const o of world.trophies)if(inView(o))mark(o,'#ffdc98',2)
 const landmark=world.zone?Zone.train:world.tower
 if(full||Zone.near(p,landmark,240))mark(landmark,'#ff8b38',4)
 const locals=mapResidents()
 for(const o of [...locals,...others])if(full||Zone.near(p,o,245))mark(o,'#71dbe3',3)
 const crash=world.zone?.crash
 if(crash&&(full||Zone.near(p,crash,230))){
  const x=X(crash.x),y=Y(crash.y)
  rect(x-5,y-1,11,3,'#62fddb',ctx);rect(x-1,y-5,3,11,'#62fddb',ctx)
 }
 if(full){
  ctx.save()
  ctx.font='bold 18px monospace';ctx.fillStyle='#baf5ff';ctx.strokeStyle='#102226';ctx.lineWidth=4
  for(const o of locals){
   const x=clip(X(o.x)-12,2,n-ctx.measureText(o.name).width-2)
   const crowded=locals.some(other=>other!==o&&Math.abs(X(other.x)-X(o.x))<60&&Y(other.y)<=Y(o.y)&&Y(o.y)-Y(other.y)<28)
   const y=Y(o.y)+(crowded||Y(o.y)<24?21:-8)
   ctx.strokeText(o.name,x,y);ctx.fillText(o.name,x,y)
  }
  ctx.restore()
 }
 mark(world.zone?yardGoal().point:villageTarget(),'#ffd555',3);mark(p,'#172024',3);mark(p,'white',2)
}
function drawYard(t){
 const a=c.width>>1,b=c.height>>1,s=world.zone,base=Zone.home(world),home=room()
 const visible=o=>Math.abs(p.x-o.x)<a+60&&Math.abs(p.y-o.y)<b+60
 const goal=yardGoal(),plan=planning?Zone.plan(world,p,planning,others):null
 g.save();g.translate(a-Math.round(p.x),b-Math.round(p.y))
 rect(p.x-a-2,p.y-b-2,c.width+4,c.height+4,'#383334');g.drawImage(terrain,0,0)
 const layer=depthList()
 for(const o of world.junk)if(visible(o)&&wreckVisible(world,o))layer.add(o.y,()=>scrapArt(o))
 for(const o of world.trees)if(visible(o)&&!o.removed)layer.add(o.y,()=>drawTree(o))
 for(const h of world.houses)if(visible(h))layer.add(h===home?h.y-30:h.y+29,()=>{
  if(h.base&&s.power&&!home)rect(h.x-25,h.y-59,3,28,'#363437')
  house(h,h===home)
  if(!h.base&&h!==home){
   rect(h.x-34,h.y-19,24,9,'#483633')
   for(let j=0;j<4;j++)rect(h.x-32+j*5,h.y-18,3,6,'#fca346')
  }
 })
 layer.add(Zone.train.y+6,trainArt)
 if(Math.abs(p.x-s.crash.x)<a+110&&Math.abs(p.y-s.crash.y)<b+100){
  crashGround(s,t)
  layer.add(s.crash.y+5,()=>helicopter(s.crash,t))
 }
 for(const o of s.fences)layer.add(o.y,()=>siteArt('fence',o))
 for(const o of s.beds)layer.add(o.y+10,()=>siteArt('bed',o))
 if(s.power&&!home)layer.add(Infinity,()=>{
  line(base.x-23,base.y-58,s.gen.x,s.gen.y-17,'#24232d')
  line(base.x-23,base.y-56,s.gen.x,s.gen.y-15,'#f6c759')
 })
 if(s.gen)layer.add(s.gen.y,()=>siteArt('gen',s.gen))
 for(const o of world.drops)if(!o.used&&visible(o))layer.add(o.y,()=>{
  const {x,y,k}=o
  rect(x-7,y+2,14,2,'#3c2a26aa')
  if(k==='wood'){for(let j=0;j<2;j++){rect(x-6,y-5+j*4,12,4,'#703d26');rect(x-5,y-5+j*4,10,2,'#de9350')}}
  else if(k==='seeds'||k==='veg'){
   rect(x-5,y-6,10,10,'#3b3024')
   rect(x-4,y-5,8,8,k==='veg'?'#ff8b39':'#e8c48a')
   if(k==='seeds'){
    rect(x-4,y-5,8,2,'#f9d991');rect(x-3,y-2,6,4,'#b48845');rect(x-1,y-1,2,2,'#ffea9d')
   }
   rect(x-1,y-7,3,6,'#4f993f');rect(x-3,y-8,3,2,'#a7ee68')
  }else if(k==='wire'){
   rect(x-5,y-6,11,9,'#272639');rect(x-4,y-5,9,7,'#80dbe2');rect(x-2,y-3,5,3,'#353444')
   rect(x-4,y-4,2,2,'#c6f4f4');rect(x+3,y+1,4,2,'#4ba9bd');rect(x+6,y,2,2,'#efaa5b')
  }
  else loot({x,y,k:{metal:4,ammo:1,kits:3,cans:2}[k]})
  if(Math.sin(t*3+x)>.55)rect(x+4,y-10,2,2,'#fff6b8')
 })
 Zone.residents(world).forEach((o,i)=>{
  if(!visible(o))return
  // Keep the watering can and its stream visible above the rim of the bed.
  const depth=o.job==='water'?o.y+20:o.y
  layer.add(depth,()=>survivor(o,true,i))
  layer.add(Infinity,()=>{
   g.font='bold 8px monospace';const width=g.measureText(o.name).width
   rect(o.x-width/2-3,o.y-36,width+6,10,'#122326')
   g.fillStyle=o.color;g.fillText(o.name,Math.round(o.x-width/2),Math.round(o.y)-28)
  })
 })
 drawActors(layer,a,b,visible)
 if(plan){
  const {x,y}=plan.h,hw=planning==='house'?44:planning==='fence'?21:15,hh=planning==='house'?33:13
  g.globalAlpha=.72;siteArt(planning,plan.h);g.globalAlpha=1
  g.strokeStyle=plan.blocked?'#ff5647':'#98ff8c';g.lineWidth=2;g.strokeRect(x-hw,y-hh,hw*2,hh*2)
 }
 drawAim()
 if(flash>0&&target)line(p.x,p.y-9,target.x,target.y-9,'#ffe690')
 g.restore()
 const weather=Zone.weather(world)
 if(s.clock<60||s.clock>195){
  rect(0,0,c.width,c.height,'#0c133687')
  if(s.power&&visible(base)){
   const x=a+base.x-p.x,y=b+base.y-p.y,light=g.createRadialGradient(x,y,0,x,y,100)
   light.addColorStop(0,'#ffd8766b');light.addColorStop(1,'#ffd87600')
   rect(0,0,c.width,c.height,light)
  }
 }
 if(!home){
  if(weather===1){
   rect(0,0,c.width,c.height,'#18325342')
   for(let i=0;i<110;i++){
    const x=(i*77+t*22)%c.width,y=(i*41+t*171)%c.height
    rect(x,y,1,4,'#c6e7ff88');rect(x+1,y+4,1,3,'#c6e7ff88')
   }
  }else if(weather===2){
   const fog=g.createRadialGradient(a,b,15,a,b,120)
   fog.addColorStop(0,'#dce1ce11');fog.addColorStop(1,'#c2cabcce');rect(0,0,c.width,c.height,fog)
  }else if(weather===3){
   rect(0,0,c.width,c.height,'#3b80a040')
   for(let i=0;i<70;i++)rect((i*73+Math.sin(t+i)*4+c.width)%c.width,(i*45+t*22)%c.height,1,2,'#ecffffab')
  }
 }
 if(goal.point&&!planning&&dist(p,goal.point)>14){
  const o=goal.point
  g.save();g.translate(a,b-8);g.rotate(Math.atan2(o.y-p.y,o.x-p.x))
  g.fillStyle='#ffd260';g.strokeStyle='#49331e';g.lineWidth=1;g.beginPath();g.moveTo(32,0);g.lineTo(21,-6);g.lineTo(24,0);g.lineTo(21,6);g.closePath();g.fill();g.stroke();g.restore()
 }
 if(hurt>0){g.strokeStyle='#ff5344';g.lineWidth=7;g.strokeRect(0,0,c.width,c.height)}
 yardHUD(t,goal,plan)
}

// Scorched skid, footprints, and the beacon separate from the wreck's depth layer.
function crashGround(s,t){
 const {x,y}=s.crash
 for(let j=0;j<12;j++){
  const w=39+j*4
  rect(x-w+7,y-14+j*2,w*2,4,'#211d2560')
  rect(x-52-j*3,y-9+j,25,2,'#483530')
 }
 for(let i=0;i<32;i++){
  const dx=(i*41%139)-67,dy=(i*23%39)-16
  rect(x+dx,y+dy,2+i%4,2,['#373034','#715049','#c28b56','#3e4341'][i%4])
 }
 for(let j=0;j<8;j++){
  const a=x+23+5*j,b=y+12+4*j+(j%2?2:-2)
  rect(a,b,3,2,'#32262b');rect(a+1,b+2,2,1,'#67473b')
 }
 const a=s.beacon.x,b=s.beacon.y
 rect(a-8,b,17,3,'#211d25aa');rect(a-6,b-8,12,10,'#191d23')
 rect(a-5,b-7,10,7,'#c55927');rect(a-5,b-7,10,2,'#ffb35a')
 rect(a-3,b-4,5,3,'#32383a');rect(a+3,b-15,1,8,'#1c212c')
 if(s.flight<3){
  const k=Math.floor(t*4)%4
  rect(a+2,b-15,3,2,k<2?'#fff5b0':'#ff3831')
  for(const sign of [-1,1])rect(a+3+(4+k)*sign,b-15-k,1,k*2+2,'#99ffe6')
 }
}
function helicopter({x,y},t){
 const r=(a,b,w,h,k)=>rect(x+a,y+b,w,h,k)
 const ink='#20212a',dark='#344548',paint='#61766b',light='#9ca68b',orange='#d96a31'
 // Broken tail boom and four-blade tail rotor.
 r(-57,-25,40,9,ink);r(-55,-24,36,6,paint);r(-54,-24,31,2,light)
 r(-61,-37,10,23,ink);r(-60,-36,8,20,paint);r(-60,-33,8,5,orange)
 r(-63,-18,17,3,dark);r(-58,-29,3,23,ink);r(-68,-20,23,3,ink)
 r(-68,-20,4,2,'#f8bc65');r(-59,-21,6,6,'#717972');r(-58,-20,4,4,ink)
 for(let i=0;i<3;i++)r(-46+i*4,-24,2,6,'#d7c88e')
 // Engine, cabin shell and collapsed landing skids.
 r(-29,-25,57,24,ink);r(-21,-31,39,7,ink);r(-19,-30,35,6,paint)
 r(-17,-30,29,2,light);r(-27,-27,10,6,'#252531');r(-26,-26,5,3,'#b15533')
 for(let j=0;j<5;j++)r(-12+j*3,-28,2,4,dark)
 r(-26,-23,54,18,paint);r(-21,-24,47,2,light);r(-21,-6,51,7,ink)
 r(-25,-9,55,6,dark);r(-26,-11,53,3,orange);r(-26,-11,53,1,'#f9b250')
 r(-17,-3,4,7,ink);r(18,-3,4,7,ink);r(-26,3,56,3,ink);r(-20,3,42,1,'#847776')
 r(25,-21,6,18,ink);r(30,-17,4,13,ink);r(33,-13,4,8,ink)
 r(26,-15,3,10,paint);r(28,-12,6,6,dark);r(29,-9,6,2,orange)
 r(31,-6,3,2,'#fff6bb')
 // Open cargo door, emergency stripe, and cracked windscreen.
 r(-10,-22,19,21,light);r(-9,-21,17,20,ink);r(-7,-19,13,16,'#101d22')
 r(-7,-12,3,8,'#553b34');r(-4,-7,7,3,'#694633');r(-9,-2,18,2,'#a48b61')
 r(-25,-21,13,9,ink);r(-24,-20,11,7,'#2b424b');r(-24,-20,10,2,'#87b1aa')
 r(11,-22,15,12,ink);r(12,-21,12,10,'#2c4855');r(12,-21,11,3,'#92c4b8')
 r(26,-19,3,8,'#527d82');r(29,-15,3,4,'#81aeb0')
 for(let j=0;j<5;j++)r(18+j,-19+j,2,1,'#c8dcca')
 r(19,-17,1,6,'#8dc3bf');r(15,-15,4,1,'#94bdbe')
 r(12,-10,11,3,orange);r(15,-8,3,4,light)
 g.font='bold 7px monospace';g.fillStyle='#ffde9a';g.fillText('07',x-24,y-3)
 // Rotor hub, snapped blade, embers and drifting smoke.
 r(-1,-39,5,10,ink);r(-5,-38,12,5,dark);r(-4,-39,10,2,light)
 r(-44,-36,45,3,ink);r(-47,-35,7,2,orange);r(5,-36,25,3,ink)
 for(let j=0;j<10;j++)r(30+j*2,-35+j,3,3,ink)
 r(48,-26,4,3,orange)
 for(let j=0;j<11;j++)r(2+j*2,-37-j,4,2,dark)
 for(let i=0;i<4;i++){
  const u=(t*.48+i*.25)%1
  g.globalAlpha=(1-u)*.74
  r(-26-u*16+Math.sin(u*6)*4,-29-u*46,7+u*12,6+u*8,'#292634')
 }
 g.globalAlpha=1
 for(let j=0;j<5;j++){
  const h=3+Math.floor(3*Math.sin(t*9+j*2.7))
  r(-34+j*2,-5-h,3,h+4,'#f46926');r(-34+j*2,-3-h*.5,2,h*.5+2,'#ffcf65')
 }
 if(Math.sin(t*5)>0)r(-60,-38,5,2,'#ff4e3b')
}
