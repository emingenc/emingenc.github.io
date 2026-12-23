import { wordsFor } from './device.js';

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

const liveLayer = (run) => run.layers.at(-1);

function bannerText({ banner }) {
  if (!banner) return null;
  const words = `${banner.title}. ${banner.line}`.replace(/\.?$/, '.').toLowerCase();
  return words.replace(/(^|\. )\w/g, (start) => start.toUpperCase());
}

const LIVE_TEXTS = {
  'room-enter': (_, { run }) => `Room entered. ${plural(liveLayer(run).room.foes.length, 'ghost', 'ghosts')}.`,
  arrive: (_, state) => bannerText(state),
  room: ({ event }, state) => (event.type === 'hit' ? bannerText(state) : null),
  'layer-clear': ({ layer }, { run }) => `Layer ${layer + 1} of ${run.depth} cleared.`,
  loss: () => 'Layer lost. It starts again.',
  'lock-open': () => 'Lock screen. Build the missing line.',
  'lock-failed': () => 'The lock did not load. Tap it again.',
  'rooms-opened': ({ rooms }) => `${plural(rooms.length, 'new room is', 'new rooms are')} open.`,
  'kernel-open': () => 'The kernel is open.',
  refused: () => 'Locked. Open the room beside it first.',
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
  const keep = addButton(page, panel, { act: 'keep', text: 'KEEP PLAYING', call: calls.keep });
  card.hidden = true;
  return { card, keep };
}

function showCard({ card, keep }, shown) {
  if (card.hidden !== shown) return;
  card.hidden = !shown;
  if (shown) keep.focus();
}

function syncShell({ map, sound, ending }, state) {
  const inRoom = state.mode === 'room' || state.flight?.kind === 'deeper';
  map.hidden = !inRoom || state.newcomer;
  sound.hidden = state.mode === 'lock' || state.mode === 'ending';
  sound.setAttribute('aria-pressed', String(state.record.sound));
  showCard(ending, Boolean(state.ending?.card));
}

function liveTextOf(event, state) {
  return Object.hasOwn(LIVE_TEXTS, event.type) ? LIVE_TEXTS[event.type](event, state) : null;
}

export function createShell(page, calls) {
  const nodes = {
    map: addButton(page, page.root, { act: 'map', text: 'MAP', call: calls.map }),
    sound: addButton(page, page.root, { act: 'sound', text: 'SOUND', call: calls.sound }),
    ending: addEndingCard(page, calls),
  };
  nodes.map.hidden = true;
  nodes.sound.hidden = true;
  const fit = wordsFor(page.win);
  return {
    sync: (state) => syncShell(nodes, state),
    hear: (event, state) => {
      const text = liveTextOf(event, state);
      if (text) page.live.textContent = fit(text);
    },
  };
}
