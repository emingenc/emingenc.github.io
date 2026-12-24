import { startApp } from './app.js';
window.HO_GAME = startApp({
doc: document,
win: window,
root: document.getElementById('app'),
live: document.getElementById('live'),
canvas: document.getElementById('stage'),
});
if (location.pathname.startsWith('/hack-overflow/') && !navigator.connection?.saveData) addEventListener('load', () => navigator.serviceWorker?.register('/game-sw.js', { scope: '/hack-overflow/' }).catch(() => {}));
