// Only runs in GitHub Actions. Never store bot credentials, chat IDs, room codes or player names.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {setTimeout as wait} from 'node:timers/promises'

export const servers=[
 {key:'render',name:'Render',url:'https://taiga-survival.onrender.com'},
 {key:'serveo',name:'Serveo',url:'https://taiga-survival.serveousercontent.com'}
]
const title='📡 Глухой эфир · Состояние серверов'
const day=86400000
const positive=n=>Number.isSafeInteger(n)&&n>0
const count=n=>Number.isSafeInteger(n)&&n>=0
const healthy=s=>s==='up'||s==='slow'
const labels={up:'🟢 Работает',slow:'🟡 Долгий ответ',down:'🔴 Недоступен',maintenance:'🟠 Технические работы'}
const time=t=>new Intl.DateTimeFormat('ru-RU',{
 timeZone:'Asia/Dubai',day:'2-digit',month:'2-digit',year:'numeric',
 hour:'2-digit',minute:'2-digit',second:'2-digit'
}).format(t)+' (UTC+4)'

export async function probe(server,request=fetch,sleep=wait){
 let failure
 for(const timeout of [75000,20000]){
  if(failure)await sleep(3000)
  const start=performance.now()
  try{
   const res=await request(server.url+'/status.json',{
    headers:{'Cache-Control':'no-cache',...(server.key==='serveo'?{'serveo-skip-browser-warning':'true'}:{})},
    signal:AbortSignal.timeout(timeout),redirect:'error'
   })
   if(!res.ok){failure='HTTP '+res.status;continue}
   const data=await res.json()
   if(data?.maintenance===true)return {status:'maintenance'}
   if(!/^\d+\.\d+\.\d+[a-z]?$/.test(data?.version)||!count(data.rooms)){
    failure='Неверный ответ игры';continue
   }
   const ms=Math.round(performance.now()-start)
   return {status:ms>500?'slow':'up',version:data.version,ms,
    rooms:count(data.activeRooms)?data.activeRooms:data.rooms,players:count(data.players)?data.players:null}
  }catch(e){
   failure=e.name==='TimeoutError'?'Время ожидания истекло':e.name==='SyntaxError'?'Неверный ответ игры':'Нет ответа'
  }
 }
 return {status:'down',failure}
}

export function report(previous,results,now){
 const lines=['<b>'+title+'</b>'],alerts=[],history={}
 let play
 for(const server of servers){
  const key=server.key,r=results[key],old=previous?.[key]
  const samples=(old?.samples||[]).filter(([t])=>t>now-day&&t<=now)
  const ok=healthy(r.status)
  // Establish a baseline silently. Only two failed runs in a row raise an alarm.
  const failed=r.status==='down'
  const alarm=failed&&(!old||old.failed)
  if(old&&!old.alarm&&alarm)alerts.push('🔴 '+server.name+' недоступен. '+r.failure+'.')
  if(old?.alarm&&ok)alerts.push('🟢 '+server.name+' снова работает.')
  samples.push([now,Number(ok)])
  history[key]={samples,failed,alarm}
  lines.push('', '<b>'+server.name+'</b> · '+labels[r.status])
  if(ok){
   play??=server.url
   lines.push('Отклик '+r.ms+' мс · Версия '+r.version,
    'Комнат в игре — '+r.rooms+' · Игроков онлайн — '+(r.players??'нет данных'))
  }else if(failed)lines.push(r.failure)
  const successes=samples.reduce((n,[,up])=>n+up,0)
  const rate=Number((successes*100/samples.length).toFixed(1)).toLocaleString('ru-RU')
  lines.push('За 24 ч успешно '+successes+' из '+samples.length+' проверок ('+rate+'%)')
 }
 lines.push('', '🕒 '+time(now),'Отклик измеряется из GitHub Actions. Жёлтый — дольше 500 мс.')
 if(play)lines.push('', '<a href="'+play+'">🎮 Запустить игру</a>')
 if(alerts.length&&play)alerts.push('<a href="'+play+'">🎮 Запустить игру</a>')
 return {text:lines.join('\n'),alert:alerts.join('\n'),history}
}

function telegram(env){
 const {TELEGRAM_BOT_TOKEN:token,TELEGRAM_CHAT_ID:chat}=env
 if(!chat||!token)throw Error('Не настроены секреты Telegram.')
 return async(method,params={})=>{
  let reply
  try{
   const response=await fetch('https://api.telegram.org/bot'+token+'/'+method,{
    method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',
    signal:AbortSignal.timeout(20000),body:JSON.stringify({chat_id:chat,...params})
   })
   reply=await response.json()
  }catch{throw Error('Нет подтверждения Telegram для '+method)}
  if(reply.ok)return reply.result
  if(method==='editMessageText'&&reply.description?.includes('message is not modified'))return true
  throw Error('Telegram отклонил '+method+' ('+reply.error_code+')')
 }
}

export async function update({state,results,now,bot,create,save,log=console.log}){
 let id=state?.id,pinned=state?.pinned===true
 if(!positive(id)){
  // A cache miss or a routine/manual retry must never create a second post.
  const chat=await bot('getChat')
  const post=chat.pinned_message
  if(post?.text?.split('\n')[0]===title&&positive(post.message_id)){
   id=post.message_id;pinned=true
  }else if(!create)throw Error('Не найден статус. Проверьте закрепление перед инициализацией.')
 }
 const {text,history,alert}=report(state?.history,results,now)
 const message={text,parse_mode:'HTML',link_preview_options:{is_disabled:true},disable_notification:true}
 if(id){
  const edited=await bot('editMessageText',{...message,message_id:id})
  if(edited!==true&&edited?.message_id!==id)throw Error('Изменение не подтверждено.')
  log('Статус обновлён. Сообщение № '+id)
 }else{
  const post=await bot('sendMessage',message)
  if(!positive(post?.message_id))throw Error('Проверьте канал перед повторным запуском.')
  id=post.message_id
  log('Статус опубликован. Сообщение № '+id)
 }
 save({id,pinned,history})
 if(!pinned){
  try{
   if(await bot('pinChatMessage',{message_id:id,disable_notification:true})!==true)throw Error('Нет подтверждения закрепления.')
   pinned=true
   log('Закрепление подтверждено. Сообщение № '+id)
   save({id,pinned,history})
  }catch(e){log('::warning::'+e.message+' Проверьте право бота закреплять сообщения.')}
 }
 if(alert){
  const sent=await bot('sendMessage',{...message,text:'<b>📡 Глухой эфир</b>\n\n'+alert,disable_notification:false})
  if(!positive(sent?.message_id))throw Error('Нет подтверждения оповещения.')
  log('Оповещение отправлено. Сообщение № '+sent.message_id)
 }
}

async function main(){
 const env=process.env
 const file='.monitor/state.json'
 let state
 try{state=JSON.parse(readFileSync(file,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e}
 const create=env.GITHUB_EVENT_NAME==='workflow_dispatch'&&env.INITIALIZE==='true'&&env.GITHUB_RUN_ATTEMPT==='1'
 const results={}
 await Promise.all(servers.map(async server=>{
  results[server.key]=env.MAINTENANCE===server.key||env.MAINTENANCE==='all'?{status:'maintenance'}:await probe(server)
  const r=results[server.key]
  console.log(server.name,r.status,r.failure??r.version??'',r.ms??'',r.rooms??'',r.players??'')
 }))
 mkdirSync('.monitor',{recursive:true})
 await update({state,results,now:Date.now(),bot:telegram(env),create,save:data=>writeFileSync(file,JSON.stringify(data))})
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 main().catch(e=>{console.error(e.message);process.exitCode=1})
}
