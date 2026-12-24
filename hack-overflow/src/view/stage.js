const MAX_RATIO = 2;
const START_CAMERA = { x: 0, y: 0, s: 40 };
export function cameraOn(ctx, size) {
const stage = {
ctx, size,
camera: { ...START_CAMERA },
shift: { x: 0, y: 0 },
world: null,
veil: 1,
useFrame: (frame) => useFrame(stage, frame),
usePixels: () => usePixels(stage),
pointIn: (frame, pixel) => pointIn(stage, frame, pixel),
pixelOf: (frame, point) => pixelOf(stage, frame, point),
};
return stage;
}
export function createStage(canvas, win) {
const stage = cameraOn(canvas.getContext('2d'), { width: 0, height: 0, ratio: 1 });
stage.fit = () => fitCanvas(canvas, win, stage.size);
stage.fit();
return stage;
}
function fitCanvas(canvas, win, size) {
const ratio = Math.min(MAX_RATIO, win.devicePixelRatio || 1);
const { innerWidth: width, innerHeight: height } = win;
Object.assign(size, { width, height, ratio });
canvas.width = width * ratio;
canvas.height = height * ratio;
canvas.style.width = `${width}px`;
canvas.style.height = `${height}px`;
}
function pixelOf({ camera, size }, frame, point) {
return [
(frame.x + point[0] * frame.k - camera.x) * camera.s + size.width / 2,
(frame.y + point[1] * frame.k - camera.y) * camera.s + size.height / 2,
];
}
function pointIn({ camera, size }, frame, [px, py]) {
return [
((px - size.width / 2) / camera.s + camera.x - frame.x) / frame.k,
((py - size.height / 2) / camera.s + camera.y - frame.y) / frame.k,
];
}
function useFrame(stage, frame) {
const { ratio } = stage.size;
const scale = frame.k * stage.camera.s;
const [left, top] = pixelOf(stage, frame, [0, 0]);
const { shift, ctx } = stage;
ctx.setTransform(ratio * scale, 0, 0, ratio * scale, ratio * (left + shift.x), ratio * (top + shift.y));
return scale;
}
function usePixels({ ctx, size }) {
ctx.setTransform(size.ratio, 0, 0, size.ratio, 0, 0);
}
