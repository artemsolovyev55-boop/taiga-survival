// Test the two-player room flow directly against the included game server.
import assert from 'node:assert/strict'
import server from './server.js'
const {handle,rooms,step}=server
const call=(op,params={})=>handle({op,...params})
assert.ok(call('create',{nick:' '}).error)
const host=call('create',{nick:'Лиса',mode:'survival'})
const code=host.code
const sync=(user,options={})=>call('sync',{code,token:user.token,...options})
assert.equal(host.state,'play')
assert.equal(host.mode,'survival')
assert.equal(host.players.length,1)
sync(host,{x:-1})
step(rooms.get(code),1/30,Date.now())
assert.ok(sync(host).players[0].x<600)
for(const nick of [undefined,' ', 'лиса'])assert.ok(call('join',{code,nick}).error)
const friend=call('join',{code,nick:'Волк'})
assert.equal(host.seed,friend.seed)
assert.deepEqual(sync(host).players.map(o=>o.nick),['Лиса','Волк'])
assert.equal(sync(friend).state,'play')
for(const user of [host,friend])assert.ok(call('leave',{code,token:user.token}).left)
assert.equal(rooms.size,0)
console.log('Проверка пройдена. Мир создан, второй игрок вошёл, комната закрыта.')
