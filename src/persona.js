import { gaits } from './posture.js'

const fraction = (value) => value - Math.floor(value)
const pick = (list, roll) => list[Math.floor(fraction(roll) * list.length)]

const skins = [0xf2c6a0, 0xe5ad84, 0xd49a6f, 0xc08458, 0xa56b45, 0x7c4c30, 0xefbb95, 0xd9a27a]
const hairs = [0x1d1613, 0x2f211a, 0x4a3122, 0x6b4426, 0x14110f, 0x8d5c30, 0xc79a5a, 0x3a2119]
const greys = [0xd8d5d0, 0xb3afaa, 0x8f8b88, 0xe8e5e0]
const tops = [
  0xf3efe6, 0x2b3444, 0xa8433a, 0x4d6f8f, 0x7d8a5a, 0x1e1f24, 0xd7b98d, 0x5f4a72, 0xc9c4ba, 0x2f6d63,
  0xd98f4e, 0x8e2f46, 0x6f7f95, 0xe6c85f, 0xdc8f9c,
]
const trousers = [0x2a3346, 0x1f2127, 0x41566f, 0x7a6a55, 0x55585e, 0x8f8571, 0x2f3b33, 0x5b7390]
const shoes = [0xf0eee9, 0x1b1b1e, 0x5d3f2b, 0x8c8f94, 0xb8453c]
const leathers = [0x5a3a26, 0x1f1f23, 0x8d3f35, 0x33475b, 0xb08a5a]

export const uniforms = {
  police: { top: 0x55663f, bottom: 0x3e4a30, shoes: 0x15161a, hat: 0x3e4a30, belt: 0x15161a },
  medic: { top: 0xd2422b, bottom: 0x1f2f52, shoes: 0x15161a, stripe: 0xf2f2e6 },
  firefighter: { top: 0x2b2a2c, bottom: 0x2b2a2c, shoes: 0x15161a, hat: 0xc92a22, stripe: 0xe8e04a },
  patient: { top: 0xbfd9e6, bottom: 0xbfd9e6, shoes: 0xf0eee9 },
  driver: { top: 0x2d6f9d, bottom: 0x2a3346, shoes: 0x5d3f2b, hat: 0x22699d },
}

function chooseGait(p, age, girth, roll) {
  if (p.runner) return gaits.run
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
  if (p.holding || p.stroller) return null
  return pick(
    ['phone', null, 'call', null, 'phone', 'headphones', 'coffee', 'bags', null, 'book', 'phone', null],
    roll,
  )
}

export function persona(p) {
  const key = p.seed + (p.uniform ?? '') + (p.child ? 'c' : '')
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
  const garment =
    outfit || p.bike
      ? 'trousers'
      : p.runner
        ? 'shorts'
        : female
          ? pick(['trousers', 'dress', 'trousers', 'skirt', 'trousers', 'shorts'], r(5))
          : pick(['trousers', 'trousers', 'trousers', 'shorts', 'trousers'], r(5))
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
    garment,
    hairStyle,
    skin: pick(skins, r(7)),
    hair:
      age === 'senior' ? pick(greys, r(8)) : age === 'mature' && r(9) < 0.4 ? 0x77706b : pick(hairs, r(8)),
    top: outfit?.top ?? p.top ?? pick(tops, r(10)),
    layer: !outfit && !p.runner && r(11) < 0.34 ? pick(tops, r(12)) : null,
    bottom:
      outfit?.bottom ??
      (garment === 'dress' ? pick(tops, r(10)) : pick(garment === 'skirt' ? tops : trousers, r(13))),
    shoes: outfit?.shoes ?? pick(shoes, r(14)),
    hat: outfit?.hat ?? (p.runner || r(15) < 0.11 ? pick(tops, r(16)) : null),
    stripe: outfit?.stripe ?? null,
    belt: outfit?.belt ?? null,
    neckline: outfit ? 0.01 : female ? 0.03 + r(24) * 0.06 : r(24) < 0.4 ? 0.045 : 0.012,
    beard: !female && age !== 'child' && age !== 'teen' && r(17) < 0.36,
    glasses: age !== 'child' && r(18) < 0.26,
    bag:
      outfit || p.runner || p.driver || p.customer
        ? null
        : pick(['backpack', null, female ? 'handbag' : 'messenger', null, 'backpack', null], r(19)),
    leather: pick(leathers, r(20)),
    sleeve: outfit ? 1 : pick([0.35, 1, 1, 0.35, 0.6], r(21)),
    gait: chooseGait(p, age, girth, r(22)),
    activity: chooseActivity(p, age, r(23)),
  }
  p.persona = value
  return value
}
