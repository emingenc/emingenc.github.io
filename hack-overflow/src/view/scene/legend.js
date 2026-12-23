import { drawFoeIcon } from '../cast/foe/index.js';
import { wordScale } from '../layout.js';
import { COLOURS } from '../palette.js';
import { TURN, circle, clamp, line, outline, paint, segment, write } from './pen.js';

const CELL = { wide: 88, high: 64, wall: 3.5, line: 2, base: '#04070d', pocket: '#05080f', claimed: 0.34 };
const FIRST = { ceiling: 30, floor: 40 };
const SECOND = { left: 48, right: 41 };
const FOE = { size: 23, ring: 16.5, track: 2, trackAlpha: 0.34, bar: 5, mark: 6.5, markTurn: 0.025 };
const BURST = { size: 25, ring: 18, width: 3, rays: 8, from: 22, to: 28 };
const ARROW = { wide: 7, high: 14, width: 3 };
const GAP = 26;
const TEXT = { row: 18, column: 26, below: 17, beside: 14, longest: 5.9, alpha: 0.9 };
const SCALE = { least: 0.8, row: 1.5, column: 1 };
const GROUND = { beside: 200, above: 16, right: 34, edge: 14, top: 66 };
const POP = { seconds: 0.26, gap: 0.2, over: 1.5 };
const TOP = -TURN / 2 / 2;

const cutAt = (down) => FIRST.ceiling + ((FIRST.floor - FIRST.ceiling) * down) / CELL.high;
const WALL = [[0, 0], [CELL.wide, 0], [CELL.wide, CELL.high], [0, CELL.high]];
const LARGE = [[FIRST.ceiling, 0], [CELL.wide, 0], [CELL.wide, CELL.high], [FIRST.floor, CELL.high]];
const SMALL = [[FIRST.ceiling, 0], [CELL.wide, 0], [CELL.wide, SECOND.right], [cutAt(SECOND.left), SECOND.left]];
const PICTURES = [
  { words: 'CUT ITS ROOM', pocket: LARGE, left: 62, top: 32, filled: 0.3, heat: 0 },
  { words: 'THE RING FILLS', pocket: SMALL, left: 62, top: 22, filled: 0.8, heat: 0.24 },
  { words: 'IT BURSTS', pocket: null, left: 44, top: 32 },
];
const LAST = PICTURES.length - 1;
const ROW = {
  wide: PICTURES.length * CELL.wide + LAST * GAP, high: CELL.high + TEXT.below + TEXT.row / 2, most: SCALE.row,
};
const COLUMN = {
  wide: CELL.wide + TEXT.beside + TEXT.column * TEXT.longest, high: PICTURES.length * CELL.high + LAST * GAP,
  most: SCALE.column,
};

function scaleOf({ edges }, full, free) {
  const most = full.most * wordScale({ width: edges.right - edges.left, height: edges.bottom - edges.top });
  return Math.min(most, free.wide / full.wide, free.high / full.high);
}

function columnAt(pen, left) {
  const { edges, roomBox } = pen;
  const scale = scaleOf(pen, COLUMN, {
    wide: edges.right - GROUND.edge - left, high: edges.bottom - edges.top - 2 * GROUND.edge,
  });
  return {
    scale, left, top: (roomBox.top + roomBox.bottom - COLUMN.high * scale) / 2, across: 0, down: CELL.high + GAP,
    caption: { left: CELL.wide + TEXT.beside, top: CELL.high / 2, align: 'left', size: TEXT.column },
  };
}

function rowAt(pen, bottom) {
  const { edges } = pen;
  const high = bottom - edges.top - GROUND.top;
  const scale = scaleOf(pen, ROW, { wide: edges.right - edges.left - 2 * GROUND.edge, high });
  return {
    scale, left: edges.middle - (ROW.wide * scale) / 2, top: bottom - (high + ROW.high * scale) / 2,
    across: CELL.wide + GAP, down: 0,
    caption: { left: CELL.wide / 2, top: CELL.high + TEXT.below, align: 'center', size: TEXT.row },
  };
}

function placeOf(pen) {
  const { edges, roomBox } = pen;
  const left = roomBox.right + GROUND.right;
  if (edges.right - GROUND.edge - left >= GROUND.beside) return columnAt(pen, left);
  return rowAt(pen, roomBox.top - GROUND.above);
}

function drawRing(ctx, { left, top, filled }) {
  circle(ctx, [left, top], FOE.ring);
  line(ctx, { colour: COLOURS.ink, width: FOE.track, alpha: FOE.trackAlpha });
  const end = TOP + filled * TURN;
  ctx.beginPath();
  ctx.arc(left, top, FOE.ring, TOP, end);
  line(ctx, { colour: COLOURS.red, width: FOE.bar });
  ctx.beginPath();
  ctx.arc(left, top, FOE.ring, end - FOE.markTurn * TURN, end);
  line(ctx, { colour: COLOURS.ink, width: FOE.mark });
}

function drawPocket(ctx, picture) {
  outline(ctx, picture.pocket);
  paint(ctx, CELL.pocket);
  paint(ctx, COLOURS.red, picture.heat);
  line(ctx, { colour: COLOURS.teal, width: CELL.line });
  drawRing(ctx, picture);
  drawFoeIcon(ctx, { at: [picture.left, picture.top], size: FOE.size, colour: COLOURS.red });
}

function drawBurst(ctx, { left, top }) {
  for (let i = 0; i < BURST.rays; i += 1) {
    const [dx, dy] = [Math.cos((i / BURST.rays) * TURN), Math.sin((i / BURST.rays) * TURN)];
    segment(ctx, [left + dx * BURST.from, top + dy * BURST.from], [left + dx * BURST.to, top + dy * BURST.to]);
    line(ctx, { colour: COLOURS.ink, width: BURST.width });
  }
  circle(ctx, [left, top], BURST.ring);
  line(ctx, { colour: COLOURS.ink, width: BURST.width });
  drawFoeIcon(ctx, { at: [left, top], size: BURST.size, colour: COLOURS.ink });
}

function drawPicture(ctx, picture) {
  outline(ctx, WALL);
  paint(ctx, CELL.base);
  paint(ctx, COLOURS.teal, CELL.claimed);
  if (picture.pocket) drawPocket(ctx, picture);
  else drawBurst(ctx, picture);
  outline(ctx, WALL);
  line(ctx, { colour: COLOURS.teal, width: CELL.wall });
}

function drawArrow(ctx, { down }) {
  ctx.save();
  if (down) ctx.translate(CELL.wide / 2, -GAP / 2);
  else ctx.translate(-GAP / 2, CELL.high / 2);
  if (down) ctx.rotate(TURN / 2 / 2);
  ctx.beginPath();
  ctx.moveTo(-ARROW.wide / 2, -ARROW.high / 2);
  ctx.lineTo(ARROW.wide / 2, 0);
  ctx.lineTo(-ARROW.wide / 2, ARROW.high / 2);
  line(ctx, { colour: COLOURS.dim, width: ARROW.width });
  ctx.restore();
}

function drawCell(ctx, place, { index, grow }) {
  const { scale, left, top, across, down } = place;
  ctx.save();
  ctx.translate(left + index * across * scale, top + index * down * scale);
  ctx.scale(scale, scale);
  if (index) drawArrow(ctx, place);
  ctx.translate(CELL.wide / 2, CELL.high / 2);
  ctx.scale(grow, grow);
  ctx.translate(-CELL.wide / 2, -CELL.high / 2);
  drawPicture(ctx, PICTURES[index]);
  ctx.restore();
}

function writeCaption(ctx, place, { index, shown }) {
  const { scale, left, top, across, down, caption } = place;
  const at = [left + (index * across + caption.left) * scale, top + (index * down + caption.top) * scale];
  ctx.globalAlpha = TEXT.alpha * shown;
  write(ctx, PICTURES[index].words, { at, size: caption.size * scale, colour: COLOURS.ink, align: caption.align });
  ctx.globalAlpha = 1;
}

const popped = (part) => 1 + (part - 1) ** 2 * ((POP.over + 1) * (part - 1) + POP.over);

export function createLegend(calm) {
  let age = 0;
  return {
    step(seconds, { legend }) {
      age = legend ? age + seconds : 0;
    },
    draw(pen) {
      if (!pen.state.legend || !pen.roomBox || !age) return;
      const place = placeOf(pen);
      if (place.scale < SCALE.least) return;
      PICTURES.forEach((_, index) => {
        const part = calm ? 1 : clamp((age - index * POP.gap) / POP.seconds);
        const shown = clamp(part * 2 - 1);
        if (part > 0) drawCell(pen.ctx, place, { index, grow: popped(part) });
        if (shown > 0) writeCaption(pen.ctx, place, { index, shown });
      });
    },
  };
}
