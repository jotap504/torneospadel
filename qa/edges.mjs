import assert from 'node:assert/strict'
import {config,keys,player,isolated,modes,audit} from './support.mjs'
await isolated(async url=>{
 const cookies={}
 let id
 async function request(role,action,args={},status=200){
  const res=await fetch(url+'/api/club',{
   method:action?'POST':'GET',headers:{'content-type':'application/json','x-club':'1',cookie:cookies[role]||''},
   body:action?JSON.stringify({action,id,...args}):undefined
  })
  const data=await res.json()
  if(status!==null)assert.equal(res.status,status,action+' '+JSON.stringify(data.error))
  if(res.headers.has('set-cookie'))cookies[role]=res.headers.get('set-cookie').split(';')[0]
  if(!role)assert.doesNotMatch(JSON.stringify(data),/"(phone|uf|people|gender)":/)
  return status===null?res.status:data.events?.at(-1)
 }
 const admin=(...a)=>request('admin',...a)
 const org=(...a)=>request('organizador',...a)
 const publicCall=(...a)=>request('',...a)
 for(const user of ['admin','organizador']){
  await request(user,'login',{user,password:'incorrecta'},400)
  await request(user,'login',{user,password:keys[user]})
 }
 const cfg=config(1,0,0,1,2,true)
 await publicCall('create',cfg,400)
 await org('create',cfg,400)
 for(const patch of [{capacity:5},{courts:0},{courts:33},{date:'2099-02-31'},{date:'2000-01-01'},{sets:3},{games:5},{...config(2,0,0,2,3,false)}]){
  await admin('create',{...cfg,...patch},400)
 }
 id=(await admin('create',cfg)).id
 await publicCall('close',{},400)
 const p=i=>player(i,'Mixto')
 const register=(ids,code)=>publicCall('register',{people:ids.map(p)},code)
 await register([0],400)
 await register([0,2],400)
 await publicCall('register',{people:[p(0),{...p(1),phone:'x'}]},400)
 await publicCall('register',{people:[p(0),{...p(1),uf:''}]},400)
 assert.equal((await publicCall()).count,0)
 await register([0,1])
 await register([2,1],400)
 assert.equal((await publicCall()).count,2)
 const race=await Promise.all(Array.from({length:10},(_,i)=>register([2*i+2,2*i+3],null)))
 assert.equal(race.filter(x=>x===200).length,1)
 assert.equal(race.filter(x=>x===400).length,9)
 assert.equal((await publicCall()).count,4)
 let event=await org('close')
 await register([24,25],400)
 event=await org('remove',{player:event.people[2].id})
 assert.equal(event.count,2)
 await org('reopen')
 await register([2,3])
 event=await org('close')
 await org('split',{team:event.teams[0].id})
 await org('pair',{ids:[event.people[0].id,event.people[2].id]},400)
 event=await org('pair',{ids:event.people.slice(0,2).map(p=>p.id)})
 const zones=Object.fromEntries(event.teams.map(t=>[t.id,'A']))
 await org('start',{mode:modes[0],zones:{...zones,[event.teams[1].id]:'B'}},400)
 assert.equal((await publicCall()).status,'closed')
 event=await org('start',{mode:modes[0],zones})
 await org('finish',{},400)
 await org('remove',{player:event.people[0].id},400)
 const result={index:0,match:event.matches[0].ids.join(),sets:[[4,0]]}
 await publicCall('score',result,400)
 await org('score',{...result,sets:[[4,2]]},400)
 await org('score',{...result,match:'otro'},400)
 await org('score',result)
 assert.deepEqual((await publicCall()).matches[0].sets,[[4,0]])
 await org('finish')
 await org('score',result,400)
 await org('correct',{},400)
 await admin('correct')
 await org('score',{...result,sets:[[2,5]]})
 await org('finish')
 const final=await publicCall()
 const rows=audit(final,[2],1)
 assert.equal(rows[0][0][0],final.teams[1].name)
 assert.equal(rows[0][0][3],'3')
 console.log('OK permisos, cupos, validaciones, 10 altas simultáneas, bajas, reapertura y corrección con cambio de ganador')
 id=(await admin('create',config(2,0,1,2,4,false))).id
 for(let i=0;i<8;i++)await register([i])
 event=await org('close')
 const start={mode:modes[0],rounds:2,zones:{}}
 await org('start',start,400)
 for(let i=0;i<8;i+=2)event=await org('pair',{ids:event.people.slice(i,i+2).map(p=>p.id)})
 for(const team of event.teams)start.zones[team.id]='A'
 await org('start',{...start,zones:{...start.zones,[event.teams[0].id]:'B'}},400)
 event=await org('start',start)
 const enter=(index,status)=>org('score',{index,match:event.matches[index].ids.join(),sets:[[4,3]]},status)
 await enter(0)
 await org('next',{},400)
 await enter(1)
 await org('finish',{},400)
 event=await org('next')
 await enter(0,400)
 await enter(2)
 await enter(3)
 await org('next',{},400)
 await org('finish')
 audit(await publicCall(),[4],2)
 id=(await admin('create',cfg)).id
 await org('cancel',{},400)
 await admin('cancel')
 await register([0,1],400)
 assert.equal((await publicCall()).status,'cancelled')
 console.log('OK rondas de Escalera, zonas inválidas, edición bloqueada y cancelación')
})
