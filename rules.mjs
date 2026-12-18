export const types=['Cancha Abierta','Torneo Americano','Torneo Escalera']
export const categories=['Mixto','Damas','Caballeros']
export const levels=[4,5,6,7]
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
    if(a[i]&&b)matches.push({zone:z,r,ids:[a[i],b]})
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
export function schedule(e){
 const slots=[]
 const offset=e.matches.reduce((last,m)=>Math.max(last,m.fixed?.slot??0),0)
 return e.matches.map(m=>{
  if(m.fixed)return {...m,...m.fixed}
  let slot=slots.findIndex(s=>s.r===m.r&&s.used<e.courts)
  if(slot<0)slot=slots.push({r:m.r,used:0})-1
  return {...m,slot:offset+slot+1,court:++slots[slot].used}
 })
}
