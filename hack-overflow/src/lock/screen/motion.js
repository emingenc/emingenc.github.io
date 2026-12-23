import { make } from './dom.js';

const EXIT_MS = 160;
const FLY_MS = 240;
const GONE_MS = 100;

const CHIP = 'chip-';
const REMOVE = 'remove-';

export function enterScreen(root, host) {
  if (!host.calm) root.classList.add('lock-enter');
}

export function leaveScreen(root, host) {
  if (host.calm || !root.getAnimations) {
    root.remove();
    return () => {};
  }
  root.classList.remove('lock-enter');
  root.classList.add('lock-leaving');
  root.setAttribute('inert', '');
  const timer = host.win.setTimeout(() => root.remove(), EXIT_MS);
  return () => {
    host.win.clearTimeout(timer);
    root.remove();
  };
}

function boxIn(node, origin) {
  const box = node.getBoundingClientRect();
  const base = origin.getBoundingClientRect();
  return { left: box.left - base.left, top: box.top - base.top, width: box.width, height: box.height };
}

const placedOf = (parts) => Array.from(parts.gap.querySelectorAll('.lock-placed'));

function setLengths(node, lengths) {
  for (const [name, value] of Object.entries(lengths)) node.style.setProperty(`--${name}`, `${value}px`);
}

function spawn(parts, win, copy) {
  const node = make(parts.root.ownerDocument, 'span', {
    className: `lock-flyer ${copy.look}`,
    text: copy.text,
    attrs: { 'aria-hidden': 'true' },
  });
  setLengths(node, copy.box);
  parts.root.append(node);
  win.setTimeout(() => node.remove(), copy.ms);
  return node;
}

function flyIn(parts, win, before) {
  const chips = placedOf(parts);
  if (chips.length <= before.chips.length) return;
  const chip = chips.at(-1);
  const box = boxIn(chip, parts.root);
  const flyer = spawn(parts, win, { text: chip.textContent, box, look: 'lock-flyer-in', ms: FLY_MS });
  const { from } = before;
  setLengths(flyer, {
    'fly-x': from.left - box.left + (from.width - box.width) / 2,
    'fly-y': from.top - box.top + (from.height - box.height) / 2,
  });
  chip.classList.add('lock-placed-arriving');
}

function fadeGone(parts, win, before) {
  const gap = boxIn(parts.gap, parts.root);
  for (const index of before.gone) {
    const { text, box } = before.chips[index];
    const at = { ...box, left: gap.left + box.left, top: gap.top + box.top };
    spawn(parts, win, { text, box: at, look: 'lock-flyer-out', ms: GONE_MS });
  }
}

function closeRanks(parts, win, before) {
  fadeGone(parts, win, before);
  const stayed = before.chips.filter((_, index) => !before.gone.includes(index));
  placedOf(parts).forEach((chip, index) => {
    const now = boxIn(chip, parts.gap);
    const shift = { 'slide-x': stayed[index].box.left - now.left, 'slide-y': stayed[index].box.top - now.top };
    if (!shift['slide-x'] && !shift['slide-y']) return;
    setLengths(chip, shift);
    chip.classList.add('lock-slide');
  });
}

function goneBy(id, count) {
  if (id === 'clear') return Array.from({ length: count }, (_, index) => index);
  if (id === 'backspace') return count > 0 ? [count - 1] : [];
  return id.startsWith(REMOVE) ? [Number(id.slice(REMOVE.length))] : [];
}

export function watchLine(parts, id, win) {
  const chips = placedOf(parts).map((chip) => ({ text: chip.textContent, box: boxIn(chip, parts.gap) }));
  const tapped = id.startsWith(CHIP) ? parts.chips[Number(id.slice(CHIP.length))] : null;
  const before = { chips, gone: goneBy(id, chips.length), from: tapped && boxIn(tapped, parts.root) };
  return () => {
    for (const flyer of parts.root.querySelectorAll('.lock-flyer')) flyer.remove();
    const move = before.from ? flyIn : closeRanks;
    move(parts, win, before);
  };
}
