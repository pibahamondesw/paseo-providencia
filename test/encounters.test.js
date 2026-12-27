import test from 'node:test'
import assert from 'node:assert/strict'
import { stroll, walker } from '../src/people.js'
import { angle, streetNetwork } from '../src/drive.js'
import { distance } from '../src/rules.js'

const car = { x: 500, z: 500, dx: 0, dz: -1, speed: 0, drift: 0 }
const dt = 1 / 30
const path = [
  { x: 0, z: 0 },
  { x: 60, z: 0 },
]
const someone = (options) => walker(path, { velocity: 1.2, motion: 1, keepRight: 0.25, seed: 3, ...options })

function walkTogether(people, seconds) {
  const seen = { closest: Infinity, sideways: 0, misaligned: 0, jolt: 0 }
  const last = people.map(() => 0)
  for (let time = 0; time < seconds; time += dt) {
    people.forEach((person, i) => {
      const { x, z } = person
      stroll(person, dt, { car, time, peers: people })
      const [u, v] = [(person.x - x) / dt, (person.z - z) / dt]
      seen.sideways = Math.max(seen.sideways, Math.abs(v))
      seen.jolt = Math.max(seen.jolt, Math.abs(v - last[i]) / dt)
      last[i] = v
      if (time > 1 && Math.hypot(u, v) > 0.4) seen.misaligned = Math.max(seen.misaligned, Math.abs(angle(Math.atan2(u, -v) - person.yaw)))
    })
    seen.closest = Math.min(seen.closest, distance(...people))
  }
  return seen
}

test('Dos personas que se cruzan se esquivan con anticipación y sin deslizarse de lado', () => {
  for (const shift of [-0.2, 0.05, 0.25, 0.5]) {
    const people = [someone({ travelled: 10, keepRight: 0 }), someone({ travelled: 34, direction: -1, keepRight: shift, seed: 8 })]
    const { closest, sideways, misaligned, jolt } = walkTogether(people, 16)
    assert.ok(closest > 0.55, `pasaron a ${closest} m`)
    assert.ok(sideways < 0.55, `se corrieron a ${sideways} m/s`)
    assert.ok(jolt < 2.5, `tirón de ${jolt} m/s²`)
    assert.ok(misaligned < 0.3, `caminaron ladeadas ${misaligned} rad`)
    assert.ok(people[0].x > 25 && people[1].x < 22)
  }
})

test('Quien camina más rápido adelanta sin atravesar a la otra persona', () => {
  const people = [someone({ travelled: 6, speed: 1.6 }), someone({ travelled: 12, speed: 0.75, velocity: 0.75, seed: 8 })]
  const { closest, misaligned } = walkTogether(people, 22)
  assert.ok(closest > 0.5, `pasó a ${closest} m`)
  assert.ok(misaligned < 0.3)
  assert.ok(people[0].x > people[1].x + 2)
})

test('Un auto detenido junto a alguien no lo empuja de golpe', () => {
  const person = someone({ travelled: 10 })
  const obstacle = { ...car, x: 12, z: 0.8, dx: 1, dz: 0 }
  for (let time = 0; time < 6; time += dt) {
    const { x, z } = person
    stroll(person, dt, { car: obstacle, time })
    assert.ok(Math.hypot(person.x - x, person.z - z) < 3.4 * dt)
  }
})

test('Los peatones rodean a la patrulla estacionada junto a la solera', () => {
  const network = streetNetwork([['Prueba', 2, [[0, 0], [120, 0]]]])
  const [s] = network.segments
  const sidewalk = { s, side: 1, path: [{ x: 5, z: s.width + 0.98 }, { x: 115, z: s.width + 0.98 }], legs: [0, 110], length: 110, ends: [null, null] }
  const walkways = { beyond: () => null, crossings: () => [], near: () => null }
  const patrol = { x: 60, z: s.width + 0.72, dx: 1, dz: 0, police: true }
  for (const direction of [1, -1]) {
    const person = walker(sidewalk.path, { walkways, sidewalk, direction, travelled: direction > 0 ? 35 : 75, keepRight: 0.25, seed: 5, nextStop: 1e9 })
    for (let time = 0; time < 45; time += dt) {
      const { x, z } = person
      stroll(person, dt, { car: { ...car, x: 60, z: 60 }, time, parked: [patrol] })
      if (Math.abs(person.x - patrol.x) < 2.5) assert.ok(person.z - patrol.z > 0.97 + 0.25, `rozó la patrulla a ${person.z - patrol.z}`)
      assert.ok(person.z < s.width + 3.1)
      assert.ok(Math.hypot(person.x - x, person.z - z) < 2.5 * dt, `avanzó a ${Math.hypot(person.x - x, person.z - z) / dt} m/s en x=${person.x}`)
    }
    assert.ok(direction > 0 ? person.x > 65 : person.x < 55)
  }
})
