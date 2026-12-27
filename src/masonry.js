import { point } from './rules.js'

export function spun(batch, x, z, profile, color, sides = 10) {
  const at = (i, [radius, y]) => {
    const angle = (i * Math.PI * 2) / sides
    return [x + Math.sin(angle) * radius, y, z + Math.cos(angle) * radius]
  }
  for (let ring = 1; ring < profile.length; ring++)
    for (let i = 0; i < sides; i++) batch.face(at(i, profile[ring - 1]), at(i + 1, profile[ring - 1]), at(i + 1, profile[ring]), at(i, profile[ring]), color)
}

const archPoints = (wide, spring, base, steps = 10) => [
  [-wide / 2, base],
  [wide / 2, base],
  ...Array.from({ length: steps + 1 }, (_, i) => {
    const angle = (i * Math.PI) / steps
    return [(Math.cos(angle) * wide) / 2, spring + (Math.sin(angle) * wide) / 2]
  }),
]

export function mason(batches, wall) {
  const { solid, lights } = batches
  const at = (t, y, out) => {
    const p = point(wall, out, t)
    return [p.x, y, p.z]
  }
  const block = (t, out, y, w, h, d, color, batch = solid) => {
    const [x, , z] = at(t, 0, out)
    batch.block(x, y, z, w, h, d, color, wall.yaw)
  }
  const shape = (points, out, color, batch = solid) => {
    for (let i = 2; i < points.length; i++) batch.face(at(...points[0], out), at(...points[i - 1], out), at(...points[i], out), null, color)
  }
  const extrude = (points, from, to, color) => {
    shape(points, to, color)
    points.forEach((p, i) => {
      const q = points[(i + 1) % points.length]
      solid.face(at(...p, from), at(...q, from), at(...q, to), at(...p, to), color)
    })
  }
  const arch = (t, { wide, spring, base = 0.16, out, trim, fill, border = 0.22 }) => {
    const move = (points) => points.map(([u, y]) => [u + t, y])
    shape(move(archPoints(wide + border * 2, spring, base)), out, trim)
    shape(move(archPoints(wide, spring, base)), out + 0.02, fill)
  }
  const round = (t, y, radius, out, color, sides = 16) =>
    shape(Array.from({ length: sides }, (_, i) => [t + Math.cos((i * Math.PI * 2) / sides) * radius, y + Math.sin((i * Math.PI * 2) / sides) * radius]), out, color)
  const column = (t, out, y, h, radius, color) => {
    const [x, , z] = at(t, 0, out)
    spun(solid, x, z, [[radius * 1.35, y], [radius * 1.35, y + 0.18], [radius, y + 0.3], [radius * 0.88, y + h - 0.3], [radius * 1.3, y + h - 0.14], [radius * 1.3, y + h]], color, 12)
  }
  const turned = (t, out, y, profile, color) => {
    const [x, , z] = at(t, 0, out)
    spun(solid, x, z, profile.map(([radius, high]) => [radius, y + high]), color, 14)
  }
  const pyramid = (t, out, y, side, h, color) => {
    const base = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => at(t + (a * side) / 2, y, out + (b * side) / 2))
    base.forEach((p, i) => solid.face(p, base[(i + 1) % 4], at(t, y + h, out), null, color))
  }
  return { at, block, shape, extrude, arch, round, column, turned, pyramid, solid, lights }
}
