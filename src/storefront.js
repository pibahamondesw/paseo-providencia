import { elevation, pavement, slope } from './terrain.js'
import * as T from 'three'
import { randomSource } from './drive.js'
import { distance } from './rules.js'
import { restaurants, restaurantStop } from './shops.js'

const width = 8.8,
  scale = 160

function painted(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * scale)
  canvas.height = Math.round(h * scale)
  const c = canvas.getContext('2d')
  c.scale(scale, scale)
  draw(c, w, h)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return map
}

function bricks(c, w, h, random, shade) {
  for (let j = 0; j * 0.13 < h; j++)
    for (let i = -1; i * 0.3 < w; i++) {
      c.fillStyle = shade(random())
      c.fillRect(i * 0.3 + (j % 2) * 0.15 + 0.006, j * 0.13 + 0.006, 0.288, 0.118)
    }
}

function text(c, value, x, y, size, color, font = '900 1px Arial', limit) {
  c.save()
  c.translate(x, y)
  c.scale(size, size)
  c.fillStyle = color
  c.font = font
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  if (limit) c.fillText(value, 0, 0, limit / size)
  else c.fillText(value, 0, 0)
  c.restore()
}

function arch(c, x, top, bottom, w) {
  c.beginPath()
  c.moveTo(x - w / 2, bottom)
  c.lineTo(x - w / 2, top + w / 2)
  c.arc(x, top + w / 2, w / 2, Math.PI, 0)
  c.lineTo(x + w / 2, bottom)
  c.closePath()
}

function glyph(c, x, y, size, random) {
  c.save()
  c.translate(x, y)
  c.scale(size, size)
  c.lineWidth = 0.1
  c.beginPath()
  const kind = Math.floor(random() * 8)
  if (kind === 0) {
    c.ellipse(0, 0, 0.42, 0.2, 0, 0, 7)
    c.moveTo(0.1, 0)
    c.arc(0, 0, 0.1, 0, 7)
    c.moveTo(-0.1, 0.2)
    c.lineTo(-0.2, 0.45)
  } else if (kind === 1) {
    c.arc(0, -0.2, 0.16, 0, 7)
    c.moveTo(0, -0.04)
    c.lineTo(0, 0.45)
    c.moveTo(-0.22, 0.1)
    c.lineTo(0.22, 0.1)
  } else if (kind === 2)
    for (let i = 0; i < 2; i++)
      for (let k = 0; k < 5; k++) c.lineTo(-0.4 + k * 0.2, i * 0.25 + (k % 2 ? -0.1 : 0.1))
  else if (kind === 3) {
    c.moveTo(-0.35, 0.3)
    c.quadraticCurveTo(-0.2, -0.3, 0.1, -0.3)
    c.lineTo(0.35, -0.2)
    c.lineTo(0.1, -0.1)
    c.quadraticCurveTo(0.1, 0.2, -0.35, 0.3)
    c.moveTo(0, 0.15)
    c.lineTo(0, 0.45)
  } else if (kind === 4) c.rect(-0.28, -0.28, 0.56, 0.56)
  else if (kind === 5) {
    c.moveTo(-0.35, 0.35)
    c.lineTo(0, -0.35)
    c.lineTo(0.35, 0.35)
    c.closePath()
  } else if (kind === 6) {
    c.arc(0, 0.1, 0.3, Math.PI, 0)
    c.moveTo(-0.42, 0.1)
    c.lineTo(0.42, 0.1)
  } else {
    c.moveTo(-0.1, 0.45)
    c.lineTo(-0.1, -0.2)
    c.arc(0.05, -0.2, 0.16, Math.PI, 0.5)
  }
  c.stroke()
  c.restore()
}

function deity(c, x, feet, size, { skin, kilt, crown, head }) {
  c.save()
  c.translate(x, feet)
  c.scale(size, size)
  const shape = (color, points) => {
    c.fillStyle = color
    c.beginPath()
    points.forEach(([px, py]) => c.lineTo(px, -py))
    c.fill()
  }
  shape(skin, [
    [-0.1, 0],
    [-0.02, 0],
    [0, 0.42],
    [-0.12, 0.42],
  ])
  shape(skin, [
    [0.06, 0],
    [0.17, 0],
    [0.12, 0.42],
    [0, 0.42],
  ])
  shape(kilt, [
    [-0.17, 0.34],
    [0.17, 0.34],
    [0.12, 0.66],
    [-0.12, 0.66],
  ])
  shape('#d8a534', [
    [-0.02, 0.32],
    [0.06, 0.32],
    [0.04, 0.64],
    [0, 0.64],
  ])
  shape(skin, [
    [-0.11, 0.64],
    [0.11, 0.64],
    [0.2, 0.96],
    [-0.2, 0.96],
  ])
  shape('#1f8f8c', [
    [-0.17, 0.9],
    [0.17, 0.9],
    [0.08, 1.03],
    [-0.08, 1.03],
  ])
  shape('#d8a534', [
    [-0.15, 0.86],
    [0.15, 0.86],
    [0.16, 0.9],
    [-0.16, 0.9],
  ])
  shape(skin, [
    [0.16, 0.95],
    [0.22, 0.93],
    [0.3, 0.62],
    [0.25, 0.6],
  ])
  shape(skin, [
    [-0.2, 0.95],
    [-0.15, 0.93],
    [-0.24, 0.62],
    [-0.29, 0.64],
  ])
  shape(head, [
    [-0.07, 1],
    [0.07, 1],
    [0.1, 1.12],
    [0.22, 1.12],
    [0.08, 1.24],
    [-0.07, 1.24],
    [-0.12, 1.1],
  ])
  shape(crown, [
    [-0.08, 1.22],
    [0.09, 1.22],
    [0.13, 1.36],
    [0.03, 1.56],
    [-0.05, 1.56],
    [-0.04, 1.36],
    [-0.1, 1.36],
  ])
  c.fillStyle = '#10131c'
  c.fillRect(0.03, -1.19, 0.05, 0.022)
  c.strokeStyle = '#d8a534'
  c.lineWidth = 0.02
  c.beginPath()
  c.moveTo(0.3, 0)
  c.lineTo(0.3, -1.2)
  c.stroke()
  c.restore()
}

function horusWall(c, w, h) {
  const random = randomSource(77)
  c.fillStyle = '#a97a2c'
  c.fillRect(0, 0, w, h)
  bricks(c, w, h, random, (r) => ['#e5c676', '#dcb95f', '#eccf86', '#d3ac52'][Math.floor(r * 4)])
  c.fillStyle = '#c8861f'
  c.fillRect(0, h - 1.35, w, 1.35)
  c.strokeStyle = '#6b4311'
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 34; i++) glyph(c, 0.13 + i * 0.26, h - 1.17 + j * 0.29, 0.2, random)
  c.strokeStyle = '#9a7230'
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < 26; i++) if (random() < 0.8) glyph(c, 0.18 + i * 0.34, 0.75 + j * 0.36, 0.24, random)
  c.fillStyle = '#1b2348'
  c.fillRect(0, h - 1.43, w, 0.09)
  c.fillRect(0, h - 0.12, w, 0.12)
  c.fillRect(0, 0, w, 0.12)
  c.fillStyle = '#8a6a30'
  c.fillRect(0, 0.12, w, 0.36)
  c.strokeStyle = '#4f3a17'
  for (let i = 0; i < 30; i++) glyph(c, 0.15 + i * 0.3, 0.3, 0.24, random)
  const gods = [
    { skin: '#a8592a', kilt: '#f0ead8', head: '#1c2030', crown: '#1c2030' },
    { skin: '#b9662e', kilt: '#e9c548', head: '#3c8d5c', crown: '#c23a2b' },
    { skin: '#2a8f86', kilt: '#f4f2ea', head: '#2a8f86', crown: '#f4f2ea' },
  ]
  gods.forEach((god, i) => {
    const x = 4.35 + i * 1.62
    arch(c, x, 0.72, h - 0.12, 1.16)
    c.fillStyle = '#b98c3a'
    c.fill()
    arch(c, x, 0.8, h - 0.12, 1)
    c.fillStyle = '#1b2348'
    c.fill()
    arch(c, x, 0.86, h - 0.12, 0.88)
    c.fillStyle = '#3b1230'
    c.fill()
    deity(c, x, h - 0.2, 1.42, god)
  })
  arch(c, 1.85, 0.62, h, 2.5)
  c.fillStyle = '#b98c3a'
  c.fill()
  arch(c, 1.85, 0.74, h, 2.26)
  c.fillStyle = '#1b2348'
  c.fill()
  c.save()
  arch(c, 1.85, 0.82, h, 2.1)
  c.clip()
  const dusk = c.createLinearGradient(0, 0.8, 0, 1.7)
  dusk.addColorStop(0, '#e08a2c')
  dusk.addColorStop(1, '#f6d774')
  c.fillStyle = dusk
  c.fillRect(0.7, 0.7, 2.4, 1.1)
  c.fillStyle = '#16181f'
  c.beginPath()
  c.arc(1.85, 1.3, 0.3, 0, 7)
  c.fill()
  text(c, 'H', 1.85, 1.31, 0.38, '#f6ead0')
  c.fillStyle = '#16181f'
  c.fillRect(0.7, 1.72, 2.4, 0.07)
  for (let i = 0; i < 4; i++) {
    const x = 0.82 + i * 0.52
    c.fillStyle = '#f1f1ec'
    c.fillRect(x, 1.79, 0.5, h - 1.79)
    c.fillStyle = '#39312a'
    c.fillRect(x + 0.06, 1.88, 0.38, 0.95)
    c.fillStyle = '#f6b768'
    c.fillRect(x + 0.2, 2, 0.08, 0.1)
    c.fillStyle = '#f1f1ec'
    c.fillRect(x + 0.24, 1.88, 0.025, 0.95)
    for (let j = 1; j < 3; j++) c.fillRect(x + 0.06, 1.88 + j * 0.32, 0.38, 0.025)
    c.strokeStyle = '#cfcfc8'
    c.lineWidth = 0.015
    c.strokeRect(x + 0.08, 3, 0.34, h - 3.2)
  }
  c.restore()
}

function barredWindow(c, x, y, w, h) {
  c.fillStyle = '#f3f1ea'
  c.fillRect(x - 0.08, y - 0.08, w + 0.16, h + 0.16)
  c.fillStyle = '#2a3338'
  c.fillRect(x, y, w, h)
  c.fillStyle = '#e7b45c40'
  c.fillRect(x, y + h * 0.5, w, h * 0.5)
  c.strokeStyle = '#eceae2'
  c.lineWidth = 0.02
  c.beginPath()
  for (let d = -h; d < w; d += 0.24) {
    c.moveTo(x + Math.max(0, d), y + Math.max(0, -d))
    c.lineTo(x + Math.min(w, d + h), y + Math.min(h, w - d))
    c.moveTo(x + w - Math.max(0, d), y + Math.max(0, -d))
    c.lineTo(x + w - Math.min(w, d + h), y + Math.min(h, w - d))
  }
  c.stroke()
}

function bunkerWall(c, w, h) {
  const random = randomSource(31)
  c.fillStyle = '#3fb79c'
  c.fillRect(0, 0, w, h)
  bricks(c, w, h, random, (r) => ['#4fcbaf', '#48c2a7', '#56d1b6', '#45bca1'][Math.floor(r * 4)])
  const white = '#f2f0ea'
  c.fillStyle = white
  for (const x of [0, 2.9, 5.9, w - 0.5]) c.fillRect(x, 0, 0.5, h)
  c.fillRect(0, 0, w, 0.24)
  c.fillRect(0, 0.98, w, 0.2)
  c.fillStyle = '#cfcbc2'
  c.fillRect(0, 1.18, w, 0.03)
  c.fillStyle = '#e9c23d'
  c.fillRect(2.98, 1.4, 0.74, 0.24)
  text(c, 'FRESIA', 3.35, 1.48, 0.12, '#2a2a22')
  text(c, '529', 3.35, 1.58, 0.07, '#2a2a22')
  barredWindow(c, 1.05, 1.75, 1.3, 1.45)
  barredWindow(c, 6.75, 1.75, 1.2, 1.45)
  c.fillStyle = white
  c.fillRect(3.78, 1.55, 1.55, h - 1.55)
  c.fillStyle = '#1f2b2c'
  c.fillRect(3.9, 1.67, 1.31, h - 1.67)
  c.fillStyle = '#25655c'
  c.fillRect(3.92, 1.69, 0.63, h - 1.75)
  c.fillStyle = '#e9b05a'
  c.beginPath()
  c.arc(4.9, 2, 0.06, 0, 7)
  c.fill()
}

function bubble(c, w, h) {
  c.fillStyle = '#fbfaf6'
  c.fillRect(0, 0, w, h)
  c.fillStyle = '#e8b8c4'
  c.fillRect(0, h - 0.06, w, 0.02)
  c.fillStyle = '#4aa9b8'
  c.beginPath()
  c.ellipse(w / 2, h * 0.46, 0.34, 0.24, 0, 0, 7)
  c.fill()
  c.beginPath()
  c.moveTo(w / 2 - 0.26, h * 0.5)
  c.lineTo(w / 2 - 0.38, h * 0.8)
  c.lineTo(w / 2 - 0.08, h * 0.65)
  c.fill()
  c.fillStyle = '#fbfaf6'
  c.beginPath()
  c.ellipse(w / 2 + 0.02, h * 0.48, 0.13, 0.08, -0.5, 0, 7)
  c.arc(w / 2 + 0.11, h * 0.38, 0.06, 0, 7)
  c.fill()
}

const chalkColors = ['#f7f3e6', '#f5c542', '#f08aa5', '#8fd18a']
function chalkboard(lines) {
  return (c, w, h) => {
    c.fillStyle = '#7a5532'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#1d2220'
    c.fillRect(0.04, 0.04, w - 0.08, h - 0.08)
    const step = (h - 0.16) / lines.length
    lines.forEach((line, i) =>
      text(
        c,
        line,
        w / 2,
        0.08 + step * (i + 0.5),
        Math.min(step * 0.72, 0.2),
        chalkColors[i % 4],
        'bold 1px "Comic Sans MS", cursive',
        w - 0.14,
      ),
    )
  }
}

function catapilcanaWall(c, w, h) {
  const random = randomSource(12)
  c.fillStyle = '#cbbfa8'
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < 1400; i++) {
    c.fillStyle = random() < 0.5 ? '#bfb29a55' : '#d8cdb755'
    c.fillRect(random() * w, random() * h, 0.1, 0.03)
  }
  c.strokeStyle = '#a89b84'
  c.lineWidth = 0.02
  for (let y = 0.5; y < h; y += 0.62) {
    c.beginPath()
    c.moveTo(0, y)
    c.lineTo(w, y)
    c.stroke()
  }
  const doorway = (x, wide) => {
    c.fillStyle = '#8b7bb5'
    c.fillRect(x - 0.06, 1.58, wide + 0.12, h - 1.58)
    c.fillStyle = '#d58fb0'
    c.fillRect(x, 1.62, wide, 0.2)
    c.fillStyle = '#2b1a14'
    c.fillRect(x, 1.82, wide, h - 1.82)
    c.fillStyle = '#7c3a20'
    c.fillRect(x, 1.82, 0.3, h - 1.82)
    c.fillRect(x + wide - 0.3, 1.82, 0.3, h - 1.82)
    c.fillStyle = '#f0b45a55'
    c.fillRect(x + 0.34, 1.9, wide - 0.68, 0.9)
    c.fillStyle = '#b5713e'
    c.fillRect(x + 0.3, h - 0.3, wide - 0.6, 0.3)
  }
  doorway(3.35, 2.1)
  doorway(0.75, 1.35)
  c.fillStyle = '#5d5a52'
  c.fillRect(6.55, 1.55, 1.75, 1.35)
  c.fillStyle = '#22272a'
  c.fillRect(6.66, 1.66, 1.53, 1.13)
  c.fillStyle = '#e9ab5566'
  c.fillRect(6.66, 2.2, 1.53, 0.59)
}

function catapilcanaSign(c, w, h) {
  const glow = c.createLinearGradient(0, 0, w, 0)
  glow.addColorStop(0, '#dff1df')
  glow.addColorStop(0.5, '#fbfdf6')
  glow.addColorStop(1, '#e4f3e2')
  c.fillStyle = glow
  c.fillRect(0, 0, w, h)
  c.strokeStyle = '#8d9690'
  c.lineWidth = 0.06
  c.strokeRect(0.03, 0.03, w - 0.06, h - 0.06)
  text(c, 'CATaPILCaNA', w / 2, h * 0.42, 0.56, '#4d9a5e', '900 1px "Trebuchet MS", sans-serif', w - 0.8)
  text(c, 'CAFETERÍA BAR VEGANO', w / 2, h * 0.78, 0.17, '#6aa878', 'bold 1px "Trebuchet MS", sans-serif')
  for (const [x, y, color] of [
    [0.3, 0.3, '#f2a0b5'],
    [w - 0.35, 0.28, '#f4c84c'],
    [w - 0.3, h - 0.28, '#f2a0b5'],
    [0.35, h - 0.3, '#f4c84c'],
  ]) {
    c.fillStyle = color
    for (let i = 0; i < 5; i++) {
      c.beginPath()
      c.arc(x + Math.cos(i * 1.26) * 0.08, y + Math.sin(i * 1.26) * 0.08, 0.06, 0, 7)
      c.fill()
    }
  }
}

function kamboWall(c, w, h) {
  const random = randomSource(5)
  c.fillStyle = '#26282a'
  c.fillRect(0, 0, w, h)
  for (let i = 0; i * 0.16 < w; i++) {
    c.fillStyle = ['#2d2f31', '#313436', '#292b2d'][Math.floor(random() * 3)]
    c.fillRect(i * 0.16 + 0.008, 0, 0.144, h)
  }
  c.fillStyle = '#1c1d1f'
  c.fillRect(0.5, 0.35, 4.6, 1.15)
  text(c, 'Kambo', 2.9, 0.94, 0.98, '#f6f4ec', '900 1px Georgia')
  c.fillStyle = '#7cb342'
  for (const [x, y, a] of [
    [1.18, 0.42, -0.6],
    [1.36, 0.4, 0.5],
  ]) {
    c.beginPath()
    c.ellipse(x, y, 0.16, 0.07, a, 0, 7)
    c.fill()
  }
  text(c, 'VEGAN SUSHI', 2.95, 1.39, 0.13, '#7cb342', 'bold 1px Arial')
  const window = (x, wide, top, tall) => {
    c.fillStyle = '#a9713f'
    c.fillRect(x - 0.07, top - 0.07, wide + 0.14, tall + 0.14)
    const inside = c.createLinearGradient(0, top, 0, top + tall)
    inside.addColorStop(0, '#54402c')
    inside.addColorStop(1, '#2a211b')
    c.fillStyle = inside
    c.fillRect(x, top, wide, tall)
    for (let i = 0; i < wide / 0.5 - 0.5; i++) {
      c.fillStyle = '#ffd48a'
      c.beginPath()
      c.arc(x + 0.3 + i * 0.5, top + 0.25 + 0.08 * Math.sin(i * 2), 0.05, 0, 7)
      c.fill()
    }
    c.fillStyle = '#b22a25'
    c.fillRect(x, top + tall * 0.72, wide, 0.05)
  }
  window(0.7, 2.1, 1.85, 1.35)
  window(5.6, 2.5, 1.85, 1.35)
  window(3.5, 1.35, 1.75, h - 1.75)
}

const looks = {
  Kambo: { wall: kamboWall, side: 0x2d2f31, roof: 0x1f2022 },
  'Vegan Bunker': { wall: bunkerWall, side: 0x4bc6ab, roof: 0xe9e6dc },
  Catapilcana: { wall: catapilcanaWall, side: 0xc6baa2, roof: 0xb5a88f },
  'Horus Vegan': { wall: horusWall, side: 0xd9b55c, roof: 0x1b2348 },
}

const details = {
  'Horus Vegan'({ box, shape, ball, height }) {
    for (const x of [-4.2, -0.95]) {
      const column = [
        [0, 0.2, 0x1f8f8c],
        [0.35, 0.27, 0x2a6fa8],
        [1.15, 0.17, 0xd8c7a0],
        [2.75, 0.16, 0xd8c7a0],
        [3.05, 0.18, 0xb8432f],
        [3.3, 0.17, 0x1f8f8c],
        [3.62, 0.27, 0x2b9c8f],
      ]
      for (let i = 1; i < column.length; i++) {
        const [y0, r0, color] = column[i - 1],
          [y1, r1] = column[i]
        shape(new T.CylinderGeometry(r1, r0, y1 - y0, 12), color, x, (y0 + y1) / 2, 0.3)
      }
      for (let i = 0; i < 4; i++)
        shape(
          new T.TorusGeometry(0.175, 0.02, 5, 14).rotateX(Math.PI / 2),
          i % 2 ? 0x1f8f8c : 0xb8432f,
          x,
          1.35 + i * 0.36,
          0.3,
        )
    }
    box(0, height + 0.06, 0.12, 9.1, 0.16, 0.62, 0xc59a45)
    box(0, height + 0.36, 0, 8.9, 0.46, 0.4, 0x7d6130)
    box(0, height + 0.64, 0.04, 9.1, 0.1, 0.5, 0x1b2348)
    const skull = 0xb08a4a,
      hair = 0x15161c
    const x = -2.4,
      y = height + 1.35
    ball(skull, x, y, 0.2, 0.62, 0.78, 0.6)
    ball(skull, x, y - 0.5, 0.36, 0.44, 0.36, 0.44)
    ball(hair, x, y + 0.2, -0.1, 0.78, 0.82, 0.66)
    for (const side of [-1, 1]) {
      ball(hair, x + side * 0.6, y - 0.18, 0.02, 0.26, 0.8, 0.4)
      ball(0x1a1410, x + side * 0.22, y + 0.02, 0.68, 0.16, 0.12, 0.1)
      ball(0x6fd0ff, x + side * 0.22, y + 0.02, 0.76, 0.06, 0.06, 0.04)
      box(x + side * 0.23, y + 0.18, 0.74, 0.34, 0.1, 0.12, 0x7d5f30).rotation.z = side * 0.35
    }
    ball(0x3a2a18, x, y - 0.2, 0.78, 0.07, 0.11, 0.05)
    box(x, y - 0.47, 0.72, 0.56, 0.2, 0.12, 0x2a1712)
    for (let i = 0; i < 8; i++)
      for (const row of [0, 1])
        box(x - 0.245 + i * 0.07, y - 0.42 - row * 0.1, 0.79, 0.055, 0.09, 0.03, 0xeadfb8)
    for (let i = 0; i < 4; i++) {
      ball(skull, -0.6 + i * 0.2, height + 0.78, 0.2, 0.1, 0.13, 0.24)
      ball(skull, -0.6 + i * 0.2, height + 0.56, 0.36, 0.09, 0.22, 0.1)
      ball(0x1b3c7a, -0.6 + i * 0.2, height + 0.4, 0.45, 0.07, 0.07, 0.04)
    }
    for (const px of [-3.45, -1.65]) {
      shape(new T.CylinderGeometry(0.19, 0.14, 0.42, 12), 0x17181c, px, 0.21, 0.5)
      box(px, 0.75, 0.5, 0.03, 0.75, 0.03, 0x6b4a32)
      ball(0x4d7d3c, px, 1.16, 0.5, 0.26, 0.28, 0.26)
      for (let i = 0; i < 4; i++)
        ball(
          0xf09a2c,
          px + Math.sin(i * 1.7) * 0.2,
          1.12 + i * 0.06,
          0.5 + Math.cos(i * 1.7) * 0.2,
          0.04,
          0.04,
          0.04,
        )
    }
  },
  'Vegan Bunker'({ box, shape, ball, plane, height }) {
    box(0, height - 0.06, 0.08, 9, 0.2, 0.32, 0xf2f0ea)
    box(0, height - 1.06, 0.06, 8.9, 0.14, 0.22, 0xf2f0ea)
    const awning = painted(2, 1.05, bubble)
    for (const x of [-2.7, 2.95]) {
      const cloth = plane(awning, 2, 1.12, x, 2.28, 0.52)
      cloth.rotation.x = -1
      cloth.material.side = T.DoubleSide
      for (const side of [-1, 1]) box(x + side * 0.98, 2.02, 0.5, 0.025, 0.025, 1, 0xd9d6cc)
      box(x, 1.93, 1, 2.02, 0.16, 0.02, 0xfbfaf6)
    }
    const banner = plane(
      painted(0.8, 1.9, (c, w, h) => {
        c.fillStyle = '#2b8f93'
        c.fillRect(0, 0, w, h)
        text(c, 'Bunker', w / 2, 0.25, 0.2, '#ffffff', 'bold 1px Georgia')
        ;['OTRA', 'GASTRONOMÍA', 'ES POSIBLE', '', 'COMIDA Y', 'PASTELERÍA', 'VEGANA'].forEach((line, i) =>
          text(c, line, w / 2, 0.6 + i * 0.16, 0.1, '#eafaf6', 'bold 1px Arial', 0.7),
        )
      }),
      0.8,
      1.9,
      1.35,
      1.05,
      0.5,
    )
    banner.rotation.x = -0.1
    board(box, plane, -0.35, 0.95, ['Menú', 'Hamburguesa', 'Completos', 'Helados'])
    box(-3.7, 0.42, 0.55, 1.3, 0.06, 0.36, 0x7a4a2c)
    for (const side of [-1, 1]) box(-3.7 + side * 0.55, 0.2, 0.55, 0.07, 0.4, 0.3, 0x5d3822)
    shape(new T.CylinderGeometry(0.04, 0.06, 1.5, 7), 0x5d4433, 4.05, 0.75, 0.75)
    ball(0x47683a, 4.05, 1.8, 0.75, 0.55, 0.62, 0.55)
    ball(0x557a45, 4.2, 2.1, 0.85, 0.36, 0.36, 0.36)
    for (let i = 0; i < 13; i++) {
      const flag = box(
        -4.2 + i * 0.7,
        height - 1.3 - 0.13 * Math.sin((i / 12) * Math.PI * 3) ** 2,
        0.24,
        0.2,
        0.2,
        0.01,
        [0xe4586a, 0xf4c542, 0x3c9dc2, 0xf08d3c][i % 4],
      )
      flag.rotation.z = Math.PI / 4
    }
  },
  Catapilcana({ box, shape, ball, plane, height, lit }) {
    const sign = painted(5.4, 1.1, catapilcanaSign)
    box(-0.1, 3.42, 0.2, 5.6, 1.2, 0.36, 0x8d9690)
    lit.push(plane(sign, 5.4, 1.1, -0.1, 3.42, 0.39))
    box(0, height + 0.12, 0.55, 9, 0.24, 1.6, 0xcbbfa8)
    for (let i = 0; i < 7; i++)
      box(0, height - 0.015, 0.06 + i * 0.2, 8.8, 0.02, 0.09, i % 2 ? 0xd8cfbb : 0x4b463e)
    box(0, height + 0.9, -0.1, 8.8, 1.4, 0.3, 0xc6baa2)
    plane(painted(1.5, 0.55, chalkboard(['3 AMBIENTES', 'diferentes'])), 1.5, 0.55, 0.05, 2.62, 0.14)
    for (const [x, y, lines] of [
      [1.45, 1.9, ['Bienvenid@s', '037']],
      [1.45, 1.2, ['Completos', 'Pizzas', 'Vegan']],
      [-1.65, 1.75, ['Sándwich', 'seitán', 'not queso', 'tofu']],
    ])
      plane(painted(0.62, 0.62, chalkboard(lines)), 0.62, 0.62, x, y, 0.13)
    board(box, plane, 1.75, 0.95, ['¡MENÚ!', '$6.900', 'Pizza', 'Fideos', '$5.900'])
    shape(new T.CylinderGeometry(0.27, 0.27, 0.16, 14), 0x6b3f20, -0.45, 0.12, 0.45)
    shape(new T.CylinderGeometry(0.32, 0.28, 0.62, 14), 0x8d5a30, -0.45, 0.45, 0.45)
    for (const y of [0.2, 0.48, 0.74])
      shape(new T.TorusGeometry(0.31, 0.02, 5, 18).rotateX(Math.PI / 2), 0x33363a, -0.45, y, 0.45)
    ball(0xf4f2ea, -0.45, 0.93, 0.45, 0.16, 0.13, 0.2)
    for (const side of [-1, 1]) ball(0xf4f2ea, -0.45 + side * 0.05, 1.1, 0.34, 0.03, 0.12, 0.03)
    for (const x of [-4, -1.55, 2.6, 4]) {
      shape(new T.CylinderGeometry(0.17, 0.12, 0.3, 10), x > 0 ? 0xa65f43 : 0x2b2d31, x, 0.15, 0.6)
      for (let i = 0; i < 7; i++) {
        const leaf = box(
          x + Math.sin(i * 0.9) * 0.14,
          0.62,
          0.6 + Math.cos(i * 0.9) * 0.14,
          0.05,
          0.7,
          0.015,
          i % 2 ? 0x4f8a4a : 0x6aa45a,
        )
        leaf.rotation.set(Math.cos(i * 0.9) * 0.4, i * 0.9, -Math.sin(i * 0.9) * 0.4)
      }
    }
  },
  Kambo({ box, shape, ball, height, lit }) {
    box(0, 0.06, 1.2, 8.8, 0.12, 2.2, 0x8b5c36)
    for (let i = 0; i < 14; i++) box(0, 0.124, 0.18 + i * 0.16, 8.8, 0.008, 0.012, 0x5d3b22)
    for (const x of [-4.3, 4.3]) {
      box(x, 1.28, 2.2, 0.12, 2.56, 0.12, 0x23262a)
      box(x, 0.75, 1.2, 0.05, 1.2, 2, 0x3f7a3e)
    }
    box(0, 2.56, 2.2, 8.7, 0.12, 0.12, 0x23262a)
    for (const side of [-1, 1]) {
      box(side * 2.95, 0.32, 2.2, 2.6, 0.4, 0.34, 0x1d1f22)
      for (let i = 0; i < 9; i++)
        ball(i % 2 ? 0x4f8a3f : 0x3f7436, side * 2.95 - 1.16 + i * 0.29, 0.68, 2.2, 0.22, 0.26, 0.2)
      box(side * 2.6, 0.82, 1.15, 0.82, 0.06, 0.72, 0xc08a52)
      box(side * 2.6, 0.45, 1.15, 0.07, 0.72, 0.07, 0x1d1f22)
      for (const end of [-1, 1]) {
        box(side * 2.6 + end * 0.72, 0.55, 1.15, 0.36, 0.05, 0.36, 0x1d1f22)
        box(side * 2.6 + end * 0.9, 0.8, 1.15, 0.04, 0.46, 0.36, 0x1d1f22)
      }
      shape(new T.CylinderGeometry(0.05, 0.05, 0.16, 8), 0xb22a25, side * 2.45, 0.92, 1.1)
    }
    for (const row of [0.35, 1.3])
      for (let i = 0; i < 17; i++) {
        const bulb = ball(
          0xffdb92,
          -4.2 + i * 0.525,
          2.5 - 0.22 * Math.abs(Math.sin((i / 16) * Math.PI * 3)),
          row + 0.5,
          0.045,
          0.055,
          0.045,
        )
        lit.push(bulb)
      }
    box(0, height + 0.05, 0.1, 9, 0.14, 0.4, 0x1d1f22)
  },
}

function board(box, plane, x, z, lines) {
  const map = painted(0.75, 1.15, chalkboard(lines))
  const front = plane(map, 0.75, 1.15, x, 0.6, z)
  front.rotation.x = -0.16
  box(x, 0.58, z - 0.16, 0.74, 1.12, 0.03, 0x5d4128).rotation.x = 0.16
}

function facade(stop) {
  const { shop, door, facade, outward } = stop
  const look = looks[shop.name]
  const height = 4.05
  const group = new T.Group()
  group.position.set(facade.x, elevation(facade.x, facade.z) + pavement, facade.z)
  const yaw = Math.atan2(-outward.dx, outward.dz)
  group.rotation.set(slope(door, yaw), -yaw, slope(door, yaw + Math.PI / 2), 'YXZ')
  const cube = new T.BoxGeometry(),
    round = new T.SphereGeometry(1, 14, 10)
  const materials = new Map()
  const paint = (color) => {
    if (!materials.has(color)) materials.set(color, new T.MeshLambertMaterial({ color }))
    return materials.get(color)
  }
  const add = (geometry, material, x, y, z) => {
    const mesh = new T.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }
  const box = (x, y, z, w, h, d, color) => {
    const mesh = add(cube, paint(color), x, y, z)
    mesh.scale.set(w, h, d)
    return mesh
  }
  const ball = (color, x, y, z, w, h, d) => {
    const mesh = add(round, paint(color), x, y, z)
    mesh.scale.set(w, h, d)
    return mesh
  }
  const shape = (geometry, color, x, y, z) => add(geometry, paint(color), x, y, z)
  const plane = (map, w, h, x, y, z) =>
    add(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({ map, emissiveMap: map, emissive: 0 }), x, y, z)
  box(0, height / 2, -3.57, width, height, 7, look.side)
  box(0, height + 0.05, -3.57, width, 0.1, 7, look.roof)
  const lit = []
  const wall = plane(painted(width, height, look.wall), width, height, 0, height / 2, 0)
  details[shop.name]({ box, shape, ball, plane, height, lit })
  const depth =
    distance(stop, door) - (stop.side === 1 ? stop.s.laneWidth / 2 : stop.s.width * 2 - stop.s.laneWidth / 2)
  box(0, -0.053, depth / 2, 8.7, 0.061, depth, 0xdacdbc)
  const bulbs = lit.map((mesh) => {
    if (!mesh.material.emissiveMap)
      mesh.material = new T.MeshLambertMaterial({ color: mesh.material.color, emissive: mesh.material.color })
    return mesh.material
  })
  return {
    group,
    glow(dark) {
      wall.material.emissive.setScalar(dark * 0.34)
      for (const material of bulbs)
        material.emissiveMap
          ? material.emissive.setScalar(0.25 + dark * 0.75)
          : (material.emissiveIntensity = 0.3 + dark)
    },
  }
}

export function storefronts(scene, network) {
  const shops = restaurants.filter(({ tenant }) => !tenant).map((shop) => restaurantStop(network, shop))
  for (const stop of shops) {
    Object.assign(stop, facade(stop))
    scene.add(stop.group)
  }
  return {
    update(car, dark = 0) {
      for (const stop of shops) {
        stop.group.visible = distance(stop.door, car) < 205
        if (stop.group.visible) stop.glow(dark)
      }
    },
  }
}
