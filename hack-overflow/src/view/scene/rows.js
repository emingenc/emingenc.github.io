import { FONT } from '../palette.js';
const BACKING = 'rgba(7,11,20,.8)';
const HALO = 0.85;
export function fitted(ctx, text, { size, room }) {
ctx.font = `${size}px ${FONT}`;
const { width } = ctx.measureText(text);
return width > room ? { size: Math.floor((size * room) / width), width: room } : { size, width };
}
const rowsWithin = (text, letters) => text.split(' ').reduce((rows, word) => {
const longer = rows.length ? `${rows.at(-1)} ${word}` : word;
const fits = rows.length && longer.length <= letters;
return fits ? [...rows.slice(0, -1), longer] : [...rows, word];
}, []);
export function wrapped(ctx, text, { size, room }) {
ctx.font = `${size}px ${FONT}`;
let letters = Math.floor(room / ctx.measureText('0').width);
const { length } = rowsWithin(text, letters);
while (letters > 0 && rowsWithin(text, letters - 1).length === length) letters -= 1;
return rowsWithin(text, letters);
}
export function paintBacking(ctx, box) {
ctx.fillStyle = BACKING;
ctx.fillRect(...box);
}
export function brimOf({ stage, scale, state }, side) {
const { frame, room } = state.run.layers.at(-1);
return (Math.max(HALO, room.twist.ground[side]) * frame.k * stage.camera.s) / scale;
}
