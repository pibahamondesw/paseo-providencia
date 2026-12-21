import * as T from 'three'
import {clamp} from './drive.js'

export function swept(x,y,previous,angle){
 return [-.5,.075].some(pivot=>{
   const radius=Math.hypot(x-pivot,y)
   const direction=Math.atan2(pivot-x,y)
   return radius>.14&&radius<.56&&direction>=Math.min(previous,angle)-.053&&direction<=Math.max(previous,angle)+.012
 })
}

export function windshield(interior){
 const canvas=document.createElement('canvas')
 canvas.width=1024
 canvas.height=512
 const ctx=canvas.getContext('2d')
 const map=new T.CanvasTexture(canvas)
 map.generateMipmaps=false
 map.minFilter=T.LinearFilter
 map.colorSpace=T.SRGBColorSpace
 const pane=new T.Mesh(new T.PlaneGeometry(1.42,.71),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
 pane.rotation.x=.58
 pane.position.set(0,1.016+.355*Math.cos(.58),-.84+.355*Math.sin(.58)+.012)
 interior.add(pane)
 const drops=[]
 let previous=-1.48, fog=0, dirt=0, due=0, spray=0
 function draw(){
    ctx.clearRect(0,0,1024,512)
    if(fog>.005){
      const mist=ctx.createRadialGradient(450,277,70,450,277,480)
      mist.addColorStop(0,'rgba(212,225,237,'+fog*.12+')')
      mist.addColorStop(1,'rgba(212,225,237,'+fog*.65+')')
      ctx.fillStyle=mist
      ctx.fillRect(0,0,1024,512)
    }
    for(const d of drops){
      const x=d.x*720+512,y=512-d.y*720,r=d.r
      ctx.fillStyle=d.dirt?'#74512e69':'#2643635e'
      ctx.beginPath()
      ctx.ellipse(x,y,r,r*(d.dirt?.65:1.45),0,0,7)
      ctx.fill()
      if(!d.dirt){
        ctx.fillStyle='#ecfaffb0'
        ctx.beginPath()
        ctx.arc(x-r*.26,y-r*.53,r*.44,0,7)
        ctx.fill()
      }
    }
    map.needsUpdate=true
 }
 return (car,shown,dt,rain,wipers)=>{
   spray=car.washing?.96:Math.max(0,spray-dt)
   const angle=wipers(dt,Math.max(rain,spray?1:0))
   const speed=Math.abs(car.speed)
   fog=clamp(fog+dt*(car.defrost?-.6:rain*.024-.006),0,.84)
   dirt+=speed*dt*(car.onGrass?.8:.024)
   for(let i=drops.length-1;i>=0;i--){
     const d=drops[i]
     if(!d.dirt){
       d.y+=dt*(speed*.004-.035)*d.r
       d.x+=d.x*speed*.006*dt
       d.life-=dt
     }
     if(d.life<=0||d.y<0||d.y>.71||Math.abs(d.x)>.71||d.dirt&&spray||!d.dirt&&swept(d.x,d.y,previous,angle))drops.splice(i,1)
   }
   previous=angle
   const count=Math.floor(dt*(rain*(180+speed*10)+(car.washing?440:0))+Math.random())
   for(let i=0;i<count&&drops.length<650;i++){
     drops.push({x:(Math.random()-.5)*1.36,y:Math.random()*(car.washing?.44:.7),r:.75+Math.random()*2,life:2+Math.random()*5})
   }
   if(dirt>=1){
     dirt=0
     if(drops.length<650&&!spray)drops.push({x:Math.random()*1.26-.63,y:Math.random()*.6,r:1.5+Math.random()*4,dirt:true,life:Infinity})
   }
   pane.visible=shown&&(drops.length>0||fog>.005)
   due-=dt
   if(pane.visible&&due<=0){draw();due=.033}
 }
}
