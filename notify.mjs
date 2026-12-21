// Runs in GitHub Actions only. Neither credentials nor bot requests reach the game.
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {setTimeout as delay} from 'node:timers/promises'
import {isDeepStrictEqual} from 'node:util'
import editions from './news.js'
const patch=editions[0]
const game=patch.game||'https://taiga-survival.serveousercontent.com'
const diaryTitle='Глухой эфир · Дневник разработки\n\n'

export function announcement(){
 return ['Глухой эфир · '+patch.version+' «'+patch.title+'»',...patch.changes.map(line=>'• '+line),'Играть → '+game].join('\n\n')
}

export async function publish(env,request=fetch,wait=delay){
 const {TELEGRAM_BOT_TOKEN:token,TELEGRAM_CHAT_ID:chat,RELEASE_TAG:tag}=env
 if(!token&&!chat)return 'Telegram отключён. Секреты не заданы.'
 if(!token||!chat)throw Error('Нужны оба секрета Telegram.')
 if(tag&&tag!=='v'+patch.version)throw Error('Тег не соответствует выпуску.')
 const news=env.DEV_NEWS?.trim()
 if(env.DEV_NEWS){
  if(env.GITHUB_EVENT_NAME!=='workflow_dispatch'||env.GITHUB_REF!=='refs/heads/main'||tag)
   throw Error('Дневник публикуется только вручную из main.')
  if(news.startsWith('/release-photo'))return editPhoto(request,token,chat,news)
  if(news.startsWith('/dev-photo')){
   const [,jpeg,story]=/^\/dev-photo (\S+)\n([\s\S]+)$/.exec(news)||[]
   if(!story?.trim())throw Error('Нужны фото и текст новости.')
   return postPhoto(request,token,chat,jpeg,diaryTitle+story.trim())
  }
  const text=diaryTitle+news
  if(!news||text.length>4096)throw Error('Проверьте длину новости.')
  return send(request,token,chat,text)
 }
 // Wait for the game server. Only the idempotent GET may be retried.
 let live=false
 for(let i=0;i<8;i++){
  try{
   const r=await request(game+'/news.json',{headers:{'serveo-skip-browser-warning':'true'},signal:AbortSignal.timeout(16000),redirect:'error'})
   if(r.ok&&isDeepStrictEqual(await r.json(),patch)){live=true;break}
  }catch{}
  if(i<7)await wait(10000)
 }
 if(!live)throw Error('Сервер ещё не подтвердил новую версию. Анонс отменён.')
 if(patch.cover==='patch-1.2.2s.jpg')
  return postPhoto(request,token,chat,readFileSync(new URL('./patch-1.2.2s.jpg',import.meta.url)).toString('base64'),announcement())
 return send(request,token,chat,announcement())
}

// Manual dispatch only. A malformed edit must never turn into a new post.
async function editPhoto(request,token,chat,command){
 const [,version,id,jpeg]=/^\/release-photo (\S+) ([1-9]\d{0,9}) ([A-Za-z0-9+/]+={0,2})$/.exec(command)||[]
 if(version!=='v'+patch.version||Number(id)>2147483647)throw Error('Проверьте версию и номер сообщения.')
 return postPhoto(request,token,chat,jpeg,announcement(),id)
}

async function postPhoto(request,token,chat,jpeg,caption,id){
 if(caption.length>1024)throw Error('Анонс не помещается в подпись к фото.')
 const file=Buffer.from(jpeg,'base64')
 if(file.toString('base64')!==jpeg||file[0]!==255||file[1]!==216||file.at(-2)!==255||file.at(-1)!==217)
  throw Error('Нужен JPEG в формате base64.')
 const body=new FormData()
 body.set('chat_id',chat)
 if(id){
  body.set('message_id',id)
  body.set('media',JSON.stringify({type:'photo',media:'attach://cover',caption}))
 }else body.set('caption',caption)
 body.set(id?'cover':'photo',new Blob([file],{type:'image/jpeg'}),'cover.jpg')
 let data
 try{
  const res=await request('https://api.telegram.org/bot'+token+(id?'/editMessageMedia':'/sendPhoto'),{
   method:'POST',body,redirect:'error',signal:AbortSignal.timeout(30000)
  })
  data=await res.json()
 }catch{throw Error(id?'Не удалось подтвердить редактирование в Telegram.':'Проверьте канал перед повторной отправкой фото.')}
 if(!data.ok){
  if(!id)throw Error('Telegram отклонил публикацию фото.')
  if(data.description?.includes('message is not modified'))throw Error('Telegram сообщает, что пост уже совпадает.')
  if(data.error_code===403)throw Error('Telegram запретил редактирование. Проверьте права бота.')
  throw Error('Telegram отклонил изменение фото.')
 }
 const post=data.result
 if(!Number.isSafeInteger(post?.message_id)||(id&&post.message_id!==Number(id))||!post.photo?.length||post.caption!==caption)
  throw Error('Telegram не подтвердил номер, фото и подпись.')
 if(!id)return 'Новость с фото опубликована. Сообщение № '+post.message_id
 return 'Фото добавлено. Текст сохранён. Сообщение № '+id
}

async function send(request,token,chat,text){
 try{
  const result=await request('https://api.telegram.org/bot'+token+'/sendMessage',{
   method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(15000),
   body:JSON.stringify({chat_id:chat,text,link_preview_options:{is_disabled:true}})
  })
  if(result.ok){
   const data=await result.json()
   if(data.ok===true){
    const id=data.result?.message_id
    return 'Анонс опубликован.'+(Number.isSafeInteger(id)?' Сообщение № '+id:'')
   }
  }
 }catch{}
 // Never print the URL, token or Telegram response.
 throw Error('Нет подтверждения от Telegram. Проверьте группу до повторной отправки.')
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  // Read the dispatch input from the event so the post is not echoed in step logs.
  const env=process.env
  const news=env.GITHUB_EVENT_NAME==='workflow_dispatch'
   ?JSON.parse(readFileSync(env.GITHUB_EVENT_PATH,'utf8')).inputs?.dev_news:''
  console.log(await publish({...env,DEV_NEWS:news}))
 }
 catch(err){console.error(err.message);process.exitCode=1}
}
