/**
 * What the coast looks like along the stage. The mix of models changes with the
 * rail distance; everything follows from it, so a place looks the same every run.
 */

/**
 * `lanes` run parallel to the rail, near to far. `gap` is the share of empty
 * slots; `boats` the share of boat slots in use, `sky` what floats above.
 */
export const BIOMES = [
  {
    name: 'open islands', until: 560, boats: 0.55, sky: ['balloons', 'airship'],
    lanes: [
      { models: ['spires', 'archWide', 'palms', 'balanced'], scale: [0.65, 1.05], gap: 0.3 },
      { models: ['palms', 'village', 'cliff'], scale: [0.95, 1.25], gap: 0.05 },
      { models: ['cliff', 'village'], scale: [1.6, 2.2], gap: 0.1 },
    ],
  },
  {
    name: 'ruins', until: 1150, boats: 0.12, sky: ['balloons'],
    lanes: [
      { models: ['aqueduct', 'archBroken', 'aqueduct', 'balanced', 'spires'], scale: [0.85, 1.1], gap: 0.15 },
      { models: ['temple', 'palms', 'temple', 'cliff'], scale: [1, 1.35], gap: 0.05 },
      { models: ['wallB', 'cliff'], scale: [1.5, 1.9], gap: 0.15 },
    ],
  },
  {
    name: 'harbour', until: 1700, boats: 0.8, sky: ['airship', 'airship', 'balloons'],
    lanes: [
      { models: ['harbour', 'mesa', 'village', 'harbour', 'spires'], scale: [0.9, 1.05], gap: 0.3 },
      { models: ['village', 'cliff', 'village'], scale: [1.1, 1.35], gap: 0.05 },
      { models: ['cliff', 'wallA'], scale: [1.6, 2.1], gap: 0.1 },
    ],
  },
  {
    name: 'narrows', until: 2400, boats: 0, sky: [],
    lanes: [
      { models: ['wallA', 'wallB', 'archTwin', 'wallB', 'wallA', 'spires'], scale: [0.95, 1.2], gap: 0.02 },
      { models: ['wallB', 'wallA'], scale: [1.2, 1.5], gap: 0.1 },
      { models: ['cliff'], scale: [1.8, 2.2], gap: 0.5 },
    ],
  },
  {
    name: 'storm gate', until: Infinity, boats: 0.08, sky: [],
    lanes: [
      { models: ['balanced', 'archTwin', 'aqueduct', 'spires', 'archBroken'], scale: [0.9, 1.25], gap: 0.3 },
      { models: ['temple', 'wallB', 'mesa', 'cliff'], scale: [1.1, 1.5], gap: 0.1 },
      { models: ['wallA', 'wallB'], scale: [1.6, 2.1], gap: 0.1 },
    ],
  },
];

export const biomeAt = (distance) => BIOMES.find(({ until }) => distance < until);

/**
 * The sight every region is remembered for. `side` is -1 left, 1 right; `clear`
 * keeps other scenery away along the rail, before and after it.
 */
export const LANDMARKS = [
  { model: 'windTower', at: 330, side: 1, x: 62, turn: 0.35, clear: 46, rotor: true },
  { model: 'guardian', at: 830, side: -1, x: 52, turn: 0.5, clear: 40 },
  { model: 'skyport', at: 1380, side: 1, x: 66, clear: 44 },
  { model: 'falls', at: 2030, side: -1, x: 52, clear: 44 },
];

/** The storm gates: the first one frames the boss, others follow as the fight goes on. */
export const GATES = { from: 2790, every: 560, x: 46, clear: 40 };
