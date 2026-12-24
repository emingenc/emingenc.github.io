import { CRANE } from '../crane.js';
import { bossOf, laneOf } from './boss.js';
const DOWN = [0, 1];
export const loadOf = ({ foes, stock }) => stock.length + foes.filter((foe) => foe.order !== undefined).length;
const numbersOf = ({ foes }) => foes.filter((foe) => foe.order !== undefined).map((foe) => foe.order);
function advice(room) {
const numbers = numbersOf(room);
if (room.stock.length) return CRANE.advice(room);
if (!numbers.length) return null;
return `SQUEEZE NUMBER ${Math.min(...numbers)}${numbers.length > 1 ? ' FIRST' : ' TO OPEN IT'}`;
}
export const TOWER = bossOf(CRANE, {
name: 'tower',
words: { title: 'THE TOWER', line: 'BURST EVERY NUMBER AND IT OPENS' },
advice,
opens: (room) => loadOf(room) === 0,
partsOf: (room) => laneOf(room, DOWN),
});
