
const TWIN = { twin: true };
const DARK = { dark: true };
const BAND = { band: true };
const SPIDER = { spider: true };

export const NODES = [
  {
    id: 'lc217', sector: 0, from: [],
    layers: [
      { shape: '*', foes: '.', speed: 2.4, seed: 0, need: 0.19 },
      { shape: 'penta', foes: '..', speed: 2.7, seed: 2, need: 0.18 },
    ],
  },
  {
    id: 'lc1', sector: 0, from: ['lc217'],
    layers: [
      { shape: '*', foes: 'aa', speed: 2.7, seed: 0 },
      { shape: 'box', foes: 'aabb', speed: 2.9, seed: 2 },
    ],
  },
  {
    id: 'lc242', sector: 0, from: ['lc217'],
    layers: [
      { shape: '*', foes: '..', speed: 2.7, seed: 1, ...SPIDER },
      { shape: 'oct', foes: 'aa.', speed: 2.73, seed: 6, ...SPIDER },
    ],
  },
  {
    id: 'lc128', sector: 0, from: ['lc1', 'lc242'],
    layers: [
      { shape: '*', foes: 'aaa.', speed: 2.8, seed: 3 },
      { shape: 'hex', foes: 'aaabbb', speed: 2.73, seed: 1, ...SPIDER },
    ],
  },
  {
    id: 'lc347', sector: 0, from: ['lc128'],
    layers: [
      { shape: '*', foes: 'aabb.', speed: 3.1, seed: 2, ...SPIDER },
      { shape: 'kite', foes: 'aaa..', speed: 3, seed: 4 },
      { shape: 'hept', foes: 'aaabbbcc', speed: 3, seed: 2, ...SPIDER },
    ],
  },
  {
    id: 'lc125', sector: 1, from: ['lc347', 'lc128'],
    layers: [
      { shape: '*', foes: '..', speed: 2.7, seed: 0, ...TWIN },
      { shape: 'hex', foes: '....', speed: 2.7, seed: 2, ...TWIN },
    ],
  },
  {
    id: 'lc167', sector: 1, from: ['lc125'],
    layers: [
      { shape: '*', foes: '....', speed: 2.8, seed: 2, ...TWIN },
      { shape: 'box', foes: '.....', speed: 2.8, seed: 0, ...TWIN },
      { shape: 'gem', foes: 'aaabbb', speed: 2.7, seed: 3, ...TWIN },
    ],
  },
  {
    id: 'lc680', sector: 1, from: ['lc125'],
    layers: [
      { shape: '*', foes: '...', speed: 2.9, seed: 3, ...TWIN, ...SPIDER },
      { shape: 'flat', foes: '.....', speed: 2.23, seed: 4, ...TWIN },
      { shape: 'oct', foes: 'aabbcc', speed: 2.7, seed: 2, ...TWIN },
    ],
  },
  {
    id: 'lc11', sector: 1, from: ['lc167', 'lc680'],
    layers: [
      { shape: '*', foes: '....', speed: 2.7, seed: 1, ...TWIN, ...SPIDER },
      { shape: 'hex', foes: 'aa...', speed: 2.42, seed: 6, ...TWIN },
      { shape: 'hept', foes: 'aaabbb..', speed: 2.23, seed: 0, ...TWIN },
    ],
  },
  {
    id: 'lc42', sector: 1, from: ['lc11', 'lc167'],
    layers: [
      { shape: '*', foes: '.....', speed: 3, seed: 0, ...TWIN },
      { shape: 'oct', foes: 'aabb..', speed: 2.7, seed: 6, ...TWIN, ...SPIDER },
      { shape: 'box', foes: 'aaabbbcc', speed: 2.6, seed: 0, ...TWIN },
    ],
  },
  {
    id: 'lc20', sector: 2, from: ['lc42'],
    layers: [
      { shape: '*', foes: '12', speed: 2.8, seed: 0 },
      { shape: 'penta', foes: '12aa', speed: 2.7, seed: 2 },
    ],
  },
  {
    id: 'lc682', sector: 2, from: ['lc20'],
    layers: [
      { shape: '*', foes: '123', speed: 2.8, seed: 1 },
      { shape: 'oct', foes: '12aaa', speed: 2.6, seed: 0, ...SPIDER },
    ],
  },
  {
    id: 'lc739', sector: 2, from: ['lc20'],
    layers: [
      { shape: '*', foes: '123.', speed: 2.9, seed: 2 },
      { shape: 'kite', foes: '12aabb', speed: 2.8, seed: 9 },
    ],
  },
  {
    id: 'lc84', sector: 2, from: ['lc682', 'lc739'],
    layers: [
      { shape: '*', foes: '1234', speed: 2.9, seed: 5, ...TWIN },
      { shape: 'oct', foes: '123aaa', speed: 2.7, seed: 4, ...SPIDER },
      { shape: 'flat', foes: '12345', speed: 2.42, seed: 0, ...TWIN },
    ],
  },
  {
    id: 'lc704', sector: 3, from: ['lc84'],
    layers: [
      { shape: '*', foes: '..', speed: 2.6, seed: 2, ...DARK },
      { shape: 'hex', foes: 'aaa.', speed: 2.4, seed: 12, ...DARK },
    ],
  },
  {
    id: 'lc35', sector: 3, from: ['lc704'],
    layers: [
      { shape: '*', foes: '...', speed: 2.4, seed: 3, ...DARK },
      { shape: 'trap', foes: '....', speed: 2.6, seed: 5, ...DARK },
      { shape: 'oct', foes: 'aaa..', speed: 2.3, seed: 14, ...DARK },
    ],
  },
  {
    id: 'lc74', sector: 3, from: ['lc704'],
    layers: [
      { shape: '*', foes: '..', speed: 2.42, seed: 6, ...DARK, ...SPIDER },
      { shape: 'box', foes: '....', speed: 2.5, seed: 0, ...DARK },
      { shape: 'round', foes: 'aaabbb', speed: 2.26, seed: 13, ...DARK },
    ],
  },
  {
    id: 'lc153', sector: 3, from: ['lc35', 'lc74'],
    layers: [
      { shape: '*', foes: '....', speed: 2.33, seed: 3, ...DARK, ...TWIN },
      { shape: 'kite', foes: '...', speed: 2.6, seed: 1, ...DARK, ...SPIDER },
      { shape: 'gem', foes: '12.', speed: 2.5, seed: 14, ...DARK },
    ],
  },
  {
    id: 'lc875', sector: 3, from: ['lc153', 'lc35'],
    layers: [
      { shape: '*', foes: '...', speed: 2.7, seed: 7, ...DARK, ...SPIDER },
      { shape: 'flat', foes: 'aabb', speed: 2.6, seed: 2, ...DARK },
      { shape: 'round', foes: 'aaa..', speed: 2.1, seed: 17, ...DARK },
    ],
  },
  {
    id: 'lc121', sector: 4, from: ['lc875'],
    layers: [
      { shape: '*', foes: '...', speed: 3.6, seed: 0, ...BAND },
      { shape: 'hex', foes: 'aa....', speed: 3.5, seed: 1, ...BAND },
    ],
  },
  {
    id: 'lc219', sector: 4, from: ['lc121'],
    layers: [
      { shape: '*', foes: '....', speed: 3.7, seed: 0, ...BAND },
      { shape: 'oct', foes: 'aaabbb', speed: 3.35, seed: 0, ...BAND },
      { shape: 'house', foes: 'aaa...', speed: 3.35, seed: 7, ...BAND },
    ],
  },
  {
    id: 'lc3', sector: 4, from: ['lc121'],
    layers: [
      { shape: '*', foes: '....', speed: 3.6, seed: 4, ...BAND, ...SPIDER },
      { shape: 'penta', foes: 'aabb..', speed: 3.6, seed: 6, ...BAND },
      { shape: 'trap', foes: 'aaabb..', speed: 3.35, seed: 4, ...BAND },
    ],
  },
  {
    id: 'lc424', sector: 4, from: ['lc219', 'lc3'],
    layers: [
      { shape: '*', foes: 'aa....', speed: 3.6, seed: 2, ...BAND },
      { shape: 'flat', foes: '.....', speed: 3.26, seed: 5, ...BAND, ...SPIDER },
      { shape: 'round', foes: '12aaa.', speed: 3.26, seed: 5, ...BAND },
    ],
  },
  {
    id: 'lc567', sector: 4, from: ['lc424'],
    layers: [
      { shape: '*', foes: '......', speed: 3.35, seed: 7, ...BAND },
      { shape: 'gem', foes: '1234', speed: 3.26, seed: 3, ...BAND },
      { shape: 'box', foes: 'aabbcc.', speed: 3.35, seed: 7, ...BAND, ...SPIDER },
    ],
  },
];

export const KERNEL_LAYERS = [
  { shape: '*', foes: 'aaabbbcc', speed: 2.88, seed: 7, ...SPIDER },
  { shape: 'hex', foes: '......', speed: 2.2, seed: 0, ...TWIN },
  { shape: 'oct', foes: '123aaa', speed: 2.8, seed: 3, ...SPIDER },
  { shape: 'house', foes: '....', speed: 2.54, seed: 1, ...DARK, ...SPIDER },
  { shape: 'round', foes: 'aaa....', speed: 2.42, seed: 2, ...BAND, ...TWIN },
];
