import { BOARD, BOARD_FRAME } from '../core/board.js';
import { areaOf } from '../core/geometry.js';
import { KERNEL, ROOMS } from '../core/levels.js';
import { hold, mix, smooth } from '../view/cast/springs.js';
import { isWide, wordScale } from '../view/layout.js';
import { aimOf } from '../view/room/aim.js';
import { layerShare } from '../view/scene/board-blend.js';
import { FRONTS, freshLight, frontOf } from './fronts.js';
import { boardMap, carriedMap, mixMaps, roomMap, screenMap } from './sheet.js';
import { ZONES, isAwake, roomsOf, spotOf } from './zones.js';
const PIECES = [...ROOMS, KERNEL];
const KERNEL_ZONE = KERNEL.sector;
const MOST_PIXELS = 4000;
const GROUND = { ahead: 0.35, fresh: 1.15, light: 0.95, tone: 1, gain: 0.5 };
const LANTERN = { radius: 2.6, light: 0.34 };
const FOE_GLOW = 2.4;
const GLASS = { open: 0.26, closed: 0.17, thin: 0.66, table: 0.86 };
const CALM_GLASS = { light: 0.8, quiet: 0.8, tone: 0.8 };
const AWAKE_GLASS = { light: 0.88, quiet: 0.4, tone: 0.8 };
const SHINING_GLASS = { light: 1.2, quiet: 0, tone: 0.5 };
const RIM = { room: 1.06, board: 1.03, alpha: 0.8 };
const PATCH = { radius: 2.5, light: -0.72 };
const WAKE = { seconds: 0.95, ragged: 60, gone: 0.3 };
const BACKDROP = { board: 0.24, awake: 0.25, room: 0.5, won: 0.3, light: 0.9, tone: 0.35, zoom: 0.1, step: 0.13, soft: 1.6 };
const BESIDE = { room: 0.36, soft: 2.4 };
const DEPTH = { first: 0.4, layer: 0.15, last: 0.8 };
const SHADE = { top: 104, bottom: 176, light: 0.24 };
const OPENING = { tone: 0.5, ragged: 110, title: 310, eyes: 10 };
const AWARD = { zoom: 0.07, tone: 0.15, table: 0.62 };
const STILL = { x: 0, y: 0 };
const cornersOf = ({ width, height }) => [[0, 0], [width, 0], [width, height], [0, height]];
const middleOf = ({ width, height }) => [width / 2, height / 2];
function placeOf({ camera, size, shift }, { x: left, y: top, k }) {
return {
at: [(left - camera.x) * camera.s + size.width / 2 + shift.x, (top - camera.y) * camera.s + size.height / 2 + shift.y],
unit: k * camera.s,
};
}
const pixelIn = ({ at, unit }) => ([left, top]) => [at[0] + left * unit, at[1] + top * unit];
const rimOf = (shape, grown, toPixel) => shape.map(([left, top]) => toPixel([left * grown, top * grown]));
const isGoingHome = ({ flight }) => flight?.kind === 'out';
function spreadOf({ state, calm }) {
const layer = state.run?.layers.at(-1);
if (!layer?.last || layer.room.over !== 'won') return 0;
if (isGoingHome(state)) return calm ? 0 : 1 - smooth(Math.min(1, state.flight.elapsed / WAKE.gone));
return calm ? 1 : Math.min(1, layer.since / WAKE.seconds);
}
function depthOf({ state, passed }) {
const layers = state.run?.layers ?? [];
return layers.slice(1).reduce((sum, layer, i) => sum + passed(layers[i], layer), 0);
}
const awakeMap = (size, zone) => screenMap(size, { shape: ZONES[zone].shape, view: ZONES[zone].view });
function layerMap(view, layer, now) {
const { size } = view.stage;
const { sector, id } = view.state.run;
const rest = placeOf({ camera: view.restOf(layer), size, shift: STILL }, layer.frame);
const own = roomMap(rest, layer.room.shape, { shape: ZONES[sector].shape, view: spotOf(sector, id, layer.index) });
const share = smooth(view.spread);
const map = share ? mixMaps(own, awakeMap(size, sector), { share, pixel: middleOf(size) }) : own;
return carriedMap(map, { rest, now });
}
function wakeMap(view) {
const { stage, state, spread } = view;
const layer = state.run.layers.at(-1);
const near = layerMap({ ...view, spread: 1 }, layer, placeOf(stage, layer.frame));
if (!isGoingHome(state)) return near;
return mixMaps(near, awakeMap(stage.size, state.run.sector), { share: 1 - spread, pixel: middleOf(stage.size) });
}
function frontInPixels(front, { at, unit }) {
const { kind, head, ragged } = front;
const line = kind === FRONTS.ring
? [...pixelIn({ at, unit })(front.at), 0]
: [...front.at, -(at[0] * front.at[0] + at[1] * front.at[1] + front.line * unit)];
return { kind, line, head: head * unit, ragged: ragged * unit };
}
function partPane(cell, part) {
const age = cell.view.timeOf(cell.layer.room) - part.born;
const front = cell.view.calm ? null : frontOf(part, age, cell.layer.hole);
const fresh = cell.view.calm ? 0 : freshLight(age);
return {
...cell.base, points: part.shape.map(cell.toPixel), lit: 1, light: mix(cell.base.light, GROUND.fresh, fresh),
quiet: cell.base.quiet * mix(1, ZONES[cell.base.zone].fresh, fresh), ahead: GROUND.ahead, front: front && frontInPixels(front, cell.now),
};
}
function gainPanes({ view, layer, base, toPixel }) {
const { state } = view;
const live = state.mode === 'room' && layer === state.run.layers.at(-1);
const { preview } = aimOf(layer.room, { live, aim: state.aim });
if (!preview || preview.hits.length) return [];
return preview.gains.map((shape) => ({ ...base, points: shape.map(toPixel), lit: GROUND.gain }));
}
function groundPane({ view, layer, base, now, toPixel }) {
const { room } = layer;
const foes = room.foes.map((foe) => [...toPixel([foe.x, foe.y]), FOE_GLOW * now.unit]);
const lantern = view.hero && { at: view.hero, radius: LANTERN.radius * now.unit, light: LANTERN.light };
return { ...base, points: room.shape.map(toPixel), lit: 0, foes, lantern: room.over ? null : lantern };
}
function shadeOnLight({ spread, hero }, { unit }) {
return { rim: RIM.alpha * spread, patch: hero && spread ? { at: hero, radius: PATCH.radius * unit, light: PATCH.light * spread } : null };
}
function layerPanes(view, layer) {
const { stage, state } = view;
const next = state.run.layers[layer.index + 1];
const alpha = layerShare(state.flight) * (next ? 1 - view.passed(layer, next) : 1);
const now = placeOf(stage, layer.frame);
if (now.unit > MOST_PIXELS || alpha <= 0) return [];
now.unit *= view.calm ? 1 : Math.max(layer.grow, 1 / MOST_PIXELS);
const light = mix(GROUND.light, BACKDROP.light, view.spread);
const tone = mix(GROUND.tone, BACKDROP.tone, view.spread);
const { rim, patch } = shadeOnLight(view, now);
const base = {
zone: state.run.sector, map: layerMap(view, layer, now), light, tone, quiet: 1 - view.spread, alpha: alpha * view.veil, lantern: patch,
};
const cell = { view, layer, base, now, toPixel: pixelIn(now) };
const edge = { ...base, points: rimOf(layer.room.shape, RIM.room, cell.toPixel), lit: 0, lantern: null, alpha: base.alpha * rim };
const panes = [groundPane(cell), ...layer.room.claimed.map((part) => partPane(cell, part)), ...gainPanes(cell)];
return rim ? [edge, ...panes] : panes;
}
function awardRing({ act, stage }) {
const { width, height } = stage.size;
const room = PIECES.find(({ id }) => id === act.room);
return { at: placeOf(stage, room).at, head: act.spread * (Math.hypot(width, height) + WAKE.ragged) };
}
const isAward = ({ act }) => act?.name === 'award';
const shineOf = (view) => (isAward(view) ? view.act.glory * smooth(view.act.spread) : 0);
const mixLooks = (from, to, share) => Object.fromEntries(Object.keys(from).map((name) => [name, mix(from[name], to[name], share)]));
function glassOf(view, { sector }, [left, top]) {
const rest = isAwake(sector, view.state) ? AWAKE_GLASS : CALM_GLASS;
if (!isAward(view) || ![sector, KERNEL_ZONE].includes(view.act.zone)) return rest;
const { zone, glory } = view.act;
const { at, head } = awardRing(view);
const share = hold((head - Math.hypot(left - at[0], top - at[1])) / WAKE.ragged, 0, 1);
return mixLooks(zone === sector ? CALM_GLASS : rest, mixLooks(rest, SHINING_GLASS, glory), share);
}
function piecePane(view, room, alpha) {
const light = view.lightOf(room.id);
const isOpen = view.state.board.open.includes(room.id);
const now = placeOf(view.stage, room);
return {
zone: room.sector, map: boardMap(view.stage, room.sector), points: room.shape.map(pixelIn(now)),
lit: Math.max(light, isOpen ? GLASS.open : GLASS.closed), alpha: alpha * (isOpen ? 1 : mix(GLASS.thin, 1, light)),
...glassOf(view, room, now.at),
};
}
function boardPanes(view) {
const { run } = view.state;
const alpha = view.veil * (run ? 1 - view.passed(null, run.layers[0]) : 1);
if (alpha <= 0 || !view.showsBoard) return [];
const toPixel = pixelIn(placeOf(view.stage, BOARD_FRAME));
const table = {
zone: KERNEL_ZONE, map: boardMap(view.stage, KERNEL_ZONE), points: BOARD.map(toPixel), lit: 0, light: 1, tone: 0,
alpha: alpha * mix(GLASS.table, AWARD.table, shineOf(view)),
};
const edge = { ...table, points: rimOf(BOARD, RIM.board, toPixel), alpha: alpha * RIM.alpha };
return [edge, table, ...PIECES.map((room) => piecePane(view, room, alpha))];
}
function wakeFront(view) {
const layer = view.state.run.layers.at(-1);
const at = pixelIn(placeOf(view.stage, layer.frame))(layer.hole ?? [0, 0]);
const { width, height } = view.stage.size;
const head = view.spread * (Math.hypot(width, height) + WAKE.ragged);
return { kind: FRONTS.ring, line: [...at, 0], head, ragged: WAKE.ragged };
}
const restLook = ({ state }, depth) => ({
down: Math.min(DEPTH.last, DEPTH.first + depth * DEPTH.layer), zoom: 1 + (state.run ? BACKDROP.zoom : 0) + depth * BACKDROP.step,
});
export function wonShare({ run }) {
if (!run) return 0;
const { claimed, total } = run.layers.at(-1).room;
return claimed.reduce((sum, { shape }) => sum + areaOf(shape), 0) / total;
}
function shadeOf({ stage }) {
const scale = wordScale(stage.size);
return { top: SHADE.top * scale, bottom: stage.size.height - SHADE.bottom * scale, light: SHADE.light };
}
function sleepingPane(view, zone, alpha) {
const { size } = view.stage;
const { run } = view.state;
const { down, zoom } = restLook(view, depthOf(view));
const { restShape, restView, restLight } = ZONES[zone];
const { room, soft } = isWide(size) ? BESIDE : BACKDROP;
return {
zone, points: cornersOf(size), alpha, lit: 0, map: awakeMap(size, zone), light: BACKDROP.light, tone: BACKDROP.tone,
rest: screenMap(size, { shape: restShape, view: [restView, down], zoom }),
restLight: restLight * (run ? room + BACKDROP.won * view.won : BACKDROP.board), soft: run ? soft : 0, shade: shadeOf(view),
};
}
function wokenPane(view, pane) {
const { spread, state } = view;
const light = isGoingHome(state) ? { lit: spread, soft: mix(pane.soft, 0, spread) } : { lit: 1, soft: 0, front: wakeFront(view) };
return { ...pane, ...light, map: wakeMap(view) };
}
function backdropPane(view, zone, alpha) {
const pane = sleepingPane(view, zone, alpha);
if (view.state.run) return view.spread > 0 ? wokenPane(view, pane) : pane;
return isAwake(zone, view.state) ? { ...pane, lit: 1, light: BACKDROP.awake, tone: 1, soft: BACKDROP.soft } : pane;
}
function darkLook({ act: { dark }, stage: { size } }) {
const { ragged } = OPENING;
if (!dark || dark === 1) return { lit: 1 - dark };
return { lit: 1, front: { kind: FRONTS.line, line: [0, -1, size.height], head: mix(size.height + ragged, -ragged, dark), ragged } };
}
function hallPane(view) {
const { act, stage: { size } } = view;
const pane = sleepingPane(view, act.zone, 1);
const { shade } = pane;
const top = isWide(size) ? shade.top : mix(OPENING.title * wordScale(size), shade.top, act.dark);
return { ...pane, light: act.light, tone: OPENING.tone, shade: { ...shade, top }, ...darkLook(view) };
}
function openingPanes(view) {
const { act: { light, dark, stare }, hero, stage, state } = view;
const [{ frame, room }] = state.run.layers;
const now = placeOf(stage, frame);
const toPixel = pixelIn(now);
const hall = hallPane(view);
const { rim, patch } = shadeOnLight({ spread: light * (1 - dark), hero }, now);
const eyes = OPENING.eyes * wordScale(stage.size);
const foes = room.foes.map((foe) => [...toPixel([foe.x, foe.y]), eyes]);
return [
hall, { ...hall, points: rimOf(room.shape, RIM.room, toPixel), lit: 0, front: null, restLight: 0, alpha: rim },
{ ...hall, points: room.shape.map(toPixel), lantern: patch, foes, stare },
];
}
function awardPane(view) {
const { act: { spread, glory, zone }, stage: { size } } = view;
const pane = sleepingPane(view, zone, 1);
if (!spread) return pane;
const { at, head } = awardRing(view);
const front = spread < 1 ? { kind: FRONTS.ring, line: [...at, 0], head, ragged: WAKE.ragged } : null;
const zoom = 1 + AWARD.zoom * glory;
return {
...pane, lit: 1, front, light: mix(BACKDROP.awake, 1, glory), tone: mix(1, AWARD.tone, glory), soft: mix(BACKDROP.soft, 0, glory),
map: screenMap(size, { shape: ZONES[zone].shape, view: ZONES[zone].view, zoom }),
};
}
const ACT_PANES = { opening: openingPanes, award: (view) => [awardPane(view)] };
export function frameOf(view) {
const { act, moods, veil, state } = view;
const seen = { ...view, spread: spreadOf(view) };
const backdrop = act ? ACT_PANES[act.name](seen) : moods.map(({ zone, alpha }) => backdropPane(seen, zone, alpha));
if (!veil) return backdrop;
return [...backdrop, ...boardPanes(seen), ...(state.run?.layers ?? []).flatMap((layer) => layerPanes(seen, layer))];
}
export const zoneOf = ({ run, board }) => run?.sector ?? PIECES.find((room) => room.id === board.here)?.sector ?? 0;
export function zonesInSight({ run, board }) {
if (run) return [run.sector];
const isLit = (id) => board.solved.includes(id) || board.open.includes(id);
return ZONES.map((_, zone) => zone).filter((zone) => roomsOf(zone).some(isLit));
}
