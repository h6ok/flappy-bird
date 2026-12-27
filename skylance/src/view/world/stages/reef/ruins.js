/**
 * The obstacles of the reef: columns of a drowned city, vents with embers in
 * their cracks, bridges. Baked by tools/reef/ruins.js for one size, and
 * stretched here to fill the box of the rules.
 */
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Half extents the models were built for. Columns stand on the water, the bridge is centred. */
const COLUMN = { hw: 2.5, hh: 12, hd: 2.5 };
const BRIDGE = { hw: 24, hh: 1.4, hd: 1.4 };
const COLUMNS = ['columnA', 'ventA', 'columnB', 'ventB'];
/** The piers of a bridge: how far out they stand, how wide they are, and how far they rise above it. */
const PIER = { out: 3.1, half: 3, above: 2.6 };

/** Stretch a model; below the water it keeps its measure. */
function fit(geometry, x, y, z) {
  const { position, shape } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const up = position.getY(i);
    position.setXYZ(i, position.getX(i) * x, up > 0 ? up * y : up, position.getZ(i) * z);
    const n = [shape.getX(i) / x, shape.getY(i) / y, shape.getZ(i) / z];
    const long = Math.hypot(...n) || 1;
    shape.setXYZ(i, n[0] / long, n[1] / long, n[2] / long);
  }
  return geometry;
}

/** @param {{ build: (name: string) => import('three').BufferGeometry }} pack @param {import('three').Material} material */
export function createRuins(pack, material) {
  // Drawn before the water, so that the foot shows below it.
  const design = (shape) => (o) => ({ order: -6, material, geometry: shape(o, ''), far: shape(o, 'Far') });
  const column = (name) => design(({ y, hw, hh, hd }, size) => (
    fit(pack.build(name + size), hw / COLUMN.hw, (y + hh) / (COLUMN.hh * 2), hd / COLUMN.hd).translate(0, -y, 0)));
  const bridge = design(({ y, hw, hh, hd }, size) => {
    const piers = [-1, 1].map((side) => fit(pack.build((side < 0 ? 'columnA' : 'columnB') + size), PIER.half / COLUMN.hw, (y + hh + PIER.above) / (COLUMN.hh * 2), PIER.half / COLUMN.hd)
      .translate(side * (hw + PIER.out), -y, 0));
    const span = pack.build(`lintel${size}`).scale(hw / BRIDGE.hw, hh / BRIDGE.hh, hd / BRIDGE.hd);
    const geometry = mergeGeometries([span, ...piers]);
    for (const part of [span, ...piers]) part.dispose();
    return geometry;
  });
  return { pillar: COLUMNS.map(column), beam: [bridge] };
}
