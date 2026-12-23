import { hasMouse, wordsFor } from '../../view/device.js';
import { make, makeButton, mark } from './dom.js';
import { watchEdge } from './edge.js';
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
export function buildFrame(host, { name, middle, left = [] }) {
const doc = host.win.document;
const parts = buildTray(doc, name);
const actions = make(doc, 'footer', { className: 'lock-actions' });
const right = make(doc, 'div', { className: 'lock-right', children: [parts.tray, actions] });
const columns = left.length > 0 ? [make(doc, 'div', { className: 'lock-left', children: left }), right] : [right];
const attrs = { 'data-role': 'lock', role: 'dialog', 'aria-modal': 'true', 'aria-label': name };
const root = make(doc, 'section', { className: 'lock', attrs, children: [buildBar(host, middle), ...columns] });
mark(root, 'data-calm', host.calm);
watchEdge(host.win, parts.tray, [parts.say, parts.body]);
return { ...parts, doc, root, actions, fit: wordsFor(host.win) };
}
export function tell({ say, fit }, { text, mood = '' }) {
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
export function setActions({ doc, actions }, buttons) {
actions.replaceChildren(...buttons.map((button) => buildAction(doc, button)));
actions.hidden = buttons.length === 0;
}
