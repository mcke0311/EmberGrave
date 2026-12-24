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
    for(const [label,npc] of [['Halvar','freed'],['Halla','halla'],['Iven','opening_iven'],
      ['Brokkar','barb_axe'],['Vandil','barb_pole'],['Sigrun','barb_sword'],
      ['Seraneth','sera'],['Bryn','bryn'],['Oris','oris'],['Edran Vael','edran'],['The Last Watchman','vael']]){
      const [scene,town]=await page.evaluate(pair=>pair.map(key=>{
        const p=Conversation.face(key);
        return p&&[p.dataset.sheet,p.dataset.cell];
      }),[label,npc]);
      assert.ok(scene,label+' has a portrait');
      assert.deepEqual(scene,town,label+' keeps the same portrait in town and on screen');
    }
    const highlighted=()=>page.evaluate(()=>[
      document.querySelector('.dlg-question')?.classList.contains('speaking')||false,
      document.querySelector('.dlgtext')?.classList.contains('speaking')||false
    ]);
    assert.deepEqual(await highlighted(),[false,true]);
    const greeting=await page.locator('.dlgtext').innerText();
    const topic=await page.evaluate(()=>qaSpeaker.def.talk[0]);
    await page.getByRole('button',{name:topic.q,exact:true}).click();
    await playing('hero_vanguard');
    assert.deepEqual(await highlighted(),[true,false],'hero is asking');
    assert.ok((await page.locator('.dlg-question').innerText()).includes(topic.q));
    assert.equal(await page.locator('.dlgtext').innerText(),topic.a);
    await playing('sera');
    assert.deepEqual(await highlighted(),[false,true],'resident is answering');
    const active=await page.evaluate(()=>Sfx.speaking.id===VoiceCatalog['sera\n'+qaSpeaker.def.talk[0].a][0]);
    assert.ok(active,'correct spoken answer');
    if(process.env.SAGA_SHOTS)await page.screenshot({path:'tmp/dialogue-conversation.jpg'});
    await page.getByRole('button',{name:'Ask about something else',exact:true}).click();
    assert.equal(await page.locator('.dlgtext').innerText(),greeting,'back keeps the original greeting');
    assert.equal(await page.evaluate(()=>Sfx.speaking),null,'back does not choose and speak a random greeting');
    await page.getByRole('button',{name:topic.q,exact:true}).click();
    await page.locator('.voice-replay').click();await playing('hero_vanguard');
    const question=await page.evaluate(()=>{
      const d=Sfx.voiceDuration('hero_vanguard',qaSpeaker.def.talk[0].q);
      UI.closeAll();return d;
    });
    await page.waitForTimeout(question*1000+180);
    assert.equal(await page.evaluate(()=>Sfx.speaking),null,'late answer after closing the conversation');
    // A declined quest gets just the player reply. Cancelling the offer
    // must also retire any pending decode of its long introduction.
    const offered=await page.evaluate(()=>{
      const q=DATA.QUESTS.find(q=>q.id==='q7');
      window.savedOffer=Game.state.quests.q7;
      Game.state.quests.q7={state:'offered'};
      UI.openDialog(qaSpeaker);
      return q.name;
    });
    await page.getByRole('button',{name:'✦ '+offered,exact:true}).click();
    await playing('sera');
    await page.getByRole('button',{name:'Not now',exact:true}).click();
    await playing('hero_vanguard');
    await page.waitForFunction(()=>!Sfx.speaking,null,{timeout:8000});
    await page.evaluate(()=>{Game.state.quests.q7=savedOffer;UI.closeAll();});
    // All three may already be safe on the first visit to the quest giver.
    const rescued=await page.evaluate(()=>{
      const s=Game.state,q=DATA.QUESTS.find(q=>q.id==='q8');
      window.savedRescue=s.quests.q8;
      s.quests.q8={state:'offered',count:3,rescued:['mines_surv_0','mines_surv_1','mines_surv_2']};
      UI.openDialog(s.npcs.find(n=>n.id==='bryn'));
      return {title:q.name,line:q.rescueBrief[3]};
    });
    assert.equal(await page.getByRole('button',{name:"What's in the mines?",exact:true}).count(),0);
    await page.getByRole('button',{name:'✦ '+rescued.title,exact:true}).click();
    await playing('bryn');
    assert.equal(await page.locator('.dlgtext').innerText(),rescued.line);
    assert.ok(await page.getByRole('button',{name:'✦ Report the rescue',exact:true}).isVisible());
    assert.ok(await page.evaluate(line=>Sfx.speaking.id===VoiceCatalog['bryn\n'+line][0],rescued.line));
    await page.evaluate(()=>{
      if(savedRescue)Game.state.quests.q8=savedRescue;
      else delete Game.state.quests.q8;
      UI.closeAll();
    });
    await page.evaluate(()=>UI.openOpeningDialog(qaSpeaker));
    await page.getByRole('button',{name:'Ask about the light',exact:true}).click();
    await playing('hero_vanguard');
    assert.ok((await page.locator('.dlg-question').innerText()).includes('What was that light?'));
    await page.evaluate(()=>UI.closeAll());
    await page.evaluate(()=>{UI.openDialog(qaSpeaker);});
    await page.getByRole('button',{name:'Farewell',exact:true}).click();await playing('hero_vanguard','reply');
    assert.ok(await page.evaluate(()=>{
      Sfx.setVol('voice',0);UI.openDialog(qaSpeaker);const quiet=!Sfx.speaking;
      Sfx.setVol('voice',1);Sfx.setVol('master',0);UI.openDialog(qaSpeaker);
      const silent=quiet&&!Sfx.speaking;Sfx.setVol('master',.01);UI.closeAll();return silent;
    }),'master and voice mutes');
    await page.evaluate(()=>{Game.pinQuest('q7');UI.togglePanel('quest');});
    const quest=await page.evaluate(()=>DATA.QUESTS.find(q=>q.id==='q7'));
    const entry=page.locator('.qrow').filter({hasText:quest.name}).first();
    await entry.click();
    await page.locator('.quest-brief .voice-replay').click();
    await playing(quest.giver,'journal');
    await page.evaluate(()=>UI.renderIfOpen('quest'));
    assert.equal(await page.evaluate(()=>Sfx.speaking?.scope),'journal','a refresh keeps the same passage playing');
    await page.locator('.qrow:not(.sel)').first().click();
    assert.equal(await page.evaluate(()=>Sfx.speaking),null,'changing journal entry cancels the previous reading');
    await entry.click();
    await page.locator('.quest-brief .voice-replay').click();
    await playing(quest.giver,'journal');
    await page.evaluate(()=>UI.closeAll());
    assert.equal(await page.evaluate(()=>Sfx.speaking),null,'closing the journal stops the line');
    // One narrator carries all four shots. Check the exact clip after a seek,
    // including a backward jump within the same voice.
    const chapters=await page.evaluate(()=>CinematicScenes.all.map(({id,captions,shots})=>({id,captions,shots})));
    // Failed artwork still has an accessible transcript with its original narration.
    await page.evaluate(()=>{Cinematics.request('game_intro',{replay:true,missingAsset:true});});
    await playing('Seraneth','cinema');
    assert.ok(await page.locator('.cine-fallback .cine-caption').isVisible());
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>!Cinematics.active);
    assert.equal(await page.evaluate(()=>Sfx.speaking),null,'skipping the transcript releases the voice');
    for(const {id,captions} of chapters){
      await page.evaluate(id=>{Cinematics.request(id,{replay:true});},id);
      await page.waitForFunction(()=>Cinematics.state?.ready,null,{timeout:90000});
      assert.ok(!await page.evaluate(()=>Cinematics.state.fallback),id+' loaded');
      await playing(captions[0].speaker,'cinema');
      assert.ok(!await page.locator('#mapToggle').isVisible());
      await page.evaluate(()=>{Cinematics.setPaused(true);});
      assert.equal(await page.evaluate(()=>Sfx.speaking),null);
      for(const i of [...captions.keys()].reverse()){
        const line=captions[i];
        await page.evaluate(t=>{Cinematics.seek(t);Cinematics.setPaused(false);},line.at);
        await page.waitForFunction(c=>{
          const voice=Sfx.speaking;
          return voice?.playing&&voice.scope==='cinema'&&voice.id===VoiceCatalog[c.speaker+'\n'+c.text][0];
        },line,{timeout:8000});
        assert.equal(await page.locator('.cine-speaker').textContent(),line.speaker);
        assert.equal(await page.locator('.cine-line').textContent(),line.text);
        assert.ok(await page.locator('.cine-caption').isVisible());
      }
      if(process.env.SAGA_SHOTS)await page.screenshot({path:'tmp/dialogue-'+id+'.jpg'});
      await page.keyboard.press('Escape');
      await page.waitForFunction(()=>!Cinematics.active);
      assert.equal(await page.evaluate(()=>Sfx.speaking),null,'skip releases the voice');
    }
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
    await page.evaluate(()=>{
      const e=DATA.ENEMIES.vethriss;
      Sfx.voice(e.aggroSpeakers[0],e.aggroLines[0],'combat');
      for(const id of ['barb_axe','barb_sword'])Sfx.voice(id,DATA.ENEMIES[id].aggroLines[0],'combat');
    });
    await playing('Seraneth, Wounded','combat');
    const subtitle=page.locator('.world-caption');
    assert.equal(await subtitle.locator('.opening-speaker').textContent(),'Seraneth, Wounded');
    assert.equal(await subtitle.locator('.portrait').getAttribute('data-sheet'),'frosthaven');
    assert.equal(await subtitle.locator('.opening-line').textContent(),await page.evaluate(()=>DATA.ENEMIES.vethriss.aggroLines[0]));
    if(process.env.SAGA_SHOTS)await page.screenshot({path:'tmp/dialogue-combat.jpg'});
    await page.evaluate(()=>{
      Sfx.stopCombatVoice('barb_axe');
      Sfx.stopCombatVoice('Seraneth, Wounded');
    });
    await playing('barb_sword','combat');
    assert.equal(await subtitle.locator('.opening-speaker').textContent(),'Sigrun');
    assert.equal(await subtitle.locator('.portrait').getAttribute('data-sheet'),'oathsworn');
    assert.equal(await subtitle.locator('.portrait').getAttribute('data-cell'),'2');
    await page.evaluate(()=>{
      Sfx.stopCombatVoice('barb_sword');
      Sfx.voice('vethriss',DATA.ENEMIES.vethriss.aggroLines[1],'combat');
    });
    await playing('vethriss','combat');
    assert.equal(await subtitle.locator('.opening-speaker').textContent(),'Vethriss');
    assert.equal(await subtitle.locator('.portrait.serpent').count(),1);
    await page.evaluate(()=>Sfx.stopVoice());
    assert.equal(await subtitle.count(),0);
    await page.evaluate(()=>{
      const e=DATA.ENEMIES.barb_axe;
      Sfx.voice('barb_axe',e.aggroLines[0],'combat');
      const clue=DATA.DIALOGUE.road.hamlet;
      UI.centerMsg('Hamlet',clue);
      Sfx.voice('narrator',clue,'story');
    });
    await playing('barb_axe','combat');
    assert.ok(await page.locator('#centerMsg .sub').isVisible());
    await page.evaluate(()=>Sfx.stopCombatVoice('barb_axe'));
    await playing('narrator','story');
    assert.equal(await subtitle.locator('.opening-line').textContent(),await page.evaluate(()=>DATA.DIALOGUE.road.hamlet));
    assert.ok(await page.locator('#centerMsg .sub').isHidden(),'the same caption only appears once');
    await page.evaluate(()=>Sfx.stopVoice());
    await page.evaluate(()=>{
      const q=DATA.QUESTS.find(q=>q.id==='opt_cinders_2');
      Sfx.voice(q.giver,q.done,'receipt');
      const room=DATA.CATHEDRAL_WHISPERS;
      Sfx.voice('narrator',room.nave,'story');
      Sfx.voice('narrator',room.bastion,'story');
    });
    await playing('vael','receipt');
    await playing('narrator','story');
    assert.equal(await subtitle.locator('.opening-line').textContent(),
      await page.evaluate(()=>DATA.CATHEDRAL_WHISPERS.bastion),'only the current location gets a voice');
    await page.evaluate(()=>Sfx.setVol('voice',0));
    assert.equal(await subtitle.count(),0,'voice mute retires the speaker caption');
    await page.evaluate(()=>Sfx.setVol('voice',1));
    const pending=await page.evaluate(()=>{
      const q=DATA.QUESTS.find(q=>q.id==='q8b');
      window.savedBeacons=Game.state.quests.q8b;
      Game.state.quests.q8b={state:'active',beacons:3,trioSpawned:true};
      UI.openDialog(new Npc(q.giver,0,0));
      return q.name+' — next step';
    });
    await page.getByRole('button',{name:pending,exact:true}).click();
    await playing('freed');
    assert.equal(await page.locator('.dlgtext').innerText(),await page.evaluate(()=>DATA.QUEST_REMINDERS.q8b.trio));
    await page.getByRole('button',{name:'Back',exact:true}).click();
    const beacon=await page.evaluate(()=>DATA.NPCS.freed.talk.find(t=>t.after?.when==='beacons'));
    await page.getByRole('button',{name:beacon.q,exact:true}).click();
    await playing('hero_vanguard');await playing('freed');
    assert.equal(await page.locator('.dlgtext').innerText(),beacon.after.a);
    await page.evaluate(()=>{
      Game.state.quests.q8b.state='reward';
      UI.openDialog(new Npc('freed',0,0));
    });
    assert.equal(await page.getByRole('button',{name:beacon.q,exact:true}).count(),0);
    await page.evaluate(()=>{
      if(savedBeacons)Game.state.quests.q8b=savedBeacons;
      else delete Game.state.quests.q8b;
      UI.closeAll();
    });
    // Two people sharing the same base villager sprite can speak in
    // succession even when a previous greeting hasn't finished loading.
    for(const who of ['Elin','Nils','Asta','Mira']){
      await page.evaluate(who=>{
        const r=Object.values(DATA.TOWN_RESIDENTS).flat().find(r=>DATA.RESIDENT_DIALOGUE[r.art]?.speaker===who);
        UI.openDialog(new Npc(r.id,0,0,{npcArt:r.art,displayName:r.name}));
      },who);
      await playing(who);
      assert.ok((await page.locator('.dlgname').innerText()).includes(who));
    }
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
    await page.goto(base+'/tests/dialogue_review.html');
    await page.getByRole('button',{name:'Introductions',exact:true}).click();
    const picker=page.getByLabel('Select an introduction');
    assert.equal(await picker.locator('option').count(),chapters.length);
    for(const {id,captions,shots} of chapters){
      await picker.selectOption(id);
      assert.equal(await page.locator('#list button').count(),captions.length);
      for(const i of captions.keys()){
        if(i)await page.locator('#list button').nth(i).click();
        const line=captions[i];
        assert.equal(await page.locator('#quote').innerText(),line.text);
        assert.ok(await page.evaluate(c=>{
          return document.querySelector('audio').src.endsWith(VoiceCatalog[c.speaker+'\n'+c.text][0]+'.mp3');
        },line));
        const src=await page.locator('#art').evaluate(async image=>{
          await image.decode();
          return new URL(image.src).pathname;
        });
        assert.ok(src.endsWith('/introductions/'+id+'_'+(i+1)+'.webp'),src);
        assert.equal(await page.locator('#art').getAttribute('alt'),shots[i].text);
      }
    }
    assert.deepEqual(errors,[]);console.log('PASS spoken greeting, hero question, reply, replay, close, farewell, mute, real captions, scene pause, seek, skip and illustrated voice review');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
