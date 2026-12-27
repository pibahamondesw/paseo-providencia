import * as T from 'three'
import { randomSource } from './drive.js'
import { metroSize } from './places.js'
import { atmosphere, downpour, mirroredSky, streetMirror, wetness, windowClock } from './atmosphere.js'
import { interiorShare } from './vitrines.js'

const smooth = (t) => t * t * (3 - 2 * t)
const wrap = (value, size) => ((value % size) + size) % size

function valueNoise(cells, seed) {
  const random = randomSource(seed)
  const lattice = Float32Array.from({ length: cells * cells }, random)
  const at = (i, j) => lattice[wrap(j, cells) * cells + wrap(i, cells)]
  return (u, v) => {
    const x = u * cells,
      y = v * cells
    const i = Math.floor(x),
      j = Math.floor(y)
    const s = smooth(x - i),
      t = smooth(y - j)
    return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t
  }
}

function layeredNoise(cells, octaves, seed) {
  const layers = Array.from({ length: octaves }, (_, i) => valueNoise(cells * 2 ** i, seed + i * 31))
  const total = 2 - 2 ** (1 - octaves)
  return (u, v) => layers.reduce((sum, layer, i) => sum + layer(u, v) / 2 ** i, 0) / total
}

function crackle(cells, seed) {
  const random = randomSource(seed)
  const centres = Array.from({ length: cells * cells }, () => [random(), random()])
  return (u, v) => {
    const x = u * cells,
      y = v * cells
    let nearest = 9,
      second = 9
    for (let j = Math.floor(y) - 1; j <= Math.floor(y) + 1; j++)
      for (let i = Math.floor(x) - 1; i <= Math.floor(x) + 1; i++) {
        const [a, b] = centres[wrap(j, cells) * cells + wrap(i, cells)]
        const distance = Math.hypot(i + a - x, j + b - y)
        if (distance < nearest) [nearest, second] = [distance, nearest]
        else if (distance < second) second = distance
      }
    return Math.max(0, 1 - (second - nearest) * 26)
  }
}

export function grainPixels(size) {
  const speckle = randomSource(4177)
  const clumps = layeredNoise(16, 4, 911),
    clouds = layeredNoise(4, 4, 523),
    cracks = crackle(7, 77),
    bend = layeredNoise(8, 3, 61)
  const pixels = new Uint8Array(size * size * 4)
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const u = i / size,
        v = j / size
      const warp = (bend(u, v) - 0.5) * 0.09
      const channels = [speckle(), clumps(u, v), cracks(u + warp, v - warp), clouds(u, v)]
      pixels.set(channels.map((value) => Math.round(value * 255)), (j * size + i) * 4)
    }
  return pixels
}

function grainTexture() {
  const map = new T.DataTexture(grainPixels(256), 256, 256)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.anisotropy = 8
  map.needsUpdate = true
  return map
}

export const openPits = { value: Array.from({ length: 6 }, () => new T.Vector4(1e6, 1e6, 1, 0)) }
const grain = { value: null }

function shareUniforms(shader) {
  grain.value ??= grainTexture()
  Object.assign(shader.uniforms, atmosphere, { grain, wet: wetness, windowClock })
}

export const crackOnset = { weathered: [0.76, 0.82], district: [0.5, 0.6], slab: 0.94 }
const between = ([low, high], value) => `smoothstep(${low.toFixed(2)},${high.toFixed(2)},${value})`

const groundTexture = {
  asphalt: `
    vec4 broad=texture2D(grain,soaked.xz*.017);
    vec4 middle=texture2D(grain,soaked.xz*.083);
    vec4 close=texture2D(grain,soaked.xz*.71);
    float stones=texture2D(grain,soaked.xz*2.3).r;
    float tracks=exp(-pow((fract(laneway.y)-.24)*8.,2.))+exp(-pow((fract(laneway.y)-.76)*8.,2.));
    float oil=exp(-pow((fract(laneway.y)-.5)*7.,2.))*smoothstep(.4,.75,middle.a);
    float slab=step(.2,vColor.r),cobbled=step(32.,laneway.y);
    diffuseColor.rgb*=.72+.3*broad.a+.2*middle.g+.2*(close.r-.5)+.34*(stones-.5);
    diffuseColor.rgb*=1.-mix(clamp(laneway.x,0.,1.),.8,slab)*(.12*tracks+.16*oil);
    if(slab>.5){
      vec2 joint=abs(fract(laneway+.5)-.5)*vec2(4.2,3.2);
      float gap=min(joint.x,joint.y),blur=max(fwidth(gap),.004);
      vec2 plate=floor(laneway);
      float tint=fract(sin(dot(plate,vec2(12.98,78.23)))*4375.85);
      diffuseColor.rgb*=.84+.24*tint;
      diffuseColor.rgb*=mix(1.,.45,(1.-smoothstep(.012,.012+blur,gap))*min(1.,.02/blur));
      diffuseColor.rgb*=1.-.42*middle.b*step(${crackOnset.slab.toFixed(2)},tint);
    }
    if(cobbled>.5){
      vec2 sett=vec2(laneway.y*22.,laneway.x/.125);
      sett.x+=.5*mod(floor(sett.y),2.)+(middle.g-.5)*.5;
      vec2 rim=.5-abs(fract(sett)-.5);
      float blur=max(fwidth(sett.y),.02),seen=min(1.,.5/blur);
      float crown=smoothstep(0.,.2+blur,min(rim.x*1.6,rim.y));
      float stone=fract(sin(dot(floor(sett),vec2(41.3,289.1)))*9871.3);
      float patched=smoothstep(.62,.66,broad.a);
      vec3 cobble=diffuseColor.rgb*vec3(1.42,1.36,1.26)*mix(1.,(.5+.55*crown)*(.72+.6*stone),seen);
      diffuseColor.rgb=mix(cobble,diffuseColor.rgb*.95,patched);
    }
    float weathered=${between(crackOnset.weathered, 'broad.a')}*${between(crackOnset.district, 'texture2D(grain,soaked.zx*.0071).a')};
    diffuseColor.rgb*=1.-weathered*(1.-slab)*(1.-cobbled)*(.05+.34*middle.b);
    diffuseColor.rgb*=mix(1.,.93,smoothstep(.55,.8,broad.g));`,
  mixed: `
    if(outward.y>.5){
      vec4 broad=texture2D(grain,soaked.xz*.019);
      vec4 middle=texture2D(grain,soaked.xz*.13);
      vec4 close=texture2D(grain,soaked.xz*.83);
      verdure=smoothstep(.015,.11,vColor.g-max(vColor.r,vColor.b));
      vec3 lawn=diffuseColor.rgb*(.3+.55*close.g+.5*close.r*close.g+.3*(middle.a-.5));
      lawn=mix(lawn,lawn*vec3(1.28,1.02,.78),smoothstep(.42,.72,broad.a));
      vec3 paved=diffuseColor.rgb*(.76+.24*middle.g+.12*broad.a+.16*(close.r-.5));
      paved*=1.-.14*middle.b*smoothstep(.76,.84,broad.a);
      paved*=1.-.18*smoothstep(.6,.78,middle.a);
      if(laneway.x>2000.){
        float rim=laneway.x-2048.;
        float chipped=smoothstep(.62,.78,close.r*.45+close.g*.4+middle.g*.25+.16*(1.-smoothstep(0.,.07,rim)));
        paved=mix(paved*(.94+.06*middle.g),vec3(.4,.38,.34),chipped*.4);
      }else if(laneway.x>1000.){
        float worn=smoothstep(.6,.85,close.r*.5+close.g*.35+middle.g*.25);
        paved=mix(paved,vec3(.13),worn*.4);
      }else if(laneway.x>500.){
        vec2 metres=vec2(laneway.x-512.,laneway.y)/.4;
        vec2 edge=(.5-abs(fract(metres)-.5))*.4;
        float gap=min(edge.x,edge.y),blur=max(fwidth(metres.x)+fwidth(metres.y),.01)*.4;
        float tint=fract(sin(dot(floor(metres),vec2(127.1,311.7)))*43758.5);
        float resolved=1.-smoothstep(.06,.2,blur);
        paved*=mix(1.,.62,(1.-smoothstep(.005,.005+blur,gap))*min(1.,.014/blur)*resolved);
        paved*=1.+resolved*(.13*tint-.07-.16*step(.965,tint));
      }
      diffuseColor.rgb=mix(paved,lawn,verdure);
    }else{
      vec2 wall=vec2(dot(soaked.xz,vec2(-outward.z,outward.x)),soaked.y);
      float drip=texture2D(grain,wall*vec2(.21,.018)).g;
      vec4 close=texture2D(grain,wall*.61);
      diffuseColor.rgb*=.8+.2*drip+.14*close.g+.1*(close.r-.5);
    }`,
}

const neutralShade = `
  vec3 skylight=reflectedLight.indirectDiffuse;
  outgoingLight+=mix(skylight,vec3(dot(skylight,vec3(.2126,.7152,.0722)))*1.25,.6)-skylight;`

const sheen = `
  if(outward.y>.5){
    vec3 toEye=normalize(cameraPosition-soaked);
    vec3 rough=normalize(vec3((texture2D(grain,soaked.xz*1.7).r-.5)*.3,1.,(texture2D(grain,soaked.zx*1.7).r-.5)*.3));
    float sunlit=clamp(dot(reflectedLight.directDiffuse,vec3(1.))/max(.01,dot(diffuseColor.rgb,vec3(1.))),0.,1.);
    outgoingLight+=sunlight*pow(max(0.,dot(reflect(-toEye,rough),sunward)),18.)*sunlit*.3*(1.-verdure);
    outgoingLight=mix(outgoingLight,horizon*.8,.2*pow(1.-max(0.,toEye.y),7.)*(1.-verdure));
  }`

const rainRings = `
  float ringHash(vec2 p){return fract(sin(dot(p,vec2(41.7,289.3)))*17431.7);}
  vec2 raindropRings(vec2 spot){
    vec2 cell=floor(spot);
    float beat=windowClock*1.5+ringHash(cell)*7.;
    float age=fract(beat),strike=floor(beat);
    vec2 centre=.5+.4*(vec2(ringHash(cell+strike),ringHash(cell-strike))-.5);
    vec2 away=fract(spot)-centre;
    float far=length(away),front=age*.34;
    float swell=sin((far-front)*62.)*smoothstep(.11,0.,abs(far-front))*(1.-age)*step(ringHash(cell+strike*1.7),downpour);
    return away/max(far,.01)*swell;
  }`

const streetReflection = `
  uniform sampler2D mirrorImage;uniform mat4 mirrorLens;uniform float mirrorStrength;
  vec3 streetReflection(vec3 spot,vec2 sway,float blur,vec3 sky){
    vec4 seen=vec4(0.);
    vec4 lens=mirrorLens*vec4(spot,1.);
    vec2 at=lens.xy/lens.w+sway;
    for(int i=-1;i<=1;i++)seen+=texture2D(mirrorImage,at+vec2(0.,float(i)*blur*.011),blur)/3.;
    float cover=clamp(seen.a,0.,1.)*mirrorStrength;
    return sky*(1.-cover)+seen.rgb*mirrorStrength;
  }`

const puddles = `
  if(wet>.01 && outward.y>.5 && soaked.y<900.){
    vec3 sight=cameraPosition-soaked;
    float away=length(sight);
    sight/=away;
    vec4 basin=texture2D(grain,soaked.xz*.031);
    vec4 rough=texture2D(grain,soaked.xz*1.9);
    vec2 ripple=texture2D(grain,soaked.xz*.11+windowClock*vec2(.013,.009)).ga-.5;
    float puddle=smoothstep(.5,.64,basin.a);
    vec2 cell=floor(soaked.xz/26.);
    vec2 middle=(fract(soaked.xz/26.)-.5)*26.;
    float shore=1.-dot(middle*middle,vec2(1./14.,1./6.))+(basin.g-.5)*1.5;
    float depth=step(.68,abs(sin(dot(cell,vec2(12.31,54.7)))))*smoothstep(0.,.3,shore);
    puddle=max(puddle,depth)*(1.-.9*verdure);
    float close=1.-smoothstep(9.,24.,away);
    vec2 rings=close>0.?(raindropRings(soaked.xz*2.9)+raindropRings(soaked.zx*4.3+7.)*.7)*close*(.35+.65*puddle):vec2(0.);
    vec2 sway=ripple*.007+rings*.016+(rough.rg-.5)*.01*(1.-puddle);
    float grazing=pow(1.-max(0.,sight.y),3.);
    vec3 ray=reflect(-sight,normalize(vec3(sway.x*2.,1.,sway.y*2.)));
    float film=mix(.03+.42*grazing,.1+.6*grazing,puddle)*wet*(1.-.92*verdure);
    outgoingLight*=1.-(.42+.2*puddle)*wet*(1.-.5*verdure);
    outgoingLight=mix(outgoingLight,streetReflection(soaked,sway,mix(3.4,.6,puddle),mirroredSky(ray)*mix(.7,1.,puddle)),clamp(film,0.,.7));
    outgoingLight+=horizon*max(0.,rings.x+rings.y)*.3*wet*(1.-verdure);
  }`

const unseenFromBelow = 'if(capturing>.5&&outward.y>.5)discard;'

const stairwells = `
  if(outward.y>.5)for(int i=0;i<${openPits.value.length};i++){
    vec4 pit=openPits[i];
    vec2 away=soaked.xz-pit.xy;
    if(abs(dot(away,pit.zw))<${metroSize.halfLength.toFixed(2)} && abs(dot(away,vec2(-pit.w,pit.z)))<${metroSize.halfWidth.toFixed(2)})discard;
  }`

export function groundSurface(kind) {
  return {
    key: () => 'ground ' + kind,
    compile(shader) {
      shareUniforms(shader)
      Object.assign(shader.uniforms, {
        openPits,
        downpour,
        mirrorImage: streetMirror.image,
        mirrorLens: streetMirror.lens,
        mirrorStrength: streetMirror.strength,
        capturing: streetMirror.capturing,
      })
      shader.vertexShader =
        'varying vec3 soaked;varying vec3 outward;varying vec2 laneway;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nsoaked=(modelMatrix*vec4(position,1.)).xyz;outward=normal;laneway=uv;',
        )
      shader.fragmentShader =
        `varying vec3 soaked;varying vec3 outward;varying vec2 laneway;
        uniform sampler2D grain;uniform float wet;uniform float windowClock;uniform float downpour;uniform float capturing;uniform vec4 openPits[${openPits.value.length}];
        ${mirroredSky}${rainRings}${streetReflection}
` +
        shader.fragmentShader
          .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${unseenFromBelow}\n${kind === 'mixed' ? stairwells : ''}`)
          .replace('#include <color_fragment>', `#include <color_fragment>\nfloat verdure=0.;\n${groundTexture[kind]}`)
          .replace('#include <opaque_fragment>', `${kind === 'asphalt' ? neutralShade + sheen : ''}\n${puddles}\n#include <opaque_fragment>`)
    },
  }
}

export function glazedSurface(facades, shine) {
  return {
    key: () => 'glazed ' + shine,
    compile(shader) {
      shareUniforms(shader)
      shader.uniforms.facades = facades
      shader.vertexShader =
        'varying vec3 soaked;varying vec2 storey;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nsoaked=(modelMatrix*vec4(position,1.)).xyz;storey=uv*4.;',
        )
      shader.fragmentShader =
        `varying vec3 soaked;varying vec2 storey;uniform highp sampler2DArray facades;
        uniform sampler2D grain;uniform float windowClock;
        float windowHash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
        ${mirroredSky}` +
        shader.fragmentShader
          .replace(
            '#include <color_fragment>',
            `float layer=floor(storey.y/128.+.002);
            vec4 facade=texture(facades,vec3(storey*.25,layer));
            float pane=facade.a;
            float drip=texture2D(grain,storey*vec2(.37,.045)).g;
            vec4 plaster=texture2D(grain,storey*1.1);
            vec3 wall=vColor.rgb*(.76+.3*drip+.16*plaster.g+.1*(plaster.r-.5));
            diffuseColor.rgb*=facade.rgb*mix(wall,vec3(1.),pane);`,
          )
          .replace(
            '#include <emissivemap_fragment>',
            `vec2 room=floor(storey);
            float habit=windowHash(room);
            float change=floor(windowClock/(24.0+habit*50.0)+habit*9.0);
            vec3 lamp=mix(vec3(1.,.68,.32),vec3(.62,.8,1.),step(.82,windowHash(room+5.)))*(.45+.55*fract(storey.y))*(.3+facade.rgb*1.1);
            totalEmissiveRadiance*=lamp*pane*step(.6,windowHash(room+change*3.17));`,
          )
          .replace(
            '#include <opaque_fragment>',
            `if(pane>.01){
              vec3 sight=normalize(cameraPosition-soaked);
              vec3 tilt=vec3(habit-.5,windowHash(room+7.)-.5,windowHash(room+3.)-.5)*.045;
              vec3 face=normalize(worldward(normal)+tilt);
              float fresnel=pow(1.-saturate(dot(sight,face)),4.);
              outgoingLight=mix(outgoingLight,mirroredSky(reflect(-sight,face)),pane*min(.92,${shine.toFixed(2)}+.7*fresnel));
            }
            #include <opaque_fragment>`,
          )
    },
  }
}

export const vitrineSurface = {
  key: () => 'vitrine',
  compile(shader) {
    shareUniforms(shader)
    shader.vertexShader =
      'varying vec3 soaked;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nsoaked=(modelMatrix*vec4(position,1.)).xyz;')
    shader.fragmentShader =
      `varying vec3 soaked;${mirroredSky}` +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `vec3 sight=normalize(cameraPosition-soaked);
        vec3 face=worldward(normal);
        float fresnel=pow(1.-saturate(abs(dot(sight,face))),3.);
        float glazed=step(${(1 - interiorShare).toFixed(5)},vMapUv.y);
        outgoingLight=mix(outgoingLight,mirroredSky(reflect(-sight,face)),glazed*(.1+.55*fresnel));
        #include <opaque_fragment>`,
      )
  },
}

export function applySurface(material, surface) {
  material.onBeforeCompile = surface.compile
  material.customProgramCacheKey = surface.key
  return material
}
