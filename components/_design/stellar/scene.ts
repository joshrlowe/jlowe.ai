import { planets } from "./planets";
import { steps } from "./rays";

export const lens = /* glsl */ `
    uniform vec2 uResolution, uPointer;
    uniform float uTime, uTravel;
    uniform bool uStacked;
    uniform sampler2D uSky;
    uniform sampler2D uRays;
    const float PI = 3.14159265;
    const float Rs = .173;
    const float critical = 2.59807621;

    // The hottest part of the disk orbits fastest. Evaluate the texture
    // in disk coordinates so a filament also appears in its lensed image.
    vec3 plasma(float inverseR, vec2 orbit, float beam, float age) {
      float radius = 1./max(.0001,inverseR);
      float pixel=fwidth(radius);
      if(radius>12. || radius<2.95) return vec3(0.);
      float w=pow(3./radius,1.5);
      vec2 loc=turn(-age*.81*w)*orbit;
      float coil=radius+.095*noise(loc*5.)+.047*noise(loc*13.+radius);
      float streak=mix(noise(vec2(coil*30.,loc.x*7.+loc.y*6.)),.5,smoothstep(.015,.09,pixel));
      float fuel=noise(vec2(coil*6.,2.5*loc.y+loc.x*3.2));
      float detail=mix(noise(vec2(coil*97.,loc.y*13.)),.5,smoothstep(.006,.03,pixel));
      float depth=.19+.94*fuel*fuel+1.08*streak*streak+.28*detail;
      float edge=smoothstep(2.99,3.19,radius)*(1.-smoothstep(7.,11.8,radius));
      float heat=depth*edge*pow(3.24/radius,2.75);
      float doppler=pow(1.-.33*beam*sqrt(3./radius),-2.1);
      vec3 hue=mix(vec3(1.,.205,.041),vec3(1.,.7,.36),smoothstep(.15,1.,heat));
      hue=mix(hue,vec3(.94,.93,1.),.42*smoothstep(.4,1.25,heat*doppler));
      return heat*doppler*hue;
    }

    ${planets}

    vec3 lensAt(vec2 screen, vec2 sky, float scale, float away) {
      float t=uTime;
      float approach=1.-pow(1.-clamp(t/1.15,0.,1.),3.);
      float zoom=mix(.76,1.,approach);
      float angle=.268+.12*away+uPointer.x*.042+.011*sin(.14*t);
      float tilt=.118+.032*uPointer.y+.009*sin(.23*t)+.14*(1.-approach);
      vec2 p=turn(-angle)*(screen-uPointer*.029)/zoom;
      float radius=length(p);
      float b=radius/Rs;
      vec2 radial=p/max(radius,.00001);
      float phi=atan(sin(tilt),-radial.y*cos(tilt));
      vec4 hit=texture(uRays,vec2(b/16.,(.5+phi/PI*${steps}.)/${steps + 1}.));
      float deflect= b>16. ? 2./b+2.945/(b*b) : hit.a;
      vec2 bend=turn(angle)*radial*(.94*zoom*deflect);
      float visible=smoothstep(critical,critical+.045,b);
      vec3 background=texture(uSky,sky-bend*approach*scale).rgb;
      vec3 color=background*.74*mix(1.,visible,smoothstep(0.,.35,t));
      vec2 orbit=normalize(vec2(radial.x*sin(phi),cos(phi)/cos(tilt)));
      float beam=-radial.x;
      float lightUp=smoothstep(-.43,.61,t);
      vec3 disk=vec3(0.);
      if(b<12.5) {
        disk=plasma(hit.r,orbit,beam,t);
        disk+=plasma(hit.g,-orbit,beam,t)*.74;
        disk+=plasma(hit.b,orbit,beam,t)*.64;
      }

      // Narrow photon ring and broader light scattered by the hot gas.
      float delta=abs(radius-critical*Rs);
      float ring=exp(-delta*235.);
      float intensity=.89-.38*radial.x;
      vec3 bloom=vec3(1.,.515,.22)*ring*1.9;
      bloom+=vec3(1.,.36,.095)*(.25*exp(-delta*22.)+.11*exp(-delta*5.2));
      float band=abs(p.y+tilt*.77);
      float wing=exp(-band*8.)*exp(-abs(p.x)*1.65);
      float arc=abs(radius-.61);
      bloom+=vec3(1.,.39,.105)*(.33*exp(-arc*12.)*smoothstep(-.12,.56,p.y)+.92*wing);
      bloom+=vec3(1.,.29,.04)*.17*exp(-abs(p.y)*3.-abs(p.x)*1.8);
      float flare=exp(-abs(p.y+.056)*74.-abs(p.x+.598)*2.45);
      bloom+=vec3(1.,.55,.26)*.69*flare;
      // Keep the central shadow dark except where the near disk crosses it.
      bloom *= mix(.06,1.,smoothstep(.30,.45,radius));
      bloom += vec3(1.,.48,.11)*.42*exp(-abs(p.y+tilt*.65)*42.-abs(p.x+.48)*3.);
      vec3 light=disk*2.74+bloom*intensity;
      color+=lightUp*(1.-exp(-light));
      return color;
    }

    void main() {
      vec2 uv=gl_FragCoord.xy/uResolution;
      float w=uResolution.x, h=uResolution.y;
      float away=smoothstep(0.,1.,uTravel);
      float skyScale=.844/max(w,h);
      vec2 sky=.5+(gl_FragCoord.xy-.5*uResolution)*skyScale;
      sky+=vec2(.009,-.023)*uTravel-.006*uPointer;
      sky+=vec2(.013*sin(.026*uTime),.01*cos(.018*uTime));
      vec3 field=away>0. ? texture(uSky,sky).rgb : vec3(0.);
      vec3 color=field*mix(.74,.44,away);
      if(uTravel<1.26) {
        vec2 origin=uStacked ? vec2(.5,.716) : vec2(.735,.476);
        float size=uStacked ? min(.54*w,.223*h) : min(.312*w,.476*h);
        vec2 destination=uStacked ? vec2(.19,.804) : vec2(.167,.763);
        origin=mix(origin,destination,away);
        origin.y+=uStacked ? .377*sin(min(uTravel,1.)*PI) : .18*sin(away*PI);
        origin.y+=.45*max(0.,uTravel-1.);
        size=mix(size,.058*min(w,h),away);
        vec2 screen=(uv-origin)*uResolution/size;
        vec3 disk=lensAt(screen,sky,size*skyScale,away);
        float fade=1.-smoothstep(.91,1.26,uTravel);
        color=mix(color,disk,fade*(1.-.56*away));
        float shade=uStacked ? smoothstep(.38,.58,uv.y) : smoothstep(.30,.54,uv.x);
        color*=1.-.51*(1.-shade)*(1.-away);
      }

      if(uTravel>.16 && uTravel<1.94) {
        float arrival=smoothstep(.16,1.,uTravel);
        float departure=smoothstep(1.,1.94,uTravel);
        float size=uStacked ? min(.8*w,.52*h) : min(.53*w,.77*h);
        vec2 origin=uStacked ? vec2(1.145,.835-size/h) : vec2(-.131,-.019);
        origin.y+=(-1.2*(1.-arrival)+1.42*departure)*size/h;
        origin.x-=departure*.42;
        vec3 planet=bluePlanet((uv-origin)*uResolution/size,color);
        float mask=uStacked ? .07+.93*smoothstep(.685,.84,uv.y)*smoothstep(.48,.79,uv.x) : 1.;
        color=mix(color,planet,arrival*(1.-departure)*mask);
      }

      if(uTravel>1.23 && uTravel<2.88) {
        float arrival=smoothstep(1.23,2.,uTravel);
        float departure=smoothstep(2.,2.88,uTravel);
        float size=uStacked ? min(.256*w,.179*h) : min(.216*w,.365*h);
        vec2 origin=uStacked ? vec2(.928,.914) : vec2(1.034,.575);
        origin.y+=-.6*(1.-arrival)+.76*departure;
        origin.x+=.25*(1.-arrival);
        vec3 planet=ringedPlanet((uv-origin)*uResolution/size,color);
        float mask=uStacked ? smoothstep(.77,.905,uv.y) : smoothstep(.675,.858,uv.x);
        color=mix(color,planet,mask*arrival*(1.-departure));
      }

      if(uTravel>2.2) {
        float rise=smoothstep(2.2,3.,uTravel);
        color=mix(color,eclipse(uv,color,3.-uTravel),rise);
      }

      float vignette=smoothstep(.0,.2,uv.y)*(1.-.61*smoothstep(.80,1.,uv.y));
      color*=.55+.45*vignette;
      color+=(hash(gl_FragCoord.xy)-.5)*.012;
      pixelColor=vec4(color,1.);
    }
  `;
