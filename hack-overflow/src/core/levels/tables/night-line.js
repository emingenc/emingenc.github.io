import { BAND, SPIDER, WINDOW, guarded } from './flags.js';
export const NIGHT_LINE = [
{
id: 'lc121', sector: 4, from: ['lc875'],
layers: [
{ shape: '*', foes: '.....', speed: 3.6, seed: 0, need: 0.1, ...WINDOW },
{ shape: 'hex', foes: '12....', speed: 3.5, seed: 1, need: 0.1, ...WINDOW },
],
},
{
id: 'lc219', sector: 4, from: ['lc121'],
layers: [
{ shape: '*', foes: '......', speed: 3.7, seed: 0, need: 0.08, ...WINDOW },
{ shape: 'oct', foes: '12aaa..', speed: 3.35, seed: 0, need: 0.08, ...WINDOW },
{ shape: 'house', foes: '12....', speed: 3.35, seed: 7, need: 0.08, ...WINDOW },
],
},
{
id: 'lc3', sector: 4, from: ['lc121'],
layers: [
{ shape: '*', foes: '12....', speed: 3.6, seed: 4, need: 0.08, ...WINDOW, ...SPIDER },
{ shape: 'penta', foes: '12....', speed: 3.6, seed: 6, need: 0.08, ...WINDOW },
{ shape: 'trap', foes: '12aa...', speed: 3.35, seed: 4, need: 0.08, ...WINDOW },
],
},
{
id: 'lc424', sector: 4, from: ['lc219', 'lc3'],
layers: [
{ shape: '*', foes: '12aaa...', speed: 3.6, seed: 2, need: 0.08, ...WINDOW },
{ shape: 'flat', foes: '123....', speed: 3.1, seed: 5, need: 0.085, ...WINDOW, ...SPIDER },
{ shape: 'round', foes: '12aaa...', speed: 3.26, seed: 5, need: 0.08, ...WINDOW },
],
},
{
id: 'lc567', sector: 4, from: ['lc424'],
layers: [
{ shape: '*', foes: '#...', speed: 3.6, seed: 1, need: 0.1, ...BAND, ...guarded('train', 0, { cars: 3, width: 2.8 }) },
{ shape: 'gem', foes: '#12..', speed: 3.6, seed: 1, need: 0.08, ...BAND, ...guarded('train', 1, { cars: 4, width: 2.6 }) },
{ shape: 'box', foes: '#12..', speed: 3.5, seed: 2, need: 0.08, ...BAND, ...guarded('train', 2, { cars: 4, width: 2.6 }) },
],
},
];
