import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const rubber = 0x17181b,
  steel = 0xb9bec4,
  dark = 0x1f2226
const crank = 0.17
const axles = [-0.55, 0.53]
const wheelRadius = 0.34

export const pedalling = {
  centre: { y: 0.315, z: 0.01 },
  crank,
  pedal: (phase, side) => ({
    y: pedalling.centre.y + crank * Math.cos(phase) * side,
    z: pedalling.centre.z - crank * Math.sin(phase) * side,
  }),
}
export const wheelTurn = (phase) => (-phase * crankTravel) / wheelRadius
const crankTravel = 1 / 1.51

export const bicycleKinds = {
  city: { frame: 0x2f5d50, tyre: 1, basket: true, fenders: true, stepThrough: true, saddle: 0x6b4429 },
  mountain: { frame: 0xb8332c, tyre: 1.7, wide: true, saddle: dark },
  road: { frame: 0x23272e, tyre: 0.8, drops: true, saddle: dark },
  shared: { frame: 0xf07d1a, tyre: 1.3, basket: true, fenders: true, stepThrough: true, saddle: dark, panel: true },
  hybrid: { frame: 0x37658f, tyre: 1.1, rack: true, fenders: true, saddle: dark },
}
const garage = ['mountain', 'shared', 'hybrid', 'city', 'road', 'mountain', 'shared']
export const bicycleOf = (seed) => bicycleKinds[garage[Math.floor(Math.abs(seed) * 3.7) % garage.length]]

export function spokedWheel(count = 14) {
  const spokes = Array.from({ length: count }, (_, i) =>
    new T.BoxGeometry(0.004, 0.31, 0.004)
      .translate(0, 0.16, 0)
      .rotateZ((i % 2 ? 1 : -1) * 0.07)
      .rotateX((i / count) * Math.PI * 2),
  )
  const hub = new T.CylinderGeometry(0.022, 0.022, 0.1, 8).rotateZ(Math.PI / 2)
  return mergeGeometries([...spokes, hub])
}

export function bicycles({ batch, box, soft, tire }) {
  const tube = batch(new T.CylinderGeometry(0.5, 0.5, 1, 9), 1600)
  const hoop = batch(new T.TorusGeometry(wheelRadius - 0.016, 0.016, 6, 30).rotateY(Math.PI / 2), 200)
  const rim = batch(new T.TorusGeometry(wheelRadius - 0.036, 0.009, 5, 30).rotateY(Math.PI / 2), 200)
  const spokes = batch(spokedWheel(), 200)
  const guard = batch(new T.TorusGeometry(wheelRadius + 0.022, 0.02, 4, 14, 2.3).rotateY(Math.PI / 2), 160)
  function pipe(color, [x, y, z], [u, v, w], thickness) {
    const dx = u - x,
      dy = v - y,
      dz = w - z
    const length = Math.hypot(dx, dy, dz)
    const at = [(x + u) / 2, (y + v) / 2, (z + w) / 2]
    tube(color, ...at, thickness, length, thickness, Math.atan2(dz, dy), 0, -Math.asin(dx / length))
  }
  const line = (color, points, thickness) => {
    for (let i = 1; i < points.length; i++) pipe(color, points[i - 1], points[i], thickness)
  }

  function wheels({ tyre, fenders, frame }, turn) {
    for (const z of axles) {
      hoop(rubber, 0, wheelRadius, z, tyre * 1.15, 1, 1)
      rim(steel, 0, wheelRadius, z, 1.5, 1, 1)
      spokes(steel, 0, wheelRadius, z, 1, 1, 1, turn)
      if (fenders) guard(frame, 0, wheelRadius, z, 1.4, 1, 1, z < 0 ? -0.25 : -0.55)
    }
  }

  function frameTubes({ frame, stepThrough, tyre }) {
    const { y, z } = pedalling.centre
    const bracket = [0, y, z],
      seat = [0, 0.8, 0.185],
      crown = [0, 0.72, -0.435],
      head = [0, 0.9, -0.39]
    pipe(frame, bracket, [0, 0.84, 0.2], 0.034)
    pipe(steel, [0, 0.82, 0.195], [0, 0.92, 0.225], 0.026)
    pipe(frame, crown, head, 0.046)
    line(frame, stepThrough ? [bracket, [0, 0.42, -0.2], crown] : [bracket, [0, 0.75, -0.43]], 0.042)
    line(frame, stepThrough ? [[0, 0.55, 0.095], [0, 0.6, -0.2], head] : [seat, [0, 0.87, -0.398]], 0.034)
    for (const side of [-1, 1]) {
      const spread = side * 0.05
      const rear = [spread, wheelRadius, axles[1]]
      pipe(frame, [side * 0.03, y, z + 0.02], rear, 0.019)
      pipe(frame, [side * 0.02, 0.78, 0.18], rear, 0.017)
      line(tyre > 1.5 ? dark : frame, [[side * 0.02, 0.74, -0.44], [spread * 1.1, 0.68, -0.455], [spread * 1.1, wheelRadius, axles[0]]], tyre > 1.5 ? 0.034 : 0.024)
    }
  }

  function drivetrain(phase) {
    const { y, z } = pedalling.centre
    tire(steel, 0.045, y, z, 0.008, 0.19, 0.19)
    tire(dark, 0.05, wheelRadius, axles[1], 0.02, 0.09, 0.09)
    for (const lift of [0.092, -0.092]) pipe(0x4a4d52, [0.047, y + lift, z], [0.05, wheelRadius + lift * 0.45, axles[1]], 0.009)
    for (const side of [-1, 1]) {
      const pedal = pedalling.pedal(phase, side)
      pipe(steel, [side * 0.06, y, z], [side * 0.075, pedal.y, pedal.z], 0.02)
      box(dark, side * 0.115, pedal.y, pedal.z, 0.09, 0.02, 0.075)
    }
  }

  function cockpit({ drops, wide, stepThrough }) {
    const reach = drops ? 0.21 : wide ? 0.3 : 0.27
    pipe(steel, [0, 0.89, -0.392], [0, 1.03, -0.36], 0.03)
    if (drops) {
      pipe(dark, [0, 1.03, -0.36], [0, 1.04, -0.42], 0.03)
      pipe(dark, [-reach, 1.04, -0.42], [reach, 1.04, -0.42], 0.028)
      for (const side of [-1, 1]) line(dark, [[side * reach, 1.04, -0.42], [side * reach, 1.04, -0.5], [side * reach, 0.97, -0.54], [side * reach, 0.9, -0.48]], 0.03)
      return
    }
    const back = stepThrough ? -0.39 : -0.43
    for (const side of [-1, 1]) {
      line(dark, [[0, 1.03, -0.38], [side * 0.12, 1.06, -0.44], [side * reach, 1.07, back]], 0.024)
      pipe(0x101113, [side * (reach - 0.1), 1.068, back - 0.012], [side * (reach + 0.02), 1.07, back + 0.004], 0.034)
      pipe(steel, [side * (reach - 0.12), 1.05, back - 0.04], [side * (reach - 0.03), 1.045, back - 0.06], 0.011)
    }
  }

  function basket() {
    const [bottom, top, front, back] = [0.78, 0.99, -0.78, -0.5]
    const wire = 0x34383d
    for (const [y, half] of [[bottom, 0.13], [(bottom + top) / 2, 0.15], [top, 0.17]]) {
      for (const z of [front, back]) pipe(wire, [-half, y, z], [half, y, z], 0.01)
      for (const side of [-1, 1]) pipe(wire, [side * half, y, front], [side * half, y, back], 0.01)
    }
    for (let i = 0; i <= 4; i++)
      for (const z of [front, back]) pipe(wire, [-0.13 + i * 0.065, bottom, z], [-0.17 + i * 0.085, top, z], 0.007)
    box(wire, 0, bottom, (front + back) / 2, 0.26, 0.008, back - front)
  }

  return function bicycle(seed, phase, near) {
    const kind = bicycleOf(seed)
    wheels(kind, wheelTurn(phase))
    frameTubes(kind)
    cockpit(kind)
    soft(kind.saddle, 0, 0.935, 0.26, 0.15, 0.05, 0.13)
    soft(kind.saddle, 0, 0.94, 0.15, 0.06, 0.04, 0.2)
    if (!near) return
    drivetrain(phase)
    if (kind.basket) basket()
    if (kind.panel) box(kind.frame, 0, 0.62, 0.53, 0.05, 0.22, 0.34)
    if (kind.rack) {
      box(dark, 0, 0.75, 0.5, 0.13, 0.015, 0.36)
      for (const side of [-1, 1]) pipe(dark, [side * 0.06, 0.75, 0.6], [side * 0.05, wheelRadius, axles[1]], 0.012)
    }
    box(0x8e1218, 0, 0.8, 0.25, 0.04, 0.03, 0.02)
  }
}
