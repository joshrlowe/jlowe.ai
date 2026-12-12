export const noise = /* glsl */ `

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
`;

// Bake the stationary background once. The lens samples this field at
// deflected coordinates each frame instead of regenerating every star.
export const starField = /* glsl */ `
  const float uRadius = 330.;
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

    float core=exp(-d2/(.3+hot*1.2))*(.24+hot*1.85);
    float halo=.17*hot*exp(-sqrt(d2)*.48);
    vec3 temperature=mix(vec3(.50,.71,1.),vec3(1.,.83,.64),hash(id+177.));
    return brightness*temperature*(core+halo)*smoothstep(.15,.72,seed);
  }

  void main() {
    vec2 p=gl_FragCoord.xy/1536.*5.6-2.8;
    float vapor=dust(p*2.5+11.47);
    float band=abs(p.y-.5*p.x-.28+(vapor-.5)*1.8);
    float haze=pow(vapor,3.)*exp(-band*1.6);
    vec3 light=vec3(.009,.013,.024) + vec3(.023,.045,.082)*vapor;
    light+=haze*vec3(.22,.29,.54);
    light+=stars(p,51.,.66)+stars(p+9.,20.,1.35);
    // Use the spare alpha channel for a seamless, mipmapped cloud map.
    vec2 uv=gl_FragCoord.xy/1536.;
    float terrain=0., weight=.42;
    for(int i=0;i<8;i++) {
      float cells=8.*exp2(float(i));
      vec2 v=uv*cells, a=floor(v), b=mod(a+1.,cells);
      vec2 f=smoothstep(vec2(0.),vec2(1.),fract(v));
      terrain+=weight*mix(mix(hash(a),hash(vec2(b.x,a.y)),f.x),
                          mix(hash(vec2(a.x,b.y)),hash(b),f.x),f.y);
      weight*=.59;
    }
    pixelColor = vec4(light,terrain);
  }
`;
