import { lerp } from './drive.js'

const chrome = 0xc9ced4,
  graphite = 0x4a5058
const dark = 0x0c0e11
const wrap = 1.1

const bars = (count, reach, low, high, color, thick = 0.007) =>
  Array.from({ length: count }, (_, i) => {
    const v = lerp(low, high, (i + 1) / (count + 1))
    return ['trim', 0, reach, v - thick, v + thick, color]
  })
const posts = (count, reach, low, high, color, thick = 0.018) =>
  Array.from({ length: count }, (_, i) => {
    const x = (reach * (i + 0.5)) / count
    return ['trim', x - thick, x + thick, low, high, color]
  })
const frameOf = (reach, low, high, color, thick = 0.022) => [
  ['trim', 0, reach, high, high + thick, color],
  ['trim', 0, reach, low - thick, low, color],
  ['trim', reach - 0.01, reach + 0.03, low - thick, high + thick, color],
]
const intake = (reach, low, high) => ['dark', 0, reach, low, [high, high, high - 0.05]]

export const grilles = {
  mesh: (reach, low, high, accent) => [
    ['dark', 0, reach, [low, low, low + 0.06], [high, high, high - 0.03]],
    ...bars(5, reach * 0.94, low, high, 0x343a41, 0.005),
    ...(accent === 'wing' ? [['trim', 0, reach + 0.04, [low + 0.03, low + 0.03, high - 0.05], [low + 0.055, low + 0.055, high - 0.02], chrome]] : []),
    ...(accent === 'chrome' ? frameOf(reach, low, high, chrome) : []),
    ...(low > 0.32 ? [intake(0.7, 0.09, 0.24)] : []),
  ],
  dots: (reach, low, high) => [
    ['dark', 0, reach, [low, low, low + 0.12], [high, high, high - 0.06]],
    ...[0.2, 0.4, 0.6, 0.8].flatMap((f) => {
      const v = lerp(low, high, f)
      return Array.from({ length: 6 }, (_, i) => {
        const x = ((i + 0.6) / 6.6) * reach * 0.92
        return ['trim', x - 0.017, x + 0.017, v - 0.012, v + 0.012, 0x868d95]
      })
    }),
  ],
  slats: (reach, low, high) => [['dark', 0, reach, low, high], ...bars(2, reach, low, high, chrome, 0.009), intake(0.68, 0.1, Math.min(0.32, low - 0.08))],
  tiger: (reach, low, high) => [
    ['dark', 0, reach, [low + 0.02, low, low, low + 0.03], [high - 0.03, high, high, high - 0.02]],
    ...bars(2, reach * 0.94, low, high, 0x3a4047, 0.006),
    ['trim', 0, reach, [high - 0.03, high, high, high - 0.02], [high - 0.012, high + 0.018, high + 0.018, high], chrome],
  ],
  cascade: (reach, low, high) => [
    ['dark', 0, reach, [low, low, low + 0.14], [high, high, high - 0.1]],
    ...bars(5, reach * 0.9, low + 0.04, high - 0.04, 0x5a6169, 0.006),
    ['trim', 0, reach, [high, high, high - 0.1], [high + 0.022, high + 0.022, high - 0.07], chrome],
    ...(low > 0.32 ? [intake(0.68, 0.09, 0.26)] : [['dark', reach + 0.08, 0.94, low, low + 0.14]]),
  ],
  twin: (reach, low, high) => [
    ['dark', 0, reach, [low, low, low + 0.08], [high, high, high - 0.02]],
    ['paint', 0, reach, lerp(low, high, 0.56), lerp(low, high, 0.72)],
    ...bars(3, reach * 0.94, low, lerp(low, high, 0.56), 0x3a4047, 0.005),
    intake(0.66, 0.09, 0.22),
  ],
  mouth: (reach, low, high) => [
    ['dark', 0, reach, low, [high, high, high - 0.16]],
    ...bars(4, reach * 0.88, low, high - 0.08, 0x343a41, 0.006),
    ['dark', 0, 0.46, 0.66, 0.72],
  ],
  trapeze: (reach, low, high, heavy) => [
    ['dark', 0, reach, [low, low, low + 0.06], [high, high, high - 0.05]],
    ...bars(heavy ? 3 : 4, reach * 0.95, low, high, heavy ? 0x7b838b : 0x3a4047, heavy ? 0.014 : 0.006),
    ...frameOf(reach, low, high - 0.02, heavy ? chrome : graphite, 0.026),
    intake(0.7, 0.08, low - 0.08),
  ],
  truck: (reach, low, high) => [
    ['dark', 0, reach, low, high],
    ...frameOf(reach, low, high, 0x23272c, 0.02),
    ['trim', 0, reach, lerp(low, high, 0.42), lerp(low, high, 0.58), graphite],
    ...posts(4, reach, low, high, 0x2f343a, 0.01),
    intake(0.72, 0.09, 0.24),
    ['trim', 0, 0.92, 0.28, 0.34, 0x23272c],
  ],
  shield: (reach, low, high) => [
    ['dark', 0, reach, low, high],
    ...bars(3, reach, low, high, 0x7b838b, 0.01),
    ['trim', reach, reach + 0.05, 0.16, high + 0.02, chrome],
    ['trim', reach + 0.05, 0.74, 0.16, 0.2, chrome],
    ['dark', 0, reach, 0.1, 0.3],
  ],
  shield3: (reach, low, high) => [
    ['dark', 0, reach, [low, low + 0.02, high - 0.12], [high, high, high - 0.04]],
    ...bars(6, reach * 0.86, low, high, 0x3a4047, 0.005),
    ['trim', 0, reach + 0.14, [low - 0.024, low, high - 0.12, high - 0.08], [low, low + 0.024, high - 0.09, high - 0.06], chrome],
    intake(0.76, 0.09, 0.22),
  ],
  vee: (reach, low, high) => [
    ['dark', 0, reach, [low, low + 0.02, high - 0.2], high],
    ...bars(4, reach * 0.8, low + 0.04, high, 0x3a4047, 0.006),
    ['trim', 0, reach + 0.04, [low - 0.035, low - 0.01, high - 0.24, high], [low, low + 0.025, high - 0.14, high + 0.01], chrome],
    ['dark', reach + 0.1, 0.92, 0.12, 0.28],
  ],
  seven: (reach, low, high, count) => [
    ['trim', 0, reach + 0.03, low - 0.03, high + 0.03, 0x23272c],
    ...posts(count, reach, low, high, 0xaeb5bc, 0.022),
    ['dark', 0, 0.86, 0.14, 0.34],
  ],
  kidney: (reach, low, high) => [
    ['trim', 0.02, reach + 0.02, low - 0.02, high + 0.015, chrome],
    ['dark', 0.05, reach, low, high],
    ...posts(4, reach, low, high, 0x5a6169, 0.006),
    intake(0.74, 0.1, 0.34),
  ],
  closed: () => [intake(0.72, 0.09, 0.24)],
}

const bulbs = (inner, outer, low, high) => [
  ['head', lerp(inner, outer, 0.14), lerp(inner, outer, 0.46), low, high],
  ['head', lerp(inner, outer, 0.54), lerp(inner, outer, 0.84), low, high],
]
const blinker = (inner, outer, low, high) => ['signal', inner, outer, low, high]

export const lamps = {
  swept: (inner, low, high) => [
    ['glass', inner, wrap, [high - 0.07, low + 0.02, low, low + 0.03], [high - 0.03, high, high + 0.03, high + 0.05]],
    ...bulbs(inner + 0.12, 0.98, low + 0.045, high - 0.035),
    ['glow', inner + 0.02, wrap - 0.01, [high - 0.05, high - 0.02, high + 0.006, high + 0.03], [high - 0.035, high, high + 0.026, high + 0.046]],
    blinker(0.99, 1.07, low + 0.04, high),
  ],
  notch: (inner, low, high) => [
    ['glass', inner, wrap, [low + 0.04, low, low + 0.01], [high, high + 0.01, high + 0.03]],
    ...bulbs(inner + 0.06, 0.98, low + 0.06, high - 0.04),
    ['glow', inner + 0.02, 0.98, low + 0.012, low + 0.034],
    ['glow', 0.95, 1, low + 0.012, high - 0.01],
    blinker(1.01, 1.08, low + 0.05, high),
  ],
  pebble: (inner, low, high) => [
    ['pearl', inner, wrap, [low + 0.12, low + 0.02, low, low + 0.08], [low + 0.18, high - 0.05, high, high + 0.02]],
    ['chrome', inner + 0.14, 0.8, [low + 0.12, low + 0.05, low + 0.1], [low + 0.16, high - 0.09, low + 0.2]],
    ['head', inner + 0.18, 0.77, [low + 0.12, low + 0.07, low + 0.11], [low + 0.16, high - 0.11, low + 0.19]],
    blinker(0.9, 1.05, low + 0.07, high - 0.05),
  ],
  slab: (inner, low, high) => [
    ['glass', inner, wrap, low, high],
    ['pearl', inner + 0.03, 0.96, low + 0.022, high - 0.02],
    ...bulbs(inner + 0.05, 0.96, low + 0.04, high - 0.04),
    ['glow', inner + 0.03, 0.96, high - 0.016, high - 0.002],
    blinker(0.98, 1.08, low + 0.02, high - 0.02),
  ],
  split: (inner, low, high, bottom, top) => [
    ['glass', inner, wrap, [low + 0.02, low, low], [high - 0.01, high, high + 0.03]],
    ['glow', inner + 0.02, wrap - 0.02, [low + 0.035, low + 0.022, low + 0.022], [high - 0.02, high - 0.014, high + 0.012]],
    ['glass', 0.68, 1.03, bottom, [top, top, top - 0.03]],
    ...bulbs(0.7, 1, bottom + 0.035, top - 0.045),
    blinker(1.0, 1.06, low, high),
  ],
  claw: (inner, low, high) => [
    ['glass', inner, wrap, low, high],
    ...bulbs(inner + 0.05, 1, lerp(low, high, 0.42), lerp(low, high, 0.78)),
    ['glow', inner + 0.01, wrap - 0.02, high - 0.03, high - 0.004],
    ['glow', inner + 0.01, inner + 0.05, low + 0.004, high],
    ['glow', inner + 0.01, wrap - 0.02, low + 0.004, low + 0.03],
    blinker(1.01, 1.08, low + 0.05, high - 0.05),
  ],
  stack: (inner, low, high) => [
    ['glass', inner, wrap, high - 0.15, [high - 0.02, high, high + 0.03]],
    ['glow', inner + 0.02, wrap - 0.02, high - 0.05, high - 0.025],
    ...bulbs(inner + 0.02, 1.03, high - 0.13, high - 0.065),
    ['glass', 0.76, 0.98, low, high - 0.2],
    ['head', 0.8, 0.95, low + 0.03, high - 0.24],
    blinker(1.02, 1.08, high - 0.13, high - 0.02),
  ],
  fang: (inner, low, high) => [
    ['glass', inner, wrap, [low + 0.03, low, low + 0.02], [high - 0.02, high, high + 0.04]],
    ...bulbs(inner + 0.08, 0.99, low + 0.045, high - 0.04),
    ['glow', 0.86, 0.91, 0.24, low + 0.02],
    ['glow', inner + 0.02, 1.04, [high - 0.045, high - 0.02, high + 0.01], [high - 0.028, high - 0.002, high + 0.026]],
    blinker(1.0, 1.08, low + 0.04, high),
  ],
  boomerang: (inner, low, high) => [
    ['glass', inner, wrap, [high - 0.1, low + 0.04, low, low + 0.06], [high, high, high - 0.06, high - 0.1]],
    ...bulbs(inner + 0.08, 1, lerp(low, high, 0.42), lerp(low, high, 0.7)),
    ['glow', inner, 0.86, [high - 0.1, high - 0.03], [high - 0.07, high]],
    ['glow', 0.86, wrap - 0.02, [high - 0.03, lerp(low, high, 0.5)], [high, lerp(low, high, 0.6)]],
    blinker(1.02, 1.08, low + 0.05, lerp(low, high, 0.5)),
  ],
  visor: (inner, low, high) => [
    ['glass', inner, wrap, [low + 0.02, low, low + 0.02], [high - 0.02, high, high + 0.035]],
    ...bulbs(inner + 0.05, 0.98, low + 0.032, high - 0.032),
    ['glow', inner + 0.01, 1.05, [low + 0.03, low + 0.01, low + 0.028], [low + 0.044, low + 0.024, low + 0.042]],
    blinker(1.0, 1.08, low + 0.04, high + 0.01),
  ],
  bar: (inner, low, high) => [
    ['glass', inner, wrap, low, [high, high, high + 0.02]],
    ...bulbs(inner + 0.05, 0.98, low + 0.03, high - 0.055),
    ['glow', 0, wrap - 0.02, high - 0.028, high - 0.008],
    blinker(1.0, 1.08, low + 0.03, high - 0.03),
  ],
  tee: (inner, low, high) => [
    ['glass', inner, wrap, low, high],
    ...bulbs(inner + 0.04, 0.98, low + 0.02, lerp(low, high, 0.42)),
    ['glow', inner + 0.02, 0.8, lerp(low, high, 0.48), lerp(low, high, 0.62)],
    ['glow', 0.8, 0.84, low + 0.02, high - 0.02],
    ['glow', 0.84, wrap - 0.02, lerp(low, high, 0.48), lerp(low, high, 0.62)],
    blinker(1.0, 1.08, lerp(low, high, 0.66), high),
  ],
}

const red = (inner, outer, low, high) => ['tail', inner, outer, low, high]
const amber = (inner, outer, low, high) => ['signal', inner, outer, low, high]
const shade = (inner, outer, low, high) => ['garnet', inner, outer, low, high]

export const tails = {
  wrap: (inner, low, high) => [shade(inner, 1.07, [low + 0.05, low, low], [high - 0.01, high, high + 0.02]), red(inner + 0.02, 1.06, high - 0.07, high - 0.01), red(0.84, 1.06, low + 0.02, high - 0.08), amber(inner + 0.05, 0.8, low + 0.03, high - 0.085)],
  cee: (inner, low, high) => [shade(inner, 1.07, low, [high - 0.02, high, high + 0.02]), red(inner + 0.02, 1.06, high - 0.045, high - 0.012), red(0.96, 1.06, low + 0.012, high), red(inner + 0.02, 1.06, low + 0.012, low + 0.042), amber(inner + 0.08, 0.92, low + 0.06, high - 0.065)],
  bar: (inner, low, high) => [shade(0, 1.07, high - 0.06, high), red(0, 1.06, high - 0.042, high - 0.018), shade(inner, 1.07, low, high), red(inner + 0.03, 1.06, low + 0.015, high - 0.06), amber(0.9, 1.04, low + 0.02, high - 0.065)],
  ell: (inner, low, high) => [shade(inner, 1.07, high - 0.11, high), red(inner + 0.02, 1.06, high - 0.055, high - 0.012), shade(0.88, 1.07, low, high), red(0.92, 1.06, low + 0.015, high - 0.06), amber(inner + 0.04, 0.87, high - 0.1, high - 0.065)],
  column: (inner, low, high) => [shade(inner, 1.06, low, high), red(inner + 0.015, 1.05, lerp(low, high, 0.62), high - 0.015), amber(inner + 0.015, 1.05, lerp(low, high, 0.38), lerp(low, high, 0.58)), ['pearl', inner + 0.015, 1.05, lerp(low, high, 0.2), lerp(low, high, 0.35)], red(inner + 0.015, 1.05, low + 0.012, lerp(low, high, 0.17))],
  pebble: (inner, low, high) => [red(inner, 1.07, [low + 0.12, low + 0.02, low, low + 0.06], [high - 0.12, high - 0.02, high, high]), amber(inner + 0.05, 1.0, lerp(low, high, 0.3), lerp(low, high, 0.48)), ['pearl', inner + 0.05, 1.0, lerp(low, high, 0.16), lerp(low, high, 0.28)]],
  slabs: (inner, low, high) => [shade(inner, 1.07, low, high), red(inner + 0.015, 1.06, lerp(low, high, 0.5), high - 0.012), amber(0.86, 1.06, low + 0.012, lerp(low, high, 0.46)), ['pearl', inner + 0.015, 0.84, low + 0.012, lerp(low, high, 0.46)]],
  rings: (inner, low, high) => [shade(inner, 1.07, [low + 0.03, low, low], [high - 0.02, high, high + 0.02]), red(0.62, 0.76, [low + 0.05, low + 0.01, low + 0.05], [high - 0.05, high - 0.01, high - 0.05]), red(0.82, 0.96, [low + 0.05, low + 0.01, low + 0.05], [high - 0.05, high - 0.01, high - 0.05]), amber(0.99, 1.06, low + 0.03, high - 0.02)],
  claws: (inner, low, high) => [shade(0, 1.07, low, high), ...[0, 1, 2].map((i) => red(inner + 0.06 + i * 0.13, inner + 0.12 + i * 0.13, low + 0.02, high - 0.02)), amber(1.0, 1.06, low + 0.03, high - 0.03)],
  fangs: (inner, low, high) => [shade(0, 1.07, high - 0.06, high), red(0, 1.06, high - 0.042, high - 0.016), ...[0.72, 0.9].flatMap((x) => [shade(x - 0.02, x + 0.1, low, high), red(x, x + 0.07, [low + 0.02, low + 0.08], high - 0.06)]), amber(0.98, 1.05, low + 0.04, low + 0.12)],
  cross: (inner, low, high) => [shade(inner, 1.06, low, high), red(inner + 0.02, 1.05, lerp(low, high, 0.4), lerp(low, high, 0.6)), red(0.84, 0.9, low + 0.015, high - 0.015), amber(0.92, 1.05, low + 0.02, lerp(low, high, 0.35)), red(0.92, 1.05, lerp(low, high, 0.66), high - 0.015)],
  stairs: (inner, low, high) => [shade(inner, 1.06, low, high), red(0.92, 1.05, low + 0.015, high - 0.015), ...[0.12, 0.44, 0.76].map((f) => red(inner + 0.02, 0.92, lerp(low, high, f), lerp(low, high, f + 0.12))), amber(inner + 0.03, 0.9, lerp(low, high, 0.28), lerp(low, high, 0.4))],
  low: (inner, low, high) => [shade(inner, 0.98, low, high), red(inner + 0.02, 0.76, low + 0.02, high - 0.02), amber(0.78, 0.87, low + 0.02, high - 0.02), ['pearl', 0.89, 0.97, low + 0.02, high - 0.02]],
}

export const materials = {
  dark: { color: dark, shine: 0.05 },
  glass: { color: 0x1b2027, shine: 0.3 },
  pearl: { color: 0xc3ccd2, shine: 0.7 },
  chrome: { color: chrome, shine: 0.5 },
  paint: { color: 0xffffff, paint: 1, shine: 0.2 },
  garnet: { color: 0x3a0d12, shine: 0.3 },
}
