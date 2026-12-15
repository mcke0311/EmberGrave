/* Class cuts in the shared humanoid bind pose. The chest, a piece of
   footwear, each hand and each loose panel retain separate ownership. */
import * as THREE from './vendor/three/three.module.min.js';
import {tailorMap,swatch,wardrobeMap} from './character_finish3d.mjs?v=heraldry-1';
import {Sculpt,TAU,arc,mix,ease,bell,unit,ink,dye,gilt,enamel,sculptMaterial} from './character_sculpt3d.mjs';
import {clasp} from './character_mantle3d.mjs?v=heraldry-1';

const cuts={
  vanguard:    {bust:1.04,waist:1.04,hip:1,limb:1.09,hem:.39,spread:.119,drop:.023,edge:'#d1a150',stone:'#71b8df',cloth:'#223752'},
  emberwitch:  {bust:.98,waist:.93,hip:1.02,limb:.96,hem:.69,spread:.163,drop:.13,edge:'#e19c45',stone:'#ff5529',cloth:'#6b1828'},
  gravebinder: {bust:.96,waist:.97,hip:.99,limb:.95,hem:.68,spread:.131,drop:.10,edge:'#c4b79e',stone:'#4ae4ad',cloth:'#382439'},
  wildkeeper:  {bust:1.08,waist:1.06,hip:1.08,limb:1.13,hem:.41,spread:.129,drop:.075,edge:'#b69558',stone:'#8ecd8b',cloth:'#374421'},
  veilranger:  {bust:.96,waist:.94,hip:.99,limb:.97,hem:.35,spread:.085,drop:.075,edge:'#adbbc0',stone:'#5fc8df',cloth:'#153945'}
};
const hide=(color='#f3e3d6')=>swatch('vanguard',3,color,0,.69);
const gold=id=>gilt(cuts[id].edge);
const circle=(x,z,y,w,d)=>arc(24,t=>[x+w*Math.sin(TAU*t),y,z+d*Math.cos(TAU*t)]);
const mirror=(s,rows)=>rows.map(([x,...p])=>[s*x,...p]);
function surface(m,id){
  const material=sculptMaterial(tailorMap());
  material.userData.tailored=id;
  return {geometry:m.geometry(),material};
}

export function doublet(id,rank){
  const cut=cuts[id],m=new Sculpt(),armored=rank>=2,starter=rank===-1,under=rank===-2;
  const steel=id==='vanguard',metal=gold(id),depth=under?.82:1+(armored?.035:0);
  const p=under?swatch(id,3,'#b8b4af'):swatch(id,0,starter?'#efe4da':'#ffffff',steel?.35:armored?.19:.08,.56);
  const belt=hide(),lining=ink(cut.cloth);
  const rows=[
    [.823,.09,.067,.002,0,.4],[.859,.176,.129,-.002,0,.56],[.936,.183,.14,0,0,.84],
    [.973,.174,.137,0,0,.93],[1.026,.168,.133,0,0,.88],[1.067,.165,.135,0,0,.83],
    [1.092,.167,.14,.001,0,.92],[1.125,.174,.141,0,0,.93],[1.166,.182,.145,0,0,1],
    [1.207,.191,.151,0,0,.89],[1.254,.212,.158,0,0,1],[1.30,.227,.162,0,0,1],
    [1.35,.237,.161,0,0,.99],[1.399,.236,.144,0,0,.97],[1.439,.222,.128,0,0,.84],
    [1.464,.176,.116,0,0,.74],[1.492,.102,.083,0,0,.64],[1.509,.071,.063,0,0,.49]
  ];
  m.loft(p,rows,40,([x,y,z,u,v,k],a)=>{
    const front=Math.max(0,Math.cos(a)),hip=mix(cut.hip,cut.waist,ease((y-.951)/.11));
    const width=mix(hip,cut.bust,ease((y-1.1)/.23));
    const seam=bell(y,1.22,.24)*Math.cos(a*10+.76*Math.sin(y*37));
    const fold=(under||!armored?.004:.002)*seam;
    const flare=bell(y,1.348,.071)*front**3*(steel?.005:.010);
    const angle=Math.sin(a)*.477;
    // Keep the emblem centred below the collar. Darken the concealed flank.
    return [(x*width+fold*Math.sin(a))*depth,y,(z+fold*Math.cos(a)+flare)*depth,
      .5+angle,unit(.058+(y-.982)*2.20),k*(.63+.37*front)];
  });
  if(!under){
    for(const s of [-1,1]){
      // These seams are part of the bendable bodice, not rigid lines across it.
      const welt=mirror(s,[[.117,.967,.106],[.114,1.066,.107],[.112,1.139,.12],
        [.13,1.232,.137],[.164,1.305,.132],[.18,1.393,.105],[.178,1.45,.084]]);
      m.cord(belt,welt,.009);
      m.cord(metal,welt.map(([x,y,z])=>[x,y,z+.007]),.0026,5);
      for(let j=1;j<=5;j++)m.oval(metal,welt[j],[.006,.006,.010],6,3);
    }
    if(starter||rank<2){
      const loop=arc(28,t=>[.174*cut.waist*Math.sin(t*TAU),1.048+.018*Math.sin(t*TAU),.148*Math.cos(t*TAU)]);
      m.cord(lining,loop,.019);
      for(const s of [-1,1])m.cord(metal,loop.map(([x,y,z])=>[x,y+s*.014,z+.004]),.003);
    }
  }
  return surface(m,id);
}

// An anatomical profile replaces straight tapered cylinders. The fitted seam
// is shared with independently equipped gloves or boots at the distal joint.
export function limbProfile(kind,t,angle,id){
  const cut=cuts[id],c=Math.cos(angle);
  let scale=cut.limb;
  if(kind==='UpperArm')scale*=1+.12*bell(t,.23,.26)+.06*bell(t,.62,.19)-.038*bell(t,.82,.09);
  else if(kind==='Forearm')scale*=1+.13*bell(t,.28,.26)-.025*bell(t,.78,.14);
  else if(kind==='Thigh')scale*=1+.124*bell(t,.25,.3)+.105*bell(t,.92,.085)*Math.max(c,0);
  else scale*=1+.20*bell(t,.28,.23)*(1-c*.27)-.06*bell(t,.79,.135);
  return mix(scale,1,ease((t-.73)/.27));
}

export function undressedLimb(id,start,a,b){
  const kind=start.slice(0,-1),arm=kind==='UpperArm'||kind==='Forearm',upper=kind==='UpperArm'||kind==='Thigh';
  const radii={UpperArm:[.089,.069],Forearm:[.066,.044],Thigh:[.095,.073],Shin:[.073,.048]}[kind];
  const m=new Sculpt(),mat=upper?swatch(id,3,arm?'#e8e3df':'#928a86'):hide();
  const direction=b.clone().sub(a),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,-1,0),direction.clone().normalize());
  m.patch(14,12,mat,(u,v)=>{
    const angle=u*TAU,t=1-v,r=mix(...radii,t)*limbProfile(kind,t,angle,id);
    const folds=1+.039*Math.sin(t*28+Math.sin(angle*3))*Math.sin(t*Math.PI);
    const p=new THREE.Vector3(Math.sin(angle)*r*folds,0,Math.cos(angle)*r*.97*folds).applyQuaternion(q);
    p.addScaledVector(direction,t).add(a);
    return [p.x,p.y,p.z,u,v,.76+.22*Math.sin(t*Math.PI)+.07*Math.cos(angle)];
  },true);
  return surface(m,id);
}

export function starterShoulders(item,id){
  const parts={},mat=swatch(id,2,'#f7e2c5',.18,.58),metal=gold(id);
  for(const s of [-1,1]){
    const shoulder=new THREE.Group(),m=new Sculpt();
    const size=.115*cuts[id].limb;
    shoulder.name=item.name+' / shoulder';
    parts[s>0?'UpperArmL':'UpperArmR']=shoulder;
    for(let j=0;j<2;j++){
      const point=(u,v)=>{
        const a=u*TAU,r=size*(1-.089*j)*Math.sqrt(1-.995*v*v),out=(1+s*Math.sin(a))/2;
        return [r*Math.sin(a)+s*.019,.093*v-(1-v)*(.03+.053*out)-j*.065,r*Math.cos(a),
          .5+.48*Math.sin(a),.12+.84*v,.71+.29*v];
      };
      m.patch(20,7,mat,point,true);
      m.cord(metal,arc(20,t=>point(t,0).slice(0,3)),.004,5);
    }
    m.mesh('Layered epaulet',shoulder,sculptMaterial(tailorMap()));
  }
  return parts;
}

export function createWaist(hips,id,kit=null){
  const m=new Sculpt(),cut=cuts[id],belt=kit?.leather||hide(),metal=kit?.trim||gold(id),jewel=kit?.gem||enamel(cut.stone,.35);
  const w=.193*cut.hip;
  m.loft(belt,[[.022,w,.16],[.034,w+.004,.164],[.071,w+.002,.163],[.101,w-.008,.158]],24);
  for(const y of [.032,.093])m.cord(metal,circle(0,0,y,w+.001,.162),.0033,5);
  for(const s of [-1,1]){
    for(const j of [0,1,2])m.oval(metal,[s*(.065+.029*j),.061,.159-.014*j],[.006,.006,.005],7,4);
    const x=s*(w-.019);
    if(s<0||id==='veilranger'){
      m.loft(belt,[[-.103,.034,.025,.096,x],[-.085,.052,.041,.096,x],[.019,.051,.043,.096,x],[.042,.035,.029,.096,x]],12);
      m.loft(hide('#d3b69f'),[[-.032,.051,.04,.104,x],[-.027,.054,.045,.104,x],[.057,.05,.034,.099,x]],12);
      m.oval(metal,[x,-.019,.151],[.011,.012,.006],8,5);
    }else{
      const gem=enamel(cut.stone,.08);
      m.loft(gem,[[-.108,.005,.005,.111,x],[-.099,.03,.026,.111,x],[-.052,.036,.033,.11,x],[-.021,.019,.02,.107,x],[.002,.018,.019,.103,x]],10);
      m.cord(metal,circle(x,.108,-.018,.022,.022),.005,5);
      for(const q of [-1,1])m.cord(belt,[[x,.072,.116],[x+q*.021,-.037,.14],[x+q*.015,-.093,.141],[x,-.11,.113]],.005);
    }
  }
  if(kit){
    for(const s of [-1,1]){
      const a=s*.146;
      m.cord(metal,[[0,.042,.181],[a*.32,.016,.19],[a*.62,.009,.183],[a*.89,.029,.148],[a,.063,.112]],.0042);
      for(let j=0;j<=kit.rank;j++){
        const x=a*(.42+.14*j);
        m.oval(j%2?kit.gem:metal,[x,.015-.003*j,.19-.01*j],[.008,.012,.007],7,4);
      }
      if(kit.rank>1){
        m.sweep(kit.plate,[[a,.087,.139,.02],[a*.88,.05,.157,.022],[a*.83,-.056,.17,.017],[a*.834,-.095,.17,.001]],6);
      }
    }
  }
  clasp(m,[0,.065,.184],kit?.043+.007*kit.rank:.045,metal,jewel,id==='gravebinder'?4:6,id==='emberwitch'?1.32:1);
  const material=sculptMaterial(tailorMap());material.userData.tailored=id;
  return m.mesh('Travel belt',hips,material);
}

export function createBoot(parent,id,s,kit=null){
  const m=new Sculpt(),leather=kit?.leather||hide({emberwitch:'#dfb1b3',gravebinder:'#99808a',wildkeeper:'#e6bfa3',veilranger:'#94a9ab'}[id]),sole=ink('#251915'),metal=kit?.trim||gold(id);
  // Heel, welt and a broad toe box. Both heel and forefoot carry the ground.
  const profile=[
    [-.078,.046,.153,-.072],[-.077,.063,.168,-.077],[-.066,.066,.171,-.077],
    [-.054,.067,.173,-.076],[-.046,.064,.169,-.074],[-.032,.064,.168,-.073],
    [-.021,.062,.15,-.072],[-.006,.059,.115,-.069],[.018,.055,.072,-.067],
    [.041,.056,.051,-.065],[.08,.062,.047,-.067],[.086,.06,.046,-.067]
  ];
  const outline=(u,i)=>{
    const [y,w,toe,heel]=profile[i],a=TAU*(u-.5),c=Math.cos(a),sin=Math.sin(a);
    const z=mix(heel,toe,.5+.5*Math.sign(c)*Math.abs(c)**.79);
    return [w*Math.sign(sin)*Math.abs(sin)**.80-s*.008*Math.max(0,c),y,z];
  };
  m.patch(20,profile.length-1,(u,v)=>v<.29?sole:leather,(u,v,j,i)=>[...outline(u,i),u,v,.71+.24*v],true);
  m.patch(20,1,sole,(u,v)=>{const [x,y,z]=outline(u,0);return [x*v,y,z*v];},true);
  m.cord(hide('#c89c7c'),arc(20,u=>outline(u,3)),.0045);
  m.cord(leather,circle(0,-.01,.041,.059,.063),.012);
  m.cord(metal,circle(0,-.01,.047,.061,.066),.0035);
  for(let j=0;j<3;j++){
    m.cord(hide('#b69882'),arc(10,t=>{
      const x=t*2-1;
      return [x*.054,-.014+.015*j-.029*x*x,.146-.033*j-.030*x*x];
    }),.0056,6);
  }
  m.oval(metal,[s*.047,.036,.039],[.009,.013,.009],8,5);
  const material=sculptMaterial(tailorMap());material.userData={tailored:id,fittedLeather:!!kit};
  return m.mesh('Boot'+(s>0?'L':'R'),parent,material);
}

export function createQuiver(parent){
  const m=new Sculpt(),leather=hide('#9f7e61'),metal=gold('veilranger');
  const trim=ink('#39231c'),pine=swatch('veilranger',3),feather=ink('#b4cec7');
  m.loft(pine,[[-.273,0,0],[-.269,.042,.032],[-.25,.051,.041],[-.05,.06,.047],
    [.168,.075,.055],[.218,.069,.051],[.23,.077,.059]],15);
  m.loft(trim,[[.187,.071,.05],[.226,.069,.054],[.231,0,0]],14);
  for(const [y,w,d] of [[-.249,.053,.045],[-.04,.065,.052],[.196,.076,.057]]){
    m.loft(leather,[[y-.011,w,d],[y+.029,w,d]],15);
    for(const yy of [y-.011,y+.029])m.cord(metal,circle(0,0,yy,w+.001,d+.001),.0039,5);
  }
  for(let s of [-1,1]){
    m.cord(metal,[[s*.055,.183,-.04],[s*.047,.111,-.047],[0,.038,-.058]],.004,5);
    m.cord(metal,[[s*.052,.17,-.038],[0,.092,-.057],[-s*.034,.13,-.053]],.0027,5);
  }
  m.oval(enamel('#3fa4aa'),[0,.096,-.058],[.018,.028,.012],8,4);
  for(let i=0;i<6;i++){
    const f=(i-2.5)/2.5,h=.345+.021*Math.cos(i*3)+.022*i;
    const at=t=>[f*(.043+.041*t),.22+t*(h-.22),(.018+.014*t)*(i%2?1:-1)];
    m.cord(trim,[at(0),at(1)],.006,6);
    for(const s of [-1,1]){
      m.ribbon(s>0?feather:pine,arc(5,t=>{
        const a=at(.46+.42*t);
        return [a,[a[0]+s*(.002+.016*Math.sin(t*1.69)),a[1]-.017,a[2]+s*.011],.55+.61*t];
      }),.002,2);
    }
  }
  const quiver=m.mesh('Quiver',parent,sculptMaterial(tailorMap()));
  quiver.position.set(-.083,-.085,-.263);
  quiver.rotation.set(.069,0,-.552);
  return quiver;
}

export function createHands(parent,id,side,kit=null){
  const s=side==='L'?1:-1;
  const group=new THREE.Group();group.name='HandMesh'+side;parent.add(group);
  const skin=dye(kit?'#eee1d2':'#f0d7c5'),nail=kit?(kit.rank?kit.edge:kit.trim):dye('#fff2e8'),leather=ink('#492d21');
  function sculpt(open,point){
    const m=new Sculpt();
    m.loft(skin,[[-.080,.024,.0001,-.002],[-.079,.026,.012,-.002],[-.069,.044,.019,-.002],[-.049,.046,.02,-.007],
      [-.028,.044,.024,-.005],[-.006,.039,.028,0],[.016,.037,.028,0]],14);
    m.loft(leather,[[-.021,.034,.026],[-.009,.043,.038],[.001,.048,.04],
      [.033,.048,.045],[.048,.034,.036],[.051,.001,.001]],14);
    m.oval(skin,[0,-.024,.005],[.038,.038,.031],12,7);
    m.cord(gold(id),circle(0,0,.016,.048,.043),.0038,5);
    for(let i=0;i<4;i++){
      const x=s*(i-1.5)*.020,len=.072-.011*Math.abs(i-1),curl=point&&i!==0?0:open;
      const spread=x*(point?1:1.47),z=.016-.004*i;
      const relaxed=[[x,-.055,.005],[x*1.12,-.071,z*.62],[spread,-.066-.44*len,z],
        [spread*1.08,-.069-.78*len,z+.008],[spread*1.12,-.068-len,z+.017],[spread*1.13,-.071-len,z+.018]];
      const bent=[[x,-.056,.001],[x,-.076,.012],[x,-.077,.036],[x,-.062,.058],[x,-.044,.057],[x,-.038,.054]];
      const finger=bent.map((p,j)=>[...p.map((v,k)=>mix(v,relaxed[j][k],curl)),[.0112,.0117,.0112,.0099,.0084,.00008][j]]);
      if(kit)for(const row of finger)row[3]*=1.09;
      m.sweep(skin,finger,7);
      if(kit)for(let j=1;j<=1+Number(kit.rank>1);j++){
        const [x,y,z]=finger[j];
        m.oval(j===1?kit.metal:kit.trim,[x,y-.005,z-.004],[.011,.009,.011],7,4);
      }
      const [px,py,pz]=finger[4];
      m.oval(nail,[px,py,pz+(curl?-.006:.005)],kit?[.005,.006,.002]:[.006,.007,.003],6,3);
    }
    const thumb=open?[[.026,-.015,.009,.018],[.044,-.027,.023,.016],[.063,-.044,.035,.012],
      [.075,-.061,.046,.011],[.077,-.066,.046,.007],[.078,-.068,.046,.0001]]:[[.025,-.017,.008,.018],[.038,-.024,.025,.018],
      [.035,-.028,.047,.014],[.016,-.035,.058,.012],[.011,-.041,.056,.007],[.009,-.042,.055,.0001]];
    m.sweep(skin,mirror(-s,thumb),8);
    for(let i=0;i<m.count;i++){
      const x=m.positions[3*i],y=m.positions[3*i+1];
      m.uv[2*i]=unit(.5+s*x/.13);m.uv[2*i+1]=unit(.04+(y+.14)/.16);
    }
    return m;
  }
  const m=sculpt(0),shapes={};
  for(const [name,point] of [['open',false],['point',true]]){
    const open=sculpt(1,point);
    shapes[name]=(x,y,z,i)=>[open.positions[i*3]-x,open.positions[i*3+1]-y,open.positions[i*3+2]-z];
  }
  const g=m.geometry();m.morphs(g,shapes);
  const skinIndex=[],skinWeight=[];
  for(let i=0;i<m.count;i++){
    const curl=ease((-m.positions[i*3+1]+.004)/.043);
    skinIndex.push(0,1,0,0);skinWeight.push(1-curl,curl,0,0);
  }
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(skinIndex,4));
  g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(skinWeight,4));
  const material=sculptMaterial(wardrobeMap(id,kit?7:6));
  material.userData={tailored:id,fittedLeather:!!kit};
  const mesh=new THREE.SkinnedMesh(g,material);
  const knuckles=new THREE.Bone();knuckles.name='Knuckles'+side;
  const bones=new THREE.Skeleton([parent,knuckles],[new THREE.Matrix4(),new THREE.Matrix4()]);
  mesh.bind(bones,new THREE.Matrix4());
  mesh.frustumCulled=false;
  mesh.name='Articulated palm';
  g.addEventListener('dispose',()=>bones.dispose());
  group.add(mesh,knuckles);
  return group;
}

// The four curled fingers run across the local X axis. Orient the knuckles
// around the actual solved grip without moving either IK socket. Leave the
// wrist almost straight when an object points down the length of the arm.
const across=new THREE.Vector3(1,0,0),axis=new THREE.Vector3(),local=new THREE.Matrix4();
const centre=new THREE.Vector3(0,-.045,.026);
export function orientGrasp(hand,grip,sign){
  const knuckles=hand.children[1];
  knuckles.position.set(0,0,0);knuckles.quaternion.identity();
  if(!grip)return;
  local.copy(hand.parent.matrixWorld).invert().multiply(grip.matrixWorld);
  axis.set(0,sign,0).transformDirection(local);
  axis.y=THREE.MathUtils.clamp(axis.y,-.46,.46);
  axis.normalize();
  if(axis.x<-.93)axis.negate();
  knuckles.quaternion.setFromUnitVectors(across,axis);
  knuckles.position.copy(centre).applyQuaternion(knuckles.quaternion).negate().add(centre);
}

// Eight cloth gores each have a waist seam and a second joint below it.
// Both bones influence the knee row. The lower cloth can lag behind the leg
// without tearing a seam or rebuilding buffers on a change of direction.
export function createSurcoat(hips,id){
  const cut=cuts[id],m=new Sculpt(),panels=[],tails=[],ranges=[],weights=[],indices=[];
  const robe=id==='emberwitch'||id==='gravebinder',ranger=id==='veilranger';
  const plain=swatch(id==='vanguard'?'emberwitch':id,3,'#d0c5b8'),front=swatch(id,1);
  const scale=swatch(id,2,'#f9eadd',.22,.51),goldwork=gold(id);
  const bones=[];
  for(let i=0;i<8;i++){
    const a=i*TAU/8,c=Math.cos(a),s=Math.sin(a);
    const pivot=new THREE.Bone(),tail=new THREE.Bone();
    pivot.name='CoatPanel'+i;tail.name='CoatHem'+i;
    // The tabard bends below the buckle. Put the hinge inside the belt so
    // raising a knee cannot lever the top edge through the central jewel.
    pivot.position.set(s*.168*cut.hip,i===0?.021:.055,c*.139);pivot.rotation.y=a;
    tail.position.y=-cut.hem*.48;
    hips.add(pivot);pivot.add(tail);pivot.updateMatrix();panels.push(pivot);tails.push(tail);bones.push(pivot,tail);
    const first=m.count,start=m.indices.length;
    const skew=i%2?1:-1,tab=i===0,side=i===2||i===6,back=c<-.01;
    const length=cut.hem*(back?1.05:side?.86:tab?(ranger?.87:1.04):.89)-(tab?.034:0);
    const edge=(u,v)=>{
      const x=2*u-1,drop=1-v,w=mix(tab?.104:.082,tab?.148:.105+cut.spread*.24,drop);
      const scallop=tab?.057:.024;
      const sag=scallop*(1-Math.abs(x))+(side?cut.drop*(x*skew*.5+.5):0);
      const ruffle=.011*Math.cos(u*Math.PI*3+drop*.87);
      const apron=tab?.047*ease(drop*length/.162):0;
      const z=.016+cut.spread*(.79*drop+.16*drop*drop)-x*x*.027+ruffle*(.28+.78*drop)+apron;
      return [x*w+drop*drop*.028*skew,-drop*(length+sag),z,u,v,.81+.19*Math.cos(u*8.5)+.06*v];
    };
    m.patch(10,10,tab?front:plain,edge);
    for(const u of [0,1])m.cord(goldwork,arc(10,t=>edge(u,t).slice(0,3)),tab?.0045:.0032,5);
    m.cord(goldwork,arc(10,t=>edge(t,0).slice(0,3)),.004,5);
    if(!tab&&!back)for(let j=0;j<(robe?1:2);j++){
      const guard=(u,v)=>{
        const t=.94-j*.202-(1-v)*(.35+.072*Math.sin(u*Math.PI));
        const [x,y,z]=edge(.036+.93*u,t);
        return [x,y,z+.018+.018*(1-v)-j*.009,u,.035+.91*v,.74+.38*v];
      };
      m.patch(10,5,scale,guard);
      m.cord(goldwork,arc(10,u=>guard(u,0).slice(0,3)),.004,4);
    }
    for(let j=first;j<m.count;j++){
      const p=new THREE.Vector3().fromArray(m.positions,j*3);
      const weight=ease((-p.y/length-.19)/.48);
      weights.push(1-weight,weight,0,0);indices.push(i*2,i*2+1,0,0);
      p.applyMatrix4(pivot.matrix).toArray(m.positions,j*3);
    }
    ranges.push([start,m.indices.length]);
  }
  if(robe){
    // A dark lining links neighboring panels, with four weights across
    // each seam. It still splits in front, so the stepping shin can emerge.
    const under=swatch(id,3,'#a69185');
    m.patch(32,10,under,(u,v)=>{
      const a=(u-.50)*TAU,t=1-v,f=Math.cos(a);
      const sector=(u+.5)*8,i=Math.floor(sector)%8,j=(i+1)%8;
      // At the short front slit the lining ends above the second hinge.
      // Weight by physical drop, so that the short edge follows the waist.
      const hem=.74+.029*Math.cos(4*a)-.456*Math.max(0,f)**4;
      const w=sector%1,h=ease((hem*t-.19)/.48);
      indices.push(i*2,i*2+1,j*2,j*2+1);
      weights.push((1-w)*(1-h),(1-w)*h,w*(1-h),w*h);
      const inset=.021+.009*Math.cos(12*a);
      const spread=cut.spread*.48*t*hem-inset;
      return [(.163*cut.hip+spread)*Math.sin(a),.037-cut.hem*hem*t,(.14+spread)*f,u,v,.56+.18*t];
    },true);
    ranges[7][1]=m.indices.length;
  }
  const g=m.geometry();g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(indices,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  const cloth=new THREE.SkinnedMesh(g,sculptMaterial(tailorMap()));
  cloth.name='SplitCoat';cloth.frustumCulled=false;
  hips.add(cloth);hips.updateWorldMatrix(true,true);cloth.bind(new THREE.Skeleton(bones));
  // Retain the bind order for restoring hidden panels after a gear change.
  const panelIndices=g.index.array.slice(),lengths=[],widths=[];
  let mask=-1;
  function fit(rank,bespoke,starter){
    const open=id==='vanguard'&&rank>=2;
    const next=bespoke?0:open?125:255;
    const length=starter?1:robe?.91+rank*.026:.84+rank*.065;
    panels.forEach((p,i)=>{
      p.visible=!!(next&(1<<i));
      lengths[i]=open&&i===0?.91:length;
      widths[i]=open&&i===0?.80:1+rank*.026;
      p.scale.set(widths[i],lengths[i],1+rank*.03);
    });
    if(next===mask)return;
    cloth.visible=!!next;mask=next;
    let count=0;
    for(let i=0;i<8;i++)if(panels[i].visible){
      const [start,end]=ranges[i];
      g.index.array.set(panelIndices.subarray(start,end),count);
      count+=end-start;
    }
    g.index.needsUpdate=true;g.setDrawRange(0,count);
  }
  function animate(joints,sample){
    const {drape:[trail,swing,ripple,fold]}=sample;
    for(let i=0;i<8;i++){
      const a=i*TAU/8,s=Math.sin(a),c=Math.cos(a);
      const l=joints.ThighL.rotation.x,r=joints.ThighR.rotation.x;
      // Bend the correct half over the actual solved knee, including kicks
      // and foot-locked stops. A front apron spans both thighs.
      const step=i===0?Math.max(0,-l,-r):i===4?Math.max(0,l,r):Math.max(0,-c*(s>0?l:r));
      const swingLeg=i===0?Math.max(-l,-r):-(s>0?l:r);
      const kick=Math.max(0,swingLeg-.73)*Math.max(0,c);
      const flank=i===1||i===7;
      const out=Math.min(1.39,step*(flank?.94:.76)+.29*kick)*(1-fold);
      const flow=(trail*.25+ripple*.08)*Math.max(0,-c);
      const crouch=ease((.77-joints.Hips.position.y)/.24);
      // A knee above hip height opens the split between the centre apron
      // and the panel on the raised side. Let both folds narrow as they part.
      const part=(flank||i===0)?ease((swingLeg-1.025)/.61)*(1-fold):0;
      const split=part*(flank?Math.sign(s):Math.tanh((l-r)*3));
      panels[i].scale.x=widths[i]*(1-.24*part);
      panels[i].scale.y=lengths[i]*(1-(robe?.22:.084)*crouch*(1-fold));
      const turn=flank?s*.56*out:0;
      const roll=.10*swing*c+(i===0?0:s*.29*kick)+split*(flank?.45:.50);
      const lift=out+flow+.055*(1-fold)+.31*crouch*(1-fold)-part*(robe?.55:.34);
      panels[i].rotation.set(-lift,a-turn,roll,'YXZ');
      tails[i].rotation.set(.62*out+Math.max(0,-c)*(-.28*trail+.10*ripple)+.045*swing*s+.18*part,
        .053*ripple*s,.13*swing*c-.25*split);
    }
  }
  return {mesh:cloth,panels,skeleton:cloth.skeleton,fit,animate};
}
