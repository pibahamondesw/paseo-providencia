const cell = 512,
  strip = 128,
  rows = 4
export const atlasSize = { width: 4 * cell, height: rows * cell + strip }
export const interiorShare = (rows * cell) / atlasSize.height

export const interiors = ['restaurant', 'cafe', 'bar', 'pharmacy', 'bank', 'market', 'boutique', 'deco', 'salon', 'optics', 'laundry', 'hardware', 'books', 'bakery', 'burgers', 'gym']
export const trades = [
  ['MINIMARKET', '#c8372d', '#ffffff', 'market'],
  ['Peluquería', '#f2efe8', '#2b2b2d', 'salon'],
  ['LIBRERÍA', '#1f4f7a', '#ffffff', 'books'],
  ['Óptica', '#ffffff', '#1c6f8c', 'optics'],
  ['LAVANDERÍA', '#2b8cc4', '#ffffff', 'laundry'],
  ['Pastelería', '#5a2d23', '#f3dfb8', 'bakery'],
  ['FERRETERÍA', '#f0b321', '#1d1d1f', 'hardware'],
  ['Vestuario', '#26272a', '#f4f1ea', 'boutique'],
]

const spread = (count, draw) => Array.from({ length: count }, (_, i) => draw(i))
const cellAt = (index) => [(index % 4) * cell, Math.floor(index / 4) * cell]

function room(c, { wall, side, floor, ceiling, lamps = 3, lamp = '#fff8e6' }) {
  const shape = (color, points) => {
    c.fillStyle = color
    c.beginPath()
    points.forEach(([x, y]) => c.lineTo(x, y))
    c.fill()
  }
  shape(ceiling, [[0, 0], [512, 0], [420, 105], [92, 105]])
  shape(side, [[0, 0], [92, 105], [92, 365], [0, 512]])
  shape(side, [[512, 0], [420, 105], [420, 365], [512, 512]])
  shape(floor, [[0, 512], [92, 365], [420, 365], [512, 512]])
  const light = c.createLinearGradient(0, 105, 0, 365)
  light.addColorStop(0, wall[0])
  light.addColorStop(1, wall[1])
  c.fillStyle = light
  c.fillRect(92, 105, 328, 260)
  spread(lamps, (i) => {
    const x = 256 + (i - (lamps - 1) / 2) * 118
    c.fillStyle = lamp
    c.fillRect(x - 27, 48, 54, 9)
    const glow = c.createRadialGradient(x, 60, 2, x, 60, 120)
    glow.addColorStop(0, '#fff3cf70')
    glow.addColorStop(1, '#fff3cf00')
    c.fillStyle = glow
    c.fillRect(x - 120, 0, 240, 200)
  })
}

function shelving(c, x, y, w, h, rows, colors, random) {
  c.fillStyle = '#00000038'
  c.fillRect(x, y, w, h)
  const step = h / rows
  for (let row = 0; row < rows; row++) {
    const floor = y + (row + 1) * step - 4
    for (let at = x + 3; at < x + w - 5; ) {
      const wide = 4 + random() * 9,
        tall = step * (0.42 + random() * 0.34)
      c.fillStyle = colors[Math.floor(random() * colors.length)]
      c.fillRect(at, floor - tall, Math.min(wide, x + w - at - 2), tall)
      at += wide + 1.2
    }
    c.fillStyle = '#e8e4da90'
    c.fillRect(x, floor, w, 3)
  }
}

function table(c, x, y, size, top) {
  c.fillStyle = '#1c1a19'
  c.fillRect(x - 3 * size, y, 6 * size, 62 * size)
  c.fillStyle = top
  c.beginPath()
  c.ellipse(x, y, 46 * size, 11 * size, 0, 0, 7)
  c.fill()
  for (const side of [-1, 1]) {
    c.fillStyle = '#2b2725'
    c.fillRect(x + side * 58 * size - 14 * size, y + 8 * size, 28 * size, 7 * size)
    c.fillRect(x + side * 70 * size - 2 * size, y - 36 * size, 5 * size, 96 * size)
  }
}

function counter(c, x, y, w, h, front, top) {
  c.fillStyle = front
  c.fillRect(x, y, w, h)
  c.fillStyle = '#00000030'
  c.fillRect(x, y + h * 0.75, w, h * 0.25)
  c.fillStyle = top
  c.fillRect(x - 5, y - 7, w + 10, 9)
}

function mannequin(c, x, y, size, top, bottom) {
  const part = (color, u, v, rx, ry) => {
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x + u * size, y + v * size, rx * size, ry * size, 0, 0, 7)
    c.fill()
  }
  part('#d8cfc2', 0, -138, 11, 15)
  part(top, 0, -88, 25, 40)
  for (const side of [-1, 1]) part(top, side * 26, -82, 7, 34)
  part(bottom, 0, -30, 25, 36)
  c.fillStyle = bottom
  c.fillRect(x - 17 * size, y - 14 * size, 13 * size, 70 * size)
  c.fillRect(x + 4 * size, y - 14 * size, 13 * size, 70 * size)
}

const scenes = {
  restaurant(c) {
    room(c, { wall: ['#7d5a3f', '#5b4030'], side: '#4a372c', floor: '#5a4636', ceiling: '#2e2622' })
    spread(4, (i) => counter(c, 112 + i * 76, 150, 56, 70, '#c9a97e', '#2b221d'))
    spread(3, (i) => table(c, 140 + i * 116, 330, 0.66, '#e8dcc6'))
    spread(2, (i) => table(c, 130 + i * 250, 420, 1.1, '#f0e6d2'))
  },
  cafe(c, random) {
    room(c, { wall: ['#e2d6c1', '#b9a78c'], side: '#8b7a63', floor: '#8c7a66', ceiling: '#efe8dc' })
    shelving(c, 112, 130, 288, 86, 2, ['#5c3a26', '#d9c7a6', '#2f4a3f', '#a8713f'], random)
    counter(c, 120, 285, 272, 100, '#6b4a33', '#ece6da')
    c.fillStyle = '#c6cbce'
    c.fillRect(150, 238, 66, 42)
    c.fillStyle = '#fff0c890'
    c.fillRect(250, 296, 126, 44)
    table(c, 90, 430, 1, '#d8b88b')
    table(c, 424, 436, 1, '#d8b88b')
  },
  bar(c, random) {
    room(c, { wall: ['#3c2f35', '#231c21'], side: '#1f191d', floor: '#2a2325', ceiling: '#151214', lamp: '#ffc873' })
    shelving(c, 112, 125, 288, 120, 3, ['#8a5a2a', '#3d6b4d', '#c7a14a', '#7d2f2c', '#c9d6d8'], random)
    counter(c, 104, 290, 304, 90, '#4f3423', '#a87643')
    spread(5, (i) => counter(c, 118 + i * 66, 360, 30, 10, '#8a2e2a', '#b1423a'))
  },
  pharmacy(c, random) {
    room(c, { wall: ['#f4f7f6', '#d6dedd'], side: '#c9d3d2', floor: '#c4c9c8', ceiling: '#ffffff', lamp: '#ffffff' })
    shelving(c, 104, 120, 304, 170, 5, ['#ffffff', '#4aa3c7', '#e2574c', '#7cc08a', '#f2c94c', '#dfe6e8'], random)
    counter(c, 130, 312, 252, 78, '#e9eeee', '#ffffff')
    shelving(c, 4, 300, 74, 200, 5, ['#ffffff', '#4aa3c7', '#e2574c', '#7cc08a'], random)
    shelving(c, 434, 300, 74, 200, 5, ['#ffffff', '#f2c94c', '#e2574c', '#7cc08a'], random)
  },
  bank(c) {
    room(c, { wall: ['#e6e9ec', '#bfc6cc'], side: '#aeb6bd', floor: '#9aa1a7', ceiling: '#f6f7f8', lamp: '#ffffff' })
    spread(3, (i) => counter(c, 118 + i * 96, 270, 80, 76, '#d3d8dc', '#6d767e'))
    spread(3, (i) => {
      c.fillStyle = '#20262c'
      c.fillRect(142 + i * 96, 232, 34, 26)
    })
    spread(4, (i) => counter(c, 60 + i * 104, 420, 66, 26, '#3f4c58', '#546472'))
  },
  market(c, random) {
    room(c, { wall: ['#eef0ea', '#cfd3c9'], side: '#b9beb4', floor: '#b5b3aa', ceiling: '#f7f7f2', lamp: '#ffffff' })
    const goods = ['#d8412f', '#f0b52b', '#3f8f4f', '#2f6fae', '#f2efe6', '#8b4a2b']
    shelving(c, 100, 120, 312, 190, 5, goods, random)
    shelving(c, 0, 210, 84, 290, 6, goods, random)
    shelving(c, 428, 210, 84, 290, 6, goods, random)
    counter(c, 190, 360, 190, 90, '#c33a2f', '#f1f1ec')
  },
  boutique(c, random) {
    room(c, { wall: ['#efe9df', '#cfc6b8'], side: '#b8ae9f', floor: '#a48a6b', ceiling: '#faf7f1' })
    const cloth = ['#2f3a4a', '#a34a3c', '#d8c39a', '#556b52', '#e9e4da', '#1f1f22']
    spread(26, (i) => {
      c.fillStyle = cloth[Math.floor(random() * cloth.length)]
      c.fillRect(110 + i * 11.4, 176, 9.6, 92 + random() * 26)
    })
    c.fillStyle = '#6f7275'
    c.fillRect(104, 170, 304, 4)
    mannequin(c, 130, 420, 1.5, '#8f3a34', '#22262e')
    mannequin(c, 256, 432, 1.5, '#e4dccb', '#50627a')
    mannequin(c, 390, 420, 1.5, '#39483d', '#b89a6c')
  },
  deco(c, random) {
    room(c, { wall: ['#d9d3c7', '#aca493'], side: '#8f8777', floor: '#7f6f5c', ceiling: '#ece8e0' })
    shelving(c, 110, 120, 130, 220, 5, ['#e9e2d2', '#7a4a2e', '#3d5a63', '#b98a4a', '#5d6f52'], random)
    shelving(c, 272, 120, 130, 220, 5, ['#d9b48a', '#33434f', '#a34f3a', '#e9e2d2'], random)
    counter(c, 176, 380, 160, 70, '#9a7450', '#d9b98d')
    c.fillStyle = '#4f7a46'
    for (const x of [70, 446]) {
      c.beginPath()
      c.ellipse(x, 372, 34, 58, 0, 0, 7)
      c.fill()
    }
  },
  salon(c) {
    room(c, { wall: ['#efeae2', '#cbc3b7'], side: '#b3a99b', floor: '#8a8178', ceiling: '#faf8f4', lamp: '#ffffff' })
    spread(3, (i) => {
      const x = 118 + i * 96
      c.fillStyle = '#2a2a2c'
      c.fillRect(x, 128, 76, 116)
      c.fillStyle = '#b9ccd3'
      c.fillRect(x + 5, 133, 66, 106)
      c.fillStyle = '#ffffff60'
      c.fillRect(x + 12, 140, 14, 92)
      counter(c, x - 2, 262, 80, 14, '#5b4a3e', '#8a7565')
      c.fillStyle = '#1b1b1d'
      c.beginPath()
      c.roundRect(x + 12, 300, 52, 62, 12)
      c.roundRect(x + 6, 352, 64, 24, 8)
      c.fill()
      c.fillStyle = '#c4c8cb'
      c.fillRect(x + 34, 376, 8, 44)
      c.fillRect(x + 16, 418, 44, 6)
    })
  },
  optics(c) {
    room(c, { wall: ['#f6f8f9', '#dbe2e5'], side: '#c6cfd3', floor: '#a9b0b3', ceiling: '#ffffff', lamp: '#ffffff' })
    spread(5, (row) => {
      c.fillStyle = '#ffffff'
      c.fillRect(108, 128 + row * 36, 296, 26)
      spread(9, (i) => {
        c.strokeStyle = ['#1d1d1f', '#6b3f28', '#2b4a6f', '#8c2f3a'][(row + i) % 4]
        c.lineWidth = 2.4
        for (const side of [0, 12]) {
          c.beginPath()
          c.ellipse(122 + i * 32 + side, 141 + row * 36, 5, 4, 0, 0, 7)
          c.stroke()
        }
      })
    })
    counter(c, 150, 350, 212, 70, '#e8eef0', '#9fc7d6')
  },
  laundry(c) {
    room(c, { wall: ['#eaf2f6', '#c8d6dd'], side: '#b2c3cb', floor: '#a7b1b5', ceiling: '#ffffff', lamp: '#ffffff' })
    spread(2, (row) =>
      spread(5, (i) => {
        const x = 106 + i * 61,
          y = 168 + row * 88
        c.fillStyle = '#f7f9fa'
        c.fillRect(x, y, 56, 84)
        c.fillStyle = '#9aa7ad'
        c.fillRect(x + 4, y + 5, 48, 9)
        for (const [r, tone] of [[21, '#b9c4c9'], [16, '#34444d']]) {
          c.fillStyle = tone
          c.beginPath()
          c.arc(x + 28, y + 48, r, 0, 7)
          c.fill()
        }
      }),
    )
    counter(c, 60, 420, 200, 62, '#2b8cc4', '#e9f3f8')
  },
  hardware(c, random) {
    room(c, { wall: ['#d8d2c4', '#aca593'], side: '#8f8875', floor: '#8a8578', ceiling: '#e9e5da' })
    shelving(c, 104, 118, 148, 220, 6, ['#d0342c', '#f0b321', '#2f6fae', '#5d6265', '#c9c5bb'], random)
    c.fillStyle = '#b99a6b'
    c.fillRect(264, 118, 146, 220)
    spread(24, (i) => {
      c.fillStyle = ['#3a3d40', '#c0392b', '#e0a526', '#8d9397'][i % 4]
      c.fillRect(274 + (i % 6) * 23, 128 + Math.floor(i / 6) * 52, 6, 38)
      c.fillRect(268 + (i % 6) * 23, 128 + Math.floor(i / 6) * 52, 18, 9)
    })
    counter(c, 120, 372, 260, 84, '#6b5a44', '#caa877')
  },
  books(c, random) {
    room(c, { wall: ['#d8c6a6', '#a68c68'], side: '#6b5238', floor: '#7a6046', ceiling: '#efe6d6' })
    const spines = ['#8c2f2a', '#2f4a63', '#d9c7a0', '#3f5b43', '#5a3a57', '#c78a3a', '#24292e']
    shelving(c, 100, 112, 312, 246, 7, spines, random)
    counter(c, 120, 400, 270, 40, '#6b4a30', '#b98a58')
    spread(7, (i) => {
      c.fillStyle = spines[i % spines.length]
      c.fillRect(128 + i * 37, 372, 28, 22)
    })
  },
  bakery(c, random) {
    room(c, { wall: ['#ead6b4', '#c3a37a'], side: '#8f6f4d', floor: '#8a7256', ceiling: '#f6ecda', lamp: '#ffe9b8' })
    shelving(c, 104, 122, 304, 128, 3, ['#b9783a', '#d79a4e', '#8f5526', '#e6bd7c'], random)
    counter(c, 70, 320, 372, 112, '#5f3d28', '#e8dcc6')
    c.fillStyle = '#fff3d6a0'
    c.fillRect(84, 330, 344, 50)
    spread(16, (i) => {
      c.fillStyle = ['#f3d9c2', '#7a3f2a', '#f7f0e4', '#c94f5b'][i % 4]
      c.beginPath()
      c.ellipse(98 + i * 21, 366, 8, 7, 0, 0, 7)
      c.fill()
    })
  },
  burgers(c) {
    room(c, { wall: ['#b23a2e', '#7c2a22'], side: '#5a2019', floor: '#6d5a4c', ceiling: '#2a2423', lamp: '#fff2cc' })
    spread(4, (i) => {
      c.fillStyle = '#17181a'
      c.fillRect(110 + i * 75, 128, 68, 52)
      c.fillStyle = ['#f0b32b', '#e8733a', '#d8d3c6', '#8fbf5a'][i]
      c.fillRect(116 + i * 75, 134, 30, 22)
      c.fillStyle = '#ffffffc0'
      spread(3, (row) => c.fillRect(150 + i * 75, 136 + row * 11, 22, 4))
    })
    counter(c, 104, 262, 304, 96, '#e9e2d3', '#3a3432')
    spread(3, (i) => counter(c, 134 + i * 96, 238, 34, 24, '#1d1f22', '#1d1f22'))
    spread(3, (i) => table(c, 92 + i * 164, 420, 1, '#d9a75c'))
  },
  gym(c) {
    room(c, { wall: ['#34383d', '#22252a'], side: '#1b1e22', floor: '#2d3035', ceiling: '#101214', lamp: '#ffffff' })
    spread(4, (i) => {
      const x = 110 + i * 76
      c.fillStyle = '#ffc20e'
      c.fillRect(x, 232, 52, 7)
      c.fillStyle = '#8d9499'
      c.fillRect(x + 4, 238, 6, 112)
      c.fillRect(x + 42, 238, 6, 112)
      c.fillStyle = '#0f1113'
      c.fillRect(x - 6, 348, 66, 16)
      c.fillRect(x + 12, 206, 28, 24)
    })
    spread(8, (i) => {
      c.fillStyle = '#0c0d0f'
      c.beginPath()
      c.arc(60 + i * 56, 452, 17, 0, 7)
      c.fill()
    })
  },
}

function shade(c) {
  const depth = c.createLinearGradient(0, 0, 0, cell)
  depth.addColorStop(0, '#00000052')
  depth.addColorStop(0.4, '#00000024')
  depth.addColorStop(1, '#00000060')
  c.fillStyle = depth
  c.fillRect(0, 0, cell, cell)
}

export function paintVitrines(c, random) {
  interiors.forEach((name, index) => {
    c.save()
    c.translate(...cellAt(index))
    c.beginPath()
    c.rect(0, 0, cell, cell)
    c.clip()
    scenes[name](c, random)
    shade(c)
    c.restore()
  })
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  trades.forEach(([word, back, ink], i) => {
    const x = (i % 4) * cell,
      y = rows * cell + Math.floor(i / 4) * 64
    c.fillStyle = back
    c.fillRect(x, y, cell, 64)
    c.fillStyle = ink
    c.font = `${i % 2 ? '500' : '700'} 40px "Avenir Next", "Helvetica Neue", Arial, sans-serif`
    c.fillText(word, x + cell / 2, y + 34, 470)
  })
}

const margin = 0.004
export function showInterior(batch, name, [from, to] = [0, 1]) {
  const index = interiors.indexOf(name)
  const left = (index % 4) / 4 + margin,
    wide = 0.25 - 2 * margin
  const row = interiorShare / rows
  const top = 1 - Math.floor(index / 4) * row - margin,
    bottom = top - row + 2 * margin
  const [u, v] = [left + wide * from, left + wide * to]
  batch.uv.splice(-8, 8, u, bottom, v, bottom, v, top, u, top)
}

export function showTrade(batch, index) {
  const left = (index % 4) / 4,
    high = 64 / atlasSize.height
  const top = 1 - interiorShare - Math.floor(index / 4) * high
  batch.uv.splice(-8, 8, left, top - high, left + 0.25, top - high, left + 0.25, top, left, top)
}
