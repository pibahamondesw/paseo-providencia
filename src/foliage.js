import * as T from 'three'
import { randomSource } from './drive.js'
import { atmosphere, windowClock } from './atmosphere.js'

const golden = Math.PI * (3 - Math.sqrt(5))
const fraction = (value) => value - Math.floor(value)
const tint = new T.Color(),
  outer = new T.Color()
const outward = new T.Vector3(),
  facing = new T.Vector3(),
  across = new T.Vector3(),
  above = new T.Vector3(),
  corner = new T.Vector3(),
  light = new T.Vector3()
const corners = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
]

const cells = 3
export const bough = 1,
  frond = 2
const cardCount = (radius) => (radius > 1 ? 16 : radius > 0.6 ? 11 : 7)

export function sprayLeaves(batch, x, y, z, radius, color, turn) {
  const count = cardCount(radius)
  tint.set(color)
  for (let i = 0; i < count; i++) {
    const height = 1 - (2 * (i + 0.5)) / count
    const around = turn + i * golden
    const flat = Math.sqrt(1 - height * height)
    const chance = fraction(Math.sin(turn * 91.7 + i * 37.3) * 4375.85)
    outward.set(Math.cos(around) * flat, height, Math.sin(around) * flat)
    facing.set(chance - 0.5, fraction(chance * 17) - 0.5, fraction(chance * 53) - 0.5).multiplyScalar(1.5).add(outward).normalize()
    across.set(-facing.z, 0, facing.x)
    if (across.lengthSq() < 0.001) across.set(1, 0, 0)
    across.normalize().applyAxisAngle(facing, chance * 6.28)
    above.crossVectors(facing, across)
    const size = radius * (0.56 + 0.16 * chance)
    const base = batch.positions.length / 3
    const flip = chance > 0.5 ? 1 : 0
    for (const [u, v] of corners) {
      corner.copy(outward).multiplyScalar(radius * 0.6).addScaledVector(across, u * size).addScaledVector(above, v * size)
      light.copy(corner).multiplyScalar(1 / radius).addScaledVector(outward, 0.4)
      light.y += 0.25
      light.normalize()
      const shade = (0.62 + 0.34 * Math.min(1, Math.max(0, corner.y / radius / 2 + 0.5))) * (0.88 + 0.24 * chance)
      batch.positions.push(x + corner.x, y + corner.y, z + corner.z)
      batch.normals.push(light.x, light.y, light.z)
      batch.colors.push(tint.r * shade, tint.g * shade, tint.b * shade)
      batch.uv.push((flip ? (1 - u) / 2 : (1 + u) / 2) / cells, (1 + v) / 2)
    }
    batch.indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
}

const downward = new T.Vector3(0, -1, 0)
const heading = new T.Vector3(),
  sideways = new T.Vector3(),
  spine = new T.Vector3()

export function sprayBranch(batch, { from, yaw, pitch, length, width, droop = 0, sag = 0.35, color, tip = color, cell, segments = 2 }) {
  let slope = pitch
  spine.set(...from)
  sideways.set(-Math.sin(yaw), 0, Math.cos(yaw))
  const ribs = []
  for (let i = 0; i <= segments; i++) {
    ribs.push([spine.x, spine.y, spine.z])
    heading.set(Math.cos(yaw) * Math.cos(slope), Math.sin(slope), Math.sin(yaw) * Math.cos(slope))
    spine.addScaledVector(heading, length / segments)
    slope -= droop / segments
  }
  for (const side of [-1, 1]) {
    const base = batch.positions.length / 3
    ribs.forEach(([x, y, z], i) => {
      const t = i / segments
      tint.set(color).lerp(outer.set(tip), t)
      for (const reach of [0, 1]) {
        batch.positions.push(x + sideways.x * side * reach * width, y + downward.y * reach * width * sag, z + sideways.z * side * reach * width)
        light.set(Math.cos(yaw) * 0.45 + sideways.x * side * reach * 0.4, 0.8, Math.sin(yaw) * 0.45 + sideways.z * side * reach * 0.4).normalize()
        batch.normals.push(light.x, light.y, light.z)
        const shade = 0.72 + 0.28 * t
        batch.colors.push(tint.r * shade, tint.g * shade, tint.b * shade)
        batch.uv.push((cell + 0.015 + 0.97 * t) / cells, 0.5 + side * reach * 0.48)
      }
    })
    for (let i = 0; i < segments; i++) {
      const a = base + i * 2
      batch.indices.push(a, a + 1, a + 3, a, a + 3, a + 2)
    }
  }
}

function stroke(c, from, to, width, tone) {
  c.strokeStyle = `rgb(${tone},${tone},${Math.round(tone * 0.92)})`
  c.lineWidth = width
  c.beginPath()
  c.moveTo(...from)
  c.lineTo(...to)
  c.stroke()
}

function paintLeaves(c, random) {
  for (let i = 0; i < 230; i++) {
    const angle = random() * Math.PI * 2,
      distance = Math.sqrt(random()) * 108
    const tone = Math.round(150 + (i / 230) * 70 + random() * 35)
    c.save()
    c.translate(128 + Math.cos(angle) * distance, 128 + Math.sin(angle) * distance)
    c.rotate(random() * 6.28)
    c.fillStyle = `rgb(${tone},${tone},${Math.round(tone * 0.9)})`
    c.beginPath()
    c.moveTo(-13, 0)
    c.quadraticCurveTo(0, -9, 13, 0)
    c.quadraticCurveTo(0, 9, -13, 0)
    c.fill()
    c.restore()
  }
}

function paintBough(c, random) {
  const needles = (x, y, angle, length) => {
    for (let i = 0; i < length; i += 3) {
      const u = x + Math.cos(angle) * i,
        v = y + Math.sin(angle) * i
      for (const side of [-1, 1]) {
        const lean = angle + side * (0.75 + random() * 0.5),
          reach = 9 + random() * 6
        stroke(c, [u, v], [u + Math.cos(lean) * reach, v + Math.sin(lean) * reach], 2.1, Math.round(125 + random() * 120))
      }
    }
  }
  for (let x = 6; x < 236; x += 21)
    for (const side of [-1, 1]) {
      const span = 104 * Math.sin(Math.PI * Math.min(1, 0.22 + (x / 250) * 0.8)) ** 0.8
      needles(x, 128, side * (0.95 + random() * 0.2), span * (0.8 + random() * 0.25))
    }
  needles(4, 128, 0, 236)
  stroke(c, [0, 128], [236, 128], 4, 105)
}

function paintFrond(c, random) {
  for (let x = 14; x < 250; x += 5.2)
    for (const side of [-1, 1]) {
      const span = 116 * Math.min(1, 0.35 + x / 90) * Math.sqrt(Math.max(0.03, 1 - (x / 256) ** 3))
      const lean = 0.55 + random() * 0.12
      stroke(c, [x, 128], [Math.min(254, x + span * lean), 128 + side * span * 0.95], 2.6, Math.round(140 + random() * 100))
    }
  stroke(c, [0, 128], [250, 128], 6, 225)
}

function leafTexture() {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size * cells
  canvas.height = size
  const c = canvas.getContext('2d')
  const random = randomSource(3911)
  for (const [i, paint] of [paintLeaves, paintBough, paintFrond].entries()) {
    c.save()
    c.beginPath()
    c.rect(i * size, 0, size, size)
    c.clip()
    c.translate(i * size, 0)
    paint(c, random)
    c.restore()
  }
  const { data } = c.getImageData(0, 0, canvas.width, size)
  for (let i = 0; i < data.length; i += 4) if (!data[i + 3]) data.set([200, 200, 180], i)
  const map = new T.DataTexture(new Uint8Array(data.buffer), canvas.width, size)
  map.colorSpace = T.SRGBColorSpace
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}

export function foliageMaterial() {
  const material = new T.MeshLambertMaterial({
    map: leafTexture(),
    vertexColors: true,
    side: T.DoubleSide,
    alphaTest: 0.36,
    alphaToCoverage: true,
  })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { windowClock, sunward: atmosphere.sunward, sunlight: atmosphere.sunlight })
    shader.vertexShader =
      'uniform float windowClock;varying vec3 leafSpot;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        leafSpot=position;
        float gust=windowClock*1.4+position.x*.35+position.z*.27;
        transformed+=vec3(sin(gust),.35*sin(gust*2.3+uv.x*3.),cos(gust*.8))*.035;`,
      )
    shader.fragmentShader =
      'uniform vec3 sunward;uniform vec3 sunlight;varying vec3 leafSpot;\n' +
      shader.fragmentShader
        .replace(
          '#include <normal_fragment_begin>',
          'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;',
        )
        .replace(
          '#include <opaque_fragment>',
          `float through=pow(max(0.,dot(normalize(leafSpot-cameraPosition),sunward)),3.);
          outgoingLight+=diffuseColor.rgb*sunlight*vec3(1.,1.05,.45)*through*.5;
          #include <opaque_fragment>`,
        )
  }
  return material
}
