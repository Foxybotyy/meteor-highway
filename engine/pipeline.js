import * as T from 'three'
import { makeLens } from './lens'
import { makeBounce, localResolve } from './bounce'

export const FIRE = 29,
  GLOWS = 8
const vertexShader = 'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}'

const depthGLSL = `
uniform sampler2D frame,depth;uniform vec2 pixel,clipPlanes;uniform float contacts;varying vec2 st;
float linearZ(vec2 uv){float z=textureLod(depth,uv,0.).x,n=clipPlanes.x,f=clipPlanes.y;return n*f/max(n,f-z*(f-n));}
`

const lightShader =
  depthGLSL
  + localResolve
  + `
uniform vec2 lensScale;uniform mat4 toWorld;uniform vec3 eye;
uniform sampler2D sky;uniform float haze,settle,glowAmount,skyGain;
uniform vec4 glowAt[${GLOWS}];uniform vec3 glowRgb[${GLOWS}];
float response(vec3 c){float y=dot(c,vec3(.25,.63,.12));return y/(.38+y);}
vec3 edgeResolve(vec2 uv){
 vec3 mid=textureLod(frame,uv,0.).rgb,x1=textureLod(frame,uv+vec2(pixel.x,0.),0.).rgb,x0=textureLod(frame,uv-vec2(pixel.x,0.),0.).rgb;
 vec3 y1=textureLod(frame,uv+vec2(0.,pixel.y),0.).rgb,y0=textureLod(frame,uv-vec2(0.,pixel.y),0.).rgb;
 float c=response(mid),l=response(x0),r=response(x1),u=response(y1),d=response(y0);
 float contrast=max(max(abs(l-c),abs(r-c)),max(abs(u-c),abs(d-c)));
 if(contrast<.104)return mid;
 vec2 t=vec2(u-d,l-r);t*=inversesqrt(.002+dot(t,t));vec2 s=.67*pixel*t;
 vec3 v=.5*(textureLod(frame,uv-s,0.).rgb+textureLod(frame,uv+s,0.).rgb);
 v=min(mix(v,.25*(x1+x0+y1+y0),.41*smoothstep(.125,.4,abs(c-.25*(l+r+u+d)))),mid*1.67+.093);
 return mix(mid,v,.64*smoothstep(.104,.34,contrast));
}
void main(){
 vec3 c=edgeResolve(st);
 float raw=textureLod(depth,st,0.).x;bool far=raw>.99999;
 if(!far)c=resolveBounce(c,st);
 vec3 ray=mat3(toWorld)*vec3((st*2.-1.)*lensScale,-1.);
 float unit=length(ray),L=far?900.:linearZ(st)*unit;ray/=unit;
 float k=settle*ray.y,span=abs(k*L)<1e-4?L:(1.-exp(-k*L))/k;
 float veil=1.-exp(-haze*exp(-settle*max(0.,eye.y))*max(0.,span));
 vec2 at=vec2(atan(ray.z,ray.x)*.15915494+.5,.5+.318*asin(clamp(max(ray.y,.035),0.,1.)));
 vec3 air=textureLod(sky,at,5.5).rgb*skyGain;
 if(!far)c=mix(c,air,veil);else c=mix(c,air,veil*.35);
 vec3 halo=vec3(0.);
 for(int i=0;i<${GLOWS};i++){
  if(glowAt[i].w<=0.)continue;
  vec3 d=glowAt[i].xyz-eye;float b=dot(d,ray),h=sqrt(max(0.,dot(d,d)-b*b)+glowAt[i].w*glowAt[i].w);
  halo+=glowRgb[i]*(atan((min(L,260.)-b)/h)+atan(b/h))/h;
 }
 c+=halo*haze*glowAmount;
 gl_FragColor=vec4(max(c,vec3(0.)),1.);
}`

const finalShader = `
varying vec2 st;uniform sampler2D frame,halation,meter;uniform vec2 source,pixel;
uniform float bloom,film,saturation,warp,clock,glare,vignette,grain;
float tone(vec3 c){float y=dot(c,vec3(.25,.63,.12));return y/(.38+y);}
vec3 smoothed(vec2 uv){
 vec3 m=texture2D(frame,uv).rgb,r=texture2D(frame,uv+vec2(pixel.x,0.)).rgb,l=texture2D(frame,uv-vec2(pixel.x,0.)).rgb,u=texture2D(frame,uv+vec2(0.,pixel.y)).rgb,b=texture2D(frame,uv-vec2(0.,pixel.y)).rgb;
 float c=tone(m),R=tone(r),L=tone(l),U=tone(u),B=tone(b),k=max(max(abs(L-c),abs(R-c)),max(abs(U-c),abs(B-c)));
 if(k<.09)return m;
 vec2 t=vec2(U-B,L-R);t*=inversesqrt(.002+dot(t,t));
 vec3 v=.25*(texture2D(frame,uv+t*pixel*.6).rgb+texture2D(frame,uv-t*pixel*.6).rgb+texture2D(frame,uv+t*pixel*1.6).rgb+texture2D(frame,uv-t*pixel*1.6).rgb);
 return mix(m,min(v,m*2.5+.2),.72*smoothstep(.09,.3,k));
}
void main(){
 vec2 d=st-source;d.x*=pixel.y/pixel.x;float r=length(d),near=exp(-6.7*r*r);
 vec2 uv=clamp(st-(st-source)*near*warp*(.16+.034*sin(r*41.-clock*13.)),0.,1.);
 vec3 c=smoothed(uv);
 vec2 v=st*2.-1.;float corner=dot(v,v);vec2 split=v*corner*.00042*film;
 if(corner>.35){c.r=mix(c.r,texture2D(frame,uv-split).r,.6);c.b=mix(c.b,texture2D(frame,uv+split).b,.6);}
 c=c*(1.-.05*bloom)+texture2D(halation,uv).rgb*.30*bloom;
 c*=texture2D(meter,vec2(.5)).x;
 c+=glare*(.05+near*.7+.22*exp(-abs(d.y)*60.-d.x*d.x*5.))*vec3(1.,.66,.37);
 float y=dot(c,vec3(.2126,.7152,.0722));
 c=mix(vec3(y),c,saturation);
 c=mix(c,mix(vec3(.93,.99,1.10),vec3(1.05,1.,.93),smoothstep(.02,.7,y))*c,film);
 c*=1.-vignette*smoothstep(.2,2.1,corner);
 gl_FragColor=vec4(max(c,vec3(0.)),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 float n=fract(52.982*fract(dot(gl_FragCoord.xy+fract(clock*7.)*61.,vec2(.06711056,.00583715))));
 gl_FragColor.rgb+=(n-.5)*.026*grain*(1.-.6*gl_FragColor.g);
}`

const flameShader = `
varying vec2 st;uniform sampler2D flame,depth;uniform vec2 clipPlanes;
float zAt(vec2 uv){float z=textureLod(depth,uv,0.).x,n=clipPlanes.x,f=clipPlanes.y;return n*f/max(n,f-z*(f-n));}
void main(){
 vec2 size=vec2(textureSize(flame,0)),q=st*size-.5,i=floor(q+.5);vec4 c=vec4(0.);float w=0.,z=zAt(st);
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  vec2 p=i+vec2(x,y),uv=(p+.5)/size,d=abs(p-q);float t=max(0.,1.5-d.x)*max(0.,1.5-d.y);
  t*=1./(.02+abs(zAt(uv)-z)/z);t=max(t,1e-5);c+=texelFetch(flame,ivec2(clamp(p,vec2(0.),size-1.)),0)*t;w+=t;}
 gl_FragColor=max(c/w,vec4(0.));
}`

const meterShader = `
varying vec2 st;uniform sampler2D frame,history;uniform float dt,adapt;
void main(){
 float lum=0.;
 for(int i=0;i<8;i++)for(int j=0;j<6;j++){
  vec3 p=min(texture2D(frame,(vec2(i,j)+.5)/vec2(8.,6.)).rgb,vec3(12.));
  lum+=log(.012+dot(p,vec3(.2126,.7152,.0722)))/48.;
 }
 float goal=clamp(pow(.075/exp(lum),.34),.40,1.5),last=texture2D(history,vec2(.5)).x;
 gl_FragColor=vec4(vec3(dt>1.?mix(1.,goal,adapt):mix(last,mix(1.,goal,adapt),1.-exp(-dt*(last>goal?5.:1.1)))),1.);
}`

function makeTarget(r) {
  const rt = new T.WebGLRenderTarget(4, 4, {
    type: T.HalfFloatType,
    samples: Math.min(4, r.capabilities.maxSamples),
    depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType)
  })
  return rt
}

export function pipeline(A) {
  const { scene, renderer: r, cam } = A
  if (!r.extensions.has('EXT_color_buffer_float'))
    throw Error('Aether 9 needs floating-point render targets.')
  const rt = makeTarget(r),
    lit = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false }),
    flame = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false })
  const meters = [0, 1].map(
    () => new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false })
  )
  A.gpuTargets.add(rt).add(lit).add(flame)
  A.hdr = rt
  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    plane = new T.PlaneGeometry(2, 2)
  const pass = (fragmentShader, uniforms) => {
    const s = new T.Scene()
    s.add(
      new T.Mesh(
        plane,
        new T.ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false })
      )
    )
    return s
  }
  const val = v => ({ value: v })
  const u = {
    clipPlanes: val(new T.Vector2()),
    frame: val(rt.texture),
    depth: val(rt.depthTexture),
    pixel: val(new T.Vector2()),
    contacts: val(1),
    toWorld: val(cam.matrixWorld),
    eye: val(new T.Vector3()),
    sky: val(A.sky),
    haze: val(0),
    settle: val(0.05),
    glowAmount: val(1),
    skyGain: val(1),
    glowAt: val(Array.from({ length: GLOWS }, () => new T.Vector4())),
    glowRgb: val(Array.from({ length: GLOWS }, () => new T.Color(0, 0, 0)))
  }
  makeBounce(A, ortho, vertexShader, u)
  const f = {
    frame: val(lit.texture),
    pixel: u.pixel,
    meter: val(null),
    source: val(new T.Vector2(0.5, 0.5))
  }
  for (const k of ['bloom', 'film', 'saturation', 'warp', 'clock', 'glare', 'vignette', 'grain'])
    f[k] = val(0)
  makeLens(A, lit, ortho, vertexShader, f)
  const m = { frame: f.frame, history: val(null), dt: val(9), adapt: val(1) }
  const light = pass(lightShader, u),
    output = pass(finalShader, f),
    measure = pass(meterShader, m),
    blend = pass(flameShader, { flame: val(flame.texture), depth: u.depth, clipPlanes: u.clipPlanes })
  Object.assign(blend.children[0].material, {
    transparent: true,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    premultipliedAlpha: true
  })
  output.children[0].material.toneMapped = true
  A.settings.push(
    [
      'Air',
      ['haze', 'Haze', 0, 0.03, 0.0005, 0.0025],
      ['settle', 'Haze height', 0.01, 0.3, 0.005, 0.06],
      ['halos', 'Lamp halos', 0, 4, 0.05, 1]
    ],
    [
      'Camera',
      ['exposure', 'Exposure', 0.2, 3, 0.02, 0.84],
      ['adapt', 'Eye adaptation', 0, 1, 0.02, 0.8],
      ['bloom', 'Light diffusion', 0, 2, 0.02, 0.5],
      ['film', 'Film colour', 0, 1, 0.02, 0.5],
      ['saturation', 'Saturation', 0, 1.6, 0.02, 1],
      ['vignette', 'Vignette', 0, 0.8, 0.02, 0.3],
      ['grain', 'Grain', 0, 2, 0.05, 0.6],
      ['shake', 'Camera shake', 0, 2, 0.05, 0.8]
    ],
    [
      'Contact light',
      ['contacts', 'Contact shadows', 0, 1.5, 0.02, 0.9],
      ['reach', 'Shadow reach (m)', 0.16, 1.8, 0.02, 0.9],
      ['bleed', 'Colour bounce', 0, 2, 0.02, 0.9]
    ]
  )
  A.fit = () => {
    const { width: w, height: h } = r.domElement
    if (rt.width === w && rt.height === h) return
    rt.setSize(w, h)
    lit.setSize(w, h)
    {
      const k = A.flameScale || 0.5
      flame.setSize(Math.ceil(w * k), Math.ceil(h * k))
    }
    u.pixel.value.set(1 / w, 1 / h)
    m.dt.value = 9
  }
  A.glows = []
  const saved = new T.Vector3(),
    turn = new T.Quaternion(),
    spot = new T.Vector3()
  function shake() {
    const s = A.kick || 0
    saved.copy(cam.position)
    turn.copy(cam.quaternion)
    if (s <= 0.0005) return
    const t = A.time,
      a = 0.036 * Math.min(2.8, s * A.cfg.shake)
    const x = Math.sin(49 * t + 0.87) + 0.41 * Math.sin(113 * t - 0.67),
      y = Math.sin(63 * t - 0.43) + 0.34 * Math.sin(99 * t + 0.7)
    cam.translateX(0.39 * a * x)
    cam.translateY(-0.34 * a * y)
    cam.rotateX(a * 0.5 * y)
    cam.rotateY(a * 0.4 * x)
    cam.rotateZ(a * 0.4 * Math.sin(t * 38.3))
  }
  A.resetMeter = () => {
    m.dt.value = 9
  }
  A.draw = dt => {
    A.fit()
    const c = A.cfg
    shake()
    cam.updateMatrixWorld()
    try {
      A.beforeDraw?.()
      u.eye.value.copy(cam.position)
      u.clipPlanes.value.set(cam.near, cam.far)
      u.contacts.value = c.contacts
      u.haze.value = c.haze
      u.settle.value = c.settle
      u.glowAmount.value = c.halos
      u.skyGain.value = A.skyGain
      A.glows.sort((a, b) => b.power - a.power)
      for (let i = 0; i < GLOWS; i++) {
        const g = A.glows[i]
        u.glowAt.value[i].w = g ? g.size : 0
        if (g) {
          const p = u.glowAt.value[i]
          p.x = g.at.x
          p.y = g.at.y
          p.z = g.at.z
          u.glowRgb.value[i].copy(g.color).multiplyScalar(g.power)
        }
      }
      cam.layers.set(0)
      r.setRenderTarget(rt)
      r.render(scene, cam)
      A.indirectPass()
      r.setRenderTarget(lit)
      r.render(light, ortho)
      if (A.fire?.active) {
        const bg = scene.background
        scene.background = null
        cam.layers.set(FIRE)
        const auto = r.autoClear,
          sh = r.shadowMap.autoUpdate
        r.autoClear = false
        r.shadowMap.autoUpdate = false
        A.fire.view(rt.depthTexture, flame)
        r.setRenderTarget(flame)
        r.setClearColor(0, 0)
        r.clear()
        r.render(scene, cam)
        r.setClearColor(0, 1)
        r.setRenderTarget(lit)
        r.render(blend, ortho)
        r.autoClear = auto
        r.shadowMap.autoUpdate = sh
        scene.background = bg
        cam.layers.set(0)
      }
      for (const k of ['bloom', 'film', 'saturation', 'vignette', 'grain']) f[k].value = c[k]
      f.clock.value = A.time
      f.glare.value = A.glare || 0
      f.warp.value = A.warp || 0
      if (A.blastPoint) {
        spot.copy(A.blastPoint).project(cam)
        if (spot.z < 1) f.source.value.set(0.5 + 0.5 * spot.x, 0.5 + 0.5 * spot.y)
        else f.warp.value = f.glare.value = 0
      }
      if (m.dt.value < 5) m.dt.value = Math.min(0.2, dt)
      m.adapt.value = c.adapt
      m.history.value = meters[0].texture
      r.setRenderTarget(meters[1])
      r.render(measure, ortho)
      meters.reverse()
      m.dt.value = 0.016
      f.meter.value = meters[0].texture
      A.lensPass()
      r.setRenderTarget(null)
      r.toneMappingExposure = c.exposure
      r.render(output, ortho)
    } finally {
      r.setRenderTarget(null)
      cam.position.copy(saved)
      cam.quaternion.copy(turn)
      cam.updateMatrixWorld()
    }
  }
  A.warm = async () => {
    r.setRenderTarget(rt)
    const jobs = [r.compileAsync(scene, cam)]
    r.setRenderTarget(null)
    jobs.push(
      r.compileAsync(light, ortho),
      r.compileAsync(output, ortho),
      r.compileAsync(measure, ortho),
      r.compileAsync(blend, ortho),
      A.warmBounce(),
      A.warmLens()
    )
    await Promise.all(jobs)
  }
}
