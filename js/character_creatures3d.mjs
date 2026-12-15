/* Wildkeeper sculpts. All surfaces live in joint space except the continuous
   back, which bends between the pelvis, shoulder girdle and neck. +Z is forward. */
import * as THREE from './vendor/three/three.module.min.js';
import {Sculpt,TAU,ink,gilt,enamel,ease,unit,mix,arc,bell,sculptMaterial} from './character_sculpt3d.mjs';
import {guardianMap,guardianSwatch} from './character_finish3d.mjs?v=heraldry-1';

const ivory=ink('#e6cda4',.09,.51);
const nose=ink('#251b1c',0,.51),gum=ink('#351b1c'),tongue=ink('#a86056');
const abyss=ink('#100e13'),claw=ink('#503932',.06,.39),bronze=gilt('#daab60');
const leaves=[ink('#5a6b36'),ink('#7b8843'),ink('#997c39'),ink('#3a522c')];
const mirror=(s,a)=>a.map(([x,...rest])=>[s*x,...rest]);
const circle=(r,y,z=0)=>arc(14,t=>[r*Math.sin(t*TAU),y,z+r*Math.cos(t*TAU)]);
const point=(x,y,z)=>new THREE.Vector3(x,y,z);

// Tapered, irregular locks and raised strips of bark follow the surface.
// Texture V runs from root to tip, even on the far side of the subject.
function lock(m,mat,base,tip,width,depth=width*.41,normal=[0,0,1]){
  const p=point(...base),q=point(...tip),n=point(...normal);
  const d=q.clone().sub(p),edge=d.clone().cross(n).normalize();
  if(edge.lengthSq()<.5)edge.set(1,0,0);
  m.sweep(mat,[
    [...base,width*.53,depth*.56,.49],
    [...p.clone().lerp(q,.29).addScaledVector(n,depth*.51),width,depth,.87],
    [...p.clone().lerp(q,.67).addScaledVector(n,depth*.74),width*.7,depth*.62,1.02],
    [...tip,.001,.001,.87]
  ],6,edge.toArray());
}
function wreath(m,mat,x,y,z,rx,rz,height,n,spread=1.2,phase=0){
  for(let i=0;i<n;i++){
    const a=TAU*(i+.064*Math.sin(i*7.12))/n+phase,b=a+.077*Math.sin(i*3.74);
    const s=Math.sin(a),c=Math.cos(a),length=height*(1+.17*Math.sin(3.87*i+phase));
    lock(m,Array.isArray(mat)?mat[i%mat.length]:mat,[x+rx*s,y,z+rz*c],
      [x+spread*rx*Math.sin(b),y-length,z+spread*rz*Math.cos(b)],(rx+rz)*1.91/n,
      (rx+rz)*.84/n,[s,0,c]);
  }
}
function wedge(m,mat,x,y,z,w,h,d,turn=0,order=0){
  const cs=Math.cos(turn),sn=Math.sin(turn);
  m.loft(mat,[[-1,.27,.34,0,0,.43],[-.64,.92,.83,0,0,.7],[.12,1,1],[.76,.91,.82],[1,.51,.47],[1.05,.006,.006]],7,
    ([a,b,c,u,v,k],angle,t,j)=>{
      const jiggle=.95+.08*Math.sin(3*angle+order+j);
      const dx=w*a*jiggle,dy=h*(b+.13*Math.sin(angle+order));
      return [x+cs*dx-sn*dy,y+sn*dx+cs*dy,z+c*d*jiggle,u,v,k];
    });
}
function foliage(m,base,n,span){
  for(let i=0;i<n;i++){
    const a=2.39996*i,leavesUp=span*(.61+.39*Math.sin(i*3.32));
    const [x,y,z]=base;
    lock(m,leaves[i%4],base,[x+span*Math.cos(a),y+leavesUp,z+span*Math.sin(a)],span*.249,span*.056,[0,1,0]);
  }
}

function palette(form,style){
  const rock=form==='form_stone',bear=form==='form_brute',wolf=form==='form_fang';
  const cut=(row,tint,metal=.01,rough=.89)=>guardianSwatch(form,row,tint,metal,rough);
  const sheet=sculptMaterial(guardianMap()),power={value:1};
  const compile=sheet.onBeforeCompile;
  sheet.flatShading=rock;
  sheet.customProgramCacheKey=()=>'guardian-1';
  sheet.onBeforeCompile=shader=>{
    compile(shader);shader.uniforms.guardianPulse=power;
    shader.fragmentShader='uniform float guardianPulse;\n'+shader.fragmentShader.replace(
      'max(0.0, -vFinish.z) * diffuseColor.rgb','max(0.0, -vFinish.z) * diffuseColor.rgb * guardianPulse');
  };
  const stone=rock?.14:0;
  return {form,sheet,power,rock,bear,wolf,apex:!bear&&!wolf&&!rock,
    face:cut(0,'#ffffff',stone),heart:cut(1,'#ffffff',stone),fur:cut(2,'#f6f4ec',stone),
    dark:cut(2,rock?'#85879b':bear?'#9d7664':wolf?'#8a93a4':'#c4ad92',stone),
    ash:cut(2,'#d3c9b9',stone),light:cut(3,'#ffffff',stone),shadow:cut(3,'#ad9a81',stone),
    glow:enamel(style.glow,.95),core:enamel('#faffeb',1.1)};
}

function ears(joint,head,p,s){
  const {sheet,bear,wolf,fur,dark,light}=p;
  const ear=joint('Ear'+s,head,[s*(bear?.172:.136),bear?.138:.144,-.036]);
  const m=new Sculpt();
  if(bear){
    m.oval(fur,[s*.036,.046,0],[.079,.092,.049],14,8,-s*.32);
    m.oval(dark,[s*.035,.044,.021],[.054,.061,.031],12,7,-s*.36);
    m.cord(light,arc(13,t=>[s*(.036+.066*Math.sin(-2.1+4.3*t)),.047+.084*Math.cos(-2.1+4.3*t),.021]),.011,6);
  }else{
    const h=wolf?.191:.181;
    const tip=[s*(wolf?.044:.114),h,-.025];
    for(const [back,mat] of [[true,fur],[false,dark]]){
      m.patch(10,9,mat,(u,v)=>{
        const w=(u-.5)*2,t=Math.sin(v*1.57);
        const x=s*(mix(-.016,tip[0]*s,v)+w*(1-t*.83-v*.17)*.092);
        const z=-.016-.012*v+(back?-.04*(1-v):.013+.037*Math.abs(w))*(1-v);
        return [x,h*v,z,u,v,.63+.49*v];
      });
    }
    for(const side of [-1,1]){
      m.sweep(side>0?dark:light,arc(7,t=>{
        const x=s*(mix(-.016,tip[0]*s,t)+side*(1-.83*Math.sin(t*1.57)-t*.17)*.092);
        return [x,h*t,.032-.056*t,.001+.013*(1-t)];
      }),6);
    }
    for(let i=-2;i<=2;i++)lock(m,i%2?light:fur,[s*i*.017,-.019,.021],[s*(i*.011+.006),.05+.017*Math.cos(i*2),.047],.016);
  }
  m.mesh(bear?'Rounded ear':'Folded ear',ear,sheet);
}

function antler(joint,head,p,s){
  const crown=joint('Antler'+s,head,[s*.123,.157,-.054]);
  const m=new Sculpt();
  // Broad lower boughs, pale branching tips and a copper binding at the burr.
  const bough=(a)=>{
    const b=mirror(s,a);
    m.sweep((u,v)=>v>.61?ivory:v>.35?p.light:p.shadow,b,9);
    const ridge=b.map(([x,y,z,r])=>[x,y,z+r*.89,.001+r*.116]);
    m.sweep(bronze,ridge,5);
  };
  bough([[0,-.054,0,.077],[.028,.057,-.03,.072],[.117,.136,-.099,.056],
    [.238,.228,-.136,.048],[.331,.37,-.152,.039],[.37,.485,-.124,.026],[.362,.619,-.058,.002]]);
  bough([[.093,.12,-.083,.042],[.131,.247,-.065,.035],[.127,.343,-.013,.023],[.159,.467,.059,.001]]);
  bough([[.225,.221,-.139,.04],[.365,.272,-.107,.029],[.456,.353,-.036,.022],[.484,.44,.019,.001]]);
  bough([[.334,.37,-.15,.027],[.279,.466,-.122,.023],[.278,.55,-.042,.001]]);
  bough([[.019,.04,-.021,.031],[.083,.129,.083,.024],[.112,.221,.165,.001]]);
  for(let j=0;j<2;j++)m.cord(bronze,circle(.069,.017+.029*j,-.016).map(([x,y,z])=>[x+.015*s,y,z]),.008,6);
  foliage(m,[s*.069,.113,-.032],7,.081);
  m.mesh('Elder bough',crown,p.sheet);
}

function muzzle(head,joint,p){
  const {wolf,bear,apex,sheet,fur,light,face,ash,dark}=p;
  const w=bear?.253:apex?.215:.21,h=bear?.225:.217,length=bear?.344:apex?.355:.398;
  // y, width, cheek depth, bridge depth, vertical coordinate in the painting.
  const rows=[
    [-.123,.62,.092,.29,.018],[-.102,.78,.121,.92,.031],[-.071,.91,.138,.984,.089],
    [-.024,.986,.164,.944,.222],[.009,1,.179,.826,.344],[.043,1,.19,.63,.487],
    [.068,.994,.195,.552,.567],[.087,.969,.182,.507,.628],[.103,.964,.202,.51,.689],
    [.13,.923,.198,.489,.768],[.167,.837,.174,.428,.851],[.198,.618,.118,.31,.927],
    [.221,.307,.062,.158,.977],[.228,.028,.008,.028,.995]
  ];
  const m=new Sculpt();
  function mask([y,width,d,snout,v],t){
    const u=(t+1)*.5,x=t*w*width;
    const c=Math.sqrt(Math.max(0,1-t*t)),ridge=1-ease((Math.abs(t)-.238)/.422);
    const z=d*c+(snout*length-d)*ridge;
    return [x,y*h/.225,z,unit(.5+x/(2*w)),v,.83+.17*c];
  }
  m.patch(40,rows.length-1,face,(u,v,i,j)=>mask(rows[j],Math.sin((u-.5)*Math.PI)));
  m.patch(17,rows.length-1,fur,(u,v,i,j)=>{
    const a=Math.PI*u;
    return [w*rows[j][1]*Math.cos(a),rows[j][0]*h/.225,-.19*rows[j][1]*Math.sin(a),u,v];
  });
  m.oval(ash,[0,-.063,-.025],[w*.96,.117,.167],18,10);
  const snout=bear?.099:.076;
  m.loft(nose,[[-.104,.004,.005,length],[-.086,.66*snout,.035,length+.006],
    [-.055,snout,.049,length],[-.019,.92*snout,.043,length-.006],
    [-.006,.58*snout,.027,length-.011],[.003,.01,.01,length-.021]],18);
  m.oval(gum,[0,-.105,length*.565],[snout*1.068,.031,length*.413],14,6);
  m.oval(abyss,[0,-.114,.135],[.126,.066,.102],15,7);
  m.sweep(bear?ash:light,[[0,-.065,.164,.115,.055],[0,-.078,length*.73,snout*1.26,.057],
    [0,-.067,length*.905,snout*1.056,.049],[0,-.064,length*.989,snout*.631,.032]],15,[1,0,0]);
  for(const s of [-1,1]){
    m.oval(abyss,[s*snout*.565,-.048,length+.034],[snout*.241,.014,.013],10,5,s*.27);
    m.sweep(nose,mirror(s,[[.041,-.093,length-.015,.009],[snout*.952,-.109,length-.041,.015],
      [snout*1.142,-.113,length-.078,.012],[.108,-.108,length*.515,.013],[.124,-.093,.133,.011],[.123,-.074,.097,.003]]),7);
    m.sweep(ivory,mirror(s,[[snout*.824,-.099,length-.061,.015],[snout*.838,-.119,length-.058,.017],
      [snout*.78,-.152,length-.064,.009],[snout*.73,-.166,length-.077,.001]]),9);
    for(let i=0;i<4;i++){
      const x=snout*.97+.005*i,z=length-.103-.026*i;
      m.sweep(ivory,mirror(s,[[x,-.099,z,.011],[x,-.114,z,.012],[x,-.13,z-.004,.001]]),6);
    }
    for(let j=0;j<3;j++)for(let i=0;i<3;i++){
      m.oval(nose,[s*(snout*.58+.013*i),-.045-.013*j,length-.033-.024*i-.013*j],[.003,.003,.005],4,3);
    }
    const cheek=bear?.88:1.14;
    for(let i=0;i<11;i++){
      const y=.146-i*.022,a=(i%3)*.033;
      lock(m,i%4===0?dark:i%3===0?light:fur,
        [s*w*(.69+.13*Math.sin(i*.4)),y-.014,.058-a],
        [s*(w+.027+.044*Math.sin(i*.98)),y-cheek*(.102+.028*Math.sin(i*2.414)),-.116+a],
        .049,.023,[s,0,.29]);
    }
    const eye=mask(rows[7],(bear?.541:apex?.548:.59)/rows[7][1]);
    const [x,y,z]=eye;
    m.oval(p.glow,[s*x,y-.001,z+.002],[.016,.008,.0045],10,5,s*.291);
    m.oval(p.core,[s*x,y,z+.008],[.0045,.005,.002],6,4);
    // The painted lids pass over the eye rather than scaling the face itself.
    const lid=joint('Lid'+s,head,[s*x,y,z+.01]);
    const lidMesh=new Sculpt();
    lidMesh.patch(10,4,dark,(u,v)=>{
      const t=u*2-1;
      return [s*t*.053,(v-.5)*.055*(1-t*t)+.012*t,-.028*t-.014*t*t+.007,u,v];
    });
    lidMesh.mesh('Blink',lid,sheet);
    ears(joint,head,p,s);
    if(apex)antler(joint,head,p,s);
  }
  m.mesh(bear?'Grizzly mask':apex?'Briar mask':'Winter mask',head,sheet);
  const jaw=joint('Jaw',head,[0,-.096,.07]),j=new Sculpt(),len=length-.072;
  j.sweep(bear?ash:light,[[0,-.026,-.071,.093,.057],[0,-.036,.028,.139,.064],
    [0,-.055,len*.43,.103,.043],[0,-.062,len*.735,snout,.038],[0,-.053,len*.908,snout*.863,.03],
    [0,-.044,len*.993,.002,.014]],14,[1,0,0]);
  j.sweep(gum,[[0,-.012,0,.125,.036],[0,-.021,len*.45,snout*1.2,.029],
    [0,-.026,len*.82,snout,.017],[0,-.027,len*.964,snout*.5,.011]],12,[1,0,0]);
  j.oval(tongue,[0,-.01,len*.53],[.067,.019,len*.312],12,6);
  for(const s of [-1,1]){
    const x=s*snout*.7;
    j.sweep(ivory,[[x,-.032,len*.892,.014],[x,-.009,len*.899,.012],[x,.01,len*.879,.001]],7);
  }
  if(apex)wreath(j,[dark,ash],0,-.054,.06,.087,.068,.22,12,1.34);
  j.mesh('Hinged jaw',jaw,sheet);
}

function carvedHead(head,p){
  const m=new Sculpt();
  const rows=[
    [-.22,.072,.076,.036,.01],[-.181,.155,.14,.036,.076],[-.141,.195,.159,.036,.158],
    [-.091,.209,.178,.026,.254],[-.035,.245,.201,.011,.362],[.038,.248,.207,0,.499],
    [.081,.25,.188,0,.602],[.102,.252,.207,-.006,.663],[.154,.243,.218,-.017,.78],
    [.201,.223,.17,-.02,.891],[.221,.162,.126,-.03,.96],[.258,.06,.056,-.02,1]
  ];
  m.patch(26,rows.length-1,p.face,(u,v,i,j)=>{
    const [y,w,d,z,t]=rows[j],a=(u-.5)*Math.PI;
    const x=w*Math.sin(a),k=1-.6*Math.abs(x/w)**2;
    const bridge=bell(x,0,.039)*bell(y,-.041,.117)*.084;
    return [x,y,z+d*k+bridge,.5+.5*x/.25,t,.88+.12*Math.sin(1.8*i)];
  });
  m.patch(10,rows.length-1,p.fur,(u,v,i,j)=>{
    const [y,w,d,z]=rows[j],a=u*Math.PI;
    return [w*Math.cos(a),y,z+d*(.4-1.53*Math.sin(a)),u,v];
  });
  wedge(m,p.fur,0,.203,-.012,.202,.065,.165,-.04);
  wedge(m,p.ash,0,-.192,.133,.172,.066,.089);
  for(const s of [-1,1]){
    for(let j=0;j<3;j++)wedge(m,j===1?p.light:p.fur,s*(.176+.008*j),-.104+.098*j,.039,.096,.109,.111,-s*.24,j);
    m.sweep(p.glow,mirror(s,[[.066,.091,.197,.001],[.119,.084,.181,.011],[.155,.085,.166,.012],[.195,.107,.138,.002]]),6);
    wedge(m,p.ash,s*.126,.158,.153,.143,.053,.07,s*.243,s);
    lock(m,p.light,[s*.184,.177,.021],[s*.228,.254,-.094],.07,.047);
    m.sweep(p.glow,mirror(s,[[.24,.162,.067,.002],[.255,.046,.107,.004],[.219,.01,.139,.003],[.202,-.083,.135,.001]]),5);
  }
  foliage(m,[-.112,.222,.053],9,.071);
  m.mesh('Carved sentinel',head,p.sheet);
}

// Vertices in one transverse section share skin weights. Blend its three
// matrices once to bound the animated back accurately and cheaply in local space.
function bindBackBounds(back,columns){
  const box=back.boundingBox=new THREE.Box3();
  const {bones,boneInverses}=back.skeleton;
  const pose=bones.map(()=>new THREE.Matrix4());
  const blend=new THREE.Matrix4(),x=new THREE.Vector3();
  const {position,skinWeight}=back.geometry.attributes;
  const p=position.array,w=skinWeight.array;
  back.computeBoundingBox=()=>{
    box.makeEmpty();
    for(let i=0;i<bones.length;i++){
      pose[i].multiplyMatrices(back.bindMatrixInverse,bones[i].matrixWorld)
        .multiply(boneInverses[i]).multiply(back.bindMatrix);
    }
    const [pelvis,chest,neck]=pose.map(m=>m.elements);
    for(let first=0;first<position.count;first+=columns){
      const n=4*first;
      for(let i=0;i<16;i++)blend.elements[i]=w[n]*pelvis[i]+w[n+1]*chest[i]+w[n+2]*neck[i];
      for(let j=first;j<first+columns;j++)box.expandByPoint(x.fromArray(p,3*j).applyMatrix4(blend));
    }
  };
}

function quadruped(body,pelvis,torso,neck,p){
  const {bear,fur,ash,light,dark,sheet}=p,m=new Sculpt();
  // Longitudinal sections from tail to breastbone in the common bind pose.
  const sections=bear?[
    [-.716,.017,.049,.75],[-.677,.173,.193,.77],[-.58,.293,.312,.783],[-.421,.358,.359,.792],
    [-.22,.357,.374,.809],[-.028,.374,.397,.826],[.117,.397,.434,.863],[.243,.405,.452,.901],
    [.363,.391,.437,.9],[.482,.352,.389,.891],[.597,.281,.332,.902],[.672,.205,.236,.936],[.715,.034,.083,.939]
  ]:[
    [-.657,.009,.022,.697],[-.619,.121,.142,.71],[-.527,.19,.195,.711],[-.401,.224,.22,.715],
    [-.23,.184,.188,.74],[-.11,.187,.196,.742],[.034,.213,.237,.722],[.215,.244,.277,.709],
    [.352,.251,.299,.732],[.463,.236,.285,.753],[.587,.189,.219,.815],[.65,.091,.142,.856],[.681,.01,.061,.894]
  ];
  const divisions=30;
  m.patch(divisions,sections.length-1,(u,v)=>Math.abs(u-.5)>.384?(bear?dark:light):fur,(u,v,i,j)=>{
    const [z,width,r,y]=sections[j],a=(u-.5)*TAU,s=-Math.sin(a),c=Math.cos(a);
    return [width*s*(1+.088*c),y+r*c,z,v,.5+.5*c,.69+.34*c+.06*v];
  },true);
  const g=m.geometry(),indices=[],weights=[];
  for(let i=0;i<m.count;i++){
    const z=m.positions[i*3+2],hip=1-ease((z+.355)/.652),collar=ease((z-.378)/.405);
    indices.push(0,1,2,0);weights.push(hip,1-hip-collar,collar,0);
  }
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(indices,4));
  g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  const back=new THREE.SkinnedMesh(g,sheet);
  back.name='Flexing back';back.frustumCulled=false;
  body.add(back);body.updateWorldMatrix(true,true);
  back.bind(new THREE.Skeleton([pelvis,torso,neck]));
  bindBackBounds(back,divisions+1);
  g.addEventListener('dispose',()=>back.skeleton.dispose());

  // The shoulder ruff flows into a bib and the throat. Haunches and belly
  // have their own contour so that the animal can compress and extend.
  const ruff=new Sculpt(),r=bear?.366:.234;
  for(const s of [-1,1])for(let i=0;i<15;i++){
    const l=i%5,j=Math.floor(i/5),y=(bear?.31:.238)-.099*j-.026*l;
    const base=[s*r*(.39+l*.12+j*.109),y,.211-.061*l];
    const tip=[s*r*(.58+l*.117+j*.096),y-.118-.048*Math.sin(i*1.83),-.075-.067*l-.027*Math.cos(i*3)];
    lock(ruff,[ash,fur,fur,dark,ash][(i+j)%5],base,tip,bear?.094:.062,bear?.042:.033,[s,.52,.1]);
  }
  for(let i=-3;i<=3;i++){
    const q=i/3;
    lock(ruff,i%2===0?ash:fur,[r*.62*q,bear?.337:.259,.125],
      [r*.86*q,(bear?.42:.254)-.086*q*q,-.198-.052*Math.cos(i*2.6)],.061,.048,[0,.98,0]);
  }
  const rump=new Sculpt(),radius=bear?.341:.204;
  rump.oval(ash,[0,-.012,bear?-.111:-.083],[radius*.95,radius*.931,radius*.761],18,11);
  for(let j=0;j<2;j++)for(let i=-5;i<=5;i++){
    const t=i/5,l=Math.cos(i*2.194+j*2);
    const x=radius*t*.95,thickness=radius*Math.sqrt(1-t*t*.78);
    const y=(.827-.458*j)*thickness;
    lock(rump,[fur,dark,ash,fur][(i+j+5)%4],[x*.923,y,-.028-thickness*(.32+.42*j)],
      [x*(1.031+.073*l),y-radius*(.83+.175*l),-.079-thickness*(.798-.212*j)],
      .238*radius,.117*radius,[t,.26,-1]);
  }
  rump.mesh('Haunch pelt',pelvis,sheet);
  ruff.mesh(bear?'Honey hackles':'Winter ruff',torso,sheet);
  const bib=new Sculpt(),x=bear?.304:.207;
  bib.loft(fur,[[-.282,x*.47,.071,.07],[-.147,x,.22,.016],[-.021,x*1.09,.233,0],[.103,x,.193,.012],[.186,x*.69,.159,0],[.23,.013,.012,0]],17);
  bib.patch(18,13,p.heart,(u,v)=>{
    const t=u*2-1;
    return [x*t*(.61+.38*v),-.443+.495*v+.134*t*t*(1-v),
      .274-.117*t*t-.145*(1-v)**2+.013*Math.cos(t*9),u,v,.65+.41*v];
  });
  for(const s of [-1,1])for(let i=0;i<8;i++){
    const t=i/7;
    lock(bib,i%2?ash:fur,[s*x*(.64+.2*t),.139-.263*t,.142],
      [s*x*(1.21-.4*t),-.058-.34*t,.08+.08*t],.06,.026,[s,0,.54]);
  }
  bib.mesh('Guardian breast',neck,sheet);
  return back;
}

function bipedChest(pelvis,torso,neck,p){
  const {rock,fur,ash,dark,light,shadow,sheet}=p;
  const girdle=new Sculpt(),m=new Sculpt(),collar=new Sculpt();
  girdle.loft(dark,[[-.205,.125,.139],[-.152,.255,.178],[-.062,.346,.215],[.075,.314,.224],[.225,.24,.174],[.249,.17,.103]],rock?10:16);
  if(rock){
    for(let i=0;i<8;i++){
      const a=i*TAU/8;
      wedge(girdle,i%2===0?fur:light,.264*Math.sin(a),-.005,.165*Math.cos(a),.143,.136,.118,.21*Math.sin(a),i);
    }
  }else{
    wreath(girdle,[dark,fur,ash],0,.116,0,.286,.212,.347,21,1.21);
    wreath(girdle,[light,shadow],0,.123,0,.305,.227,.221,16,1.224,.16);
    for(let j=-2;j<=2;j++){
      const y=-.39+.074*Math.abs(j);
      lock(girdle,j%2?fur:p.heart,[.064*j,.051,.224],[.084*j,y,.234],.077,.035);
    }
  }
  girdle.mesh(rock?'Lichen girdle':'Root girdle',pelvis,sheet);
  m.loft(dark,[[-.388,.219,.147],[-.293,.273,.202],[-.168,.298,.211],[-.052,.374,.268],
    [.086,.441,.266],[.216,.443,.254],[.289,.354,.224],[.33,.156,.194],[.354,.034,.076]],rock?11:23);
  // This surface wraps around the ribcage, with the point relieved from the
  // abdomen so the inset survives a deep forward bend.
  m.patch(22,15,p.heart,(u,v)=>{
    const t=2*u-1,edge=Math.abs(t),k=rock?.93:1;
    return [t*(.233+.207*v),-.372+.677*v+.152*edge*(1-v),
      (.247+.089*Math.sin(2.24*v))*(1-.391*t*t)*k+.026+.008*Math.cos(t*12),u,v,.68+.39*v];
  });
  for(const s of [-1,1]){
    if(rock){
      for(let i=0;i<4;i++){
        const y=.147-.125*i,x=.367-.032*i;
        wedge(m,i%2?light:fur,x*s,y,.03,.144,.108,.198,.27*s,i);
        wedge(m,i%2?ash:fur,(x-.122)*s,y+.073,-.177,.198,.128,.118,-.28*s,i+1);
      }
      for(let i=0;i<3;i++){
        const x=s*(.177+i*.06),y=.225+.023*i;
        wedge(m,fur,x,y,.173,.103,.091,.084,.23*s,i);
      }
      const cracks=[[[.031,.232,.346],[.165,.174,.326],[.191,.143,.312],[.332,.194,.25]],
        [[.006,.15,.339],[.081,.079,.337],[.09,.047,.337],[.158,-.037,.309]]];
      for(const path of cracks)m.cord(p.glow,mirror(s,path),.0048,4);
    }else{
      for(let i=0;i<9;i++){
        const h=.211-.061*i;
        lock(m,i%3===0?light:fur,[s*(.329-i*.014),h,.162],
          [s*(.497-i*.016),h-.168,-.167],.073,.043,[s,.03,0]);
      }
      // Curled roots deliberately frame the inset without covering it.
      m.sweep(light,mirror(s,[[.388,.209,.057,.079],[.341,.172,.186,.053],[.319,.081,.247,.036],
        [.261,-.054,.264,.027],[.141,-.207,.286,.016],[.04,-.234,.291,.002]]),8);
      m.sweep(bronze,mirror(s,[[.37,.21,.137,.006],[.351,.145,.218,.008],[.312,.076,.272,.007],
        [.243,-.073,.28,.006],[.124,-.211,.297,.002]]),5);
      for(let i=0;i<8;i++)lock(m,i%2?fur:dark,[s*(.062+.037*i),.24,-.178],
        [s*(.109+.049*i),-.118-.12*Math.sin(i*2.746),-.301+.009*i],.087,.04,[0,0,-1]);
      foliage(m,[s*.317,.27,.153],8,.092);
    }
  }
  if(rock){
    for(let j=0;j<5;j++)wedge(m,j%2?light:fur,0,.264-.138*j,-.252,.18,.103,.088,-.02*j,j);
    m.loft(p.glow,[[.137,.004,.004,.344],[.209,.064,.019,.343],[.272,.004,.004,.332]],6);
    collar.loft(dark,[[-.116,.188,.157],[-.019,.203,.203],[.132,.169,.165]],10);
  }else{
    m.oval(p.glow,[0,.19,.35],[.041,.055,.018],9,6);
    wreath(collar,[dark,fur,ash],0,.127,0,.228,.182,.267,19,1.58);
    wreath(collar,[ash,light,fur],0,.075,0,.267,.228,.226,18,1.46,.163);
    collar.oval(fur,[0,0,0],[.255,.195,.179],15,8);
  }
  m.mesh(rock?'Runestone':'Living heartwood',torso,sheet);
  collar.mesh('Nape',neck,sheet);
}

function bipedArm(p,joint,torso,s){
  const {rock,fur,dark,ash,light,shadow,sheet}=p;
  const arm=joint('Arm'+s,torso,[s*(rock?.464:.45),.171,.008]);
  const fore=joint('Forearm'+s,arm,[0,rock?-.41:-.404,.005]);
  const hand=joint('Fist'+s,fore,[0,rock?-.379:-.382,.014]);
  const a=new Sculpt(),b=new Sculpt(),c=new Sculpt();
  if(rock){
    wedge(a,dark,0,-.179,0,.174,.265,.165,.13*s,s);
    for(let i=0;i<3;i++){
      wedge(a,i===1?light:fur,.044*s,-.141+.125*i,.002,.227,.147,.225,-s*(.24+.09*i),i+2*s);
    }
    wedge(a,ash,s*.015,.138,-.023,.203,.148,.207,-.21*s);
    foliage(a,[s*.076,.246,.076],11,.098);
    for(let j=0;j<3;j++){
      const x=(j-1)*.088;
      lock(a,fur,[s*x,.131,-.066],[s*(x+.085),.287+.08*Math.cos(1.69*j),-.124],.089,.071,[0,0,-1]);
    }
    wedge(b,light,0,-.19,0,.172,.292,.164,-.12*s,s);
    for(let j=0;j<3;j++)wedge(b,j===1?ash:fur,s*.017,-.1-j*.118,0,.207,.116,.201,-.22*s,j);
    b.cord(p.glow,mirror(s,[[.09,-.048,.151],[.042,-.143,.196],[.087,-.216,.19],[.064,-.294,.19],[.089,-.37,.157]]),.006,5);
    wedge(c,dark,0,-.085,.019,.193,.171,.173,-.136*s);
    for(let j=0;j<4;j++){
      const x=(j-1.5)*.082;
      wedge(c,j%2?fur:ash,x,-.128+.016*j,.104,.057,.116,.097,.071*j,j);
    }
    wedge(c,light,-s*.146,-.036,.114,.078,.101,.08,-.47*s);
  }else{
    a.loft(fur,[[-.479,.058,.058],[-.415,.123,.101],[-.297,.143,.135],[-.182,.172,.159],
      [-.04,.194,.194],[.082,.2,.194],[.178,.132,.152],[.21,.028,.041]],16);
    wreath(a,[ash,fur,dark],0,.096,0,.17,.155,.294,16,1.34,.26);
    wreath(a,[light,shadow],0,.158,0,.15,.141,.183,12,1.67);
    for(let i=0;i<4;i++){
      const z=(i-1.5)*.092;
      const y=.248+.071*Math.cos(i*2.31);
      a.sweep(light,mirror(s,[[.083,.025,z,.069],[.124,.121,z-.023,.059],[.204,y-.032,z-.081,.033],
        [.224+.072*Math.sin(2.74*i),y+.096,z-.115,.002]]),7);
    }
    foliage(a,[.138*s,.113,.107],10,.109);
    b.loft(dark,[[-.437,.071,.098],[-.383,.101,.112],[-.22,.149,.129],[-.079,.166,.163],[.071,.115,.109]],15);
    wreath(b,[shadow,light,dark],0,-.084,0,.124,.131,-.173,12,1.45);
    for(let i=0;i<6;i++){
      const a=i*TAU/6;
      lock(b,i%2?light:shadow,[.14*Math.sin(a),-.138,.14*Math.cos(a)],
        [.112*Math.sin(a+.47),-.398,.132*Math.cos(a+.47)],.063,.034,[Math.sin(a),0,Math.cos(a)]);
    }
    c.oval(fur,[0,-.069,.019],[.141,.141,.126],13,8);
    for(let i=0;i<4;i++){
      const x=(i-1.5)*.065,y=-.185+.018*Math.abs(i-1.25);
      c.sweep(ash,[[x,-.081,.041,.047],[x*1.08,y,.066,.039],[x*1.03,y-.035,.115,.029],[x*.98,y-.044,.152,.012]],8);
      c.sweep(ivory,[[x*1.07,y-.026,.086,.027],[x*1.07,y-.071,.133,.018],[x*.94,y-.072,.209,.001]],7);
    }
    c.sweep(light,mirror(-s,[[.098,-.029,.039,.051],[.145,-.063,.085,.041],[.116,-.113,.154,.031],[.075,-.117,.175,.004]]),8);
  }
  a.mesh(rock?'Crag':'Thorn mantle',arm,sheet);
  b.mesh(rock?'Basalt vambrace':'Root bracer',fore,sheet);
  c.mesh(rock?'Granite fist':'Raking talons',hand,sheet);
}

function pawGeometry(p,s,h){
  const {rock,bear,apex,fur,ash,dark,light,shadow}=p;
  const m=new Sculpt();
  // A flat bearing surface sits below the rounded digits. A separate heel
  // pad and toe pads stay legible during both heel strike and push-off.
  function padAt(x,z,width,depth,raise,mat){
    m.loft(mat,[[-h,.001,.001,z,x,.31],[-h,width*.81,depth*.94,z,x,.44],
      [-h+.012,width,depth,z,x,.61],[-h+raise,width*.78,depth*.75,z,x,.84]],
      rock?8:10);
  }
  if(rock){
    padAt(0,-.038,.149,.142,.102,dark);
    for(let j=-1;j<=1;j++)padAt(j*.108,.127,.061,.11,.079,ash);
    wedge(m,ash,0,.003,-.031,.172,.134,.153,s*.037,s);
    for(let j=-1;j<=1;j++)wedge(m,j===0?light:fur,j*.108,-.021,.123,.082,.102,.116,-.09*j,j);
    return m;
  }
  const n=bear?5:4,r=bear?.039:apex?.045:.03;
  const pad=bear?.132:apex?.138:.101;
  padAt(0,-.029,pad*.86,pad*.84,.58*h,abyss);
  m.oval(dark,[0,-.016,.015],[pad,h*.78,pad*1.1],13,8);
  m.oval(fur,[0,.022,-.012],[pad*.91,h,pad],12,6);
  for(let i=0;i<n;i++){
    const f=i-.5*(n-1),x=f*(bear?.054:apex?.065:.047);
    const z=pad*(1.017-.127*Math.abs(f));
    padAt(x,z+.18*r,r*.91,r*1.59,h*.429,claw);
    m.oval(apex?shadow:bear?ash:light,[x,-.39*h,z],[r,r*1.41,r*1.68],9,6,-.06*f);
    const end=z+r*(apex?2.4:2.13);
    m.sweep(apex?ivory:claw,[[x,-.34*h,z+r,.55*r],[x,-.41*h,z+r*1.51,.43*r],[x*1.031,-.71*h,end,.001]],6);
  }
  return m;
}

function legGeometry(parent,joint,limbs,p,s,rear=false){
  const {wolf,bear,rock,apex,sheet,fur,ash,dark,light,shadow}=p;
  const biped=rock||apex,front=!biped&&!rear;
  const name=s+':'+(rear?1:0),id=(s>0?'L':'R')+(biped?'':rear?'1':'0');
  const a=rock?.393:apex?.382:bear?.341:rear?.315:.297;
  const b=rock?.381:apex?.339:bear?.334:rear?.29:.291;
  const c=rock?0:apex?.177:rear?(bear?.188:.201):bear?.133:.114;
  const h=rock?.158:apex?.112:bear?.103:.079;
  const x=rock?.204:apex?.189:bear?.248:rear?.153:.172;
  const y=biped?-.055:bear?-.041:-.058;
  const upper=joint('Leg'+name,parent,[s*x,y,rear?-.02:front?.034:0]);
  const lower=joint('Shin'+name,upper,[0,-a,0]);
  const heel=c?joint('Hock'+name,lower,[0,-b,0]):null;
  const paw=joint('Paw'+name,heel||lower,[0,-(c||b),0]);
  const thigh=new Sculpt(),shin=new Sculpt(),ankle=new Sculpt();
  if(rock){
    wedge(thigh,light,0,-.179,0,.156,.258,.173,.096*s,s);
    wedge(thigh,fur,s*.036,-.316,.011,.146,.151,.153,-.1*s,1+s);
    wedge(shin,dark,0,-.148,0,.122,.203,.124,-.062*s);
    wedge(shin,fur,0,-.06,.034,.158,.133,.132,.15*s,s);
    wedge(shin,light,0,-.232,.012,.136,.125,.121,.12*s,2);
  }else{
    const size=apex?.179:bear?.186:rear?.134:.115,knee=apex?.123:bear?.121:wolf?.071:.088;
    const r=apex?.103:bear?.094:.059;
    thigh.loft(fur,[[-a-.078,knee*.3,knee*.47],[-a-.03,knee,knee],[-a*.73,size*.79,size*.976,0],
      [-a*.426,size,size*1.19,rear?.019:0],[-.033,size,size*1.14],[.088,size*.84,size*.89],[.167,size*.47,size*.54],[.184,.016,.028]],15);
    for(let i=0;i<7;i++){
      const t=i/6,mid=t*Math.PI;
      lock(thigh,i%3?ash:dark,[s*(size*.65+.023*Math.cos(mid)),-.035-.018*i,size*(.88-1.71*t)],
        [s*size*(.922+.061*Math.sin(i*2.1)),-.199-.06*t-.054*Math.cos(i*2.4),size*(.55-1.88*t)],size*.348,size*.145,[s,0,0]);
    }
    shin.loft(bear?ash:fur,[[-b-.038,r*.65,r*.875],[-b,r,r*1.09],
      [-b*.74,r*.91,r*1.09,-.009],[-b*.426,knee*.936,knee*1.132,-.023],[-.063,knee*1.1,knee*1.126],
      [.024,knee*.982,knee*1.037],[.063,knee*.63,knee*.59],[.085,.013,.008]],14);
    for(let i=0;i<4;i++)lock(shin,i%2?dark:ash,[s*knee*.322,-.068-.031*i,-.056],
      [s*knee*.62,-.171-.044*i,-knee*1.337-.029*Math.sin(i*2.34)],.039,.021,[0,0,-1]);
    if(apex){
      wreath(thigh,[light,shadow],0,-.065,0,.152,.146,.249,12,1.25);
      wreath(shin,[light,shadow],0,-.148,0,.11,.105,-.182,11,1.54);
    }
    ankle.loft(wolf?light:ash,[[-c-.011,r*.69,r*.71],[-c,r*1.07,r*1.06],[-.073,r,r*1.033],
      [-.036,r*.956,r*.939],[.019,r*1.06,r*1.162],[.063,r*.55,r*.481]],11);
    ankle.mesh('Pastern',heel,sheet);
  }
  thigh.mesh(front?'Scapula':'Haunch',upper,sheet);
  shin.mesh('Lower limb',lower,sheet);
  const foot=pawGeometry(p,s,h).mesh(rock?'Basalt foot':'Padded paw',paw,sheet);
  foot.geometry.computeBoundingBox();
  const {min,max}=foot.geometry.boundingBox;
  paw.userData.soleHeight=-min.y;
  limbs.push({id,upper,lower,heel,paw,sign:s,front,rear,a,b,c,h:-min.y,toe:max.z,heelEnd:min.z,biped});
}

function train(joint,pelvis,p){
  const {bear,apex,fur,light,dark,sheet}=p;
  const count=bear?1:4;
  let parent=pelvis;
  for(let i=0;i<count;i++){
    const name=['Tail','TailMid','TailFan','TailTip'][i];
    const w=bear?.121:apex?.086:[.087,.117,.128,.089][i];
    const len=bear?.184:apex?.153:.17;
    const tail=joint(name,parent,[0,i?0:bear?.06:.085,i?-len:apex?-.164:bear?-.266:-.19]);
    const m=new Sculpt(),end=i===count-1;
    m.sweep(end&&!bear?light:fur,[[0,0,.083,w*.72],[0,0,.046,w*.898],[0,0,-.053,w],
      [0,0,-len*.73,w*(end?.611:1.019)],[0,0,-len,w*(end?.027:.905)]],12,[1,0,0]);
    for(let j=0;j<10;j++){
      const a=TAU*j/10,s=Math.sin(a),c=Math.cos(a),u=w*(end?.41:1.24);
      lock(m,end&&!bear?light:j%2?fur:dark,[s*w*.73,c*w*.73,.031],[s*u,c*u,-len*(1.102+.197*Math.cos(1.71*j))],
        w*.389,w*.17,[s,c,0]);
    }
    m.mesh('Brush '+i,tail,sheet);parent=tail;
  }
}

export function sculptGuardian(root,formId,style){
  const p=palette(formId,style),{bear,rock,apex}=p,biped=rock||apex;
  const body=new THREE.Group();body.name='Balance';root.add(body);
  const rest=new Map(),joints={},limbs=[];
  function joint(name,parent,pos){
    const bone=new THREE.Bone();
    bone.position.set(...pos);bone.name=name;parent.add(bone);
    rest.set(bone,bone.position.clone());joints[name]=bone;
    return bone;
  }
  const pelvis=joint('Pelvis',body,biped?[0,rock?.857:.908,-.047]:[0,bear?.816:.749,-.39]);
  const torso=joint('Torso',body,biped?[0,rock?1.205:1.269,.014]:[0,bear?.921:.806,.326]);
  const neck=joint('Neck',torso,biped?[0,.269,.037]:[0,bear?.064:.098,.159]);
  const head=joint('Head',neck,biped?[0,rock?.146:.174,rock?.078:.143]:[0,bear?.104:.111,bear?.204:.182]);
  const skin=biped?null:quadruped(body,pelvis,torso,neck,p);
  if(rock)carvedHead(head,p);else muzzle(head,joint,p);
  if(biped)bipedChest(pelvis,torso,neck,p);
  for(const sign of [-1,1]){
    if(biped)bipedArm(p,joint,torso,sign);
    legGeometry(biped?pelvis:torso,joint,limbs,p,sign);
    if(!biped)legGeometry(pelvis,joint,limbs,p,sign,true);
  }
  if(!rock)train(joint,pelvis,p);
  return {body,joints,rest,limbs,biped,torso,skin,material:p.sheet,power:p.power};
}
