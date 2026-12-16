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
    death: "Player Dies In Dark Fantasy Game. Yelling Sound.mp3",
  });
  const INTERACTIONS=Object.freeze(Object.fromEntries(['portalOpen','teleportTravel','questAccepted','questReady','questCompleted','questProgress'].map(id=>[id,'interactions/'+id+'.wav'])));
  const interactionBuffers=new Map(), interactionLoads=new Map(), interactionVoices=new Set(), interactionLast=new Map();
  function loadInteractionSounds() {
    if(!ac)return Promise.resolve([]);
    return Promise.all(Object.entries(INTERACTIONS).map(([id,path])=>{
      if(!interactionLoads.has(id))interactionLoads.set(id,fetch(new URL('assets/sound-effects/'+path,document.baseURI))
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
      // Trim the silent lead-in and fade the shout under the return dialog.
      const duration = Math.min(2.6, deathBuffer.duration - .26);
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(DEATH_LEVEL,t+.025);
      gain.gain.setValueAtTime(DEATH_LEVEL,t+duration-.88);
      gain.gain.linearRampToValueAtTime(0,t+duration);
      const voice = { source, gain }; deathVoice = voice;
      source.onended = () => { source.disconnect(); gain.disconnect(); if (deathVoice === voice) deathVoice = null; };
      source.start(t,.26,duration);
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
      const response = await fetch(address);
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
  // Pre-decode this 35 KB bank without opening an audio output. Hero creation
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
  function audible() {
    return ac?.state === "running" && vol.master > 0 && vol.sfx > 0;
  }
  function startClick(tone) {
    if (!clicks.clips || !audible()) return;
    const [offset, duration] = (clicks.clips[tone] || clicks.clips.press)[0];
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
  function cinematicCue(id){
    if(!ac||ac.state!=='running'||!filmBus)return;const t=ac.currentTime,b=filmBus;
    const tone=(f,d,p=.08,to)=>osc('sine',f,t,d,p,b,to);
    const grain=(d,p,f,to,kind='bandpass')=>noise(t,d,p,kind,f,to,1.3,b);
    switch(id){
      case 'coreHum':tone(47,3.5,.09,43);tone(94,3.3,.035,88);tone(705,2.5,.012,660);break;
      case 'crystal':tone(970,.6,.055,480);tone(1455,.9,.03,700);grain(.22,.08,3300,1200);break;
      case 'fracture':
        // A dry crack, followed by smaller fractures propagating outwards.
        grain(.19,.48,3800,600);tone(122,.48,.16,48);
        for(const [i,dt] of [0,.026,.079,.116,.224,.39,.47,.65].entries()){
          noise(t+dt,.115,.38-i*.035,'highpass',1800,470,1,b);
          noise(t+dt,.4,.36-i*.03,'lowpass',1080,195,1,b);
        }break;
      case 'coreBreak':
        grain(.31,.32,3300,900);tone(84,2.4,.22,29);tone(123,1.1,.065,45);
        for(const [i,dt] of [0,.038,.15,.26,.49,.78,1.03,1.39].entries()){
          noise(t+dt,1.5,.45-i*.041,'lowpass',1220,80,1,b);
          noise(t+dt,.56,.21-i*.02,'bandpass',3400-i*123,550,2,b);
          osc('sine',1700+i*139,t+dt,.72,.009,b);
        }break;
      case 'stone':grain(.8,.14,430,90,'lowpass');tone(70,.7,.075,40);break;
      case 'settle':grain(1.4,.09,1700,180);break;
      case 'footsteps':
        for(const dt of [0,.63,1.17]){
          noise(t+dt,.38,.19,'bandpass',1460,370,1,b);
          noise(t+dt+.032,.5,.22,'lowpass',530,128,1,b);
          osc('sine',98,t+dt,.28,.048,b,61);
        }break;
      case 'bell':
        for(const [freq,dur,vol] of [[166,4,.082],[337,3.2,.045],[409,2.7,.029],[565,2.5,.032],[861,1,.017]])
          tone(freq,dur,vol);
        grain(.08,.117,1200,380);break;
      case 'submerge':
        grain(2.1,.43,440,65,'lowpass');tone(89,2.6,.13,37);
        for(const [i,f] of [250,310,265,377,345,570].entries())
          osc('sine',f,t+.13*i+.024*i*i,.17,.027,b,f*1.45);
        break;
      case 'collapse':
        for(const [i,dt] of [0,.22,.38,.9,1.35,1.74,2.3].entries()){
          noise(t+dt,2.2,.4-i*.039,'lowpass',650,70,1.1,b);
          noise(t+dt+.14,1.8,.093,'bandpass',3600,750,1,b);
          osc('sine',74+i*5,t+dt,1.4,.112,b,29);
        }break;
      case 'chime':
        grain(.08,.06,1600,560);tone(776,1.48,.026);tone(1137,.87,.019);tone(1774,.36,.013);break;
      case 'drums':
        for(const [dt,a] of [[0,1],[.56,.64],[.82,.9],[1.72,.74]]){
          osc('sine',89,t+dt,1.7,.146*a,b,39);
          osc('sine',140,t+dt,.72,.06*a,b,84);
          noise(t+dt,.63,.135*a,'lowpass',520,90,1,b);
          noise(t+dt+.17,1.83,.05*a,'lowpass',255,90,1,b);
        }break;
      case 'wood':grain(.17,.17,920,240);tone(122,.36,.085,76);break;
      case 'cloth':grain(.79,.076,2400,650);noise(t+.24,.56,.04,'highpass',1800,600,1,b);break;
      case 'rope':grain(.16,.22,3600,840);tone(252,.23,.09,85);grain(.46,.15,530,155);break;
      case 'gate':
        grain(1.1,.33,330,65,'lowpass');tone(68,.84,.145,33);
        for(let i=0;i<12;i++){
          const at=t+.043*i+i*i*.002;
          noise(at,.25,.17-i*.009,'bandpass',330+58*Math.sin(i),135,3,b);
          noise(at,.12,.081-i*.005,'bandpass',1090-i*46,490,2,b);
        }break;
      case 'latch':
        grain(.24,.18,2400,875);
        noise(t+.12,.35,.15,'bandpass',920,260,1,b);
        noise(t+.32,.26,.38,'lowpass',1550,190,1,b);
        osc('sine',141,t+.32,.32,.064,b,78);break;
      case 'chains':for(let i=0;i<6;i++)noise(t+i*.08,.07,.08,'bandpass',1900-i*140,500,3,b);tone(175,.55,.025,145);break;
      case 'chainBreak':grain(.08,.22,2600,1400);tone(470,.4,.07,220);grain(.32,.09,1200,400);break;
      case 'water':grain(2.5,.085,730,300,'lowpass');grain(1.1,.03,3100,1600);break;
      case 'lastRipple':grain(1.6,.065,920,290,'lowpass');noise(t+1,2.8,.025,'bandpass',520,145,1.1,b);break;
      case 'paper':grain(.35,.08,2300,1300,'highpass');break;
      case 'quill':
        for(const [i,dt] of [0,.22,.35,.66,.84].entries())
          noise(t+dt,i%2?.11:.21,.049,'bandpass',3100-i*130,1800,2.7,b);
        break;
      case 'ward':for(const [i,f]of [220,330,440,660].entries())osc('sine',f,t+i*.08,2,.045,b,f*.94);grain(1.5,.045,650,1200);break;
      case 'mechanism':tone(93,2,.08,116);for(let i=0;i<5;i++)noise(t+i*.27,.12,.07,'bandpass',700,200,2,b);break;
      case 'portalOpen':grain(2.8,.12,180,1500);tone(60,2.4,.08,145);tone(121,2,.035,280);break;
      case 'portalClose':grain(1.6,.1,1900,170);tone(150,1.4,.07,38);break;
      case 'whisper':grain(1.7,.045,1050,350);tone(162,1.6,.015,145);break;
      case 'wind':grain(3,.06,650,350,'lowpass');break;
      case 'fire':grain(1.1,.085,350,900,'lowpass');break;
      case 'bossBreath':grain(1.3,.1,270,90,'lowpass');tone(64,.9,.08,46);break;
      case 'distantBattle':grain(.8,.055,500,110,'lowpass');tone(80,.4,.045,45);break;
      case 'hush':break;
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
    if(typeof Coop!=='undefined'&&Coop.active&&context?.owner?._coopId)Coop.visual?.('skill',{skill:id,phase,ownerId:context.owner._coopId});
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

  /* ---------- primitive builders ---------- */
  function env(g, t0, a, peak, dec, sus) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(Math.max(sus || 0.0001, 0.0001), t0 + a + dec);
  }
  function osc(type, freq, t0, dur, peak, dest, slideTo) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(slideTo, 1), t0 + dur);
    env(g, t0, 0.005, peak, dur);
    o.connect(g); g.connect(dest || sfxBus);
    if(dest&&dest===filmBus){o._filmBus=filmBus;filmSources.add(o);o.onended=()=>{filmSources.delete(o);o.disconnect();g.disconnect();};}
    o.start(t0); o.stop(t0 + dur + 0.1);
  }
  function noise(t0, dur, peak, filterType, f0, f1, q, dest) {
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ac.createBiquadFilter(); f.type = filterType || "bandpass";
    f.frequency.setValueAtTime(f0, t0);
    if (f1) f.frequency.exponentialRampToValueAtTime(Math.max(f1, 10), t0 + dur);
    f.Q.value = q || 1;
    const g = ac.createGain(); env(g, t0, 0.004, peak, dur);
    s.connect(f); f.connect(g); g.connect(dest || sfxBus);
    if(dest&&dest===filmBus){s._filmBus=filmBus;filmSources.add(s);s.onended=()=>{filmSources.delete(s);s.disconnect();f.disconnect();g.disconnect();};}
    s.start(t0); s.stop(t0 + dur + 0.1);
  }

  /* ---------- recorded world effects ---------- */
  const live = new Set(), lastAt = new Map(), lastTake = new Map();
  const gaps = {error:.28, playerHurt:.16, coin:.1, pickup:.085, drop:.1, dialogue:.25,
    vox_boss:1.1, roar:.6, die_bone:.12, die_flesh:.12, dropRare:.35, dropUnique:.5, levelup:.5};
  const steps = {snowwild:"snowStep", icecave:"snowStep", fields:"grassStep", marsh:"grassStep",
    forest:"grassStep", drowned:"grassStep", desert:"sandStep", hellwild:"sandStep"};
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
  function playWorld(id, preview = false, pitch = 1, layer = null) {
    if (!audible() || !world.clips) return false;
    if (id === "step") {
      const map = typeof Game !== "undefined" && Game.state?.map;
      id = map?.id === "frosthaven" ? "snowStep" : steps[map?.zone?.theme] || "stoneStep";
    }
    const call=Object.hasOwn(cinderCalls,id)&&cinderCalls[id];
    if(!preview&&call){
      // Coalesce the whole call, not the individual taps. The opening tap
      // has priority if a crowd leaves just one normal voice available.
      const at=ac.currentTime;
      if(at-(lastAt.get(id)??-Infinity)<.32)return false;
      lastAt.set(id,at);
      let played=false;
      for(const [clip,delay,rate,level] of call){
        if(!playWorld(clip,false,rate,{at:at+delay,level}))break;
        played=true;
      }
      return played;
    }
    const takes = world.clips[id];
    if (!Array.isArray(takes)) return false;
    const time = ac.currentTime, isCall = id.startsWith("vox_") && id !== "vox_boss";
    if (!preview) {
      // Packs can alert and die together. Keep space for the hero and rewards.
      const key = isCall ? "pack" : id;
      const gap = gaps[id] ?? (isCall ? .32 : .052);
      if (!layer && time - (lastAt.get(key) ?? -Infinity) < gap) return false;
      if (live.size >= 14 || (live.size >= 10 && !["levelup","dropUnique","dropRare","playerHurt","vox_boss"].includes(id))) return false;
      if(!layer)lastAt.set(key,time);
    } else stopPreview();
    let take = Math.floor(variation() * takes.length);
    if (take === lastTake.get(id)) take = (take + 1) % takes.length;
    lastTake.set(id,take);
    const [offset,duration] = takes[take], source = ac.createBufferSource(), gain = ac.createGain();
    source.buffer = world.buffer;
    source.playbackRate.value = pitch * (.962 + .076 * variation());
    gain.gain.value = preview ? 1 : (layer?.level??1) / Math.sqrt(1 + .19 * live.size);
    source.connect(gain); gain.connect(effectsMix);
    const voice = {source,gain};
    if (preview) audition = voice;
    else live.add(voice);
    source.onended = () => {
      source.disconnect(); gain.disconnect(); live.delete(voice);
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
  function play(name, tone) {
    if (INTERACTIONS[name]) { playInteraction(name); return; }
    if (typeof SkillAudio !== "undefined" && SkillAudio.legacy(name)) return;
    if (name === "click") { playClick(tone); return; }
    if (name === "death") { playDeath(); return; }
    playWorld(name);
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
