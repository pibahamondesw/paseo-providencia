import * as T from 'three'

const noisyFilter = /float phi = interleavedGradientNoise\([^;]*;\s*shadow = \([\s\S]*?\) \* 0\.2;/

const weights = [
  [-1, -1, 1],
  [0, -1, 2],
  [1, -1, 1],
  [-1, 0, 2],
  [0, 0, 4],
  [1, 0, 2],
  [-1, 1, 1],
  [0, 1, 2],
  [1, 1, 1],
]

const steadyFilter = `shadow = (${weights
  .map(([x, y, share]) => `${share}.0 * texture( shadowMap, vec3( shadowCoord.xy + vec2( ${x}.0, ${y}.0 ) * radius * 0.6, shadowCoord.z ) )`)
  .join(' + ')}) / 16.0;`

export function steadyShadowFilter(chunk = T.ShaderChunk.shadowmap_pars_fragment) {
  const found = noisyFilter.test(chunk)
  if (found) T.ShaderChunk.shadowmap_pars_fragment = chunk.replace(noisyFilter, steadyFilter)
  return found
}
