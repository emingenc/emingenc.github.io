import { KERNEL } from '../core/levels.js';
import { hasPower, powerOf } from '../core/room/powers.js';
import { wordsFor } from './device.js';
import { createMapWords } from './map-words.js';
const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
const liveLayer = (run) => run.layers.at(-1);
const ghostsIn = ({ room }) => room.foes.length + room.stock.length;
function bannerText({ banner }) {
if (!banner) return null;
return sentenceCase(`${banner.title}. ${banner.line}`.replace(/\.?$/, '.'));
}
const sentenceCase = (words) => words.toLowerCase().replace(/(^|\. )\w/g, (start) => start.toUpperCase());
function powerText(name) {
if (!hasPower(name)) return null;
const { title, line } = powerOf(name).words;
return `Power: ${title}. ${sentenceCase(line)}.`;
}
const usedText = (name) => (hasPower(name) ? `${powerOf(name).words.title} used.` : null);
const wonText = (name) => (hasPower(name) ? `You won a power. ${powerText(name)}` : null);
function roomEventText({ event }, state) {
if (event.type === 'power') return usedText(event.name);
return event.type === 'hit' ? bannerText(state) : null;
}
const SCREEN_TEXTS = {
lock: 'Lock screen. Tap the plan that is right and fast.',
echo: 'Echo. Which pattern?',
card: 'Your best solve.',
skill: 'Skill.',
};
const LIVE_TEXTS = {
'room-enter': (_, { run }) => `Room entered. ${plural(ghostsIn(liveLayer(run)), 'ghost', 'ghosts')}.`,
arrive: (_, state) => bannerText(state),
room: roomEventText,
'power-won': ({ name }) => wonText(name),
worn: ({ name }) => powerText(name),
'power-told': ({ name }) => powerText(name),
'layer-clear': ({ layer }, { run }) => `Layer ${layer + 1} of ${run.depth} cleared.`,
loss: () => 'Layer lost. It starts again.',
'lock-open': ({ kind }) => SCREEN_TEXTS[kind],
'lock-failed': () => 'The lock did not load. Tap it again.',
'rooms-opened': ({ rooms }) => `${plural(rooms.length, 'new room is', 'new rooms are')} open.`,
'kernel-open': () => 'The kernel is open.',
refused: ({ room }) => `Locked. Open ${room === KERNEL.id ? 'all 24 rooms' : 'the room beside it'} first.`,
ending: () => 'Kernel overflowed. All 24 locks are open.',
};
function add(doc, parent, look) {
const { tag, text = '', ...attributes } = look;
const node = doc.createElement(tag);
node.textContent = text;
for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
parent.append(node);
return node;
}
function addButton({ doc }, parent, { act, text, call }) {
const button = add(doc, parent, { tag: 'button', type: 'button', class: `shell-button shell-${act}`, 'data-act': act });
add(doc, button, { tag: 'span', class: 'shell-face', text });
button.addEventListener('click', () => call());
return button;
}
function addEndingCard(page, calls) {
const { doc, root } = page;
const card = add(doc, root, { tag: 'div', class: 'ending', 'data-role': 'ending', role: 'dialog', 'aria-label': 'Ending' });
const panel = add(doc, card, { tag: 'div', class: 'ending-panel' });
add(doc, panel, { tag: 'h2', text: 'KERNEL OVERFLOWED' });
add(doc, panel, { tag: 'p', text: 'All 24 locks are open. The map is yours.' });
const row = add(doc, panel, { tag: 'div', class: 'ending-row' });
const keep = addButton(page, row, { act: 'keep', text: 'KEEP PLAYING', call: calls.keep });
addButton(page, row, { act: 'ending-skill', text: 'SKILL', call: calls.skill });
card.hidden = true;
return { card, keep };
}
function addCorner(page, calls) {
const corner = add(page.doc, page.root, { tag: 'div', class: 'shell-corner' });
const skill = addButton(page, corner, { act: 'skill', text: 'SKILL', call: calls.skill });
const echo = addButton(page, corner, { act: 'echo', text: 'ECHO', call: calls.echo });
skill.hidden = true;
echo.hidden = true;
return { skill, echo };
}
function syncCorner({ skill, echo }, { mode, board }) {
const onBoard = mode === 'board';
skill.hidden = !(onBoard && board.hasSkill);
echo.hidden = !(onBoard && board.echo);
setPulse(echo, board.echo === 'new');
}
function createPowerButton(page, calls) {
const button = addButton(page, page.root, { act: 'power', text: '', call: calls.power });
button.hidden = true;
let shown = '';
return (state) => {
const look = powerLook(state);
button.hidden = !look;
if (!look || look.key === shown) return;
shown = look.key;
paintPowerButton(button, look);
};
}
function powerLook({ power, mode, board }) {
if (!power || !hasPower(power.name)) return null;
const isAside = mode === 'board' && board.hasSkill && Boolean(board.echo);
const isShown = mode === 'board' && Boolean(board.card);
const state = power.ready ? 'ready' : 'used';
return { name: power.name, state, isAside, isShown, key: `${power.name} ${state} ${isAside} ${isShown}` };
}
function setPulse(button, on) {
if (on) button.setAttribute('data-pulse', '');
else button.removeAttribute('data-pulse');
}
function paintPowerButton(button, { name, state, isAside, isShown }) {
const names = ['shell-button', 'shell-power', `shell-power-${name}`, ...(isAside ? ['shell-power-aside'] : [])];
button.setAttribute('class', names.join(' '));
button.setAttribute('data-state', state);
setPulse(button, isShown);
button.setAttribute('aria-label', powerText(name));
button.querySelector('.shell-face').textContent = powerOf(name).words.title;
}
function showCard({ card, keep }, shown) {
if (card.hidden !== shown) return;
card.hidden = !shown;
if (shown) keep.focus();
}
function syncShell({ map, sound, corner, ending, power }, state) {
const inRoom = state.mode === 'room' || state.flight?.kind === 'deeper';
map.hidden = !inRoom || state.newcomer;
sound.hidden = state.mode === 'lock' || state.mode === 'ending';
sound.setAttribute('aria-pressed', String(state.record.sound));
syncCorner(corner, state);
power(state);
showCard(ending, state.mode === 'ending' && Boolean(state.ending?.card));
}
function liveTextOf(event, state) {
return Object.hasOwn(LIVE_TEXTS, event.type) ? LIVE_TEXTS[event.type](event, state) : null;
}
function createBannerWords() {
let last = null;
return (state, heard) => {
const text = bannerText(state);
const isNew = text && text !== last && !heard.includes(text);
last = text;
return isNew ? [text] : [];
};
}
function createPowerWords() {
const told = new WeakMap();
return ({ mode, run, power }) => {
if (mode !== 'room' || !power || told.get(run) === power.name) return [];
const text = powerText(power.name);
if (!text) return [];
told.set(run, power.name);
return [text];
};
}
function createVoice({ live, win }) {
const fit = wordsFor(win);
const mapWords = createMapWords(win);
const bannerWords = createBannerWords();
const powerWords = createPowerWords();
let heard = [];
return {
hear(text) {
heard.push(text);
live.textContent = fit(heard.join(' '));
},
sync(state) {
const news = [...bannerWords(state, heard), ...powerWords(state), ...mapWords(state)];
if (news.length) live.textContent = fit([...heard, ...news].join(' '));
heard = [];
},
};
}
export function createShell(page, calls) {
const nodes = {
map: addButton(page, page.root, { act: 'map', text: 'MAP', call: calls.map }),
sound: addButton(page, page.root, { act: 'sound', text: 'SOUND', call: calls.sound }),
corner: addCorner(page, calls),
power: createPowerButton(page, calls),
ending: addEndingCard(page, calls),
};
nodes.map.hidden = true;
nodes.sound.hidden = true;
const voice = createVoice(page);
return {
sync(state) {
syncShell(nodes, state);
voice.sync(state);
},
hear: (event, state) => {
const text = liveTextOf(event, state);
if (text) voice.hear(text);
},
};
}
