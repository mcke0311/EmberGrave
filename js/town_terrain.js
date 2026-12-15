/* Authored terrain materials composited along continuous town routes.
   Masks describe geography; every visible surface comes from sprite pixels.
   Surfaces are cached at world resolution, so blending costs no per-frame work. */
"use strict";
const TownTerrain = (() => {
  const SCALE = 32;
  const cache = new Map(), patterns = new Map();
  function canvas(w,h) {
    const c=document.createElement('canvas');c.width=w;c.height=h;return c;
  }
  function material(key, size) {
    if(patterns.has(key))return patterns.get(key);
    const f=SpriteAssets.getFrame(SpriteAssets.maps.props[key],0);
    // Reflected copies join the original painted texture without a hard seam.
    const c=canvas(size*2,size*2),ctx=c.getContext('2d');
    for(let y=0;y<2;y++)for(let x=0;x<2;x++){
      ctx.save();ctx.translate(x?size*2:0,y?size*2:0);ctx.scale(x?-1:1,y?-1:1);
      ctx.drawImage(f.image,f.sx,f.sy,f.sw,f.sh,0,0,size,size);ctx.restore();
    }
    patterns.set(key,c);return c;
  }
  function trace(ctx,points,closed=false) {
    ctx.beginPath();ctx.moveTo(points[0].x*SCALE,points[0].y*SCALE);
    for(let i=1;i<points.length;i++)ctx.lineTo(points[i].x*SCALE,points[i].y*SCALE);
    if(closed)ctx.closePath();
  }
  function routeMask(m,w,h) {
    const c=canvas(w,h),ctx=c.getContext('2d');
    ctx.fillStyle=ctx.strokeStyle='#fff';ctx.lineCap=ctx.lineJoin='round';
    // Soft shoulders transition across several pixels, independent of tile edges.
    ctx.filter=`blur(${m.id==='marshcamp'?4:10}px)`;
    for(const route of m.settlement.routes){ctx.lineWidth=route.width*SCALE;trace(ctx,route.points);ctx.stroke();}
    for(const court of m.settlement.courts){trace(ctx,court,true);ctx.fill();}
    return c;
  }
  function layer(ctx,texture,mask,opacity=1) {
    const c=canvas(mask.width,mask.height),g=c.getContext('2d');
    g.fillStyle=g.createPattern(texture,'repeat');g.fillRect(0,0,c.width,c.height);
    g.globalCompositeOperation='destination-in';g.drawImage(mask,0,0);
    ctx.save();ctx.globalAlpha=opacity;ctx.drawImage(c,0,0);ctx.restore();
  }
  // Greywater is built entirely on pilings. Use the walkable planks for
  // the deck silhouette so the edge you see is the actual waterline.
  function piers(ctx,m,w,h){
    const mask=canvas(w,h),g=mask.getContext('2d'),deck=m.settlement.deck;
    const edges=new Path2D(),front=new Path2D(),posts=new Set(),braces=[];
    g.fillStyle='#fff';
    for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++){
      if(!deck[x+y*m.w])continue;
      g.fillRect(x*32,y*32,32,32);
      for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){
        if(deck[x+dx+(y+dy)*m.w])continue;
        const px=x+(dx>0?1:0),py=y+(dy>0?1:0);
        edges.moveTo(px*32,py*32);
        edges.lineTo((px+Math.abs(dy))*32,(py+Math.abs(dx))*32);
        if(dx+dy>0){
          front.moveTo(px*32,py*32);front.lineTo((px+dy)*32,(py+dx)*32);
          braces.push([px*32,py*32,dy,dx]);
        }
        if((px+py)%3===0)posts.add(px+py*(m.w+1));
      }
    }
    ctx.fillStyle=ctx.createPattern(material('town_marshwater',384),'repeat');ctx.fillRect(0,0,w,h);
    ctx.save();ctx.filter='blur(6px)';ctx.translate(10,10);
    ctx.lineWidth=25;ctx.strokeStyle='#071e20b0';ctx.stroke(edges);ctx.restore();
    // The two visible faces hang below the deck. In this projection a
    // translation along both axes reads as a straight vertical drop.
    ctx.save();ctx.lineWidth=2.25;
    const bands=['#946951','#503a29','#443023','#312119','#4b3222','#30231a','#241912','#4a382b','#302519','#211b14','#171a16','#16211d','#1c2821','#101e1d'];
    for(let i=bands.length-1;i>=0;i--){
      ctx.save();ctx.translate(i,i);ctx.strokeStyle=bands[i];ctx.stroke(front);ctx.restore();
    }
    ctx.lineWidth=1;
    for(const [x,y,dx,dy] of braces){
      const inset=3+((x*17+y*31)%23);
      ctx.strokeStyle='#170d0799';ctx.beginPath();ctx.moveTo(x+dx*inset,y+dy*inset);
      ctx.lineTo(x+dx*inset+9,y+dy*inset+9);ctx.stroke();
      ctx.strokeStyle='#cea65a4f';ctx.beginPath();ctx.moveTo(x+dx*18+4,y+dy*18+4);ctx.lineTo(x+dx*19+4,y+dy*19+4);ctx.stroke();
    }
    for(const i of posts){
      const x=i%(m.w+1)*32,y=Math.floor(i/(m.w+1))*32;
      for(let j=17;j>=0;j--){
        ctx.beginPath();ctx.arc(x+j,y+j,5.8,0,Math.PI*2);ctx.fillStyle=j>13?'#132522':j%7===0?'#58412b':'#291e17';ctx.fill();
      }
      ctx.beginPath();ctx.arc(x+18,y+18,8,.4,2.4);ctx.strokeStyle='#87c3ae6b';ctx.stroke();
    }
    ctx.restore();
    layer(ctx,material('marshcamp_street',256),mask);
    ctx.save();ctx.lineCap='square';
    for(const [width,color] of [[9,'#221913'],[6,'#72543a'],[3,'#4b382b'],[1,'#967348']]){
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(edges);
    }
    for(const i of posts){
      const x=i%(m.w+1)*32,y=Math.floor(i/(m.w+1))*32;
      for(const [h,c,r] of [[1,'#140d09',6.5],[-1,'#432d1a',6],[-2,'#846a43',6.2],[-3,'#392616',6.2],[-4,'#735739',6.2],[-5,'#2f1f14',6],[-7,'#9e784a',5.8],[-7,'#694931',4],[-7,'#825b39',2]]){
        ctx.beginPath();ctx.arc(x+h,y+h,r,0,Math.PI*2);ctx.fillStyle=c;ctx.fill();
      }
    }
    ctx.restore();
  }
  // The sighting lines in the sun court align with the survey instrument.
  function sunCourt(ctx,m){
    const q=m.settlement.focus;
    ctx.save();ctx.translate(q.x*SCALE,q.y*SCALE);
    for(const [r,w,col]of [[196,13,'#58422499'],[196,9,'#296266ac'],[189,1.8,'#ebbc72'],[203,2,'#d0a45e'],[164,2,'#745734bf'],[92,4,'#845a30c9'],[90,2,'#ebc987']]){
      ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke();
    }
    for(let k=0;k<64;k++){
      ctx.rotate(Math.PI/32);ctx.fillStyle=k%4?'#cfa967aa':'#f4ce8fc4';ctx.fillRect(-1.5,190,3,11);
      if(k%8)continue;
      ctx.beginPath();ctx.moveTo(0,184);ctx.lineTo(14,92);ctx.lineTo(0,68);ctx.lineTo(-14,92);ctx.closePath();
      ctx.fillStyle='#23626387';ctx.fill();ctx.strokeStyle='#674426ba';ctx.lineWidth=1.6;ctx.stroke();
      ctx.beginPath();ctx.moveTo(0,184);ctx.lineTo(0,68);ctx.strokeStyle='#ffcd7b9e';ctx.stroke();
    }
    ctx.restore();
  }
  function build(m) {
    const w=m.w*SCALE,h=m.h*SCALE;
    const surface=canvas(w,h),ctx=surface.getContext('2d');
    ctx.fillStyle=ctx.createPattern(m.act3?.environment?LevelTerrain.imperialMaterial('a3visual_sand'):material(m.id==='frosthaven'&&m.act1Environment?'a1polish_snow':m.id+'_soil',512),'repeat');ctx.fillRect(0,0,w,h);
    if(m.settlement.deck)piers(ctx,m,w,h);
    else if(m.settlement.pools.length){
      const mask=canvas(w,h),g=mask.getContext('2d');g.fillStyle='#fff';g.filter='blur(17px)';
      for(const pool of m.settlement.pools){trace(g,pool,true);g.fill();}
      layer(ctx,material('town_marshwater',384),mask,.87);
    }
    if(!m.settlement.deck)layer(ctx,m.act3?.environment?LevelTerrain.imperialMaterial('a3visual_sandstone'):material(m.id+'_street',256),routeMask(m,w,h),m.id==='marshcamp'?.98:.9);
    if(m.act3?.environment)ImperialEnvironment.decorateFloor(ctx,m,0,0,Math.max(w,h),SCALE,LevelTerrain.imperialMaterial);
    for(const d of m.thresholdDecals||m.act3?.decals||[]){
      if(m.act3?.environment&&d.type.startsWith('act3_'))continue;
      const f=SpriteAssets.getFrame(SpriteAssets.maps.props[d.type],0),s=d.scale||1;
      ctx.save();ctx.setTransform(.5,-.5,1,1,d.x*SCALE,d.y*SCALE);ctx.scale(s,s);ctx.globalAlpha=d.alpha??1;
      ctx.drawImage(f.image,f.sx,f.sy,f.sw,f.sh,-f.anchorX,-f.anchorY,f.sw,f.sh);ctx.restore();
    }
    if(m.campaignVisual)CampaignEnvironment.decorateFloor(ctx,m,0,0,Math.max(w,h),SCALE);
    if(m.id==='khalcamp')sunCourt(ctx,m);
    LevelTerrain.drawLandings(ctx,m,0,0,w,h);
    // Project one continuous surface into the same 32x16 world coordinate system.
    const bounds=m.act3?.environment?ImperialEnvironment.groundBounds(m):
      {left:-m.h*32,top:0,right:m.w*32,bottom:(m.w+m.h)*16};
    const pad=m.act5Environment?194:2;
    const origin={x:bounds.left-pad,y:bounds.top-pad};
    const projected=canvas(bounds.right-origin.x+pad,bounds.bottom-origin.y+pad),g=projected.getContext('2d');
    g.setTransform(1,.5,-1,.5,-origin.x,-origin.y);g.drawImage(surface,0,0);
    g.setTransform(1,0,0,1,0,0);
    if(m.boundaries)Act2Boundaries.drawGround(g,m,origin,()=>true);
    if(m.act1Environment)Act1Environment.drawGround(g,m,origin,()=>true);
    if(m.act3?.environment)ImperialEnvironment.drawGround(g,m,origin,()=>true);
    if(m.act5Environment)CindersBoundaries.drawGround(g,m,origin,()=>true);
    return {canvas:projected,...origin,campaignVisual:m.campaignVisual,boundaries:m.boundaries,imperialEnvironment:m.act3?.environment,act5Environment:m.act5Environment,act1Environment:m.act1Environment};
  }
  function draw(ctx,m,cam,time=0) {
    let entry=cache.get(m);
    if(!entry||entry.campaignVisual!==m.campaignVisual||entry.act1Environment!==m.act1Environment||entry.imperialEnvironment!==m.act3?.environment||entry.boundaries!==m.boundaries||entry.act5Environment!==m.act5Environment){if(entry){entry.canvas.width=0;entry.canvas.height=0;}entry=build(m);cache.set(m,entry);while(cache.size>2)cache.delete(cache.keys().next().value);}
    else {cache.delete(m);cache.set(m,entry);}
    if(m.settlement.deck){
      ctx.save();ctx.transform(1,.5,-1,.5,-cam.x,-cam.y);
      ctx.fillStyle=ctx.createPattern(material('town_marshwater',384),'repeat');
      ctx.fillRect(-8192,-8192,m.w*SCALE+16384,m.h*SCALE+16384);ctx.restore();
    }
    if(m.act1Environment){
      // The town sits in a snowfield; its rectangular navigation grid is not
      // an island floating above the distant mountain backdrop.
      ctx.save();ctx.transform(1,.5,-1,.5,-cam.x,-cam.y);
      ctx.fillStyle=ctx.createPattern(material('a1polish_snow',512),'repeat');
      ctx.fillRect(-8192,-8192,m.w*SCALE+16384,m.h*SCALE+16384);ctx.restore();
    }
    LevelTerrain.drawRoadTails(ctx,m,cam);
    ctx.drawImage(entry.canvas,entry.x-cam.x,entry.y-cam.y);
    // Tall roadside silhouettes rise above the edge of the terrain diamond.
    for(const l of m.landings||[])if(l.tail)PassageArt.drawOutskirts(ctx,m,l,cam);
    if(m.settlement.deck){
      // Moving highlights stay over open water, leaving the navigable
      // silhouette and the pier shadows stationary.
      ctx.save();ctx.lineWidth=1;
      for(let n=0;n<120;n++){
        const x=(n*97%521)/521*m.w,y=(n*137%409)/409*m.h;
        if(m.settlement.deck[Math.floor(x)+Math.floor(y)*m.w])continue;
        const px=(x-y)*32-cam.x,py=(x+y)*16-cam.y;
        if(px<0||py<0||px>ctx.canvas.width||py>ctx.canvas.height)continue;
        const phase=time*(.4+(n%4)*.15)+n*3.41;
        ctx.strokeStyle='rgba(135,188,177,'+(.105+.09*Math.sin(phase))+')';
        const dx=5*Math.sin(phase*.8),dy=1.5*Math.cos(phase*.73);
        ctx.beginPath();ctx.moveTo(px+dx-7,py+dy);ctx.lineTo(px+dx,py+dy+1);ctx.lineTo(px+dx+6,py+dy-1);
        ctx.moveTo(px-dx-3,py+4-dy);ctx.lineTo(px-dx+5,py+4-dy);ctx.stroke();
      }
      ctx.restore();
    }
  }
  return {draw};
})();
