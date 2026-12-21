import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { elevation, pavement } from './terrain.js'
import { metroSize } from './places.js'

const steps = 9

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

function enclosure(entrance) {
  const { halfLength: l, halfWidth: w } = metroSize
  const parts = []
  for (const side of [-1, 1]) {
    parts.push(box(entrance, [0.16, 0.42, 2 * l], [0, 0.21, side * w], 0x8f8b84))
    parts.push(box(entrance, [0.06, 0.06, 2 * l], [0, 1.08, side * w], 0x59636a))
    for (let k = 0; k <= 6; k++) parts.push(box(entrance, [0.04, 0.66, 0.04], [-l + (k * 2 * l) / 6, 0.75, side * w], 0x59636a))
  }
  parts.push(box(entrance, [2 * w, 1.1, 0.16], [-l, 0.55, 0], 0x8f8b84))
  for (let k = 0; k < steps; k++) {
    const shade = new T.Color(0x9a9690).lerp(new T.Color(0x22252a), k / steps)
    parts.push(box(entrance, [2 * w - 0.2, 0.02, (2 * l - 0.3) / steps], [l - 0.15 - ((k + 0.5) * (2 * l - 0.3)) / steps, 0.012, 0], shade))
  }
  for (const side of [-1, 1]) parts.push(box(entrance, [0.06, 0.06, 2 * l - 0.3], [0, 0.9, side * (w - 0.18)], 0xc4c9cc))
  const corner = [l - 0.1, 0, w + 0.25]
  parts.push(box(entrance, [0.09, 2.9, 0.09], [corner[0], 1.45, corner[2]], 0x3c4348))
  return mergeGeometries(parts)
}

function board(entrance, row, rows) {
  const { halfLength: l, halfWidth: w } = metroSize
  const geometry = new T.PlaneGeometry(0.82, 0.82)
  const uv = geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setY(i, (rows - row - 1 + uv.getY(i)) / rows)
  return placed(geometry, entrance, [l - 0.1, 2.5, w + 0.25])
}

export function metroEntrances(scene, places) {
  const entrances = places.metro
  if (!entrances.length) return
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
}

function turnAround(geometry, entrance) {
  const position = geometry.attributes.position
  const { halfLength: l, halfWidth: w } = metroSize
  const cx = entrance.x + entrance.dx * (l - 0.1) - entrance.dz * (w + 0.25)
  const cz = entrance.z + entrance.dz * (l - 0.1) + entrance.dx * (w + 0.25)
  const nx = entrance.dx * 0.04,
    nz = entrance.dz * 0.04
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getZ(i)
    position.setXYZ(i, 2 * cx - x + nx, position.getY(i), 2 * cz - z + nz)
  }
  return geometry
}
