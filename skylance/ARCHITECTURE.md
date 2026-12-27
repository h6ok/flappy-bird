# SKYLANCE architecture

An original 3D rail shooter in the spirit of 90s console classics. All names,
craft, characters, text and sounds are original: never add assets, names or
recognisable designs from an existing game.

## Layers

| Layer | Files | Rule |
| --- | --- | --- |
| Rules | `src/sim/`, `src/core/`, `src/config.js` | Pure and deterministic. No DOM, no three.js, no `Math.random` or clocks. Unit tested. |
| View | `src/view/` | Reads the state, never changes it. |
| UI | `src/ui/`, `src/input.js`, `src/audio.js` | Reads the state and events, never changes them. |
| Wiring | `src/main.js` | Fixed 60 Hz steps, event dispatch, pause. |

`step(state, input, dt)` advances the state and appends to `state.events`.
`main.js` drains the events each frame and hands each one to every listener's
`onEvent`. Need a new effect or sound? React to an event; add a new event in the
rules if none fits. Events carry `type` and usually `x, y, z`.

Events: `start, message, boss, boost, roll, laser, charged, lock, chargeShot,
chargeBlast, bomb, spark, enemyHit, enemyDown, enemyFire, deflect, playerHit,
playerDown, item, over, clear`, and for the richer rules:

| Event | Extra fields | When |
| --- | --- | --- |
| `formation` | `bonus, count` | a whole flight was shot down |
| `chain` | `count, bonus` | one charge blast destroyed several enemies |
| `gate`, `gateMiss` | `index, count` (`passed, bonus`) | an optional hoop was threaded or missed |
| `bonus` | `kind: 'gates', count, bonus` | every hoop of a course was threaded |
| `shieldHit`, `shieldDown` | `id, enemy` | a front shield swallowed a laser, or broke |
| `mineLaunch`, `mineBlast` | (`id, radius`) | a mine was thrown, or went off |
| `warning` | `kind` | a telegraph appeared, see `state.warnings` |
| `beam` | | a light blade starts to sweep |
| `bossPhase` | `id, phase` | phase 1, 2 or 3 of the boss begins |
| `bossRam` | | the boss starts its charging pass |
| `cry` | `id, enemy, kind` | voice of a creature: `call`, `threat`, `hurt` or `sink` |
| `partDown` | `id, enemy, part, radius, score` | a part of a machine was destroyed |
| `leader`, `strike` | `id, x, y, z` (`seconds`; `radius`) | lightning has chosen its lane; one of its three feet comes down (0.16 s apart) |
| `weather` | `rain, ceiling, seconds` | the rain changes within `seconds` |
| `gust` | `x, y, seconds` | the wind pushes the ship that way |
| `loom` | `id, radius, seconds` | something huge is above: look up |
| `bossBurst` | `radius` | secondary explosions while the boss reels from losing a part, or sinks |

`enemyDown` has the `radius` of the fireball; it is halved for a mine set off by
another blast, so that a chain of them does not hide the target.
`enemyHit` has `part` and the position of that part for machines with parts;
`spark` has `armor: true` when closed armour was hit; `over` and `clear` have
`stats` and `rank`.

## Rules

| File | Content |
| --- | --- |
| `sim/game.js` | step order, flying, guns, shots, hoops, hazards |
| `sim/combat.js` | damage, kills, bonuses, drops, losing a life |
| `sim/enemies.js` | enemy types; `sim/harrow.js` (mid-boss), `sim/warden.js` (boss) |
| `sim/paths.js`, `sim/stage.js`, `sim/script.js` | flight paths, the stages, the words their scripts are written in |
| `sim/reef/` | creatures of the reef: `finling.js` (shoal), `anemone.js`, `jelly.js`, `crab.js`, `needle.js`, `wrecker.js` (mid-boss), `omen.js` (the boss passing below, a `ghost`: cannot be hit), `groups.js` (curtains, shoals and stitches for scripts), `stage.js` (the script), `undertow.js` (boss), `serpent.js` (its body as points on a track) |
| `sim/valley/` | creatures of Spore Valley, which come to the light of a full charge: `moth.js`, `borer.js`, `pod.js`, `spinner.js`, `stag.js` (mid-boss), `velvet.js` (boss), `groups.js` (flocks, roosts, burrows, webs), `stage.js`. A stage in `DRAFTS` of `sim/stage.js` starts by its id, but is not in the list of stages yet |
| `sim/canopy/` | the storm: `lightning.js` (strikes that follow the ship, then lock), `wind.js`, `shrike.js`, `lantern.js`, `ray.js`, `eel.js`, `mantle.js` (mid-boss), `nimbus.js` (boss), `attacks.js` (what both have in common), `groups.js`, `stage.js`. A draft too |
| `sim/core.js` | `emit`, radio queue (`say`), enemy fire, `warn` |
| `sim/results.js` | `rankOf(state)`: S, A, B, C or D |
| `sim/bot.js` | test pilots for balancing |

State for the view and UI, besides the basics:

- `player.lockPoint`: `{x, y, z}` or null. Draw the lock marker here: on large
  machines it is the locked part, not the centre of the enemy.
- `enemies[].telegraph`: 0..1 during the last moments before a shot or dash;
  `shield`, `maxShield`, `shieldFlash`; `vx, vy, vz`.
- `enemies[].parts` (harrow, warden): `[{name, x, y, z, radius, hp, maxHp, open,
  hitFlash, charge}]`, positions relative to the enemy. Only `open` parts can be
  hurt. The enemy's `hp` is the sum of its parts, so a boss bar can use it.
- `enemies[].bossPhase` (1..3) and `mode` of the warden: `rise, rest, fan, wall,
  bladeV, bladeH, mines, ram, return, overheated, stagger, dying`.
- `warnings`: `[{id, kind, x, y, z, hw, hh, t, duration}]`, `t` counts down.
  Kinds: `beam`, `lane`, `dash` mark danger, `gap` marks the safe spot, `rear`
  announces craft from behind the camera. A `lane` of lightning has `follows`: `true`
  while it keeps to the ship (lead it), `false` once it is locked (leave it).
- `bolts`: strikes on their way; `storm`: the thunderhead of the script that sends them;
  `wind`: what pushes the ship now.
- `beams`: live light blades `[{id, kind: 'vertical'|'horizontal', x, y, z, hw,
  hh, hd, t, from}]`. `living`: a breath; `dust` too: a wall of dust from wings.
- `gates`: optional hoops `[{id, x, y, z, r, index, count, state: 'open'|'passed'|'missed'}]`.
- `enemyShots[].heavy`: fired by a large machine.
- `stats`: `{shotsFired, shotsHit, damageTaken, maxChain, itemsCollected,
  formations, enemiesSpawned, gates}`.
- `startGame(state, { difficulty: 'easy' | 'normal' | 'hard' })`, kept in
  `state.difficulty`. Its settings are `DIFFICULTY` in `config.js`; besides
  multipliers, hard adds shots to every salvo, leads its aim, shortens warnings
  and uses other boss attack orders.

## World

Units are metres. The ship flies towards -Z with `player.z = -distance`; +X is
right, +Y is up, and the ground is `y = 0`. The ship stays inside `BOUNDS`.
Fixed stage entries spawn `SPAWN_AHEAD` metres ahead; enemies on a path and radio
lines start when the ship reaches their `at`. The scene moves past the
camera, so scenery has to be recycled relative to `player.z`.

## View parts

Every part is `createX(scene)` returning `update(state, dt, time)` and
`onEvent(event)`. `dt` is 0 while paused. Use `createEntityPool` for anything
that maps one-to-one to simulated entities.

Look:

- Bloom starts at linear brightness 1.0. Anything that should glow (lasers,
  engines, explosions) needs a colour above 1, e.g. `color.multiplyScalar(2.5)`.
- Craft use `MeshStandardMaterial`; reflections come from `scene.environment`.
  Opaque meshes attached before the object joins the scene get shadows
  automatically.
- Glowing amber bands mean "solid, will hurt". Keep amber off harmless scenery;
  decorative lights are teal.
- Never toggle lights or `castShadow` at runtime: it recompiles shaders. Anything
  that first appears in flight needs a hidden sample before the start-up compile.
- The coast changes with distance. Its regions, landmarks and storm gates are in
  `view/world/coast.js`, placed as shares of the stage length; a test checks that
  scenery never hides a fight.
- Negative values of the `glow` vertex attribute mark materials instead of light:
  -1 rock, -2 to -3 flag, -4 falling water.
- The world starts in stages behind the menu, and `world.work(ms)` builds the
  remaining models between frames. With `?debug` everything is built at once.
- Scenery, obstacle and item models are registries of factories in
  `view/world/models/`, separate from placement.

Creatures live in `view/creatures/`, apart from the machines: `tools/creatures/bake.js`
sculpts them from distance fields and sheets (`node skylance/tools/creatures/bake.js [name …]`)
into `assets/<stage>/<name>.bin`; `load.js` reads those, `school.js` draws all of a kind in
one call with four bones per vertex, `skin.js` is the material of them all, and one file per
creature moves the bones. They are loaded by `enemyViews.prepare(stage)`.

Only `prepare(stageId)` of the enemy views loads creatures; no other stage pays for
them. `setQuality({ shadows })` of the same views switches giants to a coarser body.
What a giant shows while it swims below the surface, its shadow and its eyes, is
`view/creatures/shade.js`, its breath (a beam marked `living`: body, front and drops in one draw call) in `view/creatures/breath.js`.
Dust clapped out of wings (`dust`) is `dust.js`. A body with `gone` below 0 is hidden in
mist: grain by grain it goes, until at -1 only the slits of its eyes burn. The creatures of
two stages are kept, the one on show and the one prepared last.

Flags of a type in `ENEMIES`: `living` (`true`, `'insect'`, `'plant'`, `'storm'`, `'jelly'`), `touchy` (the aim
assist of the lasers leaves it alone), `bystander` (`true`, or the name of the path on which
it is one: downing it helps the rank, letting it pass costs nothing). `onDown(state, e, source)` learns what killed it.
`struck(state, e, bolt)` replaces the harm that lightning does, `rod` is how far beside its lane it still finds the creature.

A long body (`spine`) stops shots; the rules of the boss decide what its touch does.
A boss that is not killed has `updateBeaten` and stays in `state.enemies` until it is
`done`; its views listed with `swimsOff` do not dissolve on `enemyDown`.

Enemy models: `view/enemies/models/<type>.js` builds one merged geometry whose
vertices know their joint (`forge.js`, with the paints of `paint.js`). All copies
of a type are drawn by one instanced call (`fleet/fleet.js`): the matrix and the
look of every joint (hit flash, damage, lamp power, heat) go to the vertex shader
in a small texture. `animate.js` moves the joints, `fleet/shaders.js` paints
panels, stone, rust and burns, `fleet/lights.js` draws orbs, flames, shields and
wakes. Lights use red and magenta (weak points magenta): amber means a solid
obstacle, teal a safe place. Joints named like the parts in the rules have to
stay; `<part>Wreck` replaces a destroyed part. `showpiece.js` poses a model for
`scripts/skylance-models.js`.

## Constraints

- Runs both bundled and straight from source: relative imports only, plus
  `three` and `three/addons/…`. A new addon has to be listed in
  `scripts/vendor-three.js`, followed by `npm run vendor`.
- No other dependencies. Geometry, textures and sound are generated in code, or baked
  ahead into files by our own scripts within the budget of `CAMPAIGN.md`. Nothing is downloaded.
- 60 fps on a mid-range phone: share geometry and materials, instance repeated
  scenery, allocate nothing per frame in hot paths, dispose what you remove,
  stay below about 150 draw calls.
- Respect `prefers-reduced-motion` for shake, flashes and heavy motion.

## Checks

- `npm test`: rules
- `npm run test:e2e`: both ways of serving the page
- `node scripts/skylance-shots.js <dir>`: renders the key moments to PNG. Look
  at them before calling visual work done.
- `node scripts/skylance-models.js <dir>`: turntables of the craft and enemies.
- `?debug` exposes `window.skylance` (`state`, `start`, `advance`) and stops the
  real-time loop.
