import {gaitProfile,footPath} from './character_motion3d.mjs?v=heraldry-1';
import {gatherHuman} from './character_wildshape3d.mjs?v=heraldry-1';
import {applyCinematicBody} from './character_cinematic3d.mjs?v=heraldry-1';
import {CLASS_ANIMATIONS} from './character_choreography3d.mjs';
export {CLASS_ANIMATIONS};
const TAU=Math.PI*2,clamp=v=>Math.max(0,Math.min(1,v));
export const smooth=v=>{const x=clamp(v);return x*x*(3-2*x);};
const lerp=(a,b,t)=>a+(b-a)*t;
const pulse=(t,start,peak,end)=>smooth((t-start)/(peak-start))*(1-smooth((t-peak)/(end-peak)));
const balance={
  vanguard:   {step:.046, drive:1,    castX:.031, castZ:.092, lean: 1, arm:.267, glance: .165, tilt:-.035, wrist:.48},
  emberwitch: {step:.034, drive:.68,  castX:-.076,castZ:.033, lean:-1, arm:.22,  glance: .24,  tilt: .094, wrist:1.4},
  gravebinder:{step:.036, drive:.61,  castX:.047, castZ:-.061,lean:-1, arm:.14,  glance:-.23,  tilt:-.12,  wrist:1.9},
  wildkeeper: {step:.059, drive:1.06, castX:.053, castZ:.085, lean: 1, arm:.325, glance: .187, tilt: .055, wrist:.72},
  veilranger: {step:.029, drive:.92,  castX:-.064,castZ:.081, lean:-1, arm:.31,  glance:-.32,  tilt:-.07,  wrist:1.05},
};
// Chamber the right knee, drive the sole forward at 50%, then plant it again.
// Deltas layer over each class's guard; the left foot remains the support foot.
const KICK_KEYS=[
  [.24,-.025,{Spine:[-.07,0,-.035],Chest:[0,-.08,0],ThighR:[-1.05,0,-.06],ShinR:[1.65,0,0],FootR:[-.35,0,0],UpperArmR:[.12,0,-.12]}],
  [.5,.012,{Spine:[-.16,0,-.045],Chest:[-.04,.12,0],ThighR:[-1.42,0,-.04],ShinR:[.15,0,0],FootR:[.18,0,0],UpperArmR:[.20,0,-.16],UpperArmL:[.08,0,.10]}],
  [.7,-.012,{Spine:[-.06,0,-.025],ThighR:[-.85,0,-.04],ShinR:[1.25,0,0],FootR:[-.22,0,0],UpperArmR:[.08,0,-.08]}]
];
export function animationPhase(state,t,family,releases=null){
  if(state!=='attack'&&state!=='cast')return t;
  if(releases?.length){
    const events=[...new Set(releases.filter(v=>v>=0&&v<=1))].sort((a,b)=>a-b);
    if(events.length){
      // A held shot already finished its anticipation before its immediate release.
      const first=events[0];
      if(t<=first&&first>0)return t<first*.62?lerp(0,.22,t/(first*.62)):lerp(.22,.4,(t-first*.62)/(first*.38));
      for(let i=0;i<events.length-1;i++)if(t<events[i+1]){
        const u=(t-events[i])/(events[i+1]-events[i]);
        return u<.55?lerp(.4,.22,smooth(u/.55)):lerp(.22,.4,smooth((u-.55)/.45));
      }
      const last=events.at(-1),u=(t-last)/Math.max(.00001,1-last);
      return u<.38?lerp(.4,.64,u/.38):lerp(.64,1,(u-.38)/.62);
    }
  }
  const ranged=family==='bow_2h'||family==='crossbow_2h',impact=state==='cast'?.55:ranged?.45:.5;
  const actual=[0,impact*.55,impact,impact+(1-impact)*.45,1],authored=[0,.22,.4,.64,1];
  for(let i=1;i<actual.length;i++)if(t<=actual[i])return lerp(authored[i-1],authored[i],(t-actual[i-1])/(actual[i]-actual[i-1]));return 1;
}
export function actionWeight(t){return smooth(t/.22)*(1-smooth((t-.64)/.36));}
function sampleKeys(keys,u,terminal=false){
  const frames=[[0,0,{}],...keys,...(terminal?[]:[[1,0,{}]])];
  let index=1;while(index<frames.length-1&&u>frames[index][0])index++;
  const a=frames[index-1],b=frames[index],r={},t=clamp((u-a[0])/(b[0]-a[0]));
  // Monotone Hermite tangents carry momentum through breakdowns, while exact
  // extrema and the start/end of an action have zero velocity and no overshoot.
  function curve(value){
    const va=value(a),vb=value(b),h=b[0]-a[0],s=(vb-va)/h;
    const tangent=(i)=>{
      if(i===0||i===frames.length-1)return 0;
      const p=frames[i-1],c=frames[i],n=frames[i+1],l=(value(c)-value(p))/(c[0]-p[0]),r=(value(n)-value(c))/(n[0]-c[0]);
      return l*r<=0?0:2*l*r/(l+r);
    };
    const m0=tangent(index-1),m1=tangent(index),t2=t*t,t3=t2*t;
    return (2*t3-3*t2+1)*va+(t3-2*t2+t)*h*m0+(-2*t3+3*t2)*vb+(t3-t2)*h*m1;
  }
  for(const name of new Set([...Object.keys(a[2]),...Object.keys(b[2])]))r[name]=[0,1,2].map(i=>curve(f=>f[2][name]?.[i]||0));
  return {rotations:r,height:curve(f=>f[1])};
}

// Hilt offsets are in the character's facing frame. The three angles are
// inclination from vertical, heading, and roll about the weapon's long axis.
// Both cuts cross forward at the existing .40 authored gameplay contact.
const HEAVY_CUTS={
  sword:[
    [.16,-.016,{hilt:[-.09,.076,-.012],angles:[.12,-.64,-.19]}],
    [.24,-.035,{hilt:[-.15,.151,-.031],angles:[.31,-1.09,-.31]}],
    [.30,-.026,{hilt:[-.112,.137,.065],angles:[.46,-.86,-.22]}],
    [.40,-.010,{hilt:[-.13,-.011,.179],angles:[.696,1.034,-.03]}],
    [.53,-.049,{hilt:[.242,-.072,.042],angles:[1.17,2.31,.29]}],
    [.64,-.045,{hilt:[.264,-.088,.003],angles:[1.28,2.55,.40]}],
    [.80,-.022,{hilt:[.137,-.054,.024],angles:[.32,1.98,.42]}],
    [.92,-.003,{hilt:[.042,.012,.028],angles:[-.28,.78,.17]}]
  ],
  axe:[
    [.13,-.022,{hilt:[-.054,.080,-.013],angles:[-.25,-.11,-.07]}],
    [.235,.016,{hilt:[-.114,.358,-.068],angles:[-1.06,1.42,-.18]}],
    [.275,.030,{hilt:[-.105,.416,-.055],angles:[-1.30,1.78,-.24]}],
    [.32,.012,{hilt:[-.065,.329,.032],angles:[-.77,1.66,-.26]}],
    [.36,-.031,{hilt:[.012,.174,.104],angles:[.05,1.54,-.24]}],
    [.40,-.068,{hilt:[-.062,.021,.170],angles:[.94,1.49,-.20]}],
    [.50,-.095,{hilt:[.067,-.084,.117],angles:[1.63,1.72,-.10]}],
    [.62,-.088,{hilt:[.093,-.103,.076],angles:[1.69,1.91,-.015]}],
    [.77,-.057,{hilt:[.106,-.079,.015],angles:[1.27,2.02,.16]}],
    [.91,-.010,{hilt:[.043,-.004,.043],angles:[.24,1.26,.08]}]
  ]
};

function heavyWeaponMotion(motion,id,category,state,t){
  const axe=category==='axe',attacking=state==='attack',falling=state==='death'||state==='dead';
  const carry=falling?1-smooth((state==='dead'?1:t)/.36):1;
  const hilt=axe?[-.12,-.18,.403]:[-.123,-.171,.388];
  const angles=axe?[.65,-1.18,-1.15]:[.78,-.90,.12];
  const load=attacking?pulse(t,0,.205,.40):0,turn=attacking?pulse(t,.21,.52,1):0;
  let drop=0;
  if(attacking){
    const stroke=sampleKeys(HEAVY_CUTS[category],t);
    for(let i=0;i<3;i++){
      hilt[i]+=stroke.rotations.hilt[i];
      angles[i]+=stroke.rotations.angles[i];
    }
    drop=stroke.height;
  }else if(state==='walk'||state==='idle'){
    const walking=state==='walk',sway=Math.sin(t*TAU),rise=1-Math.cos(t*TAU);
    hilt[0]+=sway*(walking?.024:.006);hilt[1]+=rise*(walking?.009:.003);
    angles[0]+=sway*(walking?.045:.013);angles[1]+=sway*(walking?.070:.015);
  }else if(state==='cast'||state==='hit'){
    const lift=state==='cast'?motion.power:.65*Math.sin(Math.PI*t);
    hilt[1]+=.080*lift;angles[0]-=.24*lift;
  }
  motion.position=hilt;
  motion.rotation=[angles[0],angles[1],0];
  motion.edgeRoll=angles[2];
  motion.heelTurn=attacking?pulse(t,.20,axe?.48:.54,.94):0;
  motion.rootSpace=true;motion.rootWeight=carry;
  // The palms face one another across the hilt. Rolling the axe head should
  // leave enough rotation in each wrist for the raised and lowered poses.
  motion.gripR=[-.21,(axe?.78:.12)-.20*angles[2],1.37];
  motion.gripL=[-.30,(axe?.30:-.37)-.24*angles[2],-1.41];
  motion.poleR=[-1,-.62+.60*load,-.16];
  motion.poleL=[1,-.66+.45*load,-.12];
  const force=.75+.25*balance[id].drive;
  motion.weightShift=[force*(-.062*load+.066*turn),carry*(axe?-.054:-.040)+drop,
    force*(-.055*load+.076*turn)];
  // The heavy guard has its own base rotation. The class turn is already
  // accounted for in the hilt path, so don't apply that turn a second time.
  const hipsBack=attacking?pulse(t,0,.166,.37):0,hipsThrough=attacking?pulse(t,.26,.51,1):0;
  const chestBack=attacking?pulse(t,0,.227,.414):0,chestThrough=attacking?pulse(t,.304,.556,1):0;
  const poise=CLASS_ANIMATIONS[id].stance.Spine[0]*.42;
  motion.bodyWeight=carry;
  motion.acting=attacking?0:.65;
  motion.body={
    Hips:[-.035*hipsBack+.065*hipsThrough,-.10-.31*hipsBack+.46*hipsThrough,.048*hipsBack-.047*hipsThrough],
    Spine:[poise+(axe?-.070:-.035)*chestBack+.083*chestThrough,-.11*chestBack+.16*chestThrough,.025*chestBack],
    Chest:[-.018+(axe?-.11:-.04)*chestBack+.072*chestThrough,-.183-.35*chestBack+.49*chestThrough,.061*chestBack-.069*chestThrough],
    Neck:[.012,.074,0],
    Head:[-poise+.072*chestBack-.065*chestThrough,.196+.29*chestBack-.371*chestThrough,-.035*chestBack+.055*chestThrough]
  };
}
// The base layer is also baked into the inspectable THREE.AnimationClips.
// Live posing adds weapon constraints, speed and ground contacts below.
export function classPoseAt(id,state,u){
  const style=CLASS_ANIMATIONS[id],weight=balance[id];
  if(!style)throw new Error('Unknown animation class: '+id);
  u=state==='dead'?1:clamp(u);
  const rotations={};
  for(const [joint,e] of Object.entries(style.stance))rotations[joint]=e.slice();
  const add=(joint,x=0,y=0,z=0)=>{
    const r=rotations[joint]||(rotations[joint]=[0,0,0]);
    r[0]+=x;r[1]+=y;r[2]+=z;
  };
  const a=u*TAU,wave=Math.sin(a),rise=1-Math.cos(a);
  const {crouch,stride,sway,breath}=style;
  let height=.923-.81*(1-Math.cos(crouch*.5)),offsetX=0,offsetZ=0;
  for(const side of ['L','R']){
    const s=side==='L'?1:-1;
    rotations['Thigh'+side]=[-crouch*.5-.17*s,0,.105*s];
    rotations['Shin'+side]=[crouch,0,0];
    rotations['Foot'+side]=[-crouch*.5+.17*s,.18*s,0];
  }
  if(state==='idle'){
    // A low abdominal breath leads the chest, then the wrists. Subtract the
    // starting sample so that every action can leave this same neutral pose.
    const lungs=wave+.18*Math.sin(a*2),chest=Math.sin(a-.53)+Math.sin(.53);
    const drift=Math.sin(a-.95)+Math.sin(.95);
    const look=pulse(u,.18,.37,.73)-.47*pulse(u,.55,.81,.98);
    height+=.0055*lungs;
    offsetX=sway*.54*rise*weight.lean;
    offsetZ=-breath*.41*rise;
    add('Hips',-.005*wave,-.014*wave,sway*.37*wave);
    add('Spine',-breath*.8*lungs,.015*drift,sway*.31*drift);
    add('Chest',-breath*chest,sway*.65*wave,-sway*.42*wave);
    add('Neck',.021*chest,weight.glance*look*.36,-.012*drift);
    add('Head',breath*.56*chest-.025*look,weight.glance*look*.64-.028*wave,look*weight.tilt);
    add('UpperArmL',-.031*chest,-sway*drift,breath*.96*chest);
    add('UpperArmR',-.021*lungs,sway*drift,-breath*chest);
    add('ForearmL',-.048*drift,.018*drift,-sway*wave);
    add('ForearmR',-.032*drift,-.016*chest,sway*wave);
    add('HandL',weight.wrist*.08*drift,-.062*lungs,weight.wrist*.044*wave);
    add('HandR',.029*chest,.04*drift,-.023*lungs);
  }else if(state==='walk'){
    const contact=Math.cos(a),passing=Math.sin(a-.24);
    const bounce=-Math.cos(2*a-.71);
    for(const side of ['L','R']){
      const s=side==='L'?1:-1,p=(u+(s===1?0:.5))%1;
      const swing=p<.54?0:Math.sin(Math.PI*(p-.54)/.46);
      const thigh=-s*stride*contact,knee=crouch*.68+style.knee*swing;
      rotations['Thigh'+side]=[thigh-knee*.58,0,s*.052];
      rotations['Shin'+side]=[knee,0,0];
      rotations['Foot'+side]=[-thigh-knee*.42+.21*swing,.1*s,0];
      // Contralateral arm swing, with the forearm trailing the upper arm.
      add('UpperArm'+side,s*weight.arm*Math.cos(a-.20),-s*.09*passing,s*(.075-.056*Math.cos(2*a)));
      add('Forearm'+side,s*weight.arm*.31*Math.cos(a-.87)-.096*swing,0,.045*wave);
      add('Hand'+side,-s*.092*passing,0,.058*wave);
    }
    // Distribute counter-rotation over the lumbar and thoracic spine, keeping
    // the gaze stable. Feet are solved in the facing frame after this layer.
    add('Hips',.019,-.54*style.stance.Hips[1]-.116*contact,.049*passing);
    add('Spine',.032+bounce*.019,-.34*style.stance.Spine[1]+.09*Math.cos(a-.27),sway*wave);
    add('Chest',.011-.028*bounce,-.48*style.stance.Chest[1]+.19*Math.cos(a-.32),-.064*passing);
    add('Neck',-.03+.019*Math.cos(2*a-.45),-.052*contact,-.022*wave);
    add('Head',-.026,-.48*style.stance.Head[1]-.096*Math.cos(a-.42),.018*wave);
    height=.868-crouch*.061+bounce*.023;
    offsetX=weight.step*passing;offsetZ=.019*Math.sin(a*2-.6);
  }else{
    const keys=state==='kick'?KICK_KEYS:style[state==='dead'?'death':state];
    const falling=state==='death'||state==='dead';
    if(keys){
      const p=sampleKeys(keys,u,falling);
      height+=p.height;
      for(const [joint,r] of Object.entries(p.rotations))add(joint,...r);
      if(!falling&&state!=='kick'){
        const bend=Math.sqrt(Math.max(0,-p.height)*5.5);
        for(const side of ['L','R']){
          add('Thigh'+side,-bend*.5);add('Shin'+side,bend);add('Foot'+side,-bend*.5);
        }
      }
    }
    if(state==='attack'){
      // The pelvis moves before the shoulder, with a small counter-shift on recovery.
      const load=pulse(u,0,.166,.342),drive=pulse(u,.172,.412,.862),recover=pulse(u,.53,.77,1);
      const wind=pulse(u,.02,.222,.405),follow=pulse(u,.29,.52,.95);
      offsetX=weight.drive*(-.054*load+.071*drive-.013*recover);
      offsetZ=weight.drive*(-.085*load+.134*drive-.016*recover);
      add('Hips',.034*drive,weight.drive*(-.172*load+.262*drive),.038*load-.037*drive);
      add('Neck',.068*wind-.063*drive,.129*wind-.17*follow);
      add('Head',.019*wind-.057*follow,.17*wind-.23*follow,.04*follow);
      add('HandR',-.11*wind+.108*follow,0,-.092*follow);
    }else if(state==='cast'){
      const gather=pulse(u,0,.205,.389),release=pulse(u,.211,.436,.92);
      offsetX=weight.castX*(release-.71*gather);offsetZ=weight.castZ*(release-.64*gather);
      add('Hips',.047*gather-.045*release,.12*gather-.112*release,.025*release);
      add('Neck',.067*gather-.037*release,-weight.castX*release);
      add('Head',.052*gather-.043*release);
    }else if(state==='hit'){
      const recoil=pulse(u,0,.178,.598),catchStep=pulse(u,.22,.49,.96);
      offsetZ=-.115*weight.drive*recoil+.03*catchStep;
      offsetX=weight.lean*(.061*recoil-.031*catchStep);
      add('Hips',-.056*recoil,.11*recoil-.072*catchStep);
      add('Neck',-.073*recoil+.065*catchStep,0,.03*catchStep);
    }else if(state==='kick'){
      const load=pulse(u,0,.247,.53),push=pulse(u,.216,.5,.81),plant=pulse(u,.5,.748,1);
      offsetX=.115*pulse(u,0,.36,.96);offsetZ=-.02*load+.112*push;
      add('Hips',0,.17*push-.1*load,-.047*load);
      add('Spine',-.085*push,0,weight.lean*.062*push);
      add('Chest',0,.18*load-.26*push);
      add('Head',.14*push,-.08*load+.09*push);
      add('UpperArmL',-.28*load+.22*push,0,(.28+.24*weight.arm)*push);
      add('UpperArmR',.19*load-.43*push,0,-.18*plant);
    }else if(state==='reach'||state==='search'){
      const search=state==='search',w=pulse(u,0,search?.42:.355,.975);
      const take=pulse(u,.25,.563,.85),bring=pulse(u,.44,.705,.956);
      const scan=search?pulse(u,.18,.34,.55)-pulse(u,.4,.614,.857):0;
      offsetX=w*weight.step*.76-.026*scan;offsetZ=.109*w-.041*bring;
      height-=(search?.231:.063)*w+.025*take;
      add('Hips',.094*w,-.153*w);
      add('Spine',(search?.32:.113)*w,-.107*take,-.046*scan);
      add('Chest',.056*w,-.14*w+.09*bring,-.074*w);
      add('Head',(search?.34:.146)*w-.105*bring,.24*scan+.173*w,.049*take);
      add('UpperArmL',-(search?.56:1.15)*w+.24*bring,-.26*w,-.19*w+.065*scan);
      add('ForearmL',(-.32-style.stance.ForearmL[0])*w-.58*bring,0,.1*take);
      add('HandL',-.31*w+.29*take,.45*w-.46*bring,-.25*scan);
      add('UpperArmR',.18*w-.1*bring,0,-.27*w);add('ForearmR',-.16*w);
    }else if(falling){
      const sink=smooth(u/.76),impact=pulse(u,.68,.805,.965);
      offsetX=-weight.lean*.12*sink;offsetZ=(id==='gravebinder'?.22:-.112)*sink;
      add('Neck',.106*sink-.083*impact,weight.glance*.55*sink);
      add('HandL',.24*sink,.26*impact);add('HandR',.13*sink,-.18*impact);
    }
  }
  return {rotations,height,offsetX,offsetZ};
}

// Absolute pose samples also drive the cloth in paused previews and replays.
// The collar stays pinned. The hem catches up after the planted foot or hand.
function mantlePose(name,t,phase,run,context) {
  const angle=t*TAU;
  const turn=context?.turn||0,lag=context?.secondary||0;
  let trail=0,swing=0,ripple=0,fold=0;
  if(name==='walk'||name==='charge'){
    trail=.26+.47*run+.10*Math.cos(2*angle-.9);
    swing=(.30+.34*run)*Math.sin(angle-.84);
    ripple=(.29+.30*run)*Math.sin(2*angle-1.25);
  }else if(name==='idle'){
    trail=.035*(1-Math.cos(angle));swing=.06*Math.sin(angle);
  }else if(['attack','cast','draw','channel','spin'].includes(name)){
    const wind=pulse(phase,0,.30,.52),follow=pulse(phase,.32,.56,.98);
    const direction=name==='cast'||name==='channel'?-1:1;
    trail=.12*wind+.59*follow;
    swing=direction*(-.32*wind+.82*follow);
    ripple=.42*pulse(phase,.45,.67,1);
  }else if(name==='death'||name==='dead'){
    fold=name==='dead'?1:smooth((t-.26)/.74);
    return [0,0,0,fold];
  }else if(name==='hit'||name==='kick'||name==='airborne'){
    const lift=pulse(t,.04,.54,1);
    trail=.56*lift;swing=(name==='hit'?-.44:.20)*lift;
    // The hem tucks in when the spine recoils toward it.
    if(name==='hit')fold=.48*pulse(t,.01,.20,.49);
  }
  if(name==='spin'){
    trail=.63+.11*Math.cos(angle*2);swing=.85+.26*Math.sin(angle*2);ripple=.55*Math.sin(angle*4);
  }
  if(name==='reach'||name==='search'){
    trail=.24*pulse(t,.03,.435,1);swing=.161*Math.sin(t*TAU);
  }
  return [trail+Math.abs(lag)*.65,swing-turn*.060,ripple,fold];
}

// Author local carry and follow-through in the hand's frame. The folded
// elbow and a heavy head lag the torso by different amounts.
function singleHand(category,state,t,id){
  const wand=category==='wand',small=category==='dagger';
  const club=category==='mace'||category==='axe';
  let tilt=wand?(id==='gravebinder'?1.29:1.04):small?1.97:2.15;
  let heading=wand?-.43:small?-.58:-.47;
  let roll=wand?.08:.19;
  if(state==='attack'){
    const load=pulse(t,0,club?.26:.225,.398);
    const contact=pulse(t,club?.263:.234,.407,.71);
    const cross=pulse(t,.375,club?.56:.529,.94);
    const carry=pulse(t,.572,.736,.987);
    tilt+=(wand?.21:small?.18:-.27)*load+(wand?1.87:.853)*contact;
    tilt+=(wand?.65:club?.77:.349)*cross-.17*carry;
    heading-=.34*load;
    heading+=(wand?.27:small?.1:.264)*contact+.569*cross;
    roll+=(club?.36:.13)*load-(small?.33:.54)*contact-.29*cross;
  }else if(state==='cast'){
    const draw=pulse(t,0,.207,.479),flare=pulse(t,.181,.417,.937);
    tilt-=.23*draw;tilt+=(wand?1.33:.62)*flare;
    heading-=.31*draw+.16*flare;roll+=.24*flare;
  }else if(state==='walk'){
    tilt-=.135*Math.cos(TAU*t-.18);
    heading+=.14*Math.sin(TAU*t);
  }else if(state==='hit'||state==='kick'||state==='reach'||state==='search'){
    const w=pulse(t,0,state==='hit'?.21:.429,1);
    tilt-=.24*w;heading-=.42*w;
  }
  return {socket:tilt,heading,roll};
}

// Weapon-aware corrections complement the class poses. Two-hand transforms are
// targets for the existing arm IK, so neither grip is approximated by a clip.
export function weaponMotionAt(id,state,t,family,twoHand,hasShield,bowCharge=1){
  const style=CLASS_ANIMATIONS[id],category=family?.split('_')[0],attack=state==='attack',cast=state==='cast',fall=state==='death'||state==='dead';
  const power=attack||cast?actionWeight(t):0,death=fall?smooth(state==='dead'?1:t):0;
  const melee=['sword','axe','mace','dagger'].includes(category),ranged=category==='bow'||category==='crossbow';
  const p=[0,-.16,.13],r=[0,0,0],extra={};
  const heavyEdge=twoHand&&['sword','axe','mace'].includes(category);
  if(!twoHand&&attack&&melee){
    const heavy=category==='axe'||category==='mace',stab=category==='dagger';
    const wind=pulse(t,0,.25,.398),push=pulse(t,.235,.407,.746);
    extra.UpperArmR=[heavy?-.227*wind:stab?.196*wind:0,stab?-.142*push:0,heavy?-.123*wind:0];
    extra.ForearmR=[heavy?-.196*wind:stab?.124*push:0,0,0];
  }
  const brace=state==='hit'?pulse(t,0,.154,.782):cast?pulse(t,0,.401,.917):0;
  const riposte=attack?pulse(t,.16,.489,.87):0;
  const shield=hasShield?{weight:1-death,
    upper:[-.301-.479*brace+.194*riposte,0,.244+.138*brace+.16*riposte],
    fore:-1.123-.213*brace+.26*riposte}:null;
  const spell=(cast||attack&&['wand','staff'].includes(category))&&!fall?power:0;
  const motion={position:p,rotation:r,extra,shield,draw:0,handDraw:0,reload:0,arrow:!attack||t<.4||t>.86,...singleHand(category,state,t,id),spell,cloth:style.cloth*(state==='walk'?1:power*.8),power};
  const restingPalm=id==='emberwitch'?.76:id==='gravebinder'?.48:.39;
  const open=cast?pulse(t,.18,.43,.96):state==='reach'||state==='search'?pulse(t,0,.31,.72):0;
  motion.point=state==='reach'?pulse(t,0,.411,.815):0;
  motion.palmL=twoHand||hasShield?0:lerp(restingPalm,1,open);
  motion.palmR=family?0:lerp(.425,.95,open)*(attack?1-power:1);
  if(heavyEdge){
    heavyWeaponMotion(motion,id,category==='mace'?'axe':category,state,t);
    if(category==='mace'){
      const drop=attack?pulse(t,.274,.456,.97):0;
      motion.rotation[0]+=.166*drop;
      motion.rotation[1]-=.33*drop;
      motion.position[0]+=.049*drop;
      motion.position[1]-=.076*drop;
    }
  }else if(twoHand&&['bow','crossbow','staff','spear'].includes(category)){
    // Author these grips in the facing frame, not the rotating chest frame.
    // The support hand belongs ahead of the torso; the rear shaft stays outside it.
    motion.rootSpace=true;
    motion.rootWeight=fall?1-smooth((state==='dead'?1:t)/.28):1;
    const advance=attack?smooth((t-.22)/.18)*(1-smooth((t-.46)/.38)):0;
    let hip,spine,chest;
    if(category==='bow'){
      // A tap can release during the lift. Sample the same height and tension
      // on both sides of that frame, even before the draw transition finishes.
      const aim=attack||cast?smooth(bowCharge/.30)*smooth(t/.22)*(1-smooth((t-.57)/.40)):0;
      p.splice(0,3,-.09,-.118,.324);r.splice(0,3,0,0,-.821+.791*aim);
      const gather=Math.min(smooth(bowCharge),smooth((t-.12)/.22));
      motion.draw=attack?gather*(1-smooth((t-.4)/.045)):cast?gather*(1-smooth((t-.60)/.32)):0;
      motion.bowAim=aim;
      motion.bowFollow=attack?gather*pulse(t,.40,.50,.81):0;
      motion.handDraw=attack?gather*(1-smooth((t-.46)/.31)):motion.draw;
      motion.palmR=.68*motion.bowFollow;
      motion.gripR=[-1.40-.55*aim+.18*motion.bowFollow,0,1.22-.80*aim];
      motion.gripL=[-.93-1.36*aim+.30*motion.handDraw,0,-.56-.44*aim+.32*motion.handDraw];
      // Facing-space guides keep both elbows on their own sides as the
      // shoulders open. The drawing elbow stays below the cheek.
      motion.poleR=[-1,.365-.36*aim-.185*motion.handDraw,.132-.432*motion.handDraw];
      motion.poleL=[.97,.49-.83*aim,.24];
      hip=-.199-.116*aim-.035*motion.handDraw;
      spine=-.10-.17*aim-.045*motion.handDraw;
      chest=-.253-.232*aim-.10*motion.handDraw;
    }else if(category==='crossbow'){
      const aim=attack||cast?smooth(t/.22)*(1-smooth((t-.64)/.36)):0;
      const recoil=attack?smooth((t-.4)/.04)*(1-smooth((t-.44)/.20)):0;
      p.splice(0,3,-.13,-.10+.145*aim,.285+.035*aim-.023*recoil);r.splice(0,3,.25*(1-aim)-.055*recoil,0,-.055);
      motion.gripR=[-.9,0,0];motion.gripL=[-1.1,0,.12];
      motion.poleR=[-1,-.55,-.25];motion.poleL=[.65,-1,.05];
      motion.draw=attack?1-smooth((t-.4)/.035)+smooth((t-.66)/.20):1;
      motion.reload=attack?smooth((t-.50)/.10)*(1-smooth((t-.84)/.14)):0;
      hip=-.16-.08*aim;spine=-.13-.05*aim;chest=-.23-.07*aim;
    }else if(category==='staff'){
      const wind=attack?pulse(t,0,.216,.399):0,thrust=attack?pulse(t,.212,.421,.863):0;
      const follow=attack?pulse(t,.348,.565,.921):0;
      const gather=cast?pulse(t,0,.219,.423):0,raise=cast?pulse(t,.202,.437,.959):0;
      p.splice(0,3,-.212-.041*wind-.026*gather+.057*follow+.048*raise,
        -.207+.125*wind+.063*thrust-.089*follow-.09*gather+.286*raise,
        .351+.036*wind+.093*thrust+.03*gather+.079*raise);
      r.splice(0,3,.31-.376*wind+.922*thrust+.125*follow+.56*gather-.38*raise,
        -.32*wind-.147*thrust+.24*follow-.18*gather+.23*raise,
        -.939+.38*wind+.39*thrust-.28*follow-.06*gather+.51*raise);
      hip=-.11-.147*wind-.076*thrust;spine=-.06+.035*raise-.061*gather;
      chest=-.19-.16*wind-.103*thrust+.146*follow-.07*gather+.09*raise;
      motion.gripR=[-.38,.24,1.4];motion.gripL=[-.38,-.38,-1.56];
      motion.poleL=[.99,-.77,-.26];motion.poleR=[-.87,-.61,-.31];
    }else{
      const pull=attack?pulse(t,0,.224,.395):0,follow=attack?pulse(t,.33,.56,.95):0;
      p.splice(0,3,-.222-.09*pull-.062*advance,-.168-.045*pull-.043*advance-.031*follow,
        .234-.046*pull+.033*advance);
      r.splice(0,3,.88+.586*power+.158*follow,-.136*pull-.10*advance,-.585+.37*advance);
      hip=-.16-.08*pull-.063*advance;spine=-.12-.04*power;chest=-.22-.126*pull-.037*advance;
      motion.gripR=[-.21,.34,1.3];motion.gripL=[-.28,-.24,-1.34];
      motion.poleL=[.91,-.77,-.21];motion.poleR=[-.87,-.61,-.31];
    }
    // The held object floats slightly behind the shoulders on a stride.
    // Keep the line of sight exact while aiming.
    if(state==='idle'||state==='walk'){
      const step=Math.sin(TAU*t),bounce=1-Math.cos(TAU*t*2);
      const travel=state==='walk'?1:.35;
      if(category==='bow'&&state==='walk')chest-=.122;
      p[0]+=.028*step*travel;p[1]+=(.024*step-.019*bounce)*travel;
      r[0]+=.051*step*travel;r[2]+=.064*step*travel;
    }
    if(state==='hit'||state==='kick'){
      const recoil=state==='hit'?pulse(t,0,.18,.66):pulse(t,0,.441,.915);
      p[1]+=.101*recoil;p[2]+=.018*recoil;r[2]-=.171*recoil;
    }
    const guardWeight=fall?1-smooth((state==='dead'?1:t)/.52):1;
    const poise=style.stance.Spine[0]*.5;
    motion.bodyWeight=guardWeight;
    motion.acting=ranged?.39*(1-power):.48;
    motion.body={Hips:[0,hip,0],Spine:[poise,spine,0],Chest:[0,chest,0],
      Neck:[0,0,0],Head:[-.035,-hip-spine-chest,0]};
  }
  return motion;
}

// The face, jaw and hair use the same absolute clock as the rest of the pose.
function expressionAt(id,pose,name,t,phase,drape){
  const film=pose.ex?.cinematic;
  const clock=film?.time??pose.ex?.animation?.elapsed??(name==='idle'?t*3:0);
  const offset={vanguard:.31,emberwitch:.77,gravebinder:1.16,wildkeeper:.62,veilranger:.18}[id];
  const cycle=((clock+offset)%3+3)%3;
  const shut=name==='dead'?1:name==='death'?smooth((t-.2)/.26):0;
  const exert=name==='hit'?pulse(t,0,.17,.48):name==='attack'||name==='cast'?pulse(phase,.10,.36,.73):0;
  const blink=Math.max(pulse(cycle,1.42,1.49,1.59),name==='hit'?exert:0,shut);
  const speaking=film?.conversation?(film.gesture||0)*(.56+.24*Math.sin(clock*24)+.2*Math.sin(clock*15)):0;
  return [blink,lerp(Math.max(speaking,exert*.49),.07,shut),exert,
    drape[1]*.85+drape[2]*.16,drape[0]+shut*.24];
}

// One cheap pose evaluation, including transitions, before solving the skeleton.
// Snapshots carry their own source pose; no AnimationMixer or renderer history.
export function sampleHumanoid(id,pose,equipment={},depth=0){
  const context=pose.ex?.animation,requested=pose.state==='run'?'walk':pose.state||'idle';
  const name=pose.ex?.airborne&&!['death','dead'].includes(requested)?'airborne':requested;
  const cycle=context?.phase??pose.ex?.walkPh??(pose.t||0)*TAU;
  const time=name==='walk'||name==='charge'?((cycle/TAU)%1+1)%1:name==='idle'?((pose.t||0)/3%1+1)%1:clamp(pose.t||0);
  const family=equipment.main?.family,category=family?.split('_')[0],gait=gaitProfile(id,null,context?.speed??pose.ex?.speed??(name==='walk'?3:name==='charge'?5:0),family);
  const charge=name==='draw'?time:name==='attack'?context?.drawCharge:undefined;
  const heldPhase=charge===undefined?null:.22+.16*smooth(charge);
  let source=name,phase=time;
  if(name==='draw'){source='attack';phase=heldPhase;}
  else if((category==='bow'||equipment.main?.modelId&&category==='crossbow')&&(name==='release'||name==='reload')){
    source='attack';
    phase=name==='release'?.395+.25*smooth(time):.53+.47*smooth(time);
  }
  else if(name==='channel'){source='cast';phase=.42+Math.sin((pose.t||0)*2)*.018;}
  else if(name==='airborne'){source='idle';phase=0;}
  else if(name==='charge'){source='walk';}
  else if(name==='spin'){source='attack';phase=.447-.067*Math.cos(time*TAU*2);}
  else phase=animationPhase(name,time,family,context?.releases);
  // The string can release immediately while the torso finishes the pose the player held.
  const releaseFromHold=category==='bow'&&name==='attack'&&heldPhase!==null&&context?.releases?.[0]===0;
  const bodyPhase=releaseFromHold?lerp(heldPhase,phase,smooth((phase-.4)/.18)):phase;
  const body=classPoseAt(id,source,bodyPhase),motion=weaponMotionAt(id,source,phase,family,!!equipment.main?.twoHand,!!equipment.off,charge);
  const add=(joint,x=0,y=0,z=0)=>{const r=body.rotations[joint]||(body.rotations[joint]=[0,0,0]);r[0]+=x;r[1]+=y;r[2]+=z;};
  for(const [joint,r] of Object.entries(motion.extra))add(joint,...r);
  if(motion.weightShift){
    body.offsetX+=motion.weightShift[0];body.height+=motion.weightShift[1];body.offsetZ+=motion.weightShift[2];
  }
  if(motion.body)for(const [joint,r] of Object.entries(motion.body)){
    const original=body.rotations[joint]||[0,0,0],guard=CLASS_ANIMATIONS[id].stance[joint]||[0,0,0];
    body.rotations[joint]=r.map((v,i)=>lerp(original[i],v+(original[i]-guard[i])*motion.acting,motion.bodyWeight));
  }
  if(category==='bow'||category==='crossbow'){
    if(source==='attack'||source==='cast')body.height=classPoseAt(id,'idle',0).height-.022*motion.power;
    // Draw into the rear foot and keep the bow arm steady through release.
    if(source==='attack'){body.offsetX*=.48;body.offsetZ=-.045*motion.handDraw;}
  }
  let feet=null;
  if(!['death','dead','airborne'].includes(name)){
    feet=context?.feet?.map(f=>({...f}))||gait.feet.map(f=>source==='walk'?footPath(time,gait,f):{...f,y:0,pitch:0,contact:true});
    if(source==='walk'){
      const run=gait.run,step=Math.sin(time*TAU),bounce=-Math.cos(time*TAU*2-.7);
      body.height-=run*(.024-.011*bounce);
      add('Spine',run*.129);add('Head',-run*.101,-.018*step);
      add('UpperArmL',run*.124*Math.cos(time*TAU));
      add('UpperArmR',-run*.124*Math.cos(time*TAU));
    }
  }
  if(name==='kick'){
    const wind=pulse(time,.026,.29,.5),drive=pulse(time,.248,.5,.788),plant=pulse(time,.528,.735,.963);
    const foot=feet.find(f=>f.id==='R');
    const extension=Math.max(.81,feet.find(f=>f.id==='L').z+.625);
    foot.z=lerp(foot.z+.152*wind+.22*plant,extension,drive);
    foot.y=.612*drive+.272*wind+.226*plant;
    foot.pitch=-.32*wind-.56*drive-.23*plant;
    foot.yaw*=1-.92*drive;foot.contact=wind+drive+plant<.001;
  }
  if(name==='reach'||name==='search'){
    // Keep two-handed grips solved and show searching through torso and head.
    const w=smooth(time/.38)*(1-smooth((time-.60)/.40));
    if(equipment.main?.twoHand){add('Spine',(name==='search'?.27:.12)*w);add('Head',.18*w);}
    motion.spell=0;
  }
  if(name==='draw'){
    motion.arrow=true;motion.power=1;motion.spell=0;
  }
  if(name==='channel'){
    const clock=pose.t||0,beat=Math.sin(clock*4.3),wave=Math.sin(clock*2.15-.43);
    motion.spell=.88+beat*.101;motion.power=1;
    add('HandL',beat*.139,0,.125*wave);add('ForearmL',wave*.103,0,-.075*beat);
    add('UpperArmR',-.097*wave,0,.092*beat);
    add('Chest',.018*wave,0,.028*beat);add('Head',-.043*beat,.066*wave);
    body.height+=.019*beat;body.offsetX+=.018*wave;
  }
  if(name==='charge'){
    const drive=Math.sin(time*TAU),rise=Math.cos(time*TAU*2);
    if(category==='bow')motion.position[2]+=.048;
    add('Spine',.21);add('Head',-.156+.027*rise);
    add('UpperArmL',-.31-.08*drive,0,.078);
    add('UpperArmR',.287-.148*drive,0,-.171);
    add('ForearmR',-.287+.123*drive);
    if(motion.shield){motion.shield.upper[0]-=.41;motion.shield.fore-=.21;}
    body.height-=.047;body.offsetZ+=.041;
  }
  if(name==='spin'){
    const turn=time*TAU*2,wind=Math.cos(turn),drive=Math.sin(turn);
    add('UpperArmL',-.18+.23*wind,0,.43+.17*drive);
    add('UpperArmR',-.214*wind,0,-.358);
    add('Head',.08*drive,-.136*wind);add('Hips',0,0,.065*drive);
    body.height-=.062-.046*drive;body.offsetX+=.046*wind;
    if(!equipment.main?.twoHand){motion.heading-=.58;motion.socket-=.22*drive;}
    for(const foot of feet){
      const s=foot.id==='R'?1:-1,step=Math.max(0,s*wind);
      foot.y+=.097*step*step;foot.pitch+=.246*step;foot.contact=foot.contact&&step<.06;
    }
  }
  if(name==='airborne'){
    // One knee leads take-off, the trailing foot curls back and both soles
    // rotate under the hips before the simulation reports a landing.
    const tuck=Math.sin(time*Math.PI),rise=pulse(time,0,.28,.79),land=smooth((time-.7)/.3);
    const reach=pulse(time,.29,.768,1);
    body.height=.891-.081*tuck+.022*rise;
    add('Spine',.13*tuck-.08*land,0,.043*rise);
    add('Chest',0,-.117*rise+.09*reach);
    add('Head',-.124*tuck+.054*land,.133*rise);
    add('UpperArmL',-.663*rise+.19*reach,0,.358*tuck);
    add('UpperArmR',.391*rise-.64*reach,0,-.396*tuck);
    add('ForearmL',.349*tuck);add('ForearmR',-.129*rise+.31*reach);
    body.rotations.ThighL=[-1.12*tuck-.26*land,.13*tuck,.12+.08*tuck];
    body.rotations.ThighR=[.19*rise-.379*reach-.26*land,-.1*tuck,-.118];
    body.rotations.ShinL=[1.22*tuck+.48*land,0,0];
    body.rotations.ShinR=[1.44*rise+.57*reach+.48*land,0,0];
    body.rotations.FootL=[.268*rise-.41*reach-.21*land,0,0];
    body.rotations.FootR=[.43*rise-.184*reach-.21*land,0,0];
  }
  const falling=name==='death'||name==='dead';
  if(context&&!falling){
    add('Spine',context.lean||0,0,-(context.turn||0)*.012);add('Chest',0,-(context.turn||0)*.018);
    add('Head',-(context.lean||0)*.6,(context.turn||0)*.013,(context.turn||0)*.008);
    body.height-=(context.landing||0)*.095;
    const reaction=context.reaction;
    if(reaction){const w=reaction.weight,dir=reaction.direction||0;add('Spine',-.12*Math.cos(dir)*w,0,.09*Math.sin(dir)*w);add('Head',-.06*w);if(reaction.kind==='block'){add('UpperArmL',-.25*w);motion.shield&&(motion.shield.fore-=.12*w);}}
  }
  const drape=mantlePose(name,time,phase,gait.run,context);
  const expression=expressionAt(id,pose,name,time,phase,drape);
  const result={body,motion,feet,name,time,phase,gait,drape,expression};
  if(name==='death'&&time<.41){
    // Brace through the initial recoil, then release both legs into the fall.
    result.plants=gait.feet.map(f=>({...f,y:0,pitch:0,contact:true}));
    result.release=smooth((time-.105)/.305);
  }
  const blend=context?.blend;
  if(blend&&blend.weight<1&&depth<6){
    const old=sampleHumanoid(id,blend.from,equipment,depth+1),w=blend.weight;
    result.from=old;result.blendWeight=w;
    // A live controller supplies ground contacts. When scrubbing standalone
    // poses, carry the old foot targets into the new stance with the torso.
    if(feet&&old.feet&&!context.feet)for(const foot of feet){
      const from=old.feet.find(f=>f.id===foot.id);
      if(from)for(const axis of ['x','y','z','pitch','yaw'])foot[axis]=lerp(from[axis]??0,foot[axis]??0,w);
    }
    for(let i=0;i<expression.length;i++)expression[i]=lerp(old.expression[i],expression[i],w);
    for(let i=0;i<drape.length;i++)drape[i]=lerp(old.drape[i],drape[i],w);
    for(const key of ['position','rotation'])motion[key]=motion[key].map((v,i)=>lerp(old.motion[key][i],v,w));
    if(motion.edgeRoll!==undefined){
      motion.edgeRoll=lerp(old.motion.edgeRoll,motion.edgeRoll,w);
      motion.heelTurn=lerp(old.motion.heelTurn,motion.heelTurn,w);
    }
    if(motion.bowAim!==undefined){
      motion.bowAim=lerp(old.motion.bowAim,motion.bowAim,w);
      motion.bowFollow=lerp(old.motion.bowFollow,motion.bowFollow,w);
    }
    for(const key of ['gripR','gripL','poleR','poleL'])if(motion[key])motion[key]=motion[key].map((v,i)=>lerp(old.motion[key][i],v,w));
    for(const key of ['point','socket','heading','roll','draw','handDraw','reload','power','spell','cloth','palmL','palmR'])motion[key]=lerp(old.motion[key],motion[key],w);
    if(motion.rootSpace)motion.rootWeight=lerp(old.motion.rootWeight,motion.rootWeight,w);
  }
  return gatherHuman(applyCinematicBody(result,pose.ex?.cinematic,id),pose.ex?.shiftBody);
}
