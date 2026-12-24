export const TWIN = { twin: true };
export const DARK = { dark: true };
export const BAND = { band: true };
export const SPIDER = { spider: true };
export const DRAWERS = { twist: 'drawers' };
export const GATES = { twist: 'gates' };
export const CRANE = { twist: 'crane' };
export const HALVE = { ...DARK, twist: 'halve' };
export const WINDOW = { ...BAND, twist: 'window' };
const STRIKES = [
{ first: 5.5, every: 6, warn: 1.7 }, { first: 3.5, every: 5.5, warn: 1.5 }, { first: 3.5, every: 5, warn: 1.35 },
];
export const guarded = (twist, phase, plan) => ({ twist, plan: { ...plan, strike: STRIKES[phase] } });
