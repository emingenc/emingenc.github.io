import { pyRepr } from '../py/repr.js';

const OFFSET = 2166136261;
const PRIME = 16777619;

function hashText(text) {
  let hash = OFFSET;
  for (let at = 0; at < text.length; at += 1) hash = Math.imul(hash ^ text.charCodeAt(at), PRIME) >>> 0;
  return hash;
}

function byRepr(left, right) {
  const [first, second] = [pyRepr(left), pyRepr(right)];
  if (first === second) return 0;
  return first < second ? -1 : 1;
}

export function hashResult(compare, value) {
  const free = compare !== 'exact' && Array.isArray(value);
  return hashText(JSON.stringify(free ? [...value].sort(byRepr) : value));
}
