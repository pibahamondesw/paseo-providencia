import { soundscape } from './sound.js'
import { services } from './services.js'
import { skies } from './climate.js'
import { clock, courses } from './race.js'
import { levels, stopLine } from './practice.js'
import { nextControl, phase, along, distance } from './rules.js'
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
  const state = mark.type === 'light' ? phase(mark, world.time) : mark.type
  panel.dataset.state = state
  get('rule').textContent = messages[state]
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
      : state.cue ||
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
    delta.textContent = state.free ? '✓' : (e.delta > 0 ? '+' : '') + number(e.delta)
    item.append(e.promotion && toast ? 'Nivel ' + (level + 1) + ' · ' + current.challenge : e.label, delta)
    return item
  }
  const id = (state.freeSteps ?? 0) + '-' + state.correct + '-' + state.mistakes + '-' + list.length
  if (feedback.dataset.id !== id) {
    feedback.dataset.id = id
    feedback.replaceChildren(...list.map((e) => row(e, true)))
    get('history').replaceChildren(...events.slice(0, 3).map((e) => row(e, false)))
  }
  get('stats').textContent =
    number(points) +
    ' pts · ' +
    Math.floor(trip.stage / 2) +
    ' viajes · ' +
    state.correct +
    ' aciertos · ' +
    state.mistakes +
    ' infracciones'
  get('challenge').textContent = state.free
    ? 'Modo libre · Los encargos siguen activos, pero nada suma ni resta puntos. Al salir recuperas tu auto y tu avance.'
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
      get('actionHint').hidden = !desk?.service.action
      get('actionName').textContent = desk?.service.action ?? ''
      get('sirenHint').classList.toggle('lit', !!car.siren)
      map(car, trip, world)
      time = now
    }
  }
}

export function controls(car, reset, changeMode, records, { toggleFree, startDuty, weather, onDuty }) {
  const keys = new Set()
  const menu = get('menu'),
    atlas = get('atlas')
  const soundPlayer = soundscape(car)
  let view = 0
  const duties = get('duties')
  const paused = () => menu.open || atlas.open || races.open || duties.open
  function toggle(dialog) {
    keys.clear()
    if (dialog.open) dialog.close()
    else if (!paused()) dialog.showModal()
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
  get('duty').onclick = openDuties
  get('offDuty').onclick = () => chooseDuty(null)
  get('closeDuties').onclick = () => duties.close()
  function refreshSky() {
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
    if (e.metaKey || e.ctrlKey || e.altKey) return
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
    if (paused()) return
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
  window.addEventListener('blur', () => keys.clear())
  return {
    keys,
    paused,
    finish: openCourses,
    get view() {
      return view
    },
    sound: (world) => soundPlayer.update(world, paused()),
  }
}
