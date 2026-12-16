import * as T from 'three'
import { elevation, slope } from './terrain.js'
import { bodywork, carParts, fireEngine, geometryOf } from './fleet.js'
import { services } from './services.js'
import { blinking, clamp } from './drive.js'

function lettering(text, color, background, width = 512, height = 96) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const c = canvas.getContext('2d')
  if (background) {
    c.fillStyle = background
    c.fillRect(0, 0, width, height)
  }
  c.fillStyle = color
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = `900 ${Math.floor(height * 0.74)}px Arial`
  c.fillText(text, width / 2, height * 0.54, width * 0.95)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.MeshLambertMaterial({ map, transparent: !background, depthWrite: !!background })
}

const signs = {
  taxi: ({ frame }) => [
    { text: 'TAXI', color: '#111', at: [0, 1.46, frame.front + 1.92 + 0.11], size: [0.4, 0.11], yaw: 0 },
    { text: 'SAN 6748', color: '#f7b813', at: [1, 0.66, -0.35], size: [0.62, 0.13], sides: true },
  ],
  police: () => [
    { text: 'CARABINEROS', color: '#ffffff', at: [1, 0.6, 0.15], size: [1.75, 0.2], sides: true },
  ],
  ambulance: () => [
    { text: 'AMBULANCIA', color: '#c8202a', at: [1, 1.95, 0.95], size: [2.5, 0.42], sides: true },
    { text: 'SAMU', color: '#1d4f9c', at: [1, 1.5, 1.4], size: [1.2, 0.36], sides: true },
    { text: 'AMBULANCIA', color: '#c8202a', at: [0, 1.35, 3.04], size: [1.35, 0.25], yaw: 0 },
  ],
  fire: () => [
    { text: 'BOMBEROS', color: '#ffffff', at: [1, 1.29, 1], size: [2.3, 0.2], sides: true },
    { text: 'BOMBEROS', color: '#c92a22', at: [0, 1.8, 4.15], size: [1.5, 0.28], yaw: 0 },
  ],
}

function buildVehicle(kind) {
  const service = services[kind]
  const built = kind === 'fire' ? fireEngine() : carParts(service.model, service.livery)
  const group = new T.Group(),
    shell = new T.Group()
  group.add(shell)
  const solid = bodywork(),
    clear = bodywork(true)
  const states = []
  const addMesh = (layers, material, parent, shift = [0, 0, 0]) => {
    const geometry = geometryOf(layers).translate(...shift.map((v) => -v))
    const dents = new T.InstancedBufferAttribute(new Float32Array(4), 4),
      motion = new T.InstancedBufferAttribute(new Float32Array([0, 0, 1, 0]), 4)
    geometry.setAttribute('dents', dents)
    geometry.setAttribute('motion', motion)
    const mesh = new T.InstancedMesh(geometry, material, 1)
    mesh.setMatrixAt(0, new T.Matrix4())
    mesh.setColorAt(0, new T.Color(service.paint ?? 0xc3211c))
    mesh.frustumCulled = false
    mesh.castShadow = material === solid
    mesh.receiveShadow = true
    parent.add(mesh)
    states.push({ dents, motion })
    return mesh
  }
  const names = [...built.parts.keys()]
  const doorNames = [
    ...new Set(names.filter((name) => /door/.test(name)).map((name) => name.replace('glass ', ''))),
  ]
  const { frame, spec } = built
  addMesh(
    names.filter((name) => name === 'body').map((name) => built.parts.get(name)),
    solid,
    shell,
  )
  const loose = names.filter((name) => name === 'glass body').map((name) => built.parts.get(name))
  if (loose.length) addMesh(loose, clear, shell)
  const doors = new Map()
  for (const name of doorNames) {
    const [, side, row] = name.split(' ')
    const pivot = new T.Group()
    const hinge = [
      (side === 'right' ? 1 : -1) * (frame.half - 0.02),
      0,
      row === 'front' ? frame.doorFront : frame.doorSplit,
    ]
    pivot.position.set(...hinge)
    shell.add(pivot)
    if (built.parts.has(name)) addMesh([built.parts.get(name)], solid, pivot, hinge)
    if (built.parts.has('glass ' + name)) addMesh([built.parts.get('glass ' + name)], clear, pivot, hinge)
    doors.set(side + ' ' + row, pivot)
  }
  if (doors.size) {
    const cabin = new T.Mesh(
      new T.BoxGeometry(frame.half * 1.75, frame.belt * 0.62, frame.doorRear - frame.doorFront + 0.5),
      new T.MeshLambertMaterial({ color: 0x1b1d22, side: T.BackSide }),
    )
    cabin.position.set(0, frame.belt * 0.52, (frame.doorFront + frame.doorRear) / 2 + 0.1)
    shell.add(cabin)
    for (const [x, z] of [
      [-0.36, 0.1],
      [0.36, 0.1],
    ]) {
      const seat = new T.Mesh(
        new T.BoxGeometry(0.48, 0.62, 0.14),
        new T.MeshLambertMaterial({ color: 0x3a3d45 }),
      )
      seat.position.set(x * (frame.half / 0.87), frame.belt * 0.92, lerpDoor(frame) + z)
      seat.rotation.x = 0.16
      shell.add(seat)
    }
  }
  for (const { text, color, at, size, yaw = 0, sides } of signs[kind](built)) {
    const material = lettering(text, color)
    for (const side of sides ? [-1, 1] : [1]) {
      const label = new T.Mesh(new T.PlaneGeometry(...size), material)
      label.position.set(sides ? side * (frame.half + 0.016) : at[0], at[1], at[2])
      label.rotation.y = sides ? (side * Math.PI) / 2 : yaw
      shell.add(label)
    }
  }
  const bulb = (color, w, h, d, x, y, z) => {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color }))
    mesh.position.set(x, y, z)
    shell.add(mesh)
    return mesh
  }
  const beacons =
    service.siren &&
    [-1, 1].map((side) => ({
      side,
      mesh: bulb(
        0xffffff,
        kind === 'fire' ? 0.8 : 0.5,
        0.15,
        0.28,
        side * (kind === 'fire' ? 0.5 : 0.29),
        spec.height + (kind === 'fire' ? 0.02 : 0.1),
        kind === 'fire' ? -3 : frame.front + spec.length * spec.crest + 0.34,
      ),
    }))
  const high = spec.deck === 1
  const tailAt =
    kind === 'fire'
      ? [1.02, 1.15, 4.16]
      : [frame.half * (high ? 0.83 : 0.73), frame.belt * (high ? 0.93 : 0.82), -frame.front + 0.01]
  const headAt = kind === 'fire' ? [0.93, 1.02, -4.16] : [frame.half * 0.7, frame.nose * 0.86, frame.front]
  const lamps = [-1, 1].map((side) => ({
    side,
    brake: bulb(
      0xff230b,
      kind === 'fire' ? 0.2 : frame.half * (high ? 0.13 : 0.31),
      kind === 'fire' ? 0.36 : high ? 0.22 : 0.11,
      0.03,
      side * tailAt[0],
      tailAt[1],
      tailAt[2],
    ),
    head: bulb(0xfff4d2, frame.half * 0.32, 0.1, 0.04, side * headAt[0], headAt[1], headAt[2]),
    turns: [
      bulb(0xff9d1c, 0.12, 0.1, 0.1, side * frame.half * 0.9, headAt[1], headAt[2] + 0.1),
      bulb(0xff9d1c, 0.12, 0.08, 0.05, side * tailAt[0], tailAt[1] - (high ? 0.2 : 0.12), tailAt[2]),
    ],
  }))
  const shade = new T.Mesh(
    new T.PlaneGeometry(spec.width * 1.08, spec.length * 1.02),
    new T.MeshBasicMaterial({ color: 0x15131c, transparent: true, opacity: 0.4, depthWrite: false }),
  )
  shade.rotation.x = -Math.PI / 2
  shade.position.y = 0.05
  group.add(shade)
  function update(car, view, { dark = 0, passengerDoor = 0, driverOpen = 0, time = 0 } = {}) {
    group.position.set(car.x, elevation(car.x, car.z) + (car.lift ?? 0), car.z)
    group.rotation.set(
      (car.pitch ?? 0) + slope(car, car.yaw),
      -car.yaw,
      slope(car, car.yaw + Math.PI / 2) + (car.rideRoll || 0),
      'YXZ',
    )
    shell.rotation.x = car.tilt ?? 0
    shell.rotation.z = (car.bank || 0) * (kind === 'fire' || kind === 'ambulance' ? 1.7 : 1)
    shell.visible = view !== 1
    const [front, rear, right, left] = car.dents ?? [0, 0, 0, 0]
    for (const { dents, motion } of states) {
      dents.setXYZW(0, front, rear, right, left)
      motion.setXYZW(0, -((car.rolled ?? 0) / frame.wheel) % (Math.PI * 2), (car.steer ?? 0) * 0.46, 1, 0)
      dents.needsUpdate = motion.needsUpdate = true
    }
    const rearRow = doors.has('right rear') ? 'right rear' : 'right front'
    for (const [name, pivot] of doors) {
      const open = name === rearRow ? passengerDoor : name === 'left front' ? driverOpen : 0
      pivot.rotation.y = (name.startsWith('right') ? 1 : -1) * 1.1 * clamp(open, 0, 1)
    }
    if (beacons)
      for (const { side, mesh } of beacons) {
        const lit = car.siren && (time * 3.2) % 1 < 0.5 === side > 0
        mesh.material.color.setHex(
          lit
            ? side > 0
              ? 0xff2d2a
              : kind === 'fire'
                ? 0xff2d2a
                : 0x2f7dff
            : side > 0
              ? 0x6b1518
              : kind === 'fire'
                ? 0x6b1518
                : 0x163a78,
        )
      }
    for (const { side, brake, head, turns } of lamps) {
      brake.material.color.setHex(car.brake ? 0xff230b : dark > 0.4 ? 0xa01a1c : 0x6d1018)
      head.material.color.setHex(dark > 0.4 ? 0xfff4d2 : 0xd9d6ca)
      for (const turn of turns) turn.visible = blinking(car, side)
    }
  }
  return { group, update, spec }
}

const lerpDoor = (frame) => (frame.doorFront + frame.doorSplit) / 2 + 0.12

export function serviceGarage(scene) {
  const built = new Map()
  return {
    get(kind) {
      if (!built.has(kind)) {
        const vehicle = buildVehicle(kind)
        scene.add(vehicle.group)
        built.set(kind, vehicle)
      }
      return built.get(kind)
    },
    showOnly(active) {
      for (const [kind, vehicle] of built) vehicle.group.visible = active.has(kind)
    },
    extra(kind) {
      const id = kind + ' backup'
      if (!built.has(id)) {
        const vehicle = buildVehicle(kind)
        scene.add(vehicle.group)
        built.set(id, vehicle)
      }
      return built.get(id)
    },
  }
}
