"""Edit the credited CC0 recordings into indexed UI and world banks.

Run fetch_skill_audio.py first. Uses the same cut, level and fade pipeline as
the combat editor. No audio is synthesized. Only the final mono PCM and indexes
are fetched by the client.
"""
import hashlib
import json

from build_skill_audio import RATE, ROOT, RECIPES, balance, mix, creature as c, impact as i, rpg as r, np, sf

DEST = ROOT / 'assets' / 'sound-effects' / 'foley'
OUT_RATE = 24000
# Each tuple is (take count, maximum seconds, target RMS dBFS, layers).
# Reuse the physical sound of an object in different contexts, for example the
# snap of a latch in both a trap and a crossbow. These are source layers only.
def layers(texture):
    return RECIPES[texture][1]


UI = {
    'press': (2, .104, -32, [c('lock_02|misc_01', .87, 1.34, 5200), r('bookPlace3', .55, 1.38, 2500)]),
    'tab': (2, .146, -33, [r('bookFlip3|bookFlip2', .77, 1.69, 5500), c('item_wood_02', .5, 1.65, 3600, .016)]),
    'confirm': (2, .218, -29, [r('metalLatch', .85, 1.02, 4400), c('lock_01|lock_03', 1, 1.33, 5100, .034),
                               c('item_misc_05', .27, 1.3, 6100, .041)]),
    'close': (2, .192, -31, [r('bookClose', .82, .92, 3800), r('dropLeather|cloth2', .6, 1.41, 2300)]),
}

WORLD = {
    # Different footfalls and traces of equipment at the actual plant marker.
    'stoneStep': (4, .256, -35, [r('footstep00|footstep04|footstep05|footstep09', .92, .95, 5600),
                                 i('footstep_concrete', .47, .88, 3000), r('clothBelt2|beltHandle1', .13, 1.26, 4800, .029)]),
    'snowStep': (4, .313, -36, [i('footstep_snow', .93, .82, 5800), r('footstep02|footstep03|footstep07|footstep08', .57, .91, 1950),
                                c('book_03|book_04', .17, 1.34, 6500, .04)]),
    'iceStep': (3, .252, -36, [r('footstep06|footstep04|footstep09', .83, 1.09, 4100), i('footstep_snow', .35, 1.24, 6700),
                               c('item_stone_04|item_stone_02|item_misc_02', .3, 1.16, 7600, .03)]),
    'grassStep': (3, .29, -36, [i('footstep_grass', .66, .77, 3900), r('footstep02|footstep05|footstep08', .7, .92, 2100),
                                r('bookFlip2|bookFlip3|bookFlip1', .36, 1.07, 5700, .025)]),
    'sandStep': (3, .292, -37, [r('footstep01|footstep06|footstep08', .65, .9, 1800),
                               i('footstep_snow', .58, .74, 3500, .009), r('handleSmallLeather|handleSmallLeather2', .37, .97, 4400, .042)]),
    'ashStep': (3, .291, -36, [r('footstep08|footstep01|footstep05', .72, .8, 2400), c('stones_01|stones_04|stones_03', .3, 1.57, 5300, .011),
                               i('footstep_grass', .61, .68, 2800)]),
    'woodStep': (4, .267, -36, [i('footstep_wood', .81, .84, 3400), r('footstep07|footstep00|footstep02|footstep01', .6, .94, 4000),
                                c('wood_02|wood_03', .22, .7, 3200, .026)]),
    'mudStep': (3, .297, -36, [r('footstep05|footstep06|footstep03', .84, .83, 2400), i('footstep_grass', .57, .72, 2100),
                               c('creature_slime_04|creature_slime_02|creature_slime_03', .44, 1.35, 3900, .021)]),
    'gravelStep': (3, .263, -36, [r('footstep08|footstep02|footstep09', .85, .87, 3800),
                                  c('stones_01|stones_03|stones_04', .42, 1.48, 4400, .014)]),
    'pawStep': (3, .234, -37, [i('footstep_carpet', .8, .83, 1950), c('item_wood_03|item_wood_02|item_wood_01', .33, 1.42, 3800, .018),
                               r('cloth2|cloth3|cloth4', .63, 1.66, 2700, .005)]),

    'jump': (2, .278, -32, [r('cloth2|cloth3', .8, 1.17, 3500), r('footstep02|footstep06', .68, 1.2, 2300),
                              r('beltHandle1|beltHandle2', .41, 1.13, 4700, .053)]),
    'land': (2, .38, -29, [i('impactSoft_heavy', .94, .78, 1450), r('dropLeather', .86, 1.12, 2500),
                             r('clothBelt2|clothBelt', .67, 1.03, 4200, .068), c('chain_02|chain_03', .21, 1.13, 4100, .081)]),
    'swing': (3, .35, -29, layers('blade')),
    'kick': (2, .214, -31, [r('cloth2|cloth3', .9, 1.59, 3100), c('spell_fire_07', .41, 1.9, 2900)]),
    'hit': (3, .336, -25, layers('blood')),
    'crit': (3, .53, -22, [*layers('blood'), c('wood_04', .92, .78, 6900, .011),
                            i('impactSoft_heavy', 1, .7, 1300, .022), c('metal_01|blade_02|blade_01', .59, .92, 5700, .041)]),
    'blockWood': (2, .42, -26, [i('impactPlank_medium', .92, .72, 2700), c('wood_04|wood_05', .8, .88, 5600),
                                  r('clothBelt2|cloth2', .75, 1.1, 2300, .036)]),
    'block': (3, .489, -25, layers('shield')),
    'bow': (3, .412, -28, layers('bow')),
    'arrowHit': (3, .305, -26, layers('arrow')),
    'playerHurt': (3, .404, -24, [i('impactPunch_heavy', .95, .86, 1800), r('cloth3|cloth2|dropLeather', .8, 1.3, 3100),
                                  c('chain_03|chain_01|chain_02', .43, 1.1, 4500, .018), c('creature_hurt_01|creature_hurt_02|creature_hurt_01', .37, 1.1, 2400, .018)]),
    'evade': (2, .34, -30, [r('cloth3|cloth2', .87, 1.15, 2900), r('clothBelt2|beltHandle1', .34, 1.22, 4700, .02)]),
    'chargeUp': (2, .56, -28, [r('clothBelt|clothBelt2', .48, .89, 5000), c('spell_fire_07', .88, .87, 3200, 0, True),
                               c('creature_roar_01|creature_monster_04', .45, .72, 2300, .024)]),
    'slam': (3, .78, -24, layers('stone')),
    'roar': (2, .98, -26, layers('howl')),
    'firebolt': (2, .534, -28, layers('ember')),
    'frost': (2, .46, -28, layers('ice')),
    'zap': (3, .342, -28, layers('spark')),
    'blast': (2, .91, -24, [*layers('fire'), c('wood_04', .81, .71, 5300), i('impactPlank_medium', 1, .51, 1500, .029)]),
    'curse': (2, .883, -28, layers('hex')),
    'venom': (3, .42, -28, [c('creature_slime_02|creature_slime_03|creature_slime_04', .86, 1.14, 2700),
                              c('spell_fire_07', .86, 1.39, 3800, .03), c('creature_misc_06', .61, .88, 6800, .06)]),
    'fireHit': (2, .59, -26, layers('fire')),
    'iceHit': (2, .52, -27, layers('frost')),
    'poisonHit': (2, .47, -28, layers('rot')),
    'shadowHit': (2, .53, -27, [*layers('shadow'), c('misc_02', .86, .88, 2100)]),
    'stormHit': (2, .66, -26, [*layers('spark'), c('wood_04', .97, .65, 5300), i('impactPunch_heavy', 1, .61, 2000),
                                 c('spell_fire_07', .83, .67, 2400, .021), i('impactSoft_heavy', .84, .53, 850, .048)]),

    # Calls open cleanly to leave a gap for the first attack. The creature's
    # fall has a different shape from the alert, with late skitter/settle.
    'vox_bone': (2, .593, -29, [*layers('bone'), c('chain_02|chain_03', .58, .7, 5200, .073)]),
    'vox_beast': (3, .713, -28, layers('growl')),
    'vox_human': (2, .462, -29, [c('creature_hurt_02|creature_hurt_01', .92, 1.08, 3600), r('drawKnife1|drawKnife2', .4, 1.1, 4800, .058)]),
    'vox_brute': (2, .766, -27, [c('creature_roar_03|creature_roar_01', .96, .78, 3700), c('creature_hurt_01|creature_hurt_02', .61, .65, 2300)]),
    'vox_metal': (2, .643, -29, [c('metal_02|metal_03', .84, .7, 4300), c('chain_01|chain_03', .73, .71, 5200),
                                  r('metalLatch', .84, .58, 4000, .187)]),
    'vox_insect': (3, .431, -31, [c('creature_monster_01|creature_monster_02|creature_misc_02', .9, 1.28, 6200),
                                   c('creature_monster_02|creature_monster_01', .74, 1.43, 6300, .101),
                                   c('creature_misc_07|creature_misc_06', .52, 1.5, 7100, .21)]),
    'vox_spirit': (2, .77, -30, [c('creature_die_01', .69, 1.33, 4400, 0, True),
                                   c('spell_02', .69, 1.15, 3300), c('creature_misc_07|creature_misc_06', .44, .54, 4400, .112)]),
    'vox_ooze': (2, .57, -30, [c('creature_slime_01|creature_slime_02', .82, .69, 4200),
                                 c('creature_slime_03|creature_slime_04', .73, 1.17, 4500, .18)]),
    'vox_wood': (2, .72, -29, [c('wood_04|wood_05', .81, .47, 3700), c('creature_roar_01|creature_roar_03', .71, .63, 3100, .041),
                                 c('wood_02|wood_03', .51, .42, 3300, .136)]),
    'vox_boss': (2, 1.545, -24, [c('creature_roar_03|creature_roar_02', 1, .63, 3500), c('creature_monster_03|creature_monster_04', .89, .52, 2600),
                                  c('creature_roar_01', .54, .75, 1800, .129), i('impactSoft_heavy', .65, .44, 900)]),
    'die_bone': (3, .79, -28, [*layers('bone'), c('item_wood_03|item_wood_02|item_wood_01', .88, .76, 3900, .113),
                               c('stones_03|stones_01|stones_02', .83, 1.16, 4900, .173), c('wood_03', .43, .75, 2700, .32)]),
    'die_flesh': (3, .695, -28, [c('creature_hurt_01|creature_hurt_02|creature_misc_05', .64, .81, 2400),
                                 r('dropLeather|cloth3|cloth2', .92, .79, 2600, .118), i('impactSoft_heavy', 1, .74, 1700, .16),
                                 c('misc_02', .93, .75, 2600, .169)]),
    'die_brute': (2, .953, -27, [c('creature_roar_01|creature_roar_03', .78, .71, 3200), c('misc_02', .95, .61, 1900, .169),
                                 i('impactPlank_medium', 1, .65, 1700, .191), c('stones_02|stones_03', .45, .85, 3700, .246)]),
    'die_beast': (2, .754, -28, [c('creature_monster_04|creature_roar_02', .74, 1.33, 3000), i('impactPunch_heavy', .86, .77, 2200, .16),
                                 r('dropLeather|cloth2', .92, .88, 2600, .148)]),
    'die_metal': (2, .879, -28, [c('metal_01|metal_03', .85, .76, 4800), r('metalPot3|metalPot1', .74, .69, 4600, .071),
                                 i('impactPlate_heavy', .91, .61, 3200, .147), c('chain_03|chain_02', .6, .86, 4600, .215)]),
    'die_insect': (2, .467, -29, [c('item_wood_03|wood_04', .78, .89, 4700), c('creature_slime_01|creature_slime_04', 1, 1.17, 5800, .018),
                                  c('creature_monster_01|creature_monster_02', .61, .77, 3700, .109)]),
    'die_spirit': (2, .94, -28, [c('creature_die_01', .84, .91, 3200), c('spell_02', .53, .74, 4300, .039),
                                 c('item_misc_06|item_misc_05', .32, .73, 4100, .171)]),
    'die_ooze': (2, .714, -28, [c('creature_slime_04|creature_slime_01', .91, .57, 4900), i('impactSoft_heavy', .87, .73, 1400, .04),
                                  c('creature_slime_03|creature_slime_02', .73, 1.12, 5600, .122),
                                  c('creature_slime_02|creature_slime_04', .55, 1.29, 5100, .234)]),
    'die_wood': (2, .855, -27, [*layers('roots'), i('impactPlank_medium', .94, .48, 2000, .143),
                                  c('wood_02|wood_03', .85, .66, 4300, .232), c('item_wood_03|item_wood_02', .63, .77, 5200, .354)]),
    'die_stone': (2, .842, -27, [*layers('stone'), c('stones_01|stones_03', .84, .67, 4300, .126),
                                   c('stones_02|stones_04', .6, .93, 4700, .275)]),
    'die_boss': (1, 1.76, -23, [c('creature_roar_03', .81, .59, 2900), c('creature_die_01', .74, .72, 3900, .036),
                                c('misc_02', 1, .51, 2700, .311), c('stones_03', .88, .56, 4300, .332),
                                i('impactSoft_heavy', 1, .43, 1100, .318), r('clothBelt', .58, .72, 3500, .461)]),

    # Pouches, coins, glass, paper, fittings. These play at the action, e.g.
    # picking up a flask has no pouring sound and a socket isn't a forge.
    'dialogue': (2, .32, -35, [r('bookFlip3|bookFlip2', .82, 1.08, 4900), r('cloth2|cloth3', .46, 1.24, 2300)]),
    'potion': (2, .77, -27, [c('misc_01', .91, 1.03, 4200), i('impactGlass_light', .48, .89, 7200, .023),
                             c('creature_slime_02|creature_slime_03', .56, .9, 2700, .074),
                             i('impactGlass_heavy', .49, .62, 2100, .175), i('impactGlass_medium', .33, .58, 2400, .295),
                             c('creature_slime_04', .34, 1.21, 3100, .283)]),
    'potionMana': (2, .798, -28, [c('misc_01', .86, 1.12, 4300), i('impactGlass_light', .55, 1.21, 7200, .013),
                                  c('creature_slime_03|creature_slime_02', .67, 1.26, 3200, .068),
                                  i('impactGlass_heavy', .47, .81, 2300, .164), c('item_misc_06', .31, .92, 6900, .204)]),
    'drop': (2, .321, -32, [r('dropLeather', .95, 1, 3400), c('wood_02|wood_03', .58, 1.04, 4700, .027)]),
    'dropWood': (2, .362, -31, [c('wood_03|wood_02', .87, .94, 4600), r('dropLeather', .92, 1.2, 2500),
                                  c('item_wood_01|item_wood_03', .68, 1.08, 4900, .086)]),
    'dropMetal': (2, .417, -31, [c('metal_01|metal_03', .79, 1.07, 5900), r('dropLeather', .94, 1.2, 2700),
                                 c('chain_01|chain_02', .53, 1.17, 5000, .071)]),
    'dropGlass': (2, .356, -32, [r('dropLeather', .89, 1.19, 3000), i('impactGlass_light', .49, 1.04, 5900, .051),
                                 c('item_gem_01|item_gem_03', .69, .83, 5600, .102)]),
    'dropRare': (1, .954, -26, [r('dropLeather', .72, .89, 3200), c('item_misc_05', .56, .89, 6200, .035),
                                i('impactMining', .55, 1.12, 5300, .033), i('impactBell_heavy', .35, 1.49, 4400, .058),
                                c('item_gem_04', .42, 1, 5400, .087)]),
    'dropUnique': (1, 1.68, -23, [c('metal_01', .65, .84, 4700), c('misc_02', 1, .74, 2600),
                                  i('impactBell_heavy', .68, .8, 4000, .032), c('spell_fire_07', .46, .8, 3500, .016, True),
                                  c('item_misc_06', .61, .7, 6300, .129), i('impactMining', .67, .86, 5000, .164),
                                  c('item_coins_04', .26, 1.23, 5700, .208)]),
    'goldDrop': (2, .411, -34, [c('item_coins_02|item_coins_03', .92, 1.17, 6500), r('footstep01|footstep06', .46, 1.38, 3200)]),
    'coin': (3, .398, -30, [r('handleCoins2|handleCoins|beltHandle2', .82, 1.18, 7400), c('item_coins_01|item_coins_02|item_coins_03', .47, 1.11, 5700, .009),
                            r('handleSmallLeather', .68, 1.2, 2700, .026)]),
    'pickup': (2, .295, -31, [r('handleSmallLeather|handleSmallLeather2', .94, 1.09, 3900), r('beltHandle2|beltHandle1', .47, 1.19, 5200, .023)]),
    'woodPickup': (2, .32, -31, [r('handleSmallLeather|handleSmallLeather2', .92, 1.1, 3100),
                                    c('item_wood_03|item_wood_01', .78, .94, 4300, .034)]),
    'gearPickup': (2, .32, -31, [r('handleSmallLeather2|handleSmallLeather', .91, 1.18, 4100), c('chain_01|chain_02', .58, 1.22, 5700, .024)]),
    'flask': (2, .296, -31, [r('handleSmallLeather|handleSmallLeather2', .87, 1.24, 3600), i('impactGlass_medium', .31, 1.17, 6200, .024),
                              c('item_gem_03|item_gem_01', .52, 1.13, 6200, .043)]),
    'gem': (2, .31, -31, [c('item_gem_01|item_gem_03', .69, 1.1, 5300), c('item_misc_05', .49, 1.17, 6900, .017),
                          r('handleSmallLeather2', .57, 1.18, 3000, .029)]),
    'equipBlade': (2, .52, -28, [r('drawKnife1|drawKnife2', .91, .89, 5700), c('blade_02|blade_01', .74, 1, 6700, .029),
                                  r('metalLatch', .62, .93, 5400, .198)]),
    'equipWood': (2, .421, -28, [r('handleSmallLeather2|handleSmallLeather', .8, .92, 3400), c('wood_03|wood_02', .76, .72, 3200, .045),
                                 r('beltHandle1|beltHandle2', .35, .89, 4700, .08)]),
    'equipArmor': (2, .538, -28, [r('clothBelt2|clothBelt', .73, .99, 5100), c('metal_03|metal_02', .65, .72, 4600),
                                  r('metalLatch', .79, .86, 4100, .161), r('cloth2', .53, 1.12, 2700, .073)]),
    'equipLeather': (2, .452, -29, [r('cloth2|dropLeather', .9, .93, 3300), r('beltHandle1|beltHandle2', .57, 1.08, 5400, .032),
                                    c('lock_02', .6, .88, 4600, .172)]),
    'socket': (1, .5, -28, [c('item_gem_02', .92, .9, 5900), c('lock_02', .83, 1.05, 4400, .031),
                             c('item_misc_06', .52, 1.26, 6500, .067), i('impactMining', .34, 1.51, 6100, .029)]),
    'identify': (1, .662, -29, [r('bookFlip2', .82, 1.1, 5500), c('item_misc_05', .51, .84, 6700, .082),
                                i('impactMining', .29, 1.23, 5100, .12)]),
    'buy': (1, .561, -29, [c('item_coins_02', .71, 1.03, 6400), r('handleCoins2', .69, .91, 6200, .043),
                           r('bookPlace2', .76, .94, 3100, .146)]),
    'sell': (1, .48, -29, [r('bookPlace3', .82, .92, 3200), c('item_coins_01', .74, 1.11, 5600, .049),
                           r('handleCoins2', .69, 1.06, 6200, .132)]),
    'error': (1, .268, -29, [r('doorClose_4', .72, 1.09, 1900), c('misc_01', .95, .77, 2500),
                             c('misc_01', .84, .69, 2300, .091)]),

    'chest': (2, .918, -27, [c('lock_02|lock_01', .94, .99, 6300), r('doorOpen_2|doorOpen_1', 1, 1.11, 4500, .061),
                              r('metalLatch', .65, .77, 4900, .105), c('wood_03|wood_02', .75, .68, 3100, .405)]),
    'storage': (1, .606, -29, [r('metalLatch', .89, .85, 4700), r('doorOpen_1', .81, 1.19, 4000, .054),
                                c('chain_02', .46, .93, 4900, .108)]),
    'forgeTools': (1, .454, -30, [c('metal_02', .82, 1.11, 4600), r('dropLeather', .71, .92, 2400), c('chain_02', .32, .91, 4900, .07)]),
    'forge': (1, .95, -25, [i('impactMining', 1, .68, 6900), c('metal_01', .86, .93, 6200), i('impactPlate_medium', .49, .83, 4900),
                             r('metalPot3', .31, 1.25, 6200), i('impactMetal_light', .33, .82, 6200, .012),
                             c('spell_fire_05', .15, 1.43, 5900, .118)]),
    'barrel': (2, .625, -27, [r('chop', .95, .79, 4100), c('wood_04|wood_01', .83, .9, 6300, .009),
                              i('impactPlank_medium', .85, .71, 3500), c('item_wood_01|item_wood_03', .67, .73, 3800, .082),
                              c('chain_01|chain_03', .38, .99, 4500, .11)]),
    'crate': (2, .54, -28, [c('wood_04|wood_01', .91, .81, 4900), r('chop', .81, 1.07, 5400, .013),
                             c('wood_03|wood_02', .7, .79, 3900, .056), c('item_wood_03|item_wood_01', .76, 1.03, 5300, .097)]),
    'propStone': (2, .702, -27, [c('stones_03|stones_02', .81, .91, 4900), i('impactPlank_medium', .76, .72, 3100),
                                  c('item_stone_01|stones_04', .68, .82, 4000, .051)]),
    'propCeramic': (2, .676, -27, [r('chop', .72, 1.34, 6900), c('item_misc_02|item_misc_01', .91, .78, 6600, .022),
                                    c('item_gem_04', .68, 1.04, 6100, .046), c('stones_01|stones_03', .78, .94, 5300, .061),
                                    r('metalPot1', .43, 1.34, 6200, .024)]),
    'propIce': (2, .621, -27, [*layers('frost'), c('item_misc_05', .43, 1.22, 8200, .113)]),
    'search': (2, .525, -31, [c('book_03|book_04', .66, 1.28, 4100), r('dropLeather|cloth2', .72, 1.07, 3500, .043),
                               c('stones_01|stones_04', .46, .87, 4000, .147)]),
    'caravan': (1, .561, -30, [c('wood_03', .69, .79, 3400), r('clothBelt2', .79, .94, 4700), r('bookFlip2', .5, 1.31, 4400, .125)]),

    'portal': (1, .806, -27, [c('spell_fire_07', .94, .76, 4200, 0, True), c('spell_02', .51, .81, 4500, .09),
                              c('creature_die_01', .35, 1.48, 3400, .101)]),
    'shrine': (1, 1.42, -27, [c('stones_02', .43, .69, 3800), i('impactBell_heavy', .55, .68, 4200, .171),
                               c('spell_fire_07', .61, .54, 2900, .019, True), c('item_misc_06', .37, .72, 5300, .34)]),
    'heal': (1, .93, -29, [c('spell_fire_07', .87, .8, 2400, 0, True), c('item_misc_05', .46, .77, 5800, .061),
                           i('impactBell_heavy', .46, 1.25, 3600, .117)]),
    'skillup': (1, .758, -27, [r('bookOpen', .74, .91, 4100), c('book_01', .54, 1.42, 4500, .031),
                                c('item_misc_05', .42, 1.1, 6000, .092), i('impactMining', .41, 1.29, 5400, .115)]),
    'levelup': (1, 1.706, -23, [c('spell_01', .85, .94, 4100), i('impactSoft_heavy', .76, .55, 900),
                                 c('spell_fire_07', .76, .72, 4200), c('spell_fire_06', .27, .8, 5800, .038),
                                 i('impactBell_heavy', .78, 1.18, 4400, .187), i('impactMining', .68, 1.12, 6700, .196),
                                 c('item_misc_06', .46, .74, 6100, .246)]),
    'quest': (1, .648, -30, [r('bookOpen', .77, .8, 3300), r('bookFlip2', .87, 1.04, 5200, .087),
                             c('lock_02', .57, 1.07, 4400, .231)]),
    'watchBell': (1, 1.98, -26, [c('metal_01', .61, .89, 5500), i('impactBell_heavy', .77, .74, 4100),
                                 i('impactMining', .87, .47, 5100), i('impactPlate_heavy', .38, 1.04, 4600)]),
    'cryptBell': (1, 2.33, -27, [i('impactPlate_medium', .67, .57, 2700), i('impactBell_heavy', .82, .43, 2700),
                                 i('impactMining', .58, .42, 3200), c('creature_die_01', .25, .57, 2300, .111)]),
    'reedChorus': (1, 1.31, -29, [c('creature_monster_04', .68, .81, 2700, 0, True), c('creature_die_01', .72, .78, 3300),
                                  c('creature_die_01', .47, .69, 2800, .108), c('spell_fire_01', .29, .73, 2400, .047, True)]),

    # Shared story and scene details. Long movements are scheduled from these
    # short cuts and the regular world materials by the cinematic audio bus.
    'paper': (2, .415, -32, [r('bookFlip2|bookFlip3', .91, .93, 5700), c('book_01|book_03', .39, 1.32, 5300, .017)]),
    'quill': (1, .286, -34, [r('bookFlip3', .83, .93, 6500), c('creature_misc_06', .47, 1.2, 5600, .013)]),
    'timber': (2, .323, -29, [c('wood_03|wood_02', .8, .74, 4200), r('chop', .74, .81, 3400)]),
    'ratchet': (2, .377, -30, [c('stones_02|stones_04', .78, .71, 4300), c('lock_01|lock_02', .53, .76, 3700, .045),
                                 r('metalLatch', .75, .83, 3600, .097)]),
    'gate': (1, 1.54, -27, [r('doorOpen_2', .93, .62, 4200), c('metal_02', .74, .45, 3500, .031),
                            c('chain_03', .53, .73, 4900, .166), c('misc_02', .8, .53, 1900, .783)]),
    'chains': (2, .538, -30, layers('chain')),
    'wind': (1, 1.72, -32, [r('cloth3', .56, .25, 1900), c('spell_fire_07', .76, .36, 2300, 0, True),
                             c('spell_fire_02', .26, .36, 1700, .086)]),
    'water': (1, 1.28, -31, [c('creature_slime_02', .65, .52, 2100), c('creature_slime_04', .54, .61, 2500, .029),
                              c('spell_fire_01', .4, .69, 2400, .101), c('creature_slime_03', .46, .62, 2800, .31)]),
    'flames': (1, 1.46, -30, [c('spell_fire_03', .85, .95, 4700), c('spell_fire_05', .67, .82, 4100, .07),
                               c('wood_04', .15, 1.39, 3400, .317)]),
    'rumble': (1, 1.58, -28, layers('thunder')),
}

# The hurt is followed by a body landing, then a buckle and settling links.
# It is one stoppable recording so a respawn can fade every layer together.
DEATH = [c('creature_hurt_02', .75, .86, 3300), r('cloth3', .71, .81, 2400, .012),
         r('clothBelt2', .36, .77, 4700, .143), r('dropLeather', .8, .72, 3000, .348),
         c('misc_02', 1, .71, 2400, .381), i('impactSoft_heavy', .96, .52, 1200, .379),
         i('impactPlate_medium', .55, .77, 3200, .395), c('chain_03', .53, .68, 5100, .446),
         c('metal_03', .43, .72, 4100, .484), c('lock_02', .28, .83, 3800, .725)]


def cut(layers, take, duration, db):
    out, _ = mix(layers, take, duration, duration > .68)
    # Pad before low-pass filtering so no transient wraps around into the tail.
    pad = 441
    out = np.pad(out, pad)
    hz = np.fft.rfftfreq(len(out), 1 / RATE)
    out = np.fft.irfft(np.fft.rfft(out) / (1 + (hz / 9200) ** 20), len(out))[pad:-pad]
    out = np.interp(np.arange(0, len(out), RATE / OUT_RATE), np.arange(len(out)), out)
    out[:24] *= np.linspace(0, 1, 24)
    out[-48:] *= np.linspace(1, 0, 48)
    return balance(out, db, .46 if db > -30 else .26)


def build():
    DEST.mkdir(parents=True, exist_ok=True)
    ledger = json.loads((DEST.parent / 'skills' / 'sources.json').read_text())
    for name, expected in ledger['archives'].items():
        archive = ROOT / 'tmp' / 'skill_audio_sources' / (name + '.zip')
        assert hashlib.sha256(archive.read_bytes()).hexdigest() == expected
    for bank, cues in [('interface', UI), ('world', WORLD)]:
        samples, index, position = [], {}, 0
        for name, (count, duration, db, parts) in cues.items():
            index[name] = []
            for take in range(count):
                audio = cut(parts, take, duration, db)
                assert np.isfinite(audio).all() and .024 < max(abs(audio)) < .48, name
                index[name].append([position / OUT_RATE, len(audio) / OUT_RATE])
                silence = np.zeros(round(.008 * OUT_RATE))
                samples.extend([audio, silence])
                position += len(audio) + len(silence)
        sf.write(DEST / (bank + '.wav'), np.concatenate(samples), OUT_RATE, subtype='PCM_16')
        (DEST / (bank + '.json')).write_text(json.dumps(index, separators=(',', ':')) + '\n', encoding='utf8')
        print(bank, len(cues), 'cues,', sum(map(len, index.values())), 'takes,', position * 2, 'PCM bytes')
    death, _ = mix(DEATH, 0, 1.65, room=True)
    sf.write(DEST.parent / 'playerDeath.wav', balance(death, -16, .82), RATE, subtype='PCM_16')


if __name__ == '__main__':
    build()
