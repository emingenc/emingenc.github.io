import { keepOff } from '../flight.js';
import { createStrike, partAt, stepStrike, strikeOf, stripOf } from '../strike.js';
const LANE = 2.6;
const KEEPS_OFF = 2.4;
const OPEN_NOW = { one: 'IT IS OPEN. SQUEEZE IT.', many: 'THEY ARE OPEN. SQUEEZE THEM.' };
const LEAVE = 'LEAVE THE RED GROUND';
const nothing = () => {};
const never = () => false;
export const bossIn = ({ foes }) => foes.find((foe) => foe.boss);
export const heroAt = ({ hero }) => [hero.x, hero.y];
export const laneOf = (room, way) => [{ shape: stripOf(room, { at: heroAt(room), way, width: LANE }), way }];
const isInRed = (room) => Boolean(partAt(strikeOf(room)?.parts ?? [], heroAt(room)));
function enter(room) {
if (room.own.entered) return;
room.own = { ...room.own, entered: true };
room.events.push({ type: 'enter' });
}
function leaveBodies(room, seconds) {
const boss = bossIn(room);
if (!boss || room.dash) return;
for (const body of [room.hero, room.twin]) if (body) keepOff(boss, [body.x, body.y], { far: KEEPS_OFF, seconds });
}
export function bossOf(twist, bossRule) {
const { name, words, partsOf, opens = () => true, state = nothing, step = nothing, advice = nothing, isDriven = never, ...hooks } = bossRule;
const isOpen = (room, foe) => twist.opens(room, foe) && (!foe.boss || opens(room, foe));
const openNow = (room) => (bossIn(room) && isOpen(room, bossIn(room)) ? OPEN_NOW[room.twist.words.many ? 'many' : 'one'] : null);
return {
...twist, ...hooks, name, words,
advice: (room) => (isInRed(room) ? LEAVE : advice(room) ?? openNow(room)),
create: (room) => ({ ...twist.create(room), ...state(room), strike: createStrike(room), entered: false }),
step(room, seconds) {
enter(room);
twist.step(room, seconds);
if (!isDriven(room)) leaveBodies(room, seconds);
step(room, seconds);
if (bossIn(room)) stepStrike(room, seconds, partsOf);
else room.own = { ...room.own, strike: createStrike(room) };
},
opens: isOpen,
};
}
