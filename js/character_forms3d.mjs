/* Rigs for the four Wildkeeper transformations. The simulation supplies
   immutable foot anchors. Both the armory and live play solve the same frame. */
import * as THREE from './vendor/three/three.module.min.js';
import {disposeMaterials} from './character_materials3d.mjs?v=painted-1';
import {lowestBoxY} from './character_sculpt3d.mjs';
import {sculptGuardian} from './character_creatures3d.mjs';
import {sampleGuardian} from './character_form_motion3d.mjs';

export const FORM_STYLES=Object.freeze({
  form_fang:{name:'Wolf Form',footprint:1.1,fur:'#9ba6b8',mane:'#435063',glow:'#55bafa',stride:.65},
  form_brute:{name:'Bear Form',footprint:1.5,fur:'#975d36',mane:'#4a2c1d',glow:'#ffaf3b',stride:.36},
  form_stone:{name:'Stone Form',footprint:1.12,fur:'#777e86',mane:'#374447',glow:'#59efe5',stride:.26},
  form_apex:{name:'Wrath of the Wild',footprint:1.45,fur:'#564734',mane:'#30261e',glow:'#c6fc9f',stride:.55}
});

const down=new THREE.Vector3(0,-1,0);
const clamp=THREE.MathUtils.clamp;
export function createWildshape(formId){
  const style=FORM_STYLES[formId];
  if(!style)throw new Error('Unknown Wildkeeper form: '+formId);
  const root=new THREE.Group();root.name=style.name;
  const {body,joints,rest,limbs,biped,torso,skin,material,power}=sculptGuardian(root,formId,style);
  const stone=formId==='form_stone',bear=formId==='form_brute';
  // These forms keep their meshes throughout their lifetime. Only the
  // skinned back changes its local bounds while the creature moves.
  const surfaces=[];
  root.traverse(o=>{
    if(!o.isMesh)return;
    if(!o.isSkinnedMesh&&!o.geometry.boundingBox)o.geometry.computeBoundingBox();
    surfaces.push({world:o.matrixWorld,box:o.isSkinnedMesh?o.boundingBox:o.geometry.boundingBox});
  });
  const target=new THREE.Vector3(),direction=new THREE.Vector3(),bend=new THREE.Vector3(),knee=new THREE.Vector3();
  const proximal=new THREE.Quaternion(),distal=new THREE.Quaternion(),ankle=new THREE.Quaternion(),euler=new THREE.Euler();
  for(const leg of limbs){
    leg.origin=new THREE.Vector3();leg.mark=new THREE.Vector3();leg.hock=new THREE.Vector3();
  }
  function solveContacts(contacts){
    // First choose the hock angle. It points forward through push-off and
    // folds as the paw clears the ground. A front elbow folds behind its
    // shoulder, a rear stifle in front of its hip.
    for(const leg of limbs){
      const foot=contacts.find(f=>f.id===leg.id);
      if(!foot)continue;
      const {upper,origin,mark,front,rear,a,b,c,h,hock}=leg,parent=upper.parent;
      origin.copy(upper.position).applyQuaternion(parent.quaternion).add(parent.position);
      const pitch=foot.pitch||0;
      const sole=h*Math.cos(pitch)+Math.sin(pitch)*(pitch>0?leg.toe:leg.heelEnd);
      mark.set(foot.x,sole+(foot.y||0),foot.z);
      const dx=mark.x-origin.x-body.position.x,dz=mark.z-origin.z-body.position.z;
      const base=front?.146:rear?bear?.547:.738:.522;
      const stretch=rear?THREE.MathUtils.smoothstep(-dz,.105,.447):0;
      const lean=clamp(base*(1-stretch)+.93*dz+.62*pitch+.56*(foot.y||0),-.75,1.29);
      hock.set(dx*.49,-Math.cos(lean),Math.sin(lean)).setLength(c);
      mark.sub(hock);
      const reach=Math.sqrt(Math.max(.012,(a+b-.003)**2-(dx-hock.x)**2-(dz-hock.z)**2));
      body.position.y=Math.min(body.position.y,reach+mark.y-origin.y);
    }
    for(const leg of limbs){
      const foot=contacts.find(f=>f.id===leg.id);
      if(!foot)continue;
      const {upper,lower,paw,heel,sign,front,rear,a,b,origin,mark,hock}=leg;
      target.copy(mark).sub(origin).sub(body.position);
      const d=clamp(target.length(),Math.abs(a-b)+.001,a+b-.00001);
      direction.copy(target).normalize();
      bend.set(sign*(front?.13:rear?.24:.29),0,front?-1:1);
      bend.addScaledVector(direction,-direction.dot(bend)).normalize();
      const along=(a*a-b*b+d*d)/(2*d);
      knee.copy(direction).multiplyScalar(along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)));
      proximal.setFromUnitVectors(down,direction.copy(knee).normalize());
      distal.setFromUnitVectors(down,direction.copy(target).sub(knee).normalize());
      upper.quaternion.copy(upper.parent.quaternion).invert().multiply(proximal);
      lower.quaternion.copy(proximal).invert().multiply(distal);
      if(heel){
        ankle.setFromUnitVectors(down,hock.normalize());
        heel.quaternion.copy(distal).invert().multiply(ankle);
      }else ankle.copy(distal);
      paw.quaternion.copy(ankle).invert().multiply(proximal.setFromEuler(
        euler.set(foot.pitch||0,foot.yaw??sign*(biped?.223:.077),0,'YXZ')));
    }
  }
  let evaluatedContacts=null;
  function applyPose(s){
    for(const [j,pos] of rest){
      j.position.copy(pos);j.rotation.set(...(s.rot[j.name]||[0,0,0]));
      if(s.pos[j.name])j.position.add(target.set(...s.pos[j.name]));
    }
    torso.position.y+=s.breath;
    body.rotation.set(...s.bodyRot);body.position.set(...s.bodyPos);
    if(s.contacts)solveContacts(s.contacts);
    if(s.fallWeight<1){
      // Release the planted pose over the first part of a collapse.
      const folded=[];
      for(const leg of limbs)for(const j of [leg.upper,leg.lower,leg.heel,leg.paw])if(j)folded.push([j,j.quaternion.clone()]);
      solveContacts(s.gait.feet.map(f=>({...f,y:0,pitch:0})));
      for(const [j,q] of folded)j.quaternion.slerp(q,s.fallWeight);
    }
    if(!s.from)return;
    const saved=[];
    for(const j of rest.keys())saved.push([j,j.position.clone(),j.quaternion.clone()]);
    const bp=body.position.clone(),bq=body.quaternion.clone();
    applyPose(s.from);
    const t=s.blendWeight;
    for(const [j,p,q] of saved){j.position.lerp(p,t);j.quaternion.slerp(q,t);}
    body.position.lerp(bp,t);body.quaternion.slerp(bq,t);
    if(s.contacts&&s.from.contacts)solveContacts(s.contacts);
  }
  function support(s){
    const grounded=s.state==='airborne'?0:1;
    return s.from?THREE.MathUtils.lerp(support(s.from),grounded,s.blendWeight):grounded;
  }
  function animate(pose={}){
    const p=sampleGuardian(formId,pose);
    evaluatedContacts=p.contacts;
    root.position.y=0;applyPose(p);
    power.value=p.light??1;
    if(!stone)for(const sign of [-1,1])joints['Lid'+sign].scale.y=.001+(p.blink||0);
    root.updateMatrixWorld(true);
    if(skin)skin.computeBoundingBox();
    const w=support(p);
    if(w>0){
      let floor=Infinity;
      for(const {world,box} of surfaces)floor=Math.min(floor,lowestBoxY(world.elements,box));
      root.position.y=-floor*w;
      root.updateMatrixWorld(true);
    }
  }
  function dispose(){
    root.traverse(o=>o.geometry?.dispose());
    disposeMaterials([material]);
  }
  animate({state:'idle',t:0});
  return {root,classId:'wildkeeper',formId,joints,animate,equip(){},dispose,get contacts(){return evaluatedContacts;}};
}
