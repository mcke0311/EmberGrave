// Test-only completed save. Call only with an isolated test game/storage context.
// Production never imports this module or exposes a progression shortcut.
export async function loadCompletedHero(game,{freshIntroductions=false}={}) {
  const player=game.state.player;
  // Most fixtures jump straight to a fight, navigation test or reward.
  // Campaign playback tests opt into first-visit introductions.
  const films=game.state.characterFlags?.cinematics;
  if(films&&!freshIntroductions)for(const id of ['game_intro','act1','oathsworn','theft','act2','act3','act4','act5']){
    films.seen[id]=films.unlocked[id]=true;
  }
  game.state.flags.opening={v:2,stage:'done',rescued:true,supply:true,
    defeated:['guard','rescue0','rescue1','rescue2','gate0','gate1','captain'],hints:{},barks:{},waves:[]};
  game.state.flags.seenIntro=true;
  game.state.home='frosthaven';game.state.portal=null;
  game.saveGame();
  const slot=game.listSaves().find(s=>s.name===player.name&&s.classId===player.classId)?.slot;
  if(!slot)throw Error('Completed hero fixture needs isolated save storage');
  await game.loadGame(slot);
  if(game.state?.map?.id!=='frosthaven'||game.state.flags.opening.stage!=='done')throw Error('Completed hero fixture failed to load');
  return true;
}
