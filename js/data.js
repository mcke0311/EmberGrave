/* =========================================================================
   EMBERGRAVE — data.js
   All game content as plain data: classes, skills, item bases, affixes,
   uniques, enemies, elite modifiers, quests, NPC dialogue, map metadata.
   Everything here is original IP. Systems read this; they never hardcode it.
   ========================================================================= */
"use strict";

const DATA = {};

// Outgoing elemental bonuses are separate from flat weapon elements and spell power.
DATA.DAMAGE_ELEMENTS = Object.freeze({ fire: "Fire", cold: "Cold", light: "Lightning", poison: "Poison", shadow: "Shadow", earth: "Earth" });
DATA.elementMultiplier = (owner, elem) => 1 + (owner?.stats?.elementPct?.[elem] || 0) / 100;
DATA.scaleElement = (owner, amount, elem) => amount * DATA.elementMultiplier(owner, elem);

/* New-game equipment is also the minimum strict authored player-art slice.
   Keeping these IDs in data lets the compiler and runtime bind the same five
   starter loadouts without duplicating class-condition heuristics. */
DATA.PLAYER_STARTER_LOADOUTS = {
  vanguard:    { main: "shortsword", chest: "quiltvest" },
  emberwitch:  { main: "gnarlwand",  chest: "quiltvest" },
  gravebinder: { main: "gnarlwand",  chest: "quiltvest" },
  wildkeeper:  { main: "ashstaff",   chest: "quiltvest" },
  veilranger:  { main: "huntbow",    chest: "quiltvest" },
};

/* =====================  CLASSES  ===================== */
DATA.CLASSES = {
  vanguard: {
    id: "vanguard", name: "Vanguard", playable: true,
    desc: "A line-breaker of the old border legions. Masters steel, rallies allies with warcries, and commands a company of soldiers.",
    baseStats: { str: 25, dex: 18, vit: 24, wil: 10 },
    baseHp: 52, baseMana: 16,
    /* plated line-breaker: steel armor, gold trim, blue tabard + glowing crystal sigil, red cape */
    palette: { skin: "#caa183", armor: "#8f9ca5", trim: "#caa44a", cloth: "#1a2430", hair: "#2c2018", eye: "#9ee7ff" },
    spriteStyle: "vanguard",
    weapon: "sword",
    trees: ["Arms", "Warcries", "Command"],
  },
  emberwitch: {
    id: "emberwitch", name: "Ember Witch", playable: true,
    desc: "An exiled elementalist who bargains with flame, frost and storm. Fragile, and rarely in reach long enough for it to matter.",
    baseStats: { str: 10, dex: 16, vit: 18, wil: 33 },
    baseHp: 40, baseMana: 38,
    /* charred ember-cultist: near-black gold-embroidered robes, ashen cracked face, red eyes */
    palette: { robe: "#1b1820", armor: "#1b1820", trim: "#b8923c", skin: "#7c7a74", cloth: "#100e12", hair: "#15110d", eye: "#ff3422" },
    spriteStyle: "ember",
    weapon: "wand",
    trees: ["Cinder", "Rime", "Tempest"],
  },
  gravebinder: {
    id: "gravebinder", name: "Gravebinder", playable: true,
    desc: "A forbidden necrotheurge who raises the dead, hexes the living, and wastes no corpse. The Marches gave him plenty to work with.",
    baseStats: { str: 14, dex: 14, vit: 22, wil: 26 },
    baseHp: 46, baseMana: 30,
    /* hooded necrotheurge: dark violet gold-trimmed robe, pale hair, deathlight-green eyes */
    palette: { robe: "#241a32", armor: "#241a32", trim: "#c7b06a", skin: "#b89078", cloth: "#140f1c", hair: "#cfcabf", eye: "#62ff9a" },
    spriteStyle: "necro",
    weapon: "wand",
    trees: ["Bonecraft", "Hex", "Rot"],
  },
  wildkeeper: {
    id: "wildkeeper", name: "Wildkeeper", playable: true,
    desc: "A warden of the deep groves who never walks alone. Beast-caller, storm-singer, and — when the green anger takes him — something with considerably more teeth.",
    baseStats: { str: 20, dex: 16, vit: 24, wil: 20 },
    baseHp: 50, baseMana: 26,
    /* antlered druid: mossy robe, brown leather, bark shoulders, green leaf-magic + eyes */
    palette: { skin: "#c89a78", armor: "#33401d", trim: "#7fa85a", cloth: "#3a2a16", hair: "#4a3420", eye: "#7dff81" },
    spriteStyle: "wild",
    weapon: "staff",
    trees: ["Wildkin", "Stormcall", "Wildshape"],
  },
  veilranger: {
    id: "veilranger", name: "Veil Ranger", playable: true,
    desc: "A ghost-quiet huntress of the border fens. Arrows that don't miss, snares that don't forgive, and a talent for not being there.",
    baseStats: { str: 14, dex: 30, vit: 20, wil: 16 },
    baseHp: 46, baseMana: 24,
    /* hooded masked assassin: black leather, purple trim, dark cloak, glowing blue eyes */
    palette: { skin: "#c8a088", armor: "#20212b", trim: "#7a52b0", cloth: "#14151e", hair: "#2a2230", eye: "#7fcaff" },
    spriteStyle: "veil",
    weapon: "bow",
    trees: ["Precision", "Snares", "Veil"],
  },
};

/* =====================  VANGUARD SKILLS  =====================
   type: melee | sweep | spin | dash | leap | nova | buff | passive
   Values are functions of rank (rk >= 1). Synergy: bonus per rank in another skill. */
DATA.SKILLS = {};
// Raised undead grow fastest on the way from the temple to the marsh.
// Each pair gives the gain per hero level through level 12, then after it.
DATA.BONECRAFT = {
  firstLevel:6, marshLevel:12, recoveryDelay:3, recoveryPct:4,
  growth:{
    raise_dead:       {life:[48,8],  damage:[1.5,.5]},
    raise_plaguemage: {life:[30,5],  damage:[1,1/3]},
    gravebinder_0_2:  {life:[78,13], damage:[1.5,.5]}, // Bone Golem
    raise_reaper:     {life:[54,9],  damage:[2,2/3]},
  },
};
DATA.TREE_NAMES = DATA.CLASSES.vanguard.trees;
// The old numeric Assault affix remains an alias for Arms on saved items.
DATA.treeStat = (cls, tree) => cls === "vanguard" && tree === 2 ? "skillTree_vanguard_command" : "skillTree_" + cls + "_" + tree;
DATA.BASIC_ATTACK = { id: "basic", name: "Attack", type: "melee", icon: "basic", mana: () => 0, dmgMult: () => 1, desc: () => "A standard attack with your equipped weapon." };

DATA.FIELD_ORDERS = { id: "field_orders", name: "Field Orders", type: "field_orders", cls: "vanguard", tree: 2,
  grantedBy: "recruit_shieldguard", mana: () => 0, castRange: () => 9, icon: "@steel/horn",
  desc: () => "Focus an enemy for 5 seconds or aim at open ground to recall your soldiers. On touch, tap to focus or hold for 0.35s to recall." };
DATA.skillById = id => id === "basic" ? DATA.BASIC_ATTACK : id === "field_orders" ? DATA.FIELD_ORDERS : DATA.SKILLS[id];
DATA.summonAuraRadius = (minion, time) => minion.auraPulseUntil > time ? DATA.SKILLS.coordinated_assault.pulseRadius : minion.auraRadius;
// The four transferable hexes share expiry, Reaping and on-kill rules.
DATA.HEX_KEYS = Object.freeze(["curseFrailty", "curseWither", "curseRend", "curseKnell"]);
DATA.hasHex = (target, time) => DATA.HEX_KEYS.some(key => target?.[key]?.until > time);

/* =====================  FIVE CLASS SKILL KITS  =====================
   The curated kits below span 15 disciplines. Archetype
   makers provide the fields consumed by combat; later rows unlock at higher
   character levels and link to prerequisites. Every invested rank costs one
   talent point. skill_perks.js adds choices at invested ranks 5 and 10. */
(function buildSkills() {
  const pct = m => Math.round(m * 100);
  const scale = (st, rk) => { const o = {}; for (const k in st) o[k] = Math.round(st[k] * rk); return o; };
  const statList = st => Object.entries(st).filter(([, v]) => v !== 0).map(([k, v]) => DATA.STAT_TEXT[k] ? DATA.STAT_TEXT[k](v) : `+${v} ${k}`).join(", ");
  const R = (lo, hi) => `${Math.round(lo)}–${Math.round(hi)}`;
  /* dmg helpers: weapon% from base/grow; flat roll from lo/loG/hi/hiG */
  const wM = s => rk => s.base + (s.grow || 0) * rk;
  const dR = s => rk => [s.lo + (s.loG || 0) * rk, s.hi + (s.hiG || 0) * rk];
  const gv = (b, g) => rk => b + (g || 0) * rk;
  const recruitEffects = {
    shieldguard: "Recruit a sword-and-shield guard who blocks frontal hits and cleaves nearby enemies. Learning this talent also grants Field Orders.",
    bowman: "Recruit a bowman who keeps his distance and shoots enemies in sight.",
    standard_bearer: "Recruit one standard bearer who follows you and buffs nearby heroes and companions. Overlapping auras use the strongest bonus for each stat."
  };

  /* ---- archetype makers: each turns a compact spec into the fields its
     performSkill case reads, plus desc(rk). ---- */
  const A = {
    /* generic weapon / spell shapes (reused across classes) */
    melee: s => ({ type: "melee", mana: gv(s.mana || 1, 0), dmgMult: wM(s), arBonus: gv(0, s.ar || 12), quarryOnHit: s.quarryOnHit,
      desc: rk => `A precise strike for ${pct(s.base + (s.grow || 0) * rk)}% weapon damage${s.quarryOnHit ? ", marking the target" : ""}.` }),
    sweep: s => ({ type: "sweep", mana: gv(s.mana || 3, 0), dmgMult: wM(s), arc: gv(s.arc || 2.6, 0), range: gv(s.range || 2.2, 0),
      desc: rk => `Sweep all foes in an arc for ${pct(s.base + (s.grow || 0) * rk)}% weapon damage.` }),
    spin: s => ({ type: "spin", mana: gv(s.mana || 6, 0), dmgMult: wM(s), dur: gv(s.dur || 1.8, 0), radius: gv(s.rad || 2.2, 0),
      desc: rk => `Whirl through everything nearby for ${pct(s.base + (s.grow || 0) * rk)}% weapon damage repeatedly.` }),
    leap: s => ({ type: "leap", mana: gv(s.mana || 8, 0), dmgMult: wM(s), radius: gv(s.rad || 2.6, 0), leapRange: gv(s.range || 8, 0),
      desc: rk => `Leap and crash down for ${pct(s.base + (s.grow || 0) * rk)}% weapon damage, stunning and knocking back nearby foes.` }),
    wfan: s => ({ type: "wfan", mana: gv(s.mana || 4, 0), count: rk => (s.count || 3) + Math.floor(rk / 4), spread: gv(s.spread || 0.5, 0), dmgMult: wM(s), quarryOnHit: s.quarryOnHit,
      desc: rk => `Loose ${(s.count || 3) + Math.floor(rk / 4)} arrows, each ${pct(s.base + (s.grow || 0) * rk)}% weapon damage${s.quarryOnHit ? "; each can mark" : ""}.` }),
    wpierce: s => ({ type: "wpierce", mana: gv(s.mana || 6, 0), dmgMult: wM(s), desc: rk => `One arrow pierces the whole line for ${pct(s.base + (s.grow || 0) * rk)}% weapon damage each.` }),
    passive: s => ({ type: "passive", pStats: rk => scale(s.stats || {}, rk), desc: rk => `Passive: ${statList(scale(s.stats || {}, rk)) || "a hidden art"}.${s.note ? " " + s.note : ""}` }),
    buff: s => ({ type: "buff", mana: gv(s.mana || 5, 0), retal: s.retal ? gv(s.retal, s.retalG || 1) : undefined,
      buff: rk => ({ id: s.id, label: s.label, emoji: s.emoji || "✦", dur: (s.dur || 25) + (s.durG || 5) * rk, stats: scale(s.stats || {}, rk) }),
      desc: rk => `For ${(s.dur || 25) + (s.durG || 5) * rk}s: ${statList(scale(s.stats || {}, rk))}${s.retal ? `; melee attackers take ${s.retal + (s.retalG || 1) * rk} cold + chill` : ""}.` }),
    projectile: s => ({ type: "projectile", mana: gv(s.mana || 2, 0), elem: s.el, proj: s.proj || "shardbolt", projSpeed: s.spd || 11, sound: s.sound || "firebolt",
      dmg: dR(s), burn: s.el === "fire" ? gv(1, 0.4) : undefined, chill: s.el === "cold" ? gv(2, 0) : undefined, pdot: s.pdot ? gv(s.pdot, s.pdotG || 0) : undefined, drain: s.drain ? gv(0.4, 0) : undefined,
      scorch: s.scorch ? gv(s.scorch, s.scorchG || 0) : undefined, buildStatic: s.buildStatic,
      desc: rk => `Hurl ${s.el || "a bolt"} for ${R(s.lo + (s.loG || 0) * rk, s.hi + (s.hiG || 0) * rk)} damage${s.scorch ? ", stacking Scorch" : ""}${s.drain ? ", draining 40% as life" : ""}.` }),
    fan: s => ({ type: "fan", mana: rk => (s.mana || 4) + Math.floor(rk / 3), elem: s.el, proj: s.proj || "shardbolt", projSpeed: s.spd || 10, sound: s.sound || "firebolt",
      count: rk => (s.count || 3) + Math.floor(rk / (s.countEvery || 4)), spread: gv(s.spread || 0.6, 0), scatter: s.scatter, wander: s.wander, projTtl: s.projTtl ? gv(s.projTtl, 0) : undefined, dmg: dR(s),
      scorch: s.scorch ? gv(s.scorch, s.scorchG || 0) : undefined, buildStatic: s.buildStatic, burn: s.el === "fire" ? gv(1, 0.4) : undefined,
      desc: rk => `Loose ${(s.count || 3) + Math.floor(rk / (s.countEvery || 4))} ${s.el} bolts, each ${R(s.lo + (s.loG || 0) * rk, s.hi + (s.hiG || 0) * rk)}${s.buildStatic ? "; each hit builds Static" : ""}.` }),
    pierce: s => ({ type: "pierce", mana: gv(s.mana || 7, 0), elem: s.el, proj: "lance", projSpeed: 13, sound: s.sound || "frost", dmg: dR(s), chill: s.el === "cold" ? gv(2.5, 0) : undefined,
      desc: rk => `Drive a spike through everything in line for ${R(s.lo + (s.loG || 0) * rk, s.hi + (s.hiG || 0) * rk)} ${s.el} damage.` }),
    chain: s => ({ type: "chain", mana: gv(s.mana || 5, 0), elem: s.el, proj: s.proj || "shardbolt", projSpeed: s.spd || 11, sound: s.sound || "firebolt", jumps: rk => (s.jumps || 2) + Math.floor(rk / 3), dmg: dR(s), chill: s.el === "cold" ? gv(2, 0) : undefined,
      desc: rk => `A bolt that leaps between ${1 + (s.jumps || 2)} foes for ${R(s.lo + (s.loG || 0) * rk, s.hi + (s.hiG || 0) * rk)} ${s.el} each.` }),
    lightning: s => ({ type: "lightning", mana: gv(s.mana || 5, 0), elem: "light", sound: "zap", jumps: rk => (s.jumps || 2) + Math.floor(rk / 3), dmg: dR(s),
      desc: rk => `An instant fork of lightning through ${1 + (s.jumps || 2) + Math.floor(rk / 3)} foes for ${R(s.lo + (s.loG || 0) * rk, s.hi + (s.hiG || 0) * rk)} each.` }),
    meteor: s => ({ type: "meteor", mana: gv(s.mana || 12, 0), elem: s.el, castRange: gv(9, 0), radius: gv(s.rad || 2.8, 0.07), delay: gv(s.delay || 0.7, 0), dmg: dR(s), burn: s.el === "fire" ? gv(2, 1) : undefined, stun: s.stun ? gv(s.stun, 0) : undefined,
      desc: rk => `Mark a point; a strike falls for ${R(s.lo + (s.loG || 0) * rk, s.hi + (s.hiG || 0) * rk)} ${s.el} damage in ${((s.rad || 2.8) + 0.07 * rk).toFixed(1)}y.` }),
    blast: s => ({ type: "blast", mana: gv(s.mana || 8, 0), elem: s.el, sound: "blast", castRange: gv(9, 0), radius: gv(s.rad || 2.2, 0.08), dmg: dR(s), burn: s.el === "fire" ? gv(2, 1) : undefined, pdot: s.el === "poison" ? gv(5, 2) : undefined,
      desc: rk => `Detonate ${s.el} at a point: ${R(s.lo + (s.loG || 0) * rk, s.hi + (s.hiG || 0) * rk)} in ${((s.rad || 2.2) + 0.08 * rk).toFixed(1)}y.` }),
    spellnova: s => ({ type: "spellnova", mana: gv(s.mana || 7, 0), elem: s.el, sound: s.el === "cold" ? "frost" : "zap", radius: gv(s.rad || 3, 0.12), dmg: dR(s), slowPct: s.el === "cold" ? gv(50, 0) : undefined, slowDur: s.el === "cold" ? gv(2.5, 0) : undefined,
      desc: rk => `A ring of ${s.el}: ${R(s.lo + (s.loG || 0) * rk, s.hi + (s.hiG || 0) * rk)} in ${((s.rad || 3) + 0.12 * rk).toFixed(1)}y.` }),
    curse: s => ({ type: "curse", mana: gv(s.mana || 4, 0), curse: s.curse, radius: gv(s.rad || 2.6, 0.1), dur: gv(s.dur || 8, 1), pct: gv(s.pct || 20, s.pctG || 4), slowPct: s.slow ? gv(s.slow, s.slowG || 2) : undefined,
      desc: rk => s.curse === "frailty" ? `Hex foes: +${(s.pct || 20) + (s.pctG || 4) * rk}% damage taken for ${(s.dur || 8) + rk}s.` : `Hex foes: ${(s.slow || 0) + (s.slowG || 2) * rk}% slower and ${(s.pct || 15) + (s.pctG || 3) * rk}% weaker for ${(s.dur || 8) + rk}s.` }),
    damaging_curse: s => ({ type: "curse", curse: s.curse, elem: "shadow", mana: gv(s.mana), dmg: dR(s),
      radius: gv(s.rad, 0.08), dur: gv(s.dur), echo: s.echo,
      desc: rk => `Curse foes for ${s.dur}s. Deal ${R(...dR(s)(rk))} shadow damage, then ${pct(s.echo)}% of that damage ${s.curse === "rend" ? "each second" : "to nearby enemies when a cursed foe dies"}.` }),
    corpse: s => ({ type: "corpse", mana: gv(s.mana || 8, 0), elem: s.el || "poison", castRange: gv(9, 0), radius: gv(s.rad || 2.3, 0.07), dmg: dR(s),
      desc: rk => `Detonate a nearby corpse for ${R(s.lo + (s.loG || 0) * rk, s.hi + (s.hiG || 0) * rk)} damage.` }),
    summon: s => ({ type: "summon", mana: gv(s.mana || 6, 0), upkeep: rk => Math.max(1, rk), minion: s.minion, needsCorpse: s.corpse, auraRadius: s.auraRadius, auraStats: s.auraRadius ? () => ({}) : undefined, castRange: gv(9, 0), cap: rk => (s.cap || 1) + Math.floor(rk / (s.capEvery || 5)),
      minionStats: rk => ({ hp: s.mhp + (s.mhpG || 0) * rk, dmg: [s.mlo + (s.mloG != null ? s.mloG : 1) * rk, s.mhi + (s.mhiG != null ? s.mhiG : 2) * rk], speed: s.mspeed || 3.2, atkRate: s.matk || 1.0, range: s.ranged ? (s.mrange || 7) : 0.9, projectile: s.ranged ? (s.proj || "venom") : undefined, sprite: s.sprite, sweepRadius: s.sweepRadius, name: s.mname, taunt: s.taunt, slamStun: s.slamStun, pdot: s.mpdot, untargetable: s.untargetable, groundImmune: s.groundImmune, noAttack: s.noAttack }),
      desc: rk => `Raise up to ${(s.cap || 1) + Math.floor(rk / (s.capEvery || 5))} ${s.label || "servants"} — ${s.mhp + (s.mhpG || 0) * rk} life, ${Math.round(s.mlo + (s.mloG != null ? s.mloG : 1) * rk)}–${Math.round(s.mhi + (s.mhiG != null ? s.mhiG : 2) * rk)} damage${s.corpse ? ", consuming a corpse or grave" : ""}.${s.sweepRadius ? ` Scythe swings hit all foes in a ${s.sweepRadius}y cone.` : ""}` }),
    minionbuff: s => ({ type: "minionbuff", mana: gv(s.mana || 9, 0), dur: gv(s.dur || 10, 1), dmgBuff: gv(s.dmgBuff || 25, s.dmgBuffG || 5), heal: gv(s.heal || 100, s.healG || 0), cd: s.cd ? gv(s.cd, 0) : undefined,
      desc: rk => `Heal your servants ${(s.heal || 100) + (s.healG || 0) * rk}% and enrage them: +${(s.dmgBuff || 25) + (s.dmgBuffG || 5) * rk}% damage for ${(s.dur || 10) + rk}s.${s.cd ? ` (${s.cd}s cooldown)` : ""}` }),
    fireclaw: s => ({ type: "fireclaw", mana: gv(s.mana || 12, 0), requiresForm: true, cd: gv(s.cd || 1.5, 0), dmg: dR(s), dmgBoost: gv(s.dmgPct || 12, s.dmgPctG || 6), dur: gv(s.dur || 8, s.durG || 1), waveRange: gv(s.range || 5, 0), explosions: rk => (s.booms || 3) + Math.floor(rk / 5), boomRadius: gv(s.boomRad || 1.9, 0), meleeMult: gv(s.melee || 1.3, s.meleeG || 0.05),
      desc: rk => `Only while shapeshifted. Claw your target for ${pct((s.melee || 1.3) + (s.meleeG || 0.05) * rk)}% weapon damage, then ${(s.booms || 3) + Math.floor(rk / 5)} fire explosions ripple outward one after another (each ${R(s.lo + (s.loG || 0) * rk, s.hi + (s.hiG || 0) * rk)}, and they stack); for ${(s.dur || 8) + (s.durG || 1) * rk}s ALL your damage becomes Fire and deals +${(s.dmgPct || 12) + (s.dmgPctG || 6) * rk}%.` }),
    trap: s => ({ type: "trap", mana: gv(s.mana || 4, 0), trapKind: s.trapKind || "barbed", castRange: gv(7, 0), dmg: dR(s), radius: gv(s.rad || 1.8, 0), slowPct: s.slow ? gv(s.slow, 0) : undefined, slowDur: s.slow ? gv(s.slowDur || 2.5, 0) : undefined, burn: s.el === "fire" ? gv(2, 1) : undefined, elem: s.el,
      desc: rk => `Plant a snare: ${R(s.lo + (s.loG || 0) * rk, s.hi + (s.hiG || 0) * rk)} ${s.el || ""} damage${s.slow ? `, ${s.slow}% slow` : ""} when sprung.` }),
    blink: s => ({ type: "blink", mana: gv(s.mana || 4, 0), blinkRange: gv(s.range || 5, 0.4), desc: rk => `Slip through shadow up to ${((s.range || 5) + 0.4 * rk).toFixed(1)}y away.` }),
    form: s => ({ type: "form", mana: gv(s.mana || 8, 0), form: s.form, dur: gv(s.dur || 18, s.durG || 2), formStats: rk => scale(s.stats || {}, rk),
      desc: rk => `Take ${s.label || ({ fang: "wolf", brute: "bear", stone: "stone guardian", apex: "primal apex" })[s.form]} shape for ${(s.dur || 18) + (s.durG || 2) * rk}s: ${statList(scale(s.stats || {}, rk))}. Re-cast to revert.` }),
    rabies: s => ({ type: "rabies", mana: gv(s.mana || 6, 0), dmgMult: wM(s), poisonDps: gv(s.pdps || 6, s.pdpsG || 2), dur: gv(s.dur || 8, 0), cloudRad: gv(s.cloudRad || 2.4, 0),
      desc: rk => `A rabid bite: ${pct(s.base + (s.grow || 0) * rk)}% weapon damage, then poison dealing HALF the bite's damage per second over ${s.dur || 8}s. A poisoned foe that dies bursts into a contagious cloud that infects the rest.` }),

    /* ===== Vanguard ===== */
    recruit: s => ({ ...A.summon(s), companyRole: s.minion, cap: () => 1, slotDrill: s.slotDrill,
      auraStats: s.auraRadius ? () => ({dmgReducePct:5}) : undefined, desc: () => recruitEffects[s.minion] }),
    company_assault: () => ({ type: "company_assault", mana: () => 8, cd: () => 12, castRange: () => 9,
      mult: rk => 1.5 + .05 * (rk - 1), radius: () => 2.3, pulseRadius: 9, dur: () => 3,
      desc: () => "Direct your company to sweep, volley and raise its standard at a chosen point." }),
    combo: s => ({ type: "combo", mana: gv(s.mana, 0), dmgMult: wM(s), range: gv(s.range, 0), arc: gv(s.arc, 0), secondaryMult: s.secondaryMult,
      desc: rk => `Sweep a ${Math.round(s.arc * 180 / Math.PI)}° arc within ${s.range} yards. Deal ${pct(s.base + s.grow * rk)}% weapon damage to your primary foe and ${pct(s.secondaryMult)}% of that to each other foe. Gain 1 Tempo per swing.` }),
    combo_finish: s => ({ type: "combo_finish", mana: gv(s.mana || 6, 0), dmgMult: wM(s), arc: gv(s.arc || 2.4, 0), range: gv(s.range || 2.3, 0), shredDur: gv(s.shredDur || 6, 0),
      desc: rk => `Spend all Tempo: a fan of cleaves (up to ${pct((s.base + (s.grow || 0) * rk) * 1.65)}% weapon damage) that shreds armor (+phys taken).` }),
    execute: s => ({ type: "execute", mana: gv(s.mana || 8, 0), base: wM(s), missingHpBonus: gv(s.miss || 2.5, 0), baseThresh: gv(s.thresh || 0.15, 0.01), cd: gv(s.cd || 6, 0),
      desc: rk => `Overhead: ${pct(s.base + (s.grow || 0) * rk)}% +up to ${pct(s.miss || 2.5)}% from missing HP; instant-kills non-bosses below ${Math.round((s.thresh || 0.15 + 0.01 * rk) * 100)}%. Spends Tempo; kills refund it.` }),
    shout: s => ({ type: "shout", mana: gv(s.mana || 4, 0), healPct: gv(s.healPct || 12, s.healG || 1.2), runPct: gv(s.runPct || 20, s.runG || 1), rallyDur: gv(s.rallyDur || 4, 0), radius: gv(s.radius || 5, 0),
      desc: rk => `Heal ${Math.round((s.healPct || 12) + (s.healG || 1.2) * rk)}% life, cleanse slows, +${Math.round((s.runPct || 20) + (s.runG || 1) * rk)}% move for ${s.rallyDur || 4}s; heals nearby minions.` }),
    fear: s => ({ type: "fear", mana: gv(s.mana || 7, 0), radius: gv(s.radius || 4, s.radG || 0.2), dur: gv(s.dur || 2.5, s.durG || 0.2),
      desc: rk => `Foes within ${((s.radius || 4) + (s.radG || 0.2) * rk).toFixed(1)}y flee for ${((s.dur || 2.5) + (s.durG || 0.2) * rk).toFixed(1)}s (bosses slowed).` }),
    combat_stance: s => ({ type: "combat_stance", mana: gv(s.mana || 4, 0), stanceId: s.stanceId, stats: rk => scale(s.stats || {}, rk), rootArmor: s.rootArmor ? gv(s.rootArmor, 0) : undefined,
      desc: rk => `Toggle: ${statList(scale(s.stats || {}, rk))}.${s.stanceId === "berserk" ? " Builds Tempo faster but exposes you." : s.stanceId === "bulwark" ? " Hardens further while you hold ground." : ""}` }),
    parry_stance: s => ({ type: "parry_stance", mana: gv(s.mana || 4, 0), stanceId: "riposte", riposteMult: wM(s), stunDur: gv(s.stun || 0.8, 0), drainPerSec: gv(s.drain || 3, 0),
      desc: rk => `Toggle: parry the next melee blow and counter for ${pct(s.base + (s.grow || 0) * rk)}% weapon damage + stun. Drains aether.` }),
    charge: s => ({ type: "charge", mana: gv(s.mana || 4, 0), chargeRange: gv(s.range || 7, s.rangeG || 0.3), mult: wM(s), width: gv(s.width || 1.3, 0), kbForce: gv(s.kb || 1.5, 0), stunDur: gv(s.stun || 0.8, 0),
      desc: rk => `Barrel ${((s.range || 7) + (s.rangeG || 0.3) * rk).toFixed(0)}y in a lane, ${pct(s.base + (s.grow || 0) * rk)}% weapon damage + knock-aside; first foe stunned.` }),
    grapple: s => ({ type: "grapple", mana: gv(s.mana || 5, 0), grappleRange: gv(s.range || 8, s.rangeG || 0.3), stunDur: gv(s.stun || 1.0, s.stunG || 0.06), mult: wM(s),
      desc: rk => `Yank a foe to you (stun + ${pct(s.base + (s.grow || 0) * rk)}% weapon damage); vs bosses, pull yourself to them.` }),
    thrown: s => ({ type: "thrown", mana: gv(s.mana || 3, 0), throwRange: gv(s.range || 8, s.rangeG || 0.3), mult: wM(s), count: rk => (s.count || 1) + Math.floor(rk / 4),
      desc: rk => `Hurl ${(s.count || 1) + Math.floor(rk / 4)} spinning blade(s) that pierce out and back, ${pct(s.base + (s.grow || 0) * rk)}% weapon damage per pass.` }),
    shockwave: s => ({ type: "shockwave", mana: gv(s.mana || 6, 0), range: gv(s.range || 7, s.rangeG || 0), waveWidth: gv(s.width || 1.5, 0), stun: gv(s.stun || 1.0, s.stunG || 0), mult: s.base ? wM(s) : undefined, elem: s.el, dmg: s.lo !== undefined ? dR(s) : undefined,
      desc: rk => `A crack races ${(s.range || 7) + (s.rangeG || 0) * rk}y outward, erupting on every foe it crosses${s.base ? ` for ${pct(s.base + (s.grow || 0) * rk)}% weapon damage` : ` for ${R(s.lo + (s.loG || 0) * rk, s.hi + (s.hiG || 0) * rk)} earth`} + stun.` }),
    bash: s => ({ type: "bash", mana: gv(s.mana || 5, 0), arc: gv(s.arc || 2.0, 0), range: gv(s.range || 2.3, 0), dmgMult: wM(s), knockback: gv(s.kb || 3, 0),
      desc: rk => `Shield-bash cone: ${pct(s.base + (s.grow || 0) * rk)}% weapon damage + heavy knockback (longer stun on a wall).` }),
    banner: s => ({ type: "banner", mana: gv(s.mana || 6, 0), radius: gv(s.radius || 4, 0), dur: gv(s.dur || 30, 0), allyDmg: gv(s.allyDmg || 12, s.allyDmgG || 1), allyIas: gv(s.allyIas || 8, s.allyIasG || 0.6), enemyDmg: gv(s.enemyDmg || 12, s.enemyDmgG || 0.8),
      desc: rk => `Plant a banner: allies inside +${Math.round((s.allyDmg || 12) + (s.allyDmgG || 1) * rk)}% damage & +${Math.round((s.allyIas || 8) + (s.allyIasG || 0.6) * rk)}% attack speed; enemies deal less.` }),
    banner_ultimate: s => ({ type: "banner_ultimate", mana: gv(s.mana || 12, 0), radius: gv(s.radius || 5, 0), dur: gv(s.dur || 20, 0), allyDmg: gv(s.allyDmg || 14, 1), allyIas: gv(s.allyIas || 10, 0.6), enemyDmg: gv(s.enemyDmg || 10, 0.6), heal: gv(s.heal || 4, 0),
      desc: rk => `A standard that pulses ${s.heal || 4}%/s healing + a damage aura and floods fear-immunity to allies who stand in it.` }),
    warshout_debuff: s => ({ type: "warshout_debuff", mana: gv(s.mana || 7, 0), radius: gv(s.radius || 5, s.radG || 0.2),
      desc: rk => `A no-damage roar: foes within ${((s.radius || 5) + (s.radG || 0.2) * rk).toFixed(1)}y are armor-shredded, slowed, and weakened.` }),

    /* ===== Ember Witch ===== */
    firewall: s => ({ type: "firewall", mana: gv(s.mana || 9, 0), castRange: gv(8, 0), len: gv(s.len || 4, s.lenG || 0.3), dmg: dR(s), dur: gv(s.dur || 5, s.durG || 0.3),
      desc: rk => `Lay a burning line that sears anything crossing it for ${R(s.lo + (s.loG || 0) * rk, s.hi + (s.hiG || 0) * rk)} every 0.4s it stands in the flames, lasting ${((s.dur || 5) + (s.durG || 0.3) * rk).toFixed(1)}s.` }),
    pyreblast: s => ({ type: "pyreblast", mana: gv(s.mana || 10, 0), castRange: gv(9, 0), radius: gv(s.rad || 2.2, 0.05), dmg: dR(s), perStack: gv(s.perStack || 5, s.perStackG || 2),
      desc: rk => `Detonate a spot: ${R(s.lo + (s.loG || 0) * rk, s.hi + (s.hiG || 0) * rk)} fire +${Math.round((s.perStack || 5) + (s.perStackG || 2) * rk)} per Scorch stack consumed. Each stack consumed has a ${Math.round((0.10 + 0.02 * rk) * 100)}% chance to erupt a second Pyre here.` }),
    freezenova: s => ({ type: "freezenova", mana: gv(s.mana || 8, 0), radius: gv(s.rad || 3, 0.1), dmg: dR(s), freeze: gv(s.freeze || 1.5, s.freezeG || 0.1),
      desc: rk => `An ice ring: ${R(s.lo + (s.loG || 0) * rk, s.hi + (s.hiG || 0) * rk)} cold + a true FREEZE for ${((s.freeze || 1.5) + (s.freezeG || 0.1) * rk).toFixed(1)}s.` }),
    balllightning: s => ({ type: "balllightning", mana: gv(s.mana || 10, 0), dmg: dR(s), dur: gv(s.dur || 4, s.durG || 0.2),
      desc: rk => `A drifting plasma orb that discharges arcs (${R(s.lo + (s.loG || 0) * rk, s.hi + (s.hiG || 0) * rk)}) for ${((s.dur || 4) + (s.durG || 0.2) * rk).toFixed(1)}s.` }),
    arcblink: s => ({ type: "arcblink", mana: gv(s.mana || 8, 0), blinkRange: gv(s.range || 7, 0.2), radius: gv(s.rad || 2.4, 0), dmg: dR(s),
      desc: rk => `Blink up to ${((s.range || 7) + 0.2 * rk).toFixed(1)}y; on arrival a static burst zaps for ${R(s.lo + (s.loG || 0) * rk, s.hi + (s.hiG || 0) * rk)} nearby.` }),
    overloadnuke: s => ({ type: "overloadnuke", mana: gv(s.mana || 16, 0), radius: gv(s.rad || 4, 0.1), dmg: dR(s), perStatic: gv(s.perStatic || 3, s.perStaticG || 1),
      desc: rk => `Dump all Static: ${R(s.lo + (s.loG || 0) * rk, s.hi + (s.hiG || 0) * rk)} +${Math.round((s.perStatic || 3) + (s.perStaticG || 1) * rk)} per Static, with a stun.` }),
    groundfield: s => ({ type: "groundfield", mana: gv(s.mana || 12, 0), fieldKind: s.fieldKind, castRange: gv(9, 0), radius: gv(s.rad || 3, s.radG || 0.1), dur: gv(s.dur || 6, s.durG || 0.3), tickEvery: gv(s.tick || 0.5, 0), dmg: s.lo !== undefined ? dR(s) : undefined,
      slowPct: s.slow ? gv(s.slow, 0) : undefined, selfDodge: s.selfDodge ? gv(s.selfDodge, 0) : undefined, weakenPct: s.weaken ? gv(s.weaken, s.weakenG || 0) : undefined, heal: s.heal ? gv(s.heal, 0) : undefined,
      desc: rk => `${s.fdesc || "A persistent field"} in ${((s.rad || 3) + (s.radG || 0.1) * rk).toFixed(1)}y for ${((s.dur || 6) + (s.durG || 0.3) * rk).toFixed(1)}s${s.lo !== undefined ? `, dealing ${R(s.lo + (s.loG || 0) * rk, s.hi + (s.hiG || 0) * rk)} every ${(s.tick || 0.5).toFixed(1)}s` : ""}.` }),

    /* ===== Gravebinder ===== */
    ward: s => ({ type: "ward", mana: gv(s.mana || 10, 0), shield: gv(s.shield || 40, s.shieldG || 18), dur: gv(s.dur || 12, 0), retal: gv(s.retal || 4, s.retalG || 2),
      desc: rk => `A bone shield absorbing ${Math.round((s.shield || 40) + (s.shieldG || 18) * rk)} damage for ${s.dur || 12}s; melee attackers are gored and slowed.` }),
    sacrifice: s => ({ type: "sacrifice", mana: gv(s.mana || 22, 0), mode: s.mode || "all", dmg: s.lo !== undefined ? dR(s) : undefined, radius: gv(s.rad || 2.6, 0), castRange: gv(s.castRange || 9, 0), healPct: gv(s.healPct || 18, s.healG || 3), fieldRadius: gv(s.fieldRadius || 2.6, 0), fieldTtl: gv(s.fieldTtl || 6, 0), fieldHeal: gv(s.fieldHeal || 3, 0),
      desc: rk => s.mode === "one" ? `Sacrifice a beast to heal ${Math.round((s.healPct || 18) + (s.healG || 3) * rk)}% to you & the pack and leave a regrowth field.` : `Detonate ALL minions: each bursts (${R(s.lo + (s.loG || 0) * rk, s.hi + (s.hiG || 0) * rk)} × life%) and leaves a corpse.` }),
    siphon_beam: s => ({ type: "siphon_beam", mana: gv(s.mana || 10, 0), tickDmg: gv(s.tickDmg || 4, s.tickG || 2), drain: gv(s.drain || 0.35, 0), maxChannel: gv(s.maxChannel || 4, 0), tickRate: gv(s.tickRate || 0.25, 0), manaPerSec: gv(s.manaPerSec || 2, 0),
      desc: rk => `Channel a life-tether: ${Math.round((s.tickDmg || 4) + (s.tickG || 2) * rk)}/tick (ramping), healing a share; follows and re-acquires.` }),
    doom: s => ({ type: "doom", mana: gv(s.mana || 9, 0), timer: gv(s.timer || 4, s.timerG || 0.2), dmgLo: gv(s.lo || 22, s.loG || 8), dmgHi: gv(s.hi || 36, s.hiG || 12), radius: gv(s.rad || 3, 0),
      desc: rk => `Brand a foe with a ${((s.timer || 4) + (s.timerG || 0.2) * rk).toFixed(1)}s death-timer; on expiry/death it detonates ${R(s.lo || 22, s.hi || 36)} nearby.` }),
    taunt_curse: s => ({ type: "taunt_curse", mana: gv(s.mana || 7, 0), radius: gv(s.rad || 3, 0.1), dur: gv(s.dur || 4, s.durG || 0.3),
      desc: rk => `Cursed foes within ${((s.rad || 3) + 0.1 * rk).toFixed(1)}y stampede to a mark, ignoring you, for ${((s.dur || 4) + (s.durG || 0.3) * rk).toFixed(1)}s.` }),
    plague_seed: s => ({ type: "plague_seed", mana: gv(s.mana || 6, 0), dur: gv(s.dur || 6, 1), tick: gv(s.tick || 4, s.tickG || 2), spreadRange: gv(s.spread || 3.5, 0), burstRange: gv(s.burst || 2.5, 0),
      desc: rk => `Infect a foe: ${Math.round((s.tick || 4) + (s.tickG || 2) * rk)} poison/s for ${(s.dur || 6) + rk}s; leaps to the healthy and bursts on death.` }),
    devour: s => ({ type: "devour", mana: gv(s.mana || 5, 0), healPct: gv(s.healPct || 14, s.healG || 2),
      desc: rk => `Consume the nearest corpse: heal ${Math.round((s.healPct || 14) + (s.healG || 2) * rk)}% life, cleanse poison/slow; minions heal too.` }),
    corpse_launch: s => ({ type: "corpse_launch", mana: gv(s.mana || 7, 0), castRange: gv(9, 0), dmg: dR(s), knockback: gv(s.kb || 2, 0), sprayRadius: gv(s.spray || 1.6, 0), projSpeed: gv(s.spd || 11, 0),
      desc: rk => `Hurl a corpse: ${R(s.lo + (s.loG || 0) * rk, s.hi + (s.hiG || 0) * rk)} poison + knockback, and it lands as a fresh corpse.` }),
    reap: s => ({ type: "reap", mana: gv(s.mana || 20, 0), arc: gv(s.arc || 2.6, 0), radius: gv(s.rad || 3.4, 0), dmg: dR(s), bonusVsCursed: gv(s.bonus || 60, 0), reapHeal: gv(s.reapHeal || 3, 1),
      desc: rk => `A scythe arc: ${R(s.lo + (s.loG || 0) * rk, s.hi + (s.hiG || 0) * rk)} shadow, +${s.bonus || 60}% vs cursed; detonates Doom and reaps life per cursed hit.` }),
    outbreak: s => ({ type: "outbreak", mana: gv(s.mana || 24, 0), maxR: gv(s.maxR || 9, 0), dur: gv(s.dur || 1.2, 0), tick: gv(s.tick || 5, s.tickG || 2), corpseDmg: gv(s.corpseDmg || 16, s.corpseG || 6),
      desc: rk => `A ring expands to ${s.maxR || 9}y: infects every foe with Contagion and ruptures every corpse it passes.` }),
    summon_golem: s => ({ type: "summon_golem", mana: gv(s.mana || 14, 0), gatherRadius: gv(s.gather || 5, 0), maxCorpses: rk => (s.maxCorpses || 3) + Math.floor(rk / 5), growHp: gv(s.growHp || 40, 0), growDmg: gv(s.growDmg || 4, 0), tauntRadius: gv(s.taunt || 4, 0), slamDmg: dR(s),
      desc: rk => `Stitch corpses into a Bone Golem — re-cast on nearby corpses to feed & grow it (bigger, tougher, harder slam). Max stitches ${(s.maxCorpses || 3) + Math.floor(rk / 5)} (+1 per 5 ranks); each cast needs a corpse.` }),

    /* ===== Veil Ranger ===== */
    umbral_knife: s => ({type:"umbral_knife",mana:gv(3,0),dmgMult:r=>1.2+.10*(r-1),castRange:()=>8,exposeDuration:()=>4,attackCycle:()=>1,
      desc:r=>`Throw a blade: ${Math.round((1.2+.1*(r-1))*100)}% physical weapon damage; exposes the first enemy hit for 4s. Works with any weapon.`}),
    dusk_cleave: s => ({type:"dusk_cleave",mana:gv(5,0),dmgMult:r=>1.5+.12*(r-1),range:()=>3,arc:()=>140*Math.PI/180,exposedBonus:()=>30,cd:()=>3,
      desc:r=>`Sweep a 140° cone: ${Math.round((1.5+.12*(r-1))*100)}% physical weapon damage, +30% against Exposed. Works with any weapon.`}),
    shadow_flurry: s => ({type:"shadow_flurry",mana:gv(7,0),dmgMult:r=>.45+.04*(r-1),castRange:()=>7,radius:()=>3,count:()=>5,exposedBonus:()=>30,cd:()=>5,
      desc:r=>`Release 5 blades into a 3y area: ${Math.round((.45+.04*(r-1))*100)}% physical weapon damage each, +30% against Exposed. Blades visit each enemy before repeating. Works with any weapon.`}),
    deathblow: s => ({type:"deathblow",mana:gv(10,0),dmgMult:r=>2.2+.18*(r-1),castRange:()=>8,exposedBonus:()=>30,missingHpBonus:()=>.75,cd:()=>8,
      desc:r=>`Throw a heavy blade: ${Math.round((2.2+.18*(r-1))*100)}% physical weapon damage, +30% against Exposed and up to +75% with missing life. A damaging hit detonates Killing Mark. Works with any weapon.`}),
    charge_shot: s => ({ type: "charge_shot", mana: gv(s.mana || 5, 0), maxDraw: gv(s.maxDraw || 1.1, 0), dmgMin: wMpct(s, "min"), dmgMax: wMpct(s, "max"), quarryBonus: gv(s.quarryBonus || 20, 0),
      desc: rk => `Hold to draw: ${pct(s.min)}%–${pct((s.max || 3.2) + (s.maxG || 0) * rk)}% weapon damage, deep pierce at full; consumes Quarry for bonus.` }),
    ricochet: s => ({ type: "ricochet", mana: gv(s.mana || 6, 0), dmgMult: wM(s), bounces: rk => (s.bounces || 3) + Math.floor(rk / 2),
      desc: rk => `An arrow that bounces between ${(s.bounces || 3) + Math.floor(rk / 2)} foes (−12%/bounce) and ricochets off walls.` }),
    rain: s => ({ type: "rain", mana: gv(s.mana || 12, 0), castRange: gv(9, 0), radius: gv(s.rad || 3, s.radG || 0.06), dur: gv(s.dur || 4, s.durG || 0.2), dmgMult: wM(s),
      desc: rk => `Rain arrows over ${((s.rad || 3) + (s.radG || 0.06) * rk).toFixed(1)}y for ${((s.dur || 4) + (s.durG || 0.2) * rk).toFixed(1)}s (${pct(s.base + (s.grow || 0) * rk)}%/tick); +25% on Quarry. Recasting replaces the previous Arrowfall zone.` }),
    dragnet: s => ({ type: "dragnet", mana: gv(s.mana || 6, 0), castRange: ()=>7, radius: rk=>3+.08*(rk-1), dmg: rk=>[10+5*(rk-1),16+6*(rk-1)], root: rk=>Math.min(3,1.25+.08*(rk-1)), cd: ()=>6,
      desc: rk=>`Throw a net within 7y: ${10+5*(rk-1)}–${16+6*(rk-1)} physical trap damage in ${(3+.08*(rk-1)).toFixed(2)}y. Pull foes together over 0.3s, then root for ${Math.min(3,1.25+.08*(rk-1)).toFixed(2)}s. Bosses are slowed 40% instead. 6s cooldown. Works with any weapon.` }),
    tripwire: s => ({ type: "tripwire", mana: gv(s.mana || 6, 0), length: gv(s.len || 4, s.lenG || 0.2), dmg: dR(s), bleed: gv(s.bleed || 4, s.bleedG || 0.8), root: gv(s.root || 0.8, 0), ttl: gv(s.ttl || 20, 0),
      desc: rk => `String a wire: the first crosser is rooted and every foe on it bleeds (${R(s.lo + (s.loG || 0) * rk, s.hi + (s.hiG || 0) * rk)}).` }),
    decoy: s => ({ type: "decoy", mana: gv(s.mana || 8, 0), hp: gv(s.hp || 40, s.hpG || 18), taunt: gv(s.taunt || 5, s.tauntG || 0.2), lifetime: gv(s.life || 8, s.lifeG || 0.4),
      desc: rk => `A clockwork lure (${Math.round((s.hp || 40) + (s.hpG || 18) * rk)} HP) taunts foes for ${Math.round((s.life || 8) + (s.lifeG || 0.4) * rk)}s, then scatters caltrops.` }),
    afterimage: s => ({ type: "afterimage", mana: gv(s.mana || 6, 0), range: gv(s.range || 4.5, 0), hp: gv(s.hp || 30, 0), taunt: gv(s.taunt || 5, 0), lifetime: gv(s.life || 2.5, 0),
      desc: rk => `Roll ${(s.range || 4.5).toFixed(1)}y and leave an after-image that draws fire for ${(s.life || 2.5).toFixed(1)}s.` }),
    weapon_coat: s => ({ type: "weapon_coat", mana: gv(s.mana || 5, 0), dur: gv(s.dur || 14, s.durG || 0.8), pdot: gv(s.pdot || 3, s.pdotG || 1),
      desc: rk => `For ${Math.round((s.dur || 14) + (s.durG || 0.8) * rk)}s, every arrow inflicts a stacking ${Math.round((s.pdot || 3) + (s.pdotG || 1) * rk)} poison DoT.` }),
    deathmark: s => ({ type: "deathmark", mana: gv(s.mana || 7, 0), dur: gv(s.dur || 5, s.durG || 0.3), amp: gv(s.amp || 20, s.ampG || 2), detDmg: gv(s.detDmg || 12, s.detG || 6),
      desc: rk => `Mark a foe: +${Math.round((s.amp || 20) + (s.ampG || 2) * rk)}% damage taken; on death/expiry it detonates and spreads a half-mark.` }),
    detonate_dots: s => ({ type: "detonate_dots", mana: gv(s.mana || 14, 0), dotMult: gv(s.dotMult || 3, s.dotG || 0.2), perQuarry: gv(s.perQuarry || 15, 0), markBonus: gv(s.markBonus || 60, s.markG || 6),
      desc: rk => `Detonate all wounds on screen: ${(s.dotMult || 3).toFixed(1)}× remaining DoT + bonuses per Quarry/Killing-Mark, then consume them.` }),

    /* ===== Wildkeeper ===== */
    totem: s => ({ type: "totem", mana: gv(s.mana || 8, 0), totemKind: s.totemKind || "storm", castRange: gv(9, 0), cap: rk => (s.cap || 1) + Math.floor(rk / (s.capEvery || 6)), ttl: gv(s.ttl || 14, s.ttlG || 0), radius: gv(s.rad || 4.5, 0), zapCd: gv(s.zapCd || 1.1, 0), dmg: dR(s), pulseCd: gv(s.pulseCd || 1.4, 0), wispCd: gv(s.wispCd || 3, 0),
      desc: rk => s.totemKind === "tempest" ? `A totem that pulses an expanding storm ring (${R(s.lo + (s.loG || 0) * rk, s.hi + (s.hiG || 0) * rk)}) and spawns spark-wisps.` : `Plant a totem (cap ${(s.cap || 1) + Math.floor(rk / (s.capEvery || 6))}) that auto-zaps the nearest foe for ${R(s.lo + (s.loG || 0) * rk, s.hi + (s.hiG || 0) * rk)}.` }),
    roamaoe: s => ({ type: "roamaoe", mana: gv(s.mana || 16, 0), ttl: gv(s.ttl || 6, s.ttlG || 0.2), radius: gv(s.rad || 2.4, 0), tickCd: gv(s.tick || 0.4, 0), drift: gv(s.drift || 2.5, 0), dmg: dR(s), pull: gv(s.pull || 1.5, 0),
      desc: rk => `Loose a tornado that wanders toward foes, dragging them in and grinding ${R(s.lo + (s.loG || 0) * rk, s.hi + (s.hiG || 0) * rk)}/tick for ${((s.ttl || 6) + (s.ttlG || 0.2) * rk).toFixed(1)}s.` }),
  };
  /* charge_shot helper: min is fixed %, max scales */
  function wMpct(s, which) { return which === "min" ? gv(s.min, 0) : gv(s.max || 3.2, s.maxG || 0); }

  /* ====================  THE FIVE KITS  ====================
     Each entry: {nm, tag, row, pre(prereq name), icon, fl, +params}. id auto = cls_tree_idx
     (load-bearing ids overridden where the engine reads them). cols auto-laid by row. */
  const K = {
    vanguard: [
      [ /* Arms — Tempo combo */
        { nm: "Tempo Strike", tag: "combo", row: 0, icon: "@steel/sword", base: 1.10, grow: 0.05, mana: 2, range: 2, arc: 2 * Math.PI / 3, secondaryMult: 0.75, fl: "One swing, and the rhythm begins." },
        { nm: "Sunder Combo", tag: "combo_finish", row: 1, pre: "Tempo Strike", icon: "@steel/cleave", base: 1.0, grow: 0.065, arc: 2.4, range: 2.3, shredDur: 6, mana: 6, fl: "Spend the rhythm all at once." },
        { nm: "Riposte Stance", tag: "parry_stance", row: 1, pre: "Tempo Strike", icon: "@steel/crescent", base: 1.8, grow: 0.1, stun: 0.8, drain: 3, fl: "Invite the blow. Answer it." },
        { nm: "Weapon Mastery", tag: "passive", row: 2, pre: "Sunder Combo", icon: "@steel/hand", stats: { arPct: 10 }, tempoCapBonus: 0, fl: "Steel remembers a steady hand." },
        { nm: "Berserker Stance", tag: "combat_stance", row: 2, pre: "Riposte Stance", icon: "@blood/fist", stanceId: "berserk", stats: { ias: 18, lifeSteal: 6, dmgTakenPct: 12 }, fl: "No guard. Only forward." },
        { nm: "Bulwark Stance", tag: "combat_stance", row: 2, pre: "Riposte Stance", icon: "@steel/shield", stanceId: "bulwark", stats: { dmgReducePct: 18, block: 12, immovable: 1 }, rootArmor: 0.3, fl: "Be the wall." },
        { nm: "Headtaker", tag: "execute", row: 3, pre: "Weapon Mastery", icon: "@blood/axe", base: 2.0, miss: 2.5, thresh: 0.15, cd: 6, mana: 8, fl: "Some necks are invitations." },
        { armsPath: "Assault", id: "vanguard_2_0", nm: "Bull Charge", tag: "charge", row: 0, icon: "@phys/shield", base: 1.1, grow: 0.05, range: 7, rangeG: 0.3, width: 1.3, kb: 1.5, stun: 0.8, mana: 4, fl: "A door, and you are the ram." },
        { armsPath: "Assault", id: "vanguard_2_1", nm: "Harpoon Chain", tag: "grapple", row: 1, pre: "Bull Charge", icon: "@steel/chainlink", base: 0.8, grow: 0.04, range: 8, rangeG: 0.3, stun: 1.0, stunG: 0.06, mana: 5, fl: "Come here." },
        { armsPath: "Assault", id: "vanguard_2_2", nm: "Returning Axe", tag: "thrown", row: 1, pre: "Bull Charge", icon: "@steel/axe", base: 0.9, grow: 0.05, range: 8, rangeG: 0.3, count: 1, mana: 3, fl: "It always comes back. So does he." },
        { armsPath: "Assault", id: "vanguard_2_3", nm: "Fleet of Foot", tag: "passive", row: 2, pre: "Harpoon Chain", icon: "@light/wing", stats: { frw: 3 }, fl: "March fast, strike faster." },
        { armsPath: "Assault", id: "ground_slam", nm: "Seismic Slam", tag: "shockwave", row: 2, pre: "Returning Axe", icon: "@earth/spike", base: 0.9, grow: 0.06, range: 6, rangeG: 0.3, width: 1.6, stun: 1.0, stunG: 0.06, mana: 6, fl: "The ground forgives nothing." },
        { armsPath: "Assault", id: "vanguard_2_5", nm: "Shield Breaker", tag: "bash", row: 2, pre: "Returning Axe", icon: "@steel/burst", base: 0.8, grow: 0.05, arc: 2.0, range: 2.3, kb: 3, mana: 5, fl: "Make space. Violently." },
        { armsPath: "Assault", id: "vanguard_2_6", nm: "Skyfall Leap", tag: "leap", row: 3, pre: "Fleet of Foot", icon: "@earth/comet", base: 1.3, grow: 0.15, rad: 2.6, range: 8, mana: 8, fl: "Death from a modest height." },
      ],
      [ /* Warcries */
        { nm: "Rallying Cry", tag: "shout", row: 0, icon: "@holy/wing", healPct: 12, healG: 1.2, runPct: 20, rallyDur: 4, radius: 5, mana: 4, fl: "Up. We are not finished." },
        { id: "terrifying_bellow", nm: "Terrifying Bellow", tag: "fear", row: 1, pre: "Rallying Cry", icon: "@shadow/skull", radius: 4, radG: 0.2, dur: 2.5, durG: 0.2, mana: 7, fl: "Even the dead remember fear." },
        { nm: "War Banner", tag: "banner", row: 1, pre: "Rallying Cry", icon: "@phys/banner", radius: 4, allyDmg: 12, allyDmgG: 1, allyIas: 8, enemyDmg: 12, dur: 30, mana: 6, fl: "Hold this ground, or die at a known coordinate." },
        { nm: "Iron Will", tag: "passive", row: 2, pre: "Terrifying Bellow", icon: "@steel/rune", stats: { ccReduce: 5 }, fl: "The body breaks after the mind does." },
        { nm: "Sundering Roar", tag: "warshout_debuff", row: 2, pre: "War Banner", icon: "@phys/wave", radius: 5, radG: 0.2, mana: 7, fl: "A word that pries armor loose." },
        { nm: "Standard of the Last Stand", tag: "banner_ultimate", row: 3, pre: "Iron Will", icon: "@holy/cross", radius: 5, dur: 20, heal: 4, mana: 12, fl: "Where it stands, no one falls alone." },
      ],
      [
        { id: "recruit_shieldguard", nm: "Recruit Shieldguard", tag: "recruit", row: 0, minion: "shieldguard", slotDrill: "shieldwall_drill", sprite: "shieldguard", label: "shieldguards", mname: "Shieldguard", mana: 4, mhp: 72, mhpG: 14, mlo: 4, mhi: 8, mspeed: 3.8, icon: "@steel/shield" },
        { id: "recruit_bowman", nm: "Recruit Bowman", tag: "recruit", row: 1, pre: "Recruit Shieldguard", minion: "bowman", slotDrill: "volley_drill", sprite: "bowman", label: "bowmen", mname: "Bowman", ranged: true, proj: "arrow", mana: 5, mhp: 38, mhpG: 9, mlo: 4, mhi: 7, mspeed: 3.8, icon: "@steel/bow" },
        { id: "recruit_standard_bearer", nm: "Recruit Standard Bearer", tag: "recruit", row: 1, pre: "Recruit Shieldguard", minion: "standard_bearer", sprite: "standard_bearer", label: "standard bearers", mname: "Standard Bearer", noAttack: true, mana: 6, mhp: 60, mhpG: 12, mlo: 0, mhi: 0, mloG: 0, mhiG: 0, mspeed: 4.2, auraRadius: 6, icon: "@holy/banner" },
        { id: "volley_drill", nm: "Volley Drill", tag: "passive", row: 2, pre: "Recruit Bowman", stats: { bowmanDamage: 4 }, icon: "@steel/volley" },
        { id: "shieldwall_drill", nm: "Shieldwall Drill", tag: "passive", row: 2, pre: "Recruit Shieldguard", stats: { shieldguardBlock: 2 }, icon: "@steel/shield" },
        { id: "field_logistics", nm: "Field Logistics", tag: "passive", row: 2, pre: "Recruit Standard Bearer", stats: { companyEconomy: 5 }, icon: "@holy/helm" },
        { id: "coordinated_assault", nm: "Coordinated Assault", tag: "company_assault", row: 3, pre: "Shieldwall Drill", icon: "@steel/horn" },
      ],
    ],
    emberwitch: [
      [ /* Cinder — Scorch */
        { nm: "Emberbolt", tag: "projectile", row: 0, icon: "@fire/spark", el: "fire", proj: "firebolt", lo: 4, loG: 2, hi: 8, hiG: 3, scorch: 1.2, scorchG: 0.4, mana: 2, fl: "Every fire remembers being a spark." },
        { nm: "Fan of Cinders", tag: "fan", row: 1, pre: "Emberbolt", icon: "@fire/burst", el: "fire", proj: "firebolt", lo: 2, loG: 1, hi: 5, hiG: 2, count: 3, scorch: 1.0, mana: 4, fl: "Crowd control, the old way." },
        { nm: "Heat Haze", tag: "passive", row: 1, pre: "Emberbolt", icon: "@fire/flame", stats: { spellPct: 4, scorchPct: 10, scorchSpread: 1 }, fl: "The air itself starts to char." },
        { nm: "Wall of Fire", tag: "firewall", row: 2, pre: "Fan of Cinders", icon: "@fire/beam", len: 4, lenG: 0.3, lo: 5, loG: 2, hi: 9, hiG: 3, dur: 5, durG: 0.3, mana: 9, fl: "A line the fire will not cross back over." },
        { nm: "Meteor", tag: "meteor", row: 2, pre: "Heat Haze", icon: "@fire/meteor", el: "fire", lo: 16, loG: 7, hi: 28, hiG: 9, rad: 2.8, stun: 0.6, mana: 12, fl: "She points; the sky apologizes." },
        { nm: "Pyre", tag: "pyreblast", row: 3, pre: "Wall of Fire", icon: "@fire/column", lo: 8, loG: 4, hi: 14, hiG: 6, rad: 2.2, perStack: 5, perStackG: 2, mana: 10, fl: "Collect on every debt of heat at once." },
        { nm: "Inferno", tag: "groundfield", row: 3, pre: "Meteor", icon: "@fire/nova", fieldKind: "inferno", rad: 3, radG: 0.1, lo: 6, loG: 2, hi: 11, hiG: 3, dur: 6, durG: 0.4, tick: 0.4, mana: 18, fdesc: "A roaring disc of flame that rains fire" },
      ],
      [ /* Rime — freeze/shatter */
        { nm: "Frost Shard", tag: "projectile", row: 0, icon: "@cold/shard", el: "cold", proj: "frostshard", lo: 2, loG: 2, hi: 5, hiG: 2, mana: 2, fl: "Cold is patient." },
        { nm: "Frost Nova", tag: "freezenova", row: 1, pre: "Frost Shard", icon: "@cold/snowflake", lo: 3, loG: 2, hi: 7, hiG: 2, rad: 3, freeze: 1.5, freezeG: 0.1, mana: 8, fl: "Stillness, enforced." },
        { nm: "Brittle Bones", tag: "passive", row: 1, pre: "Frost Shard", icon: "@cold/crack", stats: { coldVsFrozenPct: 15, shatterRank: 1 }, fl: "Frozen things keep so poorly." },
        { nm: "Ice Lance", tag: "pierce", row: 2, pre: "Frost Nova", icon: "@cold/lance", el: "cold", lo: 9, loG: 5, hi: 16, hiG: 6, mana: 7, fl: "One spear, one straight answer." },
        { nm: "Frostbite", tag: "chain", row: 2, pre: "Brittle Bones", icon: "@cold/chainlink", el: "cold", proj: "frostshard", lo: 5, loG: 3, hi: 11, hiG: 4, jumps: 2, mana: 6, fl: "Cold leaps between the warm." },
        { nm: "Rimeguard", tag: "buff", row: 3, pre: "Ice Lance", icon: "@cold/rings", id: "rimeguard", label: "Rimeguard", emoji: "❄", stats: { armorPct: 10, resCold: 2 }, retal: 3, retalG: 1, dur: 30, mana: 6, fl: "A coat of weaponized winter." },
        { nm: "Glacier", tag: "groundfield", row: 3, pre: "Frostbite", icon: "@cold/orb", fieldKind: "glacier", rad: 3.2, radG: 0.1, lo: 5, loG: 2, hi: 9, hiG: 2, slow: 60, dur: 6, durG: 0.3, tick: 0.5, mana: 18, fdesc: "A slow-prison of ice that freezes lingerers" },
      ],
      [ /* Tempest — Static */
        { id: "spark", nm: "Spark", tag: "fan", row: 0, icon: "@light/spark", el: "light", proj: "spark", lo: 1, loG: 4, hi: 7, hiG: 4, count: 3, countEvery: 2, spread: 0.55, wander: 11, spd: 8, projTtl: 1.0, buildStatic: true, mana: 2, fl: "A fistful of bolts, snaking every which way." },
        { id: "stormshell", nm: "Stormshell", tag: "buff", row: 1, pre: "Spark", icon: "@light/rings", id: "stormshell", label: "Stormshell", emoji: "⚡", stats: { fcr: 10, lightDmg: 4, frw: 5 }, dur: 30, mana: 5, fl: "Thunder, worn close." },
        { nm: "Chain Lightning", tag: "lightning", row: 1, pre: "Spark", icon: "@light/bolt", lo: 4, loG: 3, hi: 10, hiG: 4, jumps: 2, mana: 5, fl: "It never strikes the same fool once." },
        { nm: "Ball Lightning", tag: "balllightning", row: 2, pre: "Stormshell", icon: "@light/orb", lo: 5, loG: 3, hi: 11, hiG: 4, dur: 4, mana: 10, fl: "It drifts. It judges. It discharges." },
        { nm: "Arc Teleport", tag: "arcblink", row: 2, pre: "Chain Lightning", icon: "@light/streak", range: 7, rad: 2.4, lo: 6, loG: 2, hi: 12, hiG: 3, mana: 8, fl: "An exit that is also an entrance." },
        { nm: "Static Field", tag: "groundfield", row: 3, pre: "Ball Lightning", icon: "@light/coil", fieldKind: "static", rad: 3.2, radG: 0.1, lo: 4, loG: 2, hi: 9, hiG: 3, dur: 8, durG: 0.4, tick: 0.4, mana: 14, fdesc: "A humming field that auto-zaps (scaling with Static)" },
        { nm: "Overload", tag: "overloadnuke", row: 3, pre: "Arc Teleport", icon: "@light/star", lo: 14, loG: 5, hi: 24, hiG: 7, rad: 4, perStatic: 3, mana: 16, fl: "Spend it all. Spend it now." },
      ],
    ],
    gravebinder: [
      [ /* Bonecraft */
        { id: "raise_dead", nm: "Raise Dead", tag: "summon", row: 0, icon: "@bone/skull", minion: "skel_warrior", corpse: true, label: "skeletal warriors", cap: 2, capEvery: 3, mhp: 144, mhpG: 28, mlo: 8, mhi: 16, mloG: 4, mhiG: 8, mname: "Skeletal Warrior", mana: 6, fl: "Up, and to work." },
        { id: "raise_plaguemage", nm: "Raise Plague Mage", tag: "summon", row: 1, pre: "Raise Dead", icon: "@poison/droplet", minion: "skel_mage", corpse: true, ranged: true, proj: "venom", label: "plague mages", cap: 1, capEvery: 4, mhp: 56, mhpG: 20, mlo: 4, mhi: 10, mloG: 2, mhiG: 4, mpdot: 4, mname: "Skeletal Plague Mage", mana: 8, fl: "A backline of bile." },
        { id: "aether_reliquary", nm: "Aether Reliquary", tag: "passive", row: 1, pre: "Raise Dead", icon: "@arcane/orb", stats: { mana: 12, manaRegen: 20 }, fl: "A blue flame burns beneath the ashes." },
        { id: "gravebinder_0_2", nm: "Bone Golem", tag: "summon_golem", row: 1, pre: "Raise Dead", icon: "@bone/colossus", gather: 5, maxCorpses: 3, growHp: 40, maxTier: 3, taunt: 4, lo: 10, loG: 4, hi: 18, hiG: 6, mana: 14, fl: "Many were buried. One stands." },
        { id: "gravebinder_0_3", nm: "Marrow Pact", tag: "passive", row: 2, pre: "Bone Golem", icon: "@bone/heart", stats: { minionHpPct: 10, minionDmgPct: 6 }, fl: "You lend them strength. They lend you steel." },
        { id: "gravebinder_0_4", nm: "Bone Armor", tag: "ward", row: 2, pre: "Bone Golem", icon: "@bone/rings", shield: 40, shieldG: 18, dur: 12, retal: 4, retalG: 2, mana: 10, fl: "Wear the dead like a coat." },
        { id: "raise_reaper", nm: "Raise Reaper", tag: "summon", row: 3, pre: "Marrow Pact", icon: "@bone/scythe", minion: "reaper", corpse: true, sweepRadius: 2.1, label: "reapers", cap: 1, capEvery: 10, mhp: 190, mhpG: 34, mlo: 14, mhi: 24, mloG: 5, mhiG: 7, matk: 0.85, mspeed: 3.5, mname: "Grave Reaper", mana: 14, fl: "The last hand to gather the harvest." },
        { id: "dread_muster", nm: "Dread Muster", tag: "minionbuff", row: 3, pre: "Bone Golem", icon: "@bone/banner", heal: 9, healG: 1, dmgBuff: 25, dmgBuffG: 5, dur: 10, mana: 18, fl: "Stand. Rage. Obey." },
        { id: "gravebinder_0_7", nm: "Sacrificial Pyre", tag: "sacrifice", row: 3, pre: "Dread Muster", icon: "@bone/burst", mode: "all", lo: 14, loG: 6, hi: 24, hiG: 8, rad: 2.6, mana: 22, fl: "The army, spent as one wave." },
      ],
      [ /* Hex */
        { id: "mark_of_frailty", nm: "Mark of Frailty", tag: "curse", row: 0, icon: "@shadow/eye", curse: "frailty", pct: 20, pctG: 5, rad: 2.6, dur: 8, mana: 4, fl: "Every armor has a seam." },
        { id: "soul_rend", nm: "Soul Rend", tag: "damaging_curse", row: 0, icon: "@shadow/heart", curse: "rend", lo: 2, loG: 1, hi: 4, hiG: 2, echo: 0.5, rad: 2, dur: 4, mana: 3, fl: "The wound outlives the blade." },
        { id: "withering_hex", nm: "Withering Hex", tag: "curse", row: 1, pre: "Mark of Frailty", icon: "@shadow/crescent", curse: "wither", pct: 15, pctG: 3, slow: 25, slowG: 2, rad: 2.6, dur: 8, mana: 5, fl: "Rot takes the strong first." },
        { id: "gravebinder_1_2", nm: "Doom", tag: "doom", row: 1, pre: "Mark of Frailty", icon: "@shadow/hourglass", timer: 4, timerG: 0.2, lo: 22, loG: 8, hi: 36, hiG: 12, rad: 3, mana: 9, fl: "A countdown, scrawled on a soul." },
        { id: "gravebinder_1_3", nm: "Hex of Beckoning", tag: "taunt_curse", row: 2, pre: "Doom", icon: "@shadow/vortex", rad: 3, dur: 4, durG: 0.3, mana: 7, fl: "Come. All of you. Here." },
        { id: "gravebinder_1_4", nm: "Grave Whispers", tag: "passive", row: 2, pre: "Doom", icon: "@shadow/spiral", stats: { spellPct: 5, curseDurPct: 8, curseRadiusPct: 5, curseSpread: 1 }, fl: "The dead gossip. Their hexes travel." },
        { id: "death_knell", nm: "Death Knell", tag: "damaging_curse", row: 2, pre: "Soul Rend", icon: "@shadow/bell", curse: "knell", lo: 7, loG: 4, hi: 12, hiG: 6, echo: 0.6, rad: 2.4, dur: 6, mana: 8, fl: "Each toll calls the next." },
        { id: "gravebinder_1_5", nm: "Soul Siphon", tag: "siphon_beam", row: 3, pre: "Withering Hex", icon: "@blood/beam", tickDmg: 4, tickG: 2, drain: 0.35, maxChannel: 4, mana: 10, fl: "A straw, and a long, slow drink." },
        { id: "gravebinder_1_6", nm: "Soul Harvest", tag: "passive", row: 3, pre: "Soul Siphon", icon: "@blood/heart", stats: { soulCharge: 4 }, fl: "Every ending feeds the next spell." },
        { id: "gravebinder_1_7", nm: "Reaping", tag: "reap", row: 3, pre: "Hex of Beckoning", icon: "@shadow/scythe", lo: 10, loG: 5, hi: 18, hiG: 7, arc: 2.6, rad: 3.4, bonus: 60, reapHeal: 3, mana: 20, fl: "Cash in the whole ledger of hexes." },
      ],
      [ /* Rot */
        { id: "venom_spit", nm: "Venom Spit", tag: "projectile", row: 0, icon: "@poison/spore", el: "poison", proj: "venom", lo: 1, loG: 1, hi: 3, hiG: 1, pdot: 4, pdotG: 2, mana: 2, fl: "Unhygienic. Effective." },
        { nm: "Contagion", tag: "plague_seed", row: 1, pre: "Venom Spit", icon: "@poison/skull", tick: 4, tickG: 2, dur: 6, spread: 3.5, burst: 2.5, mana: 6, fl: "It spreads the way bad news does." },
        { nm: "Miasma", tag: "groundfield", row: 1, pre: "Venom Spit", icon: "@poison/cloud", fieldKind: "miasma", rad: 2.4, radG: 0.08, lo: 6, loG: 3, hi: 6, hiG: 3, slow: 20, dur: 5, durG: 0.3, tick: 0.5, mana: 7, fdesc: "A poison fog that ticks + slows" },
        { nm: "Carrion Bloom", tag: "passive", row: 2, pre: "Contagion", icon: "@poison/leaf", stats: { poisonDotPct: 6, plagueSpreadPct: 8 }, fl: "From every death, more death." },
        { nm: "Devour Corpse", tag: "devour", row: 2, pre: "Contagion", icon: "@poison/heart", healPct: 14, healG: 2, mana: 5, fl: "Waste nothing. Especially not the dying." },
        // Keep Bone Spear's original ID for existing ranks, perks, bindings and Bone Through Ruin.
        { id: "gravebinder_0_5", nm: "Bone Spear", tag: "pierce", row: 2, pre: "Miasma", icon: "@bone/spear", el: "shadow", lo: 7, loG: 4, hi: 14, hiG: 6, mana: 7, fl: "Sharpened from someone who won't miss it." },
        { id: "corpse_burst", nm: "Corpse Burst", tag: "corpse", row: 3, pre: "Miasma", icon: "@poison/burst", el: "poison", lo: 12, loG: 6, hi: 20, hiG: 8, rad: 2.3, mana: 8, fl: "A soldier's last duty, conscripted." },
        { id: "gravebinder_2_6", nm: "Corpse Spear", tag: "corpse_launch", row: 3, pre: "Corpse Burst", icon: "@bone/lance", lo: 10, loG: 5, hi: 18, hiG: 7, kb: 2, spray: 1.6, mana: 7, fl: "Relocate the dead, violently." },
        { id: "gravebinder_2_7", nm: "Outbreak", tag: "outbreak", row: 3, pre: "Corpse Spear", icon: "@poison/wave", maxR: 9, dur: 1.2, tick: 5, tickG: 2, corpseDmg: 16, corpseG: 6, mana: 24, fl: "The whole tree, in one growing ring." },
      ],
    ],
    veilranger: [
      [ /* Precision — Quarry */
        { nm: "Aimed Shot", tag: "melee", row: 0, icon: "@phys/arrow", base: 1.3, grow: 0.14, ar: 25, quarryOnHit: true, mana: 2, fl: "Breathe out. Loose between heartbeats." },
        { nm: "Split Volley", tag: "wfan", row: 1, pre: "Aimed Shot", icon: "@phys/fan", base: 0.65, grow: 0.07, count: 3, spread: 0.5, quarryOnHit: true, mana: 4, fl: "Why pick one?" },
        { nm: "Drawn Shot", tag: "charge_shot", row: 1, pre: "Aimed Shot", icon: "@phys/bow", min: 0.6, max: 3.2, maxDraw: 1.1, quarryBonus: 20, mana: 5, fl: "Patience, then violence." },
        { nm: "Eagle Eye", tag: "passive", row: 2, pre: "Split Volley", icon: "@light/eye", stats: { critChance: 2, critDmg: 12, projRange: 6 }, fl: "She counts feathers at half a league." },
        { nm: "Ricochet Shard", tag: "ricochet", row: 2, pre: "Drawn Shot", icon: "@steel/zigzag", base: 1.1, grow: 0.12, bounces: 3, mana: 6, fl: "Around the corner, into the throat." },
        { nm: "Master of the Hunt", tag: "passive", row: 3, pre: "Eagle Eye", icon: "@blood/fang", stats: { bleedDps: 3 }, note: "All damaging attacks apply physical bleed for 3s. Repeated hits refresh the strongest bleed; bleed does not stack.", fl: "Every wound leaves a trail." },
        { nm: "Arrowfall", tag: "rain", row: 3, pre: "Ricochet Shard", icon: "@phys/rune", base: 0.28, grow: 0.012, rad: 3, radG: 0.06, dur: 4, durG: 0.2, mana: 12, fl: "Sky, briefly made of arrows." },
      ],
      [ /* Snares */
        { nm: "Barbed Trap", tag: "trap", row: 0, icon: "@steel/fang", trapKind: "barbed", lo: 6, loG: 3, hi: 10, hiG: 4, rad: 1.6, slow: 30, slowDur: 2.5, mana: 4, fl: "The fen keeps what steps wrong." },
        { nm: "Tinker's Eye", tag: "passive", row: 1, pre: "Barbed Trap", icon: "@steel/rune", stats: { trapPct: 12 }, fl: "Springs, teeth, and spite." },
        { nm: "Frostbite Trap", tag: "trap", row: 1, pre: "Barbed Trap", icon: "@cold/snowflake", trapKind: "frost", el: "cold", lo: 5, loG: 3, hi: 9, hiG: 4, rad: 2.2, slow: 55, slowDur: 3, mana: 5, fl: "Bottled winter, badly corked." },
        { nm: "Dragnet", tag: "dragnet", row: 2, pre: "Frostbite Trap", icon: "@steel/net", mana: 6, fl: "Bring the hunt to the teeth." },
        { nm: "Caltrop Field", tag: "groundfield", row: 2, pre: "Tinker's Eye", icon: "@steel/burst", fieldKind: "caltrop", rad: 2.4, radG: 0.06, lo: 5, loG: 2, hi: 8, hiG: 3, slow: 40, dur: 6, durG: 0.3, tick: 0.4, mana: 7, fdesc: "A carpet of caltrops: bleed + slow while inside" },
        { nm: "Powder Trap", tag: "trap", row: 3, pre: "Dragnet", icon: "@fire/comet", trapKind: "powder", el: "fire", lo: 14, loG: 6, hi: 24, hiG: 8, rad: 2.6, mana: 7, fl: "Step. Boom. No repeat business." },
        { nm: "Exploit Weakness", tag: "passive", row: 3, pre: "Caltrop Field", icon: "@blood/eye", stats: { snareConditionPct: 3 }, note: "Each distinct slow, root, and physical bleed adds its own bonus to traps, caltrops, and Dragnet. Conditions are checked before each hit; damage-over-time ticks are excluded.", fl: "First the footing. Then the flesh." },
      ],
      [ /* Veil */
        { nm: "Shadowstep", tag: "blink", row: 0, icon: "@shadow/crescent", range: 5, mana: 4, fl: "She was here. Briefly." },
        { nm: "Umbral Knife", tag: "umbral_knife", row: 1, pre: "Shadowstep", icon: "@shadow/lance", fl: "Find the opening. Leave it open." },
        { nm: "Quickening", tag: "passive", row: 1, pre: "Shadowstep", icon: "@light/wing", stats: { frw: 2, ias: 3, dodge: 1 }, fl: "Slow rangers are a contradiction." },
        { nm: "Dusk Cleave", tag: "dusk_cleave", row: 2, pre: "Quickening", icon: "@shadow/cleave", fl: "Night falls in one stroke." },
        { nm: "Killing Mark", tag: "deathmark", row: 2, pre: "Umbral Knife", icon: "@shadow/eye", dur: 5, durG: 0.3, amp: 20, ampG: 2, detDmg: 12, detG: 6, mana: 7, fl: "She decides who is already dead." },
        { nm: "Shadow Flurry", tag: "shadow_flurry", row: 3, pre: "Dusk Cleave", icon: "@shadow/fan", fl: "A blade for each shadow." },
        { nm: "Deathblow", tag: "deathblow", row: 3, pre: "Killing Mark", icon: "@shadow/fang", fl: "The last opening is all she needs." },
      ],
    ],
    wildkeeper: [
      [ /* Wildkin — pack */
        { id: "call_wolf", nm: "Call of the Wolf", tag: "summon", row: 0, icon: "@nature/fang", minion: "wolf", label: "wolves", cap: 1, capEvery: 4, mhp: 78, mhpG: 24, mlo: 3, mhi: 6, mspeed: 3.8, matk: 1.3, sprite: "wolf", mname: "Grey Companion", mana: 7, fl: "An understanding, not a leash." },
        { id: "thornback_boar", nm: "Thornback Boar", tag: "summon", row: 1, pre: "Call of the Wolf", icon: "@earth/spike", minion: "boar", label: "boars", cap: 1, mhp: 180, mhpG: 48, mlo: 4, mhi: 8, mspeed: 2.6, matk: 0.9, sprite: "boar", taunt: 5, mname: "Thornback Boar", mana: 10, fl: "Stubborn as a landslide." },
        { nm: "Spirit Hawk", tag: "summon", row: 1, pre: "Call of the Wolf", icon: "@nature/wing", minion: "hawk", label: "hawks", cap: 1, mhp: 54, mhpG: 15, mlo: 4, mhi: 8, mspeed: 4.2, matk: 0.7, sprite: "hawk", mname: "Spirit Hawk", untargetable: true, groundImmune: true, mana: 9, fl: "Wings circle the keeper; talons rake anything in their path." },
        { nm: "Guardian Bear", tag: "summon", row: 2, pre: "Thornback Boar", icon: "@earth/paw", minion: "bear", label: "bears", cap: 1, mhp: 330, mhpG: 72, mlo: 8, mhi: 14, mspeed: 2.4, matk: 0.8, sprite: "bear", taunt: 5, slamStun: 0.6, mname: "Guardian Bear", mana: 14, fl: "A wall that loves you." },
        { id: "kinship", nm: "Kindred Bond", tag: "passive", row: 2, pre: "Spirit Hawk", icon: "@nature/heart", stats: { pShare: 8, pManaPerBeast: 0.4 }, fl: "The pack carries what you cannot." },
        { id: "feral_howl", nm: "Feral Howl", tag: "minionbuff", row: 3, pre: "Guardian Bear", icon: "@nature/crescent", heal: 100, dmgBuff: 20, dmgBuffG: 5, dur: 10, cd: 11, mana: 9, fl: "Every hackle within a league stands up." },
        { nm: "Call of the Ent", tag: "summon", row: 3, pre: "Kindred Bond", icon: "@nature/heart", minion: "ent", label: "ents", cap: 1, capEvery: 10, mhp: 450, mhpG: 90, mlo: 10, mhi: 18, mspeed: 2.0, matk: 0.7, sprite: "ent", mname: "Ent Guardian", taunt: 5, auraRadius: 6, mana: 16, fl: "The oldest roots rise to shelter the living." },
      ],
      [ /* Stormcall — totems/weather */
        { nm: "Storm Totem", tag: "totem", row: 0, icon: "@light/totem", totemKind: "storm", cap: 2, capEvery: 6, ttl: 14, rad: 4.5, zapCd: 1.1, lo: 4, loG: 2, hi: 9, hiG: 3, mana: 8, fl: "Storm comes from the ground here." },
        { id: "totem_mastery", nm: "Totem Mastery", tag: "passive", row: 1, pre: "Storm Totem", icon: "@earth/rune", stats: { totemRate: 10 }, note: "+1 maximum totem for every 10 ranks invested.", fl: "Teach the stone your tempo." },
        { id: "ground_fissure", nm: "Fissure", tag: "shockwave", row: 1, pre: "Storm Totem", icon: "@earth/crack", el: "earth", lo: 6, loG: 3, hi: 11, hiG: 4, range: 7, rangeG: 0.2, width: 1.4, stun: 0.4, mana: 10, fl: "The earth opens a sentence." },
        { nm: "Cyclone", tag: "roamaoe", row: 2, pre: "Fissure", icon: "@light/vortex", ttl: 6, ttlG: 0.2, rad: 2.4, tick: 0.4, drift: 2.5, lo: 5, loG: 2, hi: 9, hiG: 3, pull: 1.5, mana: 16, fl: "It hunts the crowd for you." },
        { nm: "Sky-Sap", tag: "passive", row: 2, pre: "Totem Mastery", icon: "@arcane/droplet", stats: { manaRegen: 10 }, fl: "The sky pays its debts in sips." },
        { nm: "Earthquake", tag: "groundfield", row: 3, pre: "Cyclone", icon: "@earth/burst", fieldKind: "quake", rad: 3.2, radG: 0.05, lo: 4, loG: 2, hi: 8, hiG: 3, slow: 25, dur: 5, tick: 0.4, mana: 18, fdesc: "Broken ground that erupts at random + slows" },
        { nm: "Tempest Totem", tag: "totem", row: 3, pre: "Sky-Sap", icon: "@light/rings", totemKind: "tempest", cap: 1, ttl: 12, rad: 5, lo: 8, loG: 3, hi: 15, hiG: 4, pulseCd: 1.4, wispCd: 3, mana: 22, fl: "It rules a whole field in slow waves." },
      ],
      [ /* Wildshape — forms */
        { id: "fangform", nm: "Wolf Form", tag: "form", row: 0, icon: "@blood/fang", form: "fang", dur: 20, durG: 3, stats: { dmgPct: 20, frw: 15, lifeSteal: 2 }, fl: "Borrow the teeth. Return them later." },
        { id: "stoneform", nm: "Bear Form", tag: "form", row: 1, pre: "Wolf Form", icon: "@earth/claw", form: "brute", dur: 18, durG: 2, stats: { hpPct: 25, armorPct: 50, ccReduce: 40 }, fl: "A brawler's patience, with claws." },
        { nm: "Stone Form", tag: "form", row: 1, pre: "Wolf Form", icon: "@earth/shield", form: "stone", dur: 15, durG: 2, stats: { armorPct: 120, resAll: 6, immovable: 1 }, fl: "Mountains are very patient animals." },
        { id: "primal_surge", nm: "Primal Surge", tag: "passive", row: 2, pre: "Bear Form", icon: "@fire/burst", stats: { primalProc: 1 }, fl: "Some blows carry the whole wild — and a gout of flame — with them." },
        { id: "rabies", nm: "Rabies", tag: "rabies", row: 2, pre: "Stone Form", icon: "@poison/fang", base: 1.1, grow: 0.12, pdps: 6, pdpsG: 2, dur: 8, cloudRad: 2.4, mana: 7, fl: "One bite, and it spreads itself." },
        { id: "fire_claw", nm: "Fire Claw", tag: "fireclaw", row: 3, pre: "Primal Surge", icon: "@fire/claw", lo: 8, loG: 4, hi: 14, hiG: 6, dmgPct: 12, dmgPctG: 6, dur: 8, durG: 1, range: 5, mana: 12, fl: "Only a beast can wield the fire this freely." },
        { nm: "Wrath of the Wild", tag: "form", row: 3, pre: "Rabies", icon: "@earth/star", form: "apex", dur: 12, durG: 2, stats: { dmgPct: 40, hpPct: 20, frw: 10, ccReduce: 60 }, mana: 22, fl: "The thing the forest whispers about." },
      ],
    ],
  };

  /* ---- assemble: auto-lay columns by row, resolve prereqs by name ---- */
  const COLS = { 1: [1], 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 1] };
  const REQ = [1, 6, 14, 24];
  for (const cls in K) {
    const nameToId = {};
    K[cls].forEach((specs, tree) => {
      specs.forEach((s, i) => { s._id = s.id || `${cls}_${tree}_${i}`; nameToId[s.nm] = s._id; });
    });
    K[cls].forEach((specs, tree) => {
      /* bucket by row to assign columns */
      const byRow = {};
      specs.forEach(s => { const lane = (s.armsPath || "") + s.row; (byRow[lane] ||= []).push(s); });
      for (const row in byRow) { const arr = byRow[row], cols = COLS[arr.length] || [0, 1, 2]; arr.forEach((s, j) => { s._col = cols[j % cols.length]; }); }
      specs.forEach(s => {
        const made = A[s.tag](s);
        const sk = Object.assign({
          id: s._id, name: s.nm, cls, tree, pos: [s._col, s.row],
          reqLvl: s.reqLvl || REQ[s.row] || 1, prereq: s.pre ? nameToId[s.pre] : undefined,
          maxRank: 10, icon: s.icon, flavor: s.fl || "", synergy: s.synergy,
        }, made);
        if (s.armsPath) sk.armsPath = s.armsPath;
        if (sk.type === "summon_golem") sk.upkeep = rank => Math.max(1,rank);
        // Rank one remains the balance anchor; perks modify this shared curve.
        if (sk.mana) {
          sk.baseMana = sk.mana(1);
          sk.mana = rank => sk.baseMana * Math.max(1, rank);
        }
        if (cls === "veilranger" && ["melee", "wfan", "charge_shot", "ricochet", "wpierce", "rain", "weapon_coat"].includes(sk.type))
          sk.requiredWeapons = ["bow", "crossbow"];
        DATA.SKILLS[s._id] = sk;
      });
    });
  }
  /* element presets for elemental projectile/fan damage seeds (overridden by explicit lo/hi) */
})();

/* =====================  ITEM BASES  =====================
   w,h grid size. twoHand weapons block the off hand.  */
DATA.BASES = {
  /* weapons: dmg [min,max], speed = attacks/sec multiplier base */
  shortsword:  { id:"shortsword", name:"Shortsword",  slot:"main", cat:"sword",  w:1,h:3, dmg:[2,7],  speed:1.15, ilvl:1, icon:"sword" },
  broadsword:  { id:"broadsword", name:"Broadsword",  slot:"main", cat:"sword",  w:2,h:3, dmg:[5,12], speed:1.0,  ilvl:4, icon:"sword" },
  handaxe:     { id:"handaxe",    name:"Hand Axe",    slot:"main", cat:"axe",    w:1,h:3, dmg:[3,9],  speed:1.0,  ilvl:1, icon:"axe" },
  waraxe:      { id:"waraxe",     name:"War Axe",     slot:"main", cat:"axe",    w:2,h:3, dmg:[7,15], speed:0.85, ilvl:5, icon:"axe" },
  cudgel:      { id:"cudgel",     name:"Cudgel",      slot:"main", cat:"mace",   w:1,h:3, dmg:[3,8],  speed:1.05, ilvl:1, icon:"mace" },
  flangedmace: { id:"flangedmace",name:"Flanged Mace",slot:"main", cat:"mace",   w:1,h:3, dmg:[6,13], speed:0.95, ilvl:5, icon:"mace" },
  dirk:        { id:"dirk",       name:"Dirk",        slot:"main", cat:"dagger", w:1,h:2, dmg:[1,5],  speed:1.35, ilvl:1, icon:"dagger" },
  boarspear:   { id:"boarspear",  name:"Boar Spear",  slot:"main", cat:"spear",  w:1,h:4, dmg:[4,13], speed:0.9,  ilvl:3, icon:"spear", twoHand:true, reach:0.5 },
  huntbow:     { id:"huntbow",    name:"Hunting Bow", slot:"main", cat:"bow",    w:2,h:3, dmg:[2,8],  speed:1.1,  ilvl:2, icon:"bow", twoHand:true, ranged:true },
  gnarlwand:   { id:"gnarlwand",  name:"Gnarled Wand",slot:"main", cat:"wand",   w:1,h:2, dmg:[1,4],  speed:1.2,  ilvl:1, icon:"wand" },
  ashstaff:    { id:"ashstaff",   name:"Ash Staff",   slot:"main", cat:"staff",  w:1,h:4, dmg:[3,10], speed:0.95, ilvl:2, icon:"staff", twoHand:true },
  /* shields: block %, armor */
  buckler:     { id:"buckler",    name:"Wooden Buckler", slot:"off", cat:"shield", w:2,h:2, armor:4,  block:12, ilvl:1, icon:"shield" },
  kiteshield:  { id:"kiteshield", name:"Kite Shield",    slot:"off", cat:"shield", w:2,h:3, armor:10, block:20, ilvl:4, icon:"shield" },
  /* armor */
  cap:         { id:"cap",        name:"Leather Cap",   slot:"head",  cat:"helm",  w:2,h:2, armor:3,  ilvl:1, icon:"helm" },
  warhelm:     { id:"warhelm",    name:"War Helm",      slot:"head",  cat:"helm",  w:2,h:2, armor:8,  ilvl:5, icon:"helm" },
  quiltvest:   { id:"quiltvest",  name:"Quilted Vest",  slot:"chest", cat:"chest", w:2,h:3, armor:6,  ilvl:1, icon:"chest" },
  hauberk:     { id:"hauberk",    name:"Mail Hauberk",  slot:"chest", cat:"chest", w:2,h:3, armor:14, ilvl:5, icon:"chest" },
  ljgloves:    { id:"ljgloves",   name:"Leather Gloves",slot:"gloves",cat:"gloves",w:2,h:2, armor:2,  ilvl:1, icon:"gloves" },
  warboots:    { id:"warboots",   name:"Hard Boots",    slot:"boots", cat:"boots", w:2,h:2, armor:3,  ilvl:1, icon:"boots" },
  sash:        { id:"sash",       name:"Worn Sash",     slot:"belt",  cat:"belt",  w:2,h:1, armor:1,  ilvl:1, icon:"belt" },
  /* jewelry */
  ring:        { id:"ring",       name:"Ring",   slot:"ring",   cat:"ring",   w:1,h:1, ilvl:1, icon:"ring",   noCommon:true },
  amulet:      { id:"amulet",     name:"Amulet", slot:"amulet", cat:"amulet", w:1,h:1, ilvl:2, icon:"amulet", noCommon:true },
};

/* socket capacity by slot/size (jewelry, gloves, boots, belts: none).
   Large two-handers and body armor allow 4 (so Jeweler's can grant its full 4). */
for (const b of Object.values(DATA.BASES)) {
  if (b.slot === "main") b.maxSockets = (b.twoHand && b.w * b.h >= 8) ? 4 : (b.w * b.h >= 6 ? 3 : (b.h >= 3 ? 2 : 1));
  else if (b.slot === "chest") b.maxSockets = 4;
  else if (b.slot === "off") b.maxSockets = 3;
  else if (b.slot === "head") b.maxSockets = 3;
}

/* consumables & currency-adjacent */
DATA.CONSUMABLES = {
  hp1: { id:"hp1", name:"Minor Healing Draught", w:1,h:1, icon:"potR", belt:true, healPct:0.40, value:25, ilvl:1 },
  hp2: { id:"hp2", name:"Healing Draught",       w:1,h:1, icon:"potR", belt:true, healPct:0.60, value:70, ilvl:5 },
  mp1: { id:"mp1", name:"Minor Aether Draught",  w:1,h:1, icon:"potB", belt:true, manaPct:0.80, value:25, ilvl:1 },
  mp2: { id:"mp2", name:"Aether Draught",        w:1,h:1, icon:"potB", belt:true, manaPct:1.00, value:70, ilvl:5 },
  rejuv:{ id:"rejuv", name:"Cinder Tonic",       w:1,h:1, icon:"potP", belt:true, rejuv:0.35, value:160, ilvl:3,
          flavor:"Restores body and spirit at once." },
  tp:  { id:"tp",  name:"Scroll of Passage",     w:1,h:1, icon:"scroll", value:40, ilvl:1,
         flavor:"Tears a brief doorway home to Cinderwatch." },
  idscroll: { id:"idscroll", name:"Scroll of Insight", w:1,h:1, icon:"scrollB", value:30, ilvl:1,
         flavor:"Reveals the nature of unidentified relics." },
  respec: { id:"respec", name:"Ashen Tonic", w:1,h:1, icon:"potG", value:0, ilvl:1, respec:true,
         flavor:"Unlearns all talents, returning the points. One swallow, one second chance." },
};

/* =====================  AFFIXES  =====================
   kind: p = prefix, s = suffix. stat keys are summed by computeStats.
   tiers: [maxIlvlOfTier..] each tier {ilvl, min, max, name} */
DATA.AFFIXES = [
  ...[
    ["minionDmgPct", ["Beastmaster's", "Packleader's", "Commander's", "Warcaller's", "Overlord's", "Legionmaster's"]],
    ["minionHpPct", ["Nurturing", "Sheltering", "Fortifying", "Bolstering", "Undying", "Immortal"]]
  ].map(([stat, names]) => ({
    stat, kind: "p", group: stat, weight: 1, fixedTiers: true,
    slots: ["main", "head", "gloves"],
    tiers: [[2,5,10],[15,11,20],[30,21,35],[50,36,50],[70,51,65],[90,66,80]].map(([ilvl,min,max], i) =>
      ({ ilvl, min, max, name: names[i] }))
  })),
  ...Object.entries(DATA.DAMAGE_ELEMENTS).map(([elem, name]) => ({
    stat: elem + "DmgPct", kind: "p", group: elem + "DmgPct", weight: 1, fixedTiers: true,
    slots: ["main", "off", "head", "gloves", "ring", "amulet"],
    tiers: [[2,5,10],[15,11,20],[30,21,35],[50,36,50],[70,51,65],[90,66,80]].map(([ilvl,min,max], i) =>
      ({ ilvl, min, max, name: ["Kindled", "Attuned", "Potent", "Exalted", "Sovereign", "Transcendent"][i] + " " + name }))
  })),
  /* ---------- PREFIXES (weapon offense) ---------- */
  { stat:"dmgPct", kind:"p", slots:["main"], group:"dmgPct", tiers:[
      {ilvl:1,min:10,max:20,name:"Jagged"}, {ilvl:5,min:21,max:30,name:"Deadly"}, {ilvl:8,min:31,max:40,name:"Vicious"},
      {ilvl:14,min:41,max:50,name:"Brutal"}, {ilvl:20,min:51,max:65,name:"Massive"}, {ilvl:26,min:66,max:80,name:"Savage"},
      {ilvl:32,min:81,max:100,name:"Merciless"}, {ilvl:41,min:101,max:150,name:"Ferocious"}, {ilvl:51,min:151,max:200,name:"Cruel"} ] },
  { stat:"dmgFlat", kind:"p", slots:["main"], group:"dmgFlat", tiers:[
      {ilvl:1,min:1,max:3,name:"Honed"}, {ilvl:6,min:3,max:6,name:"Tempered"}, {ilvl:20,min:6,max:11,name:"Masterwork"} ] },
  { stat:"maxDmg", kind:"p", slots:["main"], group:"maxDmg", tiers:[
      {ilvl:7,min:3,max:4,name:"Gored"}, {ilvl:14,min:5,max:7,name:"Carnage"}, {ilvl:25,min:8,max:12,name:"Slaughtering"},
      {ilvl:35,min:13,max:20,name:"Butchering"}, {ilvl:45,min:21,max:32,name:"Eviscerating"} ] },
  { stat:"minDmg", kind:"p", slots:["main"], group:"minDmg", tiers:[
      {ilvl:1,min:1,max:2,name:"Worthy"}, {ilvl:12,min:3,max:4,name:"Measured"}, {ilvl:24,min:5,max:8,name:"Excellent"}, {ilvl:48,min:9,max:14,name:"Peerless"} ] },
  { stat:"ar", kind:"p", slots:["main","ring","amulet","gloves"], group:"ar", tiers:[
      {ilvl:1,min:10,max:20,name:"Bronze"}, {ilvl:4,min:21,max:40,name:"Iron"}, {ilvl:8,min:41,max:60,name:"Steel"},
      {ilvl:12,min:61,max:80,name:"Silver"}, {ilvl:17,min:81,max:100,name:"Gold"}, {ilvl:22,min:101,max:120,name:"Platinum"},
      {ilvl:27,min:121,max:160,name:"Meteoric"}, {ilvl:32,min:161,max:240,name:"Strange"}, {ilvl:37,min:241,max:320,name:"Weird"} ] },
  { kind:"p", slots:["main"], group:"arED", tiers:[
      {ilvl:5,name:"Sharp",     mods:[{stat:"ar",min:10,max:20},{stat:"dmgPct",min:10,max:20}]},
      {ilvl:12,name:"Fine",     mods:[{stat:"ar",min:21,max:40},{stat:"dmgPct",min:21,max:30}]},
      {ilvl:19,name:"Warrior's",mods:[{stat:"ar",min:41,max:60},{stat:"dmgPct",min:31,max:40}]},
      {ilvl:27,name:"Soldier's",mods:[{stat:"ar",min:61,max:80},{stat:"dmgPct",min:41,max:50}]},
      {ilvl:38,name:"Knight's", mods:[{stat:"ar",min:81,max:100},{stat:"dmgPct",min:51,max:65}]},
      {ilvl:47,name:"Lord's",   mods:[{stat:"ar",min:101,max:120},{stat:"dmgPct",min:66,max:80}]},
      {ilvl:56,name:"King's",   mods:[{stat:"ar",min:121,max:150},{stat:"dmgPct",min:81,max:100}]} ] },
  { kind:"p", slots:["main"], group:"vsUndead", tiers:[
      {ilvl:1,name:"Consecrated", mods:[{stat:"dmgUndead",min:25,max:75},{stat:"arUndead",min:25,max:75}]},
      {ilvl:15,name:"Pure",       mods:[{stat:"dmgUndead",min:76,max:125},{stat:"arUndead",min:76,max:175}]},
      {ilvl:25,name:"Sacred",     mods:[{stat:"dmgUndead",min:126,max:200},{stat:"arUndead",min:175,max:250}]},
      {ilvl:35,name:"Hallowed",   mods:[{stat:"dmgUndead",min:201,max:275},{stat:"arUndead",min:251,max:325}]},
      {ilvl:45,name:"Divine",     mods:[{stat:"dmgUndead",min:276,max:350},{stat:"arUndead",min:326,max:450}]} ] },
  { kind:"p", slots:["main"], group:"vsDemon", tiers:[
      {ilvl:3,name:"Lunar",     mods:[{stat:"dmgDemon",min:10,max:25},{stat:"arDemon",min:25,max:50}]},
      {ilvl:15,name:"Arcadian", mods:[{stat:"dmgDemon",min:26,max:50},{stat:"arDemon",min:51,max:100}]},
      {ilvl:25,name:"Unearthly",mods:[{stat:"dmgDemon",min:51,max:100},{stat:"arDemon",min:101,max:150}]},
      {ilvl:35,name:"Astral",   mods:[{stat:"dmgDemon",min:101,max:150},{stat:"arDemon",min:151,max:200}]},
      {ilvl:45,name:"Elysian",  mods:[{stat:"dmgDemon",min:151,max:250},{stat:"arDemon",min:201,max:300}]} ] },
  /* ---------- PREFIXES (elemental weapon damage) ---------- */
  { stat:"fireDmg", kind:"p", slots:["main","ring","amulet"], group:"fireDmg", tiers:[
      {ilvl:2,min:3,max:6,name:"Smoldering"}, {ilvl:8,min:7,max:14,name:"Smoking"}, {ilvl:16,min:15,max:28,name:"Flaming"},
      {ilvl:25,min:29,max:50,name:"Blazing"}, {ilvl:40,min:51,max:90,name:"Condensing"} ] },
  { stat:"coldDmg", kind:"p", slots:["main","ring","amulet"], group:"coldDmg", tiers:[
      {ilvl:2,min:2,max:5,name:"Chilling"}, {ilvl:8,min:6,max:12,name:"Frigid"}, {ilvl:16,min:13,max:24,name:"Glacial"},
      {ilvl:25,min:25,max:45,name:"Hibernal"}, {ilvl:40,min:46,max:80,name:"Boreal"} ] },
  { stat:"lightDmg", kind:"p", slots:["main","ring","amulet"], group:"lightDmg", tiers:[
      {ilvl:2,min:5,max:11,name:"Static"}, {ilvl:8,min:12,max:26,name:"Glowing"}, {ilvl:16,min:27,max:58,name:"Arcing"},
      {ilvl:25,min:59,max:120,name:"Shocking"}, {ilvl:40,min:121,max:240,name:"Storming"} ] },
  { stat:"poisonDmg", kind:"p", slots:["main","ring","amulet"], group:"poisonDmg", tiers:[
      {ilvl:3,min:6,max:15,name:"Septic"}, {ilvl:10,min:16,max:40,name:"Foul"}, {ilvl:20,min:41,max:90,name:"Corrosive"},
      {ilvl:35,min:91,max:160,name:"Toxic"}, {ilvl:50,min:161,max:275,name:"Pestilent"} ] },
  /* ---------- PREFIXES (defense) ---------- */
  { stat:"armorPct", kind:"p", slots:["chest","head","off","gloves","boots","belt"], group:"armorPct", tiers:[
      {ilvl:1,min:10,max:30,name:"Sturdy"}, {ilvl:9,min:31,max:40,name:"Strong"}, {ilvl:19,min:41,max:50,name:"Glorious"},
      {ilvl:25,min:51,max:65,name:"Blessed"}, {ilvl:31,min:66,max:80,name:"Saintly"}, {ilvl:36,min:81,max:100,name:"Holy"}, {ilvl:45,min:101,max:160,name:"Godly"} ] },
  { stat:"armor", kind:"p", slots:["chest","head","off","gloves","boots","belt","ring","amulet"], group:"armorFlat", tiers:[
      {ilvl:1,min:2,max:5,name:"Studded"}, {ilvl:6,min:6,max:14,name:"Plated"}, {ilvl:20,min:15,max:30,name:"Reinforced"}, {ilvl:40,min:31,max:60,name:"Bulwark"} ] },
  /* ---------- PREFIXES (utility) ---------- */
  { stat:"skillAll", kind:"p", slots:["head","amulet"], group:"skillAll", tiers:[ {ilvl:30,min:1,max:1,name:"Adept's"}, {ilvl:60,min:2,max:2,name:"Magus'"} ] },
  { stat:"lightRadius", kind:"p", slots:["head","amulet","ring","chest"], group:"lightRadius", tiers:[
      {ilvl:1,min:1,max:1,name:"Glimmering"}, {ilvl:6,min:2,max:2,name:"Lucent"}, {ilvl:15,min:3,max:3,name:"Radiant"} ] },
  { stat:"knockback", kind:"p", slots:["main"], cats:["sword","axe","mace","dagger","spear"], group:"knockback", tiers:[ {ilvl:8,min:1,max:1,name:"Heavy"} ] },
  { stat:"preventHeal", kind:"p", slots:["main"], cats:["sword","axe","mace","dagger","spear"], group:"preventHeal", tiers:[ {ilvl:9,min:1,max:1,name:"Vile"} ] },
  /* ---------- SUFFIXES (attributes & sustain) ---------- */
  { stat:"hp", kind:"s", slots:["any"], group:"hp", tiers:[
      {ilvl:1,min:5,max:15,name:"of the Fox"}, {ilvl:5,min:16,max:30,name:"of the Wolf"}, {ilvl:9,min:31,max:50,name:"of the Bear"},
      {ilvl:20,min:51,max:75,name:"of the Tiger"}, {ilvl:30,min:76,max:110,name:"of the Mammoth"}, {ilvl:45,min:111,max:160,name:"of the Colossus"} ] },
  { stat:"hpPct", kind:"s", slots:["chest","belt","amulet"], group:"hpPct", tiers:[ {ilvl:20,min:3,max:6,name:"of Vigor"}, {ilvl:45,min:7,max:12,name:"of Heart"} ] },
  { stat:"mana", kind:"s", slots:["any"], group:"mana", tiers:[
      {ilvl:1,min:5,max:12,name:"of Embers"}, {ilvl:6,min:13,max:25,name:"of the Deep Well"}, {ilvl:20,min:26,max:45,name:"of the Wyrm"}, {ilvl:37,min:46,max:75,name:"of the Leviathan"} ] },
  { stat:"str", kind:"s", slots:["any"], group:"str", tiers:[
      {ilvl:1,min:1,max:3,name:"of the Ox"}, {ilvl:6,min:4,max:7,name:"of the Mountain"}, {ilvl:20,min:8,max:14,name:"of the Titan"}, {ilvl:40,min:15,max:25,name:"of Atlas"} ] },
  { stat:"dex", kind:"s", slots:["any"], group:"dex", tiers:[
      {ilvl:1,min:1,max:3,name:"of the Hare"}, {ilvl:6,min:4,max:7,name:"of the Hawk"}, {ilvl:20,min:8,max:14,name:"of the Lynx"}, {ilvl:40,min:15,max:25,name:"of the Falcon"} ] },
  { stat:"vit", kind:"s", slots:["any"], group:"vit", tiers:[
      {ilvl:1,min:1,max:3,name:"of Marrow"}, {ilvl:6,min:4,max:7,name:"of Old Roots"}, {ilvl:20,min:8,max:14,name:"of the Yew"}, {ilvl:40,min:15,max:25,name:"of the World-Tree"} ] },
  { stat:"wil", kind:"s", slots:["any"], group:"wil", tiers:[
      {ilvl:1,min:1,max:3,name:"of Candlelight"}, {ilvl:6,min:4,max:7,name:"of the Vigil"}, {ilvl:20,min:8,max:14,name:"of the Oracle"}, {ilvl:40,min:15,max:25,name:"of the Empyrean"} ] },
  { stat:"lifeRegen", kind:"s", slots:["any"], group:"lifeRegen", tiers:[
      {ilvl:1,min:2,max:4,name:"of Regeneration"}, {ilvl:17,min:5,max:8,name:"of Regrowth"}, {ilvl:38,min:9,max:14,name:"of Revivification"} ] },
  { stat:"manaRegen", kind:"s", slots:["any"], group:"manaRegen", tiers:[ {ilvl:2,min:15,max:30,name:"of Whispers"}, {ilvl:20,min:31,max:60,name:"of Meditation"} ] },
  { stat:"lifeSteal", kind:"s", slots:["main","ring","amulet"], group:"lifeSteal", tiers:[
      {ilvl:4,min:2,max:4,name:"of the Leech"}, {ilvl:20,min:5,max:7,name:"of the Locust"}, {ilvl:45,min:8,max:9,name:"of the Lamprey"} ] },
  { stat:"manaSteal", kind:"s", slots:["main","ring","amulet"], group:"manaSteal", tiers:[
      {ilvl:5,min:2,max:4,name:"of the Bat"}, {ilvl:21,min:5,max:7,name:"of the Wraith"}, {ilvl:45,min:8,max:9,name:"of the Vampire"} ] },
  { stat:"manaAfterKill", kind:"s", slots:["main","ring","amulet"], group:"manaAfterKill", tiers:[ {ilvl:3,min:1,max:1,name:"of Triumph"}, {ilvl:17,min:2,max:5,name:"of Victory"} ] },
  { stat:"dmgToMana", kind:"s", slots:["amulet","off","chest"], group:"dmgToMana", tiers:[ {ilvl:9,min:7,max:12,name:"of the Vulpine"}, {ilvl:30,min:13,max:20,name:"of Reservoir"} ] },
  /* ---------- SUFFIXES (speed) ---------- */
  { stat:"ias", kind:"s", slots:["main","gloves","ring","amulet"], group:"ias", tiers:[
      {ilvl:2,min:5,max:10,name:"of Readiness"}, {ilvl:7,min:11,max:20,name:"of Alacrity"}, {ilvl:20,min:21,max:30,name:"of Swiftness"}, {ilvl:40,min:31,max:40,name:"of Quickness"} ] },
  { stat:"fcr", kind:"s", slots:["main"], cats:["wand","staff"], group:"fcr", tiers:[ {ilvl:2,min:5,max:10,name:"of Quick Words"}, {ilvl:20,min:11,max:20,name:"of the Magus"} ] },
  { stat:"fcr", kind:"s", slots:["amulet","ring","head"], group:"fcr", tiers:[ {ilvl:2,min:5,max:10,name:"of Quick Words"}, {ilvl:20,min:11,max:20,name:"of the Magus"} ] },
  { stat:"frw", kind:"s", slots:["boots"], group:"frw", tiers:[
      {ilvl:1,min:5,max:10,name:"of Pacing"}, {ilvl:12,min:11,max:20,name:"of Haste"}, {ilvl:25,min:21,max:30,name:"of Speed"}, {ilvl:40,min:31,max:40,name:"of Acceleration"} ] },
  /* ---------- SUFFIXES (resistance) ---------- */
  { stat:"resFire", kind:"s", slots:["any"], group:"resFire", tiers:[ {ilvl:1,min:8,max:18,name:"of Ash"}, {ilvl:6,min:19,max:30,name:"of the Kiln"}, {ilvl:25,min:31,max:40,name:"of the Pyre"} ] },
  { stat:"resCold", kind:"s", slots:["any"], group:"resCold", tiers:[ {ilvl:1,min:8,max:18,name:"of Wool"}, {ilvl:6,min:19,max:30,name:"of the Hearth"}, {ilvl:25,min:31,max:40,name:"of the Tundra"} ] },
  { stat:"resLight", kind:"s", slots:["any"], group:"resLight", tiers:[ {ilvl:1,min:8,max:18,name:"of Grounding"}, {ilvl:6,min:19,max:30,name:"of Insulation"}, {ilvl:25,min:31,max:40,name:"of the Tempest"} ] },
  { stat:"resPoison", kind:"s", slots:["any"], group:"resPoison", tiers:[ {ilvl:1,min:8,max:18,name:"of Cleansing"}, {ilvl:6,min:19,max:30,name:"of Antivenom"}, {ilvl:25,min:31,max:40,name:"of Purity"} ] },
  { stat:"resAll", kind:"s", slots:["amulet","off","chest","ring"], group:"resAll", tiers:[
      {ilvl:5,min:4,max:10,name:"of Warding"}, {ilvl:18,min:11,max:15,name:"of the Rainbow"}, {ilvl:34,min:16,max:20,name:"of the Prism"}, {ilvl:50,min:21,max:30,name:"of the Chroma"} ] },
  /* ---------- SUFFIXES (defense & mitigation) ---------- */
  { stat:"dmgReduceFlat", kind:"s", slots:["chest","off","amulet","ring","head","belt"], group:"dmgReduceFlat", tiers:[
      {ilvl:7,min:1,max:2,name:"of Health"}, {ilvl:18,min:3,max:4,name:"of Protection"}, {ilvl:32,min:5,max:8,name:"of Absorption"}, {ilvl:45,min:9,max:15,name:"of Life Everlasting"} ] },
  { stat:"magicReduceFlat", kind:"s", slots:["chest","off","amulet","ring","head"], group:"magicReduceFlat", tiers:[
      {ilvl:7,min:1,max:2,name:"of the Sentinel"}, {ilvl:26,min:3,max:4,name:"of Guarding"}, {ilvl:42,min:5,max:8,name:"of Negation"} ] },
  { stat:"thorns", kind:"s", slots:["chest","off","belt","head"], group:"thorns", tiers:[
      {ilvl:1,min:1,max:3,name:"of Thorns"}, {ilvl:14,min:4,max:8,name:"of Spikes"}, {ilvl:25,min:9,max:16,name:"of Razors"}, {ilvl:40,min:17,max:30,name:"of Blades"} ] },
  { stat:"block", kind:"s", slots:["off"], group:"block", tiers:[ {ilvl:1,min:5,max:10,name:"of Blocking"}, {ilvl:11,min:11,max:20,name:"of Deflecting"} ] },
  { stat:"dodge", kind:"s", slots:["boots","gloves","off","chest"], group:"dodge", tiers:[ {ilvl:6,min:3,max:8,name:"of Evasion"}, {ilvl:25,min:9,max:15,name:"of the Phantom"} ] },
  { stat:"ccReduce", kind:"s", slots:["belt","boots","amulet","off"], group:"ccReduce", tiers:[ {ilvl:3,min:10,max:25,name:"of Resolve"}, {ilvl:18,min:26,max:40,name:"of Steadfastness"} ] },
  { stat:"reqReduce", kind:"s", slots:["chest","off","main"], group:"reqReduce", tiers:[ {ilvl:15,min:20,max:20,name:"of Ease"}, {ilvl:25,min:30,max:30,name:"of Simplicity"} ] },
  /* ---------- SUFFIXES (offense utility) ---------- */
  { stat:"critChance", kind:"s", slots:["main","gloves","ring","amulet"], group:"critChance", tiers:[ {ilvl:3,min:2,max:5,name:"of Ruin"}, {ilvl:20,min:6,max:10,name:"of Devastation"} ] },
  { stat:"critDmg", kind:"s", slots:["main","gloves","amulet"], group:"critDmg", tiers:[ {ilvl:6,min:10,max:25,name:"of Wounding"}, {ilvl:25,min:26,max:50,name:"of Mutilation"} ] },
  { stat:"arPct", kind:"s", slots:["head","amulet"], group:"arPct", tiers:[ {ilvl:10,min:10,max:25,name:"of Aiming"}, {ilvl:25,min:26,max:50,name:"of the Marksman"} ] },
  { stat:"spellPct", kind:"s", slots:["main"], cats:["wand","staff"], group:"spellPct", tiers:[ {ilvl:5,min:5,max:12,name:"of Focus"}, {ilvl:25,min:13,max:25,name:"of the Archmage"} ] },
  { stat:"spellPct", kind:"s", slots:["amulet","head"], group:"spellPct", tiers:[ {ilvl:5,min:5,max:12,name:"of Focus"}, {ilvl:25,min:13,max:25,name:"of the Archmage"} ] },
  { stat:"monsterFlee", kind:"s", slots:["main"], group:"monsterFlee", tiers:[ {ilvl:10,min:12,max:25,name:"of Fright"}, {ilvl:16,min:26,max:50,name:"of Terror"}, {ilvl:24,min:51,max:100,name:"of Routing"} ] },
  /* ---------- SUFFIXES (find) ---------- */
  { stat:"mf", kind:"s", slots:["any"], group:"mf", tiers:[ {ilvl:2,min:5,max:15,name:"of Fortune"}, {ilvl:7,min:16,max:30,name:"of Plunder"}, {ilvl:26,min:31,max:45,name:"of Avarice"} ] },
  { stat:"goldFind", kind:"s", slots:["any"], group:"goldFind", tiers:[ {ilvl:1,min:10,max:30,name:"of Greed"}, {ilvl:17,min:31,max:80,name:"of Wealth"} ] },
  /* ---------- per-character-level affixes (value scales by hero level) ---------- */
  { stat:"ar",    kind:"p", slots:["main","amulet"],          group:"arPerLvl",   perLevel:true, weight:0.4, tiers:[ {ilvl:25,min:2,max:3,name:"Hawk-Eyed"} ] },
  { stat:"hp",    kind:"s", slots:["chest","belt","amulet"],  group:"hpPerLvl",   perLevel:true, weight:0.4, tiers:[ {ilvl:25,min:1,max:1,name:"of the Centaur"} ] },
  { stat:"armor", kind:"s", slots:["chest"],                  group:"defPerLvl",  perLevel:true, weight:0.4, tiers:[ {ilvl:25,min:2,max:3,name:"of the Faithful"} ] },
  { stat:"mana",  kind:"p", slots:["head","amulet"],          group:"manaPerLvl", perLevel:true, weight:0.4, tiers:[ {ilvl:25,min:1,max:1,name:"Mnemonic"} ] },
  /* ---------- chance-to-cast procs (self-contained elemental novas) ---------- */
  { kind:"s", proc:true, slots:["main","gloves"], group:"procStrikeFire", weight:0.4, tiers:[
      {ilvl:6,  name:"of Cinders",  chance:8,  trigger:"strike", elem:"fire",  lo:8,  hi:18, radius:2.0, label:"a burst of cinders"},
      {ilvl:20, name:"of Embers",   chance:10, trigger:"strike", elem:"fire",  lo:20, hi:45, radius:2.4, label:"a burst of cinders"},
      {ilvl:40, name:"of the Pyre", chance:12, trigger:"strike", elem:"fire",  lo:46, hi:90, radius:2.8, label:"a burst of cinders"} ] },
  { kind:"s", proc:true, slots:["main","gloves"], group:"procStrikeLight", weight:0.35, tiers:[
      {ilvl:12, name:"of Sparks", chance:8,  trigger:"strike", elem:"light", lo:1, hi:30, radius:2.4, label:"a nova of sparks"},
      {ilvl:30, name:"of the Storm", chance:10, trigger:"strike", elem:"light", lo:1, hi:80, radius:3.0, label:"a nova of sparks"} ] },
  { kind:"s", proc:true, slots:["chest","head","off","amulet","ring"], group:"procStruckCold", weight:0.4, tiers:[
      {ilvl:10, name:"of Frostward",  chance:10, trigger:"struck", elem:"cold", lo:6,  hi:14, radius:2.6, label:"a frost nova"},
      {ilvl:28, name:"of the Glacier", chance:12, trigger:"struck", elem:"cold", lo:15, hi:40, radius:3.0, label:"a frost nova"} ] },
  { kind:"s", proc:true, slots:["chest","head","off","amulet","ring"], group:"procStruckFire", weight:0.3, tiers:[
      {ilvl:18, name:"of Retribution", chance:8,  trigger:"struck", elem:"fire", lo:14, hi:36, radius:2.8, label:"a nova of wrath"},
      {ilvl:40, name:"of Vengeance",   chance:10, trigger:"struck", elem:"fire", lo:37, hi:80, radius:3.2, label:"a nova of wrath"} ] },
];
/* +to class skills and +to tree skills (D2 skill affixes), one set per class — rolled on
   amulets & circlets/helms at a reduced weight so they don't swamp the prefix pool */
(function addSkillAffixes() {
  const ADJ = { vanguard: ["Legionary's", "Warlord's"], emberwitch: ["Witch's", "Archmage's"],
    gravebinder: ["Binder's", "Necrarch's"], wildkeeper: ["Warden's", "Primarch's"], veilranger: ["Stalker's", "Pathfinder's"] };
  for (const cId in DATA.CLASSES) {
    const c = DATA.CLASSES[cId], adj = ADJ[cId] || [c.name + "'s", "Grand " + c.name + "'s"];
    DATA.AFFIXES.push({ stat: "skillClass_" + cId, kind: "p", slots: ["amulet", "head"], group: "skillClass_" + cId, weight: 0.18,
      tiers: [ { ilvl: 30, min: 1, max: 1, name: adj[0] }, { ilvl: 60, min: 2, max: 2, name: adj[1] } ] });
    (c.trees || []).forEach((tn, ti) => {
      const stat = DATA.treeStat(cId, ti);
      DATA.AFFIXES.push({ stat, kind: "p", slots: ["amulet", "head"], group: stat, weight: 0.12,
        tiers: [ { ilvl: 20, min: 1, max: 1, name: tn }, { ilvl: 40, min: 2, max: 2, name: tn }, { ilvl: 60, min: 3, max: 3, name: tn } ] });
    });
  }
})();

/* =====================  CHARMS  =====================
   Charms grant their affixes passively while carried in the pack (not the stash).
   Bigger charms take more grid space but roll more/stronger affixes. */
DATA.CHARM_BASES = {
  small: { id: "small", name: "Small Charm", w: 1, h: 1, maxAff: 1, mult: 0.55 },
  large: { id: "large", name: "Large Charm", w: 1, h: 2, maxAff: 2, mult: 0.70 },
  grand: { id: "grand", name: "Grand Charm", w: 1, h: 3, maxAff: 3, mult: 0.85 },
};
/* which affix stats may appear on charms (flat/attribute/utility — not %ED or %defense) */
DATA.CHARM_STATS = new Set([
  "hp", "mana", "str", "dex", "vit", "wil", "lifeRegen", "manaRegen",
  "resFire", "resCold", "resLight", "resPoison", "resAll",
  "ar", "minDmg", "maxDmg", "fireDmg", "coldDmg", "lightDmg", "poisonDmg",
  "mf", "goldFind", "frw",
]);

/* =====================  JEWELS  =====================
   Jewels are rolled socketables that drop into ANY open socket (weapon or armor)
   and apply their affixes on either side. Premium — they may roll the stronger
   combat stats glyphs/charms cannot. */
DATA.JEWEL_STATS = new Set([
  ...Object.keys(DATA.DAMAGE_ELEMENTS).map(e => e + "DmgPct"),
  "dmgPct", "ar", "minDmg", "maxDmg", "fireDmg", "coldDmg", "lightDmg", "poisonDmg",
  "resFire", "resCold", "resLight", "resPoison", "resAll",
  "hp", "mana", "str", "dex", "vit", "wil", "ias", "mf", "goldFind",
  "lifeSteal", "manaSteal", "critChance", "dmgReduceFlat",
]);

/* =====================  UNIQUE SOCKETABLES  =====================
   Named, hand-tuned charms & jewels (rarity "unique"). Rare drops. */
DATA.UNIQUE_CHARMS = [
  { id: "uc_thief",    name: "Cutpurse Charm",    size: "small", ilvl: 12, stats: { mf: 12, goldFind: 30 }, flavor: "Luck, bottled and slightly used." },
  { id: "uc_ember",    name: "Emberheart Charm",  size: "small", ilvl: 20, stats: { fireDmg: 14, resFire: 14 }, flavor: "A coal that refuses to cool." },
  { id: "uc_quick",    name: "Hare's Charm",      size: "small", ilvl: 26, stats: { frw: 9, dex: 6 }, flavor: "Found, fittingly, very fast." },
  { id: "uc_mystic",   name: "Mystic Orbcharm",   size: "large", ilvl: 38, stats: { spellPct: 16, mana: 40, manaRegen: 25 }, flavor: "It hums the note between thoughts." },
  { id: "uc_grave",    name: "Gravewarden Charm", size: "large", ilvl: 40, stats: { hp: 45, resAll: 10, lifeRegen: 4 }, flavor: "The dead keep their distance." },
  { id: "uc_vampire",  name: "Sanguine Charm",    size: "large", ilvl: 50, stats: { lifeSteal: 5, manaSteal: 4, hp: 35 }, flavor: "It feeds so you don't have to." },
  { id: "uc_hunt",     name: "Huntress Talisman", size: "grand", ilvl: 45, stats: { dmgPct: 24, ar: 120, ias: 8 }, flavor: "Every shot already knows where it lands." },
  { id: "uc_warlord",  name: "Warlord's Sigil",   size: "grand", ilvl: 55, stats: { dmgPct: 28, str: 18, ccReduce: 20 }, flavor: "Carried by the last one standing." },
  { id: "uc_wyrm",     name: "Wyrmscale Charm",   size: "grand", ilvl: 62, stats: { resAll: 18, hp: 55, dmgReduceFlat: 6 }, flavor: "Shed by something far older than you." },
];
DATA.UNIQUE_JEWELS = [
  { id: "uj_oak",     name: "Old Oak's Heart",   ilvl: 16, jcol: "#8b5a2b", affixes: [{ stat: "hp", val: 20 }, { stat: "resPoison", val: 15 }], flavor: "A thousand winters sleep inside this polished brown knot." },
  { id: "uj_rainbow", name: "Prismfire Jewel",   ilvl: 22, jcol: "#c060d0", affixes: [{ stat: "resAll", val: 12 }, { stat: "hp", val: 25 }], flavor: "All colours, one promise." },
  { id: "uj_rage",    name: "Jewel of Rage",     ilvl: 28, jcol: "#d04040", affixes: [{ stat: "dmgPct", val: 35 }, { stat: "ias", val: 10 }], flavor: "It wants you to swing." },
  { id: "uj_frost",   name: "Heartfrost Jewel",  ilvl: 34, jcol: "#40a0d0", affixes: [{ stat: "coldDmg", val: 30 }, { stat: "resCold", val: 20 }], flavor: "Cold enough to bite back." },
  { id: "uj_ward",    name: "Wardstone Jewel",   ilvl: 40, jcol: "#60c060", affixes: [{ stat: "dmgReduceFlat", val: 6 }, { stat: "resAll", val: 10 }], flavor: "A small, stubborn shield." },
  { id: "uj_leech",   name: "Bloodthirst Jewel", ilvl: 46, jcol: "#a02030", affixes: [{ stat: "lifeSteal", val: 5 }, { stat: "dmgPct", val: 24 }], flavor: "Drink deep." },
  { id: "uj_storm",   name: "Stormshard Jewel",  ilvl: 52, jcol: "#e0c040", affixes: [{ stat: "lightDmg", val: 40 }, { stat: "ias", val: 8 }], flavor: "It remembers a thunderhead." },
  { id: "uj_titan",   name: "Titanfall Jewel",   ilvl: 56, jcol: "#d08040", affixes: [{ stat: "maxDmg", val: 18 }, { stat: "str", val: 15 }], flavor: "Heavy with intent." },
  { id: "uj_seer",    name: "Seer's Jewel",      ilvl: 62, jcol: "#8060e0", affixes: [{ stat: "spellPct", val: 25 }, { stat: "mana", val: 40 }], flavor: "It looks back." },
];

/* human-readable lines for each stat key */
DATA.STAT_TEXT = {
  dmgPct: v => `+${v}% Damage`, dmgFlat: v => `+${v} Damage`,
  fireDmg: v => `Adds ${Math.ceil(v*.6)}-${v} Fire Damage`, coldDmg: v => `Adds ${Math.ceil(v*.6)}-${v} Cold Damage`,
  lightDmg: v => `Adds 1-${v} Lightning Damage`, poisonDmg: v => `Adds ${v} Poison Damage over 3s`,
  armorPct: v => `+${v}% Armor`, armor: v => `+${v} Armor`,
  hp: v => `+${v} to Life`, mana: v => `+${v} to Aether`,
  str: v => `+${v} Strength`, dex: v => `+${v} Dexterity`, vit: v => `+${v} Vitality`, wil: v => `+${v} Willpower`,
  ias: v => `+${v}% Attack Speed`, fcr: v => `+${v}% Cast Speed`, frw: v => `+${v}% Movement Speed`,
  lifeSteal: v => `${v}% Life Stolen per Hit`, manaRegen: v => `+${v}% Aether Regeneration`,
  resFire: v => `Fire Resist +${v}%`, resCold: v => `Cold Resist +${v}%`, resLight: v => `Lightning Resist +${v}%`,
  resPoison: v => `Poison Resist +${v}%`, resAll: v => `All Resistances +${v}%`,
  critChance: v => `+${v}% Critical Strike Chance`, critDmg: v => `+${v}% Critical Damage`,
  ar: v => `+${v} Attack Rating`, arPct: v => `+${v}% Attack Rating`,
  mf: v => `+${v}% Better Chance of Rare Loot`, goldFind: v => `+${v}% Gold Found`,
  dmgUndead: v => `+${v}% Damage to Undead`, skillAll: v => `+${v} to All Talents`,
  ccReduce: v => `${v}% Reduced Slow/Stun Duration`, hpPct: v => `+${v}% Maximum Life`,
  block: v => `+${v}% Block Chance`, thorns: v => `Attackers take ${v} Damage`,
  primalProc: v => `${v}% chance on hit to deal double Physical damage and erupt in Fire`,
  dmgToFire: () => `All your damage becomes Fire`, dodge: v => `+${v}% Evasion`, ias2: v => `+${v}% Attack Speed`,
  immovable: () => `Cannot be knocked back`, resAllPct: v => `All Resistances +${v}%`, spellPct: v => `+${v}% Spell Power`,
  totemRate: v => `+${v}% Totem Attack Speed`,
  dmgTakenPct: v => `${v}% more Damage Taken`, dmgReducePct: v => `${v}% Damage Reduction`,
  scorchPct: v => `+${v}% Scorch Damage`, scorchSpread: () => "Scorched enemies spread Scorch when killed",
  coldVsFrozenPct: v => `+${v}% Cold Damage against Frozen Enemies`, shatterRank: v => `Frozen enemies shatter on death for ${6 + 3 * v} Cold Damage`,
  minionDmgPct: v => `+${v}% Summon Damage`, minionHpPct: v => `+${v}% Summon Life`,
  minionThorns: v => `Minion attackers take ${v} Damage`,
  curseDurPct: v => `+${v}% Curse Duration`, curseRadiusPct: v => `+${v}% Curse Radius`, curseSpread: () => "Curses spread to a nearby enemy on death",
  soulCharge: v => `Cursed kills grant +${v}% Spell Power for 5s (stacks up to 5 times)`,
  snareConditionPct: v => `+${v}% Snare Hit Damage per Slow, Root, or Bleed`,
  bleedDps: v => `+${v} Physical Bleed Damage/s on All Attacks (3s)`,
  poisonDotPct: v => `+${v}% Poison Damage over Time`, plagueSpreadPct: v => `+${v}% Plague Spread`,
  projRange: v => `+${v} Projectile Range`, trapPct: v => `+${v}% Trap Damage`,
  pShare: v => `The pack absorbs ${Math.min(50, v)}% of your incoming damage`, pManaPerBeast: v => `Regenerate ${v} Aether per second per living beast`,
  /* D2-style affixes */
  minDmg: v => `+${v} to Minimum Damage`, maxDmg: v => `+${v} to Maximum Damage`,
  manaSteal: v => `${v}% Aether Stolen per Hit`,
  lifeRegen: v => `Replenish Life +${v}`,
  manaAfterKill: v => `+${v} Aether after each Kill`,
  dmgToMana: v => `${v}% of Damage Taken goes to Aether`,
  dmgReduceFlat: v => `Physical Damage Reduced by ${v}`,
  magicReduceFlat: v => `Elemental Damage Reduced by ${v}`,
  dmgDemon: v => `+${v}% Damage to Demons`,
  arUndead: v => `+${v} Attack Rating vs. Undead`,
  arDemon: v => `+${v} Attack Rating vs. Demons`,
  knockback: () => `Knockback`,
  monsterFlee: v => `Hit Causes Monster to Flee ${v}%`,
  preventHeal: () => `Prevent Monster Heal`,
  reqReduce: v => `Requirements -${v}%`,
  lifeOnDeath: v => `+${v} Life after each Kill`,
  lightRadius: v => `+${v} to Light Radius`,
  dodge: v => `+${v}% Evasion`,
  hpPct: v => `+${v}% Maximum Life`,
};
/* +to class / +to tree skill affixes get auto-generated render lines */
for (const [elem, name] of Object.entries(DATA.DAMAGE_ELEMENTS)) {
  DATA.STAT_TEXT[elem + "DmgPct"] = v => `+${v}% ${name} Damage`;
}
for (const cId in DATA.CLASSES) {
  const c = DATA.CLASSES[cId];
  DATA.STAT_TEXT["skillClass_" + cId] = v => `+${v} to ${c.name} Talents`;
  (c.trees || []).forEach((tn, ti) => {
    DATA.STAT_TEXT[DATA.treeStat(cId, ti)] = v => `+${v} to ${tn} Talents`;
  });
}

DATA.STAT_TEXT.skillTree_vanguard_2 = DATA.STAT_TEXT.skillTree_vanguard_0;
DATA.STAT_TEXT.shieldguardBlock = v => `+${v}% shieldguard frontal block`;
DATA.STAT_TEXT.bowmanDamage = v => `+${v}% bowman damage`;
DATA.STAT_TEXT.companyEconomy = v => `−${Math.min(v,50)}% company upkeep`;
DATA.STAT_TEXT.companyResolve = v => `${v}% shorter slows and stuns`;

/* =====================  GLYPHS (socketables)  =====================
   Effect depends on where the glyph sits: weapons (wpn) vs armor/shields (arm). */
DATA.GLYPHS = {
  g_ember:   { id: "g_ember",   name: "Glyph of Embers",  color: "#ff9040", wpn: { fireDmg: 6 },  arm: { resFire: 12 },
               flavor: "Warm to the touch, like a banked coal." },
  g_rime:    { id: "g_rime",    name: "Glyph of Rime",    color: "#9fd8ff", wpn: { coldDmg: 5 },  arm: { resCold: 12 },
               flavor: "It never quite thaws." },
  g_storm:   { id: "g_storm",   name: "Glyph of Storms",  color: "#f0e080", wpn: { lightDmg: 9 }, arm: { resLight: 12 },
               flavor: "Hums faintly before rain." },
  g_blood:   { id: "g_blood",   name: "Glyph of Blood",   color: "#d04040", wpn: { lifeSteal: 3 }, arm: { hp: 18 },
               flavor: "Carved by someone who paid for it." },
  g_stone:   { id: "g_stone",   name: "Glyph of Stone",   color: "#b0a890", wpn: { arPct: 25, dmgPct: 8 }, arm: { armorPct: 20 },
               flavor: "Mountains keep their promises." },
  g_fortune: { id: "g_fortune", name: "Glyph of Fortune", color: "#7fd8c0", wpn: { mf: 10 }, arm: { goldFind: 25, mf: 6 },
               flavor: "Lucky for somebody. Possibly you." },
  /* unique glyphs — rare, stronger, dual-purpose (rarity "unique" in makeGlyph) */
  g_doom:   { id: "g_doom",   name: "Doomglyph",   unique: true, color: "#ff5050", wpn: { dmgPct: 25, fireDmg: 12 }, arm: { resAll: 12, hp: 25 },
               flavor: "Cut from a stone that had seen the end of things." },
  g_void:   { id: "g_void",   name: "Voidglyph",   unique: true, color: "#a060e0", wpn: { spellPct: 20, manaSteal: 4 }, arm: { mana: 40, fcr: 8 },
               flavor: "It drinks the light around it." },
  g_titan:  { id: "g_titan",  name: "Titanglyph",  unique: true, color: "#e0a040", wpn: { maxDmg: 14, str: 12 }, arm: { armorPct: 30, str: 10 },
               flavor: "Forged for hands larger than yours." },
  g_wraith: { id: "g_wraith", name: "Wraithglyph", unique: true, color: "#80d0c0", wpn: { lifeSteal: 5, critChance: 5 }, arm: { frw: 12, dodge: 8 },
               flavor: "Half here, and the better half." },
  g_aegis:  { id: "g_aegis",  name: "Aegisglyph",  unique: true, color: "#f0e090", wpn: { dmgUndead: 60, ar: 80 }, arm: { resAll: 15, dmgReduceFlat: 4 },
               flavor: "Blessed against the things that don't stay buried." },
  g_venom:  { id: "g_venom",  name: "Venomglyph",  unique: true, color: "#90e040", wpn: { poisonDmg: 30, ias: 8 }, arm: { resPoison: 30, hp: 20 },
               flavor: "Weeps a single green bead when the moon is wrong." },
};

/* =====================  TIERED BASE EXPANSION (lv1–100)  =====================
   Procedurally builds a deep ladder of weapon & armor bases so the loot roller
   spans the whole 1–100 range. Combined with the affix pool this yields many
   thousands of distinct generated items. Hand-authored bases above are kept
   (uniques/sets/starter kit reference them by id). */
(function expandBases() {
  const TI = [1, 4, 8, 13, 19, 26, 34, 43, 52, 61, 70, 80, 90, 99];   // ilvl ladder (14 tiers)
  const WQ = ["Rusted", "Iron", "Honed", "Steel", "Soldier's", "Knightly", "Tempered", "Runed", "Mithral", "Dragonbone", "Obsidian", "Celestial", "Sunforged", "Worldforged"];
  const AQ = ["Tattered", "Leather", "Studded", "Iron", "Chain", "Steel", "Knightly", "Runed", "Mithral", "Dragonbone", "Obsidian", "Celestial", "Sunforged", "Worldforged"];
  const rd = n => Math.round(n);
  /* weapon lines: dmg avg ~ lo0 + L*loG ; 2H/slow hit harder */
  const WLINES = [
    { cat:"sword",  noun:"Sword",      icon:"sword",  w:1,h:3, speed:1.15, lo0:2,  loG:0.7, hi0:6,  hiG:1.7 },
    { cat:"sword",  noun:"Greatsword", icon:"sword",  w:2,h:3, speed:0.85, lo0:5,  loG:1.1, hi0:12, hiG:2.6, twoHand:true },
    { cat:"axe",    noun:"Axe",        icon:"axe",    w:1,h:3, speed:1.0,  lo0:3,  loG:0.8, hi0:8,  hiG:1.9 },
    { cat:"axe",    noun:"Greataxe",   icon:"axe",    w:2,h:3, speed:0.8,  lo0:6,  loG:1.2, hi0:14, hiG:2.8, twoHand:true },
    { cat:"mace",   noun:"Mace",       icon:"mace",   w:1,h:3, speed:1.0,  lo0:3,  loG:0.85,hi0:7,  hiG:2.0 },
    { cat:"mace",   noun:"Maul",       icon:"mace",   w:2,h:4, speed:0.7,  lo0:7,  loG:1.3, hi0:15, hiG:3.0, twoHand:true },
    { cat:"dagger", noun:"Dagger",     icon:"dagger", w:1,h:2, speed:1.4,  lo0:1,  loG:0.5, hi0:5,  hiG:1.3 },
    { cat:"spear",  noun:"Spear",      icon:"spear",  w:1,h:4, speed:0.95, lo0:4,  loG:0.95,hi0:11, hiG:2.3, twoHand:true, reach:0.5 },
    { cat:"bow",    noun:"Bow",        icon:"bow",    w:2,h:3, speed:1.1,  lo0:2,  loG:0.7, hi0:8,  hiG:1.9, twoHand:true, ranged:true },
    { cat:"crossbow",noun:"Crossbow",  icon:"crossbow",w:2,h:3, speed:0.85, lo0:5,  loG:1.0, hi0:13, hiG:2.5, twoHand:true, ranged:true },
    { cat:"wand",   noun:"Wand",       icon:"wand",   w:1,h:2, speed:1.2,  lo0:1,  loG:0.5, hi0:4,  hiG:1.2 },
    { cat:"staff",  noun:"Staff",      icon:"staff",  w:1,h:4, speed:0.95, lo0:3,  loG:0.8, hi0:10, hiG:2.1, twoHand:true },
  ];
  for (const L of WLINES) {
    TI.forEach((ilvl, t) => {
      const id = `${L.cat}${L.twoHand ? "2h" : ""}_t${t}`;
      if (DATA.BASES[id]) return;
      const lo = rd(L.lo0 + ilvl * L.loG), hi = rd(L.hi0 + ilvl * L.hiG);
      DATA.BASES[id] = { id, name: `${WQ[t]} ${L.noun}`, slot: "main", cat: L.cat, w: L.w, h: L.h,
        dmg: [Math.max(1, lo), Math.max(lo + 1, hi)], speed: L.speed, ilvl, icon: L.icon,
        twoHand: !!L.twoHand, ranged: !!L.ranged, reach: L.reach,
        maxSockets: (L.w * L.h >= 6 ? 3 : (L.h >= 3 ? 2 : 1)) };
    });
  }
  /* armor lines */
  const ALINES = [
    { slot:"head",  cat:"helm",   noun:"Helm",      icon:"helm",   w:2,h:2, a0:2, aG:0.55, sock:2 },
    { slot:"chest", cat:"chest",  noun:"Cuirass",   icon:"chest",  w:2,h:3, a0:5, aG:1.1,  sock:3 },
    { slot:"gloves",cat:"gloves", noun:"Gauntlets", icon:"gloves", w:2,h:2, a0:1, aG:0.4,  sock:0 },
    { slot:"boots", cat:"boots",  noun:"Greaves",   icon:"boots",  w:2,h:2, a0:1, aG:0.42, sock:0 },
    { slot:"belt",  cat:"belt",   noun:"Belt",      icon:"belt",   w:2,h:1, a0:1, aG:0.35, sock:0 },
    { slot:"off",   cat:"shield", noun:"Shield",    icon:"shield", w:2,h:3, a0:3, aG:0.7,  sock:2, block:true },
  ];
  for (const L of ALINES) {
    TI.forEach((ilvl, t) => {
      const id = `${L.cat}_t${t}`;
      if (DATA.BASES[id]) return;
      const b = { id, name: `${AQ[t]} ${L.noun}`, slot: L.slot, cat: L.cat, w: L.w, h: L.h,
        armor: rd(L.a0 + ilvl * L.aG), ilvl, icon: L.icon, maxSockets: L.sock };
      if (L.block) b.block = Math.min(40, 12 + t * 2);
      DATA.BASES[id] = b;
    });
  }
  /* jewelry tiers (roll affixes; ilvl just gates better affix tiers) */
  ["ring", "amulet"].forEach(slot => {
    TI.forEach((ilvl, t) => {
      if (t === 0) return;
      const id = `${slot}_t${t}`;
      if (DATA.BASES[id]) return;
      DATA.BASES[id] = { id, name: slot === "ring" ? "Ring" : "Amulet", slot, cat: slot, w: 1, h: 1, ilvl, icon: slot, noCommon: true };
    });
  });

  /* deepen the affix ladder: every affix gains higher tiers scaling to ilvl ~95,
     so items at level 50–100 roll meaningfully bigger numbers */
  for (const af of DATA.AFFIXES) {
    if (af.proc || af.perLevel || af.fixedTiers) continue;
    const top = af.tiers[af.tiers.length - 1];
    if (top.ilvl >= 60) continue;                 // already deep
    const addAt = [ Math.min(95, top.ilvl + 12), Math.min(99, top.ilvl + 26) ];
    let prev = top;
    for (const ilvl of addAt) {
      if (ilvl <= prev.ilvl) continue;
      const grow = ilvl / Math.max(1, prev.ilvl), k = 1 + grow * 0.55;
      const nt = prev.mods
        ? { ilvl, name: top.name, mods: prev.mods.map(m => ({ stat: m.stat, min: Math.round(m.min * k), max: Math.round(m.max * k) })) }
        : { ilvl, min: Math.round(prev.min * k), max: Math.round(prev.max * k), name: top.name };
      af.tiers.push(nt); prev = nt;
    }
  }
})();

/* Player-equipment art is resolved from explicit base metadata.  This remains
   separate from inventory icons: the actor compositor only accepts authored,
   class-aligned rig families.  Tier numbers are stable save-independent data
   (0..13), while armor silhouettes deliberately span four readable families. */
(function annotatePlayerEquipmentVisuals() {
  const TI = [1, 4, 8, 13, 19, 26, 34, 43, 52, 61, 70, 80, 90, 99];
  const tierFor = b => {
    const namedTier = /_t(\d+)$/.exec(b.id || "");
    if (namedTier) return Math.max(0, Math.min(13, Number(namedTier[1])));
    let tier = 0;
    for (let i = 0; i < TI.length; i++) if ((b.ilvl || 1) >= TI[i]) tier = i;
    return tier;
  };
  const armorFamily = tier => tier <= 2 ? "light" : tier <= 5 ? "mail" : tier <= 9 ? "plate" : "mythic";
  const oneOrTwoHand = new Set(["sword", "axe", "mace"]);
  const fixedWeaponFamilies = new Set(["dagger", "spear", "bow", "crossbow", "wand", "staff"]);

  for (const b of Object.values(DATA.BASES)) {
    if (!["main", "off", "head", "chest"].includes(b.slot)) continue;
    b.materialTier = tierFor(b);
    if (b.slot === "main") {
      if (oneOrTwoHand.has(b.cat)) b.playerVisualFamily = `${b.cat}_${b.twoHand ? "2h" : "1h"}`;
      else if (fixedWeaponFamilies.has(b.cat)) b.playerVisualFamily = `${b.cat}_${b.twoHand ? "2h" : "1h"}`;
    } else if (b.slot === "off" && b.cat === "shield") b.playerVisualFamily = "shield";
    else if (b.slot === "head" || b.slot === "chest") b.playerVisualFamily = armorFamily(b.materialTier);
  }

  /* These named early-game pieces predate the tier ladder.  Their names and
     established silhouettes are authoritative over their numerical ilvl. */
  for (const id of ["cap", "quiltvest"]) if (DATA.BASES[id]) DATA.BASES[id].playerVisualFamily = "light";
  for (const id of ["warhelm", "hauberk"]) if (DATA.BASES[id]) DATA.BASES[id].playerVisualFamily = "mail";
})();

/* rare-name generator word lists */
DATA.RARE_PRE = ["Doom","Grim","Ash","Blood","Storm","Bone","Dread","Shadow","Iron","Wraith","Ember","Sorrow","Gloom","Raven","Pale","Hollow","Frost","Cinder","Venom","Thorn","Gilded","Sunken","Vile","Wretched","Howling"];
DATA.RARE_SUF = ["Bite","Mark","Song","Veil","Brand","Grasp","Howl","Ward","Edge","Shroud","Coil","Oath","Hunger","Spire","Knell","Fang","Roar","Sigh","Wail","Ruin","Gale","Thirst","Vow","Scourge","Lament"];

/* =====================  UNIQUE ITEMS  ===================== */
DATA.UNIQUES = [
  { id:"u_gravebite", base:"handaxe", name:"Gravebite", ilvl:3,
    stats:{}, flavor:"It has tasted more coffins than trees." },
  { id:"u_widow", base:"dirk", name:"Widow's Lament", ilvl:3,
    stats:{}, flavor:"Quiet as the grief that follows." },
  { id:"u_cinder", base:"quiltvest", name:"Cindershroud", ilvl:4,
    stats:{}, flavor:"Woven from the hems of burned banners." },
  { id:"u_oath", base:"kiteshield", name:"Oathkeeper's Wall", ilvl:6,
    stats:{}, flavor:"The oath outlived the keeper." },
  { id:"u_crown", base:"cap", name:"Hollow Crown", ilvl:5,
    stats:{}, flavor:"Whoever wore it first is still missing." },
  { id:"u_marrow", base:"ring", name:"Marrow Band", ilvl:4,
    stats:{}, flavor:"Warm to the touch. Always." },
  { id:"u_stormknot", base:"amulet", name:"Stormcaller's Knot", ilvl:5,
    stats:{}, flavor:"Tied during a thunderclap, or so the peddler swore." },
  { id:"u_stride", base:"warboots", name:"Stridewraith", ilvl:5,
    stats:{}, flavor:"The footprints arrive a moment late." },
  { id:"u_kingsplit", base:"waraxe", name:"Kingsplitter", ilvl:8,
    stats:{}, flavor:"Crowns are softer than they look." },
];

/* =====================  ENEMIES  ===================== */
DATA.ENEMIES = {
  /* ===== signature beasts: dragons, giant serpents, gargoyles, axe-demons ===== */
  /* -- Dragons: big, armored, breathe their element from range -- */
  frost_wyrm: { id:"frost_wyrm", name:"Frost Wyrm", family:"dragon", lvl:8, hp:160, dmg:[10,18], armor:10, def:30, xp:240,
    speed:2.0, atkRate:0.7, range:1.6, sight:16, big:2.0, sprite:"dragon",
    projectile:{ speed:8, kind:"frostshard", elem:"cold" }, keepDist:6, chillOnHit:2, slam:{ cd:8, radius:2.6, mult:1.3 },
    pal:{ body:"#5a86a8", belly:"#cfe6f4", wing:"#3a5a74", horn:"#dfeefc", eye:"#bfe8ff" }, sounds:"beast", title:"of the White Reach" },
  ash_drake: { id:"ash_drake", name:"Ash Drake", family:"dragon", lvl:14, hp:210, dmg:[14,24], armor:12, def:40, xp:360,
    speed:2.2, atkRate:0.8, range:1.7, sight:18, big:2.1, sprite:"dragon",
    projectile:{ speed:9, kind:"firebolt", elem:"fire" }, keepDist:6, charge:{ cd:9, range:9, mult:1.7, speed:10 },
    pal:{ body:"#7a2e26", belly:"#e89a52", wing:"#4a1a18", horn:"#f0c060", eye:"#ff8020" }, sounds:"beast", title:"cinderwinged" },
  bone_dragon: { id:"bone_dragon", name:"Bone Dragon", family:"dragon", lvl:18, hp:320, dmg:[18,30], armor:14, def:45, xp:640,
    speed:2.0, atkRate:0.75, range:1.8, sight:20, big:2.3, sprite:"dragon", boss:"mini",
    projectile:{ speed:9, kind:"soulbolt", elem:"shadow" }, keepDist:7, slam:{ cd:7, radius:3, mult:1.5 }, deathBurst:{ radius:3, dmg:30, elem:"shadow" },
    pal:{ body:"#cfd2c2", belly:"#eef0e2", wing:"#6a6a5a", horn:"#8a8a72", eye:"#7fff9f" }, sounds:"bone", title:"the Undying Wyrm" },
  /* -- Giant serpents: fast, venomous, lunging -- */
  cave_python: { id:"cave_python", name:"Cave Constrictor", family:"serpent", lvl:7, hp:64, dmg:[7,13], armor:4, def:40, xp:70,
    speed:3.4, atkRate:1.1, range:1.1, sight:11, poison:5, big:1.3, sprite:"serpent", pack:[1,2], charge:{ cd:6, range:7, mult:1.5, speed:11 },
    pal:{ body:"#5a5238", belly:"#b0a878", eye:"#ffd040" }, sounds:"beast" },
  marsh_serpent: { id:"marsh_serpent", name:"Marsh Serpent", family:"serpent", lvl:12, hp:92, dmg:[9,16], armor:5, def:46, xp:120,
    speed:3.6, atkRate:1.1, range:1.1, sight:12, poison:8, big:1.45, sprite:"serpent", charge:{ cd:6, range:8, mult:1.6, speed:12 },
    pal:{ body:"#2e5a3a", belly:"#9fd07a", eye:"#b0ff50" }, sounds:"beast", title:"of the drowned fen" },
  dune_serpent: { id:"dune_serpent", name:"Dune Serpent", family:"serpent", lvl:15, hp:124, dmg:[12,20], armor:7, def:50, xp:175,
    speed:3.8, atkRate:1.2, range:1.2, sight:13, poison:10, big:1.6, sprite:"serpent", charge:{ cd:5, range:9, mult:1.8, speed:13 },
    pal:{ body:"#b08a4a", belly:"#e8d8a0", eye:"#ff9020" }, sounds:"beast", title:"the Sand-Swimmer" },
  /* -- Gargoyles: stone-armored, dive-bombing -- */
  stone_gargoyle: { id:"stone_gargoyle", name:"Stone Gargoyle", family:"gargoyle", lvl:11, hp:84, dmg:[9,16], armor:16, def:40, xp:110,
    speed:2.4, atkRate:0.9, range:1.0, sight:13, big:1.35, sprite:"gargoyle", leap:{ cd:6, range:8, radius:2.2, mult:1.6 },
    pal:{ stone:"#7e8088", wing:"#5a5c64", horn:"#9aa0a8", eye:"#ff6030" }, sounds:"brute" },
  chapel_grotesque: { id:"chapel_grotesque", name:"Chapel Grotesque", family:"gargoyle", lvl:14, hp:124, dmg:[11,19], armor:18, def:46, xp:165,
    speed:2.5, atkRate:0.9, range:1.1, sight:14, big:1.45, sprite:"gargoyle", leap:{ cd:5, range:9, radius:2.4, mult:1.8 }, thorns:6,
    pal:{ stone:"#6a6660", wing:"#48443e", horn:"#8a847a", eye:"#ffd040" }, sounds:"brute", title:"perched and patient" },
  void_gargoyle: { id:"void_gargoyle", name:"Void Gargoyle", family:"gargoyle", lvl:18, hp:172, dmg:[15,25], armor:20, def:52, xp:285,
    speed:2.6, atkRate:1.0, range:1.1, sight:16, big:1.55, sprite:"gargoyle", leap:{ cd:5, range:10, radius:2.6, mult:2.0 }, deathBurst:{ radius:2.6, dmg:24, elem:"shadow" },
    pal:{ stone:"#3a3848", wing:"#262430", horn:"#6a5a8a", eye:"#c060ff" }, sounds:"brute", title:"chiselled from nothing" },
  /* -- Spectral wraiths: floating undead, blink + spectral bolts -- */
  grave_wraith: { id:"grave_wraith", name:"Grave Wraith", family:"undead", lvl:5, hp:46, dmg:[5,10], armor:6, def:26, xp:64,
    speed:2.5, atkRate:0.8, range:0.95, sight:11, big:1.0, sprite:"wraith", teleports:{ cd:5, minDist:4 },
    pal:{ cloak:"#2c2834", wisp:"#9fb0c8", eye:"#bfe0ff" }, sounds:"bone", title:"unquiet" },
  frost_wraith: { id:"frost_wraith", name:"Frost Wraith", family:"undead", lvl:12, hp:96, dmg:[9,16], armor:9, def:40, xp:150,
    speed:2.4, atkRate:0.7, range:9, sight:13, big:1.15, sprite:"wraith",
    projectile:{ speed:9, kind:"frostshard", elem:"cold" }, keepDist:6, chillOnHit:2, teleports:{ cd:6, minDist:4 },
    pal:{ cloak:"#28323a", wisp:"#bfe6f4", eye:"#cfeeff" }, sounds:"bone", title:"of the long winter" },
  void_wraith: { id:"void_wraith", name:"Void Wraith", family:"undead", lvl:20, hp:182, dmg:[16,26], armor:14, def:52, xp:300,
    speed:2.7, atkRate:0.8, range:9, sight:16, big:1.3, sprite:"wraith",
    projectile:{ speed:10, kind:"soulbolt", elem:"shadow" }, keepDist:6, teleports:{ cd:4, minDist:5 }, deathBurst:{ radius:2.6, dmg:26, elem:"shadow" },
    pal:{ cloak:"#241f30", wisp:"#9a7ad0", eye:"#c060ff" }, sounds:"bone", title:"the hollow between" },
  /* -- Acid oozes: slow, split when killed, leave caustic muck -- */
  caustic_ooze: { id:"caustic_ooze", name:"Caustic Ooze", family:"beast", lvl:4, hp:50, dmg:[4,9], armor:3, def:18, xp:60,
    speed:1.4, atkRate:0.7, range:0.9, sight:8, big:1.1, sprite:"ooze", splitOnDeath:{ count:2 }, poison:5,
    pal:{ goo:"#7abf4a", glow:"#cfff80", eye:"#163008" }, sounds:"beast", title:"it was a man once" },
  sludge_horror: { id:"sludge_horror", name:"Sludge Horror", family:"beast", lvl:15, hp:150, dmg:[12,20], armor:8, def:44, xp:180,
    speed:1.5, atkRate:0.7, range:1.0, sight:9, big:1.5, sprite:"ooze", splitOnDeath:{ count:2 }, deathBurst:{ radius:2.4, dmg:18, elem:"poison" }, poison:8,
    pal:{ goo:"#5a7a3a", glow:"#a0d060", eye:"#101c08" }, sounds:"beast", title:"the bog's appetite" },
  /* -- Winged imps: small, fast, fling bolts and blink away -- */
  cinder_imp: { id:"cinder_imp", name:"Cinder Imp", family:"demon", lvl:7, hp:48, dmg:[5,10], armor:4, def:26, xp:72,
    speed:2.6, atkRate:0.8, range:8, sight:11, big:0.85, sprite:"imp",
    projectile:{ speed:9, kind:"shardbolt", elem:"fire" }, keepDist:5, teleports:{ cd:5, minDist:4 },
    pal:{ skin:"#b8402a", wing:"#5a1c14", horn:"#2a1208", eye:"#ffd24a" }, sounds:"brute", title:"spat from the breach" },
  hex_imp: { id:"hex_imp", name:"Hex Imp", family:"demon", lvl:14, hp:96, dmg:[9,16], armor:7, def:42, xp:150,
    speed:2.8, atkRate:0.8, range:9, sight:13, big:0.95, sprite:"imp",
    projectile:{ speed:10, kind:"soulbolt", elem:"shadow" }, keepDist:6, teleports:{ cd:4, minDist:5 },
    pal:{ skin:"#7a3a8a", wing:"#341444", horn:"#1c0a24", eye:"#d080ff" }, sounds:"brute", title:"a little curse with wings" },
  /* -- Treants: slow, tanky walking trees that slam and bristle with thorns -- */
  gnarl_treant: { id:"gnarl_treant", name:"Gnarl Treant", family:"beast", lvl:9, hp:170, dmg:[10,18], armor:14, def:30, xp:130,
    speed:1.3, atkRate:0.6, range:1.4, sight:9, big:1.7, sprite:"treant", slam:{ cd:7, radius:2.6, mult:1.4 }, thorns:6,
    pal:{ bark:"#5a4632", wood:"#74604a", leaf:"#3a5a2c", eye:"#d0ff80" }, sounds:"brute", title:"older than the road" },
  blight_treant: { id:"blight_treant", name:"Blight Treant", family:"beast", lvl:17, hp:260, dmg:[15,25], armor:18, def:48, xp:240,
    speed:1.3, atkRate:0.6, range:1.5, sight:10, big:2.0, sprite:"treant", slam:{ cd:6, radius:3.0, mult:1.6 }, thorns:9, deathBurst:{ radius:2.8, dmg:22, elem:"poison" }, poison:6,
    pal:{ bark:"#42402a", wood:"#5a5a38", leaf:"#6a7a30", eye:"#b0ff60" }, sounds:"brute", title:"rotten to the root" },
  /* -- Large axe-wielding demons: heavy melee, charge + smash -- */
  brimstone_brute: { id:"brimstone_brute", name:"Brimstone Brute", family:"axedemon", lvl:13, hp:150, dmg:[12,22], armor:9, def:34, xp:150,
    speed:2.0, atkRate:0.7, range:1.6, sight:14, big:1.9, sprite:"demon", slam:{ cd:7, radius:2.6, mult:1.5 }, charge:{ cd:9, range:8, mult:1.6, speed:9 },
    pal:{ skin:"#9a3a2a", horn:"#3a2a1c", metal:"#8a8e96", eye:"#ff7020" }, sounds:"brute", title:"axe of the pit" },
  ashfiend_reaver: { id:"ashfiend_reaver", name:"Ashfiend Reaver", family:"axedemon", lvl:16, hp:215, dmg:[15,26], armor:11, def:40, xp:245,
    speed:2.1, atkRate:0.75, range:1.7, sight:16, big:2.05, sprite:"demon", slam:{ cd:6, radius:2.8, mult:1.6 }, charge:{ cd:8, range:9, mult:1.8, speed:10 },
    pal:{ skin:"#7a2a22", horn:"#241612", metal:"#9aa0a8", eye:"#ff5020" }, sounds:"brute", title:"the Cleaver" },
  /* -- Flesh Engine: a corpse-machine that hurls undead at the hero -- */
  flesh_engine: { id:"flesh_engine", name:"Flesh Engine Abomination", family:"abomination", lvl:17, hp:360, dmg:[14,24], armor:12, def:30, xp:460,
    speed:1.5, atkRate:0.55, range:1.8, sight:18, big:2.2, sprite:"abom", boss:"mini",
    throwUndead:{ cd:6, range:13, count:1, mult:1.3, radius:2.0, pool:["risen","tomb_husk","drowned_dead","frost_risen"] },
    slam:{ cd:8, radius:2.8, mult:1.4 },
    pal:{ flesh:"#8b6b62", raw:"#7b2524", metal:"#3b332a", bone:"#cdbf95", eye:"#ff6a00" }, sounds:"brute", title:"the Corpse-Hurler" },
  infernal_warlord: { id:"infernal_warlord", name:"Infernal Warlord", family:"axedemon", lvl:20, hp:330, dmg:[20,34], armor:14, def:46, xp:520,
    speed:2.1, atkRate:0.8, range:1.9, sight:20, big:2.3, sprite:"demon", boss:"mini", slam:{ cd:5, radius:3.2, mult:1.8 }, charge:{ cd:7, range:10, mult:2.0, speed:10 }, enrage:0.35,
    pal:{ skin:"#5a1e18", horn:"#1a0e0a", metal:"#b0b4bc", eye:"#ff3010" }, sounds:"boss", title:"Hewer of the Throne" },
  risen: { id:"risen", name:"Risen", family:"undead", lvl:1, hp:16, dmg:[2,5], armor:2, def:20, xp:14,
    speed:1.7, atkRate:0.8, range:0.9, sight:8, sprite:"skeleton",
    pal:{ bone:"#cfc6ad", trim:"#5a4a33", eye:"#7fd0ff" },
    sounds:"bone", flavor:"shambling dead" },
  bone_archer: { id:"bone_archer", name:"Bone Archer", family:"undead", lvl:2, hp:13, dmg:[3,7], armor:1, def:30, xp:18,
    speed:1.6, atkRate:0.7, range:7, sight:10, projectile:{ speed:9, kind:"arrow" }, keepDist:5, sprite:"skeleton",
    pal:{ bone:"#c6bd9e", trim:"#3a4a5a", eye:"#9fe0ff" }, bow:true, sounds:"bone" },
  grave_hound: { id:"grave_hound", name:"Grave Hound", family:"beast", lvl:2, hp:12, dmg:[2,6], armor:1, def:35, xp:16,
    speed:3.4, atkRate:1.4, range:0.9, sight:11, pack:[3,5], sprite:"hound",
    pal:{ fur:"#4a4038", trim:"#2a2018", eye:"#ff6040" }, sounds:"beast" },
  cult_acolyte: { id:"cult_acolyte", name:"Cult Acolyte", family:"cultist", lvl:3, hp:18, dmg:[4,9], armor:2, def:25, xp:24,
    speed:1.9, atkRate:0.6, range:8, sight:11, projectile:{ speed:7, kind:"firebolt", elem:"fire" }, keepDist:6,
    sprite:"robed", pal:{ robe:"#3a2030", trim:"#8a4a20", skin:"#b09078", eye:"#ffaa40" }, sounds:"human" },
  crypt_widow: { id:"crypt_widow", name:"Crypt Widow", family:"insect", lvl:4, hp:15, dmg:[3,7], armor:2, def:40, xp:22,
    speed:3.0, atkRate:1.2, range:0.9, sight:9, pack:[2,4], poison:4, sprite:"spider",
    pal:{ fur:"#2a3024", trim:"#506040", eye:"#b0ff40" }, sounds:"insect" },
  tomb_husk: { id:"tomb_husk", name:"Tomb Husk", family:"undead", lvl:5, hp:46, dmg:[6,13], armor:8, def:15, xp:40,
    speed:1.2, atkRate:0.55, range:1.1, sight:7, big:1.25, sprite:"brute",
    pal:{ skin:"#7a8068", trim:"#3a3528", eye:"#d0ff70" }, sounds:"brute" },
  fallen_blade: { id:"fallen_blade", name:"Fallen Blade", family:"knight", lvl:6, hp:34, dmg:[6,12], armor:6, def:45, xp:42,
    speed:2.3, atkRate:1.0, range:1.0, sight:9, shield:true, block:20, sprite:"knight",
    pal:{ armor:"#4a4e58", trim:"#6a3a28", eye:"#ff5040", skin:"#202024" }, sounds:"metal" },
  /* named elite for quest 2 */
  gravecaller: { id:"gravecaller", name:"Gravecaller Hesh", family:"cultist", lvl:5, hp:120, dmg:[5,11], armor:4, def:30, xp:220,
    speed:2.0, atkRate:0.6, range:8, sight:13, projectile:{ speed:7, kind:"firebolt", elem:"fire" }, keepDist:5,
    summons:{ id:"risen", count:2, cd:9 }, boss:"mini", big:1.2, sprite:"robed",
    pal:{ robe:"#202a3a", trim:"#b08a30", skin:"#9a8068", eye:"#70c0ff" }, sounds:"human",
    title:"Voice of the Hollow Choir" },
  /* region boss */
  morthul: { id:"morthul", name:"Morthul, the Grave-Warden", family:"undead", lvl:8, hp:520, dmg:[10,20], armor:10, def:50, xp:1200,
    speed:2.0, atkRate:0.8, range:1.4, sight:20, boss:"act", big:1.7, sprite:"boss",
    pal:{ bone:"#d8cdb0", trim:"#7a2828", eye:"#ff4030", armor:"#3a3e48" },
    slam:{ cd:7, radius:3, mult:1.4 }, summons:{ id:"risen", count:3, cd:14 }, enrage:0.3,
    sounds:"boss", title:"Keeper of the Sunken Vigil" },
  /* ---- Act expansion: chapel, Blackbough, Greymonastery ---- */
  cult_zealot: { id:"cult_zealot", name:"Cult Zealot", family:"cultist", lvl:5, hp:20, dmg:[4,9], armor:2, def:45, xp:30,
    speed:3.6, atkRate:1.5, range:0.9, sight:11, pack:[2,4], sprite:"robed",
    pal:{ robe:"#4a2030", trim:"#c05030", skin:"#b09078", eye:"#ff6040" }, sounds:"human",
    flavor:"believes hard, runs harder" },
  blight_wasp: { id:"blight_wasp", name:"Blight Wasp", family:"insect", lvl:6, hp:16, dmg:[3,8], armor:1, def:55, xp:28,
    speed:3.8, atkRate:1.4, range:0.9, sight:10, pack:[3,6], poison:5, sprite:"spider",
    pal:{ fur:"#5a5224", trim:"#c0b040", eye:"#ffe040" }, sounds:"insect" },
  fen_stalker: { id:"fen_stalker", name:"Fen Stalker", family:"swamp", lvl:6, hp:42, dmg:[6,12], armor:5, def:30, xp:44,
    speed:2.4, atkRate:0.8, range:1.0, sight:9, poison:6, big:1.15, sprite:"brute",
    pal:{ skin:"#4a6048", trim:"#2a3a28", eye:"#a0ff80" }, sounds:"brute" },
  thorn_shambler: { id:"thorn_shambler", name:"Thorn Shambler", family:"elemental", lvl:7, hp:60, dmg:[7,13], armor:9, def:20, xp:52,
    speed:1.1, atkRate:0.5, range:1.1, sight:7, big:1.25, thorns:5, sprite:"brute",
    pal:{ skin:"#3a4a2a", trim:"#6a8a3a", eye:"#d0ff60" }, sounds:"brute",
    flavor:"hurts to hit" },
  gloom_shade: { id:"gloom_shade", name:"Gloom Shade", family:"demon", lvl:7, hp:30, dmg:[7,14], armor:3, def:60, xp:50,
    speed:2.6, atkRate:1.1, range:0.9, sight:12, teleports:{ cd:5, minDist:4 }, sprite:"robed",
    pal:{ robe:"#26222e", trim:"#56506a", skin:"#16141c", eye:"#c080ff" }, sounds:"metal",
    flavor:"is rarely where it was" },
  /* chapel mini-boss: a healer who keeps his flock standing */
  vicar: { id:"vicar", name:"Vicar Thessaly", family:"cultist", lvl:6, hp:170, dmg:[6,12], armor:5, def:35, xp:340,
    speed:2.0, atkRate:0.6, range:8, sight:14, projectile:{ speed:7, kind:"firebolt", elem:"fire" }, keepDist:5,
    summons:{ id:"cult_zealot", count:2, cd:11 }, heals:{ cd:6, amount:18, radius:7 },
    boss:"mini", big:1.25, sprite:"robed",
    pal:{ robe:"#3a2a44", trim:"#caa84c", skin:"#b09078", eye:"#ffd060" }, sounds:"human",
    title:"Voice of the Hollow Choir" },
  /* act finale: the fallen head of the Greymonastery */
  vellath: { id:"vellath", name:"Vellath, the Unshepherd", family:"demon", lvl:10, hp:760, dmg:[12,24], armor:12, def:60, xp:2600,
    speed:2.2, atkRate:0.85, range:1.5, sight:22, boss:"act", big:1.8, sprite:"boss",
    pal:{ bone:"#d8c8a8", trim:"#3a2a44", eye:"#c080ff", armor:"#4a4452" },
    slam:{ cd:8, radius:3.2, mult:1.5 }, summons:{ id:"gloom_shade", count:2, cd:16 },
    volley:{ cd:6, count:5, spread:0.9 }, enrage:0.3,
    sounds:"boss", title:"Who Closed the Gates from Inside" },

  /* ===================================================================
     THE SUNDERSTONE SAGA — Acts II–VI
     =================================================================== */

  /* ---- ACT I: The Fallen North (frozen, lvl 1–8 — the game's opening) ---- */
  frost_risen: { id:"frost_risen", name:"Frostbound Risen", family:"undead", lvl:1, hp:18, dmg:[2,5], armor:2, def:22, xp:15,
    speed:1.8, atkRate:0.8, range:0.9, sight:9, sprite:"skeleton",
    pal:{ bone:"#cfe0e8", trim:"#4a6878", eye:"#9fe0ff" }, sounds:"bone",
    flavor:"a soldier who still hears the call beneath the mountain" },
  frost_watch_captain: { id:"frost_watch_captain", name:"The Rimebound Captain", title:"Keeper of the Closed Gate",
    family:"undead", lvl:2, hp:500, dmg:[2,4], armor:3, def:24, xp:90,
    speed:1.9, atkRate:.55, range:1.3, sight:24, boss:"mini", big:1.65, sprite:"knight", weapon:"sword", shield:true,
    pal:{ armor:"#486271", steel:"#a7c4cc", trim:"#668798", bone:"#d1dee1", eye:"#a4eaff" }, sounds:"bone",
    slam:{ cd:7, radius:2.5, mult:1.2, windup:1.1, recovery:1.25, color:"#a8e5ff", elem:"cold" },
    flavor:"he closed the gate to save them; the shard made him keep it closed" },
  frost_archer: { id:"frost_archer", name:"Rimebone Archer", family:"undead", lvl:2, hp:14, dmg:[3,7], armor:1, def:30, xp:19,
    speed:1.6, atkRate:0.7, range:7, sight:10, projectile:{ speed:9, kind:"arrow" }, keepDist:5, bow:true, sprite:"skeleton",
    pal:{ bone:"#c0d4dc", trim:"#3a5868", eye:"#bfeaff" }, sounds:"bone" },
  ice_lurker: { id:"ice_lurker", name:"Ice Lurker", family:"beast", lvl:2, hp:13, dmg:[2,6], armor:1, def:35, xp:17,
    speed:3.5, atkRate:1.4, range:0.9, sight:11, pack:[3,5], chillOnHit:1.5, sprite:"hound",
    pal:{ fur:"#8aa0b0", trim:"#3a5060", eye:"#a0f0ff" }, sounds:"beast" },
  shard_thrall: { id:"shard_thrall", name:"Shardtouched Thrall", family:"human", lvl:3, hp:20, dmg:[4,9], armor:2, def:26, xp:26,
    speed:1.9, atkRate:0.6, range:8, sight:11, projectile:{ speed:7, kind:"shardbolt", elem:"fire" }, keepDist:6, sprite:"robed",
    pal:{ robe:"#3a2a30", trim:"#c03828", skin:"#9a8478", eye:"#ff4030" }, sounds:"human",
    flavor:"a shard grows where the heart was" },
  barb_guard: { id:"barb_guard", name:"Reanimated Guardian", family:"barbarian", lvl:5, hp:50, dmg:[7,14], armor:8, def:18, xp:44,
    speed:1.6, atkRate:0.55, range:1.2, sight:8, big:1.35, sprite:"brute",
    pal:{ skin:"#9ab0bc", trim:"#5a3a2a", eye:"#9fe0ff" }, sounds:"brute",
    flavor:"sworn to a mountain that no longer stands" },
  korvath: { id:"korvath", name:"Korvath, the Oathbreaker", family:"barbarian", lvl:8, hp:3700, dmg:[50,95], armor:10, def:40, xp:1300,
    speed:2.0, atkRate:0.8, range:1.8, sight:22, boss:"act", big:1.9, sprite:"ironlord", weapon:"none",
    pal:{ bone:"#c8c1ad", steel:"#8a8a90", iron:"#16161c", eye:"#ff8a24", fur:"#070707", armor:"#16161c", trim:"#34343e" },
    slam:{ cd:7, radius:3.0, mult:1.4 }, voice:{ pitch:80, formant:560, rate:6 },
    aggroLines:["Get the children down!","Hold the gate until dawn!","They’re coming through again!"],
    phases:[ { at:0.5, msg:["THE SILENT CHOIR ESCAPES","Two Embershards stolen · One still in Korvath’s chest"], set:{ speedMul:1.3, atkMul:1.3, dmgMul:1.3, tint:"#ff5040", summons:{ id:"barb_guard", count:2, cd:13 } } } ],
    sounds:"boss", title:"He Still Defends the Mountain" },
  /* ---- the beacons that seal Korvath's temple (quest q8b) ---- */
  beacon: { id:"beacon", name:"Oathsworn Beacon", family:"construct", lvl:9, hp:170, dmg:[0,0], armor:8, def:0, xp:140,
    speed:0, atkRate:0, range:0, sight:0, big:1, stationary:true, sprite:"beacon",
    beaconSpawn:{ cd:4.5, pool:["frost_risen","frost_archer","ice_lurker"], count:1, max:4 },
    pal:{ stone:"#3a4448", rune:"#9fe0ff", eye:"#9fe0ff" }, sounds:"metal",
    flavor:"a rune-stone drinking the dead awake" },
  /* ---- the Oathsworn Three: Korvath's zombie honor guard (mini-bosses) ---- */
  barb_axe: { id:"barb_axe", name:"Brokkar, the Hurler", family:"undead", oathBeacon:"watch_beacon", lvl:11, hp:180, dmg:[11,19], armor:8, def:48, xp:420,
    speed:2.2, atkRate:0.8, range:9, sight:18, projectile:{ speed:11, kind:"axe" }, keepDist:5,
    volley:{ cd:6, count:3, spread:0.45 }, boss:"mini", big:1.5, sprite:"brute", weapon:"axe",
    pal:{ skin:"#8a948c", armor:"#474b46", trim:"#5a3a2a", eye:"#9fe0ff" }, sounds:"brute",
    voice:{ pitch:84, formant:580, rate:6 }, aggroLines:["Catch."],
    title:"First of the Oathsworn" },
  barb_pole: { id:"barb_pole", name:"Vandil, the Skyfallen", family:"undead", oathBeacon:"burial_beacon", lvl:11, hp:200, dmg:[12,21], armor:9, def:48, xp:420,
    speed:2.4, atkRate:0.85, range:1.7, sight:18, leap:{ cd:6, range:8, radius:2.4, mult:1.7 }, boss:"mini", big:1.55, sprite:"brute", weapon:"spear",
    pal:{ skin:"#88908a", armor:"#4c4842", trim:"#3a4a3a", eye:"#9fe0ff" }, sounds:"brute",
    voice:{ pitch:90, formant:610, rate:6 }, aggroLines:["Look up."],
    title:"Second of the Oathsworn" },
  barb_sword: { id:"barb_sword", name:"Sigrun, the Stormcleaver", family:"undead", oathBeacon:"quarry_beacon", lvl:11, hp:235, dmg:[13,23], armor:10, def:48, xp:460,
    speed:2.1, atkRate:0.8, range:1.8, sight:18, whirl:{ cd:7, dur:2.4, tick:0.3, mult:0.7, radius:2.3 }, boss:"mini", big:1.65, sprite:"brute", weapon:"sword",
    pal:{ skin:"#8a8f88", armor:"#52504a", trim:"#5a3a2a", eye:"#9fe0ff" }, sounds:"brute",
    voice:{ pitch:78, formant:540, rate:5.5 }, aggroLines:["Stand still. It's faster that way."],
    title:"Third of the Oathsworn" },

  /* ---- ACT II: The Weeping Marsh (swamp, lvl 11–14) ---- */
  drowned_dead: { id:"drowned_dead", name:"The Drowned", family:"undead", lvl:11, hp:52, dmg:[9,17], armor:6, def:35, xp:78,
    speed:1.6, atkRate:0.8, range:1.0, sight:9, sprite:"skeleton",
    pal:{ bone:"#8aa088", trim:"#2a4038", eye:"#a0ffd0" }, sounds:"bone",
    flavor:"walked calmly into the swamp, and calmly back out" },
  bog_bloat: { id:"bog_bloat", name:"Bog Bloat", family:"swampdemon", lvl:12, hp:70, dmg:[8,14], armor:5, def:20, xp:96,
    speed:1.3, atkRate:0.5, range:1.1, sight:8, big:1.35, poison:6, sprite:"brute",
    pal:{ skin:"#5a6a42", trim:"#3a4828", eye:"#c0ff60" }, sounds:"brute",
    deathBurst:{ radius:2.6, dmg:30, elem:"poison" }, flavor:"do not be standing near it when it bursts" },
  silent_cultist: { id:"silent_cultist", name:"Silent Choirman", family:"cultist", lvl:12, hp:44, dmg:[8,14], armor:5, def:45, xp:88,
    speed:2.0, atkRate:0.6, range:8, sight:12, projectile:{ speed:8, kind:"shardbolt", elem:"cold" }, keepDist:6, sprite:"robed",
    pal:{ robe:"#26303a", trim:"#7088a0", skin:"#7a8a88", eye:"#a0d8ff" }, sounds:"human", pack:[2,3],
    flavor:"its mouth is sewn, yet you hear it singing" },
  marsh_wretch: { id:"marsh_wretch", name:"Marsh Wretch", family:"beast", lvl:12, hp:34, dmg:[8,15], armor:3, def:55, xp:70,
    speed:4.2, atkRate:1.6, range:0.9, sight:12, pack:[3,6], poison:3, sprite:"spider",
    pal:{ fur:"#3a4a2e", trim:"#6a8040", eye:"#c0ff60" }, sounds:"insect" },
  lure_child: { id:"lure_child", name:"Hollow Child", family:"demon", lvl:13, hp:24, dmg:[10,18], armor:2, def:65, xp:80,
    speed:3.4, atkRate:1.1, range:0.9, sight:13, teleports:{ cd:4, minDist:3 }, summons:{ id:"marsh_wretch", count:2, cd:9 },
    big:0.8, sprite:"robed", pal:{ robe:"#2a2a34", trim:"#506078", skin:"#aab0bc", eye:"#d0e8ff" }, sounds:"human",
    flavor:"it asks you to follow. do not." },
  /* ---- the Choir's ritual sites (quests q10/q11): stationary, beacon-like; vomit the Quieted until torn down ---- */
  quieting_ritual: { id:"quieting_ritual", name:"Quieting Ritual Site", family:"construct", lvl:12, hp:560, dmg:[0,0], armor:8, def:0, xp:560,
    speed:0, atkRate:0, range:0, sight:0, big:1.2, stationary:true, sprite:"beacon",
    beaconSpawn:{ cd:5, pool:["drowned_dead","silent_cultist","bog_bloat"], count:1, max:4 },
    pal:{ stone:"#33403a", rune:"#a0ffd0", eye:"#a0ffd0" }, sounds:"metal",
    flavor:"a circle of sewn-shut mouths, singing the marsh to sleep" },
  drowned_ritual: { id:"drowned_ritual", name:"Drowned Ritual Heart", family:"construct", lvl:13, hp:680, dmg:[0,0], armor:10, def:0, xp:680,
    speed:0, atkRate:0, range:0, sight:0, big:1.25, stationary:true, sprite:"beacon",
    beaconSpawn:{ cd:4.5, pool:["drowned_dead","silent_cultist"], count:1, max:5 },
    pal:{ stone:"#2a3640", rune:"#9fe0ff", eye:"#9fe0ff" }, sounds:"metal",
    flavor:"a knot of the drowned, knitting a door out of the dead" },
  /* ---- High Choirmaster: rises when the drowned ritual is shattered (quest q11) ---- */
  choirmaster: { id:"choirmaster", name:"Vorthel, the High Choirmaster", family:"cultist", lvl:13, hp:1150, dmg:[16,27], armor:12, def:50, xp:3000,
    speed:1.9, atkRate:0.8, range:9, sight:24, projectile:{ speed:9, kind:"soulbolt", elem:"shadow" }, keepDist:7,
    boss:"mini", big:1.7, sprite:"robed",
    pal:{ robe:"#241f2e", trim:"#8a5ad0", skin:"#9a94a8", eye:"#c080ff" },
    summons:{ id:["drowned_dead","silent_cultist"], count:3, cd:8 },
    detonateAllies:{ cd:9, range:11, radius:2.6, mult:1.5 },
    meteorRain:{ cd:12, count:5, radius:2.2, mult:1.4, warn:1.35, spread:5.5, range:20 },
    enrage:0.3, sounds:"human", voice:{ pitch:96, formant:640, rate:5 },
    aggroLines:["Your ferryman’s brother asked too many questions.","His memories are on their way to the king.","Kneel. Be quiet. It is the only mercy left."],
    title:"Voice of the Silent Choir" },
  /* ===== OPTIONAL SIDE-QUEST ENEMIES (Acts I–III) ===== */
  /* Act I — Shardpeak / Deepfreeze */
  shard_sentinel: { id:"shard_sentinel", name:"Shard Sentinel", family:"undead", lvl:3, hp:28, dmg:[4,9], armor:3, def:32, xp:35,
    speed:2.0, atkRate:0.8, range:1.0, sight:10, sprite:"skeleton", pal:{ bone:"#d0dfe8", trim:"#5a7a88", eye:"#7fd8ff" }, sounds:"bone" },
  rimebound_guardian: { id:"rimebound_guardian", name:"Rimebound Guardian", family:"undead", lvl:4, hp:52, dmg:[6,13], armor:6, def:28, xp:65,
    speed:1.8, atkRate:0.65, range:1.3, sight:10, big:1.2, sprite:"brute", pal:{ skin:"#a0bcc8", armor:"#4a6878", trim:"#4a6878", eye:"#a0f0ff" }, sounds:"brute", chillOnHit:1 },
  shatter_wasp: { id:"shatter_wasp", name:"Shatter Wasp", family:"insect", lvl:3, hp:18, dmg:[4,8], armor:1, def:48, xp:32,
    speed:3.6, atkRate:1.3, range:0.9, sight:10, pack:[3,5], sprite:"spider", pal:{ fur:"#6a8aa8", trim:"#3a5a80", eye:"#9fe8ff" }, sounds:"insect" },
  glacial_crawler: { id:"glacial_crawler", name:"Glacial Crawler", family:"beast", lvl:4, hp:60, dmg:[7,14], armor:7, def:25, xp:72,
    speed:2.8, atkRate:0.9, range:1.1, sight:10, big:1.15, sprite:"brute", pal:{ skin:"#8aa8c0", armor:"#4a6080", trim:"#4a6080", eye:"#bfeeff" }, sounds:"brute" },
  hoarfang: { id:"hoarfang", name:"Hoarfang, the Spring's Keeper", family:"beast", lvl:6, hp:460, dmg:[11,19], armor:10, def:34, xp:760,
    speed:1.5, atkRate:0.7, range:1.5, sight:16, big:2.0, sprite:"grizzly", boss:"mini", chillOnHit:1,
    slam:{ cd:6, radius:3.0, mult:1.5 }, summons:{ id:"frost_risen", count:2, cd:11 }, deathBurst:{ radius:3.2, dmg:24, elem:"cold" },
    pal:{ fur:"#bfe0ef", skin:"#bfe0ef", armor:"#3f6378", trim:"#7fc8e8", eye:"#dffaff" }, sounds:"beast",
    aggroLines:["The warmth was a lie. There is only the deep cold now.","Be still. Be ice."],
    title:"the cold that swallowed the spring" },
  /* Act II — Hollow Reeds / Spawn Pools */
  song_thrall: { id:"song_thrall", name:"Song Thrall", family:"cultist", lvl:11, hp:38, dmg:[7,13], armor:4, def:50, xp:82,
    speed:2.2, atkRate:0.6, range:8, sight:11, projectile:{ speed:8, kind:"shardbolt", elem:"cold" }, keepDist:6, sprite:"robed", pal:{ robe:"#2a3a3e", trim:"#5a7a88", skin:"#8a9a9a", eye:"#8ac8ff" }, sounds:"human", pack:[2,3] },
  choir_herald: { id:"choir_herald", name:"Choir Herald", family:"cultist", lvl:12, hp:240, dmg:[10,18], armor:7, def:48, xp:400,
    speed:1.9, atkRate:0.7, range:9, sight:14, projectile:{ speed:9, kind:"soulbolt", elem:"shadow" }, keepDist:6, big:1.35, sprite:"robed", boss:"mini",
    summons:{ id:"song_thrall", count:2, cd:11 }, pal:{ robe:"#1a1a28", trim:"#9080c8", skin:"#9a94a8", eye:"#b89dff" }, sounds:"human", title:"a high singer of the Choir" },
  marsh_larvae: { id:"marsh_larvae", name:"Marsh Larvae", family:"insect", lvl:11, hp:28, dmg:[6,12], armor:3, def:60, xp:68,
    speed:3.6, atkRate:1.5, range:0.9, sight:10, pack:[3,5], poison:3, sprite:"spider", pal:{ fur:"#4a5a3a", trim:"#8aa060", eye:"#d0ff70" }, sounds:"insect" },
  brood_mother: { id:"brood_mother", name:"The Brood Mother", family:"swampdemon", lvl:13, hp:560, dmg:[12,22], armor:8, def:42, xp:1200,
    speed:1.6, atkRate:0.75, range:1.4, sight:16, big:2.0, sprite:"boss", boss:"mini", poison:6,
    summons:{ id:"marsh_larvae", count:3, cd:9 }, slam:{ cd:7, radius:2.8, mult:1.4 },
    pal:{ bone:"#6a7a5a", trim:"#3a4828", eye:"#c0ff60", armor:"#4a5a38" }, sounds:"beast",
    aggroLines:["My children are legion.","You cannot kill what the marsh keeps making."], title:"the Choir's garden" },
  /* Act III — Shard Flats / Tomb of the Chained */
  shard_construct: { id:"shard_construct", name:"Shard Construct", family:"construct", lvl:15, hp:108, dmg:[13,21], armor:16, def:48, xp:140,
    speed:1.6, atkRate:0.65, range:1.2, sight:10, big:1.2, sprite:"golem", pal:{ bone:"#a89a4a", boneDark:"#6a5420", eye:"#ff4030" }, sounds:"metal" },
  crystal_marauder: { id:"crystal_marauder", name:"Crystal Marauder", family:"construct", lvl:16, hp:92, dmg:[15,23], armor:12, def:52, xp:165,
    speed:2.4, atkRate:1.0, range:1.0, sight:11, sprite:"brute", pal:{ skin:"#c0a050", armor:"#7a5a20", trim:"#7a5a20", eye:"#ffd040" }, sounds:"metal" },
  gilded_thrall: { id:"gilded_thrall", name:"Gilded Thrall", family:"undead", lvl:15, hp:78, dmg:[12,19], armor:14, def:42, xp:120,
    speed:1.8, atkRate:0.75, range:1.1, sight:8, sprite:"knight", pal:{ armor:"#d0a850", trim:"#8a6a20", eye:"#ff6030", skin:"#4a3820" }, sounds:"bone" },
  prisoned_shade: { id:"prisoned_shade", name:"Prisoned Shade", family:"demon", lvl:16, hp:64, dmg:[14,24], armor:6, def:58, xp:145,
    speed:2.6, atkRate:1.1, range:8, sight:13, projectile:{ speed:9, kind:"soulbolt", elem:"shadow" }, keepDist:6, teleports:{ cd:5, minDist:4 }, sprite:"robed", pal:{ robe:"#2a1a10", trim:"#c0a050", skin:"#3a2820", eye:"#ffd040" }, sounds:"human" },
  chained_sovereign: { id:"chained_sovereign", name:"The Chained Sovereign", family:"undead", lvl:17, hp:1150, dmg:[18,30], armor:16, def:54, xp:3000,
    speed:1.7, atkRate:0.8, range:1.5, sight:22, big:2.0, sprite:"boss", boss:"mini",
    summons:{ id:["soul_chained","gilded_thrall"], count:2, cd:10 }, slam:{ cd:6, radius:3.0, mult:1.5 }, enrage:0.3,
    pal:{ bone:"#e8d880", trim:"#8a6a20", eye:"#ff9040", armor:"#c0a850" }, sounds:"bone",
    aggroLines:["I remember being worshipped.","This tomb was meant to hold a god."], title:"who remembers being a god" },

  mire_mother: { id:"mire_mother", name:"The Mire Mother", family:"swampdemon", lvl:14, hp:6200, dmg:[90,150], armor:14, def:40, xp:5200,
    speed:1.3, atkRate:0.7, range:1.8, sight:24, boss:"act", big:2.4, sprite:"boss",
    pal:{ bone:"#6a7a52", trim:"#2a3820", eye:"#c0ff60", armor:"#3a4a30" },
    slam:{ cd:6, radius:3.6, mult:1.4 }, summons:{ id:["drowned_dead","bog_bloat"], count:3, cd:12 }, poison:8,
    voice:{ pitch:70, formant:480, rate:4.5 },
    aggroLines:["All my children came home to me.","Little Tom. You can stop swimming now.","They took his home. They left me his voice."],
    phases:[ { at:0.55, msg:["THE MIRE MOTHER SPLITS","the shard in her breast blazes"], set:{ atkMul:1.25, dmgMul:1.2, tint:"#ff5040", summons:{ id:["drowned_dead","bog_bloat","marsh_wretch"], count:4, cd:10 } } },
             { at:0.25, msg:["SHE WILL NOT LET GO","the marsh rises with her"], set:{ speedMul:1.3, atkMul:1.3, slam:{ cd:4, radius:4, mult:1.6 } } } ],
    deathBurst:{ radius:3.5, dmg:60, elem:"poison" },
    sounds:"boss", title:"She Holds a Shard Behind Her Ribs" },

  /* ---- ACT III: The City Beneath the Sand (desert, lvl 14–17) ---- */
  tomb_guard: { id:"tomb_guard", name:"Tomb Sentinel", family:"undead", lvl:14, hp:64, dmg:[11,20], armor:10, def:40, xp:108,
    speed:1.7, atkRate:0.7, range:1.1, sight:9, shield:true, block:25, sprite:"knight",
    pal:{ armor:"#8a7440", trim:"#caa84c", eye:"#ffd060", skin:"#3a2e1a" }, sounds:"metal",
    flavor:"guards a king who should have stayed buried" },
  sand_raider: { id:"sand_raider", name:"Dune Raider", family:"desert", lvl:14, hp:42, dmg:[10,18], armor:5, def:55, xp:92,
    speed:3.6, atkRate:1.4, range:0.9, sight:11, pack:[3,5], sprite:"robed",
    pal:{ robe:"#9a7c4a", trim:"#5a3a22", skin:"#a8825a", eye:"#ffce70" }, sounds:"human" },
  soul_chained: { id:"soul_chained", name:"Chained Soul", family:"undead", lvl:15, hp:46, dmg:[10,16], armor:4, def:50, xp:104,
    speed:1.9, atkRate:0.6, range:9, sight:13, projectile:{ speed:8, kind:"shardbolt", elem:"light" }, keepDist:6, sprite:"robed",
    pal:{ robe:"#3a2e1a", trim:"#caa84c", skin:"#d8c89a", eye:"#fff080" }, sounds:"human",
    flavor:"a soul welded into the city's machinery" },
  gilt_construct: { id:"gilt_construct", name:"Gilded Construct", family:"construct", lvl:16, hp:130, dmg:[14,24], armor:18, def:25, xp:150,
    speed:1.4, atkRate:0.5, range:1.3, sight:9, big:1.45, resAll:25, sprite:"brute",
    pal:{ skin:"#b89a4a", trim:"#6a5420", eye:"#ff4030" }, sounds:"metal",
    flavor:"Sunderstone light hums in its joints" },
  dune_shade: { id:"dune_shade", name:"Dune Shade", family:"demon", lvl:16, hp:48, dmg:[12,22], armor:4, def:65, xp:130,
    speed:2.8, atkRate:1.1, range:0.9, sight:13, teleports:{ cd:4, minDist:4 }, sprite:"robed",
    pal:{ robe:"#2e2820", trim:"#8a7040", skin:"#1a160e", eye:"#ffce70" }, sounds:"metal" },
  azram: { id:"azram", name:"Azram the Gilded", family:"undead", lvl:17, hp:5500, dmg:[100,170], armor:18, def:55, xp:7600,
    speed:1.9, atkRate:0.8, range:1.6, sight:26, boss:"act", big:2.0, sprite:"boss",
    pal:{ bone:"#e0c870", trim:"#8a6a20", eye:"#ff4030", armor:"#b89a4a" },
    slam:{ cd:7, radius:3.2, mult:1.4 }, summons:{ id:["sand_raider","tomb_guard"], count:3, cd:12 },
    voice:{ pitch:100, formant:680, rate:6 },
    aggroLines:["Leave my city. Hurry, before they make me fight.","I opened your door! Let me go!","Break the chain! Here, through my heart!"],
    phases:[ { at:0.6, msg:["AZRAM TEARS OPEN THE PAST","portals to older battlefields gape"], set:{ atkMul:1.2, dmgMul:1.2, tint:"#ffce70", summons:{ id:["frost_risen","drowned_dead","sand_raider"], count:4, cd:9 } } },
             { at:0.3, msg:["THE GILDED KING WILL NOT FALL","gold runs molten"], set:{ speedMul:1.25, atkMul:1.3, slam:{ cd:5, radius:3.6, mult:1.6 } } } ],
    sounds:"boss", title:"The Undying King of Khal-Zahir" },

  /* ---- ACT IV: The Shattered Cathedral (gothic, lvl 17–20) ---- */
  hollow_knight: { id:"hollow_knight", name:"Hollow Sentinel", family:"knight", lvl:17, hp:90, dmg:[15,26], armor:14, def:55, xp:150,
    speed:2.2, atkRate:1.0, range:1.1, sight:10, shield:true, block:30, sprite:"knight",
    pal:{ armor:"#4a4658", trim:"#7060a0", eye:"#c080ff", skin:"#1a1820" }, sounds:"metal" },
  choir_priest: { id:"choir_priest", name:"Choir Hierophant", family:"cultist", lvl:18, hp:70, dmg:[12,20], armor:6, def:50, xp:170,
    speed:1.9, atkRate:0.6, range:9, sight:13, projectile:{ speed:8, kind:"shardbolt", elem:"fire" }, keepDist:6,
    heals:{ cd:7, amount:30, radius:8 }, sprite:"robed",
    pal:{ robe:"#2a2436", trim:"#a060d0", skin:"#9a8aa0", eye:"#d0a0ff" }, sounds:"human",
    flavor:"a Silent Choirman who found his terrible voice" },
  soul_eater: { id:"soul_eater", name:"Soul Reaver", family:"demon", lvl:18, hp:56, dmg:[14,24], armor:5, def:70, xp:160,
    speed:3.6, atkRate:1.5, range:0.9, sight:13, pack:[2,4], lifeOnHit:true, sprite:"hound",
    pal:{ fur:"#3a2e44", trim:"#6040a0", eye:"#d080ff" }, sounds:"beast" },
  memory_wraith: { id:"memory_wraith", name:"Memory Revenant", family:"demon", lvl:19, hp:62, dmg:[15,25], armor:4, def:75, xp:175,
    speed:2.6, atkRate:1.0, range:0.9, sight:14, teleports:{ cd:4, minDist:4 }, sprite:"robed",
    pal:{ robe:"#26222e", trim:"#7868a0", skin:"#16141c", eye:"#d0c0ff" }, sounds:"metal",
    flavor:"wears a face you almost recognize" },
  phantom_lancer: {id:'phantom_lancer',name:'Phantom Lancer',family:'knight',lvl:19,hp:76,dmg:[16,27],armor:9,def:56,xp:170,
    speed:2.8,atkRate:1,range:1.6,sight:14,sprite:'knight',pal:{armor:'#3d526a',eye:'#73f5df'},sounds:'metal'},
  fallen_standard: {id:'fallen_standard',name:'Fallen Standard-Bearer',family:'knight',lvl:19,hp:86,dmg:[12,21],armor:10,def:52,xp:175,
    speed:1.9,atkRate:.8,range:1.4,sight:13,sprite:'knight',pal:{armor:'#554448',eye:'#ffc481'},sounds:'metal'},
  bell_colossus: {id:'bell_colossus',name:'Bell Colossus',family:'construct',lvl:20,hp:166,dmg:[19,29],armor:18,def:62,xp:265,
    speed:1.8,atkRate:.7,range:1.45,sight:12,big:1.45,sprite:'golem',pal:{bone:'#af7542',boneDark:'#452d28',eye:'#ffbf54'},sounds:'metal',
    flavor:'The first toll cracks the stones beneath it. The second rolls outward.'},
  glass_widow: {id:'glass_widow',name:'Glass Widow',family:'insect',lvl:19,hp:96,dmg:[15,24],armor:7,def:74,xp:215,
    speed:3.1,atkRate:1.1,range:1,sight:14,big:1.22,sprite:'spider',pal:{fur:'#532a61',trim:'#61e6de',eye:'#ff63af'},sounds:'insect',
    flavor:'It spins a cross of light from the shattered windows. Stand between the rays.'},
  empty_archangel: { id:"empty_archangel", name:"The Empty Archangel", family:"demon", lvl:18, hp:7100, dmg:[90,150], armor:14, def:60, xp:5400,
    speed:2.4, atkRate:0.9, range:1.6, sight:24, boss:"mini", big:2.0, sprite:"boss",
    pal:{ bone:"#e8e4d0", trim:"#9088b0", eye:"#c080ff", armor:"#c8c4b8" },
    volley:{ cd:5, count:5, spread:0.8 }, slam:{ cd:8, radius:3, mult:1.4 },
    voice:{ pitch:150, formant:1000, rate:7 },
    aggroLines:["I remember being trusted.","This armor is all that is left of her.","I have her voice. I do not have her mercy."],
    phases:[ { at:0.5, msg:["THE FALSE ANGEL UNFOLDS","Sunderstone light pours from the seams"], set:{ atkMul:1.3, dmgMul:1.2, tint:"#c080ff", volley:{ cd:3.5, count:7, spread:1.1 } } } ],
    sounds:"boss", title:"The Warden's Voice, and Nothing Else" },
  malthoron: { id:"malthoron", name:"Malthoron, the Hollow King", family:"demon", lvl:20, hp:8000, dmg:[120,200], armor:20, def:60, xp:11000,
    speed:2.0, atkRate:0.85, range:1.7, sight:26, boss:"act", big:2.1, sprite:"boss",
    pal:{ bone:"#3a3440", trim:"#8a7440", eye:"#c080ff", armor:"#5a5260" },
    slam:{ cd:7, radius:3.4, mult:1.5 }, voice:{ pitch:88, formant:600, rate:5.5 },
    aggroLines:["Can you hear it? A world without a single cry of pain.","Vethriss promised me the last word.","One more life. Then the world goes quiet."],
    phases:[ { at:0.66, msg:["MALTHORON SHEDS HIS PLATE","beneath the armor — nothing"], set:{ speedMul:1.2, atkMul:1.2, tint:"#7050a0", pal:{ armor:"#2a2230" }, summons:{ id:["hollow_knight"], count:2, cd:13 } } },
             { at:0.33, msg:["THE HOLLOW KING UNMADE","only swirling dark and screaming souls"], set:{ speedMul:1.3, atkMul:1.35, dmgMul:1.25, scale:1.1, weapon:"none", sprite:"wraith", pal:{ bone:"#1a1620", armor:"#1a1620" }, slam:{ cd:5, radius:4, mult:1.7 }, volley:{ cd:5, count:6, spread:1.0 } } } ],
    sounds:"boss", title:"A Warlord Who Surrendered His Soul" },

  /* ---- ACT V: The Throne of Cinders (hell, lvl 20–25) ---- */
  // The three hosts. Each of their leaders occupies one authored post, never
  // a random encounter slot. The older bestiary remains available in the editor.
  ironhorn:{id:"ironhorn",name:"Ironhorn",family:"hellspawn",faction:"ash_legion",lvl:21,hp:205,dmg:[14,22],armor:20,def:40,xp:260,
    speed:2.45,atkRate:.78,range:1.25,sight:12,big:1.35,sprite:"hound",sounds:"beast",role:"charger",
    flavor:"A missed charge leaves the ram on its knees."},
  brand_scribe:{id:"brand_scribe",name:"Brand Scribe",family:"hellspawn",faction:"ash_legion",lvl:22,hp:143,dmg:[11,18],armor:8,def:55,xp:250,
    speed:2.6,atkRate:.63,range:10,sight:13,keepDist:7,projectile:{speed:8,kind:"firebolt",elem:"fire"},sprite:"robed",sounds:"metal",role:"caster",
    flavor:"Its brands close like a book. Step through the first line as it burns out."},
  ash_jackal:{id:"ash_jackal",name:"Scoria Jackal",family:"hellspawn",faction:"cinder_brood",lvl:21,hp:118,dmg:[9,15],armor:8,def:62,xp:180,
    speed:4.2,atkRate:1.18,range:.95,sight:12,sprite:"hound",sounds:"beast",role:"flanker",meleeElem:"fire",
    flavor:"It circles the pack’s prey and springs at the last place it saw you."},
  gorewing:{id:"gorewing",name:"Gorewing",family:"hellspawn",faction:"cinder_brood",lvl:22,hp:192,dmg:[13,20],armor:12,def:50,xp:245,
    speed:2.85,atkRate:.83,range:1.3,sight:12,big:1.15,sprite:"gargoyle",sounds:"beast",role:"hunter",
    flavor:"Its burning breath sweeps from wing to wing."},
  marrow_eel:{id:"marrow_eel",name:"Marrow Eel",family:"undead",faction:"ashen_dead",lvl:23,hp:195,dmg:[13,21],armor:15,def:54,xp:290,
    speed:2.75,atkRate:.95,range:1.45,sight:12,big:1.2,sprite:"serpent",sounds:"bone",role:"burrower",
    flavor:"Three sets of teeth run under the ash in a straight line."},
  pallbearer:{id:"pallbearer",name:"Pallbearer",family:"undead",faction:"ashen_dead",lvl:23,hp:148,dmg:[10,17],armor:12,def:55,xp:285,
    speed:2.3,atkRate:.6,range:9,sight:12,keepDist:6,projectile:{speed:7,kind:"soulbolt",elem:"shadow"},sprite:"wraith",sounds:"bone",role:"support",
    flavor:"Break its procession before the dead carry each other back to health."},
  kiln_beetle:{id:"kiln_beetle",name:"Kiln Beetle",family:"hellspawn",faction:"cinder_brood",lvl:22,hp:178,dmg:[12,20],armor:21,def:48,xp:250,
    speed:2.3,atkRate:.77,range:1.35,sight:12,big:1.15,sprite:"spider",sounds:"insect",role:"artillery",meleeElem:"fire",
    flavor:"Its hot shell spits molten slag. Lead its brood into the blast."},
  gilt_dancer:{id:"gilt_dancer",name:"Gilt Dancer",family:"hellspawn",faction:"ash_legion",lvl:24,hp:167,dmg:[14,21],armor:10,def:60,xp:330,
    speed:3.85,atkRate:.94,range:1.25,sight:12,sprite:"demon",sounds:"metal",role:"duelist",
    flavor:"She dances through you and wheels to cut her way back. Step to the side."},
  crown_warden:{id:"crown_warden",name:"Crown Warden",family:"undead",faction:"ash_legion",lvl:25,hp:235,dmg:[16,23],armor:21,def:57,xp:380,
    speed:2.25,atkRate:.75,range:1.45,sight:13,big:1.23,sprite:"knight",sounds:"metal",role:"defender",
    flavor:"It gives its protection to the Legion. Step inside the ring and strike the Warden to break it."},
  kiln_tyrant:{id:"kiln_tyrant",name:"Kharos, the Kiln Tyrant",family:"hellspawn",faction:"ash_legion",lvl:22,hp:3100,dmg:[27,42],armor:30,def:58,xp:2650,
    speed:2.25,atkRate:.72,range:1.7,sight:14,big:1.95,sprite:"brute",boss:"mini",sounds:"boss",role:"siege",title:"Heart of the Bastion",
    aggroLines:["Feed the grate. Leave the names on the floor."]},
  tithe_keeper:{id:"tithe_keeper",name:"Ossian, the Tithe Keeper",family:"undead",faction:"ashen_dead",lvl:23,hp:3150,dmg:[24,37],armor:20,def:64,xp:3000,
    speed:2.8,atkRate:.68,range:10,sight:14,keepDist:7,projectile:{speed:8,kind:"soulbolt",elem:"shadow"},big:1.65,sprite:"wraith",boss:"mini",sounds:"boss",role:"collector",title:"Ferryman of the Damned",
    aggroLines:["One breath to cross. All the rest to come back."]},
  mask_weaver:{id:"mask_weaver",name:"Irix, Mother of Masks",family:"hellspawn",faction:"ashen_dead",lvl:24,hp:3500,dmg:[26,40],armor:22,def:68,xp:3650,
    speed:3.05,atkRate:.82,range:1.6,sight:15,big:1.7,sprite:"demon",boss:"mini",sounds:"boss",role:"trickster",title:"Keeper of the Stolen Faces",
    aggroLines:["You’ve brought me the one face I lack."]},
  ash_fiend: { id:"ash_fiend", faction:"ash_legion", name:"Ash Fiend", family:"hellspawn", lvl:21, hp:84, dmg:[18,30], armor:10, def:50, xp:200,
    speed:2.4, atkRate:1.0, range:1.0, sight:10, sprite:"brute",
    pal:{ skin:"#5a2a22", trim:"#8a3020", eye:"#ff6030" }, sounds:"brute" },
  cinder_hound: { id:"cinder_hound", faction:"cinder_brood", name:"Cinder Hound", family:"hellspawn", lvl:21, hp:54, dmg:[16,26], armor:6, def:65, xp:180,
    speed:4.4, atkRate:1.6, range:0.9, sight:13, pack:[3,5], sprite:"hound",
    pal:{ fur:"#4a221c", trim:"#a03820", eye:"#ff8030" }, sounds:"beast" },
  impaler: { id:"impaler", faction:"ash_legion", name:"Cinder Impaler", family:"hellspawn", lvl:22, hp:66, dmg:[18,28], armor:7, def:55, xp:200,
    speed:1.9, atkRate:0.6, range:10, sight:14, projectile:{ speed:11, kind:"shardbolt", elem:"fire" }, keepDist:7, sprite:"robed",
    pal:{ robe:"#3a1a16", trim:"#c04020", skin:"#6a2a20", eye:"#ff6030" }, sounds:"metal" },
  pit_brute: { id:"pit_brute", faction:"cinder_brood", name:"Pit Brute", family:"hellspawn", lvl:23, hp:200, dmg:[24,38], armor:20, def:30, xp:300,
    speed:1.5, atkRate:0.5, range:1.4, sight:9, big:1.7, sprite:"brute",
    pal:{ skin:"#6a2820", trim:"#3a1410", eye:"#ff5020" }, sounds:"brute",
    slam:{ cd:9, radius:2.8, mult:1.3 } },
  wretch_lord: { id:"wretch_lord", faction:"cinder_brood", name:"Wretch Lord", family:"hellspawn", lvl:23, hp:120, dmg:[16,26], armor:10, def:55, xp:300,
    speed:1.9, atkRate:0.6, range:9, sight:14, projectile:{ speed:9, kind:"shardbolt", elem:"fire" }, keepDist:6,
    summons:{ id:["ash_fiend","cinder_hound"], count:2, cd:11 }, big:1.3, sprite:"robed",
    pal:{ robe:"#3a1812", trim:"#c06020", skin:"#5a2418", eye:"#ffa030" }, sounds:"human" },
  /* the mastermind — three phases */
  vethriss: { id:"vethriss", name:"Vethriss, the Veiled Lord", family:"hellspawn", lvl:25, hp:11500, dmg:[140,230], armor:22, def:70, xp:20000,
    speed:2.2, atkRate:0.9, range:1.6, sight:30, boss:"act", big:2.0, sprite:"boss",
    pal:{ bone:"#e8e4d0", trim:"#9088b0", eye:"#80e0ff", armor:"#c8c4b8" },
    voice:{ pitch:120, formant:820, rate:6 },
    aggroSpeakers:["Seraneth, Wounded"],
    aggroLines:["Give me the Embershards. I can still save you.","That sword. I should have buried it deeper.","I gave you a king. You brought me all three Embershards."],
    /* phase 1: false Seraneth (low aggression). 2: serpent + illusions. 3: shadow copying act bosses */
    phases:[ { at:0.7, msg:["THE DISGUISE SHATTERS","Seraneth’s blade reveals Vethriss"], set:{ speedMul:1.6, atkMul:1.5, tint:"#80ffd0", scale:1.05, weapon:"none", sprite:"serpent", name:"Vethriss, the Veiled Lord", pal:{ bone:"#2a6a5a", armor:"#1e4a40" }, summons:{ id:["dune_shade","memory_wraith"], count:3, cd:9 } } },
             { at:0.35, msg:["THE VEILED LORD UNVEILED","it wears the shape of everything you killed"], set:{ speedMul:1.2, atkMul:1.3, dmgMul:1.3, scale:1.65, tint:"#c080ff", sprite:"wraith", copyBosses:true, pal:{ bone:"#1a1620", armor:"#1a1620" }, slam:{ cd:5, radius:4, mult:1.7 }, volley:{ cd:5, count:7, spread:1.1 }, summons:{ id:["malthoron_echo","korvath_echo","azram_echo"], count:2, cd:16 } } } ],
    sounds:"boss", title:"Lord of Lies, Who Used Them All" },
  /* a weakened echo summoned in Vethriss's final phase */
  malthoron_echo: { id:"malthoron_echo", name:"Echo of the Hollow King", family:"demon", lvl:22, hp:300, dmg:[18,30], armor:12, def:55, xp:0,
    speed:2.1, atkRate:0.85, range:1.5, sight:18, big:1.4, sprite:"boss",
    pal:{ bone:"#2a2230", trim:"#7050a0", eye:"#c080ff", armor:"#3a3240" }, sounds:"boss",
    flavor:"a memory of a king who is already dead" },
  korvath_echo: { id:"korvath_echo", name:"Echo of the Oathbreaker", family:"undead", lvl:22, hp:300, dmg:[18,30], armor:14, def:55, xp:0,
    speed:2.3, atkRate:0.9, range:1.6, sight:18, big:1.4, sprite:"boss",
    pal:{ bone:"#241c18", trim:"#7a4a20", eye:"#ff8a24", armor:"#2e241c" }, sounds:"boss",
    flavor:"a memory of the oath he broke" },
  azram_echo: { id:"azram_echo", name:"Echo of the Gilded King", family:"demon", lvl:22, hp:300, dmg:[18,30], armor:12, def:55, xp:0,
    speed:2.0, atkRate:0.85, range:1.6, sight:18, big:1.4, sprite:"boss",
    pal:{ bone:"#2a2418", trim:"#d8b040", eye:"#ffd070", armor:"#3a3018" }, sounds:"boss",
    flavor:"a memory of gold and chained souls" },
};

/* =====================  ENEMY TYPES  =====================
   Every enemy resolves to one of four broad types (shown on its HP bar and
   used by "+damage vs undead" etc.). Derived from each enemy's `family`. */
DATA.ENEMY_TYPES = {
  humanoid: { name: "Humanoid", color: "#d8c8a0" },
  undead:   { name: "Undead",   color: "#a6e6c4" },
  beast:    { name: "Beast",    color: "#e6b482" },
  demon:    { name: "Demon",    color: "#d894e4" },
};
DATA.FAMILY_TYPE = {
  undead: "undead", barbarian: "undead", knight: "undead",   // bone, reanimated, fallen
  beast: "beast", insect: "beast",
  cultist: "humanoid", human: "humanoid", desert: "humanoid",
  demon: "demon", swampdemon: "demon", hellspawn: "demon", construct: "demon",
  dragon: "beast", serpent: "beast", gargoyle: "demon", axedemon: "demon", abomination: "demon",
};
DATA.enemyType = def => def.type || DATA.FAMILY_TYPE[def.family] || "humanoid";

/* per-element resistances every monster carries, keyed by enemy type (negative = vulnerable).
   A monster def may override any element with def.resFire/resCold/resLight/resPoison; def.resAll
   adds to all four. These make elemental damage choice matter (fire melts undead, cold melts demons…). */
DATA.RES_BY_TYPE = {
  humanoid: { fire: 0,   cold: 0,   light: 0,  poison: 0 },
  undead:   { fire: -25, cold: 50,  light: 0,  poison: 80 },
  beast:    { fire: 0,   cold: 0,   light: 0,  poison: 15 },
  demon:    { fire: 55,  cold: -20, light: 10, poison: 30 },
  default:  { fire: 0,   cold: 0,   light: 0,  poison: 0 },
};

/* (the 100-enemy roster is built at the END of this file, after DATA.ZONES exists) */
DATA._buildRoster = (function () { return function buildRoster() {
  function hsl(h, s, l) {
    h /= 360; const a = s * Math.min(l, 1 - l);
    const f = n => { const k = (n + h * 12) % 12; const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(255 * c); };
    return "#" + [f(0), f(8), f(4)].map(v => v.toString(16).padStart(2, "0")).join("");
  }
  /* shape kinds + which family/sounds/weapon they read as */
  const KINDS = [
    { k: "skeleton", fam: "undead",   snd: "bone",   wpn: "sword" },
    { k: "robed",    fam: "cultist",  snd: "human",  wpn: "wand" },
    { k: "hound",    fam: "beast",    snd: "beast" },
    { k: "spider",   fam: "insect",   snd: "insect" },
    { k: "brute",    fam: "demon",    snd: "brute" },
    { k: "knight",   fam: "knight",   snd: "metal",  wpn: "sword" },
    { k: "warlord",  fam: "undead",   snd: "boss",   wpn: "axe" },
    { k: "human",    fam: "human",    snd: "human",  wpn: "mace" },
    { k: "wraith",   fam: "undead",   snd: "bone" },
    { k: "ooze",     fam: "beast",    snd: "beast" },
    { k: "imp",      fam: "demon",    snd: "brute" },
    { k: "treant",   fam: "beast",    snd: "brute" },
  ];
  /* palette builders per shape, tinted by a unique hue */
  function pal(kind, hue) {
    const eye = hsl((hue + 180) % 360, 0.9, 0.6);
    switch (kind) {
      case "skeleton": case "warlord": return { bone: hsl(hue, 0.18, 0.78), trim: hsl(hue, 0.4, 0.3), armor: hsl(hue, 0.25, 0.28), eye, fur: hsl(hue, 0.2, 0.08) };
      case "robed": return { robe: hsl(hue, 0.45, 0.3), trim: hsl((hue + 40) % 360, 0.6, 0.55), skin: hsl(hue, 0.3, 0.6), eye };
      case "hound": case "spider": return { fur: hsl(hue, 0.4, 0.4), trim: hsl(hue, 0.55, 0.55), eye };
      case "brute": return { skin: hsl(hue, 0.45, 0.42), trim: hsl(hue, 0.5, 0.25), eye };
      case "knight": return { armor: hsl(hue, 0.3, 0.45), trim: hsl((hue + 30) % 360, 0.6, 0.5), skin: hsl(hue, 0.2, 0.15), eye };
      case "wraith": return { cloak: hsl(hue, 0.25, 0.24), wisp: hsl((hue + 20) % 360, 0.5, 0.62), eye };
      case "ooze": return { goo: hsl(hue, 0.5, 0.42), glow: hsl(hue, 0.7, 0.62), eye: hsl(hue, 0.6, 0.12) };
      case "imp": return { skin: hsl(hue, 0.55, 0.45), wing: hsl(hue, 0.45, 0.28), horn: hsl(hue, 0.3, 0.16), eye };
      case "treant": return { bark: hsl(hue, 0.3, 0.3), wood: hsl(hue, 0.28, 0.44), leaf: hsl((100 + hue * 0.15) % 360, 0.4, 0.4), eye: hsl(90, 0.6, 0.65) };
      default: return { skin: hsl(hue, 0.4, 0.62), trim: hsl((hue + 25) % 360, 0.5, 0.4), cloth: hsl(hue, 0.4, 0.3), hair: hsl(hue, 0.3, 0.2), eye };
    }
  }
  /* ability bundles — index rotated so all 100 vary; each is "special" */
  const ABIL = [
    (d, L) => { d.projectile = { speed: 8 + L * 0.05, kind: "shardbolt", elem: "fire" }; d.keepDist = 5; d.range = 8; d.atkRate = 0.6; },
    (d, L) => { d.projectile = { speed: 9, kind: "shardbolt", elem: "cold" }; d.keepDist = 6; d.range = 9; d.atkRate = 0.6; d.chillOnHit = 2; },
    (d, L) => { d.projectile = { speed: 11, kind: "shardbolt", elem: "light" }; d.keepDist = 5; d.range = 10; d.atkRate = 0.7; },
    (d, L) => { d.leap = { cd: 6, range: 8, radius: 2.4, mult: 1.6 }; },
    (d, L) => { d.whirl = { cd: 7, dur: 2.2, tick: 0.3, mult: 0.7, radius: 2.2 }; },
    (d, L) => { d.charge = { cd: 6, range: 9, speed: 10, mult: 1.7 }; d.speed += 0.4; },
    (d, L) => { d.volley = { cd: 6, count: 3, spread: 0.5 }; d.projectile = { speed: 9, kind: "shardbolt", elem: "fire" }; d.keepDist = 5; d.range = 9; },
    (d, L) => { d.summons = { id: "risen", count: 2, cd: 11 }; },
    (d, L) => { d.teleports = { cd: 5, minDist: 4 }; },
    (d, L) => { d.heals = { cd: 7, amount: 12 + L, radius: 7 }; d.keepDist = 5; d.range = 8; d.projectile = { speed: 8, kind: "shardbolt", elem: "fire" }; },
    (d, L) => { d.deathBurst = { radius: 2.6, dmg: 16 + L * 1.4, elem: "poison" }; d.poison = 4 + Math.floor(L / 4); },
    (d, L) => { d.slam = { cd: 7, radius: 2.8, mult: 1.4 }; },
    (d, L) => { d.splitOnDeath = { count: 2 }; },
    (d, L) => { d.regen = 0.03; d.lifeOnHit = true; },
    (d, L) => { d.thorns = 4 + Math.floor(L / 3); d.armor += 6; },
    (d, L) => { d.elemDmg = { light: 5 + L }; d.speed += 0.5; d.atkRate += 0.3; },
    (d, L) => { d.shield = true; d.block = 25; d.armor += 8; },
    (d, L) => { d.poison = 6 + Math.floor(L / 3); d.pack = [2, 4]; d.speed += 0.6; },
  ];
  const ABIL_NAME = ["Caster", "Frostcaster", "Stormcaster", "Pouncer", "Whirler", "Charger", "Volleyer", "Caller", "Blinker", "Mender", "Bloater", "Smasher", "Splitter", "Leech", "Thornback", "Galvanic", "Warden", "Brood"];
  /* nouns that FIT each sprite model (so names match the body the player sees) */
  const NOUNS = {
    skeleton: ["Revenant", "Husk", "Bonecaller", "Marrowknight", "Ossuary", "Rattler", "Deadwalker", "Boneguard"],
    robed:    ["Acolyte", "Zealot", "Cultist", "Adept", "Choirman", "Initiate", "Hierophant", "Whisperer"],
    hound:    ["Hound", "Stalker", "Gnasher", "Prowler", "Ripper", "Mauler", "Snapper", "Houndbeast"],
    spider:   ["Crawler", "Broodling", "Spinner", "Skitterer", "Weaver", "Lurker", "Biter", "Widow"],
    brute:    ["Fiend", "Devil", "Horror", "Brute", "Render", "Mauler", "Tormentor", "Maw"],
    knight:   ["Sentinel", "Knight", "Warden", "Vanguard", "Templar", "Defiler", "Marshal", "Reaver"],
    warlord:  ["Warlord", "Champion", "Deathlord", "Conqueror", "Slaughterer", "Tyrant", "Overlord", "Dreadguard"],
    human:    ["Marauder", "Cutthroat", "Reaver", "Brigand", "Raider", "Outlaw", "Slaver", "Renegade"],
    wraith:   ["Wraith", "Shade", "Phantom", "Spectre", "Apparition", "Haunt", "Banshee", "Mourner"],
    ooze:     ["Ooze", "Slime", "Gel", "Sludge", "Glob", "Mass", "Pudding", "Quagmire"],
    imp:      ["Imp", "Gremlin", "Fiendling", "Spite", "Needler", "Scamp", "Stinger", "Pyreling"],
    treant:   ["Treant", "Thornback", "Bramble", "Oldwood", "Greenmaw", "Barkfiend", "Rootmaw", "Witherwood"],
  };
  /* adjective biased by the enemy's elemental ability, so casters read on-theme */
  const ELEM_ADJ = {
    fire:   ["Ashen", "Cinder", "Ember", "Smouldering", "Charred"],
    cold:   ["Frost", "Pale", "Frozen", "Hoarfrost", "Rime"],
    light:  ["Storm", "Gilded", "Galvanic", "Arcing", "Radiant"],
    poison: ["Venom", "Rotting", "Vile", "Putrid", "Blighted"],
    phys:   ["Gloom", "Hollow", "Dread", "Grave", "Wretched", "Bone", "Howling", "Sunken"],
  };
  /* element each ABIL bundle reads as (parallel to ABIL, index by i % ABIL.length) */
  const ABIL_ELEM = ["fire", "cold", "light", "phys", "phys", "phys", "fire", "phys", "phys", "light", "poison", "phys", "phys", "phys", "phys", "light", "phys", "poison"];
  /* ---- COMPLEXITY RAMP: basic enemies early, complex enemies late ----
     each enemy's tier 0..3 comes from its progress (i/99); its sprite KIND and
     ABILITY are drawn from that tier's pool, so the opening hours are simple
     fodder (plain melee, hounds, spiders) and the late game is casters,
     summoners, and elite bodies (warlords, treants, wraiths). */
  const KIND_MAP = {}; for (const k of KINDS) KIND_MAP[k.k] = k;
  const KIND_BY_TIER = [
    ["hound", "spider", "human", "skeleton", "ooze"],     // tier0 — fodder
    ["skeleton", "ooze", "robed", "brute", "imp"],        // tier1
    ["robed", "brute", "knight", "imp", "wraith"],        // tier2
    ["knight", "warlord", "treant", "wraith", "brute"],   // tier3 — elite-feel
  ];
  const ABIL_BY_TIER = [
    [-1, 3, 5, 11, 14, 17],                  // tier0 — plain melee + leap/charge/slam/thorns/poison-pack
    [3, 5, 11, 17, 0, 1, 2, 12, 13],         // tier1 — + basic bolts / split / regen
    [0, 1, 2, 4, 10, 15, 16, 6, 8],          // tier2 — casters / whirl / death-burst / shield + volley / blink
    [4, 10, 16, 6, 8, 7, 9],                 // tier3 — + summoners & healers (the most complex)
  ];
  const PLAIN_TITLE = ["Feral", "Lesser", "Ragged", "Wild"];
  const used = new Set();
  const roster = [];
  for (let i = 0; i < 100; i++) {
    const tier = Math.max(0, Math.min(3, Math.floor((i / 99) * 4)));   // 0..3 complexity tier by progress
    const kindPool = KIND_BY_TIER[tier], abilPool = ABIL_BY_TIER[tier];
    const K = KIND_MAP[kindPool[(i * 2 + tier) % kindPool.length]];     // sprite kind drawn from this tier (stride 2 coprime w/ pool size 5)
    const fam = K.fam;
    const abilIdx = abilPool[(i * 5 + tier) % abilPool.length];         // ability from this tier (stride 5 coprime w/ 6/9/7); -1 = plain melee
    const L = 1 + Math.round((i / 99) * 33) + (i % 3);     // levels spread ~1..36
    const hue = (i * 137.508) % 360;
    const scale = +(0.70 + i * 0.02).toFixed(2);           // unique size per enemy (0.70..2.68)
    const adjPool = ELEM_ADJ[(abilIdx >= 0 ? ABIL_ELEM[abilIdx] : "phys")] || ELEM_ADJ.phys;
    const nounPool = NOUNS[K.k] || NOUNS.human;
    let name; let g = 0;
    do { name = `${adjPool[(i + g) % adjPool.length]} ${nounPool[(i * 3 + g) % nounPool.length]}`; g++; } while (used.has(name) && g < 400);
    used.add(name);
    const id = `r${i}_${K.k}`;
    const d = {
      id, name, family: fam, lvl: L,
      hp: Math.round(10 + L * (7 + scale * 5)), dmg: [Math.round(2 + L * 0.9), Math.round(5 + L * 1.8)],
      armor: Math.round(2 + L * 0.6), def: 20 + L * 3, xp: Math.round(12 + L * 9 * scale),
      speed: +(1.6 + Math.random() * 1.8).toFixed(2), atkRate: +(0.6 + Math.random() * 0.7).toFixed(2),
      range: 0.9, sight: 9 + (i % 5), big: scale, sprite: K.k, pal: pal(K.k, hue), sounds: K.snd,
    };
    if (K.wpn) d.weapon = K.wpn;
    if (abilIdx >= 0) { ABIL[abilIdx](d, L); d.title = ABIL_NAME[abilIdx]; }
    else d.title = PLAIN_TITLE[i % PLAIN_TITLE.length];     // plain melee fodder
    DATA.ENEMIES[id] = d;
    roster.push(d);
  }
  // Keep the generated bestiary available to the editor. Campaign populations
  // come from authored habitats, never from proximity to a creature's level.
  DATA.ROSTER_IDS = roster.map(d => d.id);
}; })();

/* elite pack modifiers */
DATA.ELITE_MODS = [
  { id:"swift", name:"Swift", apply:m => { m.speed *= 1.5; m.atkRate *= 1.25; }, tint:"#d0d0ff" },
  { id:"brutal", name:"Brutal", apply:m => { m.dmgMult = (m.dmgMult||1) * 1.6; }, tint:"#ff9090" },
  { id:"flamewreathed", name:"Flamewreathed", apply:m => { m.elemDmg = { fire: 4 + m.lvl }; }, tint:"#ff8040" },
  { id:"frostbound", name:"Frostbound", apply:m => { m.elemDmg = { cold: 3 + m.lvl }; m.chillOnHit = 2; }, tint:"#80c0ff" },
  { id:"stormtouched", name:"Stormtouched", apply:m => { m.elemDmg = { light: 6 + m.lvl }; }, tint:"#ffff90" },
  { id:"venomous", name:"Venomous", apply:m => { m.poison = (m.poison||0) + 4 + m.lvl; }, tint:"#90ff70" },
  { id:"warded", name:"Warded", apply:m => { m.armor = m.armor * 2 + 6; m.resAll = 40; }, tint:"#c0a0ff" },
  { id:"vampiric", name:"Vampiric", apply:m => { m.regen = 0.04; }, tint:"#ff70b0" },
];

/* Unique finds are occasional rewards. Released weight stays in rare gear. */
DATA.RARITY_WEIGHTS = { normal:[["common",61],["enhanced",26],["rare",11.7],["set",0.7],["unique",0.6]],
  elite:[["common",27],["enhanced",39],["rare",29.4],["set",2.8],["unique",1.8]],
  boss:[["common",8],["enhanced",32],["rare",49.9],["set",5.6],["unique",4.5]] };
DATA.UNIQUE_SOCKET_CHANCE = { normal:0.0009, elite:0.009, boss:0.04, chest:0.0105, barrel:0.0009 };

/* =====================  SET ITEMS  =====================
   Wear several pieces of a set for stacking bonuses. */
DATA.SETS = {
  ashwatch: {
    id: "ashwatch", name: "Vigil of the Ashen Watch",
    bonuses: {
      2: { arPct: 20, hp: 15 },
      3: { dmgPct: 25, resAll: 10, thorns: 5 },
    },
    flavor: "Issued to the wall-guard of Cinderwatch, back when there was a wall worth guarding.",
  },
  firstwitch: {
    id: "firstwitch", name: "Regalia of the First Witch",
    bonuses: {
      2: { spellPct: 10, mana: 20 },
      3: { skillAll: 1, spellPct: 15, manaRegen: 25 },
    },
    flavor: "She walked into the Marches with nothing else, and walked out of history.",
  },
};
DATA.SET_ITEMS = [
  { id: "s_aw_helm",  set: "ashwatch", base: "warhelm",   name: "Watchman's Casque", ilvl: 5, stats: { armor: 8, hp: 20, ccReduce: 15 } },
  { id: "s_aw_wall",  set: "ashwatch", base: "kiteshield",name: "Watchman's Wall",   ilvl: 5, stats: { block: 10, armor: 8, resFire: 15 } },
  { id: "s_aw_tread", set: "ashwatch", base: "warboots",  name: "Watchman's Tread",  ilvl: 4, stats: { frw: 15, vit: 5 } },
  { id: "s_fw_hood",  set: "firstwitch", base: "cap",       name: "First Witch's Hood",   ilvl: 4, stats: { mana: 18, fcr: 10 } },
  { id: "s_fw_shroud",set: "firstwitch", base: "quiltvest", name: "First Witch's Shroud", ilvl: 5, stats: { armorPct: 35, mana: 15, resCold: 15 } },
  { id: "s_fw_band",  set: "firstwitch", base: "ring",      name: "First Witch's Band",   ilvl: 4, stats: { wil: 6, manaRegen: 15 } },
];

/* =====================  UNIQUE & SET LADDER (lv5–95)  =====================
   Curated-feeling uniques and sets across the whole range so high-level unique
   drops are level-appropriate, not just the early act-I relics. */
(function expandUniques() {
  /* a tier index helper: nearest weapon/armor base id for an ilvl */
  const TI = [1, 4, 8, 13, 19, 26, 34, 43, 52, 61, 70, 80, 90, 99];
  const tierFor = ilvl => { let t = 0; for (let i = 0; i < TI.length; i++) if (TI[i] <= ilvl) t = i; return t; };
  /* Archetypes preserve authored identities, base lines and art. UniquePowers
     supplies the sole canonical support-stat budget and class power catalog. */
  const ARCH = [
    /* ai 0–11 : the original lines (each carries hand-tuned `art` for inventory + on-body look) */
    { base: ilvl => `sword2h_t${tierFor(ilvl)}`, name: ["Dawnbreaker","Sunder","Kingsbane","Worldcleaver"], flavor: "Forged to end something larger than a man.",
      art: { glow: "#ffd98a", metal: "#f1ebd2", wood: "#6a4a2a", trim: "#e6c868" },
      },
    { base: ilvl => `axe2h_t${tierFor(ilvl)}`, name: ["Gorewake","Reaver's End","Skullsplit","Ruin"], flavor: "It drinks first and asks never.",
      art: { glow: "#ff6a5a", metal: "#dcc4b2", wood: "#4a2e1e", trim: "#b08040" },
      },
    { base: ilvl => `dagger_t${tierFor(ilvl)}`, name: ["Whisperfang","Nightkiss","Quietus","Severance"], flavor: "The last thing many never heard.",
      art: { glow: "#8ef060", metal: "#cfe6c0", wood: "#2a2a2a", trim: "#88c060" },
      },
    { base: ilvl => `bow2h_t${tierFor(ilvl)}`, name: ["Wintershot","Stormstring","Farsong","Hawkeye"], flavor: "Looses true across impossible distance.",
      art: { glow: "#9fe0ff", metal: "#d8ecf6", wood: "#5a6a72", trim: "#bcd0dc" },
      },
    { base: ilvl => `staff2h_t${tierFor(ilvl)}`, name: ["Tempest","Emberheart","Frostward Rod","Stormcrown"], flavor: "Hums with a weather of its own.",
      art: { glow: "#fff070", metal: "#e8e0b0", wood: "#6a5230", trim: "#f2e26a" },
      },
    { base: ilvl => `wand_t${tierFor(ilvl)}`, name: ["Hexfinger","Soulwhisper","Gravewand","Rotcaller"], flavor: "It points where the dead should rise.",
      art: { glow: "#c89cff", metal: "#cabcd8", wood: "#3a2e3a", trim: "#9a70c0" },
      },
    { base: ilvl => `chest_t${tierFor(ilvl)}`, name: ["Aegis of Ash","Dragonscale","Bulwark","Cindermail"], flavor: "Soaks more than it shows.",
      art: { glow: "#ff8a4a", metal: "#d8b89a", wood: "#5a3a24", trim: "#c08040" },
      },
    { base: ilvl => `helm_t${tierFor(ilvl)}`, name: ["Crown of Cinders","Skullhelm","Visage","Doomcap"], flavor: "Heavy is the head it keeps.",
      art: { glow: "#ffcf70", metal: "#e0d2a8", wood: "#5a432a", trim: "#e6c868" },
      },
    { base: ilvl => `boots_t${tierFor(ilvl)}`, name: ["Stridewraith","Windsole","Ghoststep","Swiftmarch"], flavor: "The footprints arrive a moment late.",
      art: { glow: "#bfe8ff", metal: "#cfe0ea", wood: "#4a4640", trim: "#9ab8c8" },
      },
    { base: ilvl => `amulet_t${tierFor(ilvl)}`, name: ["Stormknot","Heart of the Marsh","Soulglass","Eye of the Vigil"], flavor: "Warm, and not from your skin.",
      art: { glow: "#9fe8d8", metal: "#cfe6e0", wood: "#3a4a46", trim: "#7fd8c0" },
      },
    { base: ilvl => `ring_t${tierFor(ilvl)}`, name: ["Sanguine Coil","Bloodloop","Ring of Ruin","Coilfire"], flavor: "It tightens, very slightly, when prey is near.",
      art: { glow: "#ff9a5a", metal: "#e0c0a0", wood: "#4a3326", trim: "#d4a050" },
      },
    { base: ilvl => `mace2h_t${tierFor(ilvl)}`, name: ["Earthshaker","Worldhammer","Tollbringer","Cataclysm"], flavor: "The ground forgives nothing it strikes.",
      art: { glow: "#e6b86a", metal: "#d0c2a0", wood: "#5a4226", trim: "#c6a45a" },
      },
    /* ai 12–19 : the categories that previously had no unique — every weapon type & armor slot now covered */
    { base: ilvl => `sword_t${tierFor(ilvl)}`, name: ["Edge of Vows","Lightbrand","Kingsblade","Vowkeeper"], flavor: "Sworn before it was sharpened.",
      art: { glow: "#cfe0ff", metal: "#e8f0fa", wood: "#5a4226", trim: "#c0a050" },
      },
    { base: ilvl => `axe_t${tierFor(ilvl)}`, name: ["Tusk","Cleaver's Joy","Bonereaver","Wolfsplit"], flavor: "Light enough to swing all day. It rarely needs to.",
      art: { glow: "#ffc46a", metal: "#d8caac", wood: "#4a3320", trim: "#b89050" },
      },
    { base: ilvl => `mace_t${tierFor(ilvl)}`, name: ["Vesper","Bellringer","Knell","Sanctus"], flavor: "Every toll is a verdict.",
      art: { glow: "#ffe39a", metal: "#e2d6b2", wood: "#5a4630", trim: "#ffcf5a" },
      },
    { base: ilvl => `spear2h_t${tierFor(ilvl)}`, name: ["Skyfall Pike","Stormlance","Heaven's Reach","Thunderpike"], flavor: "It comes down like weather.",
      art: { glow: "#aee0ff", metal: "#dcecf6", wood: "#6a5238", trim: "#bcd0dc" },
      },
    { base: ilvl => `crossbow2h_t${tierFor(ilvl)}`, name: ["Heartseeker","Repeater","Boltwidow","Killshot"], flavor: "It does not miss the second time.",
      art: { glow: "#ff7a6a", metal: "#c8ccd2", wood: "#4a3526", trim: "#9a7a4a" },
      },
    { base: ilvl => `shield_t${tierFor(ilvl)}`, name: ["Wardlight","Bastion","Sanctuary","Aegis Eternal"], flavor: "Behind it, you are briefly immortal.",
      art: { glow: "#ffe09a", metal: "#d6cba6", wood: "#4a3a26", trim: "#e6c868" },
      },
    { base: ilvl => `gloves_t${tierFor(ilvl)}`, name: ["Gravewrought Grips","Throttle","Vise","Deadhand"], flavor: "Grip first. Mercy never.",
      art: { glow: "#c8a0ff", metal: "#cabcc8", wood: "#3a2e3a", trim: "#9a70c0" },
      },
    { base: ilvl => `belt_t${tierFor(ilvl)}`, name: ["Serpentcoil","Girdle of Spite","Venomwind","Coilbind"], flavor: "It tightens when you bleed, and tightens more when they do.",
      art: { glow: "#9ee06a", metal: "#cfe0b8", wood: "#3a3326", trim: "#88c060" },
      },
  ];
  const ILVLS = [5, 9, 13, 18, 24, 31, 39, 47, 56, 65, 74, 84, 93];
  const NAMES = [
    ["Dawnbreaker", "Sunder", "Kingsbane", "Worldcleaver", "Mornsplitter", "Heaven's Edge", "Aurora's Reckoning"],
    ["Gorewake", "Reaver's End", "Skullsplit", "Ruin", "Marrowhunger", "The Crimson Tithe", "Butcher's Verdict"],
    ["Whisperfang", "Nightkiss", "Quietus", "Severance", "Venomwhisper", "The Silent Thorn", "Last Breath"],
    ["Wintershot", "Stormstring", "Farsong", "Hawkeye", "Frostpierce", "The Distant Tempest", "Skyreacher"],
    ["Tempest", "Emberheart", "Frostward Rod", "Stormcrown", "Cinderveil", "The Glacial Maelstrom", "Thunderspire"],
    ["Hexfinger", "Soulwhisper", "Gravewand", "Rotcaller", "Tombquill", "Wraithsplinter", "The Pale Conductor"],
    ["Aegis of Ash", "Dragonscale", "Bulwark", "Cindermail", "Emberweave Carapace", "Scaleforge Vest", "Ashen Bastion"],
    ["Crown of Cinders", "Skullhelm", "Visage", "Doomcap", "Diadem of the Drowned King", "Boneward Casque", "The Final Verdict"],
    ["Hauntpace", "Windsole", "Ghoststep", "Swiftmarch", "Galeheel", "Pallor Treads", "Breath of the Hollow Road"],
    ["Stormknot", "Heart of the Marsh", "Soulglass", "Eye of the Vigil", "Tempestbinder's Charm", "Mirelight Pendant", "The Sleepless Lantern"],
    ["Sanguine Coil", "Bloodloop", "Ring of Ruin", "Coilfire", "Emberveins", "Wound of Cinders", "Serpent's Pyre"],
    ["Earthshaker", "Worldhammer", "Tollbringer", "Cataclysm", "Doomtoll", "The Sunken Peal", "Mountainfall"],
    ["Edge of Vows", "Lightbrand", "Kingsblade", "Vowkeeper", "Dawnsworn", "The Gilded Promise", "Throneward"],
    ["Tusk", "Cleaver's Joy", "Bonereaver", "Wolfsplit", "Huntsmaw", "Antlershear", "The Quarry's End"],
    ["Vesper", "Bellringer", "Knell", "Sanctus", "Matins", "Final Tithe", "Choir of Ash"],
    ["Skyfall Pike", "Stormlance", "Heaven's Reach", "Thunderpike", "Tempest's Descent", "Cloudpiercer", "Wrath of the Gale"],
    ["Heartseeker", "Repeater", "Boltwidow", "Killshot", "Pulsebreaker", "The Quickening Quarrel", "Last Heartbeat"],
    ["Wardlight", "Bastion", "Sanctuary", "Aegis Eternal", "The Unbroken Vow", "Refuge of Ash", "Wallward"],
    ["Gravewrought Grips", "Throttle", "Vise", "Deadhand", "Sepulcher's Clutch", "Stranglemourn", "Palms of the Pit"],
    ["Serpentcoil", "Girdle of Spite", "Venomwind", "Coilbind", "The Tightening Hiss", "Fangknot", "Spitebound Coil"],
  ];
  ARCH.forEach((A, ai) => {
    let emitted = 0;
    ILVLS.forEach((ilvl, k) => {
      if ((ai + k) % 2 !== 0) return;
      const base = A.base(ilvl);
      if (!DATA.BASES[base]) return;
      const id = `u_gen_${ai}_${k}`, names = NAMES[ai] || A.name;
      DATA.UNIQUES.push({ id, base, name: names[emitted++ % names.length], ilvl, stats: {}, flavor: A.flavor, art: A.art });
    });
  });

  /* ---- GUARANTEE: every unique has a DISTINCT name (safety net for cross-archetype
     or hand-authored collisions; appends a rare epithet only if truly needed) ---- */
  (function dedupeUniqueNames() {
    const EPI = ["the Elder", "the Lost", "Reborn", "Ascendant", "Unbroken", "the Pale", "Eternal", "the Forgotten", "Resurgent", "the Hollow"];
    const seen = new Set(); let ep = 0;
    for (const u of DATA.UNIQUES) {
      if (!u.name) continue;
      let nm = u.name, key = nm.toLowerCase();
      while (seen.has(key)) { nm = u.name + " " + EPI[ep % EPI.length]; ep++; key = nm.toLowerCase(); }
      u.name = nm; seen.add(key);
    }
  })();

  /* a few more sets spanning the range */
  const SETS2 = [
    { id: "dragobane", name: "Dragonbane Panoply", b: { 2: { dmgPct: 30, resFire: 20 }, 4: { dmgPct: 60, str: 20, lifeSteal: 5 } },
      pieces: [["head", 60, { armor: 40, resFire: 20 }], ["chest", 60, { armorPct: 60, hp: 60 }], ["main", 60, { dmgPct: 50, str: 15 }], ["boots", 55, { frw: 25, dex: 10 }]] },
    { id: "stormcaller", name: "Raiment of the Stormcaller", b: { 2: { spellPct: 20, fcr: 15 }, 3: { skillAll: 2, lightDmg: 20, spellPct: 25 } },
      pieces: [["head", 55, { mana: 50, fcr: 12 }], ["chest", 55, { armorPct: 40, mana: 40 }], ["main", 55, { spellPct: 50, lightDmg: 20 }]] },
  ];
  for (const S of SETS2) {
    DATA.SETS[S.id] = { id: S.id, name: S.name, bonuses: S.b, flavor: "Worn whole, it remembers what it was." };
    S.pieces.forEach((p, i) => {
      const [slot, ilvl, stats] = p;
      const bid = slot === "main" ? `sword_t${tierFor(ilvl)}` : `${slot === "head" ? "helm" : slot}_t${tierFor(ilvl)}`;
      if (!DATA.BASES[bid]) return;
      DATA.SET_ITEMS.push({ id: `s_${S.id}_${i}`, set: S.id, base: bid, name: `${S.name.split(" ")[0]} ${slot}`, ilvl, stats });
    });
  }
})();

/* =====================  QUESTS  ===================== */
DATA.QUESTS = [
  { id:"q1", name:"Ash on the Wind", giver:"vessa",
    reminder:"Stay near the watch bell. Let them come to you.",
    brief:"Ring the bell on the Ashen Fields road. I used to call the farmhands in with it. Now the dead come running. Hold that ground until the road is clear.",
    type:"kills", target:10, zone:"fields",
    done:"I saw your lantern from the gate. A family can sleep on that road tonight. Did you hear a second bell, under the burial ground?",
    reward:{ gold:200, item:{ rarity:"enhanced", ilvl:3 } } },
  { id:"q2", name:"Bells Below", giver:"vessa",
    reminder:"Follow the singing down into the Sunken Crypt.",
    brief:"A voice has been singing the dead out of their graves. Find the Sunken Crypt beneath the burial ground and silence Gravecaller Hesh.",
    type:"killBoss", target:"gravecaller", zone:"crypt1",
    done:"My sentries heard birds this morning. The bells have stopped. Let me show you something I learned on watch.",
    reward:{ gold:150, skillPts:1 } },
  { id:"q3", name:"The Grave-Warden", giver:"vessa",
    reminder:"Morthul keeps the Sunken Vigil. Look below the crypt.",
    brief:"Hesh answered to something older. Descend to the Sunken Vigil and destroy Morthul, the Grave-Warden.",
    type:"killBoss", target:"morthul", zone:"crypt2",
    done:"It's over — for this stretch of the Marches, at least. Cinderwatch owes you a debt it can't pay. Here's what it can.",
    reward:{ gold:600, item:{ rarity:"unique", ilvl:6 }, consumable:"respec" } },
  { id:"q4", name:"The Hollow Choir", giver:"maesa",
    reminder:"Find the vicar in the Ruined Chapel.",
    brief:"I hear singing every night from the Ruined Chapel, south of the fields. I knew Vicar Thessaly in life. Please, dear, lay her to rest.",
    type:"killBoss", target:"vicar", zone:"chapel",
    done:"The nights are quieter. My ears thank you, dear, and so does whatever's still buried out there.",
    reward:{ gold:350, glyph:true } },
  { id:"q5", name:"Roots That Remember", giver:"board",
    brief:"A scrap nailed to the board reads, ‘My brother wore a red cloak the day the Blackbough took him. Look for it on the monastery road. If you find his brass clasp, bring it home.’",
    type:"kills", target:12, zone:"forest",
    done:"A fresh note covers the old bounty. ‘When we were small, I used to fasten that clasp for him. Thank you for bringing part of him home.’",
    reward:{ gold:400, item:{ rarity:"rare", ilvl:7 } } },
  { id:"q6", name:"The Unshepherd", giver:"vessa",
    reminder:"Vellath sealed the monastery from the inside. Find a way up the hill.",
    brief:"Every road of rot leads up the hill to the Greymonastery. Its abbot, Vellath, closed the gates from inside years ago. Open them. End him.",
    type:"killBoss", target:"vellath", zone:"monastery2",
    done:"I can send a rider north again. I wonder how long it’s been since the watch at Frosthaven got any good news.",
    reward:{ gold:900, item:{ rarity:"unique", ilvl:9 }, skillPts:1 } },

  /* ===== ACT I — The Fallen North (opening) ===== */
  { id:"q7", name:"The Light That Lied", giver:"sera",
    reminder:"Go beyond the wall. We need room to bring the wounded in.",
    brief:"When I broke the Sunderstone, an Embershard woke the dead. We have to find all three before someone opens Hell for good. Drive back eight attackers beyond the wall. Listen for whoever gives the orders.",
    type:"kills", target:8, zone:"north_wild",
    done:"Hold the gate until dawn. That was Korvath’s last order, ten years ago. His men are still answering. Bryn saw where they went.",
    reward:{ gold:120, item:{ rarity:"enhanced", ilvl:3 } } },
  { id:"q8", name:"Those Who Hid", giver:"bryn",
    reminder:"Call out when you reach the mine. They’re hiding in the deep cuts.",
    brief:"Halvar came running down from the temple. Said he’d seen something in the snow. Then the watch came after him. He and two others took shelter in the Abandoned Mines. Bring them home, will you?",
    rescueBrief:{
      1:"One of the three made it back. Said you led the way. Can you go back for the other two?",
      2:"Two people came in from the mines. They lost sight of the third in the dark. Will you go back and look?",
      3:"I promised I’d bring those three home. You kept my word for me. Come sit with us."
    },
    type:"rescue", target:3, zone:"mines",
    done:"That’s all three safe. Halvar hasn’t touched his soup. Keeps drawing the same thing on the table with his finger. Go and see.",
    reward:{ gold:200, item:{ rarity:"rare", ilvl:4 }, glyph:true } },
  { id:"q8b", name:"The Oathsworn Beacons", giver:"freed",
    reminder:"Break all three beacons. His guards will come when the last one falls.",
    brief:"I watched Korvath dig two burning stones out of the snow. The one in his chest led him straight to them. He’s got all three Embershards. Break the three beacons calling up his watch, then put his guards to rest.",
    type:"beacons", zone:"north_wild",
    done:"I knew every man who stood that watch. The temple’s open now. Tell Seraneth what I saw.",
    reward:{ gold:250, item:{ rarity:"rare", ilvl:5 }, glyph:true } },
  { id:"q9", name:"The Oathbreaker", giver:"sera",
    reminder:"Find Korvath in the Shattered Temple. End his watch.",
    brief:"Korvath still thinks he can save the wounded. Every time the Embershard calls, he lives that night again. End his watch at the Shattered Temple. Bring all three out with you.",
    type:"killBoss", target:"korvath", zone:"shattered_temple",
    done:"The one from his chest is safe with you. Keep your promise. The Silent Choir took the other two to Greywater. Five of Halla’s wagons went ahead with smaller fragments. Find Oris at the ferry.",
    reward:{ gold:400, item:{ rarity:"unique", ilvl:5 }, skillPts:1 } },

  /* ===== ACT II — The Weeping Marsh ===== */
  { id:"q10", name:"The Quiet Ones", giver:"oris",
    reminder:"Sella writes on sailcloth now. Be patient with her. Olli and Ysra can still speak.",
    brief:"Two riders in red hoods? I took them across after the wagons. Since then, six passengers have walked right off my ferry. Ask Sella, Olli and Ysra what the Choir did on the far bank.",
    type:"story", zone:"marshcamp",
    done:"Sella’s voice. Olli’s dreams. Ysra’s fear. The Choir calls it the Quieting. It began the night those riders carried a burning stone up to the monastery. My brother went after them.",
    objectives:[
      { kind:"talk", target:"voice", zone:"marshcamp", label:"Ask Sella about her lost voice" },
      { kind:"talk", target:"dreams", zone:"marshcamp", label:"Ask Olli about his dreams" },
      { kind:"talk", target:"fear", zone:"marshcamp", label:"Ask Ysra about the disappearances" }
    ],
    reward:{ gold:650, item:{ rarity:"rare", ilvl:12 } } },
  { id:"q11", name:"Below the Black Water", giver:"oris",
    reminder:"Get past the bell or take my ferry. Break the Ritual Heart in the nave before you face Vorthel.",
    brief:"Vorthel led those riders. Start at the stilt hamlet. Fight past the three cantors, or rescue Nell and I’ll row you under the monastery. Break the Ritual Heart and take Vorthel’s orders.",
    type:"ritual", target:"drowned_ritual", zone:"drowned_crypt", boss:"choirmaster",
    done:"First name on the list. Little Tom. My brother. He found their plans, so they drowned him before he could warn us. They built the Mire Mother out of the drowned and put an Embershard in her chest.",
    reward:{ gold:700, item:{ rarity:"rare", ilvl:13 }, glyph:true } },
  { id:"q12", name:"The Mire Mother", giver:"oris",
    reminder:"When the Mother falls, pull the Embershard from her chest. Don’t leave it for the Choir.",
    brief:"Tom grew up in Cinderwatch. We marked his height on a blue doorpost. The Mother can steal even that from him. Get past the three keepers, follow the procession and take her Embershard.",
    type:"killBoss", target:"mire_mother", zone:"ritual_site",
    done:"He tried to swim. My Tom. I thought he’d walked in with the rest. These plans show where the Choir took the last Embershard. Khal-Zahir. Take them to Edran at the dig.",
    objectives:[{ kind:"quest", target:"q11", label:"Complete Below the Black Water for Oris" }, { kind:"interact", target:"mire_shard", zone:"ritual_site", label:"Recover the second Embershard from the Mire Mother’s remains" }],
    reward:{ gold:1000, item:{ rarity:"unique", ilvl:13 }, skillPts:1 } },

  /* ===== ACT III — The City Beneath the Sand ===== */
  { id:"q13", name:"What the Quakes Uncovered", giver:"edran",
    reminder:"Two gilded sentries to each relay. Disable the machine as soon as they fall.",
    brief:"Look at the plans you brought. The Choir used the last Embershard to raise the buried cities. All that work to summon one dead king. Azram. Follow the caravan road under the market and shut down the three relays.",
    type:"story", zone:"underground_market",
    done:"The relays carried the summons. See the marks around Azram’s name? My apprentice thought they were chains. Then the tomb closed on him.",
    objectives:[
      { kind:"enter", target:"underground_market", zone:"underground_market", label:"Explore the underground market" },
      { kind:"kill", target:"gilt_construct", zone:"underground_market", count:6, label:"Destroy the six Relay Guardians" },
      ...[0,1,2].map(i => ({ kind:"interact", target:"market_relay_"+i, zone:"underground_market", label:"Disable summoning relay "+(i+1) }))
    ],
    reward:{ gold:800, item:{ rarity:"rare", ilvl:15 } } },
  { id:"q14", name:"The Shifting Tombs", giver:"edran",
    reminder:"The tomb shifts around the prison. Find both wardens, then free Ilyan.",
    brief:"Ilyan is alive. He taps his chisel on the pipes every hour. Get into the Shifting Tombs, kill the two wardens and cut him loose. Leave his notes if you have to.",
    type:"story", zone:"sand_tombs",
    done:"Ilyan found the order. Azram can open a door to any place the dead remember. The Choir used Tom’s memory of Cinderwatch to force a way into Malthoron’s cathedral.",
    objectives:[{ kind:"interact", target:"imprisoned_scholar", zone:"sand_tombs", label:"Find and free Scholar Ilyan" }],
    reward:{ gold:900, item:{ rarity:"rare", ilvl:16 }, glyph:true } },
  { id:"q15", name:"The Gilded King", giver:"edran",
    reminder:"Use the palace dials or fight the Royal Guards. Take the king’s map and the Embershard from his heart.",
    brief:"Azram chained a whole city to his will. Now the Choir pulls his chain. Fight the three Royal Guards or slip past on the sun road. Take the Embershard from his heart and the map from his throne.",
    type:"killBoss", target:"azram", zone:"khal_palace",
    done:"The Choir took the wagons through that door. Malthoron can tear a passage into Hell with the smaller fragments. You have all three Embershards. Let’s follow his men and stop him.",
    objectives:[{ kind:"quest", target:"q14", label:"Complete The Shifting Tombs for Edran" }, { kind:"interact", target:"fortress_map", zone:"khal_palace", label:"Take the last Embershard and the map to Malthoron’s cathedral" }],
    reward:{ gold:1200, item:{ rarity:"unique", ilvl:16 }, skillPts:1 } },

  /* ===== ACT IV — The Shattered Cathedral ===== */
  { id:"q16", name:"The Empty Archangel", giver:"edran",
    reminder:"Free the souls in the three chapels. If you get lost in Cinderwatch, look for Jory’s mirrors.",
    brief:"The cathedral builds rooms out of stolen memories. Look for Tom’s blue doorpost in Cinderwatch. Free the three souls in the chapel walls, then face the angel in the belfry. Listen closely when it speaks.",
    type:"killBoss", target:"empty_archangel", zone:"cathedral1",
    done:"The Empty Archangel was Seraneth’s old armor. It learned her voice from the people trapped here. I’d have sworn it was her.",
    objectives:[{kind:"interact",target:"cinder_oath",zone:"cathedral_cinderwatch",label:"Release Cinderwatch in the captain’s square"},...[0,1,2].map(i => ({ kind:"interact", target:"trapped_soul_"+i, zone:"cathedral1", label:"Free the soul in the "+["Cinderwatch","Last Bastion","Mount Karrhal"][i]+" chapel" }))],
    reward:{ gold:1300, item:{ rarity:"rare", ilvl:18 }, glyph:true } },
  { id:"q17", name:"The Hollow King", giver:"edran",
    reminder:"Take the three pieces to the Last Bastion. Look for the cook’s mirrors if you need a way past the barracks.",
    brief:"Three priests guard the hilt, edge and point of Seraneth’s sword. Break their seals and reforge the blade at the Last Bastion. It can cut through a lie and free the souls bound to Malthoron.",
    type:"killBoss", target:"malthoron", zone:"cathedral2",
    done:"Vethriss needed one last sacrifice. Malthoron himself. We gave it to him. The passage at the throne won’t last, but his army is already marching. You’ll have to seal it from inside Hell.",
    objectives:[
      { kind:"quest", target:"q16", label:"Complete The Empty Archangel for Edran" },
      ...[0,1,2].map(i => ({ kind:"interact", target:"quieting_seal_"+i, zone:"cathedral2", label:"Break Quieting seal "+(i+1) })),
      ...[0,1,2].map(i => ({ kind:"interact", target:"sword_piece_"+i, zone:"cathedral2", label:"Recover the "+["hilt","broken edge","point"][i]+" of Seraneth’s sword" })),
      {kind:"kill",target:"choir_priest",zone:"cathedral2",count:3,label:"Silence the three seal Hierophants"},
      {kind:"interact",target:"bastion_oath",zone:"cathedral_bastion",label:"Restore the sword at the last defense"}
    ],
    reward:{ gold:1600, item:{ rarity:"unique", ilvl:19 }, skillPts:2 } },

  /* ===== ACT V — The Throne of Cinders ===== */
  { id:"q18", name:"The Veiled Lord", giver:"vael",
    reminder:"Turn the engine on the Bastion. Cross the river to the Court of Masks. If you see a face you know, look at its shadow.",
    brief:"See those tracks? His army’s heading for your world. Vethriss needs your three Embershards to keep the gates open forever. Kill him, then join the pieces here in Hell. Only the Core can seal the gates.",
    type:"killBoss", target:"vethriss", zone:"throne",
    objectives:[
      {kind:"interact",zone:"ash_wastes",target:"siege_crank",label:"Turn the siege engine on the Bastion"},
      {kind:"kill",zone:"cinder_bastion",target:"kiln_tyrant",label:"Slay Kharos in the casting hall"},
      {kind:"interact",zone:"teeth_river",target:"ferry_chain",label:"Lower the chain at the far landing"},
      {kind:"kill",zone:"mask_court",target:"mask_weaver",label:"Defeat Irix in the robing room"},
      {kind:"interact",zone:"throne",target:"last_veil",label:"Tear the veil on the causeway"}
    ],
    done:"The road home is open. If you pass the wall at Frosthaven, tell them the last watch is relieved.",
    reward:{ gold:3000, item:{ rarity:"unique", ilvl:25 }, skillPts:2, finale:true } },

  /* ===== OPTIONAL SIDE QUESTS — never block the main chain ===== */
  { id:"opt_north_1", name:"The Shardpeak Vigil", giver:"bryn", optional:true, pre:"q7",
    reminder:"Carry an ember from the shelter to the summit.",
    brief:"Take an ember from the last pilgrim shelter up to the frozen summit waystone. The windward ascent is a guarded shortcut. The sheltered path winds behind the ridge. Carry the fire whichever way you choose.",
    type:"kills", target:15, zone:"shardpeak_shrine",
    done:"I could see the summit from Frosthaven tonight. So could every traveler still out there. Take this from the stores. You've earned it.",
    reward:{ gold:280, item:{ rarity:"rare", ilvl:4 }, glyph:true } },
  { id:"opt_north_2", name:"The Deepfreeze Caverns", giver:"bryn", optional:true, pre:"q8",
    reminder:"Find Hoarfang at the frozen spring.",
    brief:"The ice over our hot spring used to melt by morning. Now even the steam freezes. Something we call Hoarfang has nested there. Drive it out of the Deepfreeze Caverns.",
    type:"killBoss", target:"hoarfang", zone:"deepfreeze_cavern",
    done:"I washed my hands in warm water this morning. I’d forgotten what that felt like.",
    reward:{ gold:300, item:{ rarity:"rare", ilvl:4 }, skillPts:1 } },
  { id:"opt_marsh_1", name:"The Songless", giver:"oris", optional:true, pre:"q10",
    reminder:"Listen for the singer in the Hollow Reeds.",
    brief:"Follow the trembling water through the Hollow Reeds. Someone at the submerged shrine is singing through the throats of the marshfolk. Find the conductor and silence it.",
    type:"kills", target:15, zone:"hollow_reeds",
    done:"Anwen came home singing. Badly, I’m glad to say. I’d know that voice anywhere.",
    reward:{ gold:500, item:{ rarity:"rare", ilvl:12 } } },
  { id:"opt_marsh_2", name:"The Choir's Hatchery", giver:"oris", optional:true, pre:"q11",
    reminder:"Find the nest in the Spawn Pools.",
    brief:"We saw one woman wade into the Spawn Pools. A dozen things came out wearing her face. Find the Brood Mother before she can breed again.",
    type:"killBoss", target:"brood_mother", zone:"spawn_pools",
    done:"We set nets across the outflow this morning. Caught two eels and a boot. I’ve never been so glad to see a boot.",
    reward:{ gold:600, item:{ rarity:"rare", ilvl:13 }, glyph:true } },
  { id:"opt_desert_1", name:"The Shattered Sentries", giver:"edran", optional:true, pre:"q13",
    reminder:"Break a flank guard at the quarry. The captain’s ward will fall.",
    brief:"Ambush the marching constructs at the crystal quarry in the Shard Flats. Two flank guards feed the captain's armor. Break a flank to sever the ward, or strike straight at the captain.",
    type:"kills", target:15, zone:"shard_flats",
    done:"Those stone feet have been shaking my desk for a month. Look. I can sign my name again.",
    reward:{ gold:650, item:{ rarity:"rare", ilvl:15 } } },
  { id:"opt_desert_2", name:"Tomb of the Chained", giver:"edran", optional:true, pre:"q14",
    reminder:"Follow the singing into the Chained Sanctum.",
    brief:"I heard singing through the door of the Chained Sanctum. An old king is down there. His jailers called him a god. End his captivity before Azram finds him.",
    type:"killBoss", target:"chained_sovereign", zone:"tomb_sanctum",
    done:"I found the prison accounts. The chains cost more than the palace. They built the city to keep that thing underground.",
    reward:{ gold:750, item:{ rarity:"rare", ilvl:16 }, glyph:true } },
  { id:"opt_cathedral_1", name:"The Missing Roll", giver:"edran", optional:true, pre:"q15", preDone:true,
    reminder:"Take the roll to the market memorial.",
    brief:"The watch roll lists twenty dead in Cinderwatch. I remember twenty-one. Find the roll in the courtyard passage and read it at the market memorial. The Revenants still answer to their names.",
    type:"interact", zone:"cathedral_cinderwatch",
    objectives:[
      {kind:"interact",zone:"cathedral_cinderwatch",target:"cinder_roll",label:"Find the watch roll in the courtyard passage"},
      {kind:"interact",zone:"cathedral_cinderwatch",target:"cinder_memorial",label:"Read the names at the ruined market memorial"}
    ],
    done:"Talla, the baker’s girl. She saved me the heel of every loaf. This time I’ll write her name first.",
    reward:{ gold:850, item:{ rarity:"rare", ilvl:18 } } },
  { id:"opt_cathedral_2", name:"Sound the Relief", giver:"edran", optional:true, pre:"q16", preDone:true,
    reminder:"Light the beacon by the fallen banners. The watch will see it from the far rampart.",
    brief:"Vael’s watch has waited centuries for relief. Ring the muster bell and light the beacon by the fallen banners. Once both signals sound, the Standard-Bearers can’t call them back.",
    type:"interact", zone:"cathedral_bastion",
    objectives:[
      {kind:"interact",zone:"cathedral_bastion",target:"bastion_beacon",label:"Light the beacon in the fallen banner court"},
      {kind:"interact",zone:"cathedral_bastion",target:"bastion_bell",label:"Ring the bell at the abandoned muster"}
    ],
    done:"Relieved at dawn. That was the whole order. The courier died on the bridge.",
    reward:{ gold:950, item:{ rarity:"rare", ilvl:20 }, glyph:true } },
  {id:"opt_cinders_1",name:"Cold Iron",giver:"vael",optional:true,pre:"q18",type:"interact",zone:"cinder_bastion",
    reminder:"Get into the furnace gallery and flood the intake. That’ll stop the bellows.",
    brief:"Two bellows feed the kiln. Flood the one in the furnace gallery. Choke the flue on the battlement. Each one you stop weakens the Tyrant’s eruption.",
    objectives:[
      {kind:"interact",zone:"cinder_bastion",target:"forge_intake",label:"Flood the furnace intake"},
      {kind:"interact",zone:"cinder_bastion",target:"forge_exhaust",label:"Choke the battlement flue"}
    ],
    done:"The last bellows sighs. For the first time since I came down here, I can hear the wind from home.",
    reward:{gold:1200,item:{rarity:"rare",ilvl:23},glyph:true}},
  {id:"opt_cinders_2",name:"The Price of Passage",giver:"vael",optional:true,pre:"q18",type:"interact",zone:"teeth_river",
    reminder:"Take the ledger and finish the ferryman.",
    brief:"Ossian took our fare and left my watch stranded. Steal his ledger or kill him and you can cross. Do both, and my watch can cross with you.",
    objectives:[
      {kind:"interact",zone:"teeth_river",target:"tithe_book",label:"Steal the ledger in the counting house"},
      {kind:"kill",zone:"teeth_river",target:"tithe_keeper",label:"Kill Ossian on the toll island"}
    ],
    done:"Listen. Boots on stone, two by two. My watch is coming home.",
    reward:{gold:1450,item:{rarity:"unique",ilvl:24}}},
  {id:"opt_cinders_3",name:"A Face of Her Own",giver:"vael",optional:true,pre:"q18",type:"interact",zone:"mask_court",
    reminder:"Break both mirrors before you face Irix.",
    brief:"Irix keeps two mirrors. One remembers your first fear. The other remembers who put a hand on your shoulder. Break both in the galleries and she’ll have to fight you alone.",
    objectives:[
      {kind:"interact",zone:"mask_court",target:"fear_glass",label:"Shatter the mirror of fear"},
      {kind:"interact",zone:"mask_court",target:"mercy_glass",label:"Shatter the mirror of mercy"}
    ],
    done:"For a moment I saw my wife again, laughing with her mouth full of bread. That’s the face I want to remember.",
    reward:{gold:1650,item:{rarity:"rare",ilvl:25},skillPts:1}},
];

// Old accepted bounties retain their original counters. New contracts use the named sites.
DATA.QUEST_JOURNEYS = {
  q1:{finish:"bell_quiet", legacy:"Thin the dead beyond Cinderwatch's gate.", legacyDone:"The fields breathe a little easier. Cinderwatch owes you this."},
  q5:{finish:"keepsake", legacy:"Cut down the creatures hunting along the Blackbough road.", legacyDone:"Beneath the notice, a purse and a bundle are pinned beside one word. PAID."},
  opt_north_1:{finish:"summit_lit", legacy:"Silence the corrupted sentries on Shardpeak.", legacyDone:"The pilgrims can travel safely now. Here, I put this aside for you."},
  opt_marsh_1:{finish:"shrine_herald", legacy:"Cut down the half-changed in the Hollow Reeds.", legacyDone:"Listen. You can hear the boards creak again. You’ve given us room to breathe."},
  opt_desert_1:{finish:"quarry_captain", legacy:"Thin the shard-touched guardians in the Shard Flats.", legacyDone:"My crew can get back to the dig. They asked me to give you this."}
};
DATA.legacyQuest = (q, record) => !!DATA.QUEST_JOURNEYS[q.id] && !!record && record.state!=="offered" && !record.journey;
DATA.questText = (q,record,done=false) => {
  if(DATA.legacyQuest(q,record))return DATA.QUEST_JOURNEYS[q.id][done?"legacyDone":"legacy"];
  if(done)return q.done;
  return q.rescueBrief?.[record?.rescued?.length??record?.count]||q.brief;
};
// A question about the next step uses the same target as the journal pin.
// A player can return to camp between opening a passage and facing its guardian.
DATA.QUEST_REMINDERS = {
  q1:{'site:watch_bell':"Look for the watch bell beside the road in the Ashen Fields. Ring it and stay close."},
  q8b:{trio:"The beacons are dark. Now it’s his guards. Put all three to rest and the temple opens."},
  q10:{
    'talk:dreams':"Talk to Olli. Ask him what happens when he falls asleep.",
    'talk:fear':"Ysra was right there at the water’s edge. Ask her what she saw."
  },
  q11:{
    'landmark:hamlet':"Find the empty stilt houses in the marsh. You’ll hear the bell from there.",
    'boss:drowned_ritual':"The way down is open. Look for the Ritual Heart in the flooded nave.",
    'boss:choirmaster':"You broke the Heart. Now find Vorthel in the nave. I want to see his orders."
  },
  q12:{'interact:mire_shard':"Go back to where she fell. The second Embershard is still in her chest."},
  q13:{
    'landmark:caravan':"Start in the caravan court. The old road runs right under the sand.",
    'interact:market_relay':"The guards are down. Go to the relay they were protecting and shut it off."
  },
  q14:{'interact:imprisoned_scholar':"The wardens are gone. Get Ilyan out of that cell."},
  q15:{
    'kill:azram':"The way to the throne is clear. Find Azram before he opens another gate.",
    'interact:fortress_map':"Go back to the throne. Take the map and the last Embershard."
  },
  q16:{
    'interact:cinder_oath':"The captain’s post is in the square. Go there and set Cinderwatch free.",
    'interact:trapped_soul':"Listen at the chapel walls. Each voice you hear is a soul you can still set free.",
    'kill:empty_archangel':"The chapels are quiet. Go up to the belfry. Whatever it says, that’s not Seraneth."
  },
  q17:{
    'guards:quieting_seal':"Each seal has a priest to guard it. You have to silence him first.",
    'interact:quieting_seal':"Break the seal the priest was guarding. There’s a piece of the sword underneath.",
    'interact:sword_piece':"Look where you broke the seal. Don’t leave a piece of the blade behind.",
    'interact:bastion_oath':"Take the pieces to the shrine in the Last Bastion. Make her sword whole again.",
    'kill:malthoron':"Take the blade to the Soul-Forge. Malthoron is waiting for you."
  },
  q18:{
    'kill:kiln_tyrant':"Get inside the Bastion. Kharos holds the casting hall.",
    'ferry:passage':"Ossian keeps his ledger in the counting house. Take it, or take his life.",
    'interact:ferry_chain':"Get to the far landing and lower the chain.",
    'kill:mask_weaver':"Irix is in the robing room, beyond the galleries.",
    'guards:veil_guard':"His guards hold the causeway. Break through to the veil.",
    'interact:last_veil':"Tear down the veil on the causeway. You’ll see the throne beyond it.",
    'boss:vethriss':"Remember the promise you made. Watch her shadow. Trust the blade."
  },
  opt_desert_1:{'actor:quarry_captain':"His ward is down. Go after the captain at the quarry."},
  opt_cathedral_1:{'interact:cinder_roll':"Look in the courtyard passage. The watch kept the roll there."},
  opt_cathedral_2:{'interact:bastion_bell':"Ring the bell at the abandoned muster. Let them hear it."},
  opt_cinders_1:{'interact:forge_exhaust':"One more flue. Block it up on the battlement."},
  opt_cinders_2:{
    'guards:book_guard':"Ossian’s collectors guard the counting house. Get past them and take the ledger.",
    'interact:tithe_book':"Look for the ledger in the counting house. We need those names.",
    'kill:tithe_keeper':"You have his ledger. Now go back for Ossian on the toll island."
  },
  opt_cinders_3:{
    'interact:fear_glass':"Find the mirror in the Gallery of Fear. Break the glass.",
    'interact:mercy_glass':"There’s still a mirror in the Gallery of Mercy. Shatter it."
  }
};
DATA.questReminder = (q,state) => {
  const record=state.quests[q.id];
  if(DATA.legacyQuest(q,record)||q.rescueBrief&&record?.rescued?.length)return DATA.questText(q,record);
  const guide=DATA.questGuide(state,q);
  const target=guide.target?.replace(/_\d+$/,'');
  // An optional objective may be behind a locked passage. Follow the
  // journal to the prerequisite, keeping the person in front of us.
  const task=guide.prerequisite&&DATA.QUESTS.find(p=>p.id===guide.prerequisite&&p.giver===q.giver)||q;
  if(target==='actor:quarry_captain'&&!DATA.CAMPAIGN.site(state,'quarry_left')&&!DATA.CAMPAIGN.site(state,'quarry_right'))return q.reminder;
  return DATA.QUEST_REMINDERS[task.id]?.[target]||task.reminder;
};
DATA.questXP = (q,level) => q.reward.xp || Math.floor(DATA.xpForLevel(level) * ({killBoss:.7,ritual:.6,beacons:.55}[q.type] || .4));
DATA.questRewardLines = function(reward){
  const lines=[];
  if(reward.xp)lines.push(reward.xp+" XP");
  if(reward.gold)lines.push(reward.gold+" gold");
  if(reward.skillPts)lines.push(reward.skillPts+" talent point"+(reward.skillPts>1?"s":""));
  if(reward.attrPts)lines.push(reward.attrPts+" attribute point"+(reward.attrPts>1?"s":""));
  if(reward.item)lines.push(reward.item.rarity+" equipment");
  if(reward.glyph)lines.push("a glyph");
  if(reward.consumable)lines.push(DATA.CONSUMABLES[reward.consumable].name);
  return lines;
};

/* quest log grouping — the 5-act spine, then the optional Ashen Marches side region */
DATA.QUEST_ACTS = [
  { rn:"I",   name:"The Fallen North",          quests:["q7","q8","q8b","q9","opt_north_1","opt_north_2"] },
  { rn:"II",  name:"The Weeping Marsh",          quests:["q10","q11","q12","opt_marsh_1","opt_marsh_2"] },
  { rn:"III", name:"The City Beneath the Sand",  quests:["q13","q14","q15","opt_desert_1","opt_desert_2"] },
  { rn:"IV",  name:"The Shattered Cathedral",    quests:["q16","q17","opt_cathedral_1","opt_cathedral_2"] },
  { rn:"V",   name:"The Throne of Cinders",      quests:["q18","opt_cinders_1","opt_cinders_2","opt_cinders_3"] },
  { rn:"✦",   name:"The Ashen Marches",          quests:["q1","q2","q3","q4","q5","q6"], optional:true },
];

/* =====================  NPCS  =====================
   Speaker IDs select the recorded takes. Legacy profile data remains for old maps.
   talk: conversation topics — the player can ask, they answer. */
DATA.NPCS = {
  vessa: { id:"vessa", name:"Captain Vessa Marn", role:"quest",
    pal:{ armor:"#5a5040", trim:"#8a6a30", skin:"#c0987a", cloth:"#4a3028", hair:"#6a5848" },
    voice:{ pitch: 185, formant: 1050, rate: 9 },
    greet:["The gate holds. Barely.","Still on your feet? Good.","Make it quick — the watch changes at dusk."],
    talk:[
      { q:"What happened to the Marches?", a:"Ten years back the graves stopped staying shut. We pulled everyone behind the palisade and called it a town. Before that, Cinderwatch was just a toll gate with ambitions." },
      { q:"Who's left to fight?", a:"Me, Brom, and whoever the road washes up. You, apparently. The legions went south the year the bells started — none came back to say why." },
      { q:"Any advice?", a:"Touch every waystone you pass. Keep a healing draught on your belt. And never trust a quiet graveyard." },
    ] },
  korrin: { id:"korrin", name:"Korrin the Smith", role:"vendor", stock:"arms",
    pal:{ armor:"#6a5a48", trim:"#3a3a3a", skin:"#a8826a", cloth:"#3a3430", hair:"#1a1410" },
    voice:{ pitch: 92, formant: 620, rate: 6.5 },
    greet:["Steel doesn't lie. People do.","Buying, selling, or wasting my coal?","Forge is hot. Talk fast."],
    talk:[
      { q:"Tell me about the Forge Altar.", a:"That anvil was here when my grandfather learned the trade. Try it with three matching glyphs. Lay them down, strike once, and see what you get." },
      { q:"What about glyphs?", a:"Fit one in a socket and you can put fire on a blade. Fit a whole set in the right order and the blade earns a name of its own." },
      { q:"Where did you learn the trade?", a:"North, where the iron comes out of the ground angry. Down here the ore's lazy but the customers are motivated." },
    ] },
  maesa: { id:"maesa", name:"Old Maesa", role:"vendor", stock:"herbs",
    pal:{ armor:"#4a4438", trim:"#6a8a5a", skin:"#b89a80", cloth:"#3a4438", hair:"#cccccc" },
    voice:{ pitch: 235, formant: 1300, rate: 7 },
    greet:["Drink slowly. Or don't, the way things are going.","I can smell the crypt on you, dear.","Potions, scrolls, and unwanted advice."],
    talk:[
      { q:"What do you hear at night?", a:"Singing, dear. Down south, by the old chapel. The dead don’t sing, you understand. Something sings to them. That’s worse.",
        after:{when:"q4",a:"Rain on the shutters. A cat on the roof. Last night I heard Brom snoring up on the wall. Lovely, all of it."} },
      { q:"How do your draughts work?", a:"Red for your wounds. Blue for aether. If you need both, take a Cinder Tonic. Tastes like the bottom of a kettle, but it works." },
      { q:"Were you born here?", a:"Born? No. Stranded, married, widowed, and rooted — in that order. The Marches keep whoever stops walking." },
    ] },
  /* ---- townsfolk ---- */
  brom: { id:"brom", name:"Guardsman Brom", role:"villager",
    pal:{ armor:"#4e4a42", trim:"#6a5a30", skin:"#b08a6a", cloth:"#3a342c", hair:"#4a3a28" },
    voice:{ pitch: 112, formant: 700, rate: 6 },
    greet:["Gate's behind me. Stays that way.","You hear something out there? ...Never mind.","Captain says watch the road. I watch the road."],
    talk:[
      { q:"Long shift?", a:"Eleven years, give or take a nap. The trick is to count the gravestones you can see. If the number changes, ring the bell." },
      { q:"Scared?", a:"Of the dead? No. They're slow and they don't take wages. It's the singing ones that put a stone in my boot." },
    ] },
  lysa: { id:"lysa", name:"Widow Lysa", role:"villager", wander:true,
    pal:{ armor:"#4a3e44", trim:"#7a6a78", skin:"#c8a088", cloth:"#3a3038", hair:"#2a2024" },
    voice:{ pitch: 205, formant: 1150, rate: 7.5 },
    greet:["Mind the well after dark.","You walk like my Tomas did. Heavy on the left.","The bread's better on market days. We don't have market days."],
    talk:[
      { q:"Who was Tomas?", a:"Wall-guard, third watch. He's in the burial ground now — and thanks to people like you, he's STAYED there all winter. That's the kindest thing anyone's done for me." },
      { q:"Why stay in Cinderwatch?", a:"And go where? The roads belong to the dead and the fields belong to the crows. At least here the walls are honest about what they're for." },
    ] },
  pip: { id:"pip", name:"Pip", role:"villager", wander:true,
    pal:{ armor:"#5a4a34", trim:"#8a6a3a", skin:"#caa183", cloth:"#46382a", hair:"#7a4a22" },
    voice:{ pitch: 330, formant: 1600, rate: 11 },
    greet:["Did you really fight the dead? What did they smell like?","I dropped that coin back in the well. It looked at me!","Maesa says I'm not allowed near your potions anymore."],
    talk:[
      { q:"Shouldn't you be indoors?", a:"But I’m on watch! Brom says to scream if I see anything with too many arms. Want to hear me practice?" },
      { q:"What was wrong with the coin?", a:"It had a little green face. I turned it over to see the other side, and the eyes followed me." },
    ] },
  hask: { id:"hask", name:"Drover Hask", role:"villager",
    pal:{ armor:"#56503e", trim:"#4a3a2a", skin:"#a8886a", cloth:"#3c362c", hair:"#5a5248" },
    voice:{ pitch: 135, formant: 800, rate: 6.5 },
    greet:["Cart's not for hire. Cart's not moving. Cart stays.","Roads used to go somewhere, you know.","If you're headed north, take a second pair of boots."],
    talk:[
      { q:"What happened to your ox?", a:"Henrik ate something in the Blackbough. First he broke the yoke. Then he chased me up a tree. That’s the last I saw of him." },
      { q:"Where did the roads go?", a:"South to the river ports, east to the abbey towns. Now? The fields road ends at a crypt and the north road ends at a monastery that locked its own doors. Make of that what you will." },
    ] },
  /* the notice board "speaks" in pinned parchment */
  board: { id:"board", name:"the notice board", role:"board", voice:{ pitch: 60, formant: 400, rate: 4 }, greet:[] },

  /* ---- generic wandering villagers (placed per-hub via cfg.style.villagers; reusable, drift about) ---- */
  villager_fisher: { id:"villager_fisher", name:"a fisher", role:"villager", wander:true,
    pal:{ armor:"#46504a", trim:"#6a7a5a", skin:"#bfa088", cloth:"#3a4a3e", hair:"#4a4238" },
    voice:{ pitch: 150, formant: 880, rate: 6.5 },
    greet:["Nets come up empty. Water's too still.","Caught nothing but a boot and a bad feeling.","Mind the reeds — some nights they grab back."],
    talk:[{ q:"How’s the fishing?", a:"Used to be eels thick as my arm. Now the lines come up cut clean, like something down there’s tidy about it." }] },
  villager_smith: { id:"villager_smith", name:"a smith's hand", role:"villager", wander:true,
    pal:{ armor:"#5a4a3a", trim:"#3a3a3a", skin:"#a8826a", cloth:"#33302c", hair:"#2a1f18" },
    voice:{ pitch: 105, formant: 680, rate: 6 },
    greet:["Bellows won't pump themselves.","Hot work. Honest work.","Watch the sparks, friend."],
    talk:[{ q:"Busy at the forge?", a:"Always. Folk break more steel running than fighting these days. I just keep the coals fed." }] },
  villager_refugee: { id:"villager_refugee", name:"a refugee", role:"villager", wander:true,
    pal:{ armor:"#4a4038", trim:"#6a5a48", skin:"#c0a088", cloth:"#3c342c", hair:"#3a3028" },
    voice:{ pitch: 195, formant: 1080, rate: 7 },
    greet:["We walked here from somewhere worse.","Can you spare a little food?","The walls hold. That's enough for today."],
    talk:[{ q:"Where are you from?", a:"A village with no name left worth saying. We followed the road till it found walls. Now we wait, and we're good at it." }] },
  villager_digger: { id:"villager_digger", name:"a digger", role:"villager", wander:true,
    pal:{ armor:"#6a5a3e", trim:"#8a6a3a", skin:"#b8906a", cloth:"#4a3c28", hair:"#5a4630" },
    voice:{ pitch: 128, formant: 760, rate: 6.5 },
    greet:["Sand gets everywhere. EVERYWHERE.","We dig down. Things dig up. We meet in the middle.","Found a door yesterday. Wish we hadn't."],
    talk:[{ q:"What are you digging for?", a:"Whatever the diggers before us were digging for. Nobody asks anymore. The pay's in water, and water's enough." }] },
  villager_soldier: { id:"villager_soldier", name:"an off-duty soldier", role:"villager", wander:true,
    pal:{ armor:"#4e4a42", trim:"#7a3a30", skin:"#b08a6a", cloth:"#33302a", hair:"#3a2e22" },
    voice:{ pitch: 118, formant: 720, rate: 6 },
    greet:["At ease. I'm off the wall till dawn.","You fight? Good. We're short.","Sharpen it twice. You'll forget the second time when it counts."],
    talk:[{ q:"How’s the watch?", a:"Quiet, which is the worst kind. Quiet means they’re deciding something. I’d rather they just came." }] },
  villager_child: { id:"villager_child", name:"a camp child", role:"villager", wander:true,
    pal:{ armor:"#5a4a34", trim:"#8a6a3a", skin:"#caa183", cloth:"#46382a", hair:"#7a4a22" },
    voice:{ pitch: 320, formant: 1580, rate: 11 },
    greet:["Are you a hero? You look like one. Mostly.","I’m supposed to stay near the well.","I saw a ghost! Well, it might have been a goat."],
    talk:[{ q:"Shouldn't you be inside?", a:"I’m the lookout! See my whistle? If I see a ghost, everyone will know." }] },

  /* ---- ACT I: Frosthaven ---- */
  sera: { id:"sera", name:"Warden-Aspect Seraneth", role:"quest",
    pal:{ armor:"#c8c4b8", trim:"#80a0c0", skin:"#d0c0b0", cloth:"#5a6878", hair:"#e8e4d0" },
    voice:{ pitch: 165, formant: 980, rate: 8 },
    greet:["You came through the light and lived. Few did.","Sometimes I reach for my sword. I still expect it to be there.","Come by the fire. What have you seen?"],
    talk:[
      { q:"What was that light?", a:"You saw the Sunderstone break. I shattered it beneath Mount Karrhal to stop the Render. For one bright moment, I thought the war was over." },
      { q:"What was the Sunderstone?", a:"For three hundred years I stood guard over it. As long as it held, nothing in Hell could open a road into our world. Then the Render found a way to turn it against us." },
      { q:"What are the Embershards?", a:"The three pieces of the Sunderstone’s heart. Together they can restore the Core. Even one can wake the dead. Ask Bryn what came knocking at the gate." },
      { q:"What happened to you?", a:"I threw my sword into the stone to stop the Render. The light went straight through me. I can still feel the weight of the armor I left behind. I wonder what it remembers." },
      { q:"What happened to your sword?", a:"The Choir carried off the hilt, the edge and the point. That blade could cut through a spell and set a soul free. Now I know what they were afraid of." },
    ] },
  bryn: { id:"bryn", name:"Bryn the Survivor", role:"quest",
    pal:{ armor:"#5a5246", trim:"#7a5a30", skin:"#c0987a", cloth:"#3a342a", hair:"#3a2a1a" },
    voice:{ pitch: 130, formant: 760, rate: 7 },
    greet:["Our own dead came back. They begged us to put them down.","You’re back. Come sit by the fire.","You hear that humming under the mountain? Don’t listen too long."],
    talk:[
      { q:"What happened here?", a:"The Render's invasion killed our warriors. Then the stone broke, and they... got up. But they're not mindless. My brother knew my name. Asked me to let him go. So I did." },
      { q:"What's in the mines?", a:"Three people hid in the mines. Bits of the mountain came right through the roof. If you hear someone calling, make sure they’re still alive.", until:"q8" },
    ] },
  opening_mara: { id:"opening_mara", name:"Mara", role:"resident", pal:{cloth:"#657780",skin:"#c0987a"},
    greet:["We would still be out there without you."], talk:[{q:"Are you both all right?",a:"Iven can feel his hands again. That is enough for tonight."}] },
  opening_iven: { id:"opening_iven", name:"Iven", role:"resident", pal:{cloth:"#725c4b",skin:"#b58c70"},
    greet:["A roof. A fire. I can feel my hands again."],
    talk:[{q:"What happened to your caravan?",a:"Halla cut our cart loose. Told us to follow the ruts back to the wall. Last I saw of her was that old red coat, up on the box.",
      after:{when:"homecoming",a:"Halla cut us loose so we could get back to the wall. I finally got to thank her. She made me promise to mend the harness."}}] },
  halla: { id:"halla", name:"Halla", role:"resident", pal:{cloth:"#a34d32",skin:"#bb8566"},
    greet:["You’re the one who drew that map. Come here. Let me get a good look at you."],
    talk:[
      {q:"How did you find the way back?",a:"I knew the bend in the river from your lantern marks. Then we found those little bells on the pass. By then it was snowing so hard I had to steer by ear."},
      {q:"Who made it home?",a:"All five drivers. Nine of the wounded. There were three we buried by the river. I’ve just been round to tell their families."},
      {q:"Where will you go next?",a:"Today? To bed. Tomorrow you can pick the road. With your charts I can get us to the start of any one of them."}
    ] },
  hewn: { id:"hewn", name:"Hewn the Frostsmith", role:"vendor", stock:"arms",
    pal:{ armor:"#5a5a5e", trim:"#3a3a3e", skin:"#a88468", cloth:"#2e2e30", hair:"#1a1410" },
    voice:{ pitch: 96, formant: 640, rate: 6 },
    greet:["Steel's the only thing the cold doesn't ruin.","Buying? My forge runs whether you do or not.","Know what Frosthaven still exports? Me and trouble."],
    talk:[
      { q:"What can you do for my gear?", a:"I’ve got steel for sale. For glyphs and reforging, use the altar. Mind the coals. Took me all morning to get them lit." },
      { q:"How bad is it out there?", a:"Worse every week. The dead used to stay buried under Karrhal. A man shouldn’t have to kill his own sergeant twice." },
    ] },
  wenna: { id:"wenna", name:"Quartermaster Wenna", role:"vendor", stock:"herbs",
    pal:{ armor:"#4a4a40", trim:"#7a6a40", skin:"#c0a080", cloth:"#3a3830", hair:"#8a8276" },
    voice:{ pitch: 210, formant: 1180, rate: 8 },
    greet:["Draughts, scrolls, and what's left of the larder.","Don’t wait till you can barely stand to reach for a bottle.","Take a scroll of passage. Frosthaven's worth coming back to. Barely."],
    talk:[
      { q:"What do you have?", a:"Healing draughts and aether. Scrolls of passage and insight. I get the odd Cinder Tonic, but they go fast." },
      { q:"Who's the pale one by the fire?", a:"Calls herself Seraneth. Walked out of the light the day the mountain broke and hasn't been quite solid since. Listen to her anyway. She knows things none of us should." },
    ] },
  /* ---- ACT II: Greywater Landing ---- */
  oris: { id:"oris", name:"Ferryman Oris", role:"quest",
    pal:{ armor:"#46504a", trim:"#5a7a68", skin:"#a8927a", cloth:"#2e3a32", hair:"#4a4438" },
    voice:{ pitch: 108, formant: 700, rate: 6 },
    greet:["Keep your voice. Out here, that's wealth.","I keep their names in the ferry book.","Mind the last step. That’s where they went over."],
    talk:[
      { q:"What is the Quieting?", a:"First words fail you. Then dreams. Then even fear. Then one morning you walk into the marsh and you don't come back, and you're smiling the whole way. The Silent Choir calls it a mercy." },
      { q:"Did a driver named Halla come this way?", a:"Silver hair, red coat? The Choir took her carts across on my boat. She stayed on the bank with the wounded. I lent her a map. It was already out of date." },
      { q:"Who are the Silent Choir?", a:"They used to sing at funerals. My brother paid them to sing for our mother. That’s why I let them cross after dark. I thought they’d come to bury someone." },
    ] },
  /* ---- ACT III: The Dig Camp ---- */
  edran: { id:"edran", name:"Archivist Edran Vael", role:"quest", home:"khalcamp",
    pal:{ armor:"#4a4438", trim:"#8a7444", skin:"#c8b09a", cloth:"#3a352c", hair:"#d8d4cc" },
    voice:{ pitch: 122, formant: 820, rate: 6 },
    greet:["Come into the shade. Let me see what you found.","I had a courtyard here yesterday. Mind the edge.","Hear that ticking? It started again at dawn."],
    talk:[
      { q:"What is this place?", a:"Khal-Zahir. Three centuries missing from the histories, and I found the names of its kings on a potter’s bill. See that black line? That’s how deep the city was buried." },
      { q:"What do the symbols mean?", a:"The little circles stand for people. I know because I found one beside my own name. The long lines show where a gate can take you. That one leads to the street where I grew up." },
      { q:"Do you know a woman called Halla?", a:"She brought a whole camp of people through the quarry. Then the road folded back on itself. She came past us three times that day. On the third pass, she didn’t recognize me." },
      { q:"Who is gathering the shards?", a:"The bills bear Malthoron’s seal. There’s a second hand in the margins, correcting his sums. I’d like to meet the man who can tell a king he’s wrong." },
    ] },
  /* ---- ACT V: The Breach ---- */
  vael: { id:"vael", name:"The Last Watchman", role:"quest",
    pal:{ armor:"#5a3a34", trim:"#a05030", skin:"#b08a72", cloth:"#3a221c", hair:"#2a1a14" },
    voice:{ pitch: 162, formant: 940, rate: 6 },
    greet:["Mind that gate behind you. Something followed you in.","The demons here fight each other as often as us. Small mercies.","I know whose voice you heard on the other side."],
    talk:[
      { q:"How did the Watch survive here?", a:"Each band of demons holds a soul. Free it and you’ll feel your strength return. We left draughts by the siege engine and at the gates." },
      { q:"Why are there three idols here?", a:"My watch took one from each of the three rulers. Look close. You can see how each will fight. When a ruler falls, we light the broken idol to guide our dead home." },
      { q:"How do I cross Hell?", a:"Turn the siege engine on the Bastion. At the river, steal the ledger or kill the ferryman. In the court, break the mirrors unless you fancy fighting three of Irix." },
      { q:"Where are we?", a:"The Breach. We built this outpost on the Hell side of the gate. Look down at the ash. All those tracks lead toward our world." },
      { q:"How did you recognize Vethriss?", a:"He wore my wife’s face. He sang our wedding song, even got the words wrong where she used to. Then I saw his shadow on the tent." },
    ] },
  /* ---- the war-caravan: travelling vendors who follow the front into every camp ---- */
  sutler_smith: { id:"sutler_smith", name:"Sutler Vannick", role:"vendor", stock:"arms",
    pal:{ armor:"#5a5046", trim:"#7a5a30", skin:"#a8826a", cloth:"#34302a", hair:"#2a2018" },
    voice:{ pitch: 100, formant: 660, rate: 6 },
    greet:["The caravan goes where the dying do. Good for business, bad for sleep.","Steel, sockets, and no questions. What'll it be?","Bought this stock off three dead armies. They won't mind."],
    talk:[
      { q:"You follow the fighting?", a:"Where else? A smith needs broken men and full purses, and your war provides both. The altar travels with me — glyphs, reforging, the strange work. Lay your goods on it and strike." },
      { q:"How’s trade?", a:"Grim as the weather and twice as steady. Every camp you reach, I set up shop. Keep clearing the road and we’ll both get rich or dead." },
    ] },
  sutler_quarter: { id:"sutler_quarter", name:"Sutler Maud", role:"vendor", stock:"herbs",
    pal:{ armor:"#4a4a40", trim:"#7a6a40", skin:"#c0a080", cloth:"#3a3830", hair:"#9a9286" },
    voice:{ pitch: 206, formant: 1160, rate: 8 },
    greet:["Draughts and scrolls, love. What are you short of?","I’ve buried enough customers this week. Take care of yourself.","Passage scrolls in stock — always keep a way home.","Stock's thin this far out, but it's real."],
    talk:[
      { q:"What have you got?", a:"Healing and aether by the bottle. Scrolls of passage to get you home, and a scroll of insight if you’ve found something strange." },
      { q:"You're not afraid out here?", a:"Terrified, dear. That's why I sell the potions instead of needing them. Now — buying, or just keeping an old woman company?" },
    ] },
  /* ---- rescuable survivors (the Abandoned Mines) — click to free them ---- */
  surv_miner: { id:"surv_miner", name:"Halvar, Trapped Miner", role:"survivor",
    pal:{ armor:"#5a4a38", trim:"#3a2e22", skin:"#b89070", cloth:"#4a3c2c", hair:"#3a2c1c" },
    voice:{ pitch: 128, formant: 760, rate: 7 },
    rescue:["You came! Gods, someone actually came. I'll run for the surface. Don't let them follow!","I thought I'd die in the dark down here. Bless you, stranger.","The light — you brought the light. I can make the gate from here. Go, go!"] },
  surv_woman: { id:"surv_woman", name:"Frightened Townswoman", role:"survivor",
    pal:{ armor:"#4a3e44", trim:"#7a6a78", skin:"#c8a088", cloth:"#3a3038", hair:"#2a2024" },
    voice:{ pitch: 218, formant: 1180, rate: 8 },
    rescue:["Are you real? Oh, thank the gods. Please, get me out of here.","My children made it to camp. I stayed to hold the door. I can let go now.","I won’t look back. I won’t. Just show me the way."] },
  surv_watch: { id:"surv_watch", name:"Wounded Watchman", role:"survivor",
    pal:{ armor:"#4e4a42", trim:"#6a5a30", skin:"#a8826a", cloth:"#33302a", hair:"#4a3a28" },
    voice:{ pitch: 110, formant: 700, rate: 6 },
    rescue:["Took an axe to the leg holding this tunnel. Worth it, if you're getting the others out too.","Don't waste tears on me — just get me where I can hold a spear again.","Frosthaven still stands? Then I've something left to guard. Up we go."] },
  surv_elder: { id:"surv_elder", name:"Old Delver", role:"survivor",
    pal:{ armor:"#48443a", trim:"#5a4a30", skin:"#bca890", cloth:"#34302a", hair:"#cccccc" },
    voice:{ pitch: 150, formant: 880, rate: 5.5 },
    rescue:["Forty years in these cuts and they nearly became my grave. Thank you, child.","I heard it singing under the rock. Don't listen, whatever you do. Now — out.","Old bones, but they'll carry me to the gate. After you."] },
  /* a survivor you pulled from the mines — now back in Frosthaven, and terrified ---- */
  freed: { id:"freed", name:"Halvar, Freed from the Mines", role:"quest",
    pal:{ armor:"#5a4a38", trim:"#7a5a30", skin:"#b89070", cloth:"#3a342c", hair:"#4a3a26" },
    voice:{ pitch: 134, formant: 770, rate: 7 },
    greet:["You got me out. Now let me return the favor.","I saw Korvath down there. He’s walking again.","Stay clear of the temple until the barrier falls."],
    talk:[
      { q:"What did you see down there?", a:"Korvath, at the temple. Every time the stone in his chest flared, another answered under the snow. I helped bury that man. I’d know him anywhere." },
      { q:"How do I lower the barrier?", a:"Find the three green beacons in the Fallen North. They feed the barrier and call up the dead. Smash the last one and his Oathsworn will come for you.", until:"q8b",
        after:{when:"beacons",a:"You’ve done your part with the beacons. Now it’s his guards. As long as one of them stands, the barrier holds."} },
      { q:"Who are the Oathsworn?", a:"Korvath’s three best guards. Brokkar throws axes. Vandil leaps at you with a spear. When Sigrun starts spinning, stay clear of her blade. Put all three to rest and the temple opens.", until:"q8b" },
    ] },
};
DATA.SURVIVOR_IDS = ["surv_miner", "surv_woman", "surv_watch", "surv_elder"];

/* =====================  ZONES  ===================== */
// fixedMusic preserves the first outdoor area's theme outside each town.
// Towns/camps keep their own music; other zones use the exploration pool.
DATA.ZONES = {
  town:   { id:"town",   name:"Cinderwatch",        kind:"town",   theme:"town",   dark:0.42, lvl:0, music:"town" },
  fields: { id:"fields", fixedMusic:true, name:"The Ashen Fields",   kind:"wild",   theme:"fields", dark:0.55, lvl:2, music:"wild",
            spawns:["risen","bone_archer","grave_hound","cult_acolyte"], density:0.012 },
  crypt1: { id:"crypt1", name:"Sunken Crypt — Hollows", kind:"dungeon", theme:"crypt", dark:0.74, lvl:4, music:"dungeon",
            spawns:["risen","bone_archer","crypt_widow","cult_acolyte","tomb_husk"], boss:"gravecaller" },
  crypt2: { id:"crypt2", name:"Sunken Crypt — The Vigil", kind:"dungeon", theme:"vigil", dark:0.78, lvl:6, music:"dungeon",
            spawns:["risen","tomb_husk","fallen_blade","crypt_widow","bone_archer"], boss:"morthul" },
  chapel: { id:"chapel", name:"The Ruined Chapel", kind:"dungeon", theme:"chapel", dark:0.72, lvl:5, music:"dungeon",
            spawns:["cult_acolyte","cult_zealot","risen","fallen_blade"], boss:"vicar" },
  forest: { id:"forest", name:"The Blackbough", kind:"wild", theme:"forest", dark:0.64, lvl:6, music:"wild",
            spawns:["grave_hound","blight_wasp","fen_stalker","thorn_shambler","cult_zealot"], density:0.014 },
  monastery1: { id:"monastery1", name:"Greymonastery — Cloister", kind:"dungeon", theme:"monastery", dark:0.72, lvl:8, music:"dungeon",
            spawns:["fallen_blade","cult_zealot","cult_acolyte","gloom_shade","tomb_husk"] },
  monastery2: { id:"monastery2", name:"Greymonastery — Sanctum", kind:"dungeon", theme:"monastery", dark:0.76, lvl:9, music:"dungeon",
            spawns:["fallen_blade","gloom_shade","cult_zealot","blight_wasp","tomb_husk"], boss:"vellath" },

  /* ===== ACT I — The Fallen North (the game begins here) ===== */
  frosthaven_approach: { id:"frosthaven_approach", artZone:"north_wild", name:"The Road to Frosthaven", kind:"wild", theme:"snowwild", dark:0.53, lvl:1,
    fixedMusic:true, musicTrack:"fallenNorth", music:"wild", opening:true, spawns:[] },
  frosthaven: { id:"frosthaven", musicTrack:"frosthaven", name:"Frosthaven", kind:"camp", theme:"snowwild", dark:0.40, lvl:1, music:"town", home:true },
  north_wild: { id:"north_wild", fixedMusic:true, musicTrack:"fallenNorth", name:"The Fallen North", kind:"wild", theme:"snowwild", dark:0.48, lvl:2, music:"wild",
            spawns:["frost_risen","frost_archer","ice_lurker","shard_thrall"] },
  mines: { id:"mines", musicTrack:"fallenNorth", name:"The Abandoned Mines", kind:"dungeon", theme:"mine", dark:0.80, lvl:3, music:"dungeon",
            spawns:["frost_risen","ice_lurker","shard_thrall","barb_guard"] },
  shattered_temple: { id:"shattered_temple", musicTrack:"fallenNorth", name:"The Shattered Temple", kind:"dungeon", theme:"temple", dark:0.74, lvl:5, music:"dungeon",
            spawns:["frost_risen","frost_archer","barb_guard","shard_thrall"], boss:"korvath" },

  /* ===== ACT II — The Weeping Marsh ===== */
  marshcamp: { id:"marshcamp", musicTrack:"marshTown", name:"Greywater Landing", kind:"camp", theme:"marsh", dark:0.46, lvl:11, music:"town" },
  weeping_marsh: { id:"weeping_marsh", fixedMusic:true, musicTrack:"marsh", name:"The Weeping Marsh", kind:"wild", theme:"marsh", dark:0.56, lvl:12, music:"wild",
            spawns:["drowned_dead","bog_bloat","marsh_wretch","silent_cultist"] },
  drowned_crypt: { id:"drowned_crypt", musicTrack:"marsh", name:"Abandoned Monastery — Flooded Crypts", kind:"dungeon", theme:"drowned", dark:0.82, lvl:12, music:"dungeon",
            spawns:["drowned_dead","bog_bloat","marsh_wretch","lure_child"] },
  ritual_site: { id:"ritual_site", musicTrack:"marsh", name:"The Choir's Ritual", kind:"dungeon", theme:"drowned", dark:0.78, lvl:14, music:"dungeon",
            spawns:["silent_cultist","drowned_dead","lure_child","bog_bloat"], boss:"mire_mother" },
  /* ---- optional side-quest sub-zones (Acts I–III) ---- */
  shardpeak_shrine: { id:"shardpeak_shrine", musicTrack:"fallenNorth", name:"The Shardpeak Shrine", kind:"dungeon", theme:"snowwild", dark:0.52, lvl:3, music:"dungeon",
            spawns:["frost_risen","frost_archer","ice_lurker","shard_sentinel","rimebound_guardian"] },
  deepfreeze_cavern: { id:"deepfreeze_cavern", musicTrack:"fallenNorth", name:"The Deepfreeze Caverns", kind:"dungeon", theme:"icecave", dark:0.58, lvl:4, music:"dungeon",
            spawns:["frost_risen","ice_lurker","shard_thrall","shatter_wasp","glacial_crawler"], boss:"hoarfang" },
  hollow_reeds: { id:"hollow_reeds", musicTrack:"marsh", name:"The Hollow Reeds", kind:"dungeon", theme:"marsh", dark:0.62, lvl:12, music:"dungeon",
            spawns:["drowned_dead","bog_bloat","song_thrall","choir_herald"] },
  spawn_pools: { id:"spawn_pools", musicTrack:"marsh", name:"The Spawn Pools", kind:"dungeon", theme:"drowned", dark:0.85, lvl:13, music:"dungeon",
            spawns:["drowned_dead","silent_cultist","marsh_larvae","brood_mother"], boss:"brood_mother" },
  shard_flats: { id:"shard_flats", musicTrack:"desert", name:"The Shard Flats", kind:"dungeon", theme:"desert", dark:0.44, lvl:15, music:"dungeon",
            spawns:["sand_raider","dune_shade","gilt_construct","shard_construct","crystal_marauder"] },
  tomb_sanctum: { id:"tomb_sanctum", musicTrack:"desert", name:"Tomb of the Chained Sovereign", kind:"dungeon", theme:"tombs", dark:0.8, lvl:16, music:"dungeon",
            spawns:["tomb_guard","soul_chained","gilt_construct","gilded_thrall","prisoned_shade"], boss:"chained_sovereign" },

  /* ===== ACT III — The City Beneath the Sand ===== */
  khalcamp: { id:"khalcamp", musicTrack:"desertTown", name:"The Dig Camp", kind:"camp", theme:"desert", dark:0.42, lvl:14, music:"town" },
  desert_wastes: { id:"desert_wastes", fixedMusic:true, musicTrack:"desert", name:"The Shifting Wastes", kind:"wild", theme:"desert", dark:0.46, lvl:15, music:"wild",
            spawns:["sand_raider","tomb_guard","dune_shade","soul_chained"] },
  sand_tombs: { id:"sand_tombs", musicTrack:"desert", name:"The Shifting Tombs", kind:"dungeon", theme:"tombs", dark:0.78, lvl:15, music:"dungeon",
            spawns:["tomb_guard","soul_chained","sand_raider","gilt_construct"] },
  underground_market: { id:"underground_market", artZone:"khal_palace", name:"Khal-Zahir — Underground Market", kind:"dungeon", theme:"palace", dark:0.68, lvl:15, music:"dungeon", spawns:["gilt_construct","sand_raider","soul_chained"] },
  khal_palace: { id:"khal_palace", musicTrack:"desert", name:"Palace of Khal-Zahir", kind:"dungeon", theme:"palace", dark:0.74, lvl:17, music:"dungeon",
            spawns:["tomb_guard","gilt_construct","dune_shade","soul_chained"], boss:"azram" },

  /* ===== ACT IV — The Shattered Cathedral ===== */
  cathedral1: { id:"cathedral1", musicTrack:"cathedral", name:"The Shattered Cathedral", kind:"dungeon", theme:"cathedral", dark:0.78, lvl:18, music:"dungeon",
            spawns:["hollow_knight","phantom_lancer","fallen_standard","choir_priest","soul_eater","memory_wraith","bell_colossus","glass_widow"], boss:"empty_archangel" },
  cathedral2: { id:"cathedral2", musicTrack:"cathedral", name:"The Cathedral Heart", kind:"dungeon", theme:"cathedral", dark:0.80, lvl:20, music:"dungeon",
            spawns:["hollow_knight","phantom_lancer","fallen_standard","choir_priest","memory_wraith","soul_eater","bell_colossus","glass_widow"], boss:"malthoron" },
  cathedral_cinderwatch: { id:"cathedral_cinderwatch", artZone:"cathedral1", musicTrack:"cathedral", name:"Cinderwatch Remembered", kind:"dungeon", theme:"cathedral", dark:0.57, lvl:18, music:"dungeon", memoryParent:"cathedral1",
            memoryQuest:"q16", gateHint:"Enter the ember gate in Cinderwatch chapel.",
            spawns:["hollow_knight","phantom_lancer","fallen_standard","memory_wraith","soul_eater","glass_widow"] },
  cathedral_bastion: { id:"cathedral_bastion", artZone:"cathedral2", musicTrack:"cathedral", name:"The Last Bastion’s Echo", kind:"dungeon", theme:"cathedral", dark:0.61, lvl:20, music:"dungeon", memoryParent:"cathedral2",
            memoryQuest:"q17", gateHint:"Enter the Bastion gate in the breached procession.",
            spawns:["hollow_knight","phantom_lancer","fallen_standard","choir_priest","bell_colossus"] },

  /* ===== ACT V — The Throne of Cinders ===== */
  hellgate: { id:"hellgate", musicTrack:"breach", name:"The Breach", kind:"camp", theme:"hellwild", dark:0.50, lvl:20, music:"town" },
  ash_wastes: { id:"ash_wastes", fixedMusic:true, musicTrack:"cinders", name:"The Cinderfields", kind:"wild", theme:"hellwild", dark:0.58, lvl:21, music:"wild",
            spawns:["ironhorn","brand_scribe","ash_jackal","gorewing"], infight:true },
  cinder_bastion: { id:"cinder_bastion", ruler:"kiln_tyrant", musicTrack:"cinders", name:"The Cinder Bastion", kind:"dungeon", theme:"bastion", dark:0.76, lvl:22, music:"dungeon",
            spawns:["ironhorn","brand_scribe","ash_jackal","gorewing","marrow_eel","kiln_beetle"], infight:true },
  teeth_river:{id:"teeth_river",ruler:"tithe_keeper",name:"The River of Teeth",artZone:"ash_wastes",musicTrack:"cinders",kind:"wild",theme:"hellwild",dark:.56,lvl:23,music:"wild",
            spawns:["ash_jackal","gorewing","marrow_eel","pallbearer","kiln_beetle"],infight:true},
  mask_court:{id:"mask_court",ruler:"mask_weaver",name:"The Court of Masks",artZone:"throne",musicTrack:"cinders",kind:"dungeon",theme:"throne",dark:.64,lvl:24,music:"dungeon",
            spawns:["ironhorn","brand_scribe","marrow_eel","pallbearer","gorewing","gilt_dancer"]},
  throne: { id:"throne", musicTrack:"cinders", name:"The Throne of Cinders", kind:"dungeon", theme:"throne", dark:0.74, lvl:25, music:"dungeon",
            spawns:["ironhorn","brand_scribe","ash_jackal","gorewing","marrow_eel","pallbearer","kiln_beetle","gilt_dancer","crown_warden"], boss:"vethriss" },
};

/* =====================  ACTS (saga progression)  =====================
   Each act unlocks the next on boss kill; camps are reachable from the
   previous act's boss room and via any attuned waystone. */
// Leave room for the playable approach before the first chapter.
DATA.ACT_INTROS = { north_wild:'act1', marshcamp:'act2', khalcamp:'act3', cathedral1:'act4', hellgate:'act5' };
DATA.OATHSWORN = Object.keys(DATA.ENEMIES).filter(id=>DATA.ENEMIES[id].oathBeacon);
DATA.OATH_SITES = {
  watch_beacon:'The fallen watch-post', burial_beacon:'The oath burial ground', quarry_beacon:'The silent quarry'
};
// Reaching the North alone does not unlock the third-beacon interlude.
DATA.oathswornReached = function(campaign) {
  const q=campaign.quests?.q8b;
  return !!(q?.trioSpawned || q?.beacons>=3 || q?.destroyedBeaconIds?.length===3 ||
    ['reward','done'].includes(q?.state) || campaign.flags?.fn_temple_open || campaign.flags?.dead_korvath);
};
// The hunt belongs to this difficulty's campaign. Neither loot nor quest
// acceptance is required to remember a recovery. Older heroes can have only
// the quest record, particularly after changing difficulty.
DATA.embershardHunt = function(s) {
  const f=s.flags||{}, q=s.quests||{}, ledger=f.campaign||{};
  const earned=id=>['reward','done'].includes(q[id]?.state);
  const slain=id=>!!(f['dead_'+id+'@'+(s.difficulty||0)]||(!s.difficulty&&f['dead_'+id]));
  const sealed=!!f.ending||slain('vethriss')||earned('q18');
  const breach=sealed||slain('malthoron')||earned('q17');
  const third=breach||earned('q15')||!!ledger['interact:khal_palace:fortress_map'];
  const second=third||earned('q12')||!!ledger['interact:ritual_site:mire_shard'];
  const first=second||earned('q9')||slain('korvath');
  const theft=first||!!f.choirTheft||!!f.partyScenes?.theft;
  return {theft,first,second,third,breach,sealed,count:sealed?0:third?3:second?2:first?1:0};
};
// Old saves can have the next camp's waystone before anyone has gone there.
// Use actual visits, old films or quests that required reaching the region.
DATA.introProgress = function(campaign, seen = {}) {
  const {flags:f={},areas={},quests:q={},shrines=[]}=campaign;
  const accepted=id=>q[id]&&q[id].state!=='offered';
  const past=[
    seen.last_cart||seen.siege_night||seen.stand_straight||seen.oathsworn||seen.korvath||seen.theft||seen.ledger||
      q.q7?.count||['reward','done'].includes(q.q7?.state)||q.q8||q.q8b||q.q9||f.fn_temple_open||f.dead_korvath,
    seen.quieting||seen.mire_mother||seen.mire_shard||accepted('q10')||q.q11||q.q12,
    seen.dig||seen.ilyan||seen.azram||seen.fortress_map||accepted('q13')||q.q14||q.q15,
    // Edran offers q16 at the dig, before entry into the cathedral.
    seen.cathedral||seen.empty_archangel||seen.malthoron||seen.hell_portal||['reward','done'].includes(q.q16?.state)||q.q17,
    seen.breach||seen.vethriss||seen.core||seen.ending_destroy||seen.ending_seal||seen.ending_give||accepted('q18')||f.ending
  ];
  let highest=0;
  for(const {id,zones,camp,boss} of DATA.ACTS){
    const visited=zones.some(z=>z!=='frosthaven'&&(areas[z]||campaign.home===z||(z!==camp&&shrines.includes(z))));
    if(past[id-1]||seen['act'+id]||f['dead_'+boss]||visited||(id>1&&f['seen_act'+id]))highest=id;
  }
  return highest;
};
DATA.ACTS = [
  { id:1, rn:"I",  name:"The Fallen North",  camp:"frosthaven",  boss:"korvath",        next:"marshcamp",  intro:["THE FALLEN NORTH","Frosthaven — Act I"],
    zones:["frosthaven","north_wild","mines","shardpeak_shrine","deepfreeze_cavern","shattered_temple"] },
  { id:2, rn:"II", name:"The Weeping Marsh", camp:"marshcamp",   boss:"mire_mother",    next:"khalcamp",   intro:["THE WEEPING MARSH","Greywater Landing — Act II"],
    zones:["marshcamp","weeping_marsh","drowned_crypt","hollow_reeds","spawn_pools","ritual_site"] },
  { id:3, rn:"III",name:"The City Beneath the Sand", camp:"khalcamp", boss:"azram",     next:"cathedral1", intro:["THE CITY BENEATH THE SAND","Khal-Zahir — Act III"],
    zones:["khalcamp","desert_wastes","underground_market","sand_tombs","shard_flats","tomb_sanctum","khal_palace"] },
  { id:4, rn:"IV", name:"The Shattered Cathedral", camp:"cathedral1", boss:"malthoron", next:"hellgate",   intro:["THE SHATTERED CATHEDRAL","The Drifting Cathedral — Act IV"],
    zones:["cathedral1","cathedral_cinderwatch","cathedral2","cathedral_bastion"] },
  { id:5, rn:"V",  name:"The Throne of Cinders", camp:"hellgate",  boss:"vethriss",     next:null,         intro:["THE THRONE OF CINDERS","The Burning Hells — Act V"],
    zones:["hellgate","ash_wastes","cinder_bastion","teeth_river","mask_court","throne"] },
];
/* the Ashen Marches (Cinderwatch) is an optional lower region reached by waystone */
DATA.OPTIONAL_ACT = { rn:"✦", name:"The Ashen Marches (optional)", zones:["town","fields","crypt1","crypt2","chapel","forest","monastery1","monastery2"] };

/* =====================  TERRAIN HAZARDS  =====================
   Walkable-but-dangerous tiles painted into a per-tile m.hazard channel by the
   generators. Code 0 = none. Players and grounded companions read the tile
   underfoot each frame (Entity.tileHazardTick). Monsters ignore
   map hazards; player combat fields and traps still affect them. Colors echo the
   GF_COL groundfield palette so hazards read like effects players already know. */
DATA.HAZARDS = {
  1: { id:"ice",       name:"Frozen Ice", slow:45, dps:0,  elem:null,     col:"#9fd8ff", fx:"#cfe6ff" },
  2: { id:"bog",       name:"Bog Pit",    slow:35, dps:7,  elem:"poison", col:"#5a7a3a", fx:"#90ff70" },
  3: { id:"lava",      name:"Lava",       slow:25, dps:26, elem:"fire",   col:"#ff7a20", fx:"#ffb050" },
  4: { id:"quicksand", name:"Quicksand",  slow:70, dps:4,  elem:null,     col:"#9a824e", fx:"#c8a060" },
  5: { id:"spore",     name:"Spore Bed",  slow:20, dps:5,  elem:"poison", col:"#b8d870", fx:"#b8ff90" },
  6: { id:"scorch",    name:"Scorched",   slow:0,  dps:9,  elem:"fire",   col:"#c0502a", fx:"#ff9040" },
  7: { id:"blood",     name:"Blood Mire", slow:30, dps:6,  elem:"poison", col:"#7a1a1a", fx:"#c04040" },
  8: { id:"static",    name:"Charged",    slow:0,  dps:11, elem:"light",  col:"#fff080", fx:"#ffffa0" },
  9: { id:"spring",    name:"Frozen Spring", slow:0, dps:0, elem:null,    col:"#7fe0e8", fx:"#bff4f8" },
};
DATA.HAZARD_BY_ID = {}; for (const _k in DATA.HAZARDS) DATA.HAZARD_BY_ID[DATA.HAZARDS[_k].id] = +_k;

/* =====================  BIOME GENERATION CONFIG  =====================
   Per-theme generation flavour: which terrain hazard to clump in, and which
   macro-layout silhouettes a wild may roll (so biomes/visits stop feeling same).
   Only procedural generators read this; town & camps have no entry -> unchanged. */
/* elev: v2 terraced landforms — style shelves (broad stepped terraces), mesa (sheer
   flat-tops rising from open flats), hummock (mostly-flat wetland with raised islands).
   cell = noise feature size in tiles (bigger = broader landmasses). */
DATA.BIOMES = {
  fields:    { hazard:{ id:"bog",       blobs:3, rad:[2,4] }, macro:["plain","basin","cluster"], elev:{ maxH:1, style:"shelves", cell:14 } },
  forest:    { hazard:{ id:"spore",     blobs:5, rad:[2,4] }, macro:["plain","cluster"], elev:{ maxH:1, style:"hummock", cell:12 } },
  snowwild:  { hazard:{ id:"ice",       blobs:4, rad:[3,6] }, macro:["plain","basin","ravine"], elev:{ maxH:3, style:"shelves", cell:11 } },
  marsh:     { hazard:{ id:"bog",       blobs:6, rad:[2,5] }, macro:["basin","plain","cluster"], elev:{ maxH:1, style:"hummock", cell:9 } },
  desert:    { hazard:{ id:"quicksand", blobs:4, rad:[2,4] }, macro:["plain","ravine","cluster"], elev:{ maxH:2, style:"mesa", cell:13 } },
  hellwild:  { hazard:{ id:"lava",      blobs:5, rad:[2,5], scorchRing:true }, macro:["ravine","plain","basin"], elev:{ maxH:2, style:"shelves", cell:9 } },
  crypt:     { hazard:{ id:"blood",     blobs:3, rad:[2,3] } },
  vigil:     { hazard:{ id:"blood",     blobs:3, rad:[2,3] } },
  chapel:    { hazard:{ id:"blood",     blobs:2, rad:[2,3] } },
  monastery: { hazard:{ id:"spore",     blobs:3, rad:[2,3] } },
  mine:      { hazard:{ id:"ice",       blobs:3, rad:[2,4] } },
  temple:    { hazard:{ id:"ice",       blobs:3, rad:[2,3] } },
  drowned:   { hazard:{ id:"bog",       blobs:4, rad:[2,4] } },
  tombs:     { hazard:{ id:"quicksand", blobs:3, rad:[2,4] } },
  palace:    { hazard:{ id:"scorch",    blobs:2, rad:[2,3] } },
  cathedral: { hazard:{ id:"static",    blobs:2, rad:[2,3] } },
  bastion:   { hazard:{ id:"lava",      blobs:4, rad:[2,4], scorchRing:true } },
  throne:    { hazard:{ id:"lava",      blobs:3, rad:[2,4], scorchRing:true } },
};

/* =====================  DIFFICULTY TIERS  ===================== */
DATA.DIFFICULTIES = [
  { id: 0, name: "Normal",    hpMul: 1,   dmgMul: 1,   lvlAdd: 0,  xpMul: 1,   resAdd: 0,  eliteBoost: 0 },
  { id: 1, name: "Nightmare", hpMul: 2.4, dmgMul: 1.6, lvlAdd: 30, xpMul: 2.6, resAdd: 20, eliteBoost: 0.08 },
  { id: 2, name: "Torment",   hpMul: 4.8, dmgMul: 2.4, lvlAdd: 60, xpMul: 5.5, resAdd: 40, eliteBoost: 0.16 },
];

/* Inputs are Normal source levels; character/item levels already include their tier. */
DATA.effectiveLevel = (normalLevel, difficulty = 0) =>
  Math.max(1, normalLevel || 1) + (DATA.DIFFICULTIES[difficulty] || DATA.DIFFICULTIES[0]).lvlAdd;
DATA.monsterLevel = (def, zone, difficulty = 0) => {
  let level = def.lvl;
  if (!def.boss && zone) {
    const area = zone.lvl || level;
    level = U.clamp(level, Math.max(1, area - 2), area + 1);
  }
  return DATA.effectiveLevel(level, difficulty);
};

/* =====================  NAMED GLYPH COMBINATIONS  =====================
   Fill an item's sockets with these glyphs IN THIS ORDER and the item
   becomes a named work with bonus powers on top of the glyphs. */
DATA.GLYPH_COMBOS = [
  { id: "cinderoath", name: "Cinderoath", glyphs: ["g_ember", "g_blood"], side: "wpn",
    stats: { dmgPct: 15, fireDmg: 8 }, flavor: "An oath sworn over a forge, kept in ash." },
  { id: "stormwall", name: "Stormwall", glyphs: ["g_storm", "g_stone"], side: "arm",
    stats: { armorPct: 20, resLight: 15, thorns: 6 }, flavor: "The sky breaks against it." },
  { id: "wolfheart", name: "Wolfheart", glyphs: ["g_blood", "g_fortune", "g_ember"], side: "wpn",
    stats: { lifeSteal: 4, dmgPct: 20, mf: 15 }, flavor: "Hunts well, eats better." },
];

/* =====================  BUILD-TIME SPRITE SOURCE CATALOG  =====================
   These declarations are compiler inputs, not runtime extension points. The
   browser resolves only checked-in entries from DATA.SPRITE_MANIFEST. Run
   tools/build_sprite_assets.py after changing an authored source. */

/* Source catalog for the original painted atlases. Gravebinder and Wildkeeper
   companions use turntables from tools/bake_gravebinder_minions.cjs at runtime.
   Columns are E, SE, S, SW, W, NW, N, NE. Rows are idle, walk A,
   walk B, attack wind-up, attack impact, death transition, dead. */
DATA.SUMMON_SPRITE_SOURCES = {
  skel_warrior: { src: "assets/summons/skel_warrior.webp", height: 74, tintKey: "bone" },
  skel_mage:    { src: "assets/summons/skel_mage.webp",    height: 76, tintKey: "bone" },
  bone_golem:   { src: "assets/summons/bone_golem.webp",   height: 86 },
  wolf:         { src: "assets/summons/wolf.webp",         height: 58 },
  boar:         { src: "assets/summons/boar.webp",         height: 64 },
  hawk:         { src: "assets/summons/hawk.webp",         height: 60, float: true },
  bear:         { src: "assets/summons/bear.webp",         height: 67 },
  decoy:        { src: "assets/summons/decoy.webp",        height: 72, tauntLoop: true },
};

/* World raster sources are alpha-cleaned, normalized, sliced, and packed into
   committed WebP atlases by the development compiler. */
DATA.WORLD_SPRITE_SOURCES = {
  /* Painted Frosthaven architecture. The development sprite compiler trims
     and normalizes this source into the strict runtime manifest. */
  prop_longhouse: { src: "assets/act1/longhouse.png", fit: 156 },
  prop_beacon: { src: "assets/monsters/beacon.webp", fit: 72 },

  /* Complete hand-painted prop library. Each sprite was generated against the
     longhouse reference, alpha-keyed, tightly trimmed, and is scaled here to
     preserve its intended gameplay footprint. */
  prop_tree:          { src: "assets/world/props/tree.webp", fit: 78 },
  prop_deadtree:      { src: "assets/world/props/deadtree.webp", fit: 70 },
  prop_rock:          { src: "assets/world/props/rock.webp", fit: 52 },
  prop_grave:         { src: "assets/world/props/grave.webp", fit: 32 },
  prop_barrel:        { src: "assets/world/props/barrel.webp", fit: 36 },
  prop_crate:         { src: "assets/world/props/crate.webp", fit: 38 },
  prop_urn:           { src: "assets/world/props/urn.webp", fit: 28 },
  prop_chest:         { src: "assets/world/props/chest.webp", fit: 44 },
  prop_chest_open:    { src: "assets/world/props/chest_open.png", fit: 44 },
  prop_strongbox:     { src: "assets/world/props/strongbox.webp", fit: 50 },
  prop_shrine:        { src: "assets/world/props/shrine.webp", fit: 52 },
  prop_brazier:       { src: "assets/world/props/brazier.webp", fit: 38 },
  prop_pillar:        { src: "assets/world/props/pillar.webp", fit: 38 },
  prop_cryptdoor:     { src: "assets/world/props/cryptdoor.webp", fit: 82 },
  prop_chapelruin:    { src: "assets/world/props/chapelruin.webp", fit: 96 },
  prop_monasterygate: { src: "assets/world/props/monasterygate.webp", fit: 100 },
  prop_stairs:        { src: "assets/world/props/stairs.webp", fit: 66 },
  prop_forge:         { src: "assets/world/props/forge.webp", fit: 56 },
  prop_well:          { src: "assets/world/props/well.webp", fit: 60 },
  prop_stall:         { src: "assets/world/props/stall.webp", fit: 68 },
  prop_cart:          { src: "assets/world/props/cart.webp", fit: 78 },
  prop_board:         { src: "assets/world/props/board.webp", fit: 56 },
  prop_tent:          { src: "assets/world/props/tent.webp", fit: 68 },
  prop_fence:         { src: "assets/world/props/fence.webp", fit: 44 },
  prop_hay:           { src: "assets/world/props/hay.webp", fit: 44 },
  prop_lamppost:      { src: "assets/world/props/lamppost.webp", fit: 34 },
  prop_lantern:       { src: "assets/world/props/lantern.webp", fit: 24 },
  prop_banner:        { src: "assets/world/props/banner.webp", fit: 42 },
  prop_signpost:      { src: "assets/world/props/signpost.webp", fit: 44 },
  prop_woodpile:      { src: "assets/world/props/woodpile.webp", fit: 52 },
  prop_marketgoods:   { src: "assets/world/props/marketgoods.webp", fit: 58 },
  prop_fishnet:       { src: "assets/world/props/fishnet.webp", fit: 50 },
  prop_scaffold:      { src: "assets/world/props/scaffold.webp", fit: 60 },
  prop_stash:         { src: "assets/world/props/stash.webp", fit: 54 },
  prop_embershard:    { src: "assets/world/props/embershard.webp", fit: 48 },
  prop_watchtower:    { src: "assets/world/props/watchtower.webp", fit: 84 },
  prop_cottage:       { src: "assets/world/props/marshcamp_cottage.webp", fit: 132 },
  prop_adobehouse:    { src: "assets/world/settlements/khalcamp_adobehouse.webp", fit: 132 },
  prop_roundhut:      { src: "assets/world/settlements/khalcamp_roundhut.webp", fit: 110 },
  prop_stilthut:      { src: "assets/world/settlements/marshcamp_stilthut.webp", fit: 132 },
  prop_wartent:       { src: "assets/world/settlements/hellgate_wartent.webp", fit: 136 },

  /* Connected wall kit for every non-massif theme. Long paintings provide the
     material/detail layer for grid-aligned faces; square cells are reserved
     for corners and bends so straight runs never repeat tower silhouettes. */
  wall_town:       { src: "assets/world/walls/town.webp", fit: 128 },
  wall_crypt:      { src: "assets/world/walls/crypt.webp", fit: 128 },
  wall_vigil:      { src: "assets/world/walls/vigil.webp", fit: 128 },
  wall_chapel:     { src: "assets/world/walls/chapel.webp", fit: 128 },
  wall_monastery:  { src: "assets/world/walls/monastery.webp", fit: 128 },
  wall_snowwild:   { src: "assets/world/walls/snowwild.webp", fit: 128 },
  wall_icecave:    { src: "assets/world/walls/icecave.webp", fit: 128 },
  wall_mine:       { src: "assets/world/walls/mine.webp", fit: 128 },
  wall_temple:     { src: "assets/world/walls/temple.webp", fit: 128 },
  wall_marsh:      { src: "assets/world/walls/marsh.webp", fit: 128 },
  wall_drowned:    { src: "assets/world/walls/drowned.webp", fit: 128 },
  wall_desert:     { src: "assets/world/walls/desert.webp", fit: 128 },
  wall_tombs:      { src: "assets/world/walls/tombs.webp", fit: 128 },
  wall_palace:     { src: "assets/world/walls/palace.webp", fit: 128 },
  wall_cathedral:  { src: "assets/world/walls/cathedral.webp", fit: 128 },
  wall_hellwild:   { src: "assets/world/walls/hellwild.webp", fit: 128 },
  wall_bastion:    { src: "assets/world/walls/bastion.webp", fit: 128 },
  wall_throne:     { src: "assets/world/walls/throne.webp", fit: 128 },

  wallcorner_town:       { src: "assets/world/walls/town-cell.webp", fit: 80 },
  wallcorner_crypt:      { src: "assets/world/walls/crypt-cell.webp", fit: 80 },
  wallcorner_vigil:      { src: "assets/world/walls/vigil-cell.webp", fit: 80 },
  wallcorner_chapel:     { src: "assets/world/walls/chapel-cell.webp", fit: 80 },
  wallcorner_monastery:  { src: "assets/world/walls/monastery-cell.webp", fit: 80 },
  wallcorner_snowwild:   { src: "assets/world/walls/snowwild-cell.webp", fit: 80 },
  wallcorner_icecave:    { src: "assets/world/walls/icecave-cell.webp", fit: 80 },
  wallcorner_mine:       { src: "assets/world/walls/mine-cell.webp", fit: 80 },
  wallcorner_temple:     { src: "assets/world/walls/temple-cell.webp", fit: 80 },
  wallcorner_marsh:      { src: "assets/world/walls/marsh-cell.webp", fit: 80 },
  wallcorner_drowned:    { src: "assets/world/walls/drowned-cell.webp", fit: 80 },
  wallcorner_desert:     { src: "assets/world/walls/desert-cell.webp", fit: 80 },
  wallcorner_tombs:      { src: "assets/world/walls/tombs-cell.webp", fit: 80 },
  wallcorner_palace:     { src: "assets/world/walls/palace-cell.webp", fit: 80 },
  wallcorner_cathedral:  { src: "assets/world/walls/cathedral-cell.webp", fit: 80 },
  wallcorner_hellwild:   { src: "assets/world/walls/hellwild-cell.webp", fit: 80 },
  wallcorner_bastion:    { src: "assets/world/walls/bastion-cell.webp", fit: 80 },
  wallcorner_throne:     { src: "assets/world/walls/throne-cell.webp", fit: 80 },

  /* Painted outdoor massifs. All six deterministic renderer variants are
     supplied for every outdoor theme, so no visible mountain/barrier needs
     every massif resolves through the runtime manifest during normal play. */
  massif_snowwild_0: { src: "assets/world/massifs/snowwild_0.webp", fit: 86 },
  massif_snowwild_1: { src: "assets/world/massifs/snowwild_1.webp", fit: 86 },
  massif_snowwild_2: { src: "assets/world/massifs/snowwild_2.webp", fit: 86 },
  massif_snowwild_3: { src: "assets/world/massifs/snowwild_3.webp", fit: 86 },
  massif_snowwild_4: { src: "assets/world/massifs/snowwild_4.webp", fit: 86 },
  massif_snowwild_5: { src: "assets/world/massifs/snowwild_5.webp", fit: 86 },
  massif_fields_0:   { src: "assets/world/massifs/fields_0.webp", fit: 80 },
  massif_fields_1:   { src: "assets/world/massifs/fields_1.webp", fit: 80 },
  massif_fields_2:   { src: "assets/world/massifs/fields_2.webp", fit: 80 },
  massif_fields_3:   { src: "assets/world/massifs/fields_3.webp", fit: 80 },
  massif_fields_4:   { src: "assets/world/massifs/fields_4.webp", fit: 80 },
  massif_fields_5:   { src: "assets/world/massifs/fields_5.webp", fit: 80 },
  massif_forest_0:   { src: "assets/world/massifs/forest_0.webp", fit: 84 },
  massif_forest_1:   { src: "assets/world/massifs/forest_1.webp", fit: 84 },
  massif_forest_2:   { src: "assets/world/massifs/forest_2.webp", fit: 84 },
  massif_forest_3:   { src: "assets/world/massifs/forest_3.webp", fit: 84 },
  massif_forest_4:   { src: "assets/world/massifs/forest_4.webp", fit: 84 },
  massif_forest_5:   { src: "assets/world/massifs/forest_5.webp", fit: 84 },
  massif_marsh_0:    { src: "assets/world/massifs/marsh_0.webp", fit: 80 },
  massif_marsh_1:    { src: "assets/world/massifs/marsh_1.webp", fit: 80 },
  massif_marsh_2:    { src: "assets/world/massifs/marsh_2.webp", fit: 80 },
  massif_marsh_3:    { src: "assets/world/massifs/marsh_3.webp", fit: 80 },
  massif_marsh_4:    { src: "assets/world/massifs/marsh_4.webp", fit: 80 },
  massif_marsh_5:    { src: "assets/world/massifs/marsh_5.webp", fit: 80 },
  massif_desert_0:   { src: "assets/world/massifs/desert_0.webp", fit: 82 },
  massif_desert_1:   { src: "assets/world/massifs/desert_1.webp", fit: 82 },
  massif_desert_2:   { src: "assets/world/massifs/desert_2.webp", fit: 82 },
  massif_desert_3:   { src: "assets/world/massifs/desert_3.webp", fit: 82 },
  massif_desert_4:   { src: "assets/world/massifs/desert_4.webp", fit: 82 },
  massif_desert_5:   { src: "assets/world/massifs/desert_5.webp", fit: 82 },
  massif_hellwild_0: { src: "assets/world/massifs/hellwild_0.webp", fit: 80 },
  massif_hellwild_1: { src: "assets/world/massifs/hellwild_1.webp", fit: 80 },
  massif_hellwild_2: { src: "assets/world/massifs/hellwild_2.webp", fit: 80 },
  massif_hellwild_3: { src: "assets/world/massifs/hellwild_3.webp", fit: 80 },
  massif_hellwild_4: { src: "assets/world/massifs/hellwild_4.webp", fit: 80 },
  massif_hellwild_5: { src: "assets/world/massifs/hellwild_5.webp", fit: 80 },

  /* Full-resolution authored materials are compiled into four checked-in
     isometric hazard frames per type. */
  hazard_ice:       { src: "assets/world/hazards/ice.webp", raw: true },
  hazard_bog:       { src: "assets/world/hazards/bog.webp", raw: true },
  hazard_lava:      { src: "assets/world/hazards/lava.webp", raw: true },
  hazard_quicksand: { src: "assets/world/hazards/quicksand.webp", raw: true },
  hazard_spore:     { src: "assets/world/hazards/spore.webp", raw: true },
  hazard_scorch:    { src: "assets/world/hazards/scorch.webp", raw: true },
  hazard_blood:     { src: "assets/world/hazards/blood.webp", raw: true },
  hazard_static:    { src: "assets/world/hazards/static.webp", raw: true },
  hazard_spring:    { src: "assets/world/hazards/spring.webp", raw: true },

  /* Every playable zone has its own full-resolution painted ground material.
     `raw` keeps the seamless source intact for varied isometric sampling. */
  ground_town:               { src: "assets/world/grounds/town.webp", raw: true },
  ground_fields:             { src: "assets/world/grounds/fields.webp", raw: true },
  ground_crypt1:             { src: "assets/world/grounds/crypt1.webp", raw: true },
  ground_crypt2:             { src: "assets/world/grounds/crypt2.webp", raw: true },
  ground_chapel:             { src: "assets/world/grounds/chapel.webp", raw: true },
  ground_forest:             { src: "assets/world/grounds/forest.webp", raw: true },
  ground_monastery1:         { src: "assets/world/grounds/monastery1.webp", raw: true },
  ground_monastery2:         { src: "assets/world/grounds/monastery2.webp", raw: true },
  ground_frosthaven:         { src: "assets/world/grounds/frosthaven.webp", raw: true },
  ground_north_wild:         { src: "assets/world/grounds/north_wild.webp", raw: true },
  ground_mines:              { src: "assets/world/grounds/mines.webp", raw: true },
  ground_shattered_temple:   { src: "assets/world/grounds/shattered_temple.webp", raw: true },
  ground_marshcamp:          { src: "assets/world/grounds/marshcamp.webp", raw: true },
  ground_weeping_marsh:      { src: "assets/world/grounds/weeping_marsh.webp", raw: true },
  ground_drowned_crypt:      { src: "assets/world/grounds/drowned_crypt.webp", raw: true },
  ground_ritual_site:        { src: "assets/world/grounds/ritual_site.webp", raw: true },
  ground_shardpeak_shrine:   { src: "assets/world/grounds/shardpeak_shrine.webp", raw: true },
  ground_deepfreeze_cavern:  { src: "assets/world/grounds/deepfreeze_cavern.webp", raw: true },
  ground_hollow_reeds:       { src: "assets/world/grounds/hollow_reeds.webp", raw: true },
  ground_spawn_pools:        { src: "assets/world/grounds/spawn_pools.webp", raw: true },
  ground_shard_flats:        { src: "assets/world/grounds/shard_flats.webp", raw: true },
  ground_tomb_sanctum:       { src: "assets/world/grounds/tomb_sanctum.webp", raw: true },
  ground_khalcamp:           { src: "assets/world/grounds/khalcamp.webp", raw: true },
  ground_desert_wastes:      { src: "assets/world/grounds/desert_wastes.webp", raw: true },
  ground_sand_tombs:         { src: "assets/world/grounds/sand_tombs.webp", raw: true },
  ground_khal_palace:        { src: "assets/world/grounds/khal_palace.webp", raw: true },
  ground_cathedral1:         { src: "assets/world/grounds/cathedral1.webp", raw: true },
  ground_cathedral2:         { src: "assets/world/grounds/cathedral2.webp", raw: true },
  ground_hellgate:           { src: "assets/world/grounds/hellgate.webp", raw: true },
  ground_ash_wastes:         { src: "assets/world/grounds/ash_wastes.webp", raw: true },
  ground_cinder_bastion:     { src: "assets/world/grounds/cinder_bastion.webp", raw: true },
  ground_throne:             { src: "assets/world/grounds/throne.webp", raw: true },

  /* Continuous level materials. */
  prop_level_ground_ash_wastes: { src: "assets/sprites_src/gameplay_art/world/props/level_ground_ash_wastes.png", raw: true },
  prop_level_ground_cathedral1: { src: "assets/sprites_src/gameplay_art/world/props/level_ground_cathedral1.png", raw: true },
  prop_level_ground_cathedral2: { src: "assets/sprites_src/gameplay_art/world/props/level_ground_cathedral2.png", raw: true },
  prop_level_ground_chapel: { src: "assets/sprites_src/gameplay_art/world/props/level_ground_chapel.png", raw: true },
  prop_level_ground_cinder_bastion: { src: "assets/sprites_src/gameplay_art/world/props/level_ground_cinder_bastion.png", raw: true },
  prop_level_ground_crypt1: { src: "assets/sprites_src/gameplay_art/world/props/level_ground_crypt1.png", raw: true },
  prop_level_ground_crypt2: { src: "assets/sprites_src/gameplay_art/world/props/level_ground_crypt2.png", raw: true },
  prop_level_ground_deepfreeze_cavern: { src: "assets/sprites_src/gameplay_art/world/props/level_ground_deepfreeze_cavern.png", raw: true },
  prop_level_ground_desert_wastes: { src: "assets/sprites_src/gameplay_art/world/props/level_ground_desert_wastes.png", raw: true },
  prop_level_ground_drowned_crypt: { src: "assets/sprites_src/gameplay_art/world/props/level_ground_drowned_crypt.png", raw: true },
  prop_level_ground_fields: { src: "assets/sprites_src/gameplay_art/world/props/level_ground_fields.png", raw: true },
  prop_level_ground_forest: { src: "assets/sprites_src/gameplay_art/world/props/level_ground_forest.png", raw: true },
  prop_level_ground_hollow_reeds: { src: "assets/sprites_src/gameplay_art/world/props/level_ground_hollow_reeds.png", raw: true },
  prop_level_ground_khal_palace: { src: "assets/sprites_src/gameplay_art/world/props/level_ground_khal_palace.png", raw: true },
  prop_level_ground_mines: { src: "assets/sprites_src/gameplay_art/world/props/level_ground_mines.png", raw: true },
  prop_level_ground_monastery1: { src: "assets/sprites_src/gameplay_art/world/props/level_ground_monastery1.png", raw: true },
  prop_level_ground_monastery2: { src: "assets/sprites_src/gameplay_art/world/props/level_ground_monastery2.png", raw: true },
  prop_level_ground_north_wild: { src: "assets/sprites_src/gameplay_art/world/props/level_ground_north_wild.png", raw: true },
  prop_level_ground_ritual_site: { src: "assets/sprites_src/gameplay_art/world/props/level_ground_ritual_site.png", raw: true },
  prop_level_ground_sand_tombs: { src: "assets/sprites_src/gameplay_art/world/props/level_ground_sand_tombs.png", raw: true },
  prop_level_ground_shard_flats: { src: "assets/sprites_src/gameplay_art/world/props/level_ground_shard_flats.png", raw: true },
  prop_level_ground_shardpeak_shrine: { src: "assets/sprites_src/gameplay_art/world/props/level_ground_shardpeak_shrine.png", raw: true },
  prop_level_ground_shattered_temple: { src: "assets/sprites_src/gameplay_art/world/props/level_ground_shattered_temple.png", raw: true },
  prop_level_ground_spawn_pools: { src: "assets/sprites_src/gameplay_art/world/props/level_ground_spawn_pools.png", raw: true },
  prop_level_ground_throne: { src: "assets/sprites_src/gameplay_art/world/props/level_ground_throne.png", raw: true },
  prop_level_ground_tomb_sanctum: { src: "assets/sprites_src/gameplay_art/world/props/level_ground_tomb_sanctum.png", raw: true },
  prop_level_ground_weeping_marsh: { src: "assets/sprites_src/gameplay_art/world/props/level_ground_weeping_marsh.png", raw: true },
  prop_level_hazard_blood: { src: "assets/sprites_src/gameplay_art/world/props/level_hazard_blood.png", raw: true },
  prop_level_hazard_bog: { src: "assets/sprites_src/gameplay_art/world/props/level_hazard_bog.png", raw: true },
  prop_level_hazard_ice: { src: "assets/sprites_src/gameplay_art/world/props/level_hazard_ice.png", raw: true },
  prop_level_hazard_lava: { src: "assets/sprites_src/gameplay_art/world/props/level_hazard_lava.png", raw: true },
  prop_level_hazard_quicksand: { src: "assets/sprites_src/gameplay_art/world/props/level_hazard_quicksand.png", raw: true },
  prop_level_hazard_scorch: { src: "assets/sprites_src/gameplay_art/world/props/level_hazard_scorch.png", raw: true },
  prop_level_hazard_spore: { src: "assets/sprites_src/gameplay_art/world/props/level_hazard_spore.png", raw: true },
  prop_level_hazard_spring: { src: "assets/sprites_src/gameplay_art/world/props/level_hazard_spring.png", raw: true },
  prop_level_hazard_static: { src: "assets/sprites_src/gameplay_art/world/props/level_hazard_static.png", raw: true },
  /* End continuous level materials. */
  /* Frontier landmark library v1. */
  prop_frontier_watchtower: { src: "assets/sprites_src/gameplay_art/world/props/frontier_watchtower.png", raw: true },
  prop_frontier_tollhouse: { src: "assets/sprites_src/gameplay_art/world/props/frontier_tollhouse.png", raw: true },
  prop_frontier_minehead: { src: "assets/sprites_src/gameplay_art/world/props/frontier_minehead.png", raw: true },
  prop_frontier_supports: { src: "assets/sprites_src/gameplay_art/world/props/frontier_supports.png", raw: true },
  prop_frontier_temple: { src: "assets/sprites_src/gameplay_art/world/props/frontier_temple.png", raw: true },
  prop_frontier_memorial: { src: "assets/sprites_src/gameplay_art/world/props/frontier_memorial.png", raw: true },
  prop_frontier_pilgrim_stones: { src: "assets/sprites_src/gameplay_art/world/props/frontier_pilgrim_stones.png", raw: true },
  prop_frontier_shelter: { src: "assets/sprites_src/gameplay_art/world/props/frontier_shelter.png", raw: true },
  prop_frontier_summit: { src: "assets/sprites_src/gameplay_art/world/props/frontier_summit.png", raw: true },
  prop_frontier_ice_ribs: { src: "assets/sprites_src/gameplay_art/world/props/frontier_ice_ribs.png", raw: true },
  prop_frontier_ice_arch: { src: "assets/sprites_src/gameplay_art/world/props/frontier_ice_arch.png", raw: true },
  prop_frontier_spring: { src: "assets/sprites_src/gameplay_art/world/props/frontier_spring.png", raw: true },
  prop_frontier_tracks: { src: "assets/sprites_src/gameplay_art/world/props/frontier_tracks.png", raw: true },
  prop_frontier_paving: { src: "assets/sprites_src/gameplay_art/world/props/frontier_paving.png", raw: true },
  prop_frontier_rubble: { src: "assets/sprites_src/gameplay_art/world/props/frontier_rubble.png", raw: true },
  /* End frontier landmark library v1. */
  /* Cinder kingdom library v1. */
  prop_cinders_breach_gate: { src: "assets/sprites_src/gameplay_art/world/props/cinders_breach_gate.png", raw: true },
  prop_cinders_bastion_gate: { src: "assets/sprites_src/gameplay_art/world/props/cinders_bastion_gate.png", raw: true },
  prop_cinders_bastion_return: { src: "assets/sprites_src/gameplay_art/world/props/cinders_bastion_return.png", raw: true },
  prop_cinders_throne_gate: { src: "assets/sprites_src/gameplay_art/world/props/cinders_throne_gate.png", raw: true },
  prop_cinders_throne_return: { src: "assets/sprites_src/gameplay_art/world/props/cinders_throne_return.png", raw: true },
  prop_cinders_siege_tower: { src: "assets/sprites_src/gameplay_art/world/props/cinders_siege_tower.png", raw: true },
  prop_cinders_siege_engine: { src: "assets/sprites_src/gameplay_art/world/props/cinders_siege_engine.png", raw: true },
  prop_cinders_impaled_monument: { src: "assets/sprites_src/gameplay_art/world/props/cinders_impaled_monument.png", raw: true },
  prop_cinders_furnace_forge: { src: "assets/sprites_src/gameplay_art/world/props/cinders_furnace_forge.png", raw: true },
  prop_cinders_fallen_statue: { src: "assets/sprites_src/gameplay_art/world/props/cinders_fallen_statue.png", raw: true },
  prop_cinders_throne_backdrop: { src: "assets/sprites_src/gameplay_art/world/props/cinders_throne_backdrop.png", raw: true },
  prop_cinders_ash_drifts: { src: "assets/sprites_src/gameplay_art/world/props/cinders_ash_drifts.png", raw: true },
  prop_cinders_ceremonial_paving: { src: "assets/sprites_src/gameplay_art/world/props/cinders_ceremonial_paving.png", raw: true },
  prop_cinders_chain_rubble: { src: "assets/sprites_src/gameplay_art/world/props/cinders_chain_rubble.png", raw: true },
  /* End cinder kingdom library v1. */
  /* Act 2 environment library v1. */
  prop_act2_monastery_out: { src: "assets/sprites_src/gameplay_art/world/props/act2_monastery_out.png", raw: true },
  prop_act2_monastery_in: { src: "assets/sprites_src/gameplay_art/world/props/act2_monastery_in.png", raw: true },
  prop_act2_reeds_out: { src: "assets/sprites_src/gameplay_art/world/props/act2_reeds_out.png", raw: true },
  prop_act2_reeds_in: { src: "assets/sprites_src/gameplay_art/world/props/act2_reeds_in.png", raw: true },
  prop_act2_sluice_out: { src: "assets/sprites_src/gameplay_art/world/props/act2_sluice_out.png", raw: true },
  prop_act2_sluice_in: { src: "assets/sprites_src/gameplay_art/world/props/act2_sluice_in.png", raw: true },
  prop_act2_ritual_out: { src: "assets/sprites_src/gameplay_art/world/props/act2_ritual_out.png", raw: true },
  prop_act2_ritual_in: { src: "assets/sprites_src/gameplay_art/world/props/act2_ritual_in.png", raw: true },
  prop_act2_bell_tower: { src: "assets/sprites_src/gameplay_art/world/props/act2_bell_tower.png", raw: true },
  prop_act2_stilt_hut: { src: "assets/sprites_src/gameplay_art/world/props/act2_stilt_hut.png", raw: true },
  prop_act2_cloister: { src: "assets/sprites_src/gameplay_art/world/props/act2_cloister.png", raw: true },
  prop_act2_ossuary: { src: "assets/sprites_src/gameplay_art/world/props/act2_ossuary.png", raw: true },
  prop_act2_submerged_shrine: { src: "assets/sprites_src/gameplay_art/world/props/act2_submerged_shrine.png", raw: true },
  prop_act2_boat_wreck: { src: "assets/sprites_src/gameplay_art/world/props/act2_boat_wreck.png", raw: true },
  prop_act2_nesting_roots: { src: "assets/sprites_src/gameplay_art/world/props/act2_nesting_roots.png", raw: true },
  prop_act2_root_crown: { src: "assets/sprites_src/gameplay_art/world/props/act2_root_crown.png", raw: true },
  prop_act2_boardwalk_x: { src: "assets/sprites_src/gameplay_art/world/props/act2_boardwalk_x.png", raw: true },
  prop_act2_boardwalk_y: { src: "assets/sprites_src/gameplay_art/world/props/act2_boardwalk_y.png", raw: true },
  prop_act2_paving: { src: "assets/sprites_src/gameplay_art/world/props/act2_paving.png", raw: true },
  prop_act2_water_edge: { src: "assets/sprites_src/gameplay_art/world/props/act2_water_edge.png", raw: true },
  prop_act2_root_mat: { src: "assets/sprites_src/gameplay_art/world/props/act2_root_mat.png", raw: true },
  prop_act2_reed_clump: { src: "assets/sprites_src/gameplay_art/world/props/act2_reed_clump.png", raw: true },
  prop_act2_votives: { src: "assets/sprites_src/gameplay_art/world/props/act2_votives.png", raw: true },
  prop_act2_black_water: { src: "assets/sprites_src/gameplay_art/world/props/act2_black_water.png", raw: true },
  /* End Act 2 environment library v1. */
  /* Act III imperial art v1. */
  prop_act3_checkpoint: { src: "assets/sprites_src/gameplay_art/world/props/act3_checkpoint.png", raw: true },
  prop_act3_market_gate: { src: "assets/sprites_src/gameplay_art/world/props/act3_market_gate.png", raw: true },
  prop_act3_tomb_gate: { src: "assets/sprites_src/gameplay_art/world/props/act3_tomb_gate.png", raw: true },
  prop_act3_palace_gate: { src: "assets/sprites_src/gameplay_art/world/props/act3_palace_gate.png", raw: true },
  prop_act3_aqueduct_gate: { src: "assets/sprites_src/gameplay_art/world/props/act3_aqueduct_gate.png", raw: true },
  prop_act3_mausoleum_gate: { src: "assets/sprites_src/gameplay_art/world/props/act3_mausoleum_gate.png", raw: true },
  prop_act3_crane: { src: "assets/sprites_src/gameplay_art/world/props/act3_crane.png", raw: true },
  prop_act3_colossus: { src: "assets/sprites_src/gameplay_art/world/props/act3_colossus.png", raw: true },
  prop_act3_aqueduct: { src: "assets/sprites_src/gameplay_art/world/props/act3_aqueduct.png", raw: true },
  prop_act3_stall: { src: "assets/sprites_src/gameplay_art/world/props/act3_stall.png", raw: true },
  prop_act3_awning: { src: "assets/sprites_src/gameplay_art/world/props/act3_awning.png", raw: true },
  prop_act3_relay_active: { src: "assets/sprites_src/gameplay_art/world/props/act3_relay_active.png", raw: true },
  prop_act3_relay_disabled: { src: "assets/sprites_src/gameplay_art/world/props/act3_relay_disabled.png", raw: true },
  prop_act3_mechanism: { src: "assets/sprites_src/gameplay_art/world/props/act3_mechanism.png", raw: true },
  prop_act3_sarcophagus: { src: "assets/sprites_src/gameplay_art/world/props/act3_sarcophagus.png", raw: true },
  prop_act3_shards: { src: "assets/sprites_src/gameplay_art/world/props/act3_shards.png", raw: true },
  prop_act3_columns: { src: "assets/sprites_src/gameplay_art/world/props/act3_columns.png", raw: true },
  prop_act3_throne: { src: "assets/sprites_src/gameplay_art/world/props/act3_throne.png", raw: true },
  prop_act3_paving: { src: "assets/sprites_src/gameplay_art/world/props/act3_paving.png", raw: true },
  prop_act3_mosaic: { src: "assets/sprites_src/gameplay_art/world/props/act3_mosaic.png", raw: true },
  prop_act3_tracks: { src: "assets/sprites_src/gameplay_art/world/props/act3_tracks.png", raw: true },
  prop_act3_rubble: { src: "assets/sprites_src/gameplay_art/world/props/act3_rubble.png", raw: true },
  prop_act3_sand_drift: { src: "assets/sprites_src/gameplay_art/world/props/act3_sand_drift.png", raw: true },
  prop_act3_ground_sand: { src: "assets/sprites_src/gameplay_art/world/props/act3_ground_sand.png", raw: true },
  prop_act3_ground_market: { src: "assets/sprites_src/gameplay_art/world/props/act3_ground_market.png", raw: true },
  prop_act3_ground_tomb: { src: "assets/sprites_src/gameplay_art/world/props/act3_ground_tomb.png", raw: true },
  prop_act3_ground_palace: { src: "assets/sprites_src/gameplay_art/world/props/act3_ground_palace.png", raw: true },
  /* End Act III imperial art v1. */
  /* Cathedral memory library v1. */
  prop_cathedral_void_backdrop: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_void_backdrop.png", raw: true },
  prop_cathedral_arrival: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_arrival.png", raw: true },
  prop_cathedral_heart_gate: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_heart_gate.png", raw: true },
  prop_cathedral_cinder_gate: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_cinder_gate.png", raw: true },
  prop_cathedral_bastion_gate: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_bastion_gate.png", raw: true },
  prop_cathedral_hell_portal: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_hell_portal.png", raw: true },
  prop_cathedral_broken_arch: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_broken_arch.png", raw: true },
  prop_cathedral_buttress: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_buttress.png", raw: true },
  prop_cathedral_column: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_column.png", raw: true },
  prop_cathedral_parapet: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_parapet.png", raw: true },
  prop_cathedral_rubble: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_rubble.png", raw: true },
  prop_cathedral_foundation: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_foundation.png", raw: true },
  prop_cathedral_rose_window: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_rose_window.png", raw: true },
  prop_cathedral_houses: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_houses.png", raw: true },
  prop_cathedral_defenses: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_defenses.png", raw: true },
  prop_cathedral_mountain_shrine: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_mountain_shrine.png", raw: true },
  prop_cathedral_throne: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_throne.png", raw: true },
  prop_cathedral_memorial: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_memorial.png", raw: true },
  prop_cathedral_soul_bound: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_soul_bound.png", raw: true },
  prop_cathedral_soul_free: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_soul_free.png", raw: true },
  prop_cathedral_seal: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_seal.png", raw: true },
  prop_cathedral_seal_broken: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_seal_broken.png", raw: true },
  prop_cathedral_reliquary: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_reliquary.png", raw: true },
  prop_cathedral_reliquary_open: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_reliquary_open.png", raw: true },
  prop_cathedral_floor_pale: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_floor_pale.png", raw: true },
  prop_cathedral_floor_dark: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_floor_dark.png", raw: true },
  prop_cathedral_floor_street: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_floor_street.png", raw: true },
  prop_cathedral_floor_fortress: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_floor_fortress.png", raw: true },
  prop_cathedral_glass: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_glass.png", raw: true },
  prop_cathedral_rubble_decal: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_rubble_decal.png", raw: true },
  /* End cathedral memory library v1. */


  /* Imperial modular architecture v1. */
  prop_act3_arch_palace_south: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_palace_south.png", raw: true },
  prop_act3_arch_palace_east: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_palace_east.png", raw: true },
  prop_act3_arch_palace_outer: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_palace_outer.png", raw: true },
  prop_act3_arch_palace_inner: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_palace_inner.png", raw: true },
  prop_act3_arch_palace_pillar: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_palace_pillar.png", raw: true },
  prop_act3_arch_palace_broken: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_palace_broken.png", raw: true },
  prop_act3_arch_palace_door: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_palace_door.png", raw: true },
  prop_act3_arch_palace_buttress: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_palace_buttress.png", raw: true },
  prop_act3_arch_tomb_south: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_tomb_south.png", raw: true },
  prop_act3_arch_tomb_east: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_tomb_east.png", raw: true },
  prop_act3_arch_tomb_outer: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_tomb_outer.png", raw: true },
  prop_act3_arch_tomb_inner: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_tomb_inner.png", raw: true },
  prop_act3_arch_tomb_pillar: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_tomb_pillar.png", raw: true },
  prop_act3_arch_tomb_broken: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_tomb_broken.png", raw: true },
  prop_act3_arch_tomb_door: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_tomb_door.png", raw: true },
  prop_act3_arch_tomb_buttress: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_tomb_buttress.png", raw: true },
  prop_act3_arch_bridge_deck_east: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_bridge_deck_east.png", raw: true },
  prop_act3_arch_bridge_deck_south: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_bridge_deck_south.png", raw: true },
  prop_act3_arch_bridge_arch: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_bridge_arch.png", raw: true },
  prop_act3_arch_bridge_stairs_east: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_bridge_stairs_east.png", raw: true },
  prop_act3_arch_bridge_stairs_south: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_bridge_stairs_south.png", raw: true },
  prop_act3_arch_bridge_parapet: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_bridge_parapet.png", raw: true },
  prop_act3_arch_rock_east: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_rock_east.png", raw: true },
  prop_act3_arch_rock_south: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_rock_south.png", raw: true },
  prop_act3_arch_rock_outer: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_rock_outer.png", raw: true },
  prop_act3_arch_rock_retaining: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_rock_retaining.png", raw: true },
  prop_act3_arch_sandstone_south: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_sandstone_south.png", raw: true },
  prop_act3_arch_sandstone_east: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_sandstone_east.png", raw: true },
  prop_act3_arch_sandstone_outer: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_sandstone_outer.png", raw: true },
  prop_act3_arch_sandstone_inner: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_sandstone_inner.png", raw: true },
  prop_act3_arch_sandstone_pillar: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_sandstone_pillar.png", raw: true },
  prop_act3_arch_sandstone_broken: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_sandstone_broken.png", raw: true },
  prop_act3_arch_sandstone_door: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_sandstone_door.png", raw: true },
  prop_act3_arch_sandstone_buttress: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_sandstone_buttress.png", raw: true },
  prop_act3_arch_deckmaterial_material: { src: "assets/sprites_src/gameplay_art/world/props/act3_arch_deckmaterial_material.png", raw: true },
  /* End imperial modular architecture. */
  /* Act 2 boundary library v1. */
  prop_a2boundary_masonry_east: { src: "assets/sprites_src/gameplay_art/world/props/a2boundary_masonry_east.png", raw: true },
  prop_a2boundary_masonry_south: { src: "assets/sprites_src/gameplay_art/world/props/a2boundary_masonry_south.png", raw: true },
  prop_a2boundary_masonry_east_alt: { src: "assets/sprites_src/gameplay_art/world/props/a2boundary_masonry_east_alt.png", raw: true },
  prop_a2boundary_masonry_south_alt: { src: "assets/sprites_src/gameplay_art/world/props/a2boundary_masonry_south_alt.png", raw: true },
  prop_a2boundary_masonry_outer: { src: "assets/sprites_src/gameplay_art/world/props/a2boundary_masonry_outer.png", raw: true },
  prop_a2boundary_masonry_inner: { src: "assets/sprites_src/gameplay_art/world/props/a2boundary_masonry_inner.png", raw: true },
  prop_a2boundary_masonry_end_east: { src: "assets/sprites_src/gameplay_art/world/props/a2boundary_masonry_end_east.png", raw: true },
  prop_a2boundary_masonry_end_south: { src: "assets/sprites_src/gameplay_art/world/props/a2boundary_masonry_end_south.png", raw: true },
  prop_a2boundary_masonry_door_east: { src: "assets/sprites_src/gameplay_art/world/props/a2boundary_masonry_door_east.png", raw: true },
  prop_a2boundary_masonry_door_south: { src: "assets/sprites_src/gameplay_art/world/props/a2boundary_masonry_door_south.png", raw: true },
  prop_a2boundary_masonry_broken_east: { src: "assets/sprites_src/gameplay_art/world/props/a2boundary_masonry_broken_east.png", raw: true },
  prop_a2boundary_masonry_broken_south: { src: "assets/sprites_src/gameplay_art/world/props/a2boundary_masonry_broken_south.png", raw: true },
  prop_a2boundary_shore_east: { src: "assets/sprites_src/gameplay_art/world/props/a2boundary_shore_east.png", raw: true },
  prop_a2boundary_shore_south: { src: "assets/sprites_src/gameplay_art/world/props/a2boundary_shore_south.png", raw: true },
  prop_a2boundary_shore_east_alt: { src: "assets/sprites_src/gameplay_art/world/props/a2boundary_shore_east_alt.png", raw: true },
  prop_a2boundary_shore_south_alt: { src: "assets/sprites_src/gameplay_art/world/props/a2boundary_shore_south_alt.png", raw: true },
  prop_a2boundary_shore_outer: { src: "assets/sprites_src/gameplay_art/world/props/a2boundary_shore_outer.png", raw: true },
  prop_a2boundary_shore_inner: { src: "assets/sprites_src/gameplay_art/world/props/a2boundary_shore_inner.png", raw: true },
  prop_a2boundary_shore_end_east: { src: "assets/sprites_src/gameplay_art/world/props/a2boundary_shore_end_east.png", raw: true },
  prop_a2boundary_shore_end_south: { src: "assets/sprites_src/gameplay_art/world/props/a2boundary_shore_end_south.png", raw: true },
  prop_a2boundary_root_east: { src: "assets/sprites_src/gameplay_art/world/props/a2boundary_root_east.png", raw: true },
  prop_a2boundary_root_south: { src: "assets/sprites_src/gameplay_art/world/props/a2boundary_root_south.png", raw: true },
  prop_a2boundary_root_east_alt: { src: "assets/sprites_src/gameplay_art/world/props/a2boundary_root_east_alt.png", raw: true },
  prop_a2boundary_root_south_alt: { src: "assets/sprites_src/gameplay_art/world/props/a2boundary_root_south_alt.png", raw: true },
  prop_a2boundary_root_outer: { src: "assets/sprites_src/gameplay_art/world/props/a2boundary_root_outer.png", raw: true },
  prop_a2boundary_root_inner: { src: "assets/sprites_src/gameplay_art/world/props/a2boundary_root_inner.png", raw: true },
  prop_a2boundary_root_end_east: { src: "assets/sprites_src/gameplay_art/world/props/a2boundary_root_end_east.png", raw: true },
  prop_a2boundary_root_end_south: { src: "assets/sprites_src/gameplay_art/world/props/a2boundary_root_end_south.png", raw: true },
  /* End Act 2 boundary library v1. */

  /* Act 2 threshold library v1. */
  prop_a2threshold_monastery_out: { src: "assets/sprites_src/gameplay_art/world/props/a2threshold_monastery_out.png", raw: true },
  prop_a2threshold_reeds_out_left: { src: "assets/sprites_src/gameplay_art/world/props/a2threshold_reeds_out_left.png", raw: true },
  prop_a2threshold_reeds_out_right: { src: "assets/sprites_src/gameplay_art/world/props/a2threshold_reeds_out_right.png", raw: true },
  prop_a2threshold_monastery_in: { src: "assets/sprites_src/gameplay_art/world/props/a2threshold_monastery_in.png", raw: true },
  prop_a2threshold_sluice_out: { src: "assets/sprites_src/gameplay_art/world/props/a2threshold_sluice_out.png", raw: true },
  prop_a2threshold_sluice_in: { src: "assets/sprites_src/gameplay_art/world/props/a2threshold_sluice_in.png", raw: true },
  prop_a2threshold_reeds_in_left: { src: "assets/sprites_src/gameplay_art/world/props/a2threshold_reeds_in_left.png", raw: true },
  prop_a2threshold_reeds_in_right: { src: "assets/sprites_src/gameplay_art/world/props/a2threshold_reeds_in_right.png", raw: true },
  prop_a2threshold_ritual_out_left: { src: "assets/sprites_src/gameplay_art/world/props/a2threshold_ritual_out_left.png", raw: true },
  prop_a2threshold_ritual_out_right: { src: "assets/sprites_src/gameplay_art/world/props/a2threshold_ritual_out_right.png", raw: true },
  prop_a2threshold_ritual_in_left: { src: "assets/sprites_src/gameplay_art/world/props/a2threshold_ritual_in_left.png", raw: true },
  prop_a2threshold_ritual_in_right: { src: "assets/sprites_src/gameplay_art/world/props/a2threshold_ritual_in_right.png", raw: true },
  /* End Act 2 threshold library v1. */
  /* Act 3 visual materials. */
  prop_a3visual_sand: { src: "assets/sprites_src/gameplay_art/world/props/a3visual_sand.png", raw: true },
  prop_a3visual_sandstone: { src: "assets/sprites_src/gameplay_art/world/props/a3visual_sandstone.png", raw: true },
  prop_a3visual_slate: { src: "assets/sprites_src/gameplay_art/world/props/a3visual_slate.png", raw: true },
  prop_a3visual_palace: { src: "assets/sprites_src/gameplay_art/world/props/a3visual_palace.png", raw: true },
  prop_a3visual_sun: { src: "assets/sprites_src/gameplay_art/world/props/a3visual_sun.png", raw: true },
  prop_a3visual_eclipse: { src: "assets/sprites_src/gameplay_art/world/props/a3visual_eclipse.png", raw: true },
  prop_a3visual_wall_sandstone: { src: "assets/sprites_src/gameplay_art/world/props/a3visual_wall_sandstone.png", raw: true },
  prop_a3visual_wall_tomb: { src: "assets/sprites_src/gameplay_art/world/props/a3visual_wall_tomb.png", raw: true },
  prop_a3visual_wall_palace: { src: "assets/sprites_src/gameplay_art/world/props/a3visual_wall_palace.png", raw: true },
  prop_a3visual_wall_sovereign: { src: "assets/sprites_src/gameplay_art/world/props/a3visual_wall_sovereign.png", raw: true },
  /* End Act 3 visual materials. */
  prop_a4stone_paving: { src: "assets/sprites_src/gameplay_art/world/props/a4stone_paving.png", raw: true },
  prop_cathedral_pews: { src: "assets/sprites_src/gameplay_art/world/props/cathedral_pews.png", raw: true },
  /* Act 4 floor inlays. */
  prop_a4v2_inlay_pale: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_inlay_pale.png", raw: true },
  prop_a4v2_inlay_dark: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_inlay_dark.png", raw: true },
  prop_a4v2_inlay_ash: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_inlay_ash.png", raw: true },
  prop_a4v2_inlay_bastion: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_inlay_bastion.png", raw: true },
  /* End Act 4 floor inlays. */
  /* Act 4 environment library v2. */
  prop_a4v2_cliff_pale: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_cliff_pale.png", raw: true },
  prop_a4v2_cliff_dark: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_cliff_dark.png", raw: true },
  prop_a4v2_cliff_ash: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_cliff_ash.png", raw: true },
  prop_a4v2_cliff_bastion: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_cliff_bastion.png", raw: true },
  prop_a4v2_floor_pale: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_floor_pale.png", raw: true },
  prop_a4v2_floor_dark: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_floor_dark.png", raw: true },
  prop_a4v2_floor_ash: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_floor_ash.png", raw: true },
  prop_a4v2_floor_bastion: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_floor_bastion.png", raw: true },
  prop_a4v2_wall_pale: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_wall_pale.png", raw: true },
  prop_a4v2_wall_dark: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_wall_dark.png", raw: true },
  prop_a4v2_wall_ash: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_wall_ash.png", raw: true },
  prop_a4v2_wall_bastion: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_wall_bastion.png", raw: true },
  prop_a4v2_door_pale: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_door_pale.png", raw: true },
  prop_a4v2_door_dark: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_door_dark.png", raw: true },
  prop_a4v2_door_ash: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_door_ash.png", raw: true },
  prop_a4v2_door_bastion: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_door_bastion.png", raw: true },
  prop_a4v2_pier_pale: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_pier_pale.png", raw: true },
  prop_a4v2_crag_pale: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_crag_pale.png", raw: true },
  prop_a4v2_pier_dark: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_pier_dark.png", raw: true },
  prop_a4v2_crag_dark: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_crag_dark.png", raw: true },
  prop_a4v2_pier_ash: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_pier_ash.png", raw: true },
  prop_a4v2_crag_ash: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_crag_ash.png", raw: true },
  prop_a4v2_pier_bastion: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_pier_bastion.png", raw: true },
  prop_a4v2_crag_bastion: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_crag_bastion.png", raw: true },
  prop_a4v2_pier_pale: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_pier_pale.png", raw: true },
  prop_a4v2_crag_pale: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_crag_pale.png", raw: true },
  prop_a4v2_pier_dark: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_pier_dark.png", raw: true },
  prop_a4v2_crag_dark: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_crag_dark.png", raw: true },
  prop_a4v2_pier_ash: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_pier_ash.png", raw: true },
  prop_a4v2_crag_ash: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_crag_ash.png", raw: true },
  prop_a4v2_pier_bastion: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_pier_bastion.png", raw: true },
  prop_a4v2_crag_bastion: { src: "assets/sprites_src/gameplay_art/world/props/a4v2_crag_bastion.png", raw: true },
  /* End Act 4 environment library v2. */
  /* Act 4 environment library v1. */
  prop_a4env_pale_east: { src: "assets/sprites_src/gameplay_art/world/props/a4env_pale_east.png", raw: true },
  prop_a4env_pale_south: { src: "assets/sprites_src/gameplay_art/world/props/a4env_pale_south.png", raw: true },
  prop_a4env_pale_east_alt: { src: "assets/sprites_src/gameplay_art/world/props/a4env_pale_east_alt.png", raw: true },
  prop_a4env_pale_south_alt: { src: "assets/sprites_src/gameplay_art/world/props/a4env_pale_south_alt.png", raw: true },
  prop_a4env_pale_inner: { src: "assets/sprites_src/gameplay_art/world/props/a4env_pale_inner.png", raw: true },
  prop_a4env_pale_outer: { src: "assets/sprites_src/gameplay_art/world/props/a4env_pale_outer.png", raw: true },
  prop_a4env_pale_end_east: { src: "assets/sprites_src/gameplay_art/world/props/a4env_pale_end_east.png", raw: true },
  prop_a4env_pale_end_south: { src: "assets/sprites_src/gameplay_art/world/props/a4env_pale_end_south.png", raw: true },
  prop_a4env_pale_broken_east: { src: "assets/sprites_src/gameplay_art/world/props/a4env_pale_broken_east.png", raw: true },
  prop_a4env_pale_broken_south: { src: "assets/sprites_src/gameplay_art/world/props/a4env_pale_broken_south.png", raw: true },
  prop_a4env_pale_door_east: { src: "assets/sprites_src/gameplay_art/world/props/a4env_pale_door_east.png", raw: true },
  prop_a4env_pale_door_south: { src: "assets/sprites_src/gameplay_art/world/props/a4env_pale_door_south.png", raw: true },
  prop_a4env_pale_foundation_east: { src: "assets/sprites_src/gameplay_art/world/props/a4env_pale_foundation_east.png", raw: true },
  prop_a4env_pale_foundation_south: { src: "assets/sprites_src/gameplay_art/world/props/a4env_pale_foundation_south.png", raw: true },
  prop_a4env_pale_foundation_corner: { src: "assets/sprites_src/gameplay_art/world/props/a4env_pale_foundation_corner.png", raw: true },
  prop_a4env_pale_abutment: { src: "assets/sprites_src/gameplay_art/world/props/a4env_pale_abutment.png", raw: true },
  prop_a4env_dark_east: { src: "assets/sprites_src/gameplay_art/world/props/a4env_dark_east.png", raw: true },
  prop_a4env_dark_south: { src: "assets/sprites_src/gameplay_art/world/props/a4env_dark_south.png", raw: true },
  prop_a4env_dark_east_alt: { src: "assets/sprites_src/gameplay_art/world/props/a4env_dark_east_alt.png", raw: true },
  prop_a4env_dark_south_alt: { src: "assets/sprites_src/gameplay_art/world/props/a4env_dark_south_alt.png", raw: true },
  prop_a4env_dark_inner: { src: "assets/sprites_src/gameplay_art/world/props/a4env_dark_inner.png", raw: true },
  prop_a4env_dark_outer: { src: "assets/sprites_src/gameplay_art/world/props/a4env_dark_outer.png", raw: true },
  prop_a4env_dark_end_east: { src: "assets/sprites_src/gameplay_art/world/props/a4env_dark_end_east.png", raw: true },
  prop_a4env_dark_end_south: { src: "assets/sprites_src/gameplay_art/world/props/a4env_dark_end_south.png", raw: true },
  prop_a4env_dark_broken_east: { src: "assets/sprites_src/gameplay_art/world/props/a4env_dark_broken_east.png", raw: true },
  prop_a4env_dark_broken_south: { src: "assets/sprites_src/gameplay_art/world/props/a4env_dark_broken_south.png", raw: true },
  prop_a4env_dark_door_east: { src: "assets/sprites_src/gameplay_art/world/props/a4env_dark_door_east.png", raw: true },
  prop_a4env_dark_door_south: { src: "assets/sprites_src/gameplay_art/world/props/a4env_dark_door_south.png", raw: true },
  prop_a4env_dark_foundation_east: { src: "assets/sprites_src/gameplay_art/world/props/a4env_dark_foundation_east.png", raw: true },
  prop_a4env_dark_foundation_south: { src: "assets/sprites_src/gameplay_art/world/props/a4env_dark_foundation_south.png", raw: true },
  prop_a4env_dark_foundation_corner: { src: "assets/sprites_src/gameplay_art/world/props/a4env_dark_foundation_corner.png", raw: true },
  prop_a4env_dark_abutment: { src: "assets/sprites_src/gameplay_art/world/props/a4env_dark_abutment.png", raw: true },
  prop_a4env_ash_east: { src: "assets/sprites_src/gameplay_art/world/props/a4env_ash_east.png", raw: true },
  prop_a4env_ash_south: { src: "assets/sprites_src/gameplay_art/world/props/a4env_ash_south.png", raw: true },
  prop_a4env_ash_east_alt: { src: "assets/sprites_src/gameplay_art/world/props/a4env_ash_east_alt.png", raw: true },
  prop_a4env_ash_south_alt: { src: "assets/sprites_src/gameplay_art/world/props/a4env_ash_south_alt.png", raw: true },
  prop_a4env_ash_inner: { src: "assets/sprites_src/gameplay_art/world/props/a4env_ash_inner.png", raw: true },
  prop_a4env_ash_outer: { src: "assets/sprites_src/gameplay_art/world/props/a4env_ash_outer.png", raw: true },
  prop_a4env_ash_end_east: { src: "assets/sprites_src/gameplay_art/world/props/a4env_ash_end_east.png", raw: true },
  prop_a4env_ash_end_south: { src: "assets/sprites_src/gameplay_art/world/props/a4env_ash_end_south.png", raw: true },
  prop_a4env_ash_broken_east: { src: "assets/sprites_src/gameplay_art/world/props/a4env_ash_broken_east.png", raw: true },
  prop_a4env_ash_broken_south: { src: "assets/sprites_src/gameplay_art/world/props/a4env_ash_broken_south.png", raw: true },
  prop_a4env_ash_door_east: { src: "assets/sprites_src/gameplay_art/world/props/a4env_ash_door_east.png", raw: true },
  prop_a4env_ash_door_south: { src: "assets/sprites_src/gameplay_art/world/props/a4env_ash_door_south.png", raw: true },
  prop_a4env_ash_foundation_east: { src: "assets/sprites_src/gameplay_art/world/props/a4env_ash_foundation_east.png", raw: true },
  prop_a4env_ash_foundation_south: { src: "assets/sprites_src/gameplay_art/world/props/a4env_ash_foundation_south.png", raw: true },
  prop_a4env_ash_foundation_corner: { src: "assets/sprites_src/gameplay_art/world/props/a4env_ash_foundation_corner.png", raw: true },
  prop_a4env_ash_abutment: { src: "assets/sprites_src/gameplay_art/world/props/a4env_ash_abutment.png", raw: true },
  prop_a4env_bastion_east: { src: "assets/sprites_src/gameplay_art/world/props/a4env_bastion_east.png", raw: true },
  prop_a4env_bastion_south: { src: "assets/sprites_src/gameplay_art/world/props/a4env_bastion_south.png", raw: true },
  prop_a4env_bastion_east_alt: { src: "assets/sprites_src/gameplay_art/world/props/a4env_bastion_east_alt.png", raw: true },
  prop_a4env_bastion_south_alt: { src: "assets/sprites_src/gameplay_art/world/props/a4env_bastion_south_alt.png", raw: true },
  prop_a4env_bastion_inner: { src: "assets/sprites_src/gameplay_art/world/props/a4env_bastion_inner.png", raw: true },
  prop_a4env_bastion_outer: { src: "assets/sprites_src/gameplay_art/world/props/a4env_bastion_outer.png", raw: true },
  prop_a4env_bastion_end_east: { src: "assets/sprites_src/gameplay_art/world/props/a4env_bastion_end_east.png", raw: true },
  prop_a4env_bastion_end_south: { src: "assets/sprites_src/gameplay_art/world/props/a4env_bastion_end_south.png", raw: true },
  prop_a4env_bastion_broken_east: { src: "assets/sprites_src/gameplay_art/world/props/a4env_bastion_broken_east.png", raw: true },
  prop_a4env_bastion_broken_south: { src: "assets/sprites_src/gameplay_art/world/props/a4env_bastion_broken_south.png", raw: true },
  prop_a4env_bastion_door_east: { src: "assets/sprites_src/gameplay_art/world/props/a4env_bastion_door_east.png", raw: true },
  prop_a4env_bastion_door_south: { src: "assets/sprites_src/gameplay_art/world/props/a4env_bastion_door_south.png", raw: true },
  prop_a4env_bastion_foundation_east: { src: "assets/sprites_src/gameplay_art/world/props/a4env_bastion_foundation_east.png", raw: true },
  prop_a4env_bastion_foundation_south: { src: "assets/sprites_src/gameplay_art/world/props/a4env_bastion_foundation_south.png", raw: true },
  prop_a4env_bastion_foundation_corner: { src: "assets/sprites_src/gameplay_art/world/props/a4env_bastion_foundation_corner.png", raw: true },
  prop_a4env_bastion_abutment: { src: "assets/sprites_src/gameplay_art/world/props/a4env_bastion_abutment.png", raw: true },
  prop_a4env_floor_pale: { src: "assets/sprites_src/gameplay_art/world/props/a4env_floor_pale.png", raw: true },
  prop_a4env_transition_pale: { src: "assets/sprites_src/gameplay_art/world/props/a4env_transition_pale.png", raw: true },
  prop_a4env_floor_dark: { src: "assets/sprites_src/gameplay_art/world/props/a4env_floor_dark.png", raw: true },
  prop_a4env_transition_dark: { src: "assets/sprites_src/gameplay_art/world/props/a4env_transition_dark.png", raw: true },
  prop_a4env_floor_ash: { src: "assets/sprites_src/gameplay_art/world/props/a4env_floor_ash.png", raw: true },
  prop_a4env_transition_ash: { src: "assets/sprites_src/gameplay_art/world/props/a4env_transition_ash.png", raw: true },
  prop_a4env_floor_bastion: { src: "assets/sprites_src/gameplay_art/world/props/a4env_floor_bastion.png", raw: true },
  prop_a4env_transition_bastion: { src: "assets/sprites_src/gameplay_art/world/props/a4env_transition_bastion.png", raw: true },
  /* End Act 4 environment library v1. */
  /* Act 5 environment library v1. */
  prop_a5env_biome_east: { src: "assets/sprites_src/gameplay_art/world/props/a5env_biome_east.png", raw: true },
  prop_a5env_biome_south: { src: "assets/sprites_src/gameplay_art/world/props/a5env_biome_south.png", raw: true },
  prop_a5env_biome_east_alt: { src: "assets/sprites_src/gameplay_art/world/props/a5env_biome_east_alt.png", raw: true },
  prop_a5env_biome_south_alt: { src: "assets/sprites_src/gameplay_art/world/props/a5env_biome_south_alt.png", raw: true },
  prop_a5env_biome_outer: { src: "assets/sprites_src/gameplay_art/world/props/a5env_biome_outer.png", raw: true },
  prop_a5env_biome_inner: { src: "assets/sprites_src/gameplay_art/world/props/a5env_biome_inner.png", raw: true },
  prop_a5env_biome_end_east: { src: "assets/sprites_src/gameplay_art/world/props/a5env_biome_end_east.png", raw: true },
  prop_a5env_biome_end_south: { src: "assets/sprites_src/gameplay_art/world/props/a5env_biome_end_south.png", raw: true },
  prop_a5env_biome_broken_east: { src: "assets/sprites_src/gameplay_art/world/props/a5env_biome_broken_east.png", raw: true },
  prop_a5env_biome_broken_south: { src: "assets/sprites_src/gameplay_art/world/props/a5env_biome_broken_south.png", raw: true },
  prop_a5env_biome_ground: { src: "assets/sprites_src/gameplay_art/world/props/a5env_biome_ground.png", raw: true },
  prop_a5env_biome_pillar: { src: "assets/sprites_src/gameplay_art/world/props/a5env_biome_pillar.png", raw: true },
  prop_a5env_defense_east: { src: "assets/sprites_src/gameplay_art/world/props/a5env_defense_east.png", raw: true },
  prop_a5env_defense_south: { src: "assets/sprites_src/gameplay_art/world/props/a5env_defense_south.png", raw: true },
  prop_a5env_defense_east_alt: { src: "assets/sprites_src/gameplay_art/world/props/a5env_defense_east_alt.png", raw: true },
  prop_a5env_defense_south_alt: { src: "assets/sprites_src/gameplay_art/world/props/a5env_defense_south_alt.png", raw: true },
  prop_a5env_defense_outer: { src: "assets/sprites_src/gameplay_art/world/props/a5env_defense_outer.png", raw: true },
  prop_a5env_defense_inner: { src: "assets/sprites_src/gameplay_art/world/props/a5env_defense_inner.png", raw: true },
  prop_a5env_defense_end_east: { src: "assets/sprites_src/gameplay_art/world/props/a5env_defense_end_east.png", raw: true },
  prop_a5env_defense_end_south: { src: "assets/sprites_src/gameplay_art/world/props/a5env_defense_end_south.png", raw: true },
  prop_a5env_defense_broken_east: { src: "assets/sprites_src/gameplay_art/world/props/a5env_defense_broken_east.png", raw: true },
  prop_a5env_defense_broken_south: { src: "assets/sprites_src/gameplay_art/world/props/a5env_defense_broken_south.png", raw: true },
  prop_a5env_defense_connector_east: { src: "assets/sprites_src/gameplay_art/world/props/a5env_defense_connector_east.png", raw: true },
  prop_a5env_defense_connector_south: { src: "assets/sprites_src/gameplay_art/world/props/a5env_defense_connector_south.png", raw: true },
  prop_a5env_defense_door_east: { src: "assets/sprites_src/gameplay_art/world/props/a5env_defense_door_east.png", raw: true },
  prop_a5env_defense_door_south: { src: "assets/sprites_src/gameplay_art/world/props/a5env_defense_door_south.png", raw: true },
  prop_a5env_defense_ground: { src: "assets/sprites_src/gameplay_art/world/props/a5env_defense_ground.png", raw: true },
  prop_a5env_defense_pillar: { src: "assets/sprites_src/gameplay_art/world/props/a5env_defense_pillar.png", raw: true },
  prop_a5env_bastion_east: { src: "assets/sprites_src/gameplay_art/world/props/a5env_bastion_east.png", raw: true },
  prop_a5env_bastion_south: { src: "assets/sprites_src/gameplay_art/world/props/a5env_bastion_south.png", raw: true },
  prop_a5env_bastion_east_alt: { src: "assets/sprites_src/gameplay_art/world/props/a5env_bastion_east_alt.png", raw: true },
  prop_a5env_bastion_south_alt: { src: "assets/sprites_src/gameplay_art/world/props/a5env_bastion_south_alt.png", raw: true },
  prop_a5env_bastion_outer: { src: "assets/sprites_src/gameplay_art/world/props/a5env_bastion_outer.png", raw: true },
  prop_a5env_bastion_inner: { src: "assets/sprites_src/gameplay_art/world/props/a5env_bastion_inner.png", raw: true },
  prop_a5env_bastion_end_east: { src: "assets/sprites_src/gameplay_art/world/props/a5env_bastion_end_east.png", raw: true },
  prop_a5env_bastion_end_south: { src: "assets/sprites_src/gameplay_art/world/props/a5env_bastion_end_south.png", raw: true },
  prop_a5env_bastion_broken_east: { src: "assets/sprites_src/gameplay_art/world/props/a5env_bastion_broken_east.png", raw: true },
  prop_a5env_bastion_broken_south: { src: "assets/sprites_src/gameplay_art/world/props/a5env_bastion_broken_south.png", raw: true },
  prop_a5env_bastion_connector_east: { src: "assets/sprites_src/gameplay_art/world/props/a5env_bastion_connector_east.png", raw: true },
  prop_a5env_bastion_connector_south: { src: "assets/sprites_src/gameplay_art/world/props/a5env_bastion_connector_south.png", raw: true },
  prop_a5env_bastion_door_east: { src: "assets/sprites_src/gameplay_art/world/props/a5env_bastion_door_east.png", raw: true },
  prop_a5env_bastion_door_south: { src: "assets/sprites_src/gameplay_art/world/props/a5env_bastion_door_south.png", raw: true },
  prop_a5env_bastion_ground: { src: "assets/sprites_src/gameplay_art/world/props/a5env_bastion_ground.png", raw: true },
  prop_a5env_bastion_pillar: { src: "assets/sprites_src/gameplay_art/world/props/a5env_bastion_pillar.png", raw: true },
  prop_a5env_throne_east: { src: "assets/sprites_src/gameplay_art/world/props/a5env_throne_east.png", raw: true },
  prop_a5env_throne_south: { src: "assets/sprites_src/gameplay_art/world/props/a5env_throne_south.png", raw: true },
  prop_a5env_throne_east_alt: { src: "assets/sprites_src/gameplay_art/world/props/a5env_throne_east_alt.png", raw: true },
  prop_a5env_throne_south_alt: { src: "assets/sprites_src/gameplay_art/world/props/a5env_throne_south_alt.png", raw: true },
  prop_a5env_throne_outer: { src: "assets/sprites_src/gameplay_art/world/props/a5env_throne_outer.png", raw: true },
  prop_a5env_throne_inner: { src: "assets/sprites_src/gameplay_art/world/props/a5env_throne_inner.png", raw: true },
  prop_a5env_throne_end_east: { src: "assets/sprites_src/gameplay_art/world/props/a5env_throne_end_east.png", raw: true },
  prop_a5env_throne_end_south: { src: "assets/sprites_src/gameplay_art/world/props/a5env_throne_end_south.png", raw: true },
  prop_a5env_throne_broken_east: { src: "assets/sprites_src/gameplay_art/world/props/a5env_throne_broken_east.png", raw: true },
  prop_a5env_throne_broken_south: { src: "assets/sprites_src/gameplay_art/world/props/a5env_throne_broken_south.png", raw: true },
  prop_a5env_throne_connector_east: { src: "assets/sprites_src/gameplay_art/world/props/a5env_throne_connector_east.png", raw: true },
  prop_a5env_throne_connector_south: { src: "assets/sprites_src/gameplay_art/world/props/a5env_throne_connector_south.png", raw: true },
  prop_a5env_throne_door_east: { src: "assets/sprites_src/gameplay_art/world/props/a5env_throne_door_east.png", raw: true },
  prop_a5env_throne_door_south: { src: "assets/sprites_src/gameplay_art/world/props/a5env_throne_door_south.png", raw: true },
  prop_a5env_throne_ground: { src: "assets/sprites_src/gameplay_art/world/props/a5env_throne_ground.png", raw: true },
  prop_a5env_throne_pillar: { src: "assets/sprites_src/gameplay_art/world/props/a5env_throne_pillar.png", raw: true },
  /* End Act 5 environment library v1. */

  /* Act II visual materials v1. */
  prop_a2visual_water: { src: "assets/sprites_src/gameplay_art/world/props/a2visual_water.png", raw: true },
  prop_a2visual_moss: { src: "assets/sprites_src/gameplay_art/world/props/a2visual_moss.png", raw: true },
  prop_a2visual_cypress: { src: "assets/sprites_src/gameplay_art/world/props/a2visual_cypress.png", raw: true },
  prop_a2visual_seal: { src: "assets/sprites_src/gameplay_art/world/props/a2visual_seal.png", raw: true },
  prop_a2visual_pier: { src: "assets/sprites_src/gameplay_art/world/props/a2visual_pier.png", raw: true },
  /* End Act II visual materials v1. */
  /* Act I habitats artwork. */
  prop_shardpeak_memorial: { src: "assets/sprites_src/gameplay_art/world/props/shardpeak_memorial.png", raw: true },
  prop_shardpeak_prayer_flags: { src: "assets/sprites_src/gameplay_art/world/props/shardpeak_prayer_flags.png", raw: true },
  prop_shardpeak_gatehouse: { src: "assets/sprites_src/gameplay_art/world/props/shardpeak_gatehouse.png", raw: true },
  prop_shardpeak_windbreak: { src: "assets/sprites_src/gameplay_art/world/props/shardpeak_windbreak.png", raw: true },
  prop_mine_crystal: { src: "assets/sprites_src/gameplay_art/world/props/mine_crystal.png", raw: true },
  prop_mine_crystal_broken: { src: "assets/sprites_src/gameplay_art/world/props/mine_crystal_broken.png", raw: true },
  /* End Act I habitats artwork. */
  /* Boss destination entrance art. */
  prop_boss_entrance_korvath: { src: "assets/sprites_src/gameplay_art/world/props/boss_entrance_korvath.png", raw: true },
  prop_boss_entrance_mire_mother: { src: "assets/sprites_src/gameplay_art/world/props/boss_entrance_mire_mother.png", raw: true },
  prop_boss_entrance_azram: { src: "assets/sprites_src/gameplay_art/world/props/boss_entrance_azram.png", raw: true },
  prop_boss_entrance_empty_archangel: { src: "assets/sprites_src/gameplay_art/world/props/boss_entrance_empty_archangel.png", raw: true },
  prop_boss_entrance_malthoron: { src: "assets/sprites_src/gameplay_art/world/props/boss_entrance_malthoron.png", raw: true },
  prop_boss_entrance_vethriss: { src: "assets/sprites_src/gameplay_art/world/props/boss_entrance_vethriss.png", raw: true },
  /* End boss destination entrance art. */
  /* Dedicated boss arena art. */
  prop_arena_korvath_0: { src: "assets/sprites_src/gameplay_art/world/props/arena_korvath_0.png", raw: true },
  prop_arena_korvath_1: { src: "assets/sprites_src/gameplay_art/world/props/arena_korvath_1.png", raw: true },
  prop_arena_korvath_2: { src: "assets/sprites_src/gameplay_art/world/props/arena_korvath_2.png", raw: true },
  prop_arena_korvath_3: { src: "assets/sprites_src/gameplay_art/world/props/arena_korvath_3.png", raw: true },
  prop_arena_korvath_4: { src: "assets/sprites_src/gameplay_art/world/props/arena_korvath_4.png", raw: true },
  prop_arena_korvath_5: { src: "assets/sprites_src/gameplay_art/world/props/arena_korvath_5.png", raw: true },
  prop_arena_mire_mother_0: { src: "assets/sprites_src/gameplay_art/world/props/arena_mire_mother_0.png", raw: true },
  prop_arena_mire_mother_1: { src: "assets/sprites_src/gameplay_art/world/props/arena_mire_mother_1.png", raw: true },
  prop_arena_mire_mother_2: { src: "assets/sprites_src/gameplay_art/world/props/arena_mire_mother_2.png", raw: true },
  prop_arena_mire_mother_3: { src: "assets/sprites_src/gameplay_art/world/props/arena_mire_mother_3.png", raw: true },
  prop_arena_mire_mother_4: { src: "assets/sprites_src/gameplay_art/world/props/arena_mire_mother_4.png", raw: true },
  prop_arena_mire_mother_5: { src: "assets/sprites_src/gameplay_art/world/props/arena_mire_mother_5.png", raw: true },
  prop_arena_azram_0: { src: "assets/sprites_src/gameplay_art/world/props/arena_azram_0.png", raw: true },
  prop_arena_azram_1: { src: "assets/sprites_src/gameplay_art/world/props/arena_azram_1.png", raw: true },
  prop_arena_azram_2: { src: "assets/sprites_src/gameplay_art/world/props/arena_azram_2.png", raw: true },
  prop_arena_azram_3: { src: "assets/sprites_src/gameplay_art/world/props/arena_azram_3.png", raw: true },
  prop_arena_azram_4: { src: "assets/sprites_src/gameplay_art/world/props/arena_azram_4.png", raw: true },
  prop_arena_azram_5: { src: "assets/sprites_src/gameplay_art/world/props/arena_azram_5.png", raw: true },
  prop_arena_empty_archangel_0: { src: "assets/sprites_src/gameplay_art/world/props/arena_empty_archangel_0.png", raw: true },
  prop_arena_empty_archangel_1: { src: "assets/sprites_src/gameplay_art/world/props/arena_empty_archangel_1.png", raw: true },
  prop_arena_empty_archangel_2: { src: "assets/sprites_src/gameplay_art/world/props/arena_empty_archangel_2.png", raw: true },
  prop_arena_empty_archangel_3: { src: "assets/sprites_src/gameplay_art/world/props/arena_empty_archangel_3.png", raw: true },
  prop_arena_empty_archangel_4: { src: "assets/sprites_src/gameplay_art/world/props/arena_empty_archangel_4.png", raw: true },
  prop_arena_empty_archangel_5: { src: "assets/sprites_src/gameplay_art/world/props/arena_empty_archangel_5.png", raw: true },
  prop_arena_malthoron_0: { src: "assets/sprites_src/gameplay_art/world/props/arena_malthoron_0.png", raw: true },
  prop_arena_malthoron_1: { src: "assets/sprites_src/gameplay_art/world/props/arena_malthoron_1.png", raw: true },
  prop_arena_malthoron_2: { src: "assets/sprites_src/gameplay_art/world/props/arena_malthoron_2.png", raw: true },
  prop_arena_malthoron_3: { src: "assets/sprites_src/gameplay_art/world/props/arena_malthoron_3.png", raw: true },
  prop_arena_malthoron_4: { src: "assets/sprites_src/gameplay_art/world/props/arena_malthoron_4.png", raw: true },
  prop_arena_malthoron_5: { src: "assets/sprites_src/gameplay_art/world/props/arena_malthoron_5.png", raw: true },
  prop_arena_vethriss_0: { src: "assets/sprites_src/gameplay_art/world/props/arena_vethriss_0.png", raw: true },
  prop_arena_vethriss_1: { src: "assets/sprites_src/gameplay_art/world/props/arena_vethriss_1.png", raw: true },
  prop_arena_vethriss_2: { src: "assets/sprites_src/gameplay_art/world/props/arena_vethriss_2.png", raw: true },
  prop_arena_vethriss_3: { src: "assets/sprites_src/gameplay_art/world/props/arena_vethriss_3.png", raw: true },
  prop_arena_vethriss_4: { src: "assets/sprites_src/gameplay_art/world/props/arena_vethriss_4.png", raw: true },
  prop_arena_vethriss_5: { src: "assets/sprites_src/gameplay_art/world/props/arena_vethriss_5.png", raw: true },
  /* End dedicated boss arena art. */
  /* Campaign visual assets v1. */
  prop_a1refresh_0: { src: "assets/sprites_src/gameplay_art/world/props/a1refresh_0.png", raw: true },
  prop_a1refresh_1: { src: "assets/sprites_src/gameplay_art/world/props/a1refresh_1.png", raw: true },
  prop_a1refresh_2: { src: "assets/sprites_src/gameplay_art/world/props/a1refresh_2.png", raw: true },
  prop_a1refresh_3: { src: "assets/sprites_src/gameplay_art/world/props/a1refresh_3.png", raw: true },
  prop_a1refresh_4: { src: "assets/sprites_src/gameplay_art/world/props/a1refresh_4.png", raw: true },
  prop_a1refresh_5: { src: "assets/sprites_src/gameplay_art/world/props/a1refresh_5.png", raw: true },
  prop_a2refresh_0: { src: "assets/sprites_src/gameplay_art/world/props/a2refresh_0.png", raw: true },
  prop_a2refresh_1: { src: "assets/sprites_src/gameplay_art/world/props/a2refresh_1.png", raw: true },
  prop_a2refresh_2: { src: "assets/sprites_src/gameplay_art/world/props/a2refresh_2.png", raw: true },
  prop_a2refresh_3: { src: "assets/sprites_src/gameplay_art/world/props/a2refresh_3.png", raw: true },
  prop_a2refresh_4: { src: "assets/sprites_src/gameplay_art/world/props/a2refresh_4.png", raw: true },
  prop_a2refresh_5: { src: "assets/sprites_src/gameplay_art/world/props/a2refresh_5.png", raw: true },
  prop_a3refresh_0: { src: "assets/sprites_src/gameplay_art/world/props/a3refresh_0.png", raw: true },
  prop_a3refresh_1: { src: "assets/sprites_src/gameplay_art/world/props/a3refresh_1.png", raw: true },
  prop_a3refresh_2: { src: "assets/sprites_src/gameplay_art/world/props/a3refresh_2.png", raw: true },
  prop_a3refresh_3: { src: "assets/sprites_src/gameplay_art/world/props/a3refresh_3.png", raw: true },
  prop_a3refresh_4: { src: "assets/sprites_src/gameplay_art/world/props/a3refresh_4.png", raw: true },
  prop_a3refresh_5: { src: "assets/sprites_src/gameplay_art/world/props/a3refresh_5.png", raw: true },
  prop_a4refresh_0: { src: "assets/sprites_src/gameplay_art/world/props/a4refresh_0.png", raw: true },
  prop_a4refresh_1: { src: "assets/sprites_src/gameplay_art/world/props/a4refresh_1.png", raw: true },
  prop_a4refresh_2: { src: "assets/sprites_src/gameplay_art/world/props/a4refresh_2.png", raw: true },
  prop_a4refresh_3: { src: "assets/sprites_src/gameplay_art/world/props/a4refresh_3.png", raw: true },
  prop_a4refresh_4: { src: "assets/sprites_src/gameplay_art/world/props/a4refresh_4.png", raw: true },
  prop_a4refresh_5: { src: "assets/sprites_src/gameplay_art/world/props/a4refresh_5.png", raw: true },
  prop_a5refresh_0: { src: "assets/sprites_src/gameplay_art/world/props/a5refresh_0.png", raw: true },
  prop_a5refresh_1: { src: "assets/sprites_src/gameplay_art/world/props/a5refresh_1.png", raw: true },
  prop_a5refresh_2: { src: "assets/sprites_src/gameplay_art/world/props/a5refresh_2.png", raw: true },
  prop_a5refresh_3: { src: "assets/sprites_src/gameplay_art/world/props/a5refresh_3.png", raw: true },
  prop_a5refresh_4: { src: "assets/sprites_src/gameplay_art/world/props/a5refresh_4.png", raw: true },
  prop_a5refresh_5: { src: "assets/sprites_src/gameplay_art/world/props/a5refresh_5.png", raw: true },
  /* End campaign visual assets v1. */
  /* Act I landscape polish v2. */
  prop_a1polish_fir: { src: "assets/sprites_src/gameplay_art/world/props/a1polish_fir.png", raw: true },
  prop_a1polish_firs: { src: "assets/sprites_src/gameplay_art/world/props/a1polish_firs.png", raw: true },
  prop_a1polish_pine: { src: "assets/sprites_src/gameplay_art/world/props/a1polish_pine.png", raw: true },
  prop_a1polish_crag: { src: "assets/sprites_src/gameplay_art/world/props/a1polish_crag.png", raw: true },
  prop_a1polish_boulders: { src: "assets/sprites_src/gameplay_art/world/props/a1polish_boulders.png", raw: true },
  prop_a1polish_standing_stone: { src: "assets/sprites_src/gameplay_art/world/props/a1polish_standing_stone.png", raw: true },
  prop_a1polish_snow: { src: "assets/sprites_src/gameplay_art/world/props/a1polish_snow.png", raw: true },
  /* End Act I landscape polish v2. */
  /* Act 1 environment library v1. */
  prop_a1env_north_east: { src: "assets/sprites_src/gameplay_art/world/props/a1env_north_east.png", raw: true },
  prop_a1env_north_east_alt: { src: "assets/sprites_src/gameplay_art/world/props/a1env_north_east_alt.png", raw: true },
  prop_a1env_north_south: { src: "assets/sprites_src/gameplay_art/world/props/a1env_north_south.png", raw: true },
  prop_a1env_north_south_alt: { src: "assets/sprites_src/gameplay_art/world/props/a1env_north_south_alt.png", raw: true },
  prop_a1env_north_outer: { src: "assets/sprites_src/gameplay_art/world/props/a1env_north_outer.png", raw: true },
  prop_a1env_north_inner: { src: "assets/sprites_src/gameplay_art/world/props/a1env_north_inner.png", raw: true },
  prop_a1env_north_end_east: { src: "assets/sprites_src/gameplay_art/world/props/a1env_north_end_east.png", raw: true },
  prop_a1env_north_end_south: { src: "assets/sprites_src/gameplay_art/world/props/a1env_north_end_south.png", raw: true },
  prop_a1env_north_broken: { src: "assets/sprites_src/gameplay_art/world/props/a1env_north_broken.png", raw: true },
  prop_a1env_north_ground: { src: "assets/sprites_src/gameplay_art/world/props/a1env_north_ground.png", raw: true },
  prop_a1env_north_door_out: { src: "assets/sprites_src/gameplay_art/world/props/a1env_north_door_out.png", raw: true },
  prop_a1env_north_door_in: { src: "assets/sprites_src/gameplay_art/world/props/a1env_north_door_in.png", raw: true },
  prop_a1env_mine_east: { src: "assets/sprites_src/gameplay_art/world/props/a1env_mine_east.png", raw: true },
  prop_a1env_mine_east_alt: { src: "assets/sprites_src/gameplay_art/world/props/a1env_mine_east_alt.png", raw: true },
  prop_a1env_mine_south: { src: "assets/sprites_src/gameplay_art/world/props/a1env_mine_south.png", raw: true },
  prop_a1env_mine_south_alt: { src: "assets/sprites_src/gameplay_art/world/props/a1env_mine_south_alt.png", raw: true },
  prop_a1env_mine_outer: { src: "assets/sprites_src/gameplay_art/world/props/a1env_mine_outer.png", raw: true },
  prop_a1env_mine_inner: { src: "assets/sprites_src/gameplay_art/world/props/a1env_mine_inner.png", raw: true },
  prop_a1env_mine_end_east: { src: "assets/sprites_src/gameplay_art/world/props/a1env_mine_end_east.png", raw: true },
  prop_a1env_mine_end_south: { src: "assets/sprites_src/gameplay_art/world/props/a1env_mine_end_south.png", raw: true },
  prop_a1env_mine_broken: { src: "assets/sprites_src/gameplay_art/world/props/a1env_mine_broken.png", raw: true },
  prop_a1env_mine_ground: { src: "assets/sprites_src/gameplay_art/world/props/a1env_mine_ground.png", raw: true },
  prop_a1env_mine_door_out: { src: "assets/sprites_src/gameplay_art/world/props/a1env_mine_door_out.png", raw: true },
  prop_a1env_mine_door_in: { src: "assets/sprites_src/gameplay_art/world/props/a1env_mine_door_in.png", raw: true },
  prop_a1env_temple_east: { src: "assets/sprites_src/gameplay_art/world/props/a1env_temple_east.png", raw: true },
  prop_a1env_temple_east_alt: { src: "assets/sprites_src/gameplay_art/world/props/a1env_temple_east_alt.png", raw: true },
  prop_a1env_temple_south: { src: "assets/sprites_src/gameplay_art/world/props/a1env_temple_south.png", raw: true },
  prop_a1env_temple_south_alt: { src: "assets/sprites_src/gameplay_art/world/props/a1env_temple_south_alt.png", raw: true },
  prop_a1env_temple_outer: { src: "assets/sprites_src/gameplay_art/world/props/a1env_temple_outer.png", raw: true },
  prop_a1env_temple_inner: { src: "assets/sprites_src/gameplay_art/world/props/a1env_temple_inner.png", raw: true },
  prop_a1env_temple_end_east: { src: "assets/sprites_src/gameplay_art/world/props/a1env_temple_end_east.png", raw: true },
  prop_a1env_temple_end_south: { src: "assets/sprites_src/gameplay_art/world/props/a1env_temple_end_south.png", raw: true },
  prop_a1env_temple_broken: { src: "assets/sprites_src/gameplay_art/world/props/a1env_temple_broken.png", raw: true },
  prop_a1env_temple_ground: { src: "assets/sprites_src/gameplay_art/world/props/a1env_temple_ground.png", raw: true },
  prop_a1env_temple_door_out: { src: "assets/sprites_src/gameplay_art/world/props/a1env_temple_door_out.png", raw: true },
  prop_a1env_temple_door_in: { src: "assets/sprites_src/gameplay_art/world/props/a1env_temple_door_in.png", raw: true },
  prop_a1env_town_east: { src: "assets/sprites_src/gameplay_art/world/props/a1env_town_east.png", raw: true },
  prop_a1env_town_east_alt: { src: "assets/sprites_src/gameplay_art/world/props/a1env_town_east_alt.png", raw: true },
  prop_a1env_town_south: { src: "assets/sprites_src/gameplay_art/world/props/a1env_town_south.png", raw: true },
  prop_a1env_town_south_alt: { src: "assets/sprites_src/gameplay_art/world/props/a1env_town_south_alt.png", raw: true },
  prop_a1env_town_outer: { src: "assets/sprites_src/gameplay_art/world/props/a1env_town_outer.png", raw: true },
  prop_a1env_town_inner: { src: "assets/sprites_src/gameplay_art/world/props/a1env_town_inner.png", raw: true },
  prop_a1env_town_end_east: { src: "assets/sprites_src/gameplay_art/world/props/a1env_town_end_east.png", raw: true },
  prop_a1env_town_end_south: { src: "assets/sprites_src/gameplay_art/world/props/a1env_town_end_south.png", raw: true },
  prop_a1env_town_broken: { src: "assets/sprites_src/gameplay_art/world/props/a1env_town_broken.png", raw: true },
  prop_a1env_town_ground: { src: "assets/sprites_src/gameplay_art/world/props/a1env_town_ground.png", raw: true },
  prop_a1env_town_door_out: { src: "assets/sprites_src/gameplay_art/world/props/a1env_town_door_out.png", raw: true },
  prop_a1env_town_door_in: { src: "assets/sprites_src/gameplay_art/world/props/a1env_town_door_in.png", raw: true },
  prop_a1env_ice_east: { src: "assets/sprites_src/gameplay_art/world/props/a1env_ice_east.png", raw: true },
  prop_a1env_ice_east_alt: { src: "assets/sprites_src/gameplay_art/world/props/a1env_ice_east_alt.png", raw: true },
  prop_a1env_ice_south: { src: "assets/sprites_src/gameplay_art/world/props/a1env_ice_south.png", raw: true },
  prop_a1env_ice_south_alt: { src: "assets/sprites_src/gameplay_art/world/props/a1env_ice_south_alt.png", raw: true },
  prop_a1env_ice_outer: { src: "assets/sprites_src/gameplay_art/world/props/a1env_ice_outer.png", raw: true },
  prop_a1env_ice_inner: { src: "assets/sprites_src/gameplay_art/world/props/a1env_ice_inner.png", raw: true },
  prop_a1env_ice_end_east: { src: "assets/sprites_src/gameplay_art/world/props/a1env_ice_end_east.png", raw: true },
  prop_a1env_ice_end_south: { src: "assets/sprites_src/gameplay_art/world/props/a1env_ice_end_south.png", raw: true },
  prop_a1env_ice_broken: { src: "assets/sprites_src/gameplay_art/world/props/a1env_ice_broken.png", raw: true },
  prop_a1env_ice_ground: { src: "assets/sprites_src/gameplay_art/world/props/a1env_ice_ground.png", raw: true },
  prop_a1env_ice_door_out: { src: "assets/sprites_src/gameplay_art/world/props/a1env_ice_door_out.png", raw: true },
  prop_a1env_ice_door_in: { src: "assets/sprites_src/gameplay_art/world/props/a1env_ice_door_in.png", raw: true },
  /* End Act 1 environment library v1. */

  /* Act III connected environment v1. */
  prop_a3env_sandstone_east: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sandstone_east.png", raw: true },
  prop_a3env_sandstone_south: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sandstone_south.png", raw: true },
  prop_a3env_sandstone_east_alt: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sandstone_east_alt.png", raw: true },
  prop_a3env_sandstone_south_alt: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sandstone_south_alt.png", raw: true },
  prop_a3env_sandstone_east_1: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sandstone_east_1.png", raw: true },
  prop_a3env_sandstone_south_1: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sandstone_south_1.png", raw: true },
  prop_a3env_sandstone_east_2: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sandstone_east_2.png", raw: true },
  prop_a3env_sandstone_south_2: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sandstone_south_2.png", raw: true },
  prop_a3env_sandstone_outer: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sandstone_outer.png", raw: true },
  prop_a3env_sandstone_inner: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sandstone_inner.png", raw: true },
  prop_a3env_sandstone_end_east: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sandstone_end_east.png", raw: true },
  prop_a3env_sandstone_end_south: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sandstone_end_south.png", raw: true },
  prop_a3env_sandstone_broken_east: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sandstone_broken_east.png", raw: true },
  prop_a3env_sandstone_broken_south: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sandstone_broken_south.png", raw: true },
  prop_a3env_sandstone_foundation: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sandstone_foundation.png", raw: true },
  prop_a3env_sandstone_paving: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sandstone_paving.png", raw: true },
  prop_a3env_palace_east: { src: "assets/sprites_src/gameplay_art/world/props/a3env_palace_east.png", raw: true },
  prop_a3env_palace_south: { src: "assets/sprites_src/gameplay_art/world/props/a3env_palace_south.png", raw: true },
  prop_a3env_palace_east_alt: { src: "assets/sprites_src/gameplay_art/world/props/a3env_palace_east_alt.png", raw: true },
  prop_a3env_palace_south_alt: { src: "assets/sprites_src/gameplay_art/world/props/a3env_palace_south_alt.png", raw: true },
  prop_a3env_palace_east_1: { src: "assets/sprites_src/gameplay_art/world/props/a3env_palace_east_1.png", raw: true },
  prop_a3env_palace_south_1: { src: "assets/sprites_src/gameplay_art/world/props/a3env_palace_south_1.png", raw: true },
  prop_a3env_palace_east_2: { src: "assets/sprites_src/gameplay_art/world/props/a3env_palace_east_2.png", raw: true },
  prop_a3env_palace_south_2: { src: "assets/sprites_src/gameplay_art/world/props/a3env_palace_south_2.png", raw: true },
  prop_a3env_palace_outer: { src: "assets/sprites_src/gameplay_art/world/props/a3env_palace_outer.png", raw: true },
  prop_a3env_palace_inner: { src: "assets/sprites_src/gameplay_art/world/props/a3env_palace_inner.png", raw: true },
  prop_a3env_palace_end_east: { src: "assets/sprites_src/gameplay_art/world/props/a3env_palace_end_east.png", raw: true },
  prop_a3env_palace_end_south: { src: "assets/sprites_src/gameplay_art/world/props/a3env_palace_end_south.png", raw: true },
  prop_a3env_palace_broken_east: { src: "assets/sprites_src/gameplay_art/world/props/a3env_palace_broken_east.png", raw: true },
  prop_a3env_palace_broken_south: { src: "assets/sprites_src/gameplay_art/world/props/a3env_palace_broken_south.png", raw: true },
  prop_a3env_palace_foundation: { src: "assets/sprites_src/gameplay_art/world/props/a3env_palace_foundation.png", raw: true },
  prop_a3env_palace_paving: { src: "assets/sprites_src/gameplay_art/world/props/a3env_palace_paving.png", raw: true },
  prop_a3env_tomb_east: { src: "assets/sprites_src/gameplay_art/world/props/a3env_tomb_east.png", raw: true },
  prop_a3env_tomb_south: { src: "assets/sprites_src/gameplay_art/world/props/a3env_tomb_south.png", raw: true },
  prop_a3env_tomb_east_alt: { src: "assets/sprites_src/gameplay_art/world/props/a3env_tomb_east_alt.png", raw: true },
  prop_a3env_tomb_south_alt: { src: "assets/sprites_src/gameplay_art/world/props/a3env_tomb_south_alt.png", raw: true },
  prop_a3env_tomb_east_1: { src: "assets/sprites_src/gameplay_art/world/props/a3env_tomb_east_1.png", raw: true },
  prop_a3env_tomb_south_1: { src: "assets/sprites_src/gameplay_art/world/props/a3env_tomb_south_1.png", raw: true },
  prop_a3env_tomb_east_2: { src: "assets/sprites_src/gameplay_art/world/props/a3env_tomb_east_2.png", raw: true },
  prop_a3env_tomb_south_2: { src: "assets/sprites_src/gameplay_art/world/props/a3env_tomb_south_2.png", raw: true },
  prop_a3env_tomb_outer: { src: "assets/sprites_src/gameplay_art/world/props/a3env_tomb_outer.png", raw: true },
  prop_a3env_tomb_inner: { src: "assets/sprites_src/gameplay_art/world/props/a3env_tomb_inner.png", raw: true },
  prop_a3env_tomb_end_east: { src: "assets/sprites_src/gameplay_art/world/props/a3env_tomb_end_east.png", raw: true },
  prop_a3env_tomb_end_south: { src: "assets/sprites_src/gameplay_art/world/props/a3env_tomb_end_south.png", raw: true },
  prop_a3env_tomb_broken_east: { src: "assets/sprites_src/gameplay_art/world/props/a3env_tomb_broken_east.png", raw: true },
  prop_a3env_tomb_broken_south: { src: "assets/sprites_src/gameplay_art/world/props/a3env_tomb_broken_south.png", raw: true },
  prop_a3env_tomb_foundation: { src: "assets/sprites_src/gameplay_art/world/props/a3env_tomb_foundation.png", raw: true },
  prop_a3env_tomb_paving: { src: "assets/sprites_src/gameplay_art/world/props/a3env_tomb_paving.png", raw: true },
  prop_a3env_sovereign_east: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sovereign_east.png", raw: true },
  prop_a3env_sovereign_south: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sovereign_south.png", raw: true },
  prop_a3env_sovereign_east_alt: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sovereign_east_alt.png", raw: true },
  prop_a3env_sovereign_south_alt: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sovereign_south_alt.png", raw: true },
  prop_a3env_sovereign_east_1: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sovereign_east_1.png", raw: true },
  prop_a3env_sovereign_south_1: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sovereign_south_1.png", raw: true },
  prop_a3env_sovereign_east_2: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sovereign_east_2.png", raw: true },
  prop_a3env_sovereign_south_2: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sovereign_south_2.png", raw: true },
  prop_a3env_sovereign_outer: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sovereign_outer.png", raw: true },
  prop_a3env_sovereign_inner: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sovereign_inner.png", raw: true },
  prop_a3env_sovereign_end_east: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sovereign_end_east.png", raw: true },
  prop_a3env_sovereign_end_south: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sovereign_end_south.png", raw: true },
  prop_a3env_sovereign_broken_east: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sovereign_broken_east.png", raw: true },
  prop_a3env_sovereign_broken_south: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sovereign_broken_south.png", raw: true },
  prop_a3env_sovereign_foundation: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sovereign_foundation.png", raw: true },
  prop_a3env_sovereign_paving: { src: "assets/sprites_src/gameplay_art/world/props/a3env_sovereign_paving.png", raw: true },
  prop_a3env_dune_east: { src: "assets/sprites_src/gameplay_art/world/props/a3env_dune_east.png", raw: true },
  prop_a3env_dune_south: { src: "assets/sprites_src/gameplay_art/world/props/a3env_dune_south.png", raw: true },
  prop_a3env_dune_east_alt: { src: "assets/sprites_src/gameplay_art/world/props/a3env_dune_east_alt.png", raw: true },
  prop_a3env_dune_south_alt: { src: "assets/sprites_src/gameplay_art/world/props/a3env_dune_south_alt.png", raw: true },
  prop_a3env_rock_east: { src: "assets/sprites_src/gameplay_art/world/props/a3env_rock_east.png", raw: true },
  prop_a3env_rock_south: { src: "assets/sprites_src/gameplay_art/world/props/a3env_rock_south.png", raw: true },
  prop_a3env_rock_east_alt: { src: "assets/sprites_src/gameplay_art/world/props/a3env_rock_east_alt.png", raw: true },
  prop_a3env_rock_south_alt: { src: "assets/sprites_src/gameplay_art/world/props/a3env_rock_south_alt.png", raw: true },
  prop_a3env_shard_east: { src: "assets/sprites_src/gameplay_art/world/props/a3env_shard_east.png", raw: true },
  prop_a3env_shard_south: { src: "assets/sprites_src/gameplay_art/world/props/a3env_shard_south.png", raw: true },
  prop_a3env_shard_east_alt: { src: "assets/sprites_src/gameplay_art/world/props/a3env_shard_east_alt.png", raw: true },
  prop_a3env_shard_south_alt: { src: "assets/sprites_src/gameplay_art/world/props/a3env_shard_south_alt.png", raw: true },
  prop_a3passage_market_out_east: { src: "assets/sprites_src/gameplay_art/world/props/a3passage_market_out_east.png", raw: true },
  prop_a3passage_market_out_south: { src: "assets/sprites_src/gameplay_art/world/props/a3passage_market_out_south.png", raw: true },
  prop_a3passage_tomb_out_east: { src: "assets/sprites_src/gameplay_art/world/props/a3passage_tomb_out_east.png", raw: true },
  prop_a3passage_tomb_out_south: { src: "assets/sprites_src/gameplay_art/world/props/a3passage_tomb_out_south.png", raw: true },
  prop_a3passage_palace_out_east: { src: "assets/sprites_src/gameplay_art/world/props/a3passage_palace_out_east.png", raw: true },
  prop_a3passage_palace_out_south: { src: "assets/sprites_src/gameplay_art/world/props/a3passage_palace_out_south.png", raw: true },
  prop_a3passage_sovereign_out_east: { src: "assets/sprites_src/gameplay_art/world/props/a3passage_sovereign_out_east.png", raw: true },
  prop_a3passage_sovereign_out_south: { src: "assets/sprites_src/gameplay_art/world/props/a3passage_sovereign_out_south.png", raw: true },
  prop_a3passage_aqueduct_out_east: { src: "assets/sprites_src/gameplay_art/world/props/a3passage_aqueduct_out_east.png", raw: true },
  prop_a3passage_aqueduct_out_south: { src: "assets/sprites_src/gameplay_art/world/props/a3passage_aqueduct_out_south.png", raw: true },
  prop_a3passage_road_out_east: { src: "assets/sprites_src/gameplay_art/world/props/a3passage_road_out_east.png", raw: true },
  prop_a3passage_road_out_south: { src: "assets/sprites_src/gameplay_art/world/props/a3passage_road_out_south.png", raw: true },
  prop_a3passage_market_in_east: { src: "assets/sprites_src/gameplay_art/world/props/a3passage_market_in_east.png", raw: true },
  prop_a3passage_market_in_south: { src: "assets/sprites_src/gameplay_art/world/props/a3passage_market_in_south.png", raw: true },
  prop_a3passage_tomb_in_east: { src: "assets/sprites_src/gameplay_art/world/props/a3passage_tomb_in_east.png", raw: true },
  prop_a3passage_tomb_in_south: { src: "assets/sprites_src/gameplay_art/world/props/a3passage_tomb_in_south.png", raw: true },
  prop_a3passage_palace_in_east: { src: "assets/sprites_src/gameplay_art/world/props/a3passage_palace_in_east.png", raw: true },
  prop_a3passage_palace_in_south: { src: "assets/sprites_src/gameplay_art/world/props/a3passage_palace_in_south.png", raw: true },
  prop_a3passage_sovereign_in_east: { src: "assets/sprites_src/gameplay_art/world/props/a3passage_sovereign_in_east.png", raw: true },
  prop_a3passage_sovereign_in_south: { src: "assets/sprites_src/gameplay_art/world/props/a3passage_sovereign_in_south.png", raw: true },
  prop_a3passage_aqueduct_in_east: { src: "assets/sprites_src/gameplay_art/world/props/a3passage_aqueduct_in_east.png", raw: true },
  prop_a3passage_aqueduct_in_south: { src: "assets/sprites_src/gameplay_art/world/props/a3passage_aqueduct_in_south.png", raw: true },
  prop_a3passage_road_in_east: { src: "assets/sprites_src/gameplay_art/world/props/a3passage_road_in_east.png", raw: true },
  prop_a3passage_road_in_south: { src: "assets/sprites_src/gameplay_art/world/props/a3passage_road_in_south.png", raw: true },
  /* End Act III connected environment. */
  /* Town architecture library v2. */
  prop_frosthaven_dwelling: { src: "assets/sprites_src/gameplay_art/world/props/frosthaven_dwelling.png", raw: true },
  prop_frosthaven_firebowl: { src: "assets/sprites_src/gameplay_art/world/props/frosthaven_firebowl.png", raw: true },
  prop_frosthaven_hall: { src: "assets/sprites_src/gameplay_art/world/props/frosthaven_hall.png", raw: true },
  prop_frosthaven_market: { src: "assets/sprites_src/gameplay_art/world/props/frosthaven_market.png", raw: true },
  prop_frosthaven_paving: { src: "assets/sprites_src/gameplay_art/world/props/frosthaven_paving.png", raw: true },
  prop_frosthaven_shrine: { src: "assets/sprites_src/gameplay_art/world/props/frosthaven_shrine.png", raw: true },
  prop_frosthaven_soil: { src: "assets/sprites_src/gameplay_art/world/props/frosthaven_soil.png", raw: true },
  prop_frosthaven_street: { src: "assets/sprites_src/gameplay_art/world/props/frosthaven_street.png", raw: true },
  prop_frosthaven_tower: { src: "assets/sprites_src/gameplay_art/world/props/frosthaven_tower.png", raw: true },
  prop_frosthaven_verge: { src: "assets/sprites_src/gameplay_art/world/props/frosthaven_verge.png", raw: true },
  prop_frosthaven_workshop: { src: "assets/sprites_src/gameplay_art/world/props/frosthaven_workshop.png", raw: true },
  prop_hellgate_dwelling: { src: "assets/sprites_src/gameplay_art/world/props/hellgate_dwelling.png", raw: true },
  prop_hellgate_firebowl: { src: "assets/sprites_src/gameplay_art/world/props/hellgate_firebowl.png", raw: true },
  prop_hellgate_hall: { src: "assets/sprites_src/gameplay_art/world/props/hellgate_hall.png", raw: true },
  prop_hellgate_market: { src: "assets/sprites_src/gameplay_art/world/props/hellgate_market.png", raw: true },
  prop_hellgate_paving: { src: "assets/sprites_src/gameplay_art/world/props/hellgate_paving.png", raw: true },
  prop_hellgate_shrine: { src: "assets/sprites_src/gameplay_art/world/props/hellgate_shrine.png", raw: true },
  prop_hellgate_soil: { src: "assets/sprites_src/gameplay_art/world/props/hellgate_soil.png", raw: true },
  prop_hellgate_street: { src: "assets/sprites_src/gameplay_art/world/props/hellgate_street.png", raw: true },
  prop_hellgate_tower: { src: "assets/sprites_src/gameplay_art/world/props/hellgate_tower.png", raw: true },
  prop_hellgate_verge: { src: "assets/sprites_src/gameplay_art/world/props/hellgate_verge.png", raw: true },
  prop_hellgate_workshop: { src: "assets/sprites_src/gameplay_art/world/props/hellgate_workshop.png", raw: true },
  prop_khalcamp_dwelling: { src: "assets/sprites_src/gameplay_art/world/props/khalcamp_dwelling.png", raw: true },
  prop_khalcamp_firebowl: { src: "assets/sprites_src/gameplay_art/world/props/khalcamp_firebowl.png", raw: true },
  prop_khalcamp_hall: { src: "assets/sprites_src/gameplay_art/world/props/khalcamp_hall.png", raw: true },
  prop_khalcamp_market: { src: "assets/sprites_src/gameplay_art/world/props/khalcamp_market.png", raw: true },
  prop_khalcamp_paving: { src: "assets/sprites_src/gameplay_art/world/props/khalcamp_paving.png", raw: true },
  prop_khalcamp_shrine: { src: "assets/sprites_src/gameplay_art/world/props/khalcamp_shrine.png", raw: true },
  prop_khalcamp_soil: { src: "assets/sprites_src/gameplay_art/world/props/khalcamp_soil.png", raw: true },
  prop_khalcamp_street: { src: "assets/sprites_src/gameplay_art/world/props/khalcamp_street.png", raw: true },
  prop_khalcamp_tower: { src: "assets/sprites_src/gameplay_art/world/props/khalcamp_tower.png", raw: true },
  prop_khalcamp_verge: { src: "assets/sprites_src/gameplay_art/world/props/khalcamp_verge.png", raw: true },
  prop_khalcamp_workshop: { src: "assets/sprites_src/gameplay_art/world/props/khalcamp_workshop.png", raw: true },
  prop_marshcamp_dwelling: { src: "assets/sprites_src/gameplay_art/world/props/marshcamp_dwelling.png", raw: true },
  prop_marshcamp_firebowl: { src: "assets/sprites_src/gameplay_art/world/props/marshcamp_firebowl.png", raw: true },
  prop_marshcamp_hall: { src: "assets/sprites_src/gameplay_art/world/props/marshcamp_hall.png", raw: true },
  prop_marshcamp_market: { src: "assets/sprites_src/gameplay_art/world/props/marshcamp_market.png", raw: true },
  prop_marshcamp_paving: { src: "assets/sprites_src/gameplay_art/world/props/marshcamp_paving.png", raw: true },
  prop_marshcamp_shrine: { src: "assets/sprites_src/gameplay_art/world/props/marshcamp_shrine.png", raw: true },
  prop_marshcamp_soil: { src: "assets/sprites_src/gameplay_art/world/props/marshcamp_soil.png", raw: true },
  prop_marshcamp_street: { src: "assets/sprites_src/gameplay_art/world/props/marshcamp_street.png", raw: true },
  prop_marshcamp_tower: { src: "assets/sprites_src/gameplay_art/world/props/marshcamp_tower.png", raw: true },
  prop_marshcamp_verge: { src: "assets/sprites_src/gameplay_art/world/props/marshcamp_verge.png", raw: true },
  prop_marshcamp_workshop: { src: "assets/sprites_src/gameplay_art/world/props/marshcamp_workshop.png", raw: true },
  prop_town_dwelling: { src: "assets/sprites_src/gameplay_art/world/props/town_dwelling.png", raw: true },
  prop_town_firebowl: { src: "assets/sprites_src/gameplay_art/world/props/town_firebowl.png", raw: true },
  prop_town_hall: { src: "assets/sprites_src/gameplay_art/world/props/town_hall.png", raw: true },
  prop_town_market: { src: "assets/sprites_src/gameplay_art/world/props/town_market.png", raw: true },
  prop_town_marshwater: { src: "assets/sprites_src/gameplay_art/world/props/town_marshwater.png", raw: true },
  prop_town_paving: { src: "assets/sprites_src/gameplay_art/world/props/town_paving.png", raw: true },
  prop_town_shrine: { src: "assets/sprites_src/gameplay_art/world/props/town_shrine.png", raw: true },
  prop_town_soil: { src: "assets/sprites_src/gameplay_art/world/props/town_soil.png", raw: true },
  prop_town_street: { src: "assets/sprites_src/gameplay_art/world/props/town_street.png", raw: true },
  prop_town_tower: { src: "assets/sprites_src/gameplay_art/world/props/town_tower.png", raw: true },
  prop_town_verge: { src: "assets/sprites_src/gameplay_art/world/props/town_verge.png", raw: true },
  prop_town_workshop: { src: "assets/sprites_src/gameplay_art/world/props/town_workshop.png", raw: true },
  /* End town architecture library v2. */
  /* Settlement-specific architecture uses the same painted visual language as
     the Frosthaven longhouse while preserving each hub's local materials. */
  prop_town_cottage:                 { src: "assets/world/settlements/town_cottage.webp", fit: 132 },
  prop_town_watchtower:              { src: "assets/world/settlements/town_watchtower.webp", fit: 92 },
  prop_frosthaven_cottage:           { src: "assets/world/settlements/frosthaven_cottage.webp", fit: 132 },
  prop_frosthaven_watchtower:        { src: "assets/world/settlements/frosthaven_watchtower.webp", fit: 92 },
  prop_marshcamp_cottage:             { src: "assets/world/props/marshcamp_cottage.webp", fit: 132 },
  prop_marshcamp_stilthut:           { src: "assets/world/settlements/marshcamp_stilthut.webp", fit: 132 },
  prop_khalcamp_adobehouse:          { src: "assets/world/settlements/khalcamp_adobehouse.webp", fit: 132 },
  prop_khalcamp_roundhut:            { src: "assets/world/settlements/khalcamp_roundhut.webp", fit: 110 },
  prop_hellgate_wartent:             { src: "assets/world/settlements/hellgate_wartent.webp", fit: 136 },
};

/* Painted monster silhouettes. Each entry names the transparent source, its
   on-screen base height, and the palette field used for roster colour variants.
   Aliases deliberately share a silhouette while keeping their own palette. */
DATA.MONSTER_SPRITE_SOURCES = {
  /* Enemy identity artwork v1. */
  identity_wasp: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_wasp.png", raw: true, height: 43 },
  identity_larva: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_larva.png", raw: true, height: 43 },
  identity_bone_archer: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_bone_archer.png", raw: true, height: 66 },
  identity_frost_archer: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_frost_archer.png", raw: true, height: 66 },
  identity_barbarian_axe: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_barbarian_axe.png", raw: true, height: 72 },
  identity_barbarian_spear: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_barbarian_spear.png", raw: true, height: 72 },
  identity_barbarian_sword: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_barbarian_sword.png", raw: true, height: 72 },
  identity_crystal_golem: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_crystal_golem.png", raw: true, height: 73 },
  identity_gilded_construct: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_gilded_construct.png", raw: true, height: 72 },
  identity_glacial_crawler: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_glacial_crawler.png", raw: true, height: 72 },
  identity_marauder_mace: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_marauder_mace.png", raw: true, height: 66 },
  identity_warlord_axe: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_warlord_axe.png", raw: true, height: 76 },
  identity_shatter_wasp: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_shatter_wasp.png", raw: true, height: 43 },
  identity_shard_thrall: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_shard_thrall.png", raw: true, height: 70 },
  identity_drowned: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_drowned.png", raw: true, height: 66 },
  identity_hollow_child: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_hollow_child.png", raw: true, height: 55 },
  identity_chained_soul: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_chained_soul.png", raw: true, height: 72 },
  identity_frost_soldier: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_frost_soldier.png", raw: true, height: 66 },
  identity_bone_dragon: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_bone_dragon.png", raw: true, height: 74 },
  identity_frost_wyrm: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_frost_wyrm.png", raw: true, height: 74 },
  identity_ash_drake: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_ash_drake.png", raw: true, height: 74 },
  identity_ice_hound: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_ice_hound.png", raw: true, height: 52 },
  identity_cinder_hound: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_cinder_hound.png", raw: true, height: 52 },
  identity_gilded_guard: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_gilded_guard.png", raw: true, height: 69 },
  identity_frost_ooze: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_frost_ooze.png", raw: true, height: 47 },
  identity_storm_skeleton: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_storm_skeleton.png", raw: true, height: 66 },
  identity_ember_skeleton: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_ember_skeleton.png", raw: true, height: 66 },
  identity_ember_treant: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_ember_treant.png", raw: true, height: 78 },
  identity_ember_knight: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_ember_knight.png", raw: true, height: 69 },
  identity_storm_knight: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_storm_knight.png", raw: true, height: 69 },
  identity_frost_brute: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_frost_brute.png", raw: true, height: 72 },
  identity_ember_brute: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_ember_brute.png", raw: true, height: 72 },
  identity_storm_brute: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_storm_brute.png", raw: true, height: 72 },
  identity_frost_imp: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_frost_imp.png", raw: true, height: 52 },
  identity_storm_imp: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_storm_imp.png", raw: true, height: 52 },
  identity_radiant_robed: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_radiant_robed.png", raw: true, height: 70 },
  identity_ember_robed: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_ember_robed.png", raw: true, height: 70 },
  identity_frost_robed: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_frost_robed.png", raw: true, height: 70 },
  identity_frost_wraith: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_frost_wraith.png", raw: true, height: 72 },
  identity_gilded_wraith: { src: "assets/sprites_src/gameplay_art/actors/monsters/identity_gilded_wraith.png", raw: true, height: 72 },
  /* End enemy identity artwork v1. */
  human:       { src: "assets/monsters/marauder.webp",    height: 66, tintKey: "armor" },
  skeleton:    { src: "assets/monsters/skeleton.webp",    height: 66, tintKey: "bone" },
  robed:       { src: "assets/monsters/occultist.webp",   height: 70, tintKey: "robe" },
  hound:       { src: "assets/monsters/hound.webp",       height: 52, tintKey: "fur" },
  wolf:        { alias: "hound" },
  spider:      { src: "assets/monsters/spider.webp",      height: 43, tintKey: "fur" },
  brute:       { src: "assets/monsters/brute.webp",       height: 72, tintKey: "skin" },
  knight:      { src: "assets/monsters/knight.webp",      height: 69, tintKey: "armor" },
  boss:        { src: "assets/monsters/undead_lord.webp", height: 76, tintKey: "armor" },
  warlord:     { alias: "boss" },
  ironlord:    { alias: "boss" },
  dragon:      { src: "assets/monsters/dragon.webp",      height: 74, tintKey: "body" },
  serpent:     { src: "assets/monsters/serpent.webp",     height: 72, tintKey: "body" },
  gargoyle:    { src: "assets/monsters/gargoyle.webp",    height: 65, tintKey: "stone" },
  demon:       { src: "assets/monsters/demon.webp",       height: 73, tintKey: "skin" },
  golem:       { src: "assets/monsters/golem.webp",       height: 73, tintKey: "bone" },
  abom:        { src: "assets/monsters/abom.webp",        height: 74, tintKey: "flesh" },
  wraith:      { src: "assets/monsters/wraith.webp",      height: 72, tintKey: "cloak", float: true },
  ooze:        { src: "assets/monsters/ooze.webp",        height: 47, tintKey: "goo", squash: true },
  imp:         { src: "assets/monsters/imp.webp",         height: 52, tintKey: "skin" },
  treant:      { src: "assets/monsters/treant.webp",      height: 78, tintKey: "bark" },
  grizzly:     { src: "assets/monsters/grizzly.webp",     height: 54, tintKey: "fur" },
};

/* Unique town residents. */
DATA.TOWN_RESIDENTS = {
  "town": [
    {
      "id": "vessa",
      "art": "resident_town_0",
      "name": "Captain Vessa Marn"
    },
    {
      "id": "korrin",
      "art": "resident_town_1",
      "name": "Korrin the Smith"
    },
    {
      "id": "maesa",
      "art": "resident_town_2",
      "name": "Old Maesa"
    },
    {
      "id": "brom",
      "art": "resident_town_3",
      "name": "Guardsman Brom"
    },
    {
      "id": "lysa",
      "art": "resident_town_4",
      "name": "Widow Lysa"
    },
    {
      "id": "pip",
      "art": "resident_town_5",
      "name": "Pip"
    },
    {
      "id": "hask",
      "art": "resident_town_6",
      "name": "Drover Hask"
    },
    {
      "id": "villager_refugee",
      "art": "resident_town_7",
      "name": "Iona"
    },
    {
      "id": "villager_child",
      "art": "resident_town_8",
      "name": "Tamsin"
    },
    {
      "id": "villager_smith",
      "art": "resident_town_9",
      "name": "Jory"
    },
    {
      "id": "villager_soldier",
      "art": "resident_town_10",
      "name": "Rafe"
    },
    {
      "id": "villager_fisher",
      "art": "resident_town_11",
      "name": "Merrit"
    }
  ],
  "frosthaven": [
    {
      "id": "sera",
      "art": "resident_frosthaven_0",
      "name": "Warden-Aspect Seraneth"
    },
    {
      "id": "bryn",
      "art": "resident_frosthaven_1",
      "name": "Bryn the Survivor"
    },
    {
      "id": "hewn",
      "art": "resident_frosthaven_2",
      "name": "Hewn the Frostsmith"
    },
    {
      "id": "wenna",
      "art": "resident_frosthaven_3",
      "name": "Wenna"
    },
    {
      "id": "villager_refugee",
      "art": "resident_frosthaven_4",
      "name": "Elin"
    },
    {
      "id": "villager_refugee",
      "art": "resident_frosthaven_5",
      "name": "Nils"
    },
    {
      "id": "villager_child",
      "art": "resident_frosthaven_6",
      "name": "Mira"
    },
    {
      "id": "villager_soldier",
      "art": "resident_frosthaven_7",
      "name": "Torvald"
    },
    {
      "id": "villager_smith",
      "art": "resident_frosthaven_8",
      "name": "Asta"
    },
    {
      "id": "freed",
      "art": "resident_frosthaven_9",
      "name": "Halvar"
    }
  ],
  "marshcamp": [
    {
      "id": "oris",
      "art": "resident_marshcamp_0",
      "name": "Oris"
    },
    {
      "id": "sutler_smith",
      "art": "resident_marshcamp_1",
      "name": "Greywater Smith"
    },
    {
      "id": "sutler_quarter",
      "art": "resident_marshcamp_2",
      "name": "Greywater Quartermaster"
    },
    {
      "id": "villager_fisher",
      "art": "resident_marshcamp_3",
      "name": "Sella"
    },
    {
      "id": "villager_fisher",
      "art": "resident_marshcamp_4",
      "name": "Brann"
    },
    {
      "id": "villager_child",
      "art": "resident_marshcamp_5",
      "name": "Olli"
    },
    {
      "id": "villager_refugee",
      "art": "resident_marshcamp_6",
      "name": "Ysra"
    },
    {
      "id": "villager_refugee",
      "art": "resident_marshcamp_7",
      "name": "Tovan"
    }
  ],
  "khalcamp": [
    {
      "id": "edran",
      "art": "resident_khalcamp_0",
      "name": "Archivist Edran Vael"
    },
    {
      "id": "sutler_smith",
      "art": "resident_khalcamp_1",
      "name": "Expedition Smith"
    },
    {
      "id": "sutler_quarter",
      "art": "resident_khalcamp_2",
      "name": "Expedition Quartermaster"
    },
    {
      "id": "villager_digger",
      "art": "resident_khalcamp_3",
      "name": "Hadi"
    },
    {
      "id": "villager_digger",
      "art": "resident_khalcamp_4",
      "name": "Zara"
    },
    {
      "id": "villager_smith",
      "art": "resident_khalcamp_5",
      "name": "Imren"
    },
    {
      "id": "villager_soldier",
      "art": "resident_khalcamp_6",
      "name": "Samir"
    },
    {
      "id": "villager_child",
      "art": "resident_khalcamp_7",
      "name": "Laleh"
    }
  ],
  "hellgate": [
    {
      "id": "vael",
      "art": "resident_hellgate_0",
      "name": "Marshal Vael"
    },
    {
      "id": "sutler_smith",
      "art": "resident_hellgate_1",
      "name": "Breach Smith"
    },
    {
      "id": "sutler_quarter",
      "art": "resident_hellgate_2",
      "name": "Breach Quartermaster"
    },
    {
      "id": "villager_soldier",
      "art": "resident_hellgate_3",
      "name": "Garran"
    },
    {
      "id": "villager_soldier",
      "art": "resident_hellgate_4",
      "name": "Siv"
    },
    {
      "id": "villager_refugee",
      "art": "resident_hellgate_5",
      "name": "Mara"
    },
    {
      "id": "villager_smith",
      "art": "resident_hellgate_6",
      "name": "Dain"
    },
    {
      "id": "villager_refugee",
      "art": "resident_hellgate_7",
      "name": "Oren"
    }
  ]
};
/* End unique town residents. */
/* Unique settlement portraits plus occupation defaults for world encounters. */
DATA.NPC_SPRITE_SOURCES = {
  /* Resident portraits. */
  resident_town_0: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_town_0.png", height: 68 },
  resident_town_1: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_town_1.png", height: 68 },
  resident_town_2: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_town_2.png", height: 68 },
  resident_town_3: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_town_3.png", height: 68 },
  resident_town_4: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_town_4.png", height: 68 },
  resident_town_5: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_town_5.png", height: 47 },
  resident_town_6: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_town_6.png", height: 68 },
  resident_town_7: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_town_7.png", height: 68 },
  resident_town_8: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_town_8.png", height: 47 },
  resident_town_9: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_town_9.png", height: 68 },
  resident_town_10: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_town_10.png", height: 68 },
  resident_town_11: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_town_11.png", height: 68 },
  resident_frosthaven_0: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_frosthaven_0.png", height: 68 },
  resident_frosthaven_1: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_frosthaven_1.png", height: 68 },
  resident_frosthaven_2: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_frosthaven_2.png", height: 68 },
  resident_frosthaven_3: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_frosthaven_3.png", height: 68 },
  resident_frosthaven_4: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_frosthaven_4.png", height: 68 },
  resident_frosthaven_5: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_frosthaven_5.png", height: 68 },
  resident_frosthaven_6: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_frosthaven_6.png", height: 47 },
  resident_frosthaven_7: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_frosthaven_7.png", height: 68 },
  resident_frosthaven_8: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_frosthaven_8.png", height: 68 },
  resident_frosthaven_9: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_frosthaven_9.png", height: 68 },
  resident_marshcamp_0: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_marshcamp_0.png", height: 68 },
  resident_marshcamp_1: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_marshcamp_1.png", height: 68 },
  resident_marshcamp_2: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_marshcamp_2.png", height: 68 },
  resident_marshcamp_3: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_marshcamp_3.png", height: 68 },
  resident_marshcamp_4: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_marshcamp_4.png", height: 68 },
  resident_marshcamp_5: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_marshcamp_5.png", height: 47 },
  resident_marshcamp_6: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_marshcamp_6.png", height: 68 },
  resident_marshcamp_7: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_marshcamp_7.png", height: 68 },
  resident_khalcamp_0: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_khalcamp_0.png", height: 68 },
  resident_khalcamp_1: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_khalcamp_1.png", height: 68 },
  resident_khalcamp_2: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_khalcamp_2.png", height: 68 },
  resident_khalcamp_3: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_khalcamp_3.png", height: 68 },
  resident_khalcamp_4: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_khalcamp_4.png", height: 68 },
  resident_khalcamp_5: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_khalcamp_5.png", height: 68 },
  resident_khalcamp_6: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_khalcamp_6.png", height: 68 },
  resident_khalcamp_7: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_khalcamp_7.png", height: 47 },
  resident_hellgate_0: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_hellgate_0.png", height: 68 },
  resident_hellgate_1: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_hellgate_1.png", height: 68 },
  resident_hellgate_2: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_hellgate_2.png", height: 68 },
  resident_hellgate_3: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_hellgate_3.png", height: 68 },
  resident_hellgate_4: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_hellgate_4.png", height: 68 },
  resident_hellgate_5: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_hellgate_5.png", height: 68 },
  resident_hellgate_6: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_hellgate_6.png", height: 68 },
  resident_hellgate_7: { src: "assets/sprites_src/gameplay_art/actors/npcs/resident_hellgate_7.png", height: 68 },
  /* End resident portraits. */
  captain:  { src: "assets/world/npcs/captain.webp",  height: 70, tintKey: "armor" },
  smith:    { src: "assets/world/npcs/smith.webp",    height: 67, tintKey: "armor" },
  healer:   { src: "assets/world/npcs/healer.webp",   height: 68, tintKey: "cloth" },
  guard:    { src: "assets/world/npcs/guard.webp",    height: 68, tintKey: "armor" },
  commoner: { src: "assets/world/npcs/commoner.webp", height: 65, tintKey: "cloth" },
  child:    { src: "assets/world/npcs/child.webp",    height: 52, tintKey: "cloth" },
  fisher:   { src: "assets/world/npcs/fisher.webp",   height: 66, tintKey: "cloth" },
  scholar:  { src: "assets/world/npcs/scholar.webp",  height: 69, tintKey: "cloth" },
  survivor: { src: "assets/world/npcs/survivor.webp", height: 66, tintKey: "armor" },

  vessa:              { alias: "captain" },
  korrin:             { alias: "smith" },
  maesa:              { alias: "healer" },
  brom:               { alias: "guard" },
  lysa:               { alias: "commoner" },
  pip:                { alias: "child" },
  hask:               { alias: "commoner" },
  villager_fisher:    { alias: "fisher" },
  villager_smith:     { alias: "smith" },
  villager_refugee:   { alias: "commoner" },
  villager_digger:    { alias: "survivor" },
  villager_soldier:   { alias: "guard" },
  villager_child:     { alias: "child" },
  sera:               { alias: "scholar" },
  bryn:               { alias: "survivor" },
  hewn:               { alias: "smith" },
  wenna:              { alias: "healer" },
  oris:               { alias: "fisher" },
  edran:              { alias: "scholar" },
  vael:               { alias: "captain" },
  sutler_smith:       { alias: "smith" },
  sutler_quarter:     { alias: "healer" },
  surv_miner:         { alias: "survivor" },
  surv_woman:         { alias: "commoner" },
  surv_watch:         { alias: "guard" },
  surv_elder:         { alias: "survivor" },
  freed:              { alias: "survivor" },
};

/* =====================  RANDOM WORLD EVENTS  =====================
   Rolled into wilderness & dungeon zones on entry. Most are interactable shrines/
   caches/altars; some are ambushes or fleeing treasure-beasts. Each has a kind the
   event handler in game.js knows how to resolve. visual = prop sprite to show. */
DATA.EVENTS = (function () {
  const E = [];
  // Broad blessings serve every class. Travel stones and quest altars
  // are separate, permanent landmarks.
  const BLESS = [
    ["Shrine of Fury", "⚔", { dmgPct:35, spellPct:35 }, "#ff8560"],
    ["Shrine of Haste", "💨", { ias:25, fcr:25, frw:20 }, "#cfe0ff"],
    ["Shrine of Refuge", "🛡", { armorPct:60, resAll:20 }, "#9dd0ed"],
    ["Shrine of Fortune", "🍀", { mf:60, goldFind:80 }, "#7fd8c0"],
  ];
  BLESS.forEach((b, i) => E.push({ id: "ev_bless" + i, name: b[0], kind: "buff", visual: "shrine", color: b[3], minLvl: 1, weight: 3,
    buff: { id: "ev_bless" + i, label: b[0].replace("Shrine of ", ""), emoji: b[1], stats: b[2], dur: 90 } }));
  /* ---- caches (rich loot) ---- */
  E.push({ id: "ev_cache1", name: "Forgotten Cache", kind: "cache", visual: "chest", color: "#d8b860", minLvl: 1, weight: 4, drops: 2, mf: 30 });
  E.push({ id: "ev_cache2", name: "Buried Hoard", kind: "cache", visual: "chest", color: "#d8b860", minLvl: 8, weight: 3, drops: 3, mf: 60 });
  E.push({ id: "ev_cache3", name: "Warlord's Stash", kind: "cache", visual: "strongbox", color: "#ffd070", minLvl: 18, weight: 2, drops: 4, mf: 100 });
  E.push({ id: "ev_cache4", name: "Glittering Pile", kind: "gold", visual: "chest", color: "#ffe070", minLvl: 1, weight: 3, gold: 1 });
  E.push({ id: "ev_cache5", name: "Dragon's Tithe", kind: "gold", visual: "strongbox", color: "#ffe070", minLvl: 20, weight: 2, gold: 3 });
  /* ---- fountains (restore) ---- */
  E.push({ id: "ev_well1", name: "Clearwater Spring", kind: "heal", visual: "well", color: "#80d0ff", minLvl: 1, weight: 3, frac: 0.6 });
  E.push({ id: "ev_well2", name: "Aetheric Pool", kind: "heal", visual: "well", color: "#80a0ff", minLvl: 1, weight: 3, frac: 1.0, mana: true });
  /* ---- obelisks (instant xp) ---- */
  E.push({ id: "ev_obel1", name: "Stone of Memory", kind: "xp", visual: "shrine", color: "#c0a0ff", minLvl: 1, weight: 2, xpFrac: 0.25 });
  E.push({ id: "ev_obel2", name: "Pillar of Ages", kind: "xp", visual: "pillar", color: "#c0a0ff", minLvl: 10, weight: 2, xpFrac: 0.4 });
  /* ---- ambush altars: free a foe-pack, gain a guaranteed cache on clearing ---- */
  const AMB = [
    ["Disturbed Barrow", "undead", "#a6e6c4"], ["Wolf Den", "beast", "#e6b482"],
    ["Cultist Circle", "cultist", "#d8c8a0"], ["Demon Sigil", "demon", "#d894e4"],
    ["Spider Nest", "insect", "#c0ff60"], ["War Camp", "barbarian", "#9fe0ff"],
  ];
  AMB.forEach((a, i) => E.push({ id: "ev_amb" + i, name: a[0], kind: "ambush", visual: "grave", color: a[2], minLvl: 2, weight: 3, fam: a[1], count: 5, cache: true }));
  /* ---- cursed altars: risk/reward — spawns an elite pack, but guarantees a rare+ ---- */
  E.push({ id: "ev_curse1", name: "Bloodstained Altar", kind: "curse", visual: "shrine", color: "#ff4040", minLvl: 3, weight: 2, count: 4 });
  E.push({ id: "ev_curse2", name: "Hollow Reliquary", kind: "curse", visual: "embershard", color: "#ff5040", minLvl: 14, weight: 2, count: 5, rarity: "rare" });
  /* ---- fleeing treasure-beasts: catch & kill for a cache ---- */
  E.push({ id: "ev_gob1", name: "Gilded Scuttler", kind: "goblin", mon: "spider", color: "#ffd070", minLvl: 1, weight: 2, drops: 4 });
  E.push({ id: "ev_gob2", name: "Hoarder Fiend", kind: "goblin", mon: "brute", color: "#ffd070", minLvl: 12, weight: 2, drops: 5 });
  /* ---- glyph cache + crafting boons ---- */
  E.push({ id: "ev_glyph", name: "Runed Stone", kind: "glyph", visual: "pillar", color: "#7fd8c0", minLvl: 4, weight: 2, count: 2 });
  return E;
})();

/* XP curve */
DATA.xpForLevel = lvl => Math.floor(80 * Math.pow(lvl, 1.62));
DATA.MAX_LEVEL = 100;

/* build the 100-enemy roster now that ENEMIES and ZONES both exist */
DATA.ACT3_ROSTERS = {
  desert_wastes:['sand_raider','tomb_guard','dune_shade','soul_chained','dune_serpent','stone_gargoyle'],
  underground_market:['sand_raider','soul_chained','gilt_construct'],
  sand_tombs:['tomb_guard','soul_chained','gilt_construct','prisoned_shade','stone_gargoyle'],
  khal_palace:['tomb_guard','gilded_thrall','gilt_construct','soul_chained','dune_shade'],
  shard_flats:['sand_raider','dune_shade','gilt_construct','shard_construct','crystal_marauder','dune_serpent'],
  tomb_sanctum:['tomb_guard','soul_chained','gilt_construct','gilded_thrall','prisoned_shade'],
};
for (const [id,pool] of Object.entries(DATA.ACT3_ROSTERS)) DATA.ZONES[id].spawns=pool.slice();
DATA._buildRoster();

/* Act 2 pools are authored after the level-based expansion. Event spawns read
   the same pools; shared enemy definitions and other acts remain unchanged. */
DATA.ACT2_COMBAT = {
  revision:1,
  pools:{
    weeping_marsh:{drowned_dead:30,marsh_wretch:20,silent_cultist:20,bog_bloat:15,marsh_serpent:10,gnarl_treant:5},
    drowned_crypt:{drowned_dead:35,silent_cultist:25,stone_gargoyle:15,bog_bloat:10,lure_child:10,song_thrall:5},
    hollow_reeds:{song_thrall:30,marsh_wretch:20,drowned_dead:20,marsh_serpent:15,gnarl_treant:10,lure_child:5},
    spawn_pools:{marsh_larvae:35,marsh_wretch:20,bog_bloat:15,sludge_horror:15,silent_cultist:10,marsh_serpent:5},
    ritual_site:{silent_cultist:30,song_thrall:20,drowned_dead:20,blight_treant:15,bog_bloat:10,lure_child:5}
  },
  /* Calibrated against tests/fixtures/act2_enemies_before.zip. */
  balance:{
    weeping_marsh:{"hp":2.45377,"damage":2.31309,"xp":1.68762},
    drowned_crypt:{"hp":2.86816,"damage":2.41614,"xp":1.79052},
    hollow_reeds:{"hp":2.70799,"damage":1.62383,"xp":1.73455},
    spawn_pools:{"hp":2.93121,"damage":1.8378,"xp":1.82705},
    ritual_site:{"hp":2.46316,"damage":2.8055,"xp":1.64853},
  },
  specialists:['gnarl_treant','blight_treant','stone_gargoyle','lure_child'],
  role(id){return this.specialists.includes(id)?'specialist':DATA.ENEMIES[id].projectile?'ranged':'melee';},
  quotas(zone,count){
    const rows=Object.entries(this.pools[zone]).map(([id,weight],order)=>({id,order,exact:count*weight/100,count:Math.floor(count*weight/100)}));
    let left=count-rows.reduce((n,r)=>n+r.count,0);
    for(const row of [...rows].sort((a,b)=>(b.exact-b.count)-(a.exact-a.count)||a.order-b.order)){if(left--<=0)break;row.count++;}
    return rows;
  }
};
for(const [zone,pool] of Object.entries(DATA.ACT2_COMBAT.pools))DATA.ZONES[zone].spawns=Object.keys(pool);

/* Shared Act 5 roles are applied after procedural roster construction, before
   artwork and editor overrides. Null removes an incompatible generated skill. */
DATA.ACT5_COMBAT_PROFILES = {
  ash_fiend:{role:'melee'},
  cinder_hound:{role:'skirmisher',meleeElem:'fire'},
  impaler:{role:'caster'},
  pit_brute:{role:'heavy'},
  r41_brute:{role:'heavy'},
  r44_imp:{role:'caster'},
  r46_brute:{role:'heavy',meleeElem:'light',range:1.5,projectile:null,keepDist:null,slam:{cd:7,radius:2.8,mult:1.4,elem:'light'}},
  r47_skeleton:{role:'melee'},
  r48_robed:{role:'caster',range:9,keepDist:6,atkRate:.7,projectile:{kind:'soulbolt',speed:9,elem:'shadow'}},
  r49_imp:{role:'skirmisher'},
  r50_knight:{role:'melee',meleeElem:'fire',range:1.5,projectile:null,keepDist:null},
  r51_wraith:{role:'spectral'},
  r52_brute:{role:'heavy',meleeElem:'cold',range:1.5,projectile:null,keepDist:null,slam:{cd:7,radius:2.8,mult:1.4,elem:'cold'}},
  r53_imp:{role:'skirmisher',shield:null,block:null,leap:{cd:6,range:6,radius:1.5,mult:1.7}},
  r54_robed:{role:'caster'},
  r55_knight:{role:'melee',meleeElem:'fire',range:1.5,projectile:null,keepDist:null,volley:null,charge:{cd:6,range:9,speed:10,mult:1.7,elem:'fire'}},
  r56_wraith:{role:'spectral',meleeElem:'shadow',whirl:null,slam:{cd:7,radius:2.8,mult:1.4,elem:'shadow'}},
  r57_brute:{role:'heavy',range:1.5,teleports:null,charge:{cd:6,range:9,speed:10,mult:1.7}},
  r58_imp:{role:'skirmisher'},
  r59_robed:{role:'caster'},
  r60_knight:{role:'melee'},
  r61_wraith:{role:'caster'},
  r62_brute:{role:'heavy',range:1.5,shield:null,block:null,slam:{cd:7,radius:2.8,mult:1.4}},
  r63_imp:{role:'caster'},
  r64_robed:{role:'caster'},
  r65_knight:{role:'melee'},
  r66_wraith:{role:'spectral',meleeElem:'shadow'},
  r67_brute:{role:'heavy'},
  r68_imp:{role:'caster'},
  r69_robed:{role:'caster',range:9,keepDist:6,atkRate:.7,projectile:{kind:'shardbolt',speed:9,elem:'light'}},
  r70_knight:{role:'melee',meleeElem:'cold',range:1.5,projectile:null,keepDist:null},
  r71_wraith:{role:'spectral',meleeElem:'shadow',shield:null,block:null,teleports:{cd:5,minDist:4}},
  r72_brute:{role:'heavy',meleeElem:'light',range:1.5,projectile:null,keepDist:null,slam:{cd:7,radius:2.8,mult:1.4,elem:'light'}},
  r73_imp:{role:'caster'},
  r74_robed:{role:'caster',range:9,keepDist:6,atkRate:.7,projectile:{kind:'soulbolt',speed:9,elem:'shadow'},whirl:null,volley:{cd:6,count:3,spread:.5}},
  r75_wraith:{role:'spectral',meleeElem:'shadow',whirl:null,slam:{cd:7,radius:2.8,mult:1.4,elem:'shadow'}},
  r76_knight:{role:'commander'},
  r77_treant:{role:'caster'},
  r78_brute:{role:'heavy'},
  r79_warlord:{role:'commander',meleeElem:'light',range:1.8,projectile:null,keepDist:null},
  r81_knight:{role:'defender'},
  r82_treant:{role:'heavy',whirl:null,slam:{cd:7,radius:2.8,mult:1.4}},
  r84_warlord:{role:'melee',meleeElem:'fire',range:1.8,projectile:null,keepDist:null,volley:null,whirl:{cd:7,dur:2.2,tick:.3,mult:.7,radius:2.2,elem:'fire'}},
  bone_dragon:{role:'caster',range:9,keepDist:6},
  void_gargoyle:{role:'skirmisher'},
  infernal_warlord:{role:'heavy'},
  flesh_engine:{role:'heavy'},
  void_wraith:{role:'caster'},
  blight_treant:{role:'heavy'},
  wretch_lord:{role:'caller'},
};
for(const [id,profile] of Object.entries(DATA.ACT5_COMBAT_PROFILES)) {
  const def=DATA.ENEMIES[id];
  for(const [key,value] of Object.entries(profile)) {
    if(value===null)delete def[key];else def[key]=JSON.parse(JSON.stringify(value));
  }
  def.warnings={slam:.8,charge:.6,leap:.6,whirl:.6,deathBurst:.6};
}

/* Art identity is independent of the legacy animation kind. These assignments
   change pixels only: statistics, names, weapons, AI and collisions stay intact.
   Elemental variants are authored assets, never per-frame recolors. */
DATA.assignEnemyArt = function (d) {
  const exact = {
    bone_archer:'bone_archer', frost_archer:'frost_archer', blight_wasp:'wasp',
    shatter_wasp:'shatter_wasp', marsh_larvae:'larva', frost_risen:'frost_soldier',
    frost_watch_captain:'frost_soldier', shard_sentinel:'frost_soldier',
    shard_thrall:'shard_thrall', barb_axe:'barbarian_axe', barb_pole:'barbarian_spear',
    barb_sword:'barbarian_sword', drowned_dead:'drowned', lure_child:'hollow_child',
    shard_construct:'crystal_golem', crystal_marauder:'crystal_golem',
    gilt_construct:'gilded_construct', glacial_crawler:'glacial_crawler',
    gilded_thrall:'gilded_guard', soul_chained:'chained_soul', prisoned_shade:'chained_soul',
    chained_sovereign:'chained_soul', ice_lurker:'ice_hound', cinder_hound:'cinder_hound',
    bone_dragon:'bone_dragon', frost_wyrm:'frost_wyrm', ash_drake:'ash_drake',
    barb_guard:'frost_brute', rimebound_guardian:'frost_brute',
  };
  const reuse = {thorn_shambler:'treant',gloom_shade:'wraith',dune_shade:'wraith',
    memory_wraith:'wraith',bog_bloat:'abom',brood_mother:'spider'};
  let art = exact[d.id];
  const element = /frost|rime|frozen|glacial/i.test(d.name)?'cold':
    /galvanic|arcing|storm|radiant|gilded/i.test(d.name)?'light':
    /ember|smouldering|charred|cinder|ashen/i.test(d.name)?'fire':d.elem||d.projectile?.elem||'physical';
  if (!art && d.sprite==='human' && d.weapon==='mace') art='marauder_mace';
  if (!art && d.sprite==='warlord' && d.weapon==='axe') art='warlord_axe';
  const variants = {
    skeleton:{cold:'frost_soldier',fire:'ember_skeleton',light:'storm_skeleton'},
    knight:{cold:'frost_soldier',fire:'ember_knight',light:'storm_knight'},
    brute:{cold:'frost_brute',fire:'ember_brute',light:'storm_brute'},
    robed:{cold:'frost_robed',fire:'ember_robed',light:'radiant_robed'},
    imp:{cold:'frost_imp',light:'storm_imp'},ooze:{cold:'frost_ooze'},treant:{fire:'ember_treant'},wraith:{cold:'frost_wraith',light:'gilded_wraith'},
  };
  if (!art && !reuse[d.id]) art=variants[d.sprite]?.[element];
  d.artId = art ? 'identity_'+art : reuse[d.id] || d.sprite;
  const anatomy = {human:'humanoid',skeleton:'skeletal humanoid',robed:'robed humanoid',
    hound:'canine quadruped',wolf:'canine quadruped',spider:'eight-legged arachnid',
    brute:'hulking humanoid',knight:'armored humanoid',boss:'armored undead lord',
    warlord:'armored undead lord',ironlord:'armored undead lord',dragon:'winged dragon',
    serpent:'serpentine',gargoyle:'winged stone creature',demon:'horned demon',
    golem:'bone construct',abom:'bloated flesh abomination',wraith:'spectral form',
    ooze:'amorphous slime',imp:'small horned demon',treant:'woody root creature',
    grizzly:'bear quadruped',beacon:'ritual structure'};
  const corrected = {wasp:'winged insect',shatter_wasp:'winged crystal insect',larva:'segmented larva',
    crystal_golem:'crystal construct',gilded_construct:'gold metal construct',
    glacial_crawler:'ice-armored crawling quadruped',chained_soul:'chained spectral humanoid',
    hollow_child:'small undead humanoid',drowned:'waterlogged undead humanoid',bone_dragon:'skeletal winged dragon'};
  const visibleWeapons = {bone_archer:'bow',frost_archer:'bow',barbarian_axe:'axe',barbarian_spear:'spear',
    barbarian_sword:'sword',marauder_mace:'mace',warlord_axe:'axe',gilded_guard:'sword and shield',
    frost_soldier:'sword and shield',ember_knight:'sword and shield',storm_knight:'sword and shield',
    ember_skeleton:'sword and shield',storm_skeleton:'sword and shield',radiant_robed:'wand',ember_robed:'wand',frost_robed:'wand',shard_thrall:'wand',
    chained_soul:'none',hollow_child:'none',drowned:'none',frost_wraith:'none',gilded_wraith:'none'};
  d.artReview = {anatomy:d.oathBeacon?'zombie oathguard':corrected[art]||anatomy[reuse[d.id]||d.sprite]||'humanoid',
    weapon:visibleWeapons[art] || (reuse[d.id]?'none':d.weapon || (d.bow?'bow':
      ['skeleton','knight'].includes(d.sprite)?'sword and shield':['boss','demon','ironlord'].includes(d.sprite)?'axe':d.sprite==='robed'?'wand':'none')),
    element, note:art?'Authored anatomy, equipment and material.':reuse[d.id]?'Reassigned to matching existing anatomy.':'Matching existing painted silhouette.'};
  return d;
};
Object.values(DATA.ENEMIES).forEach(DATA.assignEnemyArt);

// Zone profiles do not mutate shared creatures or the catalog used by other acts.
DATA.ACT3_ENEMY_PROFILES = {
  sand_raider:{sprite:'human',weapon:'mace',act3Combat:{role:'flanker',sound:'swing'}},
  tomb_guard:{act3Combat:{role:'defender',guard:25,sound:'swing',special:{kind:'bash',radius:1.8,arc:Math.PI/2,elem:'phys'}}},
  dune_shade:{sprite:'wraith',weapon:'none',sounds:'bone',act3Combat:{role:'flanker',meleeElem:'shadow',sound:'curse',special:{kind:'blink',mode:'approach',cd:4,range:13,recovery:.5}}},
  soul_chained:{weapon:'none',sounds:'bone',act3Combat:{role:'ranged',sound:'curse',projectileVisual:'chain',projectileColor:'#e6ce82'}},
  gilt_construct:{act3Combat:{role:'heavy',sound:'hit',special:{kind:'pulse',radius:2.6,elem:'light'}}},
  shard_construct:{range:9,keepDist:5,projectile:{kind:'shardbolt',elem:'phys',speed:8},act3Combat:{role:'ranged',sound:'frost',projectileVisual:'crystal',projectileColor:'#87c8e9',special:{kind:'fan',range:9,count:3,spread:.48,mult:.5,elem:'phys'}}},
  crystal_marauder:{act3Combat:{role:'flanker',sound:'hit',special:{kind:'charge',range:7,speed:10,elem:'phys'}}},
  gilded_thrall:{shield:true,block:20,act3Combat:{role:'defender',guard:20,sound:'swing',special:{kind:'sweep',radius:2.4,arc:Math.PI/2,elem:'light'}}},
  prisoned_shade:{weapon:'none',sounds:'bone',act3Combat:{role:'ranged',sound:'curse',projectileVisual:'chain',projectileColor:'#b598d9',special:{kind:'blink',mode:'retreat',cd:5,range:3,recovery:.5}}},
  dune_serpent:{act3Combat:{role:'flanker',sound:'hit',special:{kind:'charge',range:9,speed:13,cd:5,mult:1.8,elem:'phys'}}},
  stone_gargoyle:{act3Combat:{role:'flanker',sound:'hit',special:{kind:'leap',range:8,radius:2.2,cd:6,mult:1.6,elem:'phys'}}},
  chained_sovereign:{act3Combat:{role:'boss',sound:'hit',special:{kind:'pulse',radius:3,cd:6,mult:1.5,windup:.55,recovery:.25,elem:'phys'}}},
};
/* The northern pass changes resolved instances, never the shared catalog. */
DATA.ACT1_ZONES = ['frosthaven_approach','north_wild','mines','shattered_temple','shardpeak_shrine','deepfreeze_cavern'];
DATA.ACT1_ENEMY_PROFILES = {
  frost_archer:{projectile:{elem:'cold'}}, ice_lurker:{meleeElem:'cold'},
  rimebound_guardian:{meleeElem:'cold'}, shatter_wasp:{meleeElem:'cold'},
  glacial_crawler:{meleeElem:'cold'}, grave_wraith:{meleeElem:'shadow'},
  caustic_ooze:{meleeElem:'poison'}, barb_sword:{whirl:{elem:'light'}},
  hoarfang:{slam:{elem:'cold'}},
  frost_wyrm:{name:'Frostmaw Yeti',family:'beast',sprite:'brute',artId:'identity_frostmaw_yeti',
    weapon:'none',meleeElem:'phys',projectile:null,keepDist:null,chillOnHit:null,
    title:'of the White Reach',
    breath:{cd:6,range:5,radius:5,arc:Math.PI/3,windup:.8,recovery:.65,mult:1,elem:'cold'},
    slam:{cd:8,radius:2.6,mult:1.3,windup:.8,recovery:.7,elem:'cold'},
    artReview:{anatomy:'shaggy alpine ape',weapon:'none',element:'cold',note:'Frostmaw Yeti: physical claws, cold breath and slam.'}},
};
DATA.resolveEnemy = function(id,zoneId) {
  const d=JSON.parse(JSON.stringify(DATA.ENEMIES[id]));
  const p=DATA.ACT3_ROSTERS[zoneId]&&DATA.ACT3_ENEMY_PROFILES[id];
  if(p){Object.assign(d,JSON.parse(JSON.stringify(p)));DATA.assignEnemyArt(d);
    if(d.act3Combat.meleeElem)d.artReview.element=d.act3Combat.meleeElem;
    if(d.act3Combat.special)d.act3Combat.special={windup:.75,recovery:.85,cd:7,mult:1.2,...d.act3Combat.special};
  }
  if(DATA.ACT1_ZONES.includes(zoneId)) {
    for(const [key,value] of Object.entries(DATA.ACT1_ENEMY_PROFILES[id]||{})) {
      if(value===null)delete d[key];
      else if(value&&typeof value==='object'&&!Array.isArray(value))d[key]={...(d[key]||{}),...JSON.parse(JSON.stringify(value))};
      else d[key]=value;
    }
    d.meleeElem ||= 'phys';
  }
  return d;
};

/* Monster societies are separate from damage types (undead/beast/etc.). A
   family shares territory and answers its own pack; it does not change art,
   resistances, or the rival factions of the Cinderdeep. */
DATA.MONSTER_FAMILIES = {
  rimebound:{name:'Rimebound Watch',routine:'patrol',habitat:'watch|burial|forecourt|vigil|court|procession|shelter',members:['frost_risen','frost_archer','barb_guard','rimebound_guardian'],site:'camp'},
  shardbound:{name:'Shardbound',routine:'ritual',habitat:'mine|ore|haul|quarry|summit|reliquary|cache|refuge',members:['shard_thrall','shard_sentinel'],site:'ritual'},
  icefang:{name:'Icefang Pack',routine:'prowl',habitat:'caravan|deep|narrows|lee|shelf|spring',members:['ice_lurker','glacial_crawler'],site:'den'},
  white_reach:{name:'White Reach Yeti',routine:'guard',habitat:'windward|overlook|basin',members:['frost_wyrm'],site:'den'},
  icebrood:{name:'Glacial Brood',routine:'nest',habitat:'gallery|shelf|basin',members:['shatter_wasp'],site:'nest'},
  grave_host:{name:'Grave Host',routine:'patrol',habitat:'grave|crypt|vigil|tomb',members:['risen','bone_archer','tomb_husk','fallen_blade','grave_wraith'],site:'camp'},
  ashen_cult:{name:'Ashen Covenant',routine:'ritual',habitat:'chapel|altar|sanctum|cloister',members:['cult_acolyte','cult_zealot','gloom_shade'],site:'ritual'},
  gravefang:{name:'Gravefang Pack',routine:'prowl',habitat:'field|wood|trail',members:['grave_hound'],site:'den'},
  webbrood:{name:'Crypt Brood',routine:'nest',habitat:'crypt|cave|hollow',members:['crypt_widow','blight_wasp','cave_python'],site:'nest'},
  rotroot:{name:'Rotroot Kin',routine:'guard',habitat:'root|grove|reed|procession|garden',members:['fen_stalker','thorn_shambler','gnarl_treant','blight_treant'],site:'den'},
  drowned:{name:'Drowned Host',routine:'guard',habitat:'grave|ossuary|hamlet|wreck|stores',members:['drowned_dead','lure_child'],site:'barrow'},
  silent_choir:{name:'Silent Choir',routine:'ritual',habitat:'bell|nave|monastery|aisle|choir|procession|shrine',members:['silent_cultist','song_thrall','choir_herald'],site:'ritual'},
  mirebrood:{name:'Mire Brood',routine:'nest',habitat:'pool|sluice|brood|cistern|nursery|basin',members:['bog_bloat','marsh_larvae','sludge_horror','caustic_ooze'],site:'nest'},
  mirefang:{name:'Mirefang Pack',routine:'prowl',habitat:'reed|fork|wreck|bank|hunt',members:['marsh_wretch','marsh_serpent'],site:'den'},
  stonewing:{name:'Stonewing Sentinels',routine:'guard',habitat:'cloister|reliquary|gate|terrace',members:['stone_gargoyle','chapel_grotesque','void_gargoyle'],site:'sigil'},
  duneclan:{name:'Duneclan',routine:'patrol',habitat:'caravan|road|camp|market|well',members:['sand_raider'],site:'camp'},
  sandcoil:{name:'Sandcoil Nest',routine:'nest',habitat:'dune|waste|basin|cut',members:['dune_serpent'],site:'nest'},
  gilded_host:{name:'Gilded Host',routine:'patrol',habitat:'tomb|court|palace|guard|procession',members:['tomb_guard','gilded_thrall','soul_chained'],site:'camp'},
  bound_souls:{name:'Unquiet Souls',routine:'guard',habitat:'prison|crypt|sanctum|binding',members:['prisoned_shade','dune_shade'],site:'barrow'},
  shardforged:{name:'Shardforged',routine:'guard',habitat:'engine|relay|quarry|aqueduct|flats|forge',members:['gilt_construct','shard_construct','crystal_marauder'],site:'sigil'},
  hollow_order:{name:'Hollow Order',routine:'patrol',habitat:'nave|bastion|sanctuary|ritual',members:['hollow_knight','choir_priest','phantom_lancer','fallen_standard','bell_colossus'],site:'camp'},
  lost_memory:{name:'Lost Memories',routine:'guard',habitat:'memory|cinderwatch|karrhal|flank',members:['memory_wraith','soul_eater','glass_widow'],site:'sigil'},
  ash_legion:{name:'Ash Legion',routine:'patrol',habitat:'gate|forge|barrack|causeway|forecourt|wall',members:['ash_fiend','impaler','ashfiend_reaver','infernal_warlord','r50_knight','r55_knight','r59_robed','r64_robed','r84_warlord'],site:'camp'},
  cinder_brood:{name:'Cinder Brood',routine:'prowl',habitat:'pit|brood|waste|furnace|treasury',members:['cinder_hound','pit_brute','wretch_lord','brimstone_brute','cinder_imp','hex_imp','flesh_engine','ash_drake','r53_imp'],site:'den'},
  ashen_dead:{name:'Ashen Dead',routine:'guard',habitat:'monument|kings|crypt',members:['bone_dragon','void_wraith','r47_skeleton','r56_wraith','r66_wraith','r75_wraith'],site:'barrow'},
};
DATA.MONSTER_FAMILY_BY_ID = {};
for(const [id,def] of Object.entries(DATA.ENEMIES)){
  if(def.faction&&DATA.MONSTER_FAMILIES[def.faction]&&!DATA.MONSTER_FAMILIES[def.faction].members.includes(id))
    DATA.MONSTER_FAMILIES[def.faction].members.push(id);
}
for(const [family,def] of Object.entries(DATA.MONSTER_FAMILIES))for(const id of def.members)DATA.MONSTER_FAMILY_BY_ID[id]=family;
// Signature wildlife lives in specific habitats. No level-based cross-act spill.
for(const [zone,ids] of Object.entries({
  north_wild:['shard_sentinel'],mines:['frost_archer','shard_sentinel'],
  shattered_temple:['shard_sentinel','rimebound_guardian'],
  shardpeak_shrine:['shard_thrall','frost_wyrm'],deepfreeze_cavern:['frost_wyrm'],
  crypt1:['grave_wraith'],crypt2:['grave_wraith'],forest:['gnarl_treant'],
}))DATA.ZONES[zone].spawns=[...new Set([...DATA.ZONES[zone].spawns,...ids])];
DATA.monsterFamily = id => DATA.MONSTER_FAMILY_BY_ID[id] || null;
// Mine Shardbound encounter slots are crystal deposits, never ambient/event foes.
DATA.ZONES.mines.spawns=DATA.ZONES.mines.spawns.filter(id=>DATA.monsterFamily(id)!=='shardbound');
DATA.ACT1_PROP_RULES={jewelChance:.10,wolfInterval:6,wolfRadius:12,wolfCap:4,denScale:1.75,spiderChance:.40,itemChance:.40};
DATA.FAMILY_TERRITORIES = {
  north_wild:{watch:'rimebound',mine:'shardbound',watch_beacon:'rimebound',burial_beacon:'rimebound',quarry_beacon:'shardbound',forecourt:'rimebound',caravan:'icefang',overlook:'icefang',shardpeak:'rimebound',deepfreeze:'icefang'},
  mines:{haul:'shardbound',ore:'shardbound',refuge_0:'rimebound',refuge_1:'rimebound',refuge_2:'rimebound',deep:'icefang',cache:'shardbound'},
  deepfreeze_cavern:{gallery:'icebrood',narrows:'icefang',basin:'white_reach',shelf:'icebrood',cache:'shardbound'},
  sand_tombs:{burial:'gilded_host',engine:'shardforged',prison:'bound_souls',vault:'gilded_host',reliquary:'stonewing'},
  shard_flats:{basin:'sandcoil',causeway:'duneclan',quarry:'shardforged',lowroad:'bound_souls',overlook:'shardforged'},
  khal_palace:{avenue:'gilded_host',audience:'gilded_host',west:'bound_souls',east:'shardforged',approach:'gilded_host'},
  cathedral2:{ritual_0:'hollow_order',ritual_1:'lost_memory',ritual_2:'hollow_order',bastion:'hollow_order'},
  ash_wastes:{siege:'ash_legion',crossing:'cinder_brood',crossroads:'cinder_brood',monument:'ash_legion',forecourt:'ash_legion',bastion:'ash_legion',kennels:'cinder_brood'},
  cinder_bastion:{muster:'ash_legion',furnace:'cinder_brood',battlement:'ash_legion',command:'ash_legion',treasury:'cinder_brood',drain:'ashen_dead',slag:'cinder_brood'},
  teeth_river:{shore:'ashen_dead',wharf:'cinder_brood',toll:'ashen_dead',counting:'ashen_dead',teeth:'cinder_brood',landing:'ashen_dead',pyre:'cinder_brood'},
  mask_court:{fear:'cinder_brood',mercy:'ashen_dead',dance:'ash_legion',robing:'ashen_dead',audience:'ash_legion',vault:'ashen_dead',stage:'ash_legion'},
  throne:{kings:'ashen_dead',guard:'cinder_brood',causeway:'ash_legion',pyre:'ash_legion',penitents:'ashen_dead',maw:'cinder_brood'},
};
DATA.familyPools = function(zoneId) {
  const pools={};
  for(const id of DATA.ZONES[zoneId]?.spawns||[]){
    if(DATA.ENEMIES[id]?.boss)continue;
    const family=DATA.monsterFamily(id);if(family)(pools[family] ||= []).push(id);
  }
  return pools;
};
DATA.familyAt = function(zoneId,place) {
  const pools=DATA.familyPools(zoneId),families=Object.keys(pools),label=place.id+' '+(place.label||'');
  const authored=DATA.FAMILY_TERRITORIES[zoneId]?.[place.id];if(pools[authored])return authored;
  const matches=families.filter(id=>new RegExp(DATA.MONSTER_FAMILIES[id].habitat,'i').test(label));
  const choices=matches.length?matches:families;
  return choices[U.hash(zoneId+':'+place.id)%choices.length]||null;
};
DATA.familyMembers = function(zoneId,place,random) {
  const pool=DATA.familyPools(zoneId)[DATA.familyAt(zoneId,place)]||DATA.ZONES[zoneId].spawns;
  const melee=pool.filter(id=>!DATA.resolveEnemy(id,zoneId).projectile),ranged=pool.filter(id=>DATA.resolveEnemy(id,zoneId).projectile);
  // Screen a bow/caster with its own kin. Rotate the available melee variants.
  const front=U.pickR(random,melee.length?melee:pool),back=ranged.length?U.pickR(random,ranged):front;
  return [front,back,...pool.filter(id=>id!==front&&id!==back),front];
};

/* =====================  DEV-TOOL DATA OVERRIDES  =====================
   Applied by js/data_overrides.js (written by editor.html) AFTER all base
   generation, so it can patch generated bases/uniques too. Deep-merges patch
   values into the live DATA; arrays are replaced wholesale. Non-destructive —
   delete data_overrides.js (or its body) to revert to pristine data.js. */
DATA.applyOverrides = function (ov) {
  if (!ov) return;
  const merge = (target, patch) => {
    if (!target || typeof target !== "object") return;
    for (const k in patch) {
      const v = patch[k];
      if (v && typeof v === "object" && !Array.isArray(v) &&
          target[k] && typeof target[k] === "object" && !Array.isArray(target[k])) merge(target[k], v);
      else target[k] = v;                        // scalars + arrays replace wholesale
    }
  };
  /* keyed-object collections */
  for (const coll of ["ENEMIES", "BASES", "GLYPHS", "CHARM_BASES", "CLASSES", "ZONES"]) {
    const byId = ov[coll]; if (!byId || !DATA[coll]) continue;
    for (const id in byId) if (DATA[coll][id]) merge(DATA[coll][id], byId[id]);
  }
  /* array-by-id collections */
  for (const coll of ["UNIQUES", "SET_ITEMS"]) {
    const byId = ov[coll]; if (!byId || !DATA[coll]) continue;
    for (const id in byId) { const e = DATA[coll].find(x => x.id === id); if (e) merge(e, byId[id]); }
  }
  /* affixes are an unkeyed array — patched by index (order is deterministic per load) */
  if (ov.AFFIXES && DATA.AFFIXES) for (const idx in ov.AFFIXES) { const e = DATA.AFFIXES[+idx]; if (e) merge(e, ov.AFFIXES[idx]); }
};

/* Campaign interactions reuse the installed actor/prop art. Stable identifiers,
   rather than coordinates, keep discoveries intact when a level shifts. */
// Spoken interjections outside the conversation window. Written testimony
// is read by the narrator, never by the character who has lost her voice.
// Replays in the journal use the exact same takes as the discoveries in play.
DATA.HUNT = {
  promise:'I promise. Even to you.',
  lines:{
    north:['sera','Find the three Embershards. They can open the gates of Hell forever. Surrender them to no one. Even if I ask.'],
    temple:['freed','I saw all three at the temple. The one in Korvath’s chest drew him to the two under the snow. He put those on the altar.'],
    theft:['narrator','The Silent Choir escaped with two Embershards. The third is still in Korvath’s chest.'],
    first:['narrator','You lift the first Embershard from Korvath’s chest. At last, his hand lets go of his sword. The Choir fled to Greywater with the other two.'],
    marsh:['oris','The riders crossed here with two Embershards. Six passengers followed them into the water. Somebody on this landing saw why.'],
    tom:['oris','Tom found the Choir’s plans. They drowned him to keep him quiet. The Mire Mother holds his soul. An Embershard keeps her alive.'],
    second:['narrator','The Mire Mother is dead. You carry two Embershards. Her makers took the last to Khal-Zahir, along with a memory stolen from Little Tom.'],
    dig:['edran','The Choir raised the buried cities to summon Azram. If we can find Ilyan, he can tell us what they wanted from the king.'],
    bound:['edran','The Embershard in Azram’s heart binds him to the Choir. They forced him to use Tom’s memory to open a way into Malthoron’s cathedral.'],
    third:['edran','You carry all three Embershards. Keep them separate. Azram’s map will get us into the cathedral. We have to stop Malthoron before he opens a passage to Hell.'],
    home:['narrator','A blue doorpost. A row of cuts, each a little higher. The last one is on the ceiling. Little Tom’s street, inside the cathedral.'],
    blade:['edran','The blade is whole. Carry it against Malthoron. It can cut through his spells and free the souls in his armor.'],
    breach:['edran','Vethriss used the fragments in the wagons to open a passage. Malthoron’s death finished the ritual. Take all three Embershards into Hell and seal the gates from within.'],
    warning:['vael','He can borrow a face, even a voice. Watch the shadow. That’s how I knew. If he gets your three Embershards, those gates will never close.'],
    throne:['narrator','A familiar voice begs for help. Remember what Seraneth made you promise. Watch the shadow. Keep her blade close.'],
    serpent:['narrator','She asked for the Embershards. A serpent cast her shadow. Seraneth’s blade broke the spell, and Vethriss stood before you.'],
    restored:['narrator','Vethriss falls. You press the three Embershards together. The Core beats once, and the gates of Hell slam shut.'],
    warden:['sera','You kept your word. The gates are sealed. I release you from your promise. What happens to the Core is your choice.']
  },
  endings:{
    destroy:{name:'Destroy the Core',sub:'No one can use it again. The weakened barrier may tear.',line:'The Core is dust. No one can hold the gates open now. See that crack above the pines? That’s where we’ll post the watch.'},
    seal:{name:'Seal It Away',sub:'The barrier holds. The Core will corrupt the people guarding the vault.',line:'The vault is sealed. I chose the first watch myself. This morning their captain asked me to kneel.'},
    give:{name:'Give It to Seraneth',sub:'She will guard the world at the cost of her humanity.',line:'I can feel every stone in the gate. I can hear the snow falling on the wall. I’m standing here by the fire, and I can’t feel the heat.'}
  },
  // Keep the original evidence with the quest where it was found. A later
  // briefing, an immediate turn-in or a party member's pickup can't erase it.
  memory(s,id) {
    const h=DATA.embershardHunt(s), lines=this.lines, fact=this.current(s);
    switch(id){
      case 'q7': return ['The promise at Frosthaven',lines.north];
      case 'q8':
      case 'q8b': if(fact!=='north')return ['Halvar’s account',lines.temple];break;
      case 'q9': if(h.theft)return h.first?['Korvath’s last watch',lines.first]:['The theft at the temple',lines.theft];break;
      case 'q11': if(h.second||fact==='tom')return ['Vorthel’s orders',lines.tom];break;
      case 'q12': if(h.second)return ['Little Tom’s last words',['narrator',DATA.STORY_OBJECTS.arena_mire_mother.find(o=>o.id==='mire_shard').text]];break;
      case 'q14': if(h.third||fact==='bound')return ['Ilyan’s testimony',DATA.DIALOGUE.story.imprisoned_scholar];break;
      case 'q15': if(h.third)return ['Azram’s map',['narrator',DATA.STORY_OBJECTS.arena_azram.find(o=>o.id==='fortress_map').text]];break;
      case 'q16': if(h.breach||fact==='home'||fact==='blade')return ['The blue doorpost',lines.home];break;
      case 'q17': if(h.breach)return ['The passage into Hell',lines.breach];break;
      case 'q18':
        if(h.sealed||s.flags?.serpentRevealed)return ['The false Warden',lines.serpent];
        if(fact==='throne')return ['The Last Watchman’s warning',lines.warning];
    }
    return null;
  },
  // Use quest progress, never the current map alone, to avoid revealing a
  // discovery early when the player backtracks or joins a split party.
  current(s){
    const h=DATA.embershardHunt(s),q=s.quests||{},f=s.flags||{},book=f.campaign||{};
    const earned=id=>['reward','done'].includes(q[id]?.state);
    const begun=id=>earned(id)||q[id]?.state==='active';
    if(h.sealed)return 'restored';
    if(f.serpentRevealed)return 'serpent';
    if(book['interact:throne:last_veil'])return 'throne';
    if(h.breach)return DATA.ACTS[4].zones.includes(s.map?.id)||begun('q18')||f.seen_act5?'warning':'breach';
    if(h.third){
      if(book['interact:cathedral_bastion:bastion_oath'])return 'blade';
      if(book['interact:cathedral_cinderwatch:cinder_oath']||earned('q16'))return 'home';
      return 'third';
    }
    if(h.second){
      if(book['interact:sand_tombs:imprisoned_scholar']||earned('q14'))return 'bound';
      return begun('q13')?'dig':'second';
    }
    if(h.first)return earned('q11')?'tom':begun('q10')?'marsh':'first';
    if(h.theft)return 'theft';
    return q.q8?.rescued?.includes('mines_surv_0')||earned('q8')||begun('q8b')||f.fn_temple_open?'temple':'north';
  }
};
DATA.DIALOGUE = {
  choice:"Her shadow moves with her. The sword is still. It’s Seraneth.",
  crossings:{
    weeping_marsh:["oris","Nell showed me the drain under the bell tower. Keep your head down when we go through."],
    khal_palace:["edran","There’s a private stair behind the king’s table. The guards can’t see it from the court."],
    cathedral_cinderwatch:["Jory","I’ve got the side door open. I can take the families through the houses. You go on ahead."],
    cathedral_bastion:["Fen","Every cook knows a way past the watch. I’ll get them out through the kitchen."],
    shard_flats:["edran","See the lines feeding the captain? Break either sentry and the armor goes dark."]
  },
  board:{
    idle:"Rain has taken the ink off every notice but one.",
    reward:"Someone has nailed a heavy purse under the notice.",
    active:"Three scraps of red cloth mark the trail. Follow them into the Blackbough."
  },
  aftermath:{
    nest:"The water has receded. Every pale sac in the brood bed has split and fallen still.",
    prison:"A page bears the oldest royal seal. The city’s first accounts list cells, wardens and prisoners."
  },
  road:{
    hamlet:"The bell is calling the villagers. Follow the sound.",
    caravan:"The road under the sand leads to the market.",
    chapels:"The three voices open the ember gate in Cinderwatch chapel."
  },
  opening:{
      arrival:["Bryn","There you are. Easy now. Can you walk? We’ve got to reach the wall."],
      awakening:["Bryn","We buried him yesterday!"],
      guard:["Bryn","He can’t hear me. Keep him back!"],
      road:["Bryn","Listen. Someone’s calling from that wreck up ahead."],
      rescue:["Mara","Over here! Behind the wagon! Help us!"],
      rescueTalk:["Mara","Is it safe? My brother can barely stand."],
      escort:["Bryn","Lean on me, Iven. We’ll get you both inside."],
      combat:["Bryn","Risen at the gate! I’ll get these two under cover."],
      provision:["Bryn","The watch left draughts by the fire. Take them before we go in."],
      bossIntro:["Bryn","Captain! Open the gate!"],
      boss:["The Rimebound Captain","The gate stays shut. I have my orders."],
      gate:["Bryn","Rest now, Captain. Come on. Seraneth’s waiting by the fire."],
      hearth:["Seraneth","Come closer. Let me see what the light left behind."]
    },
  ambient:[
        ["carts","arrival",{x:32,y:71},"Bryn","We sent six wagons down this road. Yours was the last."],
        ["captain","arrival",{x:59,y:73},"Bryn","The captain promised to hold the gate until everyone was inside."],
        ["graves","road",{x:50,y:48},"Bryn","They can still remember their names. That’s the worst of it."],
        ["thanks","escort",{x:11,y:32},"Iven","The captain told us to run. When we reached the gate, he drew his sword on us."],
        ["hearth","escort",{x:25,y:18},"Mara","Tell me the hearth is still burning."],
        ["answer","escort",{x:49,y:22},"Bryn","The fire’s still burning, Mara. We’re nearly there."]
      ],
  bryn:{
    "hearth": "Seraneth wants a word. You’ll find her by the fire.",
    "captain": "The captain still holds the gate. We have to end his watch.",
    "rescue": "There are people stranded on the road. We can’t leave them here.",
    "finish": "Stay with me. We’ve got to get everyone inside the wall.",
    "escort": "Help me get these two back to the gate.",
    "safe": "They’re safe now. Go and see if they can walk.",
    "enter": "Through the gate. We’re going home.",
    "alone": "Follow the road to the gate. I’ll be right behind you.",
    "cover": "Risen ahead! I’ll stay back.",
    "road": "The risen are still on the road. Clear them first.",
    "supplies": "Two draughts. Keep them close. Watch his blade, and move when the frost gathers.",
    "courtyard": "That’s the last of it. The courtyard’s just ahead."
},
  charge:"To the wall! Our watch does not end in death!",
  help:"Please, clear them away from the wagon!",
  follow:"We’re right behind you.",
  hearth:"I broke the Sunderstone to stop the Render. Its heart split into three Embershards. In the wrong hands, they could open the gates of Hell forever. Promise me you’ll never hand them over. Even to me.",
  sella:"Sella opens her mouth without a sound, then offers you a scrap of sail and a piece of charcoal.",
  reed:"The reed-cutter strains to speak. The bronze pipes answer in her place.",
  anwen:"Anwen. My name is Anwen. I remember the way home.",
  firstWords:"Anwen. My name is Anwen.",
  story:{
    last_veil:["Seraneth, Wounded","Please. I’m hurt. Can you hear me?"],
    imprisoned_scholar:["Ilyan","The Choir drove the Embershard into Azram’s heart. They made him open a door with a dead man’s memory. His name was Tom."],
    cinder_oath:["Talla","It was taking my name. You remembered me."],
    cinder_memorial:["Talla","Here!"],
    trapped_soul_0:["Talla","It was taking my name. You remembered me."],
    trapped_soul_1:["Bastion sentry","The Choir’s priests keep the Quieting alive below."],
    trapped_soul_2:["Keeper of Karrhal","Find the Warden’s broken sword. Do not trust her empty armor."]
  }
};
DATA.STORY_TOPICS = {
  resident_marshcamp_3: [{ id:"voice", q:"What happened to your voice?", a:"Sella writes, ‘I woke on the dock with mud up to my knees. I tried to call for help. No sound came out. Tonight I’ll tie myself to the post.’", silent:true }],
  resident_marshcamp_5: [{ id:"dreams", q:"Do you still dream, Olli?", a:"I used to dream I had a boat. Now I shut my eyes and it’s morning. Sometimes the people under the monastery call my name." }],
  resident_marshcamp_6: [{ id:"fear", q:"Why are people walking into the water?", a:"I watched my husband walk into deep water. I stood there folding his shirt. I knew I should be afraid, but I couldn’t feel a thing." }],
};
DATA.STORY_OBJECTS = {
  ash_wastes:[
    {id:'siege_crank',room:'siege',guard:'ram_guard',type:'siege_wheel',label:'Turn the siege engine',title:'The Bastion gate falls',
      hint:'Follow the Legion road to the Cinder Bastion.',text:'The engine kicks. On the far ridge a gate folds inward, red as a fresh brand.',sound:'slam'}
  ],
  cinder_bastion:[
    {id:'forge_intake',room:'furnace',type:'kiln_bellows',label:'Flood the furnace intake',title:'The intake drowns',
      hint:'Kharos loses the outer blast of his eruption.',text:'Molten iron fills the first bellows. Something howls inside the casting hall.',sound:'slam'},
    {id:'forge_exhaust',room:'battlement',type:'kiln_bellows',label:'Choke the flue',title:'The flue goes cold',
      hint:'The eruption no longer bursts under your feet.',text:'You kick the last brace loose. The flue folds in on itself.',sound:'slam'}
  ],
  teeth_river:[
    {id:'tithe_book',room:'counting',guard:'book_guard',type:'soul_ledger',label:'Steal the tithe ledger',title:'Passage for the dead',
      hint:'Ossian can no longer drain life. Lower the chain at the far landing.',text:'Ossian has been charging the same twenty souls every night for a hundred years.'},
    {id:'ferry_chain',room:'landing',type:'chain_winch',label:'Lower the ferry chain',title:'The crossing opens',
      hint:'Pass through the arch into the Court of Masks.',text:'A line of pale figures crosses the glowing river. One turns to salute.',sound:'portal'}
  ],
  mask_court:[
    {id:'fear_glass',room:'fear',type:'veil_mirror',label:'Break the mirror of fear',title:'Fear falls silent',
      hint:'Irix loses her left reflection.',text:'Your childhood terror breaks into a thousand bright pieces.',sound:'propIce'},
    {id:'mercy_glass',room:'mercy',type:'veil_mirror',label:'Break the mirror of mercy',title:'Mercy goes free',
      hint:'Irix loses her right reflection.',text:'A hand presses against the glass from the other side. The shards fall toward you.',sound:'propIce'}
  ],
  throne:[
    {id:'last_veil',room:'causeway',guard:'veil_guard',type:'veil_dais',label:'Tear the last veil',title:'A familiar voice',
      hint:'Remember your promise. Look at her shadow.',text:'Seraneth’s voice comes from the throne. “Please. I’m hurt. Can you hear me?”',sound:'portal'}
  ],
  ritual_site: [{ id:"mire_shard", type:"embershard", label:"Recover the second Embershard", requireKill:"mire_mother", text:"You take the second Embershard. A drowned man whispers, ‘Tell my brother I tried to swim.’ Wrapped around the stone are plans for a gate beneath Khal-Zahir." }],
  underground_market: [0,1,2].map(i => ({ id:"market_relay_"+i, type:"embershard", label:"Disable summoning relay "+(i+1), guards:["gilt_construct","gilt_construct"], text:"The relay cracks. Deep under the city, a voice calling Azram’s name falls silent." })),
  sand_tombs: [{ id:"imprisoned_scholar", npc:"edran", art:"resident_khalcamp_0", label:"Scholar Ilyan — break the bindings", text:"Ilyan staggers free. ‘The Choir drove the Embershard into Azram’s heart. They made him open a door with a dead man’s memory. His name was Tom.’" }],
  khal_palace: [{ id:"fortress_map", type:"board", label:"Recover the map and final Embershard", requireKill:"azram", text:"You free the last Embershard from Azram’s heart. The three stones hum together. His map marks a passage into a cathedral hanging between worlds." }],
  cathedral_cinderwatch:[
    {id:'cinder_oath',type:'shrine',label:'Release Cinderwatch',title:'Little Tom’s street',hint:'His blue doorpost is here. Use the post to return.',
      text:'Tom’s height is marked on the blue doorpost, just as Oris remembered. A girl calls from the chapel wall. ‘It was taking my name. You remembered me.’'},
    {id:'cinder_roll',type:'chest',label:'Recover the watch roll',title:'A name in the margin',hint:'Read the roll at the ruined market memorial.',
      text:'A small hand has added a name to the list. ‘Talla.’ The same letters are cut into the market memorial.'},
    {id:'cinder_memorial',type:'cathedral_memorial',visual:'cathedral_memorial',visualDone:'cathedral_soul_free',displayScale:.6,
      label:'Read the watch roll',title:'Talla answers the roll',requires:'cinder_roll',locked:'A child’s name is missing. Find the watch roll in the courtyard passage.',
      text:'At the last name, a flour-covered handprint appears on the stone. A girl answers, ‘Here!’',hint:'Memory Revenants in Cinderwatch can no longer echo their strikes.',sound:'shrine'}
  ],
  cathedral_bastion:[
    {id:'bastion_oath',type:'shrine',label:'Reforge Seraneth’s sword',title:'Seraneth’s sword is whole',hint:'Use the shrine again to return to the gate.',
      text:'The hilt, edge and point join in a line of fire. Seraneth’s stolen voice falls silent. The last watch rises to its feet.'},
    {id:'bastion_beacon',type:'quest_landmark',questArt:2,label:'Light the relief beacon',title:'The beacon catches',sound:'shrine',
      text:'Fire climbs the old beacon. On the far rampart a sentry turns to look.',hint:'Ring the relief bell at the abandoned muster.'},
    {id:'bastion_bell',type:'quest_landmark',questArt:0,label:'Ring the relief bell',title:'The bell sounds',sound:'watchBell',
      text:'The bell sounds over the empty barracks. For the first time, the watch looks back.',hint:'Light the beacon in the fallen banner court.'}
  ],
  cathedral1: [0,1,2].map(i => ({ id:"trapped_soul_"+i, npc:"surv_elder", art:"surv_elder", label:"Trapped soul "+(i+1)+" — release from the wall", text:["The soul pulls free of a memory of Cinderwatch. ‘It was taking my name. You remembered me.’", "A soul escapes the Last Bastion’s remembered walls. ‘The Choir’s priests keep the Quieting alive below.’", "The last soul slips from stone that remembers the depths beneath Mount Karrhal. ‘Find the Warden’s broken sword. Do not trust her empty armor.’"][i] })),
  cathedral2: [
    ...["Silence","Iron","Names"].map((name,i) => ({ id:"quieting_seal_"+i, type:"shrine", label:"Break the seal of "+name, guards:["choir_priest"],
      title:"The seal of "+name+" breaks",hint:"Recover the "+["hilt","broken edge","point"][i]+" from the reliquary in this chapel.",
      text:["The choir draws breath. Someone in the back row starts to laugh.", "The buckles of a hundred empty breastplates spring open at once.", "The stone begins to speak. Each voice gives a name, a trade and a place of birth."][i] })),
    ...[0,1,2].map(i => ({ id:"sword_piece_"+i, type:"chest", label:"Recover Seraneth’s sword: "+["hilt","broken edge","point"][i], text:"You recover the "+["hilt","broken edge","point"][i]+" of Seraneth’s shattered sword. Its light survives the cathedral’s lies." })),
    { id:"hell_portal", type:"embershard", label:"Enter the Burning Hells", requireKill:"malthoron", travel:"hellgate", text:"Malthoron’s blood runs over the smaller fragments. The ritual is complete. The way into Hell opens. You still carry all three Embershards." }
  ],
};

/* Pure campaign progress rules, shared by the game and regression checks.
   Completed legacy quests stay completed; newly required actions are only
   enforced for unfinished quests. One-time discoveries can precede acceptance. */
/* Dedicated encounter destinations. Parent zone IDs remain the campaign ledger
   namespace, so moving a reward never invalidates an established hero's save. */
DATA.BOSS_ARENAS = Object.freeze(Object.fromEntries([
  ['korvath','shattered_temple','Sanctuary of the Broken Oath','octagon',14,14,'Ward brazier',2,'#a5dcff',1],
  ['mire_mother','ritual_site','The Drowned Heart','circle',14,14,'Sluice wheel',3,'#b9e76f',2],
  ['azram','khal_palace','Court of the Undying Sun','court',12,18,'Sun mirror',2,'#ffd979',3],
  ['empty_archangel','cathedral1','The Silent Belfry','cross',14,14,'Sanctuary bell',3,'#e6d6ff',4],
  ['malthoron','cathedral2','The Hollow Soul-Forge','circle',14,14,'Soul brazier',3,'#c6a5ff',4],
  ['vethriss','throne','The Last Veil','octagon',15,14,'Shard anchor',3,'#95ffe0',5],
].map(([bossId,parentZone,name,shape,rx,ry,deviceLabel,deviceCount,color,act])=>{
  const zone='arena_'+bossId;
  const role=bossId==='azram'?'mirror':bossId==='korvath'?'chargeTarget':'scenery';
  const devices=Object.freeze((deviceCount===2?[[-8,0],[8,0]]:[[-8,0],[8,0],[0,-8]]).map(([x,y],i)=>Object.freeze({id:bossId+'_device_'+i,x,y,role,label:role==='chargeTarget'?'Oath charge target':deviceLabel})));
  DATA.ZONES[zone]={...DATA.ZONES[parentZone],id:zone,name,boss:bossId,arena:bossId,parentZone,campaignZone:parentZone,artZone:parentZone,shifting:false,spawns:[],dark:.35};
  DATA.ZONES[parentZone].arenaEntrance=bossId;
  DATA.ACTS.find(a=>a.id===act).zones.push(zone);
  const moved=(DATA.STORY_OBJECTS[parentZone]||[]).filter(o=>o.requireKill===bossId);
  DATA.STORY_OBJECTS[zone]=moved;
  if(moved.length)DATA.STORY_OBJECTS[parentZone]=DATA.STORY_OBJECTS[parentZone].filter(o=>!moved.includes(o));
  const center=Object.freeze({x:32,y:25}),entrance=Object.freeze({x:32,y:25+ry+5});
  const boundary=Object.freeze({shape,rx,ry,cx:center.x,cy:center.y,x0:32-rx,x1:32+rx,y0:25-ry,y1:25+ry});
  // The Drowned Heart uses its open arch over the causeway.
  const entranceVisual=bossId==='mire_mother'?'arena_mire_mother_5':'boss_entrance_'+bossId;
  return [bossId,Object.freeze({bossId,zone,parentZone,name,shape,rx,ry,center,entrance,entranceVisual,returnAnchor:'from_arena',boundary,deviceLabel,devices,color,act})];
})));
DATA.campaignZone = zone => DATA.ZONES[zone]?.campaignZone || zone;
DATA.arenaContains = (a,x,y,margin=0) => {
  if(!(x>=a.x0+margin&&x<=a.x1-margin&&y>=a.y0+margin&&y<=a.y1-margin))return false;
  const dx=Math.abs(x-a.cx),dy=Math.abs(y-a.cy);
  if(a.shape==='circle')return Math.hypot(dx,dy)<=a.rx-margin;
  if(a.shape==='octagon')return dx+dy<=(a.rx+a.ry)*.82-margin*1.42;
  if(a.shape==='cross')return dx<=a.rx*.48-margin||dy<=a.ry*.48-margin;
  return true;
};

DATA.CAMPAIGN = (() => {
  const objectives = q => [...(q.objectives || []), ...(q.type === "killBoss" ? [{kind:"kill", target:q.target, zone:q.zone, label:"Defeat "+DATA.ENEMIES[q.target].name}] : [])];
  const key = o => [o.kind,o.zone,o.target].join(":");
  const ledger = state => (state.flags.campaign ||= {});
  const site = (state,id) => !!state.flags.campaign?.["site:"+id];
  function markSite(state,id) { if(site(state,id))return false; ledger(state)["site:"+id]=1;return true; }
  function count(state, o) {
    if (o.kind === "quest") return state.quests[o.target]?.state === "done" ? 1 : 0;
    if(o.kind==='kill'&&o.target==='choir_priest'&&o.zone==='cathedral2')return [0,1,2].filter(i=>DATA.ROADS.cleared(state,'quieting_seal_'+i)).length;
    if(o.kind==='kill'&&o.target==='gilt_construct'&&o.zone==='underground_market'){
      return [0,1,2].flatMap(i=>DATA.ROADS.ids('market_relay_'+i)).filter(id=>DATA.ROADS.slain(state,id)).length;
    }
    if (o.kind === "kill" && (state.flags["dead_"+o.target+"@"+state.difficulty] || (state.difficulty === 0 && state.flags["dead_"+o.target]))) return o.count || 1;
    return Math.min(o.count || 1, ledger(state)[key(o)] || 0);
  }
  function sync(state) {
    const ready = [];
    for (const q of DATA.QUESTS) {
      const st = state.quests[q.id];
      if (st?.state !== "active") continue;
      if(q.id==='q13'&&DATA.ROADS.objective(state,q.id))continue;
      const complete = q.id==='q18'&&bossDead(state,'vethriss') || (st.journey && DATA.QUEST_JOURNEYS[q.id]
        ? site(state,DATA.QUEST_JOURNEYS[q.id].finish)
        : q.objectives && objectives(q).every(o => count(state,o) >= (o.count || 1)));
      if (complete) { st.state = "reward"; ready.push(q); }
    }
    return ready;
  }
  function record(state, event) {
    event={...event,zone:DATA.campaignZone(event.zone)};
    const book = ledger(state);
    if(event.kind==='interact'&&event.zone==='cathedral_cinderwatch'&&event.target==='cinder_oath')
      book['interact:cathedral1:trapped_soul_0']=1;
    // Count only declared targets, with bounded storage. Unique discoveries
    // cannot be farmed by talking, clicking, saving or regenerating a map.
    for (const q of DATA.QUESTS) for (const o of objectives(q)) {
      if (o.kind !== event.kind || o.zone !== event.zone || o.target !== event.target) continue;
      const k = key(o); book[k] = Math.min(o.count || 1, (book[k] || 0) + 1);
    }
    return sync(state);
  }
  function found(state, zone, id) { return !!ledger(state)[key({kind:"interact",zone:DATA.campaignZone(zone),target:id})]; }
  function bossDead(state, id) { return !!(state.flags["dead_"+id+"@"+state.difficulty] || (state.difficulty === 0 && state.flags["dead_"+id])); }
  function remaining(state, q) { return objectives(q).filter(o => count(state,o) < (o.count || 1)); }
  return { objectives, count, sync, record, found, bossDead, remaining, site, markSite };
})();

// One route and one ledger drive all forward arches, shrine travel, pins and
// journal rows. The alternate ferry price never grants the optional reward.
DATA.CINDERS = (() => {
  const route=DATA.ACTS.find(a=>a.id===5).zones;
  const battlefields=route.filter(id=>DATA.ZONES[id].spawns?.length);
  const goals=DATA.QUESTS.find(q=>q.id==='q18').objectives;
  const passage=s=>DATA.CAMPAIGN.found(s,'teeth_river','tithe_book')||DATA.CAMPAIGN.bossDead(s,'tithe_keeper');
  function rulerStatus(s,id){
    if(id==='mask_weaver'){
      const n=['fear_glass','mercy_glass'].filter(k=>!DATA.CAMPAIGN.found(s,'mask_court',k)).length;
      return n===0?'Mirrors broken':n===1?'1 mirror intact':'2 mirrors intact';
    }
    if(id==='kiln_tyrant'){
      const n=['forge_intake','forge_exhaust'].filter(k=>!DATA.CAMPAIGN.found(s,'cinder_bastion',k)).length;
      return n===0?'Bellows silent':n===1?'1 bellows active':'2 bellows active';
    }
    if(id==='tithe_keeper')return DATA.CAMPAIGN.found(s,'teeth_river','tithe_book')?'Ledger stolen':'Life drain active';
    return '';
  }
  function rows(s,objectives=goals) {
    return objectives.map(o=>{
      const done=!!DATA.CAMPAIGN.count(s,o),group=DATA.STORY_OBJECTS[o.zone]?.find(p=>p.id===o.target)?.guard;
      const row={label:o.label,zone:o.zone,done,target:o.kind+':'+o.target};
      if(done)return row;
      const status=o.kind==='kill'&&s.map?.id===o.zone&&rulerStatus(s,o.target);
      if(status)row.label+=' · '+status;
      if(group&&!DATA.ROADS.cleared(s,group)){
        const [,,total,,label]=DATA.ROADS.groups[group];
        const n=DATA.ROADS.ids(group).filter(key=>DATA.ROADS.slain(s,key)).length;
        return {...row,label:label+' · '+n+'/'+total,target:'guards:'+group};
      }
      if(o.target==='ferry_chain'&&!passage(s)){
        return {...row,label:'Steal the ledger or kill Ossian on the toll island',target:'ferry:passage'};
      }
      return row;
    });
  }
  function lock(s,zone){
    const index=route.indexOf(zone);
    if(index<2||DATA.CAMPAIGN.bossDead(s,'vethriss')||['done','reward'].includes(s.quests.q18?.state))return null;
    const gate=rows(s).slice(0,index-1).find(o=>!o.done);
    return gate?gate.label+' · '+DATA.ZONES[gate.zone].name:null;
  }
  const whispers={
    ash_wastes:{
      crossing:'Let the Legion and the Brood clash. Finishing a pack frees a soul and restores life and aether.',
      kennels:'The jackals scatter after a bite. Chase one and the others will circle behind you.',
      siege:'Dodge the charge. Strike an exposed Ironhorn to recover life and aether.',
      monument:'Half the names on these stakes were hammered over older names.'
    },
    cinder_bastion:{
      muster:'Two bellows feed the casting hall. One draws air from the high flue.',
      furnace:'The beetles cannot control where the slag lands. Draw the brood into the burning circle.',
      battlement:'A brace holds the last flue open.',
      treasury:'Each coin bears the face of the soldier it bought.'
    },
    teeth_river:{
      shore:'Strike a Pallbearer while it sings to stop its healing.',
      teeth:'The ledger lies in the counting house. Ossian keeps the other key in his chest.',
      wharf:'The chains here answer to a stolen name or a dead ferryman.',
      pyre:'Someone has left pairs of boots in a neat row by the fire.'
    },
    mask_court:{
      dance:'The dancers strike twice. Stay off the gold line, then slip behind the dancer as she turns.',
      audience:'The Galleries of Fear and Mercy each hold a mirror. Break one to take a beam away from Irix.',
      robing:'Irix strikes through every mirror still standing. The two galleries are still within reach.',
      mercy:'In the glass, a woman breaks a loaf of bread in two.',
      fear:'Something wearing your face knocks from inside the mirror.',
      vault:'On the last hook hangs a mask with the face of the Watchman.'
    },
    throne:{
      kings:'The lords of Hell kneel here, even in death. Their Wardens hold the next hall.',
      pyre:'Step inside the Warden’s ring. Strike it before it can bring down its shield.',
      guard:'A Crown Warden protects its companions. Step inside the ring and strike it to break the bond.',
      penitents:'The voices of the ferryman’s dead rise through the flagstones.',
      causeway:'Three crowns are worked into the veil. A kiln, a chain, a face.'
    }
  };
  const maskShadow='Irix stands alone. For the first time in a thousand years she casts a shadow.';
  const vigils={
    kiln_tyrant:{cue:'kilnCall',art:'vigil_horns',name:'The furnace helm',color:'#ffa144',
      warning:'The blast starts at his feet. Step away, then run back inside the ring.',
      fallen:'The helm has split. The soldiers at the gate are warming their hands.'},
    tithe_keeper:{cue:'tollCall',art:'vigil_lantern',name:'The chain lantern',color:'#6ff5ec',
      warning:'The ferryman feeds on the soul tithe. Steal his ledger to cut him off.',
      fallen:'A voice in the lantern calls the roll. This time the dead answer.'},
    mask_weaver:{cue:'mirrorCall',art:'vigil_face',name:'The weeping face',color:'#e69cff',
      warning:'She strikes through two mirrors. Break either and one reflection dies with it.',
      fallen:'In a slip of gold beneath the flame, you see your own face again.'}
  };
  function whisper(s,room){
    if(s.map.id==='mask_court'&&room==='robing'&&['fear_glass','mercy_glass'].every(k=>DATA.CAMPAIGN.found(s,'mask_court',k)))
      return maskShadow;
    return whispers[s.map.id]?.[room];
  }
  return {route,battlefields,rulerStatus,passage,rows,lock,whispers,whisper,maskShadow,vigils};
})();

// Story fights belong to landmarks. Keys survive different terrain, spawn order
// and elite rolls. Relay pairs retain their original map generator identities.
DATA.ROADS = (() => {
  const groups = {
    ram_guard:['ash_wastes','siege',3,'Siege Guard','Break the guard at the siege engine'],
    book_guard:['teeth_river','counting',3,'Debt Collector','Defeat the three debt collectors'],
    veil_guard:['throne','causeway',4,'Veil Guard','Break the guard on the causeway'],
    bell:['weeping_marsh','bell',3,'Bell Cantor','Silence the cantors at the leaning bell'],
    procession:['ritual_site','threshold',3,'Procession Keeper','Break the procession at the last dry threshold'],
    prison:['sand_tombs','prison',2,'Prison Warden','Defeat the wardens holding Ilyan'],
    audience:['khal_palace','audience',3,'Royal Guard','Break the royal guard in the audience court']
  };
  for(const [room,n,cinder,bastion] of [
    ['approach',4,'Clear Ashen Street','Break the line on the defense walk'],
    ['memory',6,'Drive the dead out of the ruined market','Clear the abandoned muster'],
    ['flank',5,'Clear the houses without names','Break the barracks flank'],
    ['sanctuary',5,'Defeat the Nameless Captain and his watch','Defeat Marshal Vael and the last watch']
  ]){
    groups['cinder_'+room]=['cathedral_cinderwatch',room,n,null,cinder];
    groups['bastion_'+room]=['cathedral_bastion',room,n,null,bastion];
  }
  for(let i=0;i<3;i++)groups['quieting_seal_'+i]=['cathedral2','ritual_'+i,1,['Hierophant of Silence','Hierophant of Iron','Hierophant of Names'][i],'Silence the Hierophant'];
  for(let i=0;i<3;i++)groups['market_relay_'+i]=['underground_market','relay_'+i,2,'Relay Guardian '+(i+1),'Destroy the guards at relay '+(i+1)];
  const ids=group=>Array.from({length:groups[group][2]},(_,i)=>group+'_'+i);
  const slain=(s,key)=>DATA.CAMPAIGN.site(s,'guard_'+key);
  const cleared=(s,group)=>ids(group).every(key=>slain(s,key));
  const done=(s,id)=>s.quests[id]?.state==='done';
  const earned=(s,id)=>['reward','done'].includes(s.quests[id]?.state);
  const steps={
    q11:['hamlet','bell'],q12:['procession'],q13:['caravan','market_relay_0','market_relay_1','market_relay_2'],q14:['prison'],q15:['audience']
  };
  const chapels={nave:'Find the central nave.',bastion:'Investigate the Last Bastion chapel.',karrhal:'Investigate the Mount Karrhal chapel.',cinderwatch:'Investigate the Cinderwatch chapel.'};
  // An alternate route opens the passage without inventing slay credit.
  // The original landmark and quest prerequisites still apply.
  const diversions={
    bell:['weeping_marsh','Rescue Nell at the ferry landing'],
    audience:['khal_palace','Cross the palace sun road'],
    cinder_flank:['cathedral_cinderwatch','Restore Jory’s name at both mirrors'],
    bastion_flank:['cathedral_bastion','Restore Fen’s name at both mirrors']
  };
  function alternate(s,group){
    const zone=diversions[group]?.[0],mark=zone&&s.flags?.regions?.[zone];
    return !!(mark?.done&&(group!=='audience'||mark.paid));
  }
  function objective(s,qid){
    if(earned(s,qid)||qid==='q12'&&DATA.CAMPAIGN.bossDead(s,'mire_mother')||
       qid==='q15'&&DATA.CAMPAIGN.bossDead(s,'azram'))return null;
    if(qid==='q16'&&!DATA.CAMPAIGN.found(s,'cathedral_cinderwatch','cinder_oath')){
      for(const [id,next] of Object.entries(chapels))if(!DATA.CAMPAIGN.site(s,'road_'+id))
        return {zone:'cathedral1',target:'landmark:'+id,next};
    }
    for(const id of steps[qid]||[]){
      if(!groups[id]){
        if(!DATA.CAMPAIGN.site(s,'road_'+id))return {zone:id==='hamlet'?'weeping_marsh':'desert_wastes',target:'landmark:'+id,next:id==='hamlet'?'Investigate the abandoned stilt hamlet.':'Follow the buried road to the caravan court.'};
      }else if(!cleared(s,id)&&!alternate(s,id)){
        const [zone,,total,,label]=groups[id],count=ids(id).filter(key=>slain(s,key)).length;
        const other=diversions[id]?.[1];
        return {zone,target:'guards:'+id,next:label+' · '+count+'/'+total+(other?' or '+other[0].toLowerCase()+other.slice(1)+'.':'')};
      }else if(id.startsWith('market_relay_')&&!DATA.CAMPAIGN.found(s,'underground_market',id)){
        return {zone:'underground_market',target:'interact:'+id,next:'Disable summoning relay '+(Number(id.at(-1))+1)+'.'};
      }
    }
    return null;
  }
  function chapterSteps(s,prefix){
    return ['approach','memory','flank','sanctuary'].map(room=>{
      const id=prefix+'_'+room,[zone,,total,,task]=groups[id],count=ids(id).filter(key=>slain(s,key)).length;
      const other=diversions[id]?.[1],saved=alternate(s,id);
      const label=saved?other+'  ·  Passage open':task+' · '+count+'/'+total+(other?' or '+other[0].toLowerCase()+other.slice(1)+'.':'');
      return {id,zone,label,done:saved||count===total,target:'guards:'+id};
    });
  }
  const chapter=(s,prefix)=>chapterSteps(s,prefix).find(row=>!row.done)?.id;
  function lock(s,zone){
    // A return arch must remain usable even on a legacy save that reached
    // this area out of order. Active arena seals are owned by the boss.
    if(s.map?.zone?.arena&&s.map.zone.parentZone===zone)return null;
    if(DATA.CINDERS.route.includes(zone))return DATA.CINDERS.lock(s,zone);
    if(zone==='khalcamp'&&(s.map?.id==='desert_wastes'||s.home===zone))return null;
    const quest=(id,giver)=>done(s,id)?null:'Complete '+DATA.QUESTS.find(q=>q.id===id).name+' for '+giver+'.';
    const fight=id=>objective(s,id)?.next||null;
    switch(zone){
      case 'drowned_crypt':return quest('q10','Oris')||
        (!s.quests.q11||s.quests.q11.state==='offered'?'Accept Below the Black Water from Oris.':fight('q11'));
      case 'ritual_site':case 'arena_mire_mother':
        return quest('q11','Oris')||(zone==='arena_mire_mother'?fight('q12'):null);
      case 'khalcamp':return quest('q12','Oris');
      case 'underground_market':return DATA.CAMPAIGN.site(s,'road_caravan')||earned(s,'q13')?null:'Find the caravan court in the Shifting Wastes.';
      case 'sand_tombs':return quest('q13','Edran');
      case 'khal_palace':case 'arena_azram':
        return quest('q14','Edran')||(zone==='arena_azram'?fight('q15'):null);
      case 'cathedral1':return quest('q15','Edran');
      case 'cathedral_cinderwatch':return objective(s,'q16')?.next||null;
      case 'cathedral2':return done(s,'q16')||DATA.CAMPAIGN.bossDead(s,'empty_archangel')?null:'Free the three souls and defeat the Empty Archangel.';
      case 'cathedral_bastion':return earned(s,'q17')||[0,1,2].every(i=>DATA.CAMPAIGN.found(s,'cathedral2','sword_piece_'+i))?null:'Recover the hilt, edge and point of Seraneth’s sword before entering the Last Bastion.';
      default:return null;
    }
  }
  function restore(s){
    if(!s.flags.cathedralVersion){
      // Legacy campaigns had no named guard credit. Never undo a discovery.
      const book=(s.flags.campaign ||= {});
      const credit=(z,id)=>book['interact:'+z+':'+id]=1;
      const king=earned(s,'q17')||DATA.CAMPAIGN.bossDead(s,'malthoron');
      const archangel=king||earned(s,'q16')||DATA.CAMPAIGN.bossDead(s,'empty_archangel');
      const seals=[0,1,2];
      for(const i of seals){
        if(archangel)credit('cathedral1','trapped_soul_'+i);
        if(king){
          credit('cathedral2','quieting_seal_'+i);
          credit('cathedral2','sword_piece_'+i);
        }
      }
      if(DATA.CAMPAIGN.found(s,'cathedral1','trapped_soul_0'))credit('cathedral_cinderwatch','cinder_oath');
      if(king)credit('cathedral_bastion','bastion_oath');
      // Allocate anonymous kills to already opened seals first. Named kills
      // must never count a second time when a new campaign is reloaded.
      const sealed=i=>DATA.CAMPAIGN.found(s,'cathedral2','quieting_seal_'+i);
      const named=i=>'site:guard_quieting_seal_'+i+'_0';
      let kills=seals.some(i=>book[named(i)])?0:book['kill:cathedral2:choir_priest']||0;
      seals.sort((a,b)=>Number(sealed(b))-Number(sealed(a)));
      for(const i of seals){
        if(sealed(i)||kills>0)book[named(i)]=1;
        if(kills>0)kills--;
      }
      s.flags.cathedralVersion=1;
    }
    if(s.flags.roadVersion)return;
    // A completed interaction implies the encounter that now precedes it.
    const credit=id=>{
      if(alternate(s,id))return;
      if(groups[id])ids(id).forEach(k=>DATA.CAMPAIGN.markSite(s,'guard_'+k));
      else DATA.CAMPAIGN.markSite(s,'road_'+id);
    };
    if(s.quests.q11?.siteDestroyed||earned(s,'q11'))steps.q11.forEach(credit);
    if(DATA.CAMPAIGN.bossDead(s,'mire_mother')||earned(s,'q12'))credit('procession');
    if(DATA.CAMPAIGN.bossDead(s,'azram')||earned(s,'q15'))credit('audience');
    if(DATA.CAMPAIGN.found(s,'sand_tombs','imprisoned_scholar')||earned(s,'q14'))credit('prison');
    if(s.shrines.includes('underground_market')||DATA.CAMPAIGN.count(s,DATA.QUESTS.find(q=>q.id==='q13').objectives[0]))credit('caravan');
    for(const id of steps.q13)if(earned(s,'q13')||DATA.CAMPAIGN.found(s,'underground_market',id))credit(id);
    s.flags.roadVersion=1;
  }
  return {groups,ids,slain,cleared,alternate,objective,lock,restore,chapter,chapterSteps,chapels};
})();
// One description of the next playable action for offers, the journal, world pins and dialogue.
DATA.questGuide = function(state,q) {
  const st=state.quests[q.id], zone=DATA.ZONES[q.zone]?.name||"this region", giver=DATA.NPCS[q.giver].name;
  const site=id=>DATA.CAMPAIGN.site(state,id);
  const step=(next,target,details=[],zoneId=q.zone)=>({next,target,details,zone:zoneId});
  if(st?.state==="done")return step("Completed",null);
  const road=DATA.ROADS.objective(state,q.id);
  if(road){
    const details=q.id==='q16'?Object.entries(DATA.ROADS.chapels).map(([id,label])=>({
      label,done:site('road_'+id),target:'landmark:'+id,zone:road.zone
    })):[];
    return step(road.next,road.target,details,road.zone);
  }
  if(st?.state==="reward"){
    if(q.id==="q18")return step("Choose the fate of the Core at the throne.","core");
    if(q.id==="q17")return step("Carry all three Embershards through the passage at Malthoron’s throne.","story:hell_portal",[],"arena_malthoron");
    const home=DATA.NPCS[q.giver].home||DATA.ACTS.find(a=>a.zones.includes(q.zone))?.camp||"town";
    return step("Return to "+giver+" in "+DATA.ZONES[home].name+".","giver:"+q.giver,[],home);
  }
  if(DATA.QUEST_JOURNEYS[q.id]&&!DATA.legacyQuest(q,st)){
    switch(q.id){
      case "q1":{
        if(!site("bell_rung"))return step("Ring the watch bell beside the Ashen Fields road.","site:watch_bell");
        const killed=Array.from({length:6},(_,i)=>site("bell_risen_"+i)).filter(Boolean).length;
        return step("Hold the bell against the risen · "+killed+"/6","actor:bell");
      }
      case "q5":return step("Follow the red cloth to the heartwood and cut out the brass clasp.","site:heart_roots");
      case "opt_north_1":return site("shelter_ember")?step("Carry the ember up either ascent and light the summit waystone.","site:summit"):
        step("Take a live ember from the last pilgrim shelter on Shardpeak.","site:shelter");
      case "opt_marsh_1":return step("Follow the singing water to the Herald at the submerged shrine.","actor:shrine_herald");
      case "opt_desert_1":return step(site("quarry_left")||site("quarry_right")?"Strike the exposed captain at the crystal quarry.":
        "Ambush the quarry captain. Breaking either flank weakens its armor.","actor:quarry_captain");
    }
  }
  if(q.type==="kills")return step((q.id==="q7"?"Drive back eight attackers beyond Frosthaven's wall":"Defeat enemies in "+zone)+" · "+(st?.count||0)+"/"+q.target,"zone:"+q.zone);
  if(q.type==="rescue"){
    const safe=st?.rescued?.length??st?.count??0;
    if(safe>=q.target)return step("All three are safe. Report to "+giver+".","giver:"+q.giver,[],"frosthaven");
    return step("Free the three survivors in the mine refuges · "+safe+"/"+q.target,"survivor");
  }
  if(q.type==="beacons"){
    const risen=st?.trioSpawned;
    const sites=DATA.OATHSWORN.map(id=>{
      const guard=DATA.ENEMIES[id],beacon=guard.oathBeacon,site=DATA.OATH_SITES[beacon];
      const label=risen?guard.name.split(',')[0]+" · "+site:site;
      const done=risen?st.trioKilled?.includes(id):st?.destroyedBeaconIds?.includes(beacon);
      return {label,done:!!done,beacon,guard:id};
    });
    return risen?step("Defeat the Oathsworn at the three broken beacons · "+(st.trioKilled||[]).length+"/3","trio",sites):
      step("Shatter the beacons in the Fallen North · "+(st?.beacons||0)+"/3","beacon",sites);
  }
  if(q.type==="ritual")return st?.siteDestroyed?step("Defeat Vorthel in the flooded nave.","boss:choirmaster"):step("Shatter the ritual heart in the flooded nave.","boss:drowned_ritual");
  if(q.id==="q18"||q.id?.startsWith('opt_cinders_')){
    const foe=state.monsters?.find(m=>m.defId==="vethriss"&&m.encounter?.active&&!m.dead);
    const form=foe?.encounter.phase;
    const steps=["Watch the wounded woman’s shadow. Remember your promise.","The blade broke the disguise. Strike after the serpent lunges.","Evade the three rulers to expose the shadow."];
    const rows=DATA.CINDERS.rows(state,q.objectives);
    if(q.id==='q18')rows.push({label:steps[form]||'Confront the Veiled Lord',zone:'arena_vethriss',target:'boss:vethriss',done:DATA.CAMPAIGN.bossDead(state,'vethriss')});
    const next=q.id==='q18'&&foe?rows.at(-1):rows.find(o=>!o.done);
    if(!next)return step(q.optional?'Return to the Last Watchman in the Breach.':'Choose the fate of the Core.',q.optional?'giver:vael':'core',rows,q.optional?'hellgate':'arena_vethriss');
    if(q.optional&&DATA.CINDERS.lock(state,q.zone)){
      const main=DATA.questGuide(state,DATA.QUESTS.find(p=>p.id==='q18'));
      return {...step(main.next,main.target,rows,main.zone),prerequisite:"q18"};
    }
    return step(next.label+(foe?'':' · '+DATA.ZONES[next.zone].name),next.target,rows,next.zone);
  }
  if(q.objectives){
    const goals=DATA.CAMPAIGN.objectives(q), rows=[];
    const arena=DATA.BOSS_ARENAS[q.target]?.zone;
    const describe=o=>{
      const n=DATA.CAMPAIGN.count(state,o);
      const atArena=o.kind==="interact"&&arena&&DATA.STORY_OBJECTS[arena]?.some(prop=>prop.id===o.target);
      const cathedralBoss=o.kind==='kill'&&o.target===q.target&&DATA.BOSS_ARENAS[q.target]?.act===4;
      return {label:o.label+(o.count>1?" · "+n+"/"+o.count:""),done:n>=(o.count||1),target:o.kind+":"+o.target,zone:atArena||cathedralBoss?arena:o.zone};
    };
    let nearby;
    if(q.id==="q17"){
      rows.push(describe(goals[0]));
      for(const [i,room] of ["Choir of Silence","Sundered Armory","Chamber of Names"].entries()){
        const seal=describe(goals.find(o=>o.target==="quieting_seal_"+i)),piece=describe(goals.find(o=>o.target==="sword_piece_"+i));
        const guard='quieting_seal_'+i;
        let row;
        if(!DATA.ROADS.cleared(state,guard)){
          row={label:'Defeat the '+DATA.ROADS.groups[guard][3],done:false,target:'guards:'+guard,zone:q.zone};
        }else if(!seal.done)row={...seal,label:'Break the seal'};
        else row=piece.done?{...piece,label:'Recovered the '+['hilt','broken edge','point'][i]}:piece;
        row.label=room+' · '+row.label;
        rows.push(row);
        // Keep the pin on the local seal and fragment even if the player
        // started in a different chapel from the journal's reading order.
        const n=state.map?.id===q.zone&&state.map.cathedral?.rooms.find(n=>n.id==='ritual_'+i);
        if(rows[0].done&&!row.done&&n&&state.player&&Math.abs(state.player.x-n.x)<n.w/2&&Math.abs(state.player.y-n.y)<n.h/2)nearby=row;
      }
      rows.push(describe(goals.find(o=>o.target==='bastion_oath')),describe(goals.find(o=>o.target===q.target)));
    }else{
      // A shard or map can be taken only after its guardian dies.
      if(["q12","q15"].includes(q.id))goals.splice(1,0,goals.pop());
      rows.push(...goals.map(describe));
    }
    const next=nearby||rows.find(r=>!r.done);
    const memory=DATA.ZONES[next?.zone];
    if(next&&memory?.memoryQuest&&q.optional&&DATA.ROADS.lock(state,next.zone)){
      const main=DATA.QUESTS.find(p=>p.id===memory.memoryQuest);
      const guide=DATA.questGuide(state,main);
      return {...step(guide.next,guide.target,rows,guide.zone),prerequisite:main.id};
    }
    if(memory?.gateHint&&state.map?.id===memory.memoryParent)
      return step(memory.gateHint,'zone:'+next.zone,rows,next.zone);
    if(next&&['interact:cinder_oath','interact:bastion_oath'].includes(next.target)){
      const stages=DATA.ROADS.chapterSteps(state,next.target==='interact:cinder_oath'?'cinder':'bastion');
      rows.splice(rows.indexOf(next),0,...stages);
      const group=stages.find(r=>!r.done);
      if(group)return step(DATA.ZONES[group.zone].name+' · '+group.label,group.target,rows,group.zone);
    }
    if(next?.target.startsWith("quest:")){
      const prerequisite=DATA.QUESTS.find(p=>p.id===next.target.slice(6)),guide=DATA.questGuide(state,prerequisite);
      return {...step(prerequisite.name+" · "+guide.next,guide.target,rows,guide.zone),prerequisite:prerequisite.id};
    }
    const dest=next?.zone||q.zone;
    return step(next?next.label+" · "+DATA.ZONES[dest].name:"Report to "+giver+".",next?.target||"giver:"+q.giver,rows,dest);
  }
  return step("Defeat "+(DATA.ENEMIES[q.target]?.name||q.name)+" in "+zone+".","boss:"+q.target);
};

// Stable zone keys let an old campaign acquire these stories without migrating its quests.
// Each ferry manifest, instrument pair and witness belongs to the current difficulty.
DATA.REGIONS = {
  2:{
    title:'The last ferry', home:'marshcamp', tint:'#82dbbd', art:'bell',
    guide:['oris','I can’t see the banks in this fog. Ring the bell at the landing and keep it sounding until I get there.'],
    rule:'Hold the circle against two waves. Save Nell to sail under the monastery after visiting the hamlet. Each survivor cuts damage taken in the marsh by 3%, including in boss fights.',
    sites:{
      weeping_marsh:{art:'passenger_nell',name:'Nell, the net maker',rooms:['landing'],dock:[9.5,16.5],resident:6,
        waves:[['drowned_dead','marsh_wretch','marsh_wretch'],['marsh_wretch','drowned_dead','marsh_serpent','marsh_wretch']],
        warning:'Watch both banks. A serpent follows the second group.',
        lines:[['Nell','I tied a rope round my waist when the singing started. Will you give me a hand with the knot?'],
          ['Nell','That rope’s a handrail now. Runs all the way from the bell to the bottom step.']]},
      drowned_crypt:{art:'passenger_dain',name:'Dain, the mason',rooms:['landing'],dock:[14.5,21.5],resident:3,
        waves:[['drowned_dead','silent_cultist','drowned_dead'],['drowned_dead','song_thrall']],
        warning:'Three knocks, then two. A singer is hiding behind the last of the drowned.',
        lines:[['Dain','Hear that knocking? Three of us went under the floor. I’ve been answering both of them all night.'],
          ['Dain','The two from under the stones made it. You’ll know them by the way they knock.']]},
      hollow_reeds:{art:'passenger_ada',name:'Ada, the midwife',rooms:['landing'],dock:[23.5,17.5],resident:7,
        waves:[['marsh_wretch','marsh_serpent'],['marsh_wretch','song_thrall','marsh_wretch']],
        warning:'The serpent strikes first. Listen for the singer in the reeds.',
        lines:[['Ada','When the baby cried, I stopped hearing the Choir. He’s asleep now. Please, keep that bell ringing.'],
          ['Ada','His mother named him Reed. He’s got a good pair of lungs. The whole landing knows it.']]},
      spawn_pools:{art:'passenger_pell',name:'Pell, the boatwright',rooms:['landing'],dock:[27.5,21.5],resident:4,
        waves:[['marsh_larvae','marsh_larvae','marsh_larvae','marsh_larvae'],['marsh_larvae','bog_bloat','marsh_larvae']],
        warning:'Cut through the swarm, then step back when the bloat swells.',
        lines:[['Pell','I plugged the holes with my coat. Whatever’s down there just pulled a sleeve through.'],
          ['Pell','I’ve put a second skin on the ferry. Let them try to bite through that.']]},
      ritual_site:{art:'passenger_rue',name:'Rue, the former singer',rooms:['landing'],dock:[18.5,24.5],resident:6,
        waves:[['drowned_dead','song_thrall'],['drowned_dead','silent_cultist','bog_bloat']],
        warning:'Silence the singers. Keep clear of the bloat when it falls.',
        lines:[['Rue','I used to lead the hymn. When the others went quiet, I could still hear my part.'],
          ['Rue','Oris asked me to sing at supper. I got through half a verse. He finished it with me.']]}
    }
  },
  3:{
    title:'The sun road', home:'khalcamp', tint:'#f3c477', art:'orrery',
    guide:['edran','Look for the survey rings. Set each dial to the mark in its window. The old roads still open in daylight.'],
    rule:'Match the three dials to open a shortcut and earn 3% more damage across the desert. Cross for a reward. In the palace, a hidden stair opens after your first crossing.',
    sites:{
      desert_wastes:{name:'The water carriers',rooms:['survey','caravan'],
        lines:[['edran','That blue line is a canal. I thought the workers carried water to the palace. They were draining the villages.']]},
      underground_market:{name:'The night market',rooms:['survey','bazaar'],
        lines:[['edran','The price of a name, right here on a bill of sale. Two measures of drinking water.']]},
      sand_tombs:{name:'The prisoner’s measure',rooms:['survey','burial'],
        lines:[['Ilyan','Those scratches in the brass? One for each day they kept me here. Then I ran out of room.']]},
      shard_flats:{name:'The glass cutters',rooms:['survey','basin'],
        lines:[['edran','Those dark lenses kept the glare out of the cutters’ eyes. Someone took them all off at once.']]},
      tomb_sanctum:{name:'The royal accountant',rooms:['survey','procession'],
        lines:[['edran','One column for the years taken from the workers. One for the years added to the king. The totals agree.']]},
      khal_palace:{name:'The king’s table',rooms:['survey','avenue'],
        lines:[['edran','He could have sent the water back with one turn of this wheel. Look how close it was to his chair.']]}
    }
  },
  4:{
    title:'A name of their own', tint:'#b4b9ff', art:'mirror',
    guide:['narrator','Two looking glasses hold the same life. Listen to both and you can give that life a name again.'],
    rule:'Hear both sides of a life and take a vow. Jory and Fen can lead the lost through the houses and barracks. Your vows last throughout the Cathedral and both boss fights.',
    sites:{
      cathedral1:{name:'Nessa, the chorister',rooms:['nave','witness'],
        lines:[['Nessa','I can sing every part of the requiem. I can’t remember who taught it to me.'],
          ['Nessa','My sister made up a rude verse. I laughed so hard they threw us out of church. I remember her now.']]},
      cathedral_cinderwatch:{name:'Jory, the lamplighter',rooms:['approach','witness'],
        lines:[['Jory','Every lamp in the street went dark at once. I had one match left and a long way home.'],
          ['Jory','I lit the lamp outside our house. All night, strangers kept knocking. We let every one of them in.']]},
      cathedral_bastion:{name:'Fen, the cook',rooms:['memory','witness'],
        lines:[['Fen','The captain ordered supper for eighty. By sunset I had twelve bowls to wash.'],
          ['Fen','I found the children under the stairs by the smell of the soup. They’d taken the whole pot down there.']]},
      cathedral2:{name:'Elian, the page',rooms:['ritual_0','witness'],
        lines:[['Elian','The king asked me to copy out a letter from his son. By morning I could do the handwriting perfectly.'],
          ['Elian','I left a blot beside the signature. I hoped the king would see it and know he was being lied to.']]}
    }
  }
};
// Residents share animation rigs. Their voices and experiences belong to the
// people in those places. The second version follows a specific rescue or road.
// A trade or animation rig isn't a speaker. The two Maras, two Dains and
// two Jorys are different people. Keep their names on screen and use
// separate recording keys. Generic NPC lines remain available on old maps.
DATA.RESIDENT_DIALOGUE = {
  resident_town_7:{
    speaker:'Iona', greet:['There’s room on this bench.','We walked here with just this blanket.'],
    talk:[{q:'Where are you from?',a:'A little place on the river. I’d tell you the name, but people here only know it as the ford.'}]
  },
  resident_town_8:{
    speaker:'Tamsin', greet:['Pip says he’s on watch. I’m watching Pip.','Do ghosts know when you’re pretending to sleep?'],
    talk:[{q:'Who’s that you’re holding?',a:'That’s Bess. I made her a coat out of my mitten. I’ve still got one for when it snows.'}]
  },
  resident_town_9:{
    speaker:'Jory the apprentice', greet:['Mind the tongs. Still hot.','Korrin’s letting me work the bellows today.'],
    talk:[{q:'Busy at the forge?',a:'All week I made nails for coffins. Today I’m making hinges for somebody’s front door. Feels good.'}]
  },
  resident_town_10:{
    speaker:'Rafe', greet:['Off watch till dusk. Finally.','If you hear the bell, fetch me.'],
    talk:[{q:'How’s the watch?',a:'Brom counts the graves. I count the men on the wall. So far we’ve both got the same numbers we started with.'}]
  },
  resident_town_11:{
    speaker:'Merrit', greet:['Caught a boot this morning. Almost got the pair.','You can smell the rain on the river.'],
    talk:[{q:'How’s the fishing?',a:'Used to be eels as thick as my arm. Now I haul up empty lines. Something down there knows how to untie a knot.'}]
  },
  resident_frosthaven_4:{
    speaker:'Elin', greet:['Come warm your hands, dear.','Would you mind the end of my blanket?'],
    talk:[{q:'Where are you from?',a:'See that chimney beyond the wall? That was my house. On a clear day I can still see my washing on the line.'}]
  },
  resident_frosthaven_5:{
    speaker:'Nils', greet:['Just getting the feeling back in my toes.','Need a hand with that pack?'],
    talk:[{q:'How did you get here?',a:'I followed the wagon tracks. Every time I lost them in the snow, I’d find another horseshoe print.'}]
  },
  resident_frosthaven_6:{
    speaker:'Mira', greet:['I’m saving this spot for my dad.','Is it snowing on the other side of the wall too?'],
    talk:[{q:'What’s in your mittens?',a:'Two hot stones. Dad warms them by the fire before he goes on watch. This one’s still a little bit warm.'}]
  },
  resident_frosthaven_7:{
    speaker:'Torvald', greet:['Shut that gate tight behind you.','Give us a minute. My beard’s frozen to my collar.'],
    talk:[{q:'How’s the watch?',a:'At night the dead give the old password. We change it every morning. By sundown they know the new one.'}]
  },
  resident_frosthaven_8:{
    speaker:'Asta', greet:['See that steam? That was a whole bucket of snow.','Keep clear of the sparks.'],
    talk:[{q:'Busy at the forge?',a:'Hewn makes the blades. I make the hinges. Guess which one the captain wants replaced first when the dead start pushing.'}]
  },
  resident_marshcamp_1:{
    speaker:'Greywater Smith', greet:['Got something that needs an edge?','Oil your steel. The marsh air eats through it.'],
    talk:[
      {q:'How’s trade?',a:'I used to make fishhooks by the hundred. Now half the landing wants iron rings to tie themselves to at night.'},
      {q:'Where’s the altar?',a:'Look for the anvil by the forge. You can work your glyphs there. Keep them dry.'}
    ]
  },
  resident_marshcamp_2:{
    speaker:'Greywater Quartermaster', greet:['Dry scrolls, fresh draughts. Come in.','One moment. I’m counting the bottles.'],
    talk:[
      {q:'What have you got?',a:'Healing draughts, aether, and scrolls. Take a scroll of passage with you. You can’t always count on the ferry.'},
      {q:'How’s trade?',a:'Most people pay me in fish. My wife says if I bring home one more eel, I’m sleeping out on the dock.'}
    ]
  },
  resident_khalcamp_1:{
    speaker:'Expedition Smith', greet:['Sand in the hinges again?','Let’s see what you’re carrying.'],
    talk:[
      {q:'How’s trade?',a:'Every time the ground shakes, somebody breaks a pick. I’ve got work enough for three smiths.'},
      {q:'Where’s the altar?',a:'At the forge. Brush the grit out of the grooves before you set your glyphs down.'}
    ]
  },
  resident_khalcamp_2:{
    speaker:'Expedition Quartermaster', greet:['Water’s rationed. Draughts are for sale.','Tell me what you need for the dig.'],
    talk:[
      {q:'What have you got?',a:'Healing and aether draughts, scrolls of passage and insight. I keep the scrolls in waxed cloth. The sand gets into everything.'},
      {q:'How’s trade?',a:'Good, if the expedition ever pays me. The archivist offered me a coin from a kingdom that’s been buried for three hundred years.'}
    ]
  },
  resident_hellgate_1:{
    speaker:'Breach Smith', greet:['Plenty of heat for the forge down here.','I’ve got steel. Have you got coin?'],
    talk:[
      {q:'How’s trade?',a:'The watch brings me scrap off the battlefield. Some of it’s still hot enough to hammer when it gets here.'},
      {q:'Where’s the altar?',a:'By the forge. Make good use of it. You’ll want every glyph you can fit before you cross that gate.'}
    ]
  },
  resident_hellgate_2:{
    speaker:'Breach Quartermaster', greet:['Last supply post before the ash fields.','Check your belt before you leave.'],
    talk:[
      {q:'What have you got?',a:'Draughts and scrolls. If you go out there, carry a scroll of passage. I like seeing my customers again.'},
      {q:'How’s trade?',a:'I keep a tally of the bottles I sell. When someone brings an empty one back, I get to cross a name off my list.'}
    ]
  },
  resident_hellgate_3:{
    speaker:'Garran', greet:['Another pair of hands. Good.','Keep your back to the wall.'],
    talk:[{q:'How’s the watch?',a:'I’ve patched this shield so often there’s nothing left of the first one. Still got my arm, though.'}]
  },
  resident_hellgate_4:{
    speaker:'Siv', greet:['Hear that? Rams on the move.','Stay down if you see sparks on the ridge.'],
    talk:[{q:'How’s the watch?',a:'The Legion and the Brood are fighting over that engine. As long as they’re busy with each other, we’ve got a chance.'}]
  },
  resident_hellgate_5:{
    speaker:'Mara of the Breach', greet:['Soup’s nearly ready.','Here. Sit where the ash won’t blow in.'],
    talk:[{q:'Who are you cooking for?',a:'Anyone who comes in off the wall. I learned to keep the pot warm. Sometimes the last one takes a while.'}]
  },
  resident_hellgate_6:{
    speaker:'Dain the forge hand', greet:['Hot iron coming through!','Let me set these down.'],
    talk:[{q:'Busy at the forge?',a:'See those teeth on the gate? I made the bottom row. Took me two tries to get them to close together.'}]
  },
  resident_hellgate_7:{
    speaker:'Oren', greet:['A little slower, friend. Let me catch my breath.','I still know the road home.'],
    talk:[{q:'Where are you from?',a:'Frosthaven. I used to curse the snow every morning. What I wouldn’t give to feel it on my face again.'}]
  }
};

DATA.RESIDENT_TALES = {
  resident_marshcamp_3:{
    speaker:'narrator',site:'weeping_marsh',q:'What are you writing?',
    before:[DATA.DIALOGUE.sella,'Sella turns the sailcloth over. One line, written dozens of times. “My name is Sella. My sister’s name is Nell.”'],
    after:['Sella dips a new pen in the inkpot and writes.','Sella pushes the ferry book across the table. Under her sister’s name, in a different hand, you read, “I’m here. You can stop writing now.”']
  },
  resident_marshcamp_4:{
    speaker:'Brann',site:'drowned_crypt',q:'What happened to your line?',
    before:['Keep off that line. It goes all the way under the chapel.','Someone’s tapping on the other end. Three taps, then two. I’ve been tapping back.'],
    after:['Got my line back. Look at the state of it.','Dain came by with three good hooks and a length of silk. Said the feel of me tapping at this end kept him awake.']
  },
  resident_marshcamp_5:{
    speaker:'dreams',site:'spawn_pools',q:'Are you building a boat?',
    before:['Watch your feet. I’ve sorted those nails.','A little one. Pell said he’d show me how to bend the ribs. He went to the pools for wood and left me with the nails.'],
    after:['Pell let me paint the eyes!','We finished it! She’s got eyes on both sides so she can see through the fog. She sailed straight to Pell.']
  },
  resident_marshcamp_6:{
    speaker:'fear',site:'hollow_reeds',q:'Who’s the blanket for?',
    before:['Hold this corner for me.','There’s a baby out in the reeds. I know he must be cold. I ought to be worried about him. I just feel empty.'],
    after:['Shh. He’s just gone to sleep.','The baby took my finger. I was frightened I’d wake him if I moved. Frightened! I stood there smiling like a fool.']
  },
  resident_marshcamp_7:{
    speaker:'Tovan',site:'ritual_site',q:'Do you know the hymn?',
    before:['A copper if you can finish this tune.','We sang it at my wedding. I can get as far as the bit about the willow tree. Rue always took the high part after that.'],
    after:['Keep your copper. I’ve got it now.','Rue sang the missing verse at supper. My wife was laughing by the second line. We’d sung a drinking song at our wedding.']
  },
  resident_khalcamp_3:{
    speaker:'Hadi',site:'desert_wastes',q:'How deep is the dig?',
    before:['Pass the bucket along, will you?','Six men standing on each other’s shoulders. We’ve uncovered a canal, lined with blue tiles. Now if only we knew which way the water went.'],
    after:['Look down there. Water!','Six men deep, and we’ve hit water. That channel you found runs all the way to the villages. We can get it flowing again.']
  },
  resident_khalcamp_4:{
    speaker:'Zara',site:'underground_market',q:'Can you read those marks?',
    before:['Careful with the paper. It’s older than the camp.','That’s the price of barley. Then dates, then salt. But this last column lists people’s names. What were they selling?'],
    after:['I found the buyers’ copies.','I can read it now. They sold their names for water. Children’s names went cheap. I’d like to stop translating for today.']
  },
  resident_khalcamp_5:{
    speaker:'Imren',site:'shard_flats',q:'Why the dark glass?',
    before:['Heading to the quarry? Take these.','You can see the seam through smoked glass. The cutters wore these day and night. Then the orders suddenly stopped.'],
    after:['I’ve been cleaning the lenses you found.','It cuts the glare. I fitted these for the cutters myself. Their names are still here, inside the frames. Give me a moment, would you?']
  },
  resident_khalcamp_6:{
    speaker:'Samir',site:'khal_palace',q:'What can you see from here?',
    before:['Stand a little to the left. There.','See that glint above the palace? The sentries flash their orders down to the gate. For a year now, just one word. Wait.'],
    after:['I saw your signal from the palace.','For a moment every mirror on the road caught the light. Even the one on my shield. First new orders I’ve had in a year.']
  },
  resident_khalcamp_7:{
    speaker:'Laleh',site:'tomb_sanctum',q:'What game is this?',
    before:['You can be the king. You’ll need both hands.','You take a stone from everyone who passes. My brother found the rules on a wall in the tomb. I don’t like being the king.'],
    after:['We changed the rules.','We found out the stones were years. So when the king gets to ten, he has to give them all back. You should see how fast I can run now.']
  }
};

// Only the latest applicable conversation leads. Earlier historical topics
// stay available, including testimony needed by a quest in progress.
DATA.CAMP_NEWS = {
  bryn:[
    {when:'homecoming',greet:'Halla’s right there by the fire. I’ve checked twice already.',q:'Did you keep the wagon book?',a:'It’s back on the shelf. She put her name in first. Then we sat here till dawn, filling in the rest.'},
    {when:'ending',greet:'Five carts still out there. I haven’t given up on them.',q:'Where do we start looking?',a:'At the waystone. Open the Lost Atlas. Bring me a full set of field notes and I’ll have a route we can put into a driver’s hands.'},
    {when:'q9',greet:'I’m keeping Halla’s place by the fire.',q:'Why send six carts?',a:'We needed every seat for the wounded. We only had five carts, so Halla built a sixth out of my field kitchen. That’s the one you brought back.'},
    {when:'q8',greet:'I keep counting heads. All three are here.',q:'How are the survivors?',a:'Two of them slept right through the supper bell. Halvar sat up all night, watching the road to the temple.'}
  ],
  oris:[
    {when:'q12',greet:'I’ve put my brother’s name on the stern.',q:'What did you call him?',a:'Little Tom. Six foot four in his stocking feet. Once, when the ice was thick, he carried this boat halfway home.'},
    {when:'weeping_marsh',greet:'Nell’s home. I can take the boat down the old channel again.',q:'Where does the channel go?',a:'Under the monastery. Head back to Nell’s bell in the marsh. I can slip you past the cantors on the next tide.'}
  ],
  edran:[
    {when:'q17',greet:'I went back to the bakery. There’s only a bare wall now.',q:'Did you hear Talla again?',a:'No. I sat outside on the step until it got dark. I can still remember her laugh. That much of her is mine.'},
    {when:'q16',greet:'I wrote her name down before I went to sleep.',q:'Who was Talla?',a:'My best friend. We ate the heels of the loaves before her father could sell them. I thought I was the only one left who knew that.'},
    {when:'q14',greet:'Ilyan’s asleep on top of his notes. I’ve left him there.',q:'How did he survive?',a:'He kept an account of each day. Every morning he would start a fresh page and put his name at the top.'}
  ]
};
DATA.conversation = (npc,state) => {
  const art=npc.spriteOpts?.npcArt, tale=DATA.RESIDENT_TALES[art], flags=state.flags||{};
  const local=DATA.RESIDENT_DIALOGUE[art];
  if(local&&!npc.ferryId)return {...npc.def,...local};
  if(tale&&!npc.ferryId){
    const [greeting,a]=flags.regions?.[tale.site]?.done?tale.after:tale.before;
    const {speaker,q}=tale;
    return {...npc.def,greet:[greeting],speaker,talk:[...(DATA.STORY_TOPICS[art]||[]),{speaker,q,a,silent:speaker==='narrator'}]};
  }
  const homecoming=state.npcs?.some(n=>n.id==='halla');
  const news=DATA.CAMP_NEWS[npc.id]?.find(({when})=>when==='homecoming'?homecoming:when==='ending'?flags.ending:
    state.quests?.[when]?.state==='done'||flags.regions?.[when]?.done);
  // The world changes before the player collects the reward. A player can
  // even rescue everyone before asking Bryn about the missing miners.
  const happened=when=>when==='homecoming'?homecoming:
    when==='beacons'?state.quests?.q8b?.trioSpawned:
    ['reward','done'].includes(state.quests?.[when]?.state)||
    when==='q8'&&state.quests?.q8?.rescued?.length>=3;
  const talk=(npc.def.talk||[]).filter(t=>!t.until||!happened(t.until))
    .map(t=>t.after&&happened(t.after.when)?{...t,a:t.after.a}:t);
  if(npc.id==='sera'&&DATA.HUNT.endings[flags.ending]?.line)
    return {...npc.def,greet:[DATA.HUNT.endings[flags.ending].line],talk};
  if(npc.id==='freed'&&happened('q8b'))return {...npc.def,greet:[npc.def.greet[0]],talk};
  if(!news)return {...npc.def,talk};
  return {...npc.def,greet:[news.greet],talk:[{q:news.q,a:news.a},...talk]};
};

DATA.ATLAS_GUIDE = ['Bryn','Halla’s still out there with our wounded. We’ve had sightings as far as the quarry. Mark the roads that still join up. I’ll see that a copy of your map gets to every gate.'];

// Bryn answers the first expedition to bring back all fifteen field notes.
// Keep a neutral lead for heroes whose ending predates the choice record.
DATA.ATLAS_LETTER = {
  destroy:'The sky tore again last night. One beast got through before the tear closed. We lost a good dog. The rest of the watch came home.',
  seal:'Another letter from the vault. They want more guards. Edran swears he never signed it. This morning, I got better news.',
  give:'Seraneth stood by the gate all night. Snow settled on her open eyes. At first light she raised one hand and pointed up the road. So I went to look.',
  legacy:'I sent a copy of your chart to every guardhouse. Last night the south watch spotted a light on the pass.',
  wagon:'At dawn a wagon came through the gate. The driver had your map on her knees. She asked me for a pen.',
  name:'It was Halla. I showed her the old ledger, and she wrote her name back in.'
};

// A field note for the first fully marked chart of each place, retained in the Atlas.
DATA.ATLAS_ENTRIES = {
  north_wild:['The smoke trail', 'Smoke rises from the old watch post again. Someone has stacked a week’s worth of split wood by the door.'],
  mines:['The copper line', 'A white ribbon runs along the tunnel at waist height. Even in the dark, a hand can follow it out.'],
  shardpeak_shrine:['The pass of bells', 'Little bells hang from the guide rope. In a whiteout, each answers the one below it.'],
  weeping_marsh:['The lantern islands', 'Each landing keeps a light for the next. From the hill you can see the whole river bend.'],
  drowned_crypt:['The lower cistern', 'The monks’ old flood marks are still legible. Today the water fell below the lowest one.'],
  hollow_reeds:['The reed beds', 'A child has cut a whistle from a reed. Three wrong notes, a pause, and then three more.'],
  desert_wastes:['The drowned road', 'Water has found the old canal. The first boat to reach the desert carries apple trees.'],
  sand_tombs:['The unsealed stairs', 'Someone has propped the prison door open with the bronze head of a king.'],
  shard_flats:['The dawn line', 'At sunrise the cutters turn a hundred mirrors east. The light reaches the bottom of the quarry.'],
  cathedral1:['The singers’ walk', 'The choir stalls are full of sleeping travelers. The night porter knows them all by name.'],
  cathedral_cinderwatch:['The lamp district', 'From the street, every window seems to hold a star. Inside, each one is a candle on a saucer.'],
  cathedral_bastion:['The supper path', 'Twelve bowls on a table made from an old gate. A thirteenth waits by the fire.'],
  ash_wastes:['The charcoal road', 'The first green shoot on the plain has a little fence around it. There are fresh footprints on both sides.'],
  cinder_bastion:['The broken foundry', 'They’ve taken down the furnace doors. A smith is hammering the hinges into horseshoes.'],
  mask_court:['The open theatre', 'For the first time the actor steps out without a mask. For a long moment the audience simply looks at him.']
};
DATA.CATHEDRAL_WHISPERS = {nave:'Three voices echo in the chapels.',bastion:'Our watch never ended. Find the town that burned.',karrhal:'The mountain remembers a sword breaking.',cinderwatch:'They took our names to the market square.'};
