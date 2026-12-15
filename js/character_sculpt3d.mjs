/* Indexed surfaces in joint space. Keep the grain, dye, metal and enamel on
   one draw per moving part, including parts with a second pose or a skin. */
import * as THREE from './vendor/three/three.module.min.js';

export const TAU=Math.PI*2;
export const mix=(a,b,t)=>a+(b-a)*t;
export const unit=t=>Math.min(1,Math.max(0,t));
export const ease=t=>{t=unit(t);return t*t*(3-2*t);};
export const bell=(t,centre,width)=>Math.exp(-(((t-centre)/width)**2));
export const ink=(color,metal=0,rough=.8,paint=0)=>({color:new THREE.Color(color),metal,rough,paint});
export const gilt=color=>ink(color,.68,.36);
export const dye=(color='#ffffff',paint=1)=>ink(color,0,.86,paint);
export const enamel=(color,glow=.28)=>ink(color,.25,.25,-glow);

export function sculptMaterial(map=null,inlay=null){
  const m=new THREE.MeshStandardMaterial({map,vertexColors:true,side:THREE.DoubleSide});
  if(inlay)m.addEventListener('dispose',()=>inlay.dispose());
  m.customProgramCacheKey=()=>inlay?'sculpt-inlay-v1':'sculpt-v1';
  m.onBeforeCompile=shader=>{
    if(inlay)shader.uniforms.inlay={value:inlay};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 finish; varying vec3 vFinish;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFinish = finish;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFinish;'+(inlay?' uniform sampler2D inlay;':''))
      .replace('#include <map_fragment>',`
        #ifdef USE_MAP
          vec3 dyed = texture2D(map, vMapUv).rgb;
          ${inlay?'if(vFinish.z>1.5) dyed = texture2D(inlay, vMapUv).rgb;':''}
          diffuseColor.rgb *= mix(vec3(1.0), dyed, clamp(vFinish.z, 0.0, 1.0));
        #endif`)
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        metalnessFactor = vFinish.x;
        roughnessFactor = vFinish.y;
        totalEmissiveRadiance += max(0.0, -vFinish.z) * diffuseColor.rgb;`);
  };
  return m;
}

// Minimum Y of a local box in the given transform, including rotated limbs.
export function lowestBoxY(e,b){
  return e[1]*(e[1]<0?b.max.x:b.min.x)+e[5]*(e[5]<0?b.max.y:b.min.y)+e[9]*(e[9]<0?b.max.z:b.min.z)+e[13];
}

const vertex=(values,size=3)=>new THREE.Float32BufferAttribute(values,size);
const up=new THREE.Vector3(0,1,0),right=new THREE.Vector3(1,0,0);
const point=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t));

export class Sculpt {
  constructor(){
    this.positions=[];this.uv=[];this.colors=[];this.finish=[];this.indices=[];this.seams=[];
  }
  get count(){return this.positions.length/3;}
  // A patch returns xyz, optional uv and a linear occlusion multiplier. Close
  // the lighting seam on periodic U while preserving the two texture edges.
  patch(cols,rows,material,sample,closed=false){
    const first=this.count;
    for(let j=0;j<=rows;j++){
      const start=this.count;
      for(let i=0;i<=cols;i++){
        const u=i/cols,v=j/rows;
        const [x,y,z,s=u,t=v,shade=1]=sample(u,v,i,j);
        this.positions.push(x,y,z);
        const {color,metal,rough,paint,uv}=typeof material==='function'?material(u,v):material;
        if(uv)this.uv.push(uv[0]+uv[2]*unit(s),uv[1]+uv[3]*unit(t));
        else this.uv.push(s,t);
        this.colors.push(color.r*shade,color.g*shade,color.b*shade);
        this.finish.push(metal,rough,paint);
        if(i<cols&&j<rows){
          const a=start+i,b=a+cols+1;
          this.indices.push(a,a+1,b,b,a+1,b+1);
        }
      }
      if(closed)this.seams.push([start,start+cols]);
    }
    return {first,end:this.count};
  }
  // Horizontal sections [height, half width, half depth, depth, x, shade].
  loft(mat,rows,n=16,modify){
    return this.patch(n,rows.length-1,mat,(u,v,i,j)=>{
      const a=(u-.5)*TAU,[y,w,d,z=0,x=0,k=1]=rows[j];
      const p=[x+w*Math.sin(a),y,z+d*Math.cos(a),u,v,k];
      return modify?modify(p,a,v,j):p;
    },true);
  }
  oval(mat,[x,y,z],[rx,ry,rz],n=10,m=6,roll=0){
    const cos=Math.cos(roll),sin=Math.sin(roll);
    return this.patch(n,m,mat,(u,v)=>{
      const a=u*TAU,b=(v-.5)*Math.PI,r=Math.max(.001,Math.cos(b));
      const dx=rx*r*Math.sin(a),dy=ry*Math.sin(b);
      return [x+dx*cos-dy*sin,y+dy*cos+dx*sin,z+rz*r*Math.cos(a),u,v,.66+.39*v];
    },true);
  }
  // Parallel transport keeps a curved, flattened section from spinning when
  // the tangent changes. Rows specify [x,y,z,width,depth?,shade?].
  sweep(mat,rows,n=8,across=null){
    const points=rows.map(r=>new THREE.Vector3(...r));
    let axis=across?new THREE.Vector3(...across):null;
    const frames=points.map((p,i)=>{
      const tangent=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize();
      if(!axis||Math.abs(axis.dot(tangent))>.999)axis=(Math.abs(tangent.x)<.89?right:up).clone();
      axis=axis.clone().projectOnPlane(tangent).normalize();
      return [axis,new THREE.Vector3().crossVectors(tangent,axis)];
    });
    return this.patch(n,rows.length-1,mat,(u,v,i,j)=>{
      const [, , ,w,d=w,k=1]=rows[j],a=u*TAU,[x,y]=frames[j];
      const p=points[j].clone().addScaledVector(x,w*Math.cos(a)).addScaledVector(y,d*Math.sin(a));
      return [p.x,p.y,p.z,u,v,k*(.91+.09*Math.cos(2*a))];
    },true);
  }
  cord(mat,points,r=.004,n=6){
    return this.sweep(mat,points.map(p=>[...p,r]),n);
  }
  // A rolled ribbon between matching seam curves with a raised central ridge.
  ribbon(mat,rows,rise=.004,n=4){
    return this.patch(n,rows.length-1,mat,(u,v,i,j)=>{
      const [a,b,k=1]=rows[j],p=point(a,b,u);
      return [p[0],p[1],p[2]+rise*Math.sin(u*Math.PI),u,v,k*(.75+.25*Math.sin(u*Math.PI))];
    });
  }
  geometry(){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',vertex(this.positions));g.setAttribute('uv',vertex(this.uv,2));
    g.setAttribute('color',vertex(this.colors));g.setAttribute('finish',vertex(this.finish));
    g.setIndex(this.indices);this.normals(g);
    return g;
  }
  normals(g){
    g.computeVertexNormals();
    const normal=g.attributes.normal,v=new THREE.Vector3(),q=new THREE.Vector3();
    for(const [a,b] of this.seams){
      v.fromBufferAttribute(normal,a).add(q.fromBufferAttribute(normal,b)).normalize();
      normal.setXYZ(a,v.x,v.y,v.z);normal.setXYZ(b,v.x,v.y,v.z);
    }
  }
  // Shapes are relative to the same bind mesh. They are evaluated by the GPU
  // and never need to rewrite a vertex buffer while the game is running.
  morphs(g,shapes){
    g.morphTargetsRelative=true;
    g.morphAttributes.position=[];g.morphAttributes.normal=[];
    for(const [name,deform] of Object.entries(shapes)){
      const temp=new THREE.BufferGeometry(),offset=[];
      for(let i=0;i<this.count;i++){
        const x=this.positions[3*i],y=this.positions[3*i+1],z=this.positions[3*i+2];
        offset.push(...deform(x,y,z,i));
      }
      const delta=vertex(offset);delta.name=name;
      temp.setAttribute('position',vertex(this.positions.map((x,i)=>x+offset[i])));
      temp.setIndex(g.index);this.normals(temp);
      const norm=temp.attributes.normal;
      for(let i=0;i<norm.array.length;i++)norm.array[i]-=g.attributes.normal.array[i];
      g.morphAttributes.position.push(delta);g.morphAttributes.normal.push(norm);
      temp.dispose();
    }
  }
  mesh(name,parent,material=sculptMaterial(),shapes=null){
    const g=this.geometry();if(shapes)this.morphs(g,shapes);
    const mesh=new THREE.Mesh(g,material);mesh.name=name;parent.add(mesh);return mesh;
  }
}

export function arc(count,sample){return Array.from({length:count+1},(_,i)=>sample(i/count));}
