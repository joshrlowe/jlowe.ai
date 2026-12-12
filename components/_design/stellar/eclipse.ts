export const eclipse = /* glsl */ `
  float clouds(vec2 p) {
    return textureLod(uSky,p,0.).a;
  }

  vec3 eclipse(vec2 uv,vec3 sky,float distanceToContact,out float transmission) {
    float aspect=uResolution.x/uResolution.y;
    float size=min(.142,.226*aspect);
    vec2 pos=vec2((uv.x-.5)*aspect,uv.y+distanceToContact);
    vec2 p=(pos-uPointer*vec2(.008,.004)-vec2(.012*sin(.064*uClock),.305+.006*sin(.09*uClock)))/size;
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
    transmission=smoothstep(1.,1.16,r)*smoothstep(.0,.034,h);
    float sun=exp(-abs(pos.x-.043*sin(.14*uClock))*4.)*(.91+.09*sin(.5*uTime));
    vec3 air=mix(uCool*.86,vec3(1.,.54,.28),sun);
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
