const LIMIT = { threshold: -10, knee: 8, ratio: 12, attack: 0.002, release: 0.12 };
const TONE = { seconds: 0.1, type: 'square', volume: 0.18, delay: 0, lowpass: 0 };
const NOISE = { seconds: 0.12, volume: 0.2, highpass: 200, lowpass: 9000, delay: 0 };
const ATTACK = 0.004;
const HOLD = 0.35;
const SILENT = 0.0008;
const TAIL = 0.03;
const LOWEST_TONE = 20;
const LOWEST_NOISE = 60;
const BASE_NOTE = 392;
const SEMITONES = 12;
const SCALE = Object.freeze('0 2 4 7 9 12 14 16 19 21 24 26 28 31'.split(' ').map(Number));

function openOutput(context) {
  const limiter = context.createDynamicsCompressor();
  for (const [name, value] of Object.entries(LIMIT)) limiter[name].value = value;
  limiter.connect(context.destination);
  return limiter;
}

function holdAndFade(gain, { volume, start, seconds }) {
  gain.setValueAtTime(volume, start + seconds * HOLD);
  gain.exponentialRampToValueAtTime(SILENT, start + seconds);
}

function filterNode(context, type, frequency) {
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  return filter;
}

function chain(...nodes) {
  nodes.reduce((from, to) => {
    from.connect(to);
    return to;
  });
}

function playTone({ context, out }, frequency, look) {
  const { to = frequency, seconds, type, volume, delay, lowpass } = { ...TONE, ...look };
  const start = context.currentTime + delay;
  const oscillator = context.createOscillator();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(LOWEST_TONE, to), start + seconds);
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(0, start);
  envelope.gain.linearRampToValueAtTime(volume, start + ATTACK);
  holdAndFade(envelope.gain, { volume, start, seconds });
  const filters = lowpass ? [filterNode(context, 'lowpass', lowpass)] : [];
  chain(oscillator, ...filters, envelope, out);
  oscillator.start(start);
  oscillator.stop(start + seconds + TAIL);
}

function whiteNoise(context) {
  const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function playNoise({ context, out, buffer }, look) {
  const full = { ...NOISE, ...look };
  const { seconds, volume, highpass, lowpass, delay, to = lowpass } = full;
  const start = context.currentTime + delay;
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const high = filterNode(context, 'highpass', highpass);
  const low = context.createBiquadFilter();
  low.type = 'lowpass';
  low.frequency.setValueAtTime(lowpass, start);
  low.frequency.exponentialRampToValueAtTime(Math.max(LOWEST_NOISE, to), start + seconds);
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(volume, start);
  holdAndFade(envelope.gain, { volume, start, seconds });
  chain(source, high, low, envelope, out);
  source.start(start, Math.random());
  source.stop(start + seconds + TAIL);
}

function openAudio(win) {
  if (!win.AudioContext) return null;
  try {
    const context = new win.AudioContext();
    return { context, out: openOutput(context), buffer: null };
  } catch {
    return null;
  }
}

function frequencyOf(index, base = BASE_NOTE) {
  return base * 2 ** (SCALE[Math.min(index, SCALE.length - 1)] / SEMITONES);
}

function createVoices(audible) {
  return {
    tone(frequency, look) {
      const audio = audible();
      if (audio) playTone(audio, frequency, look);
    },
    noise(look) {
      const audio = audible();
      if (!audio) return;
      audio.buffer ??= whiteNoise(audio.context);
      playNoise(audio, look);
    },
  };
}

export function createSound(win) {
  let audio = null;
  let muted = false;
  return {
    ...createVoices(() => (muted ? null : audio)),
    wake() {
      audio ??= openAudio(win);
      if (audio && audio.context.state !== 'running') audio.context.resume();
    },
    setMuted(value) {
      muted = value;
    },
    isMuted: () => muted,
    note: frequencyOf,
    buzz(milliseconds) {
      if (!muted && win.navigator?.vibrate) win.navigator.vibrate(milliseconds);
    },
  };
}
