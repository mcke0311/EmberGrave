export {equipmentMaterials} from './character_materials3d.mjs?v=painted-1';
export {disposeObject,mesh,box,orb,rod} from './character_mesh3d.mjs?v=body-armor-1';
import {armorRank,createClassArmorDetails,createClassWearable,livery} from './character_armor3d.mjs?v=heraldry-1';
import {attachArmorLimbDetails} from './character_body_armor3d.mjs?v=heraldry-1';
import {createUniqueWeapon,createUniqueWearable,createUniqueArmorDetails} from './character_unique_equipment3d.mjs?v=forged-1';
import {starterShoulders} from './character_tailoring3d.mjs';
import {isStarterVest,carriedProp} from './character_painted3d.mjs?v=heraldry-1';
import {paintGarment} from './character_finish3d.mjs?v=heraldry-1';

export function createWeapon(item,classId='vanguard'){
  return item.modelId?createUniqueWeapon(item):carriedProp(item,livery(item,classId));
}

export function createArmorDetails(item,classId='vanguard',limbs){
  const parts=createTorsoDetails(item,classId);
  if(!item.modelId && !isStarterVest(item))for(const [bone,part] of Object.entries(parts))
    paintGarment(part,classId,armorRank(item),bone);
  // Only the existing pauldrons receive the shoulder hinge correction.
  if(limbs)return attachArmorLimbDetails(parts,limbs);
  for(const [bone,part] of Object.entries(parts))if(bone.startsWith('UpperArm'))part.userData.armorPauldron=true;
  return parts;
}
function createTorsoDetails(item,classId){
  if(item.modelId)return createUniqueArmorDetails(item,classId);
  if(isStarterVest(item))return starterShoulders(item,classId);
  return createClassArmorDetails(item,classId);
}

export function createWearable(item,classId='vanguard',side='L'){
  if(item.modelId)return createUniqueWearable(item,classId,side);
  const root=createClassWearable(item,classId,side);
  if(['head','gloves','boots','belt'].includes(item.slot))paintGarment(root,classId,armorRank(item),item.slot);
  return root;
}
