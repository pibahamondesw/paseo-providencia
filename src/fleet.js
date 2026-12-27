import * as T from 'three'
import { lerp } from './drive.js'
import { wetCoat } from './wetcoat.js'
import { coachwork } from './coachwork.js'
import { markingMaterial, patrolGreen, patrolLivery, patrolMarkings } from './carabineros.js'

const ink = 0x15181d,
  trim = 0x23262c,
  glass = 0x1c2c38,
  chrome = 0xc9ced4,
  rubber = 0x16171a,
  lens = 0xf6f3e4,
  ember = 0x9c1420,
  plate = 0xf4f2e8

const hatch = { cowl: 0.225, crest: 0.455, fall: 0.845, tail: 0.972, deck: 1 }
const sedan = { cowl: 0.24, crest: 0.445, fall: 0.665, tail: 0.89, deck: 0.96 }
const suv = { cowl: 0.225, crest: 0.415, fall: 0.865, tail: 0.972, deck: 1 }
const silver = 0xaeb5bc

export const models = {
  baleno: { name: 'Suzuki Baleno', length: 3.99, width: 1.745, height: 1.5, base: 2.52, ...hatch, belt: 0.99, nose: 0.8, wheel: 0.33, grille: 'wide', lightBar: false, tailBar: true },
  swift: { name: 'Suzuki Swift', length: 3.86, width: 1.735, height: 1.5, base: 2.45, ...hatch, belt: 1.0, nose: 0.82, wheel: 0.33, grille: 'hexagon', blackRoof: true, tails: [0.6, 0.6, 0.79], quarter: 0.16 },
  morning: { name: 'Kia Morning', length: 3.6, width: 1.595, height: 1.485, base: 2.4, ...hatch, cowl: 0.2, crest: 0.42, belt: 0.98, nose: 0.82, wheel: 0.31, grille: 'slim', rims: 'turbine', quarter: 0.1 },
  p208: { name: 'Peugeot 208', length: 4.06, width: 1.745, height: 1.43, base: 2.54, ...hatch, cowl: 0.245, crest: 0.48, belt: 0.97, nose: 0.79, wheel: 0.34, grille: 'hexagon', blackRoof: true, tailBar: true, rims: 'dark', rise: 0.08 },
  yaris: { name: 'Toyota Yaris', length: 4.43, width: 1.73, height: 1.475, base: 2.55, ...sedan, belt: 0.97, nose: 0.78, wheel: 0.325, grille: 'low' },
  accent: { name: 'Hyundai Accent', length: 4.44, width: 1.76, height: 1.47, base: 2.6, ...sedan, fall: 0.69, belt: 0.98, nose: 0.78, wheel: 0.335, grille: 'hexagon', tailBar: true },
  soluto: { name: 'Kia Soluto', length: 4.3, width: 1.7, height: 1.46, base: 2.57, ...sedan, belt: 0.97, nose: 0.79, wheel: 0.325, grille: 'slim' },
  tucson: { name: 'Hyundai Tucson', length: 4.63, width: 1.865, height: 1.67, base: 2.755, ...suv, belt: 1.14, nose: 1.0, clear: 0.19, cladding: true, wheel: 0.39, grille: 'hexagon', rails: silver, tailBar: true, eyes: [0.42, 0.6, 0.72], rise: 0.07 },
  seltos: { name: 'Kia Seltos', length: 4.39, width: 1.8, height: 1.64, base: 2.61, ...suv, belt: 1.11, nose: 0.98, clear: 0.19, cladding: true, wheel: 0.375, grille: 'wide', rails: silver, lightBar: true, tailBar: true, blackRoof: true },
  tiggo: { name: 'Chery Tiggo 7', length: 4.5, width: 1.84, height: 1.7, base: 2.67, ...suv, belt: 1.14, nose: 1.0, clear: 0.19, cladding: true, wheel: 0.385, grille: 'hexagon', rails: silver, tailBar: true, rims: 'dark' },
  jolion: { name: 'Haval Jolion', length: 4.47, width: 1.84, height: 1.62, base: 2.7, ...suv, belt: 1.1, nose: 0.97, clear: 0.18, cladding: true, wheel: 0.375, grille: 'hexagon', rails: silver, lightBar: false, tailBar: true },
  corolla: { name: 'Toyota Corolla Cross', length: 4.46, width: 1.825, height: 1.62, base: 2.64, ...suv, belt: 1.11, nose: 0.98, clear: 0.18, cladding: true, wheel: 0.38, grille: 'low', rails: ink },
  rav4: { name: 'Toyota RAV4', length: 4.6, width: 1.855, height: 1.685, base: 2.69, ...suv, belt: 1.14, nose: 1.03, clear: 0.2, cladding: true, wheel: 0.39, grille: 'hexagon', rails: ink, rims: 'dark' },
  zs: { name: 'MG ZS', length: 4.32, width: 1.81, height: 1.63, base: 2.585, ...suv, belt: 1.09, nose: 0.94, clear: 0.17, cladding: true, wheel: 0.365, grille: 'hexagon', rails: silver },
  l200: { name: 'Mitsubishi L200', length: 5.3, width: 1.865, height: 1.79, base: 3.13, cowl: 0.25, crest: 0.37, fall: 0.585, tail: 0.63, deck: 1, belt: 1.13, nose: 1.02, clear: 0.25, cladding: true, wheel: 0.4, pickup: true, grille: 'split', rims: 'dark' },
  partner: { name: 'Peugeot Partner', length: 4.4, width: 1.85, height: 1.82, base: 2.79, ...suv, cowl: 0.225, crest: 0.37, fall: 0.965, tail: 0.985, belt: 1.08, nose: 0.92, wheel: 0.34, blind: true, grille: 'low', rims: 'steel' },
  dolphin: { name: 'BYD Dolphin', length: 4.29, width: 1.77, height: 1.57, base: 2.7, ...hatch, cowl: 0.18, crest: 0.4, belt: 1.03, nose: 0.87, wheel: 0.35, grille: 'closed', lightBar: true, tailBar: true, blackRoof: true, rims: 'turbine', droop: 0.06 },
  modely: { name: 'Tesla Model Y', length: 4.75, width: 1.92, height: 1.62, base: 2.89, cowl: 0.185, crest: 0.42, fall: 0.77, tail: 0.955, deck: 1, belt: 1.07, nose: 0.88, clear: 0.17, wheel: 0.39, grille: 'closed', blackRoof: true, tailBar: true, rims: 'turbine', eyes: [0.56, 0.66, 0.75], droop: 0.13 },
  v16: { name: 'Nissan V16', length: 4.33, width: 1.65, height: 1.375, base: 2.43, ...sedan, cowl: 0.28, crest: 0.42, fall: 0.71, tail: 0.85, belt: 0.88, nose: 0.76, square: true, grille: 'slim', wheel: 0.3, rims: 'steel' },
  sedan: { name: 'Toyota Corolla', length: 4.63, width: 1.78, height: 1.435, base: 2.7, ...sedan, belt: 0.97, nose: 0.78, wheel: 0.335, grille: 'low', tailBar: true },
  charger: { name: 'Dodge Charger', length: 5.04, width: 1.905, height: 1.48, base: 3.05, ...sedan, cowl: 0.3, crest: 0.46, fall: 0.7, tail: 0.88, belt: 0.97, nose: 0.84, wheel: 0.37, grille: 'wide', tailBar: true, rims: 'dark' },
  sprinter: { name: 'Mercedes-Benz Sprinter', length: 5.93, width: 2.02, height: 2.62, base: 3.665, cowl: 0.125, crest: 0.25, fall: 0.985, tail: 0.995, deck: 1, belt: 1.22, nose: 1.02, clear: 0.2, wheel: 0.36, blind: true, upright: true, grille: 'wide', rims: 'steel' },
}

const common = [
  'baleno', 'tucson', 'swift', 'morning', 'yaris', 'corolla', 'accent', 'rav4', 'tiggo', 'p208', 'l200', 'jolion', 'seltos', 'soluto', 'zs', 'partner', 'dolphin',
  'modely',
]
const patrolCars = ['charger', 'sedan']
const taxis = ['soluto', 'yaris', 'accent']
export const modelOf = (a) => {
  if (a.police) return a.model ?? patrolCars[Math.floor(a.seed) % patrolCars.length]
  if (a.model) return a.model
  const seed = Math.floor(a.seed)
  return seed % 6 === 0 ? taxis[seed % 3] : common[(seed * 7 + 3) % common.length]
}
export const isTaxi = (a) => !a.police && !a.model && Math.floor(a.seed) % 6 === 0

const paints = [
  0xf4f5f3, 0x8f979e, 0x24272c, 0xe9ebea, 0x9d1f26, 0x1d3f72, 0x5b636b, 0xc3c8cc, 0xf4f5f3, 0x14161a, 0x3b5e80, 0x737a80,
  0xb3241f, 0xf4f5f3, 0x2f4a45, 0x30353b, 0xd8dcde, 0x4a5560, 0x0f2b4d,
]
export const paintOf = (a) =>
  a.police ? patrolGreen : isTaxi(a) ? 0x14161a : (a.paint ?? paints[Math.floor(a.seed * 3) % paints.length])

function sheet() {
  const parts = new Map()
  const tone = new T.Color()
  const origin = { wheel: [0, 0, 0] }
  const layer = (name) => {
    if (!parts.has(name)) parts.set(name, { position: [], normal: [], color: [], finish: [], wheel: [] })
    return parts.get(name)
  }
  function triangle(points, normals, { color, paint = 0, shine = 0.1, part = 'body' }) {
    const target = layer(part)
    tone.setHex(color)
    points.forEach((p, i) => {
      target.position.push(...p)
      target.normal.push(...normals[i])
      target.color.push(tone.r, tone.g, tone.b)
      target.finish.push(paint, shine)
      target.wheel.push(...origin.wheel)
    })
  }
  const facing = (a, b, c) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const size = Math.hypot(...n)
    return size < 1e-9 ? [0, 0, 0] : n.map((value) => value / size)
  }
  function quad(a, b, c, d, style) {
    const n = facing(a, b, c)
    triangle([a, b, c], [n, n, n], style)
    triangle([a, c, d], [n, n, n], style)
  }
  function grid(rows, style, flip = false) {
    const normals = rows.map((row) => row.map(() => [0, 0, 0]))
    const cell = (i, j) => {
      const corners = [
        [i, j],
        [i, j + 1],
        [i + 1, j + 1],
        [i + 1, j],
      ]
      return flip ? corners.reverse() : corners
    }
    const at = ([i, j]) => rows[i][j]
    for (let i = 0; i < rows.length - 1; i++)
      for (let j = 0; j < rows[0].length - 1; j++) {
        const corners = cell(i, j)
        const [a, b, c, d] = corners.map(at)
        const n = facing(a, c, d).map((value, k) => value + facing(a, b, c)[k])
        for (const [u, v] of corners) n.forEach((value, k) => (normals[u][v][k] += value))
      }
    for (const row of normals)
      for (const n of row) {
        const size = Math.hypot(...n) || 1
        n.forEach((value, k) => (n[k] = value / size))
      }
    for (let i = 0; i < rows.length - 1; i++)
      for (let j = 0; j < rows[0].length - 1; j++) {
        const look = style(i, j)
        if (!look) continue
        const corners = cell(i, j)
        const points = corners.map(at)
        const n = look.flat
          ? Array(4).fill(facing(points[0], points[1], points[2]))
          : corners.map(([u, v]) => normals[u][v])
        triangle([points[0], points[1], points[2]], [n[0], n[1], n[2]], look)
        triangle([points[0], points[2], points[3]], [n[0], n[2], n[3]], look)
      }
  }
  function box(x, y, z, w, h, d, style, pitch = 0) {
    const cos = Math.cos(pitch),
      sin = Math.sin(pitch)
    const p = (a, b, c) => {
      const v = (b * h) / 2,
        u = (c * d) / 2
      return [x + (a * w) / 2, y + v * cos - u * sin, z + v * sin + u * cos]
    }
    const faces = [
      [p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1)],
      [p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1)],
      [p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1)],
      [p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1)],
      [p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1)],
      [p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1)],
    ]
    for (const face of faces) quad(...face, style)
  }
  function disc(x, y, z, radius, side, style, segments = 14) {
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2,
        b = ((i + 1) / segments) * Math.PI * 2
      const rim = (angle) => [x, y + Math.cos(angle) * radius, z + Math.sin(angle) * radius]
      const look = typeof style === 'function' ? style(i) : style
      const points = side > 0 ? [[x, y, z], rim(b), rim(a)] : [[x, y, z], rim(a), rim(b)]
      triangle(points, Array(3).fill([side, 0, 0]), look)
    }
  }
  function tire(x, y, z, radius, width, side, steerable) {
    origin.wheel = [y, z, steerable ? 2 : 1]
    const segments = 16
    const inner = x - (side * width) / 2,
      outer = x + (side * width) / 2
    const rows = Array.from({ length: segments + 1 }, (_, i) => {
      const a = (i / segments) * Math.PI * 2
      const ring = (at, r) => [at, y + Math.cos(a) * r, z + Math.sin(a) * r]
      return [
        ring(inner, radius),
        ring(outer - side * 0.02, radius),
        ring(outer, radius * 0.93),
        ring(outer, radius * 0.66),
      ]
    })
    grid(rows, () => ({ color: rubber, shine: 0.04 }), side < 0)
    disc(
      outer - side * 0.012,
      y,
      z,
      radius * 0.68,
      side,
      (i) => ({ color: i % 3 ? 0x2b2e33 : chrome, shine: 0.35 }),
      15,
    )
    disc(outer + side * 0.004, y, z, radius * 0.17, side, { color: chrome, shine: 0.5 }, 8)
    origin.wheel = [0, 0, 0]
  }
  function wheel(x, y, z, radius, width, side, steerable, { count, width: broad, gap, tone, rubber }) {
    origin.wheel = [y, z, steerable ? 2 : 1]
    const inner = x - (side * width) / 2,
      outer = x + (side * width) / 2
    const ringed = (profile, look, segments = 22) =>
      grid(
        Array.from({ length: segments + 1 }, (_, i) => {
          const a = (i / segments) * Math.PI * 2
          return profile.map(([at, r]) => [at, y + Math.cos(a) * r, z + Math.sin(a) * r])
        }),
        () => look,
        side < 0,
      )
    ringed([[inner, radius * 0.96], [inner + side * 0.02, radius], [outer - side * 0.025, radius], [outer, radius * 0.95], [outer, radius * 0.78], [outer - side * 0.012, radius * 0.755]], { color: rubber, shine: 0.05 })
    ringed([[outer - side * 0.006, radius * 0.765], [outer - side * 0.004, radius * 0.7], [outer - side * 0.05, radius * 0.67]], { color: tone, shine: 0.5 })
    disc(outer - side * 0.05, y, z, radius * 0.68, side, { color: 0x15171b, shine: 0.1 }, 18)
    const rim = (angle, r, at) => [at, y + Math.cos(angle) * r, z + Math.sin(angle) * r]
    for (let i = 0; i < count; i++)
      for (const shift of gap ? [-gap / 2, gap / 2] : [0]) {
        const a = (i / count) * Math.PI * 2
        const near = outer - side * 0.016,
          far = outer - side * 0.008
        const blade = [
          rim(a + shift * 0.5 - broad * 0.7, radius * 0.16, near),
          rim(a + shift * 0.5 + broad * 0.7, radius * 0.16, near),
          rim(a + shift * 1.25 + broad * 0.42, radius * 0.7, far),
          rim(a + shift * 1.25 - broad * 0.42, radius * 0.7, far),
        ]
        quad(...(side > 0 ? blade : blade.reverse()), { color: tone, shine: 0.45 })
      }
    disc(outer - side * 0.004, y, z, radius * 0.17, side, { color: tone, shine: 0.5 }, 10)
    disc(outer - side * 0.001, y, z, radius * 0.08, side, { color: 0x23272c, shine: 0.4 }, 8)
    origin.wheel = [0, 0, 0]
  }
  return { parts, quad, grid, box, disc, tire, wheel }
}

const shells = (spec) => {
  const { length, width, height, belt, nose } = spec
  const front = -length / 2
  const along = (t) => front + t * length
  const clear = spec.clear ?? 0.14
  const half = width / 2
  const wheel = spec.wheel ?? 0.31
  const axleFront = along(0.195 + (spec.upright ? -0.03 : 0)),
    axleRear = axleFront + spec.base
  const doorFront = along(spec.cowl) + (spec.upright ? 0.12 : 0.18),
    doorRear = along(lerp(spec.crest, spec.fall, spec.pickup ? 0.97 : spec.upright ? 0.12 : 0.9))
  const doorSplit = spec.blind || spec.pickup === 'single' ? doorRear : lerp(doorFront, doorRear, 0.55)
  return {
    front,
    along,
    clear,
    half,
    wheel,
    axleFront,
    axleRear,
    doorFront,
    doorSplit,
    doorRear,
    height,
    belt,
    nose,
  }
}

const liveries = {
  taxi: (c) => (c.zone === 'roof' || c.zone === 'header' ? 0xf7b813 : undefined),
  police: patrolLivery,
  ambulance: (c) => (c.zone ? undefined : c.band === 3 ? 0xd8262c : c.band === 2 ? 0x1d4f9c : undefined),
}

export function carParts(model, livery) {
  const spec = models[model]
  const frame = shells(spec)
  const s = sheet()
  coachwork(s, spec, frame, liveries[livery])
  if (livery === 'taxi')
    s.box(0, spec.height + 0.07, frame.along(spec.crest) + 0.3, 0.5, 0.14, 0.2, {
      color: 0xffe9a8,
      shine: 0.1,
    })
  if (livery === 'police' || livery === 'ambulance')
    s.box(0, spec.height + 0.02, frame.along(spec.crest) + 0.34, 1.1, 0.05, 0.28, { color: ink, shine: 0.3 })
  return { parts: s.parts, spec, frame }
}

export function geometryOf(layers) {
  const geometry = new T.BufferGeometry()
  for (const [name, size] of [
    ['position', 3],
    ['normal', 3],
    ['color', 3],
    ['finish', 2],
    ['wheel', 3],
  ]) {
    const count = layers.reduce((sum, layer) => sum + layer[name].length, 0)
    const data = new Float32Array(count)
    let offset = 0
    for (const layer of layers) {
      data.set(layer[name], offset)
      offset += layer[name].length
    }
    geometry.setAttribute(name, new T.BufferAttribute(data, size))
  }
  return geometry
}

let surroundings
export function skyline() {
  if (surroundings) return surroundings
  const width = 512,
    height = 256
  const stops = [
    [0, 0x1d1f22],
    [0.4, 0x34373a],
    [0.5, 0x62676a],
    [0.52, 0xe6eef2],
    [0.62, 0xbcd6e8],
    [1, 0x4f86b8],
  ].map(([at, tone]) => [at, new T.Color().setHex(tone, T.LinearSRGBColorSpace)])
  const data = new Uint8Array(width * height * 4)
  const tone = new T.Color(),
    building = new T.Color()
  for (let x = 0; x < width; x++) {
    const around = (x / width) * Math.PI * 2
    const roofline = 0.565 + 0.03 * Math.sin(around * 5) + 0.022 * Math.sin(around * 13 + 1) + 0.012 * Math.sin(around * 29)
    building.setRGB(0.42, 0.41, 0.4).multiplyScalar(0.85 + 0.2 * Math.sin(around * 9))
    for (let j = 0; j < height; j++) {
      const t = j / (height - 1)
      const i = Math.max(1, stops.findIndex(([at]) => at >= t))
      const [from, low] = stops[i - 1],
        [to, high] = stops[i]
      tone.lerpColors(low, high, (t - from) / (to - from))
      if (t > 0.49) tone.lerp(building, Math.max(0, Math.min(1, (roofline - t) / 0.035)))
      data.set([tone.r * 255, tone.g * 255, tone.b * 255, 255], (j * width + x) * 4)
    }
  }
  const map = new T.DataTexture(data, width, height)
  map.colorSpace = T.SRGBColorSpace
  map.mapping = T.EquirectangularReflectionMapping
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  return (surroundings = map)
}

export const lampBits = ({ head, tail, brake, right, left, running }) =>
  Number(!!head) + 2 * Number(!!tail) + 4 * Number(!!brake) + 8 * Number(!!right) + 16 * Number(!!left) + 32 * Number(!!running)
export const reflectionLevel = { value: 1 }

export function bodywork(transparent = false) {
  const material = new T.MeshPhongMaterial({
    vertexColors: true,
    envMap: skyline(),
    combine: T.MixOperation,
    reflectivity: 1,
    specular: 0x3a3a3a,
    shininess: 60,
    side: T.DoubleSide,
  })
  if (transparent) Object.assign(material, { transparent: true, opacity: 0.42, depthWrite: false })
  material.onBeforeCompile = (shader) => {
    wetCoat(shader)
    shader.uniforms.reflectionLevel = reflectionLevel
    shader.vertexShader =
      `attribute vec2 finish;
      attribute vec3 wheel;
      attribute vec4 dents;
      attribute vec4 motion;
      varying float shine;
      varying float coverage;
      varying vec3 lampLight;
      float lampOn(float bit){return mod(floor(motion.w/bit+.01),2.);}
      ` +
      shader.vertexShader
        .replace(
          '#include <color_vertex>',
          `#include <color_vertex>
        vColor.rgb=abs(finish.x-1.)<.5?color.rgb*instanceColor.rgb:color.rgb;
        lampLight=vec3(0.);
        if(finish.x>1.5){
          float kind=finish.x;
          if(kind<2.5)lampLight=vec3(1.,.95,.82)*lampOn(1.)*1.5;
          else if(kind<3.5)lampLight=vec3(1.,.05,.03)*(lampOn(2.)*.42+lampOn(4.)*1.35);
          else if(kind<4.5)lampLight=vec3(1.,.42,.04)*lampOn(8.)*1.7;
          else if(kind<5.5)lampLight=vec3(1.,.42,.04)*lampOn(16.)*1.7;
          else lampLight=vec3(.92,.97,1.)*lampOn(32.)*.85;
        }`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
        shine=finish.y;
        coverage=motion.z;
        if(wheel.z>.5){
          vec2 hub=transformed.yz-wheel.xy;
          float c=cos(motion.x),s=sin(motion.x);
          transformed.yz=wheel.xy+vec2(hub.x*c-hub.y*s,hub.x*s+hub.y*c);
          if(wheel.z>1.5){
            float hubX=sign(transformed.x)*.76;
            vec2 arm=vec2(transformed.x-hubX,transformed.z-wheel.y);
            float k=cos(motion.y),q=sin(motion.y);
            transformed.x=hubX+arm.x*k+arm.y*q;
            transformed.z=wheel.y-arm.x*q+arm.y*k;
          }
        }
        float crush=(transformed.z<0.?dents.x:dents.y)*pow(max(0.,abs(transformed.z)-1.15),2.);
        float fold=(transformed.x<0.?dents.w:dents.z)*max(0.,abs(transformed.x)-.35)*max(0.,1.-abs(transformed.z)*.5);
        transformed.z-=sign(transformed.z)*crush*(.36+.06*sin(transformed.x*12.));
        transformed.y+=crush*(.1*sin(transformed.x*8.)+.05)+fold*.1*sin(transformed.z*11.);
        transformed.x-=sign(transformed.x)*fold*(.46+.12*cos(transformed.y*18.));`,
        )
    shader.fragmentShader =
      'varying float shine;varying float coverage;varying vec3 lampLight;uniform float reflectionLevel;\n' +
      shader.fragmentShader
        .replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
        if(coverage<1.0 && fract(52.982*fract(dot(gl_FragCoord.xy,vec2(0.06711,0.00584))))>=coverage) discard;`,
        )
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=lampLight;')
        .replace('#include <specularmap_fragment>', 'float specularStrength=shine*reflectionLevel;')
  }
  return material
}

const variants = [...common, ...patrolCars, 'sprinter'].map((model) => [
  model,
  patrolCars.includes(model) ? 'police' : model === 'sprinter' ? 'ambulance' : undefined,
])
for (const model of taxis) variants.push([model, 'taxi'])
const variantKey = (model, livery) => model + (livery ? ' ' + livery : '')

export function fleet(scene, capacity = 36) {
  const material = bodywork()
  const lines = new Map()
  const tint = new T.Color()
  function lineFor(key) {
    if (lines.has(key)) return lines.get(key)
    const [model, livery] = variants.find(([m, l]) => variantKey(m, l) === key)
    const { parts, spec, frame } = carParts(model, livery)
    const geometry = geometryOf([...parts.values()])
    const dents = new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(
      T.DynamicDrawUsage,
    )
    const motion = new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(
      T.DynamicDrawUsage,
    )
    geometry.setAttribute('dents', dents)
    geometry.setAttribute('motion', motion)
    const mesh = new T.InstancedMesh(geometry, material, capacity)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.setColorAt(0, tint.setHex(0xffffff))
    mesh.instanceColor.setUsage(T.DynamicDrawUsage)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.frustumCulled = false
    mesh.count = 0
    scene.add(mesh)
    const markings = livery === 'police' ? new T.InstancedMesh(patrolMarkings(spec, frame), markingMaterial(), capacity) : null
    if (markings) {
      markings.frustumCulled = false
      markings.receiveShadow = true
      scene.add(markings)
    }
    const line = { mesh, markings, dents, motion, spec, frame }
    lines.set(key, line)
    return line
  }
  return {
    begin() {
      for (const { mesh } of lines.values()) mesh.count = 0
    },
    park(a, matrix, visibility, lights = 0) {
      const line = lineFor(variantKey(modelOf(a), a.police ? 'police' : isTaxi(a) ? 'taxi' : undefined))
      const { mesh } = line
      if (mesh.count < capacity) {
        const i = mesh.count++
        const [front, rear, right, left] = a.dents ?? [0, 0, 0, 0]
        mesh.setMatrixAt(i, matrix)
        line.markings?.setMatrixAt(i, matrix)
        mesh.setColorAt(i, tint.setHex(paintOf(a)))
        line.dents.setXYZW(i, front, rear, right, left)
        line.motion.setXYZW(
          i,
          -((a.rolled ?? 0) / line.frame.wheel) % (Math.PI * 2),
          a.wheelAngle ?? 0,
          visibility,
          lights,
        )
      }
      return line
    },
    finish() {
      for (const { mesh, markings, dents, motion } of lines.values()) {
        mesh.visible = mesh.count > 0
        if (markings) {
          markings.visible = mesh.visible
          markings.count = mesh.count
          markings.instanceMatrix.needsUpdate = true
        }
        if (!mesh.count) continue
        for (const [attribute, size] of [
          [mesh.instanceMatrix, 16],
          [mesh.instanceColor, 3],
          [dents, 4],
          [motion, 4],
        ]) {
          attribute.clearUpdateRanges()
          attribute.addUpdateRange(0, mesh.count * size)
          attribute.needsUpdate = true
        }
      }
    },
  }
}

export function fireEngine() {
  const s = sheet()
  const spec = { length: 8.2, width: 2.5, height: 3.05, crest: 0.08, deck: 1 }
  const frame = {
    front: -4.1,
    half: 1.25,
    wheel: 0.5,
    axleFront: -2.75,
    axleRear: 2.1,
    nose: 1.15,
    belt: 1.5,
    clear: 0.42,
  }
  const red = { color: 0xffffff, paint: 1, shine: 0.18 },
    steel = { color: 0xb8bec4, shine: 0.35 },
    white = { color: 0xf4f2ea, shine: 0.12 },
    dark = { color: ink, shine: 0.1 },
    window = { color: glass, shine: 0.55 }
  const cabProfile = [
    [-4.1, 0.55, 1.45],
    [-4.06, 0.45, 1.6],
    [-3.82, 0.42, 2.62],
    [-3.6, 0.42, 2.82],
    [-2.02, 0.42, 2.82],
  ]
  for (const side of [-1, 1]) {
    for (let i = 1; i < cabProfile.length; i++) {
      const [z0, b0, t0] = cabProfile[i - 1],
        [z1, b1, t1] = cabProfile[i]
      const x = side * 1.25
      const face = [
        [x, b0, z0],
        [x, b1, z1],
        [x, t1, z1],
        [x, t0, z0],
      ]
      s.quad(...(side < 0 ? face : face.reverse()), { ...red, part: 'body' })
    }
    s.box(side * 1.255, 2.1, -3.2, 0.02, 0.86, 0.82, window)
    s.box(side * 1.255, 2.1, -2.38, 0.02, 0.86, 0.56, window)
    s.box(side * 1.258, 1.4, -2.72, 0.012, 1.9, 0.02, dark)
    s.box(side * 1.27, 1.45, -2.86, 0.04, 0.05, 0.2, steel)
    s.box(side * 1.258, 1.28, 1, 0.014, 0.22, 6.2, white)
    s.box(side * 1.262, 1.12, 1, 0.014, 0.07, 6.2, { color: 0xe9d23c, shine: 0.2 })
    for (let i = 0; i < 4; i++) {
      const z = -1.2 + i * 1.28
      s.box(side * 1.262, 1.98, z, 0.02, 1, 1.12, steel)
      for (let j = 0; j < 5; j++) s.box(side * 1.275, 1.62 + j * 0.18, z, 0.01, 0.02, 1.1, dark)
    }
    s.box(side * 0.93, 1.02, -4.12, 0.42, 0.24, 0.06, { color: lens, shine: 0.5 })
    s.box(side * 1.02, 1.15, 4.12, 0.2, 0.4, 0.05, { color: ember, shine: 0.4 })
    s.box(side * 1.5, 2.15, -3.95, 0.16, 0.5, 0.12, dark)
    s.box(side * 1.37, 2.36, -3.95, 0.2, 0.04, 0.05, dark)
    s.box(side * 0.34, 3.32, 0.5, 0.07, 0.1, 7.1, steel)
    for (const z of [frame.axleFront, frame.axleRear]) {
      s.disc(side * 1.262, 0.52, z, 0.6, side, { color: 0x0c0d10, shine: 0 }, 18)
      s.tire(side * 1.13, 0.5, z, 0.5, 0.3, side, z < 0)
    }
  }
  for (let i = 0; i < 18; i++) s.box(0, 3.32, -2.9 + i * 0.4, 0.66, 0.05, 0.05, steel)
  const slope = (z0, y0, z1, y1, style, half = 1.25) =>
    s.quad([-half, y0, z0], [half, y0, z0], [half, y1, z1], [-half, y1, z1], style)
  for (let i = 1; i < cabProfile.length; i++)
    slope(cabProfile[i - 1][0], cabProfile[i - 1][2], cabProfile[i][0], cabProfile[i][2], red)
  slope(-4.075, 1.66, -3.84, 2.56, window, 1.12)
  slope(-4.1, 0.55, -4.1, 1.45, red)
  s.box(0, 1.02, -4.13, 1.2, 0.36, 0.04, dark)
  s.box(0, 0.6, -4.2, 2.5, 0.3, 0.3, white)
  s.box(0, 1.28, -4.13, 2.1, 0.05, 0.05, { color: chrome, shine: 0.6 })
  s.box(0, 1.8, 1.04, 2.5, 2.14, 6.14, red)
  s.box(0, 2.94, 1.04, 2.5, 0.14, 6.14, white)
  s.box(0, 0.62, 0.2, 2.1, 0.4, 7.4, dark)
  s.box(0, 1.7, 4.12, 1.9, 1.5, 0.03, steel)
  s.box(0, 0.64, 4.18, 2.44, 0.24, 0.16, white)
  s.box(0, 2.95, -3, 1.9, 0.12, 0.34, dark)
  s.box(0, 3.14, -1.65, 0.3, 0.5, 0.3, { color: 0xc9332a, shine: 0.2 })
  s.box(0, 3.42, -1.95, 0.11, 0.11, 0.8, steel, 0.1)
  return { parts: s.parts, spec, frame }
}
