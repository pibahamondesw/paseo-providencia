const corners = 6

export function hullColumns({ front, rear, half, corner, pitch = 0.71 }) {
  const arc = Array.from({ length: corners }, (_, i) => {
    const a = (i / (corners - 1)) * (Math.PI / 2)
    return { x: half - corner + corner * Math.sin(a), depth: 0.07 + corner * (1 - Math.cos(a)), end: Math.cos(a) }
  })
  const face = [0, 0.3, 0.6].map((x) => ({ x: x * (half / 1.25), depth: 0.07 * (x / 0.95) ** 2, end: 1 }))
  const nose = [...face, ...arc]
  const sides = []
  for (let z = front + 0.8 * pitch; z < rear - 0.7 * pitch; z += pitch) if (z > front + 0.1 + corner && z < rear - 0.1 - corner) sides.push({ x: half, z, end: 0 })
  return [
    ...nose.map(({ x, depth, end }) => ({ x, z: front + depth, end })),
    ...sides,
    ...nose.map(({ x, depth, end }) => ({ x, z: rear - depth, end: -end })).reverse(),
  ]
}

export function roundedHull(s, shape) {
  const { half, front, rear, levels, roof, leanFront = () => 0, leanRear = () => 0 } = shape
  const columns = hullColumns(shape)
  const middle = (front + rear) / 2
  const surfaceAt = ({ x, z, end }, y, inset) => {
    const lean = end > 0 ? leanFront(y) * end : leanRear(y) * end
    return [x * (1 - inset / half), y, z - Math.sign(z - middle) * Math.abs(end) * inset + lean]
  }
  for (const side of [1, -1]) {
    const rows = columns.map((column) => levels.map(([y, inset]) => surfaceAt(column, y, inset)).map(([x, y, z]) => [x * side, y, z]))
    s.grid(
      rows,
      (i, j) => {
        const end = (columns[i].end + columns[i + 1].end) / 2
        const [, , flank, face, back] = levels[j]
        return end > 0.55 ? face : end < -0.55 ? back : flank
      },
      side < 0,
    )
  }
  const [height, inset] = levels.at(-1)
  const spans = [-1, -0.6, 0, 0.6, 1]
  s.grid(
    columns.map((column) => {
      const [x, y, z] = surfaceAt(column, height, inset)
      return spans.map((u) => [u * x, y + 0.045 * (1 - u * u), z])
    }),
    () => roof,
    true,
  )
}
