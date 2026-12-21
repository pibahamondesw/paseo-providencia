import {distance} from './rules.js'

const programs=[
 {name:'Apagada'},
 {name:'Corazón · 101.3',stream:'https://playerservices.streamtheworld.com/api/livestream-redirect/CORAZON_SC'},
 {name:'Imagina · 88.1',stream:'https://playerservices.streamtheworld.com/api/livestream-redirect/IMAGINA_SC'},
 {name:'Activa · 92.5',stream:'https://playerservices.streamtheworld.com/api/livestream-redirect/ACTIVA_SC'},
 {name:'Pudahuel · 90.5',stream:'https://playerservices.streamtheworld.com/api/livestream-redirect/PUDAHUEL_SC'},
 {name:'Bío Bío · 99.7',stream:'https://unlimited3-cl.dps.live/biobiosantiago/mp3/icecast.audio'},
 {name:'Cooperativa · 93.3',stream:'https://unlimited3-cl.dps.live/cooperativafm/mp3/icecast.audio'},
 {name:'FMDos · 98.5',stream:'https://playerservices.streamtheworld.com/api/livestream-redirect/FMDOS_SC'},
 {name:'Romántica · 104.1',stream:'https://mdstrm.com/audio/639b78f7ff35df084fa7f964/icecast.audio'},
 {name:'Rock&Pop · 94.1',stream:'https://playerservices.streamtheworld.com/api/livestream-redirect/ROCK_AND_POP_SC'},
 {name:'Futuro · 88.9',stream:'https://playerservices.streamtheworld.com/api/livestream-redirect/FUTURO_SC'},
 {name:'Radio Disney · 95.3',stream:'https://mdstrm.com/audio/67fe714d82a1ac0e129ae3cc/icecast.audio'},
 {name:'Play FM · 100.9',stream:'https://mdstrm.com/audio/5c8d6406f98fbf269f57c82c/icecast.audio'},
 {name:'Radio Mapocho · 94.3',step:.173,bass:[98,130.81,146.83,98],melody:[0,7,4,12,7,4],lead:'triangle',kicks:[0,3],ticks:true,reportEvery:37},
 {name:'Cordillera FM · 101.7',step:.24,bass:[110,87.31,130.81,98],melody:[12,7,3,7,14,12,7,3],lead:'sine',kicks:[0,4],ticks:true,reportEvery:37},
 {name:'Tropical Andes · 89.9',step:.15,bass:[110,146.83,164.81,110],melody:[12,16,19,16,12,7,12,16],lead:'square',kicks:[0,4],shaker:true,reportEvery:45},
 {name:'Rock Pocuro · 97.1',step:.13,bass:[82.41,98,110,73.42],melody:[0,0,7,0,10,0,7,5],lead:'sawtooth',kicks:[0,3,4],snares:[2,6],reportEvery:50},
 {name:'Jazz Lastarria · 105.5',step:.21,bass:[73.42,98,130.81,110],melody:[10,7,4,2,14,10,9,7],lead:'sine',walk:true,ride:true,reportEvery:55},
 {name:'Clásica Santiago · 107.3',step:.19,bass:[65.41,87.31,98,65.41],melody:[0,4,7,12,16,12,7,4],lead:'triangle',arpeggio:true,reportEvery:70},
 {name:'Noticias 24 · AM 760',talk:true,reportEvery:14},
]

export const stations=programs.map(p=>p.name)
export const isLive=index=>!!programs[index]?.stream

export function bulletin(world,car,index){
 const counts=new Map()
 for(const a of world.cars){
   const name=a.edge?.s.name
   if(!name||a.speed>2||a.bike||distance(car,a)>150)continue
   counts.set(name,(counts.get(name)??0)+1)
 }
 const jam=[...counts].sort((a,b)=>b[1]-a[1])[0]
 const traffic=jam?.[1]>=4?'Tránsito lento en '+jam[0].replace(/^Av\. /,'avenida '):'Tránsito fluido en el sector'
 const weather=world.weather
 const works=world.street.works[0]
 return [traffic, 'En Santiago son las '+weather.clock+'. '+weather.label+'. '+(works?'Trabajos en '+works.name:'Seguimos con música en Providencia.'),'Panadería El Amasado. Marraquetas recién salidas del horno, todos los días en Barrio Italia.',traffic,'Noticias del barrio. Este sábado, música y talleres gratuitos en la plaza Pedro de Valdivia.'][index%5]
}

export function radio(onSilence){
 let context,channel=0,next=0,beat=0,report=0,index=0,voice,player,held=false
 function stopStream(){
   if(!player)return
   player.pause()
   player.removeAttribute('src')
   player.load()
 }
 function playStream(){
   player??=Object.assign(new Audio(),{preload:'none',onerror:()=>player.getAttribute('src')&&onSilence?.()})
   player.src=programs[channel].stream
   player.play().catch(()=>{})
 }
 function tune(value){
   channel=value
   held=false
   if(voice&&speechSynthesis.speaking)speechSynthesis.cancel()
   next=beat=report=index=0
   if(programs[channel].stream){
     context?.suspend()
     return playStream()
   }
   stopStream()
   if(channel&&!context&&window.AudioContext)context=new AudioContext()
   if(channel)context?.resume()
   else context?.suspend()
 }
 function note(pitch,time,length,volume,wave,end){
   const tone=context.createOscillator(),gain=context.createGain()
   tone.type=wave
   tone.frequency.value=pitch
   if(end)tone.frequency.exponentialRampToValueAtTime(end,time+length)
   gain.gain.setValueAtTime(0,time)
   gain.gain.linearRampToValueAtTime(volume,time+.012)
   gain.gain.exponentialRampToValueAtTime(.0001,time+length)
   tone.connect(gain).connect(context.destination)
   tone.start(time)
   tone.stop(time+length)
 }
 function play(program,time,volume){
   const {step,melody,bass:roots,lead}=program
   const bar=melody.length,i=beat%bar
   const root=roots[Math.floor(beat/bar)%roots.length]
   if(program.kicks?.includes(i))note(118,time,.14,.055*volume,'sine',39)
   if(program.snares?.includes(i))note(310,time,.09,.03*volume,'triangle',140)
   if(program.walk)note(root*2**([0,4,7,9,12,9,7,4][i]/12),time,step*.9,.05*volume,'sine')
   else if(!i||i===bar/2)note(root,time,step*3,.054*volume,'sine')
   const pitch=2*root*2**(melody[i]/12)
   const gain=lead==='square'||lead==='sawtooth'?.012:.03
   if(program.arpeggio)note(pitch,time,step*3,gain*volume,lead)
   else if(!program.walk||i%2===0||i===3)note(pitch,time,step*2,gain*volume,lead)
   if(lead==='sawtooth')note(pitch*1.5,time,step*2,gain*.7*volume,lead)
   if(program.ticks&&i%2)note(1800,time,.047,.005*volume,'triangle',700)
   if(program.shaker)note(5200,time,.03,.004*volume,'square',3000)
   if(program.ride&&i%2===0)note(4200,time,.18,.003*volume,'triangle',3600)
 }
 function update(world,car,paused){
   if(programs[channel]?.stream){
     if(paused||document.hidden){
       if(!held)stopStream()
       held=true
       return
     }
     if(held)playStream()
     held=false
     player.volume=window.speechSynthesis?.speaking?.3:1
     return
   }
   if(!context||!channel)return
   if(paused||document.hidden){
     if(context.state==='running')context.suspend()
     if(voice&&window.speechSynthesis?.speaking)speechSynthesis.cancel()
     return
   }
   if(context.state==='suspended')context.resume()
   const now=context.currentTime
   const program=programs[channel]
   if(now>report&&!window.speechSynthesis?.speaking&&window.SpeechSynthesisUtterance){
     voice=new SpeechSynthesisUtterance(program.name.split(' ·')[0]+'. '+bulletin(world,car,index++))
     voice.lang='es-CL'
     voice.volume=.69
     voice.onend=voice.onerror=()=>{voice=null}
     window.speechSynthesis.speak(voice)
     report=now+program.reportEvery
   }
   if(program.talk)return
   next=Math.max(next,now)
   while(next<now+.15){
     play(program,next,window.speechSynthesis?.speaking?.28:1)
     next+=program.step
     beat++
   }
 }
 return {tune,update}
}
