/* Campaign introductions and story interludes. Each shot carries
   one voice cue and a description for the accessible transcript. */
'use strict';
const CinematicScenes=(()=>{
 const all=[],revision=9;
 const artPath=art=>'assets/cinematics/introductions/'+art+'.webp?v='+revision;
 const c=(at,id)=>({at,id});
 function intro(id,act,title,zone,music,speaker,color,panels,sounds,cuts=[0,5,10,15,20]){
  const duration=cuts.at(-1),arrival=act&&id==='act'+act?zone:null;
  const chapter=act?'ACT '+['','I','II','III','IV','V'][act]:'PROLOGUE';
  const shots=[],captions=[],transcript=[];
  panels.forEach(([name,weather,text,line,frame,zoom=1,endZoom=1.065,transition='cut'],i)=>{
   const at=cuts[i],last=i===panels.length-1;
   const start=act ? (i ? .1 : .3) : (i ? .2 : .45);
   const tail=last ? (act ? .25 : .3) : .15;
   const [who,words]=Array.isArray(line)?line:[speaker,line];
   const voice={at:at+start,to:cuts[i+1]-tail,speaker:who,text:words};
   // Repeat the in-world landmark names during Halvar’s introductions.
   const location=id==='oathsworn'&&i?name:id==='game_intro'&&i===3?'The Shattered Temple':null;
   shots.push({at,id:name,art:id+'_'+(i+1),weather,text,frame,zoom,endZoom,transition,location});
   captions.push(voice);
   transcript.push({at,text},voice);
  });
  all.push(Object.freeze({id,title,act,chapter,zone,music,color,duration,shots,captions,transcript,sounds,
   arrival,visual:'illustrated',presentation:'illustrated',revision}));
 }
 intro('game_intro',0,'Embergrave','frosthaven_approach','title','Seraneth','#ffcb83',[
  ['The Warden','dust','A solitary Warden stands beneath the Sunderstone in a cavern under Mount Karrhal.',
   'For three hundred years I guarded the Sunderstone.',[.57,.48],1.105,1],
  ['The seal','ash','The stone blocks a narrow road. Beyond it, a host gathers in the fire.',
   'It sealed the only road from Hell into our world.',[.57,.48],1,1.09,'dissolve'],
  ['The breaking','embers','A white light splits the black stone. Shards scatter above Seraneth.',
   'When the Render turned it against us, I broke it.',[.51,.45],1.14,1],
  ['Korvath’s grave','snow','In the Shattered Temple, snow lies undisturbed over a tomb bearing the name Korvath.',
   'Korvath died trying to reach the wounded before dawn.',[.38,.43],1.11,1],
  ['Impact','embers','An Embershard falls into Korvath’s grave. Fire pours through the cracks in the stone lid.',
   'An Embershard called him back to duty.',[.38,.43],1,1.075],
  ['The awakening','embers','The shard burns in his breastplate. Korvath’s eyes snap open and his gauntlet grips the broken tomb.',
   ['Korvath','They’re coming through again!'],[.55,.32],1,1.07]
 ],[c(.1,'coreHum'),c(5.9,'distantBattle'),c(11.94,'fracture'),c(15.9,'coreBreak'),c(18,'wind'),
    c(22.58,'impact'),c(23.1,'fire'),c(26.98,'chains')],[0,6,12,18,22.6,27,30]);
 intro('act1',1,'The Fallen North','north_wild','fallenNorth','Bryn','#c3e0ed',[
  ['On watch','snow','Two brothers carry a lantern along the wall above Frosthaven.',
   'My brother and I used to walk this wall.',[.57,.48],1,1.07],
  ['The pines','snow','A folded cloak lies on a grave among the firs.',
   'I buried him out by the pines.',[.52,.54],1.075,1,'dissolve'],
  ['The order','snow','Korvath rises from his shattered grave, the Embershard still burning in his chest. At his command, the watchman in the yellow cloak claws out of the snow.',
   ['Korvath','Hold the gate until dawn!'],[.46,.3],1.085,1],
  ['The empty wall','snow','Bootprints lead back to the watch post. A lone man stands there.',
   'Last night he came back to his post.',[.58,.49],1,1.1],
  ['A question','snow','The dead watchman looks back at you from under his hood.',
   'He asked me who was in his grave.',[.56,.44],1,1.055]
 ],[c(.1,'wind'),c(1.88,'footsteps'),c(4.06,'cloth'),c(7.44,'stone'),c(9.97,'wind'),c(11.05,'footsteps'),c(15,'hush')],
 [0,4,7.5,10.5,15,20]);
 intro('oathsworn',1,'The Oathsworn Rise','north_wild','fallenNorth','Halvar','#9eeedc',[
  ['The third beacon','snow','The last stone bursts. Green fire streams from all three broken beacons across the valley.',
   'Korvath’s three best guards.',[.43,.47],1.11,1],
  ['The fallen watch-post','snow','At the watch-post, Brokkar rises from the snow and hurls an axe.',
   'Brokkar throws axes.',[.5,.36],1,1.09],
  ['The oath burial ground','snow','Vandil leaps from an open grave, spear aimed at the ground below.',
   'Vandil leaps at you with a spear.',[.49,.35],1,1.11],
  ['The silent quarry','snow','At the quarry, Sigrun sweeps a greatsword in a circle of sparks.',
   'When Sigrun starts spinning, stay clear of her blade.',[.58,.35],1.12,1,'dissolve']
 ],[c(.02,'fracture'),c(.4,'wind'),c(3.04,'hurl'),c(5.6,'chains'),c(8.04,'stone'),c(8.72,'wind'),c(10.3,'whirl')],
 [0,3,5.5,8.5,13]);
 intro('theft',1,'The Silent Choir','arena_korvath','fallenNorth','Vorthel','#ffb870',[
  ['Behind the watch','snow','While Korvath fights, two hooded figures slip past him. Two Embershards lie on the altar.',
   'He’s turned his back. Take them both.',[.5,.51],1,1.08],
  ['The theft','embers','The thieves lift the two loose Embershards. A third still burns in Korvath’s chest.',
   'Leave the one in his chest. Ride for Greywater.',[.49,.45],1.07,1],
  ['The call','snow','Korvath wheels round. He reaches after the escaping thieves with an empty hand.',
   ['Korvath','Bring them back! I can still hear them!'],[.57,.42],1,1.09]
 ],[c(.05,'wind'),c(.55,'footsteps'),c(3.85,'cloth'),c(4.3,'coreHum'),c(8.65,'chains'),c(11.85,'wind')],
 [0,4,8.6,12.8]);
 intro('act2',2,'The Weeping Marsh','marshcamp','marshTown','Oris','#a4ddd1',[
  ['The landing','mist','A ferry waits at the bell beneath the willows of Greywater.',
   'At Greywater, you pay when you get off the ferry.',[.56,.49],1.08,1],
  ['Passengers','mist','Oris rows his passengers out into the fog.',
   'This morning I took six people across.',[.53,.53],1,1.07,'dissolve'],
  ['Over the side','mist','The passengers step quietly into the water.',
   'Halfway there, they stepped over the side.',[.53,.54],1.08,1],
  ['The crossing','water','Beneath the hull a procession of people walks along the riverbed.',
   'I could see them walking on the bottom.',[.55,.51],1,1.08]
 ],[c(.08,'bell'),c(2.7,'water'),c(5.1,'wood'),c(6,'water'),c(10.35,'lastRipple'),c(12.05,'water'),c(14.94,'submerge')]);
 intro('act3',3,'The City Beneath the Sand','khalcamp','desertTown','Edran Vael','#ffd183',[
  ['In the dunes','sand','A single brass dome breaks the surface of a vast desert.',
   'See that brass dome sticking out of the sand?',[.58,.48],1,1.08],
  ['The excavation','sand','Scholars have excavated a ring of turquoise along its rim.',
   'For twenty years we thought it was a tomb.',[.52,.53],1.075,1,'dissolve'],
  ['The rising','sand','Sand pours off a rising street. The brass dome hangs above the avenue.',
   'Then the Choir raised the city beneath it.',[.54,.5],1.13,1],
  ['Khal-Zahir','dust','Beneath the dome, a lamp burns. A whole avenue of lights runs into the city.',
   'It’s the top of a streetlamp.',[.63,.44],1.135,1]
 ],[c(.1,'wind'),c(4.98,'settle'),c(8.76,'stone'),c(10.04,'collapse'),c(11.9,'settle'),c(15.8,'chime')]);
 intro('act4',4,'The Shattered Cathedral','cathedral1','cathedral','Ilyan','#decaf6',[
  ['The nave','stars','Ilyan sketches a cathedral suspended in pieces above the void.',
   'I tried to draw a map of the cathedral.',[.53,.48],1.09,1],
  ['A familiar door','stars','An open door among the pillars leads into a warm kitchen.',
   'I turned a corner and found myself back home.',[.56,.48],1,1.11,'dissolve'],
  ['Supper','dust','His mother lays a blue plate before an empty chair.',
   'My mother had set a place for me.',[.57,.56],1.07,1],
  ['The other guest','dust','Across the table, another Ilyan looks up from his supper.',
   'Then I saw myself sitting there.',[.62,.44],1,1.085]
 ],[c(.1,'paper'),c(2.3,'quill'),c(4.9,'whisper'),c(7.2,'wood'),c(10.2,'fire'),c(12.3,'chime'),c(15,'coreHum')]);
 intro('act5',5,'The Throne of Cinders','hellgate','breach','The Last Watchman','#ffad84',[
  ['The Bastion','ash','The Last Watchman studies the figures approaching from a distant wall.',
   'I’ve seen men come back from beyond that wall.',[.55,.47],1,1.07],
  ['At the gate','embers','A man murmurs through the iron grille of the gate.',
   'Every one of them knew the watchword.',[.56,.48],1,1.095],
  ['The return','ash','Three strangers look up. Their faces are identical, down to the scar.',
   'Every one of them wore my face.',[.5,.45],1.11,1],
  ['The warning','embers','The Watchman opens the door. Her face is the one you just saw.',
   'Look at the shadow. That’s how you’ll know.',[.5,.47],1,1.07,'dissolve']
 ],[c(.05,'distantBattle'),c(2,'wind'),c(4.95,'latch'),c(6.15,'whisper'),c(9.9,'drums'),c(12.5,'fire'),c(14.88,'gate'),c(17.7,'wind')]);
 return {all:Object.freeze(all),artPath,get:id=>all.find(d=>d.id===id),voicedCaptions:d=>d.captions};
})();
