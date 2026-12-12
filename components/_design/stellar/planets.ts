// Planet coordinates are in radii, with +z facing the camera.
export const planets = /* glsl */ `
  float clouds(vec2 p) {
    return textureLod(uSky,p,0.).a;
  }

  // NASA Blue Marble (August 2004) and Black Marble (2016).
  // Geographic longitude and latitude follow the rotating sphere. The
  // atmosphere drifts separately and the sun stays in camera space.
  vec3 bluePlanet(vec2 p, vec3 sky) {
    float r=length(p);
    if(r>1.55) return sky;
    float approach=uStacked ? min(uDepth,1.) : 0.;
    vec3 sun=normalize(vec3(.82-.22*approach,.42,-.94+.08*sin(.013*uClock)));

    vec3 n=vec3(p,sqrt(max(0.,1.-r*r)));
    float light=dot(n,sun);
    float day=smoothstep(-.08,.81,light);
    float glow=max(0.,dot(n.xy,sun.xy));
    vec3 air=mix(vec3(.055,.22,.75),vec3(.35,.83,1.),glow*glow);
    vec3 color=sky;
    if(r<1.) {
      vec3 v=n;
      v.xy=turn(.31)*v.xy;
      v.yz=turn(-.19)*v.yz;
      float lat=asin(clamp(v.y,-1.,1.));
      vec2 coord=vec2(.5+atan(v.x,v.z)/(2.*PI)-uClock/395.,.5-lat/PI);
      float lod=clamp(-log2(max(.01,n.z))-.75,0.,4.);
      vec3 ground=textureLod(uDay,coord,lod).rgb;
      float lights=textureLod(uNight,coord,lod).r;
      float water=smoothstep(.01,.085,ground.b-ground.r);
      vec3 sea=vec3(.013,.078,.205)+ground*vec3(.12,.49,.73);
      vec3 surface=mix(ground*vec3(.94,1.,1.07),sea,water);
      // Two scales of weather. Latitude dependent winds shear the cloud deck.
      vec2 wind=vec2(coord.x-uClock/2300.+.013*sin(lat*11.),coord.y);
      vec2 flow=vec2(clouds(wind*vec2(5.,2.)),clouds(wind*vec2(4.,3.)+.3))-.5;
      wind+=.034*flow;
      float vapor=.68*clouds(wind*vec2(8.,4.))+.32*clouds(wind*vec2(23.,10.));
      float cloud=smoothstep(.49,.79,vapor);
      float shine=pow(max(dot(n,normalize(sun+vec3(0.,0.,1.))),0.),52.);
      surface+=vec3(.66,.84,1.)*shine*water*.51;
      surface=mix(surface,vec3(.88,.94,1.),cloud);

      color=vec3(.006,.014,.034)+surface*(.049+.99*pow(day,.6));
      color+=vec3(1.,.65,.28)*pow(max(0.,lights-.068),1.26)*.65*(1.-smoothstep(-.22,.08,light))*(1.-.6*cloud);
      color+=air*(.055+day)*pow(1.-n.z,2.)*.93;
    }
    float edge=abs(r-1.);
    color+=air*(.06+glow*glow)*(.24*exp(-edge*9.)+.4*exp(-edge*58.));
    color+=vec3(.63,.89,1.)*exp(-edge*245.)*pow(glow,3.);
    return color;
  }

  vec3 eclipse(vec2 uv,vec3 sky,float distanceToContact) {
    float aspect=uResolution.x/uResolution.y;
    float size=min(.142,.226*aspect);
    vec2 pos=vec2((uv.x-.5)*aspect,uv.y+distanceToContact);
    vec2 p=(pos-vec2(.012*sin(.064*uClock),.305+.006*sin(.09*uClock)))/size;
    float r=length(p);
    float edge=abs(r-1.);
    vec2 dir=p/max(.001,r);
    vec3 warm=vec3(1.,.45,.14);
    vec3 color=sky;
    vec2 lamp=turn(.24*sin(uClock*.094))*vec2(-.595,.805);
    float ray=clouds(dir*1.36+uClock*.006+dir*.07*sin(uClock*.44-r*4.));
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
    float sun=exp(-abs(pos.x-.043*sin(.14*uClock))*4.)*(.91+.09*sin(.5*uTime));
    vec3 air=mix(vec3(.12,.32,.74),vec3(1.,.54,.28),sun);
    if(h<0.) {
      vec2 ground=vec2(pos.x+.003*uClock,2.*sqrt(-h));
      float terrain=clouds(ground*1.6)+clouds(ground*6.2)*.43;
      color=vec3(.006,.01,.019)+air*pow(terrain,3.)*.39*exp(18.*h);
    }
    color+=air*(.29*exp(-abs(h)*21.)+.44*exp(-abs(h)*99.));
    color+=vec3(.6,.84,1.)*exp(-abs(h)*430.);
    return color;
  }
`;
