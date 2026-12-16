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
  function draw(ctx,d,images,t,W,H,reduced=false){
    const index=shotIndex(d,t),shot=d.shots[index];
    const fade=!reduced&&index&&shot.transition==='dissolve'?ease((t-shot.at)/.52):1;
    function paint(i,alpha){
      const q=d.shots[i],image=images.get?images.get(q.art):images[q.art];
      if(!image)throw Error('Missing illustrated shot: '+q.art);
      const end=d.shots[i+1]?.at??d.duration;
      const rect=framing(q,image,(t-q.at)/(end-q.at),W,H,reduced);
      ctx.globalAlpha=alpha;ctx.drawImage(image,rect.x,rect.y,rect.w,rect.h);
      if(!reduced)atmosphere(ctx,q.weather,t,W,H,alpha);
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
