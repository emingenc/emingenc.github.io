import { GATES, SPIDER, TWIN, guarded } from './flags.js';
export const NARROWS = [
{
id: 'lc125', sector: 1, from: ['lc347', 'lc128'],
layers: [
{ shape: '*', foes: '...', speed: 2.7, seed: 0, need: 0.16, ...GATES },
{ shape: 'hex', foes: '....', speed: 2.7, seed: 2, ...GATES },
],
},
{
id: 'lc167', sector: 1, from: ['lc125'],
layers: [
{ shape: '*', foes: '....', speed: 2.8, seed: 2, ...TWIN },
{ shape: 'box', foes: '.....', speed: 2.8, seed: 0, ...TWIN },
{ shape: 'gem', foes: 'aabb..', speed: 2.7, seed: 9, ...TWIN },
],
},
{
id: 'lc680', sector: 1, from: ['lc125'],
layers: [
{ shape: '*', foes: '...', speed: 2.9, seed: 9, ...TWIN, ...SPIDER },
{ shape: 'flat', foes: '.....', speed: 2.23, seed: 2, ...TWIN },
{ shape: 'oct', foes: 'aabbcc', speed: 2.7, seed: 2, ...TWIN },
],
},
{
id: 'lc11', sector: 1, from: ['lc167', 'lc680'],
layers: [
{ shape: '*', foes: '....', speed: 2.7, seed: 1, ...GATES, ...SPIDER },
{ shape: 'hex', foes: 'aa...', speed: 2.42, seed: 6, ...GATES },
{ shape: 'hept', foes: '......', speed: 2.23, seed: 0, ...GATES },
],
},
{
id: 'lc42', sector: 1, from: ['lc11', 'lc167'],
layers: [
{ shape: '*', foes: '#..', speed: 2.6, seed: 3, need: 0.1, ...guarded('jaws', 0) },
{ shape: 'oct', foes: '#...', speed: 2.5, seed: 1, need: 0.09, ...guarded('jaws', 1) },
{ shape: 'box', foes: '#aaa..', speed: 2.8, seed: 2, need: 0.09, ...guarded('jaws', 2) },
],
},
];
