const GAP = 4;
const HIGHEST = 6; // px from the top of the screen

const upper = (box) => box.y + box.top - box.lift;
const collide = (a, b) => Math.abs(a.x - b.x) < (a.width + b.width) / 2 + GAP
  && upper(a) < upper(b) + b.height + GAP - 0.01 && upper(b) < upper(a) + a.height + GAP - 0.01;

/**
 * Move popups apart until none covers another: upwards, or down once there is
 * no room above. `lift` (px) never shrinks, so a popup stays put while its
 * neighbours come and go.
 * @param {{ x: number, y: number, width: number, height: number, top: number, lift: number }[]} boxes
 *   oldest first; each is centred on `x` with its upper edge at `y + top - lift`
 */
export function stackPops(boxes) {
  boxes.forEach((box, i) => {
    const older = boxes.slice(0, i);
    const start = box.lift;
    // Every move can run into the next one, so look again after each.
    const move = (up) => {
      for (let hit = older.find((other) => collide(box, other)); hit; hit = older.find((other) => collide(box, other))) {
        box.lift += up
          ? upper(box) + box.height + GAP - upper(hit)
          : upper(box) - upper(hit) - hit.height - GAP;
      }
    };
    move(start >= 0);
    if (start >= 0 && box.lift > start && upper(box) < HIGHEST) {
      box.lift = Math.min(start, 0);
      move(false);
    }
  });
}
