import { outlineOf, traceRobe } from './robe.js';
const GHOST = { trace: traceRobe, outline: outlineOf, wear: null, face: { top: 0, size: 1, hole: true } };
const kinds = [];
export function useKinds(looks) {
kinds.splice(0, kinds.length, ...looks);
}
export const kindOf = (sector) => kinds[sector] ?? GHOST;
