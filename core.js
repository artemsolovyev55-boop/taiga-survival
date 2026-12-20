'use strict'
function playerName(value){
 if(typeof value!=='string')return ''
 const nick=value.trim().normalize('NFC')
 return /^[A-Za-zА-Яа-яЁё0-9_-]{1,16}$/.test(nick)&&/[A-Za-zА-Яа-яЁё0-9]/.test(nick)?nick:''
}
function random(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
const size=1200,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),clip=(v,min,max)=>Math.max(min,Math.min(v,max))
function generateWorld(seed){
 const r=random(seed)
 const rand=(a,b)=>a+Math.floor(r()*(b-a+1))
 const roads=[rand(185,270),600,rand(950,1010)]
 const p={x:600,y:600,hp:100,food:100,ammo:18,wood:0,n:0,cd:0,face:1}
 const world={seed,p,roads,time:0,houses:[],trees:[],z:[],tower:{x:roads[r()<.5?0:2],y:98}}
 for(let y of roads)for(let x of roads){
  let start=x===600&&y===600
  let side=start||r()<.5?1:-1
  let h={x:x+side*rand(86,112),y:y-rand(52,70),road:y,roof:rand(0,2),loot:[]}
  h.loot.push({x:h.x-25,y:h.y+9,k:1},{x:h.x+24,y:h.y+10,k:2})
  h.loot.push({x:h.x+23,y:h.y-12,k:rand(1,3)})
  if(start||y!==600&&x===600)h.loot.push({x:h.x-21,y:h.y-13,k:0})
  else h.loot.push({x:h.x-21,y:h.y-13,k:3})
  world.houses.push(h)
 }
 // Spread quest houses between different villages while keeping one near spawn.
 for(let i of [1,7]){
  let j=i+rand(-1,1)
  if(j!==i){world.houses[j].loot[3].k=0;world.houses[i].loot[3].k=3}
 }
 function tree(x,y){world.trees.push({x,y,s:rand(22,35),kind:rand(0,2)})}
 tree(565,572);tree(545,594);tree(558,625)
 for(let y=18;y<size-10;y+=23)for(let x=14;x<size-10;x+=23){
  let a=x+rand(-6,6),b=y+rand(-5,5)
  if(r()<.37||roads.some(t=>Math.abs(a-t)<25||Math.abs(b-t)<25))continue
  if(world.houses.some(h=>Math.abs(a-h.x)<56&&Math.abs(b-h.y)<53)||Math.hypot(a-600,b-600)<71)continue
  tree(a,b)
 }
 for(let i=0;i<61;i++){
  let a=roads[rand(0,2)]+rand(-14,14),b=rand(65,1130)
  let z={x:i%2?a:b,y:i%2?b:a,hp:2,cd:0}
  if(dist(z,p)>145&&!world.houses.some(h=>inside(z,h,9)))world.z.push(z)
 }
 return world
}
function inside(o,h,extra=0){return Math.abs(o.x-h.x)<40+extra&&Math.abs(o.y-h.y)<30+extra}
function blocked(world,o,enemy){
 if(enemy&&world.zone?.fences.some(f=>Math.abs(o.x-f.x)<21&&Math.abs(o.y-f.y)<6))return true
 for(let h of world.houses){
  if(!inside(o,h,3))continue
  if(enemy)return true
  if(inside(o,h,-5))continue
  if(o.y>=h.y+24&&Math.abs(o.x-h.x)<10)continue
  return true
 }
 return false
}
function move(world,o,x,y,enemy=false){
 const edge=(world.size||size)-6
 let nx=clip(o.x+x,6,edge),ny=clip(o.y+y,6,edge)
 if(!blocked(world,{x:nx,y:o.y},enemy))o.x=nx
 if(!blocked(world,{x:o.x,y:ny},enemy))o.y=ny
 else if(!enemy&&Math.abs(x)<Math.abs(y)){
  // Ease a slightly off-centre joystick approach into the doorway.
  for(let h of world.houses){
   if(Math.abs(o.y-h.y-30)<9&&Math.abs(o.x-h.x)<17){
    o.x+=clip(h.x-o.x,-Math.abs(y),Math.abs(y))
    break
   }
  }
 }
}
function clearShot(world,p,z){
 let steps=Math.ceil(dist(z,p)/5)
 for(let i=1;i<steps;i++)if(blocked(world,{x:p.x+(z.x-p.x)*i/steps,y:p.y+(z.y-p.y)*i/steps},true))return false
 return true
}
function makePlan(world,p){
 let h={x:Math.round(p.x),y:Math.round(p.y)-43,base:true,loot:[],roof:3}
 let blocked=nearScriptedSite(world,h)||h.x<52||h.x>size-52||h.y<50||world.houses.some(o=>Math.abs(o.x-h.x)<105&&Math.abs(o.y-h.y)<97)||dist(world.tower,h)<76||world.z.some(z=>inside(z,h,8))
 return {h,blocked}
}



// Chapter 1. The server and offline game use the same objectives and transitions.
function beginChapter(w){
 w.chapter={stage:0,backup:false,ending:'',seconds:0}
 for(const h of w.houses)for(const item of h.loot)if(item.k===0)item.k=3
 // Leave the road and tower clear for the opening conversation and last stand.
 w.z=w.z.filter(o=>dist(o,w.tower)>95)
}
function chapterSite(w,stage=w.chapter.stage){
 const insideAt=(index,name,action)=>({
  x:w.houses[index].x,y:w.houses[index].y,index,name,action
 })
 switch(stage){
  case 0:return {x:638,y:600,name:'Лида',action:'Говорить'}
  case 1:return insideAt(4,'Тимур','Говорить')
  case 2:return insideAt(1,'Диспетчерская','Слушать')
  case 3:return {x:600,y:w.roads[0],name:'Семён',action:'Говорить'}
  case 5:return insideAt(w.tower.x<600?0:2,'Запасной блок','Забрать')
  default:return {...w.tower,name:'Радиомачта',action:stage===8?'Передать':'Запустить'}
 }
}
function atSite(w,p,extra=0){
 const o=chapterSite(w)
 return p.hp>0&&dist(p,o)<=25+extra&&
  (o.index===undefined||inside(p,w.houses[o.index],-3))
}
function chapterAction(w,p,cmd){
 const c=w.chapter
 if(!c||!atSite(w,p,4))return false
 const step=c.stage
 if(step===3){
  if(cmd==='3:detour')c.stage=5
  else if(cmd==='3:direct')c.stage=4
  else return false
 }else if(step===8){
  if(cmd!=='8:town'&&cmd!=='8:bus'&&!(c.backup&&cmd==='8:both'))return false
  c.ending=cmd.slice(2);c.stage=9
 }else{
  if(cmd!==step+':next'||![0,1,2,4,5,6].includes(step))return false
  if(step===1){p.hp=100;p.food=100}
  if(step===5)c.backup=true
  if(step===4||step===6){
   c.stage=7;c.seconds=15
   p.ammo+=24
   for(let i=0;i<9;i++){
    let angle=i*Math.PI*2/9
    let x=w.tower.x+Math.cos(angle)*86,y=w.tower.y+Math.sin(angle)*86
    if(!blocked(w,{x,y},true))w.z.push({x,y,hp:2,cd:0})
   }
  }else c.stage++
 }
 return true
}
function chapterTick(w,players,dt){
 const c=w.chapter
 if(c?.stage!==7||!players.some(o=>o.hp>0&&dist(o,w.tower)<=55))return
 c.seconds=Math.max(0,c.seconds-dt)
 if(!c.seconds)c.stage=8
}
function chapterShelter(w,p){
 return w.chapter&&w.chapter.stage!==7&&atSite(w,p,4)
}
function nearScriptedSite(w,h){
 return w.chapter&&[0,3].some(i=>inside(chapterSite(w,i),h,24))
}

const zoneCore={inside,move,clearShot,dist,clip,random}
if(typeof module!=='undefined')module.exports={random,blocked,size,playerName,generateWorld,dist,clip,move,inside,clearShot,makePlan,beginChapter,chapterAction,chapterTick,chapterShelter,chapterSite}
