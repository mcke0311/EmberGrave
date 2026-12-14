/* Individually authored shot lists; no track changes campaign state. */
'use strict';
const CinematicScenes=(()=>{
 const all=[];
 const s=(at,id,target,zoom,lift=0,extra={})=>({at,id,target,zoom,lift,...extra});
 const a=(target,from,to,clip,extra={})=>({target,from,to,clip,state:clip==='walk'?'walk':'idle',...extra});
 const l=(at,to,speaker,text)=>({at,to,speaker,text}),c=(at,id)=>({at,id});
 // Named effect intervals are sampled directly, including when scrubbing backward.
 // An interval's final state remains available to props after its animation ends.
 const effectTracks={
  oathsworn:[['beaconCollapse',0,1.8],['awakening',1.2,2.6]],
  korvath:[['oathfire',4,6]],
  ledger:[['ledgerTransfer',1,3],['southernRoute',6,11],['waystone',14,16]],
  quieting:[['quietWalk',3,12],['lastRipple',15.4,19.8]],
  mire_mother:[['souls',2,4],['chestPulse',5.7,8]],
  mire_shard:[['extraction',4,6.2],['plansReveal',7,8],['plansUnfold',7,9]],
  dig:[['dust',4,9],['mechanism',7,12],['gateway',12.5,14.85]],
  ilyan:[['bindingBreak',1.8,2.3]],
  azram:[['souls',2,4],['chains',2.2,5]],
  fortress_map:[['mapReveal',1,2],['mapUnfold',2,5],['projection',8,10],['projectionFade',14,16]],
  cathedral:[['islands',3,6],['bridges',4,8],['dust',3,18]],
  empty_archangel:[['armorRise',0,3]],
  malthoron:[['souls',2,4]],
  hell_portal:[['convergence',3,10],['gateway',10,12]],
  breach:[['dust',4,14],['distantConflict',8,14]],
  vethriss:[['unevenShadow',10,14]],
  core:[['coreAssembly',0,6]],
  ending_destroy:[['firstFracture',10.38,10.65],['secondFracture',12.92,13.2],['coreRelease',14,19],['coreIllumination',14,18],['fissures',14,17],['dust',14,22],['cooling',19,26],['skyScar',27,35]],
  ending_seal:[['wardTrace',5,13],['enclosure',13,16],['concealCore',13,18],['encroachingShadow',27,33]],
  ending_give:[['transfer',9,11.5],['unevenShadow',16,20],['portalCollapse',23,28]]
 };
 // Physical actions are part of the transcript even when the shot has no dialogue.
 // The painted memories are short cutaways, never substitutes for
 // the live actors, the point of contact or the destination after a cut.
 const visions={
  oathsworn:['lastcart',3.44,6.5],korvath:['watch',1.1,3.75],ledger:['north',.1,2.4],quieting:['greywater',0,3.8],
  mire_mother:['underwater',1.6,5.82],mire_shard:['brother',.12,4.5],dig:['khal',0,4.35],
  ilyan:['ilyan',5.35,10.05],azram:['gilded',3.9,7.55],cathedral:['bakery',10.5,17.45],
  fortress_map:['cathedral',11.2,14.2],empty_archangel:['visor',5.07,8.8],
  malthoron:['hollow',4.85,8.25],hell_portal:['son',11.3,16.45],breach:['breach',4,8.2],
  vethriss:['wrongshadow',13.8,18.84],core:['shattering',4.67,7.94],
  ending_destroy:['morning',29.6,35],ending_give:['afterimage',29.65,35],
  ending_seal:['vault',28.35,35]
 };
 const actions={
  oathsworn:[[0,'The last beacon topples into the snow.'],[2,'Three warriors rise around the broken stone and turn toward you.']],
  korvath:[[2,'Korvath lifts his weapon. Oathfire runs from the haft to its edge.']],
  ledger:[[3,'Seraneth hands you a wagon ledger.'],[5,'Every passenger’s name is crossed out. Someone has written “Embershards” underneath.'],[10.3,'A line of red ink leads south to Greywater.'],[14,'The ferryman’s waystone lights up.']],
  quieting:[[3,'A villager steps off the bank. Two more follow.'],[15.4,'The last head slips under. A ripple widens across the empty water.']],
  mire_mother:[[5.7,'A shard pulses between the bodies woven into the Mother’s chest.']],
  mire_shard:[[6.2,'You pull the beating shard free. Bound plans unfold beside it.']],
  dig:[[7,'Light travels from star to star across the brass globe. Beyond it, a door opens onto the sea.']],
  ilyan:[[1.8,'The chain snaps. Ilyan rises and points to the cut marks on a stone.']],
  azram:[[2.2,'Azram draws three souls toward his armor until their chains pull tight.']],
  fortress_map:[[3,'You unfold the map. A tiny fortress rises above its inked lines.']],
  cathedral:[[4,'An island takes shape across the void. A bridge grows out to meet it.'],[9,'Edran reaches for a face in the mirror.'],[18,'The glass goes blank beneath his hand.']],
  empty_archangel:[[2,'The discarded armor stands. Its visor is empty.'],[7,'You draw back at the sound of a familiar voice.']],
  malthoron:[[3,'Pale faces escape through the seams of Malthoron’s breastplate.']],
  hell_portal:[[3,'Loose shards draw together beside the fallen king.'],[10,'They vanish into a doorway. Through it you see the Breach.']],
  breach:[[4,'Two broods wait on opposite sides of the ash field.'],[8,'Their front ranks close and strike.']],
  vethriss:[[5,'The wounded Warden pleads from her knees.'],[14,'Her body stays still. Her shadow reaches toward you.']],
  core:[[0,'Fragments leave the fallen deceiver and gather in open ground.'],[6,'You kneel before the whole core.']],
  ending_destroy:[[9,'You strike the core twice with the last shard. Each blow opens a fracture.'],[14,'The stone bursts. Fissures stay open as the fragments cool.'],[27,'You walk home beneath a scar in the sky over Frosthaven.']],
  ending_seal:[[5,'Your hands trace the old wards. The enclosure closes over the core with the Render’s mark inside.'],[27,'A shadow stretches from the reliquary to the guardian’s feet.']],
  ending_give:[[11.5,'The core passes from your hands into Seraneth’s.'],[23,'She leaves through the closing portal. Her shadow stays behind.']]
 };
 function add(id,title,act,zone,duration,visual,shots,actors,captions,sounds,extra={}){
  const transcript=[...actions[id].map(([at,text])=>({at,text})),...captions].sort((one,two)=>one.at-two.at);
  all.push(Object.freeze({id,title,act,zone,duration,visual,revision:4,vision:visions[id],shots,camera:shots,actors,captions,transcript,sounds,
   contacts:[],stages:[{id:'main',at:0,zone}],effects:[{kind:visual,from:0,to:duration},...effectTracks[id].map(([kind,from,to])=>({kind,from,to}))],bundles:[],
   color:['#a5dcff','#bed7ac','#f0ca7e','#cfb9ec','#f3aa76'][act-1],...extra}));
 }
 add('ending_destroy','Destroy the Core',5,'arena_vethriss',35,'destroy',[
  s(0,'The warning','pair',1.8,0,{endZoom:2.25}),s(2.5,'The strained stone','core',5.5,0,{endZoom:6.4}),s(4,'The last shard','hero',3.1,40),
  s(9,'Two blows','contact',4.1,0,{frame:[.59,.51]}),s(14,'The release','pair',1.75,10,{endZoom:1.45}),
  s(19,'A boundary left open','core',2.5,0,{endZoom:2.1}),
  s(27,'The road home','homeVista',1.3,0,{stage:'home',endZoom:1.55,frame:[.55,.56],transition:'fade'})
 ],[a('hero',4,7,'walk',{path:['heroStart','heroMark']}),a('hero',7,9,'grasp'),
  a('hero',9,11.3,'strike'),a('hero',11.3,14,'strike'),a('hero',14,19,'recoil'),
  a('hero',19,22,'recover'),a('hero',27,35,'walk',{stage:'home',path:['heroStart','heroMark']})],[
  l(0.6,5.3,"Seraneth","If you break it, the breach will never heal."),
  l(5.8,9.5,"Bryn","Then we’ll have to keep watch."),
  l(16.9,22.8,"Bryn","For the first time in years, the dead stayed buried."),
  l(23.25,27,"Bryn","The sky still opens some nights."),
  l(27.55,34.7,"Bryn","We take turns at the gate now. Everyone gets a morning free.")
 ],[c(.3,'coreHum'),c(7.4,'crystal'),c(10.38,'fracture'),c(12.92,'fracture'),c(14,'coreBreak'),c(19,'settle'),c(27,'wind')],
 {ending:'destroy',contacts:[{at:10.38,id:'strike1'},{at:12.92,id:'strike2'},{at:14,id:'shatter'}],
 stages:[{id:'main',at:0,zone:'arena_vethriss'},{id:'home',at:27,zone:'frosthaven_approach'}]});
 add('ending_seal','Seal It Away',5,'arena_vethriss',35,'seal',[
  s(0,'The burden','core',3.8,0,{endZoom:3.2,frame:[.44,.46]}),s(5,'The old wards','pair',2.65,12),s(13,'The enclosure','sealCase',2.6,0,{frame:[.42,.49]}),
  s(19,'The first watch','vault',2.6,0,{stage:'vault',frame:[.42,.49]}),
  s(24,'The barred gate','guardian',3.25,0,{stage:'vault',frame:[.61,.48],endZoom:3.48}),s(27,'Those who keep watch','vaultWatch',2.25,0,{stage:'vault',frame:[.5,.49]})
 ],[a('hero',5,13,'ward'),a('hero',13,19,'offer')],[
  l(0.55,5.2,"Edran Vael","Three of us knew the road into that vault."),
  l(5.75,11.8,"Edran Vael","I burned the map. We agreed to change the guard each spring."),
  l(13.45,18.6,"Edran Vael","For nine years they sent the old watch home."),
  l(19.55,25.9,"Edran Vael","This spring the gate was barred from the inside."),
  l(27.1,34.75,"Edran Vael","They sent a letter asking for more guards. In my handwriting.")
 ],[c(.3,'coreHum'),c(5,'ward'),c(13,'ward'),c(18,'stone'),c(19,'hush'),c(29,'whisper')],
 {ending:'seal',contacts:[{at:13,id:'enclose'},{at:18,id:'sealed'}],
 stages:[{id:'main',at:0,zone:'arena_vethriss'},{id:'vault',at:19,zone:'sand_tombs'}]});
 add('ending_give','Give It to Seraneth',5,'arena_vethriss',35,'give',[
  s(0,'The true Warden','warden',2.3,55,{endZoom:2.95,frame:[.58,.45]}),s(5,'An offered burden','pair',3.2,40),
  s(9,'The transfer','contact',3.8,0,{frame:[.55,.52]}),s(16,'Changed','wardenEyes',4.7,0,{frame:[.57,.42]}),
  s(19.5,'Her answer','hero',2.9,49,{frame:[.4,.48]}),s(22,'The closing sky','warden',2.25,55,{endZoom:1.8}),s(28,'The lingering shadow','shadow',3.1,0,{frame:[.52,.55]})
 ],[a('hero',5,11.5,'offer'),a('hero',11.5,16,'withdraw'),a('hero',16,22,'watch')],[
  l(0.6,5.25,"Seraneth","You knew me, even after he wore my face."),
  l(5.7,10.85,"Seraneth","If I ever ask you to kneel, remember me like this."),
  l(12.5,16.35,"Seraneth","I can hear them all."),
  l(17.3,21.95,"Seraneth","They’ve been waiting for us."),
  l(24.4,29.1,"Bryn","She took the stone beyond the breach."),
  l(29.45,34.85,"Bryn","That night, her shadow came to the gate alone.")
 ],[c(0,'portalOpen'),c(11.5,'crystal'),c(16,'whisper'),c(23,'portalClose'),c(30,'hush')],
 {ending:'give',bundles:['frosthaven'],legacyFlag:'scene_warden',contacts:[{at:11.5,id:'transfer'},{at:26,id:'departure'}]});
 add('oathsworn','The Oathsworn Rise',1,'north_wild',10,'rise',[
  s(0,'The extinguished beacon','focus',2.1,24,{endZoom:2.65,frame:[.53,.43]}),s(1.7,'The first oath','warrior0',2.85,43,{frame:[.61,.48]}),
  s(3.05,'The guard answers','warrior1',2.65,43,{frame:[.39,.48],endZoom:2.95}),s(5.7,'Three oaths','warrior2',2.15,42),
  s(7.1,'An unremembered oath','ring',1.6,0,{endZoom:1.42})
 ],[a('hero',0,2,'recoil'),a('hero',7,10,'watch')],[l(0.35,2.9,"Korvath","Watchmen! To your posts!"),
  l(3.25,6.2,"First Oathsworn","The last cart. Did it get through?"),
  l(6.75,9.9,"Korvath","Hold until they’re all inside.")
 ],
 [c(.3,'stone'),c(2,'armor'),c(4,'armor'),c(6,'armor')],
 {legacyQuest:'q8b',contacts:[{at:2,id:'rise0'},{at:4,id:'rise1'},{at:6,id:'rise2'}]});
 add('korvath','The Oathbreaker',1,'arena_korvath',10,'boss',[
  s(0,'The watch','bossFace',2.45,0,{frame:[.59,.47],endZoom:2.85}),s(2.65,'An old fear','hero',2.75,50,{frame:[.37,.48]}),
  s(4,'Oathfire','fireEdge',3.05,0,{frame:[.5,.47]}),s(7,'The commander','pair',1.6,10)
 ],[a('focus',2,6.5,'brace'),a('focus',6.5,7,'awaken'),a('hero',7,10,'watch')],[
  l(0.35,4.6,"Korvath","I let a man through once. He knew my name."),
  l(5,9.8,"Korvath","By dawn, my whole watch was dead. Stay back.")
 ],[c(2,'armor'),c(4,'fire'),c(7,'bossBreath')],{boss:'korvath',music:'boss'});
 add('ledger','The Missing Passengers',1,'frosthaven',18,'ledger',[
  s(0,'The ledger changes hands','pair',2.75,7,{frame:[.48,.49]}),
  s(5,'Missing names','document',3.75,0,{frame:[.52,.47],endZoom:4.6}),s(10.3,'A line of red ink','document',5.05,0,{frame:[.46,.48],endZoom:4.55}),s(14,'The ferryman’s waystone','waystone',2.5,15)
 ],[a('hero',0,4,'offer'),a('hero',4,7,'withdraw'),a('hero',7,18,'watch')],[
  l(0.45,5.1,"Seraneth","These are the wagons Bryn sent for the wounded."),
  l(5.55,12.5,"Seraneth","Someone crossed out every name. Look what they carried south instead."),
  l(13,17.9,"Seraneth","Embershards. Take the waystone to Greywater.")
 ],[c(3,'paper'),c(6,'paper'),c(14,'ward')],{quest:'q9',bundles:['frosthaven'],contacts:[{at:3,id:'ledgerTransfer'}]});
 add('quieting','The Quieting',2,'weeping_marsh',20,'quieting',[
  s(0,'The watcher on the bank','pair',1.8,8),s(3.6,'Into the water','waterline',2.45,0,{frame:[.44,.48],endZoom:2.25}),
  s(9.5,'A familiar face','walker2',2.75,33,{frame:[.43,.46],endZoom:2.42}),s(14.8,'No cry','lastRipple',2.6,0,{frame:[.54,.52],endZoom:2.35})
 ],[a('hero',0,15,'watch'),a('hero',15,17,'hesitate')],[
  l(0.5,5.4,"Oris","I used to haul them out with my boat hook."),
  l(5.9,11.1,"Oris","They’d thank me. Sit a while. Dry their feet."),
  l(11.6,15.4,"Oris","Then they’d walk straight back in."),
  l(16.1,19.9,"Oris","My brother went that way.")
 ],[c(0,'water'),c(8,'water'),c(15.4,'lastRipple')],{bundles:['marshcamp'],legacyFlag:'scene_quieting'});
 add('mire_mother','Under the Water',2,'arena_mire_mother',10,'boss',[
  s(0,'A call for the ferryman','bossFace',2.8,0,{frame:[.57,.47],endZoom:2.45}),s(2.8,'Many bodies','bossChest',2.8),
  s(5.2,'The guarded fragment','bossChest',3.55,0,{frame:[.54,.44]}),s(8,'The Mother','pair',1.65,10)
 ],[a('focus',1,8,'awaken'),a('hero',8,10,'watch')],[
  l(0.4,4.55,"A drowned man","Oris? There’s a light down here."),
  l(5.1,9.8,"Mire Mother","Hush, little one. You’ll wake the others.")
 ],[c(0,'water'),c(3,'whisper'),c(5.7,'coreHum')],{boss:'mire_mother',music:'boss'});
 add('mire_shard','A Gateway Beneath the Sand',2,'arena_mire_mother',18,'shard',[
  s(0,'What remains','remains',2.8,15,{endZoom:2.1,frame:[.55,.44]}),s(4,'The extraction','shard',3.5,0,{frame:[.56,.48]}),s(8,'The bound plans','document',4.1,0,{frame:[.53,.46]}),s(13,'The dig seal','document',4.9,0,{endZoom:4.55}),s(15.55,'Beneath Khal-Zahir','pair',2.25,8)
 ],[a('hero',1,4,'kneel'),a('hero',4,8,'extract'),a('hero',8,13,'examine'),a('hero',13,16,'recover')],[
  l(0.4,4.7,"A drowned man","Tell my brother I tried to swim."),
  l(7.3,12.9,"Oris","There’s oilcloth round the shard. A plan for a gate."),
  l(13.3,17.8,"Oris","I know that seal. The dig at Khal-Zahir.")
 ],[c(4,'water'),c(6.2,'crystal'),c(9,'paper')],{object:'mire_shard',contacts:[{at:6.2,id:'extract'}]});
 add('dig','What the Quakes Uncovered',3,'khalcamp',18,'excavation',[
  s(0,'The excavation','vista',1.25,20,{pan:{x:1.5,y:-1}}),s(4,'The brass heavens','focus',2.05,85,{frame:[.56,.45],endZoom:2.42}),
  s(7,'The awakened mechanism','mechanism',3.05,0,{frame:[.5,.45],endZoom:3.6}),s(10.5,'The alignment','focus',2.05,76,{frame:[.43,.47],endZoom:1.85}),s(12.5,'An impossible passage','gateway',2.1,0,{frame:[.56,.46],endZoom:3.9})
 ],[a('hero',0,10,'watch'),a('hero',10,12,'recoil'),a('hero',12,14,'recover'),a('hero',14,18,'watch')],[
  l(0.45,6.3,"Edran Vael","Before the quake, we were digging for a single door."),
  l(6.8,11.7,"Edran Vael","Then the Choir brought a shard. The whole city woke."),
  l(12.15,17.85,"Edran Vael","Watch that doorway. Yesterday it opened onto the sea.")
 ],[c(1,'stone'),c(5,'settle'),c(7,'mechanism'),c(12,'stone'),c(12.5,'portalOpen'),c(14.7,'water')],{arrival:'khalcamp'});
 add('ilyan','The Imprisoned Archivist',3,'sand_tombs',12,'rescue',[
  s(0,'The binding','contact',3.2,0,{endZoom:3.68,frame:[.48,.46]}),s(2.5,'Released','scholar',2.7,43,{frame:[.41,.47]}),s(5,'The palace symbols','inscription',3.3,0,{frame:[.61,.47]}),s(7.6,'The archivist','scholar',3.1,46,{frame:[.41,.46]}),s(9.65,'To the throne','pair',2.32,10)
 ],[a('hero',0,3,'unbind'),a('hero',3,6,'withdraw'),a('hero',6,12,'watch')],[
  l(0.4,3.1,"Ilyan","Careful. That chain pulls back."),
  l(3.4,7.3,"Ilyan","The Render made those marks. I’ve seen his notes."),
  l(7.55,11.92,"Ilyan","The king put the last shard in his own heart.")
 ],[c(1.8,'chainBreak'),c(4,'armor'),c(7,'stone')],{object:'imprisoned_scholar',bundles:['khalcamp'],contacts:[{at:1.8,id:'unbind'}]});
 add('azram','The Gilded King',3,'arena_azram',10,'boss',[
  s(0,'The king’s petition','bossFace',2.8,0,{frame:[.57,.46],endZoom:2.45}),s(2,'The chained souls','bossChest',2.5,0,{frame:[.55,.45]}),s(5,'The gilded plates','bossChest',3.15,0,{endZoom:2.6,frame:[.45,.46]}),s(7.2,'All roads','pair',1.65,8)
 ],[a('focus',2,5,'brace'),a('focus',5,7.2,'awaken'),a('hero',7.2,10,'watch')],[
  l(0.35,4.4,"Azram","They begged me to save my city."),
  l(4.95,9.85,"Azram","Count them. Every soul is still here.")
 ],[c(2,'chains'),c(5,'armor'),c(7,'bossBreath')],{boss:'azram',music:'boss'});
 add('fortress_map','The Suspended Fortress',3,'arena_azram',18,'map',[
  s(0,'A recovered route','hero',2.8,42),s(4,'The impossible map','document',4.4),
  s(8,'The suspended fortress','projection',2.35,0,{frame:[.53,.41],endZoom:3.15}),s(14,'The road to the Hollow King','pair',2.1,12)
 ],[a('hero',0,4,'grasp'),a('hero',4,14,'examine'),a('hero',14,18,'withdraw')],[
  l(0.55,4.25,"Ilyan","See the names beside the roads?"),
  l(4.65,9.5,"Ilyan","I thought they were the men who built them."),
  l(9.85,14.2,"Ilyan","These roads are made of their memories."),
  l(14.4,17.95,"Ilyan","They lead to Malthoron.")
 ],[c(3,'paper'),c(9,'ward'),c(14,'crystal')],{object:'fortress_map',contacts:[{at:3,id:'mapRecovery'}]});
 add('cathedral','The Baker’s Daughter',4,'cathedral1',20,'assembly',[
  s(0,'The arrival bridge','hero',1.75,44),s(3.2,'Stone remembers','bridgeFront',1.22,0,{endZoom:.97,frame:[.49,.48]}),
  s(9,'A familiar reflection','mirror',2.85,0,{endZoom:4.8,frame:[.57,.46]}),s(11.3,'A child calls out','mirror',4.8,0,{frame:[.57,.46]}),s(16.5,'The empty glass','mirror',5.3,0,{endZoom:4.25,frame:[.57,.46]})
 ],[a('hero',0,20,'watch')],[
  l(0.45,5.5,"Edran Vael","I grew up in Cinderwatch. We lived above the bakery."),
  l(5.95,10.8,"Edran Vael","They pulled that house down forty years ago."),
  l(11.25,15.2,"Talla","Edran? I saved you the heel."),
  l(15.6,19.8,"Edran Vael","Talla? We buried you with it.")
 ],[c(4,'stone'),c(9,'stone'),c(12,'chains'),c(15,'ward')],{arrival:'cathedral1',music:'cathedral'});
 add('empty_archangel','The Borrowed Voice',4,'arena_empty_archangel',10,'boss',[
  s(0,'Discarded armor','focus',1.6,38,{endZoom:2.13}),s(2,'The empty visor','bossFace',3.05,0,{frame:[.55,.44]}),
  s(4.8,'The hero recognizes it','hero',2.9,52,{frame:[.38,.5]}),s(6.65,'An unfinished sentence','bossFace',3.6,0,{endZoom:3.18,frame:[.56,.44]}),s(8.7,'The empty armor','pair',1.58,8)
 ],[a('focus',0,5,'rise'),a('hero',7.5,10,'hesitate')],[
  l(0.65,4.65,"The Empty Archangel","The light spared you. Come closer."),
  l(5.3,9.8,"The Empty Archangel","Tell me what I said next. Please.")
 ],[c(0,'armor'),c(3,'whisper'),c(8,'hush')],{boss:'empty_archangel',music:'boss'});
 add('malthoron','The Hollow King',4,'arena_malthoron',10,'boss',[
  s(0,'The armored king','focus',2.3,60,{endZoom:1.65,frame:[.57,.47]}),s(3,'The leaking light','bossChest',2.85),
  s(5.2,'What waits beneath','bossFace',2.53,0,{frame:[.55,.43],endZoom:3.12}),s(8,'The confrontation','pair',1.6,8)
 ],[a('focus',3,7.5,'brace'),a('hero',8,10,'watch')],[
  l(0.45,4.8,"Malthoron","I was promised a kingdom without grief."),
  l(5.05,9.9,"Malthoron","Why can I still hear every one of them?")
 ],[c(0,'bossBreath'),c(3,'whisper'),c(6,'armor')],{boss:'malthoron',music:'boss'});
 add('hell_portal','His Son’s Face',4,'arena_malthoron',22,'portal',[
  s(0,'The fallen king','remains',2.55,5,{endZoom:2.1,frame:[.57,.47]}),s(3,'The convergence','core',2.55,0,{frame:[.57,.47],endZoom:2.95}),
  s(10,'Beyond the opening','gateway',2.65,0,{frame:[.55,.47],endZoom:3.05}),s(15.15,'The witness','hero',2.75,45,{frame:[.39,.46]}),s(17,'Someone else','threshold',1.9,0,{frame:[.50,.46]})
 ],[a('hero',0,16,'watch'),a('hero',16,19,'walk',{path:['heroStart','heroMark']}),a('hero',19,22,'watch')],[
  l(0.4,5.25,"Malthoron","He said he could take the pain away."),
  l(5.65,10,"Edran Vael","Who told you that? Who wanted the shards?"),
  l(10.7,16.15,"Malthoron","The man on the other side. He wore my son’s face."),
  l(17.1,21.9,"Edran Vael","That gate opens into Hell. Go while it holds.")
 ],[c(0,'crystal'),c(5,'coreHum'),c(10,'portalOpen'),c(17,'wind')],{object:'hell_portal',contacts:[{at:10,id:'portal'}]});
 add('breach','The Breach',5,'hellgate',18,'breach',[
  s(0,'The defenses','hero',2.2,42),s(4,'Across the ash field','battle',1.25,0,{stage:'outlook',transition:'fade'}),
  s(8,'Rival broods','battle',1.58,0,{stage:'outlook',frame:[.5,.48],endZoom:2.1}),s(14,'The onward road','gateway',1.65,12,{transition:'fade'})
 ],[a('hero',0,14,'watch'),a('hero',14,18,'walk',{path:['heroStart','heroMark']})],[
  l(0.55,4.25,"The Last Watchman","Keep low. They’re fighting over the engine."),
  l(4.55,9.25,"The Last Watchman","The Legion wants the wall down. So do we."),
  l(9.7,14.35,"The Last Watchman","The Brood will eat the crew if we let them."),
  l(14.7,17.92,"The Last Watchman","We need that engine intact.")
 ],[c(0,'wind'),c(5,'fire'),c(10.58,'distantBattle'),c(12.98,'distantBattle')],{arrival:'hellgate',music:'breach',stages:[{id:'main',at:0,zone:'hellgate'},{id:'outlook',at:4,zone:'ash_wastes'}]});
 add('vethriss','The Wounded Warden',5,'arena_vethriss',20,'boss',[
  s(0,'A familiar face','woundedFace',3.55,0,{endZoom:4.32,frame:[.55,.46]}),s(5.4,'The plea','woundedHands',3.6,0,{endZoom:3.05,frame:[.45,.46]}),
  s(10,'The hero hesitates','hero',2.9,49),s(14,'The wrong shadow','shadow',2.8,0,{frame:[.62,.57]}),s(18,'The distance between them','pair',1.7,8)
 ],[a('focus',0,10,'plead'),a('hero',10,14,'hesitate'),a('hero',14,18,'withdraw')],[
  l(0.45,5.2,"Seraneth, Wounded","The light spared you. It did not spare them."),
  l(5.65,10.35,"Seraneth, Wounded","I’m hurt. Please, put the shards in my hands."),
  l(10.9,14.4,"Seraneth, Wounded","What are you looking at?"),
  l(15,19.95,"Vethriss","Oh. The shadow. I always forget.")
 ],[c(0,'hush'),c(6,'whisper'),c(14,'whisper')],{boss:'vethriss',music:'boss'});
 add('core','The Last Core',5,'arena_vethriss',10,'core',[
  s(0,'The deceiver’s aftermath','remains',1.55,15),s(2.15,'The gathering','core',2.05,0,{endZoom:3.06}),s(4.9,'The Warden’s voice','hero',2.76,47,{frame:[.59,.46]}),
  s(6,'The last whole piece','core',3.5,0,{frame:[.40,.45]}),s(8,'Its fate','core',2.8,0,{frame:[.29,.48]})
 ],[a('hero',0,6,'watch'),a('hero',6,10,'kneel')],[
  l(0.45,4.85,"Seraneth","The pieces have found each other."),
  l(5.25,9.9,"Seraneth","I broke the stone once. This choice is yours.")
 ],[c(0,'settle'),c(3,'coreHum'),c(6,'crystal')],{bossDead:'vethriss',contacts:[{at:6,id:'assembled'}]});
 const order=['oathsworn','korvath','ledger','quieting','mire_mother','mire_shard','dig','ilyan','azram','fortress_map','cathedral','empty_archangel','malthoron','hell_portal','breach','vethriss','core','ending_destroy','ending_seal','ending_give'];
 all.sort((x,y)=>order.indexOf(x.id)-order.indexOf(y.id));
 return {all:Object.freeze(all),get:id=>all.find(d=>d.id===id),boss:id=>all.find(d=>d.boss===id),object:id=>all.find(d=>d.object===id)};
})();
