/**
 * The looks of the stages, by stage id. The first is part of the page, because
 * the title shows it; the others are fetched when they are wanted.
 *
 * @typedef {object} Kit what a look may use
 * @property {import('three').WebGLRenderer} renderer
 * @property {ReturnType<import('../atmosphere.js').createAtmosphere>} atmosphere
 * @property {import('three').Texture} tile see tile.js
 *
 * @typedef {object} Look
 * @property {import('three').Object3D} object everything the stage draws; geometries and materials in it are freed with the stage
 * @property {import('../atmosphere.js').Palette} palette
 * @property {import('three').Texture[]} environments
 * @property {(() => void)[]} essential building steps before anything can be shown
 * @property {(() => void)[]} later building steps that may follow behind the title
 * @property {object} [obstacles] own designs by obstacle type, as in models/obstacles.js
 * @property {(state: object, now: { time: number, elapsed: number, calm: boolean, title: boolean }) => number} update
 *   once per frame; sets the mood of the atmosphere and returns how heavy the picture is graded, 0..1
 * @property {(event: object, state: object) => void} [onEvent]
 * @property {(value: number) => void} setNarrow 0 wide screen .. 1 upright phone
 * @property {(version: 'full' | 'lite') => void} setDetail
 * @property {() => void} dispose frees what is not part of `object`
 *
 * @typedef {(kit: Kit, assets?: object) => Look} CreateStage
 */
import { STAGES } from '../../../sim/stage.js';
import { fetchFile } from '../pack.js';
import { createStage as createCoast } from './coast.js';
import { createStage as createReef } from './reef.js';

export const FIRST = { id: 'coast', createStage: createCoast };

/** Metres of rail; until a stage is in the script it is looked at over the length of the first. */
const lengthOf = (id) => (STAGES.find((stage) => stage.id === id) ?? STAGES[0]).length;

/** Sizes of the files, so that each fits its memory at once; `pack.test.js` checks them. */
export const SCENERY_BYTES = { reef: 9790444 };

/** @type {Record<string, (onProgress: (share: number) => void) => Promise<{ createStage: CreateStage, assets?: object }>>} */
export const LOOKS = {
  coast: async () => FIRST,
  async reef(onProgress) {
    // The code is part of the game: some browsers never ask again for a module that failed once.
    const scenery = await fetchFile(new URL('../../../../assets/reef/world/scenery.bin', import.meta.url), onProgress, SCENERY_BYTES.reef);
    return { createStage: createReef, assets: { scenery, length: lengthOf('reef') } };
  },
};
