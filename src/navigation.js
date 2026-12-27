import { boardingTime } from './boarding.js'
import { restaurants, restaurantStop, collectionDuration, continueErrand } from './shops.js'
import { angle, clamp } from './drive.js'
import { across, along, distance, point } from './rules.js'

const stops = [
  ['Metro Pedro de Valdivia', -314, -183, -17],
  ['Metro Los Leones', 129, -545, 13],
  ['Municipalidad', 59, 528],
  ['Plaza Pedro de Valdivia', 252, 1322, -6],
  restaurants[0],
  ['Barrio Italia', -1466, 1886, -21],
  restaurants[1],
  ['Metro Manuel Montt', -887, 180],
  restaurants[2],
  ['Parque Balmaceda', -1750, 825],
  restaurants[3],
  ['Bellavista', -1640, 365],
  restaurants[4],
  restaurants[5],
  restaurants[6],
]

export const jobs = [
  [0, 1, 'Sofía'],
  [4, 5],
  [2, 3, 'Diego', 2],
  [6, 7],
  [0, 9, 'Camila', 3],
  [8, 9],
  [7, 11, 'Antonia', 2],
  [10, 11],
  [3, 1, 'Matías'],
  [12, 7],
  [9, 5, 'Valentina', 2],
  [13, 3],
  [11, 2, 'Joaquín'],
  [14, 0],
]

export function scheduleOffset(saved) {
  if (saved?.scheduleOffset !== undefined) return saved.scheduleOffset
  if (!saved?.stage) return 0
  const completed = Math.floor(saved.stage / 2)
  return [0, 2, 1, 3, 5, 7, 6][completed % 7] - completed
}

function servicePlace(network, { name, x, z, edge }) {
  const { s, rx, rz } = network.nearest(x, z)
  const sign = edge?.sign ?? (s.oneWay || Math.sign(across(s, { x, z })) || 1)
  const t = clamp(
    along(s, { x: x - rx, z: z - rz }),
    Math.min(9, s.length / 2),
    Math.max(s.length - 9, s.length / 2),
  )
  return curbside({ name, s, ...point(s, t) }, 0, sign)
}

function destination(network, index) {
  if (stops[index].address) return restaurantStop(network, stops[index])
  const [name, x, z] = stops[index]
  const { s, rx, rz } = network.closest(x, z)
  return { name, x: x - rx, z: z - rz, s }
}

function curbside(goal, offset = 0, sign = goal.s.oneWay || 1) {
  const { s } = goal
  const road = { ...goal, ...point(s, along(s, goal) + offset), dx: sign * s.dx, dz: sign * s.dz, sign }
  return {
    ...road,
    ...point(road, 0, s.width - s.laneWidth / 2),
    side: 1,
    curb: point(road, 0, s.width + 0.9),
    door: point(road, 0, s.width + 2.25),
    outward: { dx: road.dz, dz: -road.dx },
    yaw: Math.atan2(road.dx, -road.dz),
  }
}

function atPickup(car, goal) {
  return (
    Math.abs(along(goal, car)) <= 2.8 &&
    Math.abs(across(goal, car)) <= 0.85 &&
    Math.cos(car.yaw - goal.yaw) > 0.94
  )
}

const culDeSacDetour = 2500

function directions(routes, target) {
  const best = new Map()
  const queue = []
  function offer(edge, cost, next) {
    if (cost >= (best.get(edge)?.cost ?? Infinity)) return
    best.set(edge, { cost, next })
    queue.push(edge)
  }
  for (const e of routes)
    if (e.s === target.s && (!target.sign || e.sign === target.sign)) offer(e, along(e, target), null)
  for (let i = 0; i < queue.length; i++) {
    const e = queue[i]
    for (const prev of e.from.arms) {
      if (prev.s.oneWay && prev.s.oneWay !== prev.sign) continue
      const dot = prev.dx * e.dx + prev.dz * e.dz
      if (dot < -0.75 && prev.to.out.length > 1) continue
      const turning = dot < -0.75 ? culDeSacDetour : dot < 0.75 ? 12 : 0
      offer(prev, prev.length + best.get(e).cost + turning, e)
    }
  }
  return best
}

export function navigation(network, rules, car, score, initial = 0, race = null, offset = 0, service = null) {
  const byStreet = new Map()
  for (const e of rules.routes) {
    if (!byStreet.has(e.s)) byStreet.set(e.s, [])
    byStreet.get(e.s).push(e)
  }
  const trip = { stage: initial, wait: 0, race, offset, service, isFree: rules.isFree, isClear: rules.isClear }
  let paths, last
  function beginService() {
    const job = service.begin(trip)
    const count = job.count ?? 0
    Object.assign(trip, {
      job,
      title: job.title,
      passenger: job.passenger,
      count,
      seed: count ? service.state.rider?.seed : undefined,
      look: count ? { female: service.state.rider.female, senior: service.state.rider.senior } : undefined,
      pickup: !!job.pickup,
      onboard: !!job.onboard,
      collect: false,
      delivering: false,
      parking: !job.loose && !job.chase,
      scene: job.scene,
      target: servicePlace(network, job.place),
      duration: job.duration ?? (count ? boardingTime(count) : 1),
      wait: 0,
      boarding: 0,
    })
    if (trip.target.s.length < 9) trip.parking = false
    paths = directions(rules.routes, trip.target)
    reroute()
  }
  function completeService(outcome) {
    const { job } = trip
    const read = (value) => (typeof value === 'function' ? value() : value)
    if (outcome === 'done') {
      score(read(job.label), read(job.points))
      service.solved()
    }
    trip.stage = outcome === 'lost' ? trip.stage + (trip.stage % 2) : trip.stage + 1
    beginService()
  }
  let retrace = 0
  function updateService(dt, keys) {
    const { job } = trip
    const outcome = service.update(trip, dt, keys)
    if (outcome) return completeService(outcome)
    if (job.chase) {
      retrace -= dt
      if (retrace > 0) return
      retrace = 1.2
      const { x, z } = trip.target
      const { s } = network.nearest(x, z)
      Object.assign(trip.target, { s, sign: undefined })
      paths = directions(rules.routes, trip.target)
      reroute()
      return
    }
    if (job.manual) return
    const reach = distance(car, trip.target)
    if (job.instant && reach < job.loose) return completeService('done')
    trip.aligned = job.loose ? reach < job.loose : atPickup(car, trip.target)
    if (!trip.aligned || Math.abs(car.speed) > 0.15 || car.damage >= 100) {
      trip.wait = Math.max(0, trip.wait - dt * 2)
    } else trip.wait += dt
    trip.boarding = trip.count ? Math.min(1, trip.wait / trip.duration) : 0
    if (trip.wait >= trip.duration) completeService('done')
  }
  function begin() {
    if (service) return beginService()
    const [from, to, name, count = 1] = jobs[(Math.floor(trip.stage / 2) + offset) % jobs.length]
    const onboard = trip.stage % 2
    trip.title = name
      ? (onboard ? 'Lleva a ' : 'Recoge a ') + name + (count > 1 ? ' y ' + (count - 1) + ' más' : '')
      : onboard
        ? 'Entrega el pedido'
        : 'Retira el pedido'
    trip.passenger = name
    trip.count = name && !race ? count : 0
    if (race) {
      trip.title = race.last ? 'Meta' : 'Pórtico ' + (race.gate + 1) + ' de ' + race.course.stops.length
      trip.target = destination(network, race.course.stops[race.gate])
    } else trip.target = destination(network, onboard ? to : from)
    trip.pickup = !!name && !onboard && !race
    trip.onboard = !!name && !!onboard && !race
    trip.collect = !race && !name && !onboard
    trip.delivering = !race && !name && !!onboard
    trip.parking = !race
    if (!race && !trip.collect) trip.target = curbside(trip.target, stops[onboard ? to : from][3])
    trip.duration = race ? 0 : name ? boardingTime(count) : collectionDuration(trip, trip.target)
    trip.wait = trip.boarding = 0
    paths = directions(rules.routes, trip.target)
    reroute()
  }
  function stopAt(target,title){
    Object.assign(trip,{target,title,parking:true,wait:0,count:0,collect:false,delivering:false,pickup:false,onboard:false,stopover:true,duration:target.bay?1.5:3})
    paths=directions(rules.routes,target)
    reroute()
  }
  function reroute() {
    last = { x: car.x, z: car.z, yaw: car.yaw }
    const { s } = network.nearest(car.x, car.z, car.yaw)
    const bearing = (e) => e.dx * Math.sin(car.yaw) - e.dz * Math.cos(car.yaw)
    const candidates = byStreet.get(s).filter((e) => paths.has(e))
    let edge = candidates.sort((a, b) => bearing(b) - bearing(a))[0]
    const turnBack = edge && bearing(edge) < -0.35
    trip.offRoute = false
    trip.route = [last]
    trip.meters = 0
    trip.turn = null
    const { station } = trip.target
    trip.near = station
      ? station.holds(car, 1)
      : distance(car, trip.target) < 12 && (s === trip.target.s || s.name === trip.target.s.name)
    if (trip.near && (station || !trip.parking || Math.cos(car.yaw - trip.target.yaw) > 0)) {
      trip.route.push(trip.target)
      trip.meters = distance(car, trip.target)
      return
    }
    if (edge && s === trip.target.s && !paths.get(edge).next && along(edge, car) > along(edge, trip.target)) {
      trip.route.push(edge.to)
      trip.meters = distance(car, edge.to)
      edge = edge.to.out.filter((e) => paths.has(e)).sort((a, b) => paths.get(a).cost - paths.get(b).cost)[0]
    }
    if (!edge || turnBack) {
      trip.turn = { arrow: '↶', name: !edge ? 'Vuelve a la ruta' : 'Busca dónde retornar', meters: 0 }
      if (!edge) {
        trip.offRoute = true
        trip.meters = distance(car, trip.target)
        return
      }
    }
    while (edge) {
      const { next } = paths.get(edge)
      const end = next ? edge.to : trip.target
      if (!next && trip.target.approach) trip.route.push(...trip.target.approach)
      trip.meters += distance(trip.route.at(-1), end)
      trip.route.push(end)
      if (next && !trip.turn) {
        const delta = angle(Math.atan2(next.dx, -next.dz) - Math.atan2(edge.dx, -edge.dz))
        if (Math.abs(delta) > 2.45)
          trip.turn = { x: end.x, z: end.z, arrow: '↶', name: 'Busca dónde retornar', meters: trip.meters }
        else if (Math.abs(delta) > 0.63 && (edge.s.name !== next.s.name || Math.abs(delta) > 1.12)) {
          trip.turn = {
            x: end.x,
            z: end.z,
            arrow: delta > 0 ? '→' : '←',
            name: next.s.name || 'Próximo cruce',
            meters: trip.meters,
          }
        }
      }
      edge = next
    }
  }
  function recoverySpot() {
    let closest = Infinity,
      spot
    for (const edge of paths.keys()) {
      if (edge.length < 12) continue
      const t = clamp(along(edge, car), 5, edge.length - 5)
      if (edge.s === trip.target.s && t > along(edge, trip.target)) continue
      const lane = point(edge, t, edge.s.lanes === 1 ? 0 : edge.s.laneWidth / 2)
      const yaw = Math.atan2(edge.dx, -edge.dz)
      const cost = distance(car, lane) + 2 * (1 - Math.cos(car.yaw - yaw))
      if (cost >= closest) continue
      closest = cost
      spot = { ...lane, yaw, street: edge.s.name, limit: edge.s.limit }
    }
    return spot
  }
  function update(dt, before, keys) {
    if (race && race.cross(before, car, trip.target)) {
      if (!race.finished) begin()
      return
    }
    const inRange = trip.target.station?.holds(car, 1) ?? distance(car, trip.target) < 12
    if (distance(car, last) > 0.7 || Math.abs(angle(last.yaw - car.yaw)) > 0.14 || trip.near !== inRange)
      reroute()
    if (race||trip.stopover) return
    if (service) return updateService(dt, keys)
    trip.aligned = !trip.parking || atPickup(car, trip.target)
    if (!trip.near || !trip.aligned || car.wrongWay || Math.abs(car.speed) > 0.1 || car.damage >= 100) {
      trip.boarding = Math.max(0, trip.boarding - dt * 2)
      trip.wait = trip.boarding * trip.duration
      return
    }
    if (trip.collect || trip.delivering) continueErrand(trip, car, dt)
    else trip.wait += dt
    if (trip.count) trip.boarding = Math.min(1, trip.wait / trip.duration)
    if (trip.wait >= trip.duration) {
      const pickup = trip.stage % 2 === 0
      score(
        trip.passenger
          ? pickup
            ? trip.count > 1
              ? trip.count + ' pasajeros a bordo'
              : 'Pasajero a bordo'
            : 'Viaje completado'
          : pickup
            ? 'Pedido retirado'
            : 'Pedido entregado',
        pickup ? 20 : 60,
      )
      trip.stage++
      begin()
    }
  }
  begin()
  return { trip, update, reroute, recoverySpot,stopAt }
}

export function directionsGuide() {
  let target
  const announced = new Set()
  return (trip) => {
    if (trip.target !== target) {
      target = trip.target
      announced.clear()
    }
    function notify(key, text) {
      if (announced.has(key)) return
      announced.add(key)
      return text
    }
    if (trip.offRoute) return notify('lost', 'Fuera de la ruta. Presiona R para reubicarte.')
    announced.delete('lost')
    if (trip.near && !trip.turn) {
      announced.add('approach')
      return notify('arrival', target.bay?'Estaciona en paralelo a la derecha':target.station ? 'Detente junto al surtidor' : 'Llegaste a ' + target.name)
    }
    const turn = trip.turn
    if (!turn) {
      if (trip.meters <= 70) return notify('approach', 'Te acercas a ' + target.name)
      return
    }
    if (turn.meters > 100) return
    const key = [turn.x, turn.z, turn.arrow, turn.name].join('/')
    const action =
      turn.arrow === '↶'
        ? 'Busca dónde retornar'
        : 'Dobla a la ' +
          (turn.arrow === '→' ? 'derecha' : 'izquierda') +
          (turn.name === 'Próximo cruce'
            ? ' en el próximo cruce'
            : ' en ' + turn.name.replace(/^Av\. /, 'avenida '))
    if (turn.meters <= 23) {
      announced.add(key)
      return notify('now' + key, action)
    }
    const meters = Math.round(turn.meters / 10) * 10
    return notify(key, 'En ' + meters + ' metros, ' + action[0].toLowerCase() + action.slice(1))
  }
}
