export function cityBus(a, { place, box, soft, tire, glow, shade, indicating }) {
  const blue = 0x1b232c,
    glass = 0x1d2c37,
    red = 0xce2a33,
    white = 0xfaf2e8
  place(a, a.yaw)
  shade(0x14182d, 0, 0.04, 0, 3.15, 1, 11.6)
  soft(red, 0, 0.91, 0, 2.48, 1.28, 10.44)
  soft(blue, 0, 1.98, 0, 2.46, 1.69, 10.42)
  soft(red, 0, 2.9, 0, 2.48, 0.42, 10.43)
  soft(0xe9ecee, 0, 3.17, 0.9, 2.02, 0.36, 7.4)
  soft(0xc9ced2, 0, 3.2, -3.9, 1.5, 0.24, 1.2)
  for (const side of [-1, 1]) {
    const end = side * 5.208
    soft(blue, 0, side === 1 ? 2.02 : 1.86, end, 2.34, side === 1 ? 1.5 : 1.92, 0.07)
    box(glass, 0, side === 1 ? 1.9 : 1.72, end * 1.0075, 2.12, side === 1 ? 0.84 : 1.32, 0.02)
    for (let j = 0; j < 13; j++)
      glow(0xffbc3b, -0.78 + 0.13 * j, 2.66, end * 1.006, 0.082, j % 4 === 1 ? 0.09 : 0.16, 0.025)
    box(blue, 0, 0.43, end, 2.37, 0.28, 0.09)
    box(white, 0, 0.63, end, 0.5, 0.15, 0.05)
    for (const k of [-1, 1]) {
      if (indicating(a, k)) glow(0xff9d1c, k * 1.09, side === 1 ? 1.42 : 0.9, end, 0.18, 0.1, 0.1)
      if (side === 1) {
        glow(a.brake ? 0xff311a : 0xa70c19, k * 1.1, 0.98, end, 0.12, 0.62, 0.08)
        continue
      }
      box(0x11161b, k * 0.93, 0.74, end, 0.44, 0.17, 0.08)
      glow(0xf6faff, k * 0.93, 0.8, end * 1.004, 0.42, 0.035, 0.08)
      for (const x of [0.82, 1.03]) glow(0xfff6dc, k * x, 0.72, end * 1.004, 0.13, 0.075, 0.08)
    }
    box(white, 1.238 * side, 0.52, 0.2, 0.03, 0.1, 8.9)
    box(blue, 1.232 * side, 2.02, 0, 0.03, 1.36, 10.1)
    for (let j = 0; j < 7; j++) box(glass, 1.24 * side, 2.02, -4.2 + 1.42 * j, 0.03, 1.22, 1.37)
    for (let j = 0; j < 3; j++) box(white, 1.238 * side, 0.92 + j * 0.11, 2.6 - j * 0.42, 0.03, 0.055, 2.3)
    for (let j = 0; j < 4; j++) box(blue, 1.24 * side, 0.86, 3.35 + j * 0.33, 0.03, 0.29, 0.14)
    for (const z of [-3.06, 3.03]) {
      tire(blue, side * 1.136, 0.486, z, 0.32, 0.975, 0.975)
      tire(0xbec8cb, side * 1.304, 0.486, z, 0.035, 0.63, 0.63)
      tire(blue, side * 1.33, 0.486, z, 0.043, 0.29, 0.29)
    }
    box(blue, side * 1.34, 2.68, -5.2, 0.3, 0.07, 0.1)
    soft(blue, side * 1.45, 2.4, -5.26, 0.17, 0.52, 0.2)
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
