import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { elevation } from './terrain.js'
import { arrowPhase, distance, pedestrianPhase, phase, point } from './rules.js'
import { signalHeads } from './signs.js'
import { ledMaterial } from './glow.js'
import { clamp } from './drive.js'

const housing = 0x15181b,
  border = 0xe9e7dc
const lamps = [
  ['red', 0.45, 0xff251c, 0x2c0b0b],
  ['yellow', 0, 0xffca19, 0x2c200b],
  ['green', -0.45, 0x00ff88, 0x08231a],
]
export const lampOf = (state) => lamps.find(([name]) => name === state)

const visorShape = () => new T.CylinderGeometry(0.182, 0.175, 0.24, 14, 1, true, Math.PI - 1.95, 3.9).rotateX(Math.PI / 2)

function figure(limbs, person = true) {
  const pieces = limbs.map((points) => new T.Shape(points.map(([x, y]) => new T.Vector2(x, y))))
  if (person) pieces.push(new T.Shape().absarc(0, 0.112, 0.026, 0, Math.PI * 2))
  const geometry = new T.ShapeGeometry(pieces, 8)
  const { position, uv } = geometry.attributes
  for (let i = 0; i < position.count; i++) uv.setXY(i, 0.5 + position.getX(i) * 2.6, 0.5 + position.getY(i) * 2.6)
  return geometry
}

const leftArrow = () =>
  figure([[[-0.157, 0], [-0.033, 0.117], [0.004, 0.08], [-0.048, 0.03], [0.142, 0.03],
    [0.142, -0.03], [-0.048, -0.03], [0.004, -0.08], [-0.033, -0.117]]], false)

const standing = () =>
  figure([
    [[-0.05, 0.08], [0.05, 0.08], [0.056, -0.02], [0.036, -0.02], [0.034, -0.14], [0.004, -0.14], [0.004, -0.03], [-0.004, -0.03], [-0.004, -0.14], [-0.034, -0.14], [-0.036, -0.02], [-0.056, -0.02]],
  ])
const walking = () =>
  figure([
    [[-0.024, 0.08], [0.03, 0.08], [0.026, -0.03], [-0.026, -0.03]],
    [[0.02, 0.075], [0.038, 0.066], [0.082, -0.002], [0.066, -0.012]],
    [[-0.018, 0.075], [-0.036, 0.066], [-0.078, 0.004], [-0.064, -0.01]],
    [[0.026, -0.02], [-0.004, -0.02], [0.05, -0.14], [0.08, -0.14]],
    [[0.004, -0.02], [-0.026, -0.02], [-0.082, -0.13], [-0.052, -0.14]],
  ])

const lightCount = 3
const lightReach = 42

function streetGlow(scene) {
  const lights = Array.from({ length: lightCount }, () => {
    const light = new T.PointLight(0xffffff, 0, 17, 1.8)
    scene.add(light)
    return light
  })
  return (sources, viewer, dark) => {
    const near = sources
      .map((source) => ({ ...source, far: distance(source, viewer) }))
      .filter(({ far }) => far < lightReach)
      .sort((a, b) => a.far - b.far)
    const limit = Math.min(lightReach, near[lightCount]?.far ?? lightReach)
    lights.forEach((light, i) => {
      const source = near[i]
      light.intensity = source ? (0.4 + 2.2 * dark) * clamp((limit - source.far) / 5, 0, 1) : 0
      if (!source) return
      light.color.setHex(source.color)
      light.position.set(source.x, source.y, source.z)
    })
  }
}

export function trafficSignals(scene, { batch, root, halo }) {
  const body = batch(new RoundedBoxGeometry(1, 1, 1, 2, 0.12), 512)
  const plate = batch(new T.BoxGeometry(), 256)
  const visor = batch(visorShape(), 512, new T.MeshLambertMaterial({ side: T.DoubleSide }))
  const lens = batch(new T.CircleGeometry(0.5, 24), 768, ledMaterial())
  const arrowLens = batch(leftArrow(), 36, ledMaterial())
  const still = batch(standing(), 192, ledMaterial())
  const stride = batch(walking(), 192, ledMaterial())
  const illuminate = streetGlow(scene)
  let sources = []

  function stand(x, z, yaw) {
    root.position.set(x, elevation(x, z), z)
    root.scale.setScalar(1)
    root.rotation.set(0, yaw, 0)
    root.updateMatrix()
  }

  function crossingLight(mark, time, dark) {
    const state = pedestrianPhase(mark, time)
    const walk = state === 'green' || (state === 'flashing' && time % 0.5 < 0.26)
    for (const { x, z, side } of mark.pedestrians ?? []) {
      stand(x + mark.dz * side * 0.34, z - mark.dx * side * 0.34, -mark.yaw - (side * Math.PI) / 2)
      body(housing, 0, 2.5, -0.13, 0.36, 0.8, 0.24)
      for (const [draw, y, lit, on, off] of [
        [still, 2.69, state === 'red', 0xff251c, 0x2a0c0c],
        [stride, 2.31, walk, 0x1dffa6, 0x08211a],
      ]) {
        visor(housing, 0, y, 0.05, 0.95, 0.95, 0.6)
        draw(lit ? on : off, 0, y, 0.004, 1.05)
        if (lit) halo(on, 0, y, 0.05, 0.3 + 0.5 * dark, 0.3 + 0.5 * dark, 1)
      }
    }
  }

  function carLight(mark, time, dark) {
    for (const [offset, height, t, arrow] of signalHeads(mark)) {
      const state = arrow ? arrowPhase(mark, time) : phase(mark, time)
      const anchor = point(mark, t - 0.238, offset)
      stand(anchor.x, anchor.z, -mark.yaw)
      plate(border, 0, height, -0.121, 0.66, 1.58, 0.012)
      plate(housing, 0, height, -0.116, 0.61, 1.53, 0.016)
      body(housing, 0, height, -0.124, 0.43, 1.38, 0.24)
      for (const [name, rise, on, off] of lamps) {
        const lit = name === state && !(arrow && name === 'red' && mark.leftTurn === 'shared')
        visor(housing, 0, height + rise, 0.11)
        if (arrow) {
          lens(0x0e1414, 0, height + rise, 0, 0.34)
          arrowLens(lit ? on : off, 0, height + rise, 0.009, 1)
        } else lens(lit ? on : off, 0, height + rise, 0, 0.33)
        if (!lit) continue
        if (arrow) {
          halo(off, 0, height + rise, 0.06, 0.8, 0.8, 1)
          continue
        }
        halo(on, 0, height + rise, 0.06, 0.7 + 1.1 * dark, 0.7 + 1.1 * dark, 1)
        const ahead = point(mark, t - 0.75, offset)
        sources.push({ ...ahead, y: elevation(ahead.x, ahead.z) + height + rise, color: on })
      }
    }
  }

  return (controls, viewer, time, dark) => {
    sources = []
    for (const mark of controls) {
      if (mark.type !== 'light') continue
      crossingLight(mark, time, dark)
      carLight(mark, time, dark)
    }
    illuminate(sources, viewer, dark)
  }
}
