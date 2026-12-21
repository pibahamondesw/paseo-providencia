import { angle, clamp, randomSource } from './drive.js'
import { across, along, distance, point } from './rules.js'

export const hospitals = [
  ['Clínica Santa María', -1733, 620],
  ['Hospital del Salvador', -1303, 1151],
  ['Clínica Indisa', -778, -651],
  ['Hospital Metropolitano', 454, -903],
  ['Hospital Calvo Mackenna', -430, 316],
  ['Hospital del Trabajador', -2110, 1794],
  ['Clínica RedSalud', -1466, 832],
  ['Ex Posta Central', -2612, 1887],
  ['Instituto FALP', -1152, 1320],
  ['Hospital de Carabineros', 100, 2532],
]

const fareDestinations = [
  ['Costanera Center', 298, -1060],
  ['Mercado de Providencia', -710, -9],
  ['Teatro Oriente', -277, -488],
  ['Parque de las Esculturas', -281, -740],
  ['Patio Bellavista', -2336, 805],
  ['Café Literario Balmaceda', -1735, 801],
  ['Teatro Nescafé de las Artes', -1010, 171],
  ['La Chascona', -2246, 473],
  ['Plaza Las Lilas', 1410, -80],
  ['Biblioteca Municipal', -941, 323],
  ['Iglesia de la Divina Providencia', -592, 69],
  ['Museo Violeta Parra', -2368, 1330],
  ['Titanium La Portada', 583, -1543],
  ['Municipalidad de Providencia', 59, 528],
  ['Barrio Italia', -1466, 1886],
]

export const services = {
  taxi: {
    name: 'Taxi',
    motto: 'Recoge a quien haga parar el auto',
    vehicle: 'Nissan V16 negro y amarillo',
    model: 'v16',
    livery: 'taxi',
    paint: 0x14161a,
    body: { mass: 1010, length: 2.16, width: 0.83 },
    engine: { thrust: 1, top: 26 },
  },
  ambulance: {
    name: 'Ambulancia',
    motto: 'Rescata pacientes y llévalos a urgencias',
    vehicle: 'Mercedes-Benz Sprinter del SAMU',
    model: 'sprinter',
    livery: 'ambulance',
    paint: 0xf6f6f2,
    outfit: 'medic',
    siren: 'wail',
    body: { mass: 3200, length: 2.96, width: 1.01 },
    engine: { thrust: 1.25, top: 31 },
    rig: { back: 2.6, height: 1.35, seat: 0.62 },
  },
  police: {
    name: 'Carabineros',
    motto: 'Responde alertas y detén a los que huyen',
    vehicle: 'Dodge Charger de Carabineros',
    model: 'charger',
    livery: 'police',
    paint: 0xf8f8f2,
    outfit: 'police',
    siren: 'yelp',
    body: { mass: 1850, length: 2.52, width: 0.95 },
    engine: { thrust: 1.75, top: 37 },
    rig: { back: 0.8, height: 0.15, seat: 0 },
    action: 'Disparar a los neumáticos',
  },
  fire: {
    name: 'Bomberos',
    motto: 'Apaga incendios y baja gatos de los árboles',
    vehicle: 'Carro bomba',
    model: 'engine',
    outfit: 'firefighter',
    siren: 'horn',
    body: { mass: 13500, length: 4.1, width: 1.25 },
    engine: { thrust: 1.15, top: 27 },
    rig: { back: 5.2, height: 2.1, seat: 1.05 },
    action: 'Lanzar agua',
  },
}

export function equip(car, kind) {
  const service = services[kind]
  car.service = service ? kind : undefined
  car.body = service?.body
  car.engine = service?.engine
  car.rig = service?.rig
  car.outfit = service?.outfit
  car.siren = false
  car.cabin = kind === 'taxi' ? taxiCabin : undefined
}

const taxiCabin = {
  door: { t: -0.75, o: 1.28 },
  sill: { t: -0.72, o: 0.82 },
  seats: (count) =>
    Array.from({ length: count }, (_, i) => ({
      t: -0.72,
      o: [0.36, -0.36, 0][count - 1 - i] ?? 0,
      back: true,
    })),
}

const emergencies = [
  'Desmayo',
  'Caída en la vereda',
  'Dolor al pecho',
  'Accidente en bicicleta',
  'Crisis asmática',
]
const crimes = ['Robo de vehículo', 'Asalto a una farmacia', 'Robo en un cajero', 'Fuga de un control']
const riders = [
  { name: 'Valentina', female: true, count: 1 },
  { name: 'Joaquín', female: false, count: 1 },
  { name: 'Isidora', female: true, count: 2 },
  { name: 'Don Hernán', female: false, senior: true, count: 1 },
  { name: 'Martina', female: true, count: 3 },
  { name: 'Benjamín', female: false, count: 2 },
  { name: 'Doña Rosa', female: true, senior: true, count: 1 },
]

export const fareOf = (meters) => 450 + Math.floor(meters / 200) * 200

export function dispatch(
  kind,
  { network, rules, car, world, places, random = randomSource(Date.now() | 0) },
) {
  const service = services[kind]
  const roll = (list) => list[Math.floor(random() * list.length)]
  const state = { kind, service, foci: [], tracers: [], message: '' }
  let solved = 0

  function streetSpot(near, far, accept = () => true) {
    for (let reach = far; reach < 4000; reach *= 1.6) {
      const options = rules.routes.filter((e) => {
        if (e.deadEnd || e.length < 44 || !e.s.name || !e.next) return false
        const d = distance(point(e, e.length / 2), car)
        return d > near && d < reach
      })
      for (let i = 0; i < 40 && options.length; i++) {
        const edge = roll(options)
        const spot = { ...point(edge, edge.length * (0.4 + random() * 0.2)), name: edge.s.name, edge }
        if (accept(spot)) return spot
      }
    }
  }
  const clearSidewalk = (spot) => {
    const { edge } = spot
    return [2.4, 3].every((o) => !places?.isBlocked(point(edge, along(edge, spot), edge.s.width + o), 0.4))
  }
  const nearest = (list) =>
    list
      .map(([name, x, z]) => ({ name, x, z, d: Math.hypot(x - car.x, z - car.z) }))
      .filter(({ d }) => d > 130)
      .sort((a, b) => a.d - b.d)[0]

  const jobs = {
    taxi(trip) {
      if (!trip.onboard) {
        const rider = roll(riders)
        state.rider = { ...rider, seed: random() * 100 }
        return {
          title: rider.name + ' hace parar el taxi',
          place: streetSpot(90, 420, clearSidewalk),
          passenger: rider.name,
          count: rider.count,
          pickup: true,
          points: 20,
          label: rider.name + ' a bordo',
        }
      }
      const { name, count } = state.rider
      const options = fareDestinations.filter(([, x, z]) => Math.hypot(x - car.x, z - car.z) > 350)
      const [title, x, z] = roll(options)
      state.meters = 0
      return {
        title: 'Lleva a ' + name,
        place: { name: title, x, z },
        passenger: name,
        count,
        onboard: true,
        points: 60,
        label: () => 'Tarifa $' + fareOf(state.meters).toLocaleString('es-CL'),
      }
    },
    ambulance(trip) {
      if (!trip.onboard) {
        const place = streetSpot(260, 620, clearSidewalk)
        state.patient = { seed: random() * 100, senior: random() < 0.35 }
        state.limit = null
        return {
          title: roll(emergencies),
          place,
          scene: 'rescue',
          duration: 15,
          points: 30,
          label: 'Paciente a bordo',
          loose: 13,
        }
      }
      const place = nearest(hospitals)
      state.limit = 45 + distance(car, place) / 7
      state.remaining = state.limit
      return {
        title: 'Lleva al paciente a urgencias',
        place,
        scene: 'handover',
        duration: 11,
        points: () => (state.remaining > 0 ? 80 : 40),
        label: () => (state.remaining > 0 ? 'Llegaste a tiempo' : 'Paciente entregado'),
        loose: 15,
      }
    },
    police(trip) {
      if (!trip.onboard) {
        state.suspect = null
        return {
          title: roll(crimes),
          place: streetSpot(220, 520),
          points: 20,
          label: 'Sospechoso a la vista',
          loose: 60,
          instant: true,
        }
      }
      state.suspect = world.flee(trip.target ?? car)
      state.lost = 0
      state.held = 0
      return {
        title: 'Detén al sospechoso',
        place: { name: 'Auto en fuga', x: car.x, z: car.z },
        manual: true,
        scene: 'chase',
        points: 90,
        label: 'Sospechoso detenido',
        chase: true,
      }
    },
    fire() {
      const cat = solved % 2 === 1
      if (cat) {
        let tree
        const place = streetSpot(180, 560, ({ edge }) => {
          tree = places
            ?.furniture(edge.s)
            .find(
              (item) =>
                item.kind === 'tree' &&
                item.shape.kind !== 'palm' &&
                item.shape.height > 4.3 &&
                across(edge, item) > 0 &&
                along(edge, item) > 14 &&
                along(edge, item) < edge.length - 10,
            )
          return !places || tree
        })
        state.tree = tree ?? {
          ...point(place.edge, along(place.edge, place), place.edge.s.width + 1.67),
          shape: { height: 5 },
        }
        Object.assign(place, point(place.edge, along(place.edge, state.tree)))
        state.cat = { seed: random() * 10 }
        return {
          title: 'Un gato no puede bajar del árbol',
          place,
          scene: 'cat',
          duration: 19,
          points: 60,
          label: 'Gato a salvo',
          loose: 13,
        }
      }
      let door
      const place = streetSpot(240, 620, ({ edge, x, z }) => {
        const k = Math.floor(x / 128) * 1000 + Math.floor(z / 128)
        door = places
          ?.entrances(k)
          .find(
            (d) =>
              d.s === edge.s &&
              across(edge, d) > 0 &&
              d.edge < 11 &&
              d.wide > 7 &&
              along(edge, d) > 16 &&
              along(edge, d) < edge.length - 14,
          )
        return !places || door
      })
      const front = door ?? {
        ...point(place.edge, along(place.edge, place), place.edge.s.width + 6),
        dx: place.edge.dz,
        dz: -place.edge.dx,
        wide: 9,
        building: { height: 9 },
      }
      Object.assign(place, point(place.edge, along(place.edge, front)))
      const floors = clamp(Math.floor((front.building.height || 7) / 3.3), 1, 3)
      state.front = front
      state.foci = Array.from({ length: 5 }, (_, i) => ({
        ...point(front, 0.25, ((i % 3) - 1) * Math.min(3.1, front.wide * 0.3)),
        y: 1.6 + 3.3 * (floors === 1 ? 0 : Math.floor(i / 2) % floors),
        heat: 0.7 + random() * 0.3,
        seed: random() * 10,
      }))
      state.onScene = 0
      state.backup = null
      return {
        title: 'Incendio en un edificio',
        place,
        scene: 'fire',
        manual: true,
        points: 100,
        label: 'Incendio controlado',
        loose: 24,
      }
    },
  }

  function shoot(target) {
    const aim = Math.abs(angle(Math.atan2(target.x - car.x, car.z - target.z) - car.yaw))
    const reach = distance(car, target)
    const from = point(car, 1.4, -0.7)
    const hit = aim < 0.34 && reach < 48 && random() < 0.75 - reach * 0.009
    const to = hit
      ? point(target, -1.3, random() < 0.5 ? -0.7 : 0.7)
      : {
          x: from.x + Math.sin(car.yaw + (random() - 0.5) * 0.1) * 45,
          z: from.z - Math.cos(car.yaw + (random() - 0.5) * 0.1) * 45,
        }
    state.tracers.push({ from, to, time: world.time, hit })
    world.sounds.push({ type: 'shot', x: car.x, z: car.z, time: world.time })
    world.alarm?.({ x: car.x, z: car.z })
    if (!hit) return
    target.flat = (target.flat ?? 0) + 1
    target.cruise = Math.max(0, 19 - target.flat * 4.8)
  }

  function chase(trip, dt, acting) {
    const { suspect } = state
    state.cooldown = Math.max(0, (state.cooldown ?? 0) - dt)
    if (!suspect) return 'lost'
    trip.target.x = suspect.x
    trip.target.z = suspect.z
    const gap = distance(car, suspect)
    if (acting && !state.cooldown && car.damage < 100) {
      state.cooldown = 0.42
      shoot(suspect)
    }
    if (suspect.incident || (suspect.flat ?? 0) >= 4) suspect.surrendered = true
    const still = Math.abs(suspect.speed) < 0.6 || suspect.incident
    state.held =
      still && gap < 12 && Math.abs(car.speed) < 1.5 ? state.held + dt : Math.max(0, state.held - dt)
    trip.wait = Math.min(2.6, state.held)
    trip.duration = 2.6
    state.lost = gap > 230 || (!world.cars.includes(suspect) && !suspect.incident) ? state.lost + dt : 0
    if (state.lost > 4) return 'lost'
    if (state.held >= 2.6) return 'done'
  }

  function backUp(dt) {
    const { edge } = state.place
    if (!state.backup) {
      const t = Math.max(6, along(edge, car) - 75)
      const lane = edge.s.width - edge.s.laneWidth / 2
      state.backup = {
        ...point(edge, t, lane),
        t,
        lane,
        edge,
        stop: along(edge, car) - 21,
        speed: 9,
        yaw: Math.atan2(edge.dx, -edge.dz),
        dx: edge.dx,
        dz: edge.dz,
        body: services.fire.body,
        siren: true,
        seed: 3,
        guest: true,
      }
      if (state.backup.stop > t + 4) world.guests.push(state.backup)
    }
    const truck = state.backup
    const left = truck.stop - truck.t
    truck.speed = clamp(Math.min(truck.speed + dt * 2, Math.sqrt(Math.max(0, left) * 4)), 0, 10)
    if (along(car, truck) > -12) truck.speed = 0
    truck.t += truck.speed * dt
    truck.rolled = (truck.rolled ?? 0) + truck.speed * dt
    Object.assign(truck, point(edge, truck.t, truck.lane))
    truck.arrived = left < 1 || truck.speed < 0.05
  }

  function fight(trip, dt, acting) {
    const close = distance(car, trip.target) < 24 && Math.abs(car.speed) < 0.6
    const burning = state.foci.filter((f) => f.heat > 0)
    if (close) state.onScene += dt
    if (state.onScene > 9) backUp(dt)
    const jets = [close && acting ? car : null, state.backup?.arrived ? state.backup : null].filter(Boolean)
    state.jets = jets.map((from, i) => {
      const focus = burning[i % Math.max(1, burning.length)] ?? state.foci[0]
      if (focus.heat > 0) focus.heat = Math.max(0, focus.heat - dt * (from === car ? 0.17 : 0.07))
      return { from, focus }
    })
    for (const focus of burning)
      if (!state.jets.some((jet) => jet.focus === focus)) focus.heat = Math.min(1, focus.heat + dt * 0.006)
    car.spraying = jets.includes(car)
    const total = state.foci.reduce((sum, f) => sum + f.heat, 0)
    trip.duration = 1
    trip.wait = close ? clamp(1 - total / 4.2, 0.02, 1) : 0
    state.message = close ? (burning.length ? (acting ? '' : 'Mantén G para lanzar agua') : '') : ''
    if (!burning.length) return 'done'
  }

  return {
    state,
    service,
    begin(trip) {
      trip.onboard = trip.stage % 2 === 1 && kind !== 'fire'
      const job = jobs[kind](trip)
      if (state.backup && job.scene !== 'fire') world.guests.length = 0
      state.place = job.place
      state.job = job
      state.message = ''
      car.spraying = false
      return job
    },
    update(trip, dt, keys) {
      const acting = keys?.has('KeyG')
      state.jets = []
      state.tracers = state.tracers.filter((shot) => world.time - shot.time < 0.14)
      if (kind === 'taxi' && trip.onboard) state.meters += Math.abs(car.speed) * dt
      if (kind === 'ambulance' && trip.onboard) state.remaining -= dt
      if (state.job.chase) return chase(trip, dt, acting)
      if (state.job.scene === 'fire') return fight(trip, dt, acting)
    },
    solved() {
      solved++
    },
    get completed() {
      return solved
    },
    end() {
      world.guests.length = 0
      car.spraying = false
      if (state.suspect) state.suspect.fugitive = false
    },
    get status() {
      if (kind === 'taxi' && state.job.onboard)
        return 'Taxímetro $' + fareOf(state.meters).toLocaleString('es-CL')
      if (kind === 'ambulance' && state.remaining > 0 && state.job.scene === 'handover')
        return 'Paciente estable por ' + Math.ceil(state.remaining) + ' s'
      if (kind === 'police' && state.suspect)
        return (
          'A ' +
          Math.round(distance(car, state.suspect)) +
          ' m · neumáticos rotos ' +
          Math.min(4, state.suspect.flat ?? 0) +
          ' de 4'
        )
      if (kind === 'fire' && state.job.scene === 'fire')
        return 'Focos activos ' + state.foci.filter((f) => f.heat > 0).length + ' de ' + state.foci.length
      return ''
    },
  }
}
