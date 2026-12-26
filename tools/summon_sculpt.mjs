// Offline model tools. Y is vertical, Z points forward. All geometry shares
// the same material, including the fine metal edges and faintly emissive eyes.
import * as T from '../js/vendor/three/three.module.min.js';
import {Sculpt, sculptMaterial, ink, enamel, TAU, arc, mix, ease} from '../js/character_sculpt3d.mjs';
export {T,Sculpt,ink,enamel,TAU,arc,mix,ease};

export const sides=[-1,1];
export const vec=(x,y,z)=>new T.Vector3(x,y,z);
export const mirror=(s,rows)=>rows.map(([x,...rest])=>[s*x,...rest]);
export function joint(parent,x=0,y=0,z=0) {
  const node=new T.Group();
  node.position.set(x,y,z);
  parent.add(node);
  return node;
}

// UVs run bottom to top. Keep a margin inside each painted swatch, even
// when a fine surface is mipmapped to only a few pixels.
export function swatch(tile,tint='#ffffff',metal=0,rough=.83,weight=1) {
  const m=ink(tint,metal,rough,weight);
  m.uv=[(tile%4+.047)/4,(3-Math.floor(tile/4)+.047)/4,.906/4,.906/4];
  return m;
}
export const bone=swatch(0,'#fff9e9'), weathered=swatch(0,'#bfa78d');
export const iron=swatch(1,'#dedfe5',.34,.62),leather=swatch(2),mail=swatch(3,'#b6b2ac',.37,.65);
export const linen=swatch(7),bark=swatch(12),moss=swatch(13),sinew=swatch(14);
export const steel=ink('#9fa9ab',.48,.46),edge=ink('#e0ddd1',.34,.37);
export const bronze=ink('#ad8157',.43,.58),dark=ink('#161215');
export const ivory=ink('#e2cba9',.06,.68),horn=ink('#544135',.08,.66);

export async function loadSurface() {
  const map=await new T.TextureLoader().loadAsync('/assets/sprites_src/summons/materials.png');
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  const surface=sculptMaterial(map);
  // Use the hand-painted fissures for a slight relief under the key light.
  surface.bumpMap=map;
  surface.bumpScale=.006;
  // Restrict relief to swatches. Features such as teeth and individual
  // guard hairs have their own geometry and no atlas coordinates.
  const prepare=surface.onBeforeCompile;
  surface.onBeforeCompile=shader=>{
    prepare(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',
      T.ShaderChunk.normal_fragment_maps.replace('dHdxy_fwd()', 'dHdxy_fwd() * clamp(vFinish.z, 0., 1.)'));
  };
  return surface;
}

export function sculpt(parent,surface,name,build) {
  const m=new Sculpt();
  build(m);
  return m.mesh(name,parent,surface);
}

// Taper a lock, feather barb, splinter or claw in its own local frame.
export function tuft(m,mat,a,b,w,d,normal) {
  const p=vec(...a),q=vec(...b),n=vec(...normal);
  const cross=q.clone().sub(p).cross(n).normalize();
  if(cross.lengthSq()<.5)cross.set(1,0,0);
  m.sweep(mat,[[...a,w*.55,d*.8,.56],
    [...p.clone().lerp(q,.24).addScaledVector(n,d*.56),w,d,.87],
    [...p.clone().lerp(q,.63).addScaledVector(n,d),w*.61,d*.65,1.13],
    [...b,.0004,.0004,.94]],5,cross.toArray());
}

// Rigid parts are modeled down the Y axis. Fit the two parts around an
// elbow or knee, using a preferred bend direction, with a fixed end contact.
const down=vec(0,-1,0);
export function align(node,from,to,length) {
  const direction=to.clone().sub(from);
  node.position.copy(from);
  node.scale.y=direction.length()/length;
  node.quaternion.setFromUnitVectors(down,direction.normalize());
}
export function bend(upper,lower,start,end,pole,a,b,unit) {
  const axis=end.clone().sub(start),d=axis.length();
  axis.normalize();
  pole.addScaledVector(axis,-pole.dot(axis)).normalize();
  const reach=Math.min(a+b,Math.max(d,Math.abs(a-b)+.001));
  const along=(a*a-b*b+reach*reach)/(2*reach);
  const mid=start.clone().lerp(end,along/reach)
    .addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
  align(upper,start,mid,unit);
  align(lower,mid,end,unit);
}

// The strike is frame 3 (the 55% damage event). The next frame sustains
// contact for the 2/3-time ground slam. Idle and walk wrap, death settles.
export function motion(state,t) {
  const walk=state==='walk',idle=state==='idle',attack=state==='attack';
  const step=Math.min(5,Math.round(t*6)),phase=TAU*t;
  return {
    walk,phase,stride:walk?Math.sin(phase):0,pass:walk?Math.cos(phase):0,
    breath:idle?Math.sin(phase):0,watch:idle?1-Math.cos(phase):0,
    wind:attack?[.14,.68,1,0,0,0][step]:0,
    hit:attack?[0,0,0,1,.88,.26][step]:0,
    hurt:state==='hit'?Math.sin(Math.PI*t):0,
    fall:state==='death'?ease(t):0
  };
}
