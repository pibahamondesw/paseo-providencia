import { angle, randomSource } from './drive.js'
import { across, along, cycleTime, distance, phase, point } from './rules.js'
import { overlaps } from './impact.js'
import { pavement } from './terrain.js'

const walkSpeed = 1.85
const entry = -1.05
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
            (v.body?.length ?? (v.bus ? 5.23 : v.bike || v.motorcycle ? 1 : 2.15)) + 0.42,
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
  const speed = time > p.until - 2 ? 2.2 : walkSpeed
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
      p.route = [point(p.light, along(p.light, p), p.light.width + 0.75)]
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
        p.route = [{ ...exit, stage: 'cross' }, ...p.route.slice(-2)]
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

export function streetLife(network, car) {
  const visitors = [],
    birds = []
  const served = new Map()
  let next, random
  function reset() {
    visitors.length = birds.length = 0
    served.clear()
    next = 0
    random = randomSource(873)
  }
  function visit(light, time, vehicles) {
    if (light.type !== 'light' || (light.s.oneWay ? light.s.lanes < 2 : light.s.lanes < 4)) return
    const t = cycleTime(light, time)
    const remaining = (light.period ?? 32) - t
    if (
      phase(light, time) !== 'red' ||
      remaining < 13 ||
      served.get(light) > time ||
      distance(car, light) > 105
    )
      return
    const route = walkRoute(light, remaining, vehicles)
    if (!route) return
    const seed = random() * 100
    visitors.push({
      ...point(light, entry, light.width + 1),
      light,
      route,
      until: time + remaining,
      walk: true,
      age: 'adult',
      seed,
      activity: activities[Math.floor(seed) % activities.length],
      dx: light.dz,
      dz: -light.dx,
      yaw: light.yaw - Math.PI / 2,
      stride: 0,
      wait: 0,
      born: time,
    })
    served.set(light, time + remaining)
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
    for (let i = -2; i <= 2; i++) {
      const yaw = car.yaw + Math.sign(i || 1) * (1.1 + random() * 0.7)
      birds.push({
        ...point(car, along(car, ahead) + random() * 1.6, i * 0.39),
        pigeon: true,
        yaw,
        dx: Math.sin(yaw),
        dz: -Math.cos(yaw),
        lift: 0,
        seed: random() * 6,
        born: time,
      })
    }
    next = time + 17 + random() * 12
  }
  function update(controls, time, dt, vehicles) {
    for (const light of controls) visit(light, time, vehicles)
    for (let i = visitors.length - 1; i >= 0; i--) {
      const p = visitors[i]
      walk(p, vehicles, time, dt)
      if (!p.route.length || distance(car, p) > 135) visitors.splice(i, 1)
    }
    flock(time, vehicles)
    for (let i = birds.length - 1; i >= 0; i--) {
      const b = birds[i]
      if (
        b.start === undefined &&
        vehicles.some((v) => distance(b, v) < (v.body?.length ?? (v.bus ? 5.23 : 2.08)) + 4 + b.seed * 0.26)
      )
        b.start = time
      if (distance(b, car) > 95 || time - b.start > 4) {
        birds.splice(i, 1)
        continue
      }
      if (b.start === undefined) continue
      const flying = time - b.start
      b.lift = flying * Math.min(3.8, flying * 6)
      Object.assign(b, point(b, dt * Math.min(6, flying * 9)))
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
