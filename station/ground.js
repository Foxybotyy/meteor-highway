import * as T from 'three'
import { bake, stack, patch, worldPoint, noise, faults, fineGrain } from '../engine/surfaces'
import { wetFloor } from '../engine/wet'
import { pitted } from '../shower/craters'

export const LOT = { x0: -34, x1: 36, z0: -24, z1: 24 },
  ROAD = { z0: 26, z1: 35 }

export function materials(r, size = 2048) {
  const layers = stack(size, 6),
    order = ['asphalt', 'concrete', 'dirt', 'macro', 'grit', 'slab']
  const lay = (name, o) => bake(r, { ...o, size, stack: layers, layer: order.indexOf(name) })
  lay('asphalt', {
    metres: 4,
    relief: 0.0066,
    glsl: `
  vec3 g=cells(uv*300.,300.),g2=cells(uv*128.+3.,128.),g3=cells(uv*560.+7.,560.);
  float wide=fb(uv*4.,4.,5),mid=fb(uv*21.,21.,4),worn=smoothstep(.34,.66,wide*.6+mid*.4);
  float small=smoothstep(.62,.20,g.x),big=smoothstep(.56,.26,g2.x)*step(.50,g2.z),fines=smoothstep(.6,.2,g3.x);
  float stone=max(small*step(.22,g.z),big);
  float ravel=smoothstep(.56,.76,fb(uv*9.+41.,9.,6));
  height=.50+.16*stone+.09*big+.05*fines+.12*wide-.20*ravel;
  vec3 bitumen=mix(vec3(.030,.029,.029),vec3(.066,.062,.058),worn)*(.8+.4*fines);
  vec3 rock=mix(vec3(.105,.102,.100),vec3(.185,.160,.130),fract(g.z*7.3));rock=mix(rock,vec3(.26,.25,.235),step(.90,g.z));
  vec3 rock2=mix(vec3(.10,.10,.105),vec3(.20,.17,.14),fract(g2.z*5.1));
  colour=mix(bitumen,rock,small*step(.22,g.z)*(.20+.62*worn));colour=mix(colour,rock2,big*(.25+.6*worn));
  colour=mix(colour,vec3(.15,.118,.086)*(.7+.5*fines),max(ravel*.55,smoothstep(.55,.8,fb(uv*7.+31.,7.,5))*.30));
  rough=.90-.20*stone*worn;`
  })
  lay('macro', {
    metres: 13,
    glsl: `
  vec2 bend=.085*wob(uv,5.,3)+.0085*wob(uv,41.,4)+.0011*wob(uv,430.,2);
  float vary=fb(uv*9.+3.,9.,4),weak=smoothstep(.50,.62,fb(uv*3.+21.,3.,5));
  vec2 a=seams((uv+bend)*4.,4.,.70),b=seams((uv+bend*.7)*36.+.5,36.,.86),c=seams((uv+bend*.5)*104.+.5,104.,.8);
  float d=a.x*13./4.,w=(.0045+.0115*a.y)*smoothstep(.28,.48,vary),s=shut(d,w);
  float d1=b.x*13./36.,near=smoothstep(.5,.06,d),w1=(.0018+.0062*b.y)*max(weak,near*.55*step(.5,b.y))*smoothstep(.34,.52,fb(uv*50.,50.,3)),s1=shut(d1,w1);
  float d2=c.x*13./104.,w2=.0032*c.y*smoothstep(.55,.66,fb(uv*3.+21.,3.,5)),s2=shut(d2,w2);
  if(s1<s){s=s1;w=w1;}if(s2<s){s=s2;w=w2;}
  vec4 k=crackData(s,w,smoothstep(.40,.68,fb(uv*31.+7.,31.,4)));colour=k.rgb;
  vec2 q=uv*3.,i=floor(q),f=fract(q)-.5+.010*wob(uv,90.,3);vec2 half2=.12+.22*h22(i+2.);float e=max(abs(f.x)-half2.x,abs(f.y)-half2.y);
  height=step(.70,h21(i+5.))*smoothstep(.003,-.003,e);rough=1.;`
  })
  lay('slab', {
    metres: 6,
    glsl: `
  vec2 bend=.12*wob(uv,4.,3)+.0125*wob(uv,38.,4)+.0016*wob(uv,300.,3);
  float vary=fb(uv*8.+3.,8.,4);vec2 a=seams((uv+bend)*3.,3.,.74),b=seams((uv+bend)*10.+.5,10.,.62);
  float d=a.x*2.,w=(.0018+.0085*a.y*a.y)*smoothstep(.30,.47,vary),s=shut(d,w);
  float d1=b.x*.6,w1=(.0009+.0034*b.y)*smoothstep(.55,.04,d)*smoothstep(.38,.52,fb(uv*17.,17.,4)),s1=shut(d1,w1);
  if(s1<s){s=s1;w=w1;}
  vec4 k=crackData(s,w,smoothstep(.42,.70,fb(uv*27.+7.,27.,4)));colour=k.rgb;height=0.;rough=1.;`
  })
  lay('grit', {
    metres: 1.5,
    relief: 0.0042,
    glsl: `
  vec3 g=cells(uv*116.,116.),g2=cells(uv*300.+3.,300.),g3=cells(uv*50.+5.,50.);float fine=fb(uv*440.,440.,3);
  float a=smoothstep(.60,.30,g.x),b=smoothstep(.55,.25,g2.x),c=smoothstep(.58,.36,g3.x)*step(.6,g3.z);
  height=.25+.42*a*(.5+.5*g.z)+.14*b+.38*c+.07*fine;
  float t=.30+.46*a*(.35+.9*g.z)+.14*b*g2.z+.34*c*(.5+.6*fract(g3.z*9.))+.10*fine;colour=vec3(t);rough=.82-.22*max(a,c)+.1*fine;`
  })
  const slab = {
    metres: 4,
    relief: 0.0026,
    glsl: `
  float wide=fb(uv*3.,3.,7),mid=fb(uv*13.+5.,13.,6),fine=fb(uv*120.,120.,4),cloud=fb(uv*5.+31.,5.,6);
  float sand=h21(floor(uv*2048.)),sand2=vn(uv*1100.,1100.);
  float wear=smoothstep(.40,.74,wide*.42+mid*.38+fine*.20);
  vec3 g=cells(uv*250.,250.),g2=cells(uv*540.+3.,540.),g3=cells(uv*128.+7.,128.);
  float s1=smoothstep(.50,.30,g.x+.12*(fine-.5))*smoothstep(1.-.80*wear,1.-.80*wear+.18,g.z),s2=smoothstep(.52,.28,g2.x)*smoothstep(1.-.9*wear,1.-.9*wear+.25,g2.z);
  float s3=smoothstep(.46,.30,g3.x+.10*(fine-.5))*smoothstep(.90,.96,g3.z+.10*wear);
  vec3 tone=mix(vec3(.13,.125,.12),vec3(.40,.345,.27),fract(g.z*17.3));tone=mix(tone,vec3(.20,.13,.095),step(.82,fract(g.z*31.7)));tone=mix(vec3(.27,.25,.22),tone,.6);
  vec3 tone3=mix(vec3(.15,.145,.14),vec3(.36,.32,.26),fract(g3.z*23.3));
  float broom=fb(vec2(uv.x*9.,uv.y*520.),520.,2)*.6+fb(vec2(uv.x*31.,uv.y*260.),260.,2)*.4;broom=(broom-.5)*(1.-wear)*smoothstep(.35,.6,cloud);
  vec3 pc=cells(uv*88.+1.,88.),pd=cells(uv*300.+1.,300.);float pr=.05+.16*fract(pc.z*91.),pit=smoothstep(pr,pr*.45,pc.x+.07*(fine-.5))*step(.90,pc.z);pit=max(pit,smoothstep(.22,.08,pd.x)*step(.955,pd.z));
  height=.60+.10*(fine-.5)+.05*(sand2-.5)+.26*broom+.16*(wide-.5)-.17*wear+.13*s1+.05*s2+.12*s3*wear-.55*pit;
  colour=mix(vec3(.262,.250,.228),vec3(.372,.355,.322),smoothstep(.28,.70,wide*.55+cloud*.45));
  colour*=.93+.14*mid;colour*=1.+.20*(sand-.5)+.16*(sand2-.5)+.55*broom;
  colour=mix(colour,colour*vec3(.80,.765,.71),wear*.55);
  colour=mix(colour,tone,s1*.40);colour*=1.+.35*s2*(g2.z-.55);colour=mix(colour,tone3,s3*.30);
  float oil=smoothstep(.52,.80,fb(uv*4.+17.,4.,7)),drop=smoothstep(.60,.76,fb(uv*19.+3.,19.,5)*.7+mid*.3),tide=fb(uv*3.+47.,3.,6);
  colour*=1.-.42*oil;colour*=1.-.24*drop;colour*=1.-.13*smoothstep(.50,.56,tide)+.08*smoothstep(.030,.0,abs(tide-.5));
  colour=mix(colour,colour*vec3(1.10,.86,.62),smoothstep(.60,.80,fb(uv*6.+71.,6.,6))*.45);
  colour*=1.-.60*pit;rough=.80+.10*(fine-.5)+.08*wear-.20*oil;`
  }
  lay('concrete', slab)
  layers.concrete = bake(r, { ...slab, size: 1024 })
  lay('dirt', {
    metres: 6,
    relief: 0.03,
    glsl: `
  float wide=fb(uv*6.,6.,6),fine=fb(uv*64.,64.,4);vec3 g=cells(uv*46.,46.),g2=cells(uv*130.,130.);
  float peb=smoothstep(.42,.16,g.x)*step(.68,g.z),grit=smoothstep(.5,.2,g2.x)*step(.4,g2.z);
  height=.4+.3*wide+.12*fine+.30*peb+.09*grit;
  colour=mix(vec3(.155,.098,.062),vec3(.31,.215,.142),wide*.75+fine*.35);
  colour=mix(colour,vec3(.24,.20,.17)*(.55+.7*g.z),peb*.85);colour*=.84+.3*grit*g2.z;
  rough=.93-.08*peb;`
  })
  return layers
}

const sandGrain = `
void sandAt(vec2 p,inout vec3 c,inout vec2 lean){
 vec4 a=texture(gFine,p*1.63),b=texture(gFine,p.yx*.57+.3),e=texture(gFine,mat2(.8,.6,-.6,.8)*p*.19+.7),k=texture(gMap,vec3(p*.41+.2,4.)),kn=texture(gNor,vec3(p*.41+.2,4.));
 float lag=smoothstep(.47,.60,e.a+.10*(b.a-.46));
 c*=1.+.95*(a.a-.46)+.75*(b.a-.46)+.55*(e.a-.46);
 c*=mix(1.,.62+.95*k.r,lag*.75);c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.12,1.,.88),lag*smoothstep(.45,.8,k.r)*.55);
 lean=lean*.35+(a.xy*2.-1.)*.42+(b.xy*2.-1.)*.50+(e.xy*2.-1.)*.30+(kn.xy*2.-1.)*.62*lag;
}`

export function land(x, z) {
  const s = T.MathUtils.smoothstep,
    ax = Math.max(LOT.x0 - 4 - x, x - LOT.x1 - 4, 0),
    az = Math.max(LOT.z0 - 3 - z, z - ROAD.z1 - 2, 0)
  const inRoad = z > ROAD.z0 - 1 && z < ROAD.z1 + 1,
    d = inRoad ? 0 : Math.hypot(z > LOT.z1 && z < ROAD.z1 ? 0 : ax, az),
    far = Math.hypot(x, z)
  const n = (a, b) =>
    Math.sin(x * a + 1.7 * Math.sin(z * b * 0.73 + 2.1)) * Math.cos(z * b + 1.3 * Math.sin(x * a * 0.61))
  const gap = Math.max(ROAD.z0 - 1 - z, z - ROAD.z1 - 1, 0),
    ease = s(gap, 0, 34),
    wide = s(gap, 0, 170)
  let h = ease * s(d, 0, 26) * (0.55 * n(0.071, 0.083) + 0.28 * n(0.19, 0.17) + 0.12 * n(0.43, 0.51) + 0.35)
  h +=
    wide
    * s(far, 70, 190)
    * (5 + 7 * n(0.021, 0.018) + 3.4 * n(0.052, 0.047) + 1.1 * n(0.13, 0.12))
    * s(-z + 0.55 * Math.abs(x), -20, 90)
  return Math.max(-0.02, h) * (inRoad ? 0 : 1) - (d <= 0 ? 0.06 : 0.02)
}

export function ground(A) {
  const { scene, renderer } = A,
    tex = materials(renderer, A.small ? 1024 : 2048)
  const material = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1 })
  material.defines = { ...material.defines }
  const u = {
    gMap: { value: tex.map.texture },
    gNor: { value: tex.normalMap.texture },
    gFine: { value: fineGrain(renderer).maps.normalMap }
  }
  patch(material, 'station-ground', s => {
    Object.assign(s.uniforms, u)
    s.vertexShader =
      'varying vec3 aeWorld;\n' + s.vertexShader.replace('#include <project_vertex>', worldPoint)
    s.fragmentShader =
      `varying vec3 aeWorld;
  uniform mediump sampler2DArray gMap,gNor;uniform sampler2D gFine;
  ${sandGrain}
  #define FAULT gMap
  ${faults}
  vec3 breakAt(vec2 q,vec3 at,vec2 gx,vec2 gy,bool slab){
   vec3 k=faultAt(q,at,gx,gy);if(!slab)return k;
   float a=abs(mod(q.x+17.75,4.3)-2.15),b=min(abs(q.y-.1),min(abs(q.y+5.6),abs(q.y-5.8)));
   float s=min(a,b)-.0062+.0011*sin(q.x*31.+q.y*23.)*sin(q.x*13.-q.y*47.);
   return s<k.x?vec3(s,.0115,.45+.4*sin(q.x*3.1+q.y*2.3)):k;
  }
  float line(float v,float c,float w){return 1.-smoothstep(w-.012,w+.012,abs(v-c));}
  float inside(vec2 p,vec4 b){vec2 a=smoothstep(b.xy-.02,b.xy+.02,p)*(1.-smoothstep(b.zw-.02,b.zw+.02,p));return a.x*a.y;}
  `
      + s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
   vec2 p=aeWorld.xz;
   vec3 eyeWay=normalize(cameraPosition-aeWorld);float eyeFar=length(cameraPosition-aeWorld);
   vec2 dx0=dFdx(p),dy0=dFdy(p),gx=dx0*.25,gy=dy0*.25;float px=max(length(dx0),length(dy0));
   pad=inside(p,vec4(-15.6,-5.6,1.6,5.8));bool slab=pad>.5;
   vec3 at=slab?vec3(1./6.,5.,1.):vec3(1./13.,3.,1.);float most=slab?.026:.030,skin=slab?.0035:.013,ly=slab?1.:0.;
   #define GRIT(q) textureGrad(gFine,(q)*2.78,dx0*2.78,dy0*2.78).a
   #define SKIN(q) ((1.-textureGrad(gMap,vec3((q)*.25,ly),gx,gy).a)*skin)
   vec3 fk=breakAt(p,at,dx0,dy0,slab);vec2 slant=eyeWay.xz/max(eyeWay.y,.20);float sunk=0.;vec2 lean=vec2(0.);
   if(eyeFar<11.){float z=0.;vec2 q=p;
    for(int i=0;i<24;i++){fk=breakAt(q,at,dx0,dy0,slab);float h=SKIN(q)+faultDepth(fk,GRIT(q),most);if(z>=h-.0002)break;z+=max(.0008,(h-z)*.34);q=p-slant*z;}
    p=mix(q,p,smoothstep(8.,11.,eyeFar));}
   if(px<.05){fk=breakAt(p,at,dx0,dy0,slab);float h0=faultDepth(fk,GRIT(p),most),e=max(.0012,px*.7);
    if(fk.x<.03){vec2 qx=p+vec2(e,0.),qy=p+vec2(0.,e);lean=clamp(vec2(faultDepth(breakAt(qx,at,dx0,dy0,slab),GRIT(qx),most)-h0,faultDepth(breakAt(qy,at,dx0,dy0,slab),GRIT(qy),most)-h0)/e,-2.2,2.2);}
    sunk=h0*clamp(fk.y*2./px+.15,0.,1.);}
   vec2 q=mat2(.8,.6,-.6,.8)*p;float blend=smoothstep(.35,.65,fb(p*.21+40.,4096.,3));
   vec4 a0=mix(textureGrad(gMap,vec3(p*.25,0.),gx,gy),texture(gMap,vec3(q*.25+.37,0.)),blend*step(9.,eyeFar)*smoothstep(9.,16.,eyeFar)),an=mix(textureGrad(gNor,vec3(p*.25,0.),gx,gy),texture(gNor,vec3(q*.25+.37,0.)),blend*smoothstep(9.,16.,eyeFar));
   vec4 m0=texture(gMap,vec3(p/13.,3.));float near0=1.-smoothstep(3.5,11.,eyeFar);vec4 grit0=texture(gMap,vec3(p*.66667,4.)),gritN=texture(gNor,vec3(p*.66667,4.));
   vec4 c0=texture(gMap,vec3(p*.25,1.)),cn=texture(gNor,vec3(p*.25,1.)),d0=mix(texture(gMap,vec3(p*.166,2.)),texture(gMap,vec3(q*.071,2.)),.4),dn=texture(gNor,vec3(p*.166,2.));
   float broad=fb(p*.085+12.,4096.,5),worn=fb(p*1.7,4096.,5);
   float lot=min(min(p.x-(${LOT.x0}.),${LOT.x1}.-p.x),min(p.y-(${LOT.z0}.),${LOT.z1}.-p.y));
   float road=min(p.y-${ROAD.z0}.,${ROAD.z1}.-p.y),drive=max(min(4.5-abs(p.x+14.),3.-abs(p.y-25.)),min(4.5-abs(p.x-16.),3.-abs(p.y-25.)));
   float edge=max(max(lot,road),drive)+(fb(p*.55,4096.,5)-.56)*4.6;
   soil=smoothstep(.35,-.55,edge+(a0.a-.5)*.8);
   float drift=smoothstep(.60,.80,fb(p*.24+77.,4096.,5)+.16*smoothstep(7.,0.,max(lot,road)))*.75;
   float seam=pad*max(max(line(mod(p.x+15.6,4.3),0.,.018),line(mod(p.x+15.6,4.3),4.3,.018)),max(line(p.y,.1,.018),max(line(p.y,-5.6,.03),line(p.y,5.8,.03))));
   vec3 road0=a0.rgb*(.70+.72*broad);
   road0*=mix(1.,.40+1.45*grit0.r,near0*.72);vec3 roadN=an.xyz;roadN.xy+=(gritN.xy-.5)*.85*near0;
   float mend=m0.a;road0=mix(road0,vec3(.026,.025,.0245)*(.6+.8*grit0.r),mend*.62);an.a=mix(an.a,.82,mend*.5);
   vec4 f0=textureGrad(gFine,p*2.78,dx0*2.78,dy0*2.78),f1=textureGrad(gFine,p.yx*.83+.3,dx0.yx*.83,dy0.yx*.83);
   c0.rgb*=1.+1.05*(f0.a-.46)+.50*(f1.a-.46);cn.xy+=(f0.xy-.5)*.62+(f1.xy-.5)*.30;
   vec3 ground=mix(road0,c0.rgb*(.72+.42*broad),pad);
   nmap=mix(roadN,cn.xyz,pad);rough0=mix(an.a,cn.a,pad);bed=mix(a0.a,.62+c0.a*.2,pad);
   ground*=1.-.16*seam;
   float oil=0.;for(int i=0;i<4;i++){vec2 o=p-vec2(i<2?-10.:-4.6,mod(float(i),2.)<.5?3.9:-3.8);oil+=smoothstep(1.35,.1,length(o*vec2(.55,1.))+(worn-.5)*1.3)*.6;}
   for(int i=0;i<4;i++){vec2 o=p-vec2(7.6+float(i)*3.,-9.6);oil+=smoothstep(.95,.05,length(o)+(worn-.5)*1.4)*.62;}
   ground*=1.-min(.72,oil);rough0=mix(rough0,.42,min(.7,oil));
   float paint=0.,mark=0.;
   float lane=step(26.4,p.y)*step(p.y,34.6);ground*=1.+lane*.22*(cos((p.y-26.5)*3.1416*2./2.0)*.5+.5)-lane*.05;
   for(int i=0;i<6;i++)paint+=line(p.x,6.1+float(i)*3.,.055)*step(-12.6,p.y)*step(p.y,-7.2);
   mark=max(line(p.y,30.42,.055),0.)*step(.42,fract(p.x*.083));paint+=mark;
   paint+=line(p.y,26.6,.06)+line(p.y,34.4,.06);
   paint*=smoothstep(.36,.62,worn+.25*a0.a)*.8;
   paint*=smoothstep(.30,.62,a0.a+.22*grit0.r*near0);ground=mix(ground,mix(vec3(.50,.475,.41),vec3(.50,.30,.055),step(.02,mark)),paint);rough0=mix(rough0,.72,paint);
   float sand=max(soil,drift*(1.-pad*.6)*(.55+.45*step(a0.a,.55)));
   vec3 dc=d0.rgb*mix(.72,1.05,broad);vec2 dl=dn.xy*2.-1.;sandAt(p,dc,dl);ground=mix(ground,dc*mix(.82,1.,soil),sand);nmap=mix(nmap,vec3(dl*.5+.5,1.),max(soil,sand*.6));rough0=mix(rough0,.93,sand);
   float drop=sunk*(1.-soil);ground=mix(ground,vec3(.105,.082,.060),fk.z*smoothstep(.001,.005,drop)*.65)*mix(1.,exp(-drop*200.),.95);
   nmap.xy+=lean*.5*(1.-soil);rough0=mix(rough0,.95,smoothstep(.0005,.003,drop));
   ${A.film ? A.film.ground : ''}diffuseColor.rgb=ground;`
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rough0;')
        .replace(
          '#include <normal_fragment_maps>',
          `
   {vec3 n=nmap*2.-1.;n.xy*=mix(1.,.5,smoothstep(18.,60.,length(vViewPosition)));
    normal=normalize((viewMatrix*vec4(n.x,n.z,n.y,0.)).xyz);}
   #include <normal_fragment_maps>`
        )
  })
  if (A.film) Object.assign(u, A.film.uniforms)
  wetFloor(A, material, {
    mask:
      (A.film ? A.film.glsl : '')
      + `
  float bed=.5,rough0=.9,pad=0.,soil=0.,burnt=0.;vec3 nmap=vec3(0.,0.,1.);
  vec2 poolMask(vec2 p){
   float shelter=smoothstep(1.2,-1.,max(abs(p.x+7.)-8.,abs(p.y)-5.2));
   float basin=.44*fb(p*vec2(.13,.21)+7.3,4096.,3)+.42*fb(p*vec2(.30,.52)+2.1,4096.,4)+.14*fb(p*2.1,4096.,4);
   float level=mix(.30,.52,puddles)-shelter*.4-soil*.5-burnt*.12;
   float rim=basin+(bed-.5)*.09;
   float w=smoothstep(level+.004,level-.010,rim)*step(.001,puddles);
   float wetRim=smoothstep(level+.085,level-.005,rim)*(1.-soil*.7);
   float film=wetness*(1.-shelter*.92)*(1.-soil*.62)*(1.-burnt*.7)*smoothstep(.30,.60,fb(p*.16+51.,4096.,4)+.16);
   ${A.film ? 'float fuel=fuelAt(p);w=max(w,fuel*.96);film=max(film,fuel);' : ''}return vec2(w,clamp(max(film,wetRim*min(1.,wetness*1.5)),0.,1.));
  }`
  })
  const lot = new T.Mesh(
    new T.PlaneGeometry(LOT.x1 - LOT.x0 + 16, ROAD.z1 - LOT.z0 + 12).rotateX(-Math.PI / 2),
    material
  )
  lot.position.set((LOT.x0 + LOT.x1) / 2, 0, (LOT.z0 + ROAD.z1) / 2)
  lot.receiveShadow = true
  lot.name = 'Asphalt'
  scene.add(lot)
  A.mirrorSkip(lot)
  const strip = new T.Mesh(new T.PlaneGeometry(1800, ROAD.z1 - ROAD.z0 + 3).rotateX(-Math.PI / 2), material)
  strip.position.set(0, -0.012, (ROAD.z0 + ROAD.z1) / 2)
  strip.receiveShadow = true
  strip.name = 'Highway'
  scene.add(strip)
  A.mirrorSkip(strip)
  const rings = 150,
    spokes = 300,
    pos = [],
    idx = []
  for (let i = 0; i <= rings; i++)
    for (let j = 0; j <= spokes; j++) {
      const r = 4 + 1000 * Math.pow(i / rings, 2.6),
        a = (j / spokes) * Math.PI * 2,
        x = 1 + r * Math.cos(a),
        z = r * Math.sin(a)
      pos.push(x, land(x, z), z)
    }
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < spokes; j++) {
      const a = i * (spokes + 1) + j,
        b = a + spokes + 1
      idx.push(a, a + 1, b, b, a + 1, b + 1)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const sandy = () =>
    patch(new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), 'desert', s => {
      Object.assign(s.uniforms, u)
      s.vertexShader =
        'varying vec3 aeWorld;\n' + s.vertexShader.replace('#include <project_vertex>', worldPoint)
      s.fragmentShader =
        'varying vec3 aeWorld;uniform mediump sampler2DArray gMap,gNor;uniform sampler2D gFine;\n'
        + noise
        + sandGrain
        + 'vec2 tilt;\n'
        + s.fragmentShader
          .replace(
            '#include <map_fragment>',
            `vec2 p=aeWorld.xz;vec2 q=mat2(.8,.6,-.6,.8)*p;
   vec3 d0=mix(texture(gMap,vec3(p*.166,2.)).rgb,texture(gMap,vec3(q*.031,2.)).rgb,.5);
   float broad=fb(p*.05+12.,4096.,5),brush=smoothstep(.46,.7,fb(p*.16,4096.,5))*smoothstep(16.,60.,length(p));
   d0=mix(d0*mix(.62,1.05,broad),vec3(.050,.043,.028)*(.6+.9*fb(p*1.3,4096.,3)),brush*.72);
   {vec2 l=texture(gNor,vec3(p*.166,2.)).xy*2.-1.;sandAt(p,d0,l);tilt=l;}
   diffuseColor.rgb=d0;`
          )
          .replace(
            '#include <normal_fragment_maps>',
            `normal=normalize(normal+(viewMatrix*vec4(tilt.x,0.,tilt.y,0.)).xyz*(1.-smoothstep(20.,90.,length(vViewPosition))));`
          )
    })
  const high = (i, j) => pos[(i * (spokes + 1) + (j % spokes)) * 3 + 1]
  A.meshLand = (x, z) => {
    const r = Math.hypot(x - 1, z),
      f = rings * Math.pow(Math.max(0, r - 4) / 1000, 1 / 2.6),
      a = ((Math.atan2(z, x - 1) / Math.PI / 2 + 1) % 1) * spokes,
      i = Math.min(rings - 1, Math.floor(f)),
      j = Math.floor(a) % spokes,
      r0 = 4 + 1000 * Math.pow(i / rings, 2.6),
      r1 = 4 + 1000 * Math.pow((i + 1) / rings, 2.6),
      u = Math.min(1, (r - r0) / (r1 - r0)),
      v = a - Math.floor(a),
      A0 = high(i, j),
      B0 = high(i + 1, j),
      A1 = high(i, j + 1),
      B1 = high(i + 1, j + 1)
    return u + v < 1 ? A0 + u * (B0 - A0) + v * (A1 - A0) : B1 + (1 - u) * (A1 - B1) + (1 - v) * (B0 - B1)
  }
  A.land = land
  A.craterSand = pitted(sandy())
  const desert = new T.Mesh(geo, pitted(sandy(), { cut: true }))
  desert.receiveShadow = true
  desert.name = 'Desert'
  scene.add(desert)
  A.ground = (x, z) =>
    x > LOT.x0 - 4 && x < LOT.x1 + 4 && z > LOT.z0 - 3 && z < ROAD.z1 + 2 ? 0 : land(x, z)
  return tex
}
