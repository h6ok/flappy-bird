/** Procedural textures of the hull: panel detail, its normal map and the decal sheet. */
import * as THREE from 'three';
import { createRng } from '../../../core/math.js';
import { finish, inPortions } from '../steps.js';

/** Metres covered by one repeat of the panel texture. */
export const TILE = 2.2;
const SIZE = 512;
const ROWS = 64; // of pixels made between two yields

/** Cells of the decal sheet, numbered row by row. */
export const DECAL = { NUMBER: 0, INSIGNIA: 1, HAZARD: 2, NO_STEP: 3, RESCUE: 4, STENCIL: 5, CHEVRON: 6, NAME: 7 };
export const DECAL_COLUMNS = 2;
export const DECAL_ROWS = 4;

function canvas(width, height) {
  const element = document.createElement('canvas');
  element.width = width;
  element.height = height;
  return element.getContext('2d', { willReadFrequently: true });
}

/** Cut a rectangle into panels at uneven places. */
function split(x, y, w, h, rng, out) {
  const large = Math.max(w, h);
  if (large < 100 || (large < 230 && rng() < 0.42)) {
    out.push([x, y, w, h]);
    return;
  }
  const cut = 0.32 + rng() * 0.36;
  if (w > h) {
    const k = Math.round(w * cut);
    split(x, y, k, h, rng, out);
    split(x + k, y, w - k, h, rng, out);
  } else {
    const k = Math.round(h * cut);
    split(x, y, w, k, rng, out);
    split(x, y + k, w, h - k, rng, out);
  }
}

/** Adds tileable value noise, 0..1, to `out`. Tables for one row serve all of them. */
function* addNoise(out, rng, cells, amount) {
  const lattice = Float32Array.from({ length: cells * cells }, rng);
  const cell = new Uint16Array(SIZE);
  const blend = new Float64Array(SIZE);
  for (let x = 0; x < SIZE; x++) {
    const u = (x / SIZE) * cells;
    cell[x] = u;
    blend[x] = (u - cell[x]) ** 2 * (3 - 2 * (u - cell[x]));
  }
  yield* inPortions(SIZE, ROWS, (from, to) => {
    for (let y = from; y < to; y++) {
      const above = cell[y] * cells;
      const below = ((cell[y] + 1) % cells) * cells;
      const t = blend[y];
      for (let x = 0; x < SIZE; x++) {
        const i = cell[x];
        const j = i + 1 === cells ? 0 : i + 1;
        const s = blend[x];
        out[y * SIZE + x] += amount * ((lattice[above + i] * (1 - s) + lattice[above + j] * s) * (1 - t) + (lattice[below + i] * (1 - s) + lattice[below + j] * s) * t);
      }
    }
  });
}

let made = null;

/** Shared by the craft and the enemies, and made once: see `drawPanelTextures`. */
export const createPanelTextures = () => finish(panelTexturesInSteps());

/** The same as a generator that yields wherever it may be interrupted. */
export function* panelTexturesInSteps() {
  made ??= yield* drawPanelTextures();
  return made;
}

/**
 * @returns {Generator<void, { detail: THREE.Texture, normal: THREE.Texture }>} detail
 *   holds the panel tone in R, seams and fasteners in G and wear noise in B
 */
function* drawPanelTextures() {
  const rng = createRng(33);
  const seams = canvas(SIZE, SIZE); // white on black: cut into the skin
  yield;
  const tones = canvas(SIZE, SIZE);
  yield;
  seams.fillStyle = '#000';
  seams.fillRect(0, 0, SIZE, SIZE);
  yield;
  const panels = [];
  split(0, 0, SIZE, SIZE, rng, panels);
  for (const [x, y, w, h] of panels) {
    const tone = 128 + Math.round((rng() - 0.5) * 110);
    tones.fillStyle = `rgb(${tone},${tone},${tone})`;
    tones.fillRect(x, y, w, h);
    seams.strokeStyle = '#fff';
    seams.lineWidth = 2;
    seams.strokeRect(x, y, w, h);
    seams.fillStyle = 'rgba(255,255,255,0.75)';
    const kind = rng();
    if (kind < 0.45 && w > 50 && h > 50) {
      // Fasteners along the rim.
      for (let i = 9; i < w - 5; i += 15) for (const j of [8, h - 9]) seams.fillRect(x + i, y + j, 2, 2);
      for (let j = 22; j < h - 18; j += 15) for (const i of [8, w - 9]) seams.fillRect(x + i, y + j, 2, 2);
    } else if (kind < 0.6 && w > 56 && h > 56) {
      // Access hatch.
      seams.lineWidth = 1.6;
      seams.strokeRect(x + w * 0.24, y + h * 0.28, w * 0.5, h * 0.44);
      seams.fillRect(x + w * 0.3, y + h * 0.47, 5, 3);
    } else if (kind < 0.72 && w > 56 && h > 40) {
      // Louvres.
      for (let j = 0; j < 4; j++) seams.fillRect(x + w * 0.24, y + h * 0.3 + j * 7, w * 0.5, 3);
    }
  }
  yield;
  const cut = seams.getImageData(0, 0, SIZE, SIZE).data;
  yield;
  const tone = tones.getImageData(0, 0, SIZE, SIZE).data;
  const wear = new Float64Array(SIZE * SIZE);
  for (const [cells, amount] of [[8, 0.35], [21, 0.3], [55, 0.22], [128, 0.13]]) yield* addNoise(wear, rng, cells, amount);
  const detail = new Uint8Array(SIZE * SIZE * 4);
  const bump = new Uint8Array(SIZE * SIZE * 4);
  const height = new Float64Array(SIZE * SIZE);
  yield;
  for (let k = 0; k < height.length; k++) height[k] = tone[k * 4] * 0.12 - cut[k * 4];
  const wrap = SIZE - 1; // SIZE is a power of two
  yield* inPortions(SIZE, ROWS, (from, to) => {
    for (let y = from; y < to; y++) {
      const row = y * SIZE;
      const above = ((y - 1) & wrap) * SIZE;
      const below = ((y + 1) & wrap) * SIZE;
      for (let x = 0; x < SIZE; x++) {
        const k = (row + x) * 4;
        detail[k] = tone[k];
        detail[k + 1] = cut[k];
        detail[k + 2] = 255 * wear[row + x];
        detail[k + 3] = 255;
        const dx = (height[row + ((x - 1) & wrap)] - height[row + ((x + 1) & wrap)]) / 255;
        const dy = (height[above + x] - height[below + x]) / 255;
        const l = Math.sqrt(dx * dx + dy * dy + 1);
        bump[k] = (dx / l) * 127 + 128;
        bump[k + 1] = (dy / l) * 127 + 128;
        bump[k + 2] = (1 / l) * 127 + 128;
        bump[k + 3] = 255;
      }
    }
  });
  const [a, b] = [detail, bump].map((data) => {
    const texture = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    return texture;
  });
  return { detail: a, normal: b };
}

const NAVY = '#1d2b4a';
const AMBER = '#ff9a1a';
const RED = '#d8322a';

const polygon = (c, points, dx = 0, dy = 0) => {
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x + dx, y + dy);
  c.fill();
};

/** What goes into each 256 px cell. */
const DRAW = {
  [DECAL.NUMBER](c) {
    c.fillStyle = NAVY;
    c.font = '900 italic 92px "Arial Narrow", Arial, sans-serif';
    c.fillText('SL-01', 128, 128, 246);
    c.fillStyle = AMBER;
    c.fillRect(8, 178, 240, 10);
  },
  /** The squadron badge: a lance rising through an open ring over three waves. */
  [DECAL.INSIGNIA](c) {
    c.lineWidth = 13;
    c.strokeStyle = NAVY;
    c.beginPath();
    c.arc(128, 128, 92, -1.15, Math.PI + 1.15);
    c.stroke();
    c.strokeStyle = AMBER;
    c.lineWidth = 9;
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      for (let x = 62; x <= 194; x += 4) c.lineTo(x, 158 + i * 17 + Math.sin((x - 62) * 0.071 + i) * 6);
      c.stroke();
    }
    c.fillStyle = NAVY;
    polygon(c, [[128, 8], [147, 74], [135, 80], [135, 204], [128, 226], [121, 204], [121, 80], [109, 74]]);
    c.fillStyle = AMBER;
    c.fillRect(100, 86, 56, 9);
  },
  [DECAL.HAZARD](c) {
    c.beginPath();
    c.rect(0, 84, 256, 88);
    c.clip();
    c.fillStyle = '#20242e';
    c.fillRect(0, 84, 256, 88);
    c.fillStyle = AMBER;
    for (let i = -2; i < 8; i++) polygon(c, [[0, 172], [26, 172], [70, 84], [44, 84]], i * 52);
  },
  [DECAL.NO_STEP](c) {
    c.fillStyle = RED;
    c.font = '700 46px Arial, sans-serif';
    c.fillText('NO STEP', 128, 128, 240);
    c.fillRect(8, 92, 240, 7);
    c.fillRect(8, 158, 240, 7);
  },
  [DECAL.RESCUE](c) {
    c.fillStyle = RED;
    polygon(c, [[128, 18], [216, 160], [40, 160]]);
    c.fillStyle = '#fff';
    c.font = '900 84px Arial, sans-serif';
    c.fillText('!', 128, 112);
    c.fillStyle = NAVY;
    c.font = '700 44px Arial, sans-serif';
    c.fillText('RESCUE', 128, 204, 220);
  },
  [DECAL.STENCIL](c) {
    c.fillStyle = NAVY;
    c.font = '700 26px Arial, sans-serif';
    ['MK IV LANCE CORE', 'KEEP CLEAR 4M', 'SERVICE PORT 7B', 'GND  28V  400HZ'].forEach((line, i) => c.fillText(line, 128, 74 + i * 36, 236));
  },
  [DECAL.CHEVRON](c) {
    c.fillStyle = AMBER;
    for (let i = 0; i < 3; i++) polygon(c, [[40, 96], [128, 30], [216, 96], [216, 128], [128, 62], [40, 128]], 0, i * 54);
  },
  [DECAL.NAME](c) {
    c.fillStyle = NAVY;
    c.font = '700 italic 44px Arial, sans-serif';
    c.fillText('LANCER ONE', 128, 118, 244);
    c.fillRect(166, 148, 82, 7);
    c.fillStyle = AMBER;
    c.fillRect(8, 148, 150, 7);
  },
};

/** @returns {Generator<void, THREE.Texture>} */
export function* decalTextureInSteps() {
  const c = canvas(DECAL_COLUMNS * 256, DECAL_ROWS * 256);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (const [cell, draw] of Object.entries(DRAW)) {
    c.save();
    c.translate((cell % DECAL_COLUMNS) * 256, Math.floor(cell / DECAL_COLUMNS) * 256);
    draw(c);
    c.restore();
    yield;
  }
  const texture = new THREE.CanvasTexture(c.canvas);
  texture.flipY = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
