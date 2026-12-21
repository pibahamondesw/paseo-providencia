import test from 'node:test'
import assert from 'node:assert/strict'
import { voiceFor } from '../src/voices.js'

const mac = ['Eddy', 'Flo', 'Grandma', 'Grandpa', 'Paulina', 'Reed', 'Rocko', 'Sandy', 'Shelley'].map((name) => ({ name, lang: 'es-MX' }))
mac.push({ name: 'Mónica', lang: 'es-ES' }, { name: 'Samantha', lang: 'en-US' })
const people = ['child', 'teen', 'adult', 'mature', 'senior'].flatMap((age) => [true, false].map((female) => ({ age, female })))

test('Cada edad y género grita con una voz en español acorde', () => {
  const name = (person) => voiceFor({ ...person, seed: 4 }, mac).voice.name
  assert.equal(name({ age: 'senior', female: false }).match(/Grandpa|Rocko/)?.length, 1)
  assert.match(name({ age: 'adult', female: true }), /Paulina|Shelley|Mónica|Sandy/)
  assert.match(name({ age: 'adult', female: false }), /Reed|Eddy|Rocko/)
  for (const person of people) assert.notEqual(name(person), 'Samantha')
})

test('Con una sola voz instalada el tono igual distingue a las personas', () => {
  const single = [{ name: 'Paulina', lang: 'es-MX' }]
  const pitch = (person) => voiceFor({ ...person, seed: 4 }, single).pitch
  assert.ok(pitch({ age: 'child', female: true }) > pitch({ age: 'adult', female: true }))
  assert.ok(pitch({ age: 'adult', female: true }) > pitch({ age: 'adult', female: false }))
  assert.ok(pitch({ age: 'adult', female: false }) > pitch({ age: 'senior', female: false }))
})

test('Dos personas parecidas no suenan idénticas y sin voces no falla', () => {
  const said = new Set(Array.from({ length: 12 }, (_, seed) => voiceFor({ age: 'adult', female: true, seed }, mac).pitch.toFixed(3)))
  assert.ok(said.size > 8)
  assert.equal(voiceFor({ age: 'adult', female: true }, []).voice, null)
})
