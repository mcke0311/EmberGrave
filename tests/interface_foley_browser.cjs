// Exercise the shipped sound banks and the controls that use them with an isolated save.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.GAME_REVIEW_URL || 'http://127.0.0.1:8741';

(async () => {
  const browser = await chromium.launch({channel:'chrome', headless:true});
  try {
    const page = await browser.newPage({viewport:{width:1366,height:768}});
    const errors = [], banks = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', r => {
      if (r.url().includes('/sound-effects/foley/')) banks.push(new URL(r.url()).pathname.split('/').pop());
    });
    await page.addInitScript(() => {
      window.starts = [];
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (args.length === 3) starts.push({offset:args[1], duration:args[2], length:this.buffer.duration});
        return start.apply(this,args);
      };
    });
    await page.goto(base + '/index.html', {timeout:120000});
    await page.getByRole('button',{name:'SETTINGS & CONTROLS',exact:true}).click({timeout:90000});
    const clips = await page.evaluate(async () => {
      await Sfx.init();
      Sfx.setVol('music',0);
      await Sfx.loadFoley();
      return Sfx.foleyStats.cues;
    });
    const world = require('../assets/sound-effects/foley/world.json');
    assert.equal(clips, Object.keys(world).length);
    assert.deepEqual(banks.sort(), ['interface.json','interface.wav','world.json','world.wav']);
    // A preview should sound once, without an extra UI press. Each clip uses its own slice.
    await page.locator('#setting-sfx').fill('37');
    for (const cue of ['crit','potion','dropRare','levelup']) {
      await page.evaluate(() => { starts.length=0; });
      await page.locator('[data-preview-sound='+cue+']').click();
      await page.waitForFunction(() => starts.length > 0);
      const sounds = await page.evaluate(() => starts);
      assert.equal(sounds.length,1,cue);
      const {offset,duration,length} = sounds[0];
      assert.ok(world[cue].some(([s,d]) => s===offset && d===duration),cue);
      assert.ok(offset+duration<=length+.001);
    }
    await page.getByRole('button',{name:'Mute sound effects'}).click();
    assert.equal(await page.locator('[data-preview-sound]:disabled').count(),4);
    assert.equal(await page.evaluate(() => Sfx.foleyStats.preview),false);
    assert.equal(await page.evaluate(() => Sfx.preview('crit')),false);
    await page.getByRole('button',{name:'Preview voice'}).click();
    await page.waitForFunction(()=>Sfx.speaking?.scope==='preview'&&Sfx.speaking.speaker==='Bryn'&&Sfx.speaking.playing);
    await page.getByRole('button',{name:'Mute voices'}).click();
    assert.equal(await page.evaluate(()=>Sfx.speaking),null);
    assert.ok(await page.getByRole('button',{name:'Preview voice'}).isDisabled());
    await page.getByRole('button',{name:'Restore voices'}).click();
    await page.getByRole('button',{name:'Restore sound effects'}).click();
    assert.equal(await page.locator('#setting-sfx').inputValue(),'37');
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.embergrave_options).vol.sfx),.37);
    await page.locator('[data-preview-sound=levelup]').click();
    await page.waitForFunction(() => Sfx.foleyStats.preview);
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => Sfx.foleyStats.preview),false);

    const stats = await page.evaluate(cues => {
      const random = Math.random;
      let calls = 0;
      Math.random = () => {calls++;return random();};
      try {
        starts.length=0;
        for (let i=0;i<25;i++) Sfx.play('hit');
        const hits=starts.length;
        Sfx.play('vox_bone'); Sfx.play('vox_beast');
        const alerts=starts.length-hits;
        for (const cue of cues) Sfx.play(cue);
        return {hits,alerts,calls,voices:Sfx.foleyStats.voices};
      } finally { Math.random=random; }
    },Object.keys(world));
    assert.equal(stats.hits,1);
    assert.equal(stats.alerts,1);
    assert.equal(stats.calls,0);
    assert.ok(stats.voices>=10 && stats.voices<=14);
    await page.waitForFunction(() => Sfx.foleyStats.voices===0);

    // A stationary model makes a changed image a direct test of pointer rotation.
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.getByRole('button',{name:'SINGLE PLAYER',exact:true}).focus();
    await page.keyboard.press('ArrowDown');
    assert.equal(await page.evaluate(() => document.activeElement.textContent),'MULTIPLAYER');
    await page.keyboard.press('Home');
    await page.keyboard.press('Enter');
    await page.getByRole('button',{name:'Inspect',exact:true}).click();
    const model=page.locator('#campCanvas[data-rendered-class=vanguard]');
    await model.waitFor();
    const rect=await model.boundingBox();
    const x=rect.x+rect.width/2, y=rect.y+rect.height/2;
    await model.evaluate(canvas => {window.still=canvas.toDataURL();});
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(x+110,y,{steps:5});
    await page.mouse.up();
    await page.waitForFunction(() => document.querySelector('#campCanvas').toDataURL()!==window.still);
    await page.locator('#title .title-back').click();
    await page.evaluate(async () => {
      Game.options.cinematics=false;
      await Game.newGame('Regression','vanguard',false);
      await (await import('/tests/completed_hero_fixture.mjs')).loadCompletedHero(Game);
      Game.debugFlags.god=true;
      Game.state.monsters=[];
      UI.closeAll();
    });
    const map = page.locator('#mapToggle');
    await map.click();
    assert.equal(await map.getAttribute('aria-pressed'),'true');
    await page.locator('#minimap').waitFor({state:'hidden'});
    await page.locator('#view').click({position:{x:430,y:310}});
    assert.equal(await map.getAttribute('aria-pressed'),'false');
    assert.ok(await page.evaluate(() => !Game.state.player.command && !Game.state.player.path));
    await page.keyboard.press('m');
    assert.equal(await map.getAttribute('aria-pressed'),'true');
    await page.keyboard.press('Escape');
    assert.equal(await map.getAttribute('aria-pressed'),'false');
    await page.locator('#hudMenu').click();
    assert.ok(await page.locator('#escmenu').isVisible());
    await page.keyboard.press('Escape');
    await page.keyboard.press('i');
    const input=page.locator('#inventorySearch');
    await input.fill('no matching item');
    assert.equal(await page.locator('.pack-results').textContent(),'0 matches');
    await page.keyboard.press('Escape');
    assert.equal(await input.inputValue(),'');
    assert.ok(await input.isVisible());
    await page.keyboard.press('Escape');
    assert.ok(await input.isHidden());
    assert.deepEqual(errors,[]);
    console.log('PASS audio bank loading, preview selection, volume, peak voice count, menu keys, drag rotation, map input, pause and inventory search.');
  } finally {
    await browser.close();
  }
})().catch(e => {console.error(e);process.exitCode=1;});
