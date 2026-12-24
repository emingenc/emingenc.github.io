const WORDS = { short: 500, per: 1000, most: 1.6 };
const WIDE = 1.5;
const HIGH = { topLine: 62, title: 55, row: 28 };
const WIDE_GROUND = { above: 64, below: 56 };
export const BUTTON_ROW = 72;
export const TOP_LINE = 50;
export const wordScale = ({ width, height }) => (
Math.min(WORDS.most, 1 + Math.max(0, Math.min(width, height) - WORDS.short) / WORDS.per)
);
export const isWide = ({ width, height }) => width / height >= WIDE;
export function groundOf(size, rows) {
if (isWide(size)) return WIDE_GROUND;
const scale = wordScale(size);
return { above: HIGH.topLine * scale, below: BUTTON_ROW + (HIGH.title + rows * HIGH.row) * scale };
}
