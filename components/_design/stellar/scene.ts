export const scene = {
  name: "Gravitational lens",
  alternate: "Supernova remnant",
  number: "02",
  poster: "/images/lens-still.webp",
  shader: /* glsl */ `
    uniform sampler2D uRays;
    const float PI = 3.14159265;
    const float Rs = .173;
    const float critical = 2.59807621;

    // The hottest part of the disk orbits fastest. Evaluate the texture
    // in disk coordinates so a filament also appears in its lensed image.
    vec3 plasma(float inverseR, vec2 orbit, float beam, float age) {
      float radius = 1./max(.0001,inverseR);
      float pixel=fwidth(radius);
      float w=pow(3./radius,1.5);
      vec2 loc=turn(-age*.81*w)*orbit;
      float coil=radius+.095*noise(loc*5.)+.047*noise(loc*13.+radius);
      if(radius>12. || radius<2.95) return vec3(0.);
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

    void main() {
      vec2 screen=(gl_FragCoord.xy-uOrigin)/uRadius;
      float t=uTime;
      float approach=1.-pow(1.-clamp(t/1.85,0.,1.),3.);
      float zoom=mix(.23,1.,approach);
      float angle=.255+uPointer.x*.078+.016*sin(.14*t);
      float tilt=.113+.055*uPointer.y+.014*sin(.23*t)+.32*(1.-approach);
      vec2 p=turn(-angle)*(screen-uPointer*.029)/zoom;
      float radius=length(p);
      float b=radius/Rs;
      vec2 radial=p/max(radius,.00001);
      float phi=atan(sin(tilt),-radial.y*cos(tilt));
      vec4 hit=texture2D(uRays,vec2(b/16.,(.5+phi/PI*192.)/193.));
      float deflect= b>16. ? 2./b+2.945/(b*b) : hit.a;
      vec2 source=screen-turn(angle)*radial*(.94*zoom*deflect);
      float visible=smoothstep(critical,critical+.045,b);
      vec3 background=sky(mix(screen,source,approach));
      vec3 color=background*mix(1.,visible,smoothstep(0.,.35,t));
      vec2 orbit=normalize(vec2(radial.x*sin(phi),cos(phi)/cos(tilt)));
      float beam=-radial.x;
      float lightUp=smoothstep(.04,.92,t);
      vec3 disk=vec3(0.);
      if(b<16.) {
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
      finish(color);
    }
  `,
};
