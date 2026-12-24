import { livePockets, radiusOf } from '../core/room/rules.js';
import { closestPass } from '../core/room/way.js';
const isOnWay = (room, paths, foe) => paths.some((path) => closestPass(room, path, foe) < radiusOf(foe));
function fallenOn(room, paths) {
const sliced = room.foes.filter((foe) => (
room.twist.slices(room, foe) && room.twist.fells(room, foe) && isOnWay(room, paths, foe)));
return room.foes.filter((foe) => sliced.some((one) => one === foe || room.twist.links(room, one, foe)));
}
export function foesAtLanding(room, paths) {
const fallen = fallenOn(room, paths);
return room.foes.filter((foe) => !foe.doomed && !room.taken.includes(foe.id) && !fallen.includes(foe));
}
export function pocketsAtLanding(room, paths) {
const stay = foesAtLanding(room, paths);
return livePockets(room)
.map(({ shape, foes }) => ({ shape, foes: foes.filter((foe) => stay.includes(foe)) }))
.filter(({ foes }) => foes.length);
}
