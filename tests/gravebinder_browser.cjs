// Set GRAVEBINDER_PREVIEW to a folder to keep the desktop and phone captures.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
const {openHero}=require('./vanguard_command_browser.cjs');
const out=process.env.GRAVEBINDER_PREVIEW;

async function checkTalents(page,phone){
  const press=async locator=>phone?locator.tap():locator.click();
  const list=async()=>{
    if(phone&&await page.locator('#workspaceBack').isVisible())await page.locator('#workspaceBack').tap();
  };
  const node=id=>page.locator('.talent-node[data-skill="'+id+'"]');
  const button=id=>page.locator('[data-learn-skill="'+id+'"]');
  const capture=async name=>{
    if(!out)return;
    await page.mouse.move(1,1);
    await page.locator(phone?'#panelLeft':'#skillDetail').evaluate(el=>{el.scrollTop=0;});
    await page.locator('#panelLeft').screenshot({path:path.join(out,(phone?'phone-':'')+name+'.png')});
  };
  const learn=async id=>{
    await list();await press(node(id));assert.ok(await button(id).isEnabled(),id);
    await press(button(id));
    assert.equal(await page.evaluate(key=>Game.state.player.skills[key],id),1);
  };
  const locked=async id=>{
    await list();await press(node(id));assert.ok(await button(id).isDisabled(),id);
  };
  await page.evaluate(()=>{
    const p=Game.state.player;p.lvl=24;p.skillPts=15;p.skills={};p.skillPerks={};
    p.computeStats();p.mana=p.stats.maxMana;UI.togglePanel('skills');
  });
  await page.locator('#centerMsg').waitFor({state:'hidden'});
  await page.evaluate(async()=>{
    const image=new Image();image.src='assets/ui/arts/gravebinder_rites.webp';
    await image.decode();if(image.width!==512 || image.height!==512)throw Error('Wrong skill sheet');
  });
  for(const [tree,count] of [9,10,9].entries()){
    await list();await press(page.locator('#discipline-'+tree));
    assert.equal(await page.locator('.talent-node').count(),count);
    const ids=await page.locator('.talent-node').evaluateAll(nodes=>nodes.map(node=>node.dataset.skill));
    assert.equal(ids.includes('gravebinder_0_5'),tree===2);
    assert.equal(ids.includes('raise_reaper'),tree===0);
    const cells=await page.locator('.talent-node svg[data-sheet="gravebinder_rites"]').evaluateAll(icons=>icons.map(icon=>+icon.dataset.cell));
    assert.deepEqual(cells,[[0,1],[2,3],[]][tree]);
    if(tree===0){
      await locked('aether_reliquary');await learn('raise_dead');
      const warrior=await page.locator('.skill-description').textContent();
      assert.match(warrior,/604 life, 29–41 damage/);
      assert.match(warrior,/4% of maximum life per second/);
      await learn('aether_reliquary');
      assert.match(await page.locator('.skill-description').textContent(),/Aether Regeneration/);
      await capture('reliquary');
      await learn('raise_plaguemage');await learn('gravebinder_0_2');
      assert.match(await page.locator('.skill-description').textContent(),/golem base life: 832/);
      await locked('raise_reaper');await learn('gravebinder_0_3');
      assert.match(await page.locator('.skill-description').textContent(),/Summon Damage/);
      await learn('raise_reaper');
      assert.match(await page.locator('.skill-description').textContent(),/120°/);
      assert.match(await page.locator('.skill-description').textContent(),/710 life, 41–53 damage/);
      await capture('bonecraft');
    }else if(tree===1){
      await locked('death_knell');await learn('soul_rend');
      assert.match(await page.locator('.skill-description').textContent(),/each second/i);
      await capture('rend');await learn('death_knell');
      assert.match(await page.locator('.skill-description').textContent(),/nearby foes/);
      await capture('hex');
      await learn('mark_of_frailty');await learn('gravebinder_1_2');
    }else{
      await locked('gravebinder_0_5');await learn('venom_spit');await learn('gravebinder_2_2');
      await learn('gravebinder_0_5');await capture('rot');
    }
  }
  assert.equal(await page.evaluate(()=>Game.state.player.skillPts),2);
  await page.evaluate(()=>UI.closeAll());
}

async function checkSummons(page){
  for(const id of ['raise_dead','raise_plaguemage','gravebinder_0_2','raise_reaper']){
    assert.ok(await page.evaluate(skill=>{
      const p=Game.state.player;
      Game.spawnCorpse(p.x+1,p.y,12);
      return p.performSkill(skill,null,{x:p.x+1,y:p.y});
    },id),id);
    await page.waitForFunction(skill=>Game.state.minions.some(m=>m.sourceSkill===skill),id);
  }
  const result=await page.evaluate(()=>{
    const surface=document.createElement('canvas');surface.width=160;surface.height=160;
    const ctx=surface.getContext('2d',{willReadFrequently:true});ctx.translate(80,110);
    const actors=Game.state.minions;
    const turn=2*Math.PI;
    const states=['idle','walk','attack','hit','death'];
    return actors.map(unit=>{
      const key=unit.kindId,id=SpriteAssets.maps.summons[key];
      ctx.clearRect(-80,-110,160,160);
      SpriteAssets.drawActor(ctx,unit.spriteOpts,{state:'idle',ang:Math.PI/2,t:0,ex:{}});
      const opaque=ctx.getImageData(0,0,160,160).data.filter((v,i)=>i%4===3&&v>127).length;
      const draw=ctx.drawImage;
      let cell,frames=0;
      ctx.drawImage=(...args)=>{cell=args;};
      for(const state of states)for(let step=0;step<6;step++)for(let dir=0;dir<8;dir++){
        const phase=(step+.25)/6;
        SpriteAssets.drawActor(ctx,unit.spriteOpts,{state,ang:(dir-8)*turn/8,
          t:state==='idle'?(1+phase)*2:phase,ex:{walkPh:(1+phase)*turn}});
        const frame=SpriteAssets.getFrame(id,frames++);
        if(cell[0]!==frame.image || cell[1]!==frame.sx || cell[2]!==frame.sy)
          throw Error([key,state,step,dir].join(' '));
      }
      ctx.drawImage=draw;
      return {id,key,opaque,frames};
    });
  });
  assert.deepEqual(result.map(r=>r.key),['skel_warrior','skel_mage','bone_golem','reaper']);
  assert.equal(new Set(result.map(r=>r.id)).size,4);
  assert.ok(result.every(r=>r.opaque>500 && r.frames===240));
  if(out){
    await page.evaluate(()=>{
      const p=Game.state.player;Game.options.minionBars='never';
      p.x-=5.5;p.y-=.5;
      for(const [i,m] of Game.state.minions.entries()){
        // Arrange a party portrait on the town square, leaving normal game rendering in charge.
        const dx=[-4.6,-2.3,2.3,4.6][i];
        m.x=p.x+dx+.75;m.y=p.y-.28*dx+.75;m.visAng=m.angT=(i<2?1:3)*Math.PI/4;
        m.moving=false;m.action=null;m.update=dt=>m.updateAnim(dt);
      }
    });
    await page.waitForTimeout(950);
    await page.screenshot({path:path.join(out,'party.png')});
  }
}

async function checkOldSave(page){
  const restored=await page.evaluate(async()=>{
    Game.saveGame();
    const slot=Game.listSaves().find(h=>h.classId==='gravebinder').slot;
    const record=JSON.parse(localStorage.getItem(slot)),spear='gravebinder_0_5',pact='gravebinder_0_3';
    record.skills={raise_dead:1,gravebinder_0_2:1,[pact]:5,[spear]:5};
    record.skillPerks={[spear]:{5:spear+'_r5_1'},[pact]:{5:pact+'_r5_2'}};
    record.quickSlots=[spear,null,null,null];record.skillR=spear;
    localStorage.setItem(slot,JSON.stringify(record));await Game.loadGame(slot);
    const p=Game.state.player;
    return [p.skills[spear],p.quickSlots[0],p.skillR,p.skillPerks[spear][5],p.canBindSkill(spear),
      p.resolveSkill(spear).name,p.stats.minionThorns,p.stats.minionDmgPct,p.skills.raise_reaper||0];
  });
  assert.deepEqual(restored,[5,'gravebinder_0_5','gravebinder_0_5','gravebinder_0_5_r5_1',true,'Bone Spear',0,36,0]);
}

async function checkHexCombat(page){
  await page.evaluate(async()=>{
    await Game.enterMap('north_wild','from_camp');
    const s=Game.state,p=s.player;
    UI.closeAll();s.monsters=[];s.minions=[];
    p.skills={soul_rend:1,death_knell:1};p.computeStats();p.mana=p.stats.maxMana;
    // A stationary pair in the same room. Only normal combat can kill them.
    for(const offset of [1.8,3.5]){
      const m=new Monster('frost_risen',p.x+offset,p.y-.9);
      m.surfaceId=p.surfaceId;m.maxHp=m.hp=1000;m.stunT=60;
      s.monsters.push(m);
    }
  });
  await page.locator('#centerMsg').waitFor({state:'hidden'});
  for(const [skill,key] of [['soul_rend','curseRend'],['death_knell','curseKnell']]){
    await page.waitForFunction(()=>!Game.state.player.action);
    assert.ok(await page.evaluate(id=>{
      const {player,monsters}=Game.state;
      return player.performSkill(id,monsters[0]);
    },skill));
    await page.waitForFunction(prop=>Game.state.monsters[1]?.[prop]?.owner===Game.state.player,key);
  }
  if(out)await page.screenshot({path:path.join(out,'hex-combat.png')});
  const before=await page.evaluate(()=>{
    const [first,second]=Game.state.monsters;
    if(!first.curseRend||!second.curseKnell)throw Error('Hexes did not coexist');
    first.hp=.5;
    return second.hp;
  });
  await page.waitForFunction(()=>Game.state.monsters[0]?.dead);
  await page.waitForFunction(hp=>Game.state.monsters[1]?.hp<hp-6,before);
  assert.ok(await page.evaluate(()=>Game.state.monsters[1].curseKnell.until>Game.state.time));
}

(async()=>{
  if(out)await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    for(const phone of [false,true]){
      const size=phone?{width:740,height:390}:{width:1366,height:900};
      const context=await browser.newContext({viewport:size,screen:size,isMobile:phone,hasTouch:phone,deviceScaleFactor:1});
      const {page,errors}=await openHero(context,null,'gravebinder');
      page.setDefaultTimeout(15000);
      try{
        await checkTalents(page,phone);
        if(!phone){await checkSummons(page);await checkOldSave(page);await checkHexCombat(page);}
        assert.deepEqual(errors,[]);
        console.log(phone?'Touch talents passed':'Desktop talents, 960 live atlas cells, legacy save and Hex combat passed');
      }catch(error){
        if(out)await page.screenshot({path:path.join(out,'failure.png')});
        if(errors.length)console.error(errors);
        throw error;
      }finally{await context.close();}
    }
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
