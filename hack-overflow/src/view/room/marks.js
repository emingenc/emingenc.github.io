import { pressureOf } from '../../core/room.js';
import { COLOURS } from '../palette.js';
import { drawBlade } from './blade.js';
import { widestLine } from './slim.js';
const BAR_RATE = 12;
const THROB = { rate: 6, rise: 10 };
function stepMarks(marks, seconds) {
for (const beam of marks.beams) beam.left -= seconds;
marks.beams = marks.beams.filter((beam) => beam.left > 0);
}
function stepBars(bars, room, seconds) {
for (const foe of room.foes) {
const pressure = pressureOf(room, foe);
const bar = bars.get(foe) ?? { shown: pressure, phase: 0 };
bar.shown += (pressure - bar.shown) * Math.min(1, seconds * BAR_RATE);
bar.phase += seconds * (THROB.rate + bar.shown * THROB.rise);
bars.set(foe, bar);
}
}
const mostOf = (room, { from, to, colour, most }) => most ?? (colour === COLOURS.red ? Infinity : widestLine(room, from, to));
function drawBeams(ctx, { beams, tint = COLOURS.ink }, room) {
ctx.save();
ctx.globalCompositeOperation = 'lighter';
for (const beam of beams) {
drawBlade(ctx, beam, { cool: beam.colour === COLOURS.ink ? tint : beam.colour, most: mostOf(room, beam) });
}
ctx.restore();
ctx.globalAlpha = 1;
}
export function createMarks() {
const byRoom = new WeakMap();
const bars = new WeakMap();
const marksOf = (room) => {
if (!byRoom.has(room)) byRoom.set(room, { beams: [], rested: 0 });
return byRoom.get(room);
};
return {
addBeam: (room, beam) => marksOf(room).beams.push({ ...beam, seconds: beam.left }),
setTint: (room, colour) => { marksOf(room).tint = colour; },
rest: (room, seconds) => { marksOf(room).rested += seconds; },
timeOf: (room) => room.time + marksOf(room).rested,
barOf: (foe) => bars.get(foe)?.shown ?? 0,
heatOf: (foe) => bars.get(foe),
step(room, seconds) {
stepMarks(marksOf(room), seconds);
stepBars(bars, room, seconds);
},
drawBeams: (ctx, room) => drawBeams(ctx, marksOf(room), room),
};
}
