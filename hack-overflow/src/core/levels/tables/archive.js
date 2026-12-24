import { DRAWERS, SPIDER, guarded } from './flags.js';
export const ARCHIVE = [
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
{ shape: '*', foes: 'aaa', speed: 2.6, seed: 0, ...DRAWERS },
{ shape: 'box', foes: 'aaabb', speed: 2.7, seed: 2, ...DRAWERS },
],
},
{
id: 'lc242', sector: 0, from: ['lc217'],
layers: [
{ shape: '*', foes: '..', speed: 2.7, seed: 1, ...SPIDER },
{ shape: 'oct', foes: 'aaabb', speed: 2.6, seed: 6, ...DRAWERS, ...SPIDER },
],
},
{
id: 'lc128', sector: 0, from: ['lc1', 'lc242'],
layers: [
{ shape: '*', foes: 'aaab', speed: 2.8, seed: 3, ...DRAWERS },
{ shape: 'hex', foes: 'aaabbb', speed: 2.4, seed: 1, need: 0.11, ...DRAWERS, ...SPIDER },
],
},
{
id: 'lc347', sector: 0, from: ['lc128'],
layers: [
{ shape: '*', foes: '#aabb', speed: 2.6, seed: 4, need: 0.16, ...guarded('keeper', 0, { signs: 'ba' }) },
{ shape: 'kite', foes: '#aabb', late: 'cc', speed: 2.3, seed: 5, need: 0.17, ...guarded('keeper', 1, { signs: 'bac' }) },
{ shape: 'hept', foes: '#aabb', late: 'ccdd', speed: 2.4, seed: 3, need: 0.16, ...guarded('keeper', 2, { signs: 'bacd' }) },
],
},
];
