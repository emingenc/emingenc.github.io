import { lockHistory, newLockRun } from './lock-run.js';
import { testCounts } from '../judge/counts.js';
import { act, VERDICT_WORDS, view } from '../logic/index.js';
import { wordsFor } from '../view/device.js';
import { cue } from './screen/cues.js';
import { buildFrame } from './screen/frame.js';
import { enterScreen, leaveScreen, watchLine } from './screen/motion.js';
import { movePin, openPadlock, paintLock, paintSound, resetPins } from './screen/paint.js';
import { resultCard } from './screen/result.js';
import { breachSweep, probeSweep } from './screen/sweep.js';
import {
  breachWords, BUSY_WORDS, BUTTON_WORDS, HELP_WORDS, JUDGE_FAILED_WORDS, probeWords,
} from './screen/words.js';

const BACKGROUNDS = { tall: '../../assets/art/ui/breach-tall.webp', wide: '../../assets/art/ui/breach-wide.webp' };
const RESULTS = { [VERDICT_WORDS.P]: 'pass', [VERDICT_WORDS.W]: 'fail' };

function backgroundOf(win) {
  const shape = win.matchMedia('(orientation: portrait)').matches ? 'tall' : 'wide';
  return `url("${new URL(BACKGROUNDS[shape], import.meta.url).href}")`;
}

const isSolved = (run) => run.lock.stars !== null;
const canLeave = (session) => !isSolved(session.run);

function messageOf(session, lock) {
  if (session.message) return session.message;
  if (!session.lock.first) return '';
  return lock.line.length === 0 ? wordsFor(session.host.win)(HELP_WORDS) : BUTTON_WORDS;
}

function paint(session) {
  const shown = view(session.host.catalog, session.run);
  paintLock(session.parts, {
    lock: shown.lock,
    options: new Set(shown.options.map((option) => option.id)),
    busy: session.busy,
    canLeave: canLeave(session),
    message: messageOf(session, shown.lock),
  });
}

function later(session, delayMs, run) {
  if (delayMs > 0) session.timers.push(session.host.win.setTimeout(run, delayMs));
  else run();
}

function dropPin(session, step) {
  movePin(session.parts, step);
  cue(session.host.sound, step.state);
}

function playSweep(session, sweep, done) {
  for (const step of sweep.steps) later(session, step.atMs, () => dropPin(session, step));
  if (sweep.openAtMs !== null) later(session, sweep.openAtMs, () => openPadlock(session.parts));
  later(session, sweep.durationMs, done);
}

function endJudge(session, message) {
  if (session.over) return;
  Object.assign(session, { busy: false, message, timers: [] });
  paint(session);
  const { root, buttons } = session.parts;
  if (!root.contains(root.ownerDocument.activeElement)) buttons[session.judged].focus();
}

function showResult(session) {
  const { root } = session.parts;
  const card = resultCard(root.ownerDocument, view(session.host.catalog, session.run).lock);
  root.append(card.node);
  card.button.focus();
  cue(session.host.sound, 'open');
}

function endBreach(session) {
  endJudge(session, breachWords(session.problem, session.run.lock));
  if (isSolved(session.run) && !session.over) showResult(session);
}

function tellResult(session, result) {
  const { run, calls, attempts } = session;
  if (result === 'pass') calls.accepted({ stars: run.lock.stars, attempts });
  else calls.tried({ history: lockHistory(run) });
}

function showBreach(session, run) {
  const submit = run.lock.lastSubmit;
  const result = RESULTS[submit.verdict] ?? 'error';
  session.run = run;
  session.attempts += 1;
  session.calls.attempt({ result, attemptNo: session.attempts });
  tellResult(session, result);
  const stretch = session.lock.first && session.attempts === 1;
  const sweep = breachSweep(submit, { pinCount: session.parts.pins.length, calm: session.host.calm, stretch });
  playSweep(session, sweep, () => endBreach(session));
}

function showProbe(session, run) {
  session.run = run;
  const sweep = probeSweep(run.lock.lastRun, { cases: session.problem.cases, calm: session.host.calm });
  playSweep(session, sweep, () => endJudge(session, probeWords(session.problem, run.lock)));
}

const VERDICT_SHOWS = { run: showProbe, submit: showBreach };

function judgeLine(session, id) {
  if (session.busy) return;
  Object.assign(session, { busy: true, judged: id, message: BUSY_WORDS[id] });
  resetPins(session.parts);
  paint(session);
  session.host.judge(session.run, id).then(
    (run) => {
      if (!session.over) VERDICT_SHOWS[id](session, run);
    },
    () => endJudge(session, JUDGE_FAILED_WORDS),
  );
}

function editLine(session, id) {
  if (session.busy) return;
  const { parts, host } = session;
  const before = session.run.lock.line.length;
  const moveChips = host.calm ? null : watchLine(parts, id, host.win);
  session.run = act(host.catalog, session.run, id);
  const now = session.run.lock.line.length;
  if (now === 0) session.message = '';
  cue(host.sound, now > before ? 'chip' : 'remove');
  resetPins(parts);
  paint(session);
  moveChips?.();
}

function leaveLock(session) {
  if (session.over || !canLeave(session)) return;
  session.over = true;
  session.calls.left({ history: lockHistory(session.run) });
}

function openBoard(session) {
  session.over = true;
  session.calls.left({});
}

function showMuted(session, muted) {
  session.muted = muted;
  paintSound(session.parts, muted);
}

function toggleSound(session) {
  const on = session.muted;
  showMuted(session, !on);
  session.calls.sound(on);
}

const PRESSES = { map: leaveLock, sound: toggleSound, 'open-board': openBoard, run: judgeLine, submit: judgeLine };

function hearClick(session, event) {
  const node = event.target.closest('[data-act]');
  if (!node || node.disabled || session.over) return;
  session.host.sound?.wake();
  const id = node.dataset.act;
  const press = PRESSES[id] ?? editLine;
  press(session, id);
}

function newSession(host, lock, calls) {
  const problem = host.catalog.problemByKey.get(lock.key);
  const run = newLockRun(host.catalog, { key: lock.key, attempt: 0, history: lock.history });
  const parts = buildFrame(host.root.ownerDocument, {
    problem,
    family: host.catalog.familyByKey.get(problem.family).name,
    tray: run.lock.tray.labels,
    pinCount: testCounts(problem.cases).total + 1,
  });
  const attempts = run.lock.submitted?.length ?? 0;
  const state = { busy: false, over: false, judged: null, message: '', timers: [], muted: lock.muted };
  return { host, lock, calls, problem, run, parts, attempts, ...state };
}

function showSession(session) {
  const { host, parts } = session;
  parts.root.style.backgroundImage = backgroundOf(host.win);
  if (host.calm) parts.root.dataset.calm = 'true';
  parts.root.addEventListener('click', (event) => hearClick(session, event));
  enterScreen(parts.root, host);
  host.root.append(parts.root);
  paint(session);
  paintSound(parts, session.muted);
  parts.tray.focus();
}

function endSession(session) {
  const { host, parts } = session;
  session.over = true;
  for (const timer of session.timers) host.win.clearTimeout(timer);
  const drop = leaveScreen(parts.root, host);
  host.root.querySelector('canvas')?.focus();
  return drop;
}

export function createLockScreen(host) {
  let session = null;
  let dropLast = () => {};
  const close = () => {
    if (session) dropLast = endSession(session);
    session = null;
  };
  const withSession = (run) => (value) => {
    if (session) run(session, value);
  };
  return {
    open(lock, calls) {
      close();
      dropLast(); 
      session = newSession(host, lock, calls);
      showSession(session);
    },
    close, isOpen: () => session !== null,
    leave: withSession(leaveLock),
    setMuted: withSession(showMuted),
  };
}
