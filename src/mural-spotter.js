import { muralEnds, murals } from './murals.js'

const lookTime = 0.7
const farthest = 130
const obliquest = 0.2

const reachOf = ({ width, height }) => Math.min(farthest, 22 + Math.max(width, height) * 2.6)

const eyeLevel = 1.5

export function isClear({ x, z }, [u, v], top, hides) {
  const length = Math.hypot(u - x, v - z)
  const steps = Math.ceil(length / 1.5)
  for (let i = 1; i < steps; i++) {
    const t = i / steps
    if (hides({ x: x + (u - x) * t, z: z + (v - z) * t }, eyeLevel + (top - eyeLevel) * t)) return false
  }
  return true
}

export function canSee(eye, mural, hides) {
  const [dx, dz] = [mural.x - eye.x, mural.z - eye.z]
  const distance = Math.hypot(dx, dz)
  if (distance > reachOf(mural)) return false
  if (-(dx * mural.nx + dz * mural.nz) < distance * obliquest) return false
  if ((dx * eye.dx + dz * eye.dz) / distance < Math.cos(eye.halfView * 0.9)) return false
  const middle = Math.max(eyeLevel, mural.bottom + mural.height * 0.6)
  const inFront = ([x, z]) => [x + mural.nx * 0.7, z + mural.nz * 0.7]
  return [[mural.x, mural.z], ...muralEnds(mural, -mural.width * 0.2)].filter((point) => isClear(eye, inFront(point), middle, hides)).length > 1
}

export function muralSpotter(hides, onSight) {
  const watched = new Map()
  let pause = 0
  return (eye, elapsed, seen) => {
    pause += elapsed
    if (pause < 0.2) return
    for (const mural of murals) {
      if (seen.includes(mural.id)) continue
      const time = canSee(eye, mural, hides) ? (watched.get(mural.id) ?? 0) + pause : 0
      watched.set(mural.id, time)
      if (time >= lookTime) onSight(mural)
    }
    pause = 0
  }
}
