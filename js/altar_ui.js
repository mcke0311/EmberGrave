/* The two town altars use the same panels on pointer and touch devices.
   Only the standalone game owns items here. Party offers live on the host. */
"use strict";
const AltarUI=(()=>{
  const party=()=>InventoryActions.active;
  const visible=kind=>UI.openPanels().center===kind;
  const element=(tag,cls,text)=>{
    const node=document.createElement(tag);
    node.className=cls;
    if(text!=null)node.textContent=text;
    return node;
  };
  function button(label,fn,cls="manage-button"){
    const b=element("button",cls,label);
    b.type="button";b.onclick=fn;
    return b;
  }
  const name=it=>it.identified?it.name:"Unidentified "+it.baseName;
  const roman=n=>DATA.ACTS[n-1].rn;
  const blank=()=>[null,null,null,null];
  let slots=blank(),recipeId,choice,explicit,receipt,confirming,hero;
  const offering=()=>party()?Game.state.player.management?.offer||blank():slots;

  function openForge(panel){
    hero=Game.state.player;
    slots=blank();explicit=false;choice=undefined;receipt=confirming=null;
    recipeId="temper";
    panel.append(element("div","forge-body"));
    renderForge();
  }
  function forgeHeld(p){
    if(!party()&&visible("forge")&&hero===p)return [...slots,UI.cursorItem].filter(Boolean);
  }
  function returnItems(){
    if(party())return InventoryActions.submit({type:"returnManagement"});
    if(hero&&hero===Game.state?.player){
      let overflow=false;
      for(const it of slots)if(it&&!Items.putBack(hero.inv,it)){
        Game.dropAtFeet(it,hero,true);overflow=true;
      }
      if(overflow)UI.msg("Your pack is full. Collect the remaining materials at your feet.");
      hero.computeStats();
    }
    slots=blank();
  }
  function closeForge(){
    if(!party())returnItems();
    hero=receipt=confirming=null;
  }
  function resetOffering(){
    choice=undefined;confirming=receipt=null;
    returnItems();
    if(!party()){UI.refreshGrids();UI.refreshHUD();}
  }
  function addFromPack(items){
    if(UI.cursorItem||!items.length)return;
    const p=Game.state.player;
    if(items.some(it=>!p.inv.items.includes(it))||items.length>offering().filter(it=>!it).length)return;
    receipt=confirming=null;
    if(items.some(it=>it.kind==="gear"))choice=undefined;
    if(party())return InventoryActions.submit({type:"offerPack",items:items.map(it=>it._coopId)});
    for(const it of items){
      Items.remove(p.inv,it);
      slots[slots.indexOf(null)]=it;
    }
    Sfx.play("pickup",items[0]);
    UI.refreshGrids();
  }
  function slotClick(i){
    const old=offering()[i],held=UI.cursorItem;
    if(!old&&!held){
      const picker=document.getElementById("forgePack");
      if(picker&&!picker.disabled){
        picker.focus();
        try{picker.showPicker?.();}catch{} // Inline select remains keyboard accessible.
      }else if(typeof MobileControls!=="undefined"&&MobileControls.enabled)MobileWorkspace.select("right");
      else document.getElementById("inventorySearch")?.focus();
      return;
    }
    UI.hideTooltip();receipt=confirming=null;
    if(held?.kind==="gear"||old?.kind==="gear")choice=undefined;
    if(party())return InventoryActions.submit({type:"offer",slot:i,itemId:held?._coopId||null,expectedId:old?._coopId||null});
    slots[i]=held||null;
    UI.setCursorItem(old);
    Sfx.play("pickup",old||held);
    renderForge();
  }

  function chooseRecipe(id){
    explicit=true;recipeId=id;choice=undefined;receipt=confirming=null;
    renderForge(true);
  }
  function forgeReceipt(info){
    const item=Game.reviveItem(info.item);
    if(info.overflow)UI.msg("Your pack is full. Collect the overflow at your feet.");
    if(!visible("forge")){
      UI.msg("Forged · "+name(item),Items.RARITY_COLOR[item.rarity]);
      return;
    }
    receipt={...info,item};choice=undefined;confirming=null;
    renderForge(true);
  }
  function strike(){
    if(UI.cursorItem||!visible("forge"))return;
    const p=Game.state.player,items=offering().filter(Boolean);
    const check=ForgeRecipes.evaluate(items,recipeId,{tier:ForgeRecipes.tier(Game.state),gold:p.gold,choice});
    if(!check.valid)return;
    const value=check.selected?.value;
    if(recipeId==="salvage"||recipeId==="glyph"&&check.glyphs[0].rarity==="unique"||recipeId==="masterwork"){
      const key=JSON.stringify([recipeId,value,...items.map(it=>it._coopId||it.uid)]);
      if(key!==confirming){confirming=key;renderForge();return;}
    }
    confirming=null;
    if(party())return InventoryActions.submit({type:"craft",recipe:recipeId,items:items.map(it=>it._coopId),
      ...(recipeId==="precision"?{affixIndex:value}:{choice:value})});
    const made=ForgeRecipes.craft(items,recipeId,p,Game.state,value);
    if(!made)return;
    slots=blank();
    const info=ForgeRecipes.deliver(p,made,it=>Game.dropAtFeet(it,p,true));
    p.computeStats();
    Game.saveGame();
    Sfx.play("forge");Game.addNova(p.x,p.y,1.2,"#ff9c50");
    UI.refreshGrids();UI.refreshHUD();forgeReceipt(info);
  }

  function offeringRow(recipe,items){
    const row=element("div","");row.id="forgeRow";
    const hints=recipe.gear?["Gear"]:[];
    for(let n=0;n<(recipe.id==="glyph"?3:recipe.glyphs||0);n++)hints.push("Glyph");
    if(recipe.id==="potion")hints.push("Draught");
    if(recipe.id==="inlay")hints.push("Inlay");
    // Manual offerings may be placed in any order.
    for(const it of items.filter(Boolean)){
      const kind=it.kind==="gear"?"Gear":it.kind==="consumable"?"Draught":recipe.id==="inlay"?"Inlay":"Glyph";
      const i=hints.indexOf(kind);if(i!==-1)hints.splice(i,1);
    }
    items.forEach((it,i)=>{
      const slot=button("",()=>slotClick(i),"fslot");
      slot.id="forgeSlot"+i;
      const hint=it?null:hints.shift();
      slot.setAttribute("aria-label",it?"Lift "+name(it):"Material slot "+(i+1)+(hint?" · "+hint:""));
      if(it){
        slot.style.setProperty("--rarity",Items.RARITY_COLOR[it.rarity]);
        slot.onfocus=()=>{if(slot.matches(":focus-visible"))slot.onmouseenter();};
        slot.onblur=UI.hideTooltip;
        slot.append(SpriteAssets.itemIcon(it));
        if(it.count>1)slot.append(element("span","stk",it.count));
        slot.onmouseenter=()=>{const r=slot.getBoundingClientRect();UI.showItemTooltip(it,r.right,r.top);};
        slot.onmouseleave=UI.hideTooltip;
      }else slot.append(element("span",hint?"slot-label":"slot-spare",hint||"·"));
      row.append(slot);
    });
    return row;
  }

  function packControls(recipe,check,level,p){
    const bar=element("div","forge-pick");
    const pick=element("select","forge-select");pick.id="forgePack";pick.setAttribute("aria-label","Add from pack");
    const wantGear=recipe.gear&&!check.gear.length;
    const inlay=recipe.id==="inlay",potion=recipe.id==="potion",triple=recipe.id==="glyph";
    const numGlyphs=triple?3:recipe.glyphs||0;
    if(!wantGear&&(inlay?check.inlay:potion?check.total>=3:check.glyphs.length>=numGlyphs))return bar;
    const candidates=p.inv.items.filter(it=>wantGear?it.kind==="gear":potion?it.kind==="consumable"&&it.belt:
      it.kind==="glyph"||inlay&&it.kind==="jewel");
    const kind=wantGear?"gear":potion?"draughts":inlay?"an inlay":"glyphs";
    const prompt=element("option","","Add "+kind+" from pack…");
    prompt.value="";prompt.disabled=true;pick.append(prompt);
    let available=0;
    for(const [i,it] of candidates.entries()){
      const issue=wantGear?ForgeRecipes.gearIssue(recipe,it,level):
        !inlay&&!triple&&it.kind==="glyph"&&it.rarity==="unique"?"Unique glyph":
        triple&&check.glyphs.length&&it.glyph!==check.glyphs[0].glyph?"Does not match":
        potion&&check.pots.length&&it.baseId!==check.pots[0].baseId?"Does not match":
        it.baseId==="rejuv"?"Highest grade":"";
      const label=name(it)+(it.count>1?" ×"+it.count:"")+(wantGear?" · "+it.rarity+" · Lv "+it.ilvl:"");
      const opt=element("option","",label+(issue?" ("+issue+")":""));
      opt.value=i;opt.disabled=!!issue;
      pick.append(opt);
      if(!issue)available++;
    }
    if(!available)prompt.textContent="No eligible "+(inlay&&!wantGear?"inlays":kind)+" in pack";
    pick.value="";
    pick.disabled=!!UI.cursorItem||check.items.length===4||!candidates.length;
    pick.onchange=()=>{if(pick.value!=="")addFromPack([candidates[+pick.value]]);};
    bar.append(pick);
    if(!wantGear&&!inlay){
      const fill=ForgeRecipes.suggest(check.items,recipe.id,p.inv.items);
      const auto=button("Fill from pack",()=>addFromPack(fill));
      auto.id="forgeFill";auto.disabled=!fill.length||!!UI.cursorItem;
      bar.append(auto);
    }
    return bar;
  }

  function recipeBook(level,p){
    const nav=element("nav","forge-book");nav.setAttribute("aria-label","Forge recipes");
    const rank=element("div","forge-rank");
    rank.append(element("span","","Forge rank"));
    for(const a of DATA.ACTS)rank.append(element("span",a.id<=level?"lit":"",a.rn));
    rank.setAttribute("aria-label","Forge rank "+roman(level)+" of V");nav.append(rank);
    const list=element("div","recipe-list");
    for(const r of ForgeRecipes.recipes){
      const b=button("",()=>chooseRecipe(r.id),"recipe-choice");
      b.id="recipe-"+r.id;
      b.classList.toggle("selected",r.id===recipeId);
      b.classList.toggle("locked",r.act>level);
      const ready=!UI.cursorItem&&ForgeRecipes.canComplete(r,offering(),p,level);
      b.classList.toggle("craftable",ready);
      if(ready)b.title="You have the materials and gold for this recipe.";
      b.setAttribute("aria-pressed",String(r.id===recipeId));
      b.setAttribute("aria-label",r.name+" · "+(r.act>level?"Unlocks in ":"")+"Act "+roman(r.act)+(ready?" · Ready to craft":""));
      b.append(element("strong","",r.name),element("small","",roman(r.act)));list.append(b);
    }
    nav.append(list);return nav;
  }
  function glyphGuide(){
    const guide=element("details","forge-guide");
    guide.append(element("summary","","Named glyph combinations"));
    guide.append(element("p","","Fill every socket in the order shown."));
    for(const c of DATA.GLYPH_COMBOS){
      const line=element("div","");
      line.append(element("strong","",c.name+" · "+(c.side==="wpn"?"Weapon":"Armor")),
        element("span","",c.glyphs.map(k=>DATA.GLYPHS[k].name.replace("Glyph of ","")).join(" → ")),
        element("small","",Object.entries(c.stats).map(([stat,val])=>ForgeRecipes.statText({stat,val})).join(" · ")));
      guide.append(line);
    }
    return guide;
  }
  function inspect(item,title){
    const details=element("details","forge-guide");
    details.append(element("summary","",title));
    const stats=Items.statLines(item).filter(line=>!line.t.includes("cursor"));
    if(item.kind==="gear")details.append(element("span","",item.baseName+" · "+item.rarity+" · Item level "+item.ilvl));
    for(const line of stats)details.append(element("span","",line.t));
    return details;
  }
  const effects=stats=>Object.entries(stats).map(([stat,val])=>ForgeRecipes.statText({stat,val})).join(", ");
  function inlayPreview(it,gem){
    const copy={...it,sockets:it.sockets.slice()};
    const {combo}=Items.socketGlyph(copy,gem);
    const bonus=gem.kind==="jewel"?gem.affixes.map(ForgeRecipes.statText).join(", "):
      effects(DATA.GLYPHS[gem.glyph][it.slot==="main"?"wpn":"arm"]);
    return "Socket "+(it.sockets.indexOf(null)+1)+" · "+name(gem)+" · "+bonus+
      (combo?" · Completes "+combo.name+" ("+effects(combo.stats)+")":"");
  }
  // Resolve the gear by identity every time. An identically named item,
  // a dropped result or a stale party snapshot must never be substituted.
  function continueWithGear(panel,level){
    const id=receipt.gearId;
    if(id==null||offering().some(Boolean)||UI.cursorItem)return;
    const find=()=>Game.state.player.inv.items.find(it=>(it._coopId||it.uid)===id);
    const it=find();if(!it)return;
    const next=ForgeRecipes.recipes.filter(r=>r.gear&&r.id!=="salvage"&&r.act<=level&&!ForgeRecipes.gearIssue(r,it,level));
    if(!next.length)return;
    const pick=element("select","forge-select");
    pick.id="forgeNext";pick.setAttribute("aria-label","Keep working on this item");
    const prompt=element("option","","Keep working on this item…");
    prompt.disabled=true;prompt.value="";pick.append(prompt);
    for(const r of next){
      const option=element("option","",r.name);
      option.value=r.id;pick.append(option);
    }
    pick.value="";
    pick.onchange=()=>{
      const gear=find();
      if(!gear||!pick.value||InventoryActions.pending||offering().some(Boolean)||UI.cursorItem)return;
      chooseRecipe(pick.value);
      addFromPack([gear]);
    };
    panel.append(pick);
  }
  function resultPanel(level){
    const {item,extras,overflow,cost}=receipt;
    const panel=element("section","forge-result");panel.setAttribute("role","status");
    const icon=element("div","fslot");icon.append(SpriteAssets.itemIcon(item));
    const copy=element("div","");
    copy.append(element("small","",overflow?"Check the ground for overflow":"Returned to pack"+(cost?" · "+cost.toLocaleString()+" gold spent":"")));
    const title=element("strong","",name(item));title.style.color=Items.RARITY_COLOR[item.rarity];copy.append(title);
    if(receipt.detail)copy.append(element("span","forge-change",receipt.detail));
    if(extras.length)copy.append(element("span","","Also returned · "+extras.join(" · ")));
    if(item.kind!=="consumable")copy.append(inspect(item,"Inspect result"));
    panel.append(icon,copy);
    continueWithGear(panel,level);
    return panel;
  }
  function workbench(recipe,level,p){
    const bench=element("section","forge-bench");
    const locked=recipe.act>level;
    const heading=element("div","forge-heading");
    heading.append(element("h3","",recipe.name),element("span","forge-gold",p.gold.toLocaleString()+" gold"));
    bench.append(heading);
    if(receipt)bench.append(resultPanel(level));
    else bench.append(element("p","forge-description",recipe.outcome));
    if(locked){
      const lock=element("div","forge-lock");
      const act=DATA.ACTS[recipe.act-1];
      lock.append(element("strong","","Unlocks in Act "+act.rn),element("p","","Reach "+DATA.ZONES[act.camp].name+" to learn this recipe at every forge."));
      bench.append(lock);
    }
    const inputs=offering();
    const check=ForgeRecipes.evaluate(inputs,recipe.id,{tier:level,gold:p.gold,choice});
    const it=check.gear[0];
    const top=element("div","forge-line");
    const clear=button("Clear",resetOffering);clear.id="forgeClear";clear.disabled=!check.items.length||!!UI.cursorItem;
    top.append(it?inspect(it,name(it)):element("span","","Your offering"),clear);
    const materials=element("div","forge-offer");
    materials.append(top,offeringRow(recipe,inputs));
    bench.append(materials);
    if(!locked){
      const bar=packControls(recipe,check,level,p);
      if(bar.childElementCount)bench.append(bar);
      else if(!check.inlay&&check.items.some(i=>i.kind!=="gear")){
        const counts=new Map();
        for(const i of check.items)if(i.kind!=="gear")counts.set(name(i),(counts.get(name(i))||0)+(i.count||1));
        bench.append(element("div","forge-materials",[...counts].map(([label,n])=>label+(n>1?" ×"+n:"")).join(" · ")));
      }
      if(check.options.length){
        const label=element("label","forge-choice",recipe.choose);
        const select=element("select","forge-select");
        select.id=recipe.id==="precision"?"precisionAffix":"forgeChoice";
        select.setAttribute("aria-label",recipe.choose);
        for(const opt of check.options){
          const option=element("option","",opt.label);
          option.value=opt.value;option.disabled=!!opt.disabled;select.append(option);
        }
        select.value=check.selected?.value??"";
        select.onchange=()=>{choice=check.options[select.selectedIndex].value;confirming=null;renderForge();};
        label.append(select);bench.append(label);
        if(recipe.id==="shape"&&check.selected){
          const g=DATA.GLYPHS[check.selected.value];
          bench.append(element("div","forge-materials","Weapon · "+effects(g.wpn)+"   /   Armor · "+effects(g.arm)));
        }
      }
      const needs=element("ul","recipe-requirements");
      for(const [ok,text] of check.requirements)needs.append(element("li",ok?"met":"missing",(ok?"✓ ":"○ ")+text));
      bench.append(needs);
    }
    let status="Choose materials from your pack.";
    if(UI.cursorItem)status="Place the carried item in a slot or return it to your pack.";
    else if(check.valid)status="Ready to forge.";
    else if(check.cost>p.gold)status="You need "+(check.cost-p.gold).toLocaleString()+" more gold.";
    else if(check.items.length)status=check.incompatible?
      "Clear the offering or lift unwanted items.":recipe.needs||"Complete the offering above.";
    else if(recipe.glyphs)status="Salvage unwanted enhanced or rare gear for ordinary glyphs.";
    else if(recipe.id==="inlay")status="Use Cut a socket first if the item has no empty socket.";
    else if(recipe.needs)status=recipe.needs+".";
    if(check.valid&&!UI.cursorItem){
      if(recipe.id==="inlay")status=inlayPreview(it,check.inlay);
      if(recipe.id==="extract")status="Return "+check.selected.label.split(" · ").slice(1).join(" · ")+" to your pack"+(it.combo?" and break "+it.name:"")+".";
      if(recipe.id==="socket")status="Sockets · "+(it.sockets?.length||0)+" → "+((it.sockets?.length||0)+1)+" of "+ForgeRecipes.capacity(it,level);
      if(recipe.id==="potion")status="Makes "+DATA.CONSUMABLES[check.upgrade].name+" · "+(check.total-3)+" left over";
      if(recipe.id==="salvage")status="Destroy "+name(it)+" for "+(it.rarity==="rare"?"2 glyphs":"1 glyph")+"?";
      if(recipe.id==="masterwork")status="Permanently add "+check.selected.label+" to "+name(it)+"?";
      if(recipe.id==="glyph"&&check.glyphs[0].rarity==="unique")status="Consume three unique glyphs for one random unique glyph?";
    }
    if(!locked||UI.cursorItem){
      const line=element("p","forge-status"+(check.valid&&!UI.cursorItem?" ready":""),status);
      line.setAttribute("role","status");bench.append(line);
    }
    const actions=element("div","forge-actions");
    const craft=button(locked?"Requires Act "+roman(recipe.act):confirming?"Confirm "+(recipe.id==="salvage"?"salvage":recipe.id==="masterwork"?"masterwork":"reforge"):"Strike the anvil",strike,"manage-primary");
    craft.id="forgeCraft";craft.disabled=!!UI.cursorItem||!check.valid;
    if(confirming)actions.append(button("Cancel",()=>{confirming=null;renderForge();}));
    if(check.cost&&!locked){
      craft.setAttribute("aria-label",craft.textContent);
      craft.append(element("span","forge-price"," · "+check.cost.toLocaleString()+" gold"));
    }
    if(["socket","inlay","extract","shape","glyph"].includes(recipe.id))bench.append(glyphGuide());
    actions.append(craft);bench.append(actions);
    return bench;
  }

  function renderForge(reset=false){
    if(!visible("forge"))return;
    const root=document.querySelector("#panelCenter .forge-body");if(!root)return;
    const p=Game.state.player,level=ForgeRecipes.tier(Game.state);
    if(!explicit&&!receipt){
      // Keep free placement for the original recipes. Never infer a salvage
      // or choose among the later rites that share materials.
      const match=ForgeRecipes.recipes.find(r=>r.act===1&&r.id!=="salvage"&&ForgeRecipes.evaluate(offering(),r.id).valid);
      if(match&&match.id!==recipeId){recipeId=match.id;choice=undefined;confirming=null;}
    }
    const focus=root.contains(document.activeElement)?document.activeElement.id:null;
    const scroll=root.querySelector(".forge-book")?.scrollTop||0;
    const y=root.querySelector(".forge-bench")?.scrollTop||0;
    const wasReady=root.querySelector(".forge-status.ready");
    const book=recipeBook(level,p),bench=workbench(ForgeRecipes.get(recipeId),level,p);
    root.replaceChildren(book,bench);
    book.scrollTop=scroll;
    if(reset){
      const r=book.querySelector(".selected").getBoundingClientRect(),b=book.getBoundingClientRect();
      book.scrollTop+=r.top<b.top?r.top-b.top:Math.max(0,r.bottom-b.bottom);
    }
    if(!reset)bench.scrollTop=y;
    const ready=bench.querySelector(".forge-status.ready");
    if(ready&&(!wasReady||confirming||reset)){
      // The final material can reveal a bonus choice or an irreversible action.
      // Keep that preview visible above the touch action bar.
      const edge=bench.getBoundingClientRect().bottom;
      const actions=bench.querySelector(".forge-actions");
      const inset=getComputedStyle(actions).position==="sticky"?actions.offsetHeight:0;
      bench.scrollTop+=Math.max(0,ready.getBoundingClientRect().bottom-edge+inset+6);
    }
    if(focus)document.getElementById(focus)?.focus({preventScroll:true});
  }

  let review=null,returned=null;
  const attributes={str:"Strength",dex:"Dexterity",vit:"Vitality",wil:"Willpower"};
  const points=n=>n+" point"+(n===1?"":"s");
  function openRespec(panel){
    review=returned=null;
    panel.append(element("div","renewal-body"));
    renderRespec();
  }
  function reviewRefund(kind){
    review=kind;returned=null;renderRespec();
    document.getElementById("renewalCancel")?.focus();
  }
  async function refund(kind){
    if(!visible("respec")||review!==kind)return;
    const amount=Game.respecPreview()[kind];
    if(!amount)return;
    if(party()){
      if(!await InventoryActions.submit({type:"respec",kind}))return;
    }else{
      if(!Game.respecAtAltar(kind)){
        UI.managementStatus("Return to the Altar of Renewal in town.");return;
      }
      Game.saveGame();
    }
    if(!visible("respec"))return;
    review=null;returned={amount,kind};renderRespec();
  }
  function renderRespec(){
    if(!visible("respec"))return;
    const root=document.querySelector("#panelCenter .renewal-body");if(!root)return;
    const p=Game.state.player,counts=Game.respecPreview(p);
    root.replaceChildren(element("p","renewal-intro","Reset either for free. Keep your level, equipment and unspent points."));
    const cards=element("div","renewal-cards");
    for(const kind of ["attributes","skills"]){
      const attr=kind==="attributes",count=counts[kind],unspent=attr?p.attrPts:p.skillPts;
      const card=element("section","renewal-card");
      card.append(element("h3","",attr?"Attributes":"Skills"));
      const total=element("div","renewal-total");
      total.append(element("strong","",count),element("span","",count===1?"point to return":"points to return"));
      card.append(total);
      if(attr){
        const grid=element("dl","renewal-values");
        for(const [key,label] of Object.entries(attributes)){
          const base=p.cls.baseStats[key],value=p.attr[key];
          grid.append(element("dt","",label),element("dd","",value===base?base:value+" → "+base));
        }
        card.append(grid,element("p","","Restore your class’s starting attributes. Skills and perks stay learned."));
      }else{
        const learned=Object.values(p.skills).filter(Boolean).length;
        card.append(element("p","",learned+" learned skill"+(learned===1?"":"s")+" · "+Object.values(p.skillPerks||{}).reduce((n,list)=>n+Object.keys(list).length,0)+" perks"),
          element("p","","Forget learned skills and perks, dismiss summons and clear skill bindings. Attributes stay unchanged."));
      }
      const reset=button("Reset "+kind,()=>reviewRefund(kind));
      reset.id="reset-"+kind;reset.disabled=!count;
      card.append(element("p","renewal-balance","Unspent · "+unspent+(count?" → "+(unspent+count):"")),reset);
      cards.append(card);
    }
    root.append(cards);
    if(review&&counts[review]){
      const confirm=element("div","renewal-confirm");
      confirm.append(element("strong","","Reset "+review+" and return "+points(counts[review])+"?"));
      const row=element("div","forge-actions");
      const cancel=button("Cancel",()=>{const id=review;review=null;renderRespec();document.getElementById("reset-"+id)?.focus();});
      cancel.id="renewalCancel";
      const apply=button("Confirm reset",()=>refund(review),"manage-primary");apply.id="renewalConfirm";
      row.append(cancel,apply);confirm.append(row);root.append(confirm);
    }else if(returned){
      const done=element("div","renewal-confirm");done.setAttribute("role","status");
      done.append(element("strong","",points(returned.amount)+" returned."),
        button("Assign "+returned.kind,()=>{UI.closeAll();UI.togglePanel(returned.kind==="attributes"?"char":"skills");},"manage-primary"));
      root.append(done);
    }else if(!counts.attributes&&!counts.skills){
      root.append(element("p","renewal-empty","You have no spent points to return."));
    }
  }
  return {openForge,closeForge,renderForge,forgeHeld,forgeReceipt,openRespec,renderRespec};
})();
