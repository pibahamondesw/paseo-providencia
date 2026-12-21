import test from 'node:test'
import assert from 'node:assert/strict'
import {streetNetwork,spawn} from '../src/drive.js'
import {streetRules,phase,pedestrianPhase,point} from '../src/rules.js'
import {roadside,doorMotion,rush} from '../src/roadside.js'
import {junctionGap} from '../src/junctions.js'
import {temperament} from '../src/traffic.js'
import {cityPlaces} from '../src/places.js'
import {busStops} from '../src/transit.js'
import {bulletin,stations,isLive} from '../src/radio.js'
import {climate} from '../src/climate.js'
import {swept} from '../src/windshield.js'
import {hitSolids} from '../src/impact.js'
import {patrols} from '../src/hazards.js'
import data from '../public/providencia.json' with {type:'json'}
import detail from '../public/detalle.json' with {type:'json'}

const n=streetNetwork(data.roads),rules=streetRules(n,data.marks)
rules.stops=busStops(n,rules.routes,data.busStops)
const places=cityPlaces(data,n,detail)
test('En Providencia con José Miguel Claro las esquinas del enlace no invaden la calzada',()=>{
 const link=n.segments.find(s=>s.name.includes('Miguel Claro')&&s.x===-1128.1)
 assert.ok(link)
 assert.equal(link.corners.length,0)
 for(const s of n.segments)for(const {curve} of s.corners)assert.ok(n.closest(curve.cx,curve.cz,null,true).edge>=.25)
})
test('La luz peatonal advierte tres segundos antes del amarillo paralelo y nunca coincide con el verde transversal',()=>{
 const mark={offset:0,axis:0},parallel={...mark,axis:1}
 for(let t=0;t<64;t+=.25){
   if(pedestrianPhase(mark,t)==='red')continue
   assert.equal(phase(mark,t),'red')
   assert.equal(phase(parallel,t),'green')
 }
 assert.equal(pedestrianPhase(mark,25.4),'green')
 assert.equal(pedestrianPhase(mark,25.5),'flashing')
 assert.equal(pedestrianPhase(mark,28.5),'red')
 for(const m of rules.controls)for(const p of m.pedestrians??[])assert.ok(n.closest(p.x,p.z,null,true).edge>.35)
})
test('Solo los conductores imprudentes del nivel 7 se meten al cruce con verde y la salida bloqueada',()=>{
 const profiles=Array.from({length:80},(_,seed)=>temperament({seed},6))
 assert.equal(new Set(profiles.map(p=>p.name)).size,5)
 const edge=rules.routes.find(e=>e.to.junction&&e.next&&!e.to.junction.members.has(e.next.to)&&e.length>40)
 const actor={edge,t:edge.length-8,lane:0,speed:3,green:true}
 const mark={center:edge.to,type:'light'}
 const gap=()=>junctionGap(actor,{mark,clearance:1,byEdge:new Map([[edge.next,[{lane:0,speed:0,t:1}]]]),vehicles:[],dt:.1})
 actor.mood=temperament({seed:1},5)
 assert.equal(gap(),1)
 actor.mood=profiles.find(m=>m.blocks)
 assert.equal(gap(),Infinity)
 actor.green=false
 assert.equal(gap(),1)
})
test('La puerta se abre en nivel 7, tiene contacto físico y vuelve a cerrarse',()=>{
 const car={...spawn(n),x:-1.65,z:10,dx:0,dz:-1,speed:12}
 const a={x:0,z:0,dx:0,dz:-1,seed:.2}
 assert.equal(doorMotion(a,car,5,.8),undefined)
 const panel=doorMotion(a,car,6,.8)
 assert.ok(panel)
 car.z=1.6
 assert.equal(hitSolids(car,[panel])?.actor.kind,'door')
 assert.equal(doorMotion(a,car,6,4),undefined)
 assert.equal(a.doorAngle,0)
})
test('El horario y nivel controlan colegios, obras y doble fila',()=>{
 const car=spawn(n),street=roadside(n,rules,places,car)
 const visit=(x,z,level,hour)=>{
   Object.assign(car,{x,z})
   street.reset()
   street.update(0,level,hour,[car],.01)
 }
 visit(-1880,1265,4,8)
 assert.ok(!street.cars.some(a=>a.schoolVan))
 visit(-1880,1265,5,11)
 assert.ok(!street.cars.some(a=>a.schoolVan))
 visit(-1880,1265,5,16)
 assert.ok(street.cars.some(a=>a.schoolVan))
 assert.ok(street.walkers.some(p=>p.child&&p.mark))
 visit(-1500,2250,4,10)
 assert.equal(street.works.length,0)
 visit(-1500,2250,5,10)
 assert.ok(street.works.length>0&&street.solids.length>=8)
 visit(-1880,650,0,10)
 assert.ok(street.cars.some(a=>a.parked&&a.signal===2))
})
test('El tránsito en hora punta cambia de sentido y la radio nombra la avenida congestionada',()=>{
 const edge={dx:1,s:{name:'Av. Providencia',lanes:4}}
 assert.ok(rush(8,edge)>rush(18.5,edge))
 assert.ok(rush(18.5,edge)>rush(12,edge))
 const car={x:0,z:0}
 assert.match(bulletin({cars:Array(5).fill({...car,speed:0,edge}),weather:climate(),street:{works:[]}},car,0),/lento en avenida Providencia/)
})
test('El sol de invierno es más bajo y el barrido solo limpia dentro del recorrido de la goma',()=>{
 const winter=climate({hours:13,season:3,sky:1})
 const summer=climate({hours:13,season:1,sky:1})
 assert.ok(winter.sun.y<summer.sun.y)
 assert.ok(winter.smog>summer.smog)
 assert.ok(swept(-.5,.36,-.1,.1))
 assert.ok(!swept(-.5,.62,-.1,.1))
})
test('Las patrullas estacionadas no quedan sobre postes, letreros ni edificios',()=>{
 const spots=patrols(rules.routes,n,places)
 assert.ok(spots.length>=3)
 for(const a of spots)for(const d of [-1.6,0,1.6])
   assert.equal(places.isBlocked({x:a.x+a.dx*d,z:a.z+a.dz*d},1.05),false)
})
test('La radio ofrece las diez emisoras más escuchadas , Radio Disney y Play FM en vivo y conserva las del juego con boletines',()=>{
 const live=stations.filter((_,i)=>isLive(i))
 assert.equal(live.length,12)
 assert.ok(['98.5','95.3','100.9'].every(f=>live.some(name=>name.includes(f))))
 assert.ok(stations.filter((name,i)=>i&&!isLive(i)).length>=6)
 assert.equal(new Set(stations.map(name=>name.split(' · ')[1]).filter(Boolean)).size,stations.length-1)
})
