'use strict'
function paintYard(){
 const ctx=terrain.getContext('2d'),r=random(world.seed+34),n=Zone.size
 const tile=(x,y,w,h,k)=>rect(x,y,w,h,k,ctx)
 tile(0,0,n,n,'#756950')
 for(let i=0;i<9100;i++){
  const x=r()*n,y=r()*n,a=r()*42+12,k=['#8c7857','#6c674d','#635e4c','#797448','#867253'][i%5]
  for(let j=0;j<5;j++)tile(x-r()*a*.4,y+j*6,a,6,k)
 }
 for(const v of world.roads)for(const vertical of [true,false]){
  const strip=(x,y,w,h,k)=>vertical?tile(x,y,w,h,k):tile(y,x,h,w,k)
  for(let y=0;y<n;y+=6)strip(v-22-r()*3,y,44+r()*3,6,'#a0885c')
  strip(v-16,0,32,n,'#505052')
  for(let y=0;y<n;y+=16){
   strip(v-1,y,2,8,'#c6a755')
   for(const a of [-14,13])strip(v+a,y,1,16,'#837562')
   strip(v-12+r()*24,y+r()*12,4,2,'#434346')
  }
 }
 for(let i=0;i<130000;i++){
  const x=r()*n,y=r()*n
  tile(x,y,1+r()*4,1+r(),['#322d3788','#efd18c44','#383c3744'][i%3])
  if(i%42===0){
   tile(x,y,7,2,'#524537');tile(x+2,y-2,1,3,'#c29661');tile(x+4,y-4,2,4,'#dbad63')
  }
 }
 for(let x=0;x<n;x+=7)tile(x,794,4,17,'#50392d')
 for(const y of [796,806]){tile(0,y,n,3,'#313235');tile(0,y,n,1,'#c2af97')}
 for(const h of world.houses)if(!h.base)tile(h.x-7,h.y+29,14,30,'#a48c63')
}
function scrapArt(o){
 const {x,y,kind}=o
 rect(x-19,y-2,40,6,'#342b29a8')
 if(kind===0||kind===4){
  const k=kind?'#458586':'#b85032'
  rect(x-18,y-13,35,13,'#392c2b');rect(x-17,y-12,33,8,k)
  rect(x-10,y-19,19,10,'#392c2b');rect(x-9,y-18,17,8,k)
  rect(x-7,y-16,13,5,'#2c424a');rect(x-1,y-16,2,6,k)
  rect(x+11,y-11,6,2,'#faca77');rect(x-16,y-5,33,2,'#793f2c')
  rect(x-15,y-10,6,3,'#844526');rect(x+3,y-9,3,2,'#df893f')
  for(const a of [-12,8]){rect(x+a,y-6,7,7,'#21232a');rect(x+a+2,y-4,3,3,'#817568')}
 }else if(kind===1){
  rect(x-23,y-25,46,26,'#462d2a');rect(x-22,y-24,44,22,'#974535')
  for(let i=-20;i<=20;i+=5){rect(x+i,y-22,2,19,'#713c35');rect(x+i+2,y-22,1,19,'#c2663d')}
  rect(x-22,y-26,44,3,'#e0834f');rect(x-12,y-17,12,8,'#e0c49d');rect(x-11,y-15,9,2,'#513639')
  rect(x+16,y-23,2,20,'#3e3836')
 }else if(kind===2){
  for(let i=0;i<5;i++){
   const a=x-17+i%3*12,b=y-6-Math.floor(i/3)*8
   rect(a,b,11,8,'#25272a');rect(a,b,11,2,'#505256');rect(a+3,b,5,2,'#222627')
  }
 }else{
  for(let j=0;j<3;j++){
   const a=x-14+j*10,b=y-14-j%2*4
   rect(a,b,10,15,'#312926');rect(a+1,b,8,14,'#975032')
   for(const z of [1,6,11])rect(a,b+z,10,2,z===6?'#ebaf4b':'#63594f')
  }
 }
}
function trainArt(){
 const {x,y}=Zone.train
 rect(x-63,y-25,126,31,'#22212b');rect(x-60,y-23,120,23,'#68888a')
 for(let i=-55;i<56;i+=14){
  rect(x+i,y-21,11,10,'#152c36');rect(x+i,y-21,10,2,'#aac1ae')
  rect(x+i,y+2,7,6,'#26262b')
 }
 rect(x-61,y-8,122,4,'#d05631');rect(x-62,y-29,124,5,'#bcc2ad')
 rect(x-8,y-23,16,24,'#25242b');rect(x-7,y-9,14,2,'#f5c055')
 for(let i=0;i<3;i++)rect(x-9,y+1+i*3,18,2,'#a29b84')
}
function yardPortrait(i){
 const ctx=$('#face').getContext('2d'),coat=Zone.people[i].color
 const r=(x,y,w,h,k)=>rect(x,y,w,h,k,ctx)
 r(0,0,32,32,'#1c373b')
 for(let j=0;j<32;j+=4)r(0,j,32,1,'#325453')
 const hair=['#713e2e','#bcb7a6','#542c31'][i]
 r(4,26,24,7,coat);r(9,24,14,5,coat);r(13,21,6,7,'#914c3c')
 r(6,7,20,16,hair);r(9,4,14,20,hair);r(10,9,13,13,'#cd825f');r(12,9,11,12,'#ffc794')
 for(let x of [11,18]){
  r(x,12,4,1,hair);r(x+1,14,2,2,'#1d262e')
 }
 r(15,18,4,1,'#8e483b')
 if(i===0){r(7,4,18,5,coat);r(10,2,12,3,coat);r(4,8,4,16,coat);r(24,8,4,16,coat);r(6,5,20,3,'#52372d');r(10,5,5,2,'#9cc8ce');r(18,5,5,2,'#9cc8ce');r(10,20,13,5,'#934533')}
 if(i===1){r(6,5,20,6,'#2e464e');r(4,8,24,2,coat);r(10,18,3,4,hair);r(20,18,3,4,hair);r(12,20,10,5,hair);r(8,13,17,3,'#2a4147');r(11,13,4,2,'#7be0e6');r(18,13,4,2,'#7be0e6')}
 if(i===2){r(4,3,8,9,hair);r(5,6,20,4,coat);r(9,10,4,2,hair);r(5,15,4,13,hair);r(4,22,6,2,coat);r(22,16,2,2,'#ffec94')}
}
function survivor(o,hero,npc=-1){
 const isNpc=npc>=0,coat=isNpc?o.color:hero?o.tint||'#e99c42':'#805046'
 g.save();g.translate(Math.round(o.x),Math.round(o.y));g.scale(isNpc?1:hero?o.face:p.x<o.x?-1:1,1)
 const step=!isNpc&&Math.sin(world.time*14)>0&&(hero?dx||dy||Object.keys(keys).length:dist(p,o)<100)?2:0
 rect(-8,-2,16,5,'#2a252687')
 rect(-5,-6,4,7-step,'#242432');rect(1,-6,4,5+step,'#242432')
 rect(-6,-14,12,10,'#26232a');rect(-5,-13,10,7,coat);rect(-5,-8,10,2,'#53382b')
 rect(-5,-21,10,9,hero?'#fac68e':'#acb589')
 if(isNpc){
  rect(-6,-22,12,4,npc===1?'#274651':coat);rect(-3,-16,2,2,'#281f24');rect(2,-16,2,2,'#281f24')
  if(npc===0){rect(-6,-19,2,8,coat);rect(4,-19,2,8,coat);rect(-5,-21,10,2,'#724337');rect(-4,-13,8,3,'#a3452f')}
  if(npc===1){rect(-6,-17,12,2,'#274651');rect(-4,-14,8,4,'#cdc7ab');rect(-7,-8,3,7,'#8aa6a9')}
  if(npc===2){rect(-7,-24,5,5,'#62312d');rect(-6,-19,3,11,'#62312d');rect(-4,-11,8,6,'#41544a')}
 }else if(hero){
  rect(-6,-22,11,5,'#313e42');rect(-4,-24,8,3,'#526467');rect(-5,-20,11,2,'#7b9593')
  rect(-3,-17,9,3,'#1e2b30');rect(1,-17,4,2,'#8ad6cb');rect(-1,-14,7,3,'#594333')
  rect(-8,-13,4,9,'#354b48');rect(-7,-11,2,3,'#b3a17d')
  rect(-2,-10,11,3,'#2d292a');rect(1,-10,4,3,'#f8cb93');rect(8,-10,o.rifle?10:4,2,'#282e33')
 }else{
  rect(-6,-22,10,4,'#48513c');rect(2,-17,3,2,'#f16a4a');rect(3,-11,8,3,'#96ac75');rect(-1,-8,3,4,'#a94031')
 }
 g.restore()
}
function siteArt(type,o){
 const {x,y}=o
 if(type==='house')return house(o,false)
 if(type==='bed'){
  rect(x-15,y-10,30,20,'#49362c');rect(x-14,y-9,28,17,'#ba8144')
  for(let i=-1;i<=1;i++){
   rect(x-13,y+i*5-3,26,4,'#603e2b')
   if(o.growth>=0)for(let j=-1;j<=1;j++){
    const a=x+j*8,b=y+i*5-1
    rect(a,b-2,2,3,'#b7d774')
    if(o.growth>18){rect(a-2,b-3,5,2,'#75ae47');rect(a+1,b-5,3,2,'#ace05a')}
    if(o.growth>=60)rect(a-1,b-1,4,3,'#ff8849')
   }
  }
 }else if(type==='fence'){
  rect(x-20,y-12,40,4,'#412d26');rect(x-20,y-5,40,3,'#513928')
  for(let j=-19;j<20;j+=5){rect(x+j,y-14,4,16,'#7e492e');rect(x+j,y-15,3,13,'#c48f54');rect(x+j+1,y-12,1,1,'#372b29')}
 }else{
  rect(x-12,y-15,25,17,'#252834');rect(x-10,y-14,20,12,'#e09a37');rect(x-8,y-12,9,9,'#463e39')
  for(let j=0;j<3;j++)rect(x-7,y-11+j*3,7,1,'#a79672')
  rect(x+3,y-11,5,4,world.zone.power?'#99ff95':'#b03928');rect(x-9,y-20,4,6,'#3b3e43')
 }
}
function yardMap(canvas,full=false){
 const ctx=canvas.getContext('2d'),n=canvas.width,scale=n/(full?Zone.size:500)
 const X=x=>Math.round((x-(full?0:p.x))*scale+(full?0:n/2)),Y=y=>Math.round((y-(full?0:p.y))*scale+(full?0:n/2))
 function mark(o,k,m){if(o)rect(clip(X(o.x),2,n-2)-m,clip(Y(o.y),2,n-2)-m,m*2+1,m*2+1,k,ctx)}
 rect(0,0,n,n,'#182927',ctx)
 for(const a of world.roads){rect(X(a)-2,0,5,n,'#4e5e56',ctx);rect(0,Y(a)-2,n,5,'#4e5e56',ctx)}
 rect(0,Y(800),n,2,'#99735c',ctx)
 for(const h of world.houses)rect(X(h.x)-5,Y(h.y)-4,10,8,h.base?'#73f39f':'#a38467',ctx)
 if(!full)for(const d of world.drops)if(!d.used)rect(X(d.x),Y(d.y),2,2,'#d4c195',ctx)
 for(const z of world.z)rect(X(z.x)-1,Y(z.y)-1,3,3,'#eb6958',ctx)
 if(full||Zone.near(p,Zone.train,240))mark(Zone.train,'#ff8b38',4)
 for(const o of [...Zone.people,...others])if(full||Zone.near(p,o,245))mark(o,'#71dbe3',3)
 if(full)for(const o of Zone.people){ctx.font='bold 11px monospace';ctx.fillStyle='#baf5ff';ctx.fillText(o.name,X(o.x)-12,Y(o.y)-6)}
 mark(yardGoal().point,'#ffd555',3);mark(p,'#172024',3);mark(p,'white',2)
}
function drawYard(t){
 const a=c.width>>1,b=c.height>>1,s=world.zone,base=Zone.home(world),home=room()
 const visible=o=>Math.abs(p.x-o.x)<a+60&&Math.abs(p.y-o.y)<b+60
 const goal=yardGoal(),plan=planning?Zone.plan(world,p,planning,others):null
 g.save();g.translate(a-Math.round(p.x),b-Math.round(p.y))
 rect(p.x-a-2,p.y-b-2,c.width+4,c.height+4,'#383334');g.drawImage(terrain,0,0)
 for(const o of world.junk)if(visible(o)&&(!base||!inside(o,base,16))&&
  !s.beds.some(b=>dist(b,o)<32)&&!s.fences.some(f=>dist(f,o)<36)&&!Zone.near(o,s.gen,29))scrapArt(o)
 for(const o of world.trees)if(visible(o)&&!o.removed)drawTree(o)
 if(s.power){
  if(!home)rect(base.x-25,base.y-59,3,28,'#363437')
 }
 for(const h of world.houses)if(visible(h)){
  house(h,h===home)
  if(h.base&&!s.power&&h!==home)for(const a of [-25,25])rect(h.x+a-6,h.y+13,12,10,'#273b41')
  if(!h.base&&h!==home){
   for(let j=-40;j<=40;j+=5)rect(h.x+j,h.y-34,2,40,'#2e344344')
   rect(h.x-34,h.y-19,24,9,'#483633')
   for(let j=0;j<4;j++)rect(h.x-32+j*5,h.y-18,3,6,'#fca346')
  }
 }
 trainArt()
 for(const o of s.fences)siteArt('fence',o)
 for(const o of s.beds)siteArt('bed',o)
 if(s.power&&!home){
  line(base.x-23,base.y-58,s.gen.x,s.gen.y-17,'#24232d')
  line(base.x-23,base.y-56,s.gen.x,s.gen.y-15,'#f6c759')
 }
 if(s.gen)siteArt('gen',s.gen)
 for(const o of world.drops)if(!o.used&&visible(o)){
  const {x,y,k}=o
  rect(x-7,y+2,14,2,'#3c2a26aa')
  if(k==='wood'){for(let j=0;j<2;j++){rect(x-6,y-5+j*4,12,4,'#703d26');rect(x-5,y-5+j*4,10,2,'#de9350')}}
  else if(k==='seeds'||k==='veg'){
   rect(x-4,y-5,8,8,k==='veg'?'#ff8b39':'#e8c48a');rect(x-1,y-7,3,6,'#4f993f');rect(x-3,y-8,3,2,'#a7ee68')
  }else if(k==='wire'){rect(x-5,y-6,11,9,'#272639');rect(x-4,y-5,9,7,'#80dbe2');rect(x-2,y-3,5,3,'#353444')}
  else loot({x,y,k:{metal:4,ammo:1,kits:3,cans:2}[k]})
  if(Math.sin(t*3+x)>.55)rect(x+4,y-10,2,2,'#fff6b8')
 }
 Zone.people.forEach((o,i)=>{
  if(!visible(o))return
  survivor(o,true,i)
  g.font='bold 8px monospace';const width=g.measureText(o.name).width
  rect(o.x-width/2-3,o.y-36,width+6,10,'#122326')
  g.fillStyle=o.color;g.fillText(o.name,Math.round(o.x-width/2),o.y-28)
 })
 for(const z of world.z)if(visible(z))survivor(z,false)
 if(plan){
  const {x,y}=plan.h,hw=planning==='house'?44:planning==='fence'?21:15,hh=planning==='house'?33:13
  g.globalAlpha=.72;siteArt(planning,plan.h);g.globalAlpha=1
  g.strokeStyle=plan.blocked?'#ff5647':'#98ff8c';g.lineWidth=2;g.strokeRect(x-hw,y-hh,hw*2,hh*2)
 }
 if(net)drawTeam(a,b)
 if(p.hp>0)survivor(p,true)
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
