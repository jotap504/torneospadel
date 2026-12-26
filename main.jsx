import React,{useState as state,useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {ArrowRight,CalendarDays,Trophy,Clock3,Users,UserRound,LockKeyhole,X,Plus,LogOut,ChevronDown,SlidersHorizontal,MapPin,CheckCircle2,Medal,Trash2} from 'lucide-react'
import '@fontsource-variable/manrope'
import './style.css'
import Invitation from './Invitation.jsx'
import {Share2,Pencil,Check,Gift} from 'lucide-react'
import {currentTeams,partnerOf,partnerPlan,playerEditKey,applyPartners,tableKey,initialMatches,programMatches,matchMinutes,matchDate,proposeZones,proposePairs} from './rules.mjs'
import {types,categories,modes,format,today,standings,ladder,schedule,fixture,score,levels,levelLabel,levelSummary,minimumCapacity,capacityStep} from './rules.mjs'
const date=(e,opt)=>new Date(e.date+'T12:00').toLocaleDateString('es-AR',opt)
const price=e=>e.cost?'$'+e.cost.toLocaleString('es-AR')+' por persona':'Gratis'
const expired=e=>Date.parse(e.date+'T'+e.time+':00-03:00')<=Date.now()
const labels={open:'Inscripción abierta',closed:'Inscripción cerrada',live:'En juego',done:'Finalizado',cancelled:'Cancelado'}
const values=f=>Object.fromEntries(new FormData(f))
function Select({label,items,...props}){
 return <label>{label}<span className="select"><select aria-label={label||props.name} {...props}>{items.map(o=><option key={o}>{o}</option>)}</select><ChevronDown size={16}/></span></label>
}
function Field({label,...props}){return <label>{label}<input required {...props}/></label>}
function Modal({close,children,error,busy}){
 const ref=useRef()
 useEffect(()=>{ref.current.showModal()},[])
 return <dialog ref={ref} onCancel={close}><button className="x" aria-label="Cerrar" onClick={close}><X/></button>{children}
 {error&&<div className="error" role="alert">{error}</div>}{busy&&<p>Guardando…</p>}</dialog>
}
function Admission({selected,setSelected,visible=false,privacy=true}){
 const all=selected.length===levels.length
 function toggle(n){
  if(!n)return setSelected(levels)
  if(all)return setSelected([n])
  setSelected(selected.includes(n)?selected.filter(v=>v!==n):[...selected,n])
 }
 return <><fieldset className="admission">
 <legend>Categorías de juego admitidas</legend>
 <div>{[...levels,null].map(n=>{
  const active=n?!all&&selected.includes(n):all
  return <button key={n??'all'} type="button" aria-pressed={active} onClick={()=>toggle(n)}>
   {active&&<Check/>}{n?levelLabel(n):'Todas'}
  </button>
 })}</div>
 <small>{all?'Todas habilitadas. Tocá una para elegir niveles específicos.':selected.length?'Podés seleccionar más de una categoría.':'Elegí al menos una categoría.'}</small>
 </fieldset>
 {privacy&&<><label><input name="showRoster" type="checkbox" defaultChecked={visible}/>Mostrar «Ver inscriptos» al público</label>
 <small>Solo se publican nombres, parejas y jugadores sin pareja.</small></>}</>
}
function Edit({e,send,back,admin}){
 const [selected,setSelected]=state(e.levels)
 const [version]=state(e.version??0)
 const minimum=minimumCapacity(e)
 return <form onSubmit={async ev=>{
  ev.preventDefault()
  const b=values(ev.currentTarget)
  b.capacity=Number(b.capacity)
  b.cost=Number(b.cost)
  const courts=Number(b.courts)
  if(courts!==e.courts&&e.matches.length&&!confirm('Se redistribuirán los partidos pendientes. Los que ya tienen resultado conservarán su turno y cancha. ¿Guardar?'))return
  if(await send({action:'edit',version,...b,courts,levels:selected,showRoster:admin?!!b.showRoster:!!e.showRoster}))back()
 }}>
 <h2>Editar torneo</h2>
 <Field name="title" label="Nombre del evento" maxLength={65} defaultValue={e.title}/>
 <div className="grid">
 <Field name="date" label="Fecha" type="date" defaultValue={e.date}/>
 <Field name="time" label="Hora de inicio" type="time" defaultValue={e.time}/>
 <Field name="courts" label="Canchas disponibles" type="number" min="1" max="32" defaultValue={e.courts} readOnly={e.status==='done'}/>
 <Field name="capacity" label="Cupo de jugadores" type="number" min={minimum} max="128" step={capacityStep(e.type)} defaultValue={e.capacity}/>
 </div>
 <small>{e.count} inscriptos · Cupo mínimo de {minimum} jugadores. {e.type===types[2]?'Usá múltiplos de 4.':'Usá un número par.'}</small>
 <Field name="cost" label="Costo por persona en pesos (0 si es gratis)" type="number" min="0" defaultValue={e.cost}/>
 {e.count>0&&<small>Se conservan las inscripciones y parejas. Avisales a los jugadores si cambia la fecha, la hora o el precio.</small>}
 {e.status==='closed'&&<p>Si ampliás el cupo, usá «Reabrir inscripción» para recibir nuevas altas.</p>}
 <label>Descripción y condiciones<textarea name="conditions" rows="4" maxLength={600} defaultValue={e.conditions}/></label>
 <Field name="prize" label="Premio o beneficio (opcional)" maxLength={200} required={false} defaultValue={e.prize}/>
 <Admission selected={selected} setSelected={setSelected} visible={e.showRoster} privacy={admin}/>
 <button disabled={!selected.length}>Guardar cambios</button>
 <button type="button" className="light" onClick={back}>Volver sin guardar</button></form>
}
function Roster({e}){
 const roster=e.roster
 if(!roster)return <p>La lista ya no está disponible.</p>
 return <><h2>Inscriptos · {e.count}/{e.capacity}</h2>
 <p>{e.title} · {date(e,{dateStyle:'medium'})} · {e.time} hs</p>
 {!e.count&&<p>Todavía no hay inscriptos.</p>}
 {roster.pairs.length>0&&<><h3>{e.rounds?'Parejas iniciales':'Parejas confirmadas'} ({roster.pairs.length})</h3>
 <ol className="roster">{roster.pairs.map(([a,b],i)=><li key={i}>{a} / {b}</li>)}</ol></>}
 {roster.singles.length>0&&<><h3>Buscan pareja ({roster.singles.length})</h3>
 <ul className="roster">{roster.singles.map((name,i)=><li key={i}>{name}</li>)}</ul></>}</>
}
function Create({send}){
 const [selected,setSelected]=state(levels)
 const [sets,S]=state(1),[games,G]=state(4),[type,T]=state(types[0])
 return <form onSubmit={ev=>{
 ev.preventDefault()
 const b=values(ev.target)
 for(const k of ['cost','capacity','courts'])b[k]=Number(b[k])
 send({action:'create',...b,type,sets,games,mini:!!b.mini,required:!!b.required,levels:selected,showRoster:!!b.showRoster})
 }}>
 <h2>Nuevo evento</h2>
 <Field name="title" label="Nombre del evento" maxLength={65}/>
 <div className="grid"><Select label="Evento" items={types} value={type} onChange={e=>T(e.target.value)}/><Select name="category" label="Categoría" items={categories}/>
 <Field type="date" min={today()} name="date" label="Fecha"/><Field type="time" name="time" label="Hora de inicio"/>
 <Field type="number" name="courts" min="1" max="32" label="Canchas disponibles" defaultValue="2"/>
 <Field type="number" name="capacity" min="4" max="128" step={capacityStep(type)} label="Cupo de jugadores" defaultValue="16"/>
 <Select label="Sets (al mejor de)" items={[1,3]} value={sets} onChange={e=>{S(+e.target.value);G(+e.target.value===3?6:4)}}/>
 <Select label="Games por set" items={sets===3?[6]:[4,5,6]} value={games} onChange={e=>G(+e.target.value)}/></div>
 {games===4&&<label><input type="checkbox" name="mini" defaultChecked/>En 2–2, mini tiebreak a 5 para definir el partido</label>}
 <label><input type="checkbox" name="required"/>Inscripción obligatoria en pareja</label>
 <Admission selected={selected} setSelected={setSelected}/>
 {type===types[2]&&<p>Las parejas rotan después de la primera ronda. Armá zonas de 4, 8 o 12 jugadores, o más en múltiplos de 4.</p>}
 <Field label="Costo por persona en pesos (0 si es gratis)" name="cost" type="number" min="0" defaultValue="0"/>
 <Field label="Premio o beneficio (opcional)" name="prize" maxLength={200} required={false}/>
 <label>Condiciones<textarea name="conditions" maxLength={600} defaultValue="Exclusivo para socios de Campo Chico."/></label>
 <button disabled={!selected.length}>Publicar evento <ArrowRight/></button></form>
}
function Details({e}){
 return <><h2>{e.title}</h2><b>{date(e,{dateStyle:'full'})} · {e.time} hs</b><p>{e.type} · {e.category} · {e.courts} {e.courts===1?'cancha':'canchas'}<br/>Categorías admitidas · <b>{levelSummary(e)}</b><br/>{format(e)}<br/>{e.required?'Inscripción en pareja':'Individual o en pareja'} · {price(e)}</p>
 {e.type===types[2]&&<p>Las parejas rotan por ranking a partir de la segunda ronda.</p>}
 <p>{e.conditions}</p><p><Medal/> {e.prize||'Sin premios'}</p></>
}
function Register({e,send}){
 const [pair,P]=state(e.required)
 const mixed=e.category==='Mixto'
 return <><Details e={e}/>{e.status==='open'&&!expired(e)&&e.count<e.capacity?<form onSubmit={ev=>{
 ev.preventDefault()
 const data=values(ev.target)
 send({action:'register',version:e.version??0,people:Array.from({length:pair?2:1},(_,i)=>({name:data['name'+i],phone:data['phone'+i],uf:data['uf'+i],level:Number(data['level'+i]),gender:mixed?data['gender'+i]:e.category==='Damas'?'Mujer':'Hombre'}))})
 }}>
 {!e.required&&e.capacity-e.count>=2&&<label><input type="checkbox" checked={pair} onChange={ev=>P(ev.target.checked)}/>Me anoto con pareja</label>}
 {!pair&&<p>El organizador te asignará pareja según disponibilidad.</p>}
 {mixed&&pair&&<b>Mixto requiere un hombre y una mujer.</b>}
 {(pair?[0,1]:[0]).map(i=><section key={i}><h3>{i?'Tu pareja':'Tus datos'}</h3>
 <Field label="Nombre y apellido" name={'name'+i} maxLength={60} minLength={3}/>
 <label>Categoría de juego<span className="select"><select name={'level'+i} required key={e.levels.join()} defaultValue={e.levels.length===1?e.levels[0]:''}>
 <option value="" disabled>Elegí tu categoría</option>{e.levels.map(n=><option value={n} key={n}>{levelLabel(n)}</option>)}</select><ChevronDown/></span></label>
 <div className="grid"><Field label="UF" name={'uf'+i} maxLength={15}/><Field label="Celular" type="tel" name={'phone'+i}/></div>
 {mixed&&<Select label="Género" items={['Hombre','Mujer']} defaultValue={i?'Mujer':'Hombre'} name={'gender'+i}/>}</section>)}
 <p>La organización ve la UF, el celular y la categoría individual. Los nombres aparecen en los partidos y pueden figurar en la lista pública de inscriptos.</p>
 <label><input key={e.version??0} required type="checkbox"/>Acepto las condiciones y tengo permiso para registrar estos datos.</label><button>Confirmar inscripción <ArrowRight/></button>
 </form>:<b>{e.count===e.capacity?'Cupo completo':'Inscripciones cerradas'}</b>}</>
}
function Positions({e,zone}){
 const rows=(e.rounds?ladder:standings)(e,zone)
 return <table aria-label={'Posiciones de la zona '+zone}><thead><tr><th>{e.rounds?'Jugador':'Pareja'}</th><th>PJ</th><th>Dif.</th><th>Pts.</th></tr></thead><tbody>
 {rows.map(t=><tr key={t.id}><td>{t.name}</td><td>{t.pj}</td><td>{t.dif}</td><td><b>{t.pts}</b></td></tr>)}
 </tbody></table>
}
function ScoreEditor({e,m,i,send,close}){
 const [original]=state(m)
 const [problem,setProblem]=state('')
 const changed=JSON.stringify(original.sets)!==JSON.stringify(m.sets)||original.ids.join()!==m.ids.join()||original.revision!==m.revision
 return <form className="score-editor" onSubmit={async ev=>{
  ev.preventDefault()
  if(changed)return
  const d=values(ev.currentTarget)
  const sets=Array.from({length:e.sets},(_,k)=>[d[k+'a'],d[k+'b']]).filter(s=>s.some(Boolean)).map(s=>s.map(n=>n===''?-1:+n))
  try{score(e,sets)}catch(err){setProblem(err.message);return}
  if(await send({action:'score',index:i,sets,match:m.ids.join(),revision:m.revision??0,expectedSets:original.sets??null}))close(true)
  else setProblem('No se guardó el resultado. Revisá el partido y volvé a intentar.')
 }}>
 {e.mini&&<p>Si llegaron a 2–2, ingresá solo el resultado del mini tiebreak (ej. 5–3).</p>}
 {Array.from({length:e.sets},(_,k)=><div className="grid" key={k}>{['a','b'].map((v,j)=><Field key={v} name={k+v} label={'Set '+(k+1)+' · Pareja '+(j+1)} type="number" inputMode="numeric" min="0" max="7" required={k<2} defaultValue={original.sets?.[k]?.[j]}/>)}</div>)}
 {(changed||problem)&&<p role="alert" className="error">{changed?'El partido cambió. Cancelá y revisá el resultado actualizado.':problem}</p>}
 <div className="manage-tools"><button disabled={changed}>Guardar resultado</button><button type="button" className="light" onClick={close}>Cancelar</button></div>
 </form>
}
function QuickScores({e,send,back,clearError}){
 const [court,setCourt]=state(0),[when,setWhen]=state(''),[filter,setFilter]=state('pending')
 const [editing,setEditing]=state(null),[saved,setSaved]=state('')
 const heading=useRef()
 const jump=()=>{heading.current?.closest('dialog')?.scrollTo(0,0)}
 useEffect(jump,[court,editing])
 const matches=schedule(e).map((m,i)=>({...m,i})).sort((a,b)=>a.minute-b.minute||a.court-b.court)
 const names=new Map(e.teams.map(t=>[t.id,t.name]))
 const courts=[...new Set(matches.map(m=>m.court))].sort((a,b)=>a-b)
 const selected=matches.filter(m=>!court||m.court===court)
 const times=[...new Set(selected.map(m=>m.minute))]
 const at=minute=>{
  const date=matchDate(e,minute)
  return (date.slice(0,10)===e.date?'':date.slice(8,10)+'/'+date.slice(5,7)+' · ')+date.slice(11)
 }
 const timed=selected.filter(m=>when===''||String(m.minute)===when)
 const visible=timed.filter(m=>filter==='all'||!!m.sets===(filter==='played'))
 const list=editing===null?visible:matches.filter(m=>m.i===editing)
 const last=e.matches.at(-1)?.r
 const live=e.status==='live'
 function reset(){setSaved('');clearError()}
 return <div className="quick">
 <h2 ref={heading}>Carga rápida</h2>
 <small>{e.title}</small>
 {editing===null&&<>
 <div className="court-tabs" role="group" aria-label="Cancha">
 {[0,...courts].map(n=><button type="button" key={n} aria-label={n?'Cancha '+n:'Todas las canchas'} aria-pressed={court===n}
 onClick={()=>{reset();setCourt(n);setWhen('')}}>{n||'Todas'}</button>)}
 </div>
 <div className="grid">
 <label>Horario<select aria-label="Horario" value={when} onChange={ev=>{reset();setWhen(ev.target.value)}}>
 <option value="">Todos</option>{times.map(t=><option key={t} value={t}>{at(t)}</option>)}</select></label>
 <label>Partidos<select aria-label="Partidos" value={filter} onChange={ev=>{reset();setFilter(ev.target.value)}}>
 <option value="pending">Pendientes</option><option value="played">Jugados</option><option value="all">Todos</option></select></label>
 </div>
 <strong>{court?'Cancha '+court:'Todas las canchas'} · {selected.filter(m=>m.sets).length} de {selected.length} jugados</strong>
 {saved&&<p className="quick-saved" role="status"><CheckCircle2/>{saved}</p>}
 {!list.length&&<p>No hay partidos con estos filtros.</p>}
 <button type="button" className="link" onClick={back}>Volver a gestión</button>
 </>}
 {list.map(m=>{
  const editable=live&&(!e.rounds||m.r===last)
  return <section key={m.i}>
  <div className="quick-time"><strong>{at(m.minute)} · Cancha {m.court}</strong><small>Zona {m.zone} · R{m.r}</small></div>
  {m.ids.map((id,j)=><div key={id} className="quick-pair"><span>{j+1}</span><strong>{m.playedNames?.[j]??names.get(id)}</strong>
   {m.sets&&<b>{m.sets.map(s=>s[j]).join(' ')}</b>}</div>)}
  {editing!==null&&editable?<ScoreEditor key={m.i} e={e} m={m} i={m.i} send={send} close={done=>{
   reset();setEditing(null)
   if(done===true)setSaved('Guardado · Cancha '+m.court+' · '+at(m.minute))
  }}/>:editable?<button className={m.sets?'light':''} onClick={()=>{reset();setEditing(m.i)}}>{m.sets?'Corregir resultado':'Cargar resultado'}</button>:<small>Resultado cerrado</small>}
  </section>
 })}
 {editing!==null&&<button className="link" onClick={()=>{reset();setEditing(null)}}>Volver al listado</button>}
 </div>
}
function RaffleResults({e}){
 if(!e.raffles?.length)return null
 return <div className="raffle-results" aria-live="polite">
 {[...e.raffles].reverse().map((draw,i)=><section key={draw.at}>
 <div><Gift size={18}/> Sorteo {e.raffles.length-i} · {draw.count} participantes</div>
 <h3>{draw.prize}</h3>
 <strong><Trophy size={21}/> {draw.winner}</strong>
 <time dateTime={draw.at}>{new Date(draw.at).toLocaleString('es-AR',{timeZone:'America/Argentina/Buenos_Aires',dateStyle:'short',timeStyle:'short'})} hs</time>
 </section>)}
 </div>
}
function Raffle({e,send,back}){
 const [prize,setPrize]=state('')
 const [drawing,setDrawing]=state(false)
 const heading=useRef()
 useEffect(()=>{heading.current?.scrollIntoView()},[])
 const label=prize.trim().replace(/\s+/g,' ')
 const duplicate=e.raffles?.some(r=>r.prize.toLocaleLowerCase('es')===label.toLocaleLowerCase('es'))
 return <div>
 <h2 ref={heading}>Sorteo</h2><b>{e.title}</b>
 <p>Participan los {e.count} inscriptos, con una oportunidad por persona. El premio y el nombre de quien gane se publicarán en Resultados.</p>
 <form onSubmit={async ev=>{
  ev.preventDefault()
  if(!label||duplicate||drawing||!confirm('¿Sortear «'+label+'» entre '+e.count+' participantes y publicar el resultado? El sorteo es definitivo.'))return
  setDrawing(true)
  try{
   if(await send({action:'raffle',prize:label,sequence:e.raffles?.length??0,count:e.count}))setPrize('')
  }finally{setDrawing(false)}
 }}>
 <Field label="Premio" placeholder="Ej. Cena para dos" maxLength={120} value={prize} onChange={ev=>setPrize(ev.target.value)}/>
 {duplicate&&<p>Este premio ya fue sorteado. Para otro igual, agregá un número al nombre.</p>}
 <button disabled={!label||duplicate||drawing||!e.count}><Gift/>Sortear y publicar</button>
 </form>
 <RaffleResults e={e}/>
 <button className="light" onClick={back}>Volver a gestión</button>
 </div>
}
function Board({e,send}){
 const teams=id=>e.teams.find(t=>t.id===id)
 const last=e.matches.at(-1).r
 const [edit,E]=state(null)
 return <><h2>{e.title}</h2><b>{e.category} · {levelSummary(e)} · {e.courts} {e.courts===1?'cancha':'canchas'}</b>
 <RaffleResults e={e}/>
 {e.conditions&&<p>{e.conditions}</p>}<p>{format(e)}</p>
 {e.matches.some(m=>m.playedNames)&&<p>Hubo cambios de pareja. La tabla muestra las parejas actuales con los puntos acumulados por equipo. Cada marcador indica quiénes jugaron.</p>}
 <p>{e.rounds?'Escalera · 3 puntos por victoria individual. Los mejores de cada zona suben a las primeras canchas.':e.mode===modes[1]?'Se suma un punto por game ganado. El mini tiebreak cuenta como 3–2.':'Todos contra todos · 3 puntos por victoria.'} Desempate por diferencia de games. Si persiste, comparten posición.</p>
 {[...new Set(e.teams.map(t=>t.zone))].map(z=><section key={z}><h3>Zona {z}</h3>
 <Positions e={e} zone={z}/></section>)}
 <h3>Partidos</h3>
 {schedule(e).map((m,i)=>({...m,i})).sort((a,b)=>a.minute-b.minute||a.court-b.court).map(({i,...m})=><section key={i}><small>Zona {m.zone} · Ronda {m.r} · Turno {m.slot} · Cancha {m.court}</small>
 <div><b>{matchDate(e,m.minute).slice(0,10).split('-').reverse().join('/')} · {matchDate(e,m.minute).slice(11)} hs</b></div>
 {m.ids.map((id,j)=><div className="line" key={id}><strong>{m.playedNames?.[j]??teams(id).name}</strong><b>{m.sets?.map(s=>s[j]).join('　')??'–'}</b></div>)}
 {e.mini&&m.sets?.[0].includes(5)&&<p>Mini tiebreak en 2–2</p>}
 {send&&e.status==='live'&&(!e.rounds||m.r===last)&&(edit!==i+'-'+(m.revision??0)?<button className="light" onClick={()=>E(i+'-'+(m.revision??0))}>{m.sets?'Corregir':'Cargar resultado'}</button>:<ScoreEditor e={e} m={m} i={i} send={send} close={()=>E(null)}/>)}</section>)}
 {send&&e.status==='live'&&e.matches.every(m=>m.sets)&&<button onClick={()=>send({action:last<e.rounds?'next':'finish'})}>{last<e.rounds?'Generar siguiente ronda':'Finalizar evento'}</button>}</>
}
const canInvite=e=>e.status==='open'&&!expired(e)&&e.count<e.capacity
function EditPlayer({e,player,send,back}){
 const teams=currentTeams(e)
 const [editKey]=state(()=>playerEditKey(e))
 const [original]=state(()=>partnerOf(teams,player.id))
 const [next,setNext]=state(original)
 const [gender,setGender]=state(player.gender)
 const [name,setName]=state(player.name)
 const heading=useRef()
 useEffect(()=>{heading.current?.scrollIntoView({block:'start'})},[])
 const person=id=>e.people.find(p=>p.id===id)
 const label=id=>id===player.id?name:person(id)?.name
 if(!person(player.id)||editKey!==playerEditKey(e))return <><p>La lista cambió. Volvé a abrir el inscripto.</p><button onClick={back}>Volver a inscriptos</button></>
 const options=e.people.filter(p=>{
  if(p.id===original)return true
  if(p.id===player.id||e.category==='Mixto'&&p.gender===gender)return false
  try{
   const plan=partnerPlan(e,player.id,p.id)
   return e.category!=='Mixto'||plan.length<2||person(plan[1].ids[0]).gender!==person(plan[1].ids[1]).gender
  }catch{return false}
 })
 const separate=!e.matches.length&&!e.required
 const valid=next?options.some(p=>p.id===next):!original||separate
 const changed=next!==original
 const other=partnerOf(teams,next)
 const locked=original&&!separate&&options.length===1
 return <form onSubmit={async ev=>{
  ev.preventDefault()
  const fields=values(ev.currentTarget)
  const details={name,uf:fields.uf,phone:fields.phone,gender,level:Number(fields.level)}
  if(changed&&e.matches.length&&!confirm('¿Aplicar el cambio a los partidos pendientes? Se conservan los resultados y puntos ya registrados.'))return
  if(await send({action:'editPlayer',player:player.id,editKey,details,partner:next}))back()
 }}>
 <h2 ref={heading}>Editar inscripto</h2>
 <p>{e.title}</p>
 <Field name="name" label="Nombre y apellido" minLength={3} maxLength={60} value={name} onChange={ev=>setName(ev.target.value)}/>
 <div className="grid"><Field name="uf" label="UF" maxLength={15} defaultValue={player.uf}/><Field name="phone" label="Celular" type="tel" defaultValue={player.phone}/></div>
 <label>Categoría de juego<select required name="level" defaultValue={player.level??''}>
 <option value="" disabled>Elegí la categoría</option>
 {e.levels.map(n=><option key={n} value={n}>{levelLabel(n)}</option>)}</select></label>
 {e.category==='Mixto'&&<Select label="Género" items={['Hombre','Mujer']} value={gender} onChange={ev=>{setGender(ev.target.value);setNext(original)}}/>}
 <label>{e.rounds?'Pareja de la ronda actual':'Pareja'}<select name="partner" value={next} disabled={!!locked} onChange={ev=>setNext(ev.target.value)}>
 {(!original||separate)&&<option value="">Sin pareja</option>}
 {options.map(p=><option key={p.id} value={p.id}>{p.name} · UF {p.uf}{p.id===original?' (actual)':''}</option>)}
 </select></label>
 {e.matches.length>0&&<small>Solo se pueden combinar equipos de la misma zona con partidos pendientes{e.rounds?' en esta ronda':''}.</small>}
 {!valid&&<p>Seleccioná una pareja disponible.</p>}
 {valid&&changed&&<section className="swap"><h3>Así quedan los inscriptos</h3>
 {next?<p>{name} / {label(next)}</p>:<p>{name} queda sin pareja.</p>}
 {original&&other?<p>{label(original)} / {label(other)}</p>:(original||other)&&<p>{label(original||other)} queda sin pareja.</p>}
 {e.matches.length>0&&!e.rounds&&<small>Cada equipo conserva sus puntos. Los partidos jugados mantienen los nombres de quienes participaron.</small>}
 </section>}
 <button disabled={!valid}>Guardar inscripto</button>
 <button type="button" className="light" onClick={back}>Volver sin guardar</button>
 </form>
}
function PairPlanner({teams,people,mixed,apply,cancel}){
 const [adjacent,setAdjacent]=state(false)
 const {pairs,pending}=proposePairs(teams,people,mixed,adjacent)
 const player=p=><div key={p.id}>{p.name.trim()||'Fila '+(people.indexOf(p)+1)} <small>{levelLabel(p.level)||'Sin categoría'}{p.uf?' · UF '+p.uf:''}</small></div>
 return <section className="zone-plan pair-plan">
 <strong>Armar parejas por categoría</strong>
 <p>Primero se agrupan jugadores de la misma categoría, por orden de inscripción. {mixed?'Cada pareja incluye un hombre y una mujer. ':''}Se conservan las parejas y zonas ya armadas.</p>
 <label><input type="checkbox" checked={adjacent} onChange={ev=>setAdjacent(ev.target.checked)}/>Permitir también una categoría de diferencia</label>
 <h3>{pairs.length===1?'1 pareja propuesta':pairs.length+' parejas propuestas'}</h3>
 {pairs.length>0&&<div className="zone-grid">{pairs.map(([a,b],i)=><div key={a.id}>
 <strong>Pareja {i+1}</strong>{player(a)}{player(b)}
 </div>)}</div>}
 {pending.length>0&&<><strong>Quedan sin pareja ({pending.length})</strong>{pending.map(player)}</>}
 {!pairs.length&&<p>No hay coincidencias con este criterio. Podés armar parejas manualmente en la tabla.</p>}
 <div className="manage-tools">
 <button type="button" className="light" onClick={cancel}>Cancelar propuesta</button>
 <button type="button" disabled={!pairs.length} onClick={()=>apply(pairs)}>Aplicar parejas</button>
 </div></section>
}
function ZonePlanner({teams,people,ladderMode,apply,cancel}){
 const [limit,setLimit]=state('4')
 const names=new Map(people.map((p,i)=>[p.id,p.name.trim()||'Fila '+(i+1)]))
 let plan,error
 try{plan=proposeZones(teams,people,Number(limit),ladderMode)}
 catch(err){error=err.message}
 return <section className="zone-plan">
 <label>¿Cuántas parejas querés como máximo por zona?
 <input type="number" inputMode="numeric" min="2" max="64" step={ladderMode?2:1} value={limit}
 onChange={ev=>setLimit(ev.target.value)} onKeyDown={ev=>{if(ev.key==='Enter')ev.preventDefault()}}/></label>
 <small>Se toma la categoría más alta de cada pareja. Si hace falta, se combinan niveles cercanos para que ninguna pareja quede sola. Quienes buscan compañero quedan pendientes.</small>
 {error?<p role="alert">{error}</p>:<>
 <h3>Propuesta · {teams.length} parejas</h3>
 <div className="zone-grid">{plan.map(({zone,entries})=><div key={zone}>
 <strong>Zona {zone} · {entries.length} parejas</strong>
 {entries.map(({team,first,second})=><div key={team.id}>
 {team.ids.map(id=>names.get(id)).join(' / ')} <small>{levelLabel(first)} · {levelLabel(second)}</small>
 </div>)}
 </div>)}</div>
 <small>Al aplicar, se reemplazan las zonas de la tabla. Podés corregirlas antes de guardar.</small>
 </>}
 <div className="manage-tools">
 <button type="button" className="light" onClick={cancel}>Cancelar propuesta</button>
 <button type="button" disabled={!plan} onClick={()=>apply(plan)}>Aplicar propuesta</button>
 </div></section>
}
function MatchPlanner({event,save,back,stale,send,rosterDirty}){
 const [scoring,setScoring]=state(null)
 const [saved,setSaved]=state(null)
 const live=event.status==='live',esc=event.type===types[2]
 const [mode,setMode]=state(event.mode??modes[0])
 const [rounds,setRounds]=state(event.rounds??3)
 const [minutes,setMinutes]=state(matchMinutes(event))
 const [edits,setEdits]=state({})
 const heading=useRef()
 useEffect(()=>{heading.current?.scrollIntoView()},[])
 const e={...event,minutes,rounds:esc?rounds:undefined}
 let error,rows=[],matches=[]
 const teamIndex=new Map(e.teams.map((t,i)=>[t.id,i]))
 try{
  if(!live)e.matches=initialMatches(e.teams,mode,rounds,esc)
  matches=schedule(e)
  rows=matches.map((m,i)=>(m.sets?null:edits[i])??[m.court,m.minute,...m.ids.map(id=>teamIndex.get(id))])
  programMatches(e,rows)
 }catch(err){error=err.message}
 function reset(fn){
  if(Object.keys(edits).length&&!confirm('Se volverán a calcular los partidos y horarios. ¿Continuar?'))return
  setEdits({})
  fn()
 }
 function update(i,k,value){
  const row=rows[i].slice()
  row[k]=value
  setEdits({...edits,[i]:row})
 }
 const latest=matches.at(-1)?.r
 const groups=new Map()
 matches.forEach((m,i)=>{
  if(esc&&m.r!==latest)return
  if(!groups.has(m.zone))groups.set(m.zone,[])
  groups.get(m.zone).push(i)
 })
 function saveProgram(){
  if(error||stale)return
  if(confirm(live?'¿Guardar los cambios de la tabla y actualizar los partidos públicos?':'¿Guardar la tabla, cerrar la inscripción y publicar los partidos? Las zonas quedarán cerradas.'))
   save({mode,rounds,minutes,rows,revision:event.programRevision??0})
 }
 return <div className="program">
 <h2 ref={heading}>{live?'Partidos y resultados':'Armar partidos por zona'}</h2>
 <strong>{e.title} · {e.courts} {e.courts===1?'cancha':'canchas'}</strong>
 <p>Inicio · {date(e,{day:'numeric',month:'long'})} a las {e.time} hs. Incluí el tiempo de cambio de cancha en cada turno.</p>
 {!live&&<div className="program-settings">
 {!esc&&<Select label="¿Cómo se juega en cada zona?" items={modes} value={mode} onChange={ev=>reset(()=>setMode(ev.target.value))}/>}
 {(esc||mode===modes[1])&&<Field label="Rondas" type="number" value={rounds||''} min="1" max={esc?24:63} onChange={ev=>reset(()=>setRounds(+ev.target.value))}/>}
 <Field label="Minutos por turno" type="number" min="5" max="240" value={minutes||''} onChange={ev=>reset(()=>setMinutes(+ev.target.value))}/>
 </div>}
 {live&&<p>Turnos de {minutes} minutos. Al guardar cada resultado se actualizan las posiciones. Los partidos jugados conservan su cancha y horario.</p>}
 {live&&rosterDirty&&<p>Guardá los cambios de inscriptos antes de cargar resultados.</p>}
 {esc&&<p>Escalera · Ronda {latest??1} de {rounds}. Los próximos cruces se generan según los resultados.</p>}
 <div className="manage-tools">
 <button type="button" className="light" onClick={back}>Volver a la tabla</button>
 {Object.keys(edits).length>0&&<button type="button" className="light" onClick={()=>setEdits({})}>Deshacer ajustes</button>}
 </div>
 {[...groups].map(([zone,indices])=><section key={zone}>
 <h3>Zona {zone} · {indices.length} {indices.length===1?'partido':'partidos'}</h3>
 {live&&<div className="zone-positions">
 <strong>Posiciones · {indices.filter(i=>matches[i].sets).length} de {indices.length} partidos jugados{esc?' en esta ronda':''}</strong>
 <Positions e={e} zone={zone}/>
 </div>}
 {indices.map(i=>{
  const m=matches[i],row=rows[i]
  const eligible=e.teams.filter(t=>t.zone===zone&&(!esc||matches.some(x=>x.r===latest&&x.ids.includes(t.id))))
  return <div key={i} className="game-row">
  <b>Partido {i+1} · Ronda {m.r}{m.sets?' · Jugado':''}</b>
  {[0,1].map(j=><label key={j}>Pareja {j+1}
   <select disabled={!!m.sets||scoring===i} value={row[j+2]} onChange={ev=>update(i,j+2,+ev.target.value)}>
    {eligible.map(t=><option key={t.id} value={teamIndex.get(t.id)}>{m.playedNames&&m.ids[j]===t.id?m.playedNames[j]:t.name}</option>)}
   </select></label>)}
  <label>Cancha<select disabled={!!m.sets||scoring===i} value={row[0]} onChange={ev=>update(i,0,+ev.target.value)}>
  {Array.from({length:Math.max(e.courts,row[0])},(_,j)=><option key={j}>{j+1}</option>)}</select></label>
  <label>Fecha y hora<input required type="datetime-local" min={matchDate(e,0)} disabled={!!m.sets||scoring===i}
   value={Number.isFinite(row[1])?matchDate(e,row[1]):''} onChange={ev=>update(i,1,(Date.parse(ev.target.value+'Z')-Date.parse(matchDate(e,0)+'Z'))/60000)}/></label>
  {live&&<div className="match-score">
   {m.sets&&<strong>{m.sets.map(set=>set.join('–')).join(' · ')}</strong>}
   {saved===i&&<span role="status">Resultado guardado · Posiciones actualizadas</span>}
   {scoring===i?<ScoreEditor e={e} m={m} i={i} send={send} close={done=>{setScoring(null);if(done)setSaved(i)}} />:
    <button type="button" className="light" disabled={stale||rosterDirty||scoring!==null||!!edits[i]&&!m.sets} onClick={()=>{setSaved(null);setScoring(i)}}>{m.sets?'Corregir resultado':'Cargar resultado'}</button>}
   {edits[i]&&<small>{m.sets?'Ya se cargó un resultado. Se mantiene la programación publicada.':'Guardá la programación para cargar el resultado de este partido.'}</small>}
  </div>}
  </div>
 })}
 </section>)}
 {(error||stale)&&<p className="error" role="alert">{stale?'El torneo cambió. Volvé a abrir la tabla.':error}</p>}
 <button type="button" onClick={saveProgram} disabled={!!error||stale||scoring!==null}>{live?'Guardar programación':'Publicar partidos'}</button>
 </div>
}
function Batch({e,send,back,pendingZones,onSaved}){
 const [planning,setPlanning]=state(false)
 const [previous,setPrevious]=state(null)
 const [order,sortBy]=state('default')
 const [zones,setZones]=state(pendingZones)
 const zoneOf=t=>zones[t.id]??t.zone??''
 const [base]=state(e)
 const [people,setPeople]=state(base.people)
 const [groups,setGroups]=state([])
 const [history,setHistory]=state([])
 const serial=useRef(0)
 const heading=useRef()
 useEffect(()=>{heading.current?.scrollIntoView()},[])
 const setup=['open','closed'].includes(e.status)
 const mixed=e.category==='Mixto'
 const left=e.capacity-people.length
 const original=currentTeams(base)
 const key=tableKey(base)
 const stale=tableKey(e)!==key
 const changes=people.slice(0,base.count).flatMap((p,i)=>p===base.people[i]?[]:[[i,p]])
 const dirty=!!(changes.length||groups.length||history.length||original.some(t=>zoneOf(t)!==t.zone))
 function field(i,k,v){
  setPeople(people.map((p,j)=>i===j?{...p,[k]:v}:p))
 }
 function add(size){
  const id=++serial.current
  const players=Array.from({length:size},(_,i)=>({id:'new-'+id+'-'+i,name:'',uf:'',phone:'',gender:e.category==='Damas'||mixed&&i?'Mujer':'Hombre',level:''}))
  const ids=players.map(p=>p.id)
  setGroups([...groups,{id,ids}])
  setPeople([...people,...players])
 }
 const initial=[...original,...groups.filter(g=>g.ids.length===2).map(g=>({...g,zone:''}))]
 const active=history.reduce((teams,[i,j],step)=>{
  const plan=partnerPlan({...base,people,teams},people[i].id,people[j]?.id??'')
  return applyPartners({teams},plan,()=>'team-'+step+'-'+people[i].id+'-'+people[j]?.id)
 },initial)
 const assignments=new Map(active.flatMap(t=>t.ids.map(id=>[id,t])))
 const pending=new Set(e.matches.filter(m=>!m.sets).flatMap(m=>m.ids))
 const byId=new Map(people.map((p,i)=>[p.id,i]))
 // Keep player indices stable for edits and swaps, independent of display order.
 const blocks=people.flatMap((player,i)=>{
  const team=assignments.get(player.id)
  const indices=team?team.ids.map(id=>byId.get(id)).sort((a,b)=>a-b):[i]
  if(indices[0]!==i)return []
  const levels=indices.map(n=>people[n].level||0).sort((a,b)=>a-b)
  return [{team,indices,levels}]
 })
 const counts=new Map(),unassigned=[],singles=[]
 for(const block of blocks){
  const zone=block.team?zoneOf(block.team).trim().toUpperCase():''
  block.zone=zone
  if(!block.team)singles.push(block)
  else if(!zone)unassigned.push(block)
  else counts.set(zone,(counts.get(zone)??0)+1)
 }
 const compareZone=(a,b)=>a.localeCompare(b,'es',{numeric:true})
 const byZone=order==='zoneAsc'||order==='zoneDesc'
 if(byZone)blocks.sort((a,b)=>{
  const rank=x=>x.zone?0:x.team?1:2
  return rank(a)-rank(b)||(order==='zoneAsc'?1:-1)*compareZone(a.zone,b.zone)
 })
 else if(order!=='default')blocks.sort((a,b)=>{
  const [x,y=x]=a.levels,[u,v=u]=b.levels
  if(!x||!u)return Number(!x)-Number(!u)
  return (order==='asc'?1:-1)*(x-u||y-v)
 })
 const partner=id=>assignments.get(id)?.ids.find(x=>x!==id)??''
 const label=id=>{
  const i=byId.get(id),p=people[i]
  return p?(p.name||'Fila '+(i+1))+(p.uf?' · UF '+p.uf:''):'Sin pareja'
 }
 function swap(i,next){
  setHistory([...history,[i,byId.get(next)??-1]])
 }
 function remove(group){
  if(history.length&&!confirm('Al quitar esta inscripción se desharán los cambios de pareja sin guardar. ¿Continuar?'))return
  setHistory([])
  setGroups(groups.filter(g=>g!==group))
  setPeople(people.filter(p=>!group.ids.includes(p.id)))
 }
 async function save(ev){
  ev.preventDefault()
  if(planning)return
  if(history.length&&e.matches.length&&!confirm('¿Cambiar las parejas para los partidos pendientes? Se conservan los resultados cargados.'))return
  persist()
 }
 async function persist(program){
  const rows=groups.map(g=>g.ids.map(id=>people[byId.get(id)]))
  const allocation=setup?active.map(t=>[...t.ids.map(id=>byId.get(id)),zoneOf(t)]):undefined
  if(await send({action:'saveTable',program,key,edits:changes,groups:rows,swaps:history,zones:allocation}))onSaved()
 }
 if(planning==='matches'){
  const teams=(setup?active:base.teams.map(t=>active.find(x=>x.id===t.id)??t)).map(t=>({...t,zone:zoneOf(t).trim().toUpperCase(),name:t.ids.map(id=>people[byId.get(id)].name).join(' / ')}))
  return <MatchPlanner event={{...(stale?base:e),people,teams}} save={persist} back={()=>setPlanning(false)} stale={stale} send={send} rosterDirty={dirty}/>
 }
 return <form className="batch" onSubmit={save}>
 <h2 ref={heading}>Tabla de inscriptos</h2>
 <strong>{e.title} · {e.category}</strong>
 <p>{base.count} inscriptos · {people.length-base.count} nuevos · {left} lugares libres</p>
 {setup&&e.required&&<small>Este torneo exige inscripción en pareja.</small>}
 {e.status==='closed'&&<small>La inscripción pública seguirá cerrada.</small>}
 {e.status==='live'&&<small>Solo podés intercambiar parejas de la misma zona con partidos pendientes{e.rounds?' en esta ronda':''}. Se mantienen los resultados y puntos.</small>}
 {stale&&<p className="error">La lista cambió. Volvé a abrir la tabla antes de guardar.</p>}
 {(setup||e.status==='live')&&people.length>0&&!planning&&<div className="manage-tools">
 <button type="button" disabled={stale||!!singles.length||!!unassigned.length||active.length<2} onClick={ev=>{if(ev.currentTarget.form.reportValidity())setPlanning('matches')}}>{setup?'Armar partidos por zona':'Partidos y resultados'}</button>
 {setup&&<>
 {singles.length>0&&<button type="button" onClick={()=>setPlanning('pairs')}>Armar parejas por categoría</button>}
 <button type="button" onClick={()=>setPlanning('zones')}>Armar zonas por categoría</button>
 {previous&&<button className="light" type="button" onClick={()=>{setZones(previous.zones);sortBy(previous.order);setPrevious(null)}}>Restaurar zonas anteriores</button>}
 </>}
 </div>}
 {setup&&!planning&&(singles.length>0||unassigned.length>0||active.length<2)&&<small>Para armar partidos, completá al menos dos parejas y asignales zona a todas.</small>}
 {planning==='pairs'&&<PairPlanner teams={active} people={people} mixed={mixed}
 cancel={()=>setPlanning(false)} apply={pairs=>{
  setHistory([...history,...pairs.map(([a,b])=>[byId.get(a.id),byId.get(b.id)])])
  setPlanning(false)
 }}/>}
 {planning==='zones'&&<ZonePlanner teams={active} people={people} ladderMode={e.type===types[2]}
 cancel={()=>setPlanning(false)} apply={plan=>{
  const next={...zones}
  for(const {zone,entries} of plan)for(const {team} of entries)next[team.id]=zone
  setPrevious({zones,order})
  setZones(next)
  sortBy('zoneAsc')
  setPlanning(false)
 }}/>}
 {people.length>0&&<section className="zone-summary">
 <strong>Parejas por zona</strong>
 <div className="zone-counts">{[...counts].sort(([a],[b])=>compareZone(a,b)).map(([zone,n])=>
  <span key={zone}>Zona {zone} · {n} {n===1?'pareja':'parejas'}</span>)}
 {!counts.size&&<small>Todavía no hay zonas asignadas.</small>}</div>
 {[[unassigned,'Sin zona'],[singles,'Sin pareja']].map(([items,title])=><div key={title} className="zone-pending">
  <b>{title} ({items.length})</b>
  {items.map(({indices,team})=><button type="button" className="link" key={indices[0]} onClick={ev=>{
   const row=ev.currentTarget.form.elements.namedItem(indices[0]+'-name').closest('tbody')
   const target=row.querySelector(team?'.team-zone input':'.partner select')
   row.scrollIntoView({block:'center'})
   target.focus({preventScroll:true})
  }}>{indices.map(i=>people[i].name.trim()||'Fila '+(i+1)).join(' / ')}</button>)}
 </div>)}
 </section>}
 {people.length>0&&<div className="table-order">
 <label>Ordenar por<select value={order} onChange={ev=>sortBy(ev.target.value)}>
 <option value="default">Orden de inscripción</option>
 <option value="zoneAsc">Zona · A a Z</option><option value="zoneDesc">Zona · Z a A</option>
 <option value="asc">Categoría · 4ta a 7ma</option><option value="desc">Categoría · 7ma a 4ta</option>
 </select></label>
 <small>{byZone?'Las parejas sin zona y los jugadores sin pareja aparecen al final. ':order!=='default'?'Se usa la categoría más alta de la pareja. ':''}{setup?'Escribí la misma zona para las parejas que jugarán entre sí.':'Las zonas ya están publicadas.'}</small>
 </div>}
 {people.length>0&&<table>
 <thead><tr>{['N.º','Nombre y apellido','UF','Celular',...(mixed?['Género']:[]),'Categoría','Pareja','Zona',''].map(h=><th key={h}>{h}</th>)}</tr></thead>
 {blocks.map(({team,indices})=><tbody key={people[indices[0]].id}>
 {indices.map((i,row)=>{
  const p=people[i]
  const current=partner(p.id)
  const group=groups.find(g=>g.ids[0]===p.id)
  const changed=partnerOf(initial,p.id)!==current
  const was=partnerOf(initial,p.id)
  const options=people.filter(q=>{
   if(q.id===current)return true
   if(q===p||mixed&&q.gender===p.gender)return false
   const a=assignments.get(p.id),b=assignments.get(q.id)
   if(!setup&&(e.status!=='live'||!a||!b||a.zone!==b.zone||!pending.has(a.id)||!pending.has(b.id)))return false
   if(e.required&&!a&&b)return false
   return !mixed||!a||!b||people[byId.get(current)].gender!==people[byId.get(partner(q.id))].gender
  })
  const single=!current||setup&&!e.required
  const props=k=>({name:i+'-'+k,value:p[k]??'',onChange:ev=>field(i,k,k==='level'?Number(ev.target.value):ev.target.value)})
  return <tr key={p.id} className={changed||p!==base.people[i]?'modified':''}>
  <th scope="row">{i+1}{i>=base.count&&<small>Alta</small>}</th>
  {['Nombre y apellido','UF','Celular'].map((label,j)=><td key={label}><label><span>{label}</span>
   <input aria-label={label} {...props(['name','uf','phone'][j])} required minLength={j===0?3:1} maxLength={[60,15,28][j]} type={j===2?'tel':'text'}/>
  </label></td>)}
  {mixed&&<td><label><span>Género</span><select aria-label="Género" {...props('gender')}><option>Hombre</option><option>Mujer</option></select></label></td>}
  <td><label><span>Categoría</span><select required={p!==base.people[i]} aria-label="Categoría" {...props('level')}>
   <option value="" disabled>Elegir</option>{e.levels.map(n=><option value={n} key={n}>{levelLabel(n)}</option>)}
  </select></label></td>
  <td className="partner"><label><span>Pareja</span><select aria-label="Pareja" value={current} disabled={options.length+Number(single)<2} onChange={ev=>swap(i,ev.target.value)}>
   {single&&<option value="">Sin pareja</option>}
   {options.map(q=><option key={q.id} value={q.id}>{label(q.id)}</option>)}
  </select></label>{changed&&<small>Antes · {label(was)}</small>}</td>
  {row===0&&<td rowSpan={indices.length} className="team-zone">{team?<label><span>Zona de la pareja</span>
   <input aria-label={'Zona de '+indices.map(n=>people[n].name||'Fila '+(n+1)).join(' / ')} value={zoneOf(team)} placeholder="Sin zona" maxLength={24} readOnly={!setup}
    onChange={ev=>setZones({...zones,[team.id]:ev.target.value.toUpperCase()})}/></label>:'—'}</td>}
  <td>{group&&<button className="link" type="button" aria-label={'Quitar inscripción '+(i+1)} onClick={()=>remove(group)}><Trash2/></button>}</td>
  </tr>
 })}</tbody>)}
 </table>}
 {history.length>0&&<button className="light" type="button" onClick={()=>setHistory(history.slice(0,-1))}>Deshacer último cambio de pareja</button>}
 {setup&&<div className="manage-tools">
 {!e.required&&<button type="button" className="light" disabled={left<1} onClick={()=>add(1)}><Plus/>Agregar individual</button>}
 <button type="button" className="light" disabled={left<2} onClick={()=>add(2)}><Plus/>Agregar pareja</button>
 </div>}
 {dirty&&<button disabled={planning||stale||left<0}>Guardar cambios</button>}
 <button className="light" type="button" onClick={back}>Volver sin guardar</button>
 </form>
}
function Manage({e,send,admin,invite,edit,clearError}){
 const [editing,setEditing]=state(null)
 const list=useRef(),returning=useRef(false)
 const active=currentTeams(e)
 useEffect(()=>{if(!editing&&returning.current){list.current?.scrollIntoView();returning.current=false}},[editing])
 function back(){clearError();returning.current=true;setEditing(null)}
 const [mode,M]=state(modes[0]),[rounds,R]=state(3),[zones,Z]=state({})
 const free=e.people.filter(p=>!e.teams.some(t=>t.ids.includes(p.id)))
 const esc=e.type===types[2]
 const zoneMap=Object.fromEntries(e.teams.map(t=>[t.id,zones[t.id]??t.zone??'']))
 let estimate,valid=false
 try{
 const teams=e.teams.map(t=>({...t,zone:zoneMap[t.id].trim().toUpperCase()}))
 if(teams.some(t=>!t.zone))throw Error('Ingresá la zona de cada pareja.')
 if(esc){
  if(!Number.isInteger(rounds)||rounds<1||rounds>24)throw Error('Elegí entre 1 y 24 rondas.')
  for(const z of new Set(teams.map(t=>t.zone))){
   if(teams.filter(t=>t.zone===z).length%2)throw Error('La zona '+z+' necesita una cantidad par de parejas.')
  }
 }
 const slots=esc?Math.ceil(teams.length/2/e.courts)*rounds:schedule({...e,matches:fixture(teams,mode,rounds)}).at(-1)?.slot
 valid=Boolean(slots)
 if(slots)estimate=slots+' turnos · aprox. '+slots*matchMinutes(e)+' min con cambios de cancha'
 }catch(err){estimate=err.message}
 const setup=['open','closed'].includes(e.status)
 if(editing==="raffle")return <Raffle e={e} send={send} back={()=>{clearError();setEditing(null)}}/>
 if(editing==="quick")return <QuickScores e={e} send={send} clearError={clearError} back={()=>{clearError();setEditing(null)}}/>
 if(editing==="batch")return <Batch e={e} send={send} back={back} pendingZones={zones} onSaved={()=>{Z({});back()}}/>
 if(editing)return <EditPlayer e={e} player={editing} send={send} back={back}/>
 return <><div className="manage-tools">
 {e.status==='live'&&<button onClick={()=>{clearError();setEditing("quick")}}>Carga rápida</button>}
 {['live','done'].includes(e.status)&&<button className="light" onClick={()=>{clearError();setEditing("raffle")}}><Gift/>Sorteo</button>}
 {e.status!=='cancelled'&&<button onClick={edit}><Pencil/>Editar torneo</button>}
 {e.status!=="cancelled"&&<button onClick={()=>{clearError();setEditing("batch")}}><Users/>Tabla de inscriptos</button>}
 <button className="light" onClick={()=>list.current.scrollIntoView()}><Users/>Inscriptos ({e.count})</button>
 </div>
 {e.matches.length?<Board e={e} send={send}/>:<Details e={e}/>}
 {admin&&e.status==='done'&&<button onClick={()=>send({action:'correct'})}>Reabrir resultados</button>}
 {canInvite(e)&&<button onClick={invite}><Share2/>Invitación por WhatsApp</button>}
 {setup&&<button className="light" onClick={()=>send({action:e.status==='open'?'close':'reopen'})}>{e.status==='open'?'Cerrar inscripción y armar zonas':'Reabrir inscripción'}</button>}
 {e.status==='closed'&&<>
 {esc&&e.count%4!==0&&<p role="alert">Faltan {4-e.count%4} para completar un grupo de cuatro. Reabrí la inscripción o ajustá las bajas antes de publicar.</p>}
 {free.length>0&&<form onSubmit={ev=>{ev.preventDefault();send({action:'pair',ids:new FormData(ev.target).getAll('player')})}}>
 <h3>Sin pareja · elegí dos</h3>{free.map(p=><label key={p.id}><input type="checkbox" value={p.id} name="player"/>{p.name} · {p.gender} · {levelLabel(p.level)||'Sin categoría'}</label>)}
 <button>Formar pareja</button></form>}
 <h3>Parejas y zonas por nivel</h3><p>Usá el mismo nombre de zona para quienes van a jugar entre sí.</p>
 {e.teams.map(t=><div key={t.id} className="line"><span>{t.name}<br/><small>{t.ids.map(id=>levelLabel(e.people.find(p=>p.id===id)?.level)||'Sin categoría').join(' / ')}</small><button className="link" onClick={()=>send({action:'split',team:t.id})}>Separar</button></span><input aria-label={'Zona de '+t.name} style={{width:105}} maxLength={24} placeholder="Sin zona" value={zoneMap[t.id]} onChange={ev=>Z({...zones,[t.id]:ev.target.value})}/></div>)}
 {!free.length&&e.teams.length>=2&&<section>
 {esc?<b>Escalera por ranking individual</b>:<Select label="¿Cómo se juega en cada zona?" items={modes} value={mode} onChange={ev=>M(ev.target.value)}/>}
 {(esc||mode===modes[1])&&<Field label="Rondas" type="number" min="1" max="24" value={rounds} onChange={ev=>R(+ev.target.value)}/>}
 <p>{esc?'Usá una cantidad par de parejas por zona. Cada victoria suma 3 puntos individuales.':mode===modes[0]?'Cada victoria suma 3 puntos.':'Cada game ganado suma un punto. Usá zonas pares para reducir rondas.'}</p>
 <b>{estimate}</b><button disabled={!valid} onClick={()=>confirm('¿Publicar los cruces? Las zonas quedarán cerradas.')&&send({action:'start',mode,rounds,zones:zoneMap})}>Publicar partidos</button></section>}
 </>}
 <h3 ref={list}>Inscriptos ({e.count}/{e.capacity})</h3>
 {e.people.map(p=>{
 const partnerId=partnerOf(active,p.id)
 const companion=e.people.find(x=>x.id===partnerId)
 return <div className="line participant" key={p.id}><span><b>{p.name}</b> · {levelLabel(p.level)||'Sin categoría'}<br/>
 <small>UF {p.uf} · <a href={'tel:'+p.phone}>{p.phone}</a><br/>{companion?'Con '+companion.name:'Sin pareja'}</small></span>
 {e.status!=='cancelled'&&<button className="link" aria-label={'Editar a '+p.name} onClick={()=>{clearError();setEditing(p)}}><Pencil/>Editar</button>}
 {setup&&<button aria-label="Dar de baja" className="link" onClick={()=>confirm('¿Dar de baja a '+p.name+(e.required?' y su pareja':'')+'?')&&send({action:'remove',player:p.id})}><Trash2/></button>}</div>
 })}
 {setup&&admin&&<button className="light" onClick={()=>confirm('¿Cancelar este evento?')&&send({action:'cancel'})}>Cancelar evento</button>}</>
}
function App(){
 const [data,D]=state({events:[]}),[page,P]=state(0),[modal,A]=state(''),[id,I]=state(''),[error,F]=state(''),[busy,B]=state(false),[filter,H]=state('Todas las categorías'),[kind,K]=state('Todos los eventos')
 const {events,role,local}=data,admin=role==='admin'
 const seq=useRef(0)
 const initialEvent=useRef(new URLSearchParams(location.search).get('evento'))
 function open(name='',event){F('');A(name);I(event?.id)}
 async function send(b){
  const n=++seq.current
  if(b){F('');B(true)}
  try{
   const res=await fetch('/api/club',b?{method:'POST',headers:{'Content-Type':'application/json','X-Club':'1'},body:JSON.stringify({id,...b})}:{})
   const d=await res.json()
   if(d.error)throw Error(d.error)
   if(n!==seq.current)return
   D(d)
   if(initialEvent.current){
    const target=d.events.find(x=>x.id===initialEvent.current)
    initialEvent.current=null
    const current=new URL(location.href)
    current.searchParams.delete('evento')
    history.replaceState(history.state,'',current)
    if(target)open(target.matches.length?'board':'register',target)
    else F('No se encontró el evento de la invitación.')
   }
   if(b){
    if(b.action==='register')open('success')
    if(['create','login','logout'].includes(b.action)){open();P(b.action==='logout'?0:2);H('Todas las categorías');K('Todos los eventos')}
   }
   return true
  }catch(err){F(err.message||'No se pudo conectar. Intentá otra vez.')}
  finally{if(b)B(false)}
 }
 useEffect(()=>{if(!busy){send();const t=setInterval(()=>send(),12000);return()=>clearInterval(t)}},[busy])
 const e=events.find(x=>x.id===id)
 const list=events.filter(x=>(page===2|| (page===1?x.matches.length:['open','closed'].includes(x.status)&&!expired(x)))&&(!categories.includes(filter)||filter===x.category)&&(!types.includes(kind)||kind===x.type)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)*(page===0?1:-1))
 const nav=['Eventos','Resultados',...(role?['Gestión']:[])]
 return <><header><div className="wrap bar"><img src="/logo.jpg" alt="Campo Chico Country Club"/><strong className="brand">Pádel</strong><nav>{nav.map((v,i)=><button key={v} className={page===i?'active':''} onClick={()=>{P(i);H('Todas las categorías');K('Todos los eventos')}}>{i===0?<CalendarDays/>:i===1?<Trophy/>:<SlidersHorizontal/>}{v}</button>)}</nav>
 <button className="light access" onClick={()=>role?send({action:'logout'}):open('login')}>{role?<LogOut/>:<UserRound/>}{role?'Salir · '+role:'Acceso staff'}</button></div></header>
 <main className="wrap">
 {page===0&&<div className="hero"><div className="eyebrow"><span/> CAMPO CHICO COUNTRY CLUB</div><h1>Pádel <em>Campo Chico</em></h1><p>Inscribite a los torneos internos y seguí los resultados.</p></div>}
 <div className="toolbar"><h2>{['Próximos eventos','Resultados','Gestión de eventos'][page]}</h2>
 <div className="filters"><Select items={['Todos los eventos',...types]} name="Tipo de evento" value={kind} onChange={ev=>K(ev.target.value)}/><Select items={['Todas las categorías',...categories]} name="Categoría" value={filter} onChange={ev=>H(ev.target.value)}/></div>
 {page===2&&admin&&<button onClick={()=>open('create')}><Plus/>Nuevo evento</button>}</div>
 {error&&!modal&&<p className="error">{error}</p>}
 {!list.length&&<section>{data.local===undefined?'Cargando eventos…':'No hay eventos para mostrar.'}</section>}
 {list.map(x=>{
 const full=x.count===x.capacity,can=x.status==='open'&&!full&&!expired(x)
 return <article key={x.id}>
 <div className="date"><strong>{x.date.slice(-2)}</strong>{date(x,{month:'short'}).replace('.','')}</div>
 <div className="info"><div className="title"><h3>{x.title}</h3><small className={'tag c'+categories.indexOf(x.category)}>{x.category}</small><small>{levelSummary(x)}</small></div>
 <div className="meta"><span><Clock3/>{date(x,{weekday:'long'})} · {x.time} hs</span><span><Users/>{x.required?'En pareja':'Individual o pareja'}</span><span>{price(x)}</span></div></div>
 <div className="capacity">{page===0?<><div><b>{x.count}/{x.capacity}</b> inscriptos</div><progress value={x.count} max={x.capacity}/></>:<b>{labels[x.status]}</b>}
 {page===2&&role&&x.status==='live'&&<button className="link view-list quick-entry" onClick={()=>open('quick',x)}><CheckCircle2/>Carga rápida</button>}
 {page===2&&role&&x.status!=='cancelled'&&<button className="link view-list" aria-label={'Editar torneo '+x.title} onClick={()=>open('edit',x)}><Pencil/>Editar torneo</button>}
 {page!==2&&x.roster&&<button className="link view-list" onClick={()=>open('roster',x)}>Ver inscriptos</button>}</div>
 <button onClick={()=>open(['register','board','manage'][page],x)}>{page===2?'Gestionar':page===1?'Resultados':can?'Inscribirme':'Ver detalle'} <ArrowRight/></button></article>
 })}
 <footer>Campo Chico Country Club · Pádel {local&&' · Entorno local con eventos de ejemplo'}</footer>
 </main>
 {modal&&<Modal key={modal} close={()=>open()} busy={busy} error={error}>
 {modal==='login'&&<form onSubmit={ev=>{ev.preventDefault();send({action:'login',...values(ev.target)})}}><h2>Acceso staff</h2><Select label="Usuario" name="user" items={['admin','organizador']}/><Field label="Contraseña" name="password" type="password" autoComplete="current-password"/><button><LockKeyhole/>Ingresar</button></form>}
 {modal==='success'&&<><CheckCircle2/><h2>¡Inscripción confirmada!</h2><p>Tu inscripción quedó registrada. Consultá los cruces en Resultados cuando se publiquen.</p><button onClick={()=>open()}>Volver a eventos</button></>}
 {modal==='create'&&admin&&<Create send={send}/>}
 {modal==='register'&&e&&<Register e={e} send={send}/>}
 {modal==='board'&&e&&<Board e={e}/>}
 {modal==='roster'&&e&&<Roster e={e}/>}
 {modal==='edit'&&e&&role&&<Edit admin={admin} e={e} send={send} back={()=>open('manage',e)}/>}
 {modal==='quick'&&e&&role&&<QuickScores e={e} send={send} clearError={()=>F('')} back={()=>open('manage',e)}/>}
 {modal==='manage'&&e&&role&&<Manage e={e} send={send} admin={admin} clearError={()=>F('')} invite={()=>open('invite',e)} edit={()=>open('edit',e)}/>}
 {modal==='invite'&&e&&role&&(canInvite(e)?<Invitation e={e} local={local} ai={data.ai} back={()=>open('manage',e)}/>:<p>La inscripción ya no está disponible.</p>)}
 </Modal>}</>
}
createRoot(document.querySelector('#root')).render(<App/>)
