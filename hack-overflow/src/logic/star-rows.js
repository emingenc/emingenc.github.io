import { starsOf } from '../core/skill.js';
const NAMES = { plan: 'RIGHT PLAN', breach: 'FIRST BREACH', lines: 'EVERY LINE YOURS' };
const NEXT_TIME = {
plan: 'Pick the right plan at the first tap.',
breach: 'Be right at the first BREACH, without HELP.',
lines: 'Place every line, without HELP.',
};
const helpWords = ({ help }) => (help === 1 ? 'You used HELP.' : `You used HELP ${help} times.`);
function breachWords(look) {
const failed = look.tries - 1;
if (failed === 0) return helpWords(look);
return failed === 1 ? '1 BREACH failed first.' : `${failed} BREACHes failed first.`;
}
function linesWords(look, given) {
if (given === 0) return helpWords(look);
const lines = given === 1 ? '1 line' : `${given} lines`;
return `The lock gave ${lines}. Open it again from the map: then every line is yours.`;
}
function stateOf(id, isWon, given) {
if (isWon) return 'won';
return id === 'lines' && given > 0 ? 'later' : 'missed';
}
function rowsOf(look, words, given = 0) {
return Object.entries(starsOf(look)).map(([id, isWon]) => (
{ id, name: NAMES[id], state: stateOf(id, isWon, given), words: isWon ? null : words[id] }));
}
export function solveStars(look, given) {
return rowsOf(look, { plan: 'Your first pick was wrong.', breach: breachWords(look), lines: linesWords(look, given) }, given);
}
export const cardStars = (look) => rowsOf(look, NEXT_TIME);
