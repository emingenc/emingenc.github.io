import { smooth } from '../view/cast/springs.js';
import { partAt } from './timeline.js';
const PARTS = {
spread: { from: 0.95, takes: 0.85 }, hide: { from: 0.95, takes: 0.18 }, name: { from: 1.4, takes: 0.3 },
gone: { from: 2.65, takes: 0.3 }, back: { from: 2.95, takes: 0.45 },
};
const OVER = 3.4;
export const AWARD_STAGES = [PARTS.spread.from, PARTS.back.from];
export function awardAt(age) {
if (age >= OVER) return null;
const back = smooth(partAt(age, PARTS.back));
return {
name: 'award', spread: partAt(age, PARTS.spread), glory: 1 - back,
words: smooth(partAt(age, PARTS.name)) * (1 - smooth(partAt(age, PARTS.gone))),
veil: Math.max(1 - smooth(partAt(age, PARTS.hide)), back), holds: age >= PARTS.spread.from && age < PARTS.back.from,
};
}
