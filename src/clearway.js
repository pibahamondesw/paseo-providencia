import { clamp } from './drive.js'
import { distance } from './rules.js'
import { penetration } from './impact.js'

const stride = 0.4
const laneWidth = 0.1
const widest = 1.8
const laneCount = Math.round((2 * widest) / laneWidth) + 1
const bodyRadius = 0.24
const curbMargin = 0.72
const foresight = 4.4
const cell = 2
const offsetOf = (lane) => lane * laneWidth - widest
const laneOf = (offset) => clamp(Math.round((offset + widest) / laneWidth), 0, laneCount - 1)

export function clearways(places) {
  const surroundings = new Map(),
    columns = new WeakMap()

  function obstaclesNear(p) {
    const i = Math.floor(p.x / cell),
      j = Math.floor(p.z / cell)
    const id = i * 65536 + j
    if (!surroundings.has(id)) {
      const middle = { x: (i + 0.5) * cell, z: (j + 0.5) * cell }
      const props = places.propsNear(middle, 4).filter((prop) => distance(prop, middle) < 3.6)
      surroundings.set(id, { solids: places.solidsNear(middle, 3.4), props })
    }
    return surroundings.get(id)
  }

  function contactAt(p, radius) {
    const { solids, props } = obstaclesNear(p)
    let deepest
    const consider = (contact) => {
      if (contact && contact.depth > (deepest?.depth ?? 0)) deepest = contact
    }
    for (const solid of solids) consider(penetration(solid, p, radius))
    for (const prop of props) if (!prop.knock) consider(penetration({ x: prop.x, z: prop.z, radius: prop.reach * 0.85 }, p, radius))
    return deepest
  }

  function columnAt({ path, legs, sidewalk }, index) {
    if (!columns.has(path)) columns.set(path, [])
    const known = columns.get(path)
    if (known[index]) return known[index]
    const travelled = index * stride
    let i = 1
    while (i < path.length - 1 && travelled > legs[i]) i++
    const from = path[i - 1],
      to = path[i],
      length = legs[i] - legs[i - 1] || 1
    const dx = (to.x - from.x) / length,
      dz = (to.z - from.z) / length,
      t = travelled - legs[i - 1]
    const lanes = new Uint8Array(laneCount)
    for (let lane = 0; lane < laneCount; lane++) {
      const offset = offsetOf(lane)
      const overCurb = sidewalk && offset * sidewalk.side < -curbMargin
      const spot = { x: from.x + dx * t - dz * offset, z: from.z + dz * t + dx * offset }
      lanes[lane] = overCurb || contactAt(spot, bodyRadius) ? 1 : 0
    }
    return (known[index] = lanes)
  }

  function clearDistance(person, offset, reach) {
    const { travelled, direction, length } = person
    const first = laneOf(Math.min(offset, offset + reach)),
      last = laneOf(Math.max(offset, offset + reach))
    for (let ahead = -0.3; ahead < foresight; ahead += stride) {
      const at = travelled + direction * ahead
      if (at < 0 || at > length) continue
      const lanes = columnAt(person, Math.round(at / stride))
      for (let lane = first; lane <= last; lane++) if (lanes[lane]) return Math.max(0, ahead)
    }
    return foresight
  }

  function passage(person, wish) {
    const { direction, keepRight = 0, aside } = person
    const reach = person.dog ? direction * 0.5 : 0
    const current = direction * (keepRight + aside),
      wanted = direction * (keepRight + wish)
    const open = clearDistance(person, current, reach)
    if (open >= foresight && Math.abs(current - wanted) < 0.06) return { aside: wish, open }
    let best,
      least = Infinity
    for (let lane = 0; lane < laneCount; lane++) {
      const offset = offsetOf(lane)
      const cost = Math.abs(offset - wanted) + 0.4 * Math.abs(offset - current)
      if (cost > least + 4) continue
      const total = cost + 6 * (1 - clearDistance(person, offset, reach) / foresight)
      if (total < least) [least, best] = [total, offset]
    }
    return { aside: best * direction - keepRight, open }
  }

  return { passage, contactAt }
}
