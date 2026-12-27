import * as T from 'three'
import { randomSource } from './drive.js'
import { atmosphere, windowClock } from './atmosphere.js'

const golden = Math.PI * (3 - Math.sqrt(5))
const fraction = (value) => value - Math.floor(value)
const tint = new T.Color()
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
      batch.uv.push(flip ? (1 - u) / 2 : (1 + u) / 2, (1 + v) / 2)
    }
    batch.indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
}

function leafTexture() {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const c = canvas.getContext('2d')
  const random = randomSource(3911)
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
  const { data } = c.getImageData(0, 0, size, size)
  for (let i = 0; i < data.length; i += 4) if (!data[i + 3]) data.set([200, 200, 180], i)
  const map = new T.DataTexture(new Uint8Array(data.buffer), size, size)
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
