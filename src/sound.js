import { distance } from './rules.js'
import { blinking } from './drive.js'
import { services } from './services.js'
import { voiceFor } from './voices.js'

const engineVoices = 3
const sirenPitch = {
  wail: (t) => 620 + 420 * (0.5 - 0.5 * Math.cos(t * 1.5)),
  yelp: (t) => 650 + 600 * ((t * 3.1) % 1),
  horn: (t) => (t % 1.1 < 0.55 ? 435 : 580),
}

export function signalRelay(context) {
  function click(pitch) {
    const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * 0.065), context.sampleRate)
    const samples = buffer.getChannelData(0)
    for (let i = 0; i < samples.length; i++) {
      const t = i / context.sampleRate
      const phase = 2 * Math.PI * pitch * t
      const snap = (Math.random() - 0.5) * Math.exp(-650 * t)
      const ring = (Math.sin(phase) + 0.5 * Math.sin(2.24 * phase)) * Math.exp(-135 * t)
      samples[i] = 0.34 * snap + 0.15 * ring
    }
    return buffer
  }
  const high = click(1120), low = click(760)
  let last = 0, source
  return (car, audible) => {
    const lamp = blinking(car, 1) || blinking(car, -1) ? car.signal : 0
    const changed = lamp !== last
    last = lamp
    if (!audible) {
      source?.stop()
      source = null
    } else if (changed) {
      source = context.createBufferSource()
      source.buffer = lamp ? high : low
      source.connect(context.destination)
      source.start()
    }
  }
}

export function soundscape(car) {
  let context, engine, engineGain, skidGain, rainGain, waterGain, siren, voices, reported, hornGain, relay
  let heardUntil = 0,
    thuds = 0,
    audible = false

  function oscillatorThrough(node, type, frequency) {
    const oscillator = context.createOscillator()
    if (type) oscillator.type = type
    oscillator.frequency.value = frequency
    oscillator.connect(node)
    oscillator.start()
    return oscillator
  }
  function silentGain(destination = context.destination) {
    const gain = context.createGain()
    gain.gain.value = 0
    gain.connect(destination)
    return gain
  }
  function placed({ x, z }) {
    const panner = context.createPanner()
    panner.distanceModel = 'inverse'
    panner.refDistance = 5
    panner.rolloffFactor = 1.3
    panner.positionX.value = x
    panner.positionY.value = 1
    panner.positionZ.value = z
    panner.connect(context.destination)
    return panner
  }
  function noiseBuffer(seconds, decay) {
    const buffer = context.createBuffer(1, Math.round(context.sampleRate * seconds), context.sampleRate)
    const samples = buffer.getChannelData(0)
    for (let i = 0; i < samples.length; i++)
      samples[i] = (Math.random() - 0.5) * Math.exp((-decay * i) / samples.length)
    return buffer
  }
  function hissing(frequency, type) {
    const gain = silentGain()
    const filter = context.createBiquadFilter()
    filter.type = type
    filter.frequency.value = frequency
    const source = context.createBufferSource()
    source.buffer = noiseBuffer(2.3, 0)
    source.loop = true
    source.connect(filter).connect(gain)
    source.start()
    return gain
  }
  function playSiren(world, now) {
    const guest = world.guests.find((a) => a.speed > 0.5)
    const pitch = car.siren ? sirenPitch[services[car.service]?.siren] : guest && sirenPitch.horn
    siren.gain.gain.setTargetAtTime(pitch ? (car.siren ? 0.05 : 0.02) : 0, now, 0.08)
    if (pitch) siren.tone.frequency.setTargetAtTime(pitch(world.time), now, 0.012)
  }
  function start() {
    context = new AudioContext()
    relay = signalRelay(context)
    engineGain = silentGain()
    engine = oscillatorThrough(engineGain, null, 42)
    const tones = [0, 0.75, 0.12, 0.27, 0.07, 0.14, 0.05, 0.06, 0.03, 0.032]
    engine.setPeriodicWave(
      context.createPeriodicWave(new Float32Array(tones.length), Float32Array.from(tones)),
    )
    skidGain = silentGain()
    const screech = context.createBiquadFilter()
    screech.type = 'bandpass'
    screech.frequency.value = 1150
    screech.Q.value = 5
    screech.connect(skidGain)
    const rubber = context.createBufferSource()
    rubber.buffer = noiseBuffer(1.7, 0)
    rubber.loop = true
    rubber.connect(screech)
    rubber.start()
    rainGain = hissing(2600, 'highpass')
    waterGain = hissing(1500, 'bandpass')
    const gain = silentGain()
    siren = { gain, tone: oscillatorThrough(gain, 'sawtooth', 620) }
    hornGain = silentGain()
    const muffle = context.createBiquadFilter()
    muffle.frequency.value = 2400
    muffle.connect(hornGain)
    for (const frequency of [392, 494]) oscillatorThrough(muffle, 'square', frequency)
    voices = Array.from({ length: engineVoices }, () => {
      const panner = placed(car)
      const gain = silentGain(panner)
      return { panner, gain, motor: oscillatorThrough(gain, 'triangle', 55) }
    })
  }
  function burst(spot, { seconds, decay, frequency, loudness }) {
    const source = context.createBufferSource()
    source.buffer = noiseBuffer(seconds, decay)
    const filter = context.createBiquadFilter()
    filter.frequency.value = frequency
    const gain = context.createGain()
    gain.gain.value = loudness
    source.connect(filter).connect(gain).connect(placed(spot))
    source.start()
  }
  function horn(event) {
    const gain = silentGain(placed(event))
    const now = context.currentTime
    const base = event.heavy ? 185 : 330 + event.pitch * 110
    const tones = [base, base * 1.26].map((frequency) => oscillatorThrough(gain, 'sawtooth', frequency))
    gain.gain.setTargetAtTime(0.16, now, 0.012)
    gain.gain.setTargetAtTime(0, now + event.length, 0.03)
    for (const tone of tones) tone.stop(now + event.length + 0.3)
  }
  window.speechSynthesis?.getVoices()
  function shout(text, spot) {
    if (!window.speechSynthesis || distance(spot, car) > 30) return
    const voice = new SpeechSynthesisUtterance(text)
    const { voice: speaker, pitch, rate } = voiceFor(spot.speaker, window.speechSynthesis.getVoices())
    voice.lang = speaker?.lang ?? 'es-CL'
    if (speaker) voice.voice = speaker
    Object.assign(voice, { pitch, rate })
    voice.volume = 1 - distance(spot, car) / 40
    window.speechSynthesis.speak(voice)
  }
  function play(event) {
    if (event.type === 'horn') horn(event)
    else if (event.type === 'poncho') shout('¡Poncho!', event)
    else if (event.type === 'shot') burst(event, { seconds: 0.32, decay: 11, frequency: 5200, loudness: 1.5 })
    else if (event.type === 'clatter')
      burst(event, { seconds: 0.3, decay: 8, frequency: 3200, loudness: 0.5 })
    else
      burst(event, {
        seconds: 0.45,
        decay: 6,
        frequency: 500 + Math.min(1400, event.force * 90),
        loudness: Math.min(1.6, 0.25 + event.force * 0.1),
      })
  }
  function announcePatrol(world) {
    if (world.patrol && reported !== world.patrol && window.speechSynthesis) {
      const voice = new SpeechSynthesisUtterance('Policía reportada más adelante')
      voice.lang = 'es-CL'
      window.speechSynthesis.speak(voice)
      reported = world.patrol
    }
    if (reported && distance(reported, car) > 200) reported = null
  }
  function listen() {
    const { listener } = context
    if (!listener.positionX) return
    listener.positionX.value = car.x
    listener.positionY.value = 1.2
    listener.positionZ.value = car.z
    listener.forwardX.value = Math.sin(car.yaw)
    listener.forwardY.value = 0
    listener.forwardZ.value = -Math.cos(car.yaw)
  }
  function playTraffic(world, now) {
    const nearby = world.cars
      .filter((a) => !a.bike && distance(a, car) < 45)
      .sort((a, b) => distance(a, car) - distance(b, car))
    voices.forEach(({ panner, gain, motor }, i) => {
      const a = nearby[i]
      gain.gain.setTargetAtTime(a ? 0.11 + a.speed * 0.006 : 0, now, 0.15)
      if (!a) return
      panner.positionX.setTargetAtTime(a.x, now, 0.05)
      panner.positionZ.setTargetAtTime(a.z, now, 0.05)
      motor.frequency.setTargetAtTime((a.bus ? 38 : a.motorcycle ? 92 : 55) + a.speed * 5, now, 0.12)
    })
  }
  function hush() {
    relay(car, false)
    const now = context.currentTime
    for (const gain of [
      engineGain,
      skidGain,
      rainGain,
      waterGain,
      siren.gain,
      hornGain,
      ...voices.map((voice) => voice.gain),
    ])
      gain.gain.setTargetAtTime(0, now, 0.04)
  }
  document.addEventListener('visibilitychange', () => {
    if (context && document.hidden) hush()
  })
  return {
    toggle(enabled) {
      if (!context) start()
      audible = enabled
      if (enabled) context.resume()
      else {
        relay(car, false)
        context.suspend()
        window.speechSynthesis?.cancel()
      }
    },
    update(world, paused) {
      const fresh = world.sounds.filter((event) => event.time > heardUntil || event.time < heardUntil - 5)
      heardUntil = world.time
      const thudded = (car.thud || 0) !== thuds
      thuds = car.thud || 0
      relay?.(car, audible && !paused && !document.hidden && context.state === 'running')
      if (!context || !audible) return
      if (paused || document.hidden) {
        hush()
        context.suspend()
        return
      }
      if (context.state !== 'running') {
        context.resume()
        return
      }
      const now = context.currentTime
      listen()
      announcePatrol(world)
      fresh.forEach(play)
      if (thudded) burst(car, { seconds: 0.2, decay: 7, frequency: 190, loudness: 0.9 })
      playTraffic(world, now)
      playSiren(world, now)
      rainGain.gain.setTargetAtTime((world.weather?.rain ?? 0) * 0.13, now, 0.6)
      waterGain.gain.setTargetAtTime(car.spraying ? 0.35 : world.forecourt?.service?.phase === 'fill' ? 0.09 : 0, now, 0.1)
      const speed = Math.abs(car.speed)
      engine.frequency.setTargetAtTime(42 + Math.min(speed, 6) * 7 + (speed % 7) * 6, now, 0.12)
      engineGain.gain.setTargetAtTime(0.069 + speed * 0.003, now, 0.08)
      hornGain.gain.setTargetAtTime(car.honking ? 0.07 : 0, now, 0.012)
      skidGain.gain.setTargetAtTime(car.skid && !car.onGrass ? 0.9 : 0, now, 0.05)
    },
  }
}
