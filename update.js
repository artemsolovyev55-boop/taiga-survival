'use strict'
// Only the live web client checks for published versions. Never change origins.
;(()=>{
 if(!/^https?:$/.test(location.protocol)||!['/','/index.html'].includes(location.pathname))return
 function parse(value){
  const match=typeof value==='string'&&/^(\d{1,6})\.(\d{1,6})\.(\d{1,6})([a-z]?)$/.exec(value)
  if(match)return [+match[1],+match[2],+match[3],match[4].charCodeAt(0)||0]
 }
 const current=parse(editions[0].version)
 if(!current)return
 function newer(version){
  const next=parse(version)
  if(!next)return false
  const i=next.findIndex((n,i)=>n!==current[i])
  return i>=0&&next[i]>current[i]
 }
 function safe(){
  return !document.hidden&&!active&&!net&&saveOK&&!$('main').hidden&&$('#radio').hidden&&
   !document.querySelector('dialog[open]')&& !document.querySelector('input:focus,textarea:focus')
 }
 let checking=false,nextCheck=0
 async function check(){
  if(checking||!safe()||performance.now()<nextCheck)return
  checking=true
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),12000)
  try{
   const res=await fetch('/news.json',{cache:'no-store',redirect:'error',signal:controller.signal})
   if(!res.ok)return
   const version=(await res.json()).version
   // A player may have entered a room while the request was in flight.
   if(!newer(version)||!safe())return
   const key='taiga-web-reload:'+version
   const last=Number(sessionStorage.getItem(key))
   if(last&&Date.now()-last<300000)return
   if(world)save()
   if(!safe())return
   sessionStorage.setItem(key,String(Date.now()))
   location.reload()
  }catch{
   // Network or storage unavailable. Keep this page playable and try again later.
  }finally{
   clearTimeout(timer)
   nextCheck=performance.now()+(safe()?60000:0)
   checking=false
  }
 }
 setInterval(check,5000)
 document.addEventListener('visibilitychange',check)
 window.addEventListener('online',check)
 window.addEventListener('pageshow',check)
})()
