export function cityBus(a, { place, box, soft, tire, glow, shade }) {
  const blue = 0x273544,
    glass = 0x284959,
    red = 0xce2a33,
    white = 0xfaf2e8
  place(a, a.yaw)
  shade(0x14182d, 0, 0.04, 0, 3.15, 1, 11.6)
  soft(red, 0, 0.91, 0, 2.48, 1.28, 10.44)
  soft(blue, 0, 1.98, 0, 2.46, 1.69, 10.42)
  soft(white, 0, 2.91, 0, 2.48, 0.36, 10.43)
  soft(0xa1b2b8, 0, 3.14, 1.02, 1.85, 0.3, 4.5)
  for (const side of [-1, 1]) {
    const end = side * 5.208
    box(glass, 0, 1.86, end, 2.19, side === 1 ? 0.93 : 1.33, 0.037)
    box(blue, 0, 2.66, end, 2.1, 0.34, 0.04)
    for (let j = 0; j < 13; j++)
      glow(0xffbc3b, -0.78 + 0.13 * j, 2.66, end * 1.006, 0.082, j % 4 === 1 ? 0.09 : 0.16, 0.025)
    box(blue, 0, 0.43, end, 2.37, 0.28, 0.09)
    box(white, 0, 0.63, end, 0.5, 0.15, 0.05)
    for (const k of [-1, 1])
      glow(side === 1 ? (a.brake ? 0xff311a : 0xa70c19) : 0xfff4d0, k * 1.01, 0.79, end, 0.24, 0.28, 0.08)
    box(white, 1.236 * side, 1.15, 0, 0.03, 0.2, 10.22)
    for (let j = 0; j < 8; j++) box(glass, 1.23 * side, 2.05, -4.37 + 1.25 * j, 0.03, 1.13, 1.16)
    for (let j = 0; j < 4; j++) box(blue, 1.24 * side, 0.86, 3.35 + j * 0.33, 0.03, 0.29, 0.14)
    for (const z of [-3.06, 3.03]) {
      tire(blue, side * 1.136, 0.486, z, 0.32, 0.975, 0.975)
      tire(0xbec8cb, side * 1.304, 0.486, z, 0.035, 0.63, 0.63)
      tire(blue, side * 1.33, 0.486, z, 0.043, 0.29, 0.29)
    }
    box(blue, side * 1.36, 2.17, -4.92, 0.35, 0.105, 0.14)
    box(blue, side * 1.54, 2.02, -4.9, 0.16, 0.43, 0.23)
  }
  for (const z of [-4.14, 1.17]) {
    box(0x111827, 1.258, 1.5, z, 0.05, 2.28, 1.33)
    for (const side of [-1, 1]) {
      const center = z + side * (0.31 + (a.doors || 0) * 0.52)
      box(blue, 1.3, 1.51, center, 0.04, 2.17, 0.606)
      box(glass, 1.33, 1.56, center, 0.018, 1.89, 0.49)
      box(0xffbf41, 1.35, 1.39, center, 0.019, 0.069, 0.52)
    }
  }
}
