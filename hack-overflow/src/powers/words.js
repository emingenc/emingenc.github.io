export const ONCE = 'ONCE A LAYER';
export const MANNER = `AUTOMATIC, ${ONCE}`;
export const wordsOf = (title, does) => ({ title, does, line: `${ONCE} ${does}` });
