// The main field and the nearby points share the same optics. Drawing at
// display density keeps fine, faint stars intact as the scene scale changes.
export const starVertex = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uScene;
uniform vec2 uFrame, uPointer;
uniform vec3 uCool, uRim;
uniform vec4 uCamera, uPrior;
uniform float uTime, uTravel;
uniform int uCount;
flat out vec2 vCenter, vMotion;
flat out vec3 vLight;
flat out float vRadius, vGlint;

float random(uint seed) {
  uint n = uint(gl_VertexID)*13u + seed;
  n=(n^(n>>16u))*0x7feb352du;
  n=(n^(n>>15u))*0x846ca68bu;
  return float(n^(n>>16u))/4294967295.;
}

void main() {
  float size=max(uFrame.x,uFrame.y);
  float depth=pow(random(3u),3.);
  float power=random(4u);
  vec2 seed=vec2(random(1u),random(2u));
  float exposure=1.;
  if(gl_VertexID>=uCount) {
    // Project a fixed volume of points twice, at shutter open and close.
    // The fastest trails belong to the few points passing close to the lens.
    float z=mix(-2.32,.66,random(9u));
    float distance=z+uCamera.z;
    if(distance<.05){
      gl_Position=vec4(2.,2.,0.,1.);
      gl_PointSize=1.;
      return;
    }
    vec2 world=(seed-.5)*5.4*size;
    vec2 offset=world/distance;
    vMotion=offset-world/(z+uPrior.z)+(uCamera.xy-uPrior.xy)*uFrame;
    vMotion*=min(1.,size*.043/max(.0001,length(vMotion)));
    vec2 axis=vec2(.5,uCamera.w)+uCamera.xy;
    vCenter=axis*uFrame+offset-.5*vMotion;
    exposure=smoothstep(.04,.95,uCamera.z)*(.65+1.7*power*power);
  }else{
    vec2 camera=uPointer*(uFrame/size)*mix(.012,.078,depth);
    camera.y+=uTravel*mix(.028,.156,depth);
    camera.x-=uTime*mix(.0008,.007,depth);
    // Distant objects show much less parallax than foreground objects.
    vec2 pitch=uCamera.xy*uFrame/size;
    vec2 field=fract(seed+(camera+pitch)/1.08)-.5;
    float invDepth=.003+.016*depth;
    vec2 offset=field*1.08*size;
    vCenter=.5*uFrame+offset/(1.+uCamera.z*invDepth);
    vMotion=(uCamera.xy-uPrior.xy)*uFrame*.34+
      offset*(uPrior.z-uCamera.z)*invDepth;
  }
  gl_Position=vec4(2.*vCenter/uFrame-1.,0.,1.);
  float mask=textureLod(uScene,vCenter/uFrame,0.).a;
  float bright=pow(power,12.);
  float pulse=sin(random(5u)*6.283+uTime*(.68+random(6u)*1.7));
  vec3 tint=mix(mix(vec3(.68,.81,1.),uCool,.36),vec3(.99,.98,1.),random(7u));
  if(random(8u)>.82) tint=mix(vec3(1.,.79,.57),uRim,.18);

  float radius=clamp(size/1760.,.72,2.4)*(.28+.23*power+.21*bright+.19*depth);
  vRadius=sqrt(radius*radius+.21);
  exposure*=(.14+.30*power+.93*bright)*(.95+(.09+.17*depth)*pulse);
  vLight=tint*mask*exposure*min(1.,1.9*radius/vRadius);
  vGlint=bright*depth;
  gl_PointSize=ceil(2.+vRadius*(6.+21.*vGlint)+max(abs(vMotion.x),abs(vMotion.y)));
}`;

export const starFragment = /* glsl */ `#version 300 es
precision highp float;
flat in vec2 vCenter, vMotion;
flat in vec3 vLight;
flat in float vRadius, vGlint;
out vec4 pixelColor;

void main() {
  vec2 offset=gl_FragCoord.xy-vCenter;
  float length2=dot(vMotion,vMotion);
  float axial=clamp(dot(offset,vMotion)/max(.0001,length2),-.5,.5);
  vec2 d=abs(offset-vMotion*axial)/vRadius;
  float light=exp(-dot(d,d));
  if(vGlint>.015) {
    vec2 spikes=exp(-d*2.5-d.yx*.35);
    light+=vGlint*(.26*exp(-length(d)*.38)+.45*(spikes.x+spikes.y));
  }
  // Spread the same light over the exposure rather than blowing out long trails.
  float shutter=inversesqrt(1.+.15*length2/(vRadius*vRadius));
  pixelColor=vec4(vLight*light*sqrt(shutter),1.);
}`;
