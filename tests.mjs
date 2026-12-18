import test from 'node:test'
import assert from 'node:assert/strict'
import {change,view,demo} from './events.mjs'
import {types,modes,score,schedule,fixture,ladder,standings} from './rules.mjs'
const settings={action:'create',title:'Copa',type:types[2],category:'Mixto',date:'2099-01-01',time:'19:00',sets:1,games:4,mini:true,capacity:8,courts:1,cost:0,conditions:'',prize:''}
const people=demo()[0].people.slice(0,8)
test('Roles, privacidad, cupos, mixto, individuales y dos rondas de escalera',()=>{
 const db=[]
 assert.throws(()=>change(db,'organizador',settings))
 change(db,'admin',settings)
 const e=db[0],id=e.id
 const act=(action,b={},role='organizador')=>change(db,role,{id,action,...b})
 const register=ps=>act('register',{people:ps},'')
 assert.throws(()=>change(structuredClone(db),'',{id,action:'register',people:[people[0],people[2]]}))
 for(const p of people)register([p])
 assert.throws(()=>register([people[0]]))
 assert.throws(()=>act('close',{},''))
 act('close')
 assert.throws(()=>act('pair',{ids:e.people.filter(p=>p.gender==='Hombre').slice(0,2).map(p=>p.id)}))
 for(let i=0;i<8;i+=2)act('pair',{ids:e.people.slice(i,i+2).map(p=>p.id)})
 const zones=Object.fromEntries(e.teams.map(t=>[t.id,'A']))
 act('start',{mode:modes[0],rounds:2,zones})
 const play=()=>e.matches.forEach((m,index)=>{if(!m.sets)act('score',{index,match:m.ids.join(),sets:[[5,4]]})})
 play()
 act('next')
 assert.equal(e.matches.length,4)
 assert.equal(schedule(e).at(-1).slot,4)
 const winners=e.matches.slice(0,2).flatMap(m=>e.teams.find(t=>t.id===m.ids[0]).ids)
 const promoted=e.matches[2].ids.flatMap(id=>e.teams.find(t=>t.id===id).ids)
 assert.deepEqual(new Set(promoted),new Set(winners))
 for(const t of e.teams){
  assert.equal(new Set(t.ids.map(id=>e.people.find(p=>p.id===id).gender)).size,2)
 }
 play()
 act('finish')
 assert.equal(e.status,'done')
 const pub=view(db,'')[0]
 assert.equal(pub.people,undefined)
 assert.doesNotMatch(JSON.stringify(pub),/phone|"uf"/)
 assert.equal(ladder(pub,'A')[0].pts,6)
})
test('Pareja obligatoria y duplicados',()=>{
 const db=[]
 change(db,'admin',{...settings,required:true})
 const register=ps=>change(db,'',{id:db[0].id,action:'register',people:ps})
 assert.throws(()=>register([people[0]]))
 register(people.slice(0,2))
 assert.throws(()=>register(people.slice(0,2)))
})
test('Todos contra todos sin cruces repetidos ni partidos simultáneos',()=>{
 for(let n=2;n<=16;n++){
  const teams=Array.from({length:n},(_,i)=>({zone:'A',id:String(i)}))
  const ms=fixture(teams,modes[0])
  assert.equal(new Set(ms.map(m=>m.ids.sort().join())).size,n*(n-1)/2)
  for(const m of ms){
   const ids=ms.filter(x=>x.r===m.r).flatMap(x=>x.ids)
   assert.equal(ids.length,new Set(ids).size)
  }
 }
})
test('Por puntos, zonas y mini tiebreak',()=>{
 const e=demo()[3]
 e.mode=modes[1]
 e.matches=fixture(e.teams,e.mode,2)
 assert.equal(e.matches.length,4)
 e.matches[0].sets=[[5,4]]
 assert.equal(standings(e,'A')[0].pts,3)
 assert.equal(standings(e,'A')[1].pts,2)
 e.teams[0].zone='B'
 assert.throws(()=>fixture(e.teams,modes[0]))
 e.teams[1].zone='B'
 assert.equal(fixture(e.teams,modes[0]).length,2)
})
test('Marcadores posibles y sets al mejor de tres',()=>{
 assert.throws(()=>score(settings,[[4,2]]))
 assert.equal(score(settings,[[1,4]]),1)
 assert.equal(score({...settings,mini:false,games:5},[[5,4]]),0)
 const full={mini:false,games:6,sets:3}
 assert.equal(score(full,[[6,2],[6,7],[5,7]]),1)
 assert.throws(()=>score(full,[[6,4],[6,3],[7,5]]))
 assert.throws(()=>score(full,[[6,5],[6,4]]))
})
