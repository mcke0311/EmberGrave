/* The standard carried props use the same paint and inlay as the clothing.
   Local origins and the moving children's pivots are the rig's contract. */
import * as THREE from './vendor/three/three.module.min.js';
import {Sculpt,TAU,arc,ink,gilt,sculptMaterial} from './character_sculpt3d.mjs';
import {tailorMap,swatch} from './character_finish3d.mjs?v=heraldry-1';
import {clasp} from './character_mantle3d.mjs?v=heraldry-1';

export function isStarterVest(item) {
  return item?.baseId==='quiltvest'&&!item.namedId&&item.family==='light';
}

const sides=[-1,1],mirror=(s,rows)=>rows.map(([x,...p])=>[s*x,...p]);
const rays={vanguard:8,emberwitch:6,gravebinder:4,wildkeeper:5,veilranger:3};
const set=(m,name,root)=>m.mesh(name,root,sculptMaterial(tailorMap()));

function finish(item,k){
  const p=item.material,chrome=new THREE.Color(p.metal),bright=chrome.clone().lerp(new THREE.Color('#e6edf4'),.53);
  const wood=new THREE.Color(p.wood).lerp(new THREE.Color('#bb8560'),.15);
  const dye=k.id==='emberwitch'?'#dd7a39':k.id==='gravebinder'?'#c0ae88':k.id==='wildkeeper'?'#a39a54':'#7c9ba4';
  const inlay=new THREE.Color(dye).lerp(new THREE.Color(p.trim),.5);
  return {...k,
    steel:ink(chrome,.62,.34),edge:ink(bright,.62,.29),bronze:gilt(inlay),
    wood:ink(wood,.07,.62),shade:ink(chrome.clone().multiplyScalar(.21),.46,.49),
    grip:swatch('vanguard',3,'#ceb3a4',.01,.73),
    glow:p.glow?{...k.gem,color:new THREE.Color(p.glow)}:k.gem
  };
}

function ring(m,mat,y,w,h,d=w){
  m.loft(mat,[[y-h,.82*w,.82*d,0,0,.69],[y-h*.68,w,d],[y+h*.64,w,d],[y+h,.85*w,.85*d]],12);
}
function winding(m,k,y1,y2,w,loops){
  const spiral=arc(loops*9,t=>{
    const a=t*TAU*loops;
    return [Math.sin(a)*w,y1+(y2-y1)*t,Math.cos(a)*w];
  });
  m.cord(k.grip,spiral,.0048,5);
}
function carvedWood(m,k,start,end,radius){
  m.loft(k.wood,[[start,radius*.61,radius*.61],[start+.027,radius,radius],
    [start+.158,radius*.96,radius],[end-.161,radius,radius*.95],[end-.014,radius*1.15,radius*1.13],[end,radius*.73,radius*.73]],10);
  for(const s of sides){
    m.cord(k.bronze,arc(12,t=>{
      const a=s*1.38+1.26*t;
      return [radius*Math.sin(a),start+.07+(end-start-.12)*t,radius*Math.cos(a)];
    }),.0028,4);
  }
}
function finial(m,k,y,r){
  const {trim,steel,glow}=k;
  m.loft(steel,[[-1.16,.04],[-.83,.72],[-.46,.97],[0,1.02],[.56,.83],[1,.53]]
    .map(([h,w])=>[y+h*r,w*r,w*r*.87]),8);
  ring(m,trim,y,r*1.052,.009,r*.92);
  if(k.rank>0)for(const s of sides)m.oval(glow,[0,y,s*r*.83],[r*.47,r*.63,.007],8,4);
}
function sword(m,k,small,two,plain){
  const wide=(small?.037:two?.058:.046)*(1+.038*k.rank),length=small?.35:two?1.02:.73;
  // Four independent bevels retain their hard normals in changing light.
  for(const side of sides)for(const face of sides){
    const rows=[[0,.68],[.063,1.04],[.18,.908],[.68,.789],[.874,.583],[1,.001]];
    const grid=(v,t)=>{
      const [h,w]=rows[v],ridge=.0117*(.75+.36*w)*Math.min(1,w*6);
      return [side*wide*w*t,.09+length*h,face*ridge*(1-t*.96)];
    };
    for(const [start,end,color] of [[0,.21,k.shade],[.21,.74,k.steel],[.74,1,k.edge]]){
      m.patch(1,5,color,(u,v,i,j)=>[...grid(j,start+(end-start)*u),u,v,.7+.31*Math.sin(3*v)]);
    }
    m.cord(k.bronze,rows.slice(0,-2).map((_,i)=>grid(i,.17)),.002,4);
  }
  if(plain){
    for(const side of sides){
      m.cord(k.edge,[[side*.041,.143,0],[side*.041,.214,0],[side*.036,.581,0],[side*.024,.73,0],[0,.818,0]],.0023,5);
    }
    clasp(m,[0,.112,.032],.031,k.trim,k.glow,rays[k.id],1.29);
  }
  const reach=small?.097:two?.177:.14;
  for(const s of sides){
    m.sweep(k.trim,mirror(s,[[0,.093,0,.029,.026],[reach*.26,.092,0,.028,.023],
      [reach*.62,.066,0,.019,.016],[reach*.88,.043,0,.017,.014],[reach,.052,0,.009,.009],
      [reach*1.095,.074,0,.0002]]),8,[0,1,0]);
    for(let j=0;j<k.rank;j++){
      const y=.11-.013*j;
      m.sweep(j%2?k.trim:k.steel,mirror(s,[[.012,.079,.008,.017,.012],[reach*.41,y,.007,.021,.008],
        [reach*.62,y+.017,.006,.012,.006],[reach*(.59+.119*j),y+.052,.005,.0004]]),6);
    }
  }
  for(const f of sides){
    m.oval(k.steel,[0,.101,.019*f],[.041,.058,.012],10,5);
    m.oval(k.glow,[0,.103,.031*f],[.016,.026,.007],8,4);
  }
}

function moon(m,k,y){
  const {steel,edge,plate,trim,glow}=k;
  carvedWood(m,k,.03,y+.028,.024);finial(m,k,y+.045,.041);
  const face=(u,v,s)=>{
    const a=(v-.55)*2.16;
    const x=.018+(.106+.168*u)*Math.cos(a)+.016*v;
    return [x,y-.078+(.068+.143*u)*Math.sin(a)+.053*v,
      s*(.034-.033*u+.014*Math.sin(u*Math.PI)),u,v,.63+.47*v];
  };
  m.sweep(steel,[[0,y-.052,0,.073,.024],[.086,y-.049,0,.071,.034],[.155,y-.046,0,.056,.016]],10,[0,1,0]);
  for(const s of sides){
    m.patch(10,14,(u,v)=>u>.81?edge:u>.62?steel:plate,(u,v)=>face(u,v,s));
    m.cord(trim,arc(14,v=>face(.51,v,s).slice(0,3)),.005,5);
    for(const v of [.235,.47,.72]){
      m.oval(trim,face(.39,v,s),[.008,.009,.007],6,3);
    }
    if(s>0)clasp(m,[.087,y-.054,.035],.038,trim,glow,rays[k.id]);
    else m.oval(glow,[.086,y-.054,-.037],[.022,.026,.009],8,5);
  }
  for(const v of [0,1])m.patch(10,1,steel,(u,t)=>face(u,v,t?1:-1));
  m.sweep(steel,[[-.013,y-.055,0,.041,.042],[-.093,y-.066,0,.048,.032],
    [-.137,y-.092,0,.032,.022],[-.206,y-.163,0,.0002]],8,[0,1,0]);
  ring(m,trim,y-.072,.046,.084);ring(m,trim,y-.194,.028,.015);
}

function sceptre(m,k,y,two){
  carvedWood(m,k,.03,y+.088,.024);
  const {trim,edge,plate,steel}=k;
  if(two){
    const rows=[[-.19,.049,.061],[-.174,.086,.099],[-.155,.091,.116],
      [-.119,.081,.099],[-.084,.068,.087],[0,.083,.099],[.084,.068,.087],
      [.119,.081,.099],[.155,.091,.116],[.174,.086,.099],[.19,.049,.061]];
    m.patch(8,rows.length-1,(u,v)=>v<.19||v>.81?edge:steel,(u,v,i,j)=>{
      const [x,d,h]=rows[j],a=u*TAU;
      const flat=x=>Math.sign(x)*Math.sqrt(Math.abs(x));
      return [x,y+flat(Math.cos(a))*h,flat(Math.sin(a))*d,u,v,.74+.28*Math.cos(a)];
    },true);
    for(const s of sides){
      m.oval(plate,[s*.191,y,0],[.011,.071,.063],8,5);
      m.oval(trim,[0,y,s*.083],[.063,.087,.014],10,5);
      m.oval(k.glow,[0,y,s*.094],[.027,.048,.016],8,5);
    }
  }else{
    m.loft(steel,[[-.126,.047],[-.052,.083],[.021,.09],[.086,.066],[.126,.044]].map(([v,r])=>[y+v,r,r]),12);
    for(let i=0;i<7;i++){
      const a=i*TAU/7;
      const rows=[[-.126,.049,.006],[-.058,.102,.026],[.028,.131,.028],[.104,.089,.018],[.16,.03,.001]];
      m.sweep(i%2?plate:edge,rows.map(([dy,r,w])=>[r*Math.sin(a),y+dy,r*Math.cos(a),w,.017]),6,[Math.sin(a),0,Math.cos(a)]);
    }
    finial(m,k,y+.149,.045);
  }
  ring(m,trim,y-.13,.051,.024);ring(m,k.bronze,y-.193,.033,.011);
}
function lance(m,k){
  carvedWood(m,k,-.55,1.23,.023);winding(m,k,-.244,.091,.023,10);
  for(const [h,r] of [[-.5,.03],[-.283,.032],[.12,.03],[1.03,.04],[1.116,.049]])ring(m,k.trim,h,r,.02);
  const end=[[1.113,.016,.015],[1.173,.032,.02],[1.23,.067,.03],[1.31,.051,.026],[1.52,.001,.001]];
  m.loft(k.steel,end,4);
  for(const s of sides){
    m.cord(k.edge,end.map(([y,x])=>[s*x,y,0]),.0035,5);
    m.sweep(k.trim,mirror(s,[[.013,1.105,0,.024,.017],[.061,1.121,0,.023,.014],
      [.086,1.166,0,.011,.009],[.093,1.228,0,.0003]]),6);
  }
  clasp(m,[0,1.196,.028],.023,k.trim,k.glow,4,1.54);
}
function branch(m,k,staff,plain){
  const {id,rank,wood,trim,glow,bone}=k;
  const h=staff?1.077:.417,r=staff?.066:.04,wild=id==='wildkeeper',grave=id==='gravebinder';
  const coils=plain?2:3+Number(rank===3);
  const shaft=staff?[[.012,-.55,0,.017],[-.012,-.31,0,.027],[0,.016,0,.024],[0,.30,0,.025],
    [-.018,.61,.013,.028],[.014,.808,0,.029],[-.003,.962,-.01,.04],[0,1.011,0,.029]]:
    [[0,.021,0,.017],[.012,.11,.006,.021],[-.017,.217,0,.016],[.009,.296,-.009,.024],[0,.355,0,.027]];
  m.sweep(wood,shaft,10);
  if(staff){
    winding(m,k,-.22,.089,.024,10);
    for(const [y,w] of [[-.492,.029],[-.259,.031],[.117,.029],[.813,.036],[.94,.044]])ring(m,trim,y,w,.016);
    finial(m,k,-.522,.033);
  }
  for(let j=0;j<coils;j++){
    const seed=j*TAU/coils;
    const vine=t=>{
      const a=seed+t*(wild?1.79:grave?.91:2.51);
      const lift=t*(grave?3.36:3.8),d=r*(.43+1.13*Math.sin(Math.PI*t)**2);
      return [Math.sin(a)*d,h+r*(lift-1.72),Math.cos(a)*d];
    };
    m.sweep(plain&&j===0?wood:grave?bone:trim,arc(12,t=>[...vine(t),r*(.33*(1-t**1.34)+.009),r*(.248-.24*t)]),7);
    if(staff||rank>0){
      const line=arc(8,t=>{
        const [x,y,z]=vine(t*.76);
        return [x*1.12,y,z*1.12];
      });
      m.cord(k.edge,line,.0024,5);
    }
    if(wild||rank>=2){
      const [x,y,z]=vine(.48);
      m.sweep(wild?wood:k.plate,[[x,y,z,.009],[x*1.24,y+r*.48,z*1.31,r*.22],
        [x*1.4,y+r*1.39,z*1.37,r*.12],[x*1.2,y+r*2,z*1.01,.0002]],6);
    }
  }
  const base=grave?bone:trim;
  m.loft(glow,[[-1.29,.06],[-.57,.87],[.26,.89],[.63,.69],[1.47,.002]].map(([y,w])=>[h+y*r,r*w,r*w]),6);
  ring(m,base,h-.123*(staff?1:.56),r*.74,.016);
  if(grave){
    for(const s of sides){
      m.sweep(bone,mirror(s,[[r*.18,h-1.21*r,r*.12,.011],[r*.72,h-.57*r,r*.76,.013],
        [r*.86,h+.524*r,r*.68,.009],[r*.56,h+1.082*r,r*.381,.0004]]),7);
    }
  }
  if(!plain){
    m.cord(k.bronze,arc(28,t=>[Math.sin(TAU*t)*r*1.29,h+Math.cos(TAU*t)*r*1.56,-.12*r]),.0036,5);
  }
}
function wing(m,k,s,plain){
  const curve=t=>[0,s*.53*t,-.022*t-.248*t**2.36+.024*Math.sin(4*Math.PI*t)*t*(1-t)];
  m.sweep(k.wood,arc(20,t=>[...curve(t),.023+.006*Math.sin(6*t)-.012*t,.026+.009*Math.sin(6*t)-.013*t]),10);
  for(const f of sides){
    const rim=(t,r)=>{const [,y,z]=curve(t);return [f*r,y,z+.018-.014*t];};
    m.cord(k.trim,arc(16,t=>rim(t,.015-.009*t)),.0035);
    const n=plain?1:2+k.rank;
    for(let j=0;j<n;j++){
      const start=.073+j*.089;
      const vane=arc(6,t=>{
        const [x,y,z]=rim(start+.27*t,.019);
        return [x,y,z+.012+t*(1-t)*.134,.003+.018*Math.sin(Math.PI*t),.005];
      });
      m.sweep(j%2?k.trim:k.plate,vane,6,[0,0,1]);
      m.cord(k.edge,vane.map(([x,y,z,w])=>[x,y,z+w*.84]),.0028,5);
    }
    m.oval(k.glow,rim(.066,.022),[.007,.019,.012],8,5);
  }
  m.sweep(k.trim,arc(6,t=>[...curve(.827+.173*t),.018-.01*t]),8);
}
function missile(k,bow,root){
  const arrow=new THREE.Group();arrow.name=bow?'Flight':'Bolt';root.add(arrow);
  const m=new Sculpt(),a=bow?-.08:.02,b=bow?.695:.519,y=bow?0:.055;
  m.sweep(k.wood,[[0,y,a,.0055],[0,y,b,.0055]],6);
  m.sweep(k.edge,[[0,y,b-.024,.004],[0,y,b,.018],[0,y,b+.062,.0002]],4);
  for(let i=0;i<3;i++){
    const x=Math.cos(TAU*i/3),h=Math.sin(TAU*i/3);
    m.ribbon(k.cloth,[[[0,y,a+.019],[.021*x,y+.021*h,a+.008]],
      [[0,y,a+.072],[.024*x,y+.024*h,a+.054]],[[0,y,a+.113],[.005*x,y+.005*h,a+.119]]],.001,2);
  }
  set(m,'Fletching',arrow);return arrow;
}

function ranged(m,k,bow,plain,root){
  const bowLimbs=[];
  if(bow){
    m.loft(k.grip,[[-.117,.023,.025,.2],[-.087,.026,.032,.2],[0,.03,.027,.2],[.087,.026,.032,.2],[.117,.023,.025,.2]],10);
    for(const s of sides){
      const limb=new THREE.Group();limb.name=s>0?'BowUpperLimb':'BowLowerLimb';
      limb.position.set(0,s*.10,.2);limb.userData.side=s;root.add(limb);
      const arch=new Sculpt();wing(arch,k,s,plain);set(arch,'Swept wing',limb);bowLimbs.push(limb);
    }
  }else{
    m.sweep(k.wood,[[0,-.034,-.17,.029,.038],[0,-.032,-.083,.043,.049],
      [0,-.011,.037,.039,.043],[0,-.003,.207,.051,.04],[0,.007,.344,.036,.03]],10);
    m.sweep(k.grip,[[0,-.161,-.073,.021,.018],[0,-.104,-.051,.037,.025],[0,-.009,-.057,.033,.039]],9);
    for(const s of sides){
      const shape=arc(12,t=>[s*.37*t,0,.36-.17*t*t]);
      m.sweep(k.plate,shape.map(([x,y,z],i)=>[x,y,z,.029-.012*i/12,.035-.022*i/12]),8,[0,1,0]);
      m.cord(k.trim,shape.map(([x,y,z])=>[x,y+.023,z]),.004,6);
      m.oval(k.glow,[s*.116,.03,.349],[.018,.011,.018],8,5);
    }
  }
  const g=new THREE.BufferGeometry(),pts=bow?[0,-.63,-.07,0,0,-.08,0,.63,-.07]:[-.37,0,.19,0,0,.02,.37,0,.19];
  g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
  const string=new THREE.Line(g,new THREE.LineBasicMaterial({color:'#c8ad84'}));root.add(string);
  Object.assign(root.userData,{bowLimbs,string,arrow:missile(k,bow,root),projectileSocket:bow?[0,0,.2]:[0,.055,.36]});
}

export function carriedProp(item,kit){
  const k=finish(item,kit),root=new THREE.Group(),m=new Sculpt();
  const two=item.twoHand,category=item.family.split('_')[0];
  const plain=!item.namedId&&['ashstaff','gnarlwand','huntbow','shortsword'].includes(item.baseId);
  const support={bow:[0,0,.2],crossbow:[0,-.045,.16],staff:[0,.30,0],spear:[0,.26,0]};
  root.name=item.name;
  Object.assign(root.userData,{
    itemKey:item.key,category,
    primary:category==='crossbow'?[0,-.07,-.065]:[0,0,0],
    support:two?(support[category]||[0,-.2,0]):null,
    arrow:null,string:null,bowLimbs:[]
  });
  if(!Object.hasOwn(support,category)){
    const gripLength=two?.32:.18;
    m.loft(k.grip,[[-gripLength,.021,.021],[.065,.021,.021]],10);
    winding(m,k,-gripLength,.046,.021,two?11:7);
    ring(m,k.trim,-gripLength,.026,.012);
    ring(m,k.trim,.048,.027,.013);
    finial(m,k,-gripLength-.027,.032);
  }
  if(category==='sword'||category==='dagger')sword(m,k,category==='dagger',two,plain);
  else if(category==='axe')moon(m,k,two?.9:.54);
  else if(category==='mace')sceptre(m,k,two?.84:.53,two);
  else if(category==='spear')lance(m,k);
  else if(category==='wand'||category==='staff')branch(m,k,category==='staff',plain);
  else if(category==='bow'||category==='crossbow')ranged(m,k,category==='bow',plain,root);
  set(m,item.name,root);
  return root;
}
