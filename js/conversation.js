/* Presentation only. The speaker's art, not the shared job or the voice
   reading a note aloud, identifies the person across from the player. */
'use strict';
const Conversation = (() => {
  const byArt = new Map(), bySpeaker = new Map();
  const cell = (sheet, index, columns = 4) => ({sheet,index,columns});
  for (const [town,residents] of Object.entries(DATA.TOWN_RESIDENTS)) {
    residents.forEach(({art,id},i) => {
      const portrait = cell(town,i);
      byArt.set(art,portrait);
      const voice = DATA.RESIDENT_DIALOGUE[art]?.speaker || DATA.RESIDENT_TALES[art]?.speaker;
      if (voice && voice !== 'narrator') bySpeaker.set(voice,portrait);
      if (!/^(villager|sutler)_/.test(id)) bySpeaker.set(id,portrait);
    });
  }
  ['Mara','Iven'].forEach((name,i) => {
    const portrait = cell('frosthaven',10+i);
    byArt.set('opening_'+name.toLowerCase(),portrait);
    bySpeaker.set(name,portrait);
  });
  ['Nell','Dain','Ada','Pell','Rue','halla','anwen','Ilyan','Nessa','Jory','Fen','Elian'].forEach((name,i) => {
    const portrait = cell('roads',i);
    if (i<5) byArt.set('passenger_'+name.toLowerCase(),portrait);
    bySpeaker.set(name,portrait);
  });
  ['hero_vanguard','hero_emberwitch','hero_gravebinder','hero_wildkeeper','hero_veilranger','frost_watch_captain']
    .forEach((key,i) => bySpeaker.set(key,cell('heroes',i,3)));
  ['surv_woman','surv_watch','surv_elder','Talla','Bastion sentry','Keeper of Karrhal']
    .forEach((key,i) => bySpeaker.set(key,cell('remnants',i,3)));
  bySpeaker.set('korvath',cell('adversaries',0));
  DATA.OATHSWORN.forEach((key,i)=>bySpeaker.set(key,cell('oathsworn',i,3)));
  // The remaining adversaries still start on the second row of the original sheet.
  ['choirmaster','hoarfang','brood_mother','chained_sovereign',
    'mire_mother','azram','empty_archangel','malthoron','kiln_tyrant','tithe_keeper','mask_weaver','vethriss']
    .forEach((key,i) => bySpeaker.set(key,cell('adversaries',i+4)));
  for (const [name,key] of Object.entries({Bryn:'bryn',Seraneth:'sera','The Rimebound Captain':'frost_watch_captain',
    'Seraneth, Wounded':'sera',Oris:'oris','Edran Vael':'edran','The Last Watchman':'vael',
    Korvath:'korvath',Brokkar:'barb_axe',Vandil:'barb_pole',Sigrun:'barb_sword',
    'First Oathsworn':'barb_axe','Mire Mother':'mire_mother',Azram:'azram',
    'The Empty Archangel':'empty_archangel',Malthoron:'malthoron',Vethriss:'vethriss',
    Halla:'halla',Anwen:'anwen',Halvar:'freed',surv_miner:'freed'})) bySpeaker.set(name,bySpeaker.get(key));

  function portraitOf(person) {
    if (typeof person === 'string') return bySpeaker.get(person) || byArt.get(person);
    if (person.reedCutter) return bySpeaker.get('anwen');
    const art = person.spriteOpts?.npcArt;
    if (byArt.has(art)) return byArt.get(art);
    const local = DATA.TOWN_RESIDENTS[Game.state?.map?.id]?.find(r=>r.id===person.id && r.name===person.name);
    return byArt.get(local?.art) || bySpeaker.get(person.id);
  }

  // Retain only the two dialogue paintings. A fresh conversation with a
  // local resident can reuse the already decoded settlement sheet.
  const paintings=new Map();
  function face(person,cls='') {
    const data = portraitOf(person);
    if (!data) return null;
    const {sheet,index,columns} = data;
    const rows = sheet==='oathsworn' ? 1 : sheet==='adversaries' ? 4 : ['town','frosthaven','roads'].includes(sheet) ? 3 : 2;
    const el = document.createElement('span');
    el.className = 'portrait '+cls;
    el.setAttribute('aria-hidden','true');
    el.dataset.sheet = sheet;
    el.dataset.cell = String(index);
    const crop=document.createElement('span');
    let image=paintings.get(cls);
    if (image?.dataset.sheet!==sheet) {
      image=new Image();
      image.alt='';
      image.dataset.sheet=sheet;
      if (cls==='dlg-portrait' || cls==='dlg-hero') paintings.set(cls,image);
      else image.loading='lazy';
      image.src='assets/ui/portraits/'+sheet+'.webp';
    }
    image.style.width=columns*100+'%';
    image.style.height=rows*100+'%';
    image.style.left=-(index%columns)*100+'%';
    image.style.top=-Math.floor(index/columns)*100+'%';
    crop.append(image);
    el.append(crop);
    return el;
  }

  function caption(el,speaker,line) {
    el.querySelector('.portrait')?.remove();
    const portrait = speaker && face(speaker,'caption-portrait');
    // The wounded traveller, serpent and veiled lord reveal themselves in turn.
    if (speaker==='vethriss' && line===DATA.ENEMIES.vethriss.aggroLines[1]) portrait.classList.add('serpent');
    if (portrait) el.prepend(portrait);
  }

  // Measure only on layout changes. Camera math uses the actual visible part
  // of the canvas, including after rotation, text scaling or a safe-area change.
  let current = null, observer;
  function measure() {
    if (!current) return;
    const panel = current.root.getBoundingClientRect(), view = document.getElementById('view').getBoundingClientRect();
    if (!panel.width || !panel.height || !view.width || !view.height) return;
    const below = panel.left-view.left < view.width*.18;
    current.width = below ? 1 : Math.min(1,(panel.left-view.left)/view.width);
    current.height = below ? Math.min(1,(panel.top-view.top)/view.height) : 1;
    updateScrollCue();
  }
  function updateScrollCue() {
    const body=current?.body;
    if (!body) return;
    body.classList.toggle('more-below',body.scrollHeight-body.clientHeight-body.scrollTop>5);
  }
  function begin(root,npc) {
    if (current && (current.root!==root || current.npc!==npc)) end(current.root);
    root.classList.add('conversation');
    document.body.classList.add('in-conversation');
    if (current?.npc===npc) return;
    current = {root,npc,width:.55,height:1};
    // Only load the active resident. The world sprite stays in use until
    // the original painting is ready. Passengers already use native art.
    const art=npc.spriteOpts?.npcArt;
    if (byArt.has(art) && art.startsWith('resident_')) {
      current.speakerArt=new Image();
      current.speakerArt.src='assets/ui/speakers/'+art+'.webp';
    }
    observer ||= new ResizeObserver(measure);
    observer.observe(root);
    observer.observe(document.getElementById('view'));
    measure();
  }
  function end(root) {
    if (current?.root!==root) return;
    observer.disconnect();
    for (const image of paintings.values()) image.remove();
    current = null;
    document.body.classList.remove('in-conversation');
    root.classList.remove('conversation');
    root.removeAttribute('aria-modal');
  }
  function identify(panel,npc,name) {
    begin(panel,npc);
    if (current.body) {
      // Keep the speaker visible while the text, controls and voice change.
      current.name.replaceWith(name);
      current.name=name;
      current.body.replaceChildren();
      current.body.scrollTop=0;
      requestAnimationFrame(updateScrollCue);
      return current.body;
    }
    current.name=name;
    panel.setAttribute('role','dialog');
    panel.setAttribute('aria-modal','true');
    panel.setAttribute('aria-label','Conversation with '+npc.name);
    const head=document.createElement('div'),place=document.createElement('span');
    head.className='dlg-person';
    place.className='dlg-place';
    const region=Game.state.map?.zone?.name || DATA.ZONES[Game.state.map?.id]?.name || '';
    const live=typeof Coop!=='undefined' && Coop.active;
    place.textContent=(live?'Party live  ·  ':'')+region;
    const portrait=face(npc,'dlg-portrait');
    if (portrait) head.append(portrait);
    head.append(place,name);
    panel.append(head);
    const body=document.createElement('div'),more=document.createElement('span');
    body.className='dlg-body';
    more.className='dlg-more';
    more.textContent='Scroll for more';
    more.setAttribute('aria-hidden','true');
    panel.append(body,more);
    current.body=body;
    observer.observe(body);
    body.addEventListener('scroll',updateScrollCue,{passive:true});
    return body;
  }
  function keydown(e) {
    if (!current || current.root.tagName==='DIALOG' || e.ctrlKey || e.altKey || e.metaKey) return false;
    const panel=current.root, k=e.key;
    if (k==='Tab') {
      const nodes=[...document.querySelectorAll('#workspaceClose,#panelCenter button:enabled')].filter(b=>b.getClientRects().length);
      const i=nodes.indexOf(document.activeElement);
      if (i===-1 || i===(e.shiftKey?0:nodes.length-1)) {
        e.preventDefault();
        nodes[e.shiftKey?nodes.length-1:0]?.focus();
      }
      return true;
    }
    if (k==='Escape') return false;
    const choices=[...panel.querySelectorAll('.dlgopt')];
    if (/^[1-9]$/.test(k)) {
      e.preventDefault();
      if (!e.repeat) choices[Number(k)-1]?.click();
    } else if (['ArrowUp','ArrowDown','Home','End'].includes(k) && choices.length) {
      e.preventDefault();
      const i=choices.indexOf(document.activeElement);
      const next=k==='Home'?0:k==='End'?choices.length-1:k==='ArrowUp'?(i<1?choices.length-1:i-1):(i+1)%choices.length;
      choices[next].focus({preventScroll:true});
      choices[next].scrollIntoView({block:'nearest'});
    } else if (k.toLowerCase()==='r') {
      e.preventDefault();
      if (!e.repeat) panel.querySelector('.voice-replay')?.click();
    }
    // Space and Enter retain native button behavior. No movement, belt,
    // spells or panel shortcuts can leak out of a conversation.
    return true;
  }
  return {get current(){return current;},face,caption,identify,begin,end,keydown};
})();
