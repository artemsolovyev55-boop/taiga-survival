import assert from 'node:assert/strict'
import {directory,scope} from './lan-directory.js'
const req=(remoteAddress,host,forwarded)=>({socket:{remoteAddress},headers:{host,'x-forwarded-for':forwarded}})
assert.equal(scope(req('::ffff:192.168.4.3','192.168.4.1:3000'),0),'local')
assert.equal(scope(req('127.0.0.1','localhost:3000'),0),'local')
assert.equal(scope(req('127.0.0.1','external.example'),0),null)
assert.equal(scope(req('10.0.0.1','external.example','203.0.113.1'),0),null)
assert.equal(scope(req('10.0.0.1','external.example','203.0.113.7, 203.0.113.1'),1),'203.0.113.1')
assert.equal(scope(req('10.0.0.1','external.example','203.0.113.7, 10.1.1.1'),1),null)
let time=0
const dir=directory(()=>time),send=(d,g='local')=>dir.dispatch(g,d)
const ad={op:'advertise',nick:'Лиса',code:'432911',mode:'survival',count:1,limit:4}
const {id,owner}=send(ad)
const entry=send({op:'list'}).worlds[0]
assert.deepEqual(entry,{id,nick:ad.nick,code:ad.code,mode:'survival',count:1,limit:4})
assert.equal(send({op:'list'},'other').worlds.length,0)
assert.ok(send({op:'list'},null).error)
assert.ok(send({...ad,id,owner:'wrong'}).error)
assert.ok(send({op:'close',id}).error)
assert.ok(send({...ad,nick:'<b>test'}).error)
const sdp='v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\na=candidate:1'
const {call,ticket}=send({op:'offer',id,sdp})
assert.ok(call&&ticket)
assert.deepEqual(send({...ad,id,owner}).offers,[{call,sdp}])
assert.equal(send({...ad,id,owner}).offers.length,0)
assert.ok(send({op:'answer',id,sdp,call}).error)
assert.ok(send({op:'answer',id,owner,call,sdp}).ok)
assert.ok(send({op:'receive',id,call,ticket:'guess'}).error)
assert.ok(send({op:'receive',id,call,ticket},'other').error)
assert.equal(send({op:'receive',id,call,ticket}).answer,sdp)
assert.ok(send({op:'receive',id,call,ticket}).error)
const listen={op:'listen',id,owner,replies:[]}
const peer='b'.repeat(48),ping={op:'forward',id,peer,d:{op:'ping',code:ad.code}}
assert.ok(send({...listen,owner:''}).error)
assert.ok(send({...ping,d:{op:'create',code:ad.code}}).error)
const first=send(listen),pending=send(ping)
const {requests}=await first
assert.equal(requests.length,1)
assert.equal(requests[0].peer,peer)
const next=send({...listen,replies:[{key:requests[0].key,data:{pong:true}}]})
assert.ok((await pending).data.pong)
send({...ad,id,owner,active:false})
assert.equal(send({op:'list'}).worlds.length,0)
send({...ad,id,owner,count:4})
assert.ok(send({op:'offer',id,sdp}).error)
assert.equal(send({op:'list'}).worlds[0].count,4)
assert.ok(send({op:'close',id,owner}).ok)
assert.deepEqual((await next).requests,[])
assert.equal(send({op:'list'}).worlds.length,0)
const ext=send(ad,'other')
assert.ok(send({...listen,id:ext.id,owner:ext.owner},'other').error)
send(ad)
time+=12001
assert.equal(send({op:'list'}).worlds.length,0)
console.log('Локальные миры · изоляция списков, обмен, пинг через LAN, лимит мест и удаление проверены.')

const shared=send(ad,'invite')
assert.match(shared.pin,/^\d{8}$/)
assert.deepEqual(send({op:'list'},'invite').worlds,[])
const lookup={op:'lookup',pin:shared.pin}
assert.ok(send(lookup).error)
assert.ok(send({...lookup,pin:''},'invite').error)
const info=send(lookup,'invite').worlds[0]
assert.equal(info.nick,ad.nick)
assert.equal(info.owner,undefined)
assert.equal(info.pin,undefined)
assert.ok(send({...ping,id:shared.id},'invite').error)
assert.equal(send({...ad,id:shared.id,owner:shared.owner},'invite').pin,shared.pin)
time+=12001
assert.ok(send(lookup,'invite').error)
console.log('Invite pin stays private, scope and expiration OK')
