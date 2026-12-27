/**
 * Keeps one Object3D per simulated entity: creates it on first sight, updates
 * it every frame and removes it when the entity is gone.
 */
export function createEntityPool(scene, { create, update, remove }) {
  const views = new Map();
  const known = new Map(); // the entity each view was made for
  function drop(id) {
    const view = views.get(id);
    scene.remove(view);
    remove?.(view);
    views.delete(id);
    known.delete(id);
  }
  return {
    sync(entities, ...context) {
      const alive = new Set();
      for (const entity of entities) {
        alive.add(entity.id);
        // A new game counts its ids from the start again: the same one may be of another kind or size.
        if (views.has(entity.id) && known.get(entity.id) !== entity) drop(entity.id);
        let view = views.get(entity.id);
        if (!view) {
          view = create(entity);
          views.set(entity.id, view);
          known.set(entity.id, entity);
          scene.add(view);
        }
        view.position.set(entity.x, entity.y, entity.z);
        update?.(view, entity, ...context);
      }
      for (const id of views.keys()) if (!alive.has(id)) drop(id);
    },
    get: (id) => views.get(id),
  };
}
