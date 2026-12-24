"""Create the explicit audio assignments from the reviewed skill identity list.

The shipped catalog is standalone: audio never reads or depends on SkillVFX.
"""
from pathlib import Path
import json
import re

ROOT = Path(__file__).resolve().parents[1]
rows = re.search(r'const assignments=`(.*?)`;', (ROOT/'js/skill_vfx.js').read_text(encoding='utf-8'), re.S)[1].strip().splitlines()
families = {
 'steel': ['cloth', 'blade', 'steel', 'cloth', None],
 'fire': ['cloth', 'ember', 'fire', 'ember', 'fire'],
 'frost': ['cloth', 'ice', 'frost', 'ice', 'wind'],
 'storm': ['cloth', 'spark', 'spark', 'wind', 'wind'],
 'bone': ['bone', 'bone', 'bone', 'bone', None],
 'hex': ['shadow', 'hex', 'hex', 'breath', 'hex'],
 'poison': ['cloth', 'rot', 'rot', 'rot', 'wind'],
 'shadow': ['cloth', 'shadow', 'blood', 'shadow', 'wind'],
 'earth': ['roots', 'stone', 'stone', 'stone', 'wind'],
 'blood': ['cloth', 'blade', 'blood', 'breath', None],
 'nature': ['roots', 'growl', 'blood', 'roots', None],
 'bow': ['draw', 'bow', 'arrow', 'cloth', 'draw'],
 'trap': ['latch', 'latch', 'steel', 'latch', None],
 'warcry': ['breath', 'howl', 'shield', 'breath', None],
 'banner': ['cloth', 'chain', 'shield', 'cloth', None],
 'shield': ['cloth', 'shield', 'shield', 'chain', None],
 'chain': ['chain', 'chain', 'steel', 'chain', None],
}
special = {
 'arrow':'bow', 'volley':'bow', 'draw':'bow', 'ricochet':'bow', 'skewer':'bow', 'rain':'bow',
 'shout':'warcry', 'fear':'warcry', 'roar':'warcry', 'howl':'warcry', 'muster':'warcry',
 'banner':'banner', 'standard':'banner', 'parry':'shield', 'bulwark':'shield', 'bash':'shield',
 'grapple':'chain', 'barbed':'trap', 'tripwire':'trap', 'dragnet':'trap', 'caltrop':'trap',
 'frosttrap':'frost', 'powder':'fire', 'claw':'fire', 'skeleton':'bone', 'mage':'poison',
 'fangform':'nature', 'bearform':'nature', 'stoneform':'earth', 'apexform':'fire',
 'wolf':'nature', 'boar':'earth', 'bear':'nature', 'hawk':'storm', 'devour':'bone',
 'packsacrifice':'blood', 'sacrifice':'fire', 'corpse':'poison', 'stance':'blood',
}
heavy = {'finish','execute','roar','fissure','leap','meteor','inferno','glacier','overload','golem','muster','sacrifice','corpse','outbreak','rain','powder','hemorrhage','bear','quake','tempest','stoneform','apexform'}
special.update(umbral='steel', dusk='steel', flurry='steel', deathblow='steel')
heavy.add('deathblow')
# First layer and optional detail for the actual release and contact, then
# playback speed. Each row describes the action, independent of catalog order.
# A thrown trap clicks when set. Its ice or powder is heard only when sprung.
IDENTITY = {
    'slash':       ('blade',         'steel',          1.04),
    'finish':      ('blade+cloth',   'steel+blood',     .83),
    'parry':       ('shield+chain',  'steel+shield',   1.12),
    'stance':      ('breath+chain',  'blood',           .95),
    'bulwark':     ('chain+shield',  'shield',          .78),
    'execute':     ('blade+breath',  'blood+steel',     .81),
    'charge':      ('wind+chain',    'shield+blood',    .92),
    'grapple':     ('chain+latch',   'steel+chain',    1.07),
    'axe':         ('blade+wind',    'steel+roots',     .88),
    'fissure':     ('stone+roots',   'stone+thunder',   .89),
    'bash':        ('shield+cloth',  'shield+blood',    .91),
    'leap':        ('wind+cloth',    'stone+shield',    .86),
    'shout':       ('howl+chain',    'shield',         1.09),
    'fear':        ('howl+hex',      'hex+breath',      .86),
    'banner':      ('cloth+chain',   'roots',           .97),
    'roar':        ('howl+thunder',  'stone+shield',    .79),
    'standard':    ('chain+cloth',   'shield+roots',    .83),
    'ember':       ('ember',         'fire',           1.16),
    'cinders':     ('ember+spark',   'fire+spark',     1.28),
    'wall':        ('fire+wind',     'fire',            .95),
    'meteor':      ('wind+ember',    'thunder+fire',    .87),
    'pyre':        ('ember+breath',  'fire+stone',      .91),
    'inferno':     ('fire+thunder',  'fire+ember',      .79),
    'shard':       ('ice',           'frost',          1.19),
    'nova':        ('frost+wind',    'ice+stone',       .92),
    'lance':       ('ice+blade',     'frost+arrow',    1.05),
    'frostchain':  ('ice+chain',     'frost+ice',      1.12),
    'rimeward':    ('frost+shield',  'ice+shield',      .94),
    'glacier':     ('frost+stone',   'stone+frost',     .76),
    'sparks':      ('spark',         'spark+thunder',  1.24),
    'stormward':   ('chain+spark',   'spark+shield',    .94),
    'lightning':   ('spark+wind',    'spark+thunder',  1.09),
    'orb':         ('wind+spark',    'spark',           .86),
    'arcblink':    ('shadow+spark',  'spark+wind',     1.18),
    'static':      ('spark+chain',   'spark+ice',       .97),
    'overload':    ('thunder+spark', 'spark+thunder',   .78),
    'skeleton':    ('bone+stone',    'steel+bone',     1.07),
    'reaper':      ('bone+shadow',   'blade+bone',      .85),
    'rend':        ('hex+wind',      'shadow+blood',   1.12),
    'knell':       ('chain+hex',     'hex+thunder',     .74),
    'mage':        ('bone+rot',      'rot+bone',        .95),
    'golem':       ('bone+stone',    'stone+bone',      .72),
    'bonearmor':   ('bone+chain',    'bone+shield',    1.13),
    'bonespear':   ('blade+bone',    'bone+arrow',     1.17),
    'muster':      ('howl+bone',     'bone+steel',      .91),
    'sacrifice':   ('fire+bone',     'fire+blood',      .86),
    'frailty':     ('hex+breath',    'hex',           1.04),
    'wither':      ('hex+rot',       'rot+hex',         .88),
    'doom':        ('hex+chain',     'thunder+hex',     .81),
    'beckon':      ('shadow+hex',    'hex+growl',       .97),
    'siphon':      ('hex+wind',      'hex+blood',       .93),
    'reap':        ('blade+hex',     'blood+hex',       .88),
    'venom':       ('rot+wind',      'rot',           1.21),
    'seed':        ('rot+roots',     'rot+blood',       .96),
    'miasma':      ('wind+rot',      'rot+wind',        .89),
    'devour':      ('blood+bone',    'bone+rot',        .82),
    'corpse':      ('blood+rot',     'rot+bone',        .81),
    'cadaver':     ('wind+bone',     'bone+blood',      .94),
    'outbreak':    ('rot+hex',       'rot+thunder',     .77),
    'arrow':       ('bow',           'arrow',         1.02),
    'volley':      ('bow+wind',      'arrow',         1.14),
    'draw':        ('bow',           'arrow+blood',     .86),
    'ricochet':    ('bow',           'arrow+steel',    1.18),
    'rain':        ('bow+wind',      'arrow+wind',      .91),
    'barbed':      ('latch',         'steel+chain',    1.04),
    'frosttrap':   ('latch+ice',     'frost+chain',     .96),
    'dragnet':     ('cloth+chain',   'chain+latch',    1.09),
    'caltrop':     ('chain+latch',   'steel+arrow',    1.25),
    'powder':      ('latch+cloth',   'fire+thunder',    .84),
    'blink':       ('shadow+cloth',  'blood+blade',    1.15),
    'umbral':      ('blade+shadow',  'arrow+steel',    1.28),
    'dusk':        ('blade+wind',    'steel+shadow',    .96),
    'mark':        ('shadow+hex',    'blood+thunder',   .85),
    'flurry':      ('blade+cloth',   'steel',          1.36),
    'deathblow':   ('blade+breath',  'blood+steel',     .76),
    'wolf':        ('growl+roots',   'blood+growl',    1.24),
    'boar':        ('growl+stone',   'blood+roots',     .92),
    'hawk':        ('wind+cloth',    'blade+cloth',    1.34),
    'bear':        ('growl+roots',   'blood+stone',     .74),
    'howl':        ('growl+howl',    'growl',         1.09),
    'ent':         ('roots+stone',   'roots+blood',     .76),
    'totem':       ('roots+spark',   'spark',          1.03),
    'cyclone':     ('wind',          'wind+spark',      .98),
    'quake':       ('stone+thunder', 'stone+roots',     .76),
    'tempest':     ('wind+thunder',  'spark+thunder',   .89),
    'fangform':    ('growl+bone',    'blood+blade',    1.21),
    'bearform':    ('growl+bone',    'blood+roots',     .78),
    'stoneform':   ('stone+roots',   'stone+blood',     .81),
    'rabies':      ('growl+rot',     'rot+blood',      1.14),
    'claw':        ('blade+ember',   'fire+blood',     1.08),
    'apexform':    ('growl+fire',    'fire+stone',      .76),
}
COMPANY = {
    'recruit_shieldguard': ('chain+shield', 'shield+steel', .97),
    'recruit_bowman': ('draw+cloth', 'arrow', 1.05),
    'recruit_standard_bearer': ('cloth+chain', 'roots', .88),
    'coordinated_assault': ('howl+shield', 'steel+blood', 1.03),
    'field_orders': ('breath+chain', 'shield', 1.18),
}
catalog = {}
audible_passives = {'emberwitch_0_2','emberwitch_1_2','gravebinder_0_3','gravebinder_1_4','gravebinder_1_6','kinship','primal_surge'}
company_families = {'recruit_shieldguard':'shield', 'recruit_bowman':'bow', 'recruit_standard_bearer':'banner', 'coordinated_assault':'warcry', 'field_orders':'warcry'}
for row in rows:
    sid, material, motif = row.split()
    passive = motif.startswith('passive:')
    trigger = motif.split(':')[1] if passive and sid in audible_passives else None
    family = special.get(motif, 'steel' if material == 'gold' else material)
    family = company_families.get(sid, family)
    if passive:
        release, impact, rate = *families[family][1:3], 1
    elif sid in COMPANY:
        release, impact, rate = COMPANY[sid]
    else:
        release, impact, rate = IDENTITY[motif]
    if sid == 'ground_fissure':
        release, impact, rate = 'roots+stone', 'stone+roots', .96
    release, _, accent = release.partition('+')
    impact, _, contact = impact.partition('+')
    catalog[sid] = dict(family=family, motif=motif, weight=1.2 if motif in heavy else .82 if passive else 1,
                        rate=rate, release=release, accent=accent or None, impact=impact,
                        contact=contact or None, passive=passive, trigger=trigger)
catalog['basic'] = dict(family='steel', motif='slash', weight=.86, rate=1, release='blade', accent=None,
                        impact='steel', contact=None, passive=False, trigger=None)
text = "/* Recorded skill audio identities; generated by tools/create_skill_audio_catalog.py. */\n'use strict';\nconst SkillAudioCatalog = (() => {\n"
text += '  const families = '+json.dumps(families, separators=(',', ':'))+';\n'
text += '  const recipes = '+json.dumps(catalog, indent=2)+';\n'
text += '  for(const row of Object.values(recipes))Object.freeze(row);\n  for(const row of Object.values(families))Object.freeze(row);\n  return Object.freeze({recipes:Object.freeze(recipes),families:Object.freeze(families)});\n})();\n'
(ROOT/'js/skill_audio_catalog.js').write_text(text, encoding='utf-8')
print('Wrote',len(catalog),'explicit sound assignments')
