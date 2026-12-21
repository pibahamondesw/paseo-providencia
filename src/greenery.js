import { drawTree } from './trees.js'
import { point } from './rules.js'
import { court, globeLamp, pergola, pond, schoolPortal } from './parkland.js'

const sand = 0xdcc8a0,
  steel = 0x35505a,
  timber = 0xa8703f,
  stone = 0xc9c1b3
const petals = [0xe8505b, 0xf9c74f, 0xf3a5c8, 0xf4f1ea, 0x8e6bbf]

export function flatQuad(batch, frame, start, end, offset, width, y, color) {
  const at = (t, o) => {
    const p = point(frame, t, o)
    return [p.x, y, p.z]
  }
  const a = offset - width / 2,
    b = offset + width / 2
  batch.face(at(start, b), at(end, b), at(end, a), at(start, a), color, 1, 1, true)
}

function trail(batch, path) {
  const { width = 1, tone = sand, y: level = 0.135, plain } = path
  const edges = path.map(([x, z], i) => {
    const [a, b] = path[Math.max(0, i - 1)],
      [c, d] = path[Math.min(path.length - 1, i + 1)]
    const length = Math.hypot(c - a, d - b)
    const nx = -(d - b) / length,
      nz = (c - a) / length
    const at = (offset, y) => [x + nx * offset, y, z + nz * offset]
    return { at }
  })
  for (let i = 1; i < edges.length; i++) {
    const a = edges[i - 1],
      b = edges[i]
    const strip = (from, to, y, color) =>
      batch.face(a.at(to, y), b.at(to, y), b.at(from, y), a.at(from, y), color, 1, 1, true)
    strip(-width, width, level, tone)
    if (plain) continue
    for (const side of [-1, 1]) strip(side * width - 0.07, side * width + 0.07, 0.15, 0xb79b77)
  }
}

function conifer(batch, { x, z, seed }) {
  const height = 5 + seed * 3.5
  batch.block(x, 0, z, 0.3, height * 0.4, 0.3, 0x6b4a37)
  for (let level = 0; level < 4; level++) {
    const y = height * (0.22 + level * 0.2),
      radius = 1.75 - level * 0.38
    const ring = Array.from({ length: 7 }, (_, i) => [
      x + Math.sin((i * Math.PI * 2) / 7 + level) * radius,
      y,
      z + Math.cos((i * Math.PI * 2) / 7 + level) * radius,
    ])
    ring.forEach((p, i) =>
      batch.face(
        p,
        ring[(i + 1) % 7],
        [x, y + height * 0.34, z],
        null,
        [0x2f6650, 0x3b7a5b, 0x468a62, 0x569a68][level],
      ),
    )
  }
}

function flowerbed(batch, { x, z, seed }, random) {
  const color = petals[Math.floor(seed * 5)]
  batch.disk(x, z, 1.05, 0.135, 0x6f5138)
  batch.leaves(x, -0.2, z, 0.62, 0x4f8d45, random)
  for (let i = 0; i < 9; i++) {
    const angle = i * 2.4,
      radius = 0.94 * Math.sqrt((i + 0.5) / 9)
    const u = x + Math.cos(angle) * radius,
      v = z + Math.sin(angle) * radius
    const height = 0.2 + random() * 0.2
    batch.leaves(u, 0.15 + height, v, 0.115, i % 4 ? color : 0xfff3d0, random)
  }
}

function parkLamp(batch, lights, pool, { x, z }) {
  batch.block(x, 0.1, z, 0.1, 3.2, 0.1, 0x2c4038)
  batch.block(x, 0.1, z, 0.24, 0.35, 0.24, 0x2c4038)
  lights.block(x, 3.3, z, 0.3, 0.36, 0.3, 0xfff0bd)
  batch.block(x, 3.66, z, 0.42, 0.07, 0.42, 0x2c4038)
  pool.face([x - 5, 0.17, z + 5], [x + 5, 0.17, z + 5], [x + 5, 0.17, z - 5], [x - 5, 0.17, z - 5], 0xffc77f)
}

function cylinder(batch, x, z, radius, y, height, color, top = color) {
  const at = (i, h) => [x + Math.sin((i * Math.PI) / 8) * radius, h, z + Math.cos((i * Math.PI) / 8) * radius]
  for (let i = 0; i < 16; i++)
    batch.face(at(i, y), at(i + 1, y), at(i + 1, y + height), at(i, y + height), color)
  batch.disk(x, z, radius, y + height, top)
}

const plazaCentres = {
  fountain(batch, { x, z }) {
    cylinder(batch, x, z, 2.1, 0.13, 0.48, stone, 0xd8d1c4)
    batch.disk(x, z, 1.8, 0.625, 0x58a9bd)
    cylinder(batch, x, z, 0.3, 0.6, 0.8, stone)
    cylinder(batch, x, z, 0.85, 1.35, 0.16, stone, 0x6db9c9)
  },
  statue(batch, { x, z }) {
    const bronze = 0x4d7466
    batch.block(x, 0.13, z, 1.8, 0.25, 1.8, stone)
    batch.block(x, 0.38, z, 1.1, 1.25, 1.1, 0xb7aea0)
    batch.block(x, 1.63, z, 0.5, 0.85, 0.34, bronze)
    batch.block(x, 2.48, z, 0.62, 0.72, 0.36, bronze)
    batch.block(x, 3.22, z, 0.28, 0.32, 0.28, bronze)
    batch.block(x + 0.42, 2.75, z, 0.16, 0.85, 0.18, bronze)
  },
  kiosk(batch, { x, z }) {
    batch.block(x, 0.13, z, 2.5, 1.05, 2.5, 0x2c7a6b)
    batch.block(x, 1.18, z, 2.66, 0.08, 2.66, 0xf2e2bf)
    batch.block(x, 1.26, z, 2.1, 1.05, 2.1, 0x3a4a52)
    for (const u of [-1.15, 1.15])
      for (const v of [-1.15, 1.15]) batch.block(x + u, 1.2, z + v, 0.12, 1.25, 0.12, 0xf2e2bf)
    batch.block(x, 2.42, z, 3.3, 0.16, 3.3, 0xd5523e)
    batch.block(x, 2.58, z, 2.2, 0.22, 2.2, 0xf2e2bf)
    for (let i = -2; i <= 2; i++)
      for (const side of [-1, 1])
        batch.block(x + i * 0.42, 1.27, z + side * 1.1, 0.28, 0.38, 0.22, petals[(i + 5) % 5])
  },
  gym(batch, { x, z }) {
    for (const dx of [-2.4, 0, 2.4]) {
      batch.block(x + dx, 0.13, z, 0.14, 1.9, 0.14, 0x2f86a8)
      batch.block(x + dx, 1.35, z, 1, 0.09, 0.09, 0xf1bd3c)
      batch.block(x + dx, 0.5, z + 0.3, 0.75, 0.08, 0.5, 0x33414b)
    }
  },
  pergola(batch, { x, z }, random) {
    for (const u of [-2.6, 2.6])
      for (const v of [-2.6, 2.6]) batch.block(x + u, 0.13, z + v, 0.22, 2.65, 0.22, timber)
    for (const u of [-2.6, 2.6]) batch.block(x + u, 2.78, z, 0.16, 0.2, 6.2, timber)
    for (let i = -5; i <= 5; i++) batch.block(x, 2.98, z + i * 0.55, 6.2, 0.1, 0.12, 0xbd8650)
    for (let i = 0; i < 9; i++)
      batch.leaves(
        x - 2.6 + random() * 5.2,
        3.1,
        z - 2.6 + random() * 5.2,
        0.42,
        i % 2 ? 0x9b6bb5 : 0x5d9a4c,
        random,
      )
  },
}

function playground(batch, { path, center, roomy, game }) {
  const [[west, north], , [east, south]] = path
  batch.face(
    [west, 0.125, south],
    [east, 0.125, south],
    [east, 0.125, north],
    [west, 0.125, north],
    roomy ? 0xd98f63 : 0xc9a777,
    1,
    1,
    true,
  )
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1],
      [bx, bz] = path[i]
    const length = Math.hypot(bx - ax, bz - az)
    const frame = { x: ax, z: az, dx: (bx - ax) / length, dz: (bz - az) / length }
    const posts = Math.ceil(length / 0.6)
    const yaw = Math.atan2(frame.dx, -frame.dz)
    for (const y of [0.3, 0.95])
      batch.block((ax + bx) / 2, y, (az + bz) / 2, 0.06, 0.07, length, 0x3d8f7c, yaw)
    for (let n = 0; n < posts; n++) {
      const p = point(frame, (n / posts) * length)
      batch.block(p.x, 0.12, p.z, 0.05, 0.95, 0.05, n % 2 ? 0x3d8f7c : 0xf1bd3c)
    }
  }
  if (!roomy) return
  const x = center.x + 3.4,
    z = game.z
  for (const side of [-1, 1]) {
    for (const lean of [-0.55, 0.55])
      batch.block(x + side * 1.7, 0.12, z - 2.6 + lean, 0.1, 2.2, 0.1, 0xd5523e)
    batch.block(x + side * 0.75, 0.62, z - 2.6, 0.5, 0.06, 0.24, 0x2d3542)
    for (const rope of [-0.2, 0.2])
      batch.block(x + side * 0.75 + rope, 0.65, z - 2.6, 0.025, 1.6, 0.025, steel)
  }
  batch.block(x, 2.26, z - 2.6, 3.6, 0.11, 0.11, 0xd5523e)
  batch.block(x + 1.6, 0.12, z + 2, 0.95, 1.35, 0.95, 0x2f86a8)
  batch.block(x + 1.6, 1.47, z + 2, 1.1, 0.07, 1.1, 0xf1bd3c)
  batch.face(
    [x - 1.4, 0.2, z + 2.35],
    [x + 1.1, 1.5, z + 2.35],
    [x + 1.1, 1.5, z + 1.65],
    [x - 1.4, 0.2, z + 1.65],
    0xf1bd3c,
  )
}

function picnicBlanket(batch, { x, z, seed }) {
  const color = petals[Math.floor(seed * 5)]
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      const u = x - 1 + i * 0.5,
        v = z - 1 + j * 0.5
      batch.face(
        [u, 0.14, v + 0.5],
        [u + 0.5, 0.14, v + 0.5],
        [u + 0.5, 0.14, v],
        [u, 0.14, v],
        (i + j) % 2 ? color : 0xfff7e6,
        1,
        1,
        true,
      )
    }
  batch.block(x, 0.14, z + 0.2, 0.42, 0.26, 0.3, 0xb27b45)
}

export function drawGarden(garden, batches, random) {
  const { solid, detail, lights, pool } = batches
  garden.trails.forEach((path) => trail(solid, path))
  for (const plaza of garden.plazas) {
    solid.disk(plaza.x, plaza.z, plaza.radius, 0.145, 0xe3d3b4)
    solid.disk(plaza.x, plaza.z, plaza.radius * 0.6, 0.152, 0xcdb894)
    plazaCentres[plaza.kind](solid, plaza, random)
  }
  for (const item of garden.trees) {
    if (item.conifer) conifer(solid, item)
    else drawTree(solid, item, random)
  }
  for (const { x, z, seed } of garden.bushes)
    for (let i = 0; i < 3; i++)
      solid.leaves(
        x + (random() - 0.5) * 1.1,
        0.35,
        z + (random() - 0.5) * 1.1,
        0.45 + random() * 0.3,
        [0x54803c, 0x6f9c46, 0x3f7448][Math.floor(seed * 3)],
        random,
      )
  garden.flowers.forEach((bed) => flowerbed(detail, bed, random))
  garden.lamps.forEach((lamp) => (lamp.globes ? globeLamp : parkLamp)(solid, lights, pool, lamp))
  garden.ponds?.forEach((item) => pond(solid, item, random))
  garden.courts?.forEach((item) => court(solid, item))
  garden.pergolas?.forEach((item) => pergola(solid, item))
  garden.portals?.forEach((item) => schoolPortal(solid, item))
  garden.games.forEach((yard) => playground(solid, yard))
  garden.picnics.forEach((picnic) => picnic.seed <= 0.5 && picnicBlanket(detail, picnic))
}
