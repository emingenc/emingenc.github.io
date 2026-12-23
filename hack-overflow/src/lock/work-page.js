import { movesOf } from '../logic/moves.js';
import { act, programOf, savedOf, settle, startWork, viewOf } from '../logic/work.js';
import { PIN_TIMING, pinPlan } from './pins.js';
import { cue, cueOf, ringStars } from './screen/cues.js';
import { mark } from './screen/dom.js';
import { buildFrame, setActions, tell } from './screen/frame.js';
import { createFlyers } from './screen/flyers.js';
import { createTimers } from './screen/motion.js';
import { createPadlock } from './screen/padlock.js';
import { paintPlan } from './screen/plan.js';
import { createProgram } from './screen/program.js';
import { paintResult } from './screen/result.js';
import { createTask } from './screen/task.js';
import { paintTray } from './screen/tray.js';
import { plateWidth } from './screen/widths.js';
import { buildWords, helpWords, isKeyReady, sayingOf, WORDS } from './screen/words.js';
import { createTracker } from './track.js';
import { workSetup } from './visit.js';
const PAINTERS = { plan: paintPlan, why: paintPlan, build: paintTray, judging: paintTray, solved: paintResult };
const STEP_NAMES = { judging: 'build', solved: 'result' };
const SAME_LIST = ['why', 'judging'];
const PIN_CUES = { shut: 'passed', jammed: 'jammed', open: 'open' };
const PICK_MS = 160;
function buildParts(host, work) {
const doc = host.win.document;
const { problem } = work;
const { task, isEcho } = viewOf(work);
const parts = {
task: createTask(doc, task),
program: createProgram(doc, problem),
padlock: createPadlock(doc, problem.tests.length + 1),
};
const left = [parts.task.node, parts.program.node];
const frame = buildFrame(host, { name: isEcho ? 'Echo' : 'Lock', middle: parts.padlock.node, left });
frame.tray.style.setProperty('--plate', plateWidth(problem));
return { ...parts, ...frame };
}
function padlockLook({ step, build }, count) {
if (step === 'solved') return { state: 'open', passed: count };
const failure = build?.failure;
return failure && !failure.isOld ? { state: 'jammed', passed: failure.passed } : { state: 'shut', passed: 0 };
}
function actionsOf(view, { kind, isAgain }) {
const { step, build } = view;
if (step === 'plan') return [];
if (step === 'why') return [{ act: 'build', text: buildWords(view), isMain: true }];
if (step === 'solved') {
const isNew = kind === 'lock' && !isAgain;
return [{ act: 'skill', text: 'SKILL' }, { act: 'finish', text: isNew ? 'OPEN THE MAP' : 'MAP', isMain: true }];
}
const { help, undo, breach } = build.can;
return [
{ act: 'help', text: 'HELP', ...helpWords(build.helpPrice), isOff: !help }, { act: 'undo', text: 'UNDO', isOff: !undo },
{ act: 'breach', text: 'BREACH', isMain: true, isOff: !breach }];
}
const heldAct = ({ doc, root }) => (root.contains(doc.activeElement) ? doc.activeElement.dataset.act : undefined);
function giveFocus({ root, tray }, held) {
const same = held && root.querySelector(`[data-act="${held}"]`);
const next = [same, root.querySelector('[data-main]'), tray].find((node) => node && !node.disabled);
next.focus({ preventScroll: true });
}
const isNewList = (step, before) => step !== before && !SAME_LIST.includes(step);
function showBlocks({ body }, moves) {
const back = moves.filter(({ to }) => to.startsWith('plate-'));
for (const { to } of back) body.querySelector(`[data-code="${to}"]`).scrollIntoView({ block: 'nearest' });
}
function draw(page, view, moves) {
const { parts, work } = page;
const held = heldAct(parts);
parts.root.dataset.step = STEP_NAMES[view.step] ?? view.step;
mark(parts.root, 'data-enters', Boolean(view.build) && !page.shown?.build);
mark(parts.root, 'data-full', view.step !== 'solved' && isKeyReady(view));
mark(parts.root, 'data-opens', false);
parts.task.show({ plan: view.task.plan, isOpen: page.isTaskOpen });
parts.program.show(view.build);
parts.padlock.show(padlockLook(view, work.problem.tests.length + 1));
tell(parts, page.hasNoAnswer ? WORDS.noAnswer : sayingOf(view));
PAINTERS[view.step](parts, view);
if (isNewList(view.step, page.shown?.step)) parts.tray.scrollTop = 0;
else showBlocks(parts, moves);
setActions(parts, actionsOf(view, page.visit));
giveFocus(parts, held);
}
function paint(page) {
const view = viewOf(page.work);
const moves = view.build && page.shown?.build ? movesOf(page.shown.build, view.build) : [];
page.fly(moves, () => draw(page, view, moves));
page.shown = view;
}
function wait(page, reason) {
page.wait = reason;
mark(page.parts.root, 'data-runs', reason === 'verdict' || reason === 'pins');
}
function keep(page) {
if (page.isSaved) page.calls.keep(savedOf(page.work));
}
function goOut(page) {
page.tracker.left(viewOf(page.work).step);
page.calls.left(null);
}
function leave(page) {
if (page.wait === 'verdict') page.wantsOut = true;
else goOut(page);
}
function showMove({ host, parts, work }, move) {
parts.padlock.show(move);
cue(host.sound, PIN_CUES[move.state]);
if (move.state !== 'open') return;
const saying = sayingOf(viewOf(work));
tell(parts, saying);
if (!host.calm) parts.padlock.swell(parts.root, { text: saying.text, holdMs: PIN_TIMING.revealHoldMs });
}
function sweep(page, verdict) {
const { host, timers } = page;
const { moves, endAt } = pinPlan(verdict, { isCalm: host.calm, isFirst: page.visit.isFirst });
wait(page, 'pins');
for (const move of moves) timers.later(move.at, () => showMove(page, move));
timers.later(endAt, () => {
wait(page, null);
paint(page);
if (page.shown.result) ringStars(host.sound, page.shown.result.stars, timers);
});
}
function takeVerdict(page, verdict) {
page.work = settle(page.work, verdict);
page.tracker.judged(page.work.look, verdict);
if (verdict.failure) keep(page);
else page.work = { ...page.work, look: page.calls.solved({ look: page.work.look }) ?? page.work.look };
if (page.wantsOut) goOut(page);
else sweep(page, verdict);
}
async function verdictOf({ host, work }) {
try {
return await host.judge.judge(work.problem, programOf(work));
} catch (error) {
console.error('The judge did not answer.', error);
return null;
}
}
async function runTests(page, before) {
wait(page, 'verdict');
const verdict = await verdictOf(page);
if (page.isOver) return;
wait(page, null);
if (verdict) {
takeVerdict(page, verdict);
} else if (page.wantsOut) {
goOut(page);
} else {
Object.assign(page, { work: before, hasNoAnswer: true });
paint(page);
}
}
function showPick(page, id) {
const { host, parts, timers } = page;
for (const key of parts.body.querySelectorAll('.lock-key')) key.dataset.state = key.dataset.act === id ? 'right' : 'out';
wait(page, 'pick');
timers.later(host.calm ? 0 : PICK_MS, () => {
wait(page, null);
paint(page);
});
}
function play(page, id) {
const before = page.work;
const work = act(before, id);
if (page.wait || work === before) return;
Object.assign(page, { work, isTaskOpen: false, hasNoAnswer: false });
keep(page);
page.tracker.acted(before.look, work.look);
cue(page.host.sound, cueOf(id, work.look));
if (id.startsWith('card-') && viewOf(work).step === 'build') showPick(page, id);
else paint(page);
if (id === 'breach') runTests(page, before);
}
const PRESSES = {
finish: leave,
skill: ({ go }) => go({ kind: 'skill' }),
task(page) {
page.isTaskOpen = !page.isTaskOpen;
page.parts.task.show({ plan: viewOf(page.work).task.plan, isOpen: page.isTaskOpen });
},
};
export function createWorkPage(context) {
const { host, visit, calls } = context;
const { isSaved, ...start } = workSetup(visit, host.content);
const work = startWork(start);
const parts = buildParts(host, work);
const timers = createTimers(host.win);
const page = {
...context, isSaved, work, parts, timers, fly: createFlyers(parts, host, timers), shown: null,
tracker: createTracker(calls.track, visit), wait: null, wantsOut: false, isOver: false, isTaskOpen: false, hasNoAnswer: false,
};
return {
root: page.parts.root,
enter: () => paint(page),
press: (id) => (PRESSES[id] ?? ((own) => play(own, id)))(page),
leave: () => leave(page),
stop() {
page.isOver = true;
page.timers.stop();
},
};
}
