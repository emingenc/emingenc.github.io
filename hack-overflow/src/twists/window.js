import { foeIsOpen } from '../core/room/rules.js';
import { PLAIN } from '../core/room/twists.js';
import { sidesOf } from './sides.js';
const WIDTH = 2.6;
const CROSSING = 0.25;
const OVER_SIDE = 0.6;
const HALF = 0.5;
const SMALL_MOVE = 0.5;
const DRIFT = 0.8;
function held(room, wanted) {
const [left, right] = sidesOf(room);
const inset = (HALF - OVER_SIDE) * room.band.width;
return Math.max(left + inset, Math.min(right - inset, wanted));
}
function create(room) {
if (!room.band) return null;
room.band = { ...room.band, rate: 0, width: room.spec.plan?.width ?? WIDTH };
const to = held(room, room.hero.x);
room.band.x = to;
return { to };
}
function step(room, seconds) {
if (!room.band) return;
const [left, right] = sidesOf(room);
const most = ((right - left) / CROSSING) * seconds;
room.band.x += Math.max(-most, Math.min(most, room.own.to - room.band.x));
}
function landing(room, paths) {
const plain = PLAIN.landing(room, paths);
if (!room.band) return plain;
const [landed] = paths[0].to;
const to = held(room, landed);
const mark = Math.abs(to - room.own.to) > SMALL_MOVE ? { window: to, from: room.own.to } : null;
return { ...plain, patch: { ...plain.patch, own: { ...room.own, to } }, mark };
}
export function inWindow(room, foe) {
return Boolean(room.band) && Math.abs(foe.x - room.own.to) < room.band.width / 2 + (room.dash ? DRIFT : 0);
}
const slices = (room, foe) => inWindow(room, foe) && foeIsOpen(room, foe);
export const windowOf = ({ band, own }) => (band ? { x: band.x, to: own.to, width: band.width } : null);
const isOneGone = ({ spec, foes, stock }) => foes.length + stock.length < spec.foes.length;
export const WINDOW = {
...PLAIN,
name: 'window',
instead: 'band',
words: { title: 'THE WINDOW FOLLOWS YOU', line: 'INSIDE IT YOUR LINE CUTS GHOSTS' },
advice: (room) => (isOneGone(room) ? 'OUTSIDE IT A GHOST STILL HURTS YOU' : null),
ground: { ...PLAIN.ground, rows: 2 },
create,
step,
landing,
slices,
};
