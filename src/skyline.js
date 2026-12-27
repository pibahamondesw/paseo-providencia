import * as T from 'three'
import { facadeFor, layerOf, storeysPerLayer, windowLighting } from './facades.js'
import { key, randomSource, tile } from './drive.js'
import { elevation } from './terrain.js'

const district = tile * 5
export function towerLook([[x, z]], height) {
  const random = randomSource(Math.round(x * 7919 + z * 65537))
  return { ...facadeFor(Math.round(height / 3.2), random), shift: Math.floor(random() * 512) }
}

export const loadedRange = { value: 2.5 }
const centre = { value: new T.Vector2() }
const nightfall = { value: 0 }

const tileOf = (value) => Math.floor(value / tile)

function silhouette(towers) {
  const position = [],
    normal = [],
    uv = [],
    color = [],
    home = [],
    index = []
  const tone = new T.Color()
  function vertex(x, y, z, n, cell) {
    position.push(x, y + elevation(x, z), z)
    normal.push(...n)
    color.push(tone.r, tone.g, tone.b)
    home.push(...cell)
    return position.length / 3 - 1
  }
  for (const tower of towers) {
    const { path, height, roof: roofTone } = tower
    const floors = Math.round(height / 3.2)
    const outline = path.map(([x, z]) => new T.Vector2(x, z))
    if (T.ShapeUtils.isClockWise(outline)) outline.reverse()
    const cell = [tileOf(path[0][0]), tileOf(path[0][1])]
    const { tone: wallTone, style } = tower.look
    tone.setHex(wallTone)
    const layer = layerOf(style)
    outline.forEach((a, i) => {
      const b = outline[(i + 1) % outline.length]
      const length = a.distanceTo(b) || 1
      const n = [(b.y - a.y) / length, 0, (a.x - b.x) / length]
      const [p, q, r, s] = [[a, 0], [b, 0], [b, height], [a, height]].map(([v, y]) => vertex(v.x, y, v.y, n, cell))
      const bays = Math.max(1, Math.round(length / 3))
      const from = (tower.look.shift + i * 3) / 4, to = from + bays / 4
      const low = layer * storeysPerLayer, top = low + floors / 4
      uv.push(to, low, from, low, from, top, to, top)
      index.push(p, r, q, p, s, r)
    })
    tone.setHex(roofTone ?? 0xbcb6ae)
    for (const v of outline) uv.push(0, -1)
    const roof = outline.map((v) => vertex(v.x, height, v.y, [0, 1, 0], cell))
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(outline, [])) index.push(roof[a], roof[c], roof[b])
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setAttribute('home', new T.Float32BufferAttribute(home, 2))
  geometry.setIndex(index)
  return geometry
}

function distantMaterial(facades) {
  const material = new T.MeshLambertMaterial({ vertexColors: true })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { loadedRange, centre, nightfall, facades })
    shader.vertexShader =
      'attribute vec2 home;uniform float loadedRange;uniform vec2 centre;varying vec2 facade;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec2 apart=abs(home-centre);
        if(max(apart.x,apart.y)<loadedRange)transformed=vec3(0.,-9999.,0.);
        facade=uv;`,
      )
    shader.fragmentShader =
      `varying vec2 facade;uniform highp sampler2DArray facades;uniform float nightfall;\n${windowLighting}` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 windowGlow=vec3(0.);
        if(facade.y>=0.){
          vec4 wall=texture(facades,vec3(facade,floor(facade.y/32.)));
          diffuseColor.rgb=mix(vColor.rgb,vec3(.85,.94,1.),wall.a)*wall.rgb;
          windowGlow=nightfall*roomLight(facade*4.,wall)*.76;
        }`,
      ).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=windowGlow;')
  }
  return material
}

export function skyline(scene, towers, facades) {
  const material = distantMaterial(facades)
  const districts = Map.groupBy(towers, ({ path: [[x, z]] }) => Math.floor(x / district) * 1000 + Math.floor(z / district))
  for (const group of districts.values()) {
    const mesh = new T.Mesh(silhouette(group), material)
    mesh.matrixAutoUpdate = false
    scene.add(mesh)
  }
  let last
  return ({ x, z }, dark = 0) => {
    nightfall.value = dark
    if (key(x, z) === last) return
    last = key(x, z)
    centre.value.set(tileOf(x), tileOf(z))
  }
}
