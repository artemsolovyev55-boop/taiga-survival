'use strict'
// Node.js co-op. Only the server changes inventories, collisions and world objects.
const http=require('node:http'), fs=require('node:fs'), path=require('node:path')
const {randomInt,randomBytes}=require('node:crypto')
const {networkInterfaces}=require('node:os')
const {handle,rooms,step,tick,activity}=require('./rooms')(require('./core'),require('./zone'),{
 randomInt,tokenHex:()=>randomBytes(24).toString('hex')
})
const editions=require('./news')
const {directory,scope}=require('./lan-directory')
const lanDirectory=directory()
setInterval(lanDirectory.clean,10000).unref()
const region=(process.env.SERVER_REGION||process.env.RENDER_REGION||process.env.FLY_REGION||'').trim().slice(0,60)
const port=Number(process.env.PORT||3000)
let realtime
// Some Android systems allow listening on Wi-Fi but hide network interfaces.
let addresses=[]
try{addresses=Object.values(networkInterfaces()).flat()}catch{}
const lan=addresses.find(a=>a.family==='IPv4'&&!a.internal&&/^(192[.]168[.]|10[.]|172[.](1[6-9]|2[0-9]|3[01])[.])/.test(a.address))?.address
function serve(req,res){
 const send=(status,body,type='application/json')=>{
  res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
  res.end(body)
 }
 const url=req.url.split('?')[0]
 if(req.method==='GET'||req.method==='HEAD'){
  if(url==='/status.json')return send(200,JSON.stringify({region,version:editions[0].version,...activity(),maintenance:process.env.SERVER_MAINTENANCE==='true',websocket:!!realtime}))
  if(url==='/healthz')return send(200,'{"ok":true}')
  if(url==='/patch-1.2.2s.jpg'||url==='/winter-2026.jpg')return fs.readFile(path.join(__dirname,url.slice(1)),(err,data)=>{
   if(err)return send(404,'{}')
   send(200,data,'image/jpeg')
  })
  if(url==='/news.json')return send(200,JSON.stringify(editions[0]))
  if(url==='/taiga-wifi.html'){
   res.setHeader('Content-Disposition','attachment; filename="taiga-wifi.html"')
   return send(200,require('./offline.cjs')(),'text/html; charset=utf-8')
  }
  const file=({'/lan.js':'lan.js','/update.js':'update.js','/arena.js':'arena.js','/season.js':'season.js','/rooms.js':'rooms.js','/wifi.js':'wifi.js','/qr.min.js':'qr.min.js','/news.js':'news.js','/':'index.html','/index.html':'index.html','/core.js':'core.js','/coop.js':'coop.js','/chapter.js':'chapter.js','/zone.js':'zone.js','/yard.js':'yard.js','/yard-art.js':'yard-art.js'})[url]
  if(typeof file!=='string')return send(404,'{}')
  fs.readFile(path.join(__dirname,file),(err,data)=>{
   if(err)return send(404,'{}')
   send(200,data,file.endsWith('.html')?'text/html; charset=utf-8':'text/javascript; charset=utf-8')
  })
  return
 }
 const discovery=url==='/lan'
 if(req.method!=='POST'||(!discovery&&url!=='/room')||req.headers['content-type']!=='application/json'||req.headers['sec-fetch-site']==='cross-site')return send(403,'{}')
 if(discovery&&req.headers['sec-fetch-site']&&!['same-origin','none'].includes(req.headers['sec-fetch-site']))return send(403,'{}')
 const max=discovery&&req.headers['x-taiga-batch']==='1'?512000:discovery?18000:2048
 let body=''
 req.setEncoding('utf8')
 req.on('data',part=>{if(body.length<max)body+=part})
 req.on('end',async()=>{
  try{
   if(body.length>=max)return send(413,'{}')
   if(discovery)return send(200,JSON.stringify(await lanDirectory.dispatch(scope(req)==='local'?'local':'invite',JSON.parse(body))))
   const cmd=JSON.parse(body)
   if(cmd?.op==='sync'||cmd?.op==='leave')realtime?.retire(cmd)
   const result=handle(cmd)
   if(result.code){result.region=region;result.websocket=!!realtime}
   if(/^(localhost|127[.]0[.]0[.]1)(:|$)/.test(req.headers.host))result.lan=lan
   send(200,JSON.stringify(result))
  }catch{send(400,'{}')}
 })
}
function createServer(){
 const server=http.createServer(serve)
 // Keep direct, offline 'node server.js' usable without an npm install.
 let installed=false
 try{require.resolve('ws');installed=true}catch{}
 if(installed)realtime=require('./realtime').attach(server,handle,region)
 else console.warn('Запуск через HTTP. Для WebSocket выполните npm ci.')
 return server
}
if(require.main===module){
 setInterval(tick,1000/30)
 const server=createServer()
 server.listen(port,'0.0.0.0',()=>{
  if(process.env.PORT){
   console.log('Глухой эфир · Сервер запущен на порту '+port)
   return
  }
  console.log('Глухой эфир · На компьютере откройте http://localhost:'+port)
  console.log('Для телефонов в одной сети Wi-Fi:')
  if(!addresses.length)console.log('Найдите IP в свойствах Wi-Fi и откройте http://IP:'+port)
  for(let addr of addresses)if(!addr.internal&&addr.family==='IPv4')console.log('  http://'+addr.address+':'+port)
  console.log('Оставьте это окно открытым. Для остановки нажмите Ctrl+C.')
 })
}
module.exports={handle,rooms,step,createServer}
