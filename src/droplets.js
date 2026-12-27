import * as T from 'three'
import { clamp, randomSource } from './drive.js'
import { skyline } from './fleet.js'

const cell = 0.045
const columns = 56,
  rows = 124
const gravity = 9.81
const capacity = 850
const edge = 0.16
const westmost = (-columns * cell) / 2,
  frontmost = (-rows * cell) / 2

export function bodySurface(triangles) {
  const heights = new Float32Array(columns * rows).fill(-1)
  const lift = (x, y, z) => {
    const i = Math.floor((x - westmost) / cell),
      j = Math.floor((z - frontmost) / cell)
    if (i < 0 || j < 0 || i >= columns || j >= rows) return
    const k = j * columns + i
    if (y > heights[k]) heights[k] = y
  }
  for (const [a, b, c] of triangles) {
    const span = Math.max(Math.hypot(b[0] - a[0], b[2] - a[2]), Math.hypot(c[0] - a[0], c[2] - a[2]))
    const steps = Math.min(90, Math.max(1, Math.ceil((span / cell) * 2)))
    for (let i = 0; i <= steps; i++)
      for (let j = 0; j <= steps - i; j++) {
        const u = i / steps,
          v = j / steps
        lift(...[0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * u + (c[k] - a[k]) * v))
      }
  }
  const at = (i, j) => (i < 0 || j < 0 || i >= columns || j >= rows ? -1 : heights[j * columns + i])
  const heightAt = (x, z) => {
    const u = (x - westmost) / cell - 0.5,
      v = (z - frontmost) / cell - 0.5
    const i = Math.floor(u),
      j = Math.floor(v)
    const corners = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)]
    const top = Math.max(...corners)
    if (Math.min(...corners) < top - edge * 2) return top
    const s = u - i,
      t = v - j
    return (corners[0] * (1 - s) + corners[1] * s) * (1 - t) + (corners[2] * (1 - s) + corners[3] * s) * t
  }
  const exposed = []
  for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) if (at(i, j) > 0.45) exposed.push([westmost + (i + 0.5) * cell, frontmost + (j + 0.5) * cell])
  return {
    exposed,
    heightAt,
    slopeAt(x, z) {
      const step = cell
      const incline = (a, b) => clamp((a - b) / (2 * step), -4, 4)
      return [incline(heightAt(x + step, z), heightAt(x - step, z)), incline(heightAt(x, z + step), heightAt(x, z - step))]
    },
  }
}

const grip = 1.05e-3
export const slides = (radius, pull) => pull * radius * radius > grip

export function rainOnBody(surface, random = randomSource(91)) {
  const drops = []
  const beds = new Map()
  const bedOf = ({ x, z }) => Math.floor(x / 0.03) * 1000 + Math.floor(z / 0.03)

  function settle(drop) {
    drop.y = surface.heightAt(drop.x, drop.z)
    drop.slope = surface.slopeAt(drop.x, drop.z)
    drop.moved = true
  }

  function fall() {
    if (!surface.exposed.length) return
    const [x, z] = surface.exposed[Math.floor(random() * surface.exposed.length)]
    const drop = { x: x + (random() - 0.5) * cell, z: z + (random() - 0.5) * cell, vx: 0, vz: 0, radius: 0.006 + random() ** 3 * 0.011 }
    settle(drop)
    if (drops.length < capacity) drops.push(drop)
    else drops[Math.floor(random() * drops.length)] = drop
  }

  function merge(drop) {
    const bed = bedOf(drop)
    const other = beds.get(bed)
    if (other && other !== drop && !other.gone) {
      const [large, small] = other.radius > drop.radius ? [other, drop] : [drop, other]
      const share = small.radius ** 3 / (small.radius ** 3 + large.radius ** 3)
      large.vx += (small.vx - large.vx) * share
      large.vz += (small.vz - large.vz) * share
      large.radius = Math.min(0.024, Math.cbrt(small.radius ** 3 + large.radius ** 3))
      large.moved = true
      small.gone = true
      beds.set(bed, large)
    } else beds.set(bed, drop)
  }

  function step(dt, { rain = 0, speed = 0, thrust = 0, swerve = 0 }) {
    const arriving = rain * (150 + Math.abs(speed) * 6) * dt + random()
    for (let i = 1; i < arriving; i++) fall()
    beds.clear()
    const wind = 0.045 * speed * Math.abs(speed)
    for (const drop of drops) {
      const [sx, sz] = drop.slope
      const steep = 1 + sx * sx + sz * sz
      const ax = (-gravity * sx) / steep - swerve,
        az = (-gravity * sz) / steep + thrust + wind
      drop.moved = false
      const flowing = Math.hypot(drop.vx, drop.vz) > 0.01
      if (slides(drop.radius * (flowing ? 1.35 : 1), Math.hypot(ax, az))) {
        const drag = 5 + 0.045 / drop.radius
        const ease = Math.exp(-drag * dt)
        drop.vx = drop.vx * ease + (ax / drag) * (1 - ease) + (random() - 0.5) * 0.02
        drop.vz = drop.vz * ease + (az / drag) * (1 - ease)
        const before = drop.y
        const flat = 1 / Math.sqrt(steep)
        drop.x += drop.vx * dt * flat
        drop.z += drop.vz * dt * flat
        settle(drop)
        drop.radius -= 0.0012 * dt
        if (Math.abs(drop.y - before) > edge || drop.y < 0.35) drop.gone = true
      } else {
        drop.vx = drop.vz = 0
        drop.radius -= (rain > 0.05 ? 0 : 0.00022) * dt
      }
      if (drop.radius < 0.0045) drop.gone = true
      if (!drop.gone) merge(drop)
    }
    for (let i = drops.length - 1; i >= 0; i--)
      if (drops[i].gone) {
        drops[i] = drops.at(-1)
        drops.pop()
      }
  }
  return { drops, step }
}

function trianglesOf(body) {
  const list = []
  const point = new T.Vector3(),
    place = new T.Matrix4(),
    inverse = new T.Matrix4()
  body.updateWorldMatrix(true, true)
  inverse.copy(body.matrixWorld).invert()
  body.traverse((part) => {
    if (!part.isMesh || !part.visible) return
    place.multiplyMatrices(inverse, part.matrixWorld)
    const { position } = part.geometry.attributes,
      { index } = part.geometry
    const at = (n) => point.fromBufferAttribute(position, index ? index.getX(n) : n).applyMatrix4(place).toArray()
    for (let n = 0; n < (index ?? position).count; n += 3) list.push([at(n), at(n + 1), at(n + 2)])
  })
  return list
}

export function droplets() {
  const geometry = new T.SphereGeometry(1, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2)
  const material = new T.MeshPhongMaterial({
    color: 0xe4edf2,
    envMap: skyline(),
    combine: T.MixOperation,
    reflectivity: 0.7,
    specular: 0xffffff,
    shininess: 140,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  })
  const mesh = new T.InstancedMesh(geometry, material, capacity)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled = false
  mesh.count = 0
  const bodies = new Map()
  const stamp = new T.Object3D(),
    normal = new T.Vector3(),
    downhill = new T.Vector3(),
    side = new T.Vector3(),
    frame = new T.Matrix4()
  let speed = 0,
    yaw = 0

  function simulationFor(body) {
    if (!bodies.has(body)) bodies.set(body, rainOnBody(bodySurface(trianglesOf(body))))
    return bodies.get(body)
  }

  function draw(drops) {
    drops.forEach(({ x, y, z, vx, vz, slope: [sx, sz], radius }, i) => {
      normal.set(-sx, 1, -sz).normalize()
      const pace = Math.hypot(vx, vz)
      if (pace > 0.02) downhill.set(vx, sx * vx + sz * vz, vz).normalize()
      else downhill.set(0, sz, 1).normalize()
      side.crossVectors(normal, downhill).normalize()
      frame.makeBasis(side, normal, downhill)
      stamp.quaternion.setFromRotationMatrix(frame)
      stamp.position.set(x, y + 0.002, z)
      stamp.scale.set(radius, radius * 0.6, radius * (1 + Math.min(2.4, pace * 5)))
      stamp.updateMatrix()
      mesh.setMatrixAt(i, stamp.matrix)
    })
    mesh.count = drops.length
    mesh.instanceMatrix.clearUpdateRanges()
    mesh.instanceMatrix.addUpdateRange(0, drops.length * 16)
    mesh.instanceMatrix.needsUpdate = true
  }

  return (body, car, { rain, dark = 0 }, dt) => {
    const known = bodies.get(body)
    mesh.visible = body.visible && (rain > 0.03 || !!known?.drops.length)
    if (!mesh.visible || dt <= 0) return
    if (mesh.parent !== body) body.add(mesh)
    const thrust = clamp((car.speed - speed) / dt, -9, 9),
      turn = clamp((car.yaw - yaw) / dt, -2, 2)
    speed = car.speed
    yaw = car.yaw
    const simulation = simulationFor(body)
    simulation.step(Math.min(dt, 0.05), { rain, speed: car.speed, thrust, swerve: car.speed * turn })
    material.opacity = 0.62 - 0.3 * dark
    material.reflectivity = 0.7 - 0.45 * dark
    draw(simulation.drops)
  }
}
