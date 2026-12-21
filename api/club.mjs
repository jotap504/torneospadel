import postgres from 'postgres'
import {createHmac,timingSafeEqual} from 'node:crypto'
import fs from 'node:fs'
import {change,view,demo} from '../events.mjs'
import {check} from '../rules.mjs'
const env=process.env, local=env.LOCAL_CLUB==='1'&&!env.VERCEL
const creds=local?JSON.parse(fs.readFileSync('accesos.local.json')):{admin:env.ADMIN_PASSWORD,organizador:env.ORG_PASSWORD,secret:env.SESSION_SECRET}
function database(url){
 const host=new URL(url).hostname
 const ssl=host.endsWith('.pooler.supabase.com')||host.endsWith('.supabase.co')
  ? {ca:fs.readFileSync('supabase-ca.crt','utf8'),rejectUnauthorized:true}
  : 'verify-full'
 return postgres(url,{ssl,prepare:false,max:1,connect_timeout:12})
}
const sql=!local&&env.DATABASE_URL&&database(env.DATABASE_URL)
const sign=s=>createHmac('sha256',creds.secret).update(s).digest('hex')
const equal=(a,b)=>timingSafeEqual(Buffer.from(sign(a)),Buffer.from(sign(b)))
async function data(role,b){
 const write=!!b.action
 if(local){
  const file='eventos.local.json'
  const db=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):demo()
  if(write)change(db,role,b)
  if(write||!fs.existsSync(file)){
   fs.writeFileSync(file+'.tmp',JSON.stringify(db))
   // Windows can briefly lock the destination while another reader closes it.
   // Keep the local read-modify-replace synchronous so requests cannot overlap.
   for(let attempt=0;;attempt++){
    try{fs.renameSync(file+'.tmp',file);break}
    catch(err){
     if(!['EPERM','EBUSY','EACCES'].includes(err.code)||attempt>=5)throw err
     Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,10*2**attempt)
    }
   }
  }
  return view(db,role)
 }
 return sql.begin(async tx=>{
  const [{events}]=write?await tx`select events from club.state where id=1 for update`:await tx`select events from club.state where id=1`
  if(write){
   change(events,role,b)
   await tx`update club.state set events=${tx.json(events)} where id=1`
  }
  return view(events,role)
 }).catch(err=>{
  if(err.code||err.name==='PostgresError'){
   console.error('Database error',err.code)
   throw Error('No se pudo acceder a los eventos. Volvé a intentar en unos minutos.')
  }
  throw err
 })
}
export default async function handler(req,res){
 res.setHeader('Content-Type','application/json')
 res.setHeader('Cache-Control','private, no-store')
 try{
  if(![creds.admin,creds.organizador,creds.secret].every(v=>v?.length>=16)||(!local&&!sql))throw Error('Configuración pendiente')
  let [role,expiry,mac]=(req.headers.cookie?.match(/(?:^|; *)club=([^;]+)/)?.[1]||'').split('.')
  if(!(Number(expiry)>Date.now()&&mac&&equal(mac,sign(role+'.'+expiry))))role=''
  let b={}
  if(req.method!=='GET'){
   check(req.method==='POST'&&req.headers['content-type']==='application/json'&&req.headers['x-club']==='1')
   b=req.body
   if(!b){let raw='';req.setEncoding('utf8');for await(const chunk of req){raw+=chunk;check(raw.length<100000)}b=JSON.parse(raw)}
   if(['login','logout'].includes(b.action)){
    role=''
    if(b.action==='login'){
     check(['admin','organizador'].includes(b.user)&&typeof b.password==='string'&&equal(b.password,creds[b.user]),'Usuario o contraseña incorrectos')
     role=b.user
    }
    const token=role+'.'+(Date.now()+28800000)
    res.setHeader('Set-Cookie','club='+token+'.'+sign(token)+'; HttpOnly; Path=/; SameSite=Strict; Max-Age='+(role?28800:0)+(local?'':'; Secure'))
    b={}
   }
  }
  if(b.action==='poster')return res.end(JSON.stringify({image:await background(role,b.id)}))
  res.end(JSON.stringify({role,local,ai:!!role&&ai,events:await data(role,b)}))
 }catch(err){
  res.statusCode=400
  res.end(JSON.stringify({error:err.constructor===Error?err.message:'No se pudo procesar la solicitud. Revisá los datos y la conexión.'}))
 }
}
const ai=!!(env.CLOUDFLARE_ACCOUNT_ID&&env.CLOUDFLARE_AI_TOKEN)
async function background(role,id){
 check(role&&ai,'IA no disponible')
 const event=(await data('',{})).find(e=>e.id===id)
 check(event?.status==='open'&&event.count<event.capacity,'Inscripción cerrada')
 const light=['sunset with orange rim light','crisp morning sunshine','dramatic evening floodlights'][Math.floor(Math.random()*3)]
 const prompt='Professional sports photo of a perforated dark padel racket and a neon yellow ball in the middle of an emerald green padel court with glass walls, '+light+', shallow depth of field, country club trees. Centered equipment, no text, no logos, no people.'
 const response=await fetch('https://api.cloudflare.com/client/v4/accounts/'+encodeURIComponent(env.CLOUDFLARE_ACCOUNT_ID)+'/ai/run/@cf/black-forest-labs/flux-1-schnell',{
  method:'POST',headers:{Authorization:'Bearer '+env.CLOUDFLARE_AI_TOKEN,'Content-Type':'application/json'},
  body:JSON.stringify({prompt,steps:4}),signal:AbortSignal.timeout(25000)
 })
 check(response.ok,'No se pudo crear el fondo')
 const {result}=await response.json()
 check(typeof result?.image==='string'&&result.image.length>0)
 return result.image
}
