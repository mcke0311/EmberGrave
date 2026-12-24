/* Full map only. All terrain comes from the game's existing masked map.
   Cache the pen strokes until exploration or the display scale changes. */
'use strict';
const FieldChart=(()=>{
  let drawing,previous,scale,paper;
  function prepare(){
    if(paper)return;
    paper=new Image();
    paper.src='assets/ui/bindings/chart.webp';
  }
  function release(){
    if(drawing)drawing.width=drawing.height=0;
    drawing=previous=null;
  }
  function terrain(map,masked,explored,sc){
    if(sc<3.5)return masked;
    if(previous===explored&&scale===sc)return drawing;
    previous=explored;scale=sc;
    const {w,h,walls,settlement,blocked,floor}=map;
    drawing ||= document.createElement('canvas');
    drawing.width=Math.ceil(w*sc);drawing.height=Math.ceil(h*sc);
    const c=drawing.getContext('2d');
    c.imageSmoothingEnabled=false;
    c.scale(drawing.width/w,drawing.height/h);
    c.drawImage(masked,0,0);
    // Do not outline unexplored cells or peek through the fog.
    c.globalCompositeOperation='source-atop';
    const edges=new Path2D(),hatch=new Path2D(),roads=new Path2D();
    for(let i=0;i<explored.length;i++){
      if(!explored[i])continue;
      const x=i%w, y=Math.floor(i/w);
      if(walls[i]||(settlement&&blocked[i])){
        if(sc>=6){
          hatch.moveTo(x,y+.5);hatch.lineTo(x+.5,y);
          hatch.moveTo(x+.5,y+1);hatch.lineTo(x+1,y+.5);
        }
        continue;
      }
      if(settlement&&floor[i]===5)roads.rect(x,y,1,1);
      if(x>0&&explored[i-1]&&(walls[i-1]||blocked[i-1])){edges.moveTo(x,y);edges.lineTo(x,y+1);}
      if(x+1<w&&explored[i+1]&&(walls[i+1]||blocked[i+1])){edges.moveTo(x+1,y);edges.lineTo(x+1,y+1);}
      if(y>0&&explored[i-w]&&(walls[i-w]||blocked[i-w])){edges.moveTo(x,y);edges.lineTo(x+1,y);}
      if(y+1<h&&explored[i+w]&&(walls[i+w]||blocked[i+w])){edges.moveTo(x,y+1);edges.lineTo(x+1,y+1);}
    }
    c.fillStyle='#efc98c50';c.fill(roads);
    c.lineWidth=1/sc;c.strokeStyle='#1c0e0660';c.stroke(hatch);
    c.lineCap='round';
    c.lineWidth=2.6/sc;c.strokeStyle='#211509d4';c.stroke(edges);
    c.lineWidth=1/sc;c.strokeStyle='#ebc280b0';c.stroke(edges);
    return drawing;
  }
  function draw(ctx,map,masked,explored,x,y,sc,chartHeight,upper){
    const {width,height}=ctx.canvas;
    ctx.save();
    ctx.fillStyle='#0f0904eb';ctx.fillRect(0,0,width,height);
    if(paper?.naturalWidth){
      const w=Math.min(width,Math.max(1.8*chartHeight,map.w*sc+112));
      ctx.globalAlpha=.86;
      ctx.drawImage(paper,(width-w)/2,0,w,chartHeight);
    }
    ctx.imageSmoothingEnabled=false;
    ctx.globalAlpha=upper ? .3 : .86;
    ctx.drawImage(terrain(map,masked,explored,sc),x,y,map.w*sc,map.h*sc);
    ctx.restore();
  }
  const key=[['#fff4c1','You'],['#8fda8c','Allies'],['#ff7062','Enemies'],['#9ee1ff','Waystone'],
    ['#ffdb8c','Exit'],['#8dc2ff','Portal'],['#e8d060','Loot']];
  function mark(c,x,y,kind,r,color=key[kind][0]){
    c.beginPath();
    switch(kind){
      case 0: // player
      case 1: c.arc(x,y,r,0,Math.PI*2);break;
      case 2: c.moveTo(x-r,y+r*.8);c.lineTo(x,y-r);c.lineTo(x+r,y+r*.8);break;
      case 3: // waystone
        c.moveTo(x,y-r*1.2);c.lineTo(x+r*.38,y-r*.38);c.lineTo(x+r,y);
        c.lineTo(x+r*.38,y+r*.38);c.lineTo(x,y+r*1.2);c.lineTo(x-r*.38,y+r*.38);
        c.lineTo(x-r,y);c.lineTo(x-r*.38,y-r*.38);break;
      case 4: c.moveTo(x,y-r);c.lineTo(x+r,y);c.lineTo(x,y+r);c.lineTo(x-r,y);break;
      case 5: // A hollow portal still frames the hero at the point of arrival.
        c.ellipse(x,y,r,r*1.28,0,0,Math.PI*2);
        c.lineWidth=4;c.strokeStyle='#100d19';c.stroke();
        c.lineWidth=2;c.strokeStyle=color;c.stroke();
        c.lineWidth=1;
        return;
      case 6: // Chest with a dark seam and a clasp in the filter's color.
        c.rect(x-r,y-r*.75,r*2,r*1.5);
        break;
    }
    c.closePath();
    c.strokeStyle='#180e05';c.lineWidth=2;c.stroke();
    c.fillStyle=color;c.fill();
    if(kind===6){
      c.fillStyle='#180e05';c.fillRect(x-r,y-1,r*2,1.5);
      c.fillStyle=color;c.fillRect(x-1,y-1,2,2);
    }else if(kind===0){
      c.beginPath();c.arc(x,y,r+3,0,Math.PI*2);c.stroke();
      c.lineWidth=1.25;c.strokeStyle=color;c.stroke();
    }
    c.lineWidth=1;
  }
  // Town services share a silhouette in the world, minimap and full chart.
  const altarColors={forge:"#ffd078",respec:"#97f0d9"};
  function altar(c,x,y,kind,r){
    c.save();
    c.translate(x,y);c.scale(r/12,r/12);
    c.lineJoin="round";c.lineCap="round";
    c.fillStyle=kind==="forge"?"#27150b":"#0b2423";
    c.strokeStyle="#100b07";c.lineWidth=3;
    c.beginPath();c.arc(0,0,12,0,Math.PI*2);c.fill();c.stroke();
    c.strokeStyle=altarColors[kind];c.fillStyle=altarColors[kind];c.lineWidth=1.25;c.stroke();
    if(kind==="forge"){
      c.beginPath();
      c.moveTo(-9,-3);c.lineTo(-4,-3);c.lineTo(-4,-5);c.lineTo(8,-5);c.lineTo(8,-1);
      c.quadraticCurveTo(3,0,3,3);c.lineTo(6,5);c.lineTo(6,7);c.lineTo(-5,7);
      c.lineTo(-5,5);c.lineTo(-2,3);c.lineTo(-2,1);c.quadraticCurveTo(-7,1,-9,-3);c.fill();
      c.strokeStyle="#fff5cc";c.beginPath();c.moveTo(-4,-5);c.lineTo(8,-5);c.stroke();
    }else{
      c.lineWidth=2;c.beginPath();c.arc(0,0,7,-.42,Math.PI*1.57);c.stroke();
      c.beginPath();c.moveTo(4,-7);c.lineTo(-1,-10);c.lineTo(-1,-4);c.fill();
      c.beginPath();c.moveTo(0,-4);c.lineTo(3,0);c.lineTo(0,4);c.lineTo(-3,0);c.fill();
    }
    c.restore();
  }
  // Prefer the side of a doorway facing away from the centre of the map.
  // On narrow screens move a long name above or below the diamond instead
  // of printing it across the player or the adjacent exit.
  function landmarks(c,map,hero,ox,oy,sc,compact,portals,loot){
    const width=c.canvas.width, places=[];
    const protect=(x,y,r)=>places.push({l:x-r,r:x+r,t:y-r,b:y+r});
    protect(ox+hero.x*sc,oy+hero.y*sc,9);
    if(map.shrine)protect(ox+map.shrine.x*sc,oy+map.shrine.y*sc,9);
    c.save();
    for(const drop of loot){
      const x=ox+drop.x*sc,y=oy+drop.y*sc;
      protect(x,y,7);
      mark(c,x,y,6,6,drop.color);
    }
    const doors=map.exits.map(e=>{
      const x=ox+(e.x0+e.x1)*sc/2,y=oy+(e.y0+e.y1)*sc/2;
      protect(x,y,6);
      return {x,y,name:e.label,kind:4,r:6,color:key[4][0]};
    });
    for(const portal of portals){
      const x=ox+portal.x*sc,y=oy+portal.y*sc;
      protect(x,y,14);
      doors.push({x,y,name:portal.label,kind:5,r:10,color:key[portal.gate?4:5][0]});
    }
    if(map.settlement){
      for(const n of map.npcs)protect(ox+n.x*sc,oy+n.y*sc,4);
      for(const pr of map.props)if(altarColors[pr.interact]){
        const x=ox+pr.x*sc,y=oy+pr.y*sc,r=compact?7:9;
        protect(x,y,r+1);
        doors.push({x,y,name:pr.label,kind:pr.interact,r,color:altarColors[pr.interact]});
      }
    }
    c.font=(compact?'bold 13':'bold 15')+'px Georgia, serif';
    c.textAlign='left';
    for(const {x,y,name,kind,r,color} of doors){
      const w=Math.min(width*.48,c.measureText(name).width),pad=r+5;
      const outward=x>width/2?x+pad:x-pad-w;
      const middle=Math.max(pad,Math.min(width-pad-w,x-w/2));
      const dir=y>oy+map.h*sc/2 ? 1 : -1;
      const dy=dir*(r*1.3+11);
      const positions=[[outward,y],[middle,y+dy],[middle,y-dy],[x>width/2?x-pad-w:x+pad,y],
        [outward,y+dy],[outward,y-dy]];
      const [left,mid]=positions.find(([l,m])=>l>=pad&&l+w<=width-pad&&m>=oy-13&&m<=oy+map.h*sc+13&&
        !places.some(b=>l<b.r&&l+w>b.l&&m-9<b.b&&m+9>b.t))||positions[1];
      places.push({l:left-2,r:left+w+2,t:mid-10,b:mid+10});
      if(altarColors[kind])altar(c,x,y,kind,r);else mark(c,x,y,kind,r,color);
      c.lineWidth=3;c.strokeStyle='#1c0e05';c.fillStyle=color;
      c.strokeText(name,left,mid+4,w);c.fillText(name,left,mid+4,w);
    }
    c.restore();
  }
  function legend(c,width,y){
    const pitch=Math.min(104,width/key.length);
    c.font=(width<480?'12':'14')+'px Georgia, serif';
    c.textAlign='left';
    key.forEach(([color,label],i)=>{
      const x=width/2+(i-(key.length-1)/2)*pitch-Math.min(pitch-20,c.measureText(label).width)/2;
      mark(c,x-6,y-4,i,i===0?3.2:5);
      c.fillStyle=color;c.fillText(label,x+5,y,pitch-20);
    });
  }
  return {prepare,release,draw,mark,landmarks,legend,altar,altarColors};
})();
