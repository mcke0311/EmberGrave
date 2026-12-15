'use strict';
const UpgradeUI=(()=>{
  let dialog=null,notice='',pending=false,refreshEcho=false;
  const coop=()=>typeof Coop!=='undefined'&&Coop.active;
  const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
  function close(){
    if(dialog?.classList.contains('conversation'))Conversation.end(dialog);
    Sfx.stopVoice?.('road');dialog?.close();dialog?.remove();dialog=null;
  }
  function panel(title,text){
    close();UI.closeAll();UI.closeEsc();Game.cancelMenuInput();
    dialog=node('dialog',null,'upgrade-dialog');dialog.setAttribute('aria-labelledby','upgradeHeading');
    // Escape belongs to the native dialog. If it reaches the game as well,
    // the pause menu opens behind the departing passenger.
    dialog.addEventListener('keydown',e=>{
      e.stopPropagation();
      if(e.key.toLowerCase()==='r'&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey)
        dialog.querySelector('.road-listen')?.click();
    });
    const h=node('h2',title);h.id='upgradeHeading';dialog.append(h,node('p',text));
    dialog.addEventListener('cancel',e=>{e.preventDefault();close();});document.body.append(dialog);dialog.showModal();return dialog;
  }
  function button(root,label,action,secondary=false){
    const b=node('button',label,secondary?'upgrade-secondary':'upgrade-action');b.type='button';
    b.onclick=async()=>{if(pending)return;pending=true;b.disabled=true;try{await action();}catch(e){Game.msg(e.message,'#e2a08c');const p=node('p',e.message,'upgrade-error');p.setAttribute('role','alert');root.append(p);}finally{pending=false;b.disabled=false;}};root.append(b);return b;
  }
  function event(prop){
    const d=panel(prop.ev.name,`${prop.ev.count||4} defenders will emerge${prop.ev.kind==='curse'?', led by an accursed champion':''}. Defeat them all to unseal a cache containing at least one rare item. Open it to drop the rewards on the ground, even with a full pack.`);
    button(d,'Awaken the defenders',async()=>{if(coop()){if(!await Coop.submit({type:'startEvent',targetId:prop._coopId}))throw Error('The encounter could not begin. Move closer and try again.');}else if(!CursedEvents.start(Game.state,prop,Game.state.player))throw Error('Move closer to the altar and try again.');close();});
    button(d,'Leave the seal intact',close,true);
  }
  async function echoAction(action,extra={}){
    if(coop()){
      const previous=Echoes.run(Game.state)?.id;
      if(!await Coop.submit({type:'echoAction',action,...extra}))throw Error('The expedition could not be updated. Try again after the party is ready.');
      close();if(['start','collect'].includes(action))refreshEcho={action,previous};return;
    }
    const s=Game.state,p=s.player;
    if(action==='collect'){if(!Echoes.collect(s,p))throw Error('Make room in your pack to collect your reward.');return echoes();}
    if(action==='start'){if(!Echoes.start(s,p,extra.slot,extra.route))throw Error('Complete the saga and return to Frosthaven to begin.');for(const [id]of Echoes.stages){delete s.mapsCache[id];delete s.monstersByMap[id];delete s.groundByMap[id];}return echoes();}
    if(action==='choose'||action==='resume'){
      const previous=JSON.stringify(Echoes.run(s));
      if(action==='choose'&&!Echoes.choose(s,extra.curse))throw Error('That curse is no longer available.');
      const r=Echoes.run(s);if(!r||r.phase!=='combat')throw Error('No encounter is waiting.');
      close();
      if(!await Game.enterMap(r.zone,'default',{recoverable:true})){s.flags.echoRun=JSON.parse(previous);Game.saveGame();echoes();throw Error('The Echo could not load. Your progress is safe.');}
      Game.saveGame();return;
    }
    if(action==='claim'){if(!Echoes.claim(s,p))throw Error('The expedition is no longer waiting for a claim.');}
    else if(action==='abandon')Echoes.fail(s);
    if(action==='claim'||action==='abandon'||action==='return'){close();if(s.map.id!=='frosthaven'&&!await Game.enterMap('frosthaven','default',{recoverable:true,revive:p.dead}))throw Error('Frosthaven could not load. Use Echoes to retry returning.');}
  }
  function echoes(){
    const s=Game.state,r=Echoes.run(s),owner=!r||r.owner===(s.player.heroId||s.player.name);
    const d=panel('Sunderstone Echoes',!Echoes.unlocked(s)?'Complete the saga to unlock the memories within Frosthaven’s waystone.':r&&!['claimed','failed'].includes(r.phase)?`${r.cleared}/3 memories restored · ${Echoes.slots[r.slot]} · ${250*r.cleared*r.cleared} bonus gold. Unclaimed expedition treasure is lost on defeat.`:'Three remembered battles. Choose a curse before each, then claim your treasure or press deeper. Ordinary drops are yours to keep.');
    if(!Echoes.unlocked(s)){button(d,'Close',close,true);return;}
    const book=s.flags.echoBook;
    if(book)d.append(node('p','Best run  '+book.best+' / 3   ·   Full clears  '+book.clears+'   ·   Bosses defeated  '+Object.keys(book.bosses).length+' / 5','echo-book'));
    if(s.flags.echoAwards?.[s.player.heroId||s.player.name]?.items)button(d,'Collect your stored Echo reward',()=>echoAction('collect'));
    if(!r||['claimed','failed'].includes(r.phase)){
      if(r?.phase==='failed')d.append(node('p','The expedition ended. Its unclaimed bonus was lost.'));
      if(s.map.id==='frosthaven'){
        const route=node('select'),mode=node('label','Expedition route');
        route.setAttribute('aria-label','Expedition route');
        route.append(new Option('Classic  ·  The original three','classic'),new Option('Crossroads  ·  Choose your opponent','crossroads'));
        route.value=r?.route||'classic';
        const rule=node('p',null,'echo-rule');
        const describe=()=>{rule.textContent=route.value==='classic'?'Face Korvath, the Mire Mother and Malthoron in order.':
          'Choose between two different bosses and their curses at each fork. No repeats. Finish all three for an extra jewel.';};
        route.onchange=describe;describe();mode.append(route);d.append(mode,rule);
        const label=node('label','Seek equipment'),select=node('select');select.setAttribute('aria-label','Desired equipment category');
        for(const [id,name]of Object.entries(Echoes.slots)){const o=node('option',name);o.value=id;select.append(o);}label.append(select);d.append(label);
        const b=button(d,'Begin an expedition',()=>echoAction('start',{slot:select.value,route:route.value}));if(coop()&&s.player._coopId!==Coop.hostId)b.disabled=true;
      }else button(d,'Return to Frosthaven',()=>echoAction('return'));
    }else{
      if(r.curses.length)d.append(node('p','Active curses  ·  '+r.curses.map(id=>Echoes.curses.find(c=>c.id===id).name).join(' · ')));
      if(r.phase==='reward'){
        const spoils=node('ul',null,'echo-spoils');
        for(const saved of r.rewards){
          const item=Game.reviveItem(saved);
          const row=node('li',item.name||item.baseName);row.style.color=Items.RARITY_COLOR[item.rarity]||'#f0d6a0';spoils.append(row);
        }
        d.append(spoils,node('p',coop()?'Your private reward is held at the waystone if your pack is full.':'The bonus drops at your feet in Frosthaven. Collect any loose loot here before leaving.','echo-rule'));
      }
      if(r.phase==='combat'){
        if(s.map.id!==r.zone)button(d,'Resume the encounter',()=>echoAction('resume'));
        d.append(node('p','After leaving the game, an unfinished battle resumes from its entrance. Completed memories and your pending reward are preserved.'));
      }
      if(owner&&['choice','reward'].includes(r.phase)){
        if(r.phase==='reward')button(d,`Claim ${r.rewards.length} item${r.rewards.length===1?'':'s'} and return`,()=>echoAction('claim'));
        if(r.cleared<3){
          const options=Echoes.choices(r),fork=r.route==='crossroads';
          d.append(node('h3',fork?'Choose a fight and its curse':DATA.ENEMIES[options[0].boss].name+'  ·  Choose a curse'));
          for(const c of options){
            const b=button(d,null,()=>echoAction('choose',{curse:c.id}));
            if(fork)b.append(node('strong',DATA.ENEMIES[c.boss].name,'echo-foe'));
            b.append(node('span',c.name+' — '+c.text));
          }
        }
      }else if(!owner)d.append(node('p','The expedition leader chooses curses and when the party claims its reward.'));
      if(owner)button(d,'Forfeit the expedition bonus and return',()=>echoAction('abandon'),true);
    }
    button(d,'Close',close,true);
  }
  function tick(){
    const s=Game.state;if(!s||s.player.dead)return;
    let b=document.getElementById('echoOpen');if(s.map.zone.echo){if(!b){b=node('button','Echoes · reward & return','echo-open');b.id='echoOpen';b.onclick=echoes;document.getElementById('game').append(b);}}else b?.remove();
    if(dialog||UI.cinematicActive()||UI.anyOpen()||UI.escOpen())return;
    const r=Echoes.run(s),sig=r?.id+':'+r?.cleared+':'+r?.phase;
    if(refreshEcho&&(refreshEcho.action==='start'?r&&r.id!==refreshEcho.previous:!s.flags.echoAwards?.[s.player.heroId||s.player.name])){refreshEcho=false;echoes();return;}
    if(s.map.zone.echo&&r?.phase==='reward'&&notice!==sig){notice=sig;echoes();return;}
    if(!s.map.zone.atlas&&s.map.id==='weeping_marsh'&&s.quests.q10&&typeof Cinematics!=='undefined'&&Cinematics.eligible('quieting',s))Cinematics.request('quieting');
  }
  return {event,echoes,echoAction,tick,close,panel,node,button,get active(){return !!dialog;}};
})();
