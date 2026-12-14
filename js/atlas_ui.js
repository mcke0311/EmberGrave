'use strict';
const AtlasUI=(()=>{
  const {button,node,close}=UpgradeUI;
  const title=id=>DATA.ATLAS_ENTRIES[id][0];
  const region=id=>DATA.ZONES[id].name.split(' — ')[0];
  const ink='#88d5df';
  function panel(kicker,heading,body){
    const d=UpgradeUI.panel(heading,body);
    d.classList.add('road-panel','atlas-panel');d.style.setProperty('--ink',ink);
    const print=node('div',null,'atlas-print');print.setAttribute('aria-hidden','true');
    d.prepend(print,node('div',kicker,'road-kicker'));
    return d;
  }
  function note(zone,back){
    const d=panel(region(zone),'From the field book',title(zone));
    RoadUI.say(d,['narrator',DATA.ATLAS_ENTRIES[zone][1]]);
    button(d,back?'Back to the collection':'Keep exploring',back||close,true);
  }
  function homecoming(back=open){
    const ending=Atlas.letter(Game.state);if(!ending)return;
    const d=panel('Frosthaven    ·    All fifteen field notes','A letter from Bryn','');
    d.classList.add('atlas-letter');
    const img=node('img');img.alt='A traveler hands the creased map back to the watch at the gate.';img.src='assets/cinematics/visions/homecoming.png';
    d.prepend(img);
    const lines=[ending,'wagon','name'].map(key=>DATA.ATLAS_LETTER[key]);
    const copy=lines.map(line=>node('p',line,'atlas-paragraph'));
    d.append(...copy);
    function read(i){
      if(!d.isConnected)return;
      for(const row of copy)row.classList.remove('reading');
      if(i>=lines.length)return;
      if(Sfx.vol.master&&Sfx.vol.voice)copy[i].classList.add('reading');
      Sfx.voice('Bryn',lines[i],'road',0,()=>read(i+1));
    }
    d.append(node('div','Halla is with Bryn in Frosthaven. You can now choose any first road.','atlas-warning'));
    const actions=node('div',null,'atlas-actions');d.append(actions);
    button(actions,'Listen again',()=>read(0),true);
    button(actions,'Close the letter',back);read(0);
  }
  function driver(){
    const s=Game.state;
    if(Atlas.run(s)||!Atlas.unlocked(s)||!Atlas.home(s)||!Atlas.letter(s))return;
    const d=panel('Frosthaven   ·   Wagon service','Halla’s routes',
      'Choose any first road. After the first survey, the Atlas will offer three routes at each stop.');
    const list=node('ol',null,'road-list atlas-records atlas-wagons');
    for(const route of Atlas.choices(s,true)){
      const li=node('li'),copy=node('div'),w=Atlas.mod(route);
      copy.append(node('strong',region(route.zone)),node('p',w.name+'   ·   '+(w.marks+2)+' marks. '+w.rule));
      li.append(copy);
      const b=button(li,'Depart',()=>depart(route.zone),true);
      b.setAttribute('aria-label','Depart for '+region(route.zone));
      list.append(li);
    }
    d.append(list);button(d,'Back to the Atlas',open,true);
  }
  function collection(){
    const s=Game.state,l=Atlas.log(s),rank=Atlas.rank(s);
    const d=panel(rank+' of 15 places  ·  '+l.marks+' marks','Collected charts',
      'Return with three charts to focus a reward slot. At six, see two paces farther. At ten, every delivery includes a jewel.');
    d.append(node('p','Longest route  '+l.best+' / 5     ·     Deliveries  '+l.journeys,'road-bonus'));
    if(Atlas.letter(s))button(d,'A letter from Bryn',()=>homecoming(collection));
    else d.append(node('p',Atlas.notes(s)+' / 15 field notes   ·   Survey all four tables in every place to hear from Bryn.','atlas-warning'));
    const list=node('ol',null,'road-list atlas-records');
    for(const zone of Atlas.charts){
      const chart=l.places[zone];
      const li=node('li'),copy=node('div');
      copy.append(node('strong',title(zone)),node('span',chart?chart.coverage+'% best  ·  '+chart.visits+' visits':region(zone)));
      li.append(copy);
      if(chart?.full){
        button(li,'Read note',()=>note(zone,collection),true);
      }else li.append(node('span',chart?'3 / 4':'—','road-badge'));
      list.append(li);
    }
    d.append(list);button(d,'Back to the Atlas',open,true);
  }
  async function depart(id){
    const s=Game.state;close();
    if(!await Atlas.depart(s,id)){open();Game.msg('The expedition could not start. Your charts are safe.','#e2a08c');}
  }
  async function leave(forfeit){
    const s=Game.state,finished=Atlas.letter(s);close();
    if(!await Atlas.leave(s,forfeit)){open();Game.msg('Unable to return yet. Your expedition is still open.','#e2a08c');return;}
    if(!forfeit){if(!finished&&Atlas.letter(s))homecoming();else open();}
  }
  function abandon(){
    const d=panel('End this expedition','Leave the road?','You keep the gear you picked up and every chart already delivered to camp. This expedition’s remaining reward and current survey will be lost.');
    button(d,'Forfeit the reward and return',async()=>{
      const s=Game.state;
      if(s.map.zone.atlas)return leave(true);
      Atlas.fail(s);close();
    });
    button(d,'Keep the expedition',open,true);
  }
  function bank(){
    const s=Game.state,r=Atlas.run(s),p=Atlas.prize(s);
    const d=panel(r.path.length+' charts  ·  '+r.marks+' marks','Deliver the charts',
      p.gold+' gold, '+p.rare+' rare '+(p.rare===1?'item':'items')+(p.unique?', a unique roll':'')+(p.jewel?' and a jewel':'')+'. Collect the drops at your feet in camp.');
    const options=node('select');options.setAttribute('aria-label','Preferred equipment slot');
    if(Atlas.rank(s)>=3){
      options.append(new Option('All equipment slots',''));
      for(const [k,name] of Object.entries(Echoes.slots))options.append(new Option(name,k));
      d.append(node('label','Focus equipment rewards'),options);
    }
    button(d,'Collect in camp',()=>{
      if(!Atlas.bank(s,options.value||null))throw Error('This expedition is no longer available.');
      close();
    });
    button(d,'Back to the Atlas',open,true);
  }
  function field(s,r){
    const v=Atlas.status(s),w=Atlas.mod(r.current);
    const d=panel('Road '+r.current.depth+' / 5   ·   '+w.name,title(s.map.id),
      'Find three survey tables and reveal 35% of the walkable ground. The fourth table unlocks a voiced field note. Reach 65% for two extra marks. '+w.rule);
    const gauge=node('progress');gauge.max=100;gauge.value=v.coverage;
    gauge.setAttribute('aria-label','Area surveyed');
    d.append(node('div',v.coverage+'% mapped   ·   '+v.count+' of 4 sites   ·   '+v.marks+' marks','road-bonus'),gauge);
    const list=node('ol',null,'road-list');
    for(const p of s.map.atlas.sites){
      const li=node('li');
      const visible=s.map.explored[(p.x|0)+(p.y|0)*s.map.w];
      li.append(node('strong',p.completed||visible?p.title:'Uncharted ground'),node('span',p.completed?'Charted':visible?'In sight':'—',p.completed?'road-badge done':'road-badge'));
      list.append(li);
    }
    d.append(list);
    const select=node('select');select.setAttribute('aria-label','Route guide');
    select.append(new Option('Lead me to survey tables, then new ground','auto'),
      new Option('Lead me to unexplored ground','fog'),new Option('Explore without guidance','off'));
    select.value=r.current.guide||'auto';
    select.onchange=()=>{r.current.guide=select.value;Atlas.guide(s);Game.saveGame();};
    d.append(node('label','Route guide'),select);
    if(v.ready){
      d.append(node('p','Pick up any loose loot before leaving. Your chart will be saved in camp.','atlas-warning'));
      button(d,'Return with this chart  ·  '+v.marks+' marks',()=>leave(false));
    }
    button(d,'Keep exploring',close,true);
    button(d,'Abandon this expedition',abandon,true);
  }
  function open(){
    const s=Game.state;
    if(!Atlas.unlocked(s)||s.player.dead)return;
    const r=Atlas.run(s),l=Atlas.log(s);
    if(s.map.zone.atlas){if(r?.current)field(s,r);return;}
    if(!Atlas.home(s))return;
    const n=r?.path.length||0,first=!r&&l.attempts===0;
    const d=panel(Atlas.rank(s)+' / 15 charts   ·   Best route '+l.best+' / 5',
      'The Lost Atlas',r?.current?'Your unfinished route is waiting. The ground you explored and the tables you marked are still on the chart.':
        n?n+' / 5 roads complete. Deliver now or risk the reward on another road. Three roads earn a unique roll.':
        'Find three tables and map 35% to return. Link up to five roads. Death costs the unclaimed reward.');
    if(!r)d.classList.add('atlas-start');
    if(r?.current){
      button(d,'Resume   ·   '+title(r.current.zone),()=>depart(r.current.zone));
      button(d,'Abandon this expedition',abandon,true);
    }else{
      if(n){
        const p=Atlas.prize(s);
        const strip=node('div',null,'atlas-itinerary');
        for(let i=0;i<Atlas.limit;i++){
          const stop=node('span',i<n?'✦':String(i+1),i<n?'mapped':'');
          if(r.path[i])stop.title=title(r.path[i].zone);
          strip.append(stop);
        }
        d.append(strip);button(d,'Deliver '+r.marks+' marks   ·   '+p.gold+' gold + equipment',bank);
      }
      const routes=Atlas.choices(s);
      if(routes.length){
        const deck=node('div',null,'atlas-routes');
        for(const route of routes){
          const w=Atlas.mod(route),isNew=!l.places[route.zone];
          const b=button(deck,null,()=>depart(route.zone));
          b.className='atlas-card';b.dataset.biome=route.group;
          b.append(node('small',region(route.zone)+(isNew?'   ·   New':!l.places[route.zone].full?'   ·   Missing note':'')),node('strong',title(route.zone)),
            node('span',w.name+'   ·   '+(w.marks+2)+' marks'),node('em',w.rule),node('b','↗'));
          b.setAttribute('aria-label','Explore '+title(route.zone)+'. '+w.rule);
        }
        d.append(deck);
      }
    }
    const bar=node('div',null,'atlas-actions');d.append(bar);
    if(!r&&Atlas.letter(s))button(bar,'Halla’s routes',driver,true);
    button(bar,'Collected charts',collection,true);button(bar,'Close',close,true);
    if(first){
      const intro=node('button','Hear the introduction','atlas-intro');
      intro.type='button';intro.onclick=()=>{intro.remove();RoadUI.say(d,DATA.ATLAS_GUIDE);d.scrollTop=d.scrollHeight;};
      bar.insertBefore(intro,bar.lastChild);
    }
  }
  function hud(s,bearing){
    const v=Atlas.status(s),route=Atlas.guide(s);
    const head='Atlas   ·   '+v.count+'/4   ·   '+v.coverage+'%';
    const way=route?bearing(s.player,route.ahead,route.distance):'';
    let line=v.ready?'Return to camp':v.count<3?'Find three tables':'Map 35% to return';
    if(route&&(!v.ready||!route.fog||v.coverage<65))line=(v.ready?'Return or ':'')+(route.fog?'Explore  ':'Survey  ')+way;
    return {head,line,color:ink};
  }
  function mapMarks(s,dot,view){
    const m=s.map;
    // The dotted route ends at the edge of the player's own chart.
    const route=m.atlas.route;
    if(route)for(let i=1;i<route.visible.length;i+=2){
      const p=route.visible[i];
      dot(p.x,p.y,'#8dd7e4',view?3:2);
    }
    for(const p of m.atlas.sites)if(p.completed||m.explored[(p.x|0)+(p.y|0)*m.w]){
      const color=p.completed?'#a7b49b':ink;
      dot(p.x,p.y,color,6);
      if(view){
        const {ctx,ox,oy,sc}=view;ctx.save();
        const x=ox+p.x*sc,y=oy+p.y*sc-9;
        ctx.fillStyle=color;ctx.strokeStyle='#15181a';ctx.textAlign='center';ctx.lineWidth=4;ctx.font='600 12px system-ui';
        ctx.strokeText(p.title,x,y,120);ctx.fillText(p.title,x,y,120);ctx.restore();
      }
    }
  }
  function draw(c,s,cam,lift,reduced){
    const t=reduced?0:s.time;
    for(const post of s.map.atlas.sites){
      const x=U.isoX(post.x,post.y)-cam.x,y=U.isoY(post.x,post.y)-cam.y-lift(post.x,post.y,post.surfaceId);
      if(x< -160||y< -40||x>c.canvas.width+160||y>c.canvas.height+200)continue;
      c.save();c.translate(x,y);c.scale(1,.5);c.strokeStyle=post.completed?'#e5cd97':ink;
      c.globalAlpha=post.completed?.5:.8;
      c.lineWidth=2;c.beginPath();c.arc(0,0,60,0,Math.PI*2);c.stroke();
      c.rotate(t*.18);c.setLineDash([5,8]);c.beginPath();c.arc(0,0,67,0,Math.PI*2);c.stroke();
      c.restore();
    }
  }
  return {open,driver,collection,note,homecoming,hud,mapMarks,draw};
})();
