import { cityBus } from './bus.js'
import { elevation, slope, pavement } from './terrain.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { distance, point } from './rules.js'
import { clamp, lerp, key, tile } from './drive.js'
import { haloMaterial, roadBeamMaterial } from './glow.js'
import { trafficSignals } from './signals.js'
import { fleet, lampBits, paintOf, solidsFirst } from './fleet.js'
import { beaconModules } from './beacons.js'
import { bicycles } from './bicycles.js'
import { motorcycles } from './motorcycles.js'
import { doorOpening } from './people.js'
import { alloy } from './doors.js'
import { figures } from './figures.js'
import { dogs } from './dogs.js'
import { newTread } from './tread.js'
import { pigeonArtist, plazaFlocks } from './pigeons.js'
import { dutyScenes } from './scenes.js'
import { boardingPoses, passengerSeed } from './boarding.js'
import { forecourtScenes } from './forecourt.js'

const ink = 0x242738,
  chrome = 0xc6cbd1,
  cream = 0xfff7e3,
  iron = 0x2f3438
function fadeMaterial(mat) {
  const soften = mat.userData.soften
  mat.transparent = true
  mat.customProgramCacheKey = () => 'faded' + (mat.userData.softenName ?? !!soften)
  mat.onBeforeCompile = (shader) => {
    soften?.(shader)
    shader.vertexShader =
      'attribute float visibility; varying float coverage;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncoverage=visibility;')
    shader.fragmentShader =
      'varying float coverage;\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a*=coverage;')
  }
}

function vapor(options) {
  const material = new T.MeshLambertMaterial({ transparent: true, depthWrite: false, ...options })
  material.userData.soften = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      'diffuseColor.a*=pow(max(0.,dot(normal,normalize(vViewPosition))),1.5);\n#include <opaque_fragment>',
    )
  }
  return material
}

function speechBubbles(scene) {
  if (typeof document === 'undefined') return () => {}
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 160
  const c = canvas.getContext('2d')
  c.fillStyle = '#ffffff'
  c.strokeStyle = '#1b2430'
  c.lineWidth = 8
  c.lineJoin = 'round'
  c.beginPath()
  c.roundRect(8, 8, 368, 106, 40)
  c.moveTo(168, 114)
  c.lineTo(190, 150)
  c.lineTo(216, 114)
  c.stroke()
  c.fill()
  c.fillStyle = '#1b2430'
  c.font = '800 60px "DM Sans Variable", sans-serif'
  c.textAlign = 'center'
  c.fillText('¡Poncho!', 192, 82)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const material = new T.SpriteMaterial({ map, toneMapped: false, fog: false })
  const bubbles = Array.from({ length: 4 }, () => {
    const bubble = new T.Sprite(material)
    bubble.scale.set(1.25, 0.52, 1)
    bubble.visible = false
    scene.add(bubble)
    return bubble
  })
  return (people) => {
    const shouting = people.filter((p) => p.shout)
    bubbles.forEach((bubble, i) => {
      const p = shouting[i]
      bubble.visible = !!p
      if (p) bubble.position.set(p.x, elevation(p.x, p.z) + (p.ground ?? 0) + 2.2, p.z)
    })
  }
}

export function neighborhood(scene, traffic) {
  const material = new T.MeshLambertMaterial()
  const bright = new T.MeshBasicMaterial()
  let visibility = 1
  const batches = []
  const root = new T.Object3D(),
    part = new T.Object3D()
  const tint = new T.Color()
  function batch(geometry, max, mat = material) {
    fadeMaterial(mat)
    const alpha = new T.InstancedBufferAttribute(new Float32Array(max), 1).setUsage(T.DynamicDrawUsage)
    geometry.setAttribute('visibility', alpha)
    const mesh = new T.InstancedMesh(geometry, mat, max)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.receiveShadow = mesh.castShadow = mat === material
    mesh.renderOrder = mat === material ? solidsFirst : 0
    mesh.count = 0
    scene.add(mesh)
    batches.push(mesh)
    return (color, x, y, z, w, h = w, d = w, rx = 0, ry = 0, rz = 0) => {
      if (mesh.count >= max) return
      part.position.set(x, y, z)
      part.scale.set(w, h, d)
      part.rotation.set(rx, ry, rz)
      part.updateMatrix()
      part.matrix.premultiply(root.matrix)
      alpha.setX(mesh.count, visibility)
      mesh.setMatrixAt(mesh.count, part.matrix)
      mesh.setColorAt(mesh.count++, tint.setHex(color))
    }
  }
  const box = batch(new T.BoxGeometry(), 5000)
  const soft = batch(new RoundedBoxGeometry(1, 1, 1, 1, 0.18), 2048)
  const orb = batch(new T.IcosahedronGeometry(0.5, 1), 2600)
  const tire = batch(new T.CylinderGeometry(0.5, 0.5, 1, 16).rotateZ(Math.PI / 2), 1536)
  const bead = batch(new T.IcosahedronGeometry(0.5, 0), 2800)
  const shade = batch(
    new T.CircleGeometry(0.5, 16).rotateX(-Math.PI / 2),
    512,
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.34, depthWrite: false }),
  )
  const glow = batch(new T.BoxGeometry(), 2048, bright)
  const puff = batch(new T.IcosahedronGeometry(0.5, 2), 320, vapor({ opacity: 0.62 }))
  const blaze = batch(
    new T.IcosahedronGeometry(0.5, 2),
    320,
    vapor({ opacity: 0.95, emissive: 0xff7a1c, emissiveIntensity: 0.55 }),
  )
  const parasol = batch(new T.ConeGeometry(0.5, 1, 8), 96)
  const halo = batch(new T.PlaneGeometry(), 768, haloMaterial())
  const roadBeam = batch(new T.PlaneGeometry().rotateX(-Math.PI / 2), 160, roadBeamMaterial())
  const drawSignals = trafficSignals(scene, { batch, root, halo })
  function place(p, yaw, scale = 1, lift = 0, lean = 0) {
    root.position.set(p.x, lift + elevation(p.x, p.z), p.z)
    root.scale.setScalar(scale)
    root.rotation.set(slope(p, yaw), -yaw, lean + slope(p, yaw + Math.PI / 2), 'YXZ')
    root.updateMatrix()
  }
  function rod(color, x, y, z, u, v, w, r) {
    const dx = u - x,
      dy = v - y,
      dz = w - z
    const length = Math.hypot(dx, dy, dz)
    box(
      color,
      (x + u) / 2,
      (y + v) / 2,
      (z + w) / 2,
      r,
      length,
      r,
      Math.atan2(dz, dy),
      0,
      -Math.asin(dx / length),
    )
  }
  const cars = fleet(scene)
  function indicating(a, side) {
    return (a.signal === side || a.signal === 2) && (traffic.time - (a.signalSince ?? 0)) % 0.8 < 0.42
  }
  function wheelSpray({ speed = 0, seed = 0 }, half, tail) {
    const strength = (traffic.weather?.wet ?? 0) * clamp((Math.abs(speed) - 5) / 12, 0, 1)
    if (strength < 0.08) return
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const age = (traffic.time * 2.6 + i / 3 + seed * 0.37 + side * 0.21) % 1
        const size = (0.16 + age * 0.62) * strength
        puff(0xcfd8de, side * (half - 0.12 + age * 0.12), 0.16 + age * 0.34, tail - 0.5 + age * Math.abs(speed) * 0.13, size, size * 0.6, size * 1.3)
      }
  }
  function vehicleGlow(dark, { half, nose, tail, height, brake }, near) {
    const strength = clamp((dark - 0.3) / 0.5, 0, 1)
    if (near) roadBeam(tint.setHex(0xffeccb).multiplyScalar(strength).getHex(), 0, 0.17, nose - 7.6, half * 7, 1, 15)
    for (const side of [-1, 1]) {
      halo(0xfff0d2, side * half * 0.74, height, nose - 0.08, 0.35 + 0.75 * strength, 0.35 + 0.75 * strength, 1, 0, Math.PI)
      halo(0xff1d10, side * half * 0.8, height + 0.08, tail + 0.08, (brake ? 0.75 : 0.4) * (0.5 + 0.5 * strength), (brake ? 0.6 : 0.3) * (0.5 + 0.5 * strength), 1)
    }
  }
  const lampsOf = (a, lit, flashing = false) =>
    lampBits({
      head: lit || flashing,
      tail: lit,
      brake: a.brake && !a.parked,
      right: indicating(a, 1),
      left: indicating(a, -1),
      running: !a.parked,
    })
  function auto(a, near) {
    if (a.bus) {
      const dark = traffic.weather?.dark ?? 0
      cityBus(a, { place, box, shade, near, park: (a) => cars.park(a, root.matrix, visibility, lampsOf(a, dark > 0.3)) })
      if (dark > 0.3) vehicleGlow(dark, { half: 1.2, nose: -5.5, tail: 5.5, height: 0.8, brake: a.brake }, near)
      return
    }
    place(a, a.yaw, 1, a.ground)
    const dark = traffic.weather?.dark ?? 0
    const flashing = traffic.time < (a.hornUntil ?? 0)
    const lit = !a.parked && dark > 0.3
    const { spec, frame } = cars.park(
      a,
      root.matrix,
      visibility,
      lampsOf(a, lit, flashing),
    )
    const { half, front } = frame
    if(a.schoolVan){
      box(ink,0,1.91,0,.94,.23,.22)
      glow(0xffc532,0,1.94,0,.83,.115,.24)
      for(const side of [-1,1])box(ink,side*half,.92,0,.04,.14,3.6)
    }
    if(a.doorAngle){
      const angle=-a.doorAngle
      const x=-.88+Math.sin(angle)*.575,z=-.75+Math.cos(angle)*.575
      box(paintOf(a),x,.65,z,.09,.61,1.15,0,angle)
      box(0x223547,x,1.13,z,.045,.39,1.12,0,angle)
      box(paintOf(a),x,1.33,z,.055,.045,1.13,0,angle)
      glow(0xff4433,x+.53*Math.sin(angle),.55,z+.53*Math.cos(angle),.105,.064,.065)
    }
    const [crushed, rammed] = a.dents ?? [0, 0]
    shade(0x191728, 0, 0.046, 0, spec.width * 1.28, 1, spec.length * 1.16)
    const nose = front + 0.55 * crushed,
      tail = -front - 0.55 * rammed
    if (a.incident && a.damage > 27) {
      const { age } = a.incident
      for (let i = 0; i < 5; i++) {
        const t = (age * 0.63 + i * 0.2) % 1
        orb(
          0x54565d,
          Math.sin(5 * t) * 0.16,
          1 + t * 1.24,
          nose + 0.25 + t * 0.15,
          0.12 + 0.28 * Math.sin(t * Math.PI),
        )
      }
    }
    if (a.siren || a.police) {
      const barAt = front + spec.length * spec.crest + 0.34
      const modules = beaconModules(traffic.time + (a.seed ?? 0), 'police', 1.12)
      for (const { x, wide, color } of modules) glow(color, x, spec.height + 0.085, barAt, wide, 0.085, 0.24)
      if (dark > 0.25)
        for (const { x, power, hue } of modules) if (power > 0.6) halo(hue, x, spec.height + 0.09, barAt - 0.14, 0.9 * power, 0.7 * power, 1, 0, Math.PI)
    }
    if (near && !a.parked) wheelSpray(a, half, tail)
    if (lit) vehicleGlow(dark, { half, nose, tail, height: spec.height * 0.44, brake: a.brake }, near)
  }
  const cone=batch(new T.CylinderGeometry(.055,.2,.56,10),192)
  function roadworks(a){
    place(a,a.yaw)
    box(0x4e4340,0,.045,0,1.96,.06,11.8)
    for(const side of [-1,1]){
      for(const x of [-.7,.7])box(ink,x,.46,side*6,.08,.92,.12)
      box(cream,0,.76,side*6,2,.36,.13)
      for(let i=-2;i<=2;i++)box(0xf75b23,i*.39,.76,side*6,.18,.36,.15,0,0,-.4)
      glow(0xffb21c,0,1.05,side*6,.24,.18,.13)
    }
    for(const p of a.barriers){
      place(p,a.yaw)
      box(ink,0,.056,0,.46,.1,.46)
      cone(0xff681c,0,.38,0,1)
      cone(cream,0,.42,0,1.1,.16,1.1)
    }
  }
  const bicycle = bicycles({ batch, box, soft, tire })
  const drawMotorcycle = motorcycles({ box, soft, orb, rod, tire, glow })
  const riderJackets = [0x23262d, 0x3d4654, 0x5d2a28, 0x4d5548, 0xd5d3cc]
  const courierBoxes = [0xff6b1a, 0x23b26d, 0xe8384f, 0xffc21c, 0x7a3fd1]
  function motorcycle(a, level) {
    place(a, a.yaw, 1, Math.abs(Math.sin(a.fall || 0)) * 0.38 + (a.curbside ? pavement : 0), a.fall ?? a.lean)
    shade(0x14182d, 0, 0.05, 0, 0.7, 1, 2.3)
    drawMotorcycle(a, { near: level > 0, braking: a.brake, indicating: (side) => indicating(a, side) })
    if (a.delivery) {
      const tone = courierBoxes[Math.floor(a.seed * 3.7) % courierBoxes.length]
      soft(tone, 0, 1.3, 0.5, 0.5, 0.46, 0.44)
      box(cream, 0, 1.3, 0.73, 0.3, 0.12, 0.01)
    }
    people.person({ moto: true, seed: a.seed, top: a.delivery ? 0x23262d : riderJackets[Math.floor(a.seed * 2.3) % riderJackets.length], activity: null }, 0, level, traffic.time)
  }
  function scooter(a, level) {
    place(a, a.yaw, 1, 0, a.lean ?? 0)
    shade(0x14182d, 0, 0.05, 0, 0.4, 1, 1.4)
    box(0x2c3035, 0, 0.13, 0, 0.15, 0.05, 0.78)
    for (const z of [-0.4, 0.4]) box(ink, 0, 0.1, z, 0.06, 0.2, 0.2)
    rod(0x8d969c, 0, 0.14, -0.4, 0, 1.06, -0.44, 0.035)
    box(ink, 0, 1.06, -0.44, 0.46, 0.035, 0.035)
    glow(0xfff5cd, 0, 0.95, -0.47, 0.06, 0.05, 0.02)
    place(a, a.yaw, 1, 0.15, a.lean ?? 0)
    people.person({ seed: a.seed, idle: true, speed: 0, activity: null }, 0, level, traffic.time)
  }
  function paperBag(x, y, z) {
    const paper = 0xc48747
    box(paper, x, y - 0.34, z, 0.37, 0.43, 0.232)
    box(0xf0c584, x, y - 0.14, z, 0.388, 0.059, 0.244)
    box(0x90512c, x, y - 0.112, z, 0.339, 0.012, 0.193)
    for (const side of [-1, 1]) {
      const front = z + side * 0.124
      for (const i of [-1, 1])
        rod(0x925b31, x + i * 0.09, y - 0.125, front, x + i * 0.067, y + 0.018, front, 0.019)
      box(0x925b31, x, y + 0.018, front, 0.145, 0.019, 0.019)
      orb(0x246445, x, y - 0.326, front, 0.129, 0.157, 0.016)
      box(cream, x, y - 0.326, front + side * 0.006, 0.022, 0.08, 0.016, 0, 0, -0.5)
    }
  }
  function swingDoor(door, opening) {
    const angle = 1.35 * opening * opening * (3 - 2 * opening)
    const across = Math.cos(angle),
      out = Math.sin(angle)
    const { tone, glass, out: face } = door.look
    place(door, door.yaw, 1, pavement)
    box(0x14161b, 0, 1.1, -face - 0.02, 1, 2.2, 0.02)
    const leaf = (color, at, y, wide, high, thick) =>
      box(color, 0.5 - across * at, y, -face - 0.055 - out * at, wide, high, thick, 0, angle)
    leaf(tone, 0.5, 1.1, 1, 2.2, 0.045)
    if (glass) leaf(0x6f8791, 0.5, 1.1, 0.88, 2.06, 0.052)
    leaf(chrome, 0.92, 1.05, 0.03, 0.2, 0.11)
  }
  const people = figures(scene, batch, {
    root,
    visibility: () => visibility,
    box,
    soft,
    orb,
    rod,
    tire,
    glow,
    paperBag,
  })
  const groundOf = (p) => p.ground ?? (p.mark && Math.abs(p.offset) > p.mark.width ? pavement : 0)
  function liftOf(p) {
    const sit = p.sit ? (p.onGrass ? -0.34 : p.seated ? 0.02 : 0) + (p.lift || 0) : 0
    return (
      (p.hop || 0) +
      sit +
      groundOf(p) +
      Math.abs(Math.sin(p.fall || 0)) * (p.bike ? 0.32 : 0.14) +
      (p.raised || 0)
    )
  }
  function person(p, step, level) {
    const height = people.heightOf(p)
    if (p.recline) {
      const feet = { x: p.x - Math.sin(p.yaw) * 0.9 * height, z: p.z + Math.cos(p.yaw) * 0.9 * height }
      place(feet, p.yaw + Math.PI, height, groundOf(p) + 0.14)
      root.rotation.x = Math.PI / 2
      root.updateMatrix()
    } else place(p, p.yaw, p.bike ? Math.min(1.04, height) : height, liftOf(p), p.fall || 0)
    if (p.bike) bicycle(p.seed, step, level)
    const rain = traffic.weather?.rain ?? 0
    const sheltered =
      p.light ||
      p.bike ||
      p.runner ||
      p.uniform ||
      p.sit ||
      p.fall ||
      p.driver ||
      p.customer ||
      p.inside ||
      p.recline
    p.umbrella =
      rain > 0.2 && !sheltered && (p.seed * 7.3) % 1 < 0.72
        ? [0x1f2430, 0x9c2f3b, 0x2a5c8a, 0xd9b13b, 0x46604a][Math.floor(p.seed * 11) % 5]
        : null
    const hand = people.person(p, step, level, traffic.time)
    if (p.dog) dog(p, step, level, traffic.time, hand)
    if (p.stroller) people.stroller(p.stroller)
  }
  const drawForecourts = forecourtScenes({ place, box, rod, glow, person, auto })
  const drawDuty = dutyScenes({ place, box, soft, orb, puff, blaze, glow, rod, tire, person })
  const levelAt = (d) => (d < 17 ? 2 : d < 42 ? 1 : 0)
  const dog = dogs({ batch, root, place, orb, bead, rod, tire, shade })
  const propShapes = {
    bin(tone) {
      soft(tone < 5 ? 0x2d6a57 : 0x3b566b, 0, 0.46, 0, 0.46, 0.86, 0.46)
      box(ink, 0, 0.93, 0, 0.5, 0.08, 0.5)
      box(cream, 0, 0.62, -0.235, 0.2, 0.2, 0.02)
    },
    planter(tone) {
      soft(0xa65f43, 0, 0.26, 0, 0.72, 0.5, 0.72)
      orb(tone < 5 ? 0x5d8f43 : 0x3f7a52, 0, 0.72, 0, 0.8, 0.62, 0.8)
      for (let i = 0; i < 4; i++)
        orb(
          [0xe8505b, 0xf9c74f, 0xf3a5c8][i % 3],
          Math.cos(i * 1.7) * 0.26,
          0.95,
          Math.sin(i * 1.7) * 0.26,
          0.15,
        )
    },
    bench() {
      for (let i = 0; i < 3; i++) box(0xb0763f, 0, 0.46, -0.16 + i * 0.16, 1.5, 0.05, 0.13)
      for (let i = 0; i < 2; i++) box(0xb0763f, 0, 0.66 + i * 0.17, 0.27 + i * 0.04, 1.5, 0.13, 0.05)
      for (const side of [-1, 1]) {
        box(0x2c3a40, side * 0.62, 0.23, 0, 0.07, 0.44, 0.44)
        box(0x2c3a40, side * 0.62, 0.66, 0.31, 0.07, 0.48, 0.06)
      }
    },
    table(tone) {
      const canvasTone = [0xf0ebe0, 0x8c2f2a, 0x2d5145, 0xd9a13a][Math.floor(tone * 1.9) % 4]
      rod(iron, 0, 0.02, 0, 0, 0.73, 0, 0.05)
      box(iron, 0, 0.02, 0, 0.42, 0.03, 0.42)
      soft(0x8a5a36, 0, 0.74, 0, 0.68, 0.04, 0.68)
      orb(0xffffff, 0.14, 0.79, 0.08, 0.08)
      if (tone % 1 < 0.6) {
        rod(0xb9b4a8, 0, 0.75, 0, 0, 2.3, 0, 0.04)
        parasol(canvasTone, 0, 2.28, 0, 1.9, 0.42, 1.9)
      }
      for (const side of [-1, 1]) {
        soft(0x9a6a42, side * 0.66, 0.45, 0, 0.38, 0.035, 0.38)
        soft(0x9a6a42, side * 0.84, 0.72, 0, 0.03, 0.2, 0.36, 0, 0, side * -0.12)
        for (const z of [-0.16, 0.16]) {
          rod(iron, side * 0.5, 0, z, side * 0.52, 0.44, z, 0.022)
          rod(iron, side * 0.83, 0, z, side * 0.85, 0.82, z, 0.022)
        }
      }
    },
  }
  function streetProp(p) {
    const { knock } = p
    const roll = knock?.roll ?? 0
    place(
      p,
      p.yaw + (knock?.yaw ?? 0),
      1,
      pavement + (knock?.height ?? 0) + Math.sin(roll) * p.reach * 0.8,
      roll,
    )
    propShapes[p.kind](p.seed)
  }
  const drawPigeon = pigeonArtist({ batch, bead, orb, root })
  const flockAt = plazaFlocks()
  function pigeons(birds, car, time) {
    for (const bird of birds) {
      place(bird, bird.yaw, bird.build * 1.12, bird.lift + (bird.home ? 0.13 : 0.02))
      drawPigeon(bird, time, distance(bird, car) < 28)
    }
  }
  function waterJets(plaza, time) {
    place(plaza, 0)
    for (let i = 0; i < 18; i++) {
      const t = (time * 0.9 + i / 18) % 1
      const angle = i * 2.4
      const radius = t * 1.35
      bead(
        0xd4f2f7,
        Math.cos(angle) * radius,
        1.5 + 2.6 * t - 3.4 * t * t,
        Math.sin(angle) * radius,
        0.1 + 0.05 * t,
      )
    }
  }
  function pondJet({ x, z, seed, tall }, time) {
    place({ x, z }, 0)
    const reach = tall ? 4.6 : 1.8
    const drops = tall ? 34 : 18
    for (let i = 0; i < drops; i++) {
      const t = (time * 0.62 + seed + i / drops) % 1
      const angle = i * 2.4 + seed
      const radius = t * t * (tall ? 1.1 : 0.8)
      bead(0xf1fafc, Math.cos(angle) * radius, 0.45 + reach * 4 * t * (1 - t), Math.sin(angle) * radius, 0.1 + 0.1 * t)
    }
  }
  function drawPondJets(car, time, isBehindCamera) {
    for (const i of [-1, 0, 1])
      for (const j of [-1, 0, 1])
        for (const { jets } of traffic.places.garden(key(car.x + i * tile, car.z + j * tile)).ponds ?? [])
          for (const jet of jets) {
            visibility = clamp(((jet.tall ? 230 : 130) - distance(car, jet)) / 20, 0, 1)
            if (visibility > 0 && !isBehindCamera(jet, 6)) pondJet(jet, time)
          }
  }
  function play(g, time) {
    const cycle = ((time + g.seed) % 3.6) / 1.8
    const f = cycle % 1
    const x = (cycle < 1 ? 1 : -1) * (f * 3.68 - 1.84)
    for (const side of [-1, 1]) {
      const kick = Math.max(0, 1 - Math.abs(x - side * 1.84) * 2)
      person(
        {
          x: g.x + side * 2.16,
          z: g.z + Math.sin(time * 2) * 0.22,
          yaw: (-side * Math.PI) / 2,
          ground: 0.11,
          seed: g.seed + (side + 1) * 2,
          child: true,
        },
        kick * 1.6 + 0.24 * Math.sin(time * 6),
        1,
      )
    }
    place(g, 0, 1, 0.11)
    const y = 0.125 + 0.91 * Math.abs(Math.sin(f * Math.PI * 2)) * (1 - f)
    shade(0x191728, x, 0.01, 0, 0.28, 1, 0.28)
    orb(cream, x, y, 0, 0.244)
    orb(ink, x, y, 0, 0.26, 0.14, 0.25, time * 7)
  }
  function ball(spot, height, spin) {
    place(spot, 0, 1, height)
    orb(cream, 0, 0, 0, 0.36)
    orb(0xe6441a, 0, 0, 0, 0.38, 0.17, 0.38, spin)
  }
  const smoke = Array.from({ length: 9 }, () => {
    const cloud = new T.Mesh(
      new T.IcosahedronGeometry(1, 1),
      new T.MeshBasicMaterial({ transparent: true, color: 0x646976, depthWrite: false }),
    )
    scene.add(cloud)
    return cloud
  })
  const shouts = speechBubbles(scene)
  let departure
  return (car, trip, chase, collection, cabin = false) => {
    for (const mesh of batches) mesh.count = 0
    cars.begin()
    people.begin(traffic.weather?.currentSeason)
    const { time } = traffic
    smoke.forEach((cloud, i) => {
      cloud.visible = car.damage >= 50
      if (!cloud.visible) return
      const t = (time * 0.67 + i / smoke.length) % 1
      const p = point(car, -1.57 - t * car.speed * 0.16, 0.18 * Math.sin(i * 5) + t * 0.32)
      cloud.position.set(p.x, elevation(p.x, p.z) + 0.98 + t * 1.95, p.z)
      cloud.scale.setScalar(0.11 + t * 0.38)
      cloud.material.opacity = (1 - t) * car.damage * 0.0035
    })
    const goal = trip.target
    visibility = 1
    if (!collection && !cabin && car.service !== 'fire' && Number.isFinite(car.yaw)) {
      person(
        {
          ...point(car, car.service === 'ambulance' ? 1.2 : car.service ? 0.02 : -0.08, -0.33),
          yaw: car.yaw,
          sit: 1,
          lift: car.lift + (car.service === 'ambulance' ? 0.42 : 0),
          driver: true,
          uniform: car.outfit ?? 'driver',
          female: car.driverFemale,
          seed: 9,
        },
        0,
        2,
      )
    }
    if (trip.wait && (trip.onboard || trip.delivering)) {
      departure = { goal, stage: trip.stage, passenger: trip.passenger, count: trip.count, time, treads: departure?.goal === goal ? departure.treads : [] }
    }
    if (departure && (trip.race || time < departure.time || time - departure.time > 5)) departure = null
    if (departure && trip.stage === departure.stage + 1) {
      const elapsed = time - departure.time
      const stop = departure.goal
      visibility = clamp(5 - elapsed, 0, 1)
      for (let i = 0; i < (departure.count || 1); i++) {
        const customer = !departure.count
        const walk = elapsed * 1.25
        person(
          {
            ...point({ ...stop, ...(customer ? stop.door : stop.curb) }, walk - i * 0.94),
            seed: customer ? 5 : passengerSeed(departure.passenger, i),
            yaw: stop.yaw - (Math.PI / 2) * clamp(1 - elapsed * 2, 0, 1),
            ground: pavement,
            tread: (departure.treads[i] ??= newTread()),
            customer,
            bag: customer,
            reach: 0,
          },
          walk * 5,
          2,
        )
      }
      visibility = 1
    }
    if (trip.onboard || (trip.pickup && distance(goal, car) < 125)) {
      if (trip.pickup) visibility = clamp((125 - distance(goal, car)) / 25, 0, 1)
      for (const pose of boardingPoses(trip, car))
        person({ ...pose, wave: pose.waving ? time : undefined }, pose.step, 2)
    }
    if (trip.delivering && distance(goal, car) < 125) {
      visibility = clamp((125 - distance(goal, car)) / 25, 0, 1)
      const received = collection && !collection.bag
      person(
        {
          ...goal.door,
          ground: pavement,
          yaw: goal.yaw - Math.PI / 2,
          seed: 5,
          customer: true,
          bag: received,
          reach: collection?.reach ?? 0,
          wave: collection ? undefined : time,
        },
        0,
        2,
      )
    }
    visibility = 1
    drawDuty(trip, car, time)
    if (!cabin && !collection && traffic.weather?.wet > 0.08) {
      place(car, car.yaw, 1, car.lift)
      wheelSpray(car, 0.85, 1.9)
    }
    if (collection) {
      person({ ...collection, driver: true, uniform: 'driver', seed: 9 }, collection.step, 2)
    } else if (trip.delivering) {
      place(car, car.yaw, 1, car.lift)
      paperBag(0.34, 1.01, 0.08)
    }
    if (trip.race && distance(goal, car) < 185) {
      const { s } = goal,
        w = s.width + 0.16
      const color = trip.race.last ? 0xffca50 : 0x4affdd
      place(goal, s.yaw)
      for (const side of [-1, 1]) {
        box(ink, w * side, 2.92, 0, 0.36, 5.84, 0.49)
        glow(color, w * side, 2.92, 0, 0.13, 5.84, 0.53)
        for (let j = 0; j < 3; j++)
          glow(color, (w - 0.68) * side, 4.35 - j * 0.58, 0, 0.93, 0.16, 0.16, 0, 0, side * 0.6)
      }
      box(ink, 0, 5.74, 0, 2 * w, 0.82, 0.48)
      for (const y of [5.31, 6.16]) glow(color, 0, y, 0, 2 * w + 0.36, 0.1, 0.55)
      for (let i = 0; i < 24; i++) {
        const step = w / 12
        glow(
          trip.race.last ? cream : color,
          -w + step * (i + 0.5),
          5.74 + (i % 2 ? 0.19 : -0.19),
          0,
          step,
          0.38,
          0.51,
        )
      }
      glow(color, 0, 0.052, 0, 2 * w, 0.018, 0.32)
    } else if (!trip.race && !collection && !trip.job?.chase && distance(goal, car) < 125) {
      visibility = clamp((125 - distance(car, goal)) / 25, 0, 1)
      if (!(trip.scene && trip.wait)) {
        place(goal, car.yaw, 1, (trip.scene ? 5.6 : 3.7) + Math.sin(time * 3) * 0.19)
        for (const side of [-1, 1]) glow(0xffcd35, side * 0.46, 0, 0, 1.3, 0.35, 0.39, 0, 0, side * 0.55)
      }
      if (trip.parking) {
        place(goal, goal.yaw, 1, goal.station ? pavement : 0)
        const color = trip.aligned ? 0x4affbd : 0xffc432
        const w = goal.bay?1.16:(goal.s.laneWidth - 0.38) / 2
        const length=goal.bay?6.9:9.7
        for (const side of [-1, 1]) {
          glow(color, w * side, 0.048, 0, 0.1, 0.018, length)
          glow(color, 0, 0.048, side * length/2, w * 2, 0.018, 0.11)
          glow(color, side * 0.33, 0.05, goal.bay?-2.8:-3.45, 0.88, 0.02, 0.16, 0, -side * 0.63)
        }
      }
    }
    const toCar = chase && { x: car.x - chase.x, z: car.z - chase.z }
    const reach = chase && Math.hypot(toCar.x, toCar.z)
    const isBehindCamera = (spot, margin) =>
      chase && (spot.x - chase.x) * toCar.x + (spot.z - chase.z) * toCar.z < -margin * reach
    const visible = (actor, range) => {
      const d = distance(car, actor)
      if (isBehindCamera(actor, actor.bus ? 12 : 7)) return false
      let unobstructed = 1
      if (chase && !actor.walk && d < distance(car, chase) + (actor.bus ? 6 : 3)) {
        const dx = chase.x - car.x,
          dz = chase.z - car.z
        const t = ((actor.x - car.x) * dx + (actor.z - car.z) * dz) / (dx * dx + dz * dz)
        const lateral = Math.abs((actor.x - car.x) * dz - (actor.z - car.z) * dx) / Math.hypot(dx, dz)
        const limit = actor.motorcycle || actor.bike ? 1.03 : actor.bus ? 2.34 : 1.86
        if (t > 0.1) unobstructed = clamp((lateral - limit) / 0.7 + clamp((0.35 - t) / 0.2, 0, 1), 0, 1)
      }
      visibility = Math.min(
        unobstructed,
        clamp((range - d) / 32, 0, 1),
        clamp((time - (actor.born ?? -10)) / 0.72, 0, 1),
        actor.leaving ? clamp((actor.leaving + 5 - time) / 1.5, 0, 1) : 1,
      )
      return visibility > 0
    }
    for (const a of traffic.police) if (visible(a, 160)) auto(a, true)
    for (const a of traffic.incidents ?? []) {
      if (!visible(a, 155)) continue
      if (a.motorcycle) motorcycle(a, 2)
      else if (a.walk || a.bike) person(a, a.incident.age * (a.speed || 0) * 4, 2)
      else auto(a, true)
    }
    for (const b of traffic.birds ?? []) {
      if (!visible(b, 92)) continue
      pigeons([b], car, time)
    }
    for (const p of traffic.visitors ?? []) {
      if (visible(p, 125)) person(p, p.stride, levelAt(distance(car, p)))
    }
    for (const p of traffic.hazards) {
      if (!visible(p, 135)) continue
      person(p, p.bike ? p.spin : (p.stride ?? time * p.speed * 4), levelAt(distance(car, p)))
      if (p.ball) {
        if (p.leaving) visibility *= clamp(1 - (time - p.leaving) / 1.5, 0, 1)
        ball(p.ball, 0.19 + Math.abs(Math.sin(time * 8)) * 0.14, time * 7)
      }
    }
    visibility = 1
    drawSignals(traffic.controls, car, time, traffic.weather?.dark ?? 0)
    for (const a of traffic.cars) {
      const d = distance(car, a)
      if (!visible(a, 150)) continue
      if (a.motorcycle) motorcycle(a, levelAt(d))
      else if (a.scooter) scooter(a, levelAt(d))
      else if (a.bike) {
        person(a, a.spin, levelAt(d))
      } else auto(a, d < 65)
    }
    if(traffic.street){
      for(const a of traffic.street.cars)if(visible(a,150))auto(a,true)
      for(const a of traffic.street.works)if(visible(a,150))roadworks(a)
      for(const p of traffic.street.walkers)if(visible(p,115))person(p,p.stride,levelAt(distance(car,p)))
    }
    if (traffic.forecourt) drawForecourts(traffic.forecourt, car, { time, visible, levelAt })
    for (const a of traffic.parked ?? []) if (visible(a, 150)) auto(a, distance(car, a) < 65)
    for (const a of traffic.places?.displayCars ?? []) if (visible(a, 125)) auto(a, false)
    for (const p of traffic.people) {
      const d = distance(car, p)
      if (!visible(p, 124)) continue
      const opening = d < 60 ? doorOpening(p) : 0
      if (opening > 0) swingDoor(p.door, opening)
      if (p.hidden) continue
      const step = p.exercising
        ? Math.sin(time * 3 + p.seed) * 0.9
        : p.idle
          ? 0
          : (p.stride ?? time * p.speed * 5 + p.seed)
      person(p, step, levelAt(d))
      if (p.playsBall) ball(point(p, 0.5 + 0.12 * Math.sin(step * 0.5), 0.12), pavement + 0.18, step)
    }
    if (traffic.places) {
      for (const prop of traffic.places.propsNear(car, 70)) {
        const d = distance(car, prop)
        visibility = clamp((82 - d) / 14, 0, 1)
        if (visibility > 0 && !isBehindCamera(prop, 3)) streetProp(prop)
      }
      for (const i of [-1, 0, 1])
        for (const j of [-1, 0, 1])
          for (const plaza of traffic.places.garden(key(car.x + i * tile, car.z + j * tile)).plazas) {
            visibility = clamp((95 - distance(car, plaza)) / 20, 0, 1)
            if (visibility === 0 || isBehindCamera(plaza, 14)) continue
            if (plaza.kind === 'fountain') waterJets(plaza, time)
            pigeons(flockAt(plaza, car, time), car, time)
          }
      drawPondJets(car, time, isBehindCamera)
    }
    for (const g of traffic.games) if (visible(g, 115)) play(g, time)
    shouts(traffic.people)
    cars.finish()
    people.finish()
    for (const mesh of batches) {
      for (const [attribute, size] of [
        [mesh.geometry.attributes.visibility, 1],
        [mesh.instanceMatrix, 16],
        [mesh.instanceColor, 3],
      ]) {
        if (!attribute || !mesh.count) continue
        attribute.clearUpdateRanges()
        attribute.addUpdateRange(0, mesh.count * size)
        attribute.needsUpdate = true
      }
    }
  }
}
