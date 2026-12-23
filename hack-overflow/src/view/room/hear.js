import { COLOURS, foeColour, sectorColour } from '../palette.js';

const BUZZ = { burst: 14, hit: 45 };
const DASH = {
  whoosh: { seconds: 0.16, volume: 0.2, highpass: 700, to: 1500 },
  zip: { from: 230, to: 820, seconds: 0.12, type: 'sawtooth', volume: 0.07 },
  sparks: { count: 12, spread: 1, speed: 11 },
};
const BOUNCE = { from: 1500, to: 900, seconds: 0.03, type: 'sine', volume: 0.02 };
const CUT = {
  beam: 0.32,
  sparks: { count: 10, spread: 2.4, speed: 8 },
  shake: { least: 0.14, gain: 0.8 },
  real: 0.01,
  big: 0.3,
  freeze: 0.07,
  notes: { most: 9, least: 2, gain: 14, base: 330, delay: 0.03, gap: 0.03 },
  note: { seconds: 0.13, type: 'triangle', volume: 0.1 },
  thud: { from: 130, to: 40, seconds: 0.24, type: 'sine' },
  thudVolume: { least: 0.12, gain: 0.4 },
  hiss: { seconds: 0.2, highpass: 120, lowpass: 4200, to: 300 },
  hissVolume: { least: 0.08, gain: 0.3 },
  dud: { from: 260, to: 150, seconds: 0.1, type: 'triangle', volume: 0.2 },
};
const NEAR_MISS = {
  slow: { factor: 0.3, seconds: 0.15 },
  ring: { radius: 1.5, seconds: 0.35, colour: COLOURS.ink, width: 0.1 },
  chirp: { from: 1200, to: 2100, seconds: 0.16, type: 'sine', volume: 0.12 },
};
const BURST = {
  freeze: 0.08,
  shake: { least: 0.4, gain: 0.08 },
  sparks: { count: 34, speed: 13 },
  glints: { count: 14, speed: 7, colour: COLOURS.ink },
  ring: { radius: 3.2, seconds: 0.45, colour: COLOURS.ink, width: 0.22 },
  boom: { seconds: 0.4, highpass: 90, lowpass: 7000, to: 200 },
  thump: { from: 240, to: 45, seconds: 0.34, type: 'triangle' },
  volume: { least: 0.5, gain: 0.05, most: 0.7 },
  climb: { from: 2, to: 4, step: 2, base: 392, top: 784 },
  note: { seconds: 0.24, type: 'square', volume: 0.13 },
  word: { lift: 0.8, size: 1.3, grow: 0.35 },
};
const SQUASH = {
  shake: 0.35,
  sparks: { count: 26, speed: 10, colour: COLOURS.red },
  ring: { radius: 2, seconds: 0.35, colour: COLOURS.red, width: 0.16 },
  crunch: { seconds: 0.24, volume: 0.45, highpass: 200, lowpass: 3000, to: 200 },
  fall: { from: 520, to: 120, seconds: 0.2, type: 'square', volume: 0.12 },
};
const HIT = {
  mark: 0.9,
  beam: 0.6,
  freeze: 0.24,
  shake: 0.85,
  flash: 0.26,
  sparks: { count: 30, speed: 12, colour: COLOURS.red },
  crash: { seconds: 0.35, volume: 0.42, highpass: 80, to: 240 },
  fall: { from: 300, to: 50, seconds: 0.4, type: 'sawtooth', volume: 0.2 },
};
const LOST = { from: 180, to: 40, seconds: 0.7, type: 'square', volume: 0.11, delay: 0.25 };
const WON = {
  flash: 0.12,
  steps: Object.freeze('0 2 4 7'.split(' ').map(Number)),
  base: 523,
  delay: 0.1,
  gap: 0.06,
  note: { seconds: 0.22, type: 'triangle', volume: 0.13 },
  ring: { radius: 9, seconds: 0.8, width: 0.3 },
};

const glide = (sound, { from, ...look }) => sound.tone(from, look);
const spray = (effects, at, { count, ...look }) => effects.burst(at, count, look);
const grow = ({ least, gain, most = 1 }, amount) => Math.min(most, least + gain * amount);
const backOf = (path) => Math.atan2(-path.dir[1], -path.dir[0]);

function hearDash({ effects, sound, colour }, { paths }) {
  sound.noise(DASH.whoosh);
  glide(sound, DASH.zip);
  for (const path of paths) {
    const tint = path.who === 'twin' ? COLOURS.violet : colour;
    spray(effects, path.from, { ...DASH.sparks, colour: tint, dir: backOf(path) });
  }
}

function hearBounce({ sound }) {
  glide(sound, BOUNCE);
}

function playGain({ effects, sound }, gain) {
  if (gain > CUT.big) effects.freeze(CUT.freeze);
  const { most, least, base, delay, gap } = CUT.notes;
  const count = Math.min(most, least + Math.floor(gain * CUT.notes.gain));
  for (let i = 0; i < count; i++) sound.tone(sound.note(i, base), { ...CUT.note, delay: delay + i * gap });
  glide(sound, { ...CUT.thud, volume: grow(CUT.thudVolume, gain) });
  sound.noise({ ...CUT.hiss, volume: grow(CUT.hissVolume, gain) });
}

function hearNearMiss({ effects, sound }, near) {
  effects.slow(NEAR_MISS.slow.factor, NEAR_MISS.slow.seconds);
  for (const at of near) effects.ring(at, NEAR_MISS.ring);
  glide(sound, NEAR_MISS.chirp);
}

function hearCut(scene, { paths, gain, near }) {
  const { effects, marks, layer, colour } = scene;
  for (const path of paths) {
    marks.addBeam(layer.room, { from: path.from, to: path.to, left: CUT.beam, colour: COLOURS.ink });
    spray(effects, path.to, { ...CUT.sparks, colour, dir: backOf(path) });
  }
  effects.shake(CUT.shake.least + gain * CUT.shake.gain);
  if (gain > CUT.real) playGain(scene, gain);
  else glide(scene.sound, CUT.dud);
  if (near.length) hearNearMiss(scene, near);
}

function playBurst(sound, chain) {
  const volume = grow(BURST.volume, chain);
  const { from, to, step, base, top } = BURST.climb;
  sound.noise({ ...BURST.boom, volume });
  glide(sound, { ...BURST.thump, volume });
  sound.tone(sound.note(from + chain * step, base), { ...BURST.note, to: sound.note(to + chain * step, top) });
}

function hearBurst({ effects, sound }, event) {
  const at = [event.x, event.y];
  const { chain } = event;
  const { word } = BURST;
  effects.freeze(BURST.freeze);
  effects.shake(BURST.shake.least + chain * BURST.shake.gain);
  spray(effects, at, { ...BURST.sparks, colour: foeColour(event.key) });
  spray(effects, at, BURST.glints);
  effects.ring(at, BURST.ring);
  playBurst(sound, chain);
  if (chain > 1) {
    effects.word([event.x, event.y - word.lift], `x${chain}`, { colour: COLOURS.ink, size: word.size + chain * word.grow });
  }
  sound.buzz(BUZZ.burst);
}

function hearSquash({ effects, sound }, event) {
  const at = [event.x, event.y];
  effects.shake(SQUASH.shake);
  spray(effects, at, SQUASH.sparks);
  effects.ring(at, SQUASH.ring);
  sound.noise(SQUASH.crunch);
  glide(sound, SQUASH.fall);
}

function hearHit({ effects, sound, marks, layer }, event) {
  const at = [event.x, event.y];
  marks.setHurt(layer.room, { at, by: event.by, left: HIT.mark });
  for (const path of event.paths ?? []) {
    if (path.head) marks.addBeam(layer.room, { from: path.from, to: path.head, left: HIT.beam, colour: COLOURS.red });
  }
  effects.freeze(HIT.freeze);
  effects.shake(HIT.shake);
  effects.flash(COLOURS.red, HIT.flash);
  spray(effects, at, HIT.sparks);
  sound.noise(HIT.crash);
  glide(sound, HIT.fall);
  sound.buzz(BUZZ.hit);
}

function hearLost({ sound }) {
  glide(sound, LOST);
}

function hearWon({ effects, sound, layer, colour }) {
  effects.flash(COLOURS.green, WON.flash);
  WON.steps.forEach((step, i) => {
    sound.tone(sound.note(step, WON.base), { ...WON.note, delay: WON.delay + i * WON.gap });
  });
  if (layer.hole) effects.ring(layer.hole, { ...WON.ring, colour });
}

const HANDLERS = {
  dash: hearDash, bounce: hearBounce, cut: hearCut, burst: hearBurst,
  squash: hearSquash, hit: hearHit, lost: hearLost, won: hearWon,
};

export function hearRoomEvent({ kit, marks }, gameEvent, state) {
  if (gameEvent.type !== 'room' || !state.run) return;
  const { layers, sector } = state.run;
  const layer = layers.find((one) => one.index === gameEvent.layer) ?? layers.at(-1);
  const { event } = gameEvent;
  if (!layer || !Object.hasOwn(HANDLERS, event.type)) return;
  const scene = { effects: kit.effects, sound: kit.sound, marks, layer, colour: sectorColour(sector) };
  HANDLERS[event.type](scene, event);
}
