export const atmosphere = /* glsl */ `
  uniform vec2 uResolution, uOrigin, uPointer;
  uniform float uRadius, uTime;

  float hash(vec2 p) {
    vec3 a = fract(p.xyx * vec3(.1031, .1030, .0973));
    a += dot(a, a.yzx + 33.33);
    return fract((a.x+a.y)*a.z);
  }
  float noise(vec2 p) {
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
  }
  mat2 turn(float a) {
    return mat2(cos(a),sin(a),-sin(a),cos(a));
  }
  float dust(vec2 p) {
    float f=0., a=.55;
    for(int i=0;i<5;i++) {
      f+=a*noise(p);
      p=mat2(1.74,1.2,-1.2,1.74)*p+5.8;
      a*=.5;
    }
    return f;
  }

  // Star positions stay stable across frame rates and pixel densities.
  vec3 stars(vec2 p, float count, float brightness) {
    vec2 pos=p*count;
    vec2 id=floor(pos);
    float seed=hash(id);
    vec2 offset=vec2(hash(id+23.31),hash(id-7.2))*.84+.08;
    vec2 delta=(fract(pos)-offset)*uRadius/count;
    float hot=pow(seed,32.);
    float diameter=clamp(uRadius/400.,.74,1.65);
    float d2=dot(delta,delta)/(diameter*diameter);
    float twinkle=.88+.12*sin(uTime*(1.2+seed)+seed*1163.);
    float core=exp(-d2/(.3+hot*1.2))*(.24+hot*1.85);
    float halo=.17*hot*exp(-sqrt(d2)*.48);
    vec3 temperature=mix(vec3(.50,.71,1.),vec3(1.,.83,.64),hash(id+177.));
    return brightness*temperature*(core+halo)*twinkle*smoothstep(.15,.72,seed);
  }

  vec3 sky(vec2 p) {
    vec2 far=p-uPointer*.009;
    float vapor=dust(far*2.5+11.47);
    float band=abs(p.y-.5*p.x-.28+(vapor-.5)*1.8);
    float haze=pow(vapor,3.)*exp(-band*1.6);
    vec3 light=vec3(.012,.019,.034) + vec3(.024,.047,.083)*vapor;
    light+=haze*vec3(.23,.30,.54);
    light+=stars(far,51.,.52)+stars(p-uPointer*.023+9.,20.,1.28);
    return light;
  }

  void finish(vec3 color) {
    vec2 uv = gl_FragCoord.xy/uResolution;
    bool portrait = uOrigin.x < uResolution.x*.60;
    float focus = portrait ? smoothstep(.28,.61,uv.y) : smoothstep(.16,.59,uv.x);
    color *= .36+.64*focus;
    color *= 1.-.52*pow(abs(uv.y-.5)*2.,4.);
    color += (hash(gl_FragCoord.xy)-.5)*.015;
    gl_FragColor = vec4(color,1.);
  }
`;
