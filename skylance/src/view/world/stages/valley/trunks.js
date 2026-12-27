/** The obstacles of the valley: trunks that turned to stone, with resin in their cracks. Baked by tools/valley for one size. */

/** Half width and height the models were built for. */
const TRUNK = { half: 3, height: 28 };

/** Stretch a model; below the ground it keeps its measure. */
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
export function createTrunks(pack, material) {
  const trunk = (name) => ({ y, hw, hh, hd }) => {
    const [geometry, far] = ['', 'Far'].map((size) => fit(pack.build(name + size), hw / TRUNK.half, (y + hh) / TRUNK.height, hd / TRUNK.half).translate(0, -y, 0));
    return { material, geometry, far };
  };
  return { pillar: [trunk('trunkStoneA'), trunk('trunkStoneB')] };
}
