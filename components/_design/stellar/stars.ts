// The main field and the nearby points share the same optics. Drawing at
// display density keeps fine, faint stars intact as the scene scale changes.
export const starVertex = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uScene;
uniform vec2 uFrame, uPointer;
uniform vec3 uCool, uRim;
// Travel remaining at shutter close and open, then normalized speed.
uniform vec3 uFlight;
uniform vec4 uCamera, uPrior;
uniform float uTime, uTravel;
uniform int uCount;
flat out vec2 vCenter, vMotion;
flat out vec3 vLight;
flat out float vRadius, vGlint;

float random(uint seed) {
  uint n = uint(uFlight.z>0. ? gl_InstanceID : gl_VertexID)*13u + seed;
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
  float speed=uFlight.z;
  bool nearStar=(speed>0. ? gl_InstanceID : gl_VertexID)>=uCount;
  vec2 axis=(vec2(.5,uCamera.w)+uCamera.xy)*uFrame;
  if(nearStar) {
    // Project a fixed volume of points twice, at shutter open and close.
    // The fastest trails belong to the few points passing close to the lens.
    float z=mix(-2.32,.66,random(9u));
    float distance=z+uCamera.z+uFlight.x;
    float prior=z+uPrior.z+uFlight.y;
    // Repeat the volume only while travelling at high speed. Wrap a
    // particle after its entire exposure has passed behind the camera.
    if(speed>0.) {
      float slab=3.56*floor((prior-.04)/3.56);
      seed=fract(seed+slab*vec2(.2746,.4377));
      distance-=slab;
      prior-=slab;
      exposure*=1.-smoothstep(2.9,3.6,prior);
    }
    if(distance<.05 && speed==0.){
      gl_Position=vec4(2.,2.,0.,1.);
      gl_PointSize=1.;
      return;
    }
    vec2 world=(seed-.5)*5.4*size;
    vec2 offset=world/max(.02,distance);
    vec2 tail=world/prior-(uCamera.xy-uPrior.xy)*uFrame;
    if(speed>0.) {
      // Keep the part of a near pass crossing the screen, even when the
      // head has already moved beyond the edge.
      offset*=min(1.,size*.85/max(.0001,length(offset)));
      if(length(tail)>.85*size) {
        gl_Position=vec4(2.,2.,0.,1.);
        return;
      }
    }
    vMotion=offset-tail;
    vMotion*=min(1.,size*(.043+.69*speed)/max(.0001,length(vMotion)));
    vCenter=axis+offset-.5*vMotion;
    exposure*=smoothstep(.04,.95,uCamera.z)*(.65+1.7*power*power);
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
    if(speed>0.) {
      vec2 prior=vCenter-vMotion;
      vCenter=axis+(vCenter-axis)/(1.+uFlight.x*invDepth*2.4);
      vMotion=vCenter-axis-(prior-axis)/(1.+uFlight.y*invDepth*2.4);
      vCenter-=.5*vMotion;
      exposure*=1.-.77*speed;
    }
  }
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
  float margin=1.+vRadius*(3.+10.5*vGlint);
  if(speed>0.) {
    float span=length(vMotion);
    vec2 dir=span>.001 ? vMotion/span : vec2(1.,0.);
    if(nearStar) {
      float blur=speed*smoothstep(0.,.08,span/size);
      vRadius*=1.+blur*(.23+1.02*bright);
      vLight*=mix(vec3(1.),vec3(.71,.87,1.05),speed)*(1.+speed*(1.32+1.4*bright));
      margin+=blur*vRadius*5.;
    }
    vec2 corner=vec2(gl_VertexID & 1,gl_VertexID >> 1)*2.-1.;
    vec2 pixel=vCenter+dir*corner.x*(.5*span+margin)+vec2(-dir.y,dir.x)*corner.y*margin;
    gl_Position=vec4(2.*pixel/uFrame-1.,0.,1.);
  } else {
    gl_Position=vec4(2.*vCenter/uFrame-1.,0.,1.);
    gl_PointSize=ceil(2.*margin+max(abs(vMotion.x),abs(vMotion.y)));
  }
}`;

export const starFragment = /* glsl */ `#version 300 es
precision highp float;
uniform vec3 uFlight;
flat in vec2 vCenter, vMotion;
flat in vec3 vLight;
flat in float vRadius, vGlint;
out vec4 pixelColor;

void main() {
  vec2 offset=gl_FragCoord.xy-vCenter;
  float length2=dot(vMotion,vMotion);
  float axial=clamp(dot(offset,vMotion)/max(.0001,length2),-.5,.5);
  vec2 d=abs(offset-vMotion*axial)/vRadius;
  float light;
  if(uFlight.z>0.) {
    // Soft shutter edges, a bright forward tip and a little off-axis scatter.
    float blur=uFlight.z*smoothstep(1.,150.,length2/(vRadius*vRadius));
    float along=.5+axial;
    float width=1.+blur*(.42*along-.32);
    light=exp(-dot(d,d)/(width*width));
    light+=blur*(.15*exp(-dot(d,d)*.105)+.038*exp(-length(d)*.32));
    light*=mix(1.,smoothstep(0.,.54,along)*(1.-.64*smoothstep(.95,1.,along)),blur);
  } else {
    light=exp(-dot(d,d));
  }
  if(vGlint>.015) {
    vec2 spikes=exp(-d*2.5-d.yx*.35);
    light+=vGlint*(.26*exp(-length(d)*.38)+.45*(spikes.x+spikes.y));
  }
  // Spread the same light over the exposure rather than blowing out long trails.
  float shutter=inversesqrt(1.+.15*length2/(vRadius*vRadius));
  pixelColor=vec4(vLight*light*sqrt(shutter),1.);
}`;
