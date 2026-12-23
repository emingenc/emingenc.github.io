import { claim } from './cut.js';
import { RULES, foeIsOpen, pressureOf } from './rules.js';

function nextToBurst(room) {
  return room.foes.find((foe) => foe.doomed)
    ?? room.foes.find((foe) => foeIsOpen(room, foe) && pressureOf(room, foe) >= 1);
}

function doomFriends(room, first) {
  for (const foe of room.foes) {
    const samePocket = foe.pocket === first.pocket && foe.order === undefined;
    const samePair = first.key !== undefined && foe.key === first.key;
    if (foe !== first && (samePocket || samePair)) foe.doomed = true;
  }
}

function freeIfEmpty(room, pocket) {
  if (room.foes.some((foe) => foe.pocket === pocket)) return 0;
  room.pockets.splice(room.pockets.indexOf(pocket), 1);
  return claim(room, { shape: pocket.shape, slide: [0, 0], burst: true }).share;
}

function burst(room, foe) {
  room.foes.splice(room.foes.indexOf(foe), 1);
  room.chain += 1;
  const gain = freeIfEmpty(room, foe.pocket);
  room.events.push({ type: 'burst', x: foe.x, y: foe.y, chain: room.chain, gain, key: foe.key });
}

export function burstsOf(room, pockets) {
  const foes = room.foes.map((foe) => ({ ...foe, self: foe, pocket: pockets.find((pocket) => pocket.foes.includes(foe)) }));
  const trial = { ...room, foes: [...foes], pockets: [...pockets], claimed: [], events: [], fuse: 0 };
  let before = Infinity;
  while (!trial.over && trial.foes.length < before) {
    before = trial.foes.length;
    trial.fuse = 0;
    settle(trial);
  }
  return foes.filter((foe) => !trial.foes.includes(foe)).map((foe) => foe.self);
}

export function settle(room) {
  if (room.over || room.fuse > 0) return;
  const first = nextToBurst(room);
  if (first) {
    doomFriends(room, first);
    burst(room, first);
    room.fuse = RULES.chain;
  }
  if (!room.foes.length) {
    room.over = 'won';
    room.events.push({ type: 'won' });
  }
}
