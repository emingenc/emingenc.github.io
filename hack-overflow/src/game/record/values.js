
export const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

export const isText = (value) => typeof value === 'string';

export const listOf = (value) => (Array.isArray(value) ? value : []);

export const countOf = (value) => (Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0);

export function keptEntries(raw, keys, repair) {
  const entries = Object.entries(isObject(raw) ? raw : {})
    .filter(([key]) => keys.has(key))
    .map(([key, value]) => [key, repair(value)])
    .filter(([, value]) => value !== null);
  return Object.fromEntries(entries);
}
