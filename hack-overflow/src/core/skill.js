
export const RUNG = { oneLine: 1, hardLines: 2, allLines: 3 };

export const newLook = (rung) => ({ n: 0, rung, plan: null, tries: 0, help: 0 });

const NO_STARS = { plan: false, breach: false, lines: false };

const isFirstBreach = ({ tries, help }) => tries === 1 && help === 0;

export function starsOf(look) {
  if (!look) return NO_STARS;
  return { plan: look.plan === true, breach: isFirstBreach(look), lines: look.rung === RUNG.allLines && look.help === 0 };
}

export const countStars = (look) => Object.values(starsOf(look)).filter(Boolean).length;

export const betterLook = (held, next) => (countStars(next) >= countStars(held) ? next : held);

function nextRung(rung, look) {
  if (look.help > 0) return Math.max(RUNG.oneLine, rung - 1);
  return isFirstBreach(look) ? Math.min(RUNG.allLines, rung + 1) : rung;
}

export function rungNow({ locks, looks }) {
  const solved = Object.keys(locks);
  const closed = solved.filter((id) => looks[id]?.n > 0).sort((one, two) => looks[one].n - looks[two].n);
  const start = closed.length < solved.length ? RUNG.hardLines : RUNG.oneLine;
  return closed.reduce((rung, id) => nextRung(rung, looks[id]), start);
}
