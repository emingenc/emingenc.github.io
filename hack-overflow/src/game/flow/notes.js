import { retireRule, teachesTwist } from './lessons.js';
import { NOTE_SECONDS } from './numbers.js';
const BLOWS = {
foe: { hero: 'YOU HIT A GHOST', twin: 'YOUR TWIN HIT A GHOST' },
boss: { hero: 'YOU HIT THE BOSS', twin: 'YOUR TWIN HIT THE BOSS' },
strike: { hero: 'THE BOSS STRUCK YOU', twin: 'THE BOSS STRUCK YOUR TWIN' },
spider: { hero: 'THE SPIDER BIT YOU' },
};
const ADVICE = { strike: ' LEAVE THE RED GROUND.' };
const CUTS = {
split: { title: 'GHOSTS ON BOTH SIDES', line: 'NOTHING IS CUT OFF. THEIR RINGS FILL.', colour: 'ink' },
idle: { title: 'NOTHING TO CUT THERE', line: 'CUT ACROSS THE DARK PART', colour: 'ink' },
};
function say(layer, note) {
retireRule(layer);
layer.note = { left: NOTE_SECONDS, ...note };
}
function livesLeft(hearts, advice) {
if (!hearts) return 'NO LIVES LEFT. START AGAIN.';
const lives = hearts === 1 ? '1 LIFE LEFT' : `${hearts} LIVES LEFT`;
return advice ? `${lives}.${advice}` : lives;
}
export function noteHit(layer, { by, who }) {
say(layer, { words: { title: BLOWS[by][who], line: livesLeft(layer.room.hearts, ADVICE[by]), colour: 'red' } });
}
export function dropCutNote(layer) {
if (layer.note?.aboutCut) layer.note = null;
}
export function noteCut(layer, { parts, smaller, answered }) {
dropCutNote(layer);
if (parts.length || answered || layer.note || teachesTwist(layer)) return;
say(layer, { words: smaller.length ? CUTS.split : CUTS.idle, aboutCut: true });
}
export function stepNote(layer, seconds) {
if (!layer.note) return false;
layer.note.left -= seconds;
if (layer.note.left <= 0) layer.note = null;
return true;
}
