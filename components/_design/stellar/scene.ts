import { arrivalDuration, revealAt, flightEnd } from "./flight";
import { eclipse } from "./eclipse";
import { steps } from "./rays";

export const lens = /* glsl */ `
    uniform vec2 uResolution, uPointer;
    uniform vec4 uCamera;
    uniform vec3 uFlight;
    uniform vec3 uCool, uHot, uRim, uMist, uDust;
    uniform float uTime, uTravel, uDepth, uClock, uArrival, uHero;
    uniform bool uStacked;
    uniform sampler2D uSky;
    uniform highp sampler2D uRays;
    const float PI = 3.14159265;
    const float Rs = .173;
    const float critical = 2.59807621;

    // Advect each band at a fixed orbital speed. Blending adjacent bands keeps
    // the differential rotation from winding into subpixel lines over time.
    float gas(float radius, vec2 orbit, float age, float band, float pixel) {
      float speed=1.56*exp2(-.5*band);
      vec2 loc=turn(-age*speed+.56*(radius-3.))*orbit;
      vec2 arm=turn(-.83*radius)*loc;
      float arc=pow(max(0.,arm.x),10.)+.63*pow(max(0.,-arm.y),18.);
      float eddy=noise(loc*5.+vec2(0.,.42*age));
      float coil=radius+.13*eddy+.053*noise(loc*13.+radius+.11*age);
      float streak=mix(noise(vec2(coil*30.,loc.x*7.+loc.y*6.)),.5,smoothstep(.015,.09,pixel));
      float fuel=noise(vec2(coil*6.,2.5*loc.y+loc.x*3.2));
      // Thin turbulent bands shimmer when they move less than one pixel.
      // Integrate their contribution on small screens and keep the broad flow.
      float detail=.5;
      if(!uStacked) detail=mix(noise(vec2(coil*97.,loc.y*13.)),.5,smoothstep(.006,.03,pixel));
      float depth=.12+.94*fuel*fuel+1.21*streak*streak+.36*detail;
      depth*=.74+.58*noise(loc*22.+coil*2.7);
      depth*=.79+arc*(.78+1.5*eddy);
      return depth*(1.+1.08*smoothstep(.72,.94,eddy));
    }

    vec3 plasma(float inverseR, vec2 orbit, float beam, float age) {
      float radius=1./max(.0001,inverseR);
      float pixel=fwidth(radius);
      if(uStacked) pixel=max(.038,1.6*pixel);
      if(radius>12. || radius<2.95) return vec3(0.);
      float band=3.*log2(radius/3.);
      float fuel=mix(gas(radius,orbit,age,floor(band),pixel),
                     gas(radius,orbit,age,floor(band)+1.,pixel),
                     smoothstep(0.,1.,fract(band)));
      float edge=smoothstep(2.99,3.19,radius)*(1.-smoothstep(7.,11.8,radius));
      float heat=fuel*edge*pow(3.24/radius,2.75);
      float doppler=pow(1.-.33*beam*sqrt(3./radius),-2.1);
      vec3 hue=mix(vec3(1.,.205,.041),vec3(1.,.7,.36),smoothstep(.15,1.,heat));
      hue=mix(hue,vec3(.94,.93,1.),.42*smoothstep(.4,1.25,heat*doppler));
      return heat*doppler*hue;
    }

    ${eclipse}

    vec3 lensAt(vec2 screen, vec2 sky, float skyScale, float size) {
      // Slow the orbit, turbulence and glint together. The rest of the sky
      // and the camera keep their original clocks.
      float t=.22*uTime;
      float distance=uCamera.z;
      // Hold the viewing angle steady on mobile. Even a tiny tilt changes
      // which rays intersect the bright inner edge of the disk.
      float wobble=uStacked ? 0. : .024;
      float angle=.165+uPointer.x*.068+wobble*sin(.51*t)+.036*distance;
      float tilt=.14+.065*uPointer.y+wobble*sin(.64*t)-.019*distance;
      vec2 p=turn(-angle)*screen;
      float radius=length(p);
      float b=radius/Rs;
      vec2 radial=p/max(radius,.00001);
      float phi=atan(sin(tilt),-radial.y*cos(tilt));
      vec4 hit=texture(uRays,vec2(b/16.,(.5+phi/PI*${steps}.)/${steps + 1}.));
      float deflect= b>16. ? 2./b+2.945/(b*b) : hit.a;
      vec2 bend=turn(angle)*radial*(.94*deflect);
      float visible=smoothstep(critical,critical+.045,b);
      vec2 deflected=sky-bend*skyScale*size;
      vec3 background=mix(texture(uSky,deflected).rgb,textureLod(uSky,sky,3.5).rgb,
                          smoothstep(.8,1.76,radius));
      vec3 color=background*.73*visible;
      vec2 orbit=normalize(vec2(radial.x*sin(phi),cos(phi)/cos(tilt)));
      float beam=-radial.x;
      float lightUp=.86+.14*exp(-distance);
      vec3 disk=vec3(0.);
      if(b<12.5) {
        disk=plasma(hit.r,orbit,beam,t);
        disk+=plasma(hit.g,-orbit,beam,t)*.74;
        disk+=plasma(hit.b,orbit,beam,t)*.64;
      }

      // Narrow photon ring and broader light scattered by the hot gas.
      float delta=abs(radius-critical*Rs);
      float ring=exp(-delta*clamp(1.2*size,60.,235.));
      float intensity=.89-.38*radial.x;
      float glint=pow(max(0.,dot(radial,vec2(cos(1.37*t),sin(1.37*t)))),16.);
      intensity*=.95+.36*glint;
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
      bloom *= mix(.025,1.,smoothstep(.375,.45,radius));
      bloom += vec3(1.,.48,.11)*.42*exp(-abs(p.y+tilt*.65)*42.-abs(p.x+.48)*3.);
      // The disk brightens first. Scattered light peaks a moment later.
      float phase=2.*PI*uTime/5.4;
      float settled=smoothstep(1.3,${arrivalDuration},uArrival);
      float pulse=settled*(.5+.5*cos(phase));
      float halo=settled*(.5+.5*cos(phase-.46));
      vec3 light=disk*(2.03+.98*pulse)+bloom*intensity*(1.+.89*halo);
      // Compress the highlights to retain the fine bands in the disk.
      float white=1.-exp(-light.r*.91);
      float hot=1.-exp(-light.g*.92);
      vec3 metal=mix(uCool,uHot,hot);
      metal=mix(metal,vec3(1.,.974,.927),.55*smoothstep(.43,1.7,light.g));
      // At a distance the luminous core is small and nearly white.
      vec3 core=mix(uHot,vec3(1.),.3+.58*smoothstep(0.,1.7,distance));
      color+=lightUp*(white*metal+core*.44*hot*hot)*.81;
      color+=uRim*lightUp*ring*(.15+.36*pulse);
      float scatter=.28*exp(-delta*6.)+.36*wing;
      vec3 glow=mix(uCool,uHot,.42)*scatter*halo*smoothstep(.39,.49,radius);
      color+=glow*max(vec3(0.),1.-color);
      color+=uCool*.26*exp(-abs(p.y)*3.7-abs(p.x)*.95)*lightUp*smoothstep(.16,.53,radius);
      return color;
    }

    // The gas drifts independently of the distant stars. Two scales of the
    // seamless noise texture give the filaments a slow rolling motion.
    vec3 dustLight(vec2 sky) {
      vec2 drift=vec2(.0022,-.0013)*uTime;
      float curl=clouds(sky*1.42+drift);
      float wisp=clouds(sky*2.5-curl*.17-drift);
      float band=sky.y-.53*sky.x-.24+.23*(curl-.5);
      float filament=exp(-abs(band+.065*(wisp-.5))*13.);
      float light=smoothstep(.35,.87,.56*curl+.44*wisp)*filament;
      vec3 dust=mix(uMist,uDust,
                    smoothstep(.6,.94,curl+.18*wisp));
      return dust*light;
    }

    // Keep the parallax of nearby particles readable while the distant
    // system goes from a few pixels across to filling the hero.
    float lensDistance() {
      return uCamera.z*(1.+.92*uCamera.z);
    }

    // Backlit dust in two depth planes. The dark foreground wisps occlude
    // the more distant, glowing band as the camera passes through it.
    vec3 nebula(vec2 ray, out float starlight) {
      float z=lensDistance();
      vec2 p=turn(-.39)*ray;
      vec2 far=p*(1.+.10*z)+vec2(.54,.29);
      float haze=clouds(far*.76);
      float curl=clouds(far*1.83+.12*haze);
      float grain=clouds(far*5.1+vec2(.12,.18)*curl);
      float y=far.y-.32+.16*(haze-.5)+.066*(curl-.5)+.029*(grain-.5);
      float arm=exp(-abs(y)*13.);
      float scatter=arm*(.36+.8*curl+.7*grain);
      vec2 front=p*(1.+.36*z)+vec2(.3,.48);
      float veil=clouds(front*1.19);
      float filament=clouds(front*3.4+vec2(.08,.22)*veil);
      float grainFine=clouds(front*7.3+.24*filament);
      float lane=front.y-.48+.22*(veil-.5)+.06*(filament-.5)+.021*(grainFine-.5);
      float extinction=exp(-abs(lane)*23.)*smoothstep(.25,.74,filament+.23*veil);
      starlight=(.56+.42*curl+.94*scatter)*(1.-.85*extinction);
      vec3 gas=mix(uMist*.56,vec3(.75,.68,.57),smoothstep(.27,.87,haze+.23*grain));
      float density=scatter*(.36+.8*grain)*(.65+.64*grainFine)*(1.-.95*extinction);
      vec3 cluster=textureLod(uSky,far*1.46,0.).rgb;
      return density*(gas*.385+max(vec3(0.),cluster-.04)*.68);
    }

    // Project the sightline through sheets of illuminated gas. The distance
    // along a ray to each sheet is inversely proportional to its angular
    // radius. Nearby wisps pass the camera first as the aperture opens.
    vec3 wake(vec2 ray) {
      float r=max(.001,length(ray));
      vec2 dir=ray/r;
      float a=atan(dir.y,dir.x+1e-6)/(2.*PI);
      float z=.39/(r+.035)-uFlight.x;
      vec2 uv=vec2(a,.052*z);
      float ridge=textureLod(uSky,uv+vec2(.34,.51),2.).a;
      float flow=textureLod(uSky,uv*vec2(3.,.62)+.11*ridge,2.).a;
      float folds=a+.039*(ridge-.5)+.01*(flow-.5);
      float strands=textureLod(uSky,vec2(9.*folds,.016*z)+.24*flow,2.8).a;
      float threads=textureLod(uSky,vec2(39.*folds,.006*z)+.16*strands,4.).a;
      float lamp=pow(abs(dot(dir,vec2(.92,.39))),5.);
      float density=max(0.,.59*flow+.41*ridge+.31*strands+.25*threads-.666);
      float depth=.48+1.52*lamp+.98*strands;
      float energy=density*density*depth;
      // A wider, cooler sheet nearer the viewer moves independently.
      vec2 pos=vec2(4.*a,.035*(.94/(r+.045)-uFlight.x));
      float veil=textureLod(uSky,pos+vec2(.025*flow,.4),2.5).a;
      float lace=textureLod(uSky,pos*vec2(6.,.48)+.15*veil,3.7).a;
      float fog=smoothstep(.48,.94,veil+.42*(lace-.5));
      vec3 tone=mix(uMist,uCool,.18+.6*strands);
      tone=mix(tone,mix(uHot,vec3(.9,.96,1.),.66),smoothstep(.03,.56,energy));
      vec3 light=tone*(.03+1.55*energy)+mix(uCool,uRim,.22)*(.16+.25*lamp)*fog;
      // A brief lift in scattered light as the last filaments sweep past.
      float lift=4.*uFlight.z*(1.-uFlight.z);
      float open=.018+.26*(1.-uFlight.z)*(1.-uFlight.z);
      float gate=smoothstep(open*.45,open+.06,r);
      return light*gate*(1.+1.42*lift)*uFlight.z;
    }

    // Occasional short trails pass between the camera and the distant dust.
    float meteor(vec2 uv) {
      float clock=uTime+3.;
      float cycle=floor(clock/11.);
      float t=mod(clock,11.);
      if(t>1.32) return 0.;
      float seed=hash(vec2(cycle,31.5));
      vec2 origin=vec2(.08+.84*seed,.67+.22*hash(vec2(cycle,17.)));
      vec2 direction=vec2(seed>.5 ? -.86 : .86,-.51);
      vec2 p=(uv-origin-uPointer*.023)*uResolution/max(uResolution.x,uResolution.y);
      float tail=t*.265-dot(p,direction);
      float width=abs(dot(p,vec2(-direction.y,direction.x)));
      float fade=smoothstep(0.,.25,t)*(1.-smoothstep(.69,1.32,t));
      return fade*exp(-width*1700.-abs(tail)*(tail<0.?1300.:20.));
    }

    void main() {
      vec2 uv=gl_FragCoord.xy/uResolution;
      float w=uResolution.x, h=uResolution.y;
      float skyScale=.844/max(w,h);
      vec2 view=(uv-.5-uCamera.xy)*uResolution*skyScale;
      vec2 pan=uPointer*uResolution*skyScale;
      vec2 sky=.5+view-.012*pan+vec2(.005,-.026)*uTravel;
      sky+=vec2(.032*sin(.056*uTime),.019*cos(.072*uTime));
      float home=1.-smoothstep(.07,.66,uTravel);
      float passage=smoothstep(0.,.98,uCamera.z);
      // The baked stars are sampled sharply only where they are being lensed.
      // Elsewhere use the distant haze and let the point pass resolve each star.
      vec3 field=textureLod(uSky,sky,3.5).rgb;
      vec3 color=field*mix(.42,.69,home);
      float edges=smoothstep(.12,.5,abs(uv.x-.5));
      float visibility=mix(.23+.34*edges,.92,home);
      vec3 dust=dustLight(.5+view-.025*pan-vec2(.0,.057*uTravel));
      dust+=mix(uCool,uHot,.6)*meteor(uv);
      dust*=mix(.37+.51*edges,.9,home);
      if(passage>0.) {
        float starlight;
        vec2 ray=(uv-vec2(.5,uCamera.w)-uCamera.xy)*uResolution/max(w,h);
        // Weak deflection outside the ring bends the luminous dust lane too.
        float angularSize=min(w*.397,h*uHero*(uStacked?.205:.248))/((1.+lensDistance())*max(w,h));
        ray*=1.-.36*angularSize*angularSize/max(.46*angularSize*angularSize,dot(ray,ray));
        vec3 band=nebula(ray,starlight);
        dust=dust*(1.-.66*passage)+band*passage;
        visibility*=mix(1.,starlight,passage);
      }

      if(home>0.) {
        vec2 center=vec2(.5,uCamera.w+uTravel*uHero)+uCamera.xy;
        float radius=min(w*.397,h*uHero*(uStacked?.205:.248));
        float size=radius/(1.+lensDistance());
        vec2 screen=(uv-center)*uResolution/size-uPointer*vec2(.081,.035)*(1.-passage);
        float area=1.-smoothstep(2.5,3.8,length(screen));
        if(area>0.){
          color=mix(color,lensAt(screen,sky,skyScale,size),home*area);
          float outside=smoothstep(.65,1.52,length(screen));
          dust*=outside;
          visibility*=mix(1.,outside,home);
        }
      }
      if(uFlight.z>0.) {
        vec2 ray=(uv-vec2(.5,uCamera.w)-uCamera.xy)*uResolution/max(w,h);
        float r=length(ray);
        float speed=uFlight.z;
        dust*=1.-.89*speed;
        color+=wake(ray);
        float scatter=4.*speed*(1.-speed);
        vec3 bloom=mix(uCool,vec3(.78,.88,1.),.29);
        color+=bloom*scatter*.34*exp(-r*8.);
      }
      color+=dust;
      // Let the pocket of sky behind the biography and controls settle into shadow.
      float shade=smoothstep(.34,.63,1.-uv.y)*exp(-pow(abs(uv.x-.5)*3.,2.));
      float contrast=1.-.39*shade*home*smoothstep(${revealAt},${flightEnd},uArrival);
      color*=contrast;
      visibility*=contrast*(1.-.42*(1.-passage)*home*smoothstep(.34,.57,1.-uv.y)*(1.-edges));
      if(uTravel>2.2) {
        float rise=smoothstep(2.2,3.,uTravel);
        float transmission;
        color=mix(color,eclipse(uv,color,3.-uTravel,transmission),rise);
        visibility*=mix(1.,transmission,rise);
      }

      float vignette=smoothstep(.0,.2,uv.y)*(1.-.61*smoothstep(.80,1.,uv.y));
      float exposure=(.61+.39*vignette)*(1.-.7*max(0.,uDepth-1.));
      color*=exposure;
      color+=(hash(gl_FragCoord.xy)-.5)*.012;
      pixelColor=vec4(color,visibility*exposure);
    }
  `;
