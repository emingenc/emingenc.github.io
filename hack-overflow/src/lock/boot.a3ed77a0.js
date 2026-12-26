export default {
'src/lock/boot.js': ($out, $need, $part, $here) => {
Object.assign($out, { bootLock });
const { loadAgain } = $need('src/again.js');
const { default: content } = $need('src/content.gen.js');
const { createJudge } = $need('src/lock/judge-client.js');
const { createScreen } = $need('src/lock/screen.js');
const SHEET = new URL('../../styles/cut/lock.css', $here).href;
function addSheet(doc, address) {
const link = doc.createElement('link');
link.setAttribute('rel', 'stylesheet');
link.setAttribute('href', address);
return new Promise((resolve, reject) => {
link.addEventListener('load', resolve);
link.addEventListener('error', () => {
link.remove();
reject(new Error('The sheet of the lock did not load.'));
});
doc.head.append(link);
});
}
async function bootLock(host) {
const { win } = host;
await loadAgain((place) => addSheet(win.document, place(SHEET)), win);
const judge = createJudge(win);
judge.warm();
return createScreen({ ...host, content, judge });
}
},
'src/lock/screen.js': ($out, $need, $part, $here) => {
Object.assign($out, { createScreen });
const { createCardPage } = $need('src/lock/card-page.js');
const { enterScreen, leaveScreen } = $need('src/lock/screen/motion.js');
const { createResultPage } = $need('src/lock/result-page.js');
const { createSkillPage } = $need('src/lock/skill-page.js');
const { createWorkPage } = $need('src/lock/work-page.js');
const PAGES = { lock: createWorkPage, echo: createWorkPage, card: createCardPage, skill: createSkillPage, result: createResultPage };
const GUARD_MS = 350;
const paintSound = ({ page, isMuted }) => page.root.querySelector('[data-act="sound"]').setAttribute('aria-pressed', String(!isMuted));
function mute(session, isMuted) {
session.isMuted = isMuted;
paintSound(session);
}
const BAR = {
map: ({ page }) => page.leave(),
sound(session) {
mute(session, !session.isMuted);
session.calls.sound(!session.isMuted);
},
};
function press({ host, session }, act) {
if (!session?.isReady) return;
host.sound?.wake();
if (BAR[act]) BAR[act](session);
else session.page.press(act);
}
function listen(screen, { root }) {
const isHere = () => screen.session?.page.root === root;
root.addEventListener('click', ({ target }) => {
const node = target.closest('[data-act]');
if (node && !node.disabled && isHere()) press(screen, node.dataset.act);
});
root.addEventListener('keydown', ({ key, repeat }) => {
if (key === 'Backspace' && !repeat && isHere()) press(screen, 'undo');
});
}
function shutRest({ root }, page) {
for (const node of root.children) {
if (node !== page) node.setAttribute('inert', '');
}
}
const wakeRest = ({ root }) => [...root.children].forEach((node) => node.removeAttribute('inert'));
function show(screen, visit) {
const { host, session } = screen;
session.page?.stop();
session.page?.root.remove();
const go = (next) => show(screen, { ...visit, isAgain: false, ...next });
session.page = PAGES[visit.kind]({ host, visit, calls: session.calls, go });
listen(screen, session.page);
paintSound(session);
host.root.append(session.page.root);
shutRest(host, session.page.root);
session.page.enter();
}
function close(screen) {
const { host, session } = screen;
if (!session) return;
screen.session = null;
host.win.clearTimeout(session.guard);
session.page.stop();
wakeRest(host);
screen.dropLast = leaveScreen(session.page.root, host);
host.root.querySelector('canvas')?.focus();
}
function open(screen, visit, calls) {
const { host } = screen;
close(screen);
screen.dropLast();
const session = { calls, isMuted: visit.isMuted, isReady: false, page: null };
session.guard = host.win.setTimeout(() => { session.isReady = true; }, GUARD_MS);
screen.session = session;
show(screen, visit);
enterScreen(session.page.root, host);
}
function createScreen(host) {
const screen = { host, session: null, dropLast: () => {} };
return {
open: (visit, calls) => open(screen, visit, calls),
close: () => close(screen),
isOpen: () => screen.session !== null,
leave: () => screen.session?.page.leave(),
setMuted: (isMuted) => { if (screen.session) mute(screen.session, isMuted); },
};
}
},
'src/lock/work-page.js': ($out, $need, $part, $here) => {
Object.assign($out, { createWorkPage });
const { KERNEL } = $need('src/core/levels.js');
const { mistakeOf } = $need('src/logic/mistake.js');
const { movesOf } = $need('src/logic/moves.js');
const { act, programOf, savedOf, settle, startWork, viewOf } = $need('src/logic/work.js');
const { PIN_TIMING, pinPlan } = $need('src/lock/pins.js');
const { cue, cueOf, ringStars } = $need('src/lock/screen/cues.js');
const { mark } = $need('src/lock/screen/dom.js');
const { buildFrame, setActions, tell } = $need('src/lock/screen/frame.js');
const { createFlyers } = $need('src/lock/screen/flyers.js');
const { createTimers } = $need('src/lock/screen/motion.js');
const { paintMiss } = $need('src/lock/screen/miss.js');
const { createPadlock } = $need('src/lock/screen/padlock.js');
const { paintPlan } = $need('src/lock/screen/plan.js');
const { createProgram } = $need('src/lock/screen/program.js');
const { paintResult } = $need('src/lock/screen/result.js');
const { createScene } = $need('src/lock/screen/scene.js');
const { createTask } = $need('src/lock/screen/task.js');
const { paintTray } = $need('src/lock/screen/tray.js');
const { plateWidth } = $need('src/lock/screen/widths.js');
const { breachWords, buildWords, helpWords, isKeyReady, sayingOf, WORDS } = $need('src/lock/screen/words.js');
const { createTracker } = $need('src/lock/track.js');
const { workSetup } = $need('src/lock/visit.js');
const PAINTERS = { plan: paintPlan, why: paintPlan, build: paintTray, judging: paintTray, missed: paintMiss, solved: paintResult };
const STEP_NAMES = { judging: 'build', solved: 'result' };
const SAME_LIST = ['why', 'judging'];
const PIN_CUES = { shut: 'passed', jammed: 'jammed', open: 'open' };
const PIN_SCENES = { shut: 'cut', jammed: 'blow', open: 'end' };
const PICK_MS = 160;
const STACK = 'stack-';
const SHUT = { isTaskOpen: false, openStack: null, areLinesOpen: false };
function nameOf({ isPractice, test, isEcho }) {
if (isPractice) return 'Practice';
if (test) return 'Skill test';
return isEcho ? 'Echo' : 'Lock';
}
const placeOf = ({ kind, id }) => (kind === 'echo' ? KERNEL.id : id);
function buildParts(host, { id, record, work, isPractice }) {
const doc = host.win.document;
const { problem } = work;
const { task, test, isEcho } = viewOf(work);
const parts = {
task: createTask(doc, task, { isTest: Boolean(test) }),
program: createProgram(doc, problem, { isTest: Boolean(test) }),
padlock: createPadlock(doc, problem.tests.length + 1),
scene: createScene(host, { id, record, isTest: Boolean(test) }),
};
const left = [parts.task.node, parts.program.node, parts.scene.node];
const frame = buildFrame(host, { name: nameOf({ isPractice, test, isEcho }), middle: parts.padlock.node, id, left });
frame.tray.style.setProperty('--plate', plateWidth(problem));
mark(frame.root, 'data-test', Boolean(test));
return { ...parts, ...frame };
}
function padlockLook({ step, build }, count) {
if (step === 'solved') return { state: 'open', passed: count };
const failure = build?.failure;
return failure && !failure.isOld ? { state: 'jammed', passed: failure.passed } : { state: 'shut', passed: 0 };
}
function solvedActions({ kind, isAgain }, isPractice) {
if (isPractice) return [{ act: 'retry', text: 'NEW TEST', isMain: true }];
const isNew = kind === 'lock' && !isAgain;
return [{ act: 'skill', text: 'SKILL' }, { act: 'finish', text: isNew ? 'OPEN THE MAP' : 'MAP', isMain: true }];
}
function buildActions({ build, test }, { isPractice }) {
const { help, undo, breach } = build.can;
const helpKey = { act: 'help', text: 'HELP', ...helpWords(build.helpPrice), isOff: !help };
return [
...(test || isPractice ? [] : [helpKey]), { act: 'undo', text: 'UNDO', isOff: !undo },
{ act: 'breach', text: 'RUN TESTS', ...breachWords(test), isMain: true, isOff: !breach }];
}
const ACTIONS = {
plan: () => [],
why: (view) => [{ act: 'build', text: buildWords(view), isMain: true }],
missed: () => [{ act: 'practise', text: 'PRACTISE', isMain: true }],
solved: (view, { visit, isPractice }) => solvedActions(visit, isPractice),
};
const actionsOf = (view, page) => (ACTIONS[view.step] ?? buildActions)(view, page);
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
mark(parts.root, 'data-lesson', view.test?.miss === 'code');
mark(parts.root, 'data-opens', false);
mark(parts.root, 'data-awake', view.step === 'solved');
parts.task.show({ plan: view.task.plan, isOpen: page.isTaskOpen });
parts.program.show(view.build, { isOpen: page.areLinesOpen });
parts.padlock.show(padlockLook(view, work.problem.tests.length + 1));
tell(parts, page.hasNoAnswer ? WORDS.noAnswer : sayingOf(view, page));
PAINTERS[view.step](parts, view, page);
if (isNewList(view.step, page.shown?.step)) parts.tray.scrollTop = 0;
else showBlocks(parts, moves);
setActions(parts, actionsOf(view, page));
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
function showMove(page, move) {
const { host, parts, work } = page;
parts.padlock.show(move);
cue(host.sound, PIN_CUES[move.state]);
parts.scene.hear(PIN_SCENES[move.state]);
if (move.state !== 'open') return;
mark(parts.root, 'data-awake', true);
const saying = sayingOf(viewOf(work), page);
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
function store(page, { failure }) {
if (failure) keep(page);
else if (page.isPractice) page.calls.practised();
else page.work = { ...page.work, look: page.calls.solved({ look: page.work.look }) ?? page.work.look };
}
function takeVerdict(page, verdict) {
page.work = settle(page.work, verdict);
page.tracker.judged(page.work, verdict);
store(page, verdict);
if (page.isOver) return;
if (page.wantsOut) {
goOut(page);
return;
}
sweep(page, verdict);
if (page.work.step === 'missed') takeLesson(page);
}
async function verdictOf({ host, work }) {
try {
return await host.judge.judge(work.problem, programOf(work));
} catch (error) {
console.error('The judge did not answer.', error);
return null;
}
}
async function takeLesson(page) {
const mistake = mistakeOf(page.work);
try {
const lesson = await page.host.judge.lesson(page.work.problem, mistake);
page.lesson = lesson && { ...lesson, why: mistake.why, isEarly: Boolean(mistake.order) };
} catch (error) {
console.error('The lesson did not come.', error);
}
if (!page.isOver && page.shown.step === 'missed') paint(page);
}
async function runTests(page, before) {
wait(page, 'verdict');
page.parts.scene.hear('ready');
const verdict = await verdictOf(page);
if (page.isOver) return;
wait(page, null);
if (verdict) {
takeVerdict(page, verdict);
} else if (page.wantsOut) {
goOut(page);
} else {
Object.assign(page, { work: before, hasNoAnswer: true });
page.parts.scene.hear('rest');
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
function showWrongPlan({ parts, work }) {
const { step, isPickRight } = viewOf(work);
if (['why', 'missed'].includes(step) && !isPickRight) parts.scene.hear('blow');
}
function play(page, id) {
const before = page.work;
const work = act(before, id);
if (page.wait || work === before) return;
Object.assign(page, { work, ...SHUT, hasNoAnswer: false });
keep(page);
if (page.isOver) return;
page.tracker.acted(before, work);
cue(page.host.sound, cueOf(id, viewOf(work)));
if (id.startsWith('card-') && viewOf(work).step === 'build') showPick(page, id);
else paint(page);
if (id.startsWith('card-')) showWrongPlan(page);
if (id === 'breach') runTests(page, before);
}
function openStack(page, id) {
if (page.wait) return;
const block = id.slice(STACK.length);
page.openStack = page.openStack === block ? null : block;
paint(page);
}
const PRESSES = {
finish: leave,
skill: ({ go }) => go({ kind: 'skill' }),
practise: ({ go }) => go({}),
retry: ({ go }) => go({}),
lines(page) {
page.areLinesOpen = true;
paint(page);
},
task(page) {
page.isTaskOpen = !page.isTaskOpen;
page.parts.task.show({ plan: viewOf(page.work).task.plan, isOpen: page.isTaskOpen });
},
};
function press(page, id) {
if (id.startsWith(STACK)) openStack(page, id);
else (PRESSES[id] ?? ((own) => play(own, id)))(page);
}
function enter(page) {
paint(page);
page.parts.scene.start();
}
function stop(page) {
page.isOver = true;
page.parts.scene.stop();
page.timers.stop();
}
function createWorkPage(context) {
const { host, visit, calls } = context;
const { isSaved, isPractice = false, ...start } = workSetup(visit, host.content);
const work = startWork(start);
const parts = buildParts(host, { id: placeOf(visit), record: visit.record, work, isPractice });
const timers = createTimers(host.win);
const page = {
...context, isSaved, isPractice, work, parts, timers, fly: createFlyers(parts, host, timers), shown: null,
tracker: createTracker(calls.track, { ...visit, isPractice }), wait: null, wantsOut: false, isOver: false, ...SHUT, hasNoAnswer: false, lesson: null,
};
return {
root: page.parts.root,
enter: () => enter(page),
press: (id) => press(page, id),
leave: () => leave(page),
stop: () => stop(page),
};
}
},
'src/lock/visit.js': ($out, $need, $part, $here) => {
Object.assign($out, { workSetup });
const { GATE, isGated, practiceProblem, testNow } = $need('src/core/gate.js');
const { KERNEL } = $need('src/core/levels.js');
const { hashText, seeded } = $need('src/core/random.js');
const { isBorrowed, newLook, RUNG } = $need('src/core/skill.js');
function lookOfTest(record, id, test) {
const held = isBorrowed(id, test.problem) ? null : record.looks[test.problem];
const look = held && !held.n ? held : { ...newLook(GATE.testRung), plan: test.plan, tries: test.tries };
return { ...look, rung: GATE.testRung };
}
const asBoss = ({ patterns, ...problem }) => problem;
function testSetup({ id, record }, { problems, mixedBy }) {
const test = testNow(record, id);
if (test.owes) {
const problem = problems[practiceProblem(record, id, test)];
return { problem, look: newLook(GATE.practiceRung), random: mixedBy('practice', test.misses), isSaved: false, isPractice: true, hasHelp: false };
}
const problem = problems[test.problem];
const start = { problem: id === KERNEL.id ? problem : asBoss(problem), look: lookOfTest(record, id, test), open: record.open[id], test };
return { ...start, random: mixedBy('test', test.misses), isSaved: true };
}
function workSetup({ id, record, isAgain = false }, { problems }) {
const mixedBy = (...parts) => seeded(hashText([id, record.mix, ...parts].join(':')));
if (!isAgain && isGated(id)) return testSetup({ id, record }, { problems, mixedBy });
const problem = problems[id];
if (isAgain) return { problem, look: newLook(RUNG.allLines), random: mixedBy(record.locks[id].clears), isSaved: false };
return { problem, look: record.looks[id], open: record.open[id], random: mixedBy(), isSaved: true };
}
},
'src/lock/track.js': ($out, $need, $part, $here) => {
Object.assign($out, { createTracker });
const RESULTS = { W: 'fail', T: 'fail', R: 'error', S: 'error' };
const missOf = ({ test }) => ({ step: test.plan ? 'build' : 'plan', test_no: test.misses + 1 });
function createTracker(track, { id, isAgain = false, isPractice = false }) {
const send = isAgain || isPractice ? () => {} : (name, fields) => track(name, { lock: id, ...fields });
return {
acted(was, now) {
if (was.step === 'plan') send('plan_pick', { right: now.cards[now.picked].isGood });
if (now.look.help > was.look.help) send('help_step', { count: now.look.help });
if (now.step === 'missed') send('test_miss', missOf(now));
},
judged(work, { failure }) {
const { tries, rung } = work.look;
send('breach_attempt', { result: failure ? RESULTS[failure.letter] : 'pass', attempt_no: tries, rung });
if (work.step === 'missed') send('test_miss', missOf(work));
if (isPractice && !failure) track('practice_done', { lock: id });
},
left(step) {
if (!['solved', 'missed'].includes(step)) send('lock_leave', { step });
},
};
}
},
'src/lock/screen/words.js': ($out, $need, $part, $here) => {
Object.assign($out, { sayingOf, testRules, lessonRows, breachWords, helpWords, failureRows, buildWords });
const { GATE } = $need('src/core/gate.js');
const { RUNG } = $need('src/core/skill.js');
const ENDS = { W: 'FAILS', T: 'NEVER ENDS', R: 'STOPS WITH AN ERROR' };
const isFull = ({ lines }) => lines.every(({ kind }) => kind !== 'empty');
function order({ rung, test }) {
if (test?.spares) return `TAP THE NEXT LINE. ${test.spares} ARE TRAPS.`;
return rung === RUNG.oneLine ? 'TAP THE LINE THAT FITS' : 'TAP THE NEXT LINE. ONE PER BLOCK.';
}
const isFailed = ({ failure }) => Boolean(failure) && !failure.isOld;
const HELPED = { placed: 'HELP PLACED A LINE', struck: 'HELP CROSSED OUT A WRONG LINE' };
function failureTitle({ letter, isLargest, passed, of }, size) {
if (letter === 'S') return 'PYTHON CANNOT READ THIS PROGRAM';
if (isLargest) return letter === 'T' ? `TOO SLOW FOR ${size.toUpperCase()}` : 'THE LARGEST TEST FAILS';
return `TEST ${passed + 1} OF ${of} ${ENDS[letter]}`;
}
function buildSaying(view) {
const { task, build } = view;
if (build.helped) return { text: HELPED[build.helped] };
if (isFailed(build)) return { text: failureTitle(build.failure, task.size), mood: 'bad' };
return { text: isFull(build) ? WORDS.ready : order(view) };
}
const missWords = ({ isEcho, test: { miss } }) => {
if (miss === 'code') return 'NO RUN IS LEFT. THE TEST IS OVER.';
return `THAT ${isEcho ? 'PATTERN' : 'PLAN'} FAILS. THE TEST IS OVER.`;
};
const solvedWords = ({ isEcho, test }) => {
if (!isEcho) return 'THE LOCK IS OPEN';
return test ? 'THE LAST LOCK IS OPEN' : 'ECHO SOLVED';
};
const SAYINGS = {
plan: ({ isEcho }) => ({ text: isEcho ? 'WHICH PATTERN?' : 'TAP THE PLAN THAT IS RIGHT AND FAST' }),
missed: (view) => ({ text: missWords(view), mood: 'bad' }),
why: ({ isEcho, isPickRight }) => (
isPickRight ? { text: 'THAT PATTERN WORKS TOO', mood: 'good' } : { text: isEcho ? 'THAT PATTERN FAILS' : 'THAT PLAN FAILS', mood: 'bad' }
),
build: buildSaying,
judging: () => ({ text: 'THE TESTS RUN' }),
solved: (view) => ({ text: solvedWords(view), mood: 'good' }),
};
const WORDS = {
ready: 'READY. RUN THE TESTS.',
noAnswer: { text: 'THE TESTS DID NOT ANSWER. TRY AGAIN.', mood: 'bad' },
order: 'Each line was right, but their order was not.',
next(view) {
if (view.build.can.breach) return WORDS.ready;
return isFull(view.build) ? 'TAP A LINE TO CHANGE IT' : order(view);
},
};
function sayingOf(view, { isPractice = false } = {}) {
return isPractice && view.step === 'solved' ? { text: 'PRACTICE DONE', mood: 'good' } : SAYINGS[view.step](view);
}
function testRules({ spares }) {
const rules = `The first pick counts. No HELP. ${GATE.breaches} runs of the tests.`;
return ['SKILL TEST', spares ? `${rules} ${spares} blocks are traps: they fit nowhere.` : rules];
}
const PRACTICE_RULES = ['PRACTICE', 'Another problem of this pattern. No HELP, but RUN TESTS as often as you like.'];
const LESSON_MARKS = { line: 'THIS LINE FAILS', early: 'THIS LINE STANDS TOO EARLY', unread: 'PYTHON CANNOT READ THIS LINE HERE' };
function lessonRows({ input, before, yours, right, end, wanted }) {
const rows = [
['input', input], ['before', before], ['your line', yours], ['right line', right],
['expected', wanted], ['with it', yours !== end && end],
];
return rows.filter(([, text]) => text);
}
const AFTER_MISS = 'First a short practice of the same pattern, then a new test with another problem.';
function breachWords(test) {
return test ? { note: `${test.left} LEFT`, name: `RUN TESTS, ${test.left} left` } : {};
}
const BLOCK_NAMES = { free: '', used: ', in the program', locked: ', placed by HELP' };
const blockName = ({ state }, place) => `Block ${place}${BLOCK_NAMES[state]}`;
function helpWords(price) {
if (price === 0) return {};
const stars = price === 1 ? '1 star' : `${price} stars`;
return { note: `-${stars.toUpperCase()}`, name: `HELP, costs ${stars}` };
}
const isKeyReady = ({ build }) => Boolean(build) && isFull(build) && !isFailed(build);
const RULES = {
below: 'A line with : needs a deeper line below it.',
above: 'A deeper line needs a line with : above it.',
if: 'This line needs its if above it.',
level: 'This line needs a line of the same depth above it.',
};
function failureRows({ build: { failure }, task }) {
const { isOld, row, rule, input, right, yours } = failure;
const rows = [
['last try', isOld && failureTitle(failure, task.size)],
['line', row], ['rule', RULES[rule]], ['input', input], ['expected', right], ['your code', yours],
];
return rows.filter(([, text]) => text);
}
function buildWords({ isPickRight, cards }) {
return isPickRight ? `BUILD WITH ${cards.find(({ mark }) => mark === 'built').text}` : 'BUILD THE RIGHT ONE';
}
Object.assign($out, { WORDS, PRACTICE_RULES, LESSON_MARKS, AFTER_MISS, blockName, isKeyReady, RULES });
},
'src/lock/screen/widths.js': ($out, $need, $part, $here) => {
Object.assign($out, { widthsOf, plateWidth });
const SPACES = 4;
const PHONE_STEP = 2;
const FEWEST = 24;
function rowsOf(depth, text) {
return text.split('\n').map((row) => {
const letters = row.trimStart().length;
return { steps: depth + (row.length - letters) / SPACES, letters };
});
}
const longest = (rows, step) => Math.max(...rows.map(({ steps, letters }) => steps * step + letters));
function widthsOf({ slots, params, spares = [] }, lines) {
const own = slots.flatMap(([depth, right, ...alikes]) => [right, ...alikes.map(([text]) => text)].flatMap((text) => rowsOf(depth, text)));
const extra = spares.flatMap(([index, text]) => rowsOf(slots[index][0], text));
const standing = lines.flatMap(({ depth, text }) => rowsOf(depth, text ?? ''));
const rows = [...rowsOf(0, `def solve(${params.join(', ')}):`), ...own, ...extra, ...standing];
return { '--phone': Math.max(FEWEST, longest(rows, PHONE_STEP)), '--desk': Math.max(FEWEST, longest(rows, SPACES)) };
}
function plateWidth({ slots, spares = [] }) {
const texts = [...slots.flatMap(([, right, ...alikes]) => [right, ...alikes.map(([text]) => text)]), ...spares.map(([, text]) => text)];
return Math.max(...texts.flatMap((text) => text.split('\n')).map((row) => row.length));
}
},
'src/lock/screen/tray.js': ($out, $need, $part, $here) => {
Object.assign($out, { buildRows, paintTray });
const { blockName, failureRows, WORDS } = $need('src/lock/screen/words.js');
const { make, makeButton, mark } = $need('src/lock/screen/dom.js');
const { buildChoice, buildStack, placesOf } = $need('src/lock/screen/stacks.js');
const lettersOf = (plates) => Math.max(...plates.flatMap(({ text }) => text.split('\n')).map((row) => row.length));
function buildPlate(doc, { id, text, isStruck, isPlaced, why }, isLocked) {
const children = [make(doc, 'span', { text })];
if (why) children.push(make(doc, 'span', { className: 'lock-why', text: why }));
const plate = makeButton(doc, id, { className: 'lock-plate', attrs: { 'aria-pressed': String(isPlaced) }, children });
plate.dataset.code = id;
mark(plate, 'data-struck', isStruck);
plate.disabled = isStruck || isLocked;
return plate;
}
const buildPlates = (doc, { state, plates }) => plates.map((plate) => buildPlate(doc, plate, state === 'locked'));
function buildBlock(doc, block, { name, children }) {
const { id, state, plates } = block;
const attrs = { role: 'group', 'aria-label': name, 'data-block': id, 'data-state': state };
const node = make(doc, 'div', { className: 'lock-block', attrs, children });
node.style.setProperty('--letters', lettersOf(plates));
mark(node, 'data-single', plates.length === 1);
return node;
}
function buildRows(doc, rows) {
const cells = rows.flatMap(([name, text]) => [make(doc, 'dt', { text: name }), make(doc, 'dd', { text })]);
return make(doc, 'dl', { className: 'lock-detail', children: cells });
}
const buildReport = (doc, view) => buildRows(doc, failureRows(view));
function buildFailure({ doc, fit }, view) {
const { build } = view;
if (!build.failure) return [];
const report = buildReport(doc, view);
return build.failure.isOld ? [report] : [report, make(doc, 'p', { className: 'lock-say', text: fit(WORDS.next(view)) })];
}
const nameOf = (block, index, { length }) => blockName(block, `${index + 1} of ${length}`);
const buildBlocks = (doc, blocks) => blocks.map((block, index) => buildBlock(doc, block, { name: nameOf(block, index, blocks), children: buildPlates(doc, block) }));
function buildTestBlocks({ doc, body }, blocks, openStack) {
const places = placesOf(blocks, body.clientWidth);
return blocks.map((block, index) => {
const isOpen = block.id === openStack;
const plates = isOpen ? [] : buildPlates(doc, block);
const children = block.plates.length > 1 ? [buildStack(doc, block, isOpen), ...plates] : plates;
const node = buildBlock(doc, block, { name: nameOf(block, index, blocks), children });
node.style.setProperty('--place', places[index]);
mark(node, 'data-open', isOpen);
return node;
});
}
function buildTestTray(parts, blocks, openStack) {
const open = blocks.find(({ id }) => id === openStack);
const choice = open ? [buildChoice(parts.doc, buildPlates(parts.doc, open))] : [];
return [make(parts.doc, 'div', { className: 'lock-blocks', children: buildTestBlocks(parts, blocks, openStack) }), ...choice];
}
function paintTray(parts, view, { openStack = null } = {}) {
const { doc, body } = parts;
const { blocks } = view.build;
const tray = view.test ? buildTestTray(parts, blocks, openStack) : [make(doc, 'div', { className: 'lock-blocks', children: buildBlocks(doc, blocks) })];
body.replaceChildren(...buildFailure(parts, view), ...tray);
}
Object.assign($out, { buildReport });
},
'src/lock/screen/stacks.js': ($out, $need, $part, $here) => {
Object.assign($out, { buildStack, buildChoice, placesOf });
const { make, makeButton, mark } = $need('src/lock/screen/dom.js');
const FRAME = 3;
const COUNT = 3;
const GAP = 1;
const LEAST_ROOM = 40;
const LETTER_PX = 8.4;
const rowsOf = (text) => text.split('\n').map((row) => row.length);
const lettersOf = ({ plates }) => Math.max(...rowsOf(plates[0].text)) + FRAME + (plates.length > 1 ? COUNT : 0);
function buildStack(doc, { id, plates }, isOpen) {
const [{ text }, ...more] = plates;
const children = [make(doc, 'span', { text }), make(doc, 'b', { className: 'lock-more', text: `+${more.length}` })];
const attrs = { 'aria-expanded': String(isOpen), 'aria-label': `${text.replace(/\s+/g, ' ')}, ${plates.length} lines` };
return makeButton(doc, `stack-${id}`, { className: 'lock-stack', attrs, children });
}
function buildChoice(doc, plates) {
const node = make(doc, 'div', { className: 'lock-choice', attrs: { role: 'group', 'aria-label': 'Lines of this block' }, children: plates });
mark(node, 'data-single', plates.length === 1);
return node;
}
function placesOf(blocks, width) {
const room = (width || LEAST_ROOM * LETTER_PX) / LETTER_PX;
const rows = [];
const sized = blocks.map((block, index) => ({ index, letters: lettersOf(block) })).sort((one, two) => two.letters - one.letters);
for (const { index, letters } of sized) {
const row = rows.find(({ used }) => used + GAP + letters <= room);
if (row) Object.assign(row, { used: row.used + GAP + letters, items: [...row.items, index] });
else rows.push({ used: letters, items: [index] });
}
const order = rows.flatMap(({ items }) => items);
return blocks.map((block, index) => order.indexOf(index));
}
},
'src/lock/screen/dom.js': ($out, $need, $part, $here) => {
Object.assign($out, { make, makeButton, mark });
function make(doc, tag, look = {}) {
const { className, text, attrs = {}, children = [] } = look;
const node = doc.createElement(tag);
if (className) node.className = className;
if (text !== undefined) node.textContent = text;
for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
node.append(...children);
return node;
}
function makeButton(doc, act, look = {}) {
return make(doc, 'button', { ...look, attrs: { type: 'button', 'data-act': act, ...look.attrs } });
}
function mark(node, name, isOn) {
if (isOn) node.setAttribute(name, '');
else node.removeAttribute(name);
}
},
'src/lock/screen/task.js': ($out, $need, $part, $here) => {
Object.assign($out, { createTask });
const { make, makeButton, mark } = $need('src/lock/screen/dom.js');
function nameOf({ isEcho }, isTest) {
if (!isEcho) return null;
return isTest ? 'LAST LOCK' : 'ECHO';
}
function buildFold(doc, { statement, name }) {
const line = make(doc, 'span', { children: [make(doc, 'b', { text: name ?? 'TASK' }), ` ${statement}`] });
return makeButton(doc, 'task', { className: 'lock-fold', children: [line, make(doc, 'i')] });
}
function buildExample(doc, { args, result }) {
const pieces = args.map((text, index) => make(doc, 'span', { text: index < args.length - 1 ? `${text},` : text }));
const answer = make(doc, 'span', { children: [make(doc, 'b', { text: '→ ' }), result] });
return make(doc, 'p', { className: 'lock-example', children: [...pieces, answer] });
}
function buildStatement(doc, { statement, name }) {
const front = name ? [make(doc, 'b', { text: name }), ' '] : [];
return make(doc, 'p', { className: 'lock-statement', children: [...front, statement] });
}
function createTask(doc, task, { isTest = false } = {}) {
const name = nameOf(task, isTest);
const fold = buildFold(doc, { ...task, name });
const planLine = make(doc, 'p', { className: 'lock-size' });
const statement = buildStatement(doc, { ...task, name });
const size = make(doc, 'p', { className: 'lock-size', text: `Up to ${task.size}` });
const node = make(doc, 'div', { className: 'lock-task', children: [fold, statement, buildExample(doc, task), size, planLine] });
function show({ plan, isOpen = false }) {
planLine.textContent = plan ? `Plan: ${plan}` : '';
planLine.hidden = !plan;
fold.setAttribute('aria-expanded', String(isOpen));
mark(node, 'data-open', isOpen);
}
return { node, show };
}
},
'src/lock/screen/scene.js': ($out, $need, $part, $here) => {
Object.assign($out, { createScene });
const { createDuel } = $need('src/lock/duel.js');
const { make } = $need('src/lock/screen/dom.js');
const MAX_RATIO = 2;
const LEAST = 64;
const MS = 1000;
function fit(canvas, node, win) {
const { width, height } = node.getBoundingClientRect();
const ratio = Math.min(MAX_RATIO, win.devicePixelRatio || 1);
const [across, down] = [Math.round(width * ratio), Math.round(height * ratio)];
if (canvas.width !== across || canvas.height !== down) Object.assign(canvas, { width: across, height: down });
return { width, height, ratio };
}
function paint({ win, node, canvas, ctx, duel }) {
const { width, height, ratio } = fit(canvas, node, win);
ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
ctx.clearRect(0, 0, width, height);
if (height >= LEAST) duel.draw(ctx, { width, height });
}
function run(scene) {
const { win, duel } = scene;
let last = null;
const frame = (now) => {
duel.step(last === null ? 0 : (now - last) / MS);
last = now;
paint(scene);
scene.next = win.requestAnimationFrame(frame);
};
scene.next = win.requestAnimationFrame(frame);
}
function show(scene) {
scene.duel.settle();
paint(scene);
}
function hear(scene, name) {
scene.node.dataset.scene = name;
scene.duel.hear(name);
if (scene.calm) show(scene);
}
function createScene({ win, calm }, look) {
const canvas = make(win.document, 'canvas', { className: 'lock-figures' });
const node = make(win.document, 'div', { className: 'lock-scene', attrs: { 'aria-hidden': 'true', 'data-scene': 'rest' }, children: [canvas] });
const scene = { win, calm, node, canvas, ctx: canvas.getContext('2d'), duel: createDuel({ ...look, calm }), next: 0 };
const sizes = new win.ResizeObserver(() => paint(scene));
return {
node,
start() {
sizes.observe(node);
if (calm) show(scene);
else run(scene);
},
hear: (name) => hear(scene, name),
stop() {
sizes.disconnect();
win.cancelAnimationFrame(scene.next);
},
};
}
},
'src/lock/duel.js': ($out, $need, $part, $here) => {
Object.assign($out, { createDuel });
const { box } = $need('src/core/geometry.js');
const { KERNEL, layerSpec, roomById } = $need('src/core/levels.js');
const { growthOf } = $need('src/core/growth.js');
const { createRoom } = $need('src/core/room.js');
const { createFoe } = $need('src/view/cast/foe/index.js');
const { createHero } = $need('src/view/cast/hero/index.js');
const { mix, smooth } = $need('src/view/cast/springs.js');
const { COLOURS, sectorColour } = $need('src/view/palette.js');
const HALL = { wide: 16, high: 12 };
const FLOOR = HALL.high / 2;
const HERO_AT = -1.7;
const LANDS_AT = 1.9;
const GHOST = { at: 1.7, high: 1.3, tall: 2.6, wide: 5.6, radius: 0.85 };
const BOSS = { at: 1.9, high: 1.75, tall: 3.9, wide: 7.2 };
const LARGEST = 104;
const FOOT = { most: 12, share: 0.09 };
const LINE = { width: 3, dim: 0.45 };
const CUT = { seconds: 0.2, half: 0.95, width: 0.09, turn: 2.4, far: 0.14, back: 9 };
const BLOW = { seconds: 0.7, hits: 0.16, stops: 1 };
const DASH = { seconds: 0.22, burst: 0.5 };
const CHEERS = 1.6;
const FRAMES = 60;
const STEP = 1 / FRAMES;
const CALM = { settle: 2 };
const LONGEST = 0.1;
const NO_AIM = { preview: null, cancel: false };
const LIFT = 0.35;
const AT_GHOST = { preview: { paths: [{ who: 'hero', dir: [Math.cos(LIFT), -Math.sin(LIFT)] }] }, cancel: false };
const sectorOf = (id) => roomById(id).sector;
function hallOf(id, isBoss) {
const place = isBoss ? BOSS : GHOST;
const spec = layerSpec(id, roomById(id).depth - 1);
const marks = isBoss ? spec.foes.find(({ boss }) => boss) : { radius: place.radius };
const foe = { ...marks, x: place.at, y: FLOOR - place.high, vx: -1, vy: 0 };
const plain = { twin: null, dark: false, band: null, spiders: [], power: null };
const twist = isBoss ? spec.twist : null;
return { place, spec: { ...spec, ...plain, twist, shape: box(HALL.wide, HALL.high), start: [HERO_AT, FLOOR], foes: [foe] } };
}
const HEARD = {
rest: (duel) => { duel.aim = NO_AIM; },
ready: (duel) => { duel.aim = AT_GHOST; },
cut(duel) {
if (!duel.foe) return;
duel.count += 1;
duel.push = CUT.far;
duel.cuts.push({ age: 0, turn: duel.count * CUT.turn });
},
blow(duel) {
duel.aim = NO_AIM;
if (duel.foe) duel.blow = { age: 0, hasHit: false };
},
end(duel) {
duel.aim = NO_AIM;
if (!duel.foe) return;
const [from, to] = [[HERO_AT, FLOOR], [LANDS_AT, FLOOR]];
duel.dash = { age: 0, path: { who: 'hero', from, to, head: from, dir: [1, 0], length: LANDS_AT - HERO_AT, done: 0 } };
duel.body.hear({ type: 'dash', paths: [duel.dash.path] });
},
};
function burst(duel) {
const { foe, room } = duel;
room.foes = [];
duel.foe = null;
duel.ghost.hear({ type: 'burst', x: foe.x, y: foe.y, boss: foe.boss });
}
function stepDash(duel, seconds) {
const { dash, foe, body } = duel;
if (!dash) return;
dash.age += seconds;
const share = Math.min(1, dash.age / DASH.seconds);
dash.path.done = share * dash.path.length;
dash.path.head = [HERO_AT + dash.path.done, FLOOR];
if (foe && share >= DASH.burst) burst(duel);
if (share < 1) return;
duel.dash = null;
[duel.room.hero.x] = dash.path.to;
body.hear({ type: 'cut', paths: [dash.path] });
duel.cheer = CHEERS;
}
function reachOf({ age }) {
if (age < BLOW.hits) return smooth(age / BLOW.hits);
return 1 - smooth((age - BLOW.hits) / (BLOW.seconds - BLOW.hits));
}
function stepBlow(duel, seconds) {
const { blow, body, ghost, foe } = duel;
if (!blow) return;
blow.age += seconds;
if (blow.age >= BLOW.hits && !blow.hasHit) {
blow.hasHit = true;
const event = { type: 'hit', by: foe.boss ? 'boss' : 'foe', x: HERO_AT + BLOW.stops, y: FLOOR - BLOW.stops };
ghost.hear(event);
body.hear(event);
}
if (blow.age >= BLOW.seconds) duel.blow = null;
}
function placeGhost(duel, seconds) {
const { foe, place, blow } = duel;
duel.push = mix(duel.push, 0, Math.min(1, seconds * CUT.back));
if (!foe) return;
const near = HERO_AT + BLOW.stops + foe.radius;
foe.x = mix(place.at + duel.push, near, blow ? reachOf(blow) : 0);
}
function stepOnce(duel, seconds) {
stepDash(duel, seconds);
stepBlow(duel, seconds);
placeGhost(duel, seconds);
duel.cheer = Math.max(0, duel.cheer - seconds);
for (const cut of duel.cuts) cut.age += seconds;
duel.cuts = duel.cuts.filter(({ age }) => age < CUT.seconds);
const { calm } = duel;
duel.body.step(seconds, { calm, waits: false, aim: duel.aim, hole: null, scarf: duel.scarf, cheers: duel.cheer > 0 });
duel.ghost.step(seconds, { calm, waits: false });
}
function step(duel, seconds) {
let left = Math.min(LONGEST, seconds);
while (left > 0) {
stepOnce(duel, Math.min(STEP, left));
left -= STEP;
}
}
function drawCuts(ctx, { cuts, foe, place }) {
if (!foe) return;
ctx.lineCap = 'round';
ctx.strokeStyle = COLOURS.ink;
for (const { age, turn } of cuts) {
const left = 1 - age / CUT.seconds;
const [across, down] = [Math.cos(turn) * CUT.half * place.high, Math.sin(turn) * CUT.half * place.high];
ctx.lineWidth = CUT.width * place.high * left;
ctx.beginPath();
ctx.moveTo(foe.x - across, foe.y - down);
ctx.lineTo(foe.x + across, foe.y + down);
ctx.stroke();
}
}
function drawFloor(ctx, { width, floor }, { colour, foe }) {
ctx.save();
ctx.globalAlpha = foe ? LINE.dim : 1;
ctx.fillStyle = colour;
ctx.fillRect(0, floor, width, LINE.width);
ctx.restore();
}
function draw(duel, ctx, { width, height }) {
const { place } = duel;
const floor = height - Math.min(FOOT.most, height * FOOT.share);
const unit = Math.min(LARGEST, width / place.wide, floor / place.tall);
drawFloor(ctx, { width, floor }, duel);
ctx.save();
ctx.translate(width / 2, floor);
ctx.scale(unit, unit);
ctx.translate(-(HERO_AT + place.at) / 2, -FLOOR);
duel.ghost.draw({ ctx });
drawCuts(ctx, duel);
if (!duel.isHaunted) duel.body.draw({ ctx });
ctx.restore();
}
function empty(duel) {
duel.room.foes = [];
duel.foe = null;
duel.ghost = { hear() {}, step() {}, draw() {}, pose: () => null };
}
function startDuel({ id, isBoss, calm, record }) {
const { place, spec } = hallOf(id, isBoss);
const room = createRoom(spec);
const [foe] = room.foes;
return {
room, foe, place, calm, colour: sectorColour(sectorOf(id)),
scarf: { ...growthOf(record), ready: true }, body: createHero(room, 'hero'), ghost: createFoe(room, foe),
aim: NO_AIM, cuts: [], count: 0, push: 0, blow: null, dash: null, cheer: 0,
};
}
function hear(duel, name) {
HEARD[name](duel);
if (duel.calm) step(duel, LONGEST);
}
function settle(duel) {
for (let time = 0; time < CALM.settle; time += LONGEST) step(duel, LONGEST);
}
function createDuel({ id, isTest = false, isSolved = false, isHaunted = false, calm = false, record }) {
const isBoss = isTest && (id === KERNEL.id || roomById(id).boss);
const duel = { ...startDuel({ id, isBoss, calm, record }), isHaunted };
if (isSolved) empty(duel);
return {
hear: (name) => hear(duel, name),
step: (seconds) => step(duel, seconds),
settle: () => settle(duel),
draw: (ctx, size) => draw(duel, ctx, size),
shows: () => ({ hero: duel.body.pose(), ghost: duel.ghost.pose(), isBoss, holds: duel.foe !== null }),
};
}
},
'src/lock/screen/result.js': ($out, $need, $part, $here) => {
Object.assign($out, { buildStars, buildFacts, buildTitle, paintResult });
const { FAMILIES } = $need('src/core/families.js');
const { sectorColour } = $need('src/view/palette.js');
const { make, mark } = $need('src/lock/screen/dom.js');
const { WORDS } = $need('src/lock/screen/words.js');
const familyColour = (familyId) => sectorColour(FAMILIES.findIndex(({ id }) => id === familyId));
const SAID = { won: 'won', missed: 'missed', later: 'open' };
function buildStar({ doc, fit }, { name, state, words }, order) {
const said = make(doc, 'i', { className: 'lock-star-state', text: `, ${SAID[state]}` });
const children = [make(doc, 'b', { children: [name, said] })];
if (words) children.push(make(doc, 'span', { text: fit(words) }));
const row = make(doc, 'li', { className: 'lock-star', children });
mark(row, 'data-on', state === 'won');
mark(row, 'data-later', state === 'later');
row.style.setProperty('--order', order);
return row;
}
function buildStars(parts, rows) {
return make(parts.doc, 'ul', { className: 'lock-stars', children: rows.map((row, order) => buildStar(parts, row, order)) });
}
function buildFacts(doc, facts) {
const lines = facts.map(([name, text]) => make(doc, 'p', { children: [make(doc, 'strong', { text: `${name}: ` }), text] }));
return make(doc, 'div', { className: 'lock-facts', children: lines });
}
function buildTitle(doc, { number, name }) {
return make(doc, 'h2', { className: 'lock-title', text: `${number}. ${name}` });
}
function buildFamily(doc, { familyId, family }) {
const node = make(doc, 'p', { className: 'lock-family', text: family });
node.style.setProperty('--tint', familyColour(familyId));
return node;
}
function buildSlip(doc, { text, why }) {
const line = text ? [make(doc, 'code', { text })] : [];
return make(doc, 'div', { className: 'lock-tried', children: [...line, make(doc, 'span', { text: why })] });
}
const slipsOf = ({ slips, wasOrderWrong }) => (wasOrderWrong ? [...slips, { why: WORDS.order }] : slips);
function paintResult(parts, { result }, { isPractice }) {
const { doc, body } = parts;
const { stars, time, space, invariant } = result;
const won = isPractice ? [] : [buildStars(parts, stars)];
body.replaceChildren(
buildTitle(doc, result), buildFamily(doc, result), ...won, ...slipsOf(result).map((slip) => buildSlip(doc, slip)),
buildFacts(doc, [['Time', time], ['Space', space], ['Why it works', invariant]]));
}
Object.assign($out, { familyColour });
},
'src/lock/screen/program.js': ($out, $need, $part, $here) => {
Object.assign($out, { createProgram });
const { make, makeButton, mark } = $need('src/lock/screen/dom.js');
const { widthsOf } = $need('src/lock/screen/widths.js');
const SPACES = 4;
const BEAT_MS = 25;
const GROW_MS = 310;
const TAPPED = new Set(['yours', 'empty']);
function labelOf({ kind, number, text }) {
return kind === 'empty' ? `Line ${number}, empty` : `Line ${number}, ${text.replace(/\s+/g, ' ')}, take it out`;
}
function buildRow(doc, line, { text, isFirst }) {
const children = [make(doc, 'span', { text: text.trimStart() })];
if (line.kind === 'help' && isFirst) children.push(make(doc, 'b', { className: 'lock-tag', text: 'HELP' }));
const look = { className: 'lock-line', children };
if (!TAPPED.has(line.kind)) return make(doc, 'div', look);
const attrs = isFirst ? { 'aria-label': labelOf(line) } : { tabindex: '-1', 'aria-hidden': 'true' };
return makeButton(doc, line.id, { ...look, attrs });
}
function buildLine(doc, line, isFresh) {
return (line.text ?? '').split('\n').map((text, row) => {
const node = buildRow(doc, line, { text, isFirst: row === 0 });
const lead = text.length - text.trimStart().length;
Object.assign(node.dataset, { kind: line.kind, code: line.id });
node.style.setProperty('--depth', line.depth + lead / SPACES);
mark(node, 'data-glows', line.glows);
mark(node, 'data-fresh', isFresh);
return node;
});
}
const isRest = ({ kind, glows }) => kind === 'empty' && !glows;
function restAt(lines, index) {
if (!isRest(lines[index]) || (index > 0 && isRest(lines[index - 1]))) return 0;
const end = lines.findIndex((line, at) => at > index && !isRest(line));
const count = (end < 0 ? lines.length : end) - index;
return count > 1 ? count : 0;
}
const isAlone = (lines, index) => ![index - 1, index + 1].some((at) => lines[at] && isRest(lines[at]));
function foldRest(doc, lines, rowsOf) {
return lines.flatMap((line, index) => {
const rows = rowsOf(line);
if (isRest(line) && !isAlone(lines, index)) rows.forEach((row) => mark(row, 'data-folds', true));
const count = restAt(lines, index);
return count > 0 ? [makeButton(doc, 'lines', { className: 'lock-rest', text: `${count} EMPTY LINES`, attrs: { 'aria-expanded': 'false' } }), ...rows] : rows;
});
}
function buildHead(doc, text) {
const node = make(doc, 'div', { className: 'lock-line', attrs: { 'data-kind': 'head' }, children: [make(doc, 'span', { text })] });
node.style.setProperty('--depth', 0);
return node;
}
function createProgram(doc, problem, { isTest = false } = {}) {
const node = make(doc, 'div', { className: 'lock-program', attrs: { role: 'group', 'aria-label': 'Program' } });
let known = null;
function show(build, { isOpen = false } = {}) {
node.hidden = !build;
mark(node, 'data-open', isOpen);
if (!build) return;
const { head, lines } = build;
const isFresh = ({ id, text }) => Boolean(known && text && known.get(id) !== text);
for (const [name, value] of Object.entries(widthsOf(problem, lines))) node.style.setProperty(name, value);
const rowsOf = (line) => buildLine(doc, line, isFresh(line));
const rows = isTest ? foldRest(doc, lines, rowsOf) : lines.flatMap(rowsOf);
rows.forEach((row, order) => row.style.setProperty('--order', order));
node.style.setProperty('--beat', `${Math.min(BEAT_MS, Math.floor(GROW_MS / rows.length))}ms`);
node.replaceChildren(buildHead(doc, head), ...rows);
node.querySelector('[data-glows]')?.scrollIntoView({ block: 'nearest' });
known = new Map(lines.map(({ id, text }) => [id, text]));
}
return { node, show };
}
},
'src/lock/screen/plan.js': ($out, $need, $part, $here) => {
Object.assign($out, { buildKeys, paintPlan });
const { make, makeButton } = $need('src/lock/screen/dom.js');
const { LESSON_MARKS, PRACTICE_RULES, testRules } = $need('src/lock/screen/words.js');
const MARKS = {
right: ['RIGHT', 'right'], wrong: ['YOUR PICK', 'wrong'], built: ['THIS PROGRAM', 'right'], works: ['YOUR PICK', 'right'],
line: [LESSON_MARKS.line, 'wrong'], early: [LESSON_MARKS.early, 'wrong'], unread: [LESSON_MARKS.unread, 'wrong'],
};
function buildKey(doc, { id, text, meaning, mark, why }) {
const words = mark ? why : meaning;
const children = [make(doc, 'span', { text })];
const [said, state] = MARKS[mark] ?? [];
if (mark) children.unshift(make(doc, 'b', { className: 'lock-mark', text: said }));
if (words) children.push(make(doc, 'span', { className: 'lock-why', text: words }));
const key = makeButton(doc, id, { className: 'lock-key', children });
if (mark) {
key.disabled = true;
key.dataset.state = state;
}
return key;
}
function buildKeys(doc, cards) {
return make(doc, 'div', { className: 'lock-keys', children: cards.map((card) => buildKey(doc, card)) });
}
function buildRules(doc, [name, rules]) {
return make(doc, 'p', { className: 'lock-test', children: [make(doc, 'b', { text: name }), ' ', rules] });
}
function rulesOf(test, isPractice) {
if (isPractice) return PRACTICE_RULES;
return test ? testRules(test) : null;
}
function paintPlan({ doc, body }, { step, cards, test }, { isPractice }) {
const shown = step === 'why' ? cards.filter(({ mark }) => mark) : cards;
const rules = step === 'plan' && rulesOf(test, isPractice);
body.replaceChildren(...(rules ? [buildRules(doc, rules)] : []), buildKeys(doc, shown));
}
},
'src/lock/screen/padlock.js': ($out, $need, $part, $here) => {
Object.assign($out, { createPadlock });
const { make, mark } = $need('src/lock/screen/dom.js');
const BIGGEST = 2.2;
const MARGIN = 14;
const HEIGHT_SHARE = 0.42;
function pinState(index, { state, passed }) {
if (index < passed) return 'passed';
return state === 'jammed' && index === passed ? 'jammed' : 'idle';
}
function wayToMiddle(page, box) {
return {
'--across': `${page.left + page.width / 2 - box.left - box.width / 2}px`,
'--down': `${page.top + page.height * HEIGHT_SHARE - box.top - box.height / 2}px`,
'--big': Math.min(BIGGEST, (page.width - 2 * MARGIN) / box.width),
};
}
function createPadlock(doc, count) {
const pins = [...Array(count).keys()].map(() => make(doc, 'span', { className: 'lock-pin' }));
const shackle = make(doc, 'span', { className: 'lock-shackle' });
const label = make(doc, 'span', { className: 'lock-count', text: 'TESTS' });
const plate = make(doc, 'div', { className: 'lock-pins', children: [label, ...pins] });
const word = make(doc, 'b', { className: 'lock-word', attrs: { 'aria-hidden': 'true' } });
const node = make(doc, 'div', { className: 'lock-padlock', attrs: { role: 'img' }, children: [shackle, plate, word] });
function show(look) {
node.dataset.state = look.state;
node.setAttribute('aria-label', `${look.passed} of ${count} tests passed`);
pins.forEach((pin, index) => { pin.dataset.state = pinState(index, look); });
}
function swell(root, { text, holdMs }) {
const look = { ...wayToMiddle(root.getBoundingClientRect(), node.getBoundingClientRect()), '--hold': `${holdMs}ms` };
for (const [name, value] of Object.entries(look)) node.style.setProperty(name, value);
word.textContent = text;
mark(root, 'data-opens', true);
}
return { node, show, swell };
}
},
'src/lock/screen/miss.js': ($out, $need, $part, $here) => {
Object.assign($out, { paintMiss });
const { make } = $need('src/lock/screen/dom.js');
const { buildKeys } = $need('src/lock/screen/plan.js');
const { buildReport, buildRows } = $need('src/lock/screen/tray.js');
const { AFTER_MISS, lessonRows, RULES } = $need('src/lock/screen/words.js');
const buildLine = (doc, card) => buildKeys(doc, [{ id: 'lesson', ...card }]);
function buildLesson(doc, { line, why, isEarly, ...example }) {
return [buildLine(doc, { mark: isEarly ? 'early' : 'line', text: line, why }), buildRows(doc, lessonRows(example))];
}
const buildBroken = (doc, { row, rule }) => [buildLine(doc, { mark: 'unread', text: row, why: RULES[rule] })];
function buildEnd(doc, view, lesson) {
if (view.test.miss === 'plan') return [buildKeys(doc, view.cards.filter(({ mark }) => mark))];
const { failure } = view.build;
if (lesson) return buildLesson(doc, lesson);
if (failure?.row) return buildBroken(doc, failure);
return failure ? [buildReport(doc, view)] : [];
}
function paintMiss({ doc, body }, view, { lesson }) {
body.replaceChildren(...buildEnd(doc, view, lesson), make(doc, 'p', { className: 'lock-test', text: AFTER_MISS }));
}
},
'src/lock/screen/motion.js': ($out, $need, $part, $here) => {
Object.assign($out, { enterScreen, leaveScreen, createTimers });
const EXIT_MS = 160;
function enterScreen(root, { calm }) {
if (!calm) root.classList.add('lock-enter');
}
function leaveScreen(root, { calm, win }) {
if (calm || !root.getAnimations) {
root.remove();
return () => {};
}
root.classList.remove('lock-enter');
root.classList.add('lock-leaving');
root.setAttribute('inert', '');
const timer = win.setTimeout(() => root.remove(), EXIT_MS);
return () => {
win.clearTimeout(timer);
root.remove();
};
}
function createTimers(win) {
const waiting = new Set();
function later(delay, run) {
if (delay <= 0) {
run();
return;
}
const timer = win.setTimeout(() => {
waiting.delete(timer);
run();
}, delay);
waiting.add(timer);
}
function stop() {
for (const timer of waiting) win.clearTimeout(timer);
waiting.clear();
}
return { later, stop };
}
},
'src/lock/screen/flyers.js': ($out, $need, $part, $here) => {
Object.assign($out, { createFlyers });
const { make, mark } = $need('src/lock/screen/dom.js');
const FLIGHT_MS = 140;
const codeOf = (root, id) => [...root.querySelectorAll(`[data-code="${id}"]`)].map((node) => node.querySelector('span'));
const seenOf = (node) => (node.getBoundingClientRect().width > 0 ? node : node.closest('.lock-block')?.querySelector('.lock-stack') ?? node);
function standOf(win, text) {
const node = seenOf(text);
const { left, top } = node.getBoundingClientRect();
const { fontSize, lineHeight, color } = win.getComputedStyle(node);
return { left, top, fontSize, lineHeight, color };
}
function launch({ doc, root }, { text, start, end }) {
const page = root.getBoundingClientRect();
const flyer = make(doc, 'div', { className: 'lock-flyer', text, attrs: { 'aria-hidden': 'true' } });
const look = {
'--left': `${end.left - page.left}px`, '--top': `${end.top - page.top}px`, '--size': end.fontSize, '--line': end.lineHeight, '--ink': end.color,
'--dx': `${start.left - end.left}px`, '--dy': `${start.top - end.top}px`, '--from': parseFloat(start.fontSize) / parseFloat(end.fontSize),
};
for (const [name, value] of Object.entries(look)) flyer.style.setProperty(name, value);
root.append(flyer);
return flyer;
}
function createFlyers(parts, { win, calm }, timers) {
const { root } = parts;
let flying = [];
const land = (flyers) => flyers.forEach((flyer) => flyer.remove());
return function fly(moves, paint) {
land(flying);
if (calm) {
paint();
return;
}
const starts = moves.map(({ from }) => standOf(win, codeOf(root, from)[0]));
paint();
const flights = moves.map(({ to, text }, index) => ({ text, start: starts[index], end: standOf(win, codeOf(root, to)[0]) }));
const flyers = flights.map((flight) => launch(parts, flight));
moves.flatMap(({ to }) => codeOf(root, to)).forEach((node) => mark(node, 'data-awaits', true));
flying = flyers;
timers.later(FLIGHT_MS, () => land(flyers));
};
}
},
'src/lock/screen/frame.js': ($out, $need, $part, $here) => {
Object.assign($out, { buildFrame, tell, setActions });
const { hasMouse, wordsFor } = $need('src/view/device.js');
const { KEY_CLIPS } = $need('src/view/key.js');
const { make, makeButton, mark } = $need('src/lock/screen/dom.js');
const { watchEdge } = $need('src/lock/screen/edge.js');
const { buildPlace } = $need('src/lock/screen/place.js');
function buildBar({ win }, middle) {
const doc = win.document;
const map = makeButton(doc, 'map', { className: 'lock-button', text: hasMouse(win) ? 'MAP (ESC)' : 'MAP' });
const sound = makeButton(doc, 'sound', { className: 'lock-button', text: 'SOUND' });
return make(doc, 'header', { className: 'lock-bar', children: [map, middle, sound] });
}
function buildTray(doc, name) {
const say = make(doc, 'p', { className: 'lock-say', attrs: { role: 'status' } });
const body = make(doc, 'div', { className: 'lock-body' });
const attrs = { role: 'group', tabindex: '-1', 'aria-label': name };
return { say, body, tray: make(doc, 'div', { className: 'lock-tray', attrs, children: [say, body] }) };
}
function buildFrame(host, { name, middle, id, left = [] }) {
const doc = host.win.document;
const parts = buildTray(doc, name);
const actions = make(doc, 'footer', { className: 'lock-actions' });
const right = make(doc, 'div', { className: 'lock-right', children: [parts.tray, actions] });
const columns = left.length > 0 ? [make(doc, 'div', { className: 'lock-left', children: left }), right] : [right];
const attrs = { 'data-role': 'lock', role: 'dialog', 'aria-modal': 'true', 'aria-label': name };
const root = make(doc, 'section', { className: 'lock', attrs, children: [buildPlace(doc, id), buildBar(host, middle), ...columns] });
for (const [part, clip] of Object.entries(KEY_CLIPS)) root.style.setProperty(`--${part}`, clip);
mark(root, 'data-calm', host.calm);
watchEdge(host.win, parts.tray, [parts.say, parts.body]);
return { ...parts, doc, root, actions, fit: wordsFor(host.win) };
}
function tell({ say, fit }, { text, mood = '' }) {
const words = fit(text);
if (say.textContent !== words) say.textContent = words;
say.dataset.mood = mood;
}
function buildAction(doc, { act, text, note, name, isMain = false, isOff = false }) {
const children = note ? [text, make(doc, 'small', { className: 'lock-note', text: note })] : [text];
const button = makeButton(doc, act, { className: 'lock-action', attrs: name ? { 'aria-label': name } : {}, children });
mark(button, 'data-main', isMain);
button.disabled = isOff;
return button;
}
function setActions({ doc, actions }, buttons) {
actions.replaceChildren(...buttons.map((button) => buildAction(doc, button)));
actions.hidden = buttons.length === 0;
}
},
'src/lock/screen/place.js': ($out, $need, $part, $here) => {
Object.assign($out, { buildPlace });
const { KERNEL, roomById } = $need('src/core/levels.js');
const { ZONES } = $need('src/world/zones.js');
const { make } = $need('src/lock/screen/dom.js');
const FOLDER = new URL('../../../assets/world/', $here);
const paintingOf = (name) => new URL(`${name}.webp`, FOLDER).href;
function buildLayer(doc, { name, look }) {
const node = make(doc, 'i', { className: 'lock-painting', attrs: { 'data-look': look } });
node.style.setProperty('background-image', `url("${paintingOf(name)}")`);
return node;
}
const paintingUrl = () => paintingOf(ZONES[KERNEL.sector].awake);
function buildPlace(doc, id) {
const { awake, asleep } = ZONES[roomById(id).sector];
const layers = [asleep ? { name: asleep, look: 'asleep' } : { name: awake, look: 'dark' }, { name: awake, look: 'awake' }];
return make(doc, 'div', { className: 'lock-place', attrs: { 'aria-hidden': 'true' }, children: layers.map((layer) => buildLayer(doc, layer)) });
}
Object.assign($out, { paintingOf, paintingUrl });
},
'src/world/zones.js': ($out, $need, $part, $here) => {
Object.assign($out, { spotOf, isAwake });
const { ENDING } = $need('src/core/ending.js');
const { KERNEL, ROOMS, SECTORS } = $need('src/core/levels.js');
const WEATHER = { cards: 1, rain: 2, dust: 3 };
const REST = { shape: 0.565, view: 0.5, light: 1 };
const EYE = 0.012;
const EVEN = { calm: 0.74, fresh: 0 };
const EVEN_SKY = { calm: 0.82, fresh: 0.45 };
const EVEN_MORE = { calm: 0.92, fresh: 0.6 };
const PLACES = [
{
awake: 'archive', asleep: 'archive-asleep', shape: 1, crop: { x: 0.5, y: 0.55 }, view: { x: 0.6, y: 0.45 },
spots: [{ x: 0.62, y: 0.45 }, { x: 0.36, y: 0.55 }, { x: 0.68, y: 0.62 }, { x: 0.45, y: 0.38 }],
night: '#04161c', glow: '#ffd48a', tint: '#79ffe2', ground: '#0f5551', eye: { x: 0.593, y: 0.543, reach: EYE },
lamps: [
{ x: 0.601, y: 0.311, reach: 0.07 }, { x: 0.681, y: 0.413, reach: 0.07 }, { x: 0.658, y: 0.507, reach: 0.07 },
{ x: 0.377, y: 0.246, reach: 0.05 }, { x: 0.354, y: 0.485, reach: 0.05 }, { x: 0.87, y: 0.41, reach: 0.05 },
{ x: 0.849, y: 0.582, reach: 0.05 }, { x: 0.485, y: 0.755, reach: 0.05 },
],
weather: { kind: WEATHER.cards, cells: 7, speed: 0.05, size: 0.1 },
},
{
awake: 'narrows', asleep: 'narrows-asleep', shape: 0.745, crop: { x: 0.5, y: 0.35 }, view: { x: 0.5, y: 0.5 },
spots: [{ x: 0.49, y: 0.5 }, { x: 0.4, y: 0.7 }, { x: 0.62, y: 0.36 }, { x: 0.5, y: 0.76 }],
night: '#050f22', glow: '#ffe0a0', tint: '#84c8ff', ground: '#16436f', even: EVEN_SKY, eye: { x: 0.683, y: 0.583, reach: EYE },
restLight: 1.4,
lamps: [{ x: 0.436, y: 0.451, reach: 0.06 }, { x: 0.526, y: 0.451, reach: 0.06 }],
water: { top: 0.655, bottom: 1, half: 0.5, strength: 1 },
weather: { kind: WEATHER.rain, cells: 34, speed: 1.5, size: 0.03 },
},
{
awake: 'harbour', asleep: 'harbour-asleep', shape: 1, crop: { x: 0.5, y: 0.35 }, view: { x: 0.55, y: 0.45 },
spots: [{ x: 0.6, y: 0.42 }, { x: 0.42, y: 0.58 }, { x: 0.68, y: 0.32 }, { x: 0.35, y: 0.36 }],
night: '#1a0718', glow: '#ffe3a3', tint: '#ff91b0', ground: '#43245e', even: EVEN_MORE, eye: { x: 0.648, y: 0.611, reach: EYE },
lamps: [{ x: 0.702, y: 0.077, reach: 0.05 }, { x: 0.67, y: 0.21, reach: 0.05 }],
sway: { x: 0.617, top: 0.215, bottom: 0.325, reach: 0.012 },
weather: { kind: WEATHER.dust, cells: 16, speed: 0.03, size: 0.05 },
},
{
awake: 'stepwell', asleep: 'stepwell-asleep', shape: 1, crop: { x: 0.62, y: 0.5 }, view: { x: 0.55, y: 0.55 },
spots: [{ x: 0.64, y: 0.5 }, { x: 0.45, y: 0.68 }, { x: 0.34, y: 0.45 }, { x: 0.66, y: 0.7 }],
night: '#160d04', glow: '#fff3c8', tint: '#ffba49', ground: '#5c4418', eye: { x: 0.648, y: 0.612, reach: EYE },
lamps: [{ x: 0.692, y: 0.481, reach: 0.05 }],
water: { top: 0.795, bottom: 0.919, half: 0.115, strength: 0.9 },
beam: { x: 0.875, y: 0, toX: 0.279, toY: 0.919 },
weather: { kind: WEATHER.dust, cells: 24, speed: 0.02, size: 0.05 },
},
{
awake: 'night-line', asleep: 'night-line-asleep', shape: 1, crop: { x: 0.7, y: 0.3 }, view: { x: 0.55, y: 0.45 },
spots: [{ x: 0.64, y: 0.5 }, { x: 0.42, y: 0.62 }, { x: 0.32, y: 0.46 }, { x: 0.6, y: 0.68 }],
night: '#04150d', glow: '#ffe6a0', tint: '#acff8d', ground: '#235c38', eye: { x: 0.634, y: 0.592, reach: EYE },
lamps: [{ x: 0.753, y: 0.397, reach: 0.05 }],
train: { rail: 0.414, high: 0.03, seconds: 9, runs: 1 }, sky: { bottom: 0.318, strength: 1 },
weather: { kind: WEATHER.dust, cells: 18, speed: 0.03, size: 0.05 },
},
{
awake: 'heart', asleep: null, shape: 1, restShape: 1, crop: { x: 0.5, y: 0.5 }, view: { x: 0.5, y: 0.5 },
spots: [{ x: 0.5, y: 0.66 }, { x: 0.34, y: 0.42 }, { x: 0.66, y: 0.42 }, { x: 0.5, y: 0.3 }, { x: 0.5, y: 0.5 }],
night: '#07070e', glow: '#fff4da', tint: '#fff4e3', ground: '#42414f',
lamps: [
{ x: 0.5, y: 0.5, reach: 0.2 }, { x: 0.121, y: 0.311, reach: 0.05 }, { x: 0.88, y: 0.311, reach: 0.05 },
{ x: 0.049, y: 0.66, reach: 0.05 }, { x: 0.953, y: 0.66, reach: 0.05 }, { x: 0.5, y: 0.898, reach: 0.05 },
],
weather: { kind: WEATHER.dust, cells: 20, speed: 0.05, size: 0.05 },
},
];
const POINT = ['x', 'y'];
const LIGHT = [...POINT, 'reach'];
const PARTS = {
crop: POINT, view: POINT, eye: LIGHT, water: ['top', 'bottom', 'half', 'strength'], train: ['rail', 'high', 'seconds', 'runs'],
sky: ['bottom', 'strength'], sway: ['x', 'top', 'bottom', 'reach'], beam: [...POINT, 'toX', 'toY'],
weather: ['kind', 'cells', 'speed', 'size'],
};
const HEX = 16;
const FULL = 255;
const CHANNELS = [1, 1 + 2, 1 + 2 * 2];
const numbersOf = (part, names) => names.map((name) => part?.[name] ?? 0);
const lightOf = (hex) => CHANNELS.map((at) => Number.parseInt(hex.slice(at, at + 2), HEX) / FULL);
function zoneOf(place, sector) {
const parts = Object.entries(PARTS).map(([name, names]) => [name, numbersOf(place[name], names)]);
const { calm, fresh } = place.even ?? EVEN;
return {
name: SECTORS[sector].place, restShape: REST.shape, restView: REST.view, restLight: REST.light, ...place, ...Object.fromEntries(parts),
spots: place.spots.map((spot) => numbersOf(spot, POINT)), lamps: place.lamps.map((lamp) => numbersOf(lamp, LIGHT)),
night: lightOf(place.night), glow: lightOf(place.glow), tint: lightOf(place.tint),
ground: [...lightOf(place.ground), calm], fresh,
};
}
const ZONES = PLACES.map(zoneOf);
function spotOf(zone, id, layer) {
const { spots } = ZONES[zone];
return spots[(layer + roomsOf(zone).indexOf(id)) % spots.length];
}
const roomsOf = (zone) => [...ROOMS, KERNEL].filter((room) => room.sector === zone).map((room) => room.id);
function isAwake(zone, { board, record, ending }) {
return zone === KERNEL.sector ? record.ended || ending?.elapsed >= ENDING.shine : roomsOf(zone).every((id) => board.solved.includes(id));
}
Object.assign($out, { ZONES, roomsOf });
},
'src/lock/screen/edge.js': ($out, $need, $part, $here) => {
Object.assign($out, { watchEdge });
const { mark } = $need('src/lock/screen/dom.js');
const REST = 12;
function watchEdge({ ResizeObserver }, node, inner) {
const look = () => mark(node, 'data-more', node.scrollHeight - node.clientHeight - node.scrollTop > REST);
node.addEventListener('scroll', look, { passive: true });
const sizes = new ResizeObserver(look);
for (const part of [node, ...inner]) sizes.observe(part);
}
},
'src/lock/screen/cues.js': ($out, $need, $part, $here) => {
Object.assign($out, { cue, cueOf, ringStars });
const CUES = {
place: { frequency: 587, look: { seconds: 0.06, volume: 0.14 } },
help: { frequency: 440, look: { to: 494, seconds: 0.1, type: 'triangle', volume: 0.14 } },
take: { frequency: 294, look: { seconds: 0.07, volume: 0.14 } },
right: { frequency: 659, look: { to: 988, seconds: 0.16, type: 'triangle', volume: 0.18 } },
wrong: { frequency: 180, look: { to: 110, seconds: 0.2, type: 'sawtooth', volume: 0.12 } },
passed: { frequency: 880, look: { seconds: 0.05, volume: 0.1 } },
jammed: { frequency: 140, look: { to: 70, seconds: 0.28, type: 'sawtooth', volume: 0.16 } },
open: { frequency: 494, look: { to: 988, seconds: 0.3, type: 'triangle', volume: 0.2 } },
};
const CHIMES = [{ frequency: 784 }, { frequency: 988 }, { frequency: 1175 }];
const STAR_LOOK = { seconds: 0.22, type: 'triangle', volume: 0.16 };
const STARS_FROM_MS = 220;
const STAR_STEP_MS = 180;
const OF_PRESS = { plate: 'place', help: 'help', slot: 'take', undo: 'take' };
function cue(sound, name) {
const found = CUES[name];
if (sound && found) sound.tone(found.frequency, found.look);
}
function cueOf(id, { isPickRight }) {
const [kind] = id.split('-');
if (kind === 'card') return isPickRight ? 'right' : 'wrong';
return OF_PRESS[kind];
}
function ringStars(sound, stars, { later }) {
if (!sound) return;
stars.forEach(({ state }, order) => {
if (state === 'won') later(STARS_FROM_MS + order * STAR_STEP_MS, () => sound.tone(CHIMES[order].frequency, STAR_LOOK));
});
}
},
'src/lock/pins.js': ($out, $need, $part, $here) => {
Object.assign($out, { pinPlan });
const PIN_TIMING = { stepMaxMs: 60, sweepMaxMs: 900, jamHoldMs: 850, shackleMs: 180, revealHoldMs: 900 };
const FIRST_STRETCH = 2;
function stepFor(pins, isFirst) {
const stretch = isFirst ? FIRST_STRETCH : 1;
return Math.min(PIN_TIMING.stepMaxMs * stretch, Math.floor((PIN_TIMING.sweepMaxMs * stretch) / pins));
}
function pinPlan({ passed, of, failure }, { isCalm = false, isFirst = false } = {}) {
const state = failure ? 'jammed' : 'open';
if (isCalm) return { moves: [{ at: 0, state, passed }], endAt: 0 };
const step = stepFor(failure ? passed + 1 : of, isFirst);
const falls = [...Array(passed).keys()].map((index) => ({ at: index * step, state: 'shut', passed: index + 1 }));
const lastAt = passed * step + (failure ? 0 : PIN_TIMING.shackleMs);
const hold = failure ? PIN_TIMING.jamHoldMs : PIN_TIMING.revealHoldMs;
return { moves: [...falls, { at: lastAt, state, passed }], endAt: lastAt + hold };
}
Object.assign($out, { PIN_TIMING });
},
'src/logic/work.js': ($out, $need, $part, $here) => {
Object.assign($out, { programOf, act, settle, startWork, savedOf });
const { FAMILIES } = $need('src/core/families.js');
const { breachesLeft } = $need('src/core/gate.js');
const { sourceOf } = $need('src/judge/source.js');
const { help, isKeyOnly, strikeTried } = $need('src/logic/help.js');
const { isOpen, platesOf, reasonOf, rightText, seatsOf, shuffled } = $need('src/logic/plates.js');
const { depthAt, EMPTY, isEmpty, isFull, isRight, nextEmpty, putPlate, textAt, touchPlate, touchSlot, undo } = $need('src/logic/slots.js');
const { shownWork } = $need('src/logic/work-view.js');
function patternCard([id, isGood, why], problem) {
const { name, meaning } = FAMILIES.find((family) => family.id === id);
return { text: name, meaning, isGood, why, isBuilt: id === problem.family };
}
function cardsOf(problem, random) {
if (problem.patterns) return problem.patterns.map((pattern) => patternCard(pattern, problem));
const cards = problem.plans.map(([kind, text, why]) => (
{ text, meaning: null, isGood: kind === 'works', why, isBuilt: kind === 'works' }));
return shuffled(cards, random);
}
function pickCard(work, index) {
const card = work.cards[index];
if (!card) return work;
const look = { ...work.look, plan: work.look.plan !== false && card.isGood };
const picked = { ...work, picked: index, step: card.isBuilt ? 'build' : 'why', look };
if (!work.test) return picked;
return { ...picked, step: card.isGood ? picked.step : 'missed', test: { ...work.test, plan: card.isGood } };
}
function programOf(work) {
const lines = work.slots.flatMap(({ state }, index) => {
const text = state === 'given' ? rightText(work.problem, index) : textAt(work, index);
return text === null ? [] : [{ depth: depthAt(work, index), text }];
});
return sourceOf(work.problem.params, lines);
}
const canBreach = (work) => isFull(work) && programOf(work) !== work.failed;
function breach(work) {
if (!canBreach(work)) return work;
const test = work.test && { ...work.test, tries: work.test.tries + 1 };
return { ...work, step: 'judging', failure: null, look: { ...work.look, tries: work.look.tries + 1 }, test };
}
const ACTIONS = {
plan: { card: pickCard },
why: { build: (work) => ({ ...work, step: 'build' }) },
build: { plate: touchPlate, slot: touchSlot, undo, help, breach },
};
function withOldReport(before, after) {
if (!after.failure || after.slots === before.slots) return after;
return { ...after, failure: { ...after.failure, isOld: programOf(after) !== after.failed } };
}
function act(work, id) {
const [name, index] = id.split('-');
const run = ACTIONS[work.step]?.[name];
const after = run ? run(work, Number(index)) : work;
return after === work ? work : { ...withOldReport(work, after), helped: name === 'help' ? after.helped : null };
}
function slipsOf(work) {
const known = new Set(work.slips.map(({ text }) => text));
const slips = work.slots.map(({ plate }, index) => {
const text = textAt(work, index);
return { text, why: work.plates[plate]?.why ?? reasonOf(work.problem, index, text) };
});
return [...work.slips, ...slips.filter(({ text, why }) => why && !known.has(text))];
}
function hasRightLines(work) {
const rights = work.slots.map((slot, index) => rightText(work.problem, index));
const texts = rights.map((right, index) => textAt(work, index) ?? right);
return String(texts.sort()) === String(rights.sort());
}
function afterFailure(work, { failure, passed, of }) {
const left = !work.test && isKeyOnly(work) ? strikeTried(work) : work;
const isOver = work.test && breachesLeft(work.test) === 0;
return {
...left, step: isOver ? 'missed' : 'build', failure: { ...failure, passed, of, isOld: false }, failed: programOf(work),
slips: slipsOf(work), wasOrderWrong: work.wasOrderWrong || hasRightLines(work),
};
}
function settle(work, verdict) {
if (work.step !== 'judging') return work;
return verdict.failure ? afterFailure(work, verdict) : { ...work, step: 'solved' };
}
function withLines(work, texts) {
const wanted = work.slots.map((slot, index) => (isEmpty(slot) ? texts[index] : null));
return seatsOf(work.plates, wanted).reduce((now, { index, plate }) => putPlate({ ...now, glow: index }, plate), work);
}
function struckAgain(work, texts) {
const isAwaited = (text) => work.slots.some(({ state }, index) => (
state === 'open' && !isRight(work, index) && rightText(work.problem, index) === text));
const isPlaced = (plate) => work.slots.some((slot) => slot.plate === plate);
const isStruck = ({ text }, plate) => texts.includes(text) && !isAwaited(text) && !isPlaced(plate);
return [...work.plates.keys()].filter((plate) => isStruck(work.plates[plate], plate));
}
function continued(work, { slots: texts, fixed, struck }) {
const placed = withLines(work, texts);
const slots = placed.slots.map((slot, index) => (fixed.includes(index) && isRight(placed, index) ? { ...slot, state: 'fixed' } : slot));
return {
...placed, slots, struck: struckAgain(placed, struck),
trail: placed.trail.filter((index) => slots[index].state === 'open'), glow: nextEmpty(slots, -1),
};
}
function startWork({ problem, look, open, random, test = null, hasHelp = !test }) {
const slots = problem.slots.map((slot, index) => (isOpen(problem, index, look.rung) ? EMPTY : { state: 'given', plate: null }));
const cards = cardsOf(problem, random);
const { plan } = test ?? look;
const plates = platesOf(problem, { rung: look.rung, random, spares: test ? problem.spares : [] });
const work = {
problem, look, test, hasHelp, step: plan === null ? 'plan' : 'build', picked: null, cards, plates,
slots, struck: [], trail: [], glow: nextEmpty(slots, -1), helped: null, failure: null, failed: null, slips: [], wasOrderWrong: false,
};
return open ? continued(work, open) : work;
}
function savedOf(work) {
const slots = [...work.slots.keys()];
const open = {
slots: slots.map((index) => textAt(work, index)),
fixed: slots.filter((index) => work.slots[index].state === 'fixed'),
struck: work.struck.map((plate) => work.plates[plate].text),
};
return work.test ? { look: work.look, open, test: { ...work.test, isMissed: work.step === 'missed' } } : { look: work.look, open };
}
const viewOf = (work) => shownWork(work, canBreach(work));
Object.assign($out, { viewOf });
},
'src/logic/work-view.js': ($out, $need, $part, $here) => {
Object.assign($out, { shownWork });
const { FAMILIES } = $need('src/core/families.js');
const { breachesLeft } = $need('src/core/gate.js');
const { RUNG } = $need('src/core/skill.js');
const { pyRepr } = $need('src/py/repr.js');
const { canHelp, helpPrice } = $need('src/logic/help.js');
const { reasonOf, rightText } = $need('src/logic/plates.js');
const { depthAt, seatOf, textAt } = $need('src/logic/slots.js');
const { solveStars } = $need('src/logic/star-rows.js');
const MOST_SLIPS = 2;
const NOT_SEEN = { mark: null, why: null };
const LINE_KINDS = { given: 'given', fixed: 'help' };
const BLOCK_STATES = { open: 'used', fixed: 'locked' };
const isPickRight = ({ cards, picked, look }) => (picked === null ? look.plan : cards[picked].isGood);
function markOf(work, index) {
const { step, cards, picked } = work;
const { isBuilt, why } = cards[index];
const isShown = index === picked || (step === 'why' && isBuilt);
if (!['why', 'missed'].includes(step) || !isShown) return NOT_SEEN;
const [ofProgram, ofPick] = isPickRight(work) ? ['built', 'works'] : ['right', 'wrong'];
return { mark: isBuilt ? ofProgram : ofPick, why };
}
function planOf({ look, cards, problem }) {
if (look.rung === RUNG.oneLine) return null;
const { text, why } = cards.find(({ isBuilt }) => isBuilt);
return problem.patterns ? `${text}: ${why}` : text;
}
const isEchoOf = ({ problem }) => Boolean(problem.patterns);
const isMissedPlan = ({ step, test }) => step === 'missed' && test.plan === false;
const isPlanning = (work) => work.step === 'plan' || work.step === 'why' || isMissedPlan(work);
function taskOf(work) {
const { statement, size, params, examples: [[args, result]] } = work.problem;
return {
isEcho: isEchoOf(work), statement, size, args: params.map((name, index) => `${name} = ${pyRepr(args[index])}`), result: pyRepr(result),
plan: isPlanning(work) ? null : planOf(work),
};
}
function linesOf(work) {
let number = 1;
return work.slots.map(({ state, plate }, index) => {
const text = state === 'given' ? rightText(work.problem, index) : textAt(work, index);
const depth = depthAt(work, index);
const kind = LINE_KINDS[state] ?? (text === null ? 'empty' : 'yours');
const line = { id: `slot-${index}`, plate: plate === null ? null : `plate-${plate}`, number, depth, text, kind, glows: index === work.glow };
number += text === null ? 1 : text.split('\n').length;
return line;
});
}
function plateOf(work, plate) {
const { text } = work.plates[plate];
const isStruck = work.struck.includes(plate);
const isPlaced = work.slots.some((slot) => slot.plate === plate);
return { id: `plate-${plate}`, text, isStruck, isPlaced, why: isStruck ? reasonOf(work.problem, work.problem.key_slot, text) : null };
}
function blockOf(work, block) {
const mine = [...work.plates.keys()].filter((plate) => work.plates[plate].block === block);
const state = BLOCK_STATES[work.slots[seatOf(work, block)]?.state] ?? 'free';
return { id: `block-${block}`, state, plates: mine.map((plate) => plateOf(work, plate)) };
}
function buildOf(work, canBreach) {
const isBuild = work.step === 'build';
const isHelp = isBuild && canHelp(work);
const blocks = [...new Set(work.plates.map(({ block }) => block))];
return {
head: `def solve(${work.problem.params.join(', ')}):`, lines: linesOf(work),
blocks: blocks.map((block) => blockOf(work, block)),
can: { undo: isBuild && work.trail.length > 0, help: isHelp, breach: isBuild && canBreach },
helpPrice: isHelp ? helpPrice(work.look) : 0, helped: work.helped, failure: work.failure,
};
}
function resultOf({ problem, look, slots, slips, wasOrderWrong }) {
const { number, name, time, space, invariant } = problem;
const family = FAMILIES.find(({ id }) => id === problem.family);
const given = slots.flatMap(({ state }, index) => (state === 'given' ? rightText(problem, index).split('\n') : [])).length;
return {
number, name, familyId: family.id, family: family.name, time, space, invariant,
stars: solveStars(look, given), slips: slips.slice(0, MOST_SLIPS), wasOrderWrong,
};
}
function testOf(work) {
if (!work.test) return null;
const end = isMissedPlan(work) ? 'plan' : 'code';
return { left: breachesLeft(work.test), number: work.test.misses + 1, spares: work.problem.spares?.length ?? 0, miss: work.step === 'missed' ? end : null };
}
function shownWork(work, canBreach) {
return {
step: work.step, isEcho: isEchoOf(work), rung: work.look.rung, isPickRight: isPickRight(work), task: taskOf(work), test: testOf(work),
cards: work.cards.map(({ text, meaning }, index) => ({ id: `card-${index}`, text, meaning, ...markOf(work, index) })),
build: isPlanning(work) ? null : buildOf(work, canBreach),
result: work.step === 'solved' ? resultOf(work) : null,
};
}
},
'src/logic/star-rows.js': ($out, $need, $part, $here) => {
Object.assign($out, { solveStars });
const { starsOf } = $need('src/core/skill.js');
const NAMES = { plan: 'RIGHT PLAN', breach: 'FIRST RUN', lines: 'EVERY LINE YOURS' };
const NEXT_TIME = {
plan: 'Pick the right plan at the first tap.',
breach: 'Pass all tests at the first run, without HELP.',
lines: 'Place every line, without HELP.',
};
const helpWords = ({ help }) => (help === 1 ? 'You used HELP.' : `You used HELP ${help} times.`);
function breachWords(look) {
const failed = look.tries - 1;
if (failed === 0) return helpWords(look);
return failed === 1 ? '1 run failed first.' : `${failed} runs failed first.`;
}
function linesWords(look, given) {
if (given === 0) return helpWords(look);
const lines = given === 1 ? '1 line' : `${given} lines`;
return `The lock gave ${lines}. Open it again from the map: then every line is yours.`;
}
function stateOf(id, isWon, given) {
if (isWon) return 'won';
return id === 'lines' && given > 0 ? 'later' : 'missed';
}
function rowsOf(look, words, given = 0) {
return Object.entries(starsOf(look)).map(([id, isWon]) => (
{ id, name: NAMES[id], state: stateOf(id, isWon, given), words: isWon ? null : words[id] }));
}
function solveStars(look, given) {
return rowsOf(look, { plan: 'Your first pick was wrong.', breach: breachWords(look), lines: linesWords(look, given) }, given);
}
const cardStars = (look) => rowsOf(look, NEXT_TIME);
Object.assign($out, { cardStars });
},
'src/logic/slots.js': ($out, $need, $part, $here) => {
Object.assign($out, { depthAt, nextEmpty, putPlate, takeOut, touchPlate, fixPlate, touchSlot });
const { rightText } = $need('src/logic/plates.js');
const EMPTY = { state: 'open', plate: null };
const replaced = (list, index, value) => list.map((old, at) => (at === index ? value : old));
const isEmpty = (slot) => slot?.state === 'open' && slot.plate === null;
const seatOf = (work, block) => work.slots.findIndex(({ plate }) => work.plates[plate]?.block === block);
const textAt = (work, index) => work.plates[work.slots[index].plate]?.text ?? null;
const NO_DEPTH = 1;
function depthAt(work, index) {
if (work.test) return work.plates[work.slots[index].plate]?.depth ?? NO_DEPTH;
return work.problem.slots[index][0];
}
const isRight = (work, index) => textAt(work, index) === rightText(work.problem, index);
const isFull = (work) => !work.slots.some(isEmpty);
function nextEmpty(slots, from) {
const order = [...slots.keys()];
return [...order.slice(from + 1), ...order.slice(0, from + 1)].find((index) => isEmpty(slots[index])) ?? null;
}
function putPlate(work, plate) {
if (work.glow === null) return work;
const slots = replaced(work.slots, work.glow, { state: 'open', plate });
return { ...work, slots, trail: [...work.trail, work.glow], glow: nextEmpty(slots, work.glow) };
}
function takeOut(work, target) {
return { ...work, slots: replaced(work.slots, target, EMPTY), glow: target, trail: work.trail.filter((index) => index !== target) };
}
function changePlate(work, target, plate) {
const { slots, trail } = takeOut(work, target);
return { ...work, slots: replaced(slots, target, { state: 'open', plate }), trail: [...trail, target] };
}
function touchPlate(work, plate) {
if (!(plate in work.plates) || work.struck.includes(plate)) return work;
const seat = seatOf(work, work.plates[plate].block);
if (seat < 0) return putPlate(work, plate);
const placed = work.slots[seat];
if (placed.state !== 'open') return work;
return placed.plate === plate ? takeOut(work, seat) : changePlate(work, seat, plate);
}
function fixPlate(work, target, plate) {
const inTheWay = new Set([seatOf(work, work.plates[plate].block), target].filter((index) => work.slots[index] && !isEmpty(work.slots[index])));
const cleared = [...inTheWay].reduce((now, index) => takeOut(now, index), work);
const slots = replaced(cleared.slots, target, { state: 'fixed', plate });
return { ...cleared, slots, glow: nextEmpty(slots, -1) };
}
function touchSlot(work, index) {
const slot = work.slots[index];
if (slot?.state !== 'open') return work;
if (!isEmpty(slot)) return takeOut(work, index);
return work.glow === index ? work : { ...work, glow: index };
}
const undo = (work) => (work.trail.length > 0 ? takeOut(work, work.trail.at(-1)) : work);
Object.assign($out, { EMPTY, isEmpty, seatOf, textAt, isRight, isFull, undo });
},
'src/logic/plates.js': ($out, $need, $part, $here) => {
Object.assign($out, { isOpen, shuffled, platesOf, seatsOf });
const { RUNG } = $need('src/core/skill.js');
const lookAlikes = (problem, index) => problem.slots[index].slice(2);
const rightText = (problem, index) => problem.slots[index][1];
const reasonOf = (problem, index, text) => lookAlikes(problem, index).find(([alike]) => alike === text)?.[1];
function isOpen(problem, index, rung) {
if (rung === RUNG.allLines) return true;
return rung === RUNG.hardLines ? lookAlikes(problem, index).length > 0 : index === problem.key_slot;
}
function shuffled(items, random) {
return items.map((item) => ({ item, place: random() })).sort((one, two) => one.place - two.place).map(({ item }) => item);
}
const SHORT = 18;
function sizeOf(lines) {
if (lines.length > 1) return 2;
return lines[0].text.length > SHORT ? 1 : 0;
}
function slotLines(problem, index) {
const [depth, right, ...alikes] = problem.slots[index];
return [right, ...alikes.map(([text]) => text)].map((text) => ({ text, depth }));
}
const spareLine = ({ slots }, [index, text, why]) => [{ text, depth: slots[index][0], why, slot: index }];
function platesOf(problem, { rung, random, spares = [] }) {
const open = [...problem.slots.keys()].filter((index) => isOpen(problem, index, rung));
const blocks = [...open.map((index) => slotLines(problem, index)), ...spares.map((spare) => spareLine(problem, spare))];
const inTray = shuffled(blocks, random).sort((one, two) => sizeOf(one) - sizeOf(two));
return inTray.flatMap((lines, block) => shuffled(lines, random).map((line) => ({ ...line, block })));
}
function takeBlock(search, index) {
const { plates, texts, seats, tried } = search;
return plates.some(({ text, block }, plate) => {
if (text !== texts[index] || tried.has(block)) return false;
tried.add(block);
if (seats.has(block) && !takeBlock(search, seats.get(block).index)) return false;
seats.set(block, { index, plate });
return true;
});
}
function seatsOf(plates, texts) {
const seats = new Map();
texts.forEach((text, index) => takeBlock({ plates, texts, seats, tried: new Set() }, index));
return [...seats.values()].sort((one, two) => one.index - two.index);
}
Object.assign($out, { rightText, reasonOf });
},
'src/logic/help.js': ($out, $need, $part, $here) => {
Object.assign($out, { help, helpPrice });
const { countStars } = $need('src/core/skill.js');
const { rightText } = $need('src/logic/plates.js');
const { fixPlate, isEmpty, isRight, seatOf, takeOut } = $need('src/logic/slots.js');
const keyOf = (work) => work.problem.key_slot;
const platesWhere = (work, test) => [...work.plates.keys()].filter(test);
function firstWrong(work) {
return work.slots.findIndex(({ state }, index) => state === 'open' && index !== keyOf(work) && !isRight(work, index));
}
function plateFor(work, text) {
const isAtHome = (block) => work.slots.some(({ plate }, index) => work.plates[plate]?.block === block && isRight(work, index));
return work.plates.findIndex((plate) => plate.text === text && !isAtHome(plate.block));
}
const emptied = (work, index) => (isEmpty(work.slots[index]) ? work : takeOut(work, index));
function rivalsOf(work) {
const chosen = work.slots[keyOf(work)].plate;
const free = emptied(work, keyOf(work));
const right = rightText(work.problem, keyOf(work));
const rivals = platesWhere(free, (plate) => {
const { text, block } = free.plates[plate];
return text !== right && seatOf(free, block) < 0 && !free.struck.includes(plate);
});
return rivals.includes(chosen) ? [chosen, ...rivals.filter((plate) => plate !== chosen)] : rivals;
}
function strike(work, plate) {
const free = emptied(work, keyOf(work));
return { ...free, struck: [...free.struck, plate] };
}
const canHelp = (work) => work.hasHelp && (firstWrong(work) >= 0 || rivalsOf(work).length > 1);
function help(work) {
if (!canHelp(work)) return work;
const wrong = firstWrong(work);
const helped = wrong < 0 ? strike(work, rivalsOf(work)[0]) : fixPlate(work, wrong, plateFor(work, rightText(work.problem, wrong)));
return { ...helped, helped: wrong < 0 ? 'struck' : 'placed', look: { ...work.look, help: work.look.help + 1 } };
}
function helpPrice(look) {
const best = (help) => countStars({ ...look, tries: look.tries + 1, help });
return best(look.help) - best(look.help + 1);
}
const isKeyOnly = (work) => work.slots.every(({ state }, index) => state !== 'open' || index === keyOf(work));
const strikeTried = (work) => strike(work, work.slots[keyOf(work)].plate);
Object.assign($out, { canHelp, isKeyOnly, strikeTried });
},
'src/py/repr.js': ($out, $need, $part, $here) => {
Object.assign($out, { pyRepr });
const { pyType } = $need('src/py/value-types.js');
const { dictEntries, setValues } = $need('src/py/containers.js');
const SINGLETON_LENGTH = 1;
function pyRepr(value) {
return REPR_BUILDERS[pyType(value)](value);
}
function reprList(value) {
return `[${value.map(pyRepr).join(', ')}]`;
}
function reprTuple(value) {
const inner = value.items.map(pyRepr).join(', ');
const trailing = value.items.length === SINGLETON_LENGTH ? ',' :'';
return `(${inner}${trailing})`;
}
function reprDict(value) {
const parts = dictEntries(value).map(([key,item]) => `${pyRepr(key)}: ${pyRepr(item)}`);
return `{${parts.join(', ')}}`;
}
function reprSet(value) {
const items = setValues(value).map(pyRepr).sort();
return items.length ? `{${items.join(', ')}}` :'set()';
}
function reprSlice(value) {
return `slice(${pyRepr(value.start)}, ${pyRepr(value.stop)}, ${pyRepr(value.step)})`;
}
const DEFAULT_RANGE_STEP = 1;
function reprRange(value) {
return value.step === DEFAULT_RANGE_STEP ? `range(${value.start}, ${value.stop})` :`range(${value.start}, ${value.stop}, ${value.step})`;
}
const HEX_RADIX = 16;
const CONTROL_CHAR_MAX = 0x20;
const DEL_CHAR_CODE = 0x7f;
const BACKSLASH_ESCAPES = { '\\':'\\\\','\n':'\\n','\r':'\\r','\t':'\\t' };
function quoteFor(text) {
return text.includes("'") && !text.includes('"') ? '"' :"'";
}
function hexEscape(code) {
return `\\x${code.toString(HEX_RADIX).padStart(2, '0')}`;
}
function escapeChar(ch,quote) {
if (BACKSLASH_ESCAPES[ch]) return BACKSLASH_ESCAPES[ch];
if (ch === quote) return `\\${quote}`;
const code = ch.codePointAt(0);
return code < CONTROL_CHAR_MAX || code === DEL_CHAR_CODE ? hexEscape(code) :ch;
}
function reprString(text) {
const quote = quoteFor(text);
const body = Array.from(text,(ch) => escapeChar(ch,quote)).join('');
return `${quote}${body}${quote}`;
}
const REPR_BUILDERS = {
NoneType:() => 'None',
bool:(value) => (value ? 'True' :'False'),
int:(value) => String(value),
str:reprString,
list:reprList,
tuple:reprTuple,
dict:reprDict,
set:reprSet,
slice:reprSlice,
range:reprRange,
};
},
'src/py/containers.js': ($out, $need, $part, $here) => {
Object.assign($out, { dictLookup, dictSet, dictHas, dictDelete, dictEntries, setAdd, setHas, setRemove, setValues });
const { hashKey } = $need('src/py/value-types.js');
const { PyError } = $need('src/py/errors.js');
const { unhashableContextMessage } = $need('src/py/error-messages.js');
const DICT_KEY_CONTEXT = 'dict key';
const SET_ELEMENT_CONTEXT = 'set element';
function isAlwaysHashablePrimitive(value) {
const jsType = typeof value;
return jsType === 'number' || jsType === 'string' || jsType === 'boolean';
}
function hashKeyFor(value,contextLabel) {
if (isAlwaysHashablePrimitive(value)) return hashKey(value);
try {
return hashKey(value);
} catch (error) {
if (error instanceof PyError && error.pyClass === 'TypeError') {
throw new PyError('TypeError',unhashableContextMessage(value,contextLabel,error.pyMessage));
}
throw error;
}
}
function dictLookup(dict,key) {
const found = dict.entries.get(hashKeyFor(key,DICT_KEY_CONTEXT));
return found ? { found:true,value:found.value } :{ found:false,value:undefined };
}
function dictSet(dict,key,value) {
dict.entries.set(hashKeyFor(key,DICT_KEY_CONTEXT),{ key,value });
}
function dictHas(dict,key) {
return dict.entries.has(hashKeyFor(key,DICT_KEY_CONTEXT));
}
function dictDelete(dict,key) {
dict.entries.delete(hashKeyFor(key,DICT_KEY_CONTEXT));
}
function dictEntries(dict) {
return Array.from(dict.entries.values()).map((entry) => [entry.key,entry.value]);
}
function setAdd(set,value) {
set.items.set(hashKeyFor(value,SET_ELEMENT_CONTEXT),value);
}
function setHas(set,value) {
return set.items.has(hashKeyFor(value,SET_ELEMENT_CONTEXT));
}
function setRemove(set,value) {
const key = hashKeyFor(value,SET_ELEMENT_CONTEXT);
const had = set.items.has(key);
set.items.delete(key);
return had;
}
function setValues(set) {
return Array.from(set.items.values());
}
},
'src/py/error-messages.js': ($out, $need, $part, $here) => {
Object.assign($out, { binOpTypeMessage, unaryMinusMessage, unaryPlusMessage, compareMessage, containsMessage, stringContainsMessage, notIterableMessage, starredNotIterableMessage, notSubscriptableMessage, noLenMessage, notCallableMessage, noAttributeMessage, itemAssignmentMessage, indexTypeMessage, indexRangeMessage, unhashableContextMessage, unpackMismatchMessage, notEnoughValuesForStarredMessage, extendedSliceSizeMessage, nameErrorMessage, unboundLocalMessage, rangeArgTypeMessage, rangeTooManyArgsMessage, setTooManyArgsMessage, intTooManyArgsMessage, intArgTypeMessage, absArgCountMessage, absArgTypeMessage, sumTooManyArgsMessage, extremeTooFewArgsMessage, extremeEmptyMessage, extremeUnexpectedKeywordMessage, unpackNotIterableMessage, methodArgCountMessage });
const { pyType } = $need('src/py/value-types.js');
const CONCAT_ONLY_TYPES = new Set(['str', 'list', 'tuple']);
function concatMismatchMessage(leftType, rightType) {
return `can only concatenate ${leftType} (not "${rightType}") to ${leftType}`;
}
const NUMERIC_TYPES = new Set(['int', 'bool']);
const REPEATABLE_TYPES = new Set(['str', 'list', 'tuple']);
function sequenceRepeatMismatch(leftType, rightType) {
if (REPEATABLE_TYPES.has(leftType) && !NUMERIC_TYPES.has(rightType)) return rightType;
if (REPEATABLE_TYPES.has(rightType) && !NUMERIC_TYPES.has(leftType)) return leftType;
return null;
}
function unsupportedOperandMessage(op, leftType, rightType) {
return `unsupported operand type(s) for ${op}: '${leftType}' and '${rightType}'`;
}
function binOpTypeMessage(op, left, right) {
const leftType = pyType(left);
const rightType = pyType(right);
if (op === '+' && CONCAT_ONLY_TYPES.has(leftType)) return concatMismatchMessage(leftType, rightType);
const nonIntType = op === '*' ? sequenceRepeatMismatch(leftType, rightType) : null;
if (nonIntType !== null) return `can't multiply sequence by non-int of type '${nonIntType}'`;
return unsupportedOperandMessage(op, leftType, rightType);
}
function unaryMinusMessage(value) {
return `bad operand type for unary -: '${pyType(value)}'`;
}
function unaryPlusMessage(value) {
return `bad operand type for unary +: '${pyType(value)}'`;
}
function compareMessage(op, left, right) {
return `'${op}' not supported between instances of '${pyType(left)}' and '${pyType(right)}'`;
}
function containsMessage(container) {
return `argument of type '${pyType(container)}' is not a container or iterable`;
}
function stringContainsMessage(item) {
return `'in <string>' requires string as left operand, not ${pyType(item)}`;
}
function notIterableMessage(value) {
return `'${pyType(value)}' object is not iterable`;
}
function starredNotIterableMessage(value) {
return `Value after * must be an iterable, not ${pyType(value)}`;
}
function notSubscriptableMessage(value) {
return `'${pyType(value)}' object is not subscriptable`;
}
function noLenMessage(value) {
return `object of type '${pyType(value)}' has no len()`;
}
function notCallableMessage(value) {
return `'${pyType(value)}' object is not callable`;
}
function noAttributeMessage(value, name) {
return `'${pyType(value)}' object has no attribute '${name}'`;
}
function itemAssignmentMessage(value) {
return `'${pyType(value)}' object does not support item assignment`;
}
const INDEX_TYPE_MESSAGES = {
list: (indexType) => `list indices must be integers or slices, not ${indexType}`,
tuple: (indexType) => `tuple indices must be integers or slices, not ${indexType}`,
range: (indexType) => `range indices must be integers or slices, not ${indexType}`,
str: (indexType) => `string indices must be integers, not '${indexType}'`,
};
function indexTypeMessage(kind, indexValue) {
return INDEX_TYPE_MESSAGES[kind](pyType(indexValue));
}
const INDEX_RANGE_MESSAGES = {
list: 'list index out of range',
tuple: 'tuple index out of range',
str: 'string index out of range',
range: 'range object index out of range',
};
const LIST_ASSIGN_RANGE_MESSAGE = 'list assignment index out of range';
function indexRangeMessage(kind, { isAssignment = false } = {}) {
return isAssignment ? LIST_ASSIGN_RANGE_MESSAGE : INDEX_RANGE_MESSAGES[kind];
}
const SLICE_INDEX_TYPE_MESSAGE = 'slice indices must be integers or None or have an __index__ method';
const SLICE_STEP_ZERO_MESSAGE = 'slice step cannot be zero';
function unhashableContextMessage(value, contextLabel, innerMessage) {
return `cannot use '${pyType(value)}' as a ${contextLabel} (${innerMessage})`;
}
function tooManyValuesMessage(expected, got) {
return `too many values to unpack (expected ${expected}, got ${got})`;
}
function notEnoughValuesMessage(expected, got) {
return `not enough values to unpack (expected ${expected}, got ${got})`;
}
function unpackMismatchMessage(expected, got) {
return got > expected ? tooManyValuesMessage(expected, got) : notEnoughValuesMessage(expected, got);
}
function notEnoughValuesForStarredMessage(fixedCount, got) {
return `not enough values to unpack (expected at least ${fixedCount}, got ${got})`;
}
function extendedSliceSizeMessage(gotSize, sliceSize) {
return `attempt to assign sequence of size ${gotSize} to extended slice of size ${sliceSize}`;
}
function nameErrorMessage(name) {
return `name '${name}' is not defined`;
}
function unboundLocalMessage(name) {
return `cannot access local variable '${name}' where it is not associated with a value`;
}
function rangeArgTypeMessage(value) {
return `'${pyType(value)}' object cannot be interpreted as an integer`;
}
const RANGE_TOO_FEW_ARGS_MESSAGE = 'range expected at least 1 argument, got 0';
function rangeTooManyArgsMessage(count) {
return `range expected at most 3 arguments, got ${count}`;
}
function setTooManyArgsMessage(count) {
return `set expected at most 1 argument, got ${count}`;
}
function intTooManyArgsMessage(count) {
return `int expected at most 2 arguments, got ${count}`;
}
function intArgTypeMessage(value) {
return `int() argument must be a string, a bytes-like object or a real number, not '${pyType(value)}'`;
}
function absArgCountMessage(count) {
return `abs() takes exactly one argument (${count} given)`;
}
function absArgTypeMessage(value) {
return `bad operand type for abs(): '${pyType(value)}'`;
}
const SUM_TOO_FEW_ARGS_MESSAGE = 'sum() takes at least 1 positional argument (0 given)';
function sumTooManyArgsMessage(count) {
return `sum() takes at most 2 arguments (${count} given)`;
}
function extremeTooFewArgsMessage(name) {
return `${name} expected at least 1 argument, got 0`;
}
function extremeEmptyMessage(name) {
return `${name}() iterable argument is empty`;
}
function extremeUnexpectedKeywordMessage(name, keywordName) {
return `${name}() got an unexpected keyword argument '${keywordName}'`;
}
const EXTENDED_SLICE_NOT_ITERABLE_MESSAGE = 'must assign iterable to extended slice';
function unpackNotIterableMessage(value) {
return `cannot unpack non-iterable ${pyType(value)} object`;
}
function methodArgCountMessage(qualifiedName, count) {
return `${qualifiedName}() takes exactly one argument (${count} given)`;
}
Object.assign($out, { SLICE_INDEX_TYPE_MESSAGE, SLICE_STEP_ZERO_MESSAGE, RANGE_TOO_FEW_ARGS_MESSAGE, SUM_TOO_FEW_ARGS_MESSAGE, EXTENDED_SLICE_NOT_ITERABLE_MESSAGE });
},
'src/py/value-types.js': ($out, $need, $part, $here) => {
Object.assign($out, { pyRangeItem, pyRangeValues, pyType, pyTruthy, hashKey });
const { PyError } = $need('src/py/errors.js');
const NONE = Object.freeze({ pyNone:true });
class PyTuple {
constructor(items) {
this.items = items;
}
}
function assignBounds(instance,bounds) {
instance.start = bounds.start;
instance.stop = bounds.stop;
instance.step = bounds.step;
}
class PySlice {
constructor(start,stop,step) {
assignBounds(this,{ start,stop,step });
}
}
class PyDict {
constructor() {
this.entries = new Map();
}
}
class PySet {
constructor() {
this.items = new Map();
}
}
class PyBuiltinFunction {
constructor(name) {
this.name = name;
}
}
function pyRangeLength(start,stop,step) {
if (step > 0) return stop > start ? Math.ceil((stop - start) / step) :0;
return stop < start ? Math.ceil((start - stop) / -step) :0;
}
class PyRange {
constructor(start,stop,step) {
assignBounds(this,{ start,stop,step });
this.length = pyRangeLength(start,stop,step);
}
}
function pyRangeItem(range,at) {
return range.start + at * range.step;
}
function pyRangeValues(range) {
const values = [];
for (let at = 0; at < range.length; at += 1) values.push(pyRangeItem(range,at));
return values;
}
const TYPE_NAME = Symbol('type');
Object.entries({
tuple:PyTuple,dict:PyDict,set:PySet,slice:PySlice,range:PyRange,builtin_function_or_method:PyBuiltinFunction,
}).forEach(([name,type]) => { type.prototype[TYPE_NAME] = name; });
const PRIMITIVE_TYPE_NAMES = { boolean:'bool',number:'int',string:'str' };
function pyType(value) {
const primitive = PRIMITIVE_TYPE_NAMES[typeof value];
if (primitive) return primitive;
if (Array.isArray(value)) return 'list';
if (value === NONE) return 'NoneType';
const name = value && value[TYPE_NAME];
if (!name) throw new PyError('TypeError');
return name;
}
const TRUTHY_CHECKS = {
NoneType:() => false,
bool:(value) => value,
int:(value) => value !== 0,
str:(value) => value.length > 0,
list:(value) => value.length > 0,
tuple:(value) => value.items.length > 0,
dict:(value) => value.entries.size > 0,
set:(value) => value.items.size > 0,
slice:() => true,
range:(value) => value.length > 0,
builtin_function_or_method:() => true,
};
function pyTruthy(value) {
if (typeof value === 'boolean') return value;
return TRUTHY_CHECKS[pyType(value)](value);
}
const HASH_BUILDERS = {
NoneType:() => 'N',
bool:(value) => (value ? 1 : 0),
int:(value) => value,
str:(value) => `s:${value}`,
tuple:(value) => `t:${value.items.map(hashKey).join(',')}`,
slice:(value) => `l:${hashKey(value.start)}:${hashKey(value.stop)}:${hashKey(value.step)}`,
builtin_function_or_method:(value) => `b:${value.name}`,
};
function hashKey(value) {
const jsType = typeof value;
if (jsType === 'number') return value;
if (jsType === 'boolean') return value ? 1 :0;
const type = pyType(value);
const build = HASH_BUILDERS[type];
if (!build) throw new PyError('TypeError',`unhashable type: '${type}'`);
return build(value);
}
Object.assign($out, { NONE, PyTuple, PySlice, PyDict, PySet, PyRange, PyBuiltinFunction });
},
'src/py/errors.js': ($out, $need, $part, $here) => {
const ERROR_CLASSES = Object.freeze([
'TypeError','KeyError','IndexError','ValueError','AttributeError','NameError',
'UnboundLocalError','ZeroDivisionError','RuntimeError',
]);
class PyError extends Error {
constructor(pyClass,message) {
super(message ?? pyClass);
this.pyClass = pyClass;
this.pyMessage = message ?? null;
}
}
class TimeLimitExceeded extends Error {}
class PyReturn {
constructor(value) {
this.value = value;
}
}
Object.assign($out, { PyError, TimeLimitExceeded, PyReturn, ERROR_CLASSES });
},
'src/judge/source.js': ($out, $need, $part, $here) => {
Object.assign($out, { sourceOf });
const TAB = '    ';
function sourceOf(params, lines) {
const rows = lines.flatMap(({ depth, text }) => text.split('\n').map((row) => TAB.repeat(depth) + row));
return [`def solve(${params.join(', ')}):`, ...rows, ''].join('\n');
}
},
'src/logic/moves.js': ($out, $need, $part, $here) => {
Object.assign($out, { movesOf });
const lineWith = ({ lines }, plate) => lines.find((line) => line.plate === plate);
function movesOf(before, after) {
const goes = before.lines.filter(({ plate }) => plate && !lineWith(after, plate));
const comes = after.lines.filter(({ id, plate }) => plate && lineWith(before, plate)?.id !== id);
return [
...goes.map(({ id, plate, text }) => ({ from: id, to: plate, text })),
...comes.map(({ id, plate, text }) => ({ from: lineWith(before, plate)?.id ?? plate, to: id, text })),
];
}
},
'src/logic/mistake.js': ($out, $need, $part, $here) => {
Object.assign($out, { mistakeOf });
const { reasonOf, rightText } = $need('src/logic/plates.js');
const { textAt } = $need('src/logic/slots.js');
const EARLY = 'Each line is right, but another one must stand before this one.';
function wrongAt({ problem, slots, plates }, index, text) {
if (text === rightText(problem, index)) return null;
const { why, slot: imitated } = plates[slots[index].plate] ?? {};
if (why) return { slot: imitated, text, why };
const isMoved = [...problem.slots.keys()].some((one) => rightText(problem, one) === text);
return isMoved && !reasonOf(problem, index, text) ? null : wrongFor(problem, index, text);
}
function wrongFor(problem, index, text) {
const slot = [index, ...problem.slots.keys()].find((one) => reasonOf(problem, one, text));
return slot === undefined ? null : { slot, text, why: reasonOf(problem, slot, text) };
}
function orderOf(work) {
const free = new Set(work.slots.keys());
const take = (index) => free.delete(index) && index;
const isRightAt = (slot, index) => rightText(work.problem, slot) === textAt(work, index);
const own = work.slots.map((slot, index) => (isRightAt(index, index) ? take(index) : null));
return own.map((slot, index) => slot ?? take([...free].find((one) => isRightAt(one, index))));
}
function mistakeOf(work) {
const wrong = work.slots.map((slot, index) => wrongAt(work, index, textAt(work, index)));
const order = orderOf(work);
const extra = order.indexOf(false);
return wrong.find(Boolean) ?? (extra < 0 ? { order, why: EARLY } : wrongFor(work.problem, extra, textAt(work, extra)));
}
},
'src/lock/skill-page.js': ($out, $need, $part, $here) => {
Object.assign($out, { createSkillPage });
const { KERNEL } = $need('src/core/levels.js');
const { ALONE, hasResult, levelOf, LIMITS, MISS_RULE } = $need('src/logic/result.js');
const { skillRows } = $need('src/logic/skill-rows.js');
const { buildUntested, ECHO_BUTTON, ECHO_GOAL } = $need('src/lock/result-page.js');
const { make, makeButton, mark } = $need('src/lock/screen/dom.js');
const { buildFrame, setActions, tell } = $need('src/lock/screen/frame.js');
const { familyColour } = $need('src/lock/screen/result.js');
const { buildZone } = $need('src/lock/screen/zone.js');
const NOTES = [
'One column is one problem. Each bar in it is a star. A diamond is an echo.',
'SKILL counts your first solve of each problem. A room shows its pattern by its colour. Only an echo asks you to find it.',
'ALONE = 3 of your last 4 with all 3 stars, one of them an echo: right plan, every line yours, all tests passed at the first run.',
MISS_RULE,
LIMITS,
];
const QUESTION = 'RESET ALL PROGRESS?';
const LOSSES = 'This erases your solved locks, your stars, your powers and your skill record. It cannot come back. Your sound choice stays.';
const ASK_ID = 'skill-ask-text';
const problemUrl = (slug) => `https://leetcode.com/problems/${slug}/`;
function buildPin(doc, { stars, isEcho }) {
const pin = make(doc, 'span', { className: 'skill-pin', attrs: { 'data-stars': stars } });
pin.style.setProperty('--stars', stars);
mark(pin, 'data-echo', isEcho);
return pin;
}
function buildCells(doc, { name, state, sentence, tip, pins, next }) {
const looks = pins.map((pin) => buildPin(doc, pin));
const advice = tip ? [make(doc, 'span', { className: 'skill-tip', text: tip })] : [];
return [
make(doc, 'span', { className: 'skill-name', text: name }), make(doc, 'span', { className: 'skill-state', text: state }),
make(doc, 'span', { className: 'skill-pins', attrs: { 'aria-hidden': 'true' }, children: looks }),
make(doc, 'span', { className: 'skill-text', text: sentence }), ...advice,
make(doc, 'span', { className: next.goal || next.slug ? 'skill-next' : 'skill-hint', text: next.text })];
}
function buildRow(doc, { row, index, record }) {
const level = levelOf(row.state);
const zone = { id: row.id, lock: row.lock, level, isFree: row.state === ALONE, record };
const look = { className: 'skill-row zone', attrs: { 'data-level': level }, children: buildZone(doc, zone, buildCells(doc, row)) };
if (row.next.goal) return makeButton(doc, `goal-${index}`, look);
if (!row.next.slug) return make(doc, 'div', look);
return make(doc, 'a', { ...look, attrs: { ...look.attrs, href: problemUrl(row.next.slug), target: '_blank', rel: 'noopener' } });
}
function paint({ doc, body }, { rows, families, record }) {
const nodes = rows.map((row, index) => {
const node = buildRow(doc, { row, index, record });
node.style.setProperty('--tint', familyColour(row.id));
return node;
});
const foot = make(doc, 'div', { className: 'skill-foot', children: NOTES.map((text) => make(doc, 'p', { text })) });
const button = makeButton(doc, 'reset-ask', { className: 'skill-reset-button', text: 'RESET PROGRESS' });
const reset = make(doc, 'div', { className: 'skill-reset', children: [button] });
body.replaceChildren(make(doc, 'div', { className: 'skill-rows zones', children: nodes }), buildUntested(doc, families), foot, reset);
}
const buttonOf = ({ body, actions }, act) => (body.querySelector(`[data-act="${act}"]`) ?? actions.querySelector(`[data-act="${act}"]`));
function ask(parts) {
const { doc, body } = parts;
body.replaceChildren(make(doc, 'div', { className: 'skill-ask', children: [make(doc, 'p', { className: 'skill-ask-text', text: LOSSES, attrs: { id: ASK_ID } })] }));
setActions(parts, [{ act: 'reset-keep', text: 'KEEP', isMain: true }, { act: 'reset-go', text: 'RESET' }]);
tell(parts, { text: QUESTION, mood: 'bad' });
const keep = buttonOf(parts, 'reset-keep');
keep.setAttribute('aria-describedby', ASK_ID);
keep.focus({ preventScroll: true });
}
function actionsOf({ isWon, record: { echo } }) {
const result = { act: 'result', text: 'YOUR RESULT', isMain: !echo };
return [...(isWon ? [result] : []), ...(echo ? [ECHO_BUTTON] : [])];
}
function showRows(parts, view) {
paint(parts, view);
setActions(parts, actionsOf(view));
tell(parts, { text: '' });
}
function returnToButton(parts) {
const button = buttonOf(parts, 'reset-ask');
button.focus({ preventScroll: true });
button.scrollIntoView({ block: 'nearest' });
}
function createReset(parts, view, calls) {
const state = { isAsking: false, isReset: false };
function keep() {
state.isAsking = false;
showRows(parts, view);
returnToButton(parts);
}
const acts = {
'reset-ask'() {
state.isAsking = true;
ask(parts);
},
'reset-keep': keep,
'reset-go'() {
if (state.isReset) return;
state.isReset = true;
calls.reset();
},
};
return { state, keep, acts };
}
function press({ view, reset, calls }, act) {
if (Object.hasOwn(reset.acts, act)) {
reset.acts[act]();
return;
}
const goal = view.rows[Number(act.split('-')[1])]?.next.goal;
if (goal && !reset.state.isAsking) calls.left(goal);
}
function createSkillPage({ host, visit, calls, go }) {
const title = make(host.win.document, 'h2', { className: 'lock-name', text: 'SKILL' });
const parts = buildFrame(host, { name: 'Skill', middle: title, id: KERNEL.id });
const { problems, families } = host.content;
const view = { rows: skillRows({ record: visit.record, problems, families }), families, record: visit.record, isWon: hasResult(visit.record) };
const reset = createReset(parts, view, calls);
const ways = { result: () => go({ kind: 'result' }), echo: () => calls.left(ECHO_GOAL) };
parts.root.dataset.step = 'skill';
return {
root: parts.root,
enter() {
showRows(parts, view);
parts.tray.focus({ preventScroll: true });
calls.track('skill_open', {});
},
press: (act) => (Object.hasOwn(ways, act) ? ways[act]() : press({ view, reset, calls }, act)),
leave: () => (reset.state.isAsking ? reset.keep() : calls.left(null)),
stop() {},
};
}
},
'src/lock/screen/zone.js': ($out, $need, $part, $here) => {
Object.assign($out, { groundOf, buildZone });
const { FAMILIES } = $need('src/core/families.js');
const { ZONES } = $need('src/world/zones.js');
const { createDuel } = $need('src/lock/duel.js');
const { make } = $need('src/lock/screen/dom.js');
const { paintingOf } = $need('src/lock/screen/place.js');
const BODY = { width: 280, height: 260 };
const SCENE = { wide: 2, hero: 0, ghost: 0.54 };
const PERCENT = 100;
const percent = (share) => `${share * PERCENT}%`;
const placeOf = (familyId) => ZONES[FAMILIES.findIndex(({ id }) => id === familyId)];
function groundOf(familyId, level) {
const { awake, asleep, crop } = placeOf(familyId);
return { url: paintingOf(level > 1 ? awake : asleep), crop };
}
function buildGround(doc, { id, level }) {
const { url, crop } = groundOf(id, level);
const node = make(doc, 'i', { className: 'zone-ground' });
node.style.setProperty('background-image', `url("${url}")`);
node.style.setProperty('background-position', crop.map(percent).join(' '));
return node;
}
function drawBody(ctx, { lock, isFree, record }, size) {
const duel = createDuel({ id: lock, isSolved: isFree, isHaunted: !isFree, calm: true, record });
duel.settle();
const width = size.width * SCENE.wide;
ctx.save();
ctx.translate(-width * (isFree ? SCENE.hero : SCENE.ghost), 0);
duel.draw(ctx, { width, height: size.height });
ctx.restore();
}
function buildZone(doc, topic, words) {
const body = make(doc, 'canvas', { className: 'zone-body', attrs: { ...BODY, 'aria-hidden': 'true' } });
drawBody(body.getContext('2d'), topic, BODY);
return [buildGround(doc, topic), body, make(doc, 'span', { className: 'zone-words', children: words })];
}
},
'src/lock/result-page.js': ($out, $need, $part, $here) => {
Object.assign($out, { buildUntested, createResultPage });
const { KERNEL } = $need('src/core/levels.js');
const { ALONE, LIMITS, MISS_RULE, reachOf, resultOf, UNTESTED } = $need('src/logic/result.js');
const { make, mark } = $need('src/lock/screen/dom.js');
const { buildFrame, setActions, tell } = $need('src/lock/screen/frame.js');
const { familyColour } = $need('src/lock/screen/result.js');
const { buildZone } = $need('src/lock/screen/zone.js');
const { createPicture } = $need('src/lock/share/index.js');
const ALONE_RULE = 'ALONE = without help: right plan first, every line yours, all tests at the first run, in 3 of your last 4 problems, one of them an echo.';
const ECHO_BUTTON = { act: 'echo', text: 'TAKE THE ECHO', isMain: true };
const ECHO_GOAL = { kind: 'echo' };
function buildTopic(doc, { id, lock, level, name, state, sentence, test, next }, record) {
const words = [
make(doc, 'b', { className: 'result-name', text: name }), make(doc, 'span', { className: 'result-state', text: state }),
make(doc, 'span', { className: 'result-text', text: `${sentence} ${test}` }), make(doc, 'span', { className: 'result-next', text: `Next: ${next}` })];
const children = buildZone(doc, { id, lock, level, isFree: state === ALONE, record }, words);
const node = make(doc, 'li', { className: 'result-topic zone', attrs: { 'data-level': level }, children });
node.style.setProperty('--tint', familyColour(id));
return node;
}
function buildUntested(doc, families) {
const names = UNTESTED.map((name) => make(doc, 'li', { className: 'result-missing', text: name }));
return make(doc, 'div', { className: 'result-untested', children: [
make(doc, 'p', { text: `This game has ${reachOf(families)}. It says nothing about these:` }), make(doc, 'ul', { children: names })] });
}
function paint({ doc, body }, { result, families, picture, record }) {
const topics = result.topics.map((topic) => buildTopic(doc, topic, record));
const sums = `${result.locks} problems solved. ${result.stars} of ${result.most} stars. ${result.tests}. Last lock: ${result.last}`;
const verdict = make(doc, 'p', { className: 'result-title', text: result.title.join(' ') });
body.replaceChildren(
verdict, make(doc, 'ul', { className: 'result-topics zones', children: topics }),
make(doc, 'p', { className: 'result-sums', text: sums }), make(doc, 'p', { className: 'result-rule', text: `${ALONE_RULE} ${MISS_RULE}` }), picture.node,
buildUntested(doc, families), make(doc, 'div', { className: 'skill-foot', children: [make(doc, 'p', { text: LIMITS })] }));
}
function buildParts(host) {
const title = make(host.win.document, 'h2', { className: 'lock-name', text: 'YOUR RESULT' });
const parts = buildFrame(host, { name: 'Your result', middle: title, id: KERNEL.id });
parts.root.dataset.step = 'end';
mark(parts.root, 'data-awake', true);
return parts;
}
function enter(parts, view) {
tell(parts, { text: 'KERNEL OVERFLOWED', mood: 'good' });
paint(parts, view);
const onward = view.record.echo ? ECHO_BUTTON : { act: 'keep', text: 'KEEP PLAYING', isMain: true };
setActions(parts, [{ act: 'picture', text: view.picture.isShared ? 'SHARE PICTURE' : 'SAVE PICTURE' }, onward]);
parts.tray.focus({ preventScroll: true });
}
function createResultPage({ host, visit: { record }, calls }) {
const { problems, families } = host.content;
const result = resultOf({ record, families, problems });
const view = { result, families, record, picture: createPicture(host.win, { result, record }) };
const parts = buildParts(host);
const leave = () => calls.left(null);
const send = () => {
view.picture.send();
calls.track('result_picture', {});
};
const presses = { picture: send, keep: leave, echo: () => calls.left(ECHO_GOAL) };
return {
root: parts.root,
enter() {
enter(parts, view);
calls.track('result_open', {});
},
press: (act) => presses[act]?.(),
leave,
stop() {},
};
}
Object.assign($out, { ECHO_BUTTON, ECHO_GOAL });
},
'src/lock/share/index.js': ($out, $need, $part, $here) => {
Object.assign($out, { createPicture });
const { hasMouse } = $need('src/view/device.js');
const { make } = $need('src/lock/screen/dom.js');
const { paintingUrl } = $need('src/lock/screen/place.js');
const { groundOf } = $need('src/lock/screen/zone.js');
const { drawPicture, SIDE } = $need('src/lock/share/picture.js');
const FILE = { name: 'hack-overflow.png', type: 'image/png' };
const KEPT_MS = 60000;
const addressOf = ({ location }) => `${location.origin}${location.pathname}`;
const shortAddress = (win) => addressOf(win).replace(/^\w+:\/\//, '').replace(/\/(index\.html)?$/, '');
function loadPainting(win, url) {
return new Promise((resolve) => {
const image = new win.Image();
image.onload = () => resolve(image);
image.onerror = () => resolve(null);
image.src = url;
});
}
async function loadPlaces(win, { topics }) {
const zones = topics.map(({ id, level }) => groundOf(id, level));
const [machine, ...paintings] = await Promise.all([paintingUrl(), ...zones.map(({ url }) => url)].map((url) => loadPainting(win, url)));
return { machine, grounds: zones.map(({ crop }, index) => ({ crop, painting: paintings[index] })) };
}
const toFile = (win, canvas) => new Promise((resolve) => {
canvas.toBlob((blob) => resolve(blob && new win.File([blob], FILE.name, { type: FILE.type })), FILE.type);
});
const canShare = ({ navigator }, file) => Boolean(navigator.canShare?.({ files: [file] }));
function save({ URL: urls, document: doc, setTimeout: later }, file) {
const href = urls.createObjectURL(file);
const link = make(doc, 'a', { attrs: { href, download: FILE.name } });
link.click();
later(() => urls.revokeObjectURL(href), KEPT_MS);
}
async function share(win, { file, title }) {
try {
await win.navigator.share({ files: [file], title: 'HACK://OVERFLOW', text: `${title}. ${addressOf(win)}` });
} catch (error) {
if (error.name !== 'AbortError') save(win, file);
}
}
function createPicture(win, { result, record }) {
const title = result.title.join(' ');
const label = `Picture of your result: ${title}`;
const canvas = make(win.document, 'canvas', { className: 'result-picture', attrs: { width: SIDE, height: SIDE, role: 'img', 'aria-label': label } });
const paint = (painting, grounds = []) => (
drawPicture(canvas.getContext('2d'), { result, record, painting, grounds, address: shortAddress(win) }));
let file = null;
paint(null);
const ready = loadPlaces(win, result).then(async ({ machine, grounds }) => {
paint(machine, grounds);
file = await toFile(win, canvas);
});
const isShared = Boolean(win.navigator.share) && !hasMouse(win);
return {
node: canvas, isShared, ready,
send() {
if (!file) return;
if (isShared && canShare(win, file)) share(win, { file, title });
else save(win, file);
},
};
}
},
'src/lock/share/picture.js': ($out, $need, $part, $here) => {
Object.assign($out, { drawPicture });
const { KERNEL } = $need('src/core/levels.js');
const { ALONE } = $need('src/logic/result.js');
const { COLOURS, FONT } = $need('src/view/palette.js');
const { createDuel } = $need('src/lock/duel.js');
const { familyColour } = $need('src/lock/screen/result.js');
const SIDE = 1080;
const EDGE = 64;
const WIDE = SIDE - 2 * EDGE;
const SHADE = { words: 0.8, foot: 0.45, from: 0.62 };
const HEAD = { game: { size: 48, y: 88 }, title: { size: 100, y: 190, high: 92 }, rule: { size: 35, y: 326, high: 34 } };
const ZONE = { top: 414, high: 84, lean: 14, seam: 6, size: 52, line: 62, ground: 52, pad: 14, back: 'rgba(7,11,20,0.84)' };
const DIM = { alone: 0, other: 0.45 };
const FOOT = { top: 888, high: 50, size: 44, address: { size: 38, y: 1040 } };
const HERO = { x: 658, y: 700, wide: 580, high: 320 };
const MIDDLE = [1 / 2, 1 / 2];
const RULE = [
'ALONE = right plan first, every line placed, no help, first run,',
'in 3 of the last 4 problems, one with its pattern not named.',
'The lines were given, not typed. This is not an interview rating.',
];
function write(ctx, text, { x, y, size, colour, isRight = false }) {
ctx.font = `${size}px ${FONT}`;
ctx.textAlign = isRight ? 'right' : 'left';
ctx.textBaseline = 'alphabetic';
ctx.fillStyle = colour;
ctx.fillText(text, x, y);
}
const writeRows = (ctx, rows, { y, high, ...look }) => rows.forEach((text, index) => write(ctx, text, { ...look, x: EDGE, y: y + index * high }));
function drawPainting(ctx, painting, { top, high, crop: [across, down] }) {
const { width, height } = painting;
const scale = Math.max(SIDE / width, high / height);
ctx.drawImage(painting, (SIDE - width * scale) * across, top + (high - height * scale) * down, width * scale, height * scale);
}
function drawPlace(ctx, painting) {
ctx.fillStyle = COLOURS.bg;
ctx.fillRect(0, 0, SIDE, SIDE);
if (!painting) return;
drawPainting(ctx, painting, { top: 0, high: SIDE, crop: MIDDLE });
const shade = ctx.createLinearGradient(0, 0, 0, SIDE);
shade.addColorStop(0, `rgba(7,11,20,${SHADE.words})`);
shade.addColorStop(SHADE.from, `rgba(7,11,20,${SHADE.words})`);
shade.addColorStop(1, `rgba(7,11,20,${SHADE.foot})`);
ctx.fillStyle = shade;
ctx.fillRect(0, 0, SIDE, SIDE);
}
function traceZone(ctx, index) {
const top = ZONE.top + index * ZONE.high;
const [left, right] = index % 2 ? [ZONE.lean, 0] : [0, ZONE.lean];
const end = top + ZONE.high - ZONE.seam;
ctx.beginPath();
ctx.moveTo(0, top + left);
ctx.lineTo(SIDE, top + right);
ctx.lineTo(SIDE, end + right);
ctx.lineTo(0, end + left);
ctx.closePath();
}
function drawGround(ctx, { ground, isAlone }, index) {
const box = { top: ZONE.top + index * ZONE.high, high: ZONE.high + ZONE.lean };
ctx.save();
traceZone(ctx, index);
ctx.clip();
ctx.fillStyle = COLOURS.edge;
ctx.fillRect(0, box.top, SIDE, box.high);
if (ground?.painting) drawPainting(ctx, ground.painting, { ...box, crop: ground.crop });
ctx.fillStyle = `rgba(7,11,20,${isAlone ? DIM.alone : DIM.other})`;
ctx.fillRect(0, box.top, SIDE, box.high);
ctx.restore();
}
function writeSign(ctx, text, look) {
ctx.font = `${look.size}px ${FONT}`;
const wide = ctx.measureText(text).width + 2 * ZONE.pad;
ctx.fillStyle = ZONE.back;
ctx.fillRect(look.isRight ? look.x + ZONE.pad - wide : look.x - ZONE.pad, look.y + ZONE.pad - ZONE.ground, wide, ZONE.ground);
write(ctx, text, look);
}
function drawTopic(ctx, { topic: { id, name, state }, ground }, index) {
const tint = familyColour(id);
const isAlone = state === ALONE;
const line = { y: ZONE.top + index * ZONE.high + ZONE.line, size: ZONE.size };
drawGround(ctx, { ground, isAlone }, index);
writeSign(ctx, name, { ...line, x: EDGE, colour: tint });
writeSign(ctx, state, { ...line, x: SIDE - EDGE, colour: isAlone ? tint : COLOURS.ink, isRight: true });
}
function drawHero(ctx, record) {
const duel = createDuel({ id: KERNEL.id, isSolved: true, calm: true, record });
duel.settle();
ctx.save();
ctx.translate(HERO.x, HERO.y);
duel.draw(ctx, { width: HERO.wide, height: HERO.high });
ctx.restore();
}
const footOf = ({ locks, stars, most, tests, reach }) => [`${locks} problems, ${stars} of ${most} stars`, tests, `the game has ${reach}`];
function drawHead(ctx, result) {
const { game, rule, title } = HEAD;
write(ctx, 'HACK://OVERFLOW', { x: EDGE, ...game, colour: COLOURS.ink });
write(ctx, 'my LeetCode result', { x: SIDE - EDGE, ...game, colour: COLOURS.pale, isRight: true });
writeRows(ctx, result.title, { ...title, colour: COLOURS.teal });
writeRows(ctx, RULE, { ...rule, colour: COLOURS.pale });
}
function drawPicture(ctx, { result, record, painting, grounds, address }) {
drawPlace(ctx, painting);
drawHead(ctx, result);
result.topics.forEach((topic, index) => drawTopic(ctx, { topic, ground: grounds[index] }, index));
drawHero(ctx, record);
writeRows(ctx, footOf(result), { y: FOOT.top, high: FOOT.high, size: FOOT.size, colour: COLOURS.ink });
write(ctx, address, { x: EDGE, ...FOOT.address, colour: COLOURS.teal });
}
Object.assign($out, { SIDE });
},
'src/logic/result.js': ($out, $need, $part, $here) => {
Object.assign($out, { levelOf, resultOf });
const { isGated } = $need('src/core/gate.js');
const { KERNEL } = $need('src/core/levels.js');
const { countStars } = $need('src/core/skill.js');
const { skillRows } = $need('src/logic/skill-rows.js');
const ALL_STARS = 3;
const ALONE = 'ALONE';
const TOP_LEVEL = 3;
function levelOf(state) {
if (state === ALONE) return TOP_LEVEL;
if (state === 'GROWING' || state === 'NOT PROVEN') return 2;
return state === 'STARTED' || state === 'TEST MISSED' || state.startsWith('WEAK') ? 1 : 0;
}
const UNTESTED = [
'linked lists', 'trees', 'tries', 'heaps', 'backtracking', 'graphs', 'shortest paths', 'dynamic programming in 1-D',
'dynamic programming in 2-D', 'greedy', 'intervals', 'math and geometry', 'bit manipulation',
];
const reachOf = (families) => `${families.length} of ${families.length + UNTESTED.length} LeetCode topics`;
const LIMITS = 'Not tested here: code from an empty page, your own tests, your explanation. This is not an interview rating.';
const MISS_RULE = 'A missed skill test counts as a problem without stars. The best word of its topic is TEST MISSED until you pass a skill test of that topic.';
const hasResult = ({ ended, tests }) => ended || Boolean(tests[KERNEL.id]?.isPassed);
const sum = (numbers) => numbers.reduce((total, number) => total + number, 0);
const starsIn = ({ locks }, ids) => sum(ids.map((id) => countStars(locks[id]?.best)));
function testOf({ tests }, id) {
const test = tests[id];
if (!test?.isPassed) return { isFirstTry: false, words: test?.misses > 0 ? 'Skill test not passed yet.' : 'No skill test taken.' };
if (test.misses === 0) return { isFirstTry: true, words: 'Skill test passed at the first try.' };
return { isFirstTry: false, words: `Skill test passed after ${test.misses} ${test.misses === 1 ? 'miss' : 'misses'}.` };
}
function titleOf(alone, all) {
if (alone === 0) return ['LEETCODE TOPICS FROM', 'GIVEN LINES: NONE YET'];
return [`I SOLVE ${alone} OF ${all} LEETCODE`, 'TOPICS FROM GIVEN LINES'];
}
function resultOf(world) {
const { record, families } = world;
const rows = skillRows(world);
const checks = families.map(({ locks }) => testOf(record, locks.find(isGated)));
const topics = families.map(({ id, name }, index) => ({
id, name, lock: rows[index].lock, state: rows[index].state, level: levelOf(rows[index].state), sentence: rows[index].sentence, test: checks[index].words,
next: rows[index].next.text,
}));
const ids = families.flatMap(({ locks }) => locks);
const last = testOf(record, KERNEL.id);
const tests = [...checks, last];
return {
title: titleOf(topics.filter(({ state }) => state === ALONE).length, topics.length), topics, last: last.words, reach: reachOf(families),
locks: Object.keys(record.locks).length, stars: starsIn(record, ids), most: ids.length * ALL_STARS,
tests: `${tests.filter(({ isFirstTry }) => isFirstTry).length} of ${tests.length} skill tests at the first try`,
};
}
Object.assign($out, { ALONE, TOP_LEVEL, UNTESTED, reachOf, LIMITS, MISS_RULE, hasResult });
},
'src/logic/skill-rows.js': ($out, $need, $part, $here) => {
Object.assign($out, { skillRows });
const { finalWaits, isOfBoss } = $need('src/core/gate.js');
const { KERNEL, openRooms } = $need('src/core/levels.js');
const { countStars, starsOf } = $need('src/core/skill.js');
const { testLooks } = $need('src/core/test-looks.js');
const ALL_STARS = 3;
const ALONE_WINDOW = 4;
const ALONE_NEEDS = 3;
const WEAK_WINDOW = 7;
const CODE_PART = 'THE CODE';
const NOT_PROVEN = 'NOT PROVEN';
const TEST_MISSED = 'TEST MISSED';
const SIGNS = {
hash: 'Look for: was this value here before, or how often?',
'two-pointers': 'Look for: a sorted list, or two ends that move in.',
stack: 'Look for: the newest open thing is settled first.',
'binary-search': 'Look for: one look lets you drop half.',
window: 'Look for: the longest or shortest part side by side.',
};
const PRACTISE = 'Practise first: open a solved lock again. It gives no line.';
const count = (items, test) => items.filter(test).length;
const isSolved = (record, id) => Object.hasOwn(record.locks, id);
const starsIn = (look) => (look.isMiss ? 0 : countStars(look));
const hasAll = (look) => starsIn(look) === ALL_STARS;
const isPlanMiss = (look) => (look.isMiss ? look.plan === false : !starsOf(look).plan);
const isCodeMiss = (look) => (look.isMiss ? look.plan === true : !starsOf(look).breach);
function looksOf({ id: familyId, locks, echoes }, record) {
const tested = testLooks(record, familyId).map((look) => ({ ...look, isEcho: false }));
const isDouble = (id) => tested.some((look) => look.hasClosed && look.problem === id);
const found = [...locks, ...echoes].map((id) => ({ ...record.looks[id], id, rank: 0, isEcho: echoes.includes(id) && !isOfBoss(record, id) }))
.filter((look) => look.n > 0 && !isDouble(look.id));
return [...found, ...tested].sort((one, two) => one.n - two.n || one.rank - two.rank);
}
function weakWords(looks, { familyId, again }) {
const last = looks.slice(-WEAK_WINDOW);
const most = last.length / 2;
const plan = count(last, isPlanMiss);
const isPlan = plan > most;
const isCode = count(last, isCodeMiss) > most;
if (!isPlan && !isCode) return null;
const parts = [...(isPlan ? [['a wrong plan first', plan]] : []), ...(isCode ? codeMisses(last) : [])];
const said = parts.filter(([, misses]) => misses > 0).map(([words, misses]) => `${words} in ${misses}`);
const sentence = `Of your last ${last.length}: ${said.join(', ')}.`;
return { state: `WEAK: ${weakPart(isPlan, isCode)}`, sentence, tip: isPlan ? SIGNS[familyId] : again && PRACTISE };
}
const codeMisses = (last) => [
['a run failed', count(last, (look) => (look.isMiss ? isCodeMiss(look) : look.tries > 1))], ['HELP', count(last, ({ help }) => help > 0)]];
function weakPart(isPlan, isCode) {
if (isPlan && isCode) return 'PLAN AND CODE';
return isPlan ? 'THE PLAN' : CODE_PART;
}
const openTest = (looks) => looks.find(({ openAt }) => openAt)?.openAt;
const staysMissed = (looks, record) => openTest(looks) === KERNEL.id && !finalWaits(record);
const STAYS_MISSED = ' The game has ended, so this missed test stays open.';
function missNote(last) {
const misses = count(last, ({ isMiss }) => isMiss);
if (misses === 0) return '';
return misses === 1 ? ' One is a missed skill test.' : ` ${misses} are missed skill tests.`;
}
function echoNote(looks, strong) {
if (!looks.some(({ isEcho }) => isEcho)) return ' No echo yet.';
return strong >= ALONE_NEEDS ? ' No echo among them.' : '';
}
function strengthWords(looks, family) {
const last = looks.slice(-ALONE_WINDOW);
const strong = last.filter(hasAll);
const echoes = count(strong, ({ isEcho }) => isEcho);
const isOpen = Boolean(openTest(looks));
const words = `${strong.length} of your last ${last.length} with 3 stars`;
if (strong.length >= ALONE_NEEDS && echoes > 0 && !isOpen) {
return { state: 'ALONE', sentence: `${words}, ${echoes === 1 ? 'one of them an echo' : `${echoes} of them echoes`}.` };
}
const [echo, miss] = [echoNote(looks, strong.length), missNote(last)];
if (strong.length >= ALONE_NEEDS && !isOpen) return { state: NOT_PROVEN, sentence: `${words}.${echo}${miss}` };
const sentence = `${words}.${miss || echo}`;
return weakWords(looks, family) ?? { state: isOpen ? TEST_MISSED : 'GROWING', sentence };
}
function stateWords(looks, { familyId, again, opened }) {
if (looks.length > 1) return strengthWords(looks, { familyId, again });
if (looks.length === 1) return { state: 'STARTED', sentence: 'One problem. Too early to say.' };
if (opened === 0) return { state: 'NOT SEEN', sentence: 'No problem seen yet.' };
return { state: 'OPENED', sentence: `${opened} opened in the old version. That shows no skill yet.` };
}
const stepTo = (text, goal) => ({ text, goal, slug: null });
function roomStep({ locks }, { record }) {
const open = openRooms(Object.keys(record.locks));
const id = locks.find((lock) => open.includes(lock) && !isSolved(record, lock));
const place = locks.some((lock) => isSolved(record, lock)) ? 'next' : 'first';
return id && stepTo(`Open the ${place} room.`, { kind: 'room', id });
}
function proofStep(family, world) {
const looks = looksOf(family, world.record);
if (staysMissed(looks, world.record)) return null;
const missed = openTest(looks);
if (missed) return stepTo(missed === KERNEL.id ? 'Pass the last lock.' : 'Pass its skill test.', { kind: 'room', id: missed });
if (world.record.echo) return stepTo('Only an echo proves it.', null);
const room = roomStep(family, world);
return room && { ...room, text: 'Open the next room. Then an echo comes.' };
}
function againStep({ locks }, { record, problems }) {
const solved = locks.filter((id) => isSolved(record, id)).map((id) => ({ id, stars: countStars(record.locks[id].best) }));
const [least] = solved.sort((one, two) => one.stars - two.stars);
if (!least || least.stars === ALL_STARS) return null;
return stepTo(`Open ${problems[least.id].number} again: ${least.stars} of 3 stars.`, { kind: 'room', id: least.id });
}
function outsideStep({ next: [{ number, title, slug }] }) {
return { text: `LeetCode ${number}. ${title}`, goal: null, slug };
}
const OWN_STEPS = {
ALONE: outsideStep,
[`WEAK: ${CODE_PART}`]: againStep,
[NOT_PROVEN]: proofStep,
[TEST_MISSED]: proofStep,
'NOT SEEN': (family, world) => roomStep(family, world) || stepTo('Its rooms open later.', null),
};
const nextStep = (state, family, world) => OWN_STEPS[state]?.(family, world) || roomStep(family, world)
|| againStep(family, world) || outsideStep(family);
function skillRows(world) {
return world.families.map((family) => {
const looks = looksOf(family, world.record);
const opened = count(family.locks, (id) => isSolved(world.record, id));
const again = againStep(family, world);
const words = { tip: null, ...stateWords(looks, { familyId: family.id, again, opened }) };
if (staysMissed(looks, world.record)) words.sentence += STAYS_MISSED;
const pins = looks.map((look) => ({ stars: starsIn(look), isEcho: look.isEcho }));
return { id: family.id, name: family.name, lock: family.locks[0], ...words, pins, next: nextStep(words.state, family, world) };
});
}
},
'src/core/test-looks.js': ($out, $need, $part, $here) => {
Object.assign($out, { testLooks });
const { FAMILIES } = $need('src/core/families.js');
const { GATE, lastPlace } = $need('src/core/gate.js');
const { KERNEL } = $need('src/core/levels.js');
const { isBorrowed } = $need('src/core/skill.js');
const [MISS_RANK, PASS_RANK] = [1, 2];
const isClosed = (look) => look?.n > 0;
const isOpen = ({ record, id, isOwn }, { isPassed, problem }) => (id === KERNEL.id ? !(isPassed && isOwn({ problem })) : !isPassed && !record.locks[id]);
function oldMiss(record, id, { problem, owes, isPassed }) {
if (!isPassed) return id !== KERNEL.id || owes ? { problem, plan: null, n: lastPlace(record) } : null;
const look = isBorrowed(id, problem) ? null : record.looks[problem];
return id !== KERNEL.id && isClosed(look) ? { problem, plan: null, n: look.n - 1 } : null;
}
function passOf(record, id, { problem, plan, tries, isPassed, passedAt }) {
const place = passedAt ?? record.looks[problem]?.n;
if (!isPassed || !place) return null;
return { problem, plan, tries, n: place, rung: GATE.testRung, help: 0, rank: PASS_RANK, hasClosed: !passedAt };
}
function entriesOf(record, [id, test], isOwn) {
if (test.misses === 0) return [];
const missLooks = (test.missLooks ?? [oldMiss(record, id, test)]).filter((miss) => miss && isOwn(miss));
if (missLooks.length === 0) return [];
const openAt = isOpen({ record, id, isOwn }, test) ? id : null;
const misses = missLooks.map((miss) => ({ ...miss, rank: MISS_RANK, isMiss: true, openAt }));
const pass = isOwn(test) ? passOf(record, id, test) : null;
return pass ? [...misses, pass] : misses;
}
function testLooks(record, familyId) {
const { locks, echoes } = FAMILIES.find(({ id }) => id === familyId);
const isOwn = ({ problem }) => locks.includes(problem) || echoes.includes(problem);
return Object.entries(record.tests ?? {}).flatMap((entry) => entriesOf(record, entry, isOwn));
}
},
'src/lock/card-page.js': ($out, $need, $part, $here) => {
Object.assign($out, { createCardPage });
const { FAMILIES } = $need('src/core/families.js');
const { countStars } = $need('src/core/skill.js');
const { cardStars } = $need('src/logic/star-rows.js');
const { startWork, viewOf } = $need('src/logic/work.js');
const { make, mark } = $need('src/lock/screen/dom.js');
const { buildFrame, setActions, tell } = $need('src/lock/screen/frame.js');
const { createPadlock } = $need('src/lock/screen/padlock.js');
const { buildStars, buildTitle, familyColour } = $need('src/lock/screen/result.js');
const { createScene } = $need('src/lock/screen/scene.js');
const { createTask } = $need('src/lock/screen/task.js');
const { workSetup } = $need('src/lock/visit.js');
const ALL_STARS = 3;
const MORE_STARS = 'Open the lock again to win more stars for the map. SKILL keeps your first solve.';
const ALL_WON = 'All 3 stars are yours. SKILL keeps your first solve.';
function buildParts(host, { id, record }, { problem, task }) {
const doc = host.win.document;
const padlock = createPadlock(doc, problem.tests.length + 1);
const shown = createTask(doc, task);
padlock.show({ state: 'open', passed: problem.tests.length + 1 });
shown.show({ plan: null });
const scene = createScene(host, { id, record, isSolved: true });
return { ...buildFrame(host, { name: 'Best solve', middle: padlock.node, id, left: [shown.node, scene.node] }), scene };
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
function createCardPage({ host, visit, calls, go }) {
const { problem, look, random } = workSetup({ ...visit, isAgain: true }, host.content);
const { task } = viewOf(startWork({ problem, look, random }));
const parts = buildParts(host, visit, { problem, task });
const presses = {
play: () => calls.left({ kind: 'play', id: visit.id }),
again: () => go({ kind: 'lock', isAgain: true }),
};
parts.root.dataset.step = 'card';
mark(parts.root, 'data-awake', true);
return {
root: parts.root,
enter() {
paint(parts, { problem, best: visit.record.locks[visit.id].best });
parts.scene.start();
parts.tray.focus({ preventScroll: true });
},
press: (act) => presses[act]?.(),
leave: () => calls.left(null),
stop: () => parts.scene.stop(),
};
}
},
'src/lock/judge-client.js': ($out, $need, $part, $here) => {
Object.assign($out, { createJudge });
const { anew, loadAgain } = $need('src/again.js');
const THREAD = new URL('../judge/worker.js', $here);
function startThread(address, ended) {
const worker = new Worker(address, { type: 'module' });
const waiting = new Map();
let calls = 0;
worker.addEventListener('message', ({ data: { call, ...answer } }) => {
waiting.get(call).resolve(answer);
waiting.delete(call);
});
worker.addEventListener('error', () => {
worker.terminate();
ended();
waiting.forEach(({ reject }) => reject(new Error('the judge stopped')));
});
return (work) => new Promise((resolve, reject) => {
calls += 1;
waiting.set(calls, { resolve, reject });
worker.postMessage({ call: calls, ...work });
});
}
function createJudge(win) {
let [ask, address] = [null, THREAD];
function warm() {
ask ??= startThread(address, () => { [ask, address] = [null, anew(THREAD)]; });
}
async function answerTo(work) {
const askThread = () => {
warm();
return ask(work);
};
const { error, ...answer } = await loadAgain(askThread, win);
if (error) throw new Error(error);
return answer;
}
const judge = async ({ params, compare, tests, max }, source) => (await answerTo({ problem: { params, compare, tests, max }, source })).verdict;
const lesson = async ({ params, compare, tests, slots }, { slot, text, order }) => (
(await answerTo({ problem: { params, compare, tests, slots }, mistake: { slot, text, order } })).lesson);
return { warm, judge, lesson };
}
},
'src/content.gen.js': ($out, $need, $part, $here) => {
$out.default = {"families":[{"id":"hash","name":"HASHING","meaning":"Count values, or look one up.","echoes":["lc205","lc560","lc525"],"locks":["lc217","lc1","lc242","lc128","lc347"],"next":[{"number":49,"title":"Group Anagrams","slug":"group-anagrams"},{"number":238,"title":"Product of Array Except Self","slug":"product-of-array-except-self"}]},{"id":"two-pointers","name":"TWO POINTERS","meaning":"Two places. Each moves only one way.","echoes":["lc283","lc75","lc881"],"locks":["lc125","lc167","lc680","lc11","lc42"],"next":[{"number":15,"title":"3Sum","slug":"3sum"},{"number":88,"title":"Merge Sorted Array","slug":"merge-sorted-array"}]},{"id":"stack","name":"STACK","meaning":"The last one in goes out first.","echoes":["lc1047","lc901","lc735"],"locks":["lc20","lc682","lc739","lc84"],"next":[{"number":155,"title":"Min Stack","slug":"min-stack"},{"number":150,"title":"Evaluate Reverse Polish Notation","slug":"evaluate-reverse-polish-notation"}]},{"id":"binary-search","name":"BINARY SEARCH","meaning":"Cut the range in half each time.","echoes":["lc69","lc34","lc1011"],"locks":["lc704","lc35","lc74","lc153","lc875"],"next":[{"number":33,"title":"Search in Rotated Sorted Array","slug":"search-in-rotated-sorted-array"},{"number":981,"title":"Time Based Key-Value Store","slug":"time-based-key-value-store"}]},{"id":"window","name":"SLIDING WINDOW","meaning":"A stretch. Both ends move forward.","echoes":["lc1456","lc1052","lc209"],"locks":["lc121","lc219","lc3","lc424","lc567"],"next":[{"number":76,"title":"Minimum Window Substring","slug":"minimum-window-substring"},{"number":239,"title":"Sliding Window Maximum","slug":"sliding-window-maximum"}]}],"problems":{"lc217":{"number":217,"name":"Contains Duplicate","family":"hash","statement":"Is there a number that is in nums two times or more? Return True or False.","size":"100,000 numbers","params":["nums"],"compare":"exact","plans":[["works","Remember each number and stop if one comes back.","One look back is quick, however long your memory is, so one walk is enough."],["slow","Compare every number with each of the later ones.","Right, but 100,000 different numbers need 5 billion compares."],["wrong","Check if a number is ever next to its copy.","[1, 2, 1] gives False, but 1 is there two times."]],"slots":[[1,"seen = set()",["seen = set(nums)","Every number is then known before the walk starts."]],[1,"for x in nums:",["for x in range(len(nums)):","x is then a position, not a number of the list."]],[2,"if x in seen:",["if x not in seen:","A number that is new is not a repeat."],["if x in nums:","Each x comes from nums, so the first one already passes."],["if x not in nums:","Each x comes from nums, so this never passes and a repeat is missed."]],[3,"return True",["return x","This gives the number itself, but the task asks for True or False."]],[2,"seen.add(x)"],[1,"return False",["return x in seen","The last number was just stored, so this is always True."]]],"key_slot":2,"time":"O(n): one look and one store for each number","space":"O(n): all numbers can be different","invariant":"seen holds all numbers before x, so x is a repeat exactly when it is in seen.","examples":[[[[4,7,2,7]],true],[[[3,1,2]],false]],"tests":[[[[4,7,2,7]],true],[[[3,1,2]],false],[[[1]],false],[[[5,5]],true],[[[0,-1,0]],true],[[[-2,-1]],false],[[[7,8,9,7]],true],[[[1,2,1]],true],[[[-2]],false],[[[-2,4,5]],false],[[[-4]],false],[[[6]],false]],"max":{"args":[{"gen":"range","start":0,"stop":100000}],"hash":184981848,"steps":500004}},"lc1":{"number":1,"name":"Two Sum","family":"hash","statement":"Find two different positions in nums whose values add up to target. Exactly one pair works. Return both positions in any order.","size":"10,000 values","params":["nums","target"],"compare":"pair_any_order","plans":[["works","Note where each one was and ask for its partner.","Each value asks one quick question about the values before it."],["slow","Check all places after each value for its partner.","Right, but 10,000 values need 50 million tries."],["wrong","Sort, close in from both ends, return the places they reach.","[5, 1, 4], 6 gives [0, 2]: places in the sorted list. In nums the pair is at [0, 1]."]],"slots":[[1,"seen = {}"],[1,"for i, x in enumerate(nums):"],[2,"need = target - x",["need = x - target","x plus need must give target. This goes the other way."]],[2,"if need in seen:",["if x in seen:","This asks for an equal value, not for the partner of x."],["if need in nums:","nums also holds values that are not noted yet, so reading seen[need] can fail."],["if x in nums:","This is true at the very first value, when nothing is noted yet."]],[3,"return [seen[need], i]",["return [need, i]","need is a value, not a position."],["return [seen[need], x]","x is a value, but the task asks for two positions."],["return [need, x]","These are the two values. The task asks for positions."]],[2,"seen[x] = i",["seen[i] = x","You ask by value, so the value must be what you look up."]]],"key_slot":3,"time":"O(n): one question and one note for each value","space":"O(n): in the worst case all values are noted","invariant":"seen knows the position of each earlier value, so the later value of the pair finds its partner.","examples":[[[[5,1,4,3],7],[2,3]]],"tests":[[[[5,1,4,3],7],[2,3]],[[[1,5],6],[0,1]],[[[3,3],6],[0,1]],[[[-3,4,3,90],0],[0,2]],[[[0,4,3,0],0],[0,3]],[[[5,1,5],10],[0,2]],[[[2,7,11],9],[0,1]],[[[3,-1,-1],-2],[1,2]],[[[1,5,3,-1,-4],2],[2,3]],[[[1,2],3],[0,1]],[[[0,6,-4,-1],2],[1,2]],[[[-1,-2,4],-3],[0,1]]],"max":{"args":[{"gen":"range","start":1,"stop":10001},{"gen":"const","value":19999}],"hash":3310153562,"steps":50003}},"lc242":{"number":242,"name":"Valid Anagram","family":"hash","statement":"s and t hold small letters, and a letter can occur many times. Can you reorder all letters of s to get exactly t? Return True or False.","size":"50,000 letters","params":["s","t"],"compare":"exact","plans":[["works","Count the letters of s, then use them up with t.","Each letter is counted once and spent once."],["slow","Count each letter of s again in both of the words.","Right, but 50,000 letters need billions of looks."],["wrong","Check that each letter of s is in t, and back.","\"aab\" and \"abb\" pass, but the letter counts differ."]],"slots":[[1,"if len(s) != len(t):",["if len(s) < len(t):","A longer s passes, though some letters of s are never used."]],[2,"return False"],[1,"left = {}"],[1,"for c in s:"],[2,"left[c] = left.get(c, 0) + 1",["left[c] = 1","A second copy of a letter does not raise its count."]],[1,"for c in t:"],[2,"if left.get(c, 0) == 0:",["if left.get(c, 0) < 0:","A count of 0 passes: a used up letter, or a letter that s never had."],["if c not in left:","A used up letter is still listed, so it can be used again."],["if c not in left or left[c] < 0:","A used up letter has 0, which is not below 0, so it can be used again."]],[3,"return False"],[2,"left[c] -= 1",["left[c] = 0","One use then spends all copies of the letter."]],[1,"return True"]],"key_slot":6,"time":"O(n): each letter of s and t is read once","space":"O(1): one count for each of the 26 small letters","invariant":"left holds the letters of s that are not used yet, and with equal lengths t must use each of them.","examples":[[["listen","silent"],true],[["tent","neat"],false]],"tests":[[["listen","silent"],true],[["tent","neat"],false],[["a","b"],false],[["ab","aa"],false],[["aab","abb"],false],[["ab","ba"],true],[["abc","ab"],false],[["ab","abc"],false],[["aa","aa"],true],[["acbabc","babcac"],true],[["a","aa"],false],[["abcabc","cbccba"],false]],"max":{"args":[{"gen":"text_cycle","size":50000,"first":97,"count":26},{"gen":"text_cycle","size":50000,"first":97,"count":26,"reverse":true}],"hash":1303515621,"steps":350007}},"lc128":{"number":128,"name":"Longest Consecutive Sequence","family":"hash","statement":"Numbers that count up by one, like 4, 5, 6, form a row. Their places in nums do not matter. How long is the longest row?","size":"100,000 numbers","params":["nums"],"compare":"exact","plans":[["works","Begin a count only if the number below is missing.","Each row is walked once, from its lowest number."],["slow","Count up from every number while the next is there.","Right, but one row of 100,000 numbers needs 5 billion steps."],["wrong","Walk nums and count neighbours that rise by one.","[2, 9, 1] gives 1, but 1 and 2 make a row of 2."],["wrong","Sort, count steps of one, restart at any other step.","[1, 2, 2, 3] gives 2: the equal pair restarts the count, the answer is 3."]],"slots":[[1,"values = {}"],[1,"for x in nums:\n    values[x] = True"],[1,"best = 0",["best = 1","An empty list then gives 1."]],[1,"for x in values:"],[2,"if x - 1 not in values:",["if x + 1 not in values:","This x is the top of its row, and counting up finds nothing."],["if x - 1 in values:","The lowest number of a row never starts a count."],["if x + 1 in values:","A number with nothing above it is never counted: [5] gives 0."]],[3,"size = 1"],[3,"while x + size in values:",["while x + 1 in values:","The test never moves, so the loop does not end."]],[4,"size += 1"],[3,"best = max(best, size)",["best = size","A later short row replaces a longer one."]],[1,"return best",["return size","This is the last row counted, not the longest. With an empty list, size is never set."]]],"key_slot":4,"spares":[[3,"for x in range(len(values)):","These are places, not the numbers of the list."],[6,"while size in values:","The row starts at x, not at 0."],[7,"x += 1","The row moves on, but its size stays 1."]],"time":"O(n): each number is walked in one row only","space":"O(n): each different number is kept","invariant":"Only the lowest number of a row starts a count, so all counts together walk each number once.","examples":[[[[9,3,20,2,4]],3]],"tests":[[[[9,3,20,2,4]],3],[[[]],0],[[[1]],1],[[[5,5]],1],[[[1,2,2,3]],3],[[[-2,0,-1]],3],[[[1,2,3,10]],3],[[[4]],1],[[[5,1,3,-1,1,2]],3],[[[-3,-1,1,3,5,2,2]],3],[[[3,-3,0,3,-2]],2],[[[3,4,1,-2,-3,-1,-2,-1]],3]],"max":{"args":[{"gen":"range","start":0,"stop":100000}],"hash":1692573508,"steps":800007}},"lc347":{"number":347,"name":"Top K Frequent Elements","family":"hash","statement":"Return the k different values that occur most often in nums, in any order. The input allows only one answer.","size":"100,000 values","params":["nums","k"],"compare":"unordered","plans":[["works","Group them by how often they come and read the top.","A count is never above the length of nums, so the groups are already in order."],["slow","Walk the whole list for each of the values to count it.","Right, but 100,000 values need billions of looks."],["wrong","Order the values and take the k largest ones.","[1, 1, 2], k = 1 gives [2], but 1 occurs more often."]],"slots":[[1,"times = {}"],[1,"for x in nums:\n    times[x] = times.get(x, 0) + 1"],[1,"groups = []"],[1,"for c in range(len(nums) + 1):\n    groups.append([])",["for c in range(len(nums)):\n    groups.append([])","No group exists for the count len(nums), so the read from the top fails."]],[1,"for x in times:"],[2,"groups[times[x]].append(x)",["groups[x].append(times[x])","The value picks the group, and the group gets a count. A big value has no group."],["groups[times[x]].append(times[x])","The groups keep counts, but the answer needs values."],["groups[x].append(x)","The value picks the group, not how often it occurs. A big value has no group."]],[1,"out = []"],[1,"for c in range(len(nums), 0, -1):",["for c in range(1, len(nums) + 1):","This takes the rarest values first."]],[2,"if len(out) < k:\n    out.extend(groups[c])",["if len(out) <= k:\n    out.extend(groups[c])","With k values in hand, one more group still gets in."]],[1,"return out"]],"key_slot":5,"spares":[[4,"for x in nums:","A value that comes three times stands in its group three times."],[7,"for c in range(k, 0, -1):","A value can occur more than k times, and this never looks there."],[9,"return groups[k]","These values occur k times. The question is about the k most frequent ones."]],"time":"O(n): count, group and read, each one pass","space":"O(n): the counts and the groups","invariant":"groups[c] holds the values that occur c times, so reading c from high to low gives the most frequent first.","examples":[[[[5,5,5,8,8,1],2],[5,8]]],"tests":[[[[5,5,5,8,8,1],2],[5,8]],[[[1],1],[1]],[[[1,2],2],[1,2]],[[[1,1,2],1],[1]],[[[4,4,4],1],[4]],[[[-5,-5,-5,3,3,2],2],[-5,3]],[[[7,7,8,8,8,9],1],[8]],[[[-2],1],[-2]],[[[0,2,0],2],[0,2]],[[[4],1],[4]],[[[2],1],[2]],[[[2,-1,1,-3,5,3],6],[1,2,3,5,-3,-1]]],"max":{"args":[{"gen":"sawtooth","size":100000,"top":10000,"period":11111},{"gen":"const","value":1}],"hash":2334179028,"steps":1033340}},"lc205":{"number":205,"name":"Isomorphic Strings","family":"hash","statement":"A secret code turns each letter into one letter, always the same one. No two letters turn into the same one. Can such a code turn s into t? Both have the same length.","size":"100,000 letters","params":["s","t"],"compare":"exact","patterns":[["hash",true,"Look up what each letter turned into, and which letters are taken."],["two-pointers",false,"Side by side, two places show one pair only. The pairs from before are needed too."],["stack",false,"A pair from long ago can be needed again, not only the newest one."],["binary-search",false,"The letters have no order, so no half can be thrown away."],["window",false,"The first pair still counts at the last letter, so no start can move forward."]],"slots":[[1,"code, used = {}, set()"],[1,"for i, a in enumerate(s):"],[2,"if a not in code:",["if a not in used:","used holds letters of t, so this asks about the wrong word."]],[3,"if t[i] in used: return False",["if a in used: return False","used holds letters of t, but a is a letter of s."],["if t[i] in code: return False","code is asked about letters of s, but t[i] is a letter of t."],["if a in code: return False","a is new here, so this never stops, and two letters can share one."]],[3,"code[a] = t[i]",["code[t[i]] = a","This writes the way back, so a itself is not found later."]],[3,"used.add(t[i])",["used.add(a)","The letter that is taken is the one in t."]],[2,"if code[a] != t[i]: return False",["if code[a] == t[i]: return True","One right pair says nothing about the letters after it."]],[1,"return True"]],"key_slot":3,"time":"O(n): a few look-ups for each letter","space":"O(1): at most one entry for each letter of the alphabet","invariant":"code holds the one letter for each letter of s so far, and used holds the letters of t that are already taken.","examples":[[["level","refer"],true],[["ab","cc"],false]],"tests":[[["level","refer"],true],[["ab","cc"],false],[["",""],true],[["a","a"],true],[["ab","aa"],false],[["aa","ab"],false],[["ab","ba"],true],[["ab","bc"],true],[["aab","xxx"],false],[["abca","bcdc"],false],[["bcbccdc","ededdff"],false],[["acbbbdc","dcaaaef"],false]],"max":{"args":[{"gen":"text_cycle","size":100000,"first":97,"count":26,"reverse":false},{"gen":"text_cycle","size":100000,"first":97,"count":26,"reverse":true}],"hash":1303515621,"steps":400135}},"lc560":{"number":560,"name":"Subarray Sum Equals K","family":"hash","statement":"Count the parts of nums, made of neighbours and not empty, whose sum is k. Values can be negative.","size":"100,000 values","params":["nums","k"],"compare":"exact","plans":[["works","Count the earlier running totals that are k lower.","Two totals that differ by k enclose a part whose sum is k."],["slow","Add up from each start to the end and count each hit.","Right, but 100,000 values need 5 billion steps."],["wrong","Grow a part and cut its left end when the sum is above k.","[3, -1] with k = 2 gives 0, but both together make 2."],["wrong","Cut nums into parts that make k, one after another.","[1, 1, 1] with k = 2 gives 1, but two parts share the middle."]],"patterns":[["hash",true,"Remember how often each sum from the start came, and look up the one needed."],["two-pointers",false,"With negative values, moving an end can raise or lower the sum."],["stack",false,"An old sum can be needed at any time, not only the newest one."],["binary-search",false,"To sort the sums and halve gives the right count, but takes 40 times the steps of a look-up."],["window",false,"With negative values a longer part can have a smaller sum."]],"slots":[[1,"seen = {0: 1}",["seen = {}","A part that starts at the first value is never counted."]],[1,"total = 0"],[1,"found = 0"],[1,"for x in nums:"],[2,"total += x",["total = x","This keeps one value, not the sum from the start."]],[2,"found += seen.get(total - k, 0)",["found += seen.get(k - total, 0)","A part is the sum now minus an earlier sum. This looks up a different sum."],["found += seen.get(total, 0)","This never uses k."],["if total - k in seen:\n    found += 1","A sum that came two times starts two parts that end here, not one."]],[2,"seen[total] = seen.get(total, 0) + 1",["seen[x] = seen.get(x, 0) + 1","This remembers single values, not sums from the start."],["seen[total] = 1","A sum that comes again must count again."],["seen[x] = 1","This marks single values only. It keeps no sum from the start and no count."]],[1,"return found"]],"key_slot":5,"spares":[[1,"total = nums[0]","The first number counts two times."],[2,"found = 1","No part is found yet, so the answer is one too high."],[7,"return seen.get(k, 0)","This counts only the parts that start at the first number."]],"time":"O(n): one look up and one store for each value","space":"O(n): in the worst case all sums differ","invariant":"A part ends here with sum k for each earlier sum from the start that equals total - k.","examples":[[[[2,-1,1,2],2],4]],"tests":[[[[2,-1,1,2],2],4],[[[],0],0],[[[5],5],1],[[[5],1],0],[[[0,0,0],0],6],[[[1,-1,1],1],3],[[[-2,-3],-5],1],[[[1],0],0],[[[3,-1,-2],-2],1],[[[0],1],0],[[[-1,-2],2],0],[[[-2,-2,0,2],4],0]],"max":{"args":[{"gen":"sawtooth","size":100000,"top":5,"period":11},{"gen":"const","value":7}],"hash":2357129853,"steps":600005}},"lc525":{"number":525,"name":"Contiguous Array","family":"hash","statement":"nums holds only 0 and 1. Find the length of the longest part, made of neighbours, that has as many 0 as 1.","size":"100,000 values","params":["nums"],"compare":"exact","plans":[["works","Note where each lead of 1 over 0 came first.","The same lead at two places means as many 0 as 1 between them."],["slow","Count the 0 and the 1 anew in each part.","Right, but 100,000 values have 5 billion parts."],["wrong","Take the rarer of both values and double its count.","[0, 1, 1, 1, 0] gives 4, but the longest part has 2."],["wrong","Start anew each time the 1s get ahead.","[1, 1, 0, 0] gives 0, but the whole list fits."]],"patterns":[["hash",true,"Remember where each difference of ones and zeros came first."],["two-pointers",false,"Moving an end inward can break the balance or mend it."],["stack",false,"An old place can be needed at any time, not only the newest one."],["binary-search",false,"To sort the differences and halve is right, but takes 15 times the steps of a look-up."],["window",false,"A part that is not balanced can become balanced when it grows."]],"slots":[[1,"seen = {0: -1}",["seen = {0: 0}","A part that starts at the front loses one value."],["seen = {}","A balanced part that starts at the front is measured short."]],[1,"diff = 0"],[1,"best = 0"],[1,"for i, x in enumerate(nums):"],[2,"diff += 2 * x - 1",["diff = 2 * x - 1","This keeps one value, not the balance from the start."],["diff += x","A 0 changes nothing, so only the ones are counted."],["diff = x","This keeps only the value now, so no balance from the start is known."]],[2,"if diff not in seen:"],[3,"seen[diff] = i"],[2,"best = max(best, i - seen[diff])",["best = i - seen[diff]","A later short part replaces a longer one."],["best = max(best, i - seen[diff] + 1)","The noted place is before the part, so this is one too long."],["best = i - seen[diff] + 1","This is one too long, and a later short part replaces a longer one."]],[1,"return best"]],"key_slot":4,"spares":[[2,"best = 1","In [1, 1] no part fits, and the answer must be 0."],[5,"if diff in seen:","A new difference gets no place, so the look-up stops the program."],[8,"return best + 1","The length is right already. This makes it one too high."]],"time":"O(n): one look up for each value","space":"O(n): each balance is noted once","invariant":"Two places with the same balance have as many 0 as 1 between them, and the first place gives the longest.","examples":[[[[0,0,1,0,1,1,1]],6]],"tests":[[[[0,0,1,0,1,1,1]],6],[[[]],0],[[[0]],0],[[[1,1,1]],0],[[[0,1]],2],[[[1,0,0]],2],[[[0,0,1,1]],4],[[[1,0,0,0,1]],2],[[[0,1,0,0,0,0,0,1]],2],[[[1,0,0,0,0]],2],[[[1]],0],[[[0,0]],0]],"max":{"args":[{"gen":"sawtooth","size":100000,"top":1,"period":2}],"hash":1692573508,"steps":600007}},"lc125":{"number":125,"name":"Valid Palindrome","family":"two-pointers","statement":"Look only at letters and digits. A capital equals its small letter. Does the text read the same forward and backward? If nothing is left, say True.","size":"200,000 characters","params":["s"],"compare":"exact","plans":[["works","Walk in from the two ends, and skip the signs and spaces.","Each character is passed once, and signs are skipped on the way."],["wrong","Turn the whole text around, then compare both as they are.","'Ab, a' is True, but the raw text turned around is different."],["wrong","Keep the letters only, in small form, and flip to compare.","'1a2' gives True, but the digits 1 and 2 do not match."]],"slots":[[1,"t = s.lower()"],[1,"left, right = 0, len(s) - 1",["left, right = 0, len(s)","The right place starts after the last character."]],[1,"while left < right:"],[2,"if not t[left].isalnum():\n    left += 1",["if not t[left].isalnum():\n    right -= 1","A sign at the left end makes the right end move."]],[2,"elif not t[right].isalnum():\n    right -= 1",["elif not t[right].isalnum():\n    left += 1","A sign at the right end makes the left end move."]],[2,"elif t[left] != t[right]:\n    return False",["elif t[left] == t[right]:\n    return True","One equal pair says nothing about the characters inside."],["elif s[left] != s[right]:\n    return False","This reads the first text, where a capital still differs."],["elif s[left] == s[right]:\n    return True","One equal pair gives True, and a pair that differs is only passed by."]],[2,"else:"],[3,"left += 1\nright -= 1",["left += 1","Only one end moves, so the next two places are not mirrors."]],[1,"return True"]],"key_slot":5,"time":"O(n): each character is passed once","space":"O(n): one copy of the text in small letters","invariant":"All letters and digits outside left and right already matched their mirrors, so only the part between them is still open.","examples":[[["A1, b: 1a"],true]],"tests":[[["A1, b: 1a"],true],[[""],true],[["a"],true],[["ab"],false],[[".,"],true],[["Aa"],true],[["0P"],false],[["1a2"],false],[[",Ab"],false],[["b1 "],false],[["  "],true],[["b,11b1"],false]],"max":{"args":[{"gen":"text_repeat","parts":[["a1, ",25000],["1A. ",25000]]}],"hash":1303515621,"steps":900002}},"lc167":{"number":167,"name":"Two Sum II - Input Array Is Sorted","family":"two-pointers","statement":"The numbers go from small to large and can be negative. Exactly one pair adds to target. Return their positions, counted from 1, smaller first.","size":"30,000 numbers","params":["nums","target"],"compare":"exact","plans":[["works","Add the smallest and the largest, then give up one of them.","Each sum rules out one number for good, so one walk is enough."],["slow","Try each number with each later one until a sum fits.","Right, but 30,000 numbers make about 450 million pairs."],["wrong","Throw away numbers above target, then pair what is left.","[-5, 10] with target 5 loses 10, and the pair is gone."],["wrong","Add neighbours, moving up until the sum reaches target.","[1, 2, 3] with target 4 finds nothing: 1 and 3 are not neighbours."]],"slots":[[1,"left, right = 0, len(nums) - 1",["left, right = 1, len(nums)","Counting from 1 here reads past the end of the list."]],[1,"while left < right:"],[2,"total = nums[left] + nums[right]",["total = nums[left] + nums[left + 1]","This adds two neighbours, so the large end is never used."]],[2,"if total == target:"],[3,"return [left + 1, right + 1]",["return [left, right]","These places are counted from 0, but the task counts from 1."],["return [nums[left], nums[right]]","These are the two numbers, not their positions."]],[2,"elif total < target:\n    left += 1",["elif total > target:\n    left += 1","A sum that is too big moves on to a bigger number."],["elif total < target:\n    right -= 1","A sum that is too small gets an even smaller partner."],["elif total > target:\n    right -= 1","Each sum that does not fit moves the right end, so the left end never moves."]],[2,"else:\n    right -= 1"],[1,"return []"]],"key_slot":5,"time":"O(n): each step gives up one number","space":"O(1): two places and one sum","invariant":"A number that is given up cannot reach target with any number still left, so the one right pair is never thrown away.","examples":[[[[2,3,6,8],9],[2,3]]],"tests":[[[[2,3,6,8],9],[2,3]],[[[-5,10],5],[1,2]],[[[3,3],6],[1,2]],[[[0,0,3,4],0],[1,2]],[[[-8,-3,-1],-4],[2,3]],[[[1,2,3],5],[2,3]],[[[2,4,6],8],[1,3]],[[[-4,-3,-2,4],-6],[1,3]],[[[0,4],4],[1,2]],[[[4,6],10],[1,2]],[[[-3,1,4],-2],[1,2]],[[[-3,-3,0],-6],[1,2]]],"max":{"args":[{"gen":"range","start":0,"stop":30000},{"gen":"const","value":59997}],"hash":2343456740,"steps":149997}},"lc680":{"number":680,"name":"Valid Palindrome II","family":"two-pointers","statement":"You may delete at most one letter of the text. Can it then read the same forward and backward? Deleting nothing is allowed.","size":"100,000 letters","params":["s"],"compare":"exact","plans":[["works","Walk in and try to drop either letter at the first clash.","Before the first clash all is fine, so only those two deletions can help."],["slow","Delete each letter, one at a time, and test the text.","Right, but 100,000 copies of the text need billions of looks."],["wrong","Drop the left letter at the first clash and carry on.","'aab' gives False, but dropping the b leaves 'aa'."],["wrong","Count each letter and allow at most two odd totals.","'aabb' gives True, but no single deletion makes it read the same."]],"slots":[[1,"left, right = 0, len(s) - 1"],[1,"while left < right:"],[2,"if s[left] != s[right]:",["if s[left] != s[len(s) - left]:","At the start this looks one place past the end of the text."]],[3,"a = s[left + 1:right + 1]\nb = s[left:right]",["a = s[left + 1:right]\nb = s[left:right]","The first rest stops one place early, so it loses the right letter too."],["a = s[left + 1:right + 1]\nb = s[left:right - 1]","The second rest stops one place early, so it loses two letters at its end."],["a = s[left + 1:right]\nb = s[left:right - 1]","A slice stops before its end, so each rest loses one letter too much."]],[3,"if a == a[::-1]:\n    return True",["if a != a[::-1]:\n    return False","The answer is No before the other deletion had its chance."]],[3,"return b == b[::-1]",["return b == a[::-1]","This compares one rest with the other, not with itself."]],[2,"left += 1\nright -= 1"],[1,"return True"]],"key_slot":3,"time":"O(n): one walk, then two checks of the rest","space":"O(n): the two rests are copies","invariant":"Outside left and right the letters match, so at the first clash the one deletion must take s[left] or s[right].","examples":[[["levxel"],true]],"tests":[[["levxel"],true],[["a"],true],[["ab"],true],[["aab"],true],[["baa"],true],[["abc"],false],[["abcda"],false],[["aabb"],false],[["abb"],true],[["abcbccb"],false],[["abbaaa"],false],[["bbacbbb"],false]],"max":{"args":[{"gen":"text_repeat","parts":[["a",40000],["bc",1],["a",59998]]}],"hash":184981848,"steps":240005}},"lc11":{"number":11,"name":"Container With Most Water","family":"two-pointers","statement":"Each number is the height of a post, one step apart. Two posts hold water: the shorter height times their distance. Return the largest amount.","size":"100,000 posts","params":["h"],"compare":"exact","plans":[["works","Start at both ends and give up the lower post each time.","The lower post can never do better with a nearer partner, so one walk is enough."],["slow","Measure every pair of posts and keep the largest amount.","Right, but 100,000 posts make about 5 billion pairs."],["wrong","Pick the two tallest posts and take the water they hold.","[4, 1, 1, 4, 5, 5] gives 5, but the two posts of 4 and 5 far apart hold 20."],["wrong","Match the highest one with whichever sits farthest away.","[1, 5, 5, 1] gives 2, but the two posts of 5 hold 5."]],"slots":[[1,"left, right = 0, len(h) - 1"],[1,"best = 0"],[1,"while left < right:"],[2,"low = min(h[left], h[right])",["low = max(h[left], h[right])","Water spills over the shorter post, so it cannot rise this high."]],[2,"area = low * (right - left)",["area = low * (right - left + 1)","This counts the posts, but the width is the gap between them."]],[2,"best = max(best, area)"],[2,"if h[left] < h[right]:",["if h[left] > h[right]:","The taller post is given up, and the short one still limits all."],["if h[left] < h[left + 1]:","This looks at the next post, not at the other end."],["if h[left] > h[left + 1]:","The next post decides the move, so the other end is never compared."]],[3,"left += 1"],[2,"else:\n    right -= 1",["else:\n    left += 1","The right end never moves, even when it is the short post."]],[1,"return best"]],"key_slot":6,"spares":[[2,"while left < right - 1:","Two posts side by side are never measured."],[5,"best = area","A later pair can hold less than the best one."],[9,"return area","The last pair is not always the best one."]],"time":"O(n): each step gives up one post","space":"O(1): two places and the best amount","invariant":"The lower of the two posts has its widest partner right now, so no later pair with it can hold more and it can go.","examples":[[[[2,6,3,5,1]],10]],"tests":[[[[2,6,3,5,1]],10],[[[1,1]],1],[[[1,2]],1],[[[0,0]],0],[[[1,5,5,1]],5],[[[4,1,1,4,5,5]],20],[[[5,4,3,2,1]],6],[[[1,2,0]],1],[[[4,3,6,6,1,2,4]],24],[[[4,1,2,6,2,0]],12],[[[1,1,6,3]],3],[[[0,5]],0]],"max":{"args":[{"gen":"sawtooth","size":100000,"top":10000,"period":9973}],"hash":2441116587,"steps":799997}},"lc42":{"number":42,"name":"Trapping Rain Water","family":"two-pointers","statement":"Each number is the height of a wall, one unit wide. Rain falls. How many units of water stay between the walls?","size":"20,000 walls","params":["height"],"compare":"exact","plans":[["works","Go in from the two ends and fill at the lower one.","The lower side already knows its water level, so one walk is enough."],["slow","Look both ways from each wall for the highest walls.","Right, but 20,000 walls need about 400 million looks."],["wrong","Fill each dip up to the lower of the two peaks beside it.","[3, 1, 2, 1, 3] gives 2, but the water covers the small peak and is 5."],["wrong","Find the two walls that hold the most and count between.","[3, 0, 3, 0, 1] gives 3, but 1 more unit stays on the right."]],"slots":[[1,"left, right = 0, len(height) - 1",["left, right = 1, len(height) - 2","The two end walls are never seen, so they cannot hold water."]],[1,"lmax, rmax, water = 0, 0, 0"],[1,"while left < right:"],[2,"if height[left] < height[right]:",["if height[left] > height[right]:","The taller side is counted, though its level is not yet sure."]],[3,"lmax = max(lmax, height[left])\nwater += lmax - height[left]",["lmax = max(lmax, height[left])\nwater += rmax - height[left]","The level of the other side is never higher here, so too little water is counted."],["water += lmax - height[left]\nlmax = max(lmax, height[left])","A wall taller than all before it adds water below zero."],["water += rmax - height[left]\nlmax = max(lmax, height[left])","The level of the other side can be below this wall, and water goes below zero."]],[3,"left += 1"],[2,"else:"],[3,"rmax = max(rmax, height[right])\nwater += rmax - height[right]",["rmax = max(rmax, height[right])\nwater += lmax - height[right]","The level of the left side does not say what this side holds."],["rmax = max(rmax, height[right])\nwater += rmax - height[left]","The level is measured against a wall on the other side."],["rmax = max(rmax, height[right])\nwater += lmax - height[left]","This counts at the left wall, while the right wall is passed."]],[3,"right -= 1"],[1,"return water"]],"key_slot":4,"spares":[[2,"while left < right - 1:","It stops too early: the last place between the walls is never counted."],[6,"elif height[left] > height[right]:","Two walls of the same height move no side, so the loop never ends."],[8,"right += 1","The right side must come in. Here it leaves the list."]],"time":"O(n): each wall is passed once","space":"O(1): two places, two highest walls, one total","invariant":"On the lower side a wall at least as high waits across, so the highest wall passed on this side sets the water level.","examples":[[[[3,0,1,0,2]],5]],"tests":[[[[3,0,1,0,2]],5],[[[0]],0],[[[5,5]],0],[[[1,2,3]],0],[[[0,2]],0],[[[2,0,3]],2],[[[2,0,0,2]],4],[[[3,1,2,1,3]],5],[[[3,0,3,0,1]],4],[[[3,3,4,4]],0],[[[0,0]],0],[[[2,0,1]],1]],"max":{"args":[{"gen":"sawtooth","size":20000,"top":1000,"period":997}],"hash":2687047333,"steps":119999}},"lc283":{"number":283,"name":"Move Zeroes","family":"two-pointers","statement":"Move every zero to the end of the list. The other numbers, also negative ones, keep their order. Return the list.","size":"100,000 numbers","params":["nums"],"compare":"exact","patterns":[["hash",false,"Knowing which values were seen does not move any number into place."],["two-pointers",true,"One place reads each number, a second place marks where to write."],["stack",false,"No number waits for a later one, and none is taken back from the top."],["binary-search",false,"The zeros lie anywhere, so no half of the list can be skipped."],["window",false,"No stretch of the list is the answer; the numbers only change their places."]],"slots":[[1,"left = 0"],[1,"for right in range(len(nums)):",["for right in range(1, len(nums)):","The first number is never read, so it can be lost."]],[2,"if nums[right] != 0:",["if nums[right] > 0:","A number below zero is not zero, but it is dropped."],["if nums[left] != 0:","This looks at the writing place, not at the number just read."],["if nums[left] > 0:","This tests the writing place, and a number below zero there counts as zero."]],[3,"nums[left] = nums[right]\nleft += 1",["nums[right] = nums[left]\nleft += 1","The copy goes the wrong way and spoils the number just read."],["nums[left] = nums[right]\nright += 1","The writing place never moves, so the last loop turns every number into zero."],["nums[right] = nums[left]\nright += 1","The copy goes the wrong way, and at the end every number turns into zero."]],[1,"while left < len(nums):",["while left < right:","The last place of the list is never filled."]],[2,"nums[left] = 0\nleft += 1"],[1,"return nums"]],"key_slot":3,"time":"O(n): each number is read once","space":"O(1): the list is changed in place","invariant":"Before left stand all the non-zero numbers read so far, in their old order, so the rest of the list can be zeros.","examples":[[[[0,4,0,5]],[4,5,0,0]]],"tests":[[[[0,4,0,5]],[4,5,0,0]],[[[]],[]],[[[0]],[0]],[[[7]],[7]],[[[0,1]],[1,0]],[[[1,0]],[1,0]],[[[-1,0,2]],[-1,2,0]],[[[1,1,1,1,2]],[1,1,1,1,2]],[[[2,0,0,0]],[2,0,0,0]],[[[1,0,2]],[1,2,0]],[[[-1,1,-1,2]],[-1,1,-1,2]],[[[2,1,1]],[2,1,1]]],"max":{"args":[{"gen":"sawtooth","size":100000,"top":5,"period":6}],"hash":387905821,"steps":433339}},"lc75":{"number":75,"name":"Sort Colors","family":"two-pointers","statement":"The list holds only 0, 1 and 2. Put it in order from small to large. Return the list.","size":"100,000 numbers","params":["a"],"compare":"exact","plans":[["works","Send each 0 to the left and each 2 to the right.","The 1s stay between them, and each step settles one number."],["slow","Swap wrong neighbours until the list is in order.","Right, but 100,000 numbers can need billions of swaps."],["wrong","Walk once and swap each wrong neighbour.","[2, 1, 0] gives [1, 0, 2]. One walk moves only the largest number home."],["wrong","Put each 0 in the list first and leave the 1 and 2.","[2, 1] stays as it is, but the 1 must come first."]],"patterns":[["hash",true,"Count each value. Then write that many 0s, 1s and 2s."],["two-pointers",true,"Places at both ends collect the 0s and the 2s in one walk."],["stack",false,"The order in which numbers arrived does not help to sort them."],["binary-search",false,"The list is not in order yet, so no half can be skipped."],["window",false,"No stretch of the list is the answer; the values must change places."]],"slots":[[1,"left, i, right = 0, 0, len(a) - 1",["left, i, right = 0, 0, len(a)","The last place starts after the end of the list."]],[1,"while i <= right:",["while i < right:","The last number that nobody looked at is left where it is."]],[2,"if a[i] == 0:"],[3,"a[left], a[i] = a[i], a[left]"],[3,"left += 1\ni += 1",["left += 1","i does not move with left, so a 0 is swapped again, even past the end."]],[2,"elif a[i] == 2:"],[3,"a[i], a[right] = a[right], a[i]\nright -= 1",["a[i], a[right] = a[right], a[i]\ni += 1","The number that came from the end is passed without a look."],["right -= 1\na[i], a[right] = a[right], a[i]","The end moves before the swap, so the swap misses the last open place."],["i += 1\na[i], a[right] = a[right], a[i]","The place moves before the swap, so the 2 stays where it was."]],[2,"else:\n    i += 1",["else:\n    right -= 1","A 1 makes the end move, though nobody looked at the end."]],[1,"return a"]],"key_slot":6,"spares":[[3,"a[left] = a[i]","The value that stood at left is lost."],[5,"elif a[i] == 1:","A 1 belongs in the middle. This sends it to the end."],[4,"i += 1","The front must grow too, or the next 0 lands on the same place."]],"time":"O(n): each step settles one number","space":"O(1): three places in the list","invariant":"Before left are only 0s, after right are only 2s, and from left up to just before i are only 1s.","examples":[[[[2,0,1,0]],[0,0,1,2]]],"tests":[[[[2,0,1,0]],[0,0,1,2]],[[[]],[]],[[[1]],[1]],[[[2,0]],[0,2]],[[[2,2,2]],[2,2,2]],[[[1,0]],[0,1]],[[[2,0,1]],[0,1,2]],[[[2,2,1,0]],[0,1,2,2]],[[[0,1,0]],[0,0,1]],[[[2,2,0,1,0]],[0,0,1,2,2]],[[[0,2,1,2,1]],[0,1,1,2,2]],[[[1,2,0,0,2,2]],[0,0,1,2,2,2]]],"max":{"args":[{"gen":"sawtooth","size":100000,"top":2,"period":3}],"hash":730785352,"steps":466671}},"lc881":{"number":881,"name":"Boats to Save People","family":"two-pointers","statement":"The weights are sorted, and none is above limit. A boat takes at most two people and at most limit weight. How few boats carry everyone?","size":"50,000 people","params":["people","limit"],"compare":"exact","plans":[["works","Let the heaviest go with the lightest if both fit.","If the lightest does not fit with the heaviest, nobody does."],["slow","Search for each heaviest the best partner that still fits.","Right, but 50,000 people need over a billion looks."],["wrong","Seat two neighbours of the row together if both fit.","[1, 2, 3, 4] with limit 5 gives 3, but 2 boats are enough."],["wrong","Divide the whole weight by limit and round it up.","[1, 1, 1] with limit 3 gives 1, but a boat takes only two."]],"patterns":[["hash",false,"A partner need not have one exact weight; any light enough person will do."],["two-pointers",true,"The heaviest goes now, and the lightest joins if both fit."],["stack",false,"Nobody has to wait for a later person in the order of the list."],["binary-search",true,"Search the number of shared boats by halves; check the lightest people as pairs."],["window",false,"The two people in a boat are mostly not next to each other."]],"slots":[[1,"left, right = 0, len(people) - 1"],[1,"boats = 0"],[1,"while left <= right:",["while left < right:","When one person remains, no boat comes for that person."]],[2,"room = limit - people[right]",["room = limit - people[left]","The room now depends on the light person, not on the heavy one."]],[2,"if people[left] <= room:\n    left += 1",["if people[left] < room:\n    left += 1","Two people who fill the boat exactly are kept apart."],["while people[left] <= room:\n    left += 1","Light people keep boarding one boat, even past the end of the list."],["while people[left] < room:\n    left += 1","Light people keep boarding one boat, and an exact fit is refused."]],[2,"right -= 1\nboats += 1",["right -= 1","A boat leaves, but nobody counts it."],["right -= 1\nboats += 2","A shared boat and a single boat are both counted as two."]],[1,"return boats"]],"key_slot":4,"spares":[[1,"boats = 1","No boat has left yet, so the answer is one too high."],[2,"while right > 0:","One person alone gets no boat."],[6,"return len(people) - boats","This counts the boats with two people, not all boats."]],"time":"O(n): each step sends at least one person","space":"O(1): two places and a count","invariant":"The heaviest person needs a boat now, and if even the lightest cannot join, nobody can, so that boat leaves with one.","examples":[[[[1,2,4,5],6],2]],"tests":[[[[1,2,4,5],6],2],[[[],3],0],[[[3],3],1],[[[3,3],3],2],[[[1,5],6],1],[[[1,1,1,1],5],2],[[[2,4,5],6],2],[[[1,4],4],2],[[[2,4,6],7],2],[[[1,3,3,4,6],6],3],[[[1,1,2,2,2,3,4],4],4],[[[1,2,3,5,5],5],4]],"max":{"args":[{"gen":"range","start":1,"stop":50001},{"gen":"const","value":50001}],"hash":1908518160,"steps":150005}},"lc20":{"number":20,"name":"Valid Parentheses","family":"stack","statement":"s holds only ()[]{}. Return True if each bracket has a partner of its own type, opening one first, and no two pairs cross. ([)] crosses. Else return False.","size":"10,000 brackets","params":["s"],"compare":"exact","plans":[["works","Hold open brackets and fit each closer to the newest one.","Each bracket goes in and out at most once, so one walk is enough."],["slow","Keep deleting side-by-side pairs while any pair fits.","Right, but 10,000 deeply nested brackets need millions of steps."],["wrong","Count each type and see that openers and closers are equal.","\"([)]\" has equal counts, but its pairs cross."],["wrong","Match the first one with the last, then move to the middle.","\"()[]\" is valid, but its first and last do not match."]],"slots":[[1,"pairs = {')': '(', ']': '[', '}': '{'}"],[1,"left = []"],[1,"for c in s:"],[2,"if c in pairs:"],[3,"if not left:\n    return False",["if not left:\n    return True","A closer with nothing open would make the whole text pass."]],[3,"if left.pop() != pairs[c]:\n    return False",["if left.pop(0) != pairs[c]:\n    return False","This takes the oldest open bracket, so \"{[]}\" fails."],["if left.pop() != c:\n    return False","An opening bracket is never the same character as a closing one."],["if left.pop(0) != c:\n    return False","No bracket is equal to its closer, so even \"[]\" fails."]],[2,"else:\n    left.append(c)",["else:\n    left.append(pairs[c])","An opening bracket is not a key of pairs, so this stops with an error."]],[1,"return not left",["return True","\"((\" passes, though nothing closes it."],["return left == 0","A list is never equal to a number."]]],"key_slot":5,"time":"O(n): each bracket goes in and out at most once","space":"O(n): in the worst case all brackets stay open","invariant":"The list holds the open brackets with no partner yet, newest last, so only the last one may be closed next.","examples":[[["{[()]}()"],true]],"tests":[[["{[()]}()"],true],[["("],false],[["]"],false],[["(("],false],[["([)]"],false],[["()[]{}"],true],[["){"],false],[["[}}"],false],[["}]}{])]]"],false],[["[][()[]]"],true],[["[]"],true],[["{(]){"],false]],"max":{"args":[{"gen":"text_repeat","parts":[["(",5000],[")",5000]]}],"hash":1303515621,"steps":55004}},"lc682":{"number":682,"name":"Baseball Game","family":"stack","statement":"ops changes a score list. A number, maybe negative, is added. 'C' removes the last score. 'D' adds double the last. '+' adds the last two, summed. Steps never fail. Return the sum.","size":"1,000 steps","params":["ops"],"compare":"exact","plans":[["works","Hold each value. A removal drops just the newest one.","After a removal, the score before it is still there to use."],["wrong","Keep a total and the last two scores. Update all three.","['1', '1', '2', '3', 'C', '+']: after one 'C' the second 1 is forgotten, but '+' needs it."],["wrong","First skip numbers that a 'C' follows. Then add up.","['1', '2', 'C', 'C'] keeps the 1, but nothing should be left."]],"slots":[[1,"sc = []"],[1,"for op in ops:"],[2,"if op == 'C':\n    sc.pop()",["if op == 'C':\n    sc.pop(0)","This removes the oldest score, not the newest one."]],[2,"elif op == 'D':\n    sc.append(sc[-1] * 2)",["elif op == 'D':\n    sc.append(sc.pop() * 2)","The old score is lost. It must stay next to its double."]],[2,"elif op == '+':\n    sc.append(sc[-1] + sc[-2])",["elif op == '+':\n    sc.append(sc.pop() + sc[-2])","The newest score leaves the list, so sc[-2] points too far back or at nothing."],["elif op == '+':\n    sc.append(sc[-1] + sc[0])","sc[0] is the oldest score in the list, not one of the last two."],["elif op == '+':\n    sc.append(sc.pop() + sc[0])","The newest score is lost, and sc[0] is the oldest one in the list."]],[2,"else:\n    sc.append(int(op))",["else:\n    sc.append(op)","The score stays text, so the math goes wrong."]],[1,"return sum(sc)",["return sc[-1]","This is one score, not the total."]]],"key_slot":4,"time":"O(n): each step does a fixed amount of work","space":"O(n): every number may stay","invariant":"The list holds exactly the scores that are not removed, oldest first, so the newest ones are always at the end.","examples":[[[["4","7","C","D","+"]],24]],"tests":[[[["4","7","C","D","+"]],24],[[[]],0],[[["-3"]],-3],[[["1","C"]],0],[[["5","D","D"]],35],[[["1","2","3","C","C","D"]],3],[[["3","-1","6","C","D","2","+","+"]],4],[[["-2","2","C","1","+","+"]],-2],[[["3","3","+"]],12],[[["1"]],1],[[["2"]],2],[[["0","1","C","3","2","-2","D"]],-1]],"max":{"args":[{"gen":"cycle_list","items":["1","2","+","+"],"size":1000}],"hash":73478459,"steps":7503}},"lc739":{"number":739,"name":"Daily Temperatures","family":"stack","statement":"You get the temperature of each day. For each day, how many days pass until a warmer one? Write 0 if no warmer day comes.","size":"100,000 days","params":["temps"],"compare":"exact","plans":[["works","Keep the days that still wait. A warmer day answers them.","Each day goes in once and out at most once, so one walk is enough."],["slow","Look ahead from each day until a warmer day comes.","Right, but in a long cold spell 100,000 days need 5 billion looks."],["wrong","Walk back from the end. Remember the warmest day so far.","[1, 2, 3] gives 2 for the first day, but the next warmer day is 1 away."]],"slots":[[1,"out = [0] * len(temps)"],[1,"wait = []"],[1,"for i, t in enumerate(temps):"],[2,"while wait and temps[wait[-1]] < t:",["while wait and temps[wait[-1]] <= t:","An equal day is not a warmer day."],["if wait and temps[wait[-1]] < t:","One warm day can answer many days that wait."],["if wait and temps[wait[-1]] <= t:","It answers one day only, and it takes an equal day for a warmer one."]],[3,"j = wait.pop()",["j = wait[-1]","The day never leaves the list, so the loop does not end."]],[3,"out[j] = i - j",["out[j] = i","This is the number of the day, not the days between."],["out[j] = j - i","Day j is before today, so this is a number below zero."]],[2,"wait.append(i)",["wait.append(t)","A temperature does not tell which day it was."]],[1,"return out"]],"key_slot":3,"spares":[[0,"out = [-1] * len(temps)","A day without a warmer day must show 0."],[2,"for i, t in enumerate(temps[1:]):","The first day never waits, and all other places move by one."],[7,"return wait","These are the days that still wait, not the answers."]],"time":"O(n): each day goes in once and out at most once","space":"O(n): in the worst case all days wait","invariant":"The days that wait are never warmer from bottom to top, so today answers the top ones first and can stop at the first day that is not colder.","examples":[[[[73,74,75,71,76]],[1,1,2,1,0]]],"tests":[[[[73,74,75,71,76]],[1,1,2,1,0]],[[[50]],[0]],[[[70,70,71]],[2,1,0]],[[[90,80,70]],[0,0,0]],[[[60,50,40,70]],[3,2,1,0]],[[[32]],[0]],[[[34,30,32,32,33,30]],[0,1,2,1,0,0]],[[[30]],[0]],[[[30,30,32]],[2,1,0]],[[[31,30,30,30,34,31,34]],[4,3,2,1,0,1,0]],[[[33,30]],[0,0]],[[[32,32,33,31]],[2,1,0,0]]],"max":{"args":[{"gen":"sawtooth","size":100000,"top":100,"period":71}],"hash":1077731389,"steps":894246}},"lc84":{"number":84,"name":"Largest Rectangle in Histogram","family":"stack","statement":"Bars of width 1 stand side by side. heights says how tall each is. Return the area of the biggest rectangle that fits inside them.","size":"100,000 bars","params":["heights"],"compare":"exact","plans":[["works","Keep each rectangle open until something short ends it.","Each bar goes in once and out at most once, and its width is known when it goes out."],["slow","Stretch to the right from each bar and note the lowest one.","Right, but 100,000 bars need 5 billion looks."],["wrong","Start wide. Cut off the lower end bar. Note the best.","[5, 5, 1, 4, 4, 4] gives 10, but the three 4s hold 12."],["wrong","Count, for each height, all bars that reach that high.","[2, 1, 2] gives 4, but the two tall bars do not touch."]],"slots":[[1,"bars = [0] + heights + [0]",["bars = heights + [0]","The first real bar takes the place of the start mark, and the list can get empty."],["bars = [0] + heights","Bars still waiting at the end are never measured."]],[1,"wait = [0]"],[1,"best = 0"],[1,"for i, h in enumerate(bars):"],[2,"while bars[wait[-1]] > h:",["if bars[wait[-1]] > h:","One low bar can end many taller bars, not only one."]],[3,"top = bars[wait.pop()]",["top = bars[wait.pop(0)]","This takes the oldest waiting bar, not the newest, and the list can get empty."]],[3,"wide = i - wait[-1] - 1",["wide = i - wait[-1]","This also counts the lower bar on the left side."],["wide = i - wait[-2] - 1","The bar is already out, so wait[-2] is one waiting bar too far to the left."],["wide = i - wait[-2]","wait[-2] is one waiting bar too far left, and an end bar is counted too."]],[3,"best = max(best, top * wide)"],[2,"wait.append(i)",["wait.append(h)","A height does not tell where the bar stands."]],[1,"return best"]],"key_slot":6,"spares":[[1,"wait = []","The first look asks an empty list for its last bar, and the program stops."],[3,"for i, h in enumerate(heights):","The added bars are not in this list, so the places do not fit."],[7,"best = max(best, top * i)","The rectangle does not reach back to the first bar."]],"time":"O(n): each bar goes in once and out at most once","space":"O(n): rising bars all wait","invariant":"A waiting bar ends at the first lower bar on its right. The bar below it in the list is the nearest bar on its left that is not taller.","examples":[[[[3,1,4,5,4,2]],12]],"tests":[[[[3,1,4,5,4,2]],12],[[[]],0],[[[0]],0],[[[5]],5],[[[2,2,2]],6],[[[2,3]],4],[[[3,2,1]],4],[[[5,5,1,4,4,4]],12],[[[2,1,2]],3],[[[2,4,0,5,5,4]],12],[[[5,3,3]],9],[[[3,0,1,5]],5]],"max":{"args":[{"gen":"sawtooth","size":100000,"top":10000,"period":9973}],"hash":252258709,"steps":1200017}},"lc1047":{"number":1047,"name":"Remove All Adjacent Duplicates In String","family":"stack","statement":"In s, two equal letters side by side vanish, and the rest closes up. Repeat until no such pair is left. Return the remaining letters as a list.","size":"100,000 letters","params":["s"],"compare":"exact","patterns":[["hash",false,"Counts of letters do not tell which letters are neighbours now."],["two-pointers",false,"A removed pair can make a new pair, so the write place has to go back."],["stack",true,"Each letter meets only the newest letter that is still there."],["binary-search",false,"The letters are in no order, so half of them can never be skipped."],["window",false,"The letters that vanish are not one part that moves along the text."]],"slots":[[1,"keep = []"],[1,"for c in s:"],[2,"if keep and keep[-1] == c:",["if keep[-1] == c:","At the first letter the list is empty, so this stops with an error."],["if keep and keep.pop() == c:","The test itself takes a letter out, so letters get lost or the list runs empty."],["if keep.pop() == c:","The first test takes a letter from an empty list, so this stops with an error."]],[3,"keep.pop()",["keep.pop(0)","This removes the first letter, not the neighbour."]],[2,"else:\n    keep.append(c)",["keep.append(c)","After a pair vanishes, this puts the letter back."]],[1,"return keep",["return not keep","This gives True or False, not the letters."]]],"key_slot":2,"time":"O(n): each letter goes in at most once and out at most once","space":"O(n): with no pairs all letters stay","invariant":"Two neighbours among the kept letters are never equal, so a new letter can only pair with the last one.","examples":[[["cabbage"],["c","g","e"]]],"tests":[[["cabbage"],["c","g","e"]],[[""],[]],[["a"],["a"]],[["aa"],[]],[["aaa"],["a"]],[["abba"],[]],[["abab"],["a","b","a","b"]],[["bcb"],["b","c","b"]],[["ababcab"],["a","b","a","b","c","a","b"]],[["bccba"],["a"]],[["ccbbca"],["c","a"]],[["aaac"],["a","c"]]],"max":{"args":[{"gen":"text_repeat","parts":[["ab",25000],["ba",25000]]}],"hash":1947613349,"steps":400003}},"lc901":{"number":901,"name":"Online Stock Span","family":"stack","statement":"prices has one price per day. For each day, count the days in a row, ending there, with a price not higher than that day's. Return all counts.","size":"100,000 days","params":["prices"],"compare":"exact","plans":[["works","Drop each day that a later price has reached.","The newest day that is left is the one that ends the count."],["slow","Walk back from each day to a higher price.","Right, but 100,000 days can need billions of looks."],["wrong","Add one to the last count if prices rise.","[2, 1, 2] ends with 2, but the last count is 3."],["wrong","Count all days so far that were not higher.","[1, 3, 2] ends with 2, but the 3 stops the count at 1."]],"patterns":[["hash",false,"The same price on two days can have two counts, so price alone tells nothing."],["two-pointers",false,"The start of the run jumps back for each new day, so it does not move one way only."],["stack",true,"Keep the days with higher prices. Low days are covered for good."],["binary-search",true,"Note the top price of each half, each quarter and so on. Then halve to the last higher day."],["window",false,"A high price reaches far back again, past where the last run started."]],"slots":[[1,"out = [0] * len(prices)"],[1,"up = []"],[1,"for i, p in enumerate(prices):"],[2,"while up and prices[up[-1]] <= p:",["while up and prices[up[-1]] < p:","A day with the same price belongs to the run."],["if up and prices[up[-1]] <= p:","One high price can cover many earlier days."],["if up and prices[up[-1]] < p:","Only one day is removed, and a day with the same price ends the run."]],[3,"up.pop()"],[2,"if up:\n    out[i] = i - up[-1]",["if up:\n    out[up[-1]] = i - up[-1]","The count belongs to today, not to the older day."]],[2,"else:\n    out[i] = i + 1",["else:\n    out[i] = i","Days are numbered from 0, so one day is missing."]],[2,"up.append(i)",["up.append(p)","A price does not tell which day it was."]],[1,"return out"]],"key_slot":3,"spares":[[2,"for i, p in enumerate(prices[1:]):","The first day gets no count, and all other places move by one."],[4,"up.pop(0)","This drops the oldest day. The newest one is the one that is covered."],[8,"return up","These are places of days, not the counts."]],"time":"O(n): each day goes in once and out at most once","space":"O(n): falling prices all stay","invariant":"The kept days have falling prices, so the last one left after removals is the nearest higher day.","examples":[[[[100,80,60,70,75]],[1,1,1,2,3]]],"tests":[[[[100,80,60,70,75]],[1,1,1,2,3]],[[[]],[]],[[[5]],[1]],[[[7,7,7]],[1,2,3]],[[[9,8,7]],[1,1,1]],[[[1,2,3]],[1,2,3]],[[[5,3,4,6]],[1,1,2,4]],[[[1,4,3]],[1,2,1]],[[[1,4,2,3,4,4,1]],[1,2,1,2,5,6,1]],[[[3,3,1,3,1]],[1,2,1,4,1]],[[[3,5,2,4]],[1,2,1,2]],[[[3]],[1]]],"max":{"args":[{"gen":"sawtooth","size":100000,"top":100000,"period":1000}],"hash":792671361,"steps":997006}},"lc735":{"number":735,"name":"Asteroid Collision","family":"stack","statement":"Rocks in a row fly equally fast. No value is 0. abs(value) is the size; plus flies right, minus left. When two meet, the smaller breaks; equal ones both break. Return the survivors.","size":"100,000 rocks","params":["rocks"],"compare":"exact","plans":[["works","Let each new one crash into the last one alive.","The newest living rock is always the first one that it meets."],["slow","Settle one crash, then start the whole row again.","Right, but 100,000 rocks can need billions of looks."],["wrong","Settle each pair of neighbours only once.","[1, 2, -9] leaves 1 and -9, but the -9 breaks both."],["wrong","Add up both sides and let the heavier win.","[4, -3, -3] lets the left side win, but the 4 breaks both."]],"patterns":[["hash",false,"Who meets whom depends on the order, which a lookup by size loses."],["two-pointers",false,"One big rock can break many older ones, so the write place has to go back."],["stack",true,"A rock flying left meets the newest living rock first."],["binary-search",false,"To halve the living rocks you first need the stack that holds them."],["window",false,"The broken rocks are not one part that moves along the row."]],"slots":[[1,"live = []"],[1,"for a in rocks:"],[2,"while live and a < 0 < live[-1]:",["if live and a < 0 < live[-1]:","A big rock can break many smaller ones."],["while live and live[-1] * a < 0:","A left rock before a right rock flies away from it."],["if live and live[-1] * a < 0:","Rocks that fly apart meet here, and one rock breaks one other at most."]],[3,"top = live[-1]",["top = live.pop()","This takes the old rock out before it is clear that it breaks."]],[3,"if top <= -a:\n    live.pop()",["if top < -a:\n    live.pop()","With equal sizes, the old rock stays."]],[3,"if top >= -a:\n    a = 0",["if top > -a:\n    a = 0","With equal sizes, the new rock stays."]],[2,"if a:\n    live.append(a)",["if a > 0:\n    live.append(a)","Rocks that fly left and survive are lost."]],[1,"return live"]],"key_slot":2,"spares":[[1,"for a in rocks[1:]:","The first rock never flies."],[2,"while live and a < 0:","Two rocks that both fly left never meet."],[7,"return rocks","This list still holds each rock that broke."]],"time":"O(n): each rock goes in at most once and out at most once","space":"O(n): all rocks may survive","invariant":"The living rocks never meet each other, so a new rock can only hit the last one first.","examples":[[[[7,3,-5,2]],[7,2]]],"tests":[[[[7,3,-5,2]],[7,2]],[[[]],[]],[[[-4]],[-4]],[[[8,-8]],[]],[[[-2,-1,1,2]],[-2,-1,1,2]],[[[1,2,3,-9]],[-9]],[[[9,3,-4]],[9]],[[[-2,-2,3,-2,-3]],[-2,-2]],[[[-2,2,3,-2,2,3,-3,-2]],[-2,2,3]],[[[3,1]],[3,1]],[[[3,2,3,-3,3]],[3,2,3]],[[[-3,1,-2]],[-3,-2]]],"max":{"args":[{"gen":"concat","parts":[{"gen":"repeat","value":1,"size":50000},{"gen":"repeat","value":-2,"size":50000}]}],"hash":611084141,"steps":800003}},"lc704":{"number":704,"name":"Binary Search","family":"binary-search","statement":"The numbers go from small to large, with no repeats. Return the position of target, counted from 0, or -1 if absent. Reading the whole list is too slow.","size":"10,000 numbers","params":["nums","target"],"compare":"exact","plans":[["works","Check the middle and drop the half that cannot hold it.","Each look throws away half, so 10,000 numbers need about 14 looks."],["slow","Go from the first value onward until you meet target.","Right, but it can look at all 10,000 numbers."],["wrong","Jump ten places at a time and check the value you land on.","[1, 3, 5] with target 3: the jump from 1 goes past 3 and gives -1."]],"slots":[[1,"lo, hi = 0, len(nums) - 1",["lo, hi = 0, len(nums)","hi starts one past the last value, so a look can fall outside the list."]],[1,"while lo <= hi:",["while lo < hi:","When one value is left, nobody looks at it."]],[2,"mid = (lo + hi) // 2"],[2,"if nums[mid] == target: return mid"],[2,"if nums[mid] < target:",["if nums[mid] >= target:","This keeps the half that cannot hold the target."],["if nums[lo] < target:","The first value left says nothing about the values before the middle."],["if nums[lo] >= target:","If the first value is below target, it goes left, also when target is far right."]],[3,"lo = mid + 1",["lo = mid","With one or two values left, lo can stay where it is, and the loop never ends."]],[2,"else:"],[3,"hi = mid - 1",["hi = mid","A middle already checked stays in, and the loop can run for ever."]],[1,"return -1",["return lo","A missing target gets a position instead of -1."]]],"key_slot":4,"time":"O(log n): each look halves what is left","space":"O(1): two ends and a middle","invariant":"If target is in the list, it is always between lo and hi.","examples":[[[[-4,1,6,8,11,15],11],4]],"tests":[[[[-4,1,6,8,11,15],11],4],[[[5],5],0],[[[5],-5],-1],[[[1,3],3],1],[[[3,5],1],-1],[[[1,3],2],-1],[[[-9,-5,0,4],4],3],[[[0],6],-1],[[[-2,0,1,4,6],0],1],[[[-5,1,7,8],-3],-1],[[[-5,-4,-3,0,2,3,4,8],3],5],[[[2,4,5,7,8],-1],-1]],"max":{"args":[{"gen":"range","start":-9999,"stop":10001,"step":2},{"gen":"const","value":10000}],"hash":348981803,"steps":74}},"lc35":{"number":35,"name":"Search Insert Position","family":"binary-search","statement":"The numbers go from small to large, with no repeats. Return the position of target, or where it belongs, counted from 0. Looking at every number is far too slow.","size":"10,000 numbers","params":["nums","target"],"compare":"exact","plans":[["works","Halve toward the first value that is not below target.","That value's position is the answer, and each look halves the rest."],["slow","Count all the values that are below target one by one.","Right, but it can look at all 10,000 numbers."],["wrong","Halve until you hit target, and give -1 if you never do.","[1, 3, 5, 6] with target 2 gives -1, but 2 belongs at position 1."]],"slots":[[1,"lo, hi = 0, len(nums)",["lo, hi = 0, len(nums) - 1","A target above all values never gets the position after the last."]],[1,"while lo < hi:",["while lo <= hi:","When lo meets hi the search is done, but this goes on."]],[2,"mid = (lo + hi) // 2"],[2,"if nums[mid] < target:",["if nums[mid] <= target:","A target that is there gets the position after it."],["if mid < target:","This compares a position with a value."],["if mid <= target:","This compares a position with target, so the list is never read."]],[3,"lo = mid + 1",["lo = mid","With two places left, lo stays where it is and the loop never ends."]],[2,"else:"],[3,"hi = mid",["hi = mid - 1","The middle can be the answer, and this jumps over it."]],[1,"return lo",["return mid","The last middle can be one place before the answer."]]],"key_slot":3,"time":"O(log n): each look halves what is left","space":"O(1): two ends and a middle","invariant":"All values before lo are below target, and all values from hi on are not below it.","examples":[[[[2,4,7,9],5],2]],"tests":[[[[2,4,7,9],5],2],[[[1],1],0],[[[1],0],0],[[[1],2],1],[[[1,3],4],2],[[[1,3],2],1],[[[-5,0,7],-5],0],[[[-1,3,7],-5],0],[[[-5,-4,-2,-1,0,3,5,8],0],4],[[[4],7],1],[[[-5,-4,7,8],-4],1],[[[-4,-2,1,4,5,6,7],5],4]],"max":{"args":[{"gen":"range","start":-5000,"stop":5000},{"gen":"const","value":10000}],"hash":1760853532,"steps":56}},"lc74":{"number":74,"name":"Search a 2D Matrix","family":"binary-search","statement":"Each row of a grid goes up, and begins higher than the row above ends. Is target in the grid? The grid is huge, so open only a few cells.","size":"10,000 cells","params":["grid","target"],"compare":"exact","plans":[["works","Read the rows as one long line and halve that line.","Row after row is one rising line, so 10,000 cells need about 14 looks."],["slow","Look at each cell of every row until you meet target.","Right, but it can look at all 10,000 cells."],["wrong","Halve the top row to pick a column, then go down it.","[[1, 3, 5], [7, 9, 11]], target 9: it goes down from the 5 and misses the 9."]],"slots":[[1,"rows, cols = len(grid), len(grid[0])"],[1,"lo, hi = 0, rows * cols - 1",["lo, hi = 0, (rows - 1) * (cols - 1)","This is not the number of the last cell, so cells at the end are never seen."]],[1,"while lo <= hi:",["while lo < hi:","When one cell is left, nobody looks at it."]],[2,"mid = (lo + hi) // 2"],[2,"x = grid[mid // cols][mid % cols]",["x = grid[mid // rows][mid % cols]","A row does not have rows cells, so the row is wrong when the grid is not square."],["x = grid[mid // cols][mid % rows]","The place inside the row is counted with the wrong length."],["x = grid[mid // rows][mid % rows]","Both numbers take the count of rows as the length of a row."]],[2,"if x == target: return True"],[2,"if x < target:\n    lo = mid + 1",["if x < target:\n    lo = mid","With one or two cells left, lo can stay where it is, and the loop never ends."]],[2,"else:\n    hi = mid - 1",["else:\n    hi = mid","A cell already checked stays in, and the loop can run for ever."]],[1,"return False"]],"key_slot":4,"spares":[[3,"mid = lo + hi // 2","Python divides hi alone, so this is not the middle."],[5,"if x == target: return mid","The question asks True or False, not a place."],[8,"return True","After the loop no cell is left, so target is not there."]],"time":"O(log(m*n)): each look halves the cells","space":"O(1): two ends and a middle","invariant":"The rows form one rising line, so if target is in the grid it lies between lo and hi.","examples":[[[[[1,3,5],[7,9,11]],9],true]],"tests":[[[[[1,3,5],[7,9,11]],9],true],[[[[1]],1],true],[[[[1]],2],false],[[[[1]],0],false],[[[[1],[3],[5]],3],true],[[[[1,3,5]],5],true],[[[[1,3],[5,7]],3],true],[[[[10,12]],9],false],[[[[0,1],[8,13],[14,19]],16],false],[[[[8]],13],false],[[[[4],[16],[18]],10],false],[[[[8,9]],-1],false]],"max":{"args":[{"gen":"grid_range","rows":100,"cols":100,"start":0,"step":1},{"gen":"const","value":10000}],"hash":184981848,"steps":90}},"lc153":{"number":153,"name":"Find Minimum in Rotated Sorted Array","family":"binary-search","statement":"Different numbers stood from small to large. Then some from the end, or none, moved to the front in the same order. Return the smallest. Checking every number takes too long.","size":"5,000 numbers","params":["nums"],"compare":"exact","plans":[["works","Compare the middle and last values to pick which half stays.","A middle above the last has the smallest after it. If not, the middle or before."],["slow","Read every number and hold on to the smallest one seen.","Right, but it looks at all 5,000 numbers."],["wrong","Take the smaller one of the first and the last number.","[3, 1, 2] gives 2, but the smallest is 1."]],"slots":[[1,"lo, hi = 0, len(nums) - 1"],[1,"while lo < hi:",["while lo <= hi:","With one value left the search is done, but this never stops."]],[2,"mid = (lo + hi) // 2"],[2,"if nums[mid] > nums[hi]:",["if nums[mid] > nums[lo]:","In a list where nothing moved, this walks away from the start."],["if nums[mid] < nums[hi]:","This keeps the side that cannot hold the smallest."],["if nums[mid] < nums[lo]:","When the smallest is right of the middle, this goes left and loses it."]],[3,"lo = mid + 1",["lo = mid","With two values left, lo stays where it is and the loop never ends."]],[2,"else:"],[3,"hi = mid",["hi = mid - 1","The middle can be the smallest, and this jumps over it."]],[1,"return nums[lo]",["return lo","This is the position of the smallest, not its value."]]],"key_slot":3,"spares":[[0,"lo, hi = 1, len(nums) - 1","The smallest number can stand at the first place."],[2,"mid = lo + hi // 2","Python divides hi alone, so this is not the middle."],[7,"return nums[mid]","The last middle is not always the smallest number."]],"time":"O(log n): each look halves what is left","space":"O(1): two ends and a middle","invariant":"The smallest value is always between lo and hi.","examples":[[[[4,5,1,2,3]],1]],"tests":[[[[4,5,1,2,3]],1],[[[7]],7],[[[2,1]],1],[[[1,2,3]],1],[[[3,1,2]],1],[[[-1,-9,-5]],-9],[[[2,3,4,5,1]],1],[[[6,-4]],-4],[[[2,3,4,6,7,-2,0]],-2],[[[1,0]],0],[[[7,-5,-1,4]],-5],[[[4,6,7,-4,-3,-2,-1,1]],-4]],"max":{"args":[{"gen":"rotate","of":{"gen":"range","start":-2500,"stop":2500},"by":1}],"hash":4214091193,"steps":52}},"lc875":{"number":875,"name":"Koko Eating Bananas","family":"binary-search","statement":"Each hour Koko eats up to k bananas from one pile. Find the smallest k that empties all within h hours. h is never below the number of piles.","size":"10,000 piles of up to 1,000,000,000 bananas","params":["piles","h"],"compare":"exact","plans":[["works","Try a middle k, count each pile's hours, and keep one half.","A bigger k never needs more hours, so half of the k values drop each time."],["slow","Test k = 1, 2, 3 and on, until the hours are enough.","Right, but big piles mean about a billion values of k."],["wrong","Divide all of the bananas by h, and round the k up.","[1, 9] with h = 3 gives 4, but then the 9 pile alone needs 3 hours."]],"slots":[[1,"lo, hi = 1, max(piles)",["lo, hi = 1, sum(piles) // h","The needed k is never below this and is often above it: [10] with h = 3 needs 4."]],[1,"while lo < hi:"],[2,"k = (lo + hi) // 2"],[2,"hours = 0"],[2,"for p in piles:\n    hours += (p + k - 1) // k",["for p in piles:\n    hours += p // k","A part of a pile that is left over still takes an hour."],["for p in piles:\n    hours = (p + k - 1) // k","Only the last pile is counted."],["for p in piles:\n    hours = p // k","Only the last pile is counted, and a part left over there gets no hour."]],[2,"if hours <= h:",["if hours < h:","Finishing exactly on time is rejected."]],[3,"hi = k",["hi = k - 1","This k works and can be the answer, but it is thrown away."]],[2,"else:\n    lo = k + 1",["else:\n    lo = k","With two values left, lo stays where it is and the loop never ends."]],[1,"return lo",["return k","The last k tried can be too small. If the loop never runs, there is no k."]]],"key_slot":4,"spares":[[1,"while lo < hi - 1:","It stops while two speeds are left, and one of them is never tried."],[2,"k = lo + hi // 2","Python divides hi alone, so this is not the middle."],[3,"hours = 1","No hour has passed yet, so a speed that works looks too slow."]],"time":"O(n log m): m is the largest pile","space":"O(1): a few numbers","invariant":"The smallest k that is fast enough is always between lo and hi.","examples":[[[[4,9,5],6],4]],"tests":[[[[4,9,5],6],4],[[[1],1],1],[[[3],1],3],[[[4],2],2],[[[1,9],3],5],[[[3,6,7,11],4],11],[[[5,5,5],3],5],[[[11],6],2],[[[12,1],5],3],[[[11,4],5],4],[[[9,11,4,12],9],5],[[[5,8,10,7],10],4]],"max":{"args":[{"gen":"sawtooth","size":10000,"top":1000000000,"period":97},{"gen":"const","value":15000}],"hash":708773713,"steps":610183}},"lc69":{"number":69,"name":"Sqrt(x)","family":"binary-search","statement":"Find the biggest whole number that, times itself, is not more than x. x is 0 or more.","size":"100,000,000","params":["x"],"compare":"exact","patterns":[["hash",false,"There is nothing to remember: each try is judged by itself."],["two-pointers",false,"There are no two items that must be found or matched."],["stack",false,"No try has to wait for a later one."],["binary-search",true,"Small numbers fit and big ones do not, so halve toward the border."],["window",false,"There is no run of neighbors to grow or shrink."]],"slots":[[1,"lo, hi = 0, x",["lo, hi = 0, x // 2","For x = 1 the answer 1 is left outside."]],[1,"while lo < hi:",["while lo <= hi:","When lo meets hi the answer is found, but the loop goes on."]],[2,"mid = (lo + hi + 1) // 2",["mid = (lo + hi) // 2","With two numbers left, mid is lo, and nothing changes any more."]],[2,"if mid * mid <= x:",["if mid * mid >= x:","It moves up when the square is above x, and down when the square is below x."],["if mid <= x:","This tests the number, not the number times itself."],["if mid >= x:","Each number below x counts as too big, so the answer comes out too small."]],[3,"lo = mid",["lo = mid + 1","mid fits and can be the answer, but this drops it."]],[2,"else:"],[3,"hi = mid - 1",["hi = mid","A number that is too big stays in, and the loop can run for ever."]],[1,"return lo"]],"key_slot":3,"time":"O(log x): each try halves the range","space":"O(1): two ends and a middle","invariant":"The answer is always between lo and hi.","examples":[[[20],4]],"tests":[[[20],4],[[0],0],[[1],1],[[2],1],[[4],2],[[9],3],[[15],3],[[99980000],9998],[[29],5],[[40],6],[[31],5],[[27],5]],"max":{"args":[{"gen":"const","value":100000000}],"hash":1760853532,"steps":111}},"lc34":{"number":34,"name":"Find First and Last Position of Element in Sorted Array","family":"binary-search","statement":"The numbers go from small to large and can repeat. Return the first and last position of target, counted from 0, or [-1, -1] if absent. A walk along copies is too slow.","size":"100,000 numbers","params":["nums","target"],"compare":"exact","plans":[["works","Halve two times, once for each end of the copies.","Each search drops half of the numbers at each look, also among many copies."],["slow","Halve to find a copy, then walk to both ends.","Right, but among 100,000 copies the walk takes 100,000 looks."],["wrong","Halve to find a copy, then check its two neighbours.","[2, 2, 2, 2, 2] with target 2 gives [1, 3], but it is [0, 4]."]],"patterns":[["hash",false,"A table of positions reads every value, far more looks than needed."],["two-pointers",false,"Moving in from both ends one step at a time reads too many values."],["stack",false,"No value has to wait for a later one."],["binary-search",true,"Halve to find where the copies start, then where they end."],["window",false,"A window would walk to the copies one value at a time."]],"slots":[[1,"lo, hi = 0, len(nums)"],[1,"while lo < hi:\n    mid = (lo + hi) // 2"],[2,"if nums[mid] < target:\n    lo = mid + 1",["if nums[mid] <= target:\n    lo = mid + 1","The first search runs past every copy, so target seems to be absent."]],[2,"else:\n    hi = mid"],[1,"first, hi = lo, len(nums)",["first, hi = lo, len(nums) - 1","A copy in the very last place is missed."]],[1,"while lo < hi:\n    mid = (lo + hi) // 2"],[2,"if nums[mid] <= target:\n    lo = mid + 1",["if nums[mid] < target:\n    lo = mid + 1","The same search runs two times, so target always seems to be absent."],["if nums[mid] <= nums[first]:\n    lo = mid + 1","If target is absent, the copies of another value are reported."],["if nums[mid] < nums[first]:\n    lo = mid + 1","If target is there, both searches stop at one place, so it seems absent."]],[2,"else:\n    hi = mid",["else:\n    hi = mid - 1","The middle can be the border, and this jumps over it."]],[1,"if first == lo: return [-1, -1]",["if first == len(nums): return [-1, -1]","An absent target below or between the values is not caught."]],[1,"return [first, lo - 1]",["return [first, lo]","The end is one place too far: it is just after the last copy."]]],"key_slot":6,"spares":[[0,"lo = hi = 0","hi starts at the first place too, so no search ever runs."],[4,"first = lo","hi stays where the first search ended, so the second one never runs."],[9,"return [lo, hi]","Both ends stand behind the last copy now."]],"time":"O(log n): two halving searches","space":"O(1): a few positions","invariant":"All values before first are below target, all from lo on are above it, so the copies lie between.","examples":[[[[1,2,2,2,5],2],[1,3]]],"tests":[[[[1,2,2,2,5],2],[1,3]],[[[],1],[-1,-1]],[[[2],2],[0,0]],[[[2],3],[-1,-1]],[[[2,2,2],2],[0,2]],[[[1,3,3],3],[1,2]],[[[1,3],2],[-1,-1]],[[[-4,-4,0],-4],[0,1]],[[[3,4],3],[0,0]],[[[2,2,3,4,4,4,4],4],[3,6]],[[[],5],[-1,-1]],[[[0,2,2,3,3,3,3,4],5],[-1,-1]]],"max":{"args":[{"gen":"concat","parts":[{"gen":"range","start":0,"stop":30000},{"gen":"repeat","value":30000,"size":40000},{"gen":"range","start":30001,"stop":60001}]},{"gen":"const","value":30000}],"hash":4044366032,"steps":140}},"lc1011":{"number":1011,"name":"Capacity To Ship Packages Within D Days","family":"binary-search","statement":"A ship sails once a day and takes packages in order. Find the smallest weight limit that sends all within d days.","size":"10,000 packages of up to 500 kg","params":["weights","d"],"compare":"exact","plans":[["works","Test a middle value and keep the half that works.","A higher limit never needs more days, so half of the limits drop each time."],["slow","Raise the limit by one until d days are enough.","Right, but thousands of limits with 10,000 packages each are too many steps."],["wrong","Divide the whole weight by d and round the limit up.","[1, 5] with d = 3 gives 2, but the 5 needs a limit of 5."],["wrong","Give each day the same number of packages in order.","[5, 1, 1, 1] with d = 2 gives 6, but 5 is enough."]],"patterns":[["hash",false,"No weight has to be looked up again."],["two-pointers",false,"The order is fixed, so there is no pair of ends to move."],["stack",false,"Packages leave in the order they came; none waits for a later one."],["binary-search",true,"A bigger ship never needs more days, so halve the range of limits."],["window",false,"A day is a run of packages, but its limit is what you must find."]],"slots":[[1,"lo, hi = max(weights), sum(weights)",["lo, hi = 1, max(weights)","A ship that just holds the heaviest package may need too many days."]],[1,"while lo < hi:\n    cap = (lo + hi) // 2"],[2,"used, load = 1, 0",["used, load = 0, 0","The day that is still being loaded is never counted."]],[2,"for w in weights:"],[3,"if load + w > cap:\n    used, load = used + 1, 0",["if load + w >= cap:\n    used, load = used + 1, 0","A ship filled exactly to the limit is refused."],["if load > cap:\n    used, load = used + 1, 0","The ship is already too heavy when this notices it."],["if load >= cap:\n    used, load = used + 1, 0","A new day starts only when the ship is full, so it can get too heavy."]],[3,"load += w",["load = w","The ship forgets the packages already on board."]],[2,"if used <= d:\n    hi = cap",["if used <= d:\n    hi = cap - 1","This limit works and can be the answer, but it is thrown away."]],[2,"else:\n    lo = cap + 1",["else:\n    lo = cap","With two limits left, lo stays where it is and the loop never ends."]],[1,"return lo"]],"key_slot":4,"spares":[[0,"lo, hi = 0, sum(weights)","A limit below the heaviest package can never carry it."],[3,"for w in weights[1:]:","The first package never goes on a ship."],[8,"return cap","The last limit that was tried can be one that fails."]],"time":"O(n log s): s is the total weight","space":"O(1): a few numbers","invariant":"The smallest limit that is big enough is always between lo and hi.","examples":[[[[2,5,1,4,3],2],8]],"tests":[[[[2,5,1,4,3],2],8],[[[5],1],5],[[[5],3],5],[[[1,2,3],1],6],[[[3,3,3],3],3],[[[2,1,3,1],3],3],[[[2,2,2,2],2],4],[[[2,1,2],2],3],[[[4,4,1,6,2],2],9],[[[5,4,4,6,1,3,2],3],10],[[[4,4,4,1,4,5,2],4],8],[[[1,4,1,5,1],4],5]],"max":{"args":[{"gen":"sawtooth","size":10000,"top":500,"period":71},{"gen":"const","value":100}],"hash":1010784145,"steps":711952}},"lc121":{"number":121,"name":"Best Time to Buy and Sell Stock","family":"window","statement":"You get the price of one share on each of 1 or more days. Buy on one day, sell on a later day. What is the most you can earn? If nothing, give 0.","size":"100,000 days","params":["prices"],"compare":"exact","plans":[["works","Keep the lowest price so far. Compare today with it.","One walk is enough: the best day to buy is the cheapest one before today."],["slow","Try each buy day with every later day as the sell day.","Right, but 100,000 days give 5 billion pairs to try."],["wrong","Find the cheapest and the dearest price. Subtract them.","[5, 1] gives 4, but the high price comes first, so the answer is 0."]],"slots":[[1,"low = prices[0]",["low = 0","No day had a price of 0, so the gain looks too large."]],[1,"best = 0"],[1,"for p in prices:"],[2,"low = min(low, p)",["low = max(low, p)","This keeps the highest price seen, but you want to buy cheap."],["low = min(prices)","The cheapest day of all can come after the day you sell."],["low = max(prices)","low is the highest price of all days, so no sale ever earns money."]],[2,"best = max(best, p - low)",["best = p - low","Only the last day counts, so a better sale before it is lost."],["best = max(best, low - p)","low - p is never above 0, so best stays 0."],["best = low - p","Only the last day stays, and low - p is never above 0."]],[1,"return best",["return max(prices) - low","The highest price can come before the day you buy."]]],"key_slot":3,"time":"O(n): one look at each day","space":"O(1): two numbers","invariant":"After each day, low is the cheapest price so far and best is the largest gain of any sale up to that day.","examples":[[[[5,2,6,1,4]],4],[[[9,6,3]],0]],"tests":[[[[5,2,6,1,4]],4],[[[9,6,3]],0],[[[5]],0],[[[5,1]],0],[[[2,5]],3],[[[1,5,2]],4],[[[3,3,3]],0],[[[3,9,1,2]],6],[[[9,9]],0],[[[1,1,4]],3],[[[5,2,2,9]],7],[[[0,7,7,1,0]],7]],"max":{"args":[{"gen":"sawtooth","size":100000,"top":10000,"period":10001}],"hash":1760853532,"steps":500004}},"lc219":{"number":219,"name":"Contains Duplicate II","family":"window","statement":"You get a list of numbers and a limit k. Is some number there twice, with its two places at most k apart? Answer True or False.","size":"100,000 numbers","params":["nums","k"],"compare":"exact","plans":[["works","Hold only the last k numbers. Check each new one there.","A copy that is close enough is always among the last k values."],["slow","Read the next k places after each place, looking for a copy.","Right, but with k = 50,000 this is billions of looks."],["wrong","Remember all values. Answer True when one comes back.","[1, 2, 3, 1] with k = 2 gives True, but the two 1s are 3 apart."]],"slots":[[1,"near = set()",["near = set(nums)","All values are in it before the walk, so the first one matches."]],[1,"for i, x in enumerate(nums):"],[2,"if x in near:"],[3,"return True"],[2,"near.add(x)",["near.add(i)","The place number goes in, but the question is about values."]],[2,"if len(near) > k:",["if len(near) >= k:","The cut starts one step early, when i - k is -1, so it aims at the last value of the list."]],[3,"near.remove(nums[i - k])",["near.remove(nums[i - k + 1])","This value is still close enough to matter, and at k = 0 it reads past the end."],["near.remove(i - k)","near holds values, not places, so this takes out a wrong value or stops with an error."],["near.remove(i - k + 1)","A place number is not a value, and this place is one step too late."]],[1,"return False"]],"key_slot":6,"time":"O(n): each value goes in once and out at most once","space":"O(k): at most k values are held","invariant":"Before each new value, near holds exactly the last k values, so a hit means a copy at most k places back.","examples":[[[[7,4,7,9],2],true],[[[5,1,2,5],2],false]],"tests":[[[[7,4,7,9],2],true],[[[5,1,2,5],2],false],[[[1],0],false],[[[1,1],0],false],[[[1,1],1],true],[[[1,2,1],2],true],[[[1,2,3,1],2],false],[[[1,2,3,1,1],1],true],[[[-1,-1],2],true],[[[-2,1,3,-2],1],false],[[[-1,-2,3,1],1],false],[[[0,0,0,1],4],true]],"max":{"args":[{"gen":"range","start":0,"stop":100000},{"gen":"const","value":50000}],"hash":184981848,"steps":800005}},"lc3":{"number":3,"name":"Longest Substring Without Repeating Characters","family":"window","statement":"You get a text. Find the longest piece of it, side by side, in which no character comes twice. Give its length.","size":"100,000 characters","params":["s"],"compare":"exact","plans":[["works","Grow a piece. On a repeat, cut its left end until clean.","Each character joins the piece once and leaves it at most once."],["slow","Start at each place and read on until one repeats.","Right, but it reads the same characters again and again: millions of looks."],["wrong","Read once. On a repeat, start again with an empty piece.","\"dvdf\" gives 2, but \"vdf\" has length 3."],["wrong","Count the different characters in the whole text.","\"hallway\" gives 5, but no clean piece is longer than 4."]],"slots":[[1,"seen = set()"],[1,"left = 0"],[1,"best = 0"],[1,"for i, c in enumerate(s):"],[2,"while c in seen:",["if c in seen:","One step is not always enough: the old copy can be further in."],["while s[left] == c:","At the first letter, s[left] is c itself, so a letter that is not held is taken out."],["if s[left] == c:","At the first letter the left end is c itself, and removing it stops with an error."]],[3,"seen.remove(s[left])",["seen.remove(c)","The copy is forgotten, but the left end letter is the one leaving."]],[3,"left += 1",["left = i","The piece jumps to place i, but the held letters start earlier."]],[2,"seen.add(c)"],[2,"best = max(best, i - left + 1)"],[1,"return best",["return len(seen)","This is the last piece, and an earlier one can be longer."]]],"key_slot":4,"spares":[[0,"seen = set(s)","All characters count as seen before the walk begins."],[7,"seen.add(i)","This keeps the place, not the character."],[8,"best = max(best, i - left)","The piece from left to i is one longer than this."]],"time":"O(n): each letter goes in once and out at most once","space":"O(n): the letters of the piece","invariant":"seen holds the letters from left to i, all different, and left is as far back as it can be, so no longer clean piece ends at i.","examples":[[["hallway"],4],[["banana"],3]],"tests":[[["hallway"],4],[["banana"],3],[[""],0],[["a"],1],[["bbbbb"],1],[["dvdf"],3],[["abba"],2],[["au"],2],[["a b c"],3],[["bb b d"],3],[["ab dccdc"],5],[["c dcadcc"],4]],"max":{"args":[{"gen":"text_cycle","size":100000,"first":33,"count":94}],"hash":134124160,"steps":1199537}},"lc424":{"number":424,"name":"Longest Repeating Character Replacement","family":"window","statement":"A text has capital letters. Change at most k of them to any letters. How many equal letters side by side can you get?","size":"100,000 letters","params":["s","k"],"compare":"exact","plans":[["works","Grow a piece. Cut its left when k changes are too few.","A piece works when its length minus its top letter count is at most k."],["slow","Try each start and read on while k changes are enough.","Right, but with a large k this is billions of steps."],["wrong","Pick the top letter of the text. Change k others to it.","\"ABAB\" with k = 0 gives 2, but the two A are not side by side."],["wrong","Find the longest run of one letter. Add k to its size.","\"ABAB\" with k = 2 gives 3, but all 4 letters can be made equal."]],"slots":[[1,"have = {}"],[1,"left, top, best = 0, 0, 0"],[1,"for i, c in enumerate(s):"],[2,"have[c] = have.get(c, 0) + 1"],[2,"top = max(top, have[c])",["top = have[c]","The newest letter can be rarer than the top letter."]],[2,"while i - left + 1 - top > k:",["while i - left + 1 - top >= k:","The k-th change is allowed, but this refuses it."],["while i - left + 1 > k:","This counts each letter as a change, also the ones that stay."],["while i - left + 1 >= k:","The piece must stay shorter than k letters, and at k = 0 the loop runs past the end."]],[3,"have[s[left]] -= 1",["have[c] -= 1","The letter that leaves is at the left end, not the newest."]],[3,"left += 1"],[2,"best = max(best, i - left + 1)",["best = max(best, i - left)","Both ends belong to the piece, so this is one short."]],[1,"return best",["return top + k","The text can be too short to hold that many letters."]]],"key_slot":5,"spares":[[2,"for i, c in enumerate(s[1:]):","The first letter never counts."],[3,"have[c] = 1","A letter counts as one, however often it comes."],[7,"left = i","This jumps over letters that nobody took out."]],"time":"O(n): each letter goes in once and out at most once","space":"O(1): at most 26 counts","invariant":"top is the largest count ever seen in a piece; only a larger one can give a longer answer, so an old top does no harm.","examples":[[["XXYXYY",1],4],[["ABCB",1],3]],"tests":[[["XXYXYY",1],4],[["ABCB",1],3],[["A",0],1],[["AAAA",2],4],[["AB",0],1],[["AAAB",1],4],[["ABBB",0],3],[["ABCD",4],4],[["CBC",0],1],[["BCABA",3],5],[["ABAB",2],4],[["BCCBABA",2],4]],"max":{"args":[{"gen":"text_repeat","parts":[["AAAB",25000]]},{"gen":"const","value":5000}],"hash":2204557868,"steps":1039996}},"lc567":{"number":567,"name":"Permutation in String","family":"window","statement":"Two texts have small letters. Are the letters of s1, in any order, side by side in s2? Answer True or False.","size":"5,000 letters in s1, 10,000 in s2","params":["s1","s2"],"compare":"exact","plans":[["works","Grow a piece of s2 and cut its left on each extra letter.","A piece with no extra letter and the length of s1 uses exactly its letters."],["slow","Count anew the letters of each piece as long as s1.","Right, but an s1 of 5,000 letters makes that 25 million steps."],["wrong","Check that each letter of s1 is found in s2.","s1 = \"ab\", s2 = \"acb\" gives True, but a and b are not side by side."],["wrong","Find a piece with the same kinds of letters as s1.","s1 = \"aab\", s2 = \"abb\" gives True, but s2 has only one a."]],"slots":[[1,"need = {}"],[1,"for c in s1:\n    need[c] = need.get(c, 0) + 1",["for c in s1:\n    need[c] = 1","A letter that comes twice in s1 is needed twice."]],[1,"left = 0"],[1,"for i, c in enumerate(s2):"],[2,"need[c] = need.get(c, 0) - 1"],[2,"while need[c] < 0:",["if need[c] < 0:","One step does not always give the extra letter back."],["while need[c] <= 0:","A letter that is just used up is fine, but this cuts it."],["if need[c] <= 0:","A letter that is just used up is fine, but here a letter is cut."]],[3,"need[s2[left]] += 1",["need[c] += 1","The letter that leaves is at the left end of the piece."]],[3,"left += 1"],[2,"if i - left + 1 == len(s1):\n    return True",["if i - left == len(s1):\n    return True","Both ends belong to the piece, so it is never this long."],["if i - left + 1 == len(need):\n    return True","need has one entry for each different letter, not one for each letter of s1."],["if i - left == len(need):\n    return True","It counts the piece one short, and len(need) counts only the different letters."]],[1,"return False"]],"key_slot":5,"spares":[[3,"for i, c in enumerate(s1):","This walks over the wrong text."],[4,"need[c] = need.get(c, 0) + 1","A letter of s2 must use up one that is needed."],[7,"left = i","This jumps over letters that nobody gave back."]],"time":"O(n): each letter of s2 goes in once and out at most once","space":"O(1): at most 26 counts","invariant":"No count is below 0, so the piece has no extra letter; when it is as long as s1, it has exactly the letters of s1.","examples":[[["own","renowned"],true],[["ace","abcde"],false]],"tests":[[["own","renowned"],true],[["ace","abcde"],false],[["a","a"],true],[["ab","a"],false],[["aab","abb"],false],[["ab","cab"],true],[["a","ba"],true],[["adc","dcda"],true],[["abc","ccccbbbbaaaa"],false],[["aa","caad"],true],[["aba","dcaacaa"],false],[["baa","d"],false]],"max":{"args":[{"gen":"text_repeat","parts":[["a",5000]]},{"gen":"text_repeat","parts":[["a",4999],["b",1],["a",4999],["b",1]]}],"hash":184981848,"steps":105006}},"lc1456":{"number":1456,"name":"Maximum Number of Vowels in a Substring of Given Length","family":"window","statement":"A text has small letters. Look at any k letters side by side. What is the most vowels (a, e, i, o, u) they can have?","size":"100,000 letters, k up to 50,000","params":["s","k"],"compare":"exact","plans":[["works","Move on by one letter and fix both ends.","Only the letter that comes in and the one that goes out change the count."],["slow","Count the vowels anew in each part of k letters.","Right, but with k = 50,000 that is 2.5 billion looks."],["wrong","Cut the text into parts of k letters and count.","\"baab\" with k = 2 gives 1, but \"aa\" has 2."],["wrong","Find the longest row of vowels, k at most.","\"aba\" with k = 3 gives 1, but it has 2 vowels."]],"patterns":[["hash",false,"Nothing earlier has to be looked up: each letter is a vowel or it is not."],["two-pointers",true,"Two places k apart walk forward; one adds a letter, one drops a letter."],["stack",false,"Letters leave in the order they came, not the newest first."],["binary-search",false,"The length is fixed at k, so there is no size to search for."],["window",true,"Keep the vowel count of the last k letters as they move on."]],"slots":[[1,"left = 0"],[1,"now = 0"],[1,"best = 0"],[1,"for i, c in enumerate(s):"],[2,"if c in \"aeiou\":\n    now += 1"],[2,"if i - left + 1 > k:",["if i - left + 1 >= k:","The piece is cut as soon as it reaches k letters."],["if now > k:","The limit is on the letters of the piece, not on its vowels."],["if now >= k:","This cuts when there are k vowels, but the limit is on all letters."]],[3,"if s[left] in \"aeiou\":\n    now -= 1",["if c in \"aeiou\":\n    now -= 1","The letter that leaves is the old one, not the new one."]],[3,"left += 1",["left = i","The left end jumps to place i, but now still counts the letters that it jumped over."]],[2,"best = max(best, now)",["best = max(best, i - left + 1)","This is the length of the piece, not its number of vowels."]],[1,"return best",["return now","The last piece can have fewer vowels than an earlier one."]]],"key_slot":5,"spares":[[2,"best = k","This is the most that can be, not what the text has."],[3,"for i, c in enumerate(s[k:]):","The first k letters never count."],[7,"left += k","The next k letters start one place later, not k places."]],"time":"O(n): each letter goes in once and out at most once","space":"O(1): a few numbers","invariant":"After each step, now counts the vowels of the last k letters at most, and best is the largest such count.","examples":[[["seaside",4],3],[["boatidea",3],2]],"tests":[[["seaside",4],3],[["boatidea",3],2],[["a",1],1],[["b",1],0],[["rhythm",4],0],[["aeiou",5],5],[["aaabbb",2],2],[["bbbaa",2],2],[["abab",1],1],[["cdaedci",7],3],[["be",2],1],[["idcaei",3],3]],"max":{"args":[{"gen":"text_cycle","size":100000,"first":97,"count":26},{"gen":"const","value":50000}],"hash":3487760953,"steps":1378853}},"lc1052":{"number":1052,"name":"Grumpy Bookstore Owner","family":"window","statement":"Guests come every minute. Where bad has a 1, they leave sad. You can make k minutes in a row good once. How many guests can leave happy?","size":"100,000 minutes, k up to 50,000","params":["guests","bad","k"],"compare":"exact","plans":[["works","Move k minutes along and track the sad guests they win.","The good minutes count anyway, so only the guests that are won decide."],["slow","Add up all guests anew for each start of the k minutes.","Right, but 50,000 starts with 50,000 minutes each are 2.5 billion steps."],["wrong","Put the k minutes where most guests come.","[9, 1], bad = [0, 1], k = 1 gives 9, but 10 can leave happy."]],"patterns":[["hash",false,"No value has to be looked up again."],["two-pointers",true,"Two places k apart walk forward; one adds a minute, one drops a minute."],["stack",false,"Minutes leave in the order they came, not the newest first."],["binary-search",false,"The length is fixed at k, so there is no size to search for."],["window",true,"Keep the guests saved by the last k minutes, and note the largest number."]],"slots":[[1,"happy, saved, best = 0, 0, 0"],[1,"for i, g in enumerate(guests):"],[2,"if bad[i] == 0:\n    happy += g",["happy += g","This adds the bad minutes too, so saved guests are counted two times."]],[2,"saved += g * bad[i]",["saved += g","Guests of good minutes are happy already, so they are counted two times."]],[2,"if i >= k and bad[i - k] == 1:\n    saved -= guests[i - k]",["if i >= k - 1 and bad[i - k] == 1:\n    saved -= guests[i - k]","At i = k - 1, i - k is -1, so it can take away the last minute of the list."],["if i >= k and bad[i - k] == 1:\n    saved -= g","This takes away the newest guests, not those of the minute that leaves."],["if i >= k - 1 and bad[i - k] == 1:\n    saved -= g","It starts one step early, and it takes away the newest guests."]],[2,"best = max(best, saved)",["best = max(best, happy + saved)","happy is added again at the end, so good minutes are counted two times."]],[1,"return happy + best",["return happy + saved","These are the last k minutes, and earlier ones can save more guests."]]],"key_slot":4,"spares":[[1,"for i, g in enumerate(guests[k:]):","The first k minutes never count."],[5,"best = saved","Then only the last k minutes count, not the best ones."],[6,"return best","The guests who are happy anyway are missing."]],"time":"O(n): each minute goes in once and out at most once","space":"O(1): a few numbers","invariant":"After each minute, saved counts the sad guests of the last k minutes, and best is the largest such number so far.","examples":[[[[3,4,1,2],[1,1,0,1],2],8],[[[5,2],[0,0],1],7]],"tests":[[[[3,4,1,2],[1,1,0,1],2],8],[[[5,2],[0,0],1],7],[[[5],[1],1],5],[[[5],[0],1],5],[[[2,2,2],[1,1,1],3],6],[[[1,2,9],[1,1,1],2],11],[[[9,2,1],[1,1,1],2],11],[[[0,0],[1,1],1],0],[[[4,1,4],[1,0,1],1],5],[[[4,2],[0,1],1],6],[[[3,0,5,2],[1,1,1,0],3],10],[[[0,4,5],[0,0,0],2],9]],"max":{"args":[{"gen":"sawtooth","size":100000,"top":1000,"period":997},{"gen":"cycle_list","items":[1,0,1],"size":100000},{"gen":"const","value":50000}],"hash":797855227,"steps":666670}},"lc209":{"number":209,"name":"Minimum Size Subarray Sum","family":"window","statement":"All numbers in a list and the goal are above 0. Find the fewest side by side that add up to goal or more. Give how many, or 0 if none do.","size":"100,000 numbers","params":["nums","goal"],"compare":"exact","plans":[["works","Add on the right and drop on the left while it is enough.","All numbers are above 0, so dropping on the left only makes the sum smaller."],["wrong","Add up until it is enough, then start anew after it.","[1, 1, 5, 5] with goal 6 gives 3, but 1 and 5 are enough."],["wrong","Take the largest numbers first until they are enough.","[5, 1, 5] with goal 10 gives 2, but the two 5s are not side by side."]],"patterns":[["hash",false,"A sum above the goal is fine too, so there is no exact partner to look up."],["two-pointers",true,"Two ends walk forward; the sum between them grows and shrinks."],["stack",false,"Numbers leave from the left end of a part, not the newest first."],["binary-search",true,"Sums from the start only grow, so the end for each start can be searched."],["window",true,"Add on the right, and drop from the left while the sum is enough."]],"slots":[[1,"left, total = 0, 0"],[1,"best = len(nums) + 1",["best = 0","No length is below 0, so a smaller one is never kept."]],[1,"for i, x in enumerate(nums):"],[2,"total += x"],[2,"while total >= goal:",["if total >= goal:","One large number can free several numbers on the left."],["while total > goal:","A sum of exactly goal is enough too."],["if total > goal:","It cuts one time only, and a sum of exactly goal is not counted."]],[3,"best = min(best, i - left + 1)",["best = max(best, i - left + 1)","best starts above every length, so max never changes it and the answer is always 0."],["best = min(best, i - left)","Both ends belong to the part, so this is one short."],["best = max(best, i - left)","The start value of best is larger than all of these, so the answer is 0."]],[3,"total -= nums[left]"],[3,"left += 1",["left = i + 1","left jumps past i, but total still holds later numbers, so the loop can read past the end."]],[1,"if best > len(nums):\n    return 0"],[1,"return best"]],"key_slot":4,"spares":[[0,"left, total = 0, nums[0]","The first number counts two times."],[3,"total = x","The sum of the numbers before is lost."],[6,"total -= x","The part must lose its first number, not its last one."]],"time":"O(n): each number goes in once and out at most once","space":"O(1): a few numbers","invariant":"All values are above 0, so a later start gives a smaller sum: when the part from left to i is too small, left never has to move back.","examples":[[[[1,4,2,5,3],8],2],[[[1,1,1],9],0]],"tests":[[[[1,4,2,5,3],8],2],[[[1,1,1],9],0],[[[1],1],1],[[[1],2],0],[[[1,1,1,5],5],1],[[[5,1,1],5],1],[[[1,2,3],6],3],[[[2,2,2],4],2],[[[3],1],1],[[[3,1,4,2],9],4],[[[1,2],14],0],[[[1,2,5,1,5],10],3]],"max":{"args":[{"gen":"cycle_list","items":[1,2,3],"size":100000},{"gen":"const","value":6}],"hash":906799682,"steps":799998}}}};
},
};
