const red = 0xc8202f,
  white = 0xf6f5f0,
  blue = 0x1f3f8f,
  green = 0x1f7a46,
  yellow = 0xf2c230,
  black = 0x1b1b1d,
  sky = 0x74acdf
const rows = (...tones) => ({ tones, across: false })
const columns = (...tones) => ({ tones, across: true })
const nordic = (field, cross) => ({ field, cross })

const nations = [
  [/españa/i, rows(red, yellow, yellow, red)],
  [/austria/i, rows(red, white, red)],
  [/pa[ií]ses bajos|luxemburgo/i, rows(red, white, blue)],
  [/b[eé]lgica/i, columns(black, yellow, red)],
  [/alemania/i, rows(black, red, yellow)],
  [/francia/i, columns(blue, white, red)],
  [/italia/i, columns(green, white, red)],
  [/irlanda/i, columns(green, white, 0xe98325)],
  [/per[uú]|canad/i, columns(red, white, red)],
  [/colombia|ecuador|venezuela/i, rows(yellow, yellow, blue, red)],
  [/bolivia/i, rows(red, yellow, green)],
  [/argentina/i, rows(sky, white, sky)],
  [/nicaragua|honduras|el salvador/i, rows(blue, white, blue)],
  [/costa rica/i, rows(blue, white, red, red, white, blue)],
  [/ruman/i, columns(blue, yellow, red)],
  [/hungr/i, rows(red, white, green)],
  [/croacia/i, rows(red, white, blue)],
  [/egipto|siria/i, rows(red, white, black)],
  [/polonia/i, rows(white, red)],
  [/indonesia|singapur/i, rows(red, white)],
  [/india/i, rows(0xf08a2c, white, green)],
  [/lituania/i, rows(yellow, green, red)],
  [/emiratos|jordania/i, rows(green, white, black)],
  [/portugal/i, columns(green, green, red, red, red)],
  [/suecia/i, nordic(blue, yellow)],
  [/finlandia/i, nordic(white, blue)],
  [/jap[oó]n/i, { field: white, disc: red }],
  [/corea/i, { field: white, disc: blue }],
  [/china|turqu/i, { field: red, disc: yellow }],
  [/brasil/i, { field: green, disc: yellow }],
  [/arabia/i, rows(green)],
  [/uni[oó]n europea/i, { field: blue, disc: yellow }],
]
export const chile = { chile: true }
export const flagOf = (name) => nations.find(([pattern]) => pattern.test(name))?.[1] ?? chile

export function drawFlag(kit, t, out, y, look = chile, { wide = 1.6, pole = 7 } = {}) {
  const high = wide * 0.66
  const patch = (from, to, low, top, tone, lift = 0) => {
    const spot = (u, v) => kit.at(t + 0.05 + u * wide, y - high + v * high - Math.sin(u * 5) * 0.05 * wide, out + Math.sin(u * 6) * 0.07 * wide + lift)
    const steps = 4
    for (let i = 0; i < steps; i++) {
      const a = from + ((to - from) * i) / steps,
        b = from + ((to - from) * (i + 1)) / steps
      kit.solid.face(spot(a, low), spot(b, low), spot(b, top), spot(a, top), tone)
    }
  }
  if (pole) kit.block(t, out, y - pole, 0.06, pole + 0.2, 0.06, 0xd9dcdd)
  if (look.chile) {
    patch(0, 1, 0, 0.5, red)
    patch(0.34, 1, 0.5, 1, white)
    patch(0, 0.34, 0.5, 1, blue)
    for (const lift of [-0.02, 0.02]) patch(0.12, 0.22, 0.67, 0.83, white, lift)
  } else if (look.tones) {
    const share = 1 / look.tones.length
    look.tones.forEach((tone, i) => (look.across ? patch(i * share, (i + 1) * share, 0, 1, tone) : patch(0, 1, 1 - (i + 1) * share, 1 - i * share, tone)))
  } else {
    patch(0, 1, 0, 1, look.field)
    for (const lift of [-0.02, 0.02]) {
      if (look.cross) {
        patch(0, 1, 0.4, 0.6, look.cross, lift)
        patch(0.28, 0.42, 0, 1, look.cross, lift)
      } else patch(0.36, 0.64, 0.28, 0.72, look.disc, lift)
    }
  }
}
