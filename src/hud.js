import { celebration, medal, trophyPaints } from './trophies.js'
import { captionOf } from './murals.js'
import { directionsGuide } from './navigation.js'
import { soundscape } from './sound.js'
import { services } from './services.js'
import {examReport} from './outing.js'
import {radio,stations,isLive} from './radio.js'
import { skies,seasons } from './climate.js'
import { clock, courses } from './race.js'
import { levels, stopLine } from './practice.js'
import { nextControl, phase, along, distance, leftTurnLane } from './rules.js'
import { views, locationOf, toggleSignal, blinking } from './drive.js'
const get = (id) => document.getElementById(id)

const number = new Intl.NumberFormat('es-CL').format

function dial() {
  const point = (speed, r) => {
    const a = (speed - 50) * 0.046
    return [Math.sin(a) * r, -Math.cos(a) * r]
  }
  const arc = `M${point(0, 85)} A85 85 0 1 1 ${point(100, 85)}`
  get('track').setAttribute('d', arc)
  const bar = get('progress')
  bar.setAttribute('d', arc)
  bar.setAttribute('pathLength', 100)
  for (let i = 0; i <= 50; i++) {
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    line.setAttribute('d', `M${point(i * 2, 75)} L${point(i * 2, i % 5 ? 72 : 66)}`)
    line.setAttribute('opacity', i % 5 ? 0.38 : 0.85)
    get('ticks').append(line)
  }
  return (car, world) => {
    const speed = Math.round(Math.abs(car.speed) * 3.6)
    get('leftSignal').classList.toggle('lit', blinking(car, -1))
    get('rightSignal').classList.toggle('lit', blinking(car, 1))
    get('speed').textContent = speed
    get('limit').textContent = car.limit
    get('limit').classList.toggle(
      'over',
      !world.free && speed > car.limit && (!world.night || !!world.patrol),
    )
    get('gear').textContent = car.reverse ? 'R' : car.speed ? 'D' : 'N'
    bar.setAttribute('stroke-dasharray', speed + ' 101')
  }
}

function minimap(data) {
  const c = get('mini').getContext('2d')
  const paths = (items) =>
    items.map((points) => {
      const path = new Path2D()
      points.forEach(([x, y]) => path.lineTo(x, y))
      return path
    })
  const roads = data.roads.map(([, lanes, points]) => ({ lanes, path: paths([points])[0], points }))
  const water = paths(data.river),
    parks = paths(data.parks)
  return (car, trip, world) => {
    c.fillStyle = '#293948'
    c.fillRect(0, 0, 480, 296)
    c.save()
    c.translate(240, 160)
    c.rotate(-car.yaw)
    c.scale(0.84, 0.84)
    c.translate(-car.x, -car.z)
    c.fillStyle = '#366352'
    parks.forEach((p) => c.fill(p))
    c.lineJoin = c.lineCap = 'round'
    c.strokeStyle = '#427fa4'
    c.lineWidth = 46
    water.forEach((p) => c.stroke(p))
    const nearby = roads.filter((r) =>
      r.points.some(([x, z]) => Math.abs(x - car.x) < 480 && Math.abs(z - car.z) < 480),
    )
    for (const pass of [0, 1]) {
      for (const { lanes, path } of nearby) {
        c.strokeStyle = ['#1e2d3a', lanes > 2 ? '#8493a0' : '#5c7080'][pass]
        c.lineWidth = lanes * 3 + 10 - pass * 4
        c.stroke(path)
      }
    }
    for(const stop of world.street.stations){
      if(distance(stop,car)>390)continue
      c.save()
      c.translate(stop.x,stop.z)
      c.rotate(-car.yaw)
      c.fillStyle='#168268'
      c.fillRect(-15,-15,30,30)
      c.fillStyle='white'
      c.font='bold 22px sans-serif'
      c.fillText('B',-8,8)
      c.restore()
    }
    c.beginPath()
    for (const p of trip.route) c.lineTo(p.x, p.z)
    c.strokeStyle = '#162436'
    c.lineWidth = 18
    c.stroke()
    c.strokeStyle = '#ffcb4b'
    c.lineWidth = 11
    c.stroke()
    for (const p of [trip.target, ...world.police]) {
      if (distance(car, p) > 380) continue
      c.save()
      const factor = p.police ? Math.max(1, 54 / Math.max(1, distance(car, p))) : 1
      c.translate(car.x + (p.x - car.x) * factor, car.z + (p.z - car.z) * factor)
      c.rotate(car.yaw)
      c.lineWidth = 4
      c.strokeStyle = '#162436'
      c.fillStyle = p.police ? '#54a9fa' : '#ffcb4b'
      c.beginPath()
      c.arc(0, 0, 22, 0, 7)
      c.fill()
      c.stroke()
      c.fillStyle = p.police ? 'white' : '#162436'
      c.fill(
        new Path2D(
          p.police ? 'M0 -14 L13 -9 L10 5 L0 15 L-10 5 L-13 -9 Z' : 'M-7 13 V-13 H11 L6 -6 L11 1 H-3 V13 Z',
        ),
      )
      c.restore()
    }
    c.restore()
    c.save()
    c.translate(240, 160)
    c.lineJoin = 'round'
    c.lineWidth = 6
    c.strokeStyle = '#192739'
    c.fillStyle = '#ffca42'
    c.beginPath()
    c.arc(0, 0, 38, 0, Math.PI * 2)
    c.fillStyle = '#ffca4238'
    c.fill()
    const arrow = new Path2D('M0 -28 L20 20 L0 11 L-20 20 Z')
    c.stroke(arrow)
    c.fillStyle = 'white'
    c.fill(arrow)
    c.restore()
    c.fillStyle = '#111d2ce6'
    c.beginPath()
    c.arc(44, 44, 27, 0, 7)
    c.fill()
    c.fillStyle = 'white'
    c.font = 'bold 24px sans-serif'
    c.textAlign = 'center'
    c.fillText('N', 44, 53)
    c.save()
    c.translate(44, 44)
    c.rotate(-car.yaw)
    c.fillStyle = '#ffcb4b'
    c.fill(new Path2D('M-7 -21 L0 -33 L7 -21 Z'))
    c.restore()
  }
}

const messages = {
  red: 'Luz roja',
  yellow: 'Luz amarilla',
  green: 'Luz verde',
  stop: 'Pare',
  yield: 'Ceda el paso',
  cross: 'Paso peatonal',
  bump: 'Lomo · 20 km/h',
}
function notice(car, back, world) {
  const { mark, distance } = nextControl(car, world.controls)
  const panel = get('notice')
  panel.hidden = back || !mark || distance > 45
  if (panel.hidden) return
  const left = leftTurnLane(mark, car)
  const state = mark.type === 'light' ? phase(mark, world.time, left) : mark.type
  panel.dataset.state = state
  get('rule').textContent = left ? '← ' + messages[state] : messages[state]
  const meters = Math.round(distance - stopLine(mark))
  get('meters').textContent = meters > 0 ? meters + ' m' : ''
}

const dutyProgress = {
  rescue: 'Atendiendo…',
  handover: 'Ingresando…',
  cat: 'Rescatando…',
  fire: 'Apagando…',
  chase: 'Deteniendo…',
}

const meters = (value) =>
  value >= 1000 ? (value / 1000).toFixed(1).replace('.', ',') + ' km' : Math.ceil(value) + ' m'

function dashboard(car, state, trip, world, desk) {
  const { level, points, events } = state
  const current = levels[level],
    next = levels[level + 1]
  get('rank').textContent = state.free ? 'Modo libre' : desk ? desk.service.name : 'Nivel ' + (level + 1)
  get('points').textContent = state.free ? state.missions : number(points)
  get('unit').textContent = state.free ? (state.missions === 1 ? 'misión' : 'misiones') : 'pts'
  get('next').textContent = state.free ? '' : next ? ' / ' + number(next.points) : 'Máx.'
  get('xp').style.width =
    (next ? Math.max(0, (points - current.points) / (next.points - current.points)) * 100 : 100) + '%'
  if(state.exam){
    get('rank').textContent='Examen'
    get('points').textContent=state.mistakes
    get('unit').textContent=state.mistakes===1?'infracción':'infracciones'
    get('next').textContent=''
    get('xp').style.width=examReport(state.exam).marks+'%'
  }
  get('fuel').hidden=!!(desk||trip.race||state.exam)
  get('fuel').textContent='Bencina '+Math.ceil(car.fuel)+' %'
  get('fuel').classList.toggle('reserve',car.fuel<15)
  get('health').textContent = 'Auto ' + (100 - car.damage) + ' %'
  get('integrity').style.width = 100 - car.damage + '%'
  get('integrity').style.background = car.damage > 65 ? '#ff746a' : car.damage > 30 ? '#ffcf61' : '#58e8af'
  get('task').textContent = trip.title
  get('goal').textContent =
    trip.target.name + (trip.turn && !trip.offRoute ? ' · ' + meters(trip.meters).replace(' ', '\u00a0') : '')
  get('turn').textContent = trip.offRoute ? 'R' : trip.near ? '◎' : (trip.turn?.arrow ?? '↑')
  get('direction').textContent = trip.offRoute
    ? 'Sin ruta'
    : trip.near
      ? trip.wait
        ? 'Espera…'
        : 'Detente'
      : trip.turn?.meters === 0
        ? 'Retorna'
        : meters(trip.turn?.meters ?? trip.meters)
  get('road').textContent = trip.offRoute
    ? 'R para reubicar'
    : trip.near
      ? 'En el destino'
      : (trip.turn?.name ?? 'Sigue derecho')
  if(trip.stopover&&trip.near){
    get('direction').textContent=trip.wait?trip.target.bay?'Estacionado':'Cargando…':trip.target.bay?'En paralelo':'Detente'
    get('road').textContent=trip.hint||'Zona amarilla'
  }
  if (trip.count && trip.near) {
    get('direction').textContent = trip.wait
      ? trip.pickup
        ? 'Subiendo…'
        : 'Bajando…'
      : trip.aligned
        ? 'Detente'
        : 'A la derecha'
    get('road').textContent = trip.wait ? trip.passenger : 'Zona amarilla'
  }
  if ((trip.collect || trip.delivering) && trip.near) {
    get('direction').textContent = trip.wait
      ? trip.wait < trip.duration * 0.5
        ? trip.collect
          ? 'Retirando…'
          : 'Entregando…'
        : 'Volviendo…'
      : trip.aligned
        ? 'Detente'
        : 'A la derecha'
    get('road').textContent = trip.target.shop?.address ?? 'Zona amarilla'
  }
  if (trip.race && trip.near) {
    get('direction').textContent = trip.race.last ? 'Meta' : 'Pórtico'
    get('road').textContent = 'Cruza el arco'
  }
  if (desk && trip.near) {
    get('direction').textContent = trip.wait
      ? (dutyProgress[trip.scene] ?? 'Espera…')
      : trip.job.chase
        ? 'Síguelo'
        : 'Detente'
    get('road').textContent = trip.job.chase ? 'Auto en fuga' : trip.target.name
  }
  get('wait').parentElement.hidden = !(trip.near || (desk && trip.wait)) || !!trip.race
  get('wait').style.width = (trip.wait / trip.duration) * 100 + '%'
  const alert = world.hazards.find(
    (p) => !p.incident && !p.leaving && along(car, p) > 0 && distance(car, p) < 45,
  )
  const cue =
    car.damage >= 100
      ? 'Auto averiado · R para reparar'
      :car.fuel===0?'Sin bencina · R para pedir asistencia':car.aquaplaning>.32?'Pérdida de adherencia':state.cue || (car.fuel<15&&!trip.stopover?'Reserva · B para buscar bencinera':'')||
        desk?.state.message ||
        desk?.status ||
        (alert
          ? alert.bike
            ? 'Ciclista cruzando'
            : alert.child
              ? 'Pelota en la calle'
              : 'Peatón cruzando'
          : world.patrol
            ? 'Policía reportada más adelante'
            : world.night && state.policeNearby
              ? 'Patrulla cercana'
              : '')
  get('cue').hidden = !cue || !!(trip.parking && trip.wait && !desk)
  get('cue').textContent = cue
  const list = events.slice(0, 2).filter((e) => state.time - e.time < 3.3)
  const feedback = get('feedback')
  function row(e, toast) {
    const item = document.createElement('div')
    item.className = (toast ? 'result panel ' : '') + (e.delta < 0 ? 'bad' : '')
    const delta = document.createElement('strong')
    delta.textContent = state.free || e.delta===0 ? '✓' : state.exam?e.delta<0?String(e.delta/100):'✓' : (e.delta > 0 ? '+' : '') + number(e.delta)
    item.append(e.promotion && toast ? 'Nivel ' + (level + 1) + ' · ' + current.challenge : e.label, delta)
    return item
  }
  const id = (state.freeSteps ?? 0) + '-' + state.correct + '-' + state.mistakes + '-' + list.length
  if (feedback.dataset.id !== id) {
    feedback.dataset.id = id
    feedback.replaceChildren(...list.map((e) => row(e, true)))
    get('history').replaceChildren(...events.slice(0, 3).map((e) => row(e, false)))
  }
  get('stats').textContent =state.exam?'Examen · '+state.mistakes+' infracciones':
    number(points) +
    ' pts · ' +
    Math.floor(trip.stage / 2) +
    ' viajes · ' +
    state.correct +
    ' aciertos · ' +
    state.mistakes +
    ' infracciones'
  get('challenge').textContent = state.exam?'Examen de práctica. Sigue las indicaciones y estaciona en paralelo.':state.free
    ? 'Modo libre · Los encargos siguen activos, pero nada suma ni resta puntos. Al salir sigues desde donde estás, con el puntaje que tenías.'
    : trip.race
      ? 'Contrarreloj · Solo hay multas cerca de una patrulla. Los accidentes siempre cuentan.'
      : 'Nivel ' +
        (level + 1) +
        ' · ' +
        current.name +
        ' · ' +
        current.challenge +
        (next ? ' · A los ' + number(next.points) + ' pts, ' + next.challenge.toLowerCase() + '.' : '')
}

export function hud(data) {
  const speed = dial(),
    map = minimap(data)
  let time = -1000
  return (car, view, back, now, world, state, trip, weather, desk) => {
    notice(car, back, world)
    speed(car, world)
    const race = trip.race
    document.body.classList.toggle('night', !!race)
    document.body.classList.toggle('free', state.free)
    document.body.classList.toggle('boost', car.boost)
    document.body.classList.toggle('cabin', view === 1)
    get('timer').hidden = !race
    get('countdown').hidden = !race || race.elapsed > 0.85
    if (race) {
      get('raceName').textContent = race.course.name
      get('elapsed').textContent = clock(race.elapsed)
      get('penalty').textContent = race.penalty ? '+' + race.penalty + ' s' : ''
      get('countdown').textContent = race.countdown ? Math.ceil(race.countdown) : '¡Ya!'
    }
    get('rear').hidden = !back
    get('view').textContent = views[view]
    document.body.classList.toggle('moving', Math.abs(car.speed) > 2)
    if (now - time > 90 || (race && race.finished)) {
      get('street').textContent = car.street
      dashboard(car, state, trip, world, desk)
      get('clock').textContent = weather.clock
      get('skyName').textContent = weather.label
      document.body.classList.toggle('dark', weather.dark > 0.5)
      document.body.classList.toggle('duty', !!desk)
      get('sirenHint').hidden = !desk?.service.siren
      get('hornHint').hidden = !!desk?.service.siren
      get('actionHint').hidden = !desk?.service.action
      get('actionName').textContent = desk?.service.action ?? ''
      get('sirenHint').classList.toggle('lit', !!car.siren)
      map(car, trip, world)
      time = now
    }
  }
}

function touchControls(keys) {
  const panel = get('touch')
  const arrange = () => {
    const map = document.querySelector('.map').getBoundingClientRect()
    const dial = document.querySelector('.speed').getBoundingClientRect()
    panel.style.setProperty('--steer-left', map.right + 12 + 'px')
    panel.style.setProperty('--pedals-right', innerWidth - dial.left + 12 + 'px')
  }
  const show = () => {
    panel.hidden = false
    document.body.classList.add('touch')
    requestAnimationFrame(arrange)
  }
  window.addEventListener('resize', () => panel.hidden || requestAnimationFrame(arrange))
  if (matchMedia('(pointer: coarse)').matches) show()
  window.addEventListener('touchstart', show, { once: true, passive: true })
  for (const button of panel.querySelectorAll('[data-hold]')) {
    const code = button.dataset.hold
    const release = () => {
      keys.delete(code)
      button.classList.remove('pressed')
    }
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault()
      button.setPointerCapture(e.pointerId)
      keys.add(code)
      button.classList.add('pressed')
    })
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, release)
  }
  for (const button of panel.querySelectorAll('[data-tap]'))
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault()
      window.dispatchEvent(new KeyboardEvent('keydown', { code: button.dataset.tap }))
      window.dispatchEvent(new KeyboardEvent('keyup', { code: button.dataset.tap }))
    })
  panel.addEventListener('contextmenu', (e) => e.preventDefault())
}

function menuSections(menu) {
  const tabs = [...menu.querySelectorAll('[role=tab]')]
  const body = menu.querySelector('.sectionBody')
  function open(tab) {
    for (const other of tabs) {
      const selected = other === tab
      other.setAttribute('aria-selected', selected)
      other.tabIndex = selected ? 0 : -1
      get(other.getAttribute('aria-controls')).hidden = !selected
    }
    body.scrollTop = 0
    tab.scrollIntoView({ block: 'nearest', inline: 'center' })
  }
  tabs.forEach((tab, i) => {
    tab.onclick = () => open(tab)
    tab.onkeydown = (e) => {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.code]
      if (!step) return
      e.preventDefault()
      const next = tabs[(i + step + tabs.length) % tabs.length]
      open(next)
      next.focus()
    }
  })
}

export function controls(car, reset, changeMode, records, { toggleFree, startDuty, weather, onDuty,preferences,startOuting,achievements,profiles }) {
  const keys = new Set()
  const menu = get('menu'),
    atlas = get('atlas')
  menuSections(menu)
  const soundPlayer = soundscape(car)
  const music=radio(()=>announceRadio('Sin señal'))
  const report=get('report')
  let mode,guideBeforeExam
  function finishExam(exam){
    const {marks,passed,summary}=examReport(exam)
    get('verdict').textContent=(passed?'Aprobado':'Reprobado')+' · '+marks+' / 100'
    get('details').textContent=summary
    const faults=get('faults')
    faults.replaceChildren()
    const entries=[...exam.errors]
    if(exam.moves>4)entries.push({label:'Maniobras adicionales',loss:3*(exam.moves-4)})
    for(const entry of entries){
      const term=document.createElement('dt'),value=document.createElement('dd')
      term.textContent=[entry.label,entry.street].filter(Boolean).join(' · ')
      value.textContent='−'+entry.loss
      faults.append(term,value)
    }
    if(!entries.length)get('details').textContent+=' · Sin infracciones'
    keys.clear()
    report.showModal()
  }
  get('returnPractice').onclick=()=>report.close()
  get('paint').value=preferences.paint
  get('paint').oninput=e=>preferences.paint=e.target.value
  get('season').replaceChildren(...seasons.map((name,i)=>new Option(name,i)))
  get('season').onchange=e=>{weather.season=Number(e.target.value);weather.setHour(weather.hour)}
  const tuner=get('radio')
  tuner.replaceChildren(...stations.map((name,i)=>new Option(isLive(i)?name+' · en vivo':name,i)))
  tuner.onchange=()=>music.tune(tuner.selectedIndex)
  function reachRadios(){
    for(const option of tuner.options)option.disabled=isLive(option.index)&&!navigator.onLine
    if(tuner.selectedOptions[0]?.disabled){
      tuner.selectedIndex=0
      tuner.onchange()
    }
  }
  reachRadios()
  addEventListener('online',reachRadios)
  addEventListener('offline',reachRadios)
  function announceRadio(text){
    instruction.hidden=false
    instruction.textContent='Radio · '+text
    clearTimeout(hideInstruction)
    hideInstruction=setTimeout(()=>instruction.hidden=true,2600)
  }
  document.body.insertAdjacentHTML('beforeend',trophyPaints())
  const findings=[]
  function present(panel,seconds){
    panel.hidden=false
    setTimeout(()=>{
      panel.hidden=true
      findings.shift()
      showFinding()
    },seconds*1000)
  }
  function showFinding(){
    if(!findings.length)return
    if(document.querySelector('dialog[open]'))document.addEventListener('close',showFinding,{capture:true,once:true})
    else findings[0]()
  }
  function enqueue(finding){
    findings.push(finding)
    if(findings.length===1)queueMicrotask(showFinding)
  }
  const celebrate=({id,name})=>enqueue(()=>{
    get('celebrationArt').innerHTML=celebration(id)
    get('celebrationName').textContent=name
    present(get('celebration'),6.4)
  })
  const celebrateMural=(mural,found,total)=>enqueue(()=>{
    get('trophyKind').textContent='Mural encontrado · '+found+' de '+total
    get('trophyName').textContent=captionOf(mural)
    present(get('trophy'),4.2)
  })
  function progressText(item,stats){
    if(item.goal===1)return ''
    const value=Math.min(item.goal,item.progress(stats))
    return (Number.isInteger(value)?value:value.toFixed(1).replace('.',','))+' / '+item.goal+(item.unit?' '+item.unit:'')
  }
  function trophyCard(item,unlocked,stats){
    const card=document.createElement('li')
    card.className=unlocked?'done':'locked'
    card.innerHTML=medal(item.id)
    const title=document.createElement('strong'),about=document.createElement('small'),count=document.createElement('span')
    title.textContent=item.name
    about.textContent=item.description
    count.textContent=unlocked?'Completado':progressText(item,stats)
    card.append(title,about,count)
    return card
  }
  function showTrophies(){
    const {list,unlocked,stats}=achievements()
    get('trophyCount').textContent=list.filter(({id})=>unlocked[id]).length+' de '+list.length
    get('trophies').replaceChildren(...list.map(item=>trophyCard(item,!!unlocked[item.id],stats)))
  }
  function showProfiles(){
    get('profile').replaceChildren(...profiles.list.map(p=>new Option(p.name,p.id,false,p.id===profiles.active)))
    get('removeProfile').hidden=profiles.list.length<2
  }
  const switchProfile=()=>location.reload()
  get('profile').onchange=e=>{profiles.choose(e.target.value);switchProfile()}
  get('newProfile').onclick=()=>{
    profiles.create(get('profileName').value)
    switchProfile()
  }
  get('profileName').onkeydown=e=>{
    e.stopPropagation()
    if(e.key==='Enter')get('newProfile').click()
  }
  get('removeProfile').onclick=()=>{
    const button=get('removeProfile')
    if(!button.dataset.confirm){
      button.dataset.confirm='true'
      button.textContent='Confirmar: se borra su avance'
      return
    }
    profiles.remove(profiles.active)
    switchProfile()
  }
  function chooseOuting(value){
    if(menu.open)menu.close()
    keys.clear()
    startOuting(value)
  }
  get('exam').onclick=()=>chooseOuting('exam')
  get('parking').onclick=()=>chooseOuting('parking')
  get('fuelStop').onclick=()=>chooseOuting('fuel')
  const guide = get('guide'),
    instruction = get('instruction')
  const speech = window.speechSynthesis
  let directions, hideInstruction, currentTrip
  function announce(text) {
    clearTimeout(hideInstruction)
    instruction.textContent = text
    instruction.hidden = false
    hideInstruction = setTimeout(() => (instruction.hidden = true), 4800)
    if (!speech || !window.SpeechSynthesisUtterance) return
    speech.cancel()
    const message = new SpeechSynthesisUtterance(text)
    message.lang = 'es-CL'
    speech.speak(message)
  }
  function toggleGuide() {
    directions = directions ? null : directionsGuide()
    guide.setAttribute('aria-pressed', !!directions)
    get('mapGuide').setAttribute('aria-pressed', !!directions)
    get('mapGuide').textContent = (directions ? 'Desactivar' : 'Activar') + ' indicaciones del juego (I)'
    if (directions) announce('Indicaciones activadas')
    else {
      speech?.cancel()
      instruction.hidden = true
    }
  }
  guide.onclick = get('mapGuide').onclick = toggleGuide
  function outingChanged(value){
    if(mode==='exam'){
      if(!!directions!==guideBeforeExam)toggleGuide()
      speech?.cancel()
      instruction.hidden=true
    }
    mode=value
    if(mode==='exam'){
      guideBeforeExam=!!directions
      if(!directions)toggleGuide()
      announce('Comienza el examen. Sigue las indicaciones y estaciona en paralelo al llegar.')
    }
    get('exam').firstChild.textContent=mode==='exam'?'Salir del examen ':'Examen de conducir '
    get('parking').firstChild.textContent=mode==='parking'?'Cancelar estacionamiento ':'Estacionar '
    get('fuelStop').firstChild.textContent=mode==='fuel'?'Cancelar desvío ':'Bencinera '
  }
  function guideTrip(trip) {
    if (!directions) return
    if (currentTrip && currentTrip !== trip.target&& mode!=='exam') {
      instruction.hidden = true
      speech?.cancel()
    }
    currentTrip = trip.target
    const message = directions(trip)
    if (message) announce(message)
  }
  let view = 0
  const duties = get('duties')
  const paused = () => report.open||menu.open || atlas.open || races.open || duties.open
  function toggle(dialog) {
    keys.clear()
    if (dialog.open) dialog.close()
    else if (!paused()) {
      dialog.showModal()
      dialog.scrollTop=0
    }
    if (dialog === atlas) {
      const { lat, lng } = locationOf(car)
      const q = lat.toFixed(6) + ',' + lng.toFixed(6)
      atlas.querySelector('iframe').src = atlas.open
        ? `https://www.google.com/maps?q=${q}&z=16&hl=es&output=embed`
        : 'about:blank'
      get('external').href = `https://www.google.com/maps/search/?api=1&query=${q}`
    }
  }
  function audio() {
    const enabled = get('audio').getAttribute('aria-pressed') !== 'true'
    get('audio').setAttribute('aria-pressed', enabled)
    get('audio').title = (enabled ? 'Desactivar' : 'Activar') + ' sonido (F)'
    soundPlayer.toggle(enabled)
  }
  const races = get('races')
  let night = false,
    completed = false
  function switchFreeMode() {
    keys.clear()
    if (menu.open) menu.close()
    if (races.open) races.close()
    completed = night = false
    toggleFree()
  }
  get('free').onclick = get('changeFree').onclick = switchFreeMode
  function chooseDuty(kind) {
    keys.clear()
    duties.close()
    completed = night = false
    startDuty(kind)
  }
  function openDuties() {
    keys.clear()
    if (menu.open) menu.close()
    const active = onDuty()?.state.kind
    get('dutyChoices').replaceChildren(
      ...Object.entries(services).map(([kind, service]) => {
        const button = document.createElement('button')
        const title = document.createElement('strong')
        title.textContent = service.name
        const description = document.createElement('small')
        description.textContent = service.motto + ' · ' + service.vehicle
        const status = document.createElement('span')
        status.textContent = kind === active ? 'En turno' : 'Empezar →'
        button.append(title, description, status)
        button.onclick = () => (kind === active ? duties.close() : chooseDuty(kind))
        return button
      }),
    )
    get('offDuty').hidden = !active
    duties.showModal()
  }
  get('duty').onclick = get('changeDuty').onclick = openDuties
  get('offDuty').onclick = () => chooseDuty(null)
  get('closeDuties').onclick = () => duties.close()
  function refreshSky() {
    showTrophies()
    showProfiles()
    delete get('removeProfile').dataset.confirm
    get('removeProfile').textContent='Borrar este perfil'
    get('parking').disabled=get('fuelStop').disabled=!!onDuty()||night||mode==='exam'
    get('season').value=weather.season
    get('hour').value = weather.hour
    get('hourLabel').textContent = weather.clock
    get('sky').value = weather.sky
  }
  get('sky').replaceChildren(...skies.map((name, i) => new Option(name, i)))
  get('hour').oninput = () => {
    weather.setHour(Number(get('hour').value))
    get('hourLabel').textContent = weather.clock
  }
  get('sky').onchange = () => {
    weather.choose(Number(get('sky').value))
    weather.setHour(weather.hour)
  }
  function selectCourse(index) {
    keys.clear()
    races.close()
    completed = false
    night = index !== null
    changeMode(index)
  }
  function openCourses(result) {
    keys.clear()
    if (menu.open) menu.close()
    completed = !!result
    get('courseTitle').textContent = result
      ? result.record
        ? '¡Nuevo récord!'
        : 'Meta alcanzada'
      : 'Carreras nocturnas'
    get('result').hidden = !result
    get('raceIntro').hidden = !!result
    if (result) {
      get('time').textContent = clock(result.total)
      get('breakdown').textContent =
        result.course.name + ' · ' + clock(result.elapsed) + ' + ' + result.penalty + ' s de penalización'
    }
    get('choices').replaceChildren(
      ...courses.map((course, index) => {
        const button = document.createElement('button')
        const title = document.createElement('strong')
        title.textContent = course.name
        const description = document.createElement('small')
        description.textContent = course.length + ' · ' + ['Inicial', 'Intermedia', 'Avanzada'][index]
        const record = document.createElement('span')
        record.textContent = records[index] ? clock(records[index]) : 'Correr →'
        button.append(title, description, record)
        button.onclick = () => selectCourse(index)
        return button
      }),
    )
    get('day').hidden = !night
    get('back').hidden = completed
    races.showModal()
  }
  function closeCourses() {
    if (completed) selectCourse(null)
    else races.close()
  }
  get('night').onclick = get('changeRace').onclick = () => openCourses()
  get('day').onclick = () => selectCourse(null)
  get('back').onclick = closeCourses
  races.oncancel = (e) => {
    e.preventDefault()
    closeCourses()
  }

  const cycle = () => (view = (view + 1) % views.length)
  get('restart').onclick = () => {
    if (get('restart').dataset.confirm) {
      night = false
      reset(true)
      toggle(menu)
    } else {
      get('restart').dataset.confirm = 'true'
      get('restart').textContent = 'Confirmar borrado del progreso'
    }
  }
  menu.onclose = () => {
    delete get('restart').dataset.confirm
    get('restart').textContent = 'Empezar de cero'
  }
  get('camera').onclick = cycle
  get('audio').onclick = audio
  get('map').onclick = get('close').onclick = () => toggle(atlas)
  get('pause').onclick =
    get('resume').onclick =
    get('weather').onclick =
      () => {
        refreshSky()
        toggle(menu)
      }
  for (const dialog of [menu, atlas])
    dialog.oncancel = (e) => {
      e.preventDefault()
      toggle(dialog)
    }
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey||report.open) return
    const code = e.code
    if (['Space', 'ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'].includes(code)) e.preventDefault()
    if (e.repeat) return
    if (code === 'Escape' && !paused()) {
      e.preventDefault()
      refreshSky()
      toggle(menu)
      return
    }
    if (code === 'KeyN' && !atlas.open) {
      if (races.open) closeCourses()
      else openCourses()
      return
    }
    if (code === 'KeyM') toggle(atlas)
    if (code === 'KeyI' && (atlas.open || !paused())) toggleGuide()
    if (paused()) return
    if(code==='KeyY'){
      do tuner.selectedIndex=(tuner.selectedIndex+1)%stations.length
      while(tuner.selectedOptions[0].disabled)
      tuner.onchange()
      announceRadio(tuner.selectedOptions[0].text)
    }
    if(code==='KeyJ')return chooseOuting('exam')
    if(code==='KeyB')return chooseOuting('fuel')
    if(code==='KeyP')return chooseOuting('parking')
    if (code === 'KeyQ') toggleSignal(car, -1)
    if (code === 'KeyE') toggleSignal(car, 1)
    if (code === 'KeyX') toggleSignal(car, 2)
    if (code === 'KeyC') cycle()
    if (code === 'KeyF') audio()
    if (code === 'KeyH' && onDuty()?.service.siren) car.siren = !car.siren
    if (code === 'KeyT') {
      openDuties()
      return
    }
    if (code === 'KeyL') {
      switchFreeMode()
      return
    }
    if (code === 'KeyR') {
      keys.clear()
      reset()
      return
    }
    if (/^Digit[123]$/.test(code)) view = Number(code.slice(-1)) - 1
    keys.add(code)
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  touchControls(keys)
  window.addEventListener('blur', () => keys.clear())
  return {
    keys,
    paused,
    finish: openCourses,finishExam,outingChanged,celebrate,celebrateMural,
    listening:()=>{
      const index=tuner.selectedIndex
      const audible=get('audio').getAttribute('aria-pressed')==='true'
      return index>0&&audible&&!paused()&&!document.hidden&&!(isLive(index)&&!navigator.onLine)?index:0
    },unavailable:()=>announce('No hay una ruta disponible desde aquí.'),
    guideTrip,
    get station() {
      const audible = get('audio').getAttribute('aria-pressed') === 'true'
      return audible && tuner.selectedIndex ? stations[tuner.selectedIndex] : 'Radio apagada'
    },
    get view() {
      return view
    },
    sound: (world) => {soundPlayer.update(world, paused());music.update(world,car,paused()||mode==='exam')},
  }
}
