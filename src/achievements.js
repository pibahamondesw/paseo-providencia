import { breeds } from './breeds.js'
import { circuits, murals } from './murals.js'

const km = (meters) => meters / 1000
const rushHour = (hour) => (hour >= 7.5 && hour < 9) || (hour >= 18 && hour < 20)

const seenOf = (stats, list) => list.filter(({ id }) => stats.murals.includes(id)).length

const muralTrophies = [
  ...Object.entries(circuits).map(([circuit, { name, where }]) => {
    const list = murals.filter((mural) => mural.circuit === circuit)
    return { id: `murals-${circuit}`, name, description: `Encuentra los murales de ${where}`, goal: list.length, progress: (s) => seenOf(s, list) }
  }),
  { id: 'murals', name: 'Museo a cielo abierto', description: 'Encuentra todos los murales. Algunos solo se ven mirando a los lados o hacia atrás', goal: murals.length, progress: (s) => seenOf(s, murals) },
]

export function catalog({ gameStations, dutyKinds, courses, topLevel }) {
  return [
    {
      id: 'dial',
      name: 'Dial completo',
      description: `Escucha cada radio del juego durante 2 minutos`,
      goal: gameStations.length,
      progress: (s) => gameStations.filter((name) => (s.radio[name] ?? 0) >= 120).length,
    },
    {
      id: 'faithful',
      name: 'Oyente fiel',
      description: 'Escucha 30 minutos una misma radio en vivo',
      goal: 30,
      unit: 'min',
      progress: (s) => Math.floor(Math.max(0, ...Object.values(s.live)) / 60),
    },
    {
      id: 'perfectExam',
      name: 'Examen perfecto',
      description: 'Aprueba el examen de conducir sin infracciones',
      goal: 1,
      progress: (s) => Number(s.perfectExam),
    },
    {
      id: 'comeback',
      name: 'Segunda oportunidad',
      description: 'Aprueba el examen después de haberlo reprobado',
      goal: 1,
      progress: (s) => Number(s.comeback),
    },
    {
      id: 'parallel',
      name: 'Paralelo de manual',
      description: 'Estaciona entre 15 y 35 cm de la solera en 3 maniobras o menos',
      goal: 1,
      progress: (s) => Number(s.neatParking),
    },
    {
      id: 'nightOwl',
      name: 'Noctámbulo',
      description: 'Termina todas las carreras nocturnas',
      goal: courses,
      progress: (s) => s.races.length,
    },
    {
      id: 'cleanRace',
      name: 'Sin una multa',
      description: 'Termina una carrera nocturna sin penalizaciones',
      goal: 1,
      progress: (s) => Number(s.cleanRace),
    },
    {
      id: 'shifts',
      name: 'Servidor público',
      description: 'Completa un servicio en cada tipo de turno',
      goal: dutyKinds,
      progress: (s) => s.duties.length,
    },
    {
      id: 'cleanRoute',
      name: 'Ruta limpia',
      description: 'Conduce 5 km seguidos en práctica sin infracciones ni choques',
      goal: 5,
      unit: 'km',
      progress: (s) => km(s.best.clean),
    },
    {
      id: 'seasons',
      name: 'Cuatro estaciones',
      description: 'Conduce 1 km en cada estación del año',
      goal: 4,
      progress: (s) => s.seasons.filter((meters) => meters >= 1000).length,
    },
    {
      id: 'rain',
      name: 'Bajo la lluvia',
      description: 'Conduce 3 km seguidos con lluvia sin chocar',
      goal: 3,
      unit: 'km',
      progress: (s) => km(s.best.rain),
    },
    {
      id: 'rush',
      name: 'Hora punta',
      description: 'Conduce 2 km seguidos en hora punta sin infracciones',
      goal: 2,
      unit: 'km',
      progress: (s) => km(s.best.rush),
    },
    {
      id: 'reserve',
      name: 'Al límite',
      description: 'Llega a cargar bencina con menos de 5 % en el estanque',
      goal: 1,
      progress: (s) => Number(s.lastDrop),
    },
    {
      id: 'explorer',
      name: 'Explorador',
      description: 'Recorre 40 calles distintas en modo libre',
      goal: 40,
      progress: (s) => s.streets.length,
    },
    {
      id: 'topLevel',
      name: 'Conductor experto',
      description: `Llega al nivel ${topLevel + 1}`,
      goal: 1,
      progress: (s) => Number(s.level >= topLevel),
    },
    {
      id: 'dogs',
      name: 'Amigo de los perritos',
      description: 'Encuentra todos los tipos de perritos de la ciudad',
      goal: breeds.length,
      progress: (s) => breeds.filter(({ name }) => s.dogs.includes(name)).length,
    },
    ...muralTrophies,
  ]
}

const fresh = () => ({
  radio: {},
  live: {},
  perfectExam: false,
  failedExam: false,
  comeback: false,
  neatParking: false,
  races: [],
  cleanRace: false,
  duties: [],
  seasons: [0, 0, 0, 0],
  streak: { clean: 0, rain: 0, rush: 0 },
  best: { clean: 0, rain: 0, rush: 0 },
  lastDrop: false,
  streets: [],
  murals: [],
  dogs: [],
  level: 0,
})

export function achievementTracker(list, saved = {}, onUnlock = () => {}) {
  const base = fresh()
  const stats = { ...base, ...saved.stats, streak: { ...base.streak, ...saved.stats?.streak }, best: { ...base.best, ...saved.stats?.best } }
  const unlocked = { ...saved.unlocked }
  let previous = null

  function check() {
    for (const item of list) {
      if (unlocked[item.id] || item.progress(stats) < item.goal) continue
      unlocked[item.id] = Date.now()
      onUnlock(item)
    }
  }
  const add = (array, value) => array.includes(value) || array.push(value)
  function extend(name, meters, keep) {
    stats.streak[name] = keep ? stats.streak[name] + meters : 0
    stats.best[name] = Math.max(stats.best[name], stats.streak[name])
  }

  return {
    list,
    stats,
    unlocked,
    drive({ meters, seconds, mode, mistakes, damage, season, raining, hour, street, level, station, live }) {
      const fault = previous && mistakes > previous.mistakes && previous.mode === mode
      const crash = previous && damage > previous.damage
      previous = { mistakes, damage, mode }
      stats.level = Math.max(stats.level, level)
      if (station) {
        const bucket = live ? stats.live : stats.radio
        bucket[station] = (bucket[station] ?? 0) + seconds
      }
      if (mode === 'practice') {
        extend('clean', meters, !fault && !crash)
        extend('rush', meters, rushHour(hour) && !fault)
      } else extend('clean', 0, !fault && !crash && stats.streak.clean > 0)
      extend('rain', meters, raining && !crash)
      if (season >= 1 && season <= 4) stats.seasons[season - 1] += meters
      if (mode === 'free' && street && meters > 0) add(stats.streets, street)
      check()
    },
    exam({ passed, marks, errors }) {
      if (!passed) stats.failedExam = true
      else {
        if (marks === 100 && !errors.length) stats.perfectExam = true
        if (stats.failedExam) stats.comeback = true
      }
      check()
    },
    parked({ curb, moves }) {
      if (curb >= 15 && curb <= 35 && moves <= 3) stats.neatParking = true
      check()
    },
    refueled(fuel) {
      if (fuel < 5) stats.lastDrop = true
      check()
    },
    raced({ index, penalty }) {
      add(stats.races, index)
      if (!penalty) stats.cleanRace = true
      check()
    },
    spottedDog(name) {
      add(stats.dogs, name)
      check()
    },
    spotted(mural) {
      add(stats.murals, mural)
      check()
    },
    served(kind) {
      add(stats.duties, kind)
      check()
    },
    snapshot: () => ({ stats, unlocked }),
  }
}
