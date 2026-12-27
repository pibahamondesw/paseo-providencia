import { across, along, point } from './rules.js'
import { pavement } from './terrain.js'

export const sidewalkReach = 3.35
const sidewalkTone = 0xb3aea3,
  curbSide = 0xa09c93,
  curbTop = 0xb9b5ab,
  curbYellow = 0xc9a03a,
  gutterTone = 0x8b8880
const surfaceMark = { tiles: 512, paint: 1024, curb: 2048 }

export function markSurface(batch, kind, over, start, end) {
  const base = surfaceMark[kind]
  batch.uv.splice(-8, 8, base + over, start, base + over, end, base, end, base, start)
}

const isJunction = (node) => node.arms.length > 2
const meetsAvenue = (node) => isJunction(node) && node.arms.some(({ s }) => s.lanes > 2)

export function distanceToCorner(s, end, limit = 12) {
  let node = s.arms[end].node,
    from = s,
    travelled = 0
  while (!isJunction(node) && travelled < limit) {
    const next = node.arms.find((arm) => arm.s !== from)
    if (!next) return Infinity
    travelled += next.s.length
    from = next.s
    node = next.s.arms.find((arm) => arm.node !== node)?.node ?? node
  }
  return meetsAvenue(node) ? travelled : Infinity
}

const noParking = 10
const cornersOf = new WeakMap()

export function curbTone(s, t, side = 0) {
  if (s.lanes > 2) return curbYellow
  if (s.stops?.some((stop) => Math.abs(along(s, stop) - t) < noParking && Math.sign(across(s, stop)) === side)) return curbYellow
  if (!cornersOf.has(s)) cornersOf.set(s, [distanceToCorner(s, 0), distanceToCorner(s, 1)])
  const [before, after] = cornersOf.get(s)
  return Math.min(before + t, after + s.length - t) < noParking ? curbYellow : null
}

export const cornerTone = ({ a }) => (meetsAvenue(a.node) ? curbYellow : null)

export function openReach(edgeOfOthers, full = sidewalkReach) {
  if (edgeOfOthers(0) < 0.1) return 0
  const isOurs = (o) => edgeOfOthers(o) >= o - 0.03
  if (isOurs(full)) return full
  let near = 0,
    far = full
  for (let i = 0; i < 6; i++) {
    const middle = (near + far) / 2
    if (isOurs(middle)) near = middle
    else far = middle
  }
  return near
}

const curbWide = 0.28

export function sidewalkCuts(start, stop, reachAt) {
  const cuts = [start]
  let t = start
  while (t < stop - 0.01) {
    const nearEnd = Math.min(t - start, stop - t) < 5
    t = Math.min(stop, t + (nearEnd && reachAt(t) < sidewalkReach ? 0.4 : 2))
    cuts.push(t)
  }
  return cuts
}

function drivewayCuts(s, side, stations) {
  const ramps = []
  for (const station of stations) {
    if (Math.abs(across(s, station)) > s.width + 45 || Math.abs(along(s, station) - s.length / 2) > s.length / 2 + 45) continue
    const curb = point(s, 0, side * s.width)
    const cos = station.canopy.dx * s.dx + station.canopy.dz * s.dz
    if (Math.abs(cos) < 0.5) continue
    for (const ramp of station.ramps) {
      const center = (ramp - along(station.canopy, curb)) / cos
      if (center < -6 || center > s.length + 6) continue
      if (!station.holds(point(s, center, side * (s.width + 0.18)))) continue
      ramps.push({ center, half: station.rampWidth / (2 * Math.abs(cos)) })
    }
  }
  return ramps
}

export function drawSidewalk(b, s, side, { start, stop, edgeOf, lawnAt, stations = [] }) {
  const ramps = drivewayCuts(s, side, stations)
  const lowered = (t) => ramps.some(({ center, half }) => Math.abs(t - center) <= half + 0.001)
  const { width } = s
  const at = (t, o, y) => {
    const { x, z } = point(s, t, side * (width + o))
    return [x, y === pavement && !o && lowered(t) ? 0.015 : y, z]
  }
  const reachAt = (t) => openReach((o) => edgeOf(t, side * (width + o)))
  const top = (t, end, inner, outer, tone, mark) => {
    if (outer[0] <= inner && outer[1] <= inner) return
    const corners = [
      [t, Math.max(inner, outer[0])],
      [end, Math.max(inner, outer[1])],
      [end, Math.min(inner, outer[1])],
      [t, Math.min(inner, outer[0])],
    ]
    if (side < 0) corners.reverse()
    b.face(...corners.map(([d, o]) => at(d, o, pavement)), tone, 1, 1, true)
    if (!mark) return
    b.uv.splice(-8, 8, ...corners.flatMap(([d, o]) => [surfaceMark[mark] + o, d]))
  }
  if (stop - start < 5 && reachAt((start + stop) / 2) < 1.2) return
  const cuts = sidewalkCuts(start, stop, reachAt)
  for (const { center, half } of ramps)
    for (const d of [-half - 0.55, -half, half, half + 0.55])
      if (center + d > start && center + d < stop) cuts.push(center + d)
  if (ramps.length) cuts.sort((a, b) => a - b)
  let from = reachAt(start)
  for (const [i, end] of cuts.slice(1).entries()) {
    const t = cuts[i],
      middle = (t + end) / 2
    const to = reachAt(end)
    const reaches = [from, to]
    from = to
    if (Math.max(...reaches) < 0.3 || Math.min(...reaches) < 0.05) continue
    if (edgeOf(middle, side * (width - 0.18)) >= 0.1) b.strip(s, t, end, side * (width - 0.18), 0.36, 0.003, gutterTone)
    const median = Math.min(...reaches) < sidewalkReach || edgeOf(middle, side * (width + sidewalkReach)) < 5
    const planted = median && lawnAt(point(s, middle, side * (width + Math.min(1.4, Math.max(...reaches)))))
    const painted = planted || lowered(t) || lowered(end) ? null : curbTone(s, middle, side)
    b.face(at(t, 0, -0.095), at(end, 0, -0.095), at(end, 0, pavement), at(t, 0, pavement), painted ?? curbSide)
    if (Math.min(...reaches) === sidewalkReach)
      b.face(at(t, sidewalkReach, -0.095), at(end, sidewalkReach, -0.095), at(end, sidewalkReach, pavement), at(t, sidewalkReach, pavement), curbSide)
    top(t, end, 0, reaches.map((reach) => Math.min(curbWide, reach)), painted ?? curbTop, painted && 'curb')
    top(t, end, curbWide, reaches, planted || sidewalkTone, planted ? null : 'tiles')
  }
}

export function drawBends(b, s, edgeAt) {
  const { node } = s.arms[1]
  if (node.arms.length !== 2) return
  const [other] = node.arms.filter((arm) => arm.s !== s)
  if (!other) return
  const turn = -s.dx * other.dz + s.dz * other.dx
  if (Math.abs(turn) < 0.02) return
  const side = turn > 0 ? 1 : -1
  const spoke = ({ dx, dz }, o, y) => [node.x - dz * side * o, y, node.z + dx * side * o]
  const ways = [s, other]
  const wide = Math.min(s.width, other.s.width)
  const heading = Math.atan2(s.dx + other.dx, s.dz + other.dz)
  const edgeOutside = (o) => edgeAt(node.x - Math.cos(heading) * side * (wide + o), node.z + Math.sin(heading) * side * (wide + o))
  const reach = openReach((o) => (o ? edgeOutside(o) : 1))
  if (reach < 0.3) return
  const ring = (inner, outer, tone) => {
    const corners = [spoke(ways[0], outer, pavement), spoke(ways[1], outer, pavement), spoke(ways[1], inner, pavement), spoke(ways[0], inner, pavement)]
    b.face(...(side < 0 ? corners.reverse() : corners), tone, 1, 1, true)
  }
  ring(wide, wide + curbWide, curbTone(s, s.length, side) ?? curbTop)
  ring(wide + curbWide, wide + Math.max(curbWide, reach), sidewalkTone)
  b.face(spoke(ways[0], wide, -0.095), spoke(ways[1], wide, -0.095), spoke(ways[1], wide, pavement), spoke(ways[0], wide, pavement), curbTone(s, s.length, side) ?? curbSide)
}
