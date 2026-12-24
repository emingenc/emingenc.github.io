import { CRANE, SPIDER, guarded } from './flags.js';
const LAST_NEED = 0.21;
export const HARBOUR = [
{
id: 'lc20', sector: 2, from: ['lc42'],
layers: [
{ shape: '*', foes: '123', speed: 2.6, seed: 0 },
{ shape: 'penta', foes: '4.', late: '321', speed: 2.7, seed: 2, ...CRANE },
],
},
{
id: 'lc682', sector: 2, from: ['lc20'],
layers: [
{ shape: '*', foes: '54.', late: '321', speed: 2.8, seed: 1, ...CRANE },
{ shape: 'oct', foes: '4aaa', late: '321', speed: 2.6, seed: 5, ...CRANE, ...SPIDER },
],
},
{
id: 'lc739', sector: 2, from: ['lc20'],
layers: [
{ shape: '*', foes: '6.', late: '54321', speed: 2.6, seed: 2, need: 0.15, ...CRANE },
{ shape: 'kite', foes: '5aa', late: '4321', speed: 2.5, seed: 2, need: 0.15, ...CRANE },
],
},
{
id: 'lc84', sector: 2, from: ['lc682', 'lc739'],
layers: [
{ shape: '*', foes: '#', late: '4321', speed: 2.8, seed: 2, need: LAST_NEED, ...guarded('tower', 0) },
{ shape: 'oct', foes: '#.', late: '54321', speed: 2.5, seed: 3, need: LAST_NEED, ...guarded('tower', 1) },
{ shape: 'flat', foes: '#.', late: '654321', speed: 2.4, seed: 1, need: LAST_NEED, ...guarded('tower', 2) },
],
},
];
