// Offline Three.js turntable. Run with --preview to review the lineup
// without writing any game assets or --large-preview for full 3x sheets.
// Give a role name to rebake just one.
const fs = require('node:fs/promises');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {chromium} = require('playwright');
const root = path.resolve(__dirname,'..');
const origin = 'http://127.0.0.1:8741';
const out = path.join(root,'assets/sprites/packed/actors/summons');
const review = path.join(root,'tmp/gravebinder-art');
const preview = process.argv.includes('--preview');
const large = process.argv.includes('--large-preview');
const roles = {skel_warrior:36, skel_mage:35, bone_golem:37, reaper:35};
const selected = Object.keys(roles).filter(r=>process.argv.includes(r));

async function bake() {
  await fs.mkdir(review,{recursive:true});
  const browser = await chromium.launch({channel:'chrome',headless:true});
  try {
    const page=await browser.newPage();
    page.on('pageerror',err=>console.error(err));
    page.on('console',msg=>{if(msg.type()==='error')console.error(msg.text());});
    await page.route('**/*', async route=>{
      const url=new URL(route.request().url());
      if (url.origin!==origin)return route.abort();
      if (url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!DOCTYPE html><title>Gravebinder turntable</title>'});
      const file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
      if (!file.startsWith(root+path.sep)||!file.match(/\.m?js$/))return route.fulfill({status:403});
      return route.fulfill({path:file,contentType:'text/javascript'});
    });
    await page.goto(origin);
    await page.evaluate(async()=>{
      const T=await import('/js/vendor/three/three.module.min.js');
      const {buildMinion}=await import('/tools/gravebinder_models.mjs');
      const studio=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
      studio.outputColorSpace=T.SRGBColorSpace;
      studio.toneMapping=T.ACESFilmicToneMapping;studio.toneMappingExposure=1.12;
      studio.shadowMap.enabled=true;studio.shadowMap.type=T.PCFSoftShadowMap;
      const scene=new T.Scene();
      scene.add(new T.HemisphereLight('#e1efff','#55413f',1.15));
      function light(color,intensity,x,y,z) {
        const l=new T.DirectionalLight(color,intensity);
        l.position.set(x,y,z);l.target.position.y=1;scene.add(l,l.target);return l;
      }
      const key=light('#ffebcf',3.61,-3.3,5.2,3.7);
      key.castShadow=true;key.shadow.mapSize.set(1024,1024);
      Object.assign(key.shadow.camera,{top:1.9,bottom:-1.9,left:-1.9,right:1.9,near:1,far:12});
      key.shadow.camera.updateProjectionMatrix();key.shadow.bias=-.00022;key.shadow.normalBias=.007;
      light('#bbddff',2.81,2.4,3,-4);
      light('#c4daff',.73,4,2,2);
      const makeCanvas=(w,h)=>{
        const c=document.createElement('canvas');c.width=w;c.height=h;
        const ctx=c.getContext('2d',{willReadFrequently:true});
        ctx.imageSmoothingQuality='high';
        return ctx;
      };
      const cols=16, rows=15, w=128, h=136, x=64, y=99;
      const density=3;
      studio.setSize(w*density,h*density);
      // At this scale a rib is less than two pixels wide. Bake soft contact
      // shadows into the recesses using the orthographic depth buffer before
      // downsampling. The bright jewel pigment also lights the nearby bone.
      const buffer=new T.WebGLRenderTarget(w*density,h*density,{
        type:T.HalfFloatType,depthTexture:new T.DepthTexture(w*density,h*density)
      });
      const finish=new T.Scene(),flat=new T.OrthographicCamera(-1,1,1,-1,.1,2);
      flat.position.z=1;
      finish.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
        uniforms:{paint:{value:buffer.texture},depth:{value:buffer.depthTexture},
          pixel:{value:new T.Vector2(1/w,1/h)}},
        vertexShader:`varying vec2 screen;
          void main(){screen=uv;gl_Position=vec4(position.xy,0.,1.);}`,
        fragmentShader:`uniform sampler2D paint,depth;
          uniform vec2 pixel;
          varying vec2 screen;
          vec3 magic(vec3 c) {return c*step(1.9,c.g)*step(c.r,c.g*.69)*step(c.b,c.g*.87);}
          void main(){
            vec4 p=texture2D(paint,screen);
            float z=texture2D(depth,screen).r;
            float shade=0.,edge=0.;
            vec3 bloom=vec3(0.);
            for(int i=0;i<12;i++) {
              float angle=float(i)*2.39996;
              vec2 d=vec2(cos(angle),sin(angle))*pixel;
              float dz=(z-texture2D(depth,screen+d*(1.+float(i)*.34)).r)*29.9;
              shade+=smoothstep(.032,.142,dz)*(1.-smoothstep(.35,.94,dz));
              float rim=texture2D(depth,screen+d*.68).r-z;
              edge+=smoothstep(.005,.023,abs(rim));
              bloom+=magic(texture2D(paint,screen+d*(.75+float(i)*.36)).rgb);
            }
            if (p.a==0.) {
              float a=min(.82,edge*.165);
              gl_FragColor=vec4(vec3(.063,.047,.076)*a,a);
              return;
            }
            vec3 c=p.rgb*exp(-shade*.194-edge*.084);
            vec3 jewel=magic(p.rgb);
            c+=bloom*.017;
            c=toneMapping(c);
            if(jewel.g>1.) c=mix(jewel/3.,c,.14);
            gl_FragColor=linearToOutputTexel(vec4(c,1.));
          }`
      })));
      const proofHeight=h*2+96,cell=makeCanvas(w,h),proof=makeCanvas(w*8*2,proofHeight*4);
      proof.fillStyle='#26232a';proof.fillRect(0,0,proof.canvas.width,proof.canvas.height);
      window.saveProof=()=>proof.canvas.toDataURL('image/png').split(',')[1];
      window.renderRole=(role,px,preview,proofRow,large)=>{
        const actor=buildMinion(role);
        scene.add(actor.root);
        const camera=new T.OrthographicCamera(-x/px,(w-x)/px,y/px,(y-h)/px,.1,30);
        camera.position.set(0,5,Math.sqrt(75));camera.lookAt(0,0,0);
        const bounds=[w,h,0,0],clips=[];
        function draw(state,step,facing) {
          actor.pose(state,step/(state==='death'?5:6));
          actor.root.rotation.y=(2-facing)*Math.PI/4;
          studio.setRenderTarget(buffer);studio.render(scene,camera);
          studio.setRenderTarget(null);studio.render(finish,flat);
          cell.clearRect(0,0,w,h);
          cell.drawImage(studio.domElement,0,0,w,h);
          const pixels=cell.getImageData(0,0,w,h).data;
          let left=w,right=-1,top=h,bottom=-1;
          for(let i=3;i<pixels.length;i+=4){
            if(!pixels[i])continue;
            const row=Math.floor(i/4/w),col=(i>>2)%w;
            left=Math.min(col,left);right=Math.max(col,right);
            top=Math.min(row,top);bottom=Math.max(row,bottom);
          }
          bounds[0]=Math.min(bounds[0],left);bounds[1]=Math.min(bounds[1],top);
          bounds[2]=Math.max(bounds[2],right);bounds[3]=Math.max(bounds[3],bottom);
          if (left>=right||top>=bottom||left<2||right>=w-2||top<2||bottom>=h-2)
            clips.push([state,step,facing,left,top,right,bottom]);
        }
        let encoded=null;
        if(preview){
          const shots=[['idle',0,2],['idle',1,1],['idle',0,0],['walk',1,5],
            ['attack',2,1],['attack',3,1],['hit',2,2],['death',5,3]];
          shots.forEach((shot,i)=>{
            draw(...shot);
            const dx=i*w*2,dy=proofRow*proofHeight;
            proof.drawImage(studio.domElement,dx,dy,w*2,h*2);
            proof.drawImage(cell.canvas,dx+x,dy+proofHeight-40-y,w,h);
          });
        } else {
          // Large review sheets use the same poses and lighting as the game.
          const scale=large?density:1;
          const sheet=makeCanvas(cols*w*scale,rows*h*scale);
          let i=0;
          for (const state of ['idle','walk','attack','hit','death'])
            for(let step=0;step<6;step++)for(let facing=0;facing<8;facing++){
              draw(state,step,facing);
              sheet.drawImage(large?studio.domElement:cell.canvas,(i%cols)*w*scale,Math.floor(i/cols)*h*scale);
              i++;
            }
          // Keep the gameplay sheets inside the public site's archive budget.
          encoded=sheet.canvas.toDataURL('image/webp',large ? .97 : .92).split(',')[1];
        }
        scene.remove(actor.root);
        actor.root.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});
        return {bounds,clips,encoded};
      };
    });
    let errors=0;
    const files=new Map();
    for (const role of (selected.length?selected:Object.keys(roles))) {
      const {bounds,clips,encoded}=await page.evaluate(args=>renderRole(...args),[role,roles[role],preview,Object.keys(roles).indexOf(role),large]);
      console.log(role,'bounds',bounds,'clipped',clips.length,clips.slice(0,6));
      if (clips.length)errors++;
      if(!preview&&!clips.length) {
        files.set(role,Buffer.from(encoded,'base64'));
      }
    }
    if(preview) {
      const data=await page.evaluate(()=>window.saveProof());
      await fs.writeFile(path.join(review,'lineup.png'),Buffer.from(data,'base64'));
    } else if(errors)throw Error('Empty or clipped atlas cells. Check the turntable bounds.');
    else {
      for(const [role,bytes] of files){
        await fs.writeFile(path.join(large?review:out,role+'.webp'),bytes);
        console.log('Wrote',role,bytes.length,'bytes');
      }
      if(!large)execFileSync('python',[path.join(__dirname,'import_gravebinder_minions.py')],{stdio:'inherit'});
    }
  } finally {await browser.close();}
}
bake().catch(error=>{console.error(error);process.exitCode=1;});
