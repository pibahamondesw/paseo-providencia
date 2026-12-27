import { clamp } from './drive.js'
import { across, along, distance, point } from './rules.js'

const verge = 0.98
const corridor = (s) => s.width + verge

function curvedCorner({ curve }, arm) {
  const { cx, cz, radius, a, b } = curve
  const r = Math.max(0.15, radius - verge)
  const points = [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => {
    const x = a.dz * (1 - t) - b.dz * t,
      z = -a.dx * (1 - t) + b.dx * t
    const scale = r / Math.hypot(x, z)
    return { x: cx + x * scale, z: cz + z * scale }
  })
  return arm === a ? points : points.reverse()
}

function sharpCorner(a, b) {
  const { node } = a
  const sin = a.dx * b.dz - a.dz * b.dx,
    cos = a.dx * b.dx + a.dz * b.dz
  const oa = corridor(a.s),
    ob = corridor(b.s)
  if (Math.abs(sin) < 0.12) {
    if (cos > 0) return null
    const offset = (oa + ob) / 2
    return [{ x: node.x - a.dz * offset, z: node.z + a.dx * offset }]
  }
  const ta = (ob + cos * oa) / sin,
    tb = (oa + cos * ob) / sin
  if (Math.max(ta, tb) > 24 || ta > a.s.length * 0.9 || tb > b.s.length * 0.9 || Math.min(ta, tb) < -12)
    return null
  return [{ x: node.x + a.dx * ta - a.dz * oa, z: node.z + a.dz * ta + a.dx * oa }]
}

function turnAt(s, side, end) {
  const arm = s.arms[end]
  const { arms } = arm.node
  if (arms.length < 2) return null
  const leads = side * arm.sign > 0
  const i = arms.indexOf(arm)
  const other = arms[(i + (leads ? 1 : arms.length - 1)) % arms.length]
  const rounded = s.corners.find((c) => c.side === side && c.start === (end === 0))
  const points = rounded
    ? curvedCorner(rounded, arm)
    : leads
      ? sharpCorner(arm, other)
      : sharpCorner(other, arm)
  return points && { points, s: other.s, side: (leads ? -1 : 1) * other.sign, end: other.sign > 0 ? 0 : 1 }
}

function nearestOn(path, legs, p) {
  let best = { distance: Infinity, travelled: 0 }
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      length = legs[i] - legs[i - 1]
    if (!length) continue
    const dx = (path[i].x - a.x) / length,
      dz = (path[i].z - a.z) / length
    const t = clamp((p.x - a.x) * dx + (p.z - a.z) * dz, 0, length)
    const away = Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z)
    if (away < best.distance) best = { distance: away, travelled: legs[i - 1] + t }
  }
  return best
}

export function spotOn({ path, legs }, travelled) {
  let i = 1
  while (i < path.length - 1 && travelled > legs[i]) i++
  const t = clamp((travelled - legs[i - 1]) / (legs[i] - legs[i - 1] || 1), 0, 1)
  return { x: path[i - 1].x + (path[i].x - path[i - 1].x) * t, z: path[i - 1].z + (path[i].z - path[i - 1].z) * t }
}

export function sidewalkNetwork(network, channel) {
  const known = new Map()
  const isClear = (p) => (network.closest(p.x, p.z, null, true)?.edge ?? 10) > 0.3

  function survey(s, side) {
    const turns = [turnAt(s, side, 0), turnAt(s, side, 1)]
    const line = { ...s, x: s.x, z: s.z }
    const start = turns[0] ? along(line, turns[0].points[0]) : Math.min(6, s.length * 0.3),
      finish = turns[1] ? along(line, turns[1].points[0]) : Math.max(s.length - 6, s.length * 0.7)
    if (finish - start < 0.4) return null
    const offset = side * corridor(s)
    if (channel) {
      for (let t = start; t < finish; t += 2) {
        const p = point(s, t, offset)
        const bank = channel.distance(p.x, p.z)
        if (bank > 22.65 || bank < 18) continue
        const next = point(s, t + 2, offset)
        if (Math.abs(channel.distance(next.x, next.z) - bank) < 1) return null
      }
    }
    const path = [
      ...(turns[0] ? turns[0].points.slice(1).reverse() : []),
      point(s, start, offset),
      point(s, finish, offset),
      ...(turns[1] ? turns[1].points.slice(1) : []),
    ]
    const legs = [0]
    for (let i = 1; i < path.length; i++) legs.push(legs[i - 1] + distance(path[i - 1], path[i]))
    for (let t = start; t < finish; t += 2.5) if (!isClear(point(s, t, offset))) return null
    if (!path.every(isClear)) return null
    const ends = turns.map(
      (turn, end) =>
        turn && {
          ...turn,
          bend: end ? legs.at(-1) - legs[path.length - turn.points.length] : legs[turn.points.length - 1],
        },
    )
    return { s, side, path, legs, length: legs.at(-1), ends }
  }

  function at(s, side) {
    const id = `${s.x},${s.z},${s.u},${s.v},${side}`
    if (!known.has(id)) known.set(id, survey(s, side))
    return known.get(id)
  }

  function beyond(sidewalk, end) {
    const turn = sidewalk.ends[end]
    const next = turn && at(turn.s, turn.side)
    if (!next) return null
    const bend = next.ends[turn.end]?.bend ?? 0
    return turn.end === 0
      ? { sidewalk: next, travelled: bend, direction: 1 }
      : { sidewalk: next, travelled: next.length - bend, direction: -1 }
  }

  function crossings(sidewalk) {
    if (sidewalk.crossings) return sidewalk.crossings
    const opposite = at(sidewalk.s, -sidewalk.side)
    sidewalk.crossings = []
    if (!opposite) return sidewalk.crossings
    for (const mark of sidewalk.s.marks ?? []) {
      if (!mark.paint || mark.type === 'bump' || mark.type === 'exit') continue
      const direction = Math.sign(mark.dx * sidewalk.s.dx + mark.dz * sidewalk.s.dz)
      const curb = (side) => point(mark, 0, side * direction * (mark.width + 0.92))
      const here = nearestOn(sidewalk.path, sidewalk.legs, curb(sidewalk.side)),
        there = nearestOn(opposite.path, opposite.legs, curb(-sidewalk.side))
      if (Math.max(here.distance, there.distance) > 1.8) continue
      sidewalk.crossings.push({
        mark,
        travelled: here.travelled,
        heading: -sidewalk.side * direction,
        landing: { sidewalk: opposite, travelled: there.travelled },
      })
    }
    return sidewalk.crossings
  }

  function near(p, s = network.nearest(p.x, p.z)?.s) {
    const sidewalk = s && at(s, Math.sign(across(s, p)) || 1)
    return sidewalk && { sidewalk, ...nearestOn(sidewalk.path, sidewalk.legs, p) }
  }

  return { at, beyond, crossings, near }
}
