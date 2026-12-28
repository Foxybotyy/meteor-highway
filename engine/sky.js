import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { noise } from './surfaces'

const glsl = `
varying vec2 st;
uniform vec3 sunDir;
uniform float dusk,cover;
${noise}
float cloud(vec2 p,int n){
  vec2 warp=vec2(fb(p*.7+3.,4096.,3),fb(p*.7+19.,4096.,3));
  return fb(p+1.6*warp,4096.,n);
}
void main(){
  float lon=(st.x-.5)*6.2831853,lat=(st.y-.5)*3.14159265;
  vec3 d=vec3(cos(lon)*cos(lat),sin(lat),sin(lon)*cos(lat));
  float y=max(d.y,0.),h=exp(-y*5.5);
  vec2 flat2=normalize(d.xz+1e-5),sf=normalize(sunDir.xz);
  float side=dot(flat2,sf),warm=pow(max(0.,.5+.5*side),5.);
  vec3 zenith=mix(vec3(.050,.090,.200),vec3(.013,.022,.056),dusk);
  vec3 middle=mix(vec3(.22,.24,.38),vec3(.044,.050,.108),dusk);
  vec3 ember=mix(vec3(1.35,.58,.23),vec3(.50,.17,.075),dusk);
  vec3 cool=mix(vec3(.30,.27,.36),vec3(.092,.078,.128),dusk);
  vec3 c=mix(zenith,middle,exp(-y*2.6));
  c=mix(c,mix(cool,mix(vec3(.60,.24,.17),ember,warm),warm),h*mix(.62,1.,warm));
  c+=ember*warm*warm*exp(-y*13.)*.9;
  vec2 p=d.xz/(y+.11);
  vec2 q=vec2(dot(p,sf),dot(p,vec2(-sf.y,sf.x)));
  float a=cloud(q*vec2(.85,.36)+vec2(4.,9.),6);
  float under=cloud((q+vec2(.16,0.))*vec2(.85,.36)+vec2(4.,9.),4);
  float mass=smoothstep(.62-.30*cover,.86-.24*cover,a)*smoothstep(.012,.10,d.y);
  float edge=clamp((a-under)*4.2+.38,0.,1.);
  vec3 dark=mix(vec3(.12,.115,.17),vec3(.030,.029,.052),dusk);
  vec3 glow=mix(vec3(.36,.22,.25),ember*1.05,warm)*mix(.55,1.,warm);
  vec3 body=dark+glow*edge*exp(-y*2.1)*(.24+.95*warm);
  c=mix(c,body,mass*.86);
  float wisps=smoothstep(.50,.82,cloud(q*vec2(1.9,.34)+31.,5))*(1.-mass)*smoothstep(.03,.16,d.y);
  c+=glow*wisps*.34*exp(-y*2.4);
  vec2 g=vec2(lon*cos(lat)*58.,lat*58.);vec2 i=floor(g);
  float s=step(.965,h21(i+3.));vec2 o=g-i-.2-.6*h22(i);
  c+=vec3(.85,.9,1.)*s*exp(-dot(o,o)*420.)*(1.-mass)*smoothstep(.22,.6,d.y)*dusk*.75*h21(i+9.);
  if(d.y<0.)c=mix(c,vec3(.046,.037,.034)*(1.+1.2*warm),smoothstep(0.,-.05,d.y));
  gl_FragColor=vec4(c,1.);
}`

export function duskSky(A) {
  const { renderer: r, scene } = A
  const pano = new T.WebGLRenderTarget(4096, 2048, {
    type: T.HalfFloatType,
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
    wrapS: T.RepeatWrapping
  })
  pano.texture.mapping = T.EquirectangularReflectionMapping
  const gain = { value: 1 }
  A.flares = {
    at: Array.from({ length: 6 }, () => new T.Vector4()),
    rgb: Array.from({ length: 6 }, () => new T.Color())
  }
  const dome = new T.Mesh(
    new T.SphereGeometry(1, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        sky: { value: pano.texture },
        gain,
        flareAt: { value: A.flares.at },
        flareRgb: { value: A.flares.rgb }
      },
      vertexShader:
        'varying vec3 way;void main(){way=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
      fragmentShader: `varying vec3 way;uniform sampler2D sky;uniform float gain;uniform vec4 flareAt[6];uniform vec3 flareRgb[6];void main(){vec3 d=normalize(way),add=vec3(0.);
   gl_FragColor=vec4(textureLod(sky,vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5),0.).rgb*gain,1.);
   for(int i=0;i<6;i++){float w=flareAt[i].w;if(w<=0.)continue;float c=1.-dot(d,flareAt[i].xyz);add+=flareRgb[i]*w*(gl_FragColor.rgb*(1.6/(1.+c*26.)+.35)+.035/(1.+c*420.)+.004/(1.+c*14.));}
   gl_FragColor.rgb+=add;}`
    })
  )
  dome.frustumCulled = false
  dome.renderOrder = -1000
  dome.name = 'Sky'
  dome.raycast = () => {}
  scene.add(dome)
  const u = { sunDir: { value: new T.Vector3() }, dusk: { value: 0 }, cover: { value: 0 } }
  const quad = new FullScreenQuad(
    new T.ShaderMaterial({
      uniforms: u,
      fragmentShader: glsl,
      depthTest: false,
      depthWrite: false,
      vertexShader: 'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}'
    })
  )
  const filter = new T.PMREMGenerator(r),
    low = new T.WebGLRenderTarget(1024, 512, {
      type: T.HalfFloatType,
      depthBuffer: false,
      wrapS: T.RepeatWrapping
    })
  low.texture.mapping = T.EquirectangularReflectionMapping
  const copy = new FullScreenQuad(
    new T.ShaderMaterial({
      uniforms: { t: { value: pano.texture } },
      depthTest: false,
      depthWrite: false,
      vertexShader: 'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: 'varying vec2 st;uniform sampler2D t;void main(){gl_FragColor=textureLod(t,st,2.);}'
    })
  )
  let env = null,
    last = ''
  const sun = (A.sun = new T.DirectionalLight(0xffa267, 1))
  sun.castShadow = true
  sun.shadow.autoUpdate = false
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 26, bottom: -14, near: 1, far: 150 })
  sun.shadow.normalBias = 0.04
  sun.shadow.bias = -0.0002
  const fill = (A.fill = new T.HemisphereLight(0x8f9fd8, 0x5a4334, 1))
  scene.add(sun, sun.target, fill)
  A.sky = pano.texture
  A.settings.push([
    'Dusk',
    ['dusk', 'Time after sunset', 0, 1, 0.01, 0.6],
    ['cover', 'Cloud cover', 0, 1, 0.01, 0.58],
    ['azimuth', 'Sunset direction', -180, 180, 1, -112],
    ['skylight', 'Sky brightness', 0, 3, 0.02, 1.9],
    ['afterglow', 'Afterglow light', 0, 3, 0.02, 1.2],
    ['ambient', 'Sky fill', 0, 4, 0.02, 2]
  ])
  return c => {
    const key = [c.dusk, c.cover, c.azimuth].join()
    const a = (c.azimuth * Math.PI) / 180
    const dir = new T.Vector3(Math.sin(a), 0.11, -Math.cos(a)).normalize()
    sun.position.copy(dir).multiplyScalar(70)
    sun.shadow.needsUpdate = true
    sun.intensity = c.afterglow * (1 - 0.55 * c.dusk)
    fill.intensity = c.ambient * (1.5 - c.dusk)
    scene.environmentIntensity = gain.value = c.skylight
    A.skyGain = c.skylight
    if (key === last) return
    last = key
    u.sunDir.value.copy(dir)
    u.dusk.value = c.dusk
    u.cover.value = c.cover
    const saved = r.getRenderTarget()
    r.setRenderTarget(pano)
    quad.render(r)
    r.setRenderTarget(low)
    copy.render(r)
    r.setRenderTarget(saved)
    env = filter.fromEquirectangular(low.texture, env)
    scene.environment = env.texture
  }
}
