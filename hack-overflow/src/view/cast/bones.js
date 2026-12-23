import { hold } from './springs.js';

const NEARLY = 0.999;
const TINY = 1e-6;

export function bend(root, tip, { upper, lower }) {
  const [ahead, deep] = [tip[0] - root[0], tip[2] - root[2]];
  const flat = Math.max(TINY, Math.hypot(ahead, deep));
  const drop = tip[1] - root[1];
  const far = Math.hypot(flat, drop);
  const span = hold(far, Math.abs(upper - lower) + TINY, (upper + lower) * NEARLY);
  const [out, down] = [flat / far, drop / far];
  const part = (span * span + upper * upper - lower * lower) / (2 * span);
  const high = Math.sqrt(Math.max(0, upper * upper - part * part));
  const at = (wide, rise) => [root[0] + (ahead / flat) * wide, root[1] + rise, root[2] + (deep / flat) * wide];
  return { joint: at(out * part - down * high, down * part + out * high), tip: at(out * span, down * span) };
}

export function fold(root, tip, { bone, bulge }) {
  const [dx, dy] = [(tip[0] - root[0]) / 2, (tip[1] - root[1]) / 2];
  const half = Math.max(TINY, Math.hypot(dx, dy));
  const out = (bulge * Math.sqrt(Math.max(0, bone * bone - half * half))) / half;
  return [root[0] + dx - dy * out, root[1] + dy + dx * out];
}
