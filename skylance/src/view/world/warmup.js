/**
 * Gets things ready that appear for the first time in flight. Buffers are sent
 * to the GPU, and the exact shader variant is built, when something is first
 * drawn; `renderer.compile` misses some variants, such as instanced copies.
 * So everything still hidden takes part in one frame early on, with nothing to
 * draw: no pixel changes, but the first kill or bomb later costs no more than
 * any other.
 */

/** Show `mesh` without a single triangle. @returns {() => void} puts it back as it was */
function showNothingOf(mesh) {
  const { geometry, visible, frustumCulled, count } = mesh;
  const { start, count: length } = geometry.drawRange;
  Object.assign(mesh, { visible: true, frustumCulled: false });
  if (mesh.isInstancedMesh) mesh.count = 0;
  else geometry.setDrawRange(0, 0);
  return () => {
    Object.assign(mesh, { visible, frustumCulled });
    if (mesh.isInstancedMesh) mesh.count = count;
    else geometry.setDrawRange(start, length);
  };
}

export function createWarmUp(scene) {
  let queue = null;

  /** Calls `visit` for everything drawable whose parents are all visible. */
  function eachMesh(visit, object = scene) {
    if (object.isMesh || object.isPoints) visit(object);
    if (object.visible) for (const child of object.children) eachMesh(visit, child);
  }

  /** One hidden mesh for each geometry. */
  function collect() {
    const hidden = new Map();
    eachMesh((mesh) => {
      if (!mesh.visible && !hidden.has(mesh.geometry)) hidden.set(mesh.geometry, mesh);
    });
    return [...hidden.values()];
  }

  /** Geometries on show, which must stay as they are; they are ready anyway. */
  function shown() {
    const geometries = new Set();
    eachMesh((mesh) => {
      if (mesh.visible) geometries.add(mesh.geometry);
    });
    return geometries;
  }

  return {
    /**
     * Get a whole tree ready that is hidden by its root, such as the next stage,
     * by drawing `size` of its objects at a time without a triangle.
     * @returns {(() => void)[]} one step per batch
     */
    steps(root, draw, size = 12) {
      const meshes = [];
      root.traverse((object) => {
        if (object.isMesh || object.isPoints) meshes.push(object);
      });
      const batches = [];
      for (let i = 0; i < meshes.length; i += size) batches.push(new Set(meshes.slice(i, i + size)));
      return batches.map((batch) => () => {
        const { visible } = root;
        const seen = meshes.map((mesh) => mesh.visible);
        root.visible = true;
        for (const mesh of meshes) mesh.visible = false;
        const restore = [...batch].map(showNothingOf);
        draw();
        for (const undo of restore.reverse()) undo();
        meshes.forEach((mesh, i) => { mesh.visible = seen[i]; });
        root.visible = visible;
      });
    },
    /** Call once every model is in the scene. */
    start() {
      queue ??= collect();
    },
    /** Let up to `limit` waiting objects take part in what `draw` renders. */
    during(draw, limit = 1) {
      if (!queue?.length) {
        draw();
        return;
      }
      const busy = shown();
      const restore = queue.splice(0, limit).filter(({ geometry }) => !busy.has(geometry)).map(showNothingOf);
      draw();
      for (const undo of restore) undo();
    },
  };
}
