import * as T from 'three'
import { point } from './rules.js'

const rim = 0xb9b2a4,
  water = 0x3f5f5c,
  steel = 0x6f6a62,
  slats = 0x9a7450

function floor(batch, path, y, color) {
  const shape = path.map(([x, z]) => new T.Vector2(x, z))
  const corners = path.map(([x, z]) => [x, y, z])
  for (const [a, b, c] of T.ShapeUtils.triangulateShape(shape, []))
    batch.face(corners[a], corners[b], corners[c], null, color, 1, 1, true)
}

function edging(batch, path, y, height, width, color) {
  path.forEach(([ax, az], i) => {
    const [bx, bz] = path[(i + 1) % path.length]
    const length = Math.hypot(bx - ax, bz - az)
    batch.block((ax + bx) / 2, y, (az + bz) / 2, width, height, length + width * 0.7, color, Math.atan2(bx - ax, az - bz))
  })
}

export function pond(batch, { path, jets, grand }, random) {
  floor(batch, path, 0.34, water)
  edging(batch, path, 0.05, grand ? 0.42 : 0.5, grand ? 0.5 : 0.36, rim)
  for (const { x, z } of jets) batch.block(x, 0.3, z, 0.22, 0.2, 0.22, 0x4b5553)
  if (!grand) return
  for (const [x, z, w, h, d] of [
    [-144.6, 1459.4, 0.55, 3.4, 1.3],
    [-143.4, 1458.6, 0.5, 2.7, 1.1],
    [-142.4, 1457.8, 0.45, 3.9, 0.9],
  ])
    batch.block(x, 0.3, z, w, h, d, 0xddd8cc, 0.5)
  for (const [x, z, r] of [
    [-127, 1450.6, 0.7],
    [-125.4, 1451.7, 0.45],
    [-139.2, 1463.6, 0.6],
  ])
    batch.leaves(x, 0.38, z, r, 0x8a8378, random)
}

export function court(batch, { path, centre }) {
  floor(batch, path, 0.14, 0x3b7f9b)
  const shrink = (k) => path.map(([x, z]) => [centre.x + (x - centre.x) * k, centre.z + (z - centre.z) * k])
  floor(batch, shrink(0.84), 0.15, 0xc9694a)
  edging(batch, shrink(0.84), 0.15, 0.012, 0.1, 0xf4f1e8)
  const [a, b, c, d] = shrink(0.84)
  const ends = [
    [a, b, c, d],
    [b, c, d, a],
  ].sort(([p, q], [u, v]) => Math.hypot(p[0] - q[0], p[1] - q[1]) - Math.hypot(u[0] - v[0], u[1] - v[1]))[0]
  const between = ([ax, az], [bx, bz]) => ({ x: (ax + bx) / 2, z: (az + bz) / 2 })
  const near = between(ends[0], ends[1]),
    far = between(ends[2], ends[3])
  const length = Math.hypot(far.x - near.x, far.z - near.z)
  const frame = { ...near, dx: (far.x - near.x) / length, dz: (far.z - near.z) / length }
  const yaw = Math.atan2(frame.dx, -frame.dz)
  const span = Math.hypot(ends[0][0] - ends[1][0], ends[0][1] - ends[1][1])
  const middle = point(frame, length / 2)
  batch.block(middle.x, 0.15, middle.z, span, 0.012, 0.1, 0xf4f1e8, yaw)
  for (const t of [0.4, length - 0.4]) {
    const inward = t < 1 ? 1 : -1
    const post = point(frame, t),
      board = point(frame, t + inward * 0.9)
    batch.block(post.x, 0.14, post.z, 0.16, 3.1, 0.16, 0x2f3a40, yaw)
    batch.block(board.x, 2.75, board.z, 1.8, 1.05, 0.08, 0xf2f0ea, yaw)
    batch.block((post.x + board.x) / 2, 3.1, (post.z + board.z) / 2, 0.1, 0.1, 0.95, 0x2f3a40, yaw)
    const hoop = point(frame, t + inward * 1.2)
    batch.block(hoop.x, 3, hoop.z, 0.46, 0.04, 0.46, 0xd5672c, yaw)
  }
}

export function pergola(batch, frame) {
  const { length } = frame
  const yaw = Math.atan2(frame.dx, -frame.dz)
  const beam = (t0, o0, y0, t1, o1, y1, size, color) => {
    const a = point(frame, t0, o0),
      b = point(frame, t1, o1)
    const [nx, nz] = Math.abs(o1 - o0) > 0.01 ? [frame.dx * size, frame.dz * size] : [-frame.dz * size, frame.dx * size]
    for (const y of [0, size * 1.6])
      batch.face([a.x - nx, y0 + y, a.z - nz], [a.x + nx, y0 + y, a.z + nz], [b.x + nx, y1 + y, b.z + nz], [b.x - nx, y1 + y, b.z - nz], color)
    for (const side of [-1, 1])
      batch.face(
        [a.x + nx * side, y0, a.z + nz * side],
        [b.x + nx * side, y1, b.z + nz * side],
        [b.x + nx * side, y1 + size * 1.6, b.z + nz * side],
        [a.x + nx * side, y0 + size * 1.6, a.z + nz * side],
        color,
      )
  }
  const slope = (o) => (o < -1.2 ? 4.1 - (-1.2 - o) * 0.75 : 4.1 - (o + 1.2) * 0.32)
  for (const o of [-2.4, 2.4]) {
    const p = point(frame, 0, o)
    batch.block(p.x, 0.12, p.z, 0.13, slope(o) - 0.12, 0.13, steel, yaw)
  }
  beam(0, -2.7, slope(-2.7), 0, -1.2, slope(-1.2), 0.07, steel)
  beam(0, -1.2, slope(-1.2), 0, 3.1, slope(3.1), 0.07, steel)
  for (let o = -2.6; o <= 3.1; o += 0.38) beam(0, o, slope(o) + 0.12, length, o, slope(o) + 0.12, 0.045, slats)
}

export function schoolPortal(batch, frame) {
  const yaw = Math.atan2(frame.dx, -frame.dz)
  for (const t of [-4.4, 4.4]) {
    const p = point(frame, t)
    batch.block(p.x, 0.1, p.z, 1, 4.3, 1, 0xf4f1e8, yaw)
    batch.block(p.x, 4.4, p.z, 1.25, 0.2, 1.25, 0xd8d2c4, yaw)
  }
  batch.block(frame.x, 4.6, frame.z, 0.7, 1, 9.8, 0xf4f1e8, yaw)
  batch.block(frame.x, 5.6, frame.z, 0.95, 0.16, 10.1, 0x2e5b40, yaw)
  const mast = point(frame, 7.2, 1.6)
  batch.block(mast.x, 0.1, mast.z, 0.1, 9, 0.1, 0xe4e6e6, yaw)
  const flag = (t, y, w, h, color, thick = 0.03) => {
    const p = point(frame, 7.2 + t, 1.6)
    batch.block(p.x, y, p.z, thick, h, w, color, yaw)
  }
  flag(0.95, 8.4, 1.8, 0.6, 0xf7f7f4)
  flag(0.95, 7.8, 1.8, 0.6, 0xc9252b)
  flag(0.36, 8.4, 0.62, 0.6, 0x22438f, 0.05)
}

export function globeLamp(batch, lights, pool, { x, z }) {
  const iron = 0x1f2a27
  batch.block(x, 0.1, z, 0.3, 0.5, 0.3, iron)
  batch.block(x, 0.6, z, 0.11, 2.9, 0.11, iron)
  batch.block(x, 3.35, z, 1, 0.07, 0.07, iron)
  for (const side of [-1, 1]) {
    lights.block(x + side * 0.45, 3.42, z, 0.3, 0.32, 0.3, 0xfff6dd)
    lights.block(x + side * 0.45, 3.47, z, 0.38, 0.22, 0.22, 0xfff6dd)
    lights.block(x + side * 0.45, 3.47, z, 0.22, 0.22, 0.38, 0xfff6dd)
  }
  pool.face([x - 5, 0.17, z + 5], [x + 5, 0.17, z + 5], [x + 5, 0.17, z - 5], [x - 5, 0.17, z - 5], 0xffc77f)
}

export const finishes = {
  jardines: { wall: 0xd06a35, band: 0xd06a35, trim: 0xf3e3cf, rail: 0xe08a55, roof: 0xa9583a, sill: 0.95, pier: 1.35, balconies: 4 },
  comunidad: { wall: 0x8a4335, band: 0xeee7da, trim: 0xf4efe4, roof: 0x8d8a84, sill: 0.5, pier: 1.5, floors: 4, bandReach: 0.22 },
  torres: { wall: 0xe9e2d2, band: 0xdda43c, trim: 0xf4efe4, roof: 0xb9b3a6, sill: 0.8, pier: 0.7 },
  escuela: { wall: 0xf1eee4, band: 0xf1eee4, trim: 0xd9d3c4, roof: 0xa4573f, sill: 1, pier: 1.2, eave: 0.7 },
}

export function finishedWall({ solid, windows }, { a, d, pt, w, h, floors, seed }, finish) {
  const bays = Math.max(1, Math.round(w / 3))
  const face = (batch, p, q, y, top, tone, o, u = 1, v = 1) =>
    batch.face(pt(q, y, o), pt(p, y, o), pt(p, top, o), pt(q, top, o), tone, u, v)
  const ledge = (p, q, y, o, tone, inner = 0) => solid.face(pt(p, y, o), pt(q, y, o), pt(q, y, inner), pt(p, y, inner), tone)
  const at = (t) => a.clone().lerp(d, Math.min(1, Math.max(0, t / w)))
  face(windows, a, d, 0, h, 0xffffff, 0, bays / 4, floors / 4)
  for (let n = windows.uv.length - 8; n < windows.uv.length; n += 2) windows.uv[n] += seed
  const storey = h / floors,
    bay = w / bays
  const reach = finish.bandReach ?? 0.1
  for (let f = 0; f < floors; f++) {
    face(solid, a, d, f * storey, f * storey + finish.sill, finish.band, reach)
    ledge(a, d, f * storey + finish.sill, reach, finish.trim)
  }
  for (let i = 0; i <= bays; i++) {
    const half = finish.pier / 2
    const p = at(i * bay - half),
      q = at(i * bay + half)
    face(solid, p, q, 0, h, finish.wall, 0.16)
    if (i) solid.face(pt(p, 0, 0), pt(p, 0, 0.16), pt(p, h, 0.16), pt(p, h, 0), finish.wall)
    if (i < bays) solid.face(pt(q, 0, 0.16), pt(q, 0, 0), pt(q, h, 0), pt(q, h, 0.16), finish.wall)
  }
  face(solid, a, d, h - 0.3, h + 0.7, finish.wall, 0.2)
  const eave = finish.eave ?? 0.26
  face(solid, a, d, h + 0.5, h + 0.72, finish.eave ? finish.roof : finish.trim, eave)
  if (finish.eave) {
    ledge(a, d, h + 0.5, eave, finish.trim)
    ledge(a, d, h + 0.72, eave, finish.roof)
  }
  if (!finish.balconies || w < 12) return
  for (let i = 1; i < bays - 1; i += finish.balconies)
    for (let f = 1; f < floors; f++) {
      const y = f * storey
      const p = at(i * bay + 0.25),
        q = at((i + 1) * bay + bay - 0.25)
      const out = 1.25
      face(solid, p, q, y - 0.12, y + 0.95, finish.rail, out)
      ledge(p, q, y - 0.12, out, 0xb98f73)
      ledge(p, q, y + 0.95, out, finish.trim, out - 0.12)
      for (const s of [p, q]) solid.face(pt(s, y - 0.12, 0), pt(s, y - 0.12, out), pt(s, y + 0.95, out), pt(s, y + 0.95, 0), finish.rail)
    }
}

export function rooftop({ solid }, points, h, finish) {
  if (finish !== finishes.jardines && finish !== finishes.torres) return
  const x = points.reduce((sum, p) => sum + p.x / points.length, 0),
    z = points.reduce((sum, p) => sum + p.y / points.length, 0)
  const [longest] = points
    .map((p, i) => [p, points[(i + 1) % points.length]])
    .sort((m, n) => n[0].distanceTo(n[1]) - m[0].distanceTo(m[1]))
  const yaw = Math.atan2(longest[1].x - longest[0].x, longest[0].y - longest[1].y)
  solid.block(x, h, z, 6, 3.4, 9, finish.wall, yaw)
  solid.block(x, h + 3.4, z, 6.4, 0.25, 9.4, finish.trim, yaw)
}

function lettering(text, { ink, back, width, height }) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = Math.round((1024 * height) / width)
  const c = canvas.getContext('2d')
  c.fillStyle = back
  c.fillRect(0, 0, canvas.width, canvas.height)
  c.fillStyle = ink
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = `700 ${canvas.height * 0.68}px Georgia, serif`
  c.fillText(text, 512, canvas.height * 0.54, 980)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.Mesh(new T.PlaneGeometry(width, height), new T.MeshLambertMaterial({ map, side: T.FrontSide }))
}

function bothFaces(text, style, gap) {
  const group = new T.Group()
  for (const side of [-1, 1]) {
    const mesh = lettering(text, style)
    mesh.position.z = side * gap
    mesh.rotation.y = side > 0 ? 0 : Math.PI
    group.add(mesh)
  }
  return group
}

export function namePlates(scene, places, elevation) {
  const portal = places.portals[0]
  if (portal) {
    const plate = bothFaces('ESCUELA DE CARABINEROS DE CHILE', { ink: '#1f4a33', back: '#f4f1e8', width: 9.2, height: 0.72 }, 0.37)
    plate.position.set(portal.x, elevation(portal.x, portal.z) + 5.1, portal.z)
    plate.rotation.y = Math.atan2(-portal.dz, portal.dx)
    scene.add(plate)
  }
  const spot = places.parkEntrance
  if (!spot) return
  const sign = new T.Group()
  const iron = new T.MeshLambertMaterial({ color: 0x1b211f })
  const bar = (x, y, w, h, d = 0.08) => {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), iron)
    mesh.position.set(x, y, 0)
    mesh.castShadow = true
    sign.add(mesh)
  }
  bar(0, 2.2, 0.14, 4.4, 0.14)
  for (const [x, y] of [[-0.28, 4.35], [-0.28, 3.25], [0.3, 3.3], [0.3, 2.15], [-0.28, 2.2]]) {
    for (const side of [-0.2, 0.2]) {
      bar(x + side, y, 0.035, 0.42)
      bar(x, y + side, 0.42, 0.035)
    }
    bar(x, y, 0.3, 0.03)
    bar(x, y, 0.03, 0.3)
  }
  const style = { ink: '#e9efe9', back: '#1b211f', height: 0.5 }
  const top = bothFaces('PARQUE', { ...style, width: 2 }, 0.09),
    bottom = bothFaces('INES DE SUAREZ', { ...style, width: 3.5 }, 0.09)
  top.position.set(-0.8, 3.8, 0)
  bottom.position.set(0.45, 2.7, 0)
  sign.add(top, bottom)
  sign.position.set(spot.x, elevation(spot.x, spot.z) + 0.12, spot.z)
  sign.rotation.y = spot.yaw
  scene.add(sign)
}
