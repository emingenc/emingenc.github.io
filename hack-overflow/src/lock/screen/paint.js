import { make, makeButton } from './dom.js';

function placedChips(doc, model) {
  const chips = model.lock.line.map((text, index) => makeButton(doc, `remove-${index}`, {
    className: 'lock-placed',
    text,
    attrs: { tabindex: '-1', title: `Remove ${text}` },
  }));
  for (const chip of chips) chip.disabled = model.busy;
  if (model.added) chips.at(-1).classList.add('lock-placed-new');
  return chips;
}

function paintGap(parts, model) {
  const doc = parts.root.ownerDocument;
  const caret = make(doc, 'span', { className: 'lock-caret', attrs: { 'aria-hidden': 'true' } });
  parts.gap.replaceChildren(...placedChips(doc, model), caret);
}

function paintIdentity(parts, lock) {
  const known = lock.number !== undefined;
  parts.title.hidden = !known;
  parts.title.textContent = known ? `${lock.number}. ${lock.name}` : '';
  parts.answer.hidden = !lock.revealed;
  parts.answer.textContent = lock.revealed ? `Answer: ${lock.revealedText}` : '';
}

function paintButtons(parts, model) {
  const waits = (id) => model.busy || !model.options.has(id);
  parts.chips.forEach((chip, index) => { chip.disabled = waits(`chip-${index}`); });
  for (const [id, button] of Object.entries(parts.buttons)) button.disabled = waits(id);
  parts.buttons['show-line'].hidden = !model.options.has('show-line');
  parts.map.hidden = model.first;
  parts.map.disabled = !model.canLeave;
}

function paintMessage(node, text) {
  if (node.textContent !== text) node.textContent = text;
}

export function paintLock(parts, model) {
  paintIdentity(parts, model.lock);
  paintGap(parts, model);
  paintButtons(parts, model);
  paintMessage(parts.message, model.message);
  parts.root.setAttribute('aria-busy', String(model.busy));
  if (model.lock.line.length > 0) parts.gap.scrollIntoView({ block: 'nearest' });
}

export function paintSound(parts, muted) {
  parts.sound.setAttribute('aria-pressed', String(!muted));
}

export function resetPins(parts) {
  for (const pin of parts.pins) pin.dataset.state = 'idle';
  parts.padlock.dataset.state = 'shut';
}

export function movePin(parts, step) {
  parts.pins[step.index].dataset.state = step.state;
  if (step.state === 'jammed') parts.padlock.dataset.state = 'jammed';
}

export function openPadlock(parts) {
  parts.padlock.dataset.state = 'open';
}
