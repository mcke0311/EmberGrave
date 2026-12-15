/* Form movement is sampled in the same clock domain as the humanoid clips.
   Joint offsets apply before contact solving. No movement is integrated while
   drawing a replay, a second camera or a paused armory preview. */
import {animationPhase} from './character_animation3d.mjs?v=heraldry-1';
import {ease,gaitProfile,footPath,saturate} from './character_motion3d.mjs?v=heraldry-1';
import {gatherGuardian} from './character_wildshape3d.mjs?v=heraldry-1';
import {applyCinematicForm} from './character_cinematic3d.mjs?v=heraldry-1';

const TAU=2*Math.PI;
const pulse=(t,a,b,c)=>ease((t-a)/(b-a))*(1-ease((t-b)/(c-b)));
const mix=(x,y,t)=>x+(y-x)*t;

export function sampleGuardian(form,pose,depth=0){
  const wolf=form==='form_fang',bear=form==='form_brute',stone=form==='form_stone',apex=form==='form_apex';
  const biped=stone||apex,context=pose.ex?.animation,requested=pose.state==='run'?'walk':pose.state||'idle';
  const dead=requested==='death'||requested==='dead';
  const state=pose.ex?.airborne&&!dead?'airborne':requested;
  const walk=state==='walk'||state==='charge',t=state==='dead'?1:saturate(pose.t||0);
  const cycle=context?.phase??pose.ex?.walkPh??(pose.t||0)*TAU;
  const gait=gaitProfile('wildkeeper',form,context?.speed??pose.ex?.speed??(state==='charge'?5:walk?3:0));
  const {run}=gait;
  const rot={},pos={},bodyRot=[0,0,0],bodyPos=[0,0,0];
  let contacts=context?.feet?.map(f=>({...f}))||gait.feet.map(f=>walk?footPath(cycle/TAU,gait,f):{...f,y:0,pitch:0,contact:true});
  const delta=(values,name,x,y,z)=>{
    const r=values[name]||(values[name]=[0,0,0]);
    r[0]+=x;r[1]+=y;r[2]+=z;
  };
  const add=(name,x=0,y=0,z=0)=>delta(rot,name,x,y,z);
  const shift=(name,x,y,z)=>delta(pos,name,x,y,z);
  const paw=(id,x,y,z,pitch=0)=>{
    const f=contacts?.find(f=>f.id===id);
    if(!f)return;
    f.x+=x;f.y+=y;f.z+=z;f.pitch+=pitch;
    if(y>.00001)f.contact=false;
  };
  const clock=pose.ex?.cinematic?.time??context?.elapsed??(state==='idle'?pose.t||0:0);
  const blinkTime=((clock+(wolf?.72:bear?.15:1.57))%3+3)%3;
  let blink=pulse(blinkTime,1.88,1.974,2.103),light=1;
  let flick=0,tailLift=0,tailSwing=0,furl=0,breath=0;

  // Neutral attitudes, also used at the seam between two different actions.
  if(biped){
    add('Pelvis',.03,stone?-.101:-.174);
    add('Torso',stone?.066:.144,stone?-.162:-.242,apex?-.042:0);
    add('Neck',stone?-.036:-.105,.074);
    add('Head',stone?-.028:-.048,stone?.09:.168,.017);
    shift('Torso',0,0,stone?.018:.065);
    for(const s of [-1,1]){
      add('Arm'+s,s>0?-.146:.206,0,s*(stone?.263:.311));
      add('Forearm'+s,stone?-.317:-(s>0?.777:.598),s*.112,-s*.073);
      add('Fist'+s,.113,-s*.12,s*.083);
    }
  }else{
    add('Neck',bear?.071:-.094,0,bear?-.035:.018);
    add('Head',bear?-.015:.118,bear?.086:-.047,.023);
    shift('Torso',0,bear?-.032:0,.021);
    shift('Head',0,bear?-.019:.01,bear?.006:-.017);
  }
  if(!stone){
    add('Jaw',bear?.063:apex?.149:.119);
    for(const s of [-1,1])add('Ear'+s,-.117,-s*.19,-s*(apex?.24:.122));
  }

  if(state==='idle'){
    const a=(pose.t||0)*TAU/3,w=Math.sin(a),sigh=1-Math.cos(a);
    const watch=pulse(a/TAU%1,.093,.302,.689)-.65*pulse(a/TAU%1,.476,.755,.968);
    const breathSize=bear?.028:wolf?.019:stone?.014:.025;
    breath=breathSize*(w+.16*Math.sin(2*a));
    shift('Pelvis',.015*sigh,-breath*.28,-.009*sigh);
    shift('Torso',.012*sigh,0,-breath*.73);
    add('Torso',-.033*w,.042*sigh,(stone?.025:.041)*w);
    add('Neck',.023*w,(wolf?.23:bear?.112:.078)*watch);
    add('Head',.044*w-.048*watch,(stone?-.156:.129)*watch,-.055*watch);
    if(!stone){
      add('Jaw',.062*(1-Math.cos(2*a)));
      add('Ear1',.21*pulse(a/TAU%1,.43,.47,.62),0,-.194*watch);
      add('Ear-1',-.32*pulse(a/TAU%1,.24,.302,.44),-.176*watch);
      tailSwing=.196*(Math.sin(a-.57)+Math.sin(.57));tailLift=.085*w;furl=.18*(Math.sin(a+.6)-Math.sin(.6));
    }
    if(biped)for(const s of [-1,1]){
      add('Arm'+s,.057*w,s*.03*sigh,s*.045*w);
      add('Forearm'+s,-.061*Math.sin(a)*s);
      add('Fist'+s,.112*w,-.088*sigh);
    }
    light=1+.23*w;
  }

  if(walk){
    const stride=Math.cos(cycle),pass=Math.sin(cycle-.35),bob=-Math.cos(2*cycle-.66);
    const charge=state==='charge'?1:0;
    if(biped){
      const rock=stone?1:0,swing=(stone?.287:.508)+.205*run;
      shift('Pelvis',(.056+.021*rock)*pass,bob*.033-.034*run,.019*Math.sin(2*cycle));
      shift('Torso',(.051+.024*rock)*pass,.039*bob-.046*run,.06*run+.106*charge);
      add('Pelvis',.021,-.184*stride+.087,.073*pass);
      add('Torso',.048+.124*run+.177*charge,.225*Math.cos(cycle-.22)+.098,-.062*pass);
      add('Neck',-.064*run,-.061*stride);
      add('Head',-.057-.037*bob-.156*charge,-.119*stride-.12,.037*pass);
      for(const s of [-1,1]){
        add('Arm'+s,s*swing*Math.cos(cycle-.243)-.095*run-.24*charge,s*.072*pass,s*.085*run);
        add('Forearm'+s,s*.168*Math.cos(cycle-.792)-.165*run);
        add('Fist'+s,s*.133*pass);
      }
    }else{
      const bound=gait.sprint,canter=Math.sin(cycle+.45)*bound;
      const beat=bob*(1-bound)+canter;
      const roll=bear?.083:.044;
      shift('Torso',roll*.444*pass,.033*beat+.025*canter-.026*charge,.041*stride*run+.023*charge);
      shift('Pelvis',-roll*.33*pass,.031*Math.cos(2*cycle-1.3)-.04*canter,-.029*stride*run);
      add('Pelvis',-.077*canter,.115*Math.cos(cycle-.228),-.053*pass);
      add('Torso',.047*beat+.123*canter+.092*charge,-.116*stride,roll*pass);
      add('Neck',-.044*beat-.044*charge,.053*stride,-.048*pass);
      add('Head',.029*Math.sin(2*cycle-.79)-.032*canter,.061*Math.cos(cycle-.364),-.023*pass);
      add('Jaw',.06+.12*run+.03*beat+.089*charge);
      flick=.145+.26*run+.087*beat;
    }
    tailSwing=.183*Math.sin(cycle-.65);tailLift=.181+.208*run+.071*bob;
    furl=-.189*Math.cos(cycle-.88);
  }

  if(['attack','draw','spin','cast','channel'].includes(state)){
    const summon=state==='cast'||state==='channel',beat=Math.sin((pose.t||0)*4);
    const u=state==='draw'?.209+.191*ease(t):state==='spin'?.451-.059*Math.cos(TAU*t*2):
      state==='channel'?.45+.029*beat:animationPhase(state,t,null,context?.releases);
    const load=pulse(u,0,.212,.397),drive=pulse(u,.2,.411,.744);
    const arc=pulse(u,.282,.504,.879),follow=pulse(u,.377,.596,.952),recover=pulse(u,.544,.766,1);
    const intensity=pulse(u,0,.38,.953);
    flick=.47*load+.377*drive-.132*recover;
    tailLift=.107*load+.394*drive-.125*follow;tailSwing=-.22*load+.32*arc-.135*recover;
    furl=.155*load-.377*arc;
    light=1+(summon?1.57:.94)*drive+.29*follow;
    if(summon){
      // A howling wolf, a bellowing bear, a rising ring of stone and a
      // mirrored, branching gesture for the forest guardian.
      const howl=pulse(u,.172,.409,.874),linger=pulse(u,.335,.637,1);
      shift('Pelvis',0,-.066*load,-.036*howl);
      shift('Torso',0,(biped?-.164:-.091)*load+(bear?.132:stone?.024:.067)*howl,-.029*load-.052*howl);
      add('Torso',.25*load-(bear?.274:wolf?.157:.181)*howl,.114*load-.085*follow);
      add('Neck',.12*load-(wolf?.343:.196)*howl+.047*linger);
      add('Head',.226*load-(wolf?.533:bear?.413:.242)*howl+.056*linger,.086*linger);
      if(!stone)add('Jaw',(bear?.676:.524)*howl+.155*linger);
      if(biped)for(const s of [-1,1]){
        add('Arm'+s,.21*load-(stone?1.077:1.414)*howl-.267*linger,s*.12*load,s*(.117*load+.439*howl+.315*linger));
        add('Forearm'+s,-.57*load-(stone?.624:.208)*howl+.24*linger,0,-s*.19*load);
        add('Fist'+s,-.244*howl+.27*linger,s*.63*howl,-s*.208*howl);
      }
      if(bear)for(const s of [-1,1])paw(s>0?'L0':'R0',s*.061*howl,(s>0?.238:.196)*howl,.065*howl,.24*howl);
      if(state==='channel'){
        add('Neck',.093*beat,0,.026*beat);
        if(!stone)add('Jaw',.078*beat);
        light+=.42*beat;
      }
    }else if(wolf){
      const close=pulse(u,.297,.435,.592);
      shift('Torso',-.038*load+.046*arc,-.086*load+.049*drive-.103*follow,-.149*load+.209*drive+.055*arc);
      shift('Pelvis',.016*load,-.077*load+.041*drive,-.07*load+.121*arc);
      add('Torso',-.141*load+.081*drive+.12*follow,-.24*load+.127*arc,.086*load-.08*arc);
      add('Neck',-.128*load+.119*drive+.151*follow,.117*load-.072*drive);
      add('Head',-.16*load+.21*drive-.066*recover,.14*load-.155*arc,.149*load-.262*arc);
      add('Jaw',.51*load+.48*drive-.476*close+.219*follow);
      paw('L0',.032*drive,.164*drive+.055*load+.082*arc,.271*drive+.079*arc,-.24*drive);
      paw('R0',-.036*arc,.104*arc,.214*arc,-.18*arc);
    }else if(bear){
      const extend=pulse(u,.18,.394,.717),swipe=pulse(u,.307,.52,.869);
      shift('Torso',-.097*load+.016*drive,.106*load+.082*drive-.122*follow,-.096*load+.164*drive);
      shift('Pelvis',-.054*intensity,-.052*load,.048*arc);
      add('Torso',-.166*load+.094*drive+.162*follow,.304*load-.333*swipe,.28*load-.214*swipe);
      add('Neck',.059*load-.122*drive,-.127*load+.174*swipe);
      add('Head',-.083*load+.134*follow,-.17*load+.171*swipe);
      add('Jaw',.281*load+.434*drive+.08*follow);
      paw('L0',.17*load-.278*swipe,.291*load+.461*extend+.045*swipe,.14*load+.496*extend+.166*swipe,-.44*load-.319*extend+.335*swipe);
    }else{
      const slam=stone,back=pulse(u,.043,.231,.526),push=pulse(u,.219,.424,.753);
      const down=pulse(u,.306,.552,.863),sweep=pulse(u,.242,.524,.911);
      shift('Pelvis',-.046*load+.064*sweep,-.087*load-.111*down,-.058*load+.104*push);
      shift('Torso',-.058*load+.077*sweep,slam?.087*load-.166*down:-.068*load-.098*down,-.101*load+.203*push);
      add('Pelvis',.052*down,-.22*load+.195*sweep,-.054*sweep);
      add('Torso',-.164*load+.148*push+.104*down,-.392*load+.497*sweep,.116*back-.152*sweep);
      add('Neck',.063*load-.085*push,.127*load-.171*sweep);
      add('Head',.088*load-.09*push,.156*load-.253*sweep,.081*sweep);
      if(apex)add('Jaw',.206*load+.416*push+.087*follow);
      add('Arm-1',-(slam?1.882:1.077)*back-(slam?.962:1.254)*push+.345*down,
        -.443*load+.227*sweep,-(slam?.249:.678)*back+.392*sweep);
      add('Forearm-1',-.682*back+(slam?.18:.421)*push-.21*follow,.135*load,.129*push);
      add('Fist-1',.446*back-.26*push,.521*push,-.097*down);
      add('Arm1',-.505*load+.628*push+.26*follow,.168*load,.232*intensity);
      add('Forearm1',-.223*load+.315*push);
      add('Fist1',.372*push,-.39*follow);
    }
  }

  if(state==='hit'){
    const recoil=pulse(t,0,.175,.511),tremor=pulse(t,.18,.434,.85);
    blink=Math.max(blink,recoil);
    shift('Torso',-.095*recoil+.035*tremor,-.079*recoil-.052*tremor,-.141*recoil+.059*tremor);
    shift('Pelvis',-.044*recoil,-.104*recoil,-.047*recoil);
    add('Torso',-.202*recoil+.151*tremor,.213*recoil-.112*tremor,.147*recoil);
    add('Neck',-.153*recoil+.066*tremor,.211*recoil);
    add('Head',-.189*recoil+.153*tremor,.171*recoil-.08*tremor);
    if(!stone)add('Jaw',.312*recoil);
    if(biped)for(const s of [-1,1]){
      add('Arm'+s,-.416*recoil+.213*tremor,0,s*.362*recoil);
      add('Forearm'+s,-.301*recoil+.14*tremor);
    }
    tailLift=-.341*recoil;tailSwing=.294*tremor;flick=.517*recoil;
    light=1+.81*recoil-.4*tremor;
  }
  if(state==='kick'){
    const load=pulse(t,.05,.289,.506),stamp=pulse(t,.204,.501,.761),land=pulse(t,.526,.751,.98);
    shift('Pelvis',.081*(load+stamp),-.06*load,.11*stamp);
    shift('Torso',.112*(load+stamp),-.062*land,.069*stamp);
    add('Torso',-.095*load-(biped?.211:.112)*stamp,.142*stamp,-.077*stamp);
    add('Head',.206*stamp+.056*land);
    if(biped)for(const s of [-1,1])add('Arm'+s,s*.347*stamp,0,s*.21*stamp);
    paw(biped?'R':'R0',0,(biped?.561:.34)*stamp+.21*load+.106*land,(biped?.735:.37)*stamp+.119*load+.111*land,-.369*load-.098*stamp);
    tailSwing=.38*stamp;
  }
  if(state==='reach'||state==='search'){
    const search=state==='search',weight=pulse(t,0,.422,1),slow=pulse(t,.17,.604,.942);
    const sniff=search?Math.sin(13*t)*weight:0;
    shift('Pelvis',-.032*weight,-.079*weight,.058*slow);
    shift('Torso',-.034*weight,-(search?.137:.055)*weight,.097*weight);
    add('Torso',(search?.278:.129)*weight,-.181*weight,.068*weight);
    add('Neck',.119*weight+.087*sniff,.115*weight);
    add('Head',(search?.244:.147)*weight+.087*sniff,.24*sniff,.105*slow);
    if(biped){
      add('Arm1',-(search?.41:.99)*weight,.093*weight,-.179*weight);
      add('Forearm1',-(stone?.33:.102)*slow);
      add('Fist1',.212*slow+.224*sniff,.17*slow);
      add('Arm-1',.234*weight,0,-.14*slow);
    }else paw('L0',.077*sniff,.119*weight,.239*weight,-.181*slow);
    tailSwing=.293*sniff;flick=-.171*slow;
  }
  if(state==='airborne'){
    const jump=Math.sin(t*Math.PI),up=pulse(t,0,.331,.733),land=pulse(t,.37,.788,1);
    add('Torso',-.174*up+.192*land,0,.043*jump);
    add('Neck',-.145*jump);add('Head',.08*up-.036*land);
    shift('Torso',0,.039*jump,.078*jump);
    for(const s of [-1,1]){
      if(biped){
        add('Arm'+s,-.498*up-.187*land,0,s*.39*jump);
        add('Leg'+s+':0',-(s>0?.858:.413)*jump,0,s*.14*jump);
        add('Shin'+s+':0',(s>0?1.076:1.183)*jump);
        add('Paw'+s+':0',-.169*jump);
      }else{
        add('Leg'+s+':0',.444*up-.479*land,0,s*.083*jump);
        add('Shin'+s+':0',-1.177*up-.271*land);
        add('Hock'+s+':0',.754*up+.617*land);
        add('Leg'+s+':1',-.368*jump-.476*land);
        add('Shin'+s+':1',1.431*up+.713*land);
        add('Hock'+s+':1',-.326*jump);
      }
    }
    tailLift=.434*jump;flick=.301*jump;contacts=null;
  }
  if(dead){
    const side=stone||bear?-1:1;
    const give=pulse(t,0,.32,.676),tip=ease((t-.217)/.566),recover=pulse(t,.752,.851,1);
    const fall=ease((t-.104)/.721),curl=ease((t-.09)/.661);
    light=1-ease((t-.2)/.5);blink=ease((t-.12)/.249);
    bodyRot[0]=(bear?.225:stone?-.256:.11)*fall;
    bodyRot[2]=side*(1.52*tip+.138*give+.067*recover);
    bodyPos[0]=side*(biped?.94:.44)*tip;
    add('Pelvis',.103*give,0,-.111*side*tip);
    add('Torso',.181*give+.074*tip,side*.11*fall,-.08*side*recover);
    add('Neck',.072*give+.171*tip,.135*side*tip);
    add('Head',.271*give+.117*tip,side*.195*tip,-.09*side*recover);
    if(!stone)add('Jaw',.225*give+.044*tip);
    for(const s of [-1,1]){
      const top=s===side;
      if(biped){
        add('Arm'+s,-.433*give+(top?-.123:.396)*fall,0,s*((top?-.45:-.567)*fall+.26*give));
        add('Forearm'+s,-.356*give+.22*tip);
        add('Leg'+s+':0',-.86*give-(top?.515:.206)*fall,0,s*.115);
        add('Shin'+s+':0',1.494*give+(top?.813:.566)*fall);
        add('Paw'+s+':0',-.29*give);
      }else{
        add('Leg'+s+':0',.578*give-.185*fall,0,s*.116*curl);
        add('Shin'+s+':0',-.91*give-(top?.97:.54)*fall);
        add('Hock'+s+':0',.45*give+.648*curl);
        add('Leg'+s+':1',-.69*give-(top?1.02:.53)*fall);
        add('Shin'+s+':1',1.072*give+1.29*fall);
        add('Hock'+s+':1',-.34*fall);
      }
    }
    // The downstage shoulder yields on contact. Turn the lower paw onto
    // its edge and let the haunch and head settle a beat after the chest.
    const settle=ease((t-.36)/.476),late=ease((t-.571)/.363);
    const rest=(name,x,y,z,timing=settle)=>add(name,x*timing,y*timing,z*timing);
    if(wolf){
      bodyRot[0]-=.007*settle;bodyRot[2]+=.020*settle;
      rest('Leg-1:1',0,.038,-.047);rest('Paw-1:1',0,0,.096);
      rest('Leg-1:0',0,0,.051);rest('Paw-1:0',0,0,.064);
      rest('Neck',0,0,.114,late);rest('Tail',0,.342,0,late);
    }else if(bear){
      bodyRot[0]-=.151*settle;bodyRot[2]+=.013*settle;
      rest('Leg1:1',0,-.06,-.021);rest('Paw1:1',0,0,.079);
      rest('Leg1:0',0,0,-.010);rest('Paw1:0',0,.066,.136);
      rest('Torso',0,0,-.032);rest('Neck',0,0,-.321,late);
      rest('Tail',0,-.432,0,late);
    }else if(stone){
      bodyRot[0]-=.209*settle;bodyRot[2]+=.112*settle;
      rest('Arm1',.413,.395,-.008);rest('Torso',0,.21,-.218);
      rest('Leg1:0',0,0,-.051);rest('Shin1:0',0,0,-.136);
      rest('Paw1:0',0,.414,-.32);rest('Neck',0,0,-.50,late);
    }else{
      bodyRot[0]-=.127*settle;bodyRot[2]-=.10*settle;
      rest('Arm-1',.262,.261,-.126);rest('Torso',0,.063,-.076);
      rest('Leg-1:0',0,0,.061);rest('Shin-1:0',0,0,.03);
      rest('Paw-1:0',0,.099,-.085);rest('Neck',0,0,.331,late);
    }
    tailLift=.23*give-.27*fall;furl=.51*tip;flick=.583*fall;
    contacts=null;
  }
  if(context&&!dead){
    const turn=context.turn||0,lean=context.lean||0;
    add('Torso',lean*.62,0,-turn*.014);
    add('Head',-lean*.42,turn*.022);
    tailSwing-=(context.secondary||0)*.784;
    bodyPos[1]-=(context.landing||0)*(biped?.102:.069);
    const hit=context.reaction;
    if(hit)add('Torso',-.113*Math.cos(hit.direction||0)*hit.weight,0,.12*Math.sin(hit.direction||0)*hit.weight);
  }
  if(!stone){
    for(const s of [-1,1])add('Ear'+s,-flick,s*.131*flick,-s*.292*flick);
    add('Tail',(apex?-1.127:bear?-.771:-.612)+tailLift,tailSwing);
    if(!bear){
      add('TailMid',-.138+.276*furl,.58*tailSwing);
      add('TailFan',.272+.391*furl,.36*tailSwing);
      add('TailTip',.39+.42*furl,-.31*tailSwing);
    }
  }

  const result={rot,pos,bodyPos,bodyRot,contacts,gait,breath,blink,light,state,fallWeight:dead?ease(t/.304):1};
  const blend=context?.blend;
  if(blend&&blend.weight<1&&depth<6){
    const old=sampleGuardian(form,blend.from,depth+1),w=blend.weight;
    result.from=old;result.blendWeight=w;
    result.blink=mix(old.blink,blink,w);result.light=mix(old.light,light,w);
    if(contacts&&old.contacts)for(const f of contacts){
      const previous=old.contacts.find(g=>g.id===f.id);
      if(!previous||context.feet&&previous.contact&&f.contact)continue;
      for(const key of ['x','y','z','pitch','yaw'])f[key]=mix(previous[key]||0,f[key]||0,w);
      f.contact=previous.contact&&f.contact;
    }
  }
  return gatherGuardian(applyCinematicForm(result,pose.ex?.cinematic,form),form,pose.ex?.shiftBody);
}
