/**
 * The story by stage: scenes to show before and after it. A stage without scenes simply has none.
 *
 * What is true from the first line to the last:
 * - The Sleeper is very old, afraid of the dark, and harmless while it sleeps. The eye with the teal
 *   iris at the end of stage 1 is the Sleeper's. When it lies awake its fear seeps into the water as
 *   a dream; the dream makes things grow, and gives the creatures the swollen lights that hurt them.
 * - Keepers tended the lamps for a hundred years. Every lamp was a light for it to sleep by, and
 *   "never let it go dark" was the whole of the job. Ships were waved around the quiet water.
 * - Quill was the last keeper. He left eleven years ago, tired, and trusted the machines. They
 *   guarded the sleep their own way: by fire. The crew silenced them lamp by lamp, the Warden last.
 *   So "it was built to keep us out" is true, and no lamp burns any more.
 * - One lamp was not silenced but went out by itself, forgotten: the second lamp, in the valley.
 * - Creatures are driven, not wicked. None is killed: they are freed of the lights, dissolve into
 *   light if they were only dreamed, and swim, fly or crawl away if they were real.
 * - The dream answers to fear: whoever is afraid sees more of it. The moths of the valley were small
 *   before, and Tobi feared them as a child. They kept the lens of the second lamp, wrapped in silk.
 * - Since stage 3 the crew has that lens, but no clockwork. The dream has gone up with the mist.
 *
 * - Mara lost a crew to the Warden: their voices went silent, and she called them until morning. She
 *   did not fly after that, until the storm took the radio too. Since stage 4 she is Lancer Four.
 * - Every lamp of the coast was lit from the spark of the third, on the highest island in the clouds;
 *   its keepers caught the spark from lightning. Nimbus had gathered up the whole dream, so that the
 *   small ones could pass, and then could not put it down; it clung to the dark lamp. Set free, it
 *   gave the last lightning to that lamp, rained itself out and is a star now.
 * - Since stage 4 the crew has the lens (it flew with Mara) and the spark, in a lantern. What is
 *   missing is somebody who stays and winds the clock. All that fled, fled from the Sleeper: the sea
 *   has opened around it, the stump of the Warden stands on the rim, and it is awake.
 *
 * What is still to be written:
 * 5. deep. Before: at the edge of the opened sea the four agree not to fight it but to light the lamp.
 *    Quill goes to the stump of the Warden, which stands on the rim, and sets the lens and the spark in. In flight:
 *    dreams of the creatures already met, and the Sleeper, whom shots only keep at a distance.
 *    After: the lamp burns; the eye closes. The harbour takes turns at the lamp from now on, so that
 *    nobody has to keep it alone. Ships pass around the quiet water, and people wave.
 */
import canopy from './canopy.js';
import coast from './coast.js';
import reef from './reef.js';
import valley from './valley.js';

const STORY = { coast, reef, valley, canopy };

/** @param {'before' | 'after'} when */
export const scenesOf = (stage, when) => STORY[stage]?.[when] ?? [];
export const allScenes = () => Object.values(STORY).flatMap(({ before, after }) => [...before, ...after]);
