# Embergrave character art

The game builds the five playable heroes and four Wildkeeper forms as Three.js
meshes at runtime. Their surfaces use the local texture sheets listed below.
The [lineup](../tests/qa/character_redesign/lineup.webp),
[wardrobe](../tests/qa/character_redesign/wardrobe.webp) and
[34-second film](../tests/qa/character_redesign/characters.mp4) show the same
rigs under the gallery lights. The film pairs two views of the moving model at
1600 × 900 and 30 fps with an excerpt from the game's “Black Rune Oath”.

Open the [standalone gallery](../output/character-gallery/Embergrave.html)
directly in a WebGL2 browser. It includes the models, textures, font and
renderer. To use the links to the armory and the motion comparison, run
`python serve.py` and open the [local gallery](http://localhost:8741/tests/character_showcase.html).
Use **Portrait** to see facial movement during **Conversation**. Drag the model
or focus it and press the arrow keys. Space toggles playback. Moving the
timeline pauses the clip. **Save PNG** renders the current pose on a transparent
background without the display base. In the local gallery, try
[the Wildkeeper casting in mythic gear](http://localhost:8741/tests/character_showcase.html?hero=wildkeeper&tier=13&clip=cast)
or [the wolf running](http://localhost:8741/tests/character_showcase.html?hero=form_fang&clip=run).
The gallery keeps its own clock and equipment and never writes saves.

Run `node tools/build_character_gallery.mjs` after changing the models,
textures or gallery to refresh the standalone copy. The game reads the
source modules directly.

## Art direction

| Actor | Shapes, materials and movement |
| --- | --- |
| Vanguard | A high steel gorget, gold sun rays and a crested helm frame a braced shoulder and measured march. |
| Ember Witch | A crown of flames, copper hair and crimson phoenix embroidery follow long sweeping gestures. |
| Gravebinder | An ivory rib collar, dark hood and green stones frame a forward lean and deliberate hands. |
| Wildkeeper | A tawny pelt, branching antlers and moss-green cloth move with a broad stride. |
| Veil Ranger | A low cowl, silver feathers, a quiver and asymmetric cloak keep the outline clear during the draw. |
| Wolf Form | A pale ruff, narrow muzzle and swept tail follow a springy, four-footed gait. |
| Bear Form | A deep chest, moving shoulder hump and heavy paws carry a slower rolling gait. |
| Stone Form | Overlapping slabs, lichen and light in the joints break up a broad, weighty silhouette. |
| Wrath of the Wild | A branching crown, layered bark and glowing heartstone follow a long forward stride. |

## Mesh and material sources

- `js/character_sculpt3d.mjs` builds indexed surfaces, joins normals at texture
  seams and makes relative shape keys for positions and normals. Per-vertex
  metalness, roughness and color control let one joint carry textile, metal and
  lit inlays together.
- `js/character_portrait3d.mjs` shapes each face, eyelids, hair and hood.
  `js/character_tailoring3d.mjs` builds the fitted layers, boots, hands, quiver
  and eight coat panels. Each panel has a root and a free end.
  `js/character_mantle3d.mjs` keeps the embroidered back, piping and lining
  together as the character turns or falls.
- `js/character_armor3d.mjs`, `js/character_body_armor3d.mjs` and
  `js/character_painted3d.mjs` dress each rig and build the ordinary equipment.
  The 118 individually modeled uniques keep their artwork, catalog identities
  and fitting rules. The new hands, sleeves and boots share the existing
  attachment points.
- `js/character_creatures3d.mjs` builds the four guardians. See the
  [Wildkeeper notes](WILDSHAPE.md) for their rigs and transitions.
  [Player animation](PLAYER_ANIMATION.md) covers motion and timing.
- `js/character_plinth3d.mjs` adds a carved base and contact shadows in
  presentation views. The game world supplies its own floor and lighting.

## Texture sheets

The following files are the delivered atlases. The built-in ImageGen tool
produced their albedo art. They were encoded as WebP at the returned pixel
dimensions. The original prompts below include the requested sheet sizes.
Use the actual dimensions in this table when registering new UV coordinates.
The hero columns follow the five classes in the order above. The guardian
columns follow the four forms in the same order as the table.

| File | Pixels | Rows from top to bottom |
| --- | --- | --- |
| [hero-heraldry.webp](../assets/characters/hero-heraldry.webp) | 1774 × 887 | Faces, embroidered backs |
| [hero-tailoring.webp](../assets/characters/hero-tailoring.webp) | 1402 × 1122 | Torso panels, tabards, scales, material swatches |
| [guardian-mantles.webp](../assets/characters/guardian-mantles.webp) | 1254 × 1254 | Faces, chest motifs, outer coats or rock, undercoats or bark |

`js/character_finish3d.mjs` registers the tile edges in pixels, leaving a
small inset to limit color bleeding between cells. Review a new atlas at both
portrait and game scale before changing those edges. The game still reads
`assets/characters/hero-wardrobe.webp` for details such as hair and fabric dyes.
The individually illustrated equipment uses `assets/characters/unique-equipment.webp`.

## ImageGen prompts

### hero-heraldry.webp

```text
Use case: stylized-concept
Asset type: UV albedo atlas for an original dark medieval fantasy role playing game. Produce one wide 2:1 landscape texture sheet at 2560 by 1280. Precise GRID OF FIVE EQUAL COLUMNS and TWO EQUAL ROWS, no borders, no margins, no labels, no spacing. The ten rectangles each measure 20 percent width and 50 percent height. Different strongly identifiable adult characters in each column. Art direction: premium hand-painted, striking realistic dark-fantasy portrait painting with slightly heroic, chiseled proportions, precise eyes, crisp accent colors, brush detail, tactile natural skin and cloth, soft even frontal illumination, no dramatic shadows.
TOP HALF: five perfectly front-facing, center-aligned, symmetrical adult faces for projection onto character heads. A different face per column looking straight into the lens, quiet resolute expression, eyes open and lips closed. Tight close-up crops fill each panel, full hairline to beard/chin clearly visible, outer ears at edges of the panels. No headgear, no accessories, no locks of hair across the face, no armor, no shoulders. Line the eyes up across the atlas. From left to right the exact faces are (1) a rugged 42 year old male knight with weathered olive skin, dark short hair swept back, squared jaw with dark stubble, strong brows, pale blue eyes and a vertical old scar over one eyebrow (2) a copper red haired adult fire sorceress, amber eyes, fair freckled complexion and high cheekbones (3) a gaunt elderly male necromancer with a shaved scalp, hollow cheeks, sharp nose, white brows, ashen pale complexion, luminous jade green irises ringed in charcoal, clean shaven (4) broad powerful druid with warm tawny brown skin, auburn and silver full beard, swept back chestnut hair with gray temples, green eyes, muted blue woad streaks across his upper cheeks (5) an adult east Asian female ranger with golden brown skin, swept back jet black hair, dark arched eyebrows, smoked eyeliner, silvery gray eyes, diagonal fine healed scar on one cheek.
BOTTOM HALF: 5 different rectangular medieval textile swatches, one per column, vertical fabric texture straight down. Each is a separate, flat, full bleed cloth panel, beautifully detailed folds from top to bottom, embroidered gold trim on both vertical edges and along the bottom, a single large centered graphic heraldic motif on each swatch, illustrated as goldwork embroidery with strong clean graphic silhouettes. From left to right (1) deep royal midnight blue cloth with a gold rising sunburst above crimson chevrons (2) crimson ruby red silk with sweeping gold phoenix wings and flames (3) deep muted purple velvet with an ivory Gothic lancet arch enclosing a small stylized skull above a green jewel (4) mossy forest green with a golden stag head and branching embroidered curling oak leaves (5) deep blue-green petrol teal with a silver hawk in flight above three chevrons. No faces in the bottom half. Avoid visible words, letters, borders between tiles, logos, watermarks, oblique angles, vignettes.
```

### hero-tailoring.webp

```text
Use case: stylized-concept
Asset type: premium hand painted medieval dark fantasy game costume material texture atlas. A single 5 by 4 grid of exactly 20 equal, edge-to-edge square texture swatches, aspect ratio 5:4 landscape, 2000 x 1600. Absolutely no gutters, borders between cells, background, lettering, symbols of text, logos or UI. Each cell of each row must be its own square FULL BLEED, completely filled. Orthographic, fronts viewed straight on, painted albedo for UV mapping on actual 3D figures. Strong graphic value shapes, precise tactile microdetails, thread and tooling, soft diffuse light with restrained highlights, somber jewel tones. No faces, no cutout silhouettes, no human figures. These are material close-ups.
Exactly five columns in this left to right order in every row: 1 weathered midnight blue and gold sun knight with a crimson accent; 2 red and antiqued gold fire sorceress; 3 charcoal purple, bone and verdigris necromancer; 4 deep moss green, fur and golden brown leather forest druid; 5 deep petrol teal and silver hawk ranger.
ROW 1, top quarter of sheet, five different square close-ups of the FRONT of medieval fantasy breastplates and tailored doublets from below the collar to the top of the belt, filling the entire square, no collar opening, no sleeves. A coherent symmetric design centered in each cell. 1 steel blue layered fluted plate cuirass with inset gold engraved sunburst ornament and dark red leather straps; 2 fitted crimson brocade bodice with overlapping golden phoenix wing appliqué and dark red crossed lacing; 3 black plum vertically pinstriped heavy leather with silver gothic metal cathedral traceries and a small jade ornament; 4 deep green quilted leather armor with tan crossed straps, fur edges and brass stag head centerpiece; 5 intricately tooled blue teal leather brigandine, layered chevrons, inset silver hawk wings, leather straps.
ROW 2: five HERALDIC TABARD fabric panels straight from belt to hem, one per column with embroidered borders on each side and along bottom edge, delicate vertical pleats. Each single large embroidered golden/silver motif centered on beautiful plain fabric surrounded with a generous field of color. 1 crimson cloth with gold sun and long rays; 2 red with gold firebird feather; 3 dark purple with tall ivory lantern and green gem; 4 forest green with gold knotwork and oak leaf; 5 petrol teal with silver arrow fletching.
ROW 3: five detailed medieval overlapping armor scale textures for shoulder and thigh defenses. The whole cell filled by four overlapping rows curving down toward the center, with chased metallic rims, scratches and etched motifs. 1 dark blue steel with antique gold edges; 2 gorgeous red and copper phoenix feathers; 3 ivory carved ribbed bone layers; 4 mossy dark bark and antiqued bronze; 5 blue teal hawk feathers with silver edges.
ROW 4: five rectangular unadorned material swatches, running top to bottom, no motifs or trim. 1 distressed dark warm brown boot leather; 2 draped crimson fabric fine vertical folds; 3 soft heather purple-black velvet fine vertical folds; 4 long tawny brown wolf fur with cream tips, falling straight down; 5 dark petrol teal weathered linen fine vertical folds. Each material runs right out to the four straight edges of its own square.
Aim for a cleanly laid out high-resolution texture artist's sheet, dramatic ornamentation with restrained colors. Exactly FIVE columns and FOUR rows.
```

### guardian-mantles.webp

```text
Use case: stylized-concept
Asset type: Square albedo atlas for four original shapechanging guardians in a dark gothic fantasy RPG. Paint an exact GRID OF FOUR EQUAL COLUMNS AND FOUR EQUAL ROWS. Sixteen tightly packed square seamless texture tiles with NO margins, NO outlines, NO labels, NO gutters. Deliver one square, richly detailed game art sheet, as high resolution as possible. Every tile is filled from edge to edge, no background anywhere. Level of quality of a meticulously hand painted AAA fantasy action game, anatomically credible, visibly painterly, beautiful bold dark-to-light value structure at thumbnail size, extremely detailed direction of individual tufts, subtle weathering and occlusion, subdued natural light. The top row is four front-facing facial texture maps. All other rows are flat surfaces photographed square-on. Every face belongs to a different creature. Same creature per COLUMN vertically.
COLUMNS left to right: 1. frost wolf, silver-grey and snowy ivory with charcoal markings, bright glacial blue eyes. 2. massive fierce grizzly, tawny cinnamon, espresso, honey highlights, deep amber eyes. 3. ancient stone guardian, an angry square carved face of blocky blue-grey granitic slate rock, fine gold mineral seams, scattered moss, luminous turquoise eyes. 4. majestic and terrifying woodland warden, black sable wolf-like face overgrown with carved dark reddish oak and gold branching patterns, pale luminous mint-green eyes.
TOP ROW across: four intensely symmetrical fierce facial maps with STRAIGHT FRONTAL GAZE only, no perspective. Crop onto the face only, no ears or horns. Each pair of eyes is spaced halfway across that tile and sits about 44% down from the top under deep angular intimidating brows. Forehead fills the top, cheek fur or layered chiseled rock extends to the sides, center bridge of the muzzle or nose runs down to the very bottom edge. No mouths, no jaws. Face painted edge to edge.
SECOND ROW across: four different ornate guardian chest surfaces. Each tile has a single exquisite small magical emblem high center and a beautiful symmetrical descending chevron pattern integrated into the entire surface. 1. deep blue crescent moon on white silver flowing wolf breast fur, ornate frost filigree. 2. small golden honey sunburst on coarse rufous dark grizzly fur. 3. turquoise luminous diamond rune inset in a carved grey megalithic tablet with cracks of glowing turquoise energy and chipped edges. 4. luminous pale green heartstone nested inside an ornate Celtic lattice of interwoven branching gold roots and dark bark, tiny green leaves.
THIRD ROW across: plain fur and rock high detail surface samples, no symbols or faces. Long wispy hair locks or strata flow strictly TOP TO BOTTOM. 1. a detailed silver-grey wolf fur pelt, 2. dense brown grizzly pelt with sienna streaks, 3. rugged slate blue rock with small islands of lichen, 4. dark sable and bronze streaked fur.
BOTTOM ROW across: closeup plain materials, no eyes or symbols. 1. snowy pale ivory fluffy fur. 2. long honey and golden umber hair tufts in bear fur. 3. layered dark grey basalt rocks with narrow occasional glowing cyan fissures and quartz flecks. 4. warm jagged oak bark with golden continuous ridges, a few little mossy patches of verdant green.
The lines between rows sit precisely at 25%,50%,75% of both dimensions. Keep this a clean usable 4x4 atlas, with neutral diffuse lighting, no shadows cast across tiles. NO typography, UI, text or signatures.
```
