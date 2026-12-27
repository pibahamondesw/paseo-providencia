import { angle, clamp, randomSource } from './drive.js'
import { flockSize, pigeon, updatePigeon } from './pigeons.js'
import { newTread } from './tread.js'
import { across, along, distance, point, redTimeLeft } from './rules.js'
import { overlaps } from './impact.js'
import { pavement } from './terrain.js'

const walkSpeed = 1.85
const entry = -1.05
const restingAt = -2.35
const activities = ['strawberries', 'donations', 'asparagus']

function walkRoute(light, remaining, vehicles) {
  const { width, s } = light
  const divider = width - s.laneWidth
  const curb = width - 0.33
  const queue = vehicles.filter(
    (v) =>
      along(light, v) < -4 &&
      along(light, v) > -22 &&
      across(light, v) > divider - s.laneWidth &&
      across(light, v) < width &&
      v.dx * light.dx + v.dz * light.dz > 0.8,
  )
  if (!queue.some((v) => Math.abs(v.speed) < 0.6)) return
  const reach = Math.min(16, (remaining * walkSpeed - 2 * s.laneWidth) / 2 - 0.7)
  for (let t = -reach; t <= -8; t += 0.4) {
    if (
      queue.some(
        (v) =>
          across(light, v) > divider - 0.3 &&
          Math.abs(along(light, v) - t) <
            (v.body?.length ?? (v.bus ? 5.5 : v.bike || v.motorcycle ? 1 : 2.15)) + 0.42,
      )
    )
      continue
    return [
      { ...point(light, entry, divider), stage: 'enter' },
      { ...point(light, t, divider), stage: 'outbound' },
      { ...point(light, t, curb), stage: 'cross' },
      { ...point(light, entry, curb), stage: 'return' },
      { ...point(light, entry, width + 1), stage: 'exit' },
    ]
  }
}

function walk(p, vehicles, time, dt) {
  const goal = p.route[0]
  const d = distance(p, goal)
  const speed = goal.stage === 'rest' ? 1.1 : time > p.until - 2 ? 2.2 : walkSpeed
  const step = Math.min(d, speed * dt)
  const yaw = Math.atan2(goal.x - p.x, p.z - goal.z)
  p.yaw += angle(yaw - p.yaw) * (1 - Math.exp(-dt * 12))
  p.dx = Math.sin(yaw)
  p.dz = -Math.cos(yaw)
  const next = point(p, step)
  const blocked = vehicles.some((v) => distance(v, next) < 6 && overlaps(v, { ...p, ...next }, -0.05))
  p.speed = blocked ? 0 : speed
  if (blocked) {
    p.wait += dt
    if (p.wait > 0.35 && goal.stage === 'return' && across(p.light, p) > p.light.width - 0.5) {
      p.route = [point(p.light, along(p.light, p), p.light.width + 0.75), { ...point(p.light, restingAt, p.light.width + 1), stage: 'rest' }]
      p.wait = 0
    } else if (p.wait > 0.6 && ['enter', 'outbound', 'cross'].includes(goal.stage)) {
      const { light } = p
      const t = along(light, p)
      const exit = point(light, t, light.width - 0.33)
      if (goal.stage === 'enter') p.route = [p.route.at(-1)]
      else if (
        goal.stage === 'outbound' &&
        t < -6 &&
        !vehicles.some((v) => overlaps(v, { ...p, ...exit }, -0.1))
      )
        p.route = [{ ...exit, stage: 'cross' }, ...p.route.slice(-3)]
      else p.route = [point(light, entry, light.width - light.s.laneWidth), p.route.at(-1)]
      p.wait = 0
    }
    return
  }
  p.wait = 0
  Object.assign(p, next)
  p.stride += step * 5
  p.crossing = across(p.light, p) <= p.light.width
  p.ground = p.crossing ? 0 : pavement
  if (step >= d) p.route.shift()
}

const isServed = (light) => light.type === 'light' && (light.s.oneWay ? light.s.lanes >= 2 : light.s.lanes >= 4)
const outOfSight = 126
const farewell = 175

export function streetLife(network, car) {
  const visitors = [],
    birds = []
  const posted = new Map()
  let next, random, opening
  function reset() {
    visitors.length = birds.length = 0
    posted.clear()
    next = 0
    opening = true
    random = randomSource(873)
  }
  const postOf = (light) => ({ ...point(light, restingAt, light.width + 1), stage: 'rest' })
  function post(light, time) {
    if (posted.has(light) || !isServed(light)) return
    const far = distance(car, light)
    if (far > farewell - 10 || (far < outOfSight && !opening)) return
    if (visitors.some((p) => p.light !== light && distance(p.light, light) < 45)) return
    const seed = random() * 100
    const vendor = {
      ...postOf(light),
      stage: undefined,
      light,
      route: [],
      until: Infinity,
      served: 0,
      walk: true,
      age: 'adult',
      seed,
      activity: activities[Math.floor(seed) % activities.length],
      dx: light.dz,
      dz: -light.dx,
      yaw: light.yaw - Math.PI / 2,
      ground: pavement,
      stride: 0,
      wait: 0,
      speed: 0,
      tread: newTread(),
      born: -10,
    }
    posted.set(light, vendor)
    visitors.push(vendor)
  }
  function goToWork(p, time, vehicles) {
    if (p.route.length || p.served > time) return
    const remaining = redTimeLeft(p.light, time)
    if (remaining < 13 || distance(car, p.light) > 105) return
    const route = walkRoute(p.light, remaining, vehicles)
    if (!route) return
    p.route = [...route, postOf(p.light)]
    p.until = p.served = time + remaining
  }
  function rest(p, dt) {
    p.speed = 0
    p.until = Infinity
    p.yaw += angle(p.light.yaw - Math.PI / 2 - p.yaw) * (1 - Math.exp(-dt * 4))
  }
  function flock(time, vehicles) {
    if (birds.length || time < next || car.speed < 2) return
    const ahead = point(car, 36 + random() * 16)
    const near = network.closest(ahead.x, ahead.z, null, false, car.yaw)
    if (
      !near ||
      near.edge > -0.9 ||
      Math.abs(Math.cos(car.yaw - near.s.yaw)) < 0.9 ||
      vehicles.some((v) => distance(v, ahead) < 8)
    ) {
      next = time + 1
      return
    }
    const count = flockSize(random)
    for (let i = 0; i < count; i++) {
      const a = random() * Math.PI * 2, r = Math.sqrt(random()) * (0.4 + count * 0.13)
      const spot = point(car, along(car, ahead) + Math.cos(a) * r * 1.4, clamp(Math.sin(a) * r, -1.7, 1.7))
      birds.push(Object.assign(pigeon(spot, random), { born: time }))
    }
    next = time + 17 + random() * 21
  }
  const reachOf = (v) => (v.body?.length ?? (v.bus ? 5.5 : 2.08)) + 3.6 + Math.abs(v.speed || 0) * 0.12
  function threatTo(bird, vehicles) {
    let threat
    for (const v of vehicles) {
      const far = distance(bird, v)
      if (far < 24 && (!threat || far < threat.distance)) threat = { x: v.x, z: v.z, distance: far, reach: reachOf(v) }
    }
    return threat
  }
  function update(controls, time, dt, vehicles) {
    for (const light of controls) post(light, time)
    if (controls.length) opening = false
    for (let i = visitors.length - 1; i >= 0; i--) {
      const p = visitors[i]
      goToWork(p, time, vehicles)
      if (p.route.length) walk(p, vehicles, time, dt)
      else rest(p, dt)
      if (distance(car, p) <= farewell) continue
      visitors.splice(i, 1)
      posted.delete(p.light)
    }
    flock(time, vehicles)
    for (let i = birds.length - 1; i >= 0; i--) {
      const bird = birds[i]
      updatePigeon(bird, { threat: threatTo(bird, vehicles), peers: birds, time, dt })
      if (distance(bird, car) > 95 || time - bird.start > 9) birds.splice(i, 1)
    }
  }
  function collide() {
    if (Math.abs(car.speed) * 3.6 < 45) return
    const actor = birds.find(
      (b) =>
        !b.judged &&
        b.lift < 1.15 &&
        Math.abs(across(car, b)) < (car.body?.width ?? 0.85) + 0.06 &&
        Math.abs(along(car, b)) < (car.body?.length ?? 2.08),
    )
    if (!actor) return
    for (const bird of birds) bird.judged = true
    birds.splice(birds.indexOf(actor), 1)
    return { actor }
  }
  reset()
  return { visitors, birds, reset, update, collide }
}
