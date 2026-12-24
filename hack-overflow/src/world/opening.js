import { smooth } from '../view/cast/springs.js';
import { partAt } from './timeline.js';
const OVER = 1.8;
const PARTS = {
rise: { from: 0, takes: 0.35 }, words: { from: 0.1, takes: 0.25 }, gone: { from: 1.2, takes: 0.25 },
pour: { from: 1.05, takes: 0.7 }, open: { from: 1.45, takes: 0.3 }, veil: { from: 1.5, takes: 0.25 },
};
export function openingAt(age) {
if (age >= OVER) return null;
return {
name: 'opening', light: smooth(partAt(age, PARTS.rise)), dark: smooth(partAt(age, PARTS.pour)),
words: smooth(partAt(age, PARTS.words)) * (1 - smooth(partAt(age, PARTS.gone))),
stare: smooth(partAt(age, PARTS.open)), veil: smooth(partAt(age, PARTS.veil)), holds: true,
};
}
