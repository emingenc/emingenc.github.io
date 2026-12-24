import { NONE } from '../core/room/powers.js';
import { wordsOf } from './words.js';
function distanceIn(places, first, foe) {
const [from, to] = [first, foe].map((one) => places.get(one.id) ?? one);
return Math.hypot(to.x - from.x, to.y - from.y);
}
const canFall = (room, first) => (foe) => foe !== first && !foe.boss && !foe.doomed && !room.taken.includes(foe.id);
function partners(room, first, places) {
const farAway = (foe) => distanceIn(places, first, foe);
const near = room.foes.filter(canFall(room, first)).sort((one, other) => farAway(one) - farAway(other));
return near.slice(0, 1);
}
export const PAIR = {
...NONE, sleeps: () => false, partners, words: wordsOf('PAIR', 'A BURST TAKES TWO'),
};
