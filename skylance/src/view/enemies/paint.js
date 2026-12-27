/**
 * Colours and finishes of the machines from the deep. See `Paint` in
 * ship/model/kit.js; `detail` also picks the surface: 0..1 is painted plate and
 * how much of the panel pattern shows, STONE is masonry, RUST is metal that
 * has spent years under water.
 */
export const STONE = 2;
export const ROCK = 2.3; // the same without the courses
export const RUST = 3;

export const PAINT = {
  // Dark, slightly violet bodies stand out against sky, haze and sea alike.
  night: { hex: '#241d3a', rough: 0.4, metal: 0.3 },
  plum: { hex: '#44345f', rough: 0.42, metal: 0.25 },
  ash: { hex: '#6d6385', rough: 0.45, metal: 0.3 },
  crimson: { hex: '#b00d1c', rough: 0.34, metal: 0.12, detail: 0.6 },
  blood: { hex: '#6d0a1e', rough: 0.4, metal: 0.2, detail: 0.6 },
  bone: { hex: '#dccfb8', rough: 0.42, metal: 0.05, detail: 0.7 },
  coal: { hex: '#0c0a14', rough: 0.7, metal: 0.2, detail: 0 },
  steel: { hex: '#8a8496', rough: 0.3, metal: 0.92, detail: 0 },
  iron: { hex: '#3b3646', rough: 0.42, metal: 0.85, detail: 0 },
  // The Warden and everything built from its reef.
  rock: { hex: '#4a4456', rough: 0.92, metal: 0, detail: ROCK },
  masonry: { hex: '#83788c', rough: 0.86, metal: 0, detail: STONE },
  chalk: { hex: '#b3a9b4', rough: 0.85, metal: 0, detail: STONE },
  copper: { hex: '#9c4f28', rough: 0.42, metal: 0.75, detail: RUST },
  verdigris: { hex: '#2f8576', rough: 0.6, metal: 0.45, detail: RUST },
  hulk: { hex: '#3d3348', rough: 0.6, metal: 0.55, detail: RUST },
  shell: { hex: '#cfc4b4', rough: 0.8, metal: 0, detail: 0 },
  // Lamps: roughness above 1 is their strength, metal 1 follows the charge.
  eye: { hex: '#ff1a2a', rough: 1.17, metal: 0, detail: 0 },
  slit: { hex: '#ff1424', rough: 1.12, metal: 0, detail: 0 },
  hot: { hex: '#ff1240', rough: 1.18, metal: 1, detail: 0 },
  hotDim: { hex: '#a80a3c', rough: 1.12, metal: 1, detail: 0 },
  vent: { hex: '#ff2408', rough: 1.1, metal: 0, detail: 0 },
  weak: { hex: '#ff1064', rough: 1.17, metal: 0, detail: 0 },
  weakHot: { hex: '#ff5a98', rough: 1.26, metal: 0, detail: 0 },
  weakDim: { hex: '#8c0a48', rough: 1.1, metal: 0, detail: 0 },
  // Burnt-out sockets: far from the amber of solid obstacles, and they cool down.
  cinder: { hex: '#6a0207', rough: 1.08, metal: 1, detail: 0 },
  safe: { hex: '#22ffb4', rough: 1.12, metal: 1, detail: 0 },
};
