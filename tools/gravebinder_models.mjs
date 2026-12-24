// Offline models for the Gravebinder's eight-direction animation sheets.
// +Y is up, +Z is forward. All poses share the same floor and grip points.
import * as T from '../js/vendor/three/three.module.min.js';
import {orb, plate, mesh, rod, curved, band, combineStatic} from '../js/character_mesh3d.mjs';
import {surfaceMaterial} from '../js/character_materials3d.mjs';

const {PI, sin, cos, sqrt} = Math, turn = 2 * PI;
const vec = (x,y,z) => new T.Vector3(x,y,z);
function group(parent,x=0,y=0,z=0) {
  const g = new T.Group();
  parent.add(g); g.position.set(x,y,z);
  return g;
}
function colors(role) {
  const [base,lining,light] = {
    skel_warrior:['#265975','#5197a5','#41ffda'],
    skel_mage:['#415d26','#9bba42','#baff33'],
    reaper:['#4e276a','#9456bd','#43ffcb'],
    bone_golem:['#40333a','#786052','#34ffcf']
  }[role];
  const paint = (c,k='stone',extra={}) => surfaceMaterial(c,k,{side:T.DoubleSide,...extra});
  const metal = c => paint(c,'metal',{metalness:.46,roughness:.48});
  return {
    bone:paint('#caba98'),shade:paint('#926f4e'),ivory:paint('#eed6a6'),
    leather:paint('#532f23','leather'), iron:metal('#414a56'), steel:metal('#aac2cf'),
    gold:metal('#ebb04f'),bronze:metal('#986338'),edge:metal('#e8f7fc'),
    dark:paint('#151121'),cloth:paint(base,'cloth'),trim:paint(lining,'cloth'),
    glow:new T.MeshBasicMaterial({color:new T.Color(light).multiplyScalar(3),toneMapped:false,side:T.DoubleSide}),
    spark:new T.MeshBasicMaterial({color:'#edffeb',toneMapped:false,side:T.DoubleSide})
  };
}

// Sculpt a closed cross section at each height. The optional folds and
// uneven hem let layered cloth read as fabric even at inventory-icon scale.
function rings(parent,mat,rows,fold=0,hem=0,n=24) {
  const pos=[],uv=[],tri=[];
  rows.forEach(([y,w,d,z=0],j)=>{
    for (let i=0;i<=n;i++) {
      const a=i*turn/n, rip=sin(7*a+j*.27)+.45*cos(11*a), f=1+fold*rip;
      const edge=j===0 ? hem*(.4*cos(a*5)+.6*sin(a*9)+.2*sin(a*3)) : 0;
      pos.push(w*sin(a)*f,y+edge,z+d*cos(a)*f);
      uv.push(i/n,j/(rows.length-1));
      const k=pos.length/3-1;
      if(i && j) tri.push(k-n-2,k-n-1,k, k-n-2,k,k-1);
    }
  });
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(tri);g.computeVertexNormals();
  return mesh(parent,g,mat);
}

// A taper following a curved centreline, used for horn, tusk and bone spurs.
function horn(parent,mat,points,r) {
  const g=new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>vec(...p))),14,1,9,false);
  const pos=g.attributes.position;
  for(let i=0;i<=14;i++) {
    const t=i/14, c=g.parameters.path.getPointAt(t), a=r*(1-t**1.35)*(1+.06*sin(t*40));
    for(let j=0;j<=9;j++) {
      const k=i*10+j;
      pos.setXYZ(k,c.x+(pos.getX(k)-c.x)*a,c.y+(pos.getY(k)-c.y)*a,c.z+(pos.getZ(k)-c.z)*a);
    }
  }
  g.computeVertexNormals();
  return mesh(parent,g,mat);
}

function skull(parent,m,role) {
  const ox=role==='bone_golem',hood=role==='skel_mage'||role==='reaper';
  const dome=group(parent);
  orb(dome,m.bone,[0,.068,-.025],[.187,.19,.171]);
  rings(dome,m.bone,[[-.096,.086,.079,.064],[-.042,.14,.104,.036],
    [.04,.164,.136,.022],[.119,.168,.135,.005],[.203,.114,.096,-.016]]);
  orb(dome,m.dark,[0,-.084,.093],[.106,.043,.057]);
  for (const s of [-1,1]) {
    const socket=group(dome,s*.087,.018,.14);
    socket.rotation.set(.03,s*.36,s*.26);
    orb(socket,m.dark,[0,0,0],[.076,.06,.033]);
    orb(socket,m.glow,[0,-.005,.03],[.052,.031,.019]);
    orb(socket,m.spark,[0,-.006,.047],[.016,.014,.008]);
    orb(socket,m.ivory,[0,.059,.013],[.087,.024,.033]);
    orb(socket,m.ivory,[s*.029,-.06,0],[.056,.02,.031]).rotation.z=-s*.5;
    rod(dome,m.bone,[s*.144,-.028,.081],[s*.09,-.116,.088],.022);
    if (ox) {
      horn(dome,m.shade,[[s*.138,.096,-.04],[s*.282,.131,-.023],[s*.418,.312,.039],[s*.33,.529,.142]],.087);
      horn(dome,m.bone,[[s*.399,.248,.018],[s*.415,.368,.065],[s*.33,.537,.145]],.061);
      horn(dome,m.ivory,[[s*.07,-.038,.147],[s*.091,-.142,.177],[s*.087,-.227,.219]],.032);
      orb(dome,m.bronze,[s*.225,.115,-.038],[.035,.094,.095]);
    }
  }
  plate(dome,m.dark,[[-.03,-.054],[0,.008],[.03,-.054],[0,-.047]],.01,[0,0,.154]);
  curved(dome,m.bone,[[-.105,-.098,.093],[0,-.139,.135],[.105,-.098,.093]],.024);
  for(let i=-2;i<=2;i++) {
    orb(dome,m.ivory,[i*.034,-.08,.15-Math.abs(i)*.006],[.014,.025,.018]);
    orb(dome,m.bone,[i*.032,-.119,.145-Math.abs(i)*.005],[.013,.015,.014]);
  }
  if (hood) {
    // Open cowl, with two rolled edges framing the skull.
    const points=[[-.205,-.19,.147],[-.222,.063,.138],[-.156,.207,.115],[0,.28,.13],
      [.156,.207,.115],[.222,.063,.138],[.205,-.19,.147]];
    orb(dome,m.cloth,[0,.054,-.066],[.257,.27,.228]);
    orb(dome,m.cloth,[0,.175,.016],[.204,.139,.144]);
    for(const s of [-1,1])orb(dome,m.cloth,[s*.192,-.033,.01],[.074,.237,.15]).rotation.z=s*.11;
    curved(dome,m.cloth,points,.046);
    curved(dome,m.trim,points.map(([x,y,z])=>[x,y,z+.034]),.016);
    orb(dome,m.gold,[0,.24,.172],[.044,.061,.024]);
    orb(dome,m.glow,[0,.238,.196],[.022,.034,.012]);
    if(role==='reaper'){
      horn(dome,m.cloth,[[0,.171,-.059],[0,.285,-.103],[0,.363,-.211],[0,.414,-.342]],.154);
    } else {
      for(const s of [-1,1]){
        horn(dome,m.bronze,[[s*.203,.039,-.013],[s*.254,.169,-.086],[s*.293,.252,-.141]],.049);
      }
    }
  } else if(!ox) {
    const crown=group(dome,0,.122,-.019);
    crown.rotation.x=.08;
    band(crown,m.iron,0,.184,.059,.939);
    for (const y of [-.026,.026])band(crown,m.bronze,y,.186,.012,.944);
    plate(crown,m.gold,[[-.047,.035],[0,.086],[.047,.035],[0,-.054]],.017,[0,0,.171]);
    orb(crown,m.glow,[0,.018,.19],[.019,.03,.009]);
    for(const s of [-1,1]) {
      plate(crown,m.iron,[[s*.14,0],[s*.229,.09],[s*.209,-.057],[s*.133,-.027]],.022,[0,0,.071]);
    }
  }
}

function ribs(parent,m,ox) {
  const cage=group(parent,0,.2);
  if(ox)cage.scale.set(1.78,1.32,1.87);
  orb(cage,m.dark,[0,.176,0],[.204,.22,.126]);
  rod(cage,m.shade,[0,-.19,-.058],[0,.436,-.058],.046);
  for(let i=0;i<8;i++)orb(cage,m.bone,[0,-.134+i*.078,-.12],[.07,.031,.046]);
  for (const s of [-1,1]) {
    for(let i=0;i<5;i++){
      const y=.022+i*.076,w=.19+.043*sin(.7*i);
      curved(cage,i===4?m.ivory:m.bone,[[s*.036,y+.045,-.126],[s*w,y+.017,-.01],
        [s*w*.76,y-.029,.119],[s*(.032+.033*(4-i)),y-.041,.15]],.022+i*.0013);
    }
    curved(cage,m.ivory,[[0,.296,.131],[s*.17,.392,.085],[s*.254,.369,0]],.029);
  }
  plate(cage,m.bone,[[-.066,.335],[0,.37],[.066,.335],[.022,.15],[0,.1],[-.022,.15]],.038,[0,0,.135]);
  if (ox) {
    for(let i=0;i<5;i++){
      const y=i*.104;
      horn(cage,m.shade,[[0,y,-.097],[0,y+.05,-.205],[0,y+.15,-.28]],.067);
    }
    orb(cage,m.iron,[0,.141,.184],[.111,.138,.047]);
    orb(cage,m.glow,[0,.141,.219],[.077,.109,.038]);
    orb(cage,m.spark,[0,.141,.256],[.027,.061,.011]);
    for(const s of [-1,1])
      curved(cage,m.bronze,[[0,.003,.232],[s*.095,.126,.236],[s*.063,.261,.197]],.019);
  }
}

function mantle(parent,m,s,role) {
  const ox=role==='bone_golem', soldier=role==='skel_warrior', hood=!ox&&!soldier;
  const cap=group(parent,s*(ox ? .456 : .275),ox ? .598 : .523,0);
  cap.rotation.z=-s*.25;
  if(ox)cap.scale.set(1.57,1.57,1.66);
  if(soldier&&s<0)cap.scale.setScalar(.8);
  if(hood)cap.scale.setScalar(.88);
  const panel=ox?m.shade:hood?m.cloth:m.iron;
  for(let i=0;i<3;i++) {
    const y=i*.071-.164, r=.166-i*.009;
    rings(cap,panel,[[y,r,.185],[y+.063,r*.97,.163],[y+.133,.071,.08],[y+.152,0,0]]);
    rings(cap,ox?m.ivory:m.gold,[[y-.007,r,.187],[y+.016,r+.003,.19]]);
  }
  if(ox) {
    for(let i=-1;i<=1;i++) {
      horn(cap,m.ivory,[[s*.06,.025,i*.081],[s*.137,.146,i*.104],[s*.22,.29-.045*Math.abs(i),i*.145]],.067);
    }
  } else {
    for(const a of [0,PI])orb(cap,m.gold,[0,.009,.177*cos(a)],[.026,.031,.018]);
    if(role==='reaper')horn(cap,m.bone,[[s*.065,.052,0],[s*.216,.103,0],[s*.305,.288,-.08]],.062);
  }
}

function armor(hips,chest,m,role) {
  const ox=role==='bone_golem', soldier=role==='skel_warrior';
  ribs(chest,m,ox);
  rod(chest,m.bone,[0,.493,0],[0,.762,ox ? .28 : .036],.074);
  for(const s of [-1,1])mantle(chest,m,s,role);
  const waist=group(hips);
  if(ox)waist.scale.set(1.47,1.26,1.29);
  rings(waist,m.leather,[[-.078,.243,.163],[.026,.219,.149],[.12,.185,.132]]);
  for(const y of [-.051,.063])band(waist,m.bronze,y,.235-y*.26,.034,.74);
  plate(waist,m.gold,[[-.075,.013],[0,.101],[.075,.013],[0,-.089]],.04,[0,0,.163]);
  orb(waist,m.glow,[0,.012,.211],[.033,.047,.018]);
  if(ox || soldier){
    for(const s of [-1,1]){
      const hip=group(waist,s*.18,-.061,.009);
      hip.rotation.z=s*.334;
      rings(hip,ox?m.ivory:m.iron,[[-.207,.11,.153],[-.087,.12,.164],[0,.065,.145]]);
      rings(hip,ox?m.shade:m.gold,[[-.21,.112,.155],[-.189,.117,.159]]);
    }
    plate(waist,m.cloth,[[-.119,-.04],[.119,-.04],[.081,-.324],[0,-.403],[-.078,-.347]],.02,[0,0,.168]);
  } else {
    rings(chest,m.cloth,[[.42,.29,.164],[.51,.376,.217],[.681,.198,.19]],.118);
    for (const s of [-1,1]) {
      curved(chest,m.gold,[[0,.379,.22],[s*.148,.467,.204],[s*.26,.578,.12]],.017);
    }
    orb(chest,m.glow,[0,.392,.225],[.038,.061,.031]);
  }
}

function sword(parent,m) {
  rod(parent,m.leather,[0,-.212,0],[0,.17,0],.033);
  orb(parent,m.gold,[0,-.194,0],[.057,.054,.055]);
  curved(parent,m.gold,[[-.179,.179,0],[-.135,.119,0],[0,.143,0],[.135,.119,0],[.179,.179,0]],.028);
  plate(parent,m.edge,[[-.082,.151],[-.066,.734],[0,.943],[.066,.734],[.082,.151]],.028,[0,0,-.014],.009);
  for (const s of [-1,1]) {
    plate(parent,m.steel,[[-.047,.16],[0,.866],[.049,.16]],.006,[0,0,s*.027]);
    plate(parent,m.glow,[[-.016,.173],[0,.697],[.016,.173]],.009,[0,0,s*.037]);
    orb(parent,m.gold,[0,.13,s*.027],[.076,.082,.029]);
  }
}

function shield(parent,m) {
  const shape=[[-.303,.239],[0,.362],[.303,.239],[.271,-.028],[.193,-.236],[0,-.411],[-.193,-.236],[-.271,-.028]];
  plate(parent,m.gold,shape,.048,[0,0,.04],.013);
  plate(parent,m.iron,shape.map(([x,y])=>[x*.877,y*.89]),.014,[0,0,.105]);
  plate(parent,m.cloth,shape.map(([x,y])=>[x*.73,y*.796]),.01,[0,0,.127]);
  for(const s of [-1,1]){
    for(let i=0;i<3;i++)curved(parent,m.gold,[[s*.034,.068-i*.08,.161],[s*.127,.117-i*.093,.153],[s*(.184-i*.019),.143-i*.109,.14]],.018);
  }
  plate(parent,m.gold,[[0,.268],[.054,.094],[0,-.273],[-.054,.094]],.016,[0,0,.152]);
  orb(parent,m.glow,[0,.049,.186],[.045,.065,.028]);
}

function staff(parent,m) {
  rod(parent,m.leather,[0,-.834,0],[0,.981,0],.042);
  for(const y of [-.769,-.075,.133,.782,.884])band(parent,m.gold,y,.054,.052);
  for(const s of [-1,1]) {
    horn(parent,m.ivory,[[0,.829,0],[s*.163,.969,0],[s*.188,1.123,0],[s*.14,1.261,0]],.046);
    horn(parent,m.glow,[[s*.04,1.068,0],[s*.063,1.16,0],[s*.006,1.246,.02],[s*.061,1.323,0]],.059);
  }
  orb(parent,m.glow,[0,1.074,0],[.133,.143,.133]);
  orb(parent,m.spark,[-.021,1.102,.075],[.061,.074,.064]);
}

function scythe(parent,m) {
  rod(parent,m.iron,[0,-.913,0],[0,.973,0],.044);
  for(const y of [-.875,-.391,.373,.819,.96])band(parent,m.gold,y,.057,.051);
  const blade=[[-.171,.923],[0,1.054],[.286,1.049],[.536,.98],[.77,.804],[.879,.651],
    [.957,.417],[.74,.612],[.505,.735],[.221,.794],[0,.78]];
  plate(parent,m.steel,blade,.04,[0,0,-.02],.012);
  for(const s of [-1,1]) {
    const z=s*.044;
    plate(parent,m.iron,[[-.1,.925],[.067,1.017],[.34,.977],[.62,.868],[.842,.63],[.544,.784],[.223,.869],[0,.819]],.009,[0,0,z]);
    curved(parent,m.glow,[[0,.783,z],[.265,.797,z],[.565,.715,z],[.779,.594,z],[.962,.423,z]],.029);
    orb(parent,m.gold,[0,.926,z],[.094,.118,.056]);
    orb(parent,m.glow,[0,.917,z*2.22],[.045,.06,.022]);
  }
}

// Each limb is built along -Y with the joint at the origin.
function bone(parent,m,r,double) {
  const x=double?r*.65:0;
  for(const i of double?[-1,1]:[0]){
    const offset=i*x;
    const end=r*(double ? .72 : 1);
    rod(parent,m.bone,[offset,0,0],[offset,-.46,0],end*.72);
    for(const y of [-.034,-.429])orb(parent,m.ivory,[offset,y,0],[end,end*1.22,end]);
  }
}
function limb(root,m,role,s,leg) {
  const ox=role==='bone_golem', a=group(root), b=group(root), tip=group(root);
  const r=ox ? .117 : leg ? .066 : .054;
  bone(a,m,r,false);bone(b,m,r,true);
  if (ox) {
    for(const i of [-1,1]){
      for(const part of [a,b]) {
        curved(part,m.shade,[[i*.047,0,0],[i*.11,-.213,0],[i*.067,-.435,0]],.061);
      }
      horn(b,m.ivory,[[i*.083,-.286,.095],[i*.132,-.109,.124],[i*.194,.063,.052]],.07);
    }
    for (const y of [-.1,-.345])band(b,m.iron,y,.17,.08);
    band(b,m.gold,-.345,.174,.027);
    orb(tip,m.shade,[0,0,0],[.185,.2,.178]);
    for(let i=-1;i<=1;i++)orb(tip,m.bone,[i*.107,-.037,.112],[.081,.179,.126]);
    if(leg)tip.scale.set(1,.71,1.21);
  } else {
    rings(b,m.iron,[[-.399,.074,.078],[-.24,.088,.089],[-.148,.103,.108]]);
    for (const y of [-.399,-.149])band(b,m.gold,y,y<-.2 ? .08 : .108,.034);
    if (leg) {
      orb(b,m.bronze,[0,-.043,.069],[.091,.107,.041]);
      orb(tip,m.leather,[0,.005,.06],[.105,.081,.179]);
      orb(tip,m.iron,[0,.002,.149],[.107,.075,.115]);
    } else {
      orb(tip,m.ivory,[0,0,0],[.065,.078,.069]);
      for(let i=-1;i<=1;i++)orb(tip,m.bone,[i*.034,-.016,.044],[.016,.056,.036]);
    }
  }
  for (const part of [a,b,tip])combineStatic(part);
  const down=vec(0,-1,0);
  function segment(g,from,to) {
    const direction=to.clone().sub(from);
    g.position.copy(from);g.scale.y=direction.length()/.46;
    g.quaternion.setFromUnitVectors(down,direction.normalize());
  }
  // Two-bone IK keeps both the foot and the scythe grips planted.
  return (start,end)=>{
    const axis=end.clone().sub(start), d=axis.length(), l=ox?(leg ? .512 : .55):(leg ? .471 : .373);
    const pole=leg?vec(s*.17,0,1):vec(s*.57,-.32,-1);
    axis.normalize();
    pole.addScaledVector(axis,-pole.dot(axis)).normalize();
    const mid=start.clone().lerp(end,.5).addScaledVector(pole,sqrt(Math.max(0,l*l-d*d/4)));
    segment(a,start,mid);segment(b,mid,end);
    tip.position.copy(end);tip.rotation.y=s*.135;
  };
}

// A cape and a split skirt share the spine's yaw but swing independently
// at the hem. The back ornament keeps direction legible from behind.
function drape(parent,m,role) {
  const soldier=role==='skel_warrior', reaper=role==='reaper';
  const cloth=group(parent,0,.52,-.126);
  const hem=soldier?-.89:reaper?-1.297:-1.37;
  rings(cloth,m.cloth,[[hem,.364,.119,-.192],[-.629,.304,.109,-.123],[-.202,.303,.096,-.067],[.041,.282,.097,0]],.15,.14,48);
  for(const s of [-1,1]){
    curved(cloth,m.trim,[[s*.25,0,-.043],[s*.236,-.53,-.173],[s*.289,hem+.039,-.249]],.019);
    curved(cloth,m.gold,[[0,-.528,-.234],[s*.108,-.282,-.199],[0,-.138,-.152]],.019);
  }
  orb(cloth,m.glow,[0,-.293,-.208],[.041,.078,.023]);
  if(!soldier) {
    rings(cloth,m.dark,[[hem,reaper ? .422 : .326,.247,.089],[-.834,.25,.216,.117],[-.519,.21,.144,.13]],.107,.103,48);
    if(reaper)for(const s of [-1,1]){
      horn(cloth,m.trim,[[s*.23,-.447,.044],[s*.286,-.871,.112],[s*.408,-1.145,.075],[s*.49,-1.262,-.136]],.07);
      horn(cloth,m.glow,[[s*.314,-.966,.104],[s*.394,-1.186,.077],[s*.472,-1.277,-.104]],.02);
    }
    for (const s of [-1,1]) {
      const flap=group(cloth,s*.129,-.59,.249);
      flap.rotation.y=s*.479;
      const h=hem+.59;
      plate(flap,m.cloth,[[-.106,0],[.094,0],[.138,h*.817],[.072,h*.746],[0,h+.026],[-.118,h*.797]],.032,[0,0,.012]);
      curved(flap,m.trim,[[0,0,.048],[.012,h*.513,.071],[0,h+.06,.05]],.016);
    }
  }
  return combineStatic(cloth);
}

export function buildMinion(role) {
  const root = new T.Group(), m=colors(role);
  const ox=role==='bone_golem', soldier=role==='skel_warrior', mage=role==='skel_mage', reaper=role==='reaper';
  const hips=group(root), chest=group(hips);
  armor(hips,chest,m,role);
  // Merge only rigid clusters. Hinges, grips and cloth retain their own pivots.
  combineStatic(chest);
  combineStatic(hips,new Set([chest]));
  const head=group(chest,0,ox ? .809 : .832,ox ? .365 : .069);
  skull(head,m,role);combineStatic(head);
  head.scale.setScalar(ox?1.25:1.06);
  const cape=ox?null:drape(hips,m,role);
  const weapon=group(root), guard=group(root);
  if(soldier) { sword(weapon,m);shield(guard,m); }
  if(mage) { staff(weapon,m);orb(guard,m.glow,[0,.125,0],[.077,.085,.077]); }
  if(reaper)scythe(weapon,m);
  combineStatic(weapon);combineStatic(guard);
  const limbs=[-1,1].map(s=>({s,arm:limb(root,m,role,s,false),leg:mage||reaper?null:limb(root,m,role,s,true)}));
  root.traverse(obj=>{ if(obj.isMesh){obj.castShadow=true;obj.receiveShadow=true;} });

  function pose(state,k) {
    const walk=state==='walk', idle=state==='idle', stride=walk?sin(k*turn):0;
    const breath=idle?sin(k*turn):0, bounce=walk?Math.abs(cos(k*turn)):0;
    const hurt=state==='hit'?sin(PI*k):0, fall=state==='death'?k*k*(3-2*k):0;
    const wind=state==='attack'?[.23,.82,1,0,0,.04][Math.round(k*6)]:0;
    const hit=state==='attack'?[0,0,.04,1,.86,.28][Math.round(k*6)]:0;
    const twist=(soldier||reaper)?(.87*wind-1.04*hit):.23*(wind-hit);
    const lean=.082+(ox ? .067 : 0)+.05*bounce+.268*hit-.18*wind-.35*hurt+fall*1.23;
    const lift=(reaper ? .092 : 0)+(ox ? .025 : .045)*breath+.054*bounce-.118*hit;
    hips.position.set(.043*stride,(ox?1:.937)+lift-fall*(ox ? .71 : .717),.108*hit+.024*breath);
    chest.rotation.set(lean,twist-.204*stride,.055*stride+.155*hurt,'YXZ');
    head.rotation.set(-.197-.4*lean-.06*breath,-twist*.74+.152*stride,-.079*stride-.22*hurt,'YXZ');
    if(cape){
      cape.position.set(0,.52,-.126).applyQuaternion(chest.quaternion);
      cape.rotation.set((.07+.12*bounce+.023*breath)*(1-fall)+1.39*fall,twist*.21+stride*.133,-.038*stride);
    }
    const grip=(x,y,z)=>vec(x,y,z).add(hips.position);
    let hands;
    if (soldier) {
      weapon.position.copy(grip(-.424-.062*stride+.675*hit,.051+.668*wind+.186*hit+.04*breath,.303-.212*stride-.27*wind+.281*hit));
      weapon.rotation.set(1.97-2.326*wind-.488*hit+.103*stride,.038+.394*hit,-.316-.353*wind+.026*breath,'YXZ');
      guard.position.copy(grip(.349-.248*wind+.031*hit,.176+.123*wind+.189*hurt,.371+.148*stride-.356*hit));
      guard.rotation.set(-.157,.526+.773*hit-.354*wind,.079+.102*stride);
      hands=[weapon.position,guard.position];
    } else if (mage) {
      // Keep the staff head outside the skull at both diagonal facings.
      weapon.position.copy(grip(-.57+.075*hit,.118+.09*breath+.18*wind,.296+.051*stride+.34*hit));
      weapon.rotation.set(.112+.543*hit-.177*wind,.043,.267-.334*hit-.04*breath);
      guard.position.copy(grip(.342-.236*wind,.159+.075*breath+.222*wind+.183*hit,.356+.461*hit));
      guard.scale.setScalar(1+.81*wind-.83*hit);
      hands=[weapon.position,guard.position];
    } else if (reaper) {
      const ready=Math.max(0,1-wind-hit-fall);
      weapon.position.copy(grip(-.141-.263*wind+.192*hit-.071*ready,
        .415+.036*breath+.166*wind-.18*hit+.151*ready,.372+.133*hit-.065*ready));
      weapon.rotation.set(.046+.721*hit,.156-1.556*wind+1.09*hit,.482+.075*stride+.412*wind+.828*hit,'YXZ');
      hands=[.302,-.29].map(y=>vec(0,y,0).applyQuaternion(weapon.quaternion).add(weapon.position));
    } else {
      hands=[-1,1].map(s=>grip(s*(.659+.127*wind-.155*hit),-.352+.069*breath+1.096*wind-.264*hit,.316+.331*stride*s+.452*hit));
    }
    if (fall) {
      if (reaper) {
        weapon.rotation.z+=1.086*fall;
        weapon.position.y-=.422*fall;
        hands=[.302,-.29].map(y=>vec(0,y,0).applyQuaternion(weapon.quaternion).add(weapon.position));
      } else {
        weapon.rotation.x+=(PI/2-weapon.rotation.x)*fall;
        weapon.rotation.order='YXZ';
        weapon.rotation.y+=(mage ? .51 : -.82)*fall;
        guard.rotation.x+=1.36*fall;
        guard.scale.setScalar(1-fall*.725);
        for (const h of hands) { h.z+=(mage ? .143 : .251)*fall; h.y=Math.max(h.y,.151); }
      }
    }
    for (const [i,{s,leg,arm}] of limbs.entries()) {
      const shoulder=vec(s*(ox ? .433 : .272),ox ? .57 : .499,0).applyQuaternion(chest.quaternion).add(hips.position);
      arm(shoulder,hands[i]);
      if(!leg)continue;
      const hip=grip(s*(ox ? .233 : .14),0,0);
      const strideLift=walk?Math.max(0,s*cos(k*turn))*.151:0;
      const foot=vec(s*(ox ? .323 : .209),(ox ? .148 : .081)+strideLift,s*(.098-stride*.33+hit*.188)-.593*fall);
      leg(hip,foot);
    }
  }
  return {root,pose};
}
