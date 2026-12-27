import { roundedHull } from './hull.js'

const red = { color: 0xffffff, paint: 1, shine: 0.18 },
  steel = { color: 0xb4bac0, shine: 0.3 },
  white = { color: 0xf1f1ec, shine: 0.12 },
  yellow = { color: 0xd9e03a, shine: 0.25 },
  dark = { color: 0x15181d, shine: 0.1 },
  glass = { color: 0x16212a, shine: 0.42 },
  chrome = { color: 0xc9ced4, shine: 0.55 },
  plate = { color: 0xf4f2e8, shine: 0.05 }

const spec = { length: 8.2, width: 2.5, height: 3.05, crest: 0.08, deck: 1 }
const frame = { front: -4.1, half: 1.25, wheel: 0.5, axleFront: -2.75, axleRear: 2.1, nose: 1.15, belt: 1.5, clear: 0.42 }

function cab(s) {
  roundedHull(s, {
    front: -4.08,
    rear: -1.9,
    half: 1.24,
    corner: 0.24,
    pitch: 0.5,
    levels: [
      [0.4, 0.04, dark, dark, dark],
      [0.5, 0, white, white, dark],
      [0.82, 0, white, white, dark],
      [0.9, 0, red, red, red],
      [1.52, 0, red, dark, red],
      [1.62, 0, glass, glass, red],
      [2.48, 0.05, red, red, red],
      [2.7, 0.09, red, red, red],
      [2.84, 0.22],
    ],
    roof: red,
    leanFront: (y) => 0.2 * Math.max(0, y - 1.5),
  })
  for (const side of [-1, 1]) {
    for (const z of [-3.62, -2.74, -1.96]) s.box(side * 1.226, 2.02, z, 0.05, 0.98, z === -2.74 ? 0.12 : 0.1, red)
    for (const z of [-3.62, -2.74, -1.96]) s.box(side * 1.243, 1.45, z, 0.008, 1.9, 0.014, dark)
    for (const z of [-2.9, -2.1]) s.box(side * 1.26, 1.42, z, 0.03, 0.04, 0.16, chrome)
    s.box(side * 1.18, 0.46, -3.35, 0.24, 0.05, 0.62, steel)
    s.box(side * 0.86, 1.06, -4.07, 0.5, 0.26, 0.08, dark)
    for (const x of [0.74, 0.96]) s.box(side * x, 1.06, -4.1, 0.17, 0.17, 0.06, { color: 0xf5f3ea, shine: 0.6 })
    s.box(side * 1.5, 2.18, -3.9, 0.17, 0.52, 0.13, dark)
    s.box(side * 1.36, 2.4, -3.86, 0.26, 0.035, 0.04, dark)
    s.box(side * 1.5, 2.18, -3.83, 0.13, 0.44, 0.01, { color: 0x5d6a72, shine: 0.7 })
  }
  s.box(0, 1.17, -4.09, 1.06, 0.34, 0.05, dark)
  for (let i = 0; i < 3; i++) s.box(0, 1.07 + i * 0.1, -4.12, 1.0, 0.018, 0.02, chrome)
  s.box(0, 0.66, -4.1, 0.42, 0.13, 0.04, plate)
  for (const x of [-0.45, 0.4]) s.box(x, 1.66, -4.06, 0.66, 0.025, 0.03, dark, 0.2)
  s.box(0, 2.95, -3, 1.9, 0.12, 0.34, dark)
}

function superstructure(s) {
  roundedHull(s, {
    front: -1.84,
    rear: 4.08,
    half: 1.25,
    corner: 0.07,
    levels: [
      [0.5, 0.03, dark, dark, dark],
      [0.6, 0, white, dark, white],
      [0.86, 0, red, red, red],
      [1.1, 0, yellow, red, yellow],
      [1.17, 0, white, red, white],
      [1.38, 0, red, red, red],
      [2.72, 0, white, white, white],
      [2.9, 0.01, steel, steel, steel],
      [2.94, 0.05],
    ],
    roof: { color: 0x9aa0a6, shine: 0.1 },
  })
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const z = -1.05 + i * 1.4
      const low = i === 2 ? 1.44 : 1.42
      s.box(side * 1.252, (low + 2.68) / 2, z, 0.012, 2.68 - low, 1.28, dark)
      for (let j = 0; j < 11; j++) s.box(side * 1.262, low + 0.07 + j * 0.112, z, 0.016, 0.1, 1.2, { ...steel, shine: 0.22 })
      s.box(side * 1.276, low + 0.07, z, 0.02, 0.03, 0.5, chrome)
    }
    s.box(side * 1.255, 1.27, 1.1, 0.008, 0.2, 5.7, { color: 0xc3211c, shine: 0.12 })
    s.box(side * 1.1, 1.62, 4.09, 0.12, 0.62, 0.05, dark)
    s.box(side * 0.34, 3.32, 0.5, 0.06, 0.09, 7.1, steel)
    for (let i = 0; i < 8; i++) s.box(side * (0.16 + i * 0.13), 0.73, 4.1, 0.075, 0.24, 0.02, i % 2 ? { color: 0xc3211c, shine: 0.2 } : yellow)
  }
  for (let i = 0; i < 11; i++) s.box(0, 1.5 + i * 0.105, 4.09, 1.5, 0.095, 0.03, { ...steel, shine: 0.22 })
  s.box(0, 0.98, 4.1, 0.42, 0.13, 0.02, plate)
  for (let i = 0; i < 18; i++) s.box(0, 3.32, -2.9 + i * 0.4, 0.66, 0.04, 0.04, steel)
  for (const z of [-1.4, 2.6]) for (const side of [-1, 1]) s.box(side * 0.34, 3.12, z, 0.06, 0.36, 0.06, steel)
  s.box(0, 3.06, 3.4, 0.7, 0.22, 0.6, dark)
}

export function fireEngineBody(s) {
  cab(s)
  superstructure(s)
  s.box(0, 0.62, 0, 2.0, 0.36, 7.4, dark)
  for (const side of [-1, 1])
    for (const z of [frame.axleFront, frame.axleRear]) {
      s.disc(side * 1.258, 0.55, z, 0.64, side, { color: 0x08090b, shine: 0 }, 24)
      s.wheel(side * 1.15, frame.wheel, z, frame.wheel, 0.3, side, z < 0, { count: 10, width: 0.2, gap: 0, tone: 0xa9afb5, rubber: 0x141518 })
    }
  return { parts: s.parts, spec, frame }
}
