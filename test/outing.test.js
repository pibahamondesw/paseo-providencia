import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn,streetNetwork,drive,waterDepth} from '../src/drive.js'
import {point,streetRules} from '../src/rules.js'
import {cityPlaces} from '../src/places.js'
import {navigation} from '../src/navigation.js'
import {forecourts,tankLiters} from '../src/refuel.js'
import {roadside} from '../src/roadside.js'
import {practice} from '../src/practice.js'
import {consumption,examReport,parkingCheck,outing} from '../src/outing.js'
import data from '../public/providencia.json' with {type:'json'}
import detail from '../public/detalle.json' with {type:'json'}

const network=streetNetwork(data.roads)
const rules=streetRules(network,data.marks)
const places=cityPlaces(data,network,detail)
function start(mode){
 const car=spawn(network)
 car.dx=Math.sin(car.yaw)
 car.dz=-Math.cos(car.yaw)
 const street=roadside(network,rules,places,car)
 const gps=navigation(network,rules,car,()=>assert.fail('No debiera completar el encargo'))
 const task=outing(mode,car,street,gps)
 assert.ok(task)
 const at=(offset=0,speed=0)=>{
   const before={...car}
   Object.assign(car,point(task.goal,0,offset),{speed,yaw:task.goal.yaw})
   gps.update(.5,before,new Set())
   return task.update(.5,before)
 }
 return {car,task,at,gps,street}
}
test('La búsqueda encuentra una plaza, evalúa la solera y cuenta cambios de marcha',()=>{
 const {task,at,car,street}=start('parking')
 const {goal}=task
 Object.assign(car,point(goal,-20))
 street.update(0,0,12,[car],.01,goal)
 assert.equal(street.cars.filter(v=>v.s===goal.s&&v.sign===goal.sign).length,2)
 assert.equal(at(-1),false)
 assert.equal(at(.7),false)
 assert.equal(at(0,2),false)
 assert.equal(at(0,1),false)
 assert.equal(at(0,-1),false)
 assert.equal(parkingCheck({...car,yaw:car.yaw+.17},goal).aligned,false)
 assert.equal(at(),false)
 assert.equal(at(),false)
 assert.equal(at(),true)
 assert.equal(task.moves,2)
 assert.equal(task.curb,37)
 assert.ok(task.bonus>0)
})
test('El examen incluye virajes, termina al estacionar y conserva un desglose sin cambiar los puntos',()=>{
 const {task,at,gps,car}=start('exam')
 assert.ok(gps.trip.meters>=800&&gps.trip.turn)
 const p=practice(car)
 p.state.exam=task
 p.score('Señal',1,false)
 p.score('Acierto',10)
 assert.equal(p.state.points,0)
 assert.equal(task.errors.length,1)
 at();at()
 assert.ok(at())
 assert.equal(examReport(task).marks,97)
 assert.ok(examReport(task).passed)
 p.score('Luz roja',10,false)
 assert.equal(examReport(task).passed,false)
})
test('El consumo responde al acelerador, sin combustible no arranca y cargar exige detenerse',()=>{
 const {car,at,street}=start('fuel')
 assert.ok(street.stations.length>=5)
 car.speed=15
 assert.ok(consumption({...car,pedal:1,boost:true},1)>consumption(car,1))
 car.speed=car.fuel=0
 drive(car,network,new Set(['KeyW']),.1)
 assert.equal(car.speed,0)
 const forecourt=forecourts(street.stations,car)
 at(0,2)
 assert.equal(forecourt.update(.1,true),null)
 assert.equal(forecourt.service,null)
 at()
 forecourt.update(.1,true)
 assert.equal(forecourt.service.phase,'greet')
 const seen=new Set()
 let receipt=null
 for(let i=0;i<600&&!receipt;i++){
   seen.add(forecourt.service.phase)
   assert.ok(Object.values(forecourt.service.attendant()).every(v=>typeof v!=='number'||Number.isFinite(v)))
   receipt=forecourt.update(.1,true)
 }
 assert.deepEqual([...seen],['greet','nozzle','connect','fill','return','thanks'])
 assert.equal(car.fuel,100)
 assert.ok(Math.abs(receipt.liters-tankLiters)<.01)
})
test('Irse antes de tiempo corta la carga y conserva solo lo cargado',()=>{
 const {car,at,street}=start('fuel')
 const forecourt=forecourts(street.stations,car)
 car.fuel=10
 at()
 forecourt.update(.1,true)
 while(forecourt.service.phase!=='fill')forecourt.update(.1,true)
 for(let i=0;i<20;i++)forecourt.update(.1,true)
 car.x+=1
 car.speed=2
 assert.equal(forecourt.update(.1,true),null)
 assert.equal(forecourt.service,null)
 assert.ok(car.fuel>10&&car.fuel<60)
})
test('Una poza reduce la frenada a alta velocidad solo en mojado',()=>{
 assert.equal(waterDepth(39,39),1)
 const slow=(speed,wet,x)=>{
   const car={...spawn(network),speed,wet,x,z:39}
   drive(car,network,new Set(['Space']),.01)
   return car
 }
 assert.equal(slow(10,1,39).aquaplaning,0)
 assert.equal(slow(20,0,39).aquaplaning,0)
 assert.ok(slow(20,1,39).speed>slow(20,1,26).speed)
})
