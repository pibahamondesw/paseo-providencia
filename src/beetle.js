import { elevation, slope } from './terrain.js'
import { blinking } from './drive.js'
import * as T from 'three'
import { cockpit } from './cockpit.js'
import { doorways } from './doorway.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

function decal(w, h, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  paint(canvas.getContext('2d'))
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return new T.MeshBasicMaterial({ map: texture, transparent: true })
}

function reflections() {
  const material = decal(512, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256)
    for (const [y, color] of [
      [0, '#5597cc'],
      [0.38, '#ecfaff'],
      [0.465, 'white'],
      [0.47, '#4e6269'],
      [0.51, '#242e38'],
      [0.52, '#fff3dd'],
      [0.6, '#878481'],
      [1, '#343648'],
    ])
      g.addColorStop(y, color)
    c.fillStyle = g
    c.fillRect(0, 0, 512, 256)
    c.fillStyle = '#33474f'
    for (let x = 0; x < 512; x += 17) c.fillRect(x, 100 + 14 * Math.sin(x), 13, 30)
  })
  material.map.mapping = T.EquirectangularReflectionMapping
  return material.map
}

function skin(rings) {
  const points = [],
    indices = []
  const n = rings[0].length
  rings.forEach((ring, j) =>
    ring.forEach((point, i) => {
      points.push(...point)
      const a = j * n + i,
        b = j * n + ((i + 1) % n)
      if (j) indices.push(a - n, a, b, b, b - n, a - n)
    }),
  )
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

export function beetle() {
  const group = new T.Group()
  const shell = new T.Group()
  group.add(shell)
  const envMap = reflections()
  const finish = (color, reflectivity = 0, shininess = 35) =>
    new T.MeshPhongMaterial({
      color,
      envMap,
      reflectivity,
      combine: T.MixOperation,
      shininess,
      side: T.DoubleSide,
      specular: 0x534637,
    })
  const paint = finish(0xff9710, 0.074, 70),
    chrome = finish(0xf5f5f5, 0.88, 100)
  const glass = finish(0x193446, 0.32, 100),
    rubber = finish(0x11131a),
    ivory = finish(0xffecc9, 0.08),
    seat = finish(0x743e27)
  const red = finish(0xb90d0a, 0.12),
    indicators = new Map([-1, 1].map((side) => [side, finish(0xff650a, 0.15)])),
    lamp = finish(0xfff4c8, 0.18)
  const lining = finish(0x2a2422)
  lining.side = T.BackSide
  glass.transparent = true
  glass.opacity = 0.4
  glass.side = T.FrontSide
  glass.depthWrite = false
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = shell) => {
    const part = new T.Mesh(geo, mat)
    parent.add(part)
    part.position.set(x, y, z)
    part.castShadow = mat !== glass
    part.receiveShadow = true
    return part
  }
  const box = (w, h, d, m, x, y, z, r = 0.01, p) => add(new RoundedBoxGeometry(w, h, d, 2, r), m, x, y, z, p)
  const orb = (w, h, d, m, x, y, z, p) => {
    const o = add(new T.SphereGeometry(1, 28, 18), m, x, y, z, p)
    o.scale.set(w, h, d)
    return o
  }
  const pipe = (points, r, m, closed = false, parent) => {
    const path = new T.CatmullRomCurve3(
      points.map((p) => new T.Vector3(...p)),
      closed,
    )
    return add(new T.TubeGeometry(path, Math.max(12, points.length * 2), r, 8, closed), m, 0, 0, 0, parent)
  }
  const circle = (f) =>
    Array.from({ length: 64 }, (_, i) => f(Math.cos((i * Math.PI) / 32), Math.sin((i * Math.PI) / 32)))
  const pow = (x, p) => Math.sign(x) * Math.abs(x) ** p
  const body = [
    [-2.01, 0.07, 0.52, 0.53],
    [-1.96, 0.41, 0.36, 0.67],
    [-1.78, 0.55, 0.29, 0.79],
    [-1.45, 0.59, 0.26, 0.925],
    [-1.1, 0.63, 0.23, 0.99],
    [-0.81, 0.7, 0.24, 1.043],
    [-0.5, 0.714, 0.24, 1.05],
    [0.5, 0.705, 0.24, 1.05],
    [0.87, 0.677, 0.245, 1.035],
    [1.18, 0.637, 0.25, 1.008],
    [1.43, 0.58, 0.26, 0.972],
    [1.71, 0.54, 0.3, 0.865],
    [1.92, 0.47, 0.34, 0.68],
    [1.99, 0.33, 0.43, 0.51],
    [2, 0.01, 0.47, 0.48],
  ]
  const doorParts = []
  const spanningDoor = (part) => doorParts.push(part)
  spanningDoor(
    add(
      skin(
        body.map(([z, w, b, t]) =>
          circle((a, d) => [w * pow(a, 0.68), (t + b) / 2 + ((t - b) / 2) * pow(d, 0.64), z]),
        ),
      ),
      paint,
    ),
  )
  const cabin = (y, w, front, rear, p = 0.5) =>
    circle((a, d) => [w * pow(a, p), y, (rear + front) / 2 + ((rear - front) / 2) * pow(d, p)])
  const levels = [0.976, 1.045, 1.1, 1.17, 1.25, 1.33, 1.385, 1.435]
  const outline = (y) => {
    const t = (y - 0.976) / (1.435 - 0.976)
    const bow = Math.sin(t * Math.PI) * 0.016
    return cabin(
      y,
      0.677 + (0.55 - 0.677) * t ** 1.2 + bow,
      -0.91 + 0.347 * t - bow,
      1.48 - 0.591 * t ** 1.25 + bow,
      0.5 + 0.12 * t,
    )
  }
  const isPane = (level, i) => {
    const front = i >= 41 && i < 55
    const side = i < 5 || i >= 57 || (i >= 27 && i < 39)
    const rear = i >= 13 && i < 19
    if (rear) return level > 1 && level < 6
    return (front || side) && level > 0 && level < 6
  }
  function cabinShell() {
    const full = skin(levels.map(outline))
    const all = [...full.index.array]
    const quads = { true: [], false: [] }
    for (let q = 0; q < all.length; q += 6)
      quads[isPane(Math.floor(q / 6 / 64), (q / 6) % 64)].push(...all.slice(q, q + 6))
    return [true, false].map((pane) => full.clone().setIndex(quads[pane]))
  }
  const sill = cabin(0.976, 0.677, -0.91, 1.48)
  const top = cabin(1.435, 0.55, -0.563, 0.889, 0.62)
  const [panes, pillars] = cabinShell()
  spanningDoor(add(panes, glass))
  spanningDoor(add(pillars, paint))
  add(
    skin([
      top,
      cabin(1.49, 0.54, -0.522, 0.789, 0.69),
      cabin(1.56, 0.409, -0.397, 0.605, 0.8),
      cabin(1.598, 0.24, -0.24, 0.41, 1),
      cabin(1.61, 0.001, 0.06, 0.061, 1),
    ]),
    paint,
  )
  spanningDoor(pipe(sill, 0.034, paint, true))
  spanningDoor(pipe(cabin(1.025, 0.669, -0.892, 1.424), 0.012, chrome, true))
  pipe(top, 0.045, paint, true)
  pipe(cabin(1.454, 0.566, -0.56, 0.875, 0.62), 0.009, chrome, true)
  const wheels = []
  const plate = decal(384, 112, (c) => {
    c.fillStyle = '#fffcee'
    c.fillRect(0, 0, 384, 112)
    c.fillStyle = '#1e2531'
    c.textAlign = 'center'
    c.font = 'bold 80px Arial'
    c.fillText('PR • 1967', 192, 76)
    c.font = 'bold 23px Arial'
    c.fillText('C H I L E', 192, 104)
  })
  for (const side of [-1, 1]) {
    const rail = (pts, r, m) =>
      pipe(
        pts.map(([x, y, z]) => [x * side, y, z]),
        r,
        m,
      )
    rail(
      [
        [0.616, 1, -0.808],
        [0.558, 1.26, -0.65],
        [0.474, 1.46, -0.443],
      ],
      0.038,
      paint,
    )
    rail(
      [
        [0.675, 1.01, 0.165],
        [0.613, 1.26, 0.155],
        [0.55, 1.45, 0.136],
      ],
      0.039,
      paint,
    )
    rail(
      [
        [0.67, 0.995, -0.62],
        [0.81, 1.111, -0.65],
      ],
      0.014,
      chrome,
    )
    orb(0.102, 0.083, 0.042, chrome, 0.838 * side, 1.13, -0.65)
    orb(0.088, 0.067, 0.014, glass, 0.838 * side, 1.13, -0.617)
    box(0.163, 0.061, 1.63, rubber, 0.713 * side, 0.265, 0)
    box(0.019, 0.034, 1.52, chrome, 0.796 * side, 0.27, 0)
    spanningDoor(box(0.04, 0.024, 0.149, chrome, 0.722 * side, 0.852, 0.05))
    spanningDoor(
      rail(
        [
          [0.652, 0.84, -1.06],
          [0.72, 0.865, -0.43],
          [0.716, 0.866, 0.52],
          [0.648, 0.832, 1.089],
        ],
        0.012,
        chrome,
      ),
    )
    box(0.49, 0.55, 0.19, seat, 0.318 * side, 0.905, 0.394, 0.083).rotation.x = 0.17
    box(0.49, 0.15, 0.5, seat, 0.318 * side, 0.6, 0.12, 0.06)
    for (const z of [-1.2, 1.2]) {
      const wheel = new T.Group()
      shell.add(wheel)
      wheel.position.set(side * 0.737, 0.327, z)
      box(0.182, 0.143, 0.72, rubber, side * 0.697, 0.312, z * 1.232, 0.07)
      if (z < 0) wheels.push(wheel)
      const disc = (r, d, m, x) =>
        (add(new T.CylinderGeometry(r, r, d, 40), m, side * x, 0, 0, wheel).rotation.z = Math.PI / 2)
      disc(0.326, 0.186, rubber, 0)
      disc(0.266, 0.19, ivory, 0)
      disc(0.211, 0.194, rubber, 0)
      disc(0.197, 0.203, chrome, 0)
      orb(0.058, 0.148, 0.148, chrome, side * 0.103, 0, 0, wheel)
      const rings = []
      for (let i = 0; i <= 28; i++) {
        const a = (i / 28) * Math.PI
        const y = 0.445 + (z < 0 ? 0.437 : 0.405) * Math.sin(a)
        const fz = z + 0.743 * Math.cos(a)
        rings.push(
          circle((u, v) => [
            side * (0.669 + 0.233 * u),
            y + (0.077 + 0.068 * Math.sin(a)) * v,
            fz + 0.034 * v * Math.cos(a),
          ]),
        )
      }
      add(skin(rings), paint)
    }
    orb(0.157, 0.167, 0.072, chrome, 0.705 * side, 0.689, -1.857).rotation.x = 0.58
    orb(0.128, 0.137, 0.061, lamp, 0.705 * side, 0.718, -1.896).rotation.x = 0.58
    orb(0.064, 0.055, 0.134, indicators.get(side), 0.725 * side, 1.014, -1.327)
    orb(0.116, 0.167, 0.072, chrome, 0.706 * side, 0.64, 1.936).rotation.x = -0.47
    orb(0.098, 0.141, 0.071, red, 0.706 * side, 0.655, 1.965).rotation.x = -0.47
    orb(0.073, 0.058, 0.052, indicators.get(side), 0.706 * side, 0.727, 1.989)
    orb(0.058, 0.025, 0.03, lamp, 0.706 * side, 0.586, 2.016)
    add(new T.CylinderGeometry(0.03, 0.03, 0.24, 20), chrome, side * 0.365, 0.224, 1.944).rotation.x = 1.57
    rail(
      [
        [0.5, 0.993, 1.34],
        [0.498, 0.894, 1.643],
        [0.446, 0.725, 1.858],
        [0.381, 0.46, 1.985],
        [0, 0.435, 2.009],
      ],
      0.005,
      rubber,
    )
    for (let i = 0; i < 12; i++) {
      const x = side * (0.043 + i * 0.034)
      const offset = 0.09 * (x / 0.43) ** 4
      box(0.017, 0.015, 0.094, rubber, x, 1.004 - offset * 0.44, 1.499, 0.005).rotation.x = 0.32
    }
    const end = side * 2.055
    pipe(
      [
        [-0.865, 0.394, side * 1.722],
        [-0.818, 0.385, side * 1.926],
        [-0.596, 0.385, end],
        [0, 0.385, end * 1.02],
        [0.596, 0.385, end],
        [0.818, 0.385, side * 1.926],
        [0.865, 0.394, side * 1.722],
      ],
      0.049,
      chrome,
    )
    for (const x of [-0.515, 0.515]) {
      box(0.062, 0.211, 0.087, chrome, x, 0.406, end, 0.029)
      box(0.04, 0.153, 0.024, rubber, x, 0.406, end + side * 0.041)
    }
    box(0.477, 0.156, 0.034, rubber, 0, 0.581, side * 1.994)
    const tag = add(new T.PlaneGeometry(0.454, 0.135), plate, 0, 0.581, side * 2.013)
    if (side < 0) tag.rotation.y = Math.PI
  }
  orb(0.224, 0.07, 0.096, paint, 0, 0.698, 1.918)
  box(0.299, 0.018, 0.05, chrome, 0, 0.686, 1.996)
  pipe(
    [
      [0, 0.78, 1.855],
      [0, 0.89, 1.693],
      [0, 0.973, 1.47],
    ],
    0.009,
    chrome,
  )
  const badge = decal(128, 128, (c) => {
    c.strokeStyle = '#feffff'
    c.lineWidth = 8
    c.beginPath()
    c.arc(64, 64, 58, 0, Math.PI * 2)
    c.stroke()
    c.beginPath()
    c.moveTo(38, 13)
    c.lineTo(64, 62)
    c.lineTo(90, 13)
    c.moveTo(11, 43)
    c.lineTo(42, 112)
    c.lineTo(64, 70)
    c.lineTo(86, 112)
    c.lineTo(117, 43)
    c.stroke()
  })
  add(new T.PlaneGeometry(0.095, 0.095), badge, 0, 0.845, 1.788).rotation.x = -0.67
  const cabinView = cockpit(group, {
    add,
    box,
    orb,
    pipe,
    skin,
    decal,
    badge,
    hoodRings: body
      .filter(([z]) => z < -0.8)
      .map(([z, w, b, t]) =>
        circle((a, d) => [w * pow(a, 0.68), (t + b) / 2 + ((t - b) / 2) * pow(d, 0.64), z]),
      ),
    materials: { paint, chrome, rubber, ivory, seat, red, finish },
  })
  const shadow = decal(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 10, 64, 64, 64)
    g.addColorStop(0, '#151222fd')
    g.addColorStop(0.65, '#17132299')
    g.addColorStop(1, '#17132200')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  shadow.depthWrite = false
  const contact = add(new T.PlaneGeometry(2.82, 5.66), shadow, 0, 0.065, 0, group)
  contact.rotation.x = -Math.PI / 2
  contact.castShadow = false

  const patches = []
  for (const x of [-0.737, 0.737])
    for (const z of [-1.2, 1.2]) {
      const patch = add(new T.PlaneGeometry(0.48, 0.92), shadow, x, 0.049, z, group)
      patch.rotation.x = -Math.PI / 2
      patch.castShadow = false
      patches.push(patch)
    }
  const doors = doorways(group, shell, doorParts, { lining, trim: seat })
  const panels = shell.children.filter((p) => p.isMesh)
  for (const panel of panels) {
    panel.updateMatrix()
    panel.userData.vertices = panel.geometry.attributes.position.array.slice()
  }
  const vertex = new T.Vector3()
  let lastDamage = 0
  function deform(car) {
    const [front, rear, right, left] = car.dents
    for (const panel of panels) {
      const position = panel.geometry.attributes.position
      const inverse = panel.matrix.clone().invert()
      for (let i = 0; i < position.count; i++) {
        vertex.fromArray(panel.userData.vertices, i * 3).applyMatrix4(panel.matrix)
        const { x, y, z } = vertex
        const crush = (z < 0 ? front : rear) * Math.max(0, Math.abs(z) - 1.03) ** 2
        const fold =
          (x < 0 ? left : right) * Math.max(0, Math.abs(x) - 0.3) * Math.max(0, 1 - Math.abs(z) * 0.55)
        vertex.z -= Math.sign(z) * crush * (0.34 + 0.045 * Math.sin(x * 12))
        vertex.y += crush * (0.095 * Math.sin(x * 8) + 0.065) + fold * 0.12 * Math.sin(z * 11)
        vertex.x -= Math.sign(x) * fold * (0.46 + 0.12 * Math.cos(y * 18))
        vertex.applyMatrix4(inverse)
        position.setXYZ(i, vertex.x, vertex.y, vertex.z)
      }
      position.needsUpdate = true
      panel.geometry.computeVertexNormals()
    }
    lastDamage = car.damage
  }
  function update(
    car,
    view,
    {
      dark = 0,
      rain = 0,
      passengerDoor = 0,
      driverOpen = 0,
      disguised = false,
      tone = 0xff9710,
      elapsed = 0,
      lowered = 0,
      station,
      clock,
    } = {},
  ) {
    const night = dark > 0.5
    if (paint.userData.tone !== tone) paint.color.setHex((paint.userData.tone = tone))
    if (car.damage !== lastDamage) deform(car)
    group.position.set(car.x, elevation(car.x, car.z) + car.lift, car.z)
    group.rotation.set(
      car.pitch + slope(car, car.yaw),
      -car.yaw,
      slope(car, car.yaw + Math.PI / 2) + (car.rideRoll || 0),
      'YXZ',
    )
    shell.rotation.x = car.tilt
    shell.rotation.z = car.bank || 0
    shell.visible = view !== 1 && !disguised
    contact.visible = !disguised
    for (const patch of patches) patch.visible = !disguised
    cabinView.update(car, { shown: view === 1, disguised, rain, elapsed, night, raised: lowered, station, clock })
    wheels.forEach((w) => (w.rotation.y = -car.steer * 0.46))
    for (const [side, bulb] of indicators) bulb.emissive.setHex(blinking(car, side) ? 0xffbc13 : 0)
    red.emissive.setHex(car.brake ? 0xff1506 : night ? 0xc60d03 : 0x440000)
    lamp.emissive.setHex(night ? 0xfff1b5 : 0)
    paint.emissive.copy(paint.color).multiplyScalar(night ? 0.1 : 0)
    paint.reflectivity = night ? 0.023 : 0.074
    glass.reflectivity = night ? 0.08 : 0.32
    chrome.reflectivity = night ? 0.35 : 0.88
    doors.update(driverOpen, passengerDoor, !disguised)
  }
  return { group, shell, cabin: cabinView.interior, update, mirrors: cabinView.mirrors }
}
