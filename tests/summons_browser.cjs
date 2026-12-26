// Exercise the shipped atlas loader and the poses selected by both casters.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {openHero} = require('./vanguard_command_browser.cjs');

async function checkFrames(page, expected) {
  const result = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 200; canvas.height = 220;
    const ctx = canvas.getContext('2d', {willReadFrequently:true});
    ctx.translate(100, 150);
    ctx.scale(1.1, 1.1); // ACTOR_BODY_SCALE in drawLiveActor
    const draw = ctx.drawImage;
    let cell, scale;
    ctx.drawImage = (...args) => {
      cell = args;
      scale = ctx.getTransform().a;
      draw.apply(ctx, args);
    };
    const turn = 2 * Math.PI;
    return Game.state.minions.map(unit => {
      const key = unit.kindId, opts = unit.spriteOpts, id = SpriteAssets.maps.summons[key];
      const atlas = DATA.SPRITE_MANIFEST.entries[id];
      const bottom = 150 - opts.barHeight * opts.scale - 4;
      let frames = 0;
      function check(state, step, dir, index) {
        const phase = (step + .25) / 6;
        ctx.clearRect(-100, -150, 200, 220);
        cell = null;
        SpriteAssets.drawActor(ctx, opts, {state, ang:(dir - 8) * turn / 8,
          t:state === 'idle' ? (1 + phase) * 2 : phase, ex:{walkPh:(1 + phase) * turn}});
        const [x, y, w, h, ax, ay] = atlas.frameRects[index];
        const pixels = SpriteAssets.getFrame(id, index).image;
        const label = [key, state, step, dir].join(' ');
        if (cell?.[0] !== pixels || [x,y,w,h,-ax,-ay,w,h].some((v,i) => v !== cell[i+1]) ||
            Math.abs(scale * atlas.pixelRatio - 1.1 * opts.scale) > .0001)
          throw Error('Wrong frame or pivot on ' + label);
        if (state !== 'death' && state !== 'dead') {
          const strip = ctx.getImageData(84, Math.floor(bottom)-6, 32, 6).data;
          for (let i = 3; i < strip.length; i += 4)
            if (strip[i] > 64) throw Error('Life bar overlaps ' + label);
        }
      }
      for (const state of ['idle','walk','attack','hit','death'])
        for (let step=0; step<6; step++) for (let dir=0; dir<8; dir++)
          check(state, step, dir, frames++);
      for (let dir=0; dir<8; dir++) check('dead', 0, dir, 232 + dir);
      check('idle', 0, 2, 2);
      const opaque = ctx.getImageData(0,0,200,220).data.filter((v,i) => i%4===3 && v>127).length;
      return {id, key, opaque, frames};
    });
  });
  assert.deepEqual(result.map(r => r.key), expected);
  assert.equal(new Set(result.map(r => r.id)).size, expected.length);
  for (const {key, opaque, frames} of result) {
    assert.equal(frames, 240);
    assert.ok(opaque > (key === 'hawk' ? 150 : 500), key + ' has too little visible artwork');
  }
}

module.exports = {checkFrames};
if (require.main === module) (async () => {
  const browser = await chromium.launch({headless:true, channel:'chrome'});
  try {
    for (const hero of ['gravebinder', 'wildkeeper']) {
      const undead = hero === 'gravebinder', phone = !undead;
      const skills = undead ? ['raise_dead','raise_plaguemage','gravebinder_0_2','raise_reaper'] :
        ['call_wolf','thornback_boar','wildkeeper_0_2','wildkeeper_0_3','wildkeeper_0_6'];
      const size = phone ? {width:740,height:390} : {width:1366,height:900};
      const context = await browser.newContext({viewport:size,screen:size,isMobile:phone,hasTouch:phone});
      try {
        const {page,errors} = await openHero(context, null, hero);
        await page.evaluate(ids => {
          const p = Game.state.player;
          p.lvl = 36;
          p.skills = Object.fromEntries(ids.map(id => [id,1]));
          p.computeStats();
          p.mana = p.stats.maxMana;
          Game.options.minionBars = 'always';
        }, skills);
        for (const id of skills) {
          await page.waitForFunction(() => !Game.state.player.action);
          assert.ok(await page.evaluate(({id,undead}) => {
            const p = Game.state.player;
            if (undead) Game.spawnCorpse(p.x+1,p.y,12);
            return p.performSkill(id,null,{x:p.x+1,y:p.y});
          }, {id,undead}), id);
          await page.waitForFunction(sk => Game.state.minions.some(m => m.sourceSkill === sk), id);
        }
        await checkFrames(page, undead ? ['skel_warrior','skel_mage','bone_golem','reaper'] :
          ['wolf','boar','hawk','bear','ent']);
        assert.deepEqual(errors, []);
        console.log(hero, skills.length * 240, 'frames, pivots, final poses and life bar clearance passed');
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
})().catch(error => {console.error(error); process.exitCode = 1;});
