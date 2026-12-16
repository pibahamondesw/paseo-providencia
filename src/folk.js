import * as T from 'three'
import { bodyGeometry, boneCount, headwear, headwearGeometry, regions, skirtGeometry } from './anatomy.js'

const capacity = 420
const texels = boneCount * 3 + 10
const colorsAt = boneCount * 3

const constants = Object.entries(regions)
  .map(([name, id]) => `#define IS_${name.toUpperCase()} ${id}`)
  .join('\n')

const readCell = `
  uniform highp sampler2D folk;
  ${constants}
  vec4 cell(int column, float row){ return texelFetch(folk, ivec2(column, int(row + .5)), 0); }
  vec4 look(int index, float row){ return cell(${colorsAt} + index, row); }
`

const vertexHead = `
  attribute vec3 joint;
  attribute vec4 coat;
  attribute vec2 slot;
  varying vec3 resting;
  varying vec2 painted;
  flat varying float owner;
  flat varying float presence;
  ${readCell}
  mat4 boneOf(float bone){
    int c = int(bone + .5) * 3;
    return transpose(mat4(cell(c, slot.x), cell(c + 1, slot.x), cell(c + 2, slot.x), vec4(0., 0., 0., 1.)));
  }
  mat4 pose(){
    return boneOf(joint.x) * (1. - joint.z) + boneOf(joint.y) * joint.z;
  }
  vec3 dressed(){
    int region = int(coat.x + .5);
    float girth = look(4, slot.x).w - 1.;
    float covered = 0.;
    if(region == IS_ARM) covered = step(coat.y, look(0, slot.x).w);
    if(region == IS_LEG) covered = step(coat.y, look(1, slot.x).w);
    if(region == IS_TORSO) covered = step(look(3, slot.x).w, coat.y);
    vec3 at = position + normal * (coat.z * covered + coat.w * girth);
    if(region == IS_SKIRT) at.y = 1.05 - coat.y * look(8, slot.x).w;
    return at;
  }
`
const vertexBody = `
  resting = position;
  painted = coat.xy;
  owner = slot.x;
  presence = slot.y;
`

const fadeOut = `
  if(presence < 1. && fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) >= presence) discard;
`

const fragmentHead = `
  varying vec3 resting;
  varying vec2 painted;
  flat varying float owner;
  flat varying float presence;
  ${readCell}
  float within(float edge, float value){
    float w = max(fwidth(value), .0004);
    return smoothstep(edge + w, edge - w, value);
  }
  vec3 paintFace(vec3 skin, vec3 p){
    if(p.z > .0) return skin;
    vec4 hair = look(5, owner), extra = look(8, owner);
    float female = extra.y, x = abs(p.x);
    vec3 color = mix(skin, skin * vec3(1.08, .82, .78), .4 * exp(-pow((x - .045) / .02, 2.) - pow((p.y - .066) / .018, 2.)));
    color *= 1. - .16 * exp(-pow((x - .033) / .021, 2.) - pow((p.y - .112) / .012, 2.));
    color *= 1. - .3 * within(1., length(vec2((x - .0075) / .0045, (p.y - .0475) / .003)));
    float beard = hair.w * smoothstep(.052, .03, p.y - .55 * max(0., x - .03)) * (1. - .8 * exp(-pow(p.x / .017, 2.) - pow((p.y - .016) / .004, 2.)));
    beard = max(beard, hair.w * within(.0055, abs(p.y - .0445 + x * x * 7.)) * within(.028, x));
    color = mix(color, hair.rgb, .86 * beard);
    vec3 lip = mix(skin * vec3(.82, .52, .5), vec3(.5, .09, .1), .42 * female);
    float smile = p.y - .031 - x * x * 5.;
    color = mix(color, lip, within(1., length(vec2(p.x / .0235, smile / (.0072 - .0015 * (1. - female))))) * .9);
    color = mix(color, lip * .4, within(.0011, abs(smile)) * within(.0215, x));
    float lid = .0074 * (1. - look(7, owner).w);
    vec2 eye = vec2(x - .0335, p.y - .104 - (x - .0335) * .06);
    float opening = length(vec2(eye.x / .0158, eye.y / max(lid, .0008)));
    vec3 ball = mix(vec3(.7, .67, .64), vec3(.1, .05, .03), within(.0078, length(eye)));
    ball = mix(ball, vec3(.01), within(.0034, length(eye)));
    ball += .45 * within(.0014, length(vec2(p.x - sign(p.x) * .0335 + .002, eye.y - .0026)));
    color = mix(color, ball, within(1., opening));
    float lash = within(1.28 + .12 * female, opening) * (1. - within(1., opening)) * step(-.001, eye.y);
    color = mix(color, vec3(.04, .025, .02), lash * (.55 + .45 * female));
    float arch = p.y - .1275 - .0035 * cos((x - .038) * 70.);
    float brow = within(.0032 - .0011 * female + .0016 * (1. - smoothstep(.02, .05, x)), abs(arch)) * smoothstep(.013, .018, x) * smoothstep(.058, .05, x);
    color = mix(color, hair.rgb * .55, brow * .85);
    return color;
  }
  vec3 paintTorso(vec3 skin, vec3 p){
    vec4 top = look(1, owner), inner = look(2, owner), bottom = look(3, owner);
    vec4 stripe = look(6, owner), extra = look(8, owner);
    float front = step(p.z, .0);
    float collar = 1.468 - extra.x * front * smoothstep(.075, 0., abs(p.x));
    vec3 cloth = top.rgb;
    float opened = inner.w * front * within(.03 + .035 * smoothstep(1., 1.42, p.y), abs(p.x));
    cloth = mix(cloth, inner.rgb, opened);
    cloth *= 1. - .35 * inner.w * front * within(.004, abs(abs(p.x) - .032 - .035 * smoothstep(1., 1.42, p.y)));
    float band = max(within(.022, abs(p.y - 1.12)), within(.022, abs(p.y - 1.29)));
    cloth = mix(cloth, stripe.rgb, stripe.w * band);
    vec3 color = mix(bottom.rgb, cloth, within(0., bottom.w - p.y));
    color = mix(color, vec3(.012), extra.z * within(.02, abs(p.y - 1.01)));
    color *= 1. - .22 * within(.004, abs(p.y - bottom.w));
    vec4 strap = look(9, owner);
    float diagonal = within(.02, abs(p.x * .86 + (p.y - 1.22) * .5 - .012)) * step(.96, p.y);
    float braces = front * within(.021, abs(abs(p.x) - .102)) * step(1.12, p.y);
    color = mix(color, strap.rgb, strap.w < .5 ? 0. : strap.w < 1.5 ? diagonal : braces);
    vec3 neck = skin * (1. - .24 * smoothstep(1.5, 1.555, p.y));
    return mix(color, neck, within(0., collar - p.y));
  }
  vec3 outfit(){
    int region = int(painted.x + .5);
    vec4 skin = look(0, owner);
    if(region == IS_SKIN) return skin.rgb;
    if(region == IS_FACE) return paintFace(skin.rgb, resting - vec3(0., 1.55, .004));
    if(region == IS_HAND)
      return skin.rgb * (1. - .28 * smoothstep(.085, .1, painted.y) * smoothstep(.75, 1., abs(sin(resting.z * 165.))));
    if(region == IS_TORSO) return paintTorso(skin.rgb, resting);
    vec4 top = look(1, owner), bottom = look(3, owner), stripe = look(6, owner);
    if(region == IS_ARM){
      vec3 cloth = mix(top.rgb, stripe.rgb, stripe.w * within(.035, abs(painted.y - .72)));
      cloth *= 1. - .2 * within(.012, abs(painted.y - skin.w + .03)) * step(skin.w, 1.2);
      return mix(skin.rgb, cloth, within(0., painted.y - skin.w));
    }
    if(region == IS_LEG){
      vec3 cloth = mix(bottom.rgb, stripe.rgb, stripe.w * within(.025, abs(painted.y - .78)));
      return mix(skin.rgb, cloth, within(0., painted.y - top.w));
    }
    if(region == IS_SHOE) return mix(look(4, owner).rgb, vec3(.62, .6, .56), within(.016, painted.y));
    if(region == IS_HAIR){
      vec3 hair = look(5, owner).rgb;
      return hair * (.86 + .22 * sin(painted.y * 46.) * sin(painted.y * 17. + resting.y * 60.));
    }
    if(region == IS_HAT) return look(7, owner).rgb;
    if(region == IS_HELMET){
      vec3 p = resting - vec3(0., 1.55, .004);
      float visor = step(p.z, -.01) * within(.036, abs(p.y - .1));
      return mix(look(7, owner).rgb, vec3(.012, .016, .026), visor);
    }
    if(region == IS_SKIRT) return bottom.rgb * (.94 + .06 * sin(atan(resting.x, resting.z) * 6.));
    return vec3(.016);
  }
`

function skinnedMaterials(texture) {
  const bind = (shader) => {
    shader.uniforms.folk = { value: texture }
  }
  const surface = new T.MeshLambertMaterial()
  surface.onBeforeCompile = (shader) => {
    bind(shader)
    shader.vertexShader =
      vertexHead +
      shader.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          'mat4 posed = pose();\nvec3 objectNormal = normalize(mat3(posed) * normal);',
        )
        .replace(
          '#include <begin_vertex>',
          `vec3 transformed = (posed * vec4(dressed(), 1.)).xyz;${vertexBody}`,
        )
    shader.fragmentShader =
      fragmentHead +
      shader.fragmentShader
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${fadeOut}`)
        .replace('#include <color_fragment>', 'diffuseColor.rgb = outfit();')
  }
  const shadow = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking })
  shadow.onBeforeCompile = (shader) => {
    bind(shader)
    shader.vertexShader =
      vertexHead +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `vec3 transformed = (pose() * vec4(dressed(), 1.)).xyz;${vertexBody}`,
      )
    shader.fragmentShader =
      'flat varying float presence;\n' +
      shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>\n${fadeOut}`,
      )
  }
  return { surface, shadow }
}

export function folkRenderer(scene) {
  const data = new Float32Array(texels * capacity * 4)
  const texture = new T.DataTexture(data, texels, capacity, T.RGBAFormat, T.FloatType)
  const { surface, shadow } = skinnedMaterials(texture)
  const groups = []
  function group(geometry, castShadow = true) {
    const slots = new T.InstancedBufferAttribute(new Float32Array(capacity * 2), 2)
    slots.setUsage(T.DynamicDrawUsage)
    geometry.setAttribute('slot', slots)
    geometry.instanceCount = 0
    const mesh = new T.Mesh(geometry, surface)
    mesh.customDepthMaterial = shadow
    mesh.castShadow = castShadow
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    scene.add(mesh)
    const entry = { mesh, geometry, slots, count: 0 }
    groups.push(entry)
    return (row, presence) => slots.setXY(entry.count++, row, presence)
  }
  const bodies = [true, false].map((fine) => [false, true].map((female) => group(bodyGeometry(female, fine))))
  const skirt = group(skirtGeometry())
  const wardrobe = [true, false].map((fine) =>
    Object.fromEntries(
      Object.keys(headwear)
        .filter((style) => fine || style !== 'glasses')
        .map((style) => [style, group(headwearGeometry(style, fine), false)]),
    ),
  )
  let rows = 0
  return {
    data,
    stride: texels * 4,
    colorsAt: colorsAt * 4,
    begin() {
      rows = 0
      for (const entry of groups) entry.count = 0
    },
    enlist: () => (rows < capacity ? rows++ : -1),
    show(row, presence, { fine, female, skirted, accessories }) {
      bodies[fine ? 0 : 1][female ? 1 : 0](row, presence)
      if (skirted) skirt(row, presence)
      for (const style of accessories) wardrobe[fine ? 0 : 1][style]?.(row, presence)
    },
    finish() {
      for (const { mesh, geometry, slots, count } of groups) {
        mesh.visible = count > 0
        geometry.instanceCount = count
        if (!count) continue
        slots.clearUpdateRanges()
        slots.addUpdateRange(0, count * 2)
        slots.needsUpdate = true
      }
      if (rows) texture.needsUpdate = true
    },
  }
}
