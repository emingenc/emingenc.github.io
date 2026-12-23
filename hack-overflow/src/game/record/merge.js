import { betterLook } from '../../core/skill.js';

const PLANS = [false, true, null];

const kept = (entries, test) => Object.fromEntries(Object.entries(entries).filter(([id]) => test(id)));

const added = (one, other, base = 0) => one + other - base;

function joined({ held, stored, base }, join) {
  const both = Object.keys(held).filter((id) => stored[id]).map((id) => [id, join(held[id], stored[id], base[id])]);
  return { ...stored, ...held, ...Object.fromEntries(both) };
}

function joinLocks(one, other, base) {
  return { clears: added(one.clears, other.clears, base?.clears), best: betterLook(other.best, one.best) };
}

const worsePlan = (one, other) => PLANS.find((plan) => one.plan === plan || other.plan === plan);

export const worseLook = (held, next) => ({
  ...next,
  rung: Math.min(held.rung, next.rung),
  plan: worsePlan(held, next),
  tries: Math.max(held.tries, next.tries),
  help: Math.max(held.help, next.help),
});

function joinLooks(one, other, base) {
  if (one.n || other.n) return one.n ? one : other;
  return {
    n: 0,
    rung: Math.min(one.rung, other.rung),
    plan: worsePlan(one, other),
    tries: added(one.tries, other.tries, base?.tries),
    help: added(one.help, other.help, base?.help),
  };
}

export function mergeRecords(held, stored, base) {
  const part = (name) => ({ held: held[name], stored: stored[name], base: base[name] });
  const locks = joined(part('locks'), joinLocks);
  const looks = joined(part('looks'), joinLooks);
  const isUnsolved = (id) => !looks[id]?.n;
  return {
    ...held, locks, looks,
    cleared: kept({ ...stored.cleared, ...held.cleared }, (id) => !locks[id]),
    open: kept({ ...stored.open, ...held.open }, isUnsolved),
    told: [...new Set([...held.told, ...stored.told])],
    ended: held.ended || stored.ended,
    echo: [held.echo, stored.echo].find((id) => id && isUnsolved(id)) ?? null,
  };
}
