import * as T from 'three'

const chunk = T.ShaderChunk

chunk.envmap_physical_pars_fragment = chunk.envmap_physical_pars_fragment
  .replace(
    'vec3 getIBLIrradiance(',
    `#ifdef AE_ROOM
  vec3 roomRay(vec3 d){
   vec3 p=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz;
   vec3 a=(AE_HI-p)/d,b=(AE_LO-p)/d,m=max(a,b);
   return p+d*max(min(min(m.x,m.y),m.z),.05)-AE_AT;
  }
 #endif
 vec3 getIBLIrradiance(`
  )
  .replace(
    'reflectVec = inverseTransformDirection( reflectVec, viewMatrix );',
    `reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
  #ifdef AE_ROOM
   reflectVec=roomRay(reflectVec);
  #endif`
  )

chunk.lights_fragment_begin = chunk.lights_fragment_begin.replace(
  '#if ( NUM_HEMI_LIGHTS > 0 )',
  '#if ( NUM_HEMI_LIGHTS > 0 ) && ! defined( AE_ROOM )'
)

if (!chunk.envmap_physical_pars_fragment.includes('roomRay(reflectVec)'))
  console.warn('Room reflections do not match this Three.js revision.')

export function probes(A) {
  const { renderer: r, scene } = A,
    filter = new T.PMREMGenerator(r),
    glsl = v => `vec3(${v.map(n => n.toFixed(3)).join()})`
  const zones = [
    { name: 'pad', at: [-7, 1.75, 0.2], own: /^Pump|^Canopy|^Oil rack|^Service|^Trash can [12]$/ },
    {
      name: 'shop',
      at: [-1.0, 1.85, -14.1],
      own: /^Shop$/,
      room: [
        [-8.3, 0.16, -18.0],
        [5.9, 3.25, -11.1]
      ]
    },
    { name: 'truck', at: [12.8, 2.3, 6.6], own: /^Fuel tanker|^Yard/ },
    { name: 'road', at: [37.5, 1.6, 27.6], own: /^Pickup$/ },
    { name: 'yard', at: [7.4, 1.7, -3.2], own: /^Pickup 2|^Bench|^Ice box|^Trash can 3|^Oil drum/ }
  ]
  const copies = new Map()
  for (const z of zones) {
    z.list = []
    for (const [n, g] of A.props)
      if (z.own.test(n))
        g.traverse(o => {
          if (!o.isMesh || !o.material.isMeshStandardMaterial) return
          const k = z.name + o.material.uuid
          let m = copies.get(k)
          if (!m) {
            const from = o.material
            m = from.clone()
            m.defines = { ...from.defines }
            m.onBeforeCompile = from.onBeforeCompile
            const key = from.customProgramCacheKey
            m.customProgramCacheKey = () => key.call(from) + (z.room ? '-room' : '')
            if (z.room)
              m.defines = {
                ...m.defines,
                AE_ROOM: 1,
                AE_LO: glsl(z.room[0]),
                AE_HI: glsl(z.room[1]),
                AE_AT: glsl(z.at)
              }
            copies.set(k, m)
            z.list.push(m)
          }
          o.material = m
        })
  }
  const blank = new T.Scene()
  for (const z of zones) {
    z.old = filter.fromScene(blank, 0, 0.1, 10, { size: z.room ? 512 : 256 })
    for (const m of z.list) m.envMap = z.old.texture
  }
  A.probe = () => {
    const saved = r.toneMapping,
      sh = r.shadowMap.autoUpdate,
      wet = A.cfg.puddles,
      ref = A.cfg.reflection
    A.lamps(A.cfg)
    A.floorWater?.(false)
    scene.updateMatrixWorld()
    const env = scene.environmentIntensity
    try {
      for (const z of zones) {
        const next = filter.fromScene(scene, 0, 0.12, 400, {
          size: z.room ? 512 : 256,
          position: new T.Vector3(...z.at)
        })
        for (const m of z.list) {
          m.envMap = next.texture
          m.envMapIntensity = m.userData.env ?? 1
        }
        z.old?.dispose()
        z.old = next
      }
    } finally {
      A.floorWater?.(true)
      r.toneMapping = saved
      r.shadowMap.autoUpdate = sh
      A.cfg.puddles = wet
      A.cfg.reflection = ref
      scene.environmentIntensity = env
    }
  }
  A.probeSoon = () => {
    clearTimeout(A.probeTimer)
    A.probeTimer = setTimeout(() => {
      A.probe()
      setTimeout(() => A.probe(), 60)
    }, 350)
  }
}
