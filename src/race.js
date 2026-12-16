import { across, along } from './rules.js'

export const courses = [
  { name: 'Los Leones', length: '845 m', stops: [0, 1], level: 1 },
  { name: 'Pedro de Valdivia', length: '2,1 km', stops: [0, 2, 3], level: 2 },
  { name: 'Parque Balmaceda', length: '2,6 km', stops: [0, 7, 9], level: 3 },
]

export function clock(seconds) {
  const tenths = Math.floor(seconds * 10)
  return (
    Math.floor(tenths / 600) +
    ':' +
    String(Math.floor(tenths / 10) % 60).padStart(2, '0') +
    ',' +
    (tenths % 10)
  )
}

export function timeTrial(index, state, best) {
  const course = courses[index]
  const startMistakes = state.mistakes
  const trial = {
    index,
    course,
    best,
    gate: 0,
    countdown: 3,
    elapsed: 0,
    finished: false,
    repairs: 0,
    get penalty() {
      return (state.mistakes - startMistakes) * 3 + this.repairs * 5
    },
    get total() {
      return this.elapsed + this.penalty
    },
    get last() {
      return this.gate === course.stops.length - 1
    },
    tick(dt) {
      if (this.finished) return 0
      const waiting = Math.min(this.countdown, dt)
      this.countdown -= waiting
      this.elapsed += dt - waiting
      return dt - waiting
    },
    cross(before, car, target) {
      if (this.countdown > 0 || this.finished || car.speed <= 0 || car.wrongWay) return false
      const line = { ...target, dx: target.s.dx, dz: target.s.dz }
      if (Math.abs(across(line, car)) > target.s.width + 0.6) return false
      const direction = target.s.oneWay || Math.sign(car.dx * line.dx + car.dz * line.dz)
      if (!direction || along(line, before) * direction >= 0 || along(line, car) * direction < 0) return false
      if (this.last) {
        this.finished = true
        this.record = !best || this.total < best
      } else this.gate++
      return true
    },
  }
  return trial
}
