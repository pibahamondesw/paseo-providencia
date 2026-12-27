import { clamp } from './drive.js'

const red = 0xff2a22,
  green = 0x1dff62,
  blue = 0x2f7dff
export const beaconHues = {
  police: [red, red, green, green, green, green, red, red],
  ambulance: [red, red, red, red, blue, blue, blue, blue],
  fire: [red, red, red, red, red, red, red, red],
}
const strobe = 0.085
const rounds = [
  [0, 1, 6, 7],
  [2, 3, 4, 5],
  [0, 2, 5, 7],
  [1, 3, 4, 6],
]
const roundTime = 0.52

export function beaconPower(time, module) {
  const round = rounds[Math.floor(time / roundTime) % rounds.length]
  const t = time % roundTime
  const pulse = Math.floor(t / strobe)
  const flashing = round.includes(module) && pulse < 5 && pulse % 2 === 0
  const afterglow = round.includes(module) ? Math.exp(-(t % (2 * strobe)) * 14) : 0
  return clamp(flashing ? 1 : 0.22 + 0.5 * afterglow, 0, 1)
}

export const dimmed = (color, power) =>
  [16, 8, 0].reduce((sum, shift) => sum + (Math.round(((color >> shift) & 255) * power) << shift), 0)

export function beaconModules(time, kind, wide) {
  const hues = beaconHues[kind] ?? beaconHues.police
  const pitch = wide / hues.length
  return hues.map((hue, i) => {
    const power = beaconPower(time, i)
    return { x: (i + 0.5) * pitch - wide / 2, wide: pitch * 0.86, power, hue, color: dimmed(hue, power) }
  })
}
