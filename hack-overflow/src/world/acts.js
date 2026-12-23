import { AWARD_STAGES, awardAt } from './award.js';
import { OPENING_STAGES, openingAt } from './opening.js';
import { createSign } from './sign.js';
import { ZONES } from './zones.js';
const PATIENCE = 1.4;
const NOTHING = { veil: 1, holds: false };
const ACTS = {
opening: { at: openingAt, stages: OPENING_STAGES, waiting: { veil: 0, holds: true }, modes: ['room'] },
award: { at: awardAt, stages: AWARD_STAGES, waiting: NOTHING, modes: ['board', 'ending'] },
};
function begin(stage, { words, ...act }) {
stage.sign.write(...words);
stage.act = { age: 0, waited: 0, ...act };
}
function end(stage) {
stage.sign.clear();
stage.act = null;
return NOTHING;
}
function lookOf({ act }) {
if (!act) return null;
const { name, age, zone, room } = act;
return { ...ACTS[name].at(age), zone, room };
}
function waitOf(stage, seconds) {
const { act, ready } = stage;
if (ready(act.zone)) return null;
act.waited += seconds;
return act.waited < act.patience ? ACTS[act.name].waiting : end(stage);
}
function step(stage, seconds, mode) {
const { act, sign } = stage;
if (!act) return NOTHING;
const { at, modes } = ACTS[act.name];
if (!modes.includes(mode)) return end(stage);
const wait = act.age === 0 && waitOf(stage, seconds);
if (wait) return wait;
act.age += seconds;
const now = at(act.age);
sign.show(now?.words ?? 0);
return now ?? end(stage);
}
function skip(stage) {
const { act } = stage;
if (!act) return false;
const { stages, waiting } = ACTS[act.name];
if (act.age === 0) {
if (waiting.holds) end(stage);
return waiting.holds;
}
const next = stages.find((from) => from > act.age);
if (!next) return false;
act.age = next;
return true;
}
export function createActs({ win, parent, ready }) {
const stage = { act: null, sign: createSign(win, parent), ready };
return {
step: (seconds, mode) => step(stage, seconds, mode),
look: () => lookOf(stage),
open: (patience) => begin(stage, { name: 'opening', zone: 0, patience, words: ['THE MACHINE', 'BEFORE THE DARK'] }),
award(zone, room) {
begin(stage, { name: 'award', zone, room, patience: PATIENCE, words: [ZONES[zone].name, 'IS AWAKE'] });
},
skip: () => skip(stage),
stop: stage.sign.stop,
};
}
