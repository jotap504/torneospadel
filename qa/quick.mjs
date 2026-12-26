import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {config,keys,player,isolated,modes} from './support.mjs'
import {change} from '../events.mjs'

await isolated(async url=>{
 const db=[]
 change(db,'admin',{action:'create',...config(0,0,0,5,17,false),time:'16:00'})
 const e=db[0],id=e.id
 for(let i=0;i<34;i+=2)change(db,'',{id,action:'register',people:[player(i,e.category),player(i+1,e.category)]})
 change(db,'organizador',{id,action:'close'})
 const zones=Object.fromEntries(e.teams.map((t,i)=>[t.id,i<5?'A':i<11?'B':'C']))
 change(db,'organizador',{id,action:'start',mode:modes[0],zones})
 const grid=['C45 C36 A34 B12 A12','C25 C16 B56 B34 A15','C23 C14 B13 B24 A23','C46 C35 B26 B15 A45','C26 C15 B46 B35 A13','C24 C13 B23 B14 A24','C56 C34 B25 B16 A35','C12 B45 A25 B36 A14']
 grid.forEach((turn,s)=>turn.split(' ').forEach(([zone,a,b],c)=>{
  const teams=e.teams.filter(t=>t.zone===zone)
  const match=e.matches.find(m=>m.ids.includes(teams[a-1].id)&&m.ids.includes(teams[b-1].id))
  match.fixed={court:c+1,slot:s+1,minute:s*20}
 }))
 fs.writeFileSync('eventos.local.json',JSON.stringify(db))
 const exe=process.env.CHROME_PATH||process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-win64/chrome-headless-shell.exe'
 const browser=await chromium.launch(fs.existsSync(exe)?{executablePath:exe}:{})
 try{
  const p=await browser.newPage({viewport:{width:375,height:812}})
  const errors=[]
  p.on('pageerror',err=>errors.push(err.stack))
  p.setDefaultTimeout(8000)
  const button=name=>p.getByRole('button',{name,exact:true}).first()
  const click=name=>button(name).click()
  await p.goto(url)
  await click('Acceso staff')
  await p.locator('[name=user]').selectOption('organizador')
  await p.locator('[name=password]').fill(keys.organizador)
  await click('Ingresar')
  await click('Carga rápida')
  await click('Cancha 5')
  const cards=p.locator('.quick section')
  assert.equal(await cards.count(),8)
  assert.ok(await p.locator('dialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1))
  const time=p.getByLabel('Horario',{exact:true}),status=p.getByLabel('Partidos',{exact:true})
  await time.selectOption({label:'16:20'})
  assert.equal(await cards.count(),1)
  await click('Cargar resultado')
  const record=async(a,b)=>{
   await p.locator('[name="0a"]').fill(a)
   await p.locator('[name="0b"]').fill(b)
   await click('Guardar resultado')
   await p.locator('.quick-saved').waitFor()
  }
  await record('5','3')
  assert.equal(await cards.count(),0)
  assert.equal(await time.inputValue(),'20')
  assert.equal(await button('Cancha 5').getAttribute('aria-pressed'),'true')
  await status.selectOption('played')
  await click('Corregir resultado')
  await record('1','4')
  await time.selectOption('')
  await status.selectOption('pending')
  assert.equal(await cards.count(),7)
  await click('Volver a gestión')
  await click('Sorteo')
  await p.getByLabel('Premio',{exact:true}).fill('Cena para dos')
  p.once('dialog',d=>d.dismiss())
  await click('Sortear y publicar')
  assert.equal(await p.locator('.raffle-results').count(),0)
  p.once('dialog',d=>d.accept())
  await click('Sortear y publicar')
  const winner=await p.locator('.raffle-results strong').innerText()
  assert.ok(e.people.some(person=>person.name===winner.trim()))
  await click('Cerrar')
  await click('Salir · organizador')
  await button('Acceso staff').waitFor()
  await click('Resultados')
  await p.locator('article button').filter({hasText:'Resultados'}).click()
  await p.getByText('Cena para dos',{exact:true}).waitFor()
  assert.equal(await p.locator('.raffle-results strong').innerText(),winner)
  assert.equal(await button('Sortear y publicar').count(),0)
  const pub=(await (await fetch(url+'/api/club')).json()).events[0]
  assert.equal(pub.raffles.length,1)
  assert.equal(pub.raffles[0].count,34)
  assert.equal(pub.matches.filter(m=>m.sets).length,1)
  assert.deepEqual(pub.matches.find(m=>m.fixed.court===5&&m.fixed.slot===2).sets,[[1,4]])
  assert.deepEqual(errors,[])
  console.log('OK móvil: 5 canchas, 40 partidos, filtros, mini tiebreak, corrección, cancelación y sorteo público con 34 participantes')
 }finally{await browser.close()}
})
