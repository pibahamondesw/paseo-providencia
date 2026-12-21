import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { wiperMotion } from '../src/cockpit.js'
import { beetle } from '../src/beetle.js'

test('El barrido es continuo aunque la lluvia cambie y termina en reposo', () => {
  const step = wiperMotion()
  const park = step(0, 0)
  let last = park,
    peak = park
  for (let i = 0; i < 500; i++) {
    const a = step(0.01, i < 160 ? 0.9 : i < 225 ? 0.4 : 0)
    assert.ok(Math.abs(a - last) < 0.043)
    assert.ok(a >= park)
    last = a
    peak = Math.max(peak, a)
  }
  assert.ok(peak > 0.18 && peak < 0.22)
  assert.equal(last, park)
})

test('Con llovizna hay pausa entre barridos y con lluvia fuerte no superan 48 ciclos por minuto', () => {
  for (const rain of [0.2, 1]) {
    const step = wiperMotion()
    let cycles = 0,
      last = step(0, 0)
    for (let i = 0; i < 3600; i++) {
      const a = step(1 / 60, rain)
      if (last < 0 && a >= 0) cycles++
      last = a
    }
    assert.ok(rain === 1 ? cycles >= 46 && cycles <= 48 : cycles >= 14 && cycles <= 18)
  }
})

test('El cielo interior opaco cubre de lado a lado la cabina', (t) => {
  const context = new Proxy({}, { get: () => () => context })
  const original = globalThis.document
  globalThis.document = { createElement: () => ({ getContext: () => context }) }
  t.after(() => {
    if (original) globalThis.document = original
    else delete globalThis.document
  })
  const roof = beetle().group.getObjectByName('headliner')
  assert.equal(roof.material.transparent, false)
  assert.equal(roof.material.opacity, 1)
  assert.equal(roof.material.depthWrite, true)
  for (const x of [-0.54, -0.37, 0, 0.37, 0.54])
    for (const z of [-0.42, 0.3, 1.07]) {
      const ray = new T.Raycaster(new T.Vector3(x, 1.27, z), new T.Vector3(0, 1, 0))
      assert.ok(ray.intersectObject(roof).length)
    }
})
