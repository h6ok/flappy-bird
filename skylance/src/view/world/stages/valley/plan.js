/** What lies where in Spore Valley, by metres along the rail; it follows the script of the stage. */

const REGIONS = [
  {
    name: 'mist', until: 820, cover: ['fernLow', 'tuftPale', 'bristleLow', 'fernLow'], thick: 0.55,
    lanes: [
      { models: ['parasolA', 'crowdB', 'bare', 'arch', 'parasolB', 'shelvedB'], scale: [0.85, 1.15], gap: 0.22 },
      { models: ['bare', 'parasolC', 'parasolA', 'trunkA'], scale: [1, 1.35], gap: 0.12 },
      { models: ['bare', 'parasolC', 'trunkB'], scale: [1.4, 1.9], gap: 0.15 },
    ],
  },
  {
    name: 'living ground', until: 1640, cover: ['bristleLow', 'logLow', 'tuftLow', 'fernLow', 'bloodLow'], thick: 0.6,
    lanes: [
      { models: ['horns', 'cage', 'parasolD', 'shelvedB', 'crowdA', 'falls', 'hornTall'], scale: [0.85, 1.1], gap: 0.12 },
      { models: ['parasolB', 'hornTall', 'shelvedA', 'parasolA'], scale: [1, 1.3], gap: 0.1 },
      { models: ['parasolC', 'trunkB', 'parasolA'], scale: [1.4, 1.9], gap: 0.15 },
    ],
  },
  {
    name: 'webs', until: 2600, cover: ['fernLow', 'logLow', 'tuftPale', 'fernLow'], thick: 0.6,
    lanes: [
      { models: ['shelvedA', 'bare', 'inky', 'arch', 'parasolC', 'falls', 'shelvedB'], scale: [0.9, 1.2], gap: 0.02 },
      { models: ['bare', 'parasolC', 'shelvedA', 'trunkA'], scale: [1.1, 1.4], gap: 0.02 },
      { models: ['trunkB', 'bare', 'trunkA'], scale: [1.3, 1.8], gap: 0.05 },
    ],
  },
  {
    // Walls of old trunks, close on both sides.
    name: 'roost', until: 3190, cover: ['logLow', 'bristleLow'], thick: 0.3,
    lanes: [
      { models: ['trunkA', 'inky', 'trunkB', 'shelvedA', 'trunkA'], scale: [0.75, 1], gap: 0 },
      { models: ['trunkB', 'trunkA'], scale: [1, 1.3], gap: 0 },
      { models: ['trunkA', 'trunkB'], scale: [1.4, 1.8], gap: 0.05 },
    ],
  },
  {
    // The stag has cleared everything here.
    name: 'open soil', until: 3960, cover: ['logLow', 'bristleLow'], thick: 0.22,
    lanes: [
      { models: ['logLow', 'shelvedB', 'logLow', 'cage', 'logLow'], scale: [0.8, 1.1], gap: 0.45 },
      { models: ['shelvedB', 'horns', 'crowdA'], scale: [1, 1.3], gap: 0.4 },
      { models: ['parasolC', 'bare', 'trunkB'], scale: [1.4, 1.9], gap: 0.1 },
    ],
  },
  {
    name: 'big caps', until: 4900, cover: ['tuftLow', 'fernLow', 'bloodLow', 'tuftPale', 'bristleLow'], thick: 0.8,
    lanes: [
      { models: ['crowdA', 'inky', 'horns', 'crowdB', 'falls', 'parasolD'], scale: [0.85, 1.15], gap: 0.1 },
      { models: ['parasolB', 'hornTall', 'parasolA', 'crowdB'], scale: [1.1, 1.5], gap: 0.1 },
      { models: ['parasolB', 'parasolA'], scale: [1.8, 2.5], gap: 0.05 },
    ],
  },
  {
    // Wound in silk, and quiet.
    name: 'nest', until: Infinity, cover: ['bristleLow', 'tuftPale'], thick: 0.25,
    lanes: [
      { models: ['cocoons', 'shelvedB', 'cocoons', 'falls'], scale: [0.7, 1.05], gap: 0.3 },
      { models: ['cocoons', 'bare', 'parasolC', 'cocoons'], scale: [1.1, 1.6], gap: 0.12 },
      { models: ['bare', 'trunkA', 'parasolC'], scale: [1.4, 1.9], gap: 0.1 },
    ],
  },
];

/** What the valley is remembered for. `side` is -1 left, 1 right; `clear` keeps other scenery away. */
const SIGHTS = [
  { model: 'parasolB', at: 330, side: 1, x: 50, clear: 40, size: 1.5 },
  { model: 'hornTall', at: 1130, side: -1, x: 46, clear: 34, size: 1.3 },
  // What the webs are tied to.
  ...[1690, 1880, 2080].flatMap((at, i) => [
    { model: i % 2 ? 'shelvedA' : 'trunkA', at, side: -1, x: 26, clear: 14, size: i % 2 ? 0.9 : 0.5 },
    { model: i % 2 ? 'trunkA' : 'shelvedA', at, side: 1, x: 26, clear: 14, size: i % 2 ? 0.5 : 0.9, turn: 1.4 },
  ]),
  { model: 'cage', at: 3560, side: 1, x: 44, clear: 40, size: 1.35 },
];

/** Overhead, higher than anything flies. */
const OVER = [
  { model: 'gate', at: 640, size: 1.1 },
  { model: 'veil', at: 1740, size: 1.02 }, { model: 'gate', at: 1935, size: 1, turn: Math.PI }, { model: 'veil', at: 2110, size: 1.06, turn: Math.PI },
  { model: 'gate', at: 2420, size: 1.08 },
  // The roost has a roof.
  ...Array.from({ length: 9 }, (_, i) => ({ model: i % 3 === 1 ? 'gate' : 'veil', at: 2660 + i * 58, size: 1 + (i % 2) * 0.07, turn: (i % 2) * Math.PI })),
  { model: 'gate', at: 3960, size: 1.12 },
  ...Array.from({ length: 6 }, (_, i) => ({ model: 'elder', at: 4110 + i * 138, size: 1 + (i % 3) * 0.07, turn: (i % 2) * Math.PI })),
  { model: 'gate', at: 5010, size: 1.1 },
  { model: 'loom', at: 5170, every: 290 },
];

/** The lie of the land: [metres, how far out the banks begin, how high the valley's sides are]. */
const LAND = [[-1e9, 26, 34], [800, 24, 34], [1200, 34, 26], [1700, 22, 44], [2600, 20, 62], [3150, 20, 62], [3330, 52, 24], [3850, 52, 24], [4050, 26, 40], [4850, 26, 44], [5150, 60, 30], [1e9, 60, 30]];

const smooth = (t) => t * t * (3 - 2 * t);

export function layOutValley() {
  return {
    biomes: REGIONS,
    biomeAt: (distance) => REGIONS.find(({ until }) => distance < until),
    landmarks: SIGHTS,
    spans: OVER,
    /** @returns {number} how far out the banks begin @param {0 | 1} what 1 asks for the height of the sides instead */
    landAt(distance, what) {
      let i = 1;
      while (distance > LAND[i][0]) i += 1;
      const [a, b] = [LAND[i - 1], LAND[i]];
      return a[what + 1] + (b[what + 1] - a[what + 1]) * smooth(Math.max(0, (distance - a[0]) / (b[0] - a[0])));
    },
  };
}
