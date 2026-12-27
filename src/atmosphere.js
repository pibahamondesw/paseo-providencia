import * as T from 'three'

export const atmosphere = {
  sunward: { value: new T.Vector3(0, 1, 0) },
  sunlight: { value: new T.Color(0xffffff) },
  horizon: { value: new T.Color(0xc9d8e4) },
  zenith: { value: new T.Color(0x2f66a8) },
}

export const wetness = { value: 0 }
export const downpour = { value: 0 }
export const windowClock = { value: 0 }
export const streetMirror = {
  image: { value: null },
  lens: { value: new T.Matrix4() },
  strength: { value: 0 },
  capturing: { value: 0 },
}

export const mirroredSky = `
  uniform vec3 sunward;
  uniform vec3 sunlight;
  uniform vec3 horizon;
  uniform vec3 zenith;
  vec3 worldward(vec3 v){return normalize((vec4(v,0.)*viewMatrix).xyz);}
  vec3 mirroredSky(vec3 ray){
    float around=atan(ray.z,ray.x);
    float roofs=.1+.05*sin(around*7.)+.04*sin(around*17.+1.);
    vec3 air=mix(horizon,zenith,smoothstep(0.,.62,ray.y));
    vec3 street=horizon*mix(.16,.34,smoothstep(-.35,.1,ray.y));
    float sun=max(0.,dot(ray,sunward));
    return mix(street,air,smoothstep(roofs-.05,roofs+.05,ray.y))+sunlight*(.1*pow(sun,24.)+1.4*pow(sun,900.));
  }
`

const night = new T.Color(0x0b1226),
  noon = new T.Color(0x2f6fc0),
  cover = new T.Color(0x8f9aa6)

export function brightenAtmosphere({ sun, daylight, clouds }, haze, sunColor) {
  atmosphere.sunward.value.set(sun.x, sun.y, sun.z).normalize()
  atmosphere.horizon.value.copy(haze)
  atmosphere.zenith.value.lerpColors(night, noon, daylight).lerp(cover, clouds * 0.85 * daylight)
  atmosphere.sunlight.value.copy(sunColor).multiplyScalar(daylight * (1 - clouds * 0.95))
}

export function softenReflection(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <envmap_fragment>',
    `float facingEye=saturate(abs(dot(normalize(vViewPosition),normal)));
    specularStrength=min(1./max(reflectivity,.001),specularStrength*(.62+4.*pow(1.-facingEye,4.)));
    #include <envmap_fragment>`,
  )
}
