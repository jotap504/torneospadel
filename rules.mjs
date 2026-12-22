export const types=['Cancha Abierta','Torneo Americano','Torneo Escalera']
export const categories=['Mixto','Damas','Caballeros']
export const levels=[4,5,6,7]
export function currentTeams(e){
 if(!e.rounds)return e.teams
 const round=e.matches.at(-1)?.r
 const ids=new Set(e.matches.filter(m=>m.r===round).flatMap(m=>m.ids))
 return e.teams.filter(t=>ids.has(t.id))
}
export function partnerOf(teams,id){
 return teams.find(t=>t.ids.includes(id))?.ids.find(i=>i!==id)??''
}
// Maintain the existing team IDs so published matches and zones remain linked.
export function playerEditKey(e){
 return JSON.stringify([e.status,e.playerRevision??0,e.matches.at(-1)?.r,currentTeams(e).map(t=>[t.id,...t.ids])])
}
export function tableKey(e){
 return JSON.stringify([e.version??0,playerEditKey(e),e.people.map(p=>p.id)])
}
export function applyPartners(e,changes,newId){
 const byTeam=new Map(changes.map(c=>[c.team,c.ids]))
 const teams=e.teams.map(t=>byTeam.has(t.id)?{...t,ids:byTeam.get(t.id)}:t).filter(t=>t.ids.length)
 for(const c of changes)if(!c.team)teams.push({id:newId(),ids:c.ids,zone:''})
 return teams
}
export function partnerPlan(e,id,next){
 const teams=currentTeams(e)
 const first=teams.find(t=>t.ids.includes(id))
 const second=next?teams.find(t=>t.ids.includes(next)):null
 const old=partnerOf(teams,id),other=partnerOf(teams,next)
 if(next===old)return []
 check(next!==id&&(!next||e.people.some(p=>p.id===next)),'Elegí otro inscripto.')
 if(e.matches.length){
  check(e.status==='live'&&first&&second,'Con partidos publicados, todos deben tener pareja.')
  check(first.zone===second.zone,'Elegí a alguien de la misma zona.')
  for(const t of [first,second]){
   check(e.matches.some(m=>!m.sets&&m.ids.includes(t.id)),'Ambas parejas deben tener partidos pendientes.')
  }
 }else{
  check(!e.required||next,'Este evento requiere inscripción en pareja.')
  check(!e.required||!second||first,'Elegí a otra persona sin pareja.')
 }
 const changes=[]
 if(first||next)changes.push({team:first?.id??second?.id,ids:next?[id,next]:[]})
 if(first&&second)changes.push({team:second.id,ids:[old,other]})
 return changes
}
export const capacityStep=type=>type===types[2]?4:2
export function minimumCapacity({type,category,people=[]}){
 const step=capacityStep(type)
 const men=people.filter(p=>p.gender==='Hombre').length
 const needed=category==='Mixto'?2*Math.max(men,people.length-men):people.length
 return Math.max(4,Math.ceil(needed/step)*step)
}
export const levelLabel=n=>({4:'4ta',5:'5ta',6:'6ta',7:'7ma'})[n]
export const levelSummary=e=>(e.levels??levels).length===4?'4ta a 7ma':e.levels.map(levelLabel).join(' · ')
export const modes=['Todos contra todos','Por puntos']
export function proposePairs(teams,people,mixed,adjacent=false){
 const used=new Set(teams.flatMap(t=>t.ids))
 const singles=people.filter(p=>!used.has(p.id))
 const ranked=singles.filter(p=>levels.includes(p.level)).sort((a,b)=>a.level-b.level)
 const pairs=[]
 // First exhaust exact matches. Resolve ties by registration order.
 for(const gap of adjacent?[0,1]:[0]){
  for(const p of ranked){
   if(used.has(p.id))continue
   const q=ranked.find(q=>q.id!==p.id&&!used.has(q.id)&&q.level===p.level+gap&&(!mixed||p.gender!==q.gender))
   if(!q)continue
   used.add(p.id)
   used.add(q.id)
   pairs.push([p,q])
  }
 }
 return {pairs,pending:singles.filter(p=>!used.has(p.id))}
}
export function proposeZones(teams,people,limit,ladderMode=false){
 check(Number.isInteger(limit)&&limit>=2&&limit<=64,'Elegí entre 2 y 64 parejas por zona.')
 check(teams.length>=2,'Armá al menos dos parejas para generar zonas.')
 check(!ladderMode||limit%2===0,'En Escalera elegí un máximo par por zona.')
 check(!ladderMode||teams.length%2===0,'Escalera necesita un total par de parejas.')
 const players=new Map(people.map(p=>[p.id,p]))
 const ranked=teams.map(team=>{
  const pair=team.ids.map(id=>players.get(id))
  for(const p of pair)check(levels.includes(p.level),'Completá la categoría de '+(p.name||'cada jugador')+'.')
  const [first,second]=pair.map(p=>p.level).sort((a,b)=>a-b)
  return {team,first,second}
 }).sort((a,b)=>a.first-b.first||a.second-b.second)
 const count=Math.ceil(ranked.length/limit)
 check(count*2<=ranked.length,'Con un máximo de 2 quedaría una pareja sola. Elegí al menos 3.')
 // Keep categories together first, then balance sizes among equivalent partitions.
 const memo=new Map()
 function partition(start,left){
  if(!left)return start===ranked.length?{cost:0,sizes:[]}:null
  const key=start+'-'+left
  if(memo.has(key))return memo.get(key)
  let best=null
  for(let n=2;n<=limit;n+=ladderMode?2:1){
   const end=start+n,remaining=ranked.length-end
   if(remaining<2*(left-1)||remaining>limit*(left-1))continue
   const tail=partition(end,left-1)
   if(!tail)continue
   const split=end<ranked.length&&ranked[end-1].first===ranked[end].first
   const cost=tail.cost+n*n+(split?ranked.length**2:0)
   if(!best||cost<=best.cost)best={cost,sizes:[n,...tail.sizes]}
  }
  memo.set(key,best)
  return best
 }
 let offset=0
 return partition(0,count).sizes.map((n,i)=>{
  const zone=(i>=26?'A':'')+String.fromCharCode(65+i%26)
  const entries=ranked.slice(offset,offset+n)
  offset+=n
  return {zone,entries}
 })
}
export function check(ok,msg='Datos inválidos'){if(!ok)throw new Error(msg)}
export function score(e,sets){
 check(Array.isArray(sets)&&sets.length<=e.sets,'Revisá los sets')
 let wins=[0,0],need=e.sets===3?2:1
 for(const s of sets){
  check(!wins.includes(need)&&Array.isArray(s)&&s.length===2&&s.every(n=>Number.isInteger(n)&&n>=0),'Marcador inválido')
  const h=Math.max(...s),l=Math.min(...s)
  check(e.mini?(h===5&&l<5)||(h===e.games&&l<2):e.games===6?(h===6&&l<=4)||(h===7&&[5,6].includes(l)):h===e.games&&l<h,'El marcador no coincide con el formato. Revisá las reglas.')
  wins[s.indexOf(h)]++
 }
 check(wins.includes(need),'Falta definir el partido')
 return wins.indexOf(need)
}
export function fixture(teams,mode,rounds){
 const matches=[]
 for(const z of new Set(teams.map(t=>t.zone))){
  const a=teams.filter(t=>t.zone===z).map(t=>t.id)
  check(a.length>=2,'Cada zona necesita al menos dos parejas')
  if(a.length%2)a.push(null)
  const count=mode===modes[0]?a.length-1:rounds
  check(Number.isInteger(count)&&count>0&&count<=a.length-1&&(!(a.includes(null))||count===a.length-1),'Para jugar menos rondas usá zonas pares y hasta una ronda menos que la cantidad de parejas.')
  for(let r=1;r<=count;r++){
   for(let i=0;i<a.length/2;i++){
    const b=a.at(-1-i)
    if(a[i]!=null&&b!=null)matches.push({zone:z,r,ids:[a[i],b]})
   }
   a.splice(1,0,a.pop())
  }
 }
 return matches.sort((a,b)=>a.r-b.r)
}
export function standings(e,z){
 const rows=e.teams.filter(t=>t.zone===z).map(t=>({...t,pj:0,pts:0,dif:0}))
 for(const m of e.matches.filter(m=>m.zone===z&&m.sets)){
  const win=score(e,m.sets)
  m.ids.forEach((id,i)=>{
   const row=rows.find(t=>t.id===id)
   row.pj++
   row.pts+=e.mode===modes[1]?m.sets.reduce((n,s)=>n+(e.mini&&Math.max(...s)===5?2+Number(i===win):s[i]),0):win===i?3:0
   for(const s of m.sets)row.dif+=e.mini&&Math.max(...s)===5?(i===win?1:-1):s[i]-s[1-i]
  })
 }
 return rows.sort((a,b)=>b.pts-a.pts||b.dif-a.dif)
}
export const format=e=>(e.sets===3?'Al mejor de 3 sets':'1 set a '+e.games+' games')+(e.mini?' · En 2–2 define un mini tiebreak a 5, sin diferencia de dos':'')+(e.games===6?' · Tiebreak en 6–6':' · Punto de oro')
export const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/Argentina/Buenos_Aires'})

export function ladder(e,z){
 const players=new Map()
 for(const t of e.teams.filter(t=>t.zone===z)){
  t.ids.forEach((id,i)=>players.set(id,{id,name:t.names?.[i],pj:0,pts:0,dif:0}))
 }
 for(const m of e.matches.filter(m=>m.zone===z&&m.sets)){
  const w=score(e,m.sets)
  m.ids.forEach((id,i)=>{
   for(const p of e.teams.find(t=>t.id===id).ids){
    const row=players.get(p)
    row.pj++
    if(w===i)row.pts+=3
    for(const s of m.sets)row.dif+=e.mini&&Math.max(...s)===5?(i===w?1:-1):s[i]-s[1-i]
   }
  })
 }
 return [...players.values()].sort((a,b)=>b.pts-a.pts||b.dif-a.dif)
}
export function initialMatches(teams,mode,rounds,esc){
 check(teams.length>=2&&modes.includes(mode),'Completá al menos dos parejas.')
 check(teams.every(t=>t.zone),'Falta una zona')
 if(!esc)return fixture(teams,mode,rounds)
 check(Number.isInteger(rounds)&&rounds>0&&rounds<=24,'Elegí entre 1 y 24 rondas')
 const matches=[]
 for(const zone of new Set(teams.map(t=>t.zone))){
  const a=teams.filter(t=>t.zone===zone)
  check(a.length%2===0,'Escalera necesita un número par de parejas por zona')
  for(let i=0;i<a.length;i+=2)matches.push({zone,r:1,ids:[a[i].id,a[i+1].id]})
 }
 return matches
}
export const matchMinutes=e=>e.minutes??(e.sets===3?90:e.mini?20:e.games===4?25:e.games===5?30:40)
export const matchDate=(e,minute)=>new Date(Date.parse(e.date+'T'+e.time+':00Z')+minute*60000).toISOString().slice(0,16)
export function schedule(e){
 const slots=[]
 const duration=matchMinutes(e)
 const offset=e.matches.reduce((last,m)=>Math.max(last,m.fixed?.slot??0),0)
 const start=e.matches.reduce((last,m)=>m.fixed?Math.max(last,(m.fixed.minute??(m.fixed.slot-1)*duration)+duration):last,0)
 return e.matches.map(m=>{
  if(m.fixed)return {...m,...m.fixed,minute:m.fixed.minute??(m.fixed.slot-1)*duration}
  let slot=slots.findIndex(s=>s.r===m.r&&s.used<e.courts)
  if(slot<0)slot=slots.push({r:m.r,used:0})-1
  return {...m,slot:offset+slot+1,court:++slots[slot].used,minute:start+slot*duration}
 })
}
// Rows reference the tournament's team order, including teams created in this same save.
export function programMatches(e,rows){
 const duration=matchMinutes(e),original=schedule(e)
 check(Number.isInteger(duration)&&duration>=5&&duration<=240,'Usá entre 5 y 240 minutos por turno.')
 check(Array.isArray(rows)&&rows.length===original.length,'Cambió la lista de partidos.')
 const seen=new Set(),rounds=new Set(),busy=new Map()
 const games=original.map((m,i)=>{
  if(m.sets)return m
  const [court,minute,a,b]=rows[i]
  check(Number.isInteger(court)&&court>=1&&court<=e.courts,'Revisá la cancha del partido '+(i+1)+'.')
  check(Number.isInteger(minute)&&minute>=0&&minute<=366*1440,'El partido '+(i+1)+' debe comenzar a partir del inicio del torneo.')
  check(a!==b&&[a,b].every(t=>Number.isInteger(t)&&e.teams[t]?.zone===m.zone),'Elegí dos parejas distintas de la zona '+m.zone+'.')
  const ids=[e.teams[a].id,e.teams[b].id]
  if(e.rounds)check(ids.every(id=>original.some(x=>x.r===m.r&&x.ids.includes(id))),'Elegí parejas de esta ronda.')
  return {...m,court,minute,ids}
 })
 const starts=[...new Set(games.map(g=>g.minute))].sort((a,b)=>a-b)
 const index=new Map(e.teams.map(t=>[t.id,t]))
 let lastRound=1,barrier=0,end=0
 for(const [i,m] of games.entries()){
  const key=[...m.ids].sort().join(',')
  check(!seen.has(key),'Se repite un cruce en la zona '+m.zone+'.')
  seen.add(key)
  for(const id of m.ids){
   check(!rounds.has(m.r+':'+id),'Una pareja juega dos veces en la ronda '+m.r+' de la zona '+m.zone+'.')
   rounds.add(m.r+':'+id)
  }
  if(e.rounds&&m.r!==lastRound){barrier=end;lastRound=m.r}
  check(m.minute>=barrier,'La ronda debe empezar después de la anterior.')
  end=Math.max(end,m.minute+duration)
  const players=m.playedBy?.flat()??m.ids.flatMap(id=>index.get(id).ids)
  for(const resource of ['court-'+m.court,...players]){
   if(!busy.has(resource))busy.set(resource,[])
   busy.get(resource).push({i,start:m.minute})
  }
 }
 for(const [resource,uses] of busy){
  uses.sort((a,b)=>a.start-b.start)
  for(let j=1;j<uses.length;j++){
   const a=uses[j-1],b=uses[j]
   check(b.start-a.start>=duration,'Los partidos '+(a.i+1)+' y '+(b.i+1)+' se superponen '+(resource.startsWith('court-')?'en la cancha '+resource.slice(6):'para un jugador')+'.')
  }
 }
 return games.map(({ids,court,minute},i)=>({...e.matches[i],ids,fixed:{court,minute,slot:starts.indexOf(minute)+1}}))
}
