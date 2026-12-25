// Exercise the shipped renderer in an isolated save, locally or via GAME_REVIEW_URL.
'use strict';
const assert = require('node:assert/strict');
const {chromium, webkit} = require('playwright');
const {openHero} = require('./vanguard_command_browser.cjs');

async function check(browser, phone) {
  const viewport = phone ? {width:640, height:360} : {width:1280, height:720};
  const context = await browser.newContext({viewport, screen:viewport, hasTouch:phone, isMobile:phone});
  try {
    const {page, errors} = await openHero(context, null, 'gravebinder');
    await page.evaluate(() => {
      const s = Game.state, p = s.player;
      p.lvl = 6;
      p.skills = {raise_dead:1};
      p.computeStats();
      p.mana = p.stats.maxMana;
      Game.spawnCorpse(p.x + 1, p.y, 12);
      if (!p.performSkill('raise_dead', null, {x:p.x + 1, y:p.y})) throw Error('Raise Dead failed');
    });
    await page.waitForFunction(() => Game.state.minions.some(m => m.sourceSkill === 'raise_dead'));
    const result = await page.evaluate(() => {
      const s = Game.state, m = s.minions[0], p = s.player;
      const delay = DATA.BONECRAFT.recoveryDelay;
      const height = document.getElementById('view').height;
      // Frame the bar at the centre, with and without the phone arena zoom.
      function frame(zoom = 1) {
        const lift = m.spriteOpts.barHeight * m.spriteOpts.scale + 7 / zoom;
        const canvas = Game.cinematicSnapshot(s, {
          x:m.x, y:m.y, surfaceId:m.surfaceId, lift, height:height / zoom,
        });
        const data = canvas.getContext('2d').getImageData(
          canvas.width / 2 - 32, canvas.height / 2 - 10, 52, 20).data;
        const colors = {life:0, gold:0, plus:0};
        for (let i = 0; i < data.length; i += 4) {
          const rgb = (data[i] << 16) | (data[i+1] << 8) | data[i+2];
          if (rgb === 0x58c868 || rgb === 0xe8b946) colors.life++;
          if (rgb === 0xffce73) colors.gold++;
          if (rgb === 0xacffdc) colors.plus++;
        }
        return colors;
      }
      const out = {full:frame()};
      // Align the hit clock so the exact threshold is representable on both engines.
      s.time = Math.ceil(s.time);
      m.takeDamage(m.maxHp * .5);
      const start = s.time;
      s.time = start + delay / 3;
      out.early = frame();
      s.time = start + delay - .5;
      out.late = frame();
      m.takeDamage(1);
      out.reset = frame();
      s.time = m.lastHitT + delay;
      out.mending = frame();
      out.arena = frame(.45);
      const hp = m.hp;
      m.update(.25, p, s.map);
      out.gain = (m.hp - hp) / m.maxHp;
      Game.options.minionBars = 'never';
      out.hidden = frame();
      Game.options.minionBars = 'hit';
      p.lvl = 5;
      out.lowLevel = frame();
      p.lvl = 6;
      const skill = m.sourceSkill;
      m.sourceSkill = 'recruit_shieldguard';
      out.other = frame();
      m.sourceSkill = skill;
      m.hp = m.maxHp - .1;
      m.update(.25, p, s.map);
      out.healed = frame();
      Game.options.minionBars = 'always';
      out.always = frame();
      m.die({silent:true});
      out.dead = frame();
      return out;
    });
    const none = {life:0, gold:0, plus:0};
    for (const key of ['full','healed','hidden','dead']) assert.deepEqual(result[key], none, key);
    const bars = ['early','late','reset','mending','arena','lowLevel','other','always'];
    for (const key of bars) {
      const {life,gold,plus} = result[key];
      assert.ok(life > 0, key + ' has a life bar');
      assert.equal(gold > 0, ['early','late'].includes(key), key + ' countdown');
      assert.equal(plus > 0, ['mending','arena'].includes(key), key + ' recovery');
    }
    assert.ok(result.late.gold > result.early.gold, 'ring fills toward recovery');
    assert.ok(Math.abs(result.gain - .01) < 1e-6, 'plus matches the accelerated heal');
    assert.deepEqual(errors, []);
    console.log('PASS minion recovery, hit reset, zoom and bar visibility at ' + viewport.width + 'px');
  } finally { await context.close(); }
}

(async () => {
  const safari = process.argv.includes('--webkit');
  const browser = await (safari ? webkit : chromium).launch(safari ? {} : {channel:'chrome'});
  try { for (const phone of [false,true]) await check(browser, phone); }
  finally { await browser.close(); }
})().catch(error => {console.error(error); process.exitCode=1;});
