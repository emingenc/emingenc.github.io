import { act, programOf, savedOf, settle, startWork, viewOf } from '../logic/work.js';
import { pinPlan } from './pins.js';
import { cue, cueOf } from './screen/cues.js';
import { make, mark } from './screen/dom.js';
import { buildFrame, setActions, tell } from './screen/frame.js';
import { createTimers } from './screen/motion.js';
import { createPadlock } from './screen/padlock.js';
import { paintPlan } from './screen/plan.js';
import { createProgram } from './screen/program.js';
import { paintResult } from './screen/result.js';
import { createTask } from './screen/task.js';
import { paintTray } from './screen/tray.js';
import { plateWidth } from './screen/widths.js';
import { isKeyReady, sayingOf, WORDS } from './screen/words.js';
import { createTracker } from './track.js';
import { workSetup } from './visit.js';

const PAINTERS = { plan: paintPlan, why: paintPlan, build: paintTray, judging: paintTray, solved: paintResult };
const STEP_NAMES = { judging: 'build', solved: 'result' };
const PIN_CUES = { shut: 'passed', jammed: 'jammed', open: 'open' };

function buildParts(host, work) {
  const doc = host.win.document;
  const { problem } = work;
  const { task, isEcho } = viewOf(work);
  const parts = {
    task: createTask(doc, task),
    program: createProgram(doc, problem),
    blank: make(doc, 'div', { className: 'lock-blank' }),
    padlock: createPadlock(doc, problem.tests.length + 1),
  };
  const left = [parts.task.node, parts.program.node, parts.blank];
  const frame = buildFrame(host, { name: isEcho ? 'Echo' : 'Lock', middle: parts.padlock.node, left });
  frame.tray.style.setProperty('--plate', plateWidth(problem));
  return { ...parts, ...frame };
}

function padlockLook({ step, build }, count) {
  if (step === 'solved') return { state: 'open', passed: count };
  return build?.failure ? { state: 'jammed', passed: build.failure.passed } : { state: 'shut', passed: 0 };
}

function actionsOf({ step, build }, { kind, isAgain }) {
  if (step === 'plan') return [];
  if (step === 'why') return [{ act: 'build', text: 'BUILD THE RIGHT ONE', isMain: true }];
  if (step === 'solved') {
    const isNew = kind === 'lock' && !isAgain;
    return [{ act: 'skill', text: 'SKILL' }, { act: 'finish', text: isNew ? 'OPEN THE MAP' : 'MAP', isMain: true }];
  }
  const { help, undo, breach } = build.can;
  return [
    { act: 'help', text: 'HELP', isOff: !help }, { act: 'undo', text: 'UNDO', isOff: !undo },
    { act: 'breach', text: 'BREACH', isMain: true, isOff: !breach }];
}

const heldAct = ({ doc, root }) => (root.contains(doc.activeElement) ? doc.activeElement.dataset.act : undefined);

function giveFocus({ root, tray }, held) {
  const same = held && root.querySelector(`[data-act="${held}"]`);
  const next = [same, root.querySelector('[data-main]'), tray].find((node) => node && !node.disabled);
  next.focus({ preventScroll: true });
}

function paint(page) {
  const { parts, work } = page;
  const view = viewOf(work);
  const held = heldAct(parts);
  parts.root.dataset.step = STEP_NAMES[view.step] ?? view.step;
  mark(parts.root, 'data-full', view.step !== 'solved' && isKeyReady(view));
  parts.task.show({ plan: view.task.plan, isOpen: page.isTaskOpen });
  parts.program.show(view.build);
  parts.blank.hidden = Boolean(view.build);
  parts.padlock.show(padlockLook(view, work.problem.tests.length + 1));
  tell(parts, page.hasNoAnswer ? WORDS.noAnswer : sayingOf(view));
  PAINTERS[view.step](parts, view);
  setActions(parts, actionsOf(view, page.visit));
  giveFocus(parts, held);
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

function sweep(page, verdict) {
  const { host, parts, timers } = page;
  const { moves, endAt } = pinPlan(verdict, { isCalm: host.calm, isFirst: page.visit.isFirst });
  page.wait = 'pins';
  for (const move of moves) {
    timers.later(move.at, () => {
      parts.padlock.show(move);
      cue(host.sound, PIN_CUES[move.state]);
    });
  }
  timers.later(endAt, () => {
    page.wait = null;
    paint(page);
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
  page.wait = 'verdict';
  const verdict = await verdictOf(page);
  if (page.isOver) return;
  page.wait = null;
  if (verdict) {
    takeVerdict(page, verdict);
  } else if (page.wantsOut) {
    goOut(page);
  } else {
    Object.assign(page, { work: before, hasNoAnswer: true });
    paint(page);
  }
}

function play(page, id) {
  const before = page.work;
  const work = act(before, id);
  if (page.wait || work === before) return;
  Object.assign(page, { work, isTaskOpen: false, hasNoAnswer: false });
  keep(page);
  page.tracker.acted(before.look, work.look);
  cue(page.host.sound, cueOf(id, work.look));
  paint(page);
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
  const page = {
    ...context, isSaved, work, parts: buildParts(host, work), tracker: createTracker(calls.track, visit),
    timers: createTimers(host.win), wait: null, wantsOut: false, isOver: false, isTaskOpen: false, hasNoAnswer: false,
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
