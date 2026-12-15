"""Offline cast and acting notes. The game only sees speaker, caption and MP3.

Character design follows the resident, traveler, passenger and hero art briefs.
The audition is a separate synthetic reference. Reuse it across all the scenes,
town conversations, battles and recordings of a hero, even as emotions change.
"""
import re

# Some actors use different labels on screen and in the saved NPC data.
# Two impostors borrow the Warden's voice. Their performance and space change.
ALIASES = {
    "Bryn": "bryn", "Iven": "opening_iven", "Mara": "opening_mara",
    "The Last Watchman": "vael", "Edran Vael": "edran", "Seraneth": "sera",
    "Seraneth, Wounded": "sera", "The Empty Archangel": "sera", "empty_archangel": "sera",
    "Mire Mother": "mire_mother", "Oris": "oris", "Korvath": "korvath",
    "Malthoron": "malthoron", "Vethriss": "vethriss", "Azram": "azram",
    "First Oathsworn": "barb_axe", "surv_miner": "freed",  # Halvar, before and after the rescue
}

# Stable audition seeds, vocal characteristics and natural delivery.
CAST = {
    "hero_vanguard": (16101, "Adult American man around forty with a warm deep baritone, a hint of gravel, soldier at rest, speaking quietly and naturally"),
    "hero_emberwitch": (18102, "Female voice in her late twenties, English accent, quick to smile, strong, gentle but a little mischievous, quietly curious"),
    "hero_gravebinder": (77103, "British male actor about sixty years old. A very low, quietly menacing, world weary, gravelly voice with the manner of an old scholar. Slow, gentle, a touch of dry humour"),
    "hero_wildkeeper": (41104, "A man in his late thirties, a gentle, warm, measured, natural British male voice, an outdoorsman talking quietly to a friend, soft deep baritone"),
    "hero_veilranger": (4105, "Young woman. A slightly rough, low smoky alto with a hint of an Irish lilt, wary and quietly amused"),
    "narrator": (4106, "A natural English storyteller in her fifties, an expressive warm and clear speaking voice. Rich, soft and low, precise consonants, British"),
    "sera": (107, "Mature woman, elegant luminous alto, precise English, calm regal authority with an undercurrent of sorrow"),
    "bryn": (3108, "Middle aged male soldier, low slightly hoarse voice, warm and weary, northern English, quietly protective"),
    "opening_mara": (1109, "A woman in her mid thirties, a soft northern English accent, warm husky voice with a strong protective streak"),
    "opening_iven": (1110, "A man in his late twenties, a soft northern English accent with a gentle light tenor, breathing heavily after a long journey"),
    "The Rimebound Captain": (111, "Older man, very low gravelly military command voice, stern British English, implacable, clipped enunciation"),
    "korvath": (1112, "A roaring older man, gravelly low masculine voice with the authority of a battle hardened commander, British English"),
    "barb_axe": (2113, "Middle aged man, coarse ringing baritone, hardened guard, northern English accent, projects with force"),
    "barb_pole": (1114, "Older man with a powerful weathered ringing tenor, English, confident soldier with a reckless streak"),
    "barb_sword": (2115, "Adult woman with a powerful rough low alto and a Scottish burr, menacingly casual"),
    "halla": (1116, "Woman in her sixties, weathered and warm, low husky voice, soft Irish lilt, down to earth and kind"),
    "hewn": (28117, "Strong older man, deep husky male voice, gruff, unhurried, dry humor, northern England"),
    "wenna": (79118, "Friendly British woman in her early forties, a rich and resonant speaking voice, dry wit, a broad northern English accent, quite matter of fact"),
    "freed": (3119, "Old retired man, a rough elderly voice, deep and a little tired, calm and kindly"),
    "surv_woman": (44121, "Frightened young woman, quiet and earnest, a little nervous, clear American English"),
    "surv_watch": (44122, "Experienced soldier, adult male, weary and injured, American English, low and hoarse but brave"),
    "surv_elder": (47123, "A very old man, eighty years old, a tired thin elderly voice, speaks very slowly"),
    "oris": (10124, "A very old man, speaking in a low soft baritone. A gentle rough Irish accent, slow, very tired and sad"),
    "A drowned man": (12125, "A man in his thirties with a quiet hoarse, weak breathless voice, distinctly American, a whisper"),
    "mire_mother": (3126, "Older woman. Low rich female voice, a slow chilling whisper, mysteriously comforting"),
    "anwen": (21127, "Young woman with a soft breathy female voice, a gentle English accent. Almost whispering, timid, fragile"),
    "Ilyan": (4128, "Young British man in his early twenties, soft male voice, clear and youthful, curious and thoughtful"),
    "edran": (1129, "A gentle older man, slightly weathered mid register, soft British English accent, thoughtful, sincere and warm"),
    "azram": (130, "Older man, stately sonorous bass, precise English, grand slow vowels with the imperious pride of an ancient king"),
    "Talla": (1131, "A quiet English girl aged nine, sweet and soft with a youthful natural voice, shy and wistful, ordinary speaking volume"),
    "Bastion sentry": (1132, "Adult woman with a clear faintly hoarse voice, exhausted soldier, English, urgently confiding a secret"),
    "Keeper of Karrhal": (133, "Old man, low stony rasp, slow solemn English speech, fading and distant"),
    "malthoron": (1134, "Heartbroken mature man with a powerful resonant bass. Deep male voice, slow cadence, speaking with difficulty"),
    "vael": (13135, "A woman, fifty years old, clear confident female voice, strong husky lower register, American, a weary officer commanding the watch"),
    "vethriss": (136, "Adult man, silky intimate low baritone, precise English, elegant, coldly amused, savors each word"),
    "choirmaster": (137, "Older man, resonant trained bass, formal British English, hypnotic measured sermon cadence"),
    "hoarfang": (138, "Large male creature, English, dark crackling gravelly bass, a slow chilling growl with distinct words"),
    "brood_mother": (139, "Mature woman with a low harsh snarling voice, English, fiercely possessive and threatening"),
    "chained_sovereign": (1140, "Ancient male ruler with a tired imposing voice, English bass baritone, bitter and hollow"),
    "kiln_tyrant": (141, "Older man, thunderous grating bass, harsh clipped English commands, cruel and impatient"),
    "tithe_keeper": (1142, "Man in his forties, thin raspy upper register, quiet calculating English voice with a sinister smile"),
    "mask_weaver": (143, "Adult woman, cool bright ringing English voice, eerie and intimate, enjoying a cruel joke"),

    # Cinderwatch and travelers
    "vessa": (64144, "Mature middle aged English woman with a rich low voice and a touch of gravel. Calm, confident and warm but weary and dry, speaking naturally to a friend, northern English accent"),
    "korrin": (21145, "A rural English man in his fifties, rough warm baritone, good-natured and teasing, quietly conversational speech"),
    "maesa": (59146, "Grandmother, a warm elderly female voice. A quiet conversation, traditional Irish accent, warm and kindly. Old lady"),
    "brom": (1147, "Male veteran in his fifties, gravelly mid voice, broad English accent, deadpan humor"),
    "lysa": (14148, "A woman about forty with a warm, soft, natural American female voice, unhurried, close to tears"),
    "pip": (13149, "Small child, seven years old, light high little voice, sweet, tender and curious, young boy"),
    "hask": (24150, "A man in his late fifties, deep American drawl, low and gravelly, very dry humor"),
    "Iona": (151, "Young adult woman with a warm low soft spoken English voice, tired, sympathetic"),
    "Tamsin": (152, "Little girl of eight with a light soft English voice, sweet and quietly curious"),
    "Jory the apprentice": (36153, "A shy young man aged eighteen, bright gentle male voice, English accent, light and clear"),
    "Rafe": (4154, "Adult male, low and personable, relaxed English, calm and a little amused"),
    "Merrit": (155, "Older woman, gravelly low laugh in her voice, broad coastal English accent, wry, unhurried"),
    "Elin": (4156, "A quiet old English woman in her seventies with a frail warm quavering voice. Elderly and gentle"),
    "Nils": (31157, "A young man in his early twenties, clear light speaking voice, approachable and warm, northern English accent"),
    "Mira": (158, "Little girl about seven, soft high English voice, a little shy and hopeful"),
    "Torvald": (4159, "A gruff old man, a booming rough baritone, dry humor, northern English accent"),
    "Asta": (31160, "A young Scottish woman, clear and confident, warm female voice with a strong low register and a cheeky smile"),
    "Greywater Smith": (41161, "Adult woman, strong mature female voice, a slightly rough American alto, practical and helpful"),
    "Greywater Quartermaster": (1162, "Middle aged man, rounded warm resonant tenor, gentle English lilt, sociable and cheerful"),
    "Expedition Smith": (163, "Adult man, deep warm midwestern American baritone, relaxed, friendly craftsman"),
    "Expedition Quartermaster": (35164, "Woman in her thirties, clear articulate British female voice, warm and a little dry"),
    "Breach Smith": (28165, "An old man with a strong Scottish accent, very low with a rough edge. Weary sense of humor"),
    "Breach Quartermaster": (38166, "Mature American woman in her early fifties, warm calm lower female register, practical"),
    "Garran": (167, "Battle scarred man about fifty with a very low husky voice, American English, blunt and stoic"),
    "Siv": (37168, "Woman in her thirties with a clear ringing mid pitch, English, alert, sharp and confident"),
    "Mara of the Breach": (44169, "Motherly English woman in her fifties, warm and round female speaking voice, steady and relaxed"),
    "Dain the forge hand": (3170, "A lively young man aged twenty, American accent, bright youthful tenor, proud and excited"),
    "Oren": (44171, "A very old English man, eighty years old. Gentle, trembling elderly voice, tired but kind"),

    # The five interviews at each camp and the people missing from the ferry
    "Brann": (3172, "A stocky older man with a low rough English voice and a touch of dry humor"),
    "dreams": (173, "Little boy about ten, soft high boyish voice, English, absorbed in a project, thoughtful"),
    "fear": (13174, "Mature female voice. A soft and warm motherly woman, low middle register, English accent, gentle, one hears a shy smile"),
    "Tovan": (45175, "A gentle old Irish man with a frail singing speaking voice, warm and delicate"),
    "Hadi": (41176, "Young man in his twenties, curious and friendly, warm and earnest, speaking slowly with a soft American voice, thoughtful"),
    "Zara": (12177, "Young adult woman scholar, a warm clear female speaking voice, precise and articulate, very gentle British accent"),
    "Imren": (39178, "Young boy, about fifteen, a little shy, soft and slow. Teenage male voice, quiet English accent, curious and thoughtful"),
    "Samir": (4179, "Mature man with a firm low baritone, military posture, precise careful English"),
    "Laleh": (180, "Small girl about nine, high sweet clear voice, natural lively English, playful"),
    "Nell": (53181, "Strong middle aged female voice, deep warm British English, a practical working woman, frank and approachable"),
    "Dain": (51182, "A warm man in his forties with a strong gravelly country voice, kind and earnest"),
    "Ada": (64183, "A kind elderly British woman. Eighty years old. A soft frail, warm, quavering female voice, a little gravelly"),
    "Pell": (53184, "Young adult man, warm clear Irish tenor, wry and expressive, easy conversational voice"),
    "Rue": (51185, "Young adult woman with soft melodic speech, articulate and thoughtful, British English"),
    "Nessa": (49186, "A young woman, quiet female voice, a breathy gentle lilt, soft English accent"),
    "Jory": (20187, "Adult British man with a mellow worn baritone, gentle and a little shy"),
    "Fen": (65188, "Warm middle aged man, a little rough and quiet. Adult male voice with a soft English country accent. Conversational and friendly"),
    "Elian": (3189, "Young man, quiet precise male speaking voice, a high soft English tenor, thoughtful"),

    # Occupation fallbacks for maps without a resident portrait.
    "villager_fisher": (190, "Middle aged man with a windswept husky tenor, Irish lilt, weary"),
    "villager_smith": (191, "Adult man with a strong mid range American voice, friendly and direct"),
    "villager_refugee": (192, "Adult woman, soft weary American English, quiet determination"),
    "villager_digger": (193, "Young man, dry mid pitched British English voice, exasperated and wry"),
    "villager_soldier": (194, "Adult man with a low gruff English speaking voice, plain spoken, alert"),
    "villager_child": (195, "Young child with a high curious English voice, imaginative and friendly"),
    "sutler_smith": (196, "Older man, warm bass, rough English accent, sardonic traveling trader"),
    "sutler_quarter": (76197, "Mature middle aged woman, female in her late fifties, warm and wry with a dry American twang. Clear unhurried and friendly voice, at ease"),
}


def actor(speaker):
    key = ALIASES.get(speaker, speaker)
    if key not in CAST:
        raise ValueError(f"No voice for {speaker}")
    return key


# One note for each caption, in shot order. The same voice can move from
# command to confession, or from disbelief to recognition, within a scene.
SCENES = {
    "oathsworn": [
        "Bark a loud clipped order across the snow",
        "Anxious, suddenly remembering the families, a real question",
        "Firm order, drop the volume at the end",
    ],
    "korvath": [
        "Recount a fatal mistake, quiet with shame, stress one",
        "Grieve the dead, then a sharp angry warning",
    ],
    "ledger": [
        "Recognize something familiar with growing unease",
        "Quiet disbelief, pause in horror, draw attention to the evidence",
        "Grim recognition, then a clear urgent instruction",
    ],
    "quieting": [
        "Lost in memory, speaking slowly to a friend",
        "Tender and wistful, small pauses as he sees them again",
        "Numb disbelief, put the weight on straight back in",
        "Very softly, grief finally breaks through, voice trails down",
    ],
    "mire_mother": [
        "Call out tentatively, then surprised childlike wonder",
        "A mother's soothing hush, possessive and eerily gentle",
    ],
    "mire_shard": [
        "Frail and breathless, pleading to be believed",
        "Recovering from shock, quietly puzzled, then surprised",
        "Sudden recognition, clear and decisive",
    ],
    "dig": [
        "Explain with fond amusement, stress a single door",
        "Animated, in awe at the scale, land on the whole city",
        "A delighted private warning, incredulous at the end",
    ],
    "ilyan": [
        "A sudden sharp warning through gritted teeth",
        "Excited recognition, then hushed certainty",
        "Lower the voice in horror, stress his own heart",
    ],
    "azram": [
        "Indignant, almost hurt, with bitter emphasis on begged",
        "A cold command, then immense pride and menace",
    ],
    "fortress_map": [
        "Ask softly for confirmation, concentrating",
        "Correct himself with a slow puzzled frown",
        "A dreadful realization, astonishment turning to fear",
        "Very quietly, the name is a warning",
    ],
    "cathedral": [
        "Sudden recognition, a nostalgic smile",
        "Smile fades, shaken and very confused",
        "Calling happily to a childhood friend, teasing and bright",
        "Stunned recognition, pause for breath, almost in tears",
    ],
    "empty_archangel": [
        "An unnatural imitation of comfort, soft and hollow",
        "Faltering, desperate to remember, a soft isolated please",
    ],
    "malthoron": [
        "Low and bitter, a broken promise, barely contained anger",
        "Anguish erupts, louder, desperately demanding an answer",
    ],
    "hell_portal": [
        "Voice drained of strength, exhausted with grief",
        "Startled, two increasingly urgent questions",
        "A dying confession, pause, choking back tears about his son",
        "Alarmed, then commanding, project the last warning",
    ],
    "breach": [
        "Tense, a sharp warning to someone at her side",
        "Tactical and direct, slight grim smile on so do we",
        "Grave and urgent warning, rising intensity",
        "A crisp emphatic battlefield order",
    ],
    "vethriss": [
        "Faintly trembling, breathless imitation of sympathy",
        "In pain, breathe in, plead desperately for help",
        "A suspicious question, the distress suddenly gone",
        "Amused realization, pause, savor the cruel joke",
    ],
    "core": [
        "In hushed awe, afraid of what she sees",
        "Remorse, then give a friend permission to choose",
    ],
    "ending_destroy": [
        "Gently warn a friend of an irreversible loss",
        "Simple, steady resolve, without bravado",
        "Looking back, exhausted relief, a soft exhale",
        "Uneasy and quieter, a small dark admission",
        "Gentle warmth, a tired smile at a small victory",
    ],
    "ending_seal": [
        "An old man confiding a secret, slow and low",
        "Measured recollection of a solemn vow",
        "Fondly recalling a trustworthy routine",
        "Cautious and haunted, with rising dread",
        "Very quietly, a long pause before the horrified final admission",
    ],
    "ending_give": [
        "Intimate, surprised and deeply grateful",
        "A private goodbye, voice wavering but serious",
        "Hushed and astonished, hearing distant voices",
        "Cold eerie serenity, a stranger behind a familiar voice",
        "Quietly reporting a departure, conflicted",
        "A ghost story told under the breath, afraid of the last word",
    ],
}

OPENING = {
    "arrival": "Close and breathless, relieved to find someone alive, gently help them stand",
    "awakening": "Shocked shout of disbelief, emphasis on yesterday",
    "guard": "Frightened recognition, then shout a sharp warning",
    "road": "Stop to listen, then a quiet spark of hope",
    "rescue": "Shout for help from a distance, afraid and urgent",
    "rescueTalk": "Breathless and shaking, a real question, worried for her brother",
    "escort": "Kindly reassuring an injured man, warm and steady",
    "combat": "Call a sudden alarm, then take charge",
    "provision": "Focused practical concern, keeping his voice down",
    "bossIntro": "Loud desperate shout to a familiar face at the gate",
    "boss": "Loud, implacable military authority, a hint of pain",
    "charge": "Roar a fierce rallying cry at the top of his lungs",
    "gate": "Quiet farewell to an old friend, then tender relief",
    "hearth": "Soft and solemn, gently examining someone injured",
    "follow": "Out of breath but relieved, reassuring",
    "help": "Cry out for help, high and desperate",
}

# Mood changes in response to a rescue, discovery, or choice.
NOTES = {
    "after.maesa.q4": "Relieved and delighted by the ordinary sounds of home, amused at the snoring, smiling",
    "after.opening_iven.homecoming": "Grateful, exhausted, with a little laugh of relief at the end",
    "brief.q8.1": "Thankful but still fearful for the others. A plea to a friend",
    "brief.q8.2": "Worried for a missing friend, quiet and pleading",
    "brief.q8.3": "Quietly overcome with gratitude. Warm invitation",
    "hearth": "Compassionate and mournful, a beat between the two thoughts",
    "choice": "A searching, serious question to a trusted friend",
    "ambient.carts": "Weary regret, emphasizing yours",
    "ambient.captain": "Reassuring, clinging to an old promise",
    "ambient.graves": "Very low and pained, remembering his brother",
    "ambient.thanks": "Shaken, remembering the betrayal",
    "ambient.hearth": "Longing to be warm, close to tears",
    "ambient.answer": "Gently reassuring a frightened friend",
    "hint.safe": "Warm, relieved, breathing easily",
    "hint.enter": "Deep relief with a smile",
    "hint.rescue": "Insistent and worried",
    "story.firstWords": "Voice unsteady, testing each word after a long silence",
    "story.anwen": "Surprised by her own voice, relief growing into joy",
    "story.last_veil": "A faint distressed call for help, breath catching",
    "story.imprisoned_scholar": "Breathless, confiding a dangerous discovery",
    "story.cinder_oath": "Frightened at first, soft wonder and gratitude at the end",
    "story.cinder_memorial": "A happy little shout, proud to be remembered",
    "story.trapped_soul_1": "Project a warning from far away, distressed",
    "story.trapped_soul_2": "Grave urgent warning, fading away",
    "greet.sera.1": "Sad and distracted, a quiet private thought",
    "greet.bryn.0": "Ashamed, quietly shaken by a painful memory",
    "greet.bryn.1": "Warm, relieved to see a friendly face",
    "greet.bryn.2": "Hushed and wary",
    "talk.bryn.0": "Struggling for composure, voice breaks at the memory of his brother",
    "talk.bryn.1": "Worry rising, an urgent warning at the end",
    "greet.halla.0": "Surprised and delighted to meet the person who saved her",
    "talk.halla.1": "Grateful, then subdued as she counts the dead",
    "talk.halla.2": "Tired chuckle, warmly hopeful",
    "greet.opening_iven.0": "Quiet wonder, relief flooding in",
    "greet.opening_mara.0": "Sincere gratitude, softly",
    "talk.opening_iven.0": "Recount the journey with admiration and mounting worry",
    "talk.opening_mara.0": "Gentle exhausted relief",
    "talk.hewn.1": "Grim, speaking through a painful memory",
    "talk.sera.3": "Confess an old wound, quiet regret and apprehension",
    "talk.oris.0": "Explain a curse in a lowered voice, grow quieter as hope fades",
    "talk.oris.1": "Recognize the driver, then regret giving her bad directions",
    "talk.oris.2": "Fond memories turning into grief",
    "talk.vael.4": "Relive a painful encounter, affection turning to horror",
    "talk.lysa.0": "Thank a stranger for letting her husband rest in peace, gently grieving",
    "talk.maesa.0": "Hushed conspiratorial warning, let the fear slip through",
    "talk.pip.1": "Whisper an exciting scary secret",
    "greet.pip.0": "Two excited questions, absolutely fascinated",
    "talk.hask.0": "Grudging embarrassment, dry humor",
    "testimony.voice": "Gently read the woman's testimony, pause before her own words",
    "testimony.fear": "Stunned, unnaturally calm and emotionally numb",
    "testimony.dreams": "Confused and subdued, admitting something frightening",
    "before.fear.1": "Emotionally numb, a careful hollow monotone",
    "after.fear.0": "Tender, hushed so the baby will not wake",
    "after.fear.1": "Incredulous delight, almost laughing with relief",
    "after.dreams.0": "Excited proud exclamation",
    "after.dreams.1": "Joyfully showing off a new toy",
    "before.Imren.1": "Recalling the routine, slowly growing uneasy",
    "after.Imren.0": "Distracted, suppressing grief",
    "after.Imren.1": "Recognizing dead friends, holding back tears, politely asking for space",
    "before.Zara.1": "Reading carefully, then genuinely puzzled by the last column",
    "after.Zara.0": "Wary and serious, voice lowered",
    "after.Zara.1": "Devastated, slowing down as she understands, barely able to continue",
    "after.Tovan.1": "Remembering a happy evening, laughing under his breath",
    "after.Tovan.0": "Good natured teasing, very pleased",
    "before.Samir.1": "Resigned, long pause before the last word",
    "after.Samir.1": "Awe and pride, finally hopeful",
    "before.Laleh.1": "Playful, then uneasy at being king",
    "after.Laleh.1": "Excited at finding a fairer game, beaming with pride",
    "after.narrator.0": "Quiet and observant",
    "after.narrator.1": "Read softly with moving warmth and relief",
    "news.q8.0": "Fondly incredulous, relieved",
    "news.q8.1": "Quietly worried about an old friend",
    "news.q9.1": "Amused admiration, memories of a clever friend",
    "news.q12.0": "Very tender grief",
    "news.q12.1": "A smile through tears, fondly remembering his brother",
    "news.q14.0": "Amused and affectionate",
    "news.q16.0": "Very quietly, afraid of forgetting",
    "news.q16.1": "A nostalgic smile, then deep sadness",
    "news.q17.0": "Struggling to hide a painful disappointment",
    "news.q17.1": "Sorrowful with a little warmth returning at the end",
    "news.homecoming.0": "Delighted disbelief, a smile in his voice",
    "news.homecoming.1": "Softly and gratefully, at peace",
    "brief.q8": "Guilty about a broken promise, a heartfelt plea for help",
    "brief.q8b": "Shaken, unable to forget what he saw",
    "reminder.q1.site:watch_bell": "Firm clear instructions. A quiet warning at the end",
    "after.freed.beacons": "Grateful at first. A reluctant, worried admission about old friends",
    "reminder.q10.talk:dreams": "Soft with concern for a child, gentle and worried",
    "reminder.q10.talk:fear": "Lower the voice, reluctantly recalling a terrible sight",
    "reminder.q11.landmark:hamlet": "Low, haunted, guiding a friend through the fog",
    "reminder.q15.kill:azram": "Breathless urgency, but keep the words clear",
    "reminder.q16.interact:cinder_oath": "Hopeful. Let the name of the town mean something",
    "reminder.q17.interact:bastion_oath": "Reverent, with hope growing in the last sentence",
    "reminder.opt_cathedral_2": "A tired man asking for one last favor, hope for his friends",
    "reminder.opt_cinders_1": "A measured military order, with grim satisfaction",
    "reminder.opt_cinders_2.guards:book_guard": "Low angry command, clear and firm",
    "reminder.q8b.trio": "Calmly warning a friend, with a tinge of dread",
    "reminder.q11.boss:choirmaster": "A low voice, determined to discover the truth, bitter anger",
    "reminder.q12.interact:mire_shard": "Quiet horror, struggling to remain calm",
    "reminder.q14.interact:imprisoned_scholar": "Frantic with worry, pleading for a friend's life",
    "reminder.q16.interact:trapped_soul": "Tender and encouraging, a quiet plea",
    "reminder.q16.kill:empty_archangel": "Lower the voice to warn a friend about a terrible danger",
    "reminder.q17.kill:malthoron": "Grave and solemn. A final warning",
    "reminder.q18.guards:veil_guard": "Sharp military order, calm and decisive",
    "reminder.q18.boss:vethriss": "Quiet, conspiratorial, a warning between friends",
    "reminder.opt_cathedral_2.interact:bastion_bell": "Solemn, with a little hope on the last phrase",
    "reminder.opt_cinders_2.kill:tithe_keeper": "Firm and angry, hungry for justice",
    "brief.q12": "Held back grief, a personal plea at the end",
    "brief.q14": "Excitement at finding his apprentice alive, almost frantic with worry",
    "brief.opt_cathedral_1": "Bothered by a discrepancy, slowly recalling an old tragedy",
    "brief.opt_cinders_2": "Indignant, ask for justice for her soldiers",
    "done.q7": "Reflective, then fearfully imagine an army",
    "done.q8": "Almost laughing in relief as he counts, tender gratitude",
    "done.q8b": "Remember dead friends, wistful",
    "done.q9": "Controlled anger at the betrayal, clear directions",
    "done.q10": "List the losses with mounting sorrow",
    "done.q11": "Horror grows as he reads, voice drops on the last line",
    "done.q12": "Grief and relief collide, struggle to regain composure",
    "done.q13": "Fascinated at first, then anxious for his apprentice",
    "done.q14": "Relieved, fond amusement, becoming serious",
    "done.q15": "Awe turning to suspicion",
    "done.q16": "Quiet horror at what the armor has learned",
    "done.q17": "Serious and urgent, the way is open",
    "done.q18": "With immense quiet relief, a farewell after a lifetime on duty",
    "done.opt_marsh_1": "Amused, a little laugh at a friend's bad singing",
    "done.opt_marsh_2": "Dry humor turning into genuine delight",
    "done.opt_desert_1": "Dryly delighted by a small triumph",
    "done.opt_desert_2": "Troubled and fearful, a chilling discovery",
    "done.opt_cathedral_1": "A tender memory, resolve through tears",
    "done.opt_cathedral_2": "Read the order flatly, then a hushed sad explanation",
    "done.opt_cinders_2": "Listen with quiet awe, deep relief and pride",
    "done.opt_cinders_3": "Private tender memory, a small smile through grief",
    "site.drowned_crypt.0": "Urgently listening and afraid for his friends",
    "site.hollow_reeds.0": "Soft urgency, trying to keep a baby asleep",
    "site.spawn_pools.0": "Alarmed and incredulous with gallows humor",
    "site.ritual_site.1": "Tentative and grateful, moved by his kindness",
    "site.underground_market.0": "Disgust and horror while reading a price",
    "site.tomb_sanctum.0": "Careful accounting, voice sinks in horror at the end",
    "site.cathedral1.1": "Sudden joyful memory, a ripple of laughter",
    "site.cathedral_bastion.0": "Recalling devastating losses, drop to a whisper on the number",
    "site.cathedral2.1": "Ashamed, confiding a guilty secret",
    "letter.destroy": "Grim recollection of the danger",
    "letter.seal": "Uneasy, brighten with good news",
    "letter.give": "Quiet and haunted, following a mysterious sign",
    "letter.legacy": "Anxious hope",
    "letter.wagon": "Excitement building, anticipation of a reunion",
    "letter.name": "Profound relief, smile through tears on her name",
    "combat.vethriss.0": "Breathless and desperate, still pretending to be a wounded friend",
    "combat.vethriss.1": "A taunt with a soft mocking laugh",
    "combat.vethriss.2": "Revel in triumph, a low clear threat",
    "combat.empty_archangel.2": "Cold imitation, ominously calm",
    "combat.mire_mother.0": "Croon to a lost child, eerie tenderness",
    "combat.mire_mother.1": "A hushed maternal threat",
    "combat.korvath.0": "Trembling anger, convinced the listener is a demon",
    "combat.barb_sword.0": "A cruel dry joke before attacking",
}

# Smaller parts also need a change of intention between greetings and replies.
# The order here follows each person's own conversation, not the order of NPCs.
CONVERSATIONS = {
    "vessa": (["Grim, short pause", "Relieved approval", "Brisk and distracted"],
              ["An old painful memory", "Dry humor giving way to concern", "Practical, like training a recruit"]),
    "korrin": (["Sour and blunt", "Impatient but teasing", "Gruff, preoccupied"],
               ["Proud family lore, turn serious", "Patient craftsman, wry finish", "Fond memories, a dry joke"]),
    "maesa": (["Wryly fatalistic", "Kindly teasing", "Cheerful, enjoy the last item"],
              [None, "A little conspiratorial, joking", "Unexpected sadness, laugh it off"]),
    "brom": (["Gruff and final", "Suddenly on edge, then dismissive", "Deadpan"],
             ["Slow dry humor", "A joke, then a troubled admission"]),
    "lysa": (["Quiet warning", "Surprised by a memory, wistful", "An attempt at humor that trails into sadness"],
             [None, "Weary pushback turning to determination"]),
    "pip": ([None, "Wide eyed and excited, emphasize looked", "Trying to sound innocent, sheepish"],
            ["Indignant and proud of his duty"]),
    "hask": (["Digging his heels in", "Quiet nostalgia", "Friendly warning"],
             [None, "Remembering the old trade routes with regret"]),
    "sera": (["Quiet wonder and sorrow", None, "Inviting, eager for news"],
             ["Remembering a terrible moment", "Majestic, personal, a weight of centuries",
              "Grave, make the danger clear", None, "Regret, remembering her broken sword"]),
    "halla": ([], ["Relive the fright of a narrow escape"]),
    "hewn": (["Gruff humor", "Gruff question, joking", "Smile as he delivers the last word"],
             ["Friendly matter of fact instructions"]),
    "wenna": (["Matter of fact, with a sigh", "Stern advice with a wry smile", "Warmly, like saying goodbye"],
              ["Naming her wares, friendly and practical", "Confidential, fascinated gossip"]),
    "oris": (["Hushed warning", "Sorrowful, but proud", "Fear beneath an ominous warning"], []),
    "edran": (["Warm welcome, curious", "Bemused, sudden warning", "Listening, apprehensive"],
              ["Excited by an extraordinary discovery", "Careful explanation, astonished",
               "Amused admiration", "Following a clue, suspicious"]),
    "vael": (["Low urgent warning", "Tired sarcasm", "Quiet, going to share a painful secret"],
             ["Grave, take care with the instructions", "Proud, wary", "Clear military orders",
              "Surveying a battlefield, proud and grim"]),
    "freed": (["Heartfelt gratitude", "Shocked and frightened", "A sharp warning"],
              ["Grief and disbelief", "Urgent, careful explanation", "Battle advice, warn of each danger"]),
    "Iona": (["Soft invitation", "Tired and sad"], ["Grief for a lost home, searching for the words"]),
    "Tamsin": (["A mischievous secret", "Asking seriously, scared"], ["Shy pride, showing off her doll"]),
    "Jory the apprentice": (["Quick helpful warning", "Excited pride"], ["Sober at first, then hopeful"]),
    "Rafe": (["Huge relief", "Friendly but alert"], ["Light teasing with an uneasy edge"]),
    "Merrit": (["Teasing, a fisherman's tall tale", "Appreciative, relaxed"], ["Nostalgia, growing unease"]),
    "Elin": (["Cozy and welcoming", "Kindly request"], ["Homesick, pointing into the distance"]),
    "Nils": (["Laughing with relief", "Eager to help"], ["Breathless recollection, gratitude"]),
    "Mira": (["A little possessive", "Childlike wonder"], ["Proudly sharing a secret about her father"]),
    "Torvald": (["Bark an order", "Embarrassed chuckle"], ["Hushed, troubled, emphasis on old"]),
    "Asta": (["Amazed, a laugh of disbelief", "Sudden warning"], ["Proud, a playful challenge"]),
    "Greywater Smith": (["Businesslike question", "Helpful warning"], ["Wistful, then matter of fact", "Patient teacher"]),
    "Greywater Quartermaster": (["Cheerful invitation", "A little distracted"], ["Warm practical advice", "Affectionate exasperation"]),
    "Expedition Smith": (["Bemused", "Friendly curiosity"], ["Amused resignation", "Friendly, careful instruction"]),
    "Expedition Quartermaster": (["Brisk and businesslike", "Attentive, helpful"], ["Practical, patient", "Sarcastic, savor the absurdity"]),
    "Breach Smith": (["Grim humor", "Challenging but amused"], ["Gruff and a little disgusted", "A serious warning"]),
    "Breach Quartermaster": (["Weary announcement", "Protective concern"], ["Firm and caring", "Sober, growing tender"]),
    "Garran": (["Gruff approval", "Urgent warning"], ["Wry, with real affection for the old shield"]),
    "Siv": (["Listening intently, sudden alarm", "Low urgent warning"], ["Calculating the odds, tense"]),
    "Mara of the Breach": (["Cheery reassurance", "A motherly invitation"], ["Gentle, remembering a difficult time"]),
    "Dain the forge hand": (["Shout a warning", "Slightly out of breath"], ["Proudly showing off his work"]),
    "Oren": (["Tired, out of breath", "A little indignant"], ["Wistful and homesick, longing"]),
}

for person, (greetings, responses) in CONVERSATIONS.items():
    for kind, phrases in (("greet", greetings), ("talk", responses)):
        for i, instruction in enumerate(phrases):
            if instruction:
                NOTES[f"{kind}.{person}.{i}"] = instruction

# The watch and the three lieutenants are threats in different stages of a
# battle. The first challenge, escalation and last stand are distinct beats.
PERFORMANCES = {
    "combat.korvath": [None, "Renewed strength, proud military shout", "Furious challenge, at full volume"],
    "combat.barb_axe": ["Sudden sharp shout, mocking"],
    "combat.barb_pole": ["Loud reckless shout from above"],
    "combat.choirmaster": ["Menacing reproach, punctuate louder", "Booming, triumphant proclamation", "Icy command, barely restrained fury"],
    "combat.hoarfang": ["A low chilling growl, speaking slowly", "Snarl two clipped commands"],
    "combat.brood_mother": ["Possessive, proud hiss", "Roar with protective fury"],
    "combat.chained_sovereign": ["Wistful and bitter", "Booming wounded pride"],
    "combat.mire_mother": [None, None, "Anguished roar of grief and anger"],
    "combat.azram": ["Indignant, strong stress on my", "Imperious booming boast", "Roar a vicious threat"],
    "combat.empty_archangel": ["Cold, hollow echo of a memory", "Bitterly reveal the truth"],
    "combat.malthoron": ["Deadly conviction, measured", "Bitter and sarcastic, raising his voice", "Bellow a last desperate command"],
    "combat.kiln_tyrant": ["Angry, bark two orders"],
    "combat.tithe_keeper": ["A sly inviting threat"],
    "combat.mask_weaver": ["Delighted, predatory, draw out the last word"],
    "rescue.surv_miner": ["Stunned at first, overjoyed", "Close to tears with relief", "Blinking, sudden hope"],
    "rescue.surv_woman": ["Frightened question, relieved, then desperate", "Voice trembling, clutching at hope", "Terrified, making herself be brave"],
    "rescue.surv_watch": ["Wincing, determined to be brave", "Stubborn, fighting through the pain", "Surprise turning to resolve"],
    "rescue.surv_elder": ["Wry and grateful", "Breathless, terrified warning", "An attempt at a joke, relieved"],
    "before.Brann": ["Sharp warning", "Quiet, afraid of the answer"],
    "after.Brann": ["Grumbling, a little amused", "Grudging affection and relief"],
    "before.Tovan": ["Good natured challenge", "Fondly, struggling to remember"],
    "before.dreams": ["Serious and absorbed", "Thoughtful, confused and disappointed"],
    "before.Hadi": ["Call out to a friend", "Excited and proud of the discovery"],
    "after.Hadi": ["Shouting with joy, excited, laughing in disbelief", "Grinning with excitement, thrilled, a laugh of relief"],
    "news.ending": ["Stubborn, quietly hopeful", "Focused, a new plan forming"],
    "news.weeping_marsh": ["Relief, announce good news", "Quickly making a plan, optimistic"],
}
for group, performances in PERFORMANCES.items():
    for i, instruction in enumerate(performances):
        if instruction:
            NOTES[f"{group}.{i}"] = instruction

NOTES.update({
    "hint.cover": "Shout a sudden warning, fall back",
    "hint.captain": "Grieving but resolved, a reluctant order",
    "hint.courtyard": "Reassuring, exhausted",
    "before.narrator.1": "Very quiet, sense the fear in the handwriting",
    "before.fear.0": "Hollow, detached, without inflection",
    "before.Samir.0": "Calmly adjusting a recruit's stance",
    "after.Samir.0": "Proud, moved",
    "before.Laleh.0": "Friendly, playfully challenging",
    "after.Laleh.0": "Pleased, a bit conspiratorial",
    "news.q9.0": "Startled recognition",
    "news.q14.1": "Admiration, moved by the patience of his apprentice",
    "object.cinder_roll": "Slow with recognition, very tenderly read the name",
    "object.mercy_glass": "Caught off guard, a surprising moment of tenderness",
    "object.bastion_beacon": "Start with wonder, a glimmer of hope",
    "object.bastion_bell": "Listen, then a note of awe",
    "object.quieting_seal_0": "Hushed, heart breaking",
    "object.quieting_seal_2": "Wonder at the returning voices",
    "object.mire_shard": "Grief, voice sinking to a whisper as you quote him",
    "written.sella": "Close and compassionate, let the silence hang",
    "written.reed": "Quiet foreboding",
    "crossings.cathedral_bastion": "Wry, then grimly determined",
    "crossings.shard_flats": "Call clear urgent advice from a distance",
    "brief.q1": "A command with a note of nostalgia",
    "brief.q2": "Worried, lowering the voice to describe the singing",
    "brief.q4": "Puzzled, increasingly worried",
    "brief.q5": "Read a desperate appeal, quiet and intimate",
    "brief.q7": "A regretful confession, then dread at what has followed",
    "brief.q9": "Deep sorrow, a difficult request",
    "brief.q10": "An exhausted personal appeal, desperate to save them",
    "brief.q13": "Excitement at a discovery, growing concern for the diggers",
    "brief.q16": "Gentle and insistent, listen to the voices",
    "brief.q18": "Grave and urgent, stressing each name",
    "brief.opt_north_2": "Bewildered, unsettled by the unnatural cold",
    "brief.opt_marsh_2": "Horror, almost unable to believe what happened",
    "brief.opt_desert_2": "Quiet careful account, reluctant to recall the horror",
    "brief.opt_cinders_3": "Quiet dread and a warning",
    "done.q1": "Proud, relieved and grateful",
    "done.q2": "Incredulous delight at the birdsong, thankful",
    "done.q3": "A long breath of relief, a lingering doubt",
    "done.q4": "Warm thanks, fondly teasing",
    "done.q5": "Read a personal memory with quiet sorrow",
    "done.q6": "A little exhilarated, hoping for good news",
    "done.opt_north_1": "Warm gratitude for lives saved",
    "done.opt_north_2": "Surprised by a simple pleasure, almost tearful",
    "done.opt_cinders_1": "Listening in disbelief, wonder",
    "site.weeping_marsh.0": "Frightened, shakily asking a favor",
    "site.weeping_marsh.1": "Proud, delighted at a small success",
    "site.drowned_crypt.1": "Deep relief, fond amusement",
    "site.hollow_reeds.1": "Delighted, shared laughter at the noisy baby",
    "site.spawn_pools.1": "Wry satisfaction, a defiant challenge",
    "site.ritual_site.0": "Frightened, close to tears",
    "site.desert_wastes.0": "Astonished, tracing the line as the truth sinks in",
    "site.sand_tombs.0": "Trying to stay composed, faltering",
    "site.shard_flats.0": "Matter of fact at first, suspicion setting in",
    "site.khal_palace.0": "Appalled, simmering anger",
    "site.cathedral1.0": "Puzzled, floundering for an answer",
    "site.cathedral_cinderwatch.0": "Relive the urgent fear of the blackout",
    "site.cathedral_cinderwatch.1": "With warm pride and a sense of peace",
    "site.cathedral_bastion.1": "Relieved, remembering with a smile",
    "site.cathedral2.0": "Hushed and ashamed, voice falters",
})

# Stage directions are never shown or spoken. Keep the five heroes recognizable
# while they turn from companions to witnesses, children and merchants.
HERO_NOTES = {
    "Farewell.": "Sincere, warm goodbye",
    "I’ll find what walks the North.": "Solemn, steady, making a promise",
    "Not now.": "Polite but firm, gently declining",
    "Scared?": "Quiet and sympathetic question, inviting an honest answer",
    "Long shift?": "Dry friendly teasing, rising inflection",
    "What did you call him?": "Quiet recognition, a little shaken",
    "Did you hear Talla again?": "Very gently, afraid of the answer",
    "Are you both all right?": "Breathless with urgent concern",
    "Where are we?": "Quietly stunned, taking in an unfamiliar place",
    "How do I cross Hell?": "Grim resolve, a serious question",
    "Who made it home?": "Anxious, dreading the answer",
    "How did he survive?": "Astonished and relieved, a real question",
    "How did you recognize Vethriss?": "Guarded, suspicious, speaking quietly",
    "Why are people walking into the water?": "Alarmed and puzzled, speak distinctly",
}


def hero_note(line):
    if line in HERO_NOTES:
        return HERO_NOTES[line]
    if re.search(r"indoors|inside|game is|holding|mittens|boat|Olli|blanket", line):
        return "Warm, kind, gently curious, speak softly"
    if re.search(r"Who was|to you|your voice|your caravan|ox|hymn|survivors|afraid|down there|What happened here", line):
        return "Low and compassionate, asking about a painful memory"
    if re.search(r"fishing|the watch|gear|trade|forge|cooking|other|do you have|have you got|busy|digging|learn|born", line):
        return "Friendly conversational curiosity, a hint of a smile"
    if re.search(r"Halla|looking|way back|the barrier|the fighting|fight|gathering|six carts|how bad|cross|watch survive", line, re.I):
        return "Concerned and focused, need a clear answer"
    if re.search(r"Embershard|Quieting|Sunderstone|Oathsworn|Choir|symbols|idols|stone|marks|glass", line):
        return "Thoughtful, fascinated and a little wary"
    return "A direct personal question, curious, waiting for an answer"


MOODS = {
    "hint": "Concerned and encouraging a companion, steady, clear instructions",
    "before": "Patient, friendly, talking to a stranger",
    "greet": "Direct friendly greeting, engaged and conversational",
    "talk": "Candid, thoughtful reply to a traveler, wry humor",
    "crossings": "Urgent, confiding the escape plan to a friend",
    "brief": "Serious and purposeful, explain the plan clearly to a trusted ally",
    "reminder": "Urgent but patient, concise advice to a friend",
    "guide": "Calm, careful guidance, with an undercurrent of urgency",
    "board": "Quiet observation, as if noticing a small detail",
    "aftermath": "Quietly stunned, dawning realization",
    "road": "Calm, precise, quietly urging the listener on",
    "object": "Intimate dramatic narration, tense and alert, a sense of discovery",
    "atlas": "Thoughtful, softly reading a traveler's field notes, unhurried",
    "whisper": "Hushed, haunted and intimate, barely above a whisper but crystal clear",
    "warning": "Tense, projecting an urgent warning",
    "fallen": "Softly, with a sense of release",
}


def acting(row):
    cue = row["cue"]
    if cue == "hero":
        return hero_note(row["text"])
    if cue.startswith("scene."):
        _, name, i = cue.split(".")
        return SCENES[name][int(i)]
    kind, _, ident = cue.partition(".")
    if kind == "opening":
        return OPENING[ident]
    if cue in NOTES:
        return NOTES[cue]
    if kind in ("greet", "talk"):
        return {
            "villager_child": "Playful and a little mischievous, eager to impress",
            "villager_soldier": "Gruff, weary camaraderie, military",
            "villager_fisher": "Uneasy, disturbed by something in the water",
            "villager_digger": "Exasperated with a dry sense of humor",
            "villager_refugee": "Exhaustion, sadness and quiet determination",
            "sutler_quarter": "Motherly advice with practical humor",
            "sutler_smith": "Wry gallows humor, selling to a friend",
        }.get(row["speaker"], MOODS[kind])
    return MOODS[kind]

# A synthetic audition fixes the voice independently of the first gameplay line.
# Actors never depend on a player's device, its list of voices or other audio.
AUDITIONS = {
    "hero_vanguard": "I've seen that mark before. Where did you find it? Wait. You went up there, all alone?",
    "hero_emberwitch": "You'll let me know if I'm getting too close, won't you? Here. Tell me what you see in the glass.",
    "hero_gravebinder": "They left a space for me beneath the oak. I sometimes wonder. Who will read the names, when I'm gone?",
    "hero_wildkeeper": "Have you ever seen a young wolf? There are three of them here. Come a little closer. You can see them from the bridge.",
    "hero_veilranger": "How many did you see on the road? Just the one? Have a look at the trees. Go on, count them.",
    "narrator": "The snow has stopped. By the roadside, a girl in a red coat is waiting. In her hand she holds a single rose.",
    "sera": "For three hundred years I watched over this valley. Now you and I must decide what we can save.",
    "bryn": "Here, give me your hand. Easy now. I lost my brother to that storm. I won't lose you too.",
    "opening_mara": "My brother's here. Please, help me get him back to the gate. He's been out in the cold all night.",
    "opening_iven": "My sister got me this far. Just let me catch my breath, and I'll try to stand.",
    "The Rimebound Captain": "I swore an oath to hold this gate. Stand aside, or join the men beneath the snow.",
    "vael": "Let the men rest for a while. I can hold the gate myself. If anything happens, you'll be the first to know.",
    "edran": "Now, where did I put that book? Here it is. See that little house by the river?",
    "oris": "Every night I wait for my brother to come back. And every morning, there's just the river, and me.",
    "mire_mother": "Close your eyes, my love. Now listen to the water. Can you hear the sound of home?",
    "azram": "You stand before the last king of this city. What could you possibly give me that I do not own?",
    "vethriss": "All those years you trusted me. Tell me, my friend, when did you begin to doubt?",
    "malthoron": "I gave up everything I loved to end this war. I will not lose another soul to it.",
    "korvath": "I took my men up that mountain and held the pass. Do you think I fear you?",
    "Talla": "I made you a little loaf all by myself. Look, I put your name on the top!",
    "pip": "Mum, can I go out and play? I'll stay by the well. I promise. Please?",
    "dreams": "That's where the little sail goes. See? My dad said he'll help me make it float.",
    "Tamsin": "You can hold my doll if you like. She's a bit scared of the dark, just like me.",
    "Mira": "Can I stay here by the fire? I'm waiting for my dad to come home.",
    "Laleh": "I made a castle in the sand. Look how high the walls are! Do you want to play?",
    "villager_child": "I'm big enough to help now. They gave me a whistle and a little wooden sword.",
    "vessa": "I'd take you there myself, but then, who'd guard the gate? They keep telling me they'll send someone. We'll see.",
    "anwen": "I can hear the river again. Listen. Do you hear it too? I thought it was gone for good.",
    "Ilyan": "My teacher gave me this book. See the name on the first page? That's my name, in his hand.",
    "hewn": "Go on. Feel the weight of it. I used to work at this forge with my father, when I was a lad.",
    "wenna": "Try this one. It tastes awful, but it works. Don't ask me what the old man put in it. I don't want to know.",
    "Nils": "I can carry that for you. Come on. We should get home before the snow starts again.",
    "Elin": "There's room for you here, dear. All these years, and I still lay a place for him.",
    "Oren": "A little slower, please. I'm an old man now. My legs don't work like they used to.",
    "surv_elder": "I taught my son to work these tunnels. Never thought he'd be coming down here to find me.",
    "maesa": "Look at you, dear. Have you been in the rain all this time? Come and sit by the fire. I'll bring you a cup of tea.",
    "Jory the apprentice": "My first day at the forge. Listen to that. One day, I'll make a bell like his.",
    "Zara": "Here. Come and look at this page. See that little mark? I've been looking for it for years.",
    "Asta": "I made that hinge. Yes, that one. I bet you a silver coin it lasts longer than the gate.",
    "Rafe": "That's the last bell for tonight. Good. Now I can sit here with you for a little while.",
    "Torvald": "Mind the gate, will you? Good. I thought I'd be standing here all night, in this cold.",
    "Mara of the Breach": "There's a place for you here, love. Put that down. Let me get you something warm.",
    "Dain the forge hand": "See those marks? That's my name in the iron. Wait till I tell my father about this.",
    "Brann": "I tied a bell to the end of that line. Can you hear it? Something down there is pulling back.",
    "korrin": "Take a seat, lad. This iron needs to cool. I've got a story for you, if you've got the time.",
    "Hadi": "If we follow this path all the way down to the river, we should find the old well. Listen. Do you hear that sound?",
    "Breach Smith": "Some of this steel is older than I am. Go on, take a look. You might find something you like.",
    "Greywater Smith": "Now, let me see that edge. That's good work. Give me an hour and I'll have it sharp again.",
    "Dain": "Take this line in both hands. Good. Now give me a shout when you reach the other side.",
    "Ada": "I've helped more women than I could count. Now, hold my hand, dear. You're doing very well. You're almost there.",
    "Fen": "Have a seat, friend. Here, take my bowl. I've got plenty more where that came from.",
    "Elian": "There was a letter under the door. I knew who it was from, even before I saw his name.",
    "Imren": "I don't go near the edge any more. My brother told me he saw something there, in the glass. I see it too.",
    "Samir": "Look to the east. Follow the line of the wall. When the sun comes up, you'll see them.",
    "freed": "I lost this hand in the mine. I was young then. Now I've lost everything else as well.",
    "fear": "He reached up out of his blanket and he took my hand. You should have seen it. All five fingers around my thumb.",
    "lysa": "That's where we used to meet. By the well. Some evenings, I still take a walk down there.",
    "A drowned man": "Is that you? I thought I heard you calling me. It's so quiet down here. I can hardly breathe.",
    "Jory": "Do you remember the old house? I left the lamp burning in the window, just in case.",
    "hask": "I told you once, friend. That cart stays here. I might be old, but I can still outrun you.",
    "sutler_quarter": "Now, hold still. This is going to hurt a little. There. See? Not too bad for an old woman.",
    "Breach Quartermaster": "People come here for all sorts of things. Sometimes they just want someone to sit with them.",
    "Expedition Quartermaster": "One moment. Let me check the list. Ah, here you are. I've been expecting you all morning.",
    "Siv": "I remember the first time I came here. You could see the whole valley from the top of that hill.",
    "surv_watch": "Give me a minute. Just need to catch my breath. There's a few of us left, at the bottom of the mine.",
    "surv_woman": "Is it safe to come out? Please, tell me they're gone. I can walk, I promise. Don't leave me down here.",
    "Tovan": "I remember that tune. We sang it on my wedding day. How long ago was that, now?",
    "Nell": "The tide used to come right up to my door. My father tied the boat to that post, right there.",
    "Pell": "Come down to the water with me. I want to show you something I made for the boat.",
    "Nessa": "There was a song I used to know. I can hear it now. Listen. Can you hear it too?",
    "Rue": "That was our song. Mother used to sing it to me, when the rain kept us inside.",
}

HOSTILE = {
    "barb_axe", "barb_pole", "barb_sword", "choirmaster", "hoarfang",
    "brood_mother", "chained_sovereign", "kiln_tyrant", "tithe_keeper", "mask_weaver",
}


def audition(role):
    if role in AUDITIONS:
        return AUDITIONS[role]
    if role in HOSTILE:
        return "This road belongs to me. Take another step, and you'll never see the light of day again."
    return "I remember the first time I came here. You could see the whole valley from the top of that hill."


# Only change the spoken spelling. Captions always use the source text.
NAMES = {
    "Bryn": "Brin", "Olli": "Ollie", "Maesa": "Maysa", "Khal-Zahir": "Kahl Zaheer",
    "aether": "ether", "Aether": "Ether", "draughts": "drafts", "Draughts": "Drafts",
    "waystone": "way stone", "Waystone": "Way stone", "Embershards": "Ember shards",
    "Sunderstone": "Sunder Stone", "Oathsworn": "Oath sworn", "Karrhal": "Car Hall",
    "Frosthaven": "Frost Haven", "Cinderwatch": "Cinder Watch", "Greymonastery": "Grey Monastery",
    "Greywater": "Grey Water", "Shardpeak": "Shard Peak", "Blackbough": "Black Bough",
}


# A comma in the spoken copy can give an actor a breath without changing
# a single displayed word. Only the explicitly directed retakes use it.
BREATHS = {
    "Fit one in a socket and you can put fire on a blade. Fit a whole set in the right order and the blade earns a name of its own.":
        "Fit one in a socket, and you can put fire on a blade. Fit a whole set, in the right order, and the blade earns a name of its own.",
    "I used to make fishhooks by the hundred. Now half the landing wants iron rings to tie themselves to at night.":
        "I used to make fishhooks, by the hundred. Now, half the landing wants iron rings to tie themselves to, at night.",
    "The watch brings me scrap off the battlefield. Some of it’s still hot enough to hammer when it gets here.":
        "The watch brings me scrap off the battlefield. Some of it’s still hot enough to hammer, when it gets here.",
    "What do you hear at night?": "What do you hear, at night?",
    "Do you know a woman called Halla?": "Do you know a woman, called Halla?",
    "What did you see down there?": "What did you see, down there?",
    "Did you keep the wagon book?": "Did you keep, the wagon book?",
    "What can you do for my gear?": "What can you do, for my gear?",
}


def pronounce(line, take=0):
    if take >= 12:
        line = BREATHS.get(line, line)
    line = (line.replace("’", "'").replace("‘", "'").replace("…", "...")
            .replace(" — ", ", ").replace("—", ", ").replace(";", "."))
    line = re.sub(r"\b[A-Z]{2,}\b", lambda m: m[0].lower(), line)
    return re.sub(r"\b(" + "|".join(NAMES) + r")\b", lambda m: NAMES[m[0]], line)


def check_direction(rows):
    """Validate the script before any recordings are made."""
    actors = {actor(row["speaker"]) for row in rows}
    unused = set(CAST) - actors
    if unused:
        raise ValueError(f"Unused cast entries: {sorted(unused)}")
    if len({seed for seed, _ in CAST.values()}) != len(CAST):
        raise ValueError("Two cast entries share a seed. Use an explicit alias for the same actor.")
    phrases = {row["text"] for row in rows}
    for line, spoken in BREATHS.items():
        if line not in phrases or line.replace(",", "") != spoken.replace(",", ""):
            raise ValueError(f"Check pause for {line}")
    cues = {row["cue"] for row in rows}
    if set(NOTES) - cues:
        raise ValueError(f"Unused acting notes: {sorted(set(NOTES) - cues)}")
    for row in rows:
        if not acting(row) or not pronounce(row["text"]).strip():
            raise ValueError(f"Missing direction or text for {row}")
