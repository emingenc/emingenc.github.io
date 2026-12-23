import { ROOMS } from './levels.js';

const PATTERNS = [
  { id: 'hash', name: 'HASHING', meaning: 'Count values, or look one up.', echoes: ['lc205', 'lc560', 'lc525'] },
  { id: 'two-pointers', name: 'TWO POINTERS', meaning: 'Two places. Each moves only one way.', echoes: ['lc283', 'lc75', 'lc881'] },
  { id: 'stack', name: 'STACK', meaning: 'The last one in goes out first.', echoes: ['lc1047', 'lc901', 'lc735'] },
  { id: 'binary-search', name: 'BINARY SEARCH', meaning: 'Cut the range in half each time.', echoes: ['lc69', 'lc34', 'lc1011'] },
  { id: 'window', name: 'SLIDING WINDOW', meaning: 'A stretch. Both ends move forward.', echoes: ['lc1456', 'lc1052', 'lc209'] },
];

const locksOf = (sector) => ROOMS.filter((room) => room.sector === sector).map(({ id }) => id);

export const FAMILIES = PATTERNS.map((pattern, sector) => ({ ...pattern, locks: locksOf(sector) }));

export const ECHOES = FAMILIES.flatMap(({ echoes }) => echoes);
