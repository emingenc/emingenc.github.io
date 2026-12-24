import { ROOMS, roomById } from '../../core/levels.js';
import { powerColour, sectorColour } from '../palette.js';
import { middleOf } from './board-hero.js';
const DIVE = {
noise: { seconds: 0.7, volume: 0.1, highpass: 120, lowpass: 900, to: 5000 },
tone: { from: 110, to: 440, seconds: 0.6, type: 'triangle', volume: 0.12 },
};
const DEEPER = {
noise: { seconds: 0.6, volume: 0.12, highpass: 100, lowpass: 700, to: 6000 },
tone: { from: 90, step: 30, to: 520, rise: 120, seconds: 0.5, type: 'triangle', volume: 0.14 },
};
const OUT = {
noise: { seconds: 1.3, volume: 0.12, highpass: 90, lowpass: 6000, to: 200 },
notes: '12 9 7 4 2 0'.split(' ').map(Number),
base: 262, gap: 0.16, tone: { seconds: 0.3, type: 'triangle', volume: 0.1 },
};
const SOLVED = {
kick: { down: [0, 1], pixels: 6 }, sparks: 40,
burst: { speed: 5, size: 0.12, life: 0.7 },
ring: { radius: 3, seconds: 0.7, width: 0.14 },
hits: [
{ from: 70, to: 34, seconds: 0.4, type: 'sine', volume: 0.28 },
{ from: 520, to: 130, seconds: 0.35, type: 'triangle', volume: 0.18 },
],
noise: { seconds: 0.35, volume: 0.2, highpass: 200, lowpass: 5000, to: 700 },
};
const REVEAL = { notes: 4, base: 392, wait: 0.45, room: 0.35, gap: 0.06, tone: { seconds: 0.26, type: 'triangle', volume: 0.12 } };
const STAR = { base: 523, step: 2, tone: { seconds: 0.18, type: 'triangle', volume: 0.12 } };
const WON = {
kick: { up: [0, -1], pixels: 5 }, sparks: 22,
burst: { speed: 6, size: 0.09, life: 0.8 },
ring: { inner: 0.95, radius: 1.7, seconds: 0.45, width: 0.1 },
notes: '0 4 7 12'.split(' ').map(Number), base: 392, gap: 0.09, tone: { seconds: 0.3, type: 'triangle', volume: 0.14 },
};
const WORN = { ring: { radius: 1.3, seconds: 0.35, width: 0.12 }, base: 392, tone: { seconds: 0.14, type: 'triangle', volume: 0.1 } };
const REFUSED = { from: 150, to: 90, seconds: 0.16, type: 'square', volume: 0.12, lowpass: 900 };
function playTone(sound, { from, ...look }) {
sound.tone(from, look);
}
function hearDive({ sound }) {
sound.noise(DIVE.noise);
playTone(sound, DIVE.tone);
}
function hearDeeper({ sound }, state) {
const { index } = state.run.layers.at(-1);
const { from, step, to, rise, ...look } = DEEPER.tone;
sound.noise(DEEPER.noise);
sound.tone(from + index * step, { ...look, to: to + index * rise });
}
function hearOut({ sound }) {
sound.noise(OUT.noise);
OUT.notes.forEach((note, i) => sound.tone(sound.note(note, OUT.base), { ...OUT.tone, delay: i * OUT.gap }));
}
const FLIGHTS = { dive: hearDive, deeper: hearDeeper, out: hearOut };
function onFlight(scene, event, state) {
scene.kit.effects.rebase(event.to);
FLIGHTS[event.kind]?.(scene.kit, state);
}
function onRoomEnter(scene, event, state) {
if (event.cold) scene.kit.effects.rebase(state.run.layers[0].frame);
}
function listenForStars({ board, kit: { sound } }) {
board.chime((place) => sound.tone(sound.note(place * STAR.step, STAR.base), STAR.tone));
}
function onLockCleared(scene, { kind, id }, state) {
if (kind === 'echo') return;
listenForStars(scene);
if (kind !== 'lock') return;
scene.cleared = id;
scene.board.hold(id);
if (state.board.solved.length === ROOMS.length) scene.kernel.hidden = true;
}
function celebrate({ effects, sound }, room) {
const at = [room.x, room.y];
const colour = sectorColour(room.sector);
effects.kick(SOLVED.kick.down, SOLVED.kick.pixels);
effects.burst(at, SOLVED.sparks, { ...SOLVED.burst, colour });
effects.ring(at, { ...SOLVED.ring, colour });
for (const hit of SOLVED.hits) playTone(sound, hit);
sound.noise(SOLVED.noise);
}
function onArrive(scene, event) {
if (event.kind !== 'out') return;
const { cleared, kit } = scene;
if (cleared) scene.board.unlock(() => celebrate(kit, roomById(cleared)));
scene.cleared = null;
}
function onRoomsOpened({ kit }, event) {
const { sound } = kit;
event.rooms.forEach((_, room) => {
for (let i = 0; i < REVEAL.notes; i += 1) {
const delay = REVEAL.wait + room * REVEAL.room + i * REVEAL.gap;
sound.tone(sound.note(i * 2 + room, REVEAL.base), { ...REVEAL.tone, delay });
}
});
}
function onKernelOpen(scene) {
scene.kernel = { hidden: false, age: 0 };
}
const heroPlace = ({ board }) => middleOf(roomById(board.here));
function onPowerWon({ kit: { effects, sound }, board }, { name }, state) {
const at = heroPlace(state);
const colour = powerColour(name);
effects.kick(WON.kick.up, WON.kick.pixels);
effects.burst(at, WON.sparks, { ...WON.burst, colour });
effects.ring(at, { ...WON.ring, colour });
WON.notes.forEach((note, i) => sound.tone(sound.note(note, WON.base), { ...WON.tone, delay: i * WON.gap }));
board.cheer();
}
function onWorn({ kit: { effects, sound } }, { name }, state) {
effects.ring(heroPlace(state), { ...WORN.ring, colour: powerColour(name) });
sound.tone(WORN.base, WORN.tone);
}
function onRefused(scene, event) {
scene.refused = { room: event.room, age: 0 };
playTone(scene.kit.sound, REFUSED);
}
const HANDLERS = {
flight: onFlight, 'room-enter': onRoomEnter, 'lock-cleared': onLockCleared, arrive: onArrive,
'rooms-opened': onRoomsOpened, 'kernel-open': onKernelOpen, 'power-won': onPowerWon, worn: onWorn, refused: onRefused,
};
export function hearEvent(scene, event, state) {
HANDLERS[event.type]?.(scene, event, state);
scene.view.hear(event, state);
}
