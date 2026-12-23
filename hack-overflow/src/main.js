import { startApp } from './app.js';

window.HO_GAME = startApp({
  doc: document,
  win: window,
  root: document.getElementById('app'),
  live: document.getElementById('live'),
  canvas: document.getElementById('stage'),
});
