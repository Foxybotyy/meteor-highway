import * as T from 'three'
import { FIRE } from '../engine/pipeline'
import { air, airGLSL } from './smoke'

const E = Math.exp,
  S = Math.sqrt

const blend = {
  transparent: true,
  depthWrite: false,
  blending: T.CustomBlending,
  blendSrc: T.OneFactor,
  blendDst: T.OneMinusSrcAlphaFactor,
  premultipliedAlpha: true
}

export const DRAG = 0.55,
  far1 = t => (1 - E(-DRAG * t)) / DRAG,
  fall1 = t => (9.81 / DRAG) * (t - far1(t))
export const PLUMES = 7

export function plumes(A) {
  const box = new T.BoxGeometry(2, 2, 2).translate(0, 1, 0),
    pool = []
  const fragmentShader =
    airGLSL
    + `
 varying vec3 vP;uniform vec4 spot,shape,cap;uniform float age,seed,big,firing;uniform vec3 drift,lowBox,highBox;
 vec2 lean(float y){return drift.xz*y*.115*(1.+y*.0016);}
 vec3 cloud(vec3 p){
  vec3 q=p*.0105+seed;vec4 a=texture(noise,q-vec3(0.,age*.030,0.)),b=texture(noise,q*3.1+vec3(seed,-age*.05,0.));
  float detail=(a.g-.52)*1.2+(a.r-.5)*.9+(b.g-.5)*.65;
  vec3 o=p+vec3(0.,shape.y,0.);float rho=length(o)+.01;vec3 d=normalize(o/rho+(vec3(a.r,b.g,a.a)-.5)*vec3(.34,.20,.34));
  float way=texture(noise,d*.62+seed*3.).g,way2=texture(noise,d*1.7+seed).g,spike=pow(clamp((way*.62+way2*.38-.445)*4.6,0.,1.),1.3);
  float tip=shape.x*(.13+1.10*spike)*smoothstep(.10,.50,d.y)*(1.-.35*smoothstep(.86,1.,d.y)),body=1.-rho/max(tip,.5);
  float earth=clamp((body*1.5+detail*.95)*3.4,0.,1.)*step(.02,body+.25)*smoothstep(3.,17.,rho)*shape.z*(.30+1.2*spike)*(.55+.9*b.g);
  float r=length(p.xz),front=cap.w,hs=(4.+8.*(1.-exp(-age*.9)))*(.95+.35*texture(noise,vec3(p.x*.012,seed,p.z*.012)).g);
  float skirt=clamp((1.-p.y/hs)*1.3+detail*.8,0.,1.)*smoothstep(front,front*.76,r+(a.g-.5)*24.)*(.35+.65*smoothstep(front*.1,front*.9,r))*shape.w;
  earth=max(earth,skirt*.8);
  vec3 c=vec3(lean(cap.x),0.).xzy+vec3(0.,cap.x,0.),e=(p-c)/cap.y;float ball=1.-dot(e,e);
  vec4 k=texture(noise,e*vec3(.36,.30,.36)*(1.+.02*age)+vec3(seed,seed-age*.018,-seed)),k2=texture(noise,e*1.05+vec3(-age*.012,seed-age*.04,seed));
  float puff=(k.g-.54)*2.3+(k.r-.5)*1.1+(k2.g-.5)*1.15+(b.g-.5)*.35,soot=clamp((ball*1.25+puff)*4.2,0.,1.)*cap.z;
  float w=(9.+.27*p.y+1.6*sqrt(age)+7.*exp(-p.y*.12))*smoothstep(0.,.9,age);vec2 ax=(p.xz-lean(p.y))/w;
  float stem=clamp(((1.-dot(ax,ax))*1.25+detail*1.45)*3.,0.,1.)*smoothstep(cap.x+cap.y*.3,cap.x-cap.y*.4,p.y)*smoothstep(.2,1.6,age)*cap.z;
  float low=smoothstep(34.,4.,p.y);earth=max(earth,stem*low);soot=max(soot,stem*(1.-low*.7));
  float cool=exp(-age/.75),h=clamp(cool*.95+.50*exp(-age/2.6)+1.3*exp(-age/.07)-length(e)*.70+(k.r-.5)*2.5+(k2.r-.5)*1.5+(k.g-.55)*.9,0.,1.6)*smoothstep(.0,.3,ball+.3)*smoothstep(7.5,2.,age);
  float root=exp(-age/.7)*1.25+exp(-age/.07)-rho/(shape.x*.42+6.)+(a.r-.5)*2.4+(b.r-.5)*1.3+spike*.45;h=max(h,clamp(root,0.,1.5)*step(0.,p.y+1.)*smoothstep(3.,1.,age));
  return vec3(earth,soot,h);
 }
 float veil(vec3 p){
  vec4 a=texture(noise,p*.0105+seed-vec3(0.,age*.030,0.));float detail=(a.g-.52)*1.2+(a.r-.5)*.9,earth=0.;
  if(shape.z>.03){vec3 o=p+vec3(0.,shape.y,0.);float rho=length(o)+.01;vec3 d=normalize(o/rho+(vec3(a.r,.5,a.a)-.5)*vec3(.34,.20,.34));
   float way=texture(noise,d*.62+seed*3.).g,spike=pow(clamp((way-.445)*4.2,0.,1.),1.3),tip=shape.x*(.13+1.10*spike)*smoothstep(.10,.50,d.y);earth=clamp(((1.-rho/max(tip,.5))*1.5+detail*.95)*3.,0.,1.)*shape.z*(.30+1.2*spike);}
  float lx=p.y;vec3 c=vec3(lean(cap.x),0.).xzy+vec3(0.,cap.x,0.),e=(p-c)/cap.y;float ball=1.-dot(e,e);
  float soot=ball>-.6?clamp((ball*1.25+(texture(noise,e*vec3(.36,.30,.36)*(1.+.02*age)+vec3(seed,seed-age*.018,-seed)).g-.54)*2.3)*3.,0.,1.)*cap.z:0.;
  float w=(9.+.27*p.y+1.6*sqrt(age)+7.*exp(-p.y*.12))*smoothstep(0.,.9,age);vec2 ax=(p.xz-lean(p.y))/w;
  float stem=clamp(((1.-dot(ax,ax))*1.25+detail*1.45)*3.,0.,1.)*smoothstep(cap.x+cap.y*.3,cap.x-cap.y*.4,p.y)*smoothstep(.2,1.6,age)*cap.z;
  return max(max(earth,soot),stem);
 }
 void main(){
  vec3 ro=(eyeAt-spot.xyz)/spot.w,rd=normalize(vP-eyeAt);
  vec3 inv=1./rd,t0=(lowBox-ro)*inv,t1=(highBox-ro)*inv,lo=min(t0,t1),hi=max(t0,t1);
  float a=max(max(max(lo.x,lo.y),lo.z),0.),b=min(min(min(hi.x,hi.y),hi.z),solidAt(rd)/spot.w);if(b<=a)discard;
  float N=floor(mix(20.,big,steps)),dt=(b-a)/N,t=a+dt*dither();
  vec3 light=vec3(0.),hot=vec3(lean(cap.x*.6),0.).xzy+vec3(0.,cap.x*.6+4.,0.);float through=1.,blaze=exp(-age/1.0)*21.+firing*1.6;
  for(float i=0.;i<N;i++,t+=dt){
   vec3 p=ro+rd*t,m=cloud(p);float ext=(m.x*.085+m.y*.090)*dt*spot.w*min(1.,1.6/spot.w);
   if(ext<.002&&m.z<.02)continue;
   float s=veil(p+sunWay*(7.+.04*age)),s2=big>40.?veil(p+sunWay*22.):s,shadow=exp(-s*.75-s2*1.2);
   vec3 to=hot-p;float near=1./(1.+dot(to,to)*.0062);
   float up=clamp(.30+p.y*.010+.5*(1.-min(1.,m.x+m.y)),0.,1.);
   vec3 lit=sunRgb*shadow*1.3+mix(below,above,up)*(.62-.40*min(1.,s*.5+s2))+vec3(1.,.40,.12)*blaze*near*mix(1.,.25,min(1.,m.x*.6+m.y));
   vec3 tint=(vec3(.235,.185,.150)*m.x+vec3(.080,.074,.071)*m.y)/max(.001,m.x+m.y);
   float k=exp(-ext);light+=through*(lit*tint*(1.-k)+ember(m.z)*step(.02,m.z)*(1.-exp(-dt*spot.w*.085))*1.6);
   through*=k*exp(-m.z*dt*spot.w*.035);if(through<.012){through=0.;break;}
  }
  gl_FragColor=vec4(light,1.-through);
 }`
  const vertexShader =
    'varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;gl_Position.z=min(gl_Position.z,gl_Position.w*.99995);}'
  for (let i = 0; i < PLUMES; i++) {
    const u = {
      ...air,
      spot: { value: new T.Vector4() },
      shape: { value: new T.Vector4() },
      cap: { value: new T.Vector4() },
      age: { value: 0 },
      seed: { value: 0 },
      big: { value: 40 },
      firing: { value: 0 },
      drift: { value: new T.Vector3() },
      lowBox: { value: new T.Vector3() },
      highBox: { value: new T.Vector3() }
    }
    const m = new T.Mesh(
      box,
      new T.ShaderMaterial({
        uniforms: u,
        vertexShader,
        fragmentShader,
        side: T.BackSide,
        depthTest: false,
        ...blend
      })
    )
    m.frustumCulled = false
    m.layers.set(FIRE)
    m.visible = false
    m.name = 'Impact cloud'
    A.scene.add(m)
    pool.push(m)
  }
  return list => {
    list.sort((a, b) => a.far - b.far)
    pool.forEach((m, i) => {
      const e = list[i]
      m.visible = !!e
      if (!e) return
      const u = m.material.uniforms,
        t = e.age,
        L = e.size,
        D = 108 * far1(t) + 4,
        fade = 1 - T.MathUtils.smoothstep(t, 38, 62)
      const h = 7 + 66 * (1 - E(-t / 4.6)) + 1.1 * t,
        R = 10 * (1 - E(-t * 7)) + 8.2 * S(t) + 0.25 * t,
        skirt = 104 * (1 - E(-0.75 * t)) + 3 * S(t) + 3
      u.spot.value.set(e.x, e.y, e.z, L)
      u.age.value = t
      u.seed.value = e.seed
      u.drift.value.copy(e.wind).divideScalar(L)
      u.shape.value.set(
        D,
        fall1(t),
        (40 / (40 + D)) ** 0.9 * 2.9 * E(-t * 0.4),
        Math.min(1, t * 4) * E(-t / 10) * 0.75
      )
      u.cap.value.set(h, R, (17 / (17 + R)) ** 0.7 * 1.9 * fade * Math.min(1, 0.25 + t * 2), skirt)
      u.firing.value =
        T.MathUtils.smoothstep(t, 0.6, 2.5)
        * (1 - T.MathUtils.smoothstep(t, 30, 58))
        * (0.85 + 0.15 * Math.sin(A.show.t * 7 + e.seed * 9))
      u.big.value = e.far < 450 ? (t < 11 ? 60 : 36) : t < 11 ? 32 : 19
      const w = u.drift.value,
        lean = h * 0.115 * (1 + h * 0.0016),
        side = Math.max(D * (t < 9 ? 1.12 : 0.2), t < 34 ? skirt : 0),
        X = w.x * lean,
        Z = w.z * lean
      u.lowBox.value.set(Math.min(-side, X - R * 1.45), -1, Math.min(-side, Z - R * 1.45))
      u.highBox.value.set(
        Math.max(side, X + R * 1.45),
        Math.max(t < 9 ? D * 1.05 - fall1(t) : 0, h + R * 1.4, 14),
        Math.max(side, Z + R * 1.45)
      )
      const a = u.lowBox.value,
        b = u.highBox.value
      m.position.set(e.x + (L * (a.x + b.x)) / 2, e.y + a.y * L, e.z + (L * (a.z + b.z)) / 2)
      m.scale.set((L * (b.x - a.x)) / 2, (L * (b.y - a.y)) / 2, (L * (b.z - a.z)) / 2)
      m.renderOrder = 20 - i
      m.updateMatrixWorld()
    })
  }
}

export function fires(A) {
  const box = new T.BoxGeometry(2, 2, 2).translate(0, 1, 0),
    pool = []
  const fragmentShader =
    airGLSL
    + `
 varying vec3 vP;uniform vec4 spot;uniform float power,seed;uniform vec2 blow;
 float heat(vec3 p){
  float T=clockT;vec4 a=texture(noise,vec3(p.x*.045,p.y*.022-T*.16,p.z*.045)+seed),b=texture(noise,vec3(p.x*.15,p.y*.062-T*.42,p.z*.15)+seed*2.);
  vec3 q=p;q.xz-=blow*p.y*.055*(1.+p.y*.05);q.xz+=(a.rb-.5)*p.y*.95+(b.ra-.5)*min(p.y,3.)*.7;float h=-9.;
  for(int i=0;i<9;i++){
   float k=float(i),r1=fract(sin(k*12.99+seed*78.2)*43758.5),r2=fract(sin(k*39.3+seed*11.1)*24634.6),live=smoothstep(r2*.75,r2*.75+.25,power);if(live<=0.)continue;
   vec2 c=vec2(cos(k*2.4+seed*6.),sin(k*2.4+seed*6.))*sqrt(k)*4.6;float H=(3.5+7.*r1)*live*(.8+.4*texture(noise,vec3(k*.13,T*.10,seed)).r),W=(1.4+1.7*r1)*live,y=p.y/H;
   if(y>1.25)continue;h=max(h,1.-length(q.xz-c)/(W*(1.12-.85*y)+.05)-.55*y*y);}
  if(h<-.8)return 0.;return clamp(h*1.15+(b.g-.53)*2.0+(a.g-.53)*1.1,0.,1.35)*smoothstep(-.8,-.3,h)*smoothstep(-1.3,-.6,p.y);
 }
 void main(){
  vec3 ro=(eyeAt-spot.xyz)/spot.w,rd=normalize(vP-eyeAt),inv=1./rd,t0=(vec3(-19.,-2.,-19.)-ro)*inv,t1=(vec3(19.,13.,19.)-ro)*inv,lo=min(t0,t1),hi=max(t0,t1);
  float a=max(max(max(lo.x,lo.y),lo.z),0.),b=min(min(min(hi.x,hi.y),hi.z),solidAt(rd)/spot.w);if(b<=a)discard;
  float N=floor(mix(12.,46.,steps)*mix(1.,.45,smoothstep(120.,500.,a*spot.w))),dt=(b-a)/N,t=a+dt*dither(),through=1.;vec3 light=vec3(0.);
  for(float i=0.;i<N;i++,t+=dt){float h=heat(ro+rd*t);if(h<.02)continue;float d=1.-exp(-h*dt*1.15);light+=through*ember(h*1.05)*d*1.15;through*=1.-d*.62;if(through<.03)break;}
  gl_FragColor=vec4(light,(1.-through)*.8);
 }`
  for (let i = 0; i < PLUMES; i++) {
    const u = {
      ...air,
      spot: { value: new T.Vector4() },
      power: { value: 0 },
      seed: { value: 0 },
      blow: { value: new T.Vector2() }
    }
    const m = new T.Mesh(
      box,
      new T.ShaderMaterial({
        uniforms: u,
        fragmentShader,
        vertexShader:
          'varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;gl_Position.z=min(gl_Position.z,gl_Position.w*.99995);}',
        side: T.BackSide,
        depthTest: false,
        ...blend
      })
    )
    m.frustumCulled = false
    m.layers.set(FIRE)
    m.visible = false
    m.name = 'Crater fire'
    A.scene.add(m)
    pool.push(m)
  }
  return list =>
    pool.forEach((m, i) => {
      const e = list[i],
        p = e ? T.MathUtils.smoothstep(e.age, 0.8, 3) * (1 - T.MathUtils.smoothstep(e.age, 16, 60)) : 0
      m.visible = p > 0.02
      if (!m.visible) return
      const u = m.material.uniforms,
        L = 0.55 + 0.45 * e.size
      u.spot.value.set(e.x, e.y - 2.2 * e.size, e.z, L)
      u.power.value = p
      u.seed.value = e.seed
      u.blow.value.set(e.wind.x, e.wind.z)
      m.position.set(e.x, e.y - 2.2 * e.size - 2 * L, e.z)
      m.scale.set(19 * L, 7.5 * L, 19 * L)
      m.renderOrder = 20 - i + 0.5
      m.updateMatrixWorld()
    })
}

export function dustWave(A) {
  const u = {
    ...air,
    centre: { value: new T.Vector4() },
    wave: { value: new T.Vector4() },
    fireAt: { value: new T.Vector4() },
    lampAt: { value: new T.Vector4() },
    beam: { value: Array.from({ length: 2 }, () => new T.Vector4()) },
    beamWay: { value: new T.Vector3(1, 0, 0) },
    seed: { value: 0 }
  }
  const m = new T.Mesh(
    new T.BoxGeometry(20, 20, 20),
    new T.ShaderMaterial({
      uniforms: u,
      side: T.BackSide,
      depthTest: false,
      ...blend,
      vertexShader:
        'varying vec3 vP;uniform vec3 eyeAt;void main(){vP=eyeAt+position;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);gl_Position.z=gl_Position.w*.5;}',
      fragmentShader:
        airGLSL
        + `
  varying vec3 vP;uniform vec4 centre,wave,fireAt,lampAt,beam[2];uniform vec3 beamWay;uniform float seed;
  float dust(vec3 p,out float x){
   vec2 o=p.xz-centre.xz;float r=length(o);vec2 d=o/max(r,1.);float y=max(0.,p.y-centre.y);
   vec3 c=vec3(p.xz-d*wave.x*.86,y).xzy*vec3(.0098,.0046,.0098)+seed;
   vec4 a=texture(noise,c-vec3(0.,wave.w*.02,0.)),b=texture(noise,c*2.9+vec3(0.,-wave.w*.05,seed));
   x=wave.x-r+(a.r-.5)*30.+(a.g-.5)*16.;if(x<=0.)return 0.;
   float H=wave.z*(.10+1.75*a.g*a.g+.35*b.g)*smoothstep(-4.,16.,x)*(1.+.25*smoothstep(10.,120.,x));
   float k=clamp(((1.-y/H)*1.3+(a.g-.55)*2.0+(b.g-.5)*1.9)*2.6,0.,1.)*smoothstep(2.05,1.5,y/wave.z);
   return k*(1.5*exp(-x/42.)+.26*exp(-x/210.))*wave.y;
  }
  void main(){
   vec3 rd=normalize(vP-eyeAt),ro=eyeAt;float top=centre.y+wave.z*2.1,a=0.,b=min(solidAt(rd),900.);
   if(rd.y>0.)b=min(b,(top-ro.y)/rd.y);else{if(ro.y>top)a=(top-ro.y)/rd.y;b=min(b,(centre.y-1.-ro.y)/min(rd.y,-1e-4));}
   vec2 o=ro.xz-centre.xz;float A=dot(rd.xz,rd.xz),B=dot(o,rd.xz),R=wave.x+24.,Q=B*B-A*(dot(o,o)-R*R);if(Q<=0.)discard;Q=sqrt(Q);a=max(a,(-B-Q)/A);b=min(b,(-B+Q)/A);b=min(b,a+240.);if(b<=a)discard;
   float N=floor(mix(10.,44.,steps)),j=dither(),last=a,through=1.;vec3 light=vec3(0.);
   for(float i=0.;i<N;i++){
    float w=(i+j)/N,t=a+(b-a)*w*sqrt(w),dt=t-last;last=t;vec3 p=ro+rd*t;float x,d=dust(p,x);if(d<.004)continue;
    float ext=d*.075*dt,x2,s=dust(p+sunWay*9.+vec3(0.,1.5,0.),x2);
    vec3 lit=sunRgb*exp(-s*3.2)*1.2+mix(below,above,clamp(.25+(p.y-centre.y)/wave.z*.8,0.,1.))*(.85-.45*min(1.,s));
    vec3 f=fireAt.xyz-p;lit+=vec3(1.,.40,.13)*fireAt.w/(900.+dot(f,f));
    f=lampAt.xyz-p;lit+=vec3(.80,1.,.94)*lampAt.w/(5.+dot(f,f));
    for(int k=0;k<2;k++){f=p-beam[k].xyz;float q=dot(f,f),c=dot(f,beamWay)/sqrt(q+.01);lit+=vec3(1.,.80,.52)*beam[k].w*smoothstep(.93,.995,c)/(1.2+q);}
    float k=exp(-ext);light+=through*lit*vec3(.40,.325,.262)*(1.-k);through*=k;if(through<.01){through=0.;break;}
   }
   gl_FragColor=vec4(light,1.-through);
  }`
    })
  )
  m.frustumCulled = false
  m.layers.set(FIRE)
  m.visible = false
  m.renderOrder = 40
  m.name = 'Dust wave'
  A.scene.add(m)
  m.userData.u = u
  return m
}
