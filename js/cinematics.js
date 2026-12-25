/* The prologue, act introductions and quest interludes are self-contained illustrations.
   Replays never construct a world, activate an encounter or change a save. */
'use strict';
const Cinematics = (() => {
  let session=null, library=null, generation=0;
  const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
  const solo=()=>!globalThis.COOP_WORKER&&!(typeof Coop!=='undefined'&&Coop.active);
  const reduced=()=>!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // The save stores difficulty in the key, not inside a campaign snapshot.
  function savedCampaigns(s){
    return [s,...Object.entries(s.campaignsByDifficulty||{}).map(([key,c])=>({...c,difficulty:Number(key)}))];
  }
  function initialize(s, loading=false) {
    const flags=s.characterFlags||={},old=flags.cinematics;
    if(old?.v===2){
      old.seen||={};old.unlocked||={};
      if(loading){
        const campaigns=savedCampaigns(s);
        const later=campaigns.some(c=>DATA.introProgress(c,old.seen)>1);
        if(later||old.seen.theft||campaigns.some(c=>DATA.embershardHunt(c).theft))old.seen.theft=old.unlocked.theft=true;
        if(later||old.seen.theft||campaigns.some(DATA.oathswornReached))old.seen.oathsworn=old.unlocked.oathsworn=true;
      }
      return old;
    }
    const book=flags.cinematics={v:2,seen:{},unlocked:{}};
    if(!loading&&!old)return book;
    const seen={...old?.unlocked,...old?.seen};
    for(const [key,value] of Object.entries(flags)){
      if(value&&key.startsWith('sawCine_'))seen[key.slice(8)]=true;
    }
    if(flags.scene_quieting)seen.quieting=true;
    if(flags.scene_warden)seen.ending_give=true;
    const campaigns=savedCampaigns(s);
    const reached=Math.max(...campaigns.map(c=>DATA.introProgress(c,seen)));
    const theft=seen.theft||seen.korvath||reached>1||campaigns.some(c=>DATA.embershardHunt(c).theft);
    const guards=seen.oathsworn||theft||campaigns.some(DATA.oathswornReached);
    for(const d of CinematicScenes.all){
      if(d.id==='theft'?theft:d.id==='oathsworn'?guards:d.act<=reached)
        book.unlocked[d.id]=book.seen[d.id]=true;
    }
    return book;
  }
  function eligible(id,s=Game.state){return solo()&&!!s&&!s.player.dead&&!s.map?.zone.echo&&!s.map?.zone.atlas&&!!CinematicScenes.get(id)&&!initialize(s).seen[id];}
  function node(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;}
  function button(text,fn){const b=node('button','cine-button',text);b.type='button';b.onclick=fn;return b;}
  function key(e){
    const root=session?.root||library;if(!root)return;
    if(e.type==='keyup'){e.stopImmediatePropagation();return;}
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();session?finish('skipped'):closeLibrary();return;}
    if(e.key==='Tab'){
      const controls=[...root.querySelectorAll('button:not(:disabled),summary')];
      if(controls.length){const i=controls.indexOf(document.activeElement),next=i<0?(e.shiftKey?controls.length-1:0):(i+(e.shiftKey?-1:1)+controls.length)%controls.length;e.preventDefault();controls[next].focus();}
    }
    if(!['Tab','Shift','Control','Alt','Meta'].includes(e.key))e.stopImmediatePropagation();
  }
  function bindKeys(){document.addEventListener('keydown',key,true);document.addEventListener('keyup',key,true);}
  function unbindKeys(){if(!session&&!library){document.removeEventListener('keydown',key,true);document.removeEventListener('keyup',key,true);}}
  function unlock(s,id,seen){const b=initialize(s);b.unlocked[id]=true;if(seen)b.seen[id]=true;}
  function request(id,context={}) {
    if(!solo())return Promise.resolve('skipped');
    return start(id,context);
  }
  function playPartyScene(id,event){
    if(globalThis.COOP_WORKER||typeof Coop==='undefined'||!Coop.active||!event?.id||
      (!CinematicScenes.get(id)||CinematicScenes.get(id).zone!==Game.state?.map?.id)||Game.options.cinematics===false||
      (event.worldId&&event.worldId!==Game.state?.map?.id))return Promise.resolve('skipped');
    return start(id,{replay:true,partyId:event.id,anchor:event.anchor});
  }
  function endPartyScene(id){if(session?.context.partyId===id&&id)finish('cancelled');}
  function start(id,context) {
    const d=CinematicScenes.get(id),origin=Game.state;
    if(!d||!origin)return Promise.resolve('skipped');
    const replay=context.replay===true;
    if(session)return Promise.resolve('cancelled');
    if(!replay&&!eligible(id,origin))return Promise.resolve('skipped');
    if(!replay){unlock(origin,id,false);if(Game.options.cinematics===false){unlock(origin,id,true);Game.saveGame();return Promise.resolve('skipped');}Game.saveGame();}
    const token=++generation;
    let resolve;const promise=new Promise(r=>resolve=r);
    session={token,d,origin,originMap:origin.map,context,replay,resolve,time:0,ready:false,fallback:false,soundIndex:0,
      illustrations:new Map(),captions:d.captions,
      currentCaption:null,returnFocus:document.activeElement,root:null,reduced:context.reducedMotion??reduced()};
    Game.cancelMenuInput();UI.closeAll();UI.closeEsc();UI.hideTooltip?.();
    Sfx.stopVoice?.();
    const root=node('section','cine-scene');root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-labelledby','cineTitle');
    const chapter=d.chapter;
    const heading=node('header','cine-heading');heading.append(node('span','cine-act',chapter),node('h2','',d.title));heading.lastChild.id='cineTitle';
    const caption=node('div','cine-caption');caption.setAttribute('role','status');caption.setAttribute('aria-live','polite');caption.setAttribute('aria-atomic','true');
    const speaker=node('span','cine-speaker'),line=node('p','cine-line','Preparing scene…');caption.append(speaker,line);
    const skip=button('Skip scene',()=>finish('skipped'));skip.classList.add('cine-skip');skip.setAttribute('aria-keyshortcuts','Escape');
    root.classList.add('cine-illustrated','cine-loading');
    root.append(heading,caption,skip);document.getElementById('game').append(root);root.style.setProperty('--cine-color',d.color);
    Object.assign(session,{root,heading,caption,speaker,line,skip});document.body.classList.add('cine-playing');if(library)library.hidden=true;bindKeys();skip.focus();
    prepareIllustrations(session).catch(err=>fallback(err,token));return promise;
  }
  async function prepareIllustrations(s){
    const speech=Sfx.primeVoices?.(s.captions);
    if(s.context.missingAsset)throw Error('Review: missing scene asset');
    // Only load this short sequence. Repeated framings share a decoded image.
    if(typeof Image!=='undefined'){
      const frames=[];
      for(const {art} of s.d.shots){
        if(s.illustrations.has(art))continue;
        const image=new Image();
        s.illustrations.set(art,image);
        image.src=CinematicScenes.artPath(art);
        frames.push(image.decode().catch(()=>{throw Error('Missing illustrated shot: '+art);}));
      }
      let artLimit,voiceLimit;
      try{
        // Audio may finish priming during playback. A missing painting needs
        // the full transcript, with room left on the co-op viewing clock.
        await Promise.all([
          Promise.race([Promise.all(frames),new Promise((_,reject)=>{artLimit=setTimeout(()=>reject(Error('Illustrations took too long to load')),6000);})]),
          Promise.race([speech,new Promise(resolve=>{voiceLimit=setTimeout(resolve,1800);})])
        ]);
      }finally{clearTimeout(artLimit);clearTimeout(voiceLimit);}
    }
    if(session!==s)return;
    const zone=DATA.ZONES[s.d.zone];
    s.stage={id:'main'};s.ready=true;
    s.releaseMusic=Sfx.cinematicMix?.(s.d.music||zone.musicTrack||zone.music);
    updatePresentation(s);updateCaption(s);
  }
  function releaseIllustrations(s){
    if(!s.illustrations)return;
    for(const image of s.illustrations.values())if(!image.complete)image.removeAttribute('src');
    s.illustrations.clear();
  }
  function drawIllustration(ctx,W,H){
    const s=session;
    if(!s?.illustrations)return false;
    // The opaque loading screen stays up until the first picture is drawn.
    if(!s.ready||s.fallback)return true;
    const stamp=s.reduced?s.shot:s.time;
    if(s.paintStamp!==stamp||s.paintWidth!==W||s.paintHeight!==H){
      CinematicIllustrations.draw(ctx,s.d,s.illustrations,s.time,W,H,s.reduced);
      if(s.paintStamp===undefined)s.root.classList.remove('cine-loading');
      s.paintStamp=stamp;s.paintWidth=W;s.paintHeight=H;
    }
    return true;
  }
  function updatePresentation(s){
    const i=CinematicIllustrations.shotIndex(s.d,s.time),shot=s.d.shots[i];
    if(s.shot!==shot)s.heading.lastChild.textContent=shot.location||s.d.title;
    s.shot=shot;
    const end=s.d.shots[i+1]?.at??s.d.duration;
    const fade=shot.location?Math.min(smooth((s.time-shot.at)/.24),smooth((end-s.time)/.45)):
      1-smooth((s.time-Math.min(4,end)+.75)/.75);
    s.heading.style.opacity=String(fade);
  }
  function captionAt(s){return s.captions.find(c=>c.at<=s.time&&s.time<c.to);}
  function updateCaption(s){
    const c=captionAt(s);
    if(s.currentCaption!==c){
      s.currentCaption=c;
      s.speaker.textContent=c?.label||c?.speaker||'';
      s.line.textContent=c?.text||'';
      s.caption.hidden=!c;
    }
  }
  function appendTranscript(parent,scene,cls){
    for(const line of scene.transcript||scene.captions)parent.append(node('p',cls,(line.speaker?line.speaker+': ':'')+line.text));
  }
  function fallback(error,token=session?.token){
    const s=session;if(!s||s.token!==token)return;
    releaseIllustrations(s);s.heading.lastChild.textContent=s.d.title;s.heading.style.opacity='1';
    s.ready=true;s.fallback=true;s.caption.hidden=false;
    s.releaseMusic?.();s.releaseMusic=null;s.releaseAudio?.();s.releaseAudio=null;
    s.root.classList.add('cine-fallback');s.speaker.textContent='';s.line.textContent='';s.caption.removeAttribute('role');
    s.caption.replaceChildren(node('p','cine-fallback-note','Scene artwork is unavailable. The story continues below.'));
    appendTranscript(s.caption,s.d,'cine-line');
    s.skip.textContent='Continue';s.error=String(error?.message||error);
  }
  function finish(result='completed'){
    const s=session;if(!s)return;
    Sfx.stopVoice?.('cinema');
    s.disposed=true;session=null;generation++;releaseIllustrations(s);
    s.root.remove();s.releaseMusic?.();s.releaseAudio?.();Game.cancelMenuInput();Game.resetCinematicCamera?.();document.body.classList.remove('cine-playing');
    if(!s.replay&&Game.state===s.origin){if(result!=='cancelled'){unlock(s.origin,s.d.id,true);}Game.saveGame();}
    if(library){library.hidden=false;library.querySelector('[data-scene="'+s.d.id+'"]')?.focus();}
    else if(s.returnFocus?.isConnected&&!s.returnFocus.closest?.('.hidden,[hidden],[inert]'))s.returnFocus.focus();
    else document.getElementById('view')?.focus();
    unbindKeys();s.resolve(result);
  }
  function cancel(reason='cancelled'){if(session)finish('cancelled');if(library)closeLibrary(false);}
  function tick(dt){
    const s=session;if(!s)return;
    if(Game.state!==s.origin||Game.state.map!==s.originMap||Game.state.player.dead){cancel('world changed');return;}
    if(!s.ready||s.paused||document.hidden||(typeof MobileShell!=='undefined'&&MobileShell.blocked)){Sfx.stopVoice?.('cinema');s.releaseAudio?.();s.releaseAudio=null;return;}
    if(!Number.isFinite(dt))return;
    s.time=Math.min(s.d.duration,s.time+Math.max(0,dt));
    if(!s.fallback){
      updatePresentation(s);updateCaption(s);Sfx.cinematicEnvelope?.(s.d.visual,s.time,s.d.id);
      while(s.soundIndex<s.d.sounds.length&&s.d.sounds[s.soundIndex].at<=s.time){
        const cue=s.d.sounds[s.soundIndex++];
        if(Sfx.cinematicCue){s.releaseAudio??=Sfx.cinematicAudioScope?.();Sfx.cinematicCue(cue.id);}
        else Sfx.play(cue.id);
      }
    }
    const line=s.fallback?captionAt(s):s.currentCaption;
    Sfx.syncVoice?.(line,line?s.time-line.at:0);
    if(s.time>=s.d.duration)finish('completed');
  }
  function seek(time){
    const s=session;
    if(!s?.ready||!s.replay||s.fallback||!Number.isFinite(time))return false;
    Sfx.stopVoice?.('cinema');s.releaseAudio?.();s.releaseAudio=null;
    s.time=Math.max(0,Math.min(s.d.duration-.001,time));
    s.soundIndex=s.d.sounds.filter(c=>c.at<=s.time).length;
    updatePresentation(s);updateCaption(s);return true;
  }
  function closeLibrary(returnToPause=true){if(!library)return;library.remove();library=null;unbindKeys();Game.cancelMenuInput();if(returnToPause&&Game.state)UI.openEsc();}
  function openLibrary(){
    if(!solo()||!Game.state||session)return;
    UI.closeAll();UI.closeEsc();Game.cancelMenuInput();if(library)library.remove();
    const root=library=node('section','cine-library');root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-labelledby','cineLibraryTitle');
    const box=node('div','cine-library-box'),title=node('h2','','Cinematics');title.id='cineLibraryTitle';box.append(title,node('p','cine-library-intro','Replay the scenes you’ve reached. Your journey stays where you left it.'));
    const book=initialize(Game.state),list=node('div','cine-library-list');
    for(const d of CinematicScenes.all){
      const row=node('article','cine-library-row');
      if(!book.unlocked[d.id]){row.append(node('p','cine-locked',d.chapter+' · Undiscovered'));}
      else {
        row.append(node('h3','',d.title),node('p','cine-duration',d.chapter+' · '+d.duration+' seconds'));
        const play=button('Replay',()=>request(d.id,{replay:true}));play.dataset.scene=d.id;play.setAttribute('aria-label','Replay '+d.title);row.append(play);
        const transcript=node('details','cine-transcript');transcript.append(node('summary','','Read transcript'));
        appendTranscript(transcript,d,'');row.append(transcript);
      }
      list.append(row);
    }
    box.append(list,button('Back',()=>closeLibrary()));root.append(box);document.getElementById('game').append(root);bindKeys();box.querySelector('button')?.focus();
  }
  function setPaused(value){if(!session)return;session.paused=!!value;if(value){Sfx.stopVoice?.('cinema');session.releaseAudio?.();session.releaseAudio=null;}}
  return {request,tick,cancel,playPartyScene,endPartyScene,initialize,eligible,openLibrary,closeLibrary,drawIllustration,seek,fallback,setPaused,
    get active(){return !!session||!!library;},get playing(){return !!session;},
    get state(){return session?{id:session.d.id,time:session.time,duration:session.d.duration,ready:session.ready,replay:session.replay,fallback:session.fallback,error:session.error,shot:session.shot?.id,stage:session.stage?.id,presentation:session.d.presentation,revision:session.d.revision}:null;}};
})();
