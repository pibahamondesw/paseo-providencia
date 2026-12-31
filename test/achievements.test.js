import test from 'node:test'
import assert from 'node:assert/strict'
import { achievementTracker, catalog } from '../src/achievements.js'
import { breeds } from '../src/breeds.js'
import { profileStore } from '../src/profiles.js'

const list = catalog({ gameStations: ['Radio Mapocho 94.3', 'Rock Pocuro 97.1'], dutyKinds: 4, courses: 3, topLevel: 6 })
const ride = (overrides = {}) => ({
  meters: 0, seconds: 1, mode: 'practice', mistakes: 0, damage: 0, season: 1, raining: false, hour: 12, street: 'Girardi', level: 0, station: null, live: false, ...overrides,
})

test('Las radios del juego cuentan solo después de dos minutos cada una', () => {
  const unlocked = []
  const tracker = achievementTracker(list, {}, (item) => unlocked.push(item.id))
  for (let i = 0; i < 119; i++) tracker.drive(ride({ station: 'Radio Mapocho 94.3' }))
  for (let i = 0; i < 200; i++) tracker.drive(ride({ station: 'Rock Pocuro 97.1' }))
  assert.ok(!unlocked.includes('dial'))
  tracker.drive(ride({ station: 'Radio Mapocho 94.3' }))
  assert.ok(unlocked.includes('dial'))
})

test('Una infracción o un choque reinicia la ruta limpia', () => {
  const tracker = achievementTracker(list)
  for (let i = 0; i < 40; i++) tracker.drive(ride({ meters: 100 }))
  tracker.drive(ride({ meters: 10, mistakes: 1 }))
  for (let i = 0; i < 40; i++) tracker.drive(ride({ meters: 100, mistakes: 1 }))
  assert.ok(!tracker.unlocked.cleanRoute)
  tracker.drive(ride({ meters: 10, mistakes: 1, damage: 5 }))
  assert.equal(tracker.stats.streak.clean, 0)
  for (let i = 0; i < 51; i++) tracker.drive(ride({ meters: 100, mistakes: 1, damage: 5 }))
  assert.ok(tracker.unlocked.cleanRoute)
})

test('Segunda oportunidad exige reprobar antes y se conserva al guardar', () => {
  const tracker = achievementTracker(list)
  tracker.exam({ passed: true, marks: 90, errors: [{}] })
  assert.ok(!tracker.unlocked.comeback)
  tracker.exam({ passed: false, marks: 60, errors: [{}] })
  tracker.exam({ passed: true, marks: 85, errors: [{}] })
  assert.ok(tracker.unlocked.comeback)
  const restored = achievementTracker(list, JSON.parse(JSON.stringify(tracker.snapshot())))
  assert.ok(restored.unlocked.comeback && restored.stats.failedExam)
})

test('Cada perfil guarda su avance en su propia clave', () => {
  const memory = new Map()
  const storage = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v), removeItem: (k) => memory.delete(k) }
  const profiles = profileStore(storage)
  assert.equal(profiles.storageKey(), 'providencia.practice.v1')
  const id = profiles.create('  Sofía  ')
  assert.equal(profiles.active, id)
  assert.equal(profiles.list.at(-1).name, 'Sofía')
  assert.notEqual(profiles.storageKey(), 'providencia.practice.v1')
  storage.setItem(profiles.storageKey(), '{}')
  profiles.remove(id)
  assert.equal(profiles.active, 'principal')
  assert.equal(memory.has('providencia.practice.v1:' + id), false)
})

test('Cada tipo de perro cuenta una vez y el último desbloquea el logro al retomar la partida', () => {
  const trophy = list.find((item) => item.id === 'dogs')
  const tracker = achievementTracker(list, { stats: { murals: [] } })
  tracker.spottedDog(breeds[0].name)
  tracker.spottedDog(breeds[0].name)
  assert.equal(trophy.progress(tracker.stats), 1)
  const unlocked = []
  const resumed = achievementTracker(list, JSON.parse(JSON.stringify(tracker.snapshot())), (item) => unlocked.push(item.id))
  for (const breed of breeds.slice(1, -1)) resumed.spottedDog(breed.name)
  assert.equal(trophy.progress(resumed.stats), trophy.goal - 1)
  assert.deepEqual(unlocked, [])
  resumed.spottedDog(breeds.at(-1).name)
  resumed.spottedDog(breeds.at(-1).name)
  assert.deepEqual(unlocked, ['dogs'])
})
