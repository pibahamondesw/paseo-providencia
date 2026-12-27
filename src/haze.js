import * as T from 'three'

const standard = `
  float veiling = fogDensity * vFogDepth;
  float fogFactor = 1. - exp( - veiling * veiling );
  float clearing = clamp( (.012 - fogDensity) / .007, .12, 1. ) * exp( - vFogDepth * .00064 );
  fogFactor *= 1. - .81 * clearing * smoothstep( 2., 35., vFogRise );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
`

export function towersThroughHaze() {
  T.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth;\n varying float vFogRise;\n#endif'
  T.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogDepth = - mvPosition.z;\n vFogRise = dot( viewMatrix[1].xyz, mvPosition.xyz );\n#endif'
  T.ShaderChunk.fog_pars_fragment =
    '#ifdef USE_FOG\n uniform vec3 fogColor;\n uniform float fogDensity;\n varying float vFogDepth;\n varying float vFogRise;\n#endif'
  T.ShaderChunk.fog_fragment = `#ifdef USE_FOG\n${standard}\n#endif`
}
