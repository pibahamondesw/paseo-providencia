import * as T from 'three'
import { point } from './rules.js'

const tile = { width: 256, height: 512 }
const size = { wide: 0.6, tall: 1.2, low: 2.02 }
const black = '#111214',
  yellow = '#ffd400',
  white = '#ffffff'
const face = '"Helvetica Neue", Arial, sans-serif'

function inTwoLines(c, text, wide) {
  const lines = ['']
  for (const word of text.split(' ')) {
    const longer = (lines.at(-1) + ' ' + word).trim()
    if (c.measureText(longer).width <= wide || !lines.at(-1)) lines[lines.length - 1] = longer
    else lines.push(word)
  }
  return lines.length > 2 ? [lines[0], lines.slice(1).join(' ')] : lines
}

function busSymbol(c, x, y) {
  c.fillStyle = white
  c.beginPath()
  c.roundRect(x - 34, y - 34, 68, 64, 10)
  c.fill()
  c.fillRect(x - 26, y + 26, 13, 14)
  c.fillRect(x + 13, y + 26, 13, 14)
  c.fillStyle = black
  c.beginPath()
  c.roundRect(x - 26, y - 20, 52, 26, 4)
  c.fill()
  c.fillRect(x - 15, y - 29, 30, 4)
  for (const side of [-1, 1]) {
    c.beginPath()
    c.arc(x + side * 20, y + 17, 5, 0, 7)
    c.fill()
  }
}

function redLogo(c, x, y) {
  c.fillStyle = '#e4002b'
  c.beginPath()
  c.roundRect(x, y, 58, 34, 5)
  c.fill()
  c.fillStyle = white
  c.font = `800 27px ${face}`
  c.textAlign = 'center'
  c.fillText('red', x + 29, y + 17)
}

function routeGrid(c, routes) {
  const shown = routes.slice(0, 15)
  const rows = Math.max(1, Math.ceil(shown.length / 3))
  const high = Math.min(50, 236 / rows)
  shown.forEach((route, i) => {
    const x = 14 + (i % 3) * 77,
      y = 212 + Math.floor(i / 3) * high
    c.strokeStyle = '#ffffff66'
    c.lineWidth = 2
    c.strokeRect(x, y, 73, high - 5)
    c.fillStyle = white
    c.font = `700 ${Math.min(29, high * 0.62)}px ${face}`
    c.textAlign = 'center'
    c.fillText(route, x + 36.5, y + (high - 5) / 2 + 1, 66)
  })
}

function paintFront(c, { ref, name, number, routes }) {
  busSymbol(c, 128, 50)
  c.textAlign = 'center'
  c.fillStyle = white
  c.font = `700 27px ${face}`
  inTwoLines(c, name || 'Parada', 232).forEach((line, i, all) => c.fillText(line, 128, (all.length > 1 ? 114 : 128) + i * 29, 236))
  c.fillStyle = yellow
  c.font = `700 23px ${face}`
  c.fillText(number ? `Parada ${number}` : 'Parada', 128, 174)
  c.fillRect(14, 194, 228, 4)
  routeGrid(c, routes)
  redLogo(c, 14, 464)
  c.textAlign = 'right'
  c.fillStyle = yellow
  c.font = `700 31px ${face}`
  c.fillText(ref, 240, 483)
}

function paintBack(c, { ref, name, number }) {
  busSymbol(c, 128, 70)
  c.textAlign = 'center'
  c.fillStyle = yellow
  c.font = `800 56px ${face}`
  c.fillText(ref, 128, 180, 232)
  c.fillStyle = white
  c.font = `700 25px ${face}`
  inTwoLines(c, name, 232).forEach((line, i) => c.fillText(line, 128, 250 + i * 30, 236))
  if (number) c.fillText(`Parada ${number}`, 128, 330)
  redLogo(c, 99, 440)
}

export function stopSignMaterial(stops) {
  const canvas = document.createElement('canvas')
  canvas.width = tile.width * 2
  canvas.height = tile.height * stops.length
  const c = canvas.getContext('2d')
  c.textBaseline = 'middle'
  stops.forEach((stop, i) =>
    [paintFront, paintBack].forEach((paint, side) => {
      c.save()
      c.translate(side * tile.width, i * tile.height)
      c.fillStyle = black
      c.fillRect(0, 0, tile.width, tile.height)
      paint(c, stop)
      c.restore()
    }),
  )
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return new T.MeshLambertMaterial({ map, emissiveMap: map, emissive: 0x3a3a3a })
}

export const stopPole = { t: 3.34, o: -0.91 }
export function placeStopSigns(batch, stops) {
  stops.forEach((stop, i) => {
    const top = 1 - i / stops.length,
      low = 1 - (i + 1) / stops.length
    for (const side of [1, -1]) {
      const corner = (end, y) => {
        const { x, z } = point(stop, stopPole.t - side * 0.06, stopPole.o + side * end * (size.wide / 2))
        return [x, y, z]
      }
      batch.face(corner(-1, size.low), corner(1, size.low), corner(1, size.low + size.tall), corner(-1, size.low + size.tall), 0xffffff)
      const left = side > 0 ? 0 : 0.5
      batch.uv.splice(-8, 8, left, low, left + 0.5, low, left + 0.5, top, left, top)
    }
  })
}
