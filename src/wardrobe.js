const fraction = (value) => value - Math.floor(value)
const pick = (list, roll) => list[Math.floor(fraction(roll) * list.length)]

export const patterns = { plain: 0, stripes: 1, plaid: 2, print: 3, block: 4, raglan: 5, floral: 6, quilted: 7, buttoned: 8, knit: 9 }
export const fabrics = { cloth: 0, denim: 1, stretch: 2, pressed: 3 }

const neutrals = [0xf3efe6, 0x1e1f24, 0xc9c4ba, 0x2b3444, 0x8b8f94, 0x4a4d52]
const earthy = [0xb89b78, 0x7d8a5a, 0x8a5a3c, 0x5f6b4e, 0xd7b98d, 0xa8563a]
const lively = [0xa8433a, 0x2f6d63, 0xd98f4e, 0x8e2f46, 0xe6c85f, 0xdc8f9c, 0x3f78b5, 0x5f4a72]
const pastel = [0xe9d9d2, 0xc9d7e3, 0xd9e2cf, 0xf0dfc0, 0xe3c7cf]
const denim = [0x2c3e5c, 0x4a658a, 0x6f8bab, 0x1c2433, 0x23262c, 0x93a8bf]
const chinos = [0x8f8571, 0x5b5f55, 0x2a3346, 0xb7a688, 0x3a3f45, 0x6b5a48]
const formal = [0x23272f, 0x2a3346, 0x4a4d52, 0x34302e]
const sneakers = [0xf4f3ef, 0x1b1b1e, 0xe9e6df, 0x9aa0a6, 0x2f4a6b, 0xb8453c]
const leather = [0x5d3f2b, 0x1b1b1e, 0x7a4e32, 0x3a2a22]

const jeans = (r) => ({ garment: 'trousers', bottom: pick(denim, r(13)), fabric: 'denim', wide: pick([0, 0.012, 0.03, 0.045, -0.002], r(31)) })
const slacks = (r) => ({ garment: 'trousers', bottom: pick(chinos, r(13)), fabric: 'pressed', wide: pick([0.006, 0.016, 0.03], r(31)) })
const shorts = (r) => ({ garment: 'shorts', bottom: pick([...chinos, ...denim], r(13)), wide: 0.018 })
const leggings = (r) => ({ garment: 'trousers', bottom: pick([0x1a1c21, 0x2a3346, 0x4a2f3f, 0x33413a], r(13)), fabric: 'stretch', wide: -0.007 })
const tee = (r) => ({
  top: pick([...neutrals, ...neutrals, ...lively, ...pastel], r(10)),
  accent: pick([...lively, ...neutrals], r(12)),
  pattern: pick(['plain', 'print', 'plain', 'stripes', 'print', 'block', 'plain'], r(32)),
  sleeve: 0.36,
  shoes: pick(sneakers, r(14)),
  trainers: true,
})
const shirt = (r) => ({
  top: pick([0xf3f5f7, 0xb9cfe4, 0xe9d9d2, 0x37547a, 0xd9e2cf, 0xf3efe6], r(10)),
  accent: pick([0x4d6f8f, 0xa8433a, 0x2f6d63, 0x2b3444], r(12)),
  pattern: pick(['buttoned', 'buttoned', 'plaid'], r(32)),
  collar: true,
  sleeve: 1,
  shoes: pick(leather, r(14)),
})

const summer = {
  casual: (r) => ({ ...tee(r), ...(r(5) < 0.45 ? shorts(r) : jeans(r)) }),
  relaxed: (r) => ({ ...tee(r), pattern: 'plain', loose: 0.022, ...jeans(r), wide: 0.05 }),
  smart: (r) => ({ ...shirt(r), sleeve: pick([0.36, 0.55, 1], r(21)), ...slacks(r) }),
  office: (r) => ({ ...shirt(r), pattern: 'buttoned', garment: 'trousers', bottom: pick(formal, r(13)), fabric: 'pressed', wide: 0.01, ...(r(11) < 0.5 ? { layer: pick(formal, r(12)), blazer: true } : {}) }),
  sporty: (r) => ({ ...tee(r), pattern: pick(['raglan', 'plain', 'block'], r(32)), ...(r(5) < 0.5 ? leggings(r) : shorts(r)) }),
}
const women = {
  dress: (r) => ({ garment: 'dress', top: pick([...lively, ...pastel, 0x1e1f24], r(10)), accent: pick(pastel, r(12)), pattern: pick(['floral', 'plain', 'floral', 'stripes'], r(32)), sleeve: pick([0.12, 0.3, 0.36], r(21)), shoes: pick([...leather, 0xf4f3ef], r(14)), neckline: 0.06 }),
  skirt: (r) => ({ ...tee(r), pattern: 'plain', garment: 'skirt', bottom: pick([...earthy, 0x1e1f24, 0x37547a], r(13)), neckline: 0.05 }),
  blouse: (r) => ({ top: pick([...pastel, 0xf3efe6, 0x8e2f46], r(10)), accent: pick(lively, r(12)), pattern: pick(['plain', 'floral', 'buttoned'], r(32)), sleeve: pick([0.36, 0.7, 1], r(21)), loose: 0.012, ...(r(5) < 0.6 ? jeans(r) : slacks(r)), shoes: pick([...leather, 0xf4f3ef], r(14)), neckline: 0.055 }),
}
const layers = {
  hoodie: (r) => ({ top: pick([...neutrals, ...earthy, 0x2f6d63, 0x37547a], r(10)), hood: true, pattern: pick(['print', 'plain', 'plain'], r(32)), accent: pick(neutrals, r(12)), sleeve: 1, loose: 0.018, pocket: true, ...jeans(r), shoes: pick(sneakers, r(14)), trainers: true }),
  denimJacket: (r) => ({ ...tee(r), pattern: 'plain', sleeve: 1, layer: pick(denim.slice(0, 3), r(12)), collar: true, ...slacks(r) }),
  cardigan: (r) => ({ ...tee(r), pattern: 'knit', sleeve: 1, layer: pick([...earthy, ...neutrals], r(12)), loose: 0.012, ...jeans(r) }),
  sweater: (r) => ({ top: pick([...earthy, ...neutrals, 0x8e2f46], r(10)), pattern: pick(['knit', 'stripes', 'knit'], r(32)), accent: pick(neutrals, r(12)), sleeve: 1, loose: 0.014, ...jeans(r), shoes: pick([...leather, ...sneakers], r(14)) }),
}
const winter = {
  puffer: (r) => ({ top: pick([0x1e1f24, 0x2b3444, 0x4e5a3c, 0x8e2f46, 0xb89b78, 0x395b68, 0x795769, 0xddcbb2, 0xa65538], r(10)), pattern: 'quilted', hood: true, sleeve: 1, loose: 0.036, ...jeans(r), shoes: pick([...leather, ...sneakers], r(14)) }),
  coat: (r) => ({ ...shirt(r), pattern: 'knit', layer: pick([0xb08d62, 0x2a2d33, 0x5b5f55, 0x4a2f34, 0x8b8f94], r(12)), blazer: true, coat: true, collar: true, loose: 0.018, garment: 'trousers', bottom: pick([...formal, ...denim], r(13)), fabric: 'pressed', wide: 0.01 }),
}

const rails = {
  1: ['casual', 'casual', 'relaxed', 'smart', 'sporty', 'office', 'casual', 'smart'],
  2: ['hoodie', 'denimJacket', 'cardigan', 'sweater', 'smart', 'office', 'casual'],
  3: ['puffer', 'coat', 'denimJacket', 'hoodie', 'coat', 'sweater', 'puffer', 'cardigan'],
  4: ['casual', 'denimJacket', 'smart', 'cardigan', 'hoodie', 'office', 'sporty', 'casual'],
}
const ladies = { 1: ['dress', 'skirt', 'blouse', 'dress', 'blouse'], 2: ['blouse', 'skirt'], 3: [], 4: ['dress', 'blouse', 'skirt'] }
const wardrobes = { ...summer, ...women, ...layers, ...winter }

let season = 1
export const dressFor = (next) => {
  season = next ?? season
}
export const currentWardrobe = () => season

export function outfitFor({ age, female, runner }, r) {
  if (runner)
    return {
      top: pick([0xe8503a, 0x1e1f24, 0x2f9ec4, 0xd6e04a, 0xf3efe6, 0x6b4fa0], r(10)),
      accent: pick([0xf3efe6, 0x1e1f24, 0xd6e04a], r(12)),
      pattern: pick(['raglan', 'block', 'plain'], r(32)),
      sleeve: season === 3 ? 1 : 0.3,
      ...(female || season === 3 ? leggings(r) : { garment: 'shorts', bottom: pick([0x1a1c21, 0x2a3346, 0x4a4d52], r(13)), wide: 0.012 }),
      shoes: pick([0xe8503a, 0xd6e04a, 0xf4f3ef, 0x2f9ec4], r(14)),
      trainers: true,
    }
  const rail = [...rails[season], ...(female && age !== 'child' ? [...ladies[season], ...ladies[season]] : [])]
  let choice = pick(rail, r(30))
  if (age === 'child' && ['office', 'coat', 'smart'].includes(choice)) choice = season === 3 ? 'puffer' : 'casual'
  if (age === 'senior' && ['sporty', 'relaxed', 'hoodie'].includes(choice)) choice = season === 1 ? 'smart' : 'cardigan'
  if (age === 'teen' && choice === 'office') choice = 'relaxed'
  const outfit = { style: choice, ...wardrobes[choice](r) }
  const dye = (color, variation) => {
    const shade = 0.84 + variation * 0.29
    const channel = (shift) => Math.min(255, Math.round(((color >> shift) & 255) * shade)) << shift
    return channel(16) | channel(8) | channel(0)
  }
  outfit.top = dye(outfit.top, r(37))
  if (outfit.layer) outfit.layer = dye(outfit.layer, r(38))
  const cold = season === 3
  return {
    ...outfit,
    scarf: cold && r(33) < 0.42 ? pick([...lively, ...neutrals], r(34)) : null,
    beanie: cold && r(35) < 0.34 ? pick([...neutrals, ...lively], r(16)) : null,
    shades: season === 1 && age !== 'child' && r(36) < 0.24,
  }
}
