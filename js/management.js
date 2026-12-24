/* Shared altar rules. Preview never rolls loot or changes the offering. */
"use strict";
const ForgeRecipes = (() => {
  const recipes = [
    {id:"glyph", act:1, name:"Reforge a glyph", needs:"3 identical glyphs",
      outcome:"Trade three matching glyphs for a different random glyph of the same rarity."},
    {id:"temper", act:1, name:"Temper equipment", gear:"Common gear", glyphs:1,
      outcome:"Turn common gear into enhanced gear with one or two random powers. Keep its sockets."},
    {id:"reweave", act:1, name:"Reweave a rare", gear:"Identified rare", glyphs:3,
      outcome:"Replace all rolled powers and the rare name. Sockets stay intact. The new rolls may be weaker."},
    {id:"precision", act:1, name:"Precision reforge", gear:"Identified rare", glyphs:1, price:Items.precisionCost,
      choose:"Property to reforge", outcome:"Reroll one property. The first choice locks the slot for future rerolls. Rolls may be lower and the cost rises each time."},
    {id:"potion", act:1, name:"Distill draughts", needs:"3 matching healing or aether draughts",
      outcome:"Three minor draughts make one full draught. Three full draughts make a Cinder Tonic. Keep any extras."},
    {id:"salvage", act:1, name:"Salvage gear", gear:"Enhanced or rare gear",
      outcome:"Destroy one identified item for random ordinary glyphs. Enhanced gear yields one, rare gear yields two. Remove any inlays first."},
    {id:"socket", act:2, name:"Cut a socket", gear:"Weapon, shield, helm or chest", glyphs:1, price:it=>100+15*it.ilvl,
      outcome:"Cut one empty socket without changing powers or inlays. The forge can cut two sockets in Act II, three in III and four in IV, up to the item's limit."},
    {id:"inlay", act:2, name:"Seat an inlay", gear:"Gear with an empty socket",
      outcome:"Set a glyph or jewel into the first empty socket. Match the order in the guide to complete a named combination."},
    {id:"extract", act:2, name:"Recover an inlay", gear:"Gear with an inlay", price:it=>50+5*it.ilvl,
      choose:"Inlay to recover", outcome:"Return the selected glyph or jewel intact. The socket stays open. Removing a glyph breaks its named combination."},
    {id:"elevate", act:3, name:"Elevate to rare", gear:"Enhanced gear", glyphs:2, price:it=>200+20*it.ilvl,
      outcome:"Keep your current powers and sockets. Gain two new random properties and a rare name."},
    {id:"shape", act:4, name:"Shape a glyph", glyphs:2, price:()=>250, choose:"Glyph to create",
      outcome:"Turn any two ordinary glyphs into the ordinary glyph of your choice."},
    {id:"masterwork", act:5, name:"Masterwork", gear:"Identified rare", glyphs:3, price:it=>500+50*it.ilvl,
      choose:"Bonus to add", outcome:"Once per rare, add a permanent property at its highest roll for this item level. Keep powers and sockets. Prevents salvage and full reweaving."},
  ];
  const upgrades={hp1:"hp2",mp1:"mp2",hp2:"rejuv",mp2:"rejuv"};
  const ordinary=Object.values(DATA.GLYPHS).filter(g=>!g.unique);
  const regularGlyph=it=>it.kind==="glyph"&&ordinary.some(g=>g.id===it.glyph);
  const get=id=>recipes.find(r=>r.id===id);

  // A pre-attuned waystone alone is not a visit. Use the campaign's existing
  // arrival ledger (including older saves and actual co-op arrivals).
  function tier(s) {
    return Math.max(1,DATA.ACTS.find(a=>a.zones.includes(s.map?.id))?.id||0,
      DATA.introProgress(s,s.flags?.partyScenes),s.unlockedDiff>0?5:1);
  }
  function unlockText(act){
    const names=act.id===2?"Cut sockets and manage inlays":recipes.find(r=>r.act===act.id).name;
    return "Forge "+act.rn+" unlocked · "+names;
  }
  const capacity=(it,level)=>Math.min(DATA.BASES[it.baseId]?.maxSockets||0,level);
  const statText=a=>(DATA.STAT_TEXT[a.stat]?.(a.val)||a.stat+" "+a.val)+(a.perLevel?" per Level":"");
  const inlayName=g=>g?.jewel?g.name:DATA.GLYPHS[g]?.name;

  function choices(id,it) {
    if(id==="shape")return ordinary.map(g=>({value:g.id,label:g.name}));
    if(!it?.identified)return [];
    if(id==="extract")return (it.sockets||[]).flatMap((g,i)=>inlayName(g)?[{value:i,label:(i+1)+" · "+inlayName(g)}]:[]);
    if(id==="precision")return it.affixes.map((a,i)=>({value:i,
      label:statText(a)+(it.precision?.index===i?" · locked slot":it.masterwork===i?" · masterwork":""),
      disabled:!Items.precisionPool(it,i).length}));
    if(id==="masterwork"&&it.rarity==="rare"&&it.masterwork==null){
      const options=[];
      for(const a of Items.forgePool(it)){
        const t=a.tiers.filter(t=>t.ilvl<=it.ilvl&&!t.mods).at(-1);
        const affix={stat:a.stat,val:t.max,...(a.perLevel?{perLevel:true}:{})};
        options.push({value:options.length,label:statText(affix),affix});
      }
      return options;
    }
    return [];
  }

  // Return the first reason a piece cannot be used, also used by the pack picker.
  function gearIssue(recipe,it,level) {
    if(!it||it.kind!=="gear"||!DATA.BASES[it.baseId])return recipe.gear;
    if(!it.identified)return "Identify the item first";
    if(it.uniqueId||it.setId||!["common","enhanced","rare"].includes(it.rarity))return "Unique and set gear is protected";
    switch(recipe.id){
      case "temper":if(it.rarity!=="common")return recipe.gear;break;
      case "salvage":
        if(it.rarity==="common")return recipe.gear;
        if(it.sockets?.some(Boolean))return "Recover all inlays before salvaging";
        if(it.precision||it.masterwork!=null)return "Precision and masterwork gear is protected";
        break;
      case "reweave":
        if(it.precision||it.masterwork!=null)return "This rare has a locked property";
        if(it.rarity!=="rare")return recipe.gear;break;
      case "precision":if(it.rarity!=="rare"||!it.affixes.length)return "Identified rare with properties";break;
      case "socket":
        if(it.combo)return "Recover an inlay to break the named combination first";
        if(!capacity(it,level))return "This type of gear cannot hold sockets";
        if((it.sockets?.length||0)>=capacity(it,level))return it.sockets.length<DATA.BASES[it.baseId].maxSockets?
          "Reach Act "+DATA.ACTS[level].rn+" for another socket":"Item is at its socket limit";
        break;
      case "inlay":if(!it.sockets?.includes(null))return recipe.gear;break;
      case "extract":if(!it.sockets?.some(Boolean))return recipe.gear;break;
      case "elevate":
        if(it.rarity!=="enhanced")return recipe.gear;
        if(new Set(Items.forgePool(it).map(a=>a.group||a.stat)).size<2)return "No room for two new properties";
        break;
      case "masterwork":
        if(it.rarity!=="rare")return recipe.gear;
        if(it.masterwork!=null)return "Already masterworked";
        break;
    }
    return "";
  }

  function evaluate(slots,id,{tier:level=1,gold=Infinity,choice}={}) {
    const recipe=get(id),items=slots.filter(Boolean),gear=items.filter(i=>i.kind==="gear"),it=gear[0];
    const glyphs=items.filter(i=>i.kind==="glyph"&&Object.hasOwn(DATA.GLYPHS,i.glyph));
    const pots=items.filter(i=>i.kind==="consumable"&&Object.hasOwn(upgrades,i.baseId));
    const total=pots.reduce((n,i)=>n+i.count,0),upgrade=upgrades[pots[0]?.baseId];
    const requirements=[];
    const need=(ok,text)=>requirements.push([!!ok,text]);
    if(!recipe)return {valid:false,requirements:[[false,"Unknown recipe"]]};
    if(level<recipe.act)need(false,"Reach Act "+DATA.ACTS[recipe.act-1].rn+" to unlock");
    const allowed=new Set();
    const accept=list=>list.forEach(item=>allowed.add(item));
    let inlay;
    if(recipe.gear){
      const issue=gearIssue(recipe,it,level);
      need(gear.length===1&&!issue,gear.length>1?"Choose only one piece of gear":issue||recipe.gear);
      accept(gear);
    }
    if(recipe.glyphs){
      const regular=glyphs.filter(regularGlyph);
      accept(regular);
      need(regular.length===recipe.glyphs,regular.length+" / "+recipe.glyphs+" ordinary glyph"+(recipe.glyphs===1?"":"s"));
    }else if(id==="glyph"){
      accept(glyphs);
      need(glyphs.length===3&&glyphs.every(g=>g.glyph===glyphs[0].glyph),"3 identical glyphs");
    }else if(id==="potion"){
      accept(pots);
      need(total>=3&&pots.every(i=>i.baseId===pots[0].baseId),total+" / 3 matching draughts");
    }else if(id==="inlay"){
      const gems=[...glyphs,...items.filter(i=>i.kind==="jewel")];
      accept(gems);
      need(gems.length===1,"1 glyph or jewel");
      inlay=gems[0];
    }
    const incompatible=allowed.size!==items.length||items.length>4;
    if(incompatible)need(false,"Remove extra or incompatible materials");
    const options=choices(id,it);
    const selected=choice===undefined?options.find(o=>!o.disabled):options.find(o=>!o.disabled&&o.value===choice);
    if(recipe.choose&&!selected&&(!recipe.gear||it))need(false,recipe.choose);
    const cost=recipe.price&&(!recipe.gear||it)?recipe.price(it):0;
    if(cost)need(gold>=cost,cost.toLocaleString()+" gold");
    return {valid:requirements.every(r=>r[0]),requirements,incompatible,items,gear,glyphs,inlay,pots,total,upgrade,cost,options,selected};
  }

  // Fill only from the pack. Rare materials are never picked implicitly, and
  // gear must be selected by the player before any glyphs are offered.
  function suggest(slots,id,pack) {
    const recipe=get(id),items=slots.filter(Boolean),free=4-items.length;
    const pool=pack.filter(it=>!items.includes(it));
    if(!free)return [];
    if(recipe.glyphs){
      if(items.some(it=>!regularGlyph(it)&&!(recipe.gear&&it.kind==="gear")))return [];
      const n=recipe.glyphs-items.filter(regularGlyph).length;
      return pool.filter(regularGlyph).slice(0,Math.max(0,Math.min(free,n)));
    }
    if(id!=="potion"&&id!=="glyph")return [];
    const potion=id==="potion";
    const allowed=it=>potion?it.kind==="consumable"&&Object.hasOwn(upgrades,it.baseId):regularGlyph(it);
    if(items.some(it=>!allowed(it)||it.baseId!==items[0].baseId))return [];
    const have=items.reduce((sum,it)=>sum+(it.count||1),0);
    for(const key of new Set(items.length?[items[0].baseId]:pool.filter(allowed).map(it=>it.baseId))){
      const matching=pool.filter(it=>allowed(it)&&it.baseId===key);
      if(potion)matching.sort((a,b)=>b.count-a.count);
      let n=have;
      const picked=[];
      for(const it of matching){
        if(n>=3||picked.length>=free)break;
        picked.push(it);n+=it.count||1;
      }
      if(n>=3)return picked;
    }
    return [];
  }

  // A check mark means the current offering can be finished from this pack.
  // Never move gear or socketables merely to preview a possible recipe.
  function canComplete(recipe,slots,p,level){
    if(level<recipe.act)return false;
    const items=slots.filter(Boolean),pack=p.inv.items;
    if(recipe.id==="inlay"&&!items.some(it=>it.kind==="jewel"||it.kind==="glyph")){
      const gem=pack.find(it=>it.kind==="jewel"||it.kind==="glyph");
      if(!gem)return false;
      items.push(gem);
    }else items.push(...suggest(items,recipe.id,pack));
    if(recipe.glyphs&&items.filter(regularGlyph).length!==recipe.glyphs)return false;
    const valid=offer=>evaluate(offer,recipe.id,{tier:level,gold:p.gold}).valid;
    if(recipe.id==="glyph"&&items.length<3){
      // Unique glyphs count for the indicator, never for automatic filling.
      for(const it of pack)if(it.kind==="glyph"&&it.rarity==="unique"){
        const matches=pack.filter(g=>g.glyph===it.glyph).slice(0,3-items.length);
        if(valid([...items,...matches]))return true;
      }
      return false;
    }
    if(!recipe.gear||items.some(it=>it.kind==="gear"))return valid(items);
    return pack.some(it=>it.kind==="gear"&&(!recipe.price||p.gold>=recipe.price(it))&&valid([...items,it]));
  }

  // The caller owns inventory removal and delivery. Resolve every condition
  // again here so a stale preview or a client-supplied price can never spend.
  function craft(slots,id,p,state,choice) {
    const check=evaluate(slots,id,{tier:tier(state),gold:p.gold,choice});
    if(!check.valid||get(id).choose&&choice===undefined)return null;
    const {gear:[it],glyphs,pots,total,upgrade,cost,selected}=check;
    let result=it,extras=[],detail;
    switch(id){
      case "precision":{
        const previous=statText(it.affixes[selected.value]);
        if(!Items.precisionReforge(it,selected.value))return null;
        detail=previous+" → "+statText(it.affixes[selected.value]);
        break;
      }
      case "glyph":result=Items.reforgeGlyph(glyphs[0]);break;
      case "temper":
      case "reweave":{
        const name=it.name;
        Items.rollAffixesOnto(it,id==="temper"?"enhanced":"rare");
        if(it.combo){it.preComboName=it.name;it.name=name;}
        it.identified=true;
        detail=[...it.affixes.map(statText),...it.procs.map(proc=>proc.label)].join(" · ");
        break;
      }
      case "potion":
        result=Items.makeConsumable(upgrade);
        for(let n=total-3;n>0;n-=10)extras.push(Items.makeConsumable(pots[0].baseId,Math.min(10,n)));
        break;
      case "salvage":
        result=Items.makeGlyph(U.pick(ordinary).id);
        if(it.rarity==="rare")extras.push(Items.makeGlyph(U.pick(ordinary).id));
        break;
      case "socket":
        (it.sockets||=[]).push(null);
        detail="Sockets · "+it.sockets.length+" of "+DATA.BASES[it.baseId].maxSockets;
        break;
      case "inlay":{
        const seated=Items.socketGlyph(it,check.inlay);
        if(!seated)return null;
        detail="Seated "+check.inlay.name+(seated.combo?" · Completed "+seated.combo.name:"");
        break;
      }
      case "extract":extras.push(Items.recoverSocket(it,selected.value));break;
      case "elevate":
        if(!Items.elevateRare(it))return null;
        detail="Gained "+it.affixes.slice(-2).map(statText).join(" · ");
        break;
      case "shape":result=Items.makeGlyph(selected.value);break;
      case "masterwork":
        it.masterwork=it.affixes.length;
        it.affixes.push(selected.affix);
        detail="Masterwork · "+selected.label;
        break;
      default:return null;
    }
    p.gold-=cost;
    return {result,extras,cost,detail};
  }
  function deliver(p,{result,extras,cost,detail},drop) {
    // Capture the actual result before stacking changes its quantity.
    const receipt={item:Game.serializeItem(result),cost,detail,overflow:false,
      extras:extras.map(it=>it.name+(it.count>1?" ×"+it.count:""))};
    if(result.kind==="gear")receipt.gearId=result._coopId||result.uid;
    for(const it of [result,...extras]){
      if(!Items.putBack(p.inv,it)){drop(it);receipt.overflow=true;}
    }
    return receipt;
  }
  return {recipes,get,tier,unlockText,evaluate,gearIssue,capacity,suggest,canComplete,craft,deliver,statText};
})();
