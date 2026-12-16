import { shelter } from './transit.js'
import { elevation, pavement, bridge } from './terrain.js'
import { storefronts } from './storefront.js'
import { paintCorner } from './corners.js'
import * as T from 'three'
import { paintControl, panel, signTexture } from './signs.js'
import { drawTree } from './trees.js'
import { drawGarden, flatQuad } from './greenery.js'
import { airConditioner, drawEntrance, paintInteriors, shopWindows, weatherWall } from './frontage.js'
import { key, randomSource } from './drive.js'

function texture(size, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  draw(canvas.getContext('2d'))
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  return map
}

function windowLights(glass) {
  return texture(512, (c) => {
    const rand = randomSource(glass ? 941 : 283)
    c.fillStyle = '#000'
    c.fillRect(0, 0, 512, 512)
    const m = glass ? 4 : 18
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const x = i * 128,
          y = j * 128
        const glow = c.createLinearGradient(x, y, x, y + 128)
        glow.addColorStop(0, rand() < 0.75 ? '#ffd389' : '#8bd5ff')
        glow.addColorStop(1, '#402431')
        c.fillStyle = glow
        c.fillRect(x + m, y + m + 14, 128 - 2 * m, 112 - 2 * m)
        c.fillStyle = '#121422'
        c.fillRect(x + 62, y + m + 8, 4, 118 - 2 * m)
      }
  })
}

const windowClock = { value: 0 }
const puddles = { wet: { value: 0 }, sheen: { value: new T.Color() } }

function rainSoaked(shader) {
  Object.assign(shader.uniforms, puddles)
  shader.vertexShader =
    'varying vec3 soaked;varying float upward;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nsoaked=(modelMatrix*vec4(position,1.)).xyz;upward=normal.y;',
    )
  shader.fragmentShader =
    `varying vec3 soaked;varying float upward;uniform float wet;uniform vec3 sheen;
    float spot(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
    float lagoon(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(spot(i),spot(i+vec2(1,0)),f.x),mix(spot(i+vec2(0,1)),spot(i+vec2(1,1)),f.x),f.y);}
    ` +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `if(wet>.01 && upward>.5 && soaked.y<900.){
        vec3 sight=normalize(cameraPosition-soaked);
        float puddle=smoothstep(.46,.8,lagoon(soaked.xz*.23)*.7+lagoon(soaked.xz*.9)*.3);
        float mirror=pow(1.-max(0.,sight.y),5.)*(.3+.5*puddle)+puddle*.14;
        outgoingLight=mix(outgoingLight*(1.-.42*wet),sheen,clamp(mirror*wet*.75,0.,.62));
      }
      #include <opaque_fragment>`,
    )
}

function lightWindowsIndividually(material) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.windowClock = windowClock
    shader.fragmentShader =
      `uniform float windowClock;
      float windowHash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      ` +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
      vec2 pane=floor(vEmissiveMapUv*4.0);
      float habit=windowHash(pane);
      float change=floor(windowClock/(24.0+habit*50.0)+habit*9.0);
      totalEmissiveRadiance*=step(.6,windowHash(pane+change*3.17));`,
      )
  }
}

function facade(glass) {
  return texture(512, (c) => {
    const random = randomSource(845)
    c.fillStyle = '#fffcf6'
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const x = i * 128,
          y = j * 128
        c.fillStyle = '#d7d1cc'
        c.fillRect(x, y, 128, 3)
        c.fillStyle = '#b9b5ac'
        c.fillRect(x, y + 23, 128, 2)
        const m = glass ? 3 : 18
        const g = c.createLinearGradient(0, y, 0, y + 128)
        g.addColorStop(0, '#354757')
        g.addColorStop(1, ['#7097aa', '#b6d9dd', '#93adba', '#687d8c'][Math.floor(random() * 4)])
        c.fillStyle = g
        c.fillRect(x + m, y + m + 8, 128 - 2 * m, 118 - 2 * m)
        c.fillStyle = '#293944'
        c.fillRect(x + m, y + m + 8, 128 - 2 * m, 6)
        if (random() < 0.45) {
          c.fillStyle = '#ebebddab'
          c.fillRect(x + m, y + m + 8, 128 - 2 * m, random() * 52 + 5)
        }
        c.fillStyle = '#f1ebdcb3'
        c.fillRect(x + 62, y + m + 8, 4, 118 - 2 * m)
        if (!glass) {
          c.fillStyle = '#c3b9ae'
          c.fillRect(x + 14, y + 109, 100, 7)
          c.fillStyle = 'white'
          c.fillRect(x + 12, y + 105, 104, 5)
        }
      }
  })
}

const sphere = new T.IcosahedronGeometry(1, 0).attributes.position
const up = new T.Vector3(0, 1, 0)
const tint = new T.Color()
const normal = new T.Vector3()
const edge = new T.Vector3()
class Batch {
  positions = []
  colors = []
  normals = []
  uv = []
  indices = []

  face(a, b, c, d, color, w = 1, h = 1, flat = false) {
    const base = this.positions.length / 3
    tint.set(color)
    const n = flat
      ? up
      : normal
          .set(b[0] - a[0], b[1] - a[1], b[2] - a[2])
          .cross(edge.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]))
          .normalize()
    for (const p of d ? [a, b, c, d] : [a, b, c]) {
      this.positions.push(...p)
      this.normals.push(n.x, n.y, n.z)
      this.colors.push(tint.r, tint.g, tint.b)
    }
    this.uv.push(0, 0, w, 0, w, h)
    this.indices.push(base, base + 1, base + 2)
    if (d) {
      this.uv.push(0, h)
      this.indices.push(base, base + 2, base + 3)
    }
  }

  strip(s, start, end, offset, width, y, color) {
    const point = (t, o) => [s.x + s.dx * t - s.dz * o, y, s.z + s.dz * t + s.dx * o]
    const a = offset - width / 2,
      b = offset + width / 2
    this.face(
      point(start, b),
      point(end, b),
      point(end, a),
      point(start, a),
      color,
      (end - start) / 9,
      width / 9,
      true,
    )
  }

  disk(x, z, r, y, color) {
    const p = (i) => [x + Math.sin((i * Math.PI) / 8) * r, y, z + Math.cos((i * Math.PI) / 8) * r]
    for (let i = 0; i < 16; i++) this.face([x, y, z], p(i), p(i + 1), null, color, 1, 1, true)
  }

  block(x, y, z, w, h, d, color, yaw = 0) {
    const dx = Math.cos(yaw),
      dz = Math.sin(yaw)
    const ring = [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ].map(([a, b]) => [x + (dx * w * a - dz * d * b) / 2, y, z + (dz * w * a + dx * d * b) / 2])
    const roof = ring.map(([u, v, k]) => [u, v + h, k])
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      this.face(ring[i], ring[j], roof[j], roof[i], color)
    }
    this.face(...roof, color)
  }

  leaves(x, y, z, r, color, random) {
    const a = random() * 6,
      dx = Math.cos(a) * r,
      dz = Math.sin(a) * r
    const p = (i) => [
      x + sphere.getX(i) * dx - sphere.getZ(i) * dz,
      y + sphere.getY(i) * r * 1.04,
      z + sphere.getX(i) * dz + sphere.getZ(i) * dx,
    ]
    for (let i = 0; i < sphere.count; i += 3) this.face(p(i), p(i + 1), p(i + 2), null, color)
  }

  mesh(material) {
    const geo = new T.BufferGeometry()
    for (let i = 0; i < this.positions.length; i += 3)
      this.positions[i + 1] += elevation(this.positions[i], this.positions[i + 2])
    for (const [name, array, size] of [
      ['position', this.positions, 3],
      ['normal', this.normals, 3],
      ['color', this.colors, 3],
      ['uv', this.uv, 2],
    ]) {
      geo.setAttribute(name, new T.Float32BufferAttribute(array, size))
    }
    geo.setIndex(this.indices)
    const mesh = new T.Mesh(geo, material)
    mesh.receiveShadow = true
    return mesh
  }
}

function lamp(b, s, x, z, side, lights, pool) {
  const yaw = s.yaw - Math.PI / 2
  const arm = (d, y, w, h, l, c) => b.block(x + s.dz * side * d, y, z - s.dx * side * d, w, h, l, c, yaw)
  arm(0, 0, 0.15, 6.75, 0.15, 0x364554)
  arm(0, 0, 0.28, 0.85, 0.28, 0x303644)
  arm(0.89, 6.69, 0.105, 0.12, 1.89, 0x394751)
  arm(1.96, 6.63, 0.43, 0.19, 1.12, 0x304052)
  const u = x + s.dz * side * 1.96,
    v = z - s.dx * side * 1.96
  lights.block(u, 6.57, v, 0.41, 0.085, 1.03, 0xfff2b3, yaw)
  pool.face([u - 9, 0.2, v + 9], [u + 9, 0.2, v + 9], [u + 9, 0.2, v - 9], [u - 9, 0.2, v - 9], 0xffc77f)
}

export function signAtlas(roads) {
  const names = [...new Set(roads.map(([name]) => name).filter(Boolean))]
  const arrows = ['←', '→', '↔']
  const labels = [...names, ...arrows]
  const columns = 10
  const rows = Math.ceil(labels.length / columns)
  const size = 2048
  const map = texture(size, (c) => {
    const width = size / columns,
      height = size / rows
    c.fillStyle = '#104789'
    c.fillRect(0, 0, size, size)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = 'white'
    labels.forEach((label, i) => {
      const x = ((i % columns) + 0.5) * width,
        y = (Math.floor(i / columns) + 0.5) * height
      if (i < names.length) {
        c.font = 'bold ' + Math.floor(height * 0.72) + 'px sans-serif'
        c.fillText(label, x, y, width - 12)
      } else {
        c.beginPath()
        c.moveTo(x - width * 0.41, y)
        c.lineTo(x + width * 0.41, y)
        for (const side of [-1, 1]) {
          if ((label === '←' && side > 0) || (label === '→' && side < 0)) continue
          c.moveTo(x + 0.14 * width * side, y - 0.28 * height)
          c.lineTo(x + 0.41 * width * side, y)
          c.lineTo(x + 0.14 * width * side, y + 0.28 * height)
        }
        c.strokeStyle = 'white'
        c.lineWidth = height * 0.11
        c.stroke()
      }
    })
  })
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping
  function place(batch, s, x, z, y) {
    const index = names.indexOf(s.name)
    if (index === -1) return
    const w = Math.max(1.65, Math.min(3.55, s.name.length * 0.152))
    for (const side of [-1, 1]) {
      const corner = (offset, height) => [
        x + side * (s.dx * offset - s.dz * 0.103),
        y + height,
        z + side * (s.dz * offset + s.dx * 0.103),
      ]
      const panel = (i, start, end) => {
        const left = ((i % columns) + 0.012) / columns,
          right = ((i % columns) + 0.988) / columns
        const top = 1 - (Math.floor(i / columns) + 0.03) / rows,
          bottom = top - 0.94 / rows
        batch.face(
          corner(start, -0.238),
          corner(end, -0.238),
          corner(end, 0.238),
          corner(start, 0.238),
          0xffffff,
        )
        batch.uv.splice(-8, 8, left, bottom, right, bottom, right, top, left, top)
      }
      const start = -(w + 0.58) / 2
      const direction = s.oneWay * side
      const arrow = names.length + (direction === 0 ? 2 : direction > 0 ? 1 : 0)
      if (direction < 0) {
        panel(arrow, start, start + 0.58)
        panel(index, start + 0.58, -start)
      } else {
        panel(index, start, start + w)
        panel(arrow, start + w, -start)
      }
    }
  }
  return { map, place }
}

function street(s, network, b, asphalt, random, sign, panels, lights, pool, places) {
  const { length, width, lanes, dx, dz } = s
  b.strip(s, -0.2, length + 0.2, 0, 2 * width + 6.8, -0.045, 0xd9ccba)
  b.disk(s.x, s.z, width + 3.4, -0.046, 0xd9ccba)
  b.strip(s, 0, length, 0, 2 * width + 0.58, -0.027, 0x96918c)
  bridge(b, s, places.channel, network)
  for (const item of places.furniture(s)) {
    if (item.kind === 'lamp') lamp(b, s, item.x, item.z, item.side, lights, pool)
    else if (item.kind === 'tree') drawTree(b, item, random)
  }
  for (let i = 0; i < length; i += 9)
    asphalt.strip(s, i - 0.01, Math.min(length, i + 9) + 0.01, 0, 2 * width, 0, 0x757783)
  for (const [x, z] of [
    [s.x, s.z],
    [s.u, s.v],
  ])
    b.disk(x, z, width, -0.009, 0x686b74)
  const cross = (t, o = 0) =>
    network.closest(s.x + dx * t - dz * o, s.z + dz * t + dx * o, s, true)?.edge ?? 100
  for (const corner of s.corners) if (corner.draw) paintCorner(corner.curve, b, asphalt)
  for (const side of [-1, 1]) {
    const corners = s.corners.filter((c) => c.side === side)
    const start = corners.find((c) => c.start)?.trim ?? 0
    const stop = length - (corners.find((c) => !c.start)?.trim ?? 0)
    for (let t = start; t < stop; t += 2) {
      const end = Math.min(stop, t + 2)
      const offset = side * (width - 0.18)
      if (cross((t + end) / 2, offset) < 0.1) continue
      b.strip(s, t, end, offset, 0.11, 0.011, 0xece2c8)
      const mid = (t + end) / 2
      const outer = side * (width + 3.35)
      if (cross(mid, outer) < 1 || cross(t, side * width) < 0 || cross(end, side * width) < 0) continue
      const at = (d, o, h) => [
        s.x + dx * d - dz * side * (width + o),
        h,
        s.z + dz * d + dx * side * (width + o),
      ]
      const face = (o, color) =>
        b.face(at(t, o, -0.095), at(end, o, -0.095), at(end, o, pavement), at(t, o, pavement), color)
      face(0, 0xb6a696)
      face(3.35, 0xc7b8a7)
      b.strip(s, t, end, side * (width + 0.14), 0.28, pavement, 0xffefd4)
      b.strip(s, t, end, side * (width + 1.815), 3.07, pavement, 0xd9ccba)
      b.strip(s, t, t + 0.026, side * (width + 1.81), 3.06, pavement + 0.004, 0xada698)
    }
  }
  for (let j = 1; j < lanes; j++) {
    const offset = j * s.laneWidth - width
    const divider = !s.oneWay && j === Math.floor(lanes / 2)
    const paintLength = divider ? 7 : 2.8
    for (let t = Math.floor(s.start / 7) * 7 - s.start; t < length; t += 7) {
      if (
        t + paintLength < 0 ||
        cross(t + paintLength / 2, offset) < 1 ||
        s.marks.some((m) => Math.abs(m.t - t - 1.4) < 3.8)
      )
        continue
      b.strip(
        s,
        Math.max(0, t),
        Math.min(length, t + paintLength),
        offset,
        divider ? 0.18 : 0.145,
        0.014,
        divider ? 0xffdc70 : 0xfff6da,
      )
    }
  }
  for (const stop of s.stops ?? []) shelter(b, panels, stop, panel)
  for (const m of s.marks) paintControl(b, panels, sign, m)
}

const walls = [0xffedd5, 0xf9ede4, 0xf4d5ad, 0xe69d79, 0xe9e3dc, 0xd1e1dd, 0xf5bf92, 0xfff9ea]
function building({ height, path: points, roof: roofTone }, entrance, network, batches, random, nameOf) {
  const { solid: b, detail, windows, glass, lights } = batches
  const pos = points.map(([x, z]) => new T.Vector2(x, z))
  const area = Math.abs(T.ShapeUtils.area(pos))
  if (area < 38) return
  if (T.ShapeUtils.isClockWise(pos)) pos.reverse()
  const floors = Math.min(
    62,
    Math.max(1, Math.round(height / 3.2) || Math.floor(1.7 + random() * Math.min(8, area / 80))),
  )
  const modern = floors >= 5 && random() < 0.42
  const h = floors * 3.3
  const color = modern ? 0xcaedff : walls[Math.floor(random() * walls.length)]
  const faces = T.ShapeUtils.triangulateShape(pos, [])
  const roof = pos.map((p) => [p.x, h, p.y])
  const tower = Math.floor(random() * 60)
  for (const [a, c, d] of faces) b.face(roof[a], roof[d], roof[c], null, roofTone ?? 0xbcb6ae)
  for (let i = 0; i < pos.length; i++) {
    const a = pos[i],
      d = pos[(i + 1) % pos.length]
    const w = d.distanceTo(a),
      dx = (d.x - a.x) / w,
      dz = (d.y - a.y) / w
    if (!w) continue
    const x = (a.x + d.x) / 2,
      z = (a.y + d.y) / 2
    const wall = { x, z, dx: dz, dz: -dx, width: w, yaw: Math.atan2(dz, dx) }
    const pt = (p, y, offset = 0) => [p.x + dz * offset, y, p.y - dx * offset]
    const side = (batch, y, top, tone, o = 0, u = 1, v = 1) =>
      batch.face(pt(d, y, o), pt(a, y, o), pt(a, top, o), pt(d, top, o), tone, u, v)
    const near = network.closest(x, z, null, true)
    const shop = near && near.edge < 10 && w > 6 && floors >= 2 && near.s.lanes >= 3
    const floor = shop ? 3.3 : 0
    side(
      modern ? glass : windows,
      floor,
      h,
      color,
      0,
      Math.max(1, Math.round(w / 3)) / 4,
      (floors - (shop ? 1 : 0)) / 4,
    )
    const panes = modern ? glass : windows
    for (let n = panes.uv.length - 8; n < panes.uv.length; n += 2) panes.uv[n] += tower + i * 3
    side(b, h - 0.32, h + 0.08, 0xfff4e6, 0.075)
    if (shop) {
      side(b, 0, 3.3, 0x364f5b)
      shopWindows(batches, wall, random)
      const style = random()
      const awning = [0xc95b40, 0x277970, 0xf4be4f, 0x2a536b][Math.floor(random() * 4)]
      side(b, 2.43, 2.76, awning, 1)
      side(b, 2.75, 3.26, 0xffefd8, 0.04)
      const count = style < 0.55 ? Math.ceil(w / 0.51) : 0
      if (!count) b.face(pt(a, 3.06), pt(d, 3.06), pt(d, 2.76, 1), pt(a, 2.76, 1), awning)
      for (let k = 0; k < count; k++) {
        const p = a.clone().lerp(d, k / count),
          q = a.clone().lerp(d, (k + 1) / count)
        b.face(pt(p, 3.06), pt(q, 3.06), pt(q, 2.76, 1), pt(p, 2.76, 1), k % 2 ? awning : 0xfff4d5)
      }
    } else if (near && near.edge < 16) weatherWall(detail, wall, random)
    if (near && near.edge < 22 && w > 3 && floors > 2 && !modern) airConditioner(detail, wall, floors, random)
    if (entrance && Math.hypot(entrance.x - x, entrance.z - z) < 0.05)
      drawEntrance(b, detail, lights, entrance)
    if (!modern && w > 6 && floors > 2 && random() < 0.54) {
      for (let f = 1; f < floors; f++) {
        const y = f * 3.3
        side(b, y, y + 0.28, 0xfff4e4, 0.72)
        side(b, y + 0.28, y + 0.92, 0x748f98, 0.68)
        b.face(pt(a, y, 0.72), pt(d, y, 0.72), pt(d, y), pt(a, y), 0xb6a294)
      }
    }
  }
}

const meadow = (green) => dry.clone().lerp(lush, Math.min(1, Math.max(0, (green - 0.18) / 0.45)))
const yard = (green) => paved.clone().lerp(garden, Math.min(1, Math.max(0, (green - 0.08) / 0.32)))
const dry = new T.Color(0xbdb57a),
  lush = new T.Color(0x7fae4e),
  paved = new T.Color(0xc2b8a2),
  garden = new T.Color(0xa3b873)

function land(points, b, height, color) {
  const path = points.map(([x, z]) => new T.Vector2(x, z))
  const v = path.map((p) => [p.x, height, p.y])
  for (const [a, c, d] of T.ShapeUtils.triangulateShape(path, [])) b.face(v[a], v[d], v[c], null, color)
}

function parapet(batch, { path: [[ax, az], [bx, bz]] }) {
  const yaw = Math.atan2(bx - ax, az - bz),
    length = Math.hypot(bx - ax, bz - az)
  batch.block((ax + bx) / 2, -0.2, (az + bz) / 2, 0.32, 1.05, length + 0.06, 0xc9b598, yaw)
  batch.block((ax + bx) / 2, 0.85, (az + bz) / 2, 0.46, 0.1, length + 0.06, 0xe4d3b5, yaw)
}

const signColors = [
  ['#7c2f2a', '#ffe9c4'],
  ['#3a2a20', '#f2d9a6'],
  ['#1f2430', '#f4c542'],
  ['#f6f8f7', '#12824f'],
  ['#123c7c', '#ffffff'],
  ['#f2efe6', '#2a2d33'],
  ['#22554e', '#f6efd8'],
  ['#b03a34', '#ffffff'],
]
const signSlots = 24

function shopSigns(entries) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 1024
  const c = canvas.getContext('2d')
  const step = 1024 / signSlots
  entries.forEach(({ name, kind, seed }, i) => {
    const [back, ink] = signColors[kind === 5 ? 4 + (Math.floor(seed * 40) % 4) : kind]
    c.fillStyle = back
    c.fillRect(0, i * step, 512, step)
    c.fillStyle = ink
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `${Math.floor(seed * 10) % 2 ? '800' : '700'} ${Math.floor(step * 0.66)}px ${['Georgia', 'Arial', '"Trebuchet MS"', 'Arial'][Math.floor(seed * 30) % 4]}`
    c.fillText(name, 256, (i + 0.54) * step, 486)
  })
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.MeshLambertMaterial({ map, emissiveMap: map, emissive: 0 })
}

export function city(scene, data, network, places) {
  const shops = storefronts(scene, network)
  const cells = new Map(),
    active = new Map()
  const add = (x, z, type, value) => {
    const k = key(x, z)
    if (!cells.has(k)) cells.set(k, { streets: [], green: [], land: [], blocks: [] })
    cells.get(k)[type].push(value)
  }
  for (const s of network.segments) add((s.x + s.u) / 2, (s.z + s.v) / 2, 'streets', s)
  for (const block of data.blocks) add(...block[0], 'blocks', block)
  for (const park of data.parks) add(...park[0], 'green', park)
  const material = (map) => new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, map })
  const noise = texture(512, (c) => {
    const image = c.createImageData(512, 512)
    const rand = randomSource(67)
    for (let i = 0; i < image.data.length; i += 4) {
      const value = 209 + 46 * rand()
      image.data.set([value, value, value, 255], i)
    }
    c.putImageData(image, 0, 0)
  })
  const signs = signAtlas(data.roads)
  const pool = new T.MeshBasicMaterial({
    map: texture(128, (c) => {
      const gradient = c.createRadialGradient(64, 64, 0, 64, 64, 64)
      gradient.addColorStop(0, '#ffffff')
      gradient.addColorStop(1, '#ffffff00')
      c.fillStyle = gradient
      c.fillRect(0, 0, 128, 128)
    }),
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    opacity: 0.28,
  })
  const materials = [
    material(null),
    material(noise),
    material(facade(false)),
    material(facade(true)),
    new T.MeshBasicMaterial({ map: signs.map, side: T.FrontSide }),
    new T.MeshBasicMaterial({ map: signTexture(), alphaTest: 0.45, side: T.DoubleSide }),
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    pool,
  ]
  materials[0].onBeforeCompile = materials[1].onBeforeCompile = rainSoaked
  for (const index of [2, 3]) {
    materials[index].emissiveMap = windowLights(index === 3)
    lightWindowsIndividually(materials[index])
  }
  const interior = material(texture(1024, (c) => paintInteriors(c, 1024)))
  interior.emissiveMap = interior.map
  materials.push(interior, material(null))
  function generate(k) {
    const random = randomSource(k)
    const batches = materials.map(() => new Batch())
    const [solid, road, windows, glass] = batches
    const { streets, green, blocks, land: tiles } = cells.get(k)
    for (const [a, b, c, d, color] of tiles) solid.face(a, b, c, d, color, 1, 1, a[1] === c[1])
    const sign = signs.place.bind(null, batches[4])
    for (const s of streets)
      street(s, network, solid, road, random, sign, batches[5], batches[6], batches[7], places)
    const layers = {
      solid,
      detail: batches[9],
      windows,
      glass,
      lights: batches[6],
      pool: batches[7],
      interiors: batches[8],
    }
    const named = [],
      boards = new Batch()
    for (const house of places.houseOf(k)) {
      if (house.landmark) continue
      const door = places.entrance(house)
      building(house, door, network, layers, random)
      const sign = door && named.length < signSlots && door.edge < 12 ? places.signOf(door) : null
      if (!sign) continue
      const i = named.push({ ...sign, seed: door.seed }) - 1
      const half = Math.min(door.wide * 0.44, 2.9),
        y = door.shop ? 2.78 : 2.95,
        out = door.shop ? 1.04 : 0.16
      const at = (o, h) => [door.x + door.dx * out - door.dz * o, h, door.z + door.dz * out + door.dx * o]
      boards.face(at(half, y), at(-half, y), at(-half, y + 0.52), at(half, y + 0.52), 0xffffff)
      const top = 1 - i / signSlots,
        low = 1 - (i + 1) / signSlots
      boards.uv.splice(-8, 8, 0, low, 1, low, 1, top, 0, top)
    }
    for (const home of places.driveways(k))
      flatQuad(solid, home, -2.5, home.reach + 0.1, 0, 2.7, pavement + 0.012, 0xb9b0a4)
    for (const wall of places.parapets(k)) parapet(solid, wall)
    drawGarden(places.garden(k), layers, random)
    for (const block of blocks) land(block, solid, 0.057, yard(places.vegetation(...block[0])))
    for (const park of green) {
      const [x, z] = park.reduce(([a, b], [u, v]) => [a + u / park.length, b + v / park.length], [0, 0])
      land(park, solid, 0.11, meadow(places.vegetation(x, z)))
    }
    const group = new T.Group()
    if (named.length) {
      const mesh = boards.mesh(shopSigns(named))
      mesh.userData.sign = true
      group.add(mesh)
    }
    batches.forEach((batch, i) => {
      if (!batch.indices.length) return
      const mesh = batch.mesh(materials[i])
      mesh.castShadow = i !== 1 && i < 6
      mesh.userData.detail = i === 9
      group.add(mesh)
    })
    active.set(k, group)
    scene.add(group)
  }
  places.channel.draw({
    face(a, b, c, d, color) {
      const x = (a[0] + c[0]) / 2,
        z = (a[2] + c[2]) / 2
      if (x < -3150 || x > 2640 || z < -2080 || z > 3370) return
      add(x, z, 'land', [a, b, c, d, color])
    },
  })
  let last
  return ({ x, z }, weather) => {
    const { dark, wet } = weather
    shops.update({ x, z }, dark)
    pool.visible = dark > 0.05
    pool.opacity = 0.75 * dark
    puddles.wet.value = wet
    puddles.sheen.value.copy(scene.fog.color)
    for (const index of [2, 3]) materials[index].emissive.setScalar(dark)
    interior.emissive.setRGB(0.09 + 0.6 * dark, 0.08 + 0.49 * dark, 0.07 + 0.3 * dark)
    for (const group of active.values())
      for (const mesh of group.children)
        if (mesh.userData.sign) mesh.material.emissive.setScalar(0.08 + dark * 0.62)
    windowClock.value = performance.now() / 1000
    const center = key(x, z)
    if (center === last) return
    last = center
    const visible = new Set(),
      surrounding = new Set()
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        const k = center + i * 1000 + j
        visible.add(k)
        if (Math.abs(i) <= 1 && Math.abs(j) <= 1) surrounding.add(k)
        if (cells.has(k) && !active.has(k)) generate(k)
      }
    for (const [k, group] of active) {
      const near = surrounding.has(k)
      for (const mesh of group.children) if (mesh.userData.detail) mesh.visible = near
      if (visible.has(k)) continue
      scene.remove(group)
      group.children.forEach((child) => {
        child.geometry.dispose()
        if (!child.userData.sign) return
        child.material.map.dispose()
        child.material.dispose()
      })
      active.delete(k)
    }
  }
}
