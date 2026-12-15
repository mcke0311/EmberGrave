/* Palm-sized geometry for each school. The core, orbit and light all use
   absolute action time, including a held spell or a backwards preview. */
import * as THREE from './vendor/three/three.module.min.js';
import {Sculpt,TAU,arc,ink,ease} from './character_sculpt3d.mjs';

const white=ink('#ffffff'),rim=ink('#dbdefa'),dim=ink('#a4a6c1');
function ray(m,a,r,l,w,z=0){
  const x=Math.cos(a),y=Math.sin(a);
  m.sweep(white,[[x*r,y*r,z,.001],[x*(r+l*.32),y*(r+l*.32),z+.003,w],[x*(r+l),y*(r+l),z,.0002]],4,[0,0,1]);
}
function ring(m,r,start,angle){
  m.cord(rim,arc(23,t=>[r*Math.cos(start+t*angle),r*Math.sin(start+t*angle),0]),.0026,4);
}
function sigil(id){
  const m=new Sculpt();
  if(id==='vanguard'){
    for(let i=0;i<12;i++){
      const a=TAU*i/12;
      ray(m,a,.035,i%3?.074:.135,i%3?.011:.02);
      ray(m,a+TAU/24,.059,.037,.007);
      if(i%3===0)ring(m,.118,a+.1,TAU/4-.2);
    }
    ring(m,.045,0,TAU);
  }else if(id==='emberwitch'){
    for(let i=0;i<7;i++){
      const a=TAU*i/7;
      m.sweep(i%2?dim:white,arc(11,t=>{
        const r=.038+.041*Math.sin(t*Math.PI),u=a+2.92*t;
        return [r*Math.cos(u)*(1-.75*t),-.057+t*(i%2?.265:.21),r*Math.sin(u),
          .0004+.031*Math.sin(t*Math.PI)**1.6,.002+.008*Math.sin(t*Math.PI)];
      }),6);
    }
  }else if(id==='gravebinder'){
    // A small floating iris inside a broken, spiked halo.
    for(const s of [-1,1]){
      m.sweep(white,arc(16,t=>[(t-.5)*.227,s*.059*Math.sin(Math.PI*t),0,.002+.006*Math.sin(Math.PI*t)]),5);
      ring(m,.117,s*Math.PI/2-.99,1.98);
      for(let j=-3;j<=3;j++)ray(m,s*Math.PI/2+j*.273,.107,j?.035:.081,.0068);
    }
    m.oval(white,[0,0,0],[.019,.051,.017],8,6);
  }else if(id==='wildkeeper'){
    for(let i=0;i<7;i++){
      const a=TAU*i/7,dx=Math.cos(a),dy=Math.sin(a);
      m.sweep(rim,arc(10,t=>{
        const r=.03+.117*t,w=.03*Math.sin(t*Math.PI);
        return [r*dx-dy*w,r*dy+dx*w,.033*Math.sin(t*TAU),.001+w,.002+w*.22];
      }),6,[-dy,dx,0]);
      ray(m,a-.19,.052,.063,.006);
    }
  }else{
    for(let i=0;i<3;i++){
      const a=TAU*i/3;
      m.sweep(white,arc(20,t=>{
        const r=.096+.028*t,u=a+3.1*t;
        return [r*Math.cos(u),r*Math.sin(u),.035*Math.sin(2*u),.0004+.012*Math.sin(t*Math.PI),.003];
      }),5);
      ray(m,a+.28,.022,.106,.014);
    }
  }
  return m.geometry();
}
function motes(){
  const m=new Sculpt();
  for(let i=0;i<15;i++){
    const a=i*2.39996,r=.106+.091*((i*7)%13)/13,z=.087*Math.sin(i*3.74);
    const x=r*Math.cos(a),y=r*Math.sin(a),w=i%3?.005:.009;
    m.oval(i%2?white:dim,[x,y,z],[w,w*2.1,w],4,2,a+.61);
  }
  return m.geometry();
}

// Feathered light uses radial distance in the view plane. The interwoven
// strands above it stay in three dimensions when viewed from the side.
function light(){
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{tint:{value:new THREE.Color()},power:{value:0}},
    vertexShader:`
      varying vec2 v;
      void main() {
        v = uv * 2.0 - 1.0;
        vec4 p = modelViewMatrix * vec4(0.0,0.0,0.0,1.0);
        p.xy += position.xy * length(modelViewMatrix[0].xyz);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader:`
      varying vec2 v;
      uniform vec3 tint;
      uniform float power;
      void main() {
        float d = length(v);
        float s = max(0., 1. - d);
        float core = exp(-d*d*65.);
        float alpha = (s*s*.61 + core*.68) * power;
        gl_FragColor = vec4(mix(tint,vec3(1.),core),alpha);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(.63,.63),material);
  mesh.name='Spell radiance';mesh.renderOrder=1;
  return mesh;
}

export function createFocus(root,id,magic){
  const group=new THREE.Group();group.name='ClassCastingFocus';
  const pigment=()=>new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false});
  const glow=light(),mark=new THREE.Mesh(sigil(id),pigment()),sparks=new THREE.Mesh(motes(),pigment());
  sparks.name='Orbiting embers';mark.name='Invocation';
  sparks.renderOrder=2;mark.renderOrder=3;
  group.add(glow,mark,sparks);root.add(group);
  const wisp=id==='emberwitch',direction=id==='gravebinder'?-1:1;
  function animate(pose,sample,actor,prop){
    const {motion,time,name,phase}=sample;
    group.visible=motion.spell>.005&&!pose.ex?.cinematic?.conversation;
    if(!group.visible){
      // Invisible geometry also participates in Three's hierarchy bounds.
      group.position.set(0,1.24,0);group.scale.setScalar(.001);return;
    }
    const age=name==='channel'?(pose.t||0):time;
    const beat=Math.sin(age*13),flare=ease((phase-.295)/.105)*(1-ease((phase-.4)/.23));
    const power=motion.spell;
    const type=prop?.userData.category;
    const origin=type==='staff'||type==='wand'&&name==='attack'?prop:actor;
    if(origin===actor)group.position.set(0,-.109,.074);
    else group.position.set(0,type==='staff'?1.05:.448,0);
    root.worldToLocal(origin.localToWorld(group.position));
    if(origin===actor){group.position.y+=.059;group.position.z+=.026;}
    group.scale.setScalar((.58+.44*power)*(.93+.29*flare+.043*beat));
    group.rotation.set(-.27,-.32*Math.sin(age*4.7),0);
    mark.rotation.set(wisp?.06*beat:.22*beat,wisp?age*6.38:.19*beat,wisp?.115*beat:direction*age*(id==='gravebinder'?.48:4.6));
    const open=ease(power/.47);
    mark.scale.set(1,1+(wisp?.23:.08)*beat,1).multiplyScalar(.04+.96*open);
    sparks.rotation.set(.41*Math.sin(age*4.2),.62*Math.cos(age*3.3),-direction*age*3.61);
    sparks.scale.setScalar((.83+.52*flare+.09*beat)*ease(power/.32));
    const uniforms=glow.material.uniforms;
    uniforms.tint.value.set(pose.ex?.castColor||magic);
    uniforms.power.value=power*(.9+.09*beat);
    mark.material.color.copy(uniforms.tint.value).lerp(white.color,.29+.15*flare).multiplyScalar(.32+.68*open);
    sparks.material.color.copy(uniforms.tint.value).lerp(white.color,.57).multiplyScalar(.71+.20*beat);
  }
  return {group,animate};
}
