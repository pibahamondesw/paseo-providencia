import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { catalog } from '../src/achievements.js'
import { celebration, medal, trophyPaints } from '../src/trophies.js'
import { glyphs, trophyArt } from '../src/trophy-art.js'

const ids = catalog({ gameStations: [], dutyKinds: 4, courses: 3, topLevel: 6 }).map(({ id }) => id)
const styles = readFileSync(new URL('../src/trophies.css', import.meta.url), 'utf8')

test('Cada logro tiene su propio trofeo', () => {
  assert.deepEqual(Object.keys(trophyArt).sort(), [...ids].sort())
  assert.equal(new Set(ids.map((id) => JSON.stringify(trophyArt[id].parts))).size, ids.length)
})

test('Los trofeos solo usan pinturas, movimientos y confeti que existen', () => {
  const painted = new Set([...trophyPaints().matchAll(/ id="([^"]+)"/g)].map(([, id]) => id))
  const animated = new Set([...styles.matchAll(/@keyframes trophy-(\w+)/g)].map(([, name]) => name))
  for (const id of ids) {
    for (const [, paint] of celebration(id).matchAll(/url\(#([^)]+)\)/g)) assert.ok(painted.has(paint), `${id}: ${paint}`)
    for (const { enter, loop } of trophyArt[id].parts)
      for (const motion of [enter, loop].filter(Boolean)) assert.ok(animated.has(motion), `${id}: ${motion}`)
    for (const glyph of trophyArt[id].confetti) assert.ok(glyphs[glyph], `${id}: ${glyph}`)
    assert.doesNotMatch(celebration(id), /undefined|NaN/)
  }
})

test('La vista de logros muestra el trofeo sin los efectos de la celebración', () => {
  assert.doesNotMatch(medal('dogs'), /confetti|rays|sparkle|gleam/)
  assert.match(celebration('dogs'), /confetti/)
})
