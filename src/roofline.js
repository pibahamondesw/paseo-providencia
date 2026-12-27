import { layerOf, storeysPerLayer } from './facades.js'

const eave = 0.38
const clay = [0x9c5238, 0x8c4732, 0xa9614a, 0x7e4a3a],
  slate = [0x6c6a68, 0x59595b, 0x77726c]

function coverWithTiles(batch, corners, span, rise, tone) {
  const [a, b, c, d] = corners
  batch.face(a, b, c, d, tone)
  const base = storeysPerLayer * layerOf('tiles') + 0.01
  const u = span / 12,
    v = rise / 12
  if (d) batch.uv.splice(-8, 8, 0, base, u, base, u - v, base + v, v, base + v)
  else batch.uv.splice(-6, 6, 0, base, u, base, u / 2, base + v)
}

const isRectangular = (points) =>
  points.every((p, i) => {
    const a = points[(i + 3) % 4],
      c = points[(i + 1) % 4]
    const [ux, uy, vx, vy] = [a.x - p.x, a.y - p.y, c.x - p.x, c.y - p.y]
    return Math.abs(ux * vx + uy * vy) < 0.22 * Math.hypot(ux, uy) * Math.hypot(vx, vy)
  })

export function pitchedRoof(batch, pos, h, { area, seed, dark }) {
  if (pos.length !== 4 || area > 460 || seed % 1 > 0.8 || !isRectangular(pos)) return false
  const long = pos[0].distanceTo(pos[1]) >= pos[1].distanceTo(pos[2]) ? 0 : 1
  const [p, q, r, s] = [0, 1, 2, 3].map((i) => pos[(i + long) % 4])
  const length = p.distanceTo(q),
    wide = q.distanceTo(r)
  const ux = (q.x - p.x) / length,
    uz = (q.y - p.y) / length,
    vx = (r.x - q.x) / wide,
    vz = (r.y - q.y) / wide
  const half = wide / 2 + eave
  const rise = Math.min(3.1, half * 0.56)
  const at = (t, o, y) => [p.x + ux * t + vx * o, y, p.y + uz * t + vz * o]
  const low = h - 0.06
  const inset = Math.min(half, length / 2 + eave - 0.2)
  const corners = [at(-eave, -eave, low), at(length + eave, -eave, low), at(length + eave, wide + eave, low), at(-eave, wide + eave, low)]
  const ridge = [at(inset - eave, wide / 2, low + rise), at(length + eave - inset, wide / 2, low + rise)]
  const tones = dark ? slate : clay
  const tone = tones[Math.floor(seed * 7) % tones.length]
  const slopeLength = Math.hypot(half, rise)
  coverWithTiles(batch, [corners[1], corners[0], ridge[0], ridge[1]], length + 2 * eave, slopeLength, tone)
  coverWithTiles(batch, [corners[3], corners[2], ridge[1], ridge[0]], length + 2 * eave, slopeLength, tone)
  coverWithTiles(batch, [corners[2], corners[1], ridge[1]], 2 * half, slopeLength, tone)
  coverWithTiles(batch, [corners[0], corners[3], ridge[0]], 2 * half, slopeLength, tone)
  return true
}

function band(batch, { at, w }, y, high, out, tone) {
  batch.face(at(w, y, out), at(0, y, out), at(0, y + high, out), at(w, y + high, out), tone)
  batch.face(at(0, y + high, 0), at(w, y + high, 0), at(w, y + high, out), at(0, y + high, out), tone)
  batch.face(at(0, y, 0), at(w, y, 0), at(w, y, out), at(0, y, out), tone)
  for (const end of [0, w]) batch.face(at(end, y, 0), at(end, y, out), at(end, y + high, out), at(end, y + high, 0), tone)
}

export function ledges(batch, wall, { style, h, trim, floors, floorAt }) {
  if (style === 'classic' || style === 'casona') {
    band(batch, wall, h - 0.62, 0.16, 0.14, trim)
    band(batch, wall, h - 0.2, 0.24, 0.32, trim)
    batch.face(wall.at(wall.w, h, 0.05), wall.at(0, h, 0.05), wall.at(0, h + 0.55, 0.05), wall.at(wall.w, h + 0.55, 0.05), trim)
    if (floors > 1 && floorAt) band(batch, wall, floorAt(1) - 0.1, 0.18, 0.16, trim)
    return
  }
  band(batch, wall, h - 0.3, 0.38, 0.08, trim)
  if (floors > 1 && floorAt && style === 'brick') for (let floor = 1; floor < floors; floor++) band(batch, wall, floorAt(floor) - 0.08, 0.16, 0.05, trim)
}
