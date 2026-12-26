import test from 'node:test'
import assert from 'node:assert/strict'
import {change,view,demo} from './events.mjs'
import {types,modes,score,schedule,fixture,ladder,standings} from './rules.mjs'
import {currentTeams,partnerOf,playerEditKey,tableKey,proposeZones,proposePairs,matchDate,initialMatches,programMatches} from './rules.mjs'
const settings={action:'create',title:'Copa',type:types[2],category:'Mixto',date:'2099-01-01',time:'19:00',sets:1,games:4,mini:true,capacity:8,courts:1,cost:0,conditions:'',prize:''}
const people=demo()[0].people.slice(0,8).map((p,i)=>({...p,level:4+i%4}))
test('Editar un inscripto mantiene el ID, controla permisos, duplicados y parejas mixtas',()=>{
 const db=[]
 change(db,'admin',{...settings,levels:[4,5,6,7],showRoster:true})
 const e=db[0],id=e.id
 for(const ps of [people.slice(0,2),people.slice(2,4),[people[4]],[people[5]]]){
  change(db,'',{action:'register',id,people:ps})
 }
 const [a,b,c,d,x,y]=e.people
 const edit={action:'editPlayer',id,editKey:playerEditKey(e),player:a.id,details:{...a,name:'Ana Vera',level:7},partner:d.id}
 const initial=structuredClone(e)
 assert.throws(()=>change(db,'',edit))
 assert.throws(()=>change(db,'admin',{...edit,partner:c.id}))
 assert.throws(()=>change(db,'admin',{...edit,details:{...a,level:9}}))
 assert.throws(()=>change(db,'admin',{...edit,details:{...a,phone:b.phone}}))
 assert.deepEqual(e,initial)
 change(db,'organizador',edit)
 assert.equal(e.people[0].name,'Ana Vera')
 assert.equal(e.people[0].level,7)
 assert.equal(partnerOf(e.teams,b.id),c.id)
 assert.equal(partnerOf(e.teams,a.id),d.id)
 assert.throws(()=>change(db,'admin',edit))
 change(db,'admin',{...edit,editKey:playerEditKey(e),partner:y.id})
 assert.equal(partnerOf(e.teams,d.id),'')
 change(db,'admin',{...edit,editKey:playerEditKey(e),player:x.id,details:x,partner:d.id})
 assert.equal(e.teams.length,3)
 change(db,'admin',{...edit,editKey:playerEditKey(e),partner:''})
 assert.equal(e.teams.length,2)
 assert.deepEqual(e.people.map(p=>p.id),initial.people.map(p=>p.id))
 assert.deepEqual(view(db,'')[0].roster.singles,[a.name,y.name])
})
test('Cambios en juego mantienen los autores de los resultados y los puntos',()=>{
 const db=demo(),e=db[3],id=e.id
 const played=e.matches[0],prior=view(db,'')[3]
 const oldNames=played.ids.map(id=>prior.teams.find(t=>t.id===id).name)
 const points=standings(e,'A').map(t=>[t.id,t.pts,t.pj])
 const player=e.people[0],partner=e.people[3].id
 const edit={action:'editPlayer',id,player:player.id,details:{...player,level:5},partner,editKey:playerEditKey(e)}
 assert.throws(()=>change(db,'admin',{...edit,partner:''}))
 change(db,'admin',edit)
 assert.deepEqual(view(db,'')[3].matches[0].playedNames,oldNames)
 assert.deepEqual(standings(e,'A').map(t=>[t.id,t.pts,t.pj]),points)
 assert.equal(partnerOf(e.teams,player.id),partner)
 const index=e.matches.findIndex(m=>m.revision)
 const input={action:'score',id,index,match:e.matches[index].ids.join(),sets:[[4,1]]}
 assert.throws(()=>change(db,'organizador',input))
 change(db,'organizador',{...input,revision:1})
 assert.deepEqual(e.matches[index].sets,[[4,1]])
})
test('Escalera limita los cambios a las parejas pendientes de la ronda actual',()=>{
 const db=[]
 change(db,'admin',settings)
 const e=db[0],id=e.id
 for(let i=0;i<8;i+=2)change(db,'',{action:'register',id,people:people.slice(i,i+2)})
 const act=(action,args={})=>change(db,'organizador',{action,id,...args})
 act('close')
 act('start',{zones:Object.fromEntries(e.teams.map(t=>[t.id,'A'])),mode:modes[0],rounds:2})
 const play=index=>act('score',{index,match:e.matches[index].ids.join(),sets:[[4,0]]})
 play(0)
 const who=e.people[0]
 assert.throws(()=>act('editPlayer',{player:who.id,details:who,partner:e.people[7].id,editKey:playerEditKey(e)}))
 play(1)
 const first=structuredClone(e.teams)
 act('next')
 const current=currentTeams(e)
 const partner=current[1].ids.find(i=>e.people.find(p=>p.id===i).gender!==who.gender)
 act('editPlayer',{player:who.id,details:who,partner,editKey:playerEditKey(e)})
 assert.deepEqual(e.teams.slice(0,4),first)
 assert.equal(partnerOf(currentTeams(e),who.id),partner)
})
test('Reprogramar y cambiar precio y cupo preserva altas, parejas, cierre y resultados',()=>{
 const db=demo(),e=db[0],id=e.id
 const before=structuredClone(e)
 const edit={action:'edit',id,version:0,title:e.title,conditions:e.conditions,prize:e.prize,courts:e.courts,showRoster:false,
  date:'2099-12-30',time:'09:30',capacity:12,cost:0}
 for(const patch of [{capacity:10},{capacity:13},{capacity:130},{date:'2099-04-31'},{time:'24:00'},{cost:-1},{cost:1.25},{date:'2020-01-01'}]){
  assert.throws(()=>change(db,'admin',{...edit,...patch}))
  assert.deepEqual(e,before)
 }
 change(db,'organizador',{action:'close',id})
 change(db,'admin',edit)
 assert.equal(e.status,'closed')
 assert.deepEqual([e.date,e.time,e.capacity,e.cost],['2099-12-30','09:30',12,0])
 assert.deepEqual(e.people,before.people)
 assert.deepEqual(e.teams,before.teams)
 change(db,'admin',{...edit,version:1,capacity:20,cost:7000})
 assert.equal(e.status,'closed')
 change(db,'organizador',{action:'reopen',id})
 const extra=people.slice(0,2).map((p,i)=>({...p,name:'Nuevo '+i,phone:'112345678'+i}))
 assert.throws(()=>change(db,'',{action:'register',id,version:1,people:extra}),/cambió/)
 change(db,'',{action:'register',id,version:2,people:extra})
 assert.equal(e.people.length,14)
 assert.deepEqual(e.teams.slice(0,6),before.teams)
 const live=db[3],matches=structuredClone(live.matches)
 change(db,'admin',{...edit,id:live.id,courts:live.courts})
 assert.deepEqual(live.matches,matches)
})
test('Cupo de mixtos con jugadores sin pareja y múltiplos de Escalera',()=>{
 for(const type of [types[0],types[2]]){
  const db=[]
  change(db,'admin',{...settings,type})
  const id=db[0].id
  for(const p of [people[0],people[2],people[4]])change(db,'',{action:'register',id,people:[p]})
  const edit={...settings,type,action:'edit',id,version:0,showRoster:false}
  assert.throws(()=>change(db,'admin',{...edit,capacity:4}),/mínimo/)
  if(type===types[2])assert.throws(()=>change(db,'admin',{...edit,capacity:6}),/múltiplo/)
  else change(db,'admin',{...edit,capacity:6})
  assert.equal(db[0].people.length,3)
 }
})
test('Lista privada por defecto, alta por categoría y visibilidad exclusiva de administración',()=>{
 const db=[]
 assert.throws(()=>change(db,'admin',{...settings,levels:[]}))
 assert.throws(()=>change(db,'admin',{...settings,levels:[3,8]}))
 change(db,'admin',{...settings,levels:[4,5,6]})
 const e=db[0],id=e.id
 const register=ps=>change(db,'',{action:'register',id,people:ps})
 assert.throws(()=>register([{...people[0],level:undefined}]))
 assert.throws(()=>register([people[3]]))
 register(people.slice(0,2))
 register([people[2]])
 const read=()=>view(db,'')[0]
 assert.equal(read().roster,undefined)
 assert.ok(!JSON.stringify(read()).includes(people[0].name))
 const edit={action:'edit',version:0,id,title:'Copa de verano',conditions:'Nuevas condiciones',prize:'Trofeo',courts:3,levels:[4,5,6],showRoster:true}
 for(const role of ['','organizador'])assert.throws(()=>change(db,role,edit))
 assert.throws(()=>change(db,'admin',{...edit,levels:[4,5]}))
 assert.throws(()=>change(db,'admin',{...edit,courts:0}))
 change(db,'admin',edit)
 assert.deepEqual(read().roster,{pairs:[[people[0].name,people[1].name]],singles:[people[2].name]})
 assert.doesNotMatch(JSON.stringify(read()),/"(phone|uf|people|gender|level)":/)
 assert.equal(read().courts,3)
 assert.throws(()=>change(db,'admin',edit))
 change(db,'admin',{...edit,version:1,showRoster:false})
 assert.equal(read().roster,undefined)
 assert.equal(read().count,3)
})
test('Cambio de canchas conserva turnos jugados y reprograma solo los pendientes',()=>{
 const db=demo(),e=db[3]
 const edit={action:'edit',version:0,id:e.id,title:e.title,conditions:'Nuevo horario',prize:'',courts:1,levels:[4,5,6,7],showRoster:true}
 const original=schedule(e)
 change(db,'admin',edit)
 const updated=schedule(e)
 assert.deepEqual(updated[0].sets,original[0].sets)
 assert.equal(updated[0].slot,original[0].slot)
 assert.equal(updated[0].court,original[0].court)
 assert.equal(new Set(updated.map(m=>m.slot)).size,updated.length)
 assert.ok(updated.every(m=>m.court===1))
 assert.deepEqual(updated.map(m=>m.ids),original.map(m=>m.ids))
})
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
test('Tabla de inscripciones del staff antes de publicar, con guardado completo o sin cambios',()=>{
 const db=[]
 change(db,'admin',settings)
 const e=db[0],id=e.id
 const save=(groups,role='organizador')=>change(db,role,{id,action:'staffRegister',version:0,groups})
 const groups=[[people[0]],[people[1]],people.slice(2,4)]
 assert.throws(()=>save(groups,''))
 assert.throws(()=>save([...groups,[people[0]]]))
 assert.throws(()=>save([[people[0],people[2]]]))
 assert.equal(e.people.length,0)
 assert.equal(e.teams.length,0)
 change(db,'organizador',{id,action:'close'})
 save(groups)
 assert.equal(e.status,'closed')
 assert.equal(e.people.length,4)
 assert.equal(e.teams.length,1)
 assert.throws(()=>save([[people[4]],[people[5]],[people[6]],[people[7]],[people[0]]]),/cupo/)
 assert.equal(e.people.length,4)
 e.status='live'
 assert.throws(()=>save([[people[4]]]))
 const required=[]
 change(required,'admin',{...settings,required:true})
 assert.throws(()=>change(required,'organizador',{action:'staffRegister',id:required[0].id,version:0,groups:[[people[0]]]}))
})

test('Tabla conjunta conserva identidades, valida la carga completa y bloquea cambios desactualizados',()=>{
 const db=[]
 change(db,'admin',settings)
 const e=db[0],id=e.id
 change(db,'organizador',{id,action:'staffRegister',version:0,groups:[[people[0]], [people[1]],people.slice(2,4)]})
 const ids=e.people.map(p=>p.id)
 const body={action:'saveTable',id,key:tableKey(view(db,'organizador')[0]),edits:[[0,{...people[0],level:6}]],groups:[[people[4]]],swaps:[[0,1],[0,3],[4,3]]}
 const initial=structuredClone(e)
 assert.throws(()=>change(db,'',body))
 assert.throws(()=>change(db,'organizador',{...body,swaps:[[0,1],[0,2]]}))
 assert.deepEqual(e,initial)
 change(db,'organizador',body)
 assert.deepEqual(e.people.slice(0,4).map(p=>p.id),ids)
 assert.equal(e.people[0].level,6)
 assert.equal(partnerOf(e.teams,ids[1]),ids[2])
 assert.equal(partnerOf(e.teams,ids[3]),e.people[4].id)
 assert.equal(partnerOf(e.teams,ids[0]),'')
 assert.throws(()=>change(db,'admin',body),/lista cambió/)
})
test('Tabla en juego conserva marcadores y jugadores de partidos ya disputados',()=>{
 const db=demo(),e=db[3]
 const prior=view(db,'')[3],names=prior.matches[0].ids.map(id=>prior.teams.find(t=>t.id===id).name)
 const body={id:e.id,action:'saveTable',key:tableKey(e),edits:[[0,{...e.people[0],level:5}]],groups:[],swaps:[[0,3]]}
 assert.throws(()=>change(db,'admin',{...body,groups:[[people[2]]]}))
 change(db,'organizador',body)
 assert.deepEqual(view(db,'')[3].matches[0].playedNames,names)
 assert.deepEqual(e.matches[0].sets,[[4,1]])
 assert.equal(partnerOf(e.teams,e.people[0].id),e.people[3].id)
})

test('Las zonas se guardan por pareja, incluso para altas nuevas, y se bloquean al publicar',()=>{
 const db=[]
 change(db,'admin',settings)
 const e=db[0],id=e.id
 change(db,'organizador',{id,action:'staffRegister',version:0,groups:[people.slice(0,2),[people[2]],[people[3]]]})
 const save={action:'saveTable',id,key:tableKey(e),edits:[],groups:[people.slice(4,6),people.slice(6,8)],swaps:[[2,3]],
  zones:[[2,3,'roja'],[4,5,'verde'],[0,1,' verde '],[6,7,'roja']]}
 const before=structuredClone(e)
 for(const invalid of [[0,2,'X'],[5,4,'X'],[2,3,'x'.repeat(25)]]){
  assert.throws(()=>change(db,'organizador',{...save,zones:[invalid,...save.zones.slice(1)]}))
  assert.deepEqual(e,before)
 }
 change(db,'organizador',save)
 assert.deepEqual(e.teams.map(t=>t.zone),['VERDE','VERDE','ROJA','ROJA'])
 change(db,'organizador',{id,action:'close'})
 change(db,'organizador',{id,action:'start',mode:modes[0],rounds:2,zones:Object.fromEntries(e.teams.map(t=>[t.id,t.zone]))})
 assert.deepEqual(e.matches.map(m=>m.zone),['VERDE','ROJA'])
 assert.throws(()=>change(db,'admin',{...save,key:tableKey(e),groups:[],swaps:[]}),/publicadas/)
})

test('Las parejas nuevas y las zonas borradas quedan pendientes hasta asignarlas',()=>{
 const db=[]
 change(db,'admin',settings)
 const e=db[0],id=e.id
 change(db,'',{id,action:'register',people:people.slice(0,2)})
 change(db,'organizador',{id,action:'staffRegister',version:0,groups:[people.slice(2,4)]})
 assert.deepEqual(e.teams.map(t=>t.zone),['',''])
 const save=zone=>change(db,'organizador',{id,action:'saveTable',key:tableKey(e),edits:[],swaps:[],groups:[],zones:[[0,1,'A'],[2,3,zone]]})
 save('B')
 save('  ')
 assert.deepEqual(e.teams.map(t=>t.zone),['A',''])
 change(db,'organizador',{id,action:'close'})
 assert.throws(()=>change(db,'organizador',{id,action:'start',mode:modes[0],rounds:2,zones:Object.fromEntries(e.teams.map(t=>[t.id,t.zone]))}),/Falta una zona/)
})

test('Zonas por categoría conservan parejas, agrupan niveles y evitan zonas de una pareja',()=>{
 const players=Array.from({length:128},(_,id)=>({id,level:5,name:'Jugador '+id}))
 const teams=Array.from({length:64},(_,id)=>({id,ids:[id*2,id*2+1]}))
 const plan=(n,size,esc=false)=>proposeZones(teams.slice(0,n),players,size,esc)
 assert.deepEqual(plan(9,4).map(g=>g.entries.length),[3,3,3])
 for(let n=2;n<=64;n++)for(const size of [2,3,4,5,6,8,16,64])for(const esc of [true,false]){
  if(esc&&(n%2||size%2)||size===2&&n%2){
   assert.throws(()=>plan(n,size,esc))
   continue
  }
  const zones=plan(n,size,esc)
  assert.equal(zones.length,Math.ceil(n/size))
  assert.equal(new Set(zones.map(z=>z.zone)).size,zones.length)
  assert.ok(zones.every(z=>z.entries.length>=2&&z.entries.length<=size&&(!esc||z.entries.length%2===0)))
  assert.deepEqual(zones.flatMap(z=>z.entries.map(x=>x.team)),teams.slice(0,n))
 }
 players[4].level=4
 players[5].level=7
 players[8].level=4
 assert.deepEqual(plan(6,4).map(g=>g.entries.map(x=>x.team.id)),[[4,2],[0,1,3,5]])
 players[4].level=undefined
 assert.throws(()=>plan(6,4),/categoría/)
 for(const size of [0,1,3.5,65])assert.throws(()=>plan(6,size))
})

test('Parejas por categoría priorizan coincidencias exactas y respetan parejas, niveles y género',()=>{
 const ps=[4,5,5,5,4,6,7,undefined,5,5].map((level,id)=>({id,level,gender:id%2?'Mujer':'Hombre'}))
 const teams=[{id:'prev',ids:[8,9],zone:'B'}]
 const ids=pairs=>pairs.map(pair=>pair.map(p=>p.id))
 const exact=proposePairs(teams,ps,true)
 assert.deepEqual(ids(exact.pairs),[[1,2]])
 assert.deepEqual(exact.pending.map(p=>p.id),[0,3,4,5,6,7])
 const adjacent=proposePairs(teams,ps,true,true)
 assert.deepEqual(ids(adjacent.pairs),[[1,2],[0,3],[5,6]])
 assert.deepEqual(adjacent.pending.map(p=>p.id),[4,7])
 for(const gender of ['Mujer','Hombre']){
  const result=proposePairs(teams,ps.map(p=>({...p,gender})),false,true)
  assert.deepEqual(ids(result.pairs),[[0,4],[1,2],[3,5]])
  assert.deepEqual(result.pending.map(p=>p.id),[6,7])
 }
 assert.deepEqual(proposePairs([], [ps[0],ps[5]],true,true).pairs,[])
})
test('Las parejas propuestas admiten cambios manuales y se guardan junto a las zonas',()=>{
 const db=[]
 change(db,'admin',settings)
 const e=db[0],id=e.id
 change(db,'organizador',{id,action:'staffRegister',version:0,groups:[people.slice(0,2),...people.slice(2).map(p=>[p])]})
 const original=structuredClone(e.teams[0])
 const {pairs}=proposePairs(e.teams,e.people,true,true)
 const swaps=pairs.map(pair=>pair.map(p=>e.people.indexOf(p)))
 assert.deepEqual(swaps,[[4,5],[2,3],[6,7]])
 swaps.push([2,5])
 change(db,'organizador',{id,action:'saveTable',key:tableKey(e),edits:[],groups:[],swaps,zones:[[0,1,'A'],[2,5,'A'],[3,4,'B'],[6,7,'B']]})
 assert.deepEqual(e.teams[0],{...original,zone:'A'})
 assert.equal(partnerOf(e.teams,e.people[2].id),e.people[5].id)
 assert.equal(e.teams.length,4)
})

test('Programación desde la tabla con altas, cruces y horarios editables y protección de resultados',()=>{
 const db=[]
 change(db,'admin',{...settings,time:'23:45',type:types[1],courts:2})
 const e=db[0],id=e.id
 const groups=Array.from({length:4},(_,i)=>people.slice(i*2,i*2+2))
 const zones=groups.map((_,i)=>[i*2,i*2+1,'A'])
 const teams=groups.map((_,id)=>({id,zone:'A',ids:['a'+id,'b'+id]}))
 const matches=initialMatches(teams,modes[0],3,false)
 const rows=schedule({...e,minutes:25,matches}).map(m=>[m.court,m.minute,...m.ids])
 const publish=(rows,revision=0)=>change(db,'organizador',{action:'saveTable',key:tableKey(e),id,edits:[],swaps:[],groups:e.matches.length?[]:groups,zones:e.matches.length?undefined:zones,program:{rows,mode:modes[0],minutes:25,revision}})
 const bad=structuredClone(rows)
 bad[1][0]=1
 bad[1][1]=24
 assert.throws(()=>publish(bad),/cancha/)
 assert.equal(e.people.length,0)
 assert.equal(e.status,'open')
 const conflict=structuredClone(rows)
 conflict[2][1]=20
 conflict[2][0]=3
 assert.throws(()=>programMatches({...e,matches,teams,courts:3,minutes:25},conflict),/jugador/)
 const wrong=structuredClone(rows)
 wrong[0][2]=wrong[0][3]
 assert.throws(()=>publish(wrong),/distintas/)
 rows[0][0]=2
 rows[1][0]=1
 publish(rows)
 assert.equal(e.status,'live')
 assert.equal(schedule(e)[0].court,2)
 assert.equal(matchDate(e,schedule(e)[2].minute),'2099-01-02T00:10')
 change(db,'admin',{id,action:'score',index:0,match:e.matches[0].ids.join(),sets:[[4,1]]})
 rows[0][1]=120
 rows[1][1]=95
 assert.throws(()=>publish(rows,1),/resultados/)
 publish(rows,2)
 assert.equal(schedule(e)[0].minute,0)
 assert.equal(schedule(e)[1].minute,95)
 assert.deepEqual(e.matches[0].sets,[[4,1]])
 assert.equal(schedule(view(db,'')[0])[1].minute,95)
})

test('Una corrección actualiza la clasificación y evita pisar un resultado más reciente',()=>{
 const db=demo(),e=db[3],m=e.matches[0]
 const before=standings(e,m.zone)
 const save=(expectedSets,sets)=>change(db,'organizador',{id:e.id,action:'score',index:0,match:m.ids.join(),expectedSets,sets})
 assert.throws(()=>save(null,[[1,4]]),/resultado cambió/)
 save([[4,1]],[[1,4]])
 const after=standings(e,m.zone)
 assert.notEqual(after[0].id,before[0].id)
 assert.equal(after[0].pj,1)
 assert.equal(after[0].pts,3)
 assert.equal(after[0].dif,3)
 assert.throws(()=>save([[4,1]],[[4,0]]),/resultado cambió/)
 assert.deepEqual(m.sets,[[1,4]])
})

test('Sorteos por participante, permisos, duplicados, publicación y premios posteriores',()=>{
 const db=demo(),e=db[3],before=structuredClone(e)
 const input={id:e.id,action:'raffle',sequence:0,prize:'Cena para dos',count:e.people.length}
 assert.throws(()=>change(db,'',input))
 assert.throws(()=>change(db,'admin',{...input,id:db[0].id,count:db[0].people.length}))
 assert.throws(()=>change(db,'admin',{...input,prize:' '}))
 assert.throws(()=>change(db,'admin',{...input,count:1}))
 change(db,'organizador',input)
 const draw=e.raffles[0]
 assert.ok(e.people.some(p=>p.name===draw.winner))
 assert.deepEqual(view(db,'')[3].raffles,[draw])
 assert.deepEqual(Object.keys(draw).sort(),['at','count','prize','winner'])
 assert.throws(()=>change(db,'organizador',{...input,prize:'Bolso'}))
 assert.throws(()=>change(db,'admin',{...input,sequence:1,prize:' CENA  para dos '}))
 assert.deepEqual(e,{...before,raffles:[draw]})
 e.status='done'
 change(db,'admin',{...input,sequence:1,prize:'Bolso'})
 assert.equal(e.raffles.length,2)
 assert.deepEqual(e.raffles[0],draw)
})
