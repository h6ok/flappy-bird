/** Details that several machines share. Craft point their nose to -Z here. */
import { PAINT as P } from './paint.js';

const TAU = Math.PI * 2;

/** `draw(angle, index)` for each of `count` places on a circle. */
export function around(count, draw, offset = 0) {
  for (let i = 0; i < count; i++) draw(((i + offset) / count) * TAU, i);
}

/** Exhaust that opens towards +z, with a glowing throat. */
export function nozzle(kit, move, radius, length, paint = P.iron) {
  kit.at({ move }, () => {
    kit.lathe([[-length * 0.6, radius * 0.7, paint], [-length * 0.2, radius * 1.08, paint], [0, radius * 1.08, P.steel], [length, radius * 0.88, P.iron], [length, radius * 0.74, P.coal]], { segments: 14 });
    kit.lathe([[length, radius * 0.74, P.coal], [length * 0.3, radius * 0.66, P.vent]], { segments: 14 });
    kit.lathe([[length * 0.3, radius * 0.66, P.vent], [length * 0.3, 0, P.eye]], { segments: 14 });
    around(6, (a) => kit.rod([Math.cos(a) * radius * 0.2, Math.sin(a) * radius * 0.2, length * 0.45], [Math.cos(a) * radius * 0.7, Math.sin(a) * radius * 0.7, length * 0.4], radius * 0.05, P.coal, radius * 0.05, 4));
  });
}

/** Cooling slats over a glowing well; faces +y. */
export function gills(kit, { move, turn = [0, 0, 0] }, width, length, count) {
  kit.at({ move, turn }, () => {
    kit.box(width * 1.16, 0.05, length * 1.12, P.iron, 0.08);
    kit.at({ move: [0, 0.022, 0] }, () => kit.box(width, 0.02, length, P.vent, 0.02));
    for (let i = 0; i < count; i++) {
      kit.at({ move: [0, 0.05, ((i + 0.5) / count - 0.5) * length], turn: [0.6, 0, 0] }, () => kit.box(width, 0.02, (length / count) * 0.8, P.coal, 0.05));
    }
  });
}

/** Ring of bolts around the z axis. */
export function bolts(kit, count, radius, z, size, paint = P.steel) {
  around(count, (a) => {
    const [x, y] = [Math.cos(a) * radius, Math.sin(a) * radius];
    kit.rod([x, y, z - size], [x, y, z + size], size, paint, size * 0.8, 6);
  });
}

/** Revolved rock around y from [height, radius] rings, broken up by `rough`. */
export function crag(kit, rings, paint, rng, { segments = 11, rough = 0.2, flat = 0.12 } = {}) {
  const grid = rings.map(([y, r]) => Array.from({ length: segments }, (_, i) => {
    const a = ((i + (rng() - 0.5) * 0.5) / segments) * TAU;
    const reach = r * (1 + (rng() - 0.5) * 2 * rough);
    return [Math.sin(a) * reach, y + (rng() - 0.5) * flat * (r > 0.01 ? 1 : 0), Math.cos(a) * reach, 0.55];
  }));
  for (let s = 0; s < grid.length - 1; s++) {
    const inside = [0, (rings[s][0] + rings[s + 1][0]) / 2, 0];
    for (let i = 0; i < segments; i++) {
      const j = (i + 1) % segments;
      const [a, b, c, d] = [grid[s][i], grid[s][j], grid[s + 1][j], grid[s + 1][i]];
      // Alternating diagonals: broken stone has no grain.
      if ((s + i) % 2) kit.quad(a, b, c, d, paint, inside);
      else kit.quad(b, c, d, a, paint, inside);
    }
  }
}
