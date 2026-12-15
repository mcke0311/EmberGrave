import * as THREE from './vendor/three/three.module.min.js';
import {Sculpt,TAU,arc,mix,ease,bell,ink,gilt,enamel,sculptMaterial} from './character_sculpt3d.mjs';
import {tailorMap,swatch} from './character_finish3d.mjs?v=heraldry-1';
import {clasp} from './character_mantle3d.mjs?v=heraldry-1';
import {makeHood} from './character_portrait3d.mjs';
import {createHands,createBoot,createWaist} from './character_tailoring3d.mjs';

export const ARMOR_THEMES={
  vanguard:{name:'Legion plate',description:'Forged steel, layered defenses and heraldic shields.',cloth:'#263b52',leather:'#3a2b24',trim:'#947a4e'},
  emberwitch:{name:'Ember vestments',description:'Flame crowns, flared shoulders and long robes in ember red and gold.',cloth:'#58262d',leather:'#36232a',trim:'#b2834c',magic:'#d86b2b'},
  gravebinder:{name:'Ossuary raiment',description:'Bone crowns, skull pauldrons and ivory defenses over burial shrouds.',cloth:'#2c2935',leather:'#2a242b',trim:'#8c8371',magic:'#6c987a'},
  wildkeeper:{name:'Wildwood hides',description:'Branching antlers, broad fur mantles, bark armor and fang totems.',cloth:'#41432b',leather:'#59402b',trim:'#998052',magic:'#899054'},
  veilranger:{name:'Veil leathers',description:'Crested cowls, swept leather shoulders, layered guards and split tails.',cloth:'#29373d',leather:'#283035',trim:'#707c7e',magic:'#6994a0'}
};
export const ARMOR_LEVELS={
  vanguard:['Field plate','Reinforced plate','Veteran plate','Mythic plate'],
  emberwitch:['Ash-wanderer wraps','Flameweaver vestments','Infernal regalia','Phoenix regalia'],
  gravebinder:['Burial shroud','Bone acolyte','Ossuary guard','Death sovereign'],
  wildkeeper:['Trail hides','Fang hunter','Bark warden','Elder of the wild'],
  veilranger:['Fen leathers','Pathfinder','Nightstalker','Veilmaster']
};
const LEVEL_COLORS={
  emberwitch:[['#493a36','#684638','#897054'],['#702d32','#ae4b2d','#c39553'],['#6e2535','#241f31','#db9c4f'],['#241e2d','#a93827','#edc366']],
  gravebinder:[['#393237','#575046','#988b70'],['#39273f','#68635a','#b3a68a'],['#24202e','#929083','#c5baa0'],['#17202a','#b7b4a0','#ded2b5']],
  wildkeeper:[['#48412d','#5b4430','#887249'],['#57402c','#8a754f','#b09861'],['#34452e','#728052','#b7ae78'],['#263f35','#b3ad86','#d4c799']],
  veilranger:[['#3a3730','#574b3b','#7e7662'],['#30443e','#647361','#98a487'],['#242b43','#736582','#aaa7bc'],['#172c38','#829f9e','#c1d2cf']]
};
export function armorRank(item){const rank=['light','mail','plate','mythic'].indexOf(item?.family);return rank<0?Math.min(3,Math.floor((item?.tier||0)/4)):rank;}
export function armorPalette(item,classId){
  const theme=ARMOR_THEMES[classId],rank=armorRank(item),colors=LEVEL_COLORS[classId]?.[rank],cloth=new THREE.Color(colors?.[0]||theme.cloth);
  if(item?.namedId)cloth.lerp(new THREE.Color(item.material.cloth),.16);
  return {...item?.material,cloth:'#'+cloth.getHexString(),leather:theme.leather,trim:item?.namedId?item.material.trim:colors?.[2]||theme.trim,glow:item?.material.glow||theme.magic,contrast:colors?.[1]||theme.cloth};
}
const group=name=>{const g=new THREE.Group();g.name=name;return g;};
const pair=[-1,1];
const mirror=(s,rows)=>rows.map(([x,...rest])=>[x*s,...rest]);
const xyz=point=>point.slice(0,3);
const glazes={vanguard:'#7cc8ed',emberwitch:'#ff6021',gravebinder:'#56e8b8',wildkeeper:'#a7dd8a',veilranger:'#5ed6ee'};

export function livery(item,id){
  const rank=armorRank(item),p=armorPalette(item,id),steel=id==='vanguard',grim=id==='gravebinder';
  const raised=steel?['#be976b','#c5bb9d','#e5bb71','#ffd77f'][rank]:p.trim;
  const tint=new THREE.Color(raised).lerp(new THREE.Color(item.material.trim),item.namedId?.45:.12);
  const cloth=swatch(id,3,rank<1?'#ddd2ca':'#fff8ed');
  const shade=rank===3?'#fff9d9':rank===2?'#fff4e6':rank===1?'#e9ddcf':'#b39780';
  const leather=swatch('vanguard',3,steel?'#f4ded1':id==='wildkeeper'?'#fff9f1':'#b9b4bc',.02,.70);
  const plate=swatch(id,2,shade,steel?.49:grim?.07:.25,steel?.39:.50);
  const trim=gilt(tint),gem=enamel(glazes[id],rank===3?.93:.45);
  const metal=ink(steel?new THREE.Color(item.material.metal).lerp(new THREE.Color('#92a5bd'),.29):p.contrast,.58,.43);
  const ivory=ink(['#b69368','#ccb188','#ddc399','#f0d9af'][rank],.08,.55);
  const bone={...ivory,paint:grim?.47:.29,uv:swatch('gravebinder',2).uv};
  const edge=ink(steel?'#d7e3e6':grim?'#fff1d6':raised,.52,.31),dark=ink('#150f16');
  return {id,rank,trim,cloth,plate,leather,bone,edge,gem,dark,metal,lining:ink(p.cloth),steel};
}
function fitted(m,name,parent,id){
  const material=sculptMaterial(tailorMap());
  material.userData.tailored=id;
  return m.mesh(name,parent,material);
}

// A small reliquary, with an inset fossa under each brow, cheek arches,
// a wedge nose and a narrow, articulated jaw. The same proportions repeat in
// the gravebinder's crown, spaulders and pewter pendants at different sizes.
function relic(m,k,[x,y,z],size){
  const {bone,dark,gem,rank}=k;
  const p=(a,b,c)=>[x+a*size,y+b*size,z+c*size];
  const q=(a,b,c)=>[a*size,b*size,c*size];
  m.loft(bone,[[-.80,.34,.37,.03],[-.62,.48,.44,.05],[-.48,.52,.53,.06],
    [-.32,.78,.6,0],[-.14,.73,.52,.03],[.12,.79,.56,0],[.31,.83,.66,0],
    [.59,.78,.58,-.02],[.82,.59,.49,-.02],[.97,.29,.26,-.02],[1,.003,.003,0]]
    .map(([h,w,d,c])=>[y+h*size,w*size,d*size,z+c*size,x,h<-.37?.57:.96]),18,(p,a,v)=>{
      // Recess the orbits below a heavy, unbroken supraorbital ridge.
      const orbit=bell(Math.abs(a),.5,.39)*bell(v,.45,.135);
      const zygoma=bell(Math.abs(a),.87,.33)*bell(v,.32,.095);
      p[2]+=size*(.14*zygoma-.105*orbit);
      p[5]*=1-.55*orbit+.1*zygoma;
      return p;
    });
  for(const s of pair){
    m.oval(dark,p(s*.353,.016,.524),q(.285,.229,.125),10,5,s*.31);
    if(rank>1)m.oval(gem,p(s*.356,.017,.646),q(.096,.039,.016),7,4,s*.32);
    m.sweep(bone,[[.02,.11,.65,.06],[.3,.28,.63,.10],[.55,.33,.51,.082],[.76,.26,.19,.04]]
      .map(([a,b,c,r])=>[...p(a*s,b,c),r*size]),6);
    m.sweep(dark,[[0,-.042,.6,.017],[s*.057,-.25,.63,.082],[s*.102,-.36,.62,.046]]
      .map(([a,b,c,r])=>[...p(a,b,c),r*size]),6);
  }
  for(let i=-2;i<=2;i++)m.oval(bone,p(.155*i,-.62,.55-.022*i*i),q(.074,.18-.025*Math.abs(i),.073),6,4);
}

function bascinet(m,k){
  const {rank,plate,trim,edge,metal,dark,leather}=k,closed=rank>1;
  const steel=rank?{...metal,paint:.58,uv:plate.uv}:leather;
  // Skull, back and temples are one surface with a scalloped eye opening.
  const crown=(u,v)=>{
    const a=(u-.5)*TAU,c=Math.cos(a),f=Math.max(0,c),sin=Math.sin(a);
    const edge=-.123+.205*ease((c-.49)/.34)-.023*f**12+.015*Math.cos(2*a);
    const y=mix(edge,.237,Math.sin(v*1.569));
    const r=Math.sqrt(Math.max(.000001,1-(Math.max(0,y-.089)/.148)**2));
    const ridge=.008*bell(Math.abs(sin),0,.115)*ease((y-.047)/.06);
    const dome=.148+.013*bell(y,-.115,.038)+ridge;
    return [sin*r*dome,y,c*r*(dome+.011)+.009*f**4-.014,.5+.48*sin,v,.53+.6*Math.sin(v*1.74)];
  };
  m.patch(48,14,steel,crown,true);
  m.cord(trim,arc(48,t=>xyz(crown(t,0))),.0055,6);
  for(const h of [.096,.118]){
    m.cord(h>.1?edge:trim,arc(36,t=>{
      const a=t*TAU;
      return [.148*Math.sin(a),h-.015*Math.cos(2*a),.166*Math.cos(a)-.012];
    }),h>.1?.0037:.009,6);
  }
  m.sweep(trim,[[0,.071,.166,.013],[0,.145,.144,.012],[0,.202,.103,.012],
    [0,.24,.027,.015],[0,.243,-.048,.014],[0,.214,-.109,.011],[0,.15,-.16,.008],[0,.05,-.169,.005]],7);
  for(const s of pair){
    m.oval(trim,[s*.146,.063,.017],[.014,.026,.026],10,6);
    m.oval(dark,[s*.158,.063,.017],[.007,.014,.014],8,4);
    if(rank)for(let i=0;i<4;i++)m.oval(trim,[s*(.036+.027*i),.112+.007*i,.151-.009*i*i-.005*i],[.006,.006,.007],6,4);
  }
  if(!closed){
    for(const s of pair){
      const skirt=[[.14,.062,.01,.013,.026],[.13,.02,.058,.016,.036],[.116,-.064,.065,.014,.041],[.091,-.102,.082,.009,.022],[.072,-.115,.092,.001,.006]];
      m.sweep(steel,mirror(s,skirt),8);
      m.cord(trim,mirror(s,[[.123,.065,.07],[.111,.016,.094],[.096,-.054,.102],[.067,-.114,.1]]),.004);
    }
    if(rank)m.sweep(trim,[[0,.1,.155,.02,.01],[0,.039,.161,.009,.007],[0,-.013,.156,.014,.006],[0,-.025,.152,.003,.004]],6);
    return;
  }
  // A curved bevor has a raised keel and flares below the jaw. Leave an
  // actual sight opening above it so the eyes follow the turn of the head.
  const visor=(u,v)=>{
    const a=(u-.5)*3.34,c=Math.max(0,Math.cos(a)),ridge=c**12;
    const y=mix(-.123+.047*(1-c*c),.069-.041*c**4,v);
    const depth=.142+.016*v+.022*ridge+.009*Math.sin(v*Math.PI);
    return [Math.sin(a)*(.139+.017*v),y,depth*c+.008,.5+.45*Math.sin(a),v,.6+.49*v];
  };
  m.patch(36,8,{...metal,paint:.63,uv:plate.uv},visor);
  for(const v of [0,1])m.cord(v?edge:trim,arc(36,u=>xyz(visor(u,v))),.005,6);
  m.cord(trim,arc(8,t=>xyz(visor(.5,t))),.006,6);
  for(const s of pair)for(let j=0;j<5;j++){
    const u=.5+s*(.046+j*.043);
    m.sweep(dark,arc(4,t=>{
      const [x,y,z]=visor(u+s*t*.012,.24+.35*t);
      return [x+s*.003,y,z+.002,.002+.003*Math.sin(t*Math.PI)];
    }),6);
  }
  m.sweep(trim,[[0,.183,.119,.001],[0,.112,.16,.023,.011],[0,.057,.176,.012,.01],
    [0,.015,.19,.012,.009],[0,-.016,.19,.001]],6);
  if(rank===3){
    // Bent horsehair vanes taper above the nape, clear of the back plate.
    const scarlet=swatch('emberwitch',3,'#ffdbb4'),wine=ink('#551626');
    for(let i=0;i<13;i++){
      const t=i/12;
      m.sweep(i%3?scarlet:wine,arc(8,u=>{
        const r=.115*u,a=.32+t*1.83;
        return [(.018+.019*u)*Math.sin(5*i),.132+(.119+r)*Math.sin(a)+.038*u,
          .014+(.104+r)*Math.cos(a)-u*u*.132,.017+.015*Math.sin(u*Math.PI)-.016*u**4,.022-.015*u**3,.68+.42*u];
      }),6);
    }
    for(const s of pair)for(let i=0;i<3;i++){
      const x=.143+.008*i;
      m.sweep(trim,mirror(s,[[.143,.05,.017,.012],[x+.008,.088,.002-.024*i,.024,.011],
        [x+.026,.158+.014*i,-.042-.026*i,.012,.006],[x+.052,.212+.019*i,-.087-.037*i,.0004]]),6);
    }
  }
}

function phoenixCrown(m,k){
  const {rank,trim,gem,plate}=k;
  // A swept, open diadem sits in front of the hairline and over both ears.
  const rim=(a,v)=>{
    const c=Math.cos(a),depth=.138+.022*v+.008*c;
    return [Math.sin(a)*depth,.077+.041*v+.035*Math.abs(Math.sin(2*a))+.018*(1-c),depth*c];
  };
  m.patch(36,3,plate,(u,v)=>[...rim(u*TAU,v),u,v,.67+.38*v],true);
  for(const v of [0,1])m.cord(trim,arc(36,t=>rim(t*TAU,v)),.005);
  for(const s of pair){
    for(let j=0;j<rank+2;j++){
      const t=j/(rank+2),h=.069+rank*.025+.04*Math.cos(7*t);
      const base=.1+t*1.51;
      const blade=(u,v)=>{
        const a=base+(u-.5)*.48*(1-v**1.7)+v*.19+.098*Math.sin(TAU*v);
        const r=.143+.019*Math.sin(Math.PI*v)+(.052+.011*rank)*v*t;
        return [s*r*Math.sin(a),.098+v*h+.057*t,.006+Math.cos(a)*r-.065*v*v+.011*Math.sin(Math.PI*u)];
      };
      m.patch(6,8,j%2?plate:k.lining,(u,v)=>[...blade(u,v),u,v,.69+.48*v]);
      for(const u of [0,1])m.cord(trim,arc(8,t=>blade(u,t)),.004);
      m.sweep(j%2?gem:trim,arc(6,t=>[...blade(.5,.21+.60*t),.0005+.006*Math.sin(Math.PI*t)]),5);
    }
    for(const y of [.038,-.006,-.036])m.oval(y<0?gem:trim,[s*.126,y,.046],[.009,y<0?.016:.029,.012],8,4);
  }
  clasp(m,[0,.112,.162],.025+.002*rank,trim,gem,6,1.52);
}

function stagCrown(m,k){
  const {bone,rank,leather,trim,gem}=k;
  const brow=(a,t)=>[Math.sin(a)*(.15+.006*t),.08+.057*t+.019*Math.sin(a)**2,Math.cos(a)*(.146+.011*t)-.003];
  m.patch(32,5,leather,(u,v)=>[...brow(u*TAU,v),u,v,.6+.46*v],true);
  for(const t of [0,1])m.cord(trim,arc(32,u=>brow(u*TAU,t)),.005);
  for(const s of pair){
    const wide=.86+rank*.083,h=.69+.113*rank;
    // Sweep each beam first, then grow the tines out of measured beam rows.
    const beam=[[.105,.118,-.016,.039],[.141,.165,-.036,.036],[.195,.22,-.09,.031],
      [.27,.257,-.102,.028],[.328,.31,-.092,.024],[.341,.376,-.071,.017],
      [.313,.428,-.019,.01],[.281,.46,.029,.001]];
    const root=([x,y,z,r])=>[s*x*wide,.133+(y-.133)*h,z,r,r*.9,.47+.63*ease((y-.12)/.19)];
    m.sweep(bone,beam.map(root),10);
    const tines=[
      [2,[.202,.275,-.025,.02],[.177,.316,.033,.011],[.124,.329,.076,.0003]],
      [4,[.295,.352,-.062,.016],[.275,.39,-.014,.008],[.276,.409,.027,.0003]],
      [3,[.325,.292,-.14,.017],[.368,.341,-.151,.008],[.376,.39,-.148,.0003]],
      [5,[.369,.412,-.092,.012],[.382,.461,-.106,.008],[.37,.496,-.09,.0003]],
      [1,[.155,.228,.009,.019],[.139,.265,.059,.012],[.109,.282,.094,.0003]]
    ];
    for(const [index,...rows] of tines.slice(0,rank+2))m.sweep(bone,[beam[index],...rows].map(root),7);
    for(let j=0;j<3;j++){
      const [x,y,z]=root([.123+.014*j,.14+.016*j,-.028-.007*j,.01]);
      m.oval(trim,[x,y,z],[.043,.009,.041],10,4,-s*.68);
    }
    for(let j=0;j<2+rank;j++){
      const t=j/(rank+1),a=.86+t*.69;
      m.sweep(j%2?trim:k.plate,mirror(s,[[.12*Math.sin(a),.112,.144*Math.cos(a),.012],
        [.13*Math.sin(a),.14,.142*Math.cos(a),.016],[.139*Math.sin(a),.184+.025*t,.136*Math.cos(a),.01],
        [.152*Math.sin(a),.183+.066*t,.15*Math.cos(a),.001]]),6);
    }
    if(rank>1){
      const points=mirror(s,[[.128,.111,.055],[.138,.071,.062],[.134,.024,.060],[.135,-.028,.048]]);
      m.cord(trim,points,.004);
      m.oval(gem,points[3],[.011,.019,.009],8,5);
    }
  }
  clasp(m,[0,.11,.156],.031,trim,gem,6,1.21);
}

function hoodOrnament(m,k){
  const {id,rank,bone,trim,gem,plate,edge}=k,grave=id==='gravebinder';
  for(const s of pair){
    const arch=mirror(s,[[0,.112,.204],[.066,.141,.151],[.123,.124,.106],
      [.149,.074,.066],[.158,.014,.041],[.155,-.054,.035],[.144,-.108,.026]]);
    m.cord(grave&&rank?bone:trim,arch,grave?.007:.005,6);
    if(grave){
      for(let j=0;j<rank;j++){
        const x=.075+j*.035,top=.257+.045*rank-.044*j,z=.106-.068*j;
        const root=[x+.038,.202-.008*j,z-.035,.021];
        m.sweep(bone,mirror(s,[[x,.107,z,.026,.026,.4],[x+.024,.156,z-.015,.026,.026,.58],
          root,[x+.062,top-.078,z-.077,.017],[x+.053,top-.038,z-.11,.010],
          [x+.019,top,z-.126,.0004]]),10);
        m.sweep(trim,mirror(s,[[root[0]-.005,root[1]-.012,root[2]+.006,.024],
          [...root.slice(0,3),.031],[root[0]+.003,root[1]+.009,root[2]-.005,.024]]),12);
        m.oval(gem,[s*root[0],root[1]+.004,root[2]+.026],[.005,.008,.006],8,4);
      }
      if(rank>=2)m.sweep(bone,mirror(s,[[.123,.114,.107,.022],[.143,.075,.098,.014],[.139,.022,.087,.018],
        [.132,-.051,.083,.011],[.107,-.113,.096,.0003]]),8);
    }else{
      for(let i=0;i<rank+1;i++){
        const y=.055+.031*i,z=.095-.033*i;
        const vane=mirror(s,[[.12,y-.027,z,.004],[.16,y,z-.018,.024,.009],[.177,y+.036,z-.067,.021,.009],
          [.19,y+.07,z-.13,.011,.004],[.192,y+.088,z-.181,.0003]]);
        m.sweep(plate,vane,7,[0,1,0]);
        m.cord(edge,vane.map(([x,y,z])=>[x+.009*s,y,z]),.0025,5);
      }
    }
  }
  if(grave){
    if(rank)relic(m,k,[0,.159,.179],.036+.006*rank);
    if(rank===3)for(const s of pair)m.sweep(trim,mirror(s,[[0,.19,.156,.018],[.03,.243,.099,.015],
      [.041,.302,.071,.01],[.032,.35,.043,.0002]]),6);
  }else{
    m.sweep(trim,[[0,.103,.209,.001],[0,.134,.185,.018,.008],[0,.18,.143,.012],[0,.217,.071,.001]],6);
    if(rank)clasp(m,[0,.137,.192],.016,trim,gem,4,1.6);
  }
}

function headdress(root,k){
  const {id,rank}=k,m=new Sculpt();
  if(id==='vanguard')bascinet(m,k);
  else if(id==='emberwitch')phoenixCrown(m,k);
  else if(id==='wildkeeper')stagCrown(m,k);
  else{
    makeHood(root,id,rank);
    hoodOrnament(m,k);
  }
  root.userData.openHelmet=id==='emberwitch'||id==='wildkeeper';
  fitted(m,ARMOR_LEVELS[id][rank]+' / head',root,id);
}

// The crown of the pauldron floats with the shoulder hinge. Its successive
// lames overlap farther on the outside of the arm, leaving the armpit clear.
function pauldron(root,k,s){
  const {id,rank,plate,trim,metal,bone,edge,gem,leather,steel}=k;
  const wild=id==='wildkeeper',grim=id==='gravebinder',fire=id==='emberwitch',ranger=id==='veilranger';
  const m=new Sculpt(),span=(wild?.144:steel?.132:ranger?.105:.116)+rank*.012;
  const layers=steel?2+Number(rank>1):rank?2:1;
  const top=steel?.098+rank*.012:wild?.103:.095;
  for(let j=0;j<layers;j++){
    const shape=(u,v)=>{
      const a=(u-.5)*TAU,out=(1+s*Math.sin(a))/2,c=Math.cos(a);
      const r=span*(1-j*.089)*Math.sqrt(1-.99999*v**2);
      const tip=(steel?.036:fire?.084:.049)*out**3;
      const z=(ranger?.055:fire?.042:.013)*out;
      const y=mix(-.036-.044*out+tip-.012*Math.cos(6*a),top,v)-.053*j;
      return [r*Math.sin(a)+s*.021,y,c*r-z,.5+.47*Math.sin(a),v,.60+.49*v];
    };
    m.patch(24,8,j===0&&steel&&rank>1?{...metal,paint:.59,uv:plate.uv}:rank?plate:leather,shape,true);
    m.cord(trim,arc(24,t=>xyz(shape(t,0))),.006,6);
    if(!j&&rank>=2){
      m.cord(edge,arc(24,t=>xyz(shape(t,.082))),.0025,5);
      for(let i=0;i<10;i++)m.oval(trim,shape(i/10,.18),[.006,.007,.006],6,3);
    }
  }
  if(steel&&rank){
    // Fan-shaped fluting and a broad turned neck guard.
    for(let i=-2;i<=2;i++){
      const a=i*.52;
      m.sweep(trim,arc(7,t=>{
        const r=(span+.002)*Math.sin(t*1.39);
        return [s*(.021+r*Math.cos(a)),top*Math.cos(t*1.39)-.043*t,-.007+Math.sin(a)*r,.0005+.004*Math.sin(t*Math.PI)];
      }),5);
    }
    if(rank===3){
      for(let i=0;i<3;i++){
        const blade=mirror(s,[[.005,.06,.033-i*.06,.049,.021],[.054,.132,.043-i*.065,.041,.016],
          [.124,.17+i*.017,.02-i*.069,.028,.012],[.182,.197+i*.029,-.036-i*.057,.0003]]);
        m.sweep(i===1?plate:metal,blade,7,[0,1,0]);
        m.cord(trim,blade.map(([x,y,z,w])=>[x,y+w*.93,z]),.004,5);
      }
    }
    clasp(m,[s*.04,.029,span-.031],.044,trim,gem,8);
  }else if(wild){
    for(let j=0;j<2;j++)for(let i=0;i<11;i++){
      const a=(i-5)*.296+.09*j,x=Math.cos(a),z=Math.sin(a),h=.115-.05*j+.014*Math.sin(i*8);
      const fur=swatch(id,3,i%3?rank===3?'#fffdee':'#f4dbbd':'#ad9076');
      m.sweep(fur,arc(5,t=>{
        const r=span*(.38+.73*t+.24*Math.sin(t*Math.PI))-.011*j;
        const w=.0005+.05*(1-t**3);
        return [s*(.016+x*r),h-t*(.145+.05*Math.cos(i*4)+.024*rank),z*r-.042*t,w,.42*w,.67+.45*t];
      }),6,[-s*z,0,x]);
    }
    for(let i=0;i<rank+1;i++){
      const a=.65+i*.42;
      m.sweep(bone,mirror(s,[[.09,.038,.133*Math.cos(a),.024],[.135,.108,.154*Math.cos(a),.023],
        [.186,.137,.166*Math.cos(a)-.011,.012],[.202,.182,.168*Math.cos(a)-.03,.0003]]),7);
    }
    clasp(m,[s*.026,.041,span+.001],.038,trim,gem,5);
  }else if(grim){
    if(rank)relic(m,k,[s*.05,.043,span-.023],.055+.013*rank);
    for(let j=0;j<rank+1;j++){
      const z=.103-j*.066;
      m.sweep(bone,mirror(s,[[.026,.007,z,.011],[.103,.032,z,.019],[.141,.077,z-.017,.016],
        [.167,.13+.016*j,z-.045,.012],[.162,.164+.025*j,z-.062,.0004]]),8);
    }
  }else if(ranger||fire){
    const n=3+rank;
    for(let i=0;i<n;i++){
      const t=i/(n-1),h=.024+.079*t,dz=.113-.185*t;
      const wing=(u,v)=>{
        const b=(u-.5)*.109*Math.sqrt(1-v**2),r=.036+(.094+.021*rank+.023*t)*v;
        const lift=(fire?.15:.073)*v**.79+.015*rank*v;
        return [s*(r-.18*b),h+lift-.026*v+b+.022*Math.sin(v*Math.PI),
          dz-(ranger?.177:.095)*v+.70*b+.017*Math.sin(u*Math.PI)];
      };
      m.patch(6,7,i%2?plate:k.cloth,(u,v)=>[...wing(u,v),u,v,.64+.57*v]);
      for(const u of [0,1])m.cord(trim,arc(7,v=>wing(u,v)),.0035,5);
      m.cord(rank===3&&fire?gem:edge,arc(6,v=>wing(.5,.07+.86*v)),.003,5);
    }
  }
  fitted(m,'Articulated shoulder',root,id);
}

export function createClassArmorDetails(item,id){
  const parts={},k=livery(item,id),{rank,plate,leather,trim,gem,edge,steel}=k;
  const part=bone=>{
    const o=group(ARMOR_LEVELS[id][rank]+' / '+bone);o.userData.armorTheme=id;
    return parts[bone]=o;
  };
  const chest=new Sculpt(),spine=new Sculpt();
  for(const s of pair){
    pauldron(part(s>0?'UpperArmL':'UpperArmR'),k,s);
    // Frame the painted device with two chased flanges. Keep the centre
    // uncovered so the class motif reads from the overhead camera.
    const flange=(u,v)=>{
      const a=.64+.78*u+.27*v;
      const r=(.214+.025*v)*(steel||id==='wildkeeper'?1.12:1.05);
      return [s*r*Math.sin(a),-.171+.242*v+.017*u-.034*Math.cos(3*u),
        (.177+.016*Math.sin(v*Math.PI))*Math.cos(a)+.014+.023*Math.sin(u*Math.PI),u,v,.58+.40*v];
    };
    chest.patch(9,8,rank?plate:leather,flange);
    for(const u of [0,1])chest.cord(trim,arc(8,v=>xyz(flange(u,v))),.004);
    if(rank>1)for(let j=1;j<=4;j++){
      const [x,y,z]=flange(.12,.18*j);chest.oval(edge,[x,y,z+.002],[.005,.006,.006],6,3);
    }
    if(rank===3||!rank){
      const line=mirror(s,[[.23,.054,.045],[.211,.011,.123],[.19,-.056,.145],[.158,-.113,.161],[.133,-.157,.149]]);
      chest.cord(rank?trim:leather,line,rank?.009:.018,7);
      if(rank)clasp(chest,line[2],.024,trim,gem,5);
    }
    if(rank>=1)for(let j=0;j<(steel?3:2);j++){
      const edgePoint=(u,v)=>{
        const a=.27+u*1.36;
        return [s*(.185+.008*j+.005*v)*Math.sin(a),-.098+.046*j+.076*v+.045*u,
          (.163+.014*v)*Math.cos(a)+.01*Math.sin(u*Math.PI),u,v,.60+.40*v];
      };
      spine.patch(12,3,plate,edgePoint);
      spine.cord(trim,arc(12,u=>xyz(edgePoint(u,0))),.0045);
    }
  }
  fitted(chest,'Cuirass borders',part('Chest'),id);
  if(spine.count)fitted(spine,'Overlapping fauld',part('Spine'),id);
  return parts;
}

// Both the bracer and the greave have a full inner sleeve and a curved guard.
// They blend onto the proximal joint in the original skeleton's bind pose.
function guard(root,k,side,boot){
  const {id,rank,plate,trim,leather,gem,bone,edge}=k;
  const ranger=id==='veilranger',wild=id==='wildkeeper',grim=id==='gravebinder',witch=id==='emberwitch';
  const s=side==='L'?1:-1,m=new Sculpt(),y0=boot?.019:-.006,y1=boot?.322:.187;
  const radius=v=>boot?.06+.034*v+.007*Math.sin(v*Math.PI):.052+.026*v+.005*Math.sin(v*Math.PI);
  const point=(a,v,offset=0)=>{
    const r=radius(v)+offset,c=Math.cos(a),f=Math.max(0,c);
    return [Math.sin(a)*r,mix(y0,y1,v)+v**4*f**4*(boot?.036:.022),
      c*r*.99-(boot?.022*v:0)+(boot?.018*(1-v)**3:0)];
  };
  m.patch(18,8,witch||grim?k.cloth:leather,(u,v)=>[...point((u-.5)*TAU,v),u,v,.53+.54*v],true);
  for(const t of [.07,.85,.96]){
    m.cord(t===.85?leather:trim,arc(18,u=>point(u*TAU,t,.002)),t===.85?.009:.004,5);
  }
  const layers=(boot?1:0)+rank+1;
  for(let j=0;j<layers;j++){
    const shape=(u,v)=>{
      const a=(u-.5)*(2.4+.23*rank);
      const low=.015+.87*j/layers,peak=(witch?.16:.086)*Math.sin(u*Math.PI);
      const t=mix(low+.10-peak,low+.975/layers+.052,v);
      return [...point(a,t,.005+.009*(1-v)+.012*Math.cos(a)**4),u,v,.84+.20*v];
    };
    m.patch(12,4,rank?plate:leather,shape);
    m.cord(trim,arc(12,u=>xyz(shape(u,0))),.0038,5);
    for(const u of [.09,.91])m.oval(edge,shape(u,.32),[.005,.006,.005],6,3);
  }
  if(wild){
    for(let i=0;i<14;i++){
      const a=i*TAU/14;
      m.sweep(k.cloth,[[1,.003,.023],[.94,.018,.024],[.86,.024,.017],[.79+.043*Math.sin(7*i),.03,.0003]]
        .map(([v,d,w])=>[...point(a,v,d),w,.6*w]),6,[Math.cos(a),0,-Math.sin(a)]);
    }
  }
  if(grim||wild){
    for(const sign of pair)m.sweep(bone,[[.62,.015],[.47,.011],[.24,.008],[.11,.0005]]
      .map(([v,r])=>[...point(sign*(.49-.14*v),v,.024),r]),7);
    if(grim&&rank>1)relic(m,k,point(0,.76,.022),boot?.044:.031);
  }else if(ranger){
    for(let i=0;i<4;i++)for(const q of pair){
      m.cord(trim,arc(6,t=>point(q*(.49-t),.135+.148*i+.112*t,.028)),.0032,5);
    }
  }else{
    if(rank)for(const q of pair){
      m.sweep(trim,arc(7,t=>[...point(q*(.038+.5*t),.23+.71*t,.021),.003+.004*t]),6);
    }
    if(rank>1)clasp(m,point(0,.76,.028),boot?.025:.020,trim,gem,witch?4:6,1.4);
  }
  if(boot&&rank>1){
    // Three lames curve over the toe instead of projecting past the welt.
    for(let j=0;j<3;j++){
      const instep=(u,v)=>{
        const x=u*2-1;
        return [.069*x-s*.005,-.022+.017*j-.027*x*x+.016*v,
          .164-.035*j-.027*v-.03*x*x,u,v,.78+.24*v];
      };
      m.patch(12,3,plate,instep);
      m.cord(trim,arc(12,t=>xyz(instep(t,0))),.003,5);
    }
  }
  const mesh=fitted(m,boot?'Articulated greave':'Articulated bracer',root,id);
  mesh.userData.cuff=true;
}

function shield(root,k,item){
  const {id,rank,plate,trim,gem,leather,steel,edge}=k,m=new Sculpt();
  const kite=steel&&item.baseId!=='buckler'&&(item.tier>=2||item.baseId==='kiteshield');
  const width=id==='veilranger'?.19:id==='wildkeeper'?.246:.222;
  const front=(u,v)=>{
    const a=TAU*u,c=Math.cos(a),sin=Math.sin(a);
    const y=kite?c*(c>0?.277:.356):width*c;
    const x=kite?.224*Math.sign(sin)*Math.abs(sin)**.49*(1+.47*Math.min(0,c)-.14*Math.max(-c,0)**2):width*sin;
    return [v*x,v*y,.024+.047*(1-v*v),.5+.48*v*sin,.5+.48*v*c,.75+.29*v];
  };
  m.patch(40,9,plate,front,true);
  const inside=(u,v)=>{const p=front(u,v);p[2]=-.016+.028*(1-v*v);return p;};
  m.patch(40,5,leather,inside,true);
  m.patch(40,3,k.metal,(u,v)=>{const p=front(u,1);p[2]=mix(-.016,.024,v);return p;},true);
  for(const r of [.84,.997])m.cord(trim,arc(40,t=>xyz(front(t,r))),r<.9?.004:.011,6);
  m.cord(edge,arc(40,t=>xyz(inside(t,1))),.005,6);
  for(let i=0;i<16;i++)m.oval(edge,front(i/16,.92),[.006,.006,.008],7,4);
  for(const s of pair)m.cord(leather,[[s*.064,.098,.007],[s*.064,.051,-.046],[s*.064,-.049,-.046],[s*.064,-.096,.007]],.013,7);
  if(id==='gravebinder')relic(m,k,[0,0,.072],.109);
  else{
    const arms=steel?8:id==='wildkeeper'?5:id==='emberwitch'?6:4;
    for(let j=0;j<arms;j++){
      const t=j/arms;
      m.sweep(trim,arc(7,u=>{
        const [x,y,z]=front(t+(steel?0:.06)*Math.sin(u*Math.PI),.15+u*.64);
        return [x,y,z+.002,.004+.017*(1-u),.008];
      }),7);
    }
    clasp(m,[0,0,.075],.057+rank*.006,trim,gem,arms);
  }
  fitted(m,'Embossed shield',root,id);
}

function trinket(root,k,item,side){
  const {id,rank,trim,gem}=k,m=new Sculpt(),s=side==='L'?1:-1;
  if(item.slot==='amulet'){
    const z=id==='gravebinder'||id==='wildkeeper'?.229:.201;
    for(const q of pair)m.cord(trim,mirror(q,[[.137,.112,.109],[.116,.056,.17],[.061,-.035,z],[0,-.091,z+.009]]),.004);
    if(id==='gravebinder')relic(m,k,[0,-.092,z+.009],.034);
    else clasp(m,[0,-.091,z+.009],.026+.002*rank,trim,gem,id==='emberwitch'?6:4,1.44);
  }else{
    m.cord(trim,arc(12,u=>[s*.011,-.065+.014*Math.cos(u*TAU),.015+.014*Math.sin(u*TAU)]),.0036,5);
    m.oval(gem,[s*.011,-.079,.013],[.007,.006,.008],8,4);
  }
  fitted(m,item.name,root,id);
}
export function createClassWearable(item,id,side='L'){
  const root=group(item.name),k=livery(item,id);
  root.userData.itemKey=item.key;root.userData.armorTheme=id;
  if(item.slot==='head')headdress(root,k);
  else if(item.slot==='gloves'){
    createHands(root,id,side,k);
    root.userData.articulated=true;
    guard(root,k,side,false);
  }else if(item.slot==='boots'){
    createBoot(root,id,side==='L'?1:-1,k);
    guard(root,k,side,true);
  }else if(item.slot==='belt')createWaist(root,id,k);
  else if(item.slot==='off')shield(root,k,item);
  else trinket(root,k,item,side);
  return root;
}
