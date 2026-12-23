const CUES = {
  place: { frequency: 620, look: { seconds: 0.06, volume: 0.14 } },
  take: { frequency: 310, look: { seconds: 0.07, volume: 0.14 } },
  right: { frequency: 660, look: { to: 990, seconds: 0.16, type: 'triangle', volume: 0.18 } },
  wrong: { frequency: 180, look: { to: 110, seconds: 0.2, type: 'sawtooth', volume: 0.12 } },
  passed: { frequency: 880, look: { seconds: 0.05, volume: 0.1 } },
  jammed: { frequency: 140, look: { to: 70, seconds: 0.28, type: 'sawtooth', volume: 0.16 } },
  open: { frequency: 523, look: { to: 1046, seconds: 0.3, type: 'triangle', volume: 0.2 } },
};
const OF_PRESS = { plate: 'place', help: 'place', slot: 'take', undo: 'take' };

export function cue(sound, name) {
  const found = CUES[name];
  if (sound && found) sound.tone(found.frequency, found.look);
}

export function cueOf(id, { plan }) {
  const [kind] = id.split('-');
  if (kind === 'card') return plan ? 'right' : 'wrong';
  return OF_PRESS[kind];
}
