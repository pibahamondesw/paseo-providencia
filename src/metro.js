import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { elevation, pavement } from './terrain.js'
import { metroSize } from './places.js'
import { distance } from './rules.js'
import { openPits as pits } from './surfaces.js'

const steps = 16

function boardAtlas(names) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256 * names.length
  const c = canvas.getContext('2d')
  names.forEach((name, i) => {
    const top = i * 256
    c.fillStyle = '#d52b1e'
    c.fillRect(0, top, 256, 256)
    c.fillStyle = 'white'
    c.textAlign = 'center'
    c.font = '800 128px Arial'
    c.fillText('M', 128, top + 140)
    c.font = '700 30px Arial'
    c.fillText('METRO', 128, top + 182, 230)
    c.font = '600 28px Arial'
    c.fillText(name, 128, top + 228, 236)
  })
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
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

function enclosure(entrance) {
  const { halfLength: l, halfWidth: w } = metroSize
  const pole = box(entrance, [0.09, 2.1, 0.09], [l - 0.1, 1.05, w + 0.35], 0x3c4348)
  return mergeGeometries([...stairwell(entrance), ...railings(entrance), pole])
}

function board(entrance, row, rows) {
  const { halfLength: l, halfWidth: w } = metroSize
  const geometry = new T.PlaneGeometry(0.82, 0.82)
  const uv = geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setY(i, (rows - row - 1 + uv.getY(i)) / rows)
  return placed(geometry, entrance, [l - 0.1, 2.5, w + 0.35])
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
    entrances.flatMap((e) => {
      const row = names.indexOf(e.station)
      return [board(e, row, names.length), turnAround(board(e, row, names.length), e)]
    }),
  )
  const signs = new T.Mesh(boards, new T.MeshBasicMaterial({ map: boardAtlas(names) }))
  scene.add(structure, signs)
  return (car) => openPits(entrances, car)
}

function openPits(entrances, car) {
  const nearest = [...entrances].sort((a, b) => distance(a, car) - distance(b, car)).slice(0, pits.value.length)
  nearest.forEach(({ x, z, dx, dz }, i) => pits.value[i].set(x, z, dx, dz))
}

function turnAround(geometry, entrance) {
  const position = geometry.attributes.position
  const { halfLength: l, halfWidth: w } = metroSize
  const cx = entrance.x + entrance.dx * (l - 0.1) - entrance.dz * (w + 0.35)
  const cz = entrance.z + entrance.dz * (l - 0.1) + entrance.dx * (w + 0.35)
  const nx = entrance.dx * 0.04,
    nz = entrance.dz * 0.04
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getZ(i)
    position.setXYZ(i, 2 * cx - x + nx, position.getY(i), 2 * cz - z + nz)
  }
  return geometry
}
