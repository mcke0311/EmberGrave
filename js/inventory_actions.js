/* The shared management UI keeps solo callbacks local and sends only IDs in co-op. */
const InventoryActions=(()=>{
  let pending=false;
  const active=()=>typeof Coop!=='undefined'&&Coop.active;
  const sounds={buy:'buy',sell:'sell',equip:'equip',unequip:'pickup',carry:'pickup',moveItem:'pickup',
    place:'pickup',offer:'pickup',offerPack:'pickup',tidy:'pickup',belt:'pickup',unbelt:'flask',craft:'forge',
    identify:'identify',identifyAll:'identify',socket:'socket',learn:'skillup',perk:'skillup'};
  function movedItem(p,id){
    if(!p||!id)return;
    return [...p.inv.items,...p.stash.items,...Object.values(p.equip),p.management?.carried,...(p.management?.offer||[])]
      .find(it=>it?._coopId===id);
  }
  async function submit(command){
    if(!active()||pending)return false;
    pending=true;document.body.classList.add('inventory-pending');
    UI.managementStatus(command.type==='respec'?'Returning points…':'Saving item change…');
    try{
      // Capture the item before the approved change removes it from the grid.
      const sound=sounds[command.type], id=command.itemId||command.expectedId;
      const it=sound==='pickup'||sound==='equip' ? movedItem(Game.state?.player,id) : null;
      const ok=await Game.submitCommand(command);
      if(ok){
        UI.managementStatus('');
        if(sound && (command.type!=='offer'||id) && typeof Sfx!=='undefined')Sfx.play(sound,it);
      }
      return ok;
    }finally{
      pending=false;document.body.classList.remove('inventory-pending');
      UI.refreshManagement(true);UI.refreshHUD();UI.refreshBelt();
    }
  }
  function run(command,local){return active()?submit(command):local();}
  return {run,submit,get active(){return active();},get pending(){return pending;}};
})();
