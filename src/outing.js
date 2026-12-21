import {along,across,distance} from './rules.js'
import {clamp} from './drive.js'

export function consumption(car,dt){
 const speed=Math.abs(car.speed)
 return dt*(.00055+speed*(.00145+.00075*Math.max(0,car.pedal??0)+.0014*Number(!!car.boost)+speed*speed*.0000018))
}

export function parkingCheck(car,goal){
 const error=car.yaw-goal.yaw
 const curb=1.22-across(goal,car)-.85*Math.abs(Math.cos(error))-2.08*Math.abs(Math.sin(error))
 return {curb,aligned:Math.cos(error)>.995&&Math.abs(along(goal,car))<1.03&&curb>=.025&&curb<=.56}
}
export function outing(mode,car,street,gps){
 const fuel=mode==='fuel',exam=mode==='exam'
 const candidates=(fuel?street.stations.map(station=>station.target):street.bays).filter(s=>distance(s,car)>(exam?650:fuel?-1:30))
 const rank=s=>distance(s,car)+(along(car,s)<0&&distance(s,car)>5?175:0)
 candidates.sort((a,b)=>rank(a)-rank(b))
 let best=Infinity,goal
 const title=fuel?'Carga combustible':exam?'Examen · Estaciona al llegar':'Estaciona en paralelo'
 for(const spot of candidates.slice(0,10)){
   gps.stopAt({...spot,bay:!fuel},title)
   const {meters,turn,offRoute}=gps.trip
   if(offRoute||exam&&(meters<800||!turn||turn.arrow==='↶'))continue
   const cost=meters+(turn?.arrow==='↶'?3000:0)
   if(cost<best){
     goal=gps.trip.target
     best=cost
   }
   if(best< (exam?1500:fuel?1000:400))break
 }
 if(!goal)return
 gps.stopAt(goal,title)
 const trip=gps.trip
 let direction=0
 const state={mode,errors:[],moves:0,distance:0,elapsed:0,goal,update}
 function update(dt,before,service){
   state.elapsed+=dt
   state.distance+=distance(car,before)
   if(fuel){
     trip.aligned=!!service
     trip.duration=1
     trip.wait=service?.progress??0
     trip.hint=service?.message??'Detente junto al surtidor'
     return false
   }
   const check=parkingCheck(car,goal)
   if(distance(car,goal)<13&&Math.abs(car.speed)>.15){
     if(Math.sign(car.speed)!==direction)state.moves++
     direction=Math.sign(car.speed)
   }
   trip.aligned=trip.near&&!car.onSidewalk&&!car.wrongWay&&check.aligned
   trip.wait=trip.aligned&&Math.abs(car.speed)<.1?trip.wait+dt:0
   if(trip.near)trip.hint='Solera '+Math.round(check.curb*100)+' cm · '+state.moves+' maniobras'
   else trip.hint=''
   if(trip.wait<trip.duration)return false
   state.curb=Math.round(check.curb*100)
   state.bonus=clamp(35-Math.max(0,state.moves-3)*3-Math.round(Math.abs(state.curb-25)/5),10,35)
   return true
 }
 return state
}

export function examReport(exam){
 const marks=clamp(100-exam.errors.reduce((sum,e)=>sum+e.loss,0)-Math.max(0,exam.moves-4)*3,0,100)
 return {marks,passed:marks>=80,summary:Math.round(exam.distance)+' m · '+Math.floor(exam.elapsed/60)+' min '+Math.floor(exam.elapsed%60)+' s · '+exam.moves+' maniobras · '+exam.curb+' cm de la solera'}
}
