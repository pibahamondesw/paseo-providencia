import * as T from 'three'
import { atmosphere } from './atmosphere.js'
import { solidsFirst } from './fleet.js'
import { bodyGeometry, boneCount, headwear, headwearGeometry, regions, skirtGeometry } from './anatomy.js'

const capacity = 420
const texels = boneCount * 3 + 13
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
    vec4 cut = look(11, slot.x);
    float drape = coat.z;
    if(region == IS_TORSO) drape += max(0., cut.z) * smoothstep(1.46, 1.3, coat.y);
    if(region == IS_ARM) drape += max(0., cut.z) * .75 * smoothstep(-.02, .2, coat.y) * (1. - .55 * smoothstep(.86, .97, coat.y));
    if(region == IS_LEG) drape = max(.001, drape + cut.y * smoothstep(.1, .62, coat.y));
    if(region == IS_LEG && look(1, slot.x).w < .01) drape -= .02 * smoothstep(.36, .2, coat.y);
    vec3 at = position + normal * (drape * covered + coat.w * girth);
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

const fadeOut = 'if(presence < .5) discard;'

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
  float speck(vec3 p){
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    #define CORNER(x, y, z) fract(sin(dot(i + vec3(x, y, z), vec3(127.1, 311.7, 74.7)) + owner) * 43758.5453)
    return mix(
      mix(mix(CORNER(0., 0., 0.), CORNER(1., 0., 0.), f.x), mix(CORNER(0., 1., 0.), CORNER(1., 1., 0.), f.x), f.y),
      mix(mix(CORNER(0., 0., 1.), CORNER(1., 0., 1.), f.x), mix(CORNER(0., 1., 1.), CORNER(1., 1., 1.), f.x), f.y), f.z);
  }
  vec3 paintFace(vec3 skin, vec3 p){
    skin *= .93 + .14 * speck(p * 95.) * speck(p * 31. + 7.) + .05 * speck(p * 240.);
    if(p.z > .0) return skin;
    vec4 hair = look(5, owner), extra = look(8, owner);
    float female = extra.y, x = abs(p.x);
    vec3 color = mix(skin, skin * vec3(1.08, .82, .78), .4 * exp(-pow((x - .045) / .02, 2.) - pow((p.y - .066) / .018, 2.)));
    color *= 1. - .16 * exp(-pow((x - .033) / .021, 2.) - pow((p.y - .112) / .012, 2.));
    color *= 1. - .3 * within(1., length(vec2((x - .0075) / .0045, (p.y - .0475) / .003)));
    color *= 1. - .2 * exp(-pow(p.x / .016, 2.) - pow((p.y - .041) / .005, 2.));
    color *= 1. - .16 * exp(-pow(p.x / .02, 2.) - pow((p.y - .017) / .004, 2.));
    color *= 1. - .1 * exp(-pow((x - .024 - (.06 - p.y) * .35) / .003, 2.)) * smoothstep(.028, .036, p.y) * smoothstep(.064, .052, p.y);
    float beard = hair.w * smoothstep(.052, .03, p.y - .55 * max(0., x - .03)) * (1. - .8 * exp(-pow(p.x / .017, 2.) - pow((p.y - .016) / .004, 2.)));
    beard = max(beard, hair.w * within(.0055, abs(p.y - .0445 + x * x * 7.)) * within(.028, x));
    color = mix(color, hair.rgb, .86 * beard);
    vec3 lip = mix(skin * vec3(.82, .52, .5), vec3(.5, .09, .1), .42 * female);
    float smile = p.y - .031 - x * x * 5.;
    color = mix(color, lip, within(1., length(vec2(p.x / .0235, smile / (.0072 - .0015 * (1. - female))))) * .9);
    color = mix(color, lip * .4, within(.0011, abs(smile)) * within(.0215, x));
    float lid = .0056 * (1. - look(7, owner).w);
    vec2 eye = vec2(x - .0335, p.y - .104 - (x - .0335) * .06);
    float opening = length(vec2(eye.x / .0158, eye.y / max(lid, .0008)));
    vec3 ball = mix(vec3(.43, .4, .37), mix(vec3(.055,.028,.016),vec3(.11,.135,.095),smoothstep(.28,.63,skin.r)), within(.006, length(eye)));
    ball = mix(ball, vec3(.01), within(.0034, length(eye)));
    ball *= .83 - .17 * smoothstep(-.002,.005,eye.y);
    ball += .64 * within(.0014, length(vec2(p.x - sign(p.x) * .0335 + .002, eye.y - .0026)));
    color = mix(color, ball, within(1., opening));
    float lash = within(1.28 + .12 * female, opening) * (1. - within(1., opening)) * step(-.001, eye.y);
    color = mix(color, vec3(.04, .025, .02), lash * (.55 + .45 * female));
    float shades = look(12, owner).x * within(1., length(vec2((x - .034) / .0225, (p.y - .1035) / .0175)));
    shades = max(shades, look(12, owner).x * within(.003, abs(p.y - .111)) * within(.02, x));
    float arch = p.y - .1275 - .0035 * cos((x - .038) * 70.);
    float brow = within(.0032 - .0011 * female + .0016 * (1. - smoothstep(.02, .05, x)), abs(arch)) * smoothstep(.013, .018, x) * smoothstep(.058, .05, x);
    color = mix(color, hair.rgb * .55, brow * .85);
    return mix(color, vec3(.012, .013, .016), shades);
  }
  float creases(vec3 p, float strength){
    float soft = speck(p * vec3(9., 15., 9.)) - .5, fine = speck(p * vec3(21., 44., 21.)) - .5;
    return 1. + strength * (soft * .3 + fine * .16);
  }
  float foldHeight(vec3 p){
    int region = int(painted.x + .5);
    float t = painted.y, amount = 0.;
    if(region == IS_TORSO) amount = .45 + 1.1 * exp(-pow((p.y - 1.04) / .07, 2.)) + .5 * exp(-pow((abs(p.x) - .13) / .05, 2.)) * smoothstep(1.2, 1.36, p.y);
    if(region == IS_TORSO) amount *= smoothstep(1.46, 1.4, p.y);
    if(region == IS_ARM) amount = (.5 + 1.3 * exp(-pow((t - .53) / .12, 2.)) + .6 * smoothstep(.8, .95, t)) * smoothstep(0., .09, look(0, owner).w - t - .01);
    if(region == IS_LEG) amount = (.35 + 1.2 * exp(-pow((t - .5) / .1, 2.)) + 1.1 * smoothstep(.8, .97, t) + .8 * smoothstep(.14, .02, t)) * smoothstep(0., .07, look(1, owner).w - t - .01);
    if(region == IS_LAYER || region == IS_SKIRT) amount = .8;
    if(region == IS_HAIR) return .0011 * sin(t * 34. + 5. * speck(p * vec3(26., 9., 26.)));
    if(int(look(11, owner).x + .5) == 2 && region == IS_LEG) amount *= .25;
    vec3 q = p + .03 * vec3(0., speck(p * 11.), 0.);
    float wide = speck(q * vec3(8., 19., 8.)) , tight = speck(q * vec3(19., 47., 19.) + 3.);
    return amount * (.0075 * wide * wide + .0018 * tight);
  }
  vec3 creased(vec3 n, vec3 at, float h, float detail){
    vec3 sx = dFdx(at), sy = dFdy(at);
    vec3 a = cross(sy, n), b = cross(n, sx);
    float area = dot(sx, a);
    vec3 slope = sign(area) * (dFdx(h) * a + dFdy(h) * b) * detail;
    return normalize(abs(area) * n - slope);
  }
  vec3 patterned(vec3 base, vec3 p, float arm){
    vec4 trimming = look(10, owner);
    int kind = int(trimming.w + .5);
    vec3 accent = trimming.rgb;
    float across = arm < 0. ? p.x : p.z, height = arm < 0. ? p.y : arm * .58;
    if(kind == 1) return mix(base, accent, within(.0, .16 - abs(fract(height * 17.) - .5)) * step(arm < 0. ? .96 : .06, arm < 0. ? p.y : arm));
    if(kind == 2){
      float a = within(.12, abs(fract(across * 13.) - .5)), b = within(.12, abs(fract(height * 13.) - .5));
      float c = within(.03, abs(fract(across * 13. + .3) - .5)) + within(.03, abs(fract(height * 13. + .3) - .5));
      return mix(mix(base, accent, .42 * (a + b)), vec3(.03), .35 * min(1., c));
    }
    if(kind == 3 && arm < 0. && p.z < 0.){
      vec2 q = vec2(p.x, p.y - 1.265);
      float form = fract(owner * .37);
      float mark = form < .4 ? within(1., length(q / vec2(.052, .052))) : within(.068, abs(q.x)) * within(.03, abs(q.y)) * (form < .7 ? step(.28, fract(q.y * 42.)) : 1.);
      return mix(base, accent, mark * .92);
    }
    if(kind == 4) return arm < 0. ? mix(accent, base, within(0., 1.205 - p.y)) : base;
    if(kind == 5) return arm < 0. ? mix(base, accent, within(.012, abs(p.y - 1.462))) : accent;
    if(kind == 6){
      vec2 q = vec2(arm < 0. ? atan(p.x, -p.z) * .13 : p.z, height) * 24.;
      vec2 cellAt = floor(q);
      vec2 shift = fract(sin(vec2(dot(cellAt, vec2(12.9, 78.2)), dot(cellAt, vec2(39.3, 11.1)))) * 4375.5) * .5 + .25;
      float d = length(fract(q) - shift);
      vec3 petals = mix(accent, vec3(.95, .84, .6), step(.5, shift.x * 2. - .5));
      return mix(mix(base, petals, within(.21, d)), vec3(.2, .3, .16), within(.07, d));
    }
    if(kind == 7){
      float q = fract(height * 13.);
      float zip = arm < 0. && p.z < 0. ? within(.004, abs(p.x)) : 0.;
      return mix(base, base * .35 + .05, zip) * (.8 + .34 * sin(q * 3.1416)) * (1. - .4 * within(.05, min(q, 1. - q)));
    }
    if(kind == 8 && arm < 0. && p.z < 0.){
      float edge = within(.0022, abs(abs(p.x) - .017)), button = within(.0052, length(vec2(p.x, (fract(p.y * 13.) - .5) / 13.)));
      return mix(base * (1. - .22 * edge), vec3(.86, .84, .8) * .8, button);
    }
    if(kind == 9) return base * (.92 + .11 * sin((arm < 0. ? atan(p.x, p.z) * .16 : p.z) * 420.));
    return base;
  }
  vec3 trousers(vec3 base, float t, vec3 p){
    vec4 cut = look(11, owner);
    int fabric = int(cut.x + .5);
    float x = abs(p.x) - .09;
    float hem = 1. - .2 * within(.005, abs(t - look(1, owner).w + .022));
    if(fabric == 1){
      float worn = .3 * within(.07, abs(x)) * step(p.z, .02) * exp(-pow((t - .32) / .17, 2.)) + .16 * exp(-pow((t - .5) / .07, 2.)) * step(p.z, .02);
      base = mix(base, base * 1.7 + vec3(.012, .016, .022), worn * 1.6);
      base *= 1. - .2 * within(.0035, abs(p.z - .004));
    } else if(fabric == 3) base *= 1. + .16 * within(.004, abs(x)) * step(p.z, 0.) * smoothstep(.04, .16, t);
    if(fabric == 2) return base * creases(p, .25);
    return base * hem * creases(p, .55 + .6 * exp(-pow((t - .5) / .08, 2.)) + .7 * smoothstep(.85, 1., t));
  }
  vec3 paintTorso(vec3 skin, vec3 p){
    vec4 top = look(1, owner), inner = look(2, owner), bottom = look(3, owner);
    vec4 stripe = look(6, owner), extra = look(8, owner);
    float front = step(p.z, .0);
    float collar = 1.468 - extra.x * front * smoothstep(.075, 0., abs(p.x));
    vec4 cut = look(11, owner), detail = look(12, owner);
    float tailored = step(1.5, cut.w);
    float gap = mix(.03 + .035 * smoothstep(1., 1.42, p.y), .07 * smoothstep(1.13, 1.43, p.y), tailored);
    vec3 cloth = inner.w > .5 ? top.rgb : patterned(top.rgb, p, -1.);
    float opened = inner.w * front * within(gap, abs(p.x));
    cloth = mix(cloth, patterned(inner.rgb, p, -1.), opened);
    cloth *= 1. - .35 * inner.w * front * within(.004, abs(abs(p.x) - gap - .002));
    cloth *= 1. - .3 * tailored * front * within(.003, abs(abs(p.x) - gap - .042 * smoothstep(1.13, 1.38, p.y))) * step(1.13, p.y);
    cloth = mix(cloth, vec3(.03), tailored * front * within(.007, length(vec2(p.x - .012, p.y - 1.1))));
    float pouch = detail.w * front * within(.004, abs(max(abs(p.x) - .085 + .25 * max(0., p.y - 1.06), abs(p.y - 1.075) - .055)));
    cloth *= 1. - .3 * pouch;
    cloth *= creases(p, .5 + .7 * exp(-pow((p.y - 1.05) / .06, 2.)));
    float band = max(within(.022, abs(p.y - 1.12)), within(.022, abs(p.y - 1.29)));
    cloth = mix(cloth, stripe.rgb, stripe.w * band);
    vec3 color = mix(trousers(bottom.rgb, 0., p), cloth, within(0., bottom.w - p.y));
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
      vec3 plainly = look(2, owner).w > .5 ? top.rgb : patterned(top.rgb, resting, painted.y);
      plainly *= creases(resting, .5 + .9 * exp(-pow((painted.y - .54) / .09, 2.))) * (1. - .16 * within(.006, abs(painted.y - .93)) * step(.99, skin.w));
      vec3 cloth = mix(plainly, stripe.rgb, stripe.w * within(.035, abs(painted.y - .72)));
      cloth *= 1. - .2 * within(.012, abs(painted.y - skin.w + .03)) * step(skin.w, 1.2);
      return mix(skin.rgb, cloth, within(0., painted.y - skin.w));
    }
    if(region == IS_LEG){
      vec3 cloth = mix(trousers(bottom.rgb, painted.y, resting), stripe.rgb, stripe.w * within(.025, abs(painted.y - .78)));
      return mix(skin.rgb, cloth, within(0., painted.y - top.w));
    }
    if(region == IS_SHOE){
      vec4 detail = look(12, owner);
      vec3 shoe = look(4, owner).rgb;
      float side = resting.z - .012;
      float swoosh = detail.y * within(.007, abs(painted.y - .036 - (side + .05) * -.22)) * within(.045, abs(side + .05));
      shoe = mix(shoe, mix(look(10, owner).rgb, vec3(1.) - shoe, .35), swoosh * .85);
      float laces = detail.y * within(.018, abs(abs(resting.x) - .09)) * within(.032, abs(side + .075)) * step(.052, painted.y);
      shoe = mix(shoe, vec3(.9), laces * step(.5, fract(side * 85.)) * .8);
      float sole = within(mix(.013, .021, detail.y), painted.y);
      return mix(shoe, mix(shoe * .3, vec3(.82, .81, .78), detail.y), sole);
    }
    if(region == IS_HAIR){
      vec3 hair = look(5, owner).rgb;
      float strands = sin(painted.y * 46.) * sin(painted.y * 17. + resting.y * 60.);
      float sheen = exp(-pow((resting.y - 1.722 + .012 * strands) / .014, 2.));
      return hair * (.84 + .2 * strands) + (hair * .5 + .03) * sheen * .55;
    }
    if(region == IS_HAT) return look(7, owner).rgb;
    if(region == IS_HELMET){
      vec3 p = resting - vec3(0., 1.55, .004);
      float visor = step(p.z, -.01) * within(.036, abs(p.y - .1));
      return mix(look(7, owner).rgb, vec3(.012, .016, .026), visor);
    }
    if(region == IS_LAYER) return top.rgb * creases(resting, .5) * (int(look(10, owner).w + .5) == 7 && look(2, owner).w < .5 ? .92 : 1.);
    if(region == IS_ACCENT) return look(10, owner).rgb * (.9 + .12 * sin(resting.y * 300.));
    if(region == IS_SKIRT){
      vec3 cloth = look(12, owner).z > .5 ? patterned(bottom.rgb, vec3(resting.x, 1.05 - painted.y * look(8, owner).w, resting.z), -1.) : bottom.rgb;
      return cloth * (.92 + .08 * sin(atan(resting.x, resting.z) * 6.)) * creases(resting, .4);
    }
    return vec3(.016);
  }
`

function skinnedMaterials(texture) {
  const bind = (shader) => {
    shader.uniforms.folk = { value: texture }
  }
  const surface = new T.MeshLambertMaterial({ transparent: true })
  surface.onBeforeCompile = (shader) => {
    bind(shader)
    const { sunward, sunlight, horizon } = atmosphere
    Object.assign(shader.uniforms, { sunward, sunlight, horizon })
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
      'uniform vec3 sunward;uniform vec3 sunlight;uniform vec3 horizon;\n' +
      fragmentHead +
      shader.fragmentShader
        .replace('#include <color_fragment>', 'diffuseColor.rgb = outfit() * .94 + .009;')
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          float nearby = smoothstep(.02, .006, fwidth(resting.y) + fwidth(resting.x));
          normal = creased(normal, -vViewPosition, foldHeight(resting), nearby);`,
        )
        .replace(
          '#include <opaque_fragment>',
          `int stuff = int(painted.x + .5);
          bool bare = stuff == IS_SKIN || stuff == IS_FACE || stuff == IS_HAND || (stuff == IS_ARM && painted.y > look(0, owner).w) || (stuff == IS_LEG && painted.y > look(1, owner).w);
          vec3 eyeward = normalize(vViewPosition);
          vec3 sunSide = normalize((viewMatrix * vec4(sunward, 0.)).xyz);
          float facing = dot(normal, sunSide), rim = pow(1. - saturate(dot(normal, eyeward)), 3.);
          float gleam = pow(saturate(dot(normal, normalize(eyeward + sunSide))), bare ? 22. : 40.) * saturate(facing * 3.);
          float lit = saturate(dot(reflectedLight.directDiffuse, vec3(1.)) / max(.02, dot(diffuseColor.rgb, vec3(1.))));
          if(bare) outgoingLight += diffuseColor.rgb * vec3(.2, .06, .035) * exp(-facing * facing * 11.) * sunlight;
          if(stuff == IS_FACE) outgoingLight += diffuseColor.rgb * horizon * .22;
          outgoingLight += horizon * rim * (bare ? .07 : .05 + .35 * dot(diffuseColor.rgb, vec3(.333)));
          outgoingLight += sunlight * gleam * lit * (bare ? .085 : stuff == IS_HAIR ? .12 : stuff == IS_SHOE ? .14 : .015);
          #include <opaque_fragment>
          gl_FragColor.a *= presence;`,
        )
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
    mesh.renderOrder = solidsFirst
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
