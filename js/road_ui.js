'use strict';
// Shared journal frame, voice controls and cartographic marks. Only the
// simulation changes campaign progress or grants loot.
const RoadUI=(()=>{
  const {node,button,close}=UpgradeUI;
  const party=()=>typeof Coop!=='undefined'&&Coop.active;
  const submit=(post,action,extra={})=>Game.submitCommand({type:'regionAction',targetId:post._coopId,action,...extra});
  const labels={2:'Ferry register',3:'Survey notes',4:'Book of names'};
  function page(act,title,body,eyebrow){
    const data=DATA.REGIONS[act];
    const d=UpgradeUI.panel(title,body);
    d.classList.add('road-panel');
    d.style.setProperty('--ink',data.tint);
    const img=node('img',null,'road-ill');img.src='assets/world/landmarks/'+data.art+'.png';img.alt='';
    const tag=node('div',eyebrow||labels[act],'road-kicker');
    d.prepend(img,tag);
    return d;
  }
  function say(d,line,autoplay=true){
    const [speaker,text]=line;
    const box=node('div',null,'road-speech');
    Conversation.caption(box,speaker);
    const b=node('button','Listen again','road-listen');
    b.type='button';b.onclick=()=>Sfx.voice(speaker,text,'road');
    box.append(b,node('strong',DATA.NPCS[speaker]?.name||(speaker==='narrator'?'Narrator':speaker)),node('p',text));
    d.append(box);
    if(autoplay)Sfx.voice(speaker,text,'road');
  }
  function footer(d,label='Return'){
    button(d,label,close,true);
  }
  function district(){
    const s=Game.state,a=Regions.actOf(s.map),r=DATA.REGIONS[a];
    if(!r||s.player.dead)return;
    const p=Regions.progress(s);
    const d=page(a,r.title,r.rule,labels[a]+'   ·   '+p.count+' / '+p.total);
    const stats=[p.incoming?p.incoming+'% less damage taken':'',p.outgoing?p.outgoing+'% more damage dealt':''].filter(Boolean);
    if(stats.length)d.append(node('div',stats.join('  ·  '),'road-bonus'));
    const list=node('ol',null,'road-list');
    for(const [id,site] of Object.entries(r.sites)){
      const mark=s.flags.regions?.[id],done=mark?.done;
      const status=done?(a===2?'Home':a===3?mark.paid?'Paid':'Open':done):mark?.heard?'1 / 2':'—';
      const item=node('li',null,id===s.map.id?'current':'');
      const destination=node('div');
      destination.append(node('strong',DATA.ZONES[id].name),node('span',done||a!==4?site.name:'A voice without a name'));
      const badge=node('span',status,'road-badge');
      if(done)badge.classList.add('done');
      item.append(destination,badge);list.append(item);
    }
    d.append(list);
    const trip=Regions.crossing(s);
    if(trip)d.append(node('p',trip.blocked||'Return to '+(a===2?'the ferry bell':'either sundial')+' to '+trip.label[0].toLowerCase()+trip.label.slice(1)+'.','road-bonus'));
    say(d,r.guide);
    footer(d,'Close the book');
  }
  function addCrossing(d,s,post,trip){
    if(trip.blocked){
      d.append(node('p',trip.blocked,'atlas-warning'));
      return;
    }
    button(d,trip.label,async()=>{
      close();
      if(!await (party()?submit(post,'travel'):Regions.travel(s,post)))Game.msg('Stay beside the passage to use it.','#ebb881');
    });
  }
  function interact(post,shared){
    const s=Game.state;
    if(post.interact==='district'){district();return true;}
    if(post.ferryId){
      const site=DATA.REGIONS[2].sites[post.ferryId];
      const d=page(2,site.name,'Rescued at '+DATA.ZONES[post.ferryId].name,'Greywater Landing');
      Conversation.begin(d,post);
      say(d,site.lines[1]);footer(d,'Farewell');return true;
    }
    if(!Regions.local(s,post))return false;
    const a=s.map.region.act,r=DATA.REGIONS[a],site=r.sites[s.map.id],status=shared||Regions.entry(s);
    const f=s.map.region.defense;
    if(a===2){
      const trip=Regions.crossing(s);
      if(trip){
        const d=page(a,'The smuggler’s channel','Oris can take you below the monastery without fighting the cantors at the bell.','Nell is safe');
        say(d,trip.line);addCrossing(d,s,post,trip);
        button(d,'Ferry register',district,true);footer(d,'Stay on the bank');return true;
      }
      if(status.done||f){district();return true;}
      const d=page(a,site.name,site.warning+' Hold the circle for four seconds in each wave to heal and stun the attackers. Defeat both groups.',post.roomName);
      say(d,site.lines[0]);
      button(d,'Ring the bell   ·   Defend the landing',async()=>{
        if(!(party()?await submit(post,'ferry'):Regions.startFerry(s,post)))throw Error('Return to the landing to ring the bell.');
        close();
      });
      footer(d,'Wait for now');
    }else if(a===3){
      if(!status.done)mechanism(s,post,site);
      else passage(s,post,site);
    }else{
      if(!party()&&!Regions.listen(s,post))return false;
      const current=shared||Regions.entry(s),together=current.heard===3;
      const d=page(a,together?site.name:'A voice in the glass',together?
        current.done?'You took the vow of '+current.done+'.':'Both pieces of this life are yours to keep. Choose one vow for the rest of the Cathedral. This choice is final.':
        'Follow the silver map marks to the other mirror in '+place(s.map.region.posts[1-post.index])+'.',post.roomName+'   ·   '+(together?'2 / 2':'1 / 2'));
      say(d,site.lines[current.first===post.index?0:1]);
      if(together&&!current.done){
        if(DATA.DIALOGUE.crossings[s.map.id])d.append(node('p',s.map.id==='cathedral_cinderwatch'?
          'Either vow lets Jory lead the lost through the houses. You can pass without clearing that flank.':
          'Either vow lets Fen lead the watch out of the barracks. You can pass without clearing that flank.','road-bonus'));
        if(party()&&!Coop.host)d.append(node('p','The host chooses a vow for the whole party.','road-bonus'));
        else{
          const choose=async key=>{
            if(!(party()?await submit(post,'vow',{choice:key}):Regions.vow(s,post,key)))throw Error('Return to the mirror.');
            close();
          };
          button(d,'Shelter   ·   Take 4% less damage',()=>choose('shelter'));
          button(d,'Defiance   ·   Deal 5% more damage',()=>choose('defiance'));
        }
      }
      footer(d,together&&!current.done?'Decide later':'Leave the glass');
    }
    return true;
  }
  function place(post){return post.roomName.replace(/^The /,'the ');}
  function passage(s,post,site){
    const next=s.map.region.posts[1-post.index];
    const d=page(3,site.name,'The road joins '+place(post)+' and '+place(next)+'. Travel in either direction at any time.',Regions.entry(s).paid?'Survey complete':'First crossing   ·   A rare item awaits');
    const trip=Regions.crossing(s);
    say(d,trip?trip.line:site.lines[0]);
    if(trip)addCrossing(d,s,post,trip);
    else if(s.map.id==='khal_palace')d.append(node('p','Your first crossing opens the private stair to Azram.','road-bonus'));
    button(d,'Cross to '+place(next),async()=>{if(!(party()?await submit(post,'cross'):Regions.cross(s,post)))throw Error('Clear some space at the far end and try again.');close();});
    footer(d,'Stay here');
  }
  function mechanism(s,post,site){
    const p=Regions.puzzle(s);
    const desc=p.linked===2?'The left and middle dials also turn their right-hand neighbour.':p.linked===1?'The left dial also turns the middle dial.':'Each dial turns independently.';
    const d=page(3,site.name,'Turn the three dials to match the signs above them. '+desc,post.roomName);
    const wheels=node('div',null,'road-wheels'),glyphs=['☀','☾','✦','◇'],names=['Sun','Moon','Star','Glass'];
    const keys=['Left','Middle','Right'];
    const refresh=()=>{
      for(const [i,key] of keys.entries()){
        const w=wheels.children[i],n=p.dials[i],ok=n===p.goal[i];
        w.classList.toggle('aligned',ok);
        w.lastChild.textContent=glyphs[n]+'  '+names[n]+(ok?'  ✓':'  ↻');
        w.setAttribute('aria-label',key+' dial, target '+names[p.goal[i]]+', current '+names[n]+(ok?', matched':', turn clockwise'));
      }
      open.disabled=!p.dials.every((n,i)=>n===p.goal[i]);
    };
    p.goal.forEach((g,i)=>{
      const w=node('button');w.type='button';
      w.append(node('small',glyphs[g]+'  '+names[g]),node('span'));
      w.onclick=()=>{Regions.turn(p,i);Sfx.play('ratchet');refresh();};wheels.append(w);
    });
    d.append(wheels);
    const open=button(d,'Open the sun road',async()=>{
      if(!(party()?await submit(post,'align',{dials:p.dials}):Regions.align(s,post,p)))throw Error('The rings have slipped. Set the dials again.');
      passage(s,post,site);
    });
    refresh();footer(d,'Leave the mechanism');
  }
  let control=null,lastMap=null,nextRefresh=0;
  const arrows=['→','↘','↓','↙','←','↖','↑','↗'];
  function bearing(p,dest,remaining){
    if(!dest)return '';
    const dx=dest.x-p.x,dy=dest.y-p.y,dist=remaining??Math.round(Math.hypot(dx,dy));
    return dist<=3?'Nearby':arrows[(8+Math.round(Math.atan2(dy+dx,2*(dx-dy))*4/Math.PI))%8]+' '+dist;
  }
  function tick(s){
    const m=s.map,act=m.region?.act,atlas=m.zone.atlas;
    if(!(act||atlas)||s.player.dead||s.bossBar||UI.cinematicActive()||UI.escOpen()){
      if(control)control.hidden=true;
      return;
    }
    if(!control){
      control=node('button');control.id='roadGuide';control.type='button';
      control.append(node('strong'),node('span'));
      control.onclick=()=>{if(Game.state.map.zone.atlas)AtlasUI.open();else district();};
      document.getElementById('game').append(control);
    }
    if(m===lastMap&&!control.hidden&&performance.now()<nextRefresh)return;
    nextRefresh=performance.now()+220;lastMap=m;
    control.hidden=false;
    const tracker=document.getElementById('questTracker');
    const top=tracker&&!tracker.hidden?tracker.offsetTop+tracker.offsetHeight+6:185;
    control.style.setProperty('--road-top',top+'px');
    const region=m.region,p=Regions.progress(s),f=region?.defense;
    let head,line,color;
    if(atlas)({head,line,color}=AtlasUI.hud(s,bearing));
    else{
      color=DATA.REGIONS[act].tint;
      head=labels[act]+'  '+p.count+' / '+p.total;
      if(f){
        const enemies=f.enemies??f.remaining.filter(o=>!o.dead).length;
        head='Ferry  ·  Wave '+f.stage+' / 2';
        line=f.held===4?'Bell sounded  ·  '+enemies+' left':'Hold the circle  ·  '+Math.floor(f.held*25)+'%';
      }else{
        const post=Regions.nearest(s);
        const trip=Regions.crossing(s);
        line=post?post.label+'  '+bearing(s.player,post):trip&&!trip.blocked?trip.label:act===3?'Sun road open':'Recorded in the book';
      }
    }
    control.style.setProperty('--ink',color);
    if(head!==control.firstChild.textContent)control.firstChild.textContent=head;
    if(line!==control.lastChild.textContent)control.lastChild.textContent=line;
  }
  function mapMarks(s,dot,view){
    const m=s.map,act=m.region?.act;
    if(m.zone.atlas)return AtlasUI.mapMarks(s,dot,view);
    if(m.settlement?.focus)dot(m.settlement.focus.x,m.settlement.focus.y,'#f4dca1',5);
    if(!act)return;
    for(const p of m.region.posts){
      const color=p.completed?'#96b0a3':DATA.REGIONS[act].tint;
      dot(p.x,p.y,color,6);
      if(view){
        const {ctx,ox,oy,sc}=view;
        const x=ox+p.x*sc,y=oy+p.y*sc-9;
        ctx.save();ctx.textAlign='center';ctx.font='600 12px system-ui';
        ctx.strokeStyle='#101418';ctx.lineWidth=4;ctx.fillStyle=color;
        ctx.strokeText(p.roomName,x,y,122);ctx.fillText(p.roomName,x,y,122);ctx.restore();
      }
    }
  }
  function draw(c,s,cam,lift,reduced){
    const m=s.map,region=m.region;
    if(m.zone.atlas)return AtlasUI.draw(c,s,cam,lift,reduced);
    if(!region&&!m.settlement?.focus)return;
    const act=region?.act||Regions.actOf(m),color=DATA.REGIONS[act]?.tint;
    if(!color)return;
    const t=reduced?0:s.time,f=region?.defense;
    for(const p of region?.posts||[m.settlement.focus]){
      const x=U.isoX(p.x,p.y)-cam.x,y=U.isoY(p.x,p.y)-cam.y-lift(p.x,p.y,p.surfaceId);
      if(x< -300||y< -150||x>c.canvas.width+300||y>c.canvas.height+200)continue;
      c.save();c.translate(x,y);c.scale(1,.5);
      const rad=f?Math.hypot(U.isoX(5,0),U.isoX(0,5)):region?78:94;
      const g=c.createRadialGradient(0,0,0,0,0,rad);
      g.addColorStop(0,'#0b1016bb');g.addColorStop(.56,color+(p.completed?'24':'4d'));g.addColorStop(1,color+'00');
      c.fillStyle=g;c.fillRect(-rad,-rad,rad*2,rad*2);
      c.strokeStyle=color;c.lineWidth=2;c.globalAlpha=p.completed?.38:.68;
      c.beginPath();c.arc(0,0,rad*.97,0,2*Math.PI);c.stroke();
      if(f){
        c.strokeStyle='#eaffde';c.lineWidth=7;c.globalAlpha=.92;
        c.beginPath();c.arc(0,0,rad*.97,-Math.PI/2,-Math.PI/2+Math.PI*f.held/2);c.stroke();
      }else if(act===2){
        for(let i=0;i<2;i++){
          const a=(t*.44+i*.5)%1;c.globalAlpha=(1-a)*.6;
          c.beginPath();c.arc(0,0,rad*(.48+a*.69),0,2*Math.PI);c.stroke();
        }
      }else{
        c.rotate(t*(act===3?.18:-.09));
        c.setLineDash([3,6]);c.lineWidth=3;
        c.beginPath();c.arc(0,0,rad*.83,0,2*Math.PI);c.stroke();c.setLineDash([]);
        for(let i=0;i<8;i++){
          c.rotate(Math.PI/4);c.beginPath();c.moveTo(rad*.63,0);c.lineTo(rad*.97,-3);c.lineTo(rad*1.07,0);c.lineTo(rad*.97,3);c.closePath();
          c.fillStyle=color;c.fill();
        }
      }
      c.restore();
    }
  }
  return {page,say,footer,interact,district,mapMarks,draw,tick};
})();
