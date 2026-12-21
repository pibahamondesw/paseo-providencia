import { point } from './rules.js'
import { flatQuad } from './greenery.js'
import { pavement } from './terrain.js'

const storefrontVariants = 4
const doorColors = [0x6b3f2a, 0x2f4a5a, 0x7c2f2b, 0x3f5b45, 0x4a3b55]

export function paintInteriors(c, size) {
  const width = size / storefrontVariants
  const height = size / 2
  const goods = [
    ['#e8b46a', '#c98548', '#f3d7a0'],
    ['#d65a6f', '#5b8fb9', '#f0e6d8', '#3d4a63'],
    ['#f6e3b4', '#7aa36f', '#c44f3d'],
    ['#b5483a', '#3a6f8f', '#e0b64c', '#5e8d62', '#7a4f86'],
  ]
  for (let i = 0; i < storefrontVariants; i++) {
    const x = i * width
    const wall = c.createLinearGradient(0, 0, 0, height)
    wall.addColorStop(0, '#8a6f55')
    wall.addColorStop(1, '#4b3c34')
    c.fillStyle = wall
    c.fillRect(x, 0, width, height)
    c.fillStyle = '#2c2422'
    c.beginPath()
    c.moveTo(x, height)
    c.lineTo(x + width * 0.2, height * 0.8)
    c.lineTo(x + width * 0.8, height * 0.8)
    c.lineTo(x + width, height)
    c.fill()
    const shelf = { left: x + width * 0.2, wide: width * 0.6 }
    for (let row = 0; row < 3; row++) {
      const y = height * (0.34 + row * 0.16)
      c.fillStyle = '#2f2522'
      c.fillRect(shelf.left, y, shelf.wide, 4)
      for (let n = 0; n < 11; n++) {
        const tall = height * (0.05 + ((n * 7 + row * 5 + i) % 5) * 0.016)
        c.fillStyle = goods[i][(n * 3 + row) % goods[i].length]
        c.fillRect(shelf.left + 5 + (n * shelf.wide) / 11, y - tall, shelf.wide / 14, tall)
      }
    }
    c.fillStyle = goods[i][0]
    c.fillRect(x + width * 0.1, height * 0.74, width * 0.34, height * 0.2)
    c.fillStyle = '#f7ecd6'
    c.fillRect(x + width * 0.09, height * 0.72, width * 0.36, height * 0.03)
    c.fillStyle = '#231f26'
    c.beginPath()
    c.arc(x + width * 0.68, height * 0.54, width * 0.04, 0, 7)
    c.fill()
    c.fillRect(x + width * 0.63, height * 0.6, width * 0.1, height * 0.25)
    for (const lamp of [0.3, 0.7]) {
      const glow = c.createRadialGradient(
        x + width * lamp,
        height * 0.13,
        1,
        x + width * lamp,
        height * 0.13,
        width * 0.22,
      )
      glow.addColorStop(0, '#fff6d2')
      glow.addColorStop(1, '#fff6d200')
      c.fillStyle = glow
      c.fillRect(x, 0, width, height * 0.45)
    }
    c.fillStyle = '#ffffff16'
    c.beginPath()
    c.moveTo(x + width * 0.1, 0)
    c.lineTo(x + width * 0.4, 0)
    c.lineTo(x + width * 0.15, height)
    c.lineTo(x, height)
    c.fill()
  }
}

export function shopWindows({ solid, detail, interiors }, wall, random, offset = 0) {
  const bays = Math.max(1, Math.round(wall.width / 3.6))
  const bay = wall.width / bays
  const variant = Math.floor(random() * storefrontVariants)
  const block = (t, o, y, w, h, d, color, batch = detail) => {
    const p = point(wall, o + offset, t)
    batch.block(p.x, y, p.z, w, h, d, color, wall.yaw)
  }
  const masonry = [0xb9a48f, 0x8e5c4a, 0xd9cdbb, 0x58646a][Math.floor(random() * 4)]
  for (let i = 0; i < bays; i++) {
    const left = -wall.width / 2 + i * bay + 0.2,
      right = left + bay - 0.4
    const at = (t, y) => {
      const p = point(wall, 0.05 + offset, t)
      return [p.x, y, p.z]
    }
    interiors.face(at(left, 0.5), at(right, 0.5), at(right, 2.5), at(left, 2.5), 0xffffff)
    const u = ((variant + i) % storefrontVariants) / storefrontVariants
    interiors.uv.splice(-8, 8, u + 0.002, 0.5, u + 0.248, 0.5, u + 0.248, 1, u + 0.002, 1)
    const middle = (left + right) / 2
    block(middle, 0.1, 0.13, right - left, 0.38, 0.22, 0x4b3f3a)
    block(middle, 0.12, 0.5, right - left, 0.06, 0.16, 0xe6dcc8)
    block(middle, 0.09, 1.95, right - left, 0.05, 0.06, 0xe6dcc8)
    block(middle, 0.09, 0.5, 0.05, 2, 0.06, 0xe6dcc8)
  }
  for (let i = 0; i <= bays; i++) {
    const t = -wall.width / 2 + i * bay
    block(
      Math.max(-wall.width / 2 + 0.2, Math.min(wall.width / 2 - 0.2, t)),
      0.13,
      0,
      0.4,
      3.25,
      0.3,
      masonry,
      solid,
    )
  }
}

export function drawEntrance(batch, detail, lights, door) {
  const frame = { ...door, yaw: Math.atan2(door.dx, -door.dz) }
  const block = (t, o, y, w, h, d, color) => {
    const p = point(frame, t, o)
    batch.block(p.x, y, p.z, w, h, d, color, frame.yaw)
  }
  const color = doorColors[Math.floor(door.seed * doorColors.length)]
  const grand = door.building.height > 14
  const half = grand ? 1.15 : 0.62
  if (door.edge > 3.6) flatQuad(batch, frame, 0.05, door.edge - 3.2, 0, half * 2 + 0.3, 0.1, 0xc9bda9)
  block(0.06, 0, 0, half * 2 + 0.44, 2.75, 0.2, door.shop ? 0x35424b : 0xe7dcc7)
  block(0.1, 0, 0.12, half * 2, 2.35, 0.2, color)
  block(0.21, 0, 1.15, half * 1.5, 1.1, 0.04, 0x8fb5c0)
  block(0.22, half * 0.72, 1.05, 0.06, 0.24, 0.07, 0xe8c56b)
  block(0.35, 0, 0, half * 2 + 0.5, pavement + 0.04, 0.7, 0xb3a796)
  if (!door.shop) {
    block(0.55, 0, 2.75, half * 2 + 0.9, 0.12, 1.1, grand ? 0x46545c : 0xb06a4a)
    const p = point(frame, 0.45, 0)
    lights.block(p.x, 2.67, p.z, 0.3, 0.07, 0.3, 0xffe9b0, frame.yaw)
  }
  for (const side of [-1, 1]) {
    if (door.shop || door.seed > 0.55) continue
    block(0.5, side * (half + 0.5), 0.1, 0.42, 0.45, 0.42, 0xa95b3c)
    detail.leaves(
      ...(({ x, z }) => [x, 0.85, z])(point(frame, 0.5, side * (half + 0.5))),
      0.36,
      0x4f8647,
      () => door.seed,
    )
  }
}

export function weatherWall(batch, wall, random) {
  const block = (t, y, w, h, d, color) => {
    const p = point(wall, d / 2, t)
    batch.block(p.x, y, p.z, w, h, d, color, wall.yaw)
  }
  block(0, 0, wall.width, 0.5 + random() * 0.25, 0.05, 0x8b8075)
  const stains = Math.floor(wall.width / 7)
  for (let i = 0; i < stains; i++) {
    if (random() > 0.5) continue
    const t = (random() - 0.5) * (wall.width - 2)
    if (Math.abs(t) < 1.8) continue
    const gasMeter = random() < 0.5
    block(
      t,
      gasMeter ? 0.7 : 1.1,
      gasMeter ? 0.5 : 0.8,
      gasMeter ? 0.55 : 0.6,
      gasMeter ? 0.22 : 0.3,
      gasMeter ? 0xb7b1a2 : 0xe2e0d8,
    )
  }
}

export function airConditioner(batch, wall, floors, random) {
  for (let floor = 1; floor < floors; floor++) {
    if (random() > 0.22) continue
    const t = (random() - 0.5) * (wall.width - 1.6)
    const p = point(wall, 0.2, t)
    batch.block(p.x, floor * 3.3 + 0.3, p.z, 0.8, 0.55, 0.34, 0xdcdcd4, wall.yaw)
    const grille = point(wall, 0.38, t)
    batch.block(grille.x, floor * 3.3 + 0.38, grille.z, 0.42, 0.38, 0.03, 0x596064, wall.yaw)
  }
}

export function storefrontStyle({ name, kind, seed }) {
  const brands = [
    [/cruz verde/i, 0x078447, 0xffef47],
    [/ahumada/i, 0xc62c29, 0xffffff],
    [/salcobrand/i, 0x0056a5, 0xffffff],
    [/santander|scotiabank|unimarc/i, 0xc9232e, 0xffffff],
    [/banco ?estado|itaú/i, 0xf37721, 0x102d65],
    [/bci|banco de chile/i, 0x003d78, 0xffffff],
    [/santa isabel/i, 0xaa1e32, 0xffffff],
    [/starbucks/i, 0x04523e, 0xffffff],
  ]
  const brand = brands.find(([pattern]) => pattern.test(name))
  if (brand) return brand.slice(1)
  const colors = [
    [0x7c2f2a, 0xffe9c4],
    [0x3a2a20, 0xf2d9a6],
    [0x1f2430, 0xf4c542],
    [0x12824f, 0xffffff],
    [0x123c7c, 0xffffff],
    [[0x22554e, 0xb03a34, 0x255587, 0x474039][Math.floor(seed * 4)], 0xffffff],
    [0x183657, 0xffebbc],
    [0x117595, 0xffffff],
  ]
  return colors[kind]
}

export function publicEntrance(layers, door, sign) {
  const { solid, detail, lights } = layers
  const {
    kind,
    colors: [accent, ink],
  } = sign
  const school = kind === 6,
    hospital = kind === 7,
    bank = kind === 4,
    pharmacy = kind === 3
  const retail = kind <= 3 || kind === 5
  const width = Math.min(door.wide - 0.12, hospital ? 14 : 10)
  const half = width / 2,
    jamb = Math.min(half * 0.53, hospital ? 1.64 : 1.04)
  const yaw = Math.atan2(door.dx, -door.dz)
  const block = (o, out, y, w, h, d, color, batch = solid) => {
    const p = point(door, out, o)
    batch.block(p.x, y, p.z, w, h, d, color, yaw)
  }
  const pale = 0xeeeae0,
    steel = 0x465862
  const canopy = hospital ? 1.9 : retail ? 0.95 : 0.58
  const depth = Math.min(canopy, door.edge - 0.36)
  if (door.edge > 3.6) flatQuad(solid, door, 0.04, door.edge - 3.2, 0, jamb * 2 + 0.6, 0.1, 0xc9bda9)
  block(0, 0.08, 0, width, 3.25, 0.18, school ? 0xa85d43 : pale)
  if (retail && width > 5) shopWindows(layers, { ...door, width, yaw }, () => door.seed, 0.18)
  for (const side of [-1, 1]) {
    const bay = half - jamb - 0.18
    const center = side * (jamb + bay / 2)
    if (!retail) {
      block(center, 0.19, 0.37, bay, 2.14, 0.08, school ? 0x594e45 : 0x426478)
      const n = Math.ceil(bay / (school ? 0.22 : 1.38))
      for (let i = 1; i < n; i++)
        block(side * (jamb + (i * bay) / n), 0.26, 0.35, 0.055, 2.19, 0.085, school ? steel : pale, detail)
      block(center, 0.26, 1.96, bay, 0.065, 0.09, school ? steel : pale)
    }
    block(side * (half - 0.1), 0.23, 0, 0.19, 2.7, 0.26, school ? 0xdeb28d : steel)
    if (hospital) block(side * (half - 0.26), depth - 0.13, 0, 0.2, 2.68, 0.2, pale)
  }
  block(0, 0.39, 0, 2 * jamb + 0.22, 2.64, 0.22, steel)
  block(0, 0.52, 0, 2 * jamb + 0.35, 0.16, 0.37, 0xb9b6a8)
  for (const side of [-1, 1]) {
    block((side * jamb) / 2, 0.51, 0.18, jamb - 0.055, 2.32, 0.04, school ? 0x345270 : 0x789da9)
    block((side * jamb) / 2, 0.54, 1.17, jamb - 0.055, 0.11, 0.035, school ? ink : accent)
    block(side * 0.13, 0.59, 0.91, 0.035, 0.58, 0.08, pale, detail)
  }
  block(0, depth / 2, 2.62, width, 0.12, depth, pale)
  block(0, depth, 2.69, width, 0.58, 0.12, accent)
  block(0, depth / 2, 2.57, jamb, 0.05, 0.12, 0xfff4d2, lights)
  if (school) {
    block(0, 0.61, 2.45, 2 * jamb + 0.25, 0.14, 0.18, 0xe5be7a)
    for (let i = -4; i <= 4; i++) block((i * jamb) / 5, 0.55, 1.4, 0.035, 1, 0.04, steel, detail)
  } else if (pharmacy || hospital) {
    const o = half - 0.45
    block(o, 0.47, 1.78, 0.82, 0.8, 0.15, pale)
    for (const [w, h] of [
      [0.64, 0.22],
      [0.22, 0.64],
    ])
      block(o, 0.57, 2.18 - h / 2, w, h, 0.08, hospital ? 0x238bbf : 0x14bf58, lights)
  } else if (bank && half - jamb > 1) {
    const o = half - 0.64
    block(o, 0.43, 0, 0.94, 2.1, 0.52, accent)
    block(o, 0.71, 0.76, 0.78, 1.06, 0.08, steel)
    block(o, 0.76, 1.27, 0.52, 0.37, 0.04, 0x9adaf2, lights)
    block(o, 0.82, 1.03, 0.54, 0.065, 0.21, pale, detail)
    block(o, 0.76, 0.85, 0.37, 0.05, 0.045, 0x191c20, detail)
  } else if (retail) {
    for (let i = 0; i < 10; i++)
      block(((i - 4.5) * width) / 10, depth, 2.47, width / 10, 0.17, 0.08, i % 2 ? pale : accent)
  }
  return { half: Math.min(half - 0.14, 3.9), y: 2.72, out: depth + 0.075 }
}
