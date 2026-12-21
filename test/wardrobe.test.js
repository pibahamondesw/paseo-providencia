import test from 'node:test'
import assert from 'node:assert/strict'
import { persona } from '../src/persona.js'
import { dressFor, fabrics, patterns } from '../src/wardrobe.js'

const crowd = (season) => {
  dressFor(season)
  return Array.from({ length: 300 }, (_, i) => persona({ seed: i * 1.37 + 0.5 }))
}

test('La ropa cambia con la estación', () => {
  const share = (people, wears) => people.filter(wears).length / people.length
  const [summer, winter] = [crowd(1), crowd(3)]
  assert.ok(share(summer, (p) => p.garment === 'shorts') > share(winter, (p) => p.garment === 'shorts'))
  assert.ok(share(winter, (p) => p.sleeve >= 1) > 0.9)
  assert.equal(share(summer, (p) => p.coat || p.scarf), 0)
})

test('Las prendas son variadas y dibujables', () => {
  for (const season of [1, 2, 3, 4]) {
    const people = crowd(season)
    for (const p of people) {
      assert.ok(['trousers', 'shorts', 'skirt', 'dress'].includes(p.garment), p.garment)
      assert.ok((p.pattern ?? 'plain') in patterns)
      assert.ok((p.fabric ?? 'cloth') in fabrics)
      for (const color of [p.top, p.bottom ?? p.top, p.shoes]) assert.ok(Number.isInteger(color))
    }
    const outfits = new Set(people.map((p) => [p.garment, p.pattern, p.top, p.bottom, p.layer].join()))
    assert.ok(outfits.size > 180, String(outfits.size))
  }
})
