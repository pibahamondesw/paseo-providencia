import heights from './elevation.json' with { type: 'json' }

export const pavement = 0.145

function spline(a, b, c, d, t) {
  const v = 1 - t
  return (
    (a * v * v * v +
      b * (4 - 6 * t * t + 3 * t * t * t) +
      c * (4 - 6 * v * v + 3 * v * v * v) +
      d * t * t * t) /
    6
  )
}

export function elevation(x, z) {
  const u = Math.min(15.999, Math.max(1, x / 400 + 9))
  const v = Math.min(14.999, Math.max(1, z / 400 + 6))
  const i = Math.floor(u),
    j = Math.floor(v)
  const row = (r) => spline(r[i - 1], r[i], r[i + 1], r[i + 2], u - i)
  return spline(row(heights[j - 1]), row(heights[j]), row(heights[j + 1]), row(heights[j + 2]), v - j) - 617
}

export function slope({ x, z }, yaw) {
  const dx = Math.sin(yaw),
    dz = -Math.cos(yaw)
  return (elevation(x + dx, z + dz) - elevation(x - dx, z - dz)) / 2
}

export function riverChannel(path) {
  const sections = path.map(([x, z], i) => {
    const [a, b] = path[Math.max(0, i - 1)],
      [c, d] = path[Math.min(path.length - 1, i + 1)]
    return { t: z - x, center: x + z, width: (40 * Math.hypot(c - a, d - b)) / (d - b - c + a) }
  })
  function section(t) {
    let lo = 0,
      hi = sections.length - 1
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (t < sections[mid].t) hi = mid
      else lo = mid
    }
    const a = sections[lo],
      b = sections[hi],
      f = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t)))
    return { t, center: a.center + f * (b.center - a.center), width: a.width + f * (b.width - a.width) }
  }
  function distance(x, z) {
    const { center, width } = section(z - x)
    return (Math.abs(x + z - center) * 20) / width
  }
  function draw(batch) {
    const pt = ({ t, center, width }, k, h, offset = 0) => {
      const sum = center + width * k + offset
      return [(sum - t) / 2, h, (sum + t) / 2]
    }
    const cuts = [-5000, ...sections.map((s) => s.t), 6800]
    for (let i = 1; i < cuts.length; i++) {
      for (let t = cuts[i - 1]; t < cuts[i]; t += 26) {
        const a = section(t),
          b = section(Math.min(t + 26, cuts[i]))
        const strip = (u, v, h, k, color) =>
          batch.face(pt(a, u, h), pt(b, u, h), pt(b, v, k), pt(a, v, k), color, 1, 1, h === k)
        const shore = (s, side) => side * (0.65 + 0.085 * Math.sin(s.t * 0.038 + side) + 0.055 * Math.cos(s.t * 0.094))
        const water = (s, side) => pt(s, shore(s, side), -5.25)
        batch.face(water(a, -1), water(b, -1), water(b, 1), water(a, 1), 0x88735b, 1, 1, true, [t, b.t])
        for (const side of [-1, 1]) {
          batch.face(water(a, side), water(b, side), pt(b, 0.87 * side, -4.89), pt(a, 0.87 * side, -4.89), 0x958675)
          strip(0.87 * side, 0.96 * side, -4.89, -4.45, 0x746957)
          strip(0.96 * side, 0.97 * side, -4.45, -3.65, 0x68594b)

          strip(0.97 * side, side, -3.65, -0.16, 0xa5937e)
          strip(side, side, -0.18, -0.04, 0xc1ab92)
          strip(side, 1.045 * side, -0.04, -0.04, 0xe4ccaa)
          strip(1.045 * side, 1.045 * side, -0.04, -0.22, 0xc1ab92)
          const bank = (s, o) => pt(s, side, o ? -0.52 : -0.2, side * o)
          for (let j = 0; j < 8200; j += 116)
            batch.face(bank(a, j), bank(b, j), bank(b, j + 116), bank(a, j + 116), 0xb2bd83, 1, 1, true)
        }
      }
    }
  }
  function bank(t, side) {
    const { center, width } = section(t)
    const sum = center + width * 1.07 * side
    return { x: (sum - t) / 2, z: (sum + t) / 2 }
  }
  return { distance, draw, bank }
}

export function crossesRiver(s, channel) {
  const at = (t) => channel.distance(s.x + s.dx * t, s.z + s.dz * t)
  if (at(s.length / 2) > s.length / 2 + 34) return false
  for (let t = 0; t < s.length; t += 2.5) if (at(t + Math.min(2.5, s.length - t) / 2) <= 23) return true
  return false
}

export function railings(s, channel, network) {
  if (!crossesRiver(s, channel)) return []
  const at = (t, o) => [s.x + s.dx * t - s.dz * o, s.z + s.dz * t + s.dx * o]
  const rails = []
  for (let t = 0; t < s.length; t += 2.5) {
    const end = Math.min(s.length, t + 2.5),
      mid = (t + end) / 2
    if (channel.distance(...at(mid, 0)) > 23) continue
    for (const side of [-1, 1]) {
      const o = side * (s.width + 3.08)
      const facesStreet = [t, mid, end].some((d) => network.closest(...at(d, o), s, true)?.edge < 2.8)
      if (!facesStreet) rails.push({ path: [at(t, o), at(end, o)], middle: at(mid, o), length: end - t })
    }
  }
  return rails
}

export function bridge(batch, s, channel, network) {
  let bridge = false
  const across = (t, o) => [s.x + s.dx * t - s.dz * o, s.z + s.dz * t + s.dx * o]
  if (channel.distance(...across(s.length / 2, 0)) > s.length / 2 + 34) return false
  for (let t = 0; t < s.length; t += 2.5) {
    const length = Math.min(2.5, s.length - t),
      mid = t + length / 2
    const [x, z] = across(mid, 0)
    if (channel.distance(x, z) > 23) continue
    bridge = true
    batch.block(x, -1.04, z, 2 * s.width + 6.6, 0.98, length + 0.035, 0xa69988, s.yaw)
    if (channel.distance(x, z) < 1.3) {
      batch.block(x, -5.64, z, 2 * s.width + 2, 4.66, 1.6, 0xa79d91, s.yaw)
      batch.block(x, -1.63, z, 2 * s.width + 4, 0.62, 2.6, 0x827972, s.yaw)
    }
  }
  for (const { middle, length } of railings(s, channel, network)) {
    const [u, v] = middle
    batch.block(u, -0.62, v, 0.48, 0.95, length + 0.05, 0xd3c4ad, s.yaw)
    batch.block(u, 0.29, v, 0.16, 1.04, 0.16, 0x274051, s.yaw)
    for (const h of [0.54, 0.83, 1.18]) batch.block(u, h, v, 0.105, 0.095, length + 0.04, 0x325166, s.yaw)
  }
  return bridge
}
