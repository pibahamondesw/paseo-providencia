import { key } from './drive.js'
import { across, along, distance, point } from './rules.js'

export const brands = {
  Copec: { name: 'COPEC', band: 0x1f5fb4, accent: 0xe03a3e, ink: '#e03a3e', uniform: 'copec', shop: 'PRONTO', shopTone: 0xc8202f },
  Shell: { name: 'Shell', band: 0xf7c81e, accent: 0xd9291c, ink: '#d9291c', uniform: 'shell', shop: 'upa!', shopTone: 0xe2231a },
  Aramco: { name: 'aramco', band: 0x0a7f8c, accent: 0x84bd00, ink: '#0a5c96', uniform: 'aramco', shop: 'aStop', shopTone: 0x0a7f8c },
  Petrobras: { name: 'PETROBRAS', band: 0x0c8a4a, accent: 0xf5c518, ink: '#0c7a43', uniform: 'petrobras', shop: 'Spacio 1', shopTone: 0x0c8a4a },
  Petroprix: { name: 'petroprix', band: 0xf08a1d, accent: 0x20428f, ink: '#20428f', uniform: 'petroprix', shop: 'TIENDA', shopTone: 0x20428f },
}
export const fuels = [
  { grade: '93', price: 1263 },
  { grade: '95', price: 1311 },
  { grade: '97', price: 1345 },
  { grade: 'D', price: 1013 },
]

export const ceiling = 4.55
export function underCanopy({ canopy }, spot) {
  return Math.abs(along(canopy, spot)) < canopy.length / 2 && Math.abs(across(canopy, spot)) < canopy.depth / 2
}

const sidewalk = 3.3
const laneShift = 2.05
const pumpGap = 6.6
const rampWidth = 5.4
const columnWidth = 1

function enclosingBox(path) {
  const edges = path.map((p, i) => [p, path[(i + 1) % path.length]])
  const [[ax, az], [bx, bz]] = edges.reduce((a, b) =>
    Math.hypot(b[1][0] - b[0][0], b[1][1] - b[0][1]) > Math.hypot(a[1][0] - a[0][0], a[1][1] - a[0][1]) ? b : a,
  )
  const length = Math.hypot(bx - ax, bz - az)
  const frame = { x: ax, z: az, dx: (bx - ax) / length, dz: (bz - az) / length }
  const ts = path.map(([x, z]) => along(frame, { x, z })),
    os = path.map(([x, z]) => across(frame, { x, z }))
  const [t0, t1, o0, o1] = [Math.min(...ts), Math.max(...ts), Math.min(...os), Math.max(...os)]
  return { ...point(frame, (t0 + t1) / 2, (o0 + o1) / 2), dx: frame.dx, dz: frame.dz, long: t1 - t0, wide: o1 - o0 }
}

function servingStreets(network, box, street) {
  const nearest = new Map()
  for (const s of network.segments) {
    if (!s.name || s.length < 6) continue
    const t = Math.max(0, Math.min(s.length, along(s, box)))
    const edge = distance(point(s, t), box) - s.width
    if (edge < (nearest.get(s.name)?.edge ?? 32)) nearest.set(s.name, { s, edge })
  }
  const cost = ({ s, edge }) => edge + (s.name === street ? 0 : 14)
  return [...nearest.values()].sort((a, b) => cost(a) - cost(b)).map(({ s }) => s)
}

function placeCanopy(box, s) {
  const side = Math.sign(across(s, box)) || 1
  const sign = s.oneWay || side
  const heading = { dx: s.dx * sign, dz: s.dz * sign }
  const straight = box.dx * heading.dx + box.dz * heading.dz,
    turned = -box.dz * heading.dx + box.dx * heading.dz
  const parallel = Math.abs(straight) > Math.abs(turned)
  const flip = Math.sign(parallel ? straight : turned)
  const axis = parallel ? { dx: box.dx * flip, dz: box.dz * flip } : { dx: -box.dz * flip, dz: box.dx * flip }
  return {
    x: box.x,
    z: box.z,
    ...axis,
    yaw: Math.atan2(axis.dx, -axis.dz),
    length: Math.max(8, parallel ? box.long : box.wide),
    depth: Math.max(8, parallel ? box.wide : box.long),
    front: -side * sign,
    s,
    sign,
  }
}

export function stationAt(entry, city) {
  const [, canopyIndex, , street] = entry
  const box = enclosingBox(city.buildings[canopyIndex][1])
  for (const s of servingStreets(city.network, box, street)) {
    const station = layout(entry, box, s, city)
    if (station) return station
  }
  return null
}

function layout([name, canopyIndex, shopIndex], box, s, { network, buildings, blocked }) {
  const canopy = placeCanopy(box, s)
  const at = (t, u) => point(canopy, t, u * canopy.front)
  const local = (p) => ({ t: along(canopy, p), u: across(canopy, p) * canopy.front })
  const curb = (t, gap) => {
    for (let u = canopy.depth / 2 - 1; u < 40; u += 0.25) {
      const p = at(t, u)
      const near = network.closest(p.x, p.z, null, true)
      if (near && near.edge <= gap) return u
    }
    return null
  }
  const half = canopy.length / 2
  const backWall = (t) => {
    const reach = canopy.depth / 2 + 3
    let u = canopy.depth / 2
    while (u > -reach && !blocked(at(t, u - 0.5), 0.1)) u -= 0.5
    return u
  }
  const columns = []
  for (let t = -Math.ceil(half + 7); t <= half + 7; t += columnWidth) {
    const start = curb(t, sidewalk),
      street = curb(t, 0)
    const back = backWall(t)
    columns.push(start === null || street === null || street - start > 8 || start - back < 2 ? { t } : { t, back, start, street })
  }
  const columnAt = (t) => columns[Math.round((t - columns[0].t) / columnWidth)]
  const canRamp = (t) =>
    [-1, -0.5, 0, 0.5, 1].every((k) => {
      const column = columnAt(t + (k * rampWidth) / 2)
      if (column?.start === undefined) return false
      const p = at(column.t, column.street)
      const near = network.closest(p.x, p.z, null, true)
      return near.s.name === s.name && !near.s.marks?.some((m) => distance(point(near.s, m.t), p) < near.s.width + 4)
    })
  const ramps = [-1, 1].map((end) => {
    for (let t = half + 2.5; t > 2.6; t -= 0.5) if (canRamp(end * t)) return end * t
    return null
  })
  if (ramps.some((t) => t === null)) return null

  const rows = canopy.depth <= 9.5 ? 1 : canopy.depth <= 17 ? 2 : 3
  const perRow = canopy.length < 9.5 ? 1 : canopy.length < 20 ? 2 : 3
  const pumps = [],
    bays = []
  for (let row = 0; row < rows; row++)
    for (let i = 0; i < perRow; i++) {
      const t = (i - (perRow - 1) / 2) * pumpGap,
        u = (row - (rows - 1) / 2) * pumpGap
      const pump = { ...at(t, u), t, u, row, radius: 0.5, kind: 'pump' }
      pumps.push(pump)
      for (const lane of [1, -1]) {
        const spot = at(t, u + lane * laneShift)
        if ([-2, 0, 2].some((d) => blocked(at(t + d, u + lane * laneShift), 1))) continue
        bays.push({
          ...spot,
          t,
          u: u + lane * laneShift,
          yaw: canopy.yaw,
          dx: canopy.dx,
          dz: canopy.dz,
          pump,
          pumpSide: -lane * canopy.front,
        })
      }
    }
  const reachable = bays.filter((bay) => {
    const entry = at(ramps[0], columnAt(ramps[0]).start)
    for (let f = 0; f <= 1; f += 0.1) {
      const turn = at(Math.min(ramps[0], bay.t - 5), bay.u)
      const a = { x: entry.x + (turn.x - entry.x) * f, z: entry.z + (turn.z - entry.z) * f }
      const b = { x: turn.x + (bay.x - turn.x) * f, z: turn.z + (bay.z - turn.z) * f }
      if (blocked(a, 0.9) || blocked(b, 0.9)) return false
    }
    return true
  })
  if (!reachable.length) return null
  reachable.sort((a, b) => b.u - a.u || b.t - a.t)

  function holds(p, margin = 0) {
    if (Math.abs(p.x - canopy.x) > 45 || Math.abs(p.z - canopy.z) > 45) return false
    const { t, u } = local(p)
    const column = columnAt(t)
    if (column?.start === undefined) return false
    if (u >= column.back - margin && u <= column.start + 0.4) return true
    return u > column.start && u <= column.street + 0.6 && ramps.some((ramp) => Math.abs(ramp - t) < rampWidth / 2 + margin)
  }
  const verge = (t, inset) => {
    const column = columnAt(t)
    return column?.start === undefined ? null : at(t, column.start - inset)
  }
  const islandEnds = [-1, 1].map((end) => end * (((perRow - 1) / 2) * pumpGap + 1.9))
  const pillars = Array.from({ length: rows }, (_, row) => (row - (rows - 1) / 2) * pumpGap).flatMap((u) =>
    islandEnds.map((t) => ({ ...at(t, u), t, u, radius: 0.34, kind: 'post' })),
  )
  const frontLane = Math.max(...reachable.map((bay) => bay.u))
  const clearOfBays = (p, radius) => p && reachable.every((bay) =>
    Math.abs(along(bay, p)) > 3 + radius || Math.abs(across(bay, p)) > 1.25 + radius)
  const flags = [0, 1.7]
    .map((d) => verge(ramps[0] + rampWidth / 2 + 1.6 + d, 0.9))
    .filter((p) => clearOfBays(p, 0.1))
  let totem
  for (let t = ramps[1] - rampWidth / 2 - 1.3; t > ramps[0] + rampWidth / 2 + 1; t -= 0.5) {
    const p = verge(t, 1.1)
    if (!clearOfBays(p, 0.75) || flags.some((flag) => distance(p, flag) < 1.25)) continue
    totem = p
    break
  }
  const [bedFrom, bedTo] = [ramps[0] + rampWidth / 2 + 0.6, ramps[1] - rampWidth / 2 - 2.4]
  const middle = columnAt((bedFrom + bedTo) / 2)
  const planter =
    bedTo > bedFrom && (!totem || along(canopy, totem) > bedTo + 0.6) && middle?.start - frontLane > 3.4 ? { from: bedFrom, to: bedTo, u: (t) => (columnAt(t).start ?? middle.start) - 0.75 } : null
  const shopPath = shopIndex >= 0 ? buildings[shopIndex][1] : freeKiosk(canopy, at, blocked, network)
  const entrance = columnAt(ramps[0])
  const station = {
    name,
    brand: brands[name],
    x: canopy.x,
    z: canopy.z,
    yaw: canopy.yaw,
    cell: key(canopy.x, canopy.z),
    canopy,
    at,
    columns: columns.filter((c) => c.start !== undefined),
    ramps,
    rampWidth,
    rows,
    islandEnds,
    pumps,
    bays: reachable,
    pillars,
    totem,
    flags,
    planter,
    shopPath,
    shopIndex,
    canopyIndex,
    holds,
    solids: [
      ...pumps,
      ...pillars,
      ...(totem ? [{ kind: 'post', x: totem.x, z: totem.z, radius: 0.6 }] : []),
      ...flags.map(({ x, z }) => ({ kind: 'post', x, z, radius: 0.07 })),
      ...(shopPath && shopIndex < 0 ? [{ kind: 'building', closed: true, path: shopPath }] : []),
    ],
  }
  station.target = {
    ...reachable[0],
    s,
    sign: s.oneWay ? undefined : canopy.sign,
    name: name + ' · ' + s.name,
    approach: [at(ramps[0], entrance.street), at(ramps[0], entrance.start)],
    station,
  }
  return station
}

function freeKiosk(canopy, at, blocked, network) {
  const [w, d] = [8, 5]
  const spots = [
    ...[0, -4, 4].map((t) => [t, -(canopy.depth / 2 + 4.5 + d / 2)]),
    ...[-1, 1].map((k) => [k * (canopy.length / 2 + 9), -canopy.depth / 2]),
  ]
  for (const [t, u] of spots) {
    const free = [-0.5, 0, 0.5].every((a) =>
      [-0.5, 0, 0.5].every((b) => {
        const p = at(t + a * w, u + b * d)
        return !blocked(p, 0.4) && (network.closest(p.x, p.z, null, true)?.edge ?? 9) > 4
      }),
    )
    if (free)
      return [
        [-0.5, 0.5],
        [0.5, 0.5],
        [0.5, -0.5],
        [-0.5, -0.5],
      ].map(([a, b]) => Object.values(at(t + a * w, u + b * d)))
  }
  return null
}
