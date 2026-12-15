/* The gallery reuses the game renderer and character assets. The viewer only
   owns camera framing, its local loadout and a seekable clip clock. */
import {Vector3} from '../js/vendor/three/three.module.min.js';
import {createCharacterRenderer,CLASS_STYLES} from '../js/character3d.mjs?v=heraldry-1&bindings=1';
import {resolveCharacterVisual} from '../js/character_catalog3d.mjs?v=forged-1';
import {CLASS_ANIMATIONS} from '../js/character_animation3d.mjs?v=heraldry-1';
import {FORM_STYLES} from '../js/character_forms3d.mjs?v=heraldry-1';
import {CINEMATIC_CLIPS} from '../js/character_cinematic3d.mjs?v=heraldry-1';

const titles={form_fang:'The hunt',form_brute:'The bear’s charge',form_stone:'Living granite',form_apex:'The old forest'};
const styles={...CLASS_STYLES,...FORM_STYLES},tau=2*Math.PI;
const titlesFor=id=>CLASS_ANIMATIONS[id]?.name||titles[id];
const gameplay={idle:3,walk:.85,run:.47,attack:.78,cast:.95,kick:.63,reach:1,search:1.6,draw:1.25,channel:3.14,
  charge:.54,spin:1.06,airborne:.71,hit:.36,death:1.27,dead:2};
const staging={conversation:3.2,...Object.fromEntries(CINEMATIC_CLIPS.map(id=>['film-'+id,id==='walk'?1:2]))};
const duration={...gameplay,...staging};

function outfit(data,id,tier){
  if(tier===-2)return {};
  const set=Object.fromEntries(Object.entries(data.PLAYER_STARTER_LOADOUTS[id]).map(([slot,baseId])=>[slot,{baseId}]));
  if(tier>=0){
    const slots={head:'helm',chest:'chest',belt:'belt',boots:'boots',gloves:'gloves',amulet:'amulet',
      main:{vanguard:'sword',emberwitch:'wand',gravebinder:'wand',wildkeeper:'staff2h',veilranger:'bow2h'}[id]};
    if(id==='vanguard')slots.off='shield';
    for(const [slot,base] of Object.entries(slots)){
      const baseId=slot==='amulet'&&tier===0?'amulet':base+'_t'+tier;
      set[slot]={baseId};
    }
  }
  return resolveCharacterVisual(data,id,set).equipment;
}
function poseAt(action,u,yaw){
  const seconds=u*duration[action],cinema=Object.hasOwn(staging,action);
  const clip=action.slice(5),conversation=action==='conversation',spin=action==='spin';
  const state=cinema?(clip==='walk'?'walk':'idle'):action;
  const t=state==='idle'||state==='channel'?seconds:u;
  const ex={walkPh:u*tau,airborne:state==='airborne'};
  if(state==='run'||state==='walk')ex.speed=state==='run'?5:1.5;
  if(cinema)ex.cinematic={clip:conversation?'watch':clip,conversation,gesture:conversation?.88:0,u,time:seconds,travel:u*.8};
  // The renderer expects a screen angle, with the map's 2:1 foreshortening.
  const turn=yaw+(spin?u*tau*2:0);
  return {state,ang:Math.atan2(.5*Math.cos(turn),Math.sin(turn)),t,ex};
}

export function createStudio(data,size=960){
  const stage=createCharacterRenderer({size,presentation:true,classId:'vanguard'});
  const outfits=new Map(),centre=new Vector3(),{camera}=stage;
  let shot;
  // Allow room above the head pivot for crests, tines and the full headdress.
  const crowns={vanguard:[.24,.26,.26,.26,.41],emberwitch:[.26,.26,.26,.28,.32],
    gravebinder:[.25,.25,.30,.35,.39],wildkeeper:[.47,.36,.40,.47,.51],veilranger:[.24,.24,.25,.25,.26]};
  // Follow the actual posed head, even on the first frame after a seek.
  stage.scene.onBeforeRender=()=>{
    const {id,action,lens,tier}=shot,form=FORM_STYLES[id],quad=id==='form_fang'||id==='form_brute';
    let span=2.78,rise=.16;
    centre.set(0,.915,0);
    if(lens==='detail'){
      stage.model.joints.Head.getWorldPosition(centre);
      const top=form?(id==='form_apex'?.82:.4):crowns[id][Math.max(0,[-1,0,4,7,13].indexOf(tier))];
      const base=form?.456:.39;
      centre.y+=(top-base)*.5;
      span=(top+base)*(form?1.37:1.28);rise=.054;
    }else{
      const travel=['attack','cast','kick','draw','spin','charge','airborne','channel'].includes(action);
      if(form){
        span=quad?3.04:3.26;
        centre.y=quad?.66:1.04;
        if(travel)span+=.61;
      }else{
        if(id==='wildkeeper')span+=.23;
        if(travel){span+=id==='wildkeeper'?1.28:id==='vanguard'?1.13:.84;centre.y+=.12;}
      }
      if(action==='death'||action==='dead')span=Math.max(span,3.65);
      if(lens==='world'){rise=1/Math.sqrt(3);span=Math.max(span,3.52);}
    }
    camera.position.copy(centre).add(new Vector3(0,rise*10,10));camera.lookAt(centre);
    Object.assign(camera,{left:-span/2,right:span/2,bottom:-span/2,top:span/2});
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  };
  function render({id,tier=-1,action='idle',u=0,yaw=.32,lens='figure'}){
    const form=FORM_STYLES[id]?id:null,classId=form?'wildkeeper':id,key=classId+'/'+tier;
    if(!outfits.has(key))outfits.set(key,outfit(data,classId,tier));
    shot={id,action,lens,tier};
    return stage.render(poseAt(action,u,yaw),outfits.get(key),classId,form);
  }
  return {render,stage};
}

export function mount(data){
  const $=id=>document.getElementById(id);
  const {render,stage}=createStudio(data,Math.min(1080,Math.max(620,Math.round(innerWidth*devicePixelRatio*.64))));
  const canvas=stage.renderer.domElement;
  canvas.tabIndex=0;
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label','3D model. Drag or use the arrow keys to rotate.');
  $('stage').prepend(canvas);
  const initial=new URLSearchParams(location.search);
  let id='vanguard',action='idle',yaw=.35,u=0,last=0,orbit=false,grab=null,dirty=true;
  let paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function chooseActor(key){
    id=key;dirty=true;
    const style=styles[id];
    $('name').textContent=style.name;
    $('subtitle').textContent=titlesFor(id);
    document.documentElement.style.setProperty('--aura',style.magic||style.glow);
    for(const button of document.querySelectorAll('#roster button'))button.setAttribute('aria-pressed',button.dataset.id===id);
    const transformed=!!FORM_STYLES[id];
    if(transformed!==$('tier').disabled){
      if(transformed){
        $('tier').dataset.human=$('tier').value;
        $('tier').add(new Option('Natural form','form'));
        $('tier').value='form';
      }else{
        $('tier').remove($('tier').options.length-1);
        $('tier').value=$('tier').dataset.human;
      }
      $('tier').disabled=transformed;
    }
    $('action').querySelector('[value=draw]').disabled=!!FORM_STYLES[id];
    if(FORM_STYLES[id]&&action==='draw')chooseAction('attack');
  }
  function chooseAction(clip){
    $('action').value=action=clip;
    u=0;dirty=true;
  }
  function playPause(freeze){
    paused=freeze;last=0;
    $('play').textContent=paused?'Play':'Pause';
  }
  function turn(value,automatic=false){
    orbit=automatic;$('orbit').setAttribute('aria-pressed',orbit);
    yaw=value;dirty=true;
  }
  function draw(){
    render({id,action,u,tier:$('tier').disabled?-1:+$('tier').value,yaw,lens:$('lens').value});
    $('time').value=u;
    $('phase').textContent=Math.round(u*100)+'%';
    dirty=false;
  }
  // Capture the current pose before WebGL clears its drawing buffer. Restore
  // the live view immediately so exporting does not advance or reset the clip.
  function savePose(){
    if(stage.lost)return;
    const plinth=stage.scene.getObjectByName('Selection plinth');
    const width=canvas.width,side=Math.min(1536,stage.renderer.capabilities.maxTextureSize);
    const filename=[id,action,$('lens').value,Math.round(u*1000)].join('-')+'.png';
    try{
      plinth.visible=false;
      stage.renderer.setSize(side,side,false);
      draw();
      canvas.toBlob(blob=>{
        if(!blob)return;
        const link=document.createElement('a');
        link.href=URL.createObjectURL(blob);link.download=filename;link.click();
        setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      },'image/png');
    }finally{
      plinth.visible=true;
      stage.renderer.setSize(width,width,false);
      draw();
    }
  }
  function tick(time){
    const dt=last?Math.min(.1,(time-last)*.001):0;last=time;
    if(!paused){
      u=(u+dt*Number($('speed').value)/duration[action])%1;
      dirty=true;
    }
    if(orbit){yaw+=dt*.48;dirty=true;}
    if(dirty&&!stage.lost)draw();
    requestAnimationFrame(tick);
  }
  for(const [label,options] of [['Gameplay',gameplay],['Cinematics',staging]]){
    const group=document.createElement('optgroup');group.label=label;
    for(const key of Object.keys(options)){
      const title=key.replace('film-','').replace(/^./,l=>l.toUpperCase());
      group.append(new Option(key==='film-walk'?'Walk in scene':key==='draw'?'Hold attack':title,key));
    }
    $('action').append(group);
  }
  for(const [key,style] of Object.entries(styles)){
    const button=document.createElement('button'),icon=document.createElement('canvas');
    button.title=style.name;button.setAttribute('aria-label',style.name);button.dataset.id=key;
    button.onclick=()=>chooseActor(key);
    icon.width=icon.height=148;
    const ctx=icon.getContext('2d');ctx.imageSmoothingQuality='high';
    ctx.drawImage(render({id:key,lens:'detail',yaw:.15}),0,0,icon.width,icon.height);
    button.append(icon);$(FORM_STYLES[key]?'forms':'heroes').append(button);
  }
  $('action').onchange=e=>chooseAction(e.target.value);
  $('lens').onchange=$('tier').onchange=()=>{dirty=true;};
  $('play').onclick=()=>playPause(!paused);
  $('time').oninput=e=>{u=+e.target.value;playPause(true);dirty=true;};
  $('orbit').onclick=()=>turn(yaw,!orbit);
  $('save').onclick=savePose;
  $('home').onclick=()=>{turn(.35);$('lens').value='figure';};
  $('left').onclick=()=>turn(yaw-Math.PI/4);
  $('right').onclick=()=>turn(yaw+Math.PI/4);
  canvas.onpointerdown=e=>{
    if(!e.isPrimary)return;
    canvas.setPointerCapture(e.pointerId);turn(yaw);grab={start:e.clientX,yaw};
  };
  canvas.onpointermove=e=>{if(e.isPrimary&&grab)turn(grab.yaw+(e.clientX-grab.start)*tau/canvas.clientWidth);};
  canvas.onlostpointercapture=()=>{grab=null;};
  canvas.onkeydown=e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){turn(yaw+(e.key==='ArrowLeft'?-1:1)*Math.PI/12);e.preventDefault();}
    if(e.key===' '){playPause(!paused);e.preventDefault();}
  };
  canvas.addEventListener('webglcontextrestored',()=>{dirty=true;});
  window.addEventListener('pagehide',e=>{if(!e.persisted)stage.dispose();});
  if(Object.hasOwn(duration,initial.get('clip')))chooseAction(initial.get('clip'));
  if([...$('tier').options].some(o=>o.value===initial.get('tier')))$('tier').value=initial.get('tier');
  chooseActor(Object.hasOwn(styles,initial.get('hero'))?initial.get('hero'):id);
  playPause(paused);draw();
  $('status').hidden=true;
  document.body.dataset.testStatus='ready';
  requestAnimationFrame(tick);
}
