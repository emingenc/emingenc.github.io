import { COLOURS, FONT } from './palette.js';

const SHAKE_DECAY = 2.6;
const SHAKE_PIXELS = 15;
const FLASH_DECAY = 2.2;
const FLASH_GAP = 0.34;
const FLASH_ALPHA = 0.35;

const START_FRAME = { x: 0, y: 0, k: 1 };
const TURN = Math.PI * 2;
const CALM_SHARE = 3;
const SPARK = { colour: COLOURS.teal, speed: 7, life: 0.45, size: 0.13, dir: null, spread: TURN, drag: 4 };
const SPEED = { least: 0.35, range: 0.9 };
const LIFE = { least: 0.5, range: 0.8 };
const SIZE = { least: 0.5, range: 1 };
const SPARK_FADE = 1.6;
const SPARK_SHRUNK = 0.3;
const RING = { radius: 1.2, seconds: 0.35, colour: COLOURS.teal, width: 0.12 };
const RING_GROWTH = { start: 0.25, range: 0.75, ease: 3, thinnest: 0.02 };
const WORD = { colour: COLOURS.ink, size: 0.7 };
const WORD_LIFE = 0.8;
const WORD_RISE = 1.4;
const WORD_FADE = 2.5;

const vary = ({ least, range }) => least + Math.random() * range;

function makeSpark(at, look) {
  const { dir, spread } = look;
  const angle = dir === null ? Math.random() * TURN : dir + (Math.random() - 1 / 2) * spread;
  const speed = look.speed * vary(SPEED);
  return {
    x: at[0], y: at[1], vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    left: look.life * vary(LIFE), life: look.life, size: look.size * vary(SIZE),
    colour: look.colour, drag: look.drag,
  };
}

function moveSpark(spark, seconds) {
  spark.left -= seconds;
  spark.vx -= spark.vx * spark.drag * seconds;
  spark.vy -= spark.vy * spark.drag * seconds;
  spark.x += spark.vx * seconds;
  spark.y += spark.vy * seconds;
}

function drawSpark(ctx, spark) {
  const { left, life, size, colour } = spark;
  const side = size * Math.min(1, left / life + SPARK_SHRUNK);
  ctx.globalAlpha = Math.min(1, (left / life) * SPARK_FADE);
  ctx.fillStyle = colour;
  ctx.fillRect(spark.x - side / 2, spark.y - side / 2, side, side);
}

function drawRing(ctx, ring) {
  const { radius, width, colour, left, life } = ring;
  const done = 1 - left / life;
  const grown = 1 - (1 - done) ** RING_GROWTH.ease;
  ctx.globalAlpha = 1 - done;
  ctx.strokeStyle = colour;
  ctx.lineWidth = width * (1 - done) + RING_GROWTH.thinnest;
  ctx.beginPath();
  ctx.arc(ring.x, ring.y, radius * (RING_GROWTH.start + RING_GROWTH.range * grown), 0, TURN);
  ctx.stroke();
}

function drawWord(ctx, word) {
  const { text, colour, size, left } = word;
  ctx.globalAlpha = Math.min(1, left * WORD_FADE);
  ctx.fillStyle = colour;
  ctx.font = `${size}px ${FONT}`;
  ctx.fillText(text, word.x, word.y);
}

function drawLive(ctx, { sparks, rings, words }) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const spark of sparks) drawSpark(ctx, spark);
  for (const ring of rings) drawRing(ctx, ring);
  ctx.restore();
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const word of words) drawWord(ctx, word);
  ctx.restore();
}

function moveInto(item, from, to) {
  item.x = (from.x + item.x * from.k - to.x) / to.k;
  item.y = (from.y + item.y * from.k - to.y) / to.k;
}

function makeRing(at, look) {
  const { radius, seconds, colour, width } = { ...RING, ...look };
  return { x: at[0], y: at[1], radius, colour, width, left: seconds, life: seconds };
}

function stepLive(live, seconds) {
  for (const spark of live.sparks) moveSpark(spark, seconds);
  for (const ring of live.rings) ring.left -= seconds;
  for (const word of live.words) {
    word.left -= seconds;
    word.y -= seconds * WORD_RISE;
  }
  for (const kind of Object.keys(live)) live[kind] = live[kind].filter((item) => item.left > 0);
}

function rebaseLive(live, from, to) {
  const ratio = from.k / to.k;
  for (const item of Object.values(live).flat()) moveInto(item, from, to);
  for (const spark of live.sparks) {
    spark.vx *= ratio;
    spark.vy *= ratio;
    spark.size *= ratio;
  }
  for (const ring of live.rings) {
    ring.radius *= ratio;
    ring.width *= ratio;
  }
  for (const word of live.words) word.size *= ratio;
}

function createLive(calm) {
  const live = { sparks: [], rings: [], words: [] };
  return {
    burst(at, count, look) {
      const full = { ...SPARK, ...look };
      const total = calm ? Math.ceil(count / CALM_SHARE) : count;
      for (let i = 0; i < total; i++) live.sparks.push(makeSpark(at, full));
    },
    ring: (at, look) => live.rings.push(makeRing(at, look)),
    word(at, text, look) {
      live.words.push({ x: at[0], y: at[1], text, ...WORD, ...look, left: WORD_LIFE });
    },
    step: (seconds) => stepLive(live, seconds),
    rebase: (from, to) => rebaseLive(live, from, to),
    draw: (ctx) => drawLive(ctx, live),
  };
}

function createClock(calm) {
  const time = { hold: 0, slowLeft: 0, slowFactor: 1 };
  return {
    freeze(seconds) {
      time.hold = Math.max(time.hold, seconds);
    },
    slow(factor, seconds) {
      if (!calm) Object.assign(time, { slowFactor: factor, slowLeft: seconds });
    },
    step: (seconds) => stepClock(time, seconds),
  };
}

function stepClock(time, seconds) {
  time.slowLeft = Math.max(0, time.slowLeft - seconds);
  if (time.hold > 0) {
    time.hold -= seconds;
    return 0;
  }
  return time.slowLeft > 0 ? seconds * time.slowFactor : seconds;
}

function createScreen(calm) {
  const view = { trauma: 0, offset: { x: 0, y: 0 }, now: 0, flashedAt: -Infinity, colour: '', alpha: 0 };
  return {
    light: view,
    shift: () => view.offset,
    shake(amount) {
      if (!calm) view.trauma = Math.min(1, view.trauma + amount);
    },
    flash(colour, alpha = FLASH_ALPHA) {
      if (calm || view.now - view.flashedAt < FLASH_GAP) return;
      Object.assign(view, { colour, alpha, flashedAt: view.now });
    },
    step: (seconds) => stepScreen(view, seconds),
  };
}

function stepScreen(view, seconds) {
  view.now += seconds;
  view.trauma = Math.max(0, view.trauma - seconds * SHAKE_DECAY);
  view.alpha = Math.max(0, view.alpha - seconds * FLASH_DECAY);
  const reach = view.trauma * view.trauma * SHAKE_PIXELS;
  const jitter = () => Math.random() * reach - reach / 2;
  view.offset = { x: jitter(), y: jitter() };
}

function drawFlash(stage, light) {
  if (light.alpha <= 0) return;
  const { ctx, size } = stage;
  ctx.save();
  ctx.globalAlpha = light.alpha;
  ctx.fillStyle = light.colour;
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.restore();
}

function stepAll({ clock, screen, live }, seconds) {
  screen.step(seconds);
  const simulated = clock.step(seconds);
  live.step(simulated);
  return simulated;
}

function drawAll(stage, { screen, live }, frame) {
  stage.useFrame(frame);
  live.draw(stage.ctx);
  stage.usePixels();
  drawFlash(stage, screen.light);
}

export function createEffects(calm) {
  const parts = { clock: createClock(calm), screen: createScreen(calm), live: createLive(calm) };
  const { clock, screen, live } = parts;
  const effects = {
    frame: START_FRAME,
    burst: live.burst,
    ring: live.ring,
    word: live.word,
    freeze: clock.freeze,
    slow: clock.slow,
    shake: screen.shake,
    flash: screen.flash,
    shift: screen.shift,
    step: (seconds) => stepAll(parts, seconds),
    rebase(to) {
      live.rebase(effects.frame, to);
      effects.frame = to;
    },
    draw: (stage) => drawAll(stage, parts, effects.frame),
  };
  return effects;
}
