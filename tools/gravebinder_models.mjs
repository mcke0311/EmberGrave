// Gravebinder turntable sculpts. Dimensions are in metres in the bind pose.
// Bones, loose cloth and weapon grips are separate moving assemblies.
import {T,TAU,arc,mix,vec,joint,mirror,sides,bend,motion,sculpt,swatch,ink,enamel,
  bone,weathered,iron,leather,mail,linen,sinew,steel,edge,bronze,dark,ivory} from './summon_sculpt.mjs';
const {sin,cos,PI,abs}=Math;
const red=swatch(4,'#ffeddf'),rot=swatch(5,'#edffdc'),black=swatch(6,'#d5e2ff',0,.8,.965);
const rust=swatch(1,'#ab816c',.25),planks=swatch(15),pitch=ink('#0b0909');
const ember=enamel('#ff4b14',1.8),venom=enamel('#7bdb44',1.47),wisp=enamel('#84cfc1',1.2);
const honed=enamel('#a2c7bc',.77);

// The zygomatic arch, lower jaw and teeth are separate from the vault.
// A recessed face stays legible when the skull is only nine pixels wide.
function skull(m,light=null) {
  m.loft(bone,[[-.046,.057,.069,-.018],[-.011,.1,.096,-.024],[.04,.11,.109,-.019],
    [.084,.106,.11,-.014],[.115,.089,.093,-.014],[.134,.058,.061,-.023],[.144,.002,.003,-.02]],20);
  m.loft(weathered,[[-.075,.049,.042,.067],[-.056,.068,.055,.052],[-.033,.093,.074,.028],[.023,.096,.094,.013]],16);
  m.oval(pitch,[0,-.084,.072],[.064,.03,.044]);
  for(const s of sides){
    m.oval(dark,[s*.049,.002,.091],[.042,.039,.024],12,8,s*.18);
    m.sweep(bone,mirror(s,[[.003,.022,.097,.014],[.038,.04,.101,.016],[.079,.04,.081,.015],[.102,.014,.037,.01]]));
    m.sweep(bone,mirror(s,[[.025,-.046,.097,.013],[.083,-.031,.081,.017],[.104,-.008,.039,.012],[.096,.002,-.012,.01]]));
    m.sweep(weathered,mirror(s,[[.086,-.013,.026,.013],[.073,-.086,.042,.014],[.042,-.116,.088,.015],[0,-.119,.096,.013]]));
    if(light)m.oval(light,[s*.046,-.005,.114],[.015,.013,.007],8,5);
  }
  m.sweep(pitch,[[0,-.056,.109,.021,.009],[0,-.042,.113,.016,.009],[0,.004,.106,.003,.006]],8,[1,0,0]);
  for(let i=-4;i<=4;i++){
    const z=.108-.0021*i*i;
    m.oval(ivory,[i*.013,-.071,z],[.006,.014+.002*sin(i*7),.009],6,4);
    if(i!==2)m.oval(bone,[i*.012,-.102,z],[.005,.012,.008],6,4);
  }
}

function ribcage(m,golem) {
  const scale=golem?1.65:1;
  // Open spaces between the ribs, and an irregular run of vertebrae.
  for(let i=0;i<14;i++) {
    const y=.052*i-.034,z=-.087-.03*sin(i*.36)+.09*Math.max(0,i-10)/3;
    m.oval(i%3?bone:weathered,[0,y,z*scale],[.047*scale,.031,.045*scale]);
    m.sweep(weathered,[[0,y,z*scale,.032],[0,y+.01,(z-.069)*scale,.022],[0,y+.032,(z-.102)*scale,.004]]);
  }
  if(golem){
    m.loft(sinew,[[-.16,.17,.16],[-.031,.24,.195],[.234,.282,.24],[.48,.362,.281],[.676,.267,.242],[.777,.076,.1]]);
    // Coals in the gaps between the binding tendons.
    for(let i=-1;i<2;i++)m.sweep(i?ember:rust,[[.035*i,.098,.234,.009],[.063*i,.241,.26,.023],[.026*i,.442,.292,.007]]);
  }
  for(const s of sides){
    for(let i=0;i<8;i++) {
      const y=.118+.057*i,w=(.182+.047*sin(.54*i)-.026*(i===7))*scale;
      const a=.011+.001*i,r=golem?a*2.06:a;
      const front=.134*scale+.023*sin(i*.44);
      const tip=(.028+.042*Math.max(0,4-i))*scale;
      m.sweep(i%3?bone:weathered,mirror(s,[
        [.023,y+.075,-.114*scale,r],[w*.7,y+.061,-.126*scale,r*1.13],
        [w,y+.021,-.017,r*1.23],[w*.92,y-.024,.079*scale,r*1.03],
        [Math.max(tip,w*.54),y-.047,front,r],[tip,y-.031,front+.016,(i<3?.41:.83)*r]
      ]),8);
    }
    m.sweep(bone,mirror(s,[[0,.514,.119*scale,.022*scale],[.127*scale,.57,.102*scale,.021*scale],
      [.216*scale,.557,.076,.027*scale],[.236*scale,.544,-.037,.024*scale]]));
    m.sweep(weathered,mirror(s,[[.074*scale,.532,-.137*scale,.039],[.147*scale,.454,-.115*scale,.082,.027],
      [.126*scale,.277,-.121*scale,.017]]),8,[1,0,0]);
  }
  m.sweep(bone,[[0,.553,.121*scale,.041*scale,.021],[0,.455,.165*scale,.038*scale,.016],
    [0,.265,.168*scale,.017*scale,.016],[0,.202,.149*scale,.004,.013]],8,[1,0,0]);
  m.sweep(weathered,[[0,.544,-.061,.043*scale],[0,.63,.025,.048*scale],[0,.698,golem?.292:.093,.046*scale]]);
}

// Cloth follows an open arc so the face is actually inside the cowl.
// Separate torn lengths break up the hem from every direction.
function hood(m,cloth,tall) {
  const rows=[[-.215,.205,.198,.017,.81],[-.108,.169,.159,-.02,1.04],[-.02,.154,.172,-.029,1.05],
    [.073,.159,.161,-.022,.93],[.143,.132,.153,-.019,.51],[.179,.082,.139,-.014,.11],
    [tall?.25:.202,.006,.015,tall?-.091:-.021,.01]];
  function fold(u,j) {
    const [y,w,d,z,gap]=rows[j],angle=gap+u*(TAU-2*gap);
    const r=1+.093*sin(angle*8+.27*j)+.04*cos(13*angle);
    return [w*r*sin(angle),y+.012*cos(angle*6),d*r*cos(angle)+z+.045*cos(angle)];
  }
  m.patch(42,rows.length-1,cloth,(u,v,i,j)=>[...fold(u,j),u,v,.82+.18*cos(44*u)]);
  for(const u of [0,1]){
    m.cord(cloth===black?iron:linen,rows.map((_,j)=>fold(u,j)),.009);
    m.sweep(cloth,rows.map((_,j)=>[...fold(u,j),.019+.008*sin(j)]));
  }
  m.oval(pitch,[0,.02,-.039],[.143,.176,.11],18,12);
}

function shreds(m,cloth,top,length,rx,rz,start,end,count,trail) {
  const sample=(a,t,l,offset)=>{
    const wave=.081*sin(a*9+t*2)+.045*cos(a*16-t);
    const r=(1+wave)*(.81+.41*t)+offset;
    return [sin(a+.08*t)*rx*r,top-t*l,rz*r*cos(a)+offset*.04-trail*t*t];
  };
  for(let i=0;i<count;i++){
    const a=mix(start,end,i/count),span=(end-start)/count;
    const long=length*(.84+.105*sin(i*6.98)+.09*cos(3.81*i));
    m.patch(5,9,i%7===2?black:cloth,(u,t,j)=>{
      const l=long*(1-(.055+.044*sin(i*1.17))*abs(u-.44)-.032*cos(j*4.4+i));
      const angle=a+span*((u-.5)*(1.51-.63*t**4)+.5+.21*t*sin(i*17)+.163*sin(6*t+i));
      const p=sample(angle,t,l,.03*sin(5.3*u+i));
      return [...p,(u+i%3)/3,1-t,.88+.23*sin(5.3*u+i)];
    });
    if(i%3!==0)m.sweep(cloth,arc(8,t=>[...sample(a+.2*span,t,long*1.068,.027),.008*(1-.94*t)]),4);
  }
}

function bindings(m,y,r,d,mat=leather) {
  for(const s of sides)m.loft(mat,[[y+s*.024-.019,r,d],[y+s*.024+.019,r,d]],16,
    ([x,b,z,u,v])=>[x,b+.012*sin(u*TAU+s),z,u,v]);
}

function chain(m,points,r=.017) {
  const path=new T.CatmullRomCurve3(points.map(p=>vec(...p)));
  const count=Math.ceil(path.getLength()/(r*1.69));
  for(let i=0;i<=count;i++){
    const k=i/count,p=path.getPointAt(k),t=path.getTangentAt(k);
    const b=vec(...(i%2?[0,0,1]:[0,1,.1])).projectOnPlane(t).normalize();
    m.cord(i%4?iron:steel,arc(8,u=>p.clone().addScaledVector(t,r*1.33*cos(u*TAU))
      .addScaledVector(b,r*.82*sin(u*TAU)).toArray()),r*.286,4);
  }
}

function sword(m) {
  m.sweep(leather,[[0,-.198,0,.025],[0,.166,0,.028]]);
  m.loft(iron,[[-.239,.027,.026],[-.212,.056,.037],[-.171,.046,.035],[-.151,.023,.02]],8);
  m.sweep(rust,[[-.192,.117,0,.013],[-.157,.144,0,.023],[0,.152,0,.035],
    [.125,.154,0,.023],[.173,.192,0,.014]],9);
  // A proper bevel on both sides. The nicks interrupt only the cutting edge.
  const rows=[[.169,.067],[.261,.066],[.278,.054],[.282,.067],[.47,.059],[.493,.042],
    [.502,.055],[.629,.049],[.664,.045],[.682,.035],[.694,.038],[.85,.0001]];
  for(const s of sides)for(const side of sides){
    m.patch(5,rows.length-1,u=>u>.81?edge:u<.3?iron:steel,(u,v,i,j)=>{
      const [y,w]=rows[j],width=side===1?w:Math.min(.067,.072-.031*v**2);
      return [side*width*u*(j===rows.length-1?.008:1),y,s*(.006+.013*(1-u))*(1-.55*v),u,v];
    });
    m.oval(bronze,[s*.125,.152,.019],[.008,.01,.006]);
  }
}
function shield(m) {
  // Shattered kite shield. The planks bow away from the iron centre boss.
  const rows=[[-.416,.006],[-.307,.114],[-.082,.219],[.214,.274],[.252,.253],[.306,.064],[.318,.004]];
  const point=(x,y)=>[x,y,.133-.92*x*x];
  m.patch(24,rows.length-1,planks,(u,v,i,j)=>{
    const [y,w]=rows[j],x=(2*u-1)*w;
    return [...point(x,y+(j===1?.021*sin(14*i):0)),u,(y+.42)/.75];
  });
  for(const s of sides) {
    m.sweep(iron,rows.map(([y,w])=>[...point(s*w,y),.026]));
    m.sweep(steel,rows.map(([y,w])=>[s*w,y,.154-.92*w*w,.006]));
    m.sweep(iron,[[0,.056,.143,.039],[s*.104,.063,.141,.026],[s*.226,.107,.092,.014]]);
    for(const i of [1,2,3,4]) {
      const [y,w]=rows[i];
      m.oval(bronze,[s*w,y,.153-.92*w*w],[.011,.012,.009]);
    }
    m.cord(leather,[[s*.086,-.077,.117],[s*.037,.012,-.012],[s*.086,.092,.117]],.015);
  }
  m.sweep(iron,[[0,-.353,.136,.018],[0,.055,.138,.037],[0,.29,.139,.019]]);
  m.oval(bronze,[0,.052,.151],[.092,.092,.031],14,6);
  m.oval(iron,[0,.052,.179],[.081,.081,.055],14,7);
  m.sweep(steel,[[0,.052,.213,.031],[0,.052,.29,.001]]);
}

function staff(m) {
  // A crooked branch and a poison censer lashed together with cloth.
  m.sweep(swatch(12,'#a99983'),[[.022,-1.121,.023,.014],[-.034,-.741,0,.032],
    [.012,-.444,0,.031],[0,-.128,0,.035],[0,.185,0,.031],[-.038,.423,0,.042],[.025,.691,0,.051],
    [0,.816,0,.042],[-.056,.908,.033,.026]],9);
  bindings(m,.761,.064,.059,linen);
  bindings(m,-.085,.038,.038);
  for(const s of sides) {
    m.sweep(weathered,mirror(s,[[0,.677,0,.039],[.09,.811,0,.03],[.116,.939,.02,.024],[.097,1.043,.032,.007]]));
    m.sweep(bone,mirror(s,[[.088,.809,0,.018],[.167,.924,-.032,.021],[.176,1.084,-.018,.011],[.151,1.159,.029,.001]]));
    m.sweep(iron,mirror(s,[[0,.771,0,.019],[.093,.853,.09,.016],[.11,.96,.063,.009],[.05,1.01,.039,.006]]));
    m.sweep(rot,mirror(s,[[.103,.824,0,.036],[.118,.679,-.057,.039],[.089,.578,-.093,.02],[.163,.44+s*.084,-.192,.002]]),6,[1,0,0]);
  }
  m.oval(venom,[0,.94,.016],[.079,.081,.067],11,8);
  m.sweep(venom,[[0,.938,0,.069],[-.016,1.017,0,.034],[.032,1.116,0,.012],[.01,1.21,0,.001]]);
  chain(m,[[.13,.915,0],[.186,.753,.005],[.167,.612,.041]],.014);
  m.oval(bronze,[.167,.605,.041],[.028,.043,.025]);
}

function scythe(m) {
  m.sweep(leather,[[.037,-1.116,0,.023],[0,-.38,0,.032],[0,.408,0,.034],[-.045,.78,0,.034],[0,1.024,0,.043]]);
  for(const y of [-1.09,-.376,.291,.96])bindings(m,y,.04,.042,y===.96?rust:iron);
  m.sweep(iron,[[0,1.016,0,.043],[-.09,1.017,0,.034],[-.191,.941,0,.001]]);
  // Pitted spine of the blade, tapering to bare silver at the inner bevel.
  for(const s of sides) {
    m.patch(33,6,(u,v)=>v<.22?honed:v<.4?steel:v>.98?rust:iron,(u,v,i)=>{
      const a=1.44*u,r=1.023-.031*u;
      const width=(.188+.07*sin(3.1*u))*(1-u**2);
      const nick=v===0&&(i===4||i===15||i===22)?.021:0;
      const l=r+width*(v-.54)+nick;
      return [l*sin(a),-.033+l*cos(a)+.069*u,s*.023*sin(PI*.83*v)*(1-.91*u),u,v];
    });
    m.oval(iron,[0,.968,.03*s],[.071,.103,.027]);
    for(const y of [.928,1.019])m.oval(bronze,[0,y,.055*s],[.014,.014,.009]);
  }
  chain(m,[[-.005,.87,.012],[.121,.753,.042],[.194,.91,.029]],.016);
  m.sweep(red,[[-.016,.848,-.031,.035],[-.125,.712,-.055,.045],[-.107,.617,-.076,.019],[-.192,.51,-.123,.002]]);
}

function pauldron(m,s) {
  // One heavy, repaired spaulder on the shield arm. Leave the other bare.
  for(let j=0;j<3;j++){
    const h=.438+.061*j,r=.13+.013*j;
    const seam=(p,a,v)=>[s*(.24+(1-v)*.054)+p[0],p[1]-.022*cos(a)+.009*sin(3*a),p[2],p[3],p[4]];
    m.loft(j===0?mail:iron,[[h,r,.157],[h+.079,r*.97,.15],[h+.141,r*.42,.081],[h+.147,.003,.004]],16,seam);
    m.loft(j===0?leather:steel,[[h,r+.005,.164],[h+.012,r+.004,.163]],16,
      (p,a)=>seam(p,a,0));
    for(const i of [-1,0,1])m.oval(bronze,[s*(.301+i*.062),h+.005,.155-.019*abs(i)],[.011,.011,.011]);
  }
}

function golemShell(parent,surface) {
  // An ossuary held together by tendons. The largest slab is on the left.
  // Trapped skulls face out from under the fused ribs on each shoulder.
  sculpt(parent,surface,'Scapulae and ribs',m=>{
    for(const s of sides){
      const high=s<0?.117:-.039;
      m.oval(sinew,[s*.401,.537,.006],[.242,.241+high,.296],16,12);
      for(let j=0;j<6;j++){
        const z=.218-.089*j,x=.32+.071*sin(.6*j),y=.64+high+.055*sin(.784*j);
        m.sweep(j%3===1?weathered:bone,mirror(s,[[x-.116,y-.039,z,.061],[x,y+.073,z-.013,.075],
          [x+.098,y+.087,z-.026,.061],[x+.202,y+.025,z-.022,.041],[x+.278,y-.125,z+.009,.019],
          [x+.311,y-.196,z+.021,.002]]),8);
      }
      for(let i=0;i<3;i++) {
        const a=.339+i*.037,z=-.228+i*.14,b=.619+high+.07*sin(i*2);
        m.sweep(i===1?bone:weathered,mirror(s,[[a,b,z,.093],[a+.105,b+.201,z-.071,.069],
          [a+.146,b+.309,z-.149,.038],[a+.228,b+.4-.069*i,z-.197,.002]]),9);
      }
      chain(m,mirror(s,[[.373,.627,.277],[.42,.392,.326],[.559,.302,.152],[.67,.47,-.122]]),.027);
      m.sweep(sinew,mirror(s,[[.071,.103,.206,.023],[.207,.218,.247,.039],[.316,.331,.214,.029],[.392,.423,.231,.018]]));
    }
    for(let i=0;i<7;i++) {
      const y=.112+i*.108,z=-.209-.063*sin(i*.62);
      m.sweep(i%3?bone:weathered,[[0,y-.056,z,.089],[0,y+.051,z-.093,.082],[0,y+.132,z-.155,.051],
        [.053*sin(i*2),y+.202+.021*i,z-.228,.003]]);
    }
  });
  for(const [i,[x,y,z,yaw]] of [[-.399,.608,.271,-.75],[.458,.532,.26,.8],[.033,.804,-.051,.264],
    [-.291,.542,-.231,-2.61],[.254,.488,-.237,2.48]].entries()){
    const head=joint(parent,x,y,z);
    head.rotation.set(.067*i-.32,yaw,.117*i-.31);
    head.scale.setScalar(i===2?.84:.97);
    sculpt(head,surface,'Bound skull',m=>skull(m));
  }
}

// Limbs are modeled down the Y axis. Joint flares and paired lower bones
// preserve negative space behind the wrists and shins.
function longBone(m,x,z,r,curve=0) {
  m.sweep(bone,[[x,0,z,r],[x,-.027,z,r*1.24],[x,-.081,z,r*.7],[x+curve,-.218,z-.015,r*.59],
    [x,-.376,z,r*.7],[x,-.431,z,r*1.21],[x,-.46,z,r*.9]]);
  for(const y of [-.018,-.441])for(const side of sides)
    m.oval(weathered,[x+side*r*.43,y,z],[r*.71,r*.81,r*.91],8,5);
}

function extremity(m,s,leg,golem,grip) {
  if(golem) {
    m.oval(sinew,[0,0,0],[.153,.129,.153]);
    for(let i=-2;i<=2;i++){
      const x=i*.067,z=.177-.029*abs(i),y=-.248+.033*abs(i+.4);
      if(leg){
        m.sweep(bone,[[x*.65,.076,-.039,.063],[x,.007,.027,.049],[x*1.07,-.077,z,.042],
          [x*1.11,-.12,z+.079,.022],[x*1.12,-.138,z+.114,.003]]);
      }else{
        m.sweep(i%2?weathered:bone,[[x*.7,.084,.019,.049],[x,-.013,.076,.052],[x*1.1,y*.57,.124,.043],
          [x,y,.087,.029],[x*.93,y-.036,-.017,.006]]);
        m.oval(bone,[x,-.067,.112],[.049,.041,.036]);
      }
    }
    if(!leg)m.sweep(weathered,mirror(-s,[[.088,.054,0,.073],[.176,-.054,-.059,.051],[.146,-.161,-.035,.024],[.112,-.201,.029,.003]]));
  }else if(leg) {
    m.oval(weathered,[0,-.021,-.022],[.048,.046,.074]);
    for(let i=-2;i<=2;i++){
      const z=.201-.012*abs(i);
      m.sweep(bone,[[.013*i,0,.012,.018],[.02*i,-.021,.078,.013],[.027*i,-.042,z-.047,.012],
        [.03*i,-.05,z,.014],[.031*i,-.061,z+.016,.007]],6);
    }
    m.sweep(leather,[[0,-.049,-.065,.056,.015],[0,-.052,.06,.064,.012],[0,-.057,.17,.077,.012]],7,[1,0,0]);
    m.loft(leather,[[-.041,.069,.039,.101],[-.006,.059,.026,.087]],12);
  }else{
    m.oval(weathered,[0,0,-.017],[.047,.066,.034]);
    for(let i=0;i<4;i++){
      const y=i*.026-.047;
      m.sweep(bone,grip?[[0,y,-.021,.013],[s*.042,y,.013,.013],[s*.028,y,.049,.012],[-s*.027,y-.008,.041,.009]]:
        [[s*(y-.013),0,.007,.013],[s*y*1.39,.015,.085,.012],[s*y*1.57,.054,.138,.009],[s*y*1.52,.079,.13,.004]],6);
    }
    m.sweep(ivory,[[-s*.017,.019,-.031,.016],[-s*.055,.053,.014,.015],[-s*.026,.041,.054,.009]]);
  }
}

function limb(root,surface,role,s,leg) {
  const golem=role==='bone_golem',wizard=role==='skel_mage',a=joint(root),b=joint(root),tip=joint(root);
  const r=leg?.053:.041;
  for(const part of [a,b])sculpt(part,surface,part===a?'Upper limb':'Lower limb',m=>{
    if(golem) {
      const w=leg?.126:part===a?.111:.15;
      m.loft(sinew,[[-.463,w*.86,w*.81],[-.281,w,w*.94],[-.081,w*.94,w],[-.019,.084,.076]]);
      for(let j=0;j<7;j++)longBone(m,w*.85*sin(j*TAU/7),w*.83*cos(j*TAU/7),.049+.009*sin(7*j),.018*cos(j));
      bindings(m,-.359,w+.047,w+.04,iron);
      bindings(m,-.135,w+.044,w+.032,leather);
      for(let i=0;i<3;i++){
        const z=.086-i*.085,y=-.282+.034*i;
        m.sweep(i===2?weathered:bone,mirror(s,[[w*.71,y-.09,z,.051],[w+.068,y+.01,z,.037],
          [w+.096,y+.105,z+.02,.021],[w+.14,y+.164,z-.027,.003]]));
      }
    }else if(part===a) {
      longBone(m,0,0,r,.012*s);
      if(!leg&&role!=='skel_warrior'){
        m.loft(wizard?rot:black,[[-.288,.081,.083],[-.161,.073,.074],[-.041,.089,.084],[.017,.063,.06]],18);
        bindings(m,-.24,.082,.079,wizard?linen:leather);
      }
    }else{
      longBone(m,-s*.017,.01,r*.74);
      longBone(m,s*.027,-.024,r*.49,s*.011);
      bindings(m,-.355,leg?.061:.05,leg?.049:.046,wizard?linen:leather);
      if(leg){
        m.oval(bone,[0,-.016,.049],[.042,.057,.023]);
        bindings(m,-.119,.063,.054);
      }
      if(!leg&&role==='skel_warrior'){
        m.loft(iron,[[-.364,.054,.057],[-.155,.075,.074],[-.135,.079,.078]],12);
        m.loft(steel,[[-.161,.08,.079],[-.147,.079,.079]],12);
      }
    }
  });
  sculpt(tip,surface,leg?'Foot':'Hand',m=>extremity(m,s,leg,golem,!wizard||s<0));
  return (from,to,rotation)=>{
    const l=golem?(leg?.518:.558):(leg?.473:.369);
    bend(a,b,from,to,leg?vec(s*.215,0,1):vec(s*.43,-.43,-1),l,l,.46);
    tip.position.copy(to);
    if(rotation)tip.quaternion.copy(rotation);
    else tip.rotation.set(0,s*.152,0);
  };
}

function trunk(hips,chest,head,surface,role) {
  const golem=role==='bone_golem',warrior=role==='skel_warrior',mage=role==='skel_mage',reaper=role==='reaper';
  const cloth=warrior||golem?red:mage?rot:black;
  sculpt(hips,surface,'Pelvis and belt',m=>{
    for(const s of sides){
      m.sweep(weathered,mirror(s,[[.039,-.062,.072,.029],[.134,-.021,.012,.05],[.178,.071,-.035,.072,.092],
        [.146,.121,-.083,.043],[.074,.119,-.106,.037],[.016,.041,-.091,.045]]));
      m.sweep(bone,mirror(s,[[0,-.071,.078,.022],[.061,-.081,.093,.023],[.141,-.04,.02,.026]]));
    }
    m.loft(leather,[[.017,.214,.152],[.096,.227,.158]],20);
    m.oval(rust,[.016,.062,.158],[.061,.047,.013]);
    m.oval(bronze,[.016,.062,.171],[.025,.029,.006]);
    shreds(m,cloth,.05,golem?.458:warrior?.41:.628,.213,.157,-.65,.76,6,0);
    chain(m,[[-.216,.061,0],[-.116,-.066,.131],[.011,-.101,.165],[.204,.037,.087]]);
  });
  sculpt(chest,surface,'Thorax',m=>{
    ribcage(m,golem);
    if(golem)return;
    if(warrior) {
      pauldron(m,1);
      m.ribbon(leather,[[[-.216,.553,.082],[-.166,.581,.102]],[[-.123,.417,.161],[-.063,.448,.165]],
        [[-.039,.321,.19],[.022,.351,.19]],[[.123,.051,.144],[.178,.089,.121]]]);
      m.oval(bronze,[-.082,.428,.174],[.024,.022,.009]);
    }else{
      for(const s of sides){
        m.sweep(cloth,mirror(s,[[.116,.605,-.056,.142],[.209,.568,0,.152],[.277,.411,.023,.102],[.288,.327,-.01,.009]]));
        for(let i=0;i<3;i++)m.sweep(i===2?linen:weathered,mirror(s,[
          [.113,.573-i*.061,.167,.017],[.184,.571-i*.047,.142,.021],[.247,.576-i*.055,.096,.014],[.321,.527-i*.035,.052,.006]]));
      }
      chain(m,[[-.222,.571,.118],[0,.327,.204],[.219,.571,.12]]);
    }
    m.loft(cloth,[[.48,.164,.161,.025],[.546,.262,.185,.003],[.62,.188,.173,.043],[.681,.115,.102,.047]],28,
      ([x,y,z,u,v],a)=>[x,y+.034*sin(3*a+v),z+.016*sin(7*a),u,v]);
  });
  if(golem)golemShell(chest,surface);
  sculpt(head,surface,'Deaths head',m=>{
    skull(m,mage?venom:reaper?wisp:ember);
    if(mage||reaper)hood(m,cloth,reaper);
    if(golem)for(const s of sides){
      m.sweep(weathered,mirror(s,[[.073,.059,-.037,.051],[.139,.072,-.034,.046],[.179,.117,-.086,.032],
        [.181,.211,-.151,.017],[.15,.251,-.168,.001]]));
      m.sweep(ivory,mirror(s,[[.061,-.05,.085,.016],[.068,-.119,.109,.015],[.053,-.194,.143,.001]]));
    }
  });
  if(golem)head.scale.set(1.53,1.76,1.76);
  if(mage||reaper) {
    // A little reflected light under the cowl keeps the sockets and cheek
    // bones distinct in a crypt, including the side views.
    const glow=new T.PointLight(mage?'#b4d779':'#83cdc2',.038,.43);
    glow.position.set(0,-.061,.25);
    head.add(glow);
  }
  const cape=joint(hips);
  sculpt(cape,surface,'Torn burial cloth',m=>{
    shreds(m,cloth,.044,warrior?.866:golem?.942:1.496,golem?.445:.318,golem?.32:.205,
      warrior||golem?1.76:1.21,TAU-(warrior||golem?1.42:1.21),warrior?11:19,reaper?.353:.153);
    if(mage||reaper)shreds(m,cloth,-.431,1,.289,.211,-1.54,1.54,14,.028);
    if(!golem){
      m.cord(leather,[[-.26,.009,-.067],[-.126,-.124,-.186],[.051,-.206,-.217],[.247,-.351,-.127]],.023);
      m.oval(iron,[0,-.178,-.215],[.046,.05,.017]);
    }
  });
  return cape;
}

export function buildMinion(role,surface) {
  const root=new T.Group(),hips=joint(root),chest=joint(hips),head=joint(chest);
  const golem=role==='bone_golem',warrior=role==='skel_warrior',mage=role==='skel_mage',reaper=role==='reaper';
  const cape=trunk(hips,chest,head,surface,role);
  const weapon=joint(root),guard=joint(root);
  if(!golem)sculpt(weapon,surface,role+' weapon',warrior?sword:mage?staff:scythe);
  if(warrior)sculpt(guard,surface,'Kite shield',shield);
  if(mage)sculpt(guard,surface,'Rot fire',m=>{
    for(const s of sides)m.sweep(venom,mirror(s,[[0,.08,.065,.025],[.026,.124,.055,.032],[.006,.162,.044,.009],[.018,.196,.07,.001]]));
  });
  const limbs=sides.map(s=>({s,arm:limb(root,surface,role,s,false),leg:reaper?null:limb(root,surface,role,s,true)}));

  function pose(state,t) {
    const {stride,pass,breath,watch,wind,hit,hurt,fall}=motion(state,t);
    // The lead hand sits on -X. Wind its shoulder back before driving it forward.
    const swing=warrior||reaper,twist=swing?.91*hit-.68*wind:.25*wind-.21*hit;
    const lean=(golem?.293:mage?.22:.134)+.065*abs(pass)+(golem?.52:.22)*hit-.176*wind-.33*hurt;
    const lift=(reaper?.097:.012)+(reaper?.047:.019)*breath+.043*abs(pass)-(golem?.203:.09)*hit;
    hips.position.set(.047*stride,mix((golem?.963:.909)+lift,golem?.316:.191,fall),.119*hit+.017*breath-.273*fall);
    chest.rotation.set(mix(lean,1.37,fall),twist-.212*stride+(warrior?-.17:.043),.064*stride+.145*hurt-.13*fall,'YXZ');
    head.position.set(0,golem?.632:.731,golem?.388:mage||reaper?.205:.123);
    head.rotation.set((mage||reaper?-.292:-.17)-.58*lean-.057*breath-.087*fall,-twist*.79+.153*stride-.11*watch+(warrior?.175:0),
      -.073*stride-.264*hurt+(mage?.114:0),'YXZ');
    cape.position.set(0,.542,0).applyQuaternion(chest.quaternion);
    cape.rotation.set(mix(.059+.09*abs(pass)+.041*breath+.093*wind,1.29,fall),twist*.29+stride*.14,-.058*stride);
    const grip=(x,y,z)=>vec(x,y,z).add(hips.position);
    let hands;
    if(warrior) {
      weapon.position.copy(grip(-.39-.061*stride+.612*hit,.038+.625*wind+.198*hit+.019*breath,.304-.197*stride-.322*wind+.289*hit));
      weapon.rotation.set(2.119-2.501*wind-.586*hit+.083*stride,.062+.366*hit,-.27-.394*wind+.049*breath,'YXZ');
      guard.position.copy(grip(.306-.213*wind+.052*hit,.177+.106*wind+.216*hurt,.429+.113*stride-.305*hit));
      guard.rotation.set(-.098,.454+.856*hit-.362*wind,.124+.064*stride);
      hands=[weapon.position,guard.position];
    }else if(mage) {
      weapon.position.copy(grip(-.522+.049*hit,.157+.039*breath+.153*wind,.322+.062*stride+.295*hit));
      weapon.rotation.set(.045+.573*hit-.168*wind,.047,.197-.253*hit-.039*breath);
      guard.position.copy(grip(.336-.235*wind,.139+.053*breath+.213*wind+.164*hit,.361+.442*hit));
      guard.scale.setScalar((1+1.11*wind-.9*hit)*(1-fall));
      hands=[weapon.position,guard.position];
    }else if(reaper) {
      weapon.position.copy(grip(-.338-.063*wind+.315*hit,.437+.026*breath+.138*wind-.16*hit,.379+.173*hit));
      weapon.rotation.set(.101+.474*hit,-.287-1.087*wind+1.484*hit,.205+.062*stride+.64*wind+1.121*hit,'YXZ');
      weapon.rotation.z+=1.201*fall;
      weapon.position.y-=.384*fall;
      hands=[.31,-.287].map(y=>vec(0,y,0).applyQuaternion(weapon.quaternion).add(weapon.position));
    }else {
      hands=sides.map(s=>grip(s*(.653+.11*wind-.198*hit),-.392+.04*breath+1.194*wind-.087*hit,.465+.343*stride*s+.512*hit+.115*s*(1-hit)));
    }
    if(fall&&!reaper) {
      weapon.rotation.x=mix(weapon.rotation.x,PI/2,fall);
      weapon.rotation.y+=(mage?.56:-.785)*fall;
      guard.rotation.x+=1.435*fall;
      for(const h of hands){h.z+=.227*fall;h.y=Math.max(h.y-.124*fall,golem?.244:.103);}
    }
    for(const [i,{s,arm,leg}] of limbs.entries()){
      const shoulder=vec(s*(golem?.423:.235),.536,0).applyQuaternion(chest.quaternion).add(hips.position);
      arm(shoulder,hands[i],reaper||i===0&&!golem?weapon.quaternion:null);
      if(!leg)continue;
      const foot=vec(s*(golem?.317:.176),(golem?.14:.069)+Math.max(0,s*pass)*.142,
        s*(.112-stride*.357+hit*.172)-.538*fall);
      leg(grip(s*(golem?.223:.133),0,0),foot);
    }
  }
  return {root,pose};
}
