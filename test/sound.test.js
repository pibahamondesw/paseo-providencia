import test from 'node:test'
import assert from 'node:assert/strict'
import { toggleSignal } from '../src/drive.js'
import { signalRelay } from '../src/sound.js'

function recorder() {
  const played = []
  const relay = signalRelay({
    sampleRate: 44100,
    createBuffer: (_, length) => {
      const samples = new Float32Array(length)
      return { getChannelData: () => samples }
    },
    createBufferSource: () => ({
      connect() {},
      start() { played.push(this) },
      stop() { this.stopped = true },
    }),
  })
  return { played, relay }
}

test('Cada destello tiene un clic al encender y otro al apagar, incluso con los dos lados', () => {
  for (const direction of [-1, 1, 2]) {
    const { played, relay } = recorder()
    const car = { signal: 0 }
    relay(car, true)
    toggleSignal(car, direction)
    for (const t of [0, 0.1, 0.35, 0.36, 0.6, 0.01]) {
      car.blinkTime = t
      relay(car, true)
    }
    assert.equal(played.length, 3)
    assert.notEqual(played[0].buffer, played[1].buffer)
    assert.equal(played[0].buffer, played[2].buffer)
    for (const { buffer } of played) {
      const samples = buffer.getChannelData(0)
      assert.ok(samples.some((v) => Math.abs(v) > 0.08))
      assert.ok(Math.abs(samples.at(-1)) < 0.001)
    }
    toggleSignal(car, direction)
    relay(car, true)
    assert.equal(played[3].buffer, played[1].buffer)
  }
})

test('Silenciar o pausar interrumpe el sonido y no acumula clics pendientes', () => {
  const { played, relay } = recorder()
  const car = { signal: 2, blinkTime: 0 }
  relay(car, true)
  relay(car, false)
  assert.ok(played[0].stopped)
  car.blinkTime = 0.4
  relay(car, false)
  relay(car, true)
  assert.equal(played.length, 1)
  car.blinkTime = 0.01
  relay(car, true)
  assert.equal(played.length, 2)
})
