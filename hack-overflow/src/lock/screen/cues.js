const CUES = {
  chip: { frequency: 620, look: { seconds: 0.06, volume: 0.14 } },
  remove: { frequency: 310, look: { seconds: 0.07, volume: 0.14 } },
  passed: { frequency: 880, look: { seconds: 0.05, volume: 0.1 } },
  jammed: { frequency: 140, look: { to: 70, seconds: 0.28, type: 'sawtooth', volume: 0.16 } },
  open: { frequency: 523, look: { to: 1046, seconds: 0.3, type: 'triangle', volume: 0.2 } },
};

export function cue(sound, name) {
  const found = CUES[name];
  if (sound && found) sound.tone(found.frequency, found.look);
}
