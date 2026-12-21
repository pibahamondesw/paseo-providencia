import { key } from './drive.js'
import { contains, penetration } from './impact.js'
import { point } from './rules.js'

const emptyCell = () => ({ trails: [], trees: [], lamps: [], benches: [], fences: [], ponds: [], courts: [], pergolas: [], portals: [] })
const spacing = 4
const fenceReach = 6
const edgesOf = (path) => path.map((a, i) => [a, path[(i + 1) % path.length]])
const edgeName = ([a, b]) => [a, b].map(String).sort().join('|')
const centreOf = (path) => ({
  x: path.reduce((sum, [x]) => sum + x / path.length, 0),
  z: path.reduce((sum, [, z]) => sum + z / path.length, 0),
})

function frameOf([[ax, az], [bx, bz]]) {
  const length = Math.hypot(bx - ax, bz - az)
  return { x: ax, z: az, dx: (bx - ax) / length, dz: (bz - az) / length, length }
}

function crossingAt([[ax, az], [bx, bz]], [[cx, cz], [dx, dz]]) {
  const across = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx)
  if (!across) return null
  const t = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / across,
    u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / across
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null
}

function resampled(path) {
  const points = [path[0]]
  for (let i = 1; i < path.length; i++) {
    const frame = frameOf([path[i - 1], path[i]])
    if (!frame.length) continue
    const steps = Math.max(1, Math.round(frame.length / spacing))
    for (let n = 1; n <= steps; n++) {
      const p = point(frame, (n * frame.length) / steps)
      points.push([p.x, p.z])
    }
  }
  return points
}

function splitByCell(path) {
  const runs = []
  let start = 0
  for (let i = 1; i < path.length; i++)
    if (i === path.length - 1 || key(...path[i]) !== key(...path[start])) {
      runs.push(path.slice(start, i + 1))
      start = i
    }
  return runs
}

function boundaries({ park, gardens, community, school, dogs, courts }) {
  return [
    { path: park, fence: 'railing', tone: 0x23302c },
    { path: gardens, fence: 'railing', tone: 0x23302c },
    { path: community, fence: 'bars', tone: 0x8f4a3b },
    { path: school, fence: 'bars', tone: 0xf0ece2 },
    { path: dogs, fence: 'railing', tone: 0x2f5a45 },
    ...courts.map((path) => ({ path, fence: 'mesh', tone: 0x2b5c4a })),
  ]
}

export function surveyedSector(sector, trees, { streetEdge, inBuilding, reserved }) {
  const cells = new Map()
  const cellAt = (k) => {
    if (!cells.has(k)) cells.set(k, emptyCell())
    return cells.get(k)
  }
  const grounds = [sector.park, sector.gardens, sector.community]
  const holds = (p) => grounds.some((path) => contains(path, p))
  const encloses = (p) => holds(p) || contains(sector.school, p)
  const inWater = (p, margin) =>
    sector.ponds.some(([path]) => penetration({ path, closed: true }, p, margin))
  const onCourt = (p, margin) =>
    sector.courts.some((path) => penetration({ path, closed: true }, p, margin))
  const isFree = (p, margin) =>
    streetEdge(p.x, p.z) > 3.35 + margin && !inBuilding(p, margin) && !reserved.has(p.x, p.z) && !inWater(p, margin + 0.3)

  const palmWalk = sector.walks.find(([surface]) => surface === 2)[1]
  const besidePalms = ({ x, z }) =>
    z > 1455 && z < 1626 && penetration({ path: palmWalk }, { x, z }, 9.5)

  for (const [surface, path] of sector.walks) {
    let run = []
    const finish = () => {
      if (run.length > 1)
        for (const trail of splitByCell(run)) {
          const [width, tone, y] = [[1.5, 0xd3bd94, 0.135], [1.1, 0xc4bfb4, 0.138], [2.6, 0xb9a48c, 0.15]][surface]
          cellAt(key(...trail[0])).trails.push(Object.assign(trail, { width, tone, y, plain: true }))
        }
      run = []
    }
    for (const spot of resampled(path)) {
      const [x, z] = spot
      if (streetEdge(x, z) > 0.4 && !inBuilding({ x, z }, 0.3)) run.push(spot)
      else finish()
    }
    finish()
  }

  const kept = []
  for (const [x, z] of trees) {
    const p = { x, z }
    if (!holds(p) || !isFree(p, 0.6) || onCourt(p, 0.6)) continue
    const seed = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1
    const inPark = contains(sector.park, p)
    const shape = besidePalms(p)
      ? { kind: 'palm', seed, height: 11.5 + seed * 3.5, crown: 3.1, girth: 0.24 }
      : inPark
        ? { kind: seed < 0.62 ? 'plane' : seed < 0.82 ? 'quillay' : 'jacaranda', seed, height: 6 + seed * 3.4, crown: 2.3 + seed, girth: 0.3 }
        : { kind: seed < 0.5 ? 'jacaranda' : 'plane', seed, height: 4.4 + seed * 2, crown: 1.8, girth: 0.2 }
    const tree = { x, z, seed, shape, onGrass: true, radius: shape.girth * 1.1 }
    kept.push(tree)
    cellAt(key(x, z)).trees.push(tree)
  }

  for (const [surface, path] of sector.walks) {
    if (surface === 1) continue
    const samples = resampled(path)
    for (let i = 3; i < samples.length - 1; i += 4) {
      const frame = frameOf([samples[i - 1], samples[i]])
      const side = i % 8 === 3 ? 1 : -1
      const p = point(frame, 0, side * (surface === 2 ? 3.1 : 2.1))
      if (!contains(sector.park, p) || !isFree(p, 0.5) || onCourt(p, 0.6) || kept.some((tree) => Math.hypot(tree.x - p.x, tree.z - p.z) < 1.2)) continue
      const seed = (Math.abs(p.x * 7.3 + p.z * 3.1) % 100) / 100
      if (i % 8 === 3) cellAt(key(p.x, p.z)).lamps.push({ ...p, seed, globes: true })
      else cellAt(key(p.x, p.z)).benches.push({ ...p, yaw: Math.atan2(frame.dz * side, frame.dx * side), seed })
    }
  }

  const drawn = new Set()
  for (const { path, fence, tone } of boundaries(sector))
    for (const edge of edgesOf(path)) {
      if (drawn.has(edgeName(edge))) continue
      drawn.add(edgeName(edge))
      const frame = frameOf(edge)
      const openings = []
      for (const [surface, walk] of sector.walks)
        for (let i = 1; i < walk.length; i++) {
          const t = crossingAt(edge, [walk[i - 1], walk[i]])
          if (t !== null) openings.push([t * frame.length, surface === 2 ? 2.8 : 1.6])
        }
      for (const [x, z] of sector.gates) {
        const t = (x - frame.x) * frame.dx + (z - frame.z) * frame.dz
        if (t > -1 && t < frame.length + 1 && Math.hypot(x - frame.x - frame.dx * t, z - frame.z - frame.dz * t) < 2.5)
          openings.push([t, path === sector.school ? 4 : 1.8])
      }
      if (fence === 'mesh') openings.push([frame.length / 2, 0.8])
      const isOpen = (t) => openings.some(([at, half]) => Math.abs(at - t) < half)
      const isClear = (t) => {
        const p = point(frame, t)
        return !isOpen(t) && streetEdge(p.x, p.z) > 0.9 && !inBuilding(p, 0.15) && !inWater(p, 0.3)
      }
      let from = null
      const stop = (to) => {
        if (from !== null && to - from > 0.7) {
          const a = point(frame, from),
            b = point(frame, to)
          cellAt(key(a.x, a.z)).fences.push({ kind: 'fence', fence, tone, seed: 0.5, path: [[a.x, a.z], [b.x, b.z]] })
        }
        from = null
      }
      const steps = Math.max(1, Math.ceil(frame.length / 0.5))
      for (let n = 0; n < steps; n++) {
        const t = (n * frame.length) / steps
        if (!isClear(t + frame.length / steps / 2)) stop(t)
        else if (from === null) from = t
        else if (t - from >= fenceReach) {
          stop(t)
          from = t
        }
      }
      stop(frame.length)
    }

  for (const [path, jets] of sector.ponds) {
    const centre = centreOf(path)
    cellAt(key(centre.x, centre.z)).ponds.push({
      path,
      jets: jets.map(([x, z], i) => ({ x, z, seed: i * 0.37, tall: jets.length > 1 })),
      grand: jets.length > 1,
      solid: { kind: 'fountain', closed: true, path },
    })
  }
  for (const path of sector.courts) {
    const centre = centreOf(path)
    cellAt(key(centre.x, centre.z)).courts.push({ path, centre })
  }
  const pergola = frameOf([[-156.6, 1497], [-144.6, 1545]])
  for (let t = 0; t < pergola.length - 1; t += 5) {
    const p = point(pergola, t)
    cellAt(key(p.x, p.z)).pergolas.push({ ...pergola, ...p, length: Math.min(5, pergola.length - t) })
  }
  const portals = []
  const schoolGate = edgesOf(sector.school).find(
    (edge) => sector.gates.some((gate) => String(gate) === String(edge[0])) && edge[0][1] < 1680,
  )
  if (schoolGate) {
    const [x, z] = schoolGate[0]
    const along = edgesOf(sector.school).find(([, b]) => b[0] === x && b[1] === z)
    const { dx, dz } = frameOf([along[0], schoolGate[1]])
    portals.push({ x, z, dx, dz })
    cellAt(key(x, z)).portals.push(portals[0])
  }
  const nothing = emptyCell()
  const at = (k) => cells.get(k) ?? nothing
  return {
    holds,
    encloses,
    at,
    portals,
    entrance: { x: -155.4, z: 1317.6, yaw: 0.25 },
    solids: (k) => {
      const { ponds, pergolas, portals } = at(k)
      return [
        ...ponds.map((pond) => pond.solid),
        ...pergolas.flatMap((frame) =>
          [-2.4, 2.4].map((o) => ({ kind: 'post', ...pick(point(frame, 0, o)), radius: 0.12 })),
        ),
        ...portals.flatMap((frame) =>
          [-4.4, 4.4].map((t) => ({ kind: 'post', ...pick(point(frame, t)), radius: 0.6 })),
        ),
      ]
    },
  }
}

const pick = ({ x, z }) => ({ x, z })
