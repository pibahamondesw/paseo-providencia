import * as T from 'three'

const additive = { transparent: true, depthWrite: false, blending: T.AdditiveBlending }

function shapedLight(name, options, body) {
  const material = new T.MeshBasicMaterial(options)
  material.userData.soften = (shader) => {
    shader.vertexShader =
      'varying vec2 spread;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nspread=uv*2.-1.;')
    shader.fragmentShader =
      'varying vec2 spread;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `${body}\n#include <opaque_fragment>`)
  }
  material.userData.softenName = name
  return material
}

export const haloMaterial = () =>
  shapedLight(
    'halo',
    additive,
    `float far=length(spread);
    float veil=max(0.,1.-far);
    diffuseColor.a=.55*veil*veil+.9*exp(-far*far*26.);`,
  )

export const roadBeamMaterial = () =>
  shapedLight(
    'road beam',
    { ...additive, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 },
    `float ahead=(spread.y+1.)*.5;
    float open=.12+.42*ahead;
    float left=(spread.x+.2+.06*ahead)/open,right=(spread.x-.2-.1*ahead)/open;
    float lobes=exp(-left*left*1.6)+exp(-right*right*1.6);
    float reach=smoothstep(0.,.16,ahead)*pow(1.-ahead,1.5);
    diffuseColor.a=.3*lobes*reach*smoothstep(1.,.75,abs(spread.x));`,
  )

export const ledMaterial = () =>
  shapedLight(
    'led',
    { side: T.DoubleSide },
    `vec2 matrix=spread*7.;
    float blur=max(fwidth(matrix.x),fwidth(matrix.y));
    float diode=1.-smoothstep(.22,.46,length(fract(matrix)-.5));
    float grain=mix(diode,.42,smoothstep(.25,.8,blur));
    float power=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
    float lit=smoothstep(.45,.8,power);
    outgoingLight*=mix(.7+.5*grain,.72+1.1*grain,lit);
    outgoingLight+=lit*grain*.28*(1.-min(1.,dot(spread,spread)));`,
  )
