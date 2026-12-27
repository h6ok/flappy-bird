/** The story by stage: scenes to show before and after it. A stage without scenes simply has none. */
import coast from './coast.js';

const STORY = { coast };

/** @param {'before' | 'after'} when */
export const scenesOf = (stage, when) => STORY[stage]?.[when] ?? [];
export const allScenes = () => Object.values(STORY).flatMap(({ before, after }) => [...before, ...after]);
