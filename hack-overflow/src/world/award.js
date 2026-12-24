import { smooth } from '../view/cast/springs.js';
import { partAt } from './timeline.js';
const PARTS = {
spread: { from: 0.5, takes: 0.8 }, name: { from: 0.5, takes: 0.2 }, dusk: { from: 1.75, takes: 0.4 }, gone: { from: 2.05, takes: 0.2 },
};
const OVER = 2.25;
const AWAY = { from: 0, takes: 0.25 };
const isOver = (age, left) => age >= OVER || left >= AWAY.takes || (left > 0 && age - left < PARTS.spread.from);
export function awardAt(age, left = 0) {
if (isOver(age, left)) return null;
const stays = 1 - smooth(partAt(left, AWAY));
return {
name: 'award', spread: partAt(age, PARTS.spread), glory: (1 - smooth(partAt(age, PARTS.dusk))) * stays,
words: smooth(partAt(age, PARTS.name)) * (1 - smooth(partAt(age, PARTS.gone))) * stays, veil: 1, holds: false,
};
}
