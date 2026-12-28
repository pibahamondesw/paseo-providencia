import * as T from 'three'
import { key, randomSource } from './drive.js'
import { pavement } from './terrain.js'
import { muralMaterial, paintMural } from './mural-canvas.js'
import { muralEnds, murals } from './murals.js'

const go = 'M82 32 Q68 9 46 43 T61 79 Q76 78 82 55 L65 57 M122 29 C96 26 78 86 112 78 S150 28 122 29'
const vegan = 'M14 106 L26 165 54 99 M84 105 L58 109 55 166 83 158 M55 136 L76 133 M133 112 C118 89 92 112 91 142 S121 171 130 132 L112 134 M134 164 L157 100 172 163 M144 141 L166 137 M183 165 L190 107 217 159 224 97'

const strokes = {
  M: 'M0 60 L6 0 24 38 42 0 48 60', E: 'M34 1 L2 0 0 60 36 58 M2 29 L28 28', A: 'M0 60 L20 0 40 60 M8 40 L34 38', T: 'M0 1 L42 0 M21 0 L20 60',
  I: 'M4 0 L4 60', S: 'M34 6 C10 -8 -6 20 16 28 S36 62 0 56', U: 'M0 0 C-2 78 40 78 38 0', R: 'M2 60 L2 0 C48 -4 40 32 4 32 L38 60',
  D: 'M2 0 L2 60 C52 58 48 2 2 0', G: 'M36 8 C8 -14 -10 66 24 60 L36 56 36 34 22 34', O: 'M20 0 C-8 2 -6 62 20 60 S46 -2 20 0', V: 'M0 0 L18 60 38 0', N: 'M0 60 L3 0 34 60 38 0',
}

function lettering(spray, c, text, x, y, size, ink, width) {
  c.save()
  c.translate(x, y)
  c.scale(size, size)
  for (const [i, letter] of [...text].entries()) {
    if (strokes[letter]) spray(strokes[letter], ink, width)
    c.translate(letter === 'I' ? 22 : letter === ' ' ? 30 : 54, i % 2 ? 4 : -4)
  }
  c.restore()
}

function slogan(c, spray) {
  lettering(spray, c, 'MEAT IS MURDER', 14, 536, 1, '#1b191c', 8)
  lettering(spray, c, 'GO VEGAN', 730, 548, 0.65, '#1b191c', 8)
}

function stencilled(c, words) {
  c.fillStyle = c.strokeStyle = '#1d2026'
  c.font = '900 40px "Arial Narrow", Impact, Arial'
  c.textAlign = 'center'
  c.fillText(words, 128, 236, 236)
}

function fist(c) {
  stencilled(c, 'GO VEGAN!')
  c.lineWidth = 6
  c.stroke(new Path2D('M128 8 L150 66 M128 8 L104 66 M58 150 L40 188 104 160 M198 150 L216 188 152 160'))
  c.beginPath()
  c.roundRect(82, 74, 92, 66, 16)
  c.roundRect(98, 134, 60, 58, 6)
  c.fill()
  c.globalCompositeOperation = 'destination-out'
  c.lineWidth = 5
  c.stroke(new Path2D('M104 72 V112 M127 72 V112 M150 72 V112 M84 114 H148 Q164 114 162 132'))
}

function paw(c) {
  stencilled(c, 'NO + ZOO')
  c.beginPath()
  c.ellipse(128, 136, 44, 36, 0, 0, 7)
  c.fill()
  for (const [x, y] of [[74, 92], [107, 58], [149, 58], [182, 92]]) {
    c.beginPath()
    c.ellipse(x, y, 16, 23, (x - 128) / 190, 0, 7)
    c.fill()
  }
}

function graffiti() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 1024
  const c = canvas.getContext('2d')
  const random = randomSource(321)
  c.lineJoin = c.lineCap = 'round'
  const spray = (path, ink, width) => {
    c.lineWidth = width
    c.shadowBlur = width * 1.5
    c.strokeStyle = c.shadowColor = ink
    c.stroke(new Path2D(path))
    c.shadowBlur = 0
  }
  for (let i = 0; i < 4; i++) {
    c.save()
    c.translate(i * 256 + 10, 22)
    if (i === 3) {
      c.font = '900 32px Arial'
      c.textAlign = 'center'
      c.fillStyle = '#ed88b4'
      c.beginPath()
      c.ellipse(118, 103, 75, 65, -0.1, 0, Math.PI * 2)
      c.fill()
      spray('M54 87 C45 132 83 164 120 162 C204 156 198 41 125 43 Q68 44 54 87 M57 78 Q23 68 25 98 L53 111 M179 76 Q214 60 210 85 L184 101 M82 125 C78 87 161 87 154 126 C151 154 86 155 82 125 M87 87 L88 84 M145 84 L146 81 M105 121 L105 119 M132 120 L132 118', '#28182a', 6)
      c.fillStyle = '#28182a'
      c.fillText('GO', 120, 31)
      c.fillText('VEGAN', 119, 204)
    } else {
      c.transform(1, -0.05, i * 0.06 - 0.07, 1, 2, 15)
      const ink = ['#17151a', '#b71864', '#146543'][i]
      spray(go + ' ' + vegan, ink, [8, 6, 4][i])
      if (i === 2) spray('M157 20 L184 83 218 12 M155 58 C148 17 230 10 219 54 S154 96 155 58', ink, 4)
      else spray('M46 184 Q92 164 202 180', ink, 3)
    }
    c.restore()
  }
  slogan(c, spray)
  for (const [x, stencil] of [[0, fist], [256, paw]]) {
    c.save()
    c.translate(x, 640)
    stencil(c)
    c.restore()
  }
  c.translate(0, 256)
  c.save()
  c.beginPath()
  c.rect(0, 0, 1024, 256)
  c.clip()
  const polygon = (tone, points) => {
    c.fillStyle = tone
    c.beginPath()
    for (const [x, y] of points) c.lineTo(x, y)
    c.fill()
  }
  c.fillStyle = '#147482'
  c.fillRect(0, 0, 1024, 256)
  for (const [r, color] of [[112, '#de473b'], [88, '#f78943'], [63, '#f7c95d']]) {
    c.fillStyle = color
    c.beginPath()
    c.arc(647, 135, r, 0, 7)
    c.fill()
  }
  for (const [x, y] of [[25, 72], [210, 45], [490, 79], [783, 26], [982, 98]]) {
    polygon('#2a2950', [[x - 265, 256], [x, y], [x + 258, 256]])
    polygon('#624278', [[x - 265, 256], [x, y], [x - 39, 145], [x - 22, 148], [x - 67, 256]])
    polygon('#fcd7ab', [[x - 76, y + 61], [x, y], [x + 56, y + 46], [x, y + 27], [x - 18, y + 48], [x - 23, y + 37]])
  }
  for (let i = 0; i < 115; i++) {
    c.fillStyle = ['#11263b', '#177c76', '#e66755', '#f2b543'][i % 4]
    c.beginPath()
    c.ellipse(random() * 1024, 235 + 29 * random(), 7 + random() * 11, 25 + random() * 48, random() * 2.2 - 1.1, 0, 7)
    c.fill()
  }
  c.restore()
  c.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 36000; i++) {
    c.globalAlpha = random() * 0.6
    c.fillRect(random() * 1024, random() * 1024 - 256, 1.5, 2)
  }
  return new T.CanvasTexture(canvas)
}

const tagCells = [[0, 0], [1, 0], [2, 0], [3, 0], [0, 2.5], [1, 2.5]]

const sheetSpan = (style) => {
  if (style === 'andes') return [0, 1, 1, 1]
  if (style === 'slogan') return [0, 2, 1, 0.5]
  const [column, row] = tagCells[style]
  return [column / 4, row, 0.25, 1]
}

export function artwork(piece, length) {
  if (piece.fence !== 'wall' || !piece.side || length < 2.6) return
  const [[x, z]] = piece.path
  const random = randomSource(Math.round(x * 719 + z * 13691))
  if (length >= 5.8 && random() < 0.095) return 'andes'
  if (length >= 5.2 && random() < 0.05) return 'slogan'
  if (random() < 0.14) return Math.floor(random() * tagCells.length)
}

function material(map) {
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return new T.MeshLambertMaterial({ map, transparent: true, depthWrite: false })
}

export const suecia = { x: 201.25, z: -631.35, dx: -0.746, dz: 0.666, width: 3.7, height: 4.3 }

function sueciaMural(Batch) {
  const { x, z, dx, dz, width, height } = suecia
  const wall = new Batch(), picture = new Batch()
  const at = (k, y, out) => [x + (dx * width * k) / 2 + dz * out, pavement + y, z + (dz * width * k) / 2 - dx * out]
  wall.block(x + dz * 0.1, pavement, z - dx * 0.1, width + 0.3, height + 0.25, 0.3, 0xe4dfd3, Math.atan2(dx, -dz) - Math.PI / 2)
  picture.face(at(1, 0.1, 0.27), at(-1, 0.1, 0.27), at(-1, height, 0.27), at(1, height, 0.27), 0xffffff)
  picture.uv.splice(-8, 8, 0.015, 0.155, 0.985, 0.045, 0.985, 0.805, 0.015, 0.705)
  return [
    wall.mesh(new T.MeshLambertMaterial({ vertexColors: true })),
    picture.mesh(material(new T.TextureLoader().load(import.meta.env.BASE_URL + 'mujer-latinoamericana.png'))),
  ]
}

const plinth = 0xf1efe9

function muralPanel(Batch, mural) {
  const { nx, nz, bottom, height, freestanding } = mural
  const out = freestanding ? 0.16 : 0.13
  const [[x, z], [u, v]] = muralEnds(mural)
  const at = (px, pz, y) => [px + nx * out, y, pz + nz * out]
  const low = freestanding ? pavement + bottom : bottom
  const picture = new Batch()
  picture.face(at(x, z, low), at(u, v, low), at(u, v, low + height), at(x, z, low + height), 0xffffff)
  picture.uv.splice(-8, 8, 0, 0, 1, 0, 1, 1, 0, 1)
  const mesh = picture.mesh(muralMaterial(new T.CanvasTexture(paintMural(mural.id))))
  mesh.userData.ownMaterial = true
  return mesh
}

function muralWall(Batch, { x, z, nx, nz, width, height, bottom }) {
  const wall = new Batch()
  const yaw = Math.atan2(-nx, nz)
  wall.block(x, 0, z, width + 0.4, pavement + bottom + height + 0.12, 0.28, plinth, yaw)
  wall.block(x, pavement + bottom + height + 0.12, z, width + 0.6, 0.12, 0.42, plinth, yaw)
  for (const [u, v] of muralEnds({ x, z, nx, nz, width }, 0.4)) wall.block(u, 0, v, 0.6, bottom + height + 0.75, 0.6, plinth, yaw)
  return wall.mesh(new T.MeshLambertMaterial({ vertexColors: true }))
}

export function wallArt() {
  let drawings
  return (group, pieces, Batch, cell) => {
    if (cell === key(suecia.x, suecia.z)) group.add(...sueciaMural(Batch))
    for (const mural of murals) {
      if (mural.photographed || cell !== key(mural.x, mural.z)) continue
      if (mural.freestanding) group.add(muralWall(Batch, mural))
      group.add(muralPanel(Batch, mural))
    }
    const tags = new Batch()
    for (const piece of pieces) {
      const [[x, z], [u, v]] = piece.path
      const length = Math.hypot(u - x, v - z)
      const style = artwork(piece, length)
      if (style === undefined) continue
      const mural = style === 'andes', slogan = style === 'slogan'
      const half = mural ? Math.min(3.4, length / 2 - 0.14) : slogan ? 2.5 : 0.82
      const bottom = pavement + (mural ? 0.025 : slogan ? 0.75 : 0.24)
      const height = mural ? 1.79 : slogan ? 0.63 : 1.42
      const dx = (u - x) / length, dz = (v - z) / length
      const side = piece.side
      const at = (k, y) => [(x + u) / 2 + side * (dx * half * k + dz * 0.116), bottom + y, (z + v) / 2 + side * (dz * half * k - dx * 0.116)]
      tags.face(at(1, 0), at(-1, 0), at(-1, height), at(1, height), 0xffffff)
      const [left, row, wide, rows] = sheetSpan(style)
      const top = 1 - row / 4 - 0.002, low = top - rows / 4 + 0.004
      tags.uv.splice(-8, 8, left, low, left + wide, low, left + wide, top, left, top)
    }
    if (tags.indices.length) {
      drawings ??= material(graffiti())
      group.add(tags.mesh(drawings))
    }
  }
}
