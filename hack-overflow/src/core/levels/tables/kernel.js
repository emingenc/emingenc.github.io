import { BAND, DARK, guarded } from './flags.js';
export const KERNEL_LAYERS = [
{ shape: '*', foes: '#aabb', late: 'cc', speed: 2.6, seed: 4, need: 0.13, ...guarded('guard-keeper', 0, { signs: 'bac' }) },
{ shape: 'hex', foes: '#...', speed: 2.5, seed: 2, need: 0.09, ...guarded('guard-jaws', 1) },
{ shape: 'oct', foes: '#.', late: '4321', speed: 2.5, seed: 2, ...guarded('guard-tower', 2) },
{ shape: 'house', foes: '#..', speed: 2.4, seed: 4, need: 0.16, ...DARK, ...guarded('guard-moth', 2) },
{ shape: 'round', foes: '#12..', speed: 3.4, seed: 4, need: 0.08, ...BAND, ...guarded('guard-train', 2, { cars: 4, width: 2.6 }) },
];
