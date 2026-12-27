import * as T from 'three'

export function applique(sheet) {
  const position = [],
    uv = [],
    varies = [],
    index = []
  return {
    patch([left, top, wide, high], at, { across = 12, up = 4, changes = 0 } = {}) {
      const base = position.length / 3
      for (let j = 0; j <= up; j++)
        for (let i = 0; i <= across; i++) {
          position.push(...at(i / across, j / up))
          uv.push((left + (wide * i) / across) / sheet.width, 1 - (top + high * (1 - j / up)) / sheet.height)
          varies.push(changes)
        }
      for (let j = 0; j < up; j++)
        for (let i = 0; i < across; i++) {
          const a = base + j * (across + 1) + i
          index.push(a, a + 1, a + across + 2, a, a + across + 2, a + across + 1)
        }
    },
    geometry() {
      const geometry = new T.BufferGeometry()
      geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
      geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      geometry.setAttribute('varies', new T.Float32BufferAttribute(varies, 1))
      geometry.setIndex(index)
      geometry.computeVertexNormals()
      return geometry
    },
  }
}

export function sheetTexture(sheet, paint) {
  const canvas = document.createElement('canvas')
  Object.assign(canvas, sheet)
  paint(canvas.getContext('2d'))
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return map
}

export const decalFinish = (map) =>
  new T.MeshLambertMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
