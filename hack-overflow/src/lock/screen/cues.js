const CUES = {
place: { frequency: 620, look: { seconds: 0.06, volume: 0.14 } },
help: { frequency: 440, look: { to: 520, seconds: 0.1, type: 'triangle', volume: 0.14 } },
take: { frequency: 310, look: { seconds: 0.07, volume: 0.14 } },
right: { frequency: 660, look: { to: 990, seconds: 0.16, type: 'triangle', volume: 0.18 } },
wrong: { frequency: 180, look: { to: 110, seconds: 0.2, type: 'sawtooth', volume: 0.12 } },
passed: { frequency: 880, look: { seconds: 0.05, volume: 0.1 } },
jammed: { frequency: 140, look: { to: 70, seconds: 0.28, type: 'sawtooth', volume: 0.16 } },
open: { frequency: 523, look: { to: 1046, seconds: 0.3, type: 'triangle', volume: 0.2 } },
};
const CHIMES = [{ frequency: 784 }, { frequency: 988 }, { frequency: 1175 }];
const STAR_LOOK = { seconds: 0.22, type: 'triangle', volume: 0.16 };
const STARS_FROM_MS = 220;
const STAR_STEP_MS = 180;
const OF_PRESS = { plate: 'place', help: 'help', slot: 'take', undo: 'take' };
export function cue(sound, name) {
const found = CUES[name];
if (sound && found) sound.tone(found.frequency, found.look);
}
export function cueOf(id, { plan }) {
const [kind] = id.split('-');
if (kind === 'card') return plan ? 'right' : 'wrong';
return OF_PRESS[kind];
}
export function ringStars(sound, stars, { later }) {
if (!sound) return;
stars.forEach(({ state }, order) => {
if (state === 'won') later(STARS_FROM_MS + order * STAR_STEP_MS, () => sound.tone(CHIMES[order].frequency, STAR_LOOK));
});
}
