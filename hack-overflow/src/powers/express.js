import { NONE } from '../core/room/powers.js';
import { wordsOf } from './words.js';
export const EXPRESS = {
...NONE, sleeps: () => false, slices: (room, foe) => !foe.boss, words: wordsOf('EXPRESS', 'DASH THROUGH GHOSTS'),
};
