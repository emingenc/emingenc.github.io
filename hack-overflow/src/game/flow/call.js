import { ROOMS, SECTORS } from '../../core/levels.js';
import { nextSector } from './board-state.js';
import { NEXT_PLACE } from './numbers.js';
const roomsOf = (sector) => ROOMS.filter((room) => room.sector === sector);
function leftIn(sector, { solved }) {
const left = roomsOf(sector).filter(({ id }) => !solved.includes(id));
if (left.length > 1) return `${left.length} ROOMS LEFT`;
return left[0].boss ? 'ONLY ITS BOSS IS LEFT' : '1 ROOM LEFT';
}
const doneWords = (sector) => `${SECTORS[sector].place}\nALL ${roomsOf(sector).length} ROOMS ARE OPEN`;
export function callFrom(board) {
const { next, arrived, wave } = board;
if (next !== null && arrived < NEXT_PLACE) return { sector: wave.sector, words: doneWords(wave.sector) };
const sector = next ?? nextSector(board);
if (sector === null) return null;
const lead = next === null ? 'WAKE' : 'NOW WAKE';
return { sector, words: `${lead} ${SECTORS[sector].place}\n${leftIn(sector, board)}` };
}
