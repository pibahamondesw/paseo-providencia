const ink = 0x1a1c22,
  chrome = 0xc6cbd1,
  iron = 0x3a3f47,
  leather = 0x2a2420

export const rides = {
  cb125: { name: 'Honda CB125F', wheel: 0.3, tread: 0.1, base: 0.66, colors: [0xb3241f, 0x20242b, 0x1f4f8f], front: 'round', tank: [0.4, 0.27, 0.56], tail: 'rack', exhaust: 'low' },
  mt03: { name: 'Yamaha MT-03', wheel: 0.31, tread: 0.17, base: 0.7, colors: [0x23262d, 0x7d8790, 0x2a4a9c], front: 'visor', tank: [0.46, 0.34, 0.56], tail: 'kicked', exhaust: 'short', shrouds: true },
  gixxer: { name: 'Suzuki Gixxer SF', wheel: 0.31, tread: 0.17, base: 0.7, colors: [0x1d57b8, 0xd8dcdf, 0x23262d], front: 'fairing', tank: [0.44, 0.32, 0.58], tail: 'kicked', exhaust: 'short' },
  xr150: { name: 'Honda XR150L', wheel: 0.345, tread: 0.1, base: 0.7, colors: [0xc8281f, 0xf0f1ee, 0x20242b], front: 'enduro', tank: [0.34, 0.26, 0.5], tail: 'rack', exhaust: 'high', spoked: true, highFender: true },
  classic350: { name: 'Royal Enfield Classic 350', wheel: 0.33, tread: 0.13, base: 0.71, colors: [0x5a2328, 0x24483c, 0x1f2329], front: 'round', tank: [0.4, 0.3, 0.6], tail: 'retro', exhaust: 'long', spoked: true, bright: true },
  versys: { name: 'Kawasaki Versys 650', wheel: 0.32, tread: 0.17, base: 0.76, colors: [0x3f8f35, 0x23262d, 0xa8adb2], front: 'screen', tank: [0.48, 0.36, 0.6], tail: 'cases', exhaust: 'low', shrouds: true },
  agility: { name: 'Kymco Agility 125', wheel: 0.235, tread: 0.13, base: 0.66, colors: [0xf0f1ee, 0x8c1f25, 0x32363d], front: 'scooter', scooter: true },
  primavera: { name: 'Vespa Primavera 150', wheel: 0.235, tread: 0.12, base: 0.65, colors: [0xa9c7bd, 0xefe6cf, 0xb3241f], front: 'scooter', scooter: true, bright: true },
}
const street = ['cb125', 'mt03', 'xr150', 'agility', 'gixxer', 'classic350', 'versys', 'primavera'],
  courier = ['cb125', 'xr150', 'agility', 'cb125']

export const rideOf = ({ ride, seed, delivery }) => {
  if (ride) return ride
  const pool = delivery ? courier : street
  return pool[Math.floor(seed * 3.3) % pool.length]
}
export const paintOfRide = (a) => {
  const { colors } = rides[rideOf(a)]
  return colors[Math.floor(a.seed * 1.7) % colors.length]
}

export function motorcycles({ box, soft, orb, rod, tire, glow }) {
  function wheels({ wheel, tread, base, spoked }, near) {
    for (const z of [-base, base]) {
      const wide = z < 0 ? tread * 0.8 : tread
      tire(ink, 0, wheel, z, wide, wheel * 2, wheel * 2)
      tire(spoked ? chrome : iron, 0, wheel, z, wide + 0.012, wheel * 1.42, wheel * 1.42)
      tire(ink, 0, wheel, z, wide + 0.02, wheel * 1.26, wheel * 1.26)
      if (near)
        for (let i = 0; i < (spoked ? 6 : 3); i++) box(spoked ? chrome : iron, 0, wheel, z, wide + 0.026, wheel * 1.3, spoked ? 0.012 : 0.05, (i * Math.PI) / (spoked ? 6 : 3))
      tire(chrome, 0, wheel, z, wide + 0.06, 0.1, 0.1)
      tire(0x9aa0a6, 0.06, wheel, z, 0.012, wheel * 0.92, wheel * 0.92)
    }
  }

  function handlebars(bright, near, mirrors) {
    const metal = bright ? chrome : iron
    for (const side of [-1, 1]) {
      rod(metal, 0, 1.13, -0.5, side * 0.395, 1.24, -0.58, 0.026)
      soft(ink, side * 0.39, 1.24, -0.58, 0.13, 0.045, 0.045)
      if (!near || !mirrors) continue
      rod(ink, side * 0.3, 1.24, -0.58, side * 0.38, 1.4, -0.6, 0.014)
      soft(ink, side * 0.4, 1.42, -0.6, 0.14, 0.085, 0.03)
    }
  }

  function headlight(kind, color, bright) {
    if (kind === 'round') {
      orb(bright ? chrome : ink, 0, 1.0, -0.62, 0.24, 0.24, 0.24)
      orb(0xfff5cd, 0, 1.0, -0.69, 0.19, 0.19, 0.13)
      return -0.77
    }
    if (kind === 'visor') {
      soft(ink, 0, 0.98, -0.66, 0.26, 0.2, 0.18, 0.35)
      for (const side of [-1, 1]) glow(0xf3f8ff, side * 0.075, 1.0, -0.755, 0.09, 0.022, 0.03, 0.3, 0, side * 0.25)
      glow(0xfff5cd, 0, 0.925, -0.745, 0.07, 0.07, 0.03)
      return -0.77
    }
    if (kind === 'enduro') {
      soft(color, 0, 1.0, -0.66, 0.24, 0.33, 0.07, 0.2)
      glow(0xfff5cd, 0, 0.96, -0.705, 0.15, 0.13, 0.03, 0.2)
      return -0.74
    }
    const tall = kind === 'screen'
    soft(color, 0, 0.93, -0.66, 0.4, 0.3, 0.36, 0.45)
    soft(0x31404c, 0, tall ? 1.23 : 1.13, tall ? -0.68 : -0.66, 0.3, tall ? 0.36 : 0.24, 0.03, tall ? 0.45 : 0.85)
    for (const side of [-1, 1]) {
      glow(0xf3f8ff, side * 0.105, 0.94, -0.845, 0.12, 0.05, 0.03, 0.4, 0, side * -0.25)
      if (!tall) soft(color, side * 0.19, 0.62, -0.3, 0.05, 0.42, 0.56, 0.3)
    }
    return -0.84
  }

  function engine({ bright, exhaust }, near) {
    const metal = bright ? 0xa9afb5 : iron
    soft(metal, 0, 0.43, 0.02, 0.3, 0.26, 0.42)
    soft(ink, 0, 0.62, -0.08, 0.2, 0.24, 0.24, -0.25)
    if (near) for (let i = 0; i < 4; i++) box(bright ? chrome : 0x565c64, 0, 0.55 + i * 0.045, -0.09, 0.24, 0.012, 0.27, -0.25)
    rod(iron, 0, 0.98, -0.46, 0, 0.34, -0.2, 0.05)
    rod(iron, 0, 0.72, 0.1, 0, 0.36, 0.24, 0.05)
    const pipe = bright ? chrome : 0x6d7278
    rod(pipe, 0.08, 0.56, -0.2, 0.13, 0.3, -0.18, 0.04)
    if (exhaust === 'high') {
      rod(pipe, 0.13, 0.32, -0.16, 0.17, 0.62, 0.3, 0.04)
      rod(ink, 0.18, 0.64, 0.3, 0.19, 0.78, 0.74, 0.095)
      return
    }
    const end = { low: 0.72, short: 0.34, long: 0.96 }[exhaust]
    rod(pipe, 0.13, 0.29, -0.18, 0.17, 0.27, 0.22, 0.045)
    rod(bright ? chrome : ink, 0.18, 0.27, 0.2, 0.2, exhaust === 'long' ? 0.31 : 0.42, end, 0.095)
  }

  function chassis({ wheel, base }, near) {
    for (const side of [-1, 1]) {
      rod(chrome, side * 0.085, wheel, -base, side * 0.085, 0.98, -0.47, 0.045)
      rod(iron, side * 0.085, wheel, base, side * 0.09, 0.42, 0.18, 0.05)
      if (near) {
        rod(iron, side * 0.1, wheel + 0.06, base - 0.04, side * 0.1, 0.74, 0.42, 0.045)
        rod(iron, side * 0.12, 0.33, 0.08, side * 0.27, 0.33, 0.08, 0.035)
      }
    }
  }

  function tailpiece({ tail, bright, wheel, base }, color, near) {
    if (tail === 'retro') {
      soft(leather, 0, 0.87, 0.06, 0.34, 0.11, 0.4)
      soft(leather, 0, 0.9, 0.48, 0.28, 0.1, 0.34)
      soft(color, 0, wheel * 2 + 0.02, base + 0.06, 0.2, 0.06, 0.52, 0.25)
      return [0.76, base + 0.29]
    }
    if (tail === 'kicked') {
      soft(leather, 0, 0.87, 0.1, 0.3, 0.1, 0.44)
      soft(color, 0, 0.93, 0.55, 0.23, 0.14, 0.5, -0.32)
      soft(leather, 0, 0.99, 0.46, 0.2, 0.07, 0.28, -0.25)
      if (near) rod(ink, 0, 0.9, 0.68, 0, 0.66, 0.86, 0.04)
      return [1.0, 0.8]
    }
    soft(leather, 0, 0.88, 0.24, 0.3, 0.11, 0.78)
    soft(color, 0, 0.8, 0.42, 0.24, 0.11, 0.56, -0.1)
    for (const side of [-1, 1]) rod(bright ? chrome : iron, side * 0.13, 0.86, 0.5, side * 0.11, 0.9, 0.86, 0.025)
    box(iron, 0, 0.91, 0.76, 0.26, 0.02, 0.24)
    if (tail === 'cases')
      for (const side of [-1, 1]) {
        soft(0x23262b, side * 0.32, 0.74, 0.56, 0.2, 0.36, 0.46)
        box(0x9ba1a7, side * 0.425, 0.74, 0.56, 0.012, 0.05, 0.36)
      }
    return [0.82, 0.86]
  }

  function motorbike(spec, color, near) {
    const { wheel, base, tank, shrouds, highFender, front, bright } = spec
    engine(spec, near)
    chassis(spec, near)
    const [wide, high, long] = tank
    soft(color, 0, 0.86, -0.24, wide, high, long, 0.14)
    if (bright) for (const side of [-1, 1]) orb(0xe7dcc0, side * (wide / 2 - 0.012), 0.87, -0.26, 0.04, 0.13, 0.24)
    if (shrouds) for (const side of [-1, 1]) soft(color, side * 0.21, 0.76, -0.42, 0.06, 0.26, 0.34, 0.5)
    soft(highFender ? color : front === 'round' ? color : ink, 0, highFender ? wheel * 2 + 0.17 : wheel * 2 + 0.025, highFender ? -base - 0.06 : -base, 0.13, 0.035, highFender ? 0.62 : 0.4, highFender ? 0.08 : 0)
    if (near) soft(ink, 0, 1.13, -0.56, 0.18, 0.1, 0.07, 0.7)
    handlebars(bright, near, true)
    const nose = headlight(front, color, bright)
    return { nose, tail: tailpiece(spec, color, near) }
  }

  function scooter({ base, bright }, color, near) {
    const lining = bright ? color : 0x2a2d33
    soft(color, 0, 0.66, -0.4, 0.42, 0.66, 0.08, 0.2)
    soft(lining, 0, 0.62, -0.34, 0.36, 0.52, 0.05, 0.2)
    soft(ink, 0, 0.31, -0.08, 0.36, 0.07, 0.56)
    soft(color, 0, 0.52, -base, 0.17, 0.12, 0.42)
    soft(color, 0, 0.56, 0.44, 0.38, 0.42, 0.78, -0.06)
    if (bright) for (const side of [-1, 1]) orb(color, side * 0.16, 0.53, 0.52, 0.2, 0.4, 0.6)
    soft(leather, 0, 0.84, 0.32, 0.33, 0.13, 0.78)
    for (const side of [-1, 1]) rod(iron, side * 0.06, 0.24, -base, side * 0.05, 0.7, -0.44, 0.04)
    soft(color, 0, 1.12, -0.47, 0.26, 0.17, 0.19, 0.2)
    handlebars(bright, near, true)
    if (bright) {
      orb(chrome, 0, 1.13, -0.56, 0.17, 0.17, 0.1)
      orb(0xfff5cd, 0, 1.13, -0.585, 0.13, 0.13, 0.08)
    } else for (const side of [-1, 1]) glow(0xf3f8ff, side * 0.09, 0.82, -0.49, 0.11, 0.06, 0.03, 0.2, 0, side * -0.4)
    rod(ink, 0.16, 0.3, 0.36, 0.18, 0.36, 0.84, 0.09)
    return { nose: -0.6, tail: [0.66, 0.85] }
  }

  return (a, { near, braking, indicating }) => {
    const spec = rides[rideOf(a)]
    const color = paintOfRide(a)
    wheels(spec, near)
    const {
      nose,
      tail: [high, back],
    } = (spec.scooter ? scooter : motorbike)(spec, color, near)
    glow(braking ? 0xff3022 : 0xb8222a, 0, high, back + 0.03, 0.16, 0.06, 0.035)
    box(0xf4f2e8, 0, high - 0.17, back + 0.04, 0.2, 0.13, 0.012, 0.25)
    for (const side of [-1, 1]) {
      const tone = indicating(side) ? 0xff9d1c : 0x9a5a1e
      if (!near && tone !== 0xff9d1c) continue
      glow(tone, side * 0.19, 0.95, nose + 0.12, 0.07, 0.035, 0.04)
      glow(tone, side * 0.17, high - 0.02, back, 0.07, 0.035, 0.04)
    }
  }
}
