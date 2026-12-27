const white = 0xffffff

const disc = (c, x, y, r, tone) => {
  c.fillStyle = tone
  c.beginPath()
  c.arc(x, y, r, 0, 7)
  c.fill()
}
const plate = (c, x, y, w, h, r, tone) => {
  c.fillStyle = tone
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}
const poly = (c, tone, points) => {
  c.fillStyle = tone
  c.beginPath()
  points.forEach(([x, y]) => c.lineTo(x, y))
  c.closePath()
  c.fill()
}
const cross = (tone, back) => (c) => {
  if (back) plate(c, 4, 6, 52, 52, 8, back)
  plate(c, 23, 12, 14, 40, 2, tone)
  plate(c, 10, 25, 40, 14, 2, tone)
}
const emblems = {
  greenCross: cross('#ffffff', '#00a94f'),
  blueCross: cross('#ffffff', '#1273c4'),
  siren(c) {
    disc(c, 30, 32, 27, '#ffffff')
    disc(c, 30, 32, 24, '#00704a')
    poly(c, '#ffffff', Array.from({ length: 10 }, (_, i) => [30 + Math.sin((i * Math.PI) / 5) * (i % 2 ? 6 : 15), 32 - Math.cos((i * Math.PI) / 5) * (i % 2 ? 6 : 15)]))
  },
  arches(c) {
    c.strokeStyle = '#ffc72c'
    c.lineWidth = 8
    c.lineCap = 'butt'
    for (const x of [19, 41]) {
      c.beginPath()
      c.ellipse(x, 56, 11, 46, 0, Math.PI, 2 * Math.PI)
      c.stroke()
    }
  },
  flame(c) {
    c.fillStyle = '#ffffff'
    c.beginPath()
    c.ellipse(30, 44, 25, 12, 0, 0, 7)
    c.fill()
    poly(c, '#ffffff', [[20, 40], [22, 22], [31, 6], [31, 20], [42, 30], [40, 42]])
  },
  orangeSquare: (c) => plate(c, 6, 8, 48, 48, 9, '#ec7000'),
  bars(c) {
    ;['#e4002b', '#ffb81c', '#00a651', '#0072ce'].forEach((tone, i) => poly(c, tone, [[8 + i * 12, 50], [18 + i * 12, 50], [26 + i * 12, 14], [16 + i * 12, 14]]))
  },
  stripes(c) {
    for (let i = 0; i < 3; i++) plate(c, 6, 13 + i * 14, 46 - i * 8, 9, 2, '#ffffff')
  },
  sun(c) {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      disc(c, 30 + Math.cos(a) * 20, 32 + Math.sin(a) * 20, 6, '#ffc220')
    }
    disc(c, 30, 32, 11, '#ffc220')
  },
  bun(c) {
    plate(c, 6, 10, 48, 18, 9, '#ff8732')
    plate(c, 6, 40, 48, 14, 7, '#ff8732')
    plate(c, 4, 30, 52, 8, 3, '#d62300')
  },
  domino(c) {
    c.save()
    c.translate(30, 32)
    c.rotate(0.75)
    plate(c, -14, -26, 28, 26, 4, '#e31837')
    plate(c, -14, 1, 28, 26, 4, '#ffffff')
    disc(c, 0, -13, 5, '#ffffff')
    for (const [x, y] of [[-6, 8], [6, 20]]) disc(c, x, y, 5, '#006491')
    c.restore()
  },
  roof: (c) => poly(c, '#ffffff', [[2, 40], [14, 14], [30, 8], [46, 14], [58, 40], [30, 28]]),
  swoosh(c) {
    c.fillStyle = '#ffffff'
    c.beginPath()
    c.moveTo(4, 34)
    c.quadraticCurveTo(8, 54, 58, 14)
    c.quadraticCurveTo(14, 42, 4, 34)
    c.fill()
  },
  wave(c) {
    c.strokeStyle = '#ffffff'
    c.lineWidth = 9
    c.lineCap = 'round'
    c.beginPath()
    c.moveTo(8, 46)
    c.bezierCurveTo(12, 0, 26, 10, 30, 38)
    c.bezierCurveTo(36, 8, 48, 6, 52, 46)
    c.stroke()
  },
  bean(c) {
    c.fillStyle = '#ffffff'
    c.beginPath()
    c.ellipse(30, 32, 16, 24, 0.5, 0, 7)
    c.fill()
    c.strokeStyle = '#4a2a1c'
    c.lineWidth = 4
    c.beginPath()
    c.moveTo(24, 12)
    c.quadraticCurveTo(40, 32, 26, 52)
    c.stroke()
  },
  fork(c) {
    for (const x of [14, 21, 28]) c.fillRect(x, 8, 4, 18)
    c.fillRect(14, 24, 18, 6)
    c.fillRect(20, 26, 6, 30)
    c.beginPath()
    c.ellipse(44, 20, 7, 13, 0, 0, 7)
    c.fill()
    c.fillRect(41, 28, 6, 28)
  },
}

const sans = '"Helvetica Neue", Arial, sans-serif',
  round = '"Avenir Next", "Nunito", "Helvetica Neue", Arial, sans-serif'

const brands = [
  [/cruz verde/i, { back: 0x00843d, ink: white, emblem: 'greenCross', font: `800 40px ${round}` }],
  [/ahumada/i, { back: 0xffffff, ink: 0xd2232a, font: `800 40px ${sans}`, stripe: 0xd2232a }],
  [/salco ?brand/i, { back: 0x0033a0, ink: white, emblem: 'blueCross', font: `italic 800 40px ${sans}` }],
  [/simi/i, { back: 0x1b4fa0, ink: white, font: `800 38px ${round}`, stripe: 0xe4002b }],
  [/knop/i, { back: 0x3f7f3a, ink: white, font: `600 40px Georgia, serif` }],
  [/santander/i, { back: 0xec0000, ink: white, emblem: 'flame', font: `700 42px ${round}` }],
  [/scotiabank/i, { back: 0xec111a, ink: white, font: `700 42px ${round}` }],
  [/ita[uú]/i, { back: 0xffffff, ink: 0x003399, emblem: 'orangeSquare', font: `800 44px ${round}` }],
  [/banco ?estado/i, { back: 0xf36f21, ink: white, emblem: 'stripes', font: `700 42px ${round}` }],
  [/bci/i, { back: 0xffffff, ink: 0x1d1d1b, emblem: 'bars', font: `800 46px ${round}` }],
  [/banco de chile|edwards/i, { back: 0x002464, ink: white, font: `600 40px Georgia, serif` }],
  [/bice/i, { back: 0x0b3d91, ink: white, font: `700 42px ${sans}` }],
  [/banco falabella|falabella/i, { back: 0x00693c, ink: white, font: `700 42px ${round}` }],
  [/par[ií]s$/i, { back: 0x0091d0, ink: white, font: `800 44px ${round}` }],
  [/ripley/i, { back: 0x3d2b56, ink: white, font: `700 44px ${round}` }],
  [/unimarc/i, { back: 0xe3051b, ink: white, font: `italic 900 44px ${sans}` }],
  [/santa isabel/i, { back: 0xd3122a, ink: 0xffe600, font: `italic 800 42px ${sans}` }],
  [/l[ií]der|express/i, { back: 0x0071ce, ink: white, emblem: 'sun', font: `800 42px ${round}` }],
  [/jumbo/i, { back: 0x00963f, ink: white, font: `900 46px ${round}` }],
  [/tottus/i, { back: 0x6cb33f, ink: white, font: `800 44px ${round}` }],
  [/oxxo/i, { back: 0xe10a17, ink: white, font: `900 46px ${sans}`, stripe: 0xfcb514 }],
  [/ok market/i, { back: 0xe5352b, ink: white, font: `900 42px ${round}`, stripe: 0xffd21c }],
  [/upa|pronto|copec/i, { back: 0x0055a5, ink: white, font: `italic 800 42px ${sans}`, stripe: 0xe4002b }],
  [/spid/i, { back: 0x00a19a, ink: white, font: `900 44px ${round}` }],
  [/starbucks/i, { back: 0x1e3932, ink: white, emblem: 'siren', font: `700 38px ${round}` }],
  [/juan valdez/i, { back: 0x7a1f27, ink: white, emblem: 'bean', font: `600 38px Georgia, serif` }],
  [/casta[ñn]o/i, { back: 0x6b1f2a, ink: 0xf3dfb8, font: `italic 700 42px Georgia, serif` }],
  [/san camilo/i, { back: 0x7b1e24, ink: 0xffe9b0, font: `italic 700 42px Georgia, serif` }],
  [/tavelli/i, { back: 0xf4efe4, ink: 0x7a1d22, font: `italic 600 42px Georgia, serif` }],
  [/dunkin/i, { back: 0xffffff, ink: 0xff671f, font: `900 44px ${round}`, stripe: 0xda1884 }],
  [/krispy/i, { back: 0x00653b, ink: white, font: `italic 700 40px Georgia, serif`, stripe: 0xd2232a }],
  [/mcdonald/i, { back: 0x27251f, ink: white, emblem: 'arches', font: `700 40px ${sans}` }],
  [/burger king/i, { back: 0xf5ebdc, ink: 0xd62300, emblem: 'bun', font: `900 38px ${round}` }],
  [/kfc/i, { back: 0xe4002b, ink: white, font: `italic 900 48px ${sans}` }],
  [/subway/i, { back: 0x028940, ink: 0xffc600, font: `italic 900 46px ${sans}` }],
  [/domino'?s/i, { back: 0x006491, ink: white, emblem: 'domino', font: `800 42px ${sans}` }],
  [/papa john/i, { back: 0x00694b, ink: white, font: `800 40px ${sans}`, stripe: 0xd2232a }],
  [/pizza hut/i, { back: 0xc8102e, ink: white, emblem: 'roof', font: `italic 700 42px Georgia, serif` }],
  [/telepizza/i, { back: 0xd6001c, ink: white, font: `800 42px ${round}` }],
  [/little caesar/i, { back: 0xf26722, ink: white, font: `800 40px ${sans}` }],
  [/wendy/i, { back: 0xc8102e, ink: white, font: `700 44px Georgia, serif` }],
  [/carl/i, { back: 0xd9232e, ink: 0xffd21c, font: `italic 900 42px ${sans}` }],
  [/fuente alemana/i, { back: 0x9c1c22, ink: 0xffffff, font: `700 40px "Times New Roman", serif` }],
  [/dominó|domino$/i, { back: 0xc4161c, ink: white, font: `italic 800 44px ${sans}` }],
  [/liguria/i, { back: 0x7a1518, ink: 0xf6d98b, font: `700 42px "Times New Roman", serif` }],
  [/emporio la rosa/i, { back: 0xf5ece0, ink: 0x9b2335, font: `italic 600 40px Georgia, serif` }],
  [/niu sushi/i, { back: 0x1a1a1a, ink: 0xe23a2e, font: `800 42px ${round}` }],
  [/claro/i, { back: 0xda291c, ink: white, font: `800 46px ${round}` }],
  [/movistar/i, { back: 0x019df4, ink: white, emblem: 'wave', font: `800 42px ${round}` }],
  [/entel/i, { back: 0x0a2cd3, ink: white, font: `800 46px ${round}`, stripe: 0xff6a13 }],
  [/\bwom\b/i, { back: 0x5b2a86, ink: white, font: `900 48px ${round}` }],
  [/nike/i, { back: 0x111111, ink: white, emblem: 'swoosh', font: `italic 900 44px ${sans}` }],
  [/maicao/i, { back: 0xe5007e, ink: white, font: `800 44px ${round}` }],
  [/preunic/i, { back: 0xe4002b, ink: white, font: `800 44px ${round}` }],
  [/sherwin/i, { back: 0x0069af, ink: white, font: `700 38px ${sans}`, stripe: 0xe4002b }],
  [/smart ?fit/i, { back: 0xffc20e, ink: 0x1a1a1a, font: `900 44px ${sans}` }],
]

const casual = [
  `700 41px ${round}`,
  `800 40px ${sans}`,
  '600 41px Futura, "Avenir Next", Arial',
  '700 40px Georgia, serif',
  `300 42px ${round}`,
  'italic 600 42px Georgia, serif',
  '700 40px "American Typewriter", "Courier New", monospace',
  '700 46px "Snell Roundhand", "Brush Script MT", cursive',
  '400 42px Impact, "Arial Narrow", sans-serif',
  '600 40px Didot, "Times New Roman", serif',
]
const muted = [
  [0x26282b, 0xf4efe4],
  [0xf1ede3, 0x26282b],
  [0x5a3524, 0xf3dfb8],
  [0x2f463c, 0xf1ead9],
  [0x7a2c28, 0xf7ead2],
  [0x2b4256, 0xf4f1ea],
  [0xb9502f, 0xfff4e0],
  [0xd9a441, 0x2b2118],
  [0x4b5d43, 0xf3ecd9],
]

const hex = (tone) => '#' + tone.toString(16).padStart(6, '0')
const brandOf = (name) => brands.find(([pattern]) => pattern.test(name))?.[1]

export function storefrontStyle({ name, kind, seed }) {
  const brand = brandOf(name)
  if (brand) return [brand.back, brand.ink]
  const own = muted[Math.floor(seed * muted.length) % muted.length]
  return [own, own, [0x1b1b1f, 0xf4c542], [0x12824f, white], [0x123c7c, white], own, [0x183657, 0xffebbc], [0x117595, white]][kind] ?? own
}

export function paintSign(c, { name, colors, seed = 0, kind, letters }, width) {
  const brand = letters ? null : brandOf(name)
  const [back, ink] = colors
  if (letters) {
    c.globalAlpha = 0.02
    c.fillStyle = hex(ink)
    c.fillRect(0, 0, width, 64)
    c.globalAlpha = 1
  } else {
    c.fillStyle = hex(back)
    c.fillRect(0, 0, width, 64)
    if (brand?.stripe) {
      c.fillStyle = hex(brand.stripe)
      c.fillRect(0, 56, width, 8)
    } else if (!brand && seed % 0.2 < 0.08) {
      c.strokeStyle = hex(ink)
      c.lineWidth = 2.5
      c.strokeRect(6, 6, width - 12, 52)
    }
  }
  c.textAlign = 'left'
  c.textBaseline = 'middle'
  c.font = letters ?? brand?.font ?? casual[Math.floor(seed * 97) % casual.length]
  const emblem = emblems[brand?.emblem ?? (!brand && !letters && kind === 0 && seed % 0.1 < 0.04 ? 'fork' : '')]
  const indent = emblem ? 72 : 0
  const room = width - 28 - indent
  const wide = Math.min(room, c.measureText(name).width)
  c.fillStyle = hex(ink)
  c.save()
  c.translate((width - wide - indent) / 2, 0)
  if (emblem) {
    c.save()
    emblem(c)
    c.restore()
    c.fillStyle = hex(ink)
  }
  c.fillText(name, indent, brand?.stripe ? 31 : 34, room)
  c.restore()
}
