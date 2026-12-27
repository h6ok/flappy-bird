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
playerDown, item, over, clear`.

## World

Units are metres. The ship flies towards -Z with `player.z = -distance`; +X is
right, +Y is up, and the ground is `y = 0`. The ship stays inside `BOUNDS`.
Stage entries spawn `SPAWN_AHEAD` metres ahead. The scene moves past the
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
- The coast changes with distance; its regions are in `view/world/coast.js`.
- Scenery, obstacle and item models are registries of factories in
  `view/world/models/`, separate from placement.

## Constraints

- Runs both bundled and straight from source: relative imports only, plus
  `three` and `three/addons/…`. A new addon has to be listed in
  `scripts/vendor-three.js`, followed by `npm run vendor`.
- No other dependencies and no binary assets: geometry, textures and sound are
  generated in code.
- 60 fps on a mid-range phone: share geometry and materials, instance repeated
  scenery, allocate nothing per frame in hot paths, dispose what you remove,
  stay below about 150 draw calls.
- Respect `prefers-reduced-motion` for shake, flashes and heavy motion.

## Checks

- `npm test`: rules
- `npm run test:e2e`: both ways of serving the page
- `node scripts/skylance-shots.js <dir>`: renders the key moments to PNG. Look
  at them before calling visual work done.
- `?debug` exposes `window.skylance` (`state`, `start`, `advance`) and stops the
  real-time loop.
