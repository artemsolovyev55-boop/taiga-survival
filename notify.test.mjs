import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {announcement,publish} from './notify.mjs'
import editions from './news.js'
const patch=editions[0]
// npm requires a hyphen before a letter suffix. The game displays the suffix without it.
assert.equal(patch.version.replace(/(\d)([a-z])$/,'$1-$2'),JSON.parse(readFileSync(new URL('./package.json',import.meta.url))).version)
assert.ok(announcement().length<4096)
const env={TELEGRAM_BOT_TOKEN:'test-only',TELEGRAM_CHAT_ID:'-42',RELEASE_TAG:'v'+patch.version}
const noop=async()=>{}
const calls=[]
const fake=async(url,params)=>{
 calls.push({url,params})
 return {ok:true,json:async()=>params.method?{ok:true}:patch}
}
await publish({},fake,noop)
await assert.rejects(publish({...env,RELEASE_TAG:'v0'},fake,noop),/Тег/)
assert.equal(calls.length,0)
await assert.rejects(publish(env,async(url,params)=>{
 assert.equal(params.method,undefined)
 return {ok:true,json:async()=>editions[1]}
},noop),/Сервер/)
await publish(env,async(url,params)=>{
 const result=await fake(url,params)
 if(!params.method)return result
 return {ok:true,json:async()=>({ok:true,result:{message_id:1,photo:[{}],caption:announcement()}})}
},noop)
assert.equal(calls.length,2)
assert.equal(calls[1].params.method,'POST')
assert.ok(calls[0].url.endsWith('/news.json'))
if(patch.cover==='patch-1.2.2s.jpg'){
assert.ok(calls[1].url.endsWith('/sendPhoto'))
assert.equal(calls[1].params.body.get('caption'),announcement())
assert.equal(calls[1].params.body.get('chat_id'),'-42')
}else{
 assert.equal(JSON.parse(calls[1].params.body).text,announcement())
}
let sent=0
await assert.rejects(publish(env,async(url,params)=>{
 if(params.method){sent++;throw Error(url)}
 return fake(url,params)
},noop),/^Error: (Проверьте канал|Нет подтверждения от Telegram)/)
assert.equal(sent,1)
const manual={...env,RELEASE_TAG:'',GITHUB_EVENT_NAME:'workflow_dispatch',GITHUB_REF:'refs/heads/main',DEV_NEWS:'Тестируем Ренегатов.'}
calls.length=0
for(const invalid of [{RELEASE_TAG:env.RELEASE_TAG},{GITHUB_EVENT_NAME:'release'},{GITHUB_REF:'refs/heads/dev'},{DEV_NEWS:'  '},{DEV_NEWS:'a'.repeat(4096)}]){
 await assert.rejects(publish({...manual,...invalid},fake,noop))
}
assert.equal(calls.length,0)
const receipt=await publish(manual,async(url,params)=>{
 await fake(url,params)
 return {ok:true,json:async()=>({ok:true,result:{message_id:123}})}
},noop)
assert.equal(calls.length,1)
assert.equal(calls[0].params.method,'POST')
assert.equal(JSON.parse(calls[0].params.body).text,'Глухой эфир · Дневник разработки\n\nТестируем Ренегатов.')
assert.match(receipt,/№ 123/)
const photo={...manual,DEV_NEWS:'/dev-photo /9j/2Q==\nАнгар'}
calls.length=0
for(const bad of ['/dev-photo','/dev-photo abc\nАнгар',photo.DEV_NEWS+'x'.repeat(1024)]){
 await assert.rejects(publish({...photo,DEV_NEWS:bad},fake))
}
assert.equal(calls.length,0)
const caption='Глухой эфир · Дневник разработки\n\nАнгар'
const posted=await publish(photo,async(url,params)=>{
 await fake(url,params)
 return {json:async()=>({ok:true,result:{message_id:123,caption,photo:[{}]}})}
})
assert.match(posted,/№ 123/)
assert.equal(calls.length,1)
assert.ok(calls[0].url.endsWith('/sendPhoto'))
const upload=calls[0].params.body
assert.equal(upload.get('photo').type,'image/jpeg')
assert.equal(upload.get('caption'),caption)
assert.equal(upload.get('chat_id'),env.TELEGRAM_CHAT_ID)
assert.equal(upload.has('message_id'),false)
const edit={...manual,DEV_NEWS:'/release-photo v'+patch.version+' 7 /9j/2Q=='}
calls.length=0
for(const bad of ['',' v0 7 /9j/2Q==',' v'+patch.version+' 0 /9j/2Q==',' v'+patch.version+' 7 YWJj']){
 await assert.rejects(publish({...edit,DEV_NEWS:'/release-photo'+bad},fake))
}
assert.equal(calls.length,0)
const updated=await publish(edit,async(url,params)=>{
 await fake(url,params)
 return {ok:true,json:async()=>({ok:true,result:{message_id:7,caption:announcement(),photo:[{}]}})}
})
assert.match(updated,/№ 7/)
assert.equal(calls.length,1)
assert.ok(calls[0].url.endsWith('/editMessageMedia'))
const form=calls[0].params.body
assert.equal(form.get('message_id'),'7')
assert.equal(form.get('chat_id'),env.TELEGRAM_CHAT_ID)
assert.equal(form.get('cover').type,'image/jpeg')
assert.deepEqual(JSON.parse(form.get('media')),{type:'photo',media:'attach://cover',caption:announcement()})
await assert.rejects(publish(edit,fake),/не подтвердил/)
await assert.rejects(publish(edit,async url=>{throw Error(url)}),/^Error: Не удалось подтвердить редактирование в Telegram\.$/)
console.log('Готовность сервера и анонс проверены с имитацией API. Сообщения не отправлялись.')
