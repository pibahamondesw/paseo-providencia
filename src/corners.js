import { asphaltTone, roadTone } from './paving.js'
import { pavement } from './terrain.js'
import { cornerTone } from './curbs.js'

export function roundCorners(segments, closest) {
  const nodes = new Map()
  for (const s of segments) {
    s.corners = []
    s.arms = []
    for (const sign of [1, -1]) {
      const x = sign === 1 ? s.x : s.u,
        z = sign === 1 ? s.z : s.v
      const id = x + ',' + z
      if (!nodes.has(id)) nodes.set(id, { x, z, arms: [] })
      const node = nodes.get(id)
      const arm = { s, dx: s.dx * sign, dz: s.dz * sign, sign, node }
      node.arms.push(arm)
      s.arms.push(arm)
    }
  }
  for (const { x, z, arms } of nodes.values()) {
    if (arms.length < 2) continue
    arms.sort((a, b) => Math.atan2(a.dz, a.dx) - Math.atan2(b.dz, b.dx))
    for (const [i, a] of arms.entries()) {
      const b = arms[(i + 1) % arms.length]
      const sin = a.dx * b.dz - a.dz * b.dx,
        cos = a.dx * b.dx + a.dz * b.dz
      if (sin < 0.72 || cos > 0.49) continue
      const length = (u, v, r) => (v.s.width + r + cos * (u.s.width + r)) / sin
      const radius = Math.min(
        3.6,
        ((a.s.length * 0.92 - length(a, b, 0)) * sin) / (1 + cos),
        ((b.s.length * 0.92 - length(b, a, 0)) * sin) / (1 + cos),
      )
      if (radius < 1.2) continue
      const ta = length(a, b, radius),
        tb = length(b, a, radius)
      if (ta < 1 || tb < 1) continue
      const cx = x + a.dx * ta - a.dz * (a.s.width + radius)
      const cz = z + a.dz * ta + a.dx * (a.s.width + radius)
      if (closest?.(cx, cz, null, true)?.edge < 0.25) continue
      const curve = { x, z, cx, cz, radius, a, b }
      a.s.corners.push({ curve, side: a.sign, start: a.sign === 1, trim: ta, draw: true })
      b.s.corners.push({ curve, side: -b.sign, start: b.sign === 1, trim: tb })
    }
  }
}

export function pavementDepth(network, p) {
  const near = network.closest(p.x, p.z, null, true)
  if (!near) return { depth: Infinity, nx: 0, nz: 0 }
  if (near.edge <= 0) return { near, depth: near.edge, nx: 0, nz: 0 }
  for (const { curve } of near.s.corners) {
    const { cx, cz, radius, a, b } = curve
    const x = cx - p.x,
      z = cz - p.z
    if (x * a.dx + z * a.dz < 0 || x * b.dx + z * b.dz < 0) continue
    const d = Math.hypot(x, z)
    if (d > radius * 2 + 1 || d < 0.001) continue
    if (
      (p.x - curve.x) * a.dx + (p.z - curve.z) * a.dz < 0 ||
      (p.x - curve.x) * b.dx + (p.z - curve.z) * b.dz < 0
    )
      continue
    return { near, nx: x / d, nz: z / d, depth: radius - d }
  }
  return { near, nx: near.rx / near.distance, nz: near.rz / near.distance, depth: near.edge }
}

export function paintCorner(curve, batch, asphalt) {
  const { x, z, cx, cz, radius, a, b } = curve
  const painted = cornerTone(curve)
  const at = (t, r, y) => {
    const dx = a.dz * (1 - t) - b.dz * t,
      dz = -a.dx * (1 - t) + b.dx * t
    const scale = r / Math.hypot(dx, dz)
    return [cx + dx * scale, y, cz + dz * scale]
  }
  const tone = roadTone(a.s) === roadTone(b.s) ? roadTone(a.s) : asphaltTone
  const level = tone === asphaltTone ? -0.004 : -0.011
  for (let i = 0; i < 12; i++) {
    const t = i / 12,
      u = (i + 1) / 12
    asphalt.face([x, level, z], at(u, radius, level), at(t, radius, level), null, tone, 0, 0, true)
    batch.face(
      at(t, radius, -0.055),
      at(u, radius, -0.055),
      at(u, radius, pavement),
      at(t, radius, pavement),
      painted ?? 0xa09c93,
    )
    batch.face(
      at(t, radius - 0.3, pavement),
      at(u, radius - 0.3, pavement),
      [cx, pavement, cz],
      null,
      0xb3aea3,
      1,
      1,
      true,
    )
    for (const [inner, outer, y, color] of [
      [-0.3, 0, pavement, painted ?? 0xb9b5ab],
      [0, 0.36, 0.003, 0x8b8880],
    ]) {
      batch.face(
        at(t, radius + outer, y),
        at(u, radius + outer, y),
        at(u, radius + inner, y),
        at(t, radius + inner, y),
        color,
        1,
        1,
        true,
      )
    }
  }
}
