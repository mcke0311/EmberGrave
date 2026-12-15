// Presentation only: shifting never delays stats, damage, input or cooldowns.
import * as THREE from './vendor/three/three.module.min.js';
import {ease} from './character_motion3d.mjs?v=heraldry-1';

const durations={form_fang:.84,form_brute:1.0,form_stone:1.12,form_apex:1.08};
const colors={form_fang:['#8ab8f2','#ebfaff'],form_brute:['#c9a36a','#efcf92'],form_stone:['#4ac6be','#b1f8f5'],form_apex:['#a0ce70','#e1efaa']};
export const shiftDuration=(from,to)=>durations[to||from]||.9;
const copyPose=p=>({...p,ex:{...p?.ex,wildshape:null}});

export function createWildshapeController(){
  let initialized=false,lastForm=null,lastPose=null,lastMap=null,active=null;
  return {
    update(form,pose,dt,{map=null,dead=false}={}){
      if(!initialized||map!==lastMap||dead){initialized=true;active=null;}
      else if(form!==lastForm){
        // A second shift starts with whichever silhouette was actually dominant.
        const from=active?(active.elapsed/active.duration<.46?active.from:active.to):lastForm;
        const source=active&&from===active.from?active.pose:lastPose||pose;
        active=from===form?null:{from,to:form,elapsed:0,duration:shiftDuration(from,form),pose:copyPose(source)};
      }else if(active){
        active.elapsed+=Math.max(0,Math.min(.1,dt||0));
        if(active.elapsed>=active.duration)active=null;
      }
      lastMap=map;lastForm=form;lastPose=copyPose(pose);
      return active?{from:active.from,to:active.to,t:active.elapsed/active.duration,pose:active.pose}:null;
    }
  };
}

// The source gathers into a low, compact silhouette; the destination unfolds
// into a howl/roar, then yields smoothly to the current movement/combat pose.
export function shiftLayers(shift,pose){
  const t=Math.max(0,Math.min(1,shift.t)),reveal=ease((t-.253)/.374);
  return [
    {form:shift.from,alpha:1-reveal,amount:ease(t/.50),entering:false,pose:shift.pose||pose},
    {form:shift.to,alpha:reveal,amount:1-ease((t-.336)/.664),entering:true,pose}
  ];
}

// Add the gathering and emergence to the authored pose before grounding.
// This keeps the ankles planted and the hands on their solved grips.
export function gatherHuman(sample,shift){
  if(!shift?.amount)return sample;
  const {body,motion,drape}=sample,w=shift.amount;
  const spring=(shift.entering?1:0)*Math.sin(Math.PI*w);
  const add=(joint,x,y=0,z=0)=>{
    const r=body.rotations[joint]||(body.rotations[joint]=[0,0,0]);
    r[0]+=x;r[1]+=y;r[2]+=z;
  };
  body.height-=.213*w-.064*spring;
  body.offsetZ-=.076*w-.049*spring;
  add('Hips',.123*w,.134*w);
  add('Spine',.256*w-.226*spring,-.103*w,.041*w);
  add('Chest',.153*w-.149*spring,-.195*w);
  add('Head',.274*w-.195*spring,.194*w);
  add('UpperArmR',-.23*w-.646*spring,.213*w,-.528*spring);
  add('UpperArmL',-.22*w-.698*spring,-.19*w,.504*spring);
  if(motion.rootSpace){
    motion.position[1]+=.11*w+.18*spring;
    motion.position[2]+=.114*w+.04*spring;
    motion.rotation[0]+=.311*w-.274*spring;
    motion.rotation[2]-=.23*w;
  }
  drape[0]+=.35*w+.49*spring;drape[1]+=.44*spring;drape[2]+=.24*w;
  sample.expression[0]=Math.max(sample.expression[0],ease((w-.49)/.51));
  sample.expression[1]+=.51*spring;sample.expression[4]+=.28*w;
  return sample;
}

export function gatherGuardian(sample,form,shift){
  if(!shift?.amount)return sample;
  const w=shift.amount,rise=(shift.entering?1:0)*Math.sin(Math.PI*w);
  const bear=form==='form_brute',wolf=form==='form_fang',stone=form==='form_stone',quad=bear||wolf;
  const add=(joint,x=0,y=0,z=0)=>{
    const r=sample.rot[joint]||(sample.rot[joint]=[0,0,0]);
    r[0]+=x;r[1]+=y;r[2]+=z;
  };
  const move=(joint,y,z)=>{
    const p=sample.pos[joint]||(sample.pos[joint]=[0,0,0]);
    p[1]+=y;p[2]+=z;
  };
  move('Pelvis',-(quad?.123:.199)*w,-.078*w);
  move('Torso',-(quad?.174:.268)*w+(bear?.143:.063)*rise,.091*w-.041*rise);
  add('Pelvis',.076*w,.127*w);
  add('Torso',.223*w-(bear?.285:.19)*rise,.091*w-.14*rise);
  add('Neck',.125*w-(wolf?.288:.166)*rise);
  add('Head',.207*w-(wolf?.424:.267)*rise,-.195*w+.12*rise);
  if(!stone){
    add('Jaw',.075*w+.482*rise);add('Tail',.269*rise-.122*w,-.321*w);
    for(const s of [-1,1])add('Ear'+s,-.37*w+.19*rise);
  }
  if(!quad)for(const s of [-1,1]){
    add('Arm'+s,-.356*w-.741*rise,0,s*(.196*w+.637*rise));
    add('Forearm'+s,-.364*w-.173*rise);
    add('Fist'+s,-.16*w+.313*rise);
  }
  sample.light+=w+.94*rise;
  sample.blink=Math.max(sample.blink,ease((w-.621)/.379));
  return sample;
}

const bounds=new THREE.Box3();
export function applyShiftPose(model,amount,entering){
  if(amount<=0)return;
  // Preserve proportions throughout the reveal. The bend and stretch are
  // carried by the skeleton, with a small uniform change of silhouette.
  model.root.scale.multiplyScalar(1-(entering?.091:.064)*amount);
  model.root.updateMatrixWorld(true);
  if(model.formId){
    bounds.setFromObject(model.root);
    model.root.position.y-=bounds.min.y;
    model.root.updateMatrixWorld(true);
  }
}

export function drawShiftEffect(ctx,shift,scale=1,front=false){
  const t=Math.max(0,Math.min(1,shift.t)),envelope=Math.sin(Math.PI*t);
  if(envelope<=0)return;
  const [leaf,light]=colors[shift.to||shift.from]||colors.form_apex;
  const alpha=ctx.globalAlpha;ctx.save();ctx.scale(scale,scale);ctx.globalAlpha*=envelope;
  if(!front){
    const radius=18+38*ease(t/.72);
    const halo=ctx.createRadialGradient(0,-5,2,0,-5,radius);
    halo.addColorStop(0,light+'32');halo.addColorStop(.50,leaf+'1c');halo.addColorStop(1,leaf+'00');
    ctx.fillStyle=halo;ctx.save();ctx.scale(1,.48);ctx.beginPath();ctx.arc(0,-5,radius,0,Math.PI*2);ctx.fill();ctx.restore();
    ctx.strokeStyle=leaf;ctx.lineWidth=1.1;
    for(let ring=0;ring<2;ring++){
      const r=radius-ring*8;ctx.globalAlpha=alpha*envelope*(ring?.22:.5);ctx.beginPath();ctx.ellipse(0,0,r,r*.43,0,t*2+ring,Math.PI*1.7+t*2+ring);ctx.stroke();
    }
    for(let n=0;n<10;n++){
      const a=n*Math.PI/5+t*.5,r=radius-4,x=Math.cos(a)*r,y=Math.sin(a)*r*.43;
      ctx.beginPath();ctx.moveTo(x-2,y-2);ctx.lineTo(x,y+2);ctx.lineTo(x+2,y-2);ctx.stroke();
    }
  }else{
    // Two broken spirals carry leaves upward; keep the face and center readable.
    for(let n=0;n<18;n++){
      const u=(n/18+t*.85)%1,a=n*2.399+t*5.4,r=18+Math.sin(Math.PI*u)*16;
      const x=Math.cos(a)*r,y=-u*89+Math.sin(a)*r*.32;
      ctx.globalAlpha=alpha*envelope*Math.sin(Math.PI*u)*.82;ctx.fillStyle=n%3?leaf:light;
      ctx.save();ctx.translate(x,y);ctx.rotate(a+t*2);ctx.beginPath();
      if((shift.to||shift.from)==='form_stone'){ctx.moveTo(-2,-2);ctx.lineTo(2,-3);ctx.lineTo(3,1);ctx.lineTo(-1,3);}
      else{ctx.moveTo(-3,0);ctx.quadraticCurveTo(0,-3.5,4,0);ctx.quadraticCurveTo(0,2.2,-3,0);}
      ctx.closePath();ctx.fill();ctx.restore();
    }
    const flare=Math.exp(-Math.pow((t-.46)/.14,2));
    ctx.globalAlpha=alpha*envelope*flare*.45;
    const glow=ctx.createRadialGradient(0,-29,0,0,-29,35);
    glow.addColorStop(0,light+'b0');glow.addColorStop(.32,leaf+'55');glow.addColorStop(1,leaf+'00');
    ctx.fillStyle=glow;ctx.fillRect(-35,-64,70,70);
  }
  ctx.restore();
}
