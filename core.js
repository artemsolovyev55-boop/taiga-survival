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
 for(const z of world.z)unstick(world,z,true)
 Field.init(world)
 return world
}
function inside(o,h,extra=0){return Math.abs(o.x-h.x)<40+extra&&Math.abs(o.y-h.y)<30+extra}
// Positions are the midpoint between the boots. All margins include foot clearance.
// The index contains static positions only. Tree state and construction change live.
const trainSite={x:1640,y:800,name:'Вагон № 7'}
const propIndex=new WeakMap()
const wreckBounds=[[23,21],[28,29],[23,17],[21,21],[23,21]]
function propsAt(w,o){
 let cache=propIndex.get(w)
 if(!cache||cache.trees!==w.trees||cache.junk!==w.junk||
    cache.nt!==w.trees?.length||cache.nj!==w.junk?.length){
  const grid=new Map()
  function add(obj,tree){
   const [rx,top]=tree?[8,7]:wreckBounds[obj.kind]
   const item={obj,tree,rx,top}
   for(let i=(obj.x-rx)>>6;i<=(obj.x+rx)>>6;i++){
    for(let j=(obj.y-top)>>6;j<=(obj.y+6)>>6;j++){
     const cell=i+j*64
     if(!grid.has(cell))grid.set(cell,[])
     grid.get(cell).push(item)
    }
   }
  }
  for(const t of w.trees||[])add(t,true)
  for(const j of w.junk||[])add(j,false)
  cache={grid,trees:w.trees,junk:w.junk,nt:w.trees?.length,nj:w.junk?.length}
  propIndex.set(w,cache)
 }
 return cache.grid.get((o.x>>6)+(o.y>>6)*64)
}
function inDoorPath(o,h){
 return o.y>h.y+25&&o.y<h.y+80&&Math.abs(o.x-h.x)<36
}
function wreckVisible(w,o){
 const s=w.zone
 return !w.houses.some(h=>inDoorPath(o,h)||(h.base&&inside(o,h,16)))&&
  !s.beds.some(b=>dist(b,o)<32)&&!s.fences.some(f=>dist(f,o)<36)&&(!s.gen||dist(s.gen,o)>29)
}
function hitsProp(w,o){
 const props=propsAt(w,o)
 if(!props)return false
 for(const {obj,tree,rx,top} of props){
  if(Math.abs(o.x-obj.x)>=rx||o.y<=obj.y-top||o.y>=obj.y+6)continue
  if(tree?!obj.cut&&!obj.removed:wreckVisible(w,obj))return true
 }
 return false
}
function touchesSite(o,site,type){
 const x=Math.abs(o.x-site.x),y=o.y-site.y
 switch(type){
  case 'house':return x<50&&y> -39&&y<34
  case 'bed':return x<19&&Math.abs(y)<13
  case 'gen':return x<17&&y> -19&&y<6
  case 'fence':return x<24&&y> -10&&y<6
 }
 return false
}
function blocked(w,o,enemy=false,ignoreFence=null){
 if(w.arena)return w.boxes.some(b=>Math.abs(o.x-b.x)<b.rx+4&&Math.abs(o.y-b.y)<b.ry+3)
 for(const h of w.houses){
  if(!touchesSite(o,h,'house'))continue
  const x=o.x-h.x,y=o.y-h.y,ax=Math.abs(x)
  if(enemy)return true
  // Only the south doorway connects the room to the exterior.
  if(ax<=6&&y>=20)continue
  if(ax>32||y< -22||y>22)return true
  if(ax<13&&y< -12)return true // desk
  if(h.base&&((x< -15&&y<9)||(x>15&&y< -5)))return true
  if(h.chest&&x>8&&y>4&&y<22)return true
 }
 if(hitsProp(w,o))return true
 const s=w.zone
 if(s){
  if(s.crash){
   const dx=o.x-s.crash.x,dy=o.y-s.crash.y
   if(dx> -32&&dx<40&&dy> -27&&dy<8||dx> -63&&dx<=-32&&dy> -24&&dy< -7)return true
  }
  if(Math.abs(o.x-trainSite.x)<68&&o.y>trainSite.y-32&&o.y<trainSite.y+11)return true
  if(s.gen&&touchesSite(o,s.gen,'gen'))return true
  for(const b of s.beds)if(touchesSite(o,b,'bed'))return true
  for(const f of s.fences)if(f!==ignoreFence&&touchesSite(o,f,'fence'))return true
 }else{
  if(w.tower&&Math.abs(o.x-w.tower.x)<11&&Math.abs(o.y-w.tower.y)<8)return true
  if(w.chapter){
   if(Math.abs(o.x-644)<24&&o.y>568&&o.y<590)return true
   if(Math.abs(o.x-600)<25&&Math.abs(o.y-w.roads[0]+17)<6)return true
  }
 }
 return false
}
// Old saves, procedural spawns and regrowing trees can leave a body inside a solid.
// Keep exterior positions outdoors, and preserve the room of an indoor save.
function unstick(w,o,enemy=false){
 if(!blocked(w,o,enemy))return true
 const room=!enemy&&w.houses.find(h=>inside(o,h))
 const edge=(w.size||size)-6
 for(let r=1;r<=100;r++){
  for(let i=0;i<16;i++){
   const a=i*Math.PI/8,q={x:o.x+Math.round(Math.sin(a)*r),y:o.y+Math.round(Math.cos(a)*r)}
   if(q.x<6||q.y<6||q.x>edge||q.y>edge||blocked(w,q,enemy))continue
   if(!enemy&&(room?!inside(q,room):w.houses.some(h=>inside(q,h))))continue
   o.x=q.x;o.y=q.y
   return true
  }
 }
 return false
}
function move(world,o,x,y,enemy=false){
 const edge=(world.size||size)-6
 unstick(world,o,enemy)
 // Sweep both axes in short steps so a slow frame can't skip a wall.
 const n=Math.max(1,Math.ceil(Math.max(Math.abs(x),Math.abs(y))/2))
 const dx=x/n,dy=y/n
 for(let i=0;i<n;i++){
  const nx=clip(o.x+dx,6,edge),ny=clip(o.y+dy,6,edge)
  if(dx&&!blocked(world,{x:nx,y:o.y},enemy))o.x=nx
  if(!dy)continue
  if(!blocked(world,{x:o.x,y:ny},enemy))o.y=ny
  else if(!enemy&&Math.abs(dx)<Math.abs(dy)){
   // Assist a slightly off-centre approach without moving through a jamb.
   for(const h of world.houses){
    if(o.y<h.y+18||o.y>h.y+36||Math.abs(o.x-h.x)>=17)continue
    const q={x:o.x+clip(h.x-o.x,-Math.abs(dy),Math.abs(dy)),y:o.y}
    if(!blocked(world,q))o.x=q.x
    break
   }
  }
 }
}
function clearShot(world,p,z){
 const steps=Math.ceil(dist(z,p)/2)
 for(let i=1;i<steps;i++)if(blocked(world,{x:p.x+(z.x-p.x)*i/steps,y:p.y+(z.y-p.y)*i/steps},true))return false
 return true
}
// The caller supplies only the stick direction. Hit, cover, cost and range are authoritative.
function fireWeapon(w,p,input,endless=false,fog=false){
 if(p.shot&&p.shot.until<w.time)delete p.shot
 if(input.x||input.y){p.lookX=input.x;p.lookY=input.y}
 if(!input.fire)return
 // A single tap is consumed once even if the next network packet is delayed.
 if(input.tap)input.fire=false
 if(p.hp<=0||p.cd>0||w.houses.some(h=>inside(p,h)))return
 const range=p.ammo?(p.rifle?145:102)*(fog?.62:1):18
 let ax=input.ax,ay=input.ay,hit=null,d=range
 const manual=Number.isFinite(ax)&&Number.isFinite(ay)&&Math.hypot(ax,ay)>.01
 if(!manual){
  // Tap to assist. In empty space continue in the last movement direction.
  for(const z of w.z){
   const r=dist(p,z)
   if(r<=d&&clearShot(w,p,z)){hit=z;d=r}
  }
  ax=hit?hit.x-p.x:p.lookX??p.face
  ay=hit?hit.y-p.y:p.lookY??0
 }
 const length=Math.hypot(ax,ay)
 if(!length){ax=p.face;ay=0}else{ax/=length;ay/=length}
 // Clip the actual ray first. A visible target near the reticle may still
 // be farther along the shot than the cover the player is aiming at.
 let end=hit
 if(!hit&&(manual||p.ammo)){
  const edge=(w.size||size)-1
  end={x:p.x,y:p.y}
  for(let i=1;i<=Math.ceil(range);i++){
   const r=Math.min(i,range)
   end.x=p.x+ax*r;end.y=p.y+ay*r
   if(end.x<1||end.y<1||end.x>edge||end.y>edge||blocked(w,end,true)){d=r;break}
  }
 }
 if(manual){
  for(const z of w.z){
   const x=z.x-p.x,y=z.y-p.y,along=x*ax+y*ay
   if(along>=0&&Math.abs(x*ay-y*ax)<=7&&dist(p,z)<=d&&clearShot(w,p,z)){
    hit=z;d=dist(p,z)
   }
  }
 }
 const melee=hit&&d<=18&&(!manual||!p.ammo)
 if(!p.ammo&&!melee)return
 if(hit)end=hit
 if(!melee)p.ammo--
 p.cd=(melee?.45:.24)/(1+(p.skills?.shoot||0)*.2)
 if(Math.abs(ax)>.01)p.face=Math.sign(ax)
 p.shot={x:end.x,y:end.y,until:w.time+.13}
 if(hit){
  hit.hp-=p.rifle&&!melee?2:1
  if(hit.hp<=0){Field.defeated(w,hit,endless);return hit}
 }
}
function makePlan(world,p){
 let h={x:Math.round(p.x),y:Math.round(p.y)-43,base:true,loot:[],roof:3}
 let blocked=world.winter?.camps.some(o=>inside(o,h,18))||nearScriptedSite(world,h)||h.x<52||h.x>size-52||h.y<50||world.houses.some(o=>Math.abs(o.x-h.x)<105&&Math.abs(o.y-h.y)<97)||dist(world.tower,h)<76||world.z.some(z=>touchesSite(z,h,'house'))
 return {h,blocked}
}



// NPC state goes into the chapter save and the room snapshot. The route cache stays local.
const Crew=(()=>{
 const paths=new WeakMap()
 function actor(site){
  return {x:site.x,y:site.y,next:0,wait:0,job:'walk',face:1}
 }
 function point(site,x,y,job,seconds=3){
  return {x:site.x+x,y:site.y+y,job,seconds}
 }
 function open(w,q,room){
  const edge=(w.size||size)-6
  return q.x>=6&&q.y>=6&&q.x<=edge&&q.y<=edge&&(!room||inside(q,room,-4))&&!blocked(w,q,!room)
 }
 function clear(w,a,b,room){
  const n=Math.max(1,Math.ceil(dist(a,b)/2))
  for(let i=1;i<=n;i++){
   if(!open(w,{x:a.x+(b.x-a.x)*i/n,y:a.y+(b.y-a.y)*i/n},room))return false
  }
  return true
 }
 // Straight routes are common. Only search around obstacles when a leg begins.
 function route(w,a,b,room){
  if(!open(w,b,room))return []
  if(clear(w,a,b,room))return [b]
  const queue=[{x:a.x,y:a.y,score:0}],seen=new Set([0])
  for(let k=0;queue.length&&k<650;k++){
   // Prefer tiles nearer the destination so a distant bed doesn't cause a frame spike.
   let choice=0
   for(let j=1;j<queue.length;j++)if(queue[j].score<queue[choice].score)choice=j
   const q=queue.splice(choice,1)[0]
   if(k&&clear(w,q,b,room)){
    const path=[b]
    for(let n=q;n.prev;n=n.prev)path.push({x:n.x,y:n.y})
    return path
   }
   for(const [dx,dy] of [[8,0],[0,8],[-8,0],[0,-8]]){
    const x=q.x+dx,y=q.y+dy,key=Math.round(x-a.x)+4096*Math.round(y-a.y)
    if(seen.has(key))continue
    const next={x,y,prev:q}
    if(!clear(w,q,next,room))continue
    seen.add(key);next.score=dist(next,b);queue.push(next)
   }
  }
  return []
 }
 function step(w,a,stops,dt,speaker,room){
  if(speaker){
   a.talking=true
   return
  }
  a.talking=false
  if(a.wait>0){a.wait=Math.max(0,a.wait-dt);return}
  const dest=stops[a.next]
  let cache=paths.get(a)
  if(!cache||cache.dest!==a.next||cache.x!==dest.x||cache.y!==dest.y){
   cache={dest:a.next,x:dest.x,y:dest.y,path:route(w,a,dest,room)}
   paths.set(a,cache)
  }
  const q=cache.path.at(-1)
  if(!q||!clear(w,a,q,room)){
   // Skip a blocked workspace instead of walking through new construction.
   paths.delete(a);a.next=(a.next+1)%stops.length;a.job='watch';a.wait=.45
   return
  }
  const d=dist(q,a),speed=(room?12:19)*dt
  a.job=dest.carry?'haul':'walk'
  if(Math.abs(q.x-a.x)>.1)a.face=Math.sign(q.x-a.x)
  if(d>speed){
   a.x+=(q.x-a.x)*speed/d;a.y+=(q.y-a.y)*speed/d
   return
  }
  a.x=q.x;a.y=q.y
  cache.path.pop()
  if(cache.path.length)return
  paths.delete(a)
  if(dest.face)a.face=dest.face
  a.job=dest.job;a.wait=dest.seconds;a.next=(a.next+1)%stops.length
  return dest
 }
 return {actor,point,step}
})()

// Chapter 1. The server and offline game use the same objectives and transitions.
function beginChapter(w){
 w.chapter={stage:0,backup:false,ending:'',seconds:0}
 for(const h of w.houses)for(const item of h.loot)if(item.k===0)item.k=3
 // Leave the road and tower clear for the opening conversation and last stand.
 w.z=w.z.filter(o=>dist(o,w.tower)>95&&unstick(w,o,true))
}
function chapterPost(w,stage){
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
function chapterSite(w,stage=w.chapter.stage){
 return {...chapterPost(w,stage),...w.chapter.workers?.[stage]}
}
function chapterCrew(w,dt,talkers){
 const workers=w.chapter.workers??={}
 for(const i of [0,1,3]){
  if(i===1&&!w.houses[4])continue
  const base=chapterPost(w,i),a=workers[i]??=Crew.actor(base)
  const at=(...args)=>Crew.point(base,...args)
  const room=w.houses[base.index]
  const stops=i===0?[at(-19,-3,'medical',2.8),at(16,6,'radio',3),at(0,0,'wave',2)]:
   i===1?[at(-21,-6,'medical',3),at(19,5,'notes',3),at(0,0,'medical',2)]:
   [at(18,-7,'repair',3),at(-18,-7,'repair',2.2),at(0,7,'radio',3)]
  Crew.step(w,a,stops,dt,talkers.find(t=>t.id===i&&t.p.hp>0&&dist(t.p,a)<=32)?.p,room)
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
   Field.resupply(w,p,24)
   for(let i=0;i<9;i++){
    let angle=i*Math.PI*2/9
    let x=w.tower.x+Math.cos(angle)*86,y=w.tower.y+Math.sin(angle)*86
    if(!blocked(w,{x,y},true))w.z.push({x,y,hp:2,cd:0})
   }
  }else c.stage++
 }
 return true
}
function chapterTick(w,players,dt,talkers=[]){
 const c=w.chapter
 if(c)chapterCrew(w,dt,talkers)
 if(c?.stage!==7||!players.some(o=>o.hp>0&&dist(o,w.tower)<=55))return
 c.seconds=Math.max(0,c.seconds-dt)
 if(!c.seconds)c.stage=8
}
function chapterShelter(w,p){
 return w.chapter&&w.chapter.stage!==7&&atSite(w,p,4)
}
function nearScriptedSite(w,h){
 return w.chapter&&[0,3].some(i=>inside(chapterPost(w,i),h,24)||inside(chapterSite(w,i),h,12))
}

// Shared by solo play and the authoritative server. Only personal supplies use slots.
const Field=(()=>{
 const packs=['Вещмешок','Походный рюкзак','Тактический рюкзак']
 const slots=[12,20,32]
 const stacks={ammo:8,cans:1,kits:1,scrap:2,veg:4,seeds:4}
 const names={ammo:'Патроны',cans:'Консервы',kits:'Аптечки',scrap:'Металл',metal:'Металл',veg:'Овощи',seeds:'Семена',wire:'Кабель'}
 const capacity=p=>slots[p.pack||0]
 const load=p=>Object.keys(stacks).reduce((n,k)=>n+Math.ceil((p[k]||0)/stacks[k]),0)
 function fits(p,change){
  return load({...p,...change})<=capacity(p)
 }
 function give(p,k,n){
  if(!fits(p,{[k]:(p[k]||0)+n}))return false
  p[k]=(p[k]||0)+n
  return true
 }
 function available(p,k){
  // Already occupied slots can hold the tail of a partially filled stack.
  const size=stacks[k],count=p[k]||0,used=load(p)
  if(used>capacity(p))return 0
  return (capacity(p)-used)*size+(size-count%size)%size
 }
 function patrols(w,players){
  // Keep patrols on the roads, away from spawn and the last stand at the tower.
  const posts=w.zone?[[1200,945],[1200,1460],[1640,1150],[760,1200],[1640,610],[760,760],[280,1200],[2120,1640],[1200,2120],[1640,1640],[1200,280],[760,1770]]:
   [[600,385],[600,825],[w.roads[0],600],[w.roads[2],600],[430,w.roads[2]],[820,w.roads[0]]]
  posts.forEach(([x,y],post)=>{
   const q={x,y}
   if(players.some(p=>dist(p,q)<155)||w.z.some(z=>z.renegade&&z.post===post)||blocked(w,q,true))return
   w.z.push({x,y,hp:3,cd:0,renegade:true,post,origin:y,dir:1,face:1})
  })
 }
 function init(w){
  Winter.init(w)
  w.p.pack??=0
  w.p.cans??=0
  w.p.kits??=0
  if(w.trophies)return
  w.trophies=[];w.nextLoot=1
  patrols(w,[w.p])
 }
 function fight(w,z,targets,dt,fog=false){
  if(z.shot&&z.shot.until<w.time)delete z.shot
  z.cd-=dt
  let target,range=fog?65:102
  for(const p of targets){
   const d=dist(z,p)
   if(p.hp>0&&d<range&&clearShot(w,z,p)){target=p;range=d}
  }
  if(!target){
   z.aim=0
   const prev=z.y
   move(w,z,0,z.dir*dt*12,true)
   if(z.y===prev||(z.y-z.origin)*z.dir>36)z.dir*=-1
   return
  }
  z.face=Math.sign(target.x-z.x)||z.face
  if(range>(fog?48:78)){
   z.aim=0
   move(w,z,(target.x-z.x)/range*dt*26,(target.y-z.y)/range*dt*26,true)
  }else if(z.cd<=0){
   z.aim=(z.aim||0)+dt
   if(z.aim>=.75){
    z.aim=0;z.cd=1.65
    z.shot={x:target.x,y:target.y,until:w.time+.18}
    target.hp-=12
   }
  }
 }
 function pile(w,o,source,items){
  const t={x:o.x,y:o.y,source,items,id:w.nextLoot++}
  unstick(w,t,true)
  w.trophies.push(t)
  if(w.trophies.length>80)w.trophies.shift()
 }
 function resupply(w,p,n){
  const count=Math.min(n,available(p,'ammo'))
  p.ammo+=count
  if(n>count)pile(w,p,'supplies',{ammo:n-count})
 }
 function defeated(w,z,survival=false){
  const i=w.z.indexOf(z)
  if(i<0)return
  w.z.splice(i,1)
  const roll=random(w.seed^Math.imul(w.nextLoot,2654435761))
  const items={}
  if(z.renegade){
   Object.assign(items,{pack:z.post%3===1?2:1,ammo:8+Math.floor(roll()*9),cans:1,kits:1})
  }else{
   const k=['ammo','cans','kits'][Math.floor(roll()*3)]
   items[k]=k==='ammo'?4:1
  }
  if(w.zone)items.metal=z.renegade?2:1
  else if(survival)items.scrap=z.renegade?2:1
  pile(w,z,z.renegade?'renegade':'infected',items)
 }
 function reachable(w,p,t){
  return p.hp>0&&dist(t,p)<=24&&!w.houses.some(h=>inside(p,h))&&clearShot(w,p,t)
 }
 function action(w,p,cmd){
  if(p.hp<=0||typeof cmd!=='string')return ''
  const [op,arg,which]=cmd.split(':')
  if(op==='use'&&(arg==='kits'||arg==='cans')){
   const stat=arg==='kits'?'hp':'food'
   if(!p[arg]||p[stat]>=100)return 'Сейчас нельзя использовать'
   p[arg]--;p[stat]=Math.min(100,p[stat]+40)
   return names[arg]+' · Использовано'
  }
  if(op==='drop'&&Object.hasOwn(stacks,arg)){
   if(w.houses.some(h=>inside(p,h))||blocked(w,p,true))return 'Оставить вещи можно снаружи'
   if(!p[arg])return 'Предмет закончился'
   const n=(p[arg]-1)%stacks[arg]+1
   p[arg]-=n;pile(w,p,'supplies',{[arg]:n})
   return names[arg]+' · Оставлено '+n
  }
  if(op!=='search')return ''
  const t=w.trophies.find(o=>String(o.id)===arg)
  if(!t)return 'Добычу уже забрали'
  if(!reachable(w,p,t))return 'Подойди ближе к добыче'
  const items=t.items,taken=[]
  if((which==='pack'||which==='all')&&items.pack){
   if(items.pack>(p.pack||0)){
    p.pack=items.pack;taken.push(packs[p.pack]);delete items.pack
   }else if(which==='pack')return 'Твой рюкзак не хуже'
  }
  for(const k of Object.keys(items)){
   if(k==='pack'||(which!==k&&which!=='all'))continue
   const bag=k==='metal'?w.zone.stock:p
   let n=items[k]
   if(bag===p)n=Math.min(n,available(p,k))
   if(!n)continue
   bag[k]=(bag[k]||0)+n;items[k]-=n
   if(!items[k])delete items[k]
   taken.push(names[k]+' +'+n)
  }
  if(!Object.keys(items).length)w.trophies.splice(w.trophies.indexOf(t),1)
  if(taken.length)return taken.join(' · ')
  if(which!=='all'&&!Object.hasOwn(items,which))return 'Предмет уже забрали'
  return items.pack&&Object.keys(items).length===1?'Твой рюкзак не хуже':'Рюкзак полон · Освободи место'
 }
 return {packs,slots,names,stacks,load,capacity,available,fits,give,init,patrols,fight,defeated,resupply,reachable,action}
})()

// One simulation for solo, Wi-Fi and the Node server. Times are world seconds.
const Winter=(()=>{
 function init(w){
  if(w.winter)return w.winter
  // Reproducible loot without consuming the map generator's random stream.
  const houses=w.houses.filter(h=>!h.base).sort((a,b)=>a.y-b.y)
  const r=random(w.seed^7519),rolls=[]
  for(let i=0;i<houses.length;i+=3){
   const h=houses[i+Math.floor(r()*Math.min(3,houses.length-i))]
   rolls.push({x:h.x-17,y:h.y+1})
  }
  return w.winter={rolls,camps:[]}
 }
 function fireNear(w,p){
  return init(w).camps.filter(o=>o.type==='fire'&&dist(p,o)<=43).sort((a,b)=>dist(p,a)-dist(p,b))[0]
 }
 function warmth(w,p){
  const camps=init(w).camps
  if(w.houses.some(h=>inside(p,h)))return 'Дом'
  if(camps.some(o=>o.type==='fire'&&o.until>w.time&&dist(o,p)<=43))return 'Костёр'
  if(camps.some(o=>o.type==='tent'&&dist(o,p)<=19))return 'Палатка'
  if(w.zone?.power&&w.houses.some(h=>h.base&&dist(h,p)<88))return 'Отопление'
  return ''
 }
 function tick(w,p,dt,notify,severe=false){
  if(p.hp<=0)return
  const s=init(w)
  if(!p.sleepingBag){
   const index=s.rolls.findIndex(o=>dist(o,p)<12)
   if(index>=0){
    s.rolls.splice(index,1);p.sleepingBag=true
    notify('Спальный мешок найден · Отдых в рюкзаке')
   }
  }
  const last=p.temp??36.6,heat=warmth(w,p)
  const rate=heat==='Костёр'?.19:heat?.085:chapterShelter(w,p)?0:severe?-.035:-.014
  p.temp=clip(last+dt*rate,32,36.6)
  if(last>=35.5&&p.temp<35.5)notify('Холодно! В дом или к костру · Крафт')
  if(p.temp<35&&!heat)p.hp-=dt*(35-p.temp)
  if(p.restUntil>w.time){
   if(!heat||dist(p,p.restSpot)>3){p.restUntil=0;notify('Отдых прерван')}
   else{
    p.temp=Math.min(36.6,p.temp+dt*.32)
    p.hp=Math.min(100,p.hp+dt*3)
   }
  }
 }
 function action(w,p,cmd){
  const s=init(w),stock=w.zone?.stock||w.p
  if(p.hp<=0||typeof cmd!=='string')return ''
  if(cmd==='camp:rest'){
   if(!p.sleepingBag)return 'Найди спальный мешок в доме'
   if(!warmth(w,p))return 'Для отдыха найди тепло'
   if(p.restUntil>w.time)return 'Ты уже отдыхаешь'
   if(p.food<10)return 'Для отдыха нужно 10 сытости'
   p.food-=10;p.restUntil=w.time+10;p.restSpot={x:p.x,y:p.y}
   return 'Отдых · Не двигайся 10 секунд'
  }
  if(cmd==='camp:fuel'){
   const f=fireNear(w,p)
   if(!f)return 'Подойди к костру'
   if(f.until>w.time+120)return 'Дров достаточно'
   if(stock.wood<1)return 'Нужно 1 бревно'
   stock.wood--;f.until=Math.max(f.until,w.time)+60
   return 'Дрова добавлены · +60 с'
  }
  if(cmd!=='camp:tent'&&cmd!=='camp:fire')return ''
  const tent=cmd==='camp:tent',cost=tent?4:2
  if(stock.wood<cost)return 'Недостаточно древесины'
  if(w.houses.some(h=>inside(p,h)))return 'Выйди из дома'
  const near=type=>s.camps.some(o=>o.type===type&&dist(o,p)<(tent?38:29))
  if(near('fire')||near('tent'))return 'Отойди от соседней постройки'
  if(s.camps.length>=40)return 'Достигнут лимит лагеря'
  const margin=tent?18:9
  if(p.x<margin||p.y<margin||p.x>(w.size||size)-margin||p.y>(w.size||size)-margin||
   w.houses.some(h=>inside(p,h,margin)||inDoorPath(p,h))||
   w.trees.some(o=>!o.cut&&!o.removed&&dist(p,o)<margin+4)||
   w.zone?.workers?.some(o=>dist(p,o)<margin+6)||
   [-1,0,1].some(x=>[-1,0,1].some(y=>blocked(w,{x:p.x+x*margin,y:p.y+y*margin*.6},true))))
   return 'Нужна свободная площадка'
  stock.wood-=cost
  s.camps.push({type:tent?'tent':'fire',x:Math.round(p.x),y:Math.round(p.y),until:tent?0:w.time+90})
  return tent?'Палатка поставлена · Внутри тепло':'Костёр зажжён · 90 с'
 }
 function regrow(w){
  for(const t of w.trees){
   if(t.removed||!t.cut)continue
   if(!w.winter?.camps.some(o=>dist(t,o)<(o.type==='tent'?22:13)))t.cut=false
  }
 }
 return {init,tick,action,warmth,fireNear,regrow}
})()

const zoneCore={Winter,Crew,Field,fireWeapon,inside,move,clearShot,dist,clip,random,blocked,unstick,trainSite,wreckVisible,inDoorPath,touchesSite}
if(typeof module!=='undefined')module.exports={...zoneCore,size,playerName,generateWorld,makePlan,beginChapter,chapterAction,chapterTick,chapterShelter,chapterSite}
