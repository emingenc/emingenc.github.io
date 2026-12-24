import { sectorColour } from '../view/palette.js';
import { awardAt } from './award.js';
import { marginsOf } from './margins.js';
import { openingAt } from './opening.js';
import { createSign } from './sign.js';
import { ZONES } from './zones.js';
const PATIENCE = 0.7;
const NOTHING = { veil: 1, holds: false };
const ACTS = {
opening: { at: openingAt, kind: 'caption', waiting: { veil: 0, holds: true }, modes: ['room'] },
award: { at: awardAt, kind: 'name', waiting: NOTHING, modes: ['board', 'ending', 'flight'] },
};
function begin(stage, { words, colour, ...act }) {
stage.sign.write(words, { kind: ACTS[act.name].kind, colour });
stage.act = { age: 0, waited: 0, left: 0, isLeft: false, ...act };
}
function end(stage) {
stage.sign.clear();
stage.act = null;
return NOTHING;
}
const nowOf = ({ name, age, left }) => ACTS[name].at(age, left);
const lookOf = ({ act }) => act && { ...nowOf(act), zone: act.zone, room: act.room };
function waitOf(stage, seconds) {
const { act, ready } = stage;
if (act.isLeft) return end(stage);
if (ready(act.zone)) return null;
act.waited += seconds;
return act.waited < act.patience ? ACTS[act.name].waiting : end(stage);
}
function step(stage, seconds, mode) {
const { act, sign } = stage;
if (!act) return NOTHING;
if (!ACTS[act.name].modes.includes(mode)) return end(stage);
act.isLeft ||= mode === 'flight';
const wait = act.age === 0 && waitOf(stage, seconds);
if (wait) return wait;
act.age += seconds;
if (act.isLeft) act.left += seconds;
const now = nowOf(act);
sign.show(now?.words ?? 0);
return now ?? end(stage);
}
function skip(stage) {
const { act } = stage;
if (!act) return false;
const { holds } = ACTS[act.name].waiting;
if (holds) end(stage);
else act.isLeft ||= nowOf(act).spread > 0;
return holds;
}
function yieldAward({ act }) {
if (act?.name === 'award') act.isLeft = true;
}
function stand({ act, sign }, { roomBox, stage, state }) {
if (act?.name === 'opening' && roomBox) sign.stand(roomBox.bottom);
if (act?.name === 'award' && state.mode !== 'flight') sign.fill(marginsOf(stage));
}
const speaks = ({ act, ready }) => act?.name === 'award' && (act.age > 0 || ready(act.zone));
export function createActs({ win, canvas, ready }) {
const stage = { act: null, sign: createSign(win, canvas), ready };
return {
step: (seconds, mode) => step(stage, seconds, mode),
stand: (pen) => stand(stage, pen),
look: () => lookOf(stage),
speaks: () => speaks(stage),
open: (patience) => begin(stage, { name: 'opening', zone: 0, patience, words: ['THE MACHINE', 'BEFORE THE DARK'] }),
award(zone, room) {
const words = [ZONES[zone].name, 'IS AWAKE'];
begin(stage, { name: 'award', zone, room, patience: PATIENCE, words, colour: sectorColour(zone) });
},
skip: () => skip(stage),
yieldAward: () => yieldAward(stage),
stop: stage.sign.stop,
};
}
