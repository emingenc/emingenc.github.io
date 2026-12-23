import { retireRule } from './lessons.js';
import { NOTE_SECONDS } from './numbers.js';
const BITE = 'THE SPIDER BIT YOU';
const HITS = { hero: 'YOU HIT A GHOST', twin: 'YOUR TWIN HIT A GHOST' };
const LAST_LIVES = ['NO LIVES LEFT. START AGAIN.', '1 LIFE LEFT'];
const CUTS = {
split: { title: 'GHOSTS ON BOTH SIDES', line: 'NOTHING IS CUT OFF. THEIR RINGS FILL.', colour: 'ink' },
idle: { title: 'NOTHING TO CUT THERE', line: 'CUT ACROSS THE DARK PART', colour: 'ink' },
};
function say(layer, note) {
retireRule(layer);
layer.note = { left: NOTE_SECONDS, ...note };
}
export function noteHit(layer, { by, who }) {
const { hearts } = layer.room;
const title = by === 'spider' ? BITE : HITS[who];
const line = LAST_LIVES[hearts] ?? `${hearts} LIVES LEFT`;
say(layer, { words: { title, line, colour: 'red' } });
}
export function dropCutNote(layer) {
if (layer.note?.aboutCut) layer.note = null;
}
export function noteCut(layer, { parts, smaller }) {
dropCutNote(layer);
if (parts.length || layer.note) return;
say(layer, { words: smaller.length ? CUTS.split : CUTS.idle, aboutCut: true });
}
export function stepNote(layer, seconds) {
if (!layer.note) return false;
layer.note.left -= seconds;
if (layer.note.left <= 0) layer.note = null;
return true;
}
