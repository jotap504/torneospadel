import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
import {schedule,ladder,standings} from '../rules.mjs'
export const keys={admin:randomUUID(),organizador:randomUUID(),secret:randomUUID()}
export const types=['Cancha Abierta','Torneo Americano','Torneo Escalera']
export const modes=['Todos contra todos','Por puntos']
export const categories=['Mixto','Damas','Caballeros']
export const formats=[
 {sets:1,games:4,mini:true},{sets:1,games:4,mini:false},{sets:1,games:5,mini:false},
 {sets:1,games:6,mini:false},{sets:3,games:6,mini:false}
]
export function config(type,category,f,courts,pairs,required){
 return {title:'Copa de prueba',type:types[type],category:categories[category],...formats[f],courts,capacity:pairs*2,required,
 date:'2099-04-18',time:'16:30',cost:required?2500:0,conditions:'Solo socios',prize:'Medallas'}
}
export function player(i,category){
 return {name:'Socio '+String(i).padStart(3,'0'),uf:String(100+i),phone:String(1100000000+i),level:4+i%4,gender:(category==='Damas'||category==='Mixto'&&i%2)?'Mujer':'Hombre'}
}
export function example(e,i){
 let sets=e.sets===3?(i%3?[[6,0],[4,6],[7,6]]:[[6,4],[7,5]]):e.mini?[i%3?[5,4]:[4,0]]:e.games===6?[[7,6]]:[[e.games,i%e.games]]
 return i%2?sets.map(([a,b])=>[b,a]):sets
}
export async function isolated(fn){
 const root=process.cwd(),dir=fs.mkdtempSync(path.join(root,'qa.local-'))
 process.chdir(dir)
 process.env.LOCAL_CLUB='1'
 delete process.env.CLOUDFLARE_AI_TOKEN
 delete process.env.VERCEL
 fs.writeFileSync('accesos.local.json',JSON.stringify(keys))
 const reset=()=>fs.writeFileSync('eventos.local.json','[]')
 reset()
 const handler=(await import('../api/club.mjs')).default
 const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost').pathname
  if(url==='/api/club')return handler(req,res)
  if(url!=='/'&&!/^\/(assets\/)?[\w.-]+$/.test(url)){res.writeHead(404).end();return}
  const file=path.join(root,'dist',url==='/'?'index.html':url)
  const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2'}[path.extname(file)]
  if(!mime||!fs.existsSync(file)){res.writeHead(404).end();return}
  res.setHeader('Content-Type',mime)
  fs.createReadStream(file).pipe(res)
 })
 server.keepAliveTimeout=120000
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 try{await fn('http://127.0.0.1:'+server.address().port,reset,root)}
 finally{
  server.closeAllConnections()
  server.close()
  for(const file of ['accesos.local.json','eventos.local.json','eventos.local.json.tmp'])if(fs.existsSync(file))fs.unlinkSync(file)
  process.chdir(root)
  fs.rmdirSync(dir)
 }
}
// Independent reconstruction from the published scorecards, without the app's winner function.
export function audit(e,groups,rounds){
 assert.equal(e.status,'done')
 assert.ok(!/"(people|phone|uf|gender)":/.test(JSON.stringify(e)))
 const teams=new Map(e.teams.map(t=>[t.id,t]))
 const players=new Set(),courts=new Set(),crosses=new Set(),byZone=[],seen=new Set()
 const slots=schedule(e)
 let count=0
 for(const [j,n] of groups.entries()){
  const z=String.fromCharCode(65+j)
  const zoneTeams=e.teams.filter(t=>t.zone===z)
  const rows=new Map()
  for(const t of zoneTeams){
   if(e.category==='Mixto')assert.notEqual(Number(t.names[0].split(' ')[1])%2,Number(t.names[1].split(' ')[1])%2)
   for(const name of e.rounds?t.names:[t.name])rows.set(name,{name,pj:0,dif:0,pts:0})
  }
  assert.equal(rows.size,e.rounds?2*n:n)
  const matches=slots.filter(m=>m.zone===z)
  const pj=e.rounds?rounds:e.mode===modes[0]||n%2?n-1:rounds
  assert.equal(matches.length,pj*n/2)
  count+=matches.length
  for(const m of matches){
   assert.ok(m.court>=1&&m.court<=e.courts)
   const k=m.slot+'-'+m.court
   assert.ok(!courts.has(k));courts.add(k)
   const pair=m.ids.map(id=>teams.get(id))
   if(!e.rounds){
    const key=[...m.ids].sort().join()
    assert.ok(!crosses.has(key));crosses.add(key)
   }
   const points=[0,0],wins=[0,0]
   for(const [a,b] of m.sets){
    wins[Number(b>a)]++
    const mini=e.mini&&(a===5||b===5)
    points[0]+=mini?(a>b?3:2):a
    points[1]+=mini?(b>a?3:2):b
   }
   pair.forEach((t,i)=>{
    assert.equal(t.zone,z)
    for(const name of t.names){
     players.add(name)
     for(const key of [name+'-turn-'+m.slot,name+'-round-'+m.r]){
      assert.ok(!seen.has(key));seen.add(key)
     }
    }
    for(const name of e.rounds?t.names:[t.name]){
     const row=rows.get(name)
     row.pj++
     row.dif+=points[i]-points[1-i]
     row.pts+=!e.rounds&&e.mode===modes[1]?points[i]:wins[i]>wins[1-i]?3:0
    }
   })
  }
  for(const row of rows.values())assert.equal(row.pj,pj)
  const expected=[...rows.values()].sort((a,b)=>b.pts-a.pts||b.dif-a.dif)
  const actual=(e.rounds?ladder:standings)(e,z).map(({name,pj,dif,pts})=>({name,pj,dif,pts}))
  assert.deepEqual(actual,expected)
  byZone.push(expected.map(r=>[r.name,String(r.pj),String(r.dif),String(r.pts)]))
 }
 assert.equal(e.matches.length,count)
 assert.equal(players.size,e.count)
 const perRound=Object.values(Object.groupBy(e.matches,m=>m.r))
 assert.equal(slots.at(-1).slot,perRound.reduce((acc,ms)=>acc+Math.ceil(ms.length/e.courts),0))
 return byZone
}
