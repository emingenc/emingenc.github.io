import { EXAMPLE_KIND } from '../../judge/counts.js';
import { make, makeButton } from './dom.js';
import { exampleWords } from './words.js';

const SLOT = '{slot}';
const ACTIONS = [
  { id: 'backspace', text: '⌫', label: 'Backspace' },
  { id: 'clear', text: 'CLEAR', label: 'Clear the line' },
  { id: 'show-line', text: 'SHOW LINE (0 STARS)', label: 'Show the line, for 0 stars' },
  { id: 'run', text: 'PROBE', label: 'PROBE: run the examples' },
  { id: 'submit', text: 'BREACH', label: 'BREACH: run all tests' },
];

function padlockOf(doc, pinCount) {
  const pins = Array.from({ length: pinCount }, () => make(doc, 'span', {
    className: 'lock-pin',
    attrs: { 'data-role': 'pin', 'data-state': 'idle' },
  }));
  const node = make(doc, 'div', {
    className: 'lock-padlock',
    attrs: { 'data-state': 'shut', role: 'img', 'aria-label': `Padlock with ${pinCount} pins, one for each test` },
    children: [make(doc, 'span', { className: 'lock-shackle' }), make(doc, 'div', { className: 'lock-pins', children: pins })],
  });
  return { node, pins };
}

function barOf(doc, pinCount) {
  const padlock = padlockOf(doc, pinCount);
  const map = makeButton(doc, 'map', { className: 'lock-button', text: 'MAP' });
  const sound = makeButton(doc, 'sound', { className: 'lock-button', text: 'SOUND' });
  const node = make(doc, 'header', { className: 'lock-bar', children: [map, padlock.node, sound] });
  return { node, map, sound, padlock: padlock.node, pins: padlock.pins };
}

function listOf(doc, texts) {
  return make(doc, 'ul', { className: 'lock-small', children: texts.map((text) => make(doc, 'li', { text })) });
}

function briefOf(doc, model) {
  const { problem } = model;
  const examples = problem.cases.filter((testCase) => testCase.kind === EXAMPLE_KIND);
  const title = make(doc, 'p', { className: 'lock-title' });
  const node = make(doc, 'div', {
    className: 'lock-brief',
    children: [
      make(doc, 'h2', { className: 'lock-family', text: model.family }),
      title,
      make(doc, 'p', { className: 'lock-statement', text: problem.statement }),
      listOf(doc, problem.constraints),
      listOf(doc, examples.map((testCase, index) => exampleWords(problem, testCase, index))),
    ],
  });
  return { node, title };
}

function lineBody(doc, line, gap) {
  const text = line.trimStart();
  const node = line.includes(SLOT) ? gap : make(doc, 'span', { className: 'lock-text', text });
  node.style.setProperty('--indent', String(line.length - text.length));
  return node;
}

function codeOf(doc, skeleton) {
  const gap = make(doc, 'div', { className: 'lock-gap', attrs: { 'data-role': 'gap' } });
  const lines = skeleton.map((line, index) => make(doc, 'div', {
    className: 'lock-line',
    children: [make(doc, 'span', { className: 'lock-num', text: String(index + 1) }), lineBody(doc, line, gap)],
  }));
  const node = make(doc, 'div', { className: 'lock-code', attrs: { role: 'group', 'aria-label': 'Code' }, children: lines });
  return { node, gap };
}

function trayOf(doc, labels) {
  const chips = labels.map((label, index) => makeButton(doc, `chip-${index}`, { className: 'lock-chip', text: label }));
  const attrs = { 'data-role': 'tray', role: 'group', 'aria-label': 'Chips', tabindex: '-1' };
  const tray = make(doc, 'div', { className: 'lock-tray', attrs, children: chips });
  return { tray, chips };
}

function notesOf(doc) {
  const answer = make(doc, 'p', { className: 'lock-answer', attrs: { 'data-role': 'answer' } });
  const message = make(doc, 'p', { className: 'lock-message', attrs: { 'data-role': 'message', role: 'status' } });
  const node = make(doc, 'div', { className: 'lock-notes', children: [answer, message] });
  return { node, answer, message };
}

function actionsOf(doc) {
  const buttons = {};
  for (const { id, text, label } of ACTIONS) {
    const className = `lock-action lock-action-${id}`;
    buttons[id] = makeButton(doc, id, { className, text, attrs: { 'aria-label': label } });
  }
  const attrs = { role: 'group', 'aria-label': 'Actions' };
  const node = make(doc, 'footer', { className: 'lock-actions', attrs, children: Object.values(buttons) });
  return { node, buttons };
}

export function buildFrame(doc, model) {
  const { node: barNode, ...bar } = barOf(doc, model.pinCount);
  const brief = briefOf(doc, model);
  const code = codeOf(doc, model.problem.skeleton);
  const { node: notesNode, ...notes } = notesOf(doc);
  const { tray, chips } = trayOf(doc, model.tray);
  const actions = actionsOf(doc);
  const body = make(doc, 'div', {
    className: 'lock-body',
    attrs: { 'data-role': 'body' },
    children: [brief.node, code.node],
  });
  const root = make(doc, 'section', {
    className: 'lock',
    attrs: { 'data-role': 'lock', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Lock' },
    children: [barNode, body, notesNode, tray, actions.node],
  });
  return { root, ...bar, ...notes, gap: code.gap, tray, chips, title: brief.title, buttons: actions.buttons };
}
