/* Full-frame paintings use the same clock for playback, replay and capture.
   No mutable particle system or campaign world is needed to seek a shot. */
'use strict';
const CinematicIllustrations=(()=>{
  const tau=2*Math.PI,clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
  const frac=x=>x-Math.floor(x),noise=i=>frac(Math.sin(i*73.19+17.1)*43758.54);
  const particles=Array.from({length:120},(_,i)=>({
    x:noise(i),y:noise(i+132),depth:noise(i+290)**2,phase:tau*noise(i+450)
  }));
  function shotIndex(d,t){
    let i=d.shots.length-1;
    while(i>0&&d.shots[i].at>t)i--;
    return i;
  }
  // Preserve the painted focal point on both sides of a cut, even when
  // adapting a widescreen picture to a tablet or a very wide phone.
  function framing(shot,image,u,W,H,reduced){
    const iw=image.naturalWidth||image.width,ih=image.naturalHeight||image.height;
    const start=shot.zoom??1,end=shot.endZoom??start;
    const z=reduced?Math.min(start,end):start+(end-start)*ease(u);
    const scale=Math.max(W/iw,H/ih)*Math.max(1,z),w=iw*scale,h=ih*scale;
    const [fx,fy]=shot.frame||[.5,.45];
    const x=(W-w)*fx,y=(H-h)*fy;
    return {x:Math.min(0,Math.max(W-w,x)),y:Math.min(0,Math.max(H-h,y)),w,h};
  }
  function wash(ctx,x,y,r,color,opacity){
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,color+'00');
    ctx.globalAlpha=opacity;ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  function atmosphere(ctx,weather,t,W,H,alpha){
    if(!weather||weather==='none'||!alpha)return;
    const snow=weather==='snow',fire=weather==='embers',ash=weather==='ash';
    const water=weather==='water',stars=weather==='stars',sand=weather==='sand';
    const size=Math.max(.6,H/850);
    if(fire||ash){
      // Cool smoke drifts over reflected firelight, with no full-frame flash.
      if(fire){
        const flicker=.105+.018*Math.sin(t*6)+.012*Math.sin(t*13.7);
        wash(ctx,W*.23,H*1.04,H*.88,'#ff8b35',alpha*flicker);
        wash(ctx,W*.86,H*.9,H*.62,'#ff9d41',alpha*flicker*.56);
      }
      for(let i=0;i<4;i++){
        const age=frac(t*.066+i*.25);
        wash(ctx,W*age,H*(.68+.12*Math.sin(t*.64+i*2)),H*.37,'#a69c96',alpha*.085*Math.sin(age*Math.PI));
      }
    }else if(weather==='mist'||sand){
      // The ferry passes through low bands of mist. Sand blows parallel
      // to the slopes, moving faster and closer to the ground.
      ctx.save();ctx.scale(1,.26);
      for(let i=0;i<6;i++){
        const x=frac(t*(sand?.115:.033)+noise(i+2));
        const y=(sand?.67:.51)+.17*noise(i+157)+.04*Math.cos(t+i);
        wash(ctx,x*W,y*H/.26,H*.69,sand?'#ffd889':'#bcf4df',alpha*(sand?.15:.13)*Math.sin(x*Math.PI));
      }
      ctx.restore();
      if(!sand)return;
    }else if(water){
      // Shafts of light refract at the surface above the procession.
      const rays=ctx.createLinearGradient(0,0,0,H*.85);
      rays.addColorStop(0,'#c8ffdf');rays.addColorStop(1,'#adebcc00');
      ctx.fillStyle=rays;
      for(let i=0;i<12;i++){
        const x=(noise(i)+.09)*W+Math.sin(t*.52+i)*.035*W;
        const w=(.007+.046*noise(i+32))*W;
        ctx.globalAlpha=alpha*(.067+.042*Math.sin(i*5+t));
        ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+w,0);
        ctx.lineTo(x+w*1.4-H*.26,H);ctx.lineTo(x-H*.31,H);ctx.fill();
      }
    }else if(stars){
      wash(ctx,W*.62,H*.34,H*.54,'#cd9aff',alpha*(.09+.05*Math.sin(t*1.7)));
    }
    const count=snow?120:sand?104:fire?54:ash?62:stars?64:36;
    for(let i=0;i<count;i++){
      const {x,y,depth,phase}=particles[i],speed=.44+.88*depth;
      const rise=fire?-.19:ash?-.065:snow?.107:water?-.094:sand?.022:-.025;
      const v=frac(y+t*rise*speed),sway=Math.sin(phase+t*speed*1.8);
      const u=frac(x+speed*t*(snow?-.048:ash?.08:sand?.21:.012)+speed*.015*sway);
      const edge=clamp(Math.min(u,v,1-u,1-v)*14);
      const glow=stars?.7+.3*Math.sin(phase+2.3*t):fire?.68+.32*Math.cos(t*4.5+phase):1;
      const a=alpha*edge*glow*(.16+.46*depth)*(ash?.62:1);
      const px=u*W,py=v*H,r=size*(.6+1.75*depth);
      if(fire&&depth>.5)wash(ctx,px,py,5*r,'#ff781e',.32*a);
      if(stars&&depth>.65)wash(ctx,px,py,6*r,'#bf9cff',.64*a);
      ctx.globalAlpha=a;
      if(water){
        ctx.strokeStyle='#d4fcea';ctx.lineWidth=.6*size;
        ctx.beginPath();ctx.arc(px,py,r*1.25,0,tau);ctx.stroke();continue;
      }
      if(sand){
        ctx.fillStyle='#ffe3a8';ctx.fillRect(px,py,r*3,.81*size);continue;
      }
      ctx.fillStyle=fire?(i%3?'#ffad56':'#ffe1a1'):snow?'#eff7ff':ash?'#cbc2b9':stars?'#f6ecff':'#ffdf9e';
      ctx.beginPath();ctx.ellipse(px,py,r*.64,r*(fire?1.65:snow?1.14:.8),.35+sway*.45,0,tau);ctx.fill();
    }
  }
  // The shard catches fire along its fractures. Keep the ridges fixed
  // while light from the trail plays across its faces.
  function shard(ctx,p){
    ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
    const rock=ctx.createLinearGradient(0,-50,0,48);
    for(const [at,color] of [[0,'#a28568'],[.3,'#382f2b'],[.45,'#171419'],[.88,'#39231b'],[1,'#ef6d18']])rock.addColorStop(at,color);
    ctx.strokeStyle='#ffb94e';ctx.lineWidth=3;ctx.fillStyle=rock;
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(90,-39);ctx.lineTo(105,-37);ctx.lineTo(151,-54);
    ctx.lineTo(194,-44);ctx.lineTo(198,-47);ctx.lineTo(249,-36);ctx.lineTo(347,0);
    ctx.lineTo(262,28);ctx.lineTo(249,24);ctx.lineTo(188,45);ctx.lineTo(106,32);ctx.closePath();
    ctx.fill();ctx.stroke();ctx.save();ctx.clip();
    for(const {x,y,depth,phase} of particles){
      const a=x*347,b=(y-.5)*103,w=13+depth*63;
      ctx.globalAlpha=.42+.22*Math.sin(phase+4*p);
      ctx.fillStyle=b<0?'#817060':'#190f0f';
      ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(a+w*.42,b-depth*16);
      ctx.lineTo(a+w,b-4);ctx.lineTo(a+w*.27,b+5);ctx.fill();
    }
    ctx.globalCompositeOperation='lighter';
    for(let i=0;i<6;i++){
      let y=(i-3)*12;ctx.beginPath();ctx.moveTo(i*24,y);
      for(let j=1;j<=13;j++){
        y+=14*(noise(i*23+j)-.46);ctx.lineTo(i*24+j*14,y);
      }
      ctx.strokeStyle='#ff7215';ctx.lineWidth=1.9;ctx.globalAlpha=.48+.36*Math.sin(i+6*p);ctx.stroke();
    }
    ctx.restore();ctx.globalCompositeOperation='lighter';
    wash(ctx,0,0,77,'#ffb347',.85);wash(ctx,192,42,66,'#fa5b14',.54);
  }
  // The two views of the tomb share a camera at the cut. Anchor the fall,
  // impact and first breath in painting coordinates so the hit stays on the
  // lid in every aspect ratio. Every spark can be recomputed on a seek.
  function awakening(ctx,art,rect,age,remaining){
    const fall=art==='game_intro_4',hit=art==='game_intro_5',eyes=art==='game_intro_6';
    if(!(fall&&remaining<.68||hit&&age<.95||eyes&&age<1.8))return;
    ctx.save();ctx.translate(rect.x,rect.y);ctx.scale(rect.w/1672,rect.h/941);
    ctx.globalCompositeOperation='lighter';
    if(eyes){
      const pulse=Math.sin(Math.PI*age/1.8)**2;
      wash(ctx,273,622,175,'#ff6518',.3*pulse);
      for(const [x,y] of [[992,188],[1136,195]]){
        wash(ctx,x,y,58,'#5fbaff',.58*pulse);
        wash(ctx,x,y,19,'#d7f9ff',.82*pulse);
      }
    }else if(fall){
      const p=1-remaining/.68,dist=(1-p)*(.9+.1*p);
      wash(ctx,809,449,510,'#ff8430',.56*p**5);
      ctx.translate(809+681*dist,449-548*dist);ctx.rotate(-.83);
      ctx.scale(.65+.35*p,.65+.35*p);
      // Fire streams behind a jagged, black core extending from the tip.
      wash(ctx,92,0,176,'#ff7b15',.67);
      const trail=ctx.createLinearGradient(0,0,640,0);
      trail.addColorStop(0,'#fff2b3');trail.addColorStop(.42,'#ff7421');trail.addColorStop(1,'#ff751400');
      ctx.strokeStyle=trail;
      for(let i=0;i<34;i++){
        const y=(noise(i)-.5)*94;
        ctx.globalAlpha=.2+.65*noise(i+91);ctx.lineWidth=1+noise(i+80)*6;
        ctx.beginPath();ctx.moveTo(18*noise(i+3),0);
        ctx.quadraticCurveTo(190,y*1.8,640,y*1.5+55*Math.sin(p*4+i));ctx.stroke();
      }
      for(const {x,y,depth} of particles){
        const u=frac(x+p*1.55),a=70+530*u,b=(y-.5)*(98+160*u)+u*37;
        ctx.globalAlpha=.9*(1-u);ctx.fillStyle='#ff9f41';ctx.fillRect(a,b,2+10*depth,1+2*depth);
      }
      shard(ctx,p);
    }else{
      const p=age/.95;
      wash(ctx,809,449,430,'#ffa74e',.88*(1-p)**5);
      for(const {x,y,depth} of particles){
        const a=(.08+.84*x)*Math.PI,v=250+y*540;
        const vx=v*Math.cos(a),vy=-v*Math.sin(a),t=age+.025;
        const sx=809+vx*t,sy=449+vy*t+410*t*t;
        ctx.globalAlpha=(1-p)**2;ctx.strokeStyle=depth>.5?'#fff6ca':'#ff9127';
        ctx.lineWidth=1+3*depth;ctx.beginPath();ctx.moveTo(sx,sy);
        ctx.lineTo(sx-.023*vx,sy-.023*(vy+820*t));ctx.stroke();
      }
    }
    ctx.restore();
  }
  // Echo the light from the tomb when Korvath calls the watch, then
  // let the three beacons answer in succession in the quest interlude.
  function callToArms(ctx,art,rect,t){
    ctx.save();ctx.translate(rect.x,rect.y);ctx.scale(rect.w/1672,rect.h/941);
    ctx.globalCompositeOperation='lighter';
    if(art==='act1_3'){
      wash(ctx,546,290,178,'#ff8021',.14+.38*Math.exp(-((t-.68)**2)/.14)+.09*Math.sin(t*8));
    }else{
      for(const [x,y,r,delay] of [[338,295,237,0],[1015,594,100,.48],[1525,422,65,.9]]){
        const age=t-delay;if(age<0)continue;
        const intensity=Math.sin(Math.PI*clamp(age/.95));
        wash(ctx,x,y,r*1.25,'#30e4b0',.1+.46*intensity);
        for(let i=0;i<32;i++){
          const {x:u,depth,phase}=particles[i],v=frac(u+age*(.52+.33*depth));
          const dx=.2*Math.sin(phase+5*v)+.15*Math.cos(7*v+3*age);
          ctx.globalAlpha=ease(age*4)*.77*Math.sin(Math.PI*v);ctx.fillStyle='#8fffe0';
          ctx.fillRect(x+r*dx,y-r*1.6*v,1+3*depth,1+6*depth);
        }
      }
    }
    ctx.restore();
  }
  function draw(ctx,d,images,t,W,H,reduced=false){
    const index=shotIndex(d,t),shot=d.shots[index];
    const fade=!reduced&&index&&shot.transition==='dissolve'?ease((t-shot.at)/.52):1;
    function paint(i,alpha){
      const q=d.shots[i],image=images.get?images.get(q.art):images[q.art];
      if(!image)throw Error('Missing illustrated shot: '+q.art);
      const end=d.shots[i+1]?.at??d.duration;
      const rect=framing(q,image,(t-q.at)/(end-q.at),W,H,reduced);
      ctx.globalAlpha=alpha;ctx.drawImage(image,rect.x,rect.y,rect.w,rect.h);
      if(!reduced){
        if(d.id==='game_intro')awakening(ctx,q.art,rect,t-q.at,end-t);
        if(q.art==='act1_3'||q.art==='oathsworn_1')callToArms(ctx,q.art,rect,t-q.at);
        atmosphere(ctx,q.weather,t,W,H,alpha);
      }
    }
    ctx.save();
    try{
      ctx.globalCompositeOperation='source-over';ctx.imageSmoothingEnabled=true;
      // Never fade both paintings to transparent: the outgoing frame is
      // fully opaque beneath the incoming one, even on a backwards seek.
      if(fade<1)paint(index-1,1);
      if(fade>0)paint(index,fade);
    }finally{ctx.restore();}
    return shot;
  }
  return {draw,shotIndex,framing};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=CinematicIllustrations;
