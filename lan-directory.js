'use strict'
// Short-lived discovery. Only a directly accessed LAN server may forward guest messages.
const {isIP}=require('node:net')
const {randomBytes,randomInt}=require('node:crypto')
const {playerName}=require('./core')
const id=()=>randomBytes(18).toString('hex')
const modes=new Set(['story','zone','arena','survival','mission'])
function privateAddress(ip){
 return /^(127\.|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.|::1$|f[cd][a-f0-9]{2}:|fe80:)/i.test(ip)
}
function scope(req,hops=Number(process.env.LAN_PROXY_HOPS||0)){
 const forwarded=req.headers['x-forwarded-for']
 // Behind a proxy the operator must specify the number of trusted hops.
 // Never combine all users of an unknown gateway into one local directory.
 if(!Number.isInteger(hops)||hops<0||(!hops&&(forwarded||req.headers.forwarded||req.headers['x-real-ip'])))return null
 const ip=(hops?forwarded?.split(',').at(-hops)?.trim():req.socket.remoteAddress)?.replace(/^::ffff:/i,'')
 if(!ip||!isIP(ip))return null
 if(!hops&&privateAddress(ip)){
  const host=(req.headers.host||'').replace(/:\d+$/,'').replace(/[\[\]]/g,'')
  return host==='localhost'||(isIP(host)&&privateAddress(host))?'local':null
 }
 if(hops&&privateAddress(ip))return null
 if(isIP(ip)===6){
  const [lhs,rhs]=ip.split('::'),a=lhs?lhs.split(':'):[],b=rhs?rhs.split(':'):[]
  return [...a,...Array(8-a.length-b.length).fill('0'),...b].slice(0,4).join(':')
 }
 return ip
}
function directory(now=Date.now){
 const hosts=new Map()
 let attempts=0,reset=0
 function drop(h){
  hosts.delete(h.id)
  h.listener?.([])
  for(const entry of h.pending.values())entry.finish({error:'expired'})
 }
 // One outstanding long poll per owner. The guest measures the complete
 // round trip through this local process, including processing on the phone.
 function deliver(h){
  if(!h.listener)return
  const batch=[]
  for(const [key,entry] of h.pending)if(!entry.sent){
   batch.push({key,peer:entry.peer,d:entry.d})
   entry.sent=true
   if(batch.length===4)break
  }
  if(batch.length)h.listener(batch)
 }
 function relay(h,d){
  if(d.op==='listen'){
   if(d.owner!==h.owner||!Array.isArray(d.replies)||d.replies.length>4)return {error:'invalid'}
   for(const reply of d.replies)h.pending.get(reply.key)?.finish({data:reply.data})
   h.listener?.([])
   return new Promise(resolve=>{
    const timeout=setTimeout(()=>h.listener?.([]),2800)
    h.listener=requests=>{clearTimeout(timeout);h.listener=null;resolve({requests})}
    deliver(h)
   })
  }
  if(!/^[a-f0-9]{48}$/.test(d.peer)||!['ping','sync','join','leave'].includes(d.d?.op)||
   d.d.code!==h.info.code||JSON.stringify(d.d).length>2048||h.pending.size>=32)return {error:'invalid'}
  return new Promise(resolve=>{
   const key=id()
   const timeout=setTimeout(()=>finish({error:'timeout'}),3800)
   function finish(response){clearTimeout(timeout);h.pending.delete(key);resolve(response)}
   h.pending.set(key,{peer:d.peer,d:d.d,finish})
   deliver(h)
  })
 }
 function clean(){
  for(const [key,h] of hosts){
   if(h.expires<=now()){drop(h);continue}
   for(const [call,c] of h.calls)if(c.expires<=now())h.calls.delete(call)
  }
 }
 const validSDP=s=>typeof s==='string'&&s.length<15000&&s.startsWith('v=0')&&s.includes('m=application')&&s.includes('a=candidate:')&&!/m=(audio|video) /.test(s)
 function dispatch(group,d){
  clean()
  if(!group)return {error:'disabled'}
  if(!d||typeof d!=='object')return {error:'invalid'}
  const visible=[...hosts.values()].filter(h=>h.group===group)
  if(d.op==='lookup'){
   if(!/^\d{8}$/.test(d.pin)||typeof d.pin!=='string')return {error:'invalid'}
   if(now()>=reset){attempts=0;reset=now()+60000}
   if(++attempts>300)return {error:'busy'}
   const match=visible.find(h=>h.active&&h.pin===d.pin)
   return match?{local:group==='local',worlds:[match.info]}:{error:'expired'}
  }
  if(group==='invite'&&d.op==='list')return {local:false,worlds:[]}
  if(d.op==='list')return {local:group==='local',worlds:visible.filter(h=>h.active).map(h=>h.info)}
  let h=hosts.get(d.id)
  if(d.op==='advertise'){
   if(!playerName(d.nick)||!modes.has(d.mode)||!/^\d{6}$/.test(d.code)||
    !Number.isInteger(d.limit)||d.limit<2||d.limit>(d.mode==='arena'?16:4)||
    !Number.isInteger(d.count)||d.count<1||d.count>d.limit)return {error:'invalid'}
   if(!d.id){
    if((group!=='invite'&&visible.length>=12)||hosts.size>=256)return {error:'busy'}
    h={group,id:id(),owner:id(),calls:new Map(),pending:new Map()}
    do{h.pin=String(randomInt(10000000,100000000))}while(visible.some(o=>o.pin===h.pin))
    hosts.set(h.id,h)
   }else if(!h||h.group!==group||h.owner!==d.owner)return {error:'expired'}
   h.active=d.active!==false
   h.expires=now()+12000
   h.info={id:h.id,code:d.code,nick:playerName(d.nick),mode:d.mode,count:d.count,limit:d.limit}
   const offers=[]
   for(const [call,c] of h.calls)if(!c.sent){
    offers.push({call,sdp:c.offer});c.sent=true
   }
   return {local:group==='local',id:h.id,owner:h.owner,pin:h.pin,offers}
  }
  if(!h||h.group!==group)return {error:'expired'}
  if(group==='local'&&(d.op==='listen'||d.op==='forward'))return relay(h,d)
  if(d.op==='close'&&d.owner===h.owner){drop(h);return {ok:true}}
  if(d.op==='offer'&&validSDP(d.sdp)){
   if(!h.active||h.calls.size>=16||h.info.count>=h.info.limit)return {error:'busy'}
   const call=id(),ticket=id()
   h.calls.set(call,{ticket,offer:d.sdp,expires:now()+18000})
   return {call,ticket}
  }
  const c=h.calls.get(d.call)
  if(!c)return {error:'expired'}
  if(d.op==='answer'&&d.owner===h.owner&&validSDP(d.sdp)&&!c.answer){
   c.answer=d.sdp;return {ok:true}
  }
  if(d.op==='receive'&&d.ticket===c.ticket){
   if(c.answer)h.calls.delete(d.call)
   return {answer:c.answer||null}
  }
  return {error:'invalid'}
 }
 return {dispatch,clean}
}
module.exports={directory,scope}
