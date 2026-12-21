import { clamp, lerp, randomSource } from './drive.js'

export const timeScale = 100
export const skies = ['Automático', 'Despejado', 'Nublado', 'Lluvia']

const latitude = (-33.43 * Math.PI) / 180
export const seasons=['Automática','Verano','Otoño','Invierno','Primavera']
const solarNoon = 13.7
const presets = [null, { clouds: 0.08, rain: 0 }, { clouds: 0.82, rain: 0 }, { clouds: 1, rain: 0.85 }]

const smooth = (t) => t * t * (3 - 2 * t)
const ramp = (value, from, to) => smooth(clamp((value - from) / (to - from), 0, 1))

export function sunDirection(hour,season=1) {
  const declination=([-17,-20,8,20,-8][season]*Math.PI)/180
  const angle = ((hour - solarNoon) * Math.PI) / 12
  const up =
    Math.sin(latitude) * Math.sin(declination) + Math.cos(latitude) * Math.cos(declination) * Math.cos(angle)
  const north =
    Math.cos(latitude) * Math.sin(declination) - Math.sin(latitude) * Math.cos(declination) * Math.cos(angle)
  return { x: -Math.cos(declination) * Math.sin(angle), y: up, z: -north }
}

function forecast(hours) {
  const spell = 3.5
  const at = (i) => {
    const random = randomSource(i * 7919 + 13)
    random()
    return random()
  }
  const i = Math.floor(hours / spell)
  const t = smooth(hours / spell - i)
  const humidity = lerp(at(i), at(i + 1), t)
  return { clouds: ramp(humidity, 0.3, 0.75), rain: ramp(humidity, 0.72, 0.84) * 0.9 }
}

export function climate(saved = {}) {
  const state = {
    season:saved.season??0,
    get currentSeason(){return state.season||1+Math.floor(state.hours/72)%4},
    get smog(){
      const peak=Math.max(0,1-Math.abs(state.hour-9)/4,1-Math.abs(state.hour-18)/4)
      return (.08+(state.currentSeason===3?.27:.06)+peak*.26)*(1-state.wet)
    },
    hours: saved.hours ?? 9.5,
    sky: saved.sky ?? 0,
    clouds: 0,
    rain: 0,
    wet: 0,
    sun: null,
    daylight: 1,
    dark: 0,
    wind: 0,
    get hour() {
      return ((state.hours % 24) + 24) % 24
    },
    get clock() {
      const minutes = Math.floor(state.hour * 60)
      return (
        String(Math.floor(minutes / 60)).padStart(2, '0') +
        ':' +
        String((Math.floor(minutes / 10) * 10) % 60).padStart(2, '0')
      )
    },
    get label() {
      if (state.rain > 0.15) return 'Lluvia'
      if (state.clouds > 0.6) return 'Nublado'
      if (state.clouds > 0.28) return 'Parcial'
      return 'Despejado'
    },
  }
  function settle(rate, night) {
    const target = night ? { clouds: 0.1, rain: 0 } : (presets[state.sky] ?? forecast(state.hours))
    state.clouds = lerp(state.clouds, target.clouds, rate)
    state.rain = lerp(state.rain, target.rain, rate)
    state.sun = sunDirection(night ? 22.5 : state.hour,state.currentSeason)
    state.daylight = ramp(state.sun.y, -0.12, 0.22)
    state.dark = clamp(
      1 - ramp(state.sun.y, -0.06, 0.12) + state.rain * 0.4 * (1 - ramp(state.sun.y, 0.2, 0.6)),
      0,
      1,
    )
    const goal = state.rain > 0.12 ? 1 : 0
    state.wet = lerp(state.wet, goal, 1 - (1 - rate) ** (goal ? 0.5 : 0.08))
  }
  state.update = (dt, night = false) => {
    state.hours += (dt * timeScale) / 3600
    state.wind += dt
    settle(1 - Math.exp(-dt * 0.35), night)
  }
  state.choose = (sky) => {
    state.sky = sky
  }
  state.setHour = (hour) => {
    state.hours = Math.floor(state.hours / 24) * 24 + hour
    settle(1, false)
    state.wet = state.rain > 0.12 ? 1 : 0
  }
  settle(1, false)
  state.wet = state.rain > 0.12 ? 1 : 0
  return state
}
