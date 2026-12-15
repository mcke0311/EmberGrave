/* The low portrait camera can see under the boots. One draw contains the
   stepped stone, brass inlay and foot or paw shadows evaluated on its top. */
import * as THREE from './vendor/three/three.module.min.js';
import {Sculpt,arc,TAU,ink,gilt,sculptMaterial} from './character_sculpt3d.mjs';

export function createPlinth(){
  const m=new Sculpt(),brass=gilt('#c59c54'),shadow=ink('#171a21',.16,.93);
  const rock=ink('#37404a',.20,.81),edge=ink('#5c6268',.43,.54);
  function stone(mat,rows){
    m.loft(mat,rows.map(([y,r,k])=>[y,r,r,0,0,k]),80,([x,y,z,u,v,k],a)=>{
      const facet=.942+.055*Math.cos(15*a)+.04*Math.sin(48*a+2*v);
      return [x,y,z,u,v,k*facet];
    });
  }
  stone(rock,[[-.154,.994,.46],[-.144,1.055,.75],[-.109,1.055,.63],
    [-.098,1.021,.92],[-.076,1.012,.41],[-.057,1.016,.55],[-.028,.991,.82]]);
  stone(edge,[[-.119,1.056,.64],[-.106,1.055,.85],[-.102,1.043,.91]]);
  stone(shadow,[[-.067,1.019,.78],[-.046,1.018,.82],[-.035,1.003,.94]]);
  stone(rock,[[-.041,1.006,.63],[-.029,1.006,1],[-.019,.991,1],[-.014,.981,1],
    [-.012,.933,.83],[-.012,.79,.72],[-.012,.68,.81],[-.012,.38,.91],[-.012,.0001,1]]);
  for(const [r,h,w] of [[1.052,-.135,.005],[1.019,-.075,.006],[.978,-.011,.0055],[.937,-.01,.003],[.812,-.01,.006],[.787,-.01,.002]]){
    m.cord(brass,arc(80,t=>[r*Math.sin(TAU*t),h,r*Math.cos(TAU*t)]),w,5);
  }
  // Narrow engraved rays alternate with stepped lozenges between the rings.
  for(let i=0;i<32;i++){
    const a=i*TAU/32,s=Math.sin(a),c=Math.cos(a);
    const p=(r,t=0,h=-.007)=>[s*r+c*t,h,c*r-s*t];
    if(i%4===0){
      const centre=p(.866,0,-.004);
      const points=[p(.675),p(.87,-.044),p(.937),p(.87,.044)];
      for(let j=0;j<4;j++)m.ribbon(j%2?brass:edge,[[points[j],centre],[points[(j+1)%4],centre]],0,1);
    }else if(i%2===0){
      m.cord(brass,[p(.835),p(.877,-.024),p(.917),p(.877,.024),p(.835)],.004,4);
    }else{
      m.cord(brass,[p(.852),p(.903)],.004,4);
    }
    if(i%2===0)m.cord(shadow,[p(.806,.071),p(.977,.078),p(1.002,.082,-.026)],.004,4);
  }
  const material=sculptMaterial(),compile=material.onBeforeCompile;
  const soles=Array.from({length:4},()=>new THREE.Vector3());
  material.customProgramCacheKey=()=> 'plinth-contacts-2';
  material.onBeforeCompile=shader=>{
    compile(shader);
    shader.uniforms.soles={value:soles};
    shader.vertexShader=shader.vertexShader.replace('#include <common>',
      '#include <common>\nvarying vec3 plinthPosition;').replace('#include <begin_vertex>',
      '#include <begin_vertex>\nplinthPosition = position;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 plinthPosition;
      uniform vec3 soles[4];
      float occlusion(vec3 sole) {
        vec2 d = plinthPosition.xz - sole.xz;
        float h = max(0.0, sole.y - 0.09);
        return exp(-dot(d, d) * 58.0 / (1.0 + 6.0 * h)) * exp(-5.0 * h);
      }`).replace('#include <opaque_fragment>',`
        float contact = max(occlusion(soles[0]), occlusion(soles[1]));
        contact = max(contact, max(occlusion(soles[2]), occlusion(soles[3])));
        float falloff = exp(-dot(plinthPosition.xz, plinthPosition.xz) * 3.4);
        outgoingLight *= (1.0 - contact * 0.91) * (1.0 - falloff * 0.54);
        #include <opaque_fragment>`);
  };
  const plinth=new THREE.Mesh(m.geometry(),material);
  plinth.name='Selection plinth';
  function place(model){
    const {joints}=model;
    for(let i=0;i<soles.length;i++){
      const paw='Paw'+(i%2?-1:1)+':'+(i<2?0:1);
      const foot=joints[paw]||(i<2&&joints[i?'FootR':'FootL']);
      if(!foot){soles[i].set(0,10,0);continue;}
      foot.localToWorld(soles[i].set(0,0,.041));
      soles[i].y-=Math.max(0,(foot.userData.soleHeight||0)-.084);
    }
  }
  return {mesh:plinth,place};
}
