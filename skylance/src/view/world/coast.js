/**
 * What the coast looks like along the stage. The mix of models changes with the
 * rail distance; everything follows from it, so a place looks the same every run.
 */

/**
 * `lanes` run parallel to the rail, near to far. `gap` is the share of empty
 * slots; `boats` the share of boat slots in use.
 */
export const BIOMES = [
  {
    name: 'open islands', until: 560, boats: 0.55,
    lanes: [
      { models: ['spires', 'archWide', 'palms', 'mesa', 'balanced'], scale: [0.65, 1.05], gap: 0.3 },
      { models: ['palms', 'village', 'palmsB', 'cliff'], scale: [0.95, 1.25], gap: 0.05 },
      { models: ['cliff', 'village'], scale: [1.6, 2.2], gap: 0.1 },
    ],
  },
  {
    name: 'ruins', until: 1150, boats: 0.12,
    lanes: [
      { models: ['aqueduct', 'archBroken', 'aqueduct', 'balanced', 'spires'], scale: [0.85, 1.1], gap: 0.15 },
      { models: ['temple', 'palmsB', 'temple', 'cliff'], scale: [1, 1.35], gap: 0.05 },
      { models: ['wallB', 'cliff'], scale: [1.5, 1.9], gap: 0.15 },
    ],
  },
  {
    name: 'harbour', until: 1700, boats: 0.8,
    lanes: [
      { models: ['harbour', 'mesa', 'village', 'harbour', 'spires'], scale: [0.9, 1.05], gap: 0.3 },
      { models: ['village', 'cliff', 'village'], scale: [1.1, 1.35], gap: 0.05 },
      { models: ['cliff', 'wallA'], scale: [1.6, 2.1], gap: 0.1 },
    ],
  },
  {
    name: 'narrows', until: 2400, boats: 0,
    lanes: [
      { models: ['wallA', 'wallB', 'archTwin', 'wallB', 'wallA', 'spires'], scale: [0.95, 1.2], gap: 0.02 },
      { models: ['wallB', 'wallA'], scale: [1.2, 1.5], gap: 0.1 },
      { models: ['cliff'], scale: [1.8, 2.2], gap: 0.5 },
    ],
  },
  {
    name: 'storm gate', until: Infinity, boats: 0.08,
    lanes: [
      { models: ['balanced', 'archTwin', 'aqueduct', 'spires', 'archBroken'], scale: [0.9, 1.25], gap: 0.3 },
      { models: ['temple', 'wallB', 'mesa', 'cliff'], scale: [1.1, 1.5], gap: 0.1 },
      { models: ['wallA', 'wallB'], scale: [1.6, 2.1], gap: 0.1 },
    ],
  },
];

export const biomeAt = (distance) => BIOMES.find(({ until }) => distance < until);
