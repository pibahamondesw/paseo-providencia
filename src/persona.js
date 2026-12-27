import { gaits, personalGait } from './posture.js'
import { currentWardrobe, outfitFor } from './wardrobe.js'

const fraction = (value) => value - Math.floor(value)
const pick = (list, roll) => list[Math.floor(fraction(roll) * list.length)]

const skins = [0xe6c1a8, 0xd8ab8d, 0xc99a7c, 0xb98a6c, 0xa3755a, 0x6b4a3a, 0xdeb59c, 0xcfa388, 0xc2937a, 0x8a604a]
const hairs = [0x1d1714, 0x2b201b, 0x3d2c23, 0x4f3a2c, 0x171412, 0x6e5139, 0x241b17, 0x33251e, 0x1f1916, 0x9c7a52]
const greys = [0xd8d5d0, 0xb3afaa, 0x8f8b88, 0xe8e5e0]
const leathers = [0x5a3a26, 0x1f1f23, 0x8d3f35, 0x33475b, 0xb08a5a]

export const uniforms = {
  worker:{top:0xff7418,bottom:0x253554,shoes:0x252829,hat:0xffcc21,stripe:0xfffcbb},
  school:{top:0xf3f6fa,bottom:0x23334b,shoes:0x16171a},
  police: { top: 0x55663f, bottom: 0x3e4a30, shoes: 0x15161a, hat: 0x3e4a30, belt: 0x15161a },
  medic: { top: 0xd2422b, bottom: 0x1f2f52, shoes: 0x15161a, stripe: 0xf2f2e6 },
  firefighter: { top: 0x2b2a2c, bottom: 0x2b2a2c, shoes: 0x15161a, hat: 0xc92a22, stripe: 0xe8e04a },
  patient: { top: 0xbfd9e6, bottom: 0xbfd9e6, shoes: 0xf0eee9 },
  copec: { top: 0x1f4f96, bottom: 0x1b2438, shoes: 0x15161a, hat: 0xe03a3e, stripe: 0xe9edf0 },
  shell: { top: 0xf2c21f, bottom: 0x2a2d33, shoes: 0x15161a, hat: 0xd9291c, stripe: 0xd9291c },
  aramco: { top: 0x0a7f8c, bottom: 0x1e2c3a, shoes: 0x15161a, hat: 0x84bd00, stripe: 0xf0f3f2 },
  petrobras: { top: 0x0c8a4a, bottom: 0x23302a, shoes: 0x15161a, hat: 0xf5c518, stripe: 0xf5c518 },
  petroprix: { top: 0xf08a1d, bottom: 0x20355f, shoes: 0x15161a, hat: 0x20428f, stripe: 0xf4f4f0 },
  driver: { top: 0xe8e4da, layer: 0x47617f, bottom: 0x2b2e36, shoes: 0xeceae4, hat: 0x24272e, fabric: 'denim', trainers: true, loose: 0.012, wide: 0.014 },
}

function chooseGait(p, age, girth, roll) {
  if (p.runner) return gaits.brisk
  if (age === 'senior') return gaits.shuffle
  if (age === 'child') return roll < 0.45 ? gaits.skip : gaits.relaxed
  if (girth > 1.22) return gaits.heavy
  return pick([gaits.relaxed, gaits.brisk, gaits.relaxed, gaits.swagger, gaits.slouch], roll)
}

function chooseActivity(p, age, roll) {
  if (p.activity !== undefined) return p.activity
  if (p.runner) return roll < 0.5 ? 'headphones' : null
  if (p.bike || p.uniform || p.driver || p.customer || age === 'child') return null
  if (p.seated) return pick(['book', 'phone', 'coffee', 'phone', null, 'tablet'], roll)
  if (age === 'senior') return roll < 0.5 ? 'cane' : roll < 0.65 ? 'newspaper' : null
  if (p.holding || p.stroller || p.dog) return null
  return pick(
    ['phone', null, 'call', null, 'phone', 'headphones', 'coffee', 'bags', null, 'book', 'phone', null],
    roll,
  )
}

export function persona(p) {
  const key = p.seed + (p.uniform ?? '') + (p.child ? 'c' : '') + currentWardrobe()
  if (p.persona?.key === key) return p.persona
  const r = (n) => fraction(Math.sin(p.seed * 12.9898 + n * 78.233) * 43758.5453)
  const age = p.child
    ? 'child'
    : p.senior
      ? 'senior'
      : (p.age ?? (r(1) < 0.13 ? 'teen' : r(1) < 0.75 ? 'adult' : 'mature'))
  const female = p.female ?? r(2) < 0.51
  const build = r(3)
  const girth =
    age === 'child'
      ? 0.92 + build * 0.16
      : age === 'teen'
        ? 0.84 + build * 0.2
        : build < 0.2
          ? 0.84 + build * 0.4
          : build < 0.75
            ? 0.95 + (build - 0.2) * 0.27
            : 1.14 + (build - 0.75) * 1.1
  const height =
    {
      child: 0.6 + r(4) * 0.17,
      teen: 0.9 + r(4) * 0.1,
      adult: 0.95 + r(4) * 0.13,
      mature: 0.94 + r(4) * 0.12,
      senior: 0.9 + r(4) * 0.09,
    }[age] * (female ? 0.955 : 1.012)
  const outfit = p.uniform ? uniforms[p.uniform] : null
  const clothes = outfit
    ? { garment: 'trousers', fabric: 'pressed', wide: 0.012, sleeve: 1, neckline: 0.01, collar: p.uniform !== 'patient', ...outfit }
    : outfitFor({ age, female, runner: p.runner }, r)
  if (p.bike && clothes.garment !== 'shorts') Object.assign(clothes, { garment: 'trousers', coat: false, bottom: clothes.bottom ?? 0x2a3346 })
  const hairStyle =
    p.hairStyle ??
    (female
      ? pick(['long', 'long', 'bun', 'bob', 'curly', 'long', 'ponytail'], r(6))
      : age === 'mature' || age === 'senior'
        ? pick(['short', 'bald', 'short', 'fringe'], r(6))
        : pick(['short', 'swept', 'curly', 'short', 'swept'], r(6)))
  const value = {
    key,
    age,
    female,
    girth,
    height,
    hairStyle,
    skin: pick(skins, r(7)),
    hair:
      age === 'senior' ? pick(greys, r(8)) : age === 'mature' && r(9) < 0.4 ? 0x77706b : pick(hairs, r(8)),
    ...clothes,
    top: outfit?.top ?? p.top ?? clothes.top,
    layer: clothes.layer ?? null,
    bottom: clothes.garment === 'dress' ? (p.top ?? clothes.top) : clothes.bottom,
    hat:
      outfit?.hat ??
      clothes.beanie ??
      (r(15) < (p.runner ? 0.4 : currentWardrobe() === 1 ? 0.2 : 0.07) ? pick([0x1e1f24, 0xf3efe6, 0x2b3444, 0xa8433a, 0xb89b78], r(16)) : null),
    stripe: outfit?.stripe ?? null,
    belt: outfit?.belt ?? null,
    neckline: clothes.neckline ?? (r(24) < 0.4 && !clothes.collar ? 0.04 : 0.012),
    beard: !female && age !== 'child' && age !== 'teen' && r(17) < 0.36,
    glasses: age !== 'child' && r(18) < 0.26,
    bag:
      outfit || p.runner || p.driver || p.customer
        ? null
        : pick(['backpack', null, female ? 'handbag' : 'messenger', null, 'backpack', null], r(19)),
    leather: pick(leathers, r(20)),
    gait: personalGait(chooseGait(p, age, girth, r(22)), r),
    sprint: personalGait(gaits.run, r),
    activity: chooseActivity(p, age, r(23)),
  }
  p.persona = value
  return value
}
