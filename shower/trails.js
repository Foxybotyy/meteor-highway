import * as T from 'three'
import { FIRE } from '../engine/pipeline'
import { air, airGLSL } from './smoke'

export const SLOTS = 80

export function trails(A) {
  const N = 54,
    pos = [],
    idx = []
  for (let i = 0; i <= N; i++) for (const e of [-1, 1]) pos.push(i / N, e, 0)
  for (let i = 0; i < N; i++) {
    const a = i * 2
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
  }
  const g = new T.InstancedBufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  const at = [0, 1, 2, 3].map(k => {
    const b = new T.InstancedBufferAttribute(new Float32Array(SLOTS * 4), 4)
    b.setUsage(T.DynamicDrawUsage)
    g.setAttribute('i' + k, b)
    return b
  })
  const u = {
    ...air,
    wind: { value: new T.Vector3() },
    thick: { value: 1 },
    blaze: { value: 1 },
    span: { value: 34 }
  }
  const m = new T.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: T.DoubleSide,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    premultipliedAlpha: true,
    vertexShader: `
  attribute vec4 i0,i1,i2,i3;uniform vec3 wind,eyeAt;uniform float span;
  varying vec3 vP,vSide,vDir;varying vec4 vA,vB;varying float vS,vCot;flat varying vec4 vC;flat varying vec2 vD;
  void main(){
   float r0=i0.w,speed=i1.w,rest=i2.x,made=speed*i2.y,streak=step(.5,i2.w);
   float reach=min(made,speed*max(0.,span-rest))+r0*.01,k=position.x;
   float s=mix(-3.6*r0,reach,k*k*mix(k,1.,.35));
   float back=max(s,0.),age=rest+back/speed,path=made-back;
   float R=r0*mix(.92+.95*sqrt(age)+.045*age,1.,streak);
   vec3 roll=r0*min(age,26.)*.34*vec3(sin(path*.021/r0*3.+i2.z*9.),.6*sin(path*.017/r0*3.+i2.z*17.),sin(path*.026/r0*3.+i2.z*31.));
   vec3 axis=i0.xyz-i1.xyz*s+(wind*age*(.75+.25*sin(path*.004+i2.z*6.))+roll+vec3(0.,.35*age,0.))*(1.-streak);
   vec3 to=axis-eyeAt,side=normalize(cross(i1.xyz,to));
   float wide=mix(1.32,mix(2.6,1.32,smoothstep(0.,14.*r0,s)),1.-streak);
   vP=axis+side*position.y*R*wide;vSide=side;vDir=i1.xyz;vS=s;vA=vec4(position.y*wide,R,age,path);vB=i3;vC=vec4(r0,speed,i2.z,streak);vD=vec2(made,reach);
   float along=dot(normalize(to),i1.xyz);vCot=along/max(.16,sqrt(1.-along*along));
   gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);gl_Position.z=min(gl_Position.z,gl_Position.w*.99995);
  }`,
    fragmentShader:
      airGLSL
      + `
  uniform float thick,blaze;
  varying vec3 vP,vSide,vDir;varying vec4 vA,vB;varying float vS,vCot;flat varying vec4 vC;flat varying vec2 vD;
  void main(){
   vec3 ray=vP-eyeAt;float far=length(ray);ray/=far;if(solidAt(ray)<far)discard;
   float x=vA.x,R=vA.y,age=vA.z,r0=vC.x,seed=vC.z,heat=vB.x*blaze,s=vS,tail=1.-smoothstep(.55,1.,s/max(1.,vD.y));
   if(vC.w>.5){
    float len=vC.y*.16,b=exp(-max(s,0.)/len)*smoothstep(-2.,0.,s/r0),core=exp(-x*x*3.4),head=exp(-(x*x*3.+s*s/(r0*r0)*.8));
    vec3 c=(mix(vec3(.55,1.,.72),vec3(1.,.82,.55),smoothstep(0.,len*2.,s))*b*core*1.5+vec3(1.,.97,.9)*head*7.)*heat;gl_FragColor=vec4(c,0.);return;}
   vec3 n=normalize(cross(vSide,vDir));if(dot(n,ray)>0.)n=-n;
   bool front=s<0.;float cap=front?s/r0*.62:0.;
   float h2=1.-x*x-cap*cap;
   vec3 light=vec3(0.);float through=1.;
   if(h2>0.){
    float half1=sqrt(h2),N=floor(mix(7.,13.,steps)),dz=2.*half1/N,j=dither();
    float smoke=vB.y*thick*2.6*pow(r0/R,.55)*vB.z*tail*smoothstep(0.,3.,s/r0)*exp(-age/20.)*mix(1.,smoothstep(0.,.55,s/vC.y+(age-s/vC.y>.01?0.:1.)),1.);
    float old=smoothstep(.8,5.,age);
    float flame=exp(-age*mix(2.9,2.0,fract(seed*7.)))*heat,lit=heat*exp(-max(s,0.)/(r0*34.))*vB.z;
    float sunSide=dot(sunWay,vSide),sunFront=dot(sunWay,n);
    for(float i=0.;i<N;i++){
     float z=half1-(i+j)*dz,S=vA.w+z*R*vCot*(front?0.:1.);vec2 q=vec2(x,z);
     float rho=length(vec3(q,cap)),body=1.-rho*rho;
     vec3 c=vec3(S/(r0*15.),q*.24+seed),cw=vec3(S/(r0*36.)+.37,q*.23+seed*3.);vec4 a=mix(texture(noise,c+vec3(0.,0.,age*.006)),texture(noise,cw),old),b=texture(noise,mix(c,cw*1.4,step(.5,old))*2.7+vec3(age*.01,seed,0.));
     float d=clamp((body*1.05+(a.g-.54)*2.1+(a.r-.5)*1.1+(b.g-.5)*1.0-.12)*3.4,0.,1.);
     float tongue=(a.r-.5)*1.5+(b.g-.48)*1.1,f=clamp(flame*1.55-rho*(.30+.5*(1.-flame))+tongue*(1.-flame*.45),0.,1.5)*smoothstep(.0,.25,body)*smoothstep(.03,.22,flame);
     if(front)f=max(f,heat*(1.35-rho*.55)*mix(.72,1.12,b.g)*smoothstep(0.,.35,body));
     float ext=d*smoke*dz*(1.+.4*b.b);
     vec4 o=texture(noise,mix(c,cw,step(.5,old))+vec3(0.,vec2(sunSide,sunFront)*.085));
     float edge=dot(q,vec2(sunSide,sunFront)),sun=exp(-max(0.,.95-edge*1.05+(o.g-a.g)*2.2)*min(3.2,smoke*1.5));
     float up=.5+.5*dot(q,vec2(vSide.y,n.y));
     vec3 glow=vec3(1.,.34,.09)*lit*2.4*(1.-rho*.45)+vec3(1.,.40,.12)*vB.w;
     vec3 shade=(sunRgb*sun*1.0+mix(below,above,up)*(.25+.75*a.g)+glow)*mix(vec3(.115,.100,.092),vec3(.20,.175,.155),smoothstep(3.,30.,age));
     vec3 e=ember(f)*(f>.01?1.:0.);
     float t=exp(-ext);light+=through*(shade*(1.-t)+e*dz*1.35);through*=t*exp(-f*dz*1.2);if(through<.01)break;
    }
   }
   float r2=x*x+(s/r0)*(s/r0)*(front?.42:.05);light+=vec3(1.,.42,.13)*heat*vB.z*.55*exp(-r2*1.6)*smoothstep(2.6,1.2,abs(x));
   gl_FragColor=vec4(light,1.-through);
  }`
  })
  const o = new T.Mesh(g, m)
  o.frustumCulled = false
  o.renderOrder = 1
  o.layers.set(FIRE)
  o.name = 'Meteors'
  A.scene.add(o)
  return {
    uniforms: u,
    set(list) {
      const eye = A.cam.position
      for (const e of list) e.far = e.at.distanceToSquared(eye)
      list.sort((a, b) => b.far - a.far)
      const n = Math.min(SLOTS, list.length)
      for (let i = 0; i < n; i++) {
        const e = list[list.length - n + i]
        at[0].setXYZW(i, e.at.x, e.at.y, e.at.z, e.r)
        at[1].setXYZW(i, e.way.x, e.way.y, e.way.z, e.v)
        at[2].setXYZW(i, e.rest, e.made, e.seed, e.kind || 0)
        at[3].setXYZW(i, e.heat, e.smoke, e.fade, e.lit || 0)
      }
      g.instanceCount = n
      for (const a of at) a.needsUpdate = true
    }
  }
}
