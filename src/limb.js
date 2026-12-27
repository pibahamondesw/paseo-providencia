export function limb(batch, [ax, ay, az], [bx, by, bz], bottom, top, color, sides = 5) {
  const ring = (x, y, z, radius) =>
    Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2
      return [x + Math.sin(a) * radius, y, z + Math.cos(a) * radius]
    })
  const low = ring(ax, ay, az, bottom),
    high = ring(bx, by, bz, top)
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides
    batch.face(low[i], low[j], high[j], high[i], color)
  }
}
