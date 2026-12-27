/**
 * Keeps one Object3D per simulated entity: creates it on first sight, updates
 * it every frame and removes it when the entity is gone.
 */
export function createEntityPool(scene, { create, update, remove }) {
  const views = new Map();
  return {
    sync(entities, ...context) {
      const alive = new Set();
      for (const entity of entities) {
        alive.add(entity.id);
        let view = views.get(entity.id);
        if (!view) {
          view = create(entity);
          views.set(entity.id, view);
          scene.add(view);
        }
        view.position.set(entity.x, entity.y, entity.z);
        update?.(view, entity, ...context);
      }
      for (const [id, view] of views) {
        if (alive.has(id)) continue;
        scene.remove(view);
        remove?.(view);
        views.delete(id);
      }
    },
    get: (id) => views.get(id),
  };
}
