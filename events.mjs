import {randomUUID as uid,randomInt} from 'node:crypto'
import {categories,types,modes,check,fixture,initialMatches,programMatches,matchMinutes,score,today,ladder,levels,schedule,minimumCapacity,partnerPlan,playerEditKey,applyPartners,tableKey} from './rules.mjs'
function validateBooking({date,time,capacity,cost},previous){
 if(!previous.date||date!==previous.date||time!==previous.time){
  check(typeof date==='string'&&typeof time==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&date>=today()&&/^([01]\d|2[0-3]):[0-5]\d$/.test(time)&&Date.parse(date+'T'+time+':00-03:00')>Date.now(),'Elegí fecha y hora futuras')
  check(new Date(date).toISOString().slice(0,10)===date,'La fecha no existe')
 }
 check(Number.isSafeInteger(cost)&&cost>=0,'Ingresá un precio en pesos enteros o 0 para un evento gratuito.')
 check(Number.isInteger(capacity)&&capacity>=4&&capacity<=128&&capacity%2===0,'El cupo debe ser par, entre 4 y 128 jugadores.')
 check(previous.type!==types[2]||capacity%4===0,'Para Escalera el cupo debe ser múltiplo de cuatro jugadores')
 const minimum=minimumCapacity(previous)
 check(capacity>=minimum,'Para conservar las inscripciones y formar las parejas, el cupo mínimo es de '+minimum+' jugadores.')
}
function allowedLevels(selected=levels){
 check(Array.isArray(selected)&&selected.length>0&&selected.every(n=>levels.includes(n)),'Elegí al menos una categoría de 4ta a 7ma')
 return levels.filter(n=>selected.includes(n))
}
const str=(v,n=100)=>{check(typeof v==='string'&&v.trim().length<=n,'Revisá la longitud del texto');return v.trim()}
const compatible=(e,p)=>e.category!=='Mixto'||p.length===1||p[0].gender!==p[1].gender
function playerDetails(e,p,id){
 const name=str(p.name,60),phone=str(p.phone,28).replace(/[ +()\-]/g,''),uf=str(p.uf,15),gender=p.gender
 check(name.length>2&&/^\d{8,15}$/.test(phone)&&uf&&['Hombre','Mujer'].includes(gender),'Completá nombre, UF y celular de 8 a 15 dígitos')
 check(e.category==='Mixto'||gender===(e.category==='Damas'?'Mujer':'Hombre'),'Revisá la categoría')
 const others=e.people.filter(x=>x.id!==id)
 check(!others.some(x=>x.phone===phone||x.uf.toLowerCase()===uf.toLowerCase()&&x.name.toLowerCase()===name.toLowerCase()),'Ya hay una inscripción con esos datos')
 if(e.category==='Mixto')check(others.filter(x=>x.gender===gender).length<e.capacity/2,'No quedan lugares para '+gender.toLowerCase()+' en mixto')
 check((e.levels??levels).includes(p.level),'Elegí una categoría habilitada para cada jugador')
 return {id:id??uid(),name,phone,uf,gender,level:p.level}
}
function updatePartners(e,changes,edited){
  const affected=new Set(changes.map(c=>c.team))
  const newTeams=applyPartners(e,changes,uid)
  check(newTeams.every(t=>compatible(e,t.ids.map(id=>id===edited?.id?edited:e.people.find(p=>p.id===id)))),'En mixto cada pareja debe tener un hombre y una mujer.')
  for(const m of e.matches){
   if(!m.ids.some(id=>affected.has(id)))continue
   if(m.sets){
    m.playedBy??=m.ids.map(id=>e.teams.find(t=>t.id===id).ids.slice())
   }else m.revision=(m.revision??0)+1
  }
  e.teams=newTeams
}
export function change(db,role,b){
 const admin=role==='admin'
 const e=db.find(x=>x.id===b.id)
 if(b.action==='create'){
  check(admin,'Solo administración puede crear eventos')
  const {type,category,date,time,sets,games,capacity,required,mini,cost,courts}=b
  check(types.includes(type)&&categories.includes(category)&&[1,3].includes(sets)&&[4,5,6].includes(games)&&(!mini||games===4)&& (sets===1||games===6))
  validateBooking(b,{type,category})
  check(Number.isInteger(courts)&&courts>0&&courts<=32,'Elegí de 1 a 32 canchas')
  const title=str(b.title,65)
  check(title,'Falta el nombre')
  db.push({id:uid(),title,type,category,date,time,sets,games,capacity,courts,required:!!required,mini:!!mini,cost,conditions:str(b.conditions,600),prize:str(b.prize,200),levels:allowedLevels(b.levels),showRoster:b.showRoster===true,status:'open',people:[],teams:[],matches:[]})
  return
 }
 check(e,'No se encontró el evento')
 if(b.action==='edit'){
  check(admin||role==='organizador','Iniciá sesión para editar el torneo')
  if(!admin)check(b.showRoster===!!e.showRoster,'Solo administración puede cambiar la visibilidad de los inscriptos.')
  check(e.status!=='cancelled','El evento está cancelado')
  check(b.version===(e.version??0),'Otra persona editó el evento. Cerrá y volvé a abrir la edición.')
  const {date=e.date,time=e.time,capacity=e.capacity,cost=e.cost}=b
  validateBooking({date,time,capacity,cost},e)
  const title=str(b.title,65),conditions=str(b.conditions,600),prize=str(b.prize,200)
  const selected=allowedLevels(b.levels)
  check(title&&typeof b.showRoster==='boolean','Revisá el nombre y la visibilidad')
  check(Number.isInteger(b.courts)&&b.courts>=1&&b.courts<=32,'Elegí de 1 a 32 canchas')
  check(e.status!=='done'||b.courts===e.courts,'El evento ya finalizó')
  check(e.people.every(p=>!p.level||selected.includes(p.level)),'No se puede quitar una categoría con jugadores inscriptos.')
  if(b.courts!==e.courts&&e.matches.length){
   const played=schedule(e)
   e.matches.forEach((match,i)=>{
    if(match.sets)match.fixed={slot:played[i].slot,court:played[i].court,minute:played[i].minute}
    else delete match.fixed
   })
  }
  Object.assign(e,{title,date,time,capacity,cost,conditions,prize,courts:b.courts,levels:selected,showRoster:b.showRoster,version:b.version+1})
  return
 }
 const person=id=>e.people.find(p=>p.id===id)
 const free=id=>person(id)&&!e.teams.some(t=>t.ids.includes(id))
 function pair(ids){
  check(ids.length===2&&ids[0]!==ids[1]&&ids.every(free)&&compatible(e,ids.map(person)),'Elegí dos participantes disponibles y compatibles')
  e.teams.push({id:uid(),ids,zone:''})
 }
 if(b.action==='saveTable'){
  check((admin||role==='organizador')&&e.status!=='cancelled','No se puede editar esta lista.')
  check(b.key===tableKey(e),'La lista cambió. Volvé a abrir la tabla.')
  check(Array.isArray(b.edits)&&Array.isArray(b.swaps)&&Array.isArray(b.groups),'Revisá la tabla.')
  const draft={...e,people:[...e.people],matches:e.matches.map(m=>({...m}))}
  const edits=new Map(b.edits)
  for(const [i,detail] of edits){
   check(Number.isInteger(i)&&e.people[i],'Revisá el jugador.')
   draft.people[i]={...e.people[i],name:detail.name,uf:detail.uf,phone:detail.phone,gender:detail.gender,level:detail.level}
  }
  for(const [i] of edits){
   try{draft.people[i]=playerDetails(draft,draft.people[i],e.people[i].id)}
   catch(err){throw Error('Fila '+(i+1)+' · '+err.message)}
  }
  if(b.groups.length)change([draft],role,{id:e.id,action:'staffRegister',version:e.version??0,groups:b.groups})
  for(const [a,next] of b.swaps){
   check(Number.isInteger(a)&&draft.people[a]&&(next===-1||Number.isInteger(next)&&draft.people[next]),'Revisá la pareja.')
   updatePartners(draft,partnerPlan(draft,draft.people[a].id,draft.people[next]?.id??''))
  }
  if(!b.swaps.length)updatePartners(draft,[])
  if(b.zones!==undefined){
   check(['open','closed'].includes(e.status)&&!e.matches.length,'Las zonas ya están publicadas.')
   check(Array.isArray(b.zones)&&b.zones.length===draft.teams.length,'Revisá las zonas.')
   const zones=new Map()
   for(const [a,bIndex,value] of b.zones){
    check(Number.isInteger(a)&&Number.isInteger(bIndex)&&a!==bIndex,'Revisá la pareja.')
    const team=draft.teams.find(t=>t.ids.includes(draft.people[a]?.id)&&t.ids.includes(draft.people[bIndex]?.id))
    const zone=str(value,24).toUpperCase()
    check(team&&!zones.has(team.id)&&zone.length<=24,'Revisá la zona de cada pareja.')
    zones.set(team.id,zone)
   }
   draft.teams=draft.teams.map(t=>({...t,zone:zones.get(t.id)}))
  }
  if(b.program){
   const {mode,rounds,minutes,rows,revision}=b.program
   check(revision===(e.programRevision??0),'Se cargaron resultados. Volvé a abrir la tabla.')
   if(['open','closed'].includes(e.status)){
    draft.teams=draft.teams.map(t=>({...t}))
    draft.status='closed'
    change([draft],role,{action:'start',id:e.id,mode,rounds,zones:Object.fromEntries(draft.teams.map(t=>[t.id,t.zone]))})
    draft.minutes=minutes
   }else check(e.status==='live'&&minutes===matchMinutes(e),'No se puede cambiar la duración.')
   draft.matches=programMatches(draft,rows)
   draft.programRevision=revision+1
  }
  Object.assign(e,draft,{playerRevision:(e.playerRevision??0)+1})
  return
 }
 if(b.action==='staffRegister'){
  check(admin||role==='organizador','Iniciá sesión para cargar inscripciones.')
  check(['open','closed'].includes(e.status),'Solo podés agregar inscriptos antes de publicar los partidos.')
  check(b.version===(e.version??0),'El torneo cambió. Volvé a abrir la tabla.')
  check(Array.isArray(b.groups)&&b.groups.length>0&&b.groups.length<=e.capacity,'Revisá las inscripciones.')
  const draft={...e,people:[...e.people],teams:[...e.teams]}
  for(const [i,group] of b.groups.entries()){
   try{
    check(Array.isArray(group)&&[1,2].includes(group.length)&&(!e.required||group.length===2),'Revisá la cantidad de jugadores por inscripción.')
    check(draft.people.length+group.length<=e.capacity,'No hay cupo suficiente.')
    const players=group.map(p=>{
     const player=playerDetails(draft,p)
     draft.people.push(player)
     return player
    })
    check(compatible(e,players),'En mixto se necesita un hombre y una mujer.')
    if(players.length===2)draft.teams.push({id:uid(),ids:players.map(p=>p.id),zone:''})
   }catch(err){throw Error('Inscripción '+(i+1)+' · '+err.message)}
  }
  e.people=draft.people
  e.teams=draft.teams
  return
 }
 if(b.action==='register'){
  check((b.version??0)===(e.version??0),'El torneo cambió. Revisá la fecha, el costo y las condiciones antes de confirmar de nuevo.')
  check(e.status==='open'&&Date.parse(e.date+'T'+e.time+':00-03:00')>Date.now(),'La inscripción cerró')
  check(Array.isArray(b.people)&&[1,2].includes(b.people.length)&&(!e.required||b.people.length===2)&&e.people.length+b.people.length<=e.capacity,'Revisá el cupo y la cantidad de jugadores')
  const ps=b.people.map(p=>{
   const player=playerDetails(e,p)
   e.people.push(player)
   return player
  })
  check(compatible(e,ps),'En mixto se necesita un hombre y una mujer')
  if(ps.length===2)pair(ps.map(p=>p.id))
  return
 }
 check(role,'Iniciá sesión para gestionar el torneo')
 if(b.action==='editPlayer'){
  check(['admin','organizador'].includes(role)&&e.status!=='cancelled','No se puede editar esta inscripción.')
  const original=person(b.player)
  check(original&&b.editKey===playerEditKey(e),'La lista cambió. Volvé a abrir el inscripto.')
  const edited=playerDetails(e,b.details,original.id)
  const changes=partnerPlan(e,original.id,b.partner)
  updatePartners(e,changes,edited)
  Object.assign(original,edited)
  e.playerRevision=(e.playerRevision??0)+1
  return
 }
 if(b.action==='cancel'&&admin&&['open','closed'].includes(e.status)){e.status='cancelled';return}
 if(b.action==='close'&&e.status==='open'){e.status='closed';return}
 if(['open','closed'].includes(e.status)&&b.action==='remove'){
  const t=e.teams.find(t=>t.ids.includes(b.player))
  e.people=e.people.filter(p=>e.required&&t?!t.ids.includes(p.id):p.id!==b.player)
  e.teams=e.teams.filter(x=>x!==t)
  return
 }
 if(e.status==='closed'){
  if(b.action==='reopen'){e.status='open';return}
  if(b.action==='pair')return pair(b.ids)
  if(b.action==='split'){e.teams=e.teams.filter(t=>t.id!==b.team);return}
  if(b.action==='start'){
   check(e.people.length===e.teams.length*2&&e.teams.length>=2&&modes.includes(b.mode),'Completá las parejas')
   for(const t of e.teams){t.zone=str(b.zones[t.id],24).toUpperCase();check(t.zone,'Falta una zona')}
   e.mode=b.mode
   e.matches=initialMatches(e.teams,b.mode,b.rounds,e.type===types[2])
   if(e.type===types[2]){e.rounds=b.rounds;e.mode=modes[0]}
   e.status='live'
   return
  }
 }
 if(b.action==='raffle'){
  check((admin||role==='organizador')&&['live','done'].includes(e.status)&&e.people.length>0,'El sorteo requiere un torneo en juego o finalizado.')
  const prize=str(b.prize,120).replace(/\s+/g,' ')
  check(prize,'Ingresá el premio.')
  const history=e.raffles??[]
  check(b.sequence===history.length&&b.count===e.people.length,'El sorteo cambió. Revisá los resultados antes de continuar.')
  check(!history.some(r=>r.prize.toLocaleLowerCase('es')===prize.toLocaleLowerCase('es')),'Este premio ya fue sorteado. Usá un nombre distinto para otro premio.')
  const winner=e.people[randomInt(e.people.length)]
  e.raffles=[...history,{prize,winner:winner.name,count:e.people.length,at:new Date().toISOString()}]
  return
 }
 if(b.action==='score'&&e.status==='live'){
  if(e.rounds)check(e.matches[b.index]?.r===e.matches.at(-1).r,'La ronda ya cerró')
  score(e,b.sets)
  check(e.matches[b.index]&&e.matches[b.index].ids.join()===b.match&&(b.revision??0)===(e.matches[b.index].revision??0),'Revisá el partido y las parejas antes de cargar el resultado.')
  if(b.expectedSets!==undefined)check(JSON.stringify(b.expectedSets)===JSON.stringify(e.matches[b.index].sets??null),'El resultado cambió. Revisá el marcador actualizado.')
  e.matches[b.index].sets=b.sets
  e.programRevision=(e.programRevision??0)+1
  return
 }
 if(b.action==='next'&&e.status==='live'&&e.rounds&&e.matches.every(m=>m.sets)){
  const r=e.matches.at(-1).r+1
  check(r<=e.rounds)
  for(const zone of new Set(e.teams.map(t=>t.zone))){
   let ids=ladder(e,zone).map(x=>x.id)
   if(e.category==='Mixto'){
    const women=ids.filter(id=>person(id).gender==='Mujer')
    ids=ids.filter(id=>person(id).gender==='Hombre').flatMap((id,i)=>[id,women[i]])
   }
   for(let i=0;i<ids.length;i+=4){
    const [a,b,c,d]=ids.slice(i,i+4)
    const choices=[[[a,d],[b,c]],[[a,b],[c,d]]]
    if(e.category!=='Mixto')choices.push([[a,c],[b,d]])
    const count=pairs=>pairs.reduce((n,p)=>n+e.teams.filter(t=>p.every(x=>t.ids.includes(x))).length,0)
    const teams=choices.sort((x,y)=>count(x)-count(y))[0].map(pair=>({id:uid(),ids:pair,zone}))
    e.teams.push(...teams)
    e.matches.push({zone,r,ids:teams.map(t=>t.id)})
   }
  }
  return
 }
 if(b.action==='finish'&&(!e.rounds||e.matches.at(-1).r===e.rounds)&&e.status==='live'&&e.matches.every(m=>m.sets)){e.status='done';return}
 if(b.action==='correct'&&admin&&e.status==='done'){e.status='live';return}
 check(false,'Acción no disponible. Actualizá la página.')
}
export function view(db,role){
 return db.map(({people,teams,...e})=>{
  const names=new Map(people.map(p=>[p.id,p.name]))
  const pairNames=t=>t.ids.map(id=>names.get(id))
  const result={...e,levels:e.levels??levels,count:people.length,...(role?{people}:{}),
   teams:role||e.matches.length?teams.map(t=>({...t,names:pairNames(t),name:pairNames(t).join(' / ')})):[]}
  result.matches=e.matches.map(({playedBy,...m})=>playedBy?{...m,...(role?{playedBy}:{}),playedNames:playedBy.map(ids=>ids.map(id=>names.get(id)).join(' / '))}:m)
  if(e.showRoster===true&&e.status!=='cancelled'){
   const initial=e.rounds?teams.slice(0,people.length/2):teams
   const paired=new Set(initial.flatMap(t=>t.ids))
   result.roster={pairs:initial.map(pairNames),singles:people.filter(p=>!paired.has(p.id)).map(p=>p.name)}
  }
  return result
 })
}
export function demo(){
 const names=['Emma Costa','Juan Ruiz','Inés Gil','Pablo Sol','Ana Vidal','Leo Paz','Eva Mora','Fede Rey','Luz Pérez','Martín Díaz','Julia Ríos','Pedro Cruz','Sol García','Tomás Luna','Clara Vera','José Rico']
 return ['Americano Mixto','Cancha Abierta','Americano de Damas','Copa Campo Chico'].map((title,i)=>{
  const people=names.slice(0,[12,8,6,8][i]).map((name,j)=>({id:uid(),name:i===2?names[j*2]:i===1?names[j*2+1]:name,phone:'00000000'+j,uf:String(j+1),gender:i===2?'Mujer':i===1||j%2?'Hombre':'Mujer'}))
  const teams=people.flatMap((p,j)=>j%2?[]:[{id:uid(),zone:'A',ids:[p.id,people[j+1].id]}])
  const matches=i===3?fixture(teams,modes[0]):[]
  if(matches.length)matches[0].sets=[[4,1]]
  return {id:uid(),title,people,teams,matches,mode:modes[0],status:i===3?'live':'open',type:types[Number(i===1)],category:categories[[0,2,1,0][i]],date:new Date(Date.parse(today())+[2,5,8,0][i]*86400000).toISOString().slice(0,10),time:['17:00','19:30','10:00','14:00'][i],capacity:[16,20,12,8][i],sets:1,games:4,mini:true,required:i!==1,cost:i===0?5000:0,prize:i===0?'Premios para la pareja ganadora':'',conditions:'Exclusivo para socios. Presentarse 15 minutos antes.',courts:2}
 })
}
