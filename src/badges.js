import { applique, decalFinish, sheetTexture } from './applique.js'
import { bodyShape } from './coachwork.js'

const cell = { width: 128, height: 128, columns: 8 }
const chrome = '#d5dade',
  dark = '#15171a'

const ring = (c, rx, ry, width = 9) => {
  c.lineWidth = width
  c.beginPath()
  c.ellipse(64, 64, rx, ry, 0, 0, Math.PI * 2)
  c.stroke()
}
const polygon = (c, points) => {
  c.beginPath()
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
  c.closePath()
}
const word = (text, size) => (c) => {
  c.font = `900 ${size}px "Helvetica Neue", Arial, sans-serif`
  c.fillText(text, 64, 68, 122)
}
const rhombus = (c, x, y, w, h) => {
  polygon(c, [[x, y - h], [x + w, y], [x, y + h], [x - w, y]])
  c.fill()
}

export const emblems = {
  Suzuki(c) {
    polygon(c, [[64, 14], [112, 46], [84, 62], [112, 80], [64, 114], [16, 82], [44, 66], [16, 48]])
    c.fill()
  },
  Hyundai(c) {
    ring(c, 54, 34)
    c.save()
    c.transform(1, 0, -0.25, 1, 16, 0)
    c.font = '900 58px Georgia, serif'
    c.fillText('H', 64, 67)
    c.restore()
  },
  Toyota(c) {
    ring(c, 54, 36)
    ring(c, 18, 34, 7)
    c.beginPath()
    c.ellipse(64, 48, 36, 16, 0, 0, Math.PI * 2)
    c.stroke()
  },
  Kia: word('KIΛ', 58),
  Peugeot(c) {
    polygon(c, [[24, 16], [104, 16], [104, 72], [64, 114], [24, 72]])
    c.lineWidth = 9
    c.stroke()
    word('P', 58)(c)
  },
  Chevrolet(c) {
    c.fillStyle = '#d6a431'
    polygon(c, [[44, 40], [88, 40], [84, 52], [118, 52], [104, 78], [82, 78], [78, 90], [36, 90], [40, 78], [8, 78], [22, 52], [40, 52]])
    c.fill()
  },
  Nissan(c) {
    ring(c, 44, 44)
    c.clearRect(6, 48, 116, 32)
    word('NISSAN', 30)(c)
  },
  Chery(c) {
    ring(c, 54, 34)
    polygon(c, [[64, 34], [88, 92], [72, 92], [64, 68], [56, 92], [40, 92]])
    c.fill()
  },
  Haval: word('HAVAL', 40),
  GWM: word('GWM', 50),
  Omoda: word('OMODA', 38),
  Maxus: word('MAXUS', 38),
  Geely(c) {
    polygon(c, [[24, 22], [104, 22], [104, 66], [64, 112], [24, 66]])
    c.lineWidth = 8
    c.stroke()
    for (const [x, y] of [[36, 32], [66, 32], [36, 58], [66, 58]]) c.fillRect(x, y, 26, 20)
  },
  Changan(c) {
    ring(c, 50, 50, 7)
    polygon(c, [[30, 34], [64, 92], [98, 34], [82, 34], [64, 66], [46, 34]])
    c.fill()
  },
  Citroën(c) {
    for (const y of [30, 66]) {
      polygon(c, [[64, y], [108, y + 34], [108, y + 50], [64, y + 18], [20, y + 50], [20, y + 34]])
      c.fill()
    }
  },
  Volvo(c) {
    ring(c, 44, 44, 9)
    c.clearRect(8, 52, 112, 26)
    word('VOLVO', 32)(c)
  },
  Mitsubishi(c) {
    rhombus(c, 64, 38, 17, 28)
    c.save()
    for (const turn of [1, -1]) {
      c.setTransform(1, 0, 0, 1, c.canvasX, c.canvasY)
      c.translate(64, 66)
      c.rotate((turn * Math.PI * 2) / 3)
      rhombus(c, 0, -28, 17, 28)
    }
    c.restore()
  },
  MG(c) {
    polygon(c, Array.from({ length: 8 }, (_, i) => [64 + 48 * Math.cos((i + 0.5) * (Math.PI / 4)), 64 + 48 * Math.sin((i + 0.5) * (Math.PI / 4))]))
    c.lineWidth = 8
    c.stroke()
    word('MG', 46)(c)
  },
  BYD: word('BYD', 56),
  Tesla(c) {
    polygon(c, [[18, 26], [64, 18], [110, 26], [102, 42], [78, 36], [64, 112], [50, 36], [26, 42]])
    c.fill()
  },
  Dodge: word('DODGE', 40),
  'Mercedes-Benz'(c) {
    ring(c, 48, 48, 7)
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3
      polygon(c, [[64 + 46 * Math.sin(a), 64 - 46 * Math.cos(a)], [64 + 9 * Math.cos(a), 64 + 9 * Math.sin(a)], [64 - 9 * Math.cos(a), 64 - 9 * Math.sin(a)]])
      c.fill()
    }
  },
  Mazda(c) {
    ring(c, 54, 40)
    c.lineWidth = 9
    c.beginPath()
    c.moveTo(14, 58)
    c.quadraticCurveTo(46, 44, 64, 76)
    c.quadraticCurveTo(82, 44, 114, 58)
    c.stroke()
  },
  Ford(c) {
    c.fillStyle = '#1c3f8f'
    c.beginPath()
    c.ellipse(64, 64, 56, 28, 0, 0, Math.PI * 2)
    c.fill()
    ring(c, 54, 26, 4)
    c.fillStyle = chrome
    c.font = 'italic 700 42px Georgia, serif'
    c.fillText('Ford', 64, 67)
  },
  Volkswagen(c) {
    ring(c, 48, 48, 8)
    c.lineWidth = 8
    c.beginPath()
    for (const [x, y] of [[38, 26], [54, 62], [64, 42], [74, 62], [90, 26]]) c.lineTo(x, y)
    c.stroke()
    c.beginPath()
    for (const [x, y] of [[24, 48], [46, 100], [64, 66], [82, 100], [104, 48]]) c.lineTo(x, y)
    c.stroke()
  },
  BMW(c) {
    ring(c, 50, 50, 8)
    for (let i = 0; i < 4; i++) {
      c.fillStyle = i % 2 ? '#f2f4f5' : '#2f7fc4'
      c.beginPath()
      c.moveTo(64, 64)
      c.arc(64, 64, 34, (i * Math.PI) / 2, ((i + 1) * Math.PI) / 2)
      c.fill()
    }
  },
  Subaru(c) {
    c.fillStyle = '#173a86'
    c.beginPath()
    c.ellipse(64, 64, 56, 32, 0, 0, Math.PI * 2)
    c.fill()
    ring(c, 54, 30, 5)
    c.fillStyle = chrome
    for (const [x, y, r] of [[34, 56, 9], [62, 48, 5], [84, 54, 5], [58, 74, 5], [78, 78, 5], [98, 66, 5]]) {
      c.beginPath()
      c.arc(x, y, r, 0, Math.PI * 2)
      c.fill()
    }
  },
  Jeep: word('Jeep', 56),
  Renault(c) {
    c.lineWidth = 13
    polygon(c, [[64, 16], [98, 64], [64, 112], [30, 64]])
    c.stroke()
  },
  Ram: word('RAM', 58),
  Honda(c) {
    c.lineWidth = 8
    c.beginPath()
    c.roundRect(20, 24, 88, 80, 20)
    c.stroke()
    word('H', 66)(c)
  },
}

const brands = Object.keys(emblems)
export const brandOf = (name) => brands.find((brand) => name.startsWith(brand))
const letteringTop = Math.ceil(brands.length / cell.columns) * cell.height
const lettering = { height: 44, wide: 256 }
let models = []
const sheet = { width: cell.columns * cell.width, height: 2048 }

export const registerModels = (names) => {
  models = names
}
const emblemCell = (brand) => {
  const i = brands.indexOf(brand)
  return [(i % cell.columns) * cell.width, Math.floor(i / cell.columns) * cell.height, cell.width, cell.height]
}
const nameCell = (name) => {
  const i = models.indexOf(name)
  return [(i % 4) * lettering.wide, letteringTop + Math.floor(i / 4) * lettering.height, lettering.wide, lettering.height]
}

function paintSheet(c) {
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  for (const brand of brands) {
    const [x, y] = emblemCell(brand)
    c.save()
    c.translate(x, y)
    Object.assign(c, { canvasX: x, canvasY: y })
    c.fillStyle = c.strokeStyle = chrome
    c.shadowColor = dark
    c.shadowBlur = 5
    emblems[brand](c)
    c.restore()
  }
  c.fillStyle = chrome
  c.font = '800 34px "Helvetica Neue", Arial, sans-serif'
  for (const name of models) {
    const [x, y, w, h] = nameCell(name)
    c.fillText(name.slice(brandOf(name).length + 1).toUpperCase(), x + w / 2, y + h / 2, w - 12)
  }
}

let material
export const badgeMaterial = () => (material ??= decalFinish(sheetTexture(sheet, paintSheet)))

export function badges(spec, frame) {
  const { pointAt, noseColumn, tailColumn, columns } = bodyShape(spec, frame)
  const { patch, geometry } = applique(sheet)
  const brand = brandOf(spec.name)
  const last = columns.length - 1
  const nose = (x, v) => {
    const [, y, z] = pointAt(noseColumn(Math.abs(x) / frame.half), v)
    return [x, y, z - 0.027]
  }
  const tail = (x, v) => {
    const [, y, z] = pointAt(Math.min(last, tailColumn(Math.abs(x) / frame.half)), v)
    return [x, y, z + 0.022]
  }
  const size = spec.emblem ?? 0.135
  const rise = size / (frame.nose - frame.clear),
    lift = size / (frame.belt - frame.clear)
  const flat = { across: 4, up: 2 }
  patch(emblemCell(brand), (u, v) => nose((0.5 - u) * size, 0.63 + (v - 0.5) * rise), flat)
  patch(emblemCell(brand), (u, v) => tail((u - 0.5) * size, 0.73 + (v - 0.5) * lift), flat)
  const wide = 0.3
  patch(nameCell(spec.name), (u, v) => tail(frame.half * 0.52 + (u - 0.5) * wide, 0.6 + (v - 0.5) * lift * 0.38), flat)
  return geometry()
}
