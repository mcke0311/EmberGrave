/* =========================================================================
   EMBERGRAVE — audio.js
   Recorded music, UI, skills and world effects. Web Audio for mixing and ambience.
   Sfx.init() must be called from a user gesture (title-screen click).
   ========================================================================= */
"use strict";

const Sfx = (() => {
  let ac = null, master = null, sfxBus = null, effectsMix = null, musBus = null;
  let noiseBuf = null;
  let musicTimer = null, curTheme = null, musicNodes = [];
  let titleTrack = null, fadeTimer = null;
  const recorded = new Map();
  const TRACKS = Object.freeze({
    title: "Black Rune Oath.mp3",
    frosthaven: "Snowy Mountain Vigil.mp3",
    fallenNorth: "White Breath, Iron Sky.mp3",
    marshTown: "Dusk in the Empty Town.mp3",
    marsh: "Ash Dune Cathedral.mp3",
    desertTown: "Dusk in the Demonic Jungle.mp3",
    desert: "Sombras del Infierno.mp3",
    infernalTown: "Infernal Town at Dusk.mp3",
    cathedral: "Infernal Silence.mp3",
    breach: "Tour de Pierre Vieille.mp3",
    cinders: "Ancient Tower.mp3",
    cavernsOfShadow: "Caverns of Shadow.mp3",
    cavernsHeart: "Cavern's Heart.mp3",
    caveEchoes: "Cave Echoes.mp3",
    boss: "Hellscape Assault.mp3",
  });
  const EXPLORATION_TRACKS = Object.freeze(['cavernsOfShadow', 'cavernsHeart', 'caveEchoes']);
  function chooseZoneMusic(zone, previousTheme) {
    const theme = zone.musicTrack || zone.music || 'dungeon';
    if (zone.kind === 'town' || zone.kind === 'camp' || zone.fixedMusic) return theme;
    // Keep the regional recording in the pool; choose once on zone entry.
    const pool = [...EXPLORATION_TRACKS];
    if (TRACKS[theme] && !pool.includes(theme)) pool.push(theme);
    const choices = pool.filter(key => key !== previousTheme);
    return choices[Math.floor(Math.random() * choices.length)];
  }
  const EFFECTS = Object.freeze({
    click: "foley/interface.wav",
    world: "foley/world.wav",
    death: "playerDeath.wav",
  });
  const INTERACTIONS=Object.freeze(Object.fromEntries(['portalOpen','teleportTravel','questAccepted','questReady','questCompleted','questProgress'].map(id=>[id,'interactions/'+id+'.wav'])));
  const interactionBuffers=new Map(), interactionLoads=new Map(), interactionVoices=new Set(), interactionLast=new Map();
  function loadInteractionSounds() {
    if(!ac)return Promise.resolve([]);
    return Promise.all(Object.entries(INTERACTIONS).map(([id,path])=>{
      if(!interactionLoads.has(id))interactionLoads.set(id,fetch(new URL('assets/sound-effects/'+path,document.baseURI),{cache:'no-cache'})
        .then(r=>{if(!r.ok)throw Error('Interaction sound HTTP '+r.status);return r.arrayBuffer();})
        .then(bytes=>ac.decodeAudioData(bytes)).then(buffer=>{interactionBuffers.set(id,buffer);return buffer;})
        .catch(err=>{console.warn('Could not load '+id,err);return null;}));
      return interactionLoads.get(id);
    }));
  }
  function playInteraction(id) {
    const buffer=interactionBuffers.get(id);
    if(!buffer || !ac || ac.state!=='running' || !vol.master || !vol.sfx)return;
    const now=ac.currentTime;
    if(now-(interactionLast.get(id)??-Infinity)<.12)return;
    interactionLast.set(id,now);
    const same=[...interactionVoices].filter(v=>v.id===id);
    const oldest=same.length>=2?same[0]:interactionVoices.size>=6?interactionVoices.values().next().value:null;
    if(oldest){oldest.source.stop();oldest.source.disconnect();oldest.gain.disconnect();interactionVoices.delete(oldest);}
    const source=ac.createBufferSource(),gain=ac.createGain();source.buffer=buffer;gain.gain.value=.72;
    source.connect(gain);gain.connect(effectsMix);const voice={id,source,gain};interactionVoices.add(voice);
    source.onended=()=>{source.disconnect();gain.disconnect();interactionVoices.delete(voice);};source.start();
  }
  let deathBytes = null, deathLoading = null, deathBuffer = null, deathVoice = null, deathRequest = 0;
  const DEATH_LEVEL = .4;
  function fetchDeath() {
    if (!deathBytes) deathBytes = fetch(new URL('assets/sound-effects/' + EFFECTS.death, document.baseURI))
      .then(response => { if (!response.ok) throw Error('Death sound: HTTP ' + response.status); return response.arrayBuffer(); })
      .catch(error => { deathBytes = null; console.warn('Could not load player death sound:', error); return null; });
    return deathBytes;
  }
  function loadDeath() {
    if (deathBuffer) return Promise.resolve(deathBuffer);
    if (!deathLoading) deathLoading = fetchDeath().then(bytes => bytes && ac.decodeAudioData(bytes.slice(0)))
      .then(buffer => (deathBuffer = buffer))
      .catch(error => { console.warn('Could not decode player death sound:', error); return null; })
      .finally(() => { deathLoading = null; });
    return deathLoading;
  }
  function playDeath() {
    const request = ++deathRequest, requestedAt = performance.now();
    const start = () => {
      if (request !== deathRequest || performance.now()-requestedAt > 1500 || !deathBuffer || ac?.state !== 'running' || !vol.master || !vol.sfx) return;
      fadeDeath();
      const source = ac.createBufferSource(), gain = ac.createGain(), t = ac.currentTime;
      source.buffer = deathBuffer; source.connect(gain); gain.connect(sfxBus);
      // Let the fall land before fading the quieter gear under the dialog.
      const duration = deathBuffer.duration;
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(DEATH_LEVEL,t+.006);
      gain.gain.setValueAtTime(DEATH_LEVEL,t+duration-.47);
      gain.gain.linearRampToValueAtTime(0,t+duration);
      const voice = { source, gain }; deathVoice = voice;
      source.onended = () => { source.disconnect(); gain.disconnect(); if (deathVoice === voice) deathVoice = null; };
      source.start(t,0,duration);
    };
    if (deathBuffer && ac?.state === 'running') start();
    else init().then(start);
  }
  function fadeDeath() {
    if (!deathVoice) return;
    const {source,gain}=deathVoice;deathVoice=null;
    const t=ac.currentTime;
    gain.gain.cancelAndHoldAtTime(t);gain.gain.linearRampToValueAtTime(0,t+.08);
    source.stop(t+.09);
  }
  function stopDeath() { ++deathRequest; fadeDeath(); }
  // One small bank for the first gesture, one background download for the world.
  // The index stores source seconds, independent of browser output sample rate.
  function openBank(path) {
    const url = new URL("assets/sound-effects/" + path, document.baseURI);
    const read = async (address, method) => {
      const response = await fetch(address, {cache:"no-cache"});
      if (!response.ok) throw Error(address + " HTTP " + response.status);
      return response[method]();
    };
    const bank = {
      buffer:null, clips:null, loading:null,
      load(decoder = ac) {
        if (!decoder) return Promise.resolve(false);
        if (!bank.loading) bank.loading = Promise.all([
          read(url, "arrayBuffer"), read(url.href.replace(/\.wav$/, ".json"), "json")
        ]).then(async ([audio, index]) => {
          bank.buffer = await decoder.decodeAudioData(audio);
          bank.clips = index;
          return true;
        }).catch(error => {
          bank.loading = null;
          console.warn("Could not load " + path, error);
          return false;
        });
        return bank.loading;
      }
    };
    return bank;
  }
  const clicks = openBank(EFFECTS.click), world = openBank(EFFECTS.world), clickSources = new Set();
  // Pre-decode this small bank without opening an audio output. Hero creation
  // can occupy the main thread on the first gesture, especially on phones.
  if (window.OfflineAudioContext) clicks.load(new OfflineAudioContext(1, 1, 24000));
  let clickRequest = 0;
  function loadFoley() {
    return world.load();
  }
  // Sound choices must never advance the game's random stream.
  let takeSeed = 0x52af17;
  function variation() {
    takeSeed ^= takeSeed << 13; takeSeed ^= takeSeed >>> 17; takeSeed ^= takeSeed << 5;
    return (takeSeed >>> 0) / 4294967296;
  }
  function nextTake(id,takes) {
    const previous = lastTake.get(id);
    const count = takes.length;
    // Uniformly choose from the remaining takes rather than favouring the next one.
    const avoid = count > 1 && previous !== undefined;
    let index = Math.floor(variation() * (avoid ? count-1 : count));
    if (avoid && index >= previous) index++;
    lastTake.set(id,index);
    return takes[index];
  }
  function audible() {
    return ac?.state === "running" && vol.master > 0 && vol.sfx > 0;
  }
  function startClick(tone) {
    if (!clicks.clips || !audible()) return;
    const id = Object.hasOwn(clicks.clips,tone) ? tone : 'press';
    const [offset, duration] = nextTake(id,clicks.clips[id]);
    if (clickSources.size >= 4) {
      const oldest = clickSources.values().next().value;
      oldest.stop(); oldest.disconnect(); clickSources.delete(oldest);
    }
    const source = ac.createBufferSource();
    source.buffer = clicks.buffer;
    source.playbackRate.value = .97 + variation() * .06;
    source.connect(sfxBus); clickSources.add(source);
    source.onended = () => { source.disconnect(); clickSources.delete(source); };
    source.start(ac.currentTime, offset, duration);
  }
  function playClick(tone) {
    const request = ++clickRequest;
    if (!vol.master || !vol.sfx || (!window.AudioContext && !window.webkitAudioContext)) return;
    if (!ac) setup();
    if (clicks.clips && audible()) { startClick(tone); return; }
    const requestedAt = performance.now();
    unlock().then(() => {
      if (request === clickRequest && performance.now() - requestedAt < 450) startClick(tone);
    });
  }
  function applyRecordedVolume() {
    for (const track of recorded.values()) track.volume = Math.max(0, Math.min(1, vol.master * vol.music * cinematicGain * duck * (track._fade ?? 1)));
  }
  const vol = { master: 0.8, sfx: 0.9, music: 0.55, voice: 1 };
  let cinematicGain=1;
  let filmBus=null;const filmSources=new Set();
  function cinematicAudioScope(){
    if(!ac)return ()=>{};
    const bus=ac.createGain();bus.gain.value=.8;bus.connect(sfxBus);filmBus=bus;let released=false;
    return ()=>{if(released)return;released=true;bus.gain.setTargetAtTime(0,ac.currentTime,.01);for(const source of [...filmSources])if(source._filmBus===bus){try{source.stop(ac.currentTime+.04);}catch{}}if(filmBus===bus)filmBus=null;setTimeout(()=>bus.disconnect(),80);};
  }
  function cinematicEnvelope(visual,time,sceneId){
    let gain=.65;
    const ramp=(start,length)=>Math.min(1,Math.max(0,(time-start)/length));
    // Leave the last line clear over the snow, water and borrowed faces.
    if(sceneId==='game_intro')gain-=.48*ramp(15.8,2);
    if(sceneId==='act1'||sceneId==='act4')gain-=.56*ramp(13.8,1.2);
    if(sceneId==='act2')gain*=1-ramp(13.5,1.5);
    if(sceneId==='act3')gain-=.41*ramp(8.8,1.2)*(1-ramp(14.7,1.5));
    if(sceneId==='act5')gain-=.44*ramp(8.8,1.15);
    if(gain===cinematicGain)return;
    cinematicGain=gain;
    applyRecordedVolume();if(musBus)musBus.gain.setTargetAtTime(vol.music*cinematicGain*duck,ac.currentTime,.12);
  }
  // Use the same physical materials heard in play. The film owns its sources
  // (including delayed debris), so pausing or skipping can retire the whole cue.
  // Each layer is a world cut, delay, playback rate and level under narration.
  const filmCues = {
    coreHum: [['wind',0,.52,.73],['cryptBell',0,.51,.28]],
    crystal: [['propIce',0,1.18,.52],['gem',.07,.78,.49]],
    fracture: [['crate',0,.77,.72],['propIce',.023,.89,.84],['propStone',.17,1.11,.61],['propIce',.43,1.27,.42]],
    coreBreak: [['blast',0,.83,.75],['propIce',.03,.79,.88],['rumble',.056,.71,.78],
                ['propStone',.17,.78,.76],['propIce',.54,1.23,.47],['propStone',1.06,.69,.39]],
    impact: [['propStone',0,.74,.76],['blast',.04,.8,.58],['rumble',.09,.8,.46],['gravelStep',.64,.65,.37]],
    hurl: [['swing',0,.72,.76],['block',.72,.8,.38]],
    whirl: [['swing',0,.82,.68],['swing',.52,1.08,.62],['block',.94,1.13,.4]],
    stone: [['slam',0,.8,.59]], settle: [['propStone',0,.63,.4],['gravelStep',.62,.83,.55]],
    footsteps: [['snowStep',0,.94,1],['snowStep',.63,1,1],['snowStep',1.17,.9,.9]],
    bell: [['watchBell',0,.81,.68],['cryptBell',.025,.64,.4]],
    submerge: [['water',0,.79,.88],['water',.21,.59,.47],['wind',.23,.55,.69]],
    collapse: [['rumble',0,.68,.68],['propStone',.061,.68,.71],['slam',.37,.71,.61],
               ['propStone',.78,.79,.47],['rumble',1.17,.63,.36],['gravelStep',1.93,.67,.58]],
    chime: [['dropRare',0,1.14,.39]],
    drums: [['slam',0,.59,.56],['slam',.56,.67,.35],['slam',.82,.57,.52],['slam',1.72,.61,.39]],
    wood: [['timber',0,.81,.6]], cloth: [['equipLeather',0,.76,.47]],
    rope: [['gearPickup',0,.72,.57],['crate',.14,1.09,.41]],
    gate: [['gate',0,.74,.74],['chains',.08,.81,.45],['rumble',.59,.69,.36]],
    latch: [['storage',0,.92,.71],['timber',.32,1.15,.49]],
    chains: [['chains',0,.81,.62]], chainBreak: [['block',0,1.19,.64],['chains',.037,1.26,.67]],
    water: [['water',0,.74,.61],['water',.79,.87,.48]], lastRipple: [['water',0,.64,.42],['wind',.59,.61,.28]],
    paper: [['paper',0,.91,.73]],
    quill: [['quill',0,.94,.62],['quill',.23,1.37,.41],['quill',.39,1.09,.5],['quill',.78,.82,.45]],
    ward: [['shrine',0,.85,.48]], mechanism: [['gate',0,.96,.47],['chains',.27,.69,.41]],
    portalOpen: [['portal',0,.66,.6],['wind',.23,.63,.4]], portalClose: [['shadowHit',0,.6,.61]],
    whisper: [['reedChorus',0,.91,.43]], wind: [['wind',0,.71,.54],['wind',1.29,1.04,.29]],
    fire: [['flames',0,.91,.57]], bossBreath: [['vox_brute',0,.7,.39]],
    distantBattle: [['block',0,.68,.36],['roar',.07,.88,.31],['hit',.31,.93,.39],['swing',.46,.87,.35]],
    hush: []
  };
  function cinematicCue(id) {
    if (!audible() || !filmBus || !world.clips || !Object.hasOwn(filmCues,id)) return;
    const time = ac.currentTime;
    for (const [clip,delay,rate,level] of filmCues[id]) {
      const takes = world.clips[clip];
      if (!takes?.length) continue;
      const [offset,duration] = nextTake(clip,takes);
      const source = ac.createBufferSource(), gain = ac.createGain();
      source.buffer = world.buffer;
      source.playbackRate.value = rate;
      gain.gain.value = level;
      source.connect(gain); gain.connect(filmBus);
      source._filmBus = filmBus;
      filmSources.add(source);
      source.onended = () => { filmSources.delete(source); source.disconnect(); gain.disconnect(); };
      source.start(time + delay,offset,duration);
    }
  }
  function cinematicMix(theme){
    const previous=curTheme;cinematicGain=.65;
    if(theme)music(theme);applyRecordedVolume();if(musBus)musBus.gain.value=vol.music*cinematicGain;
    let released=false;return ()=>{if(released)return;released=true;cinematicGain=1;applyRecordedVolume();if(musBus)musBus.gain.value=vol.music;if(previous)music(previous);};
  }

  function unlock() {
    if (!ac) setup();
    const resume = ac.state === "running" ? null : ac.resume().catch(() => {});
    return Promise.all([resume, clicks.load()]);
  }
  function init() {
    if (!window.AudioContext && !window.webkitAudioContext) return Promise.resolve();
    return Promise.all([unlock(),loadDeath()]);
  }
  function setup() {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = vol.master; master.connect(ac.destination);
    sfxBus = ac.createGain(); sfxBus.gain.value = vol.sfx; sfxBus.connect(master);
    musBus = ac.createGain(); musBus.gain.value = vol.music; musBus.connect(master);
    /* shared noise buffer */
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    let noiseSeed=0x29fd841;
    for (let i = 0; i < d.length; i++) { noiseSeed^=noiseSeed<<13;noiseSeed^=noiseSeed>>>17;noiseSeed^=noiseSeed<<5;d[i]=(noiseSeed>>>0)/2147483648-1; }
    // Preserve quiet transients. Only round off peaks above -8 dBFS when
    // skills, impacts and interaction tails land on the same sample.
    effectsMix = ac.createWaveShaper();
    const curve = new Float32Array(2049);
    for(let i=0;i<curve.length;i++){
      const x=i/1024-1, a=Math.abs(x);
      curve[i]=a<=.4 ? x : Math.sign(x)*(.4+.36*Math.tanh((a-.4)/.36));
    }
    effectsMix.curve=curve;
    effectsDuck=ac.createGain();
    effectsMix.connect(effectsDuck);effectsDuck.connect(sfxBus);
    loadFoley();
    loadInteractionSounds();
    if(typeof SkillAudio!=="undefined") SkillAudio.init(ac,effectsMix,vol);
  }
  function playSkill(id,phase,context) {
    return typeof SkillAudio!=='undefined'?SkillAudio.play(id,phase,context):null;
  }
  function stopSkills(owner) { if(typeof SkillAudio!=='undefined')SkillAudio.stopAll(owner); }
  function setVol(k, v) {
    if (!Object.hasOwn(vol,k) || !Number.isFinite(v)) return;
    v=Math.max(0, Math.min(1,v));
    vol[k] = v;
    if(!vol.master||!vol.voice)stopVoice();
    if(voiceBus&&k==='voice')voiceBus.gain.value=v;
    if(spoken?.audio)spoken.audio.volume=vol.master*vol.voice;
    if (!vol.master || !vol.sfx) { ++clickRequest; stopPreview(); }
    applyRecordedVolume();
    if (!ac) return;
    if (k === "master") master.gain.value = v;
    if (k === "sfx") sfxBus.gain.value = v;
    if (k === "music") musBus.gain.value = v*cinematicGain*duck;
  }

  /* ---------- recorded world effects ---------- */
  const live = new Set(), lastAt = new Map(), lastTake = new Map();
  const gaps = {error:.28, playerHurt:.16, coin:.1, pickup:.085, drop:.1, dialogue:.25,
    vox_boss:1.1, roar:.6, die_bone:.12, die_flesh:.12, dropRare:.35, dropUnique:.5, levelup:.5};
  const steps = {snowwild:'snowStep', icecave:'iceStep', fields:'grassStep', forest:'grassStep',
    marsh:'mudStep', drowned:'mudStep', desert:'sandStep', hellwild:'ashStep', mine:'gravelStep'};
  const groundSteps = {ice:'iceStep', spring:'iceStep', bog:'mudStep', blood:'mudStep',
    lava:'ashStep', scorch:'ashStep', quicksand:'sandStep', spore:'grassStep'};
  function footfall(actor) {
    const state = typeof Game !== 'undefined' && Game.state;
    const map = state?.map;
    actor ??= state?.player;
    const tile = (actor?.x|0) + (actor?.y|0) * map?.w;
    const surface = map?.layers?.[actor?.surfaceId] || map;
    const hazard = typeof DATA !== 'undefined' && DATA.HAZARDS?.[surface?.hazard?.[tile]];
    if (map?.settlement?.deck?.[tile]) return 'woodStep';
    if (groundSteps[hazard?.id]) return groundSteps[hazard.id];
    if (surface?.floor?.[tile] === 5) return 'stoneStep'; // paved settlement lane
    const theme = map?.zone?.theme;
    if (surface?.floor?.[tile] === 4 && ['fields','forest','marsh'].includes(theme)) return 'gravelStep';
    if (actor?.form && actor.form !== 'stone') return 'pawStep';
    if (map?.cathedralMaterials?.[tile] === 2) return 'ashStep';
    return steps[theme] || 'stoneStep';
  }
  function itemCue(action,item) {
    const jewel = ['jewel','glyph','charm'].includes(item?.kind) || ['ring','amulet'].includes(item?.cat);
    const flask = !!item?.belt;
    const wood = ['bow','crossbow','wand','staff'].includes(item?.cat) || ['buckler','cudgel'].includes(item?.baseId);
    const blade = item?.slot === 'main' && !wood;
    const plate = (item?.cat === 'shield' && !(item.baseId?.startsWith('shield_t') && item.materialTier < 3))
      || ['mail','plate','mythic'].includes(item?.playerVisualFamily);
    if (action === 'equip') return jewel ? 'gem' : wood ? 'equipWood' : blade ? 'equipBlade' : plate ? 'equipArmor' : 'equipLeather';
    if (action === 'drop') return jewel || flask ? 'dropGlass' : wood ? 'dropWood' : blade || plate ? 'dropMetal' : 'drop';
    if (item?.kind === 'consumable' && !flask) return 'paper';
    return jewel ? 'gem' : flask ? 'flask' : wood ? 'woodPickup' : blade || plate ? 'gearPickup' : 'pickup';
  }
  const creatures = {wraith:'spirit',ghost:'spirit',spirit:'spirit',treant:'wood',ooze:'ooze'};
  function fall(actor) {
    if (actor?.isBoss) return 'die_boss';
    if (actor?.kindId === 'ent') return 'die_wood';
    if (actor?.beast) return 'die_beast';
    if (actor?.kindId && !actor.companyRole) return 'die_bone';
    const sprite = actor?.def?.sprite;
    if (creatures[sprite]) return 'die_' + creatures[sprite];
    if (sprite === 'gargoyle' && actor.def.sounds === 'brute') return 'die_stone';
    const type = actor?.def?.sounds;
    if (['beast','metal','brute','insect','bone'].includes(type)) return 'die_' + type;
    return 'die_flesh';
  }
  const elementalHits = {fire:'fireHit', cold:'iceHit', light:'stormHit', shadow:'shadowHit', poison:'poisonHit', earth:'slam'};
  const reserved = new Set(['levelup','dropUnique','dropRare','playerHurt','vox_boss','die_boss']);
  // The same three calls precede the rulers' moves and Vethriss's reprise.
  // Schedule recorded takes on the audio clock. No timers or extra banks.
  // Each layer is [clip, delay in seconds, playback rate, relative level].
  const cinderCalls={
    kilnCall:   [['forge',0,.78,.82],['slam',.16,.85,.58],['forge',.34,1.24,.42]],
    tollCall:   [['cryptBell',0,1.24,.87],['curse',.18,.73,.62]],
    mirrorCall: [['propIce',0,.84,.85],['propIce',.14,1.28,.58],['shrine',.24,1.35,.44]],
    slagCall:   [['vox_insect',0,.86,.73],['firebolt',.17,.74,.72]],
    danceCall:  [['swing',0,.83,.72],['swing',.19,1.36,.62]],
    guardCall:  [['block',0,.76,.88],['vox_metal',.16,.76,.68]],
    soulFreed:  [['shrine',0,1.48,.44],['reedChorus',.05,1.28,.44]]
  };
  let audition = null;
  function playWorld(id, preview = false, pitch = 1, layer = null, point = null) {
    if (!audible() || !world.clips) return false;
    const call=Object.hasOwn(cinderCalls,id)&&cinderCalls[id];
    if(!preview&&call){
      // Coalesce the whole call, not the individual taps. The opening tap
      // has priority if a crowd leaves just one normal voice available.
      const at=ac.currentTime;
      if(at-(lastAt.get(id)??-Infinity)<.32)return false;
      lastAt.set(id,at);
      let played=false;
      for(const [clip,delay,rate,level] of call){
        if(!playWorld(clip,false,rate,{at:at+delay,level,priority:!delay},point))break;
        played=true;
      }
      return played;
    }
    const takes = world.clips[id];
    if (!Array.isArray(takes)) return false;
    const time = ac.currentTime, isCall = id.startsWith("vox_") && id !== "vox_boss";
    if (!preview) {
      // Packs can alert and die together. Keep space for the hero and rewards.
      const fall = id.startsWith('die_') && id !== 'die_boss';
      const key = isCall ? 'pack' : fall ? 'fall' : id;
      const gap = gaps[id] ?? (isCall ? .32 : fall ? .12 : .052);
      // Scheduled warning patterns keep their rhythm. Other layers still share
      // the cooldown so a spell touching the hero doesn't play its impact twice.
      if (layer?.at == null && time - (lastAt.get(key) ?? -Infinity) < gap) return false;
      if (live.size >= 14 || (live.size >= 10 && !reserved.has(id) && !layer?.priority)) return false;
      if (layer?.at == null) lastAt.set(key,time);
    } else stopPreview();
    const [offset,duration] = nextTake(id,takes);
    const source = ac.createBufferSource(), gain = ac.createGain();
    source.buffer = world.buffer;
    source.playbackRate.value = pitch * (.962 + .076 * variation());
    gain.gain.value = preview ? 1 : (layer?.level??1) / Math.sqrt(1 + .19 * live.size);
    source.connect(gain);
    let pan = null;
    const listener = point && typeof Game !== 'undefined' && Game.state?.player;
    if (listener && point !== listener && Number.isFinite(point.x) && Number.isFinite(point.y)) {
      const dx = point.x-listener.x, dy = point.y-listener.y;
      pan = ac.createStereoPanner();
      pan.pan.value = Math.max(-.68,Math.min(.68,(dx-dy)*.072));
      gain.gain.value /= 1 + .095 * Math.max(0,Math.hypot(dx,dy)-2);
      gain.connect(pan); pan.connect(effectsMix);
    } else gain.connect(effectsMix);
    const voice = {source,gain};
    if (preview) audition = voice;
    else live.add(voice);
    source.onended = () => {
      source.disconnect(); gain.disconnect(); pan?.disconnect(); live.delete(voice);
      if (audition === voice) audition = null;
    };
    source.start(layer?.at??time,offset,duration);
    return true;
  }
  function stopPreview() {
    if (!audition) return;
    const {source,gain} = audition, t = ac.currentTime;
    audition = null;
    gain.gain.setTargetAtTime(0,t,.006); source.stop(t+.035);
  }
  function play(name, detail) {
    if (typeof name !== 'string') return;
    if (Object.hasOwn(INTERACTIONS,name)) { playInteraction(name); return; }
    if (name === 'death') { playDeath(); return; }
    if (!detail && typeof SkillAudio !== 'undefined' && SkillAudio.legacy(name)) return;
    if (name === 'click') { playClick(detail); return; }
    if (!audible()) return;
    if (name === 'land') {
      // The thud is common to all jumps. Let the underfoot material speak too.
      playWorld(footfall(detail),false,.87,{level:1.37},detail);
    }
    if (name === 'step') {
      const pitch = detail?.form === 'brute' || detail?.form === 'stone' ? .76 : detail?.form === 'fang' ? 1.15 : 1;
      return playWorld(footfall(detail),false,pitch,null,detail);
    }
    if (['pickup','equip','drop'].includes(name)) return playWorld(itemCue(name,detail));
    if (name === 'potion') return playWorld(detail?.mana || detail?.manaPct ? 'potionMana' : 'potion');
    if (name === 'elementHit') return playWorld(elementalHits[detail?.elem] || detail?.fallback || 'hit',false,1,null,detail);
    if (name === 'playerHurt') {
      const played = playWorld(name);
      const accent = elementalHits[detail?.elem];
      if (played && accent) playWorld(accent,false,1,{level:.61,priority:true});
      return played;
    }
    if (name === 'block' && (detail?.equip?.off?.baseId === 'buckler' || detail?.woodShield)) name = 'blockWood';
    if (name.startsWith('vox_') && name !== 'vox_boss' && creatures[detail?.def?.sprite]) name = 'vox_' + creatures[detail.def.sprite];
    if (name === 'die_flesh' || name === 'die_bone') name = detail ? fall(detail) : name;
    return playWorld(name,false,1,null,detail);
  }
  // One audible line at a time. Identity checks prevent late decodes from
  // playing across skips, travel, rapid conversation changes or a new hero.
  let spoken=null, voiceBus=null, effectsDuck=null, duck=1, worldCaption=null;
  const takes=new Map();
  const recording=(speaker,text)=>typeof VoiceCatalog==='undefined'?null:VoiceCatalog[speaker+'\n'+text];
  function voiceDuration(speaker,text){return recording(speaker,text)?.[1]||0;}
  function loadTake(id){
    if(!id||!ac||typeof fetch!=='function')return Promise.resolve(null);
    if(takes.has(id))return takes.get(id);
    const promise=fetch(new URL('assets/voices/'+id+'.mp3',document.baseURI))
      .then(r=>{if(!r.ok)throw Error('Missing take');return r.arrayBuffer();})
      .then(bytes=>ac.decodeAudioData(bytes)).catch(()=>{takes.delete(id);return null;});
    takes.set(id,promise);
    if(takes.size>24)takes.delete(takes.keys().next().value);
    return promise;
  }
  function primeVoices(captions){
    if(!vol.master||!vol.voice||!ac||location.protocol==='file:')return Promise.resolve();
    return Promise.all(captions.map(c=>loadTake(recording(c.speaker,c.text)?.[0])));
  }
  function duckMix(value){
    if(duck===value)return;
    duck=value;applyRecordedVolume();
    if(musBus)musBus.gain.setTargetAtTime(vol.music*cinematicGain*duck,ac.currentTime,.09);
    // Keep combat warnings audible under the consonants. Don't touch the
    // saved slider values, UI clicks, or the independently mixed film bus.
    if(effectsDuck)effectsDuck.gain.setTargetAtTime(duck<1?.68:1,ac.currentTime,duck<1?.025:.13);
  }
  function stopVoice(scope){
    if(!spoken||scope&&spoken.scope!==scope)return;
    const old=spoken;spoken=null;
    if(old.source){
      old.source.onended=null;
      old.gain.gain.setTargetAtTime(0,ac.currentTime,.008);
      try{old.source.stop(ac.currentTime+.04);}catch{}
      setTimeout(()=>{old.source.disconnect();old.gain.disconnect();},90);
    }
    if(old.audio){old.audio.onended=old.audio.onerror=old.audio.onplaying=null;old.audio.pause();}
    old.highlight?.(null);
    duckMix(1);
  }
  function continueVoices(pending){
    if(spoken||!pending?.length)return;
    const next=pending.shift();
    voice(next.speaker,next.text,next.scope);
    if(spoken)spoken.pending=pending;
  }
  function stopCombatVoice(speaker){
    if(!spoken)return;
    const pending=spoken.pending=spoken.pending?.filter(p=>p.scope!=='combat'||p.speaker!==speaker);
    if(spoken.scope!=='combat'||spoken.speaker!==speaker)return;
    stopVoice('combat');
    continueVoices(pending);
  }
  function voice(speaker,text,scope='dialog',offset=0,finished=null,highlight=null){
    if(spoken?.scope==='cinema'&&scope!=='cinema')return;
    const record=recording(speaker,text);
    if(!record||!vol.master||!vol.voice||!ac||offset>=record[1])return;
    if(scope==='story'&&['dialog','journal','road','preview','opening','choice','epilogue'].includes(spoken?.scope))return;
    // A group of sentries can spot the hero on the same frame. Keep
    // their short exchange together. Travel, an explicit conversation or
    // a film cancels the whole exchange by retiring its current line.
    if(spoken&&(scope==='combat'||scope==='story'&&['combat','story','receipt'].includes(spoken.scope))){
      if(['combat','story','receipt'].includes(spoken.scope)){
        if(record[0]===spoken.id)return;
        const pending=spoken.pending||=[];
        // Keep a short exchange. Don't play a backlog of old location
        // hints, or every phase of a fight the player has already passed.
        const obsolete=p=>p.scope===scope&&p.speaker===speaker;
        const earlier=pending.findIndex(obsolete);
        if(earlier>=0)pending.splice(earlier,1);
        if(pending.length<3)
          pending.push({id:record[0],speaker,text,scope});
      }
      return;
    }
    stopVoice();
    // Combat and rescue messages may enter the log on the same frame.
    // Follow the actual start of each voice, including queued lines.
    if(worldCaption&&!highlight&&['combat','story','reply'].includes(scope))
      highlight=who=>worldCaption(who,text);
    const [id]=record, line=spoken={id,speaker,text,scope,offset,highlight,playing:false};
    const end=()=>{
      if(spoken!==line)return;
      stopVoice();finished?.();
      continueVoices(line.pending);
    };
    const started=()=>{
      if(spoken!==line)return;
      line.playing=true;
      highlight?.(speaker);
      duckMix(.39);
    };
    const play=buffer=>{
      if(spoken!==line)return;
      if(!buffer){
        // A local file launch can play MP3s even where fetch(file:) is forbidden.
        const audio=line.audio=new Audio(new URL('assets/voices/'+id+'.mp3',document.baseURI).href);
        audio.volume=vol.master*vol.voice;audio.currentTime=offset;audio.onended=audio.onerror=end;
        audio.onplaying=started;
        audio.play().catch(end);return;
      }
      if(ac.state!=='running'||offset>=buffer.duration){end();return;}
      if(!voiceBus){voiceBus=ac.createGain();voiceBus.gain.value=vol.voice;voiceBus.connect(master);}
      const source=line.source=ac.createBufferSource(), gain=line.gain=ac.createGain();
      source.buffer=buffer;source.connect(gain);gain.connect(voiceBus);source.onended=end;
      line.start=ac.currentTime;source.start(0,offset);started();
    };
    if(location.protocol==='file:')play(null);
    else loadTake(id).then(play).catch(end);
  }
  function exchange(hero,question,speaker,response,highlight=null){
    const answer=()=>voice(speaker,response,'dialog',0,null,highlight);
    if(!question||!recording(hero,question))return answer();
    if(vol.master&&vol.voice&&location.protocol!=='file:')loadTake(recording(speaker,response)?.[0]);
    // Only the natural end of this exact question can start the answer.
    // Closing the panel or selecting another topic cancels both.
    voice(hero,question,'dialog',0,answer,highlight);
  }
  // Cinematics use a clamped simulation clock. Correct audio drift after
  // long frames, and resume at the matching word after a pause or a seek.
  function syncVoice(cue,elapsed){
    if(!cue||!vol.voice||!vol.master||!ac||ac.state!=='running'){stopVoice('cinema');return;}
    const rec=recording(cue.speaker,cue.text);
    if(!rec||elapsed>=rec[1]){stopVoice('cinema');return;}
    if(spoken?.id===rec[0]&&spoken.scope==='cinema'){
      if(spoken.audio){
        if(spoken.audio.readyState&&Math.abs(spoken.audio.currentTime-elapsed)>.22)spoken.audio.currentTime=elapsed;
        return;
      }
      if(spoken.start==null||Math.abs(ac.currentTime-spoken.start+spoken.offset-elapsed)<.22)return;
    }
    voice(cue.speaker,cue.text,'cinema',elapsed);
  }

  /* ---------- recorded soundtrack / generative fallback ambience ---------- */
  const SCALES = { town: [220, 246.9, 261.6, 329.6, 349.2], wild: [196, 220, 233.1, 293.7, 311.1], dungeon: [110, 130.8, 146.8, 174.6, 185] };
  function startRecorded(theme) {
    let track = recorded.get(theme);
    if (!track) {
      track = new Audio(new URL('assets/music/' + TRACKS[theme], document.baseURI).href);
      track.id = theme === 'title' ? 'titleMusic' : 'music-' + theme;
      track.hidden = true; track.loop = true; track.preload = 'auto'; track._fade = 1;
      document.body.appendChild(track); recorded.set(theme, track);
      if (theme === 'title') titleTrack = track;
    }
    if (curTheme !== theme) {
      const outgoing = [...recorded.values()].filter(t => t !== track && !t.paused);
      if (fadeTimer) { clearInterval(fadeTimer); fadeTimer = null; }
      stopSynth(); curTheme = theme;
      track._fade = outgoing.length ? 0 : 1;
      const levels = outgoing.map(t => t._fade ?? 1), began = performance.now();
      if (outgoing.length) fadeTimer = setInterval(() => {
        const k = Math.min(1, (performance.now() - began) / 450);
        track._fade = k; outgoing.forEach((t, i) => t._fade = levels[i] * (1 - k));
        applyRecordedVolume();
        if (k === 1) {
          outgoing.forEach(t => { t.pause(); t.currentTime = 0; t._fade = 1; });
          clearInterval(fadeTimer); fadeTimer = null;
        }
      }, 25);
    }
    applyRecordedVolume();
    if (!track.paused) return;
    track.play().catch(error => {
      if (curTheme === theme && !['NotAllowedError', 'AbortError'].includes(error.name)) console.warn('Could not play ' + TRACKS[theme] + ':', error);
    });
  }
  // Retry only the currently selected soundtrack after browser autoplay restrictions.
  const unlockRecorded = () => { if (TRACKS[curTheme]) startRecorded(curTheme); };
  document.addEventListener('pointerdown', unlockRecorded, {capture: true});
  document.addEventListener('keydown', unlockRecorded, {capture: true});
  function stopSynth() {
    if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
    for (const n of musicNodes) { try { n.stop ? n.stop() : n.disconnect(); } catch (e) {} }
    musicNodes = [];
  }
  function stopMusic() {
    if (fadeTimer) { clearInterval(fadeTimer); fadeTimer = null; }
    for (const track of recorded.values()) { track.pause(); track.currentTime = 0; track._fade = 1; }
    stopSynth(); curTheme = null;
  }
  function music(theme) {
    if (TRACKS[theme]) { startRecorded(theme); return; }
    if (!ac) return;
    if (curTheme === theme) return;
    stopMusic();
    curTheme = theme;
    const t = ac.currentTime;
    /* drone: two detuned oscillators through a slow lowpass */
    const droneFreq = theme === "dungeon" ? 55 : theme === "wild" ? 65.4 : 82.4;
    const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 320; lp.connect(musBus);
    const dg = ac.createGain(); dg.gain.value = 0;
    dg.gain.linearRampToValueAtTime(theme === "town" ? 0.07 : 0.1, t + 4);
    dg.connect(lp);
    for (const det of [0, 1.7, -1.2]) {
      const o = ac.createOscillator(); o.type = "sawtooth";
      o.frequency.value = droneFreq + det;
      o.connect(dg); o.start(t);
      musicNodes.push(o);
    }
    musicNodes.push(dg, lp);
    /* wind bed */
    const ws = ac.createBufferSource(); ws.buffer = noiseBuf; ws.loop = true;
    const wf = ac.createBiquadFilter(); wf.type = "bandpass"; wf.frequency.value = theme === "dungeon" ? 220 : 480; wf.Q.value = 0.6;
    const wg = ac.createGain(); wg.gain.value = 0;
    wg.gain.linearRampToValueAtTime(theme === "dungeon" ? 0.045 : 0.06, t + 5);
    ws.connect(wf); wf.connect(wg); wg.connect(musBus); ws.start(t);
    /* slow wind LFO */
    const lfo = ac.createOscillator(); lfo.frequency.value = 0.07;
    const lg = ac.createGain(); lg.gain.value = 140;
    lfo.connect(lg); lg.connect(wf.frequency); lfo.start(t);
    musicNodes.push(ws, wf, wg, lfo, lg);
    /* sparse bell motif */
    const scale = SCALES[theme] || SCALES.wild;
    musicTimer = setInterval(() => {
      if (!ac || ac.state !== "running") return;
      if (Math.random() < (theme === "town" ? 0.55 : 0.4)) {
        const f = scale[Math.floor(Math.random() * scale.length)] * (Math.random() < 0.25 ? 2 : 1);
        const tt = ac.currentTime;
        const o = ac.createOscillator(); o.type = "sine"; o.frequency.value = f;
        const o2 = ac.createOscillator(); o2.type = "sine"; o2.frequency.value = f * 2.01;
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, tt);
        g.gain.linearRampToValueAtTime(theme === "town" ? 0.05 : 0.04, tt + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, tt + 4);
        o.connect(g); o2.connect(g); g.connect(musBus);
        musicNodes.push(o,o2,g);
        o.onended = () => { musicNodes = musicNodes.filter(n => n !== o && n !== o2 && n !== g); g.disconnect(); };
        o.start(tt); o2.start(tt); o.stop(tt + 4.2); o2.stop(tt + 4.2);
      }
    }, 2600);
  }

  fetchDeath();
  return { init, play, loadFoley, preview:id=>playWorld(id,true), stopPreview, playSkill, stopSkills, voice, exchange, stopVoice, stopCombatVoice, voiceDuration, primeVoices, syncVoice, music, chooseZoneMusic, stopMusic, stopDeath, setVol, cinematicMix,cinematicAudioScope,cinematicCue,cinematicEnvelope, vol, TRACKS, EFFECTS, INTERACTIONS, loadInteractionSounds,
    get foleyStats(){return {cues:Object.keys(world.clips || {}).length, voices:live.size, preview:!!audition};},
    setWorldCaption(fn){worldCaption=fn;},
    get speaking(){return spoken&&{id:spoken.id,speaker:spoken.speaker,text:spoken.text,scope:spoken.scope,playing:spoken.playing};},
    get cinematicVoices(){return filmSources.size;},
    get interactionStats(){return {loaded:interactionBuffers.size,voices:interactionVoices.size};}, get ctx() { return ac; } };
})();
