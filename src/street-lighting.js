import * as T from 'three'
import { tile } from './drive.js'

const size = 384
const span = tile * 6
const scale = size / span
const reach = 16 * scale

export function streetLighting() {
  const pixels = new Uint8Array(size * size)
  const map = new T.DataTexture(pixels, size, size, T.RedFormat)
  map.magFilter = map.minFilter = T.LinearFilter
  const origin = new T.Vector3(0, 0, 1 / span)
  const uniforms = { streetLight: { value: map }, lightOrigin: { value: origin }, night: { value: 0 } }
  function add(x, z) {
    const u = (x - origin.x) * scale - 0.5
    const v = (z - origin.y) * scale - 0.5
    for (let j = Math.max(1, Math.ceil(v - reach)); j <= Math.min(size - 2, v + reach); j++)
      for (let i = Math.max(1, Math.ceil(u - reach)); i <= Math.min(size - 2, u + reach); i++) {
        const d = ((u - i) ** 2 + (v - j) ** 2) / (reach * reach)
        if (d > 1) continue
        const k = j * size + i
        pixels[k] = Math.min(255, pixels[k] + (205 * (1 - d) ** 2) / (1 + 3 * d))
      }
  }
  function refresh(x, z, groups) {
    origin.x = (Math.floor(x / tile) - 2.5) * tile
    origin.y = (Math.floor(z / tile) - 2.5) * tile
    pixels.fill(0)
    for (const group of groups) for (const [u, v] of group.userData.lamps) add(u, v)
    map.needsUpdate = true
  }
  return { uniforms, refresh }
}
