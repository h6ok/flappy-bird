/** What people built, for the story pictures: the lighthouse and the harbour town. */
import { glow, gradient, shape } from './paint.js';

/** The lighthouse, `height` tall, standing at (x, y). `lit` 0..1; `lean` in radians for the wreck. */
export function lighthouse(ctx, rng, x, y, height, { lit = 1, lean = 0, warm = true }) {
  const s = height / 100;
  const [light, mid, dark] = warm ? ['#ffe9c8', '#d9a883', '#6b4a55'] : ['#a8b3d6', '#5d6690', '#232848'];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  const half = (at) => 13 - at * 0.075; // half width at a height
  shape(ctx, [[-half(0) * s, 0], [-half(74) * s, -74 * s], [half(74) * s, -74 * s], [half(0) * s, 0]], gradient(ctx, -13 * s, 0, 13 * s, 0, [[0, light], [0.35, mid], [1, dark]]));
  // Two painted bands and the joints of the stone.
  for (const [a, b] of [[16, 32], [48, 62]]) shape(ctx, [[-half(a) * s, -a * s], [-half(b) * s, -b * s], [half(b) * s, -b * s], [half(a) * s, -a * s]], gradient(ctx, -13 * s, 0, 13 * s, 0, warm ? [[0, '#f08a63'], [0.4, '#b74a3e'], [1, '#532536']] : [[0, '#7d6f9c'], [0.4, '#4c426e'], [1, '#1d1a38']]));
  ctx.globalAlpha = 0.18;
  for (let at = 4; at < 74; at += 4) shape(ctx, [[-half(at) * s, -at * s], [half(at) * s, -at * s], [half(at) * s, -(at + 0.5) * s], [-half(at) * s, -(at + 0.5) * s]], dark);
  for (let i = 0; i < 40; i++) {
    const at = rng() * 72;
    const px = (rng() * 2 - 1) * half(at) * 0.9;
    shape(ctx, [[px * s, -at * s], [(px + 1.6) * s, -at * s], [(px + 1.6) * s, -(at + 1.6) * s], [px * s, -(at + 1.6) * s]], rng() < 0.5 ? light : dark);
  }
  ctx.globalAlpha = 1;
  for (const at of [12, 38, 66]) shape(ctx, [[-1.6 * s, -at * s], [-1.6 * s, -(at + 4) * s], [0, -(at + 5.4) * s], [1.6 * s, -(at + 4) * s], [1.6 * s, -at * s]], lit ? '#ffd98a' : '#141a36');
  // Gallery, lantern room and dome.
  shape(ctx, [[-13 * s, -74 * s], [-13 * s, -77 * s], [13 * s, -77 * s], [13 * s, -74 * s], [8 * s, -70 * s], [-8 * s, -70 * s]], gradient(ctx, -13 * s, 0, 13 * s, 0, [[0, light], [0.3, mid], [1, dark]]));
  shape(ctx, [[-6.5 * s, -77 * s], [-6.5 * s, -88 * s], [6.5 * s, -88 * s], [6.5 * s, -77 * s]], lit ? '#ffeab4' : '#0e1430');
  ctx.fillStyle = dark;
  for (const px of [-6.5, -3.4, -0.4, 2.6, 5.6]) ctx.fillRect(px * s, -88 * s, 0.9 * s, 11 * s);
  shape(ctx, [[-8.5 * s, -88 * s], [-5 * s, -94 * s], [0, -96.5 * s], [5 * s, -94 * s], [8.5 * s, -88 * s]], gradient(ctx, -8 * s, 0, 8 * s, 0, [[0, light], [0.35, warm ? '#b74a3e' : '#4c426e'], [1, dark]]));
  ctx.fillStyle = dark;
  ctx.fillRect(-0.5 * s, -103 * s, 1 * s, 7 * s);
  ctx.strokeStyle = dark;
  ctx.lineWidth = 0.7 * s;
  ctx.beginPath();
  for (let px = -13; px <= 13; px += 3.25) {
    ctx.moveTo(px * s, -77 * s);
    ctx.lineTo(px * s, -81 * s);
  }
  ctx.moveTo(-13 * s, -81 * s);
  ctx.lineTo(13 * s, -81 * s);
  ctx.stroke();
  if (lit) {
    glow(ctx, 0, -82.5 * s, 46 * s, '255 196 104', 0.8 * lit);
    glow(ctx, 0, -82.5 * s, 13 * s, '255 244 205', 0.7 * lit);
  }
  ctx.restore();
}

/** A harbour town on a shore: gabled houses in rows, windows lit when it is dark. */
export function town(ctx, rng, x0, x1, base, size, { walls, roofs, windows, rows = 3 }) {
  for (let row = rows - 1; row >= 0; row--) {
    let x = x0;
    while (x < x1) {
      const wide = size * (0.8 + rng() * 0.7);
      const mid = 1 - Math.abs((x + wide / 2 - (x0 + x1) / 2) / ((x1 - x0) / 2));
      const y = base - row * size * 0.75 * Math.min(1, mid * 2.4);
      const tall = size * (0.7 + rng() * 0.9);
      const wall = walls[Math.floor(rng() * walls.length)];
      shape(ctx, [[x, y], [x, y - tall], [x + wide, y - tall], [x + wide, y]], gradient(ctx, x, 0, x + wide, 0, [[0, wall[0]], [1, wall[1]]]));
      shape(ctx, [[x - size * 0.06, y - tall], [x + wide / 2, y - tall - size * 0.5], [x + wide * 1.05, y - tall]], roofs[Math.floor(rng() * roofs.length)]);
      const cell = size * 0.3;
      for (let px = x + cell * 0.5; px < x + wide - cell * 0.6; px += cell) {
        for (let py = y - tall + cell * 0.4; py < y - cell * 0.7; py += cell * 1.15) {
          if (rng() < 0.28) continue;
          ctx.fillStyle = rng() < windows.lit ? windows.on : windows.off;
          ctx.fillRect(px, py, cell * 0.42, cell * 0.58);
        }
      }
      x += wide * (0.92 + rng() * 0.2);
    }
  }
}
