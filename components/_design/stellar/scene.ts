import { planets } from "./planets";
import { steps } from "./rays";

export const lens = /* glsl */ `
    uniform vec2 uResolution, uPointer;
    uniform float uTime, uTravel, uDepth, uClock, uArrival, uHero;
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

    vec3 lensAt(vec2 screen, vec2 sky, float skyScale, float size) {
      float t=uTime;
      float approach=smoothstep(1.05,2.3,uArrival);
      float zoom=mix(.16,1.,approach);
      float angle=.154+uPointer.x*.021+.009*sin(.15*t);
      float tilt=.117+.021*uPointer.y+.01*sin(.26*t)+.165*(1.-approach);
      vec2 p=turn(-angle)*(screen-uPointer*.029)/zoom;
      float radius=length(p);
      float b=radius/Rs;
      vec2 radial=p/max(radius,.00001);
      float phi=atan(sin(tilt),-radial.y*cos(tilt));
      vec4 hit=texture(uRays,vec2(b/16.,(.5+phi/PI*${steps}.)/${steps + 1}.));
      float deflect= b>16. ? 2./b+2.945/(b*b) : hit.a;
      vec2 bend=turn(angle)*radial*(.94*zoom*deflect);
      float visible=smoothstep(critical,critical+.045,b);
      vec3 background=texture(uSky,sky-bend*approach*skyScale*size).rgb;
      vec3 color=background*.73*mix(1.,visible,approach);
      vec2 orbit=normalize(vec2(radial.x*sin(phi),cos(phi)/cos(tilt)));
      float beam=-radial.x;
      float lightUp=smoothstep(1.34,2.16,uArrival);
      vec3 disk=vec3(0.);
      if(b<12.5) {
        disk=plasma(hit.r,orbit,beam,t);
        disk+=plasma(hit.g,-orbit,beam,t)*.74;
        disk+=plasma(hit.b,orbit,beam,t)*.64;
      }

      // Narrow photon ring and broader light scattered by the hot gas.
      float delta=abs(radius-critical*Rs);
      float ring=exp(-delta*clamp(1.2*size*zoom,95.,235.));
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
      vec3 light=disk*1.85+bloom*intensity;
      // A thin warm core through silvery gas. Let the flare subside as the name appears.
      float white=1.-exp(-light.r*.95);
      float hot=1.-exp(-light.g*1.1);
      vec3 metal=mix(vec3(.48,.65,.92),vec3(.98,.89,.72),hot);
      float settle=smoothstep(2.06,2.91,uArrival);
      color+=lightUp*(white*metal+vec3(.39,.34,.28)*hot)*(1.-settle*.2);
      color+=vec3(1.,.59,.27)*lightUp*ring*.3;
      float ray=exp(-abs(screen.y+.06)*86.-abs(screen.x)*1.12);
      color+=lightUp*vec3(.69,.82,1.)*(ray*.38+exp(-radius*1.41)*.27)*(1.-settle);
      return color;
    }

    // Moving foreground stars are independent of the more distant dust.
    vec3 nearStars(vec2 sky) {
      vec2 drift=sky*.73-uPointer*.009+vec2(.014*sin(.073*uTime),-.034*uTravel);
      vec3 light=texture(uSky,drift).rgb;
      return max(vec3(0.),light-.19)*(.36+.13*cos(3.*uTime+drift.x*310.));
    }
    void main() {
      vec2 uv=gl_FragCoord.xy/uResolution;
      float w=uResolution.x, h=uResolution.y;
      float zoom=min(1.,uDepth);
      float skyScale=.844/max(w,h);
      vec2 sky=.5+(gl_FragCoord.xy-.5*uResolution)*skyScale;
      sky+=vec2(.005,-.018)*uTravel-.004*uPointer;
      sky+=vec2(.011*sin(.023*uTime),.009*cos(.016*uTime));
      float home=1.-smoothstep(.07,.66,uTravel);
      vec3 field=texture(uSky,sky).rgb;
      vec3 color=field*mix(.26,.72,home);
      vec3 stars=nearStars(sky);
      float clear=smoothstep(.66,1.64,uArrival);

      if(home>0. && uArrival>1.05) {
        float align=smoothstep(1.37,2.65,uArrival);
        float focal=mix(.404,uStacked?.278:.27,align);
        vec2 center=vec2(.5,1.-(focal-uTravel)*uHero);
        float radius=min(w*.285,h*uHero*(uStacked?.165:.173));
        float size=radius*mix(1.63,1.,align);
        vec2 screen=(uv-center)*uResolution/size;
        float area=1.-smoothstep(2.5,3.8,length(screen));
        if(area>0.){
          color=mix(color,lensAt(screen,sky,skyScale,size),home*area);
          stars*=smoothstep(.7,1.35,length(screen));
        }
        // Scattered light along the disk, dim across the reading area.
        vec2 p=turn(-.154)*screen;
        color+=vec3(.10,.18,.28)*exp(-abs(p.y)*3.7-abs(p.x)*.95)*home*align;
      }
      color+=stars*mix(.32,.9,home);
      // Let the pocket of sky behind the biography and controls settle into shadow.
      float shade=smoothstep(.34,.63,1.-uv.y)*exp(-pow(abs(uv.x-.5)*3.,2.));
      color*=1.-.33*shade*home*smoothstep(2.18,2.96,uArrival);
      vec2 path=(uv-vec2(.5,.515+.08*smoothstep(.75,1.8,uArrival)))*uResolution/h;
      color*=mix(.11,1.,clear);
      color+=vec3(.085,.16,.31)*(1.-clear)*(.22+exp(-length(path)*4.));
      color+=vec3(.53,.74,1.)*exp(-8.*abs(uArrival-1.15)-length(path)*11.)*.56;

      if(uTravel>.08 && uTravel<1.96) {
        float arrival=smoothstep(.08,.91,uTravel);
        float departure=smoothstep(1.,1.96,uTravel);
        // Only the limb crosses the edge of the frame, leaving room for the biography.
        float size=max(.82*h,.57*w);
        float limb=uStacked?.05:mix(.126,.205,zoom);
        vec2 origin=vec2(-size/w+limb,mix(.68,.48,zoom));
        origin.y+=(-1.42*(1.-arrival)+1.32*departure)*size/h;
        origin.x-=.085*departure;
        vec2 planetCoord=(uv-origin)*uResolution/size;
        if(length(planetCoord)<1.48){
          vec3 earth=bluePlanet(planetCoord,color);
          float veil=uStacked?.28:.5;
          veil*=mix(smoothstep(.26,.64,uv.y),1.,zoom);
          color=mix(color,earth,veil*arrival*(1.-departure));
        }
      }

      if(uTravel>2.2) {
        float rise=smoothstep(2.2,3.,uTravel);
        color=mix(color,eclipse(uv,color,3.-uTravel),rise);
      }

      float vignette=smoothstep(.0,.2,uv.y)*(1.-.61*smoothstep(.80,1.,uv.y));
      color*=(.61+.39*vignette)*(1.-.7*max(0.,uDepth-1.));
      color+=(hash(gl_FragCoord.xy)-.5)*.012;
      pixelColor=vec4(color,1.);
    }
  `;
