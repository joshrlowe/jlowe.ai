import { eclipse } from "./eclipse";
import { steps } from "./rays";

export const lens = /* glsl */ `
    uniform vec2 uResolution, uPointer;
    uniform float uTime, uTravel, uDepth, uClock, uArrival, uHero;
    uniform bool uStacked;
    uniform sampler2D uSky;
    uniform sampler2D uRays;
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
      float detail=mix(noise(vec2(coil*97.,loc.y*13.)),.5,smoothstep(.006,.03,pixel));
      float depth=.17+1.08*fuel*fuel+1.14*streak*streak+.26*detail;
      depth*=.79+arc*(.78+1.5*eddy);
      return depth*(1.+1.08*smoothstep(.72,.94,eddy));
    }

    vec3 plasma(float inverseR, vec2 orbit, float beam, float age) {
      float radius=1./max(.0001,inverseR);
      float pixel=fwidth(radius);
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
      float t=uTime;
      float approach=smoothstep(1.05,2.3,uArrival);
      float zoom=mix(.16,1.,approach);
      float angle=.165+uPointer.x*.068+.024*sin(.51*t);
      float tilt=.14+.065*uPointer.y+.024*sin(.64*t)+.165*(1.-approach);
      vec2 p=turn(-angle)*screen/zoom;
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
      bloom *= mix(.06,1.,smoothstep(.30,.45,radius));
      bloom += vec3(1.,.48,.11)*.42*exp(-abs(p.y+tilt*.65)*42.-abs(p.x+.48)*3.);
      vec3 light=disk*2.03+bloom*intensity;
      // A thin warm core through silvery gas. Let the flare subside as the name appears.
      float white=1.-exp(-light.r*.95);
      float hot=1.-exp(-light.g*1.1);
      vec3 metal=mix(vec3(.48,.65,.92),vec3(.98,.89,.72),hot);
      float settle=smoothstep(2.06,2.91,uArrival);
      color+=lightUp*(white*metal+vec3(.39,.34,.28)*hot)*(1.-settle*.2);
      color+=vec3(1.,.59,.27)*lightUp*ring*.3;
      color+=vec3(.10,.18,.28)*exp(-abs(p.y)*3.7-abs(p.x)*.95)*lightUp;
      float ray=exp(-abs(screen.y+.06)*86.-abs(screen.x)*1.12);
      color+=lightUp*vec3(.69,.82,1.)*(ray*.38+exp(-radius*1.41)*.27)*(1.-settle);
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
      vec3 dust=mix(vec3(.10,.23,.49),vec3(.54,.28,.125),
                    smoothstep(.6,.94,curl+.18*wisp));
      return dust*light;
    }

    // The closest stars have their own depth, color and twinkle rates.
    vec3 foreground(vec2 sky) {
      vec2 grid=sky*16.;
      vec2 cell=floor(grid);
      float seed=hash(cell+71.);
      vec2 point=.17+.66*vec2(hash(cell),hash(cell+4.27));
      vec2 d=(fract(grid)-point)*112.;
      float r2=dot(d,d);
      float pulse=.5+.5*sin((1.1+1.6*seed)*uTime+cell.x*29.+cell.y*19.);
      float peak=pow(seed,9.);
      float core=exp(-r2/(.45+.72*peak));
      float halo=exp(-sqrt(r2)*.32);
      vec2 spike=exp(-abs(d)*2.1-abs(d.yx)*.26);
      vec3 tint=mix(vec3(.53,.76,1.),vec3(1.,.72,.43),smoothstep(.64,.9,hash(cell-9.)));
      return tint*(.47+.68*pulse)*(.34+.9*peak)*
        (core+peak*(.26*halo+.42*(spike.x+spike.y)));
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
      vec2 view=(gl_FragCoord.xy-.5*uResolution)*skyScale;
      vec2 pan=uPointer*uResolution*skyScale;
      vec2 sky=.5+view-.012*pan+vec2(.005,-.026)*uTravel;
      sky+=vec2(.032*sin(.056*uTime),.019*cos(.072*uTime));
      float home=1.-smoothstep(.07,.66,uTravel);
      float clear=smoothstep(.66,1.64,uArrival);
      vec3 field=texture(uSky,sky).rgb;
      vec3 color=field*mix(.48,.73,home);
      vec3 stars=vec3(0.);
      if(clear>0.) {
        // Parallax increases progressively from the dust to the nearest stars.
        vec2 drift=view-.042*pan+vec2(.0042*uTime,-.082*uTravel);
        vec3 middle=texture(uSky,.32+.74*drift).rgb;
        stars=max(vec3(0.),middle-.14)*.67;
        stars+=dustLight(.5+view-.025*pan-vec2(.0,.057*uTravel));
        stars+=foreground(.76+view-.078*pan+vec2(.006*uTime,-.138*uTravel));
        stars+=vec3(.66,.8,1.)*meteor(uv);
        float edges=smoothstep(.12,.5,abs(uv.x-.5));
        stars*=clear*mix(.37+.51*edges,.93,home);
      }

      if(home>0. && uArrival>1.05) {
        float align=smoothstep(1.37,2.65,uArrival);
        float focal=mix(.404,uStacked?.269:.262,align);
        vec2 center=vec2(.5,1.-(focal-uTravel)*uHero);
        float radius=min(w*.397,h*uHero*(uStacked?.205:.248));
        float size=radius*mix(1.34,1.,align);
        vec2 screen=(uv-center)*uResolution/size-uPointer*vec2(.081,.035)*align;
        float area=1.-smoothstep(2.5,3.8,length(screen));
        if(area>0.){
          color=mix(color,lensAt(screen,sky,skyScale,size),home*area);
          stars*=smoothstep(.64,1.5,length(screen));
        }
      }
      color+=stars;
      // Let the pocket of sky behind the biography and controls settle into shadow.
      float shade=smoothstep(.34,.63,1.-uv.y)*exp(-pow(abs(uv.x-.5)*3.,2.));
      color*=1.-.33*shade*home*smoothstep(2.18,2.96,uArrival);
      vec2 path=(uv-vec2(.5,.515+.08*smoothstep(.75,1.8,uArrival)))*uResolution/h;
      color*=mix(.11,1.,clear);
      color+=vec3(.085,.16,.31)*(1.-clear)*(.22+exp(-length(path)*4.));
      color+=vec3(.53,.74,1.)*exp(-8.*abs(uArrival-1.15)-length(path)*11.)*.56;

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
