import assert from 'node:assert/strict'
import {config,example,keys,player,modes,audit,isolated} from './support.mjs'
import {ladder} from '../rules.mjs'
const plans=[
 [[[2],1],[[5],5],[[4,3],3],[[3,3,3],3],[[6,6],5]],
 [[[3],3],[[4],2],[[4,4],2],[[6,4],3],[[4,4,4,4],2]],
 [[[2],4],[[4],3],[[6],5],[[4,4],3],[[8,4,4],4]]
]
await isolated(async(url,reset)=>{
 const sessions={}
 async function call(role,b,fail=false){
  const res=await fetch(url+'/api/club',{method:b?'POST':'GET',headers:{cookie:sessions[role]||'','content-type':'application/json','x-club':'1'},body:JSON.stringify(b)})
  const data=await res.json()
  if(res.headers.has('set-cookie'))sessions[role]=res.headers.get('set-cookie').split(';')[0]
  if(fail){assert.equal(res.status,400,b.action);return data.error}
  assert.equal(res.status,200,b?.action+' '+data.error)
  if(!role)assert.doesNotMatch(JSON.stringify(data),/"(phone|uf|people|gender)":/)
  return data.events[0]
 }
 for(const user of ['admin','organizador'])await call(user,{action:'login',user,password:keys[user]})
 let id
 const org=(action,extra={},fail=false)=>call('organizador',{id,action,...extra},fail)
 const admin=(action,extra={},fail=false)=>call('admin',{id,action,...extra},fail)
 const sign=(people,fail=false)=>call('',{action:'register',id,people},fail)
 async function run(t,m,c,f,variant){
  reset()
  const [groups,rounds]=plans[t===2?2:m][variant]
  const count=groups.reduce((a,b)=>a+b)
  const courts=[1,2,3,4,6][(variant+f+c)%5]
  const required=(variant+f+c)%3===0
  const cfg=config(t,c,f,courts,count,required)
  id=(await admin('create',cfg)).id
  const people=Array.from({length:cfg.capacity},(_,i)=>player(i,cfg.category))
  const solos=required?0:(variant%2?people.length:4)
  for(let i=0;i<people.length;){
   const n=i<solos?1:2
   const publicEvent=await sign(people.slice(i,i+n))
   assert.equal(publicEvent.count,i+n)
   i+=n
  }
  let event=await org('close')
  for(let i=0;i<solos;i+=2){
   event=await org('pair',{ids:event.people.slice(i,i+2).map(p=>p.id)})
  }
  assert.equal(event.teams.length,count)
  const zoneNames=groups.flatMap((n,i)=>Array(n).fill(String.fromCharCode(65+i)))
  const zones=Object.fromEntries(event.teams.map((t,i)=>[t.id,zoneNames[i]]))
  event=await org('start',{mode:modes[m],rounds,zones})
  assert.equal(event.status,'live')
  let played=0
  for(;;){
   while(played<event.matches.length){
    const input={index:played,match:event.matches[played].ids.join(),sets:example(cfg,played)}
    event=await org('score',input)
    assert.deepEqual(event.matches[played].sets,input.sets)
    played++
   }
   if(t!==2||event.matches.at(-1).r>=rounds)break
   const before=event
   event=await org('next')
   for(const z of new Set(zoneNames)){
    const rank=ladder(before,z).map(r=>r.id)
    const gender=id=>event.people.find(p=>p.id===id).gender
    const split=g=>rank.filter(id=>gender(id)===g)
    event.matches.slice(played).filter(x=>x.zone===z).forEach((match,j)=>{
     const ids=match.ids.flatMap(id=>event.teams.find(t=>t.id===id).ids)
     const expected=c===0?['Hombre','Mujer'].flatMap(g=>split(g).slice(j*2,j*2+2)):rank.slice(j*4,j*4+4)
     assert.deepEqual(new Set(ids),new Set(expected))
    })
   }
  }
  await org('finish')
  const final=await call('')
  assert.deepEqual(final.matches,event.matches)
  audit(final,groups,rounds)
  return played
 }
 let total=0,n=0
 for(const [t,m] of [[0,0],[0,1],[1,0],[1,1],[2,0]]){
  if(process.argv[2] && process.argv[2]!==String(t)+m)continue
  let matches=0
  for(let c=0;c<3;c++)for(let f=0;f<5;f++)for(let v=0;v<5;v++){
   try{matches+=await run(t,m,c,f,v);n++}catch(err){console.error({t,m,c,f,v});throw err}
  }
  console.log({t,m,matches,n})
  total+=matches
 }
 console.log('Matriz OK',n,'eventos',total,'partidos')
})
