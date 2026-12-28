import * as T from 'three'
import { rng } from '../engine/model'
import { patch } from '../engine/surfaces'
import { boulder } from '../station/plants'
import { DRAG } from './impacts'

export const CRATERS = 8

export const pits = {
  at: { value: Array.from({ length: CRATERS }, () => new T.Vector4(0, 0, 1, 0)) },
  hot: { value: new Float32Array(CRATERS) },
  flash: { value: Array.from({ length: CRATERS }, () => new T.Vector4(0, 0, 0, 0)) }
}

export const pitGLSL = `
uniform vec4 pitAt[${CRATERS}];uniform float pitHot[${CRATERS}];uniform vec4 pitFlash[${CRATERS}];
vec3 pitAtPoint(vec2 p){
 vec3 o=vec3(0.);
 for(int i=0;i<${CRATERS};i++){vec4 c=pitAt[i];if(c.w<=0.)continue;vec2 d=p-c.xy;float x=length(d)/c.z;if(x>9.)continue;
  float a=atan(d.y,d.x),ray=.55+.45*sin(a*9.+float(i)*3.+2.*sin(a*4.))*sin(a*23.+float(i));
  o.x=max(o.x,c.w*exp(-max(0.,x-.9)*mix(1.5,.42,ray)));o.y=max(o.y,pitHot[i]*(1.-smoothstep(.0,1.05,x)));o.z=max(o.z,step(x,1.55)*step(.02,c.w));}
 return o;}
vec3 pitLight(vec3 p,vec3 n){vec3 s=vec3(0.);for(int i=0;i<${CRATERS};i++){vec4 f=pitFlash[i];if(f.w<=0.)continue;vec3 d=f.xyz-p;float q=dot(d,d);s+=vec3(1.,.44,.14)*f.w*max(.12,dot(n,d)/sqrt(q))/(260.+q)*smoothstep(600.,120.,sqrt(q));}return s;}`

const swept = new WeakSet()

export function sweep(m) {
  if (swept.has(m)) return m
  swept.add(m)
  return patch(m, 'swept', s => {
    s.uniforms.pitAt = pits.at
    s.vertexShader =
      'uniform vec4 pitAt['
      + CRATERS
      + '];\n'
      + s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
  #ifdef USE_INSTANCING
   {vec2 o=(modelMatrix*instanceMatrix[3]).xz;for(int i=0;i<${CRATERS};i++)if(pitAt[i].w>.04&&distance(o,pitAt[i].xy)<pitAt[i].z*1.5)transformed=vec3(0.);}
  #endif`
      )
  })
}

export function pitted(material, { cut = false, lit = true } = {}) {
  return patch(material, 'pits' + (cut ? '-cut' : ''), s => {
    s.uniforms.pitAt = pits.at
    s.uniforms.pitHot = pits.hot
    s.uniforms.pitFlash = pits.flash
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', pitGLSL + '\nvoid main() {')
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
   vec3 pit=pitAtPoint(aeWorld.xz);${cut ? 'if(pit.z>.5)discard;' : ''}
   diffuseColor.rgb*=mix(vec3(1.),vec3(.30,.27,.25),pit.x*.85);`
      )
      .replace(
        '#include <opaque_fragment>',
        `${
          lit
            ? `{vec3 gn=inverseTransformDirection(normal,viewMatrix);outgoingLight+=diffuseColor.rgb*pitLight(aeWorld,gn);
    if(pit.y>.001){float v=texture(gFine,aeWorld.xz*.37).a,w=texture(gFine,aeWorld.zx*.09+.3).a,h=pit.y*smoothstep(.52,.70,v*.35+w*.65);outgoingLight+=(vec3(1.,.20,.03)*h*2.6+vec3(1.,.55,.18)*h*h*h*6.);}}`
            : ''
        }
   #include <opaque_fragment>`
      )
  })
}

export function craters(A, sand) {
  const R0 = 64,
    SP = 128,
    pos = [],
    idx = []
  for (let i = 0; i <= R0; i++)
    for (let j = 0; j < SP; j++) {
      const x = 1.62 * Math.pow(i / R0, 0.9),
        a = (j / SP) * Math.PI * 2
      pos.push(x * Math.cos(a), 0, x * Math.sin(a))
    }
  for (let i = 0; i < R0; i++)
    for (let j = 0; j < SP; j++) {
      const a = i * SP + j,
        b = i * SP + ((j + 1) % SP),
        c = a + SP,
        d = b + SP
      idx.push(a, b, c, c, b, d)
    }
  const mat = sand
  mat.side = T.DoubleSide
  const list = []
  for (let k = 0; k < CRATERS; k++) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(pos.length), 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(new Float32Array(pos.length), 3))
    g.setIndex(idx)
    const m = new T.Mesh(g, mat)
    m.frustumCulled = false
    m.visible = false
    m.receiveShadow = true
    m.name = 'Crater'
    A.scene.add(m)
    A.mirrorSkip?.(m)
    m.userData = { key: '', grow: -1 }
    list.push(m)
  }
  const shape = (m, x0, z0, R, seed, grow) => {
    const p = m.geometry.attributes.position,
      n = p.count
    for (let i = 0; i < n; i++) {
      const ux = pos[i * 3],
        uz = pos[i * 3 + 2],
        x = Math.hypot(ux, uz),
        a = Math.atan2(uz, ux),
        X = x0 + ux * R,
        Z = z0 + uz * R
      const w =
          1
          + 0.07 * Math.sin(a * 3 + seed * 9)
          + 0.05 * Math.sin(a * 7 + seed * 23)
          + 0.03 * Math.sin(a * 15 + seed * 5),
        q = x / w
      const lump =
        Math.sin(X * 0.9 + Z * 0.5 + seed) * Math.sin(Z * 1.1 - X * 0.4) * 0.5
        + Math.sin(X * 2.3 + seed * 3) * Math.sin(Z * 2.7) * 0.25
      const h =
        q < 1
          ? -0.36 * (1 - q * q) * (1 + 0.1 * Math.sin(a * 5 + q * 4)) + 0.105
          : 0.105 * Math.exp(-(q - 1) * 5.5)
      const edge = 1 - T.MathUtils.smoothstep(x, 1.42, 1.58)
      p.setXYZ(
        i,
        X,
        A.meshLand(X, Z) + (h * R + lump * R * 0.022 * Math.min(1, q)) * grow * edge + 0.004 * (1 - edge),
        Z
      )
    }
    p.needsUpdate = true
    m.geometry.computeVertexNormals()
  }
  return marks => {
    for (let k = 0; k < CRATERS; k++) {
      const e = marks[k],
        m = list[k]
      if (!e || e.age < 0) {
        m.visible = false
        pits.at.value[k].w = 0
        pits.hot.value[k] = 0
        pits.flash.value[k].w = 0
        continue
      }
      const grow = Math.round((1 - Math.exp(-e.age * 7)) * 40) / 40,
        key = [e.x, e.z, e.R].join()
      m.visible = grow > 0
      if (m.userData.key !== key || m.userData.grow !== grow) {
        m.userData = { key, grow }
        shape(m, e.x, e.z, e.R, e.seed, grow)
      }
      pits.at.value[k].set(e.x, e.z, e.R, grow)
      pits.hot.value[k] = 1.4 * Math.exp(-e.age / 13)
      pits.flash.value[k].set(e.x, e.y + 7 * e.size + E9(e.age), e.z, e.flash)
    }
  }
}

const E9 = a => 40 * Math.min(1, a / 3) * Math.exp(-a / 7)

export function clods(A, rock) {
  const n = A.small ? 160 : 420,
    r = rng(991),
    g = boulder(2, 5, 0),
    u = { thrown: { value: new T.Vector4(0, -99, 0, 1) }, gone: { value: -1 } },
    launch = new Float32Array(n * 4),
    spin = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2,
      e = 0.55 + 0.85 * r(),
      v = 16 + 74 * r() ** 1.6,
      vx = v * Math.cos(e),
      vy = v * Math.sin(e),
      y = t => ((vy + 9.81 / DRAG) * (1 - Math.exp(-DRAG * t))) / DRAG - (9.81 * t) / DRAG
    let lo = 0.1,
      hi = 22
    for (let k = 0; k < 26; k++) {
      const m = (lo + hi) / 2
      y(m) > 0 ? (lo = m) : (hi = m)
    }
    launch.set([vx * Math.cos(a), vy, vx * Math.sin(a), lo], i * 4)
    spin.set([r() * 2 - 1, r() * 2 - 1, r() * 2 - 1, 0.05 + 0.42 * r() ** 5], i * 4)
  }
  g.setAttribute('launch', new T.InstancedBufferAttribute(launch, 4))
  g.setAttribute('spin', new T.InstancedBufferAttribute(spin, 4))
  const mat = rock.clone()
  mat.onBeforeCompile = rock.onBeforeCompile
  const key0 = rock.customProgramCacheKey
  mat.customProgramCacheKey = () => key0.call(rock)
  patch(mat, 'thrown', s => {
    Object.assign(s.uniforms, u)
    s.vertexShader =
      'attribute vec4 launch,spin;uniform vec4 thrown;uniform float gone;varying float vHeat;\nmat3 rot(vec3 a,float t){float c=cos(t),s=sin(t),k=1.-c;return mat3(c+a.x*a.x*k,a.x*a.y*k+a.z*s,a.x*a.z*k-a.y*s,a.y*a.x*k-a.z*s,c+a.y*a.y*k,a.y*a.z*k+a.x*s,a.z*a.x*k+a.y*s,a.z*a.y*k-a.x*s,c+a.z*a.z*k);}\n'
      + s.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `float ct=clamp(gone,0.,launch.w);mat3 cr=rot(normalize(spin.xyz+.001),ct*(2.+9.*abs(spin.x)));vec3 objectNormal=cr*normal;
    #ifdef USE_TANGENT
     vec3 objectTangent=tangent.xyz;
    #endif`
        )
        .replace(
          '#include <begin_vertex>',
          `float cg=(1.-exp(-${DRAG}*ct))/${DRAG};vec3 cw=launch.xyz*cg;cw.y=(launch.y+${(9.81 / DRAG).toFixed(4)})*cg-${(9.81 / DRAG).toFixed(4)}*ct;
    vec3 transformed=cr*position*spin.w*thrown.w*step(0.,gone)+cw*thrown.w+thrown.xyz;vHeat=exp(-gone/(1.2+3.*abs(spin.y)))*step(.35,spin.z);`
        )
    s.fragmentShader =
      'varying float vHeat;\n'
      + s.fragmentShader.replace(
        '#include <opaque_fragment>',
        'outgoingLight+=vec3(1.,.27,.05)*vHeat*vHeat*9.;\n#include <opaque_fragment>'
      )
  })
  const m = new T.InstancedMesh(g, mat, n),
    id = new T.Matrix4()
  for (let i = 0; i < n; i++) m.setMatrixAt(i, id)
  m.frustumCulled = false
  m.visible = false
  m.name = 'Thrown earth'
  A.scene.add(m)
  return e => {
    m.visible = !!e && e.age >= 0
    if (!m.visible) return
    u.thrown.value.set(e.x, e.y + 0.05, e.z, Math.max(0.7, e.size))
    u.gone.value = e.age
  }
}
