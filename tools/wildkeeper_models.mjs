// Companions are distinct from Wildshape player forms. All ground contacts
// are relative to the same origin used by the eight turntable cameras.
import {T,TAU,arc,mix,ease,vec,joint,mirror,sides,align,bend,motion,sculpt,swatch,ink,enamel,
  bone,weathered,leather,bark,moss,bronze,dark,ivory,horn,tuft} from './summon_sculpt.mjs';
const {sin,cos,PI,abs,sqrt,max}=Math;
const eye=enamel('#ff992f',1.05),nose=ink('#211c1d',.03,.58),mouth=ink('#3e1716'),tongue=ink('#923f3b');
const silver=swatch(8,'#d1e2f5'),pale=swatch(8,'#e0dcce',0,.92,.73),soot=swatch(10,'#b6bfd1');
const umber=swatch(9,'#e1dbd7'),rust=swatch(9,'#c5a690'),bristle=swatch(10),gold=swatch(9,'#ffdfac',0,.84,.79);
const thorn=swatch(12,'#dec59e'),claw=ink('#806748',.06,.58);
const beast={
  // Body sections run from rump to neck. Z, centre height and side/vertical radii.
  wolf:{fur:silver,chest:pale,back:soot,coat:['#585555','#918982','#b8ac9a','#393638'],
    hip:.747,shoulder:.772,stance:.168,paw:.066,reach:.415,
    body:[[-.742,.732,.032,.046],[-.708,.736,.127,.124],[-.591,.744,.211,.215],
      [-.447,.747,.234,.229],[-.222,.781,.176,.181],[-.06,.758,.202,.207],[.182,.723,.236,.269],
      [.39,.753,.248,.298],[.512,.793,.217,.274],[.634,.828,.182,.213],[.728,.852,.114,.165]]},
  boar:{fur:bristle,chest:rust,back:soot,coat:['#49342b','#7c5b41','#927051','#211d1d'],
    hip:.694,shoulder:.749,stance:.209,paw:.077,reach:.397,
    body:[[-.784,.718,.043,.079],[-.73,.725,.168,.207],[-.601,.713,.247,.28],
      [-.375,.713,.266,.298],[-.153,.729,.274,.319],[.073,.737,.305,.353],[.286,.766,.341,.397],
      [.434,.813,.346,.379],[.579,.773,.279,.342],[.727,.684,.178,.223],[.8,.63,.106,.162]]},
  bear:{fur:umber,chest:gold,back:rust,coat:['#59382c','#90684e','#a77c57','#382722'],
    hip:.867,shoulder:.978,stance:.316,paw:.114,reach:.475,
    body:[[-.894,.857,.059,.07],[-.834,.843,.224,.255],[-.671,.827,.331,.342],
      [-.473,.837,.394,.391],[-.274,.848,.398,.397],[-.049,.881,.407,.432],[.209,.972,.457,.506],
      [.394,1.047,.476,.548],[.536,1.031,.448,.506],[.712,.98,.359,.436],[.823,.887,.265,.291]]}
};

// A seeded groom grows outward along the normal, then falls back with the
// coat. Broad painted values show through between the finer guard hairs.
function groom(m,colors,n,place,seed=121) {
  const palette=colors.map(c=>ink(c,0,1));
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  for(let i=0;i<n;i++) {
    const {p,normal,down,length,width,shade}=place(random);
    const l=length*(.59+.66*random()),w=width*(.41+.76*random());
    const end=p.clone().addScaledVector(normal,l*(.16+.19*random())).addScaledVector(down,l);
    end.x+=l*(random()-.5)*.36;
    const mat=palette[shade??Math.floor(random()*colors.length)];
    tuft(m,mat,p.addScaledVector(normal,-w*.65).toArray(),end.toArray(),w,w*.55,normal.toArray());
  }
}

function trunk(root,surface,p) {
  const rear=joint(root,0,p.hip,-p.reach),front=joint(root,0,p.shoulder,p.reach);
  const mid=joint(root);
  // Flex the entire pelt (including guard hairs) between hips and shoulders.
  const mesh=sculpt(mid,surface,'Pelt',m=>{
    const rows=p.body;
    const point=(row,a)=>vec(-row[2]*sin(a),row[1]+row[3]*cos(a),row[0]);
    m.patch(38,rows.length-1,u=>abs(u-.5)<.106?p.back:abs(u-.5)>.36?p.chest:p.fur,(u,v,i,j)=>{
      const a=(u-.5)*TAU;
      return [...point(rows[j],a).toArray(),u,v,.81+.22*cos(a)];
    },true);
    groom(m,p.coat,1020,r=>{
      const k=r()*(rows.length-1),i=Math.floor(k),a=(r()-.5)*TAU;
      const normal=vec(-sin(a),cos(a),0),down=vec(-.063*sin(a),-.69*abs(sin(a)),-1);
      const length=(p===beast.bear?.126:p===beast.wolf?.085:.077)*(i>5?1.29:.94);
      return {p:point(rows[i],a).lerp(point(rows[i+1],a),k-i),normal,down,length,width:.011};
    });
  });
  const positions=mesh.geometry.attributes.position,original=positions.array.slice();
  const backMatrix=new T.Matrix4(),chestMatrix=new T.Matrix4(),a=vec(),b=vec();
  const rest=rear.position.clone(),base=front.position.clone();
  const offsetRear=new T.Matrix4().makeTranslation(...rest.clone().negate().toArray());
  const offsetFront=new T.Matrix4().makeTranslation(...base.clone().negate().toArray());
  mesh.frustumCulled=false;
  function flex(){
    rear.updateMatrix();front.updateMatrix();
    backMatrix.multiplyMatrices(rear.matrix,offsetRear);
    chestMatrix.multiplyMatrices(front.matrix,offsetFront);
    for(let i=0;i<positions.count;i++){
      a.fromArray(original,i*3);
      const u=ease(.5+a.z);
      b.copy(a).applyMatrix4(chestMatrix);
      a.applyMatrix4(backMatrix).lerp(b,u);
      positions.setXYZ(i,a.x,a.y,a.z);
    }
    positions.needsUpdate=true;
    mesh.geometry.computeVertexNormals();
  }
  return {rear,front,rest,base,flex};
}

function headOfBeast(front,surface,p) {
  const wolf=p===beast.wolf,boar=p===beast.boar,bear=p===beast.bear;
  const head=joint(front),jaw=joint(head,0,-.083,.04);
  const w=bear?.264:boar?.213:.183,l=bear?.425:boar?.487:.404;
  const snout=boar?.099:bear?.123:.077;
  const brow=boar?.23:bear?.196:.151;
  const mask=wolf?soot:p.fur;
  sculpt(head,surface,'Muzzle and face',m=>{
    const sections=[[-.234,0,.024,.058],[-.178,.013,w*.78,w*.81],[-.054,.019,w,w],
      [.066,.007,w*.97,w*.936],[brow*.81,.001,w*.802,w*.79],[brow,.008,w*.631,w*.572],
      [brow+.055,-.011,snout*1.163,.091],[l-.063,-.026,snout,.074],[l-.005,-.022,snout*.91,.051]];
    m.patch(26,sections.length-1,u=>abs(u-.5)<.093?mask:abs(u-.5)>.263?p.chest:p.fur,(u,v,i,j)=>{
      const [z,y,r,h]=sections[j],a=(u-.5)*TAU;
      return [-r*sin(a),y+h*cos(a),z,u,v];
    },true);
    const cheek=bear?.134:.109;
    m.oval(dark,[0,-.096,l*.56],[w*.611,.042,.177]);
    m.oval(boar?horn:nose,[0,boar?-.018:-.024,l],[snout*.941,boar?.077:.052,.04],16,9);
    for(const s of sides){
      const x=snout*.484;
      m.oval(dark,[s*x,-.021,l+.032],[snout*.194,.014,.009],9,4,-s*.26);
      m.oval(boar?bristle:wolf?pale:gold,[s*snout*.441,-.064,l*.768],[snout*.701,.051,l*.21],12,7);
      const bx=w*.608,by=bear?.067:.06,bz=brow-(boar?.027:.011);
      m.oval(nose,[s*bx,by,bz],[.041,.027,.028],11,7,s*.249);
      m.oval(eye,[s*(bx+.009),by,bz+.026],[.019,.013,.012],11,5,s*.249);
      m.oval(dark,[s*(bx+.008),by,bz+.036],[.005,.009,.003],6,4);
      m.sweep(mask,mirror(s,[[bx-.058,by-.01,bz+.031,.021],[bx-.027,by+.019,bz+.023,.029],
        [bx+.028,by+.038,bz,.032],[w*.93,by+.044,.014,.033]]));
      if(wolf)m.sweep(pale,mirror(s,[[bx-.026,by-.027,bz+.018,.008],[bx+.046,by-.025,bz-.02,.027],[w+.022,-.061,-.061,.009]]));
      for(let i=0;i<14;i++){
        const y=.136-i*.018,z=.051+.03*sin(3.77*i),k=sin(i*2.611);
        tuft(m,i>9?p.chest:i%3?p.fur:p.back,[s*(w*.79+.016*k),y,z],
          [s*(w+.023+.046*k),y-cheek*(1+.324*k),-.135+.064*k],.038,.019,[s,0,.45]);
      }
      if(!boar){
        m.sweep(ivory,mirror(s,[[snout*.966,-.094,l-.087,.015],[snout,-.132,l-.087,.012],[snout*.89,-.179,l-.104,.002]]));
        for(let i=0;i<5;i++) {
          const z=l-.118-.026*i;
          m.sweep(bone,mirror(s,[[snout,-.09,z,.011],[snout*.99,-.134,z-.013,.001]]),6);
        }
      }
    }
  });
  sculpt(jaw,surface,'Lower jaw',m=>{
    m.sweep(p.chest,[[0,-.009,0,w*.688,.076],[0,-.069,l*.45,snout*1.12,.043],[0,-.052,l*.763,snout,.032],[0,-.04,l*.82,snout*.81,.017]],12,[1,0,0]);
    m.oval(mouth,[0,-.029,l*.447],[snout*1.161,.036,l*.367]);
    m.oval(tongue,[0,.004,l*.488],[snout*.801,.014,l*.305]);
    for(const s of sides) {
      if(boar){
        m.sweep(weathered,mirror(s,[[.077,-.041,.206,.044],[.161,-.045,.273,.041],[.208,.008,.324,.037]]),10);
        m.sweep(ivory,mirror(s,[[.164,-.046,.274,.041],[.213,.019,.329,.036],[.244,.125,.354,.027],[.23,.211,.325,.013],[.199,.247,.291,.001]]),10);
        m.sweep(bone,mirror(s,[[.086,-.033,.292,.027],[.145,.037,.336,.021],[.151,.112,.356,.001]]));
      }else m.sweep(bone,mirror(s,[[snout*.83,-.032,l*.694,.016],[snout*.897,.032,l*.681,.014],[snout*.907,.067,l*.66,.001]]));
    }
  });
  const ears=sides.map(s=>{
    const ear=joint(head,s*w*.654,w*.672,-.053);
    sculpt(ear,surface,'Ear',m=>{
      if(bear){
        m.oval(p.fur,[s*.032,.043,.001],[.081,.098,.054],14,10,-s*.37);
        m.oval(nose,[s*.037,.041,.025],[.052,.065,.036],12,7,-s*.346);
      }else {
        const height=wolf?.182:.148,dx=wolf?.045:.131;
        for(const [mat,z] of [[p.fur,-.018],[nose,.013]])m.patch(9,8,mat,(u,v)=>{
          const t=2*u-1;
          return [s*(t*.079*(1-v**1.33)+v*dx),height*v,z*(1-v)+.041*t*t*(1-v)-.042*v,u,v];
        });
        for(const side of sides)m.sweep(mask,arc(7,v=>[s*(side*.08*(1-v**1.33)+v*dx),height*v,.044-.086*v,.014*(1-v)+.001]));
      }
    });
    return ear;
  });
  return {head,jaw,ears};
}

function mantle(front,rear,surface,p) {
  const bear=p===beast.bear,boar=p===beast.boar;
  const r=bear?.336:boar?.293:.218;
  sculpt(front,surface,'Neck and ruff',m=>{
    m.sweep(p.fur,[[0,0,-.099,r*.896,r],[0,.033,.073,r*1.21,r*1.238],[0,.012,.263,r*1.069,r*1.096],
      [0,boar?-.141:0,.435,r*.811,r*.804]],22,[1,0,0]);
    // A lighter bib and a line of guard hairs break the shoulders away from the flank.
    for(const s of sides)for(let j=0;j<4;j++)for(let i=0;i<9;i++){
      const t=i/8,y=r*(1.11-2.04*t),x=r*sqrt(1.52-(y/r)**2),z=.306-j*.083;
      const l=r*(.461+.173*sin(i*6.17+j*3.161));
      tuft(m,i>6?p.chest:j%3?p.fur:p.back,[s*x*.9,y,z],
        [s*(x+l*.379),y-l,z-l*1.33],r*.147,r*.107,[s,.19,.144]);
    }
    groom(m,p.coat,545,rng=>{
      const a=rng()*TAU,z=rng()*.369;
      const normal=vec(sin(a),cos(a),.077);
      return {p:vec(1.133*r*sin(a),.014+1.113*r*cos(a),z),normal,
        down:vec(0,-.31,-1),length:bear?.194:.153,width:.013};
    });
    if(boar) {
      for(let i=0;i<11;i++){
        const z=.299-i*.107,y=.273+.116*sin(i*.389+.249);
        for(const s of sides){
          const l=.19+.133*sin(.48*i+.49)+.026*s,x=.031+.065*(s>0?sin(6.91*i):.63);
          m.sweep(i%2?horn:thorn,mirror(s,[[x,y-.097,z,.055],[x*1.22,y+.014,z-.053,.047],
            [x+.06,y+l*.64,z-.179,.028],[x+.087,y+l*.83,z-.266,.001]]));
        }
      }
      for(const s of sides)for(let i=0;i<6;i++){
        const k=i/5,x=.272+.04*sin(k*PI),y=.17+.026*sin(i*4.46),z=.184-k*.344;
        m.sweep(i%3?thorn:weathered,mirror(s,[[x*.91,y,z,.047],[x+.023,y+.121,z-.031,.027],[x+.099,y+.174,z-.117,.001]]));
      }
    }else{
      // Keeper's thong with weathered tooth pendants, tucked into the pelt.
      const curve=t=>[1.151*r*sin(t),.02+1.13*r*cos(t),.223-.107*cos(t)];
      m.cord(leather,arc(27,u=>curve(TAU*u)),.022);
      for(const s of sides)for(let i=0;i<3;i++){
        const [x,y,z]=curve(s*(1.376+.279*i));
        m.sweep(i===1?bronze:weathered,[[x,y,z,.019],[x*1.046,y-.041,z+.017,.022],[x*1.092,y-.11,z+.021,.002]]);
      }
    }
  });
  const tail=joint(rear,0,.081,bear?-.317:-.263);
  sculpt(tail,surface,'Tail',m=>{
    if(bear)m.oval(p.fur,[0,-.05,-.077],[.081,.125,.079]);
    else if(boar){
      m.sweep(horn,[[0,0,0,.028],[-.032,.027,-.167,.017],[.035,-.087,-.2,.012],[.013,-.204,-.224,.019]]);
      for(let i=-2;i<=2;i++)tuft(m,bristle,[.015,-.193,-.209],[.012*i,-.321+.013*i,-.27],.021,.012,[0,0,-1]);
    }else{
      m.sweep((u,v)=>v>.74?p.back:p.fur,[[0,0,0,.063],[0,-.039,-.157,.094],[.024,-.159,-.304,.098],
        [.057,-.29,-.462,.102],[.072,-.347,-.604,.069],[.082,-.363,-.753,.002]],14);
      groom(m,p.coat,254,rng=>{
        const a=rng()*TAU,t=rng(),normal=vec(sin(a),cos(a),-.263);
        const pt=vec(.08*t,-.364*ease(t),-.693*t);
        return {p:pt.addScaledVector(normal,.097*(1-.56*t**3)),normal,
          down:vec(.041,-.381,-1),length:.127,width:.009};
      });
    }
  });
  return tail;
}

function beastLeg(root,surface,p,s,fore) {
  const bear=p===beast.bear,boar=p===beast.boar,wolf=p===beast.wolf;
  const upper=joint(root),lower=joint(root),heel=joint(root),foot=joint(root);
  const r=bear?.155:boar?.096:.074,h=p.paw;
  const width=p.stance*(fore?.953:1.02),yaw=s*(fore?.065:.125);
  const anchor=vec(s*width,0,fore?-.019:0);
  const shoulder=fore?p.shoulder:p.hip;
  const wrist=fore?shoulder*.197:shoulder*(bear?.278:.359);
  const reach=(shoulder-h)*.5;
  const upperLength=reach*(fore?.842:.91),lowerLength=reach*(fore?.807:.816);
  const haunch=fore?1.47:1.851;
  sculpt(upper,surface,fore?'Shoulder':'Thigh',m=>{
    m.loft(p.fur,[[-.345,.69*r,.87*r],[-.287,r,r*1.083],[-.178,1.19*r,haunch*r*1.02],
      [-.064,haunch*r,haunch*r*1.211],[.039,1.263*r,haunch*r],[.132,.85*r,.843*r],[.175,.005,.003]],17);
    for(let i=0;i<27;i++){
      const t=i*2.4,y=.057-.008*i,sz=haunch*r*(1-i/83);
      tuft(m,i%3?p.fur:p.back,[.911*sz*sin(t),y,sz*cos(t)],
        [1.036*sz*sin(t),y-.112,1.04*sz*cos(t)-.061],r*.21,r*.11,[sin(t),0,cos(t)]);
    }
  });
  sculpt(lower,surface,'Shin',m=>{
    m.loft(p.fur,[[-.351,.601*r,.558*r],[-.303,.623*r,.702*r],[-.147,.79*r,.938*r],
      [-.045,.96*r,1.16*r],[.031,.844*r,.897*r],[.064,.037,.036]],14);
    for(let i=-2;i<=2;i++)tuft(m,p.back,[i*.28*r,-.017,-.87*r],
      [i*.37*r,-.146-.037*sin(4.3*i),-1.473*r],r*.167,r*.08,[0,0,-1]);
  });
  sculpt(heel,surface,'Hock',m=>{
    const color=wolf?p.fur:p.back;
    const radius=r*(boar?.477:.636);
    m.loft(color,[[-.361,radius,radius],[-.309,radius,radius*1.238],
      [-.164,radius*.853,radius],[-.023,.62*r,.76*r],[.049,.428*r,.513*r]],13);
  });
  sculpt(foot,surface,boar?'Split hoof':'Paw',m=>{
    if(boar){
      for(const k of sides)m.loft(nose,[[-h,.031,.071,.044,k*.036],[-h+.009,.034,.08,.045,k*.036],
        [-.018,.032,.054,.014,k*.029],[.012,.026,.047,.001,k*.027]],9);
      m.oval(bristle,[0,.008,0],[.065,.041,.074]);
    }else{
      m.oval(wolf?pale:p.back,[0,.008,.031],[1.1*r,h*1.007,1.448*r],13,7);
      for(let i=0;i<4;i++){
        const x=(i-1.5)*.551*r,z=r*(1.45-.254*abs(i-1.5));
        m.oval(wolf?pale:umber,[x,-.241*h,z],[.32*r,.762*h,.544*r],9,6);
        m.sweep(bear?ivory:claw,[[x,0,z+.294*r,.139*r],[x*1.021,-.18*h,z+.585*r,.126*r],
          [x*1.1,-.731*h,z+(bear?1.08:.799)*r,.002]],7);
      }
    }
  });

  function place(start,end,pitch,roll) {
    // The rear hock folds forward to get clear of the ground on push-off.
    const lean=(fore?.043:bear?.441:.528)+.653*(end.z-start.z)+.47*pitch;
    const ankle=end.clone().add(vec(0,wrist*cos(lean),-wrist*sin(lean)));
    bend(upper,lower,start,ankle,vec(s*.166,0,fore?-1:1),upperLength,lowerLength,.334);
    align(heel,ankle,end,.334);
    foot.position.copy(end);
    foot.rotation.set(pitch,yaw,roll,'YXZ');
  }
  return {place,anchor,fore,s};
}

function quadruped(role,surface) {
  const p=beast[role],wolf=role==='wolf',bear=role==='bear',boar=role==='boar';
  const root=new T.Group(),body=joint(root);
  const {rear,front,rest,base,flex}=trunk(body,surface,p);
  const {head,jaw,ears}=headOfBeast(front,surface,p);
  const tail=mantle(front,rear,surface,p);
  const legs=[true,false].flatMap(fore=>sides.map(s=>beastLeg(body,surface,p,s,fore)));

  function pose(state,t) {
    const {phase,walk,stride,pass,breath,watch,wind,hit,hurt,fall}=motion(state,t);
    const bounce=walk?-cos(phase*2-.45):0,rock=(bear?.089:.051)*pass;
    const surge=hit*(wolf?.267:boar?.18:.131)-wind*.102-.094*hurt;
    const lift=(bear?.425:boar?-.126:-.111)*wind+(bear?-.151:boar?.111:.027)*hit;
    const drop=.218*fall;
    const sway=bear?.074:.039;
    rear.position.copy(rest).add(vec(-sway*pass,.028*bounce-.056*wind-drop,.41*surge));
    front.position.copy(base).add(vec(sway*pass-.087*hit,.019*breath+.033*bounce+lift+.055*hurt-drop,surge));
    rear.rotation.set(-.042*stride,.103*stride,-rock);
    front.rotation.set(-.192*wind*(bear?1:-1)+.062*pass+.136*hit-.15*hurt,
      -.11*stride+(bear?.228:.094)*(wind-hit),rock);
    flex();
    head.position.set(0,(wolf?.123:bear?.054:-.117)+.033*breath+.013*stride+.024*watch,
      (wolf?.406:bear?.492:.421)+.061*hit);
    head.rotation.set((wolf?.061:bear?.037:.27)+.069*breath+.083*wind-(boar?.819:.36)*hit-.199*hurt+.138*fall,
      .173*watch+.071*stride-.14*hit,-.04*pass+.104*hurt);
    jaw.rotation.x=.13+.042*breath+.12*max(0,pass)+(boar?.18:.739)*hit+.41*wind+.24*hurt;
    ears.forEach((ear,i)=>ear.rotation.set(-.15-.23*wind-.31*hit+.149*breath*(2*i-1),
      -.12*(2*i-1),-(boar?.24:.117)*(2*i-1)));
    tail.rotation.set(-.195+.14*breath+.247*pass+.159*wind,.21*watch+.33*stride-.19*hit,.105*stride);
    for(const {place,anchor,fore,s} of legs){
      const parent=fore?front:rear;
      const origin=anchor.clone().applyQuaternion(parent.quaternion).add(parent.position);
      // Diagonal trot in wolves, four-beat footfall for heavier animals.
      const k=t+(s<0?.5:0)+(fore?0:wolf?.5:boar?.357:.274);
      const a=TAU*k,pickup=walk?max(0,cos(a)):0;
      const swing=walk?(wolf?.31:boar?.199:.237)*sin(a):0;
      const swipe=fore&&bear&&s<0,extension=fore?(wolf?.314:boar?.151:swipe?.439:.14)*hit:0;
      const rise=fore?(bear?(swipe?.713:.445):.064)*wind+(wolf?.107:swipe?.151:0)*hit:0;
      const pitch=pickup*(.115+.466*sin(a))+.373*rise;
      const height=p.paw+rise+pickup*(wolf?.162:.134);
      const mark=vec(anchor.x+.023*s-.119*hit*Number(swipe),height,
        (fore?p.reach+.052:-p.reach-.121)+s*(fore?.105:-.092)+swing+extension);
      mark.lerp(vec(anchor.x,.099,fore?.883:-.674),fall);
      place(origin,mark,pitch,-.221*fall);
    }
    body.rotation.z=1.432*fall;
    body.position.set((p.hip-.227)*sin(body.rotation.z),p.stance*1.47*fall,-.086*fall);
  }
  return {root,pose};
}

export function buildKeeper(role,surface) {
  if(beast[role])return quadruped(role,surface);
  if(role==='hawk')return hawk(surface);
  if(role==='ent')return ent(surface);
  throw Error('Unknown companion '+role);
}

// Spirit Hawk. Separate primary feathers at the wrist follow the elbow with
// a delay. The tail fans out to brake as the legs come forward.
const barred=swatch(11,'#cde0ff'),storm=ink('#47546a'),slate=ink('#243141');
const frost=ink('#b1c4c7'),mist=ink('#718893'),spirit=enamel('#7bcfcf',.61);
function feather(m,start,end,width,shade,tip) {
  const a=vec(...start),b=vec(...end),d=b.clone().sub(a);
  const edge=vec(-d.z,0,d.x).normalize();
  const curve=t=>a.clone().lerp(b,t).addScaledVector(edge,.024*sin(t*PI));
  m.patch(6,14,(u,v)=>v>.96?tip:v>.794?slate:v>.68?mist:v>.57?storm:shade,(u,t)=>{
    const w=width*(.53+.51*sin(t*PI))*sqrt(1-t**7);
    const p=curve(t).addScaledVector(edge,(2*u-1)*w);
    p.y+=.019*sin(PI*u)+.023*t*t;
    return [...p.toArray(),u,1-t,.59+.44*t];
  });
  m.sweep(mist,arc(6,v=>[...curve(v).add(vec(0,.019,0)).toArray(),.006*(1-v)+.001]),4);
}
function hawkWing(body,surface,s) {
  const arm=joint(body,s*.103,.052,.134),wrist=joint(arm,s*.594,.071,.029);
  sculpt(arm,surface,'Secondaries',m=>{
    m.sweep(barred,mirror(s,[[0,0,0,.134,.079],[.162,.043,-.064,.189,.087],
      [.361,.058,-.049,.215,.088],[.537,.08,.014,.19,.059],[.636,.054,.038,.117,.025]]),14,[0,0,1]);
    for(let i=0;i<=10;i++){
      const t=i/10,x=.056+.546*t,y=.097*sqrt(t),length=.503+.087*sin(t*PI);
      feather(m,[s*x,y,.045],[s*(x+.113*t),y-.086,-length+.089*t],.078,i%2?slate:storm,mist);
      tuft(m,i%3===1?mist:barred,[s*x,y+.046,.121],[s*(x+.053),y+.039,-.246],.077,.029,[0,1,0]);
      tuft(m,i%3===1?storm:barred,[s*x,y+.062,.138],[s*(x+.089),y+.093,-.109],.061,.024,[0,1,0]);
    }
  });
  sculpt(wrist,surface,'Primaries',m=>{
    for(let i=0;i<=10;i++){
      const t=i/10,a=1.294*t-.021,l=.749-.183*t+.07*sin(5*t)-.14*max(0,1-5*t);
      feather(m,[s*.031,.025-.025*t,.121-.237*t],[s*l*cos(a),-.036-.094*t,-l*sin(a)+.077],
        .056+.024*t,i%3?storm:slate,i%2?frost:spirit);
      tuft(m,i%3===2?mist:barred,[-s*.036,.038,.127-.237*t],[s*.431*cos(a),.021,-.338*sin(a)+.043],
        .063,.018,[0,1,0]);
    }
  });
  return (flap,drag,fold)=>{
    arm.rotation.set(.072*drag,s*(.074+.72*fold),s*(.187+flap-.281*fold),'YXZ');
    wrist.rotation.set(.026*drag,s*(.074+.417*fold),s*(drag-.177-fold*.583));
  };
}

function hawk(surface) {
  const root=new T.Group(),body=joint(root),head=joint(body,0,.06,.312);
  const wings=sides.map(s=>hawkWing(body,surface,s));
  sculpt(body,surface,'Barred breast',m=>{
    m.sweep(barred,[[0,0,-.425,.033,.041],[0,-.019,-.199,.119,.136],[0,-.019,0,.171,.187],
      [0,.004,.147,.182,.179],[0,.023,.258,.136,.151],[0,.051,.393,.079,.093]],20,[1,0,0]);
    for(let j=0;j<4;j++)for(let i=-4;i<=4;i++){
      const a=i*.294,y=-.114+.065*j;
      tuft(m,(i+j)%3?frost:barred,[.119*sin(a),y,.31*cos(a)],[.171*sin(a),y-.114,.191*cos(a)],.036,.023,[sin(a),-.54,cos(a)]);
    }
    for(const s of sides)for(let i=0;i<8;i++){
      const z=-.31+i*.064;
      tuft(m,i%2?mist:barred,[s*.063,.12,z],[s*.11,.128+.034*sin(i*.4),z-.16],.051,.016,[0,1,0]);
    }
  });
  sculpt(head,surface,'Hooked beak',m=>{
    m.oval(barred,[0,.027,0],[.13,.121,.143],18,13);
    m.sweep(bronze,[[0,.007,.091,.082,.054],[0,.002,.179,.055,.044],[0,-.043,.231,.026,.024],[0,-.104,.224,.002,.002]],10,[1,0,0]);
    m.sweep(nose,[[0,-.034,.119,.059,.028],[0,-.056,.201,.027,.012],[0,-.064,.216,.007,.002]],9,[1,0,0]);
    for(const s of sides) {
      m.oval(dark,[s*.083,.041,.094],[.041,.032,.022],11,7,s*.24);
      m.oval(spirit,[s*.092,.039,.111],[.017,.012,.012]);
      m.sweep(frost,mirror(s,[[.026,.052,.131,.012],[.091,.069,.106,.021],[.123,.078,.05,.019],[.139,.049,-.068,.001]]));
      for(let i=0;i<5;i++)tuft(m,i%2?frost:barred,[s*.108,.073-i*.024,.061],[s*.142,.04-i*.028,-.144],.032,.016,[s,0,.31]);
    }
  });
  const fan=[];
  for(let i=-5;i<=5;i++){
    const tail=joint(body,0,0,-.223);
    sculpt(tail,surface,'Tail vane',m=>feather(m,[0,0,0],[0,-.019*i*.1,-.588+.012*abs(i)],.068,i%3?storm:barred,frost));
    fan.push(tail);
  }
  const talons=sides.map(s=>{
    const leg=joint(body,s*.079,-.099,-.028);
    sculpt(leg,surface,'Talons',m=>{
      m.sweep(barred,[[0,0,.043,.071],[s*.027,-.077,0,.064],[s*.024,-.138,-.019,.041]]);
      m.sweep(bronze,[[s*.024,-.138,-.019,.027],[s*.039,-.248,.071,.02]]);
      for(let i=-1;i<=1;i++){
        const x=.041*s+.041*i;
        m.sweep(bronze,[[s*.039,-.241,.069,.017],[x,-.246,.131,.014],[x,-.262,.161,.011]]);
        m.sweep(nose,[[x,-.258,.151,.013],[x,-.292,.17,.009],[x,-.336,.136,.001]]);
      }
    });
    return leg;
  });
  function pose(state,t){
    const {stride,pass,breath,watch,wind,hit,hurt,fall}=motion(state,t);
    const brake=wind*.61+hit;
    body.position.set(0,mix(.57-.079*stride+.067*breath-.257*hit+.072*wind,.13,fall),.109*hit);
    body.rotation.set(.092-.117*pass+.053*breath-.491*brake+.412*fall,0,.093*stride+.361*hurt+1.11*fall);
    head.rotation.set(.175+.036*pass+.603*brake,-.157*watch-.089*stride,0);
    for(const w of wings)w(.698*stride+.26*breath+.63*brake+.256*hurt,-.531*pass-.24*breath+.24*wind,fall+.29*wind);
    fan.forEach((tail,i)=>{tail.rotation.y=(i-5)*(.07+.045*brake);tail.rotation.x=.087*pass-.177*brake;});
    talons.forEach(leg=>leg.rotation.x=1.263-1.744*brake-.203*hurt);
  }
  return {root,pose};
}

// Ent Guardian. Thick root bundles fork into thinner boughs and snap off at
// different heights. The bright sap is visible only through gaps in the bark.
const heartwood=swatch(12,'#846948'),lichen=swatch(13,'#b0c08d');
const sap=enamel('#eab13b',1.18),leaf=[ink('#ae8739'),ink('#818040'),ink('#b6591d'),ink('#56612b')];
function sprig(m,p,len,i) {
  for(let j=0;j<14;j++){
    const a=2.39996*j+i,b=len*(.66+.31*sin(7*j+i));
    tuft(m,leaf[(j+i)%4],p,[p[0]+b*sin(a),p[1]+b*(.71+.56*cos(a*2)),p[2]+b*cos(a)],
      len*.315,len*.104,[0,1,0]);
  }
}

function bough(m,s,points,order) {
  const path=mirror(s,points);
  m.sweep(order%3?bark:moss,path,9);
  m.sweep(thorn,path.map(([x,y,z,r],i)=>[x+s*r*sin(i),y,z+r*.79,.26*r]),6);
  for(let i=1;i<path.length-1;i++) {
    const [x,y,z,r]=path[i],side=s*(i%2?1:-1),l=.086+r*1.67;
    const tip=[x+side*l*.913,y+l*(1.18+.38*sin(i+order)),z+l*cos(order+i)];
    m.sweep(i%2?bark:heartwood,[[x,y,z,r*.59],[x+side*l*.371,y+l*.22,z+.053,r*.39],
      [x+side*l*.671,y+l*.858,z+.016,r*.24],[...tip,.002]],6);
    if((order+i)%3===0)sprig(m,tip,.137,i);
  }
}

function oak(m) {
  m.loft(heartwood,[[-.205,.213,.178],[-.096,.29,.206],[.143,.254,.182],[.256,.313,.236],
    [.497,.445,.309],[.693,.471,.266],[.831,.293,.21],[.911,.115,.161]],23);
  for(let i=0;i<17;i++){
    const a=i*TAU/17,w=.041+.026*sin(3.2*i),l=.091*sin(i*8.51);
    const row=(t,y,r)=>[sin(t)*r,y,cos(t)*r*.729];
    m.sweep(i%3?bark:moss,[[...row(a-.29,-.402+l,.381),.003],[...row(a-.19,-.136,.273),w+.036],
      [...row(a+.017,.123,.244),w+.023],[...row(a+.27,.363,.36),w+.053],
      [...row(a+.677,.57,.421),w+.032],[...row(a+.869,.812+l,.28),w+.021],
      [...row(a+.92,.986+l,.36),.004]],8);
  }
  for(const s of sides){
    const broken=s>0?.37:0;
    bough(m,s,[[.104,.612,-.126,.155],[.253,.831,-.189,.148],[.294,1.094,-.091,.104],
      [.426+broken*.34,1.223,-.111,.077],[.539+broken*.32,1.521-broken*.6,-.17,.052],[.743,1.682-broken,-.141,.034],
      [.68+broken*.626,1.876-broken,-.057,.003]],2+s);
    bough(m,s,[[.31,.477,-.083,.138],[.421,.713,-.216,.119],[.69,.922,-.272,.078],
      [.784,1.145,-.376,.046],[1.001,1.183,-.472,.027],[1.132,1.362,-.424,.002]],s+3);
    bough(m,s,[[.179,.557,-.199,.127],[.173,.853,-.344,.076],[.341,1.13,-.412,.043],
      [.234,1.421-broken,-.581,.022],[.24,1.501-broken,-.72,.002]],5+s);
    for(let i=0;i<9;i++) {
      const a=i*.673,dx=.116*sin(a),dz=.117*cos(a);
      m.sweep(i%2?moss:bark,mirror(s,[[.128,.352,.134+dz,.061],[.309,.619,.148+dz,.106],
        [.464+dx,.713,dz,.088],[.595+dx,.619,dz-.083,.054],[.643+dx,.458,dz-.067,.012]]));
      if(i%2)sprig(m,[s*(.451+dx),.735,dz],.197,i);
    }
    for(let i=0;i<4;i++){
      const x=.378+i*.072;
      m.sweep(lichen,mirror(s,[[x,.761,.116,.034],[x+.041,.624,.191,.031],
        [x-.021,.501,.19,.021],[x+.052,.311+.026*i,.136,.017],[x+.058,.026*i,.147,.002]]));
    }
    m.sweep(heartwood,mirror(s,[[.008,.135,.226,.063],[.178,.297,.316,.072],[.309,.571,.279,.062],[.044,.667,.32,.042]]));
    m.sweep(thorn,mirror(s,[[.019,.163,.277,.037],[.119,.309,.325,.053],[.214,.522,.292,.036],[.263,.61,.265,.012]]));
    m.sweep(sap,mirror(s,[[.019,.37,.449,.015],[.091,.434,.402,.013],[.084,.495,.367,.008],[.157,.551,.349,.002]]));
  }
  m.sweep(dark,[[0,.231,.262,.034],[0,.39,.314,.137],[0,.601,.296,.071]],9);
  m.sweep(sap,[[0,.235,.335,.006],[.027,.345,.411,.03],[-.026,.411,.451,.022],
    [.022,.507,.401,.019],[-.015,.587,.351,.001]]);
}

function oakFace(m) {
  m.loft(bark,[[-.251,.061,.066,.089],[-.183,.118,.105,.063],[.003,.168,.163,.016],
    [.113,.183,.14],[.227,.136,.121],[.312,.036,.073]],13);
  for(const s of sides){
    m.sweep(heartwood,mirror(s,[[.019,.013,.191,.043],[.117,.046,.166,.061],[.167,.041,.05,.037]]));
    m.sweep(sap,mirror(s,[[.032,.024,.23,.006],[.077,.039,.218,.016],[.126,.059,.198,.004]]));
    m.sweep(thorn,mirror(s,[[.013,.051,.21,.036],[.079,.093,.173,.049],[.174,.127,.092,.064],[.266,.293,.064,.006]]));
    m.sweep(bark,mirror(s,[[.037,-.023,.193,.027],[.139,-.014,.137,.054],[.209,.03,.058,.038],[.257,.104,.033,.003]]));
    for(let i=0;i<5;i++){
      const x=.028+i*.02,z=.156-.01*i;
      m.sweep(i%2?bark:thorn,mirror(s,[[x,-.05,z,.031],[x+.005,-.104,z+.032,.026],
        [x*.61,-.216,z+.032,.02],[x*.4,-.333+.024*i,z+.066,.003]]));
    }
  }
  m.sweep(thorn,[[0,-.087,.231,.003],[0,-.047,.207,.039],[0,.104,.163,.032],[.036,.27,.096,.016],[.068,.36,.087,.002]]);
}

function rootLimb(root,surface,s,leg) {
  const upper=joint(root),lower=joint(root),end=joint(root);
  for(const node of [upper,lower])sculpt(node,surface,leg?'Load-bearing roots':'Bough',m=>{
    const r=leg?.128:node===upper?.097:.125;
    m.loft(heartwood,[[-.559,.03,.03],[-.518,r,r],[-.362,r*.77,r*.89],[-.127,r*1.107,r],[.027,.108,.113],[.084,.01,.01]],12);
    m.oval(moss,[0,-.484,0],[r*1.12,r,r*1.14]);
    for(let i=0;i<9;i++){
      const a=i*TAU/9,d=s*(node===upper?.58:-.736);
      m.sweep(i%3?bark:moss,arc(6,t=>{
        const k=a+t*d,w=r*(.865+.145*cos(t*TAU+i*.4));
        return [w*sin(k),.034-.578*t,w*cos(k),r*(.409+.088*sin(t*8+i))];
      }));
    }
    if(!leg&&node===lower)bough(m,s,[[.011,-.377,-.033,.067],[.163,-.217,-.069,.047],
      [.211,-.115,-.149,.033],[.217,.064,-.197,.004]],s+1);
    for(let j=0;j<3;j++){
      const z=.07-j*.061;
      m.sweep(thorn,mirror(s,[[.081,-.347,z,.044],[.156,-.224,z-.072,.029],[.196,-.021+j*.049,z-.115,.002]]));
    }
  });
  sculpt(end,surface,leg?'Splayed roots':'Crooked talons',m=>{
    if(leg){
      for(let i=0;i<8;i++){
        const a=i*TAU/8,d=sin(a),c=cos(a);
        m.sweep(i%2?moss:bark,[[d*.068,.158,c*.077,.088],[d*.149,-.036,c*.133,.079],
          [d*.229,-.087,c*.258+.052,.059],[d*.281,-.127,c*.33+.058,.036],[d*(.34+.063*sin(i*7)),-.158,c*.373+.069,.002]]);
      }
    }else{
      m.loft(heartwood,[[-.224,.121,.065,.018],[-.127,.171,.111,.001],[.02,.116,.107]],12);
      for(let i=-2;i<=2;i++){
        const x=i*.077,y=-.499+.056*abs(i)+.058*sin(i*5+s),z=.078*sin(i*7.61);
        m.sweep(i===-2?moss:bark,mirror(s,[[.68*x,.045,.072,.047],[x,-.125,.068,.057],[1.33*x,-.243,.131+z,.041],
          [1.61*x,y,.084+z,.029],[x,y-.064,-.061+z,.003]]));
        m.sweep(thorn,mirror(s,[[x,-.214,.143+z,.026],[1.5*x,y+.013,.101+z,.018],[x,y-.063,-.055+z,.003]]));
      }
    }
  });
  return (start,contact,rot)=>{
    const len=leg?.482:.593;
    bend(upper,lower,start,contact,leg?vec(s*.331,0,.81):vec(s*.581,-.23,-1),len,len,.499);
    end.position.copy(contact);
    end.rotation.set(rot,s*.163,.092*s);
  };
}

function ent(surface){
  const root=new T.Group(),trunk=joint(root),head=joint(trunk,0,.81,.297);
  sculpt(trunk,surface,'Split oak',oak);
  sculpt(head,surface,'Knotted brow',oakFace);
  const limbs=sides.map(s=>({s,leg:rootLimb(root,surface,s,true),arm:rootLimb(root,surface,s,false)}));
  function pose(state,t) {
    const {stride,pass,breath,watch,wind,hit,hurt,fall}=motion(state,t);
    const lift=.039*abs(pass)+.026*breath+.082*wind-.127*hit;
    trunk.position.set(.073*stride,mix(.921+lift,.357,fall),-.082+.088*hit-.748*fall);
    trunk.rotation.set(.184+.078*abs(pass)-.153*wind+.432*hit-.25*hurt+1.061*fall,
      -.12*stride+.115*(wind-hit),.046*stride-.07*hurt,'YXZ');
    head.rotation.set(-.183-.031*breath-.18*hit,.171*watch+.112*stride,-.048*stride);
    const local=(x,y,z)=>vec(x,y,z).applyQuaternion(trunk.quaternion).add(trunk.position);
    for(const {s,leg,arm} of limbs){
      const foot=vec(s*.369,.162+.17*max(0,pass*s),s*(.074-.299*stride+.117*hit)-1.059*fall);
      leg(local(s*.198,0,0),foot,fall*.846);
      const hand=vec(s*(.784+.114*wind-.233*hit),.622+.024*breath+1.467*wind-.142*hit+.108*hurt+.049*s,
        .368+.328*stride*s+.339*wind+.702*hit+.142*s);
      hand.lerp(vec(s*.937,.198,.213),fall);
      arm(local(s*.452,.58,.041),hand,-1.723*wind+.397*hit-1.247*fall);
    }
  }
  return {root,pose};
}
