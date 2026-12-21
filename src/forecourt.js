import * as T from 'three'
import { point } from './rules.js'
import { pavement } from './terrain.js'
import { fuels } from './stations.js'
import { lerp } from './drive.js'

const ceiling = 4.55
const fascia = 0.8
const slab = pavement + 0.006
const concrete = [0xa8a59e, 0xa29f98],
  steel = 0x9aa1a8,
  pale = 0xdfe2e4,
  dark = 0x22262b,
  kerb = 0xc9c5bb,
  yellow = 0xf2c230
const nozzleTones = [0x2f9e58, 0x2768b8, 0xd8392f, 0x22252a]

function paving({ solid }, { columns, at, ramps, rampWidth }) {
  for (const { t, back, start, street } of columns) {
    const quad = (u0, u1, y, color, w = 0.5) => {
      const p = (d, u) => {
        const { x, z } = at(t + d * w, u)
        return [x, y, z]
      }
      solid.face(p(-1, u0), p(1, u0), p(1, u1), p(-1, u1), color, 1, 1, true)
    }
    const tone = concrete[Math.abs(Math.floor(t / 4)) % 2]
    quad(back, start, slab, tone)
    if (Math.abs(t) % 4 < 0.5) quad(back, start, slab + 0.003, 0x8d8a84, 0.018)
    const ramp = ramps.find((r) => Math.abs(r - t) < rampWidth / 2)
    if (ramp === undefined) continue
    quad(start - 0.05, street - 0.35, slab, 0xb9b6ae)
    const lip = (d, u, y) => {
      const { x, z } = at(t + d / 2, u)
      return [x, y, z]
    }
    solid.face(lip(-1, street - 0.36, slab), lip(1, street - 0.36, slab), lip(1, street + 0.25, 0.012), lip(-1, street + 0.25, 0.012), 0xaaa79f, 1, 1, true)
    quad(start - 0.2, start - 0.05, slab + 0.004, yellow)
  }
}

function rampArrows({ solid }, { columns, at, ramps, canopy }) {
  for (const [i, ramp] of ramps.entries()) {
    const { start } = columns.reduce((a, b) => (Math.abs(b.t - ramp) < Math.abs(a.t - ramp) ? b : a))
    const inward = i ? -1 : 1
    const tip = start - 1.5 - (i ? 1.5 : 0) * 0
    const p = (t, u) => {
      const { x, z } = at(ramp + t, u)
      return [x, slab + 0.006, z]
    }
    const from = tip + 1.1 * inward,
      to = tip - 0.4 * inward
    if (Math.min(from, to) < canopy.depth / 2 - 1.5) continue
    solid.face(p(-0.1, from), p(0.1, from), p(0.1, to), p(-0.1, to), 0xf4f1e6, 1, 1, true)
    solid.face(p(-0.38, to), p(0.38, to), p(0, to - 0.75 * inward), null, 0xf4f1e6, 1, 1, true)
  }
}

function roof({ solid, lights, pool }, station) {
  const { canopy, brand, at, rows } = station
  const { x, z, yaw, length, depth } = canopy
  solid.block(x, ceiling, z, depth - 0.3, 0.14, length - 0.3, pale, yaw)
  solid.block(x, ceiling + 0.02, z, depth, fascia, length, steel, yaw)
  solid.block(x, ceiling + 0.14, z, depth + 0.07, 0.3, length + 0.07, brand.band, yaw)
  solid.block(x, ceiling + 0.09, z, depth + 0.09, 0.06, length + 0.09, brand.accent, yaw)
  for (let row = 0; row < rows; row++)
    for (const lane of [-1, 1])
      for (let t = -length / 2 + 2; t < length / 2 - 1; t += 3) {
        const p = at(t, (row - (rows - 1) / 2) * 6.6 + lane * 2)
        lights.block(p.x, ceiling - 0.03, p.z, 0.42, 0.03, 1, 0xf5f8ff, yaw)
      }
  const corner = (t, u) => {
    const p = at(t, u)
    return [p.x, slab + 0.02, p.z]
  }
  const [a, b] = [length / 2 + 2, depth / 2 + 2]
  pool.face(corner(-a, -b), corner(a, -b), corner(a, b), corner(-a, b), 0xe6efff)
}

function islands({ solid }, { rows, at, islandEnds, canopy, pillars, brand }) {
  const [from, to] = islandEnds
  for (let row = 0; row < rows; row++) {
    const p = at(0, (row - (rows - 1) / 2) * 6.6)
    solid.block(p.x, slab, p.z, 1.24, 0.15, to - from + 1.1, yellow, canopy.yaw)
    solid.block(p.x, slab + 0.15, p.z, 1.12, 0.02, to - from + 1, kerb, canopy.yaw)
  }
  for (const { x, z } of pillars) {
    solid.block(x, slab, z, 0.36, ceiling - slab, 0.52, steel, canopy.yaw)
    solid.block(x, slab + 0.17, z, 0.39, 2.6, 0.4, brand.band, canopy.yaw)
    solid.block(x, slab + 2.77, z, 0.39, 0.1, 0.4, brand.accent, canopy.yaw)
  }
}

function dispenser({ solid, detail, lights }, pump, canopy, brand) {
  const { yaw } = canopy
  const base = slab + 0.17
  const at = (t, o) => point({ ...pump, dx: canopy.dx, dz: canopy.dz }, t, o)
  const part = (batch, t, o, y, w, h, d, color) => {
    const p = at(t, o)
    batch.block(p.x, base + y, p.z, w, h, d, color, yaw)
  }
  part(solid, 0, 0, 0, 0.5, 1.02, 1.02, brand.band)
  part(solid, 0, 0, 1.02, 0.54, 0.72, 1.06, 0xeef0f1)
  part(solid, 0, 0, 1.74, 0.6, 0.26, 1.14, dark)
  part(solid, 0, 0, 0.98, 0.56, 0.05, 1.08, brand.accent)
  for (const side of [-1, 1]) {
    part(detail, 0, side * 0.275, 1.2, 0.02, 0.36, 0.62, dark)
    part(lights, 0, side * 0.288, 1.38, 0.01, 0.12, 0.5, 0xa9f0c4)
    part(lights, 0, side * 0.288, 1.24, 0.01, 0.09, 0.5, 0xd7e6ef)
    nozzleTones.forEach((tone, i) => {
      const t = -0.36 + i * 0.24
      part(detail, t, side * 0.29, 0.62, 0.1, 0.24, 0.1, tone)
      part(detail, t, side * 0.35, 0.8, 0.08, 0.05, 0.05, dark)
      part(detail, t, side * 0.31, 0.16, 0.035, 0.5, 0.035, dark)
      part(detail, t + 0.07, side * 0.33, 0.13, 0.035, 0.035, 0.16, dark)
    })
  }
}

function shop({ solid, detail }, { shopPath, canopy, brand }) {
  if (!shopPath) return
  const [cx, cz] = shopPath.reduce(([a, b], [x, z]) => [a + x / shopPath.length, b + z / shopPath.length], [0, 0])
  const height = 3.7
  shopPath.forEach(([ax, az], i) => {
    const [bx, bz] = shopPath[(i + 1) % shopPath.length]
    const length = Math.hypot(bx - ax, bz - az)
    if (length < 0.4) return
    let nx = (bz - az) / length,
      nz = (ax - bx) / length
    if (nx * (ax - cx) + nz * (az - cz) < 0) [nx, nz] = [-nx, -nz]
    const wall = (batch, from, to, low, high, color, out = 0) => {
      const p = (f, y) => [lerp(ax, bx, f) + nx * out, y, lerp(az, bz, f) + nz * out]
      batch.face(p(from, low), p(to, low), p(to, high), p(from, high), color)
    }
    const open = nx * (canopy.x - (ax + bx) / 2) + nz * (canopy.z - (az + bz) / 2) > 3 && length > 3
    wall(solid, 0, 1, 0, height, open ? 0x2e4552 : 0xd5d3cd)
    wall(solid, 0, 1, 2.8, height, open ? brand.shopTone : 0xb9b8b3, 0.12)
    if (!open) return
    wall(solid, 0, 1, 0, 0.35, 0x6d7276, 0.05)
    const panes = Math.max(2, Math.round(length / 1.5))
    for (let n = 0; n <= panes; n++) wall(solid, Math.max(0, n / panes - 0.04 / length), Math.min(1, n / panes + 0.04 / length), 0.35, 2.8, pale, 0.06)
    wall(detail, 0.12, 0.3, 0.7, 1.5, 0xe8c15a, 0.03)
    wall(detail, 0.62, 0.84, 0.6, 1.4, 0xc9573f, 0.03)
  })
  const outline = shopPath.map(([x, z]) => new T.Vector2(x, z))
  for (const [a, b, c] of T.ShapeUtils.triangulateShape(outline, []))
    solid.face(...[a, c, b].map((i) => [shopPath[i][0], height, shopPath[i][1]]), null, 0x9c9d9b, 1, 1, true)
}

function flag({ solid }, spot, yaw, tones) {
  solid.block(spot.x, pavement, spot.z, 0.08, 7, 0.08, 0xe7e9ea, yaw)
  const frame = { ...spot, dx: Math.sin(yaw), dz: -Math.cos(yaw) }
  for (const [t, y, h, w, color, thick = 0.025] of tones) {
    const p = point(frame, -t)
    solid.block(p.x, y, p.z, thick, h, w, color, yaw)
  }
}

function roadsideMarks(layers, station, random) {
  const { totem, flags, canopy, brand, planter, at } = station
  if (totem) {
    layers.solid.block(totem.x, slab, totem.z, 0.34, 5.4, 1.36, 0xb7bcc1, canopy.yaw + Math.PI / 2)
    layers.solid.block(totem.x, slab, totem.z, 0.5, 0.3, 1.6, 0x7d8288, canopy.yaw + Math.PI / 2)
  }
  const [chile, own] = flags
  if (chile)
    flag(layers, chile, canopy.yaw, [
      [0.75, 6.4, 0.45, 1.4, 0xf7f7f4],
      [0.75, 5.95, 0.45, 1.4, 0xc9252b],
      [0.3, 6.4, 0.45, 0.48, 0x22438f, 0.04],
    ])
  if (own)
    flag(layers, own, canopy.yaw, [
      [0.7, 5.95, 0.9, 1.3, 0xf5f5f2],
      [0.7, 6.1, 0.22, 1.3, brand.band, 0.035],
      [0.7, 6.4, 0.16, 1.3, brand.accent, 0.035],
    ])
  if (!planter) return
  for (let t = planter.from; t <= planter.to; t += 0.9) {
    const p = at(t, planter.u(t))
    layers.solid.block(p.x, slab, p.z, 0.95, 0.12, 0.95, 0x6b5a45, canopy.yaw)
    layers.solid.leaves(p.x, slab + 0.32, p.z, 0.34 + random() * 0.16, [0x4d7339, 0x6a8f45, 0x7c4a3a][Math.floor(random() * 3)], random)
  }
}

export function drawStation(layers, station, random) {
  paving(layers, station)
  rampArrows(layers, station)
  roof(layers, station)
  islands(layers, station)
  for (const pump of station.pumps) dispenser(layers, pump, station.canopy, station.brand)
  shop(layers, station)
  roadsideMarks(layers, station, random)
}

const css = (hex) => '#' + hex.toString(16).padStart(6, '0')

function emblem(c, brand, x, y, r) {
  if (brand.name === 'Shell') {
    c.fillStyle = css(brand.accent)
    c.beginPath()
    c.arc(x, y + r * 0.2, r, Math.PI, 0)
    c.lineTo(x + r * 0.35, y + r * 0.9)
    c.lineTo(x - r * 0.35, y + r * 0.9)
    c.fill()
    c.strokeStyle = css(brand.band)
    c.lineWidth = r * 0.12
    for (let i = -2; i <= 2; i++) {
      c.beginPath()
      c.moveTo(x, y + r * 0.8)
      c.lineTo(x + Math.sin(i * 0.55) * r * 0.85, y + r * 0.2 - Math.cos(i * 0.55) * r * 0.85)
      c.stroke()
    }
    return
  }
  const shine = c.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r)
  shine.addColorStop(0, '#ffffff')
  shine.addColorStop(0.45, css(brand.band))
  shine.addColorStop(1, css(brand.accent === 0xe03a3e ? 0x123a7a : brand.accent))
  c.fillStyle = shine
  c.beginPath()
  c.arc(x, y, r, 0, 7)
  c.fill()
}

function brandSheet(brand) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const c = canvas.getContext('2d')
  const write = (text, x, y, size, color, width, align = 'center') => {
    c.fillStyle = color
    c.textAlign = align
    c.textBaseline = 'middle'
    c.font = `800 ${size}px "DM Sans Variable", Arial, sans-serif`
    c.fillText(text, x, y, width)
  }
  c.fillStyle = '#f2f4f5'
  c.fillRect(0, 0, 1024, 180)
  emblem(c, brand, 110, 90, 62)
  write(brand.name, 590, 96, 140, brand.ink, 760)
  c.fillStyle = css(brand.shopTone)
  c.fillRect(0, 180, 1024, 180)
  write(brand.shop, 512, 274, 128, '#ffffff', 900)
  const left = 0,
    top = 368,
    width = 200,
    height = 656
  c.fillStyle = '#eef1f3'
  c.fillRect(left, top, width, height)
  emblem(c, brand, 100, top + 74, 46)
  write(brand.name, 100, top + 154, 40, brand.ink, 170)
  const fade = c.createLinearGradient(0, top + 190, 0, top + 330)
  fade.addColorStop(0, '#eef1f3')
  fade.addColorStop(1, css(brand.band))
  c.fillStyle = fade
  c.fillRect(left, top + 190, width, 140)
  c.fillStyle = '#14181d'
  c.fillRect(left, top + 320, width, 270)
  fuels.forEach(({ grade, price }, i) => {
    write(grade, 14, top + 356 + i * 64, 30, '#7fd19a', 44, 'left')
    write(price.toLocaleString('es-CL'), 188, top + 356 + i * 64, 50, '#f7f9fa', 124, 'right')
  })
  c.fillStyle = css(brand.accent)
  c.fillRect(left, top + 590, width, 66)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return new T.MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.32 })
}

const patches = { fascia: [0, 0, 1024, 180], shop: [0, 180, 1024, 180], totem: [0, 368, 200, 656] }
function plate(material, name, width, height) {
  const geometry = new T.PlaneGeometry(width, height)
  const [x, y, w, h] = patches[name]
  const uv = geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + uv.getX(i) * w) / 1024, 1 - (y + (1 - uv.getY(i)) * h) / 1024)
  return new T.Mesh(geometry, material)
}

export function stationSigns(scene, stations, elevation) {
  const sheets = new Map()
  for (const station of stations) {
    const { brand, canopy, at, totem, shopPath } = station
    if (!sheets.has(brand)) sheets.set(brand, brandSheet(brand))
    const material = sheets.get(brand)
    const mount = (name, w, h, spot, y, dx, dz) => {
      const mesh = plate(material, name, w, h)
      mesh.position.set(spot.x + dx * 0.02, elevation(spot.x, spot.z) + y, spot.z + dz * 0.02)
      mesh.rotation.y = Math.atan2(dx, dz)
      scene.add(mesh)
    }
    const facing = (t, u) => {
      const o = at(t, u)
      return [o.x - canopy.x, o.z - canopy.z]
    }
    const y = ceiling + 0.46
    mount('fascia', 3.4, 0.62, at(-canopy.length / 2 + 2.6, canopy.depth / 2 + 0.05), y, ...facing(0, 1))
    for (const end of [-1, 1])
      mount('fascia', 3.4, 0.62, at(end * (canopy.length / 2 + 0.05), canopy.depth / 2 - 2.6), y, ...facing(end, 0))
    if (totem)
      for (const end of [-1, 1]) mount('totem', 1.3, 4.6, point({ ...totem, dx: canopy.dx, dz: canopy.dz }, end * 0.18), slab + 2.95, ...facing(end, 0))
    if (!shopPath) continue
    const front = shopPath
      .map(([ax, az], i) => {
        const [bx, bz] = shopPath[(i + 1) % shopPath.length]
        const length = Math.hypot(bx - ax, bz - az)
        const middle = { x: (ax + bx) / 2, z: (az + bz) / 2 }
        const towards = [(bz - az) / length, (ax - bx) / length]
        const reach = towards[0] * (canopy.x - middle.x) + towards[1] * (canopy.z - middle.z)
        return { middle, length, reach: Math.abs(reach), normal: towards.map((v) => v * Math.sign(reach)) }
      })
      .filter(({ length }) => length > 3)
      .sort((a, b) => b.reach - a.reach)[0]
    if (front)
      mount('shop', Math.min(4.4, front.length * 0.8), Math.min(4.4, front.length * 0.8) * 0.176, { x: front.middle.x + front.normal[0] * 0.14, z: front.middle.z + front.normal[1] * 0.14 }, 3.24, ...front.normal)
  }
}

export function forecourtScenes({ place, box, rod, glow, person, auto }) {
  const origin = { x: 0, z: 0 }
  function hose({ from, to, plugged }) {
    place(from, 0, 1, 0)
    const top = [0, 1.95, 0],
      end = [to.x - from.x, to.y ?? 1.05, to.z - from.z]
    const span = Math.hypot(end[0], end[2])
    const sag = Math.max(0.2, 1.15 - span * 0.12)
    const at = (f) => [end[0] * f, Math.max(0.2, lerp(top[1], end[1], f) - Math.sin(Math.PI * f) * sag), end[2] * f]
    for (let i = 0; i < 12; i++) rod(dark, ...at(i / 12), ...at((i + 1) / 12), 0.042)
    const [x, y, z] = end
    if (plugged) {
      const inward = Math.atan2(end[0], end[2])
      box(nozzleTones[1], x + Math.sin(inward) * 0.02, y + 0.03, z, 0.09, 0.1, 0.24, 0.3, inward)
    } else box(nozzleTones[1], x, y, z, 0.08, 0.12, 0.22)
  }
  const handOf = ({ x, z, yaw }) => ({ ...point({ x, z, dx: Math.sin(yaw), dz: -Math.cos(yaw) }, 0.42, 0.3), y: 1.02 })
  return (forecourt, car, { time, visible, levelAt }) => {
    for (const station of forecourt.nearby()) {
      const crew = forecourt.crewOf(station)
      const { service } = forecourt
      const attending = service && station.bays.some((bay) => bay.pump === service.bay.pump)
      for (const guest of crew.guests) if (visible(guest, 140)) auto(guest, true)
      const watch = crew.guests[0]
      const seat = { seed: crew.seed, uniform: station.brand.uniform, ground: pavement, activity: null }
      const reachOf = (spot) => levelAt(Math.hypot(spot.x - car.x, spot.z - car.z))
      if (watch) {
        const frame = { ...watch }
        const beside = point(frame, -1.25, watch.pumpSide * 1.25)
        const inlet = { ...point(frame, -1.35, watch.pumpSide * 0.84), y: 0.86 }
        const worker = { ...beside, yaw: Math.atan2(inlet.x - beside.x, beside.z - inlet.z), ...seat, walk: true, reach: 1, look: Math.sin(time * 0.6) * 0.6 }
        if (visible(worker, 115)) {
          person(worker, 0, reachOf(worker))
          hose({ from: point({ ...watch.pump, dx: watch.dx, dz: watch.dz }, -0.4), to: inlet, plugged: true })
        }
      }
      const post = attending
        ? service.attendant()
        : { ...point({ ...station.pumps.at(-1), dx: station.canopy.dx, dz: station.canopy.dz }, 1.15), yaw: station.canopy.yaw + 1.2, step: 0, speed: 0, idle: true, ground: pavement }
      const worker = { ...post, ...seat, walk: true, seed: crew.seed + 11.3 }
      if (!visible(worker, 115)) continue
      person(worker, worker.step, reachOf(worker))
      if (!attending) continue
      const line = service.hose(handOf(worker))
      if (line) hose(line)
      const { pump } = service.bay
      place(pump, station.canopy.yaw, 1, pavement + 1.62)
      if (service.phase === 'fill') for (const side of [-1, 1]) glow((time * 3) % 1 < 0.6 ? 0x7dffb0 : 0x4cc47e, side * 0.295, 0, 0, 0.012, 0.12, 0.5)
    }
    place(origin, 0)
  }
}
