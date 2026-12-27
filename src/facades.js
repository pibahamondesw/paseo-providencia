import * as T from 'three'
import { randomSource } from './drive.js'

export const facadeStyles = ['plaster', 'brick', 'ribbon', 'balcony', 'concrete', 'classic', 'blind', 'glass', 'street', 'tiles', 'casona', 'schoolhouse', 'clinical', 'ashlar', 'brickwork']
export const storeysPerLayer = 32

const palettes = {
  plaster: [0xdcd3c2, 0xe6e0d4, 0xcbb894, 0xc9c5bc, 0xd9bfa0, 0xb9c0b8],
  brick: [0x9c5a43, 0x8a4a38, 0xa96a4c, 0xb07b5a, 0x7b4334],
  ribbon: [0xd8d3c8, 0xc2bdb2, 0xe3ded2, 0xb8a98f],
  balcony: [0xe3ddd0, 0xd3c6b0, 0xcfcbc3, 0xb98f70, 0xdcd8cf],
  concrete: [0xa9a69e, 0xb7b2a7, 0x98968f],
  classic: [0xe2d3b3, 0xd9b98d, 0xc98f6d, 0xe7e1d3, 0xb7c0b4, 0xd3a5a0, 0xa8b7c4],
  glass: [0x9fb4c0, 0x8c9da6, 0xb3bfc4],
}
const byHeight = {
  low: ['classic', 'classic', 'plaster', 'plaster', 'brick', 'plaster'],
  middle: ['balcony', 'brick', 'plaster', 'ribbon', 'balcony', 'concrete', 'brick'],
  tall: ['balcony', 'balcony', 'ribbon', 'concrete', 'plaster', 'glass', 'glass', 'brick'],
}

export function facadeFor(floors, random) {
  const options = byHeight[floors <= 3 ? 'low' : floors <= 7 ? 'middle' : 'tall']
  const style = options[Math.floor(random() * options.length)]
  const palette = palettes[style]
  return { style, tone: palette[Math.floor(random() * palette.length)] }
}

export const layerOf = (style) => facadeStyles.indexOf(style)
export const blankOf = (style) => ({ brick: 'brick', concrete: 'boards', ribbon: 'stone', balcony: 'stone', glass: 'granite', ashlar: 'stone' })[style] ?? 'plaster'

const curtains = ['#d9d2c3', '#c4b8a6', '#b9c0c2', '#e6e2d8', '#a99f8f']

function interior(c, x, y, w, h, random, furnished) {
  const room = c.createLinearGradient(0, y, 0, y + h)
  room.addColorStop(0, '#0f1418')
  room.addColorStop(1, ['#26323a', '#323c40', '#1f2a33', '#3a3f3e'][Math.floor(random() * 4)])
  c.fillStyle = room
  c.fillRect(x, y, w, h)
  const kind = random()
  c.fillStyle = curtains[Math.floor(random() * curtains.length)]
  if (kind < 0.32 * furnished) {
    const drop = h * (0.2 + random() * 0.7)
    c.fillRect(x, y, w, drop)
    c.fillStyle = '#00000030'
    for (let line = y + 3; line < y + drop; line += 3) c.fillRect(x, line, w, 0.8)
  } else if (kind < 0.75 * furnished) {
    const reach = w * (0.14 + random() * 0.24)
    for (const from of [x, x + w - reach]) {
      c.fillRect(from, y, reach, h)
      c.save()
      c.fillStyle = '#0000002a'
      for (let fold = from + 1.5; fold < from + reach; fold += 4) c.fillRect(fold, y, 1.6, h)
      c.restore()
    }
  }
}

function opening({ c, mask, random }, x, y, w, h, { frame = '#cfccc4', panes = 2, furnished = 1, depth = 7, transom = 0 } = {}) {
  interior(c, x, y, w, h, random, furnished)
  mask.fillStyle = '#fff'
  mask.fillRect(x, y, w, h)
  const recess = c.createLinearGradient(0, y, 0, y + depth * 2)
  recess.addColorStop(0, '#000000c8')
  recess.addColorStop(1, '#00000000')
  c.fillStyle = recess
  c.fillRect(x, y, w, depth * 2)
  c.fillStyle = '#00000066'
  c.fillRect(x, y, depth * 0.45, h)
  const bar = (u, v, wide, high) => {
    c.fillStyle = frame
    c.fillRect(u, v, wide, high)
    c.fillStyle = '#00000038'
    c.fillRect(u + wide - 0.6, v, 0.6, high)
    mask.fillStyle = '#000'
    mask.fillRect(u, v, wide, high)
  }
  bar(x, y, w, 1.6)
  bar(x, y + h - 2.2, w, 2.2)
  for (let i = 0; i <= panes; i++) bar(x + ((w - 1.8) * i) / panes, y, 1.8, h)
  if (transom) bar(x, y + h * transom, w, 1.6)
}

function sill({ c }, x, y, w) {
  c.fillStyle = '#f7f3ea'
  c.fillRect(x - 3, y, w + 6, 3.5)
  c.fillStyle = '#00000048'
  c.fillRect(x - 3, y + 3.5, w + 6, 3)
  const streak = c.createLinearGradient(0, y + 6, 0, y + 22)
  streak.addColorStop(0, '#4a403428')
  streak.addColorStop(1, '#4a403400')
  c.fillStyle = streak
  for (const at of [x - 2, x + w - 4]) c.fillRect(at, y + 6, 6, 16)
}

function slabLine({ c }, x, y, tone = '#00000030') {
  c.fillStyle = tone
  c.fillRect(x, y, 128, 1.6)
}

const painters = {
  plaster(s, x, y) {
    slabLine(s, x, y, '#00000018')
    opening(s, x + 21, y + 28, 86, 72, { panes: 2 })
    sill(s, x + 21, y + 100, 86)
  },
  brick(s, x, y) {
    const { c } = s
    courses(s, x, y)
    c.fillStyle = '#cfc8bd'
    c.fillRect(x, y, 128, 7)
    c.fillStyle = '#0000003c'
    c.fillRect(x, y + 7, 128, 2.5)
    opening(s, x + 24, y + 30, 80, 68, { frame: '#eeeae0', panes: 2, transom: 0.28 })
    sill(s, x + 24, y + 98, 80)
  },
  ribbon(s, x, y) {
    const { c } = s
    c.fillStyle = '#e9e4da'
    c.fillRect(x, y, 128, 128)
    slabLine(s, x, y + 100, '#00000055')
    c.fillStyle = '#00000014'
    for (let i = 0; i < 4; i++) c.fillRect(x + i * 32, y + 100, 1, 28)
    opening(s, x, y + 30, 128, 70, { frame: '#9ea3a4', panes: 4, transom: 0.72, depth: 9 })
  },
  balcony(s, x, y) {
    const { c, mask } = s
    c.fillStyle = '#d6d0c6'
    c.fillRect(x, y, 128, 9)
    c.fillStyle = '#00000050'
    c.fillRect(x, y + 9, 128, 5)
    opening(s, x + 16, y + 22, 96, 102, { frame: '#b9bcba', panes: 3, depth: 10 })
    for (const layer of [c, mask]) {
      layer.fillStyle = layer === c ? '#5d6265' : '#000'
      layer.fillRect(x, y + 84, 128, 2.4)
      for (let i = 0; i < 128; i += 5) layer.fillRect(x + i, y + 84, 1.1, 40)
    }
    c.fillStyle = '#c7c0b4'
    c.fillRect(x, y + 123, 128, 5)
    mask.fillStyle = '#000'
    mask.fillRect(x, y + 123, 128, 5)
  },
  concrete(s, x, y) {
    const { c, random } = s
    for (let i = 0; i < 16; i++) {
      const shade = Math.floor(214 + random() * 28)
      c.fillStyle = `rgb(${shade},${shade},${shade - 3})`
      c.fillRect(x, y + i * 8, 128, 7.4)
    }
    c.fillStyle = '#00000070'
    c.fillRect(x + 12, y + 20, 104, 92)
    c.fillStyle = '#c9c6bf'
    c.fillRect(x + 12, y + 104, 104, 8)
    opening(s, x + 18, y + 28, 92, 76, { frame: '#4b4f50', panes: 3, depth: 11 })
  },
  classic(s, x, y) {
    const { c } = s
    c.fillStyle = '#fffdf6'
    c.fillRect(x, y, 128, 8)
    c.fillStyle = '#00000048'
    c.fillRect(x, y + 8, 128, 3)
    for (const from of [x + 14, x + 78]) {
      c.fillStyle = '#fffaf0'
      c.fillRect(from - 5, y + 26, 46, 84)
      c.fillRect(from - 8, y + 21, 52, 6)
      c.fillStyle = '#00000040'
      c.fillRect(from - 8, y + 27, 52, 2)
      opening(s, from, y + 32, 36, 74, { frame: '#efe9dc', panes: 2, transom: 0.3, depth: 6 })
      sill(s, from, y + 106, 36)
    }
  },
  casona(s, x, y) {
    const { c } = s
    c.fillStyle = '#4a4a4c'
    c.fillRect(x + 35, y + 22, 58, 86)
    c.fillStyle = '#00000050'
    c.fillRect(x + 35, y + 108, 58, 3)
    opening(s, x + 41, y + 28, 46, 74, { frame: '#e9e3d6', panes: 2, transom: 0.3, depth: 9 })
  },
  schoolhouse(s, x, y) {
    const { c } = s
    c.fillStyle = '#00000022'
    c.fillRect(x, y + 118, 128, 3)
    c.fillStyle = '#ffffff'
    c.fillRect(x + 6, y + 24, 116, 84)
    for (const from of [x + 9, x + 48, x + 87]) opening(s, from, y + 28, 32, 74, { frame: '#5c6b66', panes: 2, transom: 0.34, depth: 6, furnished: 0.4 })
    c.fillStyle = '#5c6b66'
    for (const from of [x + 9, x + 48, x + 87]) c.fillRect(from, y + 77, 32, 1.4)
    sill(s, x + 6, y + 104, 116)
  },
  clinical(s, x, y) {
    const { c, mask } = s
    c.fillStyle = '#f7f9f9'
    c.fillRect(x, y, 128, 128)
    c.fillStyle = '#00000026'
    for (const at of [0, 42.6, 85.3]) c.fillRect(x + at, y, 0.9, 128)
    c.fillRect(x, y + 20, 128, 1)
    opening(s, x, y + 34, 128, 60, { frame: '#dfe6e8', panes: 3, depth: 5, furnished: 0.55 })
    c.fillStyle = '#3f8f9a'
    c.fillRect(x, y + 94, 128, 9)
    mask.fillStyle = '#404040'
    mask.fillRect(x, y + 94, 128, 9)
  },
  ashlar(s, x, y) {
    const { c, mask, random } = s
    for (let row = 0; row < 8; row++)
      for (let i = -1; i < 3; i++) {
        const shade = Math.floor(214 + random() * 28)
        c.fillStyle = `rgb(${shade},${shade - 4},${shade - 12})`
        const left = Math.max(x, x + i * 64 + (row % 2) * 32),
          right = Math.min(x + 128, x + (i + 1) * 64 + (row % 2) * 32)
        if (right > left) c.fillRect(left, y + row * 16, right - left - 0.8, 15.2)
      }
    c.fillStyle = '#e9e1d0'
    c.fillRect(x + 26, y + 26, 76, 84)
    opening(s, x + 32, y + 34, 64, 68, { frame: '#24262a', panes: 4, transom: 0.5, depth: 12, furnished: 0.2 })
    for (const layer of [c, mask]) {
      layer.fillStyle = layer === c ? '#24262a' : '#000'
      for (let i = 1; i < 8; i++) layer.fillRect(x + 32 + i * 8, y + 34, 1.4, 68)
      for (let i = 1; i < 5; i++) layer.fillRect(x + 32, y + 34 + i * 13.6, 64, 1.4)
    }
  },
  blind(s, x, y) {
    const { c, random } = s
    slabLine(s, x, y, '#00000022')
    if (random() < 0.42) {
      opening(s, x + 44, y + 40, 38, 40, { panes: 1, furnished: 0.5 })
      sill(s, x + 44, y + 80, 38)
    }
    for (let i = 0; i < 3; i++) {
      const at = x + random() * 120,
        long = 30 + random() * 90
      const streak = c.createLinearGradient(0, y, 0, y + long)
      streak.addColorStop(0, '#4b433826')
      streak.addColorStop(1, '#4b433800')
      c.fillStyle = streak
      c.fillRect(at, y, 3 + random() * 8, long)
    }
  },
  glass(s, x, y) {
    const { c, mask } = s
    opening(s, x + 2, y + 19, 124, 106, { frame: '#66747c', panes: 2, furnished: 0.35, depth: 5, transom: 0.78 })
    c.fillStyle = '#56646d'
    c.fillRect(x, y, 128, 19)
    mask.fillStyle = '#000'
    mask.fillRect(x, y, 128, 19)
    c.fillStyle = '#a9b3b8'
    c.fillRect(x, y, 128, 1.6)
    c.fillRect(x, y + 17.4, 128, 1.6)
  },
}

const streetCells = {
  plaster({ c }, x, y) {
    c.fillStyle = '#00000010'
    c.fillRect(x, y, 128, 1.6)
  },
  brick(s, x, y) {
    courses(s, x, y)
  },
  boards({ c, random }, x, y) {
    for (let i = 0; i < 16; i++) {
      const shade = Math.floor(214 + random() * 28)
      c.fillStyle = `rgb(${shade},${shade},${shade - 3})`
      c.fillRect(x, y + i * 8, 128, 7.4)
    }
  },
  stone({ c, random }, x, y) {
    c.fillStyle = '#a9a59c'
    c.fillRect(x, y, 128, 128)
    for (let j = 0; j < 6; j++)
      for (let i = 0; i < 4; i++) {
        const shade = Math.floor(205 + random() * 34)
        c.fillStyle = `rgb(${shade},${shade - 3},${shade - 9})`
        c.fillRect(x + i * 32 + 0.5, y + j * 21.34 + 0.5, 31, 20.3)
      }
  },
  wooden({ c }, x, y) {
    leaf(c, x, y)
    for (const side of [0, 1]) for (const [top, high] of [[8, 34], [48, 34], [88, 32]]) relief(c, x + 7 + side * 62, y + top, 52, high)
    c.fillStyle = '#00000090'
    c.fillRect(x + 63, y, 2, 128)
    c.fillStyle = '#d9b566'
    for (const side of [-1, 1]) c.fillRect(x + 64 + side * 7 - 2, y + 66, 4, 7)
  },
  panel(s, x, y) {
    const { c } = s
    leaf(c, x, y)
    c.fillStyle = '#0000001c'
    for (let i = 1; i < 8; i++) c.fillRect(x, y + i * 16, 128, 1.4)
    pane(s, x + 88, y + 10, 22, 104)
    c.fillStyle = '#c9ccce'
    c.fillRect(x + 12, y + 50, 6, 34)
  },
  lobby(s, x, y) {
    const { c } = s
    leaf(c, x, y, '#5a5f63')
    for (const [from, wide] of [[3, 33], [40, 48], [92, 33]]) pane(s, x + from, y + 3, wide, 121)
    c.fillStyle = '#d5d8da'
    c.fillRect(x + 82, y + 46, 2.2, 38)
  },
  grille(s, x, y) {
    const { c, mask } = s
    leaf(c, x, y, '#50565a')
    pane(s, x + 8, y + 7, 112, 114)
    for (let i = 0; i < 9; i++)
      for (const layer of [c, mask]) {
        layer.fillStyle = layer === c ? '#33383b' : '#000'
        layer.fillRect(x + 10 + i * 13, y + 6, 3, 116)
        if (i < 2) layer.fillRect(x + 6, y + 40 + i * 40, 116, 3)
      }
  },
  garage({ c }, x, y) {
    leaf(c, x, y)
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) relief(c, x + 4 + i * 31, y + 4 + j * 31, 27, 24)
  },
  planks({ c, random }, x, y) {
    leaf(c, x, y)
    for (let i = 0; i < 14; i++) {
      c.fillStyle = `rgba(0,0,0,${random() * 0.16})`
      c.fillRect(x + i * 9.15, y, 8.6, 128)
      c.fillStyle = '#00000050'
      c.fillRect(x + i * 9.15 + 8.6, y, 0.6, 128)
    }
  },
  shutter({ c }, x, y) {
    slats(c, x, y)
  },
  tagged({ c, random }, x, y) {
    slats(c, x, y)
    c.save()
    c.beginPath()
    c.rect(x, y, 128, 128)
    c.clip()
    c.lineWidth = 3.4
    c.lineCap = 'round'
    for (const color of ['#33517a', '#7a3550']) {
      c.strokeStyle = color + 'b0'
      c.beginPath()
      let u = x + 14 + random() * 30
      const base = y + 66 + random() * 26
      c.moveTo(u, base)
      for (let i = 0; i < 6; i++) {
        const next = u + 9 + random() * 9
        c.bezierCurveTo(u + 2, base - 32 * random(), next, base + 26 * random(), next, base - 8 + 16 * random())
        u = next
      }
      c.stroke()
    }
    c.restore()
  },
  barred(s, x, y) {
    const { c, mask } = s
    opening(s, x + 20, y + 30, 88, 66, { frame: '#e6e1d6', panes: 2 })
    sill(s, x + 20, y + 96, 88)
    for (const layer of [c, mask]) {
      layer.fillStyle = layer === c ? '#24282a' : '#000'
      for (let i = 0; i < 9; i++) layer.fillRect(x + 20 + i * 10.8, y + 28, 1.3, 71)
      for (const row of [38, 63, 88]) layer.fillRect(x + 18, y + row, 92, 1.3)
    }
  },
  french(s, x, y) {
    const { c } = s
    c.fillStyle = '#fffaf0'
    c.fillRect(x + 30, y + 14, 68, 108)
    c.fillStyle = '#00000040'
    c.fillRect(x + 26, y + 14, 76, 2.4)
    opening(s, x + 37, y + 22, 54, 96, { frame: '#efe9dc', panes: 2, transom: 0.24, depth: 7 })
  },
  granite({ c, random }, x, y) {
    c.fillStyle = '#e4e2de'
    c.fillRect(x, y, 128, 128)
    for (let i = 0; i < 700; i++) {
      c.fillStyle = random() < 0.5 ? '#00000022' : '#ffffff30'
      c.fillRect(x + random() * 127, y + random() * 127, 1.2, 1.2)
    }
    c.fillStyle = '#00000050'
    c.fillRect(x + 63.6, y, 0.8, 128)
    c.fillRect(x, y + 63.6, 128, 0.8)
  },
  transom(s, x, y) {
    leaf(s.c, x, y)
    pane(s, x + 5, y + 14, 56, 100)
    pane(s, x + 67, y + 14, 56, 100)
  },
}
const streetNames = Object.keys(streetCells)

function leaf(c, x, y, tone = '#f0ece4') {
  c.fillStyle = tone
  c.fillRect(x, y, 128, 128)
}

function relief(c, x, y, w, h) {
  c.fillStyle = '#00000055'
  c.fillRect(x, y, w, h)
  c.fillStyle = '#ffffff70'
  c.fillRect(x + 1.6, y + 2, w - 1.6, h - 2)
  c.fillStyle = '#e4dfd6'
  c.fillRect(x + 3.4, y + 4, w - 6.6, h - 7.4)
}

function pane({ c, mask, random }, x, y, w, h) {
  interior(c, x, y, w, h, random, 0)
  mask.fillStyle = '#fff'
  mask.fillRect(x, y, w, h)
}

function slats(c, x, y) {
  leaf(c, x, y, '#dcdedd')
  for (let i = 0; i < 26; i++) {
    c.fillStyle = '#00000042'
    c.fillRect(x, y + i * 4.93, 128, 1)
    c.fillStyle = '#ffffff50'
    c.fillRect(x, y + i * 4.93 + 1, 128, 1.1)
  }
  c.fillStyle = '#6c6f71'
  c.fillRect(x, y + 122, 128, 6)
}

function courses({ c, random }, x, y) {
  for (let row = 0; row < 40; row++)
    for (let i = -1; i < 13; i++) {
      const shade = Math.floor(196 + random() * 59)
      c.fillStyle = `rgb(${shade},${shade - 6},${shade - 12})`
      const left = Math.max(x, x + i * 10 + (row % 2) * 5),
        right = Math.min(x + 128, x + i * 10 + (row % 2) * 5 + 9.2)
      if (right > left) c.fillRect(left, y + row * 3.2, right - left, 2.5)
    }
}

function roofTiles({ c, random }, x, y) {
  leaf(c, x, y, '#8f8780')
  for (let row = 0; row < 8; row++)
    for (let i = 0; i < 12; i++) {
      const left = x + i * 10.667,
        top = y + row * 16
      const shade = Math.floor(188 + random() * 62)
      const curve = c.createLinearGradient(left, 0, left + 10.667, 0)
      curve.addColorStop(0, '#5a544f')
      curve.addColorStop(0.35, `rgb(${shade + 5},${shade},${shade - 6})`)
      curve.addColorStop(1, '#6a625c')
      c.fillStyle = curve
      c.fillRect(left, top, 10.7, 14.6)
    }
}

export function pickCell(batch, name, shift = 0) {
  const at = streetNames.indexOf(name)
  const left = (at % 4) / 4 + shift + 0.002,
    top = 1 - Math.floor(at / 4) / 4 - 0.002 + storeysPerLayer * layerOf('street')
  const right = left + 0.246,
    bottom = top - 0.246
  batch.uv.splice(-8, 8, left, bottom, right, bottom, right, top, left, top)
}

function paintLayer(style, size) {
  const [face, glazing] = ['face', 'glazing'].map(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const c = canvas.getContext('2d', { willReadFrequently: true })
    c.scale(size / 512, size / 512)
    return c
  })
  face.fillStyle = '#f1ede4'
  face.fillRect(0, 0, 512, 512)
  glazing.fillStyle = '#000'
  glazing.fillRect(0, 0, 512, 512)
  const sheet = { c: face, mask: glazing, random: randomSource(845 + layerOf(style) * 97) }
  const paintCell = { street: (i, j) => streetCells[streetNames[i + j * 4]], brickwork: () => streetCells.brick, tiles: () => roofTiles }[style] ?? (() => painters[style])
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) paintCell(i, j)?.(sheet, i * 128, j * 128)
  return [face, glazing].map((c) => new Uint32Array(c.getImageData(0, 0, size, size).data.buffer))
}

export function facadeTexture(size = 1024) {
  const area = size * size
  const pixels = new Uint32Array(area * facadeStyles.length)
  facadeStyles.forEach((style, layer) => {
    const [face, glazing] = paintLayer(style, size)
    for (let j = 0; j < size; j++) {
      const from = j * size,
        to = layer * area + (size - 1 - j) * size
      for (let i = 0; i < size; i++) pixels[to + i] = (face[from + i] & 0xffffff) | ((glazing[from + i] & 255) << 24)
    }
  })
  const map = new T.DataArrayTexture(new Uint8Array(pixels.buffer), size, size, facadeStyles.length)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.anisotropy = 8
  map.needsUpdate = true
  return map
}

export const windowLighting = `
  vec3 windowHash(vec2 room){
    vec3 h=fract(room.xyx*vec3(.1031,.1030,.0973));
    h+=dot(h,h.yxz+33.33);
    return fract((h.xxy+h.yzz)*h.zyx);
  }
  vec3 roomLight(vec2 storey,vec4 facade){
    vec3 room=windowHash(floor(storey));
    vec2 footprint=fwidth(storey);
    float detail=1.-smoothstep(.18,.8,max(footprint.x,footprint.y));
    float power=mix(.095,step(.65,room.x)*(.25+.34*room.y),detail);
    vec3 lamp=mix(vec3(1.,.69,.35),vec3(.63,.8,1.),step(.79,room.z)*detail);
    float height=mix(.72,.44+.56*fract(storey.y),detail);
    return lamp*power*height*(.47+facade.rgb)*facade.a;
  }
`
