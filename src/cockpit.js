import * as T from 'three'

const seatX = -0.37
const sill = 0.97,
  header = 1.6

function gauge(decal) {
  return decal(256, 256, (c) => {
    c.translate(128, 128)
    c.fillStyle = '#23262a'
    c.beginPath()
    c.arc(0, 0, 128, 0, 7)
    c.fill()
    c.fillStyle = '#ffefce'
    c.font = 'bold 20px sans-serif'
    c.textAlign = 'center'
    for (let i = 0; i <= 32; i++) {
      const a = -2.34 + i * 0.146
      c.save()
      c.rotate(a)
      c.fillRect(-1, -117, 3, i % 4 ? 7 : 15)
      c.restore()
      if (!(i % 4)) c.fillText(i * 5, 83 * Math.sin(a), -83 * Math.cos(a) + 6)
    }
    c.font = '14px sans-serif'
    c.fillText('km/h', 0, 48)
  })
}

export function cockpit(group, { add, box, orb, pipe, skin, decal, badge, hoodRings, materials }) {
  const { paint, chrome, rubber, ivory, seat, red, finish } = materials
  const lining = finish(0xd8ccb6),
    card = finish(0xc9b292),
    trim = finish(0x2a2c33)
  const flesh = finish(0xe0a679),
    sleeve = finish(0x2d6f9d)
  const softlyLit = [lining, card, trim, flesh, sleeve, ivory]
  const interior = new T.Group()
  group.add(interior)
  const hood = add(skin(hoodRings), paint, 0, 0, 0, interior)

  function dashboard() {
    box(1.4, 0.3, 0.12, paint, 0, 0.83, -0.6, 0.05, interior)
    box(1.42, 0.05, 0.36, trim, 0, 0.985, -0.7, 0.024, interior)
    box(1.36, 0.008, 0.01, chrome, 0, 0.944, -0.538, 0.003, interior)
    box(1.36, 0.008, 0.01, chrome, 0, 0.716, -0.538, 0.003, interior)
    for (let i = 0; i < 7; i++) box(0.2, 0.008, 0.01, trim, 0, 0.8 + i * 0.02, -0.537, 0.003, interior)
    box(0.36, 0.15, 0.012, paint, 0.42, 0.84, -0.538, 0.02, interior)
    orb(0.014, 0.014, 0.012, chrome, 0.42, 0.79, -0.528, interior)
    orb(0.118, 0.118, 0.024, chrome, seatX, 0.858, -0.548, interior)
    add(new T.PlaneGeometry(0.216, 0.216), gauge(decal), seatX, 0.858, -0.52, interior)
    for (const x of [-0.185, -0.14]) orb(0.013, 0.013, 0.024, ivory, x, 0.77, -0.53, interior)
    box(1.44, 0.5, 0.04, trim, 0, 0.5, -0.66, 0.01, interior)
    box(1.44, 0.03, 2.1, trim, 0, 0.27, 0.36, 0.01, interior)
    const needle = box(0.005, 0.1, 0.005, red, seatX, 0.858, -0.514, 0.002, interior)
    needle.geometry.translate(0, 0.039, 0)
    return needle
  }

  function doors() {
    for (const side of [-1, 1]) {
      const x = side * 0.72
      box(0.05, 0.12, 2.05, paint, x, 0.91, 0.2, 0.024, interior)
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
    for (const side of [-1, 1]) {
      const pillar = [
        [side * 0.715, sill, -0.85],
        [side * 0.675, 1.28, -0.655],
        [side * 0.605, header, -0.425],
      ]
      post(pillar, 0.023, paint)
      post(
        pillar.map(([x, y, z]) => [x - side * 0.014, y, z + 0.014]),
        0.009,
        rubber,
      )
      post(
        [
          [side * 0.605, header, -0.425],
          [side * 0.622, 1.612, 0.2],
          [side * 0.6, 1.59, 0.8],
          [side * 0.56, 1.5, 1.08],
          [side * 0.64, sill, 1.3],
        ],
        0.026,
        paint,
      )
      post(
        [
          [side * 0.715, sill, 0.66],
          [side * 0.68, 1.3, 0.64],
          [side * 0.615, 1.61, 0.6],
        ],
        0.03,
        paint,
      )
    }
    const brow = (y, z, bow) =>
      Array.from({ length: 9 }, (_, i) => {
        const f = i / 4 - 1
        return [f * 0.605, y + 0.022 * (1 - f * f), z - bow * (1 - f * f)]
      })
    post(brow(header, -0.425, 0.05), 0.026, paint)
    post(brow(header - 0.012, -0.41, 0.05), 0.012, rubber)
    post(brow(1.5, 1.08, -0.04), 0.03, paint)
    const arch = (z, edge, crown, half) =>
      Array.from({ length: 13 }, (_, i) => {
        const f = i / 6 - 1
        return [f * half, edge + crown * (1 - f * f), z]
      })
    const rows = [
      arch(-0.45, header, 0.03, 0.6),
      arch(-0.2, 1.61, 0.06, 0.62),
      arch(0.3, 1.615, 0.075, 0.625),
      arch(0.8, 1.59, 0.06, 0.6),
      arch(1.08, 1.5, 0.03, 0.56),
    ]
    add(
      skin(rows.map((row) => [...row, ...[...row].reverse().map(([x, y, z]) => [x, y + 0.012, z])])),
      lining,
      0,
      0,
      0,
      interior,
    )
    box(1.36, 0.36, 0.2, paint, 0, 0.79, 1.38, 0.06, interior)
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
    add(new T.TorusGeometry(0.198, 0.0125, 12, 56), ivory, 0, 0, 0, wheel)
    box(0.384, 0.022, 0.016, chrome, 0, 0, -0.008, 0.007, wheel)
    orb(0.05, 0.05, 0.026, ivory, 0, 0, 0, wheel)
    add(new T.PlaneGeometry(0.052, 0.052), badge, 0, 0, 0.029, wheel)
    const column = add(new T.CylinderGeometry(0.026, 0.03, 0.4, 14), trim, 0, 0, -0.2, wheel)
    column.rotation.x = Math.PI / 2
    return wheel
  }

  function hands(wheel) {
    const axis = new T.Vector3(0, 0, 1)
    return [-1, 1].map((side) => {
      const reach = (points, r) =>
        pipe(
          points.map(([x, y, z]) => [side * x, y, z]),
          r,
          flesh,
          false,
          wheel,
        )
      orb(0.028, 0.042, 0.02, flesh, side * 0.222, 0.014, 0.024, wheel)
      for (let i = 0; i < 4; i++) {
        const y = 0.046 - i * 0.0205
        reach(
          [
            [0.226, y, 0.026],
            [0.206, y + 0.002, 0.032],
            [0.186, y + 0.002, 0.016],
            [0.183, y, -0.004],
          ],
          0.0098 - i * 0.0007,
        )
        orb(0.0102, 0.0102, 0.0102, flesh, side * 0.183, y, -0.005, wheel)
      }
      reach(
        [
          [0.222, 0.03, 0.03],
          [0.208, 0.062, 0.03],
          [0.19, 0.082, 0.018],
        ],
        0.0105,
      )
      orb(0.0108, 0.0108, 0.0108, flesh, side * 0.19, 0.082, 0.018, wheel)
      const cuff = add(
        new T.CylinderGeometry(0.052, 0.031, 1, 16).rotateX(Math.PI / 2),
        sleeve,
        0,
        0,
        0,
        interior,
      )
      const elbow = new T.Vector3(seatX + side * 0.3, 0.7, 0.16)
      const wrist = new T.Vector3()
      return () => {
        wrist
          .set(side * 0.236, -0.016, 0.034)
          .applyQuaternion(wheel.quaternion)
          .add(wheel.position)
        cuff.position.lerpVectors(wrist, elbow, 0.5)
        cuff.scale.z = wrist.distanceTo(elbow)
        cuff.quaternion.setFromUnitVectors(axis, elbow.clone().sub(wrist).normalize())
      }
    })
  }

  function wiperBlades() {
    return [-0.5, 0.06].map((x) => {
      const pivot = new T.Group(),
        blade = new T.Group()
      pivot.position.set(x, 1, -0.83)
      pivot.rotation.x = 0.58
      interior.add(pivot)
      pivot.add(blade)
      box(0.01, 0.44, 0.01, rubber, 0, 0.22, 0, 0.004, blade)
      return blade
    })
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
          [side * 0.87, 1.05, -0.73],
        ],
        0.011,
        chrome,
        false,
        interior,
      )
    return {
      center: mount(0.02, 1.49, -0.4, -0.42),
      left: mount(-0.88, 1.11, -0.7, 0.3),
      right: mount(0.89, 1.11, -0.74, -0.62),
    }
  }

  const needle = dashboard()
  doors()
  roofline()
  seats()
  const wheel = steering()
  const arms = hands(wheel)
  const wipers = wiperBlades()
  const mirrors = mirrorMounts()
  interior.traverse((part) => {
    part.castShadow = part.receiveShadow = false
  })
  return {
    mirrors,
    update(car, { shown, disguised, rain, time, night, raised }) {
      interior.visible = shown
      if (!shown) return
      interior.position.y = raised
      hood.visible = !disguised
      for (const material of softlyLit)
        material.emissive.copy(material.color).multiplyScalar(night ? 0.07 : 0)
      needle.rotation.z = 2.34 - Math.abs(car.speed) * 3.6 * 0.02925
      wheel.rotation.z = -car.steer * 1.5
      for (const arm of arms) arm()
      for (const blade of wipers)
        blade.rotation.z = rain > 0.1 ? -1.05 + 1.5 * Math.abs(Math.sin(time * (1.6 + rain * 1.8))) : -1.5
    },
  }
}
