import { FAMILIES } from '../core/families.js';
import { countStars } from '../core/skill.js';
import { cardStars } from '../logic/star-rows.js';
import { startWork, viewOf } from '../logic/work.js';
import { make } from './screen/dom.js';
import { buildFrame, setActions, tell } from './screen/frame.js';
import { createPadlock } from './screen/padlock.js';
import { buildStars, buildTitle, familyColour } from './screen/result.js';
import { createTask } from './screen/task.js';
import { workSetup } from './visit.js';
const ALL_STARS = 3;
const MORE_STARS = 'Open the lock again to win more stars for the map. SKILL keeps your first solve.';
const ALL_WON = 'All 3 stars are yours. SKILL keeps your first solve.';
function buildParts(host, { problem, task }) {
const doc = host.win.document;
const padlock = createPadlock(doc, problem.tests.length + 1);
const shown = createTask(doc, task);
padlock.show({ state: 'open', passed: problem.tests.length + 1 });
shown.show({ plan: null });
return buildFrame(host, { name: 'Best solve', middle: padlock.node, left: [shown.node] });
}
function buildFamily(doc, familyId) {
const { name } = FAMILIES.find(({ id }) => id === familyId);
const node = make(doc, 'p', { className: 'lock-family', text: name });
node.style.setProperty('--tint', familyColour(familyId));
return node;
}
function paint(parts, { problem, best }) {
const { doc, body } = parts;
const hasAll = countStars(best) === ALL_STARS;
tell(parts, { text: best ? 'YOUR BEST SOLVE' : 'SOLVED IN AN OLD VERSION' });
const note = make(doc, 'p', { className: 'lock-facts', text: hasAll ? ALL_WON : MORE_STARS });
const stars = buildStars(parts, cardStars(best));
body.replaceChildren(buildTitle(doc, problem), buildFamily(doc, problem.family), stars, note);
setActions(parts, [
{ act: 'play', text: 'PLAY THE ROOM', note: 'THE GHOSTS', isMain: hasAll },
{ act: 'again', text: 'OPEN AGAIN', note: 'THE LOCK', isMain: !hasAll }]);
}
export function createCardPage({ host, visit, calls, go }) {
const { problem, look, random } = workSetup({ ...visit, isAgain: true }, host.content);
const { task } = viewOf(startWork({ problem, look, random }));
const parts = buildParts(host, { problem, task });
const presses = {
play: () => calls.left({ kind: 'play', id: visit.id }),
again: () => go({ kind: 'lock', isAgain: true }),
};
parts.root.dataset.step = 'card';
return {
root: parts.root,
enter() {
paint(parts, { problem, best: visit.record.locks[visit.id].best });
parts.tray.focus({ preventScroll: true });
},
press: (act) => presses[act]?.(),
leave: () => calls.left(null),
stop() {},
};
}
