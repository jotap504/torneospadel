import React,{useState,useEffect} from 'react'
import {Share2,Download,Copy,RefreshCw,Sparkles} from 'lucide-react'
import {format,levelSummary} from './rules.mjs'

async function picture(src){
 const image=new Image()
 image.src=src
 await image.decode()
 return image
}
const font=size=>'800 '+size+'px "Manrope Variable",sans-serif'
async function poster(src,title,category,date,time,entry,price,prize){
 const [photo,logo]=await Promise.all([picture(src),picture('/logo.jpg'),document.fonts.load(font(80),'Pádel')])
 const canvas=document.createElement('canvas')
 canvas.width=1080
 canvas.height=1350
 const ctx=canvas.getContext('2d')
 const green='#00392e',lime='#dbff6a',white='#ffffff'
 function rect(color,x,y,w,h){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
 function text(value,y,size,color=white,x=66,width=948){
  ctx.font=font(size)
  ctx.fillStyle=color
  ctx.fillText(value,x,y,width)
 }
 rect(green,0,0,1080,1350)
 const scale=Math.max(1080/photo.width,610/photo.height)
 ctx.save()
 ctx.beginPath()
 ctx.rect(0,0,1080,610)
 ctx.clip()
 ctx.drawImage(photo,(1080-photo.width*scale)*(src==='/padel.png'?.79:.5),(610-photo.height*scale)/2,photo.width*scale,photo.height*scale)
 ctx.restore()
 const shade=ctx.createLinearGradient(0,300,0,610)
 shade.addColorStop(0,'#00392e00')
 shade.addColorStop(1,green)
 rect(shade,0,300,1080,310)
 rect(white,66,0,174,181)
 ctx.drawImage(logo,76,12,154,154)
 rect(lime,66,553,55,7)
 text('PÁDEL   /   '+category.toUpperCase(),570,34,lime,143,870)
 // Fit long event names in a bounded three-line space.
 let lines,size
 for(size=104;size>=36;size-=2){
  ctx.font=font(size)
  lines=['']
  for(const word of title.trim().split(/\s+/)){
   const line=(lines.at(-1)+' '+word).trim()
   if(lines.at(-1)&&ctx.measureText(line).width>948)lines.push(word)
   else lines[lines.length-1]=line
  }
  if(lines.length*size*1.08<=205&&lines.every(v=>ctx.measureText(v).width<=948))break
 }
 lines.forEach((line,i)=>text(line,785-(lines.length-1-i)*size*1.08,size))
 rect(lime,0,848,1080,134)
 text(date,934,49,green,66,655)
 rect('#98bc42',745,880,3,70)
 text(time+' hs',934,48,green,786,230)
 text(entry,1062,42)
 text(price,1130,42,lime)
 if(prize)text(prize.length>50?'Premios y beneficios en la convocatoria':prize,1190,34)
 rect('#487266',66,1235,948,2)
 text('CAMPO CHICO COUNTRY CLUB',1304,30,white,66,530)
 text('¡ANOTATE!',1304,36,lime,818,196)
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.94))
 if(!blob)throw Error()
 return new File([blob],'Campo-Chico-'+title.replace(/[^\p{L}\d]+/gu,'-')+'.jpg',{type:blob.type})
}

export default function Invitation({e,ai,local,back}){
 const [src,setSrc]=useState(e.category==='Damas'?'/padel.png':'/invitacion.png')
 const [item,setItem]=useState(null),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false)
 const date=new Date(e.date+'T12:00').toLocaleDateString('es-AR',{weekday:'long',day:'numeric',month:'long'})
 const day=date[0].toUpperCase()+date.slice(1)
 const entry=e.required?'Inscripción en pareja':'Inscripción individual o en pareja'
 const price=e.cost?'$'+e.cost.toLocaleString('es-AR')+' por persona':'Actividad gratuita'
 const link=local?'':location.origin+'/?evento='+encodeURIComponent(e.id)
 const category=e.category+' · '+levelSummary(e)
 const message=['🎾 *'+e.title+'* · Campo Chico Country Club',e.type+' · '+category,'📅 '+day+' de '+e.date.slice(0,4)+' · '+e.time+' hs',entry+' · '+price,format(e),e.prize&&'🏆 '+e.prize,e.conditions,link&&'Inscribite acá 👉 '+link].filter(Boolean).join('\n')
 useEffect(()=>{
  let active=true,url
  setItem(null)
  poster(src,e.title,category,day,e.time,entry,price,e.prize).then(file=>{
   if(active){url=URL.createObjectURL(file);setItem({file,url})}
  }).catch(()=>{if(active)setNotice('No se pudo armar la imagen. Probá con otro fondo.')})
  return ()=>{active=false;if(url)URL.revokeObjectURL(url)}
 },[src,e.title,category,day,e.time,entry,price,e.prize])
 async function generate(){
  setBusy(true);setNotice('')
  try{
   const r=await fetch('/api/club',{method:'POST',headers:{'Content-Type':'application/json','X-Club':'1'},body:JSON.stringify({action:'poster',id:e.id})})
   const d=await r.json()
   if(!d.image)throw Error()
   setSrc('data:image/jpeg;base64,'+d.image)
  }catch{setNotice('La IA no está disponible. Podés usar los fondos incluidos.')}
  finally{setBusy(false)}
 }
 const share={files:item?[item.file]:[],text:message}
 const native=item&&navigator.share&&navigator.canShare?.(share)
 async function shareFile(){
  try{await navigator.share(share)}catch(err){if(err.name!=='AbortError')setNotice('Descargá la imagen y adjuntala al chat de WhatsApp.')}
 }
 return <><h2>Invitación por WhatsApp</h2>
 {item?<img alt={'Invitación a '+e.title} src={item.url} style={{display:'block',width:'min(100%, 328px)',margin:'auto',borderRadius:12}}/>:!notice&&<p>Preparando la invitación…</p>}
 {notice&&<p role="status">{notice}</p>}
 {native&&<button onClick={shareFile}><Share2/>Compartir imagen</button>}
 {item&&<button className={native?'light':''} onClick={()=>{const a=document.createElement('a');a.href=item.url;a.download=item.file.name;a.click()}}><Download/>Descargar imagen</button>}
 <button className="light" onClick={()=>{setNotice('');setSrc(src==='/padel.png'?'/invitacion.png':'/padel.png')}} disabled={busy}><RefreshCw/>Cambiar fondo</button>
 {ai&&<button className="light" onClick={generate} disabled={busy}><Sparkles/>{busy?'Generando…':'Crear otro fondo con IA'}</button>}
 <p>{native?'Elegí WhatsApp al compartir. Si falta el texto, copialo abajo.':'Descargá la imagen y adjuntala en WhatsApp. Podés copiar el texto para acompañarla.'}</p>
 {local&&<p>La invitación local no incluye enlace. Se agregará al publicar la web.</p>}
 <label>Mensaje para el grupo<textarea readOnly rows="5" value={message} onFocus={ev=>ev.target.select()}/></label>
 <button className="light" onClick={async()=>{try{await navigator.clipboard.writeText(message);setNotice('Mensaje copiado.')}catch{setNotice('Seleccioná el mensaje para copiarlo manualmente.')}}}><Copy/>Copiar mensaje</button>
 <a style={{display:'block',textAlign:'center',marginTop:18}} target="_blank" rel="noreferrer" href={'https://wa.me/?text='+encodeURIComponent(message)}>Abrir WhatsApp solo con el texto</a>
 <button className="link" onClick={back}>Volver a gestión</button></>
}
