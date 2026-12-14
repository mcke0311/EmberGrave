'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.GAME_REVIEW_URL||'http://127.0.0.1:8741';
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const errors=[];
  try{
    const page=await browser.newPage({viewport:{width:1366,height:768}});
    page.on('pageerror',e=>errors.push(e.stack));
    page.on('response',r=>{if(r.status()>=400&&!r.url().includes('favicon'))errors.push(r.status()+' '+r.url());});
    await page.goto(base+'/index.html');await page.waitForSelector('#titleMenu button',{timeout:120000});
    await page.keyboard.press('Shift');
    await page.evaluate(async()=>{
      Sfx.init();Sfx.setVol('master',.01);Sfx.setVol('voice',1);
      await Game.newGame('Speech QA','vanguard',false);
      await (await import('/tests/completed_hero_fixture.mjs')).loadCompletedHero(Game);
      Game.debugFlags.god=true;UI.closeAll();
      window.qaSpeaker=Game.state.npcs.find(n=>n.id==='sera');
      UI.openDialog(qaSpeaker);
    });
    const playing=(speaker,scope='dialog')=>page.waitForFunction(([who,where])=>{
      const l=Sfx.speaking;return l?.playing&&l.speaker===who&&l.scope===where;
    },[speaker,scope],{timeout:8000});
    await playing('sera');
    const topic=await page.evaluate(()=>qaSpeaker.def.talk[0]);
    await page.getByRole('button',{name:topic.q,exact:true}).click();
    await playing('hero_vanguard');
    assert.ok((await page.locator('.dlg-question').innerText()).includes(topic.q));
    assert.equal(await page.locator('.dlgtext').innerText(),topic.a);
    await playing('sera');
    const active=await page.evaluate(()=>Sfx.speaking.id===VoiceCatalog['sera\n'+qaSpeaker.def.talk[0].a][0]);
    assert.ok(active,'correct spoken answer');
    if(process.env.SAGA_SHOTS)await page.screenshot({path:'tmp/dialogue-conversation.jpg'});
    await page.locator('.voice-replay').click();await playing('hero_vanguard');
    const question=await page.evaluate(()=>{
      const d=Sfx.voiceDuration('hero_vanguard',qaSpeaker.def.talk[0].q);
      UI.closeAll();return d;
    });
    await page.waitForTimeout(question*1000+180);
    assert.equal(await page.evaluate(()=>Sfx.speaking),null,'late answer after closing the conversation');
    await page.evaluate(()=>{UI.openDialog(qaSpeaker);});
    await page.getByRole('button',{name:'Farewell',exact:true}).click();await playing('hero_vanguard','reply');
    assert.ok(await page.evaluate(()=>{
      Sfx.setVol('voice',0);UI.openDialog(qaSpeaker);const quiet=!Sfx.speaking;
      Sfx.setVol('voice',1);Sfx.setVol('master',0);UI.openDialog(qaSpeaker);
      const silent=quiet&&!Sfx.speaking;Sfx.setVol('master',.01);UI.closeAll();return silent;
    }),'master and voice mutes');
    await page.evaluate(()=>{Game.pinQuest('q7');UI.togglePanel('quest');});
    await page.locator('.qrow').filter({hasText:await page.evaluate(()=>DATA.QUESTS.find(q=>q.id==='q7').name)}).first().click();
    await page.locator('.quest-brief .voice-replay').click();
    await playing(await page.evaluate(()=>DATA.QUESTS.find(q=>q.id==='q7').giver),'journal');
    await page.evaluate(()=>UI.closeAll());
    assert.equal(await page.evaluate(()=>Sfx.speaking),null,'closing the journal stops the line');
    await page.evaluate(()=>{Cinematics.request('cathedral',{replay:true});});
    await page.waitForFunction(()=>Cinematics.state?.ready,null,{timeout:90000});
    assert.ok(!await page.evaluate(()=>Cinematics.state.fallback));
    await playing('Edran Vael','cinema');
    await page.evaluate(()=>{Cinematics.setPaused(true);});
    assert.equal(await page.evaluate(()=>Sfx.speaking),null);
    await page.evaluate(()=>{Cinematics.seek(11.4);Cinematics.setPaused(false);});
    await playing('Talla','cinema');
    assert.ok(await page.locator('.cine-caption').isVisible());
    assert.equal(await page.locator('.cine-line').innerText(),'Edran? I saved you the heel.');
    assert.equal(await page.locator('.cine-memory').evaluate(i=>i.naturalWidth>1100&&Number(i.style.opacity)>.95),true);
    assert.ok(!await page.locator('#mapToggle').isVisible());
    if(process.env.SAGA_SHOTS)await page.screenshot({path:'tmp/dialogue-cathedral.jpg'});
    await page.evaluate(()=>{Cinematics.seek(15.75);});
    await playing('Edran Vael','cinema');
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>!Cinematics.active);
    assert.equal(await page.evaluate(()=>Sfx.speaking),null,'skip releases the voice');
    await page.evaluate(()=>{
      for(const id of ['barb_axe','barb_pole','barb_sword'])Sfx.voice(id,DATA.ENEMIES[id].aggroLines[0],'combat');
    });
    for(const id of ['barb_axe','barb_pole','barb_sword'])await playing(id,'combat');
    await page.evaluate(()=>{
      Sfx.voice('korvath',DATA.ENEMIES.korvath.aggroLines[0],'combat');
      Sfx.stopVoice();
    });
    await page.waitForTimeout(150);
    assert.equal(await page.evaluate(()=>Sfx.speaking),null,'cancellation retires queued combat lines');
    // Named residents share rigs but keep their own voices and respond to
    // the specific site the player changed. Sella's testimony stays available.
    const local=async(art,done)=>page.evaluate(([art,done])=>{
      UI.closeAll();
      const r=Object.values(DATA.TOWN_RESIDENTS).flat().find(x=>x.art===art),tale=DATA.RESIDENT_TALES[art];
      const npc=new Npc(r.id,0,0,{npcArt:r.art,displayName:r.name});
      (Game.state.flags.regions||={})[tale.site]={done};
      UI.openDialog(npc);
      return {line:done?tale.after:tale.before,q:tale.q};
    },[art,done]);
    for(const done of [false,true]){
      const {line,q}=await local('resident_khalcamp_4',done);
      await playing('Zara');
      assert.equal(await page.locator('.dlgtext').innerText(),line[0]);
      await page.getByRole('button',{name:q,exact:true}).click();
      await playing('hero_vanguard');await playing('Zara');
      assert.equal(await page.locator('.dlgtext').innerText(),line[1]);
    }
    const testimony=await local('resident_marshcamp_3',true);
    await playing('narrator');
    assert.equal(await page.getByRole('button',{name:'What happened to your voice?',exact:true}).count(),1);
    await page.getByRole('button',{name:testimony.q,exact:true}).click();
    await playing('hero_vanguard');await playing('narrator');
    assert.equal(await page.locator('.written-testimony').innerText(),testimony.line[1]);
    await page.evaluate(()=>UI.closeAll());
    if(!process.env.SKIP_BANK_DECODE){
      const stats=await page.evaluate(async()=>{
        const ctx=new OfflineAudioContext(1,24000,24000);
        const list=Object.entries(VoiceCatalog),bad=[];
        let i=0,min=1,maxGap=0,seconds=0;
        async function check(){
          while(i<list.length){
            const [line,[hash,length]]=list[i++];
            const r=await fetch('assets/voices/'+hash+'.mp3');
            if(!r.ok)throw Error(line);
            const buf=await ctx.decodeAudioData(await r.arrayBuffer());
            const samples=buf.getChannelData(0);
            let square=0;
            for(let j=0;j<samples.length;j+=6)square+=samples[j]**2;
            const rms=Math.sqrt(square*6/samples.length);
            min=Math.min(min,rms);maxGap=Math.max(maxGap,Math.abs(buf.duration-length));
            if(!(rms>.015&&Math.abs(buf.duration-length)<.10))bad.push([line,rms,buf.duration,length]);
            seconds+=buf.duration;
          }
        }
        await Promise.all(Array.from({length:5},check));
        return {files:i,bad,min,maxGap,seconds:Math.round(seconds)};
      });
      console.log(JSON.stringify(stats));assert.deepEqual(stats.bad,[]);
      assert.ok(stats.files>700);
    }
    assert.deepEqual(errors,[]);console.log('PASS spoken greeting, hero question, reply, replay, close, farewell, mute, real captions, scene pause, seek and skip');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
