import * as T from 'three'
import { brushes } from './mural-brushes.js'
import { paintings } from './mural-paintings.js'

export function paintMural(id) {
  const [width, height, paint] = paintings[id]
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const c = canvas.getContext('2d')
  c.lineJoin = c.lineCap = 'round'
  const tools = brushes(c, width, height, width * 31 + height + id.length * 977)
  paint(tools)
  tools.weathering()
  return canvas
}

export function muralMaterial(map) {
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return new T.MeshLambertMaterial({ map, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })
}
