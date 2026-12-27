import { atmosphere, softenReflection, windowClock } from './atmosphere.js'

const beading = `
  if(wet>.02){
    vec3 lean=abs(coatFacing);
    float flat_=step(.55,lean.y);
    vec2 skin=mix(vec2(lean.x>.6?coatSpot.z:coatSpot.x,coatSpot.y),coatSpot.xz,flat_);
    float detail=1.-smoothstep(.3,.95,(fwidth(skin.x)+fwidth(skin.y))*30.);
    if(detail>0.){
      vec2 bump=vec2(0.);
      for(int layer=0;layer<2;layer++){
        vec2 grid=skin*(layer==0?27.:52.)+float(layer)*3.7;
        vec2 cell=floor(grid);
        float luck=coatHash(cell),size=.12+.3*coatHash(cell+9.);
        vec2 away=fract(grid)-.5-(vec2(coatHash(cell+3.),coatHash(cell+5.))-.5)*.5;
        bump+=away/size*smoothstep(size,size*.72,length(away))*step(luck,.55*wet);
      }
      float lane=floor(skin.x*17.),run=coatHash(vec2(lane,2.));
      float drip=fract(skin.y*.9+windowClock*(.12+.3*run)+run*7.);
      float along=fract(skin.x*17.)-.5+.18*sin(skin.y*31.+run*9.);
      float streak=(1.-flat_)*step(run,.4)*smoothstep(.16,.05,abs(along))*smoothstep(.0,.05,drip)*smoothstep(.5,.06,drip);
      bump+=vec2(along*5.,0.)*streak;
      float shadeSide=dot(bump,vec2(.35,-.8));
      diffuseColor.rgb*=1.-.5*clamp(shadeSide,0.,1.)*detail*wet;
      totalEmissiveRadiance+=horizon*.42*smoothstep(.45,.9,-shadeSide)*detail*wet;
      normal=normalize(normal+vec3(bump*.75,0.)*detail*wet);
    }
  }`

export const ownCoat = { value: 0 }

export function wetCoat(shader, rain = ownCoat) {
  softenReflection(shader)
  Object.assign(shader.uniforms, { wet: rain, windowClock, horizon: atmosphere.horizon })
  shader.vertexShader =
    'varying vec3 coatSpot;varying vec3 coatFacing;\n' +
    shader.vertexShader.replace('#include <project_vertex>', 'coatSpot=transformed;coatFacing=normal;\n#include <project_vertex>')
  shader.fragmentShader =
    `varying vec3 coatSpot;varying vec3 coatFacing;uniform float wet;uniform float windowClock;uniform vec3 horizon;
    float coatHash(vec2 p){return fract(sin(dot(p,vec2(27.17,91.7)))*7919.31);}\n` +
    shader.fragmentShader
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${beading}`)
      .replace('float facingEye=', 'specularStrength*=1.+.9*wet;\nfloat facingEye=')
}
