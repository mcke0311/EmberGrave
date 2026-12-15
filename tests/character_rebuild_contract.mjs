/* Run with node tests/character_rebuild_contract.mjs. Exercises live meshes
   and their animated surfaces, including changes outside the main armature. */
import assert from 'node:assert/strict';
import {Vector3,Ray} from '../js/vendor/three/three.module.min.js';
import {modelTestData} from './unique_models3d_helpers.mjs';
import {createCharacter,CLASS_STYLES,STATES} from '../js/character3d.mjs';
import {resolveCharacterVisual,WEAPON_FAMILIES} from '../js/character_catalog3d.mjs';
import {createWildshape,FORM_STYLES} from '../js/character_forms3d.mjs';

const {data}=modelTestData(),seen=new WeakSet(),v=new Vector3();
let checks=0,geometries=0,frames=0;
function check(test,message){assert.ok(test,message);checks++;}
const pose=(state,t,extra={})=>({state,t,ang:.93,ex:{walkPh:t*2*Math.PI,...extra}});
function frame(model,p){
  model.animate(p);frames++;
  const signature=[];
  model.root.traverseVisible(o=>{
    if(o.isMesh||o.isBone)signature.push(...o.matrixWorld.elements,...(o.morphTargetInfluences||[]));
  });
  check(signature.every(Number.isFinite),model.root.name+' '+p.state+' has a non-finite transform');
  return signature;
}
function verifyMesh(mesh){
  const g=mesh.geometry;
  if(!g||seen.has(g))return;
  seen.add(g);geometries++;
  const label=mesh.name||mesh.parent.name,{position,skinWeight,skinIndex,finish}=g.attributes;
  for(const a of [...Object.values(g.attributes),...Object.values(g.morphAttributes).flat()]){
    check(a.count===position.count && a.array.every(Number.isFinite),label+' malformed attribute');
  }
  if(g.index)check(g.index.array.every(i=>i<position.count),label+' triangle out of range');
  if(finish)check(finish.itemSize===3&&g.attributes.uv&&g.attributes.color,label+' incomplete surface');
  if(!mesh.isSkinnedMesh)return;
  check(skinIndex.array.every(i=>i<mesh.skeleton.bones.length),label+' invalid joint');
  let worst=0;
  for(let i=0;i<skinWeight.count;i++){
    const sum=skinWeight.getX(i)+skinWeight.getY(i)+skinWeight.getZ(i)+skinWeight.getW(i);
    worst=Math.max(worst,Math.abs(sum-1));
  }
  check(worst<1e-5,label+' skin weights total incorrectly');
}

// Check the deformed hem, including vertices that are not in the rest bounds.
function lowestPoint(mesh){
  const g=mesh.geometry;
  let y=Infinity;
  for(let i=0;i<g.attributes.position.count;i++){
    mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);
    y=Math.min(v.y,y);
  }
  return y;
}
// The front slit is shorter than the rest of the lining. A misplaced knee
// weight used to pull it through the embroidery during the forward stride.
// Cast from its central seam towards the tabard in the moving panel frame.
function liningBehindApron(coat){
  const {index,attributes:{skinIndex:bone,skinWeight:weight}}=coat.geometry;
  const points=new Map(),seam=[],ray=new Ray();
  ray.direction.set(0,0,1).applyQuaternion(coat.skeleton.bones[0].quaternion);
  for(let i=0;i<bone.count;i++){
    if(bone.getX(i)!==0)continue;
    if(!bone.getZ(i))points.set(i,coat.getVertexPosition(i,new Vector3()));
    else if(!weight.getZ(i)&&!weight.getW(i))seam.push(coat.getVertexPosition(i,new Vector3()));
  }
  const triangles=[];
  for(let i=0;i<index.count;i+=3){
    const a=points.get(index.getX(i));
    if(a)triangles.push([a,points.get(index.getX(i+1)),points.get(index.getX(i+2))]);
  }
  // The very top row is tucked inside the belt, above the apron hinge.
  const covered=seam.filter(p=>{
    ray.origin.copy(p);
    return triangles.some(([a,b,c])=>ray.intersectTriangle(a,b,c,false,v));
  });
  return seam.length>1&&covered.length>=seam.length-1;
}
const same=(a,b)=>a.length===b.length&&a.every((val,i)=>Math.abs(val-b[i])<1e-7);
const morph=(o,key)=>o.morphTargetInfluences[o.morphTargetDictionary[key]];
const shapes=new Set(),gestures=new Set();
for(const id of Object.keys(CLASS_STYLES)){
  const m=createCharacter(id),byName=name=>m.root.getObjectByName(name);
  const face=byName('Face'),cape=byName('ClassCape'),coat=byName('SplitCoat'),spell=byName('ClassCastingFocus');
  const outfit=Object.fromEntries(Object.entries(data.PLAYER_STARTER_LOADOUTS[id]).map(([k,baseId])=>[k,{baseId}]));
  const wear=()=>m.equip(resolveCharacterVisual(data,id,outfit).equipment);
  const facePoints=face.geometry.attributes.position.array;
  shapes.add(facePoints.join(','));
  m.root.traverse(verifyMesh);
  for(const tier of [-1,0,4,7,13]){
    if(tier>=0)for(const slot of ['head','chest','belt','boots','gloves']){
      outfit[slot]={baseId:(slot==='head'?'helm':slot)+'_t'+tier};
    }
    wear();
    const p=pose('walk',.27),base=frame(m,p),mounted=m.weapon.parent;
    m.root.traverseVisible(verifyMesh);
    const fingers=[];
    m.root.traverseVisible(o=>{if(o.morphTargetDictionary?.open!==undefined)fingers.push(o);});
    check(fingers.length===2,id+' lost its articulated hands at tier '+tier);
    frame(m,pose('cast',.43));
    check(spell.visible&&morph(face,'scowl')>.6,id+' missed the casting accent');
    const staff=m.weapon.userData.category==='staff';
    const expected=staff?m.weapon.localToWorld(v.set(0,1.05,0)):m.joints.HandL.localToWorld(v.set(0,-.109,.074));
    m.root.worldToLocal(expected);
    if(!staff){expected.y+=.059;expected.z+=.026;}
    check(spell.position.distanceTo(expected)<1e-5,id+' spell detached from hand or staff');
    frame(m,pose('idle',1,{cinematic:{conversation:true,time:2.25,gesture:.9}}));
    check(!spell.visible&&m.weapon.parent===m.joints.Chest,id+' failed to stow');
    check(morph(face,'speak')>.3&&fingers.some(f=>morph(f,'open')>.6),id+' lost speech or finger motion');
    if(tier===-1)gestures.add(m.joints.HandR.matrixWorld.elements.map(n=>n.toFixed(3)).join(','));
    frame(m,pose('idle',.56,{cinematic:{clip:'kneel',time:2,u:.56}}));
    check(m.joints.ShinR.getWorldPosition(v).y<.21,id+' knee never descends');
    frame(m,pose('dead',1));
    check(morph(face,'blink')>.99,id+' eyes open after death');
    check(same(base,frame(m,p))&&m.weapon.parent===mounted,id+' held on to a previous pose');
    if(tier!==-1&&tier!==13)continue;
    let blink=0;
    for(let i=0;i<90;i++){
      frame(m,pose('idle',i/30));blink=Math.max(blink,morph(face,'blink'));
    }
    check(blink>.8,id+' does not blink');
    for(const state of [...STATES,'channel','charge','spin','run']){
      if(state==='dead'||state==='death')continue;
      let min=Infinity;
      for(let i=0;i<=8;i++){
        frame(m,pose(state,i/8,state==='run'?{speed:5}:{}));
        min=Math.min(min,lowestPoint(coat),lowestPoint(cape));
        if(['emberwitch','gravebinder'].includes(id)&&['walk','run','kick','search'].includes(state)){
          check(liningBehindApron(coat),id+' lining crossed the tabard in '+state+' at '+i/8);
        }
      }
      check(min>=-.006,id+' '+state+' hem below ground at '+min);
    }
  }
  for(const family of WEAPON_FAMILIES){
    const base=Object.values(data.BASES).find(b=>b.playerVisualFamily===family&&b.id.endsWith('_t13'));
    outfit.main={baseId:base.id};
    outfit.off=base.twoHand?null:{baseId:'shield_t13'};
    wear();frame(m,pose('attack',.45));m.root.traverseVisible(verifyMesh);
    check(m.weapon.userData.category===family.split('_')[0],id+' missing prop for '+family);
  }
  m.dispose();
}
check(shapes.size===5,'face geometry is shared by two classes');
check(gestures.size>=5,'class gestures look identical');

for(const id of Object.keys(FORM_STYLES)){
  const m=createWildshape(id);
  m.root.traverse(verifyMesh);
  const a=frame(m,pose('idle',0));
  const b=frame(m,pose('idle',0,{shiftBody:{amount:.86,entering:false}}));
  check(!same(a,b),id+' missing transformation pose');
  const back=m.root.getObjectByName('Flexing back');
  if(id==='form_fang'||id==='form_brute')check(back?.isSkinnedMesh,id+' has a rigid spine');
  let blink=0,opening=0;
  for(let i=0;i<=90;i++){
    frame(m,pose('idle',i/30));
    blink=Math.max(blink,m.joints.Lid1?.scale.y||0);
    frame(m,pose('attack',i/90));
    opening=Math.max(opening,m.joints.Jaw?.rotation.x||0);
  }
  if(id!=='form_stone')check(blink>.8&&opening>.22,id+' has a frozen face');
  // A rotated bounding box can touch the floor even when every visible toe
  // is above it. Test the displayed surfaces of each actual support foot.
  for(const speed of [1.5,3,5])for(let i=0;i<=48;i++){
    frame(m,pose('walk',i/48,{speed}));
    for(const f of m.contacts)if(f.contact){
      const paw=m.joints['Paw'+(f.id[0]==='L'?1:-1)+':'+(f.id[1]||0)];
      let y=Infinity;
      paw.traverseVisible(o=>{if(o.isMesh)y=Math.min(y,lowestPoint(o));});
      check(Math.abs(y)<.008,id+' '+f.id+' support foot floats at '+y);
    }
  }
  frame(m,pose('dead',1));
  let y=Infinity;
  m.root.traverseVisible(o=>{if(o.isMesh)y=Math.min(y,lowestPoint(o));});
  check(Math.abs(y)<.008,id+' did not settle on a surface');
  const running=pose('walk',.31,{speed:5}),moving=frame(m,running);
  frame(m,pose('death',.85));frame(m,pose('cast',.44));
  check(same(moving,frame(m,running)),id+' retained a prior transformation or action');
  m.dispose();
}
console.log(JSON.stringify({status:'PASS',checks,geometries,frames}));
