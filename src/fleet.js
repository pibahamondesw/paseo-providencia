import { isTaxi } from './transit.js'
import * as T from 'three'
import { lerp } from './drive.js'
import { wetCoat } from './wetcoat.js'
import { wetness } from './atmosphere.js'
import { coachwork } from './coachwork.js'
import { markingMaterial, patrolGreen, patrolLivery, patrolMarkings, unitOf } from './carabineros.js'
import { busBody, busFinishes, busKindOf, busLogos, busSigns, routeOf } from './bus.js'
import { fireEngineBody } from './fire-engine.js'
import { modelFor, models, traffic } from './car-models.js'
import { badgeMaterial, badges, brandOf, registerModels } from './badges.js'

const ink = 0x15181d,
  trim = 0x23262c,
  glass = 0x1c2c38,
  chrome = 0xc9ced4,
  rubber = 0x16171a,
  lens = 0xf6f3e4,
  ember = 0x9c1420,
  plate = 0xf4f2e8

registerModels(Object.values(models).map(({ name }) => name))

export const patrolCars = ['charger', 'xtrail', 'sedan', 'durango']
const taxis = ['soluto', 'yaris', 'accent']
export const modelOf = (a) => {
  if (a.bus) return busKindOf(a)
  if (a.police) return a.model ?? patrolCars[Math.floor(a.seed) % patrolCars.length]
  if (a.model) return a.model
  const seed = Math.floor(a.seed)
  return seed % 6 === 0 ? taxis[Math.floor(seed / 6) % taxis.length] : modelFor(seed)
}
export { isTaxi, models }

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
  if (livery === 'bus') return busBody(sheet(), model)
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
export const solidsFirst = -0.5

export function bodywork(transparent = false) {
  const material = new T.MeshPhongMaterial({
    vertexColors: true,
    envMap: skyline(),
    combine: T.MixOperation,
    reflectivity: 1,
    specular: 0x3a3a3a,
    shininess: 60,
    side: T.DoubleSide,
    transparent: true,
    forceSinglePass: true,
  })
  if (transparent) Object.assign(material, { opacity: 0.42, depthWrite: false })
  material.onBeforeCompile = (shader) => {
    wetCoat(shader, wetness)
    shader.uniforms.reflectionLevel = reflectionLevel
    shader.vertexShader =
      `attribute vec2 finish;
      attribute vec3 wheel;
      attribute vec4 dents;
      attribute vec4 motion;
      attribute float polish;
      varying float shine;
      varying float coverage;
      varying vec3 lampLight;
      float lampOn(float bit){return mod(floor(motion.w/bit+.01),2.);}
      ` +
      shader.vertexShader
        .replace(
          '#include <color_vertex>',
          `#include <color_vertex>
        bool painted=abs(finish.x-1.)<.5;
        vColor.rgb=painted?color.rgb*instanceColor.rgb:color.rgb;
        vColor.rgb=mix(vColor.rgb,vec3(.3,.265,.22),(1.-polish)*(painted?.3:.18)*smoothstep(1.05,.15,position.y));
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
        shine=finish.y*(painted?polish*1.15:mix(.35,.9,polish));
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
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a*=coverage;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=lampLight;')
        .replace('#include <specularmap_fragment>', 'float specularStrength=shine*reflectionLevel;')
  }
  return material
}

const spotless = 0.14
export const polishOf = ({ seed = 0, police }) => {
  if (police) return 0.45
  const care = (Math.abs(seed) * 5.317) % 1
  return care > 1 - spotless ? 0.75 + (care - 1 + spotless) * 1.7 : 0.08 + care * 0.3
}

const variants = [...traffic.map((model) => [model]), ...patrolCars.map((model) => [model, 'police']), ['sprinter', 'ambulance']]
for (const model of taxis) variants.push([model, 'taxi'])
for (const kind of ['yutong', 'byd', 'doble']) variants.push([kind, 'bus'])
const liveryOf = (a) => (a.bus ? 'bus' : a.police ? 'police' : isTaxi(a) ? 'taxi' : undefined)
const variantKey = (model, livery) => model + (livery ? ' ' + livery : '')

const painted = typeof document !== 'undefined'
function decorate(model, livery, spec, frame) {
  if (!painted) return []
  if (livery === 'bus') return [[busLogos(model), busFinishes().logos], [busSigns(model), busFinishes().signs]]
  if (livery === 'police') return [[patrolMarkings(spec, frame), markingMaterial()]]
  return brandOf(spec.name) ? [[badges(spec, frame), badgeMaterial()]] : []
}
const decalUnit = (a) => (a.bus ? routeOf(a) : a.police ? unitOf({ model: modelOf(a), seed: a.seed }) : 0)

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
    const polish = new T.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(T.DynamicDrawUsage)
    geometry.setAttribute('polish', polish)
    const mesh = new T.InstancedMesh(geometry, material, capacity)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.setColorAt(0, tint.setHex(0xffffff))
    mesh.instanceColor.setUsage(T.DynamicDrawUsage)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.frustumCulled = false
    mesh.renderOrder = solidsFirst
    mesh.count = 0
    scene.add(mesh)
    const overlay = (geometry, material) => {
      const units = new T.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(T.DynamicDrawUsage)
      geometry.setAttribute('unit', units)
      const decals = new T.InstancedMesh(geometry, material, capacity)
      decals.frustumCulled = false
      decals.receiveShadow = true
      decals.count = 0
      scene.add(decals)
      return { mesh: decals, units }
    }
    const line = { mesh, decals: decorate(model, livery, spec, frame).map((pair) => overlay(...pair)), dents, motion, polish, spec, frame }
    lines.set(key, line)
    return line
  }
  return {
    begin() {
      for (const { mesh, decals } of lines.values()) {
        mesh.count = 0
        for (const { mesh } of decals) mesh.count = 0
      }
    },
    park(a, matrix, visibility, lights = 0) {
      const line = lineFor(variantKey(modelOf(a), liveryOf(a)))
      const { mesh } = line
      if (mesh.count < capacity) {
        const i = mesh.count++
        const [front, rear, right, left] = a.dents ?? [0, 0, 0, 0]
        mesh.setMatrixAt(i, matrix)
        line.polish.setX(i, polishOf(a))
        if (visibility === 1)
          for (const { mesh: decals, units } of line.decals) {
            units.setX(decals.count, decalUnit(a))
            decals.setMatrixAt(decals.count++, matrix)
          }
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
      for (const { mesh, decals, dents, motion, polish } of lines.values()) {
        mesh.visible = mesh.count > 0
        for (const { mesh: decal, units } of decals) {
          decal.visible = decal.count > 0
          decal.instanceMatrix.needsUpdate = units.needsUpdate = true
        }
        if (!mesh.count) continue
        for (const [attribute, size] of [
          [mesh.instanceMatrix, 16],
          [mesh.instanceColor, 3],
          [dents, 4],
          [motion, 4],
          [polish, 1],
        ]) {
          attribute.clearUpdateRanges()
          attribute.addUpdateRange(0, mesh.count * size)
          attribute.needsUpdate = true
        }
      }
    },
  }
}

export const fireEngine = () => fireEngineBody(sheet())
