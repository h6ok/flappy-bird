# SKYLANCE campaign

The plan for growing SKYLANCE from one stage to a campaign with a story and
living monsters. `ARCHITECTURE.md` holds the technical rules; this file says what
is to be built. Everything is original: no names, creatures, designs, music or
plots from an existing work.

## Story

The lamps along the coast were never built to keep the crew out. They kept
something asleep.

1. **Azure Coast.** Lancer One breaks through and silences the Warden, the last
   lighthouse still burning. Its lamp goes out, and the sea goes quiet. Then
   something below answers. Quill, who once tended these lamps, says nothing.
2. **Sunken Reef.** The water glows and the reef is alive. The first creature
   rises from the wrecks. Quill admits what the lamps were for.
3. **Spore Valley.** The dream of the thing below seeps inland and grows a
   brood. Tobi's nerve is tested. The second lamp stands here, overgrown.
4. **Storm Canopy.** Above the clouds the creatures flee upwards, away from
   what is waking. Mara leaves her post at flight control and flies.
5. **Sleeper's Deep.** The sea opens. The Sleeper is no villain: it is old,
   frightened by the dark, and dangerous. It cannot be killed, only calmed. The
   last act is to light the lamp again, with Quill at the lamp.

Tone: warm crew, wonder before horror, a little humour. Suited to all ages: no
gore, wounds glow and creatures dissolve into light or swim away. Lines are
short enough for the radio (see `ui/radio.js`), in English and Japanese.

## Stages

| # | id | Name | Place | Creatures | Boss |
| --- | --- | --- | --- | --- | --- |
| 1 | `coast` | Azure Coast 紺碧の海岸 | done | machines | Warden ウォーデン (machine) |
| 2 | `reef` | Sunken Reef 沈める珊瑚礁 | shallow glowing sea, coral arches, ship graves, kelp towers, evening turning to night | shoals of fin-winged swimmers, spitting anemones, armoured crabs, drifting jellies | Undertow アンダートウ, a giant sea serpent |
| 3 | `valley` | Spore Valley 胞子の谷 | giant mushrooms, vines, mist, shafts of light | moths, burrowing worms, seed pods, a stag beetle as mid-boss | Velvet Queen ヴェルヴェット・クイーン, mother of the brood |
| 4 | `canopy` | Storm Canopy 嵐の天蓋 | towers of cloud, lightning, floating islands | sky rays, storm eels, flocks | Nimbus ニンバス, a jellyfish the size of a thunderhead |
| 5 | `deep` | Sleeper's Deep 眠りの淵 | an opened sea, walls of water, ruins, stars below | dream versions of earlier creatures | The Sleeper スリーパー |

Stage 2 is built first and completely, as the measure for the others. Then one
stage after the other. Stage 1 keeps its look and its difficulty.

## Monsters

- They must read as alive: breathing, blinking, muscles and fins that follow
  through, a look at the player before an attack, pain, fear and temper. Bodies
  bend along a spine; nothing turns on a hinge.
- Large ones have parts (`parts`, see `ARCHITECTURE.md`) that are organs: glands,
  eyes, fins, a throat that opens for an attack. The existing damage rules apply.
- Lights stay in the language of the game: magenta marks a weak point, amber a
  solid obstacle, teal a safe place. Bodies may have any other colour.
- Every attack is announced by the body and by `state.warnings`, and can be
  avoided. Bosses have three phases and a moment to remember in each.

## Size

GitHub Pages serves up to 1 GB and about 100 GB of traffic a month, both soft
limits. Size is not a goal of its own: what counts is what a player sees.

- The first screen needs no more than about 3 MB. A stage may bring up to 25 MB,
  loaded while its briefing is shown and never in play. The whole campaign stays
  below 300 MB, so that a month of traffic is hundreds of full plays, not a hundred.
- Assets may be baked ahead into files (meshes, textures, animation, music, story
  pictures). They have to be made by our own scripts, kept in `skylance/tools/`,
  from nothing but code. No downloaded assets, no paid services.
- Files live in `skylance/assets/<stage>/` and are loaded by URLs that work both
  bundled and from source: `new URL('…', import.meta.url)`.
- Every version of a binary file stays in the git history for good. Commit it
  when it is finished, not on every try.
- What generates quickly in the browser stays code.

## Contracts

| What | How |
| --- | --- |
| Start a stage | `startGame(state, { stage: 'reef', difficulty, seed })`; the `start` event has `stage` |
| Stage script | `STAGES` in play order: `{ id, name, length, boss, bossCall: { speaker, text }, script }` |
| Menu to game | `onAction('start', { stage })`; without a stage the same one starts again |
| Load a stage | `await view.prepare(stageId, onProgress)`; resolves when it can start without a hitch, at once if it is loaded already. `main.js` waits for it before `startGame` |
| Look of a stage | `src/view/world/stages/<id>.js`: light, sky, haze, water, ground, scenery and landmarks by distance. What every stage shares stays in `src/view/world/` |
| Creature models | `src/view/creatures/`, separate from the machines in `src/view/enemies/`; both follow the same enemy state |
| Story | `src/ui/story/`: scenes as data `{ id, picture, lines: [{ speaker, text }] }`, before and after each stage; can be skipped, never shown again unasked |
| Progress | `src/ui/settings.js`: stages open once the one before is cleared, on any difficulty; best result per stage and difficulty. Records saved before the campaign count for `coast` |
| Creatures in effects | `living: true` (sea), `'insect'` or `'plant'` on the type in `ENEMIES`, or on the event, which wins (`bossBurst` needs it there): light instead of fire, ripples instead of sparks. The skin itself reacts through `hitFlash` |
| Long bodies | `enemies[].spine: [{ x, y, z, radius }]`, relative to the enemy, head first |
| Creature shots | `enemyShots[].kind = 'spat'`, or `'silk'` with a thread behind it |
| Valley events | `spores` and `silk` `{ x, y, z, radius }`; spores nearby also dust the craft. `breach` and `dive` throw up soil there |
| Creature events | `splat` and `ink` `{ x, y, z, radius }`; `breach` and `dive` `{ id, x, z, radius }`; `coil` `{ id, radius, seconds }`. The camera reacts from radius 5 |
| Creatures of the storm | `living: 'storm'` (charge that jumps between the pieces) or `'jelly'` (a hollow bell that deflates), used like the kinds above |
| Lightning | `leader { id, x, y, z, seconds, top? }` announces a strike, `strike { id, x, y, z, radius }` lets it hit; the same `id` keeps the path. At most one flash in 0.42 s |
| Light of a strike | `skyLight { value, x, y, z }` in `src/view/effects/flashes.js`, `value` 0..1 after the flash limit. Whatever a strike should light reads it, the sky of a stage as well |
| Storm shots | `enemyShots[].kind = 'spark'`: ball lightning |
| Weather | `weather { rain, ceiling, seconds }`: rain 0..1, height of the clouds, seconds the change takes |
| Wind | `gust { x, y, seconds }`, `x` and `y` -1..1: the camera and the rain lean with it; what it does to the craft is up to the rules |
| Something vast | `loom { id, radius, seconds }`: the camera looks up at it, from radius 5 |
| Creature voices | `cry { id, enemy, kind, x, y, z }`, `kind` one of `call`, `threat`, `hurt`, `sink`; small creatures send only `sink`. The audio picks the voice by type |

A stage goes public only when it can be played from its briefing to the end.
Until then it is not in `STAGES` on `main`.
