import {outing,consumption} from './outing.js'
import { busStops } from './transit.js'
import { elevation, slope } from './terrain.js'
import * as T from 'three'
import { timeTrial } from './race.js'
import { practice } from './practice.js'
import { collectionPose } from './shops.js'
import { navigation, scheduleOffset } from './navigation.js'
import { streetRules } from './rules.js'
import { traffic } from './traffic.js'
import { neighborhood } from './neighborhood.js'
import { along, distance, point } from './rules.js'
import { drive, angle, spawn, streetNetwork, perspective } from './drive.js'
import { mirrors } from './mirrors.js'
import { beetle } from './beetle.js'
import { cityPlaces } from './places.js'
import { city } from './city.js'
import { skyline } from './skyline.js'
import { skidmarks } from './skidmarks.js'
import { landscape } from './sky.js'
import { hud, controls } from './hud.js'
import { climate } from './climate.js'
import { ownCoat } from './wetcoat.js'
import { underCanopy } from './stations.js'
import { rainfall, setShelter } from './rain.js'
import { steadyShadowFilter } from './shadows.js'
import { wetStreets } from './reflection.js'
import { droplets } from './droplets.js'
import { splashes } from './splashes.js'
import { dispatch, equip } from './services.js'
import { serviceGarage } from './service-car.js'
import { doorOpening } from './boarding.js'
import { reflectionLevel } from './fleet.js'
import { landmarks } from './landmarks.js'
import { namePlates } from './parkland.js'
import { stationSigns } from './forecourt.js'
import { pesos } from './refuel.js'
import { metroEntrances } from './metro.js'
import { achievementTracker, catalog } from './achievements.js'
import { murals } from './murals.js'
import { visibleDog } from './dog-spotter.js'
import { muralSpotter } from './mural-spotter.js'
import { stations, isLive } from './radio.js'
import { courses } from './race.js'
import { levels } from './practice.js'
import { services } from './services.js'
import { examReport } from './outing.js'
import { profileStore } from './profiles.js'

async function start() {
  const fetchFile = (file) => fetch(import.meta.env.BASE_URL + file)
  const [data, detail, relief] = await Promise.all([
    ...['providencia.json', 'detalle.json'].map((file) => fetchFile(file).then((r) => r.json())),
    fetchFile('relief.bin').then((r) => r.arrayBuffer()),
  ])
  const network = streetNetwork(data.roads, detail.busLanes)
  const car = spawn(network)
  const profiles = profileStore()
  const storage = profiles.storageKey()
  let saved
  try {
    saved = JSON.parse(localStorage.getItem(storage))
  } catch {}
  if (saved?.position && network.nearest(saved.position.x, saved.position.z)?.edge < 250)
    Object.assign(car, saved.position)
  const rules = streetRules(network, data.marks, detail.leftTurns)
  rules.stops = busStops(network, rules.routes, data.busStops)
  const places = cityPlaces(data, network, detail)
  const world = traffic(network, rules, data.playgrounds, car, places)
  rules.isFree = world.isFree
  rules.isClear = world.isClear
  let session = practice(car, saved ?? {})
  let gps = navigation(network, rules, car, session.score, saved?.stage, null, scheduleOffset(saved))
  let day = null
  let shelved = null
  let duty = null
  const weather = climate(saved?.weather)
  world.weather = weather
  car.fuel=saved?.fuel??100
  const preferences={paint:saved?.paint??'#ff9710'}
  let excursion
  const regular=()=>excursion?.original??{session,gps,car}
  world.goal=gps.trip.target
  const records = saved?.records ?? []
  const progress = achievementTracker(
    catalog({
      gameStations: stations.filter((name, i) => i && !isLive(i)),
      dutyKinds: Object.keys(services).length,
      courses: courses.length,
      topLevel: levels.length - 1,
    }),
    saved?.achievements,
    (item) => {
      input.celebrate(item)
      save()
    },
  )
  const difficulty = () => Math.max(session.state.level, gps.trip.race?.course.level ?? 0)
  const save = () => {
    const { points, level, correct, mistakes } = shelved?.state ?? regular().session.state
    const { damage, dents } = day ?? shelved?.car ?? duty?.car ?? regular().car
    const { x, z, yaw } = day ?? (shelved ? car : (duty?.car ?? regular().car))
    try {
      localStorage.setItem(
        storage,
        JSON.stringify({
          records,paint:preferences.paint,achievements:progress.snapshot(),fuel:(day??shelved?.car??duty?.car??regular().car).fuel,
          points,
          pointScale: 100,
          level,
          correct,
          mistakes,
          stage: shelved?.stage ?? duty?.stage ?? regular().gps.trip.stage,
          weather: { hours: weather.hours, sky: weather.sky,season:weather.season },
          scheduleOffset: gps.trip.offset,
          position: { x, z, yaw, damage, dents },
        }),
      )
    } catch {}
  }
  window.addEventListener('pagehide', save)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) save()
  })
  world.reset(session.state.level)
  let heading = car.yaw
  const parkedCar = () => ({
    ...car,
    dents: [...car.dents],
    speed: 0,
    drift: 0,
    spin: 0,
    reverse: false,
    brake: false,
    steer: 0,
    pedal: 0,
    tilt: 0,
    boost: false,
    shake: 0,
  })
  function endOuting(completed=false){
    if(!excursion)return
    const {original,mode}=excursion
    gps=original.gps
    session=original.session
    if(mode==='exam'){
      Object.assign(car,original.car)
      heading=car.yaw
      world.goal=gps.trip.target
      world.reset(difficulty())
    }else if(completed){
      if(mode==='parking'){
        session.score('Estacionado · '+excursion.curb+' cm · '+excursion.moves+' maniobras',excursion.bonus)
        progress.parked(excursion)
      }
    }
    excursion=null
    gps.reroute()
    input.outingChanged()
    save()
  }
  function serveFuel(dt,available){
    const fueling=excursion?.mode==='fuel'
    const receipt=world.forecourt.update(dt,available,fueling)
    if(!receipt)return
    progress.refueled(receipt.from)
    if(fueling)endOuting()
    session.state.events.unshift({label:'Estanque lleno · '+receipt.liters.toFixed(1).replace('.',',')+' L · '+pesos(receipt.cost),delta:0,time:session.state.time})
    save()
  }
  function startOuting(mode){
    if(excursion?.mode==='exam'&&mode!=='exam')return
    const cancel=excursion?.mode===mode
    endOuting()
    if(cancel)return
    if(mode==='exam'){
      if(shelved)toggleFree()
      if(day)changeMode(null)
      if(duty)startDuty(null)
    }else if(day||duty)return
    const original={session,gps,car:mode==='exam'?parkedCar():car}
    const guide=navigation(network,rules,car,session.score,gps.trip.stage,null,gps.trip.offset)
    const next=outing(mode,car,world.street,guide)
    if(!next){input.unavailable();return}
    excursion=Object.assign(next,{original})
    gps=guide
    world.goal=gps.trip.target
    if(mode==='exam'){
      session=practice(car,{level:session.state.level})
      session.state.exam=next
      Object.assign(car,{damage:0,dents:[0,0,0,0],fuel:100,speed:0,drift:0,spin:0})
      world.reset(difficulty())
    }
    input.outingChanged(mode)
  }
  function startDuty(kind) {
    endOuting()
    if (shelved) toggleFree()
    if (day) changeMode(null)
    const leaving = duty
    if (leaving) {
      leaving.desk.end()
      Object.assign(car, leaving.car)
      duty = null
    }
    equip(car, kind)
    if (kind) {
      duty = { car: leaving?.car ?? parkedCar(), stage: leaving?.stage ?? gps.trip.stage }
      car.fuel=100
      const edge = rules.routes.find(
        (e) => e.s === network.nearest(car.x, car.z).s && e.length > 30 && !e.deadEnd,
      )
      const spot = edge && {
        ...point(
          edge,
          Math.min(edge.length - 12, Math.max(12, along(edge, car))),
          edge.s.width - edge.s.laneWidth / 2,
        ),
        yaw: Math.atan2(edge.dx, -edge.dz),
      }
      Object.assign(car, spot, {
        speed: 0,
        drift: 0,
        spin: 0,
        damage: 0,
        dents: [0, 0, 0, 0],
        dx: Math.sin(spot?.yaw ?? car.yaw),
        dz: -Math.cos(spot?.yaw ?? car.yaw),
      })
      world.reset(session.state.level)
      duty.desk = dispatch(kind, { network, rules, car, world, places })
    } else world.reset(session.state.level)
    session = practice(car, session.state)
    gps = navigation(
      network,
      rules,
      car,
      session.score,
      duty ? 0 : (leaving?.stage ?? gps.trip.stage),
      null,
      gps.trip.offset,
      duty?.desk,
    )
    heading = car.yaw
    save()
  }
  function toggleFree() {
    endOuting()
    if (duty) startDuty(null)
    if (shelved) {
      const { damage, dents, fuel } = shelved.car
      Object.assign(car, { damage, dents, fuel })
      session = practice(car, shelved.state)
      gps = navigation(network, rules, car, session.score, shelved.stage, null, gps.trip.offset)
      shelved = null
    } else {
      if (day) changeMode(null)
      shelved = { car: parkedCar(), state: session.state, stage: gps.trip.stage }
      session = practice(car, session.state, true)
      gps = navigation(network, rules, car, session.score, shelved.stage, null, gps.trip.offset)
    }
    heading = car.yaw
    world.reset(difficulty(), false)
    world.free = !!shelved
    save()
  }
  function changeMode(index) {
    endOuting()
    if (shelved) toggleFree()
    if (duty) startDuty(null)
    if (index === null) {
      Object.assign(car, day)
      day = null
    } else {
      day ??= parkedCar()
      Object.assign(car, spawn(network),{fuel:100})
    }
    session = practice(car, session.state)
    const trial = day ? timeTrial(index, session.state, records[index]) : null
    gps = navigation(network, rules, car, session.score, gps.trip.stage, trial, gps.trip.offset)
    heading = car.yaw
    world.reset(difficulty(), !!day)
    save()
  }
  const input = controls(
    car,
    (restart = false) => {
      if(restart)endOuting()
      else if(session.state.exam)session.score('Reubicación',10,false)
      if(restart)car.fuel=100
      else if(car.fuel===0)car.fuel=8
      if (restart && duty) startDuty(null)
      const spot = restart ? null : gps.recoverySpot()
      Object.assign(car, spawn(network))
      if (restart) {
        day = shelved = null
        world.free = false
        records.length = 0
        session = practice(car)
        gps = navigation(network, rules, car, session.score)
      } else {
        if (day) gps.trip.race.repairs++
        Object.assign(car, spot)
        gps.reroute()
      }
      heading = car.yaw
      world.reset(difficulty(), !!day)
      save()
    },
    changeMode,
    records,
    { toggleFree, startDuty, weather,preferences,startOuting, onDuty: () => duty?.desk, achievements: () => progress, profiles },
  )
  const drawHud = hud(data)
  const renderer = new T.WebGLRenderer({
    canvas: document.querySelector('#scene'),
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = 0.95
  steadyShadowFilter()
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(50, 1, 0.15, 3800)
  const vehicle = beetle()
  scene.add(vehicle.group)
  const garage = serviceGarage(scene)
  const reflect = mirrors(scene, vehicle)
  const light = landscape(scene, relief)
  const load = city(scene, data, network, places, detail)
  const gaze = new T.Vector3()
  const spotMurals = muralSpotter(places.hides, (mural) => {
    input.celebrateMural(mural, progress.stats.murals.length + 1, murals.length)
    progress.spotted(mural.id)
    save()
  })
  const lookAround = (elapsed) => {
    for (const person of world.people) {
      const name = visibleDog(person, camera, places.hides, progress.stats.dogs)
      if (!name) continue
      progress.spottedDog(name)
      save()
    }
    camera.getWorldDirection(gaze).setY(0).normalize()
    const halfView = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect)
    spotMurals({ x: car.x, z: car.z, dx: gaze.x, dz: gaze.z, halfView }, elapsed, progress.stats.murals)
  }
  const farCity = skyline(scene, places.towers, load.facades)
  const showLandmarks = landmarks(scene, detail.art, network)
  namePlates(scene, places, elevation)
  stationSigns(scene, places.stations, elevation)
  const openStairwells = metroEntrances(scene, places)
  const pour = rainfall(scene)
  const reflectStreet = wetStreets(scene)
  const beadWater = droplets()
  const splash = splashes(scene)
  const animate = neighborhood(scene, world)
  const markSkids = skidmarks(scene)
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6, 2100 / innerWidth))
    renderer.setSize(innerWidth, innerHeight)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    if (halted) renderer.render(scene, camera)
  }
  let halted = false
  resize()
  window.addEventListener('resize', resize)

  function clearView(yaw, reach) {
    for (let i = 3; i <= 8; i++) {
      const t = i / 8
      const spot = { x: car.x - Math.sin(yaw) * reach * t, z: car.z + Math.cos(yaw) * reach * t }
      if (places.isInside(spot)) return (i - 1) / 8
    }
    return 1
  }

  let glance = 0
  function lookAside(driving, dt) {
    const { keys } = input
    const asked = Number(keys.has('Period')) - Number(keys.has('Comma'))
    const goal = driving ? (asked ? asked * 0.85 : car.steer * 0.13) : 0
    glance = driving ? glance + (goal - glance) * (1 - Math.exp(-dt * 7)) : 0
    return glance
  }

  const refuelShot = ({ side }) => ({ behind: -3.65, aside: side * 0.81, height: 2.57, ahead: 0.5, beside: side * 1.05, gaze: 0.95 })
  const stage = new T.PerspectiveCamera()
  let directed = 0
  const shots = {
    rescue: { behind: 8.6, aside: 4.6, height: 3, ahead: 1, beside: 2.6, gaze: 0.9 },
    handover: { behind: 8.6, aside: 4.6, height: 3, ahead: 0, beside: 3.2, gaze: 0.9 },
    cat: { behind: 9, aside: 5, height: 2.6, ahead: 0, beside: 2.8, gaze: 2.6 },
    fire: { behind: 12, aside: -6.5, height: 3.4, ahead: 1, beside: 6, gaze: 3.6 },
  }
  function directScene(dt) {
    const shot =
      input.view !== 1 &&
      (world.forecourt.service ? refuelShot(world.forecourt.service) : duty && gps.trip.wait > 0.015 && shots[gps.trip.scene])
    directed = Math.min(1, Math.max(0, directed + (shot ? dt : -dt * 2) * 0.9))
    if (!directed) return
    if (shot) {
      const asides = [1, 0.6, 0.25, 0].map((f) => point(car, -shot.behind, shot.aside * f))
      const spot = asides.find((p) => !places.isInside(p)) ?? asides.at(-1),
        focus = point(car, shot.ahead, shot.beside)
      stage.position.set(spot.x, elevation(spot.x, spot.z) + shot.height, spot.z)
      stage.lookAt(focus.x, elevation(focus.x, focus.z) + shot.gaze, focus.z)
    }
    const blend = directed * directed * (3 - 2 * directed)
    camera.position.lerp(stage.position, blend)
    camera.quaternion.slerp(stage.quaternion, blend)
  }

  let previous = performance.now(),
    due = 0
  function tick(now) {
    if (now < due - 2) return
    const interval = document.hasFocus() ? 1000 / 60 : 1000 / 15
    due = Math.max(due + interval, now)
    frame(now)
  }
  function run() {
    halted = false
    previous = performance.now()
    renderer.setAnimationLoop(tick)
  }
  function halt() {
    halted = true
    renderer.setAnimationLoop(null)
  }
  for (const dialog of document.querySelectorAll('dialog')) dialog.addEventListener('close', run)

  function frame(now) {
    let dt = Math.max(0,Math.min((now - previous) / 1000, 0.1))
    previous = now
    input.sound(world)
    if (input.paused()) {
      halt()
      return
    }
    let view = input.view
    const elapsed = dt
    const race = gps.trip.race
    const before = { x: car.x, z: car.z }
    if (race) dt = race.tick(dt)
    weather.update(elapsed, !!race)
    network.updateBusLanes(race ? 22 : weather.hour)
    car.wet = weather.wet
    reflectionLevel.value = 1 - weather.dark * 0.75
    world.goal=gps.trip.target
    if (dt > 0) world.update(dt, difficulty(), collectionPose(gps.trip, car))
    while (dt > 0) {
      const step = Math.min(dt, 1 / 90)
      const previousPosition = { x: car.x, z: car.z }
      const curb = drive(car, network, input.keys, step)
      session.hit(world.collide() ?? curb)
      session.update(previousPosition, world, step)
      dt -= step
      markSkids(car)
    }
    if(!race&&!duty&&!session.state.exam)car.fuel=Math.max(0,car.fuel-consumption(car,elapsed))
    const back = input.keys.has('KeyV') || car.reverse
    car.rolled = (car.rolled ?? 0) + car.speed * elapsed
    gps.update(elapsed, before, input.keys)
    serveFuel(elapsed,!race&&!duty&&!session.state.exam&&!gps.trip.wait||excursion?.mode==='fuel')
    const fueling=world.forecourt.service
    if(fueling)session.state.cue=fueling.message
    if(excursion?.update(elapsed,before,fueling)){
      const report=session.state.exam
      if(report)progress.exam({...examReport(report),errors:report.errors})
      endOuting(true)
      if(report)input.finishExam(report)
    }
    input.guideTrip(gps.trip)
    const collection = collectionPose(gps.trip, car)
    if (collection) view = 0
    heading = view === 1 ? car.yaw : car.yaw + angle(heading - car.yaw) * Math.exp(-elapsed * 7)
    const pose = perspective(view, back, car.speed, camera.aspect, car.rig)
    car.washing=input.keys.has('KeyK')
    car.defrost=input.keys.has('KeyU')
    car.honking=input.keys.has('KeyH')&&!duty?.desk.service.siren
    const nearbyRoof = world.forecourt.nearby().find((station) => distance(car, station) < 45)
    setShelter(nearbyRoof)
    const sheltered = nearbyRoof && underCanopy(nearbyRoof, car)
    const rain = sheltered ? 0 : weather.rain
    ownCoat.value = sheltered ? Math.max(0, ownCoat.value - elapsed * 0.08) : weather.wet
    const look = {
      dark: weather.dark,
      rain,
      passengerDoor: doorOpening(gps.trip),
      driverOpen: collection?.open ?? 0,
      time: world.time,
      station: input.station,
      clock: weather.clock,
    }
    const tone = { taxi: 0x2a2d33, ambulance: 0xe9ebec, police: 0x2c4a3a, fire: 0xa8241d }[car.service]
    vehicle.update(car, view, {
      ...look,
      elapsed,
      disguised: !!duty,
      tone: tone ?? parseInt(preferences.paint.slice(1),16),
      lowered: car.rig?.seat ?? 0,
    })
    if (duty) garage.get(car.service).update(car, view, look)
    const showing = new Set(duty ? [car.service] : [])
    for (const truck of world.guests) {
      garage.extra('fire').update(truck, 0, look)
      showing.add('fire backup')
    }
    garage.showOnly(showing)
    load(car, weather)
    farCity(car, weather.dark)
    light(car, weather)
    openStairwells(car)
    showLandmarks(car, weather, world.time)
    camera.fov = pose.fov
    camera.near = view === 1 ? 0.055 : 0.22
    camera.updateProjectionMatrix()
    if (view === 0) pose.z *= clearView(heading, pose.z)
    camera.position.set(pose.x, pose.height, pose.z).applyAxisAngle(T.Object3D.DEFAULT_UP, -heading)
    camera.position.add(vehicle.group.position)
    const grade = slope(car, heading)
    camera.position.y += -grade * pose.z + slope(car, heading + Math.PI / 2) * pose.x
    camera.position.y += car.shake * Math.sin(now * 0.066) * 0.12
    camera.rotation.set(
      -pose.pitch + (back ? -grade : grade) + car.pitch * (view === 1 ? 1 : 0.25),
      -heading - lookAside(view === 1 && !back, elapsed) + (back ? Math.PI : 0),
      0,
      'YXZ',
    )
    if (collection) {
      const goal = gps.trip.target
      const mix = collection.cameraBlend
      const offset = goal.side === 1 ? 5.4 - collection.greeting * 3.5 : mix * 6.6 - 1.2
      const behind = 6.3 - 2.1 * mix + collection.greeting * 0.45
      camera.position.set(
        collection.x + goal.outward.dx * offset - goal.dx * behind,
        elevation(collection.x, collection.z) + 3.12 - 0.84 * mix,
        collection.z + goal.outward.dz * offset - goal.dz * behind,
      )
      camera.lookAt(collection.x, elevation(collection.x, collection.z) + 1.12 + 0.38 * mix, collection.z)
    }
    directScene(elapsed)
    animate(car, gps.trip, view === 0 ? camera.position : null, collection, view === 1)
    pour(camera, weather, elapsed)
    splash(camera, weather, elapsed)
    beadWater(duty ? garage.get(car.service).shell : vehicle.shell, car, { rain, dark: weather.dark }, elapsed)
    reflect(renderer, car, view === 1 && !back, camera, load.sketched)
    reflectStreet(renderer, camera, car, weather.wet)
    renderer.render(scene, camera)
    drawHud(car, view, back, now, world, session.state, gps.trip, weather, duty?.desk)
    if (duty && duty.desk.completed > (duty.counted ?? 0)) {
      duty.counted = duty.desk.completed
      progress.served(duty.desk.state.kind)
    }
    if (view < 2 && !collection) lookAround(elapsed)
    const listening = input.listening()
    progress.drive({
      meters: Math.abs(car.speed) * elapsed,
      seconds: elapsed,
      mode: session.state.exam ? 'exam' : race ? 'race' : duty ? 'duty' : shelved ? 'free' : 'practice',
      mistakes: session.state.mistakes,
      damage: car.damage,
      season: weather.currentSeason,
      raining: weather.rain > 0.3,
      hour: weather.hour,
      street: car.street,
      level: session.state.level,
      station: listening && stations[listening],
      live: listening && isLive(listening),
    })
    if (race?.finished) {
      progress.raced(race)
      if (race.record) records[race.index] = race.total
      save()
      input.finish(race)
    }
  }
  frame(previous)
  document.getElementById('loading').remove()
  run()
}
start().catch((error) => {
  document.getElementById('loading').textContent =
    'No se pudo cargar la ciudad. Comprueba WebGL y vuelve a intentarlo.'
  console.error(error)
})
