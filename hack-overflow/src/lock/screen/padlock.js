import { make } from './dom.js';

function pinState(index, { state, passed }) {
  if (index < passed) return 'passed';
  return state === 'jammed' && index === passed ? 'jammed' : 'idle';
}

export function createPadlock(doc, count) {
  const pins = [...Array(count).keys()].map(() => make(doc, 'span', { className: 'lock-pin' }));
  const shackle = make(doc, 'span', { className: 'lock-shackle' });
  const plate = make(doc, 'div', { className: 'lock-pins', children: pins });
  const node = make(doc, 'div', { className: 'lock-padlock', attrs: { role: 'img' }, children: [shackle, plate] });
  function show(look) {
    node.dataset.state = look.state;
    node.setAttribute('aria-label', `${look.passed} of ${count} tests passed`);
    pins.forEach((pin, index) => { pin.dataset.state = pinState(index, look); });
  }
  return { node, show };
}
