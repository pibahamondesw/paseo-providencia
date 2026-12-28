import { shelter } from './transit.js'
import { elevation, pavement, bridge, crossesRiver } from './terrain.js'
import { storefronts } from './storefront.js'
import { paintCorner } from './corners.js'
import { facadeFor, facadeTexture, layerOf, storeysPerLayer } from './facades.js'
import { atlasSize, paintVitrines } from './vitrines.js'
import { ledges, pitchedRoof } from './roofline.js'
import { characterOf } from './character.js'
import { civicFront, civicLook, isTemple, stainedWindows, templeFront, templeLook } from './civic.js'
import { civicWall, mustShareFront, rentWalls, streetWalls, tenantsBeside, tenantsOfLot } from './tenancy.js'
import { signLedger } from './signboards.js'
import { overheadCables, paveRoad, asphaltTone, roadTone, stormDrain, wearRoad } from './paving.js'
import { placeStopSigns, stopSignMaterial } from './stop-signs.js'
import { drawBends, drawSidewalk, markSurface } from './curbs.js'
import * as T from 'three'
import { busMarkings, paintControl, signFace, signTexture } from './signs.js'
import { drawTree } from './trees.js'
import { drawGarden, flatQuad } from './greenery.js'
import {
  airConditioner,
  drawEntrance,
  groundBays,
  groundFloor,
  isHouseShop,
  publicEntrance,
  shopWindows,
} from './frontage.js'
import { dressed } from './brands.js'
import { finishedWall, finishes, rooftop } from './parkland.js'
import { drawStation } from './forecourt.js'
import { drawShowroom } from './showrooms.js'
import { key, randomSource } from './drive.js'
import { applySurface, glazedSurface, groundSurface, vitrineSurface } from './surfaces.js'
import { wallArt } from './wall-art.js'
import { muralOn, paintsGroundFloor } from './murals.js'
import { streetLighting } from './street-lighting.js'
import { downpour, wetness, windowClock } from './atmosphere.js'
import { foliageMaterial, sprayLeaves } from './foliage.js'

function texture(size, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  draw(canvas.getContext('2d'))
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 8
  return map
}

function vitrineTexture() {
  const canvas = document.createElement('canvas')
  Object.assign(canvas, atlasSize)
  paintVitrines(canvas.getContext('2d'), randomSource(617))
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return map
}

const sphere = new T.IcosahedronGeometry(1, 0).attributes.position
const up = new T.Vector3(0, 1, 0)
const tint = new T.Color()
const normal = new T.Vector3()
const edge = new T.Vector3()
class Batch {
  positions = []
  colors = []
  normals = []
  uv = []
  indices = []

  face(a, b, c, d, color, w = 1, h = 1, flat = false) {
    const base = this.positions.length / 3
    tint.set(color)
    const n = flat
      ? up
      : normal
          .set(b[0] - a[0], b[1] - a[1], b[2] - a[2])
          .cross(edge.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]))
          .normalize()
    for (const p of d ? [a, b, c, d] : [a, b, c]) {
      this.positions.push(...p)
      this.normals.push(n.x, n.y, n.z)
      this.colors.push(tint.r, tint.g, tint.b)
    }
    this.uv.push(0, 0, w, 0, w, h)
    this.indices.push(base, base + 1, base + 2)
    if (d) {
      this.uv.push(0, h)
      this.indices.push(base, base + 2, base + 3)
    }
  }

  strip(s, start, end, offset, width, y, color) {
    const point = (t, o) => [s.x + s.dx * t - s.dz * o, y, s.z + s.dz * t + s.dx * o]
    const a = offset - width / 2,
      b = offset + width / 2
    this.face(
      point(start, b),
      point(end, b),
      point(end, a),
      point(start, a),
      color,
      (end - start) / 9,
      width / 9,
      true,
    )
  }

  disk(x, z, r, y, color) {
    const p = (i) => [x + Math.sin((i * Math.PI) / 8) * r, y, z + Math.cos((i * Math.PI) / 8) * r]
    for (let i = 0; i < 16; i++) this.face([x, y, z], p(i), p(i + 1), null, color, 1, 1, true)
  }

  block(x, y, z, w, h, d, color, yaw = 0) {
    const dx = Math.cos(yaw),
      dz = Math.sin(yaw)
    const ring = [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ].map(([a, b]) => [x + (dx * w * a - dz * d * b) / 2, y, z + (dz * w * a + dx * d * b) / 2])
    const roof = ring.map(([u, v, k]) => [u, v + h, k])
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      this.face(ring[i], ring[j], roof[j], roof[i], color)
    }
    this.face(...roof, color)
  }

  leaves(x, y, z, r, color, random) {
    if (this.foliage && r >= 0.3) sprayLeaves(this.foliage, x, y, z, r, color, random() * 6)
    else this.boulder(x, y, z, r, color, random)
  }

  boulder(x, y, z, r, color, random) {
    const a = random() * 6,
      dx = Math.cos(a) * r,
      dz = Math.sin(a) * r
    const p = (i) => [
      x + sphere.getX(i) * dx - sphere.getZ(i) * dz,
      y + sphere.getY(i) * r * 1.04,
      z + sphere.getX(i) * dz + sphere.getZ(i) * dx,
    ]
    for (let i = 0; i < sphere.count; i += 3) this.face(p(i), p(i + 1), p(i + 2), null, color)
  }

  mesh(material) {
    const geo = new T.BufferGeometry()
    for (let i = 0; i < this.positions.length; i += 3)
      this.positions[i + 1] += elevation(this.positions[i], this.positions[i + 2])
    for (const [name, array, size] of [
      ['position', this.positions, 3],
      ['normal', this.normals, 3],
      ['color', this.colors, 3],
      ['uv', this.uv, 2],
    ]) {
      geo.setAttribute(name, new T.Float32BufferAttribute(array, size))
    }
    geo.setIndex(this.indices)
    const mesh = new T.Mesh(geo, material)
    mesh.receiveShadow = true
    return mesh
  }
}

function lamp(b, s, x, z, side, lights, lamps) {
  const yaw = s.yaw - Math.PI / 2
  const arm = (d, y, w, h, l, c) => b.block(x + s.dz * side * d, y, z - s.dx * side * d, w, h, l, c, yaw)
  arm(0, 0, 0.15, 6.75, 0.15, 0x364554)
  arm(0, 0, 0.28, 0.85, 0.28, 0x303644)
  arm(0.89, 6.69, 0.105, 0.12, 1.89, 0x394751)
  arm(1.96, 6.63, 0.43, 0.19, 1.12, 0x304052)
  const u = x + s.dz * side * 1.96,
    v = z - s.dx * side * 1.96
  if(Math.sin(x*.1+z*.33)>.977)return
  lights.block(u, 6.57, v, 0.41, 0.085, 1.03, 0xfff2b3, yaw)
  lamps.push([u, v])
}

export function signAtlas(roads) {
  const names = [...new Set(roads.map(([name]) => name).filter(Boolean))]
  const labels = [...names, '←', '→', '↔']
  const columns = Math.max(10, Math.ceil(Math.sqrt(labels.length / 3)))
  const rows = Math.ceil(labels.length / columns)
  const size = 3072
  const map = texture(size, (c) => {
    labels.forEach((label, i) => {
      const arrow = i >= names.length
      const width = arrow ? 106 : 310
      c.save()
      c.translate(((i % columns) * size) / columns, (Math.floor(i / columns) * size) / rows)
      c.scale(size / columns / width, size / rows / 100)
      c.beginPath()
      c.roundRect(2, 3, width - 4, 94, arrow ? [0, 10, 10, 0] : [10, 0, 0, 10])
      c.fillStyle = '#27282a'
      c.fill()
      c.strokeStyle = '#e2e0d5'
      c.lineWidth = 3
      c.stroke()
      c.fillStyle = '#f7f5ec'
      if (arrow) {
        c.fillRect(21, 43, 64, 14)
        for (const side of [-1, 1]) {
          if ((label === '←' && side > 0) || (label === '→' && side < 0)) continue
          c.beginPath()
          c.moveTo(53 + side * 41, 50)
          c.lineTo(53 + side * 8, 22)
          c.lineTo(53 + side * 8, 78)
          c.fill()
        }
      } else {
        const name = label.toUpperCase().replace(/^AVENIDA /, 'AV. ')
        const words = name.split(' ')
        let lines = [name]
        if (name.length > 15 && words.length > 1) {
          const split = words
            .slice(1)
            .map((_, j) => [words.slice(0, j + 1).join(' '), words.slice(j + 1).join(' ')])
          const longest = (pair) => Math.max(...pair.map((line) => line.length))
          lines = split.sort((a, b) => longest(a) - longest(b))[0]
        }
        c.font = 'bold 34px "Arial Narrow", Arial, sans-serif'
        lines.forEach((line, j) => c.fillText(line, 14, 39 + 37 * j, 274))
        c.fillStyle = '#afafaa'
        for (const y of [20, 80]) c.fillRect(293, y, 4, 4)
      }
      c.restore()
    })
  })
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping
  function place(batch, s, x, z, y) {
    const index = names.indexOf(s.name)
    if (index === -1) return
    for (const side of [-1, 1]) {
      const corner = (offset, height) => [
        x + side * (s.dx * offset - s.dz * 0.095),
        y + height,
        z + side * (s.dz * offset + s.dx * 0.095),
      ]
      const panel = (i, start, end) => {
        const left = (i % columns) / columns,
          right = left + 1 / columns
        const top = 1 - Math.floor(i / columns) / rows,
          bottom = top - 1 / rows
        batch.face(
          corner(start, -0.228),
          corner(end, -0.228),
          corner(end, 0.228),
          corner(start, 0.228),
          0xffffff,
        )
        batch.uv.splice(-8, 8, left, bottom, right, bottom, right, top, left, top)
      }
      const direction = s.oneWay * side
      panel(index, -0.98, 0.48)
      panel(names.length + (!direction ? 2 : direction > 0 ? 1 : 0), 0.48, 0.98)
    }
  }
  return { map, place }
}

const sidewalkTone = 0xb3aea3,
  roadPaint = 0xe6e3d9

function street(s, network, b, asphalt, detail, random, sign, panels, lights, lamps, places) {
  const { length, width, lanes, dx, dz } = s
  b.strip(s, -0.2, length + 0.2, 0, 2 * width + 6.8, -0.045, sidewalkTone)
  b.disk(s.x, s.z, width + 3.4, -0.046, sidewalkTone)
  b.strip(s, 0, length, 0, 2 * width + 0.58, -0.027, 0x96918c)
  bridge(b, s, places.channel, network)
  const furniture = places.furniture(s)
  if (!crossesRiver(s, places.channel)) overheadCables(detail, s, furniture.filter((item) => item.kind === 'lamp'))
  for (const item of furniture) {
    if (item.kind === 'lamp') lamp(b, s, item.x, item.z, item.side, lights, lamps)
    else if (item.kind === 'tree') drawTree(b, item, random)
  }
  for (const [x, z] of [
    [s.x, s.z],
    [s.u, s.v],
  ])
    {
    asphalt.disk(x, z, width, roadTone(s) === asphaltTone ? -0.009 : -0.016, roadTone(s))
    asphalt.uv.fill(0, -16 * 6)
  }
  const cross = (t, o = 0) =>
    network.closest(s.x + dx * t - dz * o, s.z + dz * t + dx * o, s, true)?.edge ?? 100
  const wear = (t) => Math.min(1, Math.max(0, cross(Math.min(length, Math.max(0, t))) / 8))
  paveRoad(asphalt, s, wear)
  wearRoad({ asphalt, detail }, s, cross, random)
  for (const corner of s.corners) if (corner.draw) paintCorner(corner.curve, b, asphalt)
  const lawnAt = (p) => places.isGreen(p) && meadow(places.vegetation(p.x, p.z))
  for (const side of [-1, 1]) {
    const corners = s.corners.filter((c) => c.side === side)
    const start = corners.find((c) => c.start)?.trim ?? 0
    const stop = length - (corners.find((c) => !c.start)?.trim ?? 0)
    if (stop - start > 16 && cross(start + 4, side * width) > 1) stormDrain(detail, s, start + 4, side)
    drawSidewalk(b, s, side, { start, stop, edgeOf: cross, lawnAt, stations: places.stations })
  }
  drawBends(b, s, (px, pz) => network.closest(px, pz, null, true)?.edge ?? 100)
  if (s.busMask) busMarkings(panels, s, cross)
  for (let j = 1; j < lanes; j++) {
    const offset = j * s.laneWidth - width
    const divider = !s.oneWay && j === Math.floor(lanes / 2)
    const lane = (s.oneWay || Math.sign(offset)) > 0 ? lanes - j - 1 : j - 1
    const reserved = !divider && [1, 2].includes((s.busMask >> lane) & 3)
    const paintLength = divider || reserved ? 7 : 2.8
    for (let t = Math.floor(s.start / 7) * 7 - s.start; t < length; t += 7) {
      if (
        t + paintLength < 0 ||
        cross(t + paintLength / 2, offset) < 1 ||
        s.marks.some((m) => Math.abs(m.t - t - 1.4) < 3.8)
      )
        continue
      b.strip(
        s,
        Math.max(0, t),
        Math.min(length, t + paintLength),
        offset,
        reserved ? 0.25 : divider ? 0.18 : 0.145,
        0.014,
        reserved ? 0xeab23b : roadPaint,
      )
      markSurface(b, 'paint', 1, t, t + paintLength)
    }
  }
  for (const stop of s.stops ?? []) shelter(b, stop)
  for (const post of s.streetSigns) {
    b.block(post.x, 0, post.z, 0.09, 3.02, 0.09, 0x303135)
    sign(s, post.x, post.z, 2.39)
    sign(post.other, post.x, post.z, 2.88)
  }
  for (const m of s.marks) paintControl(b, panels, m)
}

const balustrades = [0x5f6a6e, 0xd9d4c8, 0x8fa3a8, 0x3c4246, 0xc9b79c]

function chooseLayer(batch, style, shift) {
  for (let n = batch.uv.length - 8; n < batch.uv.length; n += 2) {
    batch.uv[n] += shift
    batch.uv[n + 1] += storeysPerLayer * layerOf(style)
  }
}

function machineRoom(b, faces, roof, h) {
  const size = ([i, j, k]) => Math.abs((roof[j][0] - roof[i][0]) * (roof[k][2] - roof[i][2]) - (roof[k][0] - roof[i][0]) * (roof[j][2] - roof[i][2]))
  const largest = faces.reduce((best, face) => (size(face) > size(best) ? face : best))
  const [x, z] = [0, 2].map((axis) => largest.reduce((sum, i) => sum + roof[i][axis] / 3, 0))
  const [p, q] = largest.map((i) => roof[i])
  const yaw = Math.atan2(q[2] - p[2], q[0] - p[0])
  b.block(x, h, z, 4.2, 2.7, 3.4, 0xb4afa5, yaw)
  b.block(x, h + 2.7, z, 4.6, 0.16, 3.8, 0x8d897f, yaw)
  b.block(x + 1, h + 2.86, z, 1.5, 1.3, 1.5, 0x9ba3a6, yaw)
}

function spreadFacade(batch, style, { from, to, y, top, bays, rows, start, shift, tone }, at) {
  batch.face(at(to, y), at(from, y), at(from, top), at(to, top), tone)
  const low = start / 4,
    high = (start + rows) / 4
  batch.uv.splice(-8, 8, 0, low, bays / 4, low, bays / 4, high, 0, high)
  chooseLayer(batch, style, shift / 4)
}

function balconies(b, wall, { bays, floors, floorAt, tone, seed }) {
  const { at, w } = wall
  const wide = w / bays,
    run = bays >= 5 ? 2 : 1,
    open = seed % 2 < 1
  for (let i = seed % 3 < 1 ? 0 : 1; i + run <= bays; i += run + 1)
    for (let floor = 1; floor < floors; floor++) {
      const y = floorAt(floor)
      const [p, q] = [i * wide + 0.15, (i + run) * wide - 0.15]
      const out = 1.15,
        rail = open ? 0.35 : 0.95
      b.face(at(q, y - 0.1, out), at(p, y - 0.1, out), at(p, y + rail, out), at(q, y + rail, out), tone)
      b.face(at(p, y - 0.1, 0), at(q, y - 0.1, 0), at(q, y - 0.1, out), at(p, y - 0.1, out), 0xa39d92)
      b.face(at(p, y + 0.06, 0), at(q, y + 0.06, 0), at(q, y + 0.06, out), at(p, y + 0.06, out), 0x9a8f82)
      for (const end of [p, q]) b.face(at(end, y - 0.1, 0), at(end, y - 0.1, out), at(end, y + rail, out), at(end, y + rail, 0), tone)
      if (open) b.face(at(q, y + 0.92, out), at(p, y + 0.92, out), at(p, y + 0.98, out), at(q, y + 0.98, out), 0x3c4246)
    }
}

function section(wall, start, width) {
  const [x, , z] = wall.at(start + width / 2, 0)
  return { ...wall, x, z, w: width, width, at: (t, y, out = 0) => wall.at(t + start, y, out) }
}

function streetWall(batches, wall, { style, tone, trim, floors, storey, floorAt, h, shift, seed, entrance, sign, shopping, avenue, civic, edge, mural, tenants = [] }, random) {
  const { solid, windows, glass } = batches
  const { at, w } = wall
  const batch = style === 'glass' ? glass : windows
  const bays = Math.max(1, Math.round(w / 3))
  const groundCount = entrance && bays % 2 === 0 ? bays + (w / 3 > bays ? 1 : -1) : bays
  const shownWindow = (centre) => (_, from, to, i) =>
    spreadFacade(batch, style, { from: from + centre.w / 2, to: to + centre.w / 2, y: 0, top: storey, bays: 1, rows: 1, start: 0, shift: shift + i, tone }, (t, y) => centre.at(t, y, 0.02))
  const shopFront = (part, renters) =>
    shopWindows(batches, part, random, renters, avenue ? null : (from, to, i) => shownWindow(part)(null, from, to, i))
  const upper = (from, to, start, rows, y, top, count, first = 0) =>
    spreadFacade(batch, style, { from, to, y, top, bays: count, rows, start, shift: shift + first, tone }, at)
  if (sign && !civic && tenants.length && sign.kind < 6 && mustShareFront(tenants, w)) {
    tenants = [{ t: 0, sign }, ...tenants]
    sign = null
  }
  if (sign || shopping || civic) {
    solid.face(at(w, 0, -0.04), at(0, 0, -0.04), at(0, storey, -0.04), at(w, storey, -0.04), tone)
    if (sign || civic) {
      const front = civic
        ? civicFront(batches, wall, { civic, look: { style, tone, trim }, edge, h, seed, signs: batches.signs })
        : publicEntrance(batches, entrance, sign)
      if (!civic) batches.signs.add(sign, entrance, front)
      const spare = (w - front.width) / 2
      if (spare > (tenants.length ? 1.8 : 2.4))
        for (const start of [0, w - spare]) {
          const beside = section(wall, start, spare)
          if (shopping) shopFront(beside, tenantsBeside(tenants, start, spare, w))
          else
            groundFloor(batches, beside, {
              style, tone, storey, shift, seed,
              bays: groundBays(Math.max(1, Math.round(spare / 3))),
              shownBy: shownWindow(beside),
            })
        }
    } else shopFront(wall, tenants)
  } else {
    const garage = floors <= 2 && w > 8 && seed % 1 < 0.35
    groundFloor(batches, wall, {
      style,
      tone,
      storey,
      shift,
      seed,
      bays: groundBays(groundCount, { door: entrance ? (groundCount - 1) / 2 : null, garage, side: seed % 2 < 1 ? 1 : -1 }),
      shownBy: (_, from, to, i) => upper(from + w / 2, to + w / 2, 0, 1, 0, storey, 1, i),
    })
    if (entrance) drawEntrance(batches, entrance)
  }
  if (floors > 1) upper(0, w, 1, floors - 1, storey, h, bays)
  ledges(solid, wall, { style, h, trim, floors: mural ? 1 : floors, floorAt })
  if (mural) return
  if (style !== 'glass' && floors > 2) airConditioner(batches, wall, { floors, floorAt, bays }, random)
  if (['balcony', 'ribbon', 'brick'].includes(style) && w > 6 && floors > 2 && seed % 1 < 0.75)
    balconies(solid, wall, { bays, floors, floorAt, tone: balustrades[Math.floor(seed * 11) % balustrades.length], seed })
}

const terracedLot = 11

function terraces(batches, wall, options, random) {
  const { w, at, x, z } = wall
  const { tenants } = options
  const count = Math.max(1, 2 * Math.round((w / terracedLot - 1) / 2) + 1)
  const size = w / count
  for (let k = 0; k < count; k++) {
    const lot = section(wall, k * size, size)
    const owner = k === (count - 1) / 2
    const middle = (k + 0.5) * size - w / 2
    const renters = tenantsOfLot(tenants, middle, size)
    const [renter] = owner && options.sign ? [] : renters
    const shared = renters.length > (renter ? 1 : 0)
    const look = owner
      ? { ...options, entrance: options.entrance && { ...options.entrance, wide: size } }
      : { ...options, ...characterOf({ x, z }, options.floors, random), entrance: null, sign: null }
    const trading = shared ? { tenants: renters, shopping: true } : renter && { entrance: { ...lot, edge: options.edge, wide: size, seed: renter.sign.seed, building: options.house }, sign: renter.sign }
    streetWall(batches, lot, { ...look, tenants: [], shopping: false, ...trading, shift: options.shift + k * 7, seed: options.seed + k * 3.71 }, random)
    if (k) batches.solid.face(at(k * size + 0.06, 0, 0.1), at(k * size - 0.06, 0, 0.1), at(k * size - 0.06, options.h + 0.3, 0.1), at(k * size + 0.06, options.h + 0.3, 0.1), 0xb5aea1)
  }
}

function building(house, entrance, network, batches, random, sign, tenants) {
  const { height, path: points, roof: roofTone, finish: finishName } = house
  const { solid: b, windows, glass } = batches
  const pos = points.map(([x, z]) => new T.Vector2(x, z))
  const area = Math.abs(T.ShapeUtils.area(pos))
  if (area < 38) return
  if (T.ShapeUtils.isClockWise(pos)) pos.reverse()
  const finish = finishes[finishName]
  const floors = finish?.floors ?? Math.min(
    62,
    Math.max(1, Math.round(height / 3.2) || Math.floor(1.7 + random() * Math.min(8, area / 80))),
  )
  const lookSeed = Math.abs(pos[0].x * 0.317 + pos[0].y * 0.131) % 1
  const civic = finish ? null : house.civic
  const temple = isTemple(civic)
  const character = { ...characterOf({ x: pos[0].x, z: pos[0].y }, floors, random), ...house.look, ...(civic && !temple ? civicLook(civic, lookSeed) : null) }
  const { style, tone } = character
  const h = finish?.floors ? floors * 3.2 : Math.max(character.historic && floors === 1 ? 4.3 : 3.3, temple ? 5.4 : 0, height || floors * 3.3)
  const faces = T.ShapeUtils.triangulateShape(pos, [])
  const roof = pos.map((p) => [p.x, h, p.y])
  const tower = house.look?.shift ?? Math.floor(random() * 60)
  for (const [a, c, d] of faces) b.face(roof[a], roof[d], roof[c], null, finish?.roof ?? roofTone ?? 0xbcb6ae)
  if (finish) rooftop(batches, pos, h, finish)
  else if (floors >= 5 && area > 130) machineRoom(b, faces, roof, h)
  else if (floors <= 3 && !sign && !entrance?.showroom && !character.historic) pitchedRoof(windows, pos, h, { area, seed: tower + (random() * 1), dark: character.slate })
  const shopStorey = 3.32
  const walls = streetWalls(pos, network)
  const rented = rentWalls(walls.filter((wall) => !(wall && muralOn(wall) && paintsGroundFloor(muralOn(wall)))), tenants)
  const civicIndex = civic && (civic[0] || temple) ? civicWall(walls, entrance) : undefined
  for (let i = 0; i < pos.length; i++) {
    const a = pos[i],
      d = pos[(i + 1) % pos.length]
    const w = d.distanceTo(a),
      dx = (d.x - a.x) / w,
      dz = (d.y - a.y) / w
    if (!w) continue
    const x = (a.x + d.x) / 2,
      z = (a.y + d.y) / 2
    const pt = (p, y, offset = 0) => [p.x + dz * offset, y, p.y - dx * offset]
    const front = entrance && Math.hypot(entrance.x - x, entrance.z - z) < 0.05
    if (temple) {
      const place = { x, z, dx: dz, dz: -dx, w, width: w, yaw: Math.atan2(dz, dx), at: (t, y, out = 0) => [a.x + dx * t + dz * out, y, a.y + dz * t - dx * out] }
      const look = templeLook(civic, lookSeed)
      const details = { civic, look, edge: walls[i].near?.edge ?? 9, h, signs: batches.signs }
      spreadFacade(windows, look.brick ? 'brickwork' : 'blind', { from: 0, to: w, y: 0, top: h, bays: Math.max(1, Math.round(w / 3)), rows: floors, start: 0, shift: tower + i * 3, tone: look.tone }, place.at)
      ledges(b, place, { style: 'temple', h, trim: look.trim, floors: 1 })
      if (i === civicIndex) templeFront(batches, place, details)
      else if (w > 5) stainedWindows(batches, place, details)
      continue
    }
    if (finish) {
      finishedWall(batches, { a, d, pt, w, h, floors, seed: tower + i * 3 }, finish)
      if (front) drawEntrance(batches, entrance)
      continue
    }
    const at = (t, y, out = 0) => [a.x + dx * t + dz * out, y, a.y + dz * t - dx * out]
    const wall = { x, z, dx: dz, dz: -dx, w, width: w, yaw: Math.atan2(dz, dx), at }
    const mural = muralOn(wall)
    if (mural && paintsGroundFloor(mural)) {
      spreadFacade(windows, 'blind', { from: 0, to: w, y: 0, top: h, bays: Math.max(1, Math.round(w / 3)), rows: floors, start: 0, shift: tower + i * 3, tone }, at)
      ledges(b, wall, { style, h, trim: character.trim, floors: 1 })
      if (front) drawEntrance(batches, entrance)
      continue
    }
    if (front && entrance.showroom) {
      spreadFacade(glass, 'glass', { from: 0, to: w, y: 0, top: h, bays: Math.ceil(w / 4), rows: floors, start: 0, shift: tower, tone: 0x8fa9b6 }, at)
      drawShowroom(batches, wall, entrance.showroom)
      continue
    }
    const { near } = walls[i]
    const seed = tower + i * 3 + ((Math.abs(x * 3.17 + z * 1.31) % 1) + 1) / 2
    const official = i === civicIndex ? civic : null
    if (!(near && near.edge < 26) && !official) {
      const bare = floors >= 3 && (tower + i) % 5 < 3 && style !== 'glass'
      const count = Math.max(1, Math.round(w / 3))
      spreadFacade(style === 'glass' ? glass : windows, bare ? 'blind' : style, { from: 0, to: w, y: 0, top: h, bays: count, rows: floors, start: 0, shift: tower + i * 3, tone }, at)
      ledges(b, wall, { style, h, trim: character.trim, floors: 1 })
      continue
    }
    const named = front && !official ? sign : null
    const renters = rented.get(i)?.filter((tenant) => tenant.sign !== named) ?? []
    const avenue = near.edge < 10 && w > 6 && floors >= 2 && near.s.lanes >= 3
    const shopping = (avenue && !house.institution && !['school', 'hospital', 'clinic', 'church', 'police', 'fire', 'theatre'].includes(civic?.[1])) || renters.length > 0
    const storey = (named && !isHouseShop(entrance, named)) || shopping || official ? Math.min(shopStorey, h) : h / floors
    const floorAt = (floor) => storey + ((floor - 1) * (h - storey)) / Math.max(1, floors - 1)
    const options = { ...character, floors, storey, floorAt, h, shift: tower + i * 3, seed, entrance: front ? entrance : null, sign: named, shopping, avenue, civic: official, edge: near.edge, tenants: renters, house, mural }
    if (floors <= 3 && !avenue && !civic && near.edge < 16 && w > terracedLot * 1.6 && !house.institution) terraces(batches, wall, options, random)
    else streetWall(batches, wall, options, random)
  }
}

const meadow = (green) => dry.clone().lerp(lush, Math.min(1, Math.max(0, (green - 0.18) / 0.45)))
const yard = (green) => paved.clone().lerp(garden, Math.min(1, Math.max(0, (green - 0.08) / 0.32)))
const dry = new T.Color(0xbdb57a),
  lush = new T.Color(0x7fae4e),
  paved = new T.Color(0xc2b8a2),
  garden = new T.Color(0xa3b873)

function land(points, b, height, color) {
  const path = points.map(([x, z]) => new T.Vector2(x, z))
  const v = path.map((p) => [p.x, height, p.y])
  for (const [a, c, d] of T.ShapeUtils.triangulateShape(path, [])) b.face(v[a], v[d], v[c], null, color)
}

const ironwork = 0x2d3437,
  hedgeGreen = 0x4d7339
function fence({ solid, detail }, piece) {
  const [[ax, az], [bx, bz]] = piece.path
  const length = Math.hypot(bx - ax, bz - az)
  if (!length) return
  const dx = (bx - ax) / length,
    dz = (bz - az) / length
  const yaw = Math.atan2(dx, -dz)
  const along = (batch, from, to, y, h, thick, color, shift = 0) => {
    const [nx, nz] = piece.inward ?? [0, 0]
    const x = ax + dx * (from + to) / 2 + nx * shift,
      z = az + dz * (from + to) / 2 + nz * shift
    batch.block(x, pavement + y, z, thick, h, to - from, color, yaw)
  }
  if (piece.kind === 'gate') {
    const [nx, nz] = piece.inward
    const open = { x: dx * 0.5 + nx * 0.87, z: dz * 0.5 + nz * 0.87 }
    const w = Math.min(length, 1.1)
    solid.block(ax + open.x * w / 2, pavement, az + open.z * w / 2, 0.05, 1.55, w, ironwork, Math.atan2(open.x, -open.z))
    for (const [x, z] of piece.path) solid.block(x, pavement, z, 0.24, 1.8, 0.24, piece.tone, yaw)
    return
  }
  if (piece.kind === 'garage') {
    along(solid, length, length * 2, 0, 1.8, 0.06, 0x4b5258, 0.3)
    for (const [x, z] of piece.path) solid.block(x, pavement, z, 0.26, 2, 0.26, piece.tone, yaw)
    return
  }
  const style = piece.fence
  if (style === 'pedestrian') {
    const post = (t, y) => [ax + dx * t, pavement + y, az + dz * t]
    const panels = Math.round(length / 1.75)
    for (const y of [0.12, 0.84]) along(solid, 0, length, y, 0.05, 0.05, piece.tone)
    for (let i = 0; i <= panels; i++) {
      const t = length * i / panels
      solid.block(ax + dx * t, pavement, az + dz * t, 0.08, 0.96, 0.08, piece.tone, yaw)
      if (i === panels) break
      const end = length * (i + 1) / panels
      for (const [a, b] of [[t, end], [end, t]])
        detail.face(post(a, 0.13), post(a, 0.18), post(b, 0.88), post(b, 0.83), piece.tone)
    }
    return
  }
  if (style === 'wall' || style === 'divider') {
    const h = style === 'wall' ? 1.85 : 1.65
    along(solid, 0, length, 0, h, 0.2, piece.tone)
    along(solid, 0, length, h, 0.07, 0.28, 0xf6efe3)
    return
  }
  if (style === 'low') {
    along(solid, 0, length, 0, 0.9, 0.24, piece.tone)
    along(solid, 0, length, 0.9, 0.06, 0.32, 0xf6efe3)
    return
  }
  if (style === 'hedge') {
    along(solid, 0, length, 0, 0.4, 0.24, piece.tone)
    along(solid, 0, length, 0.4, 1.05, 0.62, hedgeGreen, 0.3)
    return
  }
  if (style === 'railing' || style === 'mesh') return railing({ solid, detail }, piece, { along, ax, az, dx, dz, length, yaw })
  along(solid, 0, length, 0, 0.55, 0.22, piece.tone)
  along(solid, 0, length, 1.72, 0.06, 0.06, ironwork)
  for (let t = 0; t <= length; t += 2.4) {
    const x = ax + dx * Math.min(t, length),
      z = az + dz * Math.min(t, length)
    solid.block(x, pavement, z, 0.2, 1.85, 0.2, piece.tone, yaw)
  }
  const [px, pz] = [-dz * 0.001, dx * 0.001]
  for (let t = 0.14; t < length; t += 0.14) {
    const x = ax + dx * t,
      z = az + dz * t
    detail.face(
      [x - dx * 0.017 + px, pavement + 0.55, z - dz * 0.017 + pz],
      [x + dx * 0.017 + px, pavement + 0.55, z + dz * 0.017 + pz],
      [x + dx * 0.017 + px, pavement + 1.72, z + dz * 0.017 + pz],
      [x - dx * 0.017 + px, pavement + 1.72, z - dz * 0.017 + pz],
      ironwork,
    )
  }
}

function railing({ solid, detail }, { fence: style, tone }, { along, ax, az, dx, dz, length, yaw }) {
  const top = style === 'mesh' ? 3.2 : 2.05
  for (const y of style === 'mesh' ? [0.05, 1.6, top] : [0.16, top - 0.2]) along(solid, 0, length, y, 0.05, 0.05, tone)
  const posts = Math.max(1, Math.round(length / 3))
  for (let n = 0; n < posts; n++) {
    const t = (n * length) / posts
    solid.block(ax + dx * t, pavement, az + dz * t, 0.09, top + 0.08, 0.09, tone, yaw)
  }
  const bar = (t, y, high, half) => {
    const x = ax + dx * t,
      z = az + dz * t
    detail.face(
      [x - dx * half, y, z - dz * half],
      [x + dx * half, y, z + dz * half],
      [x + dx * half, high, z + dz * half],
      [x - dx * half, high, z - dz * half],
      tone,
    )
  }
  if (style === 'mesh') {
    for (let t = 0.25; t < length; t += 0.25) bar(t, pavement + 0.05, pavement + top, 0.008)
    for (let y = 0.3; y < top; y += 0.25) bar(length / 2, pavement + y, pavement + y + 0.016, length / 2)
  } else for (let t = 0.13; t < length; t += 0.13) bar(t, pavement + 0.05, pavement + top, 0.012)
}

function parapet(batch, { path: [[ax, az], [bx, bz]] }) {
  const yaw = Math.atan2(bx - ax, az - bz),
    length = Math.hypot(bx - ax, bz - az)
  batch.block((ax + bx) / 2, -0.2, (az + bz) / 2, 0.32, 1.05, length + 0.06, 0xc9b598, yaw)
  batch.block((ax + bx) / 2, 0.85, (az + bz) / 2, 0.46, 0.1, length + 0.06, 0xe4d3b5, yaw)
}

export function city(scene, data, network, places, detail) {
  const shops = storefronts(scene, network)
  const cells = new Map(),
    active = new Map()
  const add = (x, z, type, value) => {
    const k = key(x, z)
    if (!cells.has(k)) cells.set(k, { streets: [], green: [], land: [], blocks: [] })
    cells.get(k)[type].push(value)
  }
  for (const s of network.segments) add((s.x + s.u) / 2, (s.z + s.v) / 2, 'streets', s)
  for (const block of data.blocks) add(...block[0], 'blocks', block)
  for (const park of data.parks) add(...park[0], 'green', park)
  const material = (map) => new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, map })
  const signs = signAtlas(data.roads)
  const pool = new T.MeshBasicMaterial({
    map: texture(128, (c) => {
      const gradient = c.createRadialGradient(64, 64, 0, 64, 64, 64)
      gradient.addColorStop(0, '#ffffff')
      gradient.addColorStop(1, '#ffffff00')
      c.fillStyle = gradient
      c.fillRect(0, 0, 128, 128)
    }),
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    opacity: 0.28,
  })
  const facades = { value: facadeTexture() }
  const symbols = signTexture()
  const lighting = streetLighting()
  const materials = [
    material(null),
    material(null),
    material(null),
    material(null),
    new T.MeshLambertMaterial({ map: signs.map, emissiveMap: signs.map, emissive: 0x3a3a3a, alphaTest: 0.4, side: T.FrontSide }),
    applySurface(new T.MeshLambertMaterial({ map: symbols, emissiveMap: symbols, emissive: 0x3a3a3a, alphaTest: 0.45, side: T.DoubleSide }), signFace(lighting)),
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    pool,
  ]
  const drawArt = wallArt()
  applySurface(materials[0], groundSurface('mixed', lighting))
  applySurface(materials[1], groundSurface('asphalt', lighting))
  for (const index of [2, 3]) {
    materials[index].side = T.FrontSide
    materials[index].shadowSide = T.DoubleSide
    applySurface(materials[index], glazedSurface(facades, index === 3 ? 0.42 : 0.22))
  }
  const interior = applySurface(material(vitrineTexture()), vitrineSurface)
  interior.polygonOffset = true
  interior.polygonOffsetUnits = -2
  interior.emissiveMap = interior.map
  materials.push(interior, material(null), foliageMaterial())
  function addStopSigns(group, stops) {
    if (!stops.length) return
    const boards = new Batch()
    placeStopSigns(boards, stops)
    const known = stops.map(({ ref }) => {
      const [name = '', number = '', routes = []] = detail?.stops?.[ref] ?? []
      return { ref, name, number, routes }
    })
    const mesh = boards.mesh(stopSignMaterial(known))
    mesh.userData.ownMaterial = true
    group.add(mesh)
  }
  function generate(k) {
    const random = randomSource(k)
    const batches = materials.map(() => new Batch())
    const [solid, road, windows, glass] = batches
    solid.season=season
    solid.foliage = batches[9].foliage = batches[10]
    const { streets, green, blocks, land: tiles } = cells.get(k)
    for (const [a, b, c, d, color, flow] of tiles) {
      solid.face(a, b, c, d, color, 1, 1, a[1] === c[1])
      if (flow) solid.uv.splice(-8, 8, -3, flow[0], -3, flow[1], -2, flow[1], -2, flow[0])
    }
    const lamps = []
    const sign = signs.place.bind(null, batches[4])
    for (const s of streets)
      street(s, network, solid, road, batches[9], random, sign, batches[5], batches[6], lamps, places)
    const layers = {
      solid,
      detail: batches[9],
      windows,
      glass,
      lights: batches[6],
      pool: batches[7],
      interiors: batches[8],
    }
    layers.signs = signLedger(new Batch())
    for (const house of places.houseOf(k)) {
      if (house.landmark) continue
      const door = places.entrance(house)
      const place = door && (door.edge < 12 || house.institution) ? places.signOf(door) : null
      const tenants = places.tenants(house).map((shop) => dressed(shop))
      const sign = place && (tenants.find((shop) => shop.place === place) ?? dressed(place, door.seed))
      building(house, door, network, layers, random, sign, tenants)
    }
    for (const home of places.driveways(k))
      flatQuad(solid, home, -2.5, home.reach + 0.1, 0, 2.7, pavement + 0.012, 0xb9b0a4)
    for (const wall of places.parapets(k)) parapet(solid, wall)
    for (const piece of places.fences(k)) fence(layers, piece)
    drawGarden(places.garden(k), layers, random)
    for (const station of places.stations) if (station.cell === k) drawStation(layers, station, random)
    for (const block of blocks) land(block, solid, 0.057, yard(places.vegetation(...block[0])))
    for (const park of green) {
      const [x, z] = park.reduce(([a, b], [u, v]) => [a + u / park.length, b + v / park.length], [0, 0])
      land(park, solid, 0.11, meadow(places.vegetation(x, z)))
    }
    const group = new T.Group()
    drawArt(group, places.fences(k), Batch, k)
    group.userData.lamps = lamps
    addStopSigns(group, streets.flatMap((s) => s.stops ?? []))
    const signage = layers.signs.mesh()
    if (signage) group.add(signage)
    batches.forEach((batch, i) => {
      if (!batch.indices.length) return
      const mesh = batch.mesh(materials[i])
      mesh.castShadow = (i !== 1 && i < 6) || i === 10
      mesh.userData.detail = i === 9
      mesh.userData.outline = i > 0 && i < 4
      group.add(mesh)
    })
    active.set(k, group)
    scene.add(group)
  }
  places.channel.draw({
    face(a, b, c, d, color, w, h, flat, flow) {
      const x = (a[0] + c[0]) / 2,
        z = (a[2] + c[2]) / 2
      if (x < -3150 || x > 2640 || z < -2080 || z > 3370) return
      add(x, z, 'land', [a, b, c, d, color, flow])
    },
  })
  function unload(k,group){
      scene.remove(group)
      group.children.forEach((child) => {
        child.geometry.dispose()
        if (!child.userData.sign && !child.userData.ownMaterial) return
        child.material.map.dispose()
        child.material.dispose()
      })
      active.delete(k)
  }
  let last,season
  function update({ x, z }, weather) {
    if(season!==weather.currentSeason){
      season=weather.currentSeason
      last=undefined
      active.forEach((group,k)=>unload(k,group))
    }
    const { dark, wet } = weather
    shops.update({ x, z }, dark)
    lighting.uniforms.night.value = dark
    pool.visible = dark > 0.05
    pool.opacity = 0.75 * dark
    wetness.value = wet
    downpour.value = weather.rain ?? 0
    for (const index of [2, 3]) materials[index].emissive.setScalar(dark)
    interior.emissive.setRGB(0.09 + 0.6 * dark, 0.08 + 0.49 * dark, 0.07 + 0.3 * dark)
    for (const group of active.values())
      for (const mesh of group.children)
        if (mesh.userData.sign) mesh.material.emissive.setScalar(0.04 + dark * 0.66)
    windowClock.value = weather.wind??0
    const center = key(x, z)
    if (center === last) return
    last = center
    const visible = new Set(),
      surrounding = new Set()
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        const k = center + i * 1000 + j
        visible.add(k)
        if (Math.abs(i) <= 1 && Math.abs(j) <= 1) surrounding.add(k)
        if (cells.has(k) && !active.has(k)) generate(k)
      }
    for (const [k, group] of active) {
      group.userData.near = surrounding.has(k)
      for (const mesh of group.children) if (mesh.userData.detail) mesh.visible = group.userData.near
      if(!visible.has(k))unload(k,group)
    }
    lighting.refresh(x, z, active.values())
  }
  function sketched(render) {
    const hidden = []
    for (const group of active.values())
      for (const mesh of group.children)
        if (mesh.visible && (mesh.userData.detail || !(group.userData.near || mesh.userData.outline))) hidden.push(mesh)
    for (const mesh of hidden) mesh.visible = false
    render()
    for (const mesh of hidden) mesh.visible = true
  }
  return Object.assign(update, { sketched, facades })
}
