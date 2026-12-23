import { seeded } from '../core/random.js';
import { smooth } from '../view/cast/springs.js';
export const NOISE_SIZE = 256;
const CHANNELS = 4;
const FULL = 255;
const OCTAVES = [{ cells: 4, weight: 0.5 }, { cells: 8, weight: 0.27 }, { cells: 16, weight: 0.15 }, { cells: 32, weight: 0.08 }];
const SEED = 7;
function createGrid(random, cells) {
const values = Float32Array.from({ length: cells * cells }, random);
const valueAt = (column, row) => values[(row % cells) * cells + (column % cells)];
return (left, top) => {
const [column, row] = [Math.floor(left), Math.floor(top)];
const [across, down] = [smooth(left - column), smooth(top - row)];
const upper = valueAt(column, row) * (1 - across) + valueAt(column + 1, row) * across;
const lower = valueAt(column, row + 1) * (1 - across) + valueAt(column + 1, row + 1) * across;
return upper * (1 - down) + lower * down;
};
}
export function createNoise() {
const random = seeded(SEED);
const layers = OCTAVES.map(({ cells, weight }) => ({ at: createGrid(random, cells), step: cells / NOISE_SIZE, weight }));
const bytes = new Uint8Array(NOISE_SIZE * NOISE_SIZE * CHANNELS).fill(FULL);
for (let i = 0; i < NOISE_SIZE * NOISE_SIZE; i += 1) {
const [left, top] = [i % NOISE_SIZE, Math.floor(i / NOISE_SIZE)];
const cloud = layers.reduce((sum, { at, step, weight }) => sum + at(left * step, top * step) * weight, 0);
bytes[i * CHANNELS] = cloud * FULL;
bytes[i * CHANNELS + 1] = random() * FULL;
}
return bytes;
}
