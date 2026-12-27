export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;

/** Frame-rate independent smoothing towards `target`. */
export const damp = (value, target, rate, dt) => lerp(target, value, Math.exp(-rate * dt));

/** Small seeded RNG (mulberry32), so stages and tests are reproducible. */
export function createRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Squared distance from point `p` to the segment `a`-`b`. */
export function segmentDistanceSq(a, b, p) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const lengthSq = dx * dx + dy * dy + dz * dz;
  const t = lengthSq
    ? clamp(((p.x - a.x) * dx + (p.y - a.y) * dy + (p.z - a.z) * dz) / lengthSq, 0, 1)
    : 0;
  return (a.x + dx * t - p.x) ** 2 + (a.y + dy * t - p.y) ** 2 + (a.z + dz * t - p.z) ** 2;
}

/** Sphere against an axis-aligned box given by centre and half extents. */
export function sphereHitsBox(p, radius, box) {
  const dx = Math.max(0, Math.abs(p.x - box.x) - box.hw);
  const dy = Math.max(0, Math.abs(p.y - box.y) - box.hh);
  const dz = Math.max(0, Math.abs(p.z - box.z) - box.hd);
  return dx * dx + dy * dy + dz * dz < radius * radius;
}

/** 0 below `a`, 1 above `b`, smooth in between. */
export function smoothstep(a, b, v) {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Remove the entries `keep` rejects without allocating a new array. */
export function retain(list, keep) {
  let n = 0;
  for (let i = 0; i < list.length; i++) if (keep(list[i])) list[n++] = list[i];
  list.length = n;
}
