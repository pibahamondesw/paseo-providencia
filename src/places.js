import { withPlantKitchens } from './plant-kitchens.js'
import { key, randomSource, tile } from './drive.js'
import { across, along, distance, point } from './rules.js'
import { crossesRiver, railings, riverChannel } from './terrain.js'
import { contains, penetration } from './impact.js'
import { monttBlock } from './paving.js'
import { coniferShape } from './evergreens.js'
import { treeShape } from './trees.js'
import { towerLook } from './skyline.js'
import { reservedSpots } from './shops.js'
import { surveyedSector } from './sector.js'
import { stationAt } from './stations.js'
import { isDealer, showroomAt } from './showrooms.js'
import { freestandingMurals, muralEnds } from './murals.js'
import { landmarkFootprints, replacedBuildings } from './landmarks.js'

const sidewalkWidth = 3.35
const pathSpacing = 52
const bounds = { west: -3120, east: 2610, north: -2050, south: 3340 }

const hash = (x, z) => {
  const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453
  return n - Math.floor(n)
}
const area = (path) =>
  Math.abs(
    path.reduce(
      (sum, [x, z], i) => sum + x * path[(i + 1) % path.length][1] - path[(i + 1) % path.length][0] * z,
      0,
    ),
  ) / 2

const cellOf = (k) => {
  const i = Math.round(k / 1000)
  const j = k - i * 1000
  return { x: i * tile, z: j * tile }
}

function boundingBox({ path, x, z, radius }) {
  if (!path) return { west: x - radius, east: x + radius, north: z - radius, south: z + radius }
  const xs = path.map((p) => p[0]),
    zs = path.map((p) => p[1])
  return { west: Math.min(...xs), east: Math.max(...xs), north: Math.min(...zs), south: Math.max(...zs) }
}

function cellsTouching(path) {
  const xs = path.map(([x]) => x),
    zs = path.map(([, z]) => z)
  const keys = []
  for (let i = Math.floor(Math.min(...xs) / tile); i <= Math.floor(Math.max(...xs) / tile); i++)
    for (let j = Math.floor(Math.min(...zs) / tile); j <= Math.floor(Math.max(...zs) / tile); j++)
      keys.push(i * 1000 + j)
  return keys
}

function spatialIndex() {
  const cells = new Map()
  const add = (path, value) => {
    for (const k of cellsTouching(path)) {
      if (!cells.has(k)) cells.set(k, [])
      cells.get(k).push(value)
    }
  }
  return { add, at: (k) => cells.get(k) ?? [] }
}

const pathAlongZ = (i, z) => i * pathSpacing - 7 * Math.sin(z / 31)
const pathAlongX = (j, x) => j * pathSpacing - 7 * Math.sin(x / 37)

function distanceToPath(x, z) {
  const i = Math.round((x + 7 * Math.sin(z / 31)) / pathSpacing),
    j = Math.round((z + 7 * Math.sin(x / 37)) / pathSpacing)
  return Math.min(Math.abs(x - pathAlongZ(i, z)), Math.abs(z - pathAlongX(j, x)))
}

function pathCrossing(i, j) {
  let x = i * pathSpacing,
    z = j * pathSpacing
  for (let n = 0; n < 8; n++) {
    x = pathAlongZ(i, z)
    z = pathAlongX(j, x)
  }
  return { x, z }
}

const towerHeight = 19
export const metroSize = { halfLength: 2.7, halfWidth: 1.05, depth: 2.7 }
const clearOfWalkers = 2.65

const stairShifts = [0, 1.5, -1.5, 3, -3, 4.5, -4.5, 6, -6, 8, -8, 10, -10]
const stairSpan = { back: metroSize.halfLength + 0.4, front: metroSize.halfLength + 1.6, half: metroSize.halfWidth + 0.45 }

export function overStairs(entrance, p, margin = 0) {
  const t = along(entrance, p)
  return t > -stairSpan.back - margin && t < stairSpan.front + margin && Math.abs(across(entrance, p)) < stairSpan.half + margin
}

function stairOutline(entrance) {
  const points = []
  for (let t = -stairSpan.back; t <= stairSpan.front + 0.01; t += (stairSpan.back + stairSpan.front) / 6)
    for (const o of [-stairSpan.half, 0, stairSpan.half]) points.push(point(entrance, t, o))
  return points
}

function metroEntrance(network, p, station, ref, margin, shift = 0) {
  const near = network.closest(p.x, p.z, null, true)
  if (!near) return null
  const s = near.s
  const offset = across(s, p)
  const side = Math.sign(offset) || 1
  const curb = Math.max(margin, Math.abs(offset) - s.width)
  const center = point(s, along(s, p) + shift, side * (s.width + curb))
  const heading = hash(p.x, p.z) < 0.5 ? 1 : -1
  const frame = { ...center, dx: s.dx * heading, dz: s.dz * heading }
  const [a, b, c, d] = rectangle(frame, 0, 0, metroSize.halfLength, metroSize.halfWidth)
  return { kind: 'wall', path: [c, d, a, b], walls: [c, d, a, b], ...frame, street: s, station, ref, yaw: Math.atan2(frame.dx, -frame.dz) }
}

const rectangle = (frame, t, o, halfLength, halfWidth) =>
  [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]) => {
    const p = point(frame, t + a * halfLength, o + b * halfWidth)
    return [p.x, p.z]
  })

function greenness({ x: west, z: north, step, width, data }) {
  const cells = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
  return (x, z) => (cells[Math.floor((z - north) / step) * width + Math.floor((x - west) / step)] ?? 60) / 255
}

export function cityPlaces(data, network, detail = null) {
  const vegetation = detail ? greenness(detail.green) : () => 0.4
  const channel = riverChannel(data.river[0])
  const reserved = reservedSpots(network)
  const houses = spatialIndex(),
    greens = spatialIndex(),
    games = spatialIndex(),
    parapets = spatialIndex()
  const schools=[]
  const towers = []
  const canopies = new Set(detail?.fuel?.map(([, canopy]) => canopy)),
    roofs = new Map(),
    shopHouses = new Map()
  for (const [index, house] of data.buildings.entries()) {
    const [height, path] = house
    if (area(path) < 38 || path.some(([x, z]) => reserved.has(x, z))) continue
    if(detail?.institutions?.[index]?.[1]===6) schools.push({x:path[0][0],z:path[0][1]})
    const place = {
      kind: 'building',
      path,
      closed: true,
      height: height || (detail ? (detail.levels.charCodeAt(index) - 48) * 3.2 : 0),
      house,
      landmark: detail && replacedBuildings.has(index),
      institution: detail?.institutions?.[index],
      civic: detail?.civic?.[index],
      finish: detail?.sector?.finishes[index],
      roof: detail && parseInt(detail.roofs.palette[parseInt(detail.roofs.data[index], 12)], 16),
    }
    if (place.height >= towerHeight && !place.landmark && !canopies.has(index)) {
      place.look = towerLook(path, place.height)
      towers.push(place)
    }
    if (canopies.has(index)) roofs.set(index, place)
    else houses.add(path, place)
    shopHouses.set(index, place)
  }
  if (detail)
    for (const [height, path] of landmarkFootprints)
      houses.add(path, { kind: 'building', path, closed: true, height, landmark: true })
  const mappedTrees = spatialIndex(),
    artworks = spatialIndex(),
    signs = spatialIndex()
  for (const [x, z] of detail?.trees ?? []) mappedTrees.add([[x, z]], { x, z })
  for (const [x, z, name, type] of detail?.art ?? [])
    if ((network.closest(x, z, null, true)?.edge ?? 9) > 0.6)
      artworks.add([[x, z]], {
        kind: 'statue',
        x,
        z,
        radius: /Obelisco|Virgen de la Inm|Fuente/.test(name) ? 4.5 : type === 'bust' ? 0.5 : 1.1,
      })
  const dealers = []
  const shopSign = (x, z, name, kind) => {
    const sign = { x, z, name, kind }
    signs.add([[x, z]], sign)
    if (kind === 5 && isDealer(name)) dealers.push(sign)
  }
  const shops = detail?.shops && withPlantKitchens(detail.shops)
  for (const shop of shops ?? []) shopSign(...shop)
  if (detail?.shops && !dealers.some(({ name }) => name === 'Red Cars Bilbao')) shopSign(-579, 1406, 'Red Cars Bilbao', 5)
  for (const path of data.parks) greens.add(path, path)

  const memo = (build) => {
    const cache = new Map()
    return (item) => {
      if (!cache.has(item)) cache.set(item, build(item))
      return cache.get(item)
    }
  }
  const streetEdge = (x, z, ignore = null) => network.closest(x, z, ignore, true)?.edge ?? 100
  const inBuilding = (p, margin = 0) =>
    cellsTouching([
      [p.x - margin, p.z - margin],
      [p.x + margin, p.z + margin],
    ]).some((k) => houses.at(k).some((b) => penetration(b, p, margin || 0.01)))
  const stations = (detail?.fuel ?? []).flatMap((entry) => {
    const station = stationAt(entry, { network, buildings: data.buildings, blocked: inBuilding })
    const roof = roofs.get(entry[1])
    if (!station) {
      if (roof) houses.add(roof.path, roof)
      return []
    }
    const shop = shopHouses.get(station.shopIndex)
    if (shop) shop.landmark = true
    return [station]
  })
  const onForecourt = (p, margin = 0) => stations.some((station) => station.holds(p, margin))
  network.forecourt = onForecourt
  const subway = spatialIndex(),
    subwayEntrances = []
  const onStairs = (p, margin = 0) => subwayEntrances.some((entrance) => distance(entrance, p) < 9 + margin && overStairs(entrance, p, margin))
  const fitsStairs = (candidate) =>
    stairOutline(candidate).every((p) => streetEdge(p.x, p.z) > 0.45 && !inBuilding(p, 0.35) && !onForecourt(p, 0.5) && !onStairs(p, 0.6)) &&
    !candidate.street.stops?.some((stop) => distance(stop, candidate) < 7)
  for (const [x, z, station, ref] of detail?.metro ?? []) {
    const candidates = [clearOfWalkers, metroSize.halfWidth + 0.5].map((margin) =>
      stairShifts.map((shift) => metroEntrance(network, { x, z }, station, ref, margin, shift)).filter(Boolean),
    )
    const entrance = candidates.flat().find(fitsStairs) ?? candidates.map(([first]) => first).find((first) => first && !inBuilding(first, 1.1))
    if (!entrance || (!ref && subwayEntrances.some((other) => distance(other, entrance) < 9))) continue
    subway.add(entrance.walls, entrance)
    subwayEntrances.push(entrance)
  }

  network.metro = subwayEntrances
  const sector = detail?.sector && surveyedSector(detail.sector, detail.trees, { streetEdge, inBuilding, reserved })

  const overhang = 1
  function clearanceFromBuildings(p, reach = 5.6) {
    const around = cellsTouching([
      [p.x - reach, p.z - reach],
      [p.x + reach, p.z + reach],
    ])
    let clearance = reach
    for (const building of new Set(around.flatMap((k) => houses.at(k)))) {
      const touch = penetration(building, p, reach)
      if (touch) clearance = Math.min(clearance, reach - touch.depth)
    }
    return clearance - overhang
  }

  const isGreen = ({ x, z }) => greens.at(key(x, z)).some((path) => contains(path, { x, z }))

  function isOpenGreen(x, z, margin) {
    if (streetEdge(x, z) < sidewalkWidth + margin || channel.distance(x, z) < 23 + margin) return false
    const p = { x, z }
    return (
      greens.at(key(x, z)).some((path) => contains(path, p)) &&
      !reserved.has(x, z) &&
      !sector?.holds(p) &&
      !onForecourt(p, margin + 1) &&
      !inBuilding(p, margin + 0.4)
    )
  }

  const furniture = memo((s) => {
    const { length, width, dx, dz } = s
    const items = []
    const overRiver = crossesRiver(s, channel)
    const spacing = 10.7
    const real = [
      ...new Set(
        [0, 0.5, 1].map((f) => point(s, length * f)).flatMap(({ x, z }) => mappedTrees.at(key(x, z))),
      ),
    ].filter((tree) => {
      const t = along(s, tree)
      const o = Math.abs(across(s, tree))
      return t > 0 && t < length && o > width + 0.5 && o < width + 3.2
    })
    const surveyed = real.length >= Math.max(2, length / 30)
    for (const side of [-1, 1]) {
      const corners = s.corners.filter((c) => c.side === side)
      const start = corners.find((c) => c.start)?.trim ?? 0
      const stop = length - (corners.find((c) => !c.start)?.trim ?? 0)
      const isFree = (t, o, x, z) =>
        !(
          (overRiver && channel.distance(x, z) < 26) ||
          s.stops?.some((p) => Math.hypot(p.x - x, p.z - z) < 4.8) ||
          reserved.has(x, z) ||
          onForecourt({ x, z }, 1) ||
          onStairs({ x, z }, 0.7) ||
          t < start + 1 ||
          t > stop - 1 ||
          streetEdge(s.x + dx * t - dz * o, s.z + dz * t + dx * o, s) < 2.2 ||
          s.marks?.some((m) => Math.abs(m.t - t) < 3.2)
        )
      for (let i = Math.ceil((s.start - 4) / spacing); ; i++) {
        const t = i * spacing + 4 - s.start
        if (t >= length) break
        const o = (width + 1.67) * side
        const { x, z } = point(s, t, o)
        if (isFree(t, o, x, z)) {
          const isLamp = (i + (side === 1 ? 1 : 0)) % 4 === 0
          const clearance = clearanceFromBuildings({ x, z })
          const bare = surveyed || vegetation(x, z) < 0.1 + hash(z, x) * 0.12
          const shape = isLamp || bare ? null : treeShape(hash(x, z), clearance)
          if (isLamp && clearance > -0.7) items.push({ kind: 'lamp', x, z, side, radius: 0.16 })
          else if (shape) items.push({ kind: 'tree', x, z, side, shape, radius: shape.girth * 1.1 })
        }
        const beside = t + spacing / 2
        const spot = point(s, beside, side * (width + 2.75))
        if ((i + 2 * side) % 4 === 0 && isFree(beside, o, spot.x, spot.z) && !inBuilding(spot, 0.4))
          items.push({ kind: hash(spot.x, spot.z) < 0.55 ? 'bin' : 'planter', ...spot, yaw: s.yaw, side })
      }
    }
    if (surveyed)
      for (const tree of real) {
        const side = Math.sign(across(s, tree))
        const t = along(s, tree),
          o = (width + Math.min(2.6, Math.max(1.1, Math.abs(across(s, tree)) - width))) * side
        const spot = point(s, t, o)
        if (
          streetEdge(spot.x, spot.z, s) < 1 ||
          s.marks?.some((m) => Math.abs(m.t - t) < 2.4) ||
          s.stops?.some((p) => distance(p, spot) < 4.8) ||
          reserved.has(spot.x, spot.z) ||
          onForecourt(spot, 1) ||
          onStairs(spot, 0.7)
        )
          continue
        if (
          items.some((item) => distance(item, spot) < 2.3) ||
          (overRiver && channel.distance(spot.x, spot.z) < 26)
        )
          continue
        const shape = treeShape(hash(spot.x, spot.z), clearanceFromBuildings(spot))
        if (shape) items.push({ kind: 'tree', ...spot, side, shape, radius: shape.girth * 1.1 })
      }
    return items
  })

  const entrance = memo((building) => {
    const { path, height } = building
    const [cx, cz] = path.reduce(([x, z], p) => [x + p[0] / path.length, z + p[1] / path.length], [0, 0])
    let best
    for (let i = 0; i < path.length; i++) {
      const [ax, az] = path[i],
        [bx, bz] = path[(i + 1) % path.length]
      const wide = Math.hypot(bx - ax, bz - az)
      if (wide < 3.4) continue
      const x = (ax + bx) / 2,
        z = (az + bz) / 2
      const near = network.closest(x, z, null, true)
      if (!near || near.edge < 1.2 || near.edge > 15 || near.edge >= (best?.edge ?? Infinity)) continue
      let nx = (bz - az) / wide,
        nz = (ax - bx) / wide
      if (contains(path, { x: x + nx * 0.3, z: z + nz * 0.3 })) {
        nx = -nx
        nz = -nz
      } else if (!contains(path, { x: x - nx * 0.3, z: z - nz * 0.3 }) && nx * (x - cx) + nz * (z - cz) < 0) {
        nx = -nx
        nz = -nz
      }
      const toStreet = { x: -near.rx / near.distance, z: -near.rz / near.distance }
      if (nx * toStreet.x + nz * toStreet.z < 0.6) continue
      best = {
        x,
        z,
        dx: nx,
        dz: nz,
        edge: near.edge,
        s: near.s,
        wide,
        shop: near.edge < 10 && wide > 6 && height >= 6 && near.s.lanes >= 3,
      }
    }
    return best ? { ...best, seed: hash(best.x, best.z), building } : null
  })

  const ownHouses = memo((k) => houses.at(k).filter(({ path }) => key(...path[0]) === k))
  const entrances = memo((k) => ownHouses(k).map(entrance).filter(Boolean))

  const driveways = memo((k) =>
    entrances(k).flatMap((door) => {
      if (
        door.building.institution ||
        sector?.encloses(door) ||
        door.building.landmark ||
        onForecourt(point(door, 4), 1) ||
        door.shop ||
        door.building.civic?.[0] ||
        door.edge < 8.2 ||
        door.building.height > 16 ||
        door.seed > 0.6
      )
        return []
      for (const shift of [2.9, -2.9, 4.4, -4.4]) {
        const pose = { ...point(door, 2.6, shift), dx: door.dx, dz: door.dz }
        const exit = point(pose, door.edge - 2.6)
        if (inBuilding(pose, 2.3) || [pose, exit].some((p) => onStairs(p, 2)) || channel.distance(pose.x, pose.z) < 30) continue
        const s = door.s
        const t = along(s, pose)
        if (t < 14 || t > s.length - 20 || s.marks?.some((m) => Math.abs(m.t - t) < 9)) continue
        if (s.stops?.some((stop) => distance(stop, exit) < 12)) continue
        if (
          furniture(s).some(
            (item) =>
              Math.abs(across(pose, item)) < 1.9 && along(pose, item) > -1 && distance(item, pose) < 16,
          )
        )
          continue
        return [
          { ...pose, s, t, yaw: Math.atan2(door.dx, -door.dz), reach: door.edge - 2.6, seed: door.seed * 97 },
        ]
      }
      return []
    }),
  )

  const fenceStyles = ['bars', 'bars', 'wall', 'low', 'bars', 'hedge']
  const fenceTones = [0xf1e6d2, 0xe0c9a6, 0xd9d4cb, 0xc98f6d, 0xeee8dc, 0xb7c2b5]
  const lotMargin = 0.13
  const lotWidth = (seed) => 8 + (seed % 1) * 4
  const fencedKinds = ['school', 'embassy', 'church', 'university']
  const opensToStreet = (building) => (!!building.civic?.[0] && !fencedKinds.includes(building.civic[1])) || tenants(building).length > 1
  const frontage = memo((door) => {
    const { building, s } = door
    if (building.institution || sector?.encloses(door) || building.landmark || door.shop || opensToStreet(building) || (door.edge < 12 && signOf(door))) return null
    const yard = door.edge - sidewalkWidth
    if (yard < 1.3 || yard > 14) return null
    const side = Math.sign(across(s, door)) || 1
    const half = door.wide / 2
    const ends = [-1, 1].map((k) => along(s, { x: door.x - door.dz * half * k, z: door.z + door.dx * half * k }))
    const start = Math.max(2, Math.min(...ends)),
      stop = Math.min(s.length - 2, Math.max(...ends))
    return stop > start ? { s, side, start, stop, yard } : null
  })

  function withoutOverlap(door, own) {
    let { start, stop } = own
    const k = key(door.x, door.z)
    for (const i of [-1, 0, 1])
      for (const j of [-1, 0, 1])
        for (const other of entrances(k + i * 1000 + j)) {
          const theirs = other !== door && other.s === door.s && frontage(other)
          if (!theirs || theirs.side !== own.side) continue
          const from = Math.max(own.start, theirs.start),
            to = Math.min(own.stop, theirs.stop)
          if (to <= from) continue
          const before = own.start + own.stop - theirs.start - theirs.stop || door.x - other.x || door.z - other.z
          if (before < 0) stop = Math.min(stop, (from + to) / 2)
          else start = Math.max(start, (from + to) / 2)
        }
    return { start, stop }
  }

  function frontYard(door) {
    const own = frontage(door)
    if (!own) return null
    const { s, side, yard } = own
    const { start, stop } = withoutOverlap(door, own)
    if (stop - start < 4) return null
    const o = side * (s.width + sidewalkWidth + 0.12)
    const clear = (t) => {
      const p = point(s, t, o)
      return !inBuilding(p, 0.3) && !onForecourt(p, 0.5) && !onStairs(p, 0.9) && streetEdge(p.x, p.z, s) > sidewalkWidth - 0.2 && streetEdge(p.x, p.z) > sidewalkWidth - 0.2
    }
    return { s, side, o, start, stop, clear, depth: Math.min(yard, 7), doorT: along(s, door) }
  }
  const publicDoors = spatialIndex()
  for (const building of shopHouses.values()) {
    if (!building.civic?.[0] || fencedKinds.includes(building.civic[1])) continue
    const door = entrance(building)
    if (door) publicDoors.add(rectangle(door, door.edge / 2, 0, door.edge / 2 + 1, door.wide / 2 + 1), door)
  }
  const blocksAccess = ({ path }) => {
    const [[x, z], [u, v]] = path
    const steps = Math.max(1, Math.ceil(Math.hypot(u - x, v - z)))
    for (let i = 0; i <= steps; i++) {
      const p = { x: x + (u - x) * i / steps, z: z + (v - z) * i / steps }
      if (reserved.has(p.x, p.z) || onStairs(p, 0.5)) return true
      for (const door of publicDoors.at(key(p.x, p.z)))
        if (Math.abs(across(door, p)) < door.wide / 2 + 0.2 && along(door, p) > -0.3 && along(door, p) < door.edge) return true
    }
    return false
  }
  const fences = memo((k) => {
    const pieces = [...(sector?.at(k).fences ?? [])]
    for (const s of network.cells.get(k) ?? []) {
      if (!monttBlock(s) || key(s.x, s.z) !== k) continue
      const edge = (t) => point(s, t, -s.width - 0.25)
      for (let t = 6; t + 7 < s.length - 4; t += 9) {
        const middle = edge(t + 3.5)
        if (s.stops?.some((stop) => distance(stop, middle) < 9) || s.marks?.some((m) => distance(m, middle) < 9)) continue
        if (furniture(s).some((p) => Math.abs(along(s, p) - t - 3.5) < 4 && across(s, p) > -s.width - 0.9 && across(s, p) < 0)) continue
        const path = [t, t + 7].map(edge).map(({ x, z }) => [x, z])
        pieces.push({ kind: 'fence', fence: 'pedestrian', path, tone: 0x234035 })
      }
    }
    const gates = driveways(k).map((home) => home.t)
    for (const door of entrances(k)) {
      const yard = frontYard(door)
      if (!yard) continue
      const { s, side, o, start, stop, clear, depth, doorT } = yard
      const count = Math.max(1, Math.round((stop - start) / lotWidth(door.seed * 7)))
      const size = (stop - start) / count
      for (let lot = 0; lot < count; lot++) {
        const seed = hash(door.x + lot * 3.7, door.z - lot * 1.3)
        const from = start + lot * size,
          to = from + size
        const middle = Math.abs(doorT - (from + to) / 2) < size / 2 ? doorT : from + size * (0.25 + (seed * 7) % 0.5)
        const garage = gates.find((t) => t > from - 1 && t < to + 1)
        const openings = [[middle - 0.55, middle + 0.55, 'gate']]
        if (garage !== undefined && Math.abs(garage - middle) > 2.2) openings.push([garage - 1.6, garage + 1.6, 'garage'])
        openings.sort((a, b) => a[0] - b[0])
        const style = fenceStyles[Math.floor(seed * fenceStyles.length)]
        const tone = fenceTones[Math.floor((seed * 13) % 1 * fenceTones.length)]
        let cursor = from + lotMargin
        const run = (a, b) => {
          for (let t = a; t < b - 0.3; ) {
            let end = t
            while (end < b && clear(end) && clear(Math.min(b, end + 1))) end = Math.min(b, end + 1)
            if (end - t > 0.6) {
              const p = point(s, t, o),
                q = point(s, end, o)
              pieces.push({ kind: style === 'wall' ? 'wall' : 'fence', fence: style, tone, seed, side, path: [[p.x, p.z], [q.x, q.z]] })
            }
            t = end + 1
          }
        }
        for (const [a, b, kind] of openings) {
          run(cursor, Math.max(cursor, a))
          const p = point(s, Math.max(from, a), o),
            q = point(s, Math.min(to, b), o)
          if (clear((a + b) / 2)) pieces.push({ kind, gate: true, tone, seed, inward: [-s.dz * side, s.dx * side], path: [[p.x, p.z], [q.x, q.z]] })
          cursor = Math.min(to, b)
        }
        run(cursor, to - lotMargin)
        if (lot < count - 1 || clear(to)) {
          const p = point(s, to, o),
            q = point(s, to, o + side * Math.min(depth, size * 0.8))
          if (!inBuilding(p, 0.2) && !onStairs(p, 0.6) && !onStairs(q, 0.6)) pieces.push({ kind: 'wall', fence: 'divider', tone, seed, path: [[p.x, p.z], [q.x, q.z]] })
        }
      }
    }
    return pieces.filter((piece) => !blocksAccess(piece))
  })

  const fencesTouching = (k) =>
    [-1, 0, 1]
      .flatMap((i) => [-1, 0, 1].flatMap((j) => fences(k + i * 1000 + j)))
      .filter((piece) => !piece.gate && cellsTouching(piece.path).includes(k))

  const playgrounds = memo((k) => games.at(k))
  for (const [x, z] of data.playgrounds) {
    const roomy = [-8, 0, 8].every((dx) =>
      [-5, 5].every((dz) => streetEdge(x + dx, z + dz) > 3.6 && !inBuilding({ x: x + dx, z: z + dz }, 0.2)),
    )
    const half = roomy ? { x: 8, z: 4.6 } : { x: 3.1, z: 2.1 }
    const frame = { x, z, dx: 1, dz: 0 }
    const center = roomy ? point(frame, 3.4) : frame
    const path = rectangle({ ...frame, ...center }, 0, 0, half.x - (roomy ? 1 : 0), half.z)
    games.add([[x, z]], { kind: 'fence', path: [...path, path[0]], center, roomy, game: { x, z } })
  }

  const nearPlayground = (x, z, margin) =>
    cellsTouching([
      [x - 14, z - 14],
      [x + 14, z + 14],
    ]).some((k) =>
      games.at(k).some(({ path }) => {
        const [[ax, az], , [bx, bz]] = path
        return x > ax - margin && x < bx + margin && z > az - margin && z < bz + margin
      }),
    )

  function parkTrails(origin) {
    const trails = []
    const step = tile / 32
    const collect = (line) => {
      let run = []
      for (let n = 0; n <= 32; n++) {
        const [x, z] = line(n * step)
        if (isOpenGreen(x, z, 0.9) && !nearPlayground(x, z, 1.2)) run.push([x, z])
        else {
          if (run.length > 2) trails.push(run)
          run = []
        }
      }
      if (run.length > 2) trails.push(run)
    }
    for (let i = Math.ceil(origin.x / pathSpacing); i * pathSpacing < origin.x + tile; i++)
      collect((d) => [pathAlongZ(i, origin.z + d), origin.z + d])
    for (let j = Math.ceil(origin.z / pathSpacing); j * pathSpacing < origin.z + tile; j++)
      collect((d) => [origin.x + d, pathAlongX(j, origin.x + d)])
    return trails
  }

  function parkPlazas(origin) {
    const plazas = []
    for (let i = Math.ceil(origin.x / pathSpacing); i * pathSpacing < origin.x + tile; i++)
      for (let j = Math.ceil(origin.z / pathSpacing); j * pathSpacing < origin.z + tile; j++) {
        const { x, z } = pathCrossing(i, j)
        const radius = [6.2, 4.2].find((r) =>
          Array.from({ length: 8 }, (_, n) => (n * Math.PI) / 4).every(
            (a) => isOpenGreen(x + Math.sin(a) * r, z + Math.cos(a) * r, 0.2) && !nearPlayground(x, z, r),
          ),
        )
        if (!radius) continue
        const seed = hash(x, z)
        const kind =
          radius > 5
            ? ['fountain', 'statue', 'kiosk', 'gym', 'pergola'][Math.floor(seed * 5)]
            : seed < 0.5
              ? 'fountain'
              : 'statue'
        plazas.push({ kind, x, z, radius, seed })
      }
    return plazas
  }

  const garden = memo((k) => {
    const wild = wildGarden(k)
    if (!sector) return wild
    const { trails, trees, lamps, benches, ponds, courts, pergolas, portals } = sector.at(k)
    return {
      ...wild,
      trails: [...wild.trails, ...trails],
      trees: [...wild.trees, ...trees],
      lamps: [...wild.lamps, ...lamps],
      benches: [...wild.benches, ...benches],
      ponds,
      courts,
      pergolas,
      portals,
    }
  })

  const wildGarden = memo((k) => {
    const origin = cellOf(k)
    const result = {
      trails: [],
      plazas: [],
      trees: [],
      bushes: [],
      flowers: [],
      lamps: [],
      benches: [],
      bins: [],
      picnics: [],
      games: playgrounds(k),
    }
    if (!greens.at(k).length) return result
    result.trails = parkTrails(origin)
    result.plazas = parkPlazas(origin)
    const nearPlaza = (x, z, margin) =>
      result.plazas.some((p) => Math.hypot(p.x - x, p.z - z) < p.radius + margin)
    for (const trail of result.trails) {
      for (let i = 2; i < trail.length - 1; i += 2) {
        const [x, z] = trail[i],
          [u, v] = trail[i - 1]
        const length = Math.hypot(x - u, z - v)
        const seed = hash(x, z),
          side = seed < 0.5 ? -1 : 1
        const frame = { x, z, dx: (x - u) / length, dz: (z - v) / length }
        const place = point(frame, 0, side * 1.95)
        if (
          nearPlaza(x, z, 1.5) ||
          distanceToPath(place.x, place.z) < 1.6 ||
          !isOpenGreen(place.x, place.z, 0.4)
        )
          continue
        if (i % 6 === 2) result.lamps.push({ ...place, seed })
        else if (i % 6 === 4)
          result.benches.push({ ...place, yaw: Math.atan2(frame.dz * side, frame.dx * side), seed })
        else if (seed < 0.4) result.bins.push({ ...place, yaw: 0, seed })
      }
    }
    for (const plaza of result.plazas)
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + (i * Math.PI) / 2
        const d = plaza.radius - 0.9
        const bench = {
          x: plaza.x + Math.sin(a) * d,
          z: plaza.z - Math.cos(a) * d,
          yaw: a + Math.PI,
          seed: hash(plaza.x + i, plaza.z),
        }
        if (plaza.kind !== 'gym') result.benches.push(bench)
      }
    const spacing = tile / 18
    for (let i = 0; i < 18; i++)
      for (let j = 0; j < 18; j++) {
        const u = origin.x + (i + 0.5) * spacing,
          v = origin.z + (j + 0.5) * spacing
        const x = u + (hash(u, v) - 0.5) * 4.4,
          z = v + (hash(v, u) - 0.5) * 4.4
        const choice = hash(u + 3, v + 5)
        if (choice > 0.84 || nearPlaza(x, z, 1.4) || distanceToPath(x, z) < 2.6 || nearPlayground(x, z, 2.2))
          continue
        if (!isOpenGreen(x, z, 0.8)) continue
        const item = { x, z, seed: hash(x, z) }
        if (choice < 0.4) {
          const roomy = treeShape(item.seed, clearanceFromBuildings(item))
          const shape = item.seed < 0.2 && roomy?.crown > 1.7 ? coniferShape(item.seed) : roomy
          if (shape)
            result.trees.push({
              ...item,
              shape,
              onGrass: true,
              radius: shape.girth * 1.1,
            })
        } else if (choice < 0.58) result.bushes.push(item)
        else if (choice < 0.74) result.flowers.push(item)
        else if (choice < 0.79 && isOpenGreen(x, z, 1.8)) result.picnics.push(item)
      }
    return result
  })

  const bankStep = 5
  for (let t = -5000; t < 6800; t += bankStep)
    for (const side of [-1, 1]) {
      const a = channel.bank(t, side),
        b = channel.bank(t + bankStep, side)
      const x = (a.x + b.x) / 2,
        z = (a.z + b.z) / 2
      if (x < bounds.west || x > bounds.east || z < bounds.north || z > bounds.south) continue
      const near = network.closest(x, z, null, true)
      if (near && near.edge < sidewalkWidth) {
        const length = distance(a, b)
        const parallel = Math.abs((b.x - a.x) * near.s.dx + (b.z - a.z) * near.s.dz) / length > 0.8
        if (!parallel || near.edge < 0.3) continue
      }
      const wall = {
        kind: 'wall',
        path: [
          [a.x, a.z],
          [b.x, b.z],
        ],
      }
      parapets.add(wall.path, wall)
    }

  function streetSolids(s) {
    const solids = furniture(s)
      .filter((item) => item.radius)
      .map(({ kind, x, z, radius }) => ({ kind, x, z, radius }))
    for (const { x, z } of s.streetSigns ?? []) solids.push({ kind: 'post', x, z, radius: 0.06 })
    for (const m of s.marks ?? []) {
      if (m.type === 'exit') continue
      solids.push({ kind: 'post', ...point(m, m.type === 'bump' ? -9 : -1.65, m.post), radius: 0.09 })
      for(const p of m.pedestrians??[]) if(!p.shared)solids.push({kind:'post',x:p.x,z:p.z,radius:.065})
      if (m.repeater)
        solids.push({ kind: 'post', ...point(m, m.repeater.t, m.repeater.offset), radius: 0.09 })
      if (m.postLimit) solids.push({ kind: 'post', ...point(m, -30, m.postLimit), radius: 0.06 })
    }
    for (const stop of s.stops ?? [])
      solids.push({ kind: 'shelter', closed: true, path: rectangle(stop, 0, 0.75, 2.45, 0.3) })
    for (const { path } of railings(s, channel, network)) solids.push({ kind: 'wall', path })
    return solids
  }
  const solidsOfStreet = memo(streetSolids)
  const positionOf = (solid) => solid.path?.[0] ?? [solid.x, solid.z]

  const plazaSolids = (plaza) =>
    ({
      fountain: [{ kind: 'fountain', x: plaza.x, z: plaza.z, radius: 2.1 }],
      statue: [{ kind: 'statue', x: plaza.x, z: plaza.z, radius: 1 }],
      kiosk: [{ kind: 'kiosk', x: plaza.x, z: plaza.z, radius: 1.75 }],
      gym: [-2.4, 0, 2.4].map((dx) => ({ kind: 'gym', x: plaza.x + dx, z: plaza.z, radius: 0.55 })),
      pergola: [-2.6, 2.6].flatMap((dx) =>
        [-2.6, 2.6].map((dz) => ({ kind: 'post', x: plaza.x + dx, z: plaza.z + dz, radius: 0.14 })),
      ),
    })[plaza.kind]

  const tenantReach = 14
  const landlord = memo((sign) => {
    let best
    for (const k of cellsTouching([[sign.x - tenantReach, sign.z - tenantReach], [sign.x + tenantReach, sign.z + tenantReach]]))
      for (const house of houses.at(k)) {
        const depth = house.landmark ? 0 : penetration(house, sign, tenantReach)?.depth ?? 0
        if (depth > (best?.depth ?? 0)) best = { house, depth }
      }
    return best?.house ?? null
  })
  const tenants = memo((house) => {
    const { west, east, north, south } = boundingBox(house)
    const around = cellsTouching([[west - tenantReach, north - tenantReach], [east + tenantReach, south + tenantReach]])
    return [...new Set(around.flatMap((k) => signs.at(k)))].filter((sign) => landlord(sign) === house)
  })

  const signOf = memo((door) => {
    if (door.building.institution) {
      const [name, kind] = door.building.institution
      return { name, kind }
    }
    return tenants(door.building).reduce((best, sign) => (distance(sign, door) < (best ? distance(best, door) : 26) ? sign : best), null)
  })

  const commercialSolids = spatialIndex()
  for (const mural of freestandingMurals) {
    const path = muralEnds(mural, 0.6)
    commercialSolids.add(path, { kind: 'wall', path })
  }
  for (const { solids } of stations)
    for (const solid of solids) commercialSolids.add(solid.path ?? [[solid.x, solid.z]], solid)
  const displayCars = []
  const clearDisplay = (p) =>
    streetEdge(p.x, p.z) > sidewalkWidth && !inBuilding(p, 0.12) && !onStairs(p, 1) && !onForecourt(p, 1)
  for (const sign of dealers) {
    const house = landlord(sign)
    if (!house || house.civic || house.finish || house.institution || house.height < 5 || tenants(house).length !== 1) continue
    const door = entrance(house)
    if (!door || door.wide < 10 || signOf(door) !== sign) continue
    door.shop = true
    door.showroom = showroomAt(door, sign.name, clearDisplay)
    for (const car of door.showroom.cars) {
      displayCars.push(car)
      commercialSolids.add(car.path, car)
    }
  }

  const cellSolids = memo((k) => {
    const { trees, lamps, plazas, games: yards } = garden(k)
    const onStreets = (network.cells.get(k) ?? [])
      .flatMap(solidsOfStreet)
      .filter((solid) => key(...positionOf(solid)) === k)
    return [
      ...houses.at(k),
      ...parapets.at(k),
      ...subway.at(k),
      ...fencesTouching(k),
      ...artworks.at(k),
      ...onStreets,
      ...reserved.fronts.filter((front) => cellsTouching(front.path).includes(k)),
      ...trees.map(({ x, z, radius }) => ({ kind: 'tree', x, z, radius })),
      ...lamps.map(({ x, z }) => ({ kind: 'lamp', x, z, radius: 0.09 })),
      ...plazas.flatMap(plazaSolids),
      ...(sector?.solids(k) ?? []),
      ...commercialSolids.at(k),
      ...yards,
    ]
  })

  function near(p, reach, items) {
    return [
      ...new Set(
        cellsTouching([
          [p.x - reach, p.z - reach],
          [p.x + reach, p.z + reach],
        ]).flatMap(items),
      ),
    ]
  }

  const props = memo((k) => {
    const { benches, bins } = garden(k)
    const random = randomSource(k + 77)
    const prop = (kind, reach, item) => ({
      prop: true,
      kind,
      reach,
      seed: random() * 10,
      yaw: 0,
      x: item.x,
      z: item.z,
      ...(item.yaw === undefined ? {} : { yaw: item.yaw }),
    })
    const onStreets = (network.cells.get(k) ?? [])
      .flatMap(furniture)
      .filter((item) => !item.radius && key(item.x, item.z) === k)
    const tables = entrances(k).flatMap((door) =>
      door.shop && !door.building.civic && signOf(door)?.kind <= 2 && door.seed < 0.5
        ? [-1, 1]
            .map((side) => ({ ...point(door, 0.95, side * 2.3), yaw: Math.atan2(door.dx, -door.dz) }))
            .filter(({ x, z }) => streetEdge(x, z) > 1.9 && !inBuilding({ x, z }, 0.5))
        : [],
    )
    return [
      ...benches.map((item) => prop('bench', 0.5, item)),
      ...bins.map((item) => prop('bin', 0.28, item)),
      ...onStreets.map((item) => prop(item.kind, item.kind === 'bin' ? 0.28 : 0.42, item)),
      ...tables.map((item) => prop('table', 0.5, item)),
    ]
  })

  const solidsNear = (p, reach = 3) =>
    near(p, reach, cellSolids).filter((solid) => {
      const { west, east, north, south } = (solid.box ??= boundingBox(solid))
      return p.x + reach > west && p.x - reach < east && p.z + reach > north && p.z - reach < south
    })
  return {
    channel,
    reserved, schools, shops:detail?.shops,
    vegetation,
    isGreen,
    streetEdge,
    signOf,
    tenants,
    furniture,
    displayCars,
    stations,
    entrance,
    entrances,
    driveways,
    garden,
    parapets: (k) => parapets.at(k).filter((wall) => key(...wall.path[0]) === k),
    metro: subwayEntrances,
    onStairs,
    towers,
    fences,
    solidsNear,
    propsNear: (p, reach) => near(p, reach, props),
    portals: sector?.portals ?? [],
    parkEntrance: sector?.entrance,
    houseOf: (k) => ownHouses(k),
    isInside: (p) => inBuilding(p),
    hides: (p, y) => houses.at(key(p.x, p.z)).some((house) => house.height > y && penetration(house, p, 0.01)),
    isBlocked: (p, radius) => solidsNear(p, radius).some((solid) => penetration(solid, p, radius)),
    contain(car) {
      car.x = Math.min(bounds.east, Math.max(bounds.west, car.x))
      car.z = Math.min(bounds.south, Math.max(bounds.north, car.z))
    },
  }
}
