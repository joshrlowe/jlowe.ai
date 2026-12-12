// A camera moves along the z axis through a cylindrical star field. Each
// instance spans the star's projected positions at shutter open and close.
export const flightVertex = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform float uArrival;
out vec2 vPixel;
flat out vec4 vTrail;
flat out vec3 vTint;

uint scramble(uint a) {
  a=(a^(a>>16u))*0x7feb352du;
  a=(a^(a>>15u))*0x846ca68bu;
  return a^(a>>16u);
}
float random(uint n) {
  return float(scramble(uint(gl_InstanceID)*11u+n)) / 4294967295.;
}

void main() {
  float t=uArrival;
  // Integral of the smooth velocity ramp, giving a continuous stop.
  float f=clamp((t-.55)/1.02,0.,1.);
  float speed=1.-f*f*(3.-2.*f);
  float advance=min(t,.55)+1.02*(f-f*f*f+.5*f*f*f*f);
  float size=max(uResolution.x,uResolution.y);
  float z=2.7*random(0u)-advance;
  float angle=6.2831853*random(1u);
  float scatter=random(2u);
  float impact=.027+1.32*scatter*scatter;
  float brightness=pow(random(3u),3.);
  float head=min(1.1,impact/max(z,.001));
  float tail=impact/max(.001,z+speed*(.145+.22*random(4u)));
  if(tail>1.1) {
    gl_Position=vec4(2.,2.,0.,1.);
    return;
  }
  float lengthPx=(head-tail)*size;
  float width=clamp((.34+brightness*.94)*(.56+min(.78,head))*size/1350.,.52,2.5);
  int corner=gl_VertexID;
  float end=(corner==1 || corner==2 || corner==4) ? 1. : 0.;
  float side=(corner==0 || corner==1 || corner==3) ? -1. : 1.;
  vPixel=vec2(mix(-3.5*width,lengthPx+3.5*width,end),side*width*3.5);
  vec2 dir=vec2(cos(angle),sin(angle));
  vec2 offset=dir*(tail*size+vPixel.x)+vec2(-dir.y,dir.x)*vPixel.y;
  vec2 center=vec2(0.,.03+.16*smoothstep(.75,1.8,t));
  gl_Position=vec4(center+2.*offset/uResolution,0.,1.);
  float fade=(1.-smoothstep(1.22,1.92,t));
  float shine=fade*(.15+1.33*brightness)*smoothstep(.012,.19,head);
  vTrail=vec4(lengthPx,width,shine,speed);
  vTint=mix(vec3(.36,.59,1.),vec3(.89,.96,1.),random(5u));
  if(random(6u)>.964)vTint=vec3(1.,.76,.5);
}`;

export const flightFragment = `#version 300 es
precision highp float;
in vec2 vPixel;
flat in vec4 vTrail;
flat in vec3 vTint;
out vec4 pixelColor;
void main(){
  float along=clamp(vPixel.x/max(.001,vTrail.x),0.,1.);
  vec2 delta=(vPixel-vec2(vTrail.x*along,0.))/vTrail.y;
  float width=.45+.55*along;
  float split=.42*vTrail.w*along;
  vec3 y=delta.y+vec3(split,0.,-split);
  vec3 core=exp(-(delta.x*delta.x+y*y)/(width*width));
  float halo=exp(-dot(delta,delta)*.25);
  float ramp=mix(1.,.1+.9*along,smoothstep(0.,9.,vTrail.x));
  vec3 light=vTint*(core+.119*halo)*vTrail.z*ramp;
  pixelColor=vec4(light,1.);
}`;
