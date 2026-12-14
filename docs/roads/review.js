'use strict';
(()=>{
  const $=id=>document.getElementById(id);
  const memory=(key,title)=>['../../assets/cinematics/visions/'+key+'.png',title];
  const shot=(key,title)=>[key+'.jpg',title];
  const scene=(id,index)=>{
    const c=CinematicScenes.get(id).captions[index];
    return [c.speaker,c.text];
  };
  const tale=DATA.RESIDENT_TALES.resident_khalcamp_4;
  const chapters=[
    {
      tab:'The ledger',tag:'Act I   ·   Frosthaven',title:'The last cart',
      body:'Six wagons went out for the wounded. One came back. Ask Iven about the driver in the red coat, then look for her name when Seraneth opens the wagon book.',
      pictures:[memory('lastcart','The Oathsworn Rise'),shot('ledger','The Missing Passengers'),memory('north','The northern road')],
      tracks:[
        ['Iven','opening_iven',DATA.NPCS.opening_iven.talk[0].a],
        ['Seraneth',...scene('ledger',1)]
      ]
    },
    {
      tab:'Greywater',tag:'Act II   ·   Five passengers',title:'Greywater Landing',
      body:'Oris keeps a list of the missing at the ferry bell. Hold your ground at a landing until the boat arrives. Back at the docks, listen for what changes after you bring a passenger home.',
      pictures:[shot('greywater','The ferry quays'),shot('marsh','A bell in the marsh'),shot('passengers','Five passengers home'),shot('landing','The ferry quays from above'),memory('greywater','The Quieting')],
      tracks:[['Oris','oris',DATA.NPCS.oris.talk[1].a],['Nell',...DATA.REGIONS[2].sites.weeping_marsh.lines[0]]]
    },
    {
      tab:'Khal-Zahir',tag:'Act III   ·   Six crossings',title:'The sun roads',
      body:'Follow the mosaic from the orrery to the buried city. Align the dials to open a shortcut. Ask Zara what she can read in a bill of sale before and after you connect the market.',
      pictures:[shot('survey','The survey camp'),shot('sun-court','The full excavation'),shot('caravan','The caravan court'),shot('mechanism','The first three dials'),memory('khal','What the Quakes Uncovered')],
      tracks:[['Zara · Before','Zara',tale.before[1]],['Zara · After','Zara',tale.after[1]]]
    },
    {
      tab:'Cathedral',tag:'Act IV   ·   Four lives',title:'A name of their own',
      body:'The Cathedral holds streets, homes and voices borrowed from the dead. Find the two halves of a memory. When the speaker remembers who they are, choose a vow for the rest of the act.',
      pictures:[shot('mirror','The singing school'),shot('vow','Shelter or Defiance'),memory('cathedral','The Suspended Fortress')],
      tracks:[['Nessa',...DATA.REGIONS[4].sites.cathedral1.lines[0]],['Edran Vael',...scene('cathedral',0)]]
    },
    {
      tab:'Endgame',tag:'Beyond the ending   ·   Fifteen charts',title:'The Lost Atlas',
      body:'At the Frosthaven waystone, choose a solo expedition. Mark three tables and map 35% of the area. Deliver your notes or risk the reward on another road. In Crossroads Echoes, face a choice of bosses and curses alone or with friends.',
      pictures:[shot('atlas','A choice of routes'),shot('echoes','Crossroads Echoes')],
      tracks:[['Bryn',...DATA.ATLAS_GUIDE],['Field note','narrator',DATA.ATLAS_ENTRIES.weeping_marsh[1]]]
    },
    {
      tab:'Strongbox',tag:'In camp   ·   Four boxes',title:'Room for the road',
      body:'Cache rewards spill onto the ground even with a full pack. Collect what you want and store it across 240 cells in town. Shift-click an item to transfer it, or use More actions on a phone. Each area has at most one optional shrine event.',
      pictures:[shot('stash','The fourth storage page'),shot('greywater','The strongbox on the market pier')],
      tracks:[['Vanguard','hero_vanguard',DATA.NPCS.hewn.talk[0].q],['Hewn','hewn',DATA.NPCS.hewn.talk[0].a]]
    }
  ];
  const audio=$('audio'),nav=document.querySelector('nav'),number=n=>String(n).padStart(2,'0');
  let current,selected,picture,length;
  const elapsed=t=>'0:'+number(Math.floor(t));
  function refresh(){
    $('play').classList.toggle('active',!audio.paused);
    $('play').setAttribute('aria-label',(audio.paused?'Play ':'Pause ')+$('speaker').textContent);
    $('duration').textContent=elapsed(audio.currentTime)+' / '+elapsed(Math.ceil(length));
    $('progress').style.width=Math.min(100,100*audio.currentTime/length)+'%';
  }
  for(const event of ['play','pause','timeupdate','ended'])audio.addEventListener(event,refresh);
  function toggle(){
    if(!audio.paused)return audio.pause();
    if(audio.ended)audio.currentTime=0;
    audio.play().catch(e=>{if(e.name!=='AbortError')$('duration').textContent='Unable to play';});
  }
  function track(i,play=false){
    if(i===selected){if(play)toggle();return;}
    audio.pause();
    selected=i;
    const [label,speaker,text]=current.tracks[i],take=VoiceCatalog[speaker+'\n'+text];
    length=take[1];
    audio.src='../../assets/voices/'+take[0]+'.mp3';
    $('speaker').textContent=label;
    $('quote').textContent='“'+text+'”';
    [...$('tracks').children].forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
    refresh();
    if(play)toggle();
  }
  function show(i){
    const pictures=current.pictures;
    picture=(i+pictures.length)%pictures.length;
    const [src,title]=pictures[picture];
    $('full').href=src;$('art').src=src;$('art').alt=title;
    $('count').textContent=number(picture+1)+' / '+number(pictures.length);
    $('caption').textContent=title;
  }
  function chapter(i){
    current=chapters[i];selected=-1;
    [...nav.children].forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
    document.querySelector('h1').textContent=current.title;
    $('eyebrow').textContent=current.tag;
    $('story').textContent=current.body;
    $('tracks').replaceChildren();
    current.tracks.forEach(([label],index)=>{
      const b=document.createElement('button'),n=document.createElement('span');
      n.className='num';n.textContent=number(index+1);
      b.append(n,label);b.onclick=()=>track(index,true);
      $('tracks').append(b);
    });
    show(0);track(0);
  }
  chapters.forEach(({tab},i)=>{
    const b=document.createElement('button');b.textContent=tab;
    b.onclick=()=>chapter(i);
    nav.append(b);
  });
  $('game').hidden=!/^https?:$/.test(location.protocol);
  const screen=$('screen'),reel=$('reel');
  if(screen.showModal)$('watch').onclick=e=>{
    if(e.shiftKey||e.altKey||e.ctrlKey||e.metaKey)return;
    e.preventDefault();
    audio.pause();
    if(!reel.src)reel.src=$('watch').href;
    screen.showModal();
    reel.play().catch(()=>{}); // Native controls remain available.
  };
  $('close').onclick=()=>screen.close();
  screen.onclose=()=>reel.pause();
  screen.onclick=e=>{if(e.target===screen)screen.close();};
  $('prev').onclick=()=>show(picture-1);
  $('next').onclick=()=>show(picture+1);
  $('play').onclick=toggle;
  document.addEventListener('keydown',e=>{
    if(screen.open||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();show(picture+(e.key==='ArrowRight'?1:-1));
    }else if(e.key==='Escape')audio.pause();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)audio.pause();});
  chapter(0);
})();
