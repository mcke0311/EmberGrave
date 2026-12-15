/* Each mantle has its own pattern, fastening, collar and shoulder pieces.
   The shoulders are anchored to the chest, the two loose ends catch up
   independently as the actor turns. One material covers all five finishes. */
import * as THREE from './vendor/three/three.module.min.js';
import {heraldryMap,swatch,tailorMap} from './character_finish3d.mjs?v=heraldry-1';
import {Sculpt,TAU,arc,unit,mix,ease,ink,gilt,enamel,dye,sculptMaterial} from './character_sculpt3d.mjs';

const cuts={
  vanguard:   {width:.308,flare:.082,length:1.072,folds:5,flex:.84,metal:'#dfae57',gem:'#569abe'},
  emberwitch: {width:.240,flare:.19,length:1.14,folds:4,flex:1.06,metal:'#f6b449',gem:'#ff571a'},
  gravebinder:{width:.284,flare:.108,length:1.17,folds:6,flex:.79,metal:'#bfa584',gem:'#3bd09c'},
  wildkeeper: {width:.311,flare:.067,length:.846,folds:4,flex:.55,metal:'#bda066',gem:'#73b68b'},
  veilranger: {width:.285,flare:.099,length:.87,folds:4,flex:1.10,metal:'#9cb4ba',gem:'#58bdda'}
};

const side=(s,rows)=>rows.map(([x,...r])=>[x*s,...r]);

// A domed, chased clasp with a fluted rim, an inset stone and pointed rays.
export function clasp(m,centre,r,alloy,jewel,points=8,aspect=1){
  const [x,y,z]=centre;
  m.patch(points*4,5,alloy,(u,v)=>{
    const a=u*TAU,outer=1+.22*Math.cos(points*a),w=r*mix(outer,.48,v);
    return [x+Math.sin(a)*w,y+Math.cos(a)*w*aspect,z+r*(v*.37+.13*Math.sin(3*Math.PI*v)),u,v,.60+.45*v];
  },true);
  m.oval(jewel,[x,y,z+r*.30],[r*.53,r*.53*aspect,r*.30],10,5);
}

function gorget(m,id,base,accent,metal,jewel){
  const witch=id==='emberwitch',grave=id==='gravebinder',ranger=id==='veilranger';
  const dark=ink('#211a20'),bone=ink('#dec393',.08,.49);
  // Rolled, overlapping scarf loops make a seamless transition into the neck.
  for(let j=0;j<3;j++){
    const fold=(a,v)=>{
      const front=Math.max(0,Math.cos(a)),bias=Math.sin(a)*(.023-j*.017);
      const w=.173-.025*j+.016*Math.sin(v*Math.PI),dip=front**2*(ranger?.084:grave?.056:.041);
      return [w*Math.sin(a),.078+j*.029+.053*v-dip+bias,
        (w+.025*front)*Math.cos(a)-.012];
    };
    m.patch(32,5,j===1?base:accent,(u,v)=>[...fold((u-.5)*TAU,v),u,v,.48+.42*v+.18*Math.sin(v*Math.PI)],true);
    if(j===0)m.cord(metal,arc(32,u=>fold(u*TAU,.14)),.003);
    if(j===2){
      // Turn the inner fold under the collar. From above this closes the
      // space between the rolled edge, the neck and the top of the doublet.
      const lining=(a,v)=>{
        const [x,y,z]=fold(a,1),t=v*Math.PI*.5,front=Math.max(0,Math.cos(a));
        const inside=.049+.017*front;
        const drop=front*(ranger?0:witch?.027:.019);
        return [mix(x,.052*Math.sin(a),1-Math.cos(t)),mix(y,.194-.017*front-drop,Math.sin(t))+.006*Math.sin(2*t),
          mix(z,inside*Math.cos(a)-.01,1-Math.cos(t))];
      };
      m.patch(32,6,accent,(u,v)=>[...lining((u-.5)*TAU,v),u,.69+.31*v,.85-.62*v],true);
      if(id!=='wildkeeper')m.cord(base,arc(32,u=>lining(u*TAU,.27)),.0032);
    }
  }
  if(witch){
    for(const s of [-1,1]){
      for(let j=0;j<3;j++){
        const blade=(u,v)=>{
          const a=.92+j*.55+u*.94,tip=(.45+.55*Math.sin(u*Math.PI))*(.8+.16*j);
          const r=.12+v*(.086+.075*tip)+.020*Math.sin(Math.PI*u);
          return [s*Math.sin(a)*r,.058-.045*u+v*tip*(.278+.027*j),Math.cos(a)*(r-.024)-.024*v];
        };
        m.patch(10,6,j===1?accent:base,(u,v)=>[...blade(u,v),u,v,.53+.68*v]);
        m.cord(metal,arc(11,t=>blade(t,1)),.005);
        m.cord(metal,arc(6,t=>blade(.50,t)),.003);
      }
    }
  }else if(grave){
    for(const s of [-1,1])for(let j=0;j<4;j++){
      // Paired collar bones curl back around the nape.
      const y=.124-j*.035;
      const ribs=side(s,[[.012,y-.066,.201,.005],[.073,y-.064,.189,.009],
        [.142,y-.033,.156,.012],[.194,y,.11,.015],[.212,y+.013,.016,.013],
        [.171,y+.035,-.093,.010],[.096,y+.078,-.133,.001]]);
      m.sweep(bone,ribs);
      m.oval(metal,ribs[1],[.012,.011,.012],7,4);
    }
  }else if(ranger){
    for(let j=0;j<3;j++){
      const scarf=arc(14,t=>{
        const a=.32+t*2.2,h=.08-.052*j-.074*Math.sin(t*Math.PI)+.08*t;
        const p=[.222*Math.cos(a),h,.184*Math.sin(a)+.019];
        return [p,[p[0]+.01,p[1]+.069,p[2]-.008],.7+.29*t];
      });
      m.ribbon(j===2?accent:base,scarf,.012);
      m.cord(j===2?metal:dark,scarf.map(row=>row[0]),.003);
    }
  }
  if(id!=='wildkeeper'){
    const centre=id==='vanguard'?[.151,.065,.172]:ranger?[-.156,.041,.16]:grave?[0,.013,.209]:[0,.032,.202];
    clasp(m,centre,grave?.042:ranger?.033:.041,metal,jewel,grave?4:ranger?6:8,witch||grave?1.45:1);
  }
}

function shoulders(m,id,base,accent,metal,jewel){
  const surface=swatch(id,2,'#fff4e9',id==='vanguard'?.47:.13,.55);
  for(const s of [-1,1]){
    if(id==='wildkeeper'){
      const ivory=ink('#d7be94',.06,.60);
      const fur=['#9a856a','#d0b897','#eed5a7','#fff3d9'].map(color=>swatch(id,3,color));
      // A pelt is longer at the outer seam and worn over the left arm.
      for(let j=0;j<3;j++)for(let i=0;i<15;i++){
        const a=-1.42+i*.21+j*.095,h=.122+.043*j+.024*Math.sin(i*7.41);
        const length=(s>0?.27:.21)-j*.035+.035*Math.cos(i*1.71);
        m.sweep(fur[j+(i%4===1?1:0)],arc(5,t=>{
          const b=a+.14*Math.sin(i*4+t*3),r=.134+.118*t+.046*Math.sin(t*2)-j*.015;
          const w=.0004+.055*(1-t*t)*(.66+.47*Math.sin(t*3));
          return [s*(.106+r*Math.cos(b)),h-t*length,.85*r*Math.sin(b)-.024-.029*t,w,w*.48,.60+.61*Math.sin(t*2.45)];
        }),6,[-s*Math.sin(a),0,Math.cos(a)]);
      }
      for(let j=0;j<4;j++){
        const x=.049+j*.037,y=.028+.014*j;
        m.sweep(ivory,side(s,[[x,y,.20,.011],[x+.008,y-.03,.201,.015],[x+.009,y-.062,.198,.01],[x-.004,y-.098,.184,.0003]]),7);
      }
      continue;
    }
    const ranger=id==='veilranger',witch=id==='emberwitch',grave=id==='gravebinder';
    if(ranger||witch){
      // Small overlapping vanes, each with its own raised quill.
      for(let j=0;j<(ranger?3:2);j++)for(let i=0;i<5;i++){
        const a=-1.24+i*.64+.1*j,r=.11+.015*j,h=.152-j*.038;
        const length=(witch?.17:ranger&&s<0?.231:.136)-.029*j;
        const feather=(u,v)=>{
          const t=1-v,b=a+.32*(u-.5)*2*(1-t**3)+t*.22;
          const w=r+length*(.56*t+.28*Math.sin(t*2.64))+.012*Math.sin(Math.PI*u);
          return [s*(.101+w*Math.cos(b)),h-length*t*(1+.054*Math.sin(i*3.1)),.91*w*Math.sin(b)-.016-.038*t];
        };
        m.patch(5,6,surface,(u,v)=>[...feather(u,v),.29+.45*u,.28+.40*v,.61+.40*Math.sin(u*3.14)+.27*v]);
        m.cord(metal,arc(5,t=>feather(.5,t)),.0027,4);
      }
      continue;
    }

    for(let j=0;j<3;j++){
      const shell=(u,v)=>{
        const a=(u-.5)*3.86,r=.146+.016*j+.002*Math.cos(a*5);
        const bevel=1-.54*v*v,down=grave?.123:.070;
        return [s*(.237+r*Math.cos(a)*bevel),.046+.105*v-j*down*.57-.025*Math.cos(a*3)*(1-v),
          Math.sin(a)*r*bevel-.016];
      };
      m.patch(22,6,surface,(u,v)=>[...shell(u,v),u,.30+.59*v,.67+.42*v]);
      m.cord(metal,arc(22,t=>shell(t,.01)),.005);
      for(let i=0;i<5;i++)m.oval(metal,shell(.1+i*.20,.12),[.007,.007,.007],6,3);
    }
  }
  if(id==='wildkeeper')clasp(m,[0,.012,.216],.049,metal,jewel,6,1.27);
}

export function createMantle(id){
  const cut=cuts[id],m=new Sculpt();
  const witch=id==='emberwitch',grave=id==='gravebinder',wild=id==='wildkeeper',ranger=id==='veilranger';
  const metal=gilt(cut.metal),jewel=enamel(cut.gem,.55);
  const base=swatch(id,3,id==='vanguard'?'#9ebbee':'#ffeddd');
  const accent=swatch(id==='vanguard'?'emberwitch':id,3,id==='vanguard'?'#d3ada7':'#c3bcc8');
  const crest=heraldryMap(id),free=[];
  const heraldry={...dye('#faede3',2),uv:[...crest.offset.toArray(),...crest.repeat.toArray()]};
  // View from behind: the whole emblem crosses a single continuous panel.
  // Slits and dags are made by shaping the lower edge, leaving the yoke intact.
  function train(u,v){
    const x=u*2-1,drop=1-v,abs=Math.abs(x),wave=x*cut.folds*Math.PI+drop*.66;
    const dart=1-Math.pow(Math.abs(Math.cos(3*x*Math.PI)),4);
    const shape=witch?1-.27*abs**3-.23*(1-ease(abs/.21)):
      grave?1-.32*abs+.057*dart:wild?1-.23*abs+.062*dart:ranger?.85-.31*x-.21*abs**3:.94-.15*x-.12*abs**4;
    const crown=.103-.072*(1-abs);
    const pleat=(.013+.016*drop)*Math.sin(wave)+.012*Math.sin(2*wave)*drop;
    const z=-.237+.105*abs**2-.107*drop+.024*drop*abs-pleat;
    const width=cut.width+cut.flare*drop+.019*Math.sin(drop*4.2);
    return [x*width+(ranger?-.084:witch?0:.046)*drop**2,crown-drop*cut.length*shape,z,
      1-u,.014+.972*v,.82+.19*Math.sin(wave-.6)-.34*v**6];
  }
  m.patch(44,15,heraldry,train);
  // A turned hem remains visible edge-on and covers the cut at a grazing angle.
  for(const line of [t=>train(t,0),t=>train(0,t),t=>train(1,t)]){
    const points=arc(38,t=>line(t).slice(0,3));
    m.cord(accent,points,.009,6);
    m.cord(metal,points.map(([x,y,z])=>[x,y+.002,z-.007]),.0032,5);
  }
  for(let i=0;i<m.count;i++){
    const y=m.positions[3*i+1];
    // Use positions at the seam so the embroidery and piping share weights.
    free.push(cut.flex*unit((.024-y)/cut.length)**1.58);
  }
  if(witch||grave||ranger){
    for(const s of [-1,1]){
      const start=m.count,colour=witch?accent:base;
      const end=(u,v)=>{
        const drop=1-v,w=.066*(1-.42*drop);
        const length=ranger?(s>0?.78:1.17):grave?.94:1.23;
        return [s*(.215+.14*drop+.041*Math.sin(drop*3.4))+w*(u*2-1),
          .082-drop*length*(1-.16*u),-.171-.21*drop-.021*Math.sin(u*Math.PI),u,v,.64+.4*u];
      };
      m.patch(7,10,colour,end);
      m.cord(metal,arc(10,t=>end(s>0?1:0,t).slice(0,3)),.004);
      for(let i=start;i<m.count;i++)free.push(cut.flex*unit((.08-m.positions[3*i+1])/1.05)**1.44);
    }
  }
  const panelEnd=m.count;
  // Shoulder bridge. It covers the top seam at the high isometric angle.
  m.patch(36,7,base,(u,v)=>{
    const a=(.11+1.78*u)*Math.PI,c=Math.cos(a);
    const outer=(1-v)*(.22+.78*ease(Math.min(u,1-u)/.135));
    return [Math.sin(a)*mix(.092,cut.width+.042,outer),.155-outer*(.11+.025*c)+.02*Math.sin(Math.PI*v),
      c*mix(.093,.228,outer)-.022,u,v,.64+.4*v];
  });
  gorget(m,id,base,accent,metal,jewel);
  const yokeCount=m.indices.length;
  shoulders(m,id,base,accent,metal,jewel);
  const mesh=m.mesh('ClassCape',new THREE.Group(),sculptMaterial(tailorMap(),crest),{
    trail(x,y,z,i){const w=free[i]||0;return [.16*x*w,.24*w,-.46*w];},
    swing(x,y,z,i){const w=free[i]||0;return [.30*w,.11*x*w,.41*x*w];},
    ripple(x,y,z,i){
      const w=free[i]||0,phase=5*w+15*x;
      return [.039*Math.sin(phase)*w,.059*Math.cos(phase)*w,.101*Math.sin(phase-1)*w];
    },
    fold(x,y,z,i){const w=free[i]||0;return [-x*.20*w,.119*w,-z*.83*w];}
  });
  // Keep only the undyed panel colours. The temporary sculpt also contains
  // the entire collar and pauldrons, which never change colour at runtime.
  const colors=mesh.geometry.attributes.color;
  const panelColors=m.colors.slice(0,3*panelEnd),allIndices=mesh.geometry.index.count;
  let last=-1;
  function fit(rank,bespoke,starter=false){
    mesh.visible=!bespoke;
    const variant=rank+(starter?4:0);
    if(last===variant)return;
    last=variant;
    // The higher-tier cuirasses have their own overlapping shoulder shells.
    mesh.geometry.setDrawRange(0,starter||rank===0?allIndices:yokeCount);
    const gain=[.64,.78,.92,1.07][rank];
    for(let i=0;i<panelColors.length;i++)colors.array[i]=panelColors[i]*gain;
    colors.needsUpdate=true;
    mesh.scale.set(1+.053*rank,.86+rank*.045,1+.055*rank);
  }
  return {mesh,fit};
}
