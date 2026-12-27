import { across, along, distance, leftTurnLane, phase, sameCrossing } from './rules.js'
import { angle } from './drive.js'
import { damage } from './impact.js'

export const levels = [
  { points: 0, name: 'Primer recorrido', challenge: 'Tránsito ligero' },
  { points: 8000, name: 'Barrio activo', challenge: 'Peatones a mitad de cuadra' },
  { points: 24000, name: 'En alerta', challenge: 'Motos y ciclistas imprudentes' },
  { points: 56000, name: 'Zona de parques', challenge: 'Niños que persiguen pelotas' },
  { points: 120000, name: 'Hora punta', challenge: 'Tránsito denso e imprevistos frecuentes' },
  { points: 248000, name: 'Vida urbana', challenge: 'Palomas y peatones entre las pistas' },
  { points: 504000, name:'Tránsito impredecible',challenge:'Conductores imprudentes, cruces bloqueados y puertas abiertas' },
]

export const stopLine = (m) => (m.type === 'bump' ? 3 : 4.55)

function priorityTraffic(m, cars) {
  return cars.some(
    (b) =>
      !b.bike &&
      Math.abs(b.dx * m.dx + b.dz * m.dz) < 0.8 &&
      Math.abs(across(b, m.center)) < m.width + 1.6 &&
      along(b, m.center) > -2 &&
      along(b, m.center) < 2 + b.speed * 1.5,
  )
}

const solidNames = {
  door:'Choque con puerta abierta',
  barrier:'Choque en zona de obras',
  building: 'Choque contra un edificio',
  tree: 'Choque contra un árbol',
  wall: 'Choque contra el muro',
  fence: 'Choque contra la reja',
}

function describeContact(actor) {
  if (actor === 'curb') return 'Golpe en la solera'
  if (actor.prop) return 'Mobiliario derribado'
  if (actor.walk) return actor.fatal ? 'Atropello fatal' : 'Contacto con peatón'
  if (actor.motorcycle) return 'Contacto con moto'
  if (actor.bike) return 'Contacto con ciclista'
  return solidNames[actor.kind] ?? (actor.kind ? 'Choque contra un obstáculo' : 'Choque')
}

const freeDamageLimit = 60
const clearOfCrossing = 2.6

export function practice(car, saved = {}, free = false) {
  const encounters = new Map()
  const contacts = new Map()
  const state = {
    points: (saved.points ?? 0) * (saved.pointScale === 100 ? 1 : 100),
    pointScale: 100,
    level: saved.level ?? 0,
    events: [],
    cue: '',
    impact: 0,
    correct: saved.correct ?? 0,
    mistakes: saved.mistakes ?? 0,
    free,
    missions: 0,
  }
  let checkedPatrol,
    speedingTicket = false,
    enforced = true
  let time = 0,
    safe = 0,
    legal = 0,
    speeding = 0,
    wrong = 0,
    sidewalk = 0
  function score(label, value, ok = true, accident = false) {
    if (free || (!ok && !accident && (!enforced || car.siren))) return
    const delta = 100 * (ok ? value : -3 * value)
    if(state.exam){
      if(!ok)state.exam.errors.push({label,loss:value*3,street:car.street})
    }else state.points += delta
    if (ok) state.correct++
    else {
      state.mistakes++
      safe = 0
    }
    const old = state.level
    while (state.points >= levels[state.level + 1]?.points) state.level++
    state.events.unshift({ label, delta, time, promotion: state.level !== old })
    if (state.events.length > 6) state.events.pop()
  }
  function completeMission(label, value, ok = true, accident = false) {
    if (!free) {
      score(label, value, ok, accident)
      return
    }
    const delivered = value >= 60
    if (delivered) state.missions++
    state.freeSteps = (state.freeSteps ?? 0) + 1
    state.events.unshift({ label, delta: 0, time })
    if (state.events.length > 6) state.events.pop()
  }
  function hit(contact) {
    if (!contact) return
    const { actor } = contact
    if (actor.pigeon) {
      if (!contacts.has(actor)) score('Contacto con palomas', 2, false, true)
      contacts.set(actor, time)
      return
    }
    if (actor === 'curb' && car.siren) return
    if (!contacts.has(actor)) {
      const previousDamage = car.damage
      damage(car, contact)
      if (free) car.damage = Math.max(previousDamage, Math.min(freeDamageLimit, car.damage))
      if (actor !== 'curb') actor.judged = true
      if (actor.walk || actor.bike) for (const e of encounters.values()) e.spared = false
      state.impact++
      score(describeContact(actor), actor === 'curb' ? 1 : actor.prop ? 2 : 10, false, true)
    }
    contacts.set(actor, time)
  }
  function checkMark(m, prev, world, dt) {
    if (m.type === 'exit' || car.dx * m.dx + car.dz * m.dz < 0.68) return
    const d = -along(m, car) - stopLine(m)
    if (d > 32 || d < -1 || Math.abs(across(m, car)) > m.width + 0.12) return
    let e = encounters.get(m)
    if (!e) {
      e = { wait: 0, seen: false, stopped: false }
      encounters.set(m, e)
    }
    if (e.done) return
    const light = m.type === 'light' ? phase(m, world.time, leftTurnLane(m, car)) : null
    const occupied =
      m.type !== 'bump' && world.people.some((p) => !p.bike && p.crossing && sameCrossing(m, p.mark))
    if (occupied) e.seen = true
    if (d >= 0 && d <= (light ? 14 : 6) && Math.abs(car.speed) < 0.1) {
      e.wait += dt
      if (e.wait >= 0.35) {
        e.stopped = true
        if (light === 'red' || light === 'yellow') e.waited = true
      }
    } else e.wait = 0
    if (d >= 0 && d < 12) {
      if (occupied) state.cue = 'Espera a que terminen de cruzar'
      else if (light === 'red') state.cue = e.waited ? 'Espera la luz verde' : 'Detente antes de la línea'
      else if (m.type === 'stop') state.cue = e.stopped ? 'Mira a ambos lados' : 'Detención completa'
      else if (m.type === 'yield') state.cue = 'Da preferencia al tránsito lateral'
    }
    if (d >= 0 || along(m, prev) > -stopLine(m)) return
    e.done = true
    if (m.type === 'bump') {
      const ok = Math.round(Math.abs(car.speed) * 3.6) <= 20
      score(ok ? 'Lomo a baja velocidad' : 'Lomo sobre 20 km/h', 5, ok)
      return
    }
    if (light === 'red') score('Pasaste con roja', 10, false)
    else if (e.waited && !occupied) score('Esperaste la luz verde', 10)
    if (m.type === 'stop' || m.type === 'yield') {
      const stop = m.type === 'stop'
      const ok = (!stop || e.stopped) && !priorityTraffic(m, world.cars)
      score(
        ok
          ? stop
            ? 'Pare respetado'
            : 'Cediste el paso'
          : stop && !e.stopped
            ? 'Pare sin detenerte'
            : 'No cediste el paso',
        10,
        ok,
      )
    }
    e.spared = e.seen && light !== 'red'
  }
  function rewardSparedPedestrians() {
    for (const [m, e] of encounters) {
      if (!e.spared || along(m, car) < clearOfCrossing) continue
      e.spared = false
      score('Paso peatonal respetado', 10)
    }
  }
  function checkHazard(a) {
    if (a.judged || a.incident || a.leaving) return
    const m = a.mark
    const alignment = m.dx * car.dx + m.dz * car.dz
    if (Math.abs(alignment) < 0.75 || Math.abs(across(m, car)) > m.width) return
    const passed = along(m, car) * Math.sign(alignment)
    if (passed < 0 && passed > -45 && a.crossing) {
      a.met = true
      if (car.speed < 1.5) a.waited = true
    }
    const crossed = a.offset * a.side > m.width - 0.1
    if (!a.met || (passed < clearOfCrossing && !(crossed && passed < 0))) return
    a.judged = true
    if (a.waited) score(a.bike ? 'Preferencia al ciclista' : 'Cediste el paso', 10)
    else score(a.bike ? 'Esquivaste al ciclista' : 'Esquivaste al peatón', 10)
  }
  let approach
  function checkSignal(prev) {
    const s = car.segment
    if (!s || car.speed < 0 || car.onSidewalk || car.wrongWay || contacts.size || free || car.siren) {
      approach = null
      return
    }
    if (approach && distance(approach, prev) > 1) approach = null
    const direction = Math.cos(car.yaw - s.yaw) >= 0 ? 1 : -1
    const heading = s.yaw + (direction < 0 ? Math.PI : 0)
    const deviation = Math.abs(angle(car.yaw - heading))
    if (approach) {
      approach.x = car.x
      approach.z = car.z
    }
    if (deviation > 0.28) return
    const position = (s.width + direction * across(s, car)) / s.laneWidth
    const lane = Math.floor(position)
    if (lane < 0 || lane >= s.lanes) return
    const now = { x: car.x, z: car.z, s, heading, lane, signal: car.signal }
    if (!approach || !car.speed) {
      approach = now
      return
    }
    const turn = angle(heading - approach.heading)
    const sameRoad = s.road === approach.s.road || (s.name && s.name === approach.s.name)
    if (!sameRoad || s.lanes !== approach.s.lanes || Math.abs(turn) > 0.5) {
      if (!sameRoad && Math.abs(turn) > 0.5 && approach.signal !== Math.sign(turn))
        score('Viraje sin señalizar', 1, false)
      approach = now
      return
    }
    if (lane !== approach.lane) {
      if (Math.abs(position - approach.lane - 0.5) < 0.65) return
      const sameDirection = s.oneWay || Math.min(lane, approach.lane) >= s.lanes / 2
      if (sameDirection && approach.signal !== Math.sign(lane - approach.lane))
        score('Cambio de pista sin señalizar', 1, false)
      approach = now
    } else if (deviation < 0.08) approach = now
  }
  function update(prev, world, dt) {
    time += dt
    state.time = time
    state.cue = ''
    const nearbyPolice =
      world.police?.some((p) => distance(p, car) <= 120) ||
      (world.patrol && distance(world.patrol, car) <= 120)
    state.policeNearby = !!nearbyPolice
    enforced = !world.night || state.policeNearby
    for (const [actor, last] of contacts) if (time - last > 1.1) contacts.delete(actor)
    checkSignal(prev)
    for (const m of encounters.keys()) if (distance(m, car) > 45) encounters.delete(m)
    for (const m of world.controls) checkMark(m, prev, world, dt)
    rewardSparedPedestrians()
    for (const a of world.hazards) checkHazard(a)
    const kmh = Math.round(Math.abs(car.speed) * 3.6)
    const police = world.patrol
    if (checkedPatrol && distance(checkedPatrol, car) > 120) checkedPatrol = null
    if (
      police &&
      police !== checkedPatrol &&
      along(police, prev) < 0 &&
      along(police, car) >= 0 &&
      Math.abs(across(police, car)) <= police.width * 2 + 1.4 &&
      car.speed > 0
    ) {
      checkedPatrol = police
      if (kmh <= car.limit && !car.wrongWay) score('Control de velocidad', 5)
    }
    if (kmh > car.limit) {
      speeding += distance(prev, car)
      legal = 0
      if (enforced) {
        if (speeding > 100 && !speedingTicket) {
          score(nearbyPolice ? 'Exceso en control' : 'Exceso de velocidad', 5, false)
          speedingTicket = true
        }
        state.cue = 'Reduce a ' + car.limit + ' km/h'
      }
    } else {
      speeding = 0
      speedingTicket = false
    }
    if (car.wrongWay && car.speed > 1) {
      wrong += dt
      if (wrong >= 1.2 && enforced) {
        score('Contra el tránsito', 5, false)
        wrong = -5
      }
      state.cue = 'Sentido contrario'
    } else wrong = 0
    if (car.onSidewalk && Math.abs(car.speed) > 1) {
      sidewalk += dt
      if (!free) state.cue = 'Vuelve a la calzada'
      if (sidewalk >= 0.8) {
        score('Fuera de la calzada', 5, false)
        sidewalk = -5
      }
    } else if (!car.onSidewalk) sidewalk = 0
    if (free || car.siren) state.cue = ''
    if (car.speed > 0 && !car.wrongWay && !car.onSidewalk) {
      const d = distance(prev, car)
      safe += d
      if (!world.night && kmh <= car.limit) legal += d
      if (safe >= 200) {
        score('200 m sin incidentes', 10)
        safe -= 200
      }
      if (legal >= 120) {
        score('120 m bajo el límite', 5)
        legal -= 120
      }
    }
  }
  return { state, score: completeMission, hit, update }
}
