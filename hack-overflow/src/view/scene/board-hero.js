import { BOARD_FRAME } from '../../core/board.js';
import { distance, holds, reach, rimOf } from '../../core/geometry.js';
import { roomById } from '../../core/levels.js';
import { BODY } from '../cast/hero/poses.js';
import { STANCE, createMapHero } from '../cast/hero/map.js';
import { hold, mix, mixPoint, nearestTurn, smooth } from '../cast/springs.js';
import { createWall, placeOn } from '../cast/wall.js';
import { COLOURS } from '../palette.js';
import { TURN } from '../room/trace.js';
import { BLEND, layerShare } from './board-blend.js';
import { circle, clamp, line, paint, segment } from './pen.js';

const HERO = { size: 0.46, body: 0.3 };
const BOX = { half: 0.34, tall: 1.36, across: 4, up: 6 };
const CLEAR = { icon: 0.4, kernel: 1.64 };
const SEARCH = { step: 0.02, lean: 0.43, beside: 0.3, flat: 0.8, probe: 0.01, perLean: 0.7, perBend: 0.9 };
const SHADE = { wide: 0.26, tall: 0.36, alpha: 0.38 };
const LEAP = { seconds: 0.2, head: 0.65, tail: 0.35, width: 0.2, core: 0.07, spot: 0.15, glow: 0.45 };
const FLASH = { from: 0.13, until: 0.38, gap: 0.08, rays: 5, fan: 0.55, near: 0.06, long: 0.42, width: 0.06, spot: 0.12 };
const ARC = { seconds: 0.42, high: 0.25 };
const LAND = { seconds: 0.2, squash: 0.24, spread: 0.55, mark: 0.05 };
const CALM = { settle: 2 };
const NEAR = { from: 2, gone: 3 };

const leanOf = (up) => Math.atan2(up[0], -up[1]);

const BOX_POINTS = Array.from({ length: (BOX.across + 1) * BOX.up }, (_, i) => {
  const [column, row] = [i % (BOX.across + 1), Math.floor(i / (BOX.across + 1)) + 1];
  return [(2 * column / BOX.across - 1) * BOX.half * HERO.size, (row / BOX.up) * BOX.tall * HERO.size];
});

function boxFits(shape, stand, keep) {
  return BOX_POINTS.every((place) => {
    const point = placeOn(stand, place);
    return holds(shape, point) && distance(point, keep.at) >= keep.radius;
  });
}

function standOn(wall, along) {
  const foot = wall.pointAt(along);
  const feet = [-1, 1].map((side) => wall.pointAt(along + side * BODY.foot * HERO.size));
  const stand = wall.standAt(along, STANCE * HERO.size);
  return { ...stand, foot, feet, lean: leanOf(stand.up), bend: bendAt(wall, along), size: HERO.size };
}

function bendAt(wall, along) {
  const [back, front] = [-1, 1].map((side) => (
    leanOf(wall.standAt(along + side * SEARCH.flat * HERO.size, SEARCH.probe).up)
  ));
  return Math.abs(nearestTurn(back, front) - back);
}

function costOf({ at, lean, bend }, room) {
  const tipped = Math.abs(lean) * SEARCH.perLean + bend * SEARCH.perBend;
  return Math.abs(at[0] - (room.x - SEARCH.beside)) + tipped - (at[1] - room.y);
}

const onBoard = ({ x, y, k }, point) => [x + point[0] * k, y + point[1] * k];
const boardShape = (room) => room.shape.map((corner) => onBoard(room, corner));

function findStand(room) {
  const shape = boardShape(room);
  const wall = createWall(rimOf(shape));
  const keep = { at: [room.x, room.y], radius: room.kernel ? CLEAR.kernel : CLEAR.icon };
  let best = null;
  for (let along = 0; along < wall.length; along += SEARCH.step) {
    const stand = standOn(wall, along);
    const cost = costOf(stand, room);
    const isBetter = Math.abs(stand.lean) <= SEARCH.lean && (!best || cost < best.cost);
    if (isBetter && boxFits(shape, stand, keep)) best = { ...stand, cost };
  }
  return best;
}

const STANDS = new Map();

export function mapStandOf(room) {
  if (!STANDS.has(room.id)) STANDS.set(room.id, findStand(room));
  return STANDS.get(room.id);
}

function middleOf(room) {
  const { at, up } = mapStandOf(room);
  return [at[0] + up[0] * HERO.body, at[1] + up[1] * HERO.body];
}

function bodyIn(memory, room) {
  if (memory.body?.id !== room.id) {
    const { foot } = mapStandOf(room);
    const scaled = (corner) => [(corner[0] - foot[0]) / HERO.size, (corner[1] - foot[1]) / HERO.size];
    const ground = { shape: boardShape(room).map(scaled), feet: [0, 0] };
    memory.body = { id: room.id, hero: createMapHero(memory.calm, ground) };
  }
  return memory.body.hero;
}

function departureOf({ run, flight }) {
  const { frame, room } = run.layers.at(-1);
  const wall = createWall(room.rim);
  const along = wall.placeOf([room.hero.x, room.hero.y]);
  return {
    foot: onBoard(frame, wall.pointAt(along)), size: frame.k,
    lean: leanOf(wall.standAt(along, STANCE).up), seconds: flight.seconds, blend: Math.min(BLEND, flight.seconds),
  };
}

function remember(memory, { state, calm }) {
  if (state.run) {
    memory.from = state.flight?.kind === 'out' && !calm ? departureOf(state) : null;
    return;
  }
  if (state.flight) memory.from = null;
  if (state.mode === 'board') memory.room = state.board.here;
}

const goesToRoom = ({ flight, run }) => flight?.kind === 'dive' || (flight?.kind === 'lock' && !run);

const staysHere = (memory, { board }) => memory.room === board.here;

function leapOf(memory, { state, calm }) {
  const { flight } = state;
  if (calm || !memory.room || !goesToRoom(state) || staysHere(memory, state)) return null;
  return flight.elapsed < (state.run ? FLASH.until : LEAP.seconds) ? flight.elapsed : null;
}

function drawStreak({ ctx }, [from, to], done) {
  const head = mixPoint(from, to, smooth(done / LEAP.head));
  const tail = mixPoint(from, to, smooth((done - LEAP.tail) / (1 - LEAP.tail)));
  ctx.lineCap = 'round';
  segment(ctx, tail, head);
  line(ctx, { colour: COLOURS.teal, width: LEAP.width * (1 - done * done), alpha: LEAP.glow });
  line(ctx, { colour: COLOURS.ink, width: LEAP.core });
  circle(ctx, head, LEAP.spot * (1 - done * done));
  paint(ctx, COLOURS.ink);
  ctx.lineCap = 'butt';
}

function outsideWall(from, { frame, room }) {
  const hero = [room.hero.x, room.hero.y];
  const [across, down] = [(from[0] - frame.x) / frame.k - hero[0], (from[1] - frame.y) / frame.k - hero[1]];
  const length = Math.hypot(across, down);
  const way = [across / length, down / length];
  const span = reach(room.shape, hero, way) + FLASH.gap / frame.k;
  if (span >= length) return null;
  return { at: onBoard(frame, [hero[0] + way[0] * span, hero[1] + way[1] * span]), way };
}

function drawFlash({ ctx }, { at, way }, done) {
  if (done <= 0 || done >= 1) return;
  const out = smooth(done);
  const back = Math.atan2(way[1], way[0]);
  const [start, end] = [FLASH.near + FLASH.long * out / 2, FLASH.near + FLASH.long * out];
  for (let i = 0; i < FLASH.rays; i += 1) {
    const angle = back + (i - (FLASH.rays - 1) / 2) * FLASH.fan;
    const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
    segment(ctx, [at[0] + dx * start, at[1] + dy * start], [at[0] + dx * end, at[1] + dy * end]);
    line(ctx, { colour: COLOURS.ink, width: FLASH.width, alpha: 1 - done * done });
  }
  circle(ctx, at, FLASH.spot * (1 - out));
  paint(ctx, COLOURS.teal);
}

function leap(memory, pen, elapsed) {
  const { run, board } = pen.state;
  const from = middleOf(roomById(memory.room));
  const wall = run ? outsideWall(from, run.layers[0]) : null;
  if (run && !wall) return;
  const to = wall ? wall.at : middleOf(roomById(board.here));
  if (elapsed < LEAP.seconds) drawStreak(pen, [from, to], elapsed / LEAP.seconds);
  if (wall) drawFlash(pen, wall, (elapsed - FLASH.from) / (FLASH.until - FLASH.from));
}

const restPose = (stand) => ({ at: stand.foot, size: HERO.size, lean: stand.lean, turn: 0, landed: 1 });

function arcPose(stand, from, age) {
  const done = smooth(smooth(age / ARC.seconds));
  const [left, top] = mixPoint(from.foot, stand.foot, done);
  return {
    at: [left, top - Math.sin(Math.PI * done) * ARC.high], size: mix(from.size, HERO.size, done), lean: stand.lean,
    turn: (nearestTurn(stand.lean, from.lean) - stand.lean) * (1 - done),
    landed: hold((age - ARC.seconds) / LAND.seconds, 0, 1),
  };
}

function ageOf({ seconds, blend }, { flight, board }) {
  return flight ? flight.elapsed - (seconds - blend) : blend + board.arrived;
}

function poseOf(memory, { state }) {
  const stand = mapStandOf(roomById(state.board.here));
  const age = memory.from ? ageOf(memory.from, state) : Infinity;
  return age < ARC.seconds + LAND.seconds ? arcPose(stand, memory.from, Math.max(0, age)) : restPose(stand);
}

function drawMark({ ctx }, landed) {
  if (landed <= 0 || landed >= 1) return;
  segment(ctx, [-LAND.spread * landed, 0], [LAND.spread * landed, 0]);
  line(ctx, { colour: COLOURS.teal, width: LAND.mark, alpha: 1 - landed });
}

function drawShade({ ctx }) {
  ctx.beginPath();
  ctx.ellipse(0, -HERO.body, SHADE.wide, SHADE.tall, 0, 0, TURN);
  paint(ctx, COLOURS.bg, SHADE.alpha);
}

function paintBody(pen, body, { at, size, lean, turn, landed }) {
  const { ctx } = pen;
  const squash = LAND.squash * Math.sin(Math.PI * landed) * (1 - landed);
  ctx.save();
  ctx.translate(...at);
  ctx.rotate(turn + lean);
  drawMark(pen, landed);
  ctx.scale(1 + squash, 1 - squash);
  drawShade(pen);
  ctx.rotate(-lean);
  body.draw(ctx, { at: [0, 0], size });
  ctx.restore();
}

function standsOnBoard(memory, { state, calm }) {
  const { run, flight } = state;
  if (!run) return true;
  if (flight?.kind === 'dive') return staysHere(memory, state) && flight.elapsed < BLEND;
  if (flight?.kind !== 'out') return false;
  return calm || layerShare(flight) < 1;
}

function shownOf(memory, { state, calm, zoom = 1 }) {
  const { flight, run } = state;
  if (run && flight?.kind === 'out' && !calm) return 1;
  const near = clamp((NEAR.gone - zoom) / (NEAR.gone - NEAR.from));
  if (run) return near * (1 - layerShare(flight));
  const isComing = flight?.kind === 'lock' && !staysHere(memory, state);
  return isComing ? near * clamp((flight.elapsed - LEAP.seconds) / BLEND) : near;
}

function fadeBody(pen, shown, paintIt) {
  if (shown >= 1) paintIt(pen);
  else pen.group?.(shown, (ctx) => {
    pen.stage.useFrame(BOARD_FRAME);
    paintIt({ ...pen, ctx });
  });
}

function drawBody(memory, pen) {
  const body = bodyIn(memory, roomById(pen.state.board.here));
  const pose = poseOf(memory, pen);
  fadeBody(pen, shownOf(memory, pen), (into) => paintBody(into, body, pose));
}

export function createBoardHero(calm) {
  const memory = { calm, room: null, from: null, body: null, lived: 0 };
  return {
    step(seconds, pen) {
      remember(memory, pen);
      if (pen.state.run || (calm && memory.lived > CALM.settle)) return;
      memory.lived += seconds;
      bodyIn(memory, roomById(pen.state.board.here)).step(seconds);
    },
    draw(pen) {
      if (pen.state.run) remember(memory, pen);
      const elapsed = leapOf(memory, pen);
      if (elapsed !== null) leap(memory, pen, elapsed);
      else if (standsOnBoard(memory, pen)) drawBody(memory, pen);
    },
  };
}
