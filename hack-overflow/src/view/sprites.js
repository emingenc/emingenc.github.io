const IMAGE_URL = new URL('../../assets/art/cast.webp', import.meta.url).href;
const ATLAS_URL = new URL('../../assets/art/cast.json', import.meta.url).href;
const DODGE_ALPHA = 0.5;

export function createSprites(image, atlas, doc) {
  const sheet = { image, atlas, doc, tints: new Map() };
  return {
    has: (name) => Object.hasOwn(atlas.frames, name),
    draw: (ctx, name, place) => draw(sheet, ctx, { name, ...place }),
  };
}

export async function loadSprites(doc) {
  const win = doc.defaultView;
  const image = new win.Image();
  image.src = IMAGE_URL;
  const [atlas] = await Promise.all([loadAtlas(win), image.decode()]);
  return createSprites(image, atlas, doc);
}

async function loadAtlas(win) {
  const response = await win.fetch(ATLAS_URL);
  if (!response.ok) throw new Error(`The sprite atlas did not load: ${response.status}`);
  return response.json();
}

function draw(sheet, ctx, sprite) {
  const { name, x, y, alpha = 1, turn = 0, stretch = [1, 1] } = sprite;
  if (!Object.hasOwn(sheet.atlas.frames, name)) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  if (turn) ctx.rotate(turn);
  ctx.scale(...stretch);
  paint(sheet, ctx, sprite);
  ctx.restore();
}

function paint(sheet, ctx, { name, size = 1, tint }) {
  const frame = sheet.atlas.frames[name];
  const width = (size * frame.w) / sheet.atlas.px;
  const corner = -width / 2;
  if (tint) {
    ctx.drawImage(tinted(sheet, name, tint), corner, corner, width, width);
    return;
  }
  ctx.drawImage(sheet.image, frame.x, frame.y, frame.w, frame.h, corner, corner, width, width);
}

function tinted(sheet, name, colour) {
  const key = name + colour;
  if (!sheet.tints.has(key)) sheet.tints.set(key, tintFrame(sheet, sheet.atlas.frames[name], colour));
  return sheet.tints.get(key);
}

function tintFrame({ image, doc }, frame, colour) {
  const { x, y, w, h } = frame;
  const canvas = doc.createElement('canvas');
  Object.assign(canvas, { width: w, height: h });
  const ctx = canvas.getContext('2d');
  const copy = () => ctx.drawImage(image, x, y, w, h, 0, 0, w, h);
  copy();
  ctx.globalCompositeOperation = 'color';
  ctx.fillStyle = colour;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'color-dodge';
  ctx.globalAlpha = DODGE_ALPHA;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'destination-in';
  copy();
  return canvas;
}
