import * as T from 'three'
import { dogSpot } from './elbow-room.js'
import { breedOf } from './breeds.js'

const tails = {
  down: { reach: 0.24, rise: 0.02, sag: 0.19, thick: 1 }, low: { reach: 0.17, rise: -0.27, sag: 0.05, thick: 0.7 },
  sabre: { reach: 0.13, rise: 0.21, sag: 0.06, thick: 0.85 }, plume: { reach: 0.26, rise: -0.06, sag: 0.2, thick: 1.9 },
  docked: { reach: 0.05, rise: 0.055, sag: 0, thick: 0.95 }, pompom: { reach: 0.07, rise: 0.15, sag: 0, thick: 0.6 }, curl: { curled: true, thick: 1.25 },
}
const eyesDark = 0x151311
const collars = [0xc6352f, 0x32729c, 0x167564, 0x95457f, 0xef811c]

function torso() {
  const positions = [], base = [], saddle = []
  const rings = [
    [-0.5, 0, 0, 0], [-0.46, 0.074, 0.11, -0.105], [-0.33, 0.116, 0.143, -0.157],
    [-0.13, 0.114, 0.13, -0.147], [0.08, 0.093, 0.12, -0.089], [0.21, 0.087, 0.12, -0.06],
    [0.34, 0.107, 0.129, -0.078], [0.45, 0.09, 0.097, -0.063], [0.5, 0, 0.03, 0.03],
  ]
  for (const [i, [z, width, top, bottom]] of rings.entries()) {
    for (let j = 0; j < 12; j++) {
      const a = j * Math.PI / 6
      const v = positions.length / 3, w = j === 11 ? v - 11 : v + 1
      positions.push(width * Math.cos(a), (top + bottom + (top - bottom) * Math.sin(a)) / 2, z)
      if (!i) continue
      const topCoat = i >= 3 && i <= 6 && j < 6
      const edge = j === 0 || j === 5
      const first = topCoat && !(edge && i === 3) ? saddle : base
      const second = topCoat && !(edge && i === 6) ? saddle : base
      first.push(v - 12, w - 12, j === 5 ? w : v)
      second.push((j === 5 ? v : w) - 12, w, v)
    }
  }
  const body = new T.BufferGeometry()
  body.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  body.setIndex([...base, ...saddle])
  body.computeVertexNormals()
  return [body.setIndex(base), body.clone().setIndex(saddle)]
}

const curl = [[0, 0, 0], [0.02, 0.1, 0.05], [0.02, 0.18, -0.005], [-0.015, 0.15, -0.085], [-0.03, 0.075, -0.075]]

function coatPainter(breed, { oval, y, front, rear, length }) {
  const { fur, bib, girth, coat, spots, brindle, wrinkles } = breed
  const flank = 0.105 * girth
  return () => {
    const middle = (front + rear) / 2
    if (coat === 'feathered') {
      oval(fur, 0, y - 0.05, middle, 0.235 * girth, 0.29, length * 0.92)
      oval(bib ?? fur, 0, y - 0.06, front - 0.045, 0.2 * girth, 0.33, 0.2, -0.2)
      oval(fur, 0, y - 0.06, rear + 0.02, 0.23 * girth, 0.31, 0.17, 0.15)
    }
    if (coat === 'long') {
      oval(fur, 0, y - 0.075, middle, 0.285 * girth, 0.36, length * 1.02)
      oval(bib ?? fur, 0, y - 0.09, front - 0.03, 0.255 * girth, 0.38, 0.24)
      oval(fur, 0, y - 0.09, rear, 0.265 * girth, 0.38, 0.25)
    }
    if (coat === 'fluffy' || coat === 'dense') {
      const puff = coat === 'fluffy' ? 1.5 : 1.12
      oval(bib ?? fur, 0, y + 0.05, front - 0.05, 0.27 * girth * puff, 0.31 * puff, 0.22 * puff)
      oval(fur, 0, y + 0.01, rear - 0.02, 0.24 * girth * puff, 0.27 * puff, 0.24)
    }
    if (coat === 'curly')
      for (let i = 0; i < 15; i++) {
        const a = i * 2.4, z = front - 0.03 + (rear - front) * ((i % 5) / 4)
        oval(fur, Math.cos(a) * flank * 0.75, y + 0.01 + Math.sin(a) * 0.085, z, 0.12)
      }
    if (coat === 'wiry')
      for (const side of [-1, 1]) for (let i = 0; i < 4; i++) oval(fur, side * flank * 0.7, y - 0.075, front + (rear - front) * (i / 3), 0.09, 0.15, 0.13)
    if (spots || brindle)
      for (let i = 0; i < 24; i++) {
        const a = fractionOf(i * 0.7548) * 5 - 0.94, z = front - 0.05 + (rear - front + 0.08) * fractionOf(i * 0.5698)
        const wide = brindle ? 0.018 : 0.035 + fractionOf(i * 0.31) * 0.03
        oval(spots ?? brindle, Math.cos(a) * flank * 0.9, y + 0.005 + Math.sin(a) * 0.112, z, 0.045, brindle ? 0.1 : wide, wide)
      }
    if (wrinkles) for (let i = 0; i < 3; i++) oval(fur, 0, y + 0.115 + i * 0.03, front - 0.02 - i * 0.055, 0.22, 0.05, 0.075, -0.5)
  }
}

const fractionOf = (value) => value - Math.floor(value)

function drawEar(breed, { oval, ear }, side, head, nose, skull) {
  const color = breed.ears
  const at = side * 0.063 * skull, top = head + 0.095 * skull
  const styles = {
    up: () => ear(color, at, top - 0.004, nose + 0.022, 0.1, 0.112, 0.07, 0.12, 0, -side * 0.26),
    bat: () => ear(color, side * 0.075 * skull, top + 0.008, nose + 0.02, 0.12, 0.145, 0.06, 0.06, 0, -side * 0.36),
    tipped: () => {
      ear(color, at, top, nose + 0.022, 0.1, 0.11, 0.075, 0.12, 0, -side * 0.35)
      oval(color, side * 0.088 * skull, top + 0.032, nose - 0.012, 0.055, 0.035, 0.075, 0.5, 0, -side * 0.3)
    },
    fold: () => {
      oval(color, side * 0.078 * skull, top - 0.012, nose + 0.014, 0.075, 0.05, 0.075, 0.2, 0, -side * 0.5)
      oval(color, side * 0.1 * skull, top - 0.052, nose - 0.01, 0.035, 0.085, 0.08, 0.35, 0, side * 0.22)
    },
    rose: () => oval(color, side * 0.085 * skull, top - 0.02, nose + 0.05, 0.045, 0.05, 0.11, 0.35, 0, side * 0.4),
    drop: () => oval(color, side * 0.099 * skull, head + 0.012, nose + 0.026, 0.05, 0.155, 0.105, -0.24, 0, side * 0.2),
    long: () => oval(color, side * 0.103 * skull, head - 0.035, nose + 0.03, 0.045, 0.225, 0.115, -0.12, 0, side * 0.14),
    puffy: () => {
      oval(color, side * 0.1 * skull, head + 0.035, nose + 0.024, 0.085, 0.13, 0.11, 0, 0, side * 0.2)
      oval(color, side * 0.117 * skull, head - 0.045, nose + 0.024, 0.09, 0.14, 0.115)
    },
  }
  styles[breed.ear]()
}

export function dogs({ batch, root, place, orb, bead, rod, tire, shade }) {
  const [body, back] = torso().map((part) => batch(part, 96))
  const ear = batch(new T.ConeGeometry(0.5, 1, 8), 192)
  const taper = batch(new T.LatheGeometry([
    [0, -0.5], [0.27, -0.46], [0.35, -0.38], [0.49, 0.14], [0.5, 0.33], [0.4, 0.45], [0, 0.5],
  ].map(([x, y]) => new T.Vector2(x, y)), 8), 1024)
  const grip = new T.Vector3(), inverse = new T.Matrix4()

  return function dog(p, step, level, time, hand) {
    const seed = Math.abs(p.seed)
    const breed = breedOf(seed)
    const { fur, muzzle, bib, patch, saddle, height, length, size, girth, bone, snout, skull, socks, face, brows, beard, blaze, coat } = breed
    const shaggy = coat === 'long' || coat === 'fluffy' ? 1.35 : coat === 'curly' ? 1.25 : 1
    const scale = size * (0.94 + (seed % 0.12))
    const collar = collars[Math.floor(seed * 7.17) % collars.length]
    const moving = p.motion ?? (p.idle ? 0 : 1)
    if (hand) grip.set(...hand).applyMatrix4(root.matrix)
    place(dogSpot(p), p.yaw, scale, p.ground ?? 0)
    const stride = 0.68 * Math.sqrt(height / 0.4)
    const phase = step / (5 * scale * stride) + seed
    const y = height + 0.012 * Math.sin(phase * Math.PI * 4) * moving
    const front = -length * 0.31, rear = length * 0.32
    const oval = level ? orb : bead
    function segment(color, x, y, z, v, w, width, depth = width, endX = x) {
      const draw = level ? taper : bead
      const length = Math.hypot(v - y, w - z, endX - x)
      draw(color, (x + endX) / 2, (y + v) / 2, (z + w) / 2, width, length + width * 0.72, depth,
        Math.atan2(z - w, y - v), 0, Math.asin((endX - x) / length))
    }
    function leg(side, back) {
      const x = side * 0.073 * Math.sqrt(girth), z = back ? rear : front
      const t = (phase + (side > 0 ? 0.5 : 0) + (back ? 0.39 : 0)) % 1
      const travel = (t < 0.5 ? t - 0.25 : Math.cos((t - 0.5) * Math.PI * 2) / 4) * stride * moving
      const lift = t < 0.5 ? 0 : -0.06 * Math.sin(t * Math.PI * 2) * moving
      const foot = z + travel + (back ? 0.047 : 0)
      if (!level) return segment(fur, x, y, z, 0.02 + lift, foot, 0.068 * bone)
      const knee = z + travel * 0.43 + (back ? -0.044 : 0.024) - lift * 0.35
      const h = y * 0.59 + lift * 0.58
      segment(fur, x, y + 0.024, z, h, knee, (back ? 0.107 : 0.087) * bone * shaggy, (back ? 0.148 : 0.104) * bone * shaggy)
      const ankle = foot + (back ? 0.024 : 0.005) + lift * 0.34
      const a = y * (back ? 0.31 : 0.21) + lift
      segment(fur, x, h, knee, a, ankle, 0.058 * bone * shaggy)
      segment(socks ?? fur, x, a, ankle, 0.03 + lift, foot, 0.047 * bone * shaggy)
      if (coat === 'curly') oval(fur, x, a - 0.02, ankle, 0.1)
      oval(socks ?? fur, x, 0.026 + lift, foot - 0.017, 0.065 * bone, 0.054, 0.091 * Math.sqrt(bone))
    }

    body(fur, 0, y, 0, girth, Math.sqrt(girth), length)
    back(saddle ?? fur, 0, y, 0, girth, Math.sqrt(girth), length)
    if (level) coatPainter(breed, { oval, y, front, rear, length })()
    segment(fur, 0, y, front, y + 0.172, front - 0.14, 0.18 * girth ** 0.7 * (shaggy > 1 ? 1.15 : 1), 0.21 * girth ** 0.4)
    if (bib) oval(bib, 0, y + 0.017, front - 0.11, 0.157 * girth, 0.265, 0.134, -0.38)
    const head = y + 0.17 + 0.012 * Math.sin(2.6 * time + seed)
    const nose = front - 0.165
    const muzzleLength = 0.185 * snout
    const tip = nose - 0.075 - muzzleLength * 0.62
    oval(face ?? fur, 0, head, nose, 0.195 * skull, 0.198 * skull, 0.215)
    if (face && level > 1) oval(fur, 0, head + 0.05, nose + 0.018, 0.185, 0.14, 0.2)
    oval(muzzle, 0, head - 0.04, nose - 0.062 - muzzleLength * 0.24, 0.112 * skull * (snout < 0.6 ? 1.2 : 1), 0.095 * skull, muzzleLength + 0.035, -0.12)
    if (level > 1) {
      if (blaze) oval(blaze, 0, head + 0.052, nose - 0.062, 0.045, 0.12, 0.09, -0.5)
      if (beard) oval(beard, 0, head - 0.095, nose - 0.075 - muzzleLength * 0.25, 0.115, 0.12, 0.12)
      if (coat === 'curly' || coat === 'long') oval(face ?? fur, 0, head + 0.085, nose + 0.005, 0.17, 0.12, 0.17)
    }
    for (const side of [-1, 1]) {
      if (level) drawEar(breed, { oval, ear }, side, head, nose, skull)
      if (level > 1) {
        if (patch && side > 0) oval(patch, 0.055 * skull, head + 0.024, nose - 0.035, 0.092, 0.122, 0.112)
        const eyeZ = nose - 0.09
        oval(breed.eyes ?? eyesDark, side * 0.056 * skull, head + 0.018, eyeZ, 0.025)
        oval(0xfff9e9, side * 0.053 * skull, head + 0.023, eyeZ - 0.011, 0.006)
        if (brows) oval(brows, side * 0.05 * skull, head + 0.048, eyeZ + 0.002, 0.045, 0.024, 0.03)
      }
      leg(side, false)
      leg(side, true)
    }
    if (level) {
      shade(0x191728, 0, 0.016, 0, 0.39, 1, length * 1.42)
      oval(0x19181b, 0, head - 0.021, tip, 0.05, 0.038, 0.036)
      oval(0x372124, 0, head - 0.066, nose - 0.062 - muzzleLength * 0.26, 0.108 * skull, 0.016, muzzleLength * 0.72, -0.16)
      tire(collar, 0, y + 0.119, front - 0.086, 0.035, 0.215 * girth ** 0.6 * (shaggy > 1 ? 1.12 : 1), 0.2, -0.67, 0, Math.PI / 2)
      if (hand) {
        const { x, y: h, z } = grip.applyMatrix4(inverse.copy(root.matrix).invert())
        const top = y + 0.192
        const mid = (z + front) / 2, low = (h + top) / 2 - 0.084
        rod(collar, x, h, z, x / 2, low, mid, 0.014)
        rod(collar, x / 2, low, mid, 0, top, front - 0.02, 0.014)
      }
    }
    const wag = 0.52 * Math.sin(6.1 * time + seed)
    const rootZ = rear + 0.064
    const rise = y + 0.072
    const tail = tails[breed.tail]
    const last = breed.tip ?? fur
    if (tail.curled) {
      for (let i = 1; i < curl.length; i++) {
        const [u, v, w] = curl[i - 1], [x, h, z] = curl[i]
        const sway = wag * 0.12 * (i / curl.length)
        segment(i === curl.length - 1 ? last : fur, u + sway, rise + v, rootZ + w, rise + h, rootZ + z, 0.075 * tail.thick * (coat === 'smooth' ? 0.6 : 1), 0.075 * tail.thick * (coat === 'smooth' ? 0.6 : 1), x + sway)
      }
      return
    }
    const dx = Math.sin(wag) * tail.reach, dz = Math.cos(wag) * tail.reach
    const tailHeight = (t) => rise + tail.rise * t - tail.sag * t * (1 - t)
    for (let i = 0; i < 3; i++) {
      const a = i / 3, b = (i + 1) / 3
      const thick = (0.066 - a * (tail.thick > 1.5 ? 0.01 : 0.047)) * tail.thick
      segment(i === 2 ? last : fur, dx * a, tailHeight(a), rootZ + dz * a, tailHeight(b), rootZ + dz * b, thick, thick, dx * b)
    }
    if (breed.tail === 'pompom') oval(fur, dx, tailHeight(1) + 0.03, rootZ + dz, 0.11)
  }
}
