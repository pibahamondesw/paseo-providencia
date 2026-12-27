import { angle, clamp, lerp } from './drive.js'

const strideUnits = 5
const comfortable = 1.3
const blended = ['reach', 'stance', 'lift', 'arms', 'elbow', 'lean', 'width', 'sway', 'toeOut']

export const newTread = () => ({ phase: 0, speed: 0, run: 0 })

function measureSpeed(tread, step, yaw, time) {
  const dt = time - (tread.time ?? time)
  const travel = (step - (tread.step ?? step)) / strideUnits
  const turning = Math.abs(angle(yaw - (tread.yaw ?? yaw))) * 0.16
  Object.assign(tread, { step, yaw, time })
  if (dt <= 0 || dt > 0.5 || Math.abs(travel) > 1.5) return 0
  const pace = (Math.abs(travel) + turning) / dt
  tread.speed += (pace - tread.speed) * (1 - Math.exp(-dt * 11))
  const runs = tread.speed > (tread.run > 0.5 ? 1.9 : 2.25)
  tread.run += clamp(Number(runs) - tread.run, -dt * 2.6, dt * 2.6)
  return tread.speed * dt
}

function gaitAtSpeed({ gait, sprint }, { run }) {
  if (!run) return { ...gait }
  const mixed = { ...gait, crouch: (gait.crouch ?? 0) * (1 - run) }
  for (const key of blended) mixed[key] = lerp(gait[key] ?? 0, sprint[key] ?? gait[key] ?? 0, run)
  return mixed
}

export function strideFor(tread, look, { step, yaw, time }) {
  const travel = measureSpeed(tread, step, yaw, time)
  const gait = gaitAtSpeed(look, tread)
  const pace = lerp(comfortable * (gait.crouch > 0.1 ? 0.62 : 1), 2.9, tread.run) * Math.sqrt(look.height)
  const extension = clamp(Math.sqrt(tread.speed / pace), 0, 1.16)
  if (extension > 0.02) {
    const strideLength = (2 * gait.reach * extension * look.height) / gait.stance
    tread.phase += (travel / strideLength) * Math.PI * 2
  }
  gait.reach *= Math.max(1, extension)
  return { angle: tread.phase, amount: extension < 0.08 ? 0 : Math.min(1, extension), gait }
}
