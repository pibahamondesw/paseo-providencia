import {clamp,randomSource} from './drive.js'
import {point,distance,along,across} from './rules.js'
import {walker,stroll,walkAcross,waitToCross} from './people.js'
import {sidewalkNetwork} from './sidewalks.js'
import {pavement} from './terrain.js'

export const schoolHours=hour=>hour>=7.5&&hour<9 || hour>=13&&hour<14.5 ||hour>=15.5&&hour<17.5
export function rush(hour,edge,schools){
 if(hour===undefined)return 0
 const peak=h=>clamp(1-Math.abs(hour-h)/1.65,0,1)
 const commute=peak(8.25)*(1+edge.dx*.45)+peak(18.5)*(1-edge.dx*.45)
 return commute*(edge.s.lanes>=3?1:.55)+(schoolHours(hour)&&schools?.some(p=>distance(edge,p)<110)?.65:0)
}
const pose=(edge,t,offset)=>({...point(edge,t,offset),s:edge.s,dx:edge.dx,dz:edge.dz,sign:edge.sign,yaw:Math.atan2(edge.dx,-edge.dz)})
export function doorMotion(auto,car,level,dt){
 const ahead=along(car,auto)
 if(level<6||auto.signal===2||auto.incident||auto.seed%1>.48)return
 if(auto.openTime===undefined&&ahead>4&&ahead<Math.max(9,car.speed*1.45)&&Math.abs(across(car,auto))<4.5&&car.dx*auto.dx+car.dz*auto.dz>.8)auto.openTime=0
 if(auto.openTime===undefined)return
 auto.openTime+=dt
 auto.doorAngle=clamp(Math.min(auto.openTime,3.8-auto.openTime)*1.9,0,1.13)
 if(!auto.doorAngle)return
 const end=point(auto,.75-1.15*Math.cos(auto.doorAngle),-.88-1.15*Math.sin(auto.doorAngle))
 const hinge=point(auto,.75,-.88)
 auto.panel??={kind:'door'}
 auto.panel.path=[[hinge.x,hinge.z],[end.x,end.z]]
 return auto.panel
}

export function roadside(network,rules,places,car,ways){
 const stations=places?.stations??[]
 const random=randomSource(185)
 const spots=[]
 const schools=places?.schools??[]
 const walkways=sidewalkNetwork(network)
 const schoolSegments=new Set()
 for(const edge of rules.routes){
   if(!places?.shops||edge.deadEnd||!edge.next||!edge.s.name||edge.length<60)continue
   const lanes=edge.s.oneWay?edge.s.lanes:Math.floor(edge.s.lanes/2)
   const target=pose(edge,edge.length/2,edge.s.width-1.22)
   const school=schools.some(p=>distance(target,p)<75)
   if(school&&schoolSegments.has(edge.s))continue
   if(lanes<2&&!school)continue
   if(edge.stop||edge.s.marks.some(m=>distance(m,target)<19)||stations.some(p=>distance(p,target)<34)||places.reserved.stops.some(p=>distance(p,target)<20))continue
   if(school)schoolSegments.add(edge.s)
   const chance=random()
   const kind=school?'school':chance<.013?'works':chance<.11&&lanes>=3?'double':chance<.24?'parking':null
   if(kind)spots.push({...target,kind,lanes,seed:random()*95,name:edge.s.name})
 }
 const bays=spots.filter(s=>s.kind==='parking')
 const cars=[],walkers=[],works=[],solids=[]
 const active=new Map()
 let next=0
 function add(spot,time){
   const {kind,seed}=spot
   const group={cars:[],people:[],works:[]}
   const park=(t,o,extras={})=>{
     const a={...spot,...point(spot,t,o),speed:0,parked:true,roadside:true,seed:seed+t+10,born:time-1,...extras}
     group.cars.push(a)
   }
   const stand=(t,o,options)=>{
     const p=point(spot,t,o)
     const person=walker([p],{...options,seed:seed+t+10,ground:o>1.22?pavement:0,idle:true,yaw:spot.yaw-Math.PI/2})
     group.people.push(person)
   }
   if(kind==='parking'){
     park(-5.85,0)
     park(5.85,0)
   }else if(kind==='works'){
     group.works.push({...spot,roadside:true,speed:0,body:{length:6,width:1.22},
       barriers:[-5,-3,-1,1,3,5].map(t=>({...point(spot,t,-1.26),kind:'barrier',radius:.2})),
       ends:[-6,6].map(t=>({kind:'barrier',path:[-1,1].map(o=>Object.values(point(spot,t,o)))}))})
     stand(1,0,{uniform:'worker'})
   }else{
     const school=kind==='school'
     park(0,0,school?{model:'partner',paint:0xffba12,schoolVan:true}:{})
     if(spot.lanes>=3)park(-.6,-spot.s.laneWidth,{signal:2,signalSince:time})
     stand(-2.6,2.4,{bag:!school})
     if(school){
       stand(2,2.4,{child:true,uniform:'school'})
       const sidewalk=walkways.at(spot.s,spot.sign)
       const crossing=sidewalk&&walkways.crossings(sidewalk)[0]
       if(crossing){
          const child=walker(sidewalk.path,{sidewalk,walkways,travelled:crossing.travelled,child:true,uniform:'school',ground:pavement,seed,speed:1.5})
          waitToCross(child,crossing)
          group.people.push(child)
       }
     }
   }
   active.set(spot,group)
   cars.push(...group.cars)
   walkers.push(...group.people)
   works.push(...group.works)
 }
 function remove(actor){
   for(const items of [cars,walkers,works]){
     const i=items.indexOf(actor)
     if(i>=0)items.splice(i,1)
   }
 }
 function refresh(time,level,hour,vehicles,goal){
   for(const [spot,group] of active){
     if(distance(spot,car)<190 && !(spot.kind==='school'&&!schoolHours(hour)&&distance(spot,car)>110))continue
     for(const a of [...group.cars,...group.people,...group.works])remove(a)
     active.delete(spot)
   }
   for(const spot of spots){
     const d=distance(spot,car)
     if(active.has(spot)||d>180||d<(time<.1?11:115))continue
     if(spot.kind==='works'&&level<5||spot.kind==='school'&&(level<5||!schoolHours(hour)))continue
     if(goal&&distance(spot,goal)<16&&!goal.bay)continue
     if(vehicles.some(v=>Math.abs(along(spot,v))<10&&Math.abs(across(spot,v))<(spot.kind==='double'?5:2.2)))continue
     add(spot,time)
   }
 }
 function update(time,level,hour,vehicles,dt,goal){
   if(time>=next){
     refresh(time,level,hour,vehicles,goal)
     next=time+1
   }
   solids.length=0
   for(const a of cars){
     const panel=doorMotion(a,car,level,dt)
     if(panel)solids.push(panel)
   }
   for(const work of works)solids.push(...work.barriers,...work.ends)
   for(const p of walkers){
     if(p.mark)walkAcross(p,time,dt,vehicles)
     else if(!p.idle)stroll(p,dt,{car,time,incidents:[],isBlocked:places.isBlocked,peers:[],ways})
   }
 }
 function reset(){
   next=0
   active.clear()
   cars.length=walkers.length=works.length=solids.length=0
 }
 return {cars,walkers,works,bays,stations,solids,remove,update,reset}
}
