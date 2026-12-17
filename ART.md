# Shardwake art sources

The four sheets were made with the built-in image generator. The original renders stay in the local generation archive. The game ships the extracted, palette-mapped PNGs. Combat, death and walk animations use the existing Splitterreiche strips.

## Rebuild

Run `node tools/engrave.mjs FIRST LATER HEROES GEAR` from the repository root with the four full-size PNGs in the order below and a sibling OpenAOS checkout. The script samples onto a pixel grid, maps each color to the nearest Splitterreiche palette entry in Oklab and updates the offline asset list. The crop boundaries match these renders. Check gutters before using different sources. Bump the service worker cache when changing shipped artwork.

The hero reference is a square contact sheet of the first frame from each `art/u/h_*.png` strip, arranged in four columns in campaign order. The remaining two squares are blank.

## FrameTone direction

- FT13 informs worn metal, ash and the small red banner.
- FT20 sets the overhead camera and clear routes.
- FT21 keeps the lower battlefield open, with the player on the left.
- FT07 restricts the light to the fracture and emerging prism.
- UI03 keeps gold trim off labels and separates selection from focus.

## Phone checks

Local browser screenshots use staged game saves. The two cinematic shots freeze the game's CSS animations to inspect the fracture and rebirth.

| Screen | Width in CSS pixels |
| --- | --- |
| [Grotto Folk](preview/painted/grotto.png) | 375 |
| [Gnawing Swarm](preview/painted/gnaw.png) | 360 |
| [Ironhewers](preview/painted/iron.png) and [small display](preview/painted/compact-iron.png) | 390 and 320 |
| [Marrow Legion](preview/painted/marrow.png) | 412 |
| [Hero and boss warning](preview/painted/hero.png) | 375 |
| [Equipment](preview/painted/gear.png) | 390 |
| [Shatter](preview/painted/shatter.png), [fracture](preview/painted/fracture.png) and [rebirth](preview/painted/prism.png) | 375 |

## Image prompts

### 1. First four armies and Shatter

FT13, FT20, FT21 and FT07 · `exec-423b80ca-3ce2-4550-bdbd-8a3c9c966b1e.png`

```text
Create one precision GAME ENVIRONMENT ATLAS. Canvas square 1536 x 1536, two equal columns by THREE equal rows of independent WIDE 3:2 landscape tiles. Each panel fills its rectangle edge to edge, NO GAPS, NO borders, no labels. Exactly 6 scenes. Each an original grimdark light isometric pixel art RPG battleground in the Shardrealms. No people, creatures, text, interface, lettering or icons anywhere. Camera fixed orthographic three-quarter overhead looking DOWN on the ground like classic 1990s pixel strategy games. No sky or horizon. Bold chunky pixel clusters, 1 pixel dark ink outlines, cold worn steel, weathering, angular light bands, muted ash, earthy midtones. Never smooth 3D. In every environment, all major scenery is grouped along the TOP 35% and very outer edges. Lower 65% of each tile is a broad EMPTY quiet trampled floor with soft sparse stone texture for two combatants to stand on. Midtone floor must read against dark steel sprites. No central props. Only tiny highlights from cold cyan shard crystals, no bloom.
TOP LEFT: Grotto Folk. An underground cavern with a dramatic jagged slate arch top left, clusters of giant shelf mushrooms with olive caps ivory gills, one small patch of cyan crystals at top right, muted mossy mud floor.
TOP RIGHT: Gnawing Swarm. A rusted mining warren. Timber mine entrance with broken grille, short curved rails and overturned ore cart up at the back, scraps of copper. Tobacco brown dry earth.
MIDDLE LEFT: Ironhewers. Brutal angled black iron and wooden spiked palisade gate topped by tusks with one torn small brick-red pennant. Black slag and a few embers against pale clay.
MIDDLE RIGHT: Marrow Legion. A sunken burial field with the giant ribcage of an ancient beast in the upper left and crooked grave slabs up at the back, violet ash haze. Cold grey earth.
BOTTOM LEFT: Shatter first keyframe. Grey circular ancient carved stone platform inset in a field of fractured black basalt floating in the void. Centered, narrow radial cyan cracks beginning to shine. No characters.
BOTTOM RIGHT: Shatter second keyframe. Same dark circular basalt arena bursting into floating angular stone islands around a SINGLE brilliant faceted vertical hexagonal pale lavender prism hovering IN THE CENTER. Sparse narrow cyan fissures, restrained magical rim light, deep negative space. No characters.
```

### 2. Remaining ten armies

FT13, FT20 and FT21 · `exec-f841be89-72bd-4dfb-9e17-8130ed6fd01d.png`

```text
One game environment texture sheet, tall PORTRAIT 1024 x 1536. EXACTLY two equal columns by FIVE equal rows. Ten different horizontal landscape panels, each a separate beautiful detailed grimdark pixel art map tile for a fantasy strategy RPG. All rectangles edge to edge, each exactly 50% canvas width and 20% canvas height. No gutters, no outlines around panels. Consistent camera for all ten: overhead isometric orthographic 3/4 looking down, NO sky or horizon. Worn grimdark light late-90s pixel art with crisp thick pixel clusters, angular shading, dark linework, ash haze. Restrained earthy palette. ALL architecture, debris and dramatic silhouettes clustered along the TOP THIRD of EACH tile; the bottom TWO THIRDS of every rectangle are a clean EMPTY muted midtone floor of trampled stone or soil seen from above to stand two large fighters on later. Low foreground contrast. No people, creatures or characters. No words, numbers, logos or UI. Subtle magic, no bloom.
Row one LEFT the Wailing Host, salt grey drowned cathedral ruins, broken lancet arches in mist hanging chains, cold blue slate. RIGHT Grovewardens, enormous ancient tangled oak roots and flat mossy steps framing an olive woodland clearing.
Row two LEFT Free Marches, a burnt medieval walled courtyard, broken trebuchet with torn blue cloth, beige flagstone court. RIGHT Blight Garden, rotting olive marsh with drooping pumpkin-sized ochre poisonous spore pods in brambles and sick brown mud.
Row three LEFT Emberbound, broken black volcanic basalt shelf, orange lava river behind it at back, dry charcoal ash floor. RIGHT Sunbrood, ancient ochre stepped temple with worn gold sun disk among tropical palms above sandy clearing.
Row four LEFT Thorn Coven, dark burgundy thorns and spires with tiny wine red leaves bordering dusty mauve courtyard. RIGHT Sky Guild, skyport of brass gears and crane over mist at the back, steel plated deck and scattered bolts.
Row five LEFT Black Pact, squat iron fort gate flanked by huge iron spikes and torn crimson banners, sooty cobblestones. RIGHT Heavenforge, towering anvil shrine in pale ashlar with navy pennants and tarnished gold edging, pale grey stone floor. All ten arenas must be separate, equal sized in a 2 by 5 grid.
```

### 3. Heroes and currencies

FT13 and UI03 · `exec-13897337-876b-474a-8fa4-116e6e085ad1.png`

```text
Repaint this reference sheet as an exquisite square 4x4 atlas of individually illustrated HERO PORTRAITS for the original Shardrealms grimdark pixel RPG. Preserve the exact 4 columns by 4 rows and identities in each square. ZOOM IN: every panel is a large cropped head-and-shoulders bust, centered, heroic, shoulders filling bottom edge, from overhead three-quarter isometric angle facing to the right, no frontal gaze. Helmet tops inside square. Charcoal ash background in every cell, muted warm rim light on silhouettes, no border, no UI, no lettering. Pixel-art like hand-pixelled late 90s dark fantasy portraits at 80x80 pixels each, large angular pixel clusters, 1px ink outlines, tight graphic shadows, edge wear, no smooth painting, no soft 3d, no photorealism. Heavy worn blackened iron, tarnished brass, faded royal blue cloth as shared team color. Unsettling strong silhouettes, closed visors or masks, never cute. No modernity. Match the reference per row:
Row 1: a long-nosed goblin shaman beneath a deep pointed dark hood, bone crescent pin; a grey rat prophet with huge curled ram horns in blue robe; a massive olive orc chieftain in jagged black helm and iron tusked jaw plate, cobalt pauldron; a pale skeletal lich with black spiked crown and violet eye fire.
Row 2: veiled ghost queen, faceless behind blue veil and narrow black crown; a feminine ancient oak spirit with bark mask and thorny branch crown; field marshal with weathered enclosed steel helm blue plume and brass pauldrons; a grotesque pallid plague giant with one curved horn, aged bronze respirator mask.
Row 3: a fire dwarf king with white braided beard, brass helm crowned with flame; a solemn brown toad sage with gold step crown; a dark masked high priestess with blood-red windswept hair; grizzled white-bearded admiral with towering navy and brass tricorne.
Row 4: a black dreadlord with pointed closed iron greathelm and ember eye slit; the Heavenlord, closed bucket helm under a distinctive tall squared dull gold crown, broad gilt shoulder plates, deep blue mantle, thin cold blue lit visor; a luminous rough cyan shard cluster item icon; a single large faceted pale lavender hexagonal prism icon. Exactly 16 aligned squares. No gutters.
```

### 4. Weapons, shields and charms

FT13 and UI03 · `exec-852d9662-b263-4455-ada8-c6c1cf3bb290.png`

```text
One precise fantasy game INVENTORY ICON SHEET. Horizontal aspect ratio 7:6. A rigid array of EXACTLY SEVEN COLUMNS and SIX ROWS, 42 square tiles, equal spacing, identical scale. Uniform solid charcoal #141217 background covering the sheet, invisible tile edges, no dividers or boxes. Each well separated isolated object fits inside the central 78% of its cell and does not touch any other. No letters, no labels, no UI. Designed to read at 32 pixels: chunky sharply faceted pixel art, clear strong silhouettes, hard edge highlights on worn chipped steel, tarnished brass, faded leather. Three-quarter overhead angled items. Single identity accent on each. Dark gothic RPG with very readable bright midtones, not cute. No glow. Seven distinct faction items per row, organized as follows.
ROW 1, seven WEAPONS pointing diagonally up right: crescent bone staff, jagged rat dagger, huge rusty orc axe, skull scepter, ghost scythe, antler club, steel broadsword.
ROW 2, seven SHIELDS: mushroom hide buckler, scrap iron shield, spiked red iron slab shield, bone skull shield, silver ghost shield, oak leaf shield, blue kite shield.
ROW 3, seven AMULETS with short chains: ivory crescent moon, bronze fangs, orc tusks, skull, blue teardrop, acorn, heraldic brass medal.
ROW 4, seven WEAPONS diagonal: plague sickle, ember axe, golden obsidian club, red barbed knife, brass pistol, black flaming sword, golden warhammer.
ROW 5, seven SHIELDS: sick green studded shield, scorched round shield, golden sun shield, thorn shield, brass cog shield, black shield with red spike, gold-trimmed navy anvil kite shield.
ROW 6, seven AMULETS with short chains: green vial, ember gem, sun medal, garnet thorns, brass compass, red eye, golden anvil.
Use exactly 7 objects on each of 6 rows. No borders, no empty cells.
```
