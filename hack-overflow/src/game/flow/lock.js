import { nextEcho } from '../../core/echo.js';
import { FAMILIES } from '../../core/families.js';
import { RUNG, betterLook, countStars, newLook, rungNow } from '../../core/skill.js';
import { isSolved } from '../record.js';
import { worseLook } from '../record/merge.js';
import { NO_STARS, recordChanged } from './board-state.js';
import { startFlight } from './flights.js';
import { takeGift } from './powers.js';
function openScreen(flow, lock) {
const { state } = flow;
state.mode = 'lock';
state.lock = lock;
state.board.tip = null;
state.board.echoSolved = null;
flow.send('lock-open', lock);
}
function openWork(flow, { kind, id, rung }) {
const { looks } = flow.state.record;
if (!looks[id]) {
looks[id] = newLook(rung);
recordChanged(flow);
}
openScreen(flow, { kind, id });
}
export function openLock(flow, id) {
const { record } = flow.state;
if (isSolved(record, id)) openScreen(flow, { kind: 'card', id });
else openWork(flow, { kind: 'lock', id, rung: rungNow(record) });
}
export function openEcho(flow) {
const { mode, record } = flow.state;
if (mode === 'board' && record.echo) openWork(flow, { kind: 'echo', id: record.echo, rung: RUNG.allLines });
}
export function openSkill(flow) {
if (['board', 'ending'].includes(flow.state.mode)) openScreen(flow, { kind: 'skill', id: null });
}
export function flyToLock(flow, id, leg) {
flow.lockSpot = leg.to;
startFlight(flow, { kind: 'lock', ...leg }, (arrived) => openLock(arrived, id));
}
const isClosed = (record, id) => record.looks[id]?.n > 0;
export function keepWork(flow, { look, open }) {
const { mode, lock, record } = flow.state;
if (mode !== 'lock' || !['lock', 'echo'].includes(lock.kind) || isClosed(record, lock.id)) return;
record.looks[lock.id] = worseLook(record.looks[lock.id], look);
record.open[lock.id] = open;
recordChanged(flow);
}
export function callEcho(record) {
const held = record.echo;
record.echo = nextEcho(record);
return record.echo === held ? null : record.echo;
}
function closeLook(record, id, look) {
const last = Math.max(0, ...Object.values(record.looks).map(({ n }) => n));
record.looks[id] = { ...worseLook(record.looks[id], look), n: last + 1 };
delete record.open[id];
return record.looks[id];
}
const MARK_SECONDS = 5;
function markEcho(state, id, look) {
const { name } = FAMILIES.find(({ echoes }) => echoes.includes(id));
const isCovered = () => state.mode === 'lock';
state.board.echoSolved = { family: name, stars: countStars(look), left: MARK_SECONDS, isCovered };
}
function solveEcho(state, { id }, look) {
const { record } = state;
if (isClosed(record, id)) return { kept: look, clears: 1, outcome: {} };
const kept = closeLook(record, id, look);
markEcho(state, id, kept);
record.echo = null;
return { kept, clears: 1, outcome: {} };
}
function solveRoom({ record, board }, { id }, look) {
const isFirst = !isSolved(record, id);
const kept = isFirst ? closeLook(record, id, look) : look;
const gift = isFirst ? takeGift(record, id) : null;
const { clears, best } = record.locks[id] ?? { clears: 0, best: null };
record.locks[id] = { clears: clears + 1, best: betterLook(best, kept) };
delete record.cleared[id];
const outcome = { solved: isFirst ? id : null, gift, openBefore: board.open, earned: { id, before: board.stars[id] ?? NO_STARS } };
return { kept, clears: clears + 1, outcome };
}
const SOLVES = { lock: solveRoom, card: solveRoom, echo: solveEcho };
export function solveLock(flow, { look }) {
const { state } = flow;
const { mode, lock, record } = state;
if (mode !== 'lock' || !SOLVES[lock.kind]) return null;
const { kept, clears, outcome } = SOLVES[lock.kind](state, lock, look);
flow.outcome = { ...outcome, echo: callEcho(record) };
flow.send('lock-cleared', { kind: lock.kind, id: lock.id, stars: countStars(kept), clears });
recordChanged(flow);
return kept;
}
