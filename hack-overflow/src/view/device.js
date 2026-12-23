const MOUSE = '(hover: hover) and (pointer: fine)';
const MOUSE_WORDS = {
  TAP: 'CLICK', Tap: 'Click', tap: 'click', HOLD: 'MOVE', Hold: 'Move', 'LET GO': 'CLICK', 'Let go': 'Click',
};
const FINGER_WORDS = new RegExp(`\\b(${Object.keys(MOUSE_WORDS).join('|')})\\b`, 'g');

export function wordsFor(win) {
  if (!win.matchMedia(MOUSE).matches) return (text) => text;
  return (text) => text.replace(FINGER_WORDS, (word) => MOUSE_WORDS[word]);
}
