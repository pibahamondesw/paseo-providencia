import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { elevation, pavement } from './terrain.js'
import { metroSize } from './places.js'
import { distance } from './rules.js'
import { openPits as pits } from './surfaces.js'

const steps = 16

const emblem = { width: 512, height: 384, y: 2.94, span: 1.12 }
const plate = { height: 104, y: 2.3 }
const plateSpan = (emblem.span * plate.height) / emblem.width
const emblemSpan = (emblem.span * emblem.height) / emblem.width

function drawEmblem(c) {
  c.fillStyle = '#c4161c'
  c.fillRect(0, 0, emblem.width, emblem.height)
  c.fillStyle = '#f6f6f4'
  c.beginPath()
  c.ellipse(256, 192, 236, 172, 0, 0, Math.PI * 2)
  c.fill()
  c.fillStyle = '#c4161c'
  for (const x of [138, 256, 374]) {
    c.beginPath()
    c.moveTo(x, 84)
    c.lineTo(x + 59, 192)
    c.lineTo(x, 300)
    c.lineTo(x - 59, 192)
    c.fill()
  }
}

function drawPlate(c, name, top) {
  c.fillStyle = '#c4161c'
  c.fillRect(0, top, emblem.width, plate.height)
  c.fillStyle = 'white'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '700 54px Arial'
  c.fillText(name, 256, top + plate.height / 2 + 3, 480)
}

function boardAtlas(names) {
  const canvas = document.createElement('canvas')
  canvas.width = emblem.width
  canvas.height = emblem.height + plate.height * names.length
  const c = canvas.getContext('2d')
  drawEmblem(c)
  names.forEach((name, i) => drawPlate(c, name, emblem.height + i * plate.height))
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return map
}

function placed(geometry, entrance, [t, y, o], yaw = 0) {
  const base = elevation(entrance.x, entrance.z) + pavement
  const x = entrance.x + entrance.dx * t - entrance.dz * o
  const z = entrance.z + entrance.dz * t + entrance.dx * o
  geometry.rotateY(-entrance.yaw + yaw)
  geometry.translate(x, base + y, z)
  return geometry
}

function box(entrance, size, center, color) {
  const geometry = new T.BoxGeometry(...size).toNonIndexed()
  const tint = new T.Color(color)
  geometry.setAttribute('color', new T.Float32BufferAttribute(Array(geometry.attributes.position.count).fill([tint.r, tint.g, tint.b]).flat(), 3))
  geometry.deleteAttribute('uv')
  return placed(geometry, entrance, center)
}

const tile = 0xc9c5ba,
  steel = 0x8d979d,
  granite = 0x8f8b84

function stairwell(entrance) {
  const { halfLength: l, halfWidth: w, depth } = metroSize
  const run = (2 * l) / steps,
    rise = depth / steps
  const parts = []
  for (let k = 0; k < steps; k++) {
    const t = l - (k + 0.5) * run,
      top = -(k + 1) * rise
    const tone = new T.Color(0xa8a49b).multiplyScalar(1 - 0.45 * (k / steps))
    parts.push(box(entrance, [2 * w, 0.4, run], [t, top - 0.2, 0], tone))
    parts.push(box(entrance, [2 * w, 0.012, 0.05], [t - run / 2 + 0.03, top + 0.004, 0], 0xd8b23c))
  }
  for (const side of [-1, 1])
    for (let k = 0; k < 6; k++) {
      const t = l - ((k + 0.5) * 2 * l) / 6
      const tone = new T.Color(tile).multiplyScalar(1 - 0.08 * k)
      parts.push(box(entrance, [0.1, depth + 0.3, (2 * l) / 6], [t, -(depth + 0.3) / 2, side * (w + 0.05)], tone))
    }
  const tunnel = -l - 1
  for (const side of [-1, 1]) parts.push(box(entrance, [0.1, depth, 2], [tunnel, -depth / 2 - 0.2, side * (w + 0.05)], 0x57544d))
  parts.push(box(entrance, [2 * w, 0.1, 2], [tunnel, -depth - 0.05, 0], 0x4a4843))
  parts.push(box(entrance, [2 * w, 0.1, 2], [tunnel, -0.5, 0], 0x6a675f))
  parts.push(box(entrance, [2 * w, depth, 0.1], [-l - 2, -depth / 2, 0], 0x2d2b28))
  return parts
}

function railings(entrance) {
  const { halfLength: l, halfWidth: w, depth } = metroSize
  const parts = [
    box(entrance, [2 * w + 0.32, 1.65, 0.16], [-l, 0.275, 0], granite),
    box(entrance, [2 * w + 0.4, 0.07, 0.24], [-l, 1.12, 0], 0xb3aea4),
    box(entrance, [2 * w - 0.2, 0.32, 0.04], [-l + 0.1, -0.32, 0], 0xb3202a),
  ]
  for (const side of [-1, 1]) {
    parts.push(box(entrance, [0.18, 0.42, 2 * l], [0, 0.21, side * (w + 0.09)], granite))
    parts.push(box(entrance, [0.06, 0.06, 2 * l], [0, 1.08, side * (w + 0.09)], steel))
    for (let k = 0; k <= 18; k++)
      parts.push(box(entrance, [0.025, 0.66, 0.025], [-l + (k * 2 * l) / 18, 0.75, side * (w + 0.09)], steel))
    for (let k = 0; k < steps; k++) {
      const t = l - ((k + 0.5) * 2 * l) / steps
      parts.push(box(entrance, [0.05, 0.05 + depth / steps, (2 * l) / steps], [t, 0.88 - ((k + 0.5) * depth) / steps, side * (w - 0.07)], 0xb9c0c4))
    }
  }
  return parts
}

const signSpot = { t: metroSize.halfLength - 0.1, o: metroSize.halfWidth + 0.35 }

function tinted(geometry, entrance, center, color) {
  const plain = geometry.toNonIndexed()
  const tint = new T.Color(color)
  plain.setAttribute('color', new T.Float32BufferAttribute(Array(plain.attributes.position.count).fill([tint.r, tint.g, tint.b]).flat(), 3))
  plain.deleteAttribute('uv')
  return placed(plain, entrance, center)
}

function totem(entrance) {
  const { t, o } = signSpot
  const ring = new T.TorusGeometry(0.5, 0.035, 8, 40).scale(emblem.span / 1.06, emblemSpan / 1.06, 1.6)
  return [
    tinted(new T.CylinderGeometry(0.045, 0.055, emblem.y - emblemSpan / 2, 12), entrance, [t, (emblem.y - emblemSpan / 2) / 2, o], 0x5b6267),
    tinted(new T.CylinderGeometry(0.12, 0.12, 0.03, 12), entrance, [t, 0.015, o], 0x5b6267),
    tinted(ring, entrance, [t, emblem.y, o], 0x4b5156),
    box(entrance, [emblem.span + 0.03, plateSpan + 0.03, 0.05], [t, plate.y, o], 0x4b5156),
  ]
}

function enclosure(entrance) {
  return mergeGeometries([...stairwell(entrance), ...railings(entrance), ...totem(entrance)])
}

function signFaces(entrance, row, rows) {
  const total = emblem.height + plate.height * rows
  const face = (geometry, y, out, yaw, map) => {
    const { uv } = geometry.attributes
    for (let i = 0; i < uv.count; i++) uv.setY(i, map(uv.getY(i)))
    return placed(geometry.toNonIndexed(), entrance, [signSpot.t - out, y, signSpot.o], yaw)
  }
  const top = (pixels) => 1 - pixels / total
  return [0, Math.PI].flatMap((yaw) => {
    const out = yaw ? -0.03 : 0.03
    const oval = new T.CircleGeometry(0.5, 40).scale(emblem.span * 0.94, emblemSpan * 0.94, 1)
    return [
      face(oval, emblem.y, out, yaw, (v) => top(emblem.height * (1 - v))),
      face(new T.PlaneGeometry(emblem.span, plateSpan), plate.y, out, yaw, (v) => top(emblem.height + plate.height * (row + 1 - v))),
    ]
  })
}

export function metroEntrances(scene, places) {
  const entrances = places.metro
  if (!entrances.length) return () => {}
  const names = [...new Set(entrances.map((e) => e.station))]
  const structure = new T.Mesh(
    mergeGeometries(entrances.map(enclosure)),
    new T.MeshLambertMaterial({ vertexColors: true }),
  )
  structure.castShadow = structure.receiveShadow = true
  const boards = mergeGeometries(
    entrances.flatMap((entrance) => signFaces(entrance, names.indexOf(entrance.station), names.length)),
  )
  const signs = new T.Mesh(boards, new T.MeshBasicMaterial({ map: boardAtlas(names) }))
  scene.add(structure, signs)
  return (car) => openPits(entrances, car)
}

function openPits(entrances, car) {
  const nearest = [...entrances].sort((a, b) => distance(a, car) - distance(b, car)).slice(0, pits.value.length)
  nearest.forEach(({ x, z, dx, dz }, i) => pits.value[i].set(x, z, dx, dz))
}
