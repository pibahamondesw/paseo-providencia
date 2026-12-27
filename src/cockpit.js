import {windshield} from './windshield.js'
import * as T from 'three'
import { instruments } from './instruments.js'
import { drivingHands } from './hands.js'

const seatX = -0.37
const sill = 0.97,
  header = 1.6

export function wiperMotion() {
  let phase = 0,
    pause = 0
  return (dt, rain) => {
    pause = Math.max(0, pause - dt)
    if (phase || (rain > 0.1 && (!pause || rain >= 0.5))) {
      phase += dt * (0.5 + 0.3 * rain)
      if (phase >= 1) {
        phase = 0
        pause = Math.max(0, (0.5 - rain) * 6)
      }
    }
    return -1.48 + 0.84 * (1 - Math.cos(phase * 2 * Math.PI))
  }
}

function ribbon(skin, points, halfWidth, halfDepth) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
  const inside = new T.Vector3(0, 1.2, 0.3)
  const steps = points.length * 5
  const wide = new T.Vector3(),
    deep = new T.Vector3()
  return skin(
    Array.from({ length: steps + 1 }, (_, i) => {
      const center = curve.getPointAt(i / steps),
        tangent = curve.getTangentAt(i / steps)
      deep.subVectors(inside, center).addScaledVector(tangent, -deep.dot(tangent)).normalize()
      wide.crossVectors(tangent, deep).normalize()
      return Array.from({ length: 16 }, (_, j) => {
        const a = (j / 16) * Math.PI * 2
        const round = (v) => Math.sign(v) * Math.abs(v) ** 0.6
        return center
          .clone()
          .addScaledVector(wide, round(Math.cos(a)) * halfWidth)
          .addScaledVector(deep, round(Math.sin(a)) * halfDepth)
          .toArray()
      })
    }),
  )
}

export function cockpit(group, { add, box, orb, pipe, skin, decal, badge, hoodRings, materials }) {
  const { paint, fascia, chrome, rubber, ivory, seat, red, finish } = materials
  const lining = finish(0xd8ccb6),
    card = finish(0xc9b292),
    trim = finish(0x2a2c33)
  const leather = finish(0x17181b)
  const softlyLit = [lining, card, trim, leather, ivory]
  const interior = new T.Group()
  group.add(interior)
  const hood = add(skin(hoodRings), paint, 0, 0, 0, interior)

  function dashboard() {
    box(1.4, 0.3, 0.12, fascia, 0, 0.83, -0.6, 0.05, interior)
    box(1.43, 0.052, 0.36, trim, 0, 0.99, -0.7, 0.024, interior)
    box(1.41, 0.034, 0.05, trim, 0, 0.973, -0.545, 0.016, interior)
    for (const y of [0.948, 0.752]) box(1.36, 0.006, 0.01, chrome, 0, y, -0.538, 0.0025, interior)
    box(1.38, 0.05, 0.09, trim, 0, 0.705, -0.575, 0.022, interior)
    box(0.37, 0.142, 0.012, fascia, 0.45, 0.85, -0.538, 0.014, interior)
    box(0.35, 0.002, 0.004, trim, 0.45, 0.922, -0.531, 0.001, interior)
    box(0.05, 0.014, 0.014, chrome, 0.45, 0.8, -0.53, 0.005, interior)
    const handle = [
      [0.33, 0.905, -0.535],
      [0.34, 0.905, -0.505],
      [0.45, 0.905, -0.497],
      [0.56, 0.905, -0.505],
      [0.57, 0.905, -0.535],
    ]
    pipe(handle, 0.0095, trim, false, interior)
    for (const x of [-0.16, -0.125]) orb(0.011, 0.011, 0.02, ivory, x, 0.78, -0.53, interior)
    box(1.44, 0.44, 0.04, trim, 0, 0.47, -0.66, 0.01, interior)
    box(1.44, 0.03, 2.1, trim, 0, 0.27, 0.36, 0.01, interior)
    return instruments(interior, { add, box, orb, decal, materials, trim, seatX })
  }

  function gearLever() {
    pipe(
      [
        [0, 0.3, -0.12],
        [0, 0.48, -0.17],
        [0, 0.62, -0.15],
      ],
      0.008,
      chrome,
      false,
      interior,
    )
    orb(0.024, 0.026, 0.024, leather, 0, 0.635, -0.148, interior)
    orb(0.06, 0.05, 0.07, trim, 0, 0.3, -0.12, interior)
  }

  function doors() {
    for (const side of [-1, 1]) {
      const x = side * 0.72
      box(0.05, 0.12, 2.05, fascia, x, 0.91, 0.2, 0.024, interior)
      box(0.04, 0.44, 2.05, card, x + side * 0.012, 0.64, 0.2, 0.02, interior)
      box(0.012, 0.01, 1.9, chrome, x - side * 0.024, 0.852, 0.2, 0.004, interior)
      box(0.05, 0.05, 0.34, trim, x - side * 0.03, 0.74, 0.12, 0.02, interior)
      pipe(
        [
          [x - side * 0.03, 0.8, -0.36],
          [x - side * 0.05, 0.8, -0.34],
          [x - side * 0.05, 0.79, -0.24],
        ],
        0.008,
        chrome,
        false,
        interior,
      )
      box(0.03, 0.012, 2.05, rubber, x - side * 0.004, sill + 0.004, 0.2, 0.005, interior)
    }
  }

  function roofline() {
    const post = (points, r, material) => pipe(points, r, material, false, interior)
    const band = (points, halfWidth, halfDepth, material) => {
      const part = add(ribbon(skin, points, halfWidth, halfDepth), material, 0, 0, 0, interior)
      return part
    }
    for (const side of [-1, 1]) {
      const pillar = [
        [side * 0.722, sill - 0.02, -0.85],
        [side * 0.682, 1.28, -0.655],
        [side * 0.612, header, -0.425],
      ]
      const inset = (by, back) => pillar.map(([x, y, z]) => [x - side * by, y, z + back])
      band(inset(-0.004, -0.02), 0.036, 0.012, fascia)
      band(inset(0, 0.012), 0.033, 0.018, lining)
      band(inset(0.034, -0.004), 0.007, 0.011, rubber)
      band(
        [
          [side * 0.612, header, -0.425],
          [side * 0.628, 1.615, 0.2],
          [side * 0.606, 1.593, 0.8],
          [side * 0.566, 1.5, 1.08],
          [side * 0.646, sill, 1.3],
        ],
        0.03,
        0.024,
        lining,
      )
      band(
        [
          [side * 0.719, sill, 0.66],
          [side * 0.684, 1.3, 0.64],
          [side * 0.619, 1.61, 0.6],
        ],
        0.045,
        0.02,
        lining,
      )
      post(
        [
          [side * 0.717, sill, -0.17],
          [side * 0.688, 1.29, -0.13],
          [side * 0.632, 1.6, -0.08],
        ],
        0.0045,
        chrome,
      )
      const visor = box(0.46, 0.012, 0.13, lining, side * 0.3, 1.592, -0.33, 0.006, interior)
      visor.rotation.x = 0.16
      pipe(
        [
          [side * 0.09, 1.6, -0.395],
          [side * 0.51, 1.6, -0.395],
        ],
        0.0045,
        chrome,
        false,
        interior,
      )
    }
    const brow = (y, z, bow) =>
      Array.from({ length: 9 }, (_, i) => {
        const f = i / 4 - 1
        return [f * 0.605, y + 0.022 * (1 - f * f), z - bow * (1 - f * f)]
      })
    band(brow(header + 0.004, -0.415, 0.05), 0.03, 0.02, lining)
    band(brow(header - 0.03, -0.432, 0.05), 0.007, 0.012, rubber)
    post(brow(1.5, 1.08, -0.04), 0.03, lining)
    post(
      [
        [-0.7, 1.022, -0.86],
        [0, 1.03, -0.905],
        [0.7, 1.022, -0.86],
      ],
      0.011,
      rubber,
    )
    const rows = [brow(header, -0.425, 0.05), brow(1.612, 0.2, 0), brow(1.59, 0.8, 0), brow(1.5, 1.08, -0.04)]
    const ceiling = new T.PlaneGeometry(1, 1, rows[0].length - 1, rows.length - 1)
    rows.forEach((row, j) =>
      row.forEach(([x, y, z], i) => {
        const f = x / 0.605
        const middle = j === 1 || j === 2
        const half = [0.61, 0.64, 0.616, 0.572][j]
        ceiling.attributes.position.setXYZ(
          row.length * j + i,
          f * half,
          y + (middle ? 0.04 * (1 - f * f) : 0),
          z,
        )
      }),
    )
    ceiling.computeVertexNormals()
    const roof = add(ceiling, lining, 0, 0, 0, interior)
    roof.name = 'headliner'
    box(1.36, 0.36, 0.2, fascia, 0, 0.79, 1.38, 0.06, interior)
  }

  function seats() {
    for (const x of [seatX, -seatX]) {
      const back = box(0.5, 0.56, 0.14, seat, x, 0.86, 0.62, 0.06, interior)
      back.rotation.x = 0.16
    }
    box(1.26, 0.46, 0.18, seat, 0, 0.74, 1.16, 0.08, interior)
    box(1.2, 0.07, 0.14, ivory, 0, 0.955, 1.2, 0.03, interior)
  }

  function steering() {
    const wheel = new T.Group()
    interior.add(wheel)
    wheel.position.set(seatX, 0.94, -0.19)
    wheel.rotation.x = -0.5
    add(new T.TorusGeometry(0.198, 0.0148, 16, 72), leather, 0, 0, 0, wheel)
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2
      const stitch = box(0.0022, 0.009, 0.0022, ivory, 0.1838 * Math.cos(a), 0.1838 * Math.sin(a), 0.0035, 0.0008, wheel)
      stitch.rotation.z = a + 0.5
    }
    for (const a of [0, Math.PI, -Math.PI / 2]) {
      const spoke = new T.Group()
      spoke.rotation.z = a
      wheel.add(spoke)
      box(0.15, 0.03, 0.006, chrome, 0.115, 0, -0.012, 0.0025, spoke)
      for (const [x, r] of [
        [0.085, 0.0075],
        [0.115, 0.0065],
        [0.142, 0.0055],
      ])
        add(new T.CylinderGeometry(r, r, 0.0075, 20), trim, x, 0, -0.012, spoke).rotation.x = Math.PI / 2
    }
    const cushion = add(new T.CylinderGeometry(0.05, 0.058, 0.026, 40), leather, 0, 0, 0.002, wheel)
    cushion.rotation.x = Math.PI / 2
    add(new T.TorusGeometry(0.049, 0.003, 10, 44), chrome, 0, 0, 0.0145, wheel)
    add(new T.PlaneGeometry(0.06, 0.06), badge, 0, 0, 0.0162, wheel)
    const column = add(new T.CylinderGeometry(0.03, 0.038, 0.36, 20), trim, 0, 0, -0.2, wheel)
    column.rotation.x = Math.PI / 2
    return wheel
  }

  function stalks() {
    for (const side of [-1, 1]) {
      const stalk = [
        [seatX + side * 0.03, 0.9, -0.27],
        [seatX + side * 0.13, 0.935, -0.27],
        [seatX + side * 0.165, 0.945, -0.262],
      ]
      pipe(stalk, 0.0048, chrome, false, interior)
      orb(0.012, 0.008, 0.008, leather, ...stalk[2], interior)
    }
  }

  function wiperBlades() {
    const sweep = wiperMotion()
    const arms = [-0.5, 0.075].map((x) => {
      const pivot = new T.Group()
      pivot.position.set(x, 1.016, -0.84)
      pivot.rotation.x = 0.58
      interior.add(pivot)
      const arm = new T.Group()
      pivot.add(arm)
      orb(0.023, 0.023, 0.018, trim, 0, 0, 0, pivot)
      box(0.023, 0.09, 0.018, trim, 0, 0.05, -0.012, 0.006, arm)
      box(0.012, 0.257, 0.01, trim, 0, 0.22, -0.016, 0.004, arm)
      box(0.023, 0.05, 0.025, rubber, 0, 0.35, -0.01, 0.005, arm)
      const blade = new T.Group()
      arm.add(blade)
      blade.position.set(0, 0.35, 0.006)
      blade.rotation.z = -0.07
      box(0.013, 0.42, 0.012, rubber, 0, 0, 0, 0.004, blade)
      for (const side of [-1, 1]) {
        const brace = box(0.009, 0.157, 0.009, trim, 0, side * 0.078, -0.014, 0.003, blade)
        brace.rotation.x = side * 0.12
      }
      return arm
    })
    return (dt, rain) => {
      const angle = sweep(dt, rain)
      for (const arm of arms) arm.rotation.z = angle
      return angle
    }
  }

  function mirrorMounts() {
    const mount = (x, y, z, yaw) => {
      const holder = new T.Group()
      holder.position.set(x, y, z)
      holder.rotation.y = yaw
      interior.add(holder)
      return holder
    }
    pipe(
      [
        [0.02, 1.61, -0.47],
        [0.02, 1.56, -0.44],
        [0.02, 1.5, -0.42],
      ],
      0.008,
      chrome,
      false,
      interior,
    )
    for (const side of [-1, 1])
      pipe(
        [
          [side * 0.72, 0.98, -0.66],
          [side * 0.8, 1.02, -0.7],
          [side * 0.89, 1.06, -0.73],
        ],
        0.011,
        chrome,
        false,
        interior,
      )
    return {
      center: mount(0.02, 1.485, -0.4, -0.42),
      left: mount(-0.9, 1.125, -0.7, 0.3),
      right: mount(0.945, 1.125, -0.74, -0.62),
    }
  }

  const readInstruments = dashboard()
  gearLever()
  doors()
  roofline()
  seats()
  const wheel = steering()
  stalks()
  const hands = drivingHands(interior, wheel, { add, orb, skin, finish, chrome, trim, seatX })
  softlyLit.push(...hands.materials)
  const wipers = wiperBlades()
  const glass=windshield(interior)
  const mirrors = mirrorMounts()
  interior.traverse((part) => {
    part.castShadow = part.receiveShadow = false
  })
  return {
    mirrors,
    interior,
    update(car, { shown, disguised, rain, elapsed, night, raised, station = '', clock = '' }) {
      glass(car,shown,elapsed,rain,wipers)
      interior.visible = shown
      if (!shown) return
      interior.position.y = raised
      hood.visible = !disguised
      for (const material of softlyLit)
        material.emissive.copy(material.color).multiplyScalar(night ? 0.07 : 0)
      readInstruments(car, elapsed, { station, clock })
      wheel.rotation.z = -car.steer * 1.5
      hands.update()
    },
  }
}
