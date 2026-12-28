import { randomSource } from './drive.js'

export function brushes(c, w, h, seed) {
  const random = randomSource(seed)
  const fill = (path, color) => {
    c.fillStyle = color
    c.fill(path instanceof Path2D ? path : new Path2D(path))
  }
  const stroke = (path, color, width = 4) => {
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke(path instanceof Path2D ? path : new Path2D(path))
  }
  const oval = (x, y, rx, ry, color, turn = 0) => {
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x, y, rx, ry, turn, 0, 7)
    c.fill()
  }
  const polygon = (points, color) => {
    c.fillStyle = color
    c.beginPath()
    for (const [x, y] of points) c.lineTo(x, y)
    c.fill()
  }
  const at = (x, y, { turn = 0, size = 1, flip = 1 }, draw) => {
    c.save()
    c.translate(x, y)
    c.rotate(turn)
    c.scale(size * flip, size)
    draw()
    c.restore()
  }
  const within = (path, draw) => {
    c.save()
    c.clip(new Path2D(path))
    draw()
    c.restore()
  }
  const shade = (x0, y0, x1, y1, stops) => {
    const gradient = c.createLinearGradient(x0, y0, x1, y1)
    stops.forEach((tone, i) => gradient.addColorStop(i / (stops.length - 1), tone))
    return gradient
  }
  const wash = (...stops) => {
    c.fillStyle = shade(0, 0, 0, h, stops)
    c.fillRect(0, 0, w, h)
  }
  const pick = (list) => list[Math.floor(random() * list.length)]
  const between = (low, high) => low + random() * (high - low)

  function leaf(x, y, long, wide, turn, color, vein = '#ffffff33') {
    at(x, y, { turn }, () => {
      fill(`M0 0 Q${long * 0.4} ${-wide} ${long} 0 Q${long * 0.4} ${wide} 0 0`, color)
      fill(`M0 0 Q${long * 0.4} ${wide} ${long} 0 Z`, '#00000022')
      stroke(`M0 0 L${long * 0.92} 0`, vein, Math.max(1.5, wide * 0.07))
    })
  }
  function bloom(x, y, r, { petals = 5, color, tip = '#ffffff55', core = '#f6c445', slim = 0.42, turn = random() * 6 }) {
    for (let i = 0; i < petals; i++)
      at(x, y, { turn: turn + (i / petals) * Math.PI * 2 }, () => {
        const petal = `M0 0 C${r * 0.3} ${-r * slim} ${r * 0.85} ${-r * slim} ${r} 0 C${r * 0.85} ${r * slim} ${r * 0.3} ${r * slim} 0 0`
        fill(petal, color)
        fill(petal, shade(0, 0, r, 0, ['#00000055', '#00000000', tip]))
        stroke(`M${r * 0.15} 0 L${r * 0.75} 0`, '#00000026', r * 0.025)
      })
    oval(x, y, r * 0.17, r * 0.17, core)
  }
  function fern(x, y, long, turn, color, pairs = 7) {
    at(x, y, { turn }, () => {
      stroke(`M0 0 Q${long * 0.5} ${-long * 0.08} ${long} 0`, color, long * 0.025)
      for (let i = 1; i <= pairs; i++)
        for (const side of [-1, 1]) leaf((i / pairs) * long * 0.94, 0, long * 0.24 * (1.15 - i / pairs / 1.5), long * 0.05, side * 1.05, color, '#00000000')
    })
  }
  function lettering(text, x, y, size, color, { font = '900 {}px "Arial Narrow", Impact, Arial', align = 'center', wide } = {}) {
    c.font = font.replace('{}', size)
    c.textAlign = align
    c.fillStyle = color
    c.fillText(text, x, y, wide)
  }
  function window(x, y, wide, high, frame = '#ece8df', glass = ['#8fb3c4', '#33434f']) {
    c.fillStyle = frame
    c.fillRect(x, y, wide, high)
    const edge = Math.min(wide, high) * 0.08
    for (const side of [0, 1]) {
      c.fillStyle = shade(x, y, x + wide, y + high, glass)
      c.fillRect(x + edge + side * (wide / 2 - edge / 2), y + edge, wide / 2 - edge * 1.5, high - edge * 2)
    }
  }
  function weathering() {
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = random() < 0.5 ? '#ffffff08' : '#0000000a'
      c.fillRect(random() * w, random() * h, between(2, w * 0.03), between(1, 5))
    }
    c.fillStyle = shade(0, h * 0.82, 0, h, ['#00000000', '#1a14102e'])
    c.fillRect(0, h * 0.82, w, h * 0.18)
  }

  return { c, w, h, random, fill, stroke, oval, polygon, at, within, shade, wash, pick, between, leaf, bloom, fern, lettering, window, weathering }
}
