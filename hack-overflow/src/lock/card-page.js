import { countStars } from '../core/skill.js';
import { cardStars } from '../logic/star-rows.js';
import { startWork, viewOf } from '../logic/work.js';
import { make } from './screen/dom.js';
import { buildFrame, setActions, tell } from './screen/frame.js';
import { createPadlock } from './screen/padlock.js';
import { buildStars, buildTitle } from './screen/result.js';
import { createTask } from './screen/task.js';
import { workSetup } from './visit.js';

const ALL_STARS = 3;
const NOTE = 'OPEN AGAIN can add stars to the map. SKILL counts the first look only. An echo counts too.';

function buildParts(host, { problem, task }) {
  const doc = host.win.document;
  const padlock = createPadlock(doc, problem.tests.length + 1);
  const shown = createTask(doc, task);
  padlock.show({ state: 'open', passed: problem.tests.length + 1 });
  shown.show({ plan: null });
  return buildFrame(host, { name: 'Best solve', middle: padlock.node, left: [shown.node] });
}

function paint(parts, { problem, best }) {
  const { doc, body } = parts;
  const hasAll = countStars(best) === ALL_STARS;
  tell(parts, { text: best ? 'YOUR BEST SOLVE' : 'SOLVED IN AN OLD VERSION' });
  const note = make(doc, 'p', { className: 'lock-facts', text: NOTE });
  body.replaceChildren(buildTitle(doc, problem), buildStars(parts, cardStars(best)), note);
  setActions(parts, [
    { act: 'play', text: 'PLAY THE ROOM', isMain: hasAll }, { act: 'again', text: 'OPEN AGAIN', isMain: !hasAll }]);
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
