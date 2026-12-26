// Offline Three.js turntable for Gravebinder and Wildkeeper. Run with --preview to review the lineup
// without writing any game assets or --large-preview for full 4x sheets.
// Give a role name to rebake just one.
const fs = require('node:fs/promises');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {chromium} = require('playwright');
const root = path.resolve(__dirname,'..');
const origin = 'http://127.0.0.1:8741';
const out = path.join(root,'assets/sprites/packed/actors/summons');
const review = path.join(root,'tmp/summon-art');
const layout = path.join(root,'assets/sprites_src/summons/layout.json');
const preview = process.argv.includes('--preview');
const large = process.argv.includes('--large-preview');
const check = process.argv.includes('--check');
// World-space pixels per metre and stored pixels per game pixel. Cropping
// the empty margins lets each denser animation fit a single 2K texture.
const roles = {skel_warrior:[40,1.75], skel_mage:[38,1.625], bone_golem:[39,1.5], reaper:[36,1.625],
  wolf:[37,1.75], boar:[36,1.75], hawk:[40,1.375], bear:[38,1.5], ent:[31,1.375]};
const selected = [...new Set(process.argv.slice(2).filter(r=>!r.startsWith('--')))];
for (const name of selected) if (!Object.hasOwn(roles,name)) throw Error('Unknown companion '+name);
const lineup=selected.length?selected:Object.keys(roles);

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
      if (url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!DOCTYPE html><title>Summon turntable</title>'});
      const file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
      if(url.pathname==='/assets/sprites_src/summons/materials.png')return route.fulfill({path:file});
      if (!file.startsWith(root+path.sep)||!file.match(/\.m?js$/))return route.fulfill({status:403});
      return route.fulfill({path:file,contentType:'text/javascript'});
    });
    await page.goto(origin);
    await page.evaluate(async lineup=>{
      const T=await import('/js/vendor/three/three.module.min.js');
      const {loadSurface}=await import('/tools/summon_sculpt.mjs');
      const surface=await loadSurface();
      const {buildMinion}=await import('/tools/gravebinder_models.mjs');
      const keeper=role=>['wolf','boar','hawk','bear','ent'].includes(role);
      const {buildKeeper}=lineup.some(keeper)?await import('/tools/wildkeeper_models.mjs'):{};
      const studio=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
      studio.outputColorSpace=T.SRGBColorSpace;
      studio.toneMapping=T.ACESFilmicToneMapping;studio.toneMappingExposure=1.04;
      studio.shadowMap.enabled=true;studio.shadowMap.type=T.PCFSoftShadowMap;
      const scene=new T.Scene();
      scene.add(new T.HemisphereLight('#d3ddea','#674c42',1.09));
      function light(color,intensity,x,y,z) {
        const l=new T.DirectionalLight(color,intensity);
        l.position.set(x,y,z);l.target.position.y=1;scene.add(l,l.target);return l;
      }
      const key=light('#ffe3c5',3.94,-3.3,5.2,3.1);
      key.castShadow=true;key.shadow.mapSize.set(1024,1024);
      Object.assign(key.shadow.camera,{top:1.9,bottom:-1.9,left:-1.9,right:1.9,near:1,far:12});
      key.shadow.camera.updateProjectionMatrix();key.shadow.bias=-.00022;key.shadow.normalBias=.007;
      light('#c3d8ff',4.62,2.1,2.3,-4);
      light('#ffe4d1',1.18,4,2,2);
      const makeCanvas=(w,h)=>{
        const c=document.createElement('canvas');c.width=w;c.height=h;
        const ctx=c.getContext('2d',{willReadFrequently:true});
        ctx.imageSmoothingQuality='high';
        return ctx;
      };
      const cols=16, rows=15, w=128, h=136, x=64, y=99;
      const density=4;
      studio.setSize(w*density,h*density);
      // At this scale a rib is less than two pixels wide. Bake soft contact
      // shadows into the recesses using the orthographic depth buffer before
      // downsampling. Keep a hairline silhouette against the snow.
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
          void main(){
            vec4 p=texture2D(paint,screen);
            float z=texture2D(depth,screen).r;
            float shade=0.,edge=0.;
            for(int i=0;i<12;i++) {
              float angle=float(i)*2.39996;
              vec2 d=vec2(cos(angle),sin(angle))*pixel;
              float dz=(z-texture2D(depth,screen+d*(1.+float(i)*.34)).r)*29.9;
              shade+=smoothstep(.032,.142,dz)*(1.-smoothstep(.35,.94,dz));
              float rim=texture2D(depth,screen+d*.49).r-z;
              edge+=smoothstep(.005,.023,abs(rim));
            }
            if (p.a==0.) {
              float a=min(.56,edge*.102);
              gl_FragColor=vec4(vec3(.053,.041,.045)*a,a);
              return;
            }
            vec3 c=p.rgb*exp(-shade*.15-edge*.034);
            c=toneMapping(c);
            c=mix(vec3(dot(c,vec3(.28,.58,.14))),c,.84);
            gl_FragColor=linearToOutputTexel(vec4(c,1.));
          }`
      })));
      // First-fit decreasing shelves. The table stays in pose/step/facing
      // order even though the tallest cutouts are packed together.
      function pack(frames){
        const shelves=[],rects=[];
        let bottom=0;
        for(const frame of frames.sort((a,b)=>b.pixels.height-a.pixels.height)){
          const {width,height}=frame.pixels;
          let shelf=shelves.find(s=>s.x+width<=cols*w);
          if(!shelf){
            shelf={x:0,y:bottom};
            shelves.push(shelf);
            bottom+=height;
          }
          rects[frame.index]=[shelf.x,shelf.y,width,height,frame.anchorX,frame.anchorY];
          shelf.x+=width;
        }
        if(bottom>rows*h)throw Error('Packed height '+bottom+' exceeds '+rows*h);
        // Stop at the last occupied row. Every unused row would still have
        // to be decoded and retained on phones for the whole game.
        const sheet=makeCanvas(cols*w,bottom);
        for(const {index,pixels} of frames){
          const [left,top]=rects[index];
          sheet.putImageData(pixels,left,top);
        }
        return {rects,sheet};
      }
      const proofHeight=h*2+96,proof=makeCanvas(w*8*2,proofHeight*lineup.length);
      proof.fillStyle='#383333';proof.fillRect(0,0,proof.canvas.width,proof.canvas.height);
      window.saveProof=()=>proof.canvas.toDataURL('image/png').split(',')[1];
      window.renderRole=(role,[px,ratio],preview,proofRow,large)=>{
        const cell=makeCanvas(w*ratio,h*ratio),cw=cell.canvas.width,ch=cell.canvas.height;
        const actor=keeper(role)?buildKeeper(role,surface):buildMinion(role,surface);
        actor.root.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});
        scene.add(actor.root);
        const camera=new T.OrthographicCamera(-x/px,(w-x)/px,y/px,(y-h)/px,.1,30);
        camera.position.set(0,5,Math.sqrt(75));camera.lookAt(0,0,0);
        const bounds=[cw,ch,0,0],clips=[],frames=[];
        let previous='';
        function draw(state,step,facing) {
          if(previous!==state+step)actor.pose(state,step/(state==='death'?5:6));
          previous=state+step;
          actor.root.rotation.y=(2-facing)*Math.PI/4;
          studio.setRenderTarget(buffer);studio.render(scene,camera);
          studio.setRenderTarget(null);studio.render(finish,flat);
          cell.clearRect(0,0,cw,ch);
          cell.drawImage(studio.domElement,0,0,cw,ch);
          const pixels=cell.getImageData(0,0,cw,ch).data;
          let left=cw,right=-1,top=ch,bottom=-1;
          for(let i=3;i<pixels.length;i+=4){
            if(!pixels[i])continue;
            const row=Math.floor(i/4/cw),col=(i>>2)%cw;
            left=Math.min(col,left);right=Math.max(col,right);
            top=Math.min(row,top);bottom=Math.max(row,bottom);
          }
          bounds[0]=Math.min(bounds[0],left);bounds[1]=Math.min(bounds[1],top);
          bounds[2]=Math.max(bounds[2],right);bounds[3]=Math.max(bounds[3],bottom);
          if (left>=right||top>=bottom||left<2||right>=cw-2||top<2||bottom>=ch-2)
            clips.push([state,step,facing,left,top,right,bottom]);
          // Include a transparent gutter so bilinear filtering cannot pick up
          // a neighbour. Record the projected origin, including subpixels.
          else if(!preview&&!large)frames.push({index:frames.length,
            pixels:cell.getImageData(left-2,top-2,right-left+5,bottom-top+5),
            anchorX:x*ratio-left+2,anchorY:y*ratio-top+2});
        }
        let encoded=null,rects=null;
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
          let sheet=large?makeCanvas(cols*w*density,rows*h*density):null;
          let i=0;
          for (const state of ['idle','walk','attack','hit','death'])
            for(let step=0;step<6;step++)for(let facing=0;facing<8;facing++){
              draw(state,step,facing);
              if(large)sheet.drawImage(studio.domElement,(i%cols)*w*density,Math.floor(i/cols)*h*density);
              i++;
            }
          if(!large&&!clips.length)({rects,sheet}=pack(frames));
          // Keep the gameplay sheets inside the public site's archive budget.
          if(sheet)encoded=sheet.canvas.toDataURL('image/webp',large ? .97 : .89).split(',')[1];
        }
        scene.remove(actor.root);
        actor.root.traverse(o=>{if(o.geometry)o.geometry.dispose();});
        return {bounds,clips,encoded,rects};
      };
    },lineup);
    let errors=0;
    const files=new Map(),layouts={};
    for (const [index,role] of lineup.entries()) {
      const {bounds,clips,encoded,rects}=await page.evaluate(args=>renderRole(...args),[role,roles[role],preview,index,large]);
      console.log(role,'bounds',bounds,'clipped',clips.length,clips.slice(0,6));
      if (clips.length)errors++;
      if(!preview&&!clips.length) {
        files.set(role,Buffer.from(encoded,'base64'));
        layouts[role]={pixelRatio:roles[role][1],frameRects:rects};
      }
    }
    if(preview) {
      const data=await page.evaluate(()=>window.saveProof());
      await fs.writeFile(path.join(review,'lineup.png'),Buffer.from(data,'base64'));
    } else if(errors)throw Error('Empty or clipped atlas cells. Check the turntable bounds.');
    else if(check)return;
    else {
      for(const [role,bytes] of files){
        await fs.writeFile(path.join(large?review:out,role+'.webp'),bytes);
        console.log('Wrote',role,bytes.length,'bytes');
      }
      if(!large){
        const previous=selected.length?JSON.parse(await fs.readFile(layout,'utf8')):{};
        await fs.writeFile(layout,JSON.stringify({...previous,...layouts})+'\n');
        execFileSync('python',[path.join(__dirname,'import_gravebinder_minions.py')],{stdio:'inherit'});
      }
    }
  } finally {await browser.close();}
}
bake().catch(error=>{console.error(error);process.exitCode=1;});
