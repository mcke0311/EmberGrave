/* A clip is a function of the scene clock, including eye-line, prop contact,
   folded fingers and the recovery. Cuts, pauses and replay never advance it. */
const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x);};
const pulse=(t,a,b,c)=>ease((t-a)/(b-a))*(1-ease((t-b)/(c-b)));
export const CINEMATIC_CLIPS=Object.freeze(['watch','walk','kneel','grasp','examine','extract','unbind','strike','recoil','recover','offer','withdraw','ward','hesitate']);

// Reach, head tilt and tempo of the speaking hand.
const delivery={
  vanguard:[.91,.018,3.45],emberwitch:[1.15,-.066,4.16],gravebinder:[.84,.091,2.76],
  wildkeeper:[1.02,.037,3.07],veilranger:[.97,-.047,4.53]
};
export function cinematicMotion(c,id='vanguard'){
  const t=clamp(c?.u||0),kind=c?.clip||'watch',clock=c?.time??t;
  const [reach,tilt,tempo]=delivery[id],beat=Math.sin(clock*tempo),breath=Math.sin(clock*2.09);
  const rotations={},hands={},rot=(joint,x=0,y=0,z=0)=>rotations[joint]=[x,y,z];
  const arm=(side,shoulder,elbow,wrist=[0,0,0])=>{
    hands['UpperArm'+side]=shoulder;hands['Forearm'+side]=elbow;hands['Hand'+side]=wrist;
  };
  let crouch=0,dx=0,dz=0,trail=0,swing=0,planted=0,effort=0;
  let left=.29,right=.28,point=0,target=null,wrist=[-.8,.14,.08],contact=1;
  const stow=!!c?.conversation||!['walk','watch','hesitate'].includes(kind);
  const settle=ease(t/.25),out=ease((t-.74)/.26);
  // Let the hands fall naturally when a two-handed item is slung.
  if(stow){
    arm('L',[.017+.026*breath,0,.174],[-.25,.02,-.062],[-.07,.58,.04]);
    arm('R',[-.033,0,-.197],[-.267,.02,.052],[-.07,-.50,-.06]);
  }
  if(c?.conversation){
    const g=clamp(c.gesture||0),ask=(.64+.36*beat)*g,nod=Math.sin(clock*tempo*1.84+.54);
    const cue=pulse((clock*.32)%1,.14,.3,.72);
    rot('Hips',0,-.07*g,.025*breath);
    rot('Spine',-.012+.052*ask+.016*breath,.13*g,.014*beat);
    rot('Chest',.026*ask,-.079*ask,.031*g*beat);
    rot('Neck',.048*(1-g)*cue+.013*beat,.053*breath,-.024*ask);
    rot('Head',tilt+.048*g*nod-.041*g+.018*beat,-.065*breath+.08*ask,tilt*(1-ask));
    arm('L',[-.011-.137*g*cue,-.08,.194+.116*cue*g],[-.22-.504*g*cue,-.04,-.056],[-.049,.41,.066]);
    arm('R',[-.06-reach*(.245*g+.212*ask),-.09*g,-.183-.167*ask],
      [-.246-g*(.83+.19*beat),-.12*g,.053+.201*g],[-.12-.16*ask,-.45-.54*g,-.063+.165*beat*g]);
    left=.32+.312*g*cue;right=.32+.58*g;point=g*cue*(id==='gravebinder'||id==='vanguard'?.84:.41);
    swing=.063*ask;
  }else if(kind==='watch'){
    const look=pulse((clock*.21)%1,.07,.41,.91);
    rot('Head',-.036+tilt*.42+.017*beat,-.052+.157*look+.025*breath,tilt*look);
    rot('Chest',0,.035*look,-.009*beat);dx=.014*breath;
  }else if(kind==='walk'){
    const stride=(c.travel||0)/.68*Math.PI*2;
    rot('Head',-.05+.015*Math.cos(2*stride),.079*Math.sin(stride-.46));
    rot('Spine',-.045,0,.027*Math.cos(stride));trail=.083;
  }else if(['kneel','grasp','extract','unbind'].includes(kind)){
    const lower=kind==='kneel'?ease(t/.88):1;
    const take=kind==='grasp'?ease((t-.24)/.49):kind==='extract'?1:0;
    const lift=kind==='extract'?ease(t):0,twist=kind==='unbind'?Math.sin(Math.PI*t):0;
    const lean=lower*(1-lift*.79),brace=pulse(t,.067,.388,.85);
    planted=lean;crouch=.318*lean+.054*lift+.029*brace*lower;
    dx=.061*lean;dz=.098*lean-.035*lift;
    rot('Hips',.08*lean,.115*lean,-.071*lean);
    rot('Spine',.187*lean-.075*lift,.104*lean-.20*twist);
    rot('Chest',.085*lean,.126*lean+.24*twist,.045*lean);
    rot('Head',.226*lean+.133*lift+.026*beat,-.157*lean-.097*twist,tilt*lower);
    arm('L',[-.41*lower,.18,.319],[-.438*lower-.14,.10,-.274],[-.107,.43,.087]);
    arm('R',[-.963*lower,0,-.186],[-.453-.264*lift,.29,.355]);
    left=.56;right=.27+.58*lower-.805*take-.46*twist;
    wrist=[-.41-.72*lift,-.064-.65*twist,.063+.83*twist];contact=lower;
    effort=.46*brace*lower;trail=.216*lean;swing=.22*twist;
  }else if(kind==='examine'||kind==='offer'||kind==='withdraw'){
    const offering=kind==='offer',study=kind==='examine';
    const give=offering?ease(t):study?0:1-ease(t);
    const inspect=study?pulse(t,0,.46,1):0,turn=study?Math.sin(t*6.28):0;
    crouch=.035+.027*inspect+.032*give;dz=.089*give+.052*inspect;
    rot('Spine',.055+.063*give+.072*inspect,.169-.095*give);
    rot('Chest',.024,.083+.098*turn,-.033*inspect);
    rot('Head',.172+.14*inspect-.155*give-.096*out,-.107+.102*turn,tilt+.079*turn);
    arm('R',[-.93*reach,.17,-.224],[-.842+.53*give,.16,.163]);
    arm('L',[-.67-.34*give,-.028,.191],[-.69-.24*inspect,-.07,-.26]);
    target=[.098-.034*inspect,-.127-.07*(1-give)+.114*inspect,.307+.138*give];
    wrist=[-1.37+.15*turn,.04-.18*turn,.24+.63*turn];
    left=.81;right=study?.17+.22*inspect:.26+.63*give;trail=.116*give;
  }else if(kind==='strike'){
    const gather=ease(t/.38)*(1-ease((t-.38)/.22)),drive=pulse(t,.38,.6,1);
    const impact=pulse(t,.51,.605,.745);
    crouch=.048+.054*gather+.125*drive;dx=-.073*gather+.094*drive;dz=-.128*gather+.172*drive;
    rot('Hips',-.121*gather+.16*drive,-.35*gather+.32*drive);
    rot('Spine',-.22*gather+.261*drive,-.19*gather+.18*drive,.08*gather-.06*drive);
    rot('Chest',-.085*gather+.094*drive,-.29*gather+.274*drive,.043*impact);
    rot('Neck',.074*gather-.096*drive,.22*gather-.169*drive);
    rot('Head',.116*gather+.06*drive+.084*impact,.338*gather-.334*drive);
    arm('L',[-.53-.52*gather+.577*drive,.114,.381+.269*drive],[-.69+.36*gather,-.115,-.215]);
    arm('R',[-.861-1.693*gather-.51*drive,.11,-.38-.165*gather],[-.92+.684*drive,.062,.12]);
    wrist=[-1.47-1.17*gather,.08,.31*gather];left=.49+.34*gather;right=.012;
    effort=.36*gather+.92*impact;trail=.23*gather+.53*drive;swing=-.44*gather+.72*drive;
  }else if(kind==='recoil'||kind==='recover'){
    const hit=kind==='recoil'?1-ease(t/.72):0,settle=kind==='recover'?1-ease(t):ease(t);
    const catchStep=kind==='recover'?pulse(t,.06,.34,.87):pulse(t,.18,.46,.95);
    crouch=.11*settle+.141*hit+.077*catchStep;dz=-.159*hit-.043*settle;dx=.067*catchStep;
    rot('Spine',-.274*hit+.133*catchStep+.054*settle,-.147*hit,.071*hit);
    rot('Chest',-.08*hit+.055*catchStep,.09*settle);
    rot('Head',-.196*hit+.119*catchStep+.066*settle,.169*hit,tilt*catchStep);
    arm('L',[-.15-1.26*hit,0,.228+.52*hit],[-.24-.68*hit,-.071,-.212*hit]);
    arm('R',[-.28-1.03*hit,.079,-.23],[-.31-.37*hit,.22,.173]);
    right=.44+.54*hit;left=.311+.66*hit;effort=hit;
    wrist=[-.41-.786*hit,.071,.22];swing=.39*hit-.17*catchStep;
  }else if(kind==='ward'){
    const a=t*Math.PI*4,lift=Math.sin(a),circle=Math.cos(a);
    crouch=.087+.022*lift;dx=.037*circle;dz=.053;
    rot('Spine',.074+.023*lift,.105*circle,.022*lift);
    rot('Head',.092-.058*lift,-.116*circle,tilt);
    arm('L',[-1.163+.18*lift,-.142,.29],[-.577,-.11,-.166]);
    arm('R',[-1.18-.146*lift,.132,-.26],[-.39,.17,.23]);
    target=[.159-.13*circle,-.123-.191*lift,.371+.043*circle];
    left=.96;right=.96;point=.34;wrist=[-1.205-.42*lift,.31,-.421*circle];
    effort=.328+.136*circle;swing=.26*circle;trail=.22;
  }else if(kind==='hesitate'){
    const start=pulse(t,0,.28,.78),glance=pulse(t,.19,.47,.94);
    dx=-.046*glance;dz=-.083*start;crouch=.047*start;
    rot('Spine',-.102*start,.146*glance);
    rot('Head',-.083*start+.071*glance,.302*glance-.134*start,-.063*glance);
    rot('UpperArmL',-.23*start,0,.12*glance);rot('ForearmL',-.27*glance);
    swing=-.13*glance;
  }
  return {rotations,hands,crouch,dx,dz,trail,swing,planted,effort,stow,t,settle,out,
    left,right,point,target,wrist,contact};
}

export function applyCinematicBody(sample,c,id){
  if(!c)return sample;
  const acting=cinematicMotion(c,id),{body,motion}=sample;
  for(const [joint,delta]of Object.entries(acting.rotations)){
    const r=body.rotations[joint]||(body.rotations[joint]=[0,0,0]);
    for(let i=0;i<3;i++)r[i]+=delta[i];
  }
  // Once the prop is stowed the arms also work without a hand target, e.g.
  // in conversations. Only the contacting arm is constrained by a prop.
  if(acting.stow){
    Object.assign(body.rotations,acting.hands);
    motion.palmL=acting.left;motion.palmR=acting.right;motion.point=acting.point;
    motion.spell=0;motion.shield=null;motion.draw=0;motion.arrow=false;
  }
  body.height-=acting.crouch;body.offsetX+=acting.dx;body.offsetZ+=acting.dz;
  sample.cinematic=acting;
  const {expression,drape}=sample;
  drape[0]+=acting.trail;drape[1]+=acting.swing;
  if(c.clip==='recoil')drape[3]+=.61*acting.effort;
  if(c.clip==='strike')drape[3]+=.78*pulse(acting.t,.03,.365,.652);
  if(c.clip==='extract')drape[3]+=.46*pulse(acting.t,.16,.57,.94);
  expression[2]=Math.max(expression[2],acting.effort);
  expression[1]=Math.max(expression[1],.51*acting.effort);
  expression[3]+=.41*acting.swing;expression[4]+=.65*acting.trail;
  if(acting.planted&&sample.feet){
    const rear=sample.feet.find(f=>f.id==='R'),w=acting.planted;
    // Place the kneecap under the pelvis. The heel rolls up while the toe
    // tucks behind the knee, then takes the weight again on the way out.
    body.height+=(.529-body.height)*w;
    rear.x+=(body.offsetX-.147-rear.x)*w;
    rear.z+=(body.offsetZ-.349-rear.z)*w;
    rear.yaw+=(-.039-rear.yaw)*w;
    rear.pitch+=1.075*w;rear.y+=.051*Math.sin(Math.PI*w);
    rear.contact=w<.01||w>.99;
  }
  if(c.clip==='walk'&&sample.feet)cinematicFeet(sample.feet,c.travel||0,sample.gait.feet,sample.gait.width);
  return sample;
}
function cinematicFeet(feet,travel,bases,width=1){
  // Counter the distance travelled while each foot bears weight.
  for(const f of feet){
    const base=bases.find(b=>b.id===f.id),phase=((travel/(.68*width)+base.offset)%1+1)%1;
    const swing=Math.max(0,(phase-.5)*2),lift=Math.sin(swing*Math.PI);
    f.z=base.z+(phase<.5?.17-phase*.68:-.17+.34*ease(swing));
    f.y=lift*lift*.118;f.pitch=.26*lift*Math.cos(swing*Math.PI);f.contact=phase<.5;
  }
}

export function applyCinematicForm(sample,c,form){
  if(!c)return sample;
  const stone=form==='form_stone',wolf=form==='form_fang',biped=stone||form==='form_apex';
  const t=clamp(c.u||0),kind=c.clip,time=c.time??t,wave=Math.sin(time*2.62);
  const add=(j,x=0,y=0,z=0)=>{const r=sample.rot[j]||(sample.rot[j]=[0,0,0]);r[0]+=x;r[1]+=y;r[2]+=z;};
  const hand=(reach,up,side=1)=>{
    if(biped){
      add('Arm'+side,-reach-.64*up,-.275*side*reach,side*.23*up);
      add('Forearm'+side,-.62*up+.18*reach,side*.26*up,-side*.24*reach);
      add('Fist'+side,-.45*reach,side*.22*up,-side*.265*up);
    }else{
      const paw=sample.contacts?.find(f=>f.id===(side>0?'L0':'R0'));
      if(!paw)return;
      paw.y+=.21*up+.056*reach;paw.z+=.189*reach;paw.pitch-=.29*up;paw.contact=paw.y<.0005;
      sample.bodyPos[0]-=side*.079*up;
    }
  };
  let dip=0,raise=0,tilt=0,look=0,snarl=0,ears=0,tail=0;
  const wind=ease(t/.38)*(1-ease((t-.38)/.22)),strike=pulse(t,.38,.6,.987);
  if(c.conversation||kind==='watch'||kind==='hesitate'){
    const speaking=c.gesture||0,attend=kind==='hesitate'?pulse(t,0,.39,.92):0;
    tilt=.036*wave-.14*attend+.05*speaking*Math.sin(time*4.6);look=.09*wave+.26*attend;
    snarl=speaking*(.12+.08*Math.sin(time*19));ears=.18*wave-.34*attend;tail=.19*wave;
    if(speaking&&biped)hand(.41*speaking,(.286+.09*wave)*speaking);
    add('Torso',-.10*attend,.074*attend);sample.bodyPos[2]-=.08*attend;
  }else if(kind==='walk'){
    const stride=(c.travel||0)/.68*Math.PI*2;
    tilt=-.026+.019*Math.cos(stride*2);look=.06*Math.sin(stride);tail=-.21*Math.sin(stride);
    if(sample.contacts)cinematicFeet(sample.contacts,c.travel||0,sample.gait.feet);
  }else if(['kneel','grasp','extract','unbind'].includes(kind)){
    const low=kind==='kneel'?ease(t):kind==='extract'?1-ease(t):1;
    const take=kind==='grasp'?ease(t):kind==='extract'?1:0;
    const twist=kind==='unbind'?Math.sin(t*Math.PI):0;
    dip=.16*low+.036*take;tilt=.31*low-.112*take;look=-.21*twist;
    sample.bodyPos[2]+=.121*low;
    add('Torso',.215*low,.183*twist,.05*take);add('Neck',.112*low);
    hand(.58*low+.37*take,.26*low+.62*take+.15*twist);
    snarl=.122*take;tail=-.25*low;ears=.332*twist;
  }else if(kind==='strike'){
    dip=.084*wind+.139*strike;raise=.13*wind;
    sample.bodyPos[2]+=.181*strike-.134*wind;
    add('Torso',-.287*wind+.299*strike,-.31*wind+.32*strike);
    add('Neck',-.195*wind+.136*strike);
    hand(1.22*strike,1.14*wind+.321*strike);
    if(biped)add('Arm-1',.51*strike-.26*wind,0,-.36*strike);
    tilt=-.13*wind+.17*strike;look=.175*wind-.23*strike;
    snarl=.47*wind+.28*strike;ears=.37*strike;tail=.59*strike-.28*wind;
    sample.light+=1.145*strike;
  }else if(kind==='recoil'||kind==='recover'){
    const hit=kind==='recoil'?1-ease(t/.81):0,hold=kind==='recover'?1-ease(t):ease(t);
    dip=.118*hit+.065*hold;tilt=-.19*hit+.161*hold;look=.158*hit;
    add('Torso',-.256*hit+.119*hold);sample.bodyPos[2]-=.182*hit;
    hand(.11*hit,.72*hit,-1);ears=.59*hit;tail=-.36*hit;snarl=.33*hit;
  }else if(kind==='ward'){
    const phase=t*Math.PI*4,arc=Math.sin(phase);
    dip=.063+.041*arc;raise=.069;tilt=-.105-.088*arc;look=.195*Math.cos(phase);
    add('Torso',.087,-.11*arc);hand(.86,.584+.271*arc);
    if(biped)hand(.771,.679-.264*arc,-1);
    sample.light+=.783+.26*arc;tail=.32*arc;ears=-.13;snarl=.19;
  }else if(['offer','withdraw','examine'].includes(kind)){
    const study=kind==='examine'?pulse(t,0,.54,1):0;
    const give=kind==='offer'?ease(t):kind==='withdraw'?1-ease(t):0;
    dip=.031+.036*give;tilt=.23*study-.053*give;look=.136*study+.038*wave;
    sample.bodyPos[2]+=.075*give;hand(.32+.74*give,.352+.38*study);
    if(biped)hand(.27+.599*give,.382*study+.17,-1);
    ears=-.24*study;tail=.132*give;
  }
  sample.bodyPos[1]+=raise-dip*(biped?1:wolf?.48:.71);
  add('Head',tilt,look,-.27*look);
  if(!stone){
    add('Jaw',snarl);
    for(const s of [-1,1])add('Ear'+s,-ears,look*.48,-s*ears*.43);
    add('Tail',-.28*tail,tail);
  }
  return sample;
}
