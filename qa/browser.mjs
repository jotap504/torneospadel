import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {config,example,keys,player,modes,audit,isolated} from './support.mjs'
const exe=process.env.CHROME_PATH||process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-win64/chrome-headless-shell.exe'
const cases=[
 // event, mode, category, format, courts, zone sizes, rounds, require partner
 [0,0,0,0,1,[3],3,false],
 [0,1,1,2,2,[4],2,true],
 [1,0,2,4,3,[3,2],3,true],
 [1,1,0,1,4,[4,4],2,false],
 [2,0,0,3,1,[4],3,false],
 [2,0,1,0,2,[2,4],3,true],
 [2,0,2,4,3,[6],3,false]
]
await isolated(async (url,reset,root)=>{
 const browser=await chromium.launch(fs.existsSync(exe)?{executablePath:exe}:{})
 try{
 for(const [index,[t,m,c,f,courts,groups,rounds,required]] of cases.entries()){
  reset()
  const pairs=groups.reduce((a,b)=>a+b),e=config(t,c,f,courts,pairs,required)
  const p=await browser.newPage({viewport:{width:index%2?1280:390,height:844}})
  const errors=[]
  p.on('pageerror',err=>errors.push(err.message))
  p.on('dialog',d=>d.accept())
  p.setDefaultTimeout(12000)
  const button=name=>p.getByRole('button',{name,exact:true}).first()
  const click=name=>button(name).click()
  const field=(name,v)=>p.locator('[name="'+name+'"]').fill(String(v))
  const select=(name,v)=>p.locator("dialog").getByLabel(name,{exact:true}).selectOption({label:String(v)})
  const wait=async(name)=>button(name).waitFor()
  const login=async user=>{
   await click('Acceso staff')
   await p.locator('[name=user]').selectOption(user)
   await field('password',keys[user])
   await click('Ingresar')
   await wait('Salir · '+user)
  }
  const state=async()=> (await (await fetch(url+'/api/club')).json()).events[0]
  try{
   await p.goto(url)
   await login('admin')
   await click('Nuevo evento')
   for(const key of ['title','date','time','cost','courts','capacity','conditions','prize'])await field(key,e[key])
   await select('Evento',e.type)
   await select('Categoría',e.category)
   await select('Sets (al mejor de)',e.sets)
   await select('Games por set',e.games)
   if(e.games===4&&!e.mini)await p.locator('[name=mini]').uncheck()
   if(required)await p.locator('[name=required]').check()
   await click('Publicar evento')
   await wait('Gestionar')
   const saved=await state()
   for(const k in e)assert.equal(saved[k],e[k],k)
   if(index===0){
    await click('Editar torneo '+e.title)
    await field('courts',2)
    await field('conditions','Inscripción de 4ta y 5ta')
    await click('4ta')
    await click('5ta')
    await p.locator('[name=showRoster]').check()
    await click('Guardar cambios')
    await wait('Editar torneo')
    const updated=await state()
    assert.deepEqual(updated.levels,[4,5])
    assert.equal(updated.courts,2)
    assert.equal(updated.conditions,'Inscripción de 4ta y 5ta')
    await click('Invitación por WhatsApp')
    const image=p.locator('dialog img')
    await image.waitFor()
    const download=p.waitForEvent('download')
    await click('Descargar imagen')
    assert.equal(await (await download).failure(),null)
    const first=await image.getAttribute('src')
    await click('Cambiar fondo')
    await p.waitForFunction(src=>{const el=document.querySelector('dialog img');return el&&el.src!==src&&el.naturalWidth===1080&&el.naturalHeight===1350},first)
    assert.doesNotMatch(await p.locator('textarea').inputValue(),/127\.0\.0\.1/)
    await click('Volver a gestión')
    await click('Cerrar')
   }
   await click('Salir · admin')
   await wait('Acceso staff')
   if(index===0){
    await p.goto(url+'/?evento='+saved.id)
    await p.waitForSelector('dialog input[name=name0]')
    await click('Cerrar')
    await click('Ver inscriptos')
    await p.getByText('Todavía no hay inscriptos.').waitFor()
    await click('Cerrar')
   }else{
    assert.equal(await button('Ver inscriptos').count(),0)
   }
   // Optional cases combine pair and single registrations.
   const singles=required?0:index===0?pairs*2:4
   const batch=index===3||index===4
   if(batch){
    await login('organizador')
    await click('Editar torneo '+e.title)
    assert.equal(await p.locator('[name=showRoster]').count(),0)
    await field('conditions','Carga por tabla')
    await click('Guardar cambios')
    await click('Tabla de inscriptos')
    assert.equal((await state()).conditions,'Carga por tabla')
    for(let i=0;i<4;i++)await click('Agregar individual')
    await click('Agregar pareja')
    for(let i=0;i<6;i++){
     const a=player(i,e.category),row=p.locator('.batch tbody tr').nth(i)
     for(const k of ['name','uf','phone'])await row.locator('[name$="-'+k+'"]').fill(a[k])
     for(const k of ['level','gender'])await row.locator('[name$="-'+k+'"]').selectOption(String(a[k]))
    }
    assert.ok(await p.locator('dialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1))
    await click('Guardar cambios')
    await wait('Inscriptos (6)')
    await click('Cerrar')
    await click('Salir · organizador')
    await wait('Acceso staff')
   }
   for(let i=batch?6:0;i<e.capacity;){
    const pair=i>=singles
    await click('Inscribirme')
    if(pair&&!required)await p.getByText('Me anoto con pareja').click()
    for(let j=0;j<(pair?2:1);j++){
     const a=player(i++,e.category)
     const choice=p.locator('[name=level'+j+']')
     if(index===0)assert.deepEqual(await choice.locator('option').allTextContents(),['Elegí tu categoría','4ta','5ta'])
     await choice.selectOption(String(index===0?4+a.level%2:a.level))
     for(const k of ['name','uf','phone'])await field(k+j,a[k])
     if(c===0)await p.locator('[name=gender'+j+']').selectOption(a.gender)
    }
    await p.getByText('Acepto las condiciones',{exact:false}).click()
    await click('Confirmar inscripción')
    await click('Volver a eventos')
   }
   await wait('Ver detalle')
   if(index===1){
    await login('admin')
    const before=await (await p.request.get(url+'/api/club')).json()
    await click('Gestionar')
    await click('Editar torneo')
    assert.equal(await p.locator('[name=capacity]').getAttribute('min'),String(e.capacity))
    await field('date','2099-06-20')
    await field('time','18:45')
    await field('capacity',12)
    await field('cost',8500)
    await click('Guardar cambios')
    await wait('Editar torneo')
    const after=await (await p.request.get(url+'/api/club')).json()
    assert.deepEqual(after.events[0].people,before.events[0].people)
    assert.deepEqual(after.events[0].teams,before.events[0].teams)
    await click('Invitación por WhatsApp')
    assert.match(await p.locator('textarea').inputValue(),/20 de junio de 2099 · 18:45 hs[\s\S]*8[.]?500/)
    await click('Cerrar')
    await click('Salir · admin')
    await wait('Inscribirme')
    await p.reload()
    await wait('Inscribirme')
    const savedEdit=await state()
    assert.deepEqual([savedEdit.date,savedEdit.time,savedEdit.cost,savedEdit.count,savedEdit.capacity],['2099-06-20','18:45',8500,8,12])
    assert.match(await p.locator('article').innerText(),/18:45/)
   }
   if(index===0){
    await click('Ver inscriptos')
    assert.equal(await p.locator('ul.roster li').count(),e.capacity)
    await click('Cerrar')
   }
   await login('organizador')
   await click('Gestionar')
   await wait('Cerrar inscripción y armar zonas')
   assert.equal(await button('Editar torneo').count(),1)
   await click('Cerrar inscripción y armar zonas')
   await wait('Reabrir inscripción')
   if(batch){
    await click('Tabla de inscriptos')
    const rows=p.locator('.batch tbody tr')
    assert.equal(await rows.count(),e.capacity)
    const partner=i=>p.locator('.batch tr').filter({has:p.locator('[name="'+i+'-name"]')}).getByLabel('Pareja',{exact:true})
    const people=(await (await p.request.get(url+'/api/club')).json()).events[0].people
    await click('Armar parejas por categoría')
    assert.equal(await button('Aplicar parejas').isDisabled(),true)
    await p.locator('.pair-plan input').check()
    assert.equal(await p.locator('.pair-plan .zone-grid strong').count(),2)
    await click('Cancelar propuesta')
    assert.equal(await partner(0).inputValue(),'')
    await click('Armar parejas por categoría')
    await p.locator('.pair-plan input').check()
    await click('Aplicar parejas')
    assert.equal(await partner(0).inputValue(),people[1].id)
    assert.equal(await partner(2).inputValue(),people[3].id)
    assert.equal(await partner(4).inputValue(),people[5].id)
    await click('Deshacer último cambio de pareja')
    assert.equal(await partner(2).inputValue(),'')
    await rows.first().locator('[name$="-uf"]').fill('977')
    await rows.first().locator('[name$="-level"]').selectOption('7')
    assert.equal(await partner(1).inputValue(),people[0].id)
    await partner(0).selectOption(people[5].id)
    assert.equal(await partner(1).inputValue(),people[4].id)
    await click('Deshacer último cambio de pareja')
    assert.equal(await partner(1).inputValue(),people[0].id)
    await partner(0).selectOption(people[5].id)
    const block=p.locator('.batch tbody').filter({has:p.locator('[name="0-name"]')})
    assert.equal(await block.locator('[name="5-name"]').count(),1)
    await p.getByLabel('Ordenar por').selectOption('asc')
    assert.equal(await block.locator('tr').count(),2)
    const summary=p.locator('.zone-summary')
    assert.match(await summary.innerText(),/Sin pareja \(2\)/)
    assert.match(await summary.innerText(),/Socio 002/)
    assert.match(await summary.innerText(),/Socio 000 \/ Socio 005/)
    await block.locator('.team-zone input').fill('b')
    await p.locator('.batch tbody').filter({has:p.locator('[name="1-name"]')}).locator('.team-zone input').fill('A')
    await p.getByLabel('Ordenar por').selectOption('zoneAsc')
    const zones=p.locator('.batch .team-zone input')
    assert.equal(await zones.first().inputValue(),'A')
    assert.equal(await zones.nth(1).inputValue(),'B')
    await p.getByLabel('Ordenar por').selectOption('zoneDesc')
    assert.equal(await zones.first().inputValue(),'B')
    assert.match(await summary.innerText(),/Zona B · 1 pareja/)
    assert.match(await summary.innerText(),new RegExp('Sin zona \\('+ (e.capacity/2-3)+'\\)'))
    await p.getByLabel('Ordenar por').selectOption('desc')
    assert.equal(await block.locator('.team-zone input').inputValue(),'B')
    await click('Guardar cambios')
    await wait('Reabrir inscripción')
    const updated=(await (await p.request.get(url+'/api/club')).json()).events[0]
    assert.equal(updated.people[0].level,7)
    assert.equal(updated.people[0].uf,'977')
    assert.equal(updated.teams.find(t=>t.ids.includes(people[0].id)).zone,'B')
    await click('Tabla de inscriptos')
    assert.equal(await block.locator('.team-zone input').inputValue(),'B')
    await click('Volver sin guardar')
    assert.ok(updated.teams.some(t=>t.ids.includes(people[1].id)&&t.ids.includes(people[4].id)))
   }
   for(let left=singles-(batch?2:0);left;left-=2){
    const boxes=p.locator('input[name=player]')
    await boxes.nth(0).check()
    await boxes.nth(1).check()
    await click('Formar pareja')
    await p.waitForFunction(n=>document.querySelectorAll('input[name=player]').length===n,left-2)
   }
   await wait('Publicar partidos')
   if(batch){
    await click('Tabla de inscriptos')
    await click('Armar zonas por categoría')
    const limit=p.locator('.zone-plan input')
    await limit.fill('2')
    assert.equal(await p.locator('.zone-grid strong').count(),e.capacity/4)
    await limit.fill('4')
    assert.equal(await p.locator('.zone-grid strong').count(),groups.length)
    await click('Aplicar propuesta')
    await click('Restaurar zonas anteriores')
    assert.equal(await p.locator('.team-zone input').first().inputValue(),'B')
    await click('Armar zonas por categoría')
    await click('Aplicar propuesta')
    const zone=p.locator('.team-zone input').first()
    await zone.fill('X')
    assert.match(await p.locator('.zone-summary').innerText(),/Zona X · 1 pareja/)
    await p.getByLabel('Ordenar por').selectOption('default')
    const edited=p.locator('.team-zone input').filter({visible:true})
    for(const input of await edited.all())if(await input.inputValue()==='X')await input.fill('A')
   }
   let k=0
   if(!batch)for(const [j,size] of groups.entries()){
    for(let a=0;a<size;a++)await p.locator('input[aria-label^="Zona de"]').nth(k++).fill(String.fromCharCode(65+j))
   }
   if(batch){
    const summary=await p.locator('.zone-summary').innerText()
    assert.match(summary,/Sin zona \(0\)/)
    assert.match(summary,/Sin pareja \(0\)/)
    assert.ok(summary.includes('Zona A · '+groups[0]+' parejas'))
    await click('Armar partidos por zona')
   }
   if(t!==2)await select('¿Cómo se juega en cada zona?',modes[m])
   if(t===2||m)await p.getByLabel('Rondas',{exact:true}).fill(String(rounds))
   let first
   if(batch){
    await p.getByLabel('Minutos por turno').fill('25')
    const inputs=p.locator('.game-row input')
    first=await inputs.first().inputValue()
    assert.equal(first,e.date+'T'+e.time)
    assert.ok(await p.locator('dialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1))
    if(index===3){
     await p.locator('.game-row').first().getByLabel('Cancha').selectOption('2')
     assert.ok(await button('Publicar partidos').isDisabled())
     await click('Deshacer ajustes')
    }
    await inputs.first().fill('2099-07-01T21:15')
   }
   await click('Publicar partidos')
   await wait('Cargar resultado')
   if(batch){
    assert.equal((await state()).minutes,25)
    await p.getByText('01/07/2099 · 21:15 hs').waitFor()
    await click('Tabla de inscriptos')
    await click('Partidos y resultados')
    const input=p.locator('.game-row input').first()
    assert.equal(await input.inputValue(),'2099-07-01T21:15')
    await input.fill(first)
    await click('Guardar programación')
    await wait('Cargar resultado')
    assert.equal((await state()).matches[0].fixed.minute,0)
   }
   if(index===1){
    await click('Inscriptos (8)')
    await click('Editar a Socio 000')
    await field('name','Socia actualizada')
    await field('uf','501')
    await field('phone','1199999999')
    await p.locator('select[name=level]').selectOption('7')
    const players=(await (await p.request.get(url+'/api/club')).json()).events[0].people
    await p.locator('select[name=partner]').selectOption(players[2].id)
    await p.getByText('Socia actualizada / Socio 002',{exact:true}).waitFor()
    await p.getByText('Socio 001 / Socio 003',{exact:true}).waitFor()
    await click('Guardar inscripto')
    await wait('Editar a Socia actualizada')
    const saved=(await (await p.request.get(url+'/api/club')).json()).events[0]
    assert.deepEqual(saved.people.map(p=>p.id),players.map(p=>p.id))
    assert.equal(saved.people[0].level,7)
    assert.equal(saved.people[0].phone,'1199999999')
    assert.equal(saved.people[0].uf,'501')
    assert.equal(saved.teams[0].name,'Socia actualizada / Socio 002')
    assert.equal(saved.teams[1].name,'Socio 001 / Socio 003')
   }
   let n=0
   if([0,3,4,6].includes(index)){
    await click('Tabla de inscriptos')
    await click('Partidos y resultados')
    const firstRow=p.locator('.game-row').first()
    const table=p.locator('.zone-positions table').first()
    const other=p.locator('.zone-positions table').nth(1)
    const otherBefore=index===3?await other.innerText():null
    const spectator=index===3?await browser.newPage():null
    if(spectator){
     await spectator.goto(url)
     await spectator.getByRole('button',{name:'Resultados',exact:true}).click()
     await spectator.locator('article button').filter({hasText:'Resultados'}).click()
     await spectator.locator('dialog table').first().waitFor()
     await p.locator('.game-row input').nth(1).fill('2099-05-02T17:15')
    }
    const record=async(reverse)=>{
     await firstRow.getByRole('button',{name:reverse?'Cargar resultado':'Corregir resultado'}).click()
     for(const [j,[a,b]] of example(e,0).entries()){
      await field(j+'a',reverse?b:a)
      await field(j+'b',reverse?a:b)
     }
     await click('Guardar resultado')
     await button('Guardar resultado').waitFor({state:'detached'})
    }
    await record(true)
    const leader=()=>table.locator('tbody tr:first-child td:first-child').textContent()
    const prior=await leader()
    await record(false)
    assert.notEqual(await leader(),prior)
    const updated=await state()
    assert.deepEqual(updated.matches[0].sets,example(e,0))
    assert.equal(await table.locator('tbody tr:first-child td:last-child').textContent(),String(m?e.games:3))
    if(spectator){
     assert.equal(await other.innerText(),otherBefore)
     assert.equal(await p.locator('.game-row input').nth(1).inputValue(),'2099-05-02T17:15')
     const publicTable=spectator.locator('dialog table').first()
     await publicTable.locator('tbody tr:first-child td:last-child').getByText(String(e.games),{exact:true}).waitFor({timeout:22000})
     assert.equal(await publicTable.innerText(),await table.innerText())
     await spectator.close()
     await click('Deshacer ajustes')
    }
    await click('Volver a la tabla')
    await click('Volver sin guardar')
    n++
   }
   while(true){
    while(await button('Cargar resultado').count()){
     await click('Cargar resultado')
     for(const [j,[a,b]] of example(e,n).entries()){
      await field(j+'a',a)
      await field(j+'b',b)
     }
     await click('Guardar resultado')
     await button('Guardar resultado').waitFor({state:'detached'})
     n++
    }
    if(!await button('Generar siguiente ronda').count())break
    await click('Generar siguiente ronda')
    await wait('Cargar resultado')
   }
   await click('Finalizar evento')
   await p.waitForSelector('article:has-text("Finalizado")',{state:'attached'})
   await click('Cerrar')
   await click('Salir · organizador')
   await wait('Acceso staff')
   await p.reload()
   await click('Resultados')
   if(index===0){
    await click('Ver inscriptos')
    assert.equal(await p.locator('ol.roster li').count(),pairs)
    await click('Cerrar')
   }
   await p.locator('article button').filter({hasText:'Resultados'}).click()
   await p.waitForSelector('table td')
   const final=await state()
   assert.equal(final.matches.length,n)
   final.matches.forEach((match,i)=>assert.deepEqual(match.sets,example(e,i)))
   const rows=await p.locator('table').evaluateAll(tables=>tables.map(t=>Array.from(t.tBodies[0].rows,r=>Array.from(r.cells,c=>c.textContent))))
   assert.deepEqual(rows,audit(final,groups,rounds))
   assert.equal(await p.locator('dialog small').count(),n)
   const scores=await p.locator('dialog section:has(small)').evaluateAll(cards=>cards.map(card=>Array.from(card.querySelectorAll('.line b'),b=>b.textContent)))
   assert.deepEqual(scores,final.matches.map(m=>[0,1].map(i=>m.sets.map(set=>set[i]).join('　'))))
   assert.deepEqual(errors,[])
   console.log('OK navegador',index+1,e.type,t===2?'Ranking':modes[m],e.category,courts,'canchas',groups,'zonas',n,'partidos')
  }catch(err){
   console.error('Escenario',index+1,errors,await p.locator('body').innerText().then(s=>s.slice(-700)))
   throw err
  }finally{await p.close()}
 }
 }finally{await browser.close()}
})
