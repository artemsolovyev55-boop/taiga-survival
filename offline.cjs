'use strict'
const fs=require('node:fs'),path=require('node:path')
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8')
function offline(){
 const cover=fs.readFileSync(path.join(__dirname,'winter-2026.jpg')).toString('base64')
 return read('index.html').replace(/<script src="([a-z.-]+\.js)"><\/script>/g,(_,name)=>
  '<script>\n'+read(name).replace(/<\/script/gi,'<\\/script')+'\n</script>')
  .replace("cover:'winter-2026.jpg'","cover:'data:image/jpeg;base64,"+cover+"'")
}
if(require.main===module)fs.writeFileSync(process.argv[2]||'taiga-wifi.html',offline())
module.exports=offline
