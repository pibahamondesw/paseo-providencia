import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { streetNetwork } from '../src/drive.js'
import { curbTone, drawSidewalk, openReach, sidewalkReach } from '../src/curbs.js'
import { paintCorner } from '../src/corners.js'
import { steadyShadowFilter } from '../src/shadows.js'
import detail from '../public/detalle.json' with { type: 'json' }

test('La solera amarilla marca avenidas y esquinas, no cada quiebre de la calle', () => {
  const { segments } = streetNetwork([
    ['Avenida', 4, [[-200, 0], [0, 0], [200, 0]]],
    ['Calle', 2, [[0, 0], [0, 60], [4, 120], [4, 200]]],
  ])
  const avenue = segments.find((s) => s.lanes > 2)
  assert.ok(curbTone(avenue, avenue.length / 2))
  const street = segments.filter((s) => s.lanes === 2)
  const nearBend = street.filter((s) => Math.min(s.z, s.v) >= 60)
  for (const s of nearBend) for (const t of [1, s.length / 2, s.length - 1]) assert.equal(curbTone(s, t), null)
  const first = street.find((s) => Math.min(s.z, s.v) === 0)
  assert.ok(curbTone(first, first.z === 0 ? 3 : first.length - 3))
})

test('La vereda se detiene a medio camino de una calzada vecina', () => {
  assert.equal(openReach(() => 100), sidewalkReach)
  assert.equal(openReach(() => 0), 0)
  assert.ok(Math.abs(openReach((o) => 4 - o) - 2) < 0.1)
})

test('La vereda del interior de un giro cerrado no invade la calzada vecina', () => {
  const network = streetNetwork([['Vuelta', 1, [[0, 0], [30, 0], [34, 4], [30, 8], [0, 8]], 1]])
  let deepest = Infinity
  const b = {
    uv: [],
    strip() {},
    face(p, q, r, v, color, w, h, flat) {
      if (!flat) return
      const x = (p[0] + q[0] + r[0] + v[0]) / 4,
        z = (p[2] + q[2] + r[2] + v[2]) / 4
      deepest = Math.min(deepest, network.closest(x, z, null, true).edge)
    },
  }
  for (const s of network.segments)
    for (const side of [-1, 1])
      drawSidewalk(b, s, side, {
        start: 0,
        stop: s.length,
        edgeOf: (t, o) => network.closest(s.x + s.dx * t - s.dz * o, s.z + s.dz * t + s.dx * o, s, true)?.edge ?? 100,
        lawnAt: () => null,
      })
  assert.ok(deepest > -0.05, String(deepest))
})

test('Las curvas de las esquinas miran hacia arriba', () => {
  const { segments } = streetNetwork([['A', 2, [[-40, 0], [0, 0], [40, 0]]], ['B', 2, [[0, 0], [0, 40]]]])
  const check = {
    face(p, q, r, v, color, w, h, flat) {
      if (flat) assert.ok((q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]) >= -1e-9)
    },
  }
  const curves = segments.flatMap((s) => s.corners.filter((corner) => corner.draw))
  assert.ok(curves.length >= 2)
  for (const { curve } of curves) paintCorner(curve, check, check)
})

test('El filtro de sombras estable reemplaza el filtro con ruido de esta versión de Three', () => {
  const original = T.ShaderChunk.shadowmap_pars_fragment
  assert.ok(steadyShadowFilter())
  assert.notEqual(T.ShaderChunk.shadowmap_pars_fragment, original)
  assert.ok(!steadyShadowFilter())
})

test('Casi todos los paraderos tienen nombre y recorridos', () => {
  const stops = Object.values(detail.stops)
  const complete = stops.filter(([name, , routes]) => name && routes.length)
  assert.ok(complete.length / stops.length > 0.9, `${complete.length} de ${stops.length}`)
})
