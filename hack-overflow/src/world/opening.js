import { mix, smooth } from '../view/cast/springs.js';
import { partAt } from './timeline.js';
const LANDED = 2.85;
const OVER = 3.45;
const PAUSE = 0.1;
const PARTS = {
rise: { from: 0, takes: 0.35 }, words: { from: 0.15, takes: 0.3 }, gone: { from: 1.3, takes: 0.3 },
pour: { from: 1.2, takes: 0.9 }, open: { from: 1.9, takes: 0.3 }, close: { from: 2.55, takes: 0.2 },
fall: { from: 2.35, takes: 0.5 }, pulse: { from: LANDED, takes: 0.55 }, veil: { from: LANDED, takes: 0.2 },
};
const HEAVY = 0.8;
export const OPENING_STAGES = [LANDED];
export function openingAt(age) {
if (age >= OVER) return null;
const fall = partAt(age, PARTS.fall);
return {
name: 'opening', light: smooth(partAt(age, PARTS.rise)), dark: smooth(partAt(age, PARTS.pour)),
words: smooth(partAt(age, PARTS.words)) * (1 - partAt(age, PARTS.gone)),
stare: smooth(partAt(age, PARTS.open)) * (1 - partAt(age, PARTS.close)),
fall: fall > 0 && age < LANDED ? mix(fall, fall * fall, HEAVY) : null,
pulse: age >= LANDED ? partAt(age, PARTS.pulse) : null, veil: smooth(partAt(age, PARTS.veil)), holds: age < LANDED + PAUSE,
};
}
