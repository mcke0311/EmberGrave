/* Portraits use front projection on a continuous cranium. Rows pass through
   the eye rims, mouth seam and chin so the features can close and open in 3D. */
import * as THREE from './vendor/three/three.module.min.js';
import {heraldryMap,wardrobeMap,tailorMap,swatch} from './character_finish3d.mjs?v=heraldry-1';
import {Sculpt,TAU,arc,mix,ease,bell,unit,dye,ink,gilt,enamel,sculptMaterial} from './character_sculpt3d.mjs';

const traits={
  vanguard:   {centre:182,eye:155,nose:249,lip:301,chin:405,span:135,width:1.01,jaw:1.15,brow:1.10,bridge:1.06,cheek:1.06,skin:'#ad6c50'},
  emberwitch: {centre:184,eye:167,nose:260,lip:309,chin:397,span:134,width:.96,jaw:.86,brow:.70,bridge:.85,cheek:1.04,skin:'#d99267'},
  gravebinder:{centre:181,eye:157,nose:262,lip:315,chin:405,span:135,width:.98,jaw:.92,brow:1.24,bridge:1.21,cheek:1.25,skin:'#ad9080'},
  wildkeeper: {centre:181,eye:151,nose:240,lip:288,chin:413,span:130,width:1.06,jaw:1.14,brow:1.14,bridge:1.03,cheek:1.11,skin:'#a06142'},
  veilranger: {centre:182,eye:167,nose:261,lip:313,chin:395,span:128,width:.97,jaw:.91,brow:.76,bridge:.78,cheek:1.12,skin:'#c78760'}
};

function sculptFace(head,id){
  const cut=traits[id],face=new Sculpt(),paint=dye('#fff8ef');
  // The depth of the eye socket, nose, cheek and jaw are independent of the
  // portrait. Behind the ears the cranium turns into the occipital bulge.
  const sections=[
    [-.117,.00001,.00001,.062],[-.115,.012,.023,.068],[-.106,.044,.052,.050],[-.096,.058,.071,.035],
    [-.080,.075,.087,.020],[-.066,.084,.094,.011],[-.057,.089,.098,.009],
    [-.052,.091,.100,.008],[-.049,.092,.100,.008],[-.048,.092,.100,.008],
    [-.045,.093,.100,.008],[-.039,.095,.102,.007],[-.030,.098,.104,.007],
    [-.021,.101,.105,.006],[-.015,.104,.107,.004],[-.010,.106,.107,.004],
    [-.003,.107,.108,.004],[.009,.109,.110,.003],[.020,.110,.111,.002],
    [.030,.110,.112,.002],[.034,.110,.112,.002],[.039,.110,.112,.002],
    [.045,.110,.112,.002],[.052,.110,.113,.002],[.056,.110,.113,.002],
    [.062,.110,.115,.002],[.073,.111,.115,.001],[.083,.112,.116,0],
    [.100,.112,.117,-.002],[.118,.111,.118,-.006],[.139,.104,.112,-.009],
    [.160,.092,.104,-.011],[.18,.069,.079,-.012],[.193,.042,.050,-.012],
    [.199,.001,.001,-.012]
  ];
  const eyeX=.043*cut.width,textureScale=cut.span/(2*eyeX);
  const uvY=y=>{
    const anchors=[[-.115,cut.chin+10],[-.105,cut.chin],[-.0485,cut.lip],[-.016,cut.nose],[.045,cut.eye],[.125,32],[.20,4]];
    let i=1;while(i<anchors.length-1&&y>anchors[i][0])i++;
    const [a,b]=anchors[i-1],[c,d]=anchors[i];
    return 1-(mix(b,d,(y-a)/(c-a))-3)/429;
  };
  // More azimuth samples in the facial mask than at the back of the skull.
  const mask=face.patch(64,sections.length-1,paint,(u,v,i,j)=>{
    const [y,w,d,zc]=sections[j],angle=(u-.5)*TAU,a=angle-.43*Math.sin(angle);
    const jaw=mix(cut.jaw,1,ease((y+.10)/.12)),cos=Math.cos(a),sin=Math.sin(a);
    const x=sin*w*cut.width*jaw,ax=Math.abs(x),front=Math.max(0,cos);
    const bump=(cx,cy,rx,ry)=>bell(ax,cx,rx)*bell(y,cy,ry);
    const cheek=.015*cut.cheek*bump(.068,.018,.031,.025)-.008*cut.cheek*bump(.077,-.030,.027,.031);
    const brow=.014*cut.brow*bump(.043,.065,.037,.014)-.013*bump(eyeX,.044,.027,.015);
    const nose=cut.bridge*(.020*bump(0,.014,.015,.042)+.019*bump(0,-.006,.019,.013)+.009*bump(.016,-.012,.009,.009));
    const lips=.007*bump(.008,-.044,.025,.006)+.008*bump(0,-.053,.024,.006)-.003*bump(0,-.0485,.032,.002);
    const chin=.012*cut.jaw*bump(0,-.087,.042,.019);
    const z=zc+(cos<0?d*cos:d*Math.pow(cos,.78))+(cheek+brow+nose+lips+chin)*front;
    // Compress the temple into the ear boundary, and sample the side of the
    // painted head around the back. Avoid projecting the eyes a second time.
    const sx=mix(Math.min(144,ax*textureScale),139+8*Math.sin(a*4),ease((.56-cos)/.56));
    const s=(cut.centre+Math.sign(sin)*sx-3)/349;
    const shade=(.52+.48*ease((cos+.54)/1.03))*(.74+.26*ease((y+.111)/.05));
    return [x,y,z,unit(s),uvY(y),shade];
  },true);
  const temple=new THREE.Color(cut.skin).toArray();
  for(let i=mask.first;i<mask.end;i++){
    const z=face.positions[i*3+2],k=ease((.067-z)/.053);
    face.finish[i*3+2]=1-k;
    for(let c=0;c<3;c++){
      const pigment=temple[c];
      face.colors[i*3+c]*=pigment/mix(pigment,1,k);
    }
  }
  // Join the lips with a dark, recessed strip exposed by the jaw shape.
  const mouthLeft=face.count;
  face.patch(16,2,ink('#351317'),(u,v)=>{
    const t=u*2-1;
    return [t*.033,-.0488+.0005*v,.105-.009*t*t,u,v,.53];
  });
  const mouthRight=face.count;
  for(const side of [-1,1]){
    const skin=ink(cut.skin);
    face.patch(16,7,skin,(u,v)=>{
      const a=u*TAU,r=v,edge=bell(r,.74,.17),p=Math.cos(a),shell=1+.28*p*r;
      return [side*(.108*cut.width+.002*r+.014*edge+.008*p*r),.017+.037*p*r,
        -.001+Math.sin(a)*.023*r*shell+.004*edge-.009*p*r,u,v,.41+.50*edge];
    },true);
    face.oval(skin,[side*.106*cut.width,.011,-.007],[.010,.029,.018],9,6,side*-.19);
    face.sweep(skin,[[.117,.009,.007,.005],[.124,.018,-.001,.004],[.126,.023,-.009,.003],
      [.127,.035,-.007,.002],[.126,.036,.004,.001]].map(([x,...p])=>[x*side*cut.width,...p]),6);
  }
  const shapes={
    blink(x,y,z,i){
      if(i>=mask.end||z<.067)return [0,0,0];
      const dx=(Math.abs(x)-eyeX)/.026,dy=y-.045;
      const w=ease((1.35-Math.abs(dx))/.64)*ease((.023-Math.abs(dy))/.014);
      return [0,(-.004+.002*dx-dy)*w,.003*w];
    },
    speak(x,y,z,i){
      if(i>=mouthRight)return [0,0,0];
      const corner=ease((.05-Math.abs(x))/.032),jaw=ease((-.046-y)/.042)*ease((z+.053)/.11);
      const lip=i>=mouthLeft?1-face.uv[i*2+1]:ease((-.048-y)/.001)*ease((z-.066)/.03);
      const open=Math.max(lip*corner,jaw);
      return [0,-.014*open,-.003*jaw];
    },
    scowl(x,y,z,i){
      if(i>=mask.end||z<.06)return [0,0,0];
      const weight=bell(y,.066,.013)*bell(Math.abs(x),.027,.035);
      return [0,-.006*weight,.003*weight];
    }
  };
  return face.mesh('Face',head,sculptMaterial(heraldryMap(id,true)),shapes);
}

function coiffure(parent,id,nape){
  const wild=id==='wildkeeper',witch=id==='emberwitch';
  const hair=new Sculpt(),pigment=dye(witch?'#ffe6d5':'#ebd7c4');
  const band=gilt(wild?'#b29965':'#d18a3c');
  const strand=(rows,stage=0,material=pigment,across=null)=>{
    const {first,end}=hair.sweep(material,rows,7,across);
    for(let i=first;i<end;i++){
      hair.uv[i*2]=.12+stage*.45+hair.uv[i*2]*.25;
      hair.uv[i*2+1]=.90-.74*hair.uv[i*2+1];
    }
  };
  if(!nape){
    hair.patch(36,10,pigment,(u,v)=>{
      const a=(u-.5)*TAU,front=Math.max(0,Math.cos(a));
      const edge=-.055+.187*ease(front*1.42)+.067*bell(Math.abs(a),1.51,.20)-.021*bell(a,.11,.18);
      const y=edge+(.221-edge)*v,swell=Math.sqrt(Math.max(.00001,1-(Math.max(0,y-.085)/.136)**2));
      const r=(.125+.003*Math.sin(12*a+v*4))*swell;
      return [r*Math.sin(a),y,-.012+(r+.008*swell)*Math.cos(a),.50+.40*Math.sin(a),.07+.85*v,.52+.55*v];
    },true);
    // Swept locks cross the crown in overlapping arcs. The hairline forms a
    // broad wave on the knight, a centre part on the witch and a mane on the druid.
    for(let j=-6;j<=6;j++){
      const f=j/6,s=Math.sign(j||1),k=Math.abs(f),h=witch?.022:wild?.015:.006;
      const part=witch?f*.56+Math.sin(f*1.65)*.38:f;
      const width=.021+.005*Math.cos(j*1.7);
      strand([
        [part*.090,.126-.027*k*k+.008*Math.sin(j),.103-.047*k*k,.008,.005,.56],
        [part*.102+(witch?s*.012:.013),.155+h-.036*k*k,.104-.061*k*k,width,.020,.93],
        [f*.119+(witch?0:.023),.199+h-.062*k*k,.060-.035*k*k,width+.005,.024,1.18],
        [f*.120,.212+h-.076*k*k,-.023,width+.004,.023,1.06],
        [f*.113,.171-.076*k*k,-.10+.036*k*k,width,.025,.96],
        [f*.095,.088-.066*k*k,-.136+.040*k*k,.013,.015,.77],
        [f*.083,.022-.068*k*k,-.121+.055*k*k,.0004,.001,.46]
      ],(j+6)/12);
    }
  }

  if(!nape)for(const s of [-1,1])for(let j=0;j<4;j++){
    strand([[s*(.05+j*.009),.167,.095-j*.012,.013],
      [s*(.087+j*.008),.144-j*.009,.083-j*.008,.020],
      [s*(.107+j*.006),.104-j*.004,.053-j*.009,.016],
      [s*(.105+j*.005),.060+j*.002,.044-j*.011,.012],
      [s*(.10+j*.004),.002+j*.011,.055-j*.013,.001]],j/5);
  }
  for(let i=0;i<15;i++){
    const a=1.79+2.70*i/14,tip=(wild?.212:witch?.256:.106)*(1-.46*Math.abs(Math.sin(a)));
    const rows=arc(5,t=>{
      const angle=a+.13*Math.sin(t*4+i*.5),r=.113+.019*Math.sin(t*3.4)+(wild?.026:witch?.014:-.011)*t;
      const radius=.0004+.033*(1-t**3);
      return [Math.sin(angle)*r,(nape?.058:.12)*(1-t)-t*(tip-.038+.023*Math.cos(i*2.15)),
        Math.cos(angle)*r-.027-.034*t*t,radius,radius*.63,.70+.25*Math.sin(t*Math.PI)];
    });
    strand(rows,i/15,pigment,[Math.cos(a),0,-Math.sin(a)]);
  }
  if(witch&&!nape){
    // Three interleaved strands, then a copper ferrule and a loose brush.
    for(let j=0;j<3;j++)strand(arc(32,t=>{
      const a=j*TAU/3+t*18,w=.045*(1-.47*t);
      return [-.052*t+w*Math.cos(a),.148-.54*t,-.14-.116*Math.sin(t*1.7)+.027*Math.sin(a),w*.71,w*.63,.97+.18*Math.sin(a)];
    }),j*.36);
    for(const y of [-.342,-.358,-.37])hair.oval(band,[-.051,y,-.25],[.049,.012,.047],10,4);
    for(let j=-2;j<=2;j++)strand([[-.05,-.37,-.25,.012],[-.053+j*.009,-.408,-.26,.017],[-.032+j*.019,-.477-j*.006,-.272,.001]],(j+2)/5);
    for(const s of [-1,1]){
      strand([[.026*s,.167,.097,.014],[.081*s,.143,.10,.025],[.111*s,.092,.076,.019],
        [.104*s,.027,.085,.013],[.112*s,-.041,.082,.009],[.09*s,-.115,.10,.0004]],s>0?.66:.14);
    }
  }
  if(wild){
    // Streaks from the painted moustache continue into the forked beard.
    for(let i=-7;i<=7;i++){
      const f=i/7,s=Math.sign(f||1),k=Math.abs(f);
      const grey=(i%3===0||k>.84)?dye('#fff2db',.956):pigment;
      const len=.15*(1-k*.76)+.017*Math.cos(i*2.27);
      strand([
        [f*.097,-.066+.043*k,.106-.062*k*k,.02,.011,.64],
        [f*.101,-.083+.028*k,.122-.065*k*k,.022,.018,.88],
        [f*.089+s*.006+Math.cos(i*4)*.009,-.10-len*.34,.137-.061*k*k,.021,.018,1.03],
        [f*.076+s*.016+Math.sin(i*4)*.008,-.104-len*.72,.156-.070*k*k,.014,.012,.79],
        [f*.057+s*.026,-.099-len,.143-.068*k*k,.0002,.001,.64]
      ],(i+7)/15,grey);
    }
    for(const s of [-1,1]){
      strand([[.009*s,-.028,.118,.010],[.048*s,-.037,.119,.019],[.073*s,-.066,.099,.014],[.085*s,-.11,.103,.001]],.54);
      for(const y of [-.102,-.112])hair.oval(band,[s*.086,y,.087],[.019,.006,.021],10,4);
    }
  }
  const hairMap=wardrobeMap(id);
  return hair.mesh(nape?'HairAtNape':'Hair',parent,sculptMaterial(hairMap),{
    sway:(x,y,z)=>{const w=ease((.018-y)/(witch?.46:.25));return [.061*w,.010*w,-.022*w];},
    trail:(x,y,z)=>{const w=ease((.045-y)/(witch?.53:.23));return [.014*w,.072*w,(z<0?-.119:.040)*w];}
  });
}

export function makeHood(headStyle,id,rank=-1){
  const grave=id==='gravebinder',cloth=new Sculpt(),trim=gilt(grave?'#bf975d':'#869eaa');
  const fabric=swatch(id,3,grave?'#fff7ed':'#f9ffff'),lining=ink(grave?'#291529':'#102329');
  // The aperture follows the brow and temple and rolls back under the jaw.
  const rim=a=>{
    const c=Math.max(0,Math.cos(a));
    return (grave?-.164:-.116)+(grave?.272:.217)*ease(c*1.39)+.029*bell(Math.abs(a),.55,.38);
  };
  function hood(u,v){
    const a=(u-.5)*TAU,front=Math.max(0,Math.cos(a)),f=Math.sin(a);
    const edge=rim(a),crown=(grave?.247:.236)+Math.max(0,rank)*.009;
    const y=mix(edge,crown,v),r=Math.sqrt(Math.max(.000001,1-(Math.max(0,y-.10)/(crown-.10))**2));
    const fold=.007*Math.cos(7*a+2*v)+.004*Math.sin(13*a-v);
    const x=f*(.156+fold)*r,z=Math.cos(a)*(.166+fold)*r-.009-(grave?.051:.126)*v*v+.046*front**8*(1-v)**3;
    return [x,y,z,.10+.34*(1+Math.sin(a*2)),.28+.68*v,.50+.51*v];
  }
  cloth.patch(48,14,fabric,hood,true);
  for(const [size,mat,dz] of [[.012,lining,0],[.004,trim,.011]]){
    cloth.cord(mat,arc(52,u=>{
      const [x,y,z]=hood(u,0),a=(u-.5)*TAU;
      return [x+dz*Math.sin(a),y,z+dz*Math.cos(a)];
    }),size);
  }
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      const t=.135+.047*j;
      cloth.sweep(grave?gilt('#d5bd94'):gilt('#719395'),arc(6,v=>{
        const [x,y,z]=hood(.5+s*(t+.035*v),v*.62);
        return [x+s*.006,y,z+.003,.0003+.006*Math.sin(v*Math.PI),.003];
      }),5);
    }
    cloth.oval(trim,[s*.135,.028,.084],[.009,.018,.011],8,4);
  }
  if(!grave){
    const mask=(u,v)=>{
      const a=(u-.5)*Math.PI,front=Math.cos(a),tip=front**8;
      return [.119*Math.sin(a),mix(-.134+.063*(1-tip),.013+.009*tip,v),
        .007+(.112+.034*tip+.012*Math.sin(v*Math.PI))*front,.14+.72*u,.16+.71*v,.54+.45*v];
    };
    cloth.patch(24,7,fabric,mask);
    if(rank>=2)for(const s of [-1,1])for(let i=0;i<rank;i++){
      cloth.sweep(trim,arc(7,t=>{
        const [x,y,z]=mask(.5+s*(.025+.037*i+.045*t),.07+.89*t);
        return [x,y,z+.003,.0004+.0038*Math.sin(t*Math.PI)];
      }),6);
    }
    for(const v of [0,1])cloth.cord(trim,arc(22,u=>mask(u,v).slice(0,3)),.004);
    for(const s of [-1,1])for(let j=0;j<3;j++){
      cloth.cord(lining,arc(6,t=>mask(.5+s*(.045+t*.35),.63-j*.18+t*.15).slice(0,3).map((v,i)=>i===2?v+.003:v)),.0034,5);
    }
  }else{
    cloth.sweep(trim,[[0,.143,.157,.006],[0,.109,.198,.017],[0,.084,.186,.0005]],5);
    cloth.oval(enamel('#46b495',.48),[0,.112,.212],[.008,.013,.006],8,5);
  }
  const clothMat=sculptMaterial(tailorMap());clothMat.userData.tailored=id;
  cloth.mesh('Cowl',headStyle,clothMat);
}

function diadem(parent,id){
  const art=new Sculpt(),gold=gilt('#e0ae58'),horn=ink('#dabc87',.06,.57);
  for(const s of [-1,1]){
    const mirror=rows=>rows.map(([x,...p])=>[x*s,...p]);
    if(id==='wildkeeper'){
      art.sweep(horn,mirror([[.089,.133,-.018,.032,.032,.38],[.13,.193,-.056,.029,.026,.46],
        [.199,.24,-.085,.025,.021,.74],[.262,.285,-.102,.021],[.296,.333,-.110,.018],
        [.308,.397,-.113,.013],[.296,.448,-.104,.007],[.282,.472,-.09,.0003]]),9);
      for(const rows of [
        [[.144,.209,-.064,.021],[.156,.259,-.021,.015],[.138,.304,.009,.009],[.105,.327,.034,.0002]],
        [[.219,.25,-.089,.017],[.255,.262,-.049,.013],[.302,.293,.005,.006],[.317,.329,.035,.0003]],
        [[.289,.33,-.106,.014],[.252,.36,-.066,.011],[.227,.396,-.046,.006],[.228,.428,-.026,.0002]],
      ])art.sweep(horn,mirror(rows));
      for(let j=0;j<3;j++)art.oval(gold,[s*(.109+.009*j),.16+.013*j,-.036-.007*j],[.036,.009,.035],10,4,-s*.55);
    }else{
      for(let j=0;j<3;j++){
        const h=.15+.018*j;
        art.sweep(gold,mirror([[.022*j,.107+j*.005,.129,.006],[.034+j*.023,h-.016,.125-j*.013,.009],
          [.047+.028*j,h+.01,.108-j*.013,.005],[.05+.031*j,h+.038,.094-j*.013,.0001]]),6);
      }
      art.oval(gold,[s*.122,-.011,.028],[.012,.031,.012],10,5);
    }
  }
  art.cord(gold,arc(32,t=>[.128*Math.sin(TAU*t),.121-.02*Math.cos(2*TAU*t),.133*Math.cos(TAU*t)]),.007);
  art.oval(gold,[0,.104,.139],[.020,.030,.009],10,4);
  art.oval(enamel(id==='wildkeeper'?'#61ba84':'#fa481e',.6),[0,.104,.148],[.013,.022,.008],8,4);
  art.mesh(id==='wildkeeper'?'Stag crown':'Ember circlet',parent);
}

export function neckline(neck,id){
  const m=new Sculpt(),skin=id==='veilranger'?ink('#242d31'):dye('#dbbaa6',.84);
  m.loft(skin,[[-.092,.107,.096,0,0,.44],[-.057,.087,.081,0,0,.57],
    [-.026,.068,.066,-.012,0,.48],[.025,.062,.057,-.011,0,.51],
    [.066,.069,.073,-.018,0,.34],[.096,.064,.042,-.011,0,.28]],24,(p,a,v)=>{
      const tendon=bell(Math.abs(a),.46+.81*v,.18);
      p[2]+=.005*tendon;
      p[5]*=.64+.32*tendon+.21*Math.cos(a);
      return p;
    });
  return m.mesh('Neckline',neck,sculptMaterial(wardrobeMap(id,6)));
}

export function buildPortrait(head,id,headStyle){
  const face=sculptFace(head,id),hooded=id==='gravebinder'||id==='veilranger';
  const hair=[coiffure(head,id,false),coiffure(head,id,true)];
  if(hooded)makeHood(headStyle,id);
  if(id==='emberwitch'||id==='wildkeeper')diadem(headStyle,id);
  function dress(item,open){
    headStyle.visible=!item;
    const nape=item&&!open&&(id==='wildkeeper'||id==='vanguard'&&['light','mail'].includes(item.family));
    hair[0].visible=!!(!item&&!hooded||open||item&&!item.modelId&&id==='emberwitch');
    hair[1].visible=!!(nape&&!item.modelId);
  }
  function animate(expression){
    const [blink,speak,scowl,sway,trail]=expression;
    face.morphTargetInfluences[0]=blink;face.morphTargetInfluences[1]=speak;face.morphTargetInfluences[2]=scowl;
    for(const h of hair){h.morphTargetInfluences[0]=sway;h.morphTargetInfluences[1]=trail;}
  }
  return {face,dress,animate};
}
