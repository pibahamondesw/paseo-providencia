import { frontFace, sideFace } from './mural-faces.js'

const copper = ['#d99a6c', '#b06f47', '#6d3d2a']

function river(b, top, tones, rows = 26) {
  const { w, h, between, pick, oval } = b
  for (let i = 0; i < rows * 9; i++) {
    const y = top + (i / (rows * 9)) * (h - top)
    const long = between(w * 0.05, w * 0.2)
    oval(between(0, w), y, long, long * between(0.12, 0.26), pick(tones), between(-0.12, 0.12))
  }
}

function paperPlane(b, x, y, size, turn) {
  b.at(x, y, { size, turn }, () => {
    b.fill('M0 0 L46 -34 L20 26Z', '#f4f6fa')
    b.fill('M46 -34 L20 26 L14 10Z', '#aab8d6')
    b.fill('M0 0 L46 -34 L10 8Z', '#dfe6f3')
  })
}

function hand(b, x, y, { size = 1, turn = 0, flip = 1, tones: [light, base, dark] }) {
  b.at(x, y, { size, turn, flip }, () => {
    b.fill('M-90 -26 C-50 -34 -20 -40 14 -34 C50 -30 70 -10 66 14 C60 40 10 46 -30 36 L-92 34Z', base)
    for (const [i, long] of [54, 66, 62, 48].entries()) {
      const y = -26 + i * 17
      b.stroke(`M36 ${y} Q${50 + long * 0.5} ${y - 4} ${40 + long} ${y + 10 + i * 2}`, dark, 19)
      b.stroke(`M36 ${y} Q${50 + long * 0.5} ${y - 5} ${40 + long} ${y + 8 + i * 2}`, base, 15)
      b.stroke(`M46 ${y - 4} Q${50 + long * 0.5} ${y - 9} ${30 + long} ${y + 1 + i * 2}`, light, 4)
    }
    b.stroke('M-10 -32 Q20 -62 52 -50', base, 18)
    b.stroke('M-8 -36 Q20 -64 48 -54', light, 4)
  })
}

const cloth = (b, shapes) => shapes.forEach(([path, color]) => b.fill(path, color))

const horizonte = (b) => {
  const { c, w, h, fill, stroke, at, between, pick, oval } = b
  b.wash('#5d4a5c', '#8d6474', '#4b3e4e', '#3a2f3e', '#d0452f', '#e2653c')
  for (let i = 0; i < 90; i++) {
    c.globalAlpha = 0.07
    oval(between(0, w), between(0, 380), between(40, 150), between(20, 60), pick(['#e3a5a0', '#c98792', '#6a5c78', '#40344a']))
  }
  c.globalAlpha = 1
  river(b, 400, ['#c8352b', '#ef6b3f', '#f29a4a', '#8d2445', '#5a1f47', '#f6cf86', '#d8386b', '#e8503a'])
  cloth(b, [
    ['M300 640 C290 470 350 350 440 330 C520 350 560 470 560 640Z', '#25273f'],
    ['M330 340 C390 300 470 320 505 372 C470 420 390 420 330 392Z', '#7a2f5e'],
    ['M340 350 C400 330 450 350 490 380 L440 384Z', '#9c4277'],
  ])
  fill('M322 330 C300 220 350 160 420 168 C470 176 486 210 480 240 L400 330 L380 400Z', '#1c1a26')
  sideFace(b, { x: 356, y: 172, size: 0.66, skin: ['#d99a74', '#9f6248', '#4d2f33'] })
  fill('M328 300 C310 200 360 150 440 172 C462 180 470 200 462 214 C420 196 396 220 392 270 C380 300 356 330 340 350Z', '#1c1a26')
  cloth(b, [
    ['M20 650 C10 470 60 380 150 350 C250 340 330 400 340 640Z', '#3b2c3c'],
    ['M44 640 C44 540 70 490 176 500 C270 480 310 520 322 640Z', '#ee7563'],
    ['M44 640 L70 500 L110 502 L96 640Z M170 640 L176 500 L214 494 L226 640Z M270 640 L262 500 L300 512 L318 640Z', '#f79a83'],
    ['M100 372 L160 440 L172 640 L186 640 L190 430 L260 366 L176 342Z', '#2a2130'],
    ['M80 420 L130 400 L140 480 L78 488Z M216 400 L290 420 L300 486 L220 476Z', '#c86a35'],
  ])
  frontFace(b, { x: 96, y: 168, size: 0.88, turn: 0.06, skin: ['#d39670', '#94583f', '#46282a'], brow: '#1a1216', lips: ['#7c3f3a', '#95524a'] })
  fill('M92 250 C70 170 110 130 190 136 C258 140 280 190 270 240 C256 196 226 178 190 186 C150 176 118 196 116 260 C112 300 96 330 86 330Z', '#1b161e')
  for (let i = 0; i < 26; i++) stroke(`M${96 + i * 6.6} ${196 - 30 * Math.sin(i / 8.4)} q-10 14 -4 28`, '#34283a', 5)
  hand(b, 176, 606, { size: 1.05, flip: -1, turn: 0.2, tones: ['#c98c6a', '#8c5640', '#4a2c2e'] })
  stroke('M236 592 Q300 560 344 566', '#8f7f86', 52)
  at(400, 440, { size: 1.05, turn: 0.1 }, () => {
    fill('M0 0 C-20 60 0 130 50 170 L90 160 C100 90 70 20 30 -20Z', '#9d5b3c')
    for (let i = 0; i < 60; i++) stroke(`M${between(2, 70)} ${between(20, 140)} q6 9 12 0`, '#f0d9bb', 3)
    fill('M-6 6 C-14 -40 20 -76 52 -66 L78 -56 L52 -46 C44 -20 34 0 26 18Z', '#1d2830')
    oval(38, -54, 4, 4, '#e2a23c')
    for (let i = 0; i < 7; i++) {
      fill(`M${36 + i * 8} 158 L${90 + i * 17} ${318 - i * 7} L${106 + i * 16} ${306 - i * 7} L${56 + i * 7} 152Z`, i % 2 ? '#1d5668' : '#2f8593')
      for (let j = 0; j < 7; j++) stroke(`M${46 + i * 9 + j * 6} ${178 + j * 18} l12 -4`, '#0f2a37', 4)
    }
  })
  fill('M10 880 C160 900 360 840 470 730 C440 850 330 960 20 975Z', '#1f2547')
  fill('M10 880 C160 900 360 840 470 730 L440 730 C340 820 160 860 10 850Z', '#33497f')
  cloth(b, [['M200 850 C190 760 220 700 262 700 C300 720 300 800 290 836Z', '#5c3350'], ['M212 800 L250 760 L296 800 L280 844 L214 850Z', '#8d4a55']])
  oval(256, 680, 24, 30, '#2c1c28')
  stroke('M282 690 L322 960', '#5f4a5f', 11)
  for (const [x, y, turn] of [[60, 700, -0.4], [120, 760, -2.6], [60, 800, 0.3], [130, 850, -0.7], [40, 880, 2.8], [110, 700, -1.4], [150, 800, 0.6]]) b.leaf(x, y, 96, 28, turn, pick(['#5b6438', '#74753c', '#3e4a35']))
  for (const [x, turn, tone] of [[380, -0.7, '#e88a6a'], [460, -1.1, '#c5583d'], [520, -0.5, '#a63c37'], [560, -1.5, '#f0a37a'], [430, -0.2, '#d96a45']]) b.leaf(x, 1080, 200, 34, turn, tone)
  for (let y = 24; y < 1000; y += 118) b.window(312, y, 58, 62)
  b.lettering('EƧTOY', 520, 52, 30, '#6f8fa6')
  c.lineWidth = 16
  c.strokeStyle = '#e9e5da'
  c.strokeRect(4, 4, w - 8, h - 8)
}

const travesia = (b) => {
  const { fill, stroke, w, polygon } = b
  b.wash('#2745a8', '#2f55c4', '#5a3f9c', '#5a3f9c')
  polygon([[0, 140], [120, 330], [0, 400]], '#58b1dc')
  cloth(b, [
    ['M0 430 L290 400 L290 480 L0 500Z', '#f2903a'],
    ['M0 490 L290 470 L290 640 L0 660Z', '#e4572e'],
    ['M170 520 L290 440 L290 820 L190 800Z', '#7f8794'],
    ['M0 640 L290 760 L290 1070 L0 1070Z', '#c0242f'],
  ])
  fill('M40 560 C20 420 30 300 110 270 C170 250 190 270 200 300 L150 420 L110 600Z', '#7c1f33')
  fill('M60 520 C44 420 60 330 110 296 L130 310 C90 360 90 460 110 580Z', '#c2413a')
  sideFace(b, { x: 40, y: 366, size: 0.98, turn: -0.72, skin: ['#bfe6f7', '#5fb1de', '#2458a6'], brow: '#173a7a', laughing: true })
  cloth(b, [
    ['M10 700 C20 590 60 540 110 520 L190 560 C200 620 180 700 150 760Z', '#2f5fc0'],
    ['M108 520 L150 700 L190 560Z', '#4fa2dd'],
    ['M10 700 C40 640 80 620 110 640 L130 760 L0 800Z', '#1d3c8c'],
  ])
  stroke('M0 860 Q90 800 150 812', '#4b9bd8', 62)
  hand(b, 176, 830, { size: 0.86, turn: 0.1, tones: ['#c8ecfa', '#68b5e2', '#2559a8'] })
  b.at(166, 792, { size: 1.05 }, () => {
    fill('M0 0 L-60 -54 L-14 -20 L40 -78 L22 -16 L78 -40 L30 12Z', '#f5f7fb')
    fill('M0 0 L-14 -20 L40 -78 L22 -16Z', '#bcc9e2')
  })
  b.at(98, 884, {}, () => {
    b.window(0, 0, 96, 120, '#f5f5f2', ['#5fb4ea', '#dcebf2'])
    fill('M0 0 L-30 18 L-30 142 L0 120Z M96 0 L132 20 L132 146 L96 120Z', '#f5f5f2')
    fill('M-24 28 L-6 16 L-6 112 L-24 128Z M102 16 L126 30 L126 132 L102 114Z', '#3b2f59')
  })
  for (const [x, y, size, turn] of [[180, 66, 1, 0], [120, 176, 1, 0.1], [196, 226, 0.9, 0.5], [40, 610, 0.8, 0.2], [180, 676, 0.7, 0.6]]) paperPlane(b, x, y, size, turn)
  for (const [y, tone] of [[90, '#1c2f86'], [196, '#d8433e'], [232, '#d8433e'], [548, '#c92f35'], [1000, '#8bb7e6']]) stroke(`M40 ${y} q60 -16 110 4 t100 -4`, tone, 6)
  b.lettering('ALME YV', 46, 60, 22, '#7fd0ee')
  fill(`M0 1034 H${w} V1070 H0Z`, '#17171b')
}

const portal = (b) => {
  const { fill, stroke, oval, between, pick, polygon, w } = b
  b.wash('#4b3b98', '#7a3799', '#b53c80', '#c04a7e', '#1e4a7a', '#12305f', '#0f3d70')
  oval(136, 196, 34, 36, '#cfccc9')
  oval(126, 188, 14, 12, '#b7b4b2')
  fill('M0 520 C40 470 80 420 128 336 C170 410 210 460 260 500 L260 580 L0 580Z', '#4c4a86')
  for (let i = 0; i < 150; i++) {
    const y = between(350, 560)
    const reach = (y - 330) * 0.62
    const x = 128 + between(-reach, reach)
    stroke(`M${x} ${y} l${between(-18, 18)} ${between(10, 34)}`, pick(['#e8e6f2', '#d0486c', '#2b2f63', '#8d6cb6', '#e46a86', '#23264f']), between(3, 8))
  }
  polygon([[112, 362], [128, 296], [146, 364], [134, 350], [126, 372]], '#f0782d')
  polygon([[122, 356], [129, 316], [138, 358]], '#ffd05a')
  for (let i = 0; i < 230; i++) {
    const y = between(540, 780)
    const side = i % 2 ? 1 : -1
    oval(130 + side * between(44, 130), y, between(9, 22), between(7, 15), pick(['#2fae4a', '#1b7a3b', '#7ed957', '#0f5230', '#49c552']))
  }
  stroke('M130 520 Q124 560 132 590', '#dff2f6', 12)
  for (const [y, rx] of [[596, 30], [636, 36], [684, 44], [738, 54], [820, 96], [910, 116], [1000, 124]]) {
    oval(130, y, rx, rx * 0.44, '#0f3f74')
    for (let i = 0; i < 8; i++) {
      b.c.strokeStyle = pick(['#2f8fc4', '#66c7dc', '#1d66a6', '#7fdcd8'])
      b.c.lineWidth = 3.4
      b.c.beginPath()
      b.c.ellipse(130, y, rx * (1 - i * 0.11), rx * 0.44 * (1 - i * 0.11), 0, between(0, 3), between(3.6, 6.4))
      b.c.stroke()
    }
  }
  for (const x of [28, 226]) {
    stroke(`M${x} 760 V890`, '#dfe6d6', 5)
    for (let i = 0; i < 16; i++) oval(x + between(-26, 26), between(738, 766), 11, 7, pick(['#b7e8a0', '#5fbf6a', '#e3f5cf']))
  }
  stroke('M130 770 L216 880 L130 990 L44 880Z', '#e6dc3a', 6)
  for (const [r, tone] of [[46, '#3a1530'], [38, '#d8262c'], [24, '#f07a2b'], [11, '#ffd84a']]) polygon([[130, 880 - r], [130 + r * 0.74, 880], [130, 880 + r], [130 - r * 0.74, 880]], tone)
  b.lettering('Paula Garrido', 74, 40, 22, '#f2ecf6', { font: 'italic {}px "Brush Script MT", cursive' })
  fill(`M0 1034 H${w} V1070 H0Z`, '#15151b')
}

const bellflower = (b, x, y, size, turn = 0) =>
  b.at(x, y, { size, turn }, () => {
    b.fill('M-16 0 C-22 60 -20 110 -30 140 L-10 128 L0 146 L10 128 L30 140 C20 110 22 60 16 0Z', '#3b3fa8')
    b.fill('M-6 0 C-8 60 -6 110 0 146 C6 110 8 60 6 0Z', '#7f7fe0')
    b.fill('M-20 0 L0 -22 L20 0 L0 12Z', '#2f63c0')
  })

const migrar = (b) => {
  const { fill, stroke, bloom, fern, leaf, w } = b
  b.wash('#62c9ee', '#7bd6f2', '#5fc4ea')
  fill('M0 700 C30 620 100 590 150 560 L170 430 L290 430 L300 545 C350 580 390 620 400 680 L400 1112 L0 1112Z', '#0e0c14')
  fill('M76 280 C60 150 130 90 220 96 C320 90 380 170 352 300 C380 360 340 400 330 430 L120 430 C80 400 60 350 76 280Z', '#0e0c14')
  frontFace(b, { x: 114, y: 160, size: 1.04, skin: ['#15121c', '#0f0d15', '#0b0910'], brow: '#8f7fd8', iris: '#1c1824', lips: ['#1ba6a2', '#35c6b8'], lid: '#38b8b4' })
  b.within('M112 150 H206 C190 230 214 300 204 340 C198 390 214 410 196 420 L112 420Z', () =>
    frontFace(b, { x: 114, y: 160, size: 1.04, skin: ['#ffc06a', '#f5923a', '#e0642c'], brow: '#c8512a', iris: '#2b2350', lips: ['#3146b4', '#5a62d6'], lid: '#2f9fae' }))
  fill('M210 312 C198 290 200 262 216 254 C234 262 236 292 222 314Z', '#b9a4ea')
  stroke('M150 196 q30 -10 34 18 q-6 26 -28 14', '#8f3b26', 9)
  fill('M196 100 C240 86 290 110 300 150 C260 130 230 150 200 160Z', '#8c3a34')
  bloom(160, 130, 46, { petals: 6, color: '#3d2a86', core: '#f0559a' })
  bloom(196, 148, 30, { petals: 5, color: '#f0559a', core: '#ffd9a0' })
  fill('M206 450 C250 500 236 570 206 640 C176 700 160 760 170 840 L236 830 C226 760 250 690 272 620 C290 560 280 500 262 450Z', '#e8602c')
  fill('M206 450 C240 500 260 540 270 580 C282 540 276 490 262 450Z', '#a4542f')
  for (const [x, y, long, turn] of [[20, 260, 120, -1.1], [130, 40, 110, -0.4], [36, 180, 100, -1.9]]) fern(x, y, long, turn, '#6a78d8')
  stroke('M60 180 Q70 420 66 640 M344 0 V120 M300 0 V60', '#3b62c4', 6)
  for (const [x, y, size] of [[300, 90, 0.95], [356, 20, 0.95], [72, 650, 0.9], [106, 830, 1.1]]) bellflower(b, x, y, size)
  bloom(380, 230, 48, { petals: 5, color: '#8a6ad6', core: '#2b2350' })
  hand(b, 52, 610, { size: 0.76, turn: 0.1, tones: ['#7fa0f2', '#4a52c4', '#26276e'] })
  hand(b, 330, 800, { size: 0.86, flip: -1, turn: 0.16, tones: ['#b6a2f0', '#6a5cc8', '#35317c'] })
  for (const [x, y, r, color] of [[320, 590, 44, '#4a72d8'], [142, 640, 34, '#6f8ae8'], [212, 636, 34, '#ffd27a'], [262, 640, 38, '#b06ad8'], [70, 900, 32, '#f29ac2'], [60, 960, 34, '#f7b4d0'], [170, 890, 36, '#f08a35'], [206, 950, 42, '#ef7a2a'], [160, 1010, 38, '#f29a3c'], [300, 920, 40, '#c79cf0'], [264, 1020, 40, '#d7a6f4'], [340, 960, 34, '#a98be8'], [90, 1040, 36, '#f7a9cc']]) bloom(x, y, r, { color, petals: 6 })
  for (const [x, y, turn] of [[196, 770, -0.8], [196, 770, 0.4], [190, 780, -1.9], [220, 790, 1.4]]) leaf(x, y, 64, 26, turn, '#2fb866')
  for (const [x, y, long, turn] of [[250, 790, 150, 1.3], [300, 720, 110, -0.2], [380, 560, 120, 1.7], [130, 1050, 110, -1.1], [350, 1070, 120, -1.6]]) fern(x, y, long, turn, '#7d6ae0')
  b.lettering('Anis', 52, 44, 40, '#1f2f8a', { font: 'italic 700 {}px "Brush Script MT", cursive' })
  fill(`M0 1066 H${w} V1112 H0Z`, '#0e0c14')
}

function braid(b, x, y, long, tone, shine) {
  for (let i = 0; i < long; i++) {
    const size = 34 - i * (12 / long)
    b.fill(`M${x} ${y + i * 26} q${-size} -6 ${-size} 22 q10 18 ${size + 6} 14Z`, tone)
    b.fill(`M${x} ${y + i * 26 + 10} q${size} -6 ${size} 22 q-10 18 ${-size - 6} 14Z`, tone)
    b.stroke(`M${x - size + 8} ${y + i * 26 + 10} q8 14 ${size - 6} 16 M${x + size - 8} ${y + i * 26 + 22} q-8 14 ${-size + 6} 14`, shine, 3)
  }
}

const dama = (b) => {
  const { c, w, h, fill, stroke, between, pick, oval } = b
  b.wash('#d8d2c4', '#c9c0ae', '#a99c88')
  c.globalAlpha = 0.12
  for (let i = 0; i < 160; i++) oval(between(0, w), between(0, h), between(30, 130), between(10, 50), pick(['#ffffff', '#8b7a64', '#b9ab93']))
  c.globalAlpha = 1
  fill('M330 796 C330 600 350 480 470 440 L540 440 C660 480 690 610 690 796Z', copper[1])
  fill('M560 440 C660 480 690 610 690 796 L600 796 C620 640 600 520 560 440Z', copper[2])
  fill('M352 560 C372 520 410 520 420 600 L416 700 C380 660 350 620 352 560Z', copper[0])
  fill('M280 796 C300 660 350 610 420 640 C480 690 560 690 610 630 C680 610 730 680 750 796Z', '#b3151f')
  for (const [x, bend] of [[330, 30], [400, 16], [480, 0], [560, -10], [640, -24], [700, -30]]) {
    stroke(`M${x + bend} 660 Q${x - 6} 730 ${x - 16} 796`, '#74101a', 12)
    stroke(`M${x + bend + 14} 660 Q${x + 8} 730 ${x + 4} 796`, '#e2433f', 7)
  }
  fill('M376 640 L430 440 L452 436 L426 650Z M604 634 L566 440 L586 446 L632 632Z', '#c81d28')
  fill('M450 340 L446 460 C480 490 530 490 562 460 L556 340Z', copper[1])
  fill('M520 340 L530 478 L562 460 L556 340Z', copper[2])
  const crown = 'M388 250 C376 120 440 60 512 62 C600 66 640 140 622 250 C614 330 570 380 508 384 C440 380 396 330 388 250Z'
  fill(crown, '#2a1712')
  b.within(crown, () => {
    for (let i = 0; i < 90; i++) {
      const x = between(380, 630)
      stroke(`M${x} ${between(50, 120)} Q${x + between(-10, 10)} ${between(210, 270)} 506 360`, pick(['#4b2a1e', '#7a4a30', '#1c0f0c', '#5c3524']), between(1.5, 4))
    }
  })
  oval(392, 262, 13, 28, copper[1])
  oval(620, 262, 13, 28, copper[2])
  braid(b, 506, 352, 12, '#331c15', '#80513a')
  b.bloom(506, 340, 40, { petals: 8, color: '#c81d28', core: '#7a0f18' })
  fill('M488 666 L524 666 L548 736 L506 706 L466 740Z', '#c81d28')
}

const guarida = (b) => {
  const { fill, stroke, leaf, w, between, pick } = b
  const ink = '#15120f'
  b.wash('#2436a8', '#1f2c8c')
  const browns = ['#8a6a4a', '#6d5138', '#a88a63', '#5a6a5c', '#8f9a90']
  for (let i = 0; i < 56; i++) leaf(between(0, w), between(0, 635), between(70, 130), between(16, 26), between(-3, 3), pick(['#2f9e4f', '#f0b429', '#3fb6a8', '#e0592f', '#e8d24a']), ink)
  const mask = (x, y, size, flip, tone) =>
    b.at(x, y, { size, flip }, () => {
      const outline = 'M0 0 C50 -34 130 -30 164 20 L176 96 L214 160 L178 182 L186 214 L168 236 L170 276 L96 300 L20 262 C-20 180 -24 70 0 0Z'
      fill(outline, tone)
      b.within(outline, () => {
        fill('M0 200 Q80 170 180 260 L90 310 L-20 280Z', '#00000033')
        fill('M20 10 Q90 -10 160 40 L150 70 Q80 30 10 60Z', '#ffffff2e')
        fill('M-20 100 Q40 120 40 300 L-30 300Z', pick(browns))
      })
      stroke(outline, ink, 13)
      fill('M76 74 Q118 46 158 78 Q120 104 76 74Z', '#f3ead2')
      stroke('M70 74 Q118 42 162 78 Q120 108 70 74 M60 52 Q112 22 162 48', ink, 9)
      b.oval(124, 77, 13, 14, ink)
      stroke('M176 96 Q150 130 178 182 M178 210 L124 206 M50 0 Q30 110 60 290 M96 -20 Q100 20 96 50', ink, 9)
    })
  for (const [x, y, size, flip, tone] of [[90, 60, 1.05, 1, browns[0]], [520, 20, 0.95, -1, browns[2]], [560, 90, 1.15, 1, browns[1]], [1130, 50, 1.1, -1, browns[0]], [300, 330, 0.95, 1, browns[3]], [930, 330, 0.95, -1, browns[2]], [20, 380, 0.8, 1, browns[1]]]) mask(x, y, size, flip, tone)
  for (const path of ['M0 600 C200 520 260 620 460 540 S760 610 900 520 S1100 560 1200 500', 'M480 635 C500 480 440 380 500 240 S470 60 540 0', 'M860 635 C840 470 900 380 860 250 S900 90 840 0']) {
    stroke(path, ink, 46)
    stroke(path, '#7a5836', 26)
    stroke(path, '#b48a58', 6)
  }
  fill('M540 300 q60 -50 120 0 q20 40 -60 60 q-60 -10 -60 -60Z', '#f2b526')
  stroke('M540 300 q60 -50 120 0 q20 40 -60 60 q-60 -10 -60 -60Z M660 300 l54 10 l-52 22', ink, 10)
  for (let i = 0; i < 26; i++) {
    const [x, y, turn] = [between(20, w), between(10, 620), between(-3, 3)]
    leaf(x, y, 92, 24, turn, ink)
    leaf(x + Math.cos(turn) * 8, y + Math.sin(turn) * 8, 74, 16, turn, pick(['#38b25a', '#f2c230', '#46c0b0', '#e8653a']), ink)
  }
}

function sisterland(b, { sky, hair, skin, dress, flowers, leaves, motto, ink }) {
  const { w, h, fill, bloom, leaf, fern, between, pick, stroke } = b
  b.wash(...sky)
  for (let i = 0; i < 9; i++) b.oval(between(0, w), between(0, h), between(60, 150), between(50, 130), pick(flowers) + '55')
  for (let i = 0; i < 22; i++) leaf(pick([between(-10, w * 0.25), between(w * 0.75, w + 10)]), between(0, h), between(90, 190), between(22, 44), between(-3, 3), pick(leaves))
  const size = w / 720
  b.at(w / 2, h * 0.5, { size }, () => {
    fill('M-150 -160 C-250 -60 -240 120 -300 260 C-220 300 -120 250 -110 170 L20 40Z M60 -170 C190 -140 200 20 250 150 C290 250 210 310 130 270 L60 110Z', hair[0])
    for (let i = 0; i < 9; i++) stroke(`M${-150 + i * 8} ${-120 + i * 12} C${-230 + i * 10} 0 ${-200 + i * 12} 130 ${-262 + i * 18} 262`, hair[1], 5)
    sideFace(b, { x: -190, y: -170, size: 1.16, skin: skin[0], closed: true, lips: '#a8324a' })
    sideFace(b, { x: 230, y: -110, size: 1.16, flip: -1, skin: skin[1], lips: '#8f2a40' })
    fill('M-190 -40 C-200 -200 -90 -250 0 -190 C-40 -170 -90 -160 -100 -90 C-130 -60 -150 0 -190 -40Z', hair[0])
    fill('M230 20 C250 -140 150 -200 60 -140 C110 -120 140 -100 148 -30 C170 0 200 60 230 20Z', hair[1])
    fill('M-340 640 C-340 330 -280 210 -200 140 C-160 190 -110 190 -70 150 C-20 230 40 230 90 170 C150 220 210 210 236 170 C300 240 340 380 340 640Z', dress[0])
    fill('M-310 640 C-270 420 -240 290 -196 170 C-150 210 -110 210 -80 184 L-60 640Z', dress[1])
    for (let i = 0; i < 30; i++) bloom(between(-290, 290), between(320, 600), 22, { color: pick(dress), petals: 5 })
  })
  for (let i = 0; i < 17; i++) {
    const angle = (i / 17) * Math.PI * 2
    bloom(w / 2 + Math.cos(angle) * w * 0.42, h * 0.52 + Math.sin(angle) * h * 0.4, between(38, 74) * size, { petals: pick([5, 6, 8]), color: pick(flowers) })
  }
  for (const turn of [-0.5, -2.6]) fern(w / 2, h * 0.2, w * 0.4, turn, pick(leaves))
  b.lettering(motto, w / 2, h * 0.955, w * 0.075, ink, { font: '900 {}px "Avenir Next", Futura, Arial', wide: w * 0.9 })
}

const sisterlandRed = (b) =>
  sisterland(b, { sky: ['#e2413c', '#c22334', '#8f1530'], hair: ['#2b0d1c', '#5c1730'], skin: [['#ffc79a', '#ee8f62', '#a8433a'], ['#c98058', '#99513a', '#5a2530']], dress: ['#f7a48f', '#8f1232', '#f2643f'], flowers: ['#ff8f73', '#f9c3b0', '#d91e48', '#f6b13d'], leaves: ['#7c1030', '#b81f3f', '#f0605a'], motto: 'HERMANAS', ink: '#fff0e2' })

const sisterlandGreen = (b) =>
  sisterland(b, { sky: ['#0f7a5f', '#17966f', '#0a5147'], hair: ['#10241f', '#1f4a3c'], skin: [['#e7b487', '#b97a50', '#6a4032'], ['#ffd6b0', '#e5a57a', '#a5634c']], dress: ['#bfe3c2', '#0b6a55', '#f3e8c8'], flowers: ['#f3efe0', '#a7e0b4', '#f4d35e', '#59c190'], leaves: ['#0b5a45', '#2fae72', '#7fd08a'], motto: 'JUNTAS CRECEMOS', ink: '#f6f3df' })

const sisterlandPink = (b) =>
  sisterland(b, { sky: ['#f58fb8', '#ee6aa2', '#d9508f'], hair: ['#4a1c3c', '#7d2f5c'], skin: [['#ffd9bd', '#f0ab88', '#b5665c'], ['#b9724f', '#85482f', '#4c2526']], dress: ['#ffe3ea', '#c22a74', '#f7b733'], flowers: ['#ffd0de', '#ffffff', '#f7a43f', '#c12a78', '#7fd0c4'], leaves: ['#b01f68', '#2f8f86', '#f9b4c9'], motto: 'SIN LÍMITES', ink: '#fff5f7' })

function lily(b, x, y, r, tones, turn) {
  for (let i = 0; i < 6; i++)
    b.at(x, y, { turn: turn + (i / 6) * Math.PI * 2 }, () => {
      const petal = `M0 0 C${r * 0.25} ${-r * 0.34} ${r * 0.7} ${-r * 0.3} ${r} 0 C${r * 0.7} ${r * 0.3} ${r * 0.25} ${r * 0.34} 0 0`
      b.fill(petal, b.shade(0, 0, r, 0, tones))
      b.stroke(`M0 0 L${r * 0.9} 0`, '#ffffff44', r * 0.03)
      for (let j = 0; j < 9; j++) b.oval(b.between(r * 0.2, r * 0.6), b.between(-r * 0.1, r * 0.1), r * 0.012, r * 0.009, '#00000088')
    })
  for (let i = 0; i < 6; i++) {
    const a = turn + 0.3 + i
    b.stroke(`M${x} ${y} L${x + Math.cos(a) * r * 0.42} ${y + Math.sin(a) * r * 0.42}`, '#e6e0c0', r * 0.02)
    b.oval(x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42, r * 0.05, r * 0.025, '#3c2418', a)
  }
}

const flores = (b) => {
  const { w, h, leaf, bloom, between, pick, c } = b
  b.wash('#8ea3b4', '#73899b')
  for (let i = 0; i < 80; i++) leaf(between(0, w), between(-20, h + 20), between(90, 190), between(18, 40), between(-3, 3), pick(['#5b6e7e', '#a9bac6', '#34475a', '#1f4d86', '#b32a32', '#7f8f9b']))
  for (const [x, r, tones] of [[110, 190, ['#0d2348', '#1d4f8f', '#6fa3d2']], [360, 120, ['#143a6e', '#3a78b8', '#a7cbe8']], [820, 120, ['#5d1218', '#b8242e', '#e8685a']], [1180, 130, ['#30404e', '#8b9ba8', '#e8edf0']], [1500, 130, ['#6b1218', '#c42d34', '#f08a78']], [1880, 190, ['#a56a10', '#f0b92c', '#fff0b0']]]) lily(b, x, h * 0.52, r, tones, between(0, 6))
  for (const [x, r] of [[560, 118], [1000, 92], [1660, 84]])
    for (let ring = 5; ring > 0; ring--) bloom(x, h * 0.46, r * (ring / 5), { petals: 4 + ring, slim: 0.5, color: ring % 2 ? '#d9dcd6' : '#b9bfbd', tip: '#ffffffaa', core: '#d8c98a' })
  c.strokeStyle = '#f6f7f7'
  c.lineWidth = 10
  for (const [x, wide] of [[430, 420], [980, 330], [1420, 300]]) c.strokeRect(x, 34, wide, h - 70)
}

const kalimera = (b) => {
  const { fill, stroke, oval, w, h, between, pick, c } = b
  b.wash('#0d6d8c', '#0a5a7a', '#0a4766')
  for (let i = 0; i < 30; i++) stroke(`M${between(0, w)} ${between(0, h)} q40 -30 90 0`, pick(['#1387a3', '#0a3f5c']), between(8, 22))
  fill('M430 330 L720 250 L1060 350 L900 430 L560 440Z', '#b5202c')
  fill('M560 440 L900 430 L1060 350 L1060 372 L900 456 L560 466Z', '#5d1020')
  b.at(600, 80, { size: 1.05 }, () => {
    const skull = 'M10 110 C0 40 60 0 130 2 C210 4 250 60 240 130 C236 170 210 184 196 196 L190 244 C150 262 90 262 60 244 L52 200 C24 180 14 150 10 110Z'
    fill(skull, b.shade(0, 0, 230, 230, ['#ffe39a', '#e0a02c', '#7c4a14']))
    oval(76, 138, 31, 28, '#3a1f10', 0.1)
    oval(156, 142, 31, 28, '#3a1f10', -0.1)
    fill('M112 160 L98 196 L132 196Z', '#3a1f10')
    for (let i = 0; i < 9; i++) fill(`M${62 + i * 14} 212 h11 v${26 - Math.abs(i - 4)} h-11Z`, '#fff0c2')
    stroke('M60 210 H190 M196 196 Q206 160 226 150 M40 60 Q80 20 130 22', '#8a5718', 5)
  })
  b.at(130, 170, {}, () => {
    fill('M20 0 H110 V40 C160 70 160 110 160 150 V320 H-30 V150 C-30 110 -20 60 20 40Z', '#4fb2d266')
    stroke('M20 0 H110 V40 C160 70 160 110 160 150 V320 H-30 V150 C-30 110 -20 60 20 40Z', '#bdeaf4', 6)
    for (const [path, wide] of [['M60 300 C-20 260 0 180 60 190 S130 120 70 90 S90 -20 170 -60', 34], ['M90 300 C150 250 120 200 70 230 S0 160 20 120', 28], ['M20 300 C30 270 100 280 140 230', 24]]) {
      stroke(path, '#1e2f8c', wide)
      stroke(path, '#4e57c8', wide * 0.5)
    }
    for (let i = 0; i < 9; i++) oval(between(0, 130), between(120, 290), 7, 7, '#f39a4a')
  })
  for (const x of [250, 860, 1030]) b.window(x, 40, 86, 120, '#0b3d55', ['#dbe9ee', '#53707d'])
  b.at(1160, 60, {}, () => {
    fill('M0 0 H110 L92 130 C84 160 26 160 18 130Z', '#9fe0ee88')
    fill('M12 60 H98 L90 130 C80 154 30 154 20 130Z', '#4fb8d8aa')
    stroke('M0 0 H110 L92 130 C84 160 26 160 18 130Z M55 152 V220 M14 226 H98', '#d8f6fb', 6)
  })
  b.at(960, 330, { turn: -0.6 }, () => {
    fill('M0 0 C40 -50 150 -50 210 0 C150 26 50 30 0 0Z', '#6b62c0')
    stroke('M-70 10 L200 0', '#e6e2f5', 5)
  })
  for (const x of [230, 640]) {
    fill(`M${x} 380 h330 v190 h-330Z`, '#10181c')
    fill(`M${x + 12} 396 h306 v150 h-306Z`, '#e9c98a')
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 17; i++) {
        c.fillStyle = pick(['#c8433a', '#2f6f9f', '#f2ead8', '#3d7a4a', '#e2a03a', '#5b3b72', '#22262c'])
        c.fillRect(x + 18 + i * 17.4, 402 + row * 48, 14, 40)
      }
    b.lettering('KALIMERA', x + 165, 374, 22, '#e9c766', { font: '600 {}px Georgia, serif' })
  }
  fill('M1096 570 V420 C1096 360 1176 360 1176 420 V570Z', '#b01c4c')
  fill('M1016 400 h62 v90 h-62Z', '#e8b63c')
  b.lettering('K', 1047, 462, 54, '#1b1b1b', { font: '700 {}px Georgia, serif' })
  b.lettering('FAYA', 990, 70, 30, '#ef5b8a')
}

function doorSpace(b, tone) {
  b.fill(`M${b.w / 2 - 76} ${b.h} v-250 h152 v250Z`, tone)
}

const kabe = (b) => {
  const { w, h, fill, stroke, oval, leaf, between, pick } = b
  b.wash('#f1c9a5', '#eaa886', '#d97a63')
  oval(w * 0.27, 210, 170, 170, '#f7e3bf')
  for (let i = 0; i < 26; i++) leaf(pick([between(0, 130), between(w - 170, w)]), between(60, h), between(80, 150), between(20, 36), between(-2.6, -0.5), pick(['#2f6f5b', '#4a9a6f', '#173f3d', '#8fbf6a']))
  sideFace(b, { x: 130, y: 110, size: 1.2, skin: copper, closed: true })
  fill('M30 580 C40 470 90 410 140 400 C180 440 220 440 250 406 C300 430 330 500 336 580Z', '#fbf1df')
  stroke('M140 400 C180 440 220 440 250 406', '#c9573f', 14)
  fill('M126 260 C100 120 170 60 250 84 C300 96 316 130 306 150 C260 130 230 160 226 220 C214 290 190 350 130 400 C90 360 130 320 126 260Z', '#2b1a20')
  for (let i = 0; i < 9; i++) stroke(`M${150 + i * 14} ${130 - i * 3} C${120 + i * 9} 200 ${150 + i * 8} 280 ${124 + i * 7} 380`, '#5b3440', 4)
  b.at(w * 0.77, 330, { size: 1.2 }, () => {
    fill('M-80 -40 H80 C76 40 44 70 0 70 C-44 70 -76 40 -80 -40Z', '#fbf6ea')
    oval(0, -40, 80, 18, '#e8dfcd')
    oval(0, -40, 68, 13, '#5a3320')
    stroke('M78 -20 C120 -26 118 30 62 32', '#fbf6ea', 13)
    for (const x of [-34, 0, 34]) stroke(`M${x} -66 q-22 -30 0 -56 t0 -56`, '#fff7e8', 9)
    fill('M-20 0 q20 -26 40 0 q-20 26 -40 0Z M-2 -12 v24', '#a8563a')
  })
  doorSpace(b, '#173f3d')
  b.lettering('KABE CAFÉ', w * 0.77, 62, 54, '#173f3d', { font: '900 {}px "Avenir Next", Futura, Arial' })
}

const kantu = (b) => {
  const { w, h, fill, stroke, oval, polygon, bloom, leaf, between, pick } = b
  b.wash('#1f1b4b', '#5b2a86', '#d64b7a', '#f59a4a')
  oval(w * 0.5, 230, 150, 150, '#ffd25a')
  for (const [x, y, reach] of [[120, 160, 230], [420, 220, 190], [700, 170, 240], [940, 210, 200]]) {
    polygon([[x - reach, h], [x, y], [x + reach, h]], '#2b2360')
    polygon([[x - 50, y + 62], [x, y], [x + 46, y + 56], [x + 10, y + 40], [x - 14, y + 70]], '#f7ecf7')
  }
  for (let row = 0; row < 3; row++)
    for (let x = 0; x < w; x += 50) polygon([[x, 520 + row * 22], [x + 25, 500 + row * 22], [x + 50, 520 + row * 22], [x + 25, 540 + row * 22]], ['#e23c4e', '#35b6a6', '#f8c43a'][(row + x / 50) % 3])
  sideFace(b, { x: 170, y: 190, size: 1.05, skin: copper })
  fill('M60 580 C80 490 130 450 180 440 C210 470 250 470 276 442 C330 460 370 510 380 580Z', '#d8323f')
  for (const [y, tone] of [[486, '#ffe07a'], [510, '#35b6a6'], [536, '#ffe07a']]) stroke(`M${100 - (y - 486) * 0.5} ${y + 20} Q220 ${y - 16} ${346 + (y - 486) * 0.4} ${y + 20}`, tone, 9)
  fill('M176 330 C150 210 200 160 280 176 L330 200 C280 200 262 240 252 300 C240 370 220 430 168 470Z', '#17111c')
  fill('M140 196 C160 110 290 100 338 176 L352 202 C290 176 200 180 140 220Z', '#d8323f')
  for (let i = 0; i < 7; i++) polygon([[166 + i * 25, 178 - i * 3], [178 + i * 25, 160 - i * 3], [190 + i * 25, 176 - i * 3]], '#ffe07a')
  braid(b, 178, 420, 5, '#17111c', '#4c3a5c')
  for (const [x, y, size] of [[760, 330, 1.2], [860, 400, 1], [680, 410, 0.9]])
    b.at(x, y, { size }, () => {
      for (let i = 0; i < 5; i++) fill('M0 0 C-26 30 -30 70 -14 96 L0 84 L14 96 C30 70 26 30 0 0Z', i % 2 ? '#e2264d' : '#f5486b')
      stroke('M0 0 Q-10 -50 20 -90', '#1f6b4a', 7)
      stroke('M-5 86 V112 M5 86 V112', '#ffd95a', 4)
    })
  for (let i = 0; i < 12; i++) leaf(between(640, 960), between(250, 440), 70, 18, between(-3, 0), pick(['#1f8a5b', '#4fc07a']))
  bloom(890, 260, 40, { color: '#ff9f43', petals: 8 })
  doorSpace(b, '#231a4e')
  b.lettering('KANTU', w * 0.82, 110, 84, '#fff1c9', { font: '900 {}px Impact, Arial' })
}

const italiaNeighbour = (b) => {
  const { fill, stroke, oval, bloom, w, h, between } = b
  b.wash('#d8493c', '#c93f38')
  fill(`M${w * 0.6} 0 H${w} V${h} H${w * 0.6}Z`, '#eda32c')
  fill(`M0 ${h * 0.68} H${w * 0.44} V${h} H0Z`, '#2c7f7c')
  fill('M500 580 C500 420 560 350 660 340 C770 350 830 430 838 580Z', '#4a5b52')
  for (const x of [540, 600, 700, 770]) stroke(`M${x} 580 Q${x + 10} 470 ${x + 40} 400`, '#26332d', 12)
  frontFace(b, { x: 588, y: 100, size: 0.92, skin: ['#e0b08c', '#b97f5e', '#7c4d3c'], brow: '#b9b2a6' })
  fill('M566 250 C540 130 590 60 680 60 C780 60 816 140 794 260 C800 320 780 350 770 360 C776 280 770 200 740 150 C700 120 650 130 616 160 C596 210 594 280 596 350 C576 330 566 290 566 250Z', '#d9d5cb')
  fill('M606 262 C616 340 640 380 682 392 C728 380 752 340 758 262 C738 300 716 296 682 290 C650 296 624 300 606 262Z', '#ebe7dc')
  for (let i = 0; i < 34; i++) stroke(`M${between(612, 752)} ${between(290, 330)} q${between(-8, 8)} 26 ${between(-4, 4)} 48`, '#a9a396', 2.5)
  for (const x of [644, 718]) {
    b.c.strokeStyle = '#2a211c'
    b.c.lineWidth = 7
    b.c.strokeRect(x - 28, 182, 56, 42)
  }
  stroke('M672 198 h18', '#2a211c', 7)
  for (const [x, y, r] of [[60, 440, 54], [150, 500, 62], [70, 550, 50], [230, 440, 46], [210, 550, 52], [120, 380, 36]]) bloom(x, y, r, { petals: 11, slim: 0.2, color: '#f6f0dc', core: '#e8a92e' })
  b.window(120, 90, 190, 190, '#7a2320', ['#30383c', '#12181b'])
  doorSpace(b, '#2c7f7c')
  oval(40, 60, 14, 14, '#f6f0dc')
  b.lettering('GIOVA', 780, 50, 30, '#2a211c')
}

const italiaStatue = (b) => {
  const { fill, stroke, w, h, between, pick, c } = b
  b.wash('#dfe9e6', '#54b4bd', '#1f8f9d')
  fill(`M0 ${h * 0.62} L${w} ${h * 0.44} V${h} H0Z`, '#1b8593')
  sideFace(b, { x: 420, y: 130, size: 1.35, flip: -1, skin: ['#fbf4ea', '#ded2c4', '#a08f82'], lips: '#c9b5a6', brow: '#b3a396', iris: '#cbbfb3' })
  fill('M416 300 C450 140 360 70 260 92 C200 104 176 150 190 176 C240 150 290 170 304 230 C320 300 350 360 410 390 C430 360 410 330 416 300Z', '#4a3a34')
  for (let i = 0; i < 18; i++) stroke(`M${between(210, 300)} ${between(100, 150)} Q${between(330, 400)} ${between(120, 220)} ${between(380, 410)} ${between(280, 370)}`, pick(['#6b554b', '#8d7668', '#31251f']), 4)
  fill('M196 196 C260 150 340 160 414 250 L424 300 C340 220 260 200 190 226Z', '#e9dfd0')
  stroke('M200 206 C270 170 340 186 416 270', '#b7a897', 6)
  fill('M210 580 C220 480 290 450 330 440 L410 440 C480 470 500 520 500 580Z', '#cfc2b2')
  stroke('M250 560 q30 -60 80 -30 t90 -20', '#93836f', 8)
  c.globalAlpha = 0.5
  for (let i = 0; i < 7; i++) b.oval(between(600, w), between(60, 300), between(40, 90), between(10, 24), '#ffffff')
  c.globalAlpha = 1
  b.window(690, 150, 130, 170, '#23303a', ['#4a6470', '#1a252c'])
  doorSpace(b, '#17606c')
}

const condellShapes = (b) => {
  const { w, h, fill, oval, stroke } = b
  b.wash('#f2f0ea', '#ebe8e0')
  const ink = '#17181a'
  cloth(b, [
    [`M0 0 H${w} V70 H0Z`, ink],
    ['M0 120 L180 70 L330 260 L120 330Z', ink],
    ['M560 70 C700 90 760 200 700 330 L590 300 C650 220 620 130 540 110Z', ink],
    ['M720 580 C720 440 800 400 900 420 V580Z', ink],
    ['M0 580 V430 C90 430 150 490 150 580Z', ink],
    ['M330 250 C420 90 560 160 600 60 L640 70 C620 230 480 220 380 330Z', '#ffffff'],
  ])
  fill('M200 0 A90 90 0 0 0 380 0Z', '#f2f0ea')
  oval(470, 40, 26, 26, '#f2f0ea')
  oval(800, 250, 70, 70, '#f2f0ea')
  fill('M800 180 A70 70 0 0 1 800 320Z', ink)
  oval(210, 440, 60, 60, ink)
  fill('M150 440 A60 60 0 0 1 270 440Z', '#f2f0ea')
  stroke('M20 150 L300 120 M640 420 Q700 350 860 360', '#f2f0ea', 14)
  b.window(640, 380, 130, 140, '#c9b48a', ['#3a4448', '#14191b'])
  doorSpace(b, ink)
}

const condellBike = (b) => {
  const { w, h, fill, stroke, oval, polygon, c, between, pick } = b
  b.wash('#2fc3cf', '#1f9fc0')
  cloth(b, [
    ['M0 0 L300 0 L120 580 L0 580Z', '#d61f8c'],
    ['M120 0 L300 0 L200 330Z', '#ff5fb0'],
    ['M0 300 L170 420 L120 580 L0 580Z', '#7a1f9a'],
    [`M620 0 H${w} V240Z`, '#f7c52f'],
    [`M700 580 L${w} 300 V580Z`, '#ff7a3d'],
  ])
  for (let i = 0; i < 26; i++) polygon([[between(0, w), between(0, h)], [between(0, w), between(0, h)], [between(0, w), between(0, h)]], pick(['#ffffff', '#1c2b7a', '#ff4f9a']) + '18')
  b.at(150, 120, { size: 1.1 }, () => frontFace(b, { x: 0, y: 0, size: 1, skin: ['#8ff0ef', '#38b9d6', '#25538f'], brow: '#17306b', iris: '#f04f9c', lips: ['#d61f8c', '#ff6fb5'] }))
  fill('M80 580 C90 490 150 440 214 420 Q260 470 318 420 C370 440 410 490 420 580Z', '#ff4f9a')
  fill('M214 420 Q260 470 318 420 L330 440 Q260 500 200 440Z', '#f7c52f')
  fill('M140 250 C110 110 180 60 262 66 C350 70 380 140 356 260 C340 170 310 140 256 146 C200 140 170 180 140 250Z', '#1c2b7a')
  fill('M150 150 C190 60 330 60 356 150 L380 166 H140Z', '#f7c52f')
  c.strokeStyle = '#14182c'
  c.lineWidth = 12
  for (const x of [650, 830]) {
    c.beginPath()
    c.arc(x, 440, 78, 0, 7)
    c.stroke()
    for (let i = 0; i < 8; i++) stroke(`M${x} 440 L${x + Math.cos(i * 0.785) * 74} ${440 + Math.sin(i * 0.785) * 74}`, '#e9f6f8', 2)
  }
  stroke('M650 440 L700 330 L800 330 L742 440 L650 440 M742 440 L690 306 M830 440 L790 300 L824 286', '#f5f7fa', 13)
  stroke('M664 304 H716 M776 296 Q820 270 842 300', '#5b2a1d', 14)
  oval(742, 440, 15, 15, '#14182c')
  doorSpace(b, '#1c2b7a')
}

const dardignac = (b) => {
  const { fill, stroke, w, h, between, pick, oval, c } = b
  b.wash('#e8d9c0', '#d9a56f', '#b05c3a', '#5b2d33')
  for (let i = 0; i < 40; i++) {
    c.globalAlpha = 0.16
    oval(between(0, w), between(0, h), between(60, 190), between(20, 80), pick(['#ffffff', '#f2b35a', '#7c2f35', '#3f6f78']), between(-0.5, 0.5))
  }
  c.globalAlpha = 1
  frontFace(b, { x: 190, y: 190, size: 2, turn: 0.05, skin: ['#f0bd93', '#c98a62', '#7d4a3b'], iris: '#4b3020' })
  cloth(b, [
    ['M60 1095 C70 820 180 720 290 660 Q396 760 500 660 C620 720 720 830 730 1095Z', '#2f5a66'],
    ['M500 660 C620 740 720 830 730 1095 L560 1095 C590 920 560 790 500 660Z', '#1b3640'],
    ['M150 1095 C170 900 220 790 290 660 L330 1095Z', '#4d8590'],
    ['M284 640 Q396 750 506 640 L540 700 L396 850 L250 706Z', '#e9ddc8'],
  ])
  const fringe = 'M176 440 C130 220 240 120 390 120 C560 124 640 240 586 470 C590 340 540 270 470 250 C390 300 270 270 226 330 C206 380 200 420 176 440Z'
  fill(fringe, '#2a1a18')
  b.within(fringe, () => {
    for (let i = 0; i < 80; i++) {
      const x = between(150, 600)
      stroke(`M${390 + (x - 390) * 0.3} 118 Q${x} ${between(150, 220)} ${x + (x - 390) * 0.2} ${between(280, 460)}`, pick(['#4d302a', '#6d463a', '#1a0f0e']), between(2, 5))
    }
  })
  for (const [x, y, turn] of [[90, 960, -0.8], [130, 1020, -0.3], [640, 980, -2.3], [700, 900, -1.9], [600, 1050, -2.7]]) b.leaf(x, y, 190, 44, turn, pick(['#d98a3d', '#a83b35', '#5f8a6b']))
  for (const [x, y, r, color] of [[110, 880, 70, '#e8653f'], [660, 860, 78, '#f2b53d'], [200, 1010, 60, '#f3e2c6'], [560, 1000, 64, '#c93a45']]) b.bloom(x, y, r, { color, petals: 9 })
}

function wildstyle(b, text, x, y, size, turn, [body, tip, edge, glow]) {
  const { c } = b
  b.at(x, y, { turn }, () => {
    c.scale(1, 1.42)
    c.font = `900 ${size}px Impact, "Arial Black", Arial`
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.lineJoin = 'round'
    const advance = size * 0.53
    ;[...text].forEach((letter, i) => {
      b.at((i - (text.length - 1) / 2) * advance, i % 2 ? size * 0.05 : -size * 0.05, { turn: i % 2 ? 0.1 : -0.1 }, () => {
        for (const [tone, wide, shift] of [[glow, size * 0.22, 0], [edge, size * 0.14, size * 0.05], [edge, size * 0.11, 0]]) {
          c.strokeStyle = tone
          c.lineWidth = wide
          c.strokeText(letter, shift, shift)
        }
        c.fillStyle = b.shade(0, -size / 2, 0, size / 2, [tip, body])
        c.fillText(letter, 0, 0)
        b.stroke(`M${-size * 0.14} ${-size * 0.3} l${size * 0.08} 0`, '#ffffffcc', size * 0.03)
      })
    })
    b.fill(`M${text.length * advance * 0.5} 0 l${size * 0.5} ${-size * 0.34} l${-size * 0.1} ${size * 0.26} l${size * 0.3} 0 l${-size * 0.66} ${size * 0.3}Z`, tip)
    c.textBaseline = 'alphabetic'
  })
}

const pioNono = (b) => {
  const { w, h, oval, between, pick, stroke, fill } = b
  b.wash('#2b2f6d', '#5a3a8f', '#c94f7c')
  for (let i = 0; i < 90; i++) oval(between(0, w), between(0, h), between(10, 90), between(10, 70), pick(['#3fb6c8', '#f2c12e', '#e4573d', '#7a4fc0', '#1d2450']) + '66')
  fill(`M0 ${h} V390 L120 330 H260 V280 H380 V360 H620 V300 H760 V380 H1050 V310 H1200 V370 H1500 V290 H1640 V350 H1900 V310 H${w} V${h}Z`, '#1a1c3fcc')
  wildstyle(b, 'SAILE', 280, 250, 180, -0.03, ['#e23d2f', '#ffd23f', '#14122a', '#ffffff'])
  wildstyle(b, 'GRIN', 790, 255, 190, 0.03, ['#1d9a6c', '#c8f05a', '#10221f', '#f7f3e0'])
  wildstyle(b, 'FISEK', 1250, 250, 180, -0.02, ['#2c5be0', '#7fe9f2', '#0f1333', '#ffffff'])
  wildstyle(b, 'JAKER', 1760, 250, 180, 0.03, ['#c22a92', '#ffb347', '#1d0f2c', '#fdf2ff'])
  for (let i = 0; i < 40; i++) stroke(`M${between(0, w)} ${between(280, 380)} v${between(30, 110)}`, pick(['#ffffff', '#ffd23f', '#e23d2f', '#2c5be0']) + '99', between(2, 6))
  for (let i = 0; i < 16; i++) oval(between(0, w), between(20, 460), 7, 7, '#ffffff')
}

const chascona = (b) => {
  const { w, h, fill, stroke, oval, between, pick, polygon } = b
  b.wash('#143a6b', '#1f6f9f', '#4fb3b8', '#f0b45a')
  for (let i = 0; i < 40; i++) oval(between(0, w), between(0, 220), 3, 3, '#fff6d8')
  oval(1130, 130, 74, 74, '#fbe9b4')
  fill('M0 400 C160 300 260 250 420 320 C560 220 760 300 900 360 C1040 300 1200 320 1340 390 V580 H0Z', '#1f5a4a')
  for (const [x, wide, high, tone] of [[870, 120, 150, '#e2583e'], [980, 110, 200, '#2f6fb8'], [1080, 130, 140, '#f0c04a'], [1200, 120, 180, '#c9486a']]) {
    fill(`M${x} 580 v${-high} h${wide} v${high}Z`, tone)
    for (let i = 0; i < 2; i++) b.window(x + 16 + i * (wide / 2 - 6), 600 - high, wide / 2 - 26, 46, '#f4ead6', ['#ffd98a', '#7a5320'])
    polygon([[x - 8, 580 - high], [x + wide / 2, 540 - high], [x + wide + 8, 580 - high]], '#7a3b2b')
  }
  for (let row = 0; row < 5; row++) stroke(`M0 ${470 + row * 24} q40 -24 80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0`, pick(['#7fd6de', '#2f93b8', '#d8f3f2']), 9)
  frontFace(b, { x: 270, y: 130, size: 1.02, turn: -0.05, skin: ['#efc09a', '#c78d69', '#83523f'], brow: '#3a2c28', iris: '#3a2a20' })
  fill('M150 580 C160 450 230 410 310 396 L420 396 C510 420 560 470 566 580Z', '#3a2a2a')
  fill('M300 392 L362 470 L428 392 L460 420 L364 540 L270 420Z', '#e8dcc4')
  fill('M232 206 C220 130 300 90 380 96 C470 100 520 150 500 196 C430 160 320 160 232 206Z', '#26364a')
  fill('M224 210 C300 158 430 156 512 196 L500 214 C430 180 320 182 236 224Z', '#17222f')
  b.at(700, 300, { turn: -0.24 }, () => {
    fill('M-40 0 C-44 -60 40 -60 36 0 C70 20 66 110 0 112 C-66 110 -74 20 -40 0Z', '#b86a30')
    oval(0, 34, 19, 19, '#2a1710')
    stroke('M0 40 V-170', '#4a2a1a', 15)
    stroke('M-6 80 V-160 M6 80 V-160', '#f2e2c2', 2)
  })
  for (let i = 0; i < 9; i++) b.leaf(between(20, 130), between(330, 560), 100, 24, between(-2.6, -0.5), pick(['#2f9a5f', '#8cc65a']))
  doorSpace(b, '#17222f')
}

function mosaic(b, size = 13) {
  const { c, w, h, between } = b
  c.strokeStyle = '#efe9dc88'
  c.lineWidth = 1.6
  for (let y = 0; y < h; y += size)
    for (let x = 0; x < w; x += size) {
      c.fillStyle = between(0, 1) < 0.5 ? '#ffffff16' : '#00000018'
      const [u, v] = [x + between(-3, 3), y + between(-3, 3)]
      c.beginPath()
      c.moveTo(u, v)
      c.lineTo(u + size, v + between(-2, 2))
      c.lineTo(u + size + between(-3, 3), v + size)
      c.lineTo(u + between(-3, 3), v + size)
      c.closePath()
      c.fill()
      c.stroke()
    }
}

const leproso = (b) => {
  const { w, h, fill, stroke, oval, bloom, between, pick, polygon } = b
  b.wash('#f2c25a', '#efa24a', '#cf7440')
  oval(w * 0.3, 210, 190, 190, '#ffe39a')
  for (let i = 0; i < 24; i++) stroke(`M${w * 0.3} 210 L${w * 0.3 + Math.cos(i * 0.262) * 460} ${210 + Math.sin(i * 0.262) * 460}`, '#fff0b855', 14)
  fill(`M0 470 C220 400 420 470 620 440 S980 400 ${w} 450 V${h} H0Z`, '#5f8a4c')
  cloth(b, [
    ['M150 640 C150 440 190 320 270 280 C350 280 400 340 420 430 L440 640Z', '#6d4a32'],
    ['M270 280 C350 280 400 340 420 430 L440 640 L360 640 C370 500 340 370 270 280Z', '#4d3223'],
    ['M330 640 C340 480 380 360 470 330 C540 350 560 450 570 640Z', '#d9ceb4'],
    ['M470 330 C540 350 560 450 570 640 L500 640 C510 500 500 400 470 330Z', '#a89b80'],
  ])
  sideFace(b, { x: 220, y: 130, size: 0.74, skin: ['#eebd92', '#c98a62', '#7f4f3a'], closed: true })
  fill('M214 210 C206 140 250 112 300 124 C320 132 328 146 324 156 C290 146 270 166 270 200 C262 240 240 262 222 262Z', '#3a261c')
  fill('M290 270 C300 300 330 306 340 294 C344 274 330 262 318 266Z', '#3a261c')
  sideFace(b, { x: 510, y: 176, size: 0.7, flip: -1, skin: ['#d9b394', '#ab7f62', '#6c4a3c'], closed: true })
  fill('M516 280 C540 190 480 140 416 160 C396 172 392 190 400 200 C440 190 460 220 462 270 C470 310 490 340 520 350Z', '#e6dcc4')
  stroke('M250 380 Q350 440 470 410', '#7c5539', 58)
  hand(b, 486, 410, { size: 0.5, tones: ['#eebd92', '#c98a62', '#7f4f3a'] })
  stroke('M500 470 Q420 500 330 450', '#c9bd9f', 48)
  stroke('M196 520 Q230 530 262 500 M236 520 v80', '#efe2c0', 9)
  for (const [x, y] of [[90, 120], [820, 110], [900, 190], [1010, 90], [720, 200]]) {
    fill(`M${x} ${y} q-22 -26 -50 -14 q28 4 50 24 q20 -28 52 -28 q-26 -10 -52 18Z`, '#ffffff')
  }
  fill('M700 640 C690 480 760 420 740 300 L780 300 C790 420 800 520 820 640Z', '#6b4630')
  for (let i = 0; i < 70; i++) oval(between(630, 900), between(190, 360), between(16, 34), between(12, 24), pick(['#3f7a45', '#5fa055', '#2c5c39', '#8abf62']))
  for (const [x, y, r] of [[930, 560, 44], [1030, 590, 38], [1090, 520, 34], [60, 580, 40], [880, 610, 30]]) bloom(x, y, r, { color: pick(['#d8433e', '#f6efe0', '#7a5fc0']), petals: 6 })
  polygon([[1000, 440], [1000, 320], [1040, 280], [1080, 320], [1080, 440]], '#efe2c8')
  stroke('M1040 280 V236 M1024 252 H1056', '#6b4630', 7)
  mosaic(b)
}

const sanar = (b) => {
  const { w, h, leaf, between, pick, oval, at, fill } = b
  b.wash('#a3aaa8', '#98a09d', '#8c9592')
  for (let i = 0; i < 26; i++) leaf(between(0, w), between(-10, 40), between(60, 120), 17, between(0.6, 2.4), pick(['#5c8f58', '#3f7348', '#86b06f']))
  for (let i = 0; i < 17; i++) {
    const x = (i + 0.5) * (w / 17) + between(-14, 14)
    const long = between(90, 210) * (0.6 + 0.4 * Math.abs(Math.cos(i / 2.6)))
    for (let j = 0; j < 46; j++) {
      const t = j / 46
      oval(x + between(-26, 26) * (1 - t), t * long, 9 * (1.2 - t), 7 * (1.2 - t), pick(['#b9a2e6', '#8f74cf', '#d8c9f4', '#7257b4']))
    }
  }
  b.lettering('GRACIAS POR EL ARTE DE SANAR', w * 0.4, 330, 50, '#eef0ec', { font: '500 {}px Georgia, "Times New Roman", serif', wide: w * 0.7 })
  for (let i = 0; i < 60; i++) leaf(between(0, w), h + 10, between(130, 260), between(13, 24), between(-2.2, -0.9), pick(['#2f6b3c', '#4f8f4c', '#1f4a30', '#75a85c']))
  const agapanthus = (x, y, r) => {
    b.stroke(`M${x} ${y} L${x + 8} ${h}`, '#4f8f4c', 9)
    for (let i = 0; i < 34; i++) {
      const [a, d] = [i * 2.4, Math.sqrt(i / 34) * r]
      at(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.86, { turn: a }, () => {
        for (let k = -2; k <= 2; k++) leaf(0, 0, r * 0.36, r * 0.07, k * 0.5, pick(['#8f8be0', '#6f69cc', '#b4b2f2', '#5a53b0']), '#e8e6ff88')
      })
    }
  }
  for (const [x, y, r] of [[110, 470, 104], [280, 560, 92], [450, 610, 80], [620, 570, 88], [30, 620, 80], [780, 620, 70]]) agapanthus(x, y, r)
  for (const [x, y, size] of [[960, 330, 1.1], [1040, 450, 1.25], [900, 520, 0.95]])
    at(x, y, { size }, () => {
      for (const turn of [-2.4, -1.57, -0.7, 0.5, 1.57, 2.6]) leaf(0, 0, 74, 25, turn, pick(['#7a4fc0', '#9a74dc', '#5b3598']))
      oval(0, 0, 9, 16, '#f2c53d')
      fill('M-4 60 L4 60 L10 300 L-2 300Z', '#4f8f4c')
    })
}

export const paintings = {
  horizonte: [600, 1100, horizonte],
  travesia: [290, 1070, travesia],
  portal: [260, 1070, portal],
  migrar: [400, 1112, migrar],
  dama: [1000, 796, dama],
  guarida: [1200, 635, guarida],
  sisterlandRed: [860, 820, sisterlandRed],
  sisterlandGreen: [700, 1096, sisterlandGreen],
  sisterlandPink: [700, 1095, sisterlandPink],
  flores: [2048, 247, flores],
  kalimera: [1340, 590, kalimera],
  kabe: [830, 580, kabe],
  kantu: [1000, 580, kantu],
  italiaNeighbour: [840, 580, italiaNeighbour],
  italiaStatue: [830, 580, italiaStatue],
  condellShapes: [900, 580, condellShapes],
  condellBike: [920, 580, condellBike],
  dardignac: [780, 1095, dardignac],
  pioNono: [2048, 484, pioNono],
  chascona: [1340, 580, chascona],
  leproso: [1140, 640, leproso],
  sanar: [1120, 700, sanar],
}
