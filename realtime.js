'use strict'
const {WebSocketServer,WebSocket}=require('ws')

// Only sync an existing seat here. Room creation, joining and leaving use HTTP.
function attach(server,handle,region){
 const channels=new Map()
 const sockets=new WebSocketServer({
  server,path:'/room',maxPayload:2048,perMessageDeflate:false,closeTimeout:2000,
  verifyClient({req}){
   const {origin,host}=req.headers
   return !!host&&req.url==='/room'&&req.headers['sec-fetch-site']!=='cross-site'&&
    (origin==='https://'+host||origin==='http://'+host)&&sockets.clients.size<640
  }
 })
 function retire({code,token}){
  const old=channels.get(token)
  if(old&&old.code===code){
   channels.delete(token)
   old.ws.terminate()
  }
 }
 sockets.on('connection',ws=>{
  let seat,rev,windowStart=Date.now(),count=0
  const idle=setTimeout(()=>ws.terminate(),10000)
  ws.on('error',()=>ws.terminate())
  ws.on('close',()=>{
   clearTimeout(idle)
   if(seat&&channels.get(seat.token)===seat)channels.delete(seat.token)
  })
  ws.on('message',(bytes,binary)=>{
   if(ws.readyState!==WebSocket.OPEN)return
   if(Date.now()-windowStart>=1000){windowStart=Date.now();count=0}
   if(binary||++count>40||ws.bufferedAmount>131072)return ws.terminate()
   try{
    const cmd=JSON.parse(bytes)
    if(cmd?.op!=='sync'||typeof cmd.token!=='string'||typeof cmd.code!=='string'||
     (seat&&(cmd.token!==seat.token||cmd.code!==seat.code)))return ws.close(1008)
    // Delivery on this channel is ordered. Do not send the map repeatedly
    // while the first packet of a new revision is still in flight.
    if(seat)cmd.rev=rev
    const state=handle(cmd,true)
    if(state.error){
     ws.send(JSON.stringify(state))
     return ws.close(1008)
    }
    if(!seat){
     retire(cmd)
     seat={code:cmd.code,token:cmd.token,ws}
     channels.set(cmd.token,seat)
    }
    idle.refresh()
    rev=state.rev
    state.region=region
    ws.send(JSON.stringify(state))
   }catch{ws.close(1007)}
  })
 })
 return {retire}
}
module.exports={attach}
