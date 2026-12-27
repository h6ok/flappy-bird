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
 *
 * What is still to be written:
 * 3. valley. Before: inland mist, mushrooms as high as houses; Tobi, who jokes, goes quiet: he grew up
 *    here. The dream answers to fear, so whoever is afraid sees more of it. After: the Velvet Queen
 *    folds her wings over her young and lets them pass. The lamp stands behind her, overgrown, its
 *    clockwork gone, but the lens is whole. Tobi is the one who climbs in and fetches it. The dream
 *    has gone up with the mist, and the sky darkens.
 * 4. canopy. Before: flocks and rays flee upwards, over the clouds; radio fails in the storm, so Mara
 *    hands her desk to the harbour and flies, for the first time since she lost a crew to the
 *    Warden. After: Nimbus carried the storm because it was frightened; once calm it rains itself
 *    out, and through the hole in the clouds they see the sea open. The lens has survived.
 * 5. deep. Before: at the edge of the opened sea the four agree not to fight it but to light the lamp.
 *    Quill goes to the stump of the Warden, which stands on the rim, and sets the lens in. In flight:
 *    dreams of the creatures already met, and the Sleeper, whom shots only keep at a distance.
 *    After: the lamp burns; the eye closes. The harbour takes turns at the lamp from now on, so that
 *    nobody has to keep it alone. Ships pass around the quiet water, and people wave.
 */
import coast from './coast.js';
import reef from './reef.js';

const STORY = { coast, reef };

/** @param {'before' | 'after'} when */
export const scenesOf = (stage, when) => STORY[stage]?.[when] ?? [];
export const allScenes = () => Object.values(STORY).flatMap(({ before, after }) => [...before, ...after]);
