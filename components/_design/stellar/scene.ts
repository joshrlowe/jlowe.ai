import { planets } from "./planets";
import { steps } from "./rays";

export const lens = /* glsl */ `
    uniform vec2 uResolution, uPointer;
    uniform float uTime, uTravel, uDepth, uClock;
    uniform sampler2D uDay, uNight;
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
      float eddy=noise(loc*5.+vec2(0.,.29*age));
      float coil=radius+.13*eddy+.053*noise(loc*13.+radius+.11*age);
      float streak=mix(noise(vec2(coil*30.,loc.x*7.+loc.y*6.)),.5,smoothstep(.015,.09,pixel));
      float fuel=noise(vec2(coil*6.,2.5*loc.y+loc.x*3.2));
      float detail=mix(noise(vec2(coil*97.,loc.y*13.)),.5,smoothstep(.006,.03,pixel));
      float depth=.19+.94*fuel*fuel+1.08*streak*streak+.28*detail;
      float edge=smoothstep(2.99,3.19,radius)*(1.-smoothstep(7.,11.8,radius));
      float heat=depth*(1.+1.08*smoothstep(.72,.94,eddy))*edge*pow(3.24/radius,2.75);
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

    // Moving foreground stars are independent of the more distant dust.
    vec3 nearStars(vec2 sky) {
      vec2 drift=sky*.73-uPointer*.009+vec2(.014*sin(.073*uTime),-.034*uTravel);
      vec3 light=texture(uSky,drift).rgb;
      return max(vec3(0.),light-.19)*(.36+.13*cos(3.*uTime+drift.x*310.));
    }
    float meteor(vec2 uv,float aspect) {
      float cycle=uClock/23.;
      float t=fract(cycle)*23.;
      if(t>1.16)return 0.;
      float seed=hash(vec2(floor(cycle),11.));
      vec2 delta=uv-vec2(.27+.66*seed,.83+.1*seed);
      vec2 path=turn(-.51)*vec2(delta.x*aspect,delta.y);
      float tail=path.x+.39*t;
      return smoothstep(0.,.18,t)*(1.-smoothstep(.61,1.16,t))*
        smoothstep(-.004,.002,tail)*exp(-tail*24.-abs(path.y)*910.);
    }

    void main() {
      vec2 uv=gl_FragCoord.xy/uResolution;
      float w=uResolution.x, h=uResolution.y;
      float away=smoothstep(0.,1.,uTravel);
      float skyScale=.844/max(w,h);
      vec2 sky=.5+(gl_FragCoord.xy-.5*uResolution)*skyScale;
      sky+=vec2(.009,-.023)*uTravel-.006*uPointer;
      sky+=vec2(.013*sin(.026*uTime),.01*cos(.018*uTime));
      vec3 foreground=nearStars(sky)+vec3(.65,.83,1.)*meteor(uv,w/h);
      vec3 field=away>0. ? texture(uSky,sky).rgb : vec3(0.);
      float zoom=min(1.,uDepth);
      vec3 color=field*mix(.74,.44,away);
      if(uTravel<1.26 && zoom<1.) {
        vec2 origin=uStacked ? vec2(.5,.716) : vec2(.735,.476);
        float size=uStacked ? min(.54*w,.223*h) : min(.312*w,.476*h);
        vec2 destination=uStacked ? vec2(.16,.814) : vec2(.112,.854);
        origin=mix(origin,destination,away);
        origin.y+=uStacked ? .377*sin(min(uTravel,1.)*PI) : .18*sin(away*PI);
        origin.y+=.45*max(0.,uTravel-1.);
        size=mix(size,.058*min(w,h),away);
        vec2 screen=(uv-origin)*uResolution/size;
        vec3 disk=lensAt(screen,sky,size*skyScale,away);
        foreground*=smoothstep(.8,1.42,length(screen));
        float fade=(1.-zoom)*(1.-smoothstep(.91,1.26,uTravel));
        color=mix(color,disk,fade*(1.-.56*away));
        float shade=uStacked ? smoothstep(.38,.58,uv.y) : smoothstep(.30,.54,uv.x);
        color*=1.-.51*(1.-shade)*(1.-away);
      }

      color+=foreground;
      if(uTravel>.16 && uTravel<1.94) {
        float arrival=smoothstep(.16,1.,uTravel);
        float departure=smoothstep(1.,1.94,uTravel);
        float size=uStacked ? min(.36*w,.191*h) : min(.254*w,.403*h);
        vec2 origin=uStacked ? vec2(.56,.702) : vec2(.196,.421);
        origin+=vec2(.008*sin(.088*uClock),.009*cos(.078*uClock))+.009*uPointer;
        size*=1.+zoom*.91;
        origin+=zoom*(uStacked ? vec2(.59,.13) : vec2(-.37,-.01));
        origin.y+=uStacked ? uTravel-1. : -1.05*(1.-arrival)+.91*departure;
        origin.x-=departure*.42;
        vec3 planet=bluePlanet((uv-origin)*uResolution/size,color);
        float mask=uStacked ? smoothstep(.47,.585,uv.y+1.-uTravel) : 1.-smoothstep(.438,.522,uv.x);
        planet*=1.-.4*zoom;
        color=mix(color,planet,arrival*(1.-departure)*mask);
      }

      if(uTravel>1.23 && uTravel<2.88) {
        float arrival=smoothstep(1.23,2.,uTravel);
        float departure=smoothstep(2.,2.88,uTravel);
        float size=uStacked ? min(.264*w,.152*h) : min(.208*w,.35*h);
        size*=1.+.67*zoom;
        vec2 origin=uStacked ? vec2(.91,.9) : vec2(.994,.555);
        origin+=zoom*vec2(.054,uStacked ? .002 : .27)+.012*vec2(sin(.075*uClock),cos(.101*uClock))+.013*uPointer;
        origin.y+=uStacked ? uTravel-2. : -.6*(1.-arrival)+.76*departure;
        origin.x+=.25*(1.-arrival);
        vec3 planet=ringedPlanet((uv-origin)*uResolution/size,color);
        float mask=uStacked ? smoothstep(.735,.88,uv.y+2.-uTravel) : smoothstep(.684,.84,uv.x);
        planet*=1.-.56*zoom;
        color=mix(color,planet,mask*arrival*(1.-departure));
      }

      if(uTravel>2.2) {
        float rise=smoothstep(2.2,3.,uTravel);
        color=mix(color,eclipse(uv,color,3.-uTravel),rise);
      }

      float vignette=smoothstep(.0,.2,uv.y)*(1.-.61*smoothstep(.80,1.,uv.y));
      color*=(.55+.45*vignette)*(1.-.86*max(0.,uDepth-1.));
      color+=(hash(gl_FragCoord.xy)-.5)*.012;
      pixelColor=vec4(color,1.);
    }
  `;
