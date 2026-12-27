/**
 * What the coast looks like along the stage. The mix of models changes with the
 * rail distance; everything follows from it, so a place looks the same every run.
 * Positions are shares of the stage length: 1 is where the boss surfaces.
 */
import { STAGES } from '../../sim/stage.js';

/**
 * `lanes` run parallel to the rail, near to far. `gap` is the share of empty
 * slots; `boats` the share of boat slots in use, `sky` what floats above. Every
 * region comes in two moods, so that it develops on the way.
 */
const REGIONS = [
  {
    name: 'open islands', until: 0.115, boats: 0.55, sky: ['balloons', 'airship'],
    lanes: [
      { models: ['spires', 'archWide', 'palms', 'balanced'], scale: [0.65, 1.05], gap: 0.3 },
      { models: ['palms', 'village', 'cliff'], scale: [0.95, 1.25], gap: 0.05 },
      { models: ['cliff', 'village'], scale: [1.6, 2.2], gap: 0.1 },
    ],
  },
  {
    // The islands close up: higher rocks, fewer beaches.
    name: 'lighthouse strait', until: 0.215, boats: 0.4, sky: ['balloons'],
    lanes: [
      { models: ['archTwin', 'mesa', 'spires', 'archWide'], scale: [0.8, 1.2], gap: 0.2 },
      { models: ['cliff', 'palms', 'cliff'], scale: [1.05, 1.4], gap: 0.05 },
      { models: ['village', 'cliff'], scale: [1.7, 2.2], gap: 0.1 },
    ],
  },
  {
    name: 'ruins', until: 0.335, boats: 0.12, sky: ['balloons'],
    lanes: [
      { models: ['aqueduct', 'archBroken', 'aqueduct', 'balanced', 'spires'], scale: [0.85, 1.1], gap: 0.15 },
      { models: ['temple', 'palms', 'temple', 'cliff'], scale: [1, 1.35], gap: 0.05 },
      { models: ['wallB', 'cliff'], scale: [1.5, 1.9], gap: 0.15 },
    ],
  },
  {
    // The old city proper: temples down to the water.
    name: 'temple bay', until: 0.44, boats: 0.05, sky: [],
    lanes: [
      { models: ['temple', 'archBroken', 'temple', 'aqueduct'], scale: [0.75, 1], gap: 0.25 },
      { models: ['aqueduct', 'temple', 'wallB'], scale: [1.4, 1.8], gap: 0.1 },
      { models: ['wallB', 'temple'], scale: [1.6, 2.1], gap: 0.1 },
    ],
  },
  {
    name: 'harbour', until: 0.56, boats: 0.8, sky: ['airship', 'airship', 'balloons'],
    lanes: [
      { models: ['harbour', 'mesa', 'village', 'harbour', 'spires'], scale: [0.9, 1.05], gap: 0.3 },
      { models: ['village', 'cliff', 'village'], scale: [1.1, 1.35], gap: 0.05 },
      { models: ['cliff', 'wallA'], scale: [1.6, 2.1], gap: 0.1 },
    ],
  },
  {
    // Leaving town: gardens, boats and the first high walls behind them.
    name: 'garden shore', until: 0.655, boats: 0.7, sky: ['balloons', 'airship'],
    lanes: [
      { models: ['palms', 'village', 'archWide', 'mesa'], scale: [0.85, 1.1], gap: 0.25 },
      { models: ['cliff', 'village', 'palms'], scale: [1.1, 1.4], gap: 0.05 },
      { models: ['wallA', 'wallB'], scale: [1.5, 2], gap: 0.05 },
    ],
  },
  {
    name: 'narrows', until: 0.79, boats: 0, sky: [],
    lanes: [
      { models: ['wallA', 'wallB', 'archTwin', 'wallB', 'wallA', 'spires'], scale: [0.95, 1.2], gap: 0.02 },
      { models: ['wallB', 'wallA'], scale: [1.2, 1.5], gap: 0.1 },
      { models: ['cliff'], scale: [1.8, 2.2], gap: 0.5 },
    ],
  },
  {
    // The canyon breaks up into stacks and arches, with the old aqueduct between.
    name: 'broken narrows', until: 0.925, boats: 0, sky: [],
    lanes: [
      { models: ['spires', 'wallB', 'archTwin', 'balanced', 'aqueduct', 'wallA'], scale: [1.05, 1.35], gap: 0.12 },
      { models: ['wallA', 'cliff', 'wallB'], scale: [1.2, 1.6], gap: 0.08 },
      { models: ['wallB'], scale: [1.7, 2.2], gap: 0.3 },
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

/**
 * The sights a region is remembered for: one early, one late. `side` is -1 left,
 * 1 right; `clear` keeps other scenery away along the rail, before and after it.
 */
const SIGHTS = [
  { model: 'windTower', at: 0.075, side: 1, x: 62, turn: 0.35, clear: 46, rotor: true },
  // A wind farm on both shores.
  { model: 'windTower', at: 0.168, side: -1, x: 64, turn: 0.3, clear: 40, rotor: true },
  { model: 'windTower', at: 0.205, side: 1, x: 78, turn: 0.5, clear: 40, rotor: true },
  { model: 'guardian', at: 0.285, side: -1, x: 52, turn: 0.5, clear: 40 },
  // Two guardians watch the way into the harbour.
  { model: 'guardian', at: 0.432, side: -1, x: 56, turn: 0.35, clear: 40 },
  { model: 'guardian', at: 0.432, side: 1, x: 56, turn: 0.35, clear: 40 },
  { model: 'skyport', at: 0.52, side: 1, x: 66, clear: 44 },
  { model: 'skyport', at: 0.625, side: -1, x: 72, turn: 0.4, clear: 44 },
  { model: 'falls', at: 0.735, side: -1, x: 52, clear: 44 },
  // The canyon ends between two falls.
  { model: 'falls', at: 0.88, side: -1, x: 54, clear: 44 },
  { model: 'falls', at: 0.9, side: 1, x: 54, clear: 44 },
];

/** Metres from the boss's entrance to the first gate: it frames the boss once the warning has cleared. */
const GATE_BEYOND = 330;

/** Lay the coast out along a stage `length` metres long. */
export function layOutCoast(length) {
  const biomes = REGIONS.map((region) => ({ ...region, until: region.until * length }));
  return {
    biomes,
    landmarks: SIGHTS.map((sight) => ({ ...sight, at: Math.round(sight.at * length) })),
    /** The storm gates: the first one frames the boss, others follow as the fight goes on. */
    gates: { from: length + GATE_BEYOND, every: 560, x: 46, clear: 40 },
    biomeAt: (distance) => biomes.find(({ until }) => distance < until),
  };
}

export const COAST = layOutCoast(STAGES[0].length);
