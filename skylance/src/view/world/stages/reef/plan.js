/** What lies where along the Sunken Reef. Positions are shares of the stage length; 1 is where the boss rises. */

const REGIONS = [
  {
    name: 'lagoon', until: 0.15, cover: ['moundLow', 'bushLow', 'tableLow', 'stoneLow'], thick: 0.4,
    lanes: [
      { models: ['brainSmall', 'thicket', 'archWide', 'tables', 'fan'], scale: [0.7, 1.05], gap: 0.3 },
      { models: ['tables', 'brain', 'bankA'], scale: [0.9, 1.3], gap: 0.2 },
      { models: ['bankA', 'bankB'], scale: [1.3, 1.8], gap: 0.2 },
    ],
  },
  {
    name: 'coral gardens', until: 0.33, cover: ['bushLow', 'tableLow', 'fanLow', 'moundLow', 'bushLow', 'pipesLow'], thick: 0.7,
    lanes: [
      { models: ['tables', 'organ', 'archWide', 'thicket', 'fan', 'archTall', 'brain'], scale: [0.85, 1.15], gap: 0.05 },
      { models: ['tablesTall', 'bankA', 'organTall', 'brain'], scale: [1, 1.4], gap: 0.05 },
      { models: ['bankB', 'bankA'], scale: [1.5, 2], gap: 0.1 },
    ],
  },
  {
    name: 'kelp towers', until: 0.53, cover: ['stoneLow', 'fanLow', 'moundLow'], thick: 0.5,
    lanes: [
      { models: ['kelp', 'kelpHigh', 'brainSmall', 'kelp', 'fan', 'kelpHigh'], scale: [0.8, 1.1], gap: 0.04 },
      { models: ['kelpHigh', 'kelp', 'tablesTall'], scale: [1, 1.35], gap: 0.05 },
      { models: ['bankB'], scale: [1.4, 1.9], gap: 0.3 },
    ],
  },
  {
    name: 'ship graves', until: 0.73, cover: ['stoneLow', 'bushLow', 'tableLow', 'moundLow'], thick: 0.4,
    lanes: [
      { models: ['galleon', 'thicket', 'organ', 'galleon', 'archWide', 'fan'], scale: [0.85, 1.1], gap: 0.18 },
      { models: ['stern', 'bankA', 'galleon', 'bow', 'bankA'], scale: [1, 1.2], gap: 0.1 },
      { models: ['bankB', 'bow', 'bankB'], scale: [1.4, 1.8], gap: 0.15 },
    ],
  },
  {
    name: 'glow gardens', until: 0.925, cover: ['bushLow', 'tableLow', 'fanLow', 'moundLow', 'bushLow', 'tableLow', 'pipesLow'], thick: 0.75,
    lanes: [
      { models: ['organTall', 'tables', 'fan', 'archTall', 'organ', 'thicket', 'tablesTall'], scale: [0.9, 1.2], gap: 0.04 },
      { models: ['tablesTall', 'organTall', 'brain', 'kelpHigh'], scale: [1.1, 1.5], gap: 0.05 },
      { models: ['bankB', 'bankA'], scale: [1.5, 2.1], gap: 0.1 },
    ],
  },
  {
    // The floor falls away; what is left stands in a wide ring.
    name: 'blue hole', until: Infinity,
    lanes: [
      { models: ['organTall', 'archTall', 'tablesTall'], scale: [1, 1.3], gap: 0.5 },
      { models: ['organTall', 'tablesTall', 'bankB'], scale: [1.2, 1.6], gap: 0.2 },
      { models: ['bankB', 'bankA'], scale: [1.8, 2.4], gap: 0.1 },
    ],
  },
];

/** What the reef is remembered for. `side` is -1 left, 1 right; `clear` keeps other scenery away. */
const SIGHTS = [
  { model: 'tablesTall', at: 0.05, side: -1, x: 58, clear: 40, size: 1.25 },
  { model: 'galleon', at: 0.4, side: 1, x: 44, turn: 0.5, clear: 34, size: 1.1 },
  // The liner that broke in two: the channel runs between its halves.
  { model: 'bow', at: 0.622, side: -1, x: 52, turn: -2.35, clear: 66, size: 1.28 },
  { model: 'stern', at: 0.637, side: 1, x: 54, turn: -2.5, clear: 66, size: 1.28 },
  { model: 'mother', at: 0.845, side: -1, x: 74, clear: 74, size: 1.06 },
];
/** Vaults over the channel, higher than anything flies: a nave of three, one behind the wreck, one at the edge of the deep. */
const NAVE = [0.243, 0.262, 0.281, 0.7, 0.955];

/** Depth of the channel along the way: [share, metres]. */
const DEPTHS = [[-1, 4.4], [0.12, 5], [0.24, 7], [0.36, 8.5], [0.52, 9], [0.62, 8], [0.72, 6.5], [0.84, 7.5], [0.93, 9], [0.985, 60], [99, 60]];

const smooth = (t) => t * t * (3 - 2 * t);

export function layOutReef(length) {
  const biomes = REGIONS.map((region) => ({ ...region, until: region.until * length }));
  return {
    biomes,
    biomeAt: (distance) => biomes.find(({ until }) => distance < until),
    landmarks: SIGHTS.map((sight) => ({ ...sight, at: Math.round(sight.at * length) })),
    spans: [
      ...NAVE.map((at, i) => ({ model: 'nave', at: Math.round(at * length), size: 1 + (i % 2) * 0.08, turn: (i % 2) * Math.PI })),
      // In the ring around the boss they return as the fight goes on.
      { model: 'nave', at: length + 330, every: 620, size: 1.15 },
    ],
    depthAt(distance) {
      const share = distance / length;
      const i = DEPTHS.findIndex(([at]) => share < at);
      if (i < 1) return DEPTHS[i ? DEPTHS.length - 1 : 0][1];
      const [[a, from], [b, to]] = [DEPTHS[i - 1], DEPTHS[i]];
      return from + (to - from) * smooth((share - a) / (b - a));
    },
  };
}
