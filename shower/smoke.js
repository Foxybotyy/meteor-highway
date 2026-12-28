import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

export function smokeNoise(r, n = 96) {
  const rt = new T.WebGL3DRenderTarget(n, n, n, { type: T.UnsignedByteType, depthBuffer: false }),
    t = rt.texture
  t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping
  t.minFilter = t.magFilter = T.LinearFilter
  t.generateMipmaps = false
  const u = { z: { value: 0 } }
  const q = new FullScreenQuad(
    new T.ShaderMaterial({
      uniforms: u,
      depthTest: false,
      depthWrite: false,
      vertexShader: 'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `
  varying vec2 st;uniform float z;
  vec3 h33(vec3 p){uvec3 q=uvec3(ivec3(p))*uvec3(1597334673u,3812015801u,2798796415u);q=(q.x^q.y^q.z)*uvec3(1597334673u,3812015801u,2798796415u);return vec3(q)/4294967295.;}
  float pn(vec3 p,float per){vec3 i=floor(p),f=fract(p),w=f*f*f*(f*(f*6.-15.)+10.);float s=0.;
   for(int k=0;k<8;k++){vec3 c=vec3(k&1,(k>>1)&1,(k>>2)&1);vec3 g=h33(mod(i+c,per)+per*7.)*2.-1.;vec3 b=mix(1.-w,w,c);s+=b.x*b.y*b.z*dot(g,f-c);}return s;}
  float wn(vec3 p,float per){vec3 i=floor(p),f=fract(p);float d=9.;
   for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int c=-1;c<=1;c++){vec3 g=vec3(a,b,c),o=g+h33(mod(i+g,per)+per*3.)-f;d=min(d,dot(o,o));}return 1.-min(1.,sqrt(d));}
  float soft(vec3 p,float f){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*pn(p*f,f);a*=.5;f*=2.;}return s;}
  void main(){vec3 p=vec3(st,z);
   gl_FragColor=vec4(.5+.95*soft(p,4.),wn(p*5.,5.)*.62+wn(p*10.,10.)*.26+wn(p*20.,20.)*.12,wn(p*14.,14.)*.6+wn(p*28.,28.)*.4,.5+.95*soft(p+.37,3.));}`
    })
  )
  const old = r.getRenderTarget()
  for (let i = 0; i < n; i++) {
    u.z.value = (i + 0.5) / n
    r.setRenderTarget(rt, i)
    q.render(r)
  }
  r.setRenderTarget(old)
  return t
}

export const air = {
  noise: { value: null },
  depth: { value: null },
  solid: { value: 0 },
  clip: { value: new T.Vector2() },
  frameSize: { value: new T.Vector2(1, 1) },
  look: { value: new T.Vector3() },
  eyeAt: { value: new T.Vector3() },
  sunWay: { value: new T.Vector3(0, 1, 0) },
  sunRgb: { value: new T.Color() },
  above: { value: new T.Color() },
  below: { value: new T.Color() },
  turn: { value: 0 },
  steps: { value: 1 },
  clockT: { value: 0 }
}

export const airGLSL = `
uniform sampler3D noise;uniform sampler2D depth;uniform float solid,turn,steps,clockT;uniform vec2 clip,frameSize;uniform vec3 look,eyeAt,sunWay,sunRgb,above,below;
float dither(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+turn);}
float solidAt(vec3 rd){
 if(solid<.5)return 1e6;
 float z=texture(depth,gl_FragCoord.xy/frameSize).x;if(z>.99999)return 1e6;
 return clip.x*clip.y/max(clip.x,clip.y-z*(clip.y-clip.x))/max(.02,dot(rd,look));
}
vec3 ember(float t){t=clamp(t,0.,1.6);return vec3(1.,.235,.026)*smoothstep(.0,.5,t)*3.2*t+vec3(1.,.47,.095)*smoothstep(.45,1.15,t)*5.2*t+vec3(.6,.62,.5)*smoothstep(1.0,1.6,t)*9.;}
`
