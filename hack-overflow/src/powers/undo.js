import { NONE } from '../core/room/powers.js';
import { wordsOf } from './words.js';
export const UNDO = {
...NONE, sleeps: () => false, guards: () => true, words: wordsOf('UNDO', 'A HIT COSTS NO LIFE'),
};
