/** Stencils of the enemy, one 256 px cell each. All drawn here, none traced. */
import * as THREE from 'three';

export const MARK = { CREST: 0, HAZARD: 1, TALLY: 2, WARNING: 3 };
export const DECAL_COLUMNS = 2;
export const DECAL_ROWS = 2;

const BONE = '#d8cbb4';
const RED = '#c4101e';
const INK = '#120e1c';

const polygon = (c, points) => {
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.fill();
};

const DRAW = {
  /** A lamp drowned under three waves: the mark of the deep. */
  [MARK.CREST](c) {
    c.fillStyle = BONE;
    polygon(c, [[128, 14], [168, 74], [150, 132], [106, 132], [88, 74]]);
    c.fillStyle = RED;
    polygon(c, [[128, 46], [146, 78], [128, 116], [110, 78]]);
    c.fillStyle = BONE;
    for (const [i, w] of [[0, 104], [1, 78], [2, 48]]) {
      const y = 158 + i * 30;
      polygon(c, [[128 - w, y - 14], [128, y + 6], [128 + w, y - 14], [128 + w * 0.8, y + 4], [128, y + 24], [128 - w * 0.8, y + 4]]);
    }
  },
  [MARK.HAZARD](c) {
    c.beginPath();
    c.rect(0, 88, 256, 80);
    c.clip();
    c.fillStyle = INK;
    c.fillRect(0, 88, 256, 80);
    c.fillStyle = RED;
    for (let x = -80; x < 280; x += 52) polygon(c, [[x, 168], [x + 26, 168], [x + 66, 88], [x + 40, 88]]);
  },
  [MARK.TALLY](c) {
    c.fillStyle = BONE;
    for (let i = 0; i < 4; i++) polygon(c, [[60 + i * 34, 70], [74 + i * 34, 66], [70 + i * 34, 188], [56 + i * 34, 190]]);
    polygon(c, [[40, 168], [46, 184], [206, 88], [200, 74]]);
  },
  [MARK.WARNING](c) {
    c.fillStyle = BONE;
    c.font = '700 40px Arial, sans-serif';
    ['UNIT 09', 'PRESSURE', 'VALVE'].forEach((line, i) => c.fillText(line, 128, 84 + i * 46, 230));
  },
};

export function createMarkings() {
  const element = document.createElement('canvas');
  element.width = DECAL_COLUMNS * 256;
  element.height = DECAL_ROWS * 256;
  const c = element.getContext('2d');
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (const [cell, draw] of Object.entries(DRAW)) {
    c.save();
    c.translate((cell % DECAL_COLUMNS) * 256, Math.floor(cell / DECAL_COLUMNS) * 256);
    draw(c);
    c.restore();
  }
  const texture = new THREE.CanvasTexture(element);
  texture.flipY = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
