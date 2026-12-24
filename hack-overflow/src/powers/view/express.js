import { reach, segmentDistance } from '../../core/geometry.js';
import { isSeen } from '../../core/room/aside.js';
import { radiusOf } from '../../core/room/rules.js';
import { drawBlade } from '../../view/room/blade.js';
import { COLOURS, powerColour } from '../../view/palette.js';
import { stroke, traceLine } from '../../view/room/trace.js';
import { EXPRESS } from '../express.js';
import { playUse } from './use.js';
const BLADE = { most: 0.3, seconds: 1 };
const SLASH = { beyond: 0.55, lean: 0.45, width: 0.16 };
const BEAM = { left: 1, most: 0.9 };
const LAYERS = 2;
const OFF_WALL = 0.001;
const nearestPath = (paths, foe) => paths.reduce((best, path) => (
segmentDistance([foe.x, foe.y], path) < segmentDistance([foe.x, foe.y], best) ? path : best));
function drawSlash(ctx, foe, [across, down]) {
const long = radiusOf(foe) + SLASH.beyond;
const [dx, dy] = [(SLASH.lean * across - down) * long, (SLASH.lean * down + across) * long];
traceLine(ctx, [foe.x - dx, foe.y - dy], [foe.x + dx, foe.y + dy]);
stroke(ctx, COLOURS.ink, SLASH.width);
}
function flightTo(paths, foe) {
const { from, dir } = nearestPath(paths, foe);
return (foe.x - from[0]) * dir[0] + (foe.y - from[1]) * dir[1];
}
function cutOnWay(room, { paths, slices, hits }) {
const end = Math.min(...hits.map((foe) => flightTo(paths, foe)));
return slices.filter((foe) => isSeen(room, foe) && flightTo(paths, foe) < end);
}
function drawBlades(ctx, paths) {
if (!paths.size) return;
ctx.save();
for (const path of paths) {
drawBlade(ctx, { ...path, left: BLADE.seconds, seconds: BLADE.seconds }, { cool: COLOURS.ink, most: BLADE.most });
}
ctx.restore();
}
function drawAim({ ctx }, { room, preview }) {
const { paths, power, hits } = preview;
const cut = cutOnWay(room, preview);
const taken = hits.length ? [] : cut.filter(({ id }) => power.foes.includes(id));
drawBlades(ctx, new Set(taken.map((foe) => nearestPath(paths, foe))));
for (const foe of cut) drawSlash(ctx, foe, nearestPath(paths, foe).dir);
}
function lineBehind({ shape, hero }, { x: left, y: top }) {
const far = Math.hypot(left - hero.x, top - hero.y) || 1;
const way = [(left - hero.x) / far, (top - hero.y) / far];
const long = reach(shape, [hero.x + way[0] * OFF_WALL, hero.y + way[1] * OFF_WALL], way);
return { from: [hero.x, hero.y], to: [hero.x + way[0] * long, hero.y + way[1] * long] };
}
export const EXPRESS_VIEW = {
aim: drawAim,
hear(scene, event) {
const { marks, layer: { room } } = scene;
const at = room.dash ? room.dash.paths[0].to : [room.hero.x, room.hero.y];
playUse(scene, event, { ...EXPRESS.words, at });
const line = room.dash ? nearestPath(room.dash.paths, event) : lineBehind(room, event);
const beam = { ...BEAM, from: line.from, to: line.to, colour: powerColour(event.name) };
for (let i = 0; i < LAYERS; i += 1) marks.addBeam(room, beam);
},
};
