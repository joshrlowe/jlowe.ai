// Planet coordinates are in radii, with +z facing the camera.
export const planets = /* glsl */ `
  float clouds(vec2 p) {
    return textureLod(uSky,p,0.).a;
  }

  vec3 bluePlanet(vec2 p, vec3 sky) {
    float r=length(p);
    if(r>1.5) return sky;
    vec3 sun=normalize(vec3(uStacked ? -.46 : .5,.81,-.46));
    vec3 n=vec3(p,sqrt(max(0.,1.-r*r)));
    float light=dot(n,sun);
    float day=smoothstep(-.08,.84,light);
    float glow=max(0.,dot(n.xy,sun.xy));
    vec3 air=mix(vec3(.055,.22,.75),vec3(.35,.83,1.),pow(glow,4.));
    vec3 color=sky;
    if(r<1.) {
      // Rotate a three-dimensional surface, blending its projections at
      // grazing angles so the clouds wrap around the limb without seams.
      vec3 v=n;
      v.xz=turn(.004*uTime)*v.xz;
      vec3 w=pow(abs(v),vec3(4.));
      w/=w.x+w.y+w.z;
      vec3 q=v*1.24;
      float land=dot(w,vec3(clouds(q.zy),clouds(q.zx),clouds(q.xy)));
      vec2 coord=vec2(q.x+.19*q.z,q.y+.11*q.z);
      vec2 wind=vec2(clouds(coord*1.1),clouds(coord*1.3+8.7))-.5;
      coord+=.22*wind+vec2(uTime*.0006,0.);
      float vapor=.69*clouds(coord*2.)+.31*clouds(coord*6.4);
      float cloud=smoothstep(.48,.72,vapor);
      float water=1.-smoothstep(.53,.56,land);
      vec3 sea=vec3(.03,.16,.32);
      vec3 rock=mix(vec3(.12,.19,.24),vec3(.61,.65,.69),smoothstep(.54,.8,land));
      vec3 surface=mix(rock,sea,water);
      surface=mix(surface,vec3(.68,.8,.92),cloud);
      float specular=pow(max(dot(n,normalize(sun+vec3(0.,0.,1.))),0.),64.);
      color=vec3(.008,.016,.031)+surface*(.025+.86*day);
      color+=vec3(.5,.75,1.)*specular*water*(1.-cloud)*.56;
      color+=air*(.05+day)*pow(1.-n.z,2.)*.93;
      color*=1.-.52*smoothstep(.76,1.,-light);
    }
    float edge=abs(r-1.);
    color+=air*glow*glow*(.24*exp(-edge*9.)+.4*exp(-edge*58.));
    color+=vec3(.63,.89,1.)*exp(-edge*245.)*pow(glow,3.);
    return color;
  }

  vec3 ringedPlanet(vec2 p, vec3 sky) {
    p=turn(-.38)*p;
    float radius=length(p);
    if(radius>2.5) return sky;
    vec3 sun=normalize(vec3(-.84,.43,-.19));
    vec3 n=vec3(p,sqrt(max(0.,1.-radius*radius)));
    float light=max(0.,dot(n,sun));
    vec3 color=sky;
    float tilt=.218;
    float zRing=-p.y/tilt;
    float dist=length(vec3(p,zRing));
    if(radius<1.) {
      float y=n.y+n.z*tilt;
      float v=clouds(vec2(n.x*.5+.003*uTime,y*4.));
      y+=.024*(v-.5);
      float stripe=.54*noise(vec2(24.*y,13.))+.27*noise(vec2(89.*y,4.))+.19*noise(vec2(281.*y,0.));
      vec3 gas=mix(vec3(.28,.19,.19),vec3(.91,.73,.51),stripe);
      color=vec3(.014,.014,.025)+gas*(.032+.74*light);
      color+=vec3(.94,.69,.43)*pow(1.-n.z,3.)*light*.45;
      // Shadow of the rings across the lower hemisphere.
      float t=-(p.y+tilt*n.z)/(sun.y+tilt*sun.z);
      float d=length(n+t*sun);
      if(t>0. && d>1.27 && d<2.19) color*=.54;
    }
    color+=vec3(.83,.54,.32)*light*.21*exp(-abs(radius-1.)*30.);
    if(dist>1.13 && dist<2.34 && (radius>1. || zRing>n.z)) {
      float bands=.25+.4*noise(vec2(dist*72.,1.))+.35*noise(vec2(dist*265.,2.));
      bands*=smoothstep(1.13,1.45,dist)*(1.-smoothstep(2.16,2.34,dist));
      bands*=1.-.89*(1.-smoothstep(.013,.033,abs(dist-1.934)));
      bands*=1.-.64*(1.-smoothstep(.001,.006,abs(dist-2.102)));
      vec3 pos=vec3(p,zRing);
      float shadow=length(pos-sun*min(0.,dot(pos,sun)));
      vec3 ice=mix(vec3(.37,.29,.27),vec3(.88,.74,.58),smoothstep(1.45,1.85,dist));
      color=mix(color,ice*(.12+.7*smoothstep(.97,1.05,shadow)),bands);
    }
    return color;
  }

  vec3 eclipse(vec2 uv,vec3 sky,float distanceToContact) {
    float aspect=uResolution.x/uResolution.y;
    float size=min(.142,.226*aspect);
    vec2 pos=vec2((uv.x-.5)*aspect,uv.y+distanceToContact);
    vec2 p=(pos-vec2(0.,.305))/size;
    float r=length(p);
    float edge=abs(r-1.);
    vec2 dir=p/max(.001,r);
    vec3 warm=vec3(1.,.45,.14);
    vec3 color=sky;
    vec2 lamp=turn(.028*sin(uTime*.27))*vec2(-.595,.805);
    float ray=clouds(dir*1.36+uTime*.0008);
    float halo=pow(max(dot(dir,lamp),0.),3.);
    if(r>1.) {
      float rays=(.36+1.4*ray*ray)*exp(-edge*(2.8-ray));
      color+=warm*(.28*exp(-edge*.82)+.5*rays)*(.32+halo);
    } else {
      color=vec3(.014,.013,.023)+warm*.036*exp(-edge*6.);
    }
    color+=vec3(1.,.75,.4)*exp(-edge*185.)*(1.5+.8*ray);
    color+=warm*(.63*exp(-edge*61.)+.23*exp(-edge*12.));
    vec2 glint=p-lamp;
    float d=length(glint);
    color+=vec3(1.,.78,.5)*(exp(-d*7.)*1.8+exp(-d*1.8)*.36);
    color+=vec3(1.,.97,.8)*exp(-abs(glint.y)*180.-abs(glint.x)*1.64)*.88;

    // Grazing light over the curved foreground horizon.
    float x=pos.x/max(1.,aspect/1.46);
    float h=pos.y-.203+x*x*.22;
    float sun=exp(-abs(pos.x)*4.);
    vec3 air=mix(vec3(.12,.32,.74),vec3(1.,.54,.28),sun);
    if(h<0.) {
      vec2 ground=vec2(pos.x,2.*sqrt(-h));
      float terrain=clouds(ground*1.6)+clouds(ground*6.2)*.43;
      color=vec3(.006,.01,.019)+air*pow(terrain,3.)*.39*exp(18.*h);
    }
    color+=air*(.29*exp(-abs(h)*21.)+.44*exp(-abs(h)*99.));
    color+=vec3(.6,.84,1.)*exp(-abs(h)*430.);
    return color;
  }
`;
