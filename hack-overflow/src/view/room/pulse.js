const PULSE = { frequency: 110, from: 0.5, slowest: 0.9, fastest: 0.25 };
const BEAT = { to: 70, seconds: 0.16, type: 'square', lowpass: 700 };
const VOLUME = { least: 0.06, gain: 0.1 };

export function createPulse(sound) {
  let wait = 0;
  return (seconds, pressure) => {
    if (pressure < PULSE.from) {
      wait = 0;
      return;
    }
    wait -= seconds;
    if (wait > 0) return;
    const rise = Math.min(1, (pressure - PULSE.from) / (1 - PULSE.from));
    wait = PULSE.slowest + (PULSE.fastest - PULSE.slowest) * rise;
    sound.tone(PULSE.frequency, { ...BEAT, volume: VOLUME.least + VOLUME.gain * rise });
  };
}
