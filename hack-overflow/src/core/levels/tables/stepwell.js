import { DARK, HALVE, SPIDER, TWIN, guarded } from './flags.js';
export const STEPWELL = [
{
id: 'lc704', sector: 3, from: ['lc84'],
layers: [
{ shape: '*', foes: '..', speed: 2.6, seed: 2, ...HALVE },
{ shape: 'hex', foes: 'aaa.', speed: 2.4, seed: 12, ...HALVE },
],
},
{
id: 'lc35', sector: 3, from: ['lc704'],
layers: [
{ shape: '*', foes: '...', speed: 2.4, seed: 4, ...HALVE },
{ shape: 'trap', foes: '....', speed: 2.6, seed: 5, ...HALVE },
{ shape: 'oct', foes: 'aaa..', speed: 2.3, seed: 14, ...HALVE },
],
},
{
id: 'lc74', sector: 3, from: ['lc704'],
layers: [
{ shape: '*', foes: 'aa.', speed: 2.42, seed: 6, ...HALVE, ...SPIDER },
{ shape: 'box', foes: '....', speed: 2.5, seed: 0, ...HALVE },
{ shape: 'round', foes: 'aaabbb', speed: 2.26, seed: 13, ...HALVE },
],
},
{
id: 'lc153', sector: 3, from: ['lc35', 'lc74'],
layers: [
{ shape: '*', foes: '....', speed: 2.33, seed: 3, need: 0.1, ...HALVE, ...TWIN },
{ shape: 'kite', foes: 'aaa.', speed: 2.6, seed: 3, ...HALVE, ...SPIDER },
{ shape: 'gem', foes: '12.', speed: 2.5, seed: 14, ...HALVE },
],
},
{
id: 'lc875', sector: 3, from: ['lc153', 'lc35'],
layers: [
{ shape: '*', foes: '#.', speed: 2.3, seed: 4, need: 0.13, ...DARK, ...guarded('moth', 0) },
{ shape: 'flat', foes: '#..', speed: 2.2, seed: 6, need: 0.16, ...DARK, ...guarded('moth', 1) },
{ shape: 'round', foes: '#..', speed: 2.4, seed: 2, need: 0.12, ...DARK, ...guarded('moth', 2) },
],
},
];
