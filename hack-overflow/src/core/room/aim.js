import { dashPaths, foesTouched } from './aside.js';
import { burstsOf } from './burst.js';
import { cutPockets } from './cut.js';
import { foesIn, pressureIn } from './rules.js';
import { drifted } from './way.js';

const LATE_HAND = 0.2;
const MOMENT = 0.1;

const momentsUntil = (late) => Array.from({ length: Math.round(late / MOMENT) + 1 }, (_, i) => i * MOMENT);

function foesHitAfter(room, target, seconds) {
  const later = { ...room, foes: room.foes.map((foe) => drifted(room, foe, seconds)) };
  const paths = dashPaths(later, target);
  return paths ? foesTouched(later, paths).map((foe) => foe.id) : [];
}

function foesHit(room, target, late) {
  const touched = new Set(momentsUntil(late).flatMap((moment) => foesHitAfter(room, target, moment)));
  return room.foes.filter((foe) => touched.has(foe.id));
}

function pressureByFoe(room, pockets) {
  const byFoe = new Map();
  for (const { shape, foes } of pockets) {
    const value = pressureIn(room, shape, foes.length);
    for (const foe of foes) byFoe.set(foe, value);
  }
  return byFoe;
}

export function previewAim(room, target, late = LATE_HAND) {
  const paths = dashPaths(room, target);
  if (!paths) return null;
  let pockets = room.pockets.map((pocket) => ({ shape: pocket.shape, foes: foesIn(room.foes, pocket) }));
  const gains = [];
  for (const path of paths) {
    const { kept, freed } = cutPockets(pockets, path);
    pockets = kept;
    gains.push(...freed);
  }
  const idle = !gains.length && pockets.length === room.pockets.length;
  const hits = foesHit(room, target, late);
  return { paths, hits, gains, idle, pockets, pressure: pressureByFoe(room, pockets), bursts: burstsOf(room, pockets) };
}
