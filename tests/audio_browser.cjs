// Exercise real browser decoding, production playback and the isolated arena.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = process.env.GAME_REVIEW_URL || 'http://127.0.0.1:8741';

(async () => {
  const browser = await chromium.launch({channel:'chrome', headless:true});
  const failures = [];
  try {
    for (const name of ['death_sound', 'ui_sound', 'skill_audio_review']) {
      if(process.argv.includes('--world') && name!=='ui_sound')continue;
      const page = await browser.newPage({viewport:{width:1366,height:900}});
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('response', r => {
        if (r.status() >= 400 && r.url().includes('/sound-effects/')) errors.push(r.status()+' '+r.url());
      });
      page.setDefaultTimeout(90000);
      try {
        await page.goto(base+'/tests/'+name+'.html');
        if (name === 'skill_audio_review') {
          await page.click('#enableAudio');
          await page.waitForFunction(() => !document.querySelector('#audioChecks').disabled || document.querySelector('#audioStatus').textContent.includes('FAIL'));
          for (const [button,key] of [['audioChecks','audioTestStatus'],['audioCoverage','audioCoverage']]) {
            await page.click('#'+button);
            await page.waitForFunction(k => document.body.dataset[k],key,{timeout:300000});
            const text=await page.textContent('#audioStatus');
            assert.match(text,/^PASS/);
            console.log(text);
          }
        } else {
          await page.click('#run');
          await page.waitForFunction(() => /^(PASS|FAIL)/.test(document.querySelector('#result').textContent));
          const text=await page.textContent('#result');
          assert.match(text,/^PASS/);
          console.log(text);
        }
        if (name === 'ui_sound') {
          const checks=await require('./world_audio_browser.cjs')(page);
          console.log('PASS '+checks+' world, movement, item, combat, loot and cinematic playback checks');
        }
        assert.deepEqual(errors,[]);
      } catch(e) {
        const status=await page.locator('#audioStatus,#result,#results,#status').allTextContents().catch(()=>[]);
        console.error(name, errors.slice(0,3), status.map(line=>line.slice(-500)), e.message.slice(0,750));
        failures.push(name);
      } finally { await page.close(); }
    }
  } finally { await browser.close(); }
  assert.deepEqual(failures,[]);
})().catch(error=>{console.error(error);process.exitCode=1;});
