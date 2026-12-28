import * as T from 'three'
import { bake, dress, patch } from '../engine/surfaces'
import { std, basic } from '../engine/model'

export function finishes(r, small = false, fault) {
  const size = n => (small ? n / 2 : n)
  const failing = (k, lo) => `
  float wide=fb(uv*4.,4.,5),mid=fb(uv*21.,21.,4),fine=fb(uv*160.,160.,3);
  float loose=wide*.54+mid*.22+lfb(uv*${k * 13}.,${k * 13}.,4)*.16+lfb(uv*${k * 61}.,${k * 61}.,3)*.08,T=${lo}+.035;
  vec3 pk=cells(uv*${k * 34}.,${k * 34}.);float peck=smoothstep(.02,.0,pk.x-.30*fract(pk.z*57.)*lfb(uv*${k * 90}.,${k * 90}.,3))*step(.90-.35*smoothstep(T-.05,T,loose),pk.z)*smoothstep(T-.075,T-.02,loose);
  float open=max(smoothstep(T,T+.004,loose),peck),chip=max(smoothstep(T+.009,T+.014,loose),peck*.85),lip=smoothstep(T-.020,T,loose)*(1.-open),halo=smoothstep(T-.095,T,loose)*(1.-chip);
  float runs=runny(uv,84.,3.,4),drip=smoothstep(.50,.80,runs)*smoothstep(.36,.62,wide);
  float bump;vec3 rust=rustAt(uv*${k}.,bump)*(1.-.45*smoothstep(T+.05,T+.012,loose)*chip);rust=mix(vec3(.21,.185,.165)*(.7+.5*fine),rust,chip);chip=open;`
  const paint = bake(r, {
    size: size(2048),
    metres: 4,
    relief: 0.0016,
    glsl:
      failing(4, '.535')
      + `
  height=.62+.05*fine+.10*lip-(.40-.16*bump)*chip+.05*halo;
  colour=vec3(.87,.845,.785)*(.82+.13*wide+.10*fine);
  colour*=mix(vec3(1.),vec3(.60,.47,.35),drip*.60);
  colour=mix(colour,vec3(.50,.27,.13),halo*.34);
  colour=mix(colour,rust,chip);
  rough=mix(.44+.20*fine+.10*wide,.90,max(chip,halo*.5));`
  })
  const enamel = bake(r, {
    size: size(2048),
    metres: 2.4,
    relief: 0.0007,
    glsl:
      failing(2, '.655')
      + `
  vec2 q=uv+.012*vec2(fb(uv*8.,8.,3),fb(uv*8.+4.,8.,3));
  float hair=smoothstep(.72,.84,vn(vec2(q.x*620.,q.y*14.),620.)*.5+vn(vec2(q.y*560.+3.,q.x*12.),560.)*.5);
  height=.72+.02*mid+.08*lip-(.42-.16*bump)*chip+.05*halo-.05*hair;
  colour=vec3(.93,.92,.89)*(.86+.12*wide+.04*mid);
  colour*=mix(vec3(1.),vec3(.68,.55,.43),drip*.42);
  colour=mix(colour,vec3(1.),hair*.06);
  colour=mix(colour,vec3(.42,.21,.10),halo*.40);
  colour=mix(colour,rust,chip);
  rough=mix(.20+.16*wide+.06*mid+.12*hair,.90,max(chip,halo*.55));`
  })
  const lacquer = bake(r, {
    size: size(2048),
    metres: 3,
    relief: 0.0005,
    glsl:
      failing(3, '.665')
      + `
  float peel=fb(uv*300.,300.,2),chalk=smoothstep(.42,.70,fb(uv*3.+9.,3.,5));
  height=.72+.05*peel+.10*lip-(.40-.16*bump)*chip+.06*halo;
  colour=vec3(.95,.94,.92)*(.88+.10*wide);colour=mix(colour,vec3(lum(colour))*1.02,chalk*.20);
  colour*=mix(vec3(1.),vec3(.70,.57,.45),drip*.30);
  colour=mix(colour,vec3(.40,.19,.09),halo*.42);colour=mix(colour,rust,chip);
  rough=mix(.26+.22*chalk+.05*peel,.92,max(chip,halo*.55));`
  })
  const boards = bake(r, {
    size: size(2048),
    metres: 3.6,
    relief: 0.011,
    glsl: `
  float n=uv.y*24.,id=floor(n),f=fract(n),seam=smoothstep(.060,.012,min(f,1.-f)),bead=smoothstep(.10,.06,abs(f-.5));
  float own=h21(vec2(id,4.));vec3 w=woodAt(vec2(uv.y*8.+own*5.,uv.x*2.+floor(own*7.)));float grain=lum(w)*7.;
  float a=fb(vec2(uv.x*9.,uv.y*24.)+own*3.,216.,5),b=fb(uv*4.+2.,4.,5),c=fb(uv*88.,88.,4),d=fb(vec2(uv.x*60.,uv.y*240.),240.,3);
  float loose=a*.36+b*.40+c*.12+d*.12+.05*(own-.5),bare=smoothstep(.606,.614,loose),lip=smoothstep(.575,.606,loose)*(1.-bare);
  height=.55+.03*c+.30*lip-.09*bare+.12*grain*bare-.5*seam;
  float craze=smoothstep(.030,.008,cells(vec2(uv.x*46.,uv.y*92.),92.).y)*smoothstep(.42,.60,b);
  colour=vec3(.83,.81,.745)*(.80+.18*b+.10*c)*(.96+.08*own);
  colour*=mix(vec3(1.),vec3(.70,.55,.38),smoothstep(.45,.75,fb(uv*3.+7.,3.,5))*.45);
  colour*=1.-.30*craze*(1.-bare);
  colour=mix(colour,w*vec3(2.5,2.35,2.2)*(.75+.4*own),bare);
  colour*=1.-.45*smoothstep(.55,.62,loose)*lip;
  colour*=1.-.78*seam;rough=mix(.62,.93,bare);`
  })
  const fascia = bake(r, {
    size: size(2048),
    metres: 4.8,
    relief: 0.012,
    glsl:
      failing(4, '.50')
      + `
  float s=fract(uv.x*32.),rib=smoothstep(.0,.14,s)*(1.-smoothstep(.36,.5,s));
  height=.3+.55*rib+.03*lip-(.10-.05*bump)*chip;
  colour=vec3(.85,.825,.76)*(.80+.16*fine)*(.86+.14*rib);
  colour*=mix(vec3(1.),vec3(.58,.44,.32),smoothstep(.48,.78,runs)*.62);
  colour=mix(colour,vec3(.50,.26,.12),halo*.45);colour=mix(colour,rust,chip);
  rough=mix(.46+.15*fine,.92,max(chip,halo*.5));`
  })
  const brushed = bake(r, {
    size: size(1024),
    metres: 0.8,
    relief: 0.00003,
    glsl: `
  float line=.5*fb(vec2(uv.x*2.,uv.y*500.),500.,2)+.5*fb(vec2(uv.x*6.,uv.y*250.),250.,2),wide=fb(uv*4.,4.,5),smear=smoothstep(.48,.74,fb(uv*7.+3.,7.,5));
  float spot=smoothstep(.70,.78,fb(uv*46.,46.,4)*.6+wide*.4),nick=smoothstep(.80,.86,vn(vec2(uv.x*22.,uv.y*380.),380.)*.6+vn(uv*9.,9.)*.4);
  height=line;colour=vec3(.66,.655,.64)*(.955+.045*line+.04*wide);colour=mix(colour,vec3(.36,.23,.14),spot*.16);colour*=1.-.10*smear;
  rough=.24+.035*line+.10*smear+.05*nick+.08*spot;`
  })
  const mill = bake(r, {
    size: size(2048),
    metres: 2.4,
    relief: 0.0001,
    glsl: `
  float wide=fb(uv*3.,3.,6),mid=fb(uv*18.,18.,5),fine=fb(uv*300.,300.,2),run=runny(uv,60.,2.5,5),run2=runny(uv+.37,150.,3.,4);
  vec2 q=uv+.03*wob(uv,5.,3);float buff=.5*fb(vec2(q.x*9.+q.y*40.,q.y*420.),420.,2)+.5*fb(vec2(q.y*7.-q.x*30.,q.x*380.),380.,2);
  float track=smoothstep(.52,.74,run)*smoothstep(.30,.62,wide)+.5*smoothstep(.60,.78,run2);vec3 d=cells(uv*70.,70.);float spot=smoothstep(.30,.24,d.x)*step(.80,d.z)*smoothstep(.45,.65,mid);
  float bloom=smoothstep(.46,.72,fb(uv*5.+11.,5.,6));
  height=.5+.4*(buff-.5)+.2*fine;colour=vec3(.76,.765,.77)*(.93+.07*buff+.06*(wide-.5));
  colour=mix(colour,vec3(.46,.43,.39),track*.24);colour=mix(colour,vec3(.60,.59,.57),bloom*.22);colour*=1.-.07*spot;
  rough=.135+.10*bloom+.13*track+.05*buff+.10*spot+.05*mid;`
  })
  const zinc = bake(r, {
    size: size(1024),
    metres: 1.1,
    relief: 0.0005,
    glsl: `
  vec3 g=cells(uv*46.,46.);float wide=fb(uv*5.,5.,5),fine=fb(uv*80.,80.,3),white=smoothstep(.52,.74,wide);
  float bm;vec3 rs=rustAt(uv*2.,bm);float bite=smoothstep(.36,.62,bm)*smoothstep(.50,.66,wide);
  height=.7+.06*g.z-.3*bite;colour=vec3(.46,.47,.48)*(.72+.34*g.z+.16*wide);colour=mix(colour,vec3(.52,.52,.50),white*.4);
  colour=mix(colour,rs,smoothstep(.35,.6,bite));rough=.34+.18*g.z+.25*white+.3*bite;`
  })
  const stucco = bake(r, {
    size: size(2048),
    metres: 4,
    relief: 0.0075,
    glsl: `
  float wide=fb(uv*3.,3.,6),mid=fb(uv*17.+3.,17.,5),lump=fb(uv*64.,64.,4),runs=runny(uv,40.,2.5,5),old=fb(uv*2.+41.,2.,6);
  vec3 k=cells(uv*260.+.35*wob(uv,60.,2),260.),g=cells(uv*430.+3.,430.);
  float dash=smoothstep(.62,.16,k.x+.30*(lump-.5))*(.45+.55*k.z),sand=smoothstep(.6,.2,g.x);
  float loose=wide*.52+mid*.20+lfb(uv*26.,26.,5)*.18+lfb(uv*140.,140.,3)*.10,T=.645;
  float bare=smoothstep(T,T+.004,loose),lip=smoothstep(T-.022,T,loose)*(1.-bare),under=smoothstep(T+.030,T+.003,loose)*bare;
  height=.52+.20*dash+.10*(lump-.5)+.04*sand+.10*lip-bare*(.30-.10*sand*g.z)-.05*under;
  colour=vec3(.560,.525,.455)*(.86+.16*wide+.12*(mid-.5))*(.90+.14*dash);
  colour=mix(colour,colour*vec3(1.05,1.0,.90),smoothstep(.45,.7,old));
  colour*=mix(vec3(1.),vec3(.66,.58,.49),smoothstep(.48,.80,runs)*.55);colour*=1.-.10*(1.-sand)*step(.7,g.z);
  vec3 coat=mix(vec3(.270,.240,.200),vec3(.370,.332,.278),mid*.6+wide*.4)*(.72+.50*g.z*sand+.12*lump);
  colour=mix(colour,coat,bare);colour*=1.-.40*under;colour=mix(colour,colour*1.10,lip*.5);
  rough=.86+.08*bare;`
  })
  const plaster = bake(r, {
    size: size(2048),
    metres: 3.7,
    relief: 0.0016,
    glsl: `
  float wide=fb(uv*3.,3.,6),mid=fb(uv*15.+3.,15.,5),stip=fb(uv*230.,230.,3),runs=runny(uv,34.,2.5,5);
  vec2 q=uv+.05*wob(uv,5.,3);float sweep=fb(vec2(q.x*7.+q.y*3.,q.y*40.),40.,4),fill=smoothstep(.62,.66,fb(uv*5.+23.,5.,4));
  float loose=wide*.46+mid*.24+lfb(uv*24.+5.,24.,5)*.22+lfb(uv*130.,130.,3)*.08,T=.665,bare=smoothstep(T,T+.004,loose),lip=smoothstep(T-.02,T,loose)*(1.-bare);
  float nick=smoothstep(.03,.0,cells(uv*30.+2.,30.).x-.20*lfb(uv*170.,170.,3))*step(.95,cells(uv*30.+2.,30.).z);
  height=.60+.30*(stip-.5)*(1.-.7*fill)+.16*(sweep-.5)+.10*(wide-.5)+.12*lip-.30*bare-.35*nick;
  colour=vec3(.535,.510,.440)*(.90+.12*wide+.07*(mid-.5)+.06*stip);
  colour=mix(colour,colour*vec3(1.03,.97,.83),smoothstep(.42,.72,fb(uv*2.+31.,2.,5)));
  colour*=1.-.10*smoothstep(.52,.80,runs);colour*=1.-.16*smoothstep(.60,.78,fb(uv*9.+61.,9.,6));colour=mix(colour,vec3(.57,.555,.505),fill*.22);
  colour=mix(colour,vec3(.590,.560,.490)*(.8+.3*stip),max(bare,nick*.8));
  rough=.62+.14*(stip-.5)+.10*mid+.18*bare;`
  })
  const vinyl = bake(r, {
    size: size(2048),
    metres: 2.4,
    relief: 0.0011,
    glsl: `
  vec2 q=uv*8.,i=floor(q),f=q-i;float own=h21(i+3.),dark=mod(i.x+i.y,2.);vec2 w=own>.5?f:f.yx;w+=own*37.;
  vec2 e=min(f,1.-f);float edge=min(e.x,e.y)+.0035*(lfb(uv*300.,300.,3)-.5),joint=smoothstep(.0060,.0020,edge),soil=smoothstep(.05,.0,edge);
  vec2 b=.05*vec2(fb(w*7.,4096.,3),fb(w*7.+9.,4096.,3));
  float a1=fb((w+b)*vec2(26.,48.),4096.,4),a2=fb((w+b)*vec2(60.,96.)+31.,4096.,3),a3=fb((w+b)*vec2(34.,58.)+77.,4096.,4);
  float wide=fb(uv*3.,3.,6),walk=smoothstep(.40,.66,fb(uv*4.+9.,4.,5)),fine=fb(uv*340.,340.,2);
  vec3 base=mix(vec3(.405,.365,.285),vec3(.105,.062,.043),dark)*(.90+.16*own);
  colour=mix(base,mix(vec3(.56,.525,.44),vec3(.205,.135,.098),dark),smoothstep(.575,.635,a1)*.62);
  colour=mix(colour,mix(vec3(.225,.180,.125),vec3(.040,.024,.018),dark),smoothstep(.590,.650,a3)*.62);
  colour=mix(colour,mix(vec3(.62,.59,.50),vec3(.27,.20,.155),dark),smoothstep(.640,.690,a2)*.45);
  vec2 sq=uv+.03*wob(uv,6.,2);float hair=smoothstep(.74,.84,vn(vec2(sq.x*380.,sq.y*9.),380.)*.5+vn(vec2(sq.y*360.+3.,sq.x*8.),360.)*.5);
  float heel=smoothstep(.80,.86,vn(vec2(uv.x*30.+uv.y*8.,uv.y*110.),4096.)*.62+fb(uv*12.+5.,12.,3)*.38);
  colour*=1.-.55*heel;colour=mix(colour,colour*.82+vec3(.022,.019,.014),walk*.5);colour*=1.-.22*soil*smoothstep(.35,.7,wide);
  float corner=smoothstep(.030,.024,e.x+e.y+.012*(lfb(uv*190.,190.,3)-.5))*step(.82,h21(i+floor(f+.5)+19.));
  colour=mix(colour,vec3(.030,.024,.018),max(joint*.92,corner*.8));
  height=.62+.16*(own-.5)+.05*fine-.10*hair-.5*max(joint,corner)+.10*smoothstep(.05,.0,edge)*(wide-.3);
  rough=.235+.23*walk+.10*hair+.10*fine+.45*joint+.35*corner+.10*soil;`
  })
  const film = bake(r, {
    size: size(1024),
    metres: 0.46,
    relief: 0.0062,
    only: 'normalMap',
    glsl: `
  vec2 q=uv+.035*wob(uv,6.,3);float a=crumple(q*7.,7.),b=crumple(q*17.+3.,17.),c=crumple(q*41.+7.,41.);
  float pull=lfb(vec2(q.x*34.,q.y*4.),34.,3);
  height=clamp(.10+.40*a+.17*b+.06*c+.16*pull,0.,1.);colour=vec3(0.);rough=.3;`
  })
  const baked = bake(r, {
    size: size(1024),
    metres: 1.6,
    relief: 0.0003,
    glsl: `
  float wide=fb(uv*4.,4.,5),fine=fb(uv*220.,220.,2),hair=smoothstep(.74,.86,vn(vec2(uv.x*500.,uv.y*11.),500.)*.5+vn(vec2(uv.y*460.+3.,uv.x*9.),460.)*.5),grime=smoothstep(.50,.78,fb(uv*6.+5.,6.,6));
  height=.7+.05*fine-.08*hair;colour=vec3(.93,.92,.89)*(.90+.10*wide);colour=mix(colour,vec3(.42,.35,.26),grime*.24);colour*=1.-.10*hair;rough=.28+.14*wide+.16*grime+.12*hair;`
  })
  const rust = bake(r, {
    size: size(1024),
    metres: 1.1,
    relief: 0.0026,
    glsl: `
  float bump;colour=rustAt(uv,bump);height=.5+.42*(bump-.5);rough=.90;`
  })
  const timber = (light, k) => `
  vec3 w=woodAt(uv*vec2(3.,1.)*${k}.);float wide=fb(uv*4.,4.,5),g=lum(w),fibre=fb(vec2(uv.x*220.,uv.y*8.),220.,3);
  float split=smoothstep(.030,.012,g)*.6;
  height=.35+5.*g+.22*fibre-.4*split;
  colour=mix(w,vec3(g)*vec3(1.10,1.02,.92),.55)*${light}*(.72+.55*wide)*(.86+.28*fibre);rough=.80+.1*fibre;`
  const wood = bake(r, { size: size(1024), metres: 1.1, relief: 0.0022, glsl: timber('3.4', '1') })
  const oak = bake(r, {
    size: size(1024),
    metres: 1.0,
    relief: 0.0007,
    glsl:
      timber('1.', '1')
      + `
  colour=mix(vec3(.13,.058,.024),vec3(.36,.185,.080),smoothstep(.02,.085,g)*.75+.25*fibre)*(.82+.32*wide);rough=.30+.16*wide+.10*fibre;height=.5+1.6*g;`
  })
  const laminate = bake(r, {
    size: size(1024),
    metres: 1.2,
    relief: 0.0002,
    glsl: `
  float wide=fb(uv*4.,4.,5),fine=fb(uv*200.,200.,2);vec3 a=cells(uv*190.,190.),b=cells(uv*70.+3.,70.);
  float hair=smoothstep(.76,.86,vn(vec2(uv.x*420.,uv.y*9.),420.)*.5+vn(vec2(uv.y*380.+3.,uv.x*8.),380.)*.5);
  colour=vec3(.74,.70,.60)*(.92+.1*wide);colour=mix(colour,vec3(.50,.40,.28),step(.80,a.z)*smoothstep(.5,.3,a.x)*.65);colour=mix(colour,vec3(.90,.88,.80),step(.78,b.z)*smoothstep(.35,.2,b.x)*.5);
  colour*=1.-.16*smoothstep(.55,.75,fb(uv*6.+5.,6.,5));height=.7-.2*hair;rough=.24+.24*smoothstep(.42,.68,wide)+.12*hair+.04*fine;`
  })
  const leather = bake(r, {
    size: size(1024),
    metres: 0.9,
    relief: 0.001,
    glsl: `
  vec3 h=hideAt(uv*3.);float wide=fb(uv*4.,4.,5),g=lum(h)/.075,crack=smoothstep(.028,.006,cells(uv*24.+.35*vec2(fb(uv*36.,36.,3),fb(uv*36.+7.,36.,3)),24.).y)*smoothstep(.60,.74,wide);
  height=.6+.20*g-.16*crack;colour=vec3(.92)*clamp(g,.55,1.35)*(.78+.36*wide)*(1.-.5*crack);rough=.42+.16*wide+.25*crack;`
  })
  const rubber = bake(r, {
    size: size(1024),
    metres: 0.7,
    relief: 0.0006,
    glsl: `
  float wide=fb(uv*5.,5.,5),fine=fb(uv*150.,150.,3),scuff=smoothstep(.60,.76,fb(uv*22.,22.,5));
  height=.6+.12*fine-.1*scuff;colour=mix(vec3(.022,.021,.020),vec3(.052,.046,.039),smoothstep(.35,.7,wide)*.8+.2*fine);colour=mix(colour,vec3(.095,.083,.068),scuff*.35);rough=.72+.16*fine+.08*wide;`
  })
  const rock = bake(r, {
    size: size(1024),
    metres: 1.4,
    relief: 0.02,
    glsl: `
  float wide=fb(uv*4.,4.,6),mid=fb(uv*15.,15.,5),chip=lfb(uv*26.+3.,26.,5),fine=fb(uv*150.,150.,3);vec3 g=cells(uv*190.,190.),p=cells(uv*38.+5.,38.);
  vec2 q=uv+.05*wob(uv,7.,4);vec2 f=seams(q*5.,5.,.42);float crack=smoothstep(.022,.0,f.x-.012*(mid-.5));
  float pit=smoothstep(.40,.12,p.x+.3*(fine-.5))*step(.72,p.z),facet=lfb(uv*9.+7.,9.,2);
  height=.30+.24*facet+.22*chip+.10*fine+.05*g.z-.30*crack-.16*pit;
  colour=mix(vec3(.235,.165,.118),vec3(.40,.305,.225),smoothstep(.32,.68,mid*.5+wide*.5));colour=mix(colour,vec3(.30,.275,.25),smoothstep(.5,.7,fb(uv*7.+31.,7.,4))*.5);
  colour*=.80+.42*fine;colour=mix(colour,vec3(.52,.46,.38),step(.86,g.z)*smoothstep(.4,.2,g.x)*.5);colour=mix(colour,vec3(.07,.055,.05),step(g.z,.13)*smoothstep(.4,.2,g.x)*.6);
  colour=mix(colour,vec3(.095,.062,.046)*(.8+.5*fine),smoothstep(.50,.66,wide*.6+chip*.4)*.62);
  colour*=1.-.75*crack;colour*=1.-.45*pit;colour*=.72+.55*smoothstep(.25,.75,height);rough=.80+.12*fine;`
  })
  const bark = bake(r, {
    size: size(1024),
    metres: 1.0,
    relief: 0.022,
    glsl: `
  vec2 w=wob(uv,9.,5);float wide=fb(uv*4.,4.,5),fine=fb(vec2(uv.x*150.,uv.y*30.),150.,4);
  vec3 c=cells(uv*vec2(26.,8.)+vec2(2.2*w.x,1.4*w.y),4096.);float cord=lfb(vec2(uv.x*40.+3.*w.y,uv.y*7.),40.,5),flake=lfb(uv*vec2(60.,36.),4096.,4);
  float gap=smoothstep(.20,.0,c.y+.34*(cord-.42)+.12*(fine-.5));height=clamp(.36+.12*c.z+.34*(cord-.3)+.18*flake+.10*fine-.34*gap,0.,1.);
  colour=mix(vec3(.140,.100,.072),vec3(.33,.265,.200),smoothstep(.30,.70,cord*.6+flake*.4))*(.60+.70*fine)*(.80+.35*wide);colour*=1.-.55*gap;rough=.92;`
  })
  const dressed = (tex, m, o = {}) => dress(m, tex, { dust: 0.5, ...o })
  const p = (tex, color, extra = {}, scale = 1) =>
    dress(std(color, 1, extra.metal || 0, extra.both ? { side: T.DoubleSide } : {}), tex, {
      scale,
      dust: extra.dust ?? 0.5,
      turn: extra.turn,
      grit: extra.grit ?? 0,
      crack: extra.crack
    })
  const pane = (film, tint = 0xffffff, shine = 1.25) =>
    patch(
      std(tint, 0.045, 0, {
        transparent: true,
        side: T.DoubleSide,
        depthWrite: false,
        envMapIntensity: 1.25
      }),
      'pane',
      s => {
        s.uniforms.film = { value: film }
        s.uniforms.shine = { value: shine }
        s.fragmentShader =
          'uniform float film,shine;\n'
          + s.fragmentShader.replace(
            '#include <opaque_fragment>',
            `
   float face=abs(dot(normalize(vViewPosition),normal)),fres=.045+.955*pow(1.-face,5.);
   diffuseColor.a=clamp(film+fres,0.,1.);outgoingLight=(reflectedLight.indirectSpecular*shine+reflectedLight.directSpecular*.12+totalDiffuse*film)/max(diffuseColor.a,.02);
   #include <opaque_fragment>`
          )
      }
    )
  const glassPane = pane(0.055, 0x9fb0aa)
  glassPane.userData.noShadow = true
  const coat = (c, o = {}) => p(enamel, c, { both: true, ...o })
  const gloss = (c, o = {}) =>
    dress(
      new T.MeshPhysicalMaterial({
        color: c,
        roughness: 1,
        metalness: 0,
        side: T.DoubleSide,
        clearcoat: 0.75,
        clearcoatRoughness: 0.16
      }),
      lacquer,
      { dust: o.dust ?? 0.5, mud: o.mud ?? 0 }
    )
  const fitted = (c, o = {}) => p(baked, c, { both: true, dust: 0.03, ...o })
  const out = {
    fitted,
    cabinet: fitted(0xe4e0d4),
    rim: p(brushed, 0xf2f3f4, { metal: 0.96, both: true, dust: 0.22 }, 1.6),
    wheelPaint: p(lacquer, 0xb9bbbb, { metal: 0.55, both: true, dust: 0.35 }),
    coat,
    pane,
    gloss,
    mill: p(mill, 0xffffff, { metal: 1, both: true, dust: 0.16 }),
    bright: dress(std(0xffffff, 0.78, 1, { side: T.DoubleSide }), mill, { dust: 0.22, mud: 0.16 }),
    textures: { paint, enamel, rock },
    bark: p(bark, 0xffffff, { both: true, dust: 0.2, grit: 0.6 }),
    cream: p(paint, 0xffffff),
    red: p(paint, 0xa23a26),
    teal: p(paint, 0x5b8a86),
    trim: p(paint, 0xa9a294, {}, 0.7),
    column: p(paint, 0xf4eee2, {}, 0.75),
    columnRed: p(paint, 0xa23a26, {}, 0.75),
    fascia: p(fascia, 0xffffff, { dust: 0.2 }),
    boards: p(boards, 0xffffff, { dust: 0 }),
    beam: p(paint, 0xd8d2c4, { dust: 0.1 }, 1.1),
    shell: coat(0xe9e4d6),
    shellRed: coat(0xb0301c),
    shellTeal: coat(0x3f8079),
    shellBlack: coat(0x1b1c1e, { dust: 0.25 }),
    fixture: coat(0xd9d7cc, { dust: 0.05 }),
    brushed: p(brushed, 0xffffff, { metal: 0.92, both: true, dust: 0.35 }),
    zinc: p(zinc, 0xffffff, { metal: 0.7, both: true, dust: 0.4 }),
    stucco: p(stucco, 0xffffff, { grit: 0.55, crack: { ...fault, deep: 0.016 } }),
    roof: p(stucco, 0x8b8378, { grit: 0.55 }),
    rust: p(rust, 0xffffff, { both: true, grit: 1 }),
    steel: p(rust, 0x9a9a9c, { metal: 0.35, both: true, grit: 0.8 }),
    vinyl2: p(vinyl, 0xffffff, { dust: 0 }),
    film: std(0x121314, 0.34, 0, {
      side: T.DoubleSide,
      normalMap: film.maps.normalMap,
      normalScale: new T.Vector2(2.3, 2.3),
      envMapIntensity: 1.7
    }),
    wood: p(wood, 0xffffff),
    oak: p(oak, 0xffffff, { dust: 0.05 }),
    laminate: p(laminate, 0xffffff, { dust: 0 }),
    hide: p(leather, 0x7a4a30, { both: true, dust: 0.15 }),
    hideDark: p(leather, 0x2a2523, { both: true, dust: 0.1 }),
    pole: p(wood, 0xc8b8a4, { dust: 0.35 }, 1.6),
    plank: null,
    stone: std(0x6b4a34, 0.22),
    kerb: p(paint, 0x9a3425, { dust: 0.35 }, 1.6),
    chrome: std(0xc4c5c6, 0.17, 1, { side: T.DoubleSide }),
    dull: std(0x8f9092, 0.36, 1, { side: T.DoubleSide }),
    alloy: std(0x85888a, 0.42, 0.9, { side: T.DoubleSide }),
    black: std(0x0c0c0d, 0.55, 0, { side: T.DoubleSide }),
    rubber: p(rubber, 0xffffff, { both: true, dust: 0.3 }),
    dark: std(0x1b1c1e, 0.72, 0, { side: T.DoubleSide }),
    extRed: Object.assign(
      new T.MeshPhysicalMaterial({
        color: 0xa5140c,
        roughness: 0.38,
        clearcoat: 1,
        clearcoatRoughness: 0.07
      }),
      {}
    ),
    wash: std(0x1d2a30, 0.04),
    sponge: std(0xb89a3e, 0.95),
    towel: std(0x8fb0bd, 0.95, 0, { side: T.DoubleSide }),
    towelBox: fitted(0xe6e2d6),
    lampBody: p(zinc, 0xdfe2e4, { metal: 0.55, both: true, dust: 0.1 }),
    lampInner: std(0xf2ece0, 0.42, 0, { side: T.DoubleSide, emissive: 0xffc98a, emissiveIntensity: 0.9 }),
    lampEye: std(0x2a1410, 0.2),
    lampLens: pane(0.16, 0xffe2b8, 1.6),
    jar: pane(0.03, 0xe8f0ec),
    news: std(0x6b655a, 0.95),
    regPaint: fitted(0x7d8f84),
    brushedUp: p(brushed, 0xffffff, { metal: 0.92, both: true, dust: 0.02, turn: true }),
    glass: glassPane,
    coolGlass: pane(0.022, 0xd6ecee, 0.55),
    tubeCool: basic(0xffffff),
    wall: p(plaster, 0xffffff, { dust: 0.05, grit: 0.12, crack: { ...fault, wide: 0.8, deep: 0.009 } }),
    dialGlass: pane(0.018),
    lens: std(0xdcd9cf, 0.1, 0.15),
    amber: std(0x9a4406, 0.18, 0.1),
    tail: std(0x6e0c08, 0.18, 0.1),
    carGlass: Object.assign(pane(0.1, 0x59645f), {}),
    lampGlass: pane(0.05),
    mirror: std(0xdfe3e6, 0.03, 1),
    reflector: std(0xd9dadb, 0.12, 1, { side: T.DoubleSide }),
    goldBadge: std(0xb98a2c, 0.25, 0.9),
    polished: std(0xc9cbcc, 0.14, 1, { side: T.DoubleSide }),
    tank: std(0xb9bcbd, 0.27, 0.96, { side: T.DoubleSide }),
    brass: std(0xa5803a, 0.32, 0.9),
    marker: basic(0xff8a2a),
    under: std(0x15130f, 0.88, 0, { side: T.DoubleSide }),
    seat: std(0x6b4a33, 0.55, 0, { side: T.DoubleSide }),
    rope: std(0x8d7447, 0.95),
    straw: std(0x9a7d3e, 0.95, 0, { side: T.DoubleSide }),
    tube: basic(0xffffff),
    gripRed: std(0x7a1b12, 0.62, 0, { side: T.DoubleSide }),
    gripBlack: std(0x17181a, 0.62, 0, { side: T.DoubleSide }),
    white: std(0xb9b5aa, 0.7),
    vinyl: p(leather, 0x6b3a28, { both: true, dust: 0.1 }),
    dashpad: p(leather, 0x1d1a18, { both: true, dust: 0.25 }),
    cloth: std(0x4a4238, 0.95),
    paper: std(0xcfc8b6, 0.9)
  }
  out.plank = p(wood, 0xd8cbb8, { turn: true, dust: 0.25 })
  return out
}
