import { pinPlan, probePlan } from '../../game/pins.js';
import { EXAMPLE_KIND } from '../../judge/counts.js';

const PIN_STATES = { pass: 'passed', jam: 'jammed' };

export function breachSweep(lastSubmit, look) {
  const plan = pinPlan(lastSubmit, { pinCount: look.pinCount, reducedMotion: look.calm, stretch: look.stretch });
  const steps = plan.pins
    .map((pin, index) => ({ index, state: PIN_STATES[pin.state], atMs: pin.atMs }))
    .filter((step) => step.state);
  return { steps, openAtMs: plan.shackleAtMs, durationMs: plan.durationMs };
}

function examplePins(cases) {
  return cases.flatMap((testCase, index) => (testCase.kind === EXAMPLE_KIND ? [index] : []));
}

export function probeSweep(lastRun, look) {
  const plan = probePlan(lastRun, { reducedMotion: look.calm });
  const pins = examplePins(look.cases);
  const steps = plan.packets.map((packet, order) => ({
    index: pins[order] ?? 0,
    state: packet.pass ? PIN_STATES.pass : PIN_STATES.jam,
    atMs: packet.atMs,
  }));
  return { steps, openAtMs: null, durationMs: plan.durationMs };
}
