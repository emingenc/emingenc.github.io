import { farPoint } from '../core/geometry.js';
import { cutAll, cutPockets } from '../core/room/cut.js';
import { NONE } from '../core/room/powers.js';
import { aimPaths } from '../core/room/way.js';
import { pocketsAtLanding } from './at-landing.js';
import { wordsOf } from './words.js';
function mirrorLine(room, path) {
const [left, top] = farPoint(room.rim.shape, [room.hero.x, room.hero.y]);
return aimPaths({ ...room, twin: { x: left, y: top } }, path.to)?.[1];
}
function hasWork(line, pockets) {
const { kept } = cutPockets(pockets, line);
return pockets.some((pocket) => !kept.includes(pocket));
}
function landing(room, paths, { lines }) {
const line = mirrorLine(room, paths[0]);
if (!line || !hasWork(line, cutAll(pocketsAtLanding(room, paths), [...paths, ...lines]).kept)) return null;
const [left, top] = paths[0].to;
return { lines: [line], foes: [], x: left, y: top };
}
export const TWIN_CUT = {
...NONE, sleeps: (room) => Boolean(room.twin), landing,
words: wordsOf('TWIN CUT', 'A DASH CUTS TWICE'),
};
