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

export function shopWindows({ solid, detail, interiors }, wall, random) {
  const bays = Math.max(1, Math.round(wall.width / 3.6))
  const bay = wall.width / bays
  const variant = Math.floor(random() * storefrontVariants)
  const block = (t, o, y, w, h, d, color, batch = detail) => {
    const p = point(wall, o, t)
    batch.block(p.x, y, p.z, w, h, d, color, wall.yaw)
  }
  const masonry = [0xb9a48f, 0x8e5c4a, 0xd9cdbb, 0x58646a][Math.floor(random() * 4)]
  for (let i = 0; i < bays; i++) {
    const left = -wall.width / 2 + i * bay + 0.2,
      right = left + bay - 0.4
    const at = (t, y) => {
      const p = point(wall, 0.05, t)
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
